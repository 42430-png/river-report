import { supabase } from './supabase.js';

export async function signInAdmin(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.session;
}

export async function verifyAdmin() {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (!sessionData.session) return false;

  // Authorization is decided by the existing SECURITY DEFINER function; admin_users is never queried from the client.
  const { data, error } = await supabase.rpc('is_admin');
  if (error) throw error;
  return data === true;
}

export async function signOutAdmin() {
  const { error } = await supabase.auth.signOut();
  if (error) {
    const { error: localError } = await supabase.auth.signOut({ scope: 'local' });
    if (localError) throw error;
    return false;
  }
  return true;
}

export function onAuthStateChange(callback) {
  return supabase.auth.onAuthStateChange(callback).data.subscription;
}
