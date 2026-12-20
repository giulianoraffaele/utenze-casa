-- =====================================================================
-- Accesso con Google: chi può entrare nell'app.
-- Da eseguire nel SQL Editor di Supabase, dopo 01_schema.sql.
-- =====================================================================

-- 1) Solo le email presenti in "membri" possono creare un account.
--    Chiunque altro provi ad accedere con Google viene respinto
--    (l'app mostra "account non autorizzato").
create or replace function public.solo_membri_registrazione()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.membri m
    where lower(m.email) = lower(coalesce(new.email, ''))
  ) then
    raise exception 'Utente non autorizzato: %', coalesce(new.email, '(senza email)')
      using errcode = '42501';
  end if;
  return new;
end
$$;

drop trigger if exists solo_membri_registrazione on auth.users;
create trigger solo_membri_registrazione
  before insert on auth.users
  for each row execute function public.solo_membri_registrazione();

-- 2) Le persone autorizzate: scrivi l'indirizzo esatto del tuo account Google
--    (e, se vuoi, quello dei familiari, una riga per persona).
insert into public.membri (email, nome) values
  ('la-tua-email@gmail.com', 'Il tuo nome')
on conflict (email) do nothing;

-- Per togliere l'accesso a qualcuno in futuro:
--   delete from public.membri where email = 'email@da-togliere.it';
