/** Placeholder facade — transactional batching primitives live inline in seed-cli.ts (Unit of Work at process scope). */

export async function noopTx<T>(run: () => Promise<T>): Promise<T> {
  return run();
}
