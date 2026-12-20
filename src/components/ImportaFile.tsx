import { useMemo, useState } from 'react'
import { BUCKET } from '../config'
import { useDati } from '../lib/store'
import { supabase } from '../lib/supabase'

const PARALLELI = 4

/**
 * Carica in blocco i PDF esportati da AppSheet (cartelle "Utenze_Files_" e
 * "Documenti utenza_Files_"). Ogni file viene abbinato, per nome, alla fattura
 * o al documento che lo cita.
 */
export function ImportaFile() {
  const { dati } = useDati()
  const [stato, setStato] = useState<{ fatti: number; totale: number; errori: string[]; ignorati: number } | null>(null)
  const [inCorso, setInCorso] = useState(false)

  // nome del file -> percorso nell'archivio
  const attesi = useMemo(() => {
    const m = new Map<string, string>()
    const aggiungi = (p: string | null) => {
      if (p && /_Files_\//.test(p)) m.set(p.split('/').pop()!, p)
    }
    for (const f of dati.fatture) {
      aggiungi(f.fattura_path)
      aggiungi(f.allegato_path)
    }
    for (const d of dati.documenti) aggiungi(d.documento_path)
    return m
  }, [dati.fatture, dati.documenti])

  async function importa(lista: FileList | null) {
    if (!lista?.length) return
    const file = [...lista]
    const daCaricare = file.filter((f) => attesi.has(f.name))
    const s = { fatti: 0, totale: daCaricare.length, errori: [] as string[], ignorati: file.length - daCaricare.length }
    setStato({ ...s })
    setInCorso(true)
    let i = 0
    async function lavoratore() {
      while (i < daCaricare.length) {
        const f = daCaricare[i++]
        const { error } = await supabase.storage
          .from(BUCKET)
          .upload(attesi.get(f.name)!, f, { upsert: true, contentType: f.type || 'application/pdf' })
        if (error) s.errori.push(`${f.name}: ${error.message}`)
        else s.fatti++
        setStato({ ...s, errori: [...s.errori] })
      }
    }
    await Promise.all(Array.from({ length: PARALLELI }, lavoratore))
    setInCorso(false)
  }

  return (
    <div className="card form">
      <h2 className="titolo-sezione">Importa i file da HomeAPP</h2>
      <p className="sottotitolo">
        Le fatture importate citano {attesi.size} file. Scarica da Google Drive le cartelle <code>Utenze_Files_</code> e{' '}
        <code>Documenti utenza_Files_</code> (dalla cartella <code>appsheet/data/HomeAPP-…</code>), estraile e seleziona qui
        tutti i file: ognuno verrà collegato alla sua fattura o al suo documento. Puoi ripetere l'operazione senza creare
        doppioni.
      </p>
      <input
        type="file"
        multiple
        accept="application/pdf,image/*"
        disabled={inCorso || attesi.size === 0}
        onChange={(e) => {
          void importa(e.target.files)
          e.target.value = ''
        }}
      />
      {stato && (
        <p className={'msg ' + (stato.errori.length ? 'errore' : 'info')}>
          {inCorso ? 'Caricamento in corso: ' : 'Completato: '}
          {stato.fatti} di {stato.totale} file caricati
          {stato.ignorati > 0 && ` · ${stato.ignorati} file non citati da nessuna fattura (ignorati)`}
          {stato.errori.length > 0 && ` · ${stato.errori.length} errori`}
        </p>
      )}
      {stato && stato.errori.length > 0 && (
        <details>
          <summary>Dettaglio errori</summary>
          <ul>
            {stato.errori.slice(0, 50).map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
