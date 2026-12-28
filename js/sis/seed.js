/* =========================================================================
   SIS sample data: one trust, three schools, six campuses.
   Campus C11 is the original POC school, built from DB so every existing
   screen and the SIS describe the same students. The other campuses are
   generated with a fixed seed, so they are identical on every load.
   ========================================================================= */
(function () {
  'use strict';
  const MAIN = 'C11', YEAR = '2026-27', TODAY = DB.school.today;
  const num = id => parseInt(id.replace(/\D/g, ''), 10);
  const addDays = (iso, n) => { const d = new Date(iso + 'T00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const yearShift = (y, n) => { const a = +y.slice(0, 4) + n; return a + '-' + String((a + 1) % 100).padStart(2, '0'); };
  const yearStart = y => y.slice(0, 4) + '-04-01';
  const yearEnd = y => (+y.slice(0, 4) + 1) + '-03-31';
  const pad = (n, k) => String(n).padStart(k, '0');

  /* ---- Default role templates. Levels: M manage, A approve, V view, S summary only, G needs a personal grant, - none ---- */
  const AREAS = [
    ['schools', 'Schools'], ['campuses', 'Campuses'], ['policies', 'Policies and settings'], ['academics', 'Years, grades and sections'],
    ['roles', 'Roles and permissions'], ['assign', 'Users and assignments'], ['students', 'Student profile'], ['guardians', 'Parents and family links'],
    ['admissions', 'Admissions'], ['enrolment', 'Enrolment and sections'], ['promotion', 'Promotion'], ['transfers', 'Transfers and withdrawals'],
    ['documents', 'Documents'], ['govid', 'Government IDs (masked)'], ['govidfull', 'Government IDs (full number)'], ['attendance', 'Attendance and leave'],
    ['results', 'Results and history'], ['flags', 'Early warning'], ['remedial', 'Remedial classes'], ['counselling', 'Counselling records'],
    ['iep', 'Individual Education Plans'], ['fees', 'Fee status'], ['consents', 'Consents'], ['certs', 'Report cards and certificates'], ['audit', 'Audit log'],
    ['higher', 'Colleges and schools (passports and applications)']
  ];
  const row = s => { const v = s.split(' '); return Object.fromEntries(AREAS.map((a, i) => [a[0], v[i]])); };
  //                         sch cam pol aca rol asg stu gua adm enr pro tra doc gid gfu att res flg rem cou iep fee con crt aud hs
  const roles = [
    { id: 'group', name: 'Group Admin', portal: 'group', level: 'org', perms: row('M M M M M M V V V V V V V V G V V S S - - V S V V S') },
    { id: 'school', name: 'School Admin', portal: 'school', level: 'school', perms: row('V M M M - M V V V V A A V V G V V V V - - S V V V V') },
    { id: 'campus', name: 'Campus Admin', portal: 'admin', level: 'campus', perms: row('- V V M - M M M M M M M M M G M V V M - - V M M V M') },
    { id: 'principal', name: 'Principal', portal: 'principal', level: 'campus', perms: row('- V V V - - V V A A A A V V G V V V M G G V V A - M') },
    { id: 'teacher', name: 'Teacher', portal: 'teacher', level: 'campus', perms: row('- - - V - - V V - V - - - - - M M M M - G - M V - V') },
    { id: 'counsellor', name: 'Counsellor / Special Educator', portal: 'counsellor', level: 'campus', perms: row('- - - - - - V V - - - - - - - V V V V M M - - - - V') }
  ];

  /* ---- Settings: each has a default and can be set at organization, school or campus level ---- */
  const SETTINGS = [
    { key: 'attMin', group: 'Early warning', label: 'Low attendance below (%)', type: 'number', def: 80 },
    { key: 'scoreMin', group: 'Early warning', label: 'Low average score below (%)', type: 'number', def: 50 },
    { key: 'dropMax', group: 'Early warning', label: 'Falling marks: drop of more than (points)', type: 'number', def: 8 },
    { key: 'asgMin', group: 'Early warning', label: 'Low assignment completion below (%)', type: 'number', def: 60 },
    { key: 'progMin', group: 'Early warning', label: 'Low learning progress below (%)', type: 'number', def: 45 },
    { key: 'parentAlerts', group: 'Early warning', label: 'Send early warning alerts to parents', type: ['No', 'Yes'], def: 'No' },
    { key: 'attCutoff', group: 'Attendance', label: 'Submit registers by', type: ['08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '12:00'], def: '10:00', about: 'Shown on the class register and in reminders' },
    { key: 'attEdit', group: 'Attendance', label: 'Days a register can still be changed', type: 'number', def: 7, min: 0, max: 60, about: 'Older registers are locked. 0 means the same day only' },
    { key: 'attNotify', group: 'Attendance', label: 'Tell parents when a student is marked absent', type: ['Yes', 'No'], def: 'Yes', about: 'Sent when the register is submitted' },
    { key: 'attDay', group: 'Attendance', label: 'Campus attendance is low below (% present today)', type: 'number', def: 92, min: 1, about: 'Marks the campus in red and lists it under Needs Attention' },
    { key: 'attOften', group: 'Attendance', label: 'Often absent: absences in the last 10 school days', type: 'number', def: 3, min: 1, max: 10, about: 'Students at or above this are listed for follow-up' },
    { key: 'attLate', group: 'Attendance', label: 'Late arrivals that count as one absence', type: 'number', def: 0, min: 0, max: 10, about: 'Used for the often absent list. 0 means late arrivals are not counted' },
    { key: 'attExam', group: 'Attendance', label: 'Minimum attendance to sit final exams (%)', type: 'number', def: 75, about: 'Students below this are listed for follow-up' },
    { key: 'leaveMax', group: 'Attendance', label: 'Longest leave a parent can request (days)', type: 'number', def: 30, min: 1, about: 'Longer requests are refused in the parent app' },
    { key: 'leaveProof', group: 'Attendance', label: 'Medical leave needs a certificate when longer than (days)', type: 'number', def: 3, about: 'Marked on the leave request, so the campus can ask for it' },
    { key: 'passMark', group: 'Promotion', label: 'Minimum average to be promoted (%)', type: 'number', def: 40 },
    { key: 'promoSchool', group: 'Promotion', label: 'School Admin must also approve promotions', type: ['Yes', 'No'], def: 'Yes' },
    { key: 'dues', group: 'Transfers', label: 'Unpaid dues on transfer or withdrawal', type: ['Warn', 'Block', 'Carry over'], def: 'Warn' },
    { key: 'moveDays', group: 'Transfers', label: 'Flag a transfer or withdrawal when a step takes longer than (days)', type: 'number', def: 4 },
    { key: 'docsNeeded', group: 'Admissions', label: 'Documents required before approval', type: ['Yes', 'No'], def: 'Yes' },
    { key: 'admDays', group: 'Admissions', label: 'Flag an application when a step takes longer than (days)', type: 'number', def: 7 },
    { key: 'hsMax', group: 'Colleges and schools', label: 'Most applications a child can have open', type: 'number', def: 6 },
    { key: 'hsDays', group: 'Colleges and schools', label: 'Days the school has to send a child’s records', type: 'number', def: 7 }
  ];

  const org = { id: 'ORG', name: 'DynPro Education Trust' };
  const G = DB.grades.map(g => g.id);
  const schools = [
    { id: 'S1', code: 'DIS', name: 'DynPro International School', board: 'CBSE', color: '#4F46E5', grades: G, status: 'Active' },
    { id: 'S2', code: 'DPS', name: 'DynPro Public School', board: 'CISCE (ICSE)', color: '#0D9488', grades: G.slice(0, 12), status: 'Active' },
    { id: 'S3', code: 'DVM', name: 'DynPro Vidya Mandir', board: 'Karnataka State Board', color: '#D97706', grades: G.slice(2, 12), status: 'Active' }
  ];
  const campuses = [
    { id: 'C11', school: 'S1', code: 'KP', name: 'Knowledge Park', city: 'Bengaluru', address: DB.school.address, status: 'Active' },
    { id: 'C12', school: 'S1', code: 'WF', name: 'Whitefield', city: 'Bengaluru', address: 'ITPL Main Road, Whitefield, Bengaluru 560 066', status: 'Active' },
    { id: 'C13', school: 'S1', code: 'EC', name: 'Electronic City', city: 'Bengaluru', address: 'Phase 1, Electronic City, Bengaluru 560 100', status: 'Active' },
    { id: 'C21', school: 'S2', code: 'JP', name: 'Jayanagar', city: 'Bengaluru', address: '9th Block, Jayanagar, Bengaluru 560 069', status: 'Active' },
    { id: 'C22', school: 'S2', code: 'HB', name: 'Hebbal', city: 'Bengaluru', address: 'Bellary Road, Hebbal, Bengaluru 560 024', status: 'Active' },
    { id: 'C31', school: 'S3', code: 'MY', name: 'Mysuru', city: 'Mysuru', address: 'Vijayanagar 2nd Stage, Mysuru 570 017', status: 'Active' }
  ];
  const years = [];
  schools.forEach(s => ['2024-25', '2025-26', '2026-27', '2027-28'].forEach(y => years.push({ id: s.id + '|' + y, school: s.id, year: y, reporting: y, start: yearStart(y), end: yearEnd(y), status: y === YEAR ? 'Current' : y > YEAR ? 'Planning' : 'Completed' })));

  const users = [
    ['U01', 'Dr. Ananth Bhat', 'group', 'ORG'], ['U02', 'Ms. Revathi Shenoy', 'school', 'S1'], ['U03', 'Mr. Thomas Kurian', 'school', 'S2'], ['U04', 'Mrs. Girija Gowda', 'school', 'S3'],
    ['A01', DB.admin.title + ' ' + DB.admin.name, 'campus', 'C11'], ['A02', 'Ms. Shreya Kamath', 'campus', 'C12'], ['A03', 'Mr. Joseph Mathew', 'campus', 'C13'],
    ['A04', 'Mrs. Nandini Rao', 'campus', 'C21'], ['A05', 'Mr. Faisal Ahmed', 'campus', 'C22'], ['A06', 'Mr. Basavaraj Patil', 'campus', 'C31'],
    ['H01', DB.school.principal, 'principal', 'C11'], ['H02', 'Dr. Sudha Murali', 'principal', 'C12'], ['H03', 'Mr. Alok Sen', 'principal', 'C13'],
    ['H04', 'Dr. Rekha Dsouza', 'principal', 'C21'], ['H05', 'Mrs. Uma Prakash', 'principal', 'C22'], ['H06', 'Mr. Chandrashekar N', 'principal', 'C31'],
    ['K01', 'Ms. Shalini Rao', 'counsellor', 'C11'], ['K02', 'Mr. Dev Anand', 'counsellor', 'C12']
  ].map(u => ({ id: u[0], name: u[1], role: u[2], scope: u[3] }));
  DB.teachers.forEach(t => users.push({ id: t.id, name: t.full, role: 'teacher', scope: MAIN, email: t.email, phone: t.phone }));
  const assign = users.map(u => ({ id: 'RA-' + u.id, user: u.id, role: u.role, scopeType: u.scope === 'ORG' ? 'org' : u.scope[0] === 'S' ? 'school' : 'campus', scopeId: u.scope, start: '2026-04-01', end: null }));
  users.forEach(u => { delete u.scope; u.status = 'Active'; u.email = u.id === 'A01' ? DB.admin.email : u.email || u.name.toLowerCase().replace(/^(dr|ms|mr|mrs)\.\s*/, '').replace(/[^a-z]+/g, '.') + '@dynpro.example'; u.phone = u.phone || DB.admin.phone; });

  /* ---- Students ---- */
  const students = [], enrol = [], guardians = [], links = [], sections = [], transfers = [], withdrawals = [];
  const names = { F: [...new Set(DB.students.filter(s => s.gender === 'F').map(s => s.name.split(' ')[0]))], M: [...new Set(DB.students.filter(s => s.gender === 'M').map(s => s.name.split(' ')[0]))], L: [...new Set(DB.students.map(s => s.name.split(' ')[1]))] };
  const LANGS = ['English', 'Hindi', 'Kannada', 'Tamil', 'Telugu'];
  const mkStudent = (id, o) => ({ id, no: 'STU-' + pad(num(id), 6), name: o.name, gender: o.gender, dob: o.dob, house: o.house, blood: ['O+', 'A+', 'B+', 'AB+', 'O-'][num(id) % 5], address: 'Sample address, Bengaluru', services: num(id) % 3 === 0 ? ['Transport'] : [] });
  const mkEnrol = (st, campus, year, grade, section, roll, o) => {
    const e = Object.assign({ id: st.id + '-' + year + '-' + campus, student: st.id, school: campus.slice(0, 1) === 'C' ? 'S' + campus[1] : '', campus, year, grade, section, roll, start: yearStart(year), end: null, outcome: null }, o || {});
    enrol.push(e); return e;
  };
  // Synthetic year results that stay stable for a student
  const past = (id, y, ability) => { const r = DB.seeded(num(id) * 131 + +y.slice(0, 4)); return { score: Math.round(Math.max(32, Math.min(98, (ability + (r() - 0.5) * 0.12) * 100)) * 10) / 10, att: Math.min(99, Math.round(78 + ability * 20 + r() * 3)) }; };
  const link = (g, s, relation, primary) => links.push({ id: g + '|' + s, guardian: g, student: s, relation, primary: !!primary, rights: { view: true, consent: true, messages: true, fees: true, pickup: true }, start: '2026-04-01', end: null });
  const history = (st, campus, grade, section, ability, startYears) => {
    const gi = DB.gradeById[grade].order, sc = schools.find(s => s.id === 'S' + campus[1]);
    for (let k = 1; k <= startYears; k++) {
      const g = DB.grades[gi - k]; if (!g || !sc.grades.includes(g.id)) break;
      const y = yearShift(YEAR, -k); mkEnrol(st, campus, y, g.id, section, 1 + num(st.id) % 28, Object.assign({ end: yearEnd(y), outcome: 'Promoted' }, past(st.id, y, ability)));
    }
  };

  // C11: the existing POC school
  DB.sections.forEach(s => sections.push({ id: MAIN + '|' + s.id, campus: MAIN, grade: s.grade, name: s.section, capacity: 36, room: s.room, teacher: DB.teacherById[s.classTeacher].full }));
  DB.students.forEach(s => {
    const st = mkStudent(s.id, s); students.push(st);
    mkEnrol(st, MAIN, YEAR, s.grade, s.section, s.roll, num(s.id) % 9 === 0 && s.id !== 'STU0801' && s.id !== 'STU0402' ? { start: '2026-06-0' + (1 + num(s.id) % 8), isNew: true } : {});
    if (!enrol[enrol.length - 1].isNew) history(st, MAIN, s.grade, s.section, s.ability, 2);
  });
  DB.parents.forEach((p, i) => {
    guardians.push({ id: p.id, name: p.name, phone: p.phone, email: p.email, occupation: p.occupation, language: LANGS[i % 7 % 5], portal: i % 7 === 6 ? 'Invited' : 'Active', verified: true });
    p.children.forEach(c => link(p.id, c, p.relation, DB.studentById[c].parentId === p.id));
  });

  // Other campuses
  const plan = { C12: [G, 26], C13: [G.slice(0, 10), 24], C21: [G.slice(0, 12), 25], C22: [G.slice(2, 10), 22], C31: [G.slice(2, 12), 24] };
  let seq = 2001, gseq = 3001;
  Object.keys(plan).forEach((cid, ci) => {
    const r = DB.seeded(9000 + ci * 77), pick = a => a[Math.floor(r() * a.length)];
    const bias = [0.02, -0.04, 0.03, -0.01, -0.06][ci];
    plan[cid][0].forEach(g => {
      sections.push({ id: cid + '|' + g + '-A', campus: cid, grade: g, name: 'A', capacity: 32, room: 'R-' + (100 + DB.gradeById[g].order), teacher: pick(['Ms.', 'Mr.', 'Mrs.']) + ' ' + pick(names.L) });
      const count = plan[cid][1] + Math.round((r() - 0.5) * 6);
      for (let i = 0; i < count; i++) {
        const gender = r() < 0.49 ? 'F' : 'M', last = pick(names.L), ability = Math.max(0.36, Math.min(0.96, 0.45 + r() * 0.5 + bias));
        const st = mkStudent('STU' + seq++, { name: pick(names[gender]) + ' ' + last, gender, dob: (2026 - (DB.gradeById[g].num + 6)) + '-' + pad(1 + Math.floor(r() * 12), 2) + '-' + pad(1 + Math.floor(r() * 28), 2), house: pick(['Ganga', 'Yamuna', 'Kaveri', 'Narmada']) });
        students.push(st);
        const isNew = r() < 0.13;
        mkEnrol(st, cid, YEAR, g, 'A', i + 1, Object.assign({ ability }, isNew ? { start: '2026-06-0' + (1 + i % 8), isNew: true } : {}));
        if (!isNew) history(st, cid, g, 'A', ability, 2);
        const male = r() < 0.6, gid = 'P' + gseq++;
        const gd = { id: gid, name: pick(names[male ? 'M' : 'F']) + ' ' + last, phone: '+91 8' + String(100000000 + Math.floor(r() * 899999999)), occupation: pick(['Engineer', 'Doctor', 'Business Owner', 'Teacher', 'Banker']), language: pick(LANGS), portal: r() < 0.85 ? 'Active' : 'Invited', verified: true };
        gd.email = gd.name.toLowerCase().replace(/[^a-z]+/g, '.') + '.' + num(gid) + '@mail.example';
        guardians.push(gd); link(gid, st.id, male ? 'Father' : 'Mother', true);
      }
    });
  });

  // Families with children in more than one school
  const current = id => enrol.find(e => e.student === id && !e.end);
  const firstIn = (cid, g, n) => enrol.filter(e => e.campus === cid && e.grade === g && !e.end)[n || 0].student;
  const relink = (sid, last, name, gs) => { const st = students.find(s => s.id === sid); st.name = name + ' ' + last; for (let i = links.length - 1; i >= 0; i--) if (links[i].student === sid) links.splice(i, 1); gs.forEach((g, i) => link(g[0], sid, g[1], i === 0)); return st; };
  const vihaan = firstIn('C22', 'II'); Object.assign(relink(vihaan, 'Sharma', 'Vihaan', [['P0001', 'Father'], ['P0002', 'Mother']]), { gender: 'M', dob: '2019-05-11' });
  [['C12', 'V', 'C21', 'II'], ['C13', 'VI', 'C31', 'III'], ['C21', 'VIII', 'C12', 'I']].forEach(f => { const a = firstIn(f[0], f[1], 2), b = firstIn(f[2], f[3], 3); const l = links.find(x => x.student === a); const st = students.find(s => s.id === a); relink(b, st.name.split(' ')[1], students.find(s => s.id === b).name.split(' ')[0], [[l.guardian, l.relation]]); });

  // Completed moves, so transfer history and mid-year enrolments are visible
  const step = (key, user, at) => ({ key, decision: 'Approved', user, at, note: '' });
  [['C12', 'VI', 5, 'C11', '2026-10-05'], ['C12', 'IX', 3, 'C11', '2026-08-17'], ['C13', 'IV', 6, 'C12', '2026-11-02'], ['C13', 'VII', 2, 'C11', '2026-09-14'], ['C21', 'VI', 4, 'C22', '2026-07-20'], ['C22', 'V', 6, 'C21', '2026-10-19'], ['C21', 'IX', 8, 'C11', '2026-07-06'], ['C31', 'VIII', 7, 'C13', '2026-08-03'], ['C22', 'III', 5, 'C12', '2026-11-23'], ['C31', 'V', 1, 'C21', '2026-09-28']].forEach((m, i) => {
    const sid = firstIn(m[0], m[1], m[2]), e = current(sid), src = m[3], at = m[4];
    e.start = at; e.id += '-T'; delete e.isNew; const st = students.find(s => s.id === sid);
    enrol.filter(x => x.student === sid && x !== e).forEach(x => { x.campus = src; x.school = 'S' + src[1]; });
    const sg = schools.find(s => s.id === 'S' + src[1]).grades;
    for (let k = enrol.length - 1; k >= 0; k--) if (enrol[k].student === sid && enrol[k] !== e && !sg.includes(enrol[k].grade)) enrol.splice(k, 1);
    const old = mkEnrol(st, src, YEAR, m[1], 'A', 40, Object.assign({ start: yearStart(YEAR), end: addDays(at, -1), outcome: 'Transferred out' }, past(sid, YEAR, e.ability)));
    transfers.push({ id: 'TR-' + pad(i + 1, 4), student: sid, from: src, to: m[0], grade: m[1], reason: ['Family relocation', 'Closer to home', 'Sibling at the campus'][i % 3], effective: at, status: 'Completed', by: 'A0' + (i % 3 + 1), at: addDays(at, -20), fromEnrol: old.id, toEnrol: e.id, steps: ['source', 'destination'].concat(src[1] !== m[0][1] ? ['schoolFrom', 'schoolTo'] : [], ['clearance']).map((k, n) => step(k, 'System', addDays(at, -15 + n * 3))), snapshot: { name: st.name } });
  });
  // Open moves at different steps
  const open = (sid, to, status, steps, reason, effective) => { const e = current(sid), st = students.find(s => s.id === sid); transfers.push({ id: 'TR-' + pad(transfers.length + 1, 4), student: sid, from: e.campus, to, grade: e.grade, reason, effective, status, by: 'A01', at: '2026-12-09', fromEnrol: e.id, toEnrol: null, steps: steps.map(k => step(k, 'System', '2026-12-11')), snapshot: { name: st.name } }); };
  open(firstIn('C11', 'VI', 6), 'C12', 'Requested', [], 'Family is moving to Whitefield', '2026-12-14');
  open(firstIn('C12', 'VII', 9), 'C11', 'Approved by source', ['source'], 'Closer to parent’s office', '2026-12-14');
  open(firstIn('C21', 'IV', 9), 'C11', 'Accepted by destination', ['source', 'destination'], 'Sibling studies at Knowledge Park', '2027-01-04');

  // Former students
  const former = (campus, grade, year, outcome, n, base) => { for (let i = 0; i < n; i++) { const like = students[base + i * 7]; const st = mkStudent('STU' + seq++, { name: names[like.gender][(i * 5 + base) % names[like.gender].length] + ' ' + names.L[(i * 3 + base) % names.L.length], gender: like.gender, dob: (+year.slice(0, 4) - (DB.gradeById[grade].num + 6)) + '-07-15', house: like.house }); students.push(st); const ab = 0.5 + (i % 5) * 0.08; const wd = outcome === 'Withdrawn'; mkEnrol(st, campus, year, grade, 'A', 45, Object.assign({ end: wd ? '2026-0' + (7 + i % 3) + '-15' : yearEnd(year), outcome }, past(st.id, year, ab))); const gid = 'P' + gseq++; guardians.push({ id: gid, name: 'Parent of ' + st.name, phone: '+91 8' + (200000000 + gseq), email: 'parent.' + num(gid) + '@mail.example', occupation: '', language: 'English', portal: 'Active', verified: true }); link(gid, st.id, 'Mother', true); if (wd) withdrawals.push({ id: 'WD-' + pad(withdrawals.length + 1, 4), student: st.id, campus, enrol: enrol[enrol.length - 1].id, reason: ['Relocation outside the city', 'Joined another school'][i % 2], lastDay: '2026-0' + (7 + i % 3) + '-15', status: 'Completed', by: 'System', at: '2026-07-01', steps: [] }); } };
  former('C11', 'XII', '2025-26', 'Completed', 14, 20); former('C12', 'XII', '2025-26', 'Completed', 9, 60); former('C21', 'X', '2025-26', 'Completed', 11, 90);
  former('C11', 'VII', YEAR, 'Withdrawn', 3, 11); former('C12', 'IV', YEAR, 'Withdrawn', 4, 33); former('C13', 'III', YEAR, 'Withdrawn', 6, 47); former('C21', 'V', YEAR, 'Withdrawn', 2, 58); former('C31', 'VI', YEAR, 'Withdrawn', 5, 71);
  // Withdrawals waiting for the Principal
  [['C21', 'VII', 3, 'Family is moving abroad', 'A04', '2026-12-08'], ['C11', 'V', 7, 'Joining a residential school', 'A01', '2026-12-12']].forEach(([campus, grade, n, reason, by, at]) => { const sid = firstIn(campus, grade, n); withdrawals.push({ id: 'WD-' + pad(withdrawals.length + 1, 4), student: sid, campus, enrol: enrol.find(e => e.student === sid && !e.end).id, reason, lastDay: '2026-12-31', status: 'Requested', by, at, steps: [] }); });

  /* ---- Applications ---- */
  const apps = []; const stages = ['Submitted', 'Documents verified', 'Approved'];
  campuses.forEach((c, ci) => stages.forEach((stage, i) => { const gender = (ci + i) % 2 ? 'F' : 'M', grade = plan[c.id] ? plan[c.id][0][2 + i] : ['I', 'IV', 'VI'][i], last = names.L[(ci * 5 + i * 3) % names.L.length]; apps.push({ id: 'APP-' + pad(ci * 3 + i + 1, 4), campus: c.id, name: names[gender][(ci * 4 + i * 7) % names[gender].length] + ' ' + last, gender, dob: (2026 - DB.gradeById[grade].num - 6) + '-0' + (3 + i) + '-12', grade, house: 'Kaveri', prev: 'Sample Public School', gname: names.M[(ci + i * 3) % names.M.length] + ' ' + last, relation: 'Father', phone: '+91 70000 1' + pad(ci * 3 + i, 4), email: 'applicant' + (ci * 3 + i + 1) + '@mail.example', stage, source: 'Campus office', at: '2026-12-0' + (3 + i), log: [] }); }));
  const docSet = (v, r) => Object.fromEntries(v.map(k => [k, { status: 'Verified', file: '', reason: '', at: '2026-12-08' }]).concat((r || []).map(k => [k, { status: 'Received', file: '', reason: '', at: '2026-12-10' }]))), ALLDOCS = ['birth', 'photo', 'address', 'report', 'tc'];
  apps.forEach((a, i) => { a.docs = a.stage === 'Submitted' ? docSet(['birth'], i % 2 ? ['photo', 'address'] : ['photo']) : docSet(ALLDOCS); a.since = { Submitted: a.at, 'Documents verified': i % 4 === 1 ? '2026-12-05' : '2026-12-10', Approved: '2026-12-12' }[a.stage]; });
  [['C22', 'LKG', 'Waitlisted', '2026-12-02', '2026-12-07'], ['C22', 'LKG', 'Waitlisted', '2026-12-04', '2026-12-09'], ['C13', 'IX', 'Documents verified', '2026-12-05', '2026-12-09'], ['C11', 'IX', 'Documents verified', '2026-12-07', '2026-12-11'], ['C11', 'II', 'Documents verified', '2026-12-08', '2026-12-11'], ['C11', 'V', 'Submitted', '2026-12-11', '2026-12-11'], ['C31', 'VII', 'Submitted', '2026-12-10', '2026-12-10'], ['C12', 'VIII', 'Rejected', '2026-11-24', '2026-12-01', 'Previous report card did not match the school’s records'], ['C21', 'IV', 'Withdrawn', '2026-11-26', '2026-12-03', 'Family is moving to another city']].forEach(([campus, grade, stage, at, since, why], i) => { const gender = i % 2 ? 'M' : 'F', last = names.L[(i * 4 + 7) % names.L.length]; apps.push({ id: 'APP-' + pad(19 + i, 4), campus, name: names[gender][(i * 5 + 9) % names[gender].length] + ' ' + last, gender, dob: (2026 - DB.gradeById[grade].num - 6) + '-08-' + (10 + i), grade, house: 'Ganga', prev: grade === 'LKG' ? '' : 'Sample Public School', gname: names.F[(i * 3 + 4) % names.F.length] + ' ' + last, relation: 'Mother', phone: '+91 70000 2' + pad(i, 4), email: 'applicant' + (19 + i) + '@mail.example', stage, source: i % 3 ? 'Campus office' : 'Website enquiry', at, since, docs: stage === 'Submitted' ? docSet(i % 2 ? ['birth', 'photo'] : [], ['address']) : docSet(grade === 'LKG' ? ALLDOCS.slice(0, 3) : ALLDOCS), log: why ? [{ at: since + 'T11:00', by: 'System', text: stage + ': ' + why }] : [] }); });
  // A family already known at another school applies here
  const known = students.find(s => s.id === firstIn('C21', 'V', 3)); apps.push({ id: 'APP-0028', campus: 'C12', name: known.name, gender: known.gender, dob: known.dob, grade: 'V', house: 'Ganga', prev: 'DynPro Public School', gname: 'Parent of ' + known.name, relation: 'Father', phone: '+91 70000 30001', email: 'applicant28@mail.example', stage: 'Match review', match: known.id, source: 'Campus office', at: '2026-12-09', since: '2026-12-09', docs: {}, log: [] });

  /* ---- Student support, consent, remedial ---- */
  const s8 = DB.students.filter(s => s.classId === 'VIII-A').sort((a, b) => a.ability - b.ability);
  const counsel = [
    { id: 'CN-1', student: s8[0].id, campus: MAIN, date: '2026-11-18', type: 'Academic stress', note: 'Sample record. Feels anxious before unit tests. Agreed a weekly check-in and a revision plan.', follow: '2026-12-16', by: 'K01' },
    { id: 'CN-2', student: s8[0].id, campus: MAIN, date: '2026-12-02', type: 'Follow-up', note: 'Sample record. Sleeping better and using the revision plan. Continue check-ins.', follow: '2026-12-16', by: 'K01' },
    { id: 'CN-3', student: s8[3].id, campus: MAIN, date: '2026-12-07', type: 'Peer relationships', note: 'Sample record. Settling in with a new friend group.', follow: '2027-01-08', by: 'K01' }
  ];
  const referrals = [
    { id: 'RF-1', student: s8[0].id, campus: MAIN, by: 'T02', at: '2026-11-16', source: 'Teacher', reason: 'Sample record. Very anxious before tests and has stopped answering in class.', urgent: false, status: 'Accepted', reply: 'Thank you. I have met the student.', case: 'CS-1', handledBy: 'K01', handledAt: '2026-11-17' },
    { id: 'RF-2', student: s8[6].id, campus: MAIN, by: 'H01', at: '2026-12-11', source: 'Principal', reason: 'Sample record. Has been sitting alone at lunch since a close friend left the school.', urgent: false, status: 'New', reply: '', handledBy: null, handledAt: null }
  ];
  const cases = [{ id: 'CS-1', student: s8[0].id, campus: MAIN, level: 'Medium', status: 'Open', opened: '2026-11-17', by: 'K01', reason: 'Sample record. Very anxious before tests and has stopped answering in class.', tasks: [{ id: 'TK-1', text: 'Share the revision plan with the student', due: '2026-12-15', done: null }], meets: [{ id: 'MT-1', date: '2026-12-16', time: '11:00', place: 'Counsellor’s room', tell: ['student'], by: 'K01', status: 'Booked' }], safety: {}, alert: null, outcome: '', closeNote: '', closed: null, log: [{ at: '2026-11-17T10:00', by: 'K01', text: 'Referral accepted: Teacher' }] }];
  const iep = [{ id: 'IEP-1', student: s8[1].id, campus: MAIN, need: 'Specific learning difficulty (reading)', support: 'Extra time in tests, large-print worksheets', start: '2026-07-01', review: '2027-01-15', by: 'K01', status: 'Active', goals: [{ text: 'Read a grade-level passage at 90 words per minute', target: 100, now: 65 }, { text: 'Use a planner for all homework', target: 100, now: 80 }], log: [{ date: '2026-10-12', text: 'Reading support moved to twice a week', by: 'K01' }] }];
  const consentReq = [
    { id: 'CR-1', campus: MAIN, type: 'Study tour', title: 'Visit to the Visvesvaraya Museum', detail: 'Science study tour with four teachers. Travel by school bus. Lunch is provided.', date: '2026-12-22', deadline: '2026-12-18', sections: ['VIII-A', 'VIII-B'], by: 'T01', at: '2026-12-10', responses: Object.fromEntries(DB.students.filter(s => s.grade === 'VIII' && s.id !== 'STU0801').filter((s, i) => i % 5 < 3).map((s, i) => [s.id, [{ v: i % 9 === 4 ? 'Declined' : 'Approved', by: s.parentId, at: '2026-12-11T18:00', via: 'App' }]])) },
    { id: 'CR-2', campus: 'C22', type: 'Event', title: 'Annual Day photographs', detail: 'Permission to use class photographs from Annual Day in the school magazine.', date: '2026-12-19', deadline: '2026-12-17', sections: ['II-A', 'III-A'], by: 'A05', at: '2026-12-10', responses: {} }
  ];
  const remedial = [{ id: 'RM-1', campus: MAIN, grade: 'VIII', subject: 'math', topic: 'Rational numbers', teacher: 'Ms. Priya Rao', schedule: 'Thursday, 2:30 PM', start: '2026-11-19', status: 'Active', members: s8.slice(0, 5).map((s, i) => ({ student: s.id, before: 41 + i * 3, after: null })), sessions: [{ date: '2026-11-19', present: s8.slice(0, 5).map(s => s.id) }, { date: '2026-11-26', present: s8.slice(0, 4).map(s => s.id) }, { date: '2026-12-03', present: s8.slice(1, 5).map(s => s.id) }, { date: '2026-12-10', present: s8.slice(0, 5).map(s => s.id) }] }];
  const leave = [
    { id: 'LV-1', student: s8[2].id, campus: MAIN, from: '2026-12-16', to: '2026-12-17', reason: 'Medical', note: '', status: 'Pending', by: 'Parent', at: '2026-12-13' },
    { id: 'LV-2', student: firstIn('C12', 'V', 4), campus: 'C12', from: '2026-12-15', to: '2026-12-15', reason: 'Family function', note: '', status: 'Pending', by: 'Parent', at: '2026-12-13' }
  ];

  /* ---- Who did what: names on past steps, and the activity log built from the same records ---- */
  const activity = [], at = (date, n) => date + 'T' + pad(9 + n % 8, 2) + ':' + pad(n * 7 % 60, 2), order = campuses.map(c => c.id);
  const office = c => 'A0' + (order.indexOf(c) + 1), head = c => 'H0' + (order.indexOf(c) + 1), schoolAdmin = c => 'U0' + (+c[1] + 1);
  const log = (time, user, action, record, o) => { const u = users.find(x => x.id === user); activity.push(Object.assign({ time, user, name: u.name, role: u.role, action, record, student: null, campus: null, denied: false, cat: 'Change' }, o)); };
  const nameOf = id => students.find(s => s.id === id).name, STEP = { source: ['Source campus approval', t => head(t.from), t => t.from], destination: ['Destination campus review', t => office(t.to), t => t.to], schoolFrom: ['Source school approval', t => schoolAdmin(t.from), t => t.from], schoolTo: ['Destination school approval', t => schoolAdmin(t.to), t => t.to], clearance: ['Clearance and dues', t => office(t.from), t => t.from] };
  transfers.forEach((t, i) => {
    const name = nameOf(t.student), to = campuses.find(c => c.id === t.to).name, from = campuses.find(c => c.id === t.from).name; t.by = office(t.from); log(at(t.at, i), t.by, 'Requested transfer', name + ' → ' + to, { campus: t.from, student: t.student, reason: t.reason });
    t.steps.forEach((s, k) => { s.user = STEP[s.key][1](t); log(at(s.at, i + k + 1), s.user, 'Approved transfer step', name + ' · ' + STEP[s.key][0], { campus: STEP[s.key][2](t), student: t.student }); });
    if (t.status === 'Completed') log(at(t.effective, i), office(t.from), 'Completed transfer', name + ': ' + from + ' → ' + to, { campus: t.from, student: t.student });
  });
  withdrawals.forEach((w, i) => { const o = { campus: w.campus, student: w.student, reason: w.reason }; w.by = office(w.campus); log(at(w.at, i), w.by, 'Requested withdrawal', nameOf(w.student), o); if (w.status === 'Completed') { w.steps = [{ key: 'approval', decision: 'Approved', user: head(w.campus), at: w.lastDay, note: '' }]; log(at(w.lastDay, i + 3), head(w.campus), 'Completed withdrawal', nameOf(w.student), o); } });
  apps.forEach((a, i) => {
    const o = { campus: a.campus }, why = a.log.length ? a.log[0].text.replace(/^[^:]*: /, '') : '', add = (date, n, user, text, action, x) => { a.log.push({ at: at(date, i + n), by: user, text }); log(at(date, i + n), user, action, a.name + (action === 'Created application' ? ' · ' + a.grade : ''), Object.assign({}, o, x)); }; a.log = [];
    add(a.at, 0, office(a.campus), 'Application created', 'Created application'); const checked = { 'Documents verified': 0, Waitlisted: -1, Approved: -2, Rejected: -2 }[a.stage]; if (checked != null) add(addDays(a.since, checked), 1, office(a.campus), 'Documents verified', 'Verified application documents');
    if (a.stage === 'Waitlisted') add(a.since, 2, head(a.campus), 'Added to the waiting list', 'Put application on waiting list'); if (a.stage === 'Approved') add(a.since, 2, head(a.campus), 'Approved', 'Approved application'); if (a.stage === 'Rejected') add(a.since, 2, head(a.campus), 'Rejected: ' + why, 'Rejected application', { reason: why }); if (a.stage === 'Withdrawn') add(a.since, 2, office(a.campus), 'Withdrawn by the family: ' + why, 'Withdrew application', { reason: why });
  });
  log('2026-04-01T09:30', 'U01', 'Changed setting', 'Low attendance below (%)', { old: 75, now: 80 }); log('2026-04-01T09:42', 'U01', 'Changed setting', 'Documents required before approval', { old: 'No', now: 'Yes (locked)' }); log('2026-04-03T11:15', 'U03', 'Changed setting', 'Low attendance below (%)', { old: 80, now: 82, campus: 'C21' });
  [['2026-11-30T16:20', 'U01', 'enrolment · 6 rows'], ['2026-12-07T10:05', 'U02', 'students · 1,409 rows', 'C11'], ['2026-12-11T15:40', 'H04', 'attendance · 12 rows', 'C21']].forEach(([t, u, r, c]) => log(t, u, 'Exported data', r, { cat: 'Export', campus: c || null }));
  [['2026-12-03T12:10', 'A02', 'C12', 'III'], ['2026-12-09T14:25', 'A04', 'C21', 'VI']].forEach(([t, u, c, g]) => { const sid = firstIn(c, g, 2); log(t, u, 'Denied: full government ID', nameOf(sid), { campus: c, student: sid, denied: true, cat: 'Sensitive' }); });
  activity.sort((a, b) => a.time < b.time ? 1 : -1).forEach((e, i, l) => { e.id = 'EV-S' + pad(l.length - i, 5); });

  /* ---- Higher Studies: fill once, verify once, send to many ----
     Partner institutions are fictional. Passports and applications are seeded at different stages
     so every screen has something to show. The school record inside each verified passport is
     computed by the core when the data loads, so it always matches the SIS. */
  const CLOSES = '2027-02-28';
  // One "course" per class a school admits to. Lower classes have no minimum average.
  function schoolClasses(list, min) { return list.map((g, i) => ({ id: 'G-' + g, grade: g, name: ['LKG', 'UKG'].includes(g) ? g : 'Class ' + g, seats: 4 + (i * 3) % 7, min: ['UKG', 'I', 'II', 'III', 'IV', 'V'].includes(g) ? 0 : min })); }
  const colleges = [
    { id: 'CL1', refund: { fullDays: 7 }, seatFee: 10000, seatNote: 'Adjusted against the first-year fee. Refunded in full if you cancel within 7 days.', name: 'Lakeview PU College', short: 'Lakeview PU', city: 'Bengaluru', level: 'XI', kind: 'Pre-university college', color: '#0284C7', fee: 300, deadline: '2027-01-31',
      officer: { id: 'CO1', name: 'Mrs. Anitha Rao', email: 'admissions@lakeview-pu.example', phone: '+91 80 4100 2200' },
      courses: [{ id: 'PCMB', name: 'Science · PCMB', seats: 40, min: 75 }, { id: 'PCMC', name: 'Science · PCMC', seats: 40, min: 70 }, { id: 'CEBA', name: 'Commerce · CEBA', seats: 60, min: 55 }, { id: 'HEPS', name: 'Arts · HEPS', seats: 40, min: 45 }],
      questions: ['Why do you want to study this combination, and what would you like to do after Class XII?'], about: 'Two-year pre-university course under the Karnataka PU board.' },
    { id: 'CL2', refund: { none: true }, seatFee: 8000, seatNote: 'Adjusted against the first-year fee. Not refundable.', name: 'Greenfield Pre-University College', short: 'Greenfield PU', city: 'Mysuru', level: 'XI', kind: 'Pre-university college', color: '#65A30D', fee: 250, deadline: '2027-01-15',
      officer: { id: 'CO2', name: 'Mr. Prakash Hegde', email: 'office@greenfield-pu.example', phone: '+91 821 410 3300' },
      courses: [{ id: 'PCMB', name: 'Science · PCMB', seats: 30, min: 80 }, { id: 'PCMC', name: 'Science · PCMC', seats: 30, min: 72 }, { id: 'EBAC', name: 'Commerce · EBAC', seats: 40, min: 50 }],
      questions: ['Tell us about a project, activity or responsibility you are proud of.'], about: 'Residential and day pre-university college.' },
    { id: 'CL4', refund: { deduct: 5000, until: '2027-06-15' }, seatFee: 50000, seatNote: 'Adjusted against the first-semester tuition. Refunded, less ₹5,000, if you cancel before 15 June.', name: 'Northbridge Institute of Technology', short: 'Northbridge IT', city: 'Bengaluru', level: 'UG', kind: 'Engineering college', color: '#4F46E5', fee: 800, deadline: CLOSES,
      officer: { id: 'CO4', name: 'Mr. Kiran Desai', email: 'ug.admissions@northbridge-it.example', phone: '+91 80 4300 4400' },
      courses: [{ id: 'CSE', name: 'B.E. Computer Science', seats: 60, min: 75 }, { id: 'ECE', name: 'B.E. Electronics and Communication', seats: 60, min: 65 }, { id: 'ME', name: 'B.E. Mechanical', seats: 60, min: 60 }],
      questions: ['Describe a problem you solved using mathematics, science or technology.'], about: 'Four-year engineering degrees. Entrance ranks are self-declared and checked at admission.' },
    { id: 'CL5', refund: { fullDays: 7 }, seatFee: 20000, seatNote: 'Adjusted against the first-year fee. Refunded in full if you cancel within 7 days.', name: 'Silver Oak College of Commerce and Arts', short: 'Silver Oak', city: 'Bengaluru', level: 'UG', kind: 'Degree college', color: '#D97706', fee: 500, deadline: '2027-03-15',
      officer: { id: 'CO5', name: 'Dr. Farah Khan', email: 'admissions@silveroak.example', phone: '+91 80 4500 5500' },
      courses: [{ id: 'BCOM', name: 'B.Com', seats: 120, min: 55 }, { id: 'BBA', name: 'BBA', seats: 60, min: 60 }, { id: 'BAJ', name: 'BA Journalism', seats: 40, min: 50 }],
      questions: ['What would you like to do after graduation, and how will this course help?'], about: 'Three-year degrees with an internship in the final year.' },
    { id: 'CL6', refund: { fullDays: 15 }, seatFee: 35000, seatNote: 'Adjusted against the first-year fee. Not refundable after 15 days.', name: 'Horizon Institute of Health Sciences', short: 'Horizon Health', city: 'Mangaluru', level: 'UG', kind: 'Health sciences college', color: '#DB2777', fee: 600, deadline: '2027-02-15',
      officer: { id: 'CO6', name: 'Dr. Joseph Lobo', email: 'admissions@horizon-health.example', phone: '+91 824 460 6600' },
      courses: [{ id: 'BSCN', name: 'B.Sc. Nursing', seats: 50, min: 60 }, { id: 'BPH', name: 'B.Pharm', seats: 60, min: 65 }, { id: 'BPT', name: 'Bachelor of Physiotherapy', seats: 30, min: 60 }],
      questions: ['Why do you want to work in healthcare?', 'Describe a time you looked after or helped someone.'], about: 'Nursing, pharmacy and physiotherapy programmes with a teaching hospital.' },
    { id: 'CL7', refund: { fullDays: 7 }, seatFee: 15000, seatNote: 'Adjusted against the first-year fee. Refunded in full if you cancel within 7 days.', name: 'Riverside College of Science', short: 'Riverside Science', city: 'Mysuru', level: 'UG', kind: 'Degree college', color: '#0D9488', fee: 400, deadline: '2026-12-10',
      officer: { id: 'CO7', name: 'Ms. Leela Nair', email: 'office@riverside-science.example', phone: '+91 821 470 7700' },
      courses: [{ id: 'PCM', name: 'B.Sc. Physics, Chemistry, Mathematics', seats: 60, min: 55 }, { id: 'CBZ', name: 'B.Sc. Chemistry, Botany, Zoology', seats: 60, min: 55 }, { id: 'BSCS', name: 'B.Sc. Computer Science', seats: 60, min: 60 }],
      questions: [], about: 'Applications for this year closed on 10 December.' },
    // Partner schools: a child in any other class applies for the next class
    { id: 'CL8', refund: { fullDays: 7 }, seatFee: 15000, seatNote: 'Adjusted against the first-term fee. Refunded in full if you cancel within 7 days.', name: 'Maple Grove Public School', short: 'Maple Grove', city: 'Mysuru', level: 'SCHOOL', kind: 'CBSE school', color: '#16A34A', fee: 500, deadline: '2027-02-28',
      officer: { id: 'CO8', name: 'Mrs. Shalini Menon', email: 'admissions@maplegrove.example', phone: '+91 821 480 8800' },
      courses: schoolClasses(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'], 55), questions: ['Tell us about your child: what they enjoy, and how they learn best.'], about: 'Day school from Class I to Class X with a large sports campus.' },
    { id: 'CL9', refund: { none: true }, seatFee: 25000, seatNote: 'Adjusted against the first-term fee. Not refundable.', name: 'Cedar Ridge International School', short: 'Cedar Ridge', city: 'Bengaluru', level: 'SCHOOL', kind: 'ICSE school', color: '#9333EA', fee: 1000, deadline: '2027-01-31',
      officer: { id: 'CO9', name: 'Mr. Arjun Pillai', email: 'admissions@cedarridge.example', phone: '+91 80 4900 9900' },
      courses: schoolClasses(['UKG', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'], 60), questions: ['Why are you choosing our school for your child?', 'Does your child need any support we should plan for? Write “None” if not.'], about: 'Day school from UKG to Class X with small classes.' },
    // Not on the app: it receives each application as a secure link and a PDF with a QR code
    { id: 'CL10', onPlatform: false, email: 'admissions@banyantree.example', refund: { fullDays: 10 }, seatFee: 12000, seatNote: 'Adjusted against the first-year fee. Refunded in full if you cancel within 10 days.', name: 'Banyan Tree College of Arts and Science', short: 'Banyan Tree', city: 'Hubballi', level: 'UG', kind: 'Degree college · not on the app', color: '#7C2D12', fee: 350, deadline: '2027-03-31',
      officer: { id: 'NOAPP-CL10', name: 'Admissions office', email: 'admissions@banyantree.example', phone: '+91 836 420 1100' },
      courses: [{ id: 'BSC', name: 'B.Sc. General', seats: 80, min: 45 }, { id: 'BCA', name: 'BCA', seats: 60, min: 50 }, { id: 'BA', name: 'BA English and History', seats: 60, min: 40 }],
      questions: ['Tell us one thing you would like to learn in college, and why.'], about: 'This college does not use the app. Applications reach it as a secure link and a PDF with a QR code it can check.' },
    // More places, so a family has a real choice. "filled" counts seats the institution gave outside the app.
    { id: 'CL11', refund: { fullDays: 10 }, seatFee: 15000, seatNote: 'Adjusted against the first-year fee. Refunded in full if you cancel within 10 days.', name: 'Sunrise Science PU College', short: 'Sunrise PU', city: 'Bengaluru', level: 'XI', kind: 'Pre-university college', color: '#EA580C', fee: 400, deadline: '2027-02-15',
      officer: { id: 'CO11', name: 'Mr. Naveen Shetty', email: 'admissions@sunrise-pu.example', phone: '+91 80 4110 1100' },
      courses: [{ id: 'PCMB', name: 'Science · PCMB', seats: 60, min: 70 }, { id: 'PCMC', name: 'Science · PCMC', seats: 60, min: 65 }],
      questions: ['Which subject do you enjoy most, and why?'], about: 'Science college with extra classes for entrance exams.' },
    { id: 'CL12', refund: { deduct: 2000, until: '2027-05-31' }, seatFee: 12000, seatNote: 'Adjusted against the first-year fee. Refunded, less ₹2,000, if you cancel before 31 May.', name: 'Silverline PU College', short: 'Silverline PU', city: 'Mangaluru', level: 'XI', kind: 'Pre-university college', color: '#0F766E', fee: 350, deadline: '2027-02-28',
      officer: { id: 'CO12', name: 'Mrs. Lavina Pinto', email: 'office@silverline-pu.example', phone: '+91 824 412 1200' },
      courses: [{ id: 'PCMB', name: 'Science · PCMB', seats: 50, min: 65 }, { id: 'CEBA', name: 'Commerce · CEBA', seats: 50, min: 50 }, { id: 'HEPS', name: 'Arts · HEPS', seats: 40, min: 40 }],
      questions: [], about: 'Coastal campus with separate hostels for girls and boys.' },
    { id: 'CL13', refund: { fullDays: 7 }, seatFee: 6000, seatNote: 'Adjusted against the first-year fee. Refunded in full if you cancel within 7 days.', name: 'Heritage PU College of Commerce and Arts', short: 'Heritage PU', city: 'Bengaluru', level: 'XI', kind: 'Pre-university college', color: '#BE185D', fee: 200, deadline: '2027-03-15',
      officer: { id: 'CO13', name: 'Mr. Raghav Murthy', email: 'admissions@heritage-pu.example', phone: '+91 80 4130 1300' },
      courses: [{ id: 'CEBA', name: 'Commerce · CEBA', seats: 80, min: 45 }, { id: 'EBAC', name: 'Commerce · EBAC', seats: 40, min: 50, filled: 40 }, { id: 'HEPS', name: 'Arts · HEPS', seats: 60, min: 35 }],
      questions: ['What would you like to do after Class XII?'], about: 'Commerce and arts college in the city centre, close to the metro.' },
    { id: 'CL14', refund: { none: true }, seatFee: 25000, seatNote: 'Adjusted against the first-year fee. Not refundable.', name: 'Hillview Residential PU College', short: 'Hillview PU', city: 'Mysuru', level: 'XI', kind: 'Pre-university college', color: '#4338CA', fee: 500, deadline: '2027-01-31',
      officer: { id: 'CO14', name: 'Dr. Sudha Kamath', email: 'admissions@hillview-pu.example', phone: '+91 821 414 1400' },
      courses: [{ id: 'PCMB', name: 'Science · PCMB', seats: 40, min: 85 }, { id: 'PCMC', name: 'Science · PCMC', seats: 40, min: 70 }],
      questions: ['How do you plan your study time?'], about: 'Fully residential science college.' },
    { id: 'CL15', refund: { fullDays: 10 }, seatFee: 18000, seatNote: 'Adjusted against the first-term fee. Refunded in full if you cancel within 10 days.', name: 'Lotus Lake Public School', short: 'Lotus Lake', city: 'Bengaluru', level: 'SCHOOL', kind: 'CBSE school', color: '#DB2777', fee: 600, deadline: '2027-02-15',
      officer: { id: 'CO15', name: 'Mrs. Reema Dutta', email: 'admissions@lotuslake.example', phone: '+91 80 4150 1500' },
      courses: schoolClasses(['UKG', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XII'], 50), questions: ['What does your child enjoy outside class?'], about: 'Day school with a reading programme and a swimming pool.' },
    { id: 'CL16', refund: { deduct: 5000, until: '2027-04-30' }, seatFee: 40000, seatNote: 'Adjusted against the first-term fee. Refunded, less ₹5,000, if you cancel before 30 April.', name: 'Blue Hills Residential School', short: 'Blue Hills', city: 'Mysuru', level: 'SCHOOL', kind: 'ICSE school', color: '#2563EB', fee: 1200, deadline: '2027-01-31',
      officer: { id: 'CO16', name: 'Mr. Thomas Kurian', email: 'admissions@bluehills.example', phone: '+91 821 416 1600' },
      courses: schoolClasses(['V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XII'], 60), questions: ['Has your child stayed away from home before?'], about: 'Boarding school from Class V, with riding and hiking.' },
    { id: 'CL17', refund: { fullDays: 15 }, seatFee: 5000, seatNote: 'Adjusted against the first-term fee. Refunded in full if you cancel within 15 days.', name: 'Riverbend Vidyalaya', short: 'Riverbend', city: 'Bengaluru', level: 'SCHOOL', kind: 'State Board school', color: '#0891B2', fee: 150, deadline: '2027-03-31',
      officer: { id: 'CO17', name: 'Mrs. Geetha Prasad', email: 'office@riverbend.example', phone: '+91 80 4170 1700' },
      courses: schoolClasses(['UKG', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'], 40), questions: [], about: 'Neighbourhood school that teaches in Kannada and English.' }
  ];
  // What families compare: the tuition for a year, whether there is a hostel, and facilities. All sample figures.
  const ABOUT = {
    CL1: [62000, false, ['Science labs', 'Library', 'Sports ground']], CL2: [48000, true, ['Hostel', 'Science labs', 'Sports ground']], CL4: [210000, true, ['Hostel', 'Workshops', 'Placement cell']], CL5: [85000, false, ['Library', 'Internships', 'Auditorium']],
    CL6: [140000, true, ['Hostel', 'Teaching hospital', 'Labs']], CL7: [45000, false, ['Science labs', 'Library']], CL8: [78000, false, ['Sports campus', 'School bus', 'Library']], CL9: [165000, false, ['Small classes', 'School bus', 'Arts studio']], CL10: [32000, false, ['Library', 'Computer lab']],
    CL11: [95000, false, ['Entrance exam classes', 'Science labs', 'Library']], CL12: [70000, true, ['Hostel', 'Science labs', 'Sports ground']], CL13: [36000, false, ['Library', 'Computer lab', 'Near the metro']], CL14: [185000, true, ['Hostel', 'Evening study', 'Science labs']],
    CL15: [92000, false, ['Swimming pool', 'School bus', 'Library']], CL16: [320000, true, ['Hostel', 'Horse riding', 'Sports ground']], CL17: [28000, false, ['School bus', 'Playground']] };
  colleges.forEach(c => { const [yearly, hostel, facilities] = ABOUT[c.id]; Object.assign(c, { yearly, hostel, facilities }); });

  // Demo students: Sara (Class X, under 18: her parent applies) and Arnav (Class XII, 18: his parent applies and he agrees)
  const pickId = (id, cls) => DB.studentById[id] && DB.studentById[id].classId === cls ? id : DB.students.find(s => s.classId === cls).id;
  const HS = { x: pickId('STU0631', 'X-A'), xii: pickId('STU0747', 'XII-A') };
  const stOf = id => students.find(s => s.id === id), enOf = id => enrol.filter(e => e.student === id).sort((a, b) => a.start < b.start ? -1 : 1).slice(-1)[0];
  const guardianOf = id => { const l = links.find(x => x.student === id && x.primary) || links.find(x => x.student === id); return guardians.find(g => g.id === l.guardian); };
  const hex = n => { const r = DB.seeded(n * 7919 + 17); return Array.from({ length: 32 }, () => Math.floor(r() * 16).toString(16)).join(''); };
  const STATEMENTS = [
    'I enjoy understanding how things work, from simple machines to computer programs. In school I led our science club project on rainwater harvesting and I want to build on that curiosity with a course that mixes theory and practical work.',
    'Reading the newspaper with my grandfather made me curious about business and how money moves in a city. I manage the accounts for our school fair and I would like to study commerce so that I can start a business of my own one day.',
    'Helping my mother care for my grandmother taught me patience and how much good care matters. I volunteer at a weekend health camp and I want a career where I can look after people every day.',
    'I like solving puzzles and writing small programs. I built a timetable app for my class and I want to learn engineering properly so that I can build tools that help schools and families.'
  ];
  const self = (id, k, o) => { const st = stOf(id), g = guardianOf(id); return Object.assign({ phone: g.phone, email: st.name.toLowerCase().replace(/[^a-z]+/g, '.') + '@mail.example', address: st.address || 'Sample address, Bengaluru', category: 'General', disability: 'None', domicile: 'Karnataka', income: '', statement: STATEMENTS[k % STATEMENTS.length], interests: ['Robotics, chess', 'Debating, football', 'Music, volunteering', 'Coding, cricket'][k % 4], achievements: ['Science fair finalist', 'Inter-school quiz winner', 'House captain', 'Olympiad merit certificate'][k % 4] }, o || {}); };
  const ups = (cat, at) => [{ type: 'Photograph', file: 'photo.jpg', at }, { type: 'Signature', file: 'signature.png', at }].concat(cat && cat !== 'General' ? [{ type: 'Category certificate', file: 'category-certificate.pdf', at }] : []);
  const passports = [], issued = [], recs = [], hsApps = [];
  let hsDoc = 0;
  function passport(id, status, o) {
    o = o || {}; const k = passports.length, s = self(id, k, o.self), e = enOf(id), at = o.at || '2026-11-2' + (k % 8);
    const p = { id, student: id, campus: e.campus, self: s, exams: o.exams || [], uploads: o.uploads || ups(s.category, at), status, verified: null, note: o.note || '', corrections: o.corrections || [], log: [{ at: at + 'T10:00', by: guardianOf(id).id, text: 'Passport started' }], destination: null, asked: status === 'Awaiting verification' ? o.asked || '2026-12-1' + (k % 4) : null, move: 'next', leaving: null, result: null, request: null };
    if (p.asked) p.due = addDays(p.asked, 7);
    if (status === 'Verified') {
      hsDoc++; const c = campuses.find(x => x.id === e.campus), sc = schools.find(x => x.id === c.school), by = o.by || users.find(u => u.role === 'campus' && assign.some(a => a.user === u.id && a.scopeId === e.campus)).id;
      const d = { id: 'IS-H' + hsDoc, no: sc.code + '/' + c.code + '/2026/H' + pad(hsDoc, 4), type: 'Academic Record', student: id, campus: e.campus, enrol: e.id, class: e.grade + (e.section ? '-' + e.section : ''), year: e.year, date: o.vat || '2026-12-0' + (1 + k % 8), by, token: hex(hsDoc), status: 'Valid', board: true };
      issued.push(d); p.verified = { at: d.date, by, docId: d.id, record: null, proof: { category: s.category, disability: s.disability, domicile: s.domicile, income: s.income, uploads: p.uploads.map(u => u.type) } };
      p.log.push({ at: d.date + 'T12:00', by, text: 'Verified by the school. Academic Record ' + d.no + ' issued.' });
    }
    passports.push(p); return p;
  }
  function rec(id, student, by, byName, role, status, text) { const r = { id, student, campus: enOf(student).campus, by, byName, role, note: 'Applying for higher studies. Thank you for supporting me.', status, at: '2026-11-25', text: text || '', done: status === 'Submitted' ? '2026-12-02' : null }; recs.push(r); return r; }
  // seq: application number; snap 'seed' means the core builds the frozen copy from the verified passport on load
  function app(seq, student, college, course, status, o) {
    o = o || {}; const c = colleges.find(x => x.id === college), st = stOf(student), adult = 2026 - +st.dob.slice(0, 4) - (st.dob.slice(5) > '12-14' ? 1 : 0) >= 18, at = o.at || '2026-12-0' + (2 + seq % 6);
    const sent = status !== 'Awaiting student consent' && status !== 'Draft', guard = guardianOf(student);
    const a = { id: 'HA-H' + pad(seq, 2), student, campus: enOf(student).campus, college, course, answers: Object.fromEntries(c.questions.map((q, i) => [i, o.answer || 'I have wanted to study this since Class IX. I have read about the course, spoken to students who are in it now, and I am ready for the work it needs.'])), docs: ['Photograph', 'Signature'], recs: o.recs || [], status, sent, created: at, at,
      by: guard.id, consent: adult ? { needed: true, status: sent ? 'Given' : 'Pending', by: sent ? student : null, at: sent ? at + 'T19:30' : null, parent: guard.id } : { needed: false, status: 'Given', by: guard.id, at: at + 'T11:00', parent: guard.id },
      fee: { amount: c.fee, method: 'UPI', paid: sent, ref: sent ? 'SIM-H' + pad(seq, 5) : null }, seat: o.seat || null, requests: o.requests || [], views: sent && status !== 'Submitted' ? [{ at: '2026-12-09T15:00', by: c.officer.id, name: c.officer.name }] : [], decision: o.decision || null,
      log: [{ at: at + 'T11:00', by: guard.id, text: adult ? 'Prepared by ' + guard.name + '. Waiting for the student to agree' : 'Sent to ' + c.short }].concat(adult && sent ? [{ at: at + 'T19:30', by: student, text: 'The student agreed. Sent to ' + c.short }] : []).concat(o.log || []),
      snapshot: status === 'Withdrawn' ? null : 'seed', withdrawn: o.withdrawn || null, kept: o.kept || [], link: null };
    hsApps.push(a); return a;
  }
  const xa = DB.students.filter(s => s.classId === 'X-A').sort((a, b) => a.roll - b.roll).map(s => s.id), xiia = DB.students.filter(s => s.classId === 'XII-A').sort((a, b) => a.roll - b.roll).map(s => s.id);
  // Classmates who only have a passport come first by roll; those with applications are the strongest students, so they meet course minimums
  const others = list => list.filter(id => id !== HS.x && id !== HS.xii), strong = list => others(list).slice().sort((a, b) => DB.studentById[b].ability - DB.studentById[a].ability);
  const x3 = strong(xa)[0], [x1, x2] = others(xa).filter(id => id !== x3), [y3, y4] = strong(xiia), [y1, y2] = others(xiia).filter(id => id !== y3 && id !== y4);
  // Sara: started but not finished (no statement, no signature). Arnav: verified, with applications at three stages.
  passport(HS.x, 'Draft', { self: { statement: '', domicile: 'Karnataka' }, uploads: [{ type: 'Photograph', file: 'sara-photo.jpg', at: '2026-12-08' }] });
  rec('RC-H3', HS.x, 'T01', DB.teacherById.T01.full, 'Mathematics teacher', 'Requested');
  passport(HS.xii, 'Verified', { exams: [{ name: 'KCET', roll: 'KC26-118204', score: 'Rank 24,310' }] });
  rec('RC-H1', HS.xii, 'T05', DB.teacherById.T05.full, 'Computer Science teacher · Class teacher', 'Submitted', 'I have taught ' + stOf(HS.xii).name.split(' ')[0] + ' Computer Science for two years and have been his class teacher in Class XII. He is steady, asks good questions and helps classmates who are stuck. His project on a library management system was one of the best in the class. I recommend him without hesitation.');
  rec('RC-H2', HS.xii, 'H01', DB.school.principal, 'Principal', 'Requested');
  app(2, HS.xii, 'CL4', 'ECE', 'Offer', { recs: ['RC-H1'], decision: { status: 'Offer', note: 'Congratulations. Please accept within two weeks to keep your seat. The offer becomes final with a Class XII board result of 65% or more.', at: '2026-12-11', by: 'CO4', expires: '2026-12-28', condition: { min: 65, status: 'Waiting for board result' } }, log: [{ at: '2026-12-09T15:00', by: 'CO4', text: 'Opened by college' }, { at: '2026-12-11T10:00', by: 'CO4', text: 'Offer made' }] });
  app(3, HS.xii, 'CL5', 'BBA', 'Waitlisted', { decision: { status: 'Waitlisted', note: 'You are on our waiting list. We will write by 20 January.', at: '2026-12-12', by: 'CO5', expires: null }, log: [{ at: '2026-12-09T15:00', by: 'CO5', text: 'Opened by college' }, { at: '2026-12-12T11:00', by: 'CO5', text: 'Decision: Waitlisted' }] });
  app(4, HS.xii, 'CL6', 'BPH', 'Action needed', { requests: [{ id: 1, text: 'Please upload your Class XII Chemistry practical record or marks sheet.', at: '2026-12-12T09:30', by: 'CO6', reply: null }], log: [{ at: '2026-12-09T15:00', by: 'CO6', text: 'Opened by college' }, { at: '2026-12-12T09:30', by: 'CO6', text: 'College asked for more information' }] });
  // Class X classmates at Knowledge Park
  passport(x1, 'Changes requested', { note: 'The photograph is blurred. Please upload a clear passport-size photo.' });
  passport(x2, 'Awaiting verification', { asked: '2026-12-03', self: { category: 'OBC', income: '4,80,000' } });
  passport(x3, 'Verified'); app(1, x3, 'CL1', 'PCMB', 'Submitted');
  // Class XII classmates
  passport(y1, 'Awaiting verification');
  passport(y2, 'Draft', { corrections: [{ id: 'FX-H1', field: 'name', label: 'Name', current: stOf(y2).name, value: stOf(y2).name.replace(' ', ' R. '), reason: 'My Class X board certificate shows my middle initial.', status: 'Open', at: '2026-12-10', by: y2 }] });
  passport(y3, 'Verified', { vat: '2026-12-02' }); rec('RC-H5', y3, 'T05', DB.teacherById.T05.full, 'Computer Science teacher · Class teacher', 'Submitted', 'An outstanding student with a real gift for mathematics and programming. Reliable, kind to classmates and always prepared. I recommend this student most strongly.');
  const g3 = guardianOf(y3).id;
  app(5, y3, 'CL4', 'CSE', 'Seat confirmed', { kept: ['HA-H06'], recs: ['RC-H5'], seat: { amount: 50000, method: 'UPI', ref: 'SEAT-H00005', at: '2026-12-10T18:00', by: g3 }, decision: { status: 'Offer', note: 'Welcome to Northbridge.', at: '2026-12-08', by: 'CO4', expires: '2026-12-22' }, log: [{ at: '2026-12-08T10:00', by: 'CO4', text: 'Offer made' }, { at: '2026-12-10T18:00', by: g3, text: 'Seat confirmed. Seat fee ₹50,000 paid by UPI (simulated)' }] });
  app(6, y3, 'CL5', 'BCOM', 'Waitlisted', { decision: { status: 'Waitlisted', note: 'You are on the waiting list.', at: '2026-12-09', by: 'CO5', expires: null }, log: [{ at: '2026-12-10T18:00', by: g3, text: 'Kept on the waiting list when the seat at Northbridge was confirmed' }] });
  passports[passports.length - 1].leaving = { status: 'To confirm', lastDay: '2027-03-31', app: 'HA-H05', college: 'CL4' };
  passports[passports.length - 1].destination = { college: 'CL4', course: 'CSE', at: '2026-12-10', app: 'HA-H05' };
  passport(y4, 'Verified'); app(7, y4, 'CL6', 'BSCN', 'Submitted'); app(8, y4, 'CL5', 'BCOM', 'Waitlisted', { decision: { status: 'Waitlisted', note: 'You are on the waiting list. We will write by 15 January.', at: '2026-12-12', by: 'CO5', expires: null } });
  // A former student who finished Class XII last year (gap year), and students at other campuses
  const alum = enrol.filter(e => e.campus === MAIN && e.grade === 'XII' && e.outcome === 'Completed' && e.score >= 60)[0].student;
  passport(alum, 'Verified'); app(9, alum, 'CL5', 'BCOM', 'Submitted');
  const atCampus = (cid, grade, n) => enrol.filter(e => e.campus === cid && e.grade === grade && !e.end && e.ability >= 0.7 && !transfers.some(t => t.student === e.student) && !e.isNew).slice(0, n).map(e => e.student);
  const [w1, w2] = atCampus('C12', 'XII', 2), [j1, j2] = atCampus('C21', 'X', 2);
  passport(w1, 'Verified'); app(10, w1, 'CL4', 'ME', 'Under review', { log: [{ at: '2026-12-09T15:00', by: 'CO4', text: 'Opened by college' }] });
  passport(w2, 'Awaiting verification');
  passport(j1, 'Verified'); app(11, j1, 'CL1', 'CEBA', 'Submitted'); app(12, j1, 'CL2', 'EBAC', 'Offer', { decision: { status: 'Offer', note: 'We are happy to offer you a seat.', at: '2026-12-13', by: 'CO2', expires: '2026-12-27' } });
  passport(j2, 'Draft');
  // Any class: Aarav (Class VIII) is moving to Class IX, and his parent has applied to a partner school. Diya (Class IV) has not started.
  const aa = DB.demo.aarav, pa = passport(aa, 'Verified'), aEn = enOf(aa);
  app(13, aa, 'CL8', 'G-IX', 'Seat confirmed', { answer: 'Aarav loves science experiments and chess. He learns best by doing things with his hands and asking a lot of questions.', decision: { status: 'Offer', note: 'We are delighted to offer Aarav a place in Class IX.', at: '2026-12-10', by: 'CO8', expires: '2026-12-24' }, seat: { amount: 15000, method: 'UPI', ref: 'SEAT-H00013', at: '2026-12-11T20:00', by: 'P0001' },
    log: [{ at: '2026-12-09T15:00', by: 'CO8', text: 'Opened by the school' }, { at: '2026-12-10T10:00', by: 'CO8', text: 'Decision: Offer' }, { at: '2026-12-11T20:00', by: 'P0001', text: 'Seat confirmed. Seat fee ₹15,000 paid by UPI (simulated)' }] });
  withdrawals.push({ id: 'WD-H01', student: aa, campus: aEn.campus, enrol: aEn.id, reason: 'Joining Maple Grove Public School', lastDay: '2027-03-31', status: 'Requested', by: 'P0001', at: '2026-12-12', steps: [], source: 'Parent', app: 'HA-H13', college: 'CL8' });
  Object.assign(pa, { destination: { college: 'CL8', course: 'G-IX', at: '2026-12-11', app: 'HA-H13' }, leaving: { status: 'Requested', lastDay: '2027-03-31', wd: 'WD-H01', app: 'HA-H13', college: 'CL8', at: '2026-12-12' } });
  pa.log.push({ at: '2026-12-11T20:00', by: 'P0001', text: 'Seat confirmed at Maple Grove' }, { at: '2026-12-12T09:00', by: 'P0001', text: 'Asked the school for leaving documents. Last day 2027-03-31' });
  // Arnav's parent saved the three places in this order. Colleges never see this list.
  const hsLists = [{ id: HS.xii, student: HS.xii, items: [{ college: 'CL4', course: 'ECE' }, { college: 'CL6', course: 'BPH' }, { college: 'CL5', course: 'BBA' }] }];
  // Sara's younger sister studies at a school outside the app. Her parent asked that school for records by secure link.
  const sp = guardianOf(HS.x), outside = [{ id: 'STU9001', guardian: sp.id, relation: 'Mother', school: 'St. Anne’s Convent School', udise: '29200801504', email: 'office@stannes.example', college: null, grade: 'VI', at: '2026-12-11', pack: null, digi: null }];
  students.push({ id: 'STU9001', no: 'EXT-009001', name: 'Meera ' + stOf(HS.x).name.split(' ').slice(-1)[0], gender: 'F', dob: '2015-02-19', house: '', blood: '', address: '', services: [] });
  passports.push({ id: 'STU9001', student: 'STU9001', campus: null, self: { phone: sp.phone, email: sp.email, address: stOf(HS.x).address || 'Sample address, Bengaluru', category: 'General', disability: 'None', domicile: '', income: '', statement: '', interests: '', achievements: '' }, exams: [], uploads: [{ type: 'Photograph', file: 'meera-photo.jpg', at: '2026-12-11', from: 'You' }], status: 'Awaiting verification', verified: null, note: '', corrections: [],
    log: [{ at: '2026-12-11T19:00', by: sp.id, text: 'Secure link sent to St. Anne’s Convent School (office@stannes.example, simulated email). Due by 2026-12-18' }], destination: null, asked: '2026-12-11', due: '2026-12-18', move: 'next', leaving: null, result: null,
    request: { to: 'office', email: 'office@stannes.example', school: 'St. Anne’s Convent School', college: null, token: hex(901), at: '2026-12-11', due: '2026-12-18', status: 'Sent' } });

  window.SIS_SEED = { activity, MAIN, YEAR, TODAY, AREAS, SETTINGS, vihaan, num, addDays, yearShift, yearStart, yearEnd, pad, HS,
    tables: { org: [org], schools, campuses, years, sections, roles, users, assign, students, enrol, guardians, links, transfers, withdrawals, apps, counsel, iep, consentReq, remedial, leave,
      colleges, passports, recs, hsApps, hsLists, outside,
      settings: [{ id: 'org:ORG:attMin', level: 'org', owner: 'ORG', key: 'attMin', value: 80, locked: false }, { id: 'school:S2:attMin', level: 'school', owner: 'S2', key: 'attMin', value: 82, locked: false }, { id: 'org:ORG:docsNeeded', level: 'org', owner: 'ORG', key: 'docsNeeded', value: 'Yes', locked: true }],
      batches: [], linkReq: [], docs: [], idents: [], grants: [], issued, referrals, cases, flags: [], msgs: [], registers: [] } };
})();
