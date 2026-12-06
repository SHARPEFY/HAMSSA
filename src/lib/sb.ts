import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export function getConfig() {
  const env = (import.meta as any).env || {}
  const url = env.VITE_SUPABASE_URL || localStorage.getItem('sb_url') || ''
  const key = env.VITE_SUPABASE_ANON_KEY || localStorage.getItem('sb_key') || ''
  return { url, key, fromEnv: !!env.VITE_SUPABASE_URL, turnstile: env.VITE_TURNSTILE_SITE_KEY || '', vapid: env.VITE_VAPID_PUBLIC_KEY || '' }
}
let client: SupabaseClient | null = null
export function supabase(): SupabaseClient | null {
  const c = getConfig(); if (!c.url || !c.key) return null
  return (client ??= createClient(c.url, c.key, { auth: { persistSession: true, autoRefreshToken: true } }))
}
