-- NewAgeMMO Cloud-Konten (Supabase Free Tier). Anwenden im SQL-Editor oder per `supabase db push`.
-- Sicherheit: Row Level Security auf allen Tabellen; Clients nutzen NUR den öffentlichen anon-Schlüssel.
-- Der service_role-Schlüssel gehört niemals in den Client, in Repository-Variablen mit VITE_-Präfix oder in Logs.

create table if not exists public.cloud_profiles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  nickname   text check (nickname is null or char_length(nickname) between 3 and 24),
  created_at timestamptz not null default now()
);
comment on table public.cloud_profiles is 'Konto-Profil; Grundlage für späteres Mehrspieler (noch nicht aktiv).';

create table if not exists public.cloud_characters (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  char_id    text        not null check (char_id ~ '^[a-z][a-z0-9]{2,40}$'),
  rev        bigint      not null default 1 check (rev >= 1),
  schema_ver int         not null default 1,
  checksum   text        not null check (checksum ~ '^[0-9a-f]{64}$'),
  payload    jsonb       not null,
  device_id  text        not null check (char_length(device_id) between 8 and 64),
  updated_at timestamptz not null default now(),
  primary key (user_id, char_id),
  constraint payload_size check (pg_column_size(payload) <= 1000000)
);
create index if not exists cloud_characters_user_idx on public.cloud_characters (user_id, updated_at desc);

alter table public.cloud_profiles   enable row level security;
alter table public.cloud_characters enable row level security;

-- Jeder sieht und ändert ausschließlich eigene Zeilen. Direkte INSERT/UPDATE sind gesperrt; Schreiben nur über die Funktionen unten.
drop policy if exists profiles_select on public.cloud_profiles;
create policy profiles_select on public.cloud_profiles for select to authenticated using (user_id = auth.uid() and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false));
drop policy if exists profiles_upsert on public.cloud_profiles;
create policy profiles_upsert on public.cloud_profiles for all to authenticated using (user_id = auth.uid() and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false)) with check (user_id = auth.uid() and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false));
drop policy if exists chars_select on public.cloud_characters;
create policy chars_select on public.cloud_characters for select to authenticated using (user_id = auth.uid() and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false));
drop policy if exists chars_delete on public.cloud_characters;
create policy chars_delete on public.cloud_characters for delete to authenticated using (user_id = auth.uid() and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false));
revoke insert, update on public.cloud_characters from anon, authenticated;
revoke all on public.cloud_profiles, public.cloud_characters from anon;

-- Speichern mit optimistischer Versionsprüfung (Konflikterkennung + Duplikatschutz).
-- p_base_rev = 0: neuer Charakter. Sonst muss p_base_rev der aktuellen Cloud-Version entsprechen.
-- Rückgabe: {"ok":true,"rev":n} | {"ok":false,"conflict":true,"rev":n} | {"ok":true,"unchanged":true,"rev":n}
create or replace function public.cloud_push_character(p_char_id text, p_base_rev bigint, p_payload jsonb, p_checksum text, p_device text, p_schema int default 1)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); cur public.cloud_characters; n int;
begin
  if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Nicht angemeldet' using errcode = '28000'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text, 0));
  select * into cur from public.cloud_characters where user_id = uid and char_id = p_char_id for update;
  if not found then
    if p_base_rev <> 0 then return jsonb_build_object('ok', false, 'conflict', true, 'rev', 0); end if;
    select count(*) into n from public.cloud_characters where user_id = uid;
    if n >= 12 then raise exception 'Cloud-Limit erreicht (12 Charaktere)' using errcode = 'P0001'; end if;
    insert into public.cloud_characters (user_id, char_id, rev, schema_ver, checksum, payload, device_id) values (uid, p_char_id, 1, p_schema, p_checksum, p_payload, p_device);
    return jsonb_build_object('ok', true, 'rev', 1);
  end if;
  if cur.checksum = p_checksum and cur.rev = p_base_rev then return jsonb_build_object('ok', true, 'unchanged', true, 'rev', cur.rev); end if;
  if cur.rev <> p_base_rev then return jsonb_build_object('ok', false, 'conflict', true, 'rev', cur.rev); end if;
  update public.cloud_characters set rev = cur.rev + 1, schema_ver = p_schema, checksum = p_checksum, payload = p_payload, device_id = p_device, updated_at = now() where user_id = uid and char_id = p_char_id;
  return jsonb_build_object('ok', true, 'rev', cur.rev + 1);
end $$;
revoke all on function public.cloud_push_character(text, bigint, jsonb, text, text, int) from public, anon;
grant execute on function public.cloud_push_character(text, bigint, jsonb, text, text, int) to authenticated;

grant select, delete on public.cloud_characters to authenticated;
grant select, insert, update, delete on public.cloud_profiles to authenticated;
