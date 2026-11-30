import * as P from "./protocol.js?v=4";
import { COLORS, AMBIANCES, solid, gradient } from "./patterns.js?v=4";
import { ANIMS, DIRECTIONS } from "./catalog.js?v=4";

const $ = (s) => document.querySelector(s);
const state = { device: null, write: null, busy: false, buf: [], waiters: [], bri: 100, seed: 1, lastAmb: null, grid: solid(0), note: "", view: localStorage.getItem("view") || "flat" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Bluetooth ----------
function onNotify(e) {
  const v = new Uint8Array(e.target.value.buffer);
  state.buf.push(...v);
  // Découpe en trames AA cmd len data… checksum
  for (;;) {
    while (state.buf.length && state.buf[0] !== 0xaa) state.buf.shift();
    if (state.buf.length < 4) break;
    const len = state.buf[2] + 4;
    if (state.buf.length < len) break;
    const f = state.buf.splice(0, len);
    state.waiters = state.waiters.filter((w) => !w(f));
  }
}

function waitFor(test, ms = 3000) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => { state.waiters = state.waiters.filter((w) => w !== h); reject(new Error("Pas de réponse du rideau")); }, ms);
    const h = (f) => { const r = test(f); if (r) { clearTimeout(t); resolve(r); return true; } return false; };
    state.waiters.push(h);
  });
}

async function send(bytes) {
  await state.write.writeValueWithoutResponse(bytes);
}

async function connect(pick = true) {
  if (!navigator.bluetooth) return status("Ce navigateur ne gère pas le Bluetooth. Ouvre la page dans Chrome sur Android.", true);
  try {
    if (pick || !state.device) {
      state.device = await navigator.bluetooth.requestDevice({
        filters: [{ namePrefix: "HELLO" }, { namePrefix: "Hello" }, { services: [P.SERVICE] }],
        optionalServices: [P.SERVICE],
      });
      state.device.addEventListener("gattserverdisconnected", () => { setConnected(false); status("Rideau déconnecté. Appuie sur « Reconnecter »."); });
    }
    status("Connexion…");
    const server = await state.device.gatt.connect();
    const svc = await server.getPrimaryService(P.SERVICE);
    state.write = await svc.getCharacteristic(P.WRITE);
    const notify = await svc.getCharacteristic(P.NOTIFY);
    await notify.startNotifications();
    notify.addEventListener("characteristicvaluechanged", onNotify);
    setConnected(true);
    await send(P.identity());
    const id = await waitFor((f) => P.parseIdentity(f)).catch(() => null);
    status(id ? `Connecté — modèle ${id.model}, firmware ${id.firmware}, ${id.cols}×${id.rows}` : "Connecté");
  } catch (e) {
    if (e.name !== "NotFoundError") status("Connexion impossible : " + e.message + ". Ferme l'app Hello Fairy et réessaie.", true);
    else status("Aucun rideau choisi.");
  }
}

// Exécute une action à la fois, avec retour visible.
async function run(label, fn) {
  if (!state.write) return status("Connecte d'abord le rideau.", true);
  if (state.busy) return;
  state.busy = true;
  document.body.classList.add("busy");
  status(label + "…");
  try { await fn(); status(label + " ✓"); }
  catch (e) { status(label + " : échec (" + e.message + ")", true); }
  finally { state.busy = false; document.body.classList.remove("busy"); $("#progress").style.width = "0"; }
}

async function sendImage(grid) {
  const frames = P.imageFrames(grid, state.bri);
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    if (f[1] === 0xd0 && f[6] === 4) await sleep(1200);
    const ack = f[1] === 0xd0 ? waitFor((r) => r.length === 4 && r[1] === 0xd0 && r[2] === 0) : null;
    await send(f);
    if (ack) await ack;
    $("#progress").style.width = ((i + 1) / frames.length) * 100 + "%";
    await sleep(f[1] === 0xda ? 300 : 350);
  }
}

// ---------- Aperçu ----------
function idxColor(v) {
  if (v === P.WHITE) return "#fff6e8";
  if (v === P.OFF) return "#111";
  return `hsl(${v * 2} 100% 55%)`;
}

// Dessine ce que le rideau affiche. Vue « rideau » = à plat, comme sur ta photo
// (fil 0 à droite, ligne 0 en haut). Vue « sapin » = les fils en cône.
// note : texte affiché à la place des LED quand c'est le contrôleur qui anime.
function draw(grid, note = "") {
  if (grid) state.grid = grid;
  state.note = note;
  const c = $("#preview"), g = c.getContext("2d");
  const w = c.width, h = c.height;
  g.clearRect(0, 0, w, h);
  const pos = state.view === "tree"
    ? (x, y) => {
        const bx = w / 2 + ((1 - (x + 0.5) / P.W) * 2 - 1) * (w / 2 - 14);
        const t = (y + 1) / P.H;
        return [w / 2 + (bx - w / 2) * t, 18 + (h - 32) * t];
      }
    : (x, y) => [w - 12 - x * ((w - 24) / (P.W - 1)), 12 + y * ((h - 24) / (P.H - 1))];
  const dim = note ? 0.18 : 1;
  for (let x = 0; x < P.W; x++) for (let y = 0; y < P.H; y++) {
    const [px, py] = pos(x, y);
    g.globalAlpha = dim;
    g.fillStyle = idxColor(state.grid[y][x]);
    g.shadowColor = g.fillStyle; g.shadowBlur = note ? 0 : 6;
    const r = state.view === "tree" ? 1.2 + 3 * ((y + 1) / P.H) : 4;
    g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1; g.shadowBlur = 0;
  if (note) {
    g.fillStyle = "#eef3f0"; g.font = "600 17px system-ui"; g.textAlign = "center";
    note.split("\n").forEach((l, i) => g.fillText(l, w / 2, h / 2 - 10 + i * 24));
  }
}

// ---------- Interface ----------
function chips(el, onPick, withNone = false) {
  el.innerHTML = "";
  const list = withNone ? [{ name: "—", c: null }, ...COLORS] : COLORS;
  for (const col of list) {
    const b = document.createElement("button");
    b.className = "chip";
    b.title = col.name;
    b.style.background = col.c === null ? "transparent" : col.c === "white" ? "#fff6e8" : `hsl(${col.c} 100% 50%)`;
    if (col.c === null) b.textContent = "—";
    b.onclick = () => { [...el.children].forEach((c) => c.classList.remove("on")); b.classList.add("on"); onPick(col.c); };
    el.appendChild(b);
  }
}

function status(msg, err = false) {
  const s = $("#status");
  s.textContent = msg;
  s.classList.toggle("err", err);
}

function setConnected(on) {
  document.body.classList.toggle("connected", on);
  if (!on) state.write = null;
  $("#reconnect").hidden = on || !state.device;
}

// Couleur unie : commande directe, instantanée.
let solidColor = 0;
function applySolid(c) {
  solidColor = c;
  draw(solid(c));
  run("Couleur unie", async () => {
    await send(P.power(true));
    await send(c === "white" ? P.hsv(0, 0, state.bri) : P.hsv(c, 1000, state.bri));
  });
}

// Dégradé
const grad = { bottom: "white", middle: null, top: 0 };
function gradStops() { return [grad.bottom, grad.middle, grad.top].filter((c) => c !== null); }
function previewGrad() { draw(gradient(gradStops(), state.seed)); }

// Effets intégrés
let effect = 1;
let names = {};
try { names = JSON.parse(localStorage.getItem("presetNames") || "{}"); } catch {}
function showEffect() {
  $("#effNum").textContent = effect;
  $("#effName").value = names[effect] || "";
  $("#effSaved").textContent = names[effect] ? "✓ gardé : " + names[effect] : "";
}
function renderNamed() {
  const el = $("#named");
  el.innerHTML = "";
  Object.keys(names).map(Number).sort((a, b) => a - b).forEach((n) => {
    const b = document.createElement("button");
    b.className = "amb";
    b.textContent = names[n] + " (" + n + ")";
    b.onclick = () => { effect = n; $("#effSend").onclick(); };
    el.appendChild(b);
  });
  $("#namedWrap").hidden = !el.children.length;
}

// Animations nommées du catalogue
let anim = null, dir = 0;
function renderAnims(cat = 0) {
  const tabs = $("#animTabs"), list = $("#animList");
  tabs.innerHTML = ""; list.innerHTML = "";
  ANIMS.forEach((g, i) => {
    const t = document.createElement("button");
    t.textContent = g.cat; t.className = "tab" + (i === cat ? " on" : "");
    t.onclick = () => renderAnims(i);
    tabs.appendChild(t);
  });
  ANIMS[cat].items.forEach(([name, group, num, frames]) => {
    const b = document.createElement("button");
    b.className = "amb";
    b.textContent = name + (frames === 1 ? " ·" : "");
    b.onclick = () => { anim = { name, group, num, frames }; launchAnim(); };
    list.appendChild(b);
  });
}
function launchAnim() {
  if (!anim) return;
  const d = anim.frames === 1 ? dir : 0;
  const label = DIRECTIONS.find(([, v]) => v === d)[0];
  draw(null, anim.name + "\n" + (anim.frames === 1 ? "motif fixe · " + label.toLowerCase() : "animation du rideau"));
  const f = P.catalog(anim.group, anim.num, +$("#speed").value, d, state.bri);
  run(anim.name, async () => {
    await send(P.power(true));
    const ack = waitFor((r) => r.length === f.length && r.every((v, i) => v === f[i]));
    await send(f);
    await ack.catch(() => { throw new Error("pas de confirmation du rideau"); });
  });
}

function init() {
  chips($("#solidChips"), applySolid);
  chips($("#gBottom"), (c) => { grad.bottom = c; previewGrad(); });
  chips($("#gMiddle"), (c) => { grad.middle = c; previewGrad(); }, true);
  chips($("#gTop"), (c) => { grad.top = c; previewGrad(); });
  $("#gSend").onclick = () => run("Envoi du dégradé", () => sendImage(gradient(gradStops(), state.seed)));

  const amb = $("#ambiances");
  AMBIANCES.forEach((a, i) => {
    const b = document.createElement("button");
    b.className = "amb";
    b.textContent = a.name;
    b.onclick = () => {
      state.seed = state.lastAmb === i ? state.seed + 1 : 1; // re-toucher = autre tirage
      state.lastAmb = i;
      const g = a.make(state.seed);
      draw(g);
      run(a.name, () => sendImage(g));
    };
    amb.appendChild(b);
  });

  $("#connect").onclick = () => connect(true);
  $("#reconnect").onclick = () => connect(false);
  $("#on").onclick = () => run("Allumer", () => send(P.power(true)));
  $("#off").onclick = () => run("Éteindre", () => send(P.power(false)));

  const bri = $("#bri");
  bri.oninput = () => { state.bri = +bri.value; $("#briVal").textContent = bri.value + " %"; };

  // ‹ › lancent directement l'effet : on voit tout de suite ce qu'il fait.
  $("#effPrev").onclick = () => { effect = effect <= 1 ? 58 : effect - 1; $("#effSend").onclick(); };
  $("#effNext").onclick = () => { effect = effect >= 58 ? 1 : effect + 1; $("#effSend").onclick(); };
  $("#effSend").onclick = () => {
    draw(null, (names[effect] || "Effet n° " + effect) + "\nanimé par le rideau\n(pas d'aperçu possible)");
    showEffect();
    run(names[effect] || "Effet " + effect, async () => { await send(P.power(true)); await send(P.preset(effect, state.bri)); });
  };
  // Le nom s'enregistre tout seul pendant la frappe.
  $("#effName").oninput = () => {
    const v = $("#effName").value.trim();
    if (v) names[effect] = v; else delete names[effect];
    try { localStorage.setItem("presetNames", JSON.stringify(names)); } catch {}
    renderNamed();
    $("#effSaved").textContent = v ? "✓ gardé : " + v : "";
  };
  const spd = $("#speed");
  spd.onchange = () => (anim && state.note.startsWith(anim.name) ? launchAnim() : run("Vitesse", () => send(P.speed(+spd.value))));

  renderAnims();
  const dirs = $("#dirs");
  DIRECTIONS.forEach(([label, v]) => {
    const b = document.createElement("button");
    b.textContent = label; b.className = "tab" + (v === 0 ? " on" : "");
    b.onclick = () => { dir = v; [...dirs.children].forEach((c) => c.classList.remove("on")); b.classList.add("on"); if (anim && anim.frames === 1) launchAnim(); };
    dirs.appendChild(b);
  });
  renderNamed();
  showEffect();

  const views = $("#views");
  [...views.children].forEach((b) => {
    b.classList.toggle("on", b.dataset.v === state.view);
    b.onclick = () => {
      state.view = b.dataset.v;
      try { localStorage.setItem("view", state.view); } catch {}
      [...views.children].forEach((c) => c.classList.toggle("on", c === b));
      draw(null, state.note);
    };
  });

  previewGrad();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}

init();
