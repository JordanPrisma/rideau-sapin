// Motifs 20x20 pensés pour un sapin : chaque fil descend de la cime,
// chaque ligne de la grille devient un anneau à une hauteur donnée.
import { W, H, OFF, WHITE, hueToIdx } from "./protocol.js?v=4";

// Une couleur = une teinte en degrés (0..359) ou "white".
export const COLORS = [
  { name: "Blanc", c: "white" },
  { name: "Rouge", c: 0 },
  { name: "Orange", c: 25 },
  { name: "Or", c: 45 },
  { name: "Vert", c: 120 },
  { name: "Turquoise", c: 175 },
  { name: "Bleu", c: 230 },
  { name: "Violet", c: 275 },
  { name: "Magenta", c: 315 },
];

const idx = (c) => (c === "white" ? WHITE : c === "off" ? OFF : hueToIdx(c));

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const grid = (f) => Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => f(x, y)));
// Hauteur depuis le bas : 0 au pied du sapin, 1 à la cime.
const up = (y) => (H - 1 - y) / (H - 1);

export const solid = (c) => grid(() => idx(c));

// Dégradé du bas vers le haut. Entre deux teintes : passage par les teintes
// intermédiaires (le plus court chemin). Avec du blanc : les LED blanches
// se raréfient progressivement, ce qui donne un fondu vu de loin.
export function gradient(stops, seed = 1) {
  const r = rng(seed);
  const n = stops.length - 1;
  return grid((x, y) => {
    const t = up(y) * n;
    const i = Math.min(n - 1, Math.floor(t));
    const k = t - i;
    const a = stops[i], b = stops[i + 1];
    if (a === "white" || b === "white") return idx(r() < k ? b : a);
    const d = ((((b - a) % 360) + 540) % 360) - 180;
    return hueToIdx(a + d * k);
  });
}

// Fond uni avec quelques LED d'autres couleurs, réparties au hasard.
export function sprinkle(base, accents, density, seed = 1) {
  const r = rng(seed);
  return grid(() => (r() < density ? idx(accents[Math.floor(r() * accents.length)]) : idx(base)));
}

// Bandes en diagonale : sur le cône, elles deviennent une spirale.
export function spiral(colors, width = 3, slope = 1) {
  return grid((x, y) => idx(colors[Math.floor((((x * slope + y) % (W)) + W) % W / width) % colors.length]));
}

// Anneaux horizontaux, du bas vers le haut.
export function rings(colors, height = 2) {
  return grid((x, y) => idx(colors[Math.floor((H - 1 - y) / height) % colors.length]));
}

export const AMBIANCES = [
  { name: "Rouge et or", make: (s) => sprinkle(0, [45], 0.15, s) },
  { name: "Sapin classique", make: (s) => sprinkle(120, [0, 45, 230, "white"], 0.22, s) },
  { name: "Blanc vers rouge", make: (s) => gradient(["white", 0], s) },
  { name: "Givre", make: (s) => sprinkle("white", [200, 230], 0.18, s) },
  { name: "Braise", make: (s) => gradient([45, 25, 0], s) },
  { name: "Sucre d'orge", make: () => spiral(["white", 0], 3) },
  { name: "Guirlande dorée", make: () => spiral([120, 120, 120, 45], 2) },
  { name: "Anneaux rouge et blanc", make: () => rings([0, "white"], 3) },
  { name: "Nuit étoilée", make: (s) => sprinkle(230, ["white", 45], 0.12, s) },
];
