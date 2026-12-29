-- SERPENTINA pasa a ser juego real. Se conservan id, title, short, cat, cover, color, best, plays y sort_order.
update public.games set
  long     = 'Una serpiente de luz recorre una grilla de 40×30 devorando fruta pixelada. Cada bocado la alarga y vale 10 puntos por nivel; cada cinco, sube el nivel y acelera. Choca con un muro o con tu cola y se acabó.',
  playable = true
where id = 'serpentina';
