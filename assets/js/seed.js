/* Deterministic demonstration data for Mehsana district, so every screen has
   realistic content on first run. Village names are for demonstration only.
   Remove it in Settings → Data management before fieldwork begins. */
(function () {
  function rng(seed) {
    return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  const SEASONS = [
    { id: 'rabi-2025', en: 'Rabi 2025–26', gu: 'રવી 2025–26', type: 'rabi', start: '2025-11-05', end: '2026-02-25' },
    { id: 'summer-2026', en: 'Summer 2026', gu: 'ઉનાળુ 2026', type: 'summer', start: '2026-04-01', end: '2026-05-30' },
    { id: 'kharif-2026', en: 'Kharif 2026', gu: 'ખરીફ 2026', type: 'kharif', start: '2026-07-01', end: '2026-10-25' },
    { id: 'rabi-2026', en: 'Rabi 2026–27', gu: 'રવી 2026–27', type: 'rabi', start: '2026-11-04', end: '2026-12-02' }
  ];
  const VILLAGES = {
    Mehsana: ['Langhnaj', 'Panchot', 'Dela'], Kadi: ['Nandasan', 'Karannagar'], Becharaji: ['Chandanki', 'Sankhalpur'],
    Jotana: ['Jotana', 'Katosan'], Kheralu: ['Dabhoda', 'Mandropur'], Satlasana: ['Dharoi', 'Sudasana'],
    Unjha: ['Upera', 'Brahmanwada'], Vadnagar: ['Sundhiya', 'Valasana'], Vijapur: ['Ladol', 'Pilvai'], Visnagar: ['Kansa', 'Valam']
  };
  const FIRST = [['Rameshbhai', 'રમેશભાઈ'], ['Jayantibhai', 'જયંતીભાઈ'], ['Kanubhai', 'કનુભાઈ'], ['Bhikhabhai', 'ભીખાભાઈ'], ['Hasmukhbhai', 'હસમુખભાઈ'],
    ['Manjulaben', 'મંજુલાબેન'], ['Dineshbhai', 'દિનેશભાઈ'], ['Arvindbhai', 'અરવિંદભાઈ'], ['Ishwarbhai', 'ઈશ્વરભાઈ'], ['Savitaben', 'સવિતાબેન'],
    ['Mahendrabhai', 'મહેન્દ્રભાઈ'], ['Natubhai', 'નટુભાઈ'], ['Shantaben', 'શાંતાબેન'], ['Vinodbhai', 'વિનોદભાઈ'], ['Harshadbhai', 'હર્ષદભાઈ'],
    ['Bharatbhai', 'ભરતભાઈ'], ['Kokilaben', 'કોકિલાબેન'], ['Pankajbhai', 'પંકજભાઈ']];
  const LAST = [['Patel', 'પટેલ'], ['Chaudhary', 'ચૌધરી'], ['Thakor', 'ઠાકોર'], ['Rabari', 'રબારી'], ['Prajapati', 'પ્રજાપતિ'], ['Parmar', 'પરમાર'], ['Solanki', 'સોલંકી'], ['Desai', 'દેસાઈ']];
  const USERS = [
    { id: 'U01', name: 'Priya Desai', email: 'priya.desai@example.org', phone: '9825011201', role: 'admin' },
    { id: 'U02', name: 'Dr. Anil Trivedi', email: 'anil.trivedi@example.org', phone: '9825011202', role: 'researcher' },
    { id: 'U03', name: 'Rahul Patel', email: 'rahul.patel@example.org', phone: '9825011203', role: 'surveyor' },
    { id: 'U04', name: 'Kinjal Shah', email: 'kinjal.shah@example.org', phone: '9825011204', role: 'surveyor' },
    { id: 'U05', name: 'Mehul Chauhan', email: 'mehul.chauhan@example.org', phone: '9825011205', role: 'surveyor' }
  ];
  const CROPSETS = {
    rabi: ['wheat', 'wheat', 'mustard', 'cumin', 'fennel', 'isabgol', 'potato', 'castor', 'lucerne'],
    kharif: ['cotton', 'cotton', 'bajra', 'jowar_fodder', 'groundnut', 'castor', 'maize', 'vegetables', 'paddy'],
    summer: ['bajra', 'jowar_fodder', 'groundnut', 'vegetables', 'lucerne']
  };
  const YIELD_MAN = { wheat: 36, mustard: 14, cumin: 5.5, fennel: 12, isabgol: 8, potato: 200, castor: 16, cotton: 16, bajra: 22, jowar_fodder: 300, groundnut: 14, maize: 24, paddy: 34, vegetables: 140, lucerne: 400 };
  const UREA_BAGS = { wheat: 1.0, mustard: 0.6, cumin: 0.4, fennel: 0.8, isabgol: 0.3, potato: 1.5, castor: 0.9, cotton: 1.2, bajra: 0.6, jowar_fodder: 0.5, groundnut: 0.1, maize: 0.9, paddy: 0.9, vegetables: 1.0, lucerne: 0.2 };
  const PUMP_DAYS = { rabi: [20, 35], kharif: [8, 20], summer: [25, 45] };
  const SEASON_DAYS = { rabi: 151, summer: 61, kharif: 153 };
  const TREE_SPECIES = ['neem', 'neem', 'desi_baval', 'gando_baval', 'khijdo', 'eucalyptus', 'mango', 'arduso', 'teak'];

  function create() {
    const r = rng(20261203);
    const pick = a => a[Math.floor(r() * a.length)];
    const between = (a, b, d = 0) => { const v = a + r() * (b - a); const p = Math.pow(10, d); return Math.round(v * p) / p; };
    const chance = p => r() < p;
    const isoDate = (start, end) => { const s = new Date(start + 'T09:00:00').getTime(), e = new Date(end + 'T18:00:00').getTime(); return new Date(s + r() * (e - s)).toISOString(); };
    const half = x => Math.round(x * 2) / 2;
    let uid = 0; const id = () => 'e' + (++uid).toString(36) + Math.floor(r() * 1e6).toString(36);
    const now = new Date('2026-12-03T10:30:00');

    const users = USERS.map((u, i) => ({ ...u, active: true, createdAt: '2025-10-01T09:00:00.000Z', lastActive: new Date(now.getTime() - i * 3600e3 * 5).toISOString() }));
    const surveyors = users.filter(u => u.role === 'surveyor');
    const talukas = App.Q.TALUKAS.filter(t => t.v !== 'Other');

    // ---- Farmers with a persistent farm profile used across seasons
    const farmers = [], profiles = {};
    const counters = {};
    for (let i = 0; i < 48; i++) {
      const tk = talukas[i % talukas.length];
      const village = pick(VILLAGES[tk.v]);
      const prefix = tk.code + '-' + village.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() + '-';
      counters[prefix] = (counters[prefix] || 0) + 1;
      const fn = pick(FIRST), ln = pick(LAST);
      const land = between(4, 30, 1);
      const f = {
        id: prefix + String(counters[prefix]).padStart(3, '0'), name: fn[0] + ' ' + ln[0], nameGu: fn[1] + ' ' + ln[1],
        gender: /ben$/.test(fn[0]) ? 'F' : 'M',
        mobile: String(pick([97, 98, 94, 99, 63, 70, 81])) + String(Math.floor(10000000 + r() * 89999999)),
        village, taluka: tk.v, district: 'Mehsana', totalLand: land, landRecord: 'S. No. ' + Math.floor(100 + r() * 800) + '/' + Math.floor(1 + r() * 9),
        createdAt: '2025-10-' + String(5 + (i % 20)).padStart(2, '0') + 'T10:00:00.000Z', notes: ''
      };
      farmers.push(f);
      const landownerOnly = i % 16 === 11;
      const source = landownerOnly ? null : pick(['borewell', 'borewell', 'borewell', 'borewell', 'canal', 'solar', 'well_diesel', 'borewell', 'pond', 'rainfed']);
      const species = [];
      const nt = 1 + Math.floor(r() * 3);
      for (let k = 0; k < nt; k++) { const sp = pick(TREE_SPECIES); if (species.some(s => s.sp === sp)) continue; species.push({ sp, count: Math.floor(between(3, sp === 'eucalyptus' || sp === 'teak' ? 60 : 25)), girth: between(40, 150), h: between(5, 13, 1), place: sp === 'mango' ? 'orchard' : sp === 'eucalyptus' || sp === 'teak' ? 'bund' : pick(['bund', 'homestead', 'scattered']) }); }
      profiles[f.id] = {
        types: landownerOnly ? ['landowner'] : (chance(0.15) ? ['tenant'] : ['owner']).concat(chance(0.85) ? ['livestock'] : []),
        soil: pick(['goradu', 'goradu', 'goradu', 'retal', 'kali', 'mixed']), source, hp: pick([7.5, 10, 12.5, 15, 20]), hrs: between(4, 10), shared: chance(0.3) ? Math.floor(between(2, 4)) : 1,
        cows: Math.floor(between(0, 2.9)), cross: Math.floor(between(0, 2.4)), young: Math.floor(between(0, 3.9)), buf: Math.floor(between(1, 6.9)),
        goats: chance(0.12) ? Math.floor(between(2, 9)) : 0, sheep: chance(0.05) ? Math.floor(between(5, 20)) : 0, camel: chance(0.04) ? 1 : 0,
        dung: pick(['pit', 'pit', 'pit', 'pit', 'biogas', 'cakes', 'cakes', 'sold', 'mixed']), solar: chance(0.15),
        tillage: pick(['conventional', 'conventional', 'conventional', 'reduced', 'reduced', 'zero']), input: pick(['medium', 'medium', 'high_manure', 'low', 'high']),
        years: Math.floor(between(2, 24)), trees: species, wood: chance(0.6) ? between(1, 4, 1) : 0
      };
    }

    function answersFor(f, season, dateIso, visitNo, surveyorId) {
      const P = profiles[f.id], type = season.type, days = SEASON_DAYS[type];
      const a = {};
      a.A2 = surveyorId; a.A3 = dateIso.slice(0, 10); a.A4 = type; a.A5 = f.taluka; a.A6 = f.village;
      const lat = 23.35 + (f.id.charCodeAt(0) % 7) * 0.08 + r() * 0.05, lon = 72.15 + (f.id.charCodeAt(4) % 9) * 0.06 + r() * 0.05;
      a.A7 = { farm: { lat: +lat.toFixed(5), lon: +lon.toFixed(5), acc: Math.round(4 + r() * 10), ts: dateIso }, house: { lat: +(lat + 0.006).toFixed(5), lon: +(lon - 0.004).toFixed(5), acc: Math.round(5 + r() * 12), ts: dateIso } };
      a.A8 = { name: f.name, mobile: f.mobile };
      a.A9 = P.types.slice(); a.A10 = 'yes';
      const cultivates = P.types.includes('owner') || P.types.includes('tenant');
      a.B1 = String(f.totalLand); a.B5 = P.soil; a.B6 = 'none';
      if (cultivates) {
        const fallow = type === 'summer' ? Math.round(f.totalLand * between(0.3, 0.6, 2) * 10) / 10 : Math.round(f.totalLand * between(0, 0.1, 2) * 10) / 10;
        const cult = Math.round((f.totalLand - fallow) * 10) / 10;
        a.B2 = String(cult); a.B4 = String(fallow);
        a.B3 = P.source === 'rainfed' ? '0' : String(Math.round(cult * (type === 'kharif' ? between(0.3, 0.7, 2) : between(0.8, 1, 2)) * 10) / 10);
        // crops
        a.crops = [];
        let remaining = cult; const used = new Set();
        const n = 1 + Math.floor(r() * 3);
        for (let k = 0; k < n && remaining > 0.5; k++) {
          let c = pick(CROPSETS[type]); if (used.has(c)) continue; used.add(c);
          const area = k === n - 1 ? Math.round(remaining * 10) / 10 : Math.round(remaining * between(0.35, 0.65, 2) * 10) / 10;
          remaining = Math.round((remaining - area) * 10) / 10;
          const e = { _id: id(), C1: c, C2: String(area), C3: P.source === 'rainfed' ? 'rainfed' : pick(['flood', 'flood', 'drip', 'sprinkler']), C6: String(Math.round(YIELD_MAN[c] * between(0.8, 1.2, 2) * 10) / 10) };
          if (c === 'paddy') { e.C4 = pick(['flooded', 'once', 'multiple']); e.C5 = String(Math.floor(between(105, 130))); }
          // Section D (per crop)
          const urea = half(area * UREA_BAGS[c] * between(0.7, 1.3, 2)); if (urea > 0) e.D1 = String(urea);
          if (chance(0.8)) e.D2 = String(half(area * between(0.3, 0.5, 2)));
          if (chance(0.25)) e.D3 = { grade: pick(['12:32:16', '20:20:0:13', '10:26:26']), bags: String(half(area * between(0.2, 0.4, 2)) || 0.5) };
          if (chance(0.15)) e.D4 = String(half(area * 0.3) || 0.5);
          if (chance(0.15)) e.D6 = String(Math.max(1, Math.round(area / 3)));
          if (P.input !== 'low' && (P.input === 'high_manure' || chance(0.35))) e.D7 = String(half(between(0.5, 3, 1)));
          if (chance(0.1)) e.D8 = String(Math.floor(between(50, 300)));
          e.D9 = P.input === 'high' || chance(0.15) ? 'yes' : 'no';
          a.crops.push(e);
        }
        // allocate any rounding remainder so crop areas add up to B2
        if (remaining > 0.05 && a.crops.length) { const last = a.crops[a.crops.length - 1]; last.C2 = String(Math.round((num(last.C2) + remaining) * 10) / 10); }
        // soil input level consistent with manure, green manure and residue answers
        const wantsFym = P.input === 'high_manure' || (P.dung === 'pit' && P.types.includes('livestock') && P.input !== 'low');
        a.crops.forEach((e, k) => { if (P.input === 'low') delete e.D7; else if (wantsFym && k === 0 && !e.D7) e.D7 = String(half(between(1, 3, 1))); if (P.input === 'high') e.D9 = 'yes'; });
        // irrigation energy
        a.E1 = P.source;
        if (P.source === 'borewell' || P.source === 'pond') {
          const d = Math.floor(between(PUMP_DAYS[type][0], PUMP_DAYS[type][1]));
          a.E2 = String(P.hp); a.E3 = String(P.hrs); a.E4 = String(d);
          if (chance(0.4)) { const est = P.hp * P.hrs * d * 0.878; a.E5 = String(Math.round(est * (chance(0.08) ? 1.7 : between(0.85, 1.05, 2)))); }
          if (P.source === 'borewell') a.E6 = String(P.shared);
        }
        if (P.source === 'well_diesel' || P.source === 'pond') a.E7 = String(Math.floor(between(60, 250)));
        // machinery
        if (chance(0.6)) a.F1 = String(Math.floor(cult * between(4, 7)));
        else a.F2 = { passes: String(Math.floor(between(2, 4))), vigha: String(cult) };
        if (a.crops.some(c => ['wheat', 'castor', 'mustard', 'cumin'].includes(c.C1))) a.F3 = String(Math.floor(between(1, 6)));
        a.F4 = String(Math.floor(between(4, 25)));
        // residue
        const burnable = a.crops.find(c => ['cotton', 'castor', 'wheat'].includes(c.C1));
        if (burnable && chance(0.15)) { a.G1 = 'burnt'; a.G2 = String(half(Math.min(num(burnable.C2), between(1, 5, 1)))); a.G3 = burnable.C1; }
        else if (P.input === 'low') a.G1 = pick(['fed', 'sold', 'fuel']);
        else a.G1 = type === 'kharif' && a.crops.some(c => c.C1 === 'cotton') ? pick(['fuel', 'fuel', 'ploughed']) : pick(['fed', 'fed', 'fed', 'sold', 'ploughed', 'mulch']);
        // soil
        a.K1 = P.tillage; a.K2 = P.input; a.K3 = String(P.years + visitNo); a.K4 = chance(0.2) ? { has: 'yes', id: 'SS-' + f.id + '-' + season.id.split('-')[0].slice(0, 1).toUpperCase() } : { has: 'no' };
      }
      // livestock
      if (P.types.includes('livestock')) {
        a.H1 = String(P.cows); a.H2 = String(P.cross); a.H3 = String(P.young); a.H4 = String(P.buf); a.H5 = String(P.sheep); a.H6 = String(P.goats); a.H7 = String(P.camel);
        a.H8 = String(between(5, 12, 1)); a.H9 = { green: String(Math.floor(between(15, 30))), dry: String(Math.floor(between(4, 8))), feed: String(between(1, 3, 1)) };
        a.H10 = String(Math.floor(between(0, 4))); a.H11 = P.dung;
        a.H12 = P.dung === 'biogas' ? { has: 'yes', m3: String(pick([2, 3, 4])), working: chance(0.85) ? 'yes' : 'no' } : { has: 'no' };
      }
      // household
      a.I1 = String(Math.max(1, Math.round(days / 40 + between(-0.5, 1)))); a.I2 = String(P.wood);
      a.I3 = P.dung === 'cakes' || P.dung === 'mixed' ? String(between(1, 3, 1)) : '0';
      a.I4 = P.dung === 'biogas' && P.types.includes('livestock') ? { has: 'yes', months: String(Math.floor(between(6, 12))) } : { has: 'no' };
      if (P.solar) a.I5 = String(Math.floor(between(600, 1500) * days / 151));
      // trees (grow a little each visit)
      a.trees = P.trees.map((t, k) => {
        const g = t.girth + visitNo * between(1.5, 3, 1), h = t.h + visitNo * between(0.1, 0.25, 2);
        const e = { _id: id(), J1: t.sp, J2: t.place, J3: String(t.count), J4: 'T-' + f.id.slice(-3) + '-' + (k + 1) + 'a,b,c', J5: String(Math.round(g * 2) / 2), J6: String(Math.round(h * 10) / 10) };
        if (visitNo > 0 && chance(0.12)) e.J7 = String(Math.floor(between(1, 6)));
        if (visitNo > 0 && chance(0.05)) e.J8 = { count: '1', gbh: String(Math.round(g)) };
        return e;
      });
      a.L2 = '';
      return a;
    }
    function num(v) { const x = parseFloat(v); return isFinite(x) ? x : 0; }

    const surveys = [];
    const seq = {};
    const visits = {};
    function addSurvey(f, season, status, uptoSection) {
      const dateIso = isoDate(season.start, season.end);
      const visitNo = visits[f.id] = (visits[f.id] === undefined ? 0 : visits[f.id] + 1);
      const surveyor = pick(surveyors);
      let answers = answersFor(f, season, dateIso, visitNo, surveyor.id);
      if (status === 'refusal') { answers = { A2: surveyor.id, A3: dateIso.slice(0, 10), A4: season.type, A5: f.taluka, A6: f.village, A9: ['owner'], A10: 'no' }; status = 'submitted'; }
      const visited = {};
      App.Q.SECTIONS.forEach(s => {
        if (uptoSection && s.n > uptoSection) {
          s.questions.forEach(q => { if (!q.source) delete answers[q.id]; });
          if (s.code === 'D') (answers.crops || []).forEach(c => Object.keys(c).filter(k => /^D\d$/.test(k)).forEach(k => delete c[k]));
        } else visited[s.n] = true;
      });
      const prefix = 'SRV-' + season.id[0].toUpperCase() + season.id.split('-')[1].slice(2) + '-';
      seq[prefix] = (seq[prefix] || 0) + 1;
      const updated = status === 'submitted' ? new Date(new Date(dateIso).getTime() + 3600e3 * between(1, 30)).toISOString() : dateIso;
      const s = {
        id: prefix + String(seq[prefix]).padStart(4, '0'), key: 'seed-' + f.id + '-' + season.id, farmerId: f.id, season: season.id, surveyorId: surveyor.id, status,
        answers, visited, position: { section: uptoSection ? Math.min(12, uptoSection + 1) : 12, q: null },
        createdAt: dateIso, updatedAt: updated, submittedAt: status === 'submitted' ? updated : null, corrections: []
      };
      if (status === 'correction') {
        s.submittedAt = updated;
        s.corrections = [{ section: 2, note: 'Irrigated area in B3 looks high for this season. Please re-check with the farmer.', by: 'U02', at: updated, resolved: false }];
      }
      surveys.push(s);
    }

    farmers.forEach((f, i) => { if (i % 8 !== 7) addSurvey(f, SEASONS[0], 'submitted'); });
    farmers.forEach((f, i) => { if (i % 4 === 0) addSurvey(f, SEASONS[1], 'submitted'); });
    farmers.forEach((f, i) => { if (i % 4 !== 3) addSurvey(f, SEASONS[2], 'submitted'); });
    farmers.forEach((f, i) => {
      if (i < 28) addSurvey(f, SEASONS[3], 'submitted');
      else if (i < 35) addSurvey(f, SEASONS[3], 'draft', 2 + (i % 8));
      else if (i < 37) addSurvey(f, SEASONS[3], 'correction');
      else if (i === 37) addSurvey(f, SEASONS[3], 'refusal');
    });

    // Reviews: earlier seasons are fully reviewed; about a third of this season's submissions are still waiting.
    surveys.forEach((s, i) => {
      if (s.status !== 'submitted' || (s.season === 'rabi-2026' && i % 3 === 0)) return;
      s.reviewedAt = new Date(Math.min(now.getTime(), new Date(s.submittedAt).getTime() + 3600e3 * (20 + (i % 50)))).toISOString();
      s.reviewedBy = i % 2 ? 'U01' : 'U02';
    });

    const activity = surveys.filter(s => s.season === 'rabi-2026').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 20)
      .map(s => ({ at: s.updatedAt, userId: s.surveyorId, type: s.status, surveyId: s.id, farmerId: s.farmerId }));

    return {
      version: 3, demo: true,
      settings: { currentSeason: 'rabi-2026', seasons: SEASONS.map(s => ({ id: s.id, en: s.en, gu: s.gu, type: s.type })), target: 60, factors: {},
        institution: 'Department of Agricultural Sciences', project: 'Mehsana farm carbon survey' },
      talukas: talukas.map(t => ({ en: t.v, gu: t.gu, villages: VILLAGES[t.v].slice() })),
      users, session: null, farmers, surveys, activity
    };
  }

  /** Starting point for a device connected to the project server: settings only, no farmers. */
  function createEmpty() {
    const d = create();
    return Object.assign(d, { demo: false, users: [], farmers: [], surveys: [], activity: [], session: null });
  }

  App.seed = { create, createEmpty };
})();
