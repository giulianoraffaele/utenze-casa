import { useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { configurato, supabase } from '../lib/supabase'

type Stato = 'verifica' | 'anonimo' | 'non-membro' | 'ok'

const NON_AUTORIZZATO =
  "Questo account Google non è autorizzato a usare l'app. Accedi con un account autorizzato oppure chiedi di essere aggiunto."

/** Traduce gli errori che Supabase restituisce nell'indirizzo dopo l'accesso con Google. */
function traduciErrore(testo: string): string {
  if (/database error saving new user|signups? not allowed|not authori[sz]ed|non autorizzato/i.test(testo))
    return NON_AUTORIZZATO
  if (/access_denied|cancel/i.test(testo)) return 'Accesso annullato.'
  if (/provider is not enabled|unsupported provider/i.test(testo))
    return "L'accesso con Google non è ancora attivo nel progetto Supabase."
  return `Accesso non riuscito: ${testo}`
}

/**
 * Se l'accesso con Google non è andato a buon fine, Supabase torna all'app con
 * "?error=...&error_description=..." nell'indirizzo. Lo leggiamo all'avvio.
 */
function erroreDallIndirizzo(): string | null {
  const url = new URL(window.location.href)
  const frammento = new URLSearchParams(url.hash.replace(/^#/, ''))
  const testo =
    url.searchParams.get('error_description') ??
    frammento.get('error_description') ??
    url.searchParams.get('error') ??
    frammento.get('error')
  return testo ? traduciErrore(testo) : null
}

const erroreIniziale = erroreDallIndirizzo()

export function AuthGate({ children }: { children: ReactNode }) {
  const [sessione, setSessione] = useState<Session | null>(null)
  const [stato, setStato] = useState<Stato>('verifica')

  useEffect(() => {
    if (!configurato) return
    supabase.auth.getSession().then(({ data }) => {
      // Toglie i parametri d'errore dall'indirizzo, dopo che Supabase li ha letti.
      if (erroreIniziale) window.history.replaceState(null, '', window.location.pathname)
      setSessione(data.session)
      if (!data.session) setStato('anonimo')
    })
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => {
      setSessione(s)
      if (!s) setStato('anonimo')
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // Verifica che l'email sia tra i membri autorizzati.
  const email = sessione?.user.email
  useEffect(() => {
    if (!email) return
    let annullato = false
    supabase
      .from('membri')
      .select('email')
      .limit(1)
      .then(({ data, error }) => {
        if (!annullato) setStato(!error && data && data.length > 0 ? 'ok' : 'non-membro')
      })
    return () => {
      annullato = true
    }
  }, [email])

  if (!configurato)
    return (
      <Schermo titolo="Configurazione mancante">
        <p>Manca la chiave pubblica di Supabase (VITE_SUPABASE_KEY).</p>
      </Schermo>
    )
  if (stato === 'verifica') return <div className="caricamento-pagina">Caricamento…</div>
  if (stato === 'anonimo' || !sessione) return <Login errore={erroreIniziale} />
  if (stato === 'non-membro')
    return (
      <Schermo titolo="Accesso non autorizzato">
        <p>
          L'account <strong>{sessione.user.email}</strong> non è tra i membri autorizzati a usare l'app.
        </p>
        <button className="btn largo" onClick={() => supabase.auth.signOut()}>
          Esci e usa un altro account
        </button>
      </Schermo>
    )
  return <>{children}</>
}

function Schermo({ titolo, children }: { titolo: string; children: ReactNode }) {
  return (
    <main className="schermo-auth">
      <div className="card auth-card">
        <div className="auth-logo" aria-hidden>
          🏠
        </div>
        <h1>{titolo}</h1>
        {children}
      </div>
    </main>
  )
}

function Login({ errore }: { errore: string | null }) {
  const [messaggio, setMessaggio] = useState(errore)
  const [invio, setInvio] = useState(false)

  async function accedi() {
    setInvio(true)
    setMessaggio(null)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        // Dopo l'accesso Google riporta qui (l'indirizzo deve essere tra i "Redirect URLs" di Supabase).
        redirectTo: window.location.origin + window.location.pathname,
        // Fa sempre scegliere l'account, utile se sul telefono ci sono più account Google.
        queryParams: { prompt: 'select_account' },
      },
    })
    // Se tutto va bene il browser passa alla pagina di Google; qui si arriva solo in caso di errore.
    if (error) {
      setMessaggio(traduciErrore(error.message))
      setInvio(false)
    }
  }

  return (
    <Schermo titolo="Utenze di casa">
      <p className="centrato secondario">Accedi con il tuo account Google.</p>
      {messaggio && <p className="msg errore">{messaggio}</p>}
      <button className="btn-google" onClick={accedi} disabled={invio}>
        <LogoGoogle />
        <span>{invio ? 'Apertura di Google…' : 'Accedi con Google'}</span>
      </button>
      <a className="link-privacy" href={`${import.meta.env.BASE_URL}privacy.html`}>
        Informativa sulla privacy
      </a>
    </Schermo>
  )
}

function LogoGoogle() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden>
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  )
}
