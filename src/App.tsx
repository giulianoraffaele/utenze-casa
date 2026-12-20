import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react'
import { HashRouter, Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthGate } from './components/Auth'
import { ImportaFile } from './components/ImportaFile'
import { Pagina } from './components/ui'
import { DataProvider, useDati } from './lib/store'
import { supabase } from './lib/supabase'
import { DocumentoDettaglio, DocumentoForm } from './pages/Documenti'
import FatturaDettaglio from './pages/FatturaDettaglio'
import FatturaForm from './pages/FatturaForm'
import Fatture from './pages/Fatture'
import Fornitori, { FornitoreDettaglio, FornitoreForm } from './pages/Fornitori'
import Riepilogo from './pages/Riepilogo'
import Utenze, { UtenzaDettaglio, UtenzaForm } from './pages/Utenze'

// Il grafico (Chart.js) si scarica solo quando serve.
const Grafici = lazy(() => import('./pages/Grafici'))

const VOCI = [
  { to: '/', label: 'Riepilogo', icona: '🏠', fine: true },
  { to: '/fatture', label: 'Fatture', icona: '🧾' },
  { to: '/fornitori', label: 'Fornitori', icona: '🏢' },
  { to: '/utenze', label: 'Utenze', icona: '💡' },
  { to: '/grafici', label: 'Grafici', icona: '📊' },
]

function ScrollInAlto() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function Shell() {
  const { caricamento, errore, ricarica, dati } = useDati()
  const primoCaricamento = caricamento && dati.fatture.length === 0 && dati.tipi.length === 0

  return (
    <div className="app">
      <nav className="nav" aria-label="Sezioni">
        <div className="nav-marchio">
          <span aria-hidden>🏠</span> Utenze di casa
        </div>
        {VOCI.map((v) => (
          <NavLink key={v.to} to={v.to} end={v.fine} className="nav-voce">
            <span className="nav-icona" aria-hidden>
              {v.icona}
            </span>
            <span className="nav-label">{v.label}</span>
          </NavLink>
        ))}
        <Link to="/account" className="nav-voce nav-account">
          <span className="nav-icona" aria-hidden>
            👤
          </span>
          <span className="nav-label">Account</span>
        </Link>
      </nav>
      <main className="principale">
        {errore ? (
          <div className="pagina">
            <div className="contenuto">
              <p className="msg errore">Impossibile caricare i dati: {errore}</p>
              <button className="btn" onClick={() => ricarica()}>
                Riprova
              </button>
            </div>
          </div>
        ) : primoCaricamento ? (
          <div className="caricamento-pagina">Caricamento dei dati…</div>
        ) : (
          <Routes>
            <Route path="/" element={<Riepilogo />} />
            <Route path="/fatture" element={<Fatture />} />
            <Route path="/fatture/nuova" element={<FatturaForm key="nuova" />} />
            <Route path="/fatture/:id" element={<FatturaDettaglio />} />
            <Route path="/fatture/:id/modifica" element={<FatturaForm />} />
            <Route path="/fornitori" element={<Fornitori />} />
            <Route path="/fornitori/nuovo" element={<FornitoreForm key="nuovo" />} />
            <Route path="/fornitori/:id" element={<FornitoreDettaglio />} />
            <Route path="/fornitori/:id/modifica" element={<FornitoreForm />} />
            <Route path="/utenze" element={<Utenze />} />
            <Route path="/utenze/nuova" element={<UtenzaForm key="nuova" />} />
            <Route path="/utenze/:id" element={<UtenzaDettaglio />} />
            <Route path="/utenze/:id/modifica" element={<UtenzaForm />} />
            <Route path="/documenti/nuovo" element={<DocumentoForm key="nuovo" />} />
            <Route path="/documenti/:id" element={<DocumentoDettaglio />} />
            <Route path="/documenti/:id/modifica" element={<DocumentoForm />} />
            <Route
              path="/grafici"
              element={
                <Suspense fallback={<div className="caricamento-pagina">Caricamento dei grafici…</div>}>
                  <Grafici />
                </Suspense>
              }
            />
            <Route path="/account" element={<Account />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
    </div>
  )
}

function Account() {
  const { ricarica, caricamento } = useDati()
  const [email, setEmail] = useState<string | undefined>()
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; testo: string } | null>(null)

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email))
  }, [])

  async function cambia(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.auth.updateUser({ password })
    setMsg(error ? { ok: false, testo: error.message } : { ok: true, testo: 'Password aggiornata.' })
    if (!error) setPassword('')
  }

  return (
    <Pagina titolo="Account">
      <div className="card">
        <p>
          Accesso effettuato come <strong>{email ?? '…'}</strong>
        </p>
        <div className="form-azioni">
          <button className="btn" disabled={caricamento} onClick={() => ricarica()}>
            {caricamento ? 'Aggiornamento…' : 'Aggiorna i dati'}
          </button>
          <button className="btn pericolo" onClick={() => supabase.auth.signOut()}>
            Esci
          </button>
        </div>
      </div>
      <form className="card form" onSubmit={cambia}>
        <h2 className="titolo-sezione">Cambia password</h2>
        <label className="campo">
          <span>Nuova password (almeno 8 caratteri)</span>
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {msg && <p className={'msg ' + (msg.ok ? 'info' : 'errore')}>{msg.testo}</p>}
        <button className="btn primario">Salva password</button>
      </form>
      <ImportaFile />
      <p className="sottotitolo centrato">
        Per installare l'app su Android: apri questa pagina con Chrome, tocca il menu ⋮ e scegli «Aggiungi a schermata
        Home» (o «Installa app»).
      </p>
    </Pagina>
  )
}

export default function App() {
  return (
    <AuthGate>
      <DataProvider>
        <HashRouter>
          <ScrollInAlto />
          <Shell />
        </HashRouter>
      </DataProvider>
    </AuthGate>
  )
}
