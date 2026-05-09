import { Body, Controller, Post, Req } from '@nestjs/common';
import { GrpcClients, grpcCall, grpcFromReq } from '../common/grpc-clients';
import { Public } from '../common/jwt.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly grpc: GrpcClients) {}

  @Public()
  @Post('register')
  register(@Body() b: { email: string; password: string; role: string }, @Req() req: any) {
    return grpcCall(
      this.grpc.auth,
      'Register',
      {
        email: b.email,
        password: b.password,
        role: `ROLE_${b.role.toUpperCase()}`,
      },
      grpcFromReq(req),
    );
  }

  @Public()
  @Post('login')
  login(@Body() b: { email: string; password: string }, @Req() req: any) {
    return grpcCall(this.grpc.auth, 'Login', b, grpcFromReq(req));
  }
}
