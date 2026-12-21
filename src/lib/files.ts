import { BUCKET } from '../config'
import { supabase } from './supabase'

/** Apre un file dell'archivio in una nuova scheda (link temporaneo di 10 minuti). */
export async function apriFile(path: string): Promise<void> {
  // La scheda va aperta subito, dentro il click: i browser bloccano i popup aperti dopo un'attesa.
  const scheda = window.open('', '_blank')
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 600)
  if (error || !data) {
    scheda?.close()
    // I file importati da HomeAPP restano su Google Drive finché non li carichi dall'app.
    if (!error || /not found/i.test(error.message))
      throw new Error(
        /_Files_\//.test(path)
          ? 'File non ancora caricato: importalo da Account → «Importa i file da HomeAPP».'
          : 'File non trovato nell\'archivio.',
      )
    throw new Error(error.message)
  }
  if (scheda) scheda.location.href = data.signedUrl
  else window.location.href = data.signedUrl
}

function nomeSicuro(nome: string): string {
  const pulito = nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
  return pulito.slice(-80) || 'file'
}

/** Carica un file e restituisce il percorso nell'archivio. */
export async function caricaFile(cartella: string, file: File): Promise<string> {
  const path = `${cartella}/${Date.now()}-${nomeSicuro(file.name)}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  })
  if (error) throw new Error(`Caricamento di "${file.name}" non riuscito: ${error.message}`)
  return path
}

export async function rimuoviFile(paths: (string | null | undefined)[]): Promise<void> {
  const validi = paths.filter((p): p is string => !!p)
  if (validi.length) await supabase.storage.from(BUCKET).remove(validi)
}

export const nomeFile = (path: string) => path.split('/').pop() ?? path
