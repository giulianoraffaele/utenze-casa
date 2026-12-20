import { createClient } from '@supabase/supabase-js'
import { SUPABASE_KEY, SUPABASE_URL } from '../config'

export const configurato = SUPABASE_KEY.length > 0

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY || 'chiave-mancante', {
  auth: {
    // Con il flusso PKCE i link di recupero password usano ?code=...
    // e non interferiscono con il routing basato su "#/".
    flowType: 'pkce',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
