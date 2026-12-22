import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartOptions,
} from 'chart.js'
import { Bar, Line } from 'react-chartjs-2'
import { Pagina, SelettoreImmobile, SelettoreVista, Vuoto } from '../components/ui'
import { annoDi, dataRif, euro, euroTondo, MESI } from '../lib/format'
import { useDati, useImmobileScelto, useTipiOrdinati, useVista } from '../lib/store'
import type { Fattura } from '../lib/types'

ChartJS.register(BarElement, CategoryScale, LinearScale, LineElement, PointElement, Tooltip, Legend)

const MAX_SERIE = 8 // slot della palette categorica; oltre si raggruppa in "Altre"

/** Legge i colori dai token CSS (cambiano tra tema chiaro e scuro). */
function useTema() {
  const [scuro, setScuro] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const f = () => setScuro(mq.matches)
    mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [])
  return useMemo(() => {
    const cs = getComputedStyle(document.documentElement)
    const v = (n: string) => cs.getPropertyValue(n).trim()
    return {
      scuro,
      serie: Array.from({ length: MAX_SERIE }, (_, i) => v(`--series-${i + 1}`)),
      altre: v('--series-altre'),
      superficie: v('--surface-1'),
      testo: v('--text-secondary'),
      griglia: v('--grid'),
    }
  }, [scuro])
}

type Serie = { id: string; nome: string; colore: string }

export default function Grafici() {
  const { dati, riguarda, importoPer, categoriaDi } = useDati()
  const [imm, setImm] = useImmobileScelto()
  const { vista, setVista, ciSonoImposte } = useVista()
  const tuttiITipi = useTipiOrdinati()
  const tipi = useMemo(
    () => (vista === 'tutto' ? tuttiITipi : tuttiITipi.filter((t) => (t.categoria ?? 'utenza') === vista)),
    [tuttiITipi, vista],
  )
  const tema = useTema()
  const annoCorrente = new Date().getFullYear()

  const [tipo, setTipo] = useState('')
  const [periodo, setPeriodo] = useState('10')
  const [anno, setAnno] = useState(annoCorrente)

  // Con utenze e imposte insieme si confrontano le due categorie: i singoli tipi sarebbero troppi colori.
  const perCategoria = vista === 'tutto' && ciSonoImposte && !tipo
  // Colore fisso per tipo (segue l'entità, non la posizione nel grafico). Le imposte partono dal
  // secondo colore, lo stesso che ha la serie "Imposte" nella vista d'insieme.
  const serieTipi: Serie[] = useMemo(() => {
    if (perCategoria)
      return [
        { id: 'utenza', nome: 'Utenze', colore: tema.serie[0] },
        { id: 'imposta', nome: 'Imposte', colore: tema.serie[1] },
      ]
    const s: Serie[] = []
    let altre = false
    for (const [categoria, primo] of [['utenza', 0], ['imposta', 1]] as const)
      tuttiITipi
        .filter((t) => (t.categoria ?? 'utenza') === categoria)
        .forEach((t, i) => {
          if (!tipi.includes(t)) return
          if (primo + i < MAX_SERIE) s.push({ id: t.id, nome: t.nome, colore: tema.serie[primo + i] })
          else altre = true
        })
    if (altre) s.push({ id: '__altre', nome: 'Altre', colore: tema.altre })
    return s
  }, [tuttiITipi, tipi, tema, perCategoria])
  const serieDi = useCallback(
    (f: Fattura) =>
      perCategoria
        ? categoriaDi(f)
        : serieTipi.some((s) => s.id === f.tipo_utenza_id)
          ? (f.tipo_utenza_id as string)
          : '__altre',
    [perCategoria, categoriaDi, serieTipi],
  )

  const fatture = useMemo(
    () =>
      dati.fatture.filter(
        (f) => dataRif(f) && (vista === 'tutto' || categoriaDi(f) === vista) && (!tipo || f.tipo_utenza_id === tipo) && riguarda(f, imm),
      ),
    [dati.fatture, tipo, imm, vista, riguarda, categoriaDi],
  )
  const serieAttive = useMemo(
    () => {
      if (!tipo) return serieTipi
      const sua = serieTipi.filter((s) => s.id === tipo)
      return sua.length ? sua : serieTipi.filter((s) => s.id === '__altre')
    },
    [serieTipi, tipo],
  )

  const anni = useMemo(() => {
    const s = new Set(dati.fatture.map((f) => annoDi(dataRif(f))).filter((a): a is number => !!a))
    s.add(annoCorrente)
    return [...s].sort((a, b) => a - b)
  }, [dati.fatture, annoCorrente])
  const anniVisibili = useMemo(
    () => (periodo === 'tutti' ? anni : anni.filter((a) => a > annoCorrente - Number(periodo))),
    [anni, periodo, annoCorrente],
  )

  // --- 1. Spesa annuale per voce
  const annuale = useMemo(() => {
    const m = new Map<string, number>()
    for (const f of fatture) {
      const k = `${serieDi(f)}|${annoDi(dataRif(f))}`
      m.set(k, (m.get(k) ?? 0) + importoPer(f, imm))
    }
    return serieAttive
      .map((s) => ({ ...s, valori: anniVisibili.map((a) => Math.round((m.get(`${s.id}|${a}`) ?? 0) * 100) / 100) }))
      .filter((s) => s.valori.some((v) => v !== 0))
  }, [fatture, serieAttive, anniVisibili, serieDi, importoPer, imm])

  // --- 2. Spesa mensile dell'anno scelto
  const mensile = useMemo(() => {
    const m = new Map<string, number>()
    for (const f of fatture) {
      const d = dataRif(f)!
      if (Number(d.slice(0, 4)) !== anno) continue
      const k = `${serieDi(f)}|${Number(d.slice(5, 7)) - 1}`
      m.set(k, (m.get(k) ?? 0) + importoPer(f, imm))
    }
    return serieAttive
      .map((s) => ({ ...s, valori: MESI.map((_, i) => Math.round((m.get(`${s.id}|${i}`) ?? 0) * 100) / 100) }))
      .filter((s) => s.valori.some((v) => v !== 0))
  }, [fatture, serieAttive, anno, serieDi, importoPer, imm])

  // --- 3. Confronto progressivo: anno scelto e i due precedenti (3 serie al massimo)
  const confronto = useMemo(() => {
    const ultimoMese = anno === annoCorrente ? new Date().getMonth() : 11
    return [anno, anno - 1, anno - 2]
      .filter((a) => anni.includes(a))
      .map((a, i) => {
        const mesi = MESI.map(() => 0)
        for (const f of fatture) {
          const d = dataRif(f)!
          if (Number(d.slice(0, 4)) === a) mesi[Number(d.slice(5, 7)) - 1] += importoPer(f, imm)
        }
        let cum = 0
        const valori = mesi.map((v, m) => {
          cum += v
          return a === annoCorrente && m > ultimoMese ? null : Math.round(cum * 100) / 100
        })
        return { id: String(a), nome: String(a), colore: tema.serie[i], valori }
      })
  }, [fatture, anno, anni, annoCorrente, tema, importoPer, imm])

  const opzioniBase = useMemo(() => {
    const assi = {
      grid: { color: tema.griglia },
      border: { display: false },
      ticks: { color: tema.testo },
    }
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 250 },
      interaction: { mode: 'index' as const, intersect: false },
      plugins: {
        legend: {
          position: 'bottom' as const,
          labels: { color: tema.testo, usePointStyle: true, pointStyle: 'rectRounded', boxWidth: 10, boxHeight: 10 },
        },
        tooltip: {
          callbacks: {
            label: (c: { dataset: { label?: string }; parsed: { y: number | null } }) =>
              c.parsed.y == null ? '' : ` ${c.dataset.label}: ${euro(c.parsed.y)}`,
          },
        },
      },
      scales: {
        x: { ...assi, grid: { display: false }, ticks: { ...assi.ticks, maxRotation: 0, autoSkipPadding: 6 } },
        y: { ...assi, ticks: { ...assi.ticks, callback: (v: string | number) => euroTondo(Number(v)) } },
      },
    }
  }, [tema])

  const opzioniBarre: ChartOptions<'bar'> = useMemo(
    () => ({
      ...opzioniBase,
      plugins: {
        ...opzioniBase.plugins,
        tooltip: {
          ...opzioniBase.plugins.tooltip,
          filter: (c) => c.parsed.y !== 0,
          callbacks: {
            ...opzioniBase.plugins.tooltip.callbacks,
            footer: (items) => (items.length > 1 ? `Totale: ${euro(items.reduce((s, i) => s + (i.parsed.y ?? 0), 0))}` : ''),
          },
        },
      },
      scales: {
        x: { ...opzioniBase.scales.x, stacked: true },
        y: { ...opzioniBase.scales.y, stacked: true },
      },
    }),
    [opzioniBase],
  )

  const barre = (serie: { nome: string; colore: string; valori: number[] }[]) =>
    serie.map((s) => ({
      label: s.nome,
      data: s.valori,
      backgroundColor: s.colore,
      borderColor: tema.superficie,
      borderWidth: 1,
      borderRadius: 3,
      borderSkipped: false as const,
      maxBarThickness: 36,
    }))

  if (dati.fatture.length === 0)
    return (
      <Pagina titolo="Grafici">
        <Vuoto>Nessuna fattura da rappresentare.</Vuoto>
      </Pagina>
    )

  return (
    <Pagina titolo="Grafici">
      <div className="filtri">
        {ciSonoImposte && (
          <SelettoreVista
            vista={vista}
            onCambia={(v) => {
              setVista(v)
              setTipo('')
            }}
          />
        )}
        {dati.immobili.length > 1 && <SelettoreImmobile valore={imm} onCambia={setImm} />}
        <div className="filtri-riga">
          <select value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Utenza">
            <option value="">{vista === 'utenza' || !ciSonoImposte ? 'Tutte le utenze' : vista === 'imposta' ? 'Tutte le imposte' : 'Tutte le voci'}</option>
            {tipi.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
          <select value={anno} onChange={(e) => setAnno(Number(e.target.value))} aria-label="Anno">
            {[...anni].reverse().map((a) => (
              <option key={a} value={a}>
                Anno {a}
              </option>
            ))}
          </select>
        </div>
      </div>

      <section className="card grafico-card">
        <div className="grafico-testa">
          <h2 className="titolo-sezione">
            {perCategoria ? 'Spesa annuale: utenze e imposte' : vista === 'imposta' ? 'Imposte per anno' : 'Spesa annuale per utenza'}
          </h2>
          <select value={periodo} onChange={(e) => setPeriodo(e.target.value)} aria-label="Periodo">
            <option value="5">Ultimi 5 anni</option>
            <option value="10">Ultimi 10 anni</option>
            <option value="tutti">Tutti gli anni</option>
          </select>
        </div>
        {annuale.length === 0 ? (
          <Vuoto>Nessun dato nel periodo.</Vuoto>
        ) : (
          <>
            <div className="grafico">
              <Bar
                data={{ labels: anniVisibili.map(String), datasets: barre(annuale) }}
                options={{ ...opzioniBarre, plugins: { ...opzioniBarre.plugins, legend: { ...opzioniBarre.plugins!.legend, display: annuale.length > 1 } } }}
              />
            </div>
            <TabellaDati etichette={anniVisibili.map(String)} serie={annuale} />
          </>
        )}
      </section>

      <section className="card grafico-card">
        <h2 className="titolo-sezione">Spesa mensile {anno}</h2>
        {mensile.length === 0 ? (
          <Vuoto>Nessuna fattura nel {anno}.</Vuoto>
        ) : (
          <>
            <div className="grafico">
              <Bar
                data={{ labels: MESI, datasets: barre(mensile) }}
                options={{ ...opzioniBarre, plugins: { ...opzioniBarre.plugins, legend: { ...opzioniBarre.plugins!.legend, display: mensile.length > 1 } } }}
              />
            </div>
            <TabellaDati etichette={MESI} serie={mensile} />
          </>
        )}
      </section>

      <section className="card grafico-card">
        <h2 className="titolo-sezione">Confronto tra anni (spesa progressiva)</h2>
        <p className="sottotitolo">Spesa accumulata da gennaio, mese per mese</p>
        <div className="grafico">
          <Line
            data={{
              labels: MESI,
              datasets: confronto.map((s) => ({
                label: s.nome,
                data: s.valori,
                borderColor: s.colore,
                backgroundColor: s.colore,
                borderWidth: 2,
                pointRadius: 0,
                pointHoverRadius: 5,
                pointHoverBorderColor: tema.superficie,
                pointHoverBorderWidth: 2,
                tension: 0.25,
              })),
            }}
            options={opzioniBase as ChartOptions<'line'>}
          />
        </div>
        <TabellaDati etichette={MESI} serie={confronto} totale={false} />
      </section>
    </Pagina>
  )
}

function TabellaDati({
  etichette,
  serie,
  totale = true,
}: {
  etichette: string[]
  serie: { id: string; nome: string; valori: (number | null)[] }[]
  totale?: boolean
}) {
  const conTotale = totale && serie.length > 1
  return (
    <details className="tabella-dati">
      <summary>Mostra i dati in tabella</summary>
      <div className="tabella-wrap">
        <table className="tabella">
          <thead>
            <tr>
              <th />
              {serie.map((s) => (
                <th key={s.id} className="num">
                  {s.nome}
                </th>
              ))}
              {conTotale && <th className="num">Totale</th>}
            </tr>
          </thead>
          <tbody>
            {etichette.map((e, i) => (
              <tr key={e}>
                <td>{e}</td>
                {serie.map((s) => (
                  <td key={s.id} className="num">
                    {s.valori[i] == null ? '—' : euro(s.valori[i])}
                  </td>
                ))}
                {conTotale && (
                  <td className="num">
                    <strong>{euro(serie.reduce((t, s) => t + (s.valori[i] ?? 0), 0))}</strong>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
