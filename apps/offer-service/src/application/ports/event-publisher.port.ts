/**
 * Outbound port: integration event publisher.
 *
 * The application layer NEVER imports `amqplib`. It calls `EventPublisherPort`.
 * The infrastructure layer provides the RabbitMQ implementation. Tests provide
 * an in-memory fake.
 *
 * Note: in normal flow we DON'T publish through this port directly from the
 * use-case. The use-case writes to the OUTBOX; the OutboxRelay calls this
 * port. This is the only correct way to avoid losing events on a crash.
 */
export const EVENT_PUBLISHER_PORT = Symbol('EVENT_PUBLISHER_PORT');

export interface EventPublisherPort {
  publish(routingKey: string, payload: unknown, headers?: Record<string, string>): Promise<void>;
}
