// CDL Manager 2 : moteur (monde, calendrier, joueurs, tactiques, simulation). Aucun accès au DOM.
// Fonctionne dans le navigateur (window.ENGINE) et dans Node (module.exports) pour les tests.
(function (root) {
"use strict";

/* ---------- Outils ---------- */
const R = Math.random;
const rnd = (a, b) => a + R() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.floor(R() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sig = x => 1 / (1 + Math.exp(-x));
const r1 = v => Math.round(v * 10) / 10;
const gauss = () => { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
function wpick(items, w) { let s = 0; for (const x of items) s += Math.max(1e-4, w(x)); let r = R() * s; for (const x of items) { r -= Math.max(1e-4, w(x)); if (r <= 0) return x; } return items[items.length - 1]; }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
let uid = 0;
const newId = p => p + Date.now().toString(36).slice(-4) + (uid++).toString(36) + ri(0, 99);

/* ---------- Dates ---------- */
const DAY = 864e5;
const toDate = s => new Date(s + "T12:00:00Z");
const iso = d => d.toISOString().slice(0, 10);
const addDays = (s, n) => iso(new Date(toDate(s).getTime() + n * DAY));
const dow = s => toDate(s).getUTCDay(); // 0 = dimanche
const MOIS_C = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
function fmtDate(s, long) {
  const d = toDate(s), j = d.getUTCDate(), m = MOIS[d.getUTCMonth()];
  return long ? `${JOURS[d.getUTCDay()]} ${j} ${m} ${d.getUTCFullYear()}` : `${j} ${MOIS_C[d.getUTCMonth()]}`;
}

/* ---------- Constantes de jeu ---------- */
const ROLES = {
  SMG: { label: "SMG", long: "SMG d'entrée", desc: "Ouvre les engagements, entre dans la zone ou sur le site." },
  FSMG: { label: "Flex SMG", long: "Flex SMG", desc: "Prend les flancs, coupe les rotations, joue seul en S&D." },
  AR: { label: "AR", long: "Main AR", desc: "Ancre à longue distance, tient les lignes et le spawn." },
  FAR: { label: "Flex AR", long: "Flex AR", desc: "Couvre, échange les kills, porte l'objectif." },
};
const ROLE_KEYS = ["SMG", "FSMG", "AR", "FAR"];
const ATTRS = [
  { k: "skill", label: "Skill", desc: "Niveau général, base de tous les duels." },
  { k: "ar", label: "AR", desc: "Duels à moyenne et longue distance." },
  { k: "smg", label: "SMG", desc: "Duels rapprochés et entrées." },
  { k: "move", label: "Mouvement", desc: "Slides, sauts, rotations rapides, survie dans les échanges." },
  { k: "util", label: "Utilitaires", desc: "Grenades, fumigènes, équipements tactiques." },
  { k: "crea", label: "Créativité", desc: "Angles inattendus, flancs, snakes en S&D." },
  { k: "clutch", label: "Clutch", desc: "1vX en S&D, fins de Hardpoint serrées." },
  { k: "iq", label: "Lecture de jeu", desc: "Rotations, lecture des spawns, respect du plan." },
];
const MENTAL = [
  { k: "lead", label: "Leadership", desc: "Qualité des appels. Compte surtout pour l'IGL." },
  { k: "tilt", label: "Résistance au tilt", desc: "Garde son niveau après une série de rounds perdus." },
  { k: "conf", label: "Confiance", desc: "Monte avec les bons matchs, baisse avec les mauvais." },
  { k: "stam", label: "Endurance", desc: "Garde son niveau sur les cartes 4 et 5." },
];
const ATTR_KEYS = ATTRS.map(a => a.k);
// Profil d'attributs selon le rôle (écart à la note de base).
const PROFILE = {
  SMG: { skill: 0, ar: -2.2, smg: 2.2, move: 1.8, util: -1, crea: .2, clutch: -.6, iq: -1 },
  FSMG: { skill: 0, ar: -1, smg: 1.4, move: 1, util: -.3, crea: 1.6, clutch: .2, iq: -.2 },
  AR: { skill: 0, ar: 2.2, smg: -2, move: -1.4, util: .4, crea: -.6, clutch: .6, iq: 1 },
  FAR: { skill: 0, ar: 1.2, smg: -.6, move: -.6, util: 1.6, crea: -.2, clutch: .6, iq: 1.2 },
};
// Poids de chaque attribut dans la note du rôle (somme = 1).
const ROLE_W = {
  SMG: { skill: .26, ar: .04, smg: .28, move: .2, util: .04, crea: .06, clutch: .04, iq: .08 },
  FSMG: { skill: .26, ar: .08, smg: .2, move: .14, util: .06, crea: .12, clutch: .06, iq: .08 },
  AR: { skill: .26, ar: .28, smg: .04, move: .06, util: .08, crea: .04, clutch: .1, iq: .14 },
  FAR: { skill: .26, ar: .18, smg: .08, move: .06, util: .14, crea: .06, clutch: .08, iq: .14 },
};
const MODES = { HP: "Hardpoint", SND: "Search & Destroy", HJK: "Hijack" };
const MODE_SHORT = { HP: "HP", SND: "S&D", HJK: "Hijack" };
// Pool CDL 2027 (Modern Warfare 4), Competitive Settings V1.0.
const MAPS = {
  HP: ["Lithium", "Lotus", "Munition", "Reactor U92", "Rooftops", "Sentry"],
  SND: ["Coal", "Lotus", "Munition", "Reactor U92", "Rooftops", "Silkworm"],
  HJK: ["Lithium", "Lotus", "Munition"],
};
const SERIES_MODES = ["HP", "SND", "HJK", "HP", "SND", "HJK", "HP", "SND", "HJK"];

/* Plans de jeu. style = posture affichée sur la carte (agressif / equilibre / prudent).
   beats = le plan adverse que celui-ci contre. */
const PLANS = {
  HP: {
    rotation: { label: "Rotations anticipées", style: "equilibre", beats: "colline", desc: "Deux joueurs partent tôt vers la zone suivante. Gagne les débuts de zone, laisse la zone actuelle plus fragile." },
    colline: { label: "Tenir la zone", style: "prudent", beats: "spawns", desc: "Les quatre jouent autour de la zone tenue. Très solide une fois installé, lent à reprendre." },
    spawns: { label: "Contrôle des spawns", style: "agressif", beats: "rotation", desc: "On pousse loin pour bloquer les réapparitions adverses. Fort mais beaucoup de duels." },
  },
  SND_ATT: {
    rush: { label: "Rush sur un site", style: "agressif", desc: "Les quatre entrent ensemble très tôt. Écrase une défense étalée, se fait piéger par un site chargé." },
    defaut: { label: "Jeu par défaut", style: "equilibre", desc: "On prend des infos partout avant de converger. Peu de risque, peu de surprise." },
    lent: { label: "Jeu lent", style: "prudent", desc: "On joue la montre et on attend la faute. Punit une défense agressive." },
    split: { label: "Split", style: "equilibre", desc: "Deux par chaque côté du site. Casse un site chargé, fragile contre une défense étalée." },
  },
  SND_DEF: {
    etale: { label: "Défense étalée", style: "equilibre", desc: "Un joueur par zone, on tourne sur l'info. Fort contre le jeu lent et le split." },
    stack: { label: "Site chargé", style: "prudent", desc: "Trois joueurs sur un site, on parie dessus. Écrase un rush, perd contre un split." },
    agressif: { label: "Défense agressive", style: "agressif", desc: "On va chercher l'info et les premiers kills. Casse les rushs, se fait punir par le jeu lent." },
  },
  HJK: {
    push: { label: "Push direct", style: "agressif", beats: "intercept", desc: "Le porteur fonce vers la Comm Station, tout le monde pousse devant. Rapide mais exposé." },
    escorte: { label: "Escorte du Spike", style: "equilibre", beats: "push", desc: "Deux joueurs collent au porteur. Le Spike tombe moins souvent." },
    intercept: { label: "Interception", style: "prudent", beats: "escorte", desc: "On tient le centre et on coupe la route vers sa Comm Station." },
  },
};
// Bonus de l'attaque en S&D selon le duel de plans (unités de note).
const SND_MATRIX = {
  rush: { etale: 3, stack: -2.5, agressif: -1.5 },
  defaut: { etale: 0, stack: .8, agressif: .8 },
  lent: { etale: -1.2, stack: .8, agressif: 3 },
  split: { etale: -2.5, stack: 3, agressif: 0 },
};
const PLAN_BONUS = 3.2;

/* ---------- Données ---------- */
let DATA = null;
function setData(d) { DATA = d; }
const rules = () => DATA.rules;

/* ---------- Joueurs ---------- */
function roleNote(p, role) {
  const w = ROLE_W[role || p.role]; let s = 0;
  for (const k of ATTR_KEYS) s += w[k] * p.a[k];
  return s;
}
const note = p => r1(roleNote(p));
function bestRole(p) { return ROLE_KEYS.slice().sort((x, y) => roleNote(p, y) - roleNote(p, x))[0]; }
// Note d'ancienne échelle (≈ 70-95) vers une base sur 20.
const base20 = rating => clamp(12 + (rating - 76) * .33, 5, 19.6);
function makePlayer(o) {
  const role = o.role || pick(ROLE_KEYS);
  const b = o.base;
  const a = {};
  for (const k of ATTR_KEYS) a[k] = clamp(r1(b + PROFILE[role][k] + gauss() * .9), 1, 20);
  // Recale pour que la note du rôle tombe sur la base voulue.
  const d = b - roleNote({ a }, role);
  for (const k of ATTR_KEYS) a[k] = clamp(r1(a[k] + d), 1, 20);
  const m = {};
  for (const x of MENTAL) m[x.k] = clamp(r1(b - 1 + gauss() * 2.2), 3, 20);
  const age = o.age || ri(18, 27);
  const youth = clamp(24 - age, 0, 7);
  const n = roleNote({ a }, role);
  const p = {
    id: newId("p"), name: o.name, nat: o.nat || "US", age, role, igl: false, real: !!o.real,
    a, m, pot: clamp(r1(n + youth * rnd(.25, .6) + rnd(0, .8)), n, 20),
    mast: { HP: ri(55, 80), SND: ri(55, 80), HJK: ri(45, 70) },
    morale: ri(60, 78), form: 0, fatigue: ri(0, 12),
    teamId: o.teamId || null, salary: 0, until: 0, focus: [],
    traits: [], ss: newStats(), car: { maps: 0, k: 0, d: 0, titles: 0, mvp: 0 }, hist: [],
  };
  if (R() < .55) p.traits.push(pick(TRAITS).k);
  if (R() < .25) { const t = pick(TRAITS).k; if (!p.traits.includes(t)) p.traits.push(t); }
  p.salary = salaryAsk(p);
  return p;
}
const newStats = () => ({ maps: 0, k: 0, d: 0, obj: 0, rating: 0, mvp: 0, series: 0 });
const TRAITS = [
  { k: "leader", label: "Leader", desc: "Remonte le moral du groupe après une défaite." },
  { k: "diva", label: "Diva", desc: "Supporte mal le banc et les critiques." },
  { k: "bosseur", label: "Bosseur", desc: "Progresse plus vite à l'entraînement." },
  { k: "streamer", label: "Streamer", desc: "Attire des fans, mais s'entraîne un peu moins." },
  { k: "fragile", label: "Fragile", desc: "Le moral chute vite après une mauvaise série." },
  { k: "clutch", label: "Joueur de clutch", desc: "Encore meilleur quand la pression monte." },
];
const TRAIT = Object.fromEntries(TRAITS.map(t => [t.k, t]));
function salaryAsk(p) {
  const n = roleNote(p);
  let s = 30000 * Math.pow(1.32, n - 11);
  if (p.age <= 21 && p.pot - n > 1.5) s *= 1.15;
  if (p.age >= 28) s *= .88;
  return Math.round(clamp(s, 20000, 480000) / 1000) * 1000;
}
function marketValue(p) {
  const n = roleNote(p);
  const v = salaryAsk(p) * (1.1 + Math.max(0, p.pot - n) * .25) * (p.age <= 22 ? 1.3 : p.age >= 27 ? .7 : 1);
  return Math.round(v / 5000) * 5000;
}
// Note de duel (≈ 70-95) d'un joueur dans un mode, avec sa forme du moment.
function fightRating(p, mode, mapIdx) {
  const a = p.a;
  const dist = mode === "SND" ? .55 : .4; // part des duels à distance
  let s = a.skill * .34 + (a.ar * dist + a.smg * (1 - dist)) * .34 + a.move * .1 + a.iq * .1 + a.util * .06 + a.crea * .06;
  if (mode === "SND") s += (a.clutch - 10) * .05 + (a.crea - 10) * .03;
  // Rôle tenu par un joueur qui n'est pas fait pour : on perd une partie de l'écart.
  s -= Math.max(0, roleNote(p, bestRole(p)) - roleNote(p)) * .5;
  let r = 56 + s * 1.8;
  r += (p.mast[mode] - 65) * .09;
  r += p.form * .6 + (p.morale - 60) * .05 + (p.m.conf - 12) * .12;
  let fat = Math.max(0, p.fatigue - 40) * .08;
  if (mapIdx >= 3) fat += Math.max(0, 12 - p.m.stam) * .25;
  return r - fat;
}

/* ---------- Monde ---------- */
function newGame(data, opts) {
  DATA = data;
  const S = {
    v: 1, season: data.season || 2027, date: "2026-12-05", manager: opts.managerName || "Manager",
    userTeam: null, teams: {}, players: {}, order: [], chOrder: [],
    inbox: [], news: [], results: [], ledger: [], money: 0, fans: 0,
    sponsors: [], staff: {}, facility: 1, calendar: [], qual: null, bracket: null, points: {},
    phase: "season", titles: [], history: [], analysis: {}, pendingMatch: null, lastSeries: null, cIdx: 0,
  };
  const realTeam = (t, div) => {
    const team = { id: t.id, name: t.name, tag: t.tag, color: t.color, prestige: t.prestige, div, roster: [], chem: div === "CDL" ? ri(58, 72) : ri(45, 62), tactics: null, cash: 0 };
    S.teams[t.id] = team;
    (div === "CDL" ? S.order : S.chOrder).push(t.id);
    return team;
  };
  for (const t of data.teams.cdl) {
    const team = realTeam(t, "CDL");
    const roles = pickRoles(t.players.length);
    t.players.forEach((pl, i) => {
      const p = makePlayer({ name: pl.name, nat: pl.nat, base: base20(pl.rating) + rnd(-.3, .3), role: roles[i], teamId: t.id, real: true, age: ri(19, 28) });
      p.until = S.season + ri(0, 2);
      S.players[p.id] = p; team.roster.push(p.id);
    });
    setIgl(S, t.id);
    team.tactics = aiTactics();
  }
  for (const t of data.teams.challengers) {
    const team = realTeam(t, "CH");
    const roles = pickRoles(4);
    for (let i = 0; i < 4; i++) {
      const p = makePlayer({ name: uniqueName(S), base: rnd(8.5, 12.2), role: roles[i], teamId: t.id, age: ri(17, 22), nat: pick(NATS) });
      p.until = S.season + ri(0, 1);
      S.players[p.id] = p; team.roster.push(p.id);
    }
    setIgl(S, t.id);
    team.tactics = aiTactics();
  }
  for (const fa of data.teams.freeAgents) { const p = makePlayer({ name: fa.name, nat: fa.nat, base: base20(fa.rating), real: true, age: ri(21, 29) }); S.players[p.id] = p; }
  for (let i = 0; i < 16; i++) { const p = makePlayer({ name: uniqueName(S), base: rnd(8, 12.5), age: ri(17, 24), nat: pick(NATS) }); S.players[p.id] = p; }
  for (const id of S.order) S.teams[id].cash = 1000000;
  // Équipe du joueur
  const ut = S.teams[opts.teamId];
  if (opts.rename && opts.rename.name) { ut.name = opts.rename.name; ut.tag = (opts.rename.tag || ut.tag).toUpperCase().slice(0, 4); if (opts.rename.color) ut.color = opts.rename.color; }
  S.userTeam = ut.id;
  const rank = prestigeRank(S, ut.id);
  S.money = Math.round((1400000 - rank * 60000) / 1000) * 1000;
  S.fans = Math.round((ut.prestige * ut.prestige * 30) / 1000) * 1000;
  ut.tactics = { HP: "rotation", SND_ATT: "defaut", SND_DEF: "etale", HJK: "escorte", maps: {} };
  S.staff = { coach: makeStaff("coach", 11), analyst: null, psy: null };
  S.objective = objectiveFor(S);
  buildSeason(S);
  welcome(S);
  return S;
}
const NATS = ["US", "US", "US", "US", "US", "CA", "CA", "GB", "GB", "FR", "ES", "AU", "MX", "DE", "NL", "BE"];
function pickRoles(n) { const r = shuffle(["SMG", "FSMG", "AR", "FAR"]); while (r.length < n) r.push(pick(ROLE_KEYS)); return r; }
function prestigeRank(S, id) { return S.order.slice().sort((a, b) => S.teams[b].prestige - S.teams[a].prestige).indexOf(id); }
function fakeName() {
  const n = DATA.names; const r = R();
  if (r < .45) return pick(n.gamertagWords);
  if (r < .8) return pick(n.prefixes) + pick(n.suffixes);
  return pick(n.gamertagWords) + pick(["x", "z", "o", "y", ""]);
}
function uniqueName(S) {
  const used = new Set(Object.values(S.players).map(p => p.name.toLowerCase()));
  for (let i = 0; i < 40; i++) { const n = fakeName(); if (!used.has(n.toLowerCase())) return n; }
  return fakeName() + ri(2, 99);
}
function setIgl(S, tid) {
  const ps = starters(S, tid);
  for (const id of S.teams[tid].roster) S.players[id].igl = false;
  if (!ps.length) return;
  const best = ps.slice().sort((a, b) => (b.m.lead + b.a.iq) - (a.m.lead + a.a.iq))[0];
  best.igl = true;
}
function aiTactics() {
  return {
    HP: wpick(Object.keys(PLANS.HP), k => k === "rotation" ? 2 : 1),
    SND_ATT: wpick(Object.keys(PLANS.SND_ATT), k => k === "defaut" ? 2 : 1),
    SND_DEF: wpick(Object.keys(PLANS.SND_DEF), k => k === "etale" ? 2 : 1),
    HJK: wpick(Object.keys(PLANS.HJK), k => k === "escorte" ? 2 : 1),
    maps: {},
  };
}
function starters(S, tid) { return S.teams[tid].roster.slice(0, 4).map(id => S.players[id]).filter(Boolean); }
function igl(S, tid) { return starters(S, tid).find(p => p.igl) || starters(S, tid)[0]; }
function teamNote(S, tid) {
  const ps = starters(S, tid); if (ps.length < 4) return 0;
  return r1(ps.reduce((s, p) => s + roleNote(p), 0) / 4);
}
function teamRating(S, tid, mode, mapIdx) {
  const ps = starters(S, tid); if (ps.length < 4) return 60;
  let r = ps.reduce((s, p) => s + fightRating(p, mode || "HP", mapIdx || 0), 0) / 4;
  r += (S.teams[tid].chem - 60) * .05;
  // Deux joueurs sur le même rôle se gênent.
  const roles = ps.map(p => p.role); for (const k of ROLE_KEYS) { const c = roles.filter(x => x === k).length; if (c > 1) r -= (c - 1) * 1.2; }
  return r;
}
function execution(S, tid) {
  // Qualité d'exécution d'un plan : leadership de l'IGL et lecture de jeu de l'équipe.
  const g = igl(S, tid); const ps = starters(S, tid);
  if (!g || !ps.length) return .6;
  const iq = ps.reduce((s, p) => s + p.a.iq, 0) / ps.length;
  const coach = tid === S.userTeam ? staffQ(S, "coach") : 12;
  return clamp(.38 + g.m.lead * .02 + iq * .012 + coach * .006, .5, 1.15);
}
function planFor(S, tid, mode, map, side) {
  const t = S.teams[tid].tactics; const key = mode === "SND" ? (side === "def" ? "SND_DEF" : "SND_ATT") : mode;
  return (t.maps && t.maps[`${map}|${key}`]) || t[key];
}

/* ---------- Staff ---------- */
const STAFF = {
  coach: { label: "Head coach", desc: "Accélère la progression à l'entraînement et améliore l'exécution des plans." },
  analyst: { label: "Analyste", desc: "Révèle les plans habituels des adversaires avant chaque match." },
  psy: { label: "Psychologue", desc: "Remonte le moral et la confiance, limite le tilt." },
};
const STAFF_NAMES = ["Accuracy", "Loony", "Mayhem", "ShAnE", "Seany", "Magick", "Clayster", "JKap", "Rambo", "Sender", "Kenny", "Gunless", "Rated", "Chino", "Raven", "Kismetx", "Dylan", "Nastyfox"];
function makeStaff(kind, q) {
  const quality = q || ri(8, 17);
  return { id: newId("s"), kind, name: pick(STAFF_NAMES), q: quality, salary: Math.round((25000 + quality * quality * 650) / 1000) * 1000 };
}
function staffPool(S) {
  if (!S.staffPool || S.staffPool.date !== S.date.slice(0, 7)) {
    const list = [];
    for (const k of Object.keys(STAFF)) for (let i = 0; i < 3; i++) list.push(makeStaff(k));
    S.staffPool = { date: S.date.slice(0, 7), list };
  }
  return S.staffPool.list;
}
function hireStaff(S, sid) {
  const pool = staffPool(S), s = pool.find(x => x.id === sid); if (!s) return false;
  const old = S.staff[s.kind];
  if (old) { money(S, -Math.round(old.salary / 4), "Fonctionnement", `Indemnité de départ : ${old.name}`); }
  S.staff[s.kind] = s; pool.splice(pool.indexOf(s), 1);
  addNews(S, `${s.name} rejoint le staff (${STAFF[s.kind].label}).`);
  return true;
}
function fireStaff(S, kind) { const s = S.staff[kind]; if (!s) return; money(S, -Math.round(s.salary / 4), "Fonctionnement", `Indemnité de départ : ${s.name}`); S.staff[kind] = null; }
const staffQ = (S, k) => (S.staff[k] ? S.staff[k].q : 0);

/* ---------- Calendrier de saison ---------- */
// Dates de la saison 2027 ; les saisons suivantes décalent d'un an.
const SEASON_DATES = {
  majors: [
    { name: "Major I", city: "Dallas", qual: ["01-08", "01-09", "01-15", "01-16", "01-22"], lan: ["02-12", "02-13", "02-14"] },
    { name: "Major II", city: "Birmingham", qual: ["03-05", "03-06", "03-12", "03-13", "03-19"], lan: ["04-02", "04-03", "04-04"] },
    { name: "Major III", city: "Toronto", qual: ["04-23", "04-24", "04-30", "05-01", "05-07"], lan: ["05-21", "05-22", "05-23"] },
    { name: "Major IV", city: "Los Angeles", qual: ["05-28", "05-29", "06-04", "06-05", "06-11"], lan: ["06-18", "06-19", "06-20"] },
  ],
  champs: { name: "Champs", city: "Texas", days: ["07-09", "07-10", "07-11"] },
};
function roundRobin(ids) {
  const a = ids.slice(); if (a.length % 2) a.push(null);
  const n = a.length, out = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs = [];
    for (let i = 0; i < n / 2; i++) { const x = a[i], y = a[n - 1 - i]; if (x && y) pairs.push(r % 2 ? [y, x] : [x, y]); }
    out.push(pairs);
    a.splice(1, 0, a.pop());
  }
  return out;
}
function buildSeason(S) {
  const y = S.season;
  const d = md => `${y}-${md}`;
  const rr = roundRobin(shuffle(S.order.slice()));
  const cal = [];
  SEASON_DATES.majors.forEach((M, mi) => {
    M.qual.forEach((md, r) => cal.push({ date: d(md), type: "qual", major: mi, round: r, pairs: rr[(mi * 5 + r) % rr.length] }));
    M.lan.forEach((md, st) => cal.push({ date: d(md), type: "lan", major: mi, stage: st }));
  });
  SEASON_DATES.champs.days.forEach((md, st) => cal.push({ date: d(md), type: "champs", stage: st }));
  cal.sort((a, b) => a.date < b.date ? -1 : 1);
  S.calendar = cal; S.cIdx = 0;
  S.points = {}; for (const id of S.order) S.points[id] = 0;
  S.majorResults = [];
  for (const p of Object.values(S.players)) { p.ss = newStats(); p.n0 = roleNote(p); }
  S.analysis = S.analysis || {};
}
function eventName(S, e) {
  if (e.type === "champs") return `${SEASON_DATES.champs.name} · ${["Quarts", "Demies", "Finale"][e.stage]}`;
  const M = SEASON_DATES.majors[e.major];
  if (e.type === "qual") return `${M.name} · Qualifs, journée ${e.round + 1}`;
  return `${M.name} (${M.city}) · ${["Quarts", "Demies", "Finale"][e.stage]}`;
}
function nextEvent(S) { return S.calendar[S.cIdx] || null; }

/* ---------- Messagerie ---------- */
function msg(S, m) {
  m.id = newId("m"); m.date = S.date; m.read = false; S.msgSeq = (S.msgSeq || 0) + 1; m.seq = S.msgSeq;
  S.inbox.unshift(m); if (S.inbox.length > 80) S.inbox.length = 80;
  return m;
}
function addNews(S, text) { S.news.unshift({ date: S.date, text }); if (S.news.length > 60) S.news.length = 60; }
function welcome(S) {
  const t = S.teams[S.userTeam];
  msg(S, { from: "Direction", subject: `Bienvenue à ${t.name}`, kind: "board", body: `Le board te confie l'équipe pour la saison ${S.season} sur Modern Warfare 4.\n\nObjectif fixé : ${S.objective.label}.\n\nTon effectif est dans l'onglet Équipe. Règle tes plans de jeu dans Tactiques avant les qualifs du Major I, le ${fmtDate(S.calendar[0].date, true)}.` });
  sponsorOffers(S, 3);
  msg(S, { from: "Staff", subject: "Le staff est incomplet", kind: "staff", body: `Tu n'as qu'un head coach (${S.staff.coach.name}). Un analyste te montrerait les plans habituels des adversaires, un psychologue aiderait le moral. Tout se passe dans Club, onglet Staff.` });
}
function objectiveFor(S) {
  const r = prestigeRank(S, S.userTeam);
  if (r <= 1) return { k: "title", label: "Remporter au moins un Major et finir dans le top 2 du classement", rank: 2 };
  if (r <= 4) return { k: "top4", label: "Finir dans le top 4 du classement CDL", rank: 4 };
  if (r <= 7) return { k: "champs", label: "Se qualifier pour les Champs (top 8)", rank: 8 };
  return { k: "progress", label: "Finir dans la première moitié du classement", rank: 6 };
}
function answer(S, mid, oid) {
  const m = S.inbox.find(x => x.id === mid); if (!m || m.answered || !m.options) return null;
  const o = m.options.find(x => x.id === oid); if (!o) return null;
  m.answered = oid; m.read = true;
  const res = o.fx ? FX[o.fx.k](S, o.fx, m) : null;
  if (res) m.result = res;
  return res;
}
const needsAnswer = m => m.options && !m.answered;
function pending(S) { return S.inbox.filter(needsAnswer); }

/* ---------- Sponsors ---------- */
const SPONSOR_NAMES = ["Voltcore Energy", "Kestrel Gear", "Orbit Bank", "Nimbus VPN", "Apex Seating", "Helix Audio", "Rush Cola", "Vantage Mobile", "Ironclad Peripherals", "Northwind Apparel", "Pulse Nutrition", "Quasar Monitors"];
const SPONSOR_GOALS = [
  { k: "major_top4", label: "Finir dans le top 4 d'un Major", bonus: 1 },
  { k: "major_win", label: "Remporter un Major", bonus: 2.4 },
  { k: "champs", label: "Se qualifier pour les Champs", bonus: 1.3 },
  { k: "fans", label: "Gagner 25 000 fans cette saison", bonus: .9 },
];
function sponsorOffers(S, n) {
  const used = new Set(S.sponsors.map(s => s.name));
  const t = S.teams[S.userTeam];
  const opts = [];
  for (let i = 0; i < n; i++) {
    let name; do name = pick(SPONSOR_NAMES); while (used.has(name)); used.add(name);
    const g = pick(SPONSOR_GOALS);
    const monthly = Math.round((6000 + t.prestige * 150 + rnd(-2000, 3000)) / 1000) * 1000;
    opts.push({ id: "o" + i, label: `${name} · ${fmtMoney(monthly)}/mois`, sub: `Objectif : ${g.label}. Prime : ${fmtMoney(Math.round(monthly * 4 * g.bonus / 1000) * 1000)}.`, fx: { k: "sponsor", name, monthly, goal: g.k, goalLabel: g.label, bonus: Math.round(monthly * 4 * g.bonus / 1000) * 1000 } });
  }
  opts.push({ id: "none", label: "Aucun pour l'instant", sub: "D'autres offres arriveront plus tard." });
  msg(S, { from: "Commercial", subject: "Offres de sponsoring", kind: "sponsor", body: `${S.sponsors.length} emplacement(s) occupé(s) sur 3. Choisis un partenaire : un fixe chaque mois, et une prime si l'objectif est atteint avant la fin de la saison.`, options: opts });
}
function checkSponsorGoals(S, ctx) {
  for (const s of S.sponsors) {
    if (s.done) continue;
    let ok = false;
    if (s.goal === "major_top4" && ctx.majorPlace && ctx.majorPlace <= 4) ok = true;
    if (s.goal === "major_win" && ctx.majorPlace === 1) ok = true;
    if (s.goal === "champs" && ctx.champsQualified) ok = true;
    if (s.goal === "fans" && S.fans - (S.fans0 || S.fans) >= 25000) ok = true;
    if (ok) { s.done = true; money(S, s.bonus, "Sponsors", `Prime ${s.name}`); msg(S, { from: s.name, subject: "Objectif atteint", kind: "sponsor", body: `Objectif rempli : ${s.goalLabel}. La prime de ${fmtMoney(s.bonus)} est versée.` }); }
  }
}

/* ---------- Effets des réponses ---------- */
const FX = {
  sponsor(S, f) {
    if (S.sponsors.length >= 3) return "Tous les emplacements sont pris.";
    S.sponsors.push({ name: f.name, monthly: f.monthly, goal: f.goal, goalLabel: f.goalLabel, bonus: f.bonus, done: false, since: S.date });
    if (S.fans0 == null) S.fans0 = S.fans;
    return `${f.name} rejoint tes partenaires.`;
  },
  morale(S, f) {
    const p = S.players[f.pid]; if (!p) return null;
    p.morale = clamp(p.morale + (f.d || 0), 5, 100);
    if (f.fat) p.fatigue = clamp(p.fatigue + f.fat, 0, 100);
    if (f.team) for (const q of starters(S, S.userTeam)) q.morale = clamp(q.morale + f.team, 5, 100);
    if (f.chem) S.teams[S.userTeam].chem = clamp(S.teams[S.userTeam].chem + f.chem, 10, 100);
    if (f.cost) money(S, -f.cost, f.cat || "Fonctionnement", f.why || "Dépense");
    if (f.fans) S.fans += f.fans;
    return f.text || null;
  },
  team(S, f) {
    for (const q of starters(S, S.userTeam)) { q.morale = clamp(q.morale + (f.morale || 0), 5, 100); q.fatigue = clamp(q.fatigue + (f.fatigue || 0), 0, 100); }
    if (f.chem) S.teams[S.userTeam].chem = clamp(S.teams[S.userTeam].chem + f.chem, 10, 100);
    if (f.cost) money(S, -f.cost, f.cat || "Marketing", f.why || "Dépense");
    if (f.fans) S.fans += f.fans;
    return f.text || null;
  },
  sell(S, f) {
    const p = S.players[f.pid]; const t = S.teams[f.tid]; if (!p || p.teamId !== S.userTeam) return null;
    if (S.teams[S.userTeam].roster.length <= 4) return "Vente impossible : il te faut au moins 4 joueurs.";
    removeFromTeam(S, p); p.teamId = t.id; t.roster.push(p.id); p.until = S.season + 1;
    money(S, f.fee, "Transferts", `Vente de ${p.name} à ${t.name}`);
    addNews(S, `${p.name} quitte ${S.teams[S.userTeam].name} pour ${t.name} (${fmtMoney(f.fee)}).`);
    setIgl(S, S.userTeam);
    return `${p.name} rejoint ${t.name}.`;
  },
  extend(S, f) {
    const p = S.players[f.pid]; if (!p) return null;
    p.salary = f.salary; p.until = S.season + f.years; p.morale = clamp(p.morale + 6, 5, 100);
    return `${p.name} prolonge jusqu'en ${p.until}.`;
  },
  none() { return null; },
};

/* ---------- Finances ---------- */
const CATS = ["Transferts", "Salaires", "Marketing", "Fonctionnement", "Sponsors", "Gains"];
function money(S, amount, cat, label) {
  S.money += amount;
  S.ledger.unshift({ date: S.date, amount, cat, label });
  if (S.ledger.length > 400) S.ledger.length = 400;
}
function payroll(S) {
  const pl = S.teams[S.userTeam].roster.reduce((s, id) => s + S.players[id].salary, 0);
  const st = Object.values(S.staff).filter(Boolean).reduce((s, x) => s + x.salary, 0);
  return { players: pl, staff: st };
}
const FACILITY = [
  null,
  { label: "Appartement d'équipe", desc: "Le strict minimum. Entraînement normal.", cost: 0, upkeep: 4000, train: 1 },
  { label: "Maison Challengers", desc: "Vraie salle de scrim et coin repos. Entraînement +20 %, récupération plus rapide.", cost: 220000, upkeep: 9000, train: 1.2 },
  { label: "Campus de franchise", desc: "Salle de review, salle de sport, studio. Entraînement +40 %, moral en hausse.", cost: 600000, upkeep: 18000, train: 1.4 },
];
function upgradeFacility(S) {
  const nx = FACILITY[S.facility + 1]; if (!nx || S.money < nx.cost) return false;
  money(S, -nx.cost, "Fonctionnement", `Basecamp : ${nx.label}`); S.facility++;
  return true;
}
function marketingCampaign(S) {
  const cost = 40000; if (S.money < cost) return 0;
  money(S, -cost, "Marketing", "Campagne réseaux sociaux");
  const gain = Math.round((6000 + S.teams[S.userTeam].prestige * 60 + rnd(0, 4000)) / 100) * 100;
  S.fans += gain; return gain;
}

/* ---------- Avancer le temps ---------- */
// Avance d'un jour. Retourne { stop, why } : on s'arrête sur un match du joueur, un message à traiter, ou un nouvel événement.
function userMatchToday(S) {
  const e = nextEvent(S); if (!e || e.date !== S.date) return null;
  const p = pairingsFor(S, e).find(x => x.includes(S.userTeam));
  return p ? { e, a: p[0], b: p[1], firstTo: firstToFor(e), label: eventName(S, e) } : null;
}
function firstToFor(e) {
  const f = rules().format;
  if (e.type === "qual") return f.seriesFirstTo;
  if (e.stage === 2) return e.type === "champs" ? f.champsFinalFirstTo : f.majorFinalFirstTo;
  return f.seriesFirstTo;
}
function pairingsFor(S, e) {
  if (e.type === "qual") return e.pairs;
  if (!S.bracket || S.bracket.stage !== e.stage) return [];
  return S.bracket.rounds[e.stage];
}
function continueGame(S, userSeries) {
  // Joue le jour courant si besoin, puis avance jusqu'au prochain arrêt.
  const log = [];
  for (let guard = 0; guard < 400; guard++) {
    if (S.phase !== "season") return { stop: true, why: "offseason", log };
    const seq0 = S.msgSeq || 0;
    const e = nextEvent(S);
    if (e && e.date === S.date) {
      const um = userMatchToday(S);
      if (um && !userSeries) { S.pendingMatch = { a: um.a, b: um.b, firstTo: um.firstTo, label: um.label }; return { stop: true, why: "match", log }; }
      log.push(playEvent(S, e, userSeries)); userSeries = null; S.pendingMatch = null;
      S.cIdx++;
      if (S.phase !== "season") return { stop: true, why: "offseason", log };
      if (log[log.length - 1].user) return { stop: true, why: "result", log };
    }
    nextDay(S);
    if (S.inbox.some(m => m.seq > seq0 && !m.quiet)) return { stop: true, why: "message", log };
  }
  return { stop: true, why: "guard", log };
}
function nextDay(S) {
  S.date = addDays(S.date, 1);
  const wd = dow(S.date);
  const ut = S.teams[S.userTeam];
  // Récupération quotidienne
  for (const id of S.order) for (const pid of S.teams[id].roster) { const p = S.players[pid]; p.fatigue = clamp(p.fatigue - (id === S.userTeam ? 2.2 + S.facility * .6 : 3), 0, 100); }
  // Entraînement du lundi au jeudi
  if (wd >= 1 && wd <= 4) trainDay(S);
  // Le lundi : salaires et marchandising
  if (wd === 1) {
    const pr = payroll(S);
    money(S, -Math.round(pr.players / 52), "Salaires", "Salaires des joueurs");
    if (pr.staff) money(S, -Math.round(pr.staff / 52), "Salaires", "Salaires du staff");
    money(S, -FACILITY[S.facility].upkeep, "Fonctionnement", "Basecamp et frais courants");
    const merch = Math.round(S.fans * .02 / 100) * 100;
    if (merch) money(S, merch, "Gains", "Merch et contenus");
    for (const p of starters(S, S.userTeam)) p.morale = clamp(p.morale + (65 - p.morale) * .06 + staffQ(S, "psy") * .08, 5, 100);
  }
  // Le 1er du mois : sponsors
  if (S.date.endsWith("-01")) for (const s of S.sponsors) money(S, s.monthly, "Sponsors", s.name);
  if (S.date.endsWith("-15") && S.sponsors.length < 3 && R() < .5) sponsorOffers(S, 2);
  maybeEvent(S);
  if (S.money < -150000 && !S.warnedDebt) { S.warnedDebt = true; msg(S, { from: "Direction", subject: "Les finances inquiètent", kind: "board", body: "Le compte est très dans le rouge. Réduis la masse salariale ou trouve des sponsors, sinon le board interviendra." }); }
}
function trainDay(S) {
  const tid = S.userTeam, coach = staffQ(S, "coach"), fac = FACILITY[S.facility].train;
  for (const id of S.teams[tid].roster) {
    const p = S.players[id];
    const focus = p.focus && p.focus.length ? p.focus : autoFocus(p);
    let g = growth(p) * (.55 + coach * .035) * fac;
    if (p.traits.includes("bosseur")) g *= 1.25;
    if (p.traits.includes("streamer")) g *= .85;
    for (const k of focus) p.a[k] = clamp(Math.round((p.a[k] + g / focus.length * rnd(.6, 1.4)) * 1000) / 1000, 1, 20);
    p.fatigue = clamp(p.fatigue + 3, 0, 100);
  }
  // Les équipes IA progressent aussi, plus simplement.
  if (R() < .25) for (const oid of S.order) if (oid !== tid) for (const p of starters(S, oid)) { const k = pick(ATTR_KEYS); p.a[k] = clamp(r1(p.a[k] + growth(p) * .5), 1, 20); }
}
function growth(p) {
  const room = Math.max(0, p.pot - roleNote(p));
  const ageF = p.age <= 20 ? 1 : p.age <= 23 ? .75 : p.age <= 26 ? .4 : .15;
  return (.012 + room * .02) * ageF;
}
function autoFocus(p) {
  const w = ROLE_W[p.role];
  return ATTR_KEYS.slice().sort((x, y) => (w[y] * (20 - p.a[y])) - (w[x] * (20 - p.a[x]))).slice(0, 3);
}
function setFocus(S, pid, keys) { const p = S.players[pid]; if (!p) return; p.focus = keys.filter(k => ATTR_KEYS.includes(k)).slice(0, 3); }

/* ---------- Événements aléatoires ---------- */
const EVENTS = [
  {
    w: 1, when: S => true,
    make(S) {
      const p = pick(S.teams[S.userTeam].roster.slice(4).map(id => S.players[id])); if (!p) return null;
      return { from: p.name, subject: "Je veux jouer", kind: "player", pid: p.id, body: `${p.name} est frustré d'être sur le banc et demande une explication.`, options: [
        { id: "a", label: "Lui promettre sa chance", sub: "Moral +12. Il attendra des minutes.", fx: { k: "morale", pid: p.id, d: 12, text: `${p.name} reprend espoir.` } },
        { id: "b", label: "Lui dire de bosser", sub: "Moral -6, mais le groupe apprécie la fermeté.", fx: { k: "morale", pid: p.id, d: -6, chem: 2, text: "Le message est passé." } },
      ] };
    },
  },
  {
    w: 1.2, when: S => true,
    make(S) {
      return { from: "Médias", subject: "Interview avant le prochain match", kind: "media", body: "Un média CDL te demande ton avis sur ton prochain adversaire.", options: [
        { id: "a", label: "Trash talk", sub: "+3 000 fans, l'équipe est sous pression (moral -3).", fx: { k: "team", fans: 3000, morale: -3, text: "Ta phrase tourne partout sur X." } },
        { id: "b", label: "Rester humble", sub: "Moral +3.", fx: { k: "team", morale: 3, text: "Réponse propre, rien à signaler." } },
        { id: "c", label: "Hype ton équipe", sub: "+1 500 fans, moral +1.", fx: { k: "team", fans: 1500, morale: 1, text: "Les fans adorent." } },
      ] };
    },
  },
  {
    w: .8, when: S => true,
    make(S) {
      return { from: "Joueurs", subject: "Soirée d'équipe ?", kind: "team", body: "Les joueurs proposent une sortie tous ensemble ce week-end.", options: [
        { id: "a", label: "Payer la soirée (8 000 $)", sub: "Cohésion +4, moral +4.", fx: { k: "team", chem: 4, morale: 4, cost: 8000, cat: "Fonctionnement", why: "Sortie d'équipe", text: "Bonne ambiance au Basecamp." } },
        { id: "b", label: "Refuser, on se concentre", sub: "Moral -2, fatigue -5.", fx: { k: "team", morale: -2, fatigue: -5, text: "Week-end calme." } },
      ] };
    },
  },
  {
    w: .9, when: S => S.teams[S.userTeam].roster.length > 4,
    make(S) {
      const mine = S.teams[S.userTeam].roster.map(id => S.players[id]);
      const p = pick(mine); const buyers = S.order.filter(id => id !== S.userTeam && S.teams[id].cash > 200000);
      if (!p || !buyers.length) return null;
      const t = S.teams[pick(buyers)];
      const fee = Math.round(marketValue(p) * rnd(.9, 1.35) / 5000) * 5000;
      return { from: t.name, subject: `Offre pour ${p.name}`, kind: "transfer", pid: p.id, body: `${t.name} propose ${fmtMoney(fee)} pour ${p.name} (note ${note(p)}).`, options: [
        { id: "a", label: `Accepter (${fmtMoney(fee)})`, sub: `${p.name} part immédiatement.`, fx: { k: "sell", pid: p.id, tid: t.id, fee } },
        { id: "b", label: "Refuser", sub: `${p.name} est content qu'on le garde (moral +4).`, fx: { k: "morale", pid: p.id, d: 4 } },
      ] };
    },
  },
  {
    w: .7, when: S => true,
    make(S) {
      const p = starters(S, S.userTeam).find(x => x.until <= S.season && !x.askedExt); if (!p) return null;
      p.askedExt = true;
      const sal = Math.round(salaryAsk(p) * 1.1 / 1000) * 1000;
      return { from: p.name, subject: "Mon contrat", kind: "contract", pid: p.id, body: `${p.name} arrive en fin de contrat cette saison. Son agent demande ${fmtMoney(sal)} par an.`, options: [
        { id: "a", label: `Prolonger 2 ans à ${fmtMoney(sal)}`, sub: "Il reste et son moral monte.", fx: { k: "extend", pid: p.id, salary: sal, years: 2 } },
        { id: "b", label: "On en reparle plus tard", sub: "Moral -5.", fx: { k: "morale", pid: p.id, d: -5 } },
      ] };
    },
  },
  {
    w: .6, when: S => true,
    make(S) {
      const p = pick(starters(S, S.userTeam)); if (!p) return null;
      return { from: "Staff", subject: `${p.name} est épuisé`, kind: "staff", pid: p.id, body: `${p.name} enchaîne les scrims tard le soir et dort peu. Son niveau risque de baisser.`, options: [
        { id: "a", label: "Lui donner deux jours off", sub: "Fatigue -25, moral +3.", fx: { k: "morale", pid: p.id, d: 3, fat: -25, text: `${p.name} souffle un peu.` } },
        { id: "b", label: "Il doit tenir", sub: "Moral -4.", fx: { k: "morale", pid: p.id, d: -4 } },
      ] };
    },
  },
];
function maybeEvent(S) {
  if (R() > .085) return;
  if (pending(S).length >= 2) return;
  const e = wpick(EVENTS.filter(x => x.when(S)), x => x.w); const m = e && e.make(S);
  if (!m) return;
  if (m.subject.endsWith("épuisé")) { const p = S.players[m.pid]; if (p) p.fatigue = clamp(p.fatigue + 20, 0, 100); }
  msg(S, m);
}

/* ---------- Simulation d'une map ---------- */
function mapSpread() { const r = DATA && DATA.rules && DATA.rules.simulation; return (r && r.mapSpread) || 9; }
function createMapSim(S, mode, mapName, ids, plans, mapIdx) {
  const side = i => {
    const tid = ids[i];
    const ps = starters(S, tid);
    const s = {
      id: tid, tag: S.teams[tid].tag, exec: execution(S, tid), timeouts: 0,
      rating: teamRating(S, tid, mode, mapIdx) + gauss() * mapSpread(),
      players: ps.map(p => ({ id: p.id, name: p.name, role: p.role, r: fightRating(p, mode, mapIdx), clutch: p.a.clutch, tilt: p.m.tilt, igl: p.igl, alive: true, dead: 0, k: 0, d: 0, obj: 0, fb: 0, dmg: 0 })),
      plan: plans[i], tac: "equilibre", tilt: 0,
    };
    return s;
  };
  const sim = { mode, map: mapName, sides: [side(0), side(1)], t: 0, done: false, winner: -1, score: [0, 0], mom: [0, 0], events: [], seq: 0, usage: [{}, {}] };
  if (mode === "HP") Object.assign(sim, { hill: 0, hillT: 0, holder: -1, rot: 6, limit: 900 });
  if (mode === "SND") Object.assign(sim, { round: 0, att: R() < .5 ? 0 : 1, rt: 0, planted: false, plantT: 0, site: "A", first: 20, target: 6, planter: null, fb: false, rounds: [] });
  if (mode === "HJK") Object.assign(sim, { x: 50, holder: -1, carrier: null, pause: 6, target: 6, limit: 720 });
  for (const i of [0, 1]) syncStyle(sim, i);
  if (mode === "SND") resetRound(sim);
  return sim;
}
// plan d'un côté : { HP } / { att, def } / { HJK }
function curPlan(sim, i) {
  const p = sim.sides[i].plan;
  if (sim.mode === "SND") return sim.att === i ? p.att : p.def;
  return p.main;
}
function syncStyle(sim, i) {
  const k = curPlan(sim, i);
  const table = sim.mode === "SND" ? (sim.att === i ? PLANS.SND_ATT : PLANS.SND_DEF) : PLANS[sim.mode];
  sim.sides[i].tac = table[k] ? table[k].style : "equilibre";
}
function planEdge(sim) {
  // Avantage de plan pour le côté 0 (en unités de note), multiplié par la qualité d'exécution.
  const A = sim.sides[0], B = sim.sides[1];
  let e = 0;
  if (sim.mode === "SND") {
    const att = sim.att, a = curPlan(sim, att), d = curPlan(sim, 1 - att);
    const v = (SND_MATRIX[a] || {})[d] || 0;
    const ex = v >= 0 ? sim.sides[att].exec : sim.sides[1 - att].exec;
    e = (att === 0 ? v : -v) * ex;
  } else {
    const T = PLANS[sim.mode], a = curPlan(sim, 0), b = curPlan(sim, 1);
    if (T[a] && T[a].beats === b) e = PLAN_BONUS * A.exec;
    else if (T[b] && T[b].beats === a) e = -PLAN_BONUS * B.exec;
  }
  return e;
}
function setPlan(sim, i, key) {
  const s = sim.sides[i];
  if (sim.mode === "SND") { if (sim.att === i) s.plan.att = key; else s.plan.def = key; }
  else s.plan.main = key;
  syncStyle(sim, i);
  const table = sim.mode === "SND" ? (sim.att === i ? PLANS.SND_ATT : PLANS.SND_DEF) : PLANS[sim.mode];
  ev(sim, "info", `${s.tag} passe en « ${table[key].label} ».`, { side: i });
}
function ev(sim, type, text, extra) { sim.events.push(Object.assign({ n: sim.seq++, t: sim.t, type, text }, extra || {})); }
function aliveOf(s) { return s.players.filter(p => p.alive); }
function timeout(sim, i) {
  const s = sim.sides[i]; if (s.timeouts >= 1) return false;
  s.timeouts++; sim.mom[i] = .9; sim.mom[1 - i] = Math.min(0, sim.mom[1 - i]); s.tilt = 0;
  const g = s.players.find(p => p.igl);
  ev(sim, "info", `Temps mort pour ${s.tag}${g ? ` : ${g.name} recadre l'équipe` : ""}.`, { side: i });
  return true;
}
function killerWeight(sim, p) {
  const m = sim.mode;
  const mul = p.role === "SMG" ? (m === "SND" ? 1 : 1.25) : p.role === "FSMG" ? 1.1 : p.role === "AR" ? (m === "SND" ? 1.2 : 1.02) : 1.05;
  return Math.pow(Math.max(1, p.r - 60), 2) * mul;
}
function fight(sim, defSide) {
  const A = sim.sides[0], B = sim.sides[1];
  const aA = aliveOf(A), aB = aliveOf(B);
  if (!aA.length || !aB.length) return -1;
  const styleMod = i => { const t = sim.sides[i].tac; return defSide === i ? (t === "prudent" ? 1.6 : t === "equilibre" ? .8 : 0) : (t === "agressif" ? 1.4 : t === "equilibre" ? .7 : -.4); };
  let d = (A.rating - B.rating) + (sim.mom[0] - sim.mom[1]) + planEdge(sim) + styleMod(0) - styleMod(1) - A.tilt + B.tilt;
  const avg = s => aliveOf(s).reduce((x, p) => x + p.r, 0) / Math.max(1, aliveOf(s).length);
  d += (avg(A) - avg(B)) * .25;
  if (sim.mode === "SND") {
    d += (aA.length - aB.length) * 5;
    // Clutch : le dernier en vie peut se transcender.
    if (aA.length === 1 && aB.length > 1) d += (aA[0].clutch - 11) * .9;
    if (aB.length === 1 && aA.length > 1) d -= (aB[0].clutch - 11) * .9;
  }
  const pA = sig(d / 19);
  const w = R() < pA ? 0 : 1, l = 1 - w;
  const W = sim.sides[w], L = sim.sides[l];
  let n = 1 + (R() < .33 ? 1 : 0) + (R() < .12 ? 1 : 0);
  if (W.tac === "agressif" || L.tac === "agressif") n += R() < .2 ? 1 : 0;
  const killer = wpick(aliveOf(W), p => killerWeight(sim, p));
  let kills = 0;
  for (let i = 0; i < n; i++) {
    const vs = aliveOf(L); if (!vs.length) break;
    let v = sim.near && R() < .85 ? sim.near(killer.id, vs) : pick(vs);
    const car = vs.find(p => p.id === sim.carrier);
    if (car && v !== car && R() < (L.tac === "equilibre" ? .15 : L.tac === "agressif" ? .45 : .3)) v = car;
    kill(sim, killer, v, w); kills++;
  }
  if (R() < .26 && aliveOf(L).length && aliveOf(W).length) {
    const k2 = wpick(aliveOf(L), p => killerWeight(sim, p));
    const v2 = sim.near && R() < .85 ? sim.near(k2.id, aliveOf(W)) : pick(aliveOf(W));
    if (v2) kill(sim, k2, v2, l);
  }
  sim.mom[w] = clamp(sim.mom[w] + .3, -1.5, 1.5); sim.mom[l] = clamp(sim.mom[l] - .2, -1.5, 1.5);
  if (kills >= 3) ev(sim, "big", `${killer.name} sort un ${kills === 3 ? "triple" : "quadruple"} kill !`, { side: w });
  else if (kills === 2) ev(sim, "kill2", `Double kill pour ${killer.name}.`, { side: w });
  return w;
}
function kill(sim, k, v, ws) {
  k.k++; v.d++; v.alive = false; v.dead = sim.t; k.dmg += 100 + ri(0, 60);
  ev(sim, "kill", `${k.name} élimine ${v.name}`, { side: ws, killer: k.id, victim: v.id });
  if (sim.mode === "SND" && !sim.fb) { sim.fb = true; k.fb++; ev(sim, "obj", `Premier sang pour ${k.name}.`, { side: ws }); }
  if (sim.mode === "HJK" && v.id === sim.carrier) { sim.carrier = null; sim.holder = -1; ev(sim, "obj", `${v.name} tombe avec le Data Spike !`, { side: ws }); }
}
function respawn(sim) { for (const s of sim.sides) for (const p of s.players) if (!p.alive && sim.t - p.dead >= 4) p.alive = true; }
function resetRound(sim) {
  for (const s of sim.sides) for (const p of s.players) p.alive = true;
  sim.rt = 0;
  sim.planted = false; sim.plantT = 0; sim.planter = null; sim.fb = false;
  for (const i of [0, 1]) syncStyle(sim, i);
  const ap = curPlan(sim, sim.att), dp = curPlan(sim, 1 - sim.att);
  // Site visé : un site chargé en défense est choisi au hasard ; le rush le trouve une fois sur deux.
  sim.site = R() < .5 ? "A" : "B";
  sim.stackSite = R() < .5 ? "A" : "B";
  sim.first = ap === "rush" ? ri(8, 16) : ap === "lent" ? ri(26, 40) : ri(14, 28);
  if (dp === "agressif") sim.first = Math.max(6, sim.first - 6);
}
function stepMap(sim) {
  if (sim.done) return;
  sim.t++;
  for (const i of [0, 1]) { sim.mom[i] *= .985; sim.sides[i].tilt *= .995; }
  if (sim.mode === "HP") stepHP(sim); else if (sim.mode === "SND") stepSND(sim); else stepHJK(sim);
}
function finishMap(sim, w) { if (sim.done) return; sim.done = true; sim.winner = w; ev(sim, "end", `${sim.sides[w].tag} remporte ${sim.map} (${sim.score[0]}-${sim.score[1]}).`, { side: w }); }
function stepHP(sim) {
  respawn(sim);
  sim.hillT++;
  if (sim.hillT === 45) for (const i of [0, 1]) if (curPlan(sim, i) === "rotation" && R() < .6) ev(sim, "info", `${sim.sides[i].tag} envoie deux joueurs en avance vers P${(sim.hill + 1) % 5 + 1}.`, { side: i });
  if (sim.hillT >= 60) {
    sim.hillT = 0; sim.hill = (sim.hill + 1) % 5; sim.holder = -1; sim.rot = 7;
    // Rotation anticipée : la zone suivante démarre souvent pour l'équipe qui est partie tôt.
    const early = [0, 1].filter(i => curPlan(sim, i) === "rotation");
    if (early.length === 1 && R() < .55 * sim.sides[early[0]].exec) { sim.holder = early[0]; sim.rot = 2; ev(sim, "obj", `${sim.sides[early[0]].tag} est déjà sur P${sim.hill + 1}.`, { side: early[0] }); }
    else ev(sim, "obj", `La zone tourne : P${sim.hill + 1}.`);
  }
  if (sim.rot > 0) { sim.rot--; return; }
  const holdRate = sim.holder >= 0 && curPlan(sim, sim.holder) === "colline" ? .085 : .115;
  const r = sim.holder < 0 ? .32 : holdRate * (sim.sides[1 - sim.holder].tac === "agressif" ? 1.25 : 1);
  if (R() < r) {
    const w = fight(sim, sim.holder);
    if (w >= 0 && w !== sim.holder && aliveOf(sim.sides[w]).length) {
      if (sim.holder >= 0) { ev(sim, "obj", `${sim.sides[w].tag} casse la zone !`, { side: w }); tiltHit(sim, 1 - w, .6); }
      sim.holder = w;
    }
  }
  if (sim.holder >= 0) {
    const on = aliveOf(sim.sides[sim.holder]);
    if (on.length) {
      sim.score[sim.holder]++;
      for (const p of on) p.obj++;
      if (sim.score[sim.holder] >= 250) return finishMap(sim, sim.holder);
    }
  }
  if (sim.t >= sim.limit) finishMap(sim, sim.score[0] >= sim.score[1] ? 0 : 1);
}
function tiltHit(sim, i, v) {
  const s = sim.sides[i];
  const res = s.players.reduce((x, p) => x + p.tilt, 0) / s.players.length;
  s.tilt = clamp(s.tilt + v * (1.4 - res / 20), 0, 4);
}
function stepSND(sim) {
  sim.rt++;
  const att = sim.att, def = 1 - att;
  const A = sim.sides[att], Dd = sim.sides[def];
  const ap = curPlan(sim, att), dp = curPlan(sim, def);
  if (sim.rt === 1) {
    const txt = { rush: `rush sur ${sim.site}`, defaut: "prend des infos partout", lent: "joue lentement", split: `split sur ${sim.site}` }[ap];
    ev(sim, "info", `Round ${sim.round + 1} · ${A.tag} attaque et ${txt}.`, { side: att });
  }
  const aA = aliveOf(A).length, aD = aliveOf(Dd).length;
  const plantFrom = ap === "rush" ? 20 : ap === "lent" ? 55 : 36;
  // Contre un site chargé, le rush tombe sur le stack une fois sur deux.
  if (sim.rt === sim.first && dp === "stack") ev(sim, "info", sim.site === sim.stackSite ? `${Dd.tag} attendait sur ${sim.site} !` : `${Dd.tag} est chargé sur l'autre site.`, { side: sim.site === sim.stackSite ? def : att });
  if (!sim.planted && aA > 0 && sim.rt > plantFrom && R() < .07 + (aA - aD) * .02) {
    sim.planted = true; sim.plantT = sim.rt;
    const pl = wpick(aliveOf(A), p => p.role === "SMG" || p.role === "FSMG" ? 2 : 1);
    pl.obj++; sim.planter = pl.id;
    ev(sim, "obj", `${pl.name} pose la bombe sur ${sim.site}.`, { side: att });
  }
  let rate = .16 * (ap === "rush" ? 1.35 : ap === "lent" ? .8 : 1);
  if (sim.rt >= sim.first && R() < rate) {
    // Bonus ponctuel du site chargé quand il est le bon.
    const saved = Dd.rating;
    if (dp === "stack") Dd.rating += sim.site === sim.stackSite ? 4 : -3;
    fight(sim, sim.planted ? att : def);
    Dd.rating = saved;
  }
  const nA = aliveOf(A).length, nD = aliveOf(Dd).length;
  let w = -1, why = "";
  if (nD === 0) { w = att; why = "élimine toute l'équipe adverse"; }
  else if (nA === 0) { w = def; if (sim.planted) { const df = pick(aliveOf(Dd)); df.obj++; why = `${df.name} désamorce`; } else why = "élimine toute l'équipe adverse"; }
  else if (sim.planted && sim.rt - sim.plantT >= 45) { w = att; why = "fait exploser la bombe"; }
  else if (!sim.planted && sim.rt >= 100) { w = def; why = "tient jusqu'à la fin du temps"; }
  if (w >= 0) {
    if ((w === att && (nA === 1)) || (w === def && nD === 1)) {
      const hero = aliveOf(sim.sides[w])[0];
      if (hero) ev(sim, "big", `Clutch de ${hero.name} !`, { side: w });
    }
    sim.score[w]++;
    sim.rounds.push({ w, att, ap, dp, site: sim.site, planted: sim.planted });
    sim.usage[att][ap] = (sim.usage[att][ap] || 0) + 1;
    ev(sim, "round", `Round ${sim.round + 1} pour ${sim.sides[w].tag} : ${why}.`, { side: w });
    tiltHit(sim, 1 - w, .45); sim.sides[w].tilt *= .7;
    if (sim.score[w] >= sim.target) return finishMap(sim, w);
    sim.round++; sim.att = 1 - sim.att;
    if (sim.round === 6) ev(sim, "info", "Mi-temps : les équipes changent de côté.");
    resetRound(sim);
  }
}
function stepHJK(sim) {
  respawn(sim);
  if (sim.pause > 0) { sim.pause--; return; }
  const def = sim.holder < 0 ? -1 : 1 - sim.holder;
  const pressure = def >= 0 && curPlan(sim, def) === "intercept" ? 1.2 : 1;
  if (R() < (sim.holder < 0 ? .3 : .15 * pressure)) {
    const w = fight(sim, def);
    if (w >= 0 && w !== sim.holder && aliveOf(sim.sides[w]).length) {
      const c = wpick(aliveOf(sim.sides[w]), p => p.role === "SMG" ? 2 : p.role === "FSMG" ? 1.6 : 1);
      ev(sim, "obj", sim.holder < 0 ? `${c.name} (${sim.sides[w].tag}) récupère le Data Spike.` : `${c.name} reprend le Data Spike pour ${sim.sides[w].tag} !`, { side: w });
      sim.holder = w; sim.carrier = c.id;
    }
  }
  if (sim.holder >= 0 && sim.carrier) {
    const sp = { push: 3.1, escorte: 2.3, intercept: 2.0 }[curPlan(sim, sim.holder)] || 2.3;
    sim.x += sim.holder === 0 ? sp : -sp;
    if (sim.x >= 100 || sim.x <= 0) {
      const w = sim.holder;
      const c = sim.sides[w].players.find(p => p.id === sim.carrier);
      if (c) c.obj++;
      sim.score[w]++;
      ev(sim, "round", `Spike livré par ${c ? c.name : sim.sides[w].tag} pour ${sim.sides[w].tag} ! ${sim.score[0]}-${sim.score[1]}.`, { side: w });
      tiltHit(sim, 1 - w, .5);
      if (sim.score[w] >= sim.target) return finishMap(sim, w);
      sim.x = 50; sim.holder = -1; sim.carrier = null; sim.pause = 6;
      for (const sd of sim.sides) for (const p of sd.players) p.alive = true;
    }
  }
  if (sim.t >= sim.limit && sim.score[0] !== sim.score[1]) finishMap(sim, sim.score[0] > sim.score[1] ? 0 : 1);
  else if (sim.t >= sim.limit + 300) finishMap(sim, sim.x < 50 ? 1 : 0);
}
function runMap(sim) { let g = 0; while (!sim.done && g++ < 8000) { aiAdjust(sim); stepMap(sim); } if (!sim.done) finishMap(sim, sim.score[0] >= sim.score[1] ? 0 : 1); return sim; }
// L'IA change parfois de plan quand elle est menée, et prend son temps mort.
function aiAdjust(sim, human) {
  for (const i of [0, 1]) {
    if (human === i) continue;
    const behind = sim.score[1 - i] - sim.score[i];
    const big = sim.mode === "HP" ? behind > 40 : behind >= 2;
    if (!big) continue;
    if (sim.sides[i].timeouts < 1 && R() < .004) timeout(sim, i);
    if (R() < (sim.mode === "SND" ? .004 : .0015)) {
      const table = sim.mode === "SND" ? (sim.att === i ? PLANS.SND_ATT : PLANS.SND_DEF) : PLANS[sim.mode];
      const cur = curPlan(sim, i); const opts = Object.keys(table).filter(k => k !== cur);
      setPlan(sim, i, pick(opts));
    }
  }
}

/* ---------- Séries ---------- */
function seriesPlan(firstTo) {
  const n = firstTo * 2 - 1, used = {}, out = [];
  for (let i = 0; i < n; i++) {
    const m = SERIES_MODES[i]; const pool = MAPS[m].filter(x => !(used[m] || []).includes(x));
    const map = pick(pool.length ? pool : MAPS[m]); (used[m] = used[m] || []).push(map);
    out.push({ mode: m, map });
  }
  return out;
}
function newSeries(S, a, b, firstTo, label) {
  return { a, b, firstTo, label, plan: seriesPlan(firstTo), maps: [], wins: [0, 0], done: false, winner: null, stats: {} };
}
function plansFor(S, tid, mode, map) {
  if (mode === "SND") return { att: planFor(S, tid, "SND", map, "att"), def: planFor(S, tid, "SND", map, "def") };
  return { main: planFor(S, tid, mode, map) };
}
function mapSimFor(S, ser) {
  const m = ser.plan[ser.maps.length];
  return createMapSim(S, m.mode, m.map, [ser.a, ser.b], [plansFor(S, ser.a, m.mode, m.map), plansFor(S, ser.b, m.mode, m.map)], ser.maps.length);
}
function recordMap(S, ser, sim) {
  const startPlans = sim.startPlans || null;
  ser.maps.push({ mode: sim.mode, map: sim.map, score: sim.score.slice(), winner: sim.winner, rounds: sim.rounds || null,
    plans: sim.sides.map(s => s.plan.main || `${s.plan.att}/${s.plan.def}`), start: startPlans });
  ser.wins[sim.winner]++;
  for (const s of sim.sides) for (const p of s.players) {
    const st = ser.stats[p.id] || (ser.stats[p.id] = { k: 0, d: 0, maps: 0, obj: 0, hp: 0, fb: 0, dmg: 0, side: s.id });
    st.k += p.k; st.d += p.d; st.maps++; st.fb += p.fb; st.dmg += p.dmg;
    if (sim.mode === "HP") st.hp += p.obj; else st.obj += p.obj;
  }
  // Analyse : on note le résultat de chaque plan de l'équipe du joueur, par carte.
  const ui = sim.sides.findIndex(s => s.id === S.userTeam);
  if (ui >= 0) {
    const s = sim.sides[ui];
    if (sim.mode === "SND" && sim.rounds) {
      for (const r of sim.rounds) {
        const key = r.att === ui ? `SND_ATT|${r.ap}` : `SND_DEF|${r.dp}`;
        bump(S, `${sim.map}|${key}`, r.w === ui);
      }
    } else bump(S, `${sim.map}|${sim.mode}|${s.plan.main}`, sim.winner === ui);
  }
  if (ser.wins[sim.winner] >= ser.firstTo) { ser.done = true; ser.winner = sim.winner === 0 ? ser.a : ser.b; }
}
function bump(S, key, win) { const a = S.analysis[key] || (S.analysis[key] = { n: 0, w: 0 }); a.n++; if (win) a.w++; }
function simSeries(S, a, b, firstTo, label) {
  const ser = newSeries(S, a, b, firstTo, label);
  while (!ser.done) recordMap(S, ser, runMap(mapSimFor(S, ser)));
  return ser;
}
function matchRating(st) {
  const m = Math.max(1, st.maps);
  return r1(clamp(6 + (st.k - st.d) / m * .35 + st.k / m * .06 + (st.hp || 0) / m * .003 + st.obj / m * .25 + st.fb * .15, 3, 10));
}
function applySeries(S, ser) {
  for (const [pid, st] of Object.entries(ser.stats)) {
    const p = S.players[pid]; if (!p) continue;
    st.rating = matchRating(st);
    p.ss.maps += st.maps; p.ss.k += st.k; p.ss.d += st.d; p.ss.obj += st.obj; p.ss.series++; p.ss.rating += st.rating;
    p.car.maps += st.maps; p.car.k += st.k; p.car.d += st.d;
    p.form = clamp(r1(p.form * .6 + (st.rating - 6.3) * 1.2), -5, 5);
    p.m.conf = clamp(r1(p.m.conf + (st.rating - 6.3) * .25), 3, 20);
    // Maîtrise du mode : on progresse en jouant.
    for (const mp of ser.maps) p.mast[mp.mode] = clamp(p.mast[mp.mode] + .4, 30, 95);
  }
  const best = Object.entries(ser.stats).sort((x, y) => y[1].rating - x[1].rating)[0];
  if (best && S.players[best[0]]) { S.players[best[0]].ss.mvp++; S.players[best[0]].car.mvp++; ser.mvp = best[0]; }
  for (const tid of [ser.a, ser.b]) {
    const won = ser.winner === tid;
    for (const p of starters(S, tid)) {
      let dm = won ? 4 : -4;
      if (!won && p.traits.includes("fragile")) dm -= 3;
      if (!won && starters(S, tid).some(q => q.traits.includes("leader"))) dm += 1.5;
      p.morale = clamp(p.morale + dm, 5, 100);
      p.fatigue = clamp(p.fatigue + 6 + ser.maps.length * 2, 0, 100);
    }
    S.teams[tid].chem = clamp(S.teams[tid].chem + (won ? 1 : -.4), 10, 100);
  }
  if (ser.a === S.userTeam || ser.b === S.userTeam) {
    const won = ser.winner === S.userTeam;
    const gain = won ? ri(1200, 2600) : ri(-400, 300);
    S.fans = Math.max(1000, S.fans + gain);
  }
}

/* ---------- Jouer un jour d'événement ---------- */
function playEvent(S, e, userSeries) {
  const out = { label: eventName(S, e), date: e.date, user: null, others: [] };
  const pairs = pairingsFor(S, e);
  const winners = [];
  if (e.type === "qual" && e.round === 0) S.qual = Object.fromEntries(S.order.map(id => [id, { w: 0, l: 0, md: 0 }]));
  for (const [a, b] of pairs) {
    let ser;
    if ((a === S.userTeam || b === S.userTeam) && userSeries) ser = userSeries;
    else ser = simSeries(S, a, b, firstToFor(e), out.label);
    applySeries(S, ser);
    const res = { label: out.label, date: e.date, a, b, wins: ser.wins.slice(), winner: ser.winner, maps: ser.maps, mvp: ser.mvp, stats: ser.stats };
    S.results.push(res);
    if (a === S.userTeam || b === S.userTeam) { out.user = res; S.lastSeries = res; postMatchMail(S, res); }
    else out.others.push(res);
    winners.push(ser.winner);
    if (e.type === "qual") {
      const w = ser.winner, l = w === a ? b : a, md = Math.abs(ser.wins[0] - ser.wins[1]);
      S.qual[w].w++; S.qual[w].md += md; S.qual[l].l++; S.qual[l].md -= md;
    }
  }
  if (e.type === "qual" && e.round === 4) openMajor(S, e.major);
  if (e.type !== "qual") advanceBracket(S, e, pairs, winners);
  return out;
}
function qualTable(S) {
  const q = S.qual || {};
  return S.order.map(id => ({ id, ...(q[id] || { w: 0, l: 0, md: 0 }) })).sort((x, y) => y.w - x.w || y.md - x.md || S.teams[y.id].prestige - S.teams[x.id].prestige);
}
function openMajor(S, mi) {
  const t = qualTable(S).map(r => r.id);
  const seeds = t.slice(0, 8);
  S.bracket = { kind: "major", major: mi, name: SEASON_DATES.majors[mi].name, seeds, out: t.slice(8), stage: 0, rounds: [[[seeds[0], seeds[7]], [seeds[3], seeds[4]], [seeds[1], seeds[6]], [seeds[2], seeds[5]]]], results: [[], [], []], losers: [[], [], []] };
  const u = seeds.indexOf(S.userTeam);
  msg(S, { from: "CDL", subject: `${SEASON_DATES.majors[mi].name} : ${u >= 0 ? `qualifiés (tête de série ${u + 1})` : "pas qualifiés"}`, kind: "comp", body: u >= 0 ? `${S.teams[S.userTeam].name} jouera le ${SEASON_DATES.majors[mi].name} à ${SEASON_DATES.majors[mi].city}. Quart de finale le ${fmtDate(S.calendar.find(x => x.type === "lan" && x.major === mi).date, true)}.` : `Ton équipe finit ${t.indexOf(S.userTeam) + 1}e des qualifs et ne joue pas la phase finale. Elle marque 0 point CDL sur ce Major.` });
}
function openChamps(S) {
  const t = pointsTable(S).map(r => r.id).slice(0, 8);
  S.bracket = { kind: "champs", name: "Champs", seeds: t, out: [], stage: 0, rounds: [[[t[0], t[7]], [t[3], t[4]], [t[1], t[6]], [t[2], t[5]]]], results: [[], [], []], losers: [[], [], []] };
  const u = t.indexOf(S.userTeam);
  checkSponsorGoals(S, { champsQualified: u >= 0 });
  msg(S, { from: "CDL", subject: u >= 0 ? "Qualifiés pour les Champs !" : "Pas de Champs cette année", kind: "comp", body: u >= 0 ? `${S.teams[S.userTeam].name} est tête de série ${u + 1} des Champs au Texas.` : "Ton équipe ne fait pas partie des 8 meilleures au classement des points CDL." });
}
function advanceBracket(S, e, pairs, winners) {
  const B = S.bracket; if (!B) return;
  const losers = pairs.map(([a, b], i) => winners[i] === a ? b : a);
  B.losers[B.stage] = losers;
  B.stage++;
  if (winners.length > 1) { const nx = []; for (let i = 0; i < winners.length; i += 2) nx.push([winners[i], winners[i + 1]]); B.rounds.push(nx); return; }
  // Finale jouée : classement et points.
  const champ = winners[0];
  const place = {};
  place[champ] = 1; place[losers[0]] = 2;
  const byQual = ids => ids.slice().sort((x, y) => B.seeds.indexOf(x) - B.seeds.indexOf(y));
  byQual(B.losers[1]).forEach((id, i) => place[id] = 3 + i);
  byQual(B.losers[0]).forEach((id, i) => place[id] = 5 + i);
  B.out.forEach((id, i) => place[id] = 9 + i);
  B.done = true;
  if (B.kind === "major") {
    const P = rules().points.CDL, prize = rules().prizes.major;
    for (const id of S.order) { const pl = place[id]; S.points[id] += P[pl - 1] || 0; if (id === S.userTeam && prize[pl - 1]) money(S, prize[pl - 1], "Gains", `${B.name} : ${pl}e place`); }
    S.majorResults.push({ name: B.name, place });
    S.teams[champ].prestige = clamp(S.teams[champ].prestige + 2, 40, 99);
    for (const pid of S.teams[champ].roster) S.players[pid].car.titles++;
    addNews(S, `${S.teams[champ].name} remporte le ${B.name} !`);
    const up = place[S.userTeam];
    if (champ === S.userTeam) S.titles.push(`${B.name} ${S.season}`);
    checkSponsorGoals(S, { majorPlace: up });
    msg(S, { from: "CDL", subject: `${B.name} : ${S.teams[champ].name} titré`, kind: "comp", quiet: true, body: `Ton équipe termine ${up}e et marque ${P[up - 1] || 0} points CDL.` });
    S.bracket = null;
    if (B.major === 3) openChamps(S);
  } else {
    const prize = rules().prizes.champs;
    for (const id of B.seeds) if (id === S.userTeam && prize[place[id] - 1]) money(S, prize[place[id] - 1], "Gains", `Champs : ${place[id]}e place`);
    if (champ === S.userTeam) S.titles.push(`Champs ${S.season}`);
    for (const pid of S.teams[champ].roster) S.players[pid].car.titles++;
    S.champion = champ;
    addNews(S, `${S.teams[champ].name} est champion CDL ${S.season} !`);
    S.bracket = null;
    endSeason(S);
  }
}
function pointsTable(S) {
  return S.order.map(id => ({ id, pts: S.points[id] || 0 })).sort((a, b) => b.pts - a.pts || S.teams[b.id].prestige - S.teams[a.id].prestige);
}
function postMatchMail(S, res) {
  const me = S.userTeam, won = res.winner === me, opp = res.a === me ? res.b : res.a;
  const sc = res.a === me ? res.wins : res.wins.slice().reverse();
  const mvp = res.mvp && S.players[res.mvp];
  msg(S, { from: "Analyste", subject: `${won ? "Victoire" : "Défaite"} ${sc[0]}-${sc[1]} contre ${S.teams[opp].tag}`, kind: "result", quiet: true, series: S.results.length - 1,
    body: `${res.label}.\n${res.maps.map((m, i) => `Map ${i + 1} · ${MODE_SHORT[m.mode]} ${m.map} : ${res.a === me ? m.score.join("-") : m.score.slice().reverse().join("-")}`).join("\n")}\n\nMVP : ${mvp ? `${mvp.name} (${S.teams[mvp.teamId] ? S.teams[mvp.teamId].tag : ""})` : "-"}.` });
}

/* ---------- Marché ---------- */
function removeFromTeam(S, p) { if (!p.teamId) return; const t = S.teams[p.teamId]; t.roster = t.roster.filter(x => x !== p.id); p.teamId = null; }
function buyout(S, p) { if (!p.teamId) return 0; const yrs = Math.max(1, p.until - S.season + 1); return Math.round(marketValue(p) * (.6 + yrs * .35) / 5000) * 5000; }
function interest(S, p, salary, years) {
  // Probabilité que le joueur accepte : salaire proposé, prestige de l'équipe, temps de jeu probable.
  const ut = S.teams[S.userTeam];
  const ask = salaryAsk(p);
  const myStarters = starters(S, S.userTeam);
  const wouldStart = myStarters.length < 4 || roleNote(p) > Math.min(...myStarters.map(q => roleNote(q)));
  let x = (salary / ask - 1) * 6 + (ut.prestige - 75) * .04 + (wouldStart ? .8 : -1.2) + (years >= 3 ? -.3 : 0);
  if (p.teamId && S.teams[p.teamId].prestige > ut.prestige + 8) x -= .8;
  return clamp(sig(x), .02, .97);
}
function makeOffer(S, pid, salary, years) {
  const p = S.players[pid]; const ut = S.teams[S.userTeam];
  if (!p || p.teamId === S.userTeam) return { ok: false, text: "Offre impossible." };
  if (ut.roster.length >= 6) return { ok: false, text: "Ton effectif est complet (6 joueurs). Libère une place d'abord." };
  const fee = buyout(S, p);
  if (S.money < fee + salary * .25) return { ok: false, text: "Pas assez d'argent pour cette opération." };
  if (S.offered && S.offered[pid] === S.date) return { ok: false, text: `${p.name} a déjà répondu aujourd'hui. Reviens demain.` };
  (S.offered = S.offered || {})[pid] = S.date;
  const pr = interest(S, p, salary, years);
  if (R() < pr) {
    if (fee) money(S, -fee, "Transferts", `Rachat de ${p.name}`);
    const from = p.teamId ? S.teams[p.teamId] : null;
    removeFromTeam(S, p);
    p.teamId = ut.id; ut.roster.push(p.id); p.salary = salary; p.until = S.season + years - 1; p.morale = clamp(p.morale + 8, 5, 100);
    if (from) aiRefill(S, from.id);
    addNews(S, `${p.name} signe à ${ut.name}${fee ? ` (${fmtMoney(fee)})` : ""}.`);
    if (starters(S, S.userTeam).length === 4 && !starters(S, S.userTeam).some(q => q.igl)) setIgl(S, S.userTeam);
    return { ok: true, text: `${p.name} accepte : ${fmtMoney(salary)} par an jusqu'en ${p.until}.` };
  }
  const want = Math.round(salaryAsk(p) * rnd(1.05, 1.25) / 1000) * 1000;
  return { ok: false, text: `${p.name} refuse. Son agent parle plutôt de ${fmtMoney(want)} par an.`, counter: want };
}
function release(S, pid) {
  const p = S.players[pid]; if (!p || p.teamId !== S.userTeam) return false;
  if (S.teams[S.userTeam].roster.length <= 4) return false;
  const cost = Math.round(p.salary * .5 * Math.max(1, p.until - S.season + 1) / 1000) * 1000;
  money(S, -cost, "Transferts", `Fin de contrat de ${p.name}`);
  removeFromTeam(S, p); p.until = 0; p.salary = salaryAsk(p);
  if (p.igl) setIgl(S, S.userTeam);
  return cost;
}
function releaseCost(S, pid) { const p = S.players[pid]; return Math.round(p.salary * .5 * Math.max(1, p.until - S.season + 1) / 1000) * 1000; }
function aiRefill(S, tid) {
  const t = S.teams[tid];
  while (t.roster.length < 4) {
    const fa = Object.values(S.players).filter(p => !p.teamId && !p.retired).sort((a, b) => roleNote(b) - roleNote(a));
    const p = fa[0] || makePlayer({ name: uniqueName(S), base: rnd(9, 12), nat: pick(NATS) });
    if (!S.players[p.id]) S.players[p.id] = p;
    p.teamId = tid; t.roster.push(p.id); p.until = S.season + 1; p.salary = salaryAsk(p);
  }
  setIgl(S, tid);
}
function search(S, f) {
  return Object.values(S.players).filter(p => p.teamId !== S.userTeam && !p.retired)
    .filter(p => !f.role || f.role === "all" || p.role === f.role)
    .filter(p => !f.status || f.status === "all" || (f.status === "free" ? !p.teamId : f.status === "cdl" ? p.teamId && S.teams[p.teamId].div === "CDL" : p.teamId && S.teams[p.teamId].div === "CH"))
    .filter(p => !f.maxAge || p.age <= f.maxAge)
    .filter(p => !f.q || p.name.toLowerCase().includes(f.q.toLowerCase()))
    .sort((a, b) => (f.sort === "pot" ? b.pot - a.pot : f.sort === "price" ? (buyout(S, a) + a.salary) - (buyout(S, b) + b.salary) : roleNote(b) - roleNote(a)));
}

/* ---------- Effectif ---------- */
function swapRoster(S, a, b) {
  const t = S.teams[S.userTeam], i = t.roster.indexOf(a), j = t.roster.indexOf(b);
  if (i < 0 || j < 0) return; [t.roster[i], t.roster[j]] = [t.roster[j], t.roster[i]];
  if (!starters(S, S.userTeam).some(p => p.igl)) setIgl(S, S.userTeam);
}
function setRole(S, pid, role) { const p = S.players[pid]; if (p && p.teamId === S.userTeam && ROLES[role]) p.role = role; }
function setCaptain(S, pid) { const t = S.teams[S.userTeam]; for (const id of t.roster) S.players[id].igl = id === pid; }
function setTactic(S, key, val, map) {
  const t = S.teams[S.userTeam].tactics;
  if (map) { if (val) t.maps[`${map}|${key}`] = val; else delete t.maps[`${map}|${key}`]; }
  else t[key] = val;
}
// Ce que l'analyste sait des plans habituels d'un adversaire.
function scoutReport(S, tid) {
  const q = staffQ(S, "analyst"); if (!q) return null;
  const t = S.teams[tid].tactics;
  const sure = q >= 14 ? "sûr" : q >= 10 ? "probable" : "incertain";
  return { sure, HP: t.HP, SND_ATT: t.SND_ATT, SND_DEF: t.SND_DEF, HJK: t.HJK, wrong: q < 10 && R() < .35 };
}

/* ---------- Fin de saison ---------- */
function endSeason(S) {
  S.phase = "offseason";
  const table = pointsTable(S);
  const rank = table.findIndex(r => r.id === S.userTeam) + 1;
  const ok = rank <= S.objective.rank;
  S.history.push({ season: S.season, team: S.teams[S.userTeam].name, rank, pts: S.points[S.userTeam], champion: S.champion, titles: S.titles.filter(t => t.endsWith(S.season)).length });
  msg(S, { from: "Direction", subject: `Bilan de la saison ${S.season}`, kind: "board", body: `Classement final : ${rank}e avec ${S.points[S.userTeam]} points CDL. Objectif : ${S.objective.label}. ${ok ? "Objectif atteint, le board est satisfait." : "Objectif manqué, le board attend mieux la saison prochaine."}\n\nC'est l'intersaison : contrats, recrutement, puis la nouvelle saison.` });
  for (const s of S.sponsors) if (!s.done) msg(S, { from: s.name, subject: "Fin de partenariat", kind: "sponsor", quiet: true, body: `Objectif non atteint : ${s.goalLabel}. Le contrat n'est pas renouvelé.` });
  S.sponsors = S.sponsors.filter(s => s.done).map(s => ({ ...s, done: false }));
}
function nextSeason(S) {
  if (S.phase !== "offseason") return;
  S.season++;
  // Âge, progression d'été, retraites, fins de contrat.
  for (const p of Object.values(S.players)) {
    if (p.retired) continue;
    p.age++;
    const d = p.age <= 22 ? rnd(.1, .7) : p.age <= 26 ? rnd(-.2, .4) : p.age <= 29 ? rnd(-.5, .1) : rnd(-.9, -.1);
    for (const k of ATTR_KEYS) p.a[k] = clamp(r1(p.a[k] + d * rnd(.5, 1.3)), 1, 20);
    // Nouveau jeu : la maîtrise des modes repart en partie à zéro.
    for (const m of Object.keys(p.mast)) p.mast[m] = clamp(Math.round(p.mast[m] * .7 + 18), 30, 90);
    p.form = 0; p.fatigue = 0; p.askedExt = false;
    if (p.age >= 31 && R() < .35 && p.teamId !== S.userTeam) { p.retired = true; removeFromTeam(S, p); }
  }
  for (const p of Object.values(S.players)) {
    if (!p.teamId || p.retired) continue;
    if (p.until < S.season) {
      if (p.teamId === S.userTeam) { msg(S, { from: "Agent", subject: `${p.name} quitte l'équipe`, kind: "contract", body: `Le contrat de ${p.name} est terminé. Il est libre de signer ailleurs.` }); removeFromTeam(S, p); }
      else if (R() < .6) { p.until = S.season + ri(0, 2); }
      else removeFromTeam(S, p);
    }
  }
  for (let i = 0; i < 10; i++) { const p = makePlayer({ name: uniqueName(S), base: rnd(8.5, 12.8), age: ri(17, 20), nat: pick(NATS) }); S.players[p.id] = p; }
  for (const id of S.order.concat(S.chOrder)) if (id !== S.userTeam) aiRefill(S, id);
  for (const id of S.order) if (id !== S.userTeam) S.teams[id].tactics = aiTactics();
  S.date = `${S.season - 1}-12-05`;
  S.phase = "season"; S.champion = null; S.titles = S.titles || []; S.fans0 = S.fans;
  S.objective = objectiveFor(S);
  buildSeason(S);
  msg(S, { from: "Direction", subject: `Saison ${S.season}`, kind: "board", body: `Nouvelle saison, nouveau Call of Duty : la maîtrise des modes repart en partie à zéro.\n\nObjectif : ${S.objective.label}.` });
  if (starters(S, S.userTeam).length < 4) msg(S, { from: "Staff", subject: "Effectif incomplet", kind: "staff", body: "Il te manque des joueurs pour aligner 4 titulaires. Passe par le Marché avant le premier match." });
  sponsorOffers(S, 3);
}

/* ---------- Divers ---------- */
function fmtMoney(n) { const s = Math.round(Math.abs(n)); const t = s >= 1e6 ? (s / 1e6).toFixed(2).replace(/\.?0+$/, "") + " M$" : s >= 1e3 ? Math.round(s / 1e3) + " k$" : s + " $"; return (n < 0 ? "-" : "") + t; }
function flag(code) { if (!code || code.length !== 2) return ""; return String.fromCodePoint(...[...code.toUpperCase()].map(c => 127397 + c.charCodeAt(0))); }
const seasonDelta = p => r1(roleNote(p) - (p.n0 == null ? roleNote(p) : p.n0));

const API = {
  setData, newGame, continueGame, nextSeason, nextEvent, eventName, userMatchToday, fmtDate, addDays, dow,
  newSeries, mapSimFor, recordMap, createMapSim, stepMap, runMap, aiAdjust, setPlan, curPlan, timeout, simSeries, applySeries,
  starters, teamNote, teamRating, roleNote, note, bestRole, fightRating, salaryAsk, marketValue, buyout, interest, makeOffer, release, releaseCost,
  search, swapRoster, setRole, setCaptain, setTactic, planFor, scoutReport, setFocus, autoFocus,
  answer, pending, needsAnswer, qualTable, pointsTable, payroll, staffPool, hireStaff, fireStaff, upgradeFacility, marketingCampaign, matchRating,
  fmtMoney, flag, seasonDelta, aliveOf,
  ROLES, ROLE_KEYS, ATTRS, MENTAL, MODES, MODE_SHORT, MAPS, PLANS, TRAIT, STAFF, FACILITY, CATS, SEASON_DATES,
};
if (typeof module !== "undefined" && module.exports) module.exports = API; else root.ENGINE = API;
})(typeof window !== "undefined" ? window : this);
