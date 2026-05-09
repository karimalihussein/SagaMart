/** Human-readable prepaid codes surfaced to clients — not the same as internal voucher id. */
export const VOUCHER_CODE_GENERATOR_PORT = Symbol('VOUCHER_CODE_GENERATOR_PORT');
export interface VoucherCodeGeneratorPort {
  next(): string;
}
