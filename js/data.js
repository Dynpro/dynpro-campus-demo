/* =========================================================================
   DynPro International School – Static sample data (single source of truth)
   All portals read from DB so records stay consistent across roles.
   ========================================================================= */
(function () {
  'use strict';

  // Deterministic pseudo-random generator so generated data is identical on every load
  function seeded(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rnd = seeded(20262027);
  const pick = (arr, r = rnd) => arr[Math.floor(r() * arr.length)];
  const between = (min, max, r = rnd) => Math.round(min + r() * (max - min));

  const school = {
    name: 'DynPro International School',
    short: 'DPC',
    board: 'CBSE',
    affiliation: 'CBSE Affiliation No. 1930xxx',
    address: 'Sector 21, Knowledge Park, Bengaluru 560 001',
    principal: 'Dr. Meera Iyer',
    currentYear: '2026-27',
    currentTerm: 'Term 2',
    today: '2026-12-14'
  };

  const academicYears = [
    { id: '2024-25', start: '2024-04-01', end: '2025-03-31', status: 'Archived', students: 742, terms: [{ name: 'Term 1', start: 'Apr 2024', end: 'Sep 2024' }, { name: 'Term 2', start: 'Oct 2024', end: 'Mar 2025' }] },
    { id: '2025-26', start: '2025-04-01', end: '2026-03-31', status: 'Completed', students: 768, terms: [{ name: 'Term 1', start: 'Apr 2025', end: 'Sep 2025' }, { name: 'Term 2', start: 'Oct 2025', end: 'Mar 2026' }] },
    { id: '2026-27', start: '2026-04-01', end: '2027-03-31', status: 'Current', students: null, terms: [{ name: 'Term 1', start: 'Apr 2026', end: 'Sep 2026' }, { name: 'Term 2', start: 'Oct 2026', end: 'Mar 2027' }] },
    { id: '2027-28', start: '2027-04-01', end: '2028-03-31', status: 'Planning', students: 0, terms: [{ name: 'Term 1', start: 'Apr 2027', end: 'Sep 2027' }, { name: 'Term 2', start: 'Oct 2027', end: 'Mar 2028' }] }
  ];

  const grades = ['LKG', 'UKG', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'].map((id, i) => ({
    id, order: i, num: i - 1,
    label: (id === 'LKG' || id === 'UKG') ? id : 'Class ' + id,
    band: i <= 1 ? 'Pre-Primary' : i <= 6 ? 'Primary' : i <= 9 ? 'Middle' : i <= 11 ? 'Secondary' : 'Senior Secondary'
  }));
  const gradeById = Object.fromEntries(grades.map(g => [g.id, g]));
  const isKidGrade = id => gradeById[id] && gradeById[id].num <= 5;

  const subjects = {
    math: { id: 'math', name: 'Mathematics', short: 'Maths', icon: 'calculator', color: '#4F46E5', emoji: '🔢' },
    english: { id: 'english', name: 'English', short: 'English', icon: 'book', color: '#DB2777', emoji: '📖' },
    science: { id: 'science', name: 'Science', short: 'Science', icon: 'flask', color: '#0D9488', emoji: '🔬' },
    evs: { id: 'evs', name: 'Environmental Studies', short: 'EVS', icon: 'leaf', color: '#65A30D', emoji: '🌱' },
    physics: { id: 'physics', name: 'Physics', short: 'Physics', icon: 'atom', color: '#0284C7', emoji: '⚛️' },
    chemistry: { id: 'chemistry', name: 'Chemistry', short: 'Chemistry', icon: 'flask', color: '#D97706', emoji: '⚗️' },
    biology: { id: 'biology', name: 'Biology', short: 'Biology', icon: 'dna', color: '#16A34A', emoji: '🧬' },
    sst: { id: 'sst', name: 'Social Science', short: 'SST', icon: 'globe', color: '#D97706', emoji: '🌍' },
    history: { id: 'history', name: 'History', short: 'History', icon: 'landmark', color: '#B45309', emoji: '🏛️' },
    geography: { id: 'geography', name: 'Geography', short: 'Geography', icon: 'map', color: '#0891B2', emoji: '🗺️' },
    cs: { id: 'cs', name: 'Computer Science', short: 'CS', icon: 'monitor', color: '#7C3AED', emoji: '💻' }
  };

  function gradeSubjects(gid) {
    const n = gradeById[gid].num;
    if (n <= 0) return ['english', 'math', 'evs'];
    if (n <= 5) return ['english', 'math', 'evs', 'cs'];
    if (n <= 8) return ['math', 'science', 'english', 'sst', 'cs'];
    if (n <= 10) return ['math', 'science', 'english', 'history', 'geography', 'cs'];
    return ['physics', 'chemistry', 'biology', 'math', 'english', 'cs'];
  }

  /* ----------------------------- People ----------------------------- */
  const firstNamesM = ['Aarav', 'Vivaan', 'Aditya', 'Vihaan', 'Arjun', 'Sai', 'Reyansh', 'Krishna', 'Ishaan', 'Rohan', 'Kabir', 'Ayaan', 'Dhruv', 'Arnav', 'Rudra', 'Atharv', 'Kian', 'Nikhil', 'Yash', 'Pranav', 'Siddharth', 'Om', 'Manav', 'Advik'];
  const firstNamesF = ['Diya', 'Ananya', 'Aadhya', 'Saanvi', 'Myra', 'Anika', 'Pari', 'Navya', 'Kiara', 'Riya', 'Ira', 'Meera', 'Tara', 'Avni', 'Sara', 'Khushi', 'Nisha', 'Prisha', 'Aditi', 'Ishita', 'Kavya', 'Sneha', 'Zara', 'Mahi'];
  const lastNames = ['Sharma', 'Verma', 'Iyer', 'Reddy', 'Nair', 'Patel', 'Gupta', 'Menon', 'Rao', 'Kulkarni', 'Singh', 'Bose', 'Das', 'Pillai', 'Joshi', 'Mehta', 'Kapoor', 'Chatterjee', 'Hegde', 'Shetty', 'Banerjee', 'Desai', 'Malhotra', 'Krishnan'];

  const teachers = [
    { id: 'T01', name: 'Priya Rao', title: 'Ms.', subject: 'math', subjects: ['math'], classTeacher: 'VIII-A', exp: 12, qual: 'M.Sc. Mathematics, B.Ed.', phone: '+91 98450 11201', status: 'Active' },
    { id: 'T02', name: 'Rahul Menon', title: 'Mr.', subject: 'science', subjects: ['science', 'physics'], classTeacher: 'VIII-B', exp: 9, qual: 'M.Sc. Physics, B.Ed.', phone: '+91 98450 11202', status: 'Active' },
    { id: 'T03', name: 'Kavita Menon', title: 'Mrs.', subject: 'english', subjects: ['english'], classTeacher: 'VII-A', exp: 15, qual: 'M.A. English, B.Ed.', phone: '+91 98450 11203', status: 'Active' },
    { id: 'T04', name: 'Sandeep Kulkarni', title: 'Mr.', subject: 'sst', subjects: ['sst', 'history', 'geography'], classTeacher: 'IX-A', exp: 11, qual: 'M.A. History, B.Ed.', phone: '+91 98450 11204', status: 'Active' },
    { id: 'T05', name: 'Neha Joshi', title: 'Ms.', subject: 'cs', subjects: ['cs'], classTeacher: 'XII-A', exp: 7, qual: 'M.C.A., B.Ed.', phone: '+91 98450 11205', status: 'Active' },
    { id: 'T06', name: 'Anjali Desai', title: 'Mrs.', subject: 'evs', subjects: ['evs', 'math', 'english'], classTeacher: 'IV-B', exp: 10, qual: 'B.Sc., B.Ed. (Primary)', phone: '+91 98450 11206', status: 'Active' },
    { id: 'T07', name: 'Farah Khan', title: 'Ms.', subject: 'english', subjects: ['english', 'evs'], classTeacher: 'UKG-A', exp: 6, qual: 'B.A., Montessori Diploma', phone: '+91 98450 11207', status: 'Active' },
    { id: 'T08', name: 'Arvind Pillai', title: 'Dr.', subject: 'chemistry', subjects: ['chemistry'], classTeacher: 'XI-A', exp: 18, qual: 'Ph.D. Chemistry', phone: '+91 98450 11208', status: 'Active' },
    { id: 'T09', name: 'Lakshmi Hegde', title: 'Dr.', subject: 'biology', subjects: ['biology', 'science'], classTeacher: 'X-B', exp: 14, qual: 'Ph.D. Botany', phone: '+91 98450 11209', status: 'Active' },
    { id: 'T10', name: 'Manoj Verma', title: 'Mr.', subject: 'physics', subjects: ['physics'], classTeacher: 'XII-B', exp: 16, qual: 'M.Sc. Physics, M.Phil.', phone: '+91 98450 11210', status: 'Active' },
    { id: 'T11', name: 'Sunita Reddy', title: 'Mrs.', subject: 'math', subjects: ['math'], classTeacher: 'IV-A', exp: 13, qual: 'M.Sc. Mathematics, B.Ed.', phone: '+91 98450 11211', status: 'Active' },
    { id: 'T12', name: 'Deepak Shetty', title: 'Mr.', subject: 'geography', subjects: ['geography', 'sst'], classTeacher: 'X-A', exp: 8, qual: 'M.A. Geography, B.Ed.', phone: '+91 98450 11212', status: 'On Leave' },
    { id: 'T13', name: 'Ritu Malhotra', title: 'Ms.', subject: 'math', subjects: ['math'], classTeacher: '', exp: 10, qual: 'M.Sc. Applied Maths', phone: '+91 98450 11213', status: 'Active' },
    { id: 'T14', name: 'Gaurav Banerjee', title: 'Mr.', subject: 'science', subjects: ['science'], classTeacher: 'VI-A', exp: 5, qual: 'M.Sc. Chemistry, B.Ed.', phone: '+91 98450 11214', status: 'Active' },
    { id: 'T15', name: 'Pooja Krishnan', title: 'Ms.', subject: 'evs', subjects: ['evs', 'english', 'math'], classTeacher: 'II-A', exp: 9, qual: 'B.El.Ed.', phone: '+91 98450 11215', status: 'Active' },
    { id: 'T16', name: 'Imran Siddiqui', title: 'Mr.', subject: 'english', subjects: ['english'], classTeacher: 'XI-B', exp: 12, qual: 'M.A. English Literature', phone: '+91 98450 11216', status: 'Active' },
    { id: 'T17', name: 'Meenakshi Subramanian', title: 'Mrs.', subject: 'math', subjects: ['math'], classTeacher: 'VII-B', exp: 11, qual: 'M.Sc. Mathematics, B.Ed.', phone: '+91 98450 11217', status: 'Active' },
    { id: 'T18', name: 'Rajiv Nambiar', title: 'Mr.', subject: 'math', subjects: ['math'], classTeacher: 'IX-B', exp: 8, qual: 'M.Sc. Mathematics, B.Ed.', phone: '+91 98450 11218', status: 'Active' },
    { id: 'T19', name: 'Shalini Kamath', title: 'Ms.', subject: 'math', subjects: ['math', 'evs'], classTeacher: 'I-A', exp: 7, qual: 'B.Sc., B.Ed. (Primary)', phone: '+91 98450 11219', status: 'Active' },
    { id: 'T20', name: 'Vinod Acharya', title: 'Mr.', subject: 'math', subjects: ['math', 'evs'], classTeacher: 'III-B', exp: 6, qual: 'B.Sc., B.Ed. (Primary)', phone: '+91 98450 11220', status: 'Active' },
    { id: 'T21', name: 'Nandita Ghosh', title: 'Ms.', subject: 'english', subjects: ['english'], classTeacher: 'VI-B', exp: 9, qual: 'M.A. English, B.Ed.', phone: '+91 98450 11221', status: 'Active' },
    { id: 'T22', name: 'Roopa Shenoy', title: 'Mrs.', subject: 'english', subjects: ['english', 'evs'], classTeacher: 'II-B', exp: 8, qual: 'B.A., D.El.Ed.', phone: '+91 98450 11222', status: 'Active' },
    { id: 'T23', name: 'Clara Fernandes', title: 'Ms.', subject: 'english', subjects: ['english', 'evs'], classTeacher: 'III-A', exp: 10, qual: 'M.A. English, B.Ed.', phone: '+91 98450 11223', status: 'Active' },
    { id: 'T24', name: 'Harini Venkatesh', title: 'Mrs.', subject: 'english', subjects: ['english'], classTeacher: 'V-A', exp: 6, qual: 'M.A. English, B.Ed.', phone: '+91 98450 11224', status: 'Active' },
    { id: 'T25', name: 'Bhavana Rao', title: 'Ms.', subject: 'evs', subjects: ['evs', 'english'], classTeacher: 'I-B', exp: 5, qual: 'B.El.Ed.', phone: '+91 98450 11225', status: 'Active' },
    { id: 'T26', name: 'Ganesh Prabhu', title: 'Mr.', subject: 'evs', subjects: ['evs', 'math'], classTeacher: 'V-B', exp: 12, qual: 'B.Sc., B.Ed.', phone: '+91 98450 11226', status: 'Active' },
    { id: 'T27', name: 'Swati Deshpande', title: 'Dr.', subject: 'biology', subjects: ['biology', 'science'], classTeacher: '', exp: 11, qual: 'Ph.D. Zoology, B.Ed.', phone: '+91 98450 11227', status: 'Active' },
    { id: 'T28', name: 'Kiran Bhat', title: 'Mr.', subject: 'cs', subjects: ['cs'], classTeacher: '', exp: 4, qual: 'B.C.A., B.Ed.', phone: '+91 98450 11228', status: 'Active' },
    { id: 'T29', name: 'Tejaswini Murthy', title: 'Ms.', subject: 'cs', subjects: ['cs'], classTeacher: '', exp: 8, qual: 'M.Sc. Computer Science, B.Ed.', phone: '+91 98450 11229', status: 'Active' },
    { id: 'T30', name: 'Joseph Dcosta', title: 'Mr.', subject: 'history', subjects: ['history', 'sst', 'geography'], classTeacher: '', exp: 13, qual: 'M.A. History, B.Ed.', phone: '+91 98450 11230', status: 'Active' },
    { id: 'T31', name: 'Padma Srinivasan', title: 'Mrs.', subject: 'evs', subjects: ['evs', 'math'], classTeacher: 'LKG-A', exp: 14, qual: 'B.A., Montessori Diploma', phone: '+91 98450 11231', status: 'Active' },
    { id: 'T32', name: 'Aparna Joshi', title: 'Ms.', subject: 'math', subjects: ['math', 'evs'], classTeacher: '', exp: 5, qual: 'B.Com., Nursery Teacher Training', phone: '+91 98450 11232', status: 'Active' },
    { id: 'T33', name: 'Reshma Sheikh', title: 'Ms.', subject: 'english', subjects: ['english', 'math', 'evs'], classTeacher: 'LKG-B', exp: 7, qual: 'B.A., Montessori Diploma', phone: '+91 98450 11233', status: 'Active' },
    { id: 'T34', name: 'Leela Thomas', title: 'Mrs.', subject: 'english', subjects: ['english', 'math', 'evs'], classTeacher: 'UKG-B', exp: 9, qual: 'B.A., Nursery Teacher Training', phone: '+91 98450 11234', status: 'Active' }
  ];
  // Who teaches what. One teacher takes a subject in a class for the whole week; `*1` is a single guest period.
  const TEACHING = {
    T01: 'VIII-A:math VIII-B:math IX-A:math X-A:math VI-A:math*1 III-A:math*1', T02: 'VIII-A:science VIII-B:science IX-A:science XI-A:physics',
    T03: 'VIII-A:english VIII-B:english VII-A:english X-A:english', T04: 'VIII-A:sst VIII-B:sst IX-A:history IX-A:geography X-A:history',
    T05: 'VI-A:cs VII-A:cs VIII-A:cs VIII-B:cs XI-A:cs XII-A:cs VI-B:cs VII-B:cs', T06: 'IV-A:evs IV-B:evs IV-B:english',
    T07: 'LKG-A:english UKG-A:english I-A:english', T08: 'XI-A:chemistry XI-B:chemistry XII-A:chemistry XII-B:chemistry',
    T09: 'IX-B:science X-B:science XI-A:biology XII-A:biology', T10: 'XI-B:physics XII-A:physics XII-B:physics', T11: 'IV-A:math IV-B:math V-A:math',
    T12: 'IX-B:geography X-A:geography X-B:geography VI-A:sst VI-B:sst', T13: 'XI-A:math XI-B:math XII-A:math XII-B:math',
    T14: 'VI-A:science VII-A:science VI-B:science', T15: 'I-A:evs II-A:evs III-A:evs', T16: 'IX-A:english IX-B:english XI-A:english XII-A:english XI-B:english XII-B:english',
    T17: 'VI-A:math VI-B:math VII-A:math VII-B:math', T18: 'IX-B:math X-B:math V-B:math', T19: 'I-A:math I-B:math II-A:math', T20: 'II-B:math III-A:math III-B:math',
    T21: 'VI-A:english VI-B:english VII-B:english X-B:english', T22: 'I-B:english II-A:english II-B:english', T23: 'III-A:english III-B:english IV-A:english', T24: 'V-A:english V-B:english',
    T25: 'I-B:evs II-B:evs III-B:evs', T26: 'V-A:evs V-B:evs', T27: 'VII-B:science X-A:science XI-B:biology XII-B:biology',
    T28: 'I-A:cs I-B:cs II-A:cs II-B:cs III-A:cs III-B:cs IV-A:cs IV-B:cs', T29: 'IX-A:cs IX-B:cs X-A:cs X-B:cs XI-B:cs XII-B:cs V-A:cs V-B:cs',
    T30: 'VII-A:sst VII-B:sst IX-B:history X-B:history', T31: 'LKG-A:math LKG-A:evs', T32: 'UKG-A:math UKG-A:evs',
    T33: 'LKG-B:english LKG-B:math LKG-B:evs', T34: 'UKG-B:english UKG-B:math UKG-B:evs'
  };
  teachers.forEach(t => { t.classes = [...new Set(TEACHING[t.id].split(' ').map(x => x.split(':')[0]))]; });
  teachers.forEach(t => { t.email = t.name.toLowerCase().replace(/[^a-z]+/g, '.') + '@dynpro.example'; t.full = t.title + ' ' + t.name; });
  const teacherById = Object.fromEntries(teachers.map(t => [t.id, t]));

  // Sections per grade
  const sections = [];
  grades.forEach(g => {
    ['A', 'B'].forEach(s => {
      const id = g.id + '-' + s;
      const ct = teachers.find(t => t.classTeacher === id);
      sections.push({ id, grade: g.id, section: s, room: 'R-' + (100 + g.order * 10 + (s === 'A' ? 1 : 2)), classTeacher: ct ? ct.id : null, strength: 0 });
    });
  });
  // Students – generated per section; VIII-A roster hand-shaped around demo student Aarav
  const students = [];
  let seq = 1;
  sections.forEach(sec => {
    const count = sec.id === 'VIII-A' ? 28 : between(24, 34);
    sec.strength = count;
    for (let i = 0; i < count; i++) {
      const female = rnd() < 0.48;
      const name = pick(female ? firstNamesF : firstNamesM) + ' ' + pick(lastNames);
      const ability = 0.45 + rnd() * 0.5; // underlying ability 0.45 – 0.95
      students.push({
        id: 'STU' + String(seq++).padStart(4, '0'),
        name, gender: female ? 'F' : 'M', grade: sec.grade, section: sec.section, classId: sec.id,
        roll: i + 1, ability,
        attendance: Math.min(99, Math.round(78 + ability * 20 + rnd() * 4)),
        dob: (2026 - (gradeById[sec.grade].num + 6)) + '-' + String(between(1, 12)).padStart(2, '0') + '-' + String(between(1, 28)).padStart(2, '0'),
        parentId: null, feeStatus: 'Paid', house: pick(['Ganga', 'Yamuna', 'Kaveri', 'Narmada'])
      });
    }
  });

  // Demo students (replace roll 1 of VIII-A and roll 1 of IV-B so they live in real rosters)
  function placeDemo(classId, data) {
    const s = students.find(x => x.classId === classId && x.roll === 1);
    const clash = students.find(x => x.id === data.id && x !== s);
    if (clash) clash.id = s.id; // swap ids so demo ids stay unique
    Object.assign(s, data);
    return s;
  }
  const aarav = placeDemo('VIII-A', { id: 'STU0801', name: 'Aarav Sharma', gender: 'M', ability: 0.86, attendance: 94, dob: '2013-06-18', house: 'Kaveri' });
  const diya = placeDemo('IV-B', { id: 'STU0402', name: 'Diya Sharma', gender: 'F', ability: 0.8, attendance: 96, dob: '2017-09-02', house: 'Kaveri' });
  // a few named classmates (used in leaderboards, messages)
  const named = ['Ananya Iyer', 'Kabir Mehta', 'Riya Patel', 'Ishaan Reddy', 'Meera Pillai', 'Rohan Gupta', 'Saanvi Nair', 'Arjun Singh'];
  students.filter(s => s.classId === 'VIII-A' && s.roll > 1).slice(0, named.length).forEach((s, i) => { s.name = named[i]; s.gender = /a$|i$/.test(named[i].split(' ')[0]) ? 'F' : 'M'; });
  students.filter(s => s.classId === 'VIII-A').forEach(s => { /* sort by name for roll numbers */ });
  const viiiA = students.filter(s => s.classId === 'VIII-A').sort((a, b) => a.name.localeCompare(b.name));
  viiiA.forEach((s, i) => { s.roll = i + 1; });

  const studentById = Object.fromEntries(students.map(s => [s.id, s]));
  academicYears.find(y => y.status === 'Current').students = students.length;

  // Parents (one per family; Sharma family has two children)
  const parents = [{ id: 'P0001', name: 'Rajesh Sharma', relation: 'Father', phone: '+91 99001 22334', email: 'rajesh.sharma@mail.example', occupation: 'Software Architect', children: ['STU0801', 'STU0402'] },
    { id: 'P0002', name: 'Sunita Sharma', relation: 'Mother', phone: '+91 99001 22335', email: 'sunita.sharma@mail.example', occupation: 'Pediatrician', children: ['STU0801', 'STU0402'] }];
  aarav.parentId = 'P0001'; diya.parentId = 'P0001';
  let pseq = 3;
  students.forEach(s => {
    if (s.parentId) return;
    const male = rnd() < 0.6;
    const last = s.name.split(' ').slice(-1)[0];
    const p = { id: 'P' + String(pseq++).padStart(4, '0'), name: pick(male ? firstNamesM : firstNamesF) + ' ' + last, relation: male ? 'Father' : 'Mother', phone: '+91 9' + between(100000000, 999999999), occupation: pick(['Engineer', 'Doctor', 'Business Owner', 'Teacher', 'Banker', 'Architect', 'Civil Servant', 'Consultant', 'Lawyer', 'Designer']), children: [s.id] };
    p.email = p.name.toLowerCase().replace(/[^a-z]+/g, '.') + '@mail.example';
    s.parentId = p.id;
    parents.push(p);
  });
  const parentById = Object.fromEntries(parents.map(p => [p.id, p]));

  const admin = { id: 'A01', name: 'Vikram Malhotra', title: 'Mr.', role: 'School Administrator', email: 'vikram.malhotra@dynpro.example', phone: '+91 98450 10001' };

  /* ------------------------- Academic records ------------------------- */
  const assessments = [
    { id: 'UT1', name: 'Unit Test 1', max: 25, month: 'Jun' },
    { id: 'UT2', name: 'Unit Test 2', max: 25, month: 'Aug' },
    { id: 'HY', name: 'Half-Yearly', max: 80, month: 'Sep' },
    { id: 'ASG', name: 'Assignments', max: 20, month: 'Ongoing' },
    { id: 'UT3', name: 'Unit Test 3', max: 25, month: 'Nov' }
  ];

  // Subject offsets so every student has a believable profile
  const subjectBias = { math: 0, science: 0.03, english: -0.02, sst: -0.05, cs: 0.05, evs: 0.04, history: -0.04, geography: -0.02, physics: -0.03, chemistry: -0.02, biology: 0.02 };
  const aaravBias = { math: 0.02, science: 0.07, english: -0.04, sst: -0.11, cs: 0.1 };
  const diyaBias = { english: 0.1, math: -0.06, evs: 0.12, cs: 0.05 };

  function makeMarks(s) {
    const r = seeded(parseInt(s.id.replace(/\D/g, ''), 10) * 97 + 13);
    const marks = {};
    gradeSubjects(s.grade).forEach(sub => {
      const bias = s.id === 'STU0801' ? (aaravBias[sub] || 0) : s.id === 'STU0402' ? (diyaBias[sub] || 0) : (subjectBias[sub] || 0) + (r() - 0.5) * 0.16;
      marks[sub] = {};
      assessments.forEach((a, ai) => {
        const trend = s.id === 'STU0801' ? ai * 0.012 : (r() - 0.45) * 0.04 * ai;
        const p = Math.max(0.3, Math.min(0.99, s.ability + bias + trend + (r() - 0.5) * 0.08));
        marks[sub][a.id] = Math.round(p * a.max * 2) / 2;
      });
    });
    return marks;
  }
  students.forEach(s => { s.marks = makeMarks(s); });

  function pct(s, sub) {
    const m = s.marks[sub]; if (!m) return 0;
    let got = 0, max = 0;
    assessments.forEach(a => { got += m[a.id]; max += a.max; });
    return Math.round(got / max * 1000) / 10;
  }
  function overall(s) {
    const subs = Object.keys(s.marks);
    return Math.round(subs.reduce((t, k) => t + pct(s, k), 0) / subs.length * 10) / 10;
  }
  function letter(p) {
    return p >= 91 ? 'A1' : p >= 81 ? 'A2' : p >= 71 ? 'B1' : p >= 61 ? 'B2' : p >= 51 ? 'C1' : p >= 41 ? 'C2' : p >= 33 ? 'D' : 'E';
  }

  // Daily attendance (school days, last ~3 months) for demo children
  function makeDaily(id, absentDays, lateDays) {
    const days = [];
    const end = new Date('2026-12-14');
    const d = new Date('2026-09-01');
    let n = 0;
    while (d <= end) {
      const wd = d.getDay();
      const iso = d.toISOString().slice(0, 10);
      if (wd !== 0) {
        const holiday = ['2026-10-02', '2026-10-20', '2026-10-21', '2026-11-08', '2026-11-09', '2026-11-24'].includes(iso) || (wd === 6 && (d.getDate() <= 7 || (d.getDate() > 14 && d.getDate() <= 21)));
        let status = holiday ? 'H' : 'P';
        if (!holiday) { n++; if (absentDays.includes(n)) status = 'A'; else if (lateDays.includes(n)) status = 'L'; }
        days.push({ date: iso, status });
      }
      d.setDate(d.getDate() + 1);
    }
    return days;
  }
  const dailyAttendance = {
    STU0801: makeDaily('STU0801', [9, 23, 24, 51, 66], [15, 40]),
    STU0402: makeDaily('STU0402', [31, 32, 58], [12])
  };
  const monthlyAttendance = {
    STU0801: [{ m: 'Apr', v: 96 }, { m: 'May', v: 100 }, { m: 'Jun', v: 92 }, { m: 'Jul', v: 95 }, { m: 'Aug', v: 91 }, { m: 'Sep', v: 96 }, { m: 'Oct', v: 92 }, { m: 'Nov', v: 94 }, { m: 'Dec', v: 95 }],
    STU0402: [{ m: 'Apr', v: 100 }, { m: 'May', v: 100 }, { m: 'Jun', v: 96 }, { m: 'Jul', v: 98 }, { m: 'Aug', v: 95 }, { m: 'Sep', v: 96 }, { m: 'Oct', v: 92 }, { m: 'Nov', v: 96 }, { m: 'Dec', v: 100 }]
  };

  // Weekly learning activity (last 12 weeks)
  const weeks = ['Sep 21', 'Sep 28', 'Oct 5', 'Oct 12', 'Oct 19', 'Oct 26', 'Nov 2', 'Nov 9', 'Nov 16', 'Nov 23', 'Nov 30', 'Dec 7'];
  const weeklyActivity = {
    STU0801: { minutes: [180, 205, 190, 240, 150, 220, 260, 245, 270, 255, 290, 310], skills: [3, 4, 3, 5, 2, 4, 6, 5, 6, 5, 7, 8], score: [74, 76, 75, 79, 77, 80, 82, 81, 84, 85, 86, 88] },
    STU0402: { minutes: [120, 130, 140, 125, 90, 150, 160, 155, 170, 165, 175, 180], skills: [4, 5, 5, 4, 3, 6, 6, 7, 7, 6, 8, 8], score: [78, 80, 79, 82, 81, 83, 85, 84, 86, 88, 87, 90] }
  };

  // Learning outcomes for VIII (NCERT-aligned), mastery % for Aarav & class avg
  const learningOutcomes = [
    { code: 'M8.LO1', subject: 'math', text: 'Generalises properties of addition, subtraction, multiplication and division of rational numbers', mastery: 92, cls: 78 },
    { code: 'M8.LO2', subject: 'math', text: 'Solves problems related to linear equations in one variable', mastery: 85, cls: 72 },
    { code: 'M8.LO3', subject: 'math', text: 'Finds squares, cubes, square roots and cube roots using different methods', mastery: 88, cls: 70 },
    { code: 'M8.LO4', subject: 'math', text: 'Solves problems on percentage, profit & loss, discount and compound interest', mastery: 64, cls: 61 },
    { code: 'M8.LO5', subject: 'math', text: 'Represents and interprets data using bar graphs and pie charts', mastery: 81, cls: 76 },
    { code: 'S8.LO1', subject: 'science', text: 'Differentiates materials, organisms and processes on the basis of properties', mastery: 94, cls: 74 },
    { code: 'S8.LO2', subject: 'science', text: 'Explains structure and function of cells, tissues and organelles', mastery: 96, cls: 77 },
    { code: 'S8.LO3', subject: 'science', text: 'Relates force, pressure and friction to everyday phenomena', mastery: 82, cls: 69 },
    { code: 'S8.LO4', subject: 'science', text: 'Conducts simple investigations to seek answers to queries', mastery: 90, cls: 71 },
    { code: 'E8.LO1', subject: 'english', text: 'Reads textual and non-textual materials with comprehension', mastery: 84, cls: 75 },
    { code: 'E8.LO2', subject: 'english', text: 'Uses grammatical structures appropriately in writing', mastery: 72, cls: 70 },
    { code: 'E8.LO3', subject: 'english', text: 'Writes formal letters, notices and reports for different purposes', mastery: 69, cls: 66 },
    { code: 'SS8.LO1', subject: 'sst', text: 'Explains the colonial administration and its impact on Indian society', mastery: 66, cls: 68 },
    { code: 'SS8.LO2', subject: 'sst', text: 'Locates resources on the map and explains their distribution', mastery: 58, cls: 64 },
    { code: 'SS8.LO3', subject: 'sst', text: 'Describes the features of the Indian Constitution', mastery: 74, cls: 70 },
    { code: 'CS8.LO1', subject: 'cs', text: 'Writes simple programs using variables, loops and conditions', mastery: 97, cls: 73 },
    { code: 'CS8.LO2', subject: 'cs', text: 'Creates web pages using basic HTML tags', mastery: 93, cls: 79 }
  ];
  const learningOutcomesIV = [
    { code: 'M4.LO1', subject: 'math', text: 'Multiplies 2 and 3 digit numbers', mastery: 76, cls: 74 },
    { code: 'M4.LO2', subject: 'math', text: 'Explains the meaning of halves and quarters', mastery: 71, cls: 69 },
    { code: 'M4.LO3', subject: 'math', text: 'Measures length, weight and volume using standard units', mastery: 80, cls: 72 },
    { code: 'E4.LO1', subject: 'english', text: 'Reads stories and poems aloud with expression', mastery: 95, cls: 78 },
    { code: 'E4.LO2', subject: 'english', text: 'Writes short paragraphs using new vocabulary', mastery: 88, cls: 73 },
    { code: 'EVS4.LO1', subject: 'evs', text: 'Explains the interdependence of animals and plants', mastery: 94, cls: 79 },
    { code: 'EVS4.LO2', subject: 'evs', text: 'Describes changes in family and community over time', mastery: 90, cls: 76 },
    { code: 'CS4.LO1', subject: 'cs', text: 'Uses a paint program to draw and colour shapes', mastery: 86, cls: 80 }
  ];

  // Timetable
  const periods = [
    { no: 1, time: '08:00 – 08:40' }, { no: 2, time: '08:40 – 09:20' }, { no: 3, time: '09:20 – 10:00' },
    { no: 'Break', time: '10:00 – 10:20' }, { no: 4, time: '10:20 – 11:00' }, { no: 5, time: '11:00 – 11:40' },
    { no: 6, time: '11:40 – 12:20' }, { no: 'Lunch', time: '12:20 – 13:00' }, { no: 7, time: '13:00 – 13:40' }, { no: 8, time: '13:40 – 14:20' }
  ];
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  // Lessons a week for each subject. The rest of the 44 periods are games, library and the arts.
  const WEEKLY = [
    [0, { english: 11, math: 11, evs: 11 }], [5, { english: 11, math: 11, evs: 11, cs: 4 }], [8, { math: 8, science: 9, english: 9, sst: 8, cs: 4 }],
    [10, { math: 8, science: 9, english: 7, history: 5, geography: 5, cs: 4 }], [12, { physics: 7, chemistry: 7, biology: 7, math: 8, english: 5, cs: 4 }]
  ];
  const weekly = gid => WEEKLY.find(w => gradeById[gid].num <= w[0])[1];
  const EXTRAS = ['Games', 'Library', 'Art', 'Music', 'Yoga'];
  /* Builds every class's week together, so that no teacher has two classes in one period.
     jobs: [{ cls, subject, teacher, n }]. A lesson always fits while no class or teacher has more than 44. */
  function buildTimetables(classIds, jobs) {
    const r = seeded(44), slots = days.flatMap((d, di) => Array.from({ length: d === 'Sat' ? 4 : 8 }, (_, p) => ({ di, p }))), N = slots.length;
    const cls = {}, tch = {}; classIds.forEach(c => { cls[c] = Array(N).fill(null); }); jobs.forEach(j => { tch[j.teacher] = tch[j.teacher] || Array(N).fill(null); });
    const onDay = (row, s, ok) => { let n = 0; for (let i = 0; i < N; i++) if (i !== s && row[i] && slots[i].di === slots[s].di && ok(row[i])) n++; return n; };
    const put = (l, s) => { cls[l.cls][s] = l; tch[l.teacher][s] = l; }, take = (l, s) => { cls[l.cls][s] = null; tch[l.teacher][s] = null; };
    // Lower is better: spread a subject and a teacher's lessons over the week, and keep free periods late in the day
    const cost = (l, s) => 4 * onDay(cls[l.cls], s, x => x.subject === l.subject) + 0.6 * onDay(tch[l.teacher], s, () => true) + slots[s].p * 0.1;
    const lessons = jobs.flatMap(j => Array.from({ length: j.n }, (_, i) => ({ cls: j.cls, subject: j.subject, teacher: j.teacher, k: i + r() }))).sort((a, b) => a.k - b.k);
    lessons.forEach(l => {
      const c = cls[l.cls], t = tch[l.teacher]; let best = -1, low = Infinity;
      for (let s = 0; s < N; s++) if (!c[s] && !t[s]) { const x = cost(l, s); if (x < low) { low = x; best = s; } }
      if (best < 0) { // no shared free period: swap lessons between two periods until one opens
        const a = c.indexOf(null), b = t.indexOf(null); let x = t[a], from = a, to = b, byClass = true; const chain = [];
        while (x) { chain.push([x, from, to]); x = byClass ? cls[x.cls][to] : tch[x.teacher][to]; byClass = !byClass; [from, to] = [to, from]; }
        chain.forEach(m => take(m[0], m[1])); chain.forEach(m => put(m[0], m[2])); best = a;
      }
      put(l, best);
    });
    // Tidy up: swap two periods of a class when both teachers are free and the week gets more even
    for (let pass = 0; pass < 3; pass++) classIds.forEach(id => { const c = cls[id]; for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) {
      const x = c[a], y = c[b]; if ((!x && !y) || (x && y && x.subject === y.subject)) continue;
      if ((x && tch[x.teacher][b] && tch[x.teacher][b] !== y) || (y && tch[y.teacher][a] && tch[y.teacher][a] !== x)) continue;
      const score = (i, j) => (x ? cost(x, i) : 0) + (y ? cost(y, j) : 0), was = score(a, b);
      if (x) take(x, a); if (y) take(y, b); if (x) put(x, b); if (y) put(y, a);
      if (score(b, a) >= was - 0.001) { if (x) take(x, b); if (y) take(y, a); if (x) put(x, a); if (y) put(y, b); }
    } });
    const out = {};
    classIds.forEach((id, ci) => { let e = ci; out[id] = Object.fromEntries(days.map(d => [d, []])); cls[id].forEach((l, s) => out[id][days[slots[s].di]].push(l ? { subject: l.subject, teacher: l.teacher } : { subject: EXTRAS[e++ % EXTRAS.length], teacher: null })); while (out[id].Sat.length < 8) out[id].Sat.push(null); });
    return out;
  }
  const jobs = Object.entries(TEACHING).flatMap(([teacher, l]) => l.split(' ').map(x => { const [, cls, subject, n] = x.match(/^(.+):(\w+?)(?:\*(\d+))?$/); return { cls, subject, teacher, n: +n || 0 }; }));
  jobs.filter(j => !j.n).forEach(j => { j.n = weekly(j.cls.split('-')[0])[j.subject] - jobs.filter(x => x !== j && x.cls === j.cls && x.subject === j.subject).reduce((n, x) => n + x.n, 0); });
  const timetables = buildTimetables(sections.map(s => s.id), jobs);

  // Assignments (shared by teacher, student & parent portals)
  const assignments = [
    { id: 'ASG101', title: 'Linear Equations – Word Problems', subject: 'math', classId: 'VIII-A', teacher: 'T01', chapter: 'Linear Equations in One Variable', assigned: '2026-12-08', due: '2026-12-16', points: 20, type: 'Worksheet', target: 'Whole class', instructions: 'Solve the 10 word problems. Show every step: form the equation, transpose, and verify your answer.', status: 'Open' },
    { id: 'ASG102', title: 'Cell Organelles Concept Map', subject: 'science', classId: 'VIII-A', teacher: 'T02', chapter: 'Cell — Structure and Functions', assigned: '2026-12-05', due: '2026-12-12', points: 15, type: 'Project', target: 'Whole class', instructions: 'Create a labelled concept map showing all cell organelles and their functions. Use the 3D plant cell model for reference.', status: 'Closed' },
    { id: 'ASG103', title: 'Letter to the Editor – Water Conservation', subject: 'english', classId: 'VIII-A', teacher: 'T03', chapter: 'Formal Writing', assigned: '2026-12-10', due: '2026-12-18', points: 10, type: 'Writing', target: 'Whole class', instructions: 'Write a formal letter (150–200 words) to the editor of a newspaper about water conservation in your city.', status: 'Open' },
    { id: 'ASG104', title: 'Map Work – Distribution of Resources', subject: 'sst', classId: 'VIII-A', teacher: 'T04', chapter: 'Resources', assigned: '2026-12-02', due: '2026-12-09', points: 10, type: 'Map Work', target: 'Whole class', instructions: 'Mark the major mineral and energy resources on the outline map of India.', status: 'Closed' },
    { id: 'ASG105', title: 'Python Loops – Pattern Programs', subject: 'cs', classId: 'VIII-A', teacher: 'T05', chapter: 'Python Basics', assigned: '2026-12-11', due: '2026-12-20', points: 20, type: 'Coding', target: 'Whole class', instructions: 'Write programs to print 4 number and star patterns using nested loops.', status: 'Open' },
    { id: 'ASG106', title: 'Squares & Square Roots – Practice Set', subject: 'math', classId: 'VIII-B', teacher: 'T01', chapter: 'Squares and Square Roots', assigned: '2026-12-09', due: '2026-12-15', points: 15, type: 'Worksheet', target: 'Whole class', instructions: 'Complete exercise 5.3 and 5.4 questions in the practice set.', status: 'Open' },
    { id: 'ASG107', title: 'Rational Numbers – Remedial Set', subject: 'math', classId: 'VIII-A', teacher: 'T01', chapter: 'Rational Numbers', assigned: '2026-12-01', due: '2026-12-07', points: 10, type: 'Worksheet', target: 'Group: Needs Support', instructions: 'Focused practice on additive and multiplicative inverses.', status: 'Closed' },
    { id: 'ASG108', title: 'Polynomials – Zeroes & Coefficients', subject: 'math', classId: 'IX-A', teacher: 'T01', chapter: 'Polynomials', assigned: '2026-12-10', due: '2026-12-17', points: 20, type: 'Worksheet', target: 'Whole class', instructions: 'Find zeroes of the given polynomials and verify the relationship with coefficients.', status: 'Open' },
    { id: 'ASG201', title: 'My Favourite Animal – Drawing & 5 Sentences', subject: 'english', classId: 'IV-B', teacher: 'T06', chapter: 'Noses', assigned: '2026-12-09', due: '2026-12-15', points: 10, type: 'Creative', target: 'Whole class', instructions: 'Draw your favourite animal and write five sentences about it.', status: 'Open' },
    { id: 'ASG202', title: 'Halves and Quarters – Fold & Colour', subject: 'math', classId: 'IV-B', teacher: 'T11', chapter: 'Halves and Quarters', assigned: '2026-12-04', due: '2026-12-10', points: 10, type: 'Activity', target: 'Whole class', instructions: 'Fold paper shapes into halves and quarters and colour one part. Paste in your notebook.', status: 'Closed' },
    { id: 'ASG203', title: 'Honeybee Fact Sheet', subject: 'evs', classId: 'IV-B', teacher: 'T06', chapter: 'Anita and the Honeybees', assigned: '2026-12-11', due: '2026-12-19', points: 10, type: 'Project', target: 'Whole class', instructions: 'Collect 5 interesting facts about honeybees with pictures.', status: 'Open' }
  ];
  // Submissions per assignment
  const submissions = {};
  assignments.forEach(a => {
    const roster = students.filter(s => s.classId === a.classId);
    const r = seeded(parseInt(a.id.replace(/\D/g, ''), 10) * 31);
    submissions[a.id] = roster.map(s => {
      let status, score = null, submittedOn = null;
      if (a.status === 'Closed') {
        status = r() < 0.92 ? 'Graded' : 'Missing';
        if (status === 'Graded') { score = Math.max(3, Math.round((s.ability + (r() - 0.5) * 0.15) * a.points)); submittedOn = a.due; }
      } else {
        const x = r();
        status = x < 0.45 ? 'Submitted' : x < 0.55 ? 'Late' : 'Pending';
        if (status !== 'Pending') submittedOn = '2026-12-1' + Math.floor(r() * 4);
      }
      return { studentId: s.id, status, score: score === null ? null : Math.min(a.points, score), submittedOn, feedback: status === 'Graded' ? pick(['Well done!', 'Good effort – check step 3.', 'Excellent presentation.', 'Revise the concept of inverses.', 'Neat and accurate work.'], r) : '' };
    });
  });
  // Shape demo students' submissions
  function setSub(aid, sid, o) { const x = submissions[aid].find(z => z.studentId === sid); if (x) Object.assign(x, o); }
  setSub('ASG101', 'STU0801', { status: 'Pending', submittedOn: null });
  setSub('ASG102', 'STU0801', { status: 'Graded', score: 15, submittedOn: '2026-12-11', feedback: 'Outstanding concept map – very detailed!' });
  setSub('ASG103', 'STU0801', { status: 'Pending', submittedOn: null });
  setSub('ASG104', 'STU0801', { status: 'Graded', score: 7, submittedOn: '2026-12-09', feedback: 'Mark the coal belts more carefully.' });
  setSub('ASG105', 'STU0801', { status: 'Submitted', submittedOn: '2026-12-13' });
  setSub('ASG107', 'STU0801', { status: 'Graded', score: 10, submittedOn: '2026-12-06', feedback: 'Perfect score!' });
  setSub('ASG201', 'STU0402', { status: 'Submitted', submittedOn: '2026-12-12' });
  setSub('ASG202', 'STU0402', { status: 'Graded', score: 9, submittedOn: '2026-12-10', feedback: 'Beautiful colouring, Diya! ⭐' });
  setSub('ASG203', 'STU0402', { status: 'Pending', submittedOn: null });

  // Quizzes / assessments
  const quizzes = [
    { id: 'QZ01', title: 'Rational Numbers – Chapter Quiz', subject: 'math', classId: 'VIII-A', teacher: 'T01', date: '2026-12-17', duration: 15, questions: ['m8-rn-1', 'm8-rn-2', 'm8-rn-3'], status: 'Scheduled', avg: null },
    { id: 'QZ02', title: 'Cell Structure – Quick Check', subject: 'science', classId: 'VIII-A', teacher: 'T02', date: '2026-12-10', duration: 10, questions: ['s8-cell-1', 's8-cell-2'], status: 'Completed', avg: 81 },
    { id: 'QZ03', title: 'Force & Pressure – Weekly Test', subject: 'science', classId: 'VIII-A', teacher: 'T02', date: '2026-12-14', duration: 20, questions: ['s8-fp-1', 's8-fp-2'], status: 'Live', avg: null },
    { id: 'QZ04', title: 'Linear Equations – Mastery Check', subject: 'math', classId: 'VIII-A', teacher: 'T01', date: '2026-12-03', duration: 15, questions: ['m8-le-1', 'm8-le-2'], status: 'Completed', avg: 76 },
    { id: 'QZ05', title: 'Squares & Roots – Speed Round', subject: 'math', classId: 'VIII-B', teacher: 'T01', date: '2026-12-12', duration: 10, questions: ['m8-sq-1', 'm8-sq-2'], status: 'Completed', avg: 72 },
    { id: 'QZ06', title: 'Multiplication Fun Quiz', subject: 'math', classId: 'IV-B', teacher: 'T11', date: '2026-12-16', duration: 10, questions: ['m4-mul-1'], status: 'Scheduled', avg: null }
  ];
  const quizResults = { STU0801: { QZ02: 95, QZ04: 88 }, STU0402: {} };

  // Examinations
  const exams = [
    { id: 'EX01', name: 'Unit Test 3', type: 'Unit Test', grades: 'I – XII', start: '2026-11-17', end: '2026-11-22', status: 'Results Published', maxMarks: 25 },
    { id: 'EX02', name: 'Pre-Board 1', type: 'Board Preparation', grades: 'X, XII', start: '2026-12-21', end: '2027-01-02', status: 'Scheduled', maxMarks: 80 },
    { id: 'EX03', name: 'Annual Examination', type: 'Term End', grades: 'I – IX, XI', start: '2027-02-22', end: '2027-03-08', status: 'Planning', maxMarks: 80 },
    { id: 'EX04', name: 'Half-Yearly Examination', type: 'Term End', grades: 'I – XII', start: '2026-09-14', end: '2026-09-26', status: 'Results Published', maxMarks: 80 },
    { id: 'EX05', name: 'Olympiad Qualifier (Maths & Science)', type: 'Competitive', grades: 'VI – X', start: '2027-01-10', end: '2027-01-10', status: 'Registration Open', maxMarks: 50 }
  ];
  const examSchedule = {
    EX02: [
      { date: '2026-12-21', day: 'Mon', subject: 'English', grade: 'X', time: '09:00 – 12:00', room: 'Hall A' },
      { date: '2026-12-23', day: 'Wed', subject: 'Mathematics', grade: 'X', time: '09:00 – 12:00', room: 'Hall A' },
      { date: '2026-12-26', day: 'Sat', subject: 'Science', grade: 'X', time: '09:00 – 12:00', room: 'Hall A' },
      { date: '2026-12-21', day: 'Mon', subject: 'Physics', grade: 'XII', time: '09:00 – 12:00', room: 'Hall B' },
      { date: '2026-12-24', day: 'Thu', subject: 'Chemistry', grade: 'XII', time: '09:00 – 12:00', room: 'Hall B' },
      { date: '2026-12-29', day: 'Tue', subject: 'Mathematics', grade: 'XII', time: '09:00 – 12:00', room: 'Hall B' },
      { date: '2027-01-02', day: 'Sat', subject: 'Biology / CS', grade: 'XII', time: '09:00 – 12:00', room: 'Hall B' }
    ]
  };

  // Date sheet of an exam: the stored one, or one paper every second day, never on a Sunday
  function dateSheet(e) {
    if (examSchedule[e.id]) return examSchedule[e.id];
    const d = new Date(e.start + 'T00:00'), pad = n => String(n).padStart(2, '0');
    return ['English', 'Mathematics', 'Science', 'Social Science', 'Second Language', 'Computer Science'].map(subject => {
      if (d.getDay() === 0) d.setDate(d.getDate() + 1);
      const r = { date: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()], subject, grade: e.grades, time: '09:00 – 11:30', room: 'Classrooms' };
      d.setDate(d.getDate() + 2); return r;
    });
  }

  // Fee records
  const feeByBand = { 'Pre-Primary': 68000, 'Primary': 84000, 'Middle': 96000, 'Secondary': 108000, 'Senior Secondary': 124000 };
  const fees = students.map(s => {
    const annual = feeByBand[gradeById[s.grade].band];
    const r = seeded(parseInt(s.id.replace(/\D/g, ''), 10) * 7 + 1);
    const q = annual / 4;
    const x = r();
    let paidQ = x < 0.78 ? 3 : x < 0.92 ? 2 : 1;
    if (s.id === 'STU0801') paidQ = 3;
    if (s.id === 'STU0402') paidQ = 2;
    const paid = q * paidQ;
    const status = paidQ === 3 ? 'Paid' : paidQ === 2 ? 'Due' : 'Overdue';
    s.feeStatus = status;
    return { studentId: s.id, annual, paid, due: annual - paid - (paidQ === 3 ? q : 0), status, installments: [1, 2, 3, 4].map(i => ({ q: 'Q' + i, amount: q, status: i <= paidQ ? 'Paid' : i === 4 ? 'Upcoming' : (status === 'Overdue' && i === 2 ? 'Overdue' : 'Due'), date: ['2026-04-10', '2026-07-10', '2026-10-10', '2027-01-10'][i - 1] })) };
  });
  // Q4 is upcoming, not due
  fees.forEach(f => { f.due = f.installments.filter(i => i.status === 'Due' || i.status === 'Overdue').reduce((t, i) => t + i.amount, 0); });

  // Announcements
  const announcements = [
    { id: 'AN01', title: 'Annual Day Celebrations – 20 December', body: 'Our Annual Day "Kaleidoscope 2026" will be held on Saturday, 20 December at 4:00 PM in the school auditorium. Parents are cordially invited. Students participating in performances must report by 2:30 PM.', author: 'Dr. Meera Iyer', role: 'Principal', date: '2026-12-12', audience: 'All', category: 'Event', pinned: true },
    { id: 'AN02', title: 'Pre-Board 1 Schedule Released for Classes X & XII', body: 'The Pre-Board 1 examination will commence on 21 December. The detailed date sheet is available under Examinations. Admit cards will be issued on 18 December.', author: 'Vikram Rao', role: 'Administrator', date: '2026-12-10', audience: 'Classes X, XII', category: 'Exam', pinned: false },
    { id: 'AN03', title: 'Science Exhibition – Register Your Projects', body: 'Students of Classes VI–X can register for the inter-house Science Exhibition by 18 December. Themes: Sustainable Cities, Health Tech and Space Exploration.', author: 'Rahul Menon', role: 'Teacher', date: '2026-12-09', audience: 'Classes VI – X', category: 'Academic', pinned: false },
    { id: 'AN04', title: 'Winter Uniform from 15 December', body: 'All students are required to wear the winter uniform (navy blazer and grey trousers/skirt) from Monday, 15 December.', author: 'Vikram Rao', role: 'Administrator', date: '2026-12-08', audience: 'All', category: 'General', pinned: false },
    { id: 'AN05', title: 'VIII-A: Maths Quiz on Rational Numbers', body: 'A 15-minute online quiz on Rational Numbers will be conducted on 17 December. Practise the skills M8.1.1 to M8.1.3 in the Learning Centre.', author: 'Priya Nair', role: 'Teacher', date: '2026-12-11', audience: 'VIII-A', category: 'Academic', pinned: false },
    { id: 'AN06', title: 'Story-Telling Week for Primary Classes', body: 'Classes I–V will celebrate Story-Telling Week from 15 to 19 December. Children may bring their favourite storybook to share.', author: 'Anjali Desai', role: 'Teacher', date: '2026-12-07', audience: 'Classes I – V', category: 'Event', pinned: false },
    { id: 'AN07', title: 'Q4 Fee Payment Window Opens', body: 'The Q4 fee instalment can be paid from 1 January to 10 January 2027. A late fee applies after the due date.', author: 'Accounts Office', role: 'Administrator', date: '2026-12-05', audience: 'Parents', category: 'Fees', pinned: false }
  ];

  const notifications = {
    student: [
      { id: 'N1', icon: 'clipboard', title: 'New assignment: Python Loops – Pattern Programs', time: '2026-12-11T10:30', read: false, link: 'assignments', type: 'Assignment' },
      { id: 'N2', icon: 'award', title: 'You earned the "Science Star" badge!', time: '2026-12-11T16:05', read: false, link: 'gamification', type: 'Achievement' },
      { id: 'N3', icon: 'check-circle', title: 'Cell Organelles Concept Map graded: 15/15', time: '2026-12-12T09:12', read: false, link: 'assignments', type: 'Grade' },
      { id: 'N4', icon: 'calendar', title: 'Quiz tomorrow: Rational Numbers – Chapter Quiz', time: '2026-12-13T18:00', read: true, link: 'assessments', type: 'Reminder' },
      { id: 'N5', icon: 'megaphone', title: 'Annual Day Celebrations – 20 December', time: '2026-12-12T08:00', read: true, link: 'announcements', type: 'Announcement' }
    ],
    teacher: [
      { id: 'N1', icon: 'inbox', title: '12 new submissions for Linear Equations – Word Problems', time: '2026-12-13T19:20', read: false, link: 'assignments', type: 'Submission' },
      { id: 'N2', icon: 'message', title: 'New message from Rajesh Sharma (parent of Aarav)', time: '2026-12-13T08:45', read: false, link: 'messages', type: 'Message' },
      { id: 'N3', icon: 'alert', title: '3 students in VIII-A below 60% in Comparing Quantities', time: '2026-12-12T14:10', read: false, link: 'mastery', type: 'Insight' },
      { id: 'N4', icon: 'calendar', title: 'Department meeting on Tuesday at 2:30 PM', time: '2026-12-11T11:00', read: true, link: 'announcements', type: 'Reminder' }
    ],
    parent: [
      { id: 'N1', icon: 'alert', title: 'Aarav has 2 assignments due this week', time: '2026-12-14T07:00', read: false, link: 'assignments', type: 'Reminder' },
      { id: 'N2', icon: 'check-circle', title: 'Diya scored 9/10 in Halves and Quarters activity', time: '2026-12-10T15:30', read: false, link: 'child-overview', type: 'Grade' },
      { id: 'N3', icon: 'message', title: 'Ms. Priya Rao replied to your message', time: '2026-12-13T16:40', read: false, link: 'messages', type: 'Message' },
      { id: 'N4', icon: 'wallet', title: 'Q3 fee due for Diya – ₹21,000', time: '2026-12-01T09:00', read: true, link: 'fees', type: 'Fees' },
      { id: 'N5', icon: 'file', title: 'Weekly progress report is ready', time: '2026-12-13T18:00', read: true, link: 'weekly-report', type: 'Report' }
    ],
    admin: [
      { id: 'N1', icon: 'wallet', title: '47 fee instalments overdue across the school', time: '2026-12-14T08:00', read: false, link: 'fees', type: 'Fees' },
      { id: 'N2', icon: 'users', title: '3 new admission enquiries for 2027-28', time: '2026-12-13T12:20', read: false, link: 'students', type: 'Admissions' },
      { id: 'N3', icon: 'calendar', title: 'Pre-Board 1 date sheet approved', time: '2026-12-10T17:00', read: true, link: 'exams', type: 'Exam' },
      { id: 'N4', icon: 'alert', title: 'Mr. Deepak Shetty on leave – substitute required for X-A', time: '2026-12-14T07:30', read: false, link: 'timetable', type: 'Staff' }
    ]
  };

  const messages = [
    { id: 'TH1', parent: 'P0001', teacher: 'T01', student: 'STU0801', subject: 'Aarav – percentage problems', msgs: [
      { from: 'parent', text: 'Good morning Ms. Rao. Aarav seems to struggle a little with percentage and discount problems. Could you suggest some practice?', time: '2026-12-12T08:40' },
      { from: 'teacher', text: 'Good morning Mr. Sharma. Thank you for reaching out. Aarav is doing very well overall (88% in Maths). For Comparing Quantities, I have assigned the skill set M8.7 in the Learning Centre – 15 minutes a day should help.', time: '2026-12-12T13:15' },
      { from: 'parent', text: 'That is very helpful, thank you. We will make sure he practises daily.', time: '2026-12-13T08:45' },
      { from: 'teacher', text: 'Wonderful. I will share his progress in next week\'s report.', time: '2026-12-13T16:40' }
    ] },
    { id: 'TH2', parent: 'P0001', teacher: 'T06', student: 'STU0402', subject: 'Diya – Story-Telling Week', msgs: [
      { from: 'teacher', text: 'Dear Parent, Diya has been selected to narrate a story during Story-Telling Week. She can choose any story she likes!', time: '2026-12-09T12:00' },
      { from: 'parent', text: 'That is lovely news! She is very excited. She will narrate "The Little Fir Tree".', time: '2026-12-09T19:30' }
    ] },
    { id: 'TH3', parent: 'P0001', teacher: 'T04', student: 'STU0801', subject: 'Map work feedback', msgs: [
      { from: 'teacher', text: 'Aarav\'s map work needs some improvement in marking coal and iron-ore belts. I recommend using the Geography atlas practice in the Digital Library.', time: '2026-12-10T14:00' }
    ] }
  ];

  const teacherFeedback = [
    { student: 'STU0801', teacher: 'T01', subject: 'math', date: '2026-12-12', rating: 5, text: 'Aarav is a confident problem solver and helps peers during group work. Needs a little more practice with percentage applications.' },
    { student: 'STU0801', teacher: 'T02', subject: 'science', date: '2026-12-11', rating: 5, text: 'Exceptional curiosity in the lab. His concept map on cell organelles was the best in the class.' },
    { student: 'STU0801', teacher: 'T03', subject: 'english', date: '2026-12-08', rating: 4, text: 'Reads fluently. Should work on paragraph structure and formal letter conventions.' },
    { student: 'STU0801', teacher: 'T04', subject: 'sst', date: '2026-12-10', rating: 3, text: 'Understands concepts but needs to revise map work and dates regularly.' },
    { student: 'STU0402', teacher: 'T06', subject: 'evs', date: '2026-12-11', rating: 5, text: 'Diya asks wonderful questions about nature. Her honeybee observations were delightful.' },
    { student: 'STU0402', teacher: 'T11', subject: 'math', date: '2026-12-09', rating: 4, text: 'Good progress with multiplication tables. Practising fractions with objects at home will help.' }
  ];

  // Gamification
  const badges = [
    { id: 'b1', name: 'First Steps', desc: 'Complete your first practice skill', icon: '🚀', earned: true },
    { id: 'b2', name: 'Science Star', desc: 'Score 90%+ in 5 science skills', icon: '🔬', earned: true },
    { id: 'b3', name: '7-Day Streak', desc: 'Practise 7 days in a row', icon: '🔥', earned: true },
    { id: 'b4', name: 'Bookworm', desc: 'Read 10 textbook chapters', icon: '📚', earned: true },
    { id: 'b5', name: 'Code Wizard', desc: 'Finish all Python skills', icon: '🧙', earned: true },
    { id: 'b6', name: 'Lab Explorer', desc: 'Run every virtual lab', icon: '⚗️', earned: false },
    { id: 'b7', name: 'Math Master', desc: 'Master 25 maths skills', icon: '🏆', earned: false },
    { id: 'b8', name: 'Perfect Score', desc: 'Score 100% on any quiz', icon: '💯', earned: true },
    { id: 'b9', name: '30-Day Streak', desc: 'Practise 30 days in a row', icon: '⚡', earned: false },
    { id: 'b10', name: 'Space Cadet', desc: 'Explore the 3D solar system', icon: '🪐', earned: false },
    { id: 'b11', name: 'Great Listener', desc: 'Complete 5 listening activities', icon: '🎧', earned: false },
    { id: 'b12', name: 'Helping Hand', desc: 'Receive 3 teacher commendations', icon: '🤝', earned: true }
  ];

  const courses = [
    { id: 'C-M8', title: 'Mathematics – Class VIII', subject: 'math', grade: 'VIII', teacher: 'T01', classes: ['VIII-A', 'VIII-B'], progress: 62, lessons: 48, resources: 36, type: 'Core', desc: 'NCERT-aligned course covering rational numbers, algebra, geometry, mensuration and data handling with skill-based practice.' },
    { id: 'C-S8', title: 'Science – Class VIII', subject: 'science', grade: 'VIII', teacher: 'T02', classes: ['VIII-A', 'VIII-B'], progress: 58, lessons: 52, resources: 41, type: 'Core', desc: 'Explore crops, microorganisms, materials, cells, force, friction, sound and light with 3D models and virtual labs.' },
    { id: 'C-E8', title: 'English – Class VIII', subject: 'english', grade: 'VIII', teacher: 'T03', classes: ['VIII-A', 'VIII-B'], progress: 60, lessons: 40, resources: 29, type: 'Core', desc: 'Honeydew & It So Happened readers with grammar, comprehension and writing skills.' },
    { id: 'C-SS8', title: 'Social Science – Class VIII', subject: 'sst', grade: 'VIII', teacher: 'T04', classes: ['VIII-A', 'VIII-B'], progress: 55, lessons: 44, resources: 33, type: 'Core', desc: 'History, Geography and Social & Political Life with interactive maps and timelines.' },
    { id: 'C-CS8', title: 'Computer Science – Class VIII', subject: 'cs', grade: 'VIII', teacher: 'T05', classes: ['VIII-A', 'VIII-B'], progress: 70, lessons: 24, resources: 18, type: 'Core', desc: 'Networking, HTML and introductory Python programming.' },
    { id: 'C-M9', title: 'Mathematics – Class IX', subject: 'math', grade: 'IX', teacher: 'T01', classes: ['IX-A'], progress: 57, lessons: 50, resources: 38, type: 'Core', desc: 'Number systems, polynomials, coordinate geometry, Euclid\'s geometry and statistics.' },
    { id: 'C-M10', title: 'Mathematics – Class X (Board)', subject: 'math', grade: 'X', teacher: 'T01', classes: ['X-A'], progress: 74, lessons: 56, resources: 52, type: 'Core', desc: 'Board-exam preparation with chapter tests, sample papers and previous year questions.' },
    { id: 'C-P11', title: 'Physics – Class XI', subject: 'physics', grade: 'XI', teacher: 'T10', classes: ['XI-A', 'XI-B'], progress: 51, lessons: 60, resources: 47, type: 'Core', desc: 'Mechanics, thermodynamics, oscillations and waves with simulations.' },
    { id: 'C-EVS4', title: 'EVS – Class IV (Looking Around)', subject: 'evs', grade: 'IV', teacher: 'T06', classes: ['IV-A', 'IV-B'], progress: 64, lessons: 36, resources: 30, type: 'Core', desc: 'Joyful exploration of family, plants, animals, water and travel.' },
    { id: 'C-M4', title: 'Mathematics – Class IV (Math-Magic)', subject: 'math', grade: 'IV', teacher: 'T11', classes: ['IV-A', 'IV-B'], progress: 61, lessons: 42, resources: 34, type: 'Core', desc: 'Hands-on number sense, multiplication, fractions, measurement and patterns.' },
    { id: 'C-ROB', title: 'Robotics & Coding Club', subject: 'cs', grade: 'VI – IX', teacher: 'T05', classes: ['VI-A', 'VII-A', 'VIII-A', 'IX-A'], progress: 45, lessons: 20, resources: 15, type: 'Enrichment', desc: 'Build and program simple robots; introduction to sensors and logic.' },
    { id: 'C-OLY', title: 'Olympiad Mathematics', subject: 'math', grade: 'VI – X', teacher: 'T13', classes: ['VIII-A', 'IX-A', 'X-A'], progress: 38, lessons: 30, resources: 40, type: 'Enrichment', desc: 'Problem-solving strategies for national and international olympiads.' }
  ];

  parents[0].title = 'Mr.';

  window.DB = {
    seeded, school, academicYears, grades, gradeById, isKidGrade, subjects, gradeSubjects,
    teachers, teacherById, sections, students, studentById, parents, parentById, admin,
    assessments, pct, overall, letter, dailyAttendance, monthlyAttendance, weeks, weeklyActivity,
    learningOutcomes, learningOutcomesIV, periods, days, timetables, buildTimetables, weekly, assignments, submissions,
    quizzes, quizResults, exams, examSchedule, dateSheet, fees, announcements, notifications, messages,
    teacherFeedback, badges, courses,
    demo: { aarav: 'STU0801', diya: 'STU0402', teacher: 'T01', parent: 'P0001' }
  };
})();
