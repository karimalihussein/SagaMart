# Authentication & Authorization

## JWT at the edge

The gateway is the authentication boundary. It validates the JWT, extracts `{ sub, role }`, and forwards them via gRPC metadata. Internal services **trust** the gateway and do not re-validate.

This is the "perimeter authentication" pattern. It assumes internal traffic is on a private network where direct service access from outside is blocked (in production: VPC + service mesh + mTLS).

## Roles

```
ROLE_ADMIN    → full access, internal staff
ROLE_PARTNER  → API access on behalf of a BusinessPartner
ROLE_CLIENT   → end user redeeming offers
```

RBAC checks live at the gateway via `@Roles('ADMIN')` decorators. Roles are part of the token payload; they don't change minute-to-minute, so per-request lookups would be wasteful.

## Why not check JWT in every service

You could. The trade is:

- Pro: defense in depth. A misconfigured network ACL doesn't expose unauthenticated endpoints.
- Con: every service depends on the auth provider. Every service needs the JWT secret (or its public key). Every service performs crypto on every request.

For an educational blueprint, the perimeter model is clearer. In production with a service mesh, you'd add mTLS + identity propagation and *also* check at the edge — both, not either.

## Partner API keys

Partners get an API key (raw shown once, stored as a SHA-256 hash). The gateway has a separate "partner gateway" path that authenticates by API key, rate-limits per partner, and forwards to internal services with `role=PARTNER` metadata.

This is intentionally separate from the user JWT path — different auth mechanism, different rate limits, different audit signature.
