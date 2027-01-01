export function estimateGstPaise(subtotalPaise: number, rateBps: number) {
  if (!Number.isSafeInteger(subtotalPaise) || subtotalPaise < 0 || !Number.isInteger(rateBps) || rateBps < 1 || rateBps > 10000)
    throw new Error('Invalid tax preview inputs.');
  return Math.floor((subtotalPaise * rateBps + 5000) / 10000);
}
