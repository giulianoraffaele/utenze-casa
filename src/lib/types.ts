export type Categoria = 'utenza' | 'imposta'

export interface TipoUtenza {
  id: string
  nome: string
  /** Utenza (consumi e servizi) oppure imposta sull'immobile, come l'IMU. */
  categoria?: Categoria
  note: string | null
}

export interface Immobile {
  id: string
  nome: string
  indirizzo: string | null
  comune: string | null
  titolo: string | null
  utilizzo: string | null
  dal: string | null
  al: string | null
  note: string | null
}

export interface Fornitore {
  id: string
  fornitore: string
  descrizione: string
  tipo_utenza_id: string | null
  immobile_id: string | null
  dal: string | null
  al: string | null
  note: string | null
}

export interface Fattura {
  id: string
  tipo_utenza_id: string | null
  fornitore_id: string | null
  data_emissione: string | null
  data_addebito: string | null
  descrizione: string | null
  importo: number | null
  addebitato: boolean
  note: string | null
  fattura_path: string | null
  allegato_path: string | null
}

export interface Documento {
  id: string
  fornitore_id: string | null
  data: string | null
  descrizione: string | null
  documento_path: string | null
}

/** Quota di una fattura che spetta a un immobile diverso da quello del contratto. */
export interface Quota {
  id: string
  fattura_id: string
  immobile_id: string
  importo: number
}

export interface Dati {
  immobili: Immobile[]
  quote: Quota[]
  tipi: TipoUtenza[]
  fornitori: Fornitore[]
  fatture: Fattura[]
  documenti: Documento[]
}

export type Tabella = 'immobili' | 'quote_immobili' | 'tipi_utenza' | 'fornitori' | 'fatture' | 'documenti'
