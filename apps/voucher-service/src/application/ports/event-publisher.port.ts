/** Outbound port implemented by transactional outbox + RabbitMQ relay in infrastructure. */
export const EVENT_PUBLISHER_PORT = Symbol('EVENT_PUBLISHER_PORT');
export interface EventPublisherPort {
  publish(routingKey: string, payload: unknown, headers?: Record<string, string>): Promise<void>;
}
