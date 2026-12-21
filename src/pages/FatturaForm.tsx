import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { CampoFile, Pagina, SelettoreImmobile, Vuoto } from '../components/ui'
import { caricaFile, rimuoviFile } from '../lib/files'
import { leggiImporto, nuovoId, oggiIso } from '../lib/format'
import { messaggioErrore, useDati, useTipiOrdinati } from '../lib/store'
import type { Fattura } from '../lib/types'

export default function FatturaForm() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const { dati, fornitoreById, salva } = useDati()
  const tipi = useTipiOrdinati()
  const esistente = id ? dati.fatture.find((f) => f.id === id) : undefined

  const [f, setF] = useState<Fattura>(() => {
    if (esistente) return { ...esistente }
    const fornitore_id = params.get('fornitore')
    const tipo_utenza_id =
      params.get('tipo') ?? (fornitore_id ? (fornitoreById.get(fornitore_id)?.tipo_utenza_id ?? null) : null)
    return {
      id: nuovoId(),
      tipo_utenza_id,
      fornitore_id,
      data_emissione: oggiIso(),
      data_addebito: null,
      descrizione: '',
      importo: null,
      addebitato: false,
      note: '',
      fattura_path: null,
      allegato_path: null,
    }
  })
  // L'immobile non si salva sulla fattura: deriva dal contratto (fornitore). Qui serve a filtrare i contratti.
  const [immobile, setImmobile] = useState<string>(
    () => (f.fornitore_id ? fornitoreById.get(f.fornitore_id)?.immobile_id : null) ?? params.get('immobile') ?? '',
  )
  const [importoTesto, setImportoTesto] = useState(f.importo == null ? '' : String(f.importo).replace('.', ','))
  const [fileFattura, setFileFattura] = useState<File | null>(null)
  const [fileAllegato, setFileAllegato] = useState<File | null>(null)
  const [rimuoviFattura, setRimuoviFattura] = useState(false)
  const [rimuoviAllegato, setRimuoviAllegato] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)
  const [invio, setInvio] = useState(false)

  const fornitori = useMemo(
    () =>
      dati.fornitori
        .filter((x) => !f.tipo_utenza_id || x.tipo_utenza_id === f.tipo_utenza_id || x.id === f.fornitore_id)
        .filter((x) => !immobile || x.immobile_id === immobile || x.id === f.fornitore_id)
        .sort((a, b) => a.descrizione.localeCompare(b.descrizione, 'it')),
    [dati.fornitori, f.tipo_utenza_id, f.fornitore_id, immobile],
  )

  if (id && !esistente)
    return (
      <Pagina titolo="Modifica fattura" indietro>
        <Vuoto>Fattura non trovata.</Vuoto>
      </Pagina>
    )

  const set = <K extends keyof Fattura>(k: K, v: Fattura[K]) => setF((x) => ({ ...x, [k]: v }))

  async function invia(e: FormEvent) {
    e.preventDefault()
    const importo = leggiImporto(importoTesto)
    if (importo != null && Number.isNaN(importo)) {
      setErrore('Importo non valido: usa un numero come 45,90 (negativo per un accredito).')
      return
    }
    setInvio(true)
    setErrore(null)
    const caricati: string[] = []
    try {
      const riga: Fattura = {
        ...f,
        importo,
        descrizione: f.descrizione?.trim() || null,
        note: f.note?.trim() || null,
      }
      const vecchi: (string | null)[] = []
      if (fileFattura || rimuoviFattura) {
        vecchi.push(f.fattura_path)
        riga.fattura_path = fileFattura ? await caricaFile(`fatture/${f.id}`, fileFattura) : null
        if (riga.fattura_path) caricati.push(riga.fattura_path)
      }
      if (fileAllegato || rimuoviAllegato) {
        vecchi.push(f.allegato_path)
        riga.allegato_path = fileAllegato ? await caricaFile(`fatture/${f.id}`, fileAllegato) : null
        if (riga.allegato_path) caricati.push(riga.allegato_path)
      }
      await salva('fatture', riga)
      await rimuoviFile(vecchi)
      nav(`/fatture/${riga.id}`, { replace: true })
    } catch (err) {
      await rimuoviFile(caricati).catch(() => {})
      setErrore(messaggioErrore(err))
      setInvio(false)
    }
  }

  return (
    <Pagina titolo={esistente ? 'Modifica fattura' : 'Nuova fattura'} indietro>
      <form className="form card" onSubmit={invia}>
        <label className="campo">
          <span>Immobile</span>
          <SelettoreImmobile
            valore={immobile}
            tutti="—"
            onCambia={(v) => {
              setImmobile(v)
              setF((x) => ({
                ...x,
                fornitore_id:
                  x.fornitore_id && v && fornitoreById.get(x.fornitore_id)?.immobile_id !== v ? null : x.fornitore_id,
              }))
            }}
          />
        </label>
        <label className="campo">
          <span>Utenza</span>
          <select
            value={f.tipo_utenza_id ?? ''}
            onChange={(e) => {
              const t = e.target.value || null
              setF((x) => ({
                ...x,
                tipo_utenza_id: t,
                fornitore_id:
                  x.fornitore_id && t && fornitoreById.get(x.fornitore_id)?.tipo_utenza_id !== t ? null : x.fornitore_id,
              }))
            }}
          >
            <option value="">—</option>
            {tipi.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="campo">
          <span>Fornitore</span>
          <select
            value={f.fornitore_id ?? ''}
            onChange={(e) => {
              const fo = e.target.value || null
              const immFo = fo ? fornitoreById.get(fo)?.immobile_id : null
              if (immFo) setImmobile(immFo)
              setF((x) => ({
                ...x,
                fornitore_id: fo,
                tipo_utenza_id: (fo && fornitoreById.get(fo)?.tipo_utenza_id) || x.tipo_utenza_id,
              }))
            }}
          >
            <option value="">—</option>
            {fornitori.map((x) => (
              <option key={x.id} value={x.id}>
                {x.descrizione}
              </option>
            ))}
          </select>
        </label>
        <div className="campi-affiancati">
          <label className="campo">
            <span>Data emissione</span>
            <input
              type="date"
              value={f.data_emissione ?? ''}
              onChange={(e) => set('data_emissione', e.target.value || null)}
            />
          </label>
          <label className="campo">
            <span>Data addebito/accredito</span>
            <input
              type="date"
              value={f.data_addebito ?? ''}
              onChange={(e) => set('data_addebito', e.target.value || null)}
            />
          </label>
        </div>
        <label className="campo">
          <span>Descrizione</span>
          <textarea rows={2} value={f.descrizione ?? ''} onChange={(e) => set('descrizione', e.target.value)} />
        </label>
        <label className="campo">
          <span>Importo (€) — negativo per un accredito</span>
          <input
            inputMode="decimal"
            placeholder="es. 45,90"
            value={importoTesto}
            onChange={(e) => setImportoTesto(e.target.value)}
          />
        </label>
        <label className="campo-check">
          <input type="checkbox" checked={f.addebitato} onChange={(e) => set('addebitato', e.target.checked)} />
          <span>Addebitato/accreditato</span>
        </label>
        <label className="campo">
          <span>Note (supporta il formato Markdown)</span>
          <textarea rows={5} value={f.note ?? ''} onChange={(e) => set('note', e.target.value)} />
        </label>
        <CampoFile
          etichetta="Fattura"
          path={f.fattura_path}
          nuovo={fileFattura}
          rimosso={rimuoviFattura}
          onNuovo={setFileFattura}
          onRimosso={setRimuoviFattura}
        />
        <CampoFile
          etichetta="Allegato"
          path={f.allegato_path}
          nuovo={fileAllegato}
          rimosso={rimuoviAllegato}
          onNuovo={setFileAllegato}
          onRimosso={setRimuoviAllegato}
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
