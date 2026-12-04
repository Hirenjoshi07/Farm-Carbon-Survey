/* Data-quality checks for the Mehsana questionnaire: plausibility warnings
   that never block submission. Thresholds are deliberately loose; adjust
   them here for local conditions. */
(function () {
  // Typical yields, man (20 kg) per vigha, Mehsana conditions (indicative).
  const TYPICAL_MAN = { wheat: 36, mustard: 14, cumin: 5.5, fennel: 12, isabgol: 8, potato: 200, castor: 16, cotton: 16, bajra: 22, jowar_fodder: 300, groundnut: 14, maize: 24, paddy: 34, vegetables: 140, lucerne: 400 };
  const num = v => { const x = parseFloat(v); return isFinite(x) ? x : null; };
  const r1 = v => Math.round(v * 10) / 10;

  function check(survey) {
    const a = survey.answers || {};
    const R = App.Q.rules;
    if (!R.consent(a)) return [];
    const out = [];
    const add = (section, id, en, gu) => out.push({ section, id, en, gu });
    const crop = v => App.Q.CROPS.find(x => x.v === v) || { en: v, gu: v };
    const tree = v => App.Q.TREES.find(x => x.v === v) || { en: v, gu: v };
    const vha = ((App.store.settings().factors || {}).VIGHA_HA) || App.calc.DEFAULT_FACTORS.VIGHA_HA;
    const crops = R.cultivates(a) ? (a.crops || []) : [];
    const tenant = (a.A9 || []).includes('tenant');

    // A4 vs the survey's season
    const season = App.store.season(survey.season);
    if (season && a.A4 && season.type && a.A4 !== season.type) add(1, 'A4', 'A4 says ' + a.A4 + ' but this survey belongs to ' + season.en + '. Check the season.', 'A4 માં ' + a.A4 + ' છે પણ આ સર્વે ' + season.gu + ' નો છે. ઋતુ તપાસો.');
    // Land
    if (R.cultivates(a)) {
      const B1 = num(a.B1), B2 = num(a.B2), B4 = num(a.B4);
      if (B1 !== null && B2 !== null && !tenant && B2 + (B4 || 0) > B1 + 0.5) add(2, 'B2', 'Cultivated + fallow area (' + r1(B2 + (B4 || 0)) + ' vigha) is more than the land owned (' + B1 + ' vigha), and the respondent is not a tenant.',
        'વાવેતર + પડતર વિસ્તાર (' + r1(B2 + (B4 || 0)) + ' વીઘા) માલિકીની જમીન (' + B1 + ' વીઘા) કરતાં વધુ છે, અને ઉત્તરદાતા ગણોતિયા નથી.');
      const cropArea = crops.reduce((s, c) => s + (num(c.C2) || 0), 0);
      if (B2 && cropArea && Math.abs(cropArea - B2) > Math.max(0.5, B2 * 0.1)) add(3, 'C2', 'Crop areas add up to ' + r1(cropArea) + ' vigha, but B2 says ' + B2 + ' vigha cultivated this season.',
        'પાકના વિસ્તારોનો સરવાળો ' + r1(cropArea) + ' વીઘા છે, પણ B2 માં ' + B2 + ' વીઘા વાવેતર છે.');
    }
    // Yields and nitrogen per crop
    crops.forEach(c => {
      const y = num(c.C6), typ = TYPICAL_MAN[c.C1], area = num(c.C2);
      if (y && typ && y > typ * 3) add(3, 'C6', crop(c.C1).en + ': yield ' + y + ' man/vigha is far above the usual ~' + typ + '. Check it is man (20 kg) per vigha, not total or kg.',
        crop(c.C1).gu + ': ઉત્પાદન ' + y + ' મણ/વીઘા સામાન્ય ~' + typ + ' કરતાં ઘણું વધારે છે. મણ પ્રતિ વીઘા છે, કુલ કે કિ.ગ્રા. નહીં તે તપાસો.');
      else if (y && typ && y < typ * 0.1) add(3, 'C6', crop(c.C1).en + ': yield ' + y + ' man/vigha is very low (usual ~' + typ + '). Confirm crop failure or check the unit.',
        crop(c.C1).gu + ': ઉત્પાદન ' + y + ' મણ/વીઘા ઘણું ઓછું છે (સામાન્ય ~' + typ + '). પાક નિષ્ફળ ગયો કે એકમ તપાસો.');
      if (area) {
        const npk = c.D3 || {}, oth = c.D5 || {};
        const n = (num(c.D1) || 0) * 45 * 0.46 + (num(c.D2) || 0) * 50 * 0.18 + (num(npk.bags) || 0) * 50 * (App.calc.NPK_N[npk.grade] || 0) + (num(c.D4) || 0) * 50 * 0.206 + (num(oth.kg) || 0) * (num(oth.npct) || 0) / 100 + (num(c.D6) || 0) * 0.02;
        const rate = n / (area * vha);
        if (rate > 350) add(4, 'D1', crop(c.C1).en + ' receives ' + Math.round(rate) + ' kg N/ha, above the usual maximum of about 350. Check that D1–D4 are bags for this crop only.',
          crop(c.C1).gu + ' ને ' + Math.round(rate) + ' કિ.ગ્રા. N/હે. મળે છે, જે સામાન્ય મહત્તમ ~350 કરતાં વધુ છે. D1–D4 ફક્ત આ પાકની થેલીઓ છે તે તપાસો.');
      }
    });
    // Irrigation energy
    if (R.cultivates(a) && (a.E1 === 'borewell' || a.E1 === 'pond')) {
      const kwh = num(a.E5), est = (num(a.E2) || 0) * (num(a.E3) || 0) * (num(a.E4) || 0) * 0.878;
      if (kwh && est && kwh > est * 1.4) add(5, 'E5', 'Bill units (' + kwh + ' kWh) are much higher than the pump estimate from E2–E4 (about ' + Math.round(est) + ' kWh). If the bill covers a shared borewell, record E6.',
        'બિલના યુનિટ (' + kwh + ') E2–E4 પરથી થતા અંદાજ (આશરે ' + Math.round(est) + ') કરતાં ઘણા વધુ છે. બોર વહેંચાયેલો હોય તો E6 લખો.');
    }
    // Machinery
    const B2 = num(a.B2), F1 = num(a.F1);
    if (R.cultivates(a) && B2 && F1 && F1 / B2 > 40) add(6, 'F1', 'Tractor diesel of ' + Math.round(F1 / B2) + ' litres per vigha this season is unusually high. Check F1 is litres for this farm only.',
      'આ ઋતુમાં પ્રતિ વીઘા ' + Math.round(F1 / B2) + ' લિટર ટ્રેક્ટર ડીઝલ અસામાન્ય રીતે વધુ છે. F1 ફક્ત આ ખેતરના લિટર છે તે તપાસો.');
    // Livestock and dung cross-checks (H11 vs D7, I3, H12/I4)
    if (R.keepsLivestock(a)) {
      const heads = ['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7'].reduce((s, k) => s + (num(a[k]) || 0), 0);
      const counted = ['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7'].some(k => a[k] !== undefined && a[k] !== '');
      if ((a.A9 || []).includes('livestock') && counted && heads === 0) add(8, 'H1', 'Respondent is a livestock owner but no animals are counted in H1–H7.', 'ઉત્તરદાતા પશુપાલક છે પણ H1–H7 માં કોઈ પશુ ગણ્યાં નથી.');
      if (a.H11 === 'biogas' && !(a.H12 && a.H12.has === 'yes')) add(8, 'H12', 'Dung goes to a biogas plant (H11), but H12 says there is no biogas plant.', 'છાણ બાયોગેસમાં જાય છે (H11), પણ H12 માં બાયોગેસ પ્લાન્ટ નથી.');
      if (a.H11 === 'cakes' && !(num(a.I3) > 0)) add(9, 'I3', 'Dung is made into cakes for fuel (H11), but no dung cakes are burnt in I3.', 'છાણાં બળતણ માટે બને છે (H11), પણ I3 માં છાણાં વપરાતાં નથી.');
      if (a.H11 === 'pit' && crops.length && !crops.some(c => num(c.D7) > 0)) add(4, 'D7', 'Manure goes from the pit to the field (H11), but no FYM is recorded for any crop in D7.', 'ઉકરડાનું ખાતર ખેતરમાં જાય છે (H11), પણ કોઈ પાકમાં D7 છાણિયું ખાતર નોંધાયું નથી.');
    }
    if (R.keepsLivestock(a) && a.I4 && a.I4.has === 'yes' && !(a.H12 && a.H12.has === 'yes')) add(9, 'I4', 'Cooking is done on biogas (I4), but H12 records no biogas plant.', 'રસોઈ બાયોગેસ પર થાય છે (I4), પણ H12 માં બાયોગેસ પ્લાન્ટ નથી.');
    // Trees: measurement mix-ups and comparison with the last visit
    const prev = App.store.previousVisit(survey);
    (a.trees || []).forEach(t => {
      const g = num(t.J5), h = num(t.J6);
      if ((g && g > 450) || (h && h > 35)) add(10, 'J5', tree(t.J1).en + ': girth ' + (g || '?') + ' cm and height ' + (h || '?') + ' m look too large. Check girth is in cm and height in metres.',
        tree(t.J1).gu + ': ઘેરાવો ' + (g || '?') + ' સે.મી. અને ઊંચાઈ ' + (h || '?') + ' મી. વધુ લાગે છે. એકમ તપાસો.');
      const p = prev && (prev.answers.trees || []).find(x => x.J1 === t.J1);
      if (p && g && num(p.J5) && g < num(p.J5) * 0.9) add(10, 'J5', tree(t.J1).en + ': girth ' + g + ' cm is smaller than last visit (' + p.J5 + ' cm). Re-measure the same tagged trees.',
        tree(t.J1).gu + ': ઘેરાવો ' + g + ' સે.મી. છેલ્લી મુલાકાત (' + p.J5 + ' સે.મી.) કરતાં ઓછો છે. એ જ ટેગ કરેલાં ઝાડ ફરી માપો.');
    });
    // Soil input level vs residue and manure answers (G1, D7, D9 feed K2)
    if (R.cultivates(a) && a.K2) {
      const fym = crops.some(c => num(c.D7) > 0), green = crops.some(c => c.D9 === 'yes'), returned = a.G1 === 'ploughed' || a.G1 === 'mulch';
      if (a.K2 === 'low' && (fym || returned)) add(11, 'K2', 'K2 is Low, but ' + (fym ? 'FYM is applied (D7)' : 'residue is returned to the soil (G1)') + '. Medium or higher may be more accurate.',
        'K2 ઓછો છે, પણ ' + (fym ? 'છાણિયું ખાતર નખાય છે (D7)' : 'અવશેષ જમીનમાં જાય છે (G1)') + '. મધ્યમ કે વધુ વધુ યોગ્ય હોઈ શકે.');
      if (a.K2 === 'high_manure' && !fym) add(11, 'K2', 'K2 is High with manure, but no FYM is recorded in D7 this season.', 'K2 છાણિયા ખાતર સાથે વધુ છે, પણ આ ઋતુમાં D7 માં છાણિયું ખાતર નથી.');
      if (a.K2 === 'high' && !green && !returned) add(11, 'K2', 'K2 is High without manure, but no green manure (D9) or residue return (G1) is recorded.', 'K2 વધુ (ખાતર વિના) છે, પણ લીલો પડવાશ (D9) કે અવશેષ પાછા (G1) નોંધાયા નથી.');
    }
    return out;
  }

  App.quality = { check, TYPICAL_MAN };
})();
