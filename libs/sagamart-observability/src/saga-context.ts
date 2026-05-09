import { mergeTrace } from './trace-context';

export function primeRedemptionSagaContext(sagaId: string): void {
  mergeTrace({
    sagaId,
    entityType: 'redemption-saga',
    entityId: sagaId,
    event: 'saga.step',
  });
}
