import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import * as grpc from '@grpc/grpc-js';

/**
 * Maps @grpc/grpc-js client failures to Nest HTTP exceptions so REST callers see real upstream messages.
 * See https://grpc.github.io/grpc/node/grpc.html#grpc-status-code-details and grpc.ServiceError.
 */
export function mapGrpcClientError(err: unknown): HttpException {
  if (err instanceof HttpException) return err;

  const e = err as grpc.ServiceError;
  const raw = e?.details || e?.message || 'Upstream service error';
  const msg = typeof raw === 'string' ? stripGrpcStatusPrefix(raw) : String(raw);
  const code = typeof e?.code === 'number' ? e.code : grpc.status.UNKNOWN;

  switch (code) {
    case grpc.status.INVALID_ARGUMENT:
      return new BadRequestException(msg);
    case grpc.status.NOT_FOUND:
      return new NotFoundException(msg);
    case grpc.status.ALREADY_EXISTS:
      return new ConflictException(msg);
    case grpc.status.PERMISSION_DENIED:
      return new ForbiddenException(msg);
    case grpc.status.UNAUTHENTICATED:
      return new UnauthorizedException(msg);
    case grpc.status.FAILED_PRECONDITION:
    case grpc.status.OUT_OF_RANGE:
      return new BadRequestException(msg);
    case grpc.status.UNIMPLEMENTED:
      return new HttpException(msg, HttpStatus.NOT_IMPLEMENTED);
    case grpc.status.UNAVAILABLE:
      return new HttpException(msg, HttpStatus.SERVICE_UNAVAILABLE);
    case grpc.status.DEADLINE_EXCEEDED:
      return new HttpException(msg, HttpStatus.GATEWAY_TIMEOUT);
    case grpc.status.ABORTED:
      return new HttpException(msg, HttpStatus.CONFLICT);
    default:
      return new HttpException(msg, HttpStatus.BAD_GATEWAY);
  }
}

/** Turns `13 INTERNAL: something` into `something`. */
function stripGrpcStatusPrefix(msg: string): string {
  const t = msg.replace(/^\d+\s+[A-Z_]+:\s*/u, '').trim();
  return t || msg;
}
