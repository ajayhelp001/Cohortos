import { z } from 'zod';

const upper = (value: string) => value.trim().toUpperCase();
const pan = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const gstinPattern = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]{3}$/;
const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function validGstin(value: string, businessPan: string) {
  const gstin = upper(value);
  if (!gstinPattern.test(gstin) || gstin.slice(2, 12) !== businessPan) return false;
  let factor = 2;
  let sum = 0;
  for (let index = 13; index >= 0; index--) {
    const product = factor * alphabet.indexOf(gstin[index]);
    sum += Math.floor(product / 36) + product % 36;
    factor = factor === 2 ? 1 : 2;
  }
  return alphabet[(36 - sum % 36) % 36] === gstin[14];
}

export const academyProfileFields = {
  legalName: z.string().trim().min(2).max(160),
  address: z.string().trim().min(5).max(500),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  pincode: z.string().regex(/^[1-9][0-9]{5}$/),
  phone: z.string().trim().regex(/^(?:\+91)?[6-9][0-9]{9}$/).transform(value => value.slice(-10)),
  email: z.email().max(180).transform(value => value.toLowerCase()),
  ownerName: z.string().trim().min(2).max(120),
  pan: z.string().transform(upper).pipe(z.string().regex(pan)),
  gstin: z.string().trim().transform(value => value ? upper(value) : null),
  aadhaarLast4: z.string().regex(/^[0-9]{4}$/),
};
