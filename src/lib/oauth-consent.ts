import { supabase } from '@/integrations/supabase/client';
export interface AuthorizationDetails { client?: { name?: string; client_name?: string; redirect_uri?: string }; redirect_uri?: string; scope?: string; scopes?: string[]; redirect_url?: string; redirect_to?: string; }
type Response = { data: AuthorizationDetails | null; error: { message: string } | null };
export interface OAuthClient { getAuthorizationDetails(id: string): Promise<Response>; approveAuthorization(id: string): Promise<Response>; denyAuthorization(id: string): Promise<Response>; }
export const oauth = (supabase.auth as typeof supabase.auth & { oauth: OAuthClient }).oauth;
export const authorizationRedirect = (data: AuthorizationDetails | null) => data?.redirect_url ?? data?.redirect_to;
