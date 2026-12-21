import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { BUCKET } from '../config'
import { supabase } from './supabase'
import type { Dati, Documento, Fattura, Fornitore, Immobile, Tabella, TipoUtenza } from './types'

const PAGINA = 1000

async function leggiTutto<T>(tabella: Tabella): Promise<T[]> {
  const righe: T[] = []
  for (let da = 0; ; da += PAGINA) {
    const { data, error } = await supabase
      .from(tabella)
      .select('*')
      .order('id')
      .range(da, da + PAGINA - 1)
    if (error) throw new Error(error.message)
    righe.push(...(data as T[]))
    if (data.length < PAGINA) return righe
  }
}

const chiaveDati: Record<Tabella, keyof Dati> = {
  immobili: 'immobili',
  tipi_utenza: 'tipi',
  fornitori: 'fornitori',
  fatture: 'fatture',
  documenti: 'documenti',
}

/** Messaggi d'errore del database tradotti in italiano. */
export function messaggioErrore(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e)
  if (/foreign key/i.test(msg))
    return 'Impossibile eliminare: ci sono altri dati collegati (fatture, fornitori, documenti o immobili). Eliminali o spostali prima.'
  if (/row-level security|permission denied/i.test(msg))
    return 'Non hai i permessi per questa operazione.'
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'Connessione assente: riprova quando sei online.'
  return msg
}

interface Store {
  dati: Dati
  caricamento: boolean
  errore: string | null
  ricarica: () => Promise<void>
  tipoById: Map<string, TipoUtenza>
  fornitoreById: Map<string, Fornitore>
  immobileById: Map<string, Immobile>
  /** Immobile di una fattura, ricavato dal suo contratto (fornitore). */
  immobileDi: (f: Fattura) => string | null
  salva: <T extends { id: string }>(tabella: Tabella, riga: T) => Promise<T>
  elimina: (tabella: Tabella, ids: string[]) => Promise<void>
}

const vuoto: Dati = { immobili: [], tipi: [], fornitori: [], fatture: [], documenti: [] }
const Ctx = createContext<Store | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const [dati, setDati] = useState<Dati>(vuoto)
  const [caricamento, setCaricamento] = useState(true)
  const [errore, setErrore] = useState<string | null>(null)

  const ricarica = useCallback(async () => {
    setCaricamento(true)
    setErrore(null)
    try {
      const [immobili, tipi, fornitori, fatture, documenti] = await Promise.all([
        leggiTutto<Immobile>('immobili'),
        leggiTutto<TipoUtenza>('tipi_utenza'),
        leggiTutto<Fornitore>('fornitori'),
        leggiTutto<Fattura>('fatture'),
        leggiTutto<Documento>('documenti'),
      ])
      // Gli importi "numeric" arrivano come numeri, ma per sicurezza li normalizziamo.
      for (const f of fatture) f.importo = f.importo == null ? null : Number(f.importo)
      setDati({ immobili, tipi, fornitori, fatture, documenti })
    } catch (e) {
      setErrore(messaggioErrore(e))
    } finally {
      setCaricamento(false)
    }
  }, [])

  useEffect(() => {
    void ricarica()
  }, [ricarica])

  const salva = useCallback(async <T extends { id: string }>(tabella: Tabella, riga: T) => {
    const { data, error } = await supabase.from(tabella).upsert(riga).select().single()
    if (error) throw new Error(error.message)
    const salvata = data as T
    if (tabella === 'fatture') {
      const f = salvata as unknown as Fattura
      f.importo = f.importo == null ? null : Number(f.importo)
    }
    const k = chiaveDati[tabella]
    setDati((d) => {
      const lista = d[k] as unknown as T[]
      const i = lista.findIndex((r) => r.id === salvata.id)
      const nuova = i >= 0 ? lista.map((r) => (r.id === salvata.id ? salvata : r)) : [...lista, salvata]
      return { ...d, [k]: nuova }
    })
    return salvata
  }, [])

  const elimina = useCallback(
    async (tabella: Tabella, ids: string[]) => {
      if (ids.length === 0) return
      const k = chiaveDati[tabella]
      // File collegati da rimuovere dall'archivio dopo l'eliminazione.
      const file: string[] = []
      if (tabella === 'fatture')
        for (const f of dati.fatture)
          if (ids.includes(f.id)) file.push(...[f.fattura_path, f.allegato_path].filter((p): p is string => !!p))
      if (tabella === 'documenti')
        for (const d of dati.documenti) if (ids.includes(d.id) && d.documento_path) file.push(d.documento_path)

      const { error } = await supabase.from(tabella).delete().in('id', ids)
      if (error) throw new Error(error.message)
      setDati((d) => ({ ...d, [k]: (d[k] as { id: string }[]).filter((r) => !ids.includes(r.id)) }))
      if (file.length) await supabase.storage.from(BUCKET).remove(file)
    },
    [dati.fatture, dati.documenti],
  )

  const tipoById = useMemo(() => new Map(dati.tipi.map((t) => [t.id, t])), [dati.tipi])
  const fornitoreById = useMemo(() => new Map(dati.fornitori.map((f) => [f.id, f])), [dati.fornitori])
  const immobileById = useMemo(() => new Map(dati.immobili.map((i) => [i.id, i])), [dati.immobili])
  const immobileDi = useCallback(
    (f: Fattura) => (f.fornitore_id ? (fornitoreById.get(f.fornitore_id)?.immobile_id ?? null) : null),
    [fornitoreById],
  )

  const valore = useMemo(
    () => ({ dati, caricamento, errore, ricarica, tipoById, fornitoreById, immobileById, immobileDi, salva, elimina }),
    [dati, caricamento, errore, ricarica, tipoById, fornitoreById, immobileById, immobileDi, salva, elimina],
  )
  return <Ctx.Provider value={valore}>{children}</Ctx.Provider>
}

export function useDati(): Store {
  const s = useContext(Ctx)
  if (!s) throw new Error('useDati fuori da DataProvider')
  return s
}

/** Immobili: prima quelli in uso, poi i più recenti. */
export function useImmobiliOrdinati(): Immobile[] {
  const { dati } = useDati()
  return useMemo(
    () =>
      [...dati.immobili].sort(
        (a, b) => Number(!!a.al) - Number(!!b.al) || (b.dal ?? '').localeCompare(a.dal ?? '') || a.nome.localeCompare(b.nome, 'it'),
      ),
    [dati.immobili],
  )
}

/** Immobile scelto nei filtri, ricordato sul dispositivo ('' = tutti). */
export function useImmobileScelto(): [string, (id: string) => void] {
  const [id, setId] = useState(() => localStorage.getItem('immobile') ?? '')
  const { immobileById, dati } = useDati()
  const valido = id && (dati.immobili.length === 0 || immobileById.has(id)) ? id : ''
  return [
    valido,
    (nuovo: string) => {
      localStorage.setItem('immobile', nuovo)
      setId(nuovo)
    },
  ]
}

/** Tipi di utenza in ordine alfabetico: l'ordine fissa anche il colore nei grafici. */
export function useTipiOrdinati(): TipoUtenza[] {
  const { dati } = useDati()
  return useMemo(() => [...dati.tipi].sort((a, b) => a.nome.localeCompare(b.nome, 'it')), [dati.tipi])
}
