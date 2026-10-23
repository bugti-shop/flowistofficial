import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { AppLogo } from '@/components/AppLogo';
import { authorizationRedirect, oauth, type AuthorizationDetails } from '@/lib/oauth-consent';
export default function OAuthConsent() {
  const [params] = useSearchParams(); const navigate = useNavigate(); const id = params.get('authorization_id') ?? '';
  const [details, setDetails] = useState<AuthorizationDetails | null>(null); const [account, setAccount] = useState('');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true; setError(''); setDetails(null);
    (async () => {
      try {
        if (!id) throw new Error('This connection request is missing or expired.');
        const { data, error } = await supabase.auth.getSession(); if (error) throw error; if (!active) return;
        if (!data.session) { navigate('/.lovable/oauth/login?next=' + encodeURIComponent(window.location.pathname + window.location.search + window.location.hash), { replace: true }); return; }
        setAccount(data.session.user.email ?? 'Your account');
        const response = await oauth.getAuthorizationDetails(id); if (!active) return;
        if (response.error) throw new Error('This request is invalid, expired or unavailable. Start the connection again.');
        const target = authorizationRedirect(response.data);
        if (target && !response.data?.client) { window.location.assign(target); return; }
        if (!response.data?.client) throw new Error('Could not load this connection request.');
        setDetails(response.data);
      } catch (e) { if (active) setError(e instanceof Error ? e.message : 'Could not load this connection request.'); }
    })();
    return () => { active = false; };
  }, [id, navigate, retry]);
  async function decide(approve: boolean) {
    if (!details || busy) return; setBusy(true); setError('');
    try { const response = await (approve ? oauth.approveAuthorization(id) : oauth.denyAuthorization(id)); if (response.error) throw response.error; const target = authorizationRedirect(response.data); if (!target) throw new Error('No return address'); window.location.assign(target); }
    catch { setError('Your decision could not be saved. Please try again.'); setBusy(false); }
  }
  const client = details?.client?.name ?? details?.client?.client_name ?? 'this assistant';
  const scopes = details?.scopes ?? details?.scope?.split(' ').filter(Boolean) ?? [];
  return <main className="min-h-screen bg-background text-foreground flex items-center justify-center p-6"><div className="w-full max-w-md space-y-5">
    <AppLogo size="header" />
    <h1 className="text-2xl font-bold break-words">{details ? `Connect ${client} to Flowist` : 'Connect to Flowist'}</h1>
    {error && <div role="alert" className="text-destructive text-sm space-y-3"><p>{error}</p>{!details && <Button variant="outline" onClick={() => setRetry(r => r + 1)}>Try again</Button>}</div>}
    {!details && !error && <p role="status" className="text-muted-foreground">Loading connection request…</p>}
    {details && <>
      <p className="text-sm break-all">{account}</p>
      <p className="text-sm break-all text-muted-foreground">{details.redirect_uri ?? details.client?.redirect_uri}</p>
      <p>{client} can read your active tasks, notes and habits as you. No editing, deleting or sharing.</p>
      <ul className="text-sm space-y-2">{scopes.map(scope => <li key={scope}>{scope === 'email' ? 'Share your email address' : scope === 'profile' ? 'Share your basic profile' : scope === 'openid' ? 'Confirm your identity' : `Additional permission requested: ${scope}`}</li>)}</ul>
      <p className="text-sm text-muted-foreground">Hidden and protected notes, archived items, attachments and settings are excluded. Your account permissions still apply.</p>
      <div className="flex gap-3"><Button onClick={() => void decide(true)} disabled={busy}>Approve connection</Button><Button variant="outline" onClick={() => void decide(false)} disabled={busy}>Cancel connection</Button></div>
      <Button variant="link" disabled={busy} onClick={async () => { await supabase.auth.signOut(); setRetry(r => r + 1); }}>Use another account</Button>
    </>}
  </div></main>;
}
