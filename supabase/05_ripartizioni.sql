-- =====================================================================
-- Ripartizione di una fattura tra più immobili.
-- Una fattura resta una sola (un importo, un PDF, un pagamento); qui si
-- indicano le quote che spettano ad ALTRI immobili. Il resto spetta
-- all'immobile del contratto (arrotondamenti compresi).
-- Da eseguire nel SQL Editor di Supabase, dopo 04_immobili.sql.
-- Si può rieseguire senza creare doppioni.
-- =====================================================================

create table if not exists public.quote_immobili (
  id          text primary key default public.nuovo_id(),
  fattura_id  text not null references public.fatture (id) on delete cascade,
  immobile_id text not null references public.immobili (id) on delete restrict,
  importo     numeric(12, 2) not null,
  created_at  timestamptz not null default now(),
  unique (fattura_id, immobile_id)
);
create index if not exists quote_immobili_immobile_idx on public.quote_immobili (immobile_id);

alter table public.quote_immobili enable row level security;
revoke all on public.quote_immobili from anon;
grant select, insert, update, delete on public.quote_immobili to authenticated;

drop policy if exists quote_membri on public.quote_immobili;
create policy quote_membri on public.quote_immobili
  for all to authenticated
  using (public.is_membro()) with check (public.is_membro());
