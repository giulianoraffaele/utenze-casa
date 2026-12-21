import { Link } from 'react-router-dom'
import { dataIt, dataRif, euro } from '../lib/format'
import { useDati } from '../lib/store'
import type { Fattura } from '../lib/types'

export function FatturaItem({
  f,
  immobile: immFiltro = '',
  selezione,
  selezionata,
  onToggle,
}: {
  f: Fattura
  /** Immobile scelto nei filtri: se la fattura è ripartita, ne mostra la quota. */
  immobile?: string
  selezione?: boolean
  selezionata?: boolean
  onToggle?: (id: string) => void
}) {
  const { tipoById, fornitoreById, immobileById, ripartizione, importoPer } = useDati()
  const tipo = f.tipo_utenza_id ? tipoById.get(f.tipo_utenza_id)?.nome : undefined
  const forn = f.fornitore_id ? fornitoreById.get(f.fornitore_id)?.fornitore : undefined
  const parti = ripartizione(f)
  const immobili = parti.map((p) => (p.immobile_id ? immobileById.get(p.immobile_id)?.nome : undefined)).filter(Boolean)
  const ripartita = parti.length > 1
  const quota = immFiltro && ripartita ? importoPer(f, immFiltro) : null
  const accredito = (quota ?? f.importo ?? 0) < 0

  const corpo = (
    <>
      <div className="item-testo">
        <div className="item-titolo">
          {tipo ?? 'Utenza non indicata'}
          {forn && <span className="item-sub"> · {forn}</span>}
        </div>
        <div className="item-desc">{f.descrizione || '—'}</div>
        <div className="item-meta">
          {dataIt(dataRif(f))}
          {immobili.map((n) => (
            <span key={n} className="badge immobile">
              🏠 {n}
            </span>
          ))}
          {!f.addebitato && <span className="badge avviso">⏳ Da addebitare</span>}
          {f.fattura_path && <span title="Fattura allegata">📄</span>}
          {f.allegato_path && <span title="Allegato">📎</span>}
        </div>
      </div>
      <div className={'item-importo' + (accredito ? ' accredito' : '')}>
        {quota != null ? (
          <>
            {euro(quota)}
            <div className="item-quota">quota di {euro(f.importo)}</div>
          </>
        ) : (
          euro(f.importo)
        )}
      </div>
    </>
  )

  if (selezione)
    return (
      <li>
        <label className={'item selezionabile' + (selezionata ? ' selezionata' : '')}>
          <input type="checkbox" checked={!!selezionata} onChange={() => onToggle?.(f.id)} />
          {corpo}
        </label>
      </li>
    )
  return (
    <li>
      <Link to={`/fatture/${f.id}`} className="item">
        {corpo}
      </Link>
    </li>
  )
}
