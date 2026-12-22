import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import DOMPurify from 'dompurify'
import { marked } from 'marked'
import { apriFile, nomeFile } from '../lib/files'
import { messaggioErrore, useImmobiliOrdinati, type Vista } from '../lib/store'

export function Pagina({
  titolo,
  indietro,
  azioni,
  children,
}: {
  titolo: string
  indietro?: boolean
  azioni?: ReactNode
  children: ReactNode
}) {
  const nav = useNavigate()
  return (
    <section className="pagina">
      <header className="testata">
        {indietro && (
          <button className="icona-btn" aria-label="Indietro" onClick={() => nav(-1)}>
            ←
          </button>
        )}
        <h1>{titolo}</h1>
        <div className="testata-azioni">{azioni}</div>
      </header>
      <div className="contenuto">{children}</div>
    </section>
  )
}

export function Fab({ to, etichetta }: { to: string; etichetta: string }) {
  return (
    <Link to={to} className="fab" aria-label={etichetta} title={etichetta}>
      +
    </Link>
  )
}

export function Markdown({ testo }: { testo: string | null }) {
  const html = useMemo(
    () => (testo ? DOMPurify.sanitize(marked.parse(testo, { async: false, breaks: true })) : ''),
    [testo],
  )
  if (!testo) return null
  return <div className="markdown" dangerouslySetInnerHTML={{ __html: html }} />
}

export function Riga({ etichetta, children }: { etichetta: string; children: ReactNode }) {
  return (
    <div className="riga-dettaglio">
      <dt>{etichetta}</dt>
      <dd>{children}</dd>
    </div>
  )
}

export function BottoneFile({ path, etichetta }: { path: string | null; etichetta: string }) {
  const [errore, setErrore] = useState<string | null>(null)
  if (!path) return null
  return (
    <span className="file-btn-wrap">
      <button
        type="button"
        className="btn file-btn"
        title={nomeFile(path)}
        onClick={() => apriFile(path).catch((e) => setErrore(messaggioErrore(e)))}
      >
        📄 {etichetta}
      </button>
      {errore && <span className="msg errore">{errore}</span>}
    </span>
  )
}

export function Vuoto({ children }: { children: ReactNode }) {
  return <p className="vuoto">{children}</p>
}

/** Campo file del modulo: mostra il file attuale e permette di sostituirlo o rimuoverlo. */
export function CampoFile({
  etichetta,
  path,
  nuovo,
  rimosso,
  onNuovo,
  onRimosso,
}: {
  etichetta: string
  path: string | null
  nuovo: File | null
  rimosso: boolean
  onNuovo: (f: File | null) => void
  onRimosso: (r: boolean) => void
}) {
  const attuale = path && !rimosso && !nuovo
  return (
    <div className="campo">
      <span>{etichetta}</span>
      {attuale && (
        <div className="file-attuale">
          <BottoneFile path={path} etichetta={nomeFile(path)} />
          <button type="button" className="btn-link pericolo" onClick={() => onRimosso(true)}>
            Rimuovi
          </button>
        </div>
      )}
      {nuovo && (
        <div className="file-attuale">
          <span className="file-nome">📎 {nuovo.name}</span>
          <button type="button" className="btn-link" onClick={() => onNuovo(null)}>
            Annulla
          </button>
        </div>
      )}
      {!attuale && !nuovo && (
        <input
          type="file"
          accept="application/pdf,image/*,.xlsx,.xls,.ods,.docx,.doc,.odt,.csv,.txt,.zip,.eml,.msg"
          onChange={(e) => {
            onNuovo(e.target.files?.[0] ?? null)
            e.target.value = ''
          }}
        />
      )}
    </div>
  )
}

/** Menu per scegliere un immobile ('' = tutti). */
export function SelettoreImmobile({
  valore,
  onCambia,
  tutti = 'Tutti gli immobili',
}: {
  valore: string
  onCambia: (id: string) => void
  tutti?: string
}) {
  const immobili = useImmobiliOrdinati()
  return (
    <select value={valore} onChange={(e) => onCambia(e.target.value)} aria-label="Immobile">
      <option value="">{tutti}</option>
      {immobili.map((i) => (
        <option key={i.id} value={i.id}>
          {i.nome}
        </option>
      ))}
    </select>
  )
}

/** Scelta tra utenze, imposte sull'immobile o entrambe. */
export function SelettoreVista({ vista, onCambia }: { vista: Vista; onCambia: (v: Vista) => void }) {
  const voci: [Vista, string][] = [
    ['utenza', 'Utenze'],
    ['imposta', 'Imposte'],
    ['tutto', 'Tutto'],
  ]
  return (
    <div className="segmenti" role="group" aria-label="Voci da mostrare">
      {voci.map(([k, l]) => (
        <button key={k} type="button" aria-pressed={vista === k} className={vista === k ? 'attivo' : ''} onClick={() => onCambia(k)}>
          {l}
        </button>
      ))}
    </div>
  )
}
