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

/* ---------- Réglages tactiques personnalisés (0 à 4, 2 = équilibré) ---------- */
const SETTINGS = {
  agr: { label: "Agressivité", levels: ["Très prudents", "Prudents", "Équilibrés", "Agressifs", "Très agressifs"], desc: "Jusqu'où les joueurs avancent et vont chercher les duels." },
  tempo: { label: "Rythme", levels: ["Très lent", "Lent", "Normal", "Rapide", "Très rapide"], desc: "Hardpoint : quand on part vers la zone suivante. S&D : quand l'attaque se lance." },
  util: { label: "Grenades", levels: ["Très peu", "Peu", "Normal", "Beaucoup", "Énormément"], desc: "À quelle fréquence on lance des grenades avant d'entrer." },
  spread: { label: "Placement", levels: ["Très groupés", "Groupés", "Normal", "Écartés", "Très écartés"], desc: "Groupés : on se trade facilement. Écartés : on couvre plus d'angles." },
  setup: { label: "Tenue de zone", levels: ["Les 4 dans la zone", "3 dans la zone", "Mixte", "Autour de la zone", "Une ancre seule dedans"], desc: "Hardpoint : combien de joueurs restent dans la zone une fois prise.", modes: ["HP"] },
  regroup: { label: "Casser une zone", levels: ["Chacun y va", "Dès 2 joueurs", "Dès 3 joueurs", "À 4", "On attend longtemps"], desc: "Hardpoint : combien de joueurs on attend avant d'attaquer une zone adverse.", modes: ["HP"] },
  lurk: { label: "Lurker", levels: ["Aucun", "Rarement", "Parfois", "Souvent", "Toujours"], desc: "S&D attaque : un joueur part seul par l'autre côté pour prendre à revers.", modes: ["SND"] },
  site: { label: "Site visé", levels: ["Toujours A", "Plutôt A", "Au feeling", "Plutôt B", "Toujours B"], desc: "S&D attaque : où l'équipe va poser la bombe.", modes: ["SND"] },
  rotate: { label: "Rotation en défense", levels: ["Personne ne bouge", "Lente", "Normale", "Rapide", "Tout le monde fonce"], desc: "S&D défense : vitesse à laquelle on rejoint le site attaqué.", modes: ["SND"] },
};
const SET_KEYS = { HP: ["agr", "tempo", "util", "spread", "setup", "regroup"], SND: ["agr", "tempo", "util", "spread", "lurk", "site", "rotate"], HJK: ["agr", "tempo", "util", "spread"] };
const INSTR_ROLES = {
  auto: { label: "Selon son arme", desc: "SMG en entry ou flank, AR en ancre ou soutien." },
  entry: { label: "Entry", desc: "Ouvre les duels, entre en premier.", attrs: ["move", "smg", "skill"] },
  anchor: { label: "Ancre", desc: "Tient une position, ne lâche rien.", attrs: ["iq", "ar", "clutch"] },
  lurk: { label: "Lurker", desc: "Seul sur les côtés, prend à revers.", attrs: ["crea", "move", "clutch"] },
  support: { label: "Soutien", desc: "Couvre les autres, trade et lance les grenades.", attrs: ["util", "iq", "ar"] },
};
const INSTR_SLOT = { entry: "entry", anchor: "long", lurk: "flank", support: "support" };
const RISK = ["Prudent", "Normal", "Agressif"];
const LANES = { auto: "Libre", top: "Haut", mid: "Milieu", bot: "Bas" };
function defaultSet(mode) { const o = {}; for (const k of SET_KEYS[mode]) o[k] = 2; return o; }
function aiSet(mode) {
  const o = defaultSet(mode);
  // Chaque équipe a une identité : au moins deux traits marqués (c'est ce qu'on peut contrer).
  const keys = shuffle(["agr", "tempo", "util", "spread"]);
  keys.forEach((k, i) => { o[k] = i < 2 ? (R() < .5 ? ri(0, 1) : ri(3, 4)) : clamp(2 + Math.round(gauss() * .9), 0, 4); }); if (mode === "HP") { o.setup = ri(0, 3); o.regroup = ri(1, 3); } if (mode === "SND") { o.lurk = ri(0, 3); o.site = 2; o.rotate = ri(1, 3); } return o; }
// Rend une équipe complète côté tactiques (anciennes sauvegardes, nouvelles équipes).
function ensureTactics(S, t) {
  t.set = t.set || {}; for (const m of ["HP", "SND", "HJK"]) { if (!t.set[m]) t.set[m] = t.id === S.userTeam ? defaultSet(m) : aiSet(m); for (const k of SET_KEYS[m]) if (t.set[m][k] == null) t.set[m][k] = 2; }
  t.instr = t.instr || {}; t.fam = t.fam || { HP: .8, SND: .8, HJK: .8 }; t.presets = t.presets || [];
}
// Familiarité : changer beaucoup de réglages d'un coup demande du temps pour être bien exécuté.
function setSetting(S, mode, key, v) {
  const t = S.teams[S.userTeam]; ensureTactics(S, t);
  const old = t.set[mode][key]; v = clamp(Math.round(v), 0, 4); if (old === v) return;
  t.set[mode][key] = v; t.fam[mode] = clamp(t.fam[mode] - Math.abs(v - old) * .035, .35, 1);
}
function setInstr(S, pid, o) { const t = S.teams[S.userTeam]; ensureTactics(S, t); t.instr[pid] = Object.assign({ role: "auto", risk: 1, lane: "auto" }, t.instr[pid] || {}, o); t.fam.HP = clamp(t.fam.HP - .02, .35, 1); t.fam.SND = clamp(t.fam.SND - .02, .35, 1); t.fam.HJK = clamp(t.fam.HJK - .02, .35, 1); }
// Adéquation joueur / consigne : un entry lent ou un lurker sans créativité perd en efficacité.
function instrFit(p, role) {
  const R0 = INSTR_ROLES[role]; if (!R0 || !R0.attrs) return 0;
  const avg = ATTR_KEYS.reduce((s, k) => s + p.a[k], 0) / ATTR_KEYS.length;
  const v = R0.attrs.reduce((s, k) => s + p.a[k], 0) / R0.attrs.length;
  return clamp((v - avg) / 3, -1, 1);
}
// Qui bat qui (réglages) : valeur positive = avantage pour l'équipe i.
const tr = v => ((v == null ? 2 : v) - 2) / 2;
function styleEdge(si, sj) {
  const f = (a, b) => .55 * tr(a.agr) * tr(b.spread)        // l'agressivité punit les équipes écartées (joueurs isolés)
    - .55 * tr(a.spread) * tr(b.agr)                           // les équipes groupées se tradent contre l'agressivité
    - .5 * tr(a.util) * tr(b.spread)                           // les grenades punissent les équipes groupées
    + .5 * tr(a.spread) * tr(b.util)                           // écartés, les grenades font moins mal
    - .45 * tr(a.tempo) * tr(b.agr)                            // le rythme rapide surprend les équipes prudentes
    + .45 * tr(a.agr) * tr(b.tempo)                            // l'agressivité casse un rythme rapide désorganisé
    + (a.setup != null && b.agr != null ? .4 * tr(a.setup) * tr(b.agr) - .4 * tr(b.util) * -tr(a.setup) : 0); // hors zone contre les casseurs agressifs ; grenades contre une zone pleine
  return f(si, sj) - f(sj, si);
}
// Meilleure réponse aux réglages connus d'un adversaire (pour le rapport d'analyse).
function counterSet(mode, opp) {
  let best = null, bv = -9;
  const keys = ["agr", "tempo", "util", "spread"];
  const rec = (i, cur) => {
    if (i === keys.length) { const c = Object.assign({}, defaultSet(mode), cur); if (mode === "HP") c.setup = opp.agr >= 3 ? 3 : 1; const v = styleEdge(c, opp) - Object.values(cur).reduce((s, x) => s + Math.abs(x - 2), 0) * .01; if (v > bv) { bv = v; best = c; } return; }
    for (let v = 0; v <= 4; v++) rec(i + 1, Object.assign({}, cur, { [keys[i]]: v }));
  };
  rec(0, {});
  return { set: best, edge: bv };
}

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
  let fat = Math.max(0, p.fatigue - 60) * .06;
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
  ensureAll(S);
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
  for (const p of Object.values(S.players)) { p.ss = newStats(); p.n0 = roleNote(p); p.scrim = null; }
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
  sellYouth(S, f) {
    const p = S.players[f.pid]; const t = S.teams[f.tid]; const ac = acOfPlayer(S, f.pid);
    if (!p || !ac || p.teamId !== ac.id || !t) return "Ce joueur n'est plus dans ton académie.";
    removeFromTeam(S, p); p.teamId = t.id; t.roster.push(p.id); p.until = S.season + 2; p.listed = false; p.salary = salaryAsk(p);
    money(S, f.fee, "Transferts", `Vente de ${p.name} à ${t.name}`);
    addNews(S, `${p.name} quitte ${ac.name} pour ${t.name} (${fmtMoney(f.fee)}).`);
    return `${p.name} rejoint ${t.name}.`;
  },
  extend(S, f) {
    const p = S.players[f.pid]; if (!p) return null;
    p.salary = f.salary; p.until = S.season + f.years; p.morale = clamp(p.morale + 6, 5, 100);
    return `${p.name} prolonge jusqu'en ${p.until}.`;
  },
  // Effet générique des événements : équipe, joueur, argent, fans, cohésion, maîtrise, patch, pari.
  mix(S, f) {
    if (f.gamble) { const g = R() < f.gamble.p ? f.gamble.win : f.gamble.lose; return FX.mix(S, Object.assign({}, g)); }
    const ut = S.teams[S.userTeam], st = starters(S, S.userTeam);
    const applyP = (p, e) => {
      if (!p || !e) return;
      if (e.morale) p.morale = clamp(p.morale + e.morale, 5, 100);
      if (e.fatigue) p.fatigue = clamp(p.fatigue + e.fatigue, 0, 100);
      if (e.form) p.form = clamp(p.form + e.form, -3, 3);
      if (e.mast) for (const [m, v] of Object.entries(e.mast)) p.mast[m] = clamp(p.mast[m] + v, 30, 95);
      if (e.salary) p.salary = Math.round(p.salary * (1 + e.salary) / 1000) * 1000;
    };
    if (f.team) for (const p of st) applyP(p, f.team);
    if (f.pid) applyP(S.players[f.pid], f.player);
    if (f.pid2) applyP(S.players[f.pid2], f.player2);
    if (f.chem) ut.chem = clamp(ut.chem + f.chem, 10, 100);
    if (f.money) money(S, f.money, f.cat || (f.money > 0 ? "Gains" : "Fonctionnement"), f.why || "Événement");
    if (f.fans) S.fans = Math.max(1000, S.fans + f.fans);
    if (f.meta) S.meta = { season: S.season, w: Object.assign({}, (S.meta && S.meta.season === S.season && S.meta.w) || {}, f.meta) };
    if (f.sign) { const p = S.players[f.sign]; if (p && !p.teamId && ut.roster.length < 6) { p.teamId = ut.id; ut.roster.push(p.id); p.salary = f.salaryAmt || salaryAsk(p); p.until = S.season; addNews(S, `${p.name} signe à ${ut.name}.`); } else return "Signature impossible (effectif complet ou joueur déjà parti)."; }
    if (f.news) addNews(S, f.news);
    return f.text || null;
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
  const ut = S.teams[S.userTeam];
  const pl = ut.roster.concat(...userAcademies(S).map(a => a.roster)).reduce((s, id) => s + S.players[id].salary, 0);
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
function continueGame(S, userSeries, opts) {
  // Joue le jour courant si besoin, puis avance d'un jour (oneDay) ou jusqu'au prochain arrêt.
  const log = [], oneDay = opts && opts.oneDay;
  ensureAll(S);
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
    if (oneDay) return { stop: true, why: "day", log };
    // En avance rapide, on s'arrête aussi le jour d'un match.
    if (userMatchToday(S)) { const um = userMatchToday(S); S.pendingMatch = { a: um.a, b: um.b, firstTo: um.firstTo, label: um.label }; return { stop: true, why: "match", log }; }
  }
  return { stop: true, why: "guard", log };
}
function nextDay(S) {
  S.date = addDays(S.date, 1);
  const wd = dow(S.date);
  const ut = S.teams[S.userTeam];
  S.today = { date: S.date, items: [] };
  // Récupération quotidienne
  for (const id of S.order) for (const pid of S.teams[id].roster) { const p = S.players[pid]; p.fatigue = clamp(p.fatigue - (id === S.userTeam ? 3.2 + S.facility * .6 : 3.5), 0, 100); }
  // Entraînement du lundi au jeudi
  const ev = nextEvent(S), matchDay = ev && ev.date === S.date;
  if (wd >= 1 && wd <= 4) { trainDay(S); S.today.items.push({ k: "train", text: "Entraînement : chaque joueur suit son programme." }); }
  else if (!matchDay) S.today.items.push({ k: "rest", text: wd === 0 ? "Repos, les joueurs récupèrent." : "Pas d'entraînement : récupération." });
  // Scrims organisés par le staff le mardi et le jeudi (sauf les jours de match ou de LAN).
  if ((wd === 2 || wd === 4) && S.phase === "season" && !matchDay && starters(S, S.userTeam).length >= 4) scrimDay(S);
  if (matchDay) S.today.items.push({ k: "match", text: `${eventName(S, ev)} aujourd'hui.` });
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
  if (S.date.endsWith("-01")) academyMonth(S);
  // Circuit Challengers : une série par équipe chaque samedi, de janvier à juin.
  { const mo = Number(S.date.slice(5, 7)); if (wd === 6 && mo >= 1 && mo <= 6) chalWeek(S); }
  if (S.date.endsWith("-15") && S.sponsors.length < 3 && R() < .5) sponsorOffers(S, 2);
  maybeEvent(S);
  if (S.money < -150000 && !S.warnedDebt) { S.warnedDebt = true; msg(S, { from: "Direction", subject: "Les finances inquiètent", kind: "board", body: "Le compte est très dans le rouge. Réduis la masse salariale ou trouve des sponsors, sinon le board interviendra." }); }
}
// Intensité du programme individuel : progression, fatigue et moral par séance (lundi au jeudi).
const INTENSITY = [
  { label: "Repos", g: 0, fat: -2.5, mor: .15, desc: "Pas d'entraînement : il récupère." },
  { label: "Léger", g: .6, fat: .5, mor: .05, desc: "Progrès lents, presque pas de fatigue." },
  { label: "Normal", g: 1, fat: 1.2, mor: 0, desc: "Le bon équilibre." },
  { label: "Intense", g: 1.45, fat: 2.4, mor: -.2, desc: "Progrès rapides, mais fatigue et moral en baisse." },
];
function trainSpeed(S, academy) {
  const coach = staffQ(S, "coach"), fac = FACILITY[S.facility].train;
  return (.55 + coach * .035) * fac * (academy ? .85 : 1);
}
function trainOne(S, p, speed) {
  const tp = p.train || { int: 2, mode: null }, I = INTENSITY[tp.int == null ? 2 : tp.int];
  const focus = p.focus && p.focus.length ? p.focus : autoFocus(p);
  let g = growth(p) * speed * I.g;
  if (p.traits.includes("bosseur")) g *= 1.25;
  if (p.traits.includes("streamer")) g *= .85;
  if (tp.mode && I.g > 0) { p.mast[tp.mode] = clamp(p.mast[tp.mode] + .4 * I.g * speed, 30, 95); g *= .7; }
  for (const k of focus) p.a[k] = clamp(Math.round((p.a[k] + g / focus.length * rnd(.6, 1.4)) * 1000) / 1000, 1, 20);
  p.fatigue = clamp(p.fatigue + I.fat, 0, 100);
  p.morale = clamp(p.morale + I.mor, 5, 100);
}
function setTrain(S, pid, o) { const p = S.players[pid]; if (!p) return; p.train = Object.assign({ int: 2, mode: null }, p.train || {}, o); }
function trainDay(S) {
  const tid = S.userTeam, sp = trainSpeed(S, false);
  for (const id of S.teams[tid].roster) trainOne(S, S.players[id], sp);
  const spa = trainSpeed(S, true);
  for (const ac of userAcademies(S)) for (const id of ac.roster) trainOne(S, S.players[id], spa);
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

/* ---------- Scrims (organisés par le staff, entièrement simulés) ---------- */
// Infos récoltées : ce qu'on a vu de l'adversaire en scrim, et ce qu'il a vu de nous.
function intelOf(S, tid) { const x = (S.intel || {})[tid]; return x && daysBetween(x.date, S.date) <= 45 ? x : null; }
function scrimOpponent(S) {
  const ne = nextEvent(S), avoid = new Set([S.userTeam]);
  // On évite de scrimer l'adversaire du prochain match officiel.
  if (ne && ne.pairs) for (const pr of ne.pairs) if (pr.includes(S.userTeam)) pr.forEach(x => avoid.add(x));
  const cdl = S.order.filter(id => !avoid.has(id) && starters(S, id).length >= 4);
  const ch = chalTeams(S).filter(id => !avoid.has(id));
  return (R() < .72 && cdl.length) ? pick(cdl) : (ch.length ? pick(ch) : pick(cdl));
}
function scrimDay(S) {
  const opp = scrimOpponent(S); if (!opp) return;
  const ser = { a: S.userTeam, b: opp, maps: [], wins: [0, 0], stats: {}, plan: shuffle(["HP", "SND", "HJK"]).map(m => ({ mode: m, map: pick(MAPS[m]) })) };
  for (const m of ser.plan) {
    const sim = createMapSim(S, m.mode, m.map, [ser.a, ser.b], [plansFor(S, ser.a, m.mode, m.map), plansFor(S, ser.b, m.mode, m.map)], 0);
    sim.scrim = true;
    runMap(sim);
    ser.maps.push({ mode: sim.mode, map: sim.map, score: sim.score.slice(), winner: sim.winner });
    ser.wins[sim.winner]++;
    for (const sd of sim.sides) for (const p of sd.players) {
      const st = ser.stats[p.id] || (ser.stats[p.id] = { k: 0, d: 0, maps: 0, obj: 0, hp: 0, fb: 0, side: sd.id });
      st.k += p.k; st.d += p.d; st.maps++; st.fb += p.fb; if (sim.mode === "SND") st.obj += p.obj; else st.hp += p.obj;
    }
    // Tester ses tactiques : le rodage et la maîtrise du mode montent.
    const ut = S.teams[S.userTeam]; ut.fam[m.mode] = clamp((ut.fam[m.mode] || .8) + .035, .35, 1);
    for (const p of starters(S, S.userTeam)) { p.mast[m.mode] = clamp(p.mast[m.mode] + .3, 30, 95); p.fatigue = clamp(p.fatigue + 1, 0, 100); }
  }
  for (const [pid, st] of Object.entries(ser.stats)) {
    st.rating = matchRating(st);
    const p = S.players[pid]; if (!p) continue;
    const sc = p.scrim || (p.scrim = { n: 0, maps: 0, k: 0, d: 0, rating: 0 });
    sc.n++; sc.maps += st.maps; sc.k += st.k; sc.d += st.d; sc.rating += st.rating;
    p.form = clamp(p.form + (st.rating - 6.3) * .06, -3, 3);
  }
  // Ce qu'on apprend de lui… et ce qu'il apprend de nous.
  const ot = S.teams[opp]; ensureTactics(S, ot);
  S.intel = S.intel || {}; S.intel[opp] = { date: S.date, set: JSON.parse(JSON.stringify(ot.set)) };
  S.seenBy = S.seenBy || {}; S.seenBy[opp] = { date: S.date, set: JSON.parse(JSON.stringify(S.teams[S.userTeam].set)) };
  const rec = { date: S.date, opp, maps: ser.maps, wins: ser.wins, stats: ser.stats, oppSet: S.intel[opp].set };
  S.scrims = S.scrims || []; S.scrims.unshift(rec); if (S.scrims.length > 30) S.scrims.length = 30;
  S.today.items.push({ k: "scrim", text: `Scrim contre ${ot.name} : ${ser.wins[0]}-${ser.wins[1]} (${ser.maps.map(m => `${MODE_SHORT[m.mode]} ${m.score.join("-")}`).join(", ")}).`, scrim: 0 });
}
// Une équipe IA qui nous a scrimés récemment adapte un peu ses réglages contre les nôtres.
function aiCounterIntel(S, tid, mode, set) {
  const sb = (S.seenBy || {})[tid];
  if (!sb || daysBetween(sb.date, S.date) > 30 || !sb.set[mode]) return set;
  const cs = counterSet(mode, sb.set[mode]).set, out = Object.assign({}, set);
  for (const k of ["agr", "tempo", "util", "spread"]) if (R() < .5) out[k] = clamp(out[k] + Math.sign(cs[k] - out[k]), 0, 4);
  return out;
}

/* ---------- Événements aléatoires ---------- */
const EVENTS = [
  { key: "banc", w: 1, when: S => S.teams[S.userTeam].roster.length > 4,
    make(S) {
      const p = pick(S.teams[S.userTeam].roster.slice(4).map(id => S.players[id])); if (!p) return null;
      return { from: p.name, subject: "Je veux jouer", kind: "player", pid: p.id, body: `${p.name} est frustré d'être sur le banc et demande une explication.`, options: [
        { id: "a", label: "Lui promettre sa chance", sub: "Moral +12. Il attendra des minutes.", fx: { k: "morale", pid: p.id, d: 12, text: `${p.name} reprend espoir.` } },
        { id: "b", label: "Lui dire de bosser", sub: "Moral -6, mais le groupe apprécie la fermeté.", fx: { k: "morale", pid: p.id, d: -6, chem: 2, text: "Le message est passé." } },
      ] };
    } },
  { key: "interview", w: .7, when: S => true,
    make(S) {
      const ne = nextEvent(S); const pr = ne && ne.pairs && ne.pairs.find(x => x.includes(S.userTeam));
      const o = pr ? S.teams[pr[0] === S.userTeam ? pr[1] : pr[0]] : null;
      return { from: "Médias", subject: o ? `Interview avant ${o.tag}` : "Interview avant le prochain match", kind: "media", body: o ? `Un média CDL te demande ton avis sur ${o.name}.` : "Un média CDL te demande ton avis sur ton prochain adversaire.", options: [
        { id: "a", label: "Trash talk", sub: "+3 000 fans, l'équipe est sous pression (moral -3).", fx: { k: "team", fans: 3000, morale: -3, text: "Ta phrase tourne partout sur X." } },
        { id: "b", label: "Rester humble", sub: "Moral +3.", fx: { k: "team", morale: 3, text: "Réponse propre, rien à signaler." } },
        { id: "c", label: "Hype ton équipe", sub: "+1 500 fans, moral +1.", fx: { k: "team", fans: 1500, morale: 1, text: "Les fans adorent." } },
      ] };
    } },
  { key: "soiree", w: .7, when: S => true,
    make(S) {
      return { from: "Joueurs", subject: "Soirée d'équipe ?", kind: "team", body: "Les joueurs proposent une sortie tous ensemble ce week-end.", options: [
        { id: "a", label: "Payer la soirée (8 000 $)", sub: "Cohésion +4, moral +4.", fx: { k: "team", chem: 4, morale: 4, cost: 8000, cat: "Fonctionnement", why: "Sortie d'équipe", text: "Bonne ambiance au Basecamp." } },
        { id: "b", label: "Refuser, on se concentre", sub: "Moral -2, fatigue -5.", fx: { k: "team", morale: -2, fatigue: -5, text: "Week-end calme." } },
      ] };
    } },
  { key: "offre", w: .8, when: S => S.teams[S.userTeam].roster.length > 4,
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
    } },
  { key: "contrat", w: .7, when: S => true,
    make(S) {
      const p = starters(S, S.userTeam).find(x => x.until <= S.season && !x.askedExt); if (!p) return null;
      p.askedExt = true;
      const sal = Math.round(salaryAsk(p) * 1.1 / 1000) * 1000;
      return { from: p.name, subject: "Mon contrat", kind: "contract", pid: p.id, body: `${p.name} arrive en fin de contrat cette saison. Son agent demande ${fmtMoney(sal)} par an.`, options: [
        { id: "a", label: `Prolonger 2 ans à ${fmtMoney(sal)}`, sub: "Il reste et son moral monte.", fx: { k: "extend", pid: p.id, salary: sal, years: 2 } },
        { id: "b", label: "On en reparle plus tard", sub: "Moral -5.", fx: { k: "morale", pid: p.id, d: -5 } },
      ] };
    } },
  { key: "epuise", w: .6, when: S => starters(S, S.userTeam).some(p => p.fatigue >= 60),
    make(S) {
      const p = starters(S, S.userTeam).filter(x => x.fatigue >= 60).sort((a, b) => b.fatigue - a.fatigue)[0]; if (!p) return null;
      return { from: "Staff", subject: `${p.name} est fatigué`, kind: "staff", pid: p.id, body: `${p.name} enchaîne les scrims tard le soir et dort peu. Son niveau risque de baisser.`, options: [
        { id: "a", label: "Lui donner deux jours off", sub: "Fatigue -25, moral +3.", fx: { k: "morale", pid: p.id, d: 3, fat: -25, text: `${p.name} souffle un peu.` } },
        { id: "b", label: "Il doit tenir", sub: "Moral -4.", fx: { k: "morale", pid: p.id, d: -4 } },
      ] };
    } },
  { key: "bootcamp", w: .6, when: S => S.money > 60000,
    make(S) {
      const city = pick(["Dallas", "Las Vegas", "Atlanta", "Toronto", "Paris"]);
      return { from: "Head coach", subject: `Bootcamp à ${city} ?`, kind: "staff", body: `Le coach propose dix jours de bootcamp à ${city} : scrims tous les jours contre les meilleures équipes, gros travail sur les modes.`, options: [
        { id: "a", label: "Payer le bootcamp (25 000 $)", sub: "Maîtrise +4 dans tous les modes, cohésion +5, fatigue +8.", fx: { k: "mix", money: -25000, cat: "Fonctionnement", why: `Bootcamp à ${city}`, chem: 5, team: { fatigue: 8, mast: { HP: 4, SND: 4, HJK: 4 } }, text: "L'équipe part en bootcamp." } },
        { id: "b", label: "Rester au Basecamp", sub: "Pas de dépense.", fx: { k: "mix", text: "On reste à la maison." } },
      ] };
    } },
  { key: "scrims", w: .8, when: S => true,
    make(S) {
      const t = S.teams[pick(S.order.filter(id => id !== S.userTeam))];
      return { from: t.name, subject: `Scrims avec ${t.tag}`, kind: "team", body: `${t.name} propose une semaine de scrims. Bon entraînement, mais ils verront aussi tes stratégies.`, options: [
        { id: "a", label: "Accepter", sub: "Maîtrise HP et S&D +2, fatigue +4.", fx: { k: "mix", team: { fatigue: 4, mast: { HP: 2, SND: 2 } }, text: `Grosse semaine de scrims contre ${t.tag}.` } },
        { id: "b", label: "Accepter mais cacher nos plans", sub: "Maîtrise +1, moral +1.", fx: { k: "mix", team: { morale: 1, mast: { HP: 1, SND: 1, HJK: 1 } }, text: "Scrims tranquilles, rien montré." } },
        { id: "c", label: "Refuser", sub: "Rien ne change.", fx: { k: "mix" } },
      ] };
    } },
  { key: "stream", w: .7, when: S => true,
    make(S) {
      const p = pick(S.teams[S.userTeam].roster.map(id => S.players[id])); if (!p) return null;
      return { from: p.name, subject: "Je veux streamer plus", kind: "player", pid: p.id, body: `${p.name} voudrait streamer tous les soirs : sa communauté grossit et un partenaire lui propose un contrat.`, options: [
        { id: "a", label: "Accepter", sub: "+4 000 fans, +6 000 $ pour le club, fatigue +8 pour lui.", fx: { k: "mix", pid: p.id, player: { fatigue: 8, morale: 6 }, fans: 4000, money: 6000, why: `Stream de ${p.name}`, text: `${p.name} lance ses streams du soir.` } },
        { id: "b", label: "Deux soirs par semaine", sub: "+1 500 fans, moral +2.", fx: { k: "mix", pid: p.id, player: { morale: 2, fatigue: 2 }, fans: 1500, text: "Compromis trouvé." } },
        { id: "c", label: "Refuser, priorité au jeu", sub: "Moral -6.", fx: { k: "mix", pid: p.id, player: { morale: -6 }, text: `${p.name} n'est pas ravi.` } },
      ] };
    } },
  { key: "polemique", w: .5, when: S => true,
    make(S) {
      const p = pick(S.teams[S.userTeam].roster.map(id => S.players[id])); if (!p) return null;
      return { from: "Communication", subject: `Polémique autour de ${p.name}`, kind: "media", pid: p.id, body: `Un message de ${p.name} après une défaite en ranked fait le tour des réseaux. Les fans attendent une réaction du club.`, options: [
        { id: "a", label: "Le sanctionner publiquement", sub: "Fans +1 000, son moral -8.", fx: { k: "mix", pid: p.id, player: { morale: -8 }, fans: 1000, text: "Le club a réagi vite." } },
        { id: "b", label: "Le défendre", sub: "Son moral +5, cohésion +2, fans -2 000.", fx: { k: "mix", pid: p.id, player: { morale: 5 }, chem: 2, fans: -2000, text: "Le vestiaire apprécie." } },
        { id: "c", label: "Ne rien dire", sub: "Fans -800.", fx: { k: "mix", fans: -800, text: "Ça finira par passer." } },
      ] };
    } },
  { key: "rumeur", w: .5, when: S => true,
    make(S) {
      const p = starters(S, S.userTeam).sort((a, b) => note(b) - note(a))[0]; if (!p) return null;
      const t = S.teams[pick(S.order.filter(id => id !== S.userTeam))];
      return { from: "Médias", subject: `Rumeur : ${p.name} vers ${t.tag} ?`, kind: "media", pid: p.id, body: `Un insider affirme que ${t.name} veut ${p.name} la saison prochaine. Le joueur ne dit rien pour l'instant.`, options: [
        { id: "a", label: "Lui parler en privé", sub: "Son moral +6.", fx: { k: "mix", pid: p.id, player: { morale: 6 }, text: `${p.name} assure qu'il est bien ici.` } },
        { id: "b", label: "Démentir publiquement", sub: "Fans +600, son moral -2.", fx: { k: "mix", pid: p.id, player: { morale: -2 }, fans: 600, text: "Le club dément." } },
      ] };
    } },
  { key: "patch", w: .35, when: S => !(S.meta && S.meta.season === S.season),
    make(S) {
      const up = R() < .5 ? "SMG" : "AR", down = up === "SMG" ? "AR" : "SMG";
      return { from: "CDL", subject: `Mise à jour : les ${up} renforcées`, kind: "comp", body: `Le dernier patch rend les ${up} plus fortes et affaiblit un peu les ${down}, pour le reste de la saison. Les équipes qui s'adaptent vite prennent l'avantage.`, options: [
        { id: "a", label: "Revoir nos plans tout de suite", sub: "Maîtrise +2 dans tous les modes, fatigue +5.", fx: { k: "mix", meta: { [up]: 1.06, [down]: .95 }, team: { fatigue: 5, mast: { HP: 2, SND: 2, HJK: 2 } }, text: "Le staff a revu les plans." } },
        { id: "b", label: "On garde nos habitudes", sub: "Rien de plus.", fx: { k: "mix", meta: { [up]: 1.06, [down]: .95 }, text: "Pas de changement chez nous." } },
      ] };
    } },
  { key: "fans", w: .6, when: S => true,
    make(S) {
      return { from: "Communauté", subject: "Rencontre avec les fans", kind: "team", body: "Une boutique gaming propose d'organiser une séance de dédicaces avec tes joueurs.", options: [
        { id: "a", label: "Organiser (6 000 $)", sub: "+5 000 fans, moral +2, fatigue +3.", fx: { k: "mix", money: -6000, cat: "Marketing", why: "Rencontre avec les fans", fans: 5000, team: { morale: 2, fatigue: 3 }, text: "Grosse affluence !" } },
        { id: "b", label: "Pas maintenant", sub: "Fans -300.", fx: { k: "mix", fans: -300 } },
      ] };
    } },
  { key: "merch", w: .45, when: S => S.money > 30000,
    make(S) {
      return { from: "Commercial", subject: "Nouvelle collection de maillots", kind: "sponsor", body: "Le service commercial veut lancer une collection limitée. Ça peut rapporter gros, ou faire un flop.", options: [
        { id: "a", label: "Lancer la collection (15 000 $)", sub: "6 chances sur 10 de rapporter environ 40 000 $.", fx: { k: "mix", gamble: { p: .6, win: { money: 25000, why: "Collection de maillots", fans: 2500, text: "Rupture de stock : succès !" }, lose: { money: -10000, why: "Collection de maillots", text: "La collection se vend mal." } } } },
        { id: "b", label: "Trop risqué", sub: "Rien ne change.", fx: { k: "mix" } },
      ] };
    } },
  { key: "materiel", w: .5, when: S => true,
    make(S) {
      const p = pick(starters(S, S.userTeam)); if (!p) return null;
      return { from: "Staff", subject: `Le PC de ${p.name} a lâché`, kind: "staff", pid: p.id, body: `La config de ${p.name} a grillé pendant les scrims. Il joue sur une machine de secours.`, options: [
        { id: "a", label: "Acheter une config neuve (4 000 $)", sub: "Problème réglé.", fx: { k: "mix", money: -4000, cat: "Fonctionnement", why: "Matériel", pid: p.id, player: { morale: 2 }, text: "Nouvelle config installée." } },
        { id: "b", label: "Faire avec la machine de secours", sub: "Sa forme baisse un peu.", fx: { k: "mix", pid: p.id, player: { form: -1, morale: -3 }, text: `${p.name} râle mais s'adapte.` } },
      ] };
    } },
  { key: "talent", w: .5, when: S => S.teams[S.userTeam].roster.length < 6,
    make(S) {
      const p = Object.values(S.players).filter(x => !x.teamId && x.age <= 21).sort((a, b) => b.pot - a.pot)[0]; if (!p) return null;
      const sal = Math.round(salaryAsk(p) * .8 / 1000) * 1000;
      return { from: "Recruteur", subject: `Un jeune talent : ${p.name}`, kind: "transfer", pid: p.id, body: `${p.name} (${p.age} ans, ${ROLES[p.role].long}, note ${note(p)}) cartonne en Challengers. Il rêve de CDL et accepterait ${fmtMoney(sal)} par an.`, options: [
        { id: "a", label: `Le signer (${fmtMoney(sal)}, 1 an)`, sub: "Il rejoint ton banc.", fx: { k: "mix", sign: p.id, salaryAmt: sal, text: `${p.name} signe chez toi.` } },
        { id: "b", label: "Le suivre de loin", sub: "Rien ne change.", fx: { k: "mix" } },
      ] };
    } },
  { key: "strat", w: .6, when: S => true,
    make(S) {
      const m = pick(["HP", "SND", "HJK"]), lab = { HP: "Hardpoint", SND: "Search & Destroy", HJK: "Hijack" }[m];
      return { from: "Head coach", subject: `Nouvelles stratégies en ${lab}`, kind: "staff", body: `Le coach a préparé de nouvelles stratégies en ${lab} et veut y consacrer la semaine.`, options: [
        { id: "a", label: "Toute la semaine dessus", sub: `Maîtrise ${lab} +4, fatigue +4.`, fx: { k: "mix", team: { fatigue: 4, mast: { [m]: 4 } }, text: `Semaine ${lab}.` } },
        { id: "b", label: "Une séance seulement", sub: `Maîtrise ${lab} +1.`, fx: { k: "mix", team: { mast: { [m]: 1 } } } },
      ] };
    } },
  { key: "conflit", w: .45, when: S => starters(S, S.userTeam).length >= 2,
    make(S) {
      const [p, q] = shuffle(starters(S, S.userTeam)).slice(0, 2);
      return { from: "Head coach", subject: `Tension entre ${p.name} et ${q.name}`, kind: "team", pid: p.id, body: `${p.name} et ${q.name} se sont accrochés en vocal après un scrim raté. L'ambiance est tendue.`, options: [
        { id: "a", label: "Organiser une discussion", sub: "Cohésion +3, leur moral -1.", fx: { k: "mix", chem: 3, pid: p.id, player: { morale: -1 }, pid2: q.id, player2: { morale: -1 }, text: "Ils se sont expliqués." } },
        { id: "b", label: "Laisser couler", sub: "Cohésion -4.", fx: { k: "mix", chem: -4, text: "Le malaise reste." } },
        { id: "c", label: `Donner raison à ${q.name}`, sub: `Moral de ${p.name} -8, de ${q.name} +4.`, fx: { k: "mix", pid: p.id, player: { morale: -8 }, pid2: q.id, player2: { morale: 4 }, text: "Décision tranchée." } },
      ] };
    } },
  { key: "tournoi", w: .4, when: S => true,
    make(S) {
      return { from: "Organisateur", subject: "Tournoi en ligne avec cash prize", kind: "comp", body: "Un tournoi en ligne ouvert aux équipes CDL a lieu ce week-end. 30 000 $ pour le vainqueur.", options: [
        { id: "a", label: "Y participer", sub: "Fatigue +6. 4 chances sur 10 de gagner.", fx: { k: "mix", gamble: { p: .4, win: { money: 30000, why: "Cash prize", fans: 3000, team: { fatigue: 6, morale: 5 }, text: "Tournoi gagné !" }, lose: { team: { fatigue: 6, morale: -2 }, text: "Éliminés en demi-finale." } } } },
        { id: "b", label: "Repos ce week-end", sub: "Fatigue -4.", fx: { k: "mix", team: { fatigue: -4 } } },
      ] };
    } },
  { key: "augmentation", w: .45, when: S => true,
    make(S) {
      const p = starters(S, S.userTeam).sort((a, b) => note(b) - note(a))[0]; if (!p || p.askedRaise === S.season) return null;
      p.askedRaise = S.season;
      return { from: p.name, subject: "Demande d'augmentation", kind: "contract", pid: p.id, body: `${p.name} estime valoir plus que ses ${fmtMoney(p.salary)} par an et demande 15 % de plus.`, options: [
        { id: "a", label: "Accepter (+15 %)", sub: "Son moral +8.", fx: { k: "mix", pid: p.id, player: { salary: .15, morale: 8 }, text: `${p.name} est content.` } },
        { id: "b", label: "Refuser", sub: "Son moral -8.", fx: { k: "mix", pid: p.id, player: { morale: -8 }, text: `${p.name} fait la tête.` } },
      ] };
    } },
  { key: "documentaire", w: .4, when: S => true,
    make(S) {
      return { from: "Production", subject: "Un documentaire sur l'équipe ?", kind: "media", body: "Une chaîne veut filmer les coulisses de l'équipe pendant un mois.", options: [
        { id: "a", label: "Accepter", sub: "+6 000 fans, +8 000 $, cohésion -2 (caméras partout).", fx: { k: "mix", fans: 6000, money: 8000, why: "Documentaire", chem: -2, text: "Le tournage commence." } },
        { id: "b", label: "Refuser", sub: "Rien ne change.", fx: { k: "mix" } },
      ] };
    } },
  { key: "voyage", w: 1.2, when: S => { const ne = nextEvent(S); return ne && ne.type === "lan" && daysBetween(S.date, ne.date) <= 4 && daysBetween(S.date, ne.date) >= 1; },
    make(S) {
      const ne = nextEvent(S);
      return { from: "Logistique", subject: "Vol annulé avant le LAN", kind: "staff", body: `Le vol pour ${(SEASON_DATES.majors[ne.major] || SEASON_DATES.champs || {}).city || "le LAN"} est annulé. La seule autre option sans surcoût fait deux escales.`, options: [
        { id: "a", label: "Payer un vol direct (10 000 $)", sub: "L'équipe arrive reposée.", fx: { k: "mix", money: -10000, cat: "Fonctionnement", why: "Vol direct", text: "Arrivée sans souci." } },
        { id: "b", label: "Prendre les escales", sub: "Fatigue +10 pour les titulaires.", fx: { k: "mix", team: { fatigue: 10, morale: -2 }, text: "Voyage épuisant." } },
      ] };
    } },
  { key: "analyse", w: .5, when: S => true,
    make(S) {
      return { from: "Analyste", subject: "Une faille chez nos adversaires", kind: "staff", body: "En revoyant les VOD, le staff a repéré des habitudes chez les prochains adversaires.", options: [
        { id: "a", label: "Travailler le contre", sub: "Forme +1 pour les titulaires.", fx: { k: "mix", team: { form: 1 }, text: "Plan anti-adversaire prêt." } },
        { id: "b", label: "Rester sur notre jeu", sub: "Moral +2.", fx: { k: "mix", team: { morale: 2 } } },
      ] };
    } },
  { key: "sponsorlive", w: .45, when: S => S.sponsors && S.sponsors.length > 0,
    make(S) {
      const sp = pick(S.sponsors);
      return { from: sp.name, subject: "Activation sponsor", kind: "sponsor", body: `${sp.name} demande un stream sponsorisé avec deux de tes joueurs.`, options: [
        { id: "a", label: "Accepter", sub: "+12 000 $, fatigue +3.", fx: { k: "mix", money: 12000, cat: "Sponsors", why: `Activation ${sp.name}`, team: { fatigue: 3 }, text: "Stream bouclé." } },
        { id: "b", label: "Refuser", sub: "Rien ne change.", fx: { k: "mix" } },
      ] };
    } },
];
function daysBetween(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); }
function maybeEvent(S) {
  if (R() > .09) return;
  if (pending(S).length >= 2) return;
  S.evCool = S.evCool || {};
  // Pas deux fois le même événement à moins de 70 jours d'écart.
  const ok = EVENTS.filter(x => !(S.evCool[x.key] && daysBetween(S.evCool[x.key], S.date) < 70) && x.when(S));
  const e = wpick(ok, x => x.w); const m = e && e.make(S);
  if (!m) return;
  S.evCool[e.key] = S.date;
  msg(S, m);
}

/* ---------- Simulation d'une map : moteur spatial ----------
   La carte fait 100 x 60 unités (grille de 50 x 30 cases de 2 unités). L'équipe 0 apparaît à gauche, l'équipe 1 à droite.
   Les joueurs se déplacent vers un but qui dépend du mode, du plan et de leur rôle. Un duel n'a lieu que si deux joueurs
   se voient : le premier qui repère l'autre tire en premier, les dégâts dépendent de l'arme, de la distance et de la visée. */
const MW = 100, MH = 60, CS = 2, GW = 50, GH = 30;
const RUN = 5.2;          // vitesse de course (unités par seconde)
const HPMAX = 100;
const RESPAWN = 5;
function seedRng(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; }; }
const LAYOUTS = {};
const cellAt = (x, y) => clamp(Math.floor(y / CS), 0, GH - 1) * GW + clamp(Math.floor(x / CS), 0, GW - 1);
const cellPos = c => ({ x: (c % GW) * CS + 1, y: Math.floor(c / GW) * CS + 1 });
function layoutFor(map) {
  if (LAYOUTS[map]) return LAYOUTS[map];
  const r = seedRng(map + "#mw4");
  let lay = null;
  for (let tries = 0; tries < 20 && !lay; tries++) {
    const blocks = [];
    // Deux bandes de bâtiments séparent trois voies : haute, centrale, basse. La carte est symétrique gauche-droite.
    const half = [];
    const bands = [{ y: 15 + r() * 3, h: 6 + r() * 3 }, { y: 38 + r() * 3, h: 6 + r() * 3 }];
    for (const bd of bands) {
      let x = 13 + r() * 3;
      while (x < 46) {
        const w = Math.min(6 + r() * 10, 48.5 - x);
        if (w > 2.5) half.push({ x, y: bd.y + (r() - .5) * 2, w, h: bd.h * (.75 + r() * .4), kind: "bat" });
        x += w + 4.5 + r() * 3.5;
      }
    }
    for (let i = 0; i < 7; i++) {
      const lane = [7, 30, 53][i % 3] + (r() - .5) * 6;
      const x = 16 + r() * 28;
      if (Math.abs(lane - 30) < 4 && x > 42) continue;
      half.push({ x, y: lane, w: 2 + r() * 2.5, h: 2 + r() * 2, kind: "box" });
    }
    for (const bl of half) { blocks.push(bl); blocks.push({ ...bl, x: 100 - bl.x - bl.w }); }
    if (r() < .8) { const w = 6 + r() * 5; blocks.push({ x: 50 - w / 2, y: 26 + (r() - .5) * 4, w, h: 4 + r() * 3, kind: "bat" }); }
    const g = new Uint8Array(GW * GH);
    for (let c = 0; c < g.length; c++) {
      const p = cellPos(c);
      if (p.x < 12 || p.x > 88) continue;
      for (const b of blocks) if (p.x > b.x - .6 && p.x < b.x + b.w + .6 && p.y > b.y - .6 && p.y < b.y + b.h + .6) { g[c] = 1; break; }
    }
    // Ne garde que les cases reliées au spawn de gauche.
    const seen = new Uint8Array(GW * GH), q = [cellAt(4, 30)]; seen[q[0]] = 1;
    while (q.length) { const c = q.pop(), cx = c % GW, cy = (c / GW) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue; const n = ny * GW + nx; if (!g[n] && !seen[n]) { seen[n] = 1; q.push(n); } } }
    if (!seen[cellAt(96, 30)]) continue;
    for (let i = 0; i < g.length; i++) if (!seen[i]) g[i] = 1;
    const L = { map, blocks, g, fields: new Map() };
    const snapP = (x, y) => snapFree(L, x, y);
    // Zones de Hardpoint : la P1 au centre, puis elles tournent autour de la carte.
    const jx = (r() - .5) * 8, jy = (r() - .5) * 4, jx2 = (r() - .5) * 8, jy2 = (r() - .5) * 4;
    const hp = [[50, 30 + (r() - .5) * 4], [31 + jx, 9 + jy], [69 - jx, 51 - jy], [69 - jx2, 9 + jy2], [31 + jx2, 51 - jy2]];
    L.hills = hp.map(([x, y]) => snapP(x, y));
    L.sites = { A: snapP(71 + (r() - .5) * 6, 9 + (r() - .5) * 4), B: snapP(71 + (r() - .5) * 6, 51 + (r() - .5) * 4) };
    L.stations = [snapP(4, 30), snapP(96, 30)];
    L.spawns = [[0, 1, 2, 3].map(k => snapP(4 + (k % 2) * 3, 22 + k * 5.5)), [0, 1, 2, 3].map(k => snapP(96 - (k % 2) * 3, 22 + k * 5.5))];
    L.center = snapP(50, 30);
    L.flankSpawns = [[snapP(16, 6), snapP(16, 54)], [snapP(84, 6), snapP(84, 54)]];
    // Chemin principal (pour dessiner la route) : de station à station.
    L.lane = pathPoints(L, L.stations[0], L.stations[1]);
    lay = L;
  }
  LAYOUTS[map] = lay;
  return lay;
}
function snapFree(L, x, y) {
  const cx0 = clamp(Math.floor(x / CS), 0, GW - 1), cy0 = clamp(Math.floor(y / CS), 0, GH - 1);
  for (let rr = 0; rr < 30; rr++) for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== rr) continue;
    const nx = cx0 + dx, ny = cy0 + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
    if (!L.g[ny * GW + nx]) return { x: nx * CS + 1, y: ny * CS + 1 };
  }
  return { x: 50, y: 30 };
}
// Carte des distances (en cases) vers une cible : chaque joueur descend la pente.
function field(L, pt) {
  const t = cellAt(pt.x, pt.y);
  let f = L.fields.get(t); if (f) return f;
  f = new Uint16Array(GW * GH).fill(65535);
  const q = new Int32Array(GW * GH); let h = 0, n = 0;
  f[t] = 0; q[n++] = t;
  while (h < n) {
    const c = q[h++], cx = c % GW, cy = (c / GW) | 0, d = f[c] + 1;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const k = ny * GW + nx; if (L.g[k] || f[k] <= d) continue;
      if (dx && dy && (L.g[cy * GW + nx] || L.g[ny * GW + cx])) continue;
      f[k] = d; q[n++] = k;
    }
  }
  if (L.fields.size > 400) L.fields.clear();
  L.fields.set(t, f);
  return f;
}
function pathPoints(L, a, b) {
  const f = field(L, b); const out = [{ x: a.x, y: a.y }];
  let c = cellAt(a.x, a.y);
  for (let i = 0; i < 200 && f[c] > 0; i++) { const n = bestNext(L, f, c); if (n === c) break; c = n; out.push(cellPos(c)); }
  out.push({ x: b.x, y: b.y });
  return out;
}
function bestNext(L, f, c) {
  const cx = c % GW, cy = (c / GW) | 0; let best = c, bd = f[c];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
    const k = ny * GW + nx; if (L.g[k]) continue;
    if (dx && dy && (L.g[cy * GW + nx] || L.g[ny * GW + cx])) continue;
    if (f[k] < bd) { bd = f[k]; best = k; }
  }
  return best;
}
function los(L, a, b) {
  const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / .7);
  // On ignore le premier et le dernier mètre : un joueur collé à un mur voit quand même autour de lui.
  for (let i = 1; i < n; i++) { const t = i / n; if (t * d < 1 || (1 - t) * d < 1) continue; if (L.g[cellAt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)]) return false; }
  return true;
}
// Un objectif ne peut pas être dans un mur : on le pousse vers la case libre la plus proche.
function freeGoal(L, goal) {
  if (!L.g[cellAt(goal.x, goal.y)]) return goal;
  return snapFree(L, goal.x, goal.y);
}
function moveToward(L, p, goal, dist) {
  if (!goal) return;
  goal = freeGoal(L, goal);
  if (L.g[cellAt(p.x, p.y)]) { const f0 = snapFree(L, p.x, p.y); p.x = f0.x; p.y = f0.y; }
  let rem = dist;
  for (let guard = 0; guard < 6 && rem > 0; guard++) {
    const dd = Math.hypot(goal.x - p.x, goal.y - p.y);
    if (dd < .6) return;
    const f = field(L, goal);
    const c = cellAt(p.x, p.y);
    let tgt;
    if (f[c] <= 1 || los(L, p, goal) && dd < 6) tgt = goal;
    else { const n = bestNext(L, f, c); tgt = n === c ? goal : cellPos(n); }
    const d = Math.hypot(tgt.x - p.x, tgt.y - p.y);
    if (d < 1e-3) return;
    const st = Math.min(d, rem);
    p.x += (tgt.x - p.x) / d * st; p.y += (tgt.y - p.y) / d * st; p.face = Math.atan2(tgt.y - p.y, tgt.x - p.x) || p.face;
    rem -= st;
  }
}
const off = (pt, dx, dy) => ({ x: pt.x + dx, y: pt.y + (dy || 0) });
const lerpP = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/* Armes : dégâts par seconde selon la distance (unités de carte). */
const WEAPONS = {
  AR: { label: "AR", dps: d => d <= 22 ? 260 : d <= 40 ? 260 - (d - 22) * 2.5 : 210, range: 48 },
  SMG: { label: "SMG", dps: d => d <= 10 ? 340 : d <= 22 ? 340 - (d - 10) * 9 : Math.max(110, 232 - (d - 22) * 7), range: 40 },
};
const SLOT_OF = { SMG: "entry", FSMG: "flank", AR: "long", FAR: "support" };

function mapSpread() { const r = DATA && DATA.rules && DATA.rules.simulation; return (r && r.mapSpread) || 9; }
function createMapSim(S, mode, mapName, ids, plans, mapIdx) {
  const L = layoutFor(mapName);
  const side = i => {
    const tid = ids[i];
    const ps = starters(S, tid);
    const exec = execution(S, tid);
    // Forme du jour de l'équipe sur cette map.
    const day = clamp(gauss() * mapSpread() * .006, -.1, .1);
    const s = {
      id: tid, tag: S.teams[tid].tag, exec, timeouts: 0, mom: 0, tilt: 0, day,
      plan: plans[i], tac: "equilibre",
      set: (() => { const st = Object.assign(defaultSet(mode), (S.teams[tid].set && S.teams[tid].set[mode]) || {}); return tid !== S.userTeam && ids.includes(S.userTeam) ? aiCounterIntel(S, tid, mode, st) : st; })(),
      fam: (S.teams[tid].fam && S.teams[tid].fam[mode]) || .8,
      players: ps.map((p, k) => {
        const ins = (S.teams[tid].instr && S.teams[tid].instr[p.id]) || {};
        const wpn = p.role === "SMG" || p.role === "FSMG" ? "SMG" : "AR";
        const a = p.a;
        const aim = wpn === "AR" ? (a.ar * .6 + a.skill * .4) / 20 : (a.smg * .6 + a.skill * .4) / 20;
        let f = 1 + p.form * .012 + (p.morale - 60) * .0011 + (p.m.conf - 12) * .004 + (p.mast[mode] - 65) * .0022;
        f -= Math.max(0, p.fatigue - 60) * .0015 + (mapIdx >= 3 ? Math.max(0, 12 - p.m.stam) * .006 : 0);
        // Rôle mal adapté : un AR qui joue SMG perd en efficacité.
        f -= Math.max(0, roleNote(p, bestRole(p)) - roleNote(p)) * .02;
        // Consigne individuelle : rôle tactique, prise de risque, couloir.
        const irole = ins.role && ins.role !== "auto" ? ins.role : null, risk = ins.risk == null ? 1 : ins.risk;
        if (irole) f += instrFit(p, irole) * .035;
        return {
          id: p.id, name: p.name, role: p.role, slot: irole ? INSTR_SLOT[irole] : SLOT_OF[p.role], irole, risk, lane: ins.lane || "auto", igl: p.igl, wpn, k: 0, d: 0, obj: 0, fb: 0, dmg: 0, side: i,
          accMod: risk === 0 ? .015 : risk === 2 ? -.012 : 0,
          aim: clamp(aim * f + gauss() * .06, .2, 1.05), react: clamp(.44 - a.skill * .006 - a.move * .004 + (risk === 0 ? .025 : risk === 2 ? -.035 : 0), .17, .42), mv: a.move / 20, iq: a.iq / 20, ut: a.util / 20, cr: a.crea / 20, cl: a.clutch / 20, tiltR: p.m.tilt / 20,
          x: 0, y: 0, px: 0, py: 0, face: i === 0 ? 0 : Math.PI, hp: HPMAX, alive: true, rt: 0, tgt: null, ready: 0, lastHit: -9, gren: 8 + R() * 10, fire: 0, jit: { x: (R() - .5) * 5, y: (R() - .5) * 5 }, multi: 0, multiT: -9,
        };
      }),
    };
    const sc = [.45, .7, 1, 1.35, 1.7][s.set.spread];
    for (const q of s.players) { q.jit.x *= sc; q.jit.y *= sc; }
    s.utilF = [1.35, 1.15, 1, .8, .65][s.set.util];
    return s;
  };
  const sim = { user: S.userTeam, mode, map: mapName, L, meta: (S.meta && S.meta.season === S.season && S.meta.w) || {}, sides: [side(0), side(1)], t: 0, done: false, winner: -1, score: [0, 0], events: [], seq: 0, usage: [{}, {}], fbDone: false };
  if (mode === "HP") Object.assign(sim, { hill: 0, hillT: 0, holder: -1, limit: 720, target: 250, acc: [0, 0], contested: false });
  if (mode === "SND") Object.assign(sim, { round: 0, att: R() < .5 ? 0 : 1, rt: 0, planted: false, plantT: 0, plantProg: 0, defProg: 0, site: "A", target: 6, planter: null, bomb: null, rounds: [], stackSite: "A", seenSite: null });
  if (mode === "HJK") { const mid = laneMid(L); Object.assign(sim, { pos: mid, spike: lanePt(L, mid), holder: -1, carrier: null, pause: 3, target: 200, limit: 600, x: 50, acc: [0, 0], deliveries: [0, 0], contested: false }); }
  for (const i of [0, 1]) syncStyle(sim, i);
  if (mode === "SND") resetRound(sim); else for (const s of sim.sides) s.players.forEach((p, k) => spawnAt(sim, p, k));
  ev(sim, "info", `${E_MODES[mode]} sur ${mapName}.`);
  return sim;
}
const E_MODES = { HP: "Hardpoint", SND: "Search & Destroy", HJK: "Hijack" };
function spawnAt(sim, p, k) {
  const L = sim.L, pts = sim.mode === "SND" ? L.spawns[p.side] : L.spawns[p.side].concat(L.flankSpawns[p.side]);
  let sp = pts[k % 4];
  if (sim.mode !== "SND") {
    // On réapparaît sur le point de spawn le plus loin des ennemis.
    const en = sim.sides[1 - p.side].players.filter(q => q.alive);
    if (en.length) sp = pts.slice().sort((a, b) => Math.min(...en.map(e => Math.hypot(e.x - b.x, e.y - b.y))) - Math.min(...en.map(e => Math.hypot(e.x - a.x, e.y - a.y))))[0];
  }
  p.x = p.px = sp.x + (R() - .5) * 1.5; p.y = p.py = sp.y + (R() - .5) * 1.5;
  p.hp = HPMAX; p.alive = true; p.tgt = null; p.ready = 0; p.face = p.side === 0 ? 0 : Math.PI;
}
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
function setPlan(sim, i, key) {
  const s = sim.sides[i];
  if (sim.mode === "SND") { if (sim.att === i) s.plan.att = key; else s.plan.def = key; }
  else s.plan.main = key;
  syncStyle(sim, i);
  const table = sim.mode === "SND" ? (sim.att === i ? PLANS.SND_ATT : PLANS.SND_DEF) : PLANS[sim.mode];
  ev(sim, "info", `${s.tag} passe en « ${table[key].label} ».`, { side: i });
}
function ev(sim, type, text, extra) { sim.events.push(Object.assign({ n: sim.seq++, t: Math.round(sim.t), type, text }, extra || {})); }
function aliveOf(s) { return s.players.filter(p => p.alive); }
function timeout(sim, i) {
  const s = sim.sides[i]; if (s.timeouts >= 1) return false;
  s.timeouts++; s.mom = .05; s.tilt = 0;
  const g = s.players.find(p => p.igl);
  ev(sim, "info", `Temps mort pour ${s.tag}${g ? ` : ${g.name} recadre l'équipe` : ""}.`, { side: i });
  return true;
}
function resetRound(sim) {
  sim.rt = 0; sim.planted = false; sim.plantT = 0; sim.plantProg = 0; sim.defProg = 0; sim.planter = null; sim.bomb = null; sim.seenSite = null; sim.fbDone = false;
  for (const i of [0, 1]) syncStyle(sim, i);
  const ap = curPlan(sim, sim.att);
  const ss = sim.sides[sim.att].set || {}, sv = ss.site == null ? 2 : ss.site;
  sim.site = R() < [.97, .75, .5, .25, .03][sv] ? "A" : "B";
  for (const sd of sim.sides) sd.lurkOn = R() < [0, .2, .45, .7, 1][sd.set && sd.set.lurk != null ? sd.set.lurk : 0];
  sim.stackSite = R() < .5 ? "A" : "B";
  sim.splitLane = sim.site === "A" ? 9 : 51;
  // En S&D, les attaquants partent de gauche : l'équipe qui attaque change à chaque round.
  for (const s of sim.sides) s.players.forEach((p, k) => {
    const isAtt = s === sim.sides[sim.att];
    const pts = sim.L.spawns[isAtt ? 0 : 1];
    const sp = pts[k % 4];
    p.x = p.px = sp.x; p.y = p.py = sp.y; p.hp = HPMAX; p.alive = true; p.tgt = null; p.ready = 0; p.face = isAtt ? 0 : Math.PI; p.gren = (6 + R() * 12) * (sim.sides[p.side === undefined ? 0 : p.side].utilF || 1); p.gLeft = null;
  });
  sim.attPlan = ap;
}

/* ---------- Buts de déplacement selon le mode, le plan et le rôle ---------- */
function goalFor(sim, s, p) {
  let g = goalBase(sim, s, p);
  if (!g) return g;
  // Couloir imposé : on tire l'objectif vers le haut, le milieu ou le bas de la carte.
  if (p.lane !== "auto") { const ly = { top: 9, mid: 30, bot: 51 }[p.lane]; g = { x: g.x, y: g.y + (ly - g.y) * (sim.mode === "SND" && sim.planted ? .15 : .5) }; }
  // Joueur prudent : reste un peu en retrait.
  if (p.risk === 0) { const own = p.side === 0 ? 6 : 94; g = { x: g.x + (own - g.x) * .08, y: g.y }; }
  return g;
}
function goalBase(sim, s, p) {
  const L = sim.L, i = p.side, k = s.players.indexOf(p);
  const st = s.set || {};
  const plan = curPlan(sim, i);
  const ownSpawn = { x: i === 0 ? 6 : 94, y: 30 };
  const enSpawn = { x: i === 0 ? 94 : 6, y: 30 };
  const back = i === 0 ? -1 : 1;
  if (sim.mode === "HP") {
    const H = L.hills[sim.hill], N = L.hills[(sim.hill + 1) % 5];
    const j = p.jit;
    const tp = (st.tempo == null ? 2 : st.tempo) - 2;
    if (plan === "rotation" && sim.hillT >= 44 - tp * 3 && (p.slot === "flank" || p.slot === "support")) return off(N, j.x * .6, j.y * .6);
    if (sim.hillT >= 55 - tp * 4) return off(N, j.x, j.y);
    if (s.regroup && Math.hypot(p.x - H.x, p.y - H.y) > 13) return off(lerpP(H, ownSpawn, .42), j.x, j.y * 1.5);
    if (plan === "spawns" && (p.slot === "entry" || p.slot === "flank")) return lerpP(H, enSpawn, p.slot === "entry" ? .42 : .3);
    const fw = ((st.agr == null ? 2 : st.agr) - 2) * .06;
    // Tenue de zone : combien restent dedans quand on la tient.
    const su = st.setup == null ? 2 : st.setup, holding = sim.holder === i;
    const outside = holding && k >= [4, 3, 2, 2, 1][su] && p.slot !== "entry";
    if (outside) return off(lerpP(H, enSpawn, .1 + fw), j.x, j.y * 1.2 + (k % 2 ? 5 : -5));
    if (p.slot === "long") return off(lerpP(H, ownSpawn, (plan === "colline" ? .18 : .24) - fw), j.x * .4, j.y);
    if (p.slot === "support") return off(lerpP(H, ownSpawn, .08 - fw), j.x * .5, j.y * .6);
    return off(fw > 0 ? lerpP(H, enSpawn, fw) : H, j.x * .6, j.y * .6);
  }
  if (sim.mode === "SND") {
    const site = L.sites[sim.site], other = L.sites[sim.site === "A" ? "B" : "A"];
    const att = sim.att === i;
    if (att) {
      if (sim.planted) {
        const b = sim.bomb;
        return { entry: off(b, -4, 3), flank: off(b, -3, -4), support: off(b, -9, 0), long: { x: b.x - 18, y: 30 } }[p.slot];
      }
      const laneY = sim.site === "A" ? 9 : 51, otherY = sim.site === "A" ? 51 : 9;
      const go = Math.max(0, { rush: 0, defaut: 32, lent: 52, split: 20 }[plan] - ((st.tempo == null ? 2 : st.tempo) - 2) * 7);
      // Lurker : un joueur part seul par l'autre couloir et prend à revers.
      if (p.irole === "lurk" || (st.lurk && p.slot === "flank" && s.lurkOn)) {
        if (sim.rt < go + 10) return { x: 58 + ((st.agr || 2) - 2) * 3, y: otherY };
        return off(site, 3, sim.site === "A" ? 6 : -6);
      }
      if (sim.rt >= go) {
        if (plan === "split" && (p.slot === "flank" || p.slot === "long")) return sim.rt >= go + 6 ? off(site, -2, sim.site === "A" ? 4 : -4) : { x: site.x - 6, y: 30 };
        return off(site, p.slot === "long" ? -10 : -1 + p.jit.x * .3, p.jit.y * .3);
      }
      if (plan === "split") return (p.slot === "entry" || p.slot === "support") ? { x: 55, y: laneY + (laneY < 30 ? 2 : -2) } : { x: 54, y: 30 };
      const depth = (plan === "lent" ? 32 : 44) + ((st.agr == null ? 2 : st.agr) - 2) * 4;
      return { entry: { x: depth, y: 30 }, flank: { x: depth, y: otherY }, support: { x: depth - 4, y: laneY }, long: { x: depth - 10, y: 30 } }[p.slot];
    }
    // Défense
    if (sim.planted) return off(sim.bomb, 2 + p.jit.x * .3, p.jit.y * .3);
    const rot = sim.seenSite && sim.rt > [99, 9, 4, 2, 0][st.rotate == null ? 2 : st.rotate];
    const sA = L.sites.A, sB = L.sites.B;
    if (plan === "stack") {
      const st = L.sites[sim.stackSite], ot = L.sites[sim.stackSite === "A" ? "B" : "A"];
      if (p.slot === "long") return rot ? off(L.sites[sim.seenSite], 6, 0) : off(ot, 4, 0);
      return off(st, 3 + p.jit.x * .5, p.jit.y * .5);
    }
    if (plan === "agressif" && sim.rt < 26 && (p.slot === "entry" || p.slot === "flank")) return { x: 56, y: p.slot === "entry" ? 30 : (k % 2 ? 9 : 51) };
    if (rot && (p.slot === "support" || p.slot === "entry" || (st.rotate === 4 && p.slot !== "long"))) return off(L.sites[sim.seenSite], 4, p.jit.y * .4);
    return { entry: { x: 64, y: 30 }, flank: off(sA, 4, 2), support: off(sB, 4, -2), long: { x: 78, y: 30 } }[p.slot];
  }
  // Hijack : on se bat autour du Data Spike, on le pousse vers la Comm Station adverse.
  const len = laneLen(L), spk = sim.spike;
  const ahead = lanePt(L, sim.pos + (i === 0 ? 10 : -10)), behind = lanePt(L, sim.pos + (i === 0 ? -9 : 9));
  if (plan === "push") return { entry: off(ahead, p.jit.x * .3, p.jit.y * .4), flank: off(lanePt(L, sim.pos + (i === 0 ? 5 : -5)), 0, p.jit.y), support: off(spk, p.jit.x * .3, p.jit.y * .3), long: off(spk, -back * -2, p.jit.y) }[p.slot];
  if (plan === "intercept") return { entry: off(spk, p.jit.x * .3, p.jit.y * .3), flank: off(spk, 0, p.jit.y * .6), support: off(behind, 0, p.jit.y * .5), long: off(behind, back * 4, 0) }[p.slot];
  return { entry: off(spk, p.jit.x * .3, p.jit.y * .3), flank: off(spk, p.jit.x * .3, p.jit.y * .5), support: off(spk, back * 3, p.jit.y * .4), long: off(behind, 0, p.jit.y * .3) }[p.slot];
}

/* ---------- Combat ---------- */
function stepMap(sim, dt) {
  dt = dt || .5;
  if (sim.done) return;
  sim.t += dt;
  const A = sim.sides[0], B = sim.sides[1];
  for (const s of sim.sides) { s.mom *= Math.pow(.985, dt * 2); s.tilt *= Math.pow(.995, dt * 2); }
  if (sim.mode === "HP") hpTick(sim, dt);
  if (sim.mode === "SND") sndTick(sim, dt);
  if (sim.mode === "HJK") hjkTick(sim, dt);
  if (sim.done) return;
  // Réapparitions
  if (sim.mode !== "SND") for (const s of sim.sides) s.players.forEach((p, k) => { if (!p.alive) { p.rt -= dt; if (p.rt <= 0) spawnAt(sim, p, k); } });
  // Déplacements
  for (const s of sim.sides) for (const p of s.players) {
    if (!p.alive) continue;
    p.px = p.x; p.py = p.y;
    if (sim.mode === "SND" && (p.id === sim.planter || p.defusing)) continue;
    const engaged = p.tgt && p.tgt.alive;
    const ag = s.set ? s.set.agr : 2;
    const sp = RUN * (.95 + p.mv * .1) * (engaged ? .25 + (ag - 2) * .05 + (p.risk === 2 ? .08 : p.risk === 0 ? -.06 : 0) : 1);
    // Contact : un ennemi tout proche mais caché derrière un mur, on va le chercher au lieu de rester planté.
    let goal = null;
    if (!engaged) {
      let bd = 11 + (ag - 2) * 2.2 + (p.risk === 2 ? 3 : p.risk === 0 ? -3 : 0);
      for (const e of sim.sides[1 - p.side].players) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < bd && !los(sim.L, p, e)) { bd = d; goal = e; }
      }
      if (goal) p.hunt = (p.hunt || 0) + dt; else p.hunt = 0;
      if (goal && p.hunt > 6) { goal = null; if (p.hunt > 9) p.hunt = 0; } // ne pas courir après quelqu'un sans fin
    }
    moveToward(sim.L, p, goal ? { x: goal.x, y: goal.y } : goalFor(sim, s, p), sp * dt);
  }
  // Repérage et tirs
  combat(sim, dt);
  // Récupération de la vie
  for (const s of sim.sides) for (const p of s.players) if (p.alive && sim.t - p.lastHit > 4.5) p.hp = Math.min(HPMAX, p.hp + 60 * dt);
}
// Avantage tactique : le plan qui contre celui d'en face gagne plus souvent ses duels (lecture de jeu, timings).
function planAcc(sim, i) {
  const me = sim.sides[i], op = sim.sides[1 - i];
  if (sim.mode === "SND") {
    const att = sim.att, v = (SND_MATRIX[curPlan(sim, att)] || {})[curPlan(sim, 1 - att)] || 0;
    const ex = v >= 0 ? sim.sides[att].exec : sim.sides[1 - att].exec;
    return (i === att ? v : -v) * .022 * ex + setAcc(sim, i);
  }
  const T = PLANS[sim.mode], a = curPlan(sim, i), b = curPlan(sim, 1 - i);
  let v = 0;
  if (T[a] && T[a].beats === b) v = .055 * me.exec;
  if (T[b] && T[b].beats === a) v = -.055 * op.exec;
  return v + setAcc(sim, i);
}
// Compensation : aucun réglage ne doit être bon (ou mauvais) en soi, seulement face à ce que joue l'adversaire.
function setComp(mode, st) {
  if (mode === "HP") return [.04, .02, 0, -.015, -.03][st.agr] + [-.012, -.006, 0, .004, .008][st.spread] + [-.012, -.006, 0, .004, .008][st.setup == null ? 2 : st.setup];
  if (mode === "SND") return [-.01, -.005, 0, .005, .01][st.agr] + [-.012, -.006, 0, .004, .008][st.tempo] * -1;
  return [.02, .01, 0, -.008, -.016][st.agr];
}
// Réglages personnalisés : contre-tactique bien exécutée (IGL, familiarité) = duels plus faciles.
function setAcc(sim, i) {
  const me = sim.sides[i], op = sim.sides[1 - i];
  const e = styleEdge(me.set, op.set);
  const ex = e >= 0 ? me.exec * (.4 + .6 * me.fam) : op.exec * (.4 + .6 * op.fam);
  const ai = me.id !== sim.user && op.id !== sim.user ? .45 : 1; // entre deux équipes IA, l'effet est atténué
  return clamp(e * .026, -.068, .068) * ex * ai * (sim.mode === "SND" ? .7 : 1);
}
function combat(sim, dt) {
  const pa = [planAcc(sim, 0), planAcc(sim, 1)];
  // Gros écart au score : l'équipe menée prend plus de risques et s'adapte, celle qui mène se relâche un peu.
  if (sim.mode !== "SND") { const gap = sim.score[0] - sim.score[1], k = clamp((Math.abs(gap) - (sim.mode === "HP" ? 60 : 50)) / 100, 0, .6) * .05; if (k) { const lead = gap > 0 ? 0 : 1; pa[lead] -= k; pa[1 - lead] += k; } }
  const L = sim.L;
  const all = shuffle(sim.sides[0].players.concat(sim.sides[1].players).filter(p => p.alive));
  // 1. Repérage : chaque joueur cherche l'ennemi visible le plus proche.
  for (const p of all) {
    if (p.tgt && (!p.tgt.alive || !los(L, p, p.tgt) || Math.hypot(p.tgt.x - p.x, p.tgt.y - p.y) > WEAPONS[p.wpn].range)) p.tgt = null;
    if (p.tgt) continue;
    let best = null, bd = 1e9;
    for (const e of all) {
      if (e.side === p.side) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d > WEAPONS[p.wpn].range + 4 || d > bd) continue;
      if (!los(L, p, e)) continue;
      // Chance de repérer : la distance, la lecture de jeu du joueur, la discrétion (créativité) de la cible.
      let ch = dt * (2.4 - d / 26) * (.9 + p.iq * .2) * (e.slot === "flank" ? 1.02 - e.cr * .2 : 1);
      if (e.tgt === p) ch *= 2.2; // il me tire dessus
      if (sim.mode === "HP" && sim.holder === e.side && e.inHill) ch *= 1.7; // les joueurs dans la zone sont à une place connue
      if (d < 6) ch = Math.max(ch, .9); // à bout portant, on se voit forcément
      if (R() < ch) { best = e; bd = d; }
    }
    if (best) { p.tgt = best; p.ready = p.react * (.8 + R() * .5); if (best.tgt !== p) p.surprise = true; else p.surprise = false; }
  }
  // 2. Tirs : tout le monde tire en même temps, les dégâts s'appliquent ensuite.
  const hits = [];
  for (const p of all) {
    if (!p.alive || !p.tgt || !p.tgt.alive) { p.fire = 0; continue; }
    if (p.ready > 0) { p.ready -= dt; p.fire = 0; continue; }
    const e = p.tgt, s = sim.sides[p.side];
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    let acc = (sim.mode === "SND" ? .4 + p.aim * .24 : .45 + p.aim * .16) + s.day + (s.swing || 0) + s.mom - s.tilt * .02 + pa[p.side] + (p.accMod || 0) + (s.set ? setComp(sim.mode, s.set) : 0);
    if (e.tgt !== p) acc += .08;                           // la cible ne me voit pas
    if (sim.mode === "SND") { const al = aliveOf(s).length, en = aliveOf(sim.sides[1 - p.side]).length; if (al === 1 && en > 1) acc += (p.cl - .55) * .25; }
    acc -= e.mv * .06;                                      // une cible mobile est plus dure à toucher
    acc = clamp(acc, .12, .92);
    const dmg = WEAPONS[p.wpn].dps(d) * (sim.meta[p.wpn] || 1) * dt * acc * (.85 + R() * .3);
    p.fire = .25; p.face = Math.atan2(e.y - p.y, e.x - p.x);
    hits.push({ p, e, dmg, d });
  }
  for (const h of shuffle(hits)) {
    const { p, e, d } = h;
    if (!e.alive) continue;
    const dmg = h.dmg;
    e.hp -= dmg; e.lastHit = sim.t; p.dmg += Math.min(dmg, Math.max(0, e.hp + dmg));
    if (!e.tgt) { e.tgt = p; e.ready = e.react * 1.3; }
    if (e.hp <= 0) kill(sim, p, e, p.wpn, d);
  }
  // 3. Grenades : un joueur lance sur un groupe d'ennemis repérés.
  for (const p of all) {
    if (!p.alive) continue;
    p.gren -= dt; if (p.gren > 0) continue;
    const en = sim.sides[1 - p.side].players.filter(e => e.alive && Math.hypot(e.x - p.x, e.y - p.y) < 22);
    if (!en.length) { p.gren = 1; continue; }
    const tgt = en[Math.floor(R() * en.length)];
    p.gren = (22 + R() * 14) * (sim.sides[p.side].utilF || 1);
    // Une grenade par vie : la lancer tôt et souvent, c'est moins précis ; la garder, c'est la placer au bon moment.
    const ul = sim.sides[p.side].set ? sim.sides[p.side].set.util : 2;
    if (p.gLeft == null) p.gLeft = ul >= 4 ? 2 : 1;
    if (p.gLeft <= 0) continue;
    p.gLeft--;
    const uq = [1.4, 1.18, 1, .9, .68][ul];
    if (R() > (.35 + p.ut * .45) * uq) continue; // grenade ratée
    for (const e of en) {
      const dd = Math.hypot(e.x - tgt.x, e.y - tgt.y);
      if (dd > 4.5) continue;
      const dmg = (70 + p.ut * 40) * (1 - dd / 6);
      e.hp -= dmg; e.lastHit = sim.t;
      if (e.hp <= 0) kill(sim, p, e, "GRE", Math.hypot(e.x - p.x, e.y - p.y));
    }
    ev(sim, "util", `Grenade de ${p.name}.`, { side: p.side, x: tgt.x, y: tgt.y });
  }
}
function kill(sim, k, v, wpn, d) {
  if (!v.alive) return;
  const unaware = v.tgt !== k;
  v.alive = false; v.hp = 0; v.gLeft = null; v.rt = sim.mode === "HJK" ? 7 : RESPAWN; v.tgt = null; v.fire = 0; v.defusing = false;
  k.k++; v.d++;
  if (sim.t - k.multiT < 3.5) k.multi++; else k.multi = 1;
  k.multiT = sim.t;
  const why = wpn === "GRE" ? "à la grenade" : d < 9 ? "au corps à corps" : d > 30 ? "de loin" : "";
  const tags = [];
  if (unaware && wpn !== "GRE") tags.push("pris à revers");
  ev(sim, "kill", `${k.name} élimine ${v.name}${why ? " " + why : ""}${tags.length ? ` (${tags.join(", ")})` : ""}`, { side: k.side, killer: k.id, victim: v.id, wpn, x: v.x, y: v.y });
  if (k.multi === 2) ev(sim, "kill2", `Double kill pour ${k.name}.`, { side: k.side });
  if (k.multi === 3) ev(sim, "big", `Triple kill pour ${k.name} !`, { side: k.side });
  if (k.multi === 4) ev(sim, "big", `${k.name} efface toute l'équipe adverse !`, { side: k.side });
  if (sim.mode === "SND") {
    if (!sim.fbDone) { sim.fbDone = true; k.fb++; ev(sim, "obj", `Premier sang pour ${k.name}.`, { side: k.side }); }
    if (v.id === sim.planter && !sim.planted) { sim.planter = null; sim.plantProg = 0; }
  }
  // Le tilt monte chez l'équipe qui perd ses joueurs.
  const s = sim.sides[v.side]; s.tilt = clamp(s.tilt + .08 * (1.3 - v.tiltR), 0, 2.5);
  sim.sides[k.side].mom = clamp(sim.sides[k.side].mom + .004, -.03, .03); s.mom = clamp(s.mom - .003, -.03, .03);
}
function finishMap(sim, w) { if (sim.done) return; sim.done = true; sim.winner = w; ev(sim, "end", `${sim.sides[w].tag} remporte ${sim.map} (${sim.score[0]}-${sim.score[1]}).`, { side: w }); }

/* ---------- Hardpoint ---------- */
function hpTick(sim, dt) {
  sim.hillT += dt;
  if (sim.hillT >= 60) {
    sim.hillT -= 60; sim.hill = (sim.hill + 1) % 5; sim.holder = -1;
    // Chaque zone a sa propre dynamique : une équipe peut gagner une zone sur laquelle elle était moins bien partie.
    for (const s of sim.sides) s.swing = clamp(gauss() * .07, -.14, .14);
    for (const s of sim.sides) for (const p of s.players) p.jit = { x: (R() - .5) * 5, y: (R() - .5) * 5 };
    ev(sim, "obj", `La zone tourne : P${sim.hill + 1}.`);
  }
  const H = sim.L.hills[sim.hill];
  const inZ = s => s.players.filter(p => { p.inHill = p.alive && Math.hypot(p.x - H.x, p.y - H.y) <= 6; return p.inHill; });
  const a = inZ(sim.sides[0]), b = inZ(sim.sides[1]);
  // Regroupement : l'équipe qui doit casser la zone attend d'être au moins 3 avant de repartir (pas d'arrivées une par une).
  for (let i = 0; i < 2; i++) {
    const s = sim.sides[i], alive = s.players.filter(p => p.alive).length;
    const rg = s.set && s.set.regroup != null ? s.set.regroup : 2, need = [1, 2, 3, 4, 4][rg], maxW = [0, 3, 5, 7, 10][rg];
    if (sim.holder === 1 - i && alive < need) s.waitT = (s.waitT || 0) + dt; else s.waitT = 0;
    s.regroup = sim.holder === 1 - i && alive < need && s.waitT < maxW;
  }
  let h = -1;
  if (a.length && !b.length) h = 0; else if (b.length && !a.length) h = 1;
  sim.contested = a.length > 0 && b.length > 0;
  if (h >= 0 && h !== sim.holder) { ev(sim, "obj", sim.holder >= 0 ? `${sim.sides[h].tag} casse la zone P${sim.hill + 1} !` : `${sim.sides[h].tag} prend la zone P${sim.hill + 1}.`, { side: h }); sim.holder = h; }
  if (h < 0 && !sim.contested && sim.holder >= 0) sim.holder = -1;
  if (h >= 0) {
    sim.acc[h] += dt;
    while (sim.acc[h] >= 1) { sim.acc[h] -= 1; sim.score[h]++; for (const p of (h ? b : a)) p.obj++; if (sim.score[h] >= sim.target) return finishMap(sim, h); }
  }
  if (sim.t >= sim.limit) finishMap(sim, sim.score[0] >= sim.score[1] ? 0 : 1);
}

/* ---------- Search & Destroy ---------- */
function sndTick(sim, dt) {
  sim.rt += dt;
  const att = sim.att, def = 1 - att;
  const A = sim.sides[att], D = sim.sides[def];
  if (sim.rt <= dt + 1e-6) ev(sim, "info", `Round ${sim.round + 1} · ${A.tag} attaque (${PLANS.SND_ATT[curPlan(sim, att)].label}).`, { side: att });
  const site = sim.L.sites[sim.site];
  // Les défenseurs repèrent le site visé quand un attaquant y entre.
  if (!sim.seenSite) for (const p of aliveOf(A)) if (Math.hypot(p.x - site.x, p.y - site.y) < 16 && aliveOf(D).some(d => los(sim.L, d, p))) { sim.seenSite = sim.site; ev(sim, "info", `${D.tag} a repéré l'attaque sur ${sim.site}.`, { side: def }); break; }
  // Pose de la bombe
  if (!sim.planted) {
    const near = aliveOf(A).filter(p => Math.hypot(p.x - site.x, p.y - site.y) < 3.5);
    const pl = sim.planter && near.find(p => p.id === sim.planter) || near[0];
    if (pl) {
      if (sim.planter !== pl.id) { sim.planter = pl.id; sim.plantProg = 0; }
      sim.plantProg += dt;
      if (sim.plantProg >= 5) { sim.planted = true; sim.plantT = sim.rt; sim.bomb = { x: site.x, y: site.y }; pl.obj++; ev(sim, "obj", `${pl.name} pose la bombe sur ${sim.site}.`, { side: att }); sim.planter = pl.id; }
    } else { sim.planter = null; sim.plantProg = 0; }
  } else {
    // Désamorçage
    const near = aliveOf(D).filter(p => Math.hypot(p.x - sim.bomb.x, p.y - sim.bomb.y) < 3);
    for (const p of D.players) p.defusing = false;
    if (near.length) { near[0].defusing = true; sim.defProg += dt; if (sim.defProg >= 7.5) { near[0].obj++; return endRound(sim, def, `${near[0].name} désamorce`); } }
    else sim.defProg = 0;
  }
  const nA = aliveOf(A).length, nD = aliveOf(D).length;
  if (nD === 0) return endRound(sim, att, "élimine toute l'équipe adverse");
  if (nA === 0 && !sim.planted) return endRound(sim, def, "élimine toute l'équipe adverse");
  if (sim.planted && sim.rt - sim.plantT >= 45) return endRound(sim, att, "fait exploser la bombe");
  if (!sim.planted && sim.rt >= 90) return endRound(sim, def, "tient jusqu'à la fin du temps");
}
function endRound(sim, w, why) {
  const att = sim.att;
  const al = aliveOf(sim.sides[w]);
  if (al.length === 1 && aliveOf(sim.sides[1 - w]).length === 0 && sim.sides[w].players.filter(p => !p.alive).length >= 2) ev(sim, "big", `Clutch de ${al[0].name} !`, { side: w });
  sim.score[w]++;
  sim.rounds.push({ w, att, ap: curPlan(sim, att), dp: curPlan(sim, 1 - att), site: sim.site, planted: sim.planted });
  sim.usage[att][curPlan(sim, att)] = (sim.usage[att][curPlan(sim, att)] || 0) + 1;
  ev(sim, "round", `Round ${sim.round + 1} pour ${sim.sides[w].tag} : ${why}. ${sim.score[0]}-${sim.score[1]}.`, { side: w });
  if (sim.score[w] >= sim.target) return finishMap(sim, w);
  sim.round++; sim.att = 1 - sim.att;
  if (sim.round === 5) ev(sim, "info", "Les équipes alternent l'attaque à chaque round.");
  resetRound(sim);
}

/* ---------- Hijack ----------
   Le Data Spike avance sur la route centrale. Une équipe le pousse vers la Comm Station adverse quand elle a des joueurs
   autour et pas l'adversaire ; plus il y a de joueurs, plus il avance vite. Contesté, il s'arrête.
   Points par seconde de poussée dans la moitié adverse (plus on est profond, plus ça rapporte), +60 à la livraison. Premier à 200. */
function laneMid(L) { laneLen(L); if (L.laneMid != null) return L.laneMid; let best = 0, bd = 1e9; for (let d = 0; d <= L.laneLen; d += .5) { const q = lanePt(L, d), v = Math.abs(q.x - 50); if (v < bd) { bd = v; best = d; } } return (L.laneMid = best); }
function laneLen(L) { if (L.laneLen) return L.laneLen; let s = 0; L.laneCum = [0]; for (let i = 1; i < L.lane.length; i++) { s += Math.hypot(L.lane[i].x - L.lane[i - 1].x, L.lane[i].y - L.lane[i - 1].y); L.laneCum.push(s); } L.laneLen = s; return s; }
function lanePt(L, d) {
  const len = laneLen(L); d = clamp(d, 0, len);
  for (let i = 1; i < L.lane.length; i++) if (L.laneCum[i] >= d) { const a = L.lane[i - 1], b = L.lane[i], f = (d - L.laneCum[i - 1]) / Math.max(.001, L.laneCum[i] - L.laneCum[i - 1]); return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }; }
  return L.lane[L.lane.length - 1];
}
function hjkTick(sim, dt) {
  const L = sim.L, len = laneLen(L);
  if (sim.pause > 0) { sim.pause -= dt; return; }
  const near = s => s.players.filter(p => p.alive && Math.hypot(p.x - sim.spike.x, p.y - sim.spike.y) <= 6);
  const a = near(sim.sides[0]), b = near(sim.sides[1]);
  let h = -1;
  if (a.length && !b.length) h = 0; else if (b.length && !a.length) h = 1;
  sim.contested = a.length > 0 && b.length > 0;
  if (h >= 0 && h !== sim.holder) ev(sim, "obj", `${sim.sides[h].tag} prend le contrôle du Data Spike.`, { side: h });
  if (h >= 0 || sim.contested) sim.holder = h;
  if (h >= 0) {
    const n = h ? b.length : a.length;
    sim.pos += (h === 0 ? 1 : -1) * (1.8 + n * .5) * dt;
    sim.spike = lanePt(L, sim.pos);
    // Les points ne tombent que dans la moitié adverse : reprendre le Spike chez soi ne rapporte rien.
    const deep = h === 0 ? sim.spike.x > 50 : sim.spike.x < 50;
    if (deep) sim.acc[h] += dt * (1 + Math.abs(sim.spike.x - 50) / 50);
    while (sim.acc[h] >= 1) { sim.acc[h] -= 1; sim.score[h]++; for (const p of (h ? b : a)) p.obj++; if (sim.score[h] >= sim.target) return finishMap(sim, h); }
    if (sim.pos >= len - 2 || sim.pos <= 2) {
      const w = h; sim.deliveries[w]++; sim.score[w] = Math.min(sim.target, sim.score[w] + 60);
      const hero = (w ? b : a)[0];
      ev(sim, "round", `${sim.sides[w].tag} livre le Data Spike${hero ? ` (${hero.name})` : ""} ! +60 points. ${sim.score[0]}-${sim.score[1]}.`, { side: w });
      if (sim.score[w] >= sim.target) return finishMap(sim, w);
      sim.pos = laneMid(L); sim.spike = lanePt(L, sim.pos); sim.holder = -1; sim.pause = 4;
      for (const s of sim.sides) s.players.forEach((p, k) => { p.alive = true; spawnAt(sim, p, k); });
      return;
    }
  }
  sim.x = clamp(sim.pos / len * 100, 0, 100);
  if (sim.t >= sim.limit) {
    if (sim.score[0] !== sim.score[1]) return finishMap(sim, sim.score[0] > sim.score[1] ? 0 : 1);
    if (sim.t >= sim.limit + 120) finishMap(sim, sim.x > 50 ? 0 : 1);
  }
}
function runMap(sim) { let g = 0; while (!sim.done && g++ < 4000) { aiAdjust(sim); stepMap(sim, .5); } if (!sim.done) finishMap(sim, sim.score[0] >= sim.score[1] ? 0 : 1); return sim; }
// L'IA change parfois de plan quand elle est menée, et prend son temps mort.
function aiAdjust(sim, human) {
  for (const i of [0, 1]) {
    if (human === i) continue;
    const behind = sim.score[1 - i] - sim.score[i];
    const big = sim.mode === "HP" ? behind > 40 : behind >= 2;
    if (!big) continue;
    if (sim.sides[i].timeouts < 1 && R() < .003) timeout(sim, i);
    if (R() < (sim.mode === "SND" ? .004 : .0015)) {
      const table = sim.mode === "SND" ? (sim.att === i ? PLANS.SND_ATT : PLANS.SND_DEF) : PLANS[sim.mode];
      const cur = curPlan(sim, i); const opts = Object.keys(table).filter(k => k !== cur);
      setPlan(sim, i, pick(opts));
    }
    // L'IGL adverse ajuste aussi ses réglages quand ça tourne mal.
    if (R() < (sim.mode === "SND" ? .003 : .0012)) { const sd = sim.sides[i], k = pick(["agr", "tempo", "util", "spread"]); sd.set = Object.assign({}, sd.set, { [k]: clamp(sd.set[k] + (R() < .5 ? -1 : 1) * ri(1, 2), 0, 4) }); }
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
  // Forme de l'équipe sur toute la série (bon ou mauvais jour), en plus de la forme de chaque map.
  if (!ser.form) ser.form = [clamp(gauss() * .04, -.08, .08), clamp(gauss() * .04, -.08, .08)];
  const sim = createMapSim(S, m.mode, m.map, [ser.a, ser.b], [plansFor(S, ser.a, m.mode, m.map), plansFor(S, ser.b, m.mode, m.map)], ser.maps.length);
  sim.sides.forEach((sd, i) => { sd.day += ser.form[i] * (m.mode === "SND" ? .7 : 1); });
  return sim;
}
function recordMap(S, ser, sim) {
  const startPlans = sim.startPlans || null;
  ser.maps.push({ mode: sim.mode, map: sim.map, score: sim.score.slice(), winner: sim.winner, rounds: sim.rounds || null,
    plans: sim.sides.map(s => s.plan.main || `${s.plan.att}/${s.plan.def}`), start: startPlans });
  ser.wins[sim.winner]++;
  for (const s of sim.sides) for (const p of s.players) {
    const st = ser.stats[p.id] || (ser.stats[p.id] = { k: 0, d: 0, maps: 0, obj: 0, hp: 0, fb: 0, dmg: 0, side: s.id });
    st.k += p.k; st.d += p.d; st.maps++; st.fb += p.fb; st.dmg += p.dmg;
    if (sim.mode === "SND") st.obj += p.obj; else st.hp += p.obj;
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
  famUp(S, ser.a, sim.mode); famUp(S, ser.b, sim.mode);
  if (ser.wins[sim.winner] >= ser.firstTo) { ser.done = true; ser.winner = sim.winner === 0 ? ser.a : ser.b; }
}
function famUp(S, tid, mode) { const t = S.teams[tid]; if (t && t.fam) t.fam[mode] = clamp((t.fam[mode] || .8) + .06, .35, 1); }
function bump(S, key, win) { const a = S.analysis[key] || (S.analysis[key] = { n: 0, w: 0 }); a.n++; if (win) a.w++; }
function simSeries(S, a, b, firstTo, label) {
  const ser = newSeries(S, a, b, firstTo, label);
  while (!ser.done) recordMap(S, ser, runMap(mapSimFor(S, ser)));
  return ser;
}
function matchRating(st) {
  const m = Math.max(1, st.maps);
  return r1(clamp(6.2 + clamp((st.k - st.d) / Math.max(1, st.k + st.d) * 6.5, -3, 3) + (st.hp || 0) / m * .006 + st.obj * .25 / m + st.fb * .12, 3, 10));
}
function applySeries(S, ser) {
  for (const [pid, st] of Object.entries(ser.stats)) {
    const p = S.players[pid]; if (!p) continue;
    st.rating = matchRating(st);
    p.ss.maps += st.maps; p.ss.k += st.k; p.ss.d += st.d; p.ss.obj += st.obj; p.ss.series++; p.ss.rating += st.rating;
    p.car.maps += st.maps; p.car.k += st.k; p.car.d += st.d;
    // Historique des derniers matchs (courbe de forme de la fiche joueur).
    p.hist = p.hist || [];
    p.hist.push({ r: st.rating, k: st.k, d: st.d, opp: st.side === ser.a ? ser.b : ser.a, w: ser.winner === st.side, date: S.date });
    if (p.hist.length > 10) p.hist.shift();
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
      p.fatigue = clamp(p.fatigue + 3 + ser.maps.length * 1.2, 0, 100);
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
    else {
      out.others.push(res);
      // Actualités de la ligue : surprises, balayages, grosses performances.
      const w = ser.winner, l = w === a ? b : a, sc = w === a ? ser.wins : ser.wins.slice().reverse();
      const mvp = res.mvp && S.players[res.mvp], mst = mvp && ser.stats[res.mvp];
      if (teamNote(S, l) - teamNote(S, w) >= 1) addNews(S, `Surprise : ${S.teams[w].name} bat ${S.teams[l].name} ${sc.join("-")}.`);
      else if (mst && mst.k - mst.d >= 30 && (!out.star || mst.k - mst.d > out.star.diff)) out.star = { diff: mst.k - mst.d, text: `${mvp.name} écrase la série (${mst.k} kills, ${mst.d} morts) : ${S.teams[w].tag} bat ${S.teams[l].tag} ${sc.join("-")}.` };
      else if (sc[1] === 0 && e.type !== "qual") addNews(S, `${S.teams[w].name} balaie ${S.teams[l].name} ${sc.join("-")}.`);
    }
    winners.push(ser.winner);
    if (e.type === "qual") {
      const w = ser.winner, l = w === a ? b : a, md = Math.abs(ser.wins[0] - ser.wins[1]);
      S.qual[w].w++; S.qual[w].md += md; S.qual[l].l++; S.qual[l].md -= md;
    }
  }
  if (out.star) addNews(S, out.star.text); // une seule grosse performance par journée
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
// Recrutement d'urgence : le meilleur agent libre signe 1 an à son salaire demandé (pour pouvoir aligner 4 joueurs).
function emergencyPick(S) {
  return Object.values(S.players).filter(p => !p.teamId).sort((a, b) => roleNote(b) - roleNote(a))[0] || null;
}
function emergencySign(S) {
  const p = emergencyPick(S); const ut = S.teams[S.userTeam];
  if (!p || ut.roster.length >= 6) return null;
  p.teamId = ut.id; ut.roster.push(p.id); p.salary = salaryAsk(p); p.until = S.season;
  addNews(S, `${p.name} rejoint ${ut.name} en urgence.`);
  if (starters(S, S.userTeam).length === 4 && !starters(S, S.userTeam).some(q => q.igl)) setIgl(S, S.userTeam);
  return p;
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
function setRole(S, pid, role) { const p = S.players[pid]; if (p && (p.teamId === S.userTeam || userAcademies(S).some(a => a.id === p.teamId)) && ROLES[role]) p.role = role; }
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
// Réglages adverses vus par l'analyste : exacts s'il est bon, approximatifs sinon. Sans analyste : rien.
function scoutSet(S, tid) {
  const q = staffQ(S, "analyst"), it = intelOf(S, tid);
  // Un scrim récent donne les vrais réglages, même sans analyste.
  if (it) { const out = JSON.parse(JSON.stringify(it.set)); out.exact = true; out.fromScrim = it.date; return out; }
  if (!q) return null;
  const t = S.teams[tid]; ensureTactics(S, t);
  const noise = q >= 15 ? 0 : q >= 11 ? .5 : 1;
  const out = {};
  for (const m of ["HP", "SND", "HJK"]) { out[m] = {}; for (const k of SET_KEYS[m]) out[m][k] = clamp(Math.round(t.set[m][k] + (noise ? (R() - .5) * 2 * noise : 0)), 0, 4); }
  out.exact = !noise; return out;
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
  // Les résultats des saisons passées sont allégés (sans stats détaillées) pour que les sauvegardes restent petites.
  for (const r of S.results) { delete r.stats; if (r.maps) r.maps = r.maps.map(m => ({ mode: m.mode, map: m.map, score: m.score, winner: m.winner })); }
  if (S.results.length > 600) S.results = S.results.slice(-600);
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
  // Fin des prêts : retour à l'académie.
  for (const p of Object.values(S.players)) if (p.loan && p.loan.until < S.season) { const ac = S.teams[p.loan.from]; removeFromTeam(S, p); p.loan = null; if (ac && ac.roster.length < 6) { p.teamId = ac.id; ac.roster.push(p.id); } }
  // Nouveaux talents dans les académies (contrats de jeunes renouvelés).
  for (const id of S.acOrder || []) {
    const ac = S.teams[id]; if (!ac) continue;
    for (const pid of ac.roster) { const p = S.players[pid]; if (p && p.until < S.season) p.until = S.season + 1; }
    const fresh = [];
    while (ac.roster.length < 5 || (ac.roster.length < 6 && fresh.length < 1)) { const p = youth(S, null, null, id); ac.roster.push(p.id); fresh.push(p); }
    setIgl(S, id);
    if (userAcademies(S).some(a => a.id === id) && fresh.length) msg(S, { from: ac.name, subject: "Nouveaux talents à l'académie", kind: "staff", body: `${fresh.map(p => `${p.name} (${p.age} ans, ${ROLES[p.role].long}, potentiel ${r1(p.pot)})`).join(", ")} rejoin${fresh.length > 1 ? "gnent" : "t"} ${ac.name}.` });
  }
  for (const id of S.order.concat(S.chOrder)) if (id !== S.userTeam) aiRefill(S, id);
  for (const id of S.order) if (id !== S.userTeam) { S.teams[id].tactics = aiTactics(); S.teams[id].set = null; }
  ensureAll(S);
  S.date = `${S.season - 1}-12-05`;
  S.phase = "season"; S.champion = null; S.titles = S.titles || []; S.fans0 = S.fans;
  S.objective = objectiveFor(S);
  buildSeason(S);
  msg(S, { from: "Direction", subject: `Saison ${S.season}`, kind: "board", body: `Nouvelle saison, nouveau Call of Duty : la maîtrise des modes repart en partie à zéro.\n\nObjectif : ${S.objective.label}.` });
  if (starters(S, S.userTeam).length < 4) msg(S, { from: "Staff", subject: "Effectif incomplet", kind: "staff", body: "Il te manque des joueurs pour aligner 4 titulaires. Passe par le Marché avant le premier match." });
  sponsorOffers(S, 3);
}

/* ---------- Académies ---------- */
// Vraies académies Challengers 2027 : Huntsmen (OpTic Texas), Falcons Academy (Riyadh Falcons),
// Gentle Green et Gentle Pink (Paris Gentle Mates). [nom, nationalité, âge, niveau] ; niveau plus haut pour les anciens joueurs de CDL.
const ACADEMIES = {
  OPT: [{ name: "Huntsmen", tag: "HUNT", players: [["oJohnny", "US"], ["Brack", "US"], ["Swooty", "US"]] }],
  RYD: [{ name: "Falcons Academy", tag: "FALA", players: [["qk4b", "US"], ["Roxas", "US"], ["GloFrosty", "US"], ["KingAbody", "SA"]] }],
  PAR: [
    { name: "Gentle Green", tag: "M8G", color: "#3FAE5A", players: [["Flames", "US", 23, 13], ["Diamondcon", "CA", 22, 12.8], ["Craze", "US", 22, 13], ["Gwinn", "US", 22, 12.8]] },
    { name: "Gentle Pink", tag: "M8P", players: [["Ruper", "MX"], ["KB", "US"], ["Prodahh", "US"], ["Manny", "US"]] },
  ],
};
const ACADEMY_COST = 300000, ACADEMY_MONTHLY = 12000;
function youth(S, name, nat, tid, base) {
  const p = makePlayer({ name: name || uniqueName(S), nat: nat || pick(NATS), base: base || rnd(9.6, 12.4), age: ri(17, 20), teamId: tid, real: !!name });
  p.pot = clamp(r1(Math.max(p.pot, roleNote(p) + rnd(1.5, 4.5))), 1, 20);
  p.salary = Math.round(rnd(14000, 30000) / 1000) * 1000; p.until = S.season + 1;
  S.players[p.id] = p; return p;
}
function createAcademy(S, tid, idx) {
  idx = idx || 0;
  const parent = S.teams[tid];
  parent.academies = parent.academies || (parent.academy ? [parent.academy] : []);
  const id = idx ? `${tid}_A${idx + 1}` : `${tid}_A`;
  if (S.teams[id]) { if (!parent.academies.includes(id)) parent.academies.push(id); parent.academy = parent.academies[0]; return S.teams[id]; }
  const info = (ACADEMIES[tid] || [])[idx];
  const t = { id, name: info ? info.name : `${parent.name} Academy`, tag: info ? info.tag : `${parent.tag}A`.slice(0, 4), color: (info && info.color) || parent.color, prestige: 30, div: "AC", parent: tid, roster: [], chem: 55, tactics: aiTactics(), cash: 0 };
  S.teams[id] = t; parent.academies.push(id); parent.academy = parent.academies[0];
  S.acOrder = S.acOrder || []; if (!S.acOrder.includes(id)) S.acOrder.push(id);
  const names = info ? info.players.slice() : [];
  for (let i = 0; i < 5; i++) {
    const [nm, nat, age, lvl] = names[i] || [];
    // Un joueur réel déjà présent (agent libre) rejoint l'académie au lieu d'être créé en double.
    const ex = nm && Object.values(S.players).find(q => q.name === nm && !q.retired);
    if (ex) { removeFromTeam(S, ex); ex.teamId = id; ex.until = S.season + 1; ex.salary = Math.min(ex.salary, 40000); t.roster.push(ex.id); continue; }
    const p = youth(S, nm, nat, id, lvl || (nm ? rnd(10.6, 12.6) : null));
    if (age) { p.age = age; p.pot = clamp(r1(Math.max(roleNote(p) + rnd(.4, 1.6), p.pot - 1.5)), 1, 20); }
    t.roster.push(p.id);
  }
  setIgl(S, id); ensureTactics(S, t);
  return t;
}
function openAcademy(S) {
  const ut = S.teams[S.userTeam];
  if (ut.academy || (ut.academies && ut.academies.length)) return "Tu as déjà une académie.";
  if (S.money < ACADEMY_COST) return `Il faut ${fmtMoney(ACADEMY_COST)} pour ouvrir une académie.`;
  money(S, -ACADEMY_COST, "Fonctionnement", "Ouverture de l'académie");
  const t = createAcademy(S, S.userTeam);
  addNews(S, `${ut.name} lance son académie : ${t.name}.`);
  return null;
}
function userAcademies(S) { const ut = S.teams[S.userTeam]; return (ut.academies || (ut.academy ? [ut.academy] : [])).map(id => S.teams[id]).filter(Boolean); }
function userAcademy(S) { return userAcademies(S)[0] || null; }
// Académie (du joueur humain) où se trouve ce jeune, ou d'où il est prêté.
function acOfPlayer(S, pid) { const p = S.players[pid]; if (!p) return null; return userAcademies(S).find(a => a.id === p.teamId || (p.loan && p.loan.from === a.id)) || null; }
function promote(S, pid) {
  const p = S.players[pid], ut = S.teams[S.userTeam], ac = acOfPlayer(S, pid);
  if (!p || !ac || p.teamId !== ac.id) return "Ce joueur n'est pas dans ton académie.";
  if (ut.roster.length >= 6) return "Ton équipe première est complète (6 joueurs).";
  removeFromTeam(S, p); p.teamId = ut.id; ut.roster.push(p.id); p.listed = false;
  p.salary = Math.max(p.salary, Math.round(salaryAsk(p) * .7 / 1000) * 1000);
  p.morale = clamp(p.morale + 15, 5, 100);
  addNews(S, `${p.name} monte de ${ac.name} à ${ut.name}.`);
  return null;
}
function demote(S, pid) {
  const p = S.players[pid], ut = S.teams[S.userTeam], ac = userAcademies(S).find(a => a.roster.length < 6) || userAcademy(S);
  if (!p || !ac || p.teamId !== ut.id) return "Ce joueur n'est pas dans ton équipe.";
  if (ac.roster.length >= 6) return "L'académie est complète (6 joueurs).";
  if (ut.roster.length <= 4) return "Il te faut au moins 4 joueurs en équipe première.";
  removeFromTeam(S, p); p.teamId = ac.id; ac.roster.push(p.id); p.morale = clamp(p.morale - 10, 5, 100); p.igl = false;
  setIgl(S, S.userTeam);
  return null;
}
function loanOut(S, pid, tid) {
  const p = S.players[pid], ac = acOfPlayer(S, pid), to = S.teams[tid];
  if (!p || !ac || p.teamId !== ac.id || !to || to.div !== "CH") return "Prêt impossible.";
  removeFromTeam(S, p); p.teamId = to.id; to.roster.unshift(p.id); p.loan = { from: ac.id, until: S.season }; p.listed = false;
  addNews(S, `${p.name} est prêté par ${ac.name} à ${to.name} jusqu'à la fin de la saison.`);
  return null;
}
function recallLoan(S, pid) {
  const p = S.players[pid]; if (!p || !p.loan) return "Ce joueur n'est pas prêté.";
  const ac = S.teams[p.loan.from]; if (!ac) { p.loan = null; return null; }
  if (ac.roster.length >= 6) return "L'académie est complète.";
  removeFromTeam(S, p); p.teamId = ac.id; ac.roster.push(p.id); p.loan = null; return null;
}
const YOUTH_SCOUT = 20000;
function scoutYouth(S, acId) {
  const ac = (acId && userAcademies(S).find(a => a.id === acId)) || userAcademy(S); if (!ac) return "Pas d'académie.";
  if (ac.roster.length >= 6) return "L'académie est complète (6 jeunes).";
  if (S.money < YOUTH_SCOUT) return `Il faut ${fmtMoney(YOUTH_SCOUT)}.`;
  money(S, -YOUTH_SCOUT, "Fonctionnement", "Détection de jeunes");
  const p = youth(S, null, null, ac.id); ac.roster.push(p.id); setIgl(S, ac.id);
  return `${p.name} (${p.age} ans, ${ROLES[p.role].long}, potentiel ${r1(p.pot)}) rejoint ${ac.name}.`;
}
function listForSale(S, pid, on) { const p = S.players[pid]; if (p) p.listed = !!on; }
function releaseYouth(S, pid) { const p = S.players[pid], ac = acOfPlayer(S, pid); if (!p || !ac || p.teamId !== ac.id) return "Impossible."; removeFromTeam(S, p); p.listed = false; return null; }
// Le 1er du mois : coût de l'académie et offres pour les jeunes en vente (ou très prometteurs).
function academyMonth(S) {
  for (const ac of userAcademies(S)) academyMonthOne(S, ac);
}
function academyMonthOne(S, ac) {
  money(S, -ACADEMY_MONTHLY, "Fonctionnement", `Académie ${ac.name}`);
  for (const id of ac.roster.slice()) {
    const p = S.players[id]; if (!p) continue;
    const hot = p.pot >= 15.5 && roleNote(p) >= 12;
    if (!(p.listed ? R() < .6 : hot && R() < .12)) continue;
    const buyers = S.order.filter(t => t !== S.userTeam && S.teams[t].cash > 100000); if (!buyers.length) continue;
    const t = S.teams[pick(buyers)];
    const fee = Math.round(marketValue(p) * rnd(.8, 1.3) * (p.listed ? 1 : 1.25) / 5000) * 5000;
    msg(S, { from: t.name, subject: `Offre pour ${p.name} (${ac.name})`, kind: "transfer", pid: p.id, body: `${t.name} propose ${fmtMoney(fee)} pour ton jeune ${p.name} (${p.age} ans, note ${note(p)}, potentiel ${r1(p.pot)}).`, options: [
      { id: "a", label: `Accepter (${fmtMoney(fee)})`, sub: `${p.name} quitte l'académie.`, fx: { k: "sellYouth", pid: p.id, tid: t.id, fee } },
      { id: "b", label: "Refuser", sub: "Il reste chez toi (moral +3).", fx: { k: "morale", pid: p.id, d: 3 } },
    ] });
  }
}

/* ---------- Circuit Challengers (simulation rapide, avec statistiques) ---------- */
function chalTeams(S) { return (S.chOrder || []).concat(S.acOrder || []).filter(id => S.teams[id] && starters(S, id).length >= 4); }
function quickSeries(S, a, b, firstTo) {
  const pa = starters(S, a), pb = starters(S, b); if (pa.length < 4 || pb.length < 4) return null;
  const ra = teamNote(S, a) + gauss() * .9, rb = teamNote(S, b) + gauss() * .9;
  const ser = { a, b, wins: [0, 0], maps: [], stats: {} };
  for (let i = 0; ser.wins[0] < firstTo && ser.wins[1] < firstTo; i++) {
    const mode = SERIES_MODES[i % SERIES_MODES.length];
    const w = R() < 1 / (1 + Math.exp(-(ra - rb) / 1.9)) ? 0 : 1; ser.wins[w]++;
    let sc;
    if (mode === "HP") { const l = Math.round(250 * clamp(.7 + gauss() * .14, .3, .97)); sc = w ? [l, 250] : [250, l]; }
    else if (mode === "SND") { const l = wpick([0, 1, 2, 3, 4, 5], x => [.5, 1, 1.6, 2, 2, 1.6][x]); sc = w ? [l, 6] : [6, l]; }
    else { const l = Math.round(clamp(120 + gauss() * 40, 20, 190)); sc = w ? [l, 200] : [200, l]; }
    ser.maps.push({ mode, score: sc, winner: w });
    const base = { HP: 25, SND: 7, HJK: 21 }[mode];
    [pa, pb].forEach((ps, side) => ps.forEach(p => {
      const n = roleNote(p), won = w === side;
      const k = Math.max(0, Math.round(base * (1 + (n - 12) / 14 + gauss() * .22) * (won ? 1.08 : .92)));
      const d = Math.max(0, Math.round(base * (1 - (n - 12) / 18 + gauss() * .2) * (won ? .92 : 1.08)));
      const st = ser.stats[p.id] || (ser.stats[p.id] = { k: 0, d: 0, maps: 0, side });
      st.k += k; st.d += d; st.maps++;
    }));
  }
  ser.winner = ser.wins[0] > ser.wins[1] ? a : b;
  let best = null, br = -9;
  for (const [pid, st] of Object.entries(ser.stats)) {
    const p = S.players[pid], won = (st.side === 0 ? a : b) === ser.winner;
    st.rating = r1(clamp(6.2 + clamp((st.k - st.d) / Math.max(1, st.k + st.d) * 6.5, -3, 3) + (won ? .25 : -.1), 3, 10));
    p.ss.series++; p.ss.maps += st.maps; p.ss.k += st.k; p.ss.d += st.d; p.ss.rating += st.rating;
    p.hist = p.hist || []; p.hist.push({ r: st.rating, k: st.k, d: st.d, opp: st.side === 0 ? b : a, w: won, date: S.date }); if (p.hist.length > 10) p.hist.shift();
    p.form = clamp(p.form + (won ? .3 : -.3), -3, 3);
    if (st.rating > br) { br = st.rating; best = p; }
  }
  if (best) best.ss.mvp++;
  return ser;
}
function chalWeek(S) {
  const ids = shuffle(chalTeams(S)); if (ids.length < 2) return;
  if (!S.chal || S.chal.season !== S.season) S.chal = { season: S.season, table: {}, results: [] };
  const tb = S.chal.table;
  for (let i = 0; i + 1 < ids.length; i += 2) {
    const a = ids[i], b = ids[i + 1], ser = quickSeries(S, a, b, 3); if (!ser) continue;
    for (const id of [a, b]) tb[id] = tb[id] || { w: 0, l: 0, mw: 0, ml: 0 };
    const wa = ser.winner === a;
    tb[a].w += wa; tb[a].l += !wa; tb[b].w += !wa; tb[b].l += wa;
    tb[a].mw += ser.wins[0]; tb[a].ml += ser.wins[1]; tb[b].mw += ser.wins[1]; tb[b].ml += ser.wins[0];
    S.chal.results.unshift({ date: S.date, a, b, wins: ser.wins, winner: ser.winner, maps: ser.maps.map(m => ({ mode: m.mode, score: m.score })), top: Object.entries(ser.stats).sort((x, y) => y[1].rating - x[1].rating).slice(0, 2).map(([pid, st]) => ({ pid, k: st.k, d: st.d, r: st.rating })) });
    const ac = userAcademies(S).find(x => x.id === a || x.id === b);
    if (ac) { const me = a === ac.id ? 0 : 1, sc = me ? ser.wins.slice().reverse() : ser.wins; addNews(S, `Challengers : ${ac.name} ${ser.winner === ac.id ? "bat" : "perd contre"} ${S.teams[me ? a : b].name} ${sc.join("-")}.`); }
  }
  if (S.chal.results.length > 80) S.chal.results.length = 80;
}
function chalTable(S) {
  const tb = (S.chal && S.chal.season === S.season && S.chal.table) || {};
  return chalTeams(S).map(id => Object.assign({ id }, tb[id] || { w: 0, l: 0, mw: 0, ml: 0 })).sort((x, y) => (y.w - x.w) || ((y.mw - y.ml) - (x.mw - x.ml)));
}
// Mise à niveau des anciennes sauvegardes et des nouvelles équipes.
function ensureAll(S) {
  S.acOrder = S.acOrder || [];
  for (const tid of Object.keys(ACADEMIES)) if (S.teams[tid]) ACADEMIES[tid].forEach((_, i) => createAcademy(S, tid, i));
  for (const t of Object.values(S.teams)) if (t.academy && !t.academies) t.academies = [t.academy];
  for (const t of Object.values(S.teams)) ensureTactics(S, t);
  for (const p of Object.values(S.players)) if (!p.train) p.train = { int: 2, mode: null };
}
function savePreset(S, mode, name) {
  const t = S.teams[S.userTeam]; ensureTactics(S, t);
  const pr = { id: newId("tp"), name: String(name || "Ma tactique").slice(0, 40), mode, set: Object.assign({}, t.set[mode]), plan: mode === "SND" ? { att: t.tactics.SND_ATT, def: t.tactics.SND_DEF } : { main: t.tactics[mode] } };
  t.presets.push(pr); if (t.presets.length > 24) t.presets.shift();
  return pr;
}
function applyPreset(S, id) {
  const t = S.teams[S.userTeam]; const pr = (t.presets || []).find(x => x.id === id); if (!pr) return;
  for (const [k, v] of Object.entries(pr.set)) setSetting(S, pr.mode, k, v);
  if (pr.mode === "SND") { t.tactics.SND_ATT = pr.plan.att; t.tactics.SND_DEF = pr.plan.def; } else t.tactics[pr.mode] = pr.plan.main;
}
function deletePreset(S, id) { const t = S.teams[S.userTeam]; t.presets = (t.presets || []).filter(x => x.id !== id); }

/* ---------- Divers ---------- */
function fmtMoney(n) { const s = Math.round(Math.abs(n)); const t = s >= 1e6 ? (s / 1e6).toFixed(2).replace(/\.?0+$/, "") + " M$" : s >= 1e3 ? Math.round(s / 1e3) + " k$" : s + " $"; return (n < 0 ? "-" : "") + t; }
function flag(code) { if (!code || code.length !== 2) return ""; return String.fromCodePoint(...[...code.toUpperCase()].map(c => 127397 + c.charCodeAt(0))); }
const seasonDelta = p => r1(roleNote(p) - (p.n0 == null ? roleNote(p) : p.n0));

const API = {
  setData, newGame, continueGame, nextSeason, nextEvent, eventName, userMatchToday, fmtDate, addDays, dow,
  emergencyPick, emergencySign, intelOf,
  SETTINGS, SET_KEYS, INSTR_ROLES, RISK, LANES, INTENSITY, setSetting, setInstr, instrFit, styleEdge, counterSet, scoutSet, ensureAll, ensureTactics, savePreset, applyPreset, deletePreset, defaultSet,
  setTrain, trainSpeed, growth, ACADEMIES, ACADEMY_COST, ACADEMY_MONTHLY, openAcademy, userAcademy, userAcademies, acOfPlayer, promote, demote, loanOut, recallLoan, listForSale, releaseYouth, scoutYouth, YOUTH_SCOUT, chalTable, chalTeams, quickSeries,
  newSeries, mapSimFor, recordMap, createMapSim, stepMap, runMap, aiAdjust, setPlan, curPlan, timeout, simSeries, applySeries,
  starters, teamNote, teamRating, roleNote, note, bestRole, fightRating, salaryAsk, marketValue, buyout, interest, makeOffer, release, releaseCost,
  search, swapRoster, setRole, setCaptain, setTactic, planFor, scoutReport, setFocus, autoFocus,
  answer, pending, needsAnswer, qualTable, pointsTable, payroll, staffPool, hireStaff, fireStaff, upgradeFacility, marketingCampaign, matchRating,
  fmtMoney, flag, seasonDelta, aliveOf, layoutFor, WEAPONS, los,
  ROLES, ROLE_KEYS, ATTRS, MENTAL, MODES, MODE_SHORT, MAPS, PLANS, TRAIT, STAFF, FACILITY, CATS, SEASON_DATES,
};
if (typeof module !== "undefined" && module.exports) module.exports = API; else root.ENGINE = API;
})(typeof window !== "undefined" ? window : this);
