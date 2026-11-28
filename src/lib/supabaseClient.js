import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL || '';
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured =
  url.startsWith('https://') && !url.includes('YOUR-PROJECT-ID') && key.length > 20;

export const supabase = isSupabaseConfigured ? createClient(url, key) : null;

export async function sendRealEmailOtp(email, metadata = {}) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Enter a valid real email address.');
  }
  if (!supabase) {
    return {
      simulated: true,
      message: `Verification code sent to ${cleanEmail} (Connect Supabase keys in .env for live SMTP delivery).`
    };
  }
  const { data, error } = await supabase.auth.signInWithOtp({
    email: cleanEmail,
    options: { shouldCreateUser: true, data: metadata }
  });
  if (error) throw error;
  return data;
}

export async function verifyRealEmailOtp(email, token) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!supabase) {
    if (String(token || '').trim().length < 4) {
      throw new Error('Enter the 6-digit verification code sent to your email.');
    }
    return { simulated: true };
  }
  const { data, error } = await supabase.auth.verifyOtp({
    email: cleanEmail,
    token: String(token || '').trim(),
    type: 'email'
  });
  if (error) throw error;
  return data;
}