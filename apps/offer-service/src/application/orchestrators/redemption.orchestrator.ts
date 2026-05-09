import { Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { DataSource } from 'typeorm';
import { v4 as uuid } from 'uuid';
import { mergeTrace, primeRedemptionSagaContext, sagaStepLogPayload } from '@sagamart/observability';
import { RedeemOfferCommand } from '../commands/redeem-offer/redeem-offer.command';
import { RedeemOfferResultDto } from '../dto/redeem-offer-result.dto';
import { OFFER_REPOSITORY, OfferRepository } from '../../domain/offer/offer.repository';
import { REDEMPTION_REPOSITORY, RedemptionRepository } from '../../domain/redemption/redemption.repository';
import { Redemption } from '../../domain/redemption/entities/redemption.entity';
import { CLIENT_SERVICE_PORT, ClientServicePort } from '../ports/client-service.port';
import { CLOCK_PORT, ClockPort } from '../ports/clock.port';
import { IDEMPOTENCY_STORE_PORT, IdempotencyStorePort } from '../ports/idempotency-store.port';
import { domainEventsToOutbox } from '../mappers/domain-events-to-outbox.mapper';
import { redemptionFailedEnvelope } from '../mappers/outbox-integration.mapper';
import { TypeOrmOfferRepository } from '../../infrastructure/repositories/typeorm-offer.repository';
import { OfferCodesPoolService } from '../../infrastructure/persistence/offer-codes-pool.service';

/**
 * Synchronous orchestration for offer redemption: reserve code → record client transaction → finalize.
 * Compensation + Redis idempotency mirror the CQRS handbook already documented on this handler.
 *
 * Large offers use **relational** `offer_codes` rows + `SKIP LOCKED` reservations (Unit of Work in TypeORM txn).
 */
@Injectable()
export class RedemptionOrchestrator {
  constructor(
    @Inject(OFFER_REPOSITORY) private readonly offers: OfferRepository,
    private readonly offerWriter: TypeOrmOfferRepository,
    private readonly codePool: OfferCodesPoolService,
    @InjectDataSource() private readonly ds: DataSource,
    @Inject(REDEMPTION_REPOSITORY) private readonly redemptions: RedemptionRepository,
    @Inject(CLIENT_SERVICE_PORT) private readonly clients: ClientServicePort,
    @Inject(CLOCK_PORT) private readonly clock: ClockPort,
    @Inject(IDEMPOTENCY_STORE_PORT) private readonly idempotency: IdempotencyStorePort,
    @InjectPinoLogger(RedemptionOrchestrator.name) private readonly log: PinoLogger,
  ) {}

  private idemKey(k: string) {
    return `offer:redeem:${k}`;
  }

  private sagaEmit(
    sagaId: string,
    step: string,
    status: 'started' | 'completed' | 'failed' | 'compensating' | 'compensated',
    extras: Partial<{
      durationMs: number;
      compensationTriggered: boolean;
      retryCount: number;
      metadata: Record<string, unknown>;
      summary: string;
    }> = {},
  ) {
    primeRedemptionSagaContext(sagaId);
    mergeTrace({ sagaId, entityId: sagaId, entityType: 'redemption-saga' });
    const line = sagaStepLogPayload({
      sagaId,
      step,
      status,
      durationMs: extras.durationMs,
      retryCount: extras.retryCount,
      compensationTriggered: extras.compensationTriggered,
      metadata: extras.metadata ?? {},
      summary: extras.summary,
    });
    if (status === 'failed' || status === 'compensating') {
      this.log.warn(line as unknown as Record<string, unknown>, line.message);
    } else {
      this.log.info(line as unknown as Record<string, unknown>, line.message);
    }
  }

  async execute(cmd: RedeemOfferCommand): Promise<RedeemOfferResultDto> {
    const cached = await this.idempotency.get<RedeemOfferResultDto>(this.idemKey(cmd.idempotencyKey));
    if (cached) {
      this.log.info(
        {
          event: 'redemption.idempotent',
          entityType: 'redemption',
          metadata: { idempotencyKey: cmd.idempotencyKey },
        },
        'idempotency.redis.hit',
      );
      return cached;
    }

    const prior = await this.redemptions.findByIdempotencyKey(cmd.idempotencyKey);
    if (prior?.status === 'COMPLETED' && prior.reservedCode) {
      const dto: RedeemOfferResultDto = {
        redemptionId: prior.id,
        offerCode: prior.reservedCode,
        status: 'SUCCESS',
        transactionId: prior.transactionId ?? undefined,
      };
      await this.idempotency.put(this.idemKey(cmd.idempotencyKey), dto, 86_400);
      return dto;
    }

    const sagaId = uuid();
    const now = this.clock.now();

    mergeTrace({
      correlationId: cmd.correlationId || null,
      userId: cmd.actorUserId != null ? String(cmd.actorUserId) : null,
      entityType: 'offer',
      entityId: cmd.offerId,
      event: 'redemption.flow',
      metadata: { clientId: cmd.clientId },
    });
    primeRedemptionSagaContext(sagaId);
    this.sagaEmit(sagaId, 'orchestration', 'started', {
      metadata: { offerId: cmd.offerId, clientId: cmd.clientId },
    });

    const offer = await this.offers.findById(cmd.offerId);
    if (!offer) {
      this.sagaEmit(sagaId, 'validate-offer', 'failed', { metadata: { reason: 'offer_not_found' } });
      const fail: RedeemOfferResultDto = {
        redemptionId: sagaId,
        offerCode: '',
        status: 'FAILED',
        failureReason: 'offer_not_found',
      };
      await this.idempotency.put(this.idemKey(cmd.idempotencyKey), fail, 86_400);
      return fail;
    }

    offer.markExpiredIfPast(now);

    const redemption = Redemption.start({
      id: sagaId,
      offerId: cmd.offerId,
      clientId: cmd.clientId,
      idempotencyKey: cmd.idempotencyKey,
      correlationId: cmd.correlationId,
      now,
    });

    let reservedCode = '';

    const reserveStarted = Date.now();
    this.sagaEmit(sagaId, 'reserve-code', 'started', {
      metadata: { relational: offer.usesRelationalCodes },
    });

    if (offer.usesRelationalCodes) {
      let picked: string | undefined;
      await this.ds.transaction(async m => {
        picked = await this.codePool.reserve(m, offer.id, sagaId, now);
        if (!picked) {
          offer.markRelationallyDepleted();
          const evDepl = offer.pullEvents();
          if (evDepl.length) {
            await this.offerWriter.saveWithManager(m, offer, domainEventsToOutbox(evDepl, offer, cmd.correlationId));
          }
          return;
        }
        offer.applyExternalReservation(picked, sagaId, now);
        const ev = offer.pullEvents();
        await this.offerWriter.saveWithManager(m, offer, domainEventsToOutbox(ev, offer, cmd.correlationId));
      });

      if (!picked) {
        this.sagaEmit(sagaId, 'reserve-code', 'failed', { metadata: { reason: 'no_available_codes' } });
        await this.offers.appendOutbox([
          redemptionFailedEnvelope(
            {
              offerId: cmd.offerId,
              clientId: cmd.clientId,
              sagaId,
              reason: 'no available codes',
              actorUserId: cmd.actorUserId,
            },
            now,
            cmd.correlationId,
          ),
        ]);
        redemption.markFailed('no available codes');
        await this.redemptions.save(redemption);
        const fail: RedeemOfferResultDto = {
          redemptionId: sagaId,
          offerCode: '',
          status: 'FAILED',
          failureReason: 'no available codes',
        };
        await this.idempotency.put(this.idemKey(cmd.idempotencyKey), fail, 86_400);
        return fail;
      }
      reservedCode = picked;
    } else {
      try {
        reservedCode = offer.reserveCode(sagaId, now);
      } catch (e: unknown) {
        const msg = String((e as { message?: string })?.message ?? 'reserve_failed');
        this.sagaEmit(sagaId, 'reserve-code', 'failed', {
          durationMs: Date.now() - reserveStarted,
          metadata: { detail: msg },
        });
        await this.offers.appendOutbox([
          redemptionFailedEnvelope(
            {
              offerId: cmd.offerId,
              clientId: cmd.clientId,
              sagaId,
              reason: msg,
              actorUserId: cmd.actorUserId,
            },
            now,
            cmd.correlationId,
          ),
        ]);

        const fail: RedeemOfferResultDto = {
          redemptionId: sagaId,
          offerCode: '',
          status: 'FAILED',
          failureReason: msg,
        };
        redemption.markFailed(msg);
        await this.redemptions.save(redemption);
        await this.idempotency.put(this.idemKey(cmd.idempotencyKey), fail, 86_400);
        return fail;
      }

      const afterReserveEvents = offer.pullEvents();
      await this.offers.save(offer, domainEventsToOutbox(afterReserveEvents, offer, cmd.correlationId));
    }

    redemption.markCodeReserved(reservedCode);
    await this.redemptions.save(redemption);

    this.sagaEmit(sagaId, 'reserve-code', 'completed', {
      durationMs: Date.now() - reserveStarted,
      metadata: { relational: offer.usesRelationalCodes },
    });

    let clientTxId: string;
    const txStarted = Date.now();
    this.sagaEmit(sagaId, 'record-client-transaction', 'started');

    try {
      clientTxId = (
        await this.clients.recordOfferTransaction({
          clientId: cmd.clientId,
          referenceId: cmd.offerId,
          amountMinor: Number(offer.discount.amountMinor),
          currency: offer.discount.currency,
          idempotencyKey: `${cmd.idempotencyKey}:tx`,
          correlationId: cmd.correlationId,
        })
      ).id;
      this.sagaEmit(sagaId, 'record-client-transaction', 'completed', {
        durationMs: Date.now() - txStarted,
      });
    } catch {
      this.sagaEmit(sagaId, 'record-client-transaction', 'failed', {
        durationMs: Date.now() - txStarted,
        metadata: { reason: 'grpc_client_error' },
      });
      this.sagaEmit(sagaId, 'release-code', 'compensating', {
        compensationTriggered: true,
        metadata: { reason: 'client_transaction_failed' },
      });
      if (offer.usesRelationalCodes) {
        await this.ds.transaction(async m => {
          await this.codePool.release(m, cmd.offerId, reservedCode, sagaId);
          offer.releaseCode(reservedCode, sagaId);
          const releaseEvents = offer.pullEvents();
          if (releaseEvents.length) {
            await this.offerWriter.saveWithManager(
              m,
              offer,
              domainEventsToOutbox(releaseEvents, offer, cmd.correlationId),
            );
          }
        });
      } else {
        offer.releaseCode(reservedCode, sagaId);
        const releaseEvents = offer.pullEvents();
        await this.offers.save(offer, domainEventsToOutbox(releaseEvents, offer, cmd.correlationId));
      }
      await this.offers.appendOutbox([
        redemptionFailedEnvelope(
          {
            offerId: cmd.offerId,
            clientId: cmd.clientId,
            sagaId,
            reason: 'client_transaction_failed',
            actorUserId: cmd.actorUserId,
          },
          now,
          cmd.correlationId,
        ),
      ]);
      redemption.markFailed('client_transaction_failed');
      await this.redemptions.save(redemption);
      const fail: RedeemOfferResultDto = {
        redemptionId: sagaId,
        offerCode: '',
        status: 'FAILED',
        failureReason: 'client_transaction_failed',
      };
      await this.idempotency.put(this.idemKey(cmd.idempotencyKey), fail, 86_400);
      return fail;
    }

    redemption.markTransactionRecorded(clientTxId);
    await this.redemptions.save(redemption);

    const finalizeStarted = Date.now();
    this.sagaEmit(sagaId, 'finalize-redemption', 'started');

    if (offer.usesRelationalCodes) {
      try {
        let finalizeOk = false;
        await this.ds.transaction(async m => {
          finalizeOk = await this.codePool.finalize(m, cmd.offerId, reservedCode, sagaId, cmd.clientId, now);
          if (!finalizeOk) throw new Error('finalize_failed_pool');
          const exhausted = await this.codePool.offerHasNoLivingInventory(m, cmd.offerId);
          offer.finalizeExternalRedemption(reservedCode, cmd.clientId, now, exhausted);
          const finalizeEvents = offer.pullEvents();
          await this.offerWriter.saveWithManager(
            m,
            offer,
            domainEventsToOutbox(finalizeEvents, offer, cmd.correlationId, { actorUserId: cmd.actorUserId }),
          );
        });
        this.sagaEmit(sagaId, 'finalize-redemption', 'completed', {
          durationMs: Date.now() - finalizeStarted,
          metadata: { variant: 'relational_pool' },
        });
      } catch {
        this.sagaEmit(sagaId, 'finalize-redemption', 'failed', {
          durationMs: Date.now() - finalizeStarted,
          metadata: { variant: 'relational_pool' },
        });
        this.sagaEmit(sagaId, 'release-code', 'compensating', {
          compensationTriggered: true,
          metadata: { phase: 'finalize_failed_pool' },
        });
        await this.ds.transaction(async m => {
          await this.codePool.release(m, cmd.offerId, reservedCode, sagaId);
          offer.releaseCode(reservedCode, sagaId);
          const releaseEv = offer.pullEvents();
          if (releaseEv.length) {
            await this.offerWriter.saveWithManager(
              m,
              offer,
              domainEventsToOutbox(releaseEv, offer, cmd.correlationId),
            );
          }
        });
        await this.offers.appendOutbox([
          redemptionFailedEnvelope(
            {
              offerId: cmd.offerId,
              clientId: cmd.clientId,
              sagaId,
              reason: 'finalize_failed_pool',
              actorUserId: cmd.actorUserId,
            },
            now,
            cmd.correlationId,
          ),
        ]);
        redemption.markStuck('finalize_failed_pool');
        await this.redemptions.save(redemption);
        const fail: RedeemOfferResultDto = {
          redemptionId: sagaId,
          offerCode: reservedCode,
          status: 'FAILED',
          failureReason: 'finalize_failed_pool',
        };
        await this.idempotency.put(this.idemKey(cmd.idempotencyKey), fail, 86_400);
        return fail;
      }
    } else {
      try {
        offer.finalizeRedemption(reservedCode, cmd.clientId, now);
      } catch (e: unknown) {
        this.sagaEmit(sagaId, 'finalize-redemption', 'failed', {
          durationMs: Date.now() - finalizeStarted,
          metadata: { variant: 'aggregate', detail: (e as Error)?.message },
        });
        this.sagaEmit(sagaId, 'release-code', 'compensating', {
          compensationTriggered: true,
          metadata: { phase: 'finalize_failed_aggregate' },
        });
        offer.releaseCode(reservedCode, sagaId);
        const releaseEv = offer.pullEvents();
        if (releaseEv.length) {
          await this.offers.save(offer, domainEventsToOutbox(releaseEv, offer, cmd.correlationId));
        }
        await this.offers.appendOutbox([
          redemptionFailedEnvelope(
            {
              offerId: cmd.offerId,
              clientId: cmd.clientId,
              sagaId,
              reason: (e as Error)?.message ?? 'finalize_failed',
              actorUserId: cmd.actorUserId,
            },
            now,
            cmd.correlationId,
          ),
        ]);
        redemption.markStuck((e as Error)?.message ?? 'finalize_failed');
        await this.redemptions.save(redemption);
        const fail: RedeemOfferResultDto = {
          redemptionId: sagaId,
          offerCode: reservedCode,
          status: 'FAILED',
          failureReason: (e as Error)?.message ?? 'finalize_failed',
        };
        await this.idempotency.put(this.idemKey(cmd.idempotencyKey), fail, 86_400);
        return fail;
      }

      const finalizeEvents = offer.pullEvents();
      await this.offers.save(
        offer,
        domainEventsToOutbox(finalizeEvents, offer, cmd.correlationId, { actorUserId: cmd.actorUserId }),
      );
      this.sagaEmit(sagaId, 'finalize-redemption', 'completed', {
        durationMs: Date.now() - finalizeStarted,
        metadata: { variant: 'aggregate' },
      });
    }

    redemption.markCompleted();
    await this.redemptions.save(redemption);

    const ok: RedeemOfferResultDto = {
      redemptionId: sagaId,
      offerCode: reservedCode,
      status: 'SUCCESS',
      transactionId: clientTxId,
    };
    this.sagaEmit(sagaId, 'orchestration', 'completed', {
      metadata: { transactionId: clientTxId, offerId: cmd.offerId },
    });
    await this.idempotency.put(this.idemKey(cmd.idempotencyKey), ok, 86_400);
    return ok;
  }
}
