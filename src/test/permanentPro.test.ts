import { describe, expect, it } from 'vitest';
import { ed25519 } from '@noble/curves/ed25519';
import { verifyPermanentProProof } from '@/utils/permanentPro';

const userId = 'af0a24cd-7cd8-4ed5-aefa-cb9f6280dfb2';
const key = new Uint8Array(32).fill(7); // Test key only; never used by the app.
const publicKey = Array.from(ed25519.getPublicKey(key), byte => byte.toString(16).padStart(2, '0')).join('');
const payload = JSON.stringify({ subject: userId, access: 'flowist-permanent-pro', version: 1 });
const signature = Array.from(ed25519.sign(new TextEncoder().encode(payload), key), byte => byte.toString(16).padStart(2, '0')).join('');

describe('permanent account Pro proof', () => {
  it('preserves verified account access offline without a date limit', () => {
    expect(verifyPermanentProProof({ payload, signature }, userId, publicKey)).toBe(true);
  });
  it('never transfers access to another signed-in account', () => {
    expect(verifyPermanentProProof({ payload, signature }, 'another-user', publicKey)).toBe(false);
  });
  it('rejects a locally edited proof', () => {
    expect(verifyPermanentProProof({ payload: payload.replace(userId, 'another-user'), signature }, 'another-user', publicKey)).toBe(false);
  });
  it('rejects unsigned client flags', () => {
    expect(verifyPermanentProProof({ permanent: true, email: 'bugtishop@gmail.com' }, userId, publicKey)).toBe(false);
  });
});