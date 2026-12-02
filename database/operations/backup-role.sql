-- Run once as the nam_game schema owner. Set the password separately with psql \password.
\set ON_ERROR_STOP on
begin;
create role nam_backup login noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant usage on schema nam_game to nam_backup;
grant select on all tables in schema nam_game to nam_backup;
grant select on all sequences in schema nam_game to nam_backup;

select format('create policy nam_backup_read on %I.%I for select to nam_backup using (true);',
              schemaname, tablename)
from pg_tables
where schemaname = 'nam_game' and rowsecurity
\gexec
commit;
