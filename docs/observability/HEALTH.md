# Health Checks

## Three semantics, three endpoints

| Endpoint        | Purpose                                                                | Failure consequence       |
| --------------- | ---------------------------------------------------------------------- | -------------------------- |
| `/health/live`  | "Is the process alive?"                                                | Restart the container      |
| `/health/ready` | "Can it serve traffic right now?"                                      | Stop sending it traffic    |
| `/health`       | Convenience aggregate                                                  | -                          |

## Liveness must be DUMB

If liveness depends on the database, then a 30-second DB hiccup makes every pod fail liveness simultaneously. The orchestrator restarts them all simultaneously. They all come up at once and stampede the DB. You have just turned a 30-second issue into a 30-minute outage.

**Liveness should answer one question: is the event loop running?** Anything more clever causes self-inflicted outages.

## Readiness CAN be smart

Readiness can check that:

- DB connection pool is healthy.
- Rabbit channel is open.
- Required config is loaded.

If these fail, the orchestrator stops sending traffic to this pod, but does NOT restart it. The pod can recover (Rabbit reconnects, DB connection comes back) and rejoin the pool.

## Health for gRPC

gRPC has its own health protocol (`grpc.health.v1.Health`). For brevity in this blueprint, every service exposes an HTTP `/health` instead — Docker probes love HTTP. In production you'd implement both.
