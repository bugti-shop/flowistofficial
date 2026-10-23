import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AppLogo } from '@/components/AppLogo';
import { oauthReturnPath } from '@/lib/oauth-return-path';
import { signInWithEmailPassword, startEmailSignup, verifySignupOtp } from '@/utils/emailAuth';
export default function IntegrationLogin() {
  const [params] = useSearchParams(); const navigate = useNavigate();
  const next = oauthReturnPath(params.get('next'));
  const [mode, setMode] = useState<'login' | 'signup' | 'verify'>('login');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => { if (session) navigate(next, { replace: true }); });
    supabase.auth.getSession().then(({ data }) => { if (data.session) navigate(next, { replace: true }); });
    return () => data.subscription.unsubscribe();
  }, [next, navigate]);
  async function submit() {
    setBusy(true); setError('');
    try {
      if (mode === 'signup') { await startEmailSignup(email, password, undefined, new URL(next, window.location.origin).href); setMode('verify'); }
      else { if (mode === 'verify') await verifySignupOtp(email, code); else await signInWithEmailPassword(email, password); navigate(next, { replace: true }); }
    } catch { setError('Could not sign in. Check your details and try again.'); } finally { setBusy(false); }
  }
  async function google() {
    setBusy(true); setError('');
    try { const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: new URL(next, window.location.origin).href } }); if (error) throw error; }
    catch { setError('Google sign-in is unavailable. Please try again.'); setBusy(false); }
  }
  return <main className="min-h-screen bg-background text-foreground flex items-center justify-center p-6"><div className="w-full max-w-sm space-y-5">
    <AppLogo size="header" /><h1 className="text-2xl font-bold">Sign in to Flowist</h1>
    {error && <p role="alert" className="text-destructive text-sm">{error}</p>}
    <form onSubmit={e => { e.preventDefault(); void submit(); }} className="space-y-4">
      <label className="block text-sm">Email<Input type="email" required value={email} onChange={e => setEmail(e.target.value)} disabled={busy || mode === 'verify'} autoComplete="email" /></label>
      {mode === 'verify' ? <label className="block text-sm">Confirmation code<Input required value={code} onChange={e => setCode(e.target.value)} autoComplete="one-time-code" /></label> : <label className="block text-sm">Password<Input type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} /></label>}
      <Button className="w-full" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'verify' ? 'Confirm email' : 'Sign in'}</Button>
    </form>
    <Button variant="outline" className="w-full" onClick={() => void google()} disabled={busy}>Continue with Google</Button>
    <Button variant="link" disabled={busy} onClick={() => { setError(''); setMode(mode === 'login' ? 'signup' : 'login'); }}>{mode === 'login' ? 'Create an account' : 'Back to sign in'}</Button>
  </div></main>;
}
