# The Saga Pattern

A **saga** is a sequence of local transactions across services, where each step has a corresponding **compensating action** that semantically undoes it. Sagas are how you maintain *business* consistency when ACID transactions are not available.

## Why we can't just use a transaction

Reserving a code (offer-service DB), recording a transaction (client-service DB), and notifying a partner (HTTP) live in three different processes with three different storage systems. There is no transaction manager that can ROLLBACK across all three. The first time you accept that, you are ready to reason about distributed systems honestly.

## Orchestration vs choreography

| Style          | Where the logic lives                              | When to use                                                     |
| -------------- | -------------------------------------------------- | --------------------------------------------------------------- |
| Orchestration  | One service drives the saga (`RedeemOfferSaga`)    | Short, business-critical, must be observable, has compensations |
| Choreography   | Each service reacts to events independently        | Long-lived, loose-coupling-first, fan-out flows                 |

We use **orchestration** for offer redemption because:

1. We need to compensate on failure — releasing the reserved code is non-negotiable.
2. We want to log "redemption sagaId=X is at step Y" — easy with a single owner.
3. The flow is short (sub-second) and has a meaningful terminal state (success/failed).

We use **choreography** for indexing/audit-log: search-service and activity-log just listen to the firehose and project. There is no orchestrator and that is intentional — those flows are best-effort and decoupled.

## Compensation principles

1. Compensations run in **reverse order** of the steps that completed.
2. Every compensation must be **idempotent** — they can run twice on crash recovery.
3. A failed compensation is the worst case. It must alert and write to a "stuck saga" table for ops.
4. Compensations are **semantic undo**, not byte-level rollback. Releasing a reserved code is not the same as deleting the row that recorded the reservation — it's a state change.

## The redemption saga in code

See [`redeem-offer.saga.ts`](../../apps/offer-service/src/application/sagas/redeem-offer.saga.ts). It is annotated step by step.

## What sagas do not solve

- They do not give you isolation. While the saga is running, other reads can see partial state. If isolation matters, model it explicitly (e.g. a `RESERVED` status that's filtered out of search until the saga commits).
- They do not give you ACID atomicity. They give you **eventual** consistency with a clear failure mode.
- They do not magically prevent double-spend. Idempotency keys + DB-level uniqueness do.
