/* =========================================================================
   School ERP for the Group Admin: the 16 modules of the product, each with an
   all-campus view and the working screens the campus desks use.
   Student, admission, attendance, result and fee figures are real for every
   campus. Transport, library, hostel, stores and visitors are kept only by
   Knowledge Park, so the other campuses' figures there are samples.
   ========================================================================= */
(function () {
  'use strict';
  const { MAIN, TODAY, addDays } = SIS, X = ERPDB, D = () => ERP.db(), H = GroupAdmin, P = Principal;
  const sum = (l, f) => l.reduce((n, x) => n + (f(x) || 0), 0), pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : null, cap = s => (s[0] || '').toUpperCase() + s.slice(1);
  const nameOf = id => (SIS.get('students', id) || ERP.person(id) || { name: id }).name, clsOf = id => { const e = SIS.currentOf(id); return e ? SIS.classOf(e) : ''; };
  const pad = n => String(n).padStart(2, '0');

  /* ------------------------------ Campus services ------------------------------ */
  const AREAS = { C12: ['ITPL Main Road', 'Hope Farm', 'Varthur', 'Marathahalli', 'Brookefield'], C13: ['Neeladri Road', 'Bommasandra', 'Hosa Road', 'Chandapura', 'Begur'], C21: ['Jayanagar 4th Block', 'JP Nagar', 'BTM Layout', 'Banashankari', 'Basavanagudi'], C22: ['Sahakar Nagar', 'Yelahanka', 'RT Nagar', 'Thanisandra', 'Manyata'], C31: ['Kuvempunagar', 'Gokulam', 'Saraswathipuram', 'Hebbal Mysuru', 'Bogadi'] };
  const HOSTEL = { C31: [['Kaveri House', 'M', 28], ['Chamundi House', 'F', 24]], C13: [['Tunga House', 'M', 20]] };
  const NAMES = ['Suresh Nair', 'Kavitha Rao', 'Imran Khan', 'Deepa Hegde', 'Joseph Mathew', 'Anita Desai', 'Ravi Shetty', 'Meena Iyer', 'Vikram Bose', 'Sunita Reddy', 'Arjun Patil', 'Leela Menon'];
  const seedOf = text => [...text].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7) >>> 0, cache = {};
  const vehicleDue = v => [['Insurance', v.insurance], ['Fitness', v.fitness], ['Permit', v.permit], ['Pollution', v.puc]].filter(d => ERP.docStatus(d[1]) !== 'Valid').map(d => d[0] + ' ' + ERP.docStatus(d[1]).toLowerCase()).join(', ');
  const stockRow = (i, stock) => ({ name: i.name, cat: i.cat, stock, reorder: i.reorder, unit: i.unit, status: ERP.stockStatus({ stock, reorder: i.reorder }) });
  function live() {
    const d = D();
    return {
      transport: X.routes.map(r => ({ name: r.name, reg: r.vehicle, driver: (X.staffById[r.driver] || {}).name, seats: r.capacity, riders: ERP.riders(r.id).length, due: vehicleDue(d.vehicles.find(v => v.route === r.id) || {}) })),
      library: { titles: X.books.length, copies: sum(X.books, b => b.copies), loans: d.loans.filter(l => !l.returned).map(l => ({ student: l.member, issued: l.issued, title: X.bookById[l.book].title, who: nameOf(l.member), cls: clsOf(l.member), due: l.due, late: l.due < TODAY })) },
      hostel: { blocks: X.blocks.map(b => { const rooms = X.rooms.filter(r => r.block === b.id); return { name: b.name, warden: (X.staffById[b.warden] || {}).name, beds: sum(rooms, r => r.beds), residents: sum(rooms, r => ERP.occupants(r.id).length) }; }), passes: d.gatePasses.filter(g => g.status === 'Pending').map(g => ({ who: nameOf(g.studentId), cls: clsOf(g.studentId), type: g.type, by: g.by })) },
      stores: { items: d.items.map(i => stockRow(i, i.stock)), assets: d.assets.map(a => ({ name: a.name, cat: a.cat, qty: a.qty, value: ERP.bookValue(a).value })), tickets: d.maintenance.filter(m => m.status !== 'Resolved').map(m => ({ issue: m.issue, raised: m.raised, priority: m.priority, status: m.status })) },
      visitors: { list: d.visitors.filter(v => v.date === TODAY).map(v => ({ name: v.name, purpose: v.purpose, meet: v.meet, in: v.in, out: v.out })), bookings: d.bookings.filter(b => b.date >= TODAY && b.status !== 'Rejected').map(b => ({ facility: b.facility, date: b.date, time: b.from + '–' + b.to, by: b.by, purpose: b.purpose })) },
      enquiries: d.leads.map(l => ({ name: l.child, grade: l.grade, stage: l.stage, source: l.source }))
    };
  }
  function sampled(cid) {
    const kids = SIS.activeIn([cid]); if (cache[cid] && cache[cid].n === kids.length) return cache[cid].v;
    const r = DB.seeded(+cid.slice(1) * 53 + 11), n = kids.length, f = n / (SIS.activeIn([MAIN]).length || 1), int = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = l => l[Math.floor(r() * l.length)];
    const some = (l, k) => { const a = l.slice(), out = []; while (out.length < k && a.length) out.push(a.splice(Math.floor(r() * a.length), 1)[0]); return out; }, who = e => ({ who: nameOf(e.student), cls: SIS.classOf(e) });
    const drivers = P.staffOf(cid).filter(s => s.designation === 'Bus Driver'), areas = AREAS[cid] || ['North', 'South', 'East', 'West', 'Central'], wardens = P.staffOf(cid).filter(s => s.type !== 'Teaching');
    let left = Math.round(n * (0.22 + r() * 0.06)); const routes = n ? Math.max(2, Math.min(areas.length, Math.ceil(left / 33))) : 0;
    const transport = Array.from({ length: routes }, (_, i) => { const riders = Math.min(38, i === routes - 1 ? left : Math.round(left / (routes - i)) + int(-3, 3)); left -= riders; return { name: `Route ${i + 1} · ${areas[i]}`, reg: `KA-${cid === 'C31' ? '09' : '0' + int(1, 5)}-AB-${int(1000, 9999)}`, driver: (drivers[i] || { name: 'Contract driver' }).name, seats: 40, riders: Math.max(0, riders), due: i === 1 ? pick(['Permit expiring', 'Fitness expiring', '']) : '' }; });
    const books = X.books.slice(0, n ? int(22, X.books.length) : 0), copies = sum(books, b => Math.max(1, Math.round(b.copies * Math.max(0.5, f))));
    const readers = kids.filter(e => !['LKG', 'UKG'].includes(e.grade)), loans = some(readers, Math.min(Math.round(copies * 0.4), Math.round(n * 0.08))).map(e => { const due = addDays(TODAY, int(-9, 14)); return Object.assign({ student: e.student, issued: addDays(due, -14), title: pick(books).title, due, late: due < TODAY }, who(e)); });
    // Residents are drawn from the seniors of the house's gender, those without a school bus first, in an order that stays the same for each student
    const seniors = kids.filter(e => DB.gradeById[e.grade].order >= DB.gradeById.VI.order), draw = e => { const st = SIS.get('students', e.student); return ((st.services || []).includes('Transport') ? 1 : 0) + DB.seeded(seedOf(e.student + 'hostel'))(); }, residents = [];
    const blocks = (n && HOSTEL[cid] || []).map(([name, gender, beds], i) => {
      const pool = seniors.filter(e => SIS.get('students', e.student).gender === gender).map(e => [draw(e), e]).sort((a, b) => a[0] - b[0]).map(x => x[1]), warden = (wardens[i] || { name: '—' }).name, count = Math.min(pool.length, Math.round(beds * (0.65 + r() * 0.25)));
      pool.slice(0, count).forEach((e, k) => { const q = DB.seeded(seedOf(e.student + 'room')); residents.push(Object.assign({ student: e.student, block: name, warden, room: String((Math.floor(k / 16) + 1) * 100 + Math.floor(k % 16 / 4) + 1), type: 'Four-bed', since: e.start > '2026-04-01' ? e.start : '2026-04-0' + (1 + Math.floor(q() * 9)), guardian: 'Local guardian · ' + NAMES[Math.floor(q() * NAMES.length)], mess: q() < 0.7 ? 'Veg' : 'Non-veg' }, who(e))); });
      return { name, warden, beds, residents: count };
    });
    const items = (n ? X.items : []).map(i => { const reorder = Math.max(1, Math.round(i.reorder * Math.max(0.4, f))); return stockRow(Object.assign({}, i, { reorder }), r() < 0.14 ? Math.floor(reorder * r()) : Math.round(reorder * (1.2 + r() * 1.6))); });
    const assets = (n ? X.assets : []).filter(a => a.cat !== 'Hostel' || blocks.length).map(a => { const qty = Math.max(1, Math.round(a.qty * f)); return { name: a.name, cat: a.cat, qty, value: ERP.bookValue(Object.assign({}, a, { qty })).value }; });
    const tickets = some([['Water purifier filter due for change', 'Medium'], ['Two ceiling fans not working in the junior block', 'Low'], ['Smart board touch not responding', 'High'], ['Playground fence needs welding', 'Medium'], ['Leak in the first-floor washroom', 'High'], ['Lab exhaust fan is noisy', 'Low']], n ? int(1, 4) : 0).map(([issue, priority], i) => ({ issue, priority, raised: addDays(TODAY, -int(1, 14)), status: i ? 'In progress' : 'Open' }));
    const count = n ? int(6, 14) : 0, list = Array.from({ length: count }, (_, i) => { const t = 510 + i * 22 + int(0, 9), o = i < count - 2 ? t + int(15, 60) : null, purpose = pick(['Meet teacher', 'Fee payment', 'Admission enquiry', 'Vendor delivery', 'Collect documents']), hm = x => pad(Math.floor(x / 60)) + ':' + pad(x % 60); return { name: NAMES[(i + +cid.slice(1)) % NAMES.length], purpose, meet: { 'Fee payment': 'Accounts', 'Meet teacher': 'Class teacher' }[purpose] || 'Office', in: hm(t), out: o && hm(o) }; });
    const bookings = some([['Auditorium', 'Annual Day rehearsal'], ['Computer lab', 'Coding club'], ['Main ground', 'House sports trials'], ['AV room', 'Science film, Class VII'], ['Hall A', 'Parent–teacher meeting']], n ? int(2, 4) : 0).map(([facility, purpose], i) => ({ facility, purpose, date: addDays(TODAY, i + int(0, 2)), time: pick(['09:00–11:00', '11:20–12:40', '14:00–15:30']), by: 'School office' }));
    const grades = n ? SIS.schoolOf(cid).grades : [], enquiries = grades.length ? Array.from({ length: Math.max(6, Math.round(46 * f)) }, (_, i) => ({ name: pick(['Aarohi', 'Vihaan', 'Diya', 'Kabir', 'Myra', 'Reyansh', 'Anika', 'Dhruv']) + ' ' + pick(['Nair', 'Shetty', 'Gowda', 'Iyer', 'Khan', 'Menon']), grade: pick(grades.slice(0, 9)), stage: pick(['Enquiry', 'Enquiry', 'Campus visit', 'Entrance test', 'Offer made', 'Fee paid', 'Lost']), source: pick(['Website', 'Walk-in', 'Parent referral', 'Social media']) })) : [];
    const v = { transport, library: { titles: books.length, copies, loans }, hostel: { blocks, residents, passes: some(residents, 2).map(e => ({ student: e.student, type: 'Weekend home leave', by: 'Father', out: addDays(TODAY, 4) + 'T16:00', in: addDays(TODAY, 6) + 'T18:00', status: 'Pending', who: e.who, cls: e.cls })) }, stores: { items, assets, tickets }, visitors: { list, bookings }, enquiries };
    cache[cid] = { n, v }; return v;
  }
  const service = cid => cid === MAIN ? live() : sampled(cid);

  /* ------------------------------ One student's library and hostel records ------------------------------ */
  const LOAN_LIMIT = 3, JUNIOR = ['LKG', 'UKG'];
  // Knowledge Park keeps every loan. Elsewhere the open loan is the one in the campus list, and returned loans are samples.
  function loansOf(e) {
    const sid = e.student, row = l => Object.assign(l, { author: (X.books.find(b => b.title === l.title) || {}).author, status: l.returned ? (l.returned > l.due ? 'Returned late' : 'Returned') : l.due < TODAY ? 'Overdue' : 'On loan' });
    if (e.campus === MAIN) return D().loans.filter(l => l.member === sid).map(l => row({ title: (X.bookById[l.book] || { title: l.book }).title, issued: l.issued, due: l.due, returned: l.returned && l.returned > TODAY ? TODAY : l.returned, fine: ERP.loanFine(l) })); // some seeded returns fall after today
    const lib = service(e.campus).library, out = lib.loans.filter(l => l.student === sid).map(l => row({ title: l.title, issued: l.issued, due: l.due, returned: null, fine: Math.max(0, ERP.days(l.due, TODAY)) * ERP.FINE_PER_DAY }));
    if (JUNIOR.includes(e.grade)) return out;
    const r = DB.seeded(seedOf(sid + 'loans')), int = (a, b) => a + Math.floor(r() * (b - a + 1)), open = d => new Date(d + 'T00:00Z').getUTCDay() ? d : addDays(d, 1), end = out.length ? out[0].issued : TODAY, books = X.books.slice(0, lib.titles), read = new Set(out.map(l => l.title));
    for (let d = open(addDays(e.start > '2026-04-01' ? e.start : '2026-04-01', int(5, 60))); ;) {
      const back = open(addDays(d, int(5, 17))), b = books[int(0, books.length - 1)], due = addDays(d, 14); if (back >= end) break;
      if (b && !read.has(b.title)) { read.add(b.title); out.push(row({ title: b.title, issued: d, due, returned: back, fine: Math.max(0, ERP.days(due, back)) * ERP.FINE_PER_DAY })); }
      d = open(addDays(back, int(3, 55)));
    }
    return out;
  }
  // A day in the library: the class's library period when the student was in school, or a book borrowed or returned
  function libraryVisits(e, loans) {
    const cls = SIS.classOf(e), from = e.start > '2026-04-01' ? e.start : '2026-04-01', known = P.classes(e.campus).includes(cls), days = new Set(known ? DB.days.filter(d => [0, 1, 2, 3, 4, 5, 6, 7].some(p => (P.cell(e.campus, cls, d, p) || {}).subject === 'Library')) : []);
    const missed = new Set(SIS.absences(e.student).filter(a => a.status === 'A').map(a => a.date)), off = new Set(e.campus === MAIN ? D().holidays.map(h => h.date) : []), m = new Map(), add = (d, why) => m.has(d) ? m.get(d).push(why) : m.set(d, [why]);
    for (let d = from; d < TODAY; d = addDays(d, 1)) if (new Date(d + 'T00:00Z').getUTCDay() && days.has(P.dayName(d)) && !missed.has(d) && !off.has(d)) add(d, 'Class library period');
    loans.forEach(l => { add(l.issued, 'Borrowed ' + l.title); if (l.returned) add(l.returned, 'Returned ' + l.title); });
    return [...m].map(([date, why]) => ({ date, why, period: why.includes('Class library period') })).sort((a, b) => a.date < b.date ? 1 : -1);
  }
  function stayOf(e) {
    const sid = e.student, h = service(e.campus).hostel, base = { hasHostel: h.blocks.length > 0, resident: null, passes: [], roommates: [], roll: null, bus: null };
    if (e.campus === MAIN) {
      const d = D(), s = d.hostelResidents[sid], room = s && X.rooms.find(r => r.id === s.room), b = room && X.blocks.find(x => x.id === room.block), a = d.transportAlloc[sid], rt = a && X.routeById[a.route];
      if (rt) base.bus = rt.name;
      if (!room) return base;
      return Object.assign(base, { bus: null, resident: { block: b.name, warden: (X.staffById[b.warden] || {}).name, room: room.no, type: room.type + (room.ac ? ', air-conditioned' : ''), since: s.since, guardian: s.guardian, mess: s.mess }, roommates: ERP.occupants(room.id).filter(o => o.student.id !== sid).map(o => ({ student: o.student.id, who: nameOf(o.student.id), cls: clsOf(o.student.id) })), passes: d.gatePasses.filter(g => g.studentId === sid), roll: (d.nightRoll[TODAY] || {})[sid] || null });
    }
    const me = h.residents.find(x => x.student === sid);
    if (!me) return Object.assign(base, { bus: (SIS.get('students', sid).services || []).includes('Transport') ? 'School bus' : null });
    return Object.assign(base, { resident: me, roommates: h.residents.filter(x => x.block === me.block && x.room === me.room && x !== me), passes: h.passes.filter(p => p.student === sid) });
  }
  const isResident = sid => { const e = SIS.currentOf(sid); return !!e && (e.campus === MAIN ? !!D().hostelResidents[sid] : service(e.campus).hostel.residents.some(x => x.student === sid)); };
  // Everything the library and the hostel hold on one student at the present campus, or null when the user cannot open the student
  function studentLife(sid) {
    const e = SIS.currentOf(sid); if (!e || SIS.accessTo(sid) !== 'full') return null;
    const loans = loansOf(e).sort((a, b) => a.issued < b.issued ? 1 : -1), out = loans.filter(l => !l.returned);
    return { campus: e.campus, sample: e.campus !== MAIN, member: !JUNIOR.includes(e.grade), loans, out, overdue: out.filter(l => l.status === 'Overdue'), limit: LOAN_LIMIT, visits: libraryVisits(e, loans), stay: stayOf(e) };
  }

  /* ------------------------------ Messages to parents ------------------------------ */
  function familiesOf(cid) { const m = new Map(); SIS.activeIn([cid]).forEach(e => SIS.linksOf(e.student).forEach(l => m.set(l.guardian, (m.get(l.guardian) || []).concat(e.student)))); return [...m].map(([id, kids]) => ({ g: SIS.get('guardians', id), kids })).filter(x => x.g); }
  const sentBox = () => { const s = State.get(); return s.headOffice.parentMessages || (s.headOffice.parentMessages = []); };
  const messages = () => { H.waiting(); return sentBox(); };

  /* ------------------------------ The modules ------------------------------ */
  // Column: [heading, value for one campus, format, value for all campuses (default: the sum), is it a problem?]
  // Screen: [page id, tab label, 'kp' when Knowledge Park also has a working desk for it; js/group/screens.js lists every campus]
  const T = { open: a => SIS.APP_OPEN.includes(a.stage) }, avgOf = f => l => SIS.avg(l.flatMap(f)), share = (a, b) => l => pct(sum(l, a), sum(l, b));
  const appsOf = cid => SIS.all('apps', a => a.campus === cid), subjects = cid => [...new Set(SIS.sectionsOf(cid).flatMap(s => DB.gradeSubjects(s.grade)))], subName = id => (DB.subjects[id] || { name: id }).name;
  const teachersOf = cid => P.staffOf(cid).filter(s => s.type === 'Teaching'), gradeName = g => DB.gradeById[g].label, money = n => GroupFin.money(n), low = x => x.status !== 'In stock';
  const LIST = [
    { id: 'students', label: 'Student Information', icon: 'users', tint: 'indigo', about: 'Every student in the group, with class, seats and movement',
      load: c => SIS.stats(c.id), cols: [['Students', r => r.strength], ['Seats', r => r.capacity], ['Free seats', r => Math.max(0, r.capacity - r.strength)], ['Seats filled', r => pct(r.strength, r.capacity), 'pct', share(r => r.strength, r => r.capacity)], ['Joined this year', r => r.admissions + r.tin], ['Left this year', r => r.withdrawals + r.tout]],
      detail: c => [['Classes', ['Class', 'Class teacher', 'Girls', 'Boys', 'Students', 'Seats'], SIS.sectionsOf(c.id).map(s => { const l = SIS.roster(c.id, SIS.secClass(s)), g = l.filter(e => (SIS.get('students', e.student) || {}).gender === 'F').length; return [SIS.secClass(s), s.teacher || '—', g, l.length - g, l.length, s.capacity]; })]],
      screens: [['students', 'Student directory'], ['transfers', 'Transfers and withdrawals'], ['promotion', 'Promotion'], ['student-360', 'Student 360°', 'kp'], ['alumni', 'Alumni', 'kp']] },
    { id: 'admissions', label: 'Admission Management', icon: 'clipboard', tint: 'teal', about: 'Enquiries, applications and enrolment', sample: 'enquiries',
      load: c => { const a = appsOf(c.id), e = service(c.id).enquiries; return { a, enq: e.filter(x => !['Lost', 'Fee paid'].includes(x.stage)).length, open: a.filter(T.open).length, late: a.filter(x => SIS.appInfo(x).late).length, decide: a.filter(x => x.stage === 'Documents verified').length, joined: SIS.stats(c.id).admissions }; },
      cols: [['Applications open', r => r.open], ['Open enquiries', r => r.enq], ['Waiting for the Principal', r => r.decide], ['Overdue', r => r.late, 'n', null, v => v > 0], ['Enrolled this year', r => r.joined]],
      detail: c => [['Applications', ['Applicant', 'Grade', 'Stage', 'Waiting'], appsOf(c.id).map(a => { const i = SIS.appInfo(a); return [a.name || (a.student && a.student.name) || a.id, gradeName(a.grade), a.stage, i.open ? i.days + (i.days === 1 ? ' day' : ' days') : '—']; })], ['Enquiries', ['Child', 'Grade', 'Stage', 'Source'], service(c.id).enquiries.map(e => [e.name, gradeName(e.grade), e.stage, e.source])]],
      screens: [['admissions', 'Applications'], ['enquiries', 'Enquiries and follow-up', 'kp']] },
    { id: 'academics', label: 'Academic Management', icon: 'layers', tint: 'violet', about: 'Grades, sections, subjects and curriculum',
      load: c => { const s = SIS.sectionsOf(c.id); return { board: SIS.schoolOf(c.id).board, grades: new Set(s.map(x => x.grade)).size, sections: s.length, subjects: subjects(c.id).length, none: s.filter(x => !x.teacher).length, n: SIS.stats(c.id).strength }; },
      cols: [['Grades', r => r.grades, 'n', l => Math.max(0, ...l.map(r => r.grades))], ['Sections', r => r.sections], ['Subjects', r => r.subjects, 'n', l => Math.max(0, ...l.map(r => r.subjects))], ['Students per section', r => r.sections ? Math.round(r.n / r.sections * 10) / 10 : null, 'dec', l => Math.round(sum(l, r => r.n) / (sum(l, r => r.sections) || 1) * 10) / 10], ['Sections without a class teacher', r => r.none, 'n', null, v => v > 0], ['Board', r => r.board, 'text']], chart: 1,
      detail: c => [['Grades', ['Grade', 'Sections', 'Students', 'Subjects'], [...new Set(SIS.sectionsOf(c.id).map(s => s.grade))].map(g => { const s = SIS.sectionsOf(c.id).filter(x => x.grade === g); return [gradeName(g), s.map(SIS.secClass).join(', '), sum(s, x => SIS.roster(c.id, SIS.secClass(x)).length), DB.gradeSubjects(g).map(subName).join(', ')]; })]],
      screens: [['sections', 'Sections and seats'], ['grades', 'Grades and classes'], ['academic-setup', 'Subjects and teachers', 'kp'], ['curriculum', 'Curriculum', 'kp'], ['curriculum-mapping', 'Curriculum mapping', 'kp'], ['courses', 'Courses', 'kp'], ['academic-years', 'Terms and years', 'kp']] },
    { id: 'attendance', label: 'Attendance Management', icon: 'check-circle', tint: 'good', about: 'Students, staff, Principals and Campus Admins: who is in, who is away and why',
      load: c => P.daySummary(P.attendanceDay(c.id, TODAY)), cols: [['Students present', r => r.pct, 'pct', share(r => r.present, r => r.marked), (v, cid) => v != null && v < SIS.setting('attDay', cid).value], ['Students absent', r => r.absent], ['Students late', r => r.late], ['Registers not submitted', r => r.waiting, 'n', null, v => v > 0], ['Classes', r => r.classes]],
      detail: c => [['Today by class', ['Class', 'Class teacher', 'Students', 'Present', 'Absent', 'Late', 'Register'], P.attendanceDay(c.id, TODAY).map(r => [r.cls, r.teacher || '—', r.students, r.submitted ? r.present : '—', r.submitted ? r.absent : '—', r.submitted ? r.late : '—', r.submitted ? 'Submitted' : 'Pending'])], ['Often absent', ['Student', 'Class', 'Absences, last 10 days'], P.oftenAbsent(c.id, 10).map(x => [nameOf(x.student), clsOf(x.student), x.days])], ['Last 10 days', ['Day', 'Present'], P.trend(c.id, 10).reverse().map(x => [UI.fmtDate(x.date), x.pct == null ? '—' : x.pct + '%'])]],
      screens: [['ga-att-policy', 'Policies'], ['attendance', 'Class registers'], ['leave', 'Student leave'], ['ga-staff-att', 'Staff attendance'], ['ga-staff-leave', 'Staff leave']] },
    { id: 'timetable', label: 'Timetable Management', icon: 'calendar', tint: 'blue', about: 'Class timetables and cover for absent teachers', sample: 'timetables and cover',
      load: c => { const g = SIS.sectionsOf(c.id).length ? P.coverList(c.id, TODAY) : [], cls = P.classes(c.id); return { cls: cls.length, periods: sum(cls, k => sum(DB.days, d => Array.from({ length: 8 }, (_, p) => P.cell(c.id, k, d, p)).filter(Boolean).length)), away: new Set(g.map(x => x.absent)).size, need: g.length, open: g.filter(x => !x.sub).length }; },
      cols: [['Classes with a timetable', r => r.cls], ['Periods a week', r => r.periods], ['Teachers away today', r => r.away], ['Periods still without cover', r => r.open, 'n', null, v => v > 0], ['Periods needing cover', r => r.need]],
      detail: c => [['Cover today', ['Period', 'Class', 'Subject', 'Away', 'Cover'], P.coverList(c.id, TODAY).map(g => [g.p + 1, g.sec, subName(g.subject), P.teacherName(c.id, g.absent), g.sub ? P.teacherName(c.id, g.sub) : 'Not assigned'])]].concat(P.classes(c.id).map(k => ['Class ' + k, ['Day', '1', '2', '3', '4', '5', '6', '7', '8'], DB.days.map(d => [d].concat(Array.from({ length: 8 }, (_, p) => { const x = P.cell(c.id, k, d, p); return x ? subName(x.subject) : '—'; })))])),
      screens: [['timetable', 'Timetables', 'kp'], ['timetable-gen', 'Timetable generator'], ['substitutions', 'Substitutions', 'kp']] },
    { id: 'exams', label: 'Examination & Results', icon: 'award', tint: 'pink', about: 'Exams, date sheets and results',
      load: c => { const l = SIS.activeIn([c.id]).map(e => SIS.perf(e).score).filter(x => x != null), min = +SIS.setting('scoreMin', c.id).value, e = P.exams(c.id); return { l, avg: SIS.avg(l), low: l.filter(x => x < min).length, high: l.filter(x => x >= 75).length, next: e.filter(x => x.start >= TODAY)[0], wait: e.filter(P.needsDecision).length }; },
      cols: [['Average result', r => r.avg, 'pct', avgOf(r => r.l)], ['Students at 75% or more', r => r.high], ['Below the school’s minimum', r => r.low, 'n', null, v => v > 0], ['Date sheets to approve', r => r.wait], ['Next exam', r => r.next ? r.next.name + ', ' + UI.fmtDate(r.next.start, 'short') : '—', 'text']],
      detail: c => [['Results by class', ['Class', 'Students', 'Average', 'Highest', '75% or more', 'Below minimum'], P.results(c.id).map(r => [r.cls, r.students, r.avg == null ? '—' : r.avg + '%', r.best == null ? '—' : r.best + '%', r.high, Array.isArray(r.low) ? r.low.length : r.low])], ['Exams', ['Exam', 'Grades', 'Starts', 'Ends', 'Status', 'Principal'], P.exams(c.id).map(e => [e.name, e.grades, UI.fmtDate(e.start), UI.fmtDate(e.end || e.start), e.status, e.decision ? e.decision.ok ? 'Approved' : 'Changes asked' : e.status === 'Scheduled' ? 'Waiting' : '—'])]],
      screens: [['exams', 'Examinations', 'kp'], ['exam-ops', 'Seating and invigilation', 'kp'], ['class-reports', 'Class results', 'kp'], ['subject-performance', 'Results by subject', 'kp'], ['mastery', 'Learning outcomes', 'kp']] },
    { id: 'teachers', label: 'Teacher Management', icon: 'graduation', tint: 'amber', about: 'Teachers, subjects and workload', sample: 'teachers',
      load: c => { const t = teachersOf(c.id); return { t: t.length, away: t.filter(s => ['On Leave', 'Absent'].includes((P.staffToday(c.id, s) || {}).status)).length, n: SIS.stats(c.id).strength, sec: SIS.sectionsOf(c.id).length }; },
      cols: [['Teachers', r => r.t], ['Students per teacher', r => r.t ? Math.round(r.n / r.t) : null, 'n', l => Math.round(sum(l, r => r.n) / (sum(l, r => r.t) || 1)), v => v > 35], ['Away today', r => r.away], ['Sections', r => r.sec], ['Teachers short or extra', r => r.t - r.sec, 'signed', null, v => v < 0]],
      detail: c => [['Teachers', ['Teacher', 'Role', 'Subjects', 'Today'], teachersOf(c.id).map(s => { const t = c.id === MAIN ? DB.teacherById[s.teacherId] : null; return [s.name, s.designation, (s.subjects || (t ? [t.subject] : [])).map(subName).join(', ') || '—', (P.staffToday(c.id, s) || {}).status || '—']; })]],
      screens: [['teachers', 'Teacher records', 'kp'], ['staff-360', 'Staff profiles', 'kp']] },
    { id: 'fees', label: 'Fee & Payment Management', icon: 'wallet', tint: 'indigo', about: 'Fees expected, collected and owed',
      load: c => SIS.stats(c.id), cols: [['Expected so far', r => r.expected, 'money'], ['Collected', r => r.collected, 'money'], ['Outstanding', r => r.due, 'money'], ['Collection rate', r => pct(r.collected, r.expected), 'pct', share(r => r.collected, r => r.expected), v => v != null && v < 90], ['Students owing', r => r.dueCount]], chart: 3,
      detail: c => { const f = P.feeRows(c.id); return [['By class', ['Class', 'Students', 'Expected', 'Collected', 'Outstanding', 'Students owing'], f.map(r => [r.cls, r.students, money(r.expected), money(r.paid), money(r.due), r.owing.length])], ['Students owing', ['Student', 'Class', 'Outstanding', 'Status'], f.flatMap(r => r.owing.map(s => [nameOf(s.student), r.cls, UI.inr(s.due), s.status]))]]; },
      screens: [['fees', 'Fee records', 'kp'], ['fee-bill', 'Statement and collection', 'kp'], ['fee-setup', 'Fee setup and concessions', 'kp'], ['accounts', 'Accounts and ledger', 'kp'], ['ga-fees', 'Fee structure']] },
    { id: 'hr', label: 'HR, Payroll & Leave', icon: 'briefcase', tint: 'teal', about: 'Staff, attendance, leave and salaries', sample: 'staff, leave and payroll',
      load: c => { const s = P.staffSummary(c.id), f = GroupFin.campusFin(c).payroll; return { s, leave: P.staffLeave(c.id).filter(l => l.status === 'Pending').length, cost: f.cost, run: f.status }; },
      cols: [['Staff', r => r.s.total], ['In school today', r => r.s.Present + r.s.Late], ['Leave requests waiting', r => r.leave, 'n', null, v => v > 0], ['Monthly salaries', r => r.cost, 'money'], ['On leave', r => r.s['On Leave']], ['December payroll', r => r.run, 'text']],
      detail: c => [['Staff', ['Name', 'Role', 'Department', 'Today'], P.staffOf(c.id).map(s => [s.name, s.designation, s.dept, (P.staffToday(c.id, s) || {}).status || '—'])], ['Leave', ['Name', 'Leave', 'From', 'To', 'Reason', 'Status'], P.staffLeave(c.id).map(l => [P.staffById(c.id, l.staffId).name, l.type, UI.fmtDate(l.from, 'short'), UI.fmtDate(l.to, 'short'), l.reason, l.status])]],
      screens: [['staff', 'Staff, attendance and leave', 'kp'], ['payroll', 'Payroll', 'kp'], ['hr-lifecycle', 'Recruitment and lifecycle', 'kp'], ['statutory', 'PF, ESI and tax returns', 'kp']] },
    { id: 'parents', label: 'Parent Communication', icon: 'message', tint: 'violet', about: 'Families, the parent portal and messages', action: 'message',
      load: c => { const f = familiesOf(c.id); return { n: f.length, on: f.filter(x => x.g.portal === 'Active').length, more: f.filter(x => x.kids.length > 1).length, sent: messages().filter(m => m.campuses.includes(c.id)).length }; },
      cols: [['Parents and guardians', r => r.n], ['On the parent portal', r => r.on], ['Not joined yet', r => r.n - r.on], ['Portal use', r => pct(r.on, r.n), 'pct', share(r => r.on, r => r.n)], ['With more than one child', r => r.more], ['Messages from head office', r => r.sent, 'n', () => messages().length]], chart: 3,
      detail: c => [['Messages', ['Message', 'Sent', 'By'], messages().filter(m => m.campuses.includes(c.id)).map(m => [m.title + ': ' + m.body, UI.fmtDate(m.at), SIS.userName(m.by)])], ['Not on the portal', ['Parent', 'Phone', 'Children'], familiesOf(c.id).filter(x => x.g.portal !== 'Active').map(x => [x.g.name, x.g.phone, x.kids.map(k => nameOf(k) + ' (' + clsOf(k) + ')').join(', ')])]],
      screens: [['parents', 'Parents and families'], ['announcements', 'Announcements', 'kp']] },
    { id: 'transport', label: 'Transport Management', icon: 'bus', tint: 'amber', about: 'Buses, routes and riders', sample: 'transport',
      load: c => service(c.id).transport, cols: [['Buses', r => r.length], ['Students on the bus', r => sum(r, x => x.riders)], ['Seats free', r => sum(r, x => Math.max(0, x.seats - x.riders))], ['Buses with papers due', r => r.filter(x => x.due).length, 'n', null, v => v > 0], ['Seats used', r => pct(sum(r, x => x.riders), sum(r, x => x.seats)), 'pct', l => pct(sum(l, r => sum(r, x => x.riders)), sum(l, r => sum(r, x => x.seats)))]], chart: 1,
      detail: c => [['Routes', ['Route', 'Bus', 'Driver', 'Riders', 'Seats', 'Papers'], service(c.id).transport.map(r => [r.name, r.reg, r.driver || '—', r.riders, r.seats, r.due || 'Valid'])]], screens: [['transport', 'Routes, buses and live map', 'kp']] },
    { id: 'library', label: 'Library Management', icon: 'book', tint: 'pink', about: 'Books, loans and overdue returns', sample: 'library',
      load: c => service(c.id).library, cols: [['Copies', r => r.copies], ['On loan', r => r.loans.length], ['Overdue', r => r.loans.filter(l => l.late).length, 'n', null, v => v > 0], ['Titles', r => r.titles, 'n', l => Math.max(0, ...l.map(r => r.titles))], ['Share on loan', r => pct(r.loans.length, r.copies), 'pct', share(r => r.loans.length, r => r.copies)]], chart: 1,
      detail: c => [['On loan', ['Book', 'Borrower', 'Class', 'Due', 'Status'], service(c.id).library.loans.slice().sort((a, b) => a.due < b.due ? -1 : 1).map(l => [l.title, l.who, l.cls || '—', UI.fmtDate(l.due), l.late ? 'Overdue' : 'On loan'])]], screens: [['library-desk', 'Issue and return', 'kp'], ['library', 'Digital library', 'kp']] },
    { id: 'hostel', label: 'Hostel Management', icon: 'bed', tint: 'blue', about: 'Blocks, beds and gate passes', sample: 'hostels',
      load: c => { const h = service(c.id).hostel; return { b: h.blocks.length, beds: sum(h.blocks, x => x.beds), in: sum(h.blocks, x => x.residents), wait: h.passes.length }; }, cols: [['Residents', r => r.in], ['Beds', r => r.beds], ['Beds free', r => r.beds - r.in], ['Gate passes waiting', r => r.wait], ['Blocks', r => r.b || 'No hostel', 'n', l => sum(l, r => r.b)], ['Beds used', r => pct(r.in, r.beds), 'pct', share(r => r.in, r => r.beds)]],
      detail: c => { const h = service(c.id).hostel; return [['Blocks', ['Block', 'Warden', 'Beds', 'Residents', 'Free'], h.blocks.map(b => [b.name, b.warden || '—', b.beds, b.residents, b.beds - b.residents])], ['Gate passes waiting', ['Student', 'Class', 'Reason', 'With'], h.passes.map(p => [p.who, p.cls || '—', p.type, p.by])]]; }, screens: [['hostel', 'Rooms, passes and mess', 'kp'], ['health', 'Infirmary', 'kp']] },
    { id: 'inventory', label: 'Inventory & Asset Management', icon: 'package', tint: 'good', about: 'Stock, assets and repairs', sample: 'stock and assets',
      load: c => service(c.id).stores, cols: [['Asset value', r => sum(r.assets, a => a.value), 'money'], ['Stock items', r => r.items.length, 'n', l => Math.max(0, ...l.map(r => r.items.length))], ['Items to reorder', r => r.items.filter(low).length, 'n', null, v => v > 5], ['Repairs open', r => r.tickets.length]],
      detail: c => { const s = service(c.id).stores; return [['Stock', ['Item', 'Type', 'In stock', 'Reorder at', 'Status'], s.items.slice().sort((a, b) => low(b) - low(a)).map(i => [i.name, i.cat, i.stock + ' ' + i.unit, i.reorder, i.status])], ['Assets', ['Asset', 'Type', 'Quantity', 'Value today'], s.assets.map(a => [a.name, a.cat, a.qty, money(a.value)])], ['Repairs', ['Problem', 'Raised', 'Priority', 'Status'], s.tickets.map(t => [t.issue, UI.fmtDate(t.raised), t.priority, t.status])]]; }, screens: [['inventory', 'Stock, assets and orders', 'kp'], ['store-pos', 'Store and canteen', 'kp']] },
    { id: 'visitors', label: 'Visitor & Facility Management', icon: 'pin', tint: 'bad', about: 'Visitors at the gate and room bookings', sample: 'visitors and bookings',
      load: c => service(c.id).visitors, cols: [['Visitors today', r => r.list.length], ['Still on campus', r => r.list.filter(v => !v.out).length], ['Rooms booked today', r => r.bookings.filter(b => b.date === TODAY).length], ['Bookings ahead', r => r.bookings.length]],
      detail: c => { const v = service(c.id).visitors; return [['Visitors today', ['Visitor', 'Purpose', 'Meeting', 'In', 'Out'], v.list.map(x => [x.name, x.purpose, x.meet, x.in, x.out || 'On campus'])], ['Bookings', ['Place', 'Date', 'Time', 'Purpose', 'Booked by'], v.bookings.map(b => [b.facility, UI.fmtDate(b.date), b.time, b.purpose, b.by])]]; }, screens: [['front-office', 'Front office and gate', 'kp'], ['events', 'Events and facility booking', 'kp']] },
    { id: 'reports', label: 'Reports & Analytics', icon: 'chart', tint: 'indigo', about: 'One scorecard for every campus, and all reports', sample: 'income and spending', reports: true,
      load: c => { const f = GroupFin.campusFin(c), s = SIS.stats(c.id); return { s, d: SIS.today([c.id]), f, l: SIS.activeIn([c.id]).map(e => SIS.perf(e).score) }; },
      cols: [['Average result', r => r.s.score, 'pct', avgOf(r => r.l)], ['Present today', r => r.d.pct, 'pct', share(r => r.d.present, r => r.d.total)], ['Fees collected', r => pct(r.s.collected, r.s.expected), 'pct', share(r => r.s.collected, r => r.s.expected)], ['Surplus', r => r.f.surplus, 'money'], ['Students', r => r.s.strength], ['Early warnings', r => r.s.flagged]],
      detail: c => { const x = GroupFin.campusFin(c); return [['Budget', ['Account', 'Yearly budget', 'Spent so far', 'Compared with plan'], GroupFin.budgetRows(x).map(r => [r.name, money(r.budget), money(r.spent), r.over == null ? '—' : r.over > 0 ? r.over + '% over' : r.over < 0 ? -r.over + '% under' : 'On plan'])]]; },
      screens: [['sis-reports', 'All reports'], ['group-erp', 'Finance and HR'], ['operations', 'Operations overview', 'kp']] }
  ];
  LIST.forEach(m => { m.page = 'gm-' + m.id; m.screens = m.screens.map(([id, label, kp]) => ({ id, label, kp: !!kp })); });
  // Campus desks that are not one of the 16 modules. Each also has a view of every campus in js/group/screens.js.
  const DESKS = [
    { id: 'privacy', label: 'Data & Privacy', icon: 'shield', tint: 'teal', screens: [['compliance', 'Overview'], ['consents', 'Consents'], ['data-requests', 'Data requests'], ['incidents', 'Incidents'], ['retention', 'Retention'], ['audit-log', 'Full audit log'], ['disclosure', 'Board disclosure']] },
    { id: 'setup', label: 'ERP Settings & Import', icon: 'settings', tint: 'indigo', screens: [['erp-settings', 'Rules, templates and import']] },
    { id: 'desk', label: 'Support Desk', icon: 'lifebuoy', tint: 'amber', screens: [['support-desk', 'Requests from parents and students']] }
  ].map(m => ({ id: m.id, label: m.label, icon: m.icon, tint: m.tint, desk: true, page: m.screens[0][0], screens: m.screens.map(([id, label]) => ({ id, label, kp: true })) }));
  const OWNER = {}; DESKS.forEach(m => m.screens.forEach(s => { OWNER[s.id] = m; })); LIST.forEach(m => { OWNER[m.page] = m; m.screens.forEach(s => { OWNER[s.id] = m; }); }); OWNER.student = OWNER.students;
  const of = page => OWNER[page] || null, screen = page => (of(page) || { screens: [] }).screens.find(s => s.id === page) || null;
  const rows = m => H.campuses().map(c => ({ c, r: m.load(c) }));
  const total = (m, col, l) => col[2] === 'text' ? null : col[3] ? col[3](l.map(x => x.r)) : sum(l, x => +col[1](x.r) || 0);
  // Pages the Group Admin may open besides those in the menu
  const pages = () => Object.keys(OWNER);
  /* ------------------------------ Classes of every campus ------------------------------ */
  // Classes added at Knowledge Park are kept with its own Grades and Sections screen, apart from the 28 fixed ones
  const added = () => State.get().newSections || [];
  function classesOf(cid) {
    const l = SIS.sectionsOf(cid).map(s => ({ campus: cid, grade: s.grade, name: s.name, cls: SIS.secClass(s), room: s.room, teacher: s.teacher, capacity: s.capacity }));
    if (cid === MAIN) added().forEach(s => { if (!l.some(x => x.cls === s.id)) l.push({ campus: cid, grade: s.grade, name: s.section, cls: s.id, room: s.room, teacher: (DB.teacherById[s.classTeacher] || {}).full || '', capacity: s.capacity || null }); });
    return l.map(x => Object.assign(x, { id: cid + '|' + x.cls, students: SIS.roster(cid, x.cls).length }));
  }
  const classes = () => H.campuses().flatMap(c => classesOf(c.id));
  // An id without a campus, such as VI-A, is a Knowledge Park class
  const classById = id => classes().find(x => x.id === (id.includes('|') ? id : MAIN + '|' + id)) || null;
  const classTeachers = cid => cid === MAIN ? DB.teachers.map(t => t.full) : teachersOf(cid).map(t => t.name);
  const nextLetter = (cid, grade) => { const used = classesOf(cid).filter(x => x.grade === grade).map(x => x.name); return 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find(x => !used.includes(x)) || ''; };
  function addClass(d) {
    const name = (d.name || '').trim().toUpperCase(), capacity = +d.capacity, need = (ok, m) => { if (!ok) throw new SIS.SisError(m); };
    return SIS.tx(() => {
      need(H.campuses().some(c => c.id === d.campus) && SIS.can('academics', 'M', d.campus), 'Choose a campus you manage.'); need(Number.isInteger(capacity) && capacity > 0, 'Enter the number of seats.');
      if (d.campus !== MAIN) { SIS.saveSection({ campus: d.campus, grade: d.grade, name, capacity, room: (d.room || '').trim(), teacher: d.teacher }); return d.campus + '|' + d.grade + '-' + name; }
      need(SIS.schoolOf(MAIN).grades.includes(d.grade), 'This school does not offer that grade.'); need(/^[A-Z]$/.test(name), 'Use one capital letter for the section.');
      const cls = d.grade + '-' + name; need(!classesOf(MAIN).some(x => x.cls === cls), 'That section already exists.');
      const s = State.get(); (s.newSections = s.newSections || []).push({ id: cls, grade: d.grade, section: name, room: (d.room || '').trim(), classTeacher: (DB.teachers.find(t => t.full === d.teacher) || {}).id || '', strength: 0, capacity });
      SIS.audit('Added section', cls, { campus: MAIN }); return MAIN + '|' + cls;
    });
  }

  const mainInView = () => H.campuses().some(c => c.id === MAIN);
  window.GroupModules = { LIST, of, screen, rows, total, pages, menuId: p => { const m = of(p); return m ? m.page : p; }, mainInView, messages, familiesOf, service, studentLife, isResident, classes, classById, classTeachers, nextLetter, addClass };
})();
