-- =====================================================================
-- Utenze di casa - struttura del database
-- Da eseguire UNA volta nel SQL Editor di Supabase (New query -> Run).
-- =====================================================================

-- Identificativo breve di 8 caratteri, come quelli usati da AppSheet.
create or replace function public.nuovo_id()
returns text
language sql
volatile
set search_path = ''
as $$
  select substr(md5(gen_random_uuid()::text), 1, 8)
$$;

-- ---------------------------------------------------------------------
-- Membri: le email autorizzate a usare l'app.
-- ---------------------------------------------------------------------
create table if not exists public.membri (
  email      text primary key,
  nome       text,
  created_at timestamptz not null default now()
);

-- true se l'utente che ha fatto il login è tra i membri autorizzati.
create or replace function public.is_membro()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.membri m
    where lower(m.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
$$;

-- ---------------------------------------------------------------------
-- Tipi di utenza (Energia elettrica, Gas, Acqua, ...)
-- ---------------------------------------------------------------------
create table if not exists public.tipi_utenza (
  id         text primary key default public.nuovo_id(),
  nome       text not null,
  note       text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Fornitori / contratti
-- ---------------------------------------------------------------------
create table if not exists public.fornitori (
  id             text primary key default public.nuovo_id(),
  fornitore      text not null,
  descrizione    text not null,
  tipo_utenza_id text references public.tipi_utenza (id) on delete restrict,
  dal            date,
  al             date,
  note           text,
  created_at     timestamptz not null default now()
);
create index if not exists fornitori_tipo_idx on public.fornitori (tipo_utenza_id);

-- ---------------------------------------------------------------------
-- Fatture (in HomeAPP: tabella "Utenze")
-- ---------------------------------------------------------------------
create table if not exists public.fatture (
  id             text primary key default public.nuovo_id(),
  tipo_utenza_id text references public.tipi_utenza (id) on delete restrict,
  fornitore_id   text references public.fornitori (id) on delete restrict,
  data_emissione date,
  data_addebito  date,
  descrizione    text,
  importo        numeric(12, 2),
  addebitato     boolean not null default false,
  note           text,
  fattura_path   text,
  allegato_path  text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists fatture_tipo_idx      on public.fatture (tipo_utenza_id);
create index if not exists fatture_fornitore_idx on public.fatture (fornitore_id);
create index if not exists fatture_emissione_idx on public.fatture (data_emissione desc);

create or replace function public.tocca_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end
$$;

drop trigger if exists fatture_updated_at on public.fatture;
create trigger fatture_updated_at
  before update on public.fatture
  for each row execute function public.tocca_updated_at();

-- ---------------------------------------------------------------------
-- Documenti contrattuali dei fornitori
-- ---------------------------------------------------------------------
create table if not exists public.documenti (
  id             text primary key default public.nuovo_id(),
  fornitore_id   text references public.fornitori (id) on delete restrict,
  data           date,
  descrizione    text,
  documento_path text,
  created_at     timestamptz not null default now()
);
create index if not exists documenti_fornitore_idx on public.documenti (fornitore_id);

-- =====================================================================
-- Sicurezza: solo i membri autorizzati leggono e scrivono i dati.
-- =====================================================================
alter table public.membri      enable row level security;
alter table public.tipi_utenza enable row level security;
alter table public.fornitori   enable row level security;
alter table public.fatture     enable row level security;
alter table public.documenti   enable row level security;

revoke all on public.membri, public.tipi_utenza, public.fornitori, public.fatture, public.documenti from anon;
grant select on public.membri to authenticated;
grant select, insert, update, delete on public.tipi_utenza, public.fornitori, public.fatture, public.documenti to authenticated;
revoke execute on function public.is_membro() from public, anon;
grant execute on function public.is_membro() to authenticated;

-- Ognuno vede solo la propria riga in "membri" (serve all'app per sapere se è autorizzato).
drop policy if exists membri_self on public.membri;
create policy membri_self on public.membri
  for select to authenticated
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

drop policy if exists tipi_membri on public.tipi_utenza;
create policy tipi_membri on public.tipi_utenza
  for all to authenticated
  using (public.is_membro()) with check (public.is_membro());

drop policy if exists fornitori_membri on public.fornitori;
create policy fornitori_membri on public.fornitori
  for all to authenticated
  using (public.is_membro()) with check (public.is_membro());

drop policy if exists fatture_membri on public.fatture;
create policy fatture_membri on public.fatture
  for all to authenticated
  using (public.is_membro()) with check (public.is_membro());

drop policy if exists documenti_membri on public.documenti;
create policy documenti_membri on public.documenti
  for all to authenticated
  using (public.is_membro()) with check (public.is_membro());

-- =====================================================================
-- Archivio file (PDF di fatture, allegati e documenti): bucket privato.
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('file', 'file', false)
on conflict (id) do nothing;

drop policy if exists file_membri_select on storage.objects;
create policy file_membri_select on storage.objects
  for select to authenticated
  using (bucket_id = 'file' and public.is_membro());

drop policy if exists file_membri_insert on storage.objects;
create policy file_membri_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'file' and public.is_membro());

drop policy if exists file_membri_update on storage.objects;
create policy file_membri_update on storage.objects
  for update to authenticated
  using (bucket_id = 'file' and public.is_membro())
  with check (bucket_id = 'file' and public.is_membro());

drop policy if exists file_membri_delete on storage.objects;
create policy file_membri_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'file' and public.is_membro());
