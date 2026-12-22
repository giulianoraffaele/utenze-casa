import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Fab, Markdown, Pagina, Riga, Vuoto } from '../components/ui'
import { annoDi, dataIt, dataRif, euro, fornitoreAttivo, nuovoId, oggiIso } from '../lib/format'
import { messaggioErrore, useDati, useImmobiliOrdinati } from '../lib/store'
import type { Immobile } from '../lib/types'
import { FornitoreItem } from './Fornitori'

export const immobileInUso = (i: Immobile, oggi = oggiIso()) => !i.al || i.al >= oggi

function periodo(i: Immobile) {
  if (!i.dal && !i.al) return null
  return [i.dal && `dal ${dataIt(i.dal)}`, i.al && `al ${dataIt(i.al)}`].filter(Boolean).join(' ')
}

const indirizzoCompleto = (i: Immobile) => [i.indirizzo, i.comune].filter(Boolean).join(', ')

export default function Immobili() {
  const { dati, riguarda, importoPer, categoriaDi } = useDati()
  const immobili = useImmobiliOrdinati()
  const anno = new Date().getFullYear()

  return (
    <Pagina titolo="Immobili">
      <ul className="griglia-card">
        {immobili.map((i) => {
          const contratti = dati.fornitori.filter((f) => f.immobile_id === i.id)
          const attivi = contratti.filter((f) => fornitoreAttivo(f)).length
          const fatture = dati.fatture.filter((f) => riguarda(f, i.id))
          const annoCorr = fatture.filter((f) => annoDi(dataRif(f)) === anno)
          const imposte = annoCorr.filter((f) => categoriaDi(f) === 'imposta').reduce((t, f) => t + importoPer(f, i.id), 0)
          const inUso = immobileInUso(i)
          return (
            <li key={i.id}>
              <Link to={`/immobili/${i.id}`} className="card card-link">
                <div className="item-titolo">{i.nome}</div>
                <div className="item-desc">{indirizzoCompleto(i) || '—'}</div>
                <div className="item-meta">
                  {[i.titolo, i.utilizzo].filter(Boolean).join(' · ')}
                  <span className={'badge ' + (inUso ? 'ok' : 'spento')}>{inUso ? 'In uso' : 'Non più in uso'}</span>
                </div>
                <div className="card-numeri">
                  <span>
                    <strong>{euro(annoCorr.reduce((t, f) => t + importoPer(f, i.id), 0))}</strong> nel {anno}
                    {imposte !== 0 && <div>di cui imposte {euro(imposte)}</div>}
                  </span>
                  <span>
                    {attivi} {attivi === 1 ? 'contratto attivo' : 'contratti attivi'} · {fatture.length}{' '}
                    {fatture.length === 1 ? 'fattura' : 'fatture'}
                  </span>
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
      {immobili.length === 0 && <Vuoto>Nessun immobile. Aggiungine uno con il pulsante +.</Vuoto>}
      <Fab to="/immobili/nuovo" etichetta="Nuovo immobile" />
    </Pagina>
  )
}

export function ImmobileDettaglio() {
  const { id } = useParams()
  const nav = useNavigate()
  const { dati, riguarda, importoPer, categoriaDi, elimina } = useDati()
  const [errore, setErrore] = useState<string | null>(null)
  const i = dati.immobili.find((x) => x.id === id)

  const contratti = useMemo(
    () =>
      dati.fornitori
        .filter((f) => f.immobile_id === id)
        .sort((a, b) => Number(fornitoreAttivo(b)) - Number(fornitoreAttivo(a)) || a.descrizione.localeCompare(b.descrizione, 'it')),
    [dati.fornitori, id],
  )
  const fatture = useMemo(() => dati.fatture.filter((f) => riguarda(f, id ?? '')), [dati.fatture, riguarda, id])
  const perAnno = useMemo(() => {
    const m = new Map<number, { totale: number; imposte: number; n: number }>()
    for (const f of fatture) {
      const a = annoDi(dataRif(f))
      if (!a) continue
      const r = m.get(a) ?? { totale: 0, imposte: 0, n: 0 }
      r.totale += importoPer(f, id ?? '')
      if (categoriaDi(f) === 'imposta') r.imposte += importoPer(f, id ?? '')
      r.n++
      m.set(a, r)
    }
    return [...m.entries()].sort((a, b) => b[0] - a[0])
  }, [fatture, importoPer, categoriaDi, id])
  const conImposte = perAnno.some(([, r]) => r.imposte !== 0)

  if (!i)
    return (
      <Pagina titolo="Immobile" indietro>
        <Vuoto>Immobile non trovato.</Vuoto>
      </Pagina>
    )

  async function cancella() {
    if (contratti.length) {
      setErrore(`Questo immobile ha ${contratti.length} contratti collegati: spostali su un altro immobile o eliminali prima.`)
      return
    }
    if (!confirm('Eliminare questo immobile?')) return
    try {
      await elimina('immobili', [i!.id])
      nav(-1)
    } catch (e) {
      setErrore(messaggioErrore(e))
    }
  }

  return (
    <Pagina
      titolo={i.nome}
      indietro
      azioni={
        <Link className="btn piccolo" to={`/immobili/${i.id}/modifica`}>
          Modifica
        </Link>
      }
    >
      <dl className="card dettagli">
        <Riga etichetta="Indirizzo">{indirizzoCompleto(i) || '—'}</Riga>
        <Riga etichetta="Titolo">{i.titolo || '—'}</Riga>
        <Riga etichetta="Utilizzo">{i.utilizzo || '—'}</Riga>
        <Riga etichetta="Periodo">{periodo(i) ?? '—'}</Riga>
        <Riga etichetta="Stato">
          <span className={'badge ' + (immobileInUso(i) ? 'ok' : 'spento')}>
            {immobileInUso(i) ? 'In uso' : 'Non più in uso'}
          </span>
        </Riga>
      </dl>
      {i.note && (
        <div className="card">
          <h2 className="titolo-sezione">Note</h2>
          <Markdown testo={i.note} />
        </div>
      )}

      <div className="sezione-testa">
        <h2 className="titolo-sezione">
          Fatture <span className="conteggio">{fatture.length}</span>
        </h2>
        <Link className="btn piccolo" to={`/fatture?imm=${i.id}`}>
          Vedi tutte
        </Link>
      </div>
      {perAnno.length === 0 ? (
        <Vuoto>Nessuna fattura per questo immobile.</Vuoto>
      ) : (
        <div className="card tabella-wrap">
          <table className="tabella">
            <thead>
              <tr>
                <th>Anno</th>
                {conImposte ? (
                  <>
                    <th className="num">Utenze</th>
                    <th className="num">Imposte</th>
                    <th className="num">Totale</th>
                  </>
                ) : (
                  <>
                    <th className="num">Fatture</th>
                    <th className="num">Spesa netta</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {perAnno.map(([a, r]) => (
                <tr key={a}>
                  <td>
                    <Link to={`/fatture?imm=${i.id}&anno=${a}`}>{a}</Link>
                  </td>
                  {conImposte ? (
                    <>
                      <td className="num secondario">{euro(r.totale - r.imposte)}</td>
                      <td className="num secondario">{euro(r.imposte)}</td>
                    </>
                  ) : (
                    <td className="num secondario">{r.n}</td>
                  )}
                  <td className="num">
                    <strong className={r.totale < 0 ? 'accredito' : ''}>{euro(r.totale)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="sezione-testa">
        <h2 className="titolo-sezione">
          Contratti <span className="conteggio">{contratti.length}</span>
        </h2>
        <Link className="btn piccolo" to={`/fornitori/nuovo?immobile=${i.id}`}>
          + Contratto
        </Link>
      </div>
      {contratti.length === 0 ? (
        <Vuoto>Nessun contratto: aggiungi i fornitori di luce, gas, acqua… di questo immobile.</Vuoto>
      ) : (
        <ul className="lista">
          {contratti.map((f) => (
            <FornitoreItem key={f.id} f={f} />
          ))}
        </ul>
      )}

      {errore && <p className="msg errore">{errore}</p>}
      <button className="btn pericolo largo" onClick={cancella}>
        Elimina immobile
      </button>
    </Pagina>
  )
}

export function ImmobileForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const { dati, salva } = useDati()
  const esistente = id ? dati.immobili.find((x) => x.id === id) : undefined
  const [i, setI] = useState<Immobile>(
    () =>
      (esistente && { ...esistente }) || {
        id: nuovoId(),
        nome: '',
        indirizzo: '',
        comune: '',
        titolo: '',
        utilizzo: '',
        dal: null,
        al: null,
        note: '',
      },
  )
  const [errore, setErrore] = useState<string | null>(null)
  const [invio, setInvio] = useState(false)
  const set = <K extends keyof Immobile>(k: K, v: Immobile[K]) => setI((x) => ({ ...x, [k]: v }))

  // Suggerimenti: i valori già usati più quelli comuni.
  const suggerimenti = (k: 'titolo' | 'utilizzo', base: string[]) =>
    [...new Set([...base, ...dati.immobili.map((x) => x[k]).filter((v): v is string => !!v)])]

  if (id && !esistente)
    return (
      <Pagina titolo="Modifica immobile" indietro>
        <Vuoto>Immobile non trovato.</Vuoto>
      </Pagina>
    )

  async function invia(e: FormEvent) {
    e.preventDefault()
    if (i.dal && i.al && i.al < i.dal) {
      setErrore('La data "Al" non può essere precedente alla data "Dal".')
      return
    }
    setInvio(true)
    const pulito = (v: string | null) => v?.trim() || null
    try {
      const r = await salva('immobili', {
        ...i,
        nome: i.nome.trim(),
        indirizzo: pulito(i.indirizzo),
        comune: pulito(i.comune),
        titolo: pulito(i.titolo),
        utilizzo: pulito(i.utilizzo),
        note: pulito(i.note),
      })
      nav(`/immobili/${r.id}`, { replace: true })
    } catch (err) {
      setErrore(messaggioErrore(err))
      setInvio(false)
    }
  }

  return (
    <Pagina titolo={esistente ? 'Modifica immobile' : 'Nuovo immobile'} indietro>
      <form className="form card" onSubmit={invia}>
        <label className="campo">
          <span>Nome breve</span>
          <input required value={i.nome} onChange={(e) => set('nome', e.target.value)} placeholder="es. Casa al mare" />
        </label>
        <div className="campi-affiancati">
          <label className="campo">
            <span>Indirizzo</span>
            <input value={i.indirizzo ?? ''} onChange={(e) => set('indirizzo', e.target.value)} placeholder="es. Via Roma 1" />
          </label>
          <label className="campo">
            <span>Comune</span>
            <input value={i.comune ?? ''} onChange={(e) => set('comune', e.target.value)} placeholder="es. Roma" />
          </label>
        </div>
        <label className="campo">
          <span>Titolo (a che titolo lo hai)</span>
          <input list="titoli" value={i.titolo ?? ''} onChange={(e) => set('titolo', e.target.value)} />
          <datalist id="titoli">
            {suggerimenti('titolo', ['Proprietà', 'Proprietà (donazione)', "Comodato d'uso gratuito", 'Affitto', 'Rent to buy']).map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
        </label>
        <label className="campo">
          <span>Utilizzo</span>
          <input list="utilizzi" value={i.utilizzo ?? ''} onChange={(e) => set('utilizzo', e.target.value)} />
          <datalist id="utilizzi">
            {suggerimenti('utilizzo', ['Abitazione principale', 'Abitazione', 'Locato a terzi', 'Seconda casa', 'Non utilizzato']).map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
        </label>
        <div className="campi-affiancati">
          <label className="campo">
            <span>Dal</span>
            <input type="date" value={i.dal ?? ''} onChange={(e) => set('dal', e.target.value || null)} />
          </label>
          <label className="campo">
            <span>Al (vuoto se ancora in uso)</span>
            <input type="date" value={i.al ?? ''} onChange={(e) => set('al', e.target.value || null)} />
          </label>
        </div>
        <label className="campo">
          <span>Note (supporta il formato Markdown)</span>
          <textarea rows={4} value={i.note ?? ''} onChange={(e) => set('note', e.target.value)} />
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
