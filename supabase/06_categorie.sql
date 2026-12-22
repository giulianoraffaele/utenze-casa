-- =====================================================================
-- Categorie: distingue le utenze dalle imposte sull'immobile (es. IMU).
-- Da eseguire dopo 05_ripartizioni.sql. Si può rieseguire.
-- =====================================================================
alter table public.tipi_utenza
  add column if not exists categoria text not null default 'utenza'
  check (categoria in ('utenza', 'imposta'));

insert into public.tipi_utenza (id, nome, categoria, note)
values ('imu', 'IMU', 'imposta', 'Imposta municipale propria: acconto entro il 16 giugno, saldo entro il 16 dicembre.')
on conflict (id) do nothing;
