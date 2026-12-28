/* =========================================================================
   School ERP screens for the Group Admin. Every module opens on a view of all
   campuses. The tabs above it open the working screens of the campus desks.
   Figures and rules live in js/group/modules.js.
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, stat, modal, pageHead, empty, chart, PALETTE, tabs, formData } = UI;
  const { act, csv, where, N, field, input, area } = SISUI, M = GroupModules, H = GroupAdmin;
  const show = (v, f) => v == null || v === '' ? '—' : typeof v === 'string' ? esc(v) : f === 'pct' ? v + '%' : f === 'money' ? GroupFin.money(v) : f === 'signed' ? (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) : N(v);
  const num = f => f === 'text' ? '' : 'num';
  const plain = (head, l, none) => l.length ? `<div class="table-wrap"><table class="tbl"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${l.map(r => `<tr>${r.map((v, i) => `<td>${i ? tone(v) : `<b>${esc(String(v))}</b>`}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : empty('inbox', none || 'Nothing here', '');
  const TONE = { Overdue: 'bad', Pending: 'warn', 'Not assigned': 'bad', 'Out of stock': 'bad', 'Low stock': 'warn', High: 'bad', Waiting: 'warn', 'On campus': 'info', Absent: 'bad', 'On Leave': 'warn', Approved: 'good', Rejected: 'bad' };
  const tone = v => TONE[v] ? `<span class="badge ${TONE[v]}">${esc(v)}</span>` : typeof v === 'number' ? N(v) : esc(String(v));

  /* ------------------------------ Tabs above every screen of a module ------------------------------ */
  function bar(page) {
    const m = M.of(page); if (!m) return ''; const s = M.screen(page), at = page === 'student' ? 'students' : page;
    return `<nav class="gm-bar" aria-label="${esc(m.label)}">${page === m.page && !m.desk ? '' : `<div class="gm-title"><span class="li-ic tint-${m.tint}">${icon(m.icon, 'sm')}</span><b>${esc(m.label)}</b>${s && s.kp && GroupScreens.showsDesk(Nav.parse().param, page) ? '<span class="badge info">Knowledge Park</span>' + (GroupScreens.DESK_FIRST.includes(page) ? '' : '<button class="btn sm" id="gm-all">See all campuses</button>') : ''}</div>`}<div class="tabs">${(m.desk ? [] : [{ id: m.page, label: 'All campuses' }]).concat(m.screens).map(x => `<button class="tab ${x.id === at ? 'active' : ''}" data-go="${x.id}" ${x.id === at ? 'aria-current="page"' : ''}>${esc(x.label)}</button>`).join('')}</div></nav>`;
  }
  document.addEventListener('click', e => { if (!e.target.closest('#gm-all')) return; const p = Nav.parse(); SIS.setView({}); App.refreshChrome(); if (p.param) Nav.go(p.page); else Nav.route(); });

  /* ------------------------------ All campuses ------------------------------ */
  function details(m, c) {
    const l = m.detail(c), many = l.length > 4;
    const d = modal({ title: esc(c.name) + ': ' + esc(m.label), icon: m.icon, tint: m.tint, size: 'xl', body: `<div id="gd-t"></div><div id="gd-b"></div>`, foot: `<button class="btn" data-close>Close</button><button class="btn" id="gd-x">${icon('download', 'sm')} Export</button><button class="btn primary" id="gd-s">${icon('send', 'sm')} Send a task</button>` });
    let at = 0; const body = $('#gd-b', d.el), draw = i => { at = +i; body.innerHTML = plain(l[at][1], l[at][2], m.id === 'hostel' && !l[0][2].length ? 'This campus has no hostel' : ''); };
    if (many) { $('#gd-t', d.el).innerHTML = `<div class="field"><label for="gd-p">Show</label><select class="select" id="gd-p">${l.map((x, i) => `<option value="${i}">${esc(x[0])}</option>`).join('')}</select></div>`; $('#gd-p', d.el).onchange = e => draw(e.target.value); }
    else if (l.length > 1) tabs($('#gd-t', d.el), l.map((x, i) => ({ id: String(i), label: esc(x[0]), count: x[2].length })), '0', draw);
    draw(0);
    $('#gd-x', d.el).onclick = () => csv((c.name + '-' + l[at][0]).toLowerCase().replace(/[^a-z0-9]+/g, '-'), l[at][1], l[at][2]);
    $('#gd-s', d.el).onclick = () => { d.close(); SISUI.headCompose({ kind: 'Task', campuses: [c.id], title: m.label + ': ' }); };
  }
  M.LIST.forEach(m => Nav.register(m.page, { title: m.label, render(el) {
    const l = M.rows(m), others = m.sample && l.some(x => x.c.id !== SIS.MAIN), ci = m.chart || 0, cc = m.cols[ci], more = (SISUI.moduleActions || {})[m.id], nums = m.cols.filter(c => c[2] !== 'text').slice(0, 4), TINT = ['indigo', 'teal', 'amber', 'pink'];
    if (!l.length) { el.innerHTML = pageHead(m.label) + empty('school', 'No active campus here', 'Choose another school or campus at the top.'); return; }
    el.innerHTML = pageHead(m.label, `${esc(where())} · ${m.about}`, (more ? more.head : '') + (m.action === 'message' ? `<button class="btn primary" id="gm-msg">${icon('send', 'sm')} Message parents</button>` : '') + `<button class="btn" id="gm-x">${icon('download', 'sm')} Export</button>`)
      + `<div class="kpi-row mb">${nums.map((c, i) => stat({ icon: m.icon, tint: TINT[i], label: esc(c[0]), value: show(M.total(m, c, l), c[2]) })).join('')}</div>${more ? more.body() : ''}`
      + `<div class="card pad0 mb"><div class="card-head" style="padding:16px 20px 8px"><h3>By campus</h3><span class="subtle">Select a campus for details</span></div><div class="table-wrap" style="border:0"><table class="tbl"><thead><tr><th>Campus</th>${m.cols.map(c => `<th class="${num(c[2])}">${esc(c[0])}</th>`).join('')}</tr></thead><tbody>${l.map(x => `<tr class="clickable" data-c="${x.c.id}" tabindex="0"><td><b>${esc(x.c.name)}</b><div class="subtle">${esc(SIS.schoolOf(x.c.id).name)}</div></td>${m.cols.map(c => { const v = c[1](x.r); return `<td class="${num(c[2])}">${c[4] && c[4](v, x.c.id) ? `<b class="down">${show(v, c[2])}</b>` : show(v, c[2])}</td>`; }).join('')}</tr>`).join('')}</tbody>${l.length > 1 ? `<tfoot><tr><th>All</th>${m.cols.map(c => `<th class="${num(c[2])}">${c[2] === 'text' ? '' : show(M.total(m, c, l), c[2])}</th>`).join('')}</tr></tfoot>` : ''}</table></div></div>`
      + (l.length > 1 ? `<div class="card mb"><div class="card-head"><h3>${esc(cc[0])} by campus</h3></div><div class="chart-box sm"><canvas id="gm-c"></canvas></div></div>` : '')
      + (m.reports ? `<div class="card mb"><div class="card-head"><h3>Open a report</h3></div><div class="row wrap">${Reports.list().map(r => `<button class="btn" data-go="sis-reports:${r.id}">${icon('file', 'sm')} ${esc(r.label)}</button>`).join('')}</div></div>` : '')
      + (m.action === 'message' && M.messages().length ? `<div class="card mb"><div class="card-head"><h3>Sent to parents</h3></div><div class="list">${M.messages().slice(0, 6).map(x => `<div class="li"><div class="grow"><div class="li-title">${esc(x.title)}</div><div class="li-sub">${UI.fmtDate(x.at)} · ${esc(x.campuses.map(SIS.campusLabel).join(', '))} · ${N(x.families)} parents</div><div>${esc(x.body)}</div></div></div>`).join('')}</div></div>` : '')
      + (others ? `<p class="subtle">Knowledge Park’s ${esc(m.sample)} are live. The other campuses’ ${esc(m.sample)} are sample figures.</p>` : '');
    $$('[data-c]', el).forEach(r => { const go = () => details(m, SIS.campus(r.dataset.c)); r.onclick = go; r.onkeydown = e => { if (e.key === 'Enter') go(); }; });
    if (more) more.wire(el);
    $('#gm-x', el).onclick = () => csv(m.id + '-by-campus', ['School', 'Campus'].concat(m.cols.map(c => c[0])), l.map(x => [SIS.schoolOf(x.c.id).name, x.c.name].concat(m.cols.map(c => c[1](x.r)))));
    if ($('#gm-msg', el)) $('#gm-msg', el).onclick = () => Nav.go('ga-messages', 'new');
    if (l.length > 1) chart($('#gm-c', el), { type: 'bar', data: { labels: l.map(x => x.c.name), datasets: [{ label: cc[0], data: l.map(x => { const v = +cc[1](x.r) || 0; return cc[2] === 'money' ? Math.round(v / 1e5) : v; }), backgroundColor: PALETTE[0], maxBarThickness: 34 }] }, options: { plugins: { legend: { display: false } }, scales: UI.scalesY(null, cc[2] === 'pct' ? '%' : cc[2] === 'money' ? 'L' : '') } });
  } }));

  /* ------------------------------ Grades and classes ------------------------------ */
  let atCampus = '', atGrade = '';
  function classes(el, param) {
    if (param) return classPage(el, param);
    const cs = H.campuses(), all = M.classes(); if (!cs.length) { el.innerHTML = pageHead('Grades and Classes') + empty('school', 'No active campus here', 'Choose another school or campus at the top.'); return; }
    if (!cs.some(c => c.id === atCampus)) atCampus = '';
    const grades = DB.grades.filter(g => all.some(x => x.grade === g.id)), can = cs.filter(c => SIS.can('academics', 'M', c.id)), name = id => cs.find(c => c.id === id).name;
    if (!grades.some(g => g.id === atGrade)) atGrade = '';
    el.innerHTML = pageHead('Grades and Classes', `${esc(where())} · ${SIS.YEAR}`, `<button class="btn" id="gc-x">${icon('download', 'sm')} Export</button>${can.length ? `<button class="btn primary" id="gc-add">${icon('plus', 'sm')} Add section</button>` : ''}`)
      + '<div class="kpi-row mb" id="gc-k"></div>'
      + `<div class="row wrap mb">${cs.length > 1 ? `<select class="select sm" id="gc-c" style="width:auto" aria-label="Campus">${UI.opts(SISUI.campusOpts(cs, 'All campuses'), atCampus)}</select>` : ''}<select class="select sm" id="gc-g" style="width:auto" aria-label="Grade">${UI.opts([['', 'All grades']].concat(grades.map(g => [g.id, g.label])), atGrade)}</select></div><div class="grid g3" id="gc-b"></div>`;
    const shown = () => all.filter(x => (!atCampus || x.campus === atCampus) && (!atGrade || x.grade === atGrade)), sum = (l, k) => l.reduce((n, x) => n + (x[k] || 0), 0);
    const draw = () => {
      const l = shown(), none = l.filter(x => !x.teacher).length, many = cs.length > 1 && !atCampus;
      $('#gc-k', el).innerHTML = stat({ icon: 'layers', tint: 'indigo', label: 'Sections', value: N(l.length) }) + stat({ icon: 'users', tint: 'teal', label: 'Students', value: N(sum(l, 'students')) }) + stat({ icon: 'clipboard', tint: 'amber', label: 'Free seats', value: N(l.reduce((n, x) => n + Math.max(0, (x.capacity || 0) - x.students), 0)) }) + stat({ icon: 'user', tint: 'pink', label: 'Without a class teacher', value: N(none) });
      $('#gc-b', el).innerHTML = grades.map(g => ({ g, s: l.filter(x => x.grade === g.id) })).filter(x => x.s.length).map(({ g, s }) => `<div class="card"><div class="row"><div class="ch-no" style="width:44px;height:44px;font-size:${g.id.length > 3 ? 12 : 15}px">${g.id}</div><div class="grow"><h3>${g.label}</h3><div class="subtle">${g.band} · ${s.length} ${s.length === 1 ? 'section' : 'sections'} · ${N(sum(s, 'students'))} students</div></div></div>
        <div class="list mt">${s.map(x => `<div class="li clickable" data-go="grades:${esc(x.id)}" tabindex="0"><div class="li-ic tint-indigo"><b>${esc(x.name)}</b></div><div class="grow"><div class="li-title">${many ? esc(name(x.campus)) + ' · ' : ''}Section ${esc(x.name)}${x.room ? ' · ' + esc(x.room) : ''}</div><div class="li-sub">${x.teacher ? esc(x.teacher) : '<span class="down">No class teacher</span>'} · ${x.students}${x.capacity ? ' of ' + x.capacity : ''} students</div></div>${icon('chevron-right', 'sm')}</div>`).join('')}</div></div>`).join('') || empty('layers', 'No sections here', 'Choose another campus or grade.');
      $$('#gc-b [data-go]', el).forEach(r => { r.onkeydown = e => { if (e.key === 'Enter') r.click(); }; });
    };
    if ($('#gc-c', el)) $('#gc-c', el).onchange = e => { atCampus = e.target.value; draw(); };
    $('#gc-g', el).onchange = e => { atGrade = e.target.value; draw(); };
    $('#gc-x', el).onclick = () => csv('grades-and-classes', ['School', 'Campus', 'Class', 'Class teacher', 'Room', 'Students', 'Seats'], shown().map(x => [SIS.schoolOf(x.campus).name, name(x.campus), x.cls, x.teacher, x.room, x.students, x.capacity]));
    if ($('#gc-add', el)) $('#gc-add', el).onclick = () => addClass(can);
    draw();
  }
  function addClass(cs) {
    const first = cs.some(c => c.id === atCampus) ? atCampus : cs[0].id;
    modal({ title: 'Add section', icon: 'layers', okText: 'Add section', body: `<div class="form-grid">${field('Campus', SISUI.select('campus', SISUI.campusOpts(cs), first), true)}${field('Grade', SISUI.select('grade', []))}${field('Section letter', input('name', '', 'maxlength="1"'))}${field('Class teacher', SISUI.select('teacher', []))}${field('Room', input('room', '', 'placeholder="e.g. R-301"'))}${field('Seats', input('capacity', 32, 'type="number" min="1"'))}</div>`,
      onOpen: m => {
        const f = k => $(`[name=${k}]`, m), letter = () => { f('name').value = M.nextLetter(f('campus').value, f('grade').value); };
        // Each school offers its own grades, and each campus has its own teachers
        const fill = keep => { const cid = f('campus').value, g = SIS.schoolOf(cid).grades; f('grade').innerHTML = UI.opts(g.map(x => [x, SISUI.label(x)]), g.includes(keep) ? keep : g[0]); f('teacher').innerHTML = UI.opts([['', 'Not assigned yet']].concat(M.classTeachers(cid).map(t => [t, t])), ''); letter(); };
        f('campus').onchange = () => fill(f('grade').value); f('grade').onchange = letter; fill(atGrade);
      },
      onOk: m => { const d = formData(m); return act(() => M.addClass(d), id => `Section ${id.split('|')[1]} added at ${SIS.campusLabel(d.campus)}`, () => { if (atCampus) atCampus = d.campus; if (atGrade) atGrade = d.grade; Nav.route(); }); } });
  }
  function classPage(el, id) {
    const x = M.classById(id);
    if (!x) { el.innerHTML = empty('layers', 'This class is not in view', `You are viewing ${esc(where())}. Choose another school or campus at the top.`) + '<div class="row" style="justify-content:center"><button class="btn primary" data-go="grades">See all classes</button></div>'; return; }
    // Knowledge Park keeps marks by subject, so its own class page shows more
    if (x.campus === SIS.MAIN) return Nav.Pages.grades.render(el, x.cls, 'admin');
    const rows = SIS.roster(x.campus, x.cls).map(e => ({ e, s: SIS.get('students', e.student), p: SIS.perf(e) })), girls = rows.filter(r => r.s.gender === 'F').length, pc = v => v == null ? '—' : v + '%', subs = DB.gradeSubjects(x.grade);
    const day = Principal.attendanceDay(x.campus, SIS.TODAY).find(r => r.cls === x.cls);
    el.innerHTML = pageHead('Class ' + esc(x.cls), `${esc(SIS.scopeName('campus', x.campus))}${x.room ? ' · Room ' + esc(x.room) : ''} · Class teacher: ${esc(x.teacher || 'not assigned')}`, `<button class="btn" id="cp-x">${icon('download', 'sm')} Export</button>`, [['Grades and Classes', 'grades'], ['Class ' + esc(x.cls)]])
      + `<div class="kpi-row mb">${stat({ icon: 'users', tint: 'indigo', label: 'Students', value: x.students, sub: `${girls} girls · ${rows.length - girls} boys · ${x.capacity} seats` })}${stat({ icon: 'trending', tint: 'teal', label: 'Class average', value: pc(SIS.avg(rows.map(r => r.p.score))) })}${stat({ icon: 'calendar', tint: 'amber', label: 'Attendance', value: pc(SIS.avg(rows.map(r => r.p.att))), sub: !day || !day.students ? '' : day.submitted ? `${day.absent} absent today` : 'Today’s register is not submitted' })}${stat({ icon: 'book', tint: 'pink', label: 'Subjects', value: subs.length, sub: subs.map(s => DB.subjects[s].short).join(', ') })}</div>`
      + '<div class="card pad0"><div style="padding:16px 20px 0"><h3>Students</h3></div><div id="cp-t" style="padding:12px 16px 16px"></div></div>';
    if (rows.length) UI.dataTable($('#cp-t', el), { rows, pageSize: 12, placeholder: 'Search students…', text: r => r.s.name + ' ' + r.s.no, cols: [{ label: 'Roll', cls: 'num', sort: r => r.e.roll, render: r => r.e.roll || '—' }, { label: 'Student', sort: r => r.s.name, render: r => SISUI.person(r.s) }, { label: 'Average', sort: r => r.p.score, render: r => pc(r.p.score) }, { label: 'Attendance', sort: r => r.p.att, render: r => pc(r.p.att) }], onRow: r => Nav.go('student', r.s.id) });
    else $('#cp-t', el).innerHTML = empty('users', 'No students yet', 'Students appear here once they are placed in this section.');
    $('#cp-x', el).onclick = () => csv('class-' + x.campus + '-' + x.cls, ['Roll', 'Student', 'Student no.', 'Average', 'Attendance'], rows.map(r => [r.e.roll, r.s.name, r.s.no, r.p.score, r.p.att]));
  }
  SISUI.groupClasses = classes;

  /* ------------------------------ Dashboard ------------------------------ */
  SISUI.moduleTiles = () => H.campuses().length ? `<div class="card mt" id="gm-tiles"><div class="card-head"><h3>School ERP</h3><span class="subtle">${esc(where())}</span></div><div class="gm-grid">${M.LIST.map(m => { const l = M.rows(m), c = m.cols[0]; return `<button class="gm-tile" data-go="${m.page}"><span class="li-ic tint-${m.tint}">${icon(m.icon, 'sm')}</span><span><b>${esc(m.label)}</b><small>${show(M.total(m, c, l), c[2])} ${esc(c[0][0].toLowerCase() + c[0].slice(1))}</small></span></button>`; }).join('')}</div></div>` : '';
  SISUI.moduleBar = bar;
})();
