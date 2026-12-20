import { createClient } from '@supabase/supabase-js'
import { SUPABASE_KEY, SUPABASE_URL } from '../config'

export const configurato = SUPABASE_KEY.length > 0

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY || 'chiave-mancante', {
  auth: {
    // Con il flusso PKCE, al ritorno dall'accesso Google l'indirizzo contiene ?code=...
    // e non interferisce con il routing dell'app basato su "#/".
    flowType: 'pkce',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
