import { v4 as uuid } from 'uuid';
import type { OutboxEnvelope } from '../../domain/offer/offer.repository';

/**
 * Builds an outbox row without touching the offer aggregate snapshot.
 *
 * WHY: saga compensation emits `offer.redemption.failed` when we already rolled back
 * the reserved code transactionally — emitting from a brand-new domain event on the aggregate
 * would mix "happy path redemption" semantics with failure telemetry. Dedicated helper = clarity.
 *
 * Patterns: transactional outbox, integration event enrichment.
 */
export function redemptionFailedEnvelope(
  input: {
    offerId: string;
    clientId: string;
    sagaId?: string;
    reason: string;
    actorUserId?: string | null;
  },
  occurredAt: Date,
  correlationId?: string,
): OutboxEnvelope {
  return {
    id: uuid(),
    type: 'offer.redemption.failed',
    occurredAt,
    correlationId,
    payload: {
      offerId: input.offerId,
      clientId: input.clientId,
      sagaId: input.sagaId,
      reason: input.reason,
      userId: input.actorUserId ?? undefined,
      entityId: input.offerId,
      event: 'offer.redemption.failed',
    },
  };
}
