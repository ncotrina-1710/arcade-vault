// Estilos visuales de BLOQUES: piezas y pozo. Constantes sin estado; el
// estilo activo lo guarda el motor y lo elige GamePlayer.

export type Skin = {
  bg: string; // fondo fuera del pozo
  well: string; // fondo del pozo y de la caja SIGUIENTE
  grid: string | null; // null = sin rejilla
  border: string;
  label: string; // etiqueta SIGUIENTE
  colors: (string | null)[]; // null + 7 piezas (I, O, T, S, Z, J, L)
  block: "flat" | "bevel"; // flat = franja de brillo de 4 px; bevel = bisel pixelado
  glow: boolean; // shadowBlur con el color de la pieza
  ghostAlpha: number;
};

export type SkinId = "retro" | "neon" | "pastel" | "pixel";

export const SKINS: Record<SkinId, Skin> = {
  // Paleta del original: el estilo por defecto.
  retro: {
    bg: "#000",
    well: "#1a1a25",
    grid: "#22222e",
    border: "#2a2a3a",
    label: "#555570",
    colors: [
      null,
      "#4dd0e1",
      "#ffd54f",
      "#ba68c8",
      "#81c784",
      "#e57373",
      "#90caf9",
      "#ffb74d",
    ],
    block: "flat",
    glow: false,
    ghostAlpha: 0.2,
  },
  neon: {
    bg: "#000",
    well: "#0a0a18",
    grid: "#16162a",
    border: "#00f5ff",
    label: "#5a8a9a",
    colors: [
      null,
      "#00f5ff",
      "#f5ff00",
      "#aa00ff",
      "#00ff88",
      "#ff006e",
      "#3d7bff",
      "#ff7700",
    ],
    block: "flat",
    glow: true,
    ghostAlpha: 0.25,
  },
  pastel: {
    bg: "#000",
    well: "#f3eef7",
    grid: "#e2dbea",
    border: "#cfc4dc",
    label: "#8a7fa0",
    colors: [
      null,
      "#9ddfe8",
      "#fbe7a1",
      "#d4b5f0",
      "#b5e3bd",
      "#f4b3bd",
      "#b5c9f4",
      "#f9cda3",
    ],
    block: "flat",
    glow: false,
    ghostAlpha: 0.35,
  },
  pixel: {
    bg: "#000",
    well: "#101018",
    grid: null,
    border: "#3a3a50",
    label: "#6a6a88",
    colors: [
      null,
      "#3cbcfc",
      "#fcd800",
      "#9878f8",
      "#58d854",
      "#f83800",
      "#0078f8",
      "#fc7460",
    ],
    block: "bevel",
    glow: false,
    ghostAlpha: 0.3,
  },
};

export function isSkinId(id: string): id is SkinId {
  return Object.prototype.hasOwnProperty.call(SKINS, id);
}
