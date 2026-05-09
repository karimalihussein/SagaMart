import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { AuthService } from './auth.service';

const ROLE_MAP: Record<string, string> = {
  ROLE_ADMIN: 'ADMIN', ROLE_PARTNER: 'PARTNER', ROLE_CLIENT: 'CLIENT',
};

@Controller()
export class AuthGrpcController {
  constructor(private readonly auth: AuthService) {}

  @GrpcMethod('AuthService', 'Register')
  async register(req: any) {
    const r = await this.auth.register(req.email, req.password, ROLE_MAP[req.role] ?? 'CLIENT');
    // Match proto field names exactly — loader uses keepCase: true (see main.ts).
    return { user_id: r.user_id, access_token: r.access_token, role: `ROLE_${r.role}` };
  }

  @GrpcMethod('AuthService', 'Login')
  async login(req: any) {
    const r = await this.auth.login(req.email, req.password);
    return { user_id: r.user_id, access_token: r.access_token, role: `ROLE_${r.role}` };
  }

  @GrpcMethod('AuthService', 'ValidateToken')
  validate(req: { token: string }) {
    const r = this.auth.validate(req.token);
    const role = r.valid ? `ROLE_${r.role}` : 'ROLE_UNSPECIFIED';
    return { valid: r.valid, user_id: r.userId, role };
  }
}
