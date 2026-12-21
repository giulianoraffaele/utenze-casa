-- =====================================================================
-- Immobili: ogni contratto (fornitore) appartiene a un immobile;
-- fatture e documenti ereditano l'immobile dal proprio contratto.
-- Da eseguire nel SQL Editor di Supabase, dopo gli script 01-03.
-- Si può rieseguire senza creare doppioni.
-- =====================================================================

create table if not exists public.immobili (
  id         text primary key default public.nuovo_id(),
  nome       text not null,          -- nome breve, es. "Casa al mare"
  indirizzo  text,
  comune     text,
  titolo     text,                   -- es. Proprietà, Comodato d'uso gratuito, Rent to buy
  utilizzo   text,                   -- es. Abitazione principale, Locato a terzi
  dal        date,
  al         date,                   -- vuoto se l'immobile è ancora in uso
  note       text,
  created_at timestamptz not null default now()
);

alter table public.fornitori
  add column if not exists immobile_id text references public.immobili (id) on delete restrict;
create index if not exists fornitori_immobile_idx on public.fornitori (immobile_id);

-- Sicurezza: come per le altre tabelle, solo i membri autorizzati.
alter table public.immobili enable row level security;
revoke all on public.immobili from anon;
grant select, insert, update, delete on public.immobili to authenticated;

drop policy if exists immobili_membri on public.immobili;
create policy immobili_membri on public.immobili
  for all to authenticated
  using (public.is_membro()) with check (public.is_membro());

-- Gli immobili si aggiungono dall'app (sezione Immobili).
