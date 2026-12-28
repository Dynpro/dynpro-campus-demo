/* =========================================================================
   SIS screen: admissions. List, board and seats views, the application
   dialog, and every step from first application to enrolment.
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, fmtDate, stat, modal, toast, opts, formData, pageHead, empty, dataTable } = UI;
  const { act, badge, person, field, input, select, area, reasonBox, kv, table, csv, campusName, campusOpts, confirmParent, label, N } = SISUI;
  const REL = ['Father', 'Mother', 'Guardian', 'Grandparent', 'Step-parent'];
  const STAGES = ['Match review', 'Submitted', 'Documents verified', 'Waitlisted', 'Approved', 'Enrolled', 'Rejected', 'Withdrawn'];
  const days = n => n === 0 ? 'Today' : n === 1 ? '1 day' : n + ' days';
  const btn = (a, text, cls) => `<button class="btn ${cls || ''}" data-a="${a}">${text}</button>`;
  const seatTone = n => n === 0 ? 'bad' : n <= 3 ? 'amber' : 'good';

  Nav.register('admissions', { title: 'Admissions', render(el, param) {
    const cs = SIS.viewCampuses('admissions', 'V'), ids = cs.map(c => c.id), multi = cs.length > 1, mine = SIS.scopeCampuses('admissions', 'M').filter(c => c.status === 'Active');
    const approver = cs.some(c => SIS.can('admissions', 'A', c.id)), overseer = SIS.scopeType() !== 'campus';
    const f = { tab: 'list', stage: 'open', q: '', campus: '', grade: '', late: false, mine: false }, picked = new Set();
    // Dashboard links open the page already filtered, for example admissions:stage=Approved
    const link = /^(stage|late|mine)=(.+)$/.exec(param || ''); if (link) f[link[1]] = link[1] === 'stage' ? link[2] : true;

    const apps = () => SIS.all('apps', a => ids.includes(a.campus));
    const base = () => apps().filter(a => (!f.campus || a.campus === f.campus) && (!f.grade || a.grade === f.grade) && (!f.late || SIS.appInfo(a).late) && (!f.mine || SIS.appTurn(a)) && (!f.q || (a.name + a.id + a.gname + a.phone).toLowerCase().includes(f.q.toLowerCase())));
    const inStage = (a, s) => !s || (s === 'open' ? SIS.APP_OPEN.includes(a.stage) : a.stage === s);
    const sorted = l => l.map(a => ({ a, i: SIS.appInfo(a) })).sort((x, y) => y.i.open - x.i.open || (x.i.open ? y.i.days - x.i.days : x.a.at < y.a.at ? 1 : -1)).map(x => x.a);
    const canPick = a => approver ? a.stage === 'Documents verified' && SIS.can('admissions', 'A', a.campus) : overseer && SIS.canNudge(a);
    const freeSeats = list => list.reduce((n, c) => n + SIS.schoolOf(c.id).grades.reduce((k, g) => k + SIS.admSeats(c.id, g).free, 0), 0);

    /* ---- Page ---- */
    function draw() {
      const all = apps(), open = all.filter(a => SIS.APP_OPEN.includes(a.stage)), late = open.filter(a => SIS.appInfo(a).late).length, wait = open.filter(a => a.stage === 'Waitlisted').length, held = cs.reduce((n, c) => n + SIS.schoolOf(c.id).grades.reduce((k, g) => k + SIS.admSeats(c.id, g).held, 0), 0);
      el.innerHTML = pageHead('Admissions', 'From application to enrolment, with documents, seats and waiting lists.', `<button class="btn" id="ad-x">${icon('download', 'sm')} Export</button>${mine.length ? `<button class="btn primary" id="ad-n">${icon('plus', 'sm')} New application</button>` : ''}`)
        + `<div class="kpi-row mb">${stat({ icon: 'clipboard', tint: 'indigo', label: 'In progress', value: open.length, sub: open.filter(SIS.appTurn).length + ' waiting for you', link: 'admissions:mine=1' })}${stat({ icon: 'clock', tint: late ? 'bad' : 'good', label: 'Overdue', value: late, sub: 'Past the time allowed for a step', link: 'admissions:late=1' })}${stat({ icon: 'list', tint: 'violet', label: 'Waiting list', value: wait, sub: 'Grade is full', link: 'admissions:stage=Waitlisted' })}${stat({ icon: 'users', tint: 'teal', label: 'Seats free', value: N(freeSeats(cs)), sub: held + ' more held for approved students' })}</div>
        <div class="tabs">${[['list', 'Applications'], ['board', 'Board'], ['seats', multi ? 'Campuses and seats' : 'Seats']].map(t => `<button class="tab ${f.tab === t[0] ? 'active' : ''}" data-tab="${t[0]}">${t[1]}</button>`).join('')}</div>
        ${f.tab === 'seats' ? '' : `<div class="toolbar"><div class="search-in">${icon('search', 'sm')}<input class="input" id="ad-q" placeholder="Name, number, parent or phone" value="${esc(f.q)}"></div>${multi ? `<select class="select sm" id="ad-c" aria-label="Campus">${opts(campusOpts(cs, 'All campuses'), f.campus)}</select>` : ''}<select class="select sm" id="ad-g" aria-label="Grade">${opts([['', 'All grades']].concat(DB.grades.map(g => [g.id, g.label])), f.grade)}</select><button class="chip ${f.mine ? 'active' : ''}" data-tog="mine">Waiting for you</button><button class="chip ${f.late ? 'active' : ''}" data-tog="late">Overdue</button>${f.q || f.campus || f.grade || f.mine || f.late ? '<button class="link" id="ad-clear">Clear filters</button>' : ''}</div>`}<div id="ad-b"></div>`;
      $$('[data-tab]', el).forEach(b => b.onclick = () => { f.tab = b.dataset.tab; draw(); });
      $$('[data-tog]', el).forEach(b => b.onclick = () => { f[b.dataset.tog] = !f[b.dataset.tog]; draw(); });
      [['#ad-c', 'campus'], ['#ad-g', 'grade']].forEach(([q, k]) => { const s = $(q, el); if (s) s.onchange = () => { f[k] = s.value; draw(); }; });
      const q = $('#ad-q', el); if (q) q.oninput = () => { f.q = q.value; body(); };
      const cl = $('#ad-clear', el); if (cl) cl.onclick = () => { Object.assign(f, { q: '', campus: '', grade: '', late: false, mine: false }); draw(); };
      const n = $('#ad-n', el); if (n) n.onclick = () => form(); $('#ad-x', el).onclick = exportList;
      body();
    }
    const body = () => ({ list, board, seats })[f.tab]($('#ad-b', el));

    function list(host) {
      const b = base(), rows = sorted(b.filter(a => inStage(a, f.stage))), can = rows.filter(canPick); [...picked].forEach(id => { if (!can.some(a => a.id === id)) picked.delete(id); });
      const count = s => b.filter(a => inStage(a, s)).length;
      host.innerHTML = `<div class="chips mb">${[['open', 'In progress']].concat(STAGES.map(s => [s, s]), [['', 'All']]).map(([s, t]) => `<button class="chip ${s === f.stage ? 'active' : ''}" data-s="${s}">${t} (${count(s)})</button>`).join('')}</div><div class="row mb wrap" id="ad-bulk"></div><div id="ad-t"></div>`;
      $$('[data-s]', host).forEach(x => x.onclick = () => { f.stage = x.dataset.s; body(); });
      const cols = [{ label: 'Applicant', key: 'name', render: a => person(a, a.id) }].concat(multi ? [{ label: 'Campus', sort: a => SIS.campusLabel(a.campus), render: a => campusName(a.campus) }] : [], [
        { label: 'Grade', sort: a => DB.gradeById[a.grade].order, render: a => esc(label(a.grade)) },
        { label: 'Documents', sort: a => SIS.appDocsLeft(a).length, render: a => { const d = SIS.appDocs(a).filter(x => x.required), n = d.filter(x => x.status === 'Verified').length; return `<span class="${n === d.length ? 'subtle' : ''}">${n} of ${d.length}</span>`; } },
        { label: 'Stage', key: 'stage', render: a => badge(a.stage) + (a.nudge ? ' <span class="badge warn">Reminder</span>' : '') },
        { label: 'Waiting', sort: a => SIS.appInfo(a).open ? SIS.appInfo(a).days : -1, render: a => { const i = SIS.appInfo(a); return i.open ? `${i.late ? `<b class="down">${days(i.days)}</b>` : days(i.days)}<div class="subtle">${esc(i.owner)}</div>` : '<span class="subtle">Closed</span>'; } }]);
      if (can.length) cols.unshift({ label: '', sort: false, render: a => canPick(a) ? `<input type="checkbox" data-p="${a.id}" aria-label="Select ${esc(a.name)}" ${picked.has(a.id) ? 'checked' : ''}>` : '' });
      dataTable($('#ad-t', host), { rows, search: false, cols, onRow: a => open(a.id) });
      $('#ad-t', host).onchange = e => { const id = e.target.dataset.p; if (!id) return; e.target.checked ? picked.add(id) : picked.delete(id); bulk(); };
      function bulk() {
        const bar = $('#ad-bulk', host), verb = approver ? 'Approve' : 'Send reminder'; if (!can.length) { bar.remove(); return; }
        bar.innerHTML = picked.size ? `<b>${picked.size} selected</b><button class="btn sm primary" id="bk-go">${verb}</button><button class="btn sm ghost" id="bk-no">Clear</button>` : `<button class="btn sm" id="bk-all">Select ${can.length === 1 ? 'the 1' : 'all ' + can.length} ${approver ? 'ready to approve' : 'you can send a reminder for'}</button>`;
        if (picked.size) { $('#bk-no', bar).onclick = () => { picked.clear(); body(); }; $('#bk-go', bar).onclick = approver ? approveMany : remindMany; } else $('#bk-all', bar).onclick = () => { can.forEach(a => picked.add(a.id)); body(); };
      }
      bulk();
    }
    // Each application is decided separately, so one refusal does not stop the others
    function each(fn, done) {
      const bad = []; let ok = 0; [...picked].forEach(id => { try { fn(id); ok++; } catch (e) { if (!(e instanceof SIS.SisError)) throw e; bad.push([SIS.get('apps', id).name, e.message]); } }); picked.clear(); draw();
      if (ok) toast(`${ok} ${done}`); if (bad.length) modal({ title: `${bad.length} not changed`, icon: 'alert', tint: 'amber', foot: '<button class="btn primary" data-close>Close</button>', body: table(['Applicant', 'Reason'], bad.map(b => b.map(esc))) });
    }
    const approveMany = () => modal({ title: `Approve ${picked.size} ${picked.size === 1 ? 'application' : 'applications'}`, icon: 'check-circle', okText: 'Approve', body: '<p class="muted">Each approval holds one seat. Any application without a free seat, or behind a waiting list, is left unchanged and listed for you.</p>', onOk: () => { each(id => SIS.decideApplication(id, true), 'approved'); } });
    const remindMany = () => modal({ title: `Send ${picked.size} ${picked.size === 1 ? 'reminder' : 'reminders'}`, icon: 'bell', okText: 'Send', body: field('Message (optional)', area('text')) + '<p class="subtle">It appears on the application and in the to-do list of whoever has the next step.</p>', onOk: m => { const t = formData(m).text; each(id => SIS.nudgeApplication(id, t), 'reminded'); } });

    function board(host) {
      const b = base(); host.innerHTML = `<div class="adm-board">${STAGES.slice(0, 6).map(s => { const l = sorted(b.filter(a => a.stage === s)); return `<div class="adm-col"><div class="adm-col-h">${badge(s)}<b>${l.length}</b></div>${l.slice(0, 12).map(a => { const i = SIS.appInfo(a); return `<button class="card hover adm-card" data-id="${a.id}"><b>${esc(a.name)}</b><small>${esc(label(a.grade))}${multi ? ' · ' + esc(SIS.campusLabel(a.campus)) : ''}</small><small>${i.open ? `<span class="${i.late ? 'down' : ''}">${i.late ? 'Overdue · ' : ''}${days(i.days)}</span>` : fmtDate(a.since || a.at)}${a.nudge ? ' · Reminder' : ''}</small></button>`; }).join('') || '<p class="subtle">None</p>'}${l.length > 12 ? `<button class="link" data-more="${s}">Show all ${l.length}</button>` : ''}</div>`; }).join('')}</div>`;
      $$('[data-id]', host).forEach(x => x.onclick = () => open(x.dataset.id)); $$('[data-more]', host).forEach(x => x.onclick = () => { f.tab = 'list'; f.stage = x.dataset.more; draw(); });
    }

    function seats(host) {
      const all = apps(), of = (c, g, s) => all.filter(a => a.campus === c && (!g || a.grade === g) && inStage(a, s)).length;
      if (!multi) {
        const c = cs[0]; if (!c) { host.innerHTML = empty('layers', 'No campus selected', ''); return; }
        host.innerHTML = table(['Grade', 'Seats', 'On roll', 'Held', 'Free', 'In progress', 'Waiting list'], SIS.schoolOf(c.id).grades.map(g => { const s = SIS.admSeats(c.id, g); return s.sections ? [`<b>${esc(label(g))}</b>`, s.capacity, s.used, s.held, `<span class="adm-seat tint-${seatTone(s.free)}">${s.free}</span>`, of(c.id, g, 'open'), of(c.id, g, 'Waitlisted')] : [`<b>${esc(label(g))}</b>`, '<span class="subtle">No section open</span>', '—', '—', '—', of(c.id, g, 'open'), of(c.id, g, 'Waitlisted')]; })); return;
      }
      const grades = DB.grades.filter(g => cs.some(c => SIS.schoolOf(c.id).grades.includes(g.id)));
      host.innerHTML = `<div class="card pad0 mb"><div class="card-head" style="padding:16px 20px 8px"><h3>By campus</h3><span class="subtle">Select a campus to see its applications</span></div><div class="table-wrap" style="border:0"><table class="tbl"><thead><tr><th>Campus</th><th class="num">In progress</th><th class="num">Campus office</th><th class="num">Principal</th><th class="num">Overdue</th><th class="num">Waiting list</th><th class="num">Enrolled</th><th class="num">Seats free</th></tr></thead><tbody>${cs.map(c => { const late = all.filter(a => a.campus === c.id && SIS.appInfo(a).late).length; return `<tr class="clickable" data-c="${c.id}"><td><b>${esc(c.name)}</b><div class="subtle">${esc(SIS.school(c.school).name)}</div></td><td class="num">${of(c.id, '', 'open')}</td><td class="num">${of(c.id, '', 'Submitted') + of(c.id, '', 'Approved')}</td><td class="num">${of(c.id, '', 'Documents verified')}</td><td class="num">${late ? `<b class="down">${late}</b>` : 0}</td><td class="num">${of(c.id, '', 'Waitlisted')}</td><td class="num">${of(c.id, '', 'Enrolled')}</td><td class="num">${N(freeSeats([c]))}</td></tr>`; }).join('')}</tbody></table></div></div>
        <div class="card pad0"><div class="card-head" style="padding:16px 20px 8px"><h3>Free seats by grade</h3><span class="subtle">After seats held for approved applicants and accepted transfers. The small number is applications in progress.</span></div><div class="table-wrap" style="border:0"><table class="tbl sis-matrix"><thead><tr><th>Grade</th>${cs.map(c => `<th>${esc(c.name)}</th>`).join('')}</tr></thead><tbody>${grades.map(g => `<tr><td><b>${esc(g.label)}</b></td>${cs.map(c => { if (!SIS.schoolOf(c.id).grades.includes(g.id)) return '<td class="subtle">Not offered</td>'; const s = SIS.admSeats(c.id, g.id), n = of(c.id, g.id, 'open'); return `<td>${s.sections ? `<span class="adm-seat tint-${seatTone(s.free)}">${s.free}</span>` : '<span class="subtle">No section</span>'}${n ? ` <small class="subtle">${n} applied</small>` : ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div></div>`;
      $$('[data-c]', host).forEach(r => r.onclick = () => { f.campus = r.dataset.c; f.tab = 'list'; f.stage = 'open'; draw(); });
    }

    function exportList() {
      const rows = sorted(base().filter(a => f.tab !== 'list' || inStage(a, f.stage)));
      csv('admissions', ['Application', 'Applicant', 'School', 'Campus', 'Grade', 'Parent', 'Phone', 'Source', 'Received', 'Stage', 'Days in stage', 'Overdue', 'Documents to verify'], rows.map(a => { const i = SIS.appInfo(a); return [a.id, a.name, SIS.schoolOf(a.campus).name, SIS.campusLabel(a.campus), label(a.grade), a.gname, a.phone, a.source, a.at, a.stage, i.open ? i.days : '', i.late ? 'Yes' : 'No', i.open ? SIS.appDocsLeft(a).map(d => d.type).join('; ') : '']; }));
    }

    /* ---- New and edit form ---- */
    function form(a) {
      const x = a || {}, c0 = a ? a.campus : (mine.find(c => c.id === f.campus) || mine[0]).id;
      modal({ title: a ? 'Edit application' : 'New application', icon: 'user', size: 'wide', okText: a ? 'Save' : 'Create application', body: `<div class="form-grid"><div class="field full"><b>Student</b></div>${a ? '' : field('Campus', select('campus', campusOpts(mine), c0))}${field('Grade', select('grade', SIS.schoolOf(c0).grades.map(g => [g, label(g)]), x.grade || 'I'))}<div class="field full" id="af-s"></div>${field('Student’s full name', input('name', x.name))}${field('Date of birth', input('dob', x.dob, `type="date" max="${SIS.TODAY}"`))}${field('Gender', select('gender', [['F', 'Female'], ['M', 'Male'], ['O', 'Other']], x.gender))}${field('House', select('house', ['Ganga', 'Yamuna', 'Kaveri', 'Narmada'], x.house))}${field('Previous school', input('prev', x.prev), true)}<div class="field full"><b>Parent or guardian</b></div>${field('Name', input('gname', x.gname))}${field('Relationship', select('relation', REL, x.relation))}${field('Phone', input('phone', x.phone, 'placeholder="10-digit mobile number"'))}${field('Email', input('email', x.email, 'type="email"'))}</div><p class="subtle">When you save, the whole group is checked for an existing record of this student.</p>`,
        onOpen: m => {
          const c = $('[name=campus]', m), g = $('[name=grade]', m), show = () => { const s = SIS.admSeats(c ? c.value : c0, g.value); $('#af-s', m).innerHTML = `<div class="callout ${s.free ? 'info' : 'warn'}">${icon(s.free ? 'info' : 'alert')}<span>${s.free ? `${s.free} ${s.free === 1 ? 'seat is' : 'seats are'} free in ${esc(label(g.value))}.` : `No seats are free in ${esc(label(g.value))}. You can still take the application for the waiting list.`}</span></div>`; };
          if (c) c.onchange = () => { const old = g.value, l = SIS.schoolOf(c.value).grades; g.innerHTML = opts(l.map(i => [i, label(i)]), l.includes(old) ? old : l[0]); show(); }; g.onchange = show; show();
        },
        onOk: m => { const d = formData(m); return act(() => a ? SIS.completeApplication(a.id, d) : SIS.saveApplication(d), r => r.stage === 'Match review' ? 'Saved. A possible existing student needs review.' : 'Application saved', r => { draw(); open(r.id); }); } });
    }

    /* ---- Application dialog ---- */
    let shown = null;
    function open(id) {
      const a = SIS.get('apps', id); if (!a || !ids.includes(a.campus)) return;
      const M = SIS.can('admissions', 'M', a.campus), A = SIS.can('admissions', 'A', a.campus), i = SIS.appInfo(a), s = SIS.admSeats(a.campus, a.grade), docs = SIS.appDocs(a), left = SIS.appDocsLeft(a), noDocs = SIS.setting('docsNeeded', a.campus).value === 'No', ahead = SIS.queueAhead(a), editDocs = M && a.stage === 'Submitted';
      const info = a.match ? SIS.matchInfo({ name: a.name, dob: a.dob, phone: a.phone }) : null, needs = a.stage === 'Submitted' && (!a.dob || !a.gname), decide = ['Documents verified', 'Waitlisted'].includes(a.stage) || a.stage === 'Submitted' && noDocs, L = [], R = [];
      const g = i.open && SIS.guardianMatch(a), sib = g ? SIS.childrenOf(g.id).filter(l => l.student !== a.studentId && SIS.accessTo(l.student) === 'full').map(l => SIS.get('students', l.student)) : [];
      L.push(btn('note', 'Add note', 'ghost')); if (SIS.canNudge(a)) L.push(btn('nudge', 'Send reminder')); if (M && i.open) L.push(btn('gone', 'Family withdrew', 'ghost'));
      if (a.stage === 'Match review' && SIS.canResolveMatch(a)) R.push(btn('diff', 'Different student'), btn('same', 'Same student', 'primary'));
      if (editDocs) R.push(btn('edit', `${icon('edit', 'sm')} Edit`), !needs && (noDocs || !left.length) ? btn('docs', 'Send to Principal', 'primary') : '');
      if (SIS.canRedirect(a)) R.push(btn('move', 'Offer another campus', s.free ? '' : 'primary'));
      if (A && ['Submitted', 'Documents verified', 'Waitlisted'].includes(a.stage)) R.push(btn('no', 'Reject', 'danger')); if (A && ['Documents verified', 'Waitlisted'].includes(a.stage)) R.push(btn('back', 'Send back'));
      if (A && decide && s.free) R.push(btn('yes', 'Approve', 'primary')); else if (A && a.stage === 'Documents verified') R.push(btn('wait', 'Add to waiting list', 'primary'));
      if (M && a.stage === 'Approved') R.push(btn('enrol', 'Enrol student', 'primary')); if (a.stage === 'Rejected' && A || a.stage === 'Withdrawn' && M) R.push(btn('reopen', 'Reopen', 'primary'));

      const callout = (tone, ic, html) => `<div class="callout ${tone} mb">${icon(ic)}<span>${html}</span></div>`, at = { 'Match review': 0, Submitted: 1, 'Documents verified': 2, Waitlisted: 2, Approved: 3, Enrolled: 4 }[a.stage];
      const notes = [
        a.stage === 'Match review' ? callout('warn', 'alert', info && info.visible ? `This may be <b>${esc(info.name)}</b> (${info.no}). Compare the records before you decide. <button class="link" data-go="student:${info.id}">Open that record</button>` : '<b>A possible match exists in the group.</b> Details are hidden because the record belongs to another campus. A Group or School Admin who covers both campuses must review it.') : '',
        a.nudge ? callout('warn', 'bell', `<b>Reminder from ${esc(SIS.userName(a.nudge.by))}</b>${a.nudge.text ? ': ' + esc(a.nudge.text) : ''}`) : '',
        needs ? callout('info', 'info', 'Add the date of birth and parent details to continue.') : '',
        a.stage === 'Waitlisted' ? callout(s.free ? 'good' : 'info', s.free ? 'check-circle' : 'info', `Number ${ahead + 1} on the waiting list. ${s.free ? 'A seat is now free.' : s.sections ? 'The grade is still full.' : 'No section is open for this grade yet.'}`) : i.open && a.stage !== 'Approved' && !s.free ? callout('warn', 'alert', `No seats are free in ${esc(label(a.grade))} at ${esc(SIS.campusLabel(a.campus))}.`) : '',
        sib.length ? callout('info', 'users', `Sibling already in the group: ${sib.map(x => `<button class="link" data-go="student:${x.id}">${esc(x.name)}</button>`).join(', ')}`) : ''].join('');
      const docRow = d => `<div class="li"><div class="grow"><div class="li-title">${esc(d.type)}${d.required ? '' : ' <small class="subtle">optional</small>'}</div>${d.reason || d.file ? `<div class="li-sub">${esc(d.reason || d.file)}</div>` : ''}</div>${badge(d.status)}${editDocs ? d.status === 'Received' ? `<button class="btn sm" data-dx="${d.key}">Not accepted</button><button class="btn sm primary" data-dv="${d.key}">Verify</button>` : d.status !== 'Verified' ? `<button class="btn sm" data-dr="${d.key}">Record received</button>` : '' : ''}</div>`;

      const dlg = modal({ title: esc(a.name), icon: 'user', size: 'xl', body: `<div class="row mb wrap">${badge(a.stage)}${i.late ? '<span class="badge bad">Overdue</span>' : ''}<span class="subtle">${a.id} · ${esc(a.source)} · received ${fmtDate(a.at)}</span>${a.studentId && SIS.accessTo(a.studentId) ? `<button class="link" data-go="student:${a.studentId}">Open student record</button>` : ''}</div>
        ${at == null ? '' : `<ol class="adm-steps">${['Application', 'Documents', 'Decision', 'Enrolment'].map((t, k) => `<li class="${k < at ? 'done' : k === at ? 'now' : ''}">${t}</li>`).join('')}</ol>`}${notes}
        <div class="grid g2"><div class="card"><h3 style="margin-bottom:12px">Application</h3>${kv([['Campus', esc(SIS.scopeName('campus', a.campus))], ['Grade', esc(label(a.grade))], ['Date of birth', a.dob ? fmtDate(a.dob) : ''], ['Previous school', esc(a.prev)], ['Parent', esc(a.gname ? a.gname + ' (' + a.relation + ')' : '')], ['Phone', esc(a.phone)], ['Email', esc(a.email)]])}</div>
        <div class="card"><h3 style="margin-bottom:12px">Status</h3>${kv([['Next step with', i.owner ? esc(i.owner) : 'Nobody, it is closed'], ['Waiting', i.open ? `${days(i.days)}${a.stage === 'Waitlisted' ? '' : ` <span class="subtle">(limit ${i.limit})</span>`}` : ''], ['Seats in grade', s.sections ? `${s.used} of ${s.capacity} taken` : 'No section open'], ['Held for others', a.stage === 'Approved' ? s.held - 1 : s.held], ['Free', `<span class="adm-seat tint-${seatTone(s.free)}">${s.free}</span>`]])}</div>
        <div class="card"><div class="card-head"><h3>Documents</h3>${editDocs && docs.some(d => d.status === 'Received') ? '<button class="btn sm" data-a="all">Verify all received</button>' : `<span class="subtle">${left.length ? left.length + ' still to verify' : 'All required verified'}</span>`}</div><div class="list">${docs.map(docRow).join('')}</div></div>
        <div class="card"><h3 style="margin-bottom:8px">Activity</h3><div class="list">${a.log.slice().reverse().map(l => `<div class="li"><div class="grow"><div class="li-title">${esc(l.text)}</div><div class="li-sub">${esc(SIS.userName(l.by))} · ${fmtDate(l.at, 'time')}</div></div></div>`).join('')}<div class="li"><div class="grow"><div class="li-title">Application received</div><div class="li-sub">${fmtDate(a.at)}</div></div></div></div></div></div>`,
        foot: `<div class="adm-foot">${L.join('')}<span class="grow"></span>${R.join('')}</div>` });
      const d = dlg.el, re = () => { const y = $('.modal-body', d).scrollTop, x = scrollY; dlg.close(); draw(); open(id); scrollTo(0, x); const n = $$('.modal-back .modal.xl').pop(); if (n) $('.modal-body', n).scrollTop = y; }, ask = (t, ok, fn, msg, note) => reasonBox(t, ok, r => act(() => fn(r), msg, re), note);
      shown = { el: d, re };
      $$('[data-go]', d).forEach(b => b.addEventListener('click', dlg.close));
      const F = {
        diff: () => act(() => SIS.resolveMatch(id, false), 'Marked as a different student', re), same: () => act(() => SIS.resolveMatch(id, true), r => r.stage === 'Closed' ? 'Continued as a transfer request' : 'Existing record will be reused', re),
        edit: () => { dlg.close(); form(a); }, docs: () => act(() => SIS.verifyApplication(id), 'Sent to the Principal for a decision', re),
        all: () => act(() => SIS.tx(() => docs.filter(x => x.status === 'Received').forEach(x => SIS.setAppDoc(id, x.key, 'Verified'))), 'Documents verified', re),
        yes: () => ahead ? ask('Approve ahead of the waiting list', 'Approve', r => SIS.decideApplication(id, true, r), 'Application approved', `${ahead} ${ahead === 1 ? 'applicant is' : 'applicants are'} ahead on the waiting list for this grade.`) : act(() => SIS.decideApplication(id, true), 'Approved. A seat is held for this student.', re),
        no: () => ask('Reject application', 'Reject', r => SIS.decideApplication(id, false, r), 'Application rejected'), back: () => ask('Send back to the campus office', 'Send back', r => SIS.sendBackApplication(id, r), 'Sent back to the campus office', 'Say what needs to be corrected or added.'),
        wait: () => act(() => SIS.waitlistApplication(id), 'Added to the waiting list', re), gone: () => ask('Family withdrew the application', 'Withdraw application', r => SIS.withdrawApplication(id, r), 'Application withdrawn', a.stage === 'Approved' ? 'The seat held for this student is released.' : ''),
        reopen: () => ask('Reopen application', 'Reopen', r => SIS.reopenApplication(id, r), 'Application reopened', 'It returns to the campus office for a document check.'),
        note: () => modal({ title: 'Add note', icon: 'note', okText: 'Add', body: field('Note', area('text')) + '<p class="subtle">Everyone who can open this application can read it.</p>', onOk: m => act(() => SIS.noteApplication(id, formData(m).text), 'Note added', re) }),
        nudge: () => modal({ title: 'Send reminder', icon: 'bell', okText: 'Send', body: `<p class="muted">To: ${esc(i.owner)}, ${esc(SIS.campusLabel(a.campus))}</p>` + field('Message (optional)', area('text')), onOk: m => act(() => SIS.nudgeApplication(id, formData(m).text), 'Reminder sent', re) }),
        move: () => { const o = SIS.redirectOptions(a); if (!o.length) { modal({ title: 'No other campus has a seat', icon: 'alert', tint: 'amber', foot: '<button class="btn primary" data-close>Close</button>', body: `<p class="muted">None of the other campuses you cover has a free seat in ${esc(label(a.grade))}.</p>` }); return; }
          modal({ title: 'Offer another campus', icon: 'map', okText: 'Move application', body: `${field('Campus', select('to', o.map(x => [x.campus.id, `${SIS.school(x.campus.school).code} · ${x.campus.name} (${x.free} free)`])))}${field('Reason', area('reason'))}<p class="subtle">Agree this with the family first. The new campus makes its own decision, and verified documents move with the application.</p>`, onOk: m => { const v = formData(m); return act(() => SIS.redirectApplication(id, v.to, v.reason), 'Moved to ' + SIS.campusLabel(v.to), re); } }); },
        enrol: () => { const l = SIS.seats(a.campus, a.grade).filter(x => x.free > 0).sort((x, y) => y.free - x.free); if (!l.length) { toast('No section has a free seat.', 'bad'); return; }
          modal({ title: 'Enrol student', icon: 'check-circle', okText: 'Enrol', body: field('Section', select('section', l.map(x => [x.section.name, `${a.grade}-${x.section.name} (${x.free} free)`]))) + '<p class="subtle">The student gets a permanent number and roll number. The parent is invited to the portal.</p>', onOk: m => { const sec = formData(m).section, go = ok => act(() => SIS.enrolApplication(id, ok, sec), x => 'Enrolled with number ' + x.no, re); if (SIS.guardianMatch(a)) confirmParent(() => go(true)); else return go(false); } }); }
      };
      $$('[data-a]', d).forEach(b => b.onclick = F[b.dataset.a]);
      $$('[data-dv]', d).forEach(b => b.onclick = () => act(() => SIS.setAppDoc(id, b.dataset.dv, 'Verified'), 'Document verified', re));
      $$('[data-dx]', d).forEach(b => b.onclick = () => ask('Document not accepted', 'Save', r => SIS.setAppDoc(id, b.dataset.dx, 'Not accepted', { reason: r }), 'Marked as not accepted'));
      $$('[data-dr]', d).forEach(b => b.onclick = () => modal({ title: 'Record document', icon: 'upload', okText: 'Mark as received', body: `${field('Scan or photo (optional)', '<input class="input" type="file" id="ad-f">')}<p class="subtle">Leave this empty if the family handed over a paper copy. The demo saves the file name only.</p>`, onOk: m => { const x = $('#ad-f', m).files[0]; return act(() => SIS.setAppDoc(id, b.dataset.dr, 'Received', { file: x ? x.name : 'Paper copy' }), 'Document recorded', re); } }));
    }
    // Redraw when another window changes something, including the open details dialog
    el.live = () => { if (shown && shown.el.isConnected && $$('.modal-back').length === 1) shown.re(); else draw(); };
    draw(); if (param === 'new' && mine.length) form(); else if (param && !link) open(param);
  } });
})();
