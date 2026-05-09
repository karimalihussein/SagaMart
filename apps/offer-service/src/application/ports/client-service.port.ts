/**
 * Outbound port to the client-service. The redemption flow needs to record a
 * transaction in client-service synchronously (saga step 2). The application
 * code talks to this port; infrastructure provides the gRPC implementation.
 */
export const CLIENT_SERVICE_PORT = Symbol('CLIENT_SERVICE_PORT');

export interface RecordTransactionInput {
  clientId: string;
  referenceId: string;
  amountMinor: number;
  currency: string;
  idempotencyKey: string;
  /** Propagated via gRPC metadata for distributed tracing (mirror of HTTP x-correlation-id). */
  correlationId?: string;
}

export interface ClientServicePort {
  recordOfferTransaction(input: RecordTransactionInput): Promise<{ id: string }>;
  voidTransaction(idempotencyKey: string): Promise<void>;
}
