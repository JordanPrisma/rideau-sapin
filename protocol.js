// Protocole BLE du rideau Hello Fairy 20x20 (modèle 25025).
// Repris de github.com/immortalserg/hello-fairy-universal (MIT) et vérifié
// à la main sur le firmware 4.8.0 le 30/11/2026.

export const SERVICE = "49535343-fe7d-4ae5-8fa9-9fafd205e455";
export const WRITE = "49535343-8841-43f4-a8d4-ecbe34729bb3";
export const NOTIFY = "49535343-1e4d-4bd9-ba61-23c647249616";

export const W = 20, H = 20;
// Couleurs de la palette du contrôleur : 0..179 = teinte (degrés / 2), 254 = éteint, 255 = blanc.
export const OFF = 254, WHITE = 255;

export function packet(cmd, data = []) {
  const raw = [0xaa, cmd, data.length, ...data];
  raw.push(raw.reduce((a, b) => a + b, 0) & 0xff);
  return new Uint8Array(raw);
}

const u16 = (v) => [(v >> 8) & 0xff, v & 0xff];

export const identity = () => packet(0x00);
export const power = (on) => packet(0x02, [on ? 1 : 0]);
// Couleur unie : teinte 0..359, saturation 0..1000 (0 = blanc), luminosité 0..100.
export const hsv = (hue, sat, bri) => packet(0x03, [1, ...u16(hue), ...u16(sat), ...u16(bri * 10)]);
// Effet intégré 1..58.
export const preset = (n, bri) => packet(0x03, [2, n, ...u16(bri * 10)]);
// Vitesse des effets 0..100.
export const speed = (v) => packet(0x0c, [v]);

export const hueToIdx = (deg) => Math.round((((deg % 360) + 360) % 360) / 2) % 180;

// grid[y][x] : y = 0 en haut, x = 0 = premier fil (à droite vu de face).
// Renvoie la suite de paquets ; les paquets 0xD0 attendent l'accusé AA D0 00 7A.
export function imageFrames(grid, bri = 100) {
  bri = Math.max(15, Math.min(100, Math.round(bri)));
  const settings = (action) => packet(0xd0, [0, bri, 100, action]);
  const entries = [];
  for (let a = 0; a < W * H; a++) {
    const x = Math.floor(a / H), y = a % H;
    entries.push([...u16(a), grid[y][x]]);
  }
  const data = [];
  for (let i = 0; i < entries.length; i += 79) {
    data.push(packet(0xda, [1, ...entries.slice(i, i + 79).flat()]));
  }
  return [settings(3), settings(1), packet(0xc4), settings(0), ...data, settings(4), settings(1)];
}

export function parseIdentity(f) {
  if (f.length < 31 || f[0] !== 0xaa || f[1] !== 0x00) return null;
  const p = f.slice(3);
  const txt = (b) => String.fromCharCode(...b.filter((c) => c)).trim();
  return { firmware: txt(p.slice(0, 5)), model: txt(p.slice(5, 20)), leds: (p[20] << 8) | p[21], cols: p[22], rows: p[24] };
}

export const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("").toUpperCase();

// Animation nommée du catalogue intégré (commande 0xD8). Le rideau renvoie la même trame en accusé.
// direction : 0 fixe, 1 monte, 2 descend, 3 gauche, 4 droite, 5 clignote (images fixes uniquement).
export const catalog = (group, effect, spd, dir, bri) =>
  packet(0xd8, [group, effect, spd, dir, Math.max(15, Math.min(100, Math.round(bri)))]);
