import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FatturaItem } from '../components/FatturaItem'
import { Fab, Pagina, SelettoreImmobile, Vuoto } from '../components/ui'
import { annoDi, dataRif, euro, perDataDesc } from '../lib/format'
import { messaggioErrore, useDati, useTipiOrdinati, useVista } from '../lib/store'

const BLOCCO = 60

export default function Fatture() {
  const { dati, fornitoreById, riguarda, importoPer, categoriaDi, elimina } = useDati()
  const tipi = useTipiOrdinati()
  const { ciSonoImposte } = useVista()
  const [params, setParams] = useSearchParams()
  const [limite, setLimite] = useState(BLOCCO)
  const [selezione, setSelezione] = useState(false)
  const [scelte, setScelte] = useState<Set<string>>(new Set())
  const [errore, setErrore] = useState<string | null>(null)

  const q = params.get('q') ?? ''
  const imm = params.get('imm') ?? ''
  const cat = params.get('cat') ?? ''
  const tipo = params.get('tipo') ?? ''
  const forn = params.get('forn') ?? ''
  const anno = params.get('anno') ?? ''
  const stato = params.get('stato') ?? ''

  function imposta(k: string, v: string) {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v)
    else p.delete(k)
    // Cambiando utenza, il fornitore scelto potrebbe non essere più coerente.
    if (k === 'tipo' && forn && fornitoreById.get(forn)?.tipo_utenza_id !== v && v) p.delete('forn')
    if (k === 'cat') {
      p.delete('tipo')
      p.delete('forn')
    }
    if (k === 'imm' && forn && fornitoreById.get(forn)?.immobile_id !== v && v) p.delete('forn')
    setParams(p, { replace: true })
    setLimite(BLOCCO)
  }

  const anni = useMemo(() => {
    const s = new Set<number>()
    for (const f of dati.fatture) {
      const a = annoDi(dataRif(f))
      if (a) s.add(a)
    }
    return [...s].sort((a, b) => b - a)
  }, [dati.fatture])

  const fornitoriFiltro = useMemo(
    () =>
      dati.fornitori
        .filter((f) => !tipo || f.tipo_utenza_id === tipo)
        .filter((f) => !imm || f.immobile_id === imm)
        .sort((a, b) => a.descrizione.localeCompare(b.descrizione, 'it')),
    [dati.fornitori, tipo, imm],
  )

  const filtrate = useMemo(() => {
    const testo = q.trim().toLowerCase()
    return dati.fatture
      .filter((f) => {
        if (imm && !riguarda(f, imm)) return false
        if (cat && categoriaDi(f) !== cat) return false
        if (tipo && f.tipo_utenza_id !== tipo) return false
        if (forn && f.fornitore_id !== forn) return false
        if (anno === 'nd' ? dataRif(f) : anno && String(annoDi(dataRif(f))) !== anno) return false
        if (stato === 'da' && f.addebitato) return false
        if (stato === 'ok' && !f.addebitato) return false
        if (testo) {
          const fo = f.fornitore_id ? fornitoreById.get(f.fornitore_id) : undefined
          const t = [f.descrizione, f.note, fo?.fornitore, fo?.descrizione, String(f.importo ?? '')]
            .join(' ')
            .toLowerCase()
          if (!t.includes(testo)) return false
        }
        return true
      })
      .sort(perDataDesc)
  }, [dati.fatture, fornitoreById, riguarda, categoriaDi, q, imm, cat, tipo, forn, anno, stato])

  const filtriAttivi = !!(q || imm || cat || tipo || forn || anno || stato)

  function toggle(id: string) {
    setScelte((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }

  async function eliminaScelte() {
    const n = scelte.size
    if (!n || !confirm(`Eliminare ${n} ${n === 1 ? 'fattura' : 'fatture'} e i relativi file? L'operazione non si può annullare.`))
      return
    try {
      await elimina('fatture', [...scelte])
      setScelte(new Set())
      setSelezione(false)
    } catch (e) {
      setErrore(messaggioErrore(e))
    }
  }

  return (
    <Pagina
      titolo="Fatture"
      azioni={
        <button
          className="btn piccolo"
          onClick={() => {
            setSelezione(!selezione)
            setScelte(new Set())
          }}
        >
          {selezione ? 'Annulla' : 'Seleziona'}
        </button>
      }
    >
      <div className="filtri">
        <input
          type="search"
          className="cerca"
          placeholder="Cerca descrizione, note, fornitore, importo…"
          value={q}
          onChange={(e) => imposta('q', e.target.value)}
        />
        {!ciSonoImposte && <SelettoreImmobile valore={imm} onCambia={(v) => imposta('imm', v)} />}
        <div className="filtri-riga">
          {ciSonoImposte && (
            <>
              <SelettoreImmobile valore={imm} onCambia={(v) => imposta('imm', v)} />
              <select value={cat} onChange={(e) => imposta('cat', e.target.value)} aria-label="Categoria">
                <option value="">Utenze e imposte</option>
                <option value="utenza">Solo utenze</option>
                <option value="imposta">Solo imposte</option>
              </select>
            </>
          )}
          <select value={tipo} onChange={(e) => imposta('tipo', e.target.value)} aria-label="Utenza">
            <option value="">{ciSonoImposte ? 'Tutte le voci' : 'Tutte le utenze'}</option>
            {tipi.filter((t) => !cat || (t.categoria ?? 'utenza') === cat).map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
          <select value={forn} onChange={(e) => imposta('forn', e.target.value)} aria-label="Fornitore">
            <option value="">Tutti i fornitori</option>
            {fornitoriFiltro.map((f) => (
              <option key={f.id} value={f.id}>
                {f.descrizione}
              </option>
            ))}
          </select>
          <select value={anno} onChange={(e) => imposta('anno', e.target.value)} aria-label="Anno">
            <option value="">Tutti gli anni</option>
            {anni.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
            <option value="nd">Senza data</option>
          </select>
          <select value={stato} onChange={(e) => imposta('stato', e.target.value)} aria-label="Stato">
            <option value="">Tutti gli stati</option>
            <option value="da">Da addebitare</option>
            <option value="ok">Addebitate/accreditate</option>
          </select>
        </div>
        <div className="filtri-sintesi">
          <span>
            {filtrate.length} {filtrate.length === 1 ? 'fattura' : 'fatture'} · totale <strong>{euro(filtrate.reduce((t, f) => t + importoPer(f, imm), 0))}</strong>
          </span>
          {filtriAttivi && (
            <button className="btn-link" onClick={() => setParams({}, { replace: true })}>
              Azzera filtri
            </button>
          )}
        </div>
      </div>

      {selezione && (
        <div className="barra-selezione">
          <button
            className="btn piccolo"
            onClick={() =>
              setScelte(scelte.size === filtrate.length ? new Set() : new Set(filtrate.map((f) => f.id)))
            }
          >
            {scelte.size === filtrate.length && filtrate.length > 0 ? 'Deseleziona tutte' : 'Seleziona tutte'}
          </button>
          <button className="btn piccolo pericolo" disabled={!scelte.size} onClick={eliminaScelte}>
            Elimina ({scelte.size})
          </button>
        </div>
      )}
      {errore && <p className="msg errore">{errore}</p>}

      {filtrate.length === 0 ? (
        <Vuoto>Nessuna fattura trovata.</Vuoto>
      ) : (
        <ul className="lista">
          {filtrate.slice(0, limite).map((f) => (
            <FatturaItem key={f.id} f={f} immobile={imm} selezione={selezione} selezionata={scelte.has(f.id)} onToggle={toggle} />
          ))}
        </ul>
      )}
      {filtrate.length > limite && (
        <button className="btn largo" onClick={() => setLimite(limite + BLOCCO)}>
          Mostra altre ({filtrate.length - limite})
        </button>
      )}
      {!selezione && <Fab to={imm ? `/fatture/nuova?immobile=${imm}` : '/fatture/nuova'} etichetta="Nuova fattura" />}
    </Pagina>
  )
}
