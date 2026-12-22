import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { FatturaItem } from '../components/FatturaItem'
import { Fab, Pagina, SelettoreImmobile, SelettoreVista, Vuoto } from '../components/ui'
import { dataRif, euro, oggiIso, perDataDesc } from '../lib/format'
import { useDati, useImmobileScelto, useTipiOrdinati, useVista } from '../lib/store'
import type { Fattura } from '../lib/types'

function variazione(attuale: number, precedente: number) {
  if (!precedente) return null
  const p = Math.round(((attuale - precedente) / Math.abs(precedente)) * 100)
  const segno = p > 0 ? '+' : p < 0 ? '−' : ''
  return {
    testo: `${segno}${Math.abs(p).toLocaleString('it-IT')}%`,
    classe: p > 0 ? 'su' : p < 0 ? 'giu' : 'pari',
    freccia: p > 0 ? '▲' : p < 0 ? '▼' : '=',
  }
}

export default function Riepilogo() {
  const { dati, riguarda, importoPer, categoriaDi, immobileById } = useDati()
  const [imm, setImm] = useImmobileScelto()
  const { vista, setVista, ciSonoImposte } = useVista()
  // Con un immobile scelto, tutti i numeri riguardano solo le sue fatture.
  const delImmobile = useMemo(
    () => (imm ? dati.fatture.filter((f) => riguarda(f, imm)) : dati.fatture),
    [dati.fatture, riguarda, imm],
  )
  const fatture = useMemo(
    () => (vista === 'tutto' ? delImmobile : delImmobile.filter((f) => categoriaDi(f) === vista)),
    [delImmobile, categoriaDi, vista],
  )
  const qImm = imm ? `imm=${imm}&` : ''
  const q = qImm + (vista === 'tutto' ? '' : `cat=${vista}&`)
  const tipi = useTipiOrdinati()
  const oggi = oggiIso()
  const anno = Number(oggi.slice(0, 4))
  const mmgg = oggi.slice(5)

  const s = useMemo(() => {
    // Con un immobile scelto conta solo la sua quota di ogni fattura.
    const somma = (lista: Fattura[]) => lista.reduce((t, f) => t + importoPer(f, imm), 0)
    const tra = (da: string, a: string) => (f: Fattura) => {
      const d = dataRif(f)
      return !!d && d >= da && d <= a
    }
    const correnti = fatture.filter(tra(`${anno}-01-01`, oggi))
    const stessoPeriodo = fatture.filter(tra(`${anno - 1}-01-01`, `${anno - 1}-${mmgg}`))
    const annoPrec = fatture.filter(tra(`${anno - 1}-01-01`, `${anno - 1}-12-31`))
    // I pagamenti in sospeso si vedono sempre, qualunque sia la vista: non vanno dimenticati.
    const daAddebitare = delImmobile.filter((f) => !f.addebitato).sort(perDataDesc)
    const perTipo = tipi
      .map((t) => ({
        t,
        ora: somma(correnti.filter((f) => f.tipo_utenza_id === t.id)),
        prima: somma(stessoPeriodo.filter((f) => f.tipo_utenza_id === t.id)),
        n: correnti.filter((f) => f.tipo_utenza_id === t.id).length,
      }))
      .filter((r) => r.n > 0 || r.prima !== 0)
      .sort((a, b) => b.ora - a.ora)
    return {
      totale: somma(correnti),
      totalePeriodoPrec: somma(stessoPeriodo),
      totaleAnnoPrec: somma(annoPrec),
      nCorrenti: correnti.length,
      daAddebitare,
      daAddebitareTot: somma(daAddebitare),
      perTipo,
      ultime: [...fatture].sort(perDataDesc).slice(0, 5),
    }
  }, [fatture, delImmobile, tipi, anno, oggi, mmgg, importoPer, imm])

  const v = variazione(s.totale, s.totalePeriodoPrec)

  return (
    <Pagina
      titolo="Riepilogo"
      azioni={
        <Link to="/account" className="icona-btn solo-mobile" aria-label="Account" title="Account">
          👤
        </Link>
      }
    >
      {dati.immobili.length > 1 && <SelettoreImmobile valore={imm} onCambia={setImm} />}
      {ciSonoImposte && <SelettoreVista vista={vista} onCambia={setVista} />}
      <div className="card hero">
        <div className="hero-etichetta">
          Spesa netta {anno}
          {ciSonoImposte && ` · ${{ utenza: 'utenze', imposta: 'imposte', tutto: 'utenze e imposte' }[vista]}`}
          {imm && ` · ${immobileById.get(imm)?.nome ?? ''}`}
        </div>
        <div className="hero-numero">{euro(s.totale)}</div>
        <div className="hero-sotto">
          {s.nCorrenti} {s.nCorrenti === 1 ? 'fattura' : 'fatture'}
          {v && (
            <>
              {' · '}
              <span className={'variazione ' + v.classe}>
                {v.freccia} {v.testo}
              </span>{' '}
              rispetto allo stesso periodo del {anno - 1} ({euro(s.totalePeriodoPrec)})
            </>
          )}
        </div>
      </div>

      <div className="tiles">
        <Link to={`/fatture?${qImm}stato=da`} className="card tile">
          <div className="tile-etichetta">Da addebitare</div>
          <div className="tile-numero">{s.daAddebitare.length}</div>
          <div className="tile-sotto">{euro(s.daAddebitareTot)}</div>
        </Link>
        <Link to={`/fatture?${q}anno=${anno - 1}`} className="card tile">
          <div className="tile-etichetta">Totale {anno - 1}</div>
          <div className="tile-numero">{euro(s.totaleAnnoPrec)}</div>
          <div className="tile-sotto">anno intero</div>
        </Link>
      </div>

      <h2 className="titolo-sezione">{vista === 'imposta' ? 'Per imposta' : vista === 'tutto' && ciSonoImposte ? 'Per voce' : 'Per utenza'} nel {anno}</h2>
      {s.perTipo.length === 0 ? (
        <Vuoto>Nessuna fattura quest'anno.</Vuoto>
      ) : (
        <div className="card tabella-wrap">
          <table className="tabella">
            <thead>
              <tr>
                <th>{vista === 'utenza' || !ciSonoImposte ? 'Utenza' : 'Voce'}</th>
                <th className="num">{anno}</th>
                <th className="num">Stesso periodo {anno - 1}</th>
              </tr>
            </thead>
            <tbody>
              {s.perTipo.map(({ t, ora, prima }) => {
                const vt = variazione(ora, prima)
                return (
                  <tr key={t.id}>
                    <td>
                      <Link to={`/fatture?${qImm}tipo=${t.id}&anno=${anno}`}>{t.nome}</Link>
                    </td>
                    <td className="num">
                      <strong className={ora < 0 ? 'accredito' : ''}>{euro(ora)}</strong>
                      {vt && <div className={'variazione piccola ' + vt.classe}>{vt.testo}</div>}
                    </td>
                    <td className="num secondario">{euro(prima)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {s.daAddebitare.length > 0 && (
        <>
          <div className="sezione-testa">
            <h2 className="titolo-sezione">Da addebitare</h2>
            <Link to={`/fatture?${qImm}stato=da`} className="btn-link">
              Vedi tutte
            </Link>
          </div>
          <ul className="lista">
            {s.daAddebitare.slice(0, 5).map((f) => (
              <FatturaItem key={f.id} f={f} immobile={imm} />
            ))}
          </ul>
        </>
      )}

      <div className="sezione-testa">
        <h2 className="titolo-sezione">Ultime fatture</h2>
        <Link to={`/fatture?${q}`} className="btn-link">
          Vedi tutte
        </Link>
      </div>
      {s.ultime.length === 0 ? (
        <Vuoto>Nessuna fattura.</Vuoto>
      ) : (
        <ul className="lista">
          {s.ultime.map((f) => (
            <FatturaItem key={f.id} f={f} immobile={imm} />
          ))}
        </ul>
      )}
      <Fab to={imm ? `/fatture/nuova?immobile=${imm}` : '/fatture/nuova'} etichetta="Nuova fattura" />
    </Pagina>
  )
}
