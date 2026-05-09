import { BadGatewayException } from '@nestjs/common';

/** Maps Axios failures from search/activity HTTP proxies into structured Nest exceptions. */
export function mapAxiosUpstreamError(err: unknown): never {
  const anyErr = err as {
    isAxiosError?: boolean;
    message?: string;
    response?: { data?: unknown; status?: number };
  };
  if (anyErr?.isAxiosError) {
    const d = anyErr.response?.data;
    let msg = anyErr.message ?? 'Upstream HTTP error';
    if (d && typeof d === 'object' && d !== null && 'message' in (d as object)) {
      const m = (d as Record<string, unknown>).message;
      msg = Array.isArray(m) ? m.join('; ') : String(m);
    }
    throw new BadGatewayException(msg);
  }
  throw err;
}
