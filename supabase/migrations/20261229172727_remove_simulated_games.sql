-- SPEC 10 — Se borran los 4 juegos simulados (sin motor ni puntuaciones).
-- scores tiene on delete cascade, pero ninguno de estos juegos tiene filas.
delete from public.games
where id in ('gloton', 'invasores', 'ranaria', 'duelo-pixel')
  and playable = false;
