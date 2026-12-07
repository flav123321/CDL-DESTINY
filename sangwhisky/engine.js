/* Sang & Whisky : moteur (étape 1 « La rue »).
   Un monde de personnages générés, une semaine par tour, des actions racontées, une montée en grade.
   Testable avec Node : const E = require("./engine.js"). */
(function (root) {
"use strict";
const C = typeof module !== "undefined" && module.exports ? require("./content.js") : root.SW_CONTENT;

/* ---------- Outils ---------- */
const R = Math.random;
const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
const pick = a => a[Math.floor(R() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const wpick = (a, w) => { const t = a.reduce((s, x) => s + w(x), 0); let r = R() * t; for (const x of a) { r -= w(x); if (r <= 0) return x; } return a[a.length - 1]; };
let SEQ = 0;
const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
function fmtDate(iso, withDay) { const d = new Date(iso + "T12:00:00Z"); return `${d.getUTCDate() === 1 ? "1er" : d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; }
function addDays(iso, n) { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

const ROLE_LABEL = { boss: "Boss", underboss: "Bras droit", capo: "Capo", soldat: "Soldat", associe: "Associé", capitaine: "Capitaine de police", agent: "Agent de police", federal: "Agent fédéral", maire: "Maire", echevin: "Échevin", juge: "Juge", journaliste: "Journaliste", bookmaker: "Bookmaker", barman: "Barman", commercant: "Commerçant", preteur: "Prêteur sur gages", famille: "Famille", ami: "Ami d'enfance", recrue: "Recrue" };
const GROUP = { boss: "pegre", underboss: "pegre", capo: "pegre", soldat: "pegre", associe: "pegre", recrue: "pegre", capitaine: "police", agent: "police", federal: "police", maire: "ville", echevin: "ville", juge: "ville", journaliste: "presse", bookmaker: "rue", barman: "rue", commercant: "rue", preteur: "rue", famille: "proches", ami: "proches" };
// Quartiers disputés : qui y est présent.
const DIST_FACTIONS = { little: ["ita"], kerry: ["irl"], yards: ["pol"], maxwell: ["jew"], harbor: ["irl", "pol"], levee: ["ita", "jew"], loop: ["ita", "irl", "jew", "pol"], gold: ["ita", "irl"] };
const CONTESTED = { ita: ["levee", "gold"], irl: ["harbor", "gold"], pol: ["harbor", "loop"], jew: ["levee", "loop"] };

/* ---------- Personnages ---------- */
function mkName(eth, sex) { const n = C.NAMES[eth]; return { first: pick(sex === "f" ? n.f : n.m), last: pick(n.l) }; }
function mkTraits(n) { const out = []; const pool = shuffle(C.START_TRAITS); for (const t of pool) { if (out.length >= n) break; if (out.some(o => C.TRAITS[o].opp === t)) continue; out.push(t); } return out; }
function npc(S, o) {
  const id = "n" + (++SEQ);
  const sex = o.sex || "m", nm = o.first ? { first: o.first, last: o.last } : mkName(o.eth, sex);
  const lvl = o.lvl || 6;
  const p = {
    id, first: nm.first, last: nm.last, nick: o.nick || (R() < .22 && GROUP[o.role] === "pegre" ? pick(C.NICKS) : ""), sex, age: o.age || ri(20, 50), eth: o.eth,
    fid: o.fid || null, role: o.role, sup: o.sup || null, dist: o.dist, traits: o.traits || mkTraits(2),
    sk: { muscle: clamp(Math.round(lvl + (R() - .5) * 6), 1, 20), business: clamp(Math.round(lvl + (R() - .5) * 6), 1, 20), influence: clamp(Math.round(lvl + (R() - .5) * 6), 1, 20) },
    op: o.op || 0, known: !!o.known, alive: true, jail: 0, key: o.key || "", tag: o.tag || "", met: 0,
  };
  S.npcs[id] = p;
  return p;
}
const fullName = p => p.nick ? `${p.first} « ${p.nick} » ${p.last}` : `${p.first} ${p.last}`;
const shortName = p => p.nick && R() < 0 ? p.nick : `${p.first} ${p.last}`;

/* ---------- Nouvelle partie ---------- */
function newGame(opts) {
  SEQ = 0;
  const S = { v: 1, week: 0, date: "1923-01-01", npcs: {}, factions: {}, journal: [], carnet: [], flags: {}, w: null, queue: [], over: null, seenNews: {} };
  // Familles
  for (const k of ["ita", "irl", "pol", "jew"]) {
    const F = C.FACTIONS[k], home = F.home;
    const boss = npc(S, { eth: k, role: "boss", fid: k, dist: home, age: ri(48, 62), lvl: 14 });
    const f = S.factions[k] = { id: k, name: F.name(boss.last), short: F.short(boss.last), boss: boss.id, color: F.color, home };
    const ub = npc(S, { eth: k, role: "underboss", fid: k, sup: boss.id, dist: home, age: ri(38, 52), lvl: 12 });
    f.underboss = ub.id;
    const dists = [home, home].concat(CONTESTED[k]);
    for (let i = 0; i < 3; i++) {
      const capo = npc(S, { eth: k, role: "capo", fid: k, sup: ub.id, dist: dists[i], age: ri(32, 48), lvl: 10 });
      for (let j = 0; j < 2; j++) npc(S, { eth: R() < .8 || k === "ita" ? k : pick(["irl", "pol", "jew", "ita"]), role: "soldat", fid: k, sup: capo.id, dist: capo.dist, age: ri(22, 38), lvl: 8 });
      for (let j = 0; j < 2; j++) npc(S, { eth: R() < .6 ? k : pick(["irl", "pol", "jew", "ita", "ang"]), role: "associe", fid: k, sup: capo.id, dist: capo.dist, age: ri(18, 34), lvl: 6 });
    }
  }
  // Police, ville, presse
  const cap = npc(S, { eth: pick(["irl", "ang"]), role: "capitaine", dist: "loop", age: ri(45, 58), lvl: 11 });
  for (const d of Object.keys(C.DISTRICTS)) if (R() < .75) npc(S, { eth: pick(["irl", "irl", "ang", "pol"]), role: "agent", sup: cap.id, dist: d, age: ri(24, 50), lvl: 7 });
  npc(S, { eth: "ang", role: "federal", dist: "loop", age: ri(30, 42), lvl: 12, first: "Elliot", last: "Sloane", traits: ["loyal", "brave"] });
  npc(S, { eth: "ang", role: "maire", dist: "loop", age: ri(50, 64), lvl: 12 });
  for (let i = 0; i < 2; i++) npc(S, { eth: pick(["ang", "irl"]), role: "echevin", dist: pick(["levee", "harbor", "kerry", "gold"]), age: ri(40, 60), lvl: 10 });
  npc(S, { eth: "ang", role: "juge", dist: "loop", age: ri(50, 66), lvl: 12 });
  npc(S, { eth: "ang", role: "journaliste", sex: "f", dist: "loop", age: ri(25, 35), lvl: 9 });
  npc(S, { eth: pick(["irl", "jew"]), role: "journaliste", dist: "loop", age: ri(30, 50), lvl: 8 });
  // La rue : commerçants, bookmakers, barmen dans chaque quartier
  for (const d of Object.keys(C.DISTRICTS)) {
    const eth = { little: "ita", kerry: "irl", yards: "pol", maxwell: "jew" }[d] || pick(["ang", "irl", "ita", "jew", "pol"]);
    for (const role of ["bookmaker", "barman", "commercant"]) npc(S, { eth: R() < .75 ? eth : pick(["ang", "irl", "ita", "jew", "pol"]), role, dist: d, age: ri(25, 60), lvl: 5 });
    if (R() < .5) npc(S, { eth, role: "preteur", dist: d, age: ri(40, 65), lvl: 6 });
  }
  // Toi
  const o = C.ORIGINS[opts.origin] ? opts.origin : "ita";
  const sit = C.FAMILY_SIT[opts.family] || C.FAMILY_SIT.veuve;
  const nm = opts.first ? { first: opts.first, last: opts.last || mkName(o, "m").last } : mkName(o, "m");
  const traits = (opts.traits && opts.traits.length ? opts.traits : mkTraits(2)).slice(0, 3);
  const sk = { muscle: 3, business: 3, influence: 3 };
  const ch = C.CHILDHOOD[opts.childhood] || C.CHILDHOOD.bagarreur; sk[ch.k] += 3;
  S.me = { first: nm.first, last: nm.last, nick: "", age: clamp(Number(opts.age) || 16, 15, 18), eth: o, home: C.ORIGINS[o].district, dist: C.ORIGINS[o].district,
    traits, sk, xp: { muscle: 0, business: 0, influence: 0 }, money: sit.money, rep: 0, heat: 0, stress: sit.stress, health: 100,
    rank: 0, fid: null, capo: null, weeksInRank: 0, jail: 0, drink: 0, biz: [], crew: [], fam: opts.family, child: opts.childhood, start: S.date, stats: { missions: 0, great: 0, bad: 0, arrests: 0, wounds: 0, earned: 0 } };
  // Ta famille et ton ami d'enfance
  for (const [key, label, op] of sit.rel) {
    const sex = key === "mere" ? "f" : "m";
    const p = npc(S, { eth: o, role: "famille", dist: S.me.home, sex, first: mkName(o, sex).first, last: S.me.last, age: key === "frere" ? S.me.age - 3 : ri(38, 52), op, known: true, key, lvl: 4, tag: label });
    if (key === "oncle") p.role = "barman";
    if (key === "oncle") { p.tag = label; p.key = "oncle"; }
  }
  npc(S, { eth: o, role: "ami", dist: S.me.home, age: S.me.age + ri(0, 1), op: 45, known: true, key: "ami", lvl: 5 });
  for (const p of Object.values(S.npcs)) if (p.dist === S.me.home && GROUP[p.role] === "rue") p.known = true;
  const localCapo = Object.values(S.npcs).find(p => p.role === "capo" && p.fid === o && p.dist === S.me.home);
  if (localCapo) localCapo.known = true;
  carnet(S, `Je m'appelle ${nm.first} ${nm.last}. J'ai ${S.me.age} ans, je suis ${C.ORIGINS[o].long}, et je vis à ${C.DISTRICTS[S.me.home].name}. ${sit.desc} À ${C.CITY}, l'alcool est interdit depuis trois ans. Ça n'a jamais rendu personne sobre, mais ça a rendu certains très riches.`);
  newWeek(S, true);
  return S;
}

/* ---------- Aides ---------- */
const N = (S, id) => S.npcs[id];
const alive = p => p && p.alive && !p.jail;
const npcs = S => Object.values(S.npcs);
function myFaction(S) { return S.me.fid ? S.factions[S.me.fid] : null; }
function homeFid(S) { return S.me.eth; }
function rankLabel(S, r) {
  const me = S.me, rk = r == null ? me.rank : r, fid = me.fid || homeFid(S);
  if (rk === 2 && fid === "ita" && me.eth !== "ita") return "Associé de confiance";
  return rk === 0 ? "Gamin des rues" : C.FACTIONS[fid].ranks[rk];
}
function skill(S, k) {
  const me = S.me; let v = me.sk[k];
  for (const t of me.traits) v += (C.TRAITS[t].mods[k] || 0);
  if (me.stress >= 70) v -= 1; if (me.health < 50) v -= 1; if (me.drink >= 3) v -= 1;
  return Math.max(0, v);
}
function xpNeed(v) { return Math.round(12 + v * v * .5); }
function addXp(S, k, n) {
  const me = S.me; me.xp[k] += n; let up = 0;
  while (me.sk[k] < 20 && me.xp[k] >= xpNeed(me.sk[k])) { me.xp[k] -= xpNeed(me.sk[k]); me.sk[k]++; up++; }
  if (up) S.w.notes.push(`${C.BRANCHES[k].label} passe à ${me.sk[k]}.`);
  return up;
}
function addStress(S, acts) {
  let d = 0;
  for (const t of S.me.traits) for (const a of acts || []) d += (C.TRAITS[t].stress[a] || 0);
  if (d) S.me.stress = clamp(S.me.stress + d, 0, 100);
  return d;
}
function opAdd(S, p, d) { if (!p) return; p.op = clamp(Math.round(p.op + d), -100, 100); p.known = true; }
function carnet(S, text, kind) { S.carnet.unshift({ date: S.date, text, kind: kind || "" }); if (S.carnet.length > 300) S.carnet.length = 300; }
function districtName(d) { return C.DISTRICTS[d].name; }
function memberOf(S, fid, roles) { return npcs(S).filter(p => p.fid === fid && alive(p) && (!roles || roles.includes(p.role))); }
function capoOf(S) { const c = S.me.capo && N(S, S.me.capo); return c && c.alive ? c : null; }
function bossOf(S) { const f = myFaction(S); return f ? N(S, f.boss) : null; }

/* ---------- Rôles des événements ---------- */
function resolveRole(S, role) {
  const me = S.me, list = npcs(S).filter(p => p.alive);
  switch (role) {
    case "capo": return capoOf(S) || list.find(p => p.role === "capo" && p.fid === homeFid(S) && p.dist === me.home) || list.find(p => p.role === "capo" && p.fid === homeFid(S));
    case "boss": { const f = myFaction(S) || S.factions[homeFid(S)]; return N(S, f.boss); }
    case "family": return list.find(p => p.key === "mere") || list.find(p => p.role === "famille" || p.key === "oncle");
    case "sibling": return list.find(p => p.key === "frere");
    case "friend": { const fr = list.filter(p => p.known && p.op >= 25 && GROUP[p.role] !== "proches" && p.role !== "boss" && !p.jail); return fr.length ? pick(fr) : list.find(p => p.key === "ami"); }
    case "civil": return pick(list.filter(p => GROUP[p.role] === "rue" && p.dist === me.dist && p.key !== "oncle")) || pick(list.filter(p => GROUP[p.role] === "rue"));
    case "rival": { const mine = me.fid || homeFid(S); return pick(list.filter(p => p.fid && p.fid !== mine && ["soldat", "capo", "associe"].includes(p.role) && !p.jail)); }
    case "cop": return pick(list.filter(p => p.role === "agent"));
    case "journalist": return pick(list.filter(p => p.role === "journaliste"));
    case "politician": return pick(list.filter(p => p.role === "echevin"));
  }
  return null;
}
function ctxFor(S, roles) {
  const ctx = { q: districtName(S.me.dist) };
  for (const r of roles || []) { const p = resolveRole(S, r); if (!p) return null; ctx[r] = p; }
  const capo = ctx.capo || resolveRole(S, "capo");
  if (capo) { ctx.capo = ctx.capo || capo; ctx.cf = S.factions[capo.fid].name; }
  if (ctx.rival) ctx.rf = S.factions[ctx.rival.fid].name;
  else { const rf = pick(Object.keys(S.factions).filter(k => k !== (S.me.fid || homeFid(S)))); ctx.rf = S.factions[rf].name; }
  if (S.flags.deadName) ctx.dead = S.flags.deadName;
  return ctx;
}
// « de le clan » devient « du clan », et une phrase qui commence par un nom prend une majuscule.
function deName(n) { return /^le /.test(n) ? "du " + n.slice(3) : /^les /.test(n) ? "des " + n.slice(4) : "de " + n; }
function cap1(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
function fill(str, ctx) {
  let out = "", last = 0; const src = String(str || ""), re = /\{(\w+)\}/g; let m;
  while ((m = re.exec(src))) {
    const v = ctx[m[1]];
    let val = v == null ? m[0] : typeof v === "object" ? (v.key && GROUP[v.role] === "proches" || v.key === "oncle" ? (v.tag || v.first) : fullName(v)) : String(v);
    let before = src.slice(last, m.index);
    const prev = (out + before);
    if (/(^|\s)de $/.test(prev) && /^(le|les) /.test(val)) { before = before.replace(/de $/, ""); if (!before && /de $/.test(out)) out = out.replace(/de $/, ""); val = deName(val); }
    else if (/(^|\s)à $/.test(prev) && /^le /.test(val)) { before = before.replace(/à $/, ""); val = "au " + val.slice(3); }
    if (/(^|[.!?»:]\s+|[«"]\s?)$/.test(prev)) val = cap1(val);
    out += before + val; last = m.index + m[0].length;
  }
  return out + src.slice(last);
}

/* ---------- La semaine ---------- */
function apFor(S) { return S.me.jail ? 1 : S.me.rank >= 3 ? 3 : 2; }
function newWeek(S, first) {
  if (!first) { S.week++; S.date = addDays(S.date, 7); }
  if (!first && S.date.slice(5, 10) <= "01-07") { S.me.age++; for (const p of npcs(S)) p.age++; carnet(S, `Nouvel an ${S.date.slice(0, 4)}. J'ai ${S.me.age} ans.`, "info"); }
  S.w = { ap: apFor(S), done: [], talked: {}, missions: S.me.jail ? [] : genMissions(S), notes: [], results: [], headline: null, events: [] };
  // Événements de la semaine : promotions et suites d'abord, puis un événement au hasard.
  const forced = S.queue.splice(0);
  for (const f of forced) S.w.events.push(f);
  promoChecks(S);
  if (!S.me.jail && S.w.events.length === 0 && R() < .55) { const ev = randomEvent(S); if (ev) S.w.events.push(ev); }
  if (S.me.stress >= 100) S.w.events.unshift(breakdownEvent(S));
}
function genMissions(S) {
  const me = S.me, out = [], used = new Set();
  const pool = C.MISSIONS.filter(m => me.rank >= m.rank[0] && me.rank <= m.rank[1]);
  const dists = me.rank === 0 ? [me.home] : [me.home].concat(CONTESTED[me.fid] || []).concat(capoOf(S) ? [capoOf(S).dist] : []);
  for (const m of shuffle(pool)) {
    if (out.length >= 3) break;
    if (used.has(m.id)) continue;
    if (m.capoIncome && me.biz.length >= 4) continue;
    const dist = pick(dists);
    const inst = { mid: m.id, dist, diff: m.diff + (R() < .3 ? ri(-1, 2) : 0) };
    if (m.target) {
      const pool2 = npcs(S).filter(p => p.alive && !p.jail && (m.target === "cop" ? p.role === "agent" : m.target === "bookmaker" ? p.role === "bookmaker" : GROUP[p.role] === "rue" && p.key !== "oncle") && (m.target === "cop" || p.dist === dist));
      const t = pick(pool2.length ? pool2 : npcs(S).filter(p => p.alive && GROUP[p.role] === "rue"));
      if (!t) continue; inst.target = t.id;
    }
    if (m.rival) { const rf = pick(DIST_FACTIONS[dist].filter(f => f !== me.fid).concat(Object.keys(S.factions).filter(f => f !== me.fid))); inst.rival = rf; }
    if (me.rank === 0) inst.giver = pick(DIST_FACTIONS[dist]);
    used.add(m.id); out.push(inst);
  }
  return out;
}
function missionCtx(S, inst) {
  const m = C.MISSIONS.find(x => x.id === inst.mid), capo = capoOf(S);
  const ctx = { q: districtName(inst.dist), c: capo ? fullName(capo) : "le patron", f: inst.giver ? S.factions[inst.giver].name : (myFaction(S) ? myFaction(S).name : "la pègre") };
  if (inst.target) ctx.t = fullName(N(S, inst.target));
  if (inst.rival) ctx.rf = S.factions[inst.rival].name;
  return { m, ctx };
}
// Chances d'une approche : branche (traits compris) contre difficulté. On montre une tendance, jamais un pourcentage.
function chance(S, inst, app) {
  const k = app.k, v = skill(S, k);
  let p = .5 + (v - inst.diff) * .065;
  if (app.act && app.act.includes("risque") && S.me.traits.includes("brave")) p += .05;
  if (k === "influence" && S.me.rep >= 40) p += .05;
  if (S.me.heat >= 60) p -= .06;
  return clamp(p, .05, .93);
}
function chanceLabel(p) { return p >= .75 ? ["Dans la poche", "good"] : p >= .55 ? ["Jouable", "mid"] : p >= .35 ? ["Risqué", "warn"] : ["De la folie", "bad"]; }
function doMission(S, idx, appIdx) {
  const w = S.w, inst = w.missions[idx]; if (!inst || inst.done || w.ap <= 0) return null;
  const { m, ctx } = missionCtx(S, inst), app = m.app[appIdx] || m.app[0], me = S.me;
  w.ap--; inst.done = true;
  const p = chance(S, inst, app), r = R();
  const grade = r < p * .35 ? 3 : r < p ? 2 : r < p + (1 - p) * .75 ? 1 : 0;
  const key = ["bad", "fail", "ok", "great"][grade];
  let text = fill(pick(m.text[key]), ctx);
  const fx = [];
  const scale = me.rank >= 2 ? 1.4 : 1;
  // Argent, réputation, chaleur
  if (grade >= 2) {
    let pay = ri(m.pay[0], m.pay[1]) * (grade === 3 ? 1.5 : 1) * scale;
    const cut = me.rank >= 1 && me.rank < 3 ? .3 : 0; // la part du capo
    pay = Math.round(pay * (1 - cut));
    if (pay) { me.money += pay; me.stats.earned += pay; fx.push(`+${pay} $${cut ? " (après la part de ton capo)" : ""}`); }
    const rep = Math.max(1, Math.round(m.rep * (grade === 3 ? 1.5 : 1) * (1 - me.rep / 125))); me.rep = clamp(me.rep + rep, 0, 100); fx.push(`Réputation +${rep}`);
  } else if (grade === 1) { me.rep = clamp(me.rep - 1, 0, 100); fx.push("Réputation -1"); }
  const heat = Math.round((m.heat + (app.act && app.act.includes("violence") ? 2 : 0)) * (grade === 0 ? 2.2 : grade === 3 ? .6 : 1));
  if (heat) { me.heat = clamp(me.heat + heat, 0, 100); fx.push(`Police ${heat > 0 ? "+" : ""}${heat}`); }
  // Expérience
  const xp = [2, 3, 4, 6][grade] + Math.round(inst.diff / 4);
  addXp(S, app.k, xp); fx.push(`${C.BRANCHES[app.k].label} +${xp} xp`);
  // Personnages : le capo, la cible, la famille rivale
  const capo = capoOf(S);
  if (capo && me.rank >= 1) { const d = [-8, -3, 4, 8][grade]; opAdd(S, capo, d); fx.push(`${capo.first} ${capo.last} ${d > 0 ? "+" : ""}${d}`); }
  if (inst.giver && me.rank === 0) { const lc = npcs(S).find(p => p.role === "capo" && p.fid === inst.giver && p.dist === inst.dist && p.alive); if (lc && grade >= 2) { opAdd(S, lc, grade === 3 ? 6 : 3); } }
  if (inst.target) {
    const t = N(S, inst.target);
    const d = m.target === "cop" ? (grade >= 2 ? 15 : -10) : app.act && (app.act.includes("violence") || app.act.includes("cruaute")) ? -18 : grade >= 2 ? -6 : -10;
    opAdd(S, t, d); fx.push(`${t.first} ${t.last} ${d > 0 ? "+" : ""}${d}`);
    if (m.target === "cop" && grade >= 2) { t.tag = "acheté"; me.heat = clamp(me.heat - 6, 0, 100); }
    if (m.id === "temoin" && grade === 3 && R() < .5) { t.dist = "loop"; }
  }
  if (inst.rival && grade !== 1) { for (const q of memberOf(S, inst.rival, ["capo"])) opAdd(S, q, grade === 0 ? -6 : -4); }
  // Stress selon tes traits
  const st = addStress(S, app.act);
  if (st > 0) fx.push(`Ça te pèse : stress +${st}`); else if (st < 0) fx.push(`Ça te soulage : stress ${st}`);
  // Catastrophe : blessure ou arrestation
  let after = "";
  if (grade === 0) {
    me.stats.bad++;
    const arrest = R() < .12 + me.heat / 300;
    if (arrest) after = arrest_(S, ri(2, 5) + Math.floor(me.heat / 25));
    else { const dmg = ri(15, 32); me.health = clamp(me.health - dmg, 0, 100); me.stats.wounds++; fx.push(`Blessé : santé -${dmg}`); if (dmg >= 28 && !me.traits.includes("balafre") && R() < .4) { me.traits.push("balafre"); after = "Il te restera une cicatrice. Désormais, tu es balafré."; } }
  }
  if (me.jail) S.w.ap = 0;
  if (grade === 3) me.stats.great++;
  me.stats.missions++;
  // Affaires de capo et recrues
  if (m.capoIncome && grade >= 2) { me.biz.push({ name: pick(["Le Chat Noir", "Chez Rosa", "Le Velvet", "L'Arrière-Boutique", "Le Blue Note", "Le Trèfle", "La Cave"]) + (me.biz.length ? ` ${me.biz.length + 1}` : ""), dist: inst.dist, lvl: grade === 3 ? 2 : 1 }); fx.push("Nouvelle affaire ouverte"); }
  if (m.recruit && grade >= 2) { const nr = npc(S, { eth: R() < .7 ? me.eth : pick(["ita", "irl", "pol", "jew"]), role: "recrue", fid: me.fid, sup: "me", dist: inst.dist, age: ri(17, 23), lvl: grade === 3 ? 7 : 5, op: 40, known: true }); me.crew.push(nr.id); fx.push(`${nr.first} ${nr.last} rejoint ton équipe`); }
  if (m.recruit && grade === 0) after = "Tu as failli faire entrer un mouchard dans ton équipe.";
  // Journal
  const title = m.news && m.news[key] ? fill(m.news[key], ctx) : null;
  if (title && (!w.headline || grade === 0)) w.headline = { title, mine: true };
  const res = { title: m.title, approach: app.label, grade, text, fx, after, chance: chanceLabel(p)[0] };
  w.results.push(res); w.done.push(`mission:${m.id}`);
  carnet(S, `${m.title} : ${text}${after ? " " + after : ""}`, ["bad", "fail", "ok", "great"][grade]);
  return res;
}
function arrest_(S, weeks) {
  const me = S.me; me.jail = weeks; me.stats.arrests++; me.heat = clamp(me.heat - 15, 0, 100);
  S.queue.push(interrogationEvent(S));
  S.w.headline = S.w.headline || { title: `Un jeune homme de ${districtName(me.dist)} arrêté et interrogé`, mine: true };
  return `Arrêté. On te garde ${weeks} semaines au moins.`;
}

/* ---------- Actions personnelles ---------- */
const TALKS = {
  verre: { label: "Boire un verre", desc: "Discuter, écouter, se rapprocher.", cost: 2 },
  cadeau: { label: "Faire un cadeau", desc: "Un geste qui ne s'oublie pas.", cost: 0 },
  service: { label: "Rendre un service", desc: "Donner de ton temps et de ta sueur.", cost: 0 },
  conseil: { label: "Demander conseil", desc: "Apprendre de quelqu'un qui en sait plus.", cost: 0 },
};
function giftCost(S) { return S.me.rank >= 2 ? 25 : S.me.rank === 1 ? 10 : 4; }
function canTalk(S, p, kind) {
  if (!alive(p) || S.w.ap <= 0 || S.w.talked[p.id] || S.me.jail) return false;
  if (kind === "verre" && S.me.money < 2) return false;
  if (kind === "cadeau" && S.me.money < giftCost(S)) return false;
  if (kind === "conseil") { const b = bestBranch(p); return p.sk[b] > S.me.sk[b] + 1 && p.op >= 10; }
  return true;
}
function bestBranch(p) { return Object.keys(p.sk).sort((a, b) => p.sk[b] - p.sk[a])[0]; }
function doTalk(S, id, kind) {
  const p = N(S, id), me = S.me; if (!canTalk(S, p, kind)) return null;
  S.w.ap--; S.w.talked[id] = kind; p.met++;
  let d = 0, text = "", fx = [];
  const inf = skill(S, "influence");
  const hostile = p.op < -20;
  if (kind === "verre") { me.money -= 2; d = Math.round(3 + inf * .5 + (R() - .3) * 6 - (hostile ? 4 : 0)); me.stress = clamp(me.stress - 3, 0, 100); text = pick(["On a parlé de tout et de rien, et surtout de rien d'important. Mais on a parlé.", "Deux verres de gin de baignoire, une histoire de pêche sur le lac. Il a fini par rire.", "Il m'a raconté sa jeunesse au pays. J'ai écouté, et c'est ce qu'il voulait."]); addXp(S, "influence", 2); }
  if (kind === "cadeau") { const c = giftCost(S); me.money -= c; d = Math.round(7 + c / 4 + inf * .3); text = pick(["Une boîte de cigares de La Havane. Il l'a soupesée, puis il a souri.", "Une bouteille de vrai scotch, d'avant la Prohibition. Ça vaut plus qu'un discours.", "Un chapeau neuf de chez le meilleur chapelier de Downtown."]); const s = addStress(S, ["generosite"]); if (s) fx.push(`Ça te pèse : stress +${s}`); }
  if (kind === "service") { d = Math.round(9 + R() * 6); me.stress = clamp(me.stress + 3, 0, 100); addXp(S, "muscle", 2); text = pick(["J'ai déménagé sa cave entière un dimanche. Il ne l'oubliera pas.", "J'ai réglé un problème avec un voisin trop bruyant. Proprement.", "J'ai tenu sa boutique toute une journée pendant qu'il enterrait sa tante."]); }
  if (kind === "conseil") { const b = bestBranch(p); d = 3; addXp(S, b, 6 + Math.round(p.sk[b] / 3)); text = `Il m'a appris deux ou trois choses que personne n'enseigne. ${C.BRANCHES[b].label} : +${6 + Math.round(p.sk[b] / 3)} xp.`; }
  if (p.traits.includes("paranoiaque")) d = Math.round(d * .5);
  if (p.traits.includes("avare") && kind === "cadeau") d += 4;
  opAdd(S, p, d); fx.unshift(`Opinion de ${p.first} ${p.last} ${d >= 0 ? "+" : ""}${d}`);
  const res = { title: `${TALKS[kind].label} avec ${p.first} ${p.last}`, text, fx, grade: 2 };
  S.w.results.push(res);
  return res;
}
const SELF = {
  boxe: { label: "Salle de boxe", desc: "Frapper le sac, encaisser les coups.", k: "muscle", cost: 1 },
  bookmaker: { label: "Arrière-boutique du bookmaker", desc: "Apprendre à compter, à prévoir, à flairer.", k: "business", cost: 1 },
  cercle: { label: "Le cercle de jeu du Levee", desc: "Observer comment parlent ceux qui comptent.", k: "influence", cost: 3 },
  repos: { label: "Souffler", desc: "Dormir, marcher au bord du lac, oublier. Stress et santé.", cost: 0 },
  famille: { label: "Passer du temps avec ta famille", desc: "Un repas, de l'argent pour le loyer. Stress en baisse.", cost: 5 },
  profil: { label: "Te faire discret", desc: "Rester loin des affaires. La police t'oublie un peu.", cost: 0 },
  // Prison
  tenir: { label: "Tenir bon", desc: "Garder la tête froide derrière les barreaux.", cost: 0, jail: true },
  contacts: { label: "Te faire des contacts", desc: "En prison aussi, on se fait des amis utiles.", cost: 0, jail: true },
  avocat: { label: "Payer un avocat", desc: "Un bon avocat raccourcit tout.", cost: 0, jail: true },
};
function avocatCost(S) { return 25 * S.me.jail + 20 * S.me.rank; }
function canSelf(S, k) {
  const a = SELF[k]; if (!a || S.w.ap <= 0 || S.w.done.includes("self:" + k)) return false;
  if (!!a.jail !== !!S.me.jail) return false;
  if (k === "avocat") return S.me.money >= avocatCost(S);
  return S.me.money >= a.cost;
}
function doSelf(S, k) {
  if (!canSelf(S, k)) return null;
  const a = SELF[k], me = S.me; S.w.ap--; S.w.done.push("self:" + k);
  let text = "", fx = [];
  me.money -= a.cost; if (a.cost) fx.push(`-${a.cost} $`);
  if (a.k) { const n = 6 + Math.round(R() * 3); addXp(S, a.k, n); fx.push(`${C.BRANCHES[a.k].label} +${n} xp`); text = { boxe: "Deux heures de sac et de corde à sauter. Le vieux Nolan m'a montré comment rentrer la tête.", bookmaker: "J'ai passé la journée derrière le comptoir, à regarder les cotes bouger et les gens perdre.", cercle: "J'ai payé une partie de cartes pour avoir le droit d'écouter. Les gens importants parlent bas, mais ils parlent." }[k]; }
  if (k === "repos") { me.stress = clamp(me.stress - 16, 0, 100); me.health = clamp(me.health + 8, 0, 100); fx.push("Stress -16", "Santé +8"); text = "Une journée entière sans regarder par-dessus mon épaule."; }
  if (k === "famille") { me.stress = clamp(me.stress - 10, 0, 100); const f = resolveRole(S, "family"); if (f) opAdd(S, f, 6); fx.push("Stress -10"); text = "Le repas du dimanche. On n'a pas parlé de mon travail."; }
  if (k === "profil") { me.heat = clamp(me.heat - 12, 0, 100); me.rep = clamp(me.rep - 1, 0, 100); fx.push("Police -12", "Réputation -1"); text = "J'ai joué l'honnête homme toute la semaine. Les flics aussi savent jouer : ils ont fait semblant de me croire."; }
  if (k === "tenir") { me.stress = clamp(me.stress - 8, 0, 100); fx.push("Stress -8"); text = "Les murs suintent, la soupe est froide. Je compte les jours en traits sur le mur."; }
  if (k === "contacts") { me.rep = clamp(me.rep + 2, 0, 100); addXp(S, "influence", 4); fx.push("Réputation +2", "Influence +4 xp"); text = "Un vieux faussaire m'a pris en amitié dans la cour. Il connaît tout le monde, dehors."; }
  if (k === "avocat") { const c = avocatCost(S); me.money -= c; fx.push(`-${c} $`); me.jail = 1; text = "L'avocat a trouvé un vice de procédure. Je sors la semaine prochaine."; }
  const res = { title: a.label, text, fx, grade: 2 };
  S.w.results.push(res);
  return res;
}

/* ---------- Événements ---------- */
function helpers(S) {
  const me = S.me;
  return { rank: () => me.rank, skill: k => skill(S, k), has: t => me.traits.includes(t), op: role => { const p = resolveRole(S, role); return p ? p.op : -999; }, age: () => me.age, flag: f => !!S.flags[f] };
}
function randomEvent(S) {
  const h = helpers(S);
  const ok = C.EVENTS.filter(e => !(S.flags["ev_" + e.id] && daysSince(S, S.flags["ev_" + e.id]) < 120) && !(e.once && S.flags["ev_" + e.id]) && e.when(S, h));
  for (const e of shuffle(ok).sort(() => 0)) { /* garde l'ordre aléatoire */ }
  const tries = shuffle(ok);
  while (tries.length) {
    const e = wpick(tries, x => x.w);
    tries.splice(tries.indexOf(e), 1);
    const ctx = ctxFor(S, e.who); if (!ctx) continue;
    S.flags["ev_" + e.id] = S.date;
    return buildEvent(S, e, ctx);
  }
  return null;
}
function daysSince(S, iso) { return (new Date(S.date) - new Date(iso)) / 864e5; }
function buildEvent(S, e, ctx) {
  const ids = {}; for (const k of Object.keys(ctx)) if (ctx[k] && typeof ctx[k] === "object") { ids[k] = ctx[k].id; ctx[k].known = true; }
  return { id: e.id, title: fill(e.title, ctx), text: fill(e.text, ctx), ids, strs: { q: ctx.q, cf: ctx.cf, rf: ctx.rf, dead: ctx.dead },
    choices: e.choices.map((c, i) => ({ i, label: fill(c.label, ctx), ok: reqOk(S, c.req), why: reqWhy(c.req) })) };
}
function reqOk(S, req) {
  if (!req) return true;
  if (req.money && S.me.money < req.money) return false;
  if (req.trait && !S.me.traits.includes(req.trait)) return false;
  if (req.skill && skill(S, req.skill[0]) < req.skill[1]) return false;
  return true;
}
function reqWhy(req) { if (!req) return ""; if (req.money) return `${req.money} $`; if (req.trait) return C.TRAITS[req.trait].label; if (req.skill) return `${C.BRANCHES[req.skill[0]].label} ${req.skill[1]}`; return ""; }
function eventDef(id) { return C.EVENTS.find(e => e.id === id) || SPECIAL[id]; }
function ctxFromEvent(S, ev) {
  const ctx = Object.assign({}, ev.strs); for (const [k, id] of Object.entries(ev.ids || {})) ctx[k] = N(S, id);
  return ctx;
}
function answerEvent(S, idx, ci) {
  const ev = S.w.events[idx]; if (!ev || ev.answered != null) return null;
  const def = eventDef(ev.id); const c = def.choices[ci]; if (!c || !reqOk(S, c.req)) return null;
  const ctx = ctxFromEvent(S, ev), fx = [];
  ev.answered = ci;
  let res = fill(c.res, ctx);
  const st = addStress(S, c.act); if (st > 0) fx.push(`Ça te pèse : stress +${st}`); else if (st < 0) fx.push(`Ça te soulage : stress ${st}`);
  const extra = applyFx(S, c.fx || {}, ctx, fx);
  if (extra) res = (res ? res + " " : "") + extra;
  if (c.run) { const r = c.run(S, ctx, fx); if (r) res = (res ? res + " " : "") + r; }
  ev.res = res; ev.fx = fx;
  carnet(S, `${ev.title} : ${res}`, "event");
  return { res, fx };
}
function applyFx(S, f, ctx, fx) {
  const me = S.me; let txt = "";
  if (f.money) { const v = Math.abs(f.money) < 1 ? Math.round(Math.max(0, me.money) * f.money) : f.money; me.money += v; if (v) fx.push(`${v > 0 ? "+" : ""}${v} $`); }
  if (f.rep) { me.rep = clamp(me.rep + f.rep, 0, 100); fx.push(`Réputation ${f.rep > 0 ? "+" : ""}${f.rep}`); }
  if (f.heat) { me.heat = clamp(me.heat + f.heat, 0, 100); fx.push(`Police ${f.heat > 0 ? "+" : ""}${f.heat}`); }
  if (f.stress) { me.stress = clamp(me.stress + f.stress, 0, 100); fx.push(`Stress ${f.stress > 0 ? "+" : ""}${f.stress}`); }
  if (f.health) { me.health = clamp(me.health + f.health, 0, 100); fx.push(`Santé ${f.health > 0 ? "+" : ""}${f.health}`); }
  if (f.xp) for (const [k, v] of Object.entries(f.xp)) { addXp(S, k, v); fx.push(`${C.BRANCHES[k].label} +${v} xp`); }
  for (const key of ["op", "op2"]) if (f[key]) { const p = ctx[f[key].who] && typeof ctx[f[key].who] === "object" ? ctx[f[key].who] : resolveRole(S, f[key].who); if (p) { opAdd(S, p, f[key].d); fx.push(`${p.first} ${p.last} ${f[key].d > 0 ? "+" : ""}${f[key].d}`); } }
  if (f.flag) S.flags[f.flag] = S.date;
  if (f.gamble) { const [p, mult, frac] = f.gamble; const stake = Math.max(1, Math.round(Math.max(0, me.money) * frac)); if (R() < p) { const g = Math.round(stake * (mult - 1)); me.money += g; fx.push(`+${g} $`); txt = "Gagné ! Tu ramasses les billets sous les regards jaloux."; } else { me.money -= stake; fx.push(`-${stake} $`); txt = "Perdu. L'argent change de poche, comme toujours."; } }
  if (f.fight) { const p = clamp(.5 + (skill(S, "muscle") - 9) * .07, .1, .9); if (R() < p) { me.money += f.fight; me.rep = clamp(me.rep + 5, 0, 100); me.health = clamp(me.health - 8, 0, 100); addXp(S, "muscle", 6); fx.push(`+${f.fight} $`, "Réputation +5", "Santé -8"); txt = "Au troisième round, le Polonais est tombé. La cave entière a scandé ton nom."; } else { me.health = clamp(me.health - 20, 0, 100); me.rep = clamp(me.rep + 1, 0, 100); addXp(S, "muscle", 4); fx.push("Santé -20"); txt = "Tu t'es réveillé sur le sol en terre battue. Mais tu t'es relevé, et ça, ils l'ont vu."; } }
  if (f.addiction) { me.drink++; if (me.drink >= 2 && !me.traits.includes("buveur")) { me.traits.push("buveur"); fx.push("Nouveau trait : Buveur"); } }
  if (f.rivalHit) { const rf = Object.values(S.factions).find(x => x.name === ctx.rf); if (rf) S.w.headline = { title: `Enquête : ${rf.name} au cœur du trafic d'alcool, selon nos sources`, mine: false }; }
  if (f.meet) { const p = resolveRole(S, f.meet); if (p) { p.known = true; opAdd(S, p, 6); fx.push(`Nouveau contact : ${p.first} ${p.last}`); } }
  if (f.flee) { if (R() < .6) { txt = "Tu atterris dans la cour voisine et tu disparais dans la ville. Ta famille, elle, a eu droit à toutes les questions."; } else { txt = "Ta cheville cède à l'atterrissage. Ils te ramassent dans la cour."; fx.push(arrest_(S, ri(2, 4))); } }
  if (f.join) { joinFaction(S, f.join.fid, f.join.capo); fx.push(`Tu rejoins ${S.factions[f.join.fid].name}`); }
  if (f.rankUp) { rankUp(S); fx.push(`Nouveau rang : ${rankLabel(S)}`); }
  if (f.trait) { if (!me.traits.includes(f.trait)) { me.traits.push(f.trait); fx.push(`Nouveau trait : ${C.TRAITS[f.trait].label}`); } }
  if (f.snitch) { me.jail = Math.max(0, me.jail - 3); me.heat = clamp(me.heat - 10, 0, 100); S.flags.balance = S.date; const capo = capoOf(S); if (capo && R() < .5) { opAdd(S, capo, -40); fx.push("Ton capo l'a appris"); } }
  if (f.silence) { me.rep = clamp(me.rep + 5, 0, 100); const capo = capoOf(S); if (capo) opAdd(S, capo, 10); }
  if (f.leaveFaction) { leaveFaction(S); fx.push("Tu quittes ta famille"); }
  return txt;
}

/* ---------- Événements spéciaux : interrogatoire, promotions, crise ---------- */
const SPECIAL = {
  interro: { choices: [
    { label: "Te taire", act: ["loyaute"], fx: { silence: true }, res: "Trois jours de questions, de lampes dans les yeux et de bottins sur la tête. Tu n'as rien dit. Dehors, on le saura." },
    { label: "Donner un nom, un petit", act: ["trahison"], fx: { snitch: true }, res: "Tu as donné un nom sans importance. Le procureur sourit. Toi, tu ne dors plus." }] },
  join: { choices: [] },
  made: { choices: [
    { label: "Prêter serment", act: ["loyaute"], fx: { rankUp: true, rep: 8 }, res: "" },
    { label: "Demander à réfléchir", fx: {}, res: "On ne refuse pas cet honneur deux fois. On te reposera la question… peut-être." }] },
  capo: { choices: [
    { label: "Accepter", fx: { rankUp: true, rep: 10 }, res: "" },
    { label: "Refuser par prudence", act: ["prudence"], fx: { op: { who: "capo", d: -6 } }, res: "Ton capo est déçu. Ce genre d'occasion ne se représente pas toujours." }] },
  breakdown: { choices: [
    { label: "Noyer ça dans le whisky", fx: { stress: -45, trait: "buveur", health: -5 }, res: "Une semaine de cuite. Tu ne te souviens de presque rien." },
    { label: "Casser la gueule au premier venu", act: ["violence"], fx: { stress: -45, trait: "colerique", heat: 6 }, res: "Un docker a payé pour tous les autres. Tu te sens mieux, et c'est ça le pire." },
    { label: "Disparaître deux semaines", fx: { stress: -55, rep: -6, money: -0.25 }, res: "Une chambre d'hôtel à Milwaukee, les rideaux fermés. Quand tu reviens, certains ont cru que tu étais mort." },
    { label: "Prier", req: { trait: "pieux" }, fx: { stress: -40 }, res: "À genoux dans l'église vide, pendant des heures. Dieu n'a rien dit, mais tu as respiré." }] },
  capoDead: { choices: [{ label: "Le suivre", fx: {}, res: "Une nouvelle époque commence. Il faudra gagner sa confiance." }] },
};
function interrogationEvent(S) { return { id: "interro", special: true, title: "L'interrogatoire", text: "Une pièce sans fenêtre, une ampoule nue, deux inspecteurs. « On sait que tu travailles pour quelqu'un. Donne-nous un nom, et tu sors ce soir. »", ids: {}, strs: {}, choices: SPECIAL.interro.choices.map((c, i) => ({ i, label: c.label, ok: true })) }; }
function breakdownEvent(S) { return { id: "breakdown", special: true, title: "Tu craques", text: "Les mains qui tremblent, les cauchemars, la colère sans raison. Ton corps te dit stop. Il faut que ça sorte, d'une manière ou d'une autre.", ids: {}, strs: {}, choices: SPECIAL.breakdown.choices.map((c, i) => ({ i, label: c.label, ok: reqOk(S, c.req), why: reqWhy(c.req) })) }; }
function joinFaction(S, fid, capoId) { const me = S.me; me.fid = fid; me.capo = capoId; me.rank = 1; me.weeksInRank = 0; S.flags["joined_" + fid] = S.date; carnet(S, `Ce soir, je suis entré dans ${S.factions[fid].name}. Il n'y a pas de cérémonie pour les associés : juste une poignée de main, et un regard qui dit « on te surveille ».`, "rank"); }
function leaveFaction(S) { const me = S.me; me.fid = null; me.capo = null; me.rank = 0; me.weeksInRank = 0; }
function rankUp(S) {
  const me = S.me; me.rank++; me.weeksInRank = 0;
  const boss = bossOf(S); if (boss && me.rank === 2) opAdd(S, boss, 12);
  if (me.rank === 2) carnet(S, `Je suis devenu ${rankLabel(S)}. ${me.fid === "ita" && me.eth === "ita" ? "Une image de saint brûlée dans mes mains, une goutte de sang sur le papier, et le serment : si je trahis, je brûlerai comme ce saint." : "Un serment devant le boss, une poignée de main, et l'enveloppe de chaque semaine."} Désormais, on ne me touche plus sans en répondre.`, "rank");
  if (me.rank === 3) {
    const f = myFaction(S), dist = pick([f.home].concat(CONTESTED[me.fid]));
    me.biz.push({ name: pick(["Le Chat Noir", "Chez Rosa", "Le Velvet", "Le Blue Note"]), dist, lvl: 1 });
    for (let i = 0; i < 2; i++) { const nr = npc(S, { eth: R() < .7 ? me.fid === "jew" || me.fid === "pol" || me.fid === "irl" || me.fid === "ita" ? me.fid : me.eth : me.eth, role: "recrue", fid: me.fid, sup: "me", dist, age: ri(19, 28), lvl: 7, op: 35, known: true }); me.crew.push(nr.id); }
    carnet(S, `On m'a confié un speakeasy à ${districtName(dist)} et deux gars. Je suis ${rankLabel(S)}. Chaque mois, une part va au boss. Le reste, c'est à moi de le faire grandir.`, "rank");
    S.flags.etape1 = S.date;
  }
}
function promoChecks(S) {
  const me = S.me, h = helpers(S);
  if (me.jail) return;
  // 0 → 1 : une famille te propose d'entrer
  if (me.rank === 0 && me.rep >= 12 && !S.w.events.some(e => e.id === "join")) {
    const capos = npcs(S).filter(p => p.role === "capo" && alive(p) && p.op >= 15);
    if (!capos.length && me.rep >= 22) { const c = resolveRole(S, "capo"); if (c) { c.op = Math.max(c.op, 15); capos.push(c); } }
    if (capos.length && !(S.flags.joinAsked && daysSince(S, S.flags.joinAsked) < 42)) {
      S.flags.joinAsked = S.date;
      const ch = capos.slice(0, 3).map(c => ({ label: `Entrer dans ${S.factions[c.fid].name}, avec ${fullName(c)}`, fx: { join: { fid: c.fid, capo: c.id } } }));
      ch.push({ label: "Rester libre encore un peu", fx: {} });
      SPECIAL.join.choices = ch.map(c => Object.assign({ res: c.fx.join ? "Une poignée de main. Te voilà associé." : "Tu gardes ta liberté. Pour combien de temps ?" }, c));
      S.w.events.push({ id: "join", special: true, title: "Une place pour toi", text: capos.length > 1 ? "Ton nom circule. Plusieurs hommes qui comptent veulent te voir travailler pour eux. Une fois entré, on ne change pas de camp sans le payer." : `${fullName(capos[0])}, de ${S.factions[capos[0].fid].name}, t'attend dans sa voiture. « Tu fais du bon travail pour les autres. Viens le faire pour moi. »`, ids: {}, strs: {}, joinChoices: ch.map(c => c.fx), choices: ch.map((c, i) => ({ i, label: c.label, ok: true })) });
    }
  }
  // 1 → 2 : le serment
  const capo = capoOf(S);
  if (me.rank === 1 && capo && me.weeksInRank >= 16 && me.rep >= 35 && capo.op >= 40 && Math.max(me.sk.muscle, me.sk.business, me.sk.influence) >= 8 && !(S.flags.madeAsked && daysSince(S, S.flags.madeAsked) < 56)) {
    S.flags.madeAsked = S.date;
    S.w.events.push({ id: "made", special: true, title: me.fid === "ita" && me.eth === "ita" ? "La cérémonie" : "Le serment", text: me.fid === "ita" && me.eth === "ita" ? `${fullName(capo)} passe te prendre à minuit, sans un mot. Une arrière-salle, des bougies, le boss et ses capos autour d'une table. On te met une image de saint dans les mains, et une allumette.` : me.fid === "ita" ? `${fullName(capo)} te parle franchement : « Tu ne seras jamais affranchi, tu n'es pas Sicilien. Mais le boss veut faire de toi un associé de confiance. C'est le plus haut qu'un étranger puisse aller chez nous. »` : `${fullName(capo)} t'emmène voir le boss. « Tu as fait tes preuves. Tu veux en être, pour de bon ? »`, ids: { capo: capo.id }, strs: {}, choices: SPECIAL.made.choices.map((c, i) => ({ i, label: c.label, ok: true })) });
  }
  // 2 → 3 : ton propre coin
  const boss = bossOf(S);
  if (me.rank === 2 && capo && me.weeksInRank >= 30 && me.rep >= 60 && capo.op >= 55 && boss && boss.op >= 20 && !(S.flags.capoAsked && daysSince(S, S.flags.capoAsked) < 56)) {
    S.flags.capoAsked = S.date;
    S.w.events.push({ id: "capo", special: true, title: "Ton propre coin", text: `${fullName(boss)} te reçoit dans son bureau, au-dessus d'une boulangerie. « Il me faut quelqu'un pour tenir un établissement et deux garçons. On m'a dit ton nom. Un tiers de ce que tu gagnes remonte ici. Le reste, tu le mérites. »`, ids: { capo: capo.id, boss: boss.id }, strs: {}, choices: SPECIAL.capo.choices.map((c, i) => ({ i, label: c.label, ok: true })) });
  }
  void h;
}
function answer(S, idx, ci) {
  const ev = S.w.events[idx]; if (!ev || ev.answered != null) return null;
  if (!ev.special) return answerEvent(S, idx, ci);
  const def = SPECIAL[ev.id];
  const c = ev.id === "join" ? { fx: ev.joinChoices[ci], res: ev.joinChoices[ci] && ev.joinChoices[ci].join ? "Une poignée de main. Te voilà associé." : "Tu gardes ta liberté. Pour combien de temps ?" } : def.choices[ci];
  if (!c || !reqOk(S, c.req)) return null;
  const fx = [], ctx = ctxFromEvent(S, ev); ev.answered = ci;
  const st = addStress(S, c.act); if (st > 0) fx.push(`Ça te pèse : stress +${st}`); else if (st < 0) fx.push(`Ça te soulage : stress ${st}`);
  let res = fill(c.res, ctx);
  const extra = applyFx(S, c.fx || {}, ctx, fx); if (extra) res = (res ? res + " " : "") + extra;
  if (ev.id === "made" && ci === 0) res = me_madeText(S);
  if (ev.id === "capo" && ci === 0) res = "Tu sors du bureau avec les clés d'un speakeasy et deux garçons qui t'attendent en bas. Tu es " + rankLabel(S) + ".";
  ev.res = res; ev.fx = fx;
  if (ev.id !== "join" || ci < (ev.choices.length - 1)) carnet(S, `${ev.title} : ${res}`, "event");
  return { res, fx };
}
function me_madeText(S) { return `Te voilà ${rankLabel(S)}. Une enveloppe t'attendra chaque semaine, et ton nom pèse un peu plus lourd dans la rue.`; }

/* ---------- Fin de semaine : le monde avance ---------- */
function pendingEvents(S) { return S.w.events.filter(e => e.answered == null); }
function endWeek(S) {
  if (S.over) return null;
  if (pendingEvents(S).length) return { blocked: true };
  const me = S.me, notes = [];
  // Argent de la semaine
  let inc = 0;
  if (me.rank === 2 && !me.jail) inc += 20 + me.sk.business;
  if (me.rank >= 3 && !me.jail) {
    for (const b of me.biz) {
      let g = Math.round(b.lvl * 45 * (1 + skill(S, "business") / 25) * (1 - me.heat / 200));
      if (me.heat >= 45 && R() < me.heat / 400) { g = 0; notes.push(`Descente de police au ${b.name} : rien gagné cette semaine.`); me.heat = clamp(me.heat - 5, 0, 100); }
      inc += g;
    }
    inc -= me.crew.filter(id => N(S, id) && N(S, id).alive).length * 8;
    const trib = Math.round(Math.max(0, inc) / 3); if (trib) notes.push(`Ta part au boss : ${trib} $.`); inc -= trib;
    me.heat = clamp(me.heat + me.biz.length, 0, 100);
  }
  const cost = me.jail ? 0 : me.rank >= 2 ? 12 : 4;
  me.money += inc - cost; if (inc) me.stats.earned += Math.max(0, inc);
  if (inc) notes.push(`Revenus de la semaine : ${inc > 0 ? "+" : ""}${inc} $.`);
  // Corps et tête
  me.health = clamp(me.health + (me.jail ? 2 : 5), 0, 100);
  me.heat = clamp(me.heat - (me.jail ? 5 : 4), 0, 100);
  if (me.heat >= 50) me.stress = clamp(me.stress + 2, 0, 100);
  if (me.money < 0) { me.stress = clamp(me.stress + 4, 0, 100); notes.push("Tu as des dettes. Ça ronge."); }
  if (me.traits.includes("buveur")) { me.stress = clamp(me.stress - 3, 0, 100); if (R() < .1) me.health = clamp(me.health - 4, 0, 100); }
  me.weeksInRank++;
  if (me.jail) { me.jail--; if (!me.jail) { notes.push("Tu sors de prison. L'air de la rue n'a jamais été aussi bon."); carnet(S, "Libéré. Les portes de la prison se referment derrière moi. Quelqu'un m'attend de l'autre côté de la rue : c'est bon signe, ou très mauvais."); } }
  // L'opinion revient doucement vers zéro, sauf en famille
  for (const p of npcs(S)) if (p.known && GROUP[p.role] !== "proches" && Math.abs(p.op) > 15 && R() < .25) p.op += p.op > 0 ? -1 : 1;
  const news = worldTick(S);
  // Journal de la semaine
  const issue = { date: S.date, week: S.week, une: S.w.headline || news.shift() || { title: pick(C.NEWS.city).replace("{n}", ri(1, 3)) }, items: news.slice(0, 4), rumors: rumors(S), mine: S.w.results.map(r => ({ title: r.title, grade: r.grade })), notes };
  S.journal.unshift(issue); if (S.journal.length > 60) S.journal.length = 60;
  // Mort ?
  if (me.health <= 0) { S.over = { date: S.date, why: "Tes blessures ont eu raison de toi." }; carnet(S, "Fin.", "rank"); return { issue, over: S.over }; }
  newWeek(S);
  return { issue };
}
function worldTick(S) {
  const out = [], me = S.me, list = npcs(S);
  const fac = () => pick(Object.keys(S.factions)), dist = () => pick(Object.keys(C.DISTRICTS));
  const say = (cat, ctx) => { const t = pick(C.NEWS[cat]); out.push({ title: t.replace(/\{(\w+)\}/g, (m, k) => ctx[k] != null ? ctx[k] : m), cat }); };
  // Descentes
  if (R() < .4) { const d = dist(); say("raid", { q: districtName(d), n: ri(2, 14) }); if (me.fid && DIST_FACTIONS[d].includes(me.fid)) me.heat = clamp(me.heat + 1, 0, 100); }
  // Règlements de comptes : un membre d'une famille tombe
  if (R() < .17) {
    const victims = list.filter(p => p.alive && !p.jail && p.fid && ["soldat", "associe", "capo"].includes(p.role) && (p.role !== "capo" || R() < .25));
    const v = pick(victims);
    if (v) {
      v.alive = false; v.deadDate = S.date;
      say("kill", { v: fullName(v), q: districtName(v.dist) });
      if (v.known && v.op >= 30) { S.flags.ami_mort = S.date; S.flags.deadName = fullName(v); me.stress = clamp(me.stress + 8, 0, 100); }
      if (v.id === me.capo) newCapoFor(S, v);
      refill(S, v);
    }
  }
  // Arrestations
  if (R() < .12) { const v = pick(list.filter(p => p.alive && !p.jail && p.fid && ["soldat", "capo", "associe"].includes(p.role))); if (v) { v.jail = ri(10, 40); say("arrest", { v: fullName(v) }); if (v.id === me.capo) newCapoFor(S, v); } }
  for (const p of list) if (p.jail && p.alive) { p.jail--; }
  // Guerre, politique, ville
  if (R() < .14) { const f1 = fac(); const f2 = pick(Object.keys(S.factions).filter(x => x !== f1)); say("war", { f1: S.factions[f1].name, f2: S.factions[f2].name, q: districtName(pick(Object.keys(C.DISTRICTS))) }); }
  if (R() < .3) { const p = pick(list.filter(x => ["echevin", "maire", "juge"].includes(x.role))); if (p) say("politics", { p: `${p.first} ${p.last}`, q: districtName(dist()) }); }
  if (R() < .4) say("city", { n: ri(1, 3) });
  return out;
}
function refill(S, v) {
  // La place se libère : quelqu'un monte.
  if (v.role === "capo") {
    const cand = S.me.fid === v.fid && S.me.rank === 2 ? null : npcs(S).filter(p => p.alive && !p.jail && p.fid === v.fid && p.role === "soldat").sort((a, b) => (b.sk.muscle + b.sk.business + b.sk.influence) - (a.sk.muscle + a.sk.business + a.sk.influence))[0];
    if (cand) { cand.role = "capo"; cand.dist = v.dist; cand.sup = v.sup; for (const p of npcs(S)) if (p.sup === v.id) p.sup = cand.id; S.journal.length; }
    else if (S.me.fid === v.fid && S.me.rank === 2) S.flags.capoVacancy = S.date;
  } else npc(S, { eth: v.eth, role: v.role, fid: v.fid, sup: v.sup, dist: v.dist, age: ri(18, 28), lvl: 6 });
}
function newCapoFor(S, old) {
  const cands = npcs(S).filter(p => p.alive && !p.jail && p.fid === old.fid && p.role === "capo" && p.id !== old.id);
  const nc = pick(cands); if (!nc) return;
  S.me.capo = nc.id; nc.known = true;
  S.queue.push({ id: "capoDead", special: true, title: "Un nouveau capo", text: `${fullName(old)} n'est plus là pour toi. Désormais, tu réponds à ${fullName(nc)}. Il ne te connaît presque pas.`, ids: {}, strs: {}, choices: SPECIAL.capoDead.choices.map((c, i) => ({ i, label: c.label, ok: true })) });
}
const RUMORS = ["On dit que {a} a des dettes de jeu que personne ne connaît.", "Il paraît que {a} parle trop quand il boit.", "On murmure que {a} vise une place plus haute.", "Quelqu'un aurait vu {a} entrer au commissariat par la porte de derrière.", "On raconte que {a} cache de l'argent à sa propre famille.", "{a} se serait fâché avec son capo pour une histoire de femme."];
function rumors(S) {
  const out = [], list = npcs(S).filter(p => p.alive && p.fid && p.known);
  if (list.length && R() < .7) out.push(pick(RUMORS).replace("{a}", fullName(pick(list))));
  const me = S.me;
  if (me.rep >= 15 && R() < .5) out.push(pick([`On parle d'un jeune de ${districtName(me.home)} qui ne recule devant rien.`, `Le nom de ${me.first} ${me.last} commence à circuler dans les bars.`, `Certains disent que ${me.first} ${me.last} ira loin. D'autres, qu'il finira dans le lac.`]));
  return out;
}

// Après chargement d'une sauvegarde : reprendre la numérotation des personnages.
function restore(S) { SEQ = Math.max(0, ...Object.keys(S.npcs).map(id => Number(id.slice(1)) || 0)); return S; }

/* ---------- Résumé ---------- */
function summary(S) {
  const me = S.me;
  return { weeks: S.week, years: (S.week / 52).toFixed(1), rank: rankLabel(S), money: me.money, rep: me.rep, stats: me.stats, friends: npcs(S).filter(p => p.alive && p.known && p.op >= 40).length, enemies: npcs(S).filter(p => p.alive && p.known && p.op <= -30).length };
}

const API = { C, fill, deName, restore, newGame, newWeek, endWeek, doMission, doTalk, doSelf, answer, chance, chanceLabel, missionCtx, canTalk, canSelf, giftCost, avocatCost, TALKS, SELF, skill, xpNeed, rankLabel, fullName, myFaction, capoOf, bossOf, ROLE_LABEL, GROUP, DIST_FACTIONS, districtName, fmtDate, pendingEvents, summary, bestBranch, N };
if (typeof module !== "undefined" && module.exports) module.exports = API; else root.SW = API;
})(typeof window !== "undefined" ? window : globalThis);
