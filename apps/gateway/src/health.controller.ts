import { Controller, Get } from '@nestjs/common';
import { Public } from './common/jwt.guard';

@Controller('health')
export class HealthController {
  @Public() @Get() root() { return { status: 'ok' }; }
}
