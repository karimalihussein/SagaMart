# Voucher service (`apps/voucher-service`)

**Role:** Client-specific vouchers distinct from public offers — issuance & redemption contracts via gRPC.

**Transports:** gRPC (`50054`) + sidecar health HTTP.

**Database:** Postgres `voucher`.

**Docs:** Root README § vouchers vs offers; [docs/messaging/EVENTS.md](../../docs/messaging/EVENTS.md).
