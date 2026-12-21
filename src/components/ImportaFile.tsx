import { useMemo, useState } from 'react'
import { BUCKET } from '../config'
import { dataIt, euro } from '../lib/format'
import { useDati } from '../lib/store'
import { supabase } from '../lib/supabase'

const PARALLELI = 4

/**
 * Carica in blocco i PDF esportati da AppSheet (cartelle "Utenze_Files_" e
 * "Documenti utenza_Files_"). Ogni file viene abbinato, per nome, alla fattura
 * o al documento che lo cita.
 */
export function ImportaFile() {
  const { dati, tipoById } = useDati()
  const [stato, setStato] = useState<{ fatti: number; totale: number; errori: string[]; ignorati: string[] } | null>(null)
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

  /** I nomi AppSheet sono "<riga>.<colonna>.<ora>.pdf": dalla riga si risale alla fattura o al documento. */
  function spiega(nome: string): string {
    if (!/^[0-9a-f]{8}\.[A-Za-z]+\.\d+\./i.test(nome)) return 'non è un file di HomeAPP (il nome non segue lo schema di AppSheet).'
    const [riga, colonna] = nome.split('.')
    const fattura = dati.fatture.find((f) => f.id === riga)
    if (fattura) {
      const campo = colonna === 'Allegato' ? fattura.allegato_path : fattura.fattura_path
      if (!campo) {
        const tipo = fattura.tipo_utenza_id ? tipoById.get(fattura.tipo_utenza_id)?.nome : undefined
        return `era stato tolto dalla fattura ${tipo ?? ''} del ${dataIt(fattura.data_emissione)}, ${euro(fattura.importo)}: oggi il suo campo «${colonna}» è vuoto. Se ti serve, ricollegalo da Modifica fattura.`
      }
      const tipo = fattura.tipo_utenza_id ? tipoById.get(fattura.tipo_utenza_id)?.nome : undefined
      const cosa = `${tipo ?? 'fattura'} del ${dataIt(fattura.data_emissione)}, ${euro(fattura.importo)}`
      return `vecchia versione del campo «${colonna}» della fattura ${cosa}: in HomeAPP era stata sostituita con un altro file.`
    }
    const doc = dati.documenti.find((d) => d.id === riga)
    if (doc) return `vecchia versione del documento «${doc.descrizione ?? ''}» del ${dataIt(doc.data)}: in HomeAPP era stato sostituito.`
    return `apparteneva a una ${colonna === 'Documento' ? 'riga di documento' : 'fattura'} eliminata in HomeAPP (codice ${riga}).`
  }

  async function importa(lista: FileList | null) {
    if (!lista?.length) return
    const file = [...lista]
    const daCaricare = file.filter((f) => attesi.has(f.name))
    const s = {
      fatti: 0,
      totale: daCaricare.length,
      errori: [] as string[],
      ignorati: file.filter((f) => !attesi.has(f.name)).map((f) => f.name),
    }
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
          {stato.ignorati.length > 0 && ` · ${stato.ignorati.length} file non citati da nessuna fattura (ignorati, elenco qui sotto)`}
          {stato.errori.length > 0 && ` · ${stato.errori.length} errori`}
        </p>
      )}
      {stato && stato.ignorati.length > 0 && (
        <div className="msg">
          <strong>File ignorati</strong>
          <ul>
            {stato.ignorati.map((n) => (
              <li key={n}>
                <code>{n}</code> — {spiega(n)}
              </li>
            ))}
          </ul>
        </div>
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
