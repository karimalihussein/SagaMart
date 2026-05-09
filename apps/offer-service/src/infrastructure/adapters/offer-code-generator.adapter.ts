import { Injectable } from '@nestjs/common';
import { v4 as uuid } from 'uuid';
import { CodeGeneratorPort } from '../../application/ports/code-generator.port';

@Injectable()
export class AlphanumericCodeGenerator implements CodeGeneratorPort {
  next(): string {
    return uuid().replace(/-/g, '').slice(0, 12).toUpperCase();
  }
}
