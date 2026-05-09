import { Injectable, OnModuleInit } from '@nestjs/common';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import * as path from 'path';
import { getTrace } from '@sagamart/observability';
import {
  ClientServicePort,
  RecordTransactionInput,
} from '../../application/ports/client-service.port';

@Injectable()
export class ClientServiceGrpcAdapter implements ClientServicePort, OnModuleInit {
  private stub!: grpc.Client | any;

  onModuleInit() {
    const dir = path.resolve(__dirname, '../../../proto');
    const def = protoLoader.loadSync(path.join(dir, 'client.proto'), {
      keepCase: false,
      longs: String,
      enums: String,
      defaults: true,
      includeDirs: [dir],
    });
    const pkg = grpc.loadPackageDefinition(def) as any;
    const Ctor = pkg.sagamart.client.ClientService;
    const target = process.env.CLIENT_GRPC_URL ?? 'localhost:50055';
    this.stub = new Ctor(target, grpc.credentials.createInsecure());
  }

  recordOfferTransaction(input: RecordTransactionInput): Promise<{ id: string }> {
    const payload = {
      clientId: input.clientId,
      type: 'TRANSACTION_TYPE_OFFER_REDEMPTION',
      referenceId: input.referenceId,
      amount: {
        amountMinor: String(input.amountMinor),
        currency: input.currency,
      },
      idempotencyKey: input.idempotencyKey,
    };
    const md = new grpc.Metadata();
    if (input.correlationId) md.set('x-correlation-id', input.correlationId);
    const trace = getTrace();
    if (trace.requestId) md.set('x-request-id', trace.requestId);
    if (trace.sagaId) md.set('x-saga-id', trace.sagaId);

    return new Promise((resolve, reject) =>
      this.stub.recordTransaction(payload, md, (err: Error | null, res: { id: string }) =>
        err ? reject(err) : resolve({ id: res.id }),
      ),
    );
  }

  /** client.proto lacks void RPC — kept for saga symmetry if we evolve toward compensating txn API. */
  async voidTransaction(_idempotencyKey: string): Promise<void> {}
}
