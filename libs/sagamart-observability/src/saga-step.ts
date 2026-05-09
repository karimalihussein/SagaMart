export type SagaStepRecord = {
  sagaId: string;
  step: string;
  status: 'started' | 'completed' | 'failed' | 'retrying' | 'compensating' | 'compensated';
  durationMs?: number;
  retryCount?: number;
  compensationTriggered?: boolean;
  metadata?: Record<string, unknown>;
  summary?: string;
};

/** Emits SagaMart-wide consistent saga envelopes for Logstash routing to `logs-saga-*`. */
export function sagaStepLogPayload(step: SagaStepRecord) {
  return {
    event: 'saga.step',
    entityType: 'redemption-saga',
    entityId: step.sagaId,
    sagaStep: step.step,
    sagaStatus: step.status,
    durationMs: step.durationMs,
    sagaRetryCount: step.retryCount,
    sagaCompensationTriggered: step.compensationTriggered,
    metadata: step.metadata ?? {},
    message:
      step.summary ??
      `[saga] ${step.step} → ${step.status}` +
        (typeof step.durationMs === 'number' ? ` (${step.durationMs}ms)` : ''),
  };
}
