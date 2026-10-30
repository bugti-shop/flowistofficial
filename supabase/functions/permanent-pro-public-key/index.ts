import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { permanentProPublicKey } from '../_shared/permanentPro.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: corsHeaders });
  try {
    return new Response(JSON.stringify({ publicKey: await permanentProPublicKey() }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Verification unavailable' }), { status: 503, headers: corsHeaders });
  }
});