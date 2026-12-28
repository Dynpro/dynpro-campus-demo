/* =========================================================================
   SIS core: store, access control and workflows. No DOM code lives here.
   - Every read goes through the signed-in user's scope.
   - Every change goes through a function that checks permission and is audited.
   In production these functions become server APIs. In this POC they run in
   the browser, so they demonstrate the rules but are not a security boundary.
   ========================================================================= */
(function () {
  'use strict';
  const SEED = window.SIS_SEED, { MAIN, YEAR, TODAY, AREAS, SETTINGS, num, addDays, yearShift, yearStart, yearEnd, pad } = SEED;
  const S = () => State.get();
  const stamp = () => { const d = new Date(); return TODAY + 'T' + pad(d.getHours(), 2) + ':' + pad(d.getMinutes(), 2); }; // demo date, real time of day
  class SisError extends Error {}
  const fail = m => { throw new SisError(m); };
  const need = (ok, m) => { if (!ok) fail(m || 'You do not have permission to do this.'); };

  /* ============================ Store ============================ */
  let T = {}, version = 0, journal = null, loadedFor = null;
  function load() {
    T = {};
    Object.keys(SEED.tables).forEach(k => { T[k] = new Map(SEED.tables[k].map(r => [r.id, r])); });
    const s = S(); s.sis = s.sis || { rows: {}, audit: [], seq: {} };
    Object.keys(s.sis.rows).forEach(k => Object.values(s.sis.rows[k]).forEach(r => T[k].set(r.id, r)));
    loadedFor = s.sis; version++;
    if (s.newStudents.length) { const old = s.newStudents.splice(0); old.forEach(o => { const id = 'APP-' + pad(nextNo('apps', 101), 4); put('apps', { id, campus: MAIN, name: o.name, gender: o.gender, dob: o.dob, grade: o.grade, house: o.house, prev: '', gname: '', relation: 'Guardian', phone: '', email: '', stage: 'Submitted', source: 'Earlier demo data', at: TODAY, log: [] }); }); }
    hsMaterialize(); hsSweep(); supportUpgrade(); syncLegacy();
  }
  const ready = () => { if (!loadedFor || S().sis !== loadedFor) load(); };
  function put(t, rec) {
    if (journal) journal.push([t, rec.id, T[t].get(rec.id), (S().sis.rows[t] || {})[rec.id]]);
    T[t].set(rec.id, rec); const rows = S().sis.rows; (rows[t] = rows[t] || {})[rec.id] = rec; version++;
    return rec;
  }
  const patch = (t, id, o) => put(t, Object.assign({}, T[t].get(id), o));
  // All or nothing: if anything throws, every change made inside is undone.
  function tx(fn) {
    ready();
    if (journal) return fn();
    journal = []; const auditLen = S().sis.audit.length;
    try { const r = fn(); journal = null; syncLegacy(); State.save(); return r; }
    catch (e) {
      journal.reverse().forEach(([t, id, old, row]) => { if (old) T[t].set(id, old); else T[t].delete(id); if (row) S().sis.rows[t][id] = row; else { delete S().sis.rows[t][id]; if (!Object.keys(S().sis.rows[t]).length) delete S().sis.rows[t]; } });
      journal = null; version++;
      const a = S().sis.audit; const denied = a.splice(0, a.length - auditLen).filter(x => x.denied); a.unshift(...denied); State.save();
      throw e;
    }
  }
  const nextNo = (k, from) => { const q = S().sis.seq; q[k] = (q[k] || from - 1) + 1; return q[k]; };
  const get = (t, id) => { ready(); return T[t].get(id) || null; };
  const all = (t, f) => { ready(); const a = [...T[t].values()]; return f ? a.filter(f) : a; };
  // Derived lists are cached until the next change
  const cache = {}; const memo = (k, fn) => { ready(); const c = cache[k]; if (c && c.v === version) return c.d; const d = fn(); cache[k] = { v: version, d }; return d; };
  const groupBy = (list, f) => { const m = new Map(); list.forEach(x => { const k = f(x); m.has(k) ? m.get(k).push(x) : m.set(k, [x]); }); return m; };

  /* ============================ Access control ============================ */
  const uid = () => S().session && S().session.userId;
  const personRole = () => S().session && S().session.role;
  const personal = () => ['parent', 'student'].includes(personRole());
  const user = id => get('users', id || uid());
  const userName = id => { const u = get('users', id) || get('guardians', id) || get('students', id) || (all('colleges', x => x.officer.id === id)[0] || {}).officer; return u ? u.name : id === 'System' ? 'System' : id || '—'; };
  const campus = id => get('campuses', id);
  const school = id => get('schools', id);
  const schoolOf = cid => school(campus(cid).school);
  const campusLabel = cid => { const c = campus(cid); return c ? c.name : '—'; };
  const activeOn = a => a.start <= TODAY && (!a.end || a.end >= TODAY);
  const assignments = id => memo('as|' + (id || uid()), () => all('assign', a => a.user === (id || uid()) && activeOn(a)));
  const covers = (a, cid) => a.scopeType === 'org' || (a.scopeType === 'school' ? campus(cid) && campus(cid).school === a.scopeId : a.scopeId === cid);
  const LEVELS = { S: ['S', 'V', 'A', 'M'], V: ['V', 'A', 'M'], A: ['A'], M: ['M'] };
  const permOf = (a, area) => { const r = get('roles', a.role); return r ? r.perms[area] || '-' : '-'; };
  // Approving and managing are separate: a user who can manage a record cannot also approve it.
  function can(area, level, cid, scopeType) {
    if (personal() || !uid()) return false;
    return assignments().some(a => (!cid || covers(a, cid)) && (!scopeType || a.scopeType === scopeType) && LEVELS[level || 'V'].includes(permOf(a, area)));
  }
  const allCampuses = () => all('campuses');
  const scopeCampuses = (area, level) => allCampuses().filter(c => can(area || 'students', level || 'S', c.id));
  const scopeType = () => { const t = assignments().map(a => a.scopeType); return t.includes('org') ? 'org' : t.includes('school') ? 'school' : 'campus'; };
  // What the header selector is narrowed to. It can only narrow the scope, never widen it.
  const view = () => (S().session && S().session.view) || {};
  const viewCampuses = (area, level) => scopeCampuses(area, level).filter(c => (!view().school || c.school === view().school) && (!view().campus || c.id === view().campus));
  function setView(v) { S().session.view = v; State.save(); }

  // A grant for counselling records or IEPs always names one student. Government ID grants cover a campus.
  function grantFor(category, cid, sid) { return all('grants', g => g.user === uid() && g.category === category && g.campus === cid && (category === 'govid' || !!sid && g.student === sid) && g.status === 'Active' && g.expires >= TODAY)[0]; }
  function audit(action, record, o) {
    ready(); const a = S().sis.audit; o = o || {};
    a.unshift({ id: 'EV-' + pad(nextNo('audit', 1), 6), time: stamp(), user: uid() || 'Public', name: uid() ? userName(uid()) : 'Public', role: personRole() || '—', action, record, student: o.student || null, campus: o.campus || null, old: o.old, now: o.now, reason: o.reason, denied: !!o.denied, cat: o.cat || 'Change', ref: o.ref, priv: o.priv });
    if (!journal) State.save();
  }
  // The log itself must not reveal who is in counselling or what a safeguarding case is about.
  // Without access to that record, a reader sees that a confidential record was used, by whom and when, but not whose it is.
  const isPrivate = e => !!e.priv || e.cat === 'Sensitive' && /counselling|\biep\b|support records/i.test(e.action);
  const maySeePrivate = e => e.user === uid() || (e.priv === 'case' ? !!concernFor(e.ref) : !!e.student && (!!supportAccess('counselling', e.campus, e.student) || /\biep\b/i.test(e.action) && !!supportAccess('iep', e.campus, e.student)));
  // A student or parent who contacted the counsellor is not named either: their name alone would reveal it.
  const masked = e => ({ id: e.id, time: e.time, user: ['student', 'parent'].includes(e.role) ? null : e.user, name: ['student', 'parent'].includes(e.role) ? 'A student or parent' : e.name, role: ['student', 'parent'].includes(e.role) ? '—' : e.role, action: e.priv === 'grant' ? e.action : e.denied ? 'Tried to open a confidential record' : 'Used a confidential record', record: 'Confidential', student: null, campus: e.campus, denied: e.denied, cat: e.cat });
  const auditRows = () => { ready(); const ids = scopeCampuses('audit', 'V').map(c => c.id), wide = scopeType() === 'org'; return S().sis.audit.concat(SEED.activity).filter(e => e.campus ? ids.includes(e.campus) : wide || e.user === uid()).map(e => isPrivate(e) && !maySeePrivate(e) ? masked(e) : e); };

  /* ============================ Students and enrolment ============================ */
  const enrolments = sid => memo('en', () => { const m = groupBy(all('enrol'), e => e.student); m.forEach(l => l.sort((a, b) => a.start < b.start ? -1 : 1)); return m; }).get(sid) || [];
  const isCurrent = e => e.start <= TODAY && (!e.end || e.end >= TODAY);
  const currentOf = sid => enrolments(sid).find(isCurrent) || null;
  const upcomingOf = sid => enrolments(sid).find(e => e.start > TODAY) || null;
  const active = () => memo('active', () => all('enrol', isCurrent));
  const activeIn = ids => active().filter(e => ids.includes(e.campus));
  function lifecycle(sid) {
    if (currentOf(sid)) return 'Active';
    if (upcomingOf(sid)) return 'Admitted';
    const l = enrolments(sid).slice(-1)[0];
    return !l ? 'Applicant' : l.outcome === 'Completed' ? 'Alumni' : l.outcome === 'Withdrawn' ? 'Withdrawn' : 'Inactive';
  }
  const classOf = e => e ? e.grade + (e.section ? '-' + e.section : '') : '—';
  const teacherSees = e => { const t = DB.teacherById[uid()]; return e.campus === MAIN && t && t.classes.includes(classOf(e)); };
  const linksOf = sid => memo('links', () => groupBy(all('links', activeOn), l => l.student)).get(sid) || [];
  const childrenOf = gid => memo('kids', () => groupBy(all('links', activeOn), l => l.guardian)).get(gid || uid()) || [];

  // 'full' = current record, 'former' = read-only record from when the student was here, null = not found
  function accessTo(sid) {
    const st = get('students', sid); if (!st || !uid()) return null;
    if (personRole() === 'student') return uid() === sid ? 'full' : null;
    if (personRole() === 'parent') { const l = childrenOf().find(x => x.student === sid); return l && l.rights.view ? 'full' : null; }
    const list = enrolments(sid), cur = currentOf(sid) || upcomingOf(sid);
    if (cur) { if (can('students', 'V', cur.campus) && (personRole() !== 'teacher' || teacherSees(cur))) return 'full'; }
    else if (list.length && personRole() !== 'teacher' && can('students', 'V', list[list.length - 1].campus)) return 'full';
    return personRole() !== 'teacher' && list.some(e => can('students', 'V', e.campus)) ? 'former' : null;
  }
  const student = sid => accessTo(sid) ? get('students', sid) : null;
  // The campus whose staff currently own the record
  const homeCampus = sid => { const e = currentOf(sid) || upcomingOf(sid) || enrolments(sid).slice(-1)[0]; return e ? e.campus : null; };
  // Records visible to this user. A former campus sees nothing dated after the student left it.
  function visibleEnrolments(sid) {
    const a = accessTo(sid); if (!a) return []; const l = enrolments(sid); if (a === 'full') return l;
    const last = Math.max(...l.map((e, i) => can('students', 'V', e.campus) ? i : -1)); return l.slice(0, last + 1);
  }
  function directory(filter) {
    const ids = viewCampuses('students', 'V').map(c => c.id); filter = filter || 'current';
    if (personRole() === 'teacher') return active().filter(teacherSees);
    if (filter === 'current') return activeIn(ids);
    const seen = new Set(); return all('enrol', e => ids.includes(e.campus) && !isCurrent(e) && (filter === 'withdrawn' ? e.outcome === 'Withdrawn' : filter === 'alumni' ? e.outcome === 'Completed' : e.outcome === 'Transferred out') && e.end < TODAY).filter(e => filter === 'left' ? true : !currentOf(e.student)).reverse().filter(e => !seen.has(e.student + e.campus) && seen.add(e.student + e.campus));
  }

  /* ---- Performance figures ---- */
  function perf(e) {
    const st = DB.studentById[e.student];
    const r = DB.seeded(num(e.student) * 53 + 7), a = r(), b = r(), c = r();
    if (e.campus === MAIN && st && st.classId === classOf(e) && isCurrent(e) && !st.isNew) {
      const score = window.App && App.overall ? App.overall(st) : DB.overall(st);
      return { score, att: st.attendance, prev: Math.round((score + (a - 0.45) * 14) * 10) / 10, asg: Math.min(100, Math.round(st.ability * 78 + b * 30)), prog: Math.min(100, Math.round(st.ability * 82 + c * 22)) };
    }
    if (e.score != null) return { score: e.score, att: e.att, prev: null, asg: null, prog: null };
    if (e.ability == null) return { score: null, att: null, prev: null, asg: null, prog: null };
    const score = Math.round(Math.max(30, Math.min(98, (e.ability + (a - 0.5) * 0.08) * 100)) * 10) / 10;
    return { score, att: Math.min(99, Math.round(77 + e.ability * 20 + b * 4)), prev: Math.round((score + (c - 0.45) * 14) * 10) / 10, asg: Math.min(100, Math.round(e.ability * 78 + b * 30)), prog: Math.min(100, Math.round(e.ability * 82 + c * 22)) };
  }
  const avg = l => { const v = l.filter(x => x != null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : null; };

  /* ---- Fees: read from the fee module for C11, sample data elsewhere ---- */
  const FEES = { 'Pre-Primary': 68000, Primary: 84000, Middle: 96000, Secondary: 108000, 'Senior Secondary': 124000 };
  function fees(sid) {
    const e = currentOf(sid); if (!e) return { status: 'Paid', due: 0, paid: 0, expected: 0 };
    const f = e.campus === MAIN && DB.fees.find(x => x.studentId === sid);
    if (f) { const x = S().feePayments[sid] || 0; return { status: x ? 'Paid' : f.status, due: x ? 0 : f.due, paid: f.paid + x, expected: f.annual * 0.75 }; }
    if (e.ability == null) return { status: 'Paid', due: 0, paid: 0, expected: 0 };
    const annual = FEES[DB.gradeById[e.grade].band], r = DB.seeded(num(sid) * 7 + 1)(), q = r < 0.8 ? 3 : r < 0.93 ? 2 : 1;
    return { status: ['', 'Overdue', 'Due', 'Paid'][q], due: annual / 4 * (3 - q), paid: annual / 4 * q, expected: annual * 0.75 };
  }

  /* ---- Attendance registers ---- */
  const regKey = (cid, cls, date) => cid === MAIN ? cls + '|' + date : cid + ':' + cls + '|' + date;
  const roster = (cid, cls) => (memo('roster|' + cid, () => groupBy(activeIn([cid]), classOf)).get(cls) || []).slice().sort((a, b) => a.roll - b.roll);
  function register(cid, cls, date) {
    const saved = S().attendanceEdits[regKey(cid, cls, date)], list = roster(cid, cls);
    const h = [...(cid + cls)].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7) >>> 0;
    // The demo teacher has not taken today's register yet, so that a demo can show it reaching the parents and the Principal
    const own = cid === MAIN && DB.demo.teacher && (DB.sections.find(s => s.id === cls) || {}).classTeacher === DB.demo.teacher;
    const submitted = saved ? true : date < TODAY ? true : h % 11 !== 0 && !own;
    const r = DB.seeded(h + +date.slice(8) + (date.slice(0, 7) === TODAY.slice(0, 7) ? 0 : +date.slice(5, 7) * 97)); const marks = {};
    list.forEach(e => { const x = r(); marks[e.student] = saved && saved[e.student] ? saved[e.student] : saved ? 'P' : date >= TODAY && leaveOn(e.student, date) ? 'A' : x < 0.045 ? 'A' : x < 0.06 ? 'L' : 'P'; });
    return { submitted, marks, list };
  }
  // Older registers are locked. The number of days is an attendance policy.
  const registerOpen = (cid, date) => date >= addDays(TODAY, -setting('attEdit', cid).value);
  function submitRegister(cid, cls, date, marks) {
    return tx(() => { need(can('attendance', 'M', cid)); need(date <= TODAY, 'A register cannot be submitted for a future date.'); need(registerOpen(cid, date), 'This register is locked. The policy allows changes for ' + setting('attEdit', cid).value + ' days.');
      const before = register(cid, cls, date), was = before.submitted && S().attendanceEdits[regKey(cid, cls, date)] ? before.marks : {}; S().attendanceEdits[regKey(cid, cls, date)] = Object.assign({}, marks); version++;
      // Absent without approved leave, and not already told
      const ab = setting('attNotify', cid).value !== 'Yes' ? [] : Object.keys(marks).filter(k => marks[k] === 'A' && was[k] !== 'A' && !leaveOn(k, date)); ab.forEach(s => notify(s, 'Attendance', 'was marked absent on ' + dmy(date)));
      audit('Submitted attendance', cls + ' · ' + date, { campus: cid }); return ab.length; });
  }
  const sectionsOf = cid => all('sections', s => s.campus === cid).sort((a, b) => DB.gradeById[a.grade].order - DB.gradeById[b.grade].order || (a.name < b.name ? -1 : 1));
  const secClass = s => s.grade + '-' + s.name;
  // Every day this year the student was absent or late at the present campus, newest first. out.days counts the school days.
  function absences(sid) {
    const e = currentOf(sid); if (!e || !accessTo(sid)) return [];
    const out = Object.assign([], { days: 0 }), first = yearStart(YEAR) > e.start ? yearStart(YEAR) : e.start, cls = classOf(e), leave = all('leave', l => l.student === sid && l.status === 'Approved'), off = new Set(e.campus === MAIN && window.ERP ? ERP.db().holidays.map(h => h.date) : []);
    // Three demonstration students have a daily calendar, which their parents see
    const daily = e.campus === MAIN && DB.dailyAttendance[sid] ? new Map(DB.dailyAttendance[sid].map(d => [d.date, d.status])) : null;
    for (let d = TODAY; d >= first; d = addDays(d, -1)) {
      if (new Date(d + 'T00:00').getDay() === 0 || off.has(d)) continue;
      const saved = S().attendanceEdits[regKey(e.campus, cls, d)], r = !saved && daily && daily.has(d) ? { submitted: true, marks: { [sid]: daily.get(d) } } : register(e.campus, cls, d), v = r.submitted ? r.marks[sid] : null; if (v && v !== 'H') out.days++;
      if (v === 'A' || v === 'L') out.push({ date: d, status: v, leave: v === 'A' && leave.some(l => l.from <= d && l.to >= d) });
    }
    return out;
  }
  function today(ids) {
    return memo('today|' + ids.join(), () => { let present = 0, total = 0, pending = 0, sections = 0; ids.forEach(c => sectionsOf(c).forEach(s => { const r = register(c, secClass(s), TODAY); if (!r.list.length) return; sections++; if (!r.submitted) { pending++; return; } total += r.list.length; present += Object.values(r.marks).filter(m => m !== 'A').length; })); return { present, total, pending, sections, pct: total ? Math.round(present / total * 1000) / 10 : null }; });
  }

  /* ============================ Settings with inheritance ============================ */
  const settingRow = (level, owner, key) => get('settings', level + ':' + owner + ':' + key);
  function setting(key, cid) {
    const d = SETTINGS.find(s => s.key === key); let v = { value: d.def, from: 'Default', locked: false };
    const chain = [['org', 'ORG', 'Organization']]; if (cid) chain.push(['school', campus(cid).school, 'School'], ['campus', cid, 'Campus']);
    for (const [l, o, n] of chain) { const r = settingRow(l, o, key); if (r) { v = { value: r.value, from: n, locked: r.locked }; if (r.locked) break; } }
    return v;
  }
  const lockAbove = (level, owner, key) => { const o = settingRow('org', 'ORG', key); if (level !== 'org' && o && o.locked) return 'Organization'; if (level === 'campus') { const s = settingRow('school', campus(owner).school, key); if (s && s.locked) return 'School'; } return null; };
  const canSet = (level, owner) => level === 'org' ? can('policies', 'M', null, 'org') : level === 'school' ? allCampuses().filter(c => c.school === owner).some(c => can('policies', 'M', c.id)) && scopeType() !== 'campus' : can('policies', 'M', owner) || can('academics', 'M', owner);
  function setSetting(level, owner, key, value, locked) {
    return tx(() => { need(canSet(level, owner)); const l = lockAbove(level, owner, key); need(!l, 'This setting is locked at ' + l + ' level.');
      const d = SETTINGS.find(s => s.key === key); if (d.type === 'number') { const lo = d.min || 0, hi = d.max || 100; need(String(value == null ? '' : value).trim() !== '' && +value >= lo && +value <= hi && (d.group !== 'Attendance' || Number.isInteger(+value)), `Enter a ${d.group === 'Attendance' ? 'whole ' : ''}number from ${lo} to ${hi}.`); value = +value; } else need(d.type.includes(value), 'Choose one of the listed values.');
      const id = level + ':' + owner + ':' + key, old = get('settings', id); put('settings', { id, level, owner, key, value, locked: !!locked && level !== 'campus' });
      audit('Changed setting', d.label, { old: old && old.value, now: value + (locked ? ' (locked)' : ''), campus: level === 'campus' ? owner : null }); });
  }
  const overriders = key => all('settings', s => s.key === key && s.level !== 'org');

  /* ============================ Organization ============================ */
  function saveSchool(d) {
    return tx(() => { need(can('schools', 'M')); need(d.name && d.code && d.board, 'Enter the name, code and board.'); need(d.grades && d.grades.length, 'Choose at least one grade.');
      need(!all('schools', s => s.id !== d.id && s.code.toLowerCase() === d.code.toLowerCase()).length, 'Another school already uses this code.');
      if (d.id) { const old = school(d.id); const used = active().filter(e => campus(e.campus).school === d.id && !d.grades.includes(e.grade)); need(!used.length, 'A grade with active students cannot be removed.'); audit('Updated school', d.name, { old: old.name + ' · ' + old.board, now: d.name + ' · ' + d.board }); return patch('schools', d.id, d); }
      const id = 'S' + nextNo('school', 101); const s = put('schools', { id, code: d.code, name: d.name, board: d.board, color: d.color || '#7C3AED', grades: d.grades, status: 'Active' });
      [YEAR, yearShift(YEAR, 1)].forEach((y, i) => put('years', { id: id + '|' + y, school: id, year: y, reporting: y, start: yearStart(y), end: yearEnd(y), status: i ? 'Planning' : 'Current' }));
      audit('Added school', d.name); return s; });
  }
  function setSchoolStatus(id, status) { return tx(() => { need(can('schools', 'M')); if (status === 'Inactive') need(!all('campuses', c => c.school === id && c.status === 'Active').length, 'Deactivate its campuses first.'); audit(status === 'Active' ? 'Activated school' : 'Deactivated school', school(id).name); return patch('schools', id, { status }); }); }
  const canCampus = sid => assignments().some(a => LEVELS.M.includes(permOf(a, 'campuses')) && (a.scopeType === 'org' || (a.scopeType === 'school' && a.scopeId === sid)));
  function saveCampus(d) {
    return tx(() => { need(canCampus(d.school)); need(d.name && d.code, 'Enter the campus name and code.');
      need(!all('campuses', c => c.id !== d.id && c.school === d.school && c.code.toLowerCase() === d.code.toLowerCase()).length, 'Another campus in this school already uses this code.');
      if (d.id) { need(campus(d.id).school === d.school, 'A campus cannot be moved to another school.'); audit('Updated campus', d.name, { campus: d.id }); return patch('campuses', d.id, d); }
      const c = put('campuses', { id: 'C' + nextNo('campus', 101), school: d.school, code: d.code, name: d.name, city: d.city || '', address: d.address || '', status: 'Setup' }); audit('Added campus', c.name, { campus: c.id }); return c; });
  }
  const readiness = cid => { const c = campus(cid); return [['School is active', school(c.school).status === 'Active'], ['Current academic year is set', !!all('years', y => y.school === c.school && y.status === 'Current').length], ['At least one section', !!sectionsOf(cid).length], ['A Campus Admin is assigned', all('assign', a => a.role === 'campus' && a.scopeId === cid && activeOn(a)).length > 0]]; };
  function setCampusStatus(cid, status) {
    return tx(() => { const c = campus(cid); need(canCampus(c.school));
      if (status === 'Active') { const miss = readiness(cid).filter(r => !r[1]); need(!miss.length, 'Not ready: ' + miss.map(m => m[0].toLowerCase()).join(', ') + '.'); }
      else { const n = activeIn([cid]).length + all('enrol', e => e.campus === cid && e.start > TODAY).length; need(!n, `${n} students are still enrolled. Transfer or withdraw them first.`); need(!all('transfers', t => openTransfer(t) && (t.to === cid || t.from === cid)).length, 'Finish or cancel open transfers first.'); }
      audit(status === 'Active' ? 'Activated campus' : 'Deactivated campus', c.name, { campus: cid }); return patch('campuses', cid, { status }); });
  }
  function saveSection(d) {
    return tx(() => { need(can('academics', 'M', d.campus)); need(+d.capacity > 0, 'Capacity must be at least 1.');
      if (d.id) { const s = get('sections', d.id); need(+d.capacity >= roster(s.campus, secClass(s)).length, 'Capacity is below the number of students in the section.'); audit('Updated section', secClass(s), { campus: d.campus, old: s.capacity, now: +d.capacity }); return patch('sections', d.id, { capacity: +d.capacity, room: d.room || s.room, teacher: d.teacher || s.teacher }); }
      need(d.campus !== MAIN, 'Sections for this campus come from the existing Grades and Sections screen.'); need(schoolOf(d.campus).grades.includes(d.grade), 'This school does not offer that grade.'); need(/^[A-Z]$/.test(d.name), 'Use one capital letter for the section.');
      const id = d.campus + '|' + d.grade + '-' + d.name; need(!get('sections', id), 'That section already exists.'); audit('Added section', d.grade + '-' + d.name, { campus: d.campus }); return put('sections', { id, campus: d.campus, grade: d.grade, name: d.name, capacity: +d.capacity, room: d.room || '', teacher: d.teacher || '' }); });
  }
  const seats = (cid, grade) => sectionsOf(cid).filter(s => s.grade === grade).map(s => { const used = roster(cid, secClass(s)).length + all('enrol', e => e.campus === cid && e.start > TODAY && e.year === YEAR && classOf(e) === secClass(s)).length; return { section: s, used, free: s.capacity - used }; });
  function place(cid, grade, prefer) { const l = seats(cid, grade).filter(s => s.free > 0).sort((a, b) => b.free - a.free); need(l.length, `No seats are free in ${DB.gradeById[grade].label} at ${campusLabel(cid)}.`); return (l.find(s => s.section.name === prefer) || l[0]).section; }
  const nextRoll = (cid, cls) => Math.max(0, ...roster(cid, cls).map(e => e.roll)) + 1;

  /* ---- Users, roles, assignments, personal grants ---- */
  const RANK = { org: 3, school: 2, campus: 1 };
  const withinMine = (type, id) => assignments().some(a => permOf(a, 'assign') === 'M' && (a.scopeType === 'org' || (a.scopeType === 'school' && (type === 'school' ? a.scopeId === id : type === 'campus' && campus(id).school === a.scopeId)) || (a.scopeType === 'campus' && type === 'campus' && a.scopeId === id)));
  const assignableRoles = () => all('roles', r => RANK[{ org: 'org', school: 'school', campus: 'campus' }[r.level]] <= RANK[scopeType()]);
  function saveUser(d) { return tx(() => { need(can('assign', 'M')); need(d.name && /.+@.+/.test(d.email || ''), 'Enter a name and a valid email.'); need(!all('users', u => u.email.toLowerCase() === d.email.toLowerCase()).length, 'A user with this email already exists.'); need(get('roles', d.role), 'Choose a role.'); const u = put('users', { id: 'U' + nextNo('user', 1001), name: d.name, email: d.email, phone: d.phone || '', role: d.role, status: 'Active' }); assignRole(u.id, d.role, d.scopeId); return u; }); }
  function assignRole(userId, role, scopeId, start, end) {
    return tx(() => { const r = get('roles', role), type = scopeId === 'ORG' ? 'org' : get('schools', scopeId) ? 'school' : 'campus'; need(type !== 'campus' || campus(scopeId), 'Choose where the role applies.'); need(withinMine(type, scopeId), 'You can only assign roles inside your own scope.'); need(RANK[r.level] <= RANK[scopeType()], 'You cannot assign a role above your own level.'); need(r.level === type, `${r.name} must be assigned to ${{ org: 'the organization', school: 'a school', campus: 'a campus' }[r.level]}.`); need(!end || end >= (start || TODAY), 'The end date is before the start date.');
      need(!all('assign', a => a.user === userId && a.role === role && a.scopeId === scopeId && activeOn(a)).length, 'This user already has that role here.');
      const a = put('assign', { id: 'RA-' + nextNo('assign', 1001), user: userId, role, scopeType: type, scopeId, start: start || TODAY, end: end || null }); audit('Assigned role', userName(userId) + ' · ' + r.name, { campus: type === 'campus' ? scopeId : null, now: scopeName(type, scopeId) }); return a; });
  }
  function endAssignment(id) { return tx(() => { const a = get('assign', id); need(withinMine(a.scopeType, a.scopeId)); need(a.user !== uid(), 'You cannot remove your own access.'); audit('Ended role', userName(a.user) + ' · ' + get('roles', a.role).name, { campus: a.scopeType === 'campus' ? a.scopeId : null }); return patch('assign', id, { end: addDays(TODAY, -1), start: a.start > TODAY ? addDays(TODAY, -1) : a.start }); }); }
  const scopeName = (type, id) => type === 'org' ? get('org', 'ORG').name : type === 'school' ? school(id).name : schoolOf(id).name + ' · ' + campus(id).name;
  function setPerm(role, area, level) { return tx(() => { need(can('roles', 'M')); need(['-', 'S', 'V', 'A', 'M', 'G'].includes(level)); const r = get('roles', role); need(!(role === 'group' && area === 'roles'), 'The Group Admin role must keep this permission.'); need(!(['counselling', 'iep', 'govidfull'].includes(area) && role !== 'counsellor' && !['-', 'G'].includes(level)), 'Sensitive records can only be opened through a personal grant.'); audit('Changed permission', r.name + ' · ' + AREAS.find(a => a[0] === area)[1], { old: r.perms[area], now: level }); return patch('roles', role, { perms: Object.assign({}, r.perms, { [area]: level }) }); }); }
  function addRole(name, from) { return tx(() => { need(can('roles', 'M')); need(name, 'Enter a role name.'); need(!all('roles', r => r.name.toLowerCase() === name.toLowerCase()).length, 'A role with this name exists.'); const b = get('roles', from); const r = put('roles', { id: 'role' + nextNo('role', 1), name, portal: b.portal, level: b.level, perms: Object.assign({}, b.perms) }); audit('Added role', name + ' (copied from ' + b.name + ')'); return r; }); }
  function giveGrant(d) {
    return tx(() => { need(withinMine('campus', d.campus) && scopeType() !== 'campus', 'Only a Group or School Admin can give this access.'); need(d.user !== uid(), 'You cannot give this access to yourself.'); need(d.reason, 'Enter a reason.'); need(d.expires > TODAY, 'Choose an expiry date in the future.');
      const one = d.category !== 'govid'; need(!one || d.student && enrolments(d.student).some(e => e.campus === d.campus), 'Choose the student. This access covers one student at this campus.');
      const area = { counselling: 'counselling', iep: 'iep', govid: 'govidfull' }[d.category]; need(all('assign', a => a.user === d.user && activeOn(a) && covers(a, d.campus) && permOf(a, area) === 'G').length, 'This user’s role cannot be granted this kind of record.');
      const g = put('grants', { id: 'GR-' + nextNo('grant', 1), user: d.user, category: d.category, campus: d.campus, student: one ? d.student : null, reason: d.reason, expires: d.expires, by: uid(), at: TODAY, status: 'Active' }); audit('Gave sensitive access', userName(d.user) + ' · ' + d.category, { campus: d.campus, reason: d.reason, student: one ? d.student : null, cat: 'Sensitive', priv: one ? 'grant' : undefined }); return g; });
  }
  function endGrant(id) { return tx(() => { const g = get('grants', id); need(withinMine('campus', g.campus) && scopeType() !== 'campus'); audit('Removed sensitive access', userName(g.user) + ' · ' + g.category, { campus: g.campus, student: g.student || null, cat: 'Sensitive', priv: g.student ? 'grant' : undefined }); return patch('grants', id, { status: 'Ended' }); }); }

  /* ============================ Admissions ============================ */
  const phoneKey = p => (p || '').replace(/\D/g, '').slice(-10);
  const nameKey = n => n.toLowerCase().replace(/[^a-z]/g, '');
  function findMatch(d) {
    const pk = phoneKey(d.phone), byPhone = pk.length === 10 ? all('guardians', g => phoneKey(g.phone) === pk).map(g => g.id) : [];
    return all('students', s => nameKey(s.name) === nameKey(d.name) && (s.dob === d.dob || linksOf(s.id).some(l => byPhone.includes(l.guardian))))[0] || null;
  }
  // Tells campus staff only that a match exists, unless they may open the record
  function matchInfo(d) { const m = findMatch(d); return !m ? null : accessTo(m.id) ? { visible: true, id: m.id, no: m.no, name: m.name } : { visible: false }; }
  function saveApplication(d) {
    return tx(() => { const teacher = personRole() === 'teacher'; need(teacher ? d.campus === MAIN && can('students', 'V', MAIN) : can('admissions', 'M', d.campus)); need(campus(d.campus).status === 'Active', 'This campus is not active.');
      need(d.name && d.name.trim().includes(' '), 'Enter the student’s first and last name.'); need(teacher && !d.dob || d.dob && d.dob < TODAY, 'Enter a valid date of birth.'); need(schoolOf(d.campus).grades.includes(d.grade), 'This school does not offer that grade.'); if (!teacher) { need(d.gname, 'Enter the parent or guardian name.'); need(phoneKey(d.phone).length === 10, 'Enter a 10-digit phone number.'); }
      const m = findMatch(d), id = 'APP-' + pad(nextNo('apps', 101), 4);
      const a = put('apps', { id, campus: d.campus, name: d.name.trim(), gender: d.gender, dob: d.dob, grade: d.grade, house: d.house || 'Kaveri', prev: d.prev || '', gname: d.gname || '', relation: d.relation || 'Guardian', phone: d.phone || '', email: d.email || '', stage: m ? 'Match review' : 'Submitted', match: m ? m.id : null, source: teacher ? 'Request from ' + userName(uid()) : 'Campus office', at: TODAY, log: [{ at: stamp(), by: uid(), text: 'Application created' }] });
      audit('Created application', a.name + ' · ' + a.grade, { campus: d.campus }); return a; });
  }
  // A new stage restarts the waiting time and clears any reminder
  const appLog = (a, text, o) => patch('apps', a.id, Object.assign({ log: a.log.concat({ at: stamp(), by: uid(), text }) }, o && o.stage && o.stage !== a.stage ? { since: TODAY, nudge: null } : {}, o));
  const APP_OPEN = ['Match review', 'Submitted', 'Documents verified', 'Waitlisted', 'Approved'];
  const APP_OWNER = { 'Match review': 'Group or School Admin', Submitted: 'Campus office', 'Documents verified': 'Principal', Waitlisted: 'Principal', Approved: 'Campus office' };
  const APP_DOCS = [['birth', 'Birth certificate', 0], ['photo', 'Photograph', 0], ['address', 'Address proof', 0], ['report', 'Previous report card', 3], ['tc', 'Transfer certificate (previous school)', 3]];
  // The last two documents are only required from Class II upwards
  function appDocs(a) {
    const old = !a.docs && !['Submitted', 'Match review'].includes(a.stage); // applications saved before the checklist existed
    return APP_DOCS.map(([key, type, from]) => Object.assign({ key, type, required: DB.gradeById[a.grade].order >= from, status: old ? 'Verified' : 'Not received' }, (a.docs || {})[key]));
  }
  const appDocsLeft = a => appDocs(a).filter(d => d.required && d.status !== 'Verified');
  // Approved applicants and accepted transfers hold a seat until the student arrives
  function admSeats(cid, grade) { const l = seats(cid, grade), sum = f => l.reduce((n, x) => n + f(x), 0), held = all('apps', a => a.campus === cid && a.grade === grade && a.stage === 'Approved').length + all('transfers', t => t.to === cid && t.grade === grade && openTransfer(t) && t.steps.some(s => s.key === 'destination')).length; return { sections: l.length, capacity: sum(x => x.section.capacity), used: sum(x => x.used), held, free: Math.max(0, sum(x => Math.max(0, x.free)) - held) }; }
  const inQueue = (cid, grade) => all('apps', a => a.campus === cid && a.grade === grade && a.stage === 'Waitlisted').sort((a, b) => (a.since || a.at) + a.id < (b.since || b.at) + b.id ? -1 : 1);
  const queueAhead = a => { const q = inQueue(a.campus, a.grade), i = q.findIndex(x => x.id === a.id); return i < 0 ? q.length : i; };
  function appInfo(a) { const open = APP_OPEN.includes(a.stage), days = Math.round((Date.parse(TODAY) - Date.parse(a.since || a.at)) / 864e5), limit = setting('admDays', a.campus).value; return { open, days, limit, late: open && a.stage !== 'Waitlisted' && days > limit, owner: APP_OWNER[a.stage] || null }; }
  const appTurn = a => a.stage === 'Match review' ? canResolveMatch(a) : ['Submitted', 'Approved'].includes(a.stage) ? can('admissions', 'M', a.campus) : ['Documents verified', 'Waitlisted'].includes(a.stage) && can('admissions', 'A', a.campus);
  function setAppDoc(id, key, status, o) {
    return tx(() => { const a = get('apps', id); need(can('admissions', 'M', a.campus)); need(a.stage === 'Submitted', 'Documents can only be changed while the campus office is checking them.'); const d = appDocs(a).find(x => x.key === key); need(d && ['Received', 'Verified', 'Not accepted'].includes(status)); o = o || {};
      if (status === 'Verified') need(d.status === 'Received', 'Record the document as received first.'); if (status === 'Not accepted') need(o.reason, 'Enter a reason.');
      audit('Application document: ' + status.toLowerCase(), a.name + ' · ' + d.type, { campus: a.campus, reason: o.reason });
      return appLog(a, d.type + ': ' + status.toLowerCase() + (o.reason ? ' (' + o.reason + ')' : ''), { docs: Object.assign({}, a.docs, { [key]: { status, file: o.file || (status === 'Received' ? '' : d.file) || '', reason: o.reason || '', at: TODAY } }) }); });
  }
  function sendBackApplication(id, reason) { return tx(() => { const a = get('apps', id); need(can('admissions', 'A', a.campus)); need(['Documents verified', 'Waitlisted'].includes(a.stage), 'This application is not waiting for a decision.'); need(reason, 'Enter a reason.'); audit('Sent application back', a.name, { campus: a.campus, reason }); return appLog(a, 'Sent back to the campus office: ' + reason, { stage: 'Submitted', docs: Object.fromEntries(appDocs(a).filter(d => d.status !== 'Not received').map(d => [d.key, { status: d.status, file: d.file || '', reason: d.reason || '', at: d.at || TODAY }])) }); }); }
  function waitlistApplication(id) { return tx(() => { const a = get('apps', id); need(can('admissions', 'A', a.campus)); need(a.stage === 'Documents verified', 'Documents must be verified before a decision.'); need(!admSeats(a.campus, a.grade).free, 'Seats are free in this grade, so the application can be approved.'); audit('Put application on waiting list', a.name + ' · ' + a.grade, { campus: a.campus }); return appLog(a, 'Added to the waiting list', { stage: 'Waitlisted' }); }); }
  // A Group or School Admin can offer a seat at another campus they cover. That campus then makes its own decision.
  const canRedirect = a => scopeType() !== 'campus' && can('admissions', 'V', a.campus) && ['Submitted', 'Documents verified', 'Waitlisted'].includes(a.stage);
  const redirectOptions = a => scopeCampuses('admissions', 'V').filter(c => c.id !== a.campus && c.status === 'Active' && school(c.school).grades.includes(a.grade)).map(c => ({ campus: c, free: admSeats(c.id, a.grade).free, sameSchool: c.school === campus(a.campus).school })).filter(x => x.free > 0).sort((x, y) => y.sameSchool - x.sameSchool || y.free - x.free);
  function redirectApplication(id, to, reason) {
    return tx(() => { const a = get('apps', id); need(canRedirect(a), 'Only a Group or School Admin can offer another campus.'); need(redirectOptions(a).some(x => x.campus.id === to), 'That campus has no free seat in this grade.'); need(reason, 'Enter a reason.'); const st = a.studentId && currentOf(a.studentId); need(!st, 'This student is already enrolled.');
      audit('Moved application to another campus', a.name, { campus: a.campus, old: campusLabel(a.campus), now: campusLabel(to), reason }); return appLog(a, 'Moved from ' + campusLabel(a.campus) + ' to ' + campusLabel(to) + ': ' + reason, { campus: to, since: TODAY, nudge: null, docs: a.docs || Object.fromEntries(appDocs(a).filter(d => d.status !== 'Not received').map(d => [d.key, { status: d.status, file: '', reason: '', at: TODAY }])), stage: a.stage === 'Waitlisted' ? 'Documents verified' : a.stage }); });
  }
  const canNudge = a => scopeType() !== 'campus' && can('admissions', 'V', a.campus) && APP_OPEN.includes(a.stage) && a.stage !== 'Match review';
  function nudgeApplication(id, text) { return tx(() => { const a = get('apps', id); need(canNudge(a)); audit('Sent application reminder', a.name, { campus: a.campus }); return appLog(a, 'Reminder to ' + APP_OWNER[a.stage] + (text ? ': ' + text : ''), { nudge: { by: uid(), at: TODAY, text: text || '' } }); }); }
  function noteApplication(id, text) { return tx(() => { const a = get('apps', id); need(can('admissions', 'V', a.campus)); need(text && text.trim(), 'Enter a note.'); return appLog(a, 'Note: ' + text.trim()); }); }
  function withdrawApplication(id, reason) { return tx(() => { const a = get('apps', id); need(can('admissions', 'M', a.campus)); need(APP_OPEN.includes(a.stage), 'This application is already closed.'); need(reason, 'Enter a reason.'); audit('Withdrew application', a.name, { campus: a.campus, reason }); return appLog(a, 'Withdrawn by the family: ' + reason, { stage: 'Withdrawn' }); }); }
  function reopenApplication(id, reason) {
    return tx(() => { const a = get('apps', id); need(['Rejected', 'Withdrawn'].includes(a.stage), 'Only a rejected or withdrawn application can be reopened.'); need(can('admissions', a.stage === 'Rejected' ? 'A' : 'M', a.campus)); need(reason, 'Enter a reason.'); const m = a.studentId ? null : findMatch(a);
      audit('Reopened application', a.name, { campus: a.campus, reason }); return appLog(a, 'Reopened: ' + reason, m ? { stage: 'Match review', match: m.id } : { stage: 'Submitted', match: null }); });
  }
  const canResolveMatch = a => a.stage === 'Match review' && accessTo(a.match) === 'full' && can('admissions', 'V', a.campus);
  function resolveMatch(id, same) {
    return tx(() => { const a = get('apps', id); need(canResolveMatch(a), 'Someone whose access covers both campuses must review this match.');
      if (!same) { audit('Rejected student match', a.name, { campus: a.campus }); return appLog(a, 'Checked: a different student', { stage: 'Submitted', match: null }); }
      audit('Confirmed student match', a.name, { campus: a.campus, student: a.match }); const cur = currentOf(a.match);
      if (cur) { need(cur.campus !== a.campus, 'This student is already enrolled at this campus.'); need(!openMove(a.match), 'This student already has an open transfer or withdrawal.'); const t = put('transfers', { id: 'TR-' + pad(nextNo('transfer', 1001), 4), student: a.match, from: cur.campus, to: a.campus, grade: cur.grade, reason: 'Applied at another campus in the group', effective: TODAY, status: 'Requested', by: uid(), at: TODAY, fromEnrol: cur.id, toEnrol: null, steps: [], snapshot: { name: get('students', a.match).name } }); return appLog(a, 'Existing student found. Continued as transfer ' + t.id, { stage: 'Closed' }); }
      return appLog(a, 'Existing student record will be reused', { stage: 'Submitted', studentId: a.match, match: null }); });
  }
  function completeApplication(id, d) { return tx(() => { const a = get('apps', id); need(can('admissions', 'M', a.campus)); need(['Submitted', 'Match review'].includes(a.stage)); need(d.dob && d.dob < TODAY, 'Enter a valid date of birth.'); need(d.gname && phoneKey(d.phone).length === 10, 'Enter the guardian name and a 10-digit phone number.'); const next = Object.assign({}, a, d), m = a.studentId || a.stage === 'Match review' ? null : findMatch(next); return appLog(a, 'Details updated', Object.assign({}, d, m ? { stage: 'Match review', match: m.id } : {})); }); }
  function verifyApplication(id) { return tx(() => { const a = get('apps', id); need(can('admissions', 'M', a.campus)); need(a.stage === 'Submitted', 'This application is not waiting for a document check.'); need(a.dob && a.gname && phoneKey(a.phone).length === 10, 'Add the date of birth and the guardian’s name and phone first.'); const left = setting('docsNeeded', a.campus).value === 'No' ? [] : appDocsLeft(a); need(!left.length, 'Still to verify: ' + left.map(d => d.type.toLowerCase()).join(', ') + '.'); audit('Verified application documents', a.name, { campus: a.campus }); return appLog(a, 'Documents verified', { stage: 'Documents verified' }); }); }
  function decideApplication(id, ok, note) {
    return tx(() => { const a = get('apps', id); need(can('admissions', 'A', a.campus)); need(['Documents verified', 'Waitlisted'].includes(a.stage) || (a.stage === 'Submitted' && (!ok || setting('docsNeeded', a.campus).value === 'No')), 'Documents must be verified before a decision.'); if (ok) { need(admSeats(a.campus, a.grade).free > 0, `No seats are free in ${DB.gradeById[a.grade].label} at ${campusLabel(a.campus)}. Any that are left are held for approved applicants and transfers.`); const n = queueAhead(a); need(!n || note, `${n} ${n === 1 ? 'applicant is' : 'applicants are'} ahead on the waiting list. Enter a reason to approve this one first.`); } else need(note, 'Enter a reason.'); audit(ok ? 'Approved application' : 'Rejected application', a.name, { campus: a.campus, reason: note }); return appLog(a, (ok ? 'Approved' : 'Rejected') + (note ? ': ' + note : ''), { stage: ok ? 'Approved' : 'Rejected' }); });
  }
  const guardianMatch = a => all('guardians', g => g.verified && phoneKey(g.phone) === phoneKey(a.phone))[0] || null;
  // useExisting: the parent has confirmed with a one-time code
  function enrolApplication(id, useExisting, section) {
    return tx(() => { const a = get('apps', id); need(can('admissions', 'M', a.campus) && can('enrolment', 'M', a.campus)); need(a.stage === 'Approved', 'The application must be approved first.');
      const sec = place(a.campus, a.grade, section); need(!section || sec.name === section, 'That section is full. Choose another one.'); let sid = a.studentId;
      if (sid) need(!currentOf(sid) && !upcomingOf(sid), 'This student is already enrolled.');
      else { const n = nextNo('student', 5001); sid = 'STU' + n; put('students', { id: sid, no: 'STU-' + pad(n, 6), name: a.name, gender: a.gender, dob: a.dob, house: a.house, blood: '', address: '', services: [] }); }
      const g = guardianMatch(a); if (g) need(useExisting, 'A parent account already uses this phone number. Ask the parent to confirm the link with a one-time code.');
      const gid = g ? g.id : 'P' + nextNo('guardian', 7001); if (!g) put('guardians', { id: gid, name: a.gname, phone: a.phone, email: a.email, occupation: '', language: 'English', portal: 'Invited', verified: false });
      if (!get('links', gid + '|' + sid)) put('links', { id: gid + '|' + sid, guardian: gid, student: sid, relation: a.relation, primary: !linksOf(sid).some(l => l.primary), rights: { view: true, consent: true, messages: true, fees: true, pickup: true }, start: TODAY, end: null });
      const e = openEnrolment(sid, a.campus, a.grade, sec.name, TODAY, { isNew: true }); audit('Enrolled student', a.name + ' · ' + classOf(e), { campus: a.campus, student: sid });
      const have = all('docs', d => d.student === sid).map(d => d.type); if (a.docs) appDocs(a).filter(d => d.status === 'Verified' && !have.includes(d.type)).forEach(d => put('docs', { id: 'DOC-' + nextNo('doc', 1), student: sid, type: d.type, file: d.file || 'Original checked at the office', status: 'Verified', expiry: null, at: d.at || TODAY }));
      appLog(a, 'Enrolled in ' + classOf(e), { stage: 'Enrolled', studentId: sid }); return get('students', sid); });
  }
  function openEnrolment(sid, cid, grade, section, start, o) {
    const year = (o && o.year) || YEAR, end = (o && o.end) || null; const from = start, to = end || '9999-12-31';
    need(!enrolments(sid).some(e => e.start <= to && (e.end || '9999-12-31') >= from), 'This student already has an enrolment in that period.');
    need(campus(cid).status === 'Active', 'The campus is not active.'); if (section) need(get('sections', cid + '|' + grade + '-' + section), 'That section does not exist.');
    return put('enrol', Object.assign({ id: 'EN-' + nextNo('enrol', 1), student: sid, school: campus(cid).school, campus: cid, year, grade, section, roll: section && start <= TODAY ? nextRoll(cid, grade + '-' + section) : null, start, end: null, outcome: null }, o || {}));
  }
  function changeSection(sid, name) { return tx(() => { const e = currentOf(sid); need(e && can('enrolment', 'M', e.campus)); const s = seats(e.campus, e.grade).find(x => x.section.name === name); need(s, 'That section does not exist.'); need(name !== e.section, 'The student is already in this section.'); need(s.free > 0, 'That section is full.'); audit('Changed section', get('students', sid).name, { campus: e.campus, student: sid, old: classOf(e), now: e.grade + '-' + name }); return patch('enrol', e.id, { section: name, roll: nextRoll(e.campus, e.grade + '-' + name) }); }); }
  function editStudent(sid, d) { return tx(() => { need(accessTo(sid) === 'full' && can('students', 'M', homeCampus(sid))); need(d.name && d.name.trim().includes(' '), 'Enter the first and last name.'); need(!d.dob || d.dob < TODAY, 'Enter a valid date of birth.'); const o = get('students', sid); const ch = Object.keys(d).filter(k => JSON.stringify(d[k]) !== JSON.stringify(o[k])); if (!ch.length) return o; audit('Updated student profile', o.name, { campus: homeCampus(sid), student: sid, old: ch.map(k => k + ': ' + o[k]).join('; '), now: ch.map(k => k + ': ' + d[k]).join('; ') }); return patch('students', sid, d); }); }

  /* ---- Guardians ---- */
  function addGuardian(sid, d, confirmed) {
    return tx(() => { const cid = homeCampus(sid); need(can('guardians', 'M', cid)); need(d.name && phoneKey(d.phone).length === 10, 'Enter a name and a 10-digit phone number.'); const m = guardianMatch(d); if (m) need(confirmed, 'A parent account already uses this phone number. Ask the parent to confirm the link with a one-time code.'); const gid = m ? m.id : 'P' + nextNo('guardian', 7001); need(!linksOf(sid).some(l => l.guardian === gid), 'This guardian is already linked.');
      if (!m) put('guardians', { id: gid, name: d.name, phone: d.phone, email: d.email || '', occupation: '', language: d.language || 'English', portal: 'Invited', verified: false }); put('links', { id: gid + '|' + sid, guardian: gid, student: sid, relation: d.relation, primary: false, rights: { view: true, consent: false, messages: true, fees: false, pickup: false }, start: TODAY, end: null }); audit('Linked guardian', d.name + ' → ' + get('students', sid).name, { campus: cid, student: sid }); return gid; });
  }
  function setRights(linkId, rights, reason) { return tx(() => { const l = get('links', linkId), cid = homeCampus(l.student); need(can('guardians', 'M', cid)); need(reason, 'Enter a reason for the change.'); if (!rights.consent) need(linksOf(l.student).some(x => x.id !== linkId && x.rights.consent), 'At least one guardian must be able to give consent.'); audit('Changed guardian rights', userName(l.guardian) + ' → ' + get('students', l.student).name, { campus: cid, student: l.student, reason, old: Object.keys(l.rights).filter(k => l.rights[k]).join(', '), now: Object.keys(rights).filter(k => rights[k]).join(', ') || 'none' }); return patch('links', linkId, { rights }); }); }

  /* ============================ Transfers and withdrawals ============================ */
  const openTransfer = t => !['Completed', 'Rejected', 'Cancelled'].includes(t.status);
  const openMove = sid => all('transfers', t => t.student === sid && openTransfer(t))[0] || all('withdrawals', w => w.student === sid && openTransfer(w))[0] || null;
  const crossSchool = t => campus(t.from).school !== campus(t.to).school;
  const stepsFor = t => [['source', 'Source campus approval', t.from, 'A', 'campus'], ['destination', 'Destination campus review', t.to, 'M', 'campus']].concat(crossSchool(t) ? [['schoolFrom', 'Source school approval', t.from, 'A', 'school'], ['schoolTo', 'Destination school approval', t.to, 'A', 'school']] : [], [['clearance', 'Clearance and dues', t.from, 'M', 'campus']]).map(s => ({ key: s[0], label: s[1], campus: s[2], level: s[3], scope: s[4], done: t.steps.find(x => x.key === s[0]) }));
  const nextStep = t => openTransfer(t) && t.status !== 'Scheduled' ? stepsFor(t).find(s => !s.done) || null : null;
  const canStep = t => { const s = nextStep(t); return !!s && can('transfers', s.level, s.campus, s.scope); };
  const seesMove = (from, to) => can('transfers', 'V', from) || (to && can('transfers', 'V', to));
  const transferList = () => { const ids = viewCampuses('transfers', 'V').map(c => c.id); return all('transfers', t => ids.includes(t.from) || ids.includes(t.to)).sort((a, b) => a.at < b.at ? 1 : -1); };
  /* Who has the next step on a transfer or withdrawal, and how long it has waited */
  const nextMove = m => m.to ? nextStep(m) : m.status === 'Requested' ? { key: 'approval', campus: m.campus, level: 'A', scope: 'campus' } : null;
  const moveTurn = m => { const s = nextMove(m); return !!s && can('transfers', s.level, s.campus, s.scope); };
  function moveInfo(m) {
    const s = nextMove(m), last = m.steps[m.steps.length - 1], days = Math.round((Date.parse(TODAY) - Date.parse(last ? last.at : m.at)) / 864e5), limit = setting('moveDays', s ? s.campus : m.from || m.campus).value;
    const owner = !s ? null : s.scope === 'school' ? 'School Admin, ' + schoolOf(s.campus).code : (s.level === 'A' ? 'Principal, ' : 'Campus office, ') + campusLabel(s.campus);
    const people = s ? [...new Set(all('assign', a => activeOn(a) && a.scopeType === s.scope && covers(a, s.campus) && LEVELS[s.level].includes(permOf(a, 'transfers'))).map(a => userName(a.user)))] : [];
    return { open: openTransfer(m), step: s && s.key, days, limit, late: !!s && days > limit, owner, people };
  }
  const canNudgeMove = m => scopeType() !== 'campus' && !!nextMove(m) && !moveTurn(m) && seesMove(m.from || m.campus, m.to);
  function nudgeMove(id, text) { return tx(() => { const table = get('transfers', id) ? 'transfers' : 'withdrawals', m = get(table, id); need(m && canNudgeMove(m)); audit(m.to ? 'Sent transfer reminder' : 'Sent withdrawal reminder', userName(m.student), { campus: m.from || m.campus, student: m.student }); return patch(table, id, { nudge: { by: uid(), at: TODAY, text: text || '' } }); }); }
  const transfer = id => { const t = get('transfers', id); return t && seesMove(t.from, t.to) ? t : null; };
  function requestTransfer(d) {
    return tx(() => { const e = currentOf(d.student); need(e && can('transfers', 'M', e.campus), 'Student not found.'); const c = campus(d.to); need(c && c.status === 'Active', 'Choose an active campus.'); need(d.to !== e.campus, 'Choose a different campus.'); need(d.reason, 'Enter a reason.'); need(d.effective >= TODAY && d.effective > e.start, 'The effective date must be today or later.'); need(d.effective <= yearEnd(YEAR), 'The effective date must be in this academic year.'); need(school(c.school).grades.includes(e.grade), `${school(c.school).name} does not offer ${DB.gradeById[e.grade].label}.`); need(!openMove(d.student), 'This student already has an open transfer or withdrawal.');
      const st = get('students', d.student), t = put('transfers', { id: 'TR-' + pad(nextNo('transfer', 1001), 4), student: d.student, from: e.campus, to: d.to, grade: e.grade, reason: d.reason, effective: d.effective, status: 'Requested', by: uid(), at: TODAY, fromEnrol: e.id, toEnrol: null, steps: [], snapshot: { name: st.name } }); audit('Requested transfer', st.name + ' → ' + scopeName('campus', d.to), { campus: e.campus, student: d.student, reason: d.reason }); return t; });
  }
  const STATUS = { source: 'Approved by source', destination: 'Accepted by destination', schoolFrom: 'Accepted by destination', schoolTo: 'Accepted by destination', clearance: 'Scheduled' };
  function decideTransfer(id, ok, note) {
    return tx(() => { const t = get('transfers', id), s = nextStep(t); need(s && canStep(t)); if (!ok) need(note, 'Enter a reason.'); if (ok && s.key === 'destination') need(admSeats(t.to, t.grade).free > 0, `No seats are free in ${DB.gradeById[t.grade].label} at ${campusLabel(t.to)}. Any that are left are held for approved applicants and transfers.`);
      if (ok && s.key === 'clearance') { const due = fees(t.student).due; need(!due || (crossSchool(t) && HS_RTE.includes(t.grade)) || setting('dues', t.from).value !== 'Block', 'Unpaid dues block this transfer. The amount must be cleared first.'); }
      const steps = t.steps.concat({ key: s.key, decision: ok ? 'Approved' : 'Rejected', user: uid(), at: TODAY, note: note || '' }); audit(ok ? 'Approved transfer step' : 'Rejected transfer', t.snapshot.name + ' · ' + s.label, { campus: s.campus, student: t.student, reason: note });
      const n = patch('transfers', id, { steps, nudge: null, status: ok ? STATUS[s.key] : 'Rejected' }); return n.status === 'Scheduled' && n.effective <= TODAY ? completeTransfer(id) : n; });
  }
  function cancelTransfer(id, note) { return tx(() => { const t = get('transfers', id); need(openTransfer(t) && can('transfers', 'M', t.from)); need(note, 'Enter a reason.'); audit('Cancelled transfer', t.snapshot.name, { campus: t.from, student: t.student, reason: note }); return patch('transfers', id, { status: 'Cancelled', cancelNote: note }); }); }
  // Runs on the effective date. "simulate" lets the demo run a future transfer now.
  function completeTransfer(id, simulate) {
    return tx(() => { const t = get('transfers', id); need(t.status === 'Scheduled', 'All steps must be finished first.'); need(can('transfers', 'M', t.from) || can('transfers', 'M', t.to) || can('transfers', 'A', t.from)); need(simulate || t.effective <= TODAY, 'The effective date has not been reached.');
      const at = t.effective > TODAY ? TODAY : t.effective, src = currentOf(t.student), st = get('students', t.student); need(src && src.id === t.fromEnrol, 'The student’s enrolment has changed since this request.'); need(at > src.start, 'The effective date is not after the current enrolment began.');
      const p = perf(src), due = fees(t.student).due; const snap = { name: st.name, class: classOf(src), house: st.house, address: st.address, guardians: linksOf(t.student).map(l => ({ name: userName(l.guardian), relation: l.relation, phone: get('guardians', l.guardian).phone })), score: p.score, att: p.att };
      patch('enrol', src.id, { end: addDays(at, -1), outcome: 'Transferred out', score: p.score, att: p.att });
      const sec = place(t.to, t.grade, src.section), dst = openEnrolment(t.student, t.to, t.grade, sec.name, at, { ability: src.ability != null ? src.ability : DB.studentById[t.student] && !DB.studentById[t.student].isNew ? DB.studentById[t.student].ability : undefined });
      const up = upcomingOf(t.student); if (up) patch('enrol', up.id, { campus: t.to, school: campus(t.to).school, section: null, roll: null });
      if (st.services.length) patch('students', t.student, { services: [] });
      if (crossSchool(t)) issueDoc('Transfer Certificate', t.student, t.from, src);
      all('flags', f => f.student === t.student && f.status !== 'Closed').forEach(f => patch('flags', f.id, { status: 'Closed', note: (f.note ? f.note + ' ' : '') + 'Closed on transfer.' }));
      audit('Completed transfer', `${st.name}: ${campusLabel(t.from)} → ${campusLabel(t.to)}`, { campus: t.from, student: t.student, old: classOf(src), now: classOf(dst) });
      return patch('transfers', id, { status: 'Completed', effective: at, toEnrol: dst.id, snapshot: snap, carried: setting('dues', t.from).value === 'Carry over' ? due : 0 }); });
  }
  const withdrawalList = () => { const ids = viewCampuses('transfers', 'V').map(c => c.id); return all('withdrawals', w => ids.includes(w.campus)).sort((a, b) => a.at < b.at ? 1 : -1); };
  function requestWithdrawal(d) { return tx(() => { const e = currentOf(d.student); need(e && can('transfers', 'M', e.campus), 'Student not found.'); need(d.reason, 'Enter a reason.'); need(d.lastDay >= e.start && d.lastDay >= addDays(TODAY, -1), 'The last day cannot be earlier than yesterday.'); need(!openMove(d.student), 'This student already has an open transfer or withdrawal.'); audit('Requested withdrawal', get('students', d.student).name, { campus: e.campus, student: d.student, reason: d.reason }); return put('withdrawals', { id: 'WD-' + pad(nextNo('withdrawal', 1001), 4), student: d.student, campus: e.campus, enrol: e.id, reason: d.reason, lastDay: d.lastDay, status: 'Requested', by: uid(), at: TODAY, steps: [] }); }); }
  function decideWithdrawal(id, ok, note) {
    return tx(() => { const w = get('withdrawals', id); need(w.status === 'Requested' && can('transfers', 'A', w.campus, 'campus')); if (!ok) { need(note, 'Enter a reason.'); audit('Rejected withdrawal', userName(w.student), { campus: w.campus, student: w.student, reason: note }); const r = patch('withdrawals', id, { status: 'Rejected', steps: [{ key: 'approval', decision: 'Rejected', user: uid(), at: TODAY, note }] }); hsLeaveReturned(w, note); return r; }
      // Classes I to VIII: the TC is never held back for unpaid fees (RTE Act). The dues stay on the fee account.
      const e = get('enrol', w.enrol), due = fees(w.student).due, free = HS_RTE.includes(e.grade); need(!due || free || setting('dues', w.campus).value !== 'Block', 'Unpaid dues block this withdrawal. The amount must be cleared first.');
      const p = perf(e); need(isCurrent(e), 'The student’s enrolment has changed since this request.'); patch('enrol', e.id, { end: w.lastDay, outcome: 'Withdrawn', score: p.score, att: p.att }); const up = upcomingOf(w.student); if (up) patch('enrol', up.id, { start: up.end || yearEnd(up.year), end: up.end || yearEnd(up.year), outcome: 'Cancelled' });
      const doc = issueDoc('Transfer Certificate', w.student, w.campus, e); hsAfterLeave(w, doc); audit('Completed withdrawal', userName(w.student), { campus: w.campus, student: w.student, reason: w.reason, now: due ? 'Dues ' + money(due) + (free ? ' stay on the fee account; the TC is not held back (Classes I to VIII)' : '') : undefined });
      return patch('withdrawals', id, { status: 'Completed', tc: doc.id, dues: due ? { amount: due, held: false, note: free ? 'Class ' + e.grade + ': the TC is not held back for unpaid fees. The dues stay on the fee account.' : '' } : null, steps: [{ key: 'approval', decision: 'Approved', user: uid(), at: TODAY, note: note || '' }] }); });
  }

  /* ============================ Promotion ============================ */
  function draftPromotion(cid, grade) {
    return tx(() => { need(can('promotion', 'M', cid)); need(!all('batches', b => b.campus === cid && b.grade === grade && b.year === YEAR && b.status !== 'Rejected').length, 'A promotion list already exists for this grade.');
      const l = activeIn([cid]).filter(e => e.grade === grade); need(l.length, 'There are no students in this grade.'); const pass = setting('passMark', cid).value, offered = schoolOf(cid).grades, last = offered[offered.length - 1] === grade;
      const items = l.map(e => { const sc = perf(e).score; return { student: e.student, enrol: e.id, score: sc, proposed: sc == null ? 'Review' : sc < pass ? 'Retain' : last ? 'Complete' : 'Promote', outcome: null, reason: '' }; }).map(i => Object.assign(i, { outcome: i.proposed })); audit('Drafted promotion list', DB.gradeById[grade].label, { campus: cid }); return put('batches', { id: 'PB-' + nextNo('batch', 1), campus: cid, grade, year: YEAR, next: yearShift(YEAR, 1), status: 'Draft', items, by: uid(), at: TODAY, steps: [] }); });
  }
  function setOutcome(id, sid, outcome, reason) { return tx(() => { const b = get('batches', id); need(b.status === 'Draft' && can('promotion', 'M', b.campus)); const it = b.items.find(i => i.student === sid); need(['Promote', 'Retain', 'Complete'].includes(outcome)); need(outcome === it.proposed || reason, 'Enter a reason for changing the proposal.'); const offered = schoolOf(b.campus).grades, last = offered[offered.length - 1] === b.grade; need(outcome !== 'Promote' || !last, 'This is the final grade. Choose Complete.'); need(outcome !== 'Complete' || last, 'Only students in the final grade can complete.'); audit('Changed promotion outcome', userName(sid), { campus: b.campus, student: sid, old: it.outcome, now: outcome, reason }); return patch('batches', id, { items: b.items.map(i => i === it ? Object.assign({}, i, { outcome, reason: reason || '' }) : i) }); }); }
  function promotionPreview(b) { const g = DB.grades[DB.gradeById[b.grade].order + 1], count = o => b.items.filter(i => i.outcome === o).length; const cap = (gr) => sectionsOf(b.campus).filter(s => s.grade === gr).reduce((a, s) => a + s.capacity, 0); return { next: g && g.id, promote: count('Promote'), retain: count('Retain'), complete: count('Complete'), review: count('Review'), seats: g ? cap(g.id) : 0, short: g ? Math.max(0, count('Promote') - cap(g.id)) : 0 }; }
  function submitPromotion(id) { return tx(() => { const b = get('batches', id), p = promotionPreview(b); need(b.status === 'Draft' && can('promotion', 'M', b.campus)); need(!p.review, `${p.review} students have no result. Decide their outcome first.`); need(!p.short, `${p.short} more seats are needed in the next grade.`); return patch('batches', id, { status: 'Submitted' }); }); }
  const promoStep = b => b.status === 'Submitted' ? 'campus' : b.status === 'Approved by Principal' ? 'school' : null;
  const canPromote = b => { const s = promoStep(b); return !!s && can('promotion', 'A', b.campus, s); };
  function decidePromotion(id, ok, note) {
    return tx(() => { const b = get('batches', id); need(canPromote(b)); if (!ok) need(note, 'Enter a reason.'); const steps = b.steps.concat({ by: uid(), at: TODAY, ok, note: note || '' }); audit(ok ? 'Approved promotion list' : 'Returned promotion list', DB.gradeById[b.grade].label, { campus: b.campus, reason: note });
      if (!ok) return patch('batches', id, { status: 'Draft', steps }); if (b.status === 'Submitted' && setting('promoSchool', b.campus).value === 'Yes') return patch('batches', id, { status: 'Approved by Principal', steps });
      b.items.forEach(i => applyOutcome(b, i)); return patch('batches', id, { status: 'Completed', steps }); });
  }
  function applyOutcome(b, i) {
    const e = currentOf(i.student); if (!e || e.id !== i.enrol) return; const p = perf(e), end = yearEnd(b.year);
    patch('enrol', e.id, { end, outcome: { Promote: 'Promoted', Retain: 'Retained', Complete: 'Completed' }[i.outcome], score: p.score, att: p.att }); if (i.outcome === 'Complete') return;
    const grade = i.outcome === 'Retain' ? e.grade : DB.grades[DB.gradeById[e.grade].order + 1].id, has = sectionsOf(e.campus).filter(s => s.grade === grade), sec = (has.find(s => s.name === e.section) || has[0] || {}).name || null; openEnrolment(i.student, e.campus, grade, sec, yearStart(b.next), { year: b.next, ability: e.ability });
  }

  /* ============================ Documents, IDs, certificates ============================ */
  function docs(sid) { return !accessTo(sid) || (!personal() && !can('documents', 'V', homeCampus(sid))) ? [] : docsRaw(sid); }
  function docsRaw(sid) {
    const n = num(sid), stored = all('docs', d => d.student === sid);
    const base = n < 5001 ? [['BC', 'Birth certificate', n % 13 === 0 ? 'Pending' : 'Verified', null], ['AD', 'Address proof', n % 7 === 0 ? 'Pending' : 'Verified', null], ['PH', 'Photograph', 'Verified', null], ['MD', 'Medical certificate', 'Verified', n % 6 === 0 ? '2026-12-31' : '2027-06-30']].map(d => ({ id: sid + '-' + d[0], student: sid, type: d[1], file: d[1].toLowerCase().replace(/ /g, '-') + '.pdf', status: d[2], expiry: d[3], at: '2026-04-05' })) : [];
    return base.filter(b => !stored.some(s => s.id === b.id)).concat(stored);
  }
  function addDoc(sid, d) { return tx(() => { need(accessTo(sid) === 'full' && can('documents', 'M', homeCampus(sid))); need(d.type && d.file, 'Choose a document type and a file.'); audit('Added document', d.type + ' · ' + userName(sid), { campus: homeCampus(sid), student: sid }); return put('docs', { id: 'DOC-' + nextNo('doc', 1), student: sid, type: d.type, file: d.file, status: 'Pending', expiry: d.expiry || null, at: TODAY }); }); }
  function verifyDoc(sid, id) { return tx(() => { need(accessTo(sid) === 'full' && can('documents', 'M', homeCampus(sid))); const d = docs(sid).find(x => x.id === id); audit('Verified document', d.type + ' · ' + userName(sid), { campus: homeCampus(sid), student: sid }); return put('docs', Object.assign({}, d, { status: 'Verified' })); }); }
  const IDTYPES = [['apaar', 'APAAR ID', 12], ['pen', 'PEN (UDISE+)', 11], ['board', 'Board registration no.', 10]];
  function rawIds(sid) { const s = get('idents', sid); const n = num(sid), e = currentOf(sid); const gen = (k, len) => { const r = DB.seeded(n * 17 + k); return Array.from({ length: len }, (_, i) => i ? Math.floor(r() * 10) : 9).join(''); }; return Object.assign(n < 5001 ? { apaar: n % 5 ? gen(1, 12) : '', pen: n % 11 ? gen(2, 11) : '', board: e && ['IX', 'X', 'XI', 'XII'].includes(e.grade) ? gen(3, 10) : '' } : { apaar: '', pen: '', board: '' }, s ? s.values : {}); }
  const mask = v => v ? '•'.repeat(v.length - 4) + v.slice(-4) : '';
  function ids(sid) { if (!accessTo(sid)) return []; const own = personal(); if (!own && !can('govid', 'V', homeCampus(sid))) return []; const v = rawIds(sid); return IDTYPES.map(t => ({ key: t[0], label: t[1], masked: mask(v[t[0]]) })); }
  const canReveal = sid => personal() ? !!accessTo(sid) : accessTo(sid) === 'full' && !!grantFor('govid', homeCampus(sid));
  function reveal(sid, key, reason) { ready(); if (!canReveal(sid)) { audit('Denied: full government ID', userName(sid), { student: sid, campus: homeCampus(sid), denied: true, cat: 'Sensitive' }); fail('You need a personal grant to see the full number.'); } need(personal() || reason, 'Enter a reason.'); audit('Viewed full government ID', key.toUpperCase() + ' · ' + userName(sid), { student: sid, campus: homeCampus(sid), reason, cat: 'Sensitive' }); return rawIds(sid)[key]; }
  function setId(sid, key, value) { return tx(() => { need(accessTo(sid) === 'full' && can('govid', 'M', homeCampus(sid))); const t = IDTYPES.find(x => x[0] === key); value = value.replace(/\s/g, ''); need(new RegExp('^\\d{' + t[2] + '}$').test(value), `${t[1]} must have ${t[2]} digits.`); need(!all('idents', x => x.id !== sid && x.values[key] === value).length, 'Another student already has this number.'); const o = get('idents', sid); put('idents', { id: sid, values: Object.assign({}, o ? o.values : {}, { [key]: value }) }); audit('Updated government ID', t[1] + ' · ' + userName(sid), { campus: homeCampus(sid), student: sid, now: mask(value), cat: 'Sensitive' }); }); }
  const token = () => { const a = new Uint8Array(16); crypto.getRandomValues(a); return [...a].map(b => b.toString(16).padStart(2, '0')).join(''); };
  function issueDoc(type, sid, cid, e) { const c = campus(cid), n = nextNo('issued', 1); return put('issued', { id: 'IS-' + n, no: school(c.school).code + '/' + c.code + '/' + TODAY.slice(0, 4) + '/' + pad(n, 5), type, student: sid, campus: cid, enrol: e.id, class: classOf(e), year: e.year, date: TODAY, by: uid(), token: token(), status: 'Valid', board: ['X', 'XII'].includes(e.grade) }); }
  const CERTS = ['Report Card', 'Consolidated Report', 'Bonafide Certificate', 'Transfer Certificate', 'Migration Certificate'];
  const issued = sid => accessTo(sid) ? all('issued', i => i.student === sid && (personal() || can('certs', 'V', i.campus))) : [];
  function issue(sid, type) { return tx(() => { const e = currentOf(sid) || enrolments(sid).slice(-1)[0]; need(accessTo(sid) && can('certs', 'M', e.campus)); need(CERTS.includes(type)); if (/Transfer|Migration/.test(type)) need(!currentOf(sid), type + 's are issued when a student leaves. Start a transfer or withdrawal first.'); const d = issueDoc(type, sid, e.campus, e); audit('Issued ' + type.toLowerCase(), d.no + ' · ' + userName(sid), { campus: e.campus, student: sid }); return d; }); }
  function revoke(id, reason) { return tx(() => { const d = get('issued', id); need(can('certs', 'M', d.campus)); need(d.status === 'Valid'); need(reason, 'Enter a reason.'); audit('Revoked document', d.no, { campus: d.campus, student: d.student, reason }); return patch('issued', id, { status: 'Revoked' }); }); }
  // Public: returns only what an outside school needs
  function verify(tk) { const d = all('issued', i => i.token === tk)[0]; if (!d) return { status: 'Not found' }; const st = get('students', d.student); const ap = d.board ? rawIds(d.student).apaar : ''; return { status: d.status, type: d.type, no: d.no, date: d.date, school: schoolOf(d.campus).name, campus: campus(d.campus).name, class: d.class, year: d.year, name: st.name.split(' ').map((w, i) => i ? w[0] + '•••' : w).join(' '), apaar: ap ? 'APAAR ID linked: ' + mask(ap) : d.board ? 'No APAAR ID linked' : null }; }

  /* ============================ Student support ============================ */
  const RULES = [['att', 'Low attendance'], ['score', 'Low marks'], ['drop', 'Falling marks'], ['asg', 'Missed assignments'], ['prog', 'Low learning progress']];
  function flagsFor(e) {
    const p = perf(e), v = k => setting(k, e.campus).value, o = []; const hit = (rule, text) => { const id = e.student + '|' + rule + '|' + e.campus; o.push(Object.assign({ id, student: e.student, campus: e.campus, rule, status: 'Open', note: '', action: '' }, get('flags', id) || {}, { text })); };
    if (p.att != null && p.att < v('attMin')) hit('att', `Attendance is ${p.att}%`); if (p.score != null && p.score < v('scoreMin')) hit('score', `Average is ${p.score}%`); if (p.prev != null && p.prev - p.score > v('dropMax')) hit('drop', `Average fell from ${p.prev}% to ${p.score}%`); if (p.asg != null && p.asg < v('asgMin')) hit('asg', `${p.asg}% of assignments completed`); if (p.prog != null && p.prog < v('progMin')) hit('prog', `Learning progress is ${p.prog}%`); return o;
  }
  const flagsIn = ids => memo('flags|' + ids.join(), () => activeIn(ids).map(e => ({ e, flags: flagsFor(e) })).filter(x => x.flags.length));
  function flagged() { const ids = viewCampuses('flags', 'V').map(c => c.id); return flagsIn(ids).filter(x => personRole() !== 'teacher' || teacherSees(x.e)); }
  const canFlag = cid => can('flags', 'M', cid) || can('flags', 'V', cid) && (['admin', 'principal'].includes(personRole()) || can('counselling', 'M', cid));
  const REFERRAL = 'Counselling referral';
  function actOnFlag(f, d) { return tx(() => { const e = currentOf(f.student); need(e && accessTo(f.student) === 'full' && canFlag(e.campus));
    // A referral is private. The warning, which other staff can read, only changes to In progress.
    if (d.action === REFERRAL) { need(d.status !== 'Closed', 'Keep the warning open until the counsellor has replied.'); refer(f.student, { reason: d.note, source: 'Early warning · ' + RULES.find(r => r[0] === f.rule)[1] }); d = Object.assign({}, d, { status: 'In progress', action: f.action === REFERRAL ? '' : f.action, note: f.note }); }
    need(d.status !== 'Closed' || d.note, 'Add a note before closing the flag.'); put('flags', { id: f.id, student: f.student, campus: e.campus, rule: f.rule, status: d.status, action: d.action || '', note: d.note || '', by: uid(), at: TODAY }); audit('Updated early warning flag', userName(f.student) + ' · ' + RULES.find(r => r[0] === f.rule)[1], { campus: e.campus, student: f.student, now: d.status }); if (d.alert) { need(setting('parentAlerts', e.campus).value === 'Yes', 'Parent alerts are turned off for this school.'); notify(f.student, 'Early warning', 'needs some extra support. Please contact the class teacher.'); } }); }

  const remedialList = () => { const ids = viewCampuses('remedial', 'V').map(c => c.id); return all('remedial', r => ids.includes(r.campus)); };
  function saveRemedial(d) { return tx(() => { need(can('remedial', 'M', d.campus)); need(d.topic && d.schedule && d.teacher, 'Enter the topic, teacher and schedule.'); need(d.students && d.students.length, 'Choose at least one student.'); need(d.students.every(s => { const e = currentOf(s); return e && e.campus === d.campus && e.grade === d.grade && accessTo(s) === 'full'; }), 'Every student must be in this grade and campus.'); const r = put('remedial', { id: 'RM-' + nextNo('remedial', 101), campus: d.campus, grade: d.grade, subject: d.subject, topic: d.topic, teacher: d.teacher, schedule: d.schedule, start: TODAY, status: 'Active', members: d.students.map(s => ({ student: s, before: Math.round(perf(currentOf(s)).score || 0), after: null })), sessions: [] }); audit('Created remedial class', d.topic, { campus: d.campus }); return r; }); }
  function remedialSession(id, date, present) { return tx(() => { const r = get('remedial', id); need(can('remedial', 'M', r.campus) && r.status === 'Active'); need(date && date <= TODAY, 'Choose a date up to today.'); need(!r.sessions.some(s => s.date === date), 'A session is already recorded for this date.'); audit('Recorded remedial session', r.topic, { campus: r.campus }); return patch('remedial', id, { sessions: r.sessions.concat({ date, present }).sort((a, b) => a.date < b.date ? -1 : 1) }); }); }
  function closeRemedial(id, after) { return tx(() => { const r = get('remedial', id); need(can('remedial', 'M', r.campus) && r.status === 'Active'); need(r.members.every(m => after[m.student] !== '' && +after[m.student] >= 0 && +after[m.student] <= 100), 'Enter a score from 0 to 100 for every student.'); audit('Completed remedial class', r.topic, { campus: r.campus }); return patch('remedial', id, { status: 'Completed', members: r.members.map(m => Object.assign({}, m, { after: +after[m.student] })) }); }); }

  /* ============================ Referral and Case Desk ============================
     Refer: staff, a parent or the student asks for help. Only the sender and the counsellor can see a referral.
     Triage: the counsellor accepts it with a level of need, sends the person elsewhere, or declines.
     Support: an accepted referral belongs to a case with sessions, meetings and tasks.
     Urgent: a checklist guides the counsellor. A person always decides the level; nothing is scored automatically.
     Close: with an outcome. The sender sees only a status and any reply. */
  const hasCounsellor = cid => all('assign', a => activeOn(a) && covers(a, cid) && permOf(a, 'counselling') === 'M').length > 0;
  const NEED = ['Low', 'Medium', 'High', 'Urgent'];
  const REDIRECT = ['Class teacher', 'Remedial classes', 'Campus office', 'Principal', 'A specialist outside school'];
  const OUTCOMES = ['Things have improved', 'No more support needed', 'Handed to a specialist', 'Family chose to stop', 'Student left the school'];
  const REF_OPEN = ['New', 'Accepted'];
  const SENDER = { teacher: 'Teacher', principal: 'Principal', admin: 'Campus office', counsellor: 'Counsellor', parent: 'Parent', student: 'Student' };
  function canRefer(sid) { const e = currentOf(sid); return !!e && accessTo(sid) === 'full' && (personal() || canFlag(e.campus)); }
  function refer(sid, d) {
    return tx(() => { const e = currentOf(sid); need(canRefer(sid)); need(d.reason && d.reason.trim(), personal() ? 'Write a few words about what is worrying you.' : 'Tell the counsellor why you are referring this student.'); need(hasCounsellor(e.campus), personal() ? 'This campus has no counsellor yet. Please talk to the class teacher or the Principal.' : 'No counsellor is assigned to this campus. Ask the School Admin to assign one.');
      need(!all('referrals', r => r.student === sid && r.campus === e.campus && r.by === uid() && REF_OPEN.includes(r.status)).length, personal() ? 'The counsellor already has your request.' : 'You have already referred this student. The counsellor has it.');
      audit('Sent counselling referral', userName(sid), { student: sid, campus: e.campus, cat: 'Sensitive' }); return put('referrals', { id: 'RF-' + nextNo('referral', 101), student: sid, campus: e.campus, by: uid(), at: TODAY, source: d.source || SENDER[personRole()] || 'Staff', reason: d.reason.trim(), urgent: !!d.urgent, status: 'New', reply: '', handledBy: null, handledAt: null }); });
  }
  const referrals = sid => all('referrals', r => can('counselling', 'M', r.campus) && !!accessTo(r.student) && (!sid || r.student === sid)).reverse();
  const inbox = () => referrals().filter(r => r.status === 'New').sort((x, y) => (y.urgent ? 1 : 0) - (x.urgent ? 1 : 0) || (x.at < y.at ? -1 : x.at > y.at ? 1 : 0));
  // What the sender may know. Never the level of need or the notes.
  const REF_LABEL = { New: 'Received', Accepted: 'In support', Redirected: 'Someone else can help', Declined: 'Not taken up', Closed: 'Closed', Withdrawn: 'Withdrawn' };
  const refView = r => ({ id: r.id, at: r.at, status: REF_LABEL[r.status], reply: (r.to ? 'Please contact: ' + r.to + '. ' : '') + r.reply });
  const myReferral = sid => { const r = all('referrals', x => x.student === sid && x.by === uid()).slice(-1)[0]; return r ? refView(r) : null; };
  const myReferrals = () => all('referrals', r => r.by === uid() && (!personal() || !!accessTo(r.student))).reverse().map(r => Object.assign(refView(r), { student: r.student, canWithdraw: r.status === 'New' }));
  function withdrawReferral(id) { return tx(() => { const r = get('referrals', id); need(r && r.by === uid()); need(r.status === 'New', 'The counsellor has already answered this request.'); audit('Withdrew counselling referral', userName(r.student), { student: r.student, campus: r.campus, cat: 'Sensitive' }); return patch('referrals', id, { status: 'Withdrawn' }); }); }
  function decideReferral(id, d) {
    return tx(() => { const r = get('referrals', id); need(r && can('counselling', 'M', r.campus) && accessTo(r.student)); need(r.status === 'New', 'This referral has already been handled.'); need(['Accepted', 'Redirected', 'Declined'].includes(d.status), 'Choose what to do.');
      let c = null;
      if (d.status === 'Accepted') { need(canSupport('counselling', r.student), 'This student has moved to another campus. Decline the referral and explain in the reply.'); need(NEED.includes(d.level), 'Choose the level of need.'); c = openCaseFor(r.student, r.campus); if (c) { if (c.level !== d.level) setNeed(c.id, d.level, 'New referral: ' + r.source); c = note(c.id, 'Referral added: ' + r.source); } else c = newCase(r.student, r.campus, d.level, r.reason, 'Referral accepted: ' + r.source); }
      else need(d.reply && d.reply.trim(), 'Write a short reply to the person who sent this.');
      need(d.status !== 'Redirected' || REDIRECT.includes(d.to), 'Choose who can help.');
      audit(d.status + ' counselling referral', userName(r.student), { student: r.student, campus: r.campus, cat: 'Sensitive' }); return patch('referrals', id, { status: d.status, to: d.status === 'Redirected' ? d.to : '', reply: d.reply || '', case: c ? c.id : null, handledBy: uid(), handledAt: TODAY }); });
  }

  /* ---- Cases: only the counsellor of the campus ---- */
  const caseFor = id => { const c = get('cases', id); return c && can('counselling', 'M', c.campus) && accessTo(c.student) ? c : null; };
  const cases = () => all('cases', c => !!caseFor(c.id));
  const openCaseFor = (sid, cid) => all('cases', c => c.student === sid && c.campus === cid && c.status === 'Open')[0] || null;
  const entry = text => ({ at: stamp(), by: uid(), text });
  const note = (id, text) => patch('cases', id, { log: get('cases', id).log.concat(entry(text)) });
  const newCase = (sid, cid, level, reason, text) => put('cases', { id: 'CS-' + nextNo('case', 101), student: sid, campus: cid, level, status: 'Open', opened: TODAY, by: uid(), reason, tasks: [], meets: [], safety: {}, alert: null, outcome: '', closeNote: '', closed: null, log: [entry(text)] });
  const caseAudit = (c, what) => audit(what + ' counselling case', userName(c.student), { student: c.student, campus: c.campus, cat: 'Sensitive' });
  // Every change to an open case goes through here
  function onCase(id, fn) { return tx(() => { const c = caseFor(id); need(c); need(c.status === 'Open', 'This case is closed. Reopen it first.'); const r = fn(c); caseAudit(c, 'Updated'); return r; }); }
  function createCase(sid, d) {
    return tx(() => { need(canSupport('counselling', sid)); const cid = homeCampus(sid), from = d.concern ? concernFor(d.concern) : null, was = openCaseFor(sid, cid); need(!d.concern || from); need(was ? from : true, 'This student already has an open case.');
      if (was) { const c = note(was.id, 'Linked to safeguarding case ' + from.id); caseAudit(c, 'Updated'); return c; }
      need(NEED.includes(d.level), 'Choose the level of need.'); need(d.reason && d.reason.trim(), 'Write why you are opening a case.'); const c = newCase(sid, cid, d.level, d.reason.trim(), from ? 'Opened from safeguarding case ' + from.id : 'Opened by the counsellor'); caseAudit(c, 'Created'); return c; });
  }
  function openCase(id) { ready(); const c = caseFor(id); if (!c) { const x = get('cases', id); if (x) audit('Denied: counselling case', userName(x.student), { student: x.student, campus: x.campus, denied: true, cat: 'Sensitive' }); return null; } caseAudit(c, 'Opened'); return c; }

  /* ---- Level of need and the urgent checklist ---- */
  const SAFETY = [['safe', 'The student is with a trusted adult and is not left alone'], ['talk', 'I have spoken with the student today'], ['lead', 'The Principal has been told'], ['family', 'The parents or guardians have been told'], ['help', 'Outside help has been arranged'], ['next', 'The next check-in is booked']];
  const safetyLeft = c => c.level === 'Urgent' ? SAFETY.filter(s => !c.safety[s[0]]) : [];
  function setNeed(id, level, why) {
    return onCase(id, c => { need(NEED.includes(level), 'Choose the level of need.'); need(level !== c.level, 'The case already has this level.'); need(why && why.trim(), 'Write why the level is changing.'); need(!safetyLeft(c).length, 'Answer every step of the urgent checklist first.');
      return patch('cases', id, Object.assign({ level, log: c.log.concat(entry('Level of need: ' + (c.level || 'not set') + ' → ' + level + '. ' + why.trim())) }, level === 'Urgent' ? { safety: {}, alert: null } : {})); });
  }
  function setSafety(id, key, d) {
    return onCase(id, c => { need(c.level === 'Urgent', 'The checklist is for urgent cases.'); const s = SAFETY.find(x => x[0] === key); need(s && ['Done', 'Not done'].includes(d.state), 'Choose an answer.'); need(d.state === 'Done' || d.note && d.note.trim(), 'Write why this step is not being done.');
      return patch('cases', id, { safety: Object.assign({}, c.safety, { [key]: { state: d.state, note: (d.note || '').trim(), by: uid(), at: stamp() } }), log: c.log.concat(entry('Checklist: ' + s[1] + ' — ' + d.state + (d.note ? '. ' + d.note.trim() : ''))) }); });
  }
  const principalsOf = cid => all('assign', a => a.role === 'principal' && a.scopeId === cid && activeOn(a)).map(a => a.user);
  function alertPrincipal(id) { return onCase(id, c => { need(c.level === 'Urgent', 'Only an urgent case can be sent to the Principal.'); need(!c.alert, 'The Principal has already been alerted.'); need(principalsOf(c.campus).length, 'No Principal is assigned to this campus.'); return patch('cases', id, { alert: { at: stamp(), by: uid(), seenBy: null, seenAt: null }, log: c.log.concat(entry('Alert sent to the Principal')) }); }); }
  // The Principal sees the student's name and that it is urgent. No reason and no notes.
  const isPrincipalAt = cid => personRole() === 'principal' && principalsOf(cid).includes(uid());
  const urgentAlerts = () => all('cases', c => c.alert && isPrincipalAt(c.campus) && (!c.alert.seenBy || c.status === 'Open' && c.level === 'Urgent')).map(c => ({ id: c.id, student: c.student, at: c.alert.at, by: c.alert.by, seenAt: c.alert.seenAt }));
  function seeAlert(id) { return tx(() => { const c = get('cases', id); need(c && c.alert && isPrincipalAt(c.campus)); need(!c.alert.seenBy, 'You have already confirmed this.'); audit('Confirmed urgent counselling alert', userName(c.student), { student: c.student, campus: c.campus, cat: 'Sensitive' }); patch('cases', id, { alert: Object.assign({}, c.alert, { seenBy: uid(), seenAt: stamp() }), safety: c.level === 'Urgent' ? Object.assign({}, c.safety, { lead: { state: 'Done', note: 'Confirmed in the app', by: uid(), at: stamp() } }) : c.safety, log: c.log.concat(entry('The Principal confirmed the alert')) }); }); }

  /* ---- Tasks and meetings ---- */
  function addTask(id, d) { return onCase(id, c => { need(d.text && d.text.trim(), 'Write the task.'); need(isDate(d.due) && d.due >= TODAY, 'Choose a due date from today.'); return patch('cases', id, { tasks: c.tasks.concat({ id: 'TK-' + nextNo('task', 101), text: d.text.trim(), due: d.due, done: null }) }); }); }
  function setTask(id, tid, how) { return onCase(id, c => { need(c.tasks.some(x => x.id === tid && !x.done)); return patch('cases', id, { tasks: how === 'remove' ? c.tasks.filter(x => x.id !== tid) : c.tasks.map(x => x.id === tid ? Object.assign({}, x, { done: TODAY }) : x), log: c.log.concat(entry((how === 'remove' ? 'Task removed: ' : 'Task done: ') + c.tasks.find(x => x.id === tid).text)) }); }); }
  const mins = v => +v.slice(0, 2) * 60 + +v.slice(3); const MEET = 30;
  function book(id, d) {
    return onCase(id, c => { need(canSupport('counselling', c.student), 'This student is no longer at your campus.'); need(isDate(d.date) && /^\d{2}:\d{2}$/.test(d.time || ''), 'Choose a date and a time.'); need(d.date + 'T' + d.time > stamp(), 'Choose a time in the future.'); need(new Date(d.date + 'T00:00Z').getUTCDay() !== 0, 'The school is closed on Sunday.'); need(mins(d.time) >= 480 && mins(d.time) <= 1050, 'Choose a time between 08:00 and 17:30.');
      const clash = all('cases').some(x => x.meets.some(m => m.status === 'Booked' && m.date === d.date && Math.abs(mins(m.time) - mins(d.time)) < MEET && (m.by === uid() || x.student === c.student))); need(!clash, 'You already have a meeting at that time. Meetings take ' + MEET + ' minutes.');
      const tell = (d.tell || []).filter(x => ['student', 'parent'].includes(x)); return patch('cases', id, { meets: c.meets.concat({ id: 'MT-' + nextNo('meet', 101), date: d.date, time: d.time, place: (d.place || '').trim() || 'Counsellor’s room', tell, by: uid(), status: 'Booked' }) }); });
  }
  function setMeeting(id, mid, status) { return onCase(id, c => { const m = c.meets.find(x => x.id === mid); need(m && m.status === 'Booked' && ['Attended', 'Missed', 'Cancelled'].includes(status)); need(status === 'Cancelled' || m.date <= TODAY, 'This meeting has not happened yet.'); return patch('cases', id, { meets: c.meets.map(x => x.id === mid ? Object.assign({}, x, { status }) : x), log: c.log.concat(entry('Meeting on ' + m.date + ' at ' + m.time + ': ' + status.toLowerCase())) }); }); }
  // Meetings a student or parent has been told about. Nothing else from the case.
  function myMeetings() { if (!personal()) return []; const kids = personRole() === 'student' ? [uid()] : childrenOf().filter(l => l.rights.view).map(l => l.student), out = []; all('cases', c => c.status === 'Open' && kids.includes(c.student)).forEach(c => c.meets.forEach(m => { if (m.status === 'Booked' && m.date >= TODAY && m.tell.includes(personRole())) out.push({ student: c.student, date: m.date, time: m.time, place: m.place, with: userName(m.by) }); })); return out.sort((x, y) => x.date + x.time < y.date + y.time ? -1 : 1); }
  // The next thing to do on a case, so nothing is forgotten
  function caseNext(c) {
    if (c.status !== 'Open') return null; const s = caseSummary(c.student), l = c.tasks.filter(x => !x.done).map(x => ({ date: x.due, text: x.text })).concat(c.meets.filter(m => m.status === 'Booked').map(m => ({ date: m.date, text: 'Meeting at ' + m.time }))); if (s.follow && s.followState) l.push({ date: s.follow, text: 'Follow-up' });
    const n = l.sort((x, y) => x.date < y.date ? -1 : 1)[0]; return n ? Object.assign(n, { state: dueState(n.date) }) : null;
  }

  /* ---- Close and reopen ---- */
  function finish(c, outcome, text) { all('referrals', r => r.case === c.id && r.status === 'Accepted').forEach(r => patch('referrals', r.id, { status: 'Closed', handledAt: TODAY })); return patch('cases', c.id, { status: 'Closed', outcome, closeNote: text, closed: TODAY, log: get('cases', c.id).log.concat(entry('Case closed: ' + outcome)) }); }
  function closeCase(id, d) { return onCase(id, c => { need(OUTCOMES.includes(d.outcome), 'Choose the outcome.'); need(d.note && d.note.trim(), 'Write a short closing note.'); need(!safetyLeft(c).length, 'Answer every step of the urgent checklist first.'); need(!c.tasks.some(x => !x.done), 'Finish or remove the open tasks first.'); need(!c.meets.some(m => m.status === 'Booked'), 'Record or cancel the booked meetings first.'); return finish(c, d.outcome, d.note.trim()); }); }
  function reopenCase(id, d) { return tx(() => { const c = caseFor(id); need(c && c.status === 'Closed' && canSupport('counselling', c.student) && homeCampus(c.student) === c.campus, 'Only a closed case of a student at your campus can be reopened.'); need(!openCaseFor(c.student, c.campus), 'This student already has an open case.'); need(NEED.includes(d.level), 'Choose the level of need.'); need(d.why && d.why.trim(), 'Write why the case is being reopened.'); caseAudit(c, 'Reopened'); return patch('cases', id, { status: 'Open', level: d.level, safety: {}, alert: null, outcome: '', closeNote: '', closed: null, log: c.log.concat(entry('Case reopened (' + d.level + '). ' + d.why.trim() + ' Earlier outcome: ' + c.outcome + '. ' + c.closeNote)) }); }); }

  // Counselling and IEP: only the counsellor for that campus, or a person with a current grant for that student.
  const supportAccess = (cat, cid, sid) => can(cat, 'M', cid) ? 'M' : grantFor(cat, cid, sid) ? 'V' : null;
  // When a new campus takes over a released plan it works on a copy. Show only the latest copy the reader may see.
  const latest = l => l.filter(p => !l.some(x => x.from === p.id));
  function support(cat, sid) {
    const t = cat === 'iep' ? 'iep' : 'counsel';
    if (personRole() === 'parent') return cat === 'iep' && accessTo(sid) ? latest(all(t, r => r.student === sid)).map(p => Object.assign({}, p, { history: [] })) : null;
    if (personRole() === 'student' || !accessTo(sid)) return null;
    const list = all(t, r => r.student === sid && (supportAccess(cat, r.campus, sid) || (r.released || []).some(c => supportAccess(cat, c, sid)))); const here = scopeCampuses().some(c => supportAccess(cat, c.id, sid)); return here ? cat === 'iep' ? latest(list) : list : null;
  }
  function openSupport(cat, sid) { const l = support(cat, sid); if (l === null) { audit('Denied: ' + cat + ' record', userName(sid), { student: sid, campus: homeCampus(sid), denied: true, cat: 'Sensitive' }); return null; } audit('Viewed ' + (cat === 'iep' ? 'IEP' : 'counselling record'), userName(sid), { student: sid, campus: homeCampus(sid), cat: 'Sensitive' }); return l; }
  const canSupport = (cat, sid) => { const e = currentOf(sid); return !!e && accessTo(sid) === 'full' && can(cat, 'M', e.campus); };
  // On my caseload: students I support here, including records released to my campus, and students who left with records I still have to release.
  function caseload() {
    const ids = scopeCampuses('counselling', 'M').map(c => c.id), set = new Set(), mine = (r, at) => ids.includes(at) && (r.campus === at || (r.released || []).includes(at));
    all('counsel').concat(all('iep'), all('cases', c => c.status === 'Open')).forEach(r => { const e = currentOf(r.student); if (e ? mine(r, e.campus) || ids.includes(r.campus) && !(r.released || []).includes(e.campus) : ids.includes(r.campus)) set.add(r.student); });
    return [...set].filter(s => accessTo(s));
  }
  const dueState = d => !d ? '' : d < TODAY ? 'Overdue' : d <= addDays(TODAY, 3) ? 'Soon' : '';
  function caseSummary(sid) {
    const last = (support('counselling', sid) || []).slice().sort((a, b) => a.date === b.date ? num(a.id) - num(b.id) : a.date < b.date ? -1 : 1).slice(-1)[0], plan = (support('iep', sid) || []).slice(-1)[0], here = canSupport('counselling', sid), k = all('cases', c => c.student === sid && c.campus === homeCampus(sid)).slice(-1)[0], ended = k && k.status === 'Closed' && last && k.closed >= last.date;
    return { student: sid, last: last ? last.date : '', follow: last ? last.follow : '', followState: here && last && !ended ? dueState(last.follow) : '', review: plan ? plan.review : '', reviewState: here && plan ? dueState(plan.review) : '', toRelease: releasable(sid).length };
  }
  const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
  function addSession(sid, d) { return tx(() => { need(canSupport('counselling', sid)); need(d.type && d.note, 'Enter a topic and notes.'); need(isDate(d.date), 'Enter the session date.'); need(d.date <= TODAY, 'The session date cannot be in the future.'); need(!d.follow || isDate(d.follow) && d.follow > d.date, 'The follow-up must be after the session date.'); audit('Added counselling record', userName(sid), { student: sid, campus: homeCampus(sid), cat: 'Sensitive' }); return put('counsel', { id: 'CN-' + nextNo('counsel', 101), student: sid, campus: homeCampus(sid), date: d.date, type: d.type, note: d.note, follow: d.follow || '', by: uid() }); }); }
  // The plan at this campus, or a released plan that this campus can take over
  const canEditIep = (sid, p) => canSupport('iep', sid) && (p.campus === homeCampus(sid) || !(support('iep', sid) || []).some(x => x.campus === homeCampus(sid)));
  function saveIep(sid, d) { return tx(() => { need(canSupport('iep', sid)); need(d.need && d.support && d.goals.length, 'Enter the need, the support and at least one goal.'); const plans = support('iep', sid), o = d.id ? plans.find(p => p.id === d.id) : null, home = homeCampus(sid);
    need(!d.id || o && canEditIep(sid, o)); need(d.id || !plans.length, 'This student already has a plan. Update it instead.'); need(isDate(d.review), 'Enter a review date.'); need(d.review > TODAY || o && d.review === o.review, 'The review date must be in the future.');
    audit(d.id ? 'Updated IEP' : 'Created IEP', userName(sid), { student: sid, campus: home, cat: 'Sensitive' });
    if (o) {
      const was = { need: o.need, support: o.support, review: o.review, goals: o.goals }, now = { need: d.need, support: d.support, review: d.review, goals: d.goals };
      const next = Object.assign({}, now, { log: d.entry ? o.log.concat({ date: TODAY, text: d.entry, by: uid() }) : o.log, history: JSON.stringify(was) === JSON.stringify(now) ? o.history || [] : (o.history || []).concat(Object.assign({ at: TODAY, by: uid() }, was)) });
      return o.campus === home ? patch('iep', o.id, next) : put('iep', Object.assign({}, o, next, { id: 'IEP-' + nextNo('iep', 101), campus: home, from: o.id, released: [] }));
    }
    return put('iep', { id: 'IEP-' + nextNo('iep', 101), student: sid, campus: homeCampus(sid), need: d.need, support: d.support, start: TODAY, review: d.review, by: uid(), status: 'Active', goals: d.goals, log: [], history: [] }); }); }
  // Who has opened or changed this student's support records. For people who can open them.
  const supportLog = sid => (support('counselling', sid) || support('iep', sid)) && !personal() ? S().sis.audit.filter(e => e.student === sid && isPrivate(e) && e.priv !== 'case' && maySeePrivate(e)) : [];
  // After a transfer, records move only when the original counsellor releases them with parent consent.
  const releasable = sid => { const e = currentOf(sid); return e ? all('counsel').concat(all('iep'), all('cases', c => c.status === 'Open')).filter(r => r.student === sid && r.campus !== e.campus && can('counselling', 'M', r.campus) && !(r.released || []).includes(e.campus)) : []; };
  function release(sid, consent) { return tx(() => { const l = releasable(sid), e = currentOf(sid); need(l.length); need(consent, 'Confirm that the parent has agreed.'); l.forEach(r => {
      if (!r.meets) return patch(r.goals ? 'iep' : 'counsel', r.id, { released: (r.released || []).concat(e.campus) });
      // An open case is closed here and arrives at the new campus as a referral, so the support is not dropped
      patch('cases', r.id, { meets: r.meets.map(m => m.status === 'Booked' ? Object.assign({}, m, { status: 'Cancelled' }) : m) }); finish(r, 'Moved to ' + campusLabel(e.campus), 'Handed to the counsellor at the new campus.');
      put('referrals', { id: 'RF-' + nextNo('referral', 101), student: sid, campus: e.campus, by: uid(), at: TODAY, source: 'Counsellor at ' + campusLabel(r.campus), reason: 'Moved from ' + campusLabel(r.campus) + '. Level of need there: ' + (r.level || 'not set') + '. ' + r.reason, urgent: r.level === 'Urgent', status: 'New', reply: '', handledBy: null, handledAt: null });
    }); audit('Released support records', userName(sid) + ' → ' + campusLabel(e.campus), { student: sid, campus: l[0].campus, cat: 'Sensitive' }); }); }

  /* ============================ Safeguarding cases ============================
     Reports made with Report a Concern. Each goes to one team, and only that team's members can open it. */
  const TEAM_ROLES = { 'Student Counsellor': ['counsellor'], 'Anti-Bullying Committee': ['counsellor', 'principal'], 'POCSO / Child Protection Committee': ['counsellor', 'principal'], 'Safety Officer': ['campus', 'principal'], 'Safeguarding Lead': ['counsellor', 'principal'] };
  const allConcerns = () => { const ed = S().concernEdits || {}; return (DB.concernsSeed || []).concat(S().concerns || []).map(c => Object.assign({}, c, ed[c.id])).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0); };
  function onTeam(team) { if (personal() || !uid()) return false; let roles = TEAM_ROLES[team] || ['principal']; if (team === 'Student Counsellor' && !hasCounsellor(MAIN)) roles = ['principal']; return assignments().some(a => roles.includes(a.role) && a.scopeType === 'campus' && a.scopeId === MAIN); }
  const concernFor = id => allConcerns().find(c => c.id === id && onTeam(c.team)) || null;
  // The list leaves out what was reported. Reading it means opening the case, which is logged.
  const concernList = () => { ready(); return allConcerns().filter(c => onTeam(c.team)).map(c => ({ id: c.id, type: c.type, team: c.team, date: c.date, status: c.status })); };
  const openConcernCount = () => allConcerns().filter(c => !['Resolved', 'Closed'].includes(c.status)).length;
  function openConcern(id) {
    ready(); const c = concernFor(id); audit(c ? 'Opened safeguarding case' : 'Denied: safeguarding case', id, { campus: MAIN, denied: !c, cat: 'Sensitive', priv: 'case', ref: id }); if (!c) fail('Only the team handling this case can open it.');
    const o = Object.assign({}, c, { log: S().sis.audit.filter(e => e.priv === 'case' && e.ref === id).map(e => ({ time: e.time, name: e.name, action: e.action })) }); delete o.code; delete o.reporterId; return o;
  }
  function saveConcern(id, d) { return tx(() => { const c = concernFor(id); need(c, 'Only the team handling this case can change it.'); need(['Received', 'Under review', 'Resolved', 'Closed'].includes(d.status), 'Choose a status.'); need(!['Resolved', 'Closed'].includes(d.status) || d.action, 'Write what was done before closing the case.'); audit('Updated safeguarding case', id, { campus: MAIN, now: d.status, cat: 'Sensitive', priv: 'case', ref: id }); (S().concernEdits = S().concernEdits || {})[id] = { status: d.status, action: d.action || '', parentsTold: d.parentsTold ? c.parentsTold || TODAY : '' }; }); }
  // Anonymous means nothing that identifies the sender is stored. They follow up with a private code instead.
  function reportConcern(d) {
    ready(); need(uid()); const ty = (DB.concernTypes || []).find(t => t[0] === d.type); need(ty, 'Choose what the report is about.'); need(d.text && d.text.trim(), 'Describe what happened.');
    const c = { id: 'CN-0' + (15 + (S().concerns || []).length), type: ty[0], team: ty[1], date: TODAY, status: 'Received', when: d.when || '', where: d.where || '', who: d.who || '', text: d.text.trim() };
    if (d.anon) Object.assign(c, { reporter: 'Anonymous ' + personRole(), code: token().slice(0, 10).toUpperCase() }); else Object.assign(c, { reporter: d.reporter, reporterId: uid(), classId: d.classId || '' });
    (S().concerns = S().concerns || []).unshift(c); State.save(); return { id: c.id, team: c.team, code: c.code || null };
  }
  const myConcerns = () => { ready(); return allConcerns().filter(c => c.reporterId && c.reporterId === uid()).map(c => ({ id: c.id, type: c.type, date: c.date, status: c.status })); };
  const concernByCode = code => { ready(); const k = (code || '').replace(/[^a-z0-9]/gi, '').toUpperCase(), c = k.length === 10 && allConcerns().find(x => x.code === k); return c ? { id: c.id, type: c.type, date: c.date, status: c.status } : null; };
  // Data saved by earlier versions: remove the sender from anonymous reports, and deliver referrals that never reached the counsellor.
  function supportUpgrade() {
    (S().concerns || []).forEach(c => { if (/^Anonymous /.test(c.reporter) && c.reporterId) { delete c.reporterId; delete c.classId; } });
    [...T.flags.values()].filter(f => f.action === REFERRAL).forEach(f => { put('referrals', { id: 'RF-' + nextNo('referral', 101), student: f.student, campus: f.campus, by: f.by, at: f.at, source: 'Early warning · ' + RULES.find(r => r[0] === f.rule)[1], reason: f.note || 'No reason was written.', status: 'New', reply: '', handledBy: null, handledAt: null }); put('flags', Object.assign({}, f, { action: '', note: '' })); });
    // Referrals accepted before cases existed get a case. The counsellor sets the level of need.
    [...T.referrals.values()].filter(r => r.status === 'Accepted' && !r.case).forEach(r => { let c = openCaseFor(r.student, r.campus); if (!c) { c = newCase(r.student, r.campus, '', r.reason, 'Referral accepted: ' + r.source); put('cases', Object.assign(c, { by: r.handledBy, opened: r.handledAt, log: [{ at: r.handledAt, by: r.handledBy, text: 'Referral accepted: ' + r.source }] })); } put('referrals', Object.assign({}, r, { case: c.id })); });
  }

  /* ============================ Consent, leave, messages ============================ */
  function notify(sid, topic, text) { const l = linksOf(sid).filter(x => x.rights.messages).sort((a, b) => b.primary - a.primary)[0]; if (!l) return; const g = get('guardians', l.guardian); put('msgs', { id: 'MS-' + nextNo('msg', 1), student: sid, guardian: g.id, campus: homeCampus(sid), channel: 'WhatsApp', language: g.language, topic, text: get('students', sid).name.split(' ')[0] + ' ' + text, at: stamp(), status: 'Simulated' });
    if (window.Flow) Flow.guardian(g.id, sid, { icon: BELL[topic][0], type: topic, title: get('students', sid).name.split(' ')[0] + ' ' + text, link: BELL[topic][1] }); }
  // The parent also sees each message under the bell, with the page that deals with it
  const BELL = { Leave: ['calendar', 'attendance'], Attendance: ['calendar', 'attendance'], 'Early warning': ['heart', 'messages'], 'Consent request': ['clipboard', 'consent-requests'], Reminder: ['bell', 'consent-requests'], Admissions: ['graduation', 'hs-apply'] };
  const dmy = iso => window.UI && UI.fmtDate ? UI.fmtDate(iso, 'short') : iso, span = l => l.from === l.to ? dmy(l.from) : dmy(l.from) + ' to ' + dmy(l.to);
  const msgsOf = sid => accessTo(sid) ? all('msgs', m => m.student === sid && (personRole() !== 'parent' || m.guardian === uid())).reverse() : [];
  const targets = r => activeIn([r.campus]).filter(e => r.sections.includes(classOf(e)));
  const answer = (r, sid) => { const l = r.responses[sid]; return l && l.length ? l[l.length - 1] : null; };
  function consentList() { if (personRole() === 'parent') { const out = []; childrenOf().forEach(l => { const e = currentOf(l.student); if (e) all('consentReq', r => r.campus === e.campus && r.sections.includes(classOf(e))).forEach(r => out.push({ r, student: l.student, link: l, answer: answer(r, l.student) })); }); return out; } const ids = viewCampuses('consents', 'V').map(c => c.id); return all('consentReq', r => ids.includes(r.campus) && (personRole() !== 'teacher' || r.sections.some(s => DB.teacherById[uid()].classes.includes(s)))).reverse(); }
  function requestConsent(d) { return tx(() => { need(can('consents', 'M', d.campus)); need(d.title && d.detail, 'Enter a title and details.'); need(d.sections && d.sections.length, 'Choose at least one class.'); if (personRole() === 'teacher') need(d.sections.every(s => DB.teacherById[uid()].classes.includes(s)), 'You can only ask parents of your own classes.'); need(d.deadline >= TODAY && d.date >= d.deadline, 'The reply date must be today or later, and not after the event.'); const r = put('consentReq', { id: 'CR-' + nextNo('consent', 101), campus: d.campus, type: d.type, title: d.title, detail: d.detail, date: d.date, deadline: d.deadline, sections: d.sections, by: uid(), at: TODAY, responses: {} }); targets(r).forEach(e => notify(e.student, 'Consent request', 'has a new consent request: ' + d.title)); audit('Requested consent', d.title, { campus: d.campus }); return r; }); }
  function respond(id, sid, v) { return tx(() => { const r = get('consentReq', id), l = childrenOf().find(x => x.student === sid); need(personRole() === 'parent' && l && l.rights.consent, 'You do not have the right to give consent for this child.'); const e = currentOf(sid); need(e && e.campus === r.campus && r.sections.includes(classOf(e)), 'This request is not for your child.'); need(['Approved', 'Declined', 'Withdrawn'].includes(v)); const last = answer(r, sid); need(v === 'Withdrawn' ? last && last.v === 'Approved' && r.date >= TODAY : r.deadline >= TODAY, v === 'Withdrawn' ? 'There is no approval to withdraw.' : 'The reply date has passed. Contact the school.'); if (window.Flow) { const n = { icon: 'clipboard', type: 'Consent', title: `${v}: ${r.title} · ${userName(sid)}`, link: 'consent-requests' }; if (DB.teacherById[r.by]) Flow.teacher(r.by, n); else Flow.office(n, r.campus); } audit(v + ' consent', r.title + ' · ' + userName(sid), { student: sid, campus: r.campus, cat: 'Consent' }); return patch('consentReq', id, { responses: Object.assign({}, r.responses, { [sid]: (r.responses[sid] || []).concat({ v, by: uid(), at: stamp(), via: 'App', verified: 'Signed-in guardian' }) }) }); }); }
  function remind(id) { return tx(() => { const r = get('consentReq', id); need(can('consents', 'M', r.campus)); const l = targets(r).filter(e => !answer(r, e.student)); l.forEach(e => notify(e.student, 'Reminder', 'is waiting for your reply: ' + r.title)); audit('Sent consent reminders', r.title, { campus: r.campus }); return l.length; }); }
  /* ---- Leave: a parent asks, the class teacher or the campus office answers, and the register follows ---- */
  const leaveOpen = l => ['Pending', 'Approved'].includes(l.status);
  // Tells the class teacher and the campus office, except the person who acted
  function tellSchool(l, title) { if (!window.Flow) return; const n = { icon: 'calendar', type: 'Leave', title, link: 'leave' }, t = l.campus === MAIN && Flow.classTeacher(l.student); if (t && t !== uid()) Flow.teacher(t, n); if (personRole() !== 'admin') Flow.office(n, l.campus); }
  const leaveDays = l => Math.round((Date.parse(l.to) - Date.parse(l.from)) / 864e5) + 1, leaveNeedsProof = l => l.reason === 'Medical' && leaveDays(l) > setting('leaveProof', l.campus).value;
  function applyLeave(sid, d) {
    return tx(() => {
      need(personRole() === 'parent' && accessTo(sid)); need(d.from >= TODAY && d.to >= d.from, 'Check the dates. Leave must start today or later.');
      const most = setting('leaveMax', homeCampus(sid)).value; need(leaveDays(d) <= most, 'Leave can be requested for up to ' + most + ' days at a time. Please contact the school for longer leave.');
      const same = all('leave', l => l.student === sid && leaveOpen(l) && l.from <= d.to && l.to >= d.from)[0]; need(!same, same && `Leave is already ${same.status === 'Approved' ? 'approved' : 'requested'} for ${span(same)}.`);
      audit('Applied for leave', userName(sid), { student: sid, campus: homeCampus(sid) });
      const l = put('leave', { id: 'LV-' + nextNo('leave', 101), student: sid, campus: homeCampus(sid), from: d.from, to: d.to, reason: d.reason, note: d.note || '', status: 'Pending', by: uid(), at: TODAY });
      tellSchool(l, `Leave request: ${userName(sid)} (${classOf(currentOf(sid))}), ${span(l)} · ${l.reason}`); return l;
    });
  }
  // Head office can decide leave, but only the campus changes its registers
  const canDecideLeave = l => l.status === 'Pending' && (can('attendance', 'M', l.campus) || personRole() === 'group' && can('attendance', 'V', l.campus)) && (personRole() !== 'teacher' || !!currentOf(l.student) && teacherSees(currentOf(l.student)));
  function decideLeave(id, ok, note) {
    return tx(() => {
      const l = get('leave', id); need(l); need(l.status === 'Pending', 'This request has already been decided.'); need(canDecideLeave(l)); note = (note || '').trim(); const said = note ? '. ' + note : '';
      notify(l.student, 'Leave', (ok ? 'has approved leave for ' : 'does not have approval for leave for ') + span(l) + said);
      if (window.Flow) Flow.push('student', { to: [l.student], icon: 'calendar', type: 'Leave', title: `Your leave for ${span(l)} was ${ok ? 'approved' : 'declined'}${said}`, link: 'my-record' });
      tellSchool(l, `Leave ${ok ? 'approved' : 'declined'} for ${userName(l.student)} (${classOf(currentOf(l.student))}), ${span(l)}`);
      audit(ok ? 'Approved leave' : 'Declined leave', userName(l.student), { student: l.student, campus: l.campus, reason: note || undefined }); return patch('leave', id, { status: ok ? 'Approved' : 'Declined', decidedBy: uid(), decidedAt: TODAY, answer: note });
    });
  }
  const canCancelLeave = l => personRole() === 'parent' && !!accessTo(l.student) && (l.status === 'Pending' || l.status === 'Approved' && l.from > TODAY);
  function cancelLeave(id) { return tx(() => { const l = get('leave', id); need(l && canCancelLeave(l), 'This leave can no longer be cancelled.'); tellSchool(l, `Leave cancelled by the parent: ${userName(l.student)} (${classOf(currentOf(l.student))}), ${span(l)}`); audit('Cancelled leave', userName(l.student), { student: l.student, campus: l.campus }); return patch('leave', id, { status: 'Cancelled' }); }); }
  // The approved leave that covers a date, if any
  const leaveOn = (sid, date) => (memo('leaveOn', () => groupBy(all('leave', l => l.status === 'Approved'), l => l.student)).get(sid) || []).find(l => l.from <= date && l.to >= date) || null;
  const leaveList = sid => sid ? (accessTo(sid) ? all('leave', l => l.student === sid) : []) : all('leave', l => viewCampuses('attendance', 'V').some(c => c.id === l.campus)).filter(l => personRole() !== 'teacher' || (currentOf(l.student) && teacherSees(currentOf(l.student))));

  /* ============================ Change School or College: one journey per child ============================
     1. Get records: the school that holds the record fills the Admission Passport (locked) and checks it once.
        For a child at a school outside the app, the school office answers a secure link. The family adds only
        what a school cannot know, and what is asked depends on the move: a school, Class XI or a degree.
     2. Apply: a parent applies to one place or to several at once. Each application reuses the checked copy.
        A student who is 18 or over agrees first. A college sees only what was sent to it. A college that is
        not on the app receives a secure link instead.
     3. Confirm seat: an offer holds a seat until it expires. The parent pays the seat fee to confirm it. The
        other applications are withdrawn, except waiting lists the parent keeps. A seat can be cancelled
        (refund by the institution's rule) or switched to a kept waiting list that later offers a place.
     4. Move: confirming the seat prepares the leaving request. The parent confirms the last day, the Principal
        approves, the Transfer Certificate is issued and sent with the application, and the new place marks the
        child as joined. Unpaid fees never hold back the TC for Classes I to VIII. */
  const HS_NEXT = { X: 'XI', XII: 'UG' };
  const HS_LEVEL = { SCHOOL: 'Next class at another school', XI: 'After Class X', UG: 'After Class XII' };
  const HS_GRADES = DB.grades.map(g => g.id), nextGrade = g => HS_GRADES[HS_GRADES.indexOf(g) + 1] || null;
  const HS_RTE = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
  const HS_PAY = ['UPI', 'Debit or credit card', 'Net banking'];
  const HS_PROOF = [['category', 'Category'], ['disability', 'Disability'], ['domicile', 'State of domicile'], ['income', 'Annual family income']];
  const HS_FREE = [['phone', 'Mobile number'], ['email', 'Email'], ['address', 'Address for letters'], ['statement', 'Personal statement'], ['interests', 'Interests'], ['achievements', 'Achievements']];
  const HS_CATEGORIES = ['General', 'OBC', 'SC', 'ST', 'EWS'], HS_DISABILITY = ['None', 'Locomotor', 'Visual', 'Hearing', 'Learning', 'Other'];
  const HS_UPLOADS = ['Photograph', 'Signature', 'Birth certificate', 'Address proof', 'Medical certificate', 'Category certificate', 'Disability certificate', 'Income certificate', 'Domicile certificate'];
  const HS_SCHOOL_DOCS = ['Birth certificate', 'Address proof', 'Photograph', 'Medical certificate'];
  // What each kind of move asks the family for. Everything else comes from the school.
  const HS_NEEDS = {
    SCHOOL: { fields: ['phone', 'email', 'address'], docs: ['Photograph', 'Birth certificate'], proof: false, statement: false, exams: false, recs: false },
    XI: { fields: ['phone', 'email', 'address', 'domicile'], docs: ['Photograph', 'Signature'], proof: true, statement: false, exams: false, recs: true },
    UG: { fields: ['phone', 'email', 'address', 'domicile', 'statement'], docs: ['Photograph', 'Signature'], proof: true, statement: true, exams: true, recs: true } };
  const HS_EXAMS = ['CUET-UG', 'JEE Main', 'NEET-UG', 'KCET', 'Other'];
  const HS_FIX = [['name', 'Name'], ['dob', 'Date of birth'], ['gender', 'Gender'], ['address', 'Address on record'], ['marks', 'Marks or attendance'], ['other', 'Something else']];
  // Open applications count against the limit. A college sees an application only after it was sent.
  const HS_ACTIVE = ['Awaiting student consent', 'Submitted', 'Under review', 'Action needed', 'Offer', 'Waitlisted'];
  const HS_CLOSED = ['Withdrawn', 'Not selected', 'Declined by student', 'Offer expired', 'Seat cancelled'];
  const HS_WON = ['Seat confirmed', 'Joined'];
  const ageOn = (dob, on) => { const [y, m, d] = dob.split('-').map(Number), [Y, M, D] = (on || TODAY).split('-').map(Number); return Y - y - (M < m || (M === m && D < d) ? 1 : 0); };
  const daysFrom = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const lastEnrol = sid => currentOf(sid) || enrolments(sid).filter(e => e.start <= TODAY).slice(-1)[0] || null;
  const money = n => '₹' + Number(n || 0).toLocaleString('en-IN');
  const okEmail = v => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v || '');
  const okFile = v => /\.(pdf|jpe?g|png)$/i.test(v || '');

  /* ---- Who the child is, and what the move is ---- */
  // A child who studies outside the app: added by a parent who is on it (for example a younger brother or sister)
  const outsideOf = sid => get('outside', sid);
  const gradeNow = sid => { const o = outsideOf(sid); if (o) return o.grade; const e = currentOf(sid); return e ? e.grade : null; };
  // "next": the next class next year (the default). "now": the same class at a new place, during this year.
  const hsWhen = sid => { const p = get('passports', sid); return p && p.move === 'now' ? 'now' : 'next'; };
  function levelFor(sid, when) {
    const g = gradeNow(sid);
    if (g) return when === 'now' ? (g === 'XI' ? 'XI' : g === 'XII' ? null : 'SCHOOL') : HS_NEXT[g] || (nextGrade(g) ? 'SCHOOL' : null);
    if (when === 'now') return null; const l = lastEnrol(sid); return l && l.outcome === 'Completed' && HS_NEXT[l.grade] || null;
  }
  const hsLevel = sid => levelFor(sid, hsWhen(sid));
  const hsTarget = sid => { const lv = hsLevel(sid); return lv === 'SCHOOL' ? (hsWhen(sid) === 'now' ? gradeNow(sid) : nextGrade(gradeNow(sid))) : lv; };
  const hsTargetLabel = sid => { const lv = hsLevel(sid), now = hsWhen(sid) === 'now'; return lv === 'SCHOOL' ? 'Admission to Class ' + hsTarget(sid) + (now ? ' this year' : '') : lv === 'XI' && now ? 'Class XI at another college this year' : lv ? HS_LEVEL[lv] : ''; };
  const hsNeeds = sid => HS_NEEDS[hsLevel(sid)] || HS_NEEDS.SCHOOL;
  const hsEligible = sid => !!get('students', sid) && !!hsLevel(sid);
  // Parents apply. A student who is 18 or over must agree before their own data is sent.
  const hsNeedsStudent = sid => ageOn(get('students', sid).dob) >= 18;
  const isSelf = sid => personRole() === 'student' && uid() === sid;
  const isGuardian = (sid, right) => personRole() === 'parent' && (childrenOf().some(l => l.student === sid && l.rights[right || 'view']) || (outsideOf(sid) || {}).guardian === uid());
  const forFamily = sid => isSelf(sid) || isGuardian(sid, 'consent');
  const hsStaff = (sid, level) => !personal() && personRole() !== 'teacher' && accessTo(sid) === 'full' && can('higher', level || 'V', homeCampus(sid));
  const canSeePassport = sid => isSelf(sid) || isGuardian(sid) || hsStaff(sid);
  const atOurSchool = sid => !outsideOf(sid) && !!currentOf(sid);
  function primaryGuardian(sid) { const o = outsideOf(sid); if (o) return get('guardians', o.guardian); const l = linksOf(sid).slice().sort((a, b) => b.primary - a.primary)[0]; return l ? get('guardians', l.guardian) : null; }

  // The school-held part. Never typed by the family: read from enrolments, results, IDs and verified documents,
  // or, for a child at an outside school, from what that school's office confirmed.
  function hsRecord(sid) {
    const st = get('students', sid), o = outsideOf(sid), gender = { F: 'Female', M: 'Male', O: 'Other' }[st.gender] || st.gender;
    if (o) { const k = o.pack || {}, apaar = k.apaar || (o.digi && o.digi.apaar) || '';
      return { name: st.name, no: st.no, dob: st.dob, gender, school: o.school, board: o.board || 'As stated by the school', campus: o.city || '', class: o.grade, year: YEAR, status: 'Studies at ' + o.school, score: k.score != null ? k.score : null, att: k.att != null ? k.att : null,
        history: k.score != null ? [{ year: YEAR, class: o.grade, school: o.school, score: k.score, att: k.att, outcome: 'Current' }] : [], ids: { apaar: mask(apaar), pen: mask(k.pen || ''), board: '' }, guardians: [{ name: userName(o.guardian), relation: o.relation }],
        docs: (k.docs || []).map(d => d.type), outside: true, confirmedBy: k.by || null }; }
    const e = lastEnrol(sid), p = perf(e), v = rawIds(sid);
    return { name: st.name, no: st.no, dob: st.dob, gender, school: schoolOf(e.campus).name, board: school(e.school).board, campus: campusLabel(e.campus), class: classOf(e), year: e.year, status: lifecycle(sid), score: p.score, att: p.att,
      history: enrolments(sid).filter(x => x.start <= TODAY).map(x => { const q = perf(x); return { year: x.year, class: classOf(x), school: school(x.school).code + ' · ' + campusLabel(x.campus), score: q.score, att: q.att, outcome: x.outcome || (isCurrent(x) ? 'Current' : '') }; }),
      ids: { apaar: mask(v.apaar), pen: mask(v.pen), board: mask(v.board) }, guardians: linksOf(sid).map(l => ({ name: userName(l.guardian), relation: l.relation })),
      docs: docsRaw(sid).filter(d => d.status === 'Verified').map(d => d.type) };
  }
  const hsSchoolRecord = sid => hsEligible(sid) && canSeePassport(sid) ? hsRecord(sid) : null;
  // Documents the school already holds go with every application, so the family uploads nothing for them
  function hsSchoolDocs(sid) { const o = outsideOf(sid); if (o) return o.pack ? o.pack.docs.map(d => ({ type: d.type, file: d.file })) : []; return docsRaw(sid).filter(d => d.status === 'Verified' && HS_SCHOOL_DOCS.includes(d.type)).map(d => ({ type: d.type, file: d.file })); }
  function blankPassport(sid) { const st = get('students', sid), g = primaryGuardian(sid); return { id: sid, student: sid, campus: homeCampus(sid), self: { phone: g ? g.phone || '' : '', email: g ? g.email || '' : '', address: st.address || '', category: 'General', disability: 'None', domicile: '', income: '', statement: '', interests: '', achievements: '' }, exams: [], uploads: [], status: 'Draft', verified: null, note: '', corrections: [], log: [], destination: null, asked: null, move: 'next', leaving: null, result: null, request: null }; }
  function hsPassport(sid) { ready(); return hsEligible(sid) && canSeePassport(sid) ? get('passports', sid) || blankPassport(sid) : null; }
  function hsMissing(p) {
    const s = p.self, n = hsNeeds(p.student), o = outsideOf(p.student), have = new Set(p.uploads.map(u => u.type).concat(hsSchoolDocs(p.student).map(d => d.type))), m = [];
    const F = { phone: ['Mobile number', phoneKey(s.phone).length === 10], email: ['Email', okEmail(s.email)], address: ['Address for letters', !!s.address], domicile: ['State of domicile', !!s.domicile], statement: ['Personal statement (at least 100 characters)', (s.statement || '').length >= 100] };
    n.fields.forEach(k => { if (!F[k][1]) m.push(F[k][0]); });
    // An outside school sends the birth certificate with its records, so it is not asked for before then
    n.docs.forEach(t => { if (!have.has(t) && !(o && !o.pack && t === 'Birth certificate')) m.push(t); });
    if (n.proof) { if (s.category !== 'General' && !have.has('Category certificate')) m.push('Category certificate'); if (s.disability !== 'None' && !have.has('Disability certificate')) m.push('Disability certificate'); }
    return m;
  }
  const hsComplete = p => { const n = hsNeeds(p.student), total = n.fields.length + n.docs.length + (n.proof ? (p.self.category !== 'General') + (p.self.disability !== 'None') : 0); return Math.round((total - hsMissing(p).length) / total * 100); };
  const pplog = (p, text, by) => (p.log || []).concat({ at: stamp(), by: by || uid(), text });
  const holder = sid => { need(hsEligible(sid), 'Applications are open to children at the school, children a parent has added, and recent Class XII leavers.'); need(forFamily(sid), 'Only the student or a parent who can give consent can change the passport.'); return get('passports', sid) || blankPassport(sid); };

  /* ---- Step 1: get records ---- */
  function hsSave(sid, d) {
    return tx(() => { const p = holder(sid), self = Object.assign({}, p.self), exams = d.exams ? d.exams.map(x => ({ name: x.name, roll: String(x.roll || '').trim(), score: String(x.score || '').trim() })) : p.exams;
      HS_FREE.concat(HS_PROOF).forEach(([k]) => { if (d[k] != null) self[k] = String(d[k]).trim(); });
      if (self.phone) need(phoneKey(self.phone).length === 10, 'Enter a 10-digit mobile number.'); if (self.email) need(okEmail(self.email), 'Enter a valid email address.');
      need(HS_CATEGORIES.includes(self.category), 'Choose a category from the list.'); need(HS_DISABILITY.includes(self.disability), 'Choose a disability option from the list.'); need(self.statement.length <= 1500, 'Keep the personal statement under 1,500 characters.');
      exams.forEach(x => { need(HS_EXAMS.includes(x.name), 'Choose an exam from the list.'); need(x.score, 'Enter the score or rank for ' + x.name + '.'); });
      const proof = HS_PROOF.filter(([k]) => self[k] !== p.self[k]).map(x => x[1]), changed = HS_FREE.concat(HS_PROOF).filter(([k]) => self[k] !== p.self[k]).map(x => x[1]).concat(JSON.stringify(exams) !== JSON.stringify(p.exams) ? ['Entrance exams'] : []);
      if (!changed.length) return p;
      need(!(p.status === 'Awaiting verification' && proof.length), 'The school is checking these details now. You can change them after the check.');
      const status = p.status === 'Verified' && proof.length ? 'Re-verification needed' : p.status;
      audit('Updated admission passport', userName(sid) + ' · ' + changed.join(', '), { student: sid, campus: homeCampus(sid) });
      return put('passports', Object.assign({}, p, { self, exams, status, log: pplog(p, 'Updated ' + changed.join(', ') + (status !== p.status ? '. The school must check the changed details again.' : '')) })); });
  }
  function hsUpload(sid, type, file) {
    return tx(() => { const p = holder(sid); need(HS_UPLOADS.includes(type), 'Choose a document type.'); need(okFile(file), 'Choose a PDF, JPG or PNG file.');
      need(p.status !== 'Awaiting verification', 'The school is checking the passport now. Upload after the check.'); const status = p.status === 'Verified' ? 'Re-verification needed' : p.status;
      audit('Uploaded passport document', type + ' · ' + userName(sid), { student: sid, campus: homeCampus(sid) });
      return put('passports', Object.assign({}, p, { uploads: p.uploads.filter(u => u.type !== type).concat({ type, file, at: TODAY, from: 'You' }), status, log: pplog(p, 'Uploaded ' + type + (status !== p.status ? '. The school must check it again.' : '')) })); });
  }
  // This year or next year. It changes what the child applies for, so it can change only while nothing is open.
  function hsSetWhen(sid, when) {
    return tx(() => { const p = holder(sid); need(['now', 'next'].includes(when), 'Choose when the move is.'); if (hsWhen(sid) === when) return p;
      need(levelFor(sid, when), when === 'now' ? 'A move during the year is not possible from this class.' : 'There is no next class to apply for.');
      need(!all('hsApps', a => a.student === sid && (HS_ACTIVE.includes(a.status) || HS_WON.includes(a.status))).length, 'Withdraw the open applications before changing when the move is.');
      audit('Changed when the move is', userName(sid) + ' · ' + (when === 'now' ? 'this year' : 'next year'), { student: sid, campus: homeCampus(sid) });
      return put('passports', Object.assign({}, p, { move: when, log: pplog(p, 'Moving ' + (when === 'now' ? 'this year, to the same class' : 'next year, to the next class')) })); });
  }
  // Our school checks within the set number of days. An outside school gets a secure link instead.
  function hsRequestVerify(sid) {
    return tx(() => { const p = holder(sid), o = outsideOf(sid); need(['Draft', 'Changes requested', 'Re-verification needed'].includes(p.status), p.status === 'Verified' ? 'The records are already verified.' : 'The school is already preparing the records.');
      const m = hsMissing(p); need(!m.length, 'Complete these first: ' + m.join(', ') + '.');
      const due = addDays(TODAY, o ? 7 : setting('hsDays', homeCampus(sid)).value);
      if (o) { const request = { to: o.college ? 'college' : 'office', email: o.email, school: o.school, college: o.college, token: token(), at: TODAY, due, status: 'Sent' };
        audit('Asked the current school for records', userName(sid) + ' → ' + o.school, { student: sid, cat: 'Consent' });
        return put('passports', Object.assign({}, p, { status: 'Awaiting verification', asked: TODAY, due, note: '', request, log: pplog(p, `Secure link sent to ${o.school} (${o.email}, simulated email). Due by ${due}`) })); }
      audit('Asked school for records', userName(sid), { student: sid, campus: homeCampus(sid) });
      return put('passports', Object.assign({}, p, { status: 'Awaiting verification', asked: TODAY, due, note: '', log: pplog(p, 'Sent to the school. Due by ' + due) })); });
  }
  // One action for the family: say when, fill only what is missing, attach what is missing, send
  function hsGetRecords(sid, d) {
    d = d || {};
    return tx(() => { if (d.when) hsSetWhen(sid, d.when); const f = {}; HS_FREE.concat(HS_PROOF).forEach(([k]) => { if (d[k] != null) f[k] = d[k]; }); if (Object.keys(f).length) hsSave(sid, f);
      Object.entries(d.uploads || {}).forEach(([t, file]) => { if (file) hsUpload(sid, t, file); }); return hsRequestVerify(sid); });
  }
  const hsVerifyQueue = () => { const ids = viewCampuses('higher', 'V').map(c => c.id); return personRole() === 'teacher' ? [] : all('passports', p => p.status === 'Awaiting verification' && !outsideOf(p.student) && ids.includes(homeCampus(p.student)) && accessTo(p.student) === 'full'); };
  const hsOverdue = () => hsVerifyQueue().filter(p => p.due && p.due < TODAY);
  function hsVerify(sid, ok, note) {
    return tx(() => { need(hsStaff(sid, 'M'), 'Only the Campus Admin or Principal can verify a passport.'); const p = get('passports', sid); need(p && p.status === 'Awaiting verification', 'This passport is not waiting for a check.');
      if (!ok) { need(note, 'Tell the family what to change.'); audit('Returned admission passport', userName(sid), { student: sid, campus: homeCampus(sid), reason: note }); notify(sid, 'Admissions', 'needs a change to the Admission Passport: ' + note); return put('passports', Object.assign({}, p, { status: 'Changes requested', note, due: null, log: pplog(p, 'School asked for changes: ' + note) })); }
      need(!p.corrections.some(c => c.status === 'Open'), 'Resolve the open correction requests first.'); need(!hsMissing(p).length, 'The passport is not complete.');
      const e = lastEnrol(sid), doc = issueDoc('Academic Record', sid, e.campus, e);
      const proof = Object.assign(Object.fromEntries(HS_PROOF.map(([k]) => [k, p.self[k]])), { uploads: p.uploads.map(u => u.type) });
      audit('Verified admission passport', userName(sid) + ' · ' + doc.no, { student: sid, campus: e.campus });
      return put('passports', Object.assign({}, p, { status: 'Verified', note: note || '', due: null, verified: { at: TODAY, by: uid(), docId: doc.id, record: hsRecord(sid), proof }, log: pplog(p, 'Verified by the school. Academic Record ' + doc.no + ' issued.') })); });
  }
  const verifiedBy = p => p && p.verified ? p.verified.byName || userName(p.verified.by) : '';
  // School data cannot be edited by the family. They ask, and the school decides.
  function hsRequestCorrection(sid, d) {
    return tx(() => { const p = holder(sid), f = HS_FIX.find(x => x[0] === d.field); need(!outsideOf(sid), 'Ask the current school to correct its own records.'); need(f, 'Choose what is wrong.'); need(d.value, 'Enter the correct value.'); need(d.reason, 'Explain why it is wrong.');
      need(!p.corrections.some(c => c.status === 'Open' && c.field === d.field), 'You have already asked for this to be corrected.');
      const st = get('students', sid), current = { name: st.name, dob: st.dob, gender: st.gender, address: st.address }[d.field] || '';
      audit('Asked for a record correction', f[1] + ' · ' + userName(sid), { student: sid, campus: homeCampus(sid) });
      return put('passports', Object.assign({}, p, { corrections: p.corrections.concat({ id: 'FX-' + nextNo('hsfix', 1), field: d.field, label: f[1], current, value: String(d.value).trim(), reason: d.reason, status: 'Open', at: TODAY, by: uid() }), log: pplog(p, 'Asked the school to correct: ' + f[1]) })); });
  }
  function hsResolveCorrection(sid, id, ok, note) {
    return tx(() => { need(hsStaff(sid, 'M'), 'Only the Campus Admin or Principal can correct the record.'); const p = get('passports', sid), c = p && p.corrections.find(x => x.id === id && x.status === 'Open'); need(c, 'This request is already closed.'); if (!ok) need(note, 'Enter a reason.');
      let status = p.status;
      if (ok && ['name', 'dob', 'gender', 'address'].includes(c.field)) {
        const v = c.value; if (c.field === 'name') need(v.includes(' '), 'Enter the first and last name.'); if (c.field === 'dob') need(/^\d{4}-\d{2}-\d{2}$/.test(v) && v < TODAY, 'Enter the date of birth as YYYY-MM-DD.'); if (c.field === 'gender') need(['F', 'M', 'O'].includes(v), 'Gender must be F, M or O.');
        const st = get('students', sid); patch('students', sid, { [c.field]: v }); audit('Corrected student record', userName(sid), { student: sid, campus: homeCampus(sid), old: c.field + ': ' + st[c.field], now: c.field + ': ' + v });
      }
      // A record the school vouched for has changed: the old Academic Record is revoked and the passport must be checked again
      if (ok && p.verified) { const d = get('issued', p.verified.docId); if (d && d.status === 'Valid') patch('issued', d.id, { status: 'Revoked' }); if (p.status === 'Verified') status = 'Re-verification needed'; }
      audit(ok ? 'Accepted record correction' : 'Declined record correction', c.label + ' · ' + userName(sid), { student: sid, campus: homeCampus(sid), reason: note });
      return put('passports', Object.assign({}, p, { status, corrections: p.corrections.map(x => x.id === id ? Object.assign({}, x, { status: ok ? 'Accepted' : 'Declined', note: note || '', done: TODAY, doneBy: uid() }) : x), log: pplog(p, (ok ? 'School corrected: ' : 'School declined the correction: ') + c.label + (note ? ' (' + note + ')' : '')) })); });
  }
  const hsCorrections = () => { const ids = viewCampuses('higher', 'V').map(c => c.id); return personRole() === 'teacher' ? [] : all('passports', p => ids.includes(homeCampus(p.student)) && accessTo(p.student) === 'full').flatMap(p => p.corrections.filter(c => c.status === 'Open').map(c => ({ p, c }))); };

  /* ---- A child who studies outside the app ---- */
  function hsAddChild(d) {
    d = d || {};
    return tx(() => { need(personRole() === 'parent', 'Only a parent can add a child.'); need(d.name && d.name.trim().includes(' '), 'Enter the child’s first and last name.'); need(/^\d{4}-\d{2}-\d{2}$/.test(d.dob || '') && d.dob < TODAY, 'Enter a valid date of birth.'); need(HS_GRADES.includes(d.grade), 'Choose the class the child is in now.');
      const partner = d.college ? get('colleges', d.college) : null;
      if (d.college) need(partner && partner.onPlatform !== false, 'Choose a partner institution from the list.');
      else { need(d.school && d.school.trim().length >= 3, 'Enter the name of the current school.'); need(okEmail(d.email), 'Enter the school office’s email address.'); }
      need(!all('outside', o => o.guardian === uid() && nameKey(get('students', o.id).name) === nameKey(d.name)).length, 'You have already added this child.');
      const n = nextNo('student', 5001), sid = 'STU' + n;
      put('students', { id: sid, no: 'EXT-' + pad(n, 6), name: d.name.trim(), gender: ['F', 'M', 'O'].includes(d.gender) ? d.gender : 'F', dob: d.dob, house: '', blood: '', address: '', services: [] });
      put('outside', { id: sid, guardian: uid(), relation: d.relation || 'Parent', school: partner ? partner.name : d.school.trim(), udise: String(d.udise || '').trim(), email: partner ? partner.officer.email : d.email.trim(), college: partner ? partner.id : null, grade: d.grade, at: TODAY, pack: null, digi: null });
      audit('Added a child who studies elsewhere', d.name.trim() + ' · ' + (partner ? partner.name : d.school.trim()), { student: sid });
      return get('students', sid); });
  }
  const byToken = tk => tk ? all('passports', p => p.request && p.request.token === tk)[0] || null : null;
  // What the office of the child's current school sees when it opens the link (public, no sign-in)
  function hsRecordsRequest(tk) { ready(); const p = byToken(tk); if (!p) return null; const st = get('students', p.student), o = outsideOf(p.student); return { status: p.request.status, name: st.name, dob: st.dob, gender: st.gender, grade: o.grade, school: o.school, parent: userName(o.guardian), relation: o.relation, asked: p.request.at, due: p.request.due, by: p.request.by || null }; }
  // Requests to a partner college about a child who studies there now
  const hsCollegeRecords = () => { const c = hsMyCollege(); return c ? all('passports', p => p.request && p.request.college === c.id).map(p => Object.assign({ student: p.student }, hsRecordsRequest(p.request.token))) : []; };
  // The current school confirms the record: through the link, or a partner college's officer signed in
  function hsOfficeAnswer(ref, d) {
    d = d || {};
    return tx(() => { const p = ref && ref.token ? byToken(ref.token) : ref && ref.student ? get('passports', ref.student) : null; need(p && p.request, 'This request was not found.');
      const o = outsideOf(p.student); if (!ref.token) need(personRole() === 'college' && hsMyCollege() && hsMyCollege().id === o.college, 'This request was not sent to you.');
      need(p.request.status === 'Sent' && p.status === 'Awaiting verification', 'These records have already been sent.');
      const score = +d.score, att = +d.att; need(d.score !== '' && d.score != null && score >= 0 && score <= 100, 'Enter the average mark as a number from 0 to 100.'); need(d.att !== '' && d.att != null && att >= 0 && att <= 100, 'Enter attendance as a number from 0 to 100.');
      need(okFile(d.report), 'Attach the latest report card (PDF, JPG or PNG).'); if (d.birth) need(okFile(d.birth), 'The birth certificate must be a PDF, JPG or PNG file.');
      const pen = String(d.pen || '').replace(/\s/g, ''), apaar = String(d.apaar || '').replace(/\s/g, ''); need(!pen || /^\d{11}$/.test(pen), 'PEN must have 11 digits.'); need(!apaar || /^\d{12}$/.test(apaar), 'APAAR ID must have 12 digits.');
      need(d.name && d.role, 'Enter your name and role.'); need(d.confirm, 'Confirm that you may send these records for the school.');
      const by = String(d.name).trim() + ', ' + String(d.role).trim(), pack = { score: Math.round(score * 10) / 10, att: Math.round(att), pen, apaar, docs: [{ type: 'Report card', file: d.report }].concat(d.birth ? [{ type: 'Birth certificate', file: d.birth }] : []), by, at: TODAY };
      put('outside', Object.assign({}, o, { pack }));
      const q = get('passports', p.student), proof = Object.assign(Object.fromEntries(HS_PROOF.map(([k]) => [k, q.self[k]])), { uploads: q.uploads.map(u => u.type) });
      audit('Current school sent records', userName(p.student) + ' · ' + o.school + ' · ' + by, { student: p.student, cat: 'Access' });
      return put('passports', Object.assign({}, q, { status: 'Verified', due: null, request: Object.assign({}, q.request, { status: 'Answered', by, done: TODAY }), verified: { at: TODAY, by: null, byName: by + ' · ' + o.school, docId: null, record: hsRecord(p.student), proof, outside: true }, log: pplog(q, `${o.school} sent the records (${by})`, 'System') })); });
  }
  // Simulated DigiLocker: documents issued by government bodies arrive already verified by the issuer
  function hsDigiLocker(sid) {
    return tx(() => { need(isGuardian(sid, 'consent'), 'Only a parent can fetch documents.'); const p = get('passports', sid) || blankPassport(sid), o = outsideOf(sid), have = new Set(p.uploads.map(u => u.type).concat(hsSchoolDocs(sid).map(d => d.type))), got = [];
      let uploads = p.uploads; if (!have.has('Birth certificate')) { uploads = uploads.concat({ type: 'Birth certificate', file: 'digilocker-birth-certificate.pdf', at: TODAY, from: 'DigiLocker' }); got.push('Birth certificate'); }
      if (o && !(o.pack && o.pack.apaar) && !(o.digi && o.digi.apaar)) { const r = DB.seeded(num(sid) * 31 + 5); put('outside', Object.assign({}, o, { digi: { apaar: Array.from({ length: 12 }, (_, i) => i ? Math.floor(r() * 10) : 9).join(''), at: TODAY } })); got.push('APAAR ID'); }
      need(got.length, 'Nothing new was found in DigiLocker.');
      audit('Fetched documents from DigiLocker', userName(sid) + ' · ' + got.join(', '), { student: sid, campus: homeCampus(sid), cat: 'Consent' });
      put('passports', Object.assign({}, p, { uploads, log: pplog(p, 'Fetched from DigiLocker (simulated): ' + got.join(', ')) })); return got; });
  }

  /* ---- Recommendations: written once, sealed, reused for every college ---- */
  function hsRecommenders(sid) {
    const e = lastEnrol(sid); if (!e || outsideOf(sid)) return [];
    const t = e.campus === MAIN ? DB.teachers.filter(x => x.classes.includes(classOf(e))).map(x => ({ id: x.id, name: x.full, role: DB.subjects[x.subject].name + ' teacher' + (x.classTeacher === classOf(e) ? ' · Class teacher' : '') })) : [];
    return t.concat(all('assign', a => a.role === 'principal' && a.scopeId === e.campus && activeOn(a)).map(a => ({ id: a.user, name: userName(a.user), role: 'Principal' })));
  }
  const seal = r => Object.assign({}, r, { text: r.text ? '(sealed)' : '' });
  const hsRecs = sid => !canSeePassport(sid) ? [] : all('recs', r => r.student === sid).map(r => hsStaff(sid) ? r : seal(r));
  function hsRequestRec(sid, d) {
    return tx(() => { need(forFamily(sid) && hsEligible(sid), 'Only the student or a parent can ask for a recommendation.'); need(hsNeeds(sid).recs, 'Recommendation letters are for college applications.'); const r = hsRecommenders(sid).find(x => x.id === d.by); need(r, 'Choose someone from the list.');
      const mine = all('recs', x => x.student === sid && x.status !== 'Declined'); need(!mine.some(x => x.by === d.by), 'You have already asked this person.'); need(mine.length < 3, 'You can ask up to three people.');
      audit('Asked for a recommendation', userName(sid) + ' → ' + r.name, { student: sid, campus: homeCampus(sid) });
      return put('recs', { id: 'RC-' + pad(nextNo('rec', 1), 4), student: sid, campus: homeCampus(sid), by: r.id, byName: r.name, role: r.role, note: d.note || '', status: 'Requested', at: TODAY, text: '', done: null }); });
  }
  const hsRecsForMe = () => personal() ? [] : all('recs', r => r.by === uid()).map(r => { const rec = hsRecord(r.student); return Object.assign({}, r, { name: rec.name, class: rec.class, campus: rec.campus, score: rec.score, att: rec.att }); });
  function hsWriteRec(id, d) {
    return tx(() => { const r = get('recs', id); need(r && r.by === uid() && !personal(), 'This request was not sent to you.'); need(r.status === 'Requested', 'This request has already been answered.');
      if (d.decline) { need(d.note, 'Tell the student why.'); audit('Declined recommendation request', userName(r.student), { student: r.student, campus: r.campus }); return put('recs', Object.assign({}, r, { status: 'Declined', reply: d.note, done: TODAY })); }
      const text = String(d.text || '').trim(); need(text.length >= 80, 'Write at least 80 characters.'); need(text.length <= 3000, 'Keep the recommendation under 3,000 characters.');
      audit('Submitted recommendation', userName(r.student), { student: r.student, campus: r.campus }); return put('recs', Object.assign({}, r, { status: 'Submitted', text, done: TODAY })); });
  }

  /* ---- Step 2: apply ---- */
  const hsColleges = () => all('colleges').sort((a, b) => a.level < b.level ? -1 : a.level > b.level ? 1 : a.name < b.name ? -1 : 1);
  const courseOf = (cid, kid) => { const c = get('colleges', cid); return c && c.courses.find(k => k.id === kid) || null; };
  function hsCheck(sid, cid, kid) {
    const c = get('colleges', cid), k = courseOf(cid, kid), p = get('passports', sid), rec = p && p.verified && p.status === 'Verified' ? p.verified.record : hsRecord(sid), why = [];
    if (!k) return { ok: false, why: ['Course not found.'] };
    if (c.level !== hsLevel(sid)) why.push(c.level === 'SCHOOL' ? 'This is a school. It admits children moving to another class.' : 'This course is for students ' + HS_LEVEL[c.level].toLowerCase() + '.');
    else if (c.level === 'SCHOOL' && k.grade !== hsTarget(sid)) why.push(`This admits to Class ${k.grade}. Your child needs Class ${hsTarget(sid)}.`);
    if (k.min && (rec.score == null || rec.score < k.min)) why.push(`Needs an average of ${k.min}% (yours is ${rec.score == null ? 'not available' : rec.score + '%'}).`);
    if (c.deadline < TODAY) why.push('Applications closed on ' + c.deadline + '.');
    return { ok: !why.length, why, full: hsSeats(cid, kid).free <= 0 };
  }
  /* ---- The family's own list: places saved in order of preference ----
     Kept apart from the applications, because a college can open those. Only the parents see it. It is separate for each child. */
  const HS_LIST_MAX = 12;
  const hsMayApply = sid => hsEligible(sid) && isGuardian(sid, 'consent');
  // A saved place stays hidden while it does not match the move (for example, after the parent changes "next year" to "this year")
  const hsFits = (sid, x) => { const c = get('colleges', x.college), k = courseOf(x.college, x.course); return !!k && c.level === hsLevel(sid) && (c.level !== 'SCHOOL' || k.grade === hsTarget(sid)); };
  const hsItems = sid => (get('hsLists', sid) || { items: [] }).items;
  const hsList = sid => hsEligible(sid) && isGuardian(sid) ? hsItems(sid).filter(x => hsFits(sid, x)) : [];
  const hsAt = (l, cid, kid) => l.findIndex(x => x.college === cid && x.course === kid);
  // The family's choice number for a place, or 0
  const hsChoice = (sid, cid, kid) => hsAt(hsList(sid), cid, kid) + 1;
  function hsSetList(sid, fn) {
    return tx(() => { need(hsMayApply(sid), 'Only a parent who can give consent for this child can change the list.'); const l = hsList(sid), hidden = hsItems(sid).filter(x => !hsFits(sid, x));
      put('hsLists', { id: sid, student: sid, items: fn(l.slice()).concat(hidden) }); return hsList(sid); });
  }
  const hsListAdd = (sid, cid, kid) => hsSetList(sid, l => { need(courseOf(cid, kid), 'Choose a college and a course.'); need(hsFits(sid, { college: cid, course: kid }), hsCheck(sid, cid, kid).why[0]); need(hsAt(l, cid, kid) < 0, 'This place is already on the list.'); need(l.length < HS_LIST_MAX, `The list can hold ${HS_LIST_MAX} places. Remove one first.`); return l.concat({ college: cid, course: kid }); });
  const hsListRemove = (sid, cid, kid) => hsSetList(sid, l => { const i = hsAt(l, cid, kid); need(i >= 0, 'This place is not on the list.'); l.splice(i, 1); return l; });
  const hsListMove = (sid, cid, kid, step) => hsSetList(sid, l => { const i = hsAt(l, cid, kid), j = i + step; need(i >= 0, 'This place is not on the list.'); if (j < 0 || j >= l.length) return l; l.splice(j, 0, l.splice(i, 1)[0]); return l; });
  const hsLimit = sid => ({ max: setting('hsMax', homeCampus(sid) || MAIN).value, open: all('hsApps', a => a.student === sid && HS_ACTIVE.includes(a.status)).length });
  // What can be sent: the family's uploads, documents the school holds, and the school's other valid certificates
  function hsShareable(sid) {
    const p = get('passports', sid); if (!p) return []; const req = hsNeeds(sid).docs, up = p.uploads.map(u => ({ type: u.type, file: u.file, from: u.from || 'You' }));
    const held = hsSchoolDocs(sid).filter(d => !up.some(u => u.type === d.type)).map(d => ({ type: d.type, file: d.file, from: 'School' }));
    const certs = all('issued', d => d.student === sid && d.status === 'Valid' && d.type !== 'Academic Record').map(d => ({ type: d.type, file: d.no, from: 'School' }));
    return up.concat(held, certs).map(x => Object.assign(x, { required: req.includes(x.type) }));
  }
  function hsSnapshot(p, a) {
    const v = p.verified, d = v.docId ? get('issued', v.docId) : null, c = get('colleges', a.college), share = hsShareable(p.student);
    return { college: c.name, course: courseOf(a.college, a.course).name, level: c.level, record: v.record, proof: v.proof, verifiedAt: v.at, verifiedBy: verifiedBy(p), outside: !!v.outside, docNo: d ? d.no : '', token: d ? d.token : '',
      contact: { phone: p.self.phone, email: p.self.email, address: p.self.address }, about: { statement: p.self.statement, interests: p.self.interests, achievements: p.self.achievements }, exams: p.exams.slice(),
      answers: c.questions.map((q, i) => ({ q, a: a.answers[i] || '' })), docs: a.docs.map(t => { const s = share.find(x => x.type === t) || {}; return { type: t, file: s.file || '', from: s.from || '' }; }),
      recs: a.recs.map(id => { const r = get('recs', id); return { by: r.byName, role: r.role, text: r.text, at: r.done }; }), result: p.result || null };
  }
  // Seeded records are completed from the live SIS when the data loads
  function hsMaterialize() {
    all('passports', p => p.verified && !p.verified.record).forEach(p => { p.verified.record = hsRecord(p.student); });
    all('hsApps', a => a.snapshot === 'seed').forEach(a => { a.snapshot = hsSnapshot(get('passports', a.student), a); });
  }
  // Families never see the text of a recommendation
  const sealApp = a => a.snapshot ? Object.assign({}, a, { snapshot: Object.assign({}, a.snapshot, { recs: a.snapshot.recs.map(r => ({ by: r.by, role: r.role, at: r.at, sealed: true })) }) }) : a;
  const hsApps = sid => !canSeePassport(sid) ? [] : all('hsApps', a => a.student === sid && a.status !== 'Deleted').sort((a, b) => a.created < b.created ? 1 : a.created > b.created ? -1 : a.id < b.id ? 1 : -1).map(a => hsStaff(sid) ? a : sealApp(a));
  const applog = (a, text, by) => (a.log || []).concat({ at: stamp(), by: by || uid(), text });
  function hsApply(sid, d) {
    return tx(() => { need(isGuardian(sid, 'consent') && hsEligible(sid), 'Only a parent who can give consent for this child can apply.');
      const p = get('passports', sid), c = get('colleges', d.college), k = courseOf(d.college, d.course), n = hsNeeds(sid); need(k, 'Choose a college and a course.');
      const old = d.id ? get('hsApps', d.id) : null; if (d.id) need(old && old.student === sid && old.status === 'Draft', 'Only a draft can be changed.');
      need(!all('hsApps', a => a.student === sid && a.college === d.college && a.course === d.course && a.id !== d.id && !HS_CLOSED.concat('Deleted').includes(a.status)).length, 'You already have an application for this course.');
      const answers = Object.fromEntries(c.questions.map((q, i) => [i, String((d.answers || {})[i] || '').trim()])); need(Object.values(answers).every(v => v.length <= 1500), 'Keep each answer under 1,500 characters.');
      // The documents a move needs always go: the family never has to tick them
      const docs = [...new Set((d.docs || []).concat(n.docs))], recs = n.recs ? [...new Set(d.recs || [])] : [];
      const base = Object.assign({}, old || { requests: [], views: [], log: [], created: TODAY }, { id: old ? old.id : 'HA-' + pad(nextNo('hsApp', 1), 4), student: sid, campus: homeCampus(sid), college: c.id, course: k.id, answers, docs, recs, status: 'Draft', snapshot: null, sent: false, decision: null });
      if (d.draft) { audit('Saved application draft', userName(sid) + ' → ' + c.short, { student: sid, campus: homeCampus(sid) }); return put('hsApps', Object.assign(base, { log: old ? old.log : applog({}, 'Draft started') })); }
      need(p && p.status === 'Verified', 'The school must verify the Admission Passport before you apply.');
      const chk = hsCheck(sid, c.id, k.id); need(chk.ok, chk.why.join(' '));
      need(Object.values(answers).every(v => v.length >= 20), `Answer each of ${c.short}’s questions (at least 20 characters).`);
      const have = hsShareable(sid).map(x => x.type), lack = n.docs.filter(t => !have.includes(t)); need(!lack.length, 'Add these documents first: ' + lack.join(', ') + '.'); need(docs.every(x => have.includes(x)), 'One of the chosen documents is not available.');
      const done = all('recs', r => r.student === sid && r.status === 'Submitted').map(r => r.id); need(recs.every(r => done.includes(r)), 'Only finished recommendations can be attached.');
      const { max, open } = hsLimit(sid); need(open < max, `You can have at most ${max} applications open at a time.`);
      need(d.declare, 'Confirm that the details are correct and that you agree to share them with ' + c.name + '.');
      need(HS_PAY.includes(d.method), 'Choose how to pay the application fee.');
      // The copy is made now, so an adult student agrees to exactly what the college will receive. The fee is charged when it is sent.
      const adult = hsNeedsStudent(sid), link = c.onPlatform === false ? { token: token(), email: c.email, views: [] } : null, a = Object.assign(base, { status: adult ? 'Awaiting student consent' : 'Submitted', sent: !adult, at: TODAY, by: uid(), link,
        consent: adult ? { needed: true, status: 'Pending', by: null, at: null, parent: uid() } : { needed: false, status: 'Given', by: uid(), at: stamp(), parent: uid() },
        fee: { amount: c.fee, method: d.method, paid: !adult, ref: adult ? null : d.ref || 'SIM-' + pad(nextNo('hsFee', 1), 6) } });
      const how = link ? `Sent to ${c.short} as a secure link and PDF to ${c.email} (simulated email)` : `Sent to ${c.short}`;
      a.snapshot = hsSnapshot(p, a); a.log = applog(base, adult ? `Prepared by ${userName(uid())}. Waiting for ${userName(sid)} to agree` : `${how} (application fee ${money(c.fee)} paid, simulated)`);
      if (adult) notify(sid, 'Admissions', `has an application to ${c.name} waiting for their agreement.`);
      audit('Submitted application', userName(sid) + ' → ' + c.short + ' · ' + k.name, { student: sid, campus: homeCampus(sid), cat: 'Consent' });
      return put('hsApps', a); });
  }
  // Several places at once: one form, one payment. All are sent, or none is.
  function hsApplyMany(sid, list, d) {
    d = d || {};
    return tx(() => { need(list && list.length, 'Choose at least one place.'); need(d.declare, 'Confirm that the details are correct and that you agree to share them with the places you chose.'); need(HS_PAY.includes(d.method), 'Choose how to pay the application fees.');
      const ref = hsNeedsStudent(sid) ? null : 'SIM-' + pad(nextNo('hsFee', 1), 6);
      return list.map(x => hsApply(sid, Object.assign({}, x, { declare: true, method: d.method, ref }))); });
  }
  function hsDeleteDraft(id) { return tx(() => { const a = get('hsApps', id); need(a && isGuardian(a.student, 'consent') && a.status === 'Draft', 'Only a parent can delete this draft.'); audit('Deleted application draft', userName(a.student), { student: a.student, campus: a.campus }); return put('hsApps', Object.assign({}, a, { status: 'Deleted', log: applog(a, 'Draft deleted') })); }); }
  // A student who is 18 or over agrees to exactly the copy the parent prepared. Nothing reaches the college before this.
  function hsConsent(id, ok, note) {
    return tx(() => { const a = get('hsApps', id); need(a && isSelf(a.student), 'Only the student can agree to this application.'); need(a.status === 'Awaiting student consent', 'This application is not waiting for your agreement.');
      const c = get('colleges', a.college); audit(ok ? 'Agreed to share with college' : 'Declined sharing with college', userName(a.student) + ' → ' + c.short, { student: a.student, campus: a.campus, cat: 'Consent', reason: note });
      if (!ok) { notify(a.student, 'Admissions', `did not agree to the application to ${c.name}.`); return put('hsApps', Object.assign({}, a, { status: 'Draft', snapshot: null, consent: Object.assign({}, a.consent, { status: 'Declined', by: uid(), at: stamp(), note: note || '' }), log: applog(a, 'The student did not agree' + (note ? ': ' + note : '') + '. Nothing was sent.') })); }
      return put('hsApps', Object.assign({}, a, { status: 'Submitted', sent: true, consent: Object.assign({}, a.consent, { status: 'Given', by: uid(), at: stamp() }), fee: Object.assign({}, a.fee, { paid: true, ref: 'SIM-' + pad(nextNo('hsFee', 1), 6) }), log: applog(a, 'The student agreed. Sent to ' + c.short + ' (application fee paid, simulated)') })); });
  }
  // Withdrawing removes the copy from the college. A parent withdrawing is a withdrawal of consent.
  function hsWithdraw(id, reason) {
    return tx(() => { const a = get('hsApps', id); need(a && (isGuardian(a.student, 'consent') || (isSelf(a.student) && hsNeedsStudent(a.student))), 'You cannot withdraw this application.'); need(HS_ACTIVE.includes(a.status), 'This application cannot be withdrawn now.');
      const parent = personRole() === 'parent'; audit(parent ? 'Withdrew application' : 'Withdrew consent for application', userName(a.student) + ' → ' + get('colleges', a.college).short, { student: a.student, campus: a.campus, cat: 'Consent', reason });
      return put('hsApps', Object.assign({}, a, { status: 'Withdrawn', snapshot: null, withdrawn: { by: uid(), at: TODAY, reason: reason || '', consent: !parent }, log: applog(a, (parent ? 'Withdrawn by the parent' : 'The student withdrew consent') + '. The college can no longer see the details.') })); });
  }
  function hsReply(id, d) {
    return tx(() => { const a = get('hsApps', id); need(a && forFamily(a.student), 'You cannot reply to this request.'); need(a.status === 'Action needed', 'The college is not waiting for a reply.'); need(d.text, 'Write a reply.');
      if (d.file) need(okFile(d.file), 'Choose a PDF, JPG or PNG file.');
      const requests = a.requests.map((r, i) => i === a.requests.length - 1 ? Object.assign({}, r, { reply: { text: d.text, file: d.file || '', at: stamp(), by: uid() } }) : r);
      const snapshot = d.file ? Object.assign({}, a.snapshot, { docs: a.snapshot.docs.concat({ type: 'Sent on request', file: d.file, from: 'You' }) }) : a.snapshot;
      audit('Replied to college request', userName(a.student), { student: a.student, campus: a.campus });
      return put('hsApps', Object.assign({}, a, { status: 'Under review', requests, snapshot, log: applog(a, 'Replied to the college' + (d.file ? ' with ' + d.file : '')) })); });
  }
  // Board results come later than applications. They are added to every open application; the verified record stays as it was.
  function hsAddResult(sid) {
    return tx(() => { need(isGuardian(sid, 'consent'), 'Only a parent can add the board result.'); const g = gradeNow(sid); need(['X', 'XII'].includes(g) && ['XI', 'UG'].includes(hsLevel(sid)), 'Board results are added for children in Class X or Class XII.');
      const p = get('passports', sid); need(p && p.verified, 'Get the records first.'); need(!p.result, 'The board result has already been added.');
      const base = hsRecord(sid).score, score = Math.round(Math.max(35, Math.min(99, (base == null ? 70 : base) + (num(sid) % 11) - 4)) * 10) / 10, result = { score, at: TODAY, source: 'DigiLocker (simulated)', file: 'Class ' + g + ' board marksheet' };
      all('hsApps', a => a.student === sid && a.snapshot && (HS_ACTIVE.includes(a.status) || HS_WON.includes(a.status))).forEach(a => put('hsApps', Object.assign({}, a, { snapshot: Object.assign({}, a.snapshot, { result, docs: a.snapshot.docs.filter(x => x.type !== result.file).concat({ type: result.file, file: 'digilocker-board-marksheet.pdf', from: 'DigiLocker' }) }), log: applog(a, `Board result added from DigiLocker: ${score}%`) })));
      audit('Added board result', userName(sid) + ' · ' + score + '%', { student: sid, campus: homeCampus(sid) });
      return put('passports', Object.assign({}, p, { result, log: pplog(p, `Board result added from DigiLocker (simulated): ${score}%`) })); });
  }

  /* ---- Step 3: confirm the seat ---- */
  const seatFee = (cid, kid) => { const k = courseOf(cid, kid); return k && k.seatFee != null ? k.seatFee : get('colleges', cid).seatFee; };
  // The institution's refund rule, as data, so the amount is worked out rather than read from a note
  function refundNote(cid) { const r = get('colleges', cid).refund || {}; return r.none ? 'Not refundable.' : [r.fullDays != null ? `Refunded in full if you cancel within ${r.fullDays} days.` : '', r.deduct != null ? `Refunded less ${money(r.deduct)} if you cancel before ${r.until}.` : ''].filter(Boolean).join(' ') || 'No refund after confirmation.'; }
  function hsRefund(a) {
    const r = get('colleges', a.college).refund || {}, paid = a.seat ? a.seat.amount : 0, days = a.seat ? daysFrom(a.seat.at.slice(0, 10), TODAY) : 0;
    if (r.none) return { amount: 0, why: 'This seat fee is not refundable' };
    if (r.fullDays != null && days <= r.fullDays) return { amount: paid, why: `full refund, cancelled within ${r.fullDays} days` };
    if (r.deduct != null && TODAY <= r.until) return { amount: Math.max(0, paid - r.deduct), why: `refund less ${money(r.deduct)}, cancelled before ${r.until}` };
    return { amount: 0, why: 'the refund period has ended' };
  }
  const leaveDefault = sid => hsWhen(sid) === 'now' ? addDays(TODAY, 14) : yearEnd(YEAR);
  // A seat is given up: refund by the rule (or in full when the college withdrew it), and the college loses the details
  function dropSeat(a, reason, fullWhy, status) {
    const r = fullWhy ? { amount: a.seat.amount, why: fullWhy } : hsRefund(a), ref = r.amount ? 'RF-' + pad(nextNo('hsRefund', 1), 6) : null, c = get('colleges', a.college);
    const p = get('passports', a.student); if (p && p.destination && p.destination.app === a.id) put('passports', Object.assign({}, p, { destination: null, log: pplog(p, 'Seat at ' + c.short + ' given up: ' + reason) }));
    put('hsApps', Object.assign({}, a, { status: status || 'Seat cancelled', snapshot: null, cancelled: { at: TODAY, by: uid(), reason, refund: r.amount, why: r.why, ref }, log: applog(a, `${reason}. Refund ${money(r.amount)}${ref ? ' (' + ref + ', simulated)' : ''}: ${r.why}. ${c.short} no longer keeps the details.`) }));
    return Object.assign({ ref }, r);
  }
  // Undo a leaving request that has not finished. A Transfer Certificate already issued stays issued.
  function releaseLeaving(sid, why) {
    const p = get('passports', sid), lv = p && p.leaving; if (!lv || ['TC issued', 'Moved'].includes(lv.status)) return;
    if (lv.wd) { const w = get('withdrawals', lv.wd); if (w && w.status === 'Requested') patch('withdrawals', w.id, { status: 'Cancelled', cancelNote: why }); }
    put('passports', Object.assign({}, p, { leaving: null, log: pplog(p, 'Leaving request cancelled: ' + why) }));
  }
  function attachTC(a, doc) {
    if (!a || !a.snapshot) return; const pen = mask(rawIds(a.student).pen);
    put('hsApps', Object.assign({}, a, { tc: doc.id, snapshot: Object.assign({}, a.snapshot, { docs: a.snapshot.docs.filter(x => x.type !== 'Transfer Certificate').concat({ type: 'Transfer Certificate', file: doc.no, from: 'School' }) }), log: applog(a, 'Transfer Certificate ' + doc.no + ' sent by the school' + (pen ? '. Released in UDISE+ for the new school to import' : ''), 'System') }));
  }
  function hsConfirmSeat(id, d) {
    d = d || {};
    return tx(() => { const a = get('hsApps', id); need(a && isGuardian(a.student, 'fees'), 'Only a parent who pays fees for this child can confirm the seat.'); need(a.status === 'Offer', 'There is no offer to confirm.'); need(!a.decision.expires || a.decision.expires >= TODAY, 'This offer has expired.');
      need(!all('hsApps', x => x.student === a.student && x.status === 'Joined').length, 'This child has already joined a new school or college.');
      const old = all('hsApps', x => x.student === a.student && x.status === 'Seat confirmed')[0]; need(!old || d.switch, 'A seat is already confirmed for this child. Use Switch seat to move to this one.');
      need(HS_PAY.includes(d.method), 'Choose how to pay the seat confirmation fee.');
      const c = get('colleges', a.college), amount = seatFee(a.college, a.course), keep = (d.keep || []).filter(k => (get('hsApps', k) || {}).status === 'Waitlisted' && get('hsApps', k).student === a.student);
      const others = all('hsApps', x => x.student === a.student && x.id !== a.id && HS_ACTIVE.includes(x.status) && !keep.includes(x.id));
      others.forEach(x => put('hsApps', Object.assign({}, x, { status: 'Withdrawn', snapshot: null, withdrawn: { by: uid(), at: TODAY, reason: 'Seat confirmed elsewhere', auto: true }, log: applog(x, 'Withdrawn automatically: a seat was confirmed elsewhere. The college can no longer see the details.') })));
      const refund = old ? dropSeat(old, 'Switched to ' + c.short) : null;
      // Prepare the move at our school: the parent only confirms the last day
      const p = get('passports', a.student), lv = p.leaving; let leaving = lv || null;
      if (atOurSchool(a.student)) {
        if (!lv) leaving = { status: 'To confirm', lastDay: leaveDefault(a.student), app: a.id, college: c.id };
        else { leaving = Object.assign({}, lv, { app: a.id, college: c.id }); const w = lv.wd && get('withdrawals', lv.wd); if (w && w.status === 'Requested') patch('withdrawals', w.id, { app: a.id, college: c.id, reason: 'Joining ' + c.name }); }
      }
      put('passports', Object.assign({}, p, { destination: { college: c.id, course: a.course, at: TODAY, app: a.id }, leaving, log: pplog(p, 'Seat confirmed at ' + c.short) }));
      notify(a.student, 'Admissions', 'has a confirmed seat at ' + c.name + '.');
      audit(old ? 'Switched confirmed seat' : 'Confirmed seat and paid seat fee', userName(a.student) + ' → ' + c.short + ' · ' + courseOf(a.college, a.course).name + ' · ' + money(amount), { student: a.student, campus: a.campus, now: others.length + ' other applications withdrawn' + (keep.length ? ', ' + keep.length + ' waiting list kept' : '') + (refund ? ', refund ' + money(refund.amount) : '') });
      const seat = put('hsApps', Object.assign({}, a, { status: 'Seat confirmed', kept: keep, seat: { amount, method: d.method, ref: 'SEAT-' + pad(nextNo('hsSeat', 1), 6), at: stamp(), by: uid() }, log: applog(a, `Seat confirmed. Seat fee ${money(amount)} paid by ${d.method} (simulated)`) }));
      if (leaving && leaving.tc) attachTC(seat, get('issued', leaving.tc));
      return get('hsApps', id); });
  }
  function hsCancelSeat(id, reason) {
    return tx(() => { const a = get('hsApps', id); need(a && isGuardian(a.student, 'fees'), 'Only a parent who pays fees for this child can cancel the seat.'); need(a.status === 'Seat confirmed', 'There is no confirmed seat to cancel.');
      const r = dropSeat(a, 'Seat cancelled by the parent' + (reason ? ' (' + reason + ')' : '')); releaseLeaving(a.student, 'the seat was cancelled');
      audit('Cancelled confirmed seat', userName(a.student) + ' → ' + get('colleges', a.college).short, { student: a.student, campus: a.campus, reason, now: 'Refund ' + money(r.amount) });
      notify(a.student, 'Admissions', `gave up the seat at ${get('colleges', a.college).name}. Refund: ${money(r.amount)}.`); return get('hsApps', id); });
  }
  function hsDeclineOffer(id) { return tx(() => { const a = get('hsApps', id); need(a && (isGuardian(a.student, 'consent') || (isSelf(a.student) && hsNeedsStudent(a.student))), 'You cannot decline this offer.'); need(a.status === 'Offer', 'There is no offer to decline.'); audit('Declined college offer', userName(a.student) + ' → ' + get('colleges', a.college).short, { student: a.student, campus: a.campus }); return put('hsApps', Object.assign({}, a, { status: 'Declined by student', snapshot: null, log: applog(a, 'Offer declined. The college can no longer see the details.') })); }); }
  // Offers past their date expire. Families are reminded 3 days and 1 day before. Runs when the data loads.
  function hsSweep() {
    ready(); let n = 0;
    all('hsApps', a => a.status === 'Offer' && a.decision && a.decision.expires).forEach(a => {
      const c = get('colleges', a.college);
      if (a.decision.expires < TODAY) { n++; put('hsApps', Object.assign({}, a, { status: 'Offer expired', snapshot: null, log: applog(a, `The offer expired on ${a.decision.expires} without a seat confirmation. ${c.short} no longer keeps the details.`, 'System') })); return; }
      const left = daysFrom(TODAY, a.decision.expires), mark = left <= 1 ? '1 day' : left <= 3 ? '3 days' : null;
      if (mark && !(a.reminded || []).includes(mark)) { n++; notify(a.student, 'Admissions', `has an offer from ${c.name} that ends ${left <= 0 ? 'today' : 'in ' + left + (left === 1 ? ' day' : ' days')}. Pay the seat fee to keep it.`); put('hsApps', Object.assign({}, a, { reminded: (a.reminded || []).concat(mark) })); }
    });
    if (n && !journal) State.save(); return n;
  }

  /* ---- Step 4: the move ---- */
  // The parent confirms the last day (prepared when the seat was confirmed), or leaves for a school not listed here
  function hsLeave(sid, d) {
    d = d || {};
    return tx(() => { need(isGuardian(sid, 'consent'), 'Only a parent who can give consent can ask the school for leaving documents.'); const e = currentOf(sid); need(e && !outsideOf(sid), 'Only a child studying at the school can leave it here.');
      need(!openMove(sid), 'There is already an open transfer or withdrawal for this child.');
      const p = get('passports', sid) || blankPassport(sid), lv = p.leaving, seat = lv && lv.status === 'To confirm' && lv.app ? get('hsApps', lv.app) : null;
      if (!seat) { need(!all('hsApps', a => a.student === sid && HS_WON.includes(a.status)).length, 'Confirm the last day on the Move step.'); need(d.elsewhere && String(d.elsewhere).trim().length >= 3, 'Enter the name of the new school.'); }
      const lastDay = d.lastDay || (lv && lv.lastDay) || leaveDefault(sid);
      need(/^\d{4}-\d{2}-\d{2}$/.test(lastDay) && lastDay >= addDays(TODAY, -1) && lastDay >= e.start, 'The last day cannot be earlier than yesterday.'); need(lastDay <= yearEnd(YEAR), 'Choose a last day in this school year.');
      const c = seat ? get('colleges', seat.college) : null, to = c ? c.name : String(d.elsewhere).trim();
      const w = put('withdrawals', { id: 'WD-' + pad(nextNo('withdrawal', 1001), 4), student: sid, campus: e.campus, enrol: e.id, reason: 'Joining ' + to, lastDay, status: 'Requested', by: uid(), at: TODAY, steps: [], source: 'Parent', app: seat ? seat.id : null, college: c ? c.id : null });
      audit('Parent asked to leave the school', userName(sid) + ' → ' + to, { student: sid, campus: e.campus, reason: 'Last day ' + lastDay });
      put('passports', Object.assign({}, p, { leaving: { status: 'Requested', lastDay, wd: w.id, app: seat ? seat.id : null, college: c ? c.id : null, elsewhere: seat ? null : to, at: TODAY }, log: pplog(p, `Asked the school for leaving documents. Last day ${lastDay}`) }));
      return w; });
  }
  // Called when the Principal approves a withdrawal: the TC goes with the confirmed application and is released in UDISE+
  function hsAfterLeave(w, doc) {
    const sid = w.student, p = get('passports', sid), a = (w.app && get('hsApps', w.app)) || all('hsApps', x => x.student === sid && x.status === 'Seat confirmed')[0] || null;
    if (a && a.status === 'Seat confirmed') attachTC(a, doc);
    if (!p && !a) return; const pen = mask(rawIds(sid).pen), q = p || blankPassport(sid);
    put('passports', Object.assign({}, q, { leaving: Object.assign({ app: a ? a.id : null, college: a ? a.college : null, lastDay: w.lastDay }, q.leaving || {}, { status: 'TC issued', wd: w.id, tc: doc.id, tcNo: doc.no, udise: pen ? 'Released' : 'No PEN on record', pen, issued: TODAY }), log: pplog(q, 'Transfer Certificate ' + doc.no + ' issued') }));
  }
  function hsLeaveReturned(w, note) { const p = get('passports', w.student); if (!p || !p.leaving || p.leaving.wd !== w.id) return; put('passports', Object.assign({}, p, { leaving: p.leaving.app ? Object.assign({}, p.leaving, { status: 'To confirm', wd: null, note: 'The Principal returned it: ' + note }) : null, log: pplog(p, 'The Principal returned the leaving request: ' + note) })); }
  // The new place confirms the child has joined. A child leaving our school needs the TC first.
  function hsJoin(a, by) {
    need(a.status === 'Seat confirmed', 'Only a confirmed seat can be marked as joined.'); const p = get('passports', a.student), lv = p && p.leaving, c = get('colleges', a.college);
    need(!lv || ['TC issued', 'Moved'].includes(lv.status), lv && lv.status === 'Requested' ? 'The school has not issued the Transfer Certificate yet.' : 'The family has not confirmed the last day at the current school yet.');
    if (p) put('passports', Object.assign({}, p, { leaving: lv ? Object.assign({}, lv, { status: 'Moved', joined: TODAY }) : null, destination: Object.assign({}, p.destination, { joined: TODAY }), log: pplog(p, 'Joined ' + c.short, by) }));
    notify(a.student, 'Admissions', 'has joined ' + c.name + '. The move is complete.');
    return put('hsApps', Object.assign({}, a, { status: 'Joined', joined: TODAY, log: applog(a, 'Marked as joined by ' + c.short + '. The move is complete.', by) }));
  }
  function hsMarkJoined(id) { return tx(() => { const a = get('hsApps', id); need(a && collegeSees(a), 'Application not found.'); audit('Marked student as joined', userName(a.student) + ' · ' + hsMyCollege().short, { student: a.student, campus: a.campus }); return hsJoin(a); }); }
  const hsLeavingList = () => { if (personRole() === 'teacher') return []; const ids = viewCampuses('higher', 'V').map(c => c.id); return all('passports', p => p.leaving && ids.includes(homeCampus(p.student)) && accessTo(p.student) === 'full').map(p => ({ p, sid: p.student, lv: p.leaving, w: p.leaving.wd ? get('withdrawals', p.leaving.wd) : null, a: p.leaving.app ? get('hsApps', p.leaving.app) : null })); };

  /* ---- The college side: sees only applications sent to it ---- */
  const hsMyCollege = () => personRole() === 'college' ? all('colleges', c => c.officer.id === uid() && c.onPlatform !== false)[0] || null : null;
  const collegeSees = a => { const c = hsMyCollege(); return !!c && a.college === c.id && a.sent; };
  const hsInbox = () => all('hsApps', collegeSees).sort((a, b) => a.at < b.at ? 1 : a.at > b.at ? -1 : a.id < b.id ? 1 : -1);
  function hsApp(id) {
    const a = get('hsApps', id); if (!a || a.status === 'Deleted') return null;
    if (collegeSees(a)) return a; if (isSelf(a.student) || isGuardian(a.student)) return sealApp(a); if (hsStaff(a.student)) return a; return null;
  }
  const viewOnce = (a, by, name) => a.status !== 'Submitted' && a.views.some(v => v.by === by && v.at.slice(0, 10) === TODAY);
  // Recorded once a day per officer, so the family can see who opened it
  function hsOpen(id) {
    return tx(() => { const a = get('hsApps', id); need(a && collegeSees(a), 'Application not found.'); if (!a.snapshot || viewOnce(a, uid())) return a;
      audit('College opened application', userName(a.student) + ' · ' + hsMyCollege().short, { student: a.student, campus: a.campus, cat: 'Access' });
      return put('hsApps', Object.assign({}, a, { status: a.status === 'Submitted' ? 'Under review' : a.status, views: a.views.concat({ at: stamp(), by: uid(), name: userName(uid()) }), log: a.status === 'Submitted' ? applog(a, 'Opened by the college') : a.log })); });
  }
  function hsAsk(id, text) {
    return tx(() => { const a = get('hsApps', id); need(a && collegeSees(a), 'Application not found.'); need(['Under review', 'Waitlisted'].includes(a.status), 'You can ask for more information while the application is under review.'); need(text && text.length >= 10, 'Write the request (at least 10 characters).');
      notify(a.student, 'Admissions', `has a request from ${hsMyCollege().name}: ${text}`); audit('College asked for information', userName(a.student) + ' · ' + hsMyCollege().short, { student: a.student, campus: a.campus });
      return put('hsApps', Object.assign({}, a, { status: 'Action needed', requests: a.requests.concat({ id: a.requests.length + 1, text, at: stamp(), by: uid(), reply: null }), log: applog(a, 'College asked for more information') })); });
  }
  // Confirmed seats and offers that have not expired both hold a seat
  const liveOffer = a => a.status === 'Offer' && (!a.decision || !a.decision.expires || a.decision.expires >= TODAY);
  const hsSeats = (cid, kid) => { const k = courseOf(cid, kid), l = all('hsApps', x => x.college === cid && x.course === kid), confirmed = l.filter(x => HS_WON.includes(x.status)).length, held = l.filter(liveOffer).length, filled = k.filled || 0, taken = filled + confirmed + held; return { seats: k.seats, filled, confirmed, held, taken, free: k.seats - taken }; };
  // One decision, made by the college's officer, through a secure link, or recorded by the parent for a college not on the app
  function decide(a, decision, note, cond, by, name) {
    need(['Under review', 'Waitlisted'].includes(a.status) || (by !== 'officer' && a.status === 'Submitted'), 'You can decide while the application is under review, not while you are waiting for the family.');
    need(['Offer', 'Waitlisted', 'Not selected'].includes(decision) && decision !== a.status, 'Choose a decision.'); if (decision === 'Offer') need(hsSeats(a.college, a.course).free > 0, 'Every seat in this course is confirmed or held by an offer.');
    const c = get('colleges', a.college), min = cond && cond.min !== '' && cond.min != null ? +cond.min : null;
    if (min != null) { need(decision === 'Offer', 'Only an offer can depend on the board result.'); need(['XI', 'UG'].includes(c.level), 'Only offers after Class X or XII can depend on a board result.'); need(min >= 1 && min <= 100, 'Enter the board result needed, from 1 to 100.'); }
    notify(a.student, 'Admissions', `has a decision from ${c.name}: ${decision}${min != null ? ' (provisional)' : ''}.`); audit('College decision: ' + decision, userName(a.student) + ' · ' + c.short + (by !== 'officer' ? ' · ' + name : ''), { student: a.student, campus: a.campus, reason: note });
    const who = by === 'officer' ? uid() : by === 'parent' ? uid() : c.short + ' (secure link)';
    return put('hsApps', Object.assign({}, a, { status: decision, decision: { status: decision, note: note || '', at: TODAY, by: who, recorded: by === 'parent', expires: decision === 'Offer' ? addDays(TODAY, 14) : null, condition: min != null ? { min, status: 'Waiting for board result' } : null }, snapshot: decision === 'Not selected' ? null : a.snapshot, log: applog(a, 'Decision: ' + decision + (min != null ? `, provisional on a board result of ${min}% or more` : '') + (by === 'parent' ? ' (recorded by the parent)' : '') + (decision === 'Not selected' ? '. The college no longer keeps the details.' : ''), who) }));
  }
  function hsDecide(id, decision, note, cond) { return tx(() => { const a = get('hsApps', id); need(a && collegeSees(a), 'Application not found.'); return decide(a, decision, note, cond, 'officer'); }); }
  // A provisional offer becomes final, or is withdrawn, once the board result is in
  function hsFinalise(id, ok, note) {
    return tx(() => { const a = get('hsApps', id); need(a && collegeSees(a), 'Application not found.'); const cd = a.decision && a.decision.condition;
      need(cd && cd.status === 'Waiting for board result' && ['Offer', 'Seat confirmed'].includes(a.status), 'There is no provisional offer to finalise.'); need(a.snapshot && a.snapshot.result, 'The family has not added the board result yet.');
      const c = hsMyCollege(); audit(ok ? 'Made provisional offer final' : 'Withdrew provisional offer', userName(a.student) + ' · ' + c.short, { student: a.student, campus: a.campus, reason: note });
      if (ok) { notify(a.student, 'Admissions', `has a final offer from ${c.name}.`); return put('hsApps', Object.assign({}, a, { decision: Object.assign({}, a.decision, { condition: Object.assign({}, cd, { status: 'Condition met', done: TODAY }) }), log: applog(a, `Board result ${a.snapshot.result.score}% meets the condition. The offer is final.`) })); }
      need(note, 'Tell the family why.');
      if (a.status === 'Seat confirmed') { dropSeat(a, 'Offer withdrawn: the board result did not meet the condition', 'full refund, the condition was not met', 'Not selected'); releaseLeaving(a.student, 'the offer was withdrawn'); }
      else put('hsApps', Object.assign({}, a, { status: 'Not selected', snapshot: null, log: applog(a, 'Offer withdrawn: the board result did not meet the condition. The college no longer keeps the details.') }));
      notify(a.student, 'Admissions', `has news from ${c.name}: the offer was withdrawn (${note}).`);
      const x = get('hsApps', id); return put('hsApps', Object.assign({}, x, { decision: Object.assign({}, x.decision, { note, condition: Object.assign({}, cd, { status: 'Condition not met', done: TODAY }) }) })); });
  }
  /* ---- A college that is not on the app: a secure link, opened without signing in ---- */
  const byLink = tk => tk ? all('hsApps', a => a.link && a.link.token === tk && a.sent)[0] || null : null;
  function hsLinkApp(tk) {
    return tx(() => { const a = byLink(tk); if (!a) return null; const c = get('colleges', a.college), by = 'link:' + c.id;
      if (!a.snapshot || viewOnce(a, by)) return a;
      audit('Application opened from the secure link', userName(a.student) + ' · ' + c.short, { student: a.student, campus: a.campus, cat: 'Access' });
      return put('hsApps', Object.assign({}, a, { status: a.status === 'Submitted' ? 'Under review' : a.status, views: a.views.concat({ at: stamp(), by, name: c.short + ' admissions office (secure link)' }), log: a.status === 'Submitted' ? applog(a, 'Opened by ' + c.short + ' from the secure link', c.short + ' (secure link)') : a.log })); });
  }
  function hsLinkDecide(tk, decision, note, cond) { return tx(() => { const a = byLink(tk); need(a, 'This link is not valid.'); return decide(a, decision, note, cond, 'link', 'secure link'); }); }
  function hsLinkJoined(tk) { return tx(() => { const a = byLink(tk); need(a, 'This link is not valid.'); const c = get('colleges', a.college); audit('Marked student as joined', userName(a.student) + ' · ' + c.short + ' (secure link)', { student: a.student, campus: a.campus }); return hsJoin(a, c.short + ' (secure link)'); }); }
  function hsRecordDecision(id, decision, note) { return tx(() => { const a = get('hsApps', id); need(a && isGuardian(a.student, 'consent'), 'Only a parent can record a decision.'); need(get('colleges', a.college).onPlatform === false, 'This college records its own decisions in the app.'); return decide(a, decision, note, null, 'parent', 'recorded by the parent'); }); }

  /* ---- School side: desk and reports ---- */
  // Students in Class X and XII now, and every student of any class (or former student) who has a passport
  function hsDesk() {
    if (personRole() === 'teacher') return []; const ids = viewCampuses('higher', 'V').map(c => c.id);
    const now = activeIn(ids).filter(e => HS_NEXT[e.grade]).map(e => e.student), past = all('passports', p => !outsideOf(p.student) && ids.includes(homeCampus(p.student))).map(p => p.student);
    return [...new Set(now.concat(past))].filter(sid => accessTo(sid) === 'full' && hsEligible(sid)).map(sid => { const p = get('passports', sid), l = all('hsApps', a => a.student === sid && !['Draft', 'Deleted'].includes(a.status)), e = lastEnrol(sid);
      return { sid, e, name: get('students', sid).name, cls: classOf(e), campus: e.campus, alumni: !currentOf(sid), level: hsLevel(sid), target: hsTargetLabel(sid), status: p ? p.status : 'Not started', complete: p ? hsComplete(p) : 0, apps: l.length, offers: l.filter(a => ['Offer'].concat(HS_WON).includes(a.status)).length, confirmed: l.find(a => HS_WON.includes(a.status)) || null, overdue: !!(p && p.status === 'Awaiting verification' && p.due && p.due < TODAY), leaving: p && p.leaving ? p.leaving.status : null }; });
  }
  function hsReport(ids) {
    return ids.map(cid => { const pp = all('passports', p => !outsideOf(p.student) && homeCampus(p.student) === cid), ap = all('hsApps', a => a.campus === cid && !['Draft', 'Deleted'].includes(a.status)), conf = ap.filter(a => HS_WON.includes(a.status) || (a.cancelled && a.seat));
      return { campus: cid, started: pp.length, verified: pp.filter(p => p.verified).length, waiting: pp.filter(p => p.status === 'Awaiting verification').length, overdue: pp.filter(p => p.status === 'Awaiting verification' && p.due && p.due < TODAY).length, applied: new Set(ap.map(a => a.student)).size, apps: ap.length, offers: ap.filter(a => ['Offer'].concat(HS_WON).includes(a.status)).length, confirmed: ap.filter(a => HS_WON.includes(a.status)).length,
        seatFees: conf.reduce((t, a) => t + (a.seat ? a.seat.amount : 0), 0), refunds: ap.reduce((t, a) => t + (a.cancelled ? a.cancelled.refund : 0), 0), left: pp.filter(p => p.leaving && ['TC issued', 'Moved'].includes(p.leaving.status)).length, joined: ap.filter(a => a.status === 'Joined').length,
        byCollege: ap.reduce((m, a) => { m[a.college] = (m[a.college] || 0) + 1; return m; }, {}), byLevel: ap.reduce((m, a) => { const lv = get('colleges', a.college).level; m[lv] = (m[lv] || 0) + 1; return m; }, {}) }; });
  }
  // Menus: parents see Apply for School or College and Change School or College for any child. Students see their own page only in Class X, Class XII or after Class XII.
  function hsShow() { ready(); const r = personRole(); if (r === 'student') return ['XI', 'UG'].includes(hsLevel(uid())); if (r === 'parent') return childrenOf().some(l => l.rights.view && hsEligible(l.student)) || all('outside', o => o.guardian === uid()).length > 0; return true; }
  const hsFamily = () => personRole() !== 'parent' ? [] : childrenOf().filter(l => l.rights.view && hsEligible(l.student)).map(l => l.student).concat(all('outside', o => o.guardian === uid()).map(o => o.id)).filter(hsEligible)
    .map(sid => ({ student: get('students', sid), outside: outsideOf(sid), passport: hsPassport(sid), apps: hsApps(sid).filter(a => a.status !== 'Deleted') }));

  /* ============================ Reports ============================ */
  function stats(cid) {
    return memo('stats|' + cid + (cid === MAIN ? '|' + Object.values(S().feePayments || {}).reduce((a, b) => a + +b, 0) : ''), () => { const l = activeIn([cid]), p = l.map(perf), f = l.map(e => fees(e.student)), inYear = d => d >= yearStart(YEAR) && d <= TODAY; const en = all('enrol', e => e.campus === cid); const tr = all('transfers', t => t.status === 'Completed' && inYear(t.effective)); const cap = sectionsOf(cid).reduce((a, s) => a + s.capacity, 0);
      return { strength: l.length, capacity: cap, score: avg(p.map(x => x.score)), scored: p.filter(x => x.score != null).length, att: avg(p.map(x => x.att)), admissions: en.filter(e => e.isNew && inYear(e.start)).length, withdrawals: en.filter(e => e.outcome === 'Withdrawn' && inYear(e.end)).length, tin: tr.filter(t => t.to === cid).length, tout: tr.filter(t => t.from === cid).length, expected: f.reduce((a, x) => a + x.expected, 0), collected: f.reduce((a, x) => a + x.paid, 0), due: f.reduce((a, x) => a + x.due, 0), dueCount: f.filter(x => x.due).length, flagged: flagsIn([cid]).length }; });
  }
  function total(ids) { const r = { strength: 0, capacity: 0, admissions: 0, withdrawals: 0, tin: 0, tout: 0, expected: 0, collected: 0, due: 0, dueCount: 0, flagged: 0, scored: 0 }; ids.map(stats).forEach(s => { Object.keys(r).forEach(k => { r[k] += s[k]; }); }); const p = activeIn(ids).map(perf); r.score = avg(p.map(x => x.score)); r.att = avg(p.map(x => x.att)); return r; }
  const gradeDist = ids => { const m = groupBy(activeIn(ids), e => e.grade); return DB.grades.map(g => ({ grade: g.id, n: (m.get(g.id) || []).length })).filter(g => g.n); };
  const gradePerf = (cid, grade) => { const p = activeIn([cid]).filter(e => !grade || e.grade === grade).map(perf); return { n: p.filter(x => x.score != null).length, score: avg(p.map(x => x.score)), att: avg(p.map(x => x.att)) }; };
  // Campus health for the group dashboard
  function health(c) { if (c.status !== 'Active') return { level: c.status === 'Setup' ? 'Setup' : 'Inactive', notes: c.status === 'Setup' ? readiness(c.id).filter(r => !r[1]).map(r => r[0] + ': missing') : [] }; const t = today([c.id]), n = [], old = all('transfers', x => openTransfer(x) && (x.from === c.id || x.to === c.id) && moveInfo(x).late).length; if (t.pending) n.push(t.pending + (t.pending > 1 ? ' registers' : ' register') + ' not submitted'); if (t.pct != null && t.pct < setting('attDay', c.id).value) n.push('Attendance is ' + t.pct + '% today'); if (old) n.push(old + ' transfer' + (old > 1 ? 's' : '') + ' overdue'); return { level: n.length ? 'Attention' : 'On track', notes: n }; }

  /* ============================ Family and portals ============================ */
  function family() { return personRole() === 'parent' ? childrenOf().filter(l => l.rights.view).map(l => ({ link: l, student: get('students', l.student), enrol: currentOf(l.student) || enrolments(l.student).slice(-1)[0] })) : []; }
  const selectedChild = () => { const f = family(); return f.find(k => k.student.id === S().session.childId) || f[0] || null; };
  const atMain = sid => { const e = currentOf(sid); return !!e && e.campus === MAIN; };
  // The original portals hold sample data for C11 only, so people outside C11 get the SIS menu instead.
  function menuKey(role) { ready(); if (role === 'admin') return scopeCampuses('students', 'V').some(c => c.id === MAIN) ? 'admin' : 'campus'; if (role === 'parent') { if (S().session.door === 'college') return 'collegeFamily'; const k = selectedChild(); return k && atMain(k.student.id) ? 'parent' : 'family'; } if (role === 'student') return atMain(uid()) ? 'student' : 'studentAway'; return role; }
  const personas = portal => all('users', u => u.status === 'Active' && (get('roles', u.role) || {}).portal === portal && all('assign', a => a.user === u.id && activeOn(a)).length);

  /* ---- Keep the original portals (which read DB) in step with C11 enrolments ---- */
  const LEG = { students: DB.students.slice(), base: new Map(DB.students.map(s => [s.id, Object.assign({}, s)])), parents: DB.parents.slice(), kids: new Map(DB.parents.map(p => [p.id, p.children.slice()])) };
  function syncLegacy() {
    const byStudent = groupBy([...T.links.values()], l => l.student), byGuardian = groupBy([...T.links.values()], l => l.guardian);
    const now = new Map(active().filter(e => e.campus === MAIN).map(e => [e.student, e])); const out = [];
    LEG.students.forEach(s => { const b = LEG.base.get(s.id), rec = T.students.get(s.id), e = now.get(s.id); Object.assign(s, { grade: b.grade, section: b.section, classId: b.classId, roll: b.roll, parentId: b.parentId, name: rec.name, dob: rec.dob, gender: rec.gender, house: rec.house }); if (e) { s.grade = e.grade; s.section = e.section; s.classId = classOf(e); s.roll = e.roll; out.push(s); now.delete(s.id); } });
    now.forEach((e, sid) => { const r = T.students.get(sid), marks = {}; DB.gradeSubjects(e.grade).forEach(k => { marks[k] = {}; DB.assessments.forEach(a => { marks[k][a.id] = 0; }); }); const l = byStudent.get(sid) || []; const s = Object.assign(DB.studentById[sid] || {}, { id: sid, name: r.name, gender: r.gender, dob: r.dob, house: r.house, grade: e.grade, section: e.section, classId: classOf(e), roll: e.roll, ability: 0.7, attendance: 100, feeStatus: 'Paid', marks, isNew: true, parentId: ((l.find(x => x.primary) || l[0]) || {}).guardian }); DB.studentById[sid] = s; out.push(s); });
    DB.students.splice(0, DB.students.length, ...out);
    DB.sections.forEach(s => { s.strength = out.filter(x => x.classId === s.id).length; });
    DB.parents.splice(0, DB.parents.length, ...LEG.parents); const here = new Set(out.map(s => s.id));
    [...T.links.values()].forEach(l => { if (!here.has(l.student) || LEG.kids.has(l.guardian) && LEG.kids.get(l.guardian).includes(l.student)) return; const g = T.guardians.get(l.guardian); let p = DB.parentById[g.id]; if (!p) p = DB.parentById[g.id] = { id: g.id, name: g.name, relation: l.relation, phone: g.phone, email: g.email, occupation: g.occupation, children: [] }; if (!DB.parents.includes(p)) DB.parents.push(p); });
    DB.parents.forEach(p => { const own = (byGuardian.get(p.id) || []).filter(l => here.has(l.student)).map(l => l.student); p.children = own.length ? own : (LEG.kids.get(p.id) || []); });
  }

  window.SIS = { MAIN, YEAR, TODAY, AREAS, SETTINGS, RULES, CERTS, IDTYPES, SisError, addDays, yearEnd, load, ready, tx, get, all, put, avg,
    can, scopeCampuses, scopeType, viewCampuses, view, setView, assignments, canCampus, withinMine, assignableRoles, scopeName, grantFor, audit, auditRows, userName, user, personas, menuKey,
    campus, school, schoolOf, campusLabel, allCampuses, enrolments, visibleEnrolments, currentOf, upcomingOf, active, activeIn, lifecycle, classOf, accessTo, student, homeCampus, directory, perf, fees, linksOf, childrenOf, family, selectedChild, atMain,
    register, registerOpen, submitRegister, sectionsOf, secClass, roster, today, setting, setSetting, canSet, lockAbove, overriders, saveSchool, setSchoolStatus, saveCampus, setCampusStatus, readiness, saveSection, seats,
    saveUser, assignRole, endAssignment, setPerm, addRole, giveGrant, endGrant, matchInfo, saveApplication, canResolveMatch, resolveMatch, completeApplication, verifyApplication, decideApplication, APP_OPEN, appDocs, appDocsLeft, admSeats, queueAhead, appInfo, appTurn, setAppDoc, sendBackApplication, waitlistApplication, canRedirect, redirectOptions, redirectApplication, canNudge, nudgeApplication, noteApplication, withdrawApplication, reopenApplication, guardianMatch, enrolApplication, changeSection, editStudent, addGuardian, setRights,
    openTransfer, openMove, stepsFor, nextStep, canStep, moveInfo, moveTurn, canNudgeMove, nudgeMove, transferList, transfer, crossSchool, requestTransfer, decideTransfer, cancelTransfer, completeTransfer, withdrawalList, requestWithdrawal, decideWithdrawal,
    draftPromotion, setOutcome, promotionPreview, submitPromotion, canPromote, decidePromotion, docs, addDoc, verifyDoc, ids, canReveal, reveal, setId, issued, issue, revoke, verify,
    flagsFor, flagged, actOnFlag, remedialList, saveRemedial, remedialSession, closeRemedial, canFlag, REFERRAL, NEED, REDIRECT, OUTCOMES, SAFETY, hasCounsellor, canRefer, refer, referrals, inbox, myReferral, myReferrals, withdrawReferral, decideReferral, cases, openCaseFor, createCase, openCase, safetyLeft, setNeed, setSafety, alertPrincipal, urgentAlerts, seeAlert, addTask, setTask, book, setMeeting, myMeetings, caseNext, closeCase, reopenCase, support, openSupport, supportAccess, canSupport, caseload, caseSummary, canEditIep, supportLog, concernList, openConcernCount, openConcern, saveConcern, reportConcern, myConcerns, concernByCode, addSession, saveIep, releasable, release,
    msgsOf, targets, answer, consentList, requestConsent, respond, remind, applyLeave, leaveDays, leaveNeedsProof, absences, decideLeave, canDecideLeave, cancelLeave, canCancelLeave, leaveOn, leaveList, stats, total, gradeDist, gradePerf, health,
    HS: { NEXT: HS_NEXT, LEVEL: HS_LEVEL, PAY: HS_PAY, PROOF: HS_PROOF, FREE: HS_FREE, CATEGORIES: HS_CATEGORIES, DISABILITY: HS_DISABILITY, UPLOADS: HS_UPLOADS, EXAMS: HS_EXAMS, FIX: HS_FIX, ACTIVE: HS_ACTIVE, CLOSED: HS_CLOSED, WON: HS_WON, NEEDS: HS_NEEDS, RTE: HS_RTE, GRADES: HS_GRADES, demo: SEED.HS },
    ageOn, hsLevel, hsTarget, hsTargetLabel, hsWhen, hsNeeds, hsEligible, hsNeedsStudent, outsideOf, gradeNow, atOurSchool, hsSchoolRecord, hsSchoolDocs, hsPassport, hsMissing, hsComplete, hsSave, hsUpload, hsSetWhen, hsRequestVerify, hsGetRecords, hsVerifyQueue, hsOverdue, hsVerify, verifiedBy, hsRequestCorrection, hsResolveCorrection, hsCorrections,
    hsAddChild, hsRecordsRequest, hsCollegeRecords, hsOfficeAnswer, hsDigiLocker,
    hsRecommenders, hsRecs, hsRequestRec, hsRecsForMe, hsWriteRec, hsColleges, courseOf, hsCheck, hsMayApply, hsList, hsChoice, hsListAdd, hsListRemove, hsListMove, hsLimit, hsShareable, hsApps, hsApply, hsApplyMany, hsDeleteDraft, hsConsent, hsWithdraw, hsReply, hsAddResult,
    seatFee, refundNote, hsRefund, hsConfirmSeat, hsCancelSeat, hsDeclineOffer, hsSweep, hsLeave, hsMarkJoined, hsLeavingList, liveOffer,
    hsMyCollege, hsInbox, hsApp, hsOpen, hsAsk, hsSeats, hsDecide, hsFinalise, hsLinkApp, hsLinkDecide, hsLinkJoined, hsRecordDecision, hsDesk, hsReport, hsShow, hsFamily };
})();
