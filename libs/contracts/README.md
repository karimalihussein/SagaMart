# `libs/contracts` — gRPC / Protobuf sources

**Purpose:** Single canonical location for `.proto` files consumed by NestJS gRPC servers and clients.

**Practice:**

- Each runnable service keeps a **`proto/`** subtree (`apps/<service>/proto/`) that mirrors the subset of definitions it needs — copied or symlinked from here in development.
- Docker builds copy **`apps/<service>/proto`** into images (`infra/docker/Dockerfile.nest`).

In a larger organization this directory might become a **Buf module**, **Git submodule**, or versioned **artifact**. The architectural rule is unchanged: **one source of truth**, many consumers, **no drift**.

See [../../docs/messaging/GRPC.md](../../docs/messaging/GRPC.md).
