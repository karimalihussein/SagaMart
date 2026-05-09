import { v4 as uuid } from 'uuid';
import type { OutboxEnvelope } from '../../domain/voucher/voucher.repository';
import {
  VoucherDomainEvent,
  VoucherExpired,
  VoucherIssued,
  VoucherRedeemed,
} from '../../domain/voucher/events/voucher.events';
import { VoucherAggregate } from '../../domain/voucher/entities/voucher.aggregate';

export function voucherDomainEventsToOutbox(
  events: VoucherDomainEvent[],
  v: VoucherAggregate,
  correlationId?: string,
): OutboxEnvelope[] {
  const snap = v.toSnapshot();
  return events.map(e => ({
    id: uuid(),
    type: e.type,
    occurredAt: e.occurredAt,
    correlationId,
    payload: envelopePayload(e, snap),
  }));
}

function envelopePayload(e: VoucherDomainEvent, snap: ReturnType<VoucherAggregate['toSnapshot']>) {
  if (e instanceof VoucherIssued) {
    return {
      voucherId: e.voucherId,
      retailerId: e.retailerId,
      clientId: e.clientId,
      code: e.code,
      valueMinor: snap.valueMinor,
      currency: snap.currency,
      expiresAt: new Date(snap.expiresAtMs).toISOString(),
    };
  }
  if (e instanceof VoucherRedeemed) {
    return {
      voucherId: e.voucherId,
      retailerId: e.retailerId,
      clientId: e.clientId,
      code: e.code,
    };
  }
  if (e instanceof VoucherExpired) {
    return { voucherId: e.voucherId, clientId: e.clientId };
  }
  return { voucherId: snap.id };
}
