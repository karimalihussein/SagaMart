import { Controller, Get, Query, Req } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { Public } from '../common/jwt.guard';
import { mapAxiosUpstreamError } from '../common/http-upstream-errors';

/** Activity log projection is read-heavy + fan-in from `#` Rabbit binding — exposing read proxy teaches observability without sharing DB credentials. */
@Public()
@Controller('activities')
export class ActivitiesProxyController {
  constructor(private readonly http: HttpService) {}

  private base() {
    return process.env.ACTIVITY_LOG_SERVICE_URL ?? 'http://localhost:3002';
  }

  @Get()
  async list(
    @Query('subjectType') subjectType?: string,
    @Query('subjectId') subjectId?: string,
    @Query('correlationId') correlationId?: string,
    @Req() req?: any,
  ) {
    const url = `${this.base()}/activity`;
    try {
      const r = await firstValueFrom(
        this.http.get(url, {
          params: { subjectType, subjectId, correlationId },
          headers: { 'x-correlation-id': req.correlationId },
        }),
      );
      return r.data;
    } catch (e) {
      mapAxiosUpstreamError(e);
    }
  }
}
