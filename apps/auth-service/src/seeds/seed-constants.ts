import { v5 as uuidv5 } from 'uuid';

const SEED_UUID_NS = 'f47ac10b-58cc-4372-a567-0e02b2c3d482';
const slugId = (scope: string, key: string): string => uuidv5(`${scope}:${key}`, SEED_UUID_NS);

/** Sync with client-service `SEED_IDS` — identical namespace keys. */
export const SEED_IDS = {
  users: {
    karim: slugId('user', 'karim'),
    ahmed: slugId('user', 'ahmed'),
    sara: slugId('user', 'sara'),
    mona: slugId('user', 'mona'),
    admin: slugId('user', 'admin'),
  },
  clients: {
    karim: slugId('client', 'karim'),
    ahmed: slugId('client', 'ahmed'),
    sara: slugId('client', 'sara'),
    mona: slugId('client', 'mona'),
  },
};
