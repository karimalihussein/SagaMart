import { AsyncLocalStorage } from 'async_hooks';

/**
 * Canonical distributed trace envelope — every JSON log line merges these keys (null when unknown).
 * AsyncLocalStorage keeps correlation cheap without passing a "context bag" through every call.
 */
export type TraceEnvelope = {
  correlationId: string | null;
  requestId: string | null;
  sagaId: string | null;
  event: string | null;
  userId: string | null;
  entityId: string | null;
  entityType: string | null;
  grpcMethod: string | null;
  rabbitRoutingKey: string | null;
  metadata: Record<string, unknown>;
};

const emptyEnvelope = (): TraceEnvelope => ({
  correlationId: null,
  requestId: null,
  sagaId: null,
  event: null,
  userId: null,
  entityId: null,
  entityType: null,
  grpcMethod: null,
  rabbitRoutingKey: null,
  metadata: {},
});

const storage = new AsyncLocalStorage<Partial<TraceEnvelope>>();

export function getTrace(): TraceEnvelope {
  const store = storage.getStore();
  return { ...emptyEnvelope(), ...(store ?? {}) };
}

export function mergeTrace(patch: Partial<TraceEnvelope>): void {
  const cur = storage.getStore();
  if (!cur) return;
  Object.assign(cur, patch);
}

export function runWithTrace<T>(initial: Partial<TraceEnvelope>, fn: () => T): T {
  const base = { ...emptyEnvelope(), ...initial };
  return storage.run(base, fn);
}

export async function runWithTraceAsync<T>(initial: Partial<TraceEnvelope>, fn: () => Promise<T>): Promise<T> {
  const base = { ...emptyEnvelope(), ...initial };
  return storage.run(base, fn);
}
