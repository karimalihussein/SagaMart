import { Controller, Get, Query } from '@nestjs/common';
import { LogRepository } from './log.repository';

@Controller('activity')
export class LogController {
  constructor(private readonly repo: LogRepository) {}

  @Get()
  async list(
    @Query('subjectType') subjectType?: string,
    @Query('subjectId') subjectId?: string,
    @Query('correlationId') correlationId?: string,
  ) {
    if (correlationId) return this.repo.byCorrelation(correlationId);
    if (subjectType && subjectId) return this.repo.bySubject(subjectType, subjectId);
    return [];
  }
}
