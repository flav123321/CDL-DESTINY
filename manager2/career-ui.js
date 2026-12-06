/* ---------- Carrière joueur : interface ----------
   Même habillage que le mode manager. Les écrans propres au joueur : création, accueil, Ma carrière,
   Mon équipe, Réseaux, jour de match, bilan d'après-match, intersaison et fin de carrière. */
const isP = () => !!(S && S.mode === "player");
const ME = () => S.players[S.me];
const FT = () => (isP() ? E.followTid(S) : S.userTeam);
const NAV_P = [["home", "Accueil"], ["inbox", "Messages"], ["career", "Ma carrière"], ["team", "Mon équipe"], ["social", "Réseaux"], ["comp", "Compétitions"], ["calendar", "Calendrier"], ["options", "Options"]];
const KEYS_NAV_P = { a: "home", m: "inbox", c: "career", e: "team", r: "social", p: "comp", l: "calendar", o: "options" };
const KEYS_NAV_P_INV = Object.fromEntries(Object.entries(KEYS_NAV_P).map(([k, v]) => [v, k.toUpperCase()]));
const GRADE = [["Raté", "loss", "✕"], ["Correct", "", "•"], ["Réussi", "win", "✓"]];
const fnum = n => Math.round(n).toLocaleString("fr-FR");
const kfmt = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(".0", "") + " M" : n >= 1e4 ? Math.round(n / 1000) + " k" : n >= 1000 ? (n / 1000).toFixed(1).replace(".0", "") + " k" : String(Math.round(n));
function meter(v, c) { return `<div class="bar" style="margin-top:6px"><i style="width:${Math.max(2, Math.min(100, v))}%;background:${c || "var(--accent)"}"></i></div>`; }
function coachTxt(v) { return v >= 80 ? ["Il compte sur toi", "win"] : v >= 60 ? ["Il t'apprécie", "win"] : v >= 40 ? ["Neutre", ""] : v >= 20 ? ["Il doute de toi", "warn"] : ["Au fond du trou", "loss"]; }
function relTxt(v) { return v >= 75 ? ["Pote", "win"] : v >= 55 ? ["Bonne entente", "win"] : v >= 40 ? ["Correct", ""] : v >= 25 ? ["Tendu", "warn"] : ["En froid", "loss"]; }
function statusOf() {
  const me = ME(); if (S.car.retired) return ["Retraité", "dim"];
  if (!me.teamId) return ["Agent libre", "warn"];
  return T(me.teamId).roster.indexOf(me.id) < 4 ? ["Titulaire", "good"] : ["Remplaçant", "bad"];
}
// Palier suivant : ce qui te manque pour intéresser la division au-dessus.
function nextStep() {
  const me = ME(), t = me.teamId && T(me.teamId), rep = S.car.rep, n = E.roleNote(me);
  const lvl = div => { const ids = div === "CDL" ? S.order : S.chOrder; const ws = ids.map(id => { const st = E.starters(S, id); return st.length ? Math.min(...st.map(p => E.roleNote(p))) : 0; }).sort((a, b) => a - b); return ws[Math.floor(ws.length / 2)] || 0; };
  if (!t || t.div === "AC" || t.div === "MIX") return { to: "Challengers", rep: 10, lvl: lvl("CH"), n, cur: rep };
  if (t.div === "CH") return { to: "CDL", rep: 38, lvl: lvl("CDL"), n, cur: rep };
  return null;
}

/* ---------- Création du joueur ---------- */
const NAT_LIST = [["FR", "France"], ["BE", "Belgique"], ["CH", "Suisse"], ["CA", "Canada"], ["US", "États-Unis"], ["GB", "Royaume-Uni"], ["ES", "Espagne"], ["DE", "Allemagne"], ["IT", "Italie"], ["NL", "Pays-Bas"], ["MX", "Mexique"], ["AU", "Australie"], ["MA", "Maroc"], ["DZ", "Algérie"], ["SN", "Sénégal"], ["PT", "Portugal"], ["BR", "Brésil"], ["SA", "Arabie saoudite"]];
const START_TRAITS = ["bosseur", "clutch", "leader", "streamer"];
function vStartP() {
  const st = ui.start.p || (ui.start.p = { name: "", nat: "FR", role: "SMG", age: 18, str: ["skill", "smg"], trait: "bosseur" });
  const ok = st.name.trim().length >= 2;
  return `<div class="welcome">
    <section class="hero">
      <div class="lab">Mode carrière · saison ${D.season} · Modern Warfare 4</div>
      <h1>DEVIENS PRO</h1>
      <p class="dim" style="max-width:640px;margin-top:10px">Tu crées ton joueur et tu pars de zéro, agent libre. Les Opens du dimanche pour te faire repérer, une équipe Challengers, puis la CDL. Pendant les matchs, le jeu s'arrête sur tes moments clés : c'est toi qui décides.</p>
      ${modeSwitch()}
    </section>
    <section class="panel"><div class="pb grid" style="gap:16px">
      <div class="lab">1 · Ton joueur</div>
      <div class="row wrap" style="gap:12px;align-items:flex-end">
        <div class="grid" style="gap:6px;flex:1 1 260px"><span class="dim">Pseudo</span><div class="row" style="gap:6px"><input class="inp" id="pname" maxlength="16" value="${esc(st.name)}" placeholder="Ton pseudo" style="flex:1"><button class="btn" data-act="pRandName" title="Pseudo au hasard">Au hasard</button></div>
          <div class="chips">${pseudoIdeas().map(n => `<button class="chip" data-act="pName" data-v="${esc(n)}">${esc(n)}</button>`).join("")}<button class="chip" data-act="pIdeas" title="Autres idées">Autres idées</button></div></div>
        <label class="grid" style="gap:6px"><span class="dim">Nationalité</span><select class="sel" id="pnat">${NAT_LIST.map(([c, l]) => `<option value="${c}" ${st.nat === c ? "selected" : ""}>${E.flag(c)} ${l}</option>`).join("")}</select></label>
        <div class="grid" style="gap:6px"><span class="dim">Âge</span><div class="chips">${[17, 18, 19, 20, 21].map(a => `<button class="chip" data-act="pStart" data-k="age" data-v="${a}" aria-pressed="${st.age === a}">${a} ans</button>`).join("")}</div></div>
      </div>
      <div class="row wrap" style="gap:14px;align-items:center">
        <span class="face lg">${st.photo ? `<img src="${st.photo}" alt="">` : face({ name: "", teamId: null }, "lg").replace(/^<span class="face lg">|<\/span>$/g, "")}</span>
        <div class="grid" style="gap:6px"><span class="dim">Photo (facultatif)</span><div class="row wrap" style="gap:6px"><label class="btn">${st.photo ? "Changer la photo" : "Choisir une photo"}<input type="file" accept="image/*" data-pphoto="1" hidden></label>${st.photo ? '<button class="btn danger" data-act="pPhotoDel">Retirer</button>' : ""}</div><small class="dim">Elle reste sur cet appareil. Tu pourras la changer plus tard dans Ma carrière.</small></div>
      </div>
      <div class="lab">2 · Ton rôle</div>
      <div class="tpick">${E.ROLE_KEYS.map(k => `<button class="tcard" data-act="pStart" data-k="role" data-v="${k}" aria-pressed="${st.role === k}" style="--c:var(--accent)"><span class="tag">${E.ROLES[k].label}</span><b>${esc(E.ROLES[k].long)}</b><span></span><small>${esc(E.ROLES[k].desc)}</small></button>`).join("")}</div>
      <div class="lab">3 · Deux points forts <span class="dim" style="text-transform:none;letter-spacing:0">(${st.str.length} sur 2)</span></div>
      <div class="chips">${E.ATTRS.map(a => `<button class="chip" data-act="pStart" data-k="str" data-v="${a.k}" aria-pressed="${st.str.includes(a.k)}" title="${esc(a.desc)}">${esc(a.label)}</button>`).join("")}</div>
      <div class="lab">4 · Ton caractère</div>
      <div class="tpick">${START_TRAITS.map(k => `<button class="tcard" data-act="pStart" data-k="trait" data-v="${k}" aria-pressed="${st.trait === k}" style="--c:var(--accent2)"><span></span><b>${esc(E.TRAIT[k].label)}</b><span></span><small>${esc(E.TRAIT[k].desc)}</small></button>`).join("")}</div>
      <div class="row wrap"><button class="btn pri" data-act="startCareer" ${ok ? "" : "disabled"}>Commencer ma carrière</button>${ok ? "" : '<span class="dim">Choisis un pseudo pour commencer.</span>'}${loadSave() ? '<span class="dim">Ta partie actuelle sera remplacée (pense à l\'enregistrer dans un emplacement).</span>' : ""}</div>
    </div></section>
  </div>`;
}
// Idées de pseudos : 6 tirées au hasard parmi la centaine du jeu, renouvelées à la demande.
function pseudoIdeas() {
  if (!ui.start.ideas) { const a = E.PSEUDOS.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } ui.start.ideas = a.slice(0, 6); }
  return ui.start.ideas;
}
function modeSwitch() {
  const m = ui.start.mode || "manager";
  return `<div class="row wrap" style="margin-top:16px;gap:8px">${loadSave() ? `<button class="btn pri" data-act="continueSave">Reprendre ma partie</button>` : ""}
    <div class="seg" role="group" aria-label="Mode de jeu"><button data-act="pMode" data-v="manager" aria-pressed="${m === "manager"}">Manager d'équipe</button><button data-act="pMode" data-v="player" aria-pressed="${m === "player"}">Carrière joueur</button></div></div>`;
}
function bindStartP() {
  const st = ui.start.p; if (!st) return;
  const n = $("#pname"); if (n) n.oninput = () => { st.name = n.value; const b = $("[data-act=startCareer]"); if (b) b.disabled = n.value.trim().length < 2; };
  const c = $("#pnat"); if (c) c.onchange = () => { st.nat = c.value; };
}

/* ---------- Coquille ---------- */
function goLabelP() {
  if (S.car.retired) return ["Carrière terminée", ""];
  if (S.phase === "offseason") return ["Saison suivante", ""];
  if (S.pendingMatch || E.userMatchToday(S)) return ["Jour de match", "match"];
  return ["Jour suivant", ""];
}
function vShellP(body) {
  const me = ME(), tid = FT(), t = tid && T(tid);
  const need = E.pending(S).length, unread = S.inbox.filter(m => !m.read).length;
  const [gl, gc] = goLabelP();
  const sm = E.careerMatchToday(S), ne = E.nextEvent(S);
  const sub = S.car.retired ? "Retraité" : S.phase === "offseason" ? "Intersaison et mercato" : sm ? `${sm.label} aujourd'hui` : t && t.div === "CDL" && ne ? `${E.eventName(S, ne)}, ${E.fmtDate(ne.date)}` : t ? E.divLabel(t.div) : "Agent libre";
  const cur = v => ui.view === v || (v === "home" && ui.view === "matchday");
  const navBtn = ([v, l]) => `<button data-act="nav" data-v="${v}" aria-current="${cur(v)}" title="${l} (touche ${KEYS_NAV_P_INV[v] || ""})">${l}${v === "inbox" && unread ? ` <span class="badge">${unread}</span>` : ""}</button>`;
  const bn = [["home", "Accueil", "home"], ["inbox", "Messages", "mail"], ["career", "Carrière", "team"], ["social", "Réseaux", "comp"], ["more", "Plus", "more"]];
  const inMore = ["team", "comp", "calendar", "options", "more"].includes(ui.view);
  const done = S.car.retired;
  return `<div class="shell">
    <header class="top">
      <button class="clubid" data-act="nav" data-v="career" aria-label="Ma carrière">${face(me, "sm")}<span><b>${esc(me.name)}</b><small>${t ? esc(t.name) : "Agent libre"}, saison ${S.season}</small></span></button>
      <nav class="menu" aria-label="Menu principal">${NAV_P.map(navBtn).join("")}</nav>
      <div class="when" title="${esc(sub)}"><b class="dl">${esc(E.fmtDate(S.date, true))}</b><b class="ds">${esc(E.fmtDate(S.date))}</b><span>${esc(sub)}</span></div>
      <span class="cash ${S.money < 0 ? "neg" : ""}" title="Ton compte">${M(S.money)}</span>
      <button class="kbd-help" data-act="openHelp" title="Raccourcis clavier (?)">?</button>
      ${!done && S.phase === "season" && !S.pendingMatch ? `<button class="go-fast" data-act="goFast" title="Jusqu'au prochain match (touche Entrée)" aria-label="Jusqu'au prochain match">»</button>` : ""}
      <button class="go ${gc}" data-act="go" ${done ? "disabled" : ""} title="Avancer d'un jour (Espace)">${gl}${need ? `<span class="n">${need}</span>` : ""}</button>
    </header>
    <main class="main" id="main">${body}</main>
    <nav class="bnav">${bn.map(([v, l, ic]) => `<button data-act="nav" data-v="${v}" aria-current="${v === "more" ? inMore : cur(v)}">${I[ic]}<span>${l}</span>${v === "inbox" && unread ? `<span class="badge">${unread}</span>` : ""}</button>`).join("")}</nav>
  </div>`;
}
function vMoreP() {
  return `<div class="page-h"><h1>Plus</h1></div><div class="grid" style="gap:8px">${[["team", "Mon équipe : coach, coéquipiers, scrims", "team"], ["comp", "Compétitions", "comp"], ["calendar", "Calendrier", "cal"], ["options", "Options : sauvegardes, images, réglages", "gear"]].map(([v, l, ic]) => `<button class="panel row" style="padding:16px;width:100%" data-act="nav" data-v="${v}"><span style="width:24px;height:24px;color:var(--accent)">${I[ic]}</span><b style="font:800 20px/1 var(--display)">${l}</b></button>`).join("")}</div>`;
}
function renderP() {
  const app = $("#app");
  let body = "";
  if (S.car.retired && !["career", "options", "inbox", "social", "comp", "calendar"].includes(ui.view)) ui.view = "career";
  const v = ui.view;
  if (v === "home") body = vHomeP();
  else if (v === "inbox") body = vInbox();
  else if (v === "career") body = vCareer();
  else if (v === "team") body = vTeamP();
  else if (v === "social") body = vSocial();
  else if (v === "comp") body = vCompP();
  else if (v === "calendar") body = vCalendarP();
  else if (v === "options") body = vOptions();
  else if (v === "more") body = vMoreP();
  else if (v === "matchday") body = vMatchdayP();
  else if (v === "offseason") body = vOffseasonP();
  else body = vHomeP();
  app.innerHTML = vShellP(body);
  renderOverlay();
}

/* ---------- Accueil ---------- */
function vHomeP() {
  const me = ME(), C = S.car, tid = FT(), t = tid && T(tid), n = E.note(me);
  const [stt, stc] = statusOf();
  const unread = S.inbox.filter(m => !m.read).length;
  const ns = nextStep();
  const ss = me.ss, avg = ss.series ? ss.rating / ss.series : 0;
  return `<section class="banner" style="--c:${esc(t ? t.color : "#8a9db1")}">
      <div class="bcrest"><span style="position:relative;display:inline-block;line-height:0">${face(me, "xl")}<label class="pph-btn">Photo<input type="file" accept="image/*" data-img="player" data-id="${esc(pkey(me))}" hidden></label></span></div>
      <div class="grow"><div class="lab">${t ? `${esc(t.name)} · ${E.divLabel(t.div)}` : "Agent libre"} · ${E.ROLES[me.role].long}, ${me.age} ans</div><h1>${fl(me.nat)}${esc(me.name)}</h1>
        <div class="bstats">
          <div><span class="lab">Note</span><b style="color:${acol(n)}">${n.toFixed(1)}</b><small>sur 20</small></div>
          <div><span class="lab">Statut</span><b class="${stc === "good" ? "win" : stc === "bad" ? "loss" : ""}" style="font-size:20px">${stt}</b><small>${t ? `coach : ${Math.round(C.coach)}/100` : "sans équipe"}</small></div>
          <div><span class="lab">Réputation</span><b>${Math.round(C.rep)}</b><small>sur 100</small></div>
          <div><span class="lab">Abonnés</span><b>${kfmt(C.followers)}</b><small>sur les réseaux</small></div>
          <div><span class="lab">Saison</span><b>${avg ? avg.toFixed(2) : "-"}</b><small>${ss.series} série${ss.series > 1 ? "s" : ""}, K/D ${kd(ss.k, ss.d)}</small></div>
        </div></div>
    </section>
    <div class="dash pdash">
      <div class="dagenda">${vAgendaP()}</div>
      <div class="dnext">${vNextP()}</div>
      <div class="dobj">${ns ? `<div class="panel"><div class="ph"><h3>Objectif : la ${ns.to}</h3></div><div class="pb grid" style="gap:10px">
        <div><div class="row"><span class="dim">Réputation</span><b class="right mono">${Math.round(ns.cur)} / ${ns.rep}</b></div>${meter(ns.cur / ns.rep * 100, ns.cur >= ns.rep ? "var(--win)" : "var(--accent)")}</div>
        <div><div class="row"><span class="dim">Ta note / niveau moyen</span><b class="right mono">${ns.n.toFixed(1)} / ${ns.lvl.toFixed(1)}</b></div>${meter(ns.n / Math.max(1, ns.lvl) * 100, ns.n >= ns.lvl ? "var(--win)" : "var(--accent)")}</div>
        <p class="dim" style="font-size:13px">Les équipes ${ns.to === "CDL" ? "CDL" : "Challengers"} regardent ton niveau ET ta réputation. Brille en match pour monter les deux.</p></div></div>`
      : `<div class="panel"><div class="ph"><h3>Objectif : les titres</h3></div><div class="pb"><p>Tu es en CDL. Gagne des Majors, vise les Champs et le titre de MVP.</p><p class="dim" style="margin-top:6px">${C.trophies.length ? `Palmarès : ${esc(C.trophies.join(", "))}` : "Pas encore de trophée."}</p></div></div>`}</div>
      <div class="panel dmsg"><div class="ph"><h3>Messages</h3>${unread ? `<span class="tag good">${unread} non lu${unread > 1 ? "s" : ""}</span>` : ""}<button class="btn sm right" data-act="nav" data-v="inbox">Tout voir</button></div>
        <div>${S.inbox.slice(0, 5).map(m => `<button class="mitem ${m.read ? "" : "unread"}" data-act="openMsg" data-id="${m.id}"><span class="ic">${KIND_IC[m.kind] || "•"}</span><b>${E.needsAnswer(m) ? '<span class="need"></span>' : ""}${esc(m.subject)}</b><span class="d">${esc(E.fmtDate(m.date))}</span><small>${esc(m.from)}</small></button>`).join("") || '<div class="empty">Aucun message.</div>'}</div></div>
      <div class="panel dstand"><div class="ph"><h3>Fil d'actu</h3><button class="btn sm right" data-act="nav" data-v="social">Réseaux</button></div><div class="xfeed compact">${C.feed.slice(0, 4).map(xPost).join("") || '<div class="empty">Rien pour l\'instant.</div>'}</div></div>
      <div class="panel dform"><div class="ph"><h3>Tes derniers matchs</h3><button class="btn sm right" data-act="nav" data-v="career">Historique</button></div>
        <div>${C.log.slice(0, 5).map((x, i) => `<button class="resl" data-act="openPM" data-i="${i}"><i class="${x.won ? "w" : "l"}">${x.won ? "V" : "D"}</i>${crest(x.opp, "sm")}<span class="grow"><b>${esc(T(x.opp).name)}</b><small>${esc(x.label)} · ${x.k} kills, ${x.d} morts</small></span><b class="mono">${esc(x.sc)}</b>${rateB(x.r)}</button>`).join("") || '<div class="empty">Ton premier match arrive. Les Opens se jouent le dimanche.</div>'}</div></div>
      <div class="panel dplayers"><div class="ph"><h3>Forme du moment</h3></div><div class="pb grid" style="gap:10px">
        <div class="grid g3f">
          <div><div class="lab">Moral</div><b>${lvl(moraleTxt(me.morale))}</b>${meter(me.morale, me.morale >= 65 ? "var(--win)" : me.morale >= 45 ? "var(--a3)" : "var(--loss)")}</div>
          <div><div class="lab">Forme</div><b>${lvl(formTxt(me.form))}</b>${meter(50 + me.form * 10, me.form >= 1 ? "var(--win)" : me.form > -1 ? "var(--a3)" : "var(--loss)")}</div>
          <div><div class="lab">Fatigue</div><b>${lvl(fatTxt(me.fatigue))}</b>${meter(me.fatigue, me.fatigue < 40 ? "var(--win)" : me.fatigue < 60 ? "var(--warn)" : "var(--loss)")}</div>
        </div>
        <div class="row"><span class="dim">Points de progression</span><b class="right mono">${Math.floor(C.xp)}</b><button class="btn sm" data-act="nav" data-v="career">Dépenser</button></div>
        ${spark((me.hist || []).map(x => x.r), { w: 280, h: 44, min: 4, max: 9, zero: 6.3, color: "var(--accent)" })}
      </div></div>
      <div class="panel dnews"><div class="ph"><h3>Actualités de la ligue</h3></div>
        <div>${(S.news || []).slice(0, 6).map(x => `<div class="newsl"><span class="mono dim">${esc(E.fmtDate(x.date))}</span><span>${esc(x.text)}</span></div>`).join("") || '<div class="empty">Rien pour l\'instant.</div>'}</div></div>
    </div>`;
}
function vAgendaP() {
  const me = ME(), tid = FT(), t = tid && T(tid);
  const today = S.today && S.today.date === S.date ? S.today.items : [];
  const days = [];
  for (let i = 1; i <= 7; i++) {
    const d = E.addDays(S.date, i), wd = E.dow(d), mo = Number(d.slice(5, 7));
    const ev = S.calendar.find(e => e.date === d);
    let k = "rest", tx = "Repos";
    const mineEv = ev && t && t.div === "CDL" && (ev.type !== "qual" || (ev.pairs || []).some(pr => pr.includes(tid)));
    if (mineEv) { k = "match"; tx = E.eventName(S, ev); }
    else if (wd === 6 && t && t.div !== "CDL" && mo >= 1 && mo <= 6) { k = "match"; tx = "Challengers"; }
    else if (wd === 0 && (!t || t.div !== "CDL") && S.phase === "season") { k = "match"; tx = t ? "Open (une semaine sur deux)" : "Open en ligne"; }
    else if ((wd === 2 || wd === 4) && t) { k = "scrim"; tx = "Entraînement + scrim"; }
    else if (wd >= 1 && wd <= 4) { k = "train"; tx = "Entraînement"; }
    else if (ev) { k = "event"; tx = `${E.eventName(S, ev)} (sans toi)`; }
    days.push({ d, k, t: tx });
  }
  const ic = { train: "E", scrim: "S", match: "M", rest: "R", event: "C" };
  void me;
  return `<div class="panel"><div class="ph"><h3>Programme</h3><button class="btn sm right" data-act="goFast" ${S.car.retired ? "disabled" : ""}>Jusqu'au prochain match</button></div><div class="pb agenda">
    <div class="ag-today"><div class="lab">Aujourd'hui, ${esc(E.fmtDate(S.date, true))}</div>${today.length ? today.map(x => `<div class="ag-it ag-${x.k}"><i>${ic[x.k] || "•"}</i><span>${esc(x.text)}</span>${x.k === "scrim" ? `<button class="btn sm" data-act="nav" data-v="team">Voir</button>` : ""}</div>`).join("") : '<div class="dim">Rien de prévu pour l\'instant.</div>'}</div>
    <div class="ag-week">${days.map(x => `<div class="ag-day ag-${x.k}"><b>${esc(E.fmtDate(x.d).replace(/\.$/, ""))}</b><small>${["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."][E.dow(x.d)]}</small><span>${esc(x.t)}</span></div>`).join("")}</div>
  </div></div>`;
}
function vNextP() {
  if (S.phase === "offseason") return `<div class="panel"><div class="ph"><h3>Intersaison</h3></div><div class="pb"><p>La saison ${S.season} est terminée. C'est le mercato : regarde tes messages, puis lance la saison suivante.</p><button class="btn pri" data-act="nav" data-v="offseason" style="margin-top:10px">Voir le bilan</button></div></div>`;
  const sm = E.careerMatchToday(S);
  if (sm) {
    const mine = E.starters(S, sm.a).some(p => p.id === S.me) ? sm.a : sm.b, opp = mine === sm.a ? sm.b : sm.a;
    return `<div class="panel nextm" style="--c1:${esc(T(mine).color)};--c2:${esc(T(opp).color)}"><div class="ph"><h3>Aujourd'hui</h3><span class="right tag good">${esc(sm.label)}</span></div><div class="pb">
      <div class="nm"><div class="nm-t">${crest(mine, "xl")}<b>${esc(T(mine).name)}</b>${noteB(E.teamNote(S, mine))}</div><div class="nm-vs">VS<small>BO${sm.firstTo * 2 - 1}</small></div><div class="nm-t r">${crest(opp, "xl")}<b>${esc(T(opp).name)}</b>${noteB(E.teamNote(S, opp))}</div></div>
      <div class="row wrap" style="margin-top:14px"><button class="btn warnb" data-act="go">Aller au match</button></div></div></div>`;
  }
  const tid = FT(), t = tid && T(tid), ne = E.nextEvent(S);
  let line = "";
  if (t && t.div === "CDL" && ne) line = `${E.eventName(S, ne)} · ${E.fmtDate(ne.date, true)}`;
  else if (t) line = Number(S.date.slice(5, 7)) <= 6 ? "Challengers le samedi, Open un dimanche sur deux." : "Pas de compétition avant la saison prochaine.";
  else line = "Open en ligne chaque dimanche avec ton mix.";
  return `<div class="panel"><div class="ph"><h3>Prochain match</h3></div><div class="pb"><p>${esc(line)}</p><button class="btn sm" data-act="goFast" style="margin-top:10px">Avancer jusqu'au match</button></div></div>`;
}

/* ---------- Jour de match ---------- */
function vMatchdayP() {
  const pm = S.pendingMatch; if (!pm) return vHomeP();
  const mine = E.starters(S, pm.a).some(p => p.id === S.me) ? pm.a : pm.b, opp = mine === pm.a ? pm.b : pm.a;
  const me = ME();
  const row = tid => `<div class="grid" style="gap:6px">${E.starters(S, tid).map(p => `<button class="pmini" data-act="openPlayer" data-id="${p.id}" style="${p.id === S.me ? "outline:2px solid var(--accent)" : ""}">${face(p, "sm")}<span class="note" style="background:${acol(E.note(p))}">${E.note(p).toFixed(1)}</span><span class="grow"><b>${fl(p.nat)}${esc(p.name)}</b>${p.igl ? ' <span class="tag igl">IGL</span>' : ""}<small>${E.ROLES[p.role].label}</small></span></button>`).join("")}</div>`;
  return `<div class="page-h"><h1>Jour de match</h1><span class="dim">${esc(pm.label)} · BO${pm.firstTo * 2 - 1}</span></div>
    <div class="mcard" style="margin-bottom:14px"><div class="t">${crest(mine, "lg")}<div><b>${esc(T(mine).name)}</b><div>${noteB(E.teamNote(S, mine))}</div></div></div><div class="vs">VS</div><div class="t r"><div><b>${esc(T(opp).name)}</b><div>${noteB(E.teamNote(S, opp))}</div></div>${crest(opp, "lg")}</div></div>
    <div class="grid g2">
      <div class="panel"><div class="ph"><h3>Ton équipe</h3></div><div class="pb">${row(mine)}</div></div>
      <div class="panel"><div class="ph"><h3>En face</h3></div><div class="pb">${row(opp)}</div></div>
    </div>
    <div class="panel" style="margin-top:14px"><div class="pb grid" style="gap:10px">
      <p>Le coach a fait ses plans. Toi, tu joues ${esc(E.ROLES[me.role].long)}${me.igl ? " et tu fais les appels" : ""}. Le match s'arrête sur tes moments clés (2 à 4 par map) : choisis comment tu les joues.</p>
      <div class="row wrap"><button class="btn pri" data-act="playLive">Jouer le match</button><button class="btn" data-act="simMatch">Simuler (ton joueur décide seul)</button></div>
    </div></div>`;
}
// Bilan juste après un de tes matchs (ou d'un match de l'historique).
function vPostMatch(i) {
  const C = S.car, x = C.log[i || 0]; if (!x) return "";
  const K = E.CAR_KIND[x.kind] || {};
  const canPost = i === 0 && C.posted !== S.date && !x.posted;
  const ctx = x.won ? "win" : "loss";
  return `<div class="overlay" data-act="closeSheet" data-self="1"><div class="sheet" role="dialog" aria-label="Ton match">
    <div class="sh"><button class="close" data-act="closeSheet" aria-label="Fermer">×</button><b style="font:800 20px/1 var(--display)">Ton match</b><span class="right dim">${esc(E.fmtDate(x.date))}</span></div>
    <div class="sb grid" style="gap:14px">
      <div class="lab">${esc(x.label)} · ${esc(K.label || "")}</div>
      <div class="pmhead"><div><h2 class="${x.won ? "win" : "loss"}" style="font-size:34px">${x.won ? "Victoire" : "Défaite"} ${esc(x.sc)}</h2><div class="row" style="gap:8px;margin-top:6px">${crest(x.opp, "sm")}<span class="dim">contre ${esc(T(x.opp).name)}</span>${x.mvp ? '<span class="tag igl">MVP</span>' : ""}</div></div>
        <div class="pmrate" style="background:${rcol(x.r)}"><b>${x.r.toFixed(1)}</b><small>ta note</small></div></div>
      <div class="statt">${[["Kills", x.k], ["Morts", x.d], ["K/D", kd(x.k, x.d)], ["Progression", `+${x.xp}`], ["Réputation", `${x.rep > 0 ? "+" : ""}${x.rep}`], ["Abonnés", `${x.fans > 0 ? "+" : ""}${fnum(x.fans)}`]].map(([l, v]) => `<div><span class="lab">${l}</span><b>${v}</b></div>`).join("")}</div>
      <div class="panel"><div class="ph"><h3>Tes moments clés</h3><span class="right tag">${x.moms.filter(m => m.grade >= 1).length} / ${x.moms.length} réussis</span></div><div>${x.moms.map(m => { const g = GRADE[m.grade]; return `<div class="momrow"><i class="${g[1]}">${g[2]}</i><span class="grow"><b>${esc(m.title)}</b><small>${esc(m.label)}${m.auto ? " · décidé par ton joueur" : ""}${m.kills ? ` · ${m.kills} kill${m.kills > 1 ? "s" : ""}` : ""}</small></span><span class="${g[1]}">${g[0]}</span></div>`; }).join("") || '<div class="empty">Pas de moment clé sur ce match.</div>'}</div></div>
      ${canPost ? `<div class="panel"><div class="ph"><h3>Un mot sur les réseaux ?</h3></div><div class="pb"><div class="opts">${Object.entries(E.TONES).map(([k, T]) => `<button class="opt" data-act="pPost" data-t="${k}" data-ctx="${ctx}"><b>${T.label}</b><span>${k === "humble" ? "Le coach apprécie, peu d'abonnés." : k === "confiant" ? "Plus d'abonnés." : "Gros buzz, le coach et ta réputation en pâtissent."}</span></button>`).join("")}<button class="opt" data-act="closeSheet"><b>Ne rien publier</b><span>Tu restes discret.</span></button></div></div></div>` : ""}
      <div class="row wrap">${x.res != null && S.results[x.res] ? `<button class="btn" data-act="openSeries" data-i="${x.res}">Analyse complète du match</button>` : ""}<button class="btn pri" data-act="closeSheet">Continuer</button></div>
    </div></div></div>`;
}

/* ---------- Ma carrière ---------- */
function vCareer() {
  const C = S.car;
  if (C.retired) return vRetired();
  const tab = ui.tab.car || "prof";
  const tabs = [["prof", "Profil et progression"], ["train", "Entraînement"], ["contract", "Contrat"], ["hist", "Historique"]];
  let body = "";
  const me = ME(), n = E.note(me);
  if (tab === "prof") {
    const row = a => { const c = E.xpCost(S, a.k), can = C.xp >= c && me.a[a.k] < 20; return `<div class="attr xpa" title="${esc(a.desc)}"><span>${esc(a.label)}</span>${at(me.a[a.k])}<button class="btn sm ${can ? "pri" : ""}" data-act="pSpend" data-k="${a.k}" ${can ? "" : "disabled"} title="+0,4 pour ${c} point${c > 1 ? "s" : ""}">+0,4 · ${c} pt${c > 1 ? "s" : ""}</button></div>`; };
    body = `<div class="grid g2">
      <div class="panel"><div class="ph"><h3>Attributs</h3><span class="right tag ${C.xp >= 1 ? "good" : ""}">${Math.floor(C.xp)} point${Math.floor(C.xp) > 1 ? "s" : ""} à dépenser</span></div><div class="pb">
        <div class="attrs one">${E.ATTRS.map(row).join("")}</div>
        <p class="dim" style="font-size:13px;margin-top:10px">Chaque achat donne +0,4. Plus l'attribut est haut, plus il coûte. Au-delà de ton potentiel, tout coûte deux fois plus. Tu gagnes des points en jouant bien et en réussissant tes moments clés.</p></div></div>
      <div class="panel"><div class="ph"><h3>Profil</h3><span class="right lab">note ${n.toFixed(1)} · potentiel ${potTxt(me).replace(/<[^>]+>/g, "").toLowerCase()}</span></div><div class="pb" style="display:grid;place-items:center">${radar(me, 250)}</div></div>
      <div class="panel"><div class="ph"><h3>Mental</h3></div><div class="pb"><div class="attrs">${E.MENTAL.map(a => `<div class="attr" title="${esc(a.desc)}"><span>${esc(a.label)}</span>${at(me.m[a.k])}</div>`).join("")}</div></div></div>
      <div class="panel"><div class="ph"><h3>Rôle et maîtrise</h3></div><div class="pb grid" style="gap:10px">
        <div class="row wrap" style="gap:6px"><span class="tag">${esc(E.ROLES[me.role].long)}</span>${me.igl ? '<span class="tag igl">IGL</span>' : ""}${me.traits.map(k => `<span class="tag good" title="${esc(E.TRAIT[k].desc)}">${esc(E.TRAIT[k].label)}</span>`).join("")}</div>
        <div class="mast">${["HP", "SND", "HJK"].map(m => `<div><span class="lab">${E.MODE_SHORT[m]}</span><b>${Math.round(me.mast[m])} %</b><div class="bar" style="margin-top:6px"><i style="width:${me.mast[m]}%"></i></div></div>`).join("")}</div>
        <p class="dim" style="font-size:13px">Meilleur rôle selon tes attributs : ${E.ROLES[E.bestRole(me)].long}. La maîtrise des modes monte en jouant et en scrim.</p></div></div>
    </div>`;
  } else if (tab === "train") {
    const focus = me.focus || [], sp = E.careerTrainSpeed(S);
    const nx = E.SETUPS[C.setup + 1];
    body = `<div class="grid g2">
      <div class="panel"><div class="ph"><h3>Ton programme</h3><span class="right tag">vitesse x${sp.toFixed(2)}</span></div><div class="pb grid" style="gap:14px">
        <div><div class="lab" style="margin-bottom:6px">Intensité (lundi au jeudi)</div>${segs("setInt", `data-id="${me.id}"`, me.train.int == null ? 2 : me.train.int, E.INTENSITY.map(x => x.label))}<p class="dim" style="font-size:13px;margin-top:6px">${esc(E.INTENSITY[me.train.int == null ? 2 : me.train.int].desc)} ${me.teamId ? "Le coach regarde ton investissement chaque lundi." : ""}</p></div>
        <div><div class="lab" style="margin-bottom:6px">Attributs travaillés · ${focus.length} sur 3</div><div class="chips">${E.ATTRS.map(a => `<button class="chip" data-act="focus" data-id="${me.id}" data-k="${a.k}" aria-pressed="${focus.includes(a.k)}">${a.label}</button>`).join("")}</div>
          <p class="dim" style="font-size:13px;margin-top:6px">${focus.length ? "Programme manuel." : `Programme auto : ${E.autoFocus(me).map(k => E.ATTRS.find(a => a.k === k).label).join(", ")}.`} ${focus.length ? `<button class="link" data-act="focusAuto" data-id="${me.id}" style="color:var(--accent2);text-decoration:underline">Revenir en auto</button>` : ""}</p></div>
        <div><div class="lab" style="margin-bottom:6px">Mode travaillé en plus</div><select class="sel" data-trmode="1" data-id="${me.id}"><option value="">Aucun</option>${["HP", "SND", "HJK"].map(m => `<option value="${m}" ${me.train.mode === m ? "selected" : ""}>${E.MODES[m]}</option>`).join("")}</select></div>
      </div></div>
      <div class="panel"><div class="ph"><h3>Investir en toi</h3></div><div class="pb grid" style="gap:14px">
        <div class="setrow"><div class="grow"><b>${esc(E.SETUPS[C.setup].label)}</b><small>${esc(E.SETUPS[C.setup].desc)}</small></div>${nx ? `<button class="btn sm ${S.money >= nx.cost ? "pri" : ""}" data-act="pSetup" ${S.money >= nx.cost ? "" : "disabled"}>${esc(nx.label)} (${M(nx.cost)})</button>` : '<span class="tag good">Au top</span>'}</div>
        <div class="setrow"><div class="grow"><b>Coach perso</b><small>Entraînement +20 %. ${M(E.PERSO_COACH)} par mois.</small></div><button class="switch" role="switch" aria-checked="${!!C.perso}" data-act="pPerso"><i></i></button></div>
        <div class="setrow"><div class="grow"><b>Streamer le soir</b><small>Abonnés et argent tous les jours, mais entraînement -12 % et un peu de fatigue. Ça se règle aussi dans Réseaux.</small></div><button class="switch" role="switch" aria-checked="${!!C.stream}" data-act="pStream"><i></i></button></div>
        <p class="dim" style="font-size:13px">Sans équipe, tu t'entraînes seul : ça va moins vite qu'avec un staff.</p>
      </div></div></div>`;
  } else if (tab === "contract") {
    const t = me.teamId && T(me.teamId);
    const offers = S.inbox.filter(m => E.needsAnswer(m) && m.kind === "transfer");
    body = `<div class="grid g2">
      <div class="panel"><div class="ph"><h3>Ta situation</h3></div><div class="pb grid" style="gap:12px">
        ${t ? `<div class="row" style="gap:10px">${crest(t.id, "lg")}<div><b style="font:700 22px/1.1 var(--display)">${esc(t.name)}</b><div class="dim">${E.divLabel(t.div)}</div></div></div>
        <dl class="kv"><dt>Salaire</dt><dd>${M(me.salary)} par an</dd><dt>Fin du contrat</dt><dd>${me.until} (fin de saison)</dd><dt>Statut</dt><dd>${statusOf()[0]}</dd><dt>Coach</dt><dd>${esc(E.coachName(S, t.id))} · ${lvl(coachTxt(C.coach))}</dd></dl>
        <div class="row wrap">${C.transfer ? `<button class="btn" data-act="pTransfer" data-v="0">Retirer ma demande de transfert</button><span class="tag warn">Transfert demandé</span>` : `<button class="btn" data-act="pTransfer" data-v="1">Demander un transfert</button>`}<button class="btn danger" data-act="pLeave">Rompre mon contrat (${M(E.careerLeaveCost(S))})</button></div>
        <p class="dim" style="font-size:13px">Demander un transfert attire plus d'offres, mais le coach le prend mal. Rompre ton contrat te rend libre tout de suite, contre une indemnité.</p>`
        : `<p><b>Agent libre.</b> Tu joues les Opens du dimanche avec un mix. Plus ta réputation monte, plus les équipes t'écrivent.</p><p class="dim">Sans contrat pendant un an (ou 5 mois après 29 ans), ta carrière s'arrête.</p>`}
      </div></div>
      <div class="panel"><div class="ph"><h3>Offres en attente</h3></div><div>${offers.map(m => `<button class="mitem unread" data-act="openMsg" data-id="${m.id}"><span class="ic">T</span><b><span class="need"></span>${esc(m.subject)}</b><span class="d">${esc(E.fmtDate(m.date))}</span><small>${esc(m.from)}</small></button>`).join("") || '<div class="empty">Aucune offre pour l\'instant.</div>'}</div></div>
      <div class="panel"><div class="ph"><h3>Argent</h3></div><div class="pb"><dl class="kv"><dt>Ton compte</dt><dd>${M(S.money)}</dd><dt>Sponsors perso</dt><dd>${C.sponsors.length ? C.sponsors.map(s => `${esc(s.name)} (${M(s.monthly)}/mois)`).join(", ") : "Aucun"}</dd></dl></div></div>
      <div class="panel"><div class="ph"><h3>Fin de carrière</h3></div><div class="pb grid" style="gap:10px"><p class="dim">Tu peux raccrocher quand tu veux. Ton bilan de carrière s'affichera.</p><button class="btn danger" data-act="pRetire" style="justify-self:start">Prendre ma retraite</button></div></div>
    </div>`;
  } else {
    body = `${careerTables()}`;
  }
  return `<div class="page-h"><h1>Ma carrière</h1><span class="dim">${esc(me.name)}, ${me.age} ans · note ${n.toFixed(1)}</span><span class="right row" style="gap:6px"><label class="btn sm">${IMG.players[pkey(me)] ? "Changer ma photo" : "Ajouter ma photo"}<input type="file" accept="image/*" data-img="player" data-id="${esc(pkey(me))}" hidden></label><button class="btn sm" data-act="openPlayer" data-id="${me.id}">Ma fiche complète</button></span></div>
    <div class="tabs">${tabs.map(([k, l]) => `<button data-act="tab" data-g="car" data-v="${k}" aria-current="${tab === k}">${l}</button>`).join("")}</div>${body}`;
}
function careerTables() {
  const C = S.car, me = ME();
  return `<div class="grid" style="gap:14px">
    <div class="panel"><div class="ph"><h3>Saisons</h3></div><div class="tw"><table><thead><tr><th>Saison</th><th class="sticky">Équipe</th><th class="num">Séries</th><th class="num">K</th><th class="num">M</th><th class="num">K/D</th><th class="c">Note moy.</th><th class="num">MVP</th><th>Récompenses</th></tr></thead><tbody>
      ${C.seasons.map(s => `<tr><td>${s.season}</td><td class="sticky"><b>${esc(s.team)}</b> <span class="dim">${esc(E.divLabel(s.div) || "")}</span></td><td class="num">${s.series}</td><td class="num">${s.k}</td><td class="num">${s.d}</td><td class="num">${kd(s.k, s.d)}</td><td class="c">${s.rating ? rateB(s.rating) : "-"}</td><td class="num">${s.mvp}</td><td>${esc((s.awards || []).concat(s.titles || []).join(", "))}</td></tr>`).join("")}
      <tr class="me"><td>${S.season}</td><td class="sticky"><b>${me.teamId ? esc(T(me.teamId).name) : "Agent libre"}</b> <span class="dim">en cours</span></td><td class="num">${me.ss.series}</td><td class="num">${me.ss.k}</td><td class="num">${me.ss.d}</td><td class="num">${kd(me.ss.k, me.ss.d)}</td><td class="c">${me.ss.series ? rateB(me.ss.rating / me.ss.series) : "-"}</td><td class="num">${me.ss.mvp}</td><td></td></tr>
    </tbody></table></div></div>
    <div class="grid g2">
      <div class="panel"><div class="ph"><h3>Palmarès</h3></div><div class="pb">${C.trophies.length ? `<div class="chips">${C.trophies.map(x => `<span class="tag igl">${esc(x)}</span>`).join("")}</div>` : '<p class="dim">Pas encore de trophée.</p>'}
        <dl class="kv" style="margin-top:10px"><dt>Moments clés</dt><dd>${C.mom.ok} réussis sur ${C.mom.n} (${C.mom.great} parfaits)</dd><dt>Opens</dt><dd>${C.open.w} victoires sur ${C.open.n}</dd><dt>Meilleure note</dt><dd>${C.best ? C.best.toFixed(1) : "-"}</dd></dl></div></div>
      <div class="panel"><div class="ph"><h3>Équipes</h3></div><div>${C.teams.map(x => `<div class="newsl"><span class="mono dim">${esc(E.fmtDate(x.from))}</span><span><b>${esc(x.name)}</b> <span class="dim">${esc(E.divLabel(x.div))}${x.to ? `, jusqu'au ${esc(E.fmtDate(x.to))}` : ", actuellement"}</span></span></div>`).join("") || '<div class="empty">Pas encore d\'équipe.</div>'}</div></div>
    </div>
    <div class="panel"><div class="ph"><h3>Derniers matchs</h3></div><div>${C.log.slice(0, 30).map((x, i) => `<button class="resl" data-act="openPM" data-i="${i}"><i class="${x.won ? "w" : "l"}">${x.won ? "V" : "D"}</i>${crest(x.opp, "sm")}<span class="grow"><b>${esc(T(x.opp).name)}</b><small>${esc(x.label)} · ${esc(E.fmtDate(x.date))} · ${x.k} kills, ${x.d} morts · moments ${x.moms.filter(m => m.grade >= 1).length}/${x.moms.length}</small></span><b class="mono">${esc(x.sc)}</b>${rateB(x.r)}</button>`).join("") || '<div class="empty">Aucun match.</div>'}</div></div>
  </div>`;
}
function vRetired() {
  const C = S.car, me = ME(), sm = E.careerSummary(S);
  return `<section class="banner" style="--c:#8a9db1"><div class="bcrest">${face(me, "xl")}</div><div class="grow"><div class="lab">Fin de carrière · ${esc(E.fmtDate(C.retireDate, true))}</div><h1>${fl(me.nat)}${esc(me.name)}</h1>
      <div class="bstats"><div><span class="lab">Saisons</span><b>${sm.seasons + 1}</b><small>jouées</small></div><div><span class="lab">Maps</span><b>${sm.maps}</b><small>K/D ${kd(sm.k, sm.d)}</small></div><div><span class="lab">MVP</span><b>${sm.mvp}</b><small>de séries</small></div><div><span class="lab">Trophées</span><b>${sm.titles.length}</b><small>au total</small></div><div><span class="lab">Abonnés</span><b>${kfmt(sm.followers)}</b><small>à la retraite</small></div></div></div></section>
    <div class="panel" style="margin-bottom:14px"><div class="pb grid" style="gap:10px"><p>${esc(C.retireWhy)}</p><p class="dim">Note maximale atteinte : ${sm.peak.toFixed(1)} · réputation finale ${sm.rep}/100.</p>
      <div class="row wrap"><button class="btn pri" data-act="newGame">Nouvelle carrière ou nouvelle partie</button><button class="btn" data-act="nav" data-v="social">Revoir mes réseaux</button></div></div></div>
    ${careerTables()}`;
}

/* ---------- Mon équipe ---------- */
function vTeamP() {
  const me = ME(), C = S.car, tid = me.teamId, t = tid && T(tid);
  if (!t) {
    const mx = S.teams.MIX;
    return `<div class="page-h"><h1>Mon équipe</h1><span class="dim">Agent libre</span></div>
      <div class="panel"><div class="pb grid" style="gap:12px"><p>Tu n'as pas d'équipe pour l'instant. Le dimanche, tu joues l'Open avec un mix de joueurs libres.</p>
      ${mx && mx.roster.length ? `<div class="cards">${mx.roster.map(P).filter(Boolean).map(p => pcard(p, true)).join("")}</div>` : '<p class="dim">Ton mix sera formé avant le premier Open.</p>'}</div></div>`;
  }
  const ps = t.roster.map(P).filter(Boolean);
  const tab = ui.tab.tm || "eff";
  let body = "";
  if (tab === "eff") {
    body = `<div class="grid g2" style="margin-bottom:14px">
      <div class="panel"><div class="ph"><h3>${esc(E.coachName(S, tid))}</h3><span class="right tag">Coach</span></div><div class="pb">
        <div class="row"><span class="dim">Son avis sur toi</span><b class="right">${lvl(coachTxt(C.coach))}</b></div>${meter(C.coach, C.coach >= 60 ? "var(--win)" : C.coach >= 40 ? "var(--a3)" : "var(--loss)")}
        <p class="dim" style="font-size:13px;margin-top:8px">${t.roster.length > 4 ? `Effectif de ${t.roster.length} : chaque lundi, le coach choisit ses 4 titulaires (niveau, forme, scrims, et son avis sur toi).` : "Effectif de 4 : tu joues tous les matchs."}</p></div></div>
      <div class="panel"><div class="ph"><h3>Coéquipiers</h3></div><div>${ps.filter(p => p.id !== me.id).map(p => { const r = C.rel[p.id] == null ? 50 : C.rel[p.id]; return `<button class="resl" data-act="openPlayer" data-id="${p.id}">${face(p, "xs")}<span class="grow"><b>${esc(p.name)}</b><small>${E.ROLES[p.role].label}${p.igl ? ", IGL" : ""}</small></span><span>${lvl(relTxt(r))}</span></button>`; }).join("")}</div></div>
    </div>
    <div class="cards">${ps.map((p, i) => pcard(p, i < 4)).join("")}</div>`;
  } else if (tab === "scrims") {
    const sc = C.scrims || [];
    body = `<div class="panel"><div>${sc.map(x => `<div class="resl" style="cursor:default"><i class="${x.wins[0] > x.wins[1] ? "w" : "l"}">${x.wins[0] > x.wins[1] ? "V" : "D"}</i>${crest(x.opp, "sm")}<span class="grow"><b>${esc(T(x.opp).name)}</b><small>${esc(E.fmtDate(x.date))} · ${x.maps.map(m => `${E.MODE_SHORT[m.mode]} ${m.score.join("-")}`).join(", ")}</small></span>${x.me ? `<span class="mono">${x.me.k}-${x.me.d}</span>${rateB(x.me.r)}` : '<span class="dim">remplaçant</span>'}</div>`).join("") || '<div class="empty">Les scrims ont lieu le mardi et le jeudi.</div>'}</div></div>
      <p class="dim" style="font-size:13px;margin-top:8px">De bons scrims montent l'avis du coach et ta forme.</p>`;
  } else {
    body = chalTableP();
  }
  const tabs = [["eff", "Effectif"], ["scrims", "Scrims"]].concat(t.div !== "CDL" ? [["chal", "Classement Challengers"]] : []);
  return `<div class="page-h"><h1>${esc(t.name)}</h1><span class="dim">${E.divLabel(t.div)} · note d'équipe ${E.teamNote(S, tid).toFixed(1)} · cohésion ${Math.round(t.chem)}</span></div>
    <div class="tabs">${tabs.map(([k, l]) => `<button data-act="tab" data-g="tm" data-v="${k}" aria-current="${tab === k}">${l}</button>`).join("")}</div>${body}`;
}
function chalTableP() {
  const tb = E.chalTable(S), ft = FT();
  return `<div class="tw"><table><thead><tr><th class="num">#</th><th class="sticky">Équipe</th><th class="num">V</th><th class="num">D</th><th class="num">Maps</th><th class="c">Note</th></tr></thead><tbody>${tb.map((r, i) => `<tr class="click ${r.id === ft ? "me" : ""}" data-act="openTeam" data-id="${r.id}"><td class="num">${i + 1}</td><td class="sticky"><span class="row" style="gap:8px">${crest(r.id, "sm")}<b>${esc(T(r.id).name)}</b></span></td><td class="num">${r.w}</td><td class="num">${r.l}</td><td class="num">${r.mw}-${r.ml}</td><td class="c">${noteB(E.teamNote(S, r.id))}</td></tr>`).join("")}</tbody></table></div>`;
}
function vCompP() {
  const tab = ui.tab.comp || "pts";
  if (tab === "chal") return `<div class="page-h"><h1>Compétitions</h1><span class="dim">Saison ${S.season}</span></div><div class="tabs">${compTabsP(tab)}</div>${chalTableP()}`;
  return vComp().replace(/<div class="tabs">[\s\S]*?<\/div>/, `<div class="tabs">${compTabsP(tab)}</div>`);
}
function compTabsP(tab) { return [["pts", "Classement CDL"], ["qual", "Qualifs du Major"], ["bracket", "Phase finale"], ["res", "Résultats"], ["chal", "Challengers"], ["mer", "Transferts"]].map(([k, l]) => `<button data-act="tab" data-g="comp" data-v="${k}" aria-current="${tab === k}">${l}</button>`).join(""); }
function vCalendarP() { return vCalendar(); }

/* ---------- Réseaux ---------- */
function xPost(p) {
  const me = ME();
  const badge = p.kind === "media" ? '<span class="xb media">Média</span>' : p.kind === "team" ? '<span class="xb team">Officiel</span>' : p.kind === "me" ? '<span class="xb me">Toi</span>' : "";
  const av = p.kind === "me" ? face(me, "xs") : `<span class="xav ${p.kind}">${esc((p.who || "?").replace(/^@/, "").charAt(0).toUpperCase())}</span>`;
  return `<div class="xpost ${p.kind}">${av}<div class="grow"><div class="xh"><b>${esc(p.who)}</b>${badge}<span class="dim">${esc(p.handle || "")} · ${esc(E.fmtDate(p.date))}</span></div>
    <div class="xt">${p.to ? `<span class="dim">En réponse à ${esc(p.to)} : </span>` : ""}${esc(p.text)}</div>
    <div class="xs"><span>♥ ${kfmt(p.likes)}</span><span>⟲ ${kfmt(p.rts)}</span></div>
    ${p.opts && !p.ans ? `<div class="chips" style="margin-top:8px">${p.opts.map(o => `<button class="chip" data-act="pReply" data-id="${p.id}" data-o="${o.id}">${esc(o.label)}</button>`).join("")}</div>` : ""}</div></div>`;
}
function vSocial() {
  const C = S.car, me = ME();
  const canPost = C.posted !== S.date && !C.retired;
  return `<div class="page-h"><h1>Réseaux</h1><span class="dim">${fnum(C.followers)} abonnés · réputation ${Math.round(C.rep)}/100</span></div>
    <div class="grid social">
      <div class="panel"><div class="ph"><h3>Fil</h3><span class="right dim">${Math.min(C.feed.length, ui.feedAll ? 90 : 25)} sur ${C.feed.length}</span></div><div class="xfeed">${C.feed.slice(0, ui.feedAll ? 90 : 25).map(xPost).join("") || '<div class="empty">Rien pour l\'instant.</div>'}</div>${C.feed.length > 25 ? `<div class="pb"><button class="btn sm" data-act="pFeedAll">${ui.feedAll ? "Voir moins" : "Voir plus ancien"}</button></div>` : ""}</div>
      <div class="grid" style="gap:14px;align-content:start">
        <div class="panel"><div class="ph"><h3>Publier</h3></div><div class="pb">${canPost ? `<div class="opts">${Object.entries(E.TONES).map(([k, T]) => `<button class="opt" data-act="pPost" data-t="${k}" data-ctx="${C.last && !C.last.won && E.addDays(C.last.date, 2) >= S.date ? "loss" : "win"}"><b>${T.label}</b><span>${k === "humble" ? "Le coach apprécie, peu d'abonnés." : k === "confiant" ? "Plus d'abonnés." : "Gros buzz, le coach et ta réputation en pâtissent."}</span></button>`).join("")}</div>` : '<p class="dim">Tu as déjà publié aujourd\'hui.</p>'}</div></div>
        <div class="panel"><div class="ph"><h3>Stream</h3></div><div class="pb grid" style="gap:8px"><div class="setrow"><div class="grow"><b>Streamer le soir</b><small>Abonnés chaque jour, revenus le dimanche. Entraînement -12 %, un peu de fatigue.</small></div><button class="switch" role="switch" aria-checked="${!!C.stream}" data-act="pStream"><i></i></button></div>${me.traits.includes("streamer") ? '<p class="dim" style="font-size:13px">Tu es Streamer : les fans adorent.</p>' : ""}</div></div>
        <div class="panel"><div class="ph"><h3>Sponsors perso</h3></div><div class="pb">${C.sponsors.length ? `<dl class="kv">${C.sponsors.map(s => `<dt>${esc(s.name)}</dt><dd>${M(s.monthly)} par mois</dd>`).join("")}</dl>` : '<p class="dim">Les marques arrivent à 2 000, 10 000, 50 000 puis 150 000 abonnés.</p>'}</div></div>
      </div>
    </div>`;
}

/* ---------- Intersaison ---------- */
function vOffseasonP() {
  const C = S.car, s = C.seasons[C.seasons.length - 1], me = ME();
  const offers = S.inbox.filter(m => E.needsAnswer(m));
  return `<div class="page-h"><h1>Intersaison</h1><span class="dim">Mercato</span></div>
    <div class="grid g2">
      <div class="panel"><div class="ph"><h3>Ta saison ${s ? s.season : S.season}</h3></div><div class="pb grid" style="gap:8px">
        ${s ? `<p><b>${esc(s.team)}</b> · ${s.series} séries · K/D ${kd(s.k, s.d)} · note moyenne ${s.rating || "-"}</p>${(s.awards || []).length ? `<p class="win">${esc(s.awards.join(", "))} !</p>` : ""}` : ""}
        <p class="dim">Champion CDL : ${S.champion ? esc(T(S.champion).name) : "-"}.</p>
        <p class="dim">${me.teamId ? (me.until <= S.season ? "Ton contrat se termine : sans prolongation ou nouvelle signature, tu seras libre au lancement de la saison." : `Sous contrat avec ${esc(T(me.teamId).name)} jusqu'en ${me.until}.`) : "Tu es agent libre."}</p>
      </div></div>
      <div class="panel"><div class="ph"><h3>Offres (${offers.length})</h3></div><div>${offers.map(m => `<button class="mitem unread" data-act="openMsg" data-id="${m.id}"><span class="ic">${KIND_IC[m.kind] || "•"}</span><b><span class="need"></span>${esc(m.subject)}</b><span class="d">${esc(E.fmtDate(m.date))}</span><small>${esc(m.from)}</small></button>`).join("") || '<div class="empty">Pas d\'offre en attente.</div>'}</div></div>
    </div>
    <div class="panel" style="margin-top:14px"><div class="pb row wrap"><button class="btn pri" data-act="go">Lancer la saison ${S.season + 1}</button><span class="dim">Tu prendras un an. Les joueurs de plus de 27 ans commencent à baisser.</span></div></div>`;
}

/* ---------- Avancer ---------- */
function goP(fast) {
  if (S.car.retired) { nav("career"); return; }
  const need = E.pending(S);
  if (need.length) { ui.msg = need[0].id; need[0].read = true; nav("inbox"); toast("Réponds d'abord aux messages en attente."); return; }
  if (S.phase === "offseason") {
    if (ui.view !== "offseason") { nav("offseason"); return; }
    E.nextSeason(S); save(); ui.msg = null; toast(`Saison ${S.season} lancée.`); nav("home"); return;
  }
  if (S.pendingMatch) { if (ui.view !== "matchday") nav("matchday"); else toast("Choisis : jouer le match ou simuler."); return; }
  afterP(E.continueGame(S, null, { oneDay: !fast }));
}
function afterP(r) {
  save();
  if (r.why === "match") { nav("matchday"); return; }
  if (r.why === "offseason") { nav("offseason"); return; }
  if (r.why === "retired") { nav("career"); return; }
  if (r.why === "result") { ui.msg = null; nav("home"); openSheet({ kind: "pm", i: 0 }); return; }
  if (r.why === "day") { const it = (S.today && S.today.items) || []; const sc = it.find(x => x.k === "scrim"); toast(`${E.fmtDate(S.date, true)} : ${sc ? sc.text : (it[0] || {}).text || "journée calme."}`); render(); return; }
  if (r.why === "message") { const m = S.inbox.find(x => !x.quiet && !x.read) || S.inbox[0]; ui.msg = m ? m.id : null; if (m) m.read = true; nav("inbox"); return; }
  render();
}
Object.assign(ACT, {
  pMode(d) { ui.start.mode = d.v; render(); },
  pStart(d) {
    const st = ui.start.p;
    if (d.k === "str") { const i = st.str.indexOf(d.v); if (i >= 0) st.str.splice(i, 1); else { if (st.str.length >= 2) st.str.shift(); st.str.push(d.v); } }
    else st[d.k] = d.k === "age" ? Number(d.v) : d.v;
    render();
  },
  pPhotoDel() { ui.start.p.photo = null; render(); },
  pRandName() { ui.start.p.name = E.PSEUDOS[Math.floor(Math.random() * E.PSEUDOS.length)]; render(); },
  pName(d) { ui.start.p.name = d.v; render(); },
  pIdeas() { ui.start.ideas = null; render(); },
  startCareer() {
    const st = ui.start.p; if (!st || st.name.trim().length < 2) return;
    if (loadSave() && !confirm("Commencer une carrière ? La partie en cours sera remplacée (pense à l'enregistrer dans un emplacement).")) return;
    S = E.newCareer(D, { name: st.name.trim(), nat: st.nat, role: st.role, age: st.age, strengths: st.str, trait: st.trait });
    if (st.photo) { IMG.players[pkey(ME())] = st.photo; saveImg(); }
    save(); ui.view = "home"; ui.sheet = null; const m = S.inbox[S.inbox.length - 1]; ui.msg = m.id; m.read = true; nav("inbox");
  },
  pSpend(d) { const r = E.careerSpend(S, d.k); if (r) toast(r); save(); render(); },
  pSetup() { const r = E.careerSetup(S); toast(r || "Nouveau setup installé."); save(); render(); },
  pPerso() { E.careerPerso(S, !S.car.perso); save(); render(); },
  pStream() { E.careerStream(S, !S.car.stream); save(); render(); },
  pTransfer(d) { toast(E.careerRequestTransfer(S, d.v === "1")); save(); render(); },
  pLeave() { if (!confirm(`Rompre ton contrat ? Ça te coûte ${M(E.careerLeaveCost(S))} et tu redeviens agent libre.`)) return; const r = E.careerLeave(S); if (r) toast(r); save(); render(); },
  pRetire() { if (!confirm("Prendre ta retraite ? Ta carrière s'arrête définitivement.")) return; E.careerRetire(S, "Tu as choisi de raccrocher.", false); save(); nav("career"); },
  pPost(d) { const r = E.careerPost(S, d.t, d.ctx); if (S.car.log[0] && S.car.log[0].date === S.date) S.car.log[0].posted = true; save(); toast(r || ""); ui.sheet = null; render(); },
  pReply(d) { const r = E.careerReply(S, d.id, d.o); save(); if (r) toast(r); render(); },
  pFeedAll() { ui.feedAll = !ui.feedAll; render(); },
  openPM(d) { openSheet({ kind: "pm", i: Number(d.i) }); },
});

// Photo choisie à la création du joueur : gardée en attendant que la carrière commence.
document.addEventListener("change", e => {
  const el = e.target; if (!el.dataset || !el.dataset.pphoto || !el.files || !el.files[0]) return;
  shrinkImage(el.files[0], 180, true).then(url => { ui.start.p.photo = url; render(); }, () => toast("Image illisible. Essaie un fichier JPG ou PNG."));
  el.value = "";
});
