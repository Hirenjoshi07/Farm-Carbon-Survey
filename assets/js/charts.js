/* Minimal, calm charts built from HTML so they stay crisp and responsive.
   Single-series charts use one hue; every chart has a table view and
   hover/focus tooltips. */
(function () {
  const esc = s => App.ui.esc(s);

  /** Horizontal bars. data: [{label, value, display?, tip?}] */
  function hbar(data, opts = {}) {
    if (!data.length || data.every(d => !d.value)) return '<p class="meta">' + esc(opts.emptyText || App.t('No data for this selection yet.')) + '</p>';
    const max = opts.max || Math.max(...data.map(d => Math.abs(d.value))) || 1;
    return '<div class="hbar" role="list">' + data.map(d => {
      const w = Math.max(0, Math.abs(d.value) / max * 100);
      const shown = d.display !== undefined ? d.display : App.ui.num(d.value, opts.decimals || 0);
      const tip = d.tip || (d.label + ': ' + shown + (opts.unit ? ' ' + opts.unit : ''));
      return '<div class="hbar-row" role="listitem"><span class="hbar-label" title="' + esc(d.label) + '">' + esc(d.label) + '</span>' +
        '<span class="hbar-track"><span class="hbar-bar' + (opts.alt ? ' alt' : '') + '" style="width:' + w.toFixed(2) + '%" tabindex="0" data-tip="' + esc(tip) + '" aria-label="' + esc(tip) + '"></span></span>' +
        '<span class="hbar-value">' + esc(shown) + '</span></div>';
    }).join('') + '</div>';
  }

  /** Vertical columns with a light grid. data: [{label, value, current?}] */
  function columns(data, opts = {}) {
    if (!data.length) return '<p class="meta">' + esc(App.t('No data for this selection yet.')) + '</p>';
    const rawMax = Math.max(...data.map(d => d.value), 1);
    const dec = opts.decimals !== undefined ? opts.decimals : (rawMax < 20 && data.some(d => d.value % 1) ? 1 : 0);
    const step = niceStep(rawMax / 4);
    const max = Math.ceil(rawMax / step) * step;
    let grid = '';
    for (let v = 0; v <= max; v += step) grid += '<span style="bottom:' + (v / max * 100) + '%"><em>' + App.ui.num(v) + '</em></span>';
    return '<div class="cols">' + '<div class="cols-grid" aria-hidden="true">' + grid + '</div>' +
      data.map(d => {
        const tip = d.tip || (d.label + ': ' + App.ui.num(d.value, dec) + (opts.unit ? ' ' + opts.unit : ''));
        return '<div class="col"><span class="col-val">' + App.ui.num(d.value, dec) + '</span><span class="col-bar' + (d.current ? ' current' : '') + '" style="height:' + (d.value / max * 100).toFixed(2) + '%" tabindex="0" data-tip="' + esc(tip) + '" aria-label="' + esc(tip) + '"></span></div>';
      }).join('') + '</div>' +
      '<div class="cols-x" aria-hidden="true">' + data.map(d => '<span>' + esc(d.label) + '</span>').join('') + '</div>';
  }
  function niceStep(x) {
    const p = Math.pow(10, Math.floor(Math.log10(Math.max(x, 1))));
    const n = x / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
  }

  /** Simple table for the chart's data (accessibility + exact values). */
  function table(head, rows) {
    return '<div class="table-wrap chart-table"><table class="data compact"><thead><tr>' + head.map((h, i) => '<th' + (i ? ' class="num"' : '') + '>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
      rows.map(r => '<tr>' + r.map((c, i) => '<td' + (i ? ' class="num"' : '') + '>' + esc(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  }

  /** Chart panel with a chart/table toggle. */
  function card({ id, title, sub, chart, tableHtml, extra, note, action }) {
    return '<section class="panel chart-card" aria-labelledby="' + id + '-t">' +
      '<div class="panel-head flush"><div><h2 class="section-title" id="' + id + '-t">' + esc(title) + '</h2>' + (sub ? '<p class="section-sub">' + esc(sub) + '</p>' : '') + '</div>' +
      '<div class="row">' + (action || '') + (tableHtml ? '<button class="btn btn-ghost btn-sm" data-chart-toggle="' + id + '" aria-pressed="false" title="' + esc(App.t('Show as table')) + '">' + App.icon('table', 'icon-sm') + '<span>' + esc(App.t('Table')) + '</span></button>' : '') + '</div></div>' +
      '<div class="panel-body">' + (extra || '') + '<div id="' + id + '-chart">' + chart + '</div>' + (tableHtml ? '<div id="' + id + '-table" hidden>' + tableHtml + '</div>' : '') +
      (note ? '<p class="chart-note">' + esc(note) + '</p>' : '') + '</div></section>';
  }

  // Toggle + tooltip wiring (global, delegated)
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-chart-toggle]');
    if (!b) return;
    const id = b.dataset.chartToggle;
    const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(on));
    document.getElementById(id + '-chart').hidden = on;
    document.getElementById(id + '-table').hidden = !on;
    b.querySelector('span').textContent = on ? App.t('Chart') : App.t('Table');
  });
  const tip = () => document.getElementById('chart-tip');
  function show(el) {
    const t = tip(); if (!t) return;
    const parts = el.dataset.tip.split(': ');
    t.innerHTML = parts.length > 1 ? '<strong>' + esc(parts[0]) + '</strong>' + esc(parts.slice(1).join(': ')) : esc(el.dataset.tip);
    t.hidden = false;
    const r = el.getBoundingClientRect();
    const tw = t.offsetWidth, th = t.offsetHeight;
    let x = r.left + r.width / 2 - tw / 2, y = r.top - th - 8;
    if (y < 8) y = r.bottom + 8;
    x = Math.max(8, Math.min(window.innerWidth - tw - 8, x));
    t.style.left = x + 'px'; t.style.top = y + 'px';
  }
  const hide = () => { const t = tip(); if (t) t.hidden = true; };
  document.addEventListener('mouseover', e => { const el = e.target.closest('[data-tip]'); if (el) show(el); });
  document.addEventListener('mouseout', e => { if (e.target.closest('[data-tip]')) hide(); });
  document.addEventListener('focusin', e => { const el = e.target.closest('[data-tip]'); if (el) show(el); else hide(); });
  window.addEventListener('scroll', hide, true);

  App.charts = { hbar, columns, table, card };
})();
