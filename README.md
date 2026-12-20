# Utenze di casa

Web app installabile (PWA) per gestire le utenze di casa: bollette, fornitori,
documenti contrattuali, scadenze e grafici di spesa. Sostituisce l'app AppSheet
"HomeAPP" e ne riprende tutte le funzionalità.

- **Interfaccia**: React + TypeScript (Vite), pensata per lo smartphone e
  installabile su Android da Chrome ("Aggiungi a schermata Home").
- **Dati e file**: [Supabase](https://supabase.com) (database Postgres, login, archivio PDF).
- **Pubblicazione**: GitHub Pages, automatica a ogni push su `main`.

## Funzionalità

| Sezione | Cosa fa |
|---|---|
| Riepilogo | Spesa netta dell'anno e confronto con lo stesso periodo dell'anno precedente, fatture da addebitare, spesa per utenza, ultime fatture |
| Fatture | Elenco ordinato per data di emissione, ricerca, filtri per utenza/fornitore/anno/stato, totale dei risultati, selezione multipla ed eliminazione; scheda con PDF della fattura e allegato; accrediti (importi negativi) in verde |
| Fornitori | Contratti attivi e cessati, con le loro fatture e i documenti contrattuali |
| Utenze | Tipi di utenza con fornitori, bollette e spesa dell'anno |
| Grafici | Spesa annuale e mensile per utenza, confronto progressivo tra anni, dati anche in tabella |
| Account | Cambio password, uscita, importazione dei PDF di HomeAPP |

Le note supportano il formato Markdown.

## Configurazione (una volta sola)

1. **Database** – Nel progetto Supabase apri *SQL Editor* ed esegui, in ordine:
   - `supabase/01_schema.sql` (tabelle, regole di sicurezza, archivio file);
   - `supabase/02_import_dati.sql` (dati di HomeAPP). Questo file contiene dati
     personali e **non è nel repository**: si rigenera con
     `python3 scripts/genera_import.py HomeAPP.xlsx`.
2. **Utenti** – In *Authentication > Users* crea gli utenti (email e password).
   In *Authentication > Sign In / Providers* disattiva *Allow new users to sign up*.
   Poi autorizzali nel *SQL Editor*:
   ```sql
   insert into public.membri (email, nome) values ('tua@email.it', 'Il tuo nome');
   ```
3. **Chiave pubblica** – In GitHub: *Settings > Secrets and variables > Actions >
   Variables* crea la variabile `VITE_SUPABASE_KEY` con la chiave *publishable*
   (o *anon*) del progetto Supabase. È una chiave pubblica: i dati sono protetti
   dalle regole di sicurezza del database.
4. **URL dell'app** – In Supabase, *Authentication > URL Configuration*, imposta
   *Site URL* all'indirizzo GitHub Pages dell'app (serve per il recupero password).

## Sviluppo

```bash
npm install
VITE_SUPABASE_KEY=<chiave publishable> npm run dev
```
