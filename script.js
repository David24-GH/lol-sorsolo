(() => {
  'use strict';

  // ---------- Nyelv ----------
  // A választott nyelv megmarad; első látogatáskor a böngésző nyelve dönt.
  const LANG_KEY = 'lolSorsolo.lang';
  const RESUME_KEY = 'lolSorsolo.resume';
  const LANG = (() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'hu' || saved === 'en') return saved;
    } catch { /* nem elérhető */ }
    return (navigator.language || '').toLowerCase().startsWith('hu') ? 'hu' : 'en';
  })();
  const TEXT = window.LOL_TEXT[LANG];
  const t = (key, ...args) => {
    const v = key in TEXT ? TEXT[key] : window.LOL_TEXT.hu[key];
    if (v === undefined) return key;
    return typeof v === 'function' ? v(...args) : v;
  };
  const SORT_LOCALE = LANG;
  const DATE_LOCALE = LANG === 'hu' ? 'hu-HU' : 'en-US';

  const DDRAGON = 'https://ddragon.leagueoflegends.com';
  const LOCALE = LANG === 'hu' ? 'hu_HU' : 'en_US';
  const CDRAGON = 'https://raw.communitydragon.org/latest/plugins/';
  const ROLE_ICON_BASE = `${CDRAGON}rcp-fe-lol-champion-details/global/default/`;
  const LANE_ICON_BASE = `${CDRAGON}rcp-fe-lol-clash/global/default/assets/images/position-selector/positions/`;
  // A champion-választás hangjai (angol), a champion numerikus kulcsa alapján.
  const CDRAGON_AUDIO = `${CDRAGON}rcp-be-lol-game-data/global/default/v1/`;
  // A rúnaoldal alap értékei (shardok) a választott nyelven; a Data Dragon ezeket nem tartalmazza.
  const CDRAGON_DATA = `${CDRAGON}rcp-be-lol-game-data/global/${LANG === 'hu' ? 'hu_hu' : 'default'}/v1/`;
  const CDRAGON_ASSETS = `${CDRAGON}rcp-be-lol-game-data/global/default/`;
  const HISTORY_KEY = 'lolSorsolo.history';
  const SOUND_KEY = 'lolSorsolo.sound';
  const VOLUME_KEY = 'lolSorsolo.volume';
  const LANE_KEY = 'lolSorsolo.lane';
  const FRAME_KEY = 'lolSorsolo.frame';
  const HISTORY_MAX = 10;
  const FAV_KEY = 'lolSorsolo.favorites';
  const FAV_MAX = 30;
  // Az Ötletek űrlap ide küldi a javaslatokat (pl. 'https://formspree.io/f/abcdwxyz').
  // Ha üres, az ötletek csak a böngészőben tárolódnak. Lásd: README.md.
  const IDEA_ENDPOINT = 'https://formspree.io/f/mwlvonek';
  const IDEA_KEY = 'lolSorsolo.ideas';
  const CHAMP_SPIN_MS = 5500;
  const BUILD_SPIN_MS = 4500;
  const REVEAL_MS = 5000;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ROLES = ['Fighter', 'Tank', 'Mage', 'Assassin', 'Marksman', 'Support']
    .map(tag => ({ tag, label: t(`role.${tag}`) }));
  const ROLE_LABEL = Object.fromEntries(ROLES.map(r => [r.tag, r.label]));

  // items: hány tárgy jár a cipőn / support tárgyon felül.
  const LANES = [
    { id: 'top', label: 'Top', icon: 'top', items: 5 },
    { id: 'jungle', label: 'Jungle', icon: 'jungle', items: 5 },
    { id: 'mid', label: 'Mid', icon: 'middle', items: 5 },
    { id: 'bot', label: 'ADC', icon: 'bottom', items: 6 },
    { id: 'support', label: 'Support', icon: 'utility', items: 4 },
  ];
  const LANE_BY_ID = new Map(LANES.map(l => [l.id, l]));

  // Ezek a championok az adott lane-en gyakorlatilag játszhatatlanok, ezért nem kerülnek a kerékre.
  const LANE_BANS = {
    jungle: new Set([
      // Enchanterek és tank supportok: nincs tisztítás és túlélés
      // (Taric jungle-ben is játszható fun buildként, ezért ő nincs itt.)
      'Yuumi', 'Sona', 'Soraka', 'Janna', 'Nami', 'Lulu', 'Seraphine', 'Milio', 'Renata', 'Karma',
      'Senna', 'Braum', 'Rakan', 'Bard', 'Leona', 'Alistar',
      // ADC-k
      'Ashe', 'Caitlyn', 'Jhin', 'Jinx', 'MissFortune', 'Samira', 'Sivir', 'Xayah', 'Zeri', 'Aphelios',
      'Draven', 'Ezreal', 'Varus', 'Lucian', 'Smolder', 'Yunara', 'KogMaw', 'Kaisa', 'Tristana', 'Corki', 'Kalista',
      // Mozgásképtelen tüzérmágusok
      'Xerath', 'Velkoz', 'Ziggs', 'Lux', 'Orianna', 'Syndra', 'Viktor', 'Veigar', 'Azir', 'AurelionSol',
      'Hwei', 'Anivia', 'Annie', 'Mel', 'Zoe', 'Cassiopeia', 'Malzahar', 'Heimerdinger',
    ]),
    top: new Set(['Yuumi', 'Janna', 'Nami', 'Milio', 'Renata', 'Sona', 'Rakan']),
    // AP Nami / Milio / Rakan / Alistar / Leona midre, crit Soraka és AP on-hit Renata ADC-re
    // fun buildként működik, ezért ők itt nincsenek kizárva.
    mid: new Set(['Yuumi', 'Janna', 'Renata', 'Soraka', 'Taric', 'Braum']),
    bot: new Set(['Yuumi', 'Janna', 'Nami', 'Milio', 'Taric', 'Braum', 'Rakan', 'Alistar', 'Leona', 'Rell']),
    support: new Set(),
  };

  // A kerék és az effektek színei a választott kerettémából jönnek (themes.js).
  const theme = () => window.LOL_THEME;
  const sliceColors = () => theme().slices;

  // ---------- Fun buildek ----------
  // A champion profilja a Riot "info" értékeiből (0–10) jön; ahol ez nem tükrözi
  // a valós játékot, ezek a listák javítják.
  // Jarvan IV: az E-je varázserőből is sebez; Yasuo, Twitch, Irelia, Xin Zhao, Ashe,
  // Tryndamere: AP fun buildek.
  const AP_EXTRA = new Set([
    'Gwen', 'Kaisa', 'KogMaw', 'Volibear', 'Shyvana', 'Udyr', 'Varus', 'JarvanIV', 'Yasuo',
    'Twitch', 'Irelia', 'XinZhao', 'Ashe', 'Tryndamere',
  ]);
  const AP_EXCLUDE = new Set(['Belveth', 'DrMundo', 'Jhin', 'KSante', 'Senna']);
  // Az AP tank buildhez a Riot adataiban kevés a varázserejük, mégis működik velük.
  const APTANK_EXTRA = new Set(['JarvanIV']);
  // Teemo, Blitzcrank, Mordekaiser, Sion: AD (lethality) és on-hit fun buildek is; Sylas: AD (lethality).
  const AD_EXTRA = new Set(['Belveth', 'Nidalee', 'Teemo', 'Blitzcrank', 'Mordekaiser', 'Sion', 'Sylas']);
  const CRIT_EXTRA = new Set(['Nidalee', 'Blitzcrank', 'Sion']);
  // Az on-hit build alapból a lövészeknek, harcosoknak és a sokat támadóknak jár.
  const ONHIT_EXTRA = new Set(['Blitzcrank']);
  const AD_EXCLUDE = new Set(['Azir', 'Diana', 'Elise', 'Gwen', 'Hwei', 'Kennen']);
  const AP_ONHIT_EXTRA = new Set(['Kayle', 'Teemo', 'Kaisa', 'Gwen', 'KogMaw', 'Varus', 'Katarina']);
  // A Mozgási sebesség build csak nekik jár: őket a játékosok is ismerten mozgási sebességre
  // buildelik (Holtak vértje, Viharos lendület, gyorsító tárgyak).
  const MS_CHAMPS = new Set([
    'Hecarim', 'Rammus', 'Quinn', 'Singed', 'Udyr', 'Bard', 'Zilean', 'Janna', 'Nunu',
    'Ekko', 'Jhin', 'Warwick',
  ]);

  // A Képesség-gyorsítás build csak nekik jár: a képességeikből élnek, és a játékosok
  // ismerten képesség-gyorsításra buildelik őket.
  const HASTE_CHAMPS = new Set([
    'Ashe', 'Ezreal', 'Jayce', 'Lucian', 'Smolder', 'Sivir', 'Varus', 'Riven', 'LeeSin', 'Aatrox',
    'Pantheon', 'Nasus', 'Taric', 'Sona', 'Karma', 'Ryze', 'Anivia', 'Ziggs', 'Heimerdinger',
    'Zilean', 'Janna', 'Soraka', 'Yuumi', 'Lulu', 'Ivern', 'Xerath', 'Viktor', 'Hwei', 'Malzahar',
  ]);

  // A Gyógyító mágus build csak nekik jár: folyamatosan, sokszor (égetéssel, mérgezéssel,
  // területre) sebeznek, így a Helia visszhangja gyorsan töltődik, és a Dalok diadémja
  // (a feltöltött Suttogó fejdísz) gyógyítása a csapatra váltja. Néhányuknak saját pajzsa,
  // gyógyítása is van (Lux, Morgana, Karma, Seraphine, Nidalee), ami még többször süti el.
  const HEAL_CHAMPS = new Set([
    'Brand', 'Zyra', 'Velkoz', 'Anivia', 'Nidalee', 'Karthus', 'Cassiopeia', 'Malzahar', 'Swain',
    'Lillia', 'Seraphine', 'Lux', 'Morgana', 'Karma', 'Xerath', 'Ziggs', 'Heimerdinger', 'Hwei',
    'Teemo',
  ]);

  // A Teljes tank build csak nekik jár: náluk a csak-tank tárgyakkal is van értelme
  // (erős CC / engage, vagy a képességeik a páncélból, életerőből sebeznek).
  const TANK_CHAMPS = new Set([
    'Alistar', 'Amumu', 'Blitzcrank', 'Braum', 'Chogath', 'DrMundo', 'Galio', 'Gnar', 'Gragas',
    'Jax', 'JarvanIV', 'KSante', 'Leona', 'Malphite', 'Maokai', 'Nasus', 'Nautilus', 'Nunu',
    'Ornn', 'Poppy', 'Rammus', 'Rell', 'Sejuani', 'Sett', 'Shen', 'Singed', 'Sion', 'Skarner',
    'TahmKench', 'Taric', 'Thresh', 'Trundle', 'Udyr', 'Volibear', 'Warwick', 'Zac',
  ]);

  // A HP-halmozás build csak nekik jár: a képességeik a (bónusz) életerőből sebeznek,
  // pajzsolnak vagy gyógyítanak, így az Acélos szív és a Warmog tényleg erősíti őket.
  const HP_CHAMPS = new Set([
    'Chogath', 'Sion', 'DrMundo', 'TahmKench', 'Sett', 'Volibear', 'Ornn', 'KSante', 'Zac',
    'Maokai', 'Nunu', 'Sejuani', 'Shen', 'Skarner', 'Urgot',
  ]);

  // Közösségi fun build ötletek (a funleaguebuilds.de buildjei alapján): ezek a championok a
  // profiljuktól függetlenül is megkapják az itt felsorolt build típusokat. Csak az ötlet
  // (champion + build típus) innen van, a tárgyakat, rúnákat a saját szabályaink sorsolják.
  const EXTRA_BUILDS = {
    Aatrox: ['crit', 'lethality'], Akali: ['crit', 'bruiser'], Akshan: ['ap'], Alistar: ['ap'],
    Ambessa: ['crit', 'lethality'], Amumu: ['ap', 'aptank'], Ashe: ['lethality'],
    Aurora: ['aptank'], Bard: ['ap'], Braum: ['onhit'],
    Briar: ['onhit', 'crit', 'lethality'], Caitlyn: ['lethality'], Camille: ['bruiser'],
    Corki: ['ap'], Darius: ['crit'], Draven: ['lethality'], Elise: ['aptank'], Evelynn: ['aptank'],
    Ezreal: ['ap'], Fiddlesticks: ['aptank'], Fiora: ['crit'], Fizz: ['lethality'],
    Gangplank: ['ap'], Garen: ['ap'], Gnar: ['ap'], Graves: ['ap'], Hecarim: ['ap'], Illaoi: ['ap'],
    Jax: ['bruiser'], Jayce: ['crit', 'ap'], Jhin: ['ap', 'lethality'],
    Jinx: ['lethality'], Katarina: ['lifesteal'], Kennen: ['aponhit'], Kled: ['lethality', 'crit'],
    KogMaw: ['ap'], LeeSin: ['lifesteal', 'lethality'], Leona: ['ap'], Lillia: ['bruiser'],
    Locke: ['bruiser'], Lulu: ['ap'], Lux: ['crit'], Malphite: ['ap'], MasterYi: ['ap', 'bruiser'],
    Milio: ['ap'],
    Mordekaiser: ['ap', 'onhit'], Nami: ['ap'], Nasus: ['ap', 'aptank', 'crit'],
    Nautilus: ['ap', 'aptank'], Neeko: ['crit', 'onhit'], Nunu: ['bruiser'], Olaf: ['crit', 'lifesteal'],
    Ornn: ['ap'], Pantheon: ['crit', 'ap'], Poppy: ['lethality'], Rakan: ['ap'], Rell: ['ap', 'aptank'],
    Renata: ['aponhit'], Renekton: ['ap'], Rengar: ['crit', 'ap'], Riven: ['crit'], Sejuani: ['aptank'],
    Seraphine: ['ap'], Sett: ['lethality'], Singed: ['ap', 'aptank'],
    Skarner: ['ap', 'lethality', 'aptank'], Sona: ['ap'], Soraka: ['crit'], Talon: ['bruiser'],
    Taric: ['bruiser'], Teemo: ['crit', 'aptank'], Thresh: ['ap'], Trundle: ['crit', 'ap'],
    Tryndamere: ['ap'], Vi: ['onhit', 'ap', 'crit'],
    Warwick: ['onhit', 'ap'], XinZhao: ['crit'], Yasuo: ['ap'],
    Yone: ['ap'], Yorick: ['ap', 'aptank'], Yunara: ['ap'], Zaahen: ['crit'], Zac: ['crit'],
    Zeri: ['ap'],
    // A Mana-halmozás kivétele után ezeknek csak a Teljes AP maradt: egy ismert második build.
    Ahri: ['aponhit'], AurelionSol: ['aptank'], Cassiopeia: ['aptank'], Karthus: ['aponhit'],
    Leblanc: ['lethality'], Syndra: ['haste'], Veigar: ['aptank'], Vex: ['haste'],
  };
  // Alapból tiltott lane-ek, ahol a champion csak a közösségi fun buildjével (EXTRA_BUILDS)
  // játszható: itt a kerekén csak az a build jelenik meg (pl. ADC Soraka csak kritikus).
  const LANE_UNLOCKS = {
    jungle: new Set(['Taric']),
    mid: new Set(['Nami', 'Milio', 'Rakan', 'Alistar', 'Leona']),
    bot: new Set(['Soraka', 'Renata']),
  };
  // A Vámpír build csak nekik jár: a képességeikben életlopás vagy mindenevő vámpírság van,
  // vagy az okozott sebzésük egy részét visszagyógyítják (a Riot képességleírásai alapján).
  const LIFESTEAL_CHAMPS = new Set([
    'Aatrox', 'Ambessa', 'Aphelios', 'Belveth', 'Briar', 'Hecarim', 'Kayn', 'KSante', 'LeeSin',
    'Nasus', 'Nilah', 'Olaf', 'Renekton', 'Samira', 'Udyr', 'Viego', 'Warwick', 'Zaahen',
  ]);
  // Néhány championnál a Riot adataiban minden érték 0.
  const INFO_FIX = {
    Akshan: { attack: 8, defense: 3, magic: 2 },
    Qiyana: { attack: 9, defense: 2, magic: 2 },
    Rell: { attack: 3, defense: 8, magic: 6 },
    Seraphine: { attack: 1, defense: 3, magic: 8 },
    Vex: { attack: 1, defense: 3, magic: 9 },
  };

  // ---------- Képességsorrend ----------
  // A szokásos maxolási sorrend (ez a három, az R a végén jelenik meg). A Riot adataiban
  // nincs ilyen, ez általános javaslat. Akinél nincs fix sorrend (Aphelios, Udyr) vagy
  // nincs megbízható adat, az kimarad, és a build kártyán nem jelenik meg.
  const SKILL_ORDER = {
    Aatrox: 'QEW', Ahri: 'QWE', Akali: 'QEW', Akshan: 'QEW', Alistar: 'QWE', Ambessa: 'QEW',
    Amumu: 'EQW', Anivia: 'EQW', Annie: 'QWE', Ashe: 'WQE', AurelionSol: 'QEW', Aurora: 'QEW',
    Azir: 'QWE', Bard: 'QWE', Belveth: 'QEW', Blitzcrank: 'QEW', Brand: 'WEQ', Braum: 'QEW',
    Briar: 'WQE', Caitlyn: 'QWE', Camille: 'QEW', Cassiopeia: 'EQW', Chogath: 'QEW', Corki: 'QEW',
    Darius: 'QEW', Diana: 'QWE', Draven: 'QWE', DrMundo: 'QEW', Ekko: 'QEW', Elise: 'QWE',
    Evelynn: 'QEW', Ezreal: 'QEW', Fiddlesticks: 'WEQ', Fiora: 'QEW', Fizz: 'EWQ', Galio: 'QEW',
    Gangplank: 'QEW', Garen: 'EQW', Gnar: 'QWE', Gragas: 'QEW', Graves: 'QEW', Gwen: 'QEW',
    Hecarim: 'QWE', Heimerdinger: 'QWE', Hwei: 'QEW', Illaoi: 'QEW', Irelia: 'QEW', Ivern: 'QEW',
    Janna: 'EWQ', JarvanIV: 'QEW', Jax: 'QWE', Jayce: 'QWE', Jhin: 'QWE', Jinx: 'QWE',
    Kaisa: 'QEW', Kalista: 'EQW', Karma: 'QEW', Karthus: 'QEW', Kassadin: 'QEW', Katarina: 'QEW',
    Kayle: 'EQW', Kayn: 'QWE', Kennen: 'QWE', Khazix: 'QWE', Kindred: 'QWE', Kled: 'QWE',
    KogMaw: 'WQE', KSante: 'QEW', Leblanc: 'QWE', LeeSin: 'QWE', Leona: 'WEQ', Lillia: 'QWE',
    Lissandra: 'QWE', Lucian: 'QEW', Lulu: 'EWQ', Lux: 'EQW', Malphite: 'QEW', Malzahar: 'EQW',
    Maokai: 'QEW', MasterYi: 'QEW', Milio: 'EWQ', MissFortune: 'QEW', MonkeyKing: 'QEW',
    Mordekaiser: 'QEW', Morgana: 'QWE', Naafiri: 'QEW', Nami: 'WEQ', Nasus: 'QEW', Nautilus: 'EQW',
    Neeko: 'QEW', Nidalee: 'QWE', Nilah: 'QEW', Nocturne: 'QEW', Nunu: 'QEW', Olaf: 'QEW',
    Orianna: 'QWE', Ornn: 'QWE', Pantheon: 'QEW', Poppy: 'QEW', Pyke: 'QEW', Qiyana: 'QWE',
    Quinn: 'QEW', Rakan: 'WEQ', Rammus: 'QWE', RekSai: 'QEW', Rell: 'QWE', Renata: 'QEW',
    Renekton: 'QEW', Rengar: 'QWE', Riven: 'QEW', Rumble: 'QEW', Ryze: 'QEW', Samira: 'QEW',
    Sejuani: 'WQE', Senna: 'QWE', Seraphine: 'QEW', Sett: 'QWE', Shaco: 'EQW', Shen: 'QEW',
    Shyvana: 'WQE', Singed: 'QEW', Sion: 'QWE', Sivir: 'QWE', Skarner: 'QEW', Smolder: 'QWE',
    Sona: 'QWE', Soraka: 'WQE', Swain: 'QEW', Sylas: 'QWE', Syndra: 'QWE', TahmKench: 'QWE',
    Taliyah: 'QWE', Talon: 'WQE', Taric: 'EQW', Teemo: 'EQW', Thresh: 'EQW', Tristana: 'EQW',
    Trundle: 'QWE', Tryndamere: 'EQW', TwistedFate: 'QWE', Twitch: 'EQW', Urgot: 'EQW',
    Varus: 'QEW', Vayne: 'QWE', Veigar: 'QWE', Velkoz: 'QWE', Vex: 'QEW', Vi: 'QEW', Viego: 'QWE',
    Viktor: 'EQW', Vladimir: 'QEW', Volibear: 'WQE', Warwick: 'QWE', Xayah: 'QEW', Xerath: 'QWE',
    XinZhao: 'QEW', Yasuo: 'QEW', Yone: 'QWE', Yorick: 'QEW', Yuumi: 'EQW', Zac: 'EQW', Zed: 'QEW',
    Zeri: 'QEW', Ziggs: 'QEW', Zilean: 'QWE', Zoe: 'QEW', Zyra: 'EQW',
  };
  // AP buildnél (Teljes AP, AP on-hit, AP tank) annál, akinél másik képesség sebez varázserőből.
  const AP_SKILL_ORDER = { Twitch: 'EQW', JarvanIV: 'EQW', XinZhao: 'EQW', Irelia: 'EQW' };
  const AP_BUILDS = new Set(['ap', 'aponhit', 'aptank', 'heal']);

  function skillOrderFor(champId, build) {
    if (AP_BUILDS.has(build.id) && AP_SKILL_ORDER[champId]) return AP_SKILL_ORDER[champId];
    return SKILL_ORDER[champId] || null;
  }

  // A pool, boots és keystones mező vagy egy lista, vagy profilonként ({ ad, ap, tank }) külön lista.
  // pool: a tárgyak vásárlási sorrendben; az első kettő mindig bekerül, a többiből véletlenszerűen
  // választ, de a kiválasztottakat is ebben a sorrendben adja vissza.
  const BUILDS = [
    {
      id: 'ap', name: 'Teljes AP', color: '#5b2f9e',
      desc: 'Minden pont varázserőbe: egy kombó, és a célpont már nincs is.',
      // Rabadon mindig benne van (must), a vásárlási sorrendben a két alaptárgy után.
      pool: [6655, 4645, 3089, 4646, 3118, 3100, 3165, 3157, 3137, 3135],
      must: [3089],
      boots: [3020],
      keystones: ['Electrocute', 'ArcaneComet', 'DarkHarvest', 'FirstStrike'],
      shards: [5008, 5008, 5001],
      ok: p => p.ap,
    },
    {
      id: 'aponhit', name: 'AP on-hit', color: '#7a3c8f',
      desc: 'Varázserő és támadási sebesség: minden ütésed egy kis varázslat.',
      pool: [3115, 3124, 4633, 3116, 3100, 4645, 3089, 3157, 3135],
      boots: [3006, 3020],
      keystones: ['LethalTempo', 'PressTheAttack', 'HailOfBlades'],
      shards: [5005, 5008, 5001],
      ok: p => (p.ap && p.attack >= 6) || AP_ONHIT_EXTRA.has(p.id),
    },
    {
      id: 'aptank', name: 'AP tank', color: '#3d4f9e',
      desc: 'Szívós vagy, mégis fáj: tankolás varázserővel megfűszerezve.',
      pool: [6653, 4633, 3068, 3116, 8010, 4401, 3075, 2502, 3157],
      boots: [3047, 3111],
      keystones: ['Conqueror', 'GraspOfTheUndying', 'PhaseRush', 'Aftershock'],
      shards: [5007, 5001, 5013],
      ok: p => (p.magic >= 5 && p.defense >= 5) || APTANK_EXTRA.has(p.id),
    },
    {
      id: 'lethality', name: 'Lethality', color: '#8f2a2a',
      desc: 'Páncéltörés és kitörő sebzés: vadászd le a puha célpontokat.',
      // Az első tárgy mindig Gőg (Hubris).
      pool: [6697, 3142, 6698, 6696, 3814, 6676, 6694, 3156],
      boots: [3158, 3047],
      keystones: ['Electrocute', 'DarkHarvest', 'FirstStrike', 'HailOfBlades'],
      shards: [5008, 5008, 5001],
      ok: p => p.ad,
    },
    {
      id: 'crit', name: 'Kritikus csapás', color: '#b5652a',
      desc: 'Minden ütés kritikus: lassan indul, de a végén minden olvad tőle.',
      pool: [6672, 3031, 3095, 3094, 3046, 6676, 3036, 3033, 3072, 3026],
      boots: [3006],
      keystones: ['LethalTempo', 'PressTheAttack', 'FleetFootwork', 'HailOfBlades'],
      shards: [5005, 5008, 5001],
      ok: p => p.ad && (p.has('Marksman') || p.attack >= 7 || CRIT_EXTRA.has(p.id)),
    },
    {
      id: 'onhit', name: 'On-hit', color: '#9e7a2a',
      desc: 'Gyors ütések ráadás-sebzéssel: a hosszú harcok királya vagy.',
      pool: [3153, 3124, 3091, 3302, 6672, 3139, 6673, 3026],
      boots: [3006],
      keystones: ['LethalTempo', 'PressTheAttack', 'Conqueror'],
      shards: [5005, 5008, 5001],
      ok: p => p.ad && (p.has('Marksman') || p.has('Fighter') || p.attack >= 7 || ONHIT_EXTRA.has(p.id)),
    },
    {
      id: 'bruiser', name: 'Bruiser', color: '#7a4a2a',
      desc: 'Sebzés és túlélés egyensúlya: a csatatér közepén a helyed.',
      pool: [3078, 6610, 3071, 3161, 3073, 3748, 3181, 3053, 6333, 3065],
      boots: [3047, 3111],
      keystones: ['Conqueror', 'GraspOfTheUndying', 'PhaseRush'],
      shards: [5008, 5008, 5013],
      ok: p => p.melee && p.attack >= 5 && (p.has('Fighter') || p.has('Tank') || p.has('Assassin')),
    },
    {
      id: 'tank', name: 'Teljes tank', color: '#2f6b4f',
      desc: 'Csak életerő és páncél: sebzés nélkül is te leszel a csapat fala.',
      pool: [3084, 3068, 6665, 3075, 4401, 3143, 2502, 3110, 3065],
      boots: [3047, 3111],
      keystones: ['GraspOfTheUndying', 'Aftershock', 'Guardian'],
      shards: [5007, 5001, 5013],
      ok: p => TANK_CHAMPS.has(p.id),
    },
    {
      id: 'heartsteel', name: 'HP-halmozás', color: '#2a7a6b',
      desc: 'Acélos szív és Warmog: nőj óriásira, és üss a saját életerőddel.',
      pool: [3084, 3083, 3068, 6665, 3065, 2502, 3143, 4401],
      boots: [3047, 3111],
      keystones: ['GraspOfTheUndying', 'Aftershock'],
      shards: [5007, 5001, 5001],
      ok: p => HP_CHAMPS.has(p.id),
    },
    {
      id: 'lifesteal', name: 'Vámpír', color: '#7a1f3d',
      desc: 'Életlopás mindenből: amíg ütsz, addig nem halsz meg.',
      pool: [3153, 3074, 3072, 6673, 6610, 3031, 6333, 3036],
      boots: [3008],
      keystones: ['Conqueror', 'FleetFootwork', 'LethalTempo'],
      shards: [5005, 5008, 5001],
      // Csak azok kapják, akiknek a képességeiben is van életlopás.
      ok: p => p.ad && LIFESTEAL_CHAMPS.has(p.id),
    },
    {
      id: 'enchanter', name: 'Enchanter', color: '#2a8f8a',
      desc: 'Pajzsok és gyógyítás: a csapatod lesz a fegyvered.',
      pool: [6617, 6620, 3504, 6616, 2065, 6621, 3107, 3222, 4005],
      boots: [3158, 3009],
      keystones: ['SummonAery', 'Guardian', 'UnsealedSpellbook'],
      shards: [5007, 5008, 5001],
      ok: p => p.has('Support') && p.magic >= 5,
    },
    {
      id: 'ms', name: 'Mozgási sebesség', color: '#1f7a9e',
      desc: 'Senki nem ér utol: te leszel a leggyorsabb a pályán.',
      // Holtak vértje mindig benne van az extra futásért.
      pool: {
        ad: [3142, 3742, 6631, 3078, 3046, 6610, 6672],
        ap: [3152, 3742, 4646, 4629, 2065, 6655, 3089],
        tank: [3742, 3068, 3050, 4401, 3084, 3143],
      },
      boots: [3009],
      // Viharos lendület: a legtöbb mozgási sebességet adó fő rúna.
      keystones: ['PhaseRush'],
      shards: [5008, 5010, 5013],
      ok: p => MS_CHAMPS.has(p.id),
    },
    {
      id: 'haste', name: 'Képesség-gyorsítás', color: '#4a6b9e',
      desc: 'Szinte nincs töltési idő: képesség képesség hátán.',
      pool: {
        ad: [3071, 3161, 3073, 6610, 3142, 6333, 6694],
        ap: [3118, 4629, 6655, 4628, 3165, 3157, 3137],
        tank: [3068, 3110, 6665, 3050, 4401, 3084, 2504],
      },
      // Távolsági AD championoknak (pl. Ashe, Ezreal) a lövészeknek való gyorsító tárgyak.
      rangedPool: { ad: [3508, 6675, 6696, 6694, 3179, 3071, 3161] },
      boots: [3158],
      keystones: ['ArcaneComet', 'UnsealedSpellbook', 'PhaseRush', 'Conqueror'],
      shards: { ad: [5007, 5008, 5001], ap: [5007, 5008, 5001], tank: [5007, 5001, 5013] },
      ok: p => HASTE_CHAMPS.has(p.id),
    },
    {
      id: 'heal', name: 'Gyógyító mágus', color: '#5e8f2a',
      desc: 'A sebzésed gyógyítja a csapatot: égesd az ellenfelet, a társaid meg tele életen maradnak.',
      // Zwagmo „gyógyító tűz” Brand buildje: a Helia visszhangja a sebzésből töltődik, a
      // Suttogó fejdíszből feltöltődő Dalok diadémja gyógyítása váltja ki, a Holdkőmegújító
      // továbbadja. Rúna: A Pusztítótűz érintése (vagy Aery).
      // Vásárlási sorrend a videó szerint; a Liandry (a sebzés) és a Holdkőmegújító (a
      // továbbadott gyógyítás) is mindig benne van, így a supportnak pont a négy fő tárgy jut.
      pool: [6620, 2526, 6653, 6617, 2503, 3137, 3116, 4645],
      must: [6653, 6617],
      boots: [3158, 3020],
      keystones: ['DeathfireTouch', 'SummonAery'],
      shards: [5007, 5008, 5001],
      ok: p => HEAL_CHAMPS.has(p.id),
    },
  ];
  // Más nyelven a buildek neve és leírása az i18n.js-ből jön.
  const BUILD_TEXT = (window.LOL_BUILD_TEXT || {})[LANG];
  if (BUILD_TEXT) BUILDS.forEach(b => { if (BUILD_TEXT[b.id]) [b.name, b.desc] = BUILD_TEXT[b.id]; });
  const BUILD_BY_ID = new Map(BUILDS.map(b => [b.id, b]));

  // Ha a build saját tárgyai elfogynak (pl. kivettek egy tárgyat a játékból), ezekből pótol.
  const FALLBACK_POOL = {
    ad: [6672, 3153, 3031, 3071, 3046, 3072, 6673, 6333, 3036, 3026],
    ap: [6655, 4645, 4646, 3100, 3116, 3089, 3165, 3157, 3135],
    tank: [3084, 3068, 6665, 3075, 4401, 3143, 3083, 2502, 3110, 3065],
  };
  // A pótlás a build típusához illik, nem a champion profiljához (pl. az AD Teemo
  // on-hit buildjébe ne kerüljön varázserős tárgy). A többi build a profil szerint pótol.
  const FALLBACK_BY_BUILD = {
    ap: 'ap', aponhit: 'ap', heal: 'ap',
    lethality: 'ad', crit: 'ad', onhit: 'ad', bruiser: 'ad', lifesteal: 'ad',
    tank: 'tank', heartsteel: 'tank',
  };
  // Egymást kizáró tárgyak: a játékban az ugyanebből az alapanyagból épülő tárgyakból
  // egyszerre csak egy lehet nálad. A csoportokat a tárgyfából számolja ki (loadItems),
  // így az új tárgyakat is magától felismeri.
  const GROUP_COMPONENTS = {
    3057: 'Varázspenge',     // Ragyogás: Háromság hatalma, Félholt csapás, Jégkesztyű…
    3035: 'Utolsó suttogás', // Lord Dominik, Halálos emlékeztető, Serylda…
    3077: 'Hidra',           // Tiamat: hidrák, Megtorpantó
    3070: 'Könnycsepp',      // Arkangyal, Manamún, Közelgő tél…
    4630: 'Pusztítás',       // Pusztító ékkő: Az Üresség botja, Kriptavirág
    6660: 'Égetés',          // Bami parazsa: Naptűz égisz, Hollow Radiance
    3140: 'Higanyléptű',     // Higanyléptű öv
  };
  // Ezek nem közös alapanyagból épülnek, de szintén kizárják egymást.
  const MANUAL_GROUPS = {
    'Életmentő': [3053, 6673, 3156], // Sterak, Halhatatlan pajzsíj, Malmortius
  };
  const MELEE_ONLY = new Set([3074, 3748, 6698, 6631]);
  // Halmozódó tárgyak: ha bekerülnek a buildbe, mindig az elsők (Gőg / Hubris, Acélos szív / Heartsteel).
  const FIRST_ITEMS = [6697, 3084];

  // A support tárgy végső fejlesztése és a jungle pet a build típusa szerint.
  const SUPPORT_ITEM = {
    tank: 3869, heartsteel: 3869, aptank: 3869,
    enchanter: [3870, 3876], ms: 3876, heal: 3870,
    ap: 3871, aponhit: 3871,
    lethality: 3877, crit: 3877, onhit: 3877, lifesteal: 3877, bruiser: 3877,
  };
  const SUPPORT_BY_KIND = { ap: 3871, ad: 3877, tank: 3869 };
  const JUNGLE_PET = { tank: 1103, heartsteel: 1103, aptank: 1103, ms: 1102 };
  const JUNGLE_PET_BY_KIND = { ap: 1101, ad: 1101, tank: 1103 };

  function profileOf(c) {
    const { attack, defense, magic } = INFO_FIX[c.id] || c.info;
    const ap = !AP_EXCLUDE.has(c.id) && (magic >= 6 || AP_EXTRA.has(c.id));
    const ad = !AD_EXCLUDE.has(c.id) && (attack >= 6 || AD_EXTRA.has(c.id));
    const tanky = c.tags[0] === 'Tank' || (c.tags[0] === 'Support' && !ap);
    const kind = tanky ? 'tank' : ap && (magic >= attack || !ad) ? 'ap' : ad ? 'ad' : 'tank';
    return {
      id: c.id, attack, defense, magic, ap, ad, kind,
      melee: c.range <= 250,
      mana: c.partype === 'Mana',
      has: tag => c.tags.includes(tag),
    };
  }

  // laneId: ha a champion ezen a lane-en csak fun buildként játszható (LANE_UNLOCKS), akkor
  // csak a közösségi buildjei (EXTRA_BUILDS) jönnek, a többi nem.
  const buildsFor = (c, laneId) => {
    const p = profileOf(c);
    const extra = EXTRA_BUILDS[c.id] || [];
    if (laneId && LANE_UNLOCKS[laneId] && LANE_UNLOCKS[laneId].has(c.id)) {
      return BUILDS.filter(b => extra.includes(b.id));
    }
    return BUILDS.filter(b => b.ok(p) || extra.includes(b.id));
  };

  const pick = arr => arr[randomInt(arr.length)];
  const asList = v => (Array.isArray(v) ? v : [v]);

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  const getItem = id => itemData.get(String(id)) || null;

  // mustIds: ezek (ha elérhetők) mindig bekerülnek, a helyük a vásárlási sorrendből jön.
  // Visszaadja a tárgyakat (vásárlási sorrendben) és egy +1 csere opciót (alt), ami nincs a
  // buildben: lehetőleg olyat, ami egyik tárggyal sem ütközik, így bármelyik helyére betehető.
  function chooseItems(pool, fallback, count, melee, mustIds = []) {
    const order = [...pool.slice(0, 2), ...shuffle(pool.slice(2)), ...shuffle(fallback)];
    const out = [];
    const seen = new Set();
    const usedGroups = new Set();
    const spare = []; // a kimaradt, de megvehető tárgyak
    for (const id of mustIds) {
      const it = getItem(id);
      if (!it || seen.has(id)) continue;
      seen.add(id);
      (itemGroups.get(id) || []).forEach(g => usedGroups.add(g));
      out.push(it);
    }
    for (const id of order) {
      if (seen.has(id)) continue;
      seen.add(id);
      const it = getItem(id);
      // Ha egy tárgy kikerült a játékból, egyszerűen kimarad.
      if (!it || (!melee && MELEE_ONLY.has(id))) continue;
      if (out.length >= count) {
        spare.push(it);
        continue;
      }
      const groups = itemGroups.get(id) || [];
      if (groups.some(g => usedGroups.has(g))) {
        spare.push(it);
        continue;
      }
      groups.forEach(g => usedGroups.add(g));
      out.push(it);
    }
    const clashes = it => (itemGroups.get(it.id) || []).some(g => usedGroups.has(g));
    const alt = spare.find(it => !clashes(it)) || spare[0] || null;
    // Vásárlási sorrend: elöl a halmozódó tárgyak (FIRST_ITEMS), utána a build saját tárgyai
    // a megadott sorrendben, végül a pótlások.
    const rank = id => {
      const first = FIRST_ITEMS.indexOf(id);
      if (first >= 0) return first - FIRST_ITEMS.length;
      const i = pool.indexOf(id);
      return i >= 0 ? i : pool.length + fallback.indexOf(id);
    };
    out.sort((a, b) => rank(a.id) - rank(b.id));
    return { items: out, alt };
  }

  function spellsFor(laneId, build) {
    const ms = build.id === 'ms';
    const options = {
      top: ms ? ['SummonerHaste'] : ['SummonerTeleport', 'SummonerDot', 'SummonerHaste'],
      mid: ms ? ['SummonerHaste'] : ['SummonerDot', 'SummonerTeleport', 'SummonerBarrier', 'SummonerBoost'],
      bot: ms ? ['SummonerHaste'] : ['SummonerHeal', 'SummonerBarrier', 'SummonerBoost'],
      support: build.id === 'enchanter' ? ['SummonerExhaust', 'SummonerHeal']
        : ['tank', 'heartsteel', 'aptank'].includes(build.id) ? ['SummonerDot', 'SummonerExhaust']
          : ['SummonerDot', 'SummonerExhaust', 'SummonerHeal'],
    };
    const ids = laneId === 'jungle'
      ? ['SummonerSmite', ms ? 'SummonerHaste' : 'SummonerFlash']
      : ['SummonerFlash', pick(options[laneId])];
    return ids.map(id => spellData.get(id)).filter(Boolean);
  }

  function runePage(keystoneKeys) {
    const valid = keystoneKeys.filter(k => runeTrees.some(t => t.slots[0].some(r => r.key === k)));
    if (!valid.length) return null;
    const keyKey = pick(valid);
    const primary = runeTrees.find(t => t.slots[0].some(r => r.key === keyKey));
    const keystone = primary.slots[0].find(r => r.key === keyKey);
    const primaryRunes = primary.slots.slice(1).map(s => pick(s));
    const secondary = pick(runeTrees.filter(t => t !== primary));
    const rows = shuffle([1, 2, 3]).slice(0, 2).sort();
    const secondaryRunes = rows.map(i => pick(secondary.slots[i]));
    return { primary, keystone, primaryRunes, secondary, secondaryRunes };
  }

  // Soronként (Támadás, Rugalmas, Védekezés) a buildhez megadott érték, ha az abban a sorban választható.
  function statShards(wanted) {
    return shardSlots.map((slot, i) => {
      const shard = slot.shards.find(s => s.id === wanted[i]) || slot.shards[0];
      return shard && { ...shard, slot: slot.label };
    }).filter(Boolean);
  }

  // A teljes build: idézői varázslatok, rúnák és a lane szerinti tárgyak.
  function makeFullBuild(champ, build, laneId) {
    const p = profileOf(champ);
    const lane = LANE_BY_ID.get(laneId);
    const byKind = v => (Array.isArray(v) ? v : v[p.kind]);
    const items = [];
    let starter = null;

    if (laneId === 'jungle') {
      starter = getItem(JUNGLE_PET[build.id] || JUNGLE_PET_BY_KIND[p.kind]);
    }
    if (laneId === 'support') {
      const sup = getItem(pick(asList(SUPPORT_ITEM[build.id] || SUPPORT_BY_KIND[p.kind])));
      if (sup) items.push({ ...sup, note: 'support' });
    }
    let boots = getItem(pick(byKind(build.boots)));
    const upgraded = boots && laneId === 'mid' && getItem(bootUpgrade.get(boots.id));
    if (upgraded) {
      boots = { ...upgraded, note: 'bootsUp' };
    } else if (boots) {
      boots = { ...boots, note: 'boots' };
    }
    const fallback = build.onlyPool ? [] : FALLBACK_POOL[FALLBACK_BY_BUILD[build.id] || p.kind];
    // Távolsági championnak a build saját távolsági listája (rangedPool), ha van ilyen a profiljához.
    const rangedPool = !p.melee && build.rangedPool && build.rangedPool[p.kind];
    const { items: core, alt } = chooseItems(rangedPool || byKind(build.pool), fallback, lane.items, p.melee, build.must);
    // A cipő általában az első tárgy után jön; supportnál és a gyorsaság buildnél már előtte.
    const bootsFirst = laneId === 'support' || build.id === 'ms';
    if (boots && bootsFirst) items.push(boots);
    if (core.length) items.push(core[0]);
    if (boots && !bootsFirst) items.push(boots);
    items.push(...core.slice(1));

    return {
      build,
      lane,
      spells: spellsFor(laneId, build),
      runes: runePage(byKind(build.keystones)),
      shards: statShards(byKind(build.shards)),
      starter: starter && { ...starter, note: 'starter' },
      items,
      // +1 csere opció: külön jelenik meg, ha valamelyik tárgy nem tetszik.
      alt,
    };
  }

  // A tárgyak megjegyzése egy kulcs (support, boots, bootsUp, starter); a régi
  // előzményekben még magyar szövegként van elmentve.
  const LEGACY_NOTE = { 'Support tárgy': 'support', 'Cipő': 'boots', 'Fejlesztett cipő': 'bootsUp', 'Kezdő tárgy': 'starter' };
  const noteKey = note => LEGACY_NOTE[note] || note;

  // ---------- Kerék ----------
  const mod = (a, m) => ((a % m) + m) % m;

  function randomInt(max) {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / max) * max;
    do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
    return buf[0] % max;
  }

  // ---------- Kerék keretek (a játék szintkeretei, CommunityDragon) ----------
  // Mind a 21 kép 512×512-es, és a közepükön ugyanott, ugyanakkora a kerek lyuk
  // (FRAME_HOLE, képpontban). A bbox a látható rész széle (minX, maxX, minY, maxY):
  // ebből számoljuk, mennyi hely kell a kerék körül a szárnyaknak.
  const FRAME_BASE = `${CDRAGON}rcp-fe-lol-static-assets/global/default/images/uikit/themed-borders/`;
  const FRAME_HOLE = { cx: 253.5, cy: 239, r: 93.5 };
  const FRAMES = [
    [1, 116, 390, 132, 389], [30, 101, 406, 126, 422], [50, 89, 419, 132, 416],
    [75, 96, 411, 116, 410], [100, 86, 421, 115, 400], [125, 90, 417, 116, 414],
    [150, 85, 425, 117, 416], [175, 69, 438, 132, 423], [200, 79, 428, 124, 409],
    [225, 72, 435, 132, 411], [250, 75, 432, 124, 382], [275, 61, 446, 113, 437],
    [300, 81, 426, 86, 403], [325, 57, 451, 99, 406], [350, 62, 447, 74, 404],
    [375, 83, 424, 63, 426], [400, 66, 441, 69, 396], [425, 64, 452, 48, 414],
    [450, 62, 445, 66, 410], [475, 30, 477, 53, 407], [500, 53, 454, 20, 449],
  ].map(([level, minX, maxX, minY, maxY], i) => ({
    id: i + 1, level, minX, maxX, minY, maxY, src: `${FRAME_BASE}theme-${i + 1}-border.png`,
  }));
  // ---------- Keret-kihívások ----------
  // A keretek alapból zárva vannak: mindegyik egy kihívás teljesítésével oldódik fel.
  // A meccseket a játékos maga jelöli a build kártyán (Győzelem / Vereség), mert a Riot
  // meccsadatai egy statikus weboldalról nem érhetők el. Egy rögzített meccs:
  // { id: a bejegyzés azonosítója, c: champion, l: lane, b: build, s: idézői varázslatok,
  //   w: győzelem-e, t: időpont }. A rögzítés végleges, a feloldott keretek megmaradnak.
  const GAMES_KEY = 'lolSorsolo.games';
  const UNLOCK_KEY = 'lolSorsolo.unlocked';

  const readJson = (key, fallback) => {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      return Array.isArray(v) ? v : fallback;
    } catch {
      return fallback;
    }
  };

  // A championok régiója a Riot hivatalos Universe oldala alapján (universe.leagueoflegends.com).
  // Az itt nem szereplő (pl. új) championok egyik régiós kihívásba sem számítanak bele.
  const REGION_CHAMPS = {
    piltover: ['Caitlyn', 'Camille', 'Ezreal', 'Heimerdinger', 'Jayce', 'Orianna', 'Seraphine', 'Vi'],
    zaun: ['Blitzcrank', 'DrMundo', 'Ekko', 'Janna', 'Jinx', 'Renata', 'Singed', 'Twitch', 'Urgot', 'Viktor', 'Warwick', 'Zac', 'Zeri', 'Ziggs'],
    'shadow-isles': ['Elise', 'Gwen', 'Hecarim', 'Kalista', 'Karthus', 'Maokai', 'Thresh', 'Vex', 'Viego', 'Yorick'],
    shurima: ['Akshan', 'Amumu', 'Azir', 'KSante', 'Naafiri', 'Nasus', 'Rammus', 'Renekton', 'Sivir', 'Taliyah', 'Xerath'],
    'mount-targon': ['Aphelios', 'Diana', 'Leona', 'Pantheon', 'Soraka', 'Taric', 'Zoe'],
    freljord: ['Anivia', 'Ashe', 'Aurora', 'Braum', 'Gnar', 'Gragas', 'Lissandra', 'Nunu', 'Olaf', 'Ornn', 'Sejuani', 'Trundle', 'Tryndamere', 'Udyr', 'Volibear'],
    ionia: ['Ahri', 'Akali', 'Hwei', 'Irelia', 'Ivern', 'Jhin', 'Karma', 'Kayn', 'Kennen', 'LeeSin', 'Lillia', 'MasterYi', 'MonkeyKing', 'Rakan', 'Sett', 'Shen', 'Syndra', 'Varus', 'Xayah', 'Yasuo', 'Yone', 'Yunara', 'Zed'],
    bilgewater: ['Gangplank', 'Graves', 'Illaoi', 'MissFortune', 'Nautilus', 'Nilah', 'Pyke', 'TwistedFate'],
    noxus: ['Ambessa', 'Briar', 'Cassiopeia', 'Darius', 'Draven', 'Katarina', 'Kled', 'Leblanc', 'Mel', 'Mordekaiser', 'Rell', 'Riven', 'Samira', 'Sion', 'Swain', 'Talon', 'Vladimir'],
    void: ['Belveth', 'Chogath', 'Kaisa', 'Kassadin', 'Khazix', 'KogMaw', 'Malzahar', 'RekSai', 'Velkoz'],
  };
  const CHAMP_REGION = new Map(Object.entries(REGION_CHAMPS).flatMap(([r, ids]) => ids.map(id => [id, r])));

  // Keretenként a kihívás: mit számol, és hány kell belőle (n). A szövegük: i18n.js, 'ch.<keret>'.
  // Csak a megnyert meccsek számítanak, kivéve a kezdő Hextech kihívást (played: bármilyen
  // lejátszott meccs) és az Örökkévalót (a többi keret feloldása).
  const CHALLENGES = {
    1: { region: 'piltover', n: 10 },
    2: { region: 'zaun', n: 10 },
    3: { played: true, n: 5 }, // a kezdő kihívás
    4: { spell: 'SummonerDot', n: 10 },
    5: { lane: 'support', n: 10 },
    6: { builds: ['ap', 'aponhit', 'aptank'], n: 10 },
    7: { region: 'shadow-isles', n: 10 },
    8: { region: 'shurima', n: 10 },
    9: { region: 'mount-targon', n: 5 }, // csak 7 targoni champion van
    10: { n: 10 }, // bármilyen győzelem
    11: { region: 'freljord', n: 10 },
    12: { builds: ['tank', 'heartsteel', 'aptank'], n: 10 },
    13: { region: 'ionia', n: 10 },
    14: { region: 'bilgewater', n: 10 },
    15: { uniqueBuilds: true, n: 8 },
    16: { region: 'noxus', n: 10 },
    17: { uniqueChamps: true, n: 25 },
    18: { lane: 'jungle', n: 10 },
    19: { region: 'void', n: 10 },
    20: { tag: 'Assassin', n: 10 },
    21: { frames: true, n: 20 }, // az összes többi keret
  };

  let games = readJson(GAMES_KEY, []).filter(g => g && g.id && g.c);
  const unlocked = new Set(readJson(UNLOCK_KEY, []).map(Number));
  const isUnlocked = id => id === 0 || unlocked.has(id);

  // Hol tart a játékos az adott keret kihívásában (legfeljebb n).
  function challengeProgress(id) {
    const ch = CHALLENGES[id];
    const champTags = c => (champions.find(x => x.id === c) || {}).tags || [];
    const pool = ch.played ? games : games.filter(g => g.w); // alapból csak a győzelmek
    let v;
    if (ch.region) v = pool.filter(g => CHAMP_REGION.get(g.c) === ch.region).length;
    else if (ch.spell) v = pool.filter(g => (g.s || []).includes(ch.spell)).length;
    else if (ch.lane) v = pool.filter(g => g.l === ch.lane).length;
    else if (ch.builds) v = pool.filter(g => ch.builds.includes(g.b)).length;
    else if (ch.uniqueBuilds) v = new Set(pool.map(g => g.b)).size;
    else if (ch.uniqueChamps) v = new Set(pool.map(g => g.c)).size;
    else if (ch.tag) v = pool.filter(g => champTags(g.c).includes(ch.tag)).length;
    else if (ch.frames) v = FRAMES.filter(f => f.id !== id && unlocked.has(f.id)).length;
    else v = pool.length;
    return Math.min(v, ch.n);
  }

  // Kihívás kerék: amíg egy régiós keret zárva van, a választóban rákattintva a champion
  // kerékre csak az adott régió championjai kerülnek (könnyebb teljesíteni a kihívást).
  // A keret feloldásakor magától kikapcsol, utána a kerék a szokásos módon működik.
  const REGION_WHEEL_KEY = 'lolSorsolo.regionWheel';
  const regionOf = id => (CHALLENGES[id] && CHALLENGES[id].region) || null;
  const canRegionWheel = id => !!regionOf(id) && !isUnlocked(id);
  let regionFrame = 0;
  try {
    const saved = Number(localStorage.getItem(REGION_WHEEL_KEY));
    if (canRegionWheel(saved)) regionFrame = saved;
  } catch { /* nem elérhető */ }
  const inRegionWheel = c => !regionFrame || CHAMP_REGION.get(c.id) === regionOf(regionFrame);

  // Keret nélkül indul; a mentett keret csak akkor marad, ha már fel van oldva.
  const DEFAULT_FRAME = 0;
  let frameId = DEFAULT_FRAME;
  try {
    const saved = Number(localStorage.getItem(FRAME_KEY));
    if (FRAMES[saved - 1] && isUnlocked(saved)) frameId = saved;
  } catch { /* nem elérhető */ }
  const currentFrame = () => FRAMES[frameId - 1] || null;

  // A keret gyűrűje ennyivel lóg rá a kerék szélére (a lyuk sugara / a kerék sugara).
  const FRAME_OVERLAP = 0.96;
  // A keretképek csak 512 pixelesek: ennél jobban nem nagyítjuk fel őket, hogy élesek maradjanak.
  const FRAME_MAX_ZOOM = 1.6;

  // A kerék köré illeszti a választott keretet. A keret mindig teljes egészében látszik:
  // a kerék mérete igazodik hozzá, hogy a díszekkel együtt elférjen a helyén és a képernyőn.
  function layoutFrame(wrap) {
    const el = wrap.querySelector('.wheel-frame');
    const frame = currentFrame();
    wrap.classList.toggle('has-frame', !!frame);
    el.hidden = !frame;
    if (!frame) {
      wrap.style.width = '';
      wrap.style.marginTop = '';
      wrap.style.marginBottom = '';
      return;
    }
    el.style.backgroundImage = `url("${frame.src}")`;
    const panel = wrap.parentElement;
    if (!panel.clientWidth) return; // rejtett kerék: majd a megjelenésekor

    // Szélességben a hasáb (mobilon a képernyő széléig), magasságban a képernyő 90%-a fér.
    const pageW = document.documentElement.clientWidth;
    const roomW = Math.min(panel.clientWidth + 24, pageW - 8);
    const roomH = window.innerHeight * 0.9;
    const halfW = Math.max(FRAME_HOLE.cx - frame.minX, frame.maxX - FRAME_HOLE.cx);
    const k = FRAME_OVERLAP / FRAME_HOLE.r; // kép-képpont → kerék-sugár arány
    const r = Math.floor(Math.min(
      220,
      roomW / 2 / (halfW * k),
      roomH / ((frame.maxY - frame.minY) * k),
      FRAME_MAX_ZOOM / k,
    ));
    const scale = r * k;
    wrap.style.width = `${r * 2}px`;
    // Csak a kép látható része (bbox) kap helyet, így az átlátszó szél nem lóg ki az oldalból.
    el.style.width = `${(frame.maxX - frame.minX) * scale}px`;
    el.style.height = `${(frame.maxY - frame.minY) * scale}px`;
    el.style.left = `${r - (FRAME_HOLE.cx - frame.minX) * scale}px`;
    el.style.top = `${r - (FRAME_HOLE.cy - frame.minY) * scale}px`;
    el.style.backgroundSize = `${512 * scale}px`;
    el.style.backgroundPosition = `${-frame.minX * scale}px ${-frame.minY * scale}px`;

    // Fölötte és alatta hely a díszeknek, hogy ne lógjanak a szűrőkre és a feliratra.
    const above = (FRAME_HOLE.cy - frame.minY) * scale - r;
    const below = (frame.maxY - FRAME_HOLE.cy) * scale - r;
    // A mutató is kilóghat felfelé (a Fényív mutatója magas torony): annak is legyen hely.
    const pointer = wrap.querySelector('.pointer');
    const pointerAbove = pointer ? -pointer.offsetTop : 0;
    wrap.style.marginTop = `${Math.max(24, above + 12, pointerAbove + 12)}px`;
    wrap.style.marginBottom = `${Math.max(0, below)}px`;
  }

  class Wheel {
    // opts: label(item), color(item, i, n), labelLimit, fontScale
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.opts = opts;
      this.items = [];
      this.rotation = 0;
      this.spinning = false;
      this.highlightIdx = -1;
      this.highlightAlpha = 0;
    }

    setItems(items) {
      this.items = items;
      this.rotation = 0;
      this.highlightIdx = -1;
      this.draw();
    }

    resize() {
      layoutFrame(this.canvas.parentElement);
      const size = this.canvas.clientWidth;
      const dpr = window.devicePixelRatio || 1;
      this.canvas.width = Math.round(size * dpr);
      this.canvas.height = Math.round(size * dpr);
      this.draw();
    }

    draw() {
      const { ctx, items, opts } = this;
      const w = this.canvas.width;
      if (!w) return;
      const r = w / 2;
      const n = items.length;
      ctx.clearRect(0, 0, w, w);

      const th = theme();
      if (!n) {
        ctx.fillStyle = th.slices[1];
        ctx.beginPath();
        ctx.arc(r, r, r, 0, Math.PI * 2);
        ctx.fill();
        return;
      }

      const seg = (Math.PI * 2) / n;
      const labeled = n <= opts.labelLimit;
      ctx.save();
      ctx.translate(r, r);
      ctx.rotate(this.rotation);

      for (let i = 0; i < n; i++) {
        // A 0. szelet a 12 óránál kezdődik.
        const start = i * seg - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, r, start, start + seg);
        ctx.closePath();
        ctx.fillStyle = opts.color(items[i], i, n);
        ctx.fill();
        if (labeled) {
          ctx.strokeStyle = window.lolThemeRgba(th.gold, 0.35);
          ctx.lineWidth = Math.max(1, w / 900);
          ctx.stroke();

          ctx.save();
          ctx.rotate(start + seg / 2);
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = th.goldLight;
          const fontSize = Math.min(w * opts.fontScale, (seg * r * 0.8) * 0.75);
          ctx.font = `600 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
          ctx.fillText(opts.label(items[i]), r * 0.93, 0, r * 0.6);
          ctx.restore();
        }
      }

      if (this.highlightIdx >= 0 && this.highlightIdx < n) {
        // A nyertes szelet felvillan és arany keretet kap.
        const start = this.highlightIdx * seg - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, r, start, start + seg);
        ctx.closePath();
        ctx.fillStyle = window.lolThemeRgba(th.goldLight, this.highlightAlpha);
        ctx.fill();
        ctx.strokeStyle = th.goldLight;
        ctx.lineWidth = Math.max(2, w / 250);
        ctx.stroke();
      }
      ctx.restore();

      // Belső arany gyűrű a gomb körül
      ctx.beginPath();
      ctx.arc(r, r, r * 0.15, 0, Math.PI * 2);
      ctx.fillStyle = th.goldDark;
      ctx.fill();
    }

    // A mutató (12 óra) alatt lévő szelet indexe.
    indexAtPointer() {
      const n = this.items.length;
      const seg = (Math.PI * 2) / n;
      return Math.min(n - 1, Math.floor(mod(-this.rotation, Math.PI * 2) / seg));
    }

    // Elindítja a pörgést, és visszaadja a (már eldöntött) nyertest.
    spin(duration, tickerEl, onDone) {
      const n = this.items.length;
      if (this.spinning || !n) return null;
      this.spinning = true;
      this.highlightIdx = -1;

      const seg = (Math.PI * 2) / n;
      const winner = randomInt(n);
      // Véletlen eltolás a szeleten belül, hogy ne mindig középen álljon meg.
      const jitter = (Math.random() - 0.5) * seg * 0.7;
      const targetMod = mod(-((winner + 0.5) * seg + jitter), Math.PI * 2);
      const startRot = this.rotation;
      const endRot = startRot + (5 + randomInt(3)) * Math.PI * 2 + mod(targetMod - startRot, Math.PI * 2);
      const t0 = performance.now();
      let lastIdx = -1;
      let done = false;
      spinSfx.start();

      const frame = (now, skipped = false) => {
        if (done) return;
        const t = skipped ? 1 : Math.min(1, (now - t0) / duration);
        const eased = 1 - Math.pow(1 - t, 4);
        this.rotation = startRot + (endRot - startRot) * eased;
        this.draw();
        // A forgás pillanatnyi sebessége (1 = indulás, 0 = megállás) a kattanásokhoz.
        const speed = Math.pow(1 - t, 3);
        const idx = this.indexAtPointer();
        if (idx !== lastIdx) {
          tickerEl.textContent = this.opts.label(this.items[idx]);
          if (lastIdx !== -1 && t < 1) spinSfx.tick(speed);
          lastIdx = idx;
        }
        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          done = true;
          this.skipSpin = null;
          this.rotation = mod(endRot, Math.PI * 2);
          this.draw();
          this.spinning = false;
          spinSfx.stop(this.opts.softChime);
          const won = this.indexAtPointer();
          this.flash(won);
          onDone(this.items[won]);
        }
      };
      this.skipSpin = () => frame(performance.now(), true);
      requestAnimationFrame(frame);
      return this.items[winner];
    }

    // Pörgés közben: azonnal a végeredményre ugrik.
    skip() {
      if (this.spinning && this.skipSpin) this.skipSpin();
    }

    // Pörgés nélkül a mutató alá forgatja és kiemeli az adott szeletet.
    pointAt(idx) {
      const n = this.items.length;
      if (idx < 0 || !n) return;
      const seg = (Math.PI * 2) / n;
      this.rotation = mod(-(idx + 0.5) * seg, Math.PI * 2);
      this.highlightIdx = idx;
      this.highlightAlpha = 0.35;
      this.draw();
    }

    flash(idx) {
      this.highlightIdx = idx;
      if (reducedMotion) {
        this.highlightAlpha = 0.35;
        this.draw();
        return;
      }
      const t0 = performance.now();
      const DURATION = 2400;
      const frame = now => {
        if (this.highlightIdx !== idx || this.spinning) return;
        const t = Math.min(1, (now - t0) / DURATION);
        // Négyszer felvillan, majd halvány kiemelésben marad.
        const pulse = (Math.sin(t * Math.PI * 8 - Math.PI / 2) + 1) / 2;
        this.highlightAlpha = 0.25 + pulse * 0.45 * (1 - t);
        this.draw();
        if (t < 1) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }
  }

  // ---------- Állapot ----------
  const $ = id => document.getElementById(id);
  const spinBtn = $('spinBtn');
  const buildSpinBtn = $('buildSpinBtn');

  let version = '';
  let champions = [];         // összes champion
  let pool = [];              // a szűrés után a keréken lévők
  let itemData = new Map();   // megvásárolható tárgyak: id -> { id, name, desc, gold }
  let bootUpgrade = new Map(); // cipő id -> fejlesztett cipő id
  let itemGroups = new Map();  // tárgy id -> az egymást kizáró csoportjai
  let editorItems = [];        // a build-javasló választható tárgyai
  let runeTrees = [];
  let spellData = new Map();
  let shardSlots = [];        // [{ label, shards: [{ id, name, desc, icon }] }]
  let currentChamp = null;
  let lane = null;
  const activeRoles = new Set(); // üres = minden champion a keréken van

  try {
    const saved = localStorage.getItem(LANE_KEY);
    if (LANE_BY_ID.has(saved)) lane = saved;
  } catch { /* nem elérhető */ }

  const champWheel = new Wheel($('wheel'), {
    label: c => c.name,
    color: (c, i, n) => {
      if (n > 40) {
        // Sok szeletnél színátmenet, hogy a forgás jól látsszon.
        return `hsl(${(i / n) * 360}, 45%, ${i % 2 ? 26 : 32}%)`;
      }
      const slices = sliceColors();
      if (i === n - 1 && n % slices.length === 1) return slices[2];
      return slices[i % slices.length];
    },
    labelLimit: 40,
    fontScale: 0.034,
    softChime: true, // a végén a champion hangja is megszólal, ezért halkabb a záróhang
  });

  const buildWheel = new Wheel($('buildWheel'), {
    label: b => b.name,
    color: b => b.color,
    labelLimit: 40,
    fontScale: 0.045,
  });

  // ---------- Adatok ----------
  async function loadData() {
    showError(null);
    $('champCount').textContent = t('count.loading');
    try {
      const versions = await fetchJson(`${DDRAGON}/api/versions.json`);
      version = versions[0];
      const data = path => `${DDRAGON}/cdn/${version}/data/${LOCALE}/${path}`;
      // A tárgyak, rúnák és varázslatok nélkül is működik a sorsolás, csak a build lesz hiányos.
      const optional = p => fetchJson(data(p)).catch(err => { console.warn(err); return null; });
      const cdragon = p => fetchJson(CDRAGON_DATA + p).catch(err => { console.warn(err); return null; });
      const [champJson, itemJson, runeJson, spellJson, perkJson, styleJson] = await Promise.all([
        fetchJson(data('champion.json')),
        optional('item.json'),
        optional('runesReforged.json'),
        optional('summoner.json'),
        cdragon('perks.json'),
        cdragon('perkstyles.json'),
      ]);
      loadShards(perkJson, styleJson);
      champions = Object.values(champJson.data)
        .map(c => ({
          id: c.id, key: c.key, name: c.name, title: c.title, tags: c.tags,
          info: c.info, partype: c.partype, range: c.stats.attackrange,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, SORT_LOCALE));
      loadItems(itemJson ? itemJson.data : {});
      runeTrees = (runeJson || []).map(t => ({
        key: t.key, name: t.name, icon: t.icon,
        slots: t.slots.map(s => s.runes.map(r => ({ key: r.key, name: r.name, icon: r.icon }))),
      }));
      spellData = new Map(Object.values(spellJson ? spellJson.data : {})
        .filter(s => s.modes.includes('CLASSIC'))
        .map(s => [s.id, { id: s.id, name: s.name }]));
      $('versionInfo').textContent = t('version', version, champions.length);
      applyFilter();
      renderLists();
      checkUnlocks();
      resumeAfterLanguageSwitch();
    } catch (err) {
      console.error(err);
      $('champCount').textContent = '';
      showError(t('error.load'));
    }
  }

  function loadItems(raw) {
    const entries = Object.entries(raw).filter(([, it]) => it.gold && it.gold.purchasable && it.maps && it.maps['11']);
    itemData = new Map(entries.map(([id, it]) => [id, {
      id: Number(id), name: it.name, desc: it.description || '', gold: it.gold.total,
    }]));
    // Fejlesztett cipő: az a tárgy, ami egyetlen (2. szintű) cipőből épül.
    const boots = new Set(entries
      .filter(([, it]) => (it.tags || []).includes('Boots') && (it.from || []).includes('1001'))
      .map(([id]) => id));
    bootUpgrade = new Map(entries
      .filter(([, it]) => it.from && it.from.length === 1 && boots.has(it.from[0]))
      .map(([id, it]) => [Number(it.from[0]), Number(id)]));

    // Egymást kizáró csoportok: melyik tárgy fájában szerepel valamelyik csoport-alapanyag.
    const components = id => {
      const found = new Set();
      const walk = i => ((raw[i] && raw[i].from) || []).forEach(f => { found.add(f); walk(f); });
      walk(id);
      return found;
    };
    itemGroups = new Map();
    const addGroup = (id, group) => itemGroups.set(id, [...(itemGroups.get(id) || []), group]);
    for (const [id] of entries) {
      const parts = components(id);
      for (const [comp, group] of Object.entries(GROUP_COMPONENTS)) {
        if (parts.has(comp)) addGroup(Number(id), group);
      }
    }
    for (const [group, ids] of Object.entries(MANUAL_GROUPS)) ids.forEach(id => addGroup(id, group));

    // A build-javasló választható tárgyai: csak végleges tárgyak (és a 2. szintű cipők),
    // alapanyagok, italok, őrök és championhoz kötött tárgyak nélkül. Kimaradnak a más
    // játékmódok tárgyai is, amiket a Riot adatai az Idézők szurdokánál is megjelölnek:
    // a 6 jegyű azonosítójú változatok (Aréna stb.) és az ARAM-os Őrző-tárgyak, amik
    // kezdő tárgynak (Lane) számítanak, de drágábbak egy valódi kezdő tárgynál.
    const STARTER_MAX_GOLD = 500;
    const bootIds = new Set([...[...boots].map(Number), ...bootUpgrade.values()]);
    const seenNames = new Set();
    editorItems = entries
      .filter(([id, it]) => (!it.into || !it.into.length || boots.has(id))
        && id.length <= 4
        && (it.tags || []).length
        && !(it.tags || []).some(t => t === 'Consumable' || t === 'Trinket')
        && !((it.tags || []).includes('Lane') && it.gold.total > STARTER_MAX_GOLD)
        && !it.requiredChampion && !it.requiredAlly && id !== '1001')
      .sort(([a], [b]) => Number(a) - Number(b))
      // A játékban van néhány azonos nevű változat (pl. jungle petek): csak egyet mutat.
      .filter(([, it]) => !seenNames.has(it.name) && seenNames.add(it.name))
      .map(([id, it]) => {
        const tags = it.tags || [];
        const has = (...t) => t.some(x => tags.includes(x));
        // Support tárgy: aranyat termel és őrszemet ad (a Viharhullám is GoldPer, de nem support).
        const kind = bootIds.has(Number(id)) ? 'boots'
          : has('GoldPer') && has('Vision') ? 'support'
            : has('Jungle') ? 'jungle'
              : has('Lane') ? 'starter' : null;
        const cats = new Set(['all']);
        if (kind === 'boots') cats.add('boots');
        if (kind === 'support' || kind === 'jungle' || kind === 'starter') cats.add('special');
        if (!kind && has('Damage', 'CriticalStrike', 'AttackSpeed', 'ArmorPenetration', 'OnHit', 'LifeSteal')) cats.add('ad');
        if (!kind && has('SpellDamage', 'MagicPenetration')) cats.add('ap');
        if (!kind && has('Armor', 'SpellBlock', 'MagicResist', 'Health')) cats.add('def');
        return { id: Number(id), name: it.name, kind, cats };
      })
      .sort((a, b) => a.name.localeCompare(b.name, SORT_LOCALE));
  }

  function loadShards(perks, styles) {
    if (!perks || !styles || !styles.styles || !styles.styles.length) return;
    const byId = new Map(perks.map(p => [p.id, p]));
    const strip = html => html.replace(/<[^>]+>/g, '').trim();
    shardSlots = styles.styles[0].slots
      .filter(s => s.type === 'kStatMod')
      .map(s => ({
        label: s.slotLabel,
        shards: s.perks.map(id => byId.get(id)).filter(Boolean).map(p => ({
          id: p.id,
          name: p.name,
          desc: strip(p.shortDesc),
          icon: CDRAGON_ASSETS + p.iconPath.replace('/lol-game-data/assets/', '').toLowerCase(),
        })),
      }));
  }

  async function fetchJson(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status} – ${url}`);
    return res.json();
  }

  const iconUrl = id => `${DDRAGON}/cdn/${version}/img/champion/${id}.png`;
  const splashUrl = id => `${DDRAGON}/cdn/img/champion/splash/${id}_0.jpg`;
  const itemIconUrl = id => `${DDRAGON}/cdn/${version}/img/item/${id}.png`;
  const spellIconUrl = id => `${DDRAGON}/cdn/${version}/img/spell/${id}.png`;
  const runeIconUrl = icon => `${DDRAGON}/cdn/img/${icon}`;
  const laneIconUrl = l => `${LANE_ICON_BASE}icon-position-${l.icon}.png`;

  function showError(message) {
    $('errorBox').hidden = !message;
    $('errorText').textContent = message || '';
  }

  // ---------- Lane és szűrés ----------
  function renderLaneButtons() {
    const wrap = $('laneButtons');
    for (const l of LANES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lane-btn';
      btn.dataset.lane = l.id;
      btn.setAttribute('aria-pressed', String(lane === l.id));
      const img = document.createElement('img');
      img.src = laneIconUrl(l);
      img.alt = '';
      const span = document.createElement('span');
      span.textContent = l.label;
      btn.append(img, span);
      btn.addEventListener('click', () => {
        if (champWheel.spinning) return;
        setLane(l.id);
      });
      wrap.appendChild(btn);
    }
    $('laneButtons').classList.toggle('has-selection', !!lane);
  }

  function setLane(laneId) {
    lane = laneId;
    try { localStorage.setItem(LANE_KEY, lane); } catch { /* nem elérhető */ }
    document.querySelectorAll('.lane-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lane === lane)));
    $('searchHint').textContent = '';
    applyFilter();
  }

  function renderRoleButtons() {
    const wrap = $('roleButtons');
    for (const role of ROLES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'role-btn';
      btn.title = role.label;
      btn.setAttribute('aria-label', role.label);
      btn.setAttribute('aria-pressed', 'false');
      const img = document.createElement('img');
      img.src = `${ROLE_ICON_BASE}role-icon-${role.tag.toLowerCase()}.png`;
      img.alt = '';
      // Ha az ikon nem tölt be, a szerepkör neve jelenik meg helyette.
      img.addEventListener('error', () => { btn.classList.add('no-icon'); btn.textContent = role.label; });
      btn.appendChild(img);
      btn.addEventListener('click', () => {
        if (champWheel.spinning) return;
        if (activeRoles.has(role.tag)) activeRoles.delete(role.tag);
        else activeRoles.add(role.tag);
        btn.setAttribute('aria-pressed', String(activeRoles.has(role.tag)));
        applyFilter();
      });
      wrap.appendChild(btn);
    }
  }

  function applyFilter() {
    $('roleButtons').classList.toggle('has-selection', activeRoles.size > 0);
    const bans = lane ? LANE_BANS[lane] : new Set();
    // Kihívás keréknél csak az adott régió championjai.
    const candidates = champions.filter(inRegionWheel);
    const playable = candidates.filter(c => !bans.has(c.id));
    const banned = candidates.filter(c => bans.has(c.id));
    updateRegionBanner();
    let labels = '';
    if (activeRoles.size === 0) {
      pool = playable;
    } else {
      pool = playable.filter(c => c.tags.some(tag => activeRoles.has(tag)));
      labels = ROLES.filter(r => activeRoles.has(r.tag)).map(r => r.label).join(', ');
    }
    const countEl = $('champCount');
    countEl.replaceChildren(t('count.wheel', pool.length, labels));
    if (banned.length) countEl.append(' · ', banNoteEl(banned, LANE_BY_ID.get(lane).label));
    champWheel.setItems(pool);
    updateSpinState();
  }

  // A kihívás kerék sávja a kerék fölött: melyik régió, és hol tart a kihívás.
  function updateRegionBanner() {
    const box = $('regionWheel');
    const f = regionFrame && FRAMES[regionFrame - 1];
    box.hidden = !f;
    if (!f) return;
    $('regionWheelImg').src = f.src;
    $('regionWheelTitle').textContent = t('region.title', frameName(f));
    $('regionWheelDesc').textContent = t('region.desc', challengeText(f.id), challengeProgress(f.id), CHALLENGES[f.id].n);
  }

  // Kihívás kerék be- (keret azonosító) vagy kikapcsolása (0).
  function setRegionWheel(id) {
    if (champWheel.spinning || buildWheel.spinning) return;
    regionFrame = canRegionWheel(id) ? id : 0;
    try { localStorage.setItem(REGION_WHEEL_KEY, String(regionFrame)); } catch { /* nem elérhető */ }
    // Build-sorsolás után is: vissza a champion kerékhez (mint az „Új champion” gombnál),
    // hogy a kihívás kerék rögtön pörgethető legyen.
    if (regionFrame && !$('buildStage').hidden) leaveBuildStage();
    applyFilter();
    if (regionFrame) $('regionWheel').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
  }

  // "X kizárva…" felirat: ha fölé viszik az egeret (vagy rákoppintanak), felugrik a lista
  // az adott lane-en kitiltott championokról.
  function banNoteEl(banned, laneLabel) {
    const note = textEl('span', t('count.banned', banned.length, laneLabel), 'ban-note');
    note.tabIndex = 0;
    note.setAttribute('aria-describedby', 'banPop');
    const pop = document.createElement('span');
    pop.className = 'ban-pop';
    pop.id = 'banPop';
    pop.setAttribute('role', 'tooltip');
    const box = document.createElement('span');
    box.className = 'ban-box';
    const list = document.createElement('span');
    list.className = 'ban-list';
    list.append(...banned.map(c => {
      const item = document.createElement('span');
      item.className = 'ban-champ';
      const img = document.createElement('img');
      img.src = iconUrl(c.id);
      img.alt = '';
      img.loading = 'lazy';
      item.append(img, textEl('span', c.name));
      return item;
    }));
    box.append(textEl('strong', t('ban.title', laneLabel, banned.length)), list);
    pop.appendChild(box);
    note.appendChild(pop);
    return note;
  }

  function updateSpinState() {
    $('laneButtons').classList.toggle('has-selection', !!lane);
    spinBtn.disabled = !champWheel.spinning && (pool.length === 0 || !lane);
    if (!champWheel.spinning) {
      $('ticker').textContent = lane ? ' ' : t('ticker.needLane');
    }
  }

  function setPickersDisabled(disabled) {
    document.querySelectorAll('.role-btn, .lane-btn, #champSearch').forEach(b => { b.disabled = disabled; });
  }

  // ---------- Champion választás név alapján ----------
  // Kisbetűs, ékezet- és írásjelmentes alak, hogy pl. a „kaisa” is megtalálja Kai'Sát.
  const normalize = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
  const SUGGEST_MAX = 8;
  let suggestions = [];
  let suggestIdx = -1;

  function updateSuggestions() {
    const input = $('champSearch');
    const list = $('champSuggest');
    const q = normalize(input.value);
    if (!q) {
      hideSuggestions();
      return;
    }
    suggestions = champions
      .map(c => ({ c, name: normalize(c.name), id: normalize(c.id) }))
      .filter(x => x.name.includes(q) || x.id.includes(q))
      // Előre azok, akiknek a neve a beírt szöveggel kezdődik.
      .sort((a, b) => (b.name.startsWith(q) - a.name.startsWith(q)) || a.c.name.localeCompare(b.c.name, SORT_LOCALE))
      .slice(0, SUGGEST_MAX)
      .map(x => x.c);
    // Az első kiválasztható (a lane-en nem tiltott) champion van kijelölve.
    suggestIdx = suggestions.findIndex(c => !isLaneBanned(c));
    if (suggestIdx < 0 && suggestions.length) suggestIdx = 0;

    if (!suggestions.length) {
      list.replaceChildren(textEl('li', t('search.none'), 'suggest-empty'));
    } else {
      list.replaceChildren(...suggestions.map((c, i) => {
        const li = document.createElement('li');
        li.id = `suggest-${i}`;
        li.setAttribute('role', 'option');
        const locked = isLaneBanned(c);
        const img = document.createElement('img');
        img.src = iconUrl(c.id);
        img.alt = '';
        const text = document.createElement('div');
        // A választott lane-en tiltott champion lezárva jelenik meg, és nem választható ki.
        text.append(textEl('span', c.name), textEl('small', locked ? t('search.locked', LANE_BY_ID.get(lane).label) : c.title));
        li.append(img, text);
        if (locked) {
          li.classList.add('is-locked');
          li.setAttribute('aria-disabled', 'true');
          const lock = document.createElement('span');
          lock.className = 'suggest-lock';
          lock.setAttribute('aria-hidden', 'true');
          lock.innerHTML = '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
          li.appendChild(lock);
        }
        // mousedown, hogy a mező elhagyása (blur) előtt fusson le.
        li.addEventListener('mousedown', e => {
          e.preventDefault();
          pickChampion(c);
        });
        return li;
      }));
    }
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    highlightSuggestion();
  }

  function highlightSuggestion() {
    const input = $('champSearch');
    $('champSuggest').querySelectorAll('[role="option"]').forEach((li, i) => {
      li.setAttribute('aria-selected', String(i === suggestIdx));
      if (i === suggestIdx) li.scrollIntoView({ block: 'nearest' });
    });
    if (suggestIdx >= 0) input.setAttribute('aria-activedescendant', `suggest-${suggestIdx}`);
    else input.removeAttribute('aria-activedescendant');
  }

  function hideSuggestions() {
    $('champSuggest').hidden = true;
    $('champSearch').setAttribute('aria-expanded', 'false');
    $('champSearch').removeAttribute('aria-activedescendant');
    suggestions = [];
    suggestIdx = -1;
  }

  function onSearchKey(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if ($('champSuggest').hidden) updateSuggestions();
      if (!suggestions.length) return;
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      suggestIdx = (suggestIdx + step + suggestions.length) % suggestions.length;
      highlightSuggestion();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (suggestions[suggestIdx]) pickChampion(suggestions[suggestIdx]);
    } else if (e.key === 'Escape') {
      hideSuggestions();
    }
  }

  // A választott lane-en kizárt champion (LANE_BANS)?
  const isLaneBanned = c => !!lane && LANE_BANS[lane].has(c.id);

  // A champion kerék kimarad: a választott championnal rögtön a build kerék jön.
  function pickChampion(champ) {
    if (champWheel.spinning) return;
    if (!lane) {
      $('searchHint').textContent = t('search.needLane');
      return;
    }
    if (isLaneBanned(champ)) {
      $('searchHint').textContent = t('search.lockedHint', champ.name, LANE_BY_ID.get(lane).label);
      return;
    }
    $('champSearch').value = '';
    $('searchHint').textContent = '';
    hideSuggestions();
    $('champSearch').blur();
    preloadSounds(champ);
    playSounds();
    enterBuildStage(champ);
    addChampionEntry(champ.id, lane);
  }

  // ---------- Champion sorsolás ----------
  // Pörgés közben a középső gomb a kihagyás gombja.
  function setSkipMode(btn, on) {
    btn.textContent = on ? t('skip') : t('spin');
    btn.classList.toggle('is-skip', on);
    btn.setAttribute('aria-label', on ? t('skip.aria') : t('spin.aria'));
  }

  function spinChampion() {
    if (champWheel.spinning) {
      champWheel.skip();
      return;
    }
    if (!lane) return;
    const winner = champWheel.spin(CHAMP_SPIN_MS, $('ticker'), champ => {
      setSkipMode(spinBtn, false);
      setPickersDisabled(false);
      playSounds();
      burstFromWheel(champWheel.canvas);
      showReveal({
        label: t('reveal.champ', LANE_BY_ID.get(lane).label),
        name: champ.name,
        title: champ.title,
        splash: splashUrl(champ.id),
      });
      enterBuildStage(champ);
      addChampionEntry(champ.id, lane);
    });
    if (!winner) return;
    setSkipMode(spinBtn, true);
    setPickersDisabled(true);
    preloadSounds(winner);
  }

  function enterBuildStage(champ) {
    currentChamp = champ;
    const l = LANE_BY_ID.get(lane);
    $('bannerIcon').src = iconUrl(champ.id);
    $('bannerName').textContent = champ.name;
    $('bannerTitle').textContent = champ.title;
    $('bannerTags').replaceChildren(laneTagEl(l), ...champ.tags.map(t => tagEl(ROLE_LABEL[t] || t)));
    const banner = $('champBanner');
    banner.style.setProperty('--splash', `url("${splashUrl(champ.id)}")`);
    banner.hidden = false;

    $('champStage').hidden = true;
    $('buildStage').hidden = false;
    $('buildResult').hidden = false;
    $('buildPlaceholder').hidden = false;
    $('buildCard').hidden = true;
    $('buildTicker').innerHTML = '&nbsp;';

    const builds = buildsFor(champ, lane);
    $('buildCount').textContent = t('build.count', builds.length, champ.name, l.label);
    buildWheel.resize();
    buildWheel.setItems(builds);
    window.scrollTo({ top: 0 });
  }

  function leaveBuildStage() {
    if (buildWheel.spinning) return;
    currentChamp = null;
    currentEntryId = null;
    renderLists();
    $('champBanner').hidden = true;
    $('buildStage').hidden = true;
    $('buildResult').hidden = true;
    $('champStage').hidden = false;
    champWheel.resize();
    updateSpinState();
  }

  // ---------- Build sorsolás ----------
  function spinBuild() {
    if (buildWheel.spinning) {
      buildWheel.skip();
      return;
    }
    const champ = currentChamp;
    const laneId = lane;
    const winner = buildWheel.spin(BUILD_SPIN_MS, $('buildTicker'), build => {
      setSkipMode(buildSpinBtn, false);
      $('newChampBtn').disabled = false;
      const full = makeFullBuild(champ, build, laneId);
      const split = splitItems(full);
      burstFromWheel(buildWheel.canvas);
      const extras = [
        ...full.spells.map(s => ({ src: spellIconUrl(s.id), alt: s.name })),
        ...(full.runes ? [{ src: runeIconUrl(full.runes.keystone.icon), alt: full.runes.keystone.name, rune: true }] : []),
      ];
      showReveal({
        label: `Fun build · ${champ.name} · ${full.lane.label}`,
        name: build.name,
        title: build.desc,
        icons: [...split.special, ...split.core].map(it => ({ src: itemIconUrl(it.id), alt: it.name })),
        extras,
      });
      showBuildCard(full);
      addBuildEntry(champ.id, laneId, full);
    });
    if (!winner) return;
    setSkipMode(buildSpinBtn, true);
    $('newChampBtn').disabled = true;
  }

  function showBuildCard(full) {
    const { build } = full;
    $('buildPlaceholder').hidden = true;
    const card = $('buildCard');
    card.hidden = false;
    card.style.setProperty('--build-color', build.color);
    $('buildName').textContent = build.name;
    $('buildDesc').textContent = build.desc;

    $('buildSpells').replaceChildren(...full.spells.map(s => iconWithLabel(spellIconUrl(s.id), s.name, 'spell')));

    // Képességsorrend: a három alapképesség maxolási sorrendje nyilakkal, az R a végén
    // (azt a játék csak a 6., 11. és 16. szinten engedi fejleszteni).
    const order = currentChamp && skillOrderFor(currentChamp.id, build);
    $('buildSkillsWrap').hidden = !order;
    if (order) {
      const keys = [...order, 'R'];
      const row = $('buildSkills');
      row.setAttribute('aria-label', t('skills.aria', keys.join(' → ')));
      row.replaceChildren(...keys.flatMap((k, i) => {
        const key = textEl('span', k, `skill-key${k === 'R' ? ' is-ult' : ''}`);
        key.setAttribute('aria-hidden', 'true');
        if (!i) return [key];
        const arrow = textEl('span', '→', 'skill-arrow');
        arrow.setAttribute('aria-hidden', 'true');
        return [arrow, key];
      }));
    }

    const runesEl = $('buildRunes');
    if (full.runes) {
      const { primary, keystone, primaryRunes, secondary, secondaryRunes } = full.runes;
      runesEl.replaceChildren(
        runeTreeEl(primary, [keystone, ...primaryRunes], true),
        runeTreeEl(secondary, secondaryRunes, false),
      );
      if (full.shards.length) runesEl.appendChild(shardListEl(full.shards));
    } else {
      runesEl.replaceChildren(textEl('p', t('runes.na'), 'muted'));
    }

    const { special, core } = splitItems(full);
    const list = [...special, ...core];
    $('buildItems').replaceChildren(...list.map((it, i) => {
      const li = itemLi(it, it.note ? t(`note.${noteKey(it.note)}`) : '');
      // A speciális tárgyak (kezdő pet, support tárgy, cipő) szaggatott vonallal elválasztva, felül.
      if (i === special.length - 1 && core.length) li.className = 'special-last';
      return li;
    }));
    if (!list.length) $('buildItems').replaceChildren(textEl('li', t('items.na'), 'muted'));
    // +1 csere opció a lista alatt, külön.
    $('buildAltWrap').hidden = !full.alt;
    $('buildAlt').replaceChildren(...(full.alt ? [itemLi(full.alt, t('alt.note'))] : []));
    dropStaleTip();

    card.classList.remove('pop');
    void card.offsetWidth;
    card.classList.add('pop');
  }

  // Egy tárgy sora a build kártyán (ikon, név, megjegyzés); a tooltip a data-item-id alapján jön.
  function itemLi(it, note) {
    const li = document.createElement('li');
    li.dataset.itemId = it.id;
    li.tabIndex = 0;
    const img = document.createElement('img');
    img.src = itemIconUrl(it.id);
    img.alt = '';
    const text = document.createElement('div');
    text.appendChild(textEl('span', it.name));
    if (note) text.appendChild(textEl('small', note));
    li.append(img, text);
    return li;
  }

  // Speciális tárgyak (megjegyzéssel jelölve) és a többi tárgy vásárlási sorrendben.
  function splitItems(full) {
    const all = [...(full.starter ? [full.starter] : []), ...full.items];
    return { special: all.filter(it => it.note), core: all.filter(it => !it.note) };
  }

  function runeTreeEl(tree, runes, isPrimary) {
    const wrap = document.createElement('div');
    wrap.className = `rune-tree${isPrimary ? ' primary' : ''}`;
    const head = document.createElement('div');
    head.className = 'rune-tree-head';
    const treeIcon = document.createElement('img');
    treeIcon.src = runeIconUrl(tree.icon);
    treeIcon.alt = '';
    head.append(treeIcon, textEl('span', tree.name));
    const row = document.createElement('div');
    row.className = 'rune-row';
    runes.forEach((r, i) => {
      const img = document.createElement('img');
      img.src = runeIconUrl(r.icon);
      img.alt = r.name;
      img.title = r.name;
      if (isPrimary && i === 0) img.className = 'keystone';
      row.appendChild(img);
    });
    wrap.append(head, row);
    if (isPrimary) wrap.appendChild(textEl('p', runes[0].name, 'keystone-name'));
    return wrap;
  }

  function shardListEl(shards) {
    const wrap = document.createElement('div');
    wrap.className = 'rune-tree';
    const head = document.createElement('div');
    head.className = 'rune-tree-head';
    head.appendChild(textEl('span', t('sec.shards')));
    const row = document.createElement('div');
    row.className = 'rune-row shard-row';
    for (const s of shards) {
      const img = document.createElement('img');
      img.src = s.icon;
      img.alt = s.name;
      img.title = `${s.name} (${s.desc})`;
      row.appendChild(img);
    }
    wrap.append(head, row);
    return wrap;
  }

  function iconWithLabel(src, label, cls) {
    const div = document.createElement('div');
    div.className = cls;
    const img = document.createElement('img');
    img.src = src;
    img.alt = '';
    div.append(img, textEl('span', label));
    return div;
  }

  function textEl(tag, text, cls) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }

  function tagEl(text) {
    return textEl('span', text, 'tag');
  }

  function laneTagEl(l) {
    const span = tagEl(l.label);
    span.classList.add('lane-tag');
    const img = document.createElement('img');
    img.src = laneIconUrl(l);
    img.alt = '';
    span.prepend(img);
    return span;
  }

  // ---------- Hangok ----------
  const voice = new Audio();
  const sfx = new Audio();
  voice.preload = 'auto';
  sfx.preload = 'auto';

  let soundOn = true;
  let volume = 1; // 0–1, a csúszka állása
  try {
    soundOn = localStorage.getItem(SOUND_KEY) !== 'off';
    const saved = Number(localStorage.getItem(VOLUME_KEY));
    if (localStorage.getItem(VOLUME_KEY) !== null && saved >= 0 && saved <= 1) volume = saved;
  } catch { /* nem elérhető */ }

  function updateSoundBtn() {
    const btn = $('soundBtn');
    const audible = soundOn && volume > 0;
    btn.setAttribute('aria-pressed', String(soundOn));
    btn.title = soundOn ? t('sound.off') : t('sound.on');
    btn.setAttribute('aria-label', btn.title);
    $('soundOnIcon').hidden = !audible;
    $('soundOffIcon').hidden = audible;
    $('volumeSlider').value = String(Math.round(volume * 100));
    $('volumeValue').textContent = `${Math.round(volume * 100)}%`;
  }

  // Az effekthang mindig halkabb a champion hangjánál, a csúszka mindkettőt arányosan állítja.
  function applyVolume() {
    sfx.volume = 0.45 * volume;
    voice.volume = volume;
    spinSfx.sync();
  }

  function setVolume(percent) {
    volume = Math.min(1, Math.max(0, percent / 100));
    // Ha némítva volt, a csúszka elhúzása visszakapcsolja a hangot.
    if (volume > 0 && !soundOn) {
      soundOn = true;
      try { localStorage.setItem(SOUND_KEY, 'on'); } catch { /* nem elérhető */ }
    }
    try { localStorage.setItem(VOLUME_KEY, String(volume)); } catch { /* nem elérhető */ }
    applyVolume();
    updateSoundBtn();
  }

  function preloadSounds(champ) {
    voice.src = `${CDRAGON_AUDIO}champion-choose-vo/${champ.key}.ogg`;
    sfx.src = `${CDRAGON_AUDIO}champion-sfx-audios/${champ.key}.ogg`;
    voice.load();
    sfx.load();
  }

  function playSounds() {
    if (!soundOn) return;
    // Mint a champion-választásnál: a champion saját effekthangja és alatta a hangja.
    applyVolume();
    sfx.currentTime = 0;
    voice.currentTime = 0;
    sfx.play().catch(() => {});
    voice.play().catch(() => {});
  }

  function stopSounds() {
    voice.pause();
    sfx.pause();
  }

  // A kerekek hangja: a League kliens eredeti champion-választó hangjai (CommunityDragon).
  // Induláskor az ARAM újrasorsolás (kocka) hangja, minden szeletnél a champion-rácson
  // kattintás hangja, megálláskor a „Kiválasztás” (lock-in) gomb hangja.
  const spinSfx = (() => {
    const CS_SOUNDS = `${CDRAGON}rcp-fe-lol-champ-select/global/default/sounds/`;
    const FILES = {
      start: 'sfx-cs-button-reroll-click.ogg',
      tick: 'sfx-cs-button-thumbnail-click.ogg',
      lockin: 'sfx-cs-lockin-button-click.ogg',
    };
    const buffers = {};
    let ctx = null;
    let master = null;
    let spinning = false;
    let lastTick = 0;
    let lastTickSrc = null;
    let startSrc = null;

    const level = () => (soundOn ? volume : 0);

    // Előre letölti és dekódolja a hangokat (OfflineAudioContext: nem kell hozzá kattintás).
    (function preload() {
      const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!OAC) return;
      const decoder = new OAC(1, 1, 44100);
      Object.entries(FILES).forEach(([name, file]) => {
        fetch(CS_SOUNDS + file)
          .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
          .then(data => decoder.decodeAudioData(data))
          .then(buf => { buffers[name] = buf; })
          .catch(() => { /* hang nélkül is működik */ });
      });
    })();

    function ensure() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = level();
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }

    // Lejátszik egy hangot; `fadeAfter` mp után gyorsan elhalkítja (a sűrű kattanásoknál).
    function play(name, gain, fadeAfter = 0, rate = 1) {
      const buf = buffers[name];
      if (!ctx || !buf) return null;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      src.buffer = buf;
      src.playbackRate.value = rate;
      g.gain.setValueAtTime(gain, now);
      src.connect(g).connect(master);
      src.start(now);
      if (fadeAfter) {
        g.gain.setValueAtTime(gain, now + fadeAfter);
        g.gain.exponentialRampToValueAtTime(0.0001, now + fadeAfter + 0.08);
        src.stop(now + fadeAfter + 0.1);
      }
      src.gainNode = g;
      return src;
    }

    function fadeOut(src) {
      if (!src) return;
      const now = ctx.currentTime;
      try {
        src.gainNode.gain.cancelScheduledValues(now);
        src.gainNode.gain.setTargetAtTime(0.0001, now, 0.03);
        src.stop(now + 0.2);
      } catch { /* már leállt */ }
    }

    function start() {
      spinning = true;
      lastTick = 0;
      if (!soundOn || !ensure()) return;
      startSrc = play('start', 0.8);
    }

    // Champion-rács kattanás, amikor egy új szelet ér a mutató alá.
    function tick(speed) {
      if (!spinning || !ctx) return;
      const now = ctx.currentTime;
      if (now - lastTick < 0.06) return; // gyors pörgésnél ne folyjon össze
      lastTick = now;
      // Gyorsan rövid, lassulva egyre tovább cseng; az előzőt elhalkítja.
      fadeOut(lastTickSrc);
      lastTickSrc = play('tick', 0.55 + 0.35 * (1 - speed), 0.08 + 0.35 * (1 - speed), 0.98 + Math.random() * 0.06);
    }

    // Megállás: lock-in hang, mint a champion választás véglegesítésekor.
    function stop(soft) {
      spinning = false;
      if (!ctx) return;
      fadeOut(lastTickSrc);
      lastTickSrc = null;
      fadeOut(startSrc);
      startSrc = null;
      if (!soundOn) return;
      play('lockin', soft ? 0.8 : 1);
    }

    // Hangerő / némítás változásakor.
    function sync() {
      if (master) master.gain.setTargetAtTime(level(), ctx.currentTime, 0.02);
    }

    // Keret feloldása: a lock-in hang, amikor kinyílik a lakat.
    function unlock() {
      if (!soundOn || !ensure()) return;
      play('lockin', 1);
    }

    return { start, tick, stop, sync, unlock };
  })();

  // ---------- Keretválasztó (bal felül) ----------
  const frameBtn = $('frameBtn');
  const framePop = $('framePop');
  const NO_FRAME_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6 18L18 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  const frameName = f => (f ? t('frame.name', f.level) : t('frame.none'));

  // A „Keret” gombon a keret logója látszik a téma ikonja helyett. Régiós keretnél a régió
  // játékbeli címere:
  // a kliens régió-idézői ikonjai (CommunityDragon profile-icons, a régió neve → ikon id).
  // A Bilgewater idézői ikonja tűzvörös, nem illett a témához: helyette a játék fehér
  // Bilgewater-címeréből (region_icon_bilgewater) színezett saját kép (bilgewater-logo.png).
  const REGION_LOGOS = {
    piltover: 1448, zaun: 1449, 'shadow-isles': 3554, shurima: 3555, 'mount-targon': 3551,
    freljord: 3556, ionia: 3382, bilgewater: 'bilgewater-logo.png', noxus: 3368, void: 3369,
  };
  // A régió nélküli keretek logói: a régiós címerek stílusában generált saját képek
  // (a keret anyagaival és színeivel), a keret sorszáma → fájl.
  const FRAME_LOGOS = {
    3: 'hextech-logo.png', 4: 'tuz-logo.png', 5: 'fenyiv-logo.png', 6: 'atitatott-logo.png',
    10: 'hoditok-logo.png', 12: 'csatagep-logo.png', 15: 'runa-logo.png', 17: 'egi-logo.png',
    18: 'kerekerdo-logo.png', 20: 'verhold-logo.png', 21: 'orokkevalo-logo.png',
  };
  const frameLogo = id => {
    const icon = FRAME_LOGOS[id] || REGION_LOGOS[regionOf(id)];
    if (typeof icon === 'string') return icon;
    return icon ? `${CDRAGON}rcp-be-lol-game-data/global/default/v1/profile-icons/${icon}.jpg` : null;
  };

  function updateFrameBtn() {
    const f = currentFrame();
    const img = $('frameBtnImg');
    img.hidden = !f;
    if (f) img.src = f.src;
    $('frameBtnNone').hidden = !!f;
    const logo = f && frameLogo(f.id);
    frameBtn.classList.toggle('has-logo', !!logo);
    if (logo) frameBtn.style.setProperty('--frame-logo', `url("${logo}")`);
    else frameBtn.style.removeProperty('--frame-logo');
    frameBtn.title = `${t('frame.title')}: ${frameName(f)}`;
    frameBtn.setAttribute('aria-label', frameBtn.title);
    $('frameList').querySelectorAll('.frame-opt').forEach(b => {
      b.setAttribute('aria-checked', String(Number(b.dataset.frame) === frameId));
    });
  }

  const LOCK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>';

  // A kihívás szövege (a Tűz keretnél a Gyújtás neve a választott nyelven).
  const challengeText = id => {
    const spell = CHALLENGES[id].spell && spellData.get(CHALLENGES[id].spell);
    return t(`ch.${id}`, CHALLENGES[id].n, spell ? spell.name : '');
  };

  // A lista minden megnyitáskor újraépül, hogy a haladás friss legyen
  // (a keretek képeit a böngésző már a gyorsítótárból adja).
  function renderFrameOptions() {
    const opts = [null, ...FRAMES].map(f => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'frame-opt';
      b.setAttribute('role', 'radio');
      b.dataset.frame = f ? f.id : 0;
      const locked = f && !isUnlocked(f.id);
      const pic = document.createElement('span');
      pic.className = 'frame-opt-pic';
      if (f) {
        const img = new Image();
        img.alt = '';
        img.src = f.src;
        pic.append(img);
      } else {
        pic.innerHTML = NO_FRAME_ICON;
      }
      b.append(pic, textEl('span', frameName(f), 'frame-opt-name'));
      if (f) {
        const done = challengeProgress(f.id);
        const need = CHALLENGES[f.id].n;
        b.append(textEl('span', challengeText(f.id), 'frame-opt-ch'));
        if (locked) {
          b.classList.add('is-locked');
          // Zárt régiós keret: rákattintva bekapcsol a kihívás kereke.
          if (canRegionWheel(f.id)) {
            b.classList.add('is-region');
            b.classList.toggle('is-region-on', regionFrame === f.id);
            b.append(textEl('span', regionFrame === f.id ? t('region.on') : t('region.hint'), 'frame-opt-region'));
          } else {
            b.setAttribute('aria-disabled', 'true');
          }
          const lock = document.createElement('span');
          lock.className = 'frame-lock';
          lock.innerHTML = LOCK_ICON;
          pic.append(lock);
          const bar = document.createElement('span');
          bar.className = 'frame-progress';
          bar.style.setProperty('--p', `${(done / need) * 100}%`);
          bar.append(textEl('span', `${done}/${need}`));
          b.append(bar);
        } else {
          b.append(textEl('span', `✓ ${t('frame.unlocked')}`, 'frame-opt-done'));
        }
        b.title = `${frameName(f)} – ${challengeText(f.id)}${locked ? ` (${done}/${need})` : ''}`;
      }
      return b;
    });
    $('frameList').replaceChildren(...opts);
    $('frameInfo').textContent = t('frame.info', unlocked.size, FRAMES.length, games.length);
  }

  function setFramePop(open) {
    if (open) renderFrameOptions();
    framePop.hidden = !open;
    frameBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      updateFrameBtn();
      const sel = $('frameList').querySelector('[aria-checked="true"]');
      if (sel) sel.focus();
    }
  }

  function setFrame(id) {
    if (!isUnlocked(id)) return; // zárt keret: előbb a kihívást kell teljesíteni
    frameId = id;
    try { localStorage.setItem(FRAME_KEY, String(id)); } catch { /* nem elérhető */ }
    window.applyLolTheme(id); // a keret színvilága az egész oldalra
    updateFrameBtn();
    champWheel.resize();
    buildWheel.resize();
  }

  // ---------- Meccsek rögzítése és a keretek feloldása ----------
  const writeGames = () => { try { localStorage.setItem(GAMES_KEY, JSON.stringify(games)); } catch { /* nem elérhető */ } };
  const writeUnlocked = () => { try { localStorage.setItem(UNLOCK_KEY, JSON.stringify([...unlocked])); } catch { /* nem elérhető */ } };

  // Új keret feloldása: teljes képernyős animáció. A lakat kinyílik és lehull, a keret
  // szürkéből színessé válik a saját témaszínében (style.css: „Feloldási animáció”).
  // Ha egyszerre több keret oldódik fel, egymás után jönnek.
  const UNLOCK_POP_MS = 1550; // ekkor nyílik ki a lakat (a CSS időzítéséhez igazítva)
  const unlockQueue = [];
  let unlockShown = null;

  function queueUnlocks(frames) {
    unlockQueue.push(...frames);
    if (!unlockShown) showNextUnlock();
  }

  function showNextUnlock() {
    const f = unlockQueue.shift();
    if (!f) return;
    unlockShown = f;
    hideItemTip();
    setFramePop(false);
    const el = $('unlock');
    const p = window.lolThemePalette(f.id);
    el.style.setProperty('--u-gold', p.gold);
    el.style.setProperty('--u-light', p.goldLight);
    el.style.setProperty('--u-accent', p.accent);
    $('unlockImg').src = f.src;
    $('unlockTitle').textContent = frameName(f);
    $('unlockCh').textContent = `✓ ${challengeText(f.id)}`;
    el.hidden = false;
    el.classList.remove('play');
    void el.offsetWidth; // újraindítja az animációt
    el.classList.add('play');
    document.body.classList.add('no-scroll');
    setTimeout(() => {
      if (unlockShown !== f) return;
      spinSfx.unlock();
      const r = $('unlockImg').getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height * 0.47, 140, 12);
    }, reducedMotion ? 0 : UNLOCK_POP_MS);
    setTimeout(() => { if (unlockShown === f) $('unlockUse').focus(); }, reducedMotion ? 0 : 2600);
  }

  function closeUnlock(use) {
    const f = unlockShown;
    if (!f) return;
    unlockShown = null;
    const el = $('unlock');
    el.hidden = true;
    el.classList.remove('play');
    document.body.classList.remove('no-scroll');
    if (use) setFrame(f.id);
    setTimeout(showNextUnlock, 300);
  }

  // Feloldja azokat a kereteket, amelyek kihívása teljesült. Kétszer fut végig, mert az
  // Örökkévaló keret a többi feloldásától függ.
  function checkUnlocks() {
    if (!champions.length) return; // az orgyilkos kihívásnak kellenek a champion adatok
    const fresh = [];
    for (let pass = 0; pass < 2; pass++) {
      for (const f of FRAMES) {
        if (!unlocked.has(f.id) && challengeProgress(f.id) >= CHALLENGES[f.id].n) {
          unlocked.add(f.id);
          fresh.push(f);
        }
      }
    }
    if (!fresh.length) return;
    writeUnlocked();
    // Feloldás után a kihívás kerék kikapcsol, a kerék a szokásos módon működik tovább.
    if (regionFrame && unlocked.has(regionFrame)) setRegionWheel(0);
    else updateRegionBanner();
    queueUnlocks(fresh);
  }

  // A build kártyán: a látható build meccsének eredménye. Egy buildhez egy eredmény
  // tartozik, és a rögzítés végleges (nem vonható vissza, nem írható át).
  function recordGame(win) {
    const entry = history.find(e => e.id === currentEntryId) || favorites.find(e => e.id === currentEntryId);
    if (!entry || !entry.b || !entry.full) return;
    if (games.some(g => g.id === entry.id)) return;
    games.push({ id: entry.id, c: entry.c, l: entry.l, b: entry.b, s: entry.full.spells, w: win, t: Date.now() });
    writeGames();
    renderLists();
    updateRegionBanner();
    checkUnlocks();
  }

  // ---------- Effektek ----------
  const fxCanvas = $('fx');
  const fx = fxCanvas.getContext('2d');
  let particles = [];
  let fxRunning = false;
  // A részecskék a kerettéma fém- és drágakőszíneit használják.
  const particleColors = () => {
    const th = theme();
    const mix = window.lolThemeMix;
    return [th.goldLight, th.gold, mix(th.gold, th.goldLight, 0.4), th.accent, mix(th.accent, '#ffffff', 0.35), '#ffffff'];
  };

  function resizeFx() {
    const dpr = window.devicePixelRatio || 1;
    fxCanvas.width = Math.round(window.innerWidth * dpr);
    fxCanvas.height = Math.round(window.innerHeight * dpr);
    fx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function burst(x, y, count, speed) {
    if (reducedMotion) return;
    const colors = particleColors();
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.65);
      particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - speed * 0.25,
        size: 2 + Math.random() * 4,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        life: 1,
        decay: 0.008 + Math.random() * 0.012,
        color: colors[Math.floor(Math.random() * colors.length)],
        spark: Math.random() < 0.4,
      });
    }
    if (!fxRunning) {
      fxRunning = true;
      requestAnimationFrame(stepFx);
    }
  }

  function stepFx() {
    fx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    particles = particles.filter(p => p.life > 0);
    for (const p of particles) {
      p.vy += 0.12;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.life -= p.decay;
      fx.globalAlpha = Math.max(0, p.life);
      fx.fillStyle = p.color;
      if (p.spark) {
        fx.shadowColor = p.color;
        fx.shadowBlur = 12;
        fx.beginPath();
        fx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
        fx.fill();
        fx.shadowBlur = 0;
      } else {
        fx.save();
        fx.translate(p.x, p.y);
        fx.rotate(p.rot);
        fx.fillRect(-p.size, -p.size * 0.4, p.size * 2, p.size * 0.8);
        fx.restore();
      }
    }
    fx.globalAlpha = 1;
    if (particles.length) {
      requestAnimationFrame(stepFx);
    } else {
      fxRunning = false;
    }
  }

  function burstFromWheel(wheelCanvas) {
    const rect = wheelCanvas.getBoundingClientRect();
    burst(rect.left + rect.width / 2, rect.top + 8, 70, 9);
  }

  let revealTimer = 0;

  // Teljes képernyős bemutató: egy splash kép, vagy ikonsorok (tárgyak, varázslatok, rúna).
  function showReveal({ label, name, title, splash, icons, extras }) {
    hideItemTip();
    const reveal = $('reveal');
    $('revealFrame').hidden = !splash;
    if (splash) {
      $('revealSplash').src = splash;
      $('revealSplash').alt = name;
    }
    fillIconRow($('revealItems'), icons, 0.15);
    fillIconRow($('revealExtras'), extras, 0.15 + (icons ? icons.length : 0) * 0.1);
    $('revealLabel').textContent = label;
    $('revealName').textContent = name;
    $('revealTitle').textContent = title;
    reveal.hidden = false;
    reveal.classList.remove('show');
    void reveal.offsetWidth;
    reveal.classList.add('show');
    burst(window.innerWidth / 2, window.innerHeight * 0.45, 160, 14);
    setTimeout(() => {
      if (!reveal.hidden) burst(window.innerWidth / 2, window.innerHeight * 0.45, 90, 10);
    }, 450);
    clearTimeout(revealTimer);
    revealTimer = setTimeout(hideReveal, REVEAL_MS);
  }

  function fillIconRow(el, icons, delay) {
    el.hidden = !icons || !icons.length;
    el.replaceChildren(...(icons || []).map((ic, i) => {
      const img = document.createElement('img');
      img.src = ic.src;
      img.alt = ic.alt;
      img.title = ic.alt;
      if (ic.rune) img.className = 'rune';
      img.style.animationDelay = `${delay + i * 0.1}s`;
      return img;
    }));
  }

  function hideReveal() {
    clearTimeout(revealTimer);
    const reveal = $('reveal');
    if (reveal.hidden) return;
    reveal.classList.remove('show');
    reveal.hidden = true;
  }

  // ---------- Tárgy-tooltip ----------
  // Ha az egér egy tárgy fölé kerül (data-item-id), megmutatja, mit ad és milyen képességei vannak.
  // A Riot leírása saját címkéket használ (<stats>, <passive>, <magicDamage>…). A HTML-t nem
  // illeszti be közvetlenül: minden címkéből egy attribútumok nélküli span lesz tt-<címke>
  // osztállyal (a színezéshez), a <br> sortörés marad, minden más szövegként kerül be.
  // Néhány értéket a játék futás közben számol ki (pl. a manából adott sebzést); ezek a Riot
  // adataiban 0-ként (angolul üresen) szerepelnek. A félrevezető nullák kimaradnak; a szám
  // gyakran külön címkében áll (pl. <healing>0</healing> életerő), ezért a címkéken át is keres.
  const fixZeros = html => html
    .replace(/\s?\((?:<[^>]+>)*0(?:\s?mp|s)?(?:<[^>]+>)*\)/g, '')
    .replace(/(^|[\s>(])0\s(?=(?:<[^>]+>)*másodperc)/g, '$1néhány ')
    .replace(/(^|[\s>(])0(?:%(?:-kal|-os)?)?\s?(?=(?:\s|<[^>]+>)*\p{L})/gu, '$1');

  function itemDescEl(html) {
    const doc = new DOMParser().parseFromString(`<div>${fixZeros(html)}</div>`, 'text/html');
    const convert = node => {
      if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.textContent);
      if (node.nodeType !== Node.ELEMENT_NODE) return null;
      const tag = node.tagName.toLowerCase();
      if (tag === 'br') return document.createElement('br');
      const span = document.createElement('span');
      span.className = `tt-${tag.replace(/[^a-z]/g, '')}`;
      node.childNodes.forEach(ch => {
        const out = convert(ch);
        if (out) span.appendChild(out);
      });
      return span;
    };
    const root = document.createElement('div');
    doc.body.firstChild.childNodes.forEach(ch => {
      const out = convert(ch);
      if (out) root.appendChild(out);
    });
    // A leírás eleji és végi üres sorok (pl. a jungle peteknél üres a statlista) kimaradnak.
    const isBlank = n => n.nodeName === 'BR' || !n.textContent.trim();
    const trim = el => {
      while (el.firstChild && isBlank(el.firstChild)) el.firstChild.remove();
      while (el.lastChild && isBlank(el.lastChild)) el.lastChild.remove();
      if (el.childNodes.length === 1 && el.firstChild.nodeType === Node.ELEMENT_NODE) trim(el.firstChild);
    };
    trim(root);
    return root;
  }

  let tipTarget = null;

  function showItemTip(target) {
    const it = getItem(target.dataset.itemId);
    if (!it) return;
    tipTarget = target;
    $('tipIcon').src = itemIconUrl(it.id);
    $('tipName').textContent = it.name;
    $('tipGold').textContent = it.gold ? t('tip.gold', it.gold) : '';
    $('tipBody').replaceChildren(itemDescEl(it.desc));
    const hint = target.dataset.itemHint || '';
    $('tipHint').textContent = hint;
    $('tipHint').hidden = !hint;
    const tip = $('itemTip');
    tip.hidden = false;
    target.setAttribute('aria-describedby', 'itemTip');
    placeItemTip(target);
  }

  function hideItemTip() {
    if (tipTarget) tipTarget.removeAttribute('aria-describedby');
    tipTarget = null;
    $('itemTip').hidden = true;
  }

  // Az elem mellé (jobbra, ha nem fér, balra; ha egyik sem, alá vagy fölé) teszi, a képernyőn belül.
  function placeItemTip(target) {
    const tip = $('itemTip');
    const r = target.getBoundingClientRect();
    const m = 10;
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    let x = r.right + m;
    let y = r.top;
    if (x + w > vw - m) x = r.left - m - w;
    if (x < m) {
      x = Math.min(Math.max(m, r.left), vw - w - m);
      y = r.bottom + m;
      if (y + h > vh - m) y = r.top - m - h;
    }
    y = Math.min(Math.max(m, y), vh - h - m);
    tip.style.left = `${Math.max(m, x)}px`;
    tip.style.top = `${y}px`;
  }

  // Újrarajzolás után a tooltip már egy eltűnt elemhez tartozhat.
  function dropStaleTip() {
    if (tipTarget && !tipTarget.isConnected) hideItemTip();
  }

  function onItemHover(e) {
    const target = e.target.closest ? e.target.closest('[data-item-id]') : null;
    if (target === tipTarget) return;
    if (target) showItemTip(target);
    else if (tipTarget) hideItemTip();
  }

  // ---------- Előzmények ----------
  // Egy bejegyzés: { id, c: champion id, l: lane id, b: build id vagy null, full: elmentett build vagy null }
  // Minden kisorsolt build külön bejegyzés, és a teljes build el van mentve, hogy pontosan
  // ugyanúgy vissza lehessen hívni.
  const newEntryId = () => `${Date.now().toString(36)}-${randomInt(1e6).toString(36)}`;

  function readList(key) {
    try {
      const arr = JSON.parse(localStorage.getItem(key) || '[]');
      if (!Array.isArray(arr)) return [];
      // A legelső verzió csak champion id-ket tárolt, a korábbiak azonosító nélküliek.
      return arr
        .map(e => (typeof e === 'string' ? { c: e, b: null } : e))
        .filter(e => e && e.c)
        .map(e => ({ full: null, ...e, id: e.id || newEntryId() }));
    } catch {
      return [];
    }
  }

  function writeHistory(arr) {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(arr)); } catch { /* nem elérhető */ }
  }

  let history = readList(HISTORY_KEY).slice(0, HISTORY_MAX);
  let currentEntryId = null; // a most megjelenített bejegyzés

  function addChampionEntry(champId, laneId) {
    const entry = { id: newEntryId(), c: champId, l: laneId, b: null, full: null };
    history = [entry, ...history].slice(0, HISTORY_MAX);
    currentEntryId = entry.id;
    writeHistory(history);
    renderLists();
  }

  function addBuildEntry(champId, laneId, full) {
    const current = history.find(e => e.id === currentEntryId);
    if (current && current.c === champId && !current.b) {
      // A champion bejegyzése még build nélküli: ez lesz az első buildje.
      current.b = full.build.id;
      current.full = serializeBuild(full);
    } else {
      // Újrapörgetett build: külön bejegyzés ugyanahhoz a championhoz.
      const entry = { id: newEntryId(), c: champId, l: laneId, b: full.build.id, full: serializeBuild(full) };
      history = [entry, ...history].slice(0, HISTORY_MAX);
      currentEntryId = entry.id;
    }
    writeHistory(history);
    renderLists();
  }

  function serializeBuild(full) {
    return {
      items: full.items.map(it => ({ id: it.id, note: it.note ? noteKey(it.note) : null })),
      starter: full.starter ? full.starter.id : null,
      spells: full.spells.map(s => s.id),
      runes: full.runes && {
        p: full.runes.primary.key,
        k: full.runes.keystone.key,
        pr: full.runes.primaryRunes.map(r => r.key),
        s: full.runes.secondary.key,
        sr: full.runes.secondaryRunes.map(r => r.key),
      },
      shards: full.shards.map(s => s.id),
      alt: full.alt ? full.alt.id : null,
    };
  }

  // Az elmentett buildből újra felépíti a megjelenítéshez szükséges adatokat.
  function restoreBuild(entry) {
    const build = BUILD_BY_ID.get(entry.b);
    const entryLane = LANE_BY_ID.get(entry.l);
    const saved = entry.full;
    if (!build || !entryLane || !saved) return null;
    const withNote = (id, note) => {
      const it = getItem(id);
      return it && (note ? { ...it, note } : it);
    };
    const tree = key => runeTrees.find(t => t.key === key);
    const rune = (t, key) => t && t.slots.flat().find(r => r.key === key);
    let runes = null;
    if (saved.runes) {
      const primary = tree(saved.runes.p);
      const secondary = tree(saved.runes.s);
      const keystone = rune(primary, saved.runes.k);
      const primaryRunes = saved.runes.pr.map(k => rune(primary, k));
      const secondaryRunes = saved.runes.sr.map(k => rune(secondary, k));
      if (keystone && [...primaryRunes, ...secondaryRunes].every(Boolean)) {
        runes = { primary, keystone, primaryRunes, secondary, secondaryRunes };
      }
    }
    return {
      build,
      lane: entryLane,
      spells: saved.spells.map(id => spellData.get(id)).filter(Boolean),
      runes,
      shards: statShards(saved.shards),
      starter: saved.starter ? withNote(saved.starter, 'starter') : null,
      items: saved.items.map(x => withNote(x.id, x.note && noteKey(x.note))).filter(Boolean),
      alt: saved.alt ? getItem(saved.alt) : null,
    };
  }

  // Csere opció egy már meglévő buildhez: ugyanabból a build típusból, ami nincs benne
  // és nem ütközik a tárgyaival (pár próbálkozás, utána bármelyik kimaradt tárgy jó).
  function altFor(champ, build, laneId, full) {
    const have = new Set(full.items.map(it => it.id));
    const groups = new Set(full.items.flatMap(it => itemGroups.get(it.id) || []));
    let fallback = null;
    for (let i = 0; i < 12; i++) {
      const alt = makeFullBuild(champ, build, laneId).alt;
      if (!alt || have.has(alt.id)) continue;
      if (!(itemGroups.get(alt.id) || []).some(g => groups.has(g))) return alt;
      fallback = fallback || alt;
    }
    return fallback;
  }

  // silent: hang nélkül (nyelvváltás utáni visszaállításnál).
  function recallEntry(id, silent = false) {
    if (champWheel.spinning || buildWheel.spinning) return;
    const entry = history.find(e => e.id === id) || favorites.find(e => e.id === id);
    const champ = entry && champions.find(c => c.id === entry.c);
    if (!champ) return;
    // A régi bejegyzésekben nincs lane: ilyenkor a mostani (vagy a Mid) lesz.
    if (!LANE_BY_ID.has(entry.l)) entry.l = lane || 'mid';
    setLane(entry.l);
    // Visszahíváskor is megszólal a champion hangja, mint a sorsolásnál.
    preloadSounds(champ);
    if (!silent) playSounds();
    enterBuildStage(champ);
    currentEntryId = entry.id;

    const build = BUILD_BY_ID.get(entry.b);
    if (build) {
      let full = restoreBuild(entry);
      if (!full) {
        // Régi bejegyzés, amihez még nem volt elmentve a teljes build.
        full = makeFullBuild(champ, build, entry.l);
        entry.full = serializeBuild(full);
      } else if (!('alt' in entry.full)) {
        // A +1 csere opció előtti bejegyzés: utólag kap egyet, és el is menti.
        full.alt = altFor(champ, build, entry.l, full);
        // Az előzményekben és a kedvencekben lévő példány is ugyanazt kapja.
        [...history, ...favorites].filter(e => e.id === entry.id && e.full)
          .forEach(e => { e.full.alt = full.alt ? full.alt.id : null; });
      }
      showBuildCard(full);
      buildWheel.pointAt(buildWheel.items.indexOf(build));
      $('buildTicker').textContent = build.name;
    }
    writeHistory(history);
    writeFavorites();
    renderLists();
  }

  // ---------- Kedvencek ----------
  // Ugyanolyan bejegyzések, mint az előzményekben, ugyanazzal az azonosítóval,
  // így látszik, hogy egy előzmény már kedvenc-e.
  let favorites = readList(FAV_KEY);
  let activeTab = 'history';

  function writeFavorites() {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(favorites)); } catch { /* nem elérhető */ }
  }

  const isFavorite = id => favorites.some(f => f.id === id);

  function toggleFavorite(id) {
    if (isFavorite(id)) {
      favorites = favorites.filter(f => f.id !== id);
    } else {
      const entry = history.find(e => e.id === id);
      if (!entry || !entry.b || !entry.full) return;
      favorites = [JSON.parse(JSON.stringify(entry)), ...favorites].slice(0, FAV_MAX);
    }
    writeFavorites();
    renderLists();
  }

  function setTab(tab) {
    activeTab = tab;
    $('historyTab').setAttribute('aria-selected', String(tab === 'history'));
    $('favTab').setAttribute('aria-selected', String(tab === 'fav'));
    $('ideaTab').setAttribute('aria-selected', String(tab === 'idea'));
    $('historyPanel').hidden = tab !== 'history';
    $('favPanel').hidden = tab !== 'fav';
    $('ideaPanel').hidden = tab !== 'idea';
    renderLists();
  }

  function renderLists() {
    const byId = new Map(champions.map(c => [c.id, c]));
    const hist = history.filter(e => byId.has(e.c));
    const favs = favorites.filter(e => byId.has(e.c));
    $('historyList').replaceChildren(...hist.map(e => entryCardEl(e, byId.get(e.c), true)));
    $('favList').replaceChildren(...favs.map(e => entryCardEl(e, byId.get(e.c), false)));
    $('historyEmpty').hidden = hist.length > 0;
    $('favEmpty').hidden = favs.length > 0;
    $('historyTab').textContent = t('tab.history', hist.length);
    $('favTab').textContent = t('tab.fav', favs.length);
    $('clearHistory').hidden = activeTab !== 'history' || hist.length === 0;

    // A build kártyán lévő csillag az éppen látható buildre vonatkozik.
    const current = history.find(e => e.id === currentEntryId) || favorites.find(e => e.id === currentEntryId);
    const favBtn = $('favBtn');
    favBtn.hidden = !current || !current.full;
    const fav = current && isFavorite(current.id);
    favBtn.setAttribute('aria-pressed', String(!!fav));
    favBtn.querySelector('.star').textContent = fav ? '★' : '☆';
    favBtn.querySelector('.fav-label').textContent = fav ? t('fav.is') : t('fav.add');

    updateWinLoss();

    // Meccs eredménye a látható buildhez: ha még nincs rögzítve, a két gomb látszik.
    const game = current && games.find(g => g.id === current.id);
    $('resultBox').hidden = !current || !current.full;
    $('resultAsk').hidden = !!game;
    $('resultDone').hidden = !game;
    if (game) {
      $('resultDoneText').textContent = game.w ? t('result.doneWin') : t('result.doneLoss');
      $('resultDone').classList.toggle('is-win', game.w);
    }
    dropStaleTip();
  }

  // Bal fent: győzelmek, vereségek és a győzelmi arány a rögzített meccsekből
  // (a gyűrű zöld része a győzelmi arány, mint a LoL meccstörténetében).
  function updateWinLoss() {
    const wins = games.filter(g => g.w).length;
    const losses = games.length - wins;
    const rate = games.length ? Math.round((wins / games.length) * 100) : null;
    $('wlWins').textContent = t('wl.w', wins);
    $('wlLosses').textContent = t('wl.l', losses);
    $('wlRate').textContent = rate === null ? '–' : `${rate}%`;
    const box = $('wlCounter');
    box.style.setProperty('--wr', `${rate === null ? 0 : rate}%`);
    box.classList.toggle('is-empty', rate === null);
    box.title = t('wl.title', wins, losses, rate === null ? '–' : `${rate}%`);
    box.setAttribute('aria-label', box.title);
  }

  // Egy bejegyzés törlése az előzményekből (a kedvencekben lévő másolata megmarad).
  function deleteHistoryEntry(id) {
    history = history.filter(e => e.id !== id);
    writeHistory(history);
    renderLists();
  }

  function entryCardEl(e, c, inHistory) {
    const li = document.createElement('li');
    li.className = 'entry-item';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'history-entry';
    if (e.id === currentEntryId) btn.setAttribute('aria-current', 'true');
    const build = BUILD_BY_ID.get(e.b);
    btn.title = t('entry.recall');

    const head = document.createElement('div');
    head.className = 'history-head-row';
    const img = document.createElement('img');
    img.src = iconUrl(c.id);
    img.alt = '';
    img.loading = 'lazy';
    const text = document.createElement('div');
    text.appendChild(textEl('span', c.name));
    const l = LANE_BY_ID.get(e.l);
    const details = [l && l.label, build ? build.name : t('entry.noBuild')].filter(Boolean);
    text.appendChild(textEl('small', details.join(' · ')));
    const game = games.find(g => g.id === e.id);
    if (game) text.appendChild(textEl('em', game.w ? t('entry.win') : t('entry.loss'), game.w ? 'entry-res is-win' : 'entry-res'));
    head.append(img, text);
    btn.appendChild(head);

    if (e.full) {
      const icons = document.createElement('div');
      icons.className = 'history-items';
      const ids = [...(e.full.starter ? [e.full.starter] : []), ...e.full.items.filter(x => x.note).map(x => x.id),
        ...e.full.items.filter(x => !x.note).map(x => x.id)];
      for (const id of ids) {
        const it = getItem(id);
        if (!it) continue;
        const ic = document.createElement('img');
        ic.src = itemIconUrl(id);
        ic.alt = '';
        ic.dataset.itemId = id;
        ic.loading = 'lazy';
        icons.appendChild(ic);
      }
      btn.appendChild(icons);
    }

    btn.addEventListener('click', () => recallEntry(e.id));
    li.appendChild(btn);

    // Csillag: kedvencekhez adás / eltávolítás (csak kész buildnél).
    if (e.b && e.full) {
      const fav = isFavorite(e.id);
      const star = document.createElement('button');
      star.type = 'button';
      star.className = 'entry-star';
      star.textContent = fav ? '★' : '☆';
      star.setAttribute('aria-pressed', String(fav));
      star.title = fav ? t('entry.favRemove') : t('entry.favAdd');
      star.setAttribute('aria-label', star.title);
      star.addEventListener('click', () => toggleFavorite(e.id));
      li.appendChild(star);
    }

    if (inHistory) {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'entry-delete';
      del.title = t('entry.delete');
      del.setAttribute('aria-label', t('entry.deleteAria', `${c.name}${build ? ` (${build.name})` : ''}`));
      del.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      del.addEventListener('click', () => deleteHistoryEntry(e.id));
      li.appendChild(del);
    }
    return li;
  }

  // ---------- Ötletek ----------
  // A javaslatok mindig elmentődnek a böngészőben is; ha van IDEA_ENDPOINT, oda is elküldi őket.
  let ideas = (() => {
    try {
      const arr = JSON.parse(localStorage.getItem(IDEA_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  })();

  function writeIdeas() {
    try { localStorage.setItem(IDEA_KEY, JSON.stringify(ideas)); } catch { /* nem elérhető */ }
  }

  function renderIdeas() {
    $('ideaSaved').hidden = ideas.length === 0;
    $('ideaSaved').querySelector('h4').textContent = IDEA_ENDPOINT ? t('idea.sentList') : t('idea.localList');
    // A kategória magyarul van elmentve (ez az űrlap értéke); a felirat a választott nyelven.
    const catLabel = cat => {
      const opt = [...$('ideaCategory').options].find(o => o.value === cat);
      return opt ? opt.textContent : cat;
    };
    $('ideaList').replaceChildren(...ideas.map(idea => {
      const li = document.createElement('li');
      const meta = `${catLabel(idea.category)} · ${new Date(idea.date).toLocaleDateString(DATE_LOCALE)}${idea.name ? ` · ${idea.name}` : ''}`;
      li.append(textEl('small', meta), textEl('p', idea.text));
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'link-btn';
      del.textContent = t('idea.delete');
      del.addEventListener('click', () => {
        ideas = ideas.filter(x => x.id !== idea.id);
        writeIdeas();
        renderIdeas();
      });
      li.appendChild(del);
      return li;
    }));
  }

  function setIdeaStatus(text, kind) {
    const el = $('ideaStatus');
    el.textContent = text;
    el.className = `idea-status${kind ? ` is-${kind}` : ''}`;
  }

  async function submitIdea(event) {
    event.preventDefault();
    const form = $('ideaForm');
    const text = $('ideaText').value.trim();
    if (text.length < 5) {
      setIdeaStatus(t('idea.tooShort'), 'error');
      $('ideaText').focus();
      return;
    }
    // Ha a rejtett mező ki van töltve, valószínűleg bot küldte: csendben eldobjuk.
    if (form.elements._gotcha.value) return;

    const idea = {
      id: newEntryId(),
      category: $('ideaCategory').value,
      text,
      name: $('ideaName').value.trim(),
      date: new Date().toISOString(),
    };

    if (IDEA_ENDPOINT) {
      $('ideaSubmit').disabled = true;
      setIdeaStatus(t('idea.sending'));
      try {
        const res = await fetch(IDEA_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ kategoria: idea.category, javaslat: idea.text, nev: idea.name || '-', nyelv: LANG }),
        });
        if (!res.ok) throw new Error(String(res.status));
      } catch (err) {
        console.warn(err);
        setIdeaStatus(t('idea.failed'), 'error');
        $('ideaSubmit').disabled = false;
        return;
      }
      $('ideaSubmit').disabled = false;
    }

    ideas = [idea, ...ideas].slice(0, 50);
    writeIdeas();
    renderIdeas();
    form.reset();
    updateIdeaCounter();
    setIdeaStatus(IDEA_ENDPOINT ? t('idea.thanks') : t('idea.saved'), 'ok');
  }

  function updateIdeaCounter() {
    $('ideaCounter').textContent = `${$('ideaText').value.length} / 1000`;
  }

  // ---------- Build-javasló ----------
  // A felhasználó ikononként összerakja a saját buildjét (tárgyak, rúnák, varázslatok),
  // és ugyanoda küldi, ahová az ötletek is mennek (IDEA_ENDPOINT).
  const ITEM_FILTERS = ['all', 'boots', 'ad', 'ap', 'def', 'special']
    .map(id => ({ id, label: t(`filter.${id}`) }));
  // Ezekből a fajtákból (boots, support, jungle, starter) egy buildben csak egy lehet.
  const kindLabel = kind => t(`kind.${kind}`);

  const editor = {
    champ: null, lane: null, items: [],
    primary: null, keystone: null, primaryRunes: [null, null, null],
    secondary: null, secondaryRunes: [null, null, null], secondaryOrder: [],
    shards: [null, null, null], spells: [],
    filter: 'all', search: '',
  };
  let editorReturnFocus = null;

  const findRune = (tree, key) => tree && tree.slots.flat().find(r => r.key === key);
  const maxItemsFor = laneId => (laneId === 'bot' ? 7 : 6);

  function openEditor(prefill) {
    if (!champions.length) return;
    fillChampSelect();
    if (prefill) {
      if (prefill.champ) editor.champ = prefill.champ;
      if (prefill.lane) editor.lane = prefill.lane;
    }
    if (!editor.lane && lane) editor.lane = lane;
    setStatus('edStatus', '');
    renderEditor();
    editorReturnFocus = document.activeElement;
    $('buildEditor').hidden = false;
    document.body.classList.add('no-scroll');
    $('editorClose').focus();
  }

  function closeEditor() {
    if ($('buildEditor').hidden) return;
    $('buildEditor').hidden = true;
    document.body.classList.remove('no-scroll');
    if (editorReturnFocus) editorReturnFocus.focus();
  }

  function resetEditor() {
    Object.assign(editor, {
      champ: null, items: [],
      primary: null, keystone: null, primaryRunes: [null, null, null],
      secondary: null, secondaryRunes: [null, null, null], secondaryOrder: [],
      shards: [null, null, null], spells: [],
    });
    ['edTitle', 'edNote', 'edItemSearch'].forEach(id => { $(id).value = ''; });
    editor.search = '';
    setStatus('edStatus', '');
    renderEditor();
  }

  function fillChampSelect() {
    const sel = $('edChamp');
    if (sel.options.length > 1) return;
    sel.replaceChildren(new Option(t('ed.pickChamp'), ''), ...champions.map(c => new Option(c.name, c.id)));
  }

  function renderEditor() {
    // Champion és lane
    $('edChamp').value = editor.champ ? editor.champ.id : '';
    $('edChampIcon').hidden = !editor.champ;
    if (editor.champ) $('edChampIcon').src = iconUrl(editor.champ.id);
    $('edLanes').replaceChildren(...LANES.map(l => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ed-lane';
      b.setAttribute('aria-pressed', String(editor.lane === l.id));
      const img = document.createElement('img');
      img.src = laneIconUrl(l);
      img.alt = '';
      b.append(img, textEl('span', l.label));
      b.addEventListener('click', () => setEditorLane(l.id));
      return b;
    }));
    renderEditorItems();
    renderEditorRunes();
    renderEditorSpells();
  }

  function setEditorLane(laneId) {
    editor.lane = laneId;
    const max = maxItemsFor(laneId);
    if (editor.items.length > max) {
      editor.items = editor.items.slice(0, max);
      setStatus('edItemMsg', t('ed.laneLimit', LANE_BY_ID.get(laneId).label, max), 'error');
    }
    renderEditor();
  }

  // Miért nem lehet hozzáadni egy tárgyat? (null = hozzáadható)
  function itemBlockReason(it) {
    if (editor.items.some(x => x.id === it.id)) return t('ed.already');
    const max = maxItemsFor(editor.lane);
    if (editor.items.length >= max) return t('ed.max', max);
    if (it.kind && editor.items.some(x => x.kind === it.kind)) return t('ed.onlyOne', kindLabel(it.kind));
    const groups = itemGroups.get(it.id) || [];
    const clash = editor.items.find(x => (itemGroups.get(x.id) || []).some(g => groups.includes(g)));
    if (clash) return t('ed.clash', clash.name);
    return null;
  }

  function renderEditorItems() {
    const max = maxItemsFor(editor.lane);
    $('edItemCount').textContent = `(${editor.items.length} / ${max})`;

    $('edSlots').replaceChildren(...Array.from({ length: max }, (_, i) => {
      const li = document.createElement('li');
      const it = editor.items[i];
      if (!it) {
        li.className = 'ed-slot empty';
        li.textContent = String(i + 1);
        return li;
      }
      li.className = 'ed-slot';
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.itemId = it.id;
      b.dataset.itemHint = t('ed.slotHint');
      b.setAttribute('aria-label', t('ed.slotRemove', i + 1, it.name));
      const img = document.createElement('img');
      img.src = itemIconUrl(it.id);
      img.alt = '';
      b.appendChild(img);
      b.addEventListener('click', () => {
        editor.items = editor.items.filter(x => x.id !== it.id);
        setStatus('edItemMsg', '');
        renderEditorItems();
      });
      li.appendChild(b);
      return li;
    }));

    $('edItemFilters').replaceChildren(...ITEM_FILTERS.map(f => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ed-filter';
      b.textContent = f.label;
      b.setAttribute('aria-pressed', String(editor.filter === f.id));
      b.addEventListener('click', () => {
        editor.filter = f.id;
        renderEditorItems();
      });
      return b;
    }));

    const q = normalize(editor.search);
    const shown = editorItems.filter(it => it.cats.has(editor.filter) && (!q || normalize(it.name).includes(q)));
    $('edItemGrid').replaceChildren(...shown.map(it => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ed-item';
      const chosen = editor.items.some(x => x.id === it.id);
      const reason = chosen ? null : itemBlockReason(it);
      if (chosen) b.classList.add('is-chosen');
      else if (reason) b.classList.add('is-blocked');
      // A tooltip alján: miért nem vehető fel, vagy hogy kattintással kivehető.
      b.dataset.itemId = it.id;
      b.dataset.itemHint = chosen ? t('ed.slotHint') : reason || '';
      b.setAttribute('aria-label', reason && !chosen ? `${it.name} – ${reason}` : it.name);
      b.setAttribute('aria-pressed', String(chosen));
      const img = document.createElement('img');
      img.src = itemIconUrl(it.id);
      img.alt = '';
      img.loading = 'lazy';
      b.appendChild(img);
      b.addEventListener('click', () => toggleEditorItem(it));
      return b;
    }));
    if (!shown.length) $('edItemGrid').replaceChildren(textEl('p', t('ed.noItem'), 'editor-hint'));
    dropStaleTip();
  }

  function toggleEditorItem(it) {
    if (editor.items.some(x => x.id === it.id)) {
      editor.items = editor.items.filter(x => x.id !== it.id);
      setStatus('edItemMsg', '');
    } else {
      const reason = itemBlockReason(it);
      if (reason) {
        setStatus('edItemMsg', `${it.name}: ${reason}`, 'error');
        return;
      }
      editor.items.push(it);
      setStatus('edItemMsg', '');
    }
    renderEditorItems();
  }

  function runeButton(rune, selected, onClick, big) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `ed-rune${big ? ' keystone' : ''}`;
    b.title = rune.name;
    b.setAttribute('aria-label', rune.name);
    b.setAttribute('aria-pressed', String(selected));
    const img = document.createElement('img');
    img.src = rune.icon.startsWith('http') ? rune.icon : runeIconUrl(rune.icon);
    img.alt = '';
    b.appendChild(img);
    b.addEventListener('click', onClick);
    return b;
  }

  function treeButtons(selectedKey, exclude, onPick) {
    return runeTrees.filter(t => t.key !== exclude).map(t => {
      const b = runeButton(t, t.key === selectedKey, () => onPick(t.key));
      b.classList.add('tree');
      return b;
    });
  }

  function runeRow(runes, selectedKey, onPick, big) {
    const row = document.createElement('div');
    row.className = 'ed-rune-row';
    row.append(...runes.map(r => runeButton(r, r.key === selectedKey, () => onPick(r.key), big)));
    return row;
  }

  function renderEditorRunes() {
    const primary = runeTrees.find(t => t.key === editor.primary);
    const secondary = runeTrees.find(t => t.key === editor.secondary);

    $('edPrimaryTrees').replaceChildren(...treeButtons(editor.primary, null, key => {
      if (key === editor.primary) return;
      Object.assign(editor, { primary: key, keystone: null, primaryRunes: [null, null, null] });
      // A másodlagos ág nem lehet ugyanaz, mint a fő ág.
      if (editor.secondary === key) Object.assign(editor, { secondary: null, secondaryRunes: [null, null, null], secondaryOrder: [] });
      renderEditorRunes();
    }));
    $('edPrimaryRows').replaceChildren(...(primary ? [
      runeRow(primary.slots[0], editor.keystone, key => { editor.keystone = key; renderEditorRunes(); }, true),
      ...primary.slots.slice(1).map((slot, i) => runeRow(slot, editor.primaryRunes[i], key => {
        editor.primaryRunes[i] = key;
        renderEditorRunes();
      })),
    ] : [textEl('p', t('ed.pickPrimary'), 'editor-hint')]));

    $('edSecondaryTrees').replaceChildren(...treeButtons(editor.secondary, editor.primary, key => {
      if (key === editor.secondary) return;
      Object.assign(editor, { secondary: key, secondaryRunes: [null, null, null], secondaryOrder: [] });
      renderEditorRunes();
    }));
    $('edSecondaryRows').replaceChildren(...(secondary ? secondary.slots.slice(1).map((slot, i) => runeRow(slot, editor.secondaryRunes[i], key => {
      // Két sorból választható egy-egy rúna; egy harmadik sor a legrégebbi választást váltja.
      editor.secondaryRunes[i] = key;
      editor.secondaryOrder = [...editor.secondaryOrder.filter(r => r !== i), i];
      if (editor.secondaryOrder.length > 2) {
        const drop = editor.secondaryOrder.shift();
        editor.secondaryRunes[drop] = null;
      }
      renderEditorRunes();
    })) : [textEl('p', t('ed.pickSecondary'), 'editor-hint')]));

    $('edShardRows').replaceChildren(...shardSlots.map((slot, i) => {
      const row = runeRow(slot.shards.map(s => ({ key: String(s.id), name: `${s.name} (${s.desc})`, icon: s.icon })),
        editor.shards[i] ? String(editor.shards[i]) : null,
        key => { editor.shards[i] = Number(key); renderEditorRunes(); });
      row.classList.add('shard');
      return row;
    }));

    const keystone = findRune(primary, editor.keystone);
    $('edRuneName').textContent = keystone ? t('ed.keystone', keystone.name) : '';
  }

  function renderEditorSpells() {
    $('edSpellCount').textContent = `(${editor.spells.length} / 2)`;
    $('edSpells').replaceChildren(...[...spellData.values()].map(s => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ed-spell';
      b.title = s.name;
      b.setAttribute('aria-pressed', String(editor.spells.includes(s.id)));
      const img = document.createElement('img');
      img.src = spellIconUrl(s.id);
      img.alt = '';
      b.append(img, textEl('span', s.name));
      b.addEventListener('click', () => {
        if (editor.spells.includes(s.id)) editor.spells = editor.spells.filter(x => x !== s.id);
        // Kettőnél több nem lehet: a harmadik a legrégebbit váltja.
        else editor.spells = [...editor.spells, s.id].slice(-2);
        renderEditorSpells();
      });
      return b;
    }));
  }

  // Olvasható összefoglaló a beküldéshez.
  function editorSummary() {
    const primary = runeTrees.find(t => t.key === editor.primary);
    const secondary = runeTrees.find(t => t.key === editor.secondary);
    const names = (tree, keys) => keys.map(k => findRune(tree, k)).filter(Boolean).map(r => r.name);
    const runeParts = [];
    if (primary) runeParts.push(`${primary.name}: ${names(primary, [editor.keystone, ...editor.primaryRunes]).join(', ') || '-'}`);
    if (secondary) runeParts.push(`${secondary.name}: ${names(secondary, editor.secondaryRunes).join(', ') || '-'}`);
    const shards = editor.shards.map((id, i) => {
      const s = shardSlots[i] && shardSlots[i].shards.find(x => x.id === id);
      return s ? s.name : null;
    }).filter(Boolean);
    return {
      targyak: editor.items.map((it, i) => `${i + 1}. ${it.name}`).join('\n'),
      runak: runeParts.join('\n') || '-',
      alap_ertekek: shards.join(', ') || '-',
      idezoi_varazslatok: editor.spells.map(id => (spellData.get(id) || {}).name).filter(Boolean).join(', ') || '-',
    };
  }

  async function submitBuildSuggestion() {
    if (!editor.champ) return setStatus('edStatus', t('ed.needChamp'), 'error');
    if (!editor.lane) return setStatus('edStatus', t('ed.needLane'), 'error');
    if (editor.items.length < 3) return setStatus('edStatus', t('ed.needItems'), 'error');
    // A játékban support nélkül nincs support tárgy, jungle-ben pedig nincs Sújtás-tárgy (pet) nélkül.
    if (editor.lane === 'support' && !editor.items.some(it => it.kind === 'support')) {
      return setStatus('edStatus', t('ed.needSupport'), 'error');
    }
    if (editor.lane === 'jungle' && !editor.items.some(it => it.kind === 'jungle')) {
      return setStatus('edStatus', t('ed.needJungle'), 'error');
    }
    if (!IDEA_ENDPOINT) return setStatus('edStatus', t('ed.disabled'), 'error');

    const l = LANE_BY_ID.get(editor.lane);
    $('edSubmit').disabled = true;
    setStatus('edStatus', t('idea.sending'));
    try {
      const res = await fetch(IDEA_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          kategoria: 'Build javaslat',
          champion: `${editor.champ.name} (${l.label})`,
          build_neve: $('edTitle').value.trim() || '-',
          ...editorSummary(),
          megjegyzes: $('edNote').value.trim() || '-',
          nev: $('edName').value.trim() || '-',
          nyelv: LANG,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus('edStatus', t('ed.thanks'), 'ok');
    } catch (err) {
      console.warn(err);
      setStatus('edStatus', t('idea.failed'), 'error');
    } finally {
      $('edSubmit').disabled = false;
    }
  }

  function setStatus(id, text, kind) {
    const el = $(id);
    el.textContent = text;
    el.className = `${id === 'edItemMsg' ? 'editor-msg' : 'idea-status'}${kind ? ` is-${kind}` : ''}`;
  }

  // ---------- Nyelvváltás ----------
  // A HTML-ben megjelölt szövegek lefordítása. Ha az elemben más elem is van
  // (pl. egy "(nem kötelező)" span), csak az első szövegrészét cseréli.
  function applyStaticText() {
    document.documentElement.lang = LANG;
    document.title = t('meta.title');
    document.querySelector('meta[name="description"]').content = t('meta.desc');
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const text = t(el.dataset.i18n);
      const node = el.children.length
        ? [...el.childNodes].find(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim())
        : null;
      if (node) node.textContent = `${text} `;
      else el.textContent = text;
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
    document.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    document.querySelectorAll('.lang-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === LANG)));
  }

  // Az új nyelvhez az adatokat (championok, tárgyak, rúnák) is újra kell tölteni,
  // ezért az oldal újratöltődik; az épp látott build és a fül megmarad.
  function setLanguage(newLang) {
    if (newLang === LANG || champWheel.spinning || buildWheel.spinning) return;
    try {
      localStorage.setItem(LANG_KEY, newLang);
      sessionStorage.setItem(RESUME_KEY, JSON.stringify({ entry: currentChamp ? currentEntryId : null, tab: activeTab }));
    } catch { /* nem elérhető */ }
    document.body.classList.add('lang-switching');
    location.reload();
  }

  function resumeAfterLanguageSwitch() {
    let state = null;
    try {
      state = JSON.parse(sessionStorage.getItem(RESUME_KEY) || 'null');
      sessionStorage.removeItem(RESUME_KEY);
    } catch { /* nem elérhető */ }
    if (!state) return;
    if (['history', 'fav', 'idea'].includes(state.tab)) setTab(state.tab);
    if (state.entry) recallEntry(state.entry, true);
  }

  // ---------- Indítás ----------
  applyStaticText();
  document.querySelectorAll('.lang-btn').forEach(b => b.addEventListener('click', () => setLanguage(b.dataset.lang)));
  spinBtn.addEventListener('click', spinChampion);
  buildSpinBtn.addEventListener('click', spinBuild);
  $('newChampBtn').addEventListener('click', leaveBuildStage);
  $('retryBtn').addEventListener('click', loadData);
  $('historyTab').addEventListener('click', () => setTab('history'));
  $('favTab').addEventListener('click', () => setTab('fav'));
  $('ideaTab').addEventListener('click', () => setTab('idea'));
  $('champSearch').addEventListener('input', updateSuggestions);
  $('champSearch').addEventListener('focus', updateSuggestions);
  $('champSearch').addEventListener('keydown', onSearchKey);
  $('champSearch').addEventListener('blur', hideSuggestions);
  $('ideaForm').addEventListener('submit', submitIdea);
  $('ideaText').addEventListener('input', updateIdeaCounter);
  $('favBtn').addEventListener('click', () => { if (currentEntryId) toggleFavorite(currentEntryId); });
  $('resultWin').addEventListener('click', () => recordGame(true));
  $('resultLoss').addEventListener('click', () => recordGame(false));
  $('unlockUse').addEventListener('click', () => closeUnlock(true));
  $('unlockClose').addEventListener('click', () => closeUnlock(false));
  $('unlock').addEventListener('click', e => { if (e.target === e.currentTarget) closeUnlock(false); });
  $('clearHistory').addEventListener('click', () => {
    history = [];
    writeHistory(history);
    renderLists();
  });
  $('soundBtn').addEventListener('click', () => {
    soundOn = !soundOn;
    try { localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off'); } catch { /* nem elérhető */ }
    if (!soundOn) stopSounds();
    if (soundOn && volume === 0) setVolume(50);
    spinSfx.sync();
    updateSoundBtn();
  });
  $('volumeSlider').addEventListener('input', e => setVolume(Number(e.target.value)));
  $('reveal').addEventListener('click', hideReveal);
  document.addEventListener('mouseover', onItemHover);
  document.addEventListener('focusin', onItemHover);
  document.addEventListener('focusout', e => {
    if (tipTarget && e.target.closest('[data-item-id]') === tipTarget) hideItemTip();
  });
  // Ha az egér elhagyja az ablakot, vagy görget, a tooltip eltűnik.
  document.addEventListener('mouseout', e => { if (!e.relatedTarget && tipTarget) hideItemTip(); });
  window.addEventListener('scroll', () => { if (tipTarget) hideItemTip(); }, true);
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    hideItemTip();
    hideReveal();
    closeEditor();
  });
  $('openEditor').addEventListener('click', () => openEditor());
  $('suggestForChamp').addEventListener('click', () => openEditor({ champ: currentChamp, lane }));
  $('editorClose').addEventListener('click', closeEditor);
  // A sötét háttérre kattintva is bezárul.
  $('buildEditor').addEventListener('click', e => { if (e.target === $('buildEditor')) closeEditor(); });
  $('edReset').addEventListener('click', resetEditor);
  $('edSubmit').addEventListener('click', submitBuildSuggestion);
  $('edChamp').addEventListener('change', e => {
    editor.champ = champions.find(c => c.id === e.target.value) || null;
    renderEditor();
  });
  $('edItemSearch').addEventListener('input', e => {
    editor.search = e.target.value;
    renderEditorItems();
  });
  frameBtn.addEventListener('click', () => setFramePop(framePop.hidden));
  $('frameList').addEventListener('click', e => {
    const opt = e.target.closest('.frame-opt');
    if (!opt) return;
    const id = Number(opt.dataset.frame);
    if (canRegionWheel(id)) {
      // Zárt régiós keret: a kihívás kerék be-, újrakattintva kikapcsolása.
      setRegionWheel(regionFrame === id ? 0 : id);
      setFramePop(false);
    } else {
      setFrame(id);
    }
  });
  $('regionWheelExit').addEventListener('click', () => setRegionWheel(0));
  document.addEventListener('click', e => {
    if (!framePop.hidden && !e.target.closest('.frame-picker')) setFramePop(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && unlockShown) {
      closeUnlock(false);
    } else if (e.key === 'Escape' && !framePop.hidden) {
      setFramePop(false);
      frameBtn.focus();
    }
  });
  window.addEventListener('resize', () => {
    champWheel.resize();
    buildWheel.resize();
    resizeFx();
  });

  renderLaneButtons();
  renderRoleButtons();
  renderIdeas();
  updateSoundBtn();
  updateFrameBtn();
  updateWinLoss();
  updateSpinState();
  champWheel.resize();
  resizeFx();
  loadData();
})();
