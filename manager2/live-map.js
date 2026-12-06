/* ---------- Carte du centre de match : tout vient du moteur (positions, vie, tirs) ---------- */
const GS_PER_SEC = 1;   // secondes de jeu par seconde réelle à vitesse x1
const STEP = .25;       // pas de simulation en direct
function seedRand(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; }
const THEMES = {
  urbain: { ground: "#1a2125", road: "#262f35", mark: "#c9b458", roof: ["#34424b", "#2c3840"], rim: "#4b5d68", patch: "#2a3a2c", prop: "#6b5536" },
  hacienda: { ground: "#2a2218", road: "#3a2f21", mark: "#d8c79a", roof: ["#6a3a2a", "#57301f"], rim: "#8a5038", patch: "#3b4626", prop: "#6b5233" },
  japon: { ground: "#1c2320", road: "#2a312c", mark: "#d6d0c0", roof: ["#3a2724", "#2f201d"], rim: "#8c3a34", patch: "#2b3d2a", prop: "#5a4630" },
  industriel: { ground: "#1b1f22", road: "#292f33", mark: "#e0a23a", roof: ["#3e4448", "#353a3e"], rim: "#596066", patch: "#2b2f25", prop: "#7a5a2a" },
  rural: { ground: "#1f241a", road: "#33301f", mark: "#cfc59a", roof: ["#4a3a2a", "#3c2f22"], rim: "#6e5640", patch: "#33462a", prop: "#6a5234" },
  desert: { ground: "#28241c", road: "#383124", mark: "#e3d5a8", roof: ["#4f4a40", "#454036"], rim: "#6f685a", patch: "#3b3a26", prop: "#6e5636" },
};
const MAP_THEME = { Lithium: "industriel", Lotus: "japon", Munition: "urbain", "Reactor U92": "industriel", Rooftops: "urbain", Sentry: "desert", Coal: "rural", Silkworm: "hacienda" };
function shade(hex, f) { const n = parseInt(hex.slice(1), 16); const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * f)))); return `rgb(${c[0]},${c[1]},${c[2]})`; }
function renderBg(L, W, H, dpr) {
  const cv = document.createElement("canvas"); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sx = W / 100, sy = H / 60, lay = L.layout, th = THEMES[MAP_THEME[L.sim.map] || "urbain"];
  const r = seedRand(L.sim.map + "#tex");
  g.fillStyle = th.ground; g.fillRect(0, 0, W, H);
  for (let x = 0; x < 100; x += 5) for (let y = 0; y < 60; y += 5) { g.fillStyle = r() < .5 ? "rgba(255,255,255,.018)" : "rgba(0,0,0,.05)"; g.fillRect(x * sx + .5, y * sy + .5, 5 * sx - 1, 5 * sy - 1); }
  for (let i = 0; i < 9; i++) { const x = r() * 100, y = r() * 60, rad = (5 + r() * 9) * sx; const gr = g.createRadialGradient(x * sx, y * sy, 0, x * sx, y * sy, rad); gr.addColorStop(0, th.patch + "cc"); gr.addColorStop(1, th.patch + "00"); g.fillStyle = gr; g.fillRect(x * sx - rad, y * sy - rad, rad * 2, rad * 2); }
  for (let i = 0; i < 2200; i++) { g.fillStyle = r() < .5 ? `rgba(255,255,255,${.015 + r() * .03})` : `rgba(0,0,0,${.04 + r() * .06})`; const s = .6 + r() * 1.4; g.fillRect(r() * W, r() * H, s, s); }
  // Voies : trois bandes de circulation
  for (const y of [8, 30, 52]) { g.fillStyle = "rgba(255,255,255,.025)"; g.fillRect(10 * sx, (y - 5) * sy, 80 * sx, 10 * sy); }
  g.strokeStyle = th.road; g.lineWidth = 5 * sy; g.lineCap = "round"; g.lineJoin = "round";
  g.beginPath(); lay.lane.forEach((p, i) => i ? g.lineTo(p.x * sx, p.y * sy) : g.moveTo(p.x * sx, p.y * sy)); g.stroke();
  g.strokeStyle = th.mark + "55"; g.lineWidth = 1.2; g.setLineDash([8, 9]);
  g.beginPath(); lay.lane.forEach((p, i) => i ? g.lineTo(p.x * sx, p.y * sy) : g.moveTo(p.x * sx, p.y * sy)); g.stroke(); g.setLineDash([]);
  // Zones de spawn teintées
  const [ca, cb] = L.colors;
  for (const [x0, c] of [[0, ca], [90, cb]]) { const gr = g.createLinearGradient(x0 ? W : 0, 0, x0 ? 90 * sx : 10 * sx, 0); gr.addColorStop(0, c + "34"); gr.addColorStop(1, c + "00"); g.fillStyle = gr; g.fillRect(x0 * sx, 0, 10 * sx, H); }
  // Ombres puis bâtiments et caisses
  g.fillStyle = "rgba(0,0,0,.42)";
  for (const b of lay.blocks) g.fillRect((b.x + .8) * sx, (b.y + 1) * sy, b.w * sx, b.h * sy);
  lay.blocks.forEach((b, i) => {
    const x = b.x * sx, y = b.y * sy, w = b.w * sx, h = b.h * sy;
    if (b.kind === "box") {
      g.fillStyle = th.prop; g.fillRect(x, y, w, h); g.strokeStyle = "rgba(0,0,0,.5)"; g.lineWidth = 1; g.strokeRect(x + .5, y + .5, w - 1, h - 1);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + h); g.moveTo(x + w, y); g.lineTo(x, y + h); g.stroke(); return;
    }
    const base = th.roof[i % 2];
    const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, shade(base, 1.18)); gr.addColorStop(1, shade(base, .85));
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.strokeStyle = th.rim; g.lineWidth = 1.5; g.strokeRect(x + .75, y + .75, w - 1.5, h - 1.5);
    g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 1; g.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
    const kind = Math.floor(r() * 3);
    g.save(); g.beginPath(); g.rect(x + 2, y + 2, w - 4, h - 4); g.clip();
    if (kind === 0) { g.strokeStyle = "rgba(255,255,255,.06)"; for (let k = x; k < x + w; k += Math.max(3, sx * .8)) { g.beginPath(); g.moveTo(k, y); g.lineTo(k, y + h); g.stroke(); } }
    else if (kind === 1) { for (let k = 0; k < 2 + r() * 2; k++) { const ux = x + 4 + r() * Math.max(1, w - 14), uy = y + 4 + r() * Math.max(1, h - 12); g.fillStyle = "#59666d"; g.fillRect(ux, uy, sx * 2, sy * 1.6); } }
    else { g.fillStyle = "rgba(160,200,220,.10)"; for (let k = x + 5; k < x + w - 6; k += sx * 2.6) for (let m = y + 5; m < y + h - 6; m += sy * 2.6) g.fillRect(k, m, sx * 1.4, sy * 1.4); }
    g.restore();
  });
  const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .7);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.42)"); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  return cv;
}
function gunGlyph(g, x, y, s, color, kind) {
  g.fillStyle = color;
  if (kind === "GRE") { g.beginPath(); g.arc(x + s * .5, y, s * .42, 0, 7); g.fill(); g.fillRect(x + s * .35, y - s * .7, s * .3, s * .3); return; }
  const long = kind === "AR" ? 1.7 : 1.25;
  g.fillRect(x, y - s * .25, s * long, s * .32);
  g.fillRect(x + s * .25, y + s * .02, s * .28, s * .45);
  g.fillRect(x + s * .75, y + s * .02, s * .22, kind === "AR" ? s * .42 : s * .3);
  g.fillRect(x - s * .45, y - s * .2, s * .45, s * .26);
}
function pumpEvents() {
  const L = ui.live, sim = L.sim;
  while (L.evIdx < sim.events.length) {
    const e = sim.events[L.evIdx++];
    if (e.type === "kill") {
      const k = findP(sim, e.killer), v = findP(sim, e.victim);
      L.kfeed.unshift({ k: k ? k.name : "?", ks: k ? k.side : 0, v: v ? v.name : "?", vs: v ? v.side : 1, life: 6, multi: 0, wpn: e.wpn });
      if (L.kfeed.length > 6) L.kfeed.length = 6;
      L.deaths.push({ x: e.x, y: e.y, side: v ? v.side : 0, life: sim.mode === "SND" ? 99 : 4 });
    }
    if (e.type === "util") L.booms.push({ x: e.x, y: e.y, t: 0 });
    if (e.type === "kill2" || e.type === "big") { const top = L.kfeed[0]; if (top) top.multi = e.type === "big" ? 3 : 2; }
    if (e.type === "round") L.deaths = [];
    if (e.type !== "kill" || L.feed.length < 3 || Math.random() < .5) L.feed.unshift(e);
    if (L.feed.length > 12) L.feed.length = 12;
  }
}
function findP(sim, id) { for (const s of sim.sides) for (const p of s.players) if (p.id === id) return p; return null; }
function tickFx(dt) {
  const L = ui.live;
  for (const k of L.kfeed) k.life -= dt; L.kfeed = L.kfeed.filter(k => k.life > 0);
  for (const d of L.deaths) d.life -= dt; L.deaths = L.deaths.filter(d => d.life > 0);
  for (const b of L.booms) b.t += dt; L.booms = L.booms.filter(b => b.t < .7);
}
function draw() {
  const L = ui.live, cv = $("#arena"); if (!cv || !L) return;
  const W = cv.clientWidth, H = cv.clientHeight, dpr = window.devicePixelRatio || 1;
  if (!W || !H) return;
  if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const key = `${W}x${H}x${dpr}|${L.sim.map}|${L.ser.maps.length}`;
  if (!L.bg || L.bgKey !== key) { L.bg = renderBg(L, W, H, dpr); L.bgKey = key; }
  const g = cv.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(L.bg, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sx = W / 100, sy = H / 60, lay = L.layout, sim = L.sim, small = W < 560;
  const [ca, cb] = L.colors, col = i => i === 0 ? ca : cb;
  const fr = Math.max(0, Math.min(1, L.acc / STEP)); // interpolation entre deux pas
  const now = performance.now();
  g.font = `700 ${Math.max(11, W / 45)}px "Barlow Condensed", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  if (sim.mode === "HP") {
    lay.hills.forEach((h, i) => { if (i === sim.hill) return; g.strokeStyle = "rgba(234,240,241,.13)"; g.setLineDash([3, 4]); g.lineWidth = 1; g.beginPath(); g.arc(h.x * sx, h.y * sy, 6 * sx, 0, 7); g.stroke(); g.setLineDash([]); g.fillStyle = "rgba(234,240,241,.25)"; g.fillText(`P${i + 1}`, h.x * sx, h.y * sy); });
    const h = lay.hills[sim.hill];
    const hc = sim.contested ? "#ffffff" : sim.holder >= 0 ? col(sim.holder) : "#eaf0f1";
    const pulse = sim.contested ? .5 + .5 * Math.sin(now / 120) : 0;
    g.fillStyle = hc + (sim.contested ? "22" : "30"); g.beginPath(); g.arc(h.x * sx, h.y * sy, 6 * sx, 0, 7); g.fill();
    g.strokeStyle = hc; g.lineWidth = 2.5 + pulse * 2; g.beginPath(); g.arc(h.x * sx, h.y * sy, 6 * sx, 0, 7); g.stroke();
    g.strokeStyle = "rgba(234,240,241,.8)"; g.lineWidth = 3; g.beginPath(); g.arc(h.x * sx, h.y * sy, 6 * sx + 4, -Math.PI / 2, -Math.PI / 2 + (sim.hillT / 60) * Math.PI * 2); g.stroke();
    g.fillStyle = "#eaf0f1"; g.fillText(`P${sim.hill + 1}`, h.x * sx, (h.y - 8.5) * sy);
    if (sim.contested) { g.fillStyle = "#ffffff"; g.font = `700 ${small ? 9 : 11}px Barlow, sans-serif`; g.fillText("CONTESTÉE", h.x * sx, (h.y + 8.5) * sy); }
    if (sim.hillT >= 50) { const n = lay.hills[(sim.hill + 1) % 5]; g.fillStyle = "rgba(234,240,241,.7)"; g.font = `700 ${small ? 9 : 11}px Barlow, sans-serif`; g.fillText(`P${(sim.hill + 1) % 5 + 1} dans ${Math.ceil(60 - sim.hillT)}s`, n.x * sx, (n.y + 8) * sy); }
  } else if (sim.mode === "SND") {
    for (const k of ["A", "B"]) {
      const s = lay.sites[k]; const act = sim.planted && sim.site === k;
      g.fillStyle = act ? "rgba(255,116,104,.16)" : "rgba(234,240,241,.05)"; g.fillRect((s.x - 4.5) * sx, (s.y - 4.5) * sy, 9 * sx, 9 * sy);
      g.strokeStyle = act ? "#ff7468" : "#aebcc1"; g.lineWidth = act ? 2.5 : 1.5; g.strokeRect((s.x - 4.5) * sx, (s.y - 4.5) * sy, 9 * sx, 9 * sy);
      g.fillStyle = act ? "#ff7468" : "#aebcc1"; g.fillText(k, (s.x + 7) * sx, s.y * sy);
    }
    g.fillStyle = col(sim.att) + "cc"; g.font = `700 ${small ? 9 : 11}px Barlow, sans-serif`; g.textAlign = "left"; g.fillText(`${sim.sides[sim.att].tag} ATTAQUE →`, 2 * sx, 3 * sy); g.textAlign = "center";
    if (sim.planter && !sim.planted && sim.plantProg > 0) { const s = lay.sites[sim.site]; ring(g, s.x * sx, s.y * sy, 9, sim.plantProg / 5, col(sim.att)); }
    if (sim.planted) {
      const b = sim.bomb, left = Math.max(0, 45 - (sim.rt - sim.plantT)); const pulse = .5 + .5 * Math.sin(now / (left < 10 ? 70 : 160));
      g.fillStyle = `rgba(255,116,104,${.5 + pulse * .5})`; g.beginPath(); g.arc(b.x * sx, b.y * sy, 4 + pulse * 2, 0, 7); g.fill();
      g.fillStyle = "#ff7468"; g.font = `700 ${small ? 11 : 13}px "Barlow Condensed", sans-serif`; g.fillText(`${Math.ceil(left)}s`, b.x * sx, (b.y + 7) * sy);
      if (sim.defProg > 0) ring(g, b.x * sx, b.y * sy, 11, sim.defProg / 7.5, col(1 - sim.att));
    }
  } else {
    lay.stations.forEach((st, i) => { const c = col(1 - i); g.fillStyle = c + "33"; g.fillRect((st.x - 3) * sx, (st.y - 6) * sy, 6 * sx, 12 * sy); g.strokeStyle = c; g.lineWidth = 2; g.strokeRect((st.x - 3) * sx, (st.y - 6) * sy, 6 * sx, 12 * sy); });
    const sp = sim.spike, hc = sim.contested ? "#ffffff" : sim.holder >= 0 ? col(sim.holder) : "#f2c14e";
    g.strokeStyle = hc + "88"; g.lineWidth = 1.5; g.setLineDash([3, 3]); g.beginPath(); g.arc(sp.x * sx, sp.y * sy, 6 * sx, 0, 7); g.stroke(); g.setLineDash([]);
    g.fillStyle = hc; g.strokeStyle = "#0a1114"; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(sp.x * sx, sp.y * sy - 8); g.lineTo(sp.x * sx + 8, sp.y * sy); g.lineTo(sp.x * sx, sp.y * sy + 8); g.lineTo(sp.x * sx - 8, sp.y * sy); g.closePath(); g.fill(); g.stroke();
    if (sim.contested) { g.fillStyle = "#ffffff"; g.font = `700 ${small ? 9 : 11}px Barlow, sans-serif`; g.fillText("CONTESTÉ", sp.x * sx, (sp.y - 8.5) * sy); }
  }
  // Morts : croix là où le joueur est tombé
  for (const d of L.deaths) { const r0 = Math.max(3, W / 160); g.globalAlpha = Math.min(.8, d.life); g.strokeStyle = col(d.side); g.lineWidth = 2; g.beginPath(); g.moveTo(d.x * sx - r0, d.y * sy - r0); g.lineTo(d.x * sx + r0, d.y * sy + r0); g.moveTo(d.x * sx + r0, d.y * sy - r0); g.lineTo(d.x * sx - r0, d.y * sy + r0); g.stroke(); g.globalAlpha = 1; }
  // Grenades
  for (const b of L.booms) { const k = b.t / .7; g.fillStyle = `rgba(255,190,90,${.55 * (1 - k)})`; g.beginPath(); g.arc(b.x * sx, b.y * sy, (2 + k * 5) * sx, 0, 7); g.fill(); }
  // Tirs : traçante du tireur vers sa cible
  const pos = p => ({ x: (p.px + (p.x - p.px) * fr) * sx, y: (p.py + (p.y - p.py) * fr) * sy });
  g.lineCap = "round";
  if (SET.tracers) for (const s of sim.sides) for (const p of s.players) {
    if (!p.alive || !p.fire || !p.tgt || !p.tgt.alive) continue;
    const a = pos(p), b = pos(p.tgt);
    if (Math.random() < .35) continue;
    const jx = (Math.random() - .5) * 6, jy = (Math.random() - .5) * 6;
    g.strokeStyle = col(p.side); g.globalAlpha = .55; g.lineWidth = 2.2; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x + jx, b.y + jy); g.stroke();
    g.strokeStyle = "#fff6d0"; g.globalAlpha = .9; g.lineWidth = 1; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x + jx, b.y + jy); g.stroke();
    g.globalAlpha = 1; g.fillStyle = "#ffe08a"; g.beginPath(); g.arc(a.x + Math.cos(p.face) * 7, a.y + Math.sin(p.face) * 7, 2.6, 0, 7); g.fill();
  }
  g.lineCap = "butt";
  // Joueurs
  const r0 = Math.max(4, W / 115);
  const labels = [];
  for (const s of sim.sides) for (const p of s.players) {
    if (!p.alive) continue;
    const { x, y } = pos(p), ang = p.face || 0;
    g.fillStyle = col(p.side) + "1c"; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r0 * 5, ang - .42, ang + .42); g.closePath(); g.fill();
    g.strokeStyle = "#e9eef0"; g.lineWidth = 2; g.beginPath(); g.moveTo(x + Math.cos(ang) * r0 * .6, y + Math.sin(ang) * r0 * .6); g.lineTo(x + Math.cos(ang) * r0 * (p.wpn === "AR" ? 2.1 : 1.7), y + Math.sin(ang) * r0 * (p.wpn === "AR" ? 2.1 : 1.7)); g.stroke();
    g.fillStyle = "rgba(0,0,0,.4)"; g.beginPath(); g.arc(x + 1, y + 1.5, r0, 0, 7); g.fill();
    g.fillStyle = sim.t - p.lastHit < .3 ? "#ffffff" : col(p.side); g.beginPath(); g.arc(x, y, r0, 0, 7); g.fill();
    g.strokeStyle = p.side === L.side ? "#eaf0f1" : "#0a1114"; g.lineWidth = 1.5; g.stroke();
    if (p.defusing || (sim.mode === "SND" && sim.planter === p.id && !sim.planted)) { g.strokeStyle = "#f2c14e"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r0 + 3, 0, 7); g.stroke(); }
    if (sim.focus === p) { const pu = sim.moment ? .5 + .5 * Math.sin(performance.now() / 160) : 0; g.strokeStyle = "#ffd54a"; g.lineWidth = 2.5 + pu * 1.5; g.beginPath(); g.arc(x, y, r0 + 5 + pu * 3, 0, 7); g.stroke(); }
    labels.push({ p, x, y });
  }
  // Noms et barres de vie
  g.font = `600 ${small ? 9.5 : 11}px Barlow, "Segoe UI", sans-serif`; g.textBaseline = "bottom"; g.textAlign = "center";
  const placed = [];
  labels.sort((a, b) => a.y - b.y);
  if (SET.names) for (const { p, x, y } of labels) {
    const w = Math.max(g.measureText(p.name).width + 8, 30), hgt = small ? 13 : 15, tx = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, x));
    let ty = y - r0 - 5;
    for (let k = 0; k < 6; k++) { const hit = placed.find(q => Math.abs(q.x - tx) < (q.w + w) / 2 && Math.abs(q.y - ty) < hgt + 3); if (!hit) break; ty = hit.y - hgt - 3; }
    placed.push({ x: tx, y: ty, w });
    g.fillStyle = "rgba(10,17,20,.8)"; g.fillRect(tx - w / 2, ty - hgt + 1, w, hgt + 3);
    g.fillStyle = "#2b3a44"; g.fillRect(tx - w / 2, ty + 1, w, 3);
    const hpw = Math.max(0, p.hp) / 100;
    g.fillStyle = hpw > .6 ? col(p.side) : hpw > .3 ? "#f2c14e" : "#ff7468"; g.fillRect(tx - w / 2, ty + 1, w * hpw, 3);
    g.fillStyle = sim.focus === p ? "#ffd54a" : p.side === L.side ? "#eaf0f1" : "#b6c4c9"; g.fillText(p.name, tx, ty);
  }
  // Fil des kills
  const fs = small ? 9 : 12, rowH = fs + (small ? 6 : 9), maxRows = small ? 3 : 5;
  g.font = `700 ${fs}px Barlow, "Segoe UI", sans-serif`; g.textBaseline = "middle"; g.textAlign = "left";
  L.kfeed.slice(0, maxRows).forEach((k, i) => {
    const gw = fs * 2.3, wk = g.measureText(k.k).width, wv = g.measureText(k.v).width;
    const mul = k.multi ? (k.multi === 2 ? " ×2" : " ×3") : "";
    const wm = mul ? g.measureText(mul).width + 4 : 0;
    const w = wk + gw + wv + wm + 22, x = W - w - 8, y = 8 + i * (rowH + 3);
    g.globalAlpha = Math.min(1, k.life);
    g.fillStyle = "rgba(8,13,15,.84)"; g.fillRect(x, y, w, rowH);
    g.fillStyle = col(k.ks); g.fillRect(x, y, 3, rowH);
    g.fillStyle = col(k.ks); g.fillText(k.k, x + 9, y + rowH / 2 + .5);
    gunGlyph(g, x + 9 + wk + 8, y + rowH / 2, fs * .58, "#d7dee0", k.wpn);
    g.fillStyle = col(k.vs); g.fillText(k.v, x + 9 + wk + gw + 6, y + rowH / 2 + .5);
    if (mul) { g.fillStyle = "#f2c14e"; g.fillText(mul, x + 9 + wk + gw + 6 + wv + 4, y + rowH / 2 + .5); }
  });
  g.globalAlpha = 1; g.textAlign = "center";
}
function ring(g, x, y, r, f, c) {
  g.strokeStyle = "rgba(0,0,0,.5)"; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
  g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.min(1, f) * Math.PI * 2); g.stroke();
}
