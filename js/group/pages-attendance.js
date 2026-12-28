/* =========================================================================
   Group Admin screens: attendance policies, staff attendance and leave, and the
   actions on the Attendance Management page. Rules live in js/group/attendance.js.
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, stat, modal, confirmBox, dataTable, opts, pageHead, empty, chart, PALETTE, fmtDate } = UI, { act, csv, person, N } = SISUI, A = GroupAttendance, H = GroupAdmin;
  const count = (n, one) => `${N(n)} ${one}${n === 1 ? '' : 's'}`;

  Nav.register('ga-att-policy', { title: 'Attendance Policies', render(el) {
    SISUI.settingsPage(el, { title: 'Attendance Policies', only: A.isPolicy, actions: `<button class="btn" id="ap-send">${icon('send', 'sm')} Send to campuses</button>`,
      wire: x => { $('#ap-send', x).onclick = () => SISUI.headCompose(A.notice()); } });
  } });

  function remind() {
    const l = A.missing().filter(x => !x.asked); if (!l.length) return UI.toast(A.missing().length ? 'Every campus has already been asked today' : 'Every register is submitted', 'info');
    confirmBox('Ask for the missing registers?', `These campuses get a task that is due today.<br><br>${l.map(x => `<b>${esc(SIS.campusLabel(x.campus))}</b>: ${esc(x.classes.join(', '))}`).join('<br>')}`, 'Send', () => act(A.remind, c => `Sent to ${c.campuses.length + (c.campuses.length === 1 ? ' campus' : ' campuses')}`, Nav.route));
  }
  function message() { const t = GroupInsight.centre().templates.find(x => x.id === 'TP-1') || {}; SISUI.messageParents({ audience: 'absent', title: t.title, body: t.body }); }
  function follow(first) {
    let kind = first || 'often', list = [];
    const d = modal({ title: 'Students to follow up', icon: 'users', size: 'xl', body: `<div class="field"><label for="fu-k">Show</label><select class="select" id="fu-k">${opts(A.KINDS, kind)}</select></div><div id="fu-t"></div>`, foot: `<button class="btn" data-close>Close</button><button class="btn" id="fu-x">${icon('download', 'sm')} Export</button><button class="btn primary" id="fu-s">${icon('send', 'sm')} Send a task</button>` });
    const name = x => SIS.get('students', x.student), draw = () => {
      list = A.followUp(kind); $('#fu-s', d.el).disabled = $('#fu-x', d.el).disabled = !list.length;
      if (!list.length) { $('#fu-t', d.el).innerHTML = UI.empty('check-circle', 'No student here', ''); return; }
      dataTable($('#fu-t', d.el), { rows: list, pageSize: 8, placeholder: 'Search students…', text: x => name(x).name + ' ' + name(x).no, cols: [{ label: 'Student', sort: x => name(x).name, render: x => person(name(x)) }, { label: 'Campus', sort: x => SIS.campusLabel(x.campus), render: x => esc(SIS.campusLabel(x.campus)) }, { label: 'Class', render: x => esc(x.cls) }, { label: 'Absences, last 10 days', sort: x => x.days, render: x => x.days || '—' }, { label: 'This year', sort: x => x.att, render: x => x.att + '%' }], onRow: x => { d.close(); Nav.go('student', x.student); } });
    };
    $('#fu-k', d.el).onchange = e => { kind = e.target.value; draw(); }; draw();
    $('#fu-x', d.el).onclick = () => csv('attendance-follow-up-' + kind, ['Student', 'Student no.', 'Campus', 'Class', 'Absences, last 10 days', 'Attendance this year %'], list.map(x => [name(x).name, name(x).no, SIS.campusLabel(x.campus), x.cls, x.days, x.att]));
    $('#fu-s', d.el).onclick = () => { d.close(); SISUI.headCompose(A.followTask(kind, list)); };
  }

  /* ------------------------------ Class registers of every campus ------------------------------ */
  let tab = 'overview', atCampus = '', atGrade = '';
  function registers(el) {
    const cs = H.campuses(), pc = v => v == null ? '—' : v + '%', name = id => cs.find(c => c.id === id).name; let date = SIS.TODAY;
    if (!cs.length) { el.innerHTML = pageHead('Class Registers') + empty('school', 'No active campus here', 'Choose another school or campus at the top.'); return; }
    if (!cs.some(c => c.id === atCampus)) atCampus = '';
    const grades = DB.grades.filter(g => cs.some(c => SIS.schoolOf(c.id).grades.includes(g.id))); if (!grades.some(g => g.id === atGrade)) atGrade = '';
    el.innerHTML = pageHead('Class Registers', `${esc(SISUI.where())} · ${cs.length} ${cs.length === 1 ? 'campus' : 'campuses'}`, `<button class="btn" id="cr-x">${icon('download', 'sm')} Export</button>`) + '<div id="cr-tabs"></div>'
      + `<div class="row wrap mb">${cs.length > 1 ? `<select class="select sm" id="cr-c" style="width:auto" aria-label="Campus">${opts(SISUI.campusOpts(cs, 'All campuses'), atCampus)}</select>` : ''}<select class="select sm" id="cr-g" style="width:auto" aria-label="Grade">${opts([['', 'All grades']].concat(grades.map(g => [g.id, g.label])), atGrade)}</select><input class="input sm" type="date" id="cr-d" aria-label="Date" value="${date}" max="${SIS.TODAY}" style="width:auto"></div><div class="kpi-row mb" id="cr-k"></div><div id="cr-b"></div>`;
    let rows = [];
    const ids = () => atCampus ? [atCampus] : cs.map(c => c.id), v = (r, k) => r.submitted ? r[k] : '—';
    const draw = () => {
      rows = A.registers(date).filter(r => (!atCampus || r.campus === atCampus) && (!atGrade || r.grade === atGrade));
      const t = Principal.daySummary(rows), day = date === SIS.TODAY ? 'today' : 'on ' + fmtDate(date, 'short');
      $('#cr-k', el).innerHTML = stat({ icon: 'check-circle', tint: 'teal', label: 'Present ' + day, value: N(t.present), sub: t.marked ? `${pc(t.pct)} of ${N(t.marked)} marked` : 'No register submitted' }) + stat({ icon: 'x-circle', tint: 'pink', label: 'Absent ' + day, value: N(t.absent) }) + stat({ icon: 'clock', tint: 'amber', label: 'Late arrivals', value: N(t.late) }) + stat({ icon: 'clipboard', tint: 'indigo', label: 'Registers submitted', value: `${N(t.classes - t.waiting)} / ${N(t.classes)}`, sub: t.waiting ? `${N(t.waiting)} pending` : 'All submitted' });
      (tab === 'overview' ? overview : list)();
    };
    function overview() {
      const g = A.byGrade(ids()).filter(x => !atGrade || x.grade === atGrade), low = A.followUp('low').filter(x => ids().includes(x.campus) && (!atGrade || SIS.currentOf(x.student).grade === atGrade)), st = x => SIS.get('students', x.student), min = Math.max(0, Math.floor(Math.min(...g.map(x => x.att)) / 5) * 5 - 5);
      const by = ids().map(id => ({ id, l: rows.filter(r => r.campus === id) })).filter(x => x.l.length).map(x => Object.assign(x, { t: Principal.daySummary(x.l) }));
      $('#cr-b', el).innerHTML = `<div class="grid g-2-1 mb"><div class="card"><div class="card-head"><h3>Average attendance by grade</h3><span class="subtle">This year</span></div><div class="chart-box"><canvas id="cr-ch"></canvas></div></div><div class="card"><div class="card-head"><h3>Low attendance</h3><span class="badge ${low.length ? 'bad' : 'good'}">${N(low.length)}</span></div><p class="subtle">Below each campus’s early warning level</p><div class="list" style="max-height:240px;overflow:auto">${low.slice(0, 12).map(x => `<div class="li clickable" data-go="student:${esc(x.student)}">${UI.avatar(st(x).name, 'sm')}<div class="grow"><div class="li-title">${esc(st(x).name)}</div><div class="li-sub">${esc(x.cls)} · ${esc(name(x.campus))}</div></div><b class="down">${x.att}%</b></div>`).join('') || '<p class="muted">No student.</p>'}</div>${low.length ? `<button class="btn block mt" id="cr-f">${icon('users', 'sm')} Follow up students</button>` : ''}</div></div>`
        + `<div class="card pad0"><div class="card-head" style="padding:16px 20px 8px"><h3>By school and campus</h3><span class="subtle">Select a campus for its classes</span></div><div class="table-wrap" style="border:0"><table class="tbl"><thead><tr><th>Campus</th><th class="num">Present</th><th class="num">Absent</th><th class="num">Late</th><th class="num">Registers submitted</th></tr></thead><tbody>${by.map(({ id, t }) => `<tr class="clickable" data-c="${id}" tabindex="0"><td><b>${esc(name(id))}</b><div class="subtle">${esc(SIS.schoolOf(id).name)}</div></td><td class="num">${N(t.present)} <span class="subtle">(${pc(t.pct)})</span></td><td class="num">${N(t.absent)}</td><td class="num">${N(t.late)}</td><td class="num">${t.classes - t.waiting} / ${t.classes}</td></tr>`).join('')}</tbody></table></div></div>`;
      if (g.length) chart($('#cr-ch', el), { type: 'bar', data: { labels: g.map(x => x.grade), datasets: [{ label: 'Attendance %', data: g.map(x => x.att), backgroundColor: PALETTE[1], maxBarThickness: 28 }] }, options: { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { min, max: 100, ticks: { callback: x => x + '%' } } } } });
      if ($('#cr-f', el)) $('#cr-f', el).onclick = () => follow('low');
      $$('[data-c]', el).forEach(r => { r.onclick = () => { atCampus = r.dataset.c; tab = 'list'; registers.date = date; Nav.route(); }; r.onkeydown = e => { if (e.key === 'Enter') r.click(); }; });
    }
    function list() {
      $('#cr-b', el).innerHTML = '<div id="cr-t"></div>'; if (!rows.length) { $('#cr-t', el).innerHTML = empty('layers', 'No classes here', 'Choose another campus or grade.'); return; }
      const n = (label, k) => ({ label, cls: 'num', sort: r => r.submitted ? r[k] : -1, render: r => v(r, k) });
      dataTable($('#cr-t', el), { rows, pageSize: 15, placeholder: 'Search classes or teachers…', text: r => r.cls + ' ' + (r.teacher || '') + ' ' + name(r.campus), filters: [{ label: 'All registers', options: ['Submitted', 'Pending'], fn: (r, x) => r.submitted === (x === 'Submitted') }],
        cols: [{ label: 'Class', render: r => `<b>${esc(r.cls)}</b>` }, { label: 'Campus', sort: r => name(r.campus), render: r => `${esc(name(r.campus))}<div class="subtle">${esc(SIS.schoolOf(r.campus).name)}</div>` }, { label: 'Class teacher', sort: r => r.teacher || '', render: r => esc(r.teacher || '—') }, { label: 'Students', cls: 'num', sort: r => r.students, render: r => r.students }, n('Present', 'present'), n('Absent', 'absent'), n('Late', 'late'), { label: 'Register', sort: r => +r.submitted, render: r => `<span class="badge ${r.submitted ? 'good' : 'warn'}">${r.submitted ? 'Submitted' : 'Pending'}</span>` }], onRow: open });
    }
    // Head office reads a register. The campus fills it in.
    function open(r) {
      const x = SIS.register(r.campus, r.cls, date), MARK = { P: ['good', 'Present'], A: ['bad', 'Absent'], L: ['warn', 'Late'] };
      modal({ title: `Class ${esc(r.cls)}: ${esc(name(r.campus))}`, icon: 'clipboard', size: 'xl', foot: '<button class="btn" data-close>Close</button>', body: `<p class="muted mb">${fmtDate(date)} · ${esc(r.teacher || 'No class teacher')} · ${r.submitted ? `${r.present} present, ${r.absent} absent, ${r.late} late` : 'This register is not submitted yet'}</p>` + SISUI.table(['Roll', 'Student', 'This year', 'Mark'], x.list.map(e => { const m = MARK[x.marks[e.student]]; return [e.roll, person(SIS.get('students', e.student)), pc(SIS.perf(e).att), r.submitted ? `<span class="badge ${m[0]}">${m[1]}</span>` : '—']; })) });
    }
    if (registers.date) { date = registers.date; registers.date = ''; $('#cr-d', el).value = date; }
    UI.tabs($('#cr-tabs', el), [{ id: 'overview', label: 'Overview', icon: 'chart' }, { id: 'list', label: 'Class register', icon: 'check-circle' }], tab, x => { tab = x; draw(); });
    if ($('#cr-c', el)) $('#cr-c', el).onchange = e => { atCampus = e.target.value; draw(); };
    $('#cr-g', el).onchange = e => { atGrade = e.target.value; draw(); };
    $('#cr-d', el).onchange = e => { date = e.target.value && e.target.value <= SIS.TODAY ? e.target.value : SIS.TODAY; e.target.value = date; draw(); };
    $('#cr-x', el).onclick = () => csv('class-registers-' + date, ['School', 'Campus', 'Class', 'Class teacher', 'Students', 'Present', 'Absent', 'Late', 'Register'], rows.map(r => [SIS.schoolOf(r.campus).name, name(r.campus), r.cls, r.teacher, r.students].concat(['present', 'absent', 'late'].map(k => r.submitted ? r[k] : ''), r.submitted ? 'Submitted' : 'Pending')));
    draw();
  }
  SISUI.groupRegisters = registers;


  /* ------------------------------ Staff, Principals and Campus Admins ------------------------------ */
  const { status, tabs } = UI, ST = ['Present', 'Late', 'On Leave', 'Absent'], ALL = [['', 'Everyone'], ['Principal', 'Principals'], ['Campus Admin', 'Campus Admins'], ['Teaching', 'Teachers'], ['Non-teaching', 'Other staff']];
  const cname = id => SIS.campus(id).name, span = l => fmtDate(l.from, 'short') + (l.to === l.from ? '' : ' to ' + fmtDate(l.to, 'short')), days = n => n + (n === 1 ? ' day' : ' days');
  const who = x => `<div class="person">${UI.avatar(x.name, 'sm')}<div><b>${esc(x.name)}</b><small>${esc(x.designation)}</small></div></div>`, place = id => `${esc(cname(id))}<div class="subtle">${esc(SIS.schoolOf(id).name)}</div>`;
  const SAMPLE = 'Knowledge Park’s staff records are live. Attendance and leave for Principals, Campus Admins and the other campuses’ staff start from sample data.';
  let sfCampus = '', sfGroup = '';
  // The two staff pages share their campus and people choices
  function staffPage(el, title, id, draw) {
    const cs = H.campuses(); if (!cs.length) { el.innerHTML = pageHead(title) + empty('school', 'No active campus here', 'Choose another school or campus at the top.'); return; }
    if (!cs.some(c => c.id === sfCampus)) sfCampus = '';
    el.innerHTML = pageHead(title, `${esc(SISUI.where())} · ${fmtDate(SIS.TODAY)}`, `<button class="btn" id="${id}-x">${icon('download', 'sm')} Export</button>`)
      + `<div class="row wrap mb">${cs.length > 1 ? `<select class="select sm" id="${id}-c" style="width:auto" aria-label="Campus">${opts(SISUI.campusOpts(cs, 'All campuses'), sfCampus)}</select>` : ''}<select class="select sm" id="${id}-g" style="width:auto" aria-label="People">${opts(ALL, sfGroup)}</select></div><div class="kpi-row mb" id="${id}-k"></div><div id="${id}-b"></div><p class="subtle mt">${SAMPLE}</p>`;
    const all = A.people(), go = () => draw(all.filter(x => (!sfCampus || x.campus === sfCampus) && (!sfGroup || x.group === sfGroup)));
    if ($(`#${id}-c`, el)) $(`#${id}-c`, el).onchange = e => { sfCampus = e.target.value; go(); };
    $(`#${id}-g`, el).onchange = e => { sfGroup = e.target.value; go(); }; go();
  }
  const host = (el, sel) => { const h = document.createElement('div'); $(sel, el).replaceChildren(h); return h; };
  function decide(l, ok, after) {
    const done = () => { if (after) after(); Nav.route(); };
    if (!ok) return SISUI.reasonBox('Reject this leave?', 'Reject', r => act(() => A.decideLeave(l.id, false, r), 'Leave rejected', done), 'The campus will see your reason.');
    confirmBox('Approve this leave?', `${esc(l.who.name)}, ${esc(l.who.designation)} at ${esc(cname(l.campus))}<br>${esc(l.type)} · ${span(l)} · ${days(l.days)}<br>${esc(l.reason)}`, 'Approve', () => act(() => A.decideLeave(l.id, true), 'Leave approved', done));
  }
  const buttons = l => A.yours(l) ? `<div class="row" style="gap:6px"><button class="btn sm" data-lno="${esc(l.id)}">Reject</button><button class="btn sm primary" data-lyes="${esc(l.id)}">Approve</button></div>` : '';
  const wireButtons = (el, list, after) => { el.onclick = e => { const b = e.target.closest('[data-lyes], [data-lno]'); if (!b) return; const l = list.find(x => x.id === (b.dataset.lyes || b.dataset.lno)); if (l) decide(l, !!b.dataset.lyes, after); }; };
  const leaveState = l => status(l.status) + (l.note ? `<div class="subtle">${esc(l.note)}</div>` : '') + (l.status === 'Pending' ? `<div class="subtle">${esc(A.withWhom(l))}</div>` : '');
  // One person: today, days left and every leave request with its reason
  function openPerson(cid, id) {
    const x = A.personOf(cid, id); if (!x) return; const list = A.leaves([x]), rec = x.head ? null : GroupScreens.record(id), bal = x.head ? A.headBalance(x) : rec ? rec.balance : {}, why = A.whyAway(x), phone = x.phone || (rec && rec.phone), email = x.email || (rec && rec.email);
    const d = modal({ title: esc(x.name), icon: 'user', size: 'xl', foot: `<button class="btn" data-close>Close</button>${x.head ? '' : '<button class="btn primary" id="sp-r">Full staff record</button>'}`,
      body: `<div class="grid g2 mb"><div>${SISUI.kv([['Role', esc(x.designation)], ['Campus', esc(SIS.campusLabel(cid))], ['Department', esc(x.dept)], ['Phone', esc(phone || '—')], ['Email', esc(email || '—')]])}</div><div>${SISUI.kv([['Today', status(x.status)], ['Arrived', esc(x.in || '—')]].concat(why ? [['Reason', esc(why)]] : []))}<div class="grid g3 mt" style="gap:8px">${Object.entries(bal).map(([k, v]) => `<div class="mini-kpi"><small>${esc(k)} left</small><b>${v}</b></div>`).join('')}</div></div></div><h3 class="mb">Leave requests</h3>`
        + (list.length ? SISUI.table(['Leave', 'Dates', 'Reason', 'Applied', 'Status', ''], list.map(l => [`<b>${esc(l.type)}</b>`, `${span(l)}<div class="subtle">${days(l.days)}</div>`, esc(l.reason), fmtDate(l.applied, 'short'), leaveState(l), buttons(l)])) : '<p class="muted">No leave requests.</p>') });
    wireButtons($('.modal-body', d.el), list, d.close); if (rec) $('#sp-r', d.el).onclick = () => { d.close(); Nav.go('staff-360', id); };
  }

  let attTab = 'all';
  Nav.register('ga-staff-att', { title: 'Staff Attendance', render(el, param) {
    if (param) { attTab = param === 'away' ? 'away' : 'all'; sfGroup = ''; sfCampus = SIS.campus(param) ? param : ''; history.replaceState(null, '', '#/ga-staff-att'); }
    let shown = [];
    staffPage(el, 'Staff Attendance', 'sa', l => {
      const t = A.dayOf(l), away = l.filter(x => ['On Leave', 'Absent'].includes(x.status)); shown = l;
      $('#sa-k', el).innerHTML = stat({ icon: 'check-circle', tint: 'teal', label: 'In school', value: N(t.in), sub: `of ${N(t.total)} people` }) + stat({ icon: 'clock', tint: 'amber', label: 'Came late', value: N(t.late) }) + stat({ icon: 'calendar', tint: 'indigo', label: 'On leave', value: N(t.leave) }) + stat({ icon: 'x-circle', tint: 'pink', label: 'Absent', value: N(t.absent) });
      const h = host(el, '#sa-b'); h.innerHTML = '<div class="mb" id="sa-tabs"></div><div id="sa-t"></div>';
      const draw = () => {
        shown = attTab === 'away' ? away : l; const b = host(el, '#sa-t'); if (!shown.length) { b.innerHTML = empty('check-circle', attTab === 'away' ? 'Nobody is away today' : 'Nobody here', attTab === 'away' ? '' : 'Choose another campus or group.'); return; }
        dataTable(b, { rows: shown, pageSize: 15, placeholder: 'Search name, role or reason…', text: x => [x.name, x.designation, x.dept, cname(x.campus), A.whyAway(x)].join(' '), filters: attTab === 'away' ? [] : [{ label: 'Any status', options: ST, fn: (x, v) => x.status === v }],
          cols: [{ label: 'Name', sort: x => x.name, render: who }, { label: 'Campus', sort: x => cname(x.campus), render: x => place(x.campus) }, { label: 'Department', sort: x => x.dept, render: x => esc(x.dept) }, { label: 'Today', sort: x => x.status, render: x => status(x.status) }, { label: 'Arrived', sort: x => x.in, render: x => x.in || '—' }, { label: 'Reason for being away', sort: A.whyAway, render: x => esc(A.whyAway(x) || '—') }], onRow: x => openPerson(x.campus, x.id) });
      };
      tabs($('#sa-tabs', el), [{ id: 'all', label: 'Everyone', count: l.length }, { id: 'away', label: 'Away today', count: away.length }], attTab, k => { attTab = k; draw(); }); draw();
    });
    if ($('#sa-x', el)) $('#sa-x', el).onclick = () => csv('staff-attendance-' + SIS.TODAY, ['School', 'Campus', 'Name', 'Role', 'Department', 'Today', 'Arrived', 'Reason for being away'], shown.map(x => [SIS.schoolOf(x.campus).name, cname(x.campus), x.name, x.designation, x.dept, x.status, x.in, A.whyAway(x)]));
  } });

  let lvTab = 'all';
  Nav.register('ga-staff-leave', { title: 'Staff Leave', render(el, param) {
    if (param) { lvTab = param === 'yours' ? 'yours' : param === 'Pending' ? 'Pending' : 'all'; sfGroup = sfCampus = ''; history.replaceState(null, '', '#/ga-staff-leave'); }
    let shown = [];
    staffPage(el, 'Staff Leave', 'sl', l => {
      const all = A.leaves(l), n = s => all.filter(x => x.status === s).length, mine = all.filter(A.yours), off = all.filter(x => x.status === 'Approved' && x.from <= SIS.TODAY && x.to >= SIS.TODAY);
      $('#sl-k', el).innerHTML = stat({ icon: 'user', tint: 'pink', label: 'Waiting for you', value: N(mine.length), sub: 'Principals and Campus Admins' }) + stat({ icon: 'clock', tint: 'amber', label: 'Waiting for the campus', value: N(n('Pending') - mine.length), sub: 'Teachers and other staff' }) + stat({ icon: 'calendar', tint: 'indigo', label: 'On approved leave today', value: N(off.length) }) + stat({ icon: 'clipboard', tint: 'teal', label: 'All requests', value: N(all.length), sub: `${N(n('Approved'))} approved, ${N(n('Rejected'))} rejected` });
      const h = host(el, '#sl-b'); h.innerHTML = '<div class="mb" id="sl-tabs"></div><div id="sl-t"></div>';
      const draw = () => {
        shown = lvTab === 'yours' ? mine : lvTab === 'all' ? all : all.filter(x => x.status === lvTab); const b = host(el, '#sl-t'); if (!shown.length) { b.innerHTML = empty('calendar', 'No leave requests here', ''); return; }
        dataTable(b, { rows: shown, pageSize: 12, placeholder: 'Search name, leave or reason…', text: x => [x.who.name, x.who.designation, cname(x.campus), x.type, x.reason].join(' '), filters: [{ label: 'Any leave type', options: [...new Set(shown.map(x => x.type))], fn: (x, v) => x.type === v }],
          cols: [{ label: 'Name', sort: x => x.who.name, render: x => who(x.who) }, { label: 'Campus', sort: x => cname(x.campus), render: x => place(x.campus) }, { label: 'Leave', sort: x => x.type, render: x => esc(x.type) }, { label: 'Dates', sort: x => x.from, render: x => `${span(x)}<div class="subtle">${days(x.days)}</div>` }, { label: 'Reason', sort: x => x.reason, render: x => esc(x.reason) }, { label: 'Applied', sort: x => x.applied, render: x => fmtDate(x.applied, 'short') }, { label: 'Status', sort: x => x.status, render: leaveState }, { label: '', sort: x => +A.yours(x), render: buttons }], onRow: x => openPerson(x.campus, x.who.id) });
        wireButtons(b, shown);
      };
      tabs($('#sl-tabs', el), [{ id: 'all', label: 'All', count: all.length }, { id: 'yours', label: 'Waiting for you', count: mine.length }, { id: 'Pending', label: 'All waiting', count: n('Pending') }, { id: 'Approved', label: 'Approved', count: n('Approved') }, { id: 'Rejected', label: 'Rejected', count: n('Rejected') }], lvTab, k => { lvTab = k; draw(); }); draw();
    });
    if ($('#sl-x', el)) $('#sl-x', el).onclick = () => csv('staff-leave', ['School', 'Campus', 'Name', 'Role', 'Leave', 'From', 'To', 'Days', 'Reason', 'Applied', 'Status', 'Decided by', 'Note'], shown.map(x => [SIS.schoolOf(x.campus).name, cname(x.campus), x.who.name, x.who.designation, x.type, x.from, x.to, x.days, x.reason, x.applied, x.status, A.decidedBy(x), x.note || '']));
  } });

  // On the Attendance Management page: who is in and who is away, by campus
  function staffCard(all) {
    const cs = H.campuses(), t = A.dayOf(all), away = all.filter(x => ['On Leave', 'Absent'].includes(x.status)).sort((a, b) => A.GROUPS.indexOf(a.group) - A.GROUPS.indexOf(b.group));
    return `<div class="grid g-2-1 mb"><div class="card pad0"><div class="card-head" style="padding:16px 20px 8px"><h3>Staff, Principals and Campus Admins</h3><span class="subtle">${N(t.in)} of ${N(t.total)} in school today</span></div><div class="table-wrap" style="border:0"><table class="tbl"><thead><tr><th>Campus</th><th>Principal</th><th class="num">In school</th><th class="num">Late</th><th class="num">On leave</th><th class="num">Absent</th></tr></thead><tbody>${cs.map(c => { const l = all.filter(x => x.campus === c.id), d = A.dayOf(l), p = l.filter(x => x.group === 'Principal'); return `<tr class="clickable" data-go="ga-staff-att:${c.id}" tabindex="0"><td><b>${esc(c.name)}</b></td><td>${p.map(x => `${esc(x.name)} ${status(x.status)}`).join('<br>') || '—'}</td><td class="num">${d.in} / ${d.total}</td><td class="num">${d.late}</td><td class="num">${d.leave}</td><td class="num">${d.absent}</td></tr>`; }).join('')}</tbody></table></div></div>
      <div class="card"><div class="card-head"><h3>Staff away today</h3><span class="count-pill">${away.length}</span></div><div class="list" style="max-height:330px;overflow:auto">${away.map(x => `<div class="li clickable" data-sp="${esc(x.campus + '|' + x.id)}" tabindex="0">${UI.avatar(x.name, 'sm')}<div class="grow"><div class="li-title">${esc(x.name)}</div><div class="li-sub">${esc(x.group === 'Teaching' ? 'Teacher' : x.designation)} · ${esc(cname(x.campus))}</div><div class="li-sub">${esc(A.whyAway(x))}</div></div>${status(x.status)}</div>`).join('') || '<p class="muted">Nobody is away.</p>'}</div></div></div>`;
  }

  const tile = (attr, ic, tint, title, sub) => `<button class="gm-tile" ${attr}><span class="li-ic tint-${tint}">${icon(ic, 'sm')}</span><span><b>${title}</b><small>${sub}</small></span></button>`;
  (SISUI.moduleActions = SISUI.moduleActions || {}).attendance = {
    head: `<button class="btn primary" data-go="ga-att-policy">${icon('settings', 'sm')} Set policies</button>`,
    body() {
      const miss = A.missing(), left = miss.filter(x => !x.asked), sum = l => l.reduce((n, x) => n + x.classes.length, 0), away = H.campuses().reduce((n, c) => n + Principal.daySummary(Principal.attendanceDay(c.id, SIS.TODAY)).absent, 0), often = A.followUp('often').length, leave = SIS.leaveList().filter(l => l.status === 'Pending').length;
      const all = A.people(), t = A.dayOf(all), asks = A.leaves(all).filter(l => l.status === 'Pending'), mine = asks.filter(A.yours).length;
      return staffCard(all) + `<div class="card mb"><div class="card-head"><h3>Actions</h3></div><div class="gm-grid three">${tile('id="ac-r"', 'bell', 'bad', 'Ask for missing registers', left.length ? count(sum(left), 'register') + ' not submitted' : miss.length ? 'Asked today' : 'All submitted')
        + tile('id="ac-m"', 'message', 'teal', 'Message parents', count(away, 'student') + ' absent today') + tile('id="ac-f"', 'users', 'amber', 'Follow up students', count(often, 'student') + ' often absent')
        + tile('data-go="leave"', 'clipboard', 'indigo', 'Approve student leave', leave ? count(leave, 'request') + ' waiting' : 'No request waiting') + tile('data-go="ga-calendar"', 'calendar', 'violet', 'Add a holiday', 'In the group calendar') + tile('data-go="sis-reports:attendance"', 'chart', 'blue', 'Attendance report', 'Compare schools and campuses')
        + tile('data-go="ga-staff-leave:yours"', 'user', 'pink', 'Approve Principal and Campus Admin leave', mine ? count(mine, 'request') + ' waiting for you' : 'No request waiting') + tile('data-go="ga-staff-leave:Pending"', 'briefcase', 'teal', 'Staff leave requests', count(asks.length - mine, 'request') + ' with the campuses') + tile('data-go="ga-staff-att:away"', 'x-circle', 'bad', 'Staff away today', `${N(t.leave)} on leave, ${N(t.absent)} absent`)}</div></div>`;
    },
    wire(el) { $('#ac-r', el).onclick = remind; $('#ac-m', el).onclick = message; $('#ac-f', el).onclick = () => follow();
      $$('[data-sp]', el).forEach(r => { r.onclick = () => openPerson(...r.dataset.sp.split('|')); }); $$('[data-sp], tr[data-go]', el).forEach(r => { r.onkeydown = e => { if (e.key === 'Enter') r.click(); }; }); }
  };
})();
