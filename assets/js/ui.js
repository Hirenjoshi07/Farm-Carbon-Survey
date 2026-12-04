/* Shared UI helpers: escaping, formatting, toasts, dialogs, menus, tables. */
(function () {
  const ui = {};
  const t = (s, v) => App.t(s, v);

  ui.esc = function (v) {
    if (v === null || v === undefined) return '';
    return String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  };
  const esc = ui.esc;

  /* ---------------- Formatting ---------------- */
  const nf = {};
  ui.num = function (v, d = 0) {
    if (v === null || v === undefined || v === '' || isNaN(v)) return '—';
    const k = 'd' + d;
    nf[k] = nf[k] || new Intl.NumberFormat('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
    return nf[k].format(Number(v));
  };
  ui.signed = (v, d = 2) => (v > 0 ? '+' : v < 0 ? '−' : '') + ui.num(Math.abs(v), d);
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  ui.date = function (iso) {
    if (!iso) return '—';
    const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
    if (isNaN(d)) return '—';
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  };
  ui.time = function (iso) {
    const d = new Date(iso);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  };
  ui.dateTime = iso => iso ? ui.date(iso) + ', ' + ui.time(iso) : '—';
  ui.relative = function (iso) {
    if (!iso) return '—';
    const diff = (Date.now() - new Date(iso).getTime()) / 1000;
    if (diff < 60) return t('Just now');
    if (diff < 3600) return t('{n} min ago', { n: Math.floor(diff / 60) });
    if (diff < 86400) return t('{n} h ago', { n: Math.floor(diff / 3600) });
    if (diff < 86400 * 2) return t('Yesterday');
    if (diff < 86400 * 7) return t('{n} days ago', { n: Math.floor(diff / 86400) });
    return ui.date(iso);
  };
  ui.today = function () {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  ui.initials = name => String(name || '?').replace(/^Dr\.?\s+/i, '').split(/\s+/).map(s => s[0]).slice(0, 2).join('').toUpperCase();
  ui.debounce = function (fn, ms) {
    let h; return function (...a) { clearTimeout(h); h = setTimeout(() => fn.apply(this, a), ms); };
  };
  /** Bilingual label: shows Gujarati when the UI language is Gujarati, else English. */
  ui.label = o => !o ? '' : (App.i18n.lang === 'gu' && o.gu ? o.gu : o.en);
  /** Farmer's name in the interface language (Gujarati spelling when available). */
  ui.fname = f => !f ? '—' : (App.i18n.lang === 'gu' && f.nameGu ? f.nameGu : (f.name || '—'));

  /* ---------------- Status badges ---------------- */
  const STATUS = {
    submitted: ['s-submitted', 'Completed'],
    draft: ['s-draft', 'In progress'],
    correction: ['s-correction', 'Needs correction'],
    none: ['s-none', 'Not surveyed'],
    active: ['s-active', 'Active'],
    inactive: ['s-inactive', 'Inactive']
  };
  ui.status = function (key, labelOverride) {
    const s = STATUS[key] || STATUS.none;
    return '<span class="status ' + s[0] + '">' + esc(labelOverride || t(s[1])) + '</span>';
  };

  /* ---------------- Toasts ---------------- */
  ui.toast = function (msg, type = 'success', opts = {}) {
    const region = document.getElementById('toasts');
    if (!region) return;
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    const ic = { success: 'checkCircle', error: 'alertCircle', warning: 'alertTriangle', info: 'info' }[type] || 'info';
    el.innerHTML = App.icon(ic) + '<div>' + esc(msg) + '</div><button class="close" aria-label="' + esc(t('Dismiss')) + '">' + App.icon('x', 'icon-sm') + '</button>';
    el.querySelector('.close').onclick = () => el.remove();
    region.appendChild(el);
    setTimeout(() => el.remove(), opts.duration || (type === 'error' ? 7000 : 3800));
  };

  /* ---------------- Modal / confirm ---------------- */
  let lastFocus = null;
  ui.closeModal = function () {
    const root = document.getElementById('modal-root');
    root.innerHTML = '';
    document.removeEventListener('keydown', trap, true);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  };
  function trap(e) {
    const m = document.querySelector('#modal-root .modal');
    if (!m) return;
    if (e.key === 'Escape') { e.preventDefault(); const c = m.querySelector('[data-cancel]'); c ? c.click() : ui.closeModal(); return; }
    if (e.key !== 'Tab') return;
    const f = [...m.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  /** Opens a modal. `body` is HTML. Returns the modal element. */
  ui.modal = function ({ title, body, foot, wide, icon, iconTone }) {
    lastFocus = document.activeElement;
    const root = document.getElementById('modal-root');
    root.innerHTML =
      '<div class="modal-backdrop" data-backdrop><div class="modal' + (wide ? ' wide' : '') + '" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
      '<div class="modal-head">' + (icon ? '<div class="modal-icon ' + (iconTone || 'primary') + '">' + App.icon(icon) + '</div>' : '') +
      '<h2 id="modal-title">' + esc(title) + '</h2></div>' +
      '<div class="modal-body">' + body + '</div>' +
      (foot ? '<div class="modal-foot">' + foot + '</div>' : '') + '</div></div>';
    document.addEventListener('keydown', trap, true);
    const m = root.querySelector('.modal');
    root.querySelector('[data-backdrop]').addEventListener('mousedown', e => { if (e.target.hasAttribute('data-backdrop')) { const c = m.querySelector('[data-cancel]'); c ? c.click() : ui.closeModal(); } });
    setTimeout(() => {
      const f = m.querySelector('[autofocus], input:not([type=hidden]), select, textarea, .btn-primary, .btn-danger-solid, button');
      if (f) f.focus();
    }, 20);
    return m;
  };
  /** Confirmation dialog. Resolves true/false. */
  ui.confirm = function ({ title, body, confirmText, danger, cancelText }) {
    return new Promise(resolve => {
      const m = ui.modal({
        title, icon: danger ? 'alertTriangle' : 'info', iconTone: danger ? 'danger' : 'primary',
        body: '<p>' + body + '</p>',
        foot: '<button class="btn" data-cancel>' + esc(cancelText || t('Cancel')) + '</button>' +
          '<button class="btn ' + (danger ? 'btn-danger-solid' : 'btn-primary') + '" data-ok>' + esc(confirmText || t('Confirm')) + '</button>'
      });
      m.querySelector('[data-cancel]').onclick = () => { ui.closeModal(); resolve(false); };
      m.querySelector('[data-ok]').onclick = () => { ui.closeModal(); resolve(true); };
    });
  };

  /* ---------------- Action menus (one open at a time) ---------------- */
  ui.menu = function (items, label) {
    const id = 'm' + Math.random().toString(36).slice(2, 8);
    return '<div class="menu-wrap"><button class="btn btn-ghost btn-icon btn-sm" data-menu="' + id + '" aria-haspopup="true" aria-expanded="false" aria-label="' + esc(label || t('Actions')) + '">' + App.icon('more') + '</button>' +
      '<div class="menu" id="' + id + '" role="menu" hidden>' + items.map(it => {
        if (it === '-') return '<div class="menu-sep"></div>';
        const cls = 'menu-item' + (it.danger ? ' danger' : '');
        const inner = (it.icon ? App.icon(it.icon) : '') + '<span>' + esc(it.label) + '</span>';
        if (it.href) return '<a class="' + cls + '" role="menuitem" href="' + it.href + '">' + inner + '</a>';
        return '<button class="' + cls + '" role="menuitem" data-action="' + it.action + '"' + (it.id ? ' data-id="' + esc(it.id) + '"' : '') + '>' + inner + '</button>';
      }).join('') + '</div></div>';
  };
  function closeMenus(except) {
    document.querySelectorAll('.menu:not([hidden])').forEach(m => {
      if (m === except) return;
      m.hidden = true;
      const b = document.querySelector('[data-menu="' + m.id + '"]');
      if (b) b.setAttribute('aria-expanded', 'false');
    });
  }
  ui.closeMenus = closeMenus;
  document.addEventListener('click', e => {
    const trigger = e.target.closest('[data-menu]');
    if (trigger) {
      const m = document.getElementById(trigger.dataset.menu);
      const open = m.hidden;
      closeMenus(m);
      m.hidden = !open;
      trigger.setAttribute('aria-expanded', String(open));
      if (open) { const r = trigger.getBoundingClientRect(); m.style.top = ''; m.style.bottom = ''; if (window.innerHeight - r.bottom < 220) { m.style.top = 'auto'; m.style.bottom = 'calc(100% + 4px)'; } const f = m.querySelector('.menu-item'); f && f.focus(); }
      return;
    }
    if (!e.target.closest('.menu')) closeMenus();
    else if (e.target.closest('.menu-item')) setTimeout(() => closeMenus(), 0);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      const open = document.querySelector('.menu:not([hidden])');
      if (open) { closeMenus(); const b = document.querySelector('[data-menu="' + open.id + '"]'); b && b.focus(); }
    }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && e.target.closest('.menu')) {
      e.preventDefault();
      const items = [...e.target.closest('.menu').querySelectorAll('.menu-item')];
      const i = items.indexOf(document.activeElement);
      const n = items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length];
      n && n.focus();
    }
  });

  /* ---------------- Tables ---------------- */
  /** Sort header cell. sort = {key, dir} */
  ui.th = function (label, key, sort, opts = {}) {
    if (!key) return '<th' + (opts.num ? ' class="num"' : '') + '>' + esc(label) + '</th>';
    const active = sort && sort.key === key;
    const aria = active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none';
    const ic = active ? (sort.dir === 'asc' ? 'sortAsc' : 'sortDesc') : 'sort';
    return '<th class="sortable' + (opts.num ? ' num' : '') + '" aria-sort="' + aria + '"><button data-sort="' + key + '">' + esc(label) + App.icon(ic) + '</button></th>';
  };
  ui.sortRows = function (rows, sort, getters) {
    if (!sort || !sort.key || !getters[sort.key]) return rows;
    const g = getters[sort.key];
    const dir = sort.dir === 'desc' ? -1 : 1;
    return rows.slice().sort((a, b) => {
      const x = g(a), y = g(b);
      if (x === y) return 0;
      if (x === null || x === undefined || x === '') return 1;
      if (y === null || y === undefined || y === '') return -1;
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * dir;
    });
  };
  ui.toggleSort = function (sort, key) {
    if (sort.key === key) sort.dir = sort.dir === 'asc' ? 'desc' : 'asc';
    else { sort.key = key; sort.dir = 'asc'; }
  };
  ui.pagination = function (total, page, size) {
    const pages = Math.max(1, Math.ceil(total / size));
    const from = total ? (page - 1) * size + 1 : 0, to = Math.min(total, page * size);
    let btns = '';
    const list = [];
    for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - page) <= 1) list.push(i); else if (list[list.length - 1] !== '…') list.push('…');
    list.forEach(i => {
      btns += i === '…' ? '<span class="meta" aria-hidden="true">…</span>' :
        '<button class="page-btn" data-page="' + i + '"' + (i === page ? ' aria-current="page"' : '') + ' aria-label="' + esc(t('Page {n}', { n: i })) + '">' + i + '</button>';
    });
    return '<nav class="pagination" aria-label="' + esc(t('Pagination')) + '"><span>' + esc(t('Showing {from}–{to} of {total}', { from, to, total })) + '</span>' +
      '<div class="pages"><button class="page-btn" data-page="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + ' aria-label="' + esc(t('Previous page')) + '">' + App.icon('chevronLeft', 'icon-sm') + '</button>' + btns +
      '<button class="page-btn" data-page="' + (page + 1) + '"' + (page >= pages ? ' disabled' : '') + ' aria-label="' + esc(t('Next page')) + '">' + App.icon('chevronRight', 'icon-sm') + '</button></div></nav>';
  };
  ui.empty = function (icon, title, text, action) {
    return '<div class="empty">' + App.icon(icon) + '<h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' + (action || '') + '</div>';
  };
  ui.options = function (list, selected, allLabel) {
    return (allLabel !== undefined ? '<option value="">' + esc(allLabel) + '</option>' : '') +
      list.map(o => { const v = typeof o === 'object' ? o.v : o; const l = typeof o === 'object' ? o.l : o; return '<option value="' + esc(v) + '"' + (String(v) === String(selected) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('');
  };

  /* ---------------- CSV / file download ---------------- */
  ui.download = function (filename, content, mime) {
    const blob = new Blob([content], { type: mime || 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  ui.csv = function (header, rows) {
    const cell = v => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    return '﻿' + [header, ...rows].map(r => r.map(cell).join(',')).join('\r\n');
  };

  App.ui = ui;
})();
