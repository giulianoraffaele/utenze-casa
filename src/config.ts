// Indirizzo del progetto Supabase e chiave pubblica ("publishable" / "anon").
// La chiave pubblica è pensata per stare nel codice dell'app: i dati sono
// protetti dalle regole di sicurezza (RLS) del database, non da questa chiave.
// Si possono sovrascrivere con le variabili VITE_SUPABASE_URL e VITE_SUPABASE_KEY.
export const SUPABASE_URL: string =
  import.meta.env.VITE_SUPABASE_URL || 'https://xukrcjqdyulrqksdclkf.supabase.co'

export const SUPABASE_KEY: string =
  import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_jtgs3EU3fGmqnU1VBqrh-Q_dFb5WNks'

// Bucket di Supabase Storage che contiene i PDF.
export const BUCKET = 'file'
