-- BLOQUE BUSTER pasa a ser juego real. Se conservan id, title, short, cat, cover, color, best, plays y sort_order.
update public.games set
  long     = 'Pilota una nave-paleta y rebota un núcleo de plasma para pulverizar muros de bloques cromáticos. Cinco patrones se repiten cada vez más rápido y cada bloque vale 10 puntos. Tienes tres vidas: no dejes caer el núcleo.',
  playable = true
where id = 'bloque-buster';
