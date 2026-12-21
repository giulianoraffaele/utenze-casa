import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { FatturaItem } from '../components/FatturaItem'
import { BottoneFile, Fab, Markdown, Pagina, Riga, SelettoreImmobile, Vuoto } from '../components/ui'
import { dataIt, euro, fornitoreAttivo, nuovoId, perDataDesc, somma } from '../lib/format'
import { messaggioErrore, useDati, useImmobiliOrdinati, useTipiOrdinati } from '../lib/store'
import type { Fornitore } from '../lib/types'

function periodo(f: Fornitore) {
  if (!f.dal && !f.al) return null
  return `${f.dal ? 'dal ' + dataIt(f.dal) : ''}${f.dal && f.al ? ' ' : ''}${f.al ? 'al ' + dataIt(f.al) : ''}`
}

export function FornitoreItem({ f }: { f: Fornitore }) {
  const { tipoById, immobileById } = useDati()
  const attivo = fornitoreAttivo(f)
  const immobile = f.immobile_id ? immobileById.get(f.immobile_id)?.nome : undefined
  return (
    <li>
      <Link to={`/fornitori/${f.id}`} className="item">
        <div className="item-testo">
          <div className="item-titolo">{f.descrizione}</div>
          <div className="item-desc">
            {f.fornitore}
            {f.tipo_utenza_id && ` · ${tipoById.get(f.tipo_utenza_id)?.nome ?? ''}`}
          </div>
          <div className="item-meta">
            {immobile && <span className="badge immobile">🏠 {immobile}</span>}
            {periodo(f)}
            <span className={'badge ' + (attivo ? 'ok' : 'spento')}>{attivo ? 'Attivo' : 'Cessato'}</span>
          </div>
        </div>
      </Link>
    </li>
  )
}

export default function Fornitori() {
  const { dati, tipoById, immobileById } = useDati()
  const [params, setParams] = useSearchParams()
  const vista = params.get('vista') ?? 'attivi'
  const imm = params.get('imm') ?? ''
  const q = (params.get('q') ?? '').toLowerCase()

  const lista = useMemo(
    () =>
      dati.fornitori
        .filter((f) => (vista === 'tutti' ? true : vista === 'attivi' ? fornitoreAttivo(f) : !fornitoreAttivo(f)))
        .filter((f) => !imm || f.immobile_id === imm)
        .filter(
          (f) =>
            !q ||
            [
              f.fornitore,
              f.descrizione,
              f.note,
              f.tipo_utenza_id && tipoById.get(f.tipo_utenza_id)?.nome,
              f.immobile_id && immobileById.get(f.immobile_id)?.nome,
            ]
              .join(' ')
              .toLowerCase()
              .includes(q),
        )
        .sort((a, b) => a.descrizione.localeCompare(b.descrizione, 'it')),
    [dati.fornitori, tipoById, immobileById, vista, imm, q],
  )

  const imposta = (k: string, v: string) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v)
    else p.delete(k)
    setParams(p, { replace: true })
  }

  return (
    <Pagina titolo="Fornitori">
      <div className="filtri">
        <div className="segmenti" role="tablist">
          {[
            ['attivi', 'Attivi'],
            ['cessati', 'Cessati'],
            ['tutti', 'Tutti'],
          ].map(([k, l]) => (
            <button key={k} role="tab" aria-selected={vista === k} className={vista === k ? 'attivo' : ''} onClick={() => imposta('vista', k)}>
              {l}
            </button>
          ))}
        </div>
        <SelettoreImmobile valore={imm} onCambia={(v) => imposta('imm', v)} />
        <input
          type="search"
          className="cerca"
          placeholder="Cerca fornitore…"
          value={params.get('q') ?? ''}
          onChange={(e) => imposta('q', e.target.value)}
        />
      </div>
      {lista.length === 0 ? (
        <Vuoto>Nessun fornitore.</Vuoto>
      ) : (
        <ul className="lista">
          {lista.map((f) => (
            <FornitoreItem key={f.id} f={f} />
          ))}
        </ul>
      )}
      <Fab to={imm ? `/fornitori/nuovo?immobile=${imm}` : '/fornitori/nuovo'} etichetta="Nuovo fornitore" />
    </Pagina>
  )
}

export function FornitoreDettaglio() {
  const { id } = useParams()
  const nav = useNavigate()
  const { dati, tipoById, immobileById, elimina } = useDati()
  const [errore, setErrore] = useState<string | null>(null)
  const [tutte, setTutte] = useState(false)
  const f = dati.fornitori.find((x) => x.id === id)

  const fatture = useMemo(() => dati.fatture.filter((x) => x.fornitore_id === id).sort(perDataDesc), [dati.fatture, id])
  const documenti = useMemo(
    () => dati.documenti.filter((d) => d.fornitore_id === id).sort((a, b) => ((a.data ?? '') < (b.data ?? '') ? 1 : -1)),
    [dati.documenti, id],
  )

  if (!f)
    return (
      <Pagina titolo="Fornitore" indietro>
        <Vuoto>Fornitore non trovato.</Vuoto>
      </Pagina>
    )
  const tipo = f.tipo_utenza_id ? tipoById.get(f.tipo_utenza_id) : undefined

  async function cancella() {
    if (fatture.length || documenti.length) {
      setErrore(
        `Questo fornitore ha ${fatture.length} fatture e ${documenti.length} documenti collegati: eliminali prima di eliminare il fornitore.`,
      )
      return
    }
    if (!confirm('Eliminare questo fornitore?')) return
    try {
      await elimina('fornitori', [f!.id])
      nav(-1)
    } catch (e) {
      setErrore(messaggioErrore(e))
    }
  }

  return (
    <Pagina
      titolo={f.descrizione}
      indietro
      azioni={
        <Link className="btn piccolo" to={`/fornitori/${f.id}/modifica`}>
          Modifica
        </Link>
      }
    >
      <dl className="card dettagli">
        <Riga etichetta="Fornitore">{f.fornitore}</Riga>
        <Riga etichetta="Utenza">{tipo ? <Link to={`/utenze/${tipo.id}`}>{tipo.nome}</Link> : '—'}</Riga>
        <Riga etichetta="Immobile">
          {f.immobile_id && immobileById.get(f.immobile_id) ? (
            <Link to={`/immobili/${f.immobile_id}`}>{immobileById.get(f.immobile_id)!.nome}</Link>
          ) : (
            '—'
          )}
        </Riga>
        <Riga etichetta="Dal">{dataIt(f.dal)}</Riga>
        <Riga etichetta="Al">{dataIt(f.al)}</Riga>
        <Riga etichetta="Stato">
          <span className={'badge ' + (fornitoreAttivo(f) ? 'ok' : 'spento')}>
            {fornitoreAttivo(f) ? 'Attivo' : 'Cessato'}
          </span>
        </Riga>
      </dl>
      {f.note && (
        <div className="card">
          <h2 className="titolo-sezione">Note</h2>
          <Markdown testo={f.note} />
        </div>
      )}

      <div className="sezione-testa">
        <h2 className="titolo-sezione">
          Fatture <span className="conteggio">{fatture.length}</span>
        </h2>
        <Link className="btn piccolo" to={`/fatture/nuova?fornitore=${f.id}`}>
          + Fattura
        </Link>
      </div>
      {fatture.length > 0 && <p className="sottotitolo">Totale {euro(somma(fatture))}</p>}
      {fatture.length === 0 ? (
        <Vuoto>Nessuna fattura.</Vuoto>
      ) : (
        <ul className="lista">
          {(tutte ? fatture : fatture.slice(0, 10)).map((x) => (
            <FatturaItem key={x.id} f={x} />
          ))}
        </ul>
      )}
      {!tutte && fatture.length > 10 && (
        <button className="btn largo" onClick={() => setTutte(true)}>
          Mostra tutte ({fatture.length})
        </button>
      )}

      <div className="sezione-testa">
        <h2 className="titolo-sezione">
          Documenti contrattuali <span className="conteggio">{documenti.length}</span>
        </h2>
        <Link className="btn piccolo" to={`/documenti/nuovo?fornitore=${f.id}`}>
          + Documento
        </Link>
      </div>
      {documenti.length === 0 ? (
        <Vuoto>Nessun documento.</Vuoto>
      ) : (
        <ul className="lista">
          {documenti.map((d) => (
            <li key={d.id}>
              <div className="item">
                <Link to={`/documenti/${d.id}`} className="item-testo">
                  <div className="item-titolo">{d.descrizione || 'Documento'}</div>
                  <div className="item-meta">{dataIt(d.data)}</div>
                </Link>
                <BottoneFile path={d.documento_path} etichetta="Vedi" />
              </div>
            </li>
          ))}
        </ul>
      )}

      {errore && <p className="msg errore">{errore}</p>}
      <button className="btn pericolo largo" onClick={cancella}>
        Elimina fornitore
      </button>
    </Pagina>
  )
}

export function FornitoreForm() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const { dati, salva } = useDati()
  const tipi = useTipiOrdinati()
  const immobili = useImmobiliOrdinati()
  const esistente = id ? dati.fornitori.find((x) => x.id === id) : undefined
  const [f, setF] = useState<Fornitore>(
    () =>
      (esistente && { ...esistente }) || {
        id: nuovoId(),
        fornitore: '',
        descrizione: '',
        tipo_utenza_id: params.get('tipo'),
        immobile_id: params.get('immobile') ?? (immobili.length === 1 ? immobili[0].id : null),
        dal: null,
        al: null,
        note: '',
      },
  )
  const [errore, setErrore] = useState<string | null>(null)
  const [invio, setInvio] = useState(false)
  const set = <K extends keyof Fornitore>(k: K, v: Fornitore[K]) => setF((x) => ({ ...x, [k]: v }))

  if (id && !esistente)
    return (
      <Pagina titolo="Modifica fornitore" indietro>
        <Vuoto>Fornitore non trovato.</Vuoto>
      </Pagina>
    )

  async function invia(e: FormEvent) {
    e.preventDefault()
    if (f.dal && f.al && f.al < f.dal) {
      setErrore('La data "Al" non può essere precedente alla data "Dal".')
      return
    }
    setInvio(true)
    try {
      const r = await salva('fornitori', {
        ...f,
        fornitore: f.fornitore.trim(),
        descrizione: f.descrizione.trim(),
        note: f.note?.trim() || null,
      })
      nav(`/fornitori/${r.id}`, { replace: true })
    } catch (err) {
      setErrore(messaggioErrore(err))
      setInvio(false)
    }
  }

  return (
    <Pagina titolo={esistente ? 'Modifica fornitore' : 'Nuovo fornitore'} indietro>
      <form className="form card" onSubmit={invia}>
        <label className="campo">
          <span>Fornitore (ragione sociale)</span>
          <input required value={f.fornitore} onChange={(e) => set('fornitore', e.target.value)} placeholder="es. Enel Energia SpA" />
        </label>
        <label className="campo">
          <span>Descrizione</span>
          <input
            required
            value={f.descrizione}
            onChange={(e) => set('descrizione', e.target.value)}
            placeholder="es. Enel Energia - gas via ..."
          />
        </label>
        <label className="campo">
          <span>Immobile</span>
          <select required value={f.immobile_id ?? ''} onChange={(e) => set('immobile_id', e.target.value || null)}>
            <option value="">—</option>
            {immobili.map((i) => (
              <option key={i.id} value={i.id}>
                {i.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="campo">
          <span>Utenza</span>
          <select value={f.tipo_utenza_id ?? ''} onChange={(e) => set('tipo_utenza_id', e.target.value || null)}>
            <option value="">—</option>
            {tipi.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
        </label>
        <div className="campi-affiancati">
          <label className="campo">
            <span>Dal</span>
            <input type="date" value={f.dal ?? ''} onChange={(e) => set('dal', e.target.value || null)} />
          </label>
          <label className="campo">
            <span>Al (vuoto se ancora attivo)</span>
            <input type="date" value={f.al ?? ''} onChange={(e) => set('al', e.target.value || null)} />
          </label>
        </div>
        <label className="campo">
          <span>Note (supporta il formato Markdown)</span>
          <textarea rows={5} value={f.note ?? ''} onChange={(e) => set('note', e.target.value)} />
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
