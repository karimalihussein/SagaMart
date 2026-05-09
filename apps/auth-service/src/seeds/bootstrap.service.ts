import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { UserRepository } from '../users/user.repository';
import { SEED_IDS } from './seed-constants';

@Injectable()
export class AuthBootstrapService implements OnApplicationBootstrap {
  private readonly log = new Logger(AuthBootstrapService.name);

  constructor(private readonly users: UserRepository) {}

  async onApplicationBootstrap() {
    const catalog = [
      { id: SEED_IDS.users.karim, email: 'karim@test.com', password: '123456', role: 'ROLE_CLIENT' },
      { id: SEED_IDS.users.ahmed, email: 'ahmed@test.com', password: '123456', role: 'ROLE_CLIENT' },
      { id: SEED_IDS.users.sara, email: 'sara@test.com', password: '123456', role: 'ROLE_CLIENT' },
      { id: SEED_IDS.users.mona, email: 'mona@test.com', password: '123456', role: 'ROLE_CLIENT' },
      { id: SEED_IDS.users.admin, email: 'admin@sagamart.test', password: 'admin123', role: 'ROLE_ADMIN' },
    ];
    for (const u of catalog) {
      const exists = await this.users.findByEmail(u.email);
      if (exists) continue;
      const passwordHash = await bcrypt.hash(u.password, 8);
      await this.users.save({ id: u.id, email: u.email, passwordHash, role: u.role });
      this.log.log(`seed user ${u.email}`);
    }
  }
}
