/* =========================================================================
   ERP phase 2 sample data: operations-staff personas, admissions CRM,
   exam operations, front office, health, events & facilities, HR lifecycle,
   store & wallets, alumni, settings and approval rules.
   ========================================================================= */
(function () {
  'use strict';
  const X = ERPDB;
  function seeded(n) { let s = n >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  let r = seeded(2027);
  const pick = a => a[Math.floor(r() * a.length)];
  const between = (a, b) => Math.round(a + r() * (b - a));
  const pad = (n, w) => String(n).padStart(w || 2, '0');
  const T = X.TODAY, add = X.addDays;
  const KIDS_F = ['Ananya', 'Ira', 'Saanvi', 'Myra', 'Aadhya', 'Kiara', 'Navya', 'Riya', 'Tara', 'Meera', 'Avni', 'Pari'];
  const KIDS_M = ['Vihaan', 'Arjun', 'Kabir', 'Reyansh', 'Ishaan', 'Dhruv', 'Aditya', 'Rohan', 'Krish', 'Atharv', 'Shaurya', 'Ayaan'];
  const SUR = ['Iyer', 'Nair', 'Kulkarni', 'Hegde', 'Menon', 'Reddy', 'Shetty', 'Agarwal', 'Bose', 'Kapoor', 'Pillai', 'Rao', 'Sharma', 'Desai'];
  const PARENT_M = ['Rahul', 'Vivek', 'Sandeep', 'Arun', 'Karthik', 'Nikhil', 'Sanjay', 'Pradeep'], PARENT_F = ['Priya', 'Neha', 'Divya', 'Anitha', 'Swati', 'Pooja', 'Shruti', 'Kavitha'];
  const byDes = d => X.staff.find(s => s.designation === d);

  /* ------------------------------ Operations-staff personas ------------------------------ */
  const DESKS = {
    accounts: { name: 'Accounts', staff: byDes('Accounts Manager').id, icon: 'wallet', tint: 'indigo' },
    hr: { name: 'HR & Administration', staff: byDes('Office Superintendent').id, icon: 'briefcase', tint: 'teal' },
    admissions: { name: 'Admissions', staff: byDes('Admission Officer').id, icon: 'user', tint: 'pink' },
    front: { name: 'Front Office', staff: byDes('Front Office Executive').id, icon: 'school', tint: 'amber' },
    transport: { name: 'Transport', staff: byDes('Transport Manager').id, icon: 'bus', tint: 'blue' },
    hostel: { name: 'Hostel', staff: byDes('Hostel Warden').id, icon: 'bed', tint: 'violet' },
    library: { name: 'Library', staff: byDes('Librarian').id, icon: 'book', tint: 'teal' },
    stores: { name: 'Stores & Canteen', staff: byDes('Store Keeper').id, icon: 'package', tint: 'amber' },
    health: { name: 'Infirmary', staff: byDes('School Nurse').id, icon: 'heart', tint: 'pink' }
  };

  /* ------------------------------ Admissions CRM ------------------------------ */
  const STAGES = ['Enquiry', 'Campus visit', 'Entrance test', 'Offer made', 'Fee paid'];
  const SOURCES = ['Website', 'Walk-in', 'Parent referral', 'Social media', 'Newspaper ad', 'Education fair'];
  const GRADES = ['LKG', 'UKG', 'I', 'II', 'III', 'V', 'VI', 'VIII', 'IX', 'XI'];
  const leads = [];
  for (let i = 0; i < 46; i++) {
    const g = r() < 0.5; const kid = (g ? pick(KIDS_F) : pick(KIDS_M)) + ' ' + pick(SUR); const sur = kid.split(' ')[1];
    const st = i < 14 ? 0 : i < 24 ? 1 : i < 31 ? 2 : i < 37 ? 3 : i < 42 ? 4 : -1;
    const created = add(T, -between(2, 70));
    leads.push({ id: 'ENQ' + (2401 + i), child: kid, gender: g ? 'F' : 'M', grade: pick(GRADES), parent: (r() < 0.5 ? pick(PARENT_M) : pick(PARENT_F)) + ' ' + sur, phone: '+91 9' + between(100000000, 999999999),
      source: pick(SOURCES), stage: st < 0 ? 'Lost' : STAGES[st], created, next: st >= 0 && st < 4 ? add(T, between(-3, 6)) : null, prevSchool: r() < 0.6 ? pick(['Little Flower School', 'Kendriya Vidyalaya', 'Bishop Cotton', 'National Public School', 'Home schooled', 'Playschool']) : '',
      score: st >= 3 ? between(62, 96) : st === 2 && r() < 0.5 ? between(48, 90) : null, lostReason: st < 0 ? pick(['Fees too high', 'Chose another school', 'Relocating', 'Distance / transport', 'No seat in grade']) : null,
      notes: [{ at: created, text: 'Enquiry received via ' + 'form', by: 'Admission Officer' }], sibling: r() < 0.12 });
  }

  /* ------------------------------ Exam operations ------------------------------ */
  const examRooms = ['R-101', 'R-102', 'R-103', 'R-104', 'R-201', 'R-202', 'R-203', 'R-204', 'Hall A', 'Hall B'].map((id, i) => ({ id, rows: i > 7 ? 10 : 6, cols: i > 7 ? 8 : 5 }));
  const examTerm = { name: 'Pre-board / Term 2 examination', start: '2027-02-15', end: '2027-02-27',
    papers: [['2027-02-15', 'english'], ['2027-02-17', 'math'], ['2027-02-19', 'science'], ['2027-02-22', 'sst'], ['2027-02-24', 'hindi'], ['2027-02-26', 'cs']] };

  /* ------------------------------ Front office ------------------------------ */
  const PURPOSES = ['Meet teacher', 'Fee payment', 'Admission enquiry', 'Vendor delivery', 'Parent–teacher meeting', 'Collect documents', 'Maintenance work', 'Interview'];
  const visitors = [];
  for (let i = 0; i < 18; i++) {
    const inT = 8 * 60 + 20 + i * 17 + between(0, 9); const out = i < 13 ? inT + between(15, 70) : null;
    const pur = pick(PURPOSES);
    visitors.push({ id: 'VIS' + (5100 + i), name: (r() < 0.5 ? pick(PARENT_M) : pick(PARENT_F)) + ' ' + pick(SUR), phone: '+91 9' + between(100000000, 999999999), purpose: pur, meet: pur === 'Meet teacher' || pur === 'Parent–teacher meeting' ? pick(DB.teachers).full : pur === 'Fee payment' ? 'Accounts' : pur === 'Interview' ? 'Principal' : 'Office',
      idType: pick(['Aadhaar', 'Driving licence', 'Company ID', 'Voter ID']), date: T, in: pad(Math.floor(inT / 60)) + ':' + pad(inT % 60), out: out ? pad(Math.floor(out / 60)) + ':' + pad(out % 60) : null, badge: 'V-' + pad(i + 1, 3) });
  }
  const pickupAuth = {};
  DB.students.slice(0, 800).forEach((s, i) => { const p = DB.parentById[s.parentId]; const list = p ? [{ name: p.name, rel: p.relation || 'Parent', phone: p.phone, photo: true }] : []; if (i % 3 === 0) list.push({ name: pick(PARENT_F) + ' ' + (s.name.split(' ')[1] || ''), rel: 'Mother', phone: '+91 9' + between(100000000, 999999999), photo: true }); if (i % 7 === 0) list.push({ name: pick(PARENT_M) + ' ' + pick(SUR), rel: 'Driver (authorised)', phone: '+91 9' + between(100000000, 999999999), photo: false }); pickupAuth[s.id] = list; });
  const earlyPickups = [
    { id: 'EP1', studentId: 'STU0801', by: 'Rajesh Sharma', rel: 'Father', time: '12:30', reason: 'Dental appointment', status: 'Pending' },
    { id: 'EP2', studentId: DB.students[210].id, by: 'Grandfather', rel: 'Not on list', time: '11:15', reason: 'Family emergency', status: 'Pending' },
    { id: 'EP3', studentId: DB.students[95].id, by: 'Mother', rel: 'Mother', time: '10:40', reason: 'Fever', status: 'Released' }
  ];
  const lateComers = DB.students.filter((s, i) => i % 61 === 4).slice(0, 9).map((s, i) => ({ studentId: s.id, date: T, time: '08:' + pad(between(6, 35)), reason: pick(['Traffic', 'Overslept', 'Bus missed', 'Medical', 'Rain']), sms: true }));
  const postal = [
    { id: 'PO1', date: T, type: 'Inward', from: 'CBSE Regional Office, Chennai', to: 'Principal', item: 'Circular: board exam date sheet', status: 'Delivered' },
    { id: 'PO2', date: T, type: 'Inward', from: 'Blue Dart courier', to: 'Accounts', item: 'Bank statement (sealed)', status: 'Pending' },
    { id: 'PO3', date: add(T, -1), type: 'Outward', from: 'Office', to: 'BESCOM', item: 'Meter change request', status: 'Dispatched' }
  ];

  /* ------------------------------ Health ------------------------------ */
  const COMPLAINTS = [['Headache', 'Rest in sick bay 20 min, water'], ['Fever (100.4°F)', 'Paracetamol 500 mg; parent called to pick up'], ['Minor cut on knee', 'Cleaned and dressed'], ['Stomach ache', 'ORS, rest'], ['Sprained ankle (sports)', 'Ice pack, crepe bandage'], ['Nosebleed', 'Pressure applied, rested'], ['Allergic rash', 'Antihistamine as per health record; parent informed'], ['Eye irritation', 'Eye wash']];
  const healthVisits = [];
  for (let i = 0; i < 26; i++) { const c = pick(COMPLAINTS); const s = DB.students[between(0, DB.students.length - 1)]; healthVisits.push({ id: 'HV' + (300 + i), studentId: s.id, date: add(T, -Math.floor(i / 3)), time: pad(between(8, 14)) + ':' + pad(between(0, 59)), complaint: c[0], action: c[1], outcome: /pick up/.test(c[1]) ? 'Sent home' : 'Back to class', parentInformed: /parent/.test(c[1]) || r() < 0.4 }); }
  healthVisits.unshift({ id: 'HV900', studentId: 'STU0801', date: add(T, -6), time: '11:20', complaint: 'Sprained wrist (basketball)', action: 'Ice pack, crepe bandage', outcome: 'Back to class', parentInformed: true });
  const BLOOD = ['O+', 'B+', 'A+', 'AB+', 'O-', 'B-'];
  const healthRecords = {};
  DB.students.forEach((s, i) => { const h = (n => () => { n = (n * 9301 + 49297) % 233280; return n / 233280; })(i + 11); healthRecords[s.id] = { blood: BLOOD[Math.floor(h() * 6)], allergies: h() < 0.07 ? [['Peanuts', 'Dust', 'Penicillin', 'Shellfish', 'Pollen'][Math.floor(h() * 5)]] : [], conditions: h() < 0.04 ? [['Asthma (inhaler in bag)', 'Type 1 diabetes', 'Epilepsy', 'Mild hearing loss'][Math.floor(h() * 4)]] : [], height: 0, weight: 0, vision: h() < 0.12 ? 'Needs glasses' : 'Normal', vaccines: h() < 0.9 ? 'Complete' : 'Due: Td booster' }; });
  healthRecords.STU0801 = { blood: 'B+', allergies: ['Dust'], conditions: [], vision: 'Normal', vaccines: 'Complete' };

  /* ------------------------------ Events & facilities ------------------------------ */
  const holidays = [['2026-12-25', 'Christmas'], ['2027-01-01', 'New Year'], ['2027-01-14', 'Makara Sankranti'], ['2027-01-26', 'Republic Day'], ['2026-12-26', 'Winter break begins'], ['2027-01-02', 'Winter break ends']].map(([date, name]) => ({ date, name }));
  const events = [
    { id: 'EV1', date: '2026-12-18', end: '2026-12-18', title: 'Annual Day dress rehearsal', type: 'Cultural', venue: 'Auditorium', owner: 'Ms. Farah Khan' },
    { id: 'EV2', date: '2026-12-19', end: '2026-12-19', title: 'Annual Day 2026', type: 'Cultural', venue: 'Auditorium', owner: 'Principal' },
    { id: 'EV3', date: '2026-12-16', end: '2026-12-16', title: 'Parent–teacher meeting (VI–VIII)', type: 'Academic', venue: 'Classrooms', owner: 'Vice Principal' },
    { id: 'EV4', date: '2026-12-22', end: '2026-12-22', title: 'Science exhibition', type: 'Academic', venue: 'Hall A', owner: 'Dr. Arvind Pillai' },
    { id: 'EV5', date: '2027-01-08', end: '2027-01-09', title: 'Inter-house sports meet', type: 'Sports', venue: 'Main ground', owner: 'Sports department' },
    { id: 'EV6', date: '2027-01-12', end: '2027-01-12', title: 'Class IX field trip · HAL Aerospace Museum', type: 'Trip', venue: 'Off campus', owner: 'Mr. Manoj Verma' },
    { id: 'EV7', date: '2026-12-15', end: '2026-12-15', title: 'Fire drill', type: 'Safety', venue: 'Whole campus', owner: 'Security' },
    { id: 'EV8', date: '2027-01-20', end: '2027-01-20', title: 'CBSE practical exams begin (XII)', type: 'Exam', venue: 'Labs', owner: 'Exam cell' }
  ];
  const facilities = ['Auditorium', 'AV room', 'Hall A', 'Hall B', 'Physics lab', 'Chemistry lab', 'Computer lab', 'Main ground', 'Indoor court', 'School bus (spare)'];
  const bookings = [
    { id: 'FB1', facility: 'Auditorium', date: '2026-12-18', from: '09:00', to: '14:00', by: 'Ms. Farah Khan', purpose: 'Annual Day rehearsal' },
    { id: 'FB2', facility: 'Auditorium', date: '2026-12-19', from: '16:00', to: '20:30', by: 'Principal', purpose: 'Annual Day' },
    { id: 'FB3', facility: 'AV room', date: '2026-12-14', from: '10:20', to: '11:40', by: 'Ms. Priya Rao', purpose: 'Maths documentary, VIII-A' },
    { id: 'FB4', facility: 'Computer lab', date: '2026-12-15', from: '11:00', to: '12:20', by: 'Ms. Neha Joshi', purpose: 'Coding club' },
    { id: 'FB5', facility: 'Hall A', date: '2026-12-22', from: '08:30', to: '15:00', by: 'Dr. Arvind Pillai', purpose: 'Science exhibition' },
    { id: 'FB6', facility: 'School bus (spare)', date: '2027-01-12', from: '08:00', to: '15:00', by: 'Mr. Manoj Verma', purpose: 'Class IX field trip' }
  ];

  /* ------------------------------ HR lifecycle ------------------------------ */
  const openings = [
    { id: 'JOB1', title: 'PGT Physics', dept: 'Teaching', posted: '2026-11-20', closes: '2026-12-31', status: 'Open' },
    { id: 'JOB2', title: 'PRT English (primary)', dept: 'Teaching', posted: '2026-11-28', closes: '2027-01-10', status: 'Open' },
    { id: 'JOB3', title: 'Accountant', dept: 'Accounts', posted: '2026-12-02', closes: '2026-12-24', status: 'Open' },
    { id: 'JOB4', title: 'Bus Driver', dept: 'Transport', posted: '2026-12-05', closes: '2026-12-20', status: 'Open' }
  ];
  const A_STAGES = ['Applied', 'Shortlisted', 'Interview', 'Demo class', 'Offer', 'Joined'];
  const applicants = [];
  openings.forEach((o, k) => { const n = [9, 12, 7, 5][k]; for (let i = 0; i < n; i++) { const f = r() < 0.55; applicants.push({ id: 'APL' + (k * 20 + i + 1), job: o.id, name: (f ? pick(PARENT_F) : pick(PARENT_M)) + ' ' + pick(SUR), title: f ? 'Ms.' : 'Mr.', exp: between(1, 14), qual: o.dept === 'Teaching' ? pick(['M.Sc., B.Ed.', 'M.A., B.Ed.', 'B.Sc., B.Ed.', 'M.Sc., M.Ed.']) : o.title === 'Accountant' ? pick(['B.Com', 'M.Com', 'B.Com, CA Inter']) : 'Heavy vehicle licence, 8 yrs', stage: o.dept === 'Teaching' ? A_STAGES[i % 5] : ['Applied', 'Shortlisted', 'Interview', 'Offer'][i % 4], applied: add(o.posted, between(1, 14)), rating: between(2, 5) }); } });
  const onboarding = [
    { id: 'ONB1', name: 'Ms. Shruti Kapoor', role: 'TGT Mathematics', joins: '2027-01-04', tasks: { 'Offer letter signed': true, 'Documents verified': true, 'Police verification': false, 'Medical fitness': true, 'Bank & PAN details': false, 'Email & campus login': false, 'ID card': false, 'Induction & POCSO training': false } },
    { id: 'ONB2', name: 'Mr. Karthik Menon', role: 'Lab Assistant (Chemistry)', joins: '2026-12-21', tasks: { 'Offer letter signed': true, 'Documents verified': true, 'Police verification': true, 'Medical fitness': true, 'Bank & PAN details': true, 'Email & campus login': true, 'ID card': false, 'Induction & POCSO training': false } }
  ];
  // Teachers added after the first 57 staff use their own random numbers, so the other sample data stays as it was
  const r2 = seeded(1757), own = f => { const was = r; r = r2; try { f(); } finally { r = was; } }, split = f => { X.staff.slice(0, 57).forEach(f); own(() => X.staff.slice(57).forEach(f)); };
  const appraisals = {}; split(s => { const self = between(3, 5); appraisals[s.id] = { self, hod: r() < 0.8 ? Math.max(2, Math.min(5, self + between(-1, 0))) : null, principal: null, increment: null }; });
  const TRAININGS = ['NEP 2020 & competency-based assessment', 'POCSO & child safeguarding', 'Experiential learning workshop', 'CBSE capacity building: art-integrated learning', 'Digital classroom tools', 'First aid & CPR', 'Inclusive education', 'Classroom management'];
  const training = [];
  split(s => { if (s.type !== 'Teaching') return; const n = between(2, 6); for (let i = 0; i < n; i++) training.push({ staffId: s.id, title: pick(TRAININGS), hours: pick([3, 4, 6, 8, 12]), date: add(T, -between(10, 240)), by: pick(['CBSE COE Bengaluru', 'In-house', 'NCERT DIKSHA (online)', 'Red Cross']) }); });
  const exits = [
    { id: 'EX1', staffId: X.staff.find(s => s.designation === 'Housekeeping Staff').id, resigned: '2026-11-30', lastDay: '2026-12-31', reason: 'Moving to home town', clearance: { Library: true, Stores: true, 'IT assets': true, Accounts: false, 'HR file': false }, status: 'Notice period' },
    { id: 'EX2', staffId: X.staff.find(s => s.teacherId === 'T15').id, resigned: '2026-12-08', lastDay: '2027-03-31', reason: 'Higher studies (M.Ed.)', clearance: { Library: false, Stores: false, 'IT assets': false, Accounts: false, 'HR file': false }, status: 'Notice period' }
  ];
  const issuedAssets = {}; X.staff.forEach((s, i) => { const list = []; if (s.type === 'Teaching' || /Manager|Superintendent|Officer|IT|Accountant|Librarian/.test(s.designation)) list.push({ tag: 'DPC/IT/' + pad(400 + i, 3), name: 'Laptop', since: '2025-06-01' }); if (s.type === 'Teaching') list.push({ tag: 'DPC/LIB/' + pad(100 + i, 3), name: 'Teacher’s handbook set', since: '2026-04-05' }); if (/Driver|Guard/.test(s.designation)) list.push({ tag: 'DPC/UNI/' + pad(i, 3), name: 'Uniform & ID lanyard', since: '2026-04-01' }); issuedAssets[s.id] = list; });

  /* ------------------------------ Store & canteen ------------------------------ */
  const products = [
    ['Uniform', 'Shirt (white, with logo)', 520], ['Uniform', 'Trousers / skirt (grey)', 680], ['Uniform', 'House T-shirt', 340], ['Uniform', 'School tie & belt', 260], ['Uniform', 'Blazer', 1850],
    ['Books', 'Notebook, 200 pages (pack of 6)', 330], ['Books', 'Lab record book', 120], ['Books', 'Geometry box', 160], ['Books', 'Atlas', 450],
    ['Canteen', 'Veg sandwich', 45], ['Canteen', 'Idli vada', 40], ['Canteen', 'Fruit bowl', 50], ['Canteen', 'Masala dosa', 55], ['Canteen', 'Lemon juice', 25], ['Canteen', 'Milk (flavoured)', 30], ['Canteen', 'Veg puff', 30]
  ].map(([cat, name, price], i) => ({ id: 'PR' + pad(i + 1), cat, name, price, stock: cat === 'Canteen' ? null : between(20, 160) }));
  const wallets = {};
  DB.students.forEach((s, i) => { if (i % 3 === 0 || s.id === 'STU0801' || s.id === 'STU0402') wallets[s.id] = { balance: between(40, 900), limit: 150, topups: [] }; });
  wallets.STU0801 = { balance: 385, limit: 150, topups: [{ date: add(T, -12), amount: 500, by: 'Parent (UPI)' }] };
  wallets.STU0402 = { balance: 120, limit: 100, topups: [{ date: add(T, -20), amount: 300, by: 'Parent (UPI)' }] };
  const sales = [];
  for (let i = 0; i < 90; i++) { const p = r() < 0.75 ? products[9 + Math.floor(r() * 7)] : products[Math.floor(r() * 9)]; const ids = Object.keys(wallets); const sid = ids[Math.floor(r() * ids.length)]; sales.push({ id: 'SL' + (7000 + i), date: add(T, -Math.floor(i / 12)), studentId: sid, items: [[p.id, 1]], total: p.price, pay: p.cat === 'Canteen' ? 'Wallet' : pick(['Wallet', 'Cash', 'UPI']) }); }
  sales.push({ id: 'SL7900', date: add(T, -1), studentId: 'STU0801', items: [['PR13', 1], ['PR14', 1]], total: 80, pay: 'Wallet' }, { id: 'SL7901', date: add(T, -2), studentId: 'STU0801', items: [['PR10', 1]], total: 45, pay: 'Wallet' });

  /* ------------------------------ Alumni ------------------------------ */
  const UNIS = ['IISc Bengaluru', 'IIT Madras', 'NIT Surathkal', 'Christ University', 'St. Joseph’s College', 'RV College of Engineering', 'Manipal Academy', 'University of Toronto', 'NUS Singapore', 'Delhi University', 'NLSIU Bengaluru', 'Purdue University'];
  const CAREERS = ['Software engineer', 'Doctor', 'Lawyer', 'Entrepreneur', 'Civil servant', 'Data scientist', 'Architect', 'Chartered accountant', 'Researcher', 'Designer', 'Teacher', 'Army officer'];
  const CITIES = ['Bengaluru', 'Mumbai', 'Hyderabad', 'Pune', 'Chennai', 'Delhi', 'Toronto', 'Singapore', 'London', 'San Francisco'];
  const alumni = [];
  for (let i = 0; i < 140; i++) { const f = r() < 0.5; const batch = 2012 + Math.floor(r() * 15); alumni.push({ id: 'ALU' + (1000 + i), name: (f ? pick(KIDS_F) : pick(KIDS_M)) + ' ' + pick(SUR), batch, uni: pick(UNIS), career: batch > 2022 ? 'Student' : pick(CAREERS), city: batch > 2022 ? pick(CITIES.slice(0, 6)) : pick(CITIES), mentor: batch < 2020 && r() < 0.3, email: 'alum' + i + '@mail.example' }); }
  const campaigns = [{ id: 'CMP1', title: 'Smart library refurbishment', goal: 2500000, raised: 1640000, donors: 86, ends: '2027-03-31' }, { id: 'CMP2', title: 'Scholarship fund 2027', goal: 1500000, raised: 420000, donors: 31, ends: '2027-05-31' }];
  const alumniEvents = [{ title: 'Batch of 2016 · 10-year reunion', date: '2026-12-27', rsvp: 64 }, { title: 'Career day: alumni talk to Classes XI–XII', date: '2027-01-22', rsvp: 18 }];

  /* ------------------------------ Settings & approval rules ------------------------------ */
  const settings = {
    salary: { hra: 40, da: 10, conveyance: 1600, special: 12, pfCap: 15000, pfRate: 12, esiLimit: 21000, esiRate: 0.75, pt: 200, ptThreshold: 25000 },
    leavePolicy: [{ type: 'Casual leave', days: 12, carry: 0, encash: false }, { type: 'Sick leave', days: 10, carry: 20, encash: false }, { type: 'Earned leave', days: 15, carry: 45, encash: true }, { type: 'Duty leave', days: 10, carry: 0, encash: false }],
    approvals: [
      { type: 'Staff leave', steps: ['hr', 'admin', 'principal'], limit: 3, unit: 'days', note: 'Principal step only when longer than this many days' },
      { type: 'Purchase order', steps: ['stores', 'accounts', 'principal'], limit: 50000, note: 'Principal step only above this value (₹, with GST)' },
      { type: 'Fee concession', steps: ['accounts', 'admin'] },
      { type: 'Gate pass', steps: ['hostel'] },
      { type: 'Transport change', steps: ['transport'] },
      { type: 'Early pick-up', steps: ['front'] },
      { type: 'Refund', steps: ['accounts', 'admin'] },
      { type: 'Facility booking', steps: ['admin'] }
    ],
    templates: { receiptHeader: 'DynPro International School · Knowledge Park', receiptFooter: 'Fees once paid are not refundable except the caution deposit. This is a computer-generated receipt.', tcNote: 'Certified that the above information is in accordance with the school register.', idCardColor: '#4F46E5' },
    hostelFee: 135000,
    numbering: { receipt: 'RCPT/2026-27/', voucher: 'PV-', admission: 'DPC/ADM/2027/' }
  };
  const refunds = [{ id: 'RF1', studentId: DB.students[388].id, reason: 'Caution deposit · transfer certificate issued', amount: 10000, status: 'Pending', date: add(T, -2) }];

  Object.assign(X, { DESKS, STAGES, SOURCES, leads, examRooms, examTerm, visitors, pickupAuth, earlyPickups, lateComers, postal, healthVisits, healthRecords, holidays, events, facilities, bookings,
    openings, A_STAGES, applicants, onboarding, appraisals, training, exits, issuedAssets, products, wallets, sales, alumni, campaigns, alumniEvents, settings, refunds,
    examMarks: {}, ttDrafts: {}, invigilation: {}, booksAdded: [], staffTransfers: [{ id: 'ST1', staffId: X.staff.find(s => s.teacherId === 'T13').id, from: 'C11', to: 'C12', date: '2027-04-01', reason: 'New Class XI science stream at Whitefield', status: 'Pending' }] });
})();
