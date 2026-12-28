/* =========================================================================
   Reports page: filters, drill-down, charts, export and print
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, stat, chart, PALETTE, pageHead, opts, dataTable, fmtDate } = UI, { where, csv, N } = SISUI;
  const TINT = ['indigo', 'teal', 'amber', 'pink'], TONE = { bad: 'alert', warn: 'alert', good: 'check', info: 'info' };
  const show = (v, f) => v == null || v === '' ? '—' : f === 'pct' ? v + '%' : f === 'inr' ? '₹' + N(Math.round(v)) : f === 'diff' ? (v > 0 ? '+' : '') + N(v) : f === 'd' ? fmtDate(v) : f === 'n' ? N(v) : esc(v);
  const head = h => h.fmt === 'inr' ? h.label + ' (₹)' : h.label, isNum = h => !['t', 'd'].includes(h.fmt);
  // Grade by campus tables are shaded: green for good, amber for attention
  function shade(t, v) { if (!t.heat || v == null) return ''; const g = t.good != null ? t.good : 80, m = t.min != null ? t.min : 95; if (t.invert) return t.min == null ? (v >= m ? 'rp-warn' : '') : v >= m ? 'rp-warn' : v <= g ? 'rp-good' : ''; return v >= g ? 'rp-good' : v < m ? 'rp-warn' : ''; }

  Nav.register('sis-reports', { title: 'Reports', render(el, param) {
    const tabs = Reports.list(); let tab = tabs.some(t => t.id === param) ? param : tabs[0].id, q = {}, out, sort = {};
    el.innerHTML = pageHead('Reports', esc(where()) + ' · ' + SIS.YEAR + ' · figures on ' + fmtDate(SIS.TODAY), `<button class="btn" id="rp-p">${icon('print', 'sm')} Print</button><button class="btn" id="rp-x">${icon('download', 'sm')} Export</button>`) + '<div id="rp-tabs"></div><div id="rp-b"></div>';
    const host = $('#rp-b', el), openTab = id => { tab = id; sort = {}; $$('.tab', $('#rp-tabs', el)).forEach(b => b.classList.toggle('active', b.dataset.t === id)); draw(); };
    UI.tabs($('#rp-tabs', el), tabs, tab, openTab);

    function filters() {
      const cs = SIS.viewCampuses().filter(c => !q.school || c.school === q.school), used = new Set(cs.filter(c => !q.campus || c.id === q.campus).flatMap(c => SIS.sectionsOf(c.id).map(s => s.grade))), gs = DB.grades.filter(g => used.has(g.id) || g.id === q.grade), stages = [...new Set(gs.map(g => g.band))], g = q.grade ? 'g:' + q.grade : q.stage ? 's:' + q.stage : '';
      const sel = (id, label, html) => `<select class="select sm" id="${id}" aria-label="${label}">${html}</select>`, gradeOpts = `<option value="">All grades</option><optgroup label="Stage">${opts(stages.map(s => ['s:' + s, s]), g)}</optgroup><optgroup label="Grade">${opts(gs.map(x => ['g:' + x.id, x.label]), g)}</optgroup>`;
      const chips = [q.school && ['school', SIS.school(q.school).name], q.campus && ['campus', SIS.campus(q.campus).name], q.stage && ['stage', q.stage], q.grade && ['grade', DB.gradeById[q.grade].label], q.cls && ['cls', 'Class ' + q.cls], q.gender && ['gender', q.gender === 'F' ? 'Girls' : 'Boys']].filter(Boolean);
      return `<div class="toolbar rp-bar">${cs.length > 1 ? sel('rp-c', 'Campus', opts([['', 'All campuses']].concat(cs.map(c => [c.id, SIS.scopeType() === 'org' ? c.name + ' · ' + SIS.school(c.school).code : c.name])), q.campus || '')) : ''}${sel('rp-g', 'Grade', gradeOpts)}${sel('rp-s', 'Girls and boys', opts([['', 'Girls and boys'], ['F', 'Girls'], ['M', 'Boys']], q.gender || ''))}<div class="grow"></div>${out.bys.length > 1 ? `<label class="subtle" for="rp-by">Break down by</label>${sel('rp-by', 'Break down by', opts(out.bys, out.by))}` : ''}</div>${chips.length ? `<div class="rp-chips">${chips.map(c => `<button class="chip active" data-clear="${c[0]}" aria-label="Remove ${esc(c[1])}">${esc(c[1])} ${icon('x', 'sm')}</button>`).join('')}<button class="btn sm ghost" data-clear="all">Clear all</button></div>` : ''}`;
    }
    const sorted = t => { const s = sort[t.id]; if (!s) return t.rows; const v = r => r.cells[s.col]; return t.rows.slice().sort((a, b) => (v(a) == null) - (v(b) == null) || (v(a) > v(b) ? 1 : v(a) < v(b) ? -1 : 0) * s.dir); };
    function tableHTML(t, plain) {
      const s = sort[t.id], drill = !plain && t.rows.some(r => r.go), cls = h => isNum(h) ? 'num' : '';
      const body = t.rows.length ? `<div class="table-wrap"><table class="tbl"><thead><tr>${t.head.map((h, i) => `<th class="${cls(h)} ${plain ? '' : 'sortable'}" ${plain ? '' : `data-sort="${t.id}:${i}"`}>${head(h)}${s && s.col === i ? (s.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead><tbody>${sorted(t).map(r => `<tr class="${drill && r.go ? 'clickable' : ''}" ${drill && r.go ? `data-row="${t.rows.indexOf(r)}" tabindex="0"` : ''}>${r.cells.map((v, i) => `<td class="${cls(t.head[i])} ${i ? shade(t, v) : ''}">${i ? show(v, t.head[i].fmt) : `<b>${show(v, t.head[i].fmt)}</b>${r.sub ? ` <small class="subtle">${esc(r.sub)}</small>` : ''}`}</td>`).join('')}</tr>`).join('')}</tbody>${t.total ? `<tfoot><tr>${t.total.map((v, i) => `<td class="${cls(t.head[i])}"><b>${show(v, t.head[i].fmt)}</b></td>`).join('')}</tr></tfoot>` : ''}</table></div>` : `<p class="muted">${esc(t.none || 'Nothing to show for these filters.')}</p>`;
      return plain ? `<h2>${esc(t.title)}</h2>${body}` : `<div class="rp-sec"><div class="card-head"><div><h3>${esc(t.title)}</h3>${drill || t.note ? `<p class="subtle">${[drill ? 'Click a row to see more detail.' : '', t.note ? esc(t.note) : ''].filter(Boolean).join(' ')}</p>` : ''}</div>${t.id !== 'main' && t.rows.length ? `<button class="btn sm ghost" data-csv="${t.id}">${icon('download', 'sm')} Export</button>` : ''}</div>${body}</div>`;
    }
    const save = t => csv('report-' + tab + (t.id && t.id !== 'main' ? '-' + t.id : ''), t.head.map(head), (t.id ? sorted(t) : t.rows).map(r => r.cells).concat(t.total ? [t.total] : []));
    const findings = plain => out.findings.map(f => plain ? `<li>${esc(f.text)}</li>` : `<li class="rp-f ${f.tone}">${icon(TONE[f.tone], 'sm')}<span>${esc(f.text)}</span>${f.report ? `<button class="btn sm ghost" data-open="${f.report}">Open report</button>` : ''}</li>`).join('');

    function draw() {
      const box = $('#rp-l [data-q]', host), typed = box && box.value, y = window.scrollY; if (q.campus && !SIS.viewCampuses().some(c => c.id === q.campus)) q = {};
      out = Reports.build(tab, q); UI.destroyCharts();
      host.innerHTML = filters() + `<div class="kpi-row">${out.tiles.map((t, i) => stat({ icon: t[2], tint: TINT[i % 4], label: t[0], value: show(t[1], t[4] || 'n'), sub: esc(t[3] || '') })).join('')}</div>${out.findings.length ? `<div class="card mt"><div class="card-head"><h3>What stands out</h3></div><ul class="rp-find">${findings()}</ul></div>` : ''}${out.note ? `<div class="callout info mt">${icon('info')}<span>${esc(out.note)}</span></div>` : ''}${out.charts.length ? `<div class="grid ${out.charts.length > 1 ? 'g2' : ''} mt">${out.charts.map((c, i) => `<div class="card"><div class="card-head"><h3>${esc(c.title)}</h3></div><div class="chart-box"><canvas id="rp-ch${i}" role="img" aria-label="${esc(c.title)}"></canvas></div></div>`).join('')}</div>` : ''}${out.tables.map(t => tableHTML(t)).join('')}${out.list ? `<div class="rp-sec"><div class="card-head"><h3>${esc(out.list.title)} <span class="badge">${N(out.list.rows.length)}</span></h3><button class="btn sm ghost" data-csv="list">${icon('download', 'sm')} Export</button></div><div id="rp-l"></div></div>` : ''}`;
      out.charts.forEach((c, i) => {
        const round = c.type === 'doughnut', line = c.type === 'line', k = c.lakh ? 1e5 : 1;
        chart($('#rp-ch' + i, host), { type: c.type, data: { labels: c.labels, datasets: c.sets.map((d, j) => ({ label: d.label, data: d.data.map(v => v == null ? null : Math.round(v / k * 10) / 10), backgroundColor: round ? PALETTE : line ? UI.alpha(PALETTE[1], 0.12) : PALETTE[(j + (c.sets.length > 1 ? 0 : 1)) % PALETTE.length], borderColor: line ? PALETTE[1] : undefined, fill: line, tension: 0.3, spanGaps: true, maxBarThickness: 30 })) }, options: Object.assign({ plugins: { legend: { display: round || c.sets.length > 1, position: 'bottom' } } }, round ? {} : { scales: { x: { stacked: !!c.stacked, grid: { display: false } }, y: { stacked: !!c.stacked, min: c.min, max: c.max, beginAtZero: c.min == null, ticks: { maxTicksLimit: 6, precision: 0 } } } }) });
      });
      if (out.list) {
        const L = out.list; if (!L.rows.length) $('#rp-l', host).innerHTML = `<p class="muted">${esc(L.none || 'Nothing to show for these filters.')}</p>`;
        else { dataTable($('#rp-l', host), { rows: L.rows, pageSize: 10, placeholder: 'Search this list…', text: r => r.cells.join(' '), onRow: r => { if (L.open) Nav.go(L.open); else if (SIS.accessTo(r.sid)) Nav.go('student', r.sid); }, cols: L.head.map((h, i) => ({ label: head(h), cls: isNum(h) ? 'num' : '', sort: r => r.cells[i] == null ? (isNum(h) ? -Infinity : '') : r.cells[i], render: r => i ? show(r.cells[i], h.fmt) : `<b>${esc(r.cells[0])}</b>` })) }); if (typed) { const b = $('#rp-l [data-q]', host); b.value = typed; b.dispatchEvent(new Event('input')); } }
      }
      const on = (id, fn) => { const x = $(id, host); if (x) x.onchange = () => { fn(x.value); draw(); }; };
      on('#rp-c', v => { q = Object.assign({}, q, { campus: v, cls: '', by: '' }); }); on('#rp-s', v => { q.gender = v; }); on('#rp-by', v => { q.by = v; });
      on('#rp-g', v => { q = Object.assign({}, q, { grade: v[0] === 'g' ? v.slice(2) : '', stage: v[0] === 's' ? v.slice(2) : '', cls: '', by: '' }); });
      window.scrollTo(0, y);
    }
    const drill = tr => { const r = out.tables[0].rows[+tr.dataset.row]; q = Object.assign({}, q, r.go); sort = {}; draw(); $('#rp-tabs', el).scrollIntoView({ block: 'start' }); window.scrollTo(0, 0); };
    host.addEventListener('click', e => {
      const at = s => e.target.closest(s); let b;
      if ((b = at('[data-clear]'))) { const k = b.dataset.clear; if (k === 'all') q = {}; else { q = Object.assign({}, q, { [k]: '', by: '' }); if (k !== 'gender') q.cls = ''; if (k === 'school') q.campus = ''; } sort = {}; draw(); }
      else if ((b = at('[data-open]'))) { openTab(b.dataset.open); window.scrollTo(0, 0); }
      else if ((b = at('[data-csv]'))) save(b.dataset.csv === 'list' ? Object.assign({}, out.list, { id: 'list', rows: out.list.rows }) : out.tables.find(t => t.id === b.dataset.csv));
      else if ((b = at('[data-sort]'))) { const [id, c] = b.dataset.sort.split(':'), s = sort[id]; sort[id] = s && s.col === +c ? { col: +c, dir: -s.dir } : { col: +c, dir: isNum(out.tables.find(t => t.id === id).head[+c]) ? -1 : 1 }; draw(); }
      else if ((b = at('[data-row]'))) drill(b);
    });
    host.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-row]')) drill(e.target); });
    $('#rp-x', el).onclick = () => save(out.tables[0]);
    $('#rp-p', el).onclick = () => {
      const on = $$('.rp-chips [data-clear]:not([data-clear=all])', host).map(b => b.textContent.trim()), L = out.list, max = 200;
      UI.printDoc(out.label + ' report', `<h1>${esc(out.label)} report</h1><div class="meta"><span>${esc(where())}${on.length ? ' · ' + esc(on.join(', ')) : ''}</span><span>${SIS.YEAR} · ${fmtDate(SIS.TODAY)}</span></div><p>${out.tiles.map(t => `${esc(t[0])}: <b>${show(t[1], t[4] || 'n')}</b>`).join(' &nbsp; ')}</p>${out.findings.length ? `<h2>What stands out</h2><ul>${findings(true)}</ul>` : ''}${out.note ? `<p><i>${esc(out.note)}</i></p>` : ''}${out.charts.map((c, i) => `<h3>${esc(c.title)}</h3><img alt="${esc(c.title)}" style="max-width:100%;max-height:240px" src="${$('#rp-ch' + i, host).toDataURL()}">`).join('')}${out.tables.map(t => tableHTML(t, true)).join('')}${L && L.rows.length ? tableHTML({ id: 'list', title: L.title, head: L.head, rows: L.rows.slice(0, max) }, true) + (L.rows.length > max ? `<p>First ${max} of ${N(L.rows.length)}. Use Export for the full list.</p>` : '') : ''}`);
    };
    el.live = draw; draw();
  } });
})();
