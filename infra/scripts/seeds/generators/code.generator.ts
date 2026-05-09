/** Collision-resistant human-readable SKU-style codes — prefix encodes retailer vertical. */

const B32 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function segmentFromIndex(seq: number, len = 4): string {
  let x = seq >>> 0;
  let out = '';
  for (let i = 0; i < len; i++) {
    out += B32[x % B32.length]!;
    x = Math.floor(x / B32.length);
  }
  return out;
}

export function makeOfferCode(retailerStem: string, offerSeq: number, codeSeq: number): string {
  const stem = (retailerStem || 'GEN').slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'X');
  const a = segmentFromIndex(offerSeq * 9973 + codeSeq * 7919);
  const b = segmentFromIndex(codeSeq * 65537 + offerSeq + 1337);
  return `${stem}-${a}-${b}`;
}
