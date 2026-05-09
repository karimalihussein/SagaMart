/** Inject time boundary for deterministic tests — domain stays pure Date arguments. */
export const CLOCK_PORT = Symbol('CLOCK_PORT');
export interface ClockPort {
  now(): Date;
}
