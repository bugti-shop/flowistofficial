import { ed25519 } from '@noble/curves/ed25519';
import { PERMANENT_PRO_PUBLIC_KEY } from './permanentProPublicKey';

export const PERMANENT_PRO_PROOF_KEY = 'flowist_permanent_pro_proof';
export interface PermanentProProof { payload: string; signature: string }

export function verifyPermanentProProof(proof: unknown, userId: string, publicKey = PERMANENT_PRO_PUBLIC_KEY): boolean {
  try {
    if (!userId || !proof || typeof proof !== 'object') return false;
    const candidate = proof as Partial<PermanentProProof>;
    if (typeof candidate.payload !== 'string' || typeof candidate.signature !== 'string') return false;
    const claims = JSON.parse(candidate.payload);
    return claims.subject === userId && claims.access === 'flowist-permanent-pro' && claims.version === 1
      && ed25519.verify(candidate.signature, new TextEncoder().encode(candidate.payload), publicKey);
  } catch { return false; }
}

export function readPermanentProProof(userId: string): boolean {
  try { return verifyPermanentProProof(JSON.parse(localStorage.getItem(PERMANENT_PRO_PROOF_KEY) || 'null'), userId); }
  catch { return false; }
}

export function cachePermanentProProof(proof: unknown, userId: string): boolean {
  if (!verifyPermanentProProof(proof, userId)) return false;
  try { localStorage.setItem(PERMANENT_PRO_PROOF_KEY, JSON.stringify(proof)); } catch {}
  return true;
}