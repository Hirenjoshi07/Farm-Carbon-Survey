/* Printable bilingual paper questionnaire — the field fallback when a phone
   is unavailable. Generated from questionnaire.js, so it always matches the app. */
(function () {
  const { esc } = App.ui;
  const t = (s, v) => App.t(s, v);
  const ROWS = { crops: 5, cropInputs: 5, trees: 6 };
  const U = k => App.Q.UNITS[k];

  const box = round => '<span class="pp-box' + (round ? ' round' : '') + '"></span>';
  const line = (w, unit) => '<span class="pp-line" style="min-width:' + (w || 180) + 'px"></span>' + (unit ? ' <span class="pp-unit">' + esc(unit.en) + ' / ' + esc(unit.gu) + '</span>' : '');
  const optList = (options, round) => '<div class="pp-opts">' + options.map(o => '<span class="pp-opt">' + box(round) + esc(o.en) + (o.gu && o.gu !== o.en ? ' <span class="gu" lang="gu">' + esc(o.gu) + '</span>' : '') + '</span>').join('') + '</div>';

  function answer(q) {
    switch (q.type) {
      case 'auto': return line(200) + ' <span class="pp-unit">(from registration: TALUKA-VILLAGE-001)</span>';
      case 'radio': return optList(q.options, true);
      case 'checkbox': return optList(q.options, false);
      case 'select':
        if (q.optionsFrom === 'surveyors') return optList(App.store.users().filter(u => u.active && u.role === 'surveyor').map(u => ({ v: u.id, en: u.name })), true);
        return optList(q.options, true);
      case 'gps': return (q.points || []).map(p => '<div style="margin-bottom:4px"><strong>' + esc(p.en) + '</strong> <span class="gu" lang="gu">' + esc(p.gu) + '</span>' + (p.req ? ' *' : '') + ': Lat ' + line(110) + ' Lon ' + line(110) + '</div>').join('');
      case 'compound': return q.parts.map(p => '<div style="margin-bottom:4px"><span class="pp-unit">' + esc(p.en) + ' / <span class="gu" lang="gu">' + esc(p.gu) + '</span>' + (p.showIf ? ' (if yes)' : '') + ':</span> ' +
        (p.type === 'radio' || p.type === 'select' ? optList(p.options, true) : line(p.type === 'number' ? 110 : 200, p.unit ? U(p.unit) : null)) + '</div>').join('');
      case 'photos': return '<div class="pp-unit" style="margin-bottom:4px">Photos taken of / ફોટા:</div>' + optList(q.tags, false) + '<div style="margin-top:4px">Photo numbers ' + line(180) + '</div>';
      case 'photo': return '<span class="pp-opt">' + box() + 'Photo taken / ફોટો લીધો</span> &nbsp;File no. ' + line(100);
      case 'date': return line(140) + ' <span class="pp-unit">DD / MM / YYYY</span>';
      case 'textarea': return '<div class="pp-line block"></div><div class="pp-line block"></div>';
      default: return line(q.type === 'number' ? 140 : 260, q.unit ? U(q.unit) : null);
    }
  }

  /** Column heading for a field inside a repeat table. */
  function colHead(f) {
    const unit = f.unit ? ' (' + U(f.unit).en + ')' : f.type === 'compound' ? ' (' + f.parts.map(p => p.en.toLowerCase() + (p.unit ? ', ' + U(p.unit).en : '')).join(' / ') + ')' : '';
    const only = f.showIf ? ' — <em>' + (/[Pp]addy/.test(f.en) ? 'paddy only' : 'if applicable') + '</em>' : '';
    return '<span class="q-code">' + f.id + '</span> ' + esc(f.en.replace(/^Paddy only: /, '')) + esc(unit) + only + '<div class="gu" lang="gu">' + esc(f.gu) + '</div>';
  }
  function groupTable(g) {
    const fields = g.fields.filter(f => f.type !== 'photo');
    const legends = fields.filter(f => (f.options && f.options.length && f.type !== 'checkbox') || (f.type === 'compound' && f.parts.some(p => p.options && p.type === 'select')));
    const first = g.source ? '<th>Crop no. (Section 3)<div class="gu" lang="gu">પાક નંબર</div></th>' : '<th>#</th>';
    return '<div class="table-wrap"><table class="data pp-grid"><thead><tr>' + first + fields.map(f => '<th>' + colHead(f) + '</th>').join('') + '</tr></thead><tbody>' +
      Array.from({ length: ROWS[g.id] || 5 }, (_, i) => '<tr><td>' + (g.source ? '' : (i + 1)) + '</td>' + fields.map(() => '<td></td>').join('') + '</tr>').join('') + '</tbody></table></div>' +
      (legends.length ? '<div class="pp-legend">' + legends.map(f => {
        const opts = f.type === 'compound' ? f.parts.find(p => p.options && p.type === 'select').options : f.options;
        return '<div><strong>' + f.id + ' codes:</strong> ' + opts.map((o, i) => (i + 1) + ' ' + esc(o.en) + (o.gu && o.gu !== o.en ? ' <span class="gu" lang="gu">' + esc(o.gu) + '</span>' : '')).join(' · ') + '</div>';
      }).join('') + '</div>' : '');
  }

  // Plain-language note for sections that depend on A9/A10.
  function sectionNote(sec) {
    if (!sec.showIf) return '';
    const landowner = { A9: ['landowner'], A10: 'yes' }, livestockOnly = { A9: ['livestock'], A10: 'yes' };
    if (!sec.showIf(livestockOnly) && sec.showIf({ A9: ['owner'], A10: 'yes' })) return 'Ask only if the respondent cultivates land (A9: owner-cultivator or tenant).';
    if (!sec.showIf({ A9: ['owner'], A10: 'yes' }) && sec.showIf(livestockOnly)) return 'Ask only if the respondent owns livestock (A9).';
    if (sec.showIf(landowner)) return 'Skip if consent (A10) is No.';
    return 'Ask only if applicable (A9).';
  }

  App.pages.paper = function ({ el }) {
    App.setHeader([{ label: t('New Survey'), href: '#/survey/new' }, { label: t('Paper form') }]);
    const set = App.store.settings();
    const season = App.store.currentSeason();
    el.innerHTML =
      '<div class="report-toolbar"><a class="btn" href="#/survey/new">' + App.icon('arrowLeft', 'icon-sm') + esc(t('Back')) + '</a>' +
      '<div class="row wrap"><span class="meta" style="align-self:center">' + esc(t('{n} questions · prints on A4', { n: App.Q.QUESTION_COUNT })) + '</span><button class="btn btn-primary" id="print">' + App.icon('printer', 'icon-sm') + esc(t('Print paper form')) + '</button></div></div>' +
      '<article class="report paper">' +
        '<header class="report-head"><div><div class="report-org">' + esc(set.institution || '') + '</div><h1>Mehsana Farm Carbon Survey — field questionnaire</h1><p class="muted gu" lang="gu" style="margin-top:2px">મહેસાણા ખેત કાર્બન સર્વે — ક્ષેત્ર પ્રશ્નાવલી</p></div>' +
          '<div class="report-id">' + esc(season.en) + '<br>Paper backup form<br>Survey ID in app: <span class="pp-line" style="min-width:110px"></span></div></header>' +
        '<p class="note">Use this form only when the app cannot be used. Enter the answers in the app within 24 hours and write the Survey ID above. Questions marked * are required. Answer questions marked “if applicable” only when they apply. If consent (A10) is No, stop after Section 1.<br>' +
          '<span class="gu" lang="gu">એપ વાપરી ન શકાય ત્યારે જ આ ફોર્મ વાપરો. 24 કલાકમાં જવાબો એપમાં દાખલ કરો અને ઉપર સર્વે ID લખો. * વાળા પ્રશ્નો ફરજિયાત છે. સંમતિ (A10) ના હોય તો વિભાગ 1 પછી બંધ કરો.</span></p>' +
        App.Q.SECTIONS.map(sec => '<section class="pp-sec"><h2><span class="n">' + sec.n + '</span>' + esc(sec.en) + ' <span class="gu muted" lang="gu" style="font-weight:500">' + esc(sec.gu) + '</span></h2>' +
          (sectionNote(sec) ? '<p class="note" style="margin:-4px 0 4px"><strong>' + esc(sectionNote(sec)) + '</strong></p>' : '') +
          (sec.intro ? '<p class="note" style="margin:-2px 0 8px">' + esc(sec.intro.en) + '</p>' : '') +
          sec.questions.map(q => q.type === 'group'
            ? '<div class="pp-q"><div class="pp-text"><strong>' + esc(q.en) + (q.req ? ' *' : '') + '</strong> <span class="gu" lang="gu">' + esc(q.gu) + '</span>' + (q.source ? '<div class="pp-unit">One row per crop. Use the crop number from the Section 3 table.</div>' : '') + '</div>' + groupTable(q) + '</div>'
            : '<div class="pp-q"><span class="q-code">' + q.id + '</span><div class="pp-body"><div class="pp-text"><strong>' + esc(q.en) + (q.req ? ' *' : '') + '</strong>' + (q.showIf ? ' <em class="pp-unit">(if applicable)</em>' : '') +
              '<div class="gu" lang="gu">' + esc(q.gu) + '</div>' + (q.help ? '<div class="pp-unit">' + esc(q.help.en) + '</div>' : '') + '</div><div class="pp-answer">' + answer(q) + '</div></div></div>').join('') +
          '</section>').join('') +
        '<section style="margin-top:28px;display:grid;grid-template-columns:1fr 1fr;gap:32px;font-size:13px"><div style="border-top:1px solid #9AA59D;padding-top:6px">Respondent signature / ઉત્તરદાતાની સહી</div><div style="border-top:1px solid #9AA59D;padding-top:6px">Surveyor signature and date / સર્વેયરની સહી અને તારીખ</div></section>' +
      '</article>';
    el.querySelector('#print').onclick = () => window.print();
  };
})();
