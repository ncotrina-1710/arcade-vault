// Frutas pixel art originales de SERPENTINA. Cada fruta es una matriz de
// FRUIT_SIZE × FRUIT_SIZE caracteres: "." es transparente y cualquier otro
// carácter es un color de `colors`. El motor la dibuja ×2 en la casilla de 20 px.

export type Fruit = {
  name: "manzana" | "cereza" | "uva" | "limon" | "naranja" | "fresa";
  pixels: readonly string[]; // 10 filas de 10 caracteres; "." = transparente
  colors: Readonly<Record<string, string>>; // carácter → color
  glow: string; // color del glow (el dominante de la fruta)
};

export const FRUIT_SIZE = 10; // px de la matriz; se dibuja ×2 en la casilla de 20 px

const LEAF = "#3ddc6b";
const STEM = "#8a5a2b";

export const FRUITS: readonly Fruit[] = [
  {
    name: "manzana",
    pixels: [
      "....sl....",
      "....sll...",
      "..rrsrrr..",
      ".rhrrrrrr.",
      ".rhrrrrrr.",
      ".rrrrrrrr.",
      ".rrrrrrrd.",
      ".drrrrrdd.",
      "..drrrdd..",
      "...dddd...",
    ],
    colors: { s: STEM, l: LEAF, r: "#ff3b3b", h: "#ffb3b3", d: "#b3122a" },
    glow: "#ff3b3b",
  },
  {
    name: "cereza",
    pixels: [
      ".....ggll.",
      "....g.g...",
      "...g...g..",
      "..g....g..",
      ".rr....rr.",
      "rhrr..rhrr",
      "rrrr..rrrr",
      "rrrd..rrrd",
      ".dd....dd.",
      "..........",
    ],
    colors: { g: "#2fae55", l: LEAF, r: "#ff2d55", h: "#ffc2cf", d: "#a0102e" },
    glow: "#ff2d55",
  },
  {
    name: "uva",
    pixels: [
      "....gll...",
      "..hpphpp..",
      ".hpdhpdpp.",
      ".pdpppdpd.",
      "..hpphpp..",
      "..pdpdpd..",
      "...hpphp..",
      "...pdpd...",
      "....hp....",
      "....d.....",
    ],
    colors: { g: STEM, l: LEAF, p: "#b347ff", h: "#e3b8ff", d: "#6a1fb0" },
    glow: "#b347ff",
  },
  {
    name: "limon",
    pixels: [
      "......ll..",
      ".....ll...",
      "...yyyyy..",
      ".yyhhyyyy.",
      "yyhyyyyyyy",
      "yyyyyyyyyy",
      ".yyyyyyyo.",
      "..ooyyyo..",
      "....ooo...",
      "..........",
    ],
    colors: { l: LEAF, y: "#f5ff00", h: "#fdffc2", o: "#c2b800" },
    glow: "#f5ff00",
  },
  {
    name: "naranja",
    pixels: [
      "....sll...",
      "..oooooo..",
      ".ohoooooo.",
      "ohoooooooo",
      "oooooooood",
      "oooooooood",
      ".oooooood.",
      ".oooooddd.",
      "..odddd...",
      "..........",
    ],
    colors: { s: STEM, l: LEAF, o: "#ff9a1f", h: "#ffd9a8", d: "#c2600a" },
    glow: "#ff9a1f",
  },
  {
    name: "fresa",
    pixels: [
      "...gggg...",
      "..gggggg..",
      ".rrgrrgrr.",
      "rryrrryrrr",
      "rrrryrrrrr",
      ".ryrrrryr.",
      ".rrrryrrr.",
      "..ryrrrr..",
      "...rryr...",
      "....rr....",
    ],
    colors: { g: LEAF, r: "#ff006e", y: "#fff3a0" },
    glow: "#ff006e",
  },
];
