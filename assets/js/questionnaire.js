/* =========================================================================
   Mehsana Farm Carbon Survey — questionnaire (76 questions, 12 sections)
   Source: "Mehsana Farm Carbon Survey – Questionnaire & Emission Factors".

   This file is data only. Saved answers are keyed by question `id`, so keep
   IDs stable once fieldwork starts. Calculations (calc.js) read the IDs listed
   in README.md.

   Question fields
     id, en, gu      code and text in English and Gujarati
     type            auto | text | textarea | number | date | radio | select |
                     checkbox | gps | photos | compound | group
     unit            key into UNITS
     help            { en, gu }
     req             required for submission
     showIf          (answers, entry?) => boolean
     warn            (answers) => { en, gu } | null   (soft check)
     options         [{ v, en, gu, exclusive? }]
     optionsFrom     'surveyors' — active user accounts
     parts           compound questions: [{ k, type, en, gu, unit, options, showIf(value) }]
     points          gps questions: [{ k, en, gu, req }]
   Groups repeat a set of fields per entry. A group with `source` shows one
   block per entry of another group (Section D: one block per crop).
   Sections may have showIf: a hidden section is "not applicable".
   ========================================================================= */
(function () {
  const yesNo = [{ v: 'yes', en: 'Yes', gu: 'હા' }, { v: 'no', en: 'No', gu: 'ના' }];

  const UNITS = {
    vigha: { en: 'vigha', gu: 'વીઘા' }, days: { en: 'days', gu: 'દિવસ' }, manPerVigha: { en: 'man (20 kg) / vigha', gu: 'મણ (20 કિ.ગ્રા.) / વીઘા' },
    bags45: { en: 'bags of 45 kg', gu: '45 કિ.ગ્રા.ની થેલી' }, bags50: { en: 'bags of 50 kg', gu: '50 કિ.ગ્રા.ની થેલી' }, kg: { en: 'kg', gu: 'કિ.ગ્રા.' },
    pct: { en: '% N', gu: '% N' }, bottles: { en: 'bottles of 500 ml', gu: '500 મિ.લી.ની બોટલ' }, trolleys: { en: 'tractor trolleys', gu: 'ટ્રેક્ટર ટ્રોલી' },
    hp: { en: 'HP', gu: 'હો.પા.' }, hoursDay: { en: 'hours / day', gu: 'કલાક / દિવસ' }, kwhSeason: { en: 'kWh this season', gu: 'યુનિટ (આ ઋતુ)' },
    farmers: { en: 'farmers', gu: 'ખેડૂતો' }, litresSeason: { en: 'litres this season', gu: 'લિટર (આ ઋતુ)' }, litres: { en: 'litres', gu: 'લિટર' },
    passes: { en: 'passes', gu: 'વાર' }, hours: { en: 'hours', gu: 'કલાક' }, head: { en: 'head', gu: 'પશુ' }, litresDay: { en: 'litres / day', gu: 'લિટર / દિવસ' },
    kgDay: { en: 'kg / day', gu: 'કિ.ગ્રા. / દિવસ' }, months: { en: 'months / year', gu: 'મહિના / વર્ષ' }, cylinders: { en: 'cylinders of 14.2 kg', gu: '14.2 કિ.ગ્રા.ના બાટલા' },
    trees: { en: 'trees', gu: 'ઝાડ' }, cm: { en: 'cm', gu: 'સે.મી.' }, m: { en: 'm', gu: 'મી.' }, years: { en: 'years', gu: 'વર્ષ' }, m3: { en: 'm³', gu: 'ઘનમીટર' }
  };

  const SEASONS = [
    { v: 'rabi', en: 'Rabi (Nov–Mar)', gu: 'રવી (નવેમ્બર–માર્ચ)' },
    { v: 'summer', en: 'Summer (Mar–Jun)', gu: 'ઉનાળુ (માર્ચ–જૂન)' },
    { v: 'kharif', en: 'Kharif (Jun–Oct)', gu: 'ખરીફ (જૂન–ઑક્ટોબર)' }
  ];
  const TALUKAS = [
    { v: 'Mehsana', en: 'Mehsana', gu: 'મહેસાણા', code: 'MEH' }, { v: 'Kadi', en: 'Kadi', gu: 'કડી', code: 'KAD' },
    { v: 'Becharaji', en: 'Becharaji', gu: 'બેચરાજી', code: 'BEC' }, { v: 'Jotana', en: 'Jotana', gu: 'જોટાણા', code: 'JOT' },
    { v: 'Kheralu', en: 'Kheralu', gu: 'ખેરાલુ', code: 'KHE' }, { v: 'Satlasana', en: 'Satlasana', gu: 'સતલાસણા', code: 'SAT' },
    { v: 'Unjha', en: 'Unjha', gu: 'ઊંઝા', code: 'UNJ' }, { v: 'Vadnagar', en: 'Vadnagar', gu: 'વડનગર', code: 'VAD' },
    { v: 'Vijapur', en: 'Vijapur', gu: 'વિજાપુર', code: 'VIJ' }, { v: 'Visnagar', en: 'Visnagar', gu: 'વિસનગર', code: 'VIS' },
    { v: 'Other', en: 'Other', gu: 'અન્ય', code: 'OTH' }
  ];
  const CROPS = [
    { v: 'wheat', en: 'Wheat', gu: 'ઘઉં' }, { v: 'mustard', en: 'Mustard', gu: 'રાઈ' }, { v: 'cumin', en: 'Cumin', gu: 'જીરું' },
    { v: 'fennel', en: 'Fennel', gu: 'વરિયાળી' }, { v: 'isabgol', en: 'Isabgol', gu: 'ઇસબગુલ' }, { v: 'potato', en: 'Potato', gu: 'બટાટા' },
    { v: 'castor', en: 'Castor', gu: 'દિવેલા' }, { v: 'cotton', en: 'Cotton', gu: 'કપાસ' }, { v: 'bajra', en: 'Bajra', gu: 'બાજરી' },
    { v: 'jowar_fodder', en: 'Jowar (fodder)', gu: 'જુવાર (ઘાસચારો)' }, { v: 'groundnut', en: 'Groundnut', gu: 'મગફળી' }, { v: 'maize', en: 'Maize', gu: 'મકાઈ' },
    { v: 'paddy', en: 'Paddy', gu: 'ડાંગર' }, { v: 'vegetables', en: 'Vegetables', gu: 'શાકભાજી' }, { v: 'lucerne', en: 'Lucerne', gu: 'રજકો' },
    { v: 'other', en: 'Other', gu: 'અન્ય' }
  ];
  const NPK_GRADES = [
    { v: '10:26:26', en: '10:26:26', gu: '10:26:26' }, { v: '12:32:16', en: '12:32:16', gu: '12:32:16' }, { v: '20:20:0:13', en: '20:20:0:13', gu: '20:20:0:13' }
  ];
  const TREES = [
    { v: 'neem', en: 'Neem', gu: 'લીમડો' }, { v: 'desi_baval', en: 'Desi baval', gu: 'દેશી બાવળ' }, { v: 'gando_baval', en: 'Gando baval', gu: 'ગાંડો બાવળ' },
    { v: 'khijdo', en: 'Khijdo', gu: 'ખીજડો' }, { v: 'eucalyptus', en: 'Eucalyptus', gu: 'નીલગિરિ' }, { v: 'mango', en: 'Mango', gu: 'આંબો' },
    { v: 'arduso', en: 'Arduso', gu: 'અરડૂસો' }, { v: 'teak', en: 'Teak', gu: 'સાગ' }, { v: 'other', en: 'Other', gu: 'અન્ય' }
  ];
  const PHOTO_TAGS = [
    { v: 'fertiliser', en: 'Fertiliser bags', gu: 'ખાતરની થેલી' }, { v: 'pump', en: 'Pump plate', gu: 'પંપની પ્લેટ' },
    { v: 'animals', en: 'Animals', gu: 'પશુઓ' }, { v: 'trees', en: 'Tagged trees', gu: 'ટેગ કરેલાં ઝાડ' },
    { v: 'residue', en: 'Residue', gu: 'અવશેષ' }, { v: 'other', en: 'Other', gu: 'અન્ય' }
  ];

  const list = (a, q) => Array.isArray(a[q]) ? a[q] : [];
  const n = v => (v === '' || v === null || v === undefined || isNaN(v)) ? null : Number(v);
  // Visibility rules from the questionnaire's "How the app converts the answer" column.
  const consent = a => a.A10 !== 'no';
  const cultivates = a => consent(a) && (!list(a, 'A9').length || list(a, 'A9').some(t => t === 'owner' || t === 'tenant'));
  const keepsLivestock = a => consent(a) && (!list(a, 'A9').length || list(a, 'A9').includes('livestock'));
  const pumped = a => a.E1 === 'borewell' || a.E1 === 'pond';

  const SECTIONS = [
    {
      code: 'A', en: 'Survey details', gu: 'સર્વેની વિગતો',
      intro: { en: 'Identify the farm, the visit and the respondent.', gu: 'ખેતર, મુલાકાત અને ઉત્તરદાતાની ઓળખ.' },
      questions: [
        { id: 'A1', type: 'auto', source: 'farmerId', en: 'Farmer ID', gu: 'ખેડૂત ઓળખ નંબર', help: { en: 'TALUKA-VILLAGE-001, assigned at registration. The same ID is used on every repeat visit.', gu: 'તાલુકો-ગામ-001, નોંધણી વખતે મળે છે. દરેક મુલાકાતમાં આ જ નંબર વપરાય છે.' } },
        { id: 'A2', type: 'select', req: true, optionsFrom: 'surveyors', en: 'Surveyor name', gu: 'સર્વેયરનું નામ' },
        { id: 'A3', type: 'date', req: true, en: 'Date of visit', gu: 'મુલાકાતની તારીખ' },
        { id: 'A4', type: 'radio', req: true, en: 'Season being recorded', gu: 'કઈ ઋતુની માહિતી છે?', options: SEASONS,
          help: { en: 'Sets the season length used to pro-rate livestock and household energy.', gu: 'પશુધન અને ઘરગથ્થુ ઊર્જાની ગણતરી માટે ઋતુની લંબાઈ નક્કી કરે છે.' } },
        { id: 'A5', type: 'select', req: true, en: 'Taluka', gu: 'તાલુકો', options: TALUKAS },
        { id: 'A6', type: 'text', req: true, en: 'Village', gu: 'ગામ' },
        { id: 'A7', type: 'gps', req: true, showIf: consent, en: 'GPS location of farm and house', gu: 'ખેતર અને ઘરનું GPS લોકેશન',
          points: [{ k: 'farm', en: 'Farm', gu: 'ખેતર', req: true }, { k: 'house', en: 'House', gu: 'ઘર' }],
          help: { en: 'Capture the farm while standing in the main field, and the house when you are there.', gu: 'મુખ્ય ખેતરમાં ઊભા રહી ખેતરનું અને ઘરે હો ત્યારે ઘરનું સ્થાન મેળવો.' } },
        { id: 'A8', type: 'compound', showIf: consent, en: 'Respondent name and mobile', gu: 'ઉત્તરદાતાનું નામ અને મોબાઇલ નંબર',
          help: { en: 'Record only with the respondent\'s consent.', gu: 'ઉત્તરદાતાની સંમતિ હોય તો જ લખો.' },
          parts: [{ k: 'name', type: 'text', en: 'Name', gu: 'નામ' }, { k: 'mobile', type: 'text', en: 'Mobile', gu: 'મોબાઇલ', mobile: true }] },
        { id: 'A9', type: 'checkbox', req: true, en: 'Respondent type', gu: 'ઉત્તરદાતાનો પ્રકાર',
          help: { en: 'Select all that apply. This decides which sections are asked.', gu: 'લાગુ પડતા બધા પસંદ કરો. કયા વિભાગ પૂછવા તે આના પરથી નક્કી થાય છે.' },
          options: [{ v: 'owner', en: 'Owner-cultivator', gu: 'માલિક-ખેડૂત' }, { v: 'tenant', en: 'Tenant or sharecropper', gu: 'ગણોતિયા કે ભાગિયા' },
            { v: 'landowner', en: 'Land owner (not cultivating)', gu: 'જમીન માલિક (ખેતી કરતા નથી)' }, { v: 'livestock', en: 'Livestock owner', gu: 'પશુપાલક' }] },
        { id: 'A10', type: 'radio', req: true, en: 'Consent to give information', gu: 'માહિતી આપવા માટે સંમતિ છે?', options: yesNo,
          warn: a => a.A10 === 'no' ? { en: 'Stop the survey here. Thank the respondent. You can submit the survey to record the refusal.', gu: 'સર્વે અહીં જ બંધ કરો. ઉત્તરદાતાનો આભાર માનો. ઇનકાર નોંધવા સર્વે સબમિટ કરી શકો છો.' } : null }
      ]
    },
    {
      code: 'B', en: 'Land', gu: 'જમીન', showIf: consent,
      intro: { en: 'Record land in vigha. Confirm the vigha size used in this village.', gu: 'જમીન વીઘામાં લખો. આ ગામમાં વીઘાનું માપ ચકાસો.' },
      questions: [
        { id: 'B1', type: 'number', unit: 'vigha', req: true, min: 0, max: 2000, en: 'Total land owned', gu: 'કુલ જમીન કેટલી છે?' },
        { id: 'B2', type: 'number', unit: 'vigha', req: true, min: 0, max: 2000, en: 'Area cultivated this season', gu: 'આ ઋતુમાં વાવેતર વિસ્તાર', showIf: cultivates },
        { id: 'B3', type: 'number', unit: 'vigha', min: 0, max: 2000, en: 'Area irrigated this season', gu: 'આ ઋતુમાં પિયત વિસ્તાર', showIf: cultivates,
          warn: a => { const c = n(a.B2), i = n(a.B3); return c !== null && i !== null && i > c + 0.01 ? { en: 'Irrigated area (' + i + ' vigha) is more than the area cultivated (' + c + ' vigha).', gu: 'પિયત વિસ્તાર (' + i + ' વીઘા) વાવેતર વિસ્તાર (' + c + ' વીઘા) કરતાં વધુ છે.' } : null; } },
        { id: 'B4', type: 'number', unit: 'vigha', min: 0, max: 2000, en: 'Area left fallow this season', gu: 'પડતર રાખેલ વિસ્તાર', showIf: cultivates },
        { id: 'B5', type: 'radio', req: true, en: 'Soil type', gu: 'જમીનનો પ્રકાર', options: [
          { v: 'goradu', en: 'Goradu (sandy loam)', gu: 'ગોરાડુ' }, { v: 'retal', en: 'Retal (sandy)', gu: 'રેતાળ' },
          { v: 'kali', en: 'Kali (black)', gu: 'કાળી' }, { v: 'mixed', en: 'Mixed', gu: 'મિશ્ર' }] },
        { id: 'B6', type: 'radio', en: 'Any land-use change since last visit', gu: 'છેલ્લી મુલાકાત પછી જમીનના ઉપયોગમાં ફેરફાર?', options: [
          { v: 'none', en: 'None', gu: 'કોઈ નહીં' }, { v: 'fallow_crop', en: 'Fallow → crop', gu: 'પડતર → પાક' },
          { v: 'crop_orchard', en: 'Crop → orchard or plantation', gu: 'પાક → બગીચો કે વાવેતર' }, { v: 'trees_cleared', en: 'Trees cleared', gu: 'ઝાડ કાપી નાખ્યાં' },
          { v: 'non_farm', en: 'Converted to non-farm use', gu: 'બિન-ખેતી ઉપયોગમાં ફેરવ્યું' }],
          warn: a => a.B6 && a.B6 !== 'none' ? { en: 'Land-use change: tree and soil stocks will need a new baseline. Note details in L2.', gu: 'જમીન ઉપયોગમાં ફેરફાર: ઝાડ અને જમીનના જથ્થાનો નવો આધાર લેવો પડશે. L2 માં વિગત લખો.' } : null }
      ]
    },
    {
      code: 'C', en: 'Crops', gu: 'પાક', showIf: cultivates,
      intro: { en: 'Add each crop grown this season. Fertiliser for each crop is recorded in the next section.', gu: 'આ ઋતુમાં લીધેલો દરેક પાક ઉમેરો. દરેક પાકનું ખાતર આગળના વિભાગમાં નોંધાશે.' },
      questions: [
        { id: 'crops', type: 'group', req: true, en: 'Crops recorded', gu: 'નોંધાયેલા પાક', item: { en: 'Crop', gu: 'પાક' }, add: { en: 'Add another crop', gu: 'બીજો પાક ઉમેરો' }, addFirst: { en: 'Add a crop', gu: 'પાક ઉમેરો' },
          empty: { en: 'No crops recorded yet. Add each crop grown this season.', gu: 'હજુ કોઈ પાક નોંધાયો નથી.' },
          fields: [
            { id: 'C1', type: 'select', req: true, en: 'Crop grown', gu: 'કયો પાક વાવ્યો?', options: CROPS },
            { id: 'C2', type: 'number', unit: 'vigha', req: true, min: 0, max: 2000, en: 'Area under this crop', gu: 'આ પાકનો વિસ્તાર' },
            { id: 'C3', type: 'radio', en: 'Irrigation method', gu: 'પિયત પદ્ધતિ', options: [
              { v: 'flood', en: 'Flood or furrow', gu: 'રેલાવીને / ધોરિયા' }, { v: 'drip', en: 'Drip', gu: 'ટપક' },
              { v: 'sprinkler', en: 'Sprinkler', gu: 'ફુવારા' }, { v: 'rainfed', en: 'Rainfed', gu: 'વરસાદ આધારિત' }] },
            { id: 'C4', type: 'radio', req: true, en: 'Paddy only: water regime', gu: 'ડાંગર: ખેતરમાં પાણી કેવી રીતે રાખ્યું?', showIf: (a, e) => e && e.C1 === 'paddy', options: [
              { v: 'flooded', en: 'Always flooded', gu: 'હંમેશાં પાણી ભરેલું' }, { v: 'once', en: 'Drained once', gu: 'એક વાર પાણી કાઢ્યું' },
              { v: 'multiple', en: 'Drained 2 or more times', gu: '2 કે વધુ વાર પાણી કાઢ્યું' }] },
            { id: 'C5', type: 'number', unit: 'days', min: 30, max: 200, en: 'Paddy only: days in field', gu: 'ડાંગર: ખેતરમાં કેટલા દિવસ રહ્યો?', showIf: (a, e) => e && e.C1 === 'paddy',
              help: { en: 'Leave blank to use 120 days.', gu: 'ખાલી રાખશો તો 120 દિવસ ગણાશે.' } },
            { id: 'C6', type: 'number', unit: 'manPerVigha', min: 0, max: 5000, en: 'Yield', gu: 'ઉત્પાદન કેટલું થયું?', help: { en: '1 man = 20 kg.', gu: '1 મણ = 20 કિ.ગ્રા.' } }
          ] }
      ]
    },
    {
      code: 'D', en: 'Fertiliser and manure', gu: 'ખાતર અને છાણિયું ખાતર', showIf: cultivates,
      intro: { en: 'Answer for each crop recorded in Section 3. Leave blank or 0 if not used.', gu: 'વિભાગ 3 માં નોંધેલા દરેક પાક માટે જવાબ આપો. ન વાપર્યું હોય તો ખાલી કે 0 રાખો.' },
      questions: [
        { id: 'cropInputs', type: 'group', source: 'crops', en: 'Fertiliser and manure by crop', gu: 'પાક પ્રમાણે ખાતર', item: { en: 'Crop', gu: 'પાક' },
          empty: { en: 'Record the crops in Section 3 first.', gu: 'પહેલાં વિભાગ 3 માં પાક નોંધો.' },
          fields: [
            { id: 'D1', type: 'number', unit: 'bags45', min: 0, max: 2000, step: 0.5, en: 'Urea used', gu: 'યુરિયા કેટલી થેલી વાપરી?' },
            { id: 'D2', type: 'number', unit: 'bags50', min: 0, max: 2000, step: 0.5, en: 'DAP used', gu: 'ડીએપી કેટલી થેલી?' },
            { id: 'D3', type: 'compound', en: 'NPK complex: grade and bags', gu: 'એનપીકે ખાતર: ગ્રેડ અને થેલી',
              parts: [{ k: 'grade', type: 'select', en: 'Grade', gu: 'ગ્રેડ', options: NPK_GRADES }, { k: 'bags', type: 'number', unit: 'bags50', en: 'Bags', gu: 'થેલી', min: 0, max: 2000 }] },
            { id: 'D4', type: 'number', unit: 'bags50', min: 0, max: 2000, step: 0.5, en: 'Ammonium sulphate used', gu: 'એમોનિયમ સલ્ફેટ કેટલી થેલી?' },
            { id: 'D5', type: 'compound', en: 'Any other nitrogen fertiliser', gu: 'અન્ય નાઇટ્રોજન ખાતર', help: { en: 'Read N% from the bag.', gu: 'N% થેલી પરથી વાંચો.' },
              parts: [{ k: 'kg', type: 'number', unit: 'kg', en: 'Quantity', gu: 'જથ્થો', min: 0, max: 100000 }, { k: 'npct', type: 'number', unit: 'pct', en: 'Nitrogen', gu: 'નાઇટ્રોજન', min: 0, max: 46 }] },
            { id: 'D6', type: 'number', unit: 'bottles', min: 0, max: 500, en: 'Nano urea', gu: 'નેનો યુરિયા કેટલી બોટલ?', help: { en: 'About 20 g N per 500 ml bottle.', gu: '500 મિ.લી.ની બોટલમાં આશરે 20 ગ્રામ N.' } },
            { id: 'D7', type: 'number', unit: 'trolleys', min: 0, max: 500, step: 0.5, en: 'FYM / compost applied', gu: 'છાણિયું ખાતર કેટલી ટ્રોલી નાખ્યું?', help: { en: 'One tractor trolley ≈ 3 tonnes.', gu: 'એક ટ્રેક્ટર ટ્રોલી ≈ 3 ટન.' } },
            { id: 'D8', type: 'number', unit: 'kg', min: 0, max: 100000, en: 'Vermicompost applied', gu: 'વર્મીકમ્પોસ્ટ કેટલું?' },
            { id: 'D9', type: 'radio', en: 'Green manure or bio-fertiliser used', gu: 'લીલો પડવાશ કે જૈવિક ખાતર વાપર્યું?', options: yesNo,
              help: { en: 'Dhaincha, sunhemp, Rhizobium, PSB etc.', gu: 'ઇક્કડ, શણ, રાઇઝોબિયમ, PSB વગેરે.' } }
          ] }
      ]
    },
    {
      code: 'E', en: 'Irrigation energy', gu: 'પિયત ઊર્જા', showIf: cultivates,
      questions: [
        { id: 'E1', type: 'radio', req: true, en: 'Main water source', gu: 'પિયત પાણીનો મુખ્ય સ્ત્રોત', options: [
          { v: 'borewell', en: 'Borewell – electric', gu: 'બોરવેલ – વીજળી' }, { v: 'well_diesel', en: 'Well – diesel engine', gu: 'કૂવો – ડીઝલ એન્જિન' },
          { v: 'solar', en: 'Solar pump', gu: 'સોલાર પંપ' }, { v: 'canal', en: 'Canal (Narmada)', gu: 'નહેર (નર્મદા)' },
          { v: 'pond', en: 'Farm pond', gu: 'ખેત તલાવડી' }, { v: 'rainfed', en: 'Rainfed', gu: 'વરસાદ આધારિત' }],
          help: { en: 'Solar, canal and rainfed have no pumping emission.', gu: 'સોલાર, નહેર અને વરસાદ આધારિતમાં પંપનું ઉત્સર્જન નથી.' } },
        { id: 'E2', type: 'number', unit: 'hp', min: 0, max: 200, en: 'Pump motor rating', gu: 'મોટર કેટલા HP ની છે?', showIf: pumped },
        { id: 'E3', type: 'number', unit: 'hoursDay', min: 0, max: 24, en: 'Pumping hours per day', gu: 'રોજ કેટલા કલાક મોટર ચાલે?', showIf: pumped },
        { id: 'E4', type: 'number', unit: 'days', min: 0, max: 200, en: 'Irrigation days this season', gu: 'આ ઋતુમાં કેટલા દિવસ પિયત કર્યું?', showIf: pumped },
        { id: 'E5', type: 'number', unit: 'kwhSeason', min: 0, max: 500000, en: 'Electricity units from bill or meter (if available)', gu: 'વીજ બિલ/મીટર પ્રમાણે યુનિટ', showIf: pumped,
          help: { en: 'When given, this replaces the estimate from E2–E4.', gu: 'આ આપશો તો E2–E4 પરથી થતા અંદાજને બદલે આ વપરાશે.' } },
        { id: 'E6', type: 'number', unit: 'farmers', min: 1, max: 100, en: 'Borewell shared by how many farmers', gu: 'બોર કેટલા ખેડૂતો વચ્ચે છે?', showIf: a => a.E1 === 'borewell',
          help: { en: 'If the hours or units are for the whole borewell, the pump emission is divided by this number.', gu: 'કલાક કે યુનિટ આખા બોરના હોય તો પંપનું ઉત્સર્જન આ સંખ્યાથી ભાગાય છે.' } },
        { id: 'E7', type: 'number', unit: 'litres', min: 0, max: 100000, en: 'Diesel used for pump', gu: 'પંપ માટે ડીઝલ કેટલું?', showIf: a => a.E1 === 'well_diesel' || a.E1 === 'pond' }
      ]
    },
    {
      code: 'F', en: 'Farm machinery', gu: 'ખેત યંત્રો', showIf: cultivates,
      questions: [
        { id: 'F1', type: 'number', unit: 'litresSeason', min: 0, max: 50000, en: 'Diesel used for tractor (own + hired)', gu: 'ટ્રેક્ટર માટે કેટલું ડીઝલ વપરાયું?' },
        { id: 'F2', type: 'compound', en: 'If litres not known: tractor operations', gu: 'ખેડ, રોટાવેટર, વાવણી કેટલી વાર કરી?', showIf: a => a.F1 === undefined || a.F1 === '',
          help: { en: 'Number of passes (ploughing, rotavator, sowing) and the area covered.', gu: 'કેટલી વાર (ખેડ, રોટાવેટર, વાવણી) અને કેટલા વિસ્તારમાં.' },
          parts: [{ k: 'passes', type: 'number', unit: 'passes', en: 'Passes', gu: 'વાર', min: 0, max: 50 }, { k: 'vigha', type: 'number', unit: 'vigha', en: 'Area', gu: 'વિસ્તાર', min: 0, max: 2000 }] },
        { id: 'F3', type: 'number', unit: 'hours', min: 0, max: 2000, en: 'Harvester / thresher hours', gu: 'હાર્વેસ્ટર/થ્રેશર કેટલા કલાક ચાલ્યું?' },
        { id: 'F4', type: 'number', unit: 'litres', min: 0, max: 50000, en: 'Petrol for farm use (sprayer, farm bike)', gu: 'ખેતી માટે પેટ્રોલ કેટલું?' }
      ]
    },
    {
      code: 'G', en: 'Crop residue', gu: 'પાકના અવશેષ', showIf: cultivates,
      questions: [
        { id: 'G1', type: 'radio', req: true, en: 'How was crop residue handled?', gu: 'પાકના અવશેષ (કડબ, સાંઠી)નું શું કર્યું?', options: [
          { v: 'burnt', en: 'Burnt in field', gu: 'ખેતરમાં બાળ્યા' }, { v: 'ploughed', en: 'Ploughed in', gu: 'જમીનમાં દાટ્યા' },
          { v: 'fed', en: 'Fed to cattle', gu: 'પશુને ખવડાવ્યા' }, { v: 'sold', en: 'Sold', gu: 'વેચ્યા' },
          { v: 'fuel', en: 'Used as fuel', gu: 'બળતણમાં વાપર્યા' }, { v: 'mulch', en: 'Left as mulch', gu: 'આચ્છાદન તરીકે રાખ્યા' }] },
        { id: 'G2', type: 'number', unit: 'vigha', req: true, min: 0, max: 2000, en: 'Area where residue was burnt', gu: 'કેટલા વિઘામાં અવશેષ બાળ્યા?', showIf: a => a.G1 === 'burnt' },
        { id: 'G3', type: 'radio', req: true, en: 'Crop whose residue was burnt', gu: 'કયા પાકના અવશેષ બાળ્યા?', showIf: a => a.G1 === 'burnt', options: [
          { v: 'cotton', en: 'Cotton', gu: 'કપાસ' }, { v: 'castor', en: 'Castor', gu: 'દિવેલા' }, { v: 'wheat', en: 'Wheat', gu: 'ઘઉં' }, { v: 'other', en: 'Other', gu: 'અન્ય' }] }
      ]
    },
    {
      code: 'H', en: 'Livestock', gu: 'પશુધન', showIf: keepsLivestock,
      intro: { en: 'Count animals present on the day of the visit. Enter 0 for none.', gu: 'મુલાકાતના દિવસે હાજર પશુઓ ગણો. ન હોય તો 0 લખો.' },
      questions: [
        { id: 'H1', type: 'number', unit: 'head', min: 0, max: 2000, en: 'Indigenous cows – milking + dry (Kankrej, Gir)', gu: 'દેશી ગાય (દૂઝણી + વસૂકેલી)' },
        { id: 'H2', type: 'number', unit: 'head', min: 0, max: 2000, en: 'Crossbred cows – milking + dry (HF, Jersey)', gu: 'સંકર ગાય (દૂઝણી + વસૂકેલી)' },
        { id: 'H3', type: 'number', unit: 'head', min: 0, max: 2000, en: 'Heifers, calves and bullocks', gu: 'વાછરડી, વાછરડા અને બળદ' },
        { id: 'H4', type: 'number', unit: 'head', min: 0, max: 2000, en: 'Buffaloes, all ages (Mehsani etc.)', gu: 'ભેંસ (પાડા-પાડી સહિત)' },
        { id: 'H5', type: 'number', unit: 'head', min: 0, max: 5000, en: 'Sheep', gu: 'ઘેટાં' },
        { id: 'H6', type: 'number', unit: 'head', min: 0, max: 5000, en: 'Goats', gu: 'બકરાં' },
        { id: 'H7', type: 'number', unit: 'head', min: 0, max: 500, en: 'Camels', gu: 'ઊંટ' },
        { id: 'H8', type: 'number', unit: 'litresDay', min: 0, max: 60, step: 0.1, en: 'Average milk per milking animal', gu: 'દૂઝણા પશુ દીઠ રોજ કેટલું દૂધ?' },
        { id: 'H9', type: 'compound', en: 'Feed per adult animal per day', gu: 'પશુ દીઠ રોજ લીલો ચારો, સૂકો ચારો, દાણ',
          parts: [{ k: 'green', type: 'number', unit: 'kg', en: 'Green fodder', gu: 'લીલો ચારો', min: 0, max: 100 },
            { k: 'dry', type: 'number', unit: 'kg', en: 'Dry fodder', gu: 'સૂકો ચારો', min: 0, max: 60 },
            { k: 'feed', type: 'number', unit: 'kg', en: 'Cattle feed', gu: 'દાણ', min: 0, max: 30 }] },
        { id: 'H10', type: 'number', unit: 'hours', min: 0, max: 24, en: 'Grazing hours per day', gu: 'રોજ કેટલા કલાક ચરવા જાય?' },
        { id: 'H11', type: 'radio', en: 'How is dung used?', gu: 'છાણનો ઉપયોગ શેમાં થાય છે?', options: [
          { v: 'pit', en: 'Manure pit/heap → field', gu: 'ઉકરડો/ખાડો → ખેતર' }, { v: 'biogas', en: 'Biogas plant', gu: 'બાયોગેસ પ્લાન્ટ' },
          { v: 'cakes', en: 'Dung cakes for fuel', gu: 'બળતણ માટે છાણાં' }, { v: 'sold', en: 'Sold to dairy or bio-CNG', gu: 'ડેરી કે બાયો-CNG ને વેચ્યું' },
          { v: 'mixed', en: 'Mixed', gu: 'મિશ્ર' }] },
        { id: 'H12', type: 'compound', en: 'Biogas plant: size and working?', gu: 'બાયોગેસ પ્લાન્ટ છે? કેટલા ઘનમીટર? ચાલુ છે?',
          parts: [{ k: 'has', type: 'radio', en: 'Biogas plant', gu: 'બાયોગેસ પ્લાન્ટ', options: yesNo },
            { k: 'm3', type: 'number', unit: 'm3', en: 'Size', gu: 'કદ', min: 0, max: 200, showIf: v => v.has === 'yes' },
            { k: 'working', type: 'radio', en: 'Working', gu: 'ચાલુ છે', options: yesNo, showIf: v => v.has === 'yes' }] }
      ]
    },
    {
      code: 'I', en: 'Household energy', gu: 'ઘરગથ્થુ ઊર્જા', showIf: consent,
      questions: [
        { id: 'I1', type: 'number', unit: 'cylinders', min: 0, max: 50, en: 'LPG cylinders used this season', gu: 'આ ઋતુમાં ગેસના કેટલા બાટલા વપરાયા?' },
        { id: 'I2', type: 'number', unit: 'kgDay', min: 0, max: 100, step: 0.5, en: 'Firewood burnt per day', gu: 'રોજ કેટલું લાકડું બળતણમાં વપરાય?' },
        { id: 'I3', type: 'number', unit: 'kgDay', min: 0, max: 100, step: 0.5, en: 'Dung cakes burnt per day', gu: 'રોજ કેટલાં છાણાં બળતણમાં વપરાય?' },
        { id: 'I4', type: 'compound', en: 'Is cooking done on biogas?', gu: 'રસોઈ બાયોગેસ પર થાય છે?',
          parts: [{ k: 'has', type: 'radio', en: 'Biogas cooking', gu: 'બાયોગેસ પર રસોઈ', options: yesNo },
            { k: 'months', type: 'number', unit: 'months', en: 'Months per year', gu: 'વર્ષમાં મહિના', min: 0, max: 12, showIf: v => v.has === 'yes' }] },
        { id: 'I5', type: 'number', unit: 'kwhSeason', min: 0, max: 100000, en: 'Units generated by rooftop/farm solar', gu: 'સોલાર પેનલથી કેટલા યુનિટ બન્યા?',
          help: { en: 'Reported separately as avoided emissions.', gu: 'ટાળેલા ઉત્સર્જન તરીકે અલગ દર્શાવાય છે.' } }
      ]
    },
    {
      code: 'J', en: 'Trees (carbon sink)', gu: 'ઝાડ (કાર્બન શોષક)', showIf: consent,
      intro: { en: 'One entry per species. Tag 3–5 trees per species and re-measure the same trees on every visit.', gu: 'દરેક જાત માટે એક નોંધ. દરેક જાતનાં 3–5 ઝાડને ટેગ કરો અને દરેક મુલાકાતે એ જ ઝાડ માપો.' },
      questions: [
        { id: 'trees', type: 'group', en: 'Tree inventory', gu: 'ઝાડની યાદી', item: { en: 'Species', gu: 'જાત' }, add: { en: 'Add another species', gu: 'બીજી જાત ઉમેરો' }, addFirst: { en: 'Add a species', gu: 'જાત ઉમેરો' },
          empty: { en: 'No trees recorded. Include trees on bunds, in orchards and around the house.', gu: 'કોઈ ઝાડ નોંધાયું નથી. શેઢા, બગીચા અને ઘર આસપાસનાં ઝાડ પણ ગણો.' },
          fields: [
            { id: 'J1', type: 'select', req: true, en: 'Tree species', gu: 'ઝાડની જાત', options: TREES },
            { id: 'J2', type: 'radio', en: 'Where are the trees?', gu: 'ઝાડ ક્યાં છે?', options: [
              { v: 'bund', en: 'Bund or boundary', gu: 'શેઢો કે સરહદ' }, { v: 'block', en: 'Block plantation', gu: 'બ્લોક વાવેતર' },
              { v: 'orchard', en: 'Orchard', gu: 'બગીચો' }, { v: 'homestead', en: 'Homestead', gu: 'ઘર આસપાસ' }, { v: 'scattered', en: 'Scattered in field', gu: 'ખેતરમાં છૂટાછવાયાં' }] },
            { id: 'J3', type: 'number', unit: 'trees', req: true, min: 0, max: 100000, en: 'Number of trees of this species', gu: 'આ જાતના કેટલા ઝાડ છે?' },
            { id: 'J4', type: 'text', en: 'Tag ID of measured tree', gu: 'માપેલા ઝાડનો ટેગ નંબર', help: { en: 'Tag 3–5 trees per species; separate IDs with commas.', gu: 'દરેક જાતનાં 3–5 ઝાડ ટેગ કરો; નંબર અલ્પવિરામથી અલગ કરો.' } },
            { id: 'J5', type: 'number', unit: 'cm', req: true, min: 5, max: 1500, step: 0.5, en: 'Girth at breast height (1.37 m)', gu: 'છાતી ઊંચાઈએ (1.37 મી) થડનો ઘેરાવો',
              help: { en: 'Average of the tagged trees, measured with a tape.', gu: 'ટેગ કરેલાં ઝાડનો સરેરાશ, માપપટ્ટીથી.' } },
            { id: 'J6', type: 'number', unit: 'm', req: true, min: 0.5, max: 60, step: 0.1, en: 'Tree height', gu: 'ઝાડની ઊંચાઈ', help: { en: 'Clinometer app or careful estimate.', gu: 'ક્લિનોમીટર એપ કે ધ્યાનપૂર્વક અંદાજ.' } },
            { id: 'J7', type: 'number', unit: 'trees', min: 0, max: 100000, en: 'Trees planted since last visit', gu: 'છેલ્લી મુલાકાત પછી કેટલા ઝાડ વાવ્યા?', help: { en: 'Tag the new trees.', gu: 'નવાં ઝાડને ટેગ કરો.' } },
            { id: 'J8', type: 'compound', en: 'Trees cut since last visit', gu: 'છેલ્લી મુલાકાત પછી કેટલા ઝાડ કાપ્યા?',
              parts: [{ k: 'count', type: 'number', unit: 'trees', en: 'Trees cut', gu: 'કાપેલાં ઝાડ', min: 0, max: 100000 }, { k: 'gbh', type: 'number', unit: 'cm', en: 'Girth of cut trees', gu: 'કાપેલાં ઝાડનો ઘેરાવો', min: 0, max: 1500 }] }
          ] }
      ]
    },
    {
      code: 'K', en: 'Soil (carbon sink)', gu: 'જમીન (કાર્બન શોષક)', showIf: cultivates,
      questions: [
        { id: 'K1', type: 'radio', req: true, en: 'Tillage practice', gu: 'ખેડ પદ્ધતિ', options: [
          { v: 'conventional', en: 'Conventional (2+ ploughings)', gu: 'પરંપરાગત (2 કે વધુ ખેડ)' }, { v: 'reduced', en: 'Reduced (1 pass or rotavator only)', gu: 'ઓછી (1 વાર કે ફક્ત રોટાવેટર)' },
          { v: 'zero', en: 'Zero tillage', gu: 'શૂન્ય ખેડ' }] },
        { id: 'K2', type: 'radio', req: true, en: 'Organic input level', gu: 'જમીનમાં સેન્દ્રિય પદાર્થ કેટલો ઉમેરાય છે?', options: [
          { v: 'low', en: 'Low (residue removed/burnt, no manure)', gu: 'ઓછો (અવશેષ દૂર/બાળ્યા, છાણિયું ખાતર નહીં)' },
          { v: 'medium', en: 'Medium (some residue or occasional FYM)', gu: 'મધ્યમ (થોડા અવશેષ કે ક્યારેક છાણિયું ખાતર)' },
          { v: 'high', en: 'High without manure (residue + green manure)', gu: 'વધુ, છાણિયા ખાતર વિના (અવશેષ + લીલો પડવાશ)' },
          { v: 'high_manure', en: 'High with manure (FYM every season)', gu: 'વધુ, છાણિયા ખાતર સાથે (દર ઋતુ છાણિયું ખાતર)' }] },
        { id: 'K3', type: 'number', unit: 'years', min: 0, max: 100, en: 'Years since current practice started', gu: 'આ પદ્ધતિ કેટલા વર્ષથી ચાલુ છે?',
          help: { en: 'Soil carbon credit applies only while the practice continues, up to 20 years.', gu: 'પદ્ધતિ ચાલુ હોય ત્યાં સુધી, વધુમાં વધુ 20 વર્ષ જમીન કાર્બન ગણાય છે.' } },
        { id: 'K4', type: 'compound', en: 'Soil sample taken this visit', gu: 'માટીનો નમૂનો લીધો?',
          help: { en: 'Once a year, 0–30 cm, for SOC and bulk density.', gu: 'વર્ષમાં એક વાર, 0–30 સે.મી., SOC અને ઘનતા માટે.' },
          parts: [{ k: 'has', type: 'radio', en: 'Sample taken', gu: 'નમૂનો લીધો', options: yesNo }, { k: 'id', type: 'text', en: 'Sample ID', gu: 'નમૂના નંબર', showIf: v => v.has === 'yes' }] }
      ]
    },
    {
      code: 'L', en: 'Evidence', gu: 'પુરાવા', showIf: consent,
      questions: [
        { id: 'L1', type: 'photos', en: 'Photos', gu: 'ફોટા', tags: PHOTO_TAGS,
          help: { en: 'Fertiliser bags, pump plate, animals, tagged trees, residue. Audit trail for verification.', gu: 'ખાતરની થેલી, પંપની પ્લેટ, પશુઓ, ટેગ કરેલાં ઝાડ, અવશેષ. ચકાસણી માટે પુરાવો.' } },
        { id: 'L2', type: 'textarea', en: 'Remarks', gu: 'નોંધ' }
      ]
    }
  ];

  SECTIONS.forEach((s, i) => { s.n = i + 1; });
  const byId = {};
  let count = 0;
  SECTIONS.forEach(s => s.questions.forEach(q => {
    q.section = s.n;
    if (q.type === 'group') { q.fields.forEach(f => { f.section = s.n; f.group = q.source || q.id; byId[f.id] = f; count++; }); byId[q.id] = q; }
    else { byId[q.id] = q; count++; }
  }));

  App.Q = { SECTIONS, UNITS, SEASONS, TALUKAS, CROPS, NPK_GRADES, TREES, PHOTO_TAGS, byId, QUESTION_COUNT: count, rules: { consent, cultivates, keepsLivestock } };
})();
