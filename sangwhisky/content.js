/* Sang & Whisky : données et textes du jeu (noms, traits, quartiers, missions, événements, journal).
   Personnages, familles et ville sont inventés. L'époque (Prohibition, 1923-1933) sert de décor. */
(function (root) {
"use strict";

const NAMES = {
  ita: { m: ["Salvatore", "Vincenzo", "Giuseppe", "Carmine", "Antonio", "Luigi", "Domenico", "Francesco", "Angelo", "Pasquale", "Rocco", "Gaetano", "Nicola", "Tommaso", "Enzo", "Calogero", "Matteo", "Paolo"],
    f: ["Maria", "Rosa", "Giulia", "Teresa", "Carmela", "Lucia", "Angela", "Concetta", "Assunta"],
    l: ["Moretti", "Russo", "Esposito", "Ricci", "Bruno", "Gallo", "Conti", "Marino", "Greco", "Lombardi", "Rizzo", "Costa", "Fontana", "Ferrara", "Barone", "Santoro", "Caruso", "Mancini", "Testa", "Vitale", "Messina", "Amato", "Scalise", "Lo Bianco"] },
  irl: { m: ["Patrick", "Michael", "Sean", "Dermot", "Thomas", "Francis", "Liam", "Owen", "Brendan", "Kevin", "Hugh", "Cornelius", "Eamon", "Declan", "Seamus", "Timothy"],
    f: ["Bridget", "Mary", "Nora", "Kathleen", "Maeve", "Siobhan", "Eileen", "Margaret"],
    l: ["O'Donnell", "Murphy", "Kelly", "O'Brien", "Walsh", "Byrne", "Ryan", "Doyle", "Gallagher", "Flanagan", "Quinn", "Moran", "Keane", "Nolan", "Duffy", "Callahan", "McGuire", "Brennan", "Costello", "Dunne"] },
  pol: { m: ["Stanislaw", "Jozef", "Tadeusz", "Kazimierz", "Wladyslaw", "Jan", "Piotr", "Andrzej", "Marek", "Stefan", "Bronislaw", "Henryk", "Zbigniew", "Feliks"],
    f: ["Zofia", "Helena", "Anna", "Jadwiga", "Irena", "Halina", "Wanda"],
    l: ["Kowalski", "Nowak", "Wisniewski", "Wojcik", "Kaminski", "Lewandowski", "Zielinski", "Szymanski", "Dabrowski", "Kozlowski", "Jankowski", "Mazur", "Krawczyk", "Pawlak", "Sobczak"] },
  jew: { m: ["Abraham", "Isaac", "Samuel", "Benjamin", "Jacob", "Moses", "Louis", "Max", "Meyer", "Harry", "Hyman", "Nathan", "Sol", "Irving", "Morris", "Reuben"],
    f: ["Esther", "Ruth", "Sarah", "Rebecca", "Miriam", "Ida", "Rachel", "Fanny"],
    l: ["Abramowitz", "Goldberg", "Rosenthal", "Feldman", "Kaplan", "Levine", "Weiss", "Shapiro", "Katz", "Greenbaum", "Bernstein", "Lipsky", "Silverman", "Horowitz", "Adler"] },
  ang: { m: ["William", "Henry", "George", "Charles", "Edward", "Walter", "Arthur", "Frank", "Robert", "James", "Harold", "Clarence", "Howard", "Raymond", "Elmer", "Lloyd"],
    f: ["Edith", "Margaret", "Dorothy", "Florence", "Helen", "Alice", "Ruth", "Evelyn"],
    l: ["Turner", "Hayes", "Mitchell", "Carter", "Whitaker", "Graves", "Holloway", "Pruitt", "Sterling", "Boyd", "Parker", "Lowell", "Danforth", "Merritt", "Fenwick", "Hartley", "Coburn", "Sloane"] },
};
const NICKS = ["le Muet", "Gros Sal", "la Belette", "Deux-Doigts", "le Pasteur", "Lucky", "le Boucher", "Main-Froide", "le Comptable", "Petit Jo", "le Chapeau", "Dents d'Or", "la Pluie", "le Prof", "Mitraille", "le Docteur", "Trois-Poches", "l'Horloger", "Bébé", "le Rouquin", "le Notaire", "Œil-de-Verre", "le Chanteur", "Tête-Brûlée", "le Taiseux", "Velours", "la Fouine", "le Grand", "Cœur-de-Pierre", "Jambe-Raide"];

const ORIGINS = {
  ita: { label: "Italien", long: "fils d'immigrés siciliens", district: "little", desc: "Little Italy : les familles se tiennent, et la famille Moretti tient tout le monde. Seul un Italien peut un jour y être « affranchi »." },
  irl: { label: "Irlandais", long: "fils d'immigrés irlandais", district: "kerry", desc: "Kerry Hill : des dockers, des flics, des curés et un clan qui contrôle les trois. On se bat d'abord, on discute après." },
  pol: { label: "Polonais", long: "fils d'immigrés polonais", district: "yards", desc: "Les Abattoirs : l'odeur du sang, les usines, et une bande qui distille dans les caves. Le travail est dur, les hommes aussi." },
  jew: { label: "Juif", long: "fils d'immigrés juifs d'Europe de l'Est", district: "maxwell", desc: "Maxwell Street : le marché, les prêteurs, les bookmakers. Ici, on gagne avec la tête, et le Syndicat compte chaque dollar." },
};
const FAMILY_SIT = {
  veuve: { label: "Mère veuve", desc: "Ton père est mort à l'usine. Ta mère fait des ménages, ton petit frère compte sur toi.", money: 6, stress: 15, rel: [["mere", "Ta mère", 75], ["frere", "Ton petit frère", 60]] },
  docker: { label: "Père docker qui boit", desc: "Il rentre tard, la paie entamée. Tu as appris à encaisser les coups et à te taire.", money: 9, stress: 25, rel: [["pere", "Ton père", 25], ["mere", "Ta mère", 65]] },
  orphelin: { label: "Orphelin, élevé par ton oncle", desc: "Ton oncle tient un bar qui ne sert plus que du café… officiellement. Il t'a appris à écouter.", money: 4, stress: 18, rel: [["oncle", "Ton oncle", 70]] },
  epiciers: { label: "Parents épiciers", desc: "Ils paient la « protection » chaque semaine sans rien dire. Ils rêvent que tu deviennes avocat.", money: 22, stress: 10, rel: [["pere", "Ton père", 60], ["mere", "Ta mère", 70]] },
};
const CHILDHOOD = {
  bagarreur: { label: "Bagarreur", desc: "Toujours le premier à cogner dans la cour.", k: "muscle" },
  debrouillard: { label: "Débrouillard", desc: "Tu revendais déjà tout ce qui tombait des camions.", k: "business" },
  baratineur: { label: "Beau parleur", desc: "Tu t'es sorti de toutes les embrouilles avec ta langue.", k: "influence" },
};
const BRANCHES = {
  muscle: { label: "Muscle", desc: "Se battre, faire peur, encaisser." },
  business: { label: "Business", desc: "Compter, organiser, flairer le bon coup." },
  influence: { label: "Influence", desc: "Parler, séduire, corrompre, se faire des amis." },
};

// Traits façon Crusader Kings : chacun change tes chances et ce qui te stresse.
// stress : les actes qui te pèsent (positif) ou qui te soulagent (négatif).
const TRAITS = {
  brave: { label: "Brave", opp: "lache", desc: "Tu ne recules pas.", mods: { muscle: 2 }, stress: { lachete: 10 } },
  lache: { label: "Lâche", opp: "brave", desc: "Tu tiens à ta peau, plus qu'à ta parole.", mods: { muscle: -2, business: 1 }, stress: { risque: 8 } },
  calme: { label: "Calme", opp: "colerique", desc: "Rien ne te fait perdre ton sang-froid.", mods: { influence: 1 }, stress: { violence: 3 } },
  colerique: { label: "Colérique", opp: "calme", desc: "Ta main part avant ta tête.", mods: { muscle: 2, influence: -2 }, stress: { patience: 6, violence: -4 } },
  loyal: { label: "Loyal", opp: "fourbe", desc: "Ta parole vaut de l'or.", mods: {}, stress: { trahison: 20 } },
  fourbe: { label: "Fourbe", opp: "loyal", desc: "Une promesse n'engage que celui qui y croit.", mods: { business: 1, influence: 1 }, stress: { trahison: -5 } },
  genereux: { label: "Généreux", opp: "avare", desc: "Tu partages, et on s'en souvient.", mods: { influence: 1 }, stress: { avarice: 8 } },
  avare: { label: "Avare", opp: "genereux", desc: "Chaque dollar compte. Surtout les tiens.", mods: { business: 2, influence: -1 }, stress: { generosite: 8 } },
  ambitieux: { label: "Ambitieux", opp: "humble", desc: "Tu veux tout, et vite.", mods: { business: 1, influence: 1 }, stress: { soumission: 8 } },
  humble: { label: "Humble", opp: "ambitieux", desc: "Tu sais rester à ta place. Pour l'instant.", mods: { influence: 1 }, stress: { orgueil: 6 } },
  cruel: { label: "Cruel", opp: "compatissant", desc: "La souffrance des autres ne t'empêche pas de dormir.", mods: { muscle: 2, influence: -1 }, stress: { cruaute: -6, pitie: 6 } },
  compatissant: { label: "Compatissant", opp: "cruel", desc: "Tu vois l'homme derrière la dette.", mods: { influence: 1 }, stress: { cruaute: 14, violence: 6 } },
  ruse: { label: "Rusé", opp: "", desc: "Tu vois les pièges avant les autres.", mods: { business: 2 }, stress: {} },
  charmeur: { label: "Charmeur", opp: "", desc: "Les portes s'ouvrent quand tu souris.", mods: { influence: 3 }, stress: {} },
  costaud: { label: "Costaud", opp: "", desc: "Une carrure de docker.", mods: { muscle: 3 }, stress: {} },
  pieux: { label: "Pieux", opp: "", desc: "Tu vas à la messe, même les lendemains de sang.", mods: {}, stress: { cruaute: 10, peche: 6 } },
  joueur: { label: "Joueur", opp: "", desc: "Les dés, les cartes, les courses : tu ne sais pas t'arrêter.", mods: { business: -1 }, stress: { prudence: 4 } },
  buveur: { label: "Buveur", opp: "", desc: "Le whisky de contrebande t'aide à oublier. Pour combien de temps ?", mods: { influence: -1 }, stress: {} },
  paranoiaque: { label: "Paranoïaque", opp: "", desc: "Tout le monde te ment. Parfois, tu as raison.", mods: { business: 1, influence: -2 }, stress: {} },
  balafre: { label: "Balafré", opp: "", desc: "Une cicatrice qui raconte une histoire. Elle fait peur.", mods: { muscle: 1, influence: -1 }, stress: {} },
};
const START_TRAITS = ["brave", "lache", "calme", "colerique", "loyal", "fourbe", "genereux", "avare", "ambitieux", "humble", "cruel", "compatissant", "ruse", "charmeur", "costaud", "pieux", "joueur"];

const DISTRICTS = {
  little: { name: "Little Italy", desc: "Linge aux fenêtres, odeur de sauce et d'encens. Les gamins se taisent quand passe une Packard noire." },
  kerry: { name: "Kerry Hill", desc: "Pubs fermés, églises pleines. Les flics du coin sont les cousins des voyous du coin." },
  yards: { name: "Les Abattoirs", desc: "Des usines à perte de vue, le sang dans les caniveaux, et des alambics dans les caves." },
  maxwell: { name: "Maxwell Street", desc: "Le marché du dimanche, les prêteurs sur gages, et les paris pris derrière les étals." },
  harbor: { name: "Le Port", desc: "Les cargos du lac, le whisky canadien caché sous le grain, et le syndicat des dockers." },
  levee: { name: "Le Levee", desc: "Clubs de jazz, tripots et lumières rouges. Ici, tout s'achète, surtout le silence." },
  loop: { name: "Downtown", desc: "Les banques, la mairie, le commissariat central. Les vrais voleurs portent des costumes." },
  gold: { name: "Gold Coast", desc: "Les villas du bord du lac. Les meilleurs clients des speakeasies, et les plus discrets." },
};
const CITY = "Lakeport";

const FACTIONS = {
  ita: { home: "little", name: l => `la famille ${l}`, short: l => `les ${l}`, ranks: ["Gamin des rues", "Associé", "Affranchi", "Capo"], color: "#7a1f1f" },
  irl: { home: "kerry", name: l => `le clan ${l}`, short: l => `les ${l}`, ranks: ["Gamin des rues", "Associé", "Homme du clan", "Lieutenant"], color: "#2f5d3a" },
  pol: { home: "yards", name: l => `la bande ${l}`, short: l => `la bande ${l}`, ranks: ["Gamin des rues", "Associé", "Soldat", "Chef d'équipe"], color: "#5a4a7a" },
  jew: { home: "maxwell", name: l => `le Syndicat ${l}`, short: l => `le Syndicat`, ranks: ["Gamin des rues", "Associé", "Membre", "Lieutenant"], color: "#8a5a1a" },
};
const RANK_LABEL = ["Gamin des rues", "Associé", "Soldat", "Capo"];

/* ---------- Missions ----------
   rank : rangs où elle apparaît. diff : difficulté de base (0-20). Les approches utilisent une branche.
   target : le genre de personnage visé. act : actes qui peuvent te stresser selon tes traits.
   Textes : great (réussite éclatante), ok, fail, bad (catastrophe). {t} = cible, {q} = quartier, {c} = ton capo. */
const MISSIONS = [
  // Rang 0 : la rue
  { id: "guet", rank: [0, 0], title: "Faire le guet", desc: "Surveiller la rue devant un tripot de {q} pendant une partie de cartes. Siffler si les flics arrivent.", diff: 3, pay: [3, 6], rep: 2, heat: 1,
    app: [{ k: "business", label: "Repérer les allées et venues", act: [] }, { k: "influence", label: "Faire causer les gamins du coin", act: [] }],
    text: { great: ["J'ai vu la voiture banalisée deux rues avant tout le monde. Un sifflement, et les cartes ont disparu dans les poches. Le patron du tripot m'a glissé un billet en plus.", "Rien n'a échappé à mes yeux de toute la nuit. Le gérant a demandé mon nom."],
      ok: ["Longue nuit, rien à signaler. Quelques pièces et des pieds gelés."],
      fail: ["Je me suis assoupi contre un mur. Personne n'est venu, heureusement, mais le gérant m'a vu et a craché par terre."],
      bad: ["La descente est arrivée par la ruelle de derrière. Je n'ai rien vu venir. Les flics m'ont attrapé par le col en même temps que les joueurs."] } },
  { id: "colis", rank: [0, 1], title: "Livrer un paquet", desc: "Porter un paquet ficelé de l'autre côté de {q}, sans l'ouvrir et sans poser de questions.", diff: 4, pay: [4, 8], rep: 2, heat: 2,
    app: [{ k: "business", label: "Prendre les ruelles", act: [] }, { k: "muscle", label: "Y aller droit, l'air méchant", act: ["risque"] }],
    text: { great: ["Le paquet était lourd et tintait comme des bouteilles. Je l'ai livré en avance, sans un regard derrière moi. L'homme qui l'a reçu a hoché la tête : c'est tout ce qu'il fallait."],
      ok: ["Livré. Je n'ai jamais su ce qu'il y avait dedans, et c'est mieux comme ça."],
      fail: ["Un agent m'a suivi sur trois rues. J'ai dû faire un détour énorme et je suis arrivé en retard. On ne m'a pas remercié."],
      bad: ["Le paquet s'est ouvert quand un gamin m'a bousculé. Des billets partout sur le trottoir. Un agent a tout vu."] } },
  { id: "affiches", rank: [0, 0], title: "Ramasser les paris", desc: "Faire la tournée des coiffeurs et des cireurs de {q} pour récupérer les paris du bookmaker {t}.", diff: 4, pay: [4, 7], rep: 2, heat: 1, target: "bookmaker",
    app: [{ k: "business", label: "Tenir les comptes au centime près", act: [] }, { k: "influence", label: "Mettre les clients en confiance", act: [] }],
    text: { great: ["Pas un centime d'écart, et deux nouveaux clients en prime. {t} a compté deux fois, puis m'a regardé autrement."],
      ok: ["Tournée faite, enveloppe remise. {t} a grogné un merci."],
      fail: ["Il manquait trois dollars à l'arrivée. Je ne sais pas où ils sont passés. {t} non plus, et il me soupçonne."],
      bad: ["Deux types m'ont coincé sous un porche et m'ont pris l'enveloppe. {t} dit que c'est ma dette, maintenant."] } },
  { id: "caisses", rank: [0, 0], title: "Chaparder des caisses", desc: "Un camion de livraison stationne sans surveillance sur le marché de {q}. Les caisses du fond se revendent bien.", diff: 5, pay: [6, 12], rep: 3, heat: 3,
    app: [{ k: "business", label: "Attendre le bon moment", act: ["patience"] }, { k: "muscle", label: "Faire vite et courir", act: ["risque"] }],
    text: { great: ["Trois caisses de savon de Marseille, revendues dans l'heure à un épicier qui ne pose pas de questions. Les gamins du quartier parlent de moi."],
      ok: ["Une caisse de conserves. Pas grand-chose, mais c'est toujours ça."],
      fail: ["Le chauffeur est revenu plus tôt. J'ai lâché la caisse et j'ai couru."],
      bad: ["Le chauffeur m'a rattrapé et m'a cogné jusqu'à ce qu'un agent arrive. Je ne sais pas lequel des deux a été le pire."] } },
  { id: "message", rank: [0, 1], title: "Porter un message", desc: "Un homme de {f} veut qu'on dise quelque chose, de vive voix, à {t}. Rien d'écrit.", diff: 5, pay: [5, 9], rep: 3, heat: 1, target: "civil",
    app: [{ k: "influence", label: "Le dire avec les bons mots", act: [] }, { k: "muscle", label: "Le dire en le regardant dans les yeux", act: ["violence"] }],
    text: { great: ["J'ai répété le message mot pour mot. {t} a pâli, puis il a dit « compris ». Le soir même, on savait dans le quartier que le message était bien passé."],
      ok: ["Message transmis. {t} n'a rien dit, mais il a compris."],
      fail: ["{t} m'a ri au nez et m'a mis dehors. Ceux qui m'envoyaient ne vont pas aimer."],
      bad: ["{t} m'a cassé le nez avant que j'aie fini ma phrase. Il a des amis plus costauds que je pensais."] } },
  // Rang 1 : associé
  { id: "livraison", rank: [1, 2], title: "Livrer du whisky", desc: "Une cargaison de bouteilles à livrer dans trois speakeasies de {q}, avec le camion de {c}.", diff: 7, pay: [25, 45], rep: 3, heat: 4,
    app: [{ k: "business", label: "Changer d'itinéraire à chaque arrêt", act: [] }, { k: "influence", label: "Saluer les flics du quartier au passage", act: [] }, { k: "muscle", label: "Rouler vite, ne s'arrêter pour personne", act: ["risque"] }],
    text: { great: ["Trois arrêts, trois portes qui s'ouvrent au signal. Le dernier gérant m'a offert un verre du meilleur canadien. {c} a dit à tout le monde que j'avais le sens de la route."],
      ok: ["Livraison faite. Un barman a râlé sur la qualité, je lui ai dit de voir avec {c}."],
      fail: ["Un barrage de police sur l'avenue. J'ai fait demi-tour avec la moitié de la cargaison. {c} a perdu de l'argent ce soir."],
      bad: ["Les agents de la Prohibition attendaient au deuxième arrêt. Le camion est saisi, et moi avec."] },
    news: { great: null, bad: "Saisie de whisky de contrebande à {q} : un jeune livreur arrêté" } },
  { id: "dette", rank: [1, 2], title: "Recouvrer une dette", desc: "{t} doit de l'argent à {c} depuis trois semaines. Il faut récupérer la somme, d'une façon ou d'une autre.", diff: 8, pay: [30, 50], rep: 4, heat: 3, target: "civil",
    app: [{ k: "muscle", label: "Le secouer devant ses clients", act: ["violence", "cruaute"] }, { k: "influence", label: "Lui parler de sa famille, calmement", act: ["cruaute"] }, { k: "business", label: "Lui proposer un échéancier, avec intérêts", act: [] }],
    text: { great: ["{t} avait l'argent caché dans le tiroir-caisse. Il me l'a tendu en tremblant, avec les intérêts. Il ne fera plus attendre personne."],
      ok: ["J'ai récupéré la moitié et la promesse du reste. {c} s'en contentera, pour cette fois."],
      fail: ["{t} n'avait vraiment rien. Je suis reparti les mains vides, et {c} m'a regardé comme si c'était ma faute."],
      bad: ["{t} avait un revolver sous le comptoir. La balle m'a frôlé l'épaule. Les voisins ont appelé la police."] },
    news: { bad: "Coups de feu dans une boutique de {q} : le commerçant affirme avoir été « menacé par un jeune homme »" } },
  { id: "protection", rank: [1, 2], title: "Protéger un speakeasy", desc: "Une bande rivale tourne autour d'un speakeasy de {q}. {c} veut quelqu'un sur place toute la nuit.", diff: 8, pay: [20, 35], rep: 4, heat: 2,
    app: [{ k: "muscle", label: "Se montrer à la porte", act: ["violence"] }, { k: "influence", label: "Se faire des amis parmi les clients", act: [] }],
    text: { great: ["Ils sont venus vers deux heures. Je les ai attendus sur le trottoir, une batte derrière le dos. Ils sont repartis sans entrer. Le gérant veut que je revienne."],
      ok: ["Nuit tranquille, jazz et fumée. Personne n'est venu."],
      fail: ["Ils ont cassé la vitrine pendant que j'étais aux toilettes. Rien de grave, mais le message est passé."],
      bad: ["Quatre types, des matraques. Je me suis réveillé à l'hôpital. Le speakeasy a brûlé."] },
    news: { bad: "Incendie criminel dans un établissement « fermé » de {q}" } },
  { id: "camion", rank: [1, 2], title: "Voler un camion rival", desc: "Un camion de {rf} doit passer cette nuit par {q}, chargé d'alcool. {c} le veut.", diff: 10, pay: [45, 80], rep: 6, heat: 6, rival: true,
    app: [{ k: "muscle", label: "Le braquer au feu rouge", act: ["violence", "risque"] }, { k: "business", label: "Soudoyer le chauffeur avant le départ", act: ["trahison"] }, { k: "influence", label: "Se faire passer pour des agents fédéraux", act: ["mensonge"] }],
    text: { great: ["Le chauffeur a levé les mains avant même qu'on parle. Quatre cents bouteilles de rhum. {c} m'a pris dans ses bras devant tout le monde."],
      ok: ["On a eu le camion, mais le chauffeur nous a vus. {rf} saura qui c'était."],
      fail: ["Le camion a changé de route au dernier moment. Quelqu'un a parlé."],
      bad: ["Ils nous attendaient. Des coups de feu dans la nuit, et un de nos gars n'est pas rentré. Moi, je suis rentré avec du plomb dans la jambe."] },
    news: { great: "Un camion de « jus de raisin » disparaît en pleine nuit à {q}", bad: "Fusillade nocturne à {q} : un mort, la police évoque une « guerre de l'alcool »" } },
  { id: "racket", rank: [1, 2], title: "Convaincre un commerçant", desc: "{t} a ouvert une boutique à {q} et ne paie pas encore la protection. Il faut lui expliquer.", diff: 7, pay: [20, 35], rep: 4, heat: 3, target: "civil",
    app: [{ k: "muscle", label: "Casser une vitrine, en exemple", act: ["violence", "cruaute"] }, { k: "influence", label: "Lui faire comprendre qu'on le protège vraiment", act: [] }],
    text: { great: ["{t} a payé sans discuter et m'a même offert un café. Dans le quartier, on dit que je sais parler aux gens."],
      ok: ["Il a payé, mais il m'a regardé avec une haine que je n'oublierai pas."],
      fail: ["Il a dit non. Il a un cousin dans la police, paraît-il."],
      bad: ["Le cousin dans la police existait vraiment. Ils m'attendaient à la sortie."] } },
  { id: "alambic", rank: [1, 2], title: "Déplacer un alambic", desc: "L'alambic d'une cave de {q} doit changer d'adresse avant une descente annoncée.", diff: 8, pay: [25, 40], rep: 4, heat: 3,
    app: [{ k: "business", label: "Le démonter pièce par pièce", act: ["patience"] }, { k: "muscle", label: "Le porter à quatre, en pleine nuit", act: ["risque"] }],
    text: { great: ["Démonté, déplacé, remonté avant l'aube. Les flics ont trouvé une cave vide et une odeur de levure. On en rit encore."],
      ok: ["Fait, mais on a abîmé le serpentin. Il faudra une semaine pour relancer la production."],
      fail: ["Trop lourd, trop lent. On a dû l'abandonner dans une cour."],
      bad: ["La cuve s'est renversée dans l'escalier. L'alcool a pris feu. J'ai encore les mains brûlées."] } },
  // Rang 2 : soldat
  { id: "convoi", rank: [2, 3], title: "Escorter un convoi canadien", desc: "Trois camions de whisky canadien arrivent par la route du lac. {c} veut quelqu'un de sûr en tête.", diff: 12, pay: [80, 130], rep: 6, heat: 5,
    app: [{ k: "business", label: "Changer de route au dernier moment", act: [] }, { k: "muscle", label: "Rouler armé, prêt à tout", act: ["violence", "risque"] }, { k: "influence", label: "Payer les shérifs du comté à l'avance", act: [] }],
    text: { great: ["Trois camions, zéro perte. Au dépôt, {c} a ouvert une bouteille pour moi. Le boss a demandé qui menait le convoi."],
      ok: ["Arrivés, avec un camion en retard et un pneu crevé. Pas de casse."],
      fail: ["Un camion a été arrêté par les fédéraux. Les deux autres sont passés."],
      bad: ["Embuscade sur la route du lac. Des tirs dans la nuit, des bouteilles partout. Je suis vivant, c'est déjà ça."] },
    news: { great: "Le trafic d'alcool canadien « plus florissant que jamais », selon un agent fédéral", bad: "Fusillade sur la route du lac : deux camions retrouvés criblés de balles" } },
  { id: "temoin", rank: [2, 3], title: "Faire taire un témoin", desc: "{t} a vu quelque chose qu'il n'aurait pas dû voir, et il doit témoigner. {c} veut qu'il change d'avis.", diff: 12, pay: [60, 100], rep: 7, heat: 6, target: "civil",
    app: [{ k: "influence", label: "Lui offrir de l'argent pour partir", act: [] }, { k: "muscle", label: "Lui faire peur, vraiment peur", act: ["violence", "cruaute"] }, { k: "business", label: "Trouver ce qu'il cache, et s'en servir", act: ["cruaute"] }],
    text: { great: ["{t} a pris le train pour Saint-Louis le lendemain. Le procès s'est effondré faute de témoin."],
      ok: ["Il a dit au juge qu'il ne se souvenait plus très bien. Ça suffira."],
      fail: ["Il a refusé, et il a demandé la protection de la police."],
      bad: ["Il a tout raconté au procureur, y compris mon visage."] },
    news: { great: "Coup de théâtre : le témoin principal introuvable, l'affaire classée", bad: "Un témoin accuse : « Ils sont venus chez moi la nuit »" } },
  { id: "entrepot", rank: [2, 3], title: "Frapper un entrepôt rival", desc: "{rf} stocke son alcool dans un entrepôt de {q}. {c} veut qu'il n'en reste rien.", diff: 13, pay: [70, 120], rep: 8, heat: 7, rival: true,
    app: [{ k: "muscle", label: "Y entrer en force", act: ["violence", "risque"] }, { k: "business", label: "Y mettre le feu sans être vu", act: [] }, { k: "influence", label: "Acheter le gardien de nuit", act: ["trahison"] }],
    text: { great: ["Les flammes se voyaient depuis le pont. Pas un blessé, pas un témoin. {rf} vient de perdre un mois de stock."],
      ok: ["Le feu a pris, mais ils ont sauvé une partie des caisses."],
      fail: ["Le gardien a donné l'alerte. On a dû fuir sans rien faire."],
      bad: ["Ils avaient renforcé la garde. On s'est fait tirer dessus comme des lapins."] },
    news: { great: "Un entrepôt part en fumée à {q} : la police privilégie la piste criminelle", bad: "Fusillade dans un entrepôt de {q} : la guerre des gangs continue" } },
  { id: "agent", rank: [2, 3], title: "Acheter un agent", desc: "L'agent {t} patrouille sur les routes de livraison. {c} veut qu'il devienne aveugle.", diff: 11, pay: [40, 70], rep: 5, heat: -4, target: "cop",
    app: [{ k: "influence", label: "Lui parler comme à un ami", act: [] }, { k: "business", label: "Lui proposer une enveloppe chaque mois", act: [] }],
    text: { great: ["{t} a pris l'enveloppe en regardant ailleurs. Désormais, il regarde toujours ailleurs."],
      ok: ["Il a accepté, mais il en veut plus. Il en voudra toujours plus."],
      fail: ["Il a refusé poliment. Un honnête homme, dans cette ville ? Inquiétant."],
      bad: ["Il a fait semblant d'accepter, et il a tout rapporté à son capitaine."] } },
  // Rang 3 : capo
  { id: "ouverture", rank: [3, 3], title: "Ouvrir un nouveau speakeasy", desc: "Une ancienne boutique de {q} ferait un bar parfait. Il faut l'aménager, trouver un orchestre et les bonnes protections.", diff: 13, pay: [60, 100], rep: 6, heat: 4, capoIncome: 25,
    app: [{ k: "business", label: "Monter l'affaire sérieusement", act: [] }, { k: "influence", label: "Faire venir les gens chics du Gold Coast", act: [] }],
    text: { great: ["La première soirée a refusé du monde. Un orchestre de La Nouvelle-Orléans, du gin glacé, et un échevin au bar. Mon affaire rapporte plus chaque semaine."],
      ok: ["Ouvert. Encore un peu vide, mais ça viendra."],
      fail: ["Les travaux ont coûté le double. On ouvrira plus tard."],
      bad: ["Descente le soir de l'ouverture. Tout est sous scellés."] } },
  { id: "recrute", rank: [3, 3], title: "Recruter un gars", desc: "Ton équipe a besoin de sang neuf. Il faut trouver quelqu'un de sûr dans {q}.", diff: 10, pay: [0, 0], rep: 3, heat: 0, recruit: true,
    app: [{ k: "influence", label: "Le choisir parmi les gamins qui te regardent", act: [] }, { k: "muscle", label: "Prendre le plus dur du quartier", act: [] }],
    text: { great: ["Un gamin qui me ressemble à son âge. Il m'a regardé comme je regardais mon premier capo."],
      ok: ["Un gars correct. On verra ce qu'il vaut."],
      fail: ["Personne de sûr cette semaine."],
      bad: ["Celui que j'avais choisi parlait à la police. On l'a appris à temps."] } },
];

/* ---------- Événements ----------
   when(S, h) : condition. who : rôles nécessaires ("capo", "boss", "mother", "family", "friend", "civil", "rival", "cop", "journalist").
   Chaque choix : act (stress selon traits), req (trait ou branche minimum), fx (effets), res (texte de résultat). */
const EVENTS = [
  { id: "gamins", when: (S, h) => h.rank() === 0, w: 1, title: "La bande de la rue", text: "Une bande de gamins de ton âge traîne devant le cinéma de {q}. Leur chef, un grand roux, te provoque : « T'es qui, toi ? »",
    choices: [
      { label: "Le cogner le premier", act: ["violence"], fx: { rep: 4, health: -6, xp: { muscle: 4 } }, res: "Un nez en sang chacun. Depuis, la bande te salue." },
      { label: "Rire et lui proposer un coup à faire ensemble", fx: { rep: 2, xp: { influence: 4 } }, res: "Il a ri aussi. Tu as gagné des oreilles dans la rue." },
      { label: "Passer ton chemin", act: ["lachete"], fx: { rep: -2, stress: -2 }, res: "Ils ont sifflé dans ton dos. Ça passera." }] },
  { id: "mere_soucis", who: ["family"], when: () => true, w: .7, title: "À la maison", text: "{family} a trouvé des billets cachés sous ton matelas. Un long regard, sans un mot, les mains qui tremblent.",
    choices: [
      { label: "Mentir : un travail de livreur", act: ["mensonge"], fx: { op: { who: "family", d: -3 } }, res: "{family} fait semblant de te croire. Vous savez tous les deux." },
      { label: "Lui donner la moitié", act: ["generosite"], fx: { money: -0.5, op: { who: "family", d: 10 }, stress: -6 }, res: "L'argent est pris en silence, les yeux humides. Ce mois-ci, il y aura de la viande." },
      { label: "Lui dire que ça ne la regarde pas", act: ["cruaute"], fx: { op: { who: "family", d: -12 } }, res: "La porte a claqué. Le silence a duré trois jours." }] },
  { id: "flic_rue", who: ["cop"], when: (S) => S.me.heat >= 10, w: 1, title: "Un flic te connaît", text: "L'agent {cop} t'attrape par le bras à la sortie d'un bar. « Je t'ai à l'œil, petit. Ton nom revient trop souvent. »",
    choices: [
      { label: "Baisser les yeux et t'excuser", act: ["soumission"], fx: { heat: -5 }, res: "Il te lâche. Pour cette fois." },
      { label: "Lui glisser un billet de cinq", req: { money: 5 }, fx: { money: -5, heat: -8, op: { who: "cop", d: 8 } }, res: "Le billet disparaît. « On ne s'est pas vus. »" },
      { label: "Lui répondre que la rue est à tout le monde", act: ["orgueil"], fx: { heat: 6, rep: 3, op: { who: "cop", d: -15 } }, res: "Il sourit d'un air mauvais. Tu viens de te faire un ennemi en uniforme." }] },
  { id: "capo_repere", who: ["capo"], when: (S, h) => h.rank() === 0 && S.me.rep >= 8, w: 2, title: "On t'a remarqué", text: "Un homme en costume rayé t'attend au coin de ta rue. C'est {capo}, de {cf}. « On m'a parlé de toi. Il paraît que tu es fiable. »",
    choices: [
      { label: "« Je suis fiable. Qu'est-ce que vous voulez ? »", fx: { op: { who: "capo", d: 10 }, rep: 2 }, res: "Il te tend une carte de visite. « Passe me voir quand tu veux du vrai travail. »" },
      { label: "Rester méfiant", act: ["prudence"], fx: { op: { who: "capo", d: 3 } }, res: "Il hausse les épaules. « Tu as raison de te méfier. Mais pas de moi. »" }] },
  { id: "pari", when: (S, h) => S.me.money >= 10, w: .8, title: "Un tuyau sur les courses", text: "Un palefrenier jure qu'un cheval nommé « Dernier Verre » va gagner samedi à 8 contre 1. Il ne demande qu'une part.",
    choices: [
      { label: "Parier gros", act: ["risque"], fx: { gamble: [.22, 8, .5] }, res: "" },
      { label: "Parier un peu, pour voir", fx: { gamble: [.25, 8, .15] }, res: "" },
      { label: "Laisser tomber", act: ["prudence"], fx: {}, res: "Tu ne sauras jamais si le cheval a gagné. C'est peut-être mieux." }] },
  { id: "boxe", when: (S, h) => h.skill("muscle") >= 6, w: .7, title: "Un combat clandestin", text: "Dans une cave des Abattoirs, on organise des combats à mains nues. Un organisateur te propose de monter sur le ring contre « le Polonais ». Vingt dollars pour le vainqueur.",
    choices: [
      { label: "Monter sur le ring", act: ["violence", "risque"], fx: { fight: 20 }, res: "" },
      { label: "Parier sur le Polonais", fx: { gamble: [.6, 1.5, .25] }, res: "" },
      { label: "Refuser", fx: {}, res: "Le Polonais a gagné en deux rounds contre un autre. Tu as peut-être sauvé tes dents." }] },
  { id: "fille_bar", when: (S, h) => h.age() >= 19, w: .6, title: "Une chanteuse", text: "La chanteuse du club de jazz du Levee t'a souri deux soirs de suite. Ce soir, elle t'attend à la sortie des artistes. Elle a l'air de savoir beaucoup de choses sur beaucoup de gens.",
    choices: [
      { label: "L'inviter à dîner", req: { money: 8 }, fx: { money: -8, stress: -12, flag: "chanteuse", xp: { influence: 4 } }, res: "Un dîner, puis un autre. Elle connaît les secrets de la moitié des clients du club." },
      { label: "La faire parler de ses clients", act: ["mensonge"], fx: { xp: { business: 5 } }, res: "Elle a parlé. Puis elle a compris pourquoi tu étais là, et elle ne t'a plus souri." },
      { label: "Rentrer chez toi", fx: {}, res: "Tu ne sauras pas ce que tu as manqué." }] },
  { id: "pretre", when: () => true, w: .5, title: "Le curé de la paroisse", text: "Le père Callahan t'arrête sur le parvis. « Je baptise les enfants de ce quartier, et j'enterre ceux qui choisissent ta voie. Lequel des deux seras-tu ? »",
    choices: [
      { label: "Faire un don à la paroisse", req: { money: 10 }, act: ["generosite"], fx: { money: -10, stress: -10, rep: 1 }, res: "Il prend l'argent. « Dieu pardonne. Les vivants, moins. »" },
      { label: "Lui répondre que Dieu ne paie pas le loyer", act: ["peche"], fx: { stress: 2 }, res: "Il fait le signe de croix et s'éloigne." },
      { label: "Te confesser", fx: { stress: -14 }, res: "Tu n'as pas tout dit. Mais tu te sens plus léger." }] },
  { id: "frere", who: ["sibling"], when: (S, h) => h.rank() >= 1, w: .8, title: "Ton petit frère", text: "{sibling} veut travailler avec toi. Il a quatorze ans et des yeux qui brillent quand il voit tes chaussures neuves.",
    choices: [
      { label: "Le prendre comme guetteur", act: ["risque"], fx: { op: { who: "sibling", d: 10 }, rep: 2, flag: "frere_dedans" }, res: "Il est fier comme un paon. Tu dors moins bien." },
      { label: "Refuser et le menacer s'il recommence", act: ["violence"], fx: { op: { who: "sibling", d: -10 }, stress: -4 }, res: "Il pleure de rage. Un jour, il comprendra." },
      { label: "Lui payer l'école", req: { money: 30 }, act: ["generosite"], fx: { money: -30, op: { who: "sibling", d: 15 }, stress: -10 }, res: "Il ira à l'école. Au moins un de vous deux." }] },
  { id: "rival_insulte", who: ["rival"], when: (S, h) => h.rank() >= 1, w: 1, title: "Une insulte en public", text: "Dans un bar de {q}, {rival} de {rf} lance assez fort pour que tout le monde entende : « Tiens, le chien de {cf} sort sans sa laisse. »",
    choices: [
      { label: "Lui casser une bouteille sur la tête", act: ["violence"], fx: { rep: 6, heat: 4, op: { who: "rival", d: -25 }, xp: { muscle: 4 } }, res: "Du verre partout, du sang sur le comptoir. On parlera de toi demain matin." },
      { label: "Répondre par une phrase qui fait rire tout le bar", fx: { rep: 4, op: { who: "rival", d: -10 }, xp: { influence: 4 } }, res: "Le bar éclate de rire. {rival} sort en rougissant. Il ne l'oubliera pas." },
      { label: "Ignorer et finir ton verre", act: ["lachete", "patience"], fx: { rep: -3 }, res: "Le silence te brûle la gorge plus que le whisky." }] },
  { id: "capo_cadeau", who: ["capo"], when: (S, h) => h.rank() >= 1 && h.op("capo") >= 30, w: .7, title: "Un service de ton capo", text: "{capo} t'invite à dîner chez lui. Sa femme a cuisiné, ses enfants te regardent. À la fin, il te demande : « Tu es de la famille, maintenant ? »",
    choices: [
      { label: "« Je le suis. »", act: ["loyaute"], fx: { op: { who: "capo", d: 12 } }, res: "Il te serre la main longtemps. Tu viens de faire une promesse." },
      { label: "« Je travaille pour vous. C'est déjà beaucoup. »", act: ["orgueil"], fx: { op: { who: "capo", d: -4 }, stress: -3 }, res: "Il sourit. Mais pas des yeux." }] },
  { id: "blessure_ami", who: ["friend"], when: (S, h) => h.rank() >= 1, w: .6, title: "Un ami blessé", text: "{friend} frappe à ta porte en pleine nuit, une main sur le ventre. Il a pris un coup de couteau dans une histoire qui ne te regarde pas.",
    choices: [
      { label: "Le soigner chez toi et te taire", act: ["risque"], fx: { op: { who: "friend", d: 18 }, heat: 3, stress: 4 }, res: "Il survit. Il te doit la vie, et il le sait." },
      { label: "Payer un médecin qui ne pose pas de questions", req: { money: 20 }, fx: { money: -20, op: { who: "friend", d: 14 } }, res: "Le docteur Adler recoud en silence. Un contact utile." },
      { label: "Lui fermer la porte", act: ["trahison", "cruaute"], fx: { op: { who: "friend", d: -40 } }, res: "Tu entends ses pas s'éloigner dans l'escalier. Tu ne dors pas de la nuit." }] },
  { id: "journaliste", who: ["journalist"], when: (S, h) => S.me.rep >= 25, w: .7, title: "Une journaliste", text: "{journalist} du *Lakeport Herald* t'attend devant ton immeuble. « Votre nom revient souvent. Je préfère l'entendre de votre bouche. »",
    choices: [
      { label: "Lui donner une info sur un rival", act: ["trahison"], fx: { op: { who: "journalist", d: 12 }, rivalHit: true }, res: "Le lendemain, la une parle de {rf}. Pas de toi." },
      { label: "Lui faire peur", act: ["violence"], fx: { op: { who: "journalist", d: -20 }, heat: 4 }, res: "Elle a noté ton nom. En gras." },
      { label: "Lui offrir un verre et ne rien dire", fx: { op: { who: "journalist", d: 5 }, xp: { influence: 3 } }, res: "Vous avez parlé de jazz pendant une heure. Elle reviendra." }] },
  { id: "fatigue", when: (S) => S.me.stress >= 60, w: 1.5, title: "Les nuits sans sommeil", text: "Tu ne dors plus. Chaque voiture qui ralentit sous ta fenêtre te fait sursauter.",
    choices: [
      { label: "Boire pour dormir", fx: { stress: -18, health: -3, addiction: true }, res: "Le whisky de contrebande t'assomme. C'est mieux que rien." },
      { label: "Partir deux jours au bord du lac", req: { money: 15 }, fx: { money: -15, stress: -22 }, res: "L'eau grise, le vent, personne. Tu rentres un peu moins lourd." },
      { label: "Encaisser", fx: { stress: 4, xp: { muscle: 2 } }, res: "Tu serres les dents. Ça tiendra encore un peu." }] },
  { id: "flic_corrompu", who: ["cop"], when: (S, h) => h.rank() >= 1 && h.skill("influence") >= 7, w: .6, title: "Un flic qui a des dettes", text: "L'agent {cop} a perdu gros aux cartes. Tout le Levee le sait. Toi, tu sais à qui il doit.",
    choices: [
      { label: "Racheter sa dette", req: { money: 40 }, fx: { money: -40, op: { who: "cop", d: 30 }, heat: -6, flag: "flic_achete" }, res: "Il te doit tout, maintenant. Un flic dans la poche, ça vaut de l'or." },
      { label: "Le dire à {capo}", who2: "capo", fx: { op: { who: "capo", d: 8 } }, res: "{capo} hoche la tête. « Bien joué. On s'en occupe. »" },
      { label: "Ne rien faire", fx: {}, res: "Quelqu'un d'autre le fera." }] },
  { id: "descente_chez_toi", when: (S) => S.me.heat >= 40, w: 1.2, title: "Descente chez toi", text: "Six heures du matin. On frappe à la porte : la police, avec un mandat. Ta mère est en chemise de nuit dans le couloir.",
    choices: [
      { label: "Les laisser fouiller, tu as tout caché", req: { skill: ["business", 7] }, fx: { heat: -8 }, res: "Ils repartent bredouilles. Le sergent te jure qu'il reviendra." },
      { label: "Leur proposer « un arrangement »", req: { money: 30 }, fx: { money: -30, heat: -12 }, res: "Le sergent compte les billets dans l'escalier." },
      { label: "Sauter par la fenêtre", act: ["risque"], fx: { heat: 6, flee: true }, res: "" }] },
  { id: "recrue_rivale", who: ["rival"], when: (S, h) => h.rank() >= 1 && h.rank() <= 2, w: .5, title: "Une offre de l'autre camp", text: "{rival} te glisse un mot discret : {rf} paie mieux, et on y monte plus vite. « Réfléchis. Personne n'a besoin de savoir. »",
    choices: [
      { label: "Le dire immédiatement à {capo}", act: ["loyaute"], fx: { op: { who: "capo", d: 10 }, op2: { who: "rival", d: -15 } }, res: "{capo} te tape dans le dos. « On n'oublie pas ce genre de chose. »" },
      { label: "Garder la porte ouverte", act: ["trahison"], fx: { flag: "porte_ouverte", stress: 3 }, res: "Tu n'as rien promis. Mais tu n'as rien dit non plus." },
      { label: "Lui cracher aux pieds", fx: { op: { who: "rival", d: -20 }, rep: 2 }, res: "Il essuie sa chaussure en souriant. « Dommage. »" }] },
  { id: "boss_parle", who: ["boss"], when: (S, h) => h.rank() >= 2, w: .6, title: "Le boss te parle", text: "Pour la première fois, {boss} t'adresse la parole directement, au mariage d'une nièce. « On me dit du bien de toi. Qu'est-ce que tu veux, dans la vie ? »",
    choices: [
      { label: "« Servir la famille. »", fx: { op: { who: "boss", d: 8 } }, res: "Il hoche la tête. Bonne réponse." },
      { label: "« Votre place, un jour. »", req: { trait: "ambitieux" }, act: ["orgueil"], fx: { op: { who: "boss", d: -5 }, rep: 5 }, res: "Silence autour de la table. Puis il éclate de rire. « J'aime ça. Mais pas trop vite. »" },
      { label: "« Être riche et vivant. »", fx: { op: { who: "boss", d: 3 }, xp: { business: 3 } }, res: "« Les deux à la fois, c'est le plus dur », dit-il." }] },
  { id: "tribut_rate", who: ["capo"], when: (S, h) => h.rank() >= 1 && S.me.money < 15, w: .8, title: "La part du capo", text: "{capo} te rappelle qu'il attend sa part sur tes petites affaires. « Tout ce qui se gagne dans ma rue passe par moi. »",
    choices: [
      { label: "Payer ce que tu as", fx: { money: -0.6, op: { who: "capo", d: 5 } }, res: "Il compte devant toi. « C'est maigre, mais c'est honnête. »" },
      { label: "Promettre pour la semaine prochaine", act: ["mensonge"], fx: { op: { who: "capo", d: -6 } }, res: "« La semaine prochaine. Pas d'excuse. »" }] },
  { id: "flic_federal", when: (S, h) => h.rank() >= 2 && S.me.heat >= 25, w: .6, title: "Les fédéraux", text: "Un agent du Bureau de la Prohibition, un certain Sloane, a pris une chambre à l'hôtel en face de chez toi. Il ne se cache même pas.",
    choices: [
      { label: "Te faire oublier quelques semaines", act: ["prudence"], fx: { heat: -15, rep: -3, money: -0.2 }, res: "Tu vis comme un employé de bureau. C'est d'un ennui mortel." },
      { label: "Continuer comme si de rien n'était", act: ["risque"], fx: { heat: 5, rep: 3 }, res: "Il note tout dans un petit carnet noir." }] },
  { id: "malade", who: ["family"], when: (S, h) => h.rank() >= 1, w: .5, title: "Une mauvaise toux", text: "{family} tousse depuis des semaines. Le médecin du dispensaire parle de sanatorium, et le sanatorium coûte cher.",
    choices: [
      { label: "Payer le sanatorium", req: { money: 60 }, act: ["generosite"], fx: { money: -60, op: { who: "family", d: 20 }, stress: -8 }, res: "Trois mois à la campagne. {family} reviendra en meilleure santé." },
      { label: "Faire un coup pour trouver l'argent", act: ["risque"], fx: { xp: { muscle: 2, business: 2 }, heat: 5, money: 40, stress: 6 }, res: "Une bijouterie, la nuit. Tu ne racontes jamais d'où vient l'argent." },
      { label: "Ne rien faire", act: ["avarice"], fx: { op: { who: "family", d: -15 }, stress: 10 }, res: "La toux ne s'arrête pas. Tu n'oses plus rentrer." }] },
  { id: "hommage", when: (S, h) => h.flag("ami_mort"), w: 2, once: true, title: "Un enterrement", text: "On enterre {dead} ce matin. Les couronnes de fleurs sont plus grosses que le cercueil, comme toujours quand c'est la pègre qui paie.",
    choices: [
      { label: "Jurer de le venger", act: ["violence"], fx: { stress: -6, rep: 3, flag: "vengeance" }, res: "Tu as fait une promesse devant la tombe. Les promesses de ce genre coûtent cher." },
      { label: "Aider sa veuve", req: { money: 25 }, act: ["generosite"], fx: { money: -25, rep: 4, stress: -10 }, res: "Elle t'embrasse sur les deux joues. Le quartier l'a vu." },
      { label: "Rester au fond, et partir avant la fin", fx: { stress: 6 }, res: "Tu n'aimes pas les enterrements. Surtout ceux qui pourraient être le tien." }] },
  { id: "jazz", when: (S, h) => h.skill("influence") >= 6, w: .6, title: "Une soirée au Levee", text: "Ce soir, un trompettiste de La Nouvelle-Orléans joue au club. Tout le monde y sera : des flics en civil, des échevins, des gangsters et leurs femmes.",
    choices: [
      { label: "Y aller et serrer des mains", req: { money: 10 }, fx: { money: -10, xp: { influence: 6 }, stress: -6, meet: "politician" }, res: "Tu as serré la main d'un échevin. Il a retenu ton nom." },
      { label: "Y aller pour écouter, seulement", fx: { stress: -10, money: -4 }, res: "La trompette te fait oublier la semaine." }] },
  { id: "dette_jeu", when: (S, h) => h.has("joueur") && S.me.money > 0, w: 1.2, title: "Une partie de poker", text: "Une partie de poker dans l'arrière-salle d'un barbier. Les mises montent. Tu sens que la chance tourne.",
    choices: [
      { label: "Tout miser", act: ["risque"], fx: { gamble: [.42, 2, 1] }, res: "" },
      { label: "Te lever de table", act: ["prudence"], fx: {}, res: "Te lever t'a coûté plus d'efforts que n'importe quelle bagarre." }] },
];

/* ---------- Journal : brèves du monde ---------- */
const NEWS = {
  raid: ["Descente de police dans un établissement clandestin de {q} : {n} arrestations", "La police saisit {n} barils de bière à {q}", "Un alambic géant découvert dans une cave de {q}"],
  kill: ["{v}, connu des services de police, retrouvé sans vie dans {q}", "Règlement de comptes à {q} : {v} abattu à la sortie d'un bar", "Le corps de {v} repêché dans le lac"],
  arrest: ["{v} arrêté pour trafic d'alcool", "{v} écroué : la police parle d'un « gros poisson »", "Fraude fiscale : {v} inculpé par un grand jury"],
  politics: ["L'échevin {p} promet de « nettoyer » {q}", "Le maire {p} inaugure le nouveau pont de Downtown", "Élections municipales : la campagne de {p} financée par « des amis discrets » ?", "Le juge {p} accusé de clémence envers les bootleggers"],
  city: ["Le prix d'un verre de whisky atteint {n} dollars au Levee", "Les ligues de tempérance manifestent devant la mairie", "Un nouveau club de jazz ouvre au Levee", "Hiver rigoureux : le lac gèle, le trafic d'alcool canadien ralentit", "Grève sur le port : le syndicat des dockers paralyse les quais", "Un cargo « de céréales » intercepté sur le lac"],
  war: ["Guerre de l'alcool : {f1} et {f2} s'affrontent à {q}", "Fusillade entre bandes rivales à {q}", "Un entrepôt de {f1} incendié à {q}"],
  promo: ["Selon nos informations, {v} prendrait du galon chez {f1}"],
};

const API = { NAMES, NICKS, ORIGINS, FAMILY_SIT, CHILDHOOD, BRANCHES, TRAITS, START_TRAITS, DISTRICTS, CITY, FACTIONS, RANK_LABEL, MISSIONS, EVENTS, NEWS };
if (typeof module !== "undefined" && module.exports) module.exports = API; else root.SW_CONTENT = API;
})(typeof window !== "undefined" ? window : globalThis);
