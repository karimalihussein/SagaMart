/** Inject time. Lets us test deterministically without mocking Date. */
export const CLOCK_PORT = Symbol('CLOCK_PORT');
export interface ClockPort { now(): Date; }
