/* =========================================================================
   Principal: the data and rules behind attendance, timetable and cover,
   examinations, staff and campus finance. No DOM code lives here.
   Knowledge Park reads the staff, cover and purchase records kept by its
   office. The other campuses have no such records yet, so their staff,
   timetable and staff leave are samples built from the campus sections.
   ========================================================================= */
(function () {
  'use strict';
  const S = () => State.get(), { MAIN, TODAY, addDays } = SIS;
  const need = (ok, m) => { if (!ok) throw new SIS.SisError(m || 'You do not have permission to do this.'); };
  const store = () => { const s = S(); return s.principal || (s.principal = { regs: {}, subs: {}, leave: {}, exams: {} }); };
  const clock = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return p(d.getHours()) + ':' + p(d.getMinutes()); };
  const isPrincipal = cid => !!S().session && S().session.role === 'principal' && SIS.viewCampuses('attendance', 'V').some(c => c.id === cid);
  const guard = cid => need(isPrincipal(cid));
  const campus = () => SIS.viewCampuses('attendance', 'V')[0] || null;
  const isLive = cid => cid === MAIN;
  // The campus office sees the message under its bell
  function tellOffice(cid, title, link, from) { const x = S().extraNotifs = S().extraNotifs || {}; (x.admin = x.admin || []).unshift({ id: UI.uid('NP'), campus: cid, icon: 'bell', title, time: TODAY + 'T' + clock(), read: false, link, type: from || 'Principal' }); }
  const weekday = d => new Date(d + 'T00:00').getDay(); // 0 is Sunday
  function schoolDays(n) { const out = []; for (let d = TODAY; out.length < n; d = addDays(d, -1)) if (weekday(d)) out.unshift(d); return out; }
  const thisWeek = () => { const out = []; for (let d = TODAY; weekday(d); d = addDays(d, 1)) out.push(d); return out; };

  /* ------------------------------ Attendance ------------------------------ */
  function classDay(cid, sec, date) {
    const cls = SIS.secClass(sec), r = SIS.register(cid, cls, date), m = Object.values(r.marks), n = k => r.submitted ? m.filter(x => x === k).length : 0;
    return { cls, teacher: sec.teacher, students: r.list.length, submitted: r.submitted, absent: n('A'), late: n('L'), present: r.submitted ? r.list.length - n('A') : 0, reminded: store().regs[cid + '|' + cls + '|' + date], names: k => r.submitted ? r.list.filter(e => r.marks[e.student] === k).map(e => e.student) : [] };
  }
  const attendanceDay = (cid, date) => SIS.sectionsOf(cid).map(s => classDay(cid, s, date)).filter(x => x.students);
  function daySummary(rows) { const done = rows.filter(r => r.submitted), marked = done.reduce((a, r) => a + r.students, 0), present = done.reduce((a, r) => a + r.present, 0); return { classes: rows.length, waiting: rows.length - done.length, marked, present, absent: marked - present, late: done.reduce((a, r) => a + r.late, 0), pct: marked ? Math.round(present / marked * 1000) / 10 : null }; }
  const trend = (cid, n) => schoolDays(n).map(d => ({ date: d, pct: daySummary(attendanceDay(cid, d)).pct }));
  // Students with at least the policy’s number of absences in the last `n` school days. Late arrivals can count too.
  function oftenAbsent(cid, n) {
    const min = +SIS.setting('attOften', cid).value, per = +SIS.setting('attLate', cid).value, c = {}, late = {}, add = (m, s) => { m[s] = (m[s] || 0) + 1; };
    schoolDays(n).forEach(d => attendanceDay(cid, d).forEach(r => { r.names('A').forEach(s => add(c, s)); if (per) r.names('L').forEach(s => add(late, s)); }));
    Object.entries(late).forEach(([s, k]) => { if (k >= per) c[s] = (c[s] || 0) + Math.floor(k / per); });
    return Object.entries(c).filter(x => x[1] >= min).map(([student, days]) => ({ student, days })).sort((a, b) => b.days - a.days);
  }
  function remindRegisters(cid, date, classes) {
    return SIS.tx(() => {
      guard(cid); const rows = attendanceDay(cid, date).filter(r => !r.submitted && !r.reminded && (!classes || classes.includes(r.cls))); need(rows.length, 'There is no register to remind about.');
      rows.forEach(r => { store().regs[cid + '|' + r.cls + '|' + date] = clock(); }); const names = rows.map(r => r.cls).join(', ');
      tellOffice(cid, `Register not submitted: ${names}. The Principal asks for it today.`, 'attendance'); SIS.audit('Reminded about attendance', names + ' · ' + date, { campus: cid }); return rows.length;
    });
  }

  /* ------------------------------ Staff ------------------------------ */
  const FIRST = ['Lakshmi', 'Ramesh', 'Geetha', 'Suresh', 'Savitha', 'Mohan', 'Shobha', 'Anil', 'Asha', 'Prakash', 'Usha', 'Nagaraj', 'Rekha', 'Harish', 'Latha', 'Girish'], LAST = ['Gowda', 'Naik', 'Murthy', 'Patil', 'Bhat', 'Prasad', 'Acharya', 'Kumar', 'Hegde'];
  const OTHER = [['Office Superintendent', 'Administration'], ['Accountant', 'Accounts'], ['Librarian', 'Library'], ['Lab Assistant', 'Laboratories'], ['School Nurse', 'Health'], ['Security Guard', 'Security'], ['Housekeeping Staff', 'Housekeeping'], ['Bus Driver', 'Transport'], ['Bus Attendant', 'Transport'], ['Front Office Executive', 'Administration'], ['Electrician', 'Maintenance']];
  const samples = {};
  function sample(cid) {
    const secs = SIS.sectionsOf(cid), sig = secs.map(s => s.id + s.teacher).join(); if (samples[cid] && samples[cid].sig === sig) return samples[cid];
    const r = DB.seeded(+cid.slice(1) * 97 + 3), used = new Set(), staff = [];
    const total = window.GroupFin ? (GroupFin.staffCount(cid) || 0) : 0;
    const add = (name, designation, dept, type) => { used.add(name); const id = cid + '-S' + String(staff.length + 1).padStart(2, '0'); staff.push({ id, name, designation, dept, type, joined: (2026 - Math.floor(r() * 12)) + '-06-0' + (1 + Math.floor(r() * 9)) }); };
    [...new Set(secs.map(s => s.teacher).filter(Boolean))].forEach(t => add(t, 'Teacher · Class teacher ' + secs.filter(s => s.teacher === t).map(SIS.secClass).join(', '), 'Teaching', 'Teaching'));
    const fresh = i => { for (let k = i; ; k++) { const n = FIRST[k % FIRST.length] + ' ' + LAST[(k * 5 + cid.charCodeAt(1) + 2 * Math.floor(k / FIRST.length)) % LAST.length]; if (!used.has(n)) return n; } };
    // Each class and subject gets one teacher. A teacher stays within related subjects and at most 34 periods a week; more teachers join as needed.
    const field = (g, x) => x === 'cs' || x === 'math' && DB.gradeById[g].num > 5 || x === 'english' && DB.gradeById[g].num > 5 ? x : DB.gradeById[g].num <= 5 ? 'class' : ['sst', 'history', 'geography'].includes(x) ? 'social' : 'science';
    const load = {}, give = (t, j) => { const l = load[t.id] = load[t.id] || { n: 0, field: j.field, subjects: [], jobs: [] }; l.n += j.n; if (!l.subjects.includes(j.subject)) l.subjects.push(j.subject); l.jobs.push(j); j.teacher = t.id; };
    const jobs = secs.flatMap(s => Object.entries(DB.weekly(s.grade)).map(([subject, n]) => ({ sec: s, cls: SIS.secClass(s), subject, n, field: field(s.grade, subject), teacher: null })));
    const fits = (t, j) => { const l = load[t.id]; return !l || l.field === j.field && l.n + j.n <= 34 && (l.subjects.includes(j.subject) || l.subjects.length < 3); };
    // A class teacher takes a subject in their own class first
    secs.forEach((s, i) => { const t = staff.find(x => x.name === s.teacher), own = jobs.filter(j => j.sec === s && j.subject !== 'cs'), j = t && own.map((_, k) => own[(i + k) % own.length]).find(x => fits(t, x)); if (j) give(t, j); });
    jobs.filter(j => !j.teacher).forEach(j => {
      const l = staff.filter(t => fits(t, j)), rank = t => load[t.id] ? (load[t.id].subjects.includes(j.subject) ? 100 : 0) + load[t.id].n : -1; let t = l.sort((x, y) => rank(y) - rank(x))[0];
      if (!t) { add(fresh(staff.length), 'Teacher', 'Teaching', 'Teaching'); t = staff[staff.length - 1]; } give(t, j);
    });
    for (let i = 0; staff.length < total; i++) add(fresh(staff.length), OTHER[i % OTHER.length][0], OTHER[i % OTHER.length][1], 'Non-teaching');
    const teachers = staff.filter(s => s.type === 'Teaching'); teachers.forEach(t => { t.subjects = load[t.id] ? load[t.id].subjects : []; });
    const table = DB.buildTimetables(secs.map(SIS.secClass), jobs);
    const leave = teachers.length > 3 ? [
      { id: cid + '-L1', staffId: teachers[1].id, type: 'Sick leave', from: TODAY, to: addDays(TODAY, 1), days: 2, reason: 'Fever, medical certificate attached', status: 'Approved', applied: addDays(TODAY, -1) },
      { id: cid + '-L2', staffId: teachers[3].id, type: 'Casual leave', from: addDays(TODAY, 2), to: addDays(TODAY, 2), days: 1, reason: 'Family function', status: 'Pending', applied: addDays(TODAY, -2) },
      { id: cid + '-L3', staffId: staff[staff.length - 1].id, type: 'Earned leave', from: addDays(TODAY, 7), to: addDays(TODAY, 11), days: 5, reason: 'Travel to home town', status: 'Pending', applied: addDays(TODAY, -4) }] : [];
    const today = {}; staff.forEach(s => { const x = r(); today[s.id] = x < 0.04 && s.type !== 'Teaching' ? { status: 'Absent' } : x < 0.12 ? { status: 'Late', in: '08:' + (18 + Math.floor(r() * 30)) } : { status: 'Present', in: '07:' + (20 + Math.floor(r() * 38)) }; });
    return samples[cid] = { sig, staff, teachers, table, leave, today };
  }
  const staffOf = cid => isLive(cid) ? ERPDB.staff : sample(cid).staff;
  const staffById = (cid, id) => staffOf(cid).find(s => s.id === id) || { id, name: id, designation: '' };
  const staffLeave = cid => isLive(cid) ? ERP.db().staffLeave : sample(cid).leave.map(l => Object.assign({}, l, store().leave[l.id]));
  const onLeave = (cid, date) => new Set(staffLeave(cid).filter(l => l.status === 'Approved' && l.from <= date && l.to >= date).map(l => l.staffId));
  const staffToday = (cid, s) => isLive(cid) ? ERP.db().staffAttendance[s.id] : onLeave(cid, TODAY).has(s.id) ? { status: 'On Leave' } : sample(cid).today[s.id];
  function staffSummary(cid) { const r = { total: 0, Present: 0, Late: 0, 'On Leave': 0, Absent: 0 }; staffOf(cid).forEach(s => { r.total++; r[staffToday(cid, s).status]++; }); return r; }
  function decideStaffLeave(cid, id, ok, note) {
    return SIS.tx(() => {
      guard(cid); const l = staffLeave(cid).find(x => x.id === id); need(l && l.status === 'Pending', 'This request has already been decided.'); need(ok || note, 'Enter a reason.');
      if (isLive(cid)) ERP.decideLeave(id, ok, note); else store().leave[id] = { status: ok ? 'Approved' : 'Rejected', note: note || '' };
      const name = staffById(cid, l.staffId).name; tellOffice(cid, `${l.type} for ${name} ${ok ? 'approved' : 'rejected'} by the Principal`, isLive(cid) ? 'staff' : 'dashboard'); SIS.audit(ok ? 'Approved staff leave' : 'Rejected staff leave', name, { campus: cid, reason: note || undefined }); return l;
    });
  }

  /* ------------------------------ Timetable and cover ------------------------------ */
  const classes = cid => isLive(cid) ? DB.sections.map(s => s.id) : Object.keys(sample(cid).table);
  // A changed lesson keeps its teacher's name, because sample staff numbers move when a section is added
  function sampleCell(cid, cls, day, p) {
    const x = sample(cid), e = ((store().weeks || {})[cid + '|' + cls] || {})[day + p]; if (!e) return x.table[cls][day][p];
    const t = e.teacher && (x.teachers.find(k => k.id === e.teacher && k.name === e.name) || x.teachers.find(k => k.name === e.name)); return { subject: e.subject, teacher: t ? t.id : null };
  }
  function cell(cid, cls, day, p) { if (!isLive(cid)) return sampleCell(cid, cls, day, p); const e = ((S().timetableEdits || {})[cls] || {})[day + p]; return e !== undefined ? e : DB.timetables[cls][day][p]; }
  const teacherName = (cid, id) => !id ? '' : isLive(cid) ? (DB.teacherById[id] || { full: id }).full : staffById(cid, id).name;
  const dayName = date => DB.days[weekday(date) - 1];
  const subsOf = (cid, date) => { const o = isLive(cid) ? ERP.db().subs : store().subs, k = isLive(cid) ? date : cid + '|' + date; return o[k] || (o[k] = {}); };
  function coverList(cid, date) {
    const subs = subsOf(cid, date); let l;
    if (isLive(cid)) l = ERP.cover.gaps(date);
    else { const away = onLeave(cid, date), day = dayName(date); l = classes(cid).flatMap(sec => sample(cid).table[sec][day].map((_, p) => cell(cid, sec, day, p)).map((c, p) => c && away.has(c.teacher) ? { sec, p, subject: c.subject, absent: c.teacher, key: sec + '|' + p } : null)).filter(Boolean).sort((a, b) => a.p - b.p); }
    return l.map(g => Object.assign({}, g, { sub: subs[g.key] || null }));
  }
  function freeTeachers(cid, date, g) {
    if (isLive(cid)) return ERP.cover.candidates(g, date).map(x => ({ id: x.t.id, name: x.t.full, same: x.same }));
    const day = dayName(date), away = onLeave(cid, date), taken = new Set(Object.entries(subsOf(cid, date)).filter(([k]) => k !== g.key && +k.split('|')[1] === g.p).map(x => x[1]));
    return sample(cid).teachers.filter(t => !away.has(t.id) && !taken.has(t.id) && !classes(cid).some(c => { const x = cell(cid, c, day, g.p); return x && x.teacher === t.id; })).map(t => ({ id: t.id, name: t.name, same: t.subjects.includes(g.subject) })).sort((a, b) => b.same - a.same);
  }
  // The Principal assigns cover at their own campus, and the Group Admin at any campus
  const canCover = cid => isPrincipal(cid) || canEditTimetable(cid), guardCover = cid => need(canCover(cid));
  function assignCover(cid, date, key, teacher) {
    return SIS.tx(() => {
      guardCover(cid); const g = coverList(cid, date).find(x => x.key === key); need(g, 'This period no longer needs cover.');
      need(!teacher || teacher === g.sub || freeTeachers(cid, date, g).some(t => t.id === teacher), 'That teacher is not free in this period.');
      if (isLive(cid)) ERP.setCover(date, key, teacher || null); else { const subs = subsOf(cid, date); if (teacher) subs[key] = teacher; else delete subs[key]; }
      SIS.audit(teacher ? 'Assigned cover' : 'Removed cover', `${g.sec} · period ${g.p + 1} · ${date}`, { campus: cid, now: teacher ? teacherName(cid, teacher) : undefined }); return g;
    });
  }

  // Gives each open period the best free teacher; some may stay open when nobody is free
  function fillCover(cid, date) { return SIS.tx(() => { guardCover(cid); let done = 0, left = 0; coverList(cid, date).filter(g => !g.sub).forEach(g => { const t = freeTeachers(cid, date, g)[0]; if (t) { assignCover(cid, date, g.key, t.id); done++; } else left++; }); need(done, 'No teacher is free for the open periods.'); return { done, left }; }); }

  /* ------------------------------ Changing a timetable ------------------------------ */
  const ACTIVITIES = ['Games', 'Library', 'Art', 'Music', 'Yoga'], MAX_PERIODS = 36;
  const gradeOf = cls => cls.slice(0, cls.lastIndexOf('-')), lessonChoices = cls => DB.gradeSubjects(gradeOf(cls)).concat(ACTIVITIES);
  const canEditTimetable = cid => !!S().session && S().session.role === 'group' && SIS.can('academics', 'M', cid);
  // Teachers of a subject for one period: the class each is already teaching then, and their periods a week without this one
  function lessonTeachers(cid, cls, day, p, subject) {
    const l = isLive(cid) ? DB.teachers.map(t => ({ id: t.id, name: t.full, subjects: t.subjects })) : sample(cid).teachers, load = {}, at = {};
    classes(cid).forEach(k => DB.days.forEach(d => { for (let i = 0; i < 8; i++) { const x = k === cls && d === day && i === p ? null : cell(cid, k, d, i); if (!x || !x.teacher) continue; load[x.teacher] = (load[x.teacher] || 0) + 1; if (d === day && i === p) at[x.teacher] = k; } }));
    return l.filter(t => t.subjects.includes(subject)).map(t => ({ id: t.id, name: t.name, periods: load[t.id] || 0, busy: at[t.id] || '', full: (load[t.id] || 0) >= MAX_PERIODS }));
  }
  function saveLesson(d) {
    return SIS.tx(() => {
      const { campus: cid, cls, day, subject } = d, p = +d.p; need(canEditTimetable(cid)); need(classes(cid).includes(cls), 'This class was not found.');
      const was = DB.days.includes(day) && cell(cid, cls, day, p); need(was, 'There is no lesson in this period.'); need(lessonChoices(cls).includes(subject), 'Choose a subject or activity.');
      let t = null;
      if (DB.subjects[subject]) {
        t = lessonTeachers(cid, cls, day, p, subject).find(x => x.id === d.teacher); need(t, 'Choose a teacher of this subject.');
        need(!t.busy, `${t.name} is teaching ${t.busy} in this period.`); need(!t.full || was.teacher === t.id, `${t.name} already has ${MAX_PERIODS} periods a week.`);
      }
      const teacher = t ? t.id : null; need(was.subject !== subject || (was.teacher || null) !== teacher, 'Nothing has changed.');
      const say = x => (DB.subjects[x.subject] || { name: x.subject }).name + (x.teacher ? ', ' + teacherName(cid, x.teacher) : ''), old = say(was), now = say({ subject, teacher });
      if (isLive(cid)) { const e = S().timetableEdits = S().timetableEdits || {}; (e[cls] = e[cls] || {})[day + p] = { subject, teacher }; }
      else { const w = store().weeks = store().weeks || {}, k = cid + '|' + cls; (w[k] = w[k] || {})[day + p] = { subject, teacher, name: t ? t.name : '' }; }
      // Cover already given for this period no longer fits if the teacher changed, nor does cover the new teacher was giving elsewhere
      let reopened = 0; const all = isLive(cid) ? ERP.db().subs : store().subs;
      if (teacher !== (was.teacher || null)) Object.keys(all).forEach(key => {
        const [c, date] = isLive(cid) ? [cid, key] : key.split('|'); if (c !== cid || date < TODAY || dayName(date) !== day) return;
        Object.entries(all[key]).forEach(([k, v]) => { const mine = k === cls + '|' + p; if (mine || teacher && v === teacher && +k.split('|')[1] === p) { delete all[key][k]; if (!mine) reopened++; } });
      });
      const at = `${cls} · ${day} period ${p + 1}`; SIS.audit('Changed timetable', at, { campus: cid, old, now });
      tellOffice(cid, `Timetable changed: ${at} is now ${now}`, isLive(cid) ? 'timetable:' + cls : 'dashboard', 'Head office'); return { reopened };
    });
  }

  /* ------------------------------ Examinations ------------------------------ */
  const order = g => (DB.gradeById[g] || {}).order;
  const inRange = (range, grade) => range.split(',').some(part => { const [a, b] = part.split('–').map(x => x.trim()); return order(grade) >= order(a) && order(grade) <= order(b || a); });
  const examGrades = (cid, e) => [...new Set(SIS.sectionsOf(cid).map(s => s.grade))].filter(g => inRange(e.grades, g));
  function exams(cid) { return (isLive(cid) && window.App && App.exams ? App.exams() : DB.exams).filter(e => examGrades(cid, e).length).map(e => Object.assign({}, e, { decision: store().exams[cid + '|' + e.id] || null })).sort((a, b) => a.start < b.start ? -1 : 1); }
  const needsDecision = e => e.status === 'Scheduled' && !e.decision;
  const dateSheet = (cid, e) => DB.dateSheet(e).filter(r => !order(r.grade) && r.grade !== 'LKG' || examGrades(cid, e).includes(r.grade));
  function decideExam(cid, id, ok, note) {
    return SIS.tx(() => {
      guard(cid); const e = exams(cid).find(x => x.id === id); need(e && e.status === 'Scheduled', 'Only a scheduled exam can be decided.'); need(ok || note, 'Say what should change.');
      store().exams[cid + '|' + id] = { ok, note: note || '', at: TODAY + 'T' + clock(), by: S().session.userId };
      tellOffice(cid, ok ? `Date sheet approved: ${e.name}` : `Date sheet needs changes: ${e.name}. ${note}`, isLive(cid) ? 'exams' : 'dashboard'); if (ok && isLive(cid) && window.Flow) Flow.families(DB.students.filter(s => inRange(e.grades, s.grade)).map(s => s.id), { icon: 'calendar', type: 'Exam', title: `Exam dates: ${e.name}, from ${UI.fmtDate(e.start, 'short')}`, link: 'assessments' }); SIS.audit(ok ? 'Approved date sheet' : 'Asked for date sheet changes', e.name, { campus: cid, reason: note || undefined }); return e;
    });
  }
  function results(cid) {
    const min = +SIS.setting('scoreMin', cid).value;
    return SIS.sectionsOf(cid).map(s => { const cls = SIS.secClass(s), l = SIS.roster(cid, cls).map(e => ({ student: e.student, p: SIS.perf(e) })).filter(x => x.p.score != null), sc = l.map(x => x.p.score); return { cls, teacher: s.teacher, students: l.length, avg: SIS.avg(sc), prev: SIS.avg(l.map(x => x.p.prev)), best: sc.length ? Math.max(...sc) : null, high: sc.filter(x => x >= 75).length, low: l.filter(x => x.p.score < min).sort((a, b) => a.p.score - b.p.score).map(x => ({ student: x.student, score: x.p.score })), min }; }).filter(r => r.students);
  }

  /* ------------------------------ Money ------------------------------ */
  const feeRows = cid => SIS.sectionsOf(cid).map(s => { const cls = SIS.secClass(s), l = SIS.roster(cid, cls).map(e => Object.assign({ student: e.student }, SIS.fees(e.student))), sum = k => l.reduce((a, x) => a + x[k], 0); return { cls, students: l.length, expected: sum('expected'), paid: sum('paid'), due: sum('due'), owing: l.filter(x => x.due).sort((a, b) => b.due - a.due) }; }).filter(r => r.students);
  const orders = cid => isLive(cid) ? ERP.db().purchaseOrders.filter(p => p.status !== 'Draft') : [];
  const waitingOrders = cid => orders(cid).filter(p => p.status === 'Pending approval' && ERP.poNeedsPrincipal(p) && !withHead(p));
  // Approved by the Principal and now waiting for the Group Admin
  const withHead = p => !!window.GroupAdmin && p.status === 'Pending approval' && GroupAdmin.isForwarded(p.id);
  function decideOrder(cid, id, ok, note) {
    return SIS.tx(() => {
      guard(cid); const p = waitingOrders(cid).find(x => x.id === id); need(p, 'This order is not waiting for you.'); need(ok || note, 'Enter a reason.');
      if (ok && window.GroupAdmin && GroupAdmin.needsHead(p)) { GroupAdmin.forwardOrder(id, note); tellOffice(cid, `Purchase order ${id} approved by the Principal and sent to head office`, 'inventory'); SIS.audit('Sent purchase order to head office', id, { campus: cid, reason: note || undefined }); return p; }
      ERP.decideOrder(id, ok, note);
      tellOffice(cid, `Purchase order ${id} ${ok ? 'approved' : 'rejected'} by the Principal${note ? '. ' + note : ''}`, 'inventory'); SIS.audit(ok ? 'Approved purchase order' : 'Rejected purchase order', id, { campus: cid, reason: note || undefined }); return p;
    });
  }

  // Which office steps are done, read from the shared approval chain
  function checkedBy(cid, type, id, size) { if (!isLive(cid)) return ''; const steps = ERP.chain(type, size), done = ERP.db().approvalSteps[(type === 'Staff leave' ? 'leave:' : 'po:') + id] || 0, l = steps.slice(0, done).filter(s => s !== 'principal'); return l.length ? 'Checked by ' + l.map(ERPConnect.DESK_NAME).join(', ') : 'Not checked by the office yet'; }

  /* ------------------------------ What is waiting ------------------------------ */
  function waiting(cid) { return { registers: attendanceDay(cid, TODAY).filter(r => !r.submitted && !r.reminded).length, cover: coverList(cid, TODAY).filter(g => !g.sub).length, leave: staffLeave(cid).filter(l => l.status === 'Pending').length, exams: exams(cid).filter(needsDecision).length, orders: waitingOrders(cid).length }; }

  window.Principal = { examFor: (e, grade) => inRange(e.grades, grade), MAX_PERIODS, canEditTimetable, canCover, lessonChoices, lessonTeachers, saveLesson, campus, isLive, isPrincipal, schoolDays, thisWeek, attendanceDay, daySummary, trend, oftenAbsent, remindRegisters, staffOf, staffById, staffLeave, staffToday, staffSummary, decideStaffLeave, classes, cell, teacherName, dayName, coverList, freeTeachers, assignCover, fillCover, exams, examGrades, needsDecision, dateSheet, decideExam, results, feeRows, orders, waitingOrders, withHead, decideOrder, checkedBy, waiting };
})();
