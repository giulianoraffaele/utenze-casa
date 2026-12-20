import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { configurato, supabase } from '../lib/supabase'

type Stato = 'verifica' | 'anonimo' | 'recupero' | 'non-membro' | 'ok'

export function AuthGate({ children }: { children: ReactNode }) {
  const [sessione, setSessione] = useState<Session | null>(null)
  const [stato, setStato] = useState<Stato>('verifica')

  useEffect(() => {
    if (!configurato) return
    supabase.auth.getSession().then(({ data }) => {
      setSessione(data.session)
      if (!data.session) setStato('anonimo')
    })
    const { data } = supabase.auth.onAuthStateChange((evento, s) => {
      setSessione(s)
      if (evento === 'PASSWORD_RECOVERY') setStato('recupero')
      else if (!s) setStato('anonimo')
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
        if (annullato) return
        setStato((s) => (s === 'recupero' ? s : !error && data && data.length > 0 ? 'ok' : 'non-membro'))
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
  if (stato === 'recupero') return <NuovaPassword onFatto={() => setStato('verifica')} />
  if (stato === 'anonimo' || !sessione) return <Login />
  if (stato === 'non-membro')
    return (
      <Schermo titolo="Accesso non autorizzato">
        <p>
          L'account <strong>{sessione.user.email}</strong> non è tra i membri autorizzati a usare l'app. Chiedi
          all'amministratore di aggiungerlo.
        </p>
        <button className="btn" onClick={() => supabase.auth.signOut()}>
          Esci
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

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errore, setErrore] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [invio, setInvio] = useState(false)

  async function accedi(e: FormEvent) {
    e.preventDefault()
    setInvio(true)
    setErrore(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setInvio(false)
    if (error)
      setErrore(/invalid/i.test(error.message) ? 'Email o password non corretti.' : error.message)
  }

  async function recupera() {
    if (!email.trim()) {
      setErrore('Scrivi prima la tua email, poi tocca "Password dimenticata".')
      return
    }
    setErrore(null)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin + window.location.pathname,
    })
    if (error) setErrore(error.message)
    else setInfo('Ti abbiamo inviato un\'email con il link per scegliere una nuova password.')
  }

  return (
    <Schermo titolo="Utenze di casa">
      <form onSubmit={accedi} className="form">
        <label className="campo">
          <span>Email</span>
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="campo">
          <span>Password</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {errore && <p className="msg errore">{errore}</p>}
        {info && <p className="msg info">{info}</p>}
        <button className="btn primario largo" disabled={invio}>
          {invio ? 'Accesso…' : 'Accedi'}
        </button>
        <button type="button" className="btn-link" onClick={recupera}>
          Password dimenticata?
        </button>
      </form>
    </Schermo>
  )
}

export function NuovaPassword({ onFatto }: { onFatto: () => void }) {
  const [password, setPassword] = useState('')
  const [errore, setErrore] = useState<string | null>(null)

  async function salva(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.auth.updateUser({ password })
    if (error) setErrore(error.message)
    else onFatto()
  }

  return (
    <Schermo titolo="Nuova password">
      <form onSubmit={salva} className="form">
        <label className="campo">
          <span>Scegli una nuova password (almeno 8 caratteri)</span>
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {errore && <p className="msg errore">{errore}</p>}
        <button className="btn primario largo">Salva password</button>
      </form>
    </Schermo>
  )
}
