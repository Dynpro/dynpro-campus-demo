/* =========================================================================
   Attendance actions for the Group Admin: chase missing registers, find
   students to follow up, and see who is away among the staff, Principals and
   Campus Admins, with their leave. No DOM code lives here.
   The policies are the 'Attendance' settings in js/sis/seed.js. They pass down
   from organization to school to campus like every other setting.
   ========================================================================= */
(function () {
  'use strict';
  const { TODAY } = SIS, H = GroupAdmin, P = Principal, TASK = 'Submit today’s attendance registers';
  const need = (ok, m) => { if (!ok) throw new SIS.SisError(m || 'You do not have permission to do this.'); };
  const rule = (key, cid) => SIS.setting(key, cid).value;
  const isPolicy = s => s.group === 'Attendance' || s.key === 'attMin';

  /* ------------------------------ Missing registers ------------------------------ */
  const asked = cid => H.circulars().some(c => c.kind === 'Task' && !c.withdrawn && c.title === TASK && c.at === TODAY && c.campuses.includes(cid) && !c.done[cid]);
  const missing = () => H.campuses().map(c => ({ campus: c.id, classes: P.attendanceDay(c.id, TODAY).filter(r => !r.submitted).map(r => r.cls), asked: asked(c.id) })).filter(x => x.classes.length);
  function remind() {
    const l = missing().filter(x => !x.asked); need(l.length, 'Every campus with a missing register has already been asked today.');
    return H.send({ kind: 'Task', title: TASK, due: TODAY, campuses: l.map(x => x.campus), body: 'These registers are missing:\n' + l.map(x => `${SIS.campusLabel(x.campus)}: ${x.classes.join(', ')} (due by ${rule('attCutoff', x.campus)})`).join('\n') });
  }

  /* ------------------------------ Class registers of every campus ------------------------------ */
  const registers = date => H.campuses().flatMap(c => P.attendanceDay(c.id, date).map(r => Object.assign(r, { campus: c.id, grade: r.cls.slice(0, r.cls.lastIndexOf('-')) })));
  // Average attendance this year for each grade, across the given campuses
  function byGrade(ids) {
    const m = new Map(); SIS.activeIn(ids).forEach(e => { const v = SIS.perf(e).att; if (v != null) m.set(e.grade, (m.get(e.grade) || []).concat(v)); });
    return DB.grades.filter(g => m.has(g.id)).map(g => ({ grade: g.id, att: SIS.avg(m.get(g.id)) }));
  }

  /* ------------------------------ Students to follow up ------------------------------ */
  const KINDS = [['often', 'Often absent'], ['low', 'Below the early warning level'], ['exam', 'Below the exam minimum']];
  function followUp(kind) {
    need(KINDS.some(k => k[0] === kind), 'Choose a list.');
    return H.campuses().flatMap(c => {
      const often = new Map(P.oftenAbsent(c.id, 10).map(x => [x.student, x.days])), min = kind === 'often' ? null : rule(kind === 'low' ? 'attMin' : 'attExam', c.id);
      return SIS.activeIn([c.id]).map(e => ({ student: e.student, campus: c.id, cls: SIS.classOf(e), att: SIS.perf(e).att, days: often.get(e.student) || 0 })).filter(x => kind === 'often' ? x.days : x.att != null && x.att < min);
    }).sort((a, b) => kind === 'often' ? b.days - a.days || a.att - b.att : a.att - b.att);
  }
  // The task a campus gets has counts only. Its own pages show the names.
  function followTask(kind, list) {
    const ids = [...new Set(list.map(x => x.campus))], what = { often: c => `with ${rule('attOften', c)} or more absences in the last 10 school days`, low: c => `below ${rule('attMin', c)}% attendance`, exam: c => `below the ${rule('attExam', c)}% needed for final exams` }[kind];
    return { kind: 'Task', campuses: ids, title: 'Follow up attendance: ' + KINDS.find(k => k[0] === kind)[1].toLowerCase(), body: ids.map(c => { const n = list.filter(x => x.campus === c).length; return `${SIS.campusLabel(c)}: ${n} ${n === 1 ? 'student' : 'students'} ${what(c)}`; }).join('\n') + '\n\nPlease contact each family and record the reason.' };
  }

  /* ------------------------------ Tell the campuses ------------------------------ */
  // One line for each policy. Where campuses differ, each value is listed with its campuses.
  function notice() {
    const cs = H.campuses(), line = s => { const by = new Map(); cs.forEach(c => { const v = rule(s.key, c.id); by.set(v, (by.get(v) || []).concat(SIS.campusLabel(c.id))); }); return s.label + ': ' + (by.size === 1 ? [...by.keys()][0] : [...by].map(([v, l]) => `${v} (${l.join(', ')})`).join('; ')); };
    return { kind: 'Circular', campuses: cs.map(c => c.id), title: 'Attendance policies', body: 'These attendance policies apply from today.\n\n' + SIS.SETTINGS.filter(isPolicy).map(line).join('\n') };
  }

  /* ------------------------------ Staff, Principals and Campus Admins ------------------------------ */
  // Staff come from each campus's staff records. Principals and Campus Admins are not in those, so their day and leave are
  // samples kept here by user, and head office decides their leave. The campus decides the leave of its own staff.
  const HEADS = { principal: 'Principal', campus: 'Campus Admin' }, GROUPS = ['Principal', 'Campus Admin', 'Teaching', 'Non-teaching'];
  const DAY = { H01: '07:32', H02: '07:41', H04: '08:24', H05: '07:28', H06: '07:45', A01: '07:35', A02: '07:50', A03: '07:44', A05: '08:21', A06: '07:39' }; // arrival times today; after 08:15 is late
  const LEAVE = [
    ['HL-1', 'H03', 'Sick leave', '2026-12-14', '2026-12-15', 2, 'Dental surgery, medical certificate attached', 'Approved', '2026-12-11'],
    ['HL-2', 'H02', 'Earned leave', '2026-12-21', '2026-12-23', 3, 'Wedding in the family, travelling to Chennai', 'Pending', '2026-12-10'],
    ['HL-3', 'H05', 'Casual leave', '2026-12-18', '2026-12-18', 1, 'House registration at the sub-registrar office', 'Pending', '2026-12-12'],
    ['HL-4', 'H01', 'Duty leave', '2026-11-05', '2026-11-06', 2, 'CBSE Principals’ conference in Delhi', 'Approved', '2026-10-26'],
    ['HL-5', 'H06', 'Earned leave', '2026-12-16', '2026-12-19', 4, 'Family holiday', 'Rejected', '2026-12-04', 'Term exams are on that week'],
    ['HL-6', 'H04', 'Casual leave', '2026-11-20', '2026-11-20', 1, 'Personal work at the passport office', 'Approved', '2026-11-16'],
    ['HL-7', 'A04', 'Casual leave', '2026-12-14', '2026-12-14', 1, 'Child’s hospital appointment', 'Approved', '2026-12-12'],
    ['HL-8', 'A02', 'Earned leave', '2026-12-28', '2026-12-31', 4, 'Year-end travel to home town', 'Pending', '2026-12-09']
  ].map(([id, staffId, type, from, to, days, reason, status, applied, note]) => ({ id, staffId, type, from, to, days, reason, status, applied, note }));
  const kept = () => { const s = H.start(); return s.headLeave || (s.headLeave = {}); };
  const headsOf = cid => SIS.all('assign', a => HEADS[a.role] && a.scopeId === cid && a.start <= TODAY && (!a.end || a.end >= TODAY)).map(a => ({ u: SIS.get('users', a.user), role: HEADS[a.role] })).filter(x => x.u && x.u.status === 'Active')
    .map(({ u, role }) => ({ id: u.id, name: u.name, designation: role, dept: 'Leadership', group: role, phone: u.phone, email: u.email, head: true })).sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group));
  const headLeave = id => LEAVE.filter(l => l.staffId === id).map(l => Object.assign({}, l, kept()[l.id]));
  const covers = l => l.from <= TODAY && l.to >= TODAY;
  // Everyone who works at the campuses in view, with today's attendance and all of their leave requests
  function people() {
    return H.campuses().flatMap(c => {
      const by = {}; P.staffLeave(c.id).forEach(l => { (by[l.staffId] = by[l.staffId] || []).push(l); });
      return headsOf(c.id).map(s => { const leave = headLeave(s.id), off = leave.some(l => l.status === 'Approved' && covers(l)), at = DAY[s.id]; return Object.assign(s, { leave, status: off ? 'On Leave' : !at ? 'Not recorded' : at > '08:15' ? 'Late' : 'Present', in: off ? '' : at || '' }); })
        .concat(P.staffOf(c.id).map(s => { const t = P.staffToday(c.id, s) || {}; return { id: s.id, name: s.name, designation: s.designation, dept: s.dept, group: s.type, head: false, leave: by[s.id] || [], status: t.status || 'Not recorded', in: t.in || '' }; }))
        .map(x => Object.assign(x, { campus: c.id, leave: x.leave.slice().sort((a, b) => a.from < b.from ? 1 : -1) }));
    });
  }
  const personOf = (cid, id) => people().find(x => x.campus === cid && x.id === id) || null;
  // Why someone is away today, in their own words where they applied for leave
  function whyAway(x) {
    if (!['On Leave', 'Absent'].includes(x.status)) return ''; const l = x.leave.filter(covers), on = l.find(v => v.status === 'Approved'), ask = l.find(v => v.status === 'Pending'), no = l.find(v => v.status === 'Rejected');
    return on ? `${on.type}: ${on.reason}` : ask ? `Leave not approved yet: ${ask.reason}` : no ? `Leave was rejected: ${no.reason}` : x.status === 'Absent' ? 'Did not apply for leave' : 'No leave request on record';
  }
  function dayOf(l) { const n = s => l.filter(x => x.status === s).length, r = { total: l.length, present: n('Present'), late: n('Late'), leave: n('On Leave'), absent: n('Absent') }; r.in = r.present + r.late; return r; }
  // Every leave request, waiting ones first, then the latest
  const leaves = l => (l || people()).flatMap(x => x.leave.map(v => Object.assign({}, v, { who: x, campus: x.campus }))).sort((a, b) => (b.status === 'Pending') - (a.status === 'Pending') || (a.from < b.from ? 1 : a.from > b.from ? -1 : 0));
  const yours = l => l.who.head && l.status === 'Pending';
  const decidedBy = l => l.who.head ? 'Head office' : 'Campus';
  function withWhom(l) { return l.status !== 'Pending' ? '' : l.who.head ? 'Waiting for you' : 'Waiting for the campus' + (P.isLive(l.campus) ? '. ' + P.checkedBy(l.campus, 'Staff leave', l.id, l.days) : ''); }
  // Days left this year. Principals and Campus Admins get the days in the leave policy.
  const headBalance = x => Object.fromEntries(ERP.db().settings.leavePolicy.filter(p => p.type !== 'Duty leave').map(p => [p.type, Math.max(0, p.days - x.leave.filter(l => l.type === p.type && l.status === 'Approved').reduce((n, l) => n + l.days, 0))]));
  function decideLeave(id, ok, note) {
    return SIS.tx(() => {
      need(H.isHead()); note = (note || '').trim(); const l = leaves().find(x => x.who.head && x.id === id); need(l, 'This request was not found.'); need(l.status === 'Pending', 'This request has already been decided.'); need(ok || note, 'Enter a reason.');
      const status = ok ? 'Approved' : 'Rejected', by = State.get().session.userId; kept()[id] = { status, note };
      // Shown to the campus under From Head Office. The reason for the leave stays out of it.
      H.start().decisions.unshift({ key: 'lv:' + id, type: 'Leave', campus: l.campus, title: `${l.type} for ${l.who.name}, ${UI.fmtDate(l.from, 'short')}${l.to === l.from ? '' : ' to ' + UI.fmtDate(l.to, 'short')}`, ok, note, at: TODAY, by });
      SIS.audit(ok ? 'Approved leave' : 'Rejected leave', `${l.who.name} · ${l.who.designation}`, { campus: l.campus, reason: note || undefined }); return l;
    });
  }
  window.GroupAttendance = { GROUPS, people, personOf, whyAway, dayOf, leaves, yours, decidedBy, withWhom, headBalance, decideLeave, TASK, KINDS, isPolicy, registers, byGrade, missing, remind, followUp, followTask, notice };
})();
