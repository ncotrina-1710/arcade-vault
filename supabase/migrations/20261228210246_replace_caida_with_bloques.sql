-- CAÍDA pasa a ser BLOQUES, juego real. La fila conserva cat, color, best, plays y sort_order.
-- Requisito: no hay filas en scores con game_id = 'caida' (la FK no actualiza en cascada).
update public.games set
  id       = 'bloques',
  title    = 'BLOQUES',
  short    = 'Encaja siete piezas y limpia líneas antes de que se llene el pozo.',
  long     = 'Siete piezas clásicas caen en un pozo de 10×20. Muévelas, rótalas y suéltalas de golpe para completar líneas. Cada 10 líneas sube el nivel y la caída se acelera. Si una pieza nueva no cabe, se acabó.',
  cover    = 'cover-bloques',
  playable = true
where id = 'caida';
