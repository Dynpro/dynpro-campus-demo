/* =========================================================================
   The working tabs of every School ERP module, for all campuses at once.
   Each tab lists the same records its Knowledge Park desk keeps, with a row
   for every campus in view. No DOM code lives here.
   Students, classes, timetables, exams, results, fees, staff cover, settings
   and the activity log are real for every campus. Views marked `sample` are
   live at Knowledge Park and sample figures elsewhere.
   ========================================================================= */
(function () {
  'use strict';
  const { MAIN, TODAY, addDays } = SIS, X = ERPDB, D = () => ERP.db(), H = GroupAdmin, P = Principal, M = GroupModules, live = cid => cid === MAIN;
  const sum = (l, f) => l.reduce((n, x) => n + (+f(x) || 0), 0), pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : null, uniq = l => [...new Set(l)], clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const nameOf = id => (SIS.get('students', id) || ERP.person(id) || { name: id }).name, clsOf = id => { const e = SIS.currentOf(id); return e ? SIS.classOf(e) : '—'; };
  const subName = id => (DB.subjects[id] || { name: id }).name, gradeName = g => (DB.gradeById[g] || { label: g }).label, kids = cid => SIS.activeIn([cid]), grades = cid => uniq(SIS.sectionsOf(cid).map(s => s.grade)), order = g => DB.gradeById[g].order;
  const seedOf = text => [...text].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7) >>> 0, share = cid => kids(cid).length / (kids(MAIN).length || 1);
  const FIRST = ['Aditi', 'Rohan', 'Sneha', 'Karthik', 'Nisha', 'Varun', 'Pallavi', 'Manish', 'Divya', 'Akash', 'Megha', 'Siddharth', 'Ritu', 'Naveen'], LAST = ['Kulkarni', 'Pai', 'Nambiar', 'Joshi', 'Reddy', 'Shenoy', 'Das', 'Mathew', 'Bhat', 'Saxena', 'Gowda'];
  // Sample records for a campus: Knowledge Park's kind of records, in proportion to its students. The same every visit.
  function like(cid, key, list, make) {
    const l = kids(cid); if (!l.length || !list.length) return []; const r = DB.seeded(seedOf(cid + key)), pick = a => a[Math.floor(r() * a.length)];
    return Array.from({ length: Math.max(1, Math.round(list.length * share(cid))) }, () => make(pick(list), { kid: pick(l).student, r, pick, person: pick(FIRST) + ' ' + pick(LAST) }));
  }
  const today = (cid, s) => (P.staffToday(cid, s) || {}).status || '—', teachers = cid => P.staffOf(cid).filter(s => s.type === 'Teaching'), days = DB.days, periods = [0, 1, 2, 3, 4, 5, 6, 7];
  // Who teaches what to whom, read from the timetable
  const memo = {}, once = (key, make) => memo[key] || (memo[key] = make());
  function lessons(cid) { const m = new Map(); P.classes(cid).forEach(cls => days.forEach(d => periods.forEach(p => { const x = P.cell(cid, cls, d, p); if (!x || !DB.subjects[x.subject]) return; const k = cls + '|' + x.subject, y = m.get(k) || { cls, grade: cls.slice(0, cls.lastIndexOf('-')), subject: x.subject, by: {}, n: 0 }; y.n++; if (x.teacher) y.by[x.teacher] = (y.by[x.teacher] || 0) + 1; m.set(k, y); }))); return [...m.values()].map(y => Object.assign(y, { teacher: (Object.entries(y.by).sort((a, b) => b[1] - a[1])[0] || [''])[0] })); }
  const chapters = (g, s) => once('ch|' + g + s, () => { const l = DB.curriculum(g, s); return { chapters: l.length, topics: sum(l, c => c.topics.length), skills: sum(l, c => c.skillCount) }; });
  const eachSubject = (cid, f) => grades(cid).flatMap(g => DB.gradeSubjects(g).map(s => f(g, s)));

  /* ------------------------------ Money and pay ------------------------------ */
  // The other campuses keep only a monthly total, so it is divided by role here
  const WEIGHT = [[/Principal/, 3.2], [/Teacher|Teaching/, 1.7], [/Superintendent|Accountant/, 1.4], [/Librarian|Nurse|Assistant/, 1.1]];
  function pay(cid) {
    if (live(cid)) return X.staff.map(s => { const p = ERP.payslip(s.id, '2026-12'); return { s, gross: p.earned, pf: p.deductions[0][1], esi: p.deductions[1][1], pt: p.deductions[2][1], tds: p.deductions[3][1], ded: p.ded, net: p.net }; });
    const l = P.staffOf(cid), w = l.map(s => (WEIGHT.find(x => x[0].test(s.designation)) || [0, 0.8])[1]), all = sum(w, x => x), cost = GroupFin.campusFin(SIS.campus(cid)).payroll.cost, R = D().settings.salary;
    return l.map((s, i) => { const gross = Math.round(cost * w[i] / all), pf = Math.round(Math.min(gross * 0.6, R.pfCap) * R.pfRate / 100), esi = gross <= R.esiLimit ? Math.round(gross * R.esiRate / 100) : 0, pt = gross >= R.ptThreshold ? R.pt : 0, tds = gross > 100000 ? Math.round(gross * 0.05) : 0, ded = pf + esi + pt + tds; return { s, gross, pf, esi, pt, tds, ded, net: gross - ded }; });
  }
  const books = cid => GroupFin.campusFin(SIS.campus(cid)), owing = cid => P.feeRows(cid).flatMap(r => r.owing.map(o => Object.assign({ cls: r.cls }, o)));
  const parentOf = sid => { const l = SIS.linksOf(sid).slice().sort((a, b) => b.primary - a.primary)[0]; return (l && SIS.get('guardians', l.guardian)) || { name: '—', phone: '—' }; };

  /* ------------------------------ One member of staff ------------------------------ */
  const MAX_PERIODS = P.MAX_PERIODS;
  function person(cid, id) {
    const s = P.staffOf(cid).find(x => x.id === id); if (!s) return null;
    const t = live(cid) && s.teacherId ? DB.teacherById[s.teacherId] : null, key = t ? t.id : s.id, week = s.type !== 'Teaching' ? [] : P.classes(cid).flatMap(cls => days.flatMap(day => periods.map(p => { const x = P.cell(cid, cls, day, p); return x && x.teacher === key ? { cls, day, p, subject: subName(x.subject) } : null; }).filter(Boolean)));
    const now = P.dayName(TODAY), at = P.staffToday(cid, s) || {}, teaching = s.type === 'Teaching';
    return { s, t, campus: cid, teaching, status: at.status || '—', in: at.in || '', years: s.joined ? Math.floor((new Date(TODAY) - new Date(s.joined)) / 31557600000) : null, subjects: (t ? t.subjects : s.subjects || []).map(subName), classes: uniq(week.map(x => x.cls)),
      classTeacher: SIS.sectionsOf(cid).filter(x => x.teacher && [s.name, t && t.full].includes(x.teacher)).map(SIS.secClass), periods: week.length, max: MAX_PERIODS, today: week.filter(x => x.day === now).sort((a, b) => a.p - b.p), leave: P.staffLeave(cid).filter(l => l.staffId === id), pay: pay(cid).find(p => p.s.id === id) };
  }
  // Everything held about one member of staff, for the details page. Knowledge Park's HR records are live; the other campuses' are sample figures.
  const QUAL = { math: 'M.Sc. Mathematics, B.Ed.', english: 'M.A. English, B.Ed.', science: 'M.Sc., B.Ed.', physics: 'M.Sc. Physics, B.Ed.', chemistry: 'M.Sc. Chemistry, B.Ed.', biology: 'M.Sc. Botany, B.Ed.', evs: 'B.El.Ed.', cs: 'M.C.A., B.Ed.', sst: 'M.A. History, B.Ed.', history: 'M.A. History, B.Ed.', geography: 'M.A. Geography, B.Ed.' };
  const campusOf = id => { const c = X.staffById[id] ? MAIN : String(id).split('-')[0]; return SIS.allCampuses().some(x => x.id === c) ? c : null; };
  function record(id) {
    const cid = campusOf(id), x = cid && person(cid, id); if (!x) return null; const { s, t } = x, key = t ? t.id : s.id, r = DB.seeded(seedOf(id)), between = (a, b) => Math.round(a + r() * (b - a)), main = live(cid), d = D();
    const load = lessons(cid).filter(l => l.by[key]), res = Object.fromEntries(P.results(cid).map(c => [c.cls, c.avg])), secs = Object.fromEntries(SIS.sectionsOf(cid).map(c => [SIS.secClass(c), c.id]));
    x.load = load.map(l => ({ cls: l.cls, id: secs[l.cls], subject: subName(l.subject), periods: l.by[key], students: SIS.roster(cid, l.cls).length, average: res[l.cls] == null ? null : res[l.cls] })).sort((a, b) => order(a.cls.slice(0, a.cls.lastIndexOf('-'))) - order(b.cls.slice(0, b.cls.lastIndexOf('-'))) || (a.cls < b.cls ? -1 : 1));
    x.pupils = sum(uniq(x.load.map(l => l.cls)), k => x.load.find(l => l.cls === k).students);
    x.week = !x.teaching ? null : days.map(day => ({ day, cells: periods.map(p => { if (day === 'Sat' && p > 3) return null; const cls = P.classes(cid).find(k => (P.cell(cid, k, day, p) || {}).teacher === key); return cls ? { cls, subject: P.cell(cid, cls, day, p).subject } : {}; }) }));
    x.covers = !x.teaching ? [] : P.thisWeek().flatMap(date => P.coverList(cid, date).filter(g => g.sub === key).map(g => ({ date, p: g.p, cls: g.sec, subject: subName(g.subject), away: P.teacherName(cid, g.absent) })));
    const pool = X.training, mail = s.name.toLowerCase().replace(/^(dr|mrs|ms|mr)\.\s*/, '').replace(/[^a-z]+/g, '.');
    if (main) {
      const slip = ERP.payslip(id, '2026-12'); x.exp = t ? t.exp : null; x.qual = t ? t.qual : ''; x.phone = (t && t.phone) || s.phone; x.email = (t && t.email) || s.email; x.balance = d.leaveBalance[id] || {}; x.training = d.training.filter(k => k.staffId === id); x.appraisal = d.appraisals[id] || {}; x.assets = X.issuedAssets[id] || []; x.exit = d.exits.find(e => e.staffId === id) || null;
      x.salary = { earnings: slip.earnings.concat(slip.lopAmt ? [['Loss of pay (' + slip.lop + (slip.lop === 1 ? ' day)' : ' days)'), -slip.lopAmt]] : []), deductions: slip.deductions, gross: slip.earned, ded: slip.ded, net: slip.net, yearly: (slip.gross + slip.employer) * 12 };
    } else {
      x.exp = (x.years || 0) + between(0, 6); x.qual = x.teaching ? QUAL[(s.subjects || [])[0]] || 'B.Ed.' : ''; x.phone = '+91 90000 ' + between(10000, 99999); x.email = mail + '.' + id.toLowerCase().replace(/[^a-z0-9]/g, '') + '@dynpro.example'; x.balance = { 'Casual leave': between(3, 12), 'Sick leave': between(2, 10), 'Earned leave': between(4, 18) };
      x.training = x.teaching ? Array.from({ length: between(2, 6) }, () => { const k = pool[Math.floor(r() * pool.length)]; return { title: k.title, hours: k.hours, date: k.date, by: k.by }; }) : []; const self = between(3, 5); x.appraisal = { self, hod: r() < 0.8 ? Math.max(2, self - between(0, 1)) : null, principal: null, increment: null };
      x.assets = x.teaching ? [{ name: 'Laptop', tag: `${cid}/IT/${between(100, 999)}`, since: '2025-06-01' }, { name: 'Teacher’s handbook set', tag: `${cid}/LIB/${between(100, 999)}`, since: '2026-04-05' }] : []; x.exit = null;
      const p = x.pay, basic = Math.round(p.gross / 1.62), hra = Math.round(p.gross * 0.25); x.salary = { earnings: [['Basic', basic], ['House rent allowance', hra], ['Other allowances', p.gross - basic - hra]], deductions: [['Provident fund', p.pf], ['ESI', p.esi], ['Professional tax', p.pt], ['Income tax (TDS)', p.tds]], gross: p.gross, ded: p.ded, net: p.net, yearly: (p.gross + p.pf) * 12 };
    }
    x.training = x.training.slice().sort((a, b) => a.date < b.date ? 1 : -1); x.hours = sum(x.training, k => k.hours);
    x.assignments = t ? DB.assignments.filter(a => a.teacher === t.id) : []; x.quizzes = t ? DB.quizzes.filter(q => q.teacher === t.id) : []; x.courses = t ? DB.courses.filter(c => c.teacher === t.id) : []; x.sample = !main;
    return x;
  }
  const withStaff = (r, s) => Object.assign(r, { staff: s.id });

  /* ------------------------------ Results by subject ------------------------------ */
  function subjectScores(cid) {
    return grades(cid).flatMap(g => { const l = kids(cid).filter(e => e.grade === g); return DB.gradeSubjects(g).map(s => {
      const real = live(cid) ? l.map(e => DB.studentById[e.student]).filter(x => x && x.marks[s]).map(x => App.pct ? App.pct(x, s) : 0) : null, avg = SIS.avg(l.map(e => SIS.perf(e).score).filter(x => x != null));
      const v = real ? SIS.avg(real) : avg == null ? null : Math.round(clamp(avg + (DB.seeded(seedOf(cid + g + s))() - 0.5) * 9, 0, 100) * 10) / 10; return [gradeName(g), subName(s), real ? real.length : l.length, v]; }).filter(r => r[2] && r[3] != null); });
  }
  const level = v => v >= 90 ? 'Mastered' : v >= 75 ? 'Proficient' : v >= 60 ? 'Developing' : 'Beginning';
  const outcomes = cid => [['VIII', DB.learningOutcomes], ['IV', DB.learningOutcomesIV]].filter(x => grades(cid).includes(x[0])).flatMap(([g, l]) => l.map(o => { const v = live(cid) ? o.cls : clamp(Math.round(o.cls + (DB.seeded(seedOf(cid + o.code))() - 0.5) * 14), 0, 100); return [o.text, gradeName(g), subName(o.subject), v, level(v)]; }));

  /* ------------------------------ Data and privacy ------------------------------ */
  const priv = () => window.Compliance || {}, optional = () => DB.consentPurposes.filter(p => !p.required);
  const consents = cid => live(cid) ? priv().consentRegister().map(x => ({ student: x.s.id, given: Object.values(x.c).filter(Boolean).length, ok: x.verified === 'Verified', method: x.method }))
    : kids(cid).map(e => { const r = DB.seeded(seedOf(e.student)), ok = r() < 0.9, x = r(); return { student: e.student, ok, given: optional().filter(() => r() < 0.77).length, method: ok ? x < 0.62 ? 'DigiLocker' : x < 0.9 ? 'School office document check' : 'Email OTP + ID' : '—' }; });
  const requests = cid => live(cid) ? priv().dataRequests().map(r => [r.type, r.requester, r.subject, r.received, r.status]) : like(cid, 'dr', DB.dataRequestsSeed.filter(r => r.rel === 'Parent' || r.rel === 'Guardian'), (r, x) => [r.type, parentOf(x.kid).name, `${nameOf(x.kid)} (${clsOf(x.kid)})`, addDays(TODAY, -Math.floor(x.r() * 28) - 1), x.r() < 0.6 ? 'Completed' : 'In Progress']);
  const incidents = cid => live(cid) ? priv().incidents().map(i => [i.title, i.date.slice(0, 10), i.severity, i.personal ? 'Yes' : 'No', i.affected, i.status]) : like(cid, 'in', [['Email sent to the wrong parent', 'Medium', 'Yes', 1], ['Staff tablet lost and wiped', 'Low', 'No', 0], ['Phishing email about fees', 'Medium', 'No', 0]], (i, x) => [i[0], addDays(TODAY, -Math.floor(x.r() * 150) - 5), i[1], i[2], i[3], 'Closed']);
  const retention = cid => (live(cid) ? priv().retention() : DB.retention.map(r => Object.assign({}, r, { count: Math.round(r.count * share(cid)) }))).map(r => [r.cat, r.period, r.basis, r.count]);
  function disclosure(cid) {
    const board = SIS.schoolOf(cid).board; if (!/CBSE/.test(board)) return [['CBSE public disclosure', 'General', 'Not required', `This school follows ${board}`]];
    const ed = State.get().disclosureEdits || {}; return DB.disclosure.flatMap(s => s.items.map(i => { const st = live(cid) ? ed[i[0]] || i[1] : DB.seeded(seedOf(cid + i[0]))() < 0.86 ? 'Published' : 'Missing'; return [i[0], s.sec.replace(/^\w · /, ''), st, live(cid) && st === 'Expiring' && i[2] ? 'Expires ' + UI.fmtDate(i[2]) : '—']; }));
  }

  /* ------------------------------ The tabs ------------------------------ */
  // View: label, columns, rows for one campus. A column's last character sets its format:
  // # number, % share, $ money, @ date, * status. `cards` are extra totals; `go` opens a student from a row. A row with `staff` opens that person’s profile.
  const V = (label, cols, rows, o) => Object.assign({ label, cols: cols.split('|').map(c => /[#%$@*]$/.test(c) ? { label: c.slice(0, -1), fmt: c.slice(-1) } : { label: c, fmt: '' }), rows }, o);
  const S = { sample: true }, count = (i, v) => l => l.filter(r => [].concat(v).includes(r[i])).length, total = i => l => sum(l, r => r[i]), mean = i => l => SIS.avg(l.map(r => r[i]).filter(x => x != null));
  const svc = (cid, k) => M.service(cid)[k];
  const LIST = {
    'student-360': [V('Students', 'Student|Number|Class|Attendance%|Average result%|Fees owed$', cid => kids(cid).map(e => { const p = SIS.perf(e), s = SIS.get('students', e.student); return Object.assign([s.name, s.no, SIS.classOf(e), p.att, p.score, SIS.fees(e.student).due], { student: e.student }); }), { go: true, cards: [['Average attendance', mean(3), '%'], ['Average result', mean(4), '%'], ['Fees owed', total(5), '$']] })],
    alumni: [V('Alumni', 'Name|Class of|College|Work|City|Mentor', cid => live(cid) ? D().alumni.map(a => Object.assign([a.name, a.batch, a.uni, a.career, a.city, a.mentor ? 'Yes' : 'No'], { noEmail: !a.email })) : like(cid, 'al', D().alumni, (a, x) => [x.person, a.batch, a.uni, a.career, a.city, a.mentor ? 'Yes' : 'No']), Object.assign({ cards: [['Mentors', count(5, 'Yes')]] }, S))],
    enquiries: [V('Enquiries', 'Child|Grade|Stage*|Source', cid => svc(cid, 'enquiries').map(e => [e.name, gradeName(e.grade), e.stage, e.source]), Object.assign({ cards: [['Open', l => l.filter(r => !['Lost', 'Fee paid'].includes(r[2])).length], ['Seats confirmed', count(2, 'Fee paid')], ['Lost', count(2, 'Lost')]] }, S))],
    'academic-setup': [
      V('Subjects', 'Subject|Grades|Classes#|Teachers#|Periods a week#', cid => { const l = lessons(cid); return uniq(l.map(x => x.subject)).map(s => { const y = l.filter(x => x.subject === s); return [subName(s), uniq(y.map(x => x.grade)).sort((a, b) => order(a) - order(b)).join(', '), y.length, new Set(y.flatMap(x => Object.keys(x.by))).size, sum(y, x => x.n)]; }); }),
      V('Teachers and classes', 'Class|Subject|Main teacher|Periods a week#', cid => lessons(cid).map(x => [x.cls, subName(x.subject), P.teacherName(cid, x.teacher) || '—', x.n]))],
    curriculum: [V('Curriculum', 'Grade|Subject|Chapters#|Topics#|Skills#', cid => eachSubject(cid, (g, s) => { const c = chapters(g, s); return [gradeName(g), subName(s), c.chapters, c.topics, c.skills]; }), { noun: 'Grade subjects', note: 'Every campus uses the group’s shared NCERT-aligned curriculum for the grades it offers.' })],
    'curriculum-mapping': [V('Mapping', 'Grade|Subject|Skills#|Fully mapped#|Coverage%', cid => eachSubject(cid, (g, s) => { const c = CurriculumMap.coverage(g, s); return [gradeName(g), subName(s), c.skills, c.mapped, pct(c.mapped, c.skills)]; }).filter(r => r[2]), { noun: 'Grade subjects', note: 'The mapping is shared, so a change made for one campus applies to every campus with that grade.', cards: [['Skills mapped', l => pct(sum(l, r => r[3]), sum(l, r => r[2])), '%']] })],
    courses: [V('Courses', 'Course|Grade|Classes|Teacher|Lessons#|Progress%', cid => DB.courses.filter(c => grades(cid).includes(c.grade)).map(c => { if (live(cid)) return [c.title, gradeName(c.grade), c.classes.join(', '), (DB.teacherById[c.teacher] || {}).full || '—', c.lessons, c.progress]; const cls = SIS.sectionsOf(cid).filter(s => s.grade === c.grade).map(SIS.secClass), t = lessons(cid).find(x => x.subject === c.subject && cls.includes(x.cls)); return [c.title, gradeName(c.grade), cls.join(', '), t ? P.teacherName(cid, t.teacher) : '—', c.lessons, clamp(Math.round(c.progress + (DB.seeded(seedOf(cid + c.id))() - 0.5) * 20), 0, 100)]; }), Object.assign({ cards: [['Average progress', mean(5), '%']] }, S))],
    'academic-years': [
      V('Years and terms', 'Year|Starts@|Ends@|Terms|Status*|Students', cid => DB.academicYears.concat(State.get().newYears || []).map(y => [y.id, y.start, y.end, y.terms.map(t => `${t.name}: ${t.start} to ${t.end}`).join('; '), y.status, y.status === 'Current' ? kids(cid).length : live(cid) && y.students ? y.students : '—']), { noun: 'Year records', note: 'Past student numbers are kept only at Knowledge Park.' }),
      V('Calendar', 'Date|What|From@|To@', cid => H.calendar().filter(e => e.campuses.includes(cid)).map(e => [e.title, e.type, e.from, e.to]))],
    timetable: [V('Timetables', 'Class|Day|1|2|3|4|5|6|7|8', cid => P.classes(cid).flatMap(k => days.map(d => [k, d].concat(periods.map(p => { const x = P.cell(cid, k, d, p); return x ? subName(x.subject) : '—'; })))), Object.assign({ noun: 'Class days', cards: [['Classes', l => new Set(l.map(r => r.campus + r[0])).size]] }, S))],
    substitutions: [V('Cover today', 'Period#|Class|Subject|Teacher away|Cover|Status*', cid => P.coverList(cid, TODAY).map(g => Object.assign([g.p + 1, g.sec, subName(g.subject), P.teacherName(cid, g.absent), g.sub ? P.teacherName(cid, g.sub) : '—', g.sub ? 'Assigned' : 'Unassigned'], { gap: g })), Object.assign({ noun: 'Periods needing cover', cards: [['Without cover', count(5, 'Unassigned')], ['Teachers away', l => new Set(l.map(r => r.campus + r[3])).size]] }, S))],
    exams: [
      V('Exams', 'Exam|Grades|Starts@|Ends@|Status*|Principal', cid => P.exams(cid).map(e => [e.name, P.examGrades(cid, e).join(', '), e.start, e.end || e.start, e.status, e.decision ? e.decision.ok ? 'Approved' : 'Changes asked' : e.status === 'Scheduled' ? 'Waiting' : '—']), { cards: [['Date sheets to approve', count(5, 'Waiting')], ['Results published', count(4, 'Results Published')]] }),
      V('Date sheets', 'Exam|Date@|Time|Grade|Subject', cid => P.exams(cid).filter(e => (e.end || e.start) >= TODAY).flatMap(e => P.dateSheet(cid, e).map(r => [e.name, r.date, r.time, order2(r.grade) ? r.grade : P.examGrades(cid, e).join(', '), r.subject])), { noun: 'Papers' })],
    'exam-ops': [V('Rooms and invigilators', 'Exam|Starts@|Class|Students#|Rooms needed#|Invigilators needed#', cid => P.exams(cid).filter(e => e.start >= TODAY).slice(0, 1).flatMap(e => SIS.sectionsOf(cid).filter(s => P.examGrades(cid, e).includes(s.grade)).map(s => { const n = SIS.roster(cid, SIS.secClass(s)).length, rooms = Math.ceil(n / 30); return [e.name, e.start, SIS.secClass(s), n, rooms, rooms]; })).filter(r => r[3]), { noun: 'Classes sitting the next exam', note: 'For the next exam at each campus, with 30 students and one invigilator to a room.', cards: [['Students', total(3)], ['Rooms needed', total(4)], ['Invigilators needed', total(5)]] })],
    'class-reports': [V('Results by class', 'Class|Class teacher|Students#|Average%|Last term%|Highest%|75% or more#|Below minimum#', cid => P.results(cid).filter(r => r.students).map(r => [r.cls, r.teacher || '—', r.students, r.avg, r.prev, r.best, r.high, Array.isArray(r.low) ? r.low.length : r.low]), { noun: 'Classes', cards: [['Average', l => pct(sum(l, r => r[2] * r[3]) / 100, sum(l, r => r[2])), '%'], ['Students at 75% or more', total(6)], ['Below minimum', total(7)]] })],
    'subject-performance': [V('Results by subject', 'Grade|Subject|Students#|Average%', subjectScores, Object.assign({ noun: 'Grade subjects', cards: [['Average', mean(3), '%']] }, S))],
    mastery: [V('Learning outcomes', 'Outcome|Grade|Subject|Class average%|Level', outcomes, Object.assign({ cards: [['Average', mean(3), '%'], ['Below 75%', l => l.filter(r => r[3] < 75).length]] }, S))],
    teachers: [V('Teachers', 'Teacher|Role|Subjects|Periods a week#|Today*', cid => { const n = {}; P.classes(cid).forEach(k => days.forEach(d => periods.forEach(p => { const x = P.cell(cid, k, d, p); if (x && x.teacher) n[x.teacher] = (n[x.teacher] || 0) + 1; }))); return teachers(cid).map(s => { const t = live(cid) ? DB.teacherById[s.teacherId] : null; return withStaff([s.name, s.designation, (t ? t.subjects : s.subjects || []).map(subName).join(', ') || '—', n[t ? t.id : s.id] || 0, today(cid, s)], s); }); }, Object.assign({ cards: [['Away today', count(4, ['On Leave', 'Absent'])], ['Average periods a week', mean(3)]] }, S))],
    'staff-360': [V('Staff profiles', 'Name|Role|Department|Joined@|Leave requests#|Today*', cid => P.staffOf(cid).map(s => withStaff([s.name, s.designation, s.dept, s.joined, P.staffLeave(cid).filter(l => l.staffId === s.id).length, today(cid, s)], s)), Object.assign({ noun: 'Staff' }, S))],
    fees: [V('Fee records', 'Student|Class|Due so far$|Paid$|Owed$|Status*', cid => kids(cid).map(e => { const f = SIS.fees(e.student); return Object.assign([nameOf(e.student), SIS.classOf(e), f.expected, f.paid, f.due, f.status], { student: e.student }); }), { go: true, noun: 'Students', cards: [['Paid', total(3), '$'], ['Owed', total(4), '$'], ['Students owing', l => l.filter(r => r[4] > 0).length]] })],
    'fee-bill': [V('Fees to collect', 'Student|Class|Owed$|Status*|Parent|Phone', cid => owing(cid).map(o => { const g = parentOf(o.student); return Object.assign([nameOf(o.student), o.cls, o.due, o.status, g.name, g.phone], { student: o.student }); }), { go: true, noun: 'Students owing', cards: [['Owed', total(2), '$'], ['Overdue', count(3, 'Overdue')]] })],
    'fee-setup': [
      V('Yearly fees', 'Grade|This year$|Next year$|Admission fee$', cid => { const p = H.feePlan(SIS.schoolOf(cid).id); return grades(cid).map(g => [gradeName(g), p.now[g] || 0, p.rates[g].yearly, p.rates[g].admission]); }, { noun: 'Campus grades', note: 'Fees are set for each school under Fee Structure.' }),
      V('Concessions', 'Student|Class|Concession|Share%|Status*', cid => { const t = id => (X.concessionTypes.find(x => x.id === id) || { name: id }).name; return live(cid) ? D().concessions.map(c => [nameOf(c.studentId), clsOf(c.studentId), t(c.type), c.pct, c.status]) : like(cid, 'cn', X.concessions, (c, x) => [nameOf(x.kid), clsOf(x.kid), t(c.type), c.pct, 'Approved']); }, S)],
    accounts: [
      V('Accounts', 'Account|Type|This year$', cid => { const b = books(cid); return X.ACCOUNTS.filter(a => ['Income', 'Expense'].includes(a.type) && b.acc(a.code)).map(a => [a.name, a.type === 'Expense' ? 'Spending' : 'Income', b.acc(a.code)]); }, Object.assign({ cards: [['Income', l => sum(l.filter(r => r[1] === 'Income'), r => r[2]), '$'], ['Spending', l => sum(l.filter(r => r[1] === 'Spending'), r => r[2]), '$']] }, S)),
      V('By month', 'Month|Income$|Spending$|Surplus$', cid => { const b = books(cid), of = (m, t) => sum(X.ACCOUNTS.filter(a => a.type === t), a => b.months[m][a.code]); return X.FY_MONTHS.map(m => { const i = of(m, 'Income'), s = of(m, 'Expense'); return [ERP.monthLabel(m), i, s, i - s]; }); }, Object.assign({ noun: 'Campus months', cards: [['Income', total(1), '$'], ['Spending', total(2), '$'], ['Surplus', total(3), '$']] }, S))],
    payroll: [V('December salaries', 'Name|Role|Gross$|Deductions$|Take-home$|Payroll*', cid => { const st = books(cid).payroll.status; return pay(cid).map(p => withStaff([p.s.name, p.s.designation, p.gross, p.ded, p.net, st], p.s)); }, Object.assign({ noun: 'Staff', cards: [['Gross', total(2), '$'], ['Deductions', total(3), '$'], ['Take-home', total(4), '$']] }, S))],
    'hr-lifecycle': [
      V('Job openings', 'Post|Department|Posted@|Closes@|Status*|Applicants#', cid => live(cid) ? D().openings.map(o => [o.title, o.dept, o.posted, o.closes, o.status, D().applicants.filter(a => a.job === o.id).length]) : like(cid, 'jo', X.openings, (o, x) => [o.title, o.dept, o.posted, o.closes, o.status, 2 + Math.floor(x.r() * 7)]), Object.assign({ cards: [['Applicants', total(5)]] }, S)),
      V('Leaving', 'Name|Role|Resigned@|Last day@|Status*', cid => live(cid) ? D().exits.map(e => { const s = X.staffById[e.staffId]; return [s.name, s.designation, e.resigned, e.lastDay, e.status]; }) : like(cid, 'ex', X.exits, (e, x) => { const s = x.pick(P.staffOf(cid)); return [s.name, s.designation, e.resigned, e.lastDay, 'Notice period']; }), Object.assign({ noun: 'Staff leaving' }, S))],
    statutory: [V('December deductions', 'Return|Staff#|Amount$|Due@', cid => { const l = pay(cid); return [['Provident fund', 'pf', '2027-01-15'], ['ESI', 'esi', '2027-01-15'], ['Professional tax', 'pt', '2027-01-20'], ['Income tax (TDS)', 'tds', '2027-01-07']].map(([n, k, due]) => [n, l.filter(p => p[k]).length, sum(l, p => p[k]), due]); }, Object.assign({ noun: 'Returns', note: 'Deductions from staff salaries. The employer’s share is not included.', cards: [['To pay', total(2), '$']] }, S))],
    staff: [
      V('Today', 'Name|Role|Department|In|Today*', cid => P.staffOf(cid).map(s => { const t = P.staffToday(cid, s) || {}; return withStaff([s.name, s.designation, s.dept, t.in || '—', t.status || '—'], s); }), Object.assign({ noun: 'Staff', cards: [['In school', count(4, ['Present', 'Late'])], ['On leave', count(4, 'On Leave')], ['Absent', count(4, 'Absent')]] }, S)),
      V('Leave', 'Name|Leave|From@|To@|Reason|Status*', cid => P.staffLeave(cid).map(l => withStaff([P.staffById(cid, l.staffId).name, l.type, l.from, l.to, l.reason, l.status], { id: l.staffId })), Object.assign({ noun: 'Leave requests', cards: [['Waiting', count(5, 'Pending')]] }, S))],
    announcements: [V('Announcements', 'Title|From|For|Date@', cid => M.messages().filter(m => m.campuses.includes(cid)).map(m => [m.title, 'Head office', 'Parents', m.at]).concat(live(cid) ? App.announcements ? App.announcements().map(a => [a.title, a.author, a.audience, a.date.slice(0, 10)]) : [] : like(cid, 'an', [['Parent–teacher meeting', 'Parents'], ['Winter uniform from Monday', 'Everyone'], ['Library week', 'Students'], ['Fee reminder for the third instalment', 'Parents']].concat(Array(3).fill(['Sports practice timings', 'Students'])), (a, x) => [a[0], 'School office', a[1], addDays(TODAY, -Math.floor(x.r() * 20))])).sort((a, b) => a[3] < b[3] ? 1 : -1), S)],
    transport: [V('Routes and buses', 'Route|Bus|Driver|Riders#|Seats#|Seats used%|Papers', cid => svc(cid, 'transport').map(r => [r.name, r.reg, r.driver || '—', r.riders, r.seats, pct(r.riders, r.seats), r.due || 'Valid']), Object.assign({ noun: 'Buses', note: 'The live map is on the Knowledge Park desk.', cards: [['Students on the bus', total(3)], ['Seats free', l => sum(l, r => Math.max(0, r[4] - r[3]))], ['Papers due', l => l.filter(r => r[6] !== 'Valid').length]] }, S))],
    'library-desk': [V('Books on loan', 'Book|Borrower|Class|Due@|Status*', cid => svc(cid, 'library').loans.map(l => [l.title, l.who, l.cls || '—', l.due, l.late ? 'Overdue' : 'Issued']), Object.assign({ cards: [['Overdue', count(4, 'Overdue')]] }, S))],
    library: [V('Digital books', 'Book|Series|Grade|Subject|Students with access#', cid => DB.textbooks.filter(b => grades(cid).includes(b.grade)).map(b => [b.title, b.series, gradeName(b.grade), subName(b.subject), kids(cid).filter(e => e.grade === b.grade).length]), { noun: 'Books by campus', note: 'One digital library serves every campus. A campus sees the books for the grades it offers.', cards: [['Titles', l => new Set(l.map(r => r[0] + r[1])).size]] })],
    hostel: [
      V('Blocks', 'Block|Warden|Beds#|Residents#|Free#', cid => svc(cid, 'hostel').blocks.map(b => [b.name, b.warden || '—', b.beds, b.residents, b.beds - b.residents]), Object.assign({ note: 'Only campuses with a hostel are listed.', cards: [['Beds', total(2)], ['Residents', total(3)], ['Beds free', total(4)]] }, S)),
      V('Gate passes waiting', 'Student|Class|Reason|With', cid => svc(cid, 'hostel').passes.map(p => [p.who, p.cls || '—', p.type, p.by]), S)],
    health: [V('Infirmary visits', 'Student|Class|Date@|Complaint|Action|Outcome', cid => live(cid) ? D().healthVisits.map(h => [nameOf(h.studentId), clsOf(h.studentId), h.date, h.complaint, h.action, h.outcome]) : like(cid, 'hv', X.healthVisits, (h, x) => [nameOf(x.kid), clsOf(x.kid), h.date, h.complaint, h.action, h.outcome]), Object.assign({ cards: [['Today', count(2, TODAY)]] }, S))],
    inventory: [
      V('Stock', 'Item|Type|In stock#|Reorder at#|Unit|Status*', cid => svc(cid, 'stores').items.map(i => [i.name, i.cat, i.stock, i.reorder, i.unit, i.status]), Object.assign({ cards: [['To reorder', l => l.filter(r => r[5] !== 'In stock').length]] }, S)),
      V('Assets', 'Asset|Type|Quantity#|Value today$', cid => svc(cid, 'stores').assets.map(a => [a.name, a.cat, a.qty, a.value]), Object.assign({ cards: [['Value today', total(3), '$']] }, S)),
      V('Repairs', 'Problem|Raised@|Priority|Status*', cid => svc(cid, 'stores').tickets.map(t => [t.issue, t.raised, t.priority, t.status]), S),
      V('Orders', 'Order|Vendor|Date@|Amount$|Status*', cid => { const v = id => (X.vendors.find(x => x.id === id) || { name: id }).name; return live(cid) ? D().purchaseOrders.map(p => [p.id, v(p.vendor), p.date, ERP.poTotal(p), p.status]) : like(cid, 'po', X.purchaseOrders, (p, x) => [`PO-${cid}-${String(1 + Math.floor(x.r() * 90)).padStart(3, '0')}`, v(p.vendor), p.date, Math.round(ERP.poTotal(p) * share(cid) / 100) * 100, 'Approved']); }, Object.assign({ cards: [['Value', total(3), '$']] }, S))],
    'store-pos': [V('Store and canteen', 'Item|Type|Price$|In stock#|Sold today#', cid => { const sold = {}; D().sales.filter(s => s.date === TODAY).forEach(s => s.items.forEach(([id, n]) => { sold[id] = (sold[id] || 0) + n; })); return !kids(cid).length ? [] : D().products.map(p => { const f = live(cid) ? 1 : share(cid) * (0.8 + DB.seeded(seedOf(cid + p.id))() * 0.4); return [p.name, p.cat, p.price, Math.round(p.stock * f), Math.round((sold[p.id] || 0) * f)]; }); }, Object.assign({ noun: 'Items by campus', cards: [['Sold today', total(4)], ['Sales today', l => sum(l, r => r[2] * r[4]), '$']] }, S))],
    'front-office': [
      V('Visitors today', 'Visitor|Purpose|Meeting|In|Out', cid => svc(cid, 'visitors').list.map(v => [v.name, v.purpose, v.meet, v.in, v.out || 'On campus']), Object.assign({ cards: [['Still on campus', count(4, 'On campus')]] }, S)),
      V('Late arrivals today', 'Student|Class', cid => P.attendanceDay(cid, TODAY).flatMap(r => r.names('L').map(s => Object.assign([nameOf(s), r.cls], { student: s }))), { go: true, note: 'Read from the class registers submitted today.' })],
    events: [
      V('Room bookings', 'Place|Date@|Time|Purpose|Booked by', cid => svc(cid, 'visitors').bookings.map(b => [b.facility, b.date, b.time, b.purpose, b.by]), Object.assign({ cards: [['Today', count(1, TODAY)]] }, S)),
      V('Events', 'Event|Type|From@|To@', cid => H.calendar().filter(e => e.campuses.includes(cid) && e.to >= TODAY).map(e => [e.title, e.type, e.from, e.to]), { note: 'Group dates, plus the dates Knowledge Park keeps for itself.' })],
    operations: [V('Operations today', 'Students present%|Staff in school#|Staff#|Buses#|Bus riders#|Books overdue#|Hostel residents#|Visitors#|Items to reorder#|Repairs open#', cid => { const s = P.staffSummary(cid), v = M.service(cid); return [[P.daySummary(P.attendanceDay(cid, TODAY)).pct, s.Present + s.Late, s.total, v.transport.length, sum(v.transport, r => r.riders), v.library.loans.filter(l => l.late).length, sum(v.hostel.blocks, b => b.residents), v.visitors.list.length, v.stores.items.filter(i => i.status !== 'In stock').length, v.stores.tickets.length]]; }, Object.assign({ noun: 'Campuses', cards: [['Staff in school', total(1)], ['Bus riders', total(4)], ['Repairs open', total(9)]] }, S))],
    compliance: [
      V('Overview', 'Parents verified%|Consents pending#|Data requests open#|Incidents open#|Records due for deletion#', cid => { const c = consents(cid), ok = c.filter(x => x.ok).length; return c.length ? [[pct(ok, c.length), c.length - ok, requests(cid).filter(r => r[4] !== 'Completed').length, incidents(cid).filter(r => r[5] !== 'Closed').length, sum(retention(cid), r => r[3])]] : []; }, Object.assign({ noun: 'Campuses', cards: [['Consents pending', total(1)], ['Data requests open', total(2)], ['Incidents open', total(3)]] }, S)),
      V('Certificates', 'Certificate|Number|Expires@|Status*', cid => (H.compliance().find(x => x.c.id === cid) || { list: [] }).list.map(x => [x.label, x.ref || '—', x.expiry, x.state]), { cards: [['Not in order', l => l.filter(r => r[3] !== 'Valid').length]] })],
    consents: [V('Consents', 'Student|Class|Parent check*|Checked by|Optional consents given', cid => consents(cid).map(x => [nameOf(x.student), clsOf(x.student), x.ok ? 'Verified' : 'Pending verification', x.method, `${x.given} of ${optional().length}`]), Object.assign({ noun: 'Students', cards: [['Verified', count(2, 'Verified')], ['Pending', count(2, 'Pending verification')]] }, S))],
    'data-requests': [V('Data requests', 'Request|From|About|Received@|Status*', requests, Object.assign({ cards: [['Open', l => l.filter(r => r[4] !== 'Completed').length], ['Overdue', count(4, 'Overdue')]] }, S))],
    incidents: [V('Incidents', 'Incident|Date@|Severity|Personal data|People affected#|Status*', incidents, Object.assign({ cards: [['Open', l => l.filter(r => r[5] !== 'Closed').length], ['With personal data', count(3, 'Yes')]] }, S))],
    retention: [V('Retention', 'Data|Kept for|Reason|Due for deletion#', retention, Object.assign({ noun: 'Kinds of data by campus', cards: [['Records due', total(3)]] }, S))],
    'audit-log': [V('Activity log', 'When|Person|Action|Record', cid => SIS.auditRows().filter(e => e.campus === cid).map(e => [String(e.time).replace('T', ' ').slice(0, 16), e.name || SIS.userName(e.user), e.action, e.record]).sort((a, b) => a[0] < b[0] ? 1 : -1), { noun: 'Entries', note: 'Actions on student and school records at each campus. Sign-ins and other system events are on the Knowledge Park desk.' })],
    disclosure: [V('Board disclosure', 'Document|Section|Status*|Note', disclosure, Object.assign({ noun: 'Items', note: 'The CBSE list applies only to CBSE schools.', cards: [['Published', count(2, 'Published')], ['Missing', count(2, 'Missing')], ['Expiring', count(2, 'Expiring')]] }, S))],
    'erp-settings': [V('Rules in force', 'Rule|Area|Value|Set by|Locked', cid => SIS.SETTINGS.map(s => { const v = SIS.setting(s.key, cid); return [s.label, s.group, String(v.value), v.from, v.locked ? 'Yes' : 'No']; }), { noun: 'Campus rules', note: 'Salary structure, print templates and import are on the Knowledge Park desk.', cards: [['Set by a campus', count(3, 'Campus')], ['Set by a school', count(3, 'School')]] })],
    'support-desk': [V('Requests', 'Request|From|Category|Received@|Due@|Status*', cid => GroupInsight.complaints().filter(c => c.campus === cid).map(c => [c.title, c.from, c.category, c.at, c.due, c.late ? 'Overdue' : c.status]), Object.assign({ note: 'Safeguarding reports are confidential and are not listed here.', cards: [['Open', l => l.filter(r => r[5] !== 'Resolved').length], ['Overdue', count(5, 'Overdue')]] }, S))]
  };
  function order2(g) { return DB.gradeById[g]; }
  // Rows of one tab for the campuses in view. Each row knows its campus.
  const rows = (view, ids) => (ids || H.campuses().map(c => c.id)).flatMap(cid => view.rows(cid).map(r => Object.assign(r, { campus: cid })));
  // The working desk opens when Knowledge Park itself is chosen, or for a link to one of its records
  const DESK_FIRST = ['enquiries']; // tabs that open as the desk whenever Knowledge Park is in view
  // Staff profiles have a details page for every campus, so they never open the desk
  const showsDesk = (param, page) => page !== 'staff-360' && M.mainInView() && (!!param || DESK_FIRST.includes(page) || SIS.view().campus === MAIN);

  /* ------------------------------ Timetable generator ------------------------------ */
  // Classes, teachers and the present timetable of one campus, in the form the generator needs
  function timetableOf(cid) {
    const t = live(cid) ? DB.teachers.map(x => ({ id: x.id, name: x.full, subjects: x.subjects, classes: x.classes })) : teachers(cid).map(x => ({ id: x.id, name: x.name, subjects: x.subjects || [], classes: uniq(P.classes(cid).filter(k => days.some(d => periods.some(p => (P.cell(cid, k, d, p) || {}).teacher === x.id)))) }));
    return { classes: P.classes(cid).filter(k => !/^[LU]KG-/.test(k)), all: P.classes(cid), teachers: t, cell: (k, d, p) => P.cell(cid, k, d, p) };
  }

  /* ------------------------------ Messages to alumni ------------------------------ */
  const ALUMNI_KINDS = { Circular: 2000, Notification: 160 }; // most characters in each
  const alumniMessages = () => { H.waiting(); const h = State.get().headOffice; return h.alumniMessages || (h.alumniMessages = []); }; // waiting() makes sure head office has its data
  // Who a message would reach: f = { campuses, from, to, group: 'all' or 'mentors' }
  function alumniFor(f) {
    const ids = H.campuses().map(c => c.id).filter(c => f.campuses.includes(c)), l = rows(LIST.alumni[0], ids).filter(r => (!f.from || r[1] >= +f.from) && (!f.to || r[1] <= +f.to) && (f.group !== 'mentors' || r[5] === 'Yes'));
    return { campuses: ids, reach: l.filter(r => !r.noEmail), noEmail: l.filter(r => r.noEmail).length };
  }
  function sendAlumni(d) {
    return SIS.tx(() => {
      const need = (ok, m) => { if (!ok) throw new SIS.SisError(m); }, s = State.get().session, title = (d.title || '').trim(), body = (d.body || '').trim(), max = ALUMNI_KINDS[d.kind];
      need(s && s.role === 'group' && SIS.scopeType() === 'org', 'You do not have permission to do this.'); need(max, 'Choose a circular or a notification.'); need(d.campuses.length, 'Choose at least one campus.');
      need(!d.from || !d.to || +d.from <= +d.to, 'The first year must be before the last year.'); need(title, 'Enter a title.'); need(body, 'Write a message.'); need(body.length <= max, `Keep a ${d.kind.toLowerCase()} within ${max} characters.`);
      const t = alumniFor(d); need(t.reach.length, 'No alumni match this choice.');
      const m = { id: UI.uid('AM'), kind: d.kind, title, body, campuses: t.campuses.filter(c => t.reach.some(r => r.campus === c)), from: +d.from || null, to: +d.to || null, group: d.group === 'mentors' ? 'mentors' : 'all', count: t.reach.length, at: TODAY, by: s.userId };
      alumniMessages().unshift(m); SIS.audit('Sent ' + d.kind.toLowerCase() + ' to alumni', title + ' · ' + m.count + ' alumni'); return m;
    });
  }
  window.GroupScreens = { ALUMNI_KINDS, alumniMessages, alumniFor, sendAlumni, LIST, rows, person, record, showsDesk, DESK_FIRST, timetableOf, MAX_PERIODS };
})();
