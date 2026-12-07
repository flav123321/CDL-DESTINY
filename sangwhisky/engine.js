/* Sang & Whisky : moteur (étape 1 « La rue »).
   Un monde de personnages générés, un mois par tour, des actions racontées, une montée en grade.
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
function addMonths(iso, n) { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); }
function fmtMonth(iso) { const d = new Date(iso + "T12:00:00Z"); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; }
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
  const S = { v: 2, turn: 0, date: "1923-01-01", npcs: {}, factions: {}, journal: [], carnet: [], flags: {}, w: null, queue: [], chains: [], over: null, seenNews: {} };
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
    rank: 0, fid: null, capo: null, monthsInRank: 0, jail: 0, drink: 0, biz: [], side: [], crew: [], fam: opts.family, child: opts.childhood, start: S.date, stats: { missions: 0, great: 0, bad: 0, arrests: 0, wounds: 0, earned: 0 } };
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
  newTurn(S, true);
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
    case "lender": return list.find(p => p.role === "preteur" && p.dist === me.home) || pick(list.filter(p => p.role === "preteur"));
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
function deName(n) { return /^le /i.test(n) ? "du " + n.slice(3) : /^les /i.test(n) ? "des " + n.slice(4) : "de " + n; }
function cap1(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
function fill(str, ctx) {
  let out = "", last = 0; const src = String(str || ""), re = /\{(\w+)\}/g; let m;
  while ((m = re.exec(src))) {
    const v = ctx[m[1]];
    let val = v == null ? m[0] : typeof v === "object" ? (v.key && GROUP[v.role] === "proches" || v.key === "oncle" ? (v.tag ? v.tag.charAt(0).toLowerCase() + v.tag.slice(1) : v.first) : fullName(v)) : String(v);
    let before = src.slice(last, m.index);
    const prev = (out + before);
    if (/(^|\s)de $/.test(prev) && /^(le|les) /i.test(val)) { before = before.replace(/de $/, ""); if (!before && /de $/.test(out)) out = out.replace(/de $/, ""); val = deName(val); }
    else if (/(^|\s)à $/.test(prev) && /^(le|les) /i.test(val)) { before = before.replace(/à $/, ""); val = (/^les /i.test(val) ? "aux " + val.slice(4) : "au " + val.slice(3)); }
    if (/(^|[.!?»:]\s+|[«"]\s?)$/.test(prev)) val = cap1(val);
    out += before + val; last = m.index + m[0].length;
  }
  return out + src.slice(last);
}

/* ---------- Le mois ---------- */
function apFor(S) { const r = S.me.rank; return S.me.jail ? 2 : r >= 3 ? 6 : r >= 1 ? 5 : 4; }
function newTurn(S, first) {
  const me = S.me;
  if (!first) {
    S.turn++; S.date = addMonths(S.date, 1);
    if (S.date.slice(5, 7) === "01") { me.age++; for (const p of npcs(S)) p.age++; carnet(S, `Nouvel an ${S.date.slice(0, 4)}. J'ai ${me.age} ans.`, "info"); }
  }
  const ap = apFor(S);
  S.w = { ap, apMax: ap, done: [], talked: {}, missions: me.jail ? [] : genMissions(S), notes: [], results: [], headline: null, events: [] };
  // Événements du mois : suites et promotions d'abord, puis un ou deux événements au hasard.
  for (const f of S.queue.splice(0)) S.w.events.push(f);
  promoChecks(S);
  if (!me.jail) {
    const n = S.w.events.length, want = n >= 2 ? 0 : n === 1 ? (R() < .35 ? 1 : 0) : 1 + (R() < .4 ? 1 : 0);
    for (let i = 0; i < want; i++) { const ev = randomEvent(S); if (ev) S.w.events.push(ev); }
  }
  if (me.stress >= 100) S.w.events.unshift(breakdownEvent(S));
}

/* ---------- Les donneurs d'ordres ---------- */
const GIVER_LABEL = { chain: "Les grands coups", capo: "Ton capo", boss: "Le boss", rue: "La rue", famille: "Les tiens", rival: "L'autre camp", flic: "La police", presse: "La presse", politique: "La mairie", soi: "Pour ton compte" };
function giverOk(S, f) {
  const me = S.me, list = npcs(S).filter(p => p.alive && !p.jail);
  if (f === "capo") return me.rank === 0 || !!capoOf(S);
  if (f === "boss") { const b = bossOf(S); return me.rank >= 2 && !!b && alive(b); }
  if (f === "famille") return list.some(p => GROUP[p.role] === "proches" || p.key === "oncle");
  if (f === "flic") return list.some(p => p.role === "agent");
  if (f === "presse") return list.some(p => p.role === "journaliste");
  if (f === "politique") return list.some(p => p.role === "echevin");
  return true;
}
function findGiver(S, from, m, dist) {
  const me = S.me, list = npcs(S).filter(p => p.alive && !p.jail);
  const near = arr => { const a = arr.filter(p => p.dist === dist); return pick(a.length ? a : arr) || null; };
  switch (from) {
    case "capo": {
      if (me.rank >= 1) return { p: capoOf(S) };
      const fid = pick(DIST_FACTIONS[dist]), c = near(list.filter(p => p.role === "capo" && p.fid === fid));
      return c ? { p: c, fid } : null;
    }
    case "boss": return { p: bossOf(S) };
    case "rue": { const roles = m.gRole ? [m.gRole] : ["bookmaker", "barman", "commercant", "preteur"]; const c = near(list.filter(p => roles.includes(p.role) && p.key !== "oncle")); return c ? { p: c } : null; }
    case "famille": { const fam = list.filter(p => p.role === "famille" || p.key === "oncle"); const c = pick(fam.length ? fam : list.filter(p => p.key === "ami")); return c ? { p: c } : null; }
    case "rival": { const c = near(list.filter(p => p.fid && p.fid !== me.fid && ["soldat", "capo"].includes(p.role))); return c ? { p: c, fid: c.fid } : null; }
    case "flic": { const a = list.filter(p => p.role === "agent"), bought = a.filter(p => p.op >= 20); const c = bought.length && R() < .6 ? pick(bought) : near(a); return c ? { p: c } : null; }
    case "presse": { const c = pick(list.filter(p => p.role === "journaliste")); return c ? { p: c } : null; }
    case "politique": { const c = pick(list.filter(p => p.role === "echevin")); return c ? { p: c } : null; }
  }
  return { p: null };
}
function findTarget(S, type, dist) {
  const list = npcs(S).filter(p => p.alive && !p.jail);
  const street = list.filter(p => GROUP[p.role] === "rue" && p.key !== "oncle");
  let pool = type === "cop" ? list.filter(p => p.role === "agent") : type === "bookmaker" ? list.filter(p => p.role === "bookmaker" && p.dist === dist)
    : type === "judge" ? list.filter(p => p.role === "juge") : type === "journalist" ? list.filter(p => p.role === "journaliste") : street.filter(p => p.dist === dist);
  if (!pool.length) pool = street;
  return pick(pool);
}
function missionDists(S) { const me = S.me; return me.rank === 0 ? [me.home, me.home, me.dist] : [me.home].concat(CONTESTED[me.fid] || []).concat(capoOf(S) ? [capoOf(S).dist] : []); }
function makeInst(S, m, from, dist, extra) {
  const g = from === "soi" ? { p: null } : findGiver(S, from, m, dist); if (!g || (from !== "soi" && !g.p)) return null;
  const inst = Object.assign({ mid: m.id, from, dist, diff: (m.diff || 0) + (R() < .3 ? ri(-1, 2) : 0) }, extra || {});
  if (g.p) inst.gid = g.p.id;
  if (g.fid) inst.giver = g.fid;
  if (m.target) { const t = findTarget(S, m.target, dist); if (!t || t.id === inst.gid) return null; inst.target = t.id; }
  if (m.rival) { const own = S.me.fid || g.fid; const opts = DIST_FACTIONS[dist].filter(f => f !== own); inst.rival = pick(opts.length ? opts : Object.keys(S.factions).filter(f => f !== own)); }
  return inst;
}
function genMissions(S) {
  const me = S.me, out = [], used = new Set(), per = {};
  for (const ch of S.chains) { const inst = chainInst(S, ch); if (inst) out.push(inst); }
  const n = me.rank === 0 ? 6 : 7, dists = missionDists(S);
  const pool = shuffle(C.MISSIONS.filter(m => me.rank >= m.rank[0] && me.rank <= m.rank[1]));
  let count = 0;
  const tryAdd = (m, only) => {
    if (count >= n || used.has(m.id)) return;
    if (m.capoIncome && me.biz.length >= 5) return;
    if (m.side && me.side.some(s => s.mid === m.id)) return;
    const froms = m.from.filter(f => (!only || f === only) && giverOk(S, f) && (per[f] || 0) < (f === "capo" ? 4 : 2));
    if (!froms.length) return;
    const from = pick(froms), inst = makeInst(S, m, from, pick(dists)); if (!inst) return;
    used.add(m.id); per[from] = (per[from] || 0) + 1; out.push(inst); count++;
  };
  // Dès que tu es dans une famille, ton capo te donne au moins deux boulots par mois.
  if (me.rank >= 1) for (const m of pool) { if ((per.capo || 0) >= 2) break; if (m.from.includes("capo")) tryAdd(m, "capo"); }
  for (const m of pool) tryAdd(m);
  // De temps en temps, quelqu'un te propose un grand coup en plusieurs étapes.
  if (S.chains.length < 2 && R() < .4) {
    const cands = C.CHAINS.filter(c => me.rank >= c.rank[0] && me.rank <= c.rank[1] && !S.chains.some(x => x.id === c.id) && !(S.flags["chain_" + c.id] && daysSince(S, S.flags["chain_" + c.id]) < 300) && c.from.some(f => giverOk(S, f)));
    const c = pick(cands);
    if (c) { const from = pick(c.from.filter(f => giverOk(S, f))), inst = makeInst(S, c, from, pick(dists), { chain: c.id, step: 0 }); if (inst) { inst.diff = c.steps[0].diff + (R() < .3 ? ri(-1, 1) : 0); out.push(inst); } }
  }
  return out;
}
function chainDef(id) { return C.CHAINS.find(c => c.id === id); }
function chainInst(S, ch) {
  const c = chainDef(ch.id); if (!c) return null;
  const st = c.steps[ch.step], last = ch.step === c.steps.length - 1;
  if (ch.from === "capo" && S.me.rank >= 1 && capoOf(S)) ch.gid = capoOf(S).id;
  return { mid: c.id, chain: c.id, step: ch.step, from: ch.from, dist: ch.dist, gid: ch.gid, giver: ch.giver, target: ch.target, rival: ch.rival, diff: Math.max(1, st.diff - (last ? Math.round(ch.prep * 1.2) : 0)), prep: ch.prep };
}
function missionDef(inst) {
  if (!inst.chain) return C.MISSIONS.find(x => x.id === inst.mid);
  const c = chainDef(inst.chain), st = c.steps[inst.step], last = inst.step === c.steps.length - 1;
  return Object.assign({ pay: [0, 0], rep: 2 }, st, { id: c.id, chainTitle: c.title, desc: inst.step === 0 ? c.desc + " " + st.desc : st.desc, from: c.from, news: last ? c.news : null, last, nsteps: c.steps.length, reward: c.reward, rival: c.rival, gRole: c.gRole });
}
function missionCtx(S, inst) {
  const m = missionDef(inst), capo = capoOf(S), hf = S.factions[S.me.fid || homeFid(S)];
  const boss = bossOf(S) || (hf && N(S, hf.boss));
  const ctx = { q: districtName(inst.dist), c: capo || "le patron", b: boss || "le boss", f: inst.giver ? S.factions[inst.giver].name : (myFaction(S) ? myFaction(S).name : "la pègre"), rf: inst.rival ? S.factions[inst.rival].name : "la concurrence" };
  if (inst.gid) ctx.g = N(S, inst.gid);
  if (inst.target) ctx.t = N(S, inst.target);
  return { m, ctx };
}
function missionTitle(S, inst) { const { m, ctx } = missionCtx(S, inst); return fill(m.title, ctx); }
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
const PAYX = 1.5, REPX = 1.35, XPX = 1.4;
const OPD = { capo: [-8, -3, 5, 9], boss: [-10, -4, 6, 11], def: [-6, -2, 5, 8] };
const BIZ_NAMES = ["Le Chat Noir", "Chez Rosa", "Le Velvet", "L'Arrière-Boutique", "Le Blue Note", "Le Trèfle", "La Cave", "Le Lanterne", "Le Petit Paris"];
function canMission(S, inst) { const m = missionDef(inst); return !!m && !inst.done && S.w.ap > 0 && !S.me.jail && !(m.cost && S.me.money < m.cost); }
function addSide(S, mid, name, inc, dist) { S.me.side.push({ mid, name, inc: Math.round(inc), dist, since: S.date }); }
function doMission(S, idx, appIdx) {
  const w = S.w, inst = w.missions[idx]; if (!inst || !canMission(S, inst)) return null;
  const { m, ctx } = missionCtx(S, inst), app = m.app[appIdx] || m.app[0], me = S.me;
  w.ap--; inst.done = true;
  const fx = [];
  if (m.cost) { me.money -= m.cost; fx.push(`-${m.cost} $ de mise`); }
  const p = chance(S, inst, app), r = R();
  const grade = r < p * .35 ? 3 : r < p ? 2 : r < p + (1 - p) * .75 ? 1 : 0;
  const key = ["bad", "fail", "ok", "great"][grade];
  const text = fill(pick(m.text[key]), ctx);
  const title = fill(m.chainTitle ? `${m.chainTitle} : ${m.title}` : m.title, ctx);
  const scale = me.rank >= 2 ? 1.4 : 1;
  // Argent, réputation, chaleur
  if (grade >= 2) {
    let pay = ri(m.pay[0], m.pay[1]) * (grade === 3 ? 1.5 : 1) * scale * PAYX;
    const cut = inst.from === "capo" && me.rank >= 1 && me.rank < 3 ? .3 : 0; // la part du capo
    pay = Math.round(pay * (1 - cut));
    if (pay) { me.money += pay; me.stats.earned += pay; fx.push(`+${pay} $${cut ? " (après la part de ton capo)" : ""}`); }
    const rep = Math.max(1, Math.round(m.rep * REPX * (grade === 3 ? 1.5 : 1) * (1 - me.rep / 125))); me.rep = clamp(me.rep + rep, 0, 100); fx.push(`Réputation +${rep}`);
  } else if (grade === 1) { me.rep = clamp(me.rep - 1, 0, 100); fx.push("Réputation -1"); }
  const heat = Math.round(((m.heat || 0) + (app.act && app.act.includes("violence") ? 2 : 0)) * (grade === 0 ? 2.2 : grade === 3 ? .6 : 1));
  if (heat) { me.heat = clamp(me.heat + heat, 0, 100); fx.push(`Police ${heat > 0 ? "+" : ""}${heat}`); }
  // Expérience
  const xp = Math.round(([2, 3, 4, 6][grade] + inst.diff / 4) * XPX);
  addXp(S, app.k, xp); fx.push(`${C.BRANCHES[app.k].label} +${xp} xp`);
  // Celui qui t'a confié le travail
  const g = inst.gid && N(S, inst.gid);
  if (g && g.alive) { const d = (OPD[inst.from] || OPD.def)[grade]; opAdd(S, g, d); fx.push(`${g.first} ${g.last} ${d > 0 ? "+" : ""}${d}`); }
  // Travailler pour l'autre camp, ça finit par se savoir.
  if (inst.from === "rival" && me.rank >= 1 && grade !== 1 && R() < (grade === 0 ? .6 : .25)) { const c = capoOf(S); if (c) { opAdd(S, c, -12); fx.push(`${c.first} ${c.last} l'a appris : -12`); } }
  if (inst.target) {
    const t = N(S, inst.target), bought = m.target === "cop" || m.target === "judge";
    const d = bought ? (grade >= 2 ? 15 : -10) : app.act && (app.act.includes("violence") || app.act.includes("cruaute")) ? -18 : grade >= 2 ? -6 : -10;
    opAdd(S, t, d); fx.push(`${t.first} ${t.last} ${d > 0 ? "+" : ""}${d}`);
    if (bought && grade >= 2) t.tag = "acheté";
    if (m.target === "cop" && grade >= 2) me.heat = clamp(me.heat - 6, 0, 100);
    if (m.target === "judge" && grade >= 2) { S.flags.jugeAchete = S.date; fx.push("Un juge dans ta poche : tes peines de prison seront plus courtes"); }
    if (m.id === "temoin" && grade === 3 && R() < .5) t.dist = "loop";
  }
  if (inst.rival && grade !== 1) {
    const d = m.special === "treve" ? (grade >= 2 ? 10 : -8) : grade === 0 ? -6 : -4;
    for (const q of memberOf(S, inst.rival, ["capo"])) opAdd(S, q, d);
    if (m.special === "treve" && grade >= 2) { S.flags["treve_" + inst.rival] = S.date; fx.push(`Trêve avec ${S.factions[inst.rival].name}`); }
  }
  // Stress selon tes traits
  const st = addStress(S, app.act);
  if (st > 0) fx.push(`Ça te pèse : stress +${st}`); else if (st < 0) fx.push(`Ça te soulage : stress ${st}`);
  // Catastrophe : blessure ou arrestation
  const after = [];
  if (grade === 0) {
    me.stats.bad++;
    if (R() < .12 + me.heat / 300) after.push(arrest_(S, ri(1, 2) + Math.floor(me.heat / 40)));
    else { const dmg = ri(15, 32); me.health = clamp(me.health - dmg, 0, 100); me.stats.wounds++; fx.push(`Blessé : santé -${dmg}`); if (dmg >= 28 && !me.traits.includes("balafre") && R() < .4) { me.traits.push("balafre"); after.push("Il te restera une cicatrice. Désormais, tu es balafré."); } }
  }
  if (grade === 3) me.stats.great++;
  me.stats.missions++;
  // Effets particuliers
  if (m.special === "indic") {
    if (grade >= 2 && R() < .2) { me.rep = clamp(me.rep - 4, 0, 100); fx.push("Des bruits courent sur toi : réputation -4"); }
    if (grade === 0) { me.rep = clamp(me.rep - 6, 0, 100); after.push("Dans la rue, certains te traitent de balance."); }
  }
  if (m.special === "proches" && grade >= 2) { me.stress = clamp(me.stress - 8, 0, 100); fx.push("Tu as aidé les tiens : stress -8"); }
  if (m.special === "campagne" && grade >= 2) { S.flags.echevinAmi = S.date; fx.push("Un ami à la mairie : la police t'oubliera plus vite"); }
  if (m.special === "former" && grade >= 2) { for (const id of me.crew) { const c = N(S, id); if (c && c.alive) { opAdd(S, c, 8); const k = app.k; c.sk[k] = Math.min(20, c.sk[k] + 1); } } fx.push("Tes gars progressent"); }
  if (m.side && grade >= 2) { const inc = ri(m.side.inc[0], m.side.inc[1]) * (grade === 3 ? 1.25 : 1); addSide(S, m.id, fill(m.side.name, ctx), inc, inst.dist); fx.push(`Nouvelle affaire : +${Math.round(inc)} $ par mois`); }
  if (m.capoIncome && grade >= 2) { me.biz.push({ name: pick(BIZ_NAMES) + (me.biz.length ? ` ${me.biz.length + 1}` : ""), dist: inst.dist, lvl: grade === 3 ? 2 : 1 }); fx.push("Nouvel établissement ouvert"); }
  if (m.recruit && grade >= 2) { const nr = npc(S, { eth: R() < .7 ? me.eth : pick(["ita", "irl", "pol", "jew"]), role: "recrue", fid: me.fid, sup: "me", dist: inst.dist, age: ri(17, 23), lvl: grade === 3 ? 7 : 5, op: 40, known: true }); me.crew.push(nr.id); fx.push(`${nr.first} ${nr.last} rejoint ton équipe`); }
  if (m.recruit && grade === 0) after.push("Tu as failli faire entrer un mouchard dans ton équipe.");
  if (inst.chain) { const t = chainProgress(S, inst, m, grade, ctx, fx); if (t) after.push(t); }
  if (me.jail) S.w.ap = 0;
  // Journal
  const head = m.news && m.news[key] ? fill(m.news[key], ctx) : null;
  if (head && (!w.headline || grade === 0)) w.headline = { title: head, mine: true };
  const res = { title, approach: app.label, grade, text, fx, after: after.join(" "), chance: chanceLabel(p)[0], chain: inst.chain ? { step: inst.step + 1, of: m.nsteps } : null };
  w.results.push(res); w.done.push(`mission:${m.id}`);
  carnet(S, `${title} : ${text}${res.after ? " " + res.after : ""}`, key);
  return res;
}
/* Les grands coups : une étape par mois, la préparation rend la dernière plus facile. */
function endChain(S, ch) { S.chains = S.chains.filter(x => x !== ch); S.flags["chain_" + ch.id] = S.date; }
function chainProgress(S, inst, m, grade, ctx, fx) {
  const me = S.me, c = chainDef(inst.chain);
  let ch = S.chains.find(x => x.id === inst.chain);
  if (!ch) { ch = { id: c.id, step: 0, prep: 0, dist: inst.dist, gid: inst.gid, giver: inst.giver, from: inst.from, target: inst.target, rival: inst.rival, started: S.date }; S.chains.push(ch); }
  ch.moved = S.turn; ch.idle = 0; ch.title = ch.title || fill(c.title, ctx);
  if (!m.last) {
    ch.prep += [-1, 0, 1, 2][grade];
    if (grade === 0 && R() < .5) { endChain(S, ch); return "Le coup est éventé : il faut tout abandonner."; }
    ch.step++;
    return `Prochaine étape le mois prochain : ${fill(c.steps[ch.step].title, ctx)}.`;
  }
  endChain(S, ch);
  const rw = m.reward, g = inst.gid && N(S, inst.gid);
  if (grade >= 2) {
    const k = grade === 3 ? 1.5 : 1, cut = inst.from === "capo" && me.rank >= 1 && me.rank < 3 ? .25 : 0;
    const pay = Math.round(ri(rw.pay[0], rw.pay[1]) * k * (me.rank >= 2 ? 1.2 : 1) * (1 - cut));
    if (pay) { me.money += pay; me.stats.earned += pay; fx.push(`Le grand coup rapporte +${pay} $${cut ? " (après la part de ton capo)" : ""}`); }
    const rep = Math.round(rw.rep * k * (1 - me.rep / 140)); me.rep = clamp(me.rep + rep, 0, 100); fx.push(`Réputation +${rep}`);
    if (g && g.alive) { opAdd(S, g, 10); fx.push(`${g.first} ${g.last} +10`); }
    if (rw.side) { const inc = ri(rw.side.inc[0], rw.side.inc[1]) * k; addSide(S, c.id, fill(rw.side.name, ctx), inc, inst.dist); fx.push(`Nouvelle affaire : +${Math.round(inc)} $ par mois`); }
    if (rw.special === "jailRival" && inst.rival) {
      const v = pick(memberOf(S, inst.rival, ["capo"]));
      if (v) { v.jail = ri(8, 14); v.known = true; fx.push(`${v.first} ${v.last} part en prison`); for (const q of memberOf(S, inst.rival, ["boss", "underboss"])) opAdd(S, q, -6); }
    }
    if (rw.special === "echevinAmi") { S.flags.echevinAmi = S.date; if (g) opAdd(S, g, 15); fx.push("Un ami à la mairie : la police t'oubliera plus vite"); }
    me.stats.coups = (me.stats.coups || 0) + 1;
    return "Le grand coup est terminé.";
  }
  if (grade === 0) { me.rep = clamp(me.rep - 3, 0, 100); fx.push("Réputation -3"); }
  return "Des mois de préparation pour rien.";
}
function arrest_(S, months) {
  const me = S.me; if (S.flags.jugeAchete && months > 1) months--;
  me.jail = months; me.jailT = S.turn; me.stats.arrests++; me.heat = clamp(me.heat - 15, 0, 100);
  S.queue.push(interrogationEvent(S));
  S.w.headline = S.w.headline || { title: `Un jeune homme de ${districtName(me.dist)} arrêté et interrogé`, mine: true };
  return `Arrêté. On te garde ${months} mois au moins.`;
}

/* ---------- Actions personnelles ---------- */
const TALKS = {
  verre: { label: "Boire un verre", desc: "Discuter, écouter, se rapprocher.", cost: 3 },
  cadeau: { label: "Faire un cadeau", desc: "Un geste qui ne s'oublie pas.", cost: 0 },
  service: { label: "Rendre un service", desc: "Donner de ton temps et de ta sueur.", cost: 0 },
  conseil: { label: "Demander conseil", desc: "Apprendre de quelqu'un qui en sait plus.", cost: 0 },
};
function giftCost(S) { return S.me.rank >= 2 ? 25 : S.me.rank === 1 ? 10 : 4; }
function canTalk(S, p, kind) {
  if (!alive(p) || S.w.ap <= 0 || S.w.talked[p.id] || S.me.jail) return false;
  if (kind === "verre" && S.me.money < 3) return false;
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
  if (kind === "verre") { me.money -= 3; d = Math.round(3 + inf * .5 + (R() - .3) * 6 - (hostile ? 4 : 0)); me.stress = clamp(me.stress - 3, 0, 100); text = pick(["On a parlé de tout et de rien, et surtout de rien d'important. Mais on a parlé.", "Deux verres de gin de baignoire, une histoire de pêche sur le lac. Il a fini par rire.", "Il m'a raconté sa jeunesse au pays. J'ai écouté, et c'est ce qu'il voulait."]); addXp(S, "influence", 2); }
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
  boxe: { label: "Salle de boxe", desc: "Frapper le sac, encaisser les coups.", k: "muscle", cost: 3 },
  bookmaker: { label: "Arrière-boutique du bookmaker", desc: "Apprendre à compter, à prévoir, à flairer.", k: "business", cost: 3 },
  cercle: { label: "Le cercle de jeu du Levee", desc: "Observer comment parlent ceux qui comptent.", k: "influence", cost: 8 },
  repos: { label: "Souffler", desc: "Dormir, marcher au bord du lac, oublier. Stress et santé.", cost: 0 },
  famille: { label: "Passer du temps avec ta famille", desc: "Un repas, de l'argent pour le loyer. Stress en baisse.", cost: 12 },
  profil: { label: "Te faire discret", desc: "Rester loin des affaires. La police t'oublie un peu.", cost: 0 },
  // Prison
  tenir: { label: "Tenir bon", desc: "Garder la tête froide derrière les barreaux.", cost: 0, jail: true },
  contacts: { label: "Te faire des contacts", desc: "En prison aussi, on se fait des amis utiles.", cost: 0, jail: true },
  avocat: { label: "Payer un avocat", desc: "Un bon avocat raccourcit tout.", cost: 0, jail: true },
};
function avocatCost(S) { return 60 * S.me.jail + 30 * S.me.rank; }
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
  if (a.k) { const n = 9 + Math.round(R() * 4); addXp(S, a.k, n); fx.push(`${C.BRANCHES[a.k].label} +${n} xp`); text = { boxe: "Un mois de sac et de corde à sauter. Le vieux Nolan m'a montré comment rentrer la tête.", bookmaker: "J'ai passé mes après-midi derrière le comptoir, à regarder les cotes bouger et les gens perdre.", cercle: "J'ai payé une partie de cartes pour avoir le droit d'écouter. Les gens importants parlent bas, mais ils parlent." }[k]; }
  if (k === "repos") { me.stress = clamp(me.stress - 22, 0, 100); me.health = clamp(me.health + 12, 0, 100); fx.push("Stress -22", "Santé +12"); text = "Des journées entières sans regarder par-dessus mon épaule."; }
  if (k === "famille") { me.stress = clamp(me.stress - 14, 0, 100); const f = resolveRole(S, "family"); if (f) opAdd(S, f, 8); fx.push("Stress -14"); text = "Le repas du dimanche. On n'a pas parlé de mon travail."; }
  if (k === "profil") { me.heat = clamp(me.heat - 15, 0, 100); me.rep = clamp(me.rep - 1, 0, 100); fx.push("Police -15", "Réputation -1"); text = "J'ai joué l'honnête homme tout le mois. Les flics aussi savent jouer : ils ont fait semblant de me croire."; }
  if (k === "tenir") { me.stress = clamp(me.stress - 10, 0, 100); fx.push("Stress -10"); text = "Les murs suintent, la soupe est froide. Je compte les jours en traits sur le mur."; }
  if (k === "contacts") { me.rep = clamp(me.rep + 3, 0, 100); addXp(S, "influence", 6); fx.push("Réputation +3", "Influence +6 xp"); text = "Un vieux faussaire m'a pris en amitié dans la cour. Il connaît tout le monde, dehors."; }
  if (k === "avocat") { const c = avocatCost(S); me.money -= c; fx.push(`-${c} $`); me.jail = 1; text = "L'avocat a trouvé un vice de procédure. Je sors à la fin du mois."; }
  const res = { title: a.label, text, fx, grade: 2 };
  S.w.results.push(res);
  return res;
}

/* ---------- Événements ---------- */
function helpers(S) {
  const me = S.me;
  return { rank: () => me.rank, skill: k => skill(S, k), has: t => me.traits.includes(t), op: role => { const p = resolveRole(S, role); return p ? p.op : -999; }, age: () => me.age, flag: f => !!S.flags[f], month: () => Number(S.date.slice(5, 7)), since: f => S.flags[f] ? daysSince(S, S.flags[f]) : 9999 };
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
  if (f.unflag) delete S.flags[f.unflag];
  if (f.gamble) { const [p, mult, frac] = f.gamble; const stake = Math.max(1, Math.round(Math.max(0, me.money) * frac)); if (R() < p) { const g = Math.round(stake * (mult - 1)); me.money += g; fx.push(`+${g} $`); txt = "Gagné ! Tu ramasses les billets sous les regards jaloux."; } else { me.money -= stake; fx.push(`-${stake} $`); txt = "Perdu. L'argent change de poche, comme toujours."; } }
  if (f.fight) { const p = clamp(.5 + (skill(S, "muscle") - 9) * .07, .1, .9); if (R() < p) { me.money += f.fight; me.rep = clamp(me.rep + 5, 0, 100); me.health = clamp(me.health - 8, 0, 100); addXp(S, "muscle", 6); fx.push(`+${f.fight} $`, "Réputation +5", "Santé -8"); txt = "Au troisième round, le Polonais est tombé. La cave entière a scandé ton nom."; } else { me.health = clamp(me.health - 20, 0, 100); me.rep = clamp(me.rep + 1, 0, 100); addXp(S, "muscle", 4); fx.push("Santé -20"); txt = "Tu t'es réveillé sur le sol en terre battue. Mais tu t'es relevé, et ça, ils l'ont vu."; } }
  if (f.addiction) { me.drink++; if (me.drink >= 2 && !me.traits.includes("buveur")) { me.traits.push("buveur"); fx.push("Nouveau trait : Buveur"); } }
  if (f.rivalHit) { const rf = Object.values(S.factions).find(x => x.name === ctx.rf); if (rf) S.w.headline = { title: `Enquête : ${rf.name} au cœur du trafic d'alcool, selon nos sources`, mine: false }; }
  if (f.meet) { const p = resolveRole(S, f.meet); if (p) { p.known = true; opAdd(S, p, 6); fx.push(`Nouveau contact : ${p.first} ${p.last}`); } }
  if (f.flee) { if (R() < .6) { txt = "Tu atterris dans la cour voisine et tu disparais dans la ville. Ta famille, elle, a eu droit à toutes les questions."; } else { txt = "Ta cheville cède à l'atterrissage. Ils te ramassent dans la cour."; fx.push(arrest_(S, 1)); } }
  if (f.join) { joinFaction(S, f.join.fid, f.join.capo); fx.push(`Tu rejoins ${S.factions[f.join.fid].name}`); }
  if (f.rankUp) { rankUp(S); fx.push(`Nouveau rang : ${rankLabel(S)}`); }
  if (f.trait) { if (!me.traits.includes(f.trait)) { me.traits.push(f.trait); fx.push(`Nouveau trait : ${C.TRAITS[f.trait].label}`); } }
  if (f.snitch) { me.jail = Math.max(0, me.jail - 1); me.heat = clamp(me.heat - 10, 0, 100); S.flags.balance = S.date; const capo = capoOf(S); if (capo && R() < .5) { opAdd(S, capo, -40); fx.push("Ton capo l'a appris"); } }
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
function joinFaction(S, fid, capoId) { const me = S.me; me.fid = fid; me.capo = capoId; me.rank = 1; me.monthsInRank = 0; S.flags["joined_" + fid] = S.date; carnet(S, `Ce soir, je suis entré dans ${S.factions[fid].name}. Il n'y a pas de cérémonie pour les associés : juste une poignée de main, et un regard qui dit « on te surveille ».`, "rank"); }
function leaveFaction(S) { const me = S.me; me.fid = null; me.capo = null; me.rank = 0; me.monthsInRank = 0; }
function rankUp(S) {
  const me = S.me; me.rank++; me.monthsInRank = 0;
  const boss = bossOf(S); if (boss && me.rank === 2) opAdd(S, boss, 12);
  if (me.rank === 2) carnet(S, `Je suis devenu ${rankLabel(S)}. ${me.fid === "ita" && me.eth === "ita" ? "Une image de saint brûlée dans mes mains, une goutte de sang sur le papier, et le serment : si je trahis, je brûlerai comme ce saint." : "Un serment devant le boss, une poignée de main, et l'enveloppe de chaque mois."} Désormais, on ne me touche plus sans en répondre.`, "rank");
  if (me.rank === 3) {
    const f = myFaction(S), dist = pick([f.home].concat(CONTESTED[me.fid]));
    me.biz.push({ name: pick(["Le Chat Noir", "Chez Rosa", "Le Velvet", "Le Blue Note"]), dist, lvl: 1 });
    for (let i = 0; i < 2; i++) { const nr = npc(S, { eth: R() < .7 ? me.fid === "jew" || me.fid === "pol" || me.fid === "irl" || me.fid === "ita" ? me.fid : me.eth : me.eth, role: "recrue", fid: me.fid, sup: "me", dist, age: ri(19, 28), lvl: 7, op: 35, known: true }); me.crew.push(nr.id); }
    carnet(S, `On m'a confié un speakeasy à ${districtName(dist)} et deux gars. Je suis ${rankLabel(S)}. Chaque mois, un tiers va au boss. Le reste, c'est à moi de le faire grandir.`, "rank");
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
    if (capos.length && !(S.flags.joinAsked && daysSince(S, S.flags.joinAsked) < 55)) {
      S.flags.joinAsked = S.date;
      const ch = capos.slice(0, 3).map(c => ({ label: `Entrer dans ${S.factions[c.fid].name}, avec ${fullName(c)}`, fx: { join: { fid: c.fid, capo: c.id } } }));
      ch.push({ label: "Rester libre encore un peu", fx: {} });
      SPECIAL.join.choices = ch.map(c => Object.assign({ res: c.fx.join ? "Une poignée de main. Te voilà associé." : "Tu gardes ta liberté. Pour combien de temps ?" }, c));
      S.w.events.push({ id: "join", special: true, title: "Une place pour toi", text: capos.length > 1 ? "Ton nom circule. Plusieurs hommes qui comptent veulent te voir travailler pour eux. Une fois entré, on ne change pas de camp sans le payer." : `${fullName(capos[0])}, de ${S.factions[capos[0].fid].name}, t'attend dans sa voiture. « Tu fais du bon travail pour les autres. Viens le faire pour moi. »`, ids: {}, strs: {}, joinChoices: ch.map(c => c.fx), choices: ch.map((c, i) => ({ i, label: c.label, ok: true })) });
    }
  }
  // 1 → 2 : le serment
  const capo = capoOf(S);
  if (me.rank === 1 && capo && me.monthsInRank >= 4 && me.rep >= 35 && capo.op >= 40 && Math.max(me.sk.muscle, me.sk.business, me.sk.influence) >= 8 && !(S.flags.madeAsked && daysSince(S, S.flags.madeAsked) < 55)) {
    S.flags.madeAsked = S.date;
    S.w.events.push({ id: "made", special: true, title: me.fid === "ita" && me.eth === "ita" ? "La cérémonie" : "Le serment", text: me.fid === "ita" && me.eth === "ita" ? `${fullName(capo)} passe te prendre à minuit, sans un mot. Une arrière-salle, des bougies, le boss et ses capos autour d'une table. On te met une image de saint dans les mains, et une allumette.` : me.fid === "ita" ? `${fullName(capo)} te parle franchement : « Tu ne seras jamais affranchi, tu n'es pas Sicilien. Mais le boss veut faire de toi un associé de confiance. C'est le plus haut qu'un étranger puisse aller chez nous. »` : `${fullName(capo)} t'emmène voir le boss. « Tu as fait tes preuves. Tu veux en être, pour de bon ? »`, ids: { capo: capo.id }, strs: {}, choices: SPECIAL.made.choices.map((c, i) => ({ i, label: c.label, ok: true })) });
  }
  // 2 → 3 : ton propre coin
  const boss = bossOf(S);
  if (me.rank === 2 && capo && me.monthsInRank >= 7 && me.rep >= 60 && capo.op >= 55 && boss && boss.op >= 20 && !(S.flags.capoAsked && daysSince(S, S.flags.capoAsked) < 55)) {
    S.flags.capoAsked = S.date;
    S.w.events.push({ id: "capo", special: true, title: "Ton propre coin", text: `${fullName(boss)} te reçoit dans son bureau, au-dessus d'une boulangerie. « Il me faut quelqu'un pour tenir un établissement et deux garçons. On m'a dit ton nom. Un tiers de ce que rapportent tes établissements remonte ici. Le reste, tu le mérites. »`, ids: { capo: capo.id, boss: boss.id }, strs: {}, choices: SPECIAL.capo.choices.map((c, i) => ({ i, label: c.label, ok: true })) });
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
function me_madeText(S) { return `Te voilà ${rankLabel(S)}. Une enveloppe t'attendra chaque mois, et ton nom pèse un peu plus lourd dans la rue.`; }

/* ---------- Fin du mois : le monde avance ---------- */
function pendingEvents(S) { return S.w.events.filter(e => e.answered == null); }
function endTurn(S) {
  if (S.over) return null;
  if (pendingEvents(S).length) return { blocked: true };
  const me = S.me, notes = [];
  // L'argent du mois
  let inc = 0;
  if (me.rank === 2 && !me.jail) { const env = 70 + me.sk.business * 3; inc += env; notes.push(`L'enveloppe du mois : +${env} $.`); }
  if (me.side.length) {
    let s = 0; for (const x of me.side) s += me.jail ? Math.round(x.inc / 2) : x.inc;
    inc += s; notes.push(`Tes petites affaires${me.jail ? " (tournent sans toi)" : ""} : +${s} $.`);
    me.heat = clamp(me.heat + me.side.length, 0, 100);
    if (R() < me.heat / 300) { const x = pick(me.side); me.side = me.side.filter(y => y !== x); notes.push(`La police a fermé une de tes affaires : ${x.name}.`); }
  }
  if (me.rank >= 3 && !me.jail) {
    let b = 0;
    for (const x of me.biz) {
      let g = Math.round(x.lvl * 150 * (1 + skill(S, "business") / 25) * (1 - me.heat / 200));
      if (me.heat >= 45 && R() < me.heat / 300) { g = 0; notes.push(`Descente de police au ${x.name} : rien gagné ce mois-ci.`); me.heat = clamp(me.heat - 5, 0, 100); }
      b += g;
    }
    const crew = me.crew.filter(id => N(S, id) && N(S, id).alive).length * 30;
    const trib = Math.round(Math.max(0, b - crew) / 3);
    if (b) notes.push(`Tes établissements : +${b} $. Tes gars : -${crew} $. Ta part au boss : -${trib} $.`);
    inc += b - crew - trib;
    me.heat = clamp(me.heat + me.biz.length * 2, 0, 100);
  }
  const cost = me.jail ? 0 : me.rank >= 2 ? 45 : me.rank === 1 ? 25 : 12;
  me.money += inc - cost; if (inc > 0) me.stats.earned += inc;
  if (cost) notes.push(`Ta vie ce mois-ci (loyer, habits, tournées) : -${cost} $.`);
  // Corps et tête
  me.health = clamp(me.health + (me.jail ? 8 : 15), 0, 100);
  me.heat = clamp(me.heat - (me.jail ? 14 : 10) - (S.flags.echevinAmi ? 3 : 0), 0, 100);
  if (me.heat >= 50) me.stress = clamp(me.stress + 5, 0, 100);
  if (me.money < 0) { me.stress = clamp(me.stress + 10, 0, 100); notes.push("Tu as des dettes. Ça ronge."); }
  if (me.traits.includes("buveur")) { me.stress = clamp(me.stress - 6, 0, 100); if (R() < .25) me.health = clamp(me.health - 6, 0, 100); }
  me.monthsInRank++;
  if (me.jail && me.jailT !== S.turn) { me.jail--; if (!me.jail) { notes.push("Tu sors de prison. L'air de la rue n'a jamais été aussi bon."); carnet(S, "Libéré. Les portes de la prison se referment derrière moi. Quelqu'un m'attend de l'autre côté de la rue : c'est bon signe, ou très mauvais."); } }
  // Les grands coups qu'on laisse traîner finissent par filer.
  for (const ch of S.chains.slice()) if (ch.moved !== S.turn) { ch.idle = (ch.idle || 0) + 1; if (ch.idle >= 2) { endChain(S, ch); notes.push(`L'occasion est passée : ${ch.title || chainDef(ch.id).title}.`); } }
  // L'opinion revient doucement vers zéro, sauf en famille
  for (const p of npcs(S)) if (p.known && GROUP[p.role] !== "proches" && Math.abs(p.op) > 15 && R() < .6) p.op += p.op > 0 ? -1 : 1;
  const news = worldTick(S);
  // Le journal du mois
  const issue = { date: S.date, turn: S.turn, une: S.w.headline || news.shift() || { title: pick(C.NEWS.city).replace("{n}", ri(1, 3)) }, items: news.slice(0, 6), rumors: rumors(S), mine: S.w.results.map(r => ({ title: r.title, grade: r.grade })), notes };
  S.journal.unshift(issue); if (S.journal.length > 36) S.journal.length = 36;
  // Mort ?
  if (me.health <= 0) { S.over = { date: S.date, why: "Tes blessures ont eu raison de toi." }; carnet(S, "Fin.", "rank"); return { issue, over: S.over }; }
  newTurn(S);
  return { issue };
}
function worldTick(S) {
  const out = [], me = S.me, list = npcs(S);
  const fac = () => pick(Object.keys(S.factions)), dist = () => pick(Object.keys(C.DISTRICTS));
  const say = (cat, ctx) => { const t = pick(C.NEWS[cat]); out.push({ title: t.replace(/\{(\w+)\}/g, (m, k) => ctx[k] != null ? ctx[k] : m), cat }); };
  for (const p of list) if (p.jail && p.alive) p.jail--;
  // Un mois, c'est trois ou quatre semaines de vie de la ville.
  for (let i = 0; i < 3; i++) {
    if (R() < .35) { const d = dist(); say("raid", { q: districtName(d), n: ri(2, 14) }); if (me.fid && DIST_FACTIONS[d].includes(me.fid)) me.heat = clamp(me.heat + 1, 0, 100); }
    // Règlements de comptes : un membre d'une famille tombe
    if (R() < .12) {
      const v = pick(list.filter(p => p.alive && !p.jail && p.fid && ["soldat", "associe", "capo"].includes(p.role) && (p.role !== "capo" || R() < .25)));
      if (v) {
        v.alive = false; v.deadDate = S.date;
        say("kill", { v: fullName(v), q: districtName(v.dist) });
        if (v.known && v.op >= 30) { S.flags.ami_mort = S.date; S.flags.deadName = fullName(v); me.stress = clamp(me.stress + 8, 0, 100); }
        if (v.id === me.capo) newCapoFor(S, v);
        refill(S, v);
      }
    }
    // Arrestations
    if (R() < .1) { const v = pick(list.filter(p => p.alive && !p.jail && p.fid && ["soldat", "capo", "associe"].includes(p.role))); if (v) { v.jail = ri(3, 10); say("arrest", { v: fullName(v) }); if (v.id === me.capo) newCapoFor(S, v); } }
    // Guerre, politique, ville
    if (R() < .12) { const f1 = fac(); const f2 = pick(Object.keys(S.factions).filter(x => x !== f1)); say("war", { f1: S.factions[f1].name, f2: S.factions[f2].name, q: districtName(dist()) }); }
    if (R() < .2) { const p = pick(list.filter(x => ["echevin", "maire", "juge"].includes(x.role))); if (p) say("politics", { p: `${p.first} ${p.last}`, q: districtName(dist()) }); }
    if (R() < .25) say("city", { n: ri(1, 3) });
  }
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
function restore(S) {
  SEQ = Math.max(0, ...Object.keys(S.npcs).map(id => Number(id.slice(1)) || 0));
  // Anciennes sauvegardes (une semaine par tour) : on passe au mois.
  if (!S.v || S.v < 2) {
    const me = S.me;
    S.v = 2; S.turn = Math.round((S.week || 0) / 4.33); S.date = S.date.slice(0, 8) + "01"; delete S.week;
    me.monthsInRank = Math.round((me.weeksInRank || 0) / 4.33); delete me.weeksInRank;
    me.jail = Math.ceil((me.jail || 0) / 4); me.side = me.side || []; S.chains = S.chains || [];
    for (const p of Object.values(S.npcs)) if (p.jail) p.jail = Math.ceil(p.jail / 4);
    const ev = S.w ? S.w.events : [];
    newTurn(S, true); S.w.events = ev.concat(S.w.events.filter(e => !ev.some(x => x.id === e.id)));
  }
  S.chains = S.chains || []; S.me.side = S.me.side || [];
  return S;
}

/* ---------- Résumé ---------- */
function summary(S) {
  const me = S.me;
  return { months: S.turn, years: (S.turn / 12).toFixed(1), rank: rankLabel(S), money: me.money, rep: me.rep, stats: me.stats, friends: npcs(S).filter(p => p.alive && p.known && p.op >= 40).length, enemies: npcs(S).filter(p => p.alive && p.known && p.op <= -30).length };
}

const API = { C, fill, deName, restore, newGame, newTurn, endTurn, endWeek: endTurn, apFor, missionDef, missionTitle, canMission, chainDef, GIVER_LABEL, fmtMonth, doMission, doTalk, doSelf, answer, chance, chanceLabel, missionCtx, canTalk, canSelf, giftCost, avocatCost, TALKS, SELF, skill, xpNeed, rankLabel, fullName, myFaction, capoOf, bossOf, ROLE_LABEL, GROUP, DIST_FACTIONS, districtName, fmtDate, pendingEvents, summary, bestBranch, N };
if (typeof module !== "undefined" && module.exports) module.exports = API; else root.SW = API;
})(typeof window !== "undefined" ? window : globalThis);
