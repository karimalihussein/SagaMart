import { Controller } from '@nestjs/common';
import { GrpcMethod, RpcException } from '@nestjs/microservices';
import { status } from '@grpc/grpc-js';
import { ClientService } from '../clients/client.service';
import { TransactionService } from '../transactions/transaction.service';

const TYPE_MAP: Record<string, 'OFFER_REDEMPTION' | 'VOUCHER_REDEMPTION'> = {
  TRANSACTION_TYPE_OFFER_REDEMPTION: 'OFFER_REDEMPTION',
  TRANSACTION_TYPE_VOUCHER_REDEMPTION: 'VOUCHER_REDEMPTION',
};

function toProtoAmt(a: unknown) {
  const o = a as Record<string, string> | undefined;
  const minor = String(o?.amount_minor ?? o?.amountMinor ?? 0);
  const cur = String(o?.currency ?? 'USD');
  return { amountMinor: minor, currency: cur };
}

@Controller()
export class ClientGrpcController {
  constructor(
    private readonly clients: ClientService,
    private readonly txs: TransactionService,
  ) {}

  @GrpcMethod('ClientService', 'CreateClient')
  async create(req: any) {
    const userId = String(req.userId ?? req.user_id ?? '').trim();
    const displayName = String(req.displayName ?? req.display_name ?? '').trim();
    if (!userId || !displayName) {
      throw new RpcException({ code: status.INVALID_ARGUMENT, message: 'user_id_display_name_required' });
    }
    const c = await this.clients.create(userId, displayName, req.clientId ?? req.client_id ?? undefined);
    return { id: c.id, user_id: c.userId, display_name: c.displayName };
  }

  @GrpcMethod('ClientService', 'GetClient')
  async get(req: any) {
    const id = req.id ?? req.clientId ?? req.client_id;
    try {
      const c = await this.clients.get(id);
      return { id: c.id, user_id: c.userId, display_name: c.displayName };
    } catch {
      throw new RpcException({ code: status.NOT_FOUND, message: 'client_not_found' });
    }
  }

  @GrpcMethod('ClientService', 'GetClientByUserId')
  async getByUserId(req: any) {
    const userId = String(req.userId ?? req.user_id ?? '').trim();
    const c = await this.clients.findByUserId(userId);
    if (!c) throw new RpcException({ code: status.NOT_FOUND, message: 'client_not_found_for_user' });
    return { id: c.id, user_id: c.userId, display_name: c.displayName };
  }

  @GrpcMethod('ClientService', 'ListClients')
  async listClients(req: any) {
    const page = Number(req.page?.page ?? 0);
    const size = Number(req.page?.size ?? 20);
    const r = await this.clients.list(page, size);
    return {
      items: r.items.map(c => ({ id: c.id, user_id: c.userId, display_name: c.displayName })),
      meta: { page, size, total: r.total },
    };
  }

  @GrpcMethod('ClientService', 'RecordTransaction')
  async record(req: any) {
    const amt = toProtoAmt(req.amount);
    try {
      const tx = await this.txs.record({
        clientId: String(req.clientId ?? req.client_id),
        type: TYPE_MAP[String(req.type)] ?? 'OFFER_REDEMPTION',
        referenceId: String(req.referenceId ?? req.reference_id),
        amountMinor: Number(amt.amountMinor),
        currency: amt.currency,
        idempotencyKey: String(req.idempotencyKey ?? req.idempotency_key ?? ''),
      });
      return this.toProto(tx);
    } catch (e: any) {
      throw new RpcException({ code: status.FAILED_PRECONDITION, message: e?.message ?? 'record_failed' });
    }
  }

  @GrpcMethod('ClientService', 'ListTransactions')
  async listTransactions(req: any) {
    const page = Number(req.page?.page ?? 0);
    const size = Number(req.page?.size ?? 20);
    const cid = req.clientId ?? req.client_id;
    const r = await this.txs.list(String(cid), page, size);
    return {
      items: r.items.map(t => this.toProto(t)),
      meta: { page, size, total: r.total },
    };
  }

  private toProto(t: import('../transactions/transaction.service').ClientTransaction) {
    return {
      id: t.id,
      client_id: t.clientId,
      type: `TRANSACTION_TYPE_${t.type}`,
      reference_id: t.referenceId,
      amount: { amount_minor: String(t.amountMinor), currency: t.currency },
      created_at_unix: Math.floor(t.createdAt.getTime() / 1000),
      idempotency_key: t.idempotencyKey,
    };
  }
}
