/* =========================================================================
   Group Admin: draws every working tab of the School ERP for all campuses.
   What each tab lists is in js/group/screens.js.
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, stat, pageHead, empty, dataTable, opts, status, fmtDate, tabs } = UI, { csv, where, N } = SISUI, G = GroupScreens, M = GroupModules, H = GroupAdmin;
  const TINT = ['indigo', 'teal', 'amber', 'pink'], at = {}; let campus = '';
  const show = (v, f) => v == null || v === '' ? '—' : f === '$' ? UI.inr(v) : f === '%' ? v + '%' : f === '@' ? fmtDate(v) : f === '*' ? status(String(v)) : f === '#' || typeof v === 'number' && f !== '' ? N(v) : esc(String(v));
  const big = (v, f) => v == null ? '—' : f === '$' ? GroupFin.money(v) : f === '%' ? v + '%' : N(v);

  /* ------------------------------ One member of staff, for any campus ------------------------------ */
  let from = 'staff-360'; // the tab the details page was opened from
  const stars = n => n ? `<span aria-label="${n} out of 5">${'★'.repeat(n)}<span class="subtle">${'☆'.repeat(5 - n)}</span></span>` : 'Pending';
  const card = (title, body, side) => `<div class="card"><div class="card-head"><h3>${title}</h3>${side || ''}</div>${body}</div>`, none = text => `<p class="muted">${text}</p>`;
  const kv = l => `<dl class="kv">${l.filter(x => x && x[1] != null && x[1] !== '').map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const grid = (heads, rows) => `<div class="table-wrap"><table class="tbl"><thead><tr>${heads.map(h => `<th${h.slice(-1) === '#' ? ' class="num"' : ''}>${h.replace('#', '')}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td${heads[i].slice(-1) === '#' ? ' class="num"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  function weekTable(x) {
    return `<div style="overflow-x:auto"><table class="tt"><thead><tr><th></th>${DB.periods.filter(p => typeof p.no === 'number').map(p => `<th>P${p.no}<small>${p.time}</small></th>`).join('')}</tr></thead><tbody>${x.week.map(w => `<tr><td class="tt-day">${w.day}</td>${w.cells.map(c => {
      if (!c) return '<td></td>'; if (!c.cls) return '<td><div class="tt-cell subtle" style="cursor:default;border:1px dashed var(--border-strong)">Free</div></td>'; const s = DB.subjects[c.subject], col = s ? s.color : '#64748B';
      return `<td><div class="tt-cell" style="cursor:default;background:${UI.alpha(col, .1)};border-color:${UI.alpha(col, .25)}"><b style="color:${col}">${esc(c.cls)}</b><span>${esc(s ? s.short : c.subject)}</span></div></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  function details(id, el) {
    const x = G.record(id), back = M.screen(from) ? from : 'staff-360';
    if (!x) { el.innerHTML = empty('users', 'This staff record was not found', 'It may have been removed.') + '<div class="row" style="justify-content:center"><button class="btn primary" data-go="staff-360">See all staff</button></div>'; return; }
    const { s } = x, cid = x.campus, inr = UI.inr, yrs = n => n == null ? '' : n + (n === 1 ? ' year' : ' years'), mates = Principal.staffOf(cid), S = x.salary, A = x.appraisal, over = x.periods > x.max;
    const lines = l => `<div class="list">${l.join('')}</div>`, li = (a, b, side) => `<div class="li" style="padding:7px 0"><div class="grow"><div class="li-title">${a}</div>${b ? `<div class="li-sub">${b}</div>` : ''}</div>${side || ''}</div>`;
    const parts = [
      ['wide', 'Weekly timetable', x.teaching && weekTable(x), `<span class="subtle">${x.periods} periods a week</span>`],
      ['', 'Personal and job details', kv([['Employee number', esc(s.id)], ['School', esc(SIS.schoolOf(cid).name)], ['Campus', esc(SIS.campus(cid).name)], ['Role', esc(s.designation)], ['Department', esc(s.dept)], ['Staff type', esc(s.type)], ['Qualification', esc(x.qual)], ['Experience', yrs(x.exp)], ['Joined', s.joined && fmtDate(s.joined)], ['Years here', yrs(x.years)], ['Phone', esc(x.phone || '')], ['Email', esc(x.email || '')], x.exit && ['Leaving', `Resigned ${fmtDate(x.exit.resigned)} · last day ${fmtDate(x.exit.lastDay)}<br>${esc(x.exit.reason)}`]])],
      ['', 'Teaching', x.teaching && kv([['Subjects', esc(x.subjects.join(', '))], ['Classes', esc(x.classes.join(', ')) || '—'], ['Class teacher of', esc(x.classTeacher.join(', ')) || '—'], ['Students taught', N(x.pupils)]]) + `<div class="mt">${UI.bar(Math.min(100, x.periods / x.max * 100), over ? 'var(--warn)' : null)}</div><div class="subtle" style="margin-top:4px">${x.periods} periods a week. The maximum is ${x.max}.${over ? ' <b class="down">Over the maximum</b>' : ''}</div>`],
      ['', 'Lessons today', x.teaching && (x.today.length ? lines(x.today.map(l => li(`P${l.p + 1} · ${esc(l.cls)}`, esc(l.subject)))) : none('No lessons today.'))],
      ['wide', 'Classes taught', x.teaching && (x.load.length ? grid(['Class', 'Subject', 'Periods a week#', 'Students#', 'Class average, all subjects#'], x.load.map(l => [l.id ? `<a data-go="grades:${esc(l.id)}">${esc(l.cls)}</a>` : esc(l.cls), esc(l.subject), l.periods, N(l.students), l.average == null ? '—' : l.average + '%'])) : none('No classes.'))],
      ['', 'Leave', `<div class="grid g3 mb" style="gap:8px">${Object.entries(x.balance).map(([k, v]) => `<div class="mini-kpi"><small>${esc(k)}</small><b>${v}</b></div>`).join('')}</div>` + (x.leave.length ? lines(x.leave.map(l => li(esc(l.type), `${fmtDate(l.from, 'short')}${l.to === l.from ? '' : ' to ' + fmtDate(l.to, 'short')} · ${esc(l.reason)}`, status(l.status)))) : none('No leave requests.')), '<span class="subtle">Days left</span>'],
      ['', 'December salary', kv(S.earnings.map(e => [esc(e[0]), inr(e[1])]).concat([['<b>Gross</b>', `<b>${inr(S.gross)}</b>`]], S.deductions.map(e => [esc(e[0]), inr(e[1])]), [['<b>Deductions</b>', `<b>${inr(S.ded)}</b>`], ['<b>Take-home</b>', `<b>${inr(S.net)}</b>`], ['Yearly cost to school', inr(S.yearly)]]))],
      ['', 'Appraisal 2026-27', kv([['Own rating', stars(A.self)], ['Head of department', stars(A.hod)], ['Principal', stars(A.principal)], ['Increment', A.increment != null ? A.increment + '%' : 'Not decided']])],
      ['', 'Training', x.teaching && `<div class="row between mb"><span>${x.hours} of 50 hours</span><b>${Math.round(x.hours / 50 * 100)}%</b></div>${UI.bar(Math.min(100, x.hours / 50 * 100))}<div class="mt">${x.training.length ? lines(x.training.map(k => li(esc(k.title), `${fmtDate(k.date)} · ${esc(k.by)}`, `<b>${k.hours} h</b>`))) : none('No training yet.')}</div>`],
      ['', 'Cover this week', x.teaching && (x.covers.length ? lines(x.covers.map(c => li(`${fmtDate(c.date, 'short')} · P${c.p + 1} · ${esc(c.cls)}`, `${esc(c.subject)} for ${esc(c.away)}`))) : none('No cover lessons this week.'))],
      ['', 'Items issued', x.assets.length ? lines(x.assets.map(k => li(esc(k.name), `${esc(k.tag)} · since ${fmtDate(k.since)}`))) : none('Nothing issued.')],
      ['wide', 'Assignments, quizzes and courses', (x.assignments.length || x.quizzes.length || x.courses.length) && grid(['Type', 'Title', 'Class', 'Date', 'Status'], x.assignments.map(a => ['Assignment', esc(a.title), esc(a.classId), 'Due ' + fmtDate(a.due), status(a.status)]).concat(x.quizzes.map(q => ['Quiz', esc(q.title), esc(q.classId), fmtDate(q.date), status(q.status)]), x.courses.map(c => ['Course', esc(c.title), esc(c.classes.join(', ')), '—', c.progress + '% covered'])))]
    ].filter(p => p[2]);
    const wide = parts.filter(p => p[0]), rest = parts.filter(p => !p[0]), tile = (i, l, v, b) => stat({ icon: i[0], tint: i[1], label: l, value: v, sub: b });
    el.innerHTML = pageHead(x.teaching ? 'Teacher details' : 'Staff details', '', `<button class="btn" id="sd-b">${icon('chevron-left', 'sm')} Back</button><button class="btn" id="sd-p">${icon('print', 'sm')} Print</button>`)
      + `<div class="row wrap mb"><select class="select" id="sd-s" style="max-width:420px" aria-label="Choose another member of staff">${opts(mates.map(m => [m.id, m.name + ' · ' + m.designation]), id)}</select></div>
      <div class="card mb"><div class="row wrap" style="gap:16px">${UI.avatar(s.short || s.name, 'xl')}<div class="grow"><h2>${esc(s.name)}</h2><div class="subtle">${esc(s.designation)} · ${esc(SIS.schoolOf(cid).name)} · ${esc(SIS.campus(cid).name)}</div><div class="row" style="margin-top:8px;gap:6px">${status(x.status)}${x.exit ? '<span class="badge warn">Leaving</span>' : ''}</div></div>${kv([['Phone', esc(x.phone || '')], ['Email', esc(x.email || '')], ['In today', x.in || '—']])}</div></div>
      <div class="kpi-row mb">${tile(['award', 'indigo'], 'Experience', x.exp == null ? yrs(x.years) || '—' : yrs(x.exp), x.exp == null ? 'At this school' : '')}${x.teaching ? tile(['calendar', 'teal'], 'Periods a week', x.periods, 'Maximum ' + x.max) + tile(['users', 'amber'], 'Students taught', N(x.pupils), x.classes.length + (x.classes.length === 1 ? ' class' : ' classes')) : ''}${tile(['wallet', 'pink'], 'Take-home', inr(S.net), 'December')}</div>
      <div class="grid g3 mb" style="align-items:start">${rest.map(p => card(p[1], p[2], p[3])).join('')}</div>${wide.map(p => `<div class="mb">${card(p[1], p[2], p[3])}</div>`).join('')}
      ${x.sample ? `<p class="subtle">${x.teaching ? 'Contact details, pay, leave, appraisal and training' : 'Contact details, pay, leave and appraisal'} for this campus are sample figures.</p>` : ''}`;
    $('#sd-b', el).onclick = () => Nav.go(back); $('#sd-s', el).onchange = e => Nav.go('staff-360', e.target.value);
    $('#sd-p', el).onclick = () => UI.printDoc(s.name, `<h1>${esc(s.name)}</h1><div class="meta"><span>${esc(s.designation)}</span><span>${esc(SIS.schoolOf(cid).name)} · ${esc(SIS.campus(cid).name)}</span></div>` + parts.filter(p => p[1] !== 'Weekly timetable').map(p => `<h2>${p[1]}</h2>${p[2]}`).join('')
      + (x.week ? `<h2>Weekly timetable</h2>${grid(['Day', 1, 2, 3, 4, 5, 6, 7, 8].map(String), x.week.map(w => [w.day].concat(w.cells.map(c => c && c.cls ? `${esc(c.cls)} ${esc((DB.subjects[c.subject] || { short: c.subject }).short)}` : '—'))))}` : ''));
  }

  /* ------------------------------ Messages to alumni ------------------------------ */
  function messageAlumni(cid) {
    const cs = H.campuses(), { field, input, select, area, act } = SISUI, years = [...new Set(G.rows(G.LIST.alumni[0]).map(r => r[1]))].sort((a, b) => b - a);
    const read = m => Object.assign(UI.formData(m), { campuses: UI.$$('[name=campuses]:checked', m).map(x => x.value) });
    UI.modal({ title: 'Message alumni', icon: 'send', size: 'wide', okText: 'Send', body: `<div class="form-grid">${field('Type', select('kind', [['Circular', 'Circular: a full message'], ['Notification', 'Notification: a short alert']]))}${field('Send to', select('group', [['all', 'All alumni'], ['mentors', 'Mentors only']]))}${field('Class of, from', select('from', [['', 'Any year']].concat(years.map(y => [y, y]))))}${field('Class of, to', select('to', [['', 'Any year']].concat(years.map(y => [y, y]))))}
      ${field('Campuses', `<div class="row wrap">${cs.map(c => `<label class="chip"><input type="checkbox" name="campuses" value="${c.id}" ${!cid || cid === c.id ? 'checked' : ''}> ${esc(SIS.campusLabel(c.id))}</label>`).join('')}</div>`, true)}${field('Title', input('title', '', 'maxlength="100"'), true)}${field('Message', area('body') + '<small class="subtle" id="am-len"></small>', true)}</div><div class="callout info"><span id="am-n" aria-live="polite"></span></div><p class="subtle mt">Simulated: no email is sent in this demo.</p>`,
      onOpen: m => { const f = () => { const d = read(m), t = G.alumniFor(d), max = G.ALUMNI_KINDS[d.kind], n = d.body.trim().length; $('#am-n', m).textContent = `This will go to ${N(t.reach.length)} alumni by email.${t.noEmail ? ` ${N(t.noEmail)} without an email address will not get it.` : ''}`; $('#am-len', m).textContent = `${N(n)} of ${N(max)} characters`; $('#am-len', m).classList.toggle('down', n > max); }; m.addEventListener('input', f); m.addEventListener('change', f); f(); },
      onOk: m => act(() => G.sendAlumni(read(m)), x => `${x.kind} sent to ${N(x.count)} alumni`, () => Nav.route()) });
  }
  SISUI.messageAlumni = messageAlumni;
  const batches = m => m.from && m.to ? (m.from === m.to ? 'Class of ' + m.from : `Classes of ${m.from} to ${m.to}`) : m.from ? `Class of ${m.from} and later` : m.to ? `Class of ${m.to} and earlier` : 'All years';
  function sentToAlumni(ids) {
    const l = G.alumniMessages().filter(m => m.campuses.some(c => ids.includes(c)));
    return l.length ? `<div class="mt">${card('Sent to alumni', grid(['Message', 'Type', 'Campuses', 'Sent to', 'Alumni#', 'Date'], l.map(m => [`<b>${esc(m.title)}</b><div class="subtle" style="white-space:pre-line">${esc(m.body)}</div>`, m.kind, m.campuses.map(c => esc(SIS.campusLabel(c))).join('<br>'), `${m.group === 'mentors' ? 'Mentors' : 'All alumni'}<div class="subtle">${batches(m)}</div>`, N(m.count), fmtDate(m.at)])))}</div>` : '';
  }

  /* ------------------------------ Edit a class timetable ------------------------------ */
  function editTimetable(cs, cid, cls, done) {
    const P = Principal, subject = id => (DB.subjects[id] || { name: id }).name, { field, select, act } = SISUI; let changed = false;
    const week = m => {
      const l = P.classes(cid), count = {}; if (!l.includes(cls)) cls = l[0];
      $('#te-k', m).innerHTML = opts(l.map(k => [k, 'Class ' + k]), cls);
      if (!cls) { $('#te-b', m).innerHTML = empty('calendar', 'No classes here', 'Add a section to this campus first.'); return; }
      const rows = DB.days.map(d => { let i = -1; return `<tr><td class="tt-day">${d}</td>${DB.periods.map(p => {
        if (typeof p.no !== 'number') return `<td><div class="tt-break">${p.no}</div></td>`; const x = P.cell(cid, cls, d, ++i); if (!x) return '<td></td>';
        const s = DB.subjects[x.subject], col = s ? s.color : '#64748B', who = P.teacherName(cid, x.teacher); count[x.subject] = (count[x.subject] || 0) + 1;
        return `<td><div class="tt-cell" role="button" tabindex="0" data-d="${d}" data-p="${i}" aria-label="Edit ${d} period ${i + 1}: ${esc(subject(x.subject))}" style="background:${UI.alpha(col, .1)};border-color:${UI.alpha(col, .25)}"><b style="color:${col}">${esc(s ? s.short : x.subject)}</b><span>${esc(who || (s ? 'No teacher' : 'Activity'))}</span></div></td>`; }).join('')}</tr>`; }).join('');
      $('#te-b', m).innerHTML = `<div style="overflow-x:auto"><table class="tt"><thead><tr><th></th>${DB.periods.map(p => `<th>${typeof p.no === 'number' ? 'P' + p.no : p.no}<small>${p.time}</small></th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
        <div class="row wrap mt" style="gap:6px"><span class="subtle">Periods a week, against the plan:</span>${Object.entries(DB.weekly(cls.slice(0, cls.lastIndexOf('-')))).map(([s, n]) => `<span class="badge ${(count[s] || 0) === n ? '' : 'warn'}">${esc(subject(s))} ${count[s] || 0} of ${n}</span>`).join('')}</div>`;
      UI.$$('.tt-cell', m).forEach(c => { c.onclick = () => period(m, c.dataset.d, +c.dataset.p); c.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.click(); } }; });
    };
    const period = (m, day, p) => {
      const now = P.cell(cid, cls, day, p);
      UI.modal({ title: `Class ${esc(cls)} · ${day} period ${p + 1}`, icon: 'calendar', okText: 'Save', body: field('Subject or activity', select('subject', P.lessonChoices(cls).map(s => [s, subject(s)]), now.subject)) + '<div id="te-t"></div>',
        onOpen: x => {
          const s = $('[name=subject]', x), fill = () => {
            if (!DB.subjects[s.value]) { $('#te-t', x).innerHTML = none('Activities do not need a teacher.'); return; }
            const l = P.lessonTeachers(cid, cls, day, p, s.value), free = l.filter(t => !t.busy && (!t.full || t.id === now.teacher)), own = {};
            DB.days.forEach(d => { for (let i = 0; i < 8; i++) { const c = P.cell(cid, cls, d, i); if (c && c.subject === s.value && c.teacher) own[c.teacher] = (own[c.teacher] || 0) + 1; } });
            // The present teacher first, then whoever already takes this subject in the class
            const best = free.find(t => t.id === now.teacher) || free.slice().sort((a, b) => (own[b.id] || 0) - (own[a.id] || 0) || a.periods - b.periods)[0];
            $('#te-t', x).innerHTML = field('Teacher', `<select class="select" name="teacher">${best ? '' : '<option value="">No teacher is free</option>'}${l.map(t => `<option value="${esc(t.id)}" ${best && t.id === best.id ? 'selected' : ''} ${free.includes(t) ? '' : 'disabled'}>${esc(t.name)} · ${t.busy ? 'teaching ' + esc(t.busy) : t.periods + ' other periods a week'}</option>`).join('')}</select>`);
          };
          s.onchange = fill; fill();
        },
        onOk: x => { const f = UI.formData(x); return act(() => P.saveLesson({ campus: cid, cls, day, p, subject: f.subject, teacher: f.teacher || null }), r => 'Timetable updated' + (r.reopened ? '. The teacher was covering another class then, so that period needs cover again.' : ''), () => { changed = true; week(m); }); } });
    };
    UI.modal({ title: 'Edit timetable', icon: 'calendar', size: 'xl', foot: '<button class="btn primary" data-close>Done</button>',
      body: `<div class="row wrap mb"><select class="select" id="te-c" aria-label="Campus" style="width:auto">${opts(SISUI.campusOpts(cs), cid)}</select><select class="select" id="te-k" aria-label="Class" style="width:auto"></select><span class="subtle">Choose a period to change it. Each change is saved at once.</span></div><div id="te-b"></div>`,
      onOpen: m => { $('#te-c', m).onchange = e => { cid = e.target.value; week(m); }; $('#te-k', m).onchange = e => { cls = e.target.value; week(m); }; week(m); },
      onClose: () => { if (changed) done(); } });
  }

  /* ------------------------------ Cover for an absent teacher ------------------------------ */
  function coverPicker(r) {
    const g = r.gap, free = Principal.freeTeachers(r.campus, SIS.TODAY, g).filter(t => t.id !== g.sub);
    if (!free.length && !g.sub) return '<span class="badge bad">No teacher is free</span>';
    return `<select class="select sm" data-cover="${esc(r.campus + '~' + g.key)}" aria-label="Cover for ${esc(g.sec)} period ${g.p + 1}" style="min-width:210px"><option value="">Choose a teacher</option>${g.sub ? `<option value="${esc(g.sub)}" selected>${esc(r[4])}</option>` : ''}${free.map(t => `<option value="${esc(t.id)}">${esc(t.name)}${t.same ? ' · same subject' : ''}</option>`).join('')}</select>`;
  }

  function draw(page, el) {
    const views = G.LIST[page], s = M.screen(page), cs = H.campuses(), editable = page === 'timetable' ? cs.filter(c => Principal.canEditTimetable(c.id)) : [], covering = page === 'substitutions' && cs.some(c => Principal.canCover(c.id)), name = id => cs.find(c => c.id === id).name;
    if (!cs.length) { el.innerHTML = pageHead(esc(s.label)) + empty('school', 'No active campus here', 'Choose another school or campus at the top.'); return; }
    if (!cs.some(c => c.id === campus)) campus = '';
    if (!views[at[page]]) at[page] = 0;
    el.innerHTML = pageHead(esc(s.label), `${esc(where())} · ${cs.length} ${cs.length === 1 ? 'campus' : 'campuses'}`, `${M.mainInView() && page !== 'staff-360' ? `<button class="btn" id="gs-kp">${icon('external', 'sm')} Open Knowledge Park desk</button>` : ''}<button class="btn" id="gs-x">${icon('download', 'sm')} Export</button>${page === 'alumni' ? `<button class="btn primary" id="gs-msg">${icon('send', 'sm')} Message alumni</button>` : ''}${editable.length ? `<button class="btn primary" id="gs-edit">${icon('edit', 'sm')} Edit timetable</button>` : ''}${covering ? `<button class="btn primary" id="gs-fill">${icon('sparkles', 'sm')} Assign free teachers</button>` : ''}`)
      + (views.length > 1 ? '<div id="gs-tabs"></div>' : '') + (cs.length > 1 ? `<div class="row wrap mb"><select class="select sm" id="gs-c" style="width:auto" aria-label="Campus">${opts(SISUI.campusOpts(cs, 'All campuses'), campus)}</select></div>` : '')
      + '<div class="kpi-row mb" id="gs-k"></div><div id="gs-t"></div><p class="subtle mt" id="gs-n"></p><div id="gs-sent"></div>';
    let view, rows, list;
    // The table keeps its search and page after a change
    const edit = (cid, cls) => editTimetable(editable, cid, cls, refresh);
    const refresh = () => { rows = G.rows(view, campus ? [campus] : null); figures(); list.redraw(); };
    const figures = () => {
      const cards = [[view.noun || view.label, l => l.length]].concat(view.cards || []).slice(0, 4);
      $('#gs-k', el).innerHTML = cards.map((c, i) => stat({ icon: M.of(page).icon, tint: TINT[i], label: esc(c[0]), value: big(c[1](rows), c[2]) })).join('');
      if (covering) $('#gs-fill', el).disabled = !rows.some(r => !r.gap.sub);
    };
    const body = () => {
      view = views[at[page]]; rows = G.rows(view, campus ? [campus] : null); figures();
      $('#gs-n', el).textContent = [editable.length ? 'Choose a row to edit that class.' : '', view.note, view.sample && cs.some(c => c.id !== SIS.MAIN) ? 'Knowledge Park’s records are live. The other campuses’ records here include sample figures.' : ''].filter(Boolean).join(' ');
      if (page === 'alumni') $('#gs-sent', el).innerHTML = sentToAlumni(campus ? [campus] : cs.map(c => c.id));
      const host = document.createElement('div'); $('#gs-t', el).replaceChildren(host);
      if (!rows.length) { host.innerHTML = empty('inbox', 'Nothing here', 'Choose another campus.'); return; }
      const st = view.cols.findIndex(c => c.fmt === '*'), kinds = st < 0 ? [] : [...new Set(rows.map(r => r[st]).filter(Boolean))].map(String);
      const cols = view.cols.map((c, i) => ({ label: esc(c.label), cls: '#%$'.includes(c.fmt) && c.fmt ? 'num' : '', sort: r => r[i] == null ? '' : r[i], render: r => i ? show(r[i], c.fmt) : c.fmt ? show(r[i], c.fmt) : `<b>${esc(String(r[i]))}</b>` }));
      if (covering) {
        const c = cols[4], plain = c.render; c.render = r => Principal.canCover(r.campus) ? coverPicker(r) : plain(r);
        host.addEventListener('change', e => { const k = e.target.dataset.cover; if (!k) return; const [cid, key] = k.split('~'); SISUI.act(() => Principal.assignCover(cid, SIS.TODAY, key, e.target.value), e.target.value ? 'Cover assigned' : 'Cover removed'); refresh(); });
      }
      cols.splice(view.noun === 'Campuses' ? 0 : 1, 0, { label: 'Campus', sort: r => name(r.campus), render: r => `${esc(name(r.campus))}<div class="subtle">${esc(SIS.schoolOf(r.campus).name)}</div>` });
      list = dataTable(host, { rows: () => rows, pageSize: 15, placeholder: 'Search…', text: r => r.join(' ') + ' ' + name(r.campus), filters: kinds.length > 1 ? [{ label: 'Any ' + view.cols[st].label.toLowerCase(), options: kinds, fn: (r, v) => String(r[st]) === v }] : [], cols, onRow: view.go ? r => Nav.go('student', r.student) : rows[0].staff ? r => { from = page; Nav.go('staff-360', r.staff); } : editable.length ? r => { if (editable.some(c => c.id === r.campus)) edit(r.campus, r[0]); } : null });
    };
    if (views.length > 1) tabs($('#gs-tabs', el), views.map((v, i) => ({ id: String(i), label: esc(v.label) })), String(at[page]), i => { at[page] = +i; body(); });
    if ($('#gs-c', el)) $('#gs-c', el).onchange = e => { campus = e.target.value; body(); };
    if (covering) $('#gs-fill', el).onclick = () => SISUI.act(() => SIS.tx(() => {
      const P = Principal, ids = [...new Set(rows.filter(r => !r.gap.sub && P.canCover(r.campus) && P.freeTeachers(r.campus, SIS.TODAY, r.gap).length).map(r => r.campus))];
      if (!ids.length) throw new SIS.SisError('No teacher is free for the open periods.');
      return ids.reduce((n, c) => n + P.fillCover(c, SIS.TODAY).done, 0);
    }), n => { const left = G.rows(view, campus ? [campus] : null).filter(r => !r.gap.sub).length; return `${n} ${n === 1 ? 'period' : 'periods'} covered${left ? `. No teacher is free for ${left}.` : ''}`; }, refresh);
    if ($('#gs-edit', el)) $('#gs-edit', el).onclick = () => edit(editable.some(c => c.id === campus) ? campus : editable[0].id);
    if ($('#gs-msg', el)) $('#gs-msg', el).onclick = () => messageAlumni(campus);
    if ($('#gs-kp', el)) $('#gs-kp', el).onclick = () => { SIS.setView({ school: 'S1', campus: SIS.MAIN }); App.refreshChrome(); Nav.route(); };
    $('#gs-x', el).onclick = () => csv(`${page}-${view.label}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'), ['School', 'Campus'].concat(view.cols.map(c => c.label)), rows.map(r => [SIS.schoolOf(r.campus).name, name(r.campus)].concat(r.map(v => v))));
    body();
  }
  // Draws the all-campus view unless the Knowledge Park desk should open. True when drawn.
  SISUI.groupScreen = (page, el, param) => { if (!G.LIST[page] || G.showsDesk(param, page)) return false; if (page === 'staff-360' && param) details(param, el); else draw(page, el); return true; };
})();
