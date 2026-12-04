/* =========================================================================
   Carbon accounting for one survey visit (one season), following the
   "Factor code(s)" and "How the app converts the answer" columns of the
   Mehsana questionnaire. Results are per SEASON, in t CO₂e.

   Every factor is editable in Settings. Values marked "assumption" were not
   given in the project table and must be confirmed by the project team.
   ========================================================================= */
(function () {
  const T = 'Project factor table (Mehsana questionnaire)';
  const A = 'Assumption — not in project table; confirm';
  const F = [
    // group, code, label, value, unit, source
    ['Area and season', 'VIGHA_HA', 'Hectares per vigha', 0.16, 'ha / vigha', T + '; confirm vigha size per village'],
    ['Area and season', 'DAYS_RABI', 'Season length: Rabi (Nov–Mar)', 151, 'days', A + ' (Nov–Mar)'],
    ['Area and season', 'DAYS_SUMMER', 'Season length: Summer', 61, 'days', A + ' (Apr–May, so that the three seasons total 365)'],
    ['Area and season', 'DAYS_KHARIF', 'Season length: Kharif (Jun–Oct)', 153, 'days', A + ' (Jun–Oct)'],
    ['Area and season', 'GWP_CH4', 'GWP of methane', 28, 'kg CO₂e / kg CH₄', T + ' (IPCC AR5, 100-year)'],

    ['Fertiliser and manure', 'UREA', 'Urea (N₂O + urea CO₂)', 3.271, 'kg CO₂e / kg urea', T],
    ['Fertiliser and manure', 'DAP', 'DAP (18% N)', 0.993, 'kg CO₂e / kg DAP', T],
    ['Fertiliser and manure', 'NPK_102626', 'NPK 10:26:26', 0.552, 'kg CO₂e / kg product', T + ' (10% N × EF_NSYN)'],
    ['Fertiliser and manure', 'NPK_123216', 'NPK 12:32:16', 0.662, 'kg CO₂e / kg product', T + ' (12% N × EF_NSYN)'],
    ['Fertiliser and manure', 'NPK_202013', 'NPK 20:20:0:13', 1.104, 'kg CO₂e / kg product', T + ' (20% N × EF_NSYN)'],
    ['Fertiliser and manure', 'AS', 'Ammonium sulphate (20.6% N)', 1.137, 'kg CO₂e / kg AS', T],
    ['Fertiliser and manure', 'EF_NSYN', 'Synthetic nitrogen (direct + indirect N₂O)', 5.518, 'kg CO₂e / kg N', T],
    ['Fertiliser and manure', 'NANO_N', 'Nitrogen in one nano urea bottle', 0.02, 'kg N / 500 ml bottle', T],
    ['Fertiliser and manure', 'FYM', 'Farmyard manure / compost', 29.67, 'kg CO₂e / t FYM', T],
    ['Fertiliser and manure', 'TROLLEY_FYM', 'FYM per tractor trolley', 3, 't / trolley', T],
    ['Fertiliser and manure', 'VERMI', 'Vermicompost', 0.089, 'kg CO₂e / kg', T],

    ['Paddy', 'RICE_EF', 'Paddy methane baseline', 1.30, 'kg CH₄ / ha / day', T + ' (IPCC 2006 Vol. 4 Table 5.11)'],
    ['Paddy', 'SFW_FLOODED', 'Water regime: always flooded', 1.00, 'scaling factor', 'IPCC 2006 Vol. 4 Table 5.12'],
    ['Paddy', 'SFW_ONCE', 'Water regime: drained once', 0.60, 'scaling factor', 'IPCC 2006 Vol. 4 Table 5.12'],
    ['Paddy', 'SFW_MULTI', 'Water regime: drained 2 or more times', 0.52, 'scaling factor', 'IPCC 2006 Vol. 4 Table 5.12'],
    ['Paddy', 'RICE_DAYS', 'Default days in field', 120, 'days', T],

    ['Energy', 'PUMP_KWH', 'Electricity per HP-hour of pumping', 0.878, 'kWh / HP-hour', T],
    ['Energy', 'ELEC', 'Grid electricity', 0.727, 'kg CO₂ / kWh', T],
    ['Energy', 'DIESEL', 'Diesel', 2.66, 'kg CO₂ / litre', T],
    ['Energy', 'PETROL', 'Petrol', 2.29, 'kg CO₂ / litre', T],
    ['Energy', 'TRACTOR_L_HA', 'Tractor diesel per pass', 15, 'litres / ha / pass', T],
    ['Energy', 'HARV_L_HR', 'Harvester / thresher diesel', 8, 'litres / hour', T],

    ['Crop residue', 'BURN', 'Residue burning (CH₄ + N₂O)', 75.3, 'kg CO₂e / t residue', T],
    ['Crop residue', 'RES_COTTON', 'Residue burnt: cotton', 3.0, 't / ha', A],
    ['Crop residue', 'RES_CASTOR', 'Residue burnt: castor', 2.5, 't / ha', A],
    ['Crop residue', 'RES_WHEAT', 'Residue burnt: wheat', 3.0, 't / ha', A],
    ['Crop residue', 'RES_OTHER', 'Residue burnt: other crops', 2.5, 't / ha', A],

    ['Livestock', 'ENT_DAIRY', 'Enteric CH₄ — cows (indigenous and crossbred)', 58, 'kg CH₄ / head / yr', T],
    ['Livestock', 'MAN_DAIRY', 'Manure CH₄ — cows', 5, 'kg CH₄ / head / yr', T],
    ['Livestock', 'ENT_OCATTLE', 'Enteric CH₄ — heifers, calves, bullocks', 27, 'kg CH₄ / head / yr', T],
    ['Livestock', 'MAN_OCATTLE', 'Manure CH₄ — heifers, calves, bullocks', 2, 'kg CH₄ / head / yr', T],
    ['Livestock', 'ENT_BUF', 'Enteric CH₄ — buffalo', 55, 'kg CH₄ / head / yr', T],
    ['Livestock', 'MAN_BUF', 'Manure CH₄ — buffalo', 5, 'kg CH₄ / head / yr', T],
    ['Livestock', 'ENT_SHEEP', 'Enteric CH₄ — sheep', 5, 'kg CH₄ / head / yr', T],
    ['Livestock', 'MAN_SHEEP', 'Manure CH₄ — sheep', 0.20, 'kg CH₄ / head / yr', T],
    ['Livestock', 'ENT_GOAT', 'Enteric CH₄ — goats', 5, 'kg CH₄ / head / yr', T],
    ['Livestock', 'MAN_GOAT', 'Manure CH₄ — goats', 0.22, 'kg CH₄ / head / yr', T],
    ['Livestock', 'ENT_CAMEL', 'Enteric CH₄ — camels', 46, 'kg CH₄ / head / yr', T],
    ['Livestock', 'MAN_CAMEL', 'Manure CH₄ — camels', 2.56, 'kg CH₄ / head / yr', T],

    ['Household energy', 'LPG', 'LPG', 2.985, 'kg CO₂ / kg LPG', T],
    ['Household energy', 'LPG_CYL', 'LPG per cylinder', 14.2, 'kg / cylinder', T],
    ['Household energy', 'WOOD', 'Firewood', 0.148, 'kg CO₂e / kg', T],
    ['Household energy', 'DUNGCAKE', 'Dung cakes', 0.110, 'kg CO₂e / kg', T],

    ['Trees', 'CHAVE_A', 'Allometric coefficient a', 0.0673, '—', T + ' (Chave et al. 2014)'],
    ['Trees', 'CHAVE_B', 'Allometric exponent b', 0.976, '—', T + ' (Chave et al. 2014)'],
    ['Trees', 'RS', 'Root-to-shoot ratio', 0.28, 'ratio', T + ' (formula uses × 1.28)'],
    ['Trees', 'CF_WOOD', 'Carbon fraction of wood', 0.47, 'fraction', T],
    ['Trees', 'RHO_NEEM', 'Wood density: neem', 0.69, 'g / cm³', A + ' (Global Wood Density Database range)'],
    ['Trees', 'RHO_DESI_BAVAL', 'Wood density: desi baval', 0.70, 'g / cm³', A],
    ['Trees', 'RHO_GANDO_BAVAL', 'Wood density: gando baval', 0.80, 'g / cm³', A],
    ['Trees', 'RHO_KHIJDO', 'Wood density: khijdo', 0.80, 'g / cm³', A],
    ['Trees', 'RHO_EUCALYPTUS', 'Wood density: eucalyptus', 0.64, 'g / cm³', A],
    ['Trees', 'RHO_MANGO', 'Wood density: mango', 0.59, 'g / cm³', A],
    ['Trees', 'RHO_ARDUSO', 'Wood density: arduso', 0.45, 'g / cm³', A],
    ['Trees', 'RHO_TEAK', 'Wood density: teak', 0.60, 'g / cm³', A],
    ['Trees', 'RHO_OTHER', 'Wood density: other species', 0.60, 'g / cm³', A],

    ['Soil', 'SOC_REF_GORADU', 'Reference soil carbon: Goradu', 19, 't C / ha (0–30 cm)', A + ' (IPCC 2006 Vol. 4 Table 2.3, tropical dry, LAC)'],
    ['Soil', 'SOC_REF_RETAL', 'Reference soil carbon: Retal', 9, 't C / ha (0–30 cm)', A + ' (IPCC 2006 Vol. 4 Table 2.3, tropical dry, sandy)'],
    ['Soil', 'SOC_REF_KALI', 'Reference soil carbon: Kali', 21, 't C / ha (0–30 cm)', A + ' (IPCC 2006 Vol. 4 Table 2.3, tropical dry, HAC)'],
    ['Soil', 'SOC_REF_MIXED', 'Reference soil carbon: Mixed', 19, 't C / ha (0–30 cm)', A],
    ['Soil', 'FLU', 'Land-use factor', 0.58, 'factor', T + ' (0.58 in the soil formula)'],
    ['Soil', 'FMG_CONVENTIONAL', 'Tillage: conventional (baseline)', 1.00, 'F_MG', 'IPCC 2006 Vol. 4 Table 5.5'],
    ['Soil', 'FMG_REDUCED', 'Tillage: reduced', 1.02, 'F_MG', 'IPCC 2006 Vol. 4 Table 5.5 (tropical, dry)'],
    ['Soil', 'FMG_ZERO', 'Tillage: zero', 1.10, 'F_MG', 'IPCC 2006 Vol. 4 Table 5.5 (tropical, dry)'],
    ['Soil', 'FI_LOW', 'Input: low', 0.95, 'F_I', 'IPCC 2006 Vol. 4 Table 5.5 (tropical, dry)'],
    ['Soil', 'FI_MEDIUM', 'Input: medium (baseline)', 1.00, 'F_I', 'IPCC 2006 Vol. 4 Table 5.5'],
    ['Soil', 'FI_HIGH', 'Input: high without manure', 1.04, 'F_I', 'IPCC 2006 Vol. 4 Table 5.5 (tropical, dry)'],
    ['Soil', 'FI_HIGH_MANURE', 'Input: high with manure', 1.37, 'F_I', 'IPCC 2006 Vol. 4 Table 5.5 (tropical, dry)'],
    ['Soil', 'SOC_D', 'Years over which soil carbon changes', 20, 'years', T]
  ];
  const DEFAULT_FACTORS = {};
  const FACTOR_META = F.map(([group, key, label, value, unit, ref]) => { DEFAULT_FACTORS[key] = value; return { group, key, label, value, unit, ref, assumption: ref.startsWith('Assumption') }; });

  const NPK_N = { '10:26:26': 0.10, '12:32:16': 0.12, '20:20:0:13': 0.20 };
  const NPK_CODE = { '10:26:26': 'NPK_102626', '12:32:16': 'NPK_123216', '20:20:0:13': 'NPK_202013' };
  const SFW = { flooded: 'SFW_FLOODED', once: 'SFW_ONCE', multiple: 'SFW_MULTI' };
  const LIVESTOCK = [
    { q: 'H1', en: 'Indigenous cows', ent: 'ENT_DAIRY', man: 'MAN_DAIRY' }, { q: 'H2', en: 'Crossbred cows', ent: 'ENT_DAIRY', man: 'MAN_DAIRY' },
    { q: 'H3', en: 'Heifers, calves and bullocks', ent: 'ENT_OCATTLE', man: 'MAN_OCATTLE' }, { q: 'H4', en: 'Buffaloes', ent: 'ENT_BUF', man: 'MAN_BUF' },
    { q: 'H5', en: 'Sheep', ent: 'ENT_SHEEP', man: 'MAN_SHEEP' }, { q: 'H6', en: 'Goats', ent: 'ENT_GOAT', man: 'MAN_GOAT' },
    { q: 'H7', en: 'Camels', ent: 'ENT_CAMEL', man: 'MAN_CAMEL' }
  ];
  const num = v => { const x = parseFloat(v); return isFinite(x) ? x : 0; };
  const has = v => v !== undefined && v !== null && v !== '' && isFinite(parseFloat(v));
  const C_CO2 = 44 / 12;

  /** CO₂ stored per tree, kg (above + below ground). */
  function treeKgCO2(f, species, gbh, h) {
    if (!(gbh > 0) || !(h > 0)) return 0;
    const rho = f['RHO_' + String(species || 'other').toUpperCase()] || f.RHO_OTHER;
    const d = gbh / Math.PI;
    const agb = f.CHAVE_A * Math.pow(rho * d * d * h, f.CHAVE_B);
    return agb * (1 + f.RS) * f.CF_WOOD * C_CO2;
  }

  function assess(survey, settings, prev) {
    const f = Object.assign({}, DEFAULT_FACTORS, (settings && settings.factors) || {});
    const a = survey.answers || {};
    const R = App.Q.rules;
    const vha = f.VIGHA_HA;
    const seasonType = a.A4 || ((App.store && App.store.season(survey.season)) || {}).type || 'rabi';
    const days = f['DAYS_' + seasonType.toUpperCase()] || 120;
    const cultivates = R.cultivates(a), livestock = R.keepsLivestock(a), consent = R.consent(a);
    const gwp = f.GWP_CH4;
    const sources = [];
    const add = (key, group, label, activity, actUnit, formula, kgCO2e) => sources.push({ key, group, label, activity, actUnit, formula, tCO2e: kgCO2e / 1000 });

    // ---- Crops, fertiliser and paddy (per crop)
    const cropRows = [];
    const fert = { urea: 0, dap: 0, npk: 0, as: 0, other: 0, nano: 0, fym: 0, vermi: 0 };
    const fertAct = { urea: 0, dap: 0, npk: 0, as: 0, otherN: 0, nano: 0, fymT: 0, vermi: 0 };
    let nSyn = 0, paddyKg = 0, paddyHa = 0;
    if (cultivates) (a.crops || []).forEach(c => {
      const areaV = num(c.C2), areaHa = areaV * vha;
      const ureaKg = num(c.D1) * 45, dapKg = num(c.D2) * 50, asKg = num(c.D4) * 50;
      const npk = c.D3 || {}, npkKg = num(npk.bags) * 50, npkF = f[NPK_CODE[npk.grade]] || 0;
      const oth = c.D5 || {}, othN = num(oth.kg) * num(oth.npct) / 100;
      const nanoN = num(c.D6) * f.NANO_N, fymT = num(c.D7) * f.TROLLEY_FYM, vermiKg = num(c.D8);
      const e = {
        urea: ureaKg * f.UREA, dap: dapKg * f.DAP, npk: npkKg * npkF, as: asKg * f.AS,
        other: othN * f.EF_NSYN, nano: nanoN * f.EF_NSYN, fym: fymT * f.FYM, vermi: vermiKg * f.VERMI
      };
      Object.keys(e).forEach(k => { fert[k] += e[k]; });
      fertAct.urea += ureaKg; fertAct.dap += dapKg; fertAct.npk += npkKg; fertAct.as += asKg; fertAct.otherN += othN; fertAct.nano += num(c.D6); fertAct.fymT += fymT; fertAct.vermi += vermiKg;
      const n = ureaKg * 0.46 + dapKg * 0.18 + npkKg * (NPK_N[npk.grade] || 0) + asKg * 0.206 + othN + nanoN;
      nSyn += n;
      let ch4 = 0;
      if (c.C1 === 'paddy') {
        const d = has(c.C5) ? num(c.C5) : f.RICE_DAYS;
        ch4 = areaHa * f.RICE_EF * (f[SFW[c.C4]] || f.SFW_FLOODED) * d;      // kg CH4
        paddyKg += ch4; paddyHa += areaHa;
      }
      const fertKg = Object.values(e).reduce((s, x) => s + x, 0);
      const prodT = has(c.C6) ? num(c.C6) * 20 * areaV / 1000 : null;
      const totalKg = fertKg + ch4 * gwp;
      cropRows.push({ id: c._id, crop: c.C1, areaV, areaHa, irrigation: c.C3, yieldMan: has(c.C6) ? num(c.C6) : null, prodT, nKg: n, fertT: fertKg / 1000, paddyT: ch4 * gwp / 1000, totalT: totalKg / 1000, kgPerT: prodT ? totalKg / prodT : null });
    });
    add('urea', 'fertiliser', 'Urea', fertAct.urea, 'kg urea', 'kg × UREA', fert.urea);
    add('dap', 'fertiliser', 'DAP', fertAct.dap, 'kg DAP', 'kg × DAP', fert.dap);
    add('npk', 'fertiliser', 'NPK complex', fertAct.npk, 'kg product', 'kg × NPK grade factor', fert.npk);
    add('as', 'fertiliser', 'Ammonium sulphate', fertAct.as, 'kg AS', 'kg × AS', fert.as);
    add('other_n', 'fertiliser', 'Other nitrogen fertiliser', fertAct.otherN, 'kg N', 'kg N × EF_NSYN', fert.other);
    add('nano', 'fertiliser', 'Nano urea', fertAct.nano, 'bottles', 'bottles × NANO_N × EF_NSYN', fert.nano);
    add('fym', 'fertiliser', 'FYM / compost', fertAct.fymT, 't FYM', 't × FYM', fert.fym);
    add('vermi', 'fertiliser', 'Vermicompost', fertAct.vermi, 'kg', 'kg × VERMI', fert.vermi);
    add('paddy', 'paddy', 'Paddy methane', paddyHa, 'ha', 'ha × RICE_EF × SFw × days × GWP_CH4', paddyKg * gwp);

    // ---- Irrigation energy
    let kwh = 0, kwhEstimated = false, share = 1, pumpDiesel = 0;
    if (cultivates && (a.E1 === 'borewell' || a.E1 === 'pond')) {
      if (has(a.E5) && num(a.E5) > 0) kwh = num(a.E5);
      else if (num(a.E2) && num(a.E3) && num(a.E4)) { kwh = num(a.E2) * num(a.E3) * num(a.E4) * f.PUMP_KWH; kwhEstimated = true; }
      if (a.E1 === 'borewell' && num(a.E6) > 1) share = 1 / num(a.E6);
    }
    if (cultivates && (a.E1 === 'well_diesel' || a.E1 === 'pond')) pumpDiesel = num(a.E7);
    add('electricity', 'irrigation', 'Pump electricity' + (share < 1 ? ' (your share of a shared borewell)' : ''), kwh * share, 'kWh' + (kwhEstimated ? ' (est.)' : ''), kwhEstimated ? 'HP × h/day × days × PUMP_KWH × ELEC' : 'kWh × ELEC', kwh * share * f.ELEC);
    add('pump_diesel', 'irrigation', 'Pump diesel', pumpDiesel, 'litres', 'litres × DIESEL', pumpDiesel * f.DIESEL);

    // ---- Farm machinery
    let tractorL = 0, tractorEstimated = false;
    if (cultivates) {
      if (has(a.F1)) tractorL = num(a.F1);
      else if (a.F2) { tractorL = num(a.F2.passes) * num(a.F2.vigha) * vha * f.TRACTOR_L_HA; tractorEstimated = tractorL > 0; }
    }
    const harvL = cultivates ? num(a.F3) * f.HARV_L_HR : 0, petrolL = cultivates ? num(a.F4) : 0;
    add('tractor', 'machinery', 'Tractor diesel', tractorL, 'litres' + (tractorEstimated ? ' (est.)' : ''), tractorEstimated ? 'passes × vigha × VIGHA_HA × TRACTOR_L_HA × DIESEL' : 'litres × DIESEL', tractorL * f.DIESEL);
    add('harvester', 'machinery', 'Harvester / thresher diesel', harvL, 'litres', 'hours × HARV_L_HR × DIESEL', harvL * f.DIESEL);
    add('petrol', 'machinery', 'Petrol', petrolL, 'litres', 'litres × PETROL', petrolL * f.PETROL);

    // ---- Residue burning
    let burntT = 0;
    if (cultivates && a.G1 === 'burnt') burntT = num(a.G2) * vha * (f['RES_' + String(a.G3 || 'other').toUpperCase()] || f.RES_OTHER);
    add('burn', 'residue', 'Crop residue burning', burntT, 't residue', 'vigha × VIGHA_HA × RES t/ha × BURN', burntT * f.BURN);

    // ---- Livestock (pro-rated to the season)
    const livestockRows = [];
    if (livestock) LIVESTOCK.forEach(x => {
      const head = num(a[x.q]); if (!head) return;
      const kgCH4 = head * (f[x.ent] + f[x.man]) * days / 365;
      livestockRows.push({ q: x.q, en: x.en, head, kgCH4, tCO2e: kgCH4 * gwp / 1000 });
    });
    const heads = livestockRows.reduce((s, r) => s + r.head, 0);
    add('livestock', 'livestock', 'Enteric and manure methane', heads, 'head', 'head × (ENT + MAN) × GWP_CH4 × days ÷ 365', livestockRows.reduce((s, r) => s + r.kgCH4, 0) * gwp);

    // ---- Household energy
    const lpgKg = consent ? num(a.I1) * f.LPG_CYL : 0, woodKg = consent ? num(a.I2) * days : 0, dungKg = consent ? num(a.I3) * days : 0;
    add('lpg', 'household', 'LPG', lpgKg, 'kg LPG', 'cylinders × LPG_CYL × LPG', lpgKg * f.LPG);
    add('wood', 'household', 'Firewood', woodKg, 'kg', 'kg/day × days × WOOD', woodKg * f.WOOD);
    add('dungcake', 'household', 'Dung cakes', dungKg, 'kg', 'kg/day × days × DUNGCAKE', dungKg * f.DUNGCAKE);

    // ---- Trees: stock, change since last visit, cutting
    const prevTrees = (prev && prev.answers && prev.answers.trees) || [];
    const treeRows = consent ? (a.trees || []).map(e => {
      const perTree = treeKgCO2(f, e.J1, num(e.J5), num(e.J6));
      const count = num(e.J3);
      const p = prevTrees.find(x => x.J1 === e.J1);
      const prevPerTree = p ? treeKgCO2(f, p.J1, num(p.J5), num(p.J6)) : null;
      const cut = e.J8 || {};
      const cutKg = num(cut.count) * treeKgCO2(f, e.J1, num(cut.gbh), num(e.J6));
      const rho = f['RHO_' + String(e.J1 || 'other').toUpperCase()] || f.RHO_OTHER;
      return {
        species: e.J1, placement: e.J2, count, tags: e.J4 || '', girth: num(e.J5), h: num(e.J6), dbh: num(e.J5) / Math.PI, rho,
        perTreeKg: perTree, stockT: perTree * count / 1000,
        baseline: !p, prevGirth: p ? num(p.J5) : null, prevH: p ? num(p.J6) : null,
        sinkT: p ? (perTree - prevPerTree) * count / 1000 : 0,
        planted: num(e.J7), cutCount: num(cut.count), cutT: cutKg / 1000
      };
    }) : [];
    const cutT = treeRows.reduce((s, r) => s + r.cutT, 0);
    add('trees_cut', 'trees_cut', 'Trees cut (whole stock)', treeRows.reduce((s, r) => s + r.cutCount, 0), 'trees', 'trees × CO₂ per tree', cutT * 1000);
    const treeStockT = treeRows.reduce((s, r) => s + r.stockT, 0);
    const treeSinkT = treeRows.reduce((s, r) => s + r.sinkT, 0);
    const treeBaseline = treeRows.length > 0 && treeRows.every(r => r.baseline);

    // ---- Soil carbon change (this season)
    const haCult = num(a.B2) * vha;
    const soil = { applies: cultivates && !!a.K1 && !!a.K2, haCult, socRef: f['SOC_REF_' + String(a.B5 || 'mixed').toUpperCase()] || f.SOC_REF_MIXED, flu: f.FLU,
      fmg: f['FMG_' + String(a.K1 || 'conventional').toUpperCase()] || 1, fi: f['FI_' + String(a.K2 || 'medium').toUpperCase()] || 1, years: has(a.K3) ? num(a.K3) : null, sinkT: 0, credited: false };
    if (soil.applies) {
      soil.credited = soil.years === null || soil.years <= f.SOC_D;
      soil.stockTC = haCult * soil.socRef * soil.flu;
      if (soil.credited) soil.sinkT = haCult * soil.socRef * soil.flu * (soil.fmg * soil.fi - 1) / f.SOC_D * C_CO2 * days / 365;
    }

    const emissionsT = sources.reduce((s, x) => s + x.tCO2e, 0);
    const sinksT = treeSinkT + soil.sinkT;
    const netT = emissionsT - sinksT;
    const totalHa = num(a.B1) * vha;
    const perHaBase = haCult || totalHa;
    const solarKwh = num(a.I5);
    return {
      factors: f, vha, days, seasonType, consent, cultivates, livestock,
      totalV: num(a.B1), totalHa, cultV: num(a.B2), haCult, cropRows, sources, emissionsT, nSyn, livestockRows,
      treeRows, treeStockT, treeSinkT, treeBaseline, soil, sinksT, netT,
      intensity: perHaBase ? netT / perHaBase : null,
      cobenefits: { solarKwh, solarAvoidedT: solarKwh * f.ELEC / 1000, biogasCooking: a.I4 && a.I4.has === 'yes' ? num(a.I4.months) : 0, biogasPlant: a.H12 && a.H12.has === 'yes' ? { m3: num(a.H12.m3), working: a.H12.working } : null },
      kwhEstimated, tractorEstimated, pumpShare: share, prevVisit: prev ? prev.id : null
    };
  }

  const GROUPS = [
    { key: 'fertiliser', en: 'Fertiliser and manure', gu: 'ખાતર અને છાણિયું ખાતર' },
    { key: 'paddy', en: 'Paddy methane', gu: 'ડાંગરનો મિથેન' },
    { key: 'irrigation', en: 'Irrigation energy', gu: 'પિયત ઊર્જા' },
    { key: 'machinery', en: 'Farm machinery', gu: 'ખેત યંત્રો' },
    { key: 'residue', en: 'Residue burning', gu: 'અવશેષ બાળવા' },
    { key: 'livestock', en: 'Livestock', gu: 'પશુધન' },
    { key: 'household', en: 'Household energy', gu: 'ઘરગથ્થુ ઊર્જા' },
    { key: 'trees_cut', en: 'Trees cut', gu: 'કાપેલાં ઝાડ' }
  ];
  const byGroup = r => GROUPS.map(g => ({ ...g, tCO2e: r.sources.filter(s => s.group === g.key).reduce((x, s) => x + s.tCO2e, 0) }));

  App.calc = { assess, byGroup, GROUPS, FACTOR_META, DEFAULT_FACTORS, NPK_N, treeKgCO2 };
})();
