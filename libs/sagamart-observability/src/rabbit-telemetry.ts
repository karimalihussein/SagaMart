import { mergeTrace } from './trace-context';

export type RabbitObserveKind =
  | 'rabbit.publish'
  | 'rabbit.consume'
  | 'rabbit.ack'
  | 'rabbit.nack'
  | 'rabbit.retry'
  | 'rabbit.dlq.route';

/** Fields Logstash promotes into `logs-rabbitmq-*` indices. */
export function rabbitObservePayload(parts: {
  kind: RabbitObserveKind;
  exchange?: string;
  routingKey: string;
  queue?: string;
  consumerTag?: string;
  correlationId?: string | null;
  redelivered?: boolean;
  messageSize?: number;
  error?: string;
  lagHintMs?: number;
}) {
  mergeTrace({
    rabbitRoutingKey: parts.routingKey,
    event: parts.kind,
    metadata: {
      exchange: parts.exchange ?? 'sagamart.events',
      queue: parts.queue,
      consumerTag: parts.consumerTag,
      redelivered: parts.redelivered,
      messageSize: parts.messageSize,
      lagHintMs: parts.lagHintMs,
      error: parts.error,
      correlationEcho: parts.correlationId ?? null,
    },
  });

  const human = `[${parts.kind}] ${parts.routingKey}` + (parts.queue ? ` @${parts.queue}` : '');
  return {
    rabbitEvent: parts.kind,
    rabbitExchange: parts.exchange ?? null,
    rabbitRoutingKey: parts.routingKey,
    rabbitQueue: parts.queue ?? null,
    rabbitConsumerLagHintMs: parts.lagHintMs ?? null,
    message: human,
  };
}
