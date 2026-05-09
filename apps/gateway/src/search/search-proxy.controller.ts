import { Controller, Get, Query, Req } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { Public } from '../common/jwt.guard';
import { mapAxiosUpstreamError } from '../common/http-upstream-errors';

/**
 * Read-model proxy against search-service HTTP API — gateway keeps external contract stable (`/api/v1/search`).
 * WHY not gRPC everywhere? Elastic query DSL payloads evolve quickly; coupling proto churn to UI iteration hurts velocity.
 *
 * Operational note: SEARCH_SERVICE_URL must be reachable inside the Docker network (`http://search-service:3001`).
 */
@Public()
@Controller('search')
export class SearchProxyController {
  constructor(private readonly http: HttpService) {}

  private base() {
    return process.env.SEARCH_SERVICE_URL ?? 'http://localhost:3001';
  }

  /** Unified entrypoint wrapping offers search (+ optional retailer/category filters propagated as ES query tweaks). */
  @Get()
  async search(@Query('q') q = '', @Query('category') category?: string, @Req() req?: any, @Query('page') page = '0', @Query('size') size = '20') {
    const url = `${this.base()}/search/offers`;
    try {
      const { data } = await firstValueFrom(
        this.http.get(url, { params: { q, category, page, size }, headers: { 'x-correlation-id': req.correlationId } }),
      );
      return data;
    } catch (e) {
      mapAxiosUpstreamError(e);
    }
  }

  @Get('autocomplete')
  async ac(@Query('q') q = '', @Req() req?: any) {
    const url = `${this.base()}/search/autocomplete`;
    try {
      const { data } = await firstValueFrom(
        this.http.get(url, { params: { q }, headers: { 'x-correlation-id': req.correlationId } }),
      );
      return data;
    } catch (e) {
      mapAxiosUpstreamError(e);
    }
  }
}
