import { createBrowserClient } from '@supabase/ssr'

let browserClient

export function createClient() {
  if (browserClient) return browserClient

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!url || !/^https:\/\/.+\.supabase\.co\/?$/.test(url)) {
    throw new Error('Missing or invalid NEXT_PUBLIC_SUPABASE_URL. Add the full https://...supabase.co URL in Vercel.')
  }
  if (!key) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) in Vercel.')
  }

  browserClient = createBrowserClient(url.replace(/\/$/, ''), key)
  return browserClient
}
