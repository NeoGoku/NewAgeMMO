-- Einmaliger Produktionsschnitt. Den geprüften Spielserver während des Schnitts anhalten.
-- Dieser Schnitt widerruft auch den bisherigen Client-Schreibpfad.
begin;

drop function if exists public.cloud_push_character(text, bigint, jsonb, text, text, int);
drop table if exists public.cloud_characters;
drop table if exists public.cloud_profiles;

-- Entfernt auch zugehörige Weltobjekte, falls die neue Datenbank bereits Teststände enthält.
truncate table nam_game.docs, nam_game.geo_objects, nam_game.audit_log;

-- Das Supabase-Projekt gehört ausschließlich zu NewAgeMMO.
delete from auth.sessions;
delete from auth.users;

commit;
