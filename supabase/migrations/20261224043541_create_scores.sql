-- SPEC 06 — Tabla scores y vista leaderboard.
-- Se guardan todas las partidas; el ranking muestra la mejor marca de cada jugador.

create table public.scores (
  id         bigint generated always as identity primary key,
  game_id    text not null references public.games (id) on delete cascade,
  player     text not null check (player = upper(player) and char_length(btrim(player)) between 1 and 10),
  score      integer not null check (score >= 0),
  created_at timestamptz not null default now()
);

create index scores_game_score_idx on public.scores (game_id, score desc);

-- RLS: lectura pública e inserción anónima solo en juegos con motor real.
-- Sin políticas de UPDATE ni DELETE.
alter table public.scores enable row level security;
revoke all on table public.scores from anon, authenticated;
grant select, insert on table public.scores to anon, authenticated;

create policy "Cualquiera puede leer las puntuaciones"
on public.scores for select
to anon, authenticated
using (true);

create policy "Cualquiera puede guardar en juegos con motor real"
on public.scores for insert
to anon, authenticated
with check (exists (select 1 from public.games g where g.id = game_id and g.playable));

-- Una fila por (juego, jugador) con su mejor marca; empate: gana la más antigua.
-- security_invoker: la vista respeta la RLS de scores.
create view public.leaderboard with (security_invoker = true) as
  select game_id, player, score, achieved_at,
         row_number() over (partition by game_id order by score desc, achieved_at) as rank
  from (select distinct on (game_id, player) game_id, player, score, created_at as achieved_at
        from public.scores
        order by game_id, player, score desc, created_at) best;

revoke all on table public.leaderboard from anon, authenticated;
grant select on table public.leaderboard to anon, authenticated;
