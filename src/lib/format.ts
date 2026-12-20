import type { Fattura, Fornitore } from './types'

const euroFmt = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' })
const euroTondoFmt = new Intl.NumberFormat('it-IT', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
})

export const euro = (n: number | null | undefined) => (n == null ? '—' : euroFmt.format(n))
export const euroTondo = (n: number) => euroTondoFmt.format(n)

/** 'AAAA-MM-GG' -> 'GG/MM/AAAA' senza passare dai fusi orari. */
export function dataIt(iso: string | null | undefined): string {
  if (!iso) return '—'
  const [a, m, g] = iso.slice(0, 10).split('-')
  return `${g}/${m}/${a}`
}

export const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']

export function oggiIso(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Data di riferimento di una fattura: emissione, altrimenti addebito. */
export const dataRif = (f: Fattura) => f.data_emissione ?? f.data_addebito

export const annoDi = (iso: string | null) => (iso ? Number(iso.slice(0, 4)) : null)

/** Ordina per data di emissione decrescente; le fatture senza data in fondo. */
export function perDataDesc(a: Fattura, b: Fattura): number {
  const da = dataRif(a) ?? ''
  const db = dataRif(b) ?? ''
  if (da === db) return a.id < b.id ? 1 : -1
  if (!da) return 1
  if (!db) return -1
  return da < db ? 1 : -1
}

export const fornitoreAttivo = (f: Fornitore, oggi = oggiIso()) => !f.al || f.al >= oggi

/**
 * Legge un importo scritto all'italiana ("1.234,56", "45,9") o con il punto
 * decimale ("45.90"). Restituisce null se vuoto, NaN se non valido.
 */
export function leggiImporto(testo: string): number | null {
  let t = testo.trim().replace(/\s|€/g, '')
  if (t === '') return null
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '') // "1.234" = milleduecentotrentaquattro
  if (!/^-?\d+(\.\d+)?$/.test(t)) return Number.NaN
  return Math.round(Number(t) * 100) / 100
}

export const nuovoId =() => crypto.randomUUID().replace(/-/g, '').slice(0, 8)

export const somma = (fatture: Fattura[]) => fatture.reduce((s, f) => s + (f.importo ?? 0), 0)
