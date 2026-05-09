# API Gateway

## Responsibilities

- Terminate TLS (in production).
- Translate REST + JSON ↔ gRPC + Protobuf.
- Validate JWT, enforce RBAC.
- Generate / propagate correlation IDs.
- Rate limit per identity (per user / per partner).
- Aggregate fan-in calls when needed (e.g. "offer detail" = offer + retailer + reviews).
- Serve as the only public-facing surface.

## What the gateway must NOT do

- Hold business logic. The temptation to "just check this rule here" is constant. Resist it.
- Cache writes.
- Talk to databases directly.

The gateway is dumb on purpose. Smart gateways become unkillable.

## Aggregation

Some endpoints fan out to multiple services. Example:

```
GET /retailers/:id/full
  ├── retailer-service.GetRetailer
  ├── offer-service.ListOffers(retailerId)
  └── search-service.aggregations(by retailer)
```

The gateway issues these in parallel and composes the response. This is not the same as a BFF (backend-for-frontend) — but if the aggregation logic grows, splitting a BFF per client (web/mobile/partner) is the natural next step.

## What the gateway gives the rest of the system

- A single place to add CORS, rate limiting, logging, request shaping.
- A single place to deprecate / version external APIs without rewriting internal services.
- A single place to plug in external auth providers (OAuth, SSO).

## What the gateway costs

- One more hop. ~1ms in healthy networks. Worth it.
- One more thing that can go down. Run multiple instances behind a load balancer.
