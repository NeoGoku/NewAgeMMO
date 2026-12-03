-- Benutzername/Passwort-Konten auf Supabase Auth (läuft nur in Supabase-Datenbanken, nach nam_game.docs).
create table if not exists nam_game.player_accounts (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  username     text not null,
  username_key text not null unique,
  login_email  text not null,
  legacy_email text,
  created_at   timestamptz not null default now()
);
create index if not exists player_accounts_legacy_idx on nam_game.player_accounts (lower(legacy_email));
create table if not exists nam_game.recovery_codes (
  user_id    uuid not null references auth.users (id) on delete cascade,
  code_hash  text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, code_hash)
);
alter table nam_game.player_accounts enable row level security;
alter table nam_game.recovery_codes enable row level security;
revoke all on nam_game.player_accounts, nam_game.recovery_codes from public, anon, authenticated;

-- Einmalige Übernahme bestehender Konten: Benutzername aus dem Teil vor dem @, Auth-Konto (und damit Figuren) bleiben unverändert.
do $$
declare u record; base text; candidate text; n int;
begin
  if exists (select 1 from nam_game.schema_migrations where name = 'account-usernames') then return; end if;
  for u in select id, email from auth.users
           where email is not null and email_confirmed_at is not null and email not like '%@nam-account.invalid'
             and id not in (select user_id from nam_game.player_accounts)
           order by created_at, id loop
    base := left(regexp_replace(split_part(u.email, '@', 1), '[^A-Za-z0-9_.-]', '', 'g'), 16);
    if length(base) < 3 then base := rpad(base, 3, '_'); end if;
    candidate := base; n := 1;
    while exists (select 1 from nam_game.player_accounts where username_key = lower(candidate)) loop
      n := n + 1; candidate := base || n::text;
    end loop;
    insert into nam_game.player_accounts (user_id, username, username_key, login_email, legacy_email)
      values (u.id, candidate, lower(candidate), u.email, lower(u.email));
  end loop;
  insert into nam_game.schema_migrations (name) values ('account-usernames');
end $$;
