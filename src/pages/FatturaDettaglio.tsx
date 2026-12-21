import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { BottoneFile, Markdown, Pagina, Riga, Vuoto } from '../components/ui'
import { dataIt, euro } from '../lib/format'
import { messaggioErrore, useDati } from '../lib/store'

export default function FatturaDettaglio() {
  const { id } = useParams()
  const { dati, tipoById, fornitoreById, immobileById, ripartizione, elimina } = useDati()
  const nav = useNavigate()
  const [errore, setErrore] = useState<string | null>(null)
  const f = dati.fatture.find((x) => x.id === id)

  if (!f)
    return (
      <Pagina titolo="Fattura" indietro>
        <Vuoto>Fattura non trovata.</Vuoto>
      </Pagina>
    )

  const tipo = f.tipo_utenza_id ? tipoById.get(f.tipo_utenza_id) : undefined
  const forn = f.fornitore_id ? fornitoreById.get(f.fornitore_id) : undefined
  const accredito = (f.importo ?? 0) < 0
  const parti = ripartizione(f)
  const immobile = parti[0].immobile_id ? immobileById.get(parti[0].immobile_id) : undefined

  async function cancella() {
    if (!confirm('Eliminare questa fattura e i relativi file? L\'operazione non si può annullare.')) return
    try {
      await elimina('fatture', [f!.id])
      nav(-1)
    } catch (e) {
      setErrore(messaggioErrore(e))
    }
  }

  return (
    <Pagina
      titolo="Fattura"
      indietro
      azioni={
        <Link className="btn piccolo" to={`/fatture/${f.id}/modifica`}>
          Modifica
        </Link>
      }
    >
      <div className="card hero-fattura">
        <div className={'hero-importo' + (accredito ? ' accredito' : '')}>{euro(f.importo)}</div>
        <div className="hero-sotto">
          {accredito ? 'Accredito' : 'Addebito'} ·{' '}
          {f.addebitato ? (
            <span className="badge ok">✓ {accredito ? 'Accreditato' : 'Addebitato'}</span>
          ) : (
            <span className="badge avviso">⏳ Da {accredito ? 'accreditare' : 'addebitare'}</span>
          )}
        </div>
      </div>

      <dl className="card dettagli">
        {parti.length > 1 ? (
          <Riga etichetta="Ripartizione">
            {parti.map((p) => {
              const i = p.immobile_id ? immobileById.get(p.immobile_id) : undefined
              return (
                <div key={p.immobile_id ?? '-'} className="riga-quota">
                  {i ? <Link to={`/immobili/${i.id}`}>{i.nome}</Link> : 'Immobile non indicato'}
                  <strong>{euro(p.importo)}</strong>
                </div>
              )
            })}
          </Riga>
        ) : (
          <Riga etichetta="Immobile">{immobile ? <Link to={`/immobili/${immobile.id}`}>{immobile.nome}</Link> : '—'}</Riga>
        )}
        <Riga etichetta="Utenza">{tipo ? <Link to={`/utenze/${tipo.id}`}>{tipo.nome}</Link> : '—'}</Riga>
        <Riga etichetta="Fornitore">
          {forn ? <Link to={`/fornitori/${forn.id}`}>{forn.descrizione}</Link> : '—'}
        </Riga>
        <Riga etichetta="Data emissione">{dataIt(f.data_emissione)}</Riga>
        <Riga etichetta="Data addebito/accredito">{dataIt(f.data_addebito)}</Riga>
        <Riga etichetta="Descrizione">{f.descrizione || '—'}</Riga>
      </dl>

      {(f.fattura_path || f.allegato_path) && (
        <div className="card azioni-file">
          <BottoneFile path={f.fattura_path} etichetta="Vedi fattura" />
          <BottoneFile path={f.allegato_path} etichetta="Vedi allegato" />
        </div>
      )}

      {f.note && (
        <div className="card">
          <h2 className="titolo-sezione">Note</h2>
          <Markdown testo={f.note} />
        </div>
      )}

      {errore && <p className="msg errore">{errore}</p>}
      <button className="btn pericolo largo" onClick={cancella}>
        Elimina fattura
      </button>
    </Pagina>
  )
}
