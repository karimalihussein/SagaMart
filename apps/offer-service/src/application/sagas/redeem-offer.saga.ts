import { Injectable } from '@nestjs/common';
import { ICommand, IEvent, Saga, ofType } from '@nestjs/cqrs';
import { Observable, EMPTY } from 'rxjs';
import { mergeMap } from 'rxjs/operators';
import { OfferRedemptionCompletedIntegrationEvent } from '../integration-events/offer-redemption-completed.integration-event';

/**
 * Process manager stub: partner webhook dispatch, SLA timers, DLQ escalation would subscribe here.
 * Emits zero follow-up CQRS commands in this educational build — choreography via Rabbit outbox owns search/audit.
 */
@Injectable()
export class RedeemOfferSaga {
  @Saga()
  redemptionCompleted = (events$: Observable<IEvent>): Observable<ICommand> =>
    events$.pipe(
      ofType(OfferRedemptionCompletedIntegrationEvent),
      mergeMap(() => EMPTY as Observable<ICommand>),
    );
}
