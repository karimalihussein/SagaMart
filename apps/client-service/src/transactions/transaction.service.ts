import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { v4 as uuid } from 'uuid';
import { ClientService } from '../clients/client.service';
import { ClientTransactionOrmEntity } from '../infrastructure/persistence/entities/client.orm-entity';

export interface ClientTransaction {
  id: string;
  clientId: string;
  type: 'OFFER_REDEMPTION' | 'VOUCHER_REDEMPTION';
  referenceId: string;
  amountMinor: bigint;
  currency: string;
  createdAt: Date;
  idempotencyKey: string;
}

@Injectable()
export class TransactionService {
  constructor(
    @InjectRepository(ClientTransactionOrmEntity)
    private readonly repo: Repository<ClientTransactionOrmEntity>,
    private readonly clients: ClientService,
  ) {}

  private toDomain(t: ClientTransactionOrmEntity): ClientTransaction {
    return {
      id: t.id,
      clientId: t.clientId,
      type: t.type as ClientTransaction['type'],
      referenceId: t.referenceId,
      amountMinor: BigInt(t.amountMinor),
      currency: t.currency,
      createdAt: t.createdAt,
      idempotencyKey: t.idempotencyKey,
    };
  }

  async record(input: {
    clientId: string;
    type: 'OFFER_REDEMPTION' | 'VOUCHER_REDEMPTION';
    referenceId: string;
    amountMinor: number;
    currency: string;
    idempotencyKey: string;
  }): Promise<ClientTransaction> {
    if (!(await this.clients.exists(input.clientId))) throw new Error('client_unknown');
    if (!input.idempotencyKey) throw new Error('idem_required');

    const existing = await this.repo.findOne({ where: { idempotencyKey: input.idempotencyKey } });
    if (existing) return this.toDomain(existing);

    const row = this.repo.create({
      id: uuid(),
      clientId: input.clientId,
      type: input.type,
      referenceId: input.referenceId,
      amountMinor: String(input.amountMinor),
      currency: input.currency,
      createdAt: new Date(),
      idempotencyKey: input.idempotencyKey,
    });
    await this.repo.save(row);
    return this.toDomain(row);
  }

  async list(clientId: string, page = 0, size = 20): Promise<{ items: ClientTransaction[]; total: number }> {
    const [rows, total] = await this.repo.findAndCount({
      where: { clientId },
      order: { createdAt: 'DESC' },
      skip: page * size,
      take: size,
    });
    return { items: rows.map(t => this.toDomain(t)), total };
  }
}
