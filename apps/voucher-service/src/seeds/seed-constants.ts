import { v5 as uuidv5 } from 'uuid';

const NS = 'f47ac10b-58cc-4372-a567-0e02b2c3d482';

/** Deterministic linkage to client + retailer catalog seeds — keep NS aligned with SagaMart conventions. */
export const VOUCHER_SEED = {
  karimClient: uuidv5('client:karim', NS),
  starbucks: uuidv5('retailer:starbucks', NS),
  voucherId: uuidv5('voucher:demoGift', NS),
  code: 'SBX-GIFT-4242',
};
