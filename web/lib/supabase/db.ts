import {ENV_CONFIG} from 'common/envs/constants'
import {createClient} from 'common/supabase/utils'

let currentToken: string | undefined

// The web never signs in to Supabase: a member is known by their Firebase token, which
// `updateSupabaseAuth` puts on the requests. Left on, Supabase's own session costs every request a
// lock shared by all the tabs of the browser (`lock:sb-…-auth-token`): a tab that waits 5 seconds for
// it takes it by force, and the tab that held it fails with "Lock broken by another request with the
// 'steal' option". With no session to keep there is no lock, nothing written to localStorage, and no
// token read from the address of the page.
const NO_SUPABASE_SESSION = {
  auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false},
}

export function initSupabaseClient() {
  // Prefer explicit env overrides when available (useful for local Supabase via Docker)
  const urlOverride = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  const anonKeyOverride = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY

  if (urlOverride && anonKeyOverride) {
    // debug('Initializing Supabase client (env URL override)', {urlOverride, anonKeyOverride})
    return createClient(urlOverride, anonKeyOverride, NO_SUPABASE_SESSION)
  } else if (process.env.NEXT_PUBLIC_ISOLATED_ENV) {
    throw new Error(
      `You are running isolated tests (NEXT_PUBLIC_ISOLATED_ENV=true), so you do not want to call the remote supabase. ${{
        urlOverride,
        anonKeyOverride,
      }}`,
    )
  }

  if (urlOverride || anonKeyOverride) {
    console.warn(
      'Supabase env override is partially set. Both SUPABASE_URL and ANON_KEY are required. Falling back to ENV_CONFIG.',
    )
  }

  // Default: use instanceId and anon key from ENV_CONFIG
  // Note: createClient accepts either instanceId or full URL
  // console.debug('Initializing Supabase client', ENV_CONFIG.supabaseInstanceId)
  return createClient(
    ENV_CONFIG.supabaseInstanceId,
    ENV_CONFIG.supabaseAnonKey,
    NO_SUPABASE_SESSION,
  )
}

export function updateSupabaseAuth(token?: string) {
  if (currentToken != token) {
    currentToken = token
    if (token == null) {
      // db['rest'].headers['Authorization']
      db['realtime'].setAuth(null)
    } else {
      db['rest'].headers.set('Authorization', `Bearer ${token}`)
      db['realtime'].setAuth(token)
    }
  }
}

export const db = initSupabaseClient()
