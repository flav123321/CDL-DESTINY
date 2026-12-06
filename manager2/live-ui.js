/* ---------- Centre de match : écran, boucle, commandes ---------- */
function sideColors(a, b) {
  let ca = T(a).color, cb = T(b).color;
  const rgb = x => { const n = parseInt(x.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const hue = c => { const [r, g, b] = c.map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return -1; const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; };
  // Deux couleurs trop proches (même teinte, comme deux verts ou deux rouges) : la deuxième équipe passe en bleu ou en blanc.
  const near = (x, y) => { const p = rgb(x), q = rgb(y), hp = hue(p), hq = hue(q); const dh = hp < 0 || hq < 0 ? 999 : Math.min(Math.abs(hp - hq), 360 - Math.abs(hp - hq)); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 120 || dh < 40; };
  if (near(ca, cb)) cb = near(ca, "#3fa7ff") ? "#e9eef0" : "#3fa7ff";
  return [ca, cb];
}
function startLive() {
  const pm = S.pendingMatch; if (!pm) return;
  if (!ui.series) ui.series = { key: "", ser: E.newSeries(S, pm.a, pm.b, pm.firstTo, pm.label) };
  const ser = ui.series.ser;
  const mySide = isP() ? (E.starters(S, pm.a).some(p => p.id === S.me) ? 0 : 1) : (pm.a === S.userTeam ? 0 : 1);
  ui.live = { ser, side: mySide, speed: SET.speed || 2, paused: false, sim: null, phase: "map", kfeed: [], feed: [], deaths: [], booms: [], evIdx: 0, acc: 0, steps: 0, last: 0, sbT: 0, sbTab: "map", colors: sideColors(pm.a, pm.b), nextPlan: null };
  nextMap();
  renderLive();
  requestAnimationFrame(loop);
}
function nextMap() {
  const L = ui.live;
  L.sim = E.mapSimFor(S, L.ser);
  if (L.nextPlan) { applyPlan(L.sim, L.side, L.nextPlan); L.nextPlan = null; }
  if (isP() && L.sim.focus) L.sim.autoMoment = false; // carrière : c'est toi qui décides tes moments clés
  L.momentUI = false;
  L.layout = L.sim.L;
  L.kfeed = []; L.deaths = []; L.booms = []; L.bg = null; L.feed = []; L.evIdx = 0; L.phase = "map"; L.acc = 0; L.steps = 0; L.sbTab = "map";
}
// Applique un plan choisi hors du direct : { att, def } en S&D, { main } sinon.
function applyPlan(sim, i, pl) {
  const s = sim.sides[i];
  if (sim.mode === "SND") { if (pl.att) s.plan.att = pl.att; if (pl.def) s.plan.def = pl.def; }
  else if (pl.main) s.plan.main = pl.main;
  const tbl = sim.mode === "SND" ? (sim.att === i ? E.PLANS.SND_ATT : E.PLANS.SND_DEF) : E.PLANS[sim.mode];
  const k = E.curPlan(sim, i); s.tac = tbl[k] ? tbl[k].style : "equilibre";
}
// Un pas de simulation en direct (0,25 s de jeu). L'IA adverse réfléchit toutes les 0,5 s comme en simulation rapide.
function liveStep(L) {
  if (L.sim.moment && !L.sim.autoMoment) return;
  if (L.steps++ % 2 === 0) E.aiAdjust(L.sim, isP() ? -1 : L.side);
  E.stepMap(L.sim, STEP);
}
function loop(ts) {
  const L = ui.live; if (!L) return;
  const dt = L.last ? Math.min(.1, (ts - L.last) / 1000) : 0; L.last = ts;
  if (L.phase === "map") {
    let gdt = 0;
    if (!L.paused) {
      gdt = dt * GS_PER_SEC * L.speed;
      L.acc += gdt;
      while (L.acc >= STEP && !L.sim.done) { liveStep(L); L.acc -= STEP; if (L.sim.moment && !L.sim.autoMoment) { L.acc = 0; break; } }
    }
    if (L.sim.moment && !L.sim.autoMoment && !L.momentUI) { L.momentUI = true; pumpEvents(); renderLive(); }
    pumpEvents();
    tickFx(dt, gdt);
    if (L.sim.done) { endMap(); requestAnimationFrame(loop); return; }
    updateLive();
    if (ts - L.sbT > 400) { L.sbT = ts; const sb = $("#sb"); if (sb) sb.innerHTML = scoreboard(); const fd = $("#feed"); if (fd) fd.innerHTML = feedHtml(); }
    draw();
  }
  requestAnimationFrame(loop);
}
function endMap() {
  const L = ui.live;
  pumpEvents();
  L.acc = 0;
  E.recordMap(S, L.ser, L.sim);
  L.phase = L.ser.done ? "end" : "between";
  renderLive();
  draw();
}
const clock = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
function timeStr(sim) {
  if (sim.mode === "HP") return clock(sim.t);
  if (sim.mode === "HJK") return sim.t > sim.limit ? "Prolongation" : clock(sim.limit - sim.t);
  if (sim.planted) return `Round ${sim.round + 1} · bombe ${Math.ceil(Math.max(0, 45 - (sim.rt - sim.plantT)))}s`;
  return `Round ${sim.round + 1} · ${clock(90 - sim.rt)}`;
}
function objText(sim) {
  const tag = i => `<b style="color:${ui.live.colors[i]}">${esc(sim.sides[i].tag)}</b>`;
  if (sim.mode === "HP") {
    const st = sim.contested ? '<span class="warn">contestée</span>' : sim.holder >= 0 ? `tenue par ${tag(sim.holder)}` : "libre";
    return `Zone P${sim.hill + 1} · ${st} · rotation dans ${Math.ceil(60 - sim.hillT)}s`;
  }
  if (sim.mode === "SND") {
    let st = "";
    if (sim.planted) st = ` · bombe posée sur ${sim.site}${sim.defProg > 0 ? ` · <span class="warn">désamorçage ${Math.round(sim.defProg / 7.5 * 100)} %</span>` : ""}`;
    else if (sim.planter && sim.plantProg > 0) st = ` · <span class="warn">pose en cours sur ${sim.site} (${Math.round(sim.plantProg / 5 * 100)} %)</span>`;
    return `${tag(sim.att)} attaque${st}`;
  }
  if (sim.pause > 0) return "Data Spike replacé au centre";
  const st = sim.contested ? '<span class="warn">contesté, il ne bouge plus</span>' : sim.holder >= 0 ? `poussé par ${tag(sim.holder)}` : "à l'arrêt";
  const toward = sim.holder === 1 ? 100 - sim.x : sim.x;
  return `Data Spike ${st}${sim.holder >= 0 && !sim.contested ? ` · ${Math.round(toward)} % du trajet` : ""} · livraisons ${sim.deliveries[0]}-${sim.deliveries[1]}`;
}
// État des 8 joueurs : barre de vie, ou temps avant réapparition.
function teamStrip(sim, i) {
  const L = ui.live;
  return `<div class="tstrip" style="--c:${L.colors[i]}">${sim.sides[i].players.map(p => {
    const hp = p.alive ? Math.max(0, p.hp) : 0;
    const lab = p.alive ? "" : sim.mode === "SND" ? "✕" : `${Math.ceil(Math.max(0, p.rt))}s`;
    return `<div class="tp${p.alive ? "" : " dead"}"><span>${esc(p.name)}</span><i><b style="width:${hp}%;background:${hp > 60 ? "var(--c)" : hp > 30 ? "#f2c14e" : "#ff7468"}"></b></i><em>${lab}</em></div>`;
  }).join("")}</div>`;
}
function updateLive() {
  const L = ui.live, sim = L.sim;
  const sc = $("#msc"); if (sc) sc.innerHTML = `<span style="color:${L.colors[0]}">${sim.score[0]}</span><span class="dim">-</span><span style="color:${L.colors[1]}">${sim.score[1]}</span>`;
  const tm = $("#mtime"); if (tm) tm.textContent = timeStr(sim);
  const ob = $("#mobj"); if (ob) ob.innerHTML = objText(sim);
  const ts = $("#mteams"); if (ts) ts.innerHTML = teamStrip(sim, 0) + teamStrip(sim, 1);
  const pl = $("#mplan"); if (pl && sim.mode === "SND") { const role = sim.att === L.side ? "att" : "def"; if (pl.dataset.role !== role) { pl.dataset.role = role; pl.innerHTML = planPanel(); } }
  const rh = $("#rh"); if (rh && sim.rounds && rh.childElementCount !== sim.rounds.length) rh.innerHTML = roundHist(sim);
}
function roundHist(sim) {
  const L = ui.live;
  return sim.rounds.map((r, j) => `<i title="Round ${j + 1}" style="background:${L.colors[r.w]}">${j + 1}</i>`).join("");
}
const OBJ_LABEL = { HP: "Zone", SND: "Plants", HJK: "Spike" };
function scoreboard() {
  const L = ui.live, sim = L.sim, ser = L.ser;
  const rows = i => {
    const s = sim.sides[i];
    if (L.sbTab === "map") return s.players.map(p => `<tr><td>${p.igl ? '<span class="tag igl">IGL</span> ' : ""}<b>${esc(p.name)}</b>${!p.alive ? ' <span class="dim">✕</span>' : ""}</td><td class="num">${p.k}</td><td class="num">${p.d}</td><td class="num ${p.k - p.d > 0 ? "win" : p.k - p.d < 0 ? "loss" : ""}">${p.k - p.d > 0 ? "+" : ""}${p.k - p.d}</td><td class="num">${sim.mode === "HP" ? clock(p.obj) : sim.mode === "HJK" ? p.obj + "s" : p.obj}</td></tr>`).join("");
    const ids = Object.keys(ser.stats).filter(pid => ser.stats[pid].side === s.id);
    return ids.map(pid => { const st = ser.stats[pid], cur = s.players.find(p => p.id === pid) || { k: 0, d: 0 }; const k = st.k + (L.phase === "map" ? cur.k : 0), d = st.d + (L.phase === "map" ? cur.d : 0); return `<tr><td><b>${esc(P(pid).name)}</b></td><td class="num">${k}</td><td class="num">${d}</td><td class="num">${kd(k, d)}</td><td class="num">${st.maps}</td></tr>`; }).join("") || `<tr><td colspan="5" class="dim">Première map en cours.</td></tr>`;
  };
  const head = L.sbTab === "map" ? `<tr><th>Joueur</th><th class="num">K</th><th class="num">M</th><th class="num">+/-</th><th class="num">${OBJ_LABEL[sim.mode]}</th></tr>` : `<tr><th>Joueur</th><th class="num">K</th><th class="num">M</th><th class="num">K/D</th><th class="num">Maps</th></tr>`;
  return [0, 1].map(i => `<div class="tw" style="margin-bottom:8px;border-left:3px solid ${L.colors[i]}"><table><thead><tr><th colspan="5">${crest(sim.sides[i].id, "sm")} ${esc(T(sim.sides[i].id).name)}</th></tr>${head}</thead><tbody>${rows(i)}</tbody></table></div>`).join("");
}
function feedHtml() {
  const L = ui.live;
  return L.feed.map(e => `<div class="${e.type}" style="--c:${e.side != null ? L.colors[e.side] : "transparent"}">${esc(e.text)}</div>`).join("");
}
function planPanel() {
  const L = ui.live, sim = L.sim, me = L.side, s = sim.sides[me];
  const chips = (tbl, group, cur) => `<div class="chips">${Object.entries(tbl).map(([k, pl]) => `<button class="chip" data-act="lvPlan" data-g="${group}" data-v="${k}" aria-pressed="${cur === k}" title="${esc(pl.desc)}">${esc(pl.label)}</button>`).join("")}</div>`;
  if (sim.mode === "SND") {
    const role = sim.att === me ? "att" : "def";
    return `<div data-role="${role}" id="mplanin"><div class="lab" style="margin:2px 0 6px">En attaque ${role === "att" ? '<span class="warn">· en cours</span>' : ""}</div>${chips(E.PLANS.SND_ATT, "att", s.plan.att)}
      <div class="lab" style="margin:10px 0 6px">En défense ${role === "def" ? '<span class="warn">· en cours</span>' : ""}</div>${chips(E.PLANS.SND_DEF, "def", s.plan.def)}</div>`;
  }
  return `<div class="lab" style="margin:2px 0 6px">Plan · ${E.MODES[sim.mode]}</div>${chips(E.PLANS[sim.mode], "main", s.plan.main)}<p class="dim" style="font-size:12.5px;margin-top:6px">${esc(E.PLANS[sim.mode][s.plan.main].desc)}</p>`;
}
// Carrière : ton joueur pendant la map, et le choix à faire quand un moment clé arrive.
function focusPanel() {
  const L = ui.live, sim = L.sim, fp = sim.focus;
  if (!fp) return `<div class="panel"><div class="pb dim">Tu es remplaçant sur ce match.</div></div>`;
  const o = fp.order && fp.order.until > sim.t ? fp.order : null;
  const log = sim.momentLog || [];
  return `<div class="panel focusp"><div class="ph"><h3>${esc(fp.name)}</h3><span class="right tag">${esc(E.ROLES[fp.role].label)}</span></div><div class="pb grid" style="gap:8px">
    <div class="row" style="gap:14px"><span><span class="lab">Kills</span> <b>${fp.k}</b></span><span><span class="lab">Morts</span> <b>${fp.d}</b></span><span><span class="lab">Vie</span> <b>${fp.alive ? Math.round(fp.hp) : "mort"}</b></span><span class="right"><span class="lab">Moments</span> <b>${log.length}</b></span></div>
    ${o ? `<div class="answered"><span class="lab">Consigne en cours</span><div style="font-weight:700;margin-top:2px">${esc(o.label)}</div></div>` : `<p class="dim" style="font-size:13px">${sim.momentsLeft > 0 ? "Le match s'arrêtera sur ton prochain moment clé." : "Plus de moment clé sur cette map."}</p>`}
    ${log.length ? `<div>${log.slice(-3).reverse().map(m => `<div class="momrow sm"><i class="${["loss", "", "win"][m.grade]}">${["✕", "•", "✓"][m.grade]}</i><span class="grow"><small>${esc(m.label)}</small></span></div>`).join("")}</div>` : ""}
  </div></div>`;
}
function momentPanel() {
  const L = ui.live, m = L.sim.moment, fp = L.sim.focus;
  const hint = { good: ["Bonne idée", "win"], mid: ["Jouable", ""], bad: ["Risqué", "loss"] };
  return `<div class="panel moment"><div class="ph"><h3>Moment clé</h3><span class="right tag warn">Match en pause</span></div><div class="pb grid" style="gap:10px">
    <div><b style="font:800 italic 24px/1.05 var(--display);text-transform:uppercase">${esc(m.title)}</b><p class="dim" style="margin-top:4px">${esc(m.sub || "")}</p></div>
    <div class="opts">${m.choices.map((c, i) => { const h = hint[c.hint]; return `<button class="opt" data-act="lvMoment" data-v="${c.id}"><b><kbd class="kbd">${i + 1}</kbd>${esc(c.label)}</b><span>${esc(c.desc)}</span><span class="${h[1]}" style="font-weight:700">Ton instinct : ${h[0]}</span></button>`; }).join("")}</div>
    <p class="dim" style="font-size:12.5px">L'instinct dépend de ta lecture de jeu (${Math.round(fp.iq * 20)}) : il peut se tromper.</p>
  </div></div>`;
}
function renderLive() {
  const L = ui.live; if (!L) { $("#lv").innerHTML = ""; return; }
  const ser = L.ser, sim = L.sim, me = L.side;
  const A = T(ser.a), B = T(ser.b);
  const m = ser.plan[ser.maps.length] || ser.plan[ser.maps.length - 1];
  let side = "";
  if (L.phase === "map" && isP()) {
    side = `${sim.moment && !sim.autoMoment ? momentPanel() : focusPanel()}
      <div class="panel"><div class="pb row wrap" style="gap:6px">${[1, 2, 4, 10].map(v => `<button class="chip" data-act="lvSpeed" data-v="${v}" aria-pressed="${L.speed === v && !L.paused}">x${v}</button>`).join("")}
          <button class="chip" data-act="lvPause" aria-pressed="${L.paused}">Pause</button><button class="btn sm" data-act="lvSkip">Finir la map</button></div></div>
      <div class="panel"><div class="ph"><h3>Commentaires</h3></div><div class="feed" id="feed">${feedHtml()}</div></div>
      <div><div class="row" style="margin-bottom:6px"><button class="chip" data-act="lvSb" data-v="map" aria-pressed="${L.sbTab === "map"}">Cette map</button><button class="chip" data-act="lvSb" data-v="ser" aria-pressed="${L.sbTab === "ser"}">Série</button></div><div id="sb">${scoreboard()}</div></div>`;
  } else if (L.phase === "map") {
    side = `<div class="panel"><div class="pb">
        <div id="mplan" data-role="${sim.mode === "SND" ? (sim.att === me ? "att" : "def") : ""}">${planPanel()}</div>
        <div class="row wrap" style="margin-top:12px;gap:6px">
          <button class="btn sm" data-act="lvTimeout" ${sim.sides[me].timeouts >= 1 ? "disabled" : ""}>Temps mort (${1 - sim.sides[me].timeouts})</button>
          ${[1, 2, 4, 10].map(v => `<button class="chip" data-act="lvSpeed" data-v="${v}" aria-pressed="${L.speed === v && !L.paused}">x${v}</button>`).join("")}
          <button class="chip" data-act="lvPause" aria-pressed="${L.paused}">Pause</button>
          <button class="btn sm" data-act="lvSkip">Finir la map</button>
        </div>
      </div></div>
      <div class="panel"><div class="ph"><h3>Commentaires</h3></div><div class="feed" id="feed">${feedHtml()}</div></div>
      <div><div class="row" style="margin-bottom:6px"><button class="chip" data-act="lvSb" data-v="map" aria-pressed="${L.sbTab === "map"}">Cette map</button><button class="chip" data-act="lvSb" data-v="ser" aria-pressed="${L.sbTab === "ser"}">Série</button></div><div id="sb">${scoreboard()}</div></div>`;
  } else {
    const last = ser.maps[ser.maps.length - 1];
    const lw = last.winner === me;
    let next = "";
    if (L.phase === "between" && isP()) {
      const nm = ser.plan[ser.maps.length];
      next = `<div class="panel"><div class="ph"><h3>Map ${ser.maps.length + 1} · ${E.MODES[nm.mode]} · ${esc(nm.map)}</h3></div><div class="pb">
        <p class="dim" style="font-size:13.5px;margin-bottom:10px">Le coach garde ses plans. Prépare-toi pour tes prochains moments clés.</p>
        <div class="row wrap"><button class="btn pri" data-act="lvNextMap">Lancer la map ${ser.maps.length + 1}</button><button class="btn" data-act="lvSimRest">Simuler la fin de la série</button></div></div></div>`;
    } else if (L.phase === "between") {
      const nm = ser.plan[ser.maps.length];
      const tbl = nm.mode === "SND" ? null : E.PLANS[nm.mode];
      const cur = nm.mode === "SND" ? { att: E.planFor(S, S.userTeam, "SND", nm.map, "att"), def: E.planFor(S, S.userTeam, "SND", nm.map, "def") } : { main: E.planFor(S, S.userTeam, nm.mode, nm.map) };
      const np = Object.assign({}, cur, L.nextPlan || {});
      const chips = (t, g, c) => `<div class="chips">${Object.entries(t).map(([k, pl]) => `<button class="chip" data-act="lvNext" data-g="${g}" data-v="${k}" aria-pressed="${c === k}" title="${esc(pl.desc)}">${esc(pl.label)}</button>`).join("")}</div>`;
      next = `<div class="panel"><div class="ph"><h3>Map ${ser.maps.length + 1} · ${E.MODES[nm.mode]} · ${esc(nm.map)}</h3></div><div class="pb">
        ${nm.mode === "SND" ? `<div class="lab" style="margin-bottom:6px">En attaque</div>${chips(E.PLANS.SND_ATT, "att", np.att)}<div class="lab" style="margin:10px 0 6px">En défense</div>${chips(E.PLANS.SND_DEF, "def", np.def)}` : chips(tbl, "main", np.main)}
        <div class="row wrap" style="margin-top:12px"><button class="btn pri" data-act="lvNextMap">Lancer la map ${ser.maps.length + 1}</button><button class="btn" data-act="lvSimRest">Simuler la fin de la série</button></div>
      </div></div>`;
    } else {
      const won = ser.winner === (me === 0 ? ser.a : ser.b);
      next = `<div class="panel"><div class="pb grid" style="gap:10px"><h2 style="font-size:30px" class="${won ? "win" : "loss"}">${won ? "Victoire" : "Défaite"} ${me === 0 ? ser.wins.join("-") : ser.wins.slice().reverse().join("-")}</h2><button class="btn pri" data-act="lvFinish">Voir l'analyse du match</button></div></div>`;
    }
    side = `<div class="panel"><div class="pb"><div class="lab">Map ${ser.maps.length} · ${E.MODES[last.mode]} · ${esc(last.map)}</div><h2 style="font-size:28px;margin-top:6px" class="${lw ? "win" : "loss"}">${lw ? "Map gagnée" : "Map perdue"} ${me === 0 ? last.score.join("-") : last.score.slice().reverse().join("-")}</h2></div></div>${next}
      <div><div class="row" style="margin-bottom:6px"><button class="chip" data-act="lvSb" data-v="map" aria-pressed="${L.sbTab === "map"}">Dernière map</button><button class="chip" data-act="lvSb" data-v="ser" aria-pressed="${L.sbTab === "ser"}">Série</button></div><div id="sb">${scoreboard()}</div></div>`;
  }
  $("#lv").innerHTML = `<div class="live">
    <div class="lhead" style="--ca:${L.colors[0]};--cb:${L.colors[1]}">
      <div class="t">${crest(ser.a)}<b>${esc(A.name)}</b></div>
      <div class="lsc"><div class="m"><span style="color:${L.colors[0]}">${ser.wins[0]}</span> <span class="dim">-</span> <span style="color:${L.colors[1]}">${ser.wins[1]}</span></div><div class="s">${esc(ser.label)} · BO${ser.firstTo * 2 - 1}</div></div>
      <div class="t r"><b>${esc(B.name)}</b>${crest(ser.b)}</div>
    </div>
    <div class="lbody">
      <div>
        <div class="arena-w"><canvas id="arena" aria-label="Vue tactique de la carte"></canvas></div>
        <div class="hudbar"><span class="lab">Map ${Math.min(ser.maps.length + (L.phase === "map" ? 1 : 0), ser.plan.length)} · ${E.MODES[sim.mode]} · ${esc(sim.map)}</span><span class="msc" id="msc"></span><span class="mono dim" id="mtime"></span><span class="grow dim" id="mobj" style="font-size:13.5px"></span></div>
        <div class="hudbar teams" id="mteams"></div>
        ${sim.mode === "SND" ? `<div class="hudbar"><span class="lab">Rounds</span><div class="rh" id="rh">${roundHist(sim)}</div></div>` : ""}
      </div>
      <div class="grid" style="gap:12px;align-content:start">${side}</div>
    </div>
  </div>`;
  updateLive();
  draw();
}
window.LIVE = {
  lvPlan(d) {
    const L = ui.live, sim = L.sim, me = L.side;
    if (sim.mode === "SND") {
      const role = sim.att === me ? "att" : "def";
      if (d.g === role) E.setPlan(sim, me, d.v); else sim.sides[me].plan[d.g] = d.v;
    } else E.setPlan(sim, me, d.v);
    const pl = $("#mplan"); if (pl) pl.innerHTML = planPanel();
  },
  lvTimeout() { const L = ui.live; if (isP()) return; if (E.timeout(L.sim, L.side)) renderLive(); },
  lvMoment(d) { const L = ui.live; if (!L || !L.sim.moment) return; E.resolveMoment(L.sim, d.v); L.momentUI = false; L.paused = false; L.last = 0; renderLive(); },
  lvSpeed(d) { const L = ui.live; L.speed = Number(d.v); L.paused = false; renderLive(); },
  lvPause() { const L = ui.live; L.paused = !L.paused; renderLive(); },
  lvSkip() { const L = ui.live; let g = 0; if (L.sim.focus) { L.sim.autoMoment = true; if (L.sim.moment) E.resolveMoment(L.sim, L.sim.moment.choices.slice().sort((a, b) => b.seen - a.seen)[0].id); } while (!L.sim.done && g++ < 6000) { E.aiAdjust(L.sim, L.side); E.stepMap(L.sim, .5); } L.evIdx = Math.max(L.evIdx, L.sim.events.length - 12); endMap(); },
  lvSb(d) { ui.live.sbTab = d.v; const sb = $("#sb"); if (sb) sb.innerHTML = scoreboard(); renderLive(); },
  lvNext(d) { const L = ui.live; L.nextPlan = Object.assign({}, L.nextPlan || {}, { [d.g]: d.v }); renderLive(); },
  lvNextMap() { nextMap(); renderLive(); },
  lvSimRest() {
    const L = ui.live;
    while (!L.ser.done) { const sim = E.mapSimFor(S, L.ser); if (L.nextPlan) { applyPlan(sim, L.side, L.nextPlan); L.nextPlan = null; } E.recordMap(S, L.ser, E.runMap(sim)); }
    L.phase = "end"; renderLive();
  },
  lvFinish() { const L = ui.live; ui.live = null; $("#lv").innerHTML = ""; finishUserSeries(L.ser); },
};
