import type { Session } from '@supabase/supabase-js';
import { getSupabaseClient } from '../lib/supabase';

export async function getCurrentSession(): Promise<Session | null> {
  const { data, error } = await getSupabaseClient().auth.getSession();
  if (error) throw error;
  return data.session;
}

export function subscribeToAuthChanges(onSession: (session: Session | null) => void) {
  const { data } = getSupabaseClient().auth.onAuthStateChange((_event, session) => {
    onSession(session);
  });

  return () => data.subscription.unsubscribe();
}

export async function requestEmailCode(email: string) {
  const { error } = await getSupabaseClient().auth.signInWithOtp({
    email: email.trim().toLowerCase(),
    options: { shouldCreateUser: true },
  });

  if (error) throw error;
}

export async function verifyEmailCode(email: string, token: string) {
  const { data, error } = await getSupabaseClient().auth.verifyOtp({
    email: email.trim().toLowerCase(),
    token: token.trim(),
    type: 'email',
  });

  if (error) throw error;
  return data;
}

export async function requestAccountEmailChange(email: string) {
  const { error } = await getSupabaseClient().auth.updateUser({
    email: email.trim().toLowerCase(),
  });
  if (error) throw error;
}

export async function signOut() {
  const { error } = await getSupabaseClient().auth.signOut();
  if (error) throw error;
}
