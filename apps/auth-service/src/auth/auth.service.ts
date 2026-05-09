import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { v4 as uuid } from 'uuid';
import { UserRepository } from '../users/user.repository';

/**
 * Auth-service is the ONLY place that knows about credentials.
 * Other services trust signed JWTs.
 *
 * RBAC roles are part of the token payload, so RBAC decisions can happen at
 * the gateway without a per-request call back here. This is the right
 * tradeoff for low-cardinality, slow-changing roles. If we needed per-action
 * permissions changing minute-to-minute, we'd query a permissions service.
 */
@Injectable()
export class AuthService {
  constructor(private readonly users: UserRepository, private readonly jwt: JwtService) {}

  async register(email: string, password: string, role: string) {
    if (await this.users.findByEmail(email)) throw new Error('email taken');
    const hash = await bcrypt.hash(password, 10);
    const user = { id: uuid(), email, passwordHash: hash, role };
    await this.users.save(user);
    return this.toResponse(user);
  }

  async login(email: string, password: string) {
    const user = await this.users.findByEmail(email);
    if (!user) throw new UnauthorizedException();
    if (!(await bcrypt.compare(password, user.passwordHash))) throw new UnauthorizedException();
    return this.toResponse(user);
  }

  validate(token: string) {
    try {
      const p: any = this.jwt.verify(token);
      return { valid: true, userId: p.sub, role: p.role };
    } catch {
      return { valid: false, userId: '', role: 'ROLE_UNSPECIFIED' };
    }
  }

  private toResponse(u: { id: string; email: string; role: string }) {
    const access_token = this.jwt.sign({ sub: u.id, email: u.email, role: u.role });
    return { user_id: u.id, access_token, role: u.role };
  }
}
