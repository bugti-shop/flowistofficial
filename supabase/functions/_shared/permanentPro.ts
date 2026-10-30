import { ed25519 } from 'npm:@noble/curves@1.9.7/ed25519';

export async function permanentProSigningKey() {
  const seed = Deno.env.get('PERMANENT_PRO_SIGNING_SEED');
  if (!seed) throw new Error('Permanent Pro signing unavailable');
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(seed)));
}

export const bytesToHex = (bytes: Uint8Array) => Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');

export async function permanentProProof(userId: string) {
  const key = await permanentProSigningKey();
  const payload = JSON.stringify({ subject: userId, access: 'flowist-permanent-pro', version: 1 });
  return { payload, signature: bytesToHex(ed25519.sign(new TextEncoder().encode(payload), key)) };
}

export async function hasPermanentPro(admin: any, userId: string): Promise<boolean> {
  const { data, error } = await admin.from('permanent_pro_accounts').select('user_id').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return data?.user_id === userId;
}

export async function permanentProPublicKey() {
  return bytesToHex(ed25519.getPublicKey(await permanentProSigningKey()));
}