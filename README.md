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
| Riepilogo | Utenze, imposte o tutto. Per tutti gli immobili o per uno solo: spesa netta dell'anno e confronto con lo stesso periodo dell'anno precedente, fatture da addebitare, spesa per utenza, ultime fatture |
| Fatture | Una fattura può essere ripartita tra più immobili (quote; il resto va all'immobile del contratto). Elenco ordinato per data di emissione, ricerca, filtri per utenza/fornitore/anno/stato, totale dei risultati, selezione multipla ed eliminazione; scheda con PDF della fattura e allegato; accrediti (importi negativi) in verde |
| Immobili | Gli immobili di cui gestire le utenze (titolo, utilizzo, periodo), con i loro contratti e la spesa anno per anno; se ne possono aggiungere di nuovi |
| Fornitori | Contratti attivi e cessati, ciascuno legato a un immobile, con le loro fatture e i documenti contrattuali |
| Utenze | Tipi di utenza con fornitori, bollette e spesa dell'anno |
| Grafici | Spesa annuale e mensile per utenza, confronto progressivo tra anni, dati anche in tabella |
| Account | Account Google in uso, uscita, importazione dei PDF di HomeAPP |

Le note supportano il formato Markdown.

## Configurazione (una volta sola)

1. **Database** – Nel progetto Supabase apri *SQL Editor* ed esegui, in ordine:
   - `supabase/01_schema.sql` (tabelle, regole di sicurezza, archivio file);
   - `supabase/dati_personali/02_import_dati.sql` (dati di HomeAPP). Questo file contiene dati
     personali e **non è nel repository**: si rigenera con
     `python3 scripts/genera_import.py HomeAPP.xlsx`.
2. **Accesso con Google** – L'app si usa solo con un account Google.
   - *Google Cloud Console* → *Google Auth Platform*: configura l'app (pubblico
     *Esterno*, ambiti `openid`, `userinfo.email`, `userinfo.profile`) e in
     *Clients* crea un client di tipo *Applicazione web* con
     origine JavaScript `https://giulianoraffaele.github.io` e URI di
     reindirizzamento `https://xukrcjqdyulrqksdclkf.supabase.co/auth/v1/callback`.
   - *Supabase* → *Authentication* → *Sign In / Providers* → *Google*: attiva e
     incolla Client ID e Client Secret. Disattiva il provider *Email*.
   - *Supabase* → *Authentication* → *URL Configuration*: *Site URL* e
     *Redirect URLs* = `https://giulianoraffaele.github.io/utenze-casa/`.
   - *SQL Editor*: esegui `supabase/03_accesso_google.sql` con le email Google
     delle persone autorizzate. Solo loro possono creare un account e vedere i dati.
3. **Immobili e imposte** – *SQL Editor*: esegui, in ordine,
   `supabase/04_immobili.sql` (tabella degli immobili), `supabase/05_ripartizioni.sql`
   (quote di una fattura che spettano a un altro immobile) e
   `supabase/06_categorie.sql` (utenze e imposte sull'immobile, tipo IMU).
   I dati veri stanno in `supabase/dati_personali/`, esclusa dal repository.
4. **Chiave pubblica** – In GitHub: *Settings > Secrets and variables > Actions >
   Variables* crea la variabile `VITE_SUPABASE_KEY` con la chiave *publishable*
   del progetto Supabase. È una chiave pubblica: i dati sono protetti dalle
   regole di sicurezza del database.

Per autorizzare un'altra persona in seguito:
```sql
insert into public.membri (email, nome) values ('email@gmail.com', 'Nome');
```

## Sviluppo

```bash
npm install
VITE_SUPABASE_KEY=<chiave publishable> npm run dev
```
