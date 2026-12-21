import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { BottoneFile, CampoFile, Pagina, Riga, Vuoto } from '../components/ui'
import { caricaFile, rimuoviFile } from '../lib/files'
import { dataIt, nuovoId, oggiIso } from '../lib/format'
import { messaggioErrore, useDati } from '../lib/store'
import type { Documento } from '../lib/types'

export function DocumentoDettaglio() {
  const { id } = useParams()
  const nav = useNavigate()
  const { dati, fornitoreById, immobileById, elimina } = useDati()
  const [errore, setErrore] = useState<string | null>(null)
  const d = dati.documenti.find((x) => x.id === id)
  if (!d)
    return (
      <Pagina titolo="Documento" indietro>
        <Vuoto>Documento non trovato.</Vuoto>
      </Pagina>
    )
  const forn = d.fornitore_id ? fornitoreById.get(d.fornitore_id) : undefined

  async function cancella() {
    if (!confirm('Eliminare questo documento e il relativo file?')) return
    try {
      await elimina('documenti', [d!.id])
      nav(-1)
    } catch (e) {
      setErrore(messaggioErrore(e))
    }
  }

  return (
    <Pagina
      titolo="Documento"
      indietro
      azioni={
        <Link className="btn piccolo" to={`/documenti/${d.id}/modifica`}>
          Modifica
        </Link>
      }
    >
      <dl className="card dettagli">
        <Riga etichetta="Utenza">{forn ? <Link to={`/fornitori/${forn.id}`}>{forn.descrizione}</Link> : '—'}</Riga>
        <Riga etichetta="Immobile">
          {forn?.immobile_id && immobileById.get(forn.immobile_id) ? (
            <Link to={`/immobili/${forn.immobile_id}`}>{immobileById.get(forn.immobile_id)!.nome}</Link>
          ) : (
            '—'
          )}
        </Riga>
        <Riga etichetta="Data">{dataIt(d.data)}</Riga>
        <Riga etichetta="Descrizione">{d.descrizione || '—'}</Riga>
      </dl>
      {d.documento_path && (
        <div className="card azioni-file">
          <BottoneFile path={d.documento_path} etichetta="Vedi documento" />
        </div>
      )}
      {errore && <p className="msg errore">{errore}</p>}
      <button className="btn pericolo largo" onClick={cancella}>
        Elimina documento
      </button>
    </Pagina>
  )
}

export function DocumentoForm() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const { dati, salva } = useDati()
  const esistente = id ? dati.documenti.find((x) => x.id === id) : undefined
  const [d, setD] = useState<Documento>(
    () =>
      (esistente && { ...esistente }) || {
        id: nuovoId(),
        fornitore_id: params.get('fornitore'),
        data: oggiIso(),
        descrizione: '',
        documento_path: null,
      },
  )
  const [file, setFile] = useState<File | null>(null)
  const [rimosso, setRimosso] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)
  const [invio, setInvio] = useState(false)
  const fornitori = useMemo(
    () => [...dati.fornitori].sort((a, b) => a.descrizione.localeCompare(b.descrizione, 'it')),
    [dati.fornitori],
  )

  if (id && !esistente)
    return (
      <Pagina titolo="Modifica documento" indietro>
        <Vuoto>Documento non trovato.</Vuoto>
      </Pagina>
    )

  async function invia(e: FormEvent) {
    e.preventDefault()
    setInvio(true)
    let caricato: string | null = null
    try {
      const riga: Documento = { ...d, descrizione: d.descrizione?.trim() || null }
      let vecchio: string | null = null
      if (file || rimosso) {
        vecchio = d.documento_path
        caricato = file ? await caricaFile(`documenti/${d.id}`, file) : null
        riga.documento_path = caricato
      }
      await salva('documenti', riga)
      await rimuoviFile([vecchio])
      nav(`/documenti/${riga.id}`, { replace: true })
    } catch (err) {
      await rimuoviFile([caricato]).catch(() => {})
      setErrore(messaggioErrore(err))
      setInvio(false)
    }
  }

  return (
    <Pagina titolo={esistente ? 'Modifica documento' : 'Nuovo documento'} indietro>
      <form className="form card" onSubmit={invia}>
        <label className="campo">
          <span>Utenza (fornitore)</span>
          <select required value={d.fornitore_id ?? ''} onChange={(e) => setD({ ...d, fornitore_id: e.target.value || null })}>
            <option value="">—</option>
            {fornitori.map((f) => (
              <option key={f.id} value={f.id}>
                {f.descrizione}
              </option>
            ))}
          </select>
        </label>
        <label className="campo">
          <span>Data</span>
          <input type="date" value={d.data ?? ''} onChange={(e) => setD({ ...d, data: e.target.value || null })} />
        </label>
        <label className="campo">
          <span>Descrizione</span>
          <input value={d.descrizione ?? ''} onChange={(e) => setD({ ...d, descrizione: e.target.value })} />
        </label>
        <CampoFile
          etichetta="Documento"
          path={d.documento_path}
          nuovo={file}
          rimosso={rimosso}
          onNuovo={setFile}
          onRimosso={setRimosso}
        />
        {errore && <p className="msg errore">{errore}</p>}
        <div className="form-azioni">
          <button type="button" className="btn" onClick={() => nav(-1)}>
            Annulla
          </button>
          <button className="btn primario" disabled={invio}>
            {invio ? 'Salvataggio…' : 'Salva'}
          </button>
        </div>
      </form>
    </Pagina>
  )
}
