export interface TipoUtenza {
  id: string
  nome: string
  note: string | null
}

export interface Fornitore {
  id: string
  fornitore: string
  descrizione: string
  tipo_utenza_id: string | null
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

export interface Dati {
  tipi: TipoUtenza[]
  fornitori: Fornitore[]
  fatture: Fattura[]
  documenti: Documento[]
}

export type Tabella = 'tipi_utenza' | 'fornitori' | 'fatture' | 'documenti'
