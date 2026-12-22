import { Fragment, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { FatturaItem } from '../components/FatturaItem'
import { Fab, Markdown, Pagina, Vuoto } from '../components/ui'
import { annoDi, dataRif, euro, fornitoreAttivo, nuovoId, perDataDesc, somma } from '../lib/format'
import { messaggioErrore, useDati, useTipiOrdinati } from '../lib/store'
import type { TipoUtenza } from '../lib/types'
import { FornitoreItem } from './Fornitori'

export default function Utenze() {
  const { dati } = useDati()
  const tipi = useTipiOrdinati()
  const anno = new Date().getFullYear()

  return (
    <Pagina titolo="Utenze">
      {(['utenza', 'imposta'] as const).map((categoria) => {
        const gruppo = tipi.filter((t) => (t.categoria ?? 'utenza') === categoria)
        if (gruppo.length === 0) return null
        return (
          <Fragment key={categoria}>
      {categoria === 'imposta' && <h2 className="titolo-sezione">Imposte sull'immobile</h2>}
      <ul className="griglia-card">
        {gruppo.map((t) => {
          const fornitori = dati.fornitori.filter((f) => f.tipo_utenza_id === t.id)
          const attivi = fornitori.filter((f) => fornitoreAttivo(f))
          const fatture = dati.fatture.filter((f) => f.tipo_utenza_id === t.id)
          const annoCorr = fatture.filter((f) => annoDi(dataRif(f)) === anno)
          return (
            <li key={t.id}>
              <Link to={`/utenze/${t.id}`} className="card card-link">
                <div className="item-titolo">{t.nome}</div>
                <div className="item-desc">
                  {attivi.length ? attivi.map((f) => f.fornitore).join(', ') : 'Nessun fornitore attivo'}
                </div>
                <div className="card-numeri">
                  <span>
                    <strong>{euro(somma(annoCorr))}</strong> nel {anno}
                  </span>
                  <span>{fatture.length} bollette</span>
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
          </Fragment>
        )
      })}
      {tipi.length === 0 && <Vuoto>Nessuna utenza. Aggiungine una con il pulsante +.</Vuoto>}
      <Fab to="/utenze/nuova" etichetta="Nuova utenza" />
    </Pagina>
  )
}

export function UtenzaDettaglio() {
  const { id } = useParams()
  const nav = useNavigate()
  const { dati, elimina } = useDati()
  const [errore, setErrore] = useState<string | null>(null)
  const [tutte, setTutte] = useState(false)
  const t = dati.tipi.find((x) => x.id === id)
  const fornitori = useMemo(
    () =>
      dati.fornitori
        .filter((f) => f.tipo_utenza_id === id)
        .sort((a, b) => Number(fornitoreAttivo(b)) - Number(fornitoreAttivo(a)) || (b.dal ?? '').localeCompare(a.dal ?? '')),
    [dati.fornitori, id],
  )
  const fatture = useMemo(() => dati.fatture.filter((f) => f.tipo_utenza_id === id).sort(perDataDesc), [dati.fatture, id])

  if (!t)
    return (
      <Pagina titolo="Utenza" indietro>
        <Vuoto>Utenza non trovata.</Vuoto>
      </Pagina>
    )

  async function cancella() {
    if (fornitori.length || fatture.length) {
      setErrore(`Questa utenza ha ${fornitori.length} fornitori e ${fatture.length} bollette collegati: eliminali prima.`)
      return
    }
    if (!confirm('Eliminare questa utenza?')) return
    try {
      await elimina('tipi_utenza', [t!.id])
      nav(-1)
    } catch (e) {
      setErrore(messaggioErrore(e))
    }
  }

  return (
    <Pagina
      titolo={t.nome}
      indietro
      azioni={
        <Link className="btn piccolo" to={`/utenze/${t.id}/modifica`}>
          Modifica
        </Link>
      }
    >
      {t.note && (
        <div className="card">
          <Markdown testo={t.note} />
        </div>
      )}
      <div className="sezione-testa">
        <h2 className="titolo-sezione">
          Fornitori <span className="conteggio">{fornitori.length}</span>
        </h2>
        <Link className="btn piccolo" to={`/fornitori/nuovo?tipo=${t.id}`}>
          + Fornitore
        </Link>
      </div>
      {fornitori.length === 0 ? (
        <Vuoto>Nessun fornitore.</Vuoto>
      ) : (
        <ul className="lista">
          {fornitori.map((f) => (
            <FornitoreItem key={f.id} f={f} />
          ))}
        </ul>
      )}
      <div className="sezione-testa">
        <h2 className="titolo-sezione">
          Elenco bollette <span className="conteggio">{fatture.length}</span>
        </h2>
        <Link className="btn piccolo" to={`/fatture/nuova?tipo=${t.id}`}>
          + Fattura
        </Link>
      </div>
      {fatture.length > 0 && <p className="sottotitolo">Totale {euro(somma(fatture))}</p>}
      {fatture.length === 0 ? (
        <Vuoto>Nessuna bolletta.</Vuoto>
      ) : (
        <ul className="lista">
          {(tutte ? fatture : fatture.slice(0, 10)).map((f) => (
            <FatturaItem key={f.id} f={f} />
          ))}
        </ul>
      )}
      {!tutte && fatture.length > 10 && (
        <button className="btn largo" onClick={() => setTutte(true)}>
          Mostra tutte ({fatture.length})
        </button>
      )}
      {errore && <p className="msg errore">{errore}</p>}
      <button className="btn pericolo largo" onClick={cancella}>
        Elimina utenza
      </button>
    </Pagina>
  )
}

export function UtenzaForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const { dati, salva } = useDati()
  const esistente = id ? dati.tipi.find((x) => x.id === id) : undefined
  const [t, setT] = useState<TipoUtenza>(() => (esistente && { ...esistente }) || { id: nuovoId(), nome: '', categoria: 'utenza', note: '' })
  const [errore, setErrore] = useState<string | null>(null)
  const [invio, setInvio] = useState(false)

  if (id && !esistente)
    return (
      <Pagina titolo="Modifica utenza" indietro>
        <Vuoto>Utenza non trovata.</Vuoto>
      </Pagina>
    )

  async function invia(e: FormEvent) {
    e.preventDefault()
    setInvio(true)
    try {
      const r = await salva('tipi_utenza', { ...t, nome: t.nome.trim(), note: t.note?.trim() || null })
      nav(`/utenze/${r.id}`, { replace: true })
    } catch (err) {
      setErrore(messaggioErrore(err))
      setInvio(false)
    }
  }

  return (
    <Pagina titolo={esistente ? 'Modifica utenza' : 'Nuova utenza'} indietro>
      <form className="form card" onSubmit={invia}>
        <label className="campo">
          <span>Tipo utenza</span>
          <input required value={t.nome} onChange={(e) => setT({ ...t, nome: e.target.value })} placeholder="es. Gas" />
        </label>
        <label className="campo">
          <span>Categoria</span>
          <select
            value={t.categoria ?? 'utenza'}
            onChange={(e) => setT({ ...t, categoria: e.target.value as TipoUtenza['categoria'] })}
          >
            <option value="utenza">Utenza (consumi e servizi)</option>
            <option value="imposta">Imposta sull'immobile (es. IMU)</option>
          </select>
        </label>
        <label className="campo">
          <span>Note (supporta il formato Markdown)</span>
          <textarea rows={4} value={t.note ?? ''} onChange={(e) => setT({ ...t, note: e.target.value })} />
        </label>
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
