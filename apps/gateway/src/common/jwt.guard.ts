import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, SetMetadata } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import { getTrace, mergeTrace } from '@sagamart/observability';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
export const PUBLIC_KEY = 'public';
export const Public = () => SetMetadata(PUBLIC_KEY, true);

/**
 * JWT verification + RBAC at the edge.
 *
 * Internal services TRUST the gateway. They do NOT re-validate the JWT —
 * that would couple every service to the auth provider. Instead the gateway
 * forwards { user_id, role } in gRPC metadata. This is the classic
 * "perimeter authentication" pattern.
 *
 * Tradeoff: anyone who reaches an internal service directly bypasses auth.
 * In production this is mitigated with mTLS / a service mesh / network ACLs.
 */
@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [
      ctx.getHandler(), ctx.getClass(),
    ]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest();
    const auth = req.headers.authorization ?? '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
    if (!token) throw new UnauthorizedException('Missing token');

    try {
      const payload = this.jwt.verify(token, { secret: process.env.JWT_SECRET });
      req.user = payload;

      mergeTrace({
        userId: String((payload as any).sub ?? ''),
        metadata: {
          ...(getTrace().metadata ?? {}),
          jwtRole: (payload as any).role,
        },
      });
    } catch {
      throw new UnauthorizedException('Invalid token');
    }

    const required = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      ctx.getHandler(), ctx.getClass(),
    ]);
    if (required && !required.includes(req.user.role)) {
      throw new UnauthorizedException(`Requires role: ${required.join('|')}`);
    }
    return true;
  }
}
