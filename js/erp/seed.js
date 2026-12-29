/* =========================================================================
   ERP operations: sample data for finance, HR & payroll, transport, hostel,
   inventory & assets and library circulation (Knowledge Park campus).
   Deterministic, generated from DB so names and classes line up with the POC.
   ========================================================================= */
(function () {
  'use strict';
  function seeded(n) { let s = n >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const r = seeded(2026);
  const pick = (a, rr) => a[Math.floor((rr || r)() * a.length)];
  const between = (a, b) => Math.round(a + r() * (b - a));
  const pad = (n, w) => String(n).padStart(w || 2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const addDays = (s, n) => { const d = new Date(s + 'T00:00'); d.setDate(d.getDate() + n); return iso(d); };
  const TODAY = '2026-12-14';
  const MALE = ['Ramesh', 'Suresh', 'Mohan', 'Anil', 'Prakash', 'Nagaraj', 'Venkatesh', 'Manjunath', 'Ravi', 'Basavaraj', 'Shankar', 'Harish', 'Girish', 'Naveen', 'Mahesh'];
  const FEMALE = ['Lakshmi', 'Geetha', 'Savitha', 'Shobha', 'Asha', 'Kavya', 'Usha', 'Rekha', 'Pushpa', 'Sowmya', 'Latha', 'Deepa', 'Vani'];
  const FIRST = MALE.concat(FEMALE);
  const LAST = ['Gowda', 'Naik', 'Rao', 'Shetty', 'Hegde', 'Kumar', 'Murthy', 'Patil', 'Bhat', 'Reddy', 'Prasad', 'Acharya'];

  /* ------------------------------ Staff ------------------------------ */
  const ROLES = [
    // [designation, department, count, basic min, basic max]
    ['Vice Principal', 'Academic leadership', 1, 72000, 72000],
    ['Office Superintendent', 'Administration', 1, 38000, 38000],
    ['Admission Officer', 'Administration', 1, 28000, 28000],
    ['Front Office Executive', 'Administration', 2, 18000, 20000],
    ['Accounts Manager', 'Accounts', 1, 42000, 42000],
    ['Accountant', 'Accounts', 2, 24000, 26000],
    ['Librarian', 'Library', 1, 30000, 30000],
    ['Lab Assistant', 'Laboratories', 2, 16000, 17500],
    ['IT Administrator', 'IT', 1, 34000, 34000],
    ['School Nurse', 'Health', 1, 22000, 22000],
    ['Counsellor', 'Student support', 1, 36000, 36000],
    ['Transport Manager', 'Transport', 1, 30000, 30000],
    ['Bus Driver', 'Transport', 6, 17000, 19500],
    ['Bus Attendant', 'Transport', 6, 11000, 12000],
    ['Hostel Warden', 'Hostel', 2, 26000, 27500],
    ['Mess Supervisor', 'Hostel', 1, 18000, 18000],
    ['Store Keeper', 'Stores', 1, 19000, 19000],
    ['Security Guard', 'Security', 4, 13000, 14000],
    ['Housekeeping Staff', 'Housekeeping', 5, 11000, 12000],
    ['Electrician', 'Maintenance', 1, 17000, 17000]
  ];
  const staff = [];
  let n = 1;
  // The first 16 teachers, then the office; teachers who joined the list later are added at the end so staff numbers never change
  const early = DB.teachers.slice(0, 16), later = DB.teachers.slice(16);
  const addTeacher = t => {
    staff.push({ id: 'EMP' + pad(n++, 3), name: t.full, short: t.name, designation: t.classTeacher ? 'Teacher · Class teacher ' + t.classTeacher : (t.exp > 14 ? 'Senior Teacher' : 'Teacher'), dept: 'Teaching', type: 'Teaching', teacherId: t.id, phone: t.phone, email: t.email,
      joined: (2026 - t.exp) + '-06-0' + (1 + n % 8), basic: 32000 + t.exp * 1700, status: t.status === 'On Leave' ? 'On Leave' : 'Active' });
  };
  early.forEach(addTeacher);
  ROLES.forEach(([des, dept, count, lo, hi]) => {
    for (let i = 0; i < count; i++) {
      // Bus attendants are women (school bus safety rules); one warden per block matches the block
      const female = /Attendant/.test(des) || (des === 'Hostel Warden' ? i === 1 : !/Driver|Guard|Electrician/.test(des) && r() < 0.5);
      const g = female ? 'Ms.' : 'Mr.';
      const first = pick(female ? FEMALE : MALE); const last = pick(LAST);
      const exp = between(1, 16);
      staff.push({ id: 'EMP' + pad(n++, 3), name: g + ' ' + first + ' ' + last, short: first + ' ' + last, designation: des, dept, type: 'Non-teaching', phone: '+91 9' + between(100000000, 999999999), email: (first + '.' + last).toLowerCase() + '@dynpro.example',
        joined: (2026 - exp) + '-' + pad(between(1, 12)) + '-' + pad(between(1, 28)), basic: Math.round(between(lo, hi) / 100) * 100, status: 'Active' });
    }
  });
  const byDept = d => staff.filter(s => s.dept === d);

  // Today's staff attendance (biometric) and leave
  const staffAttendance = {};
  staff.forEach(s => {
    if (s.status === 'On Leave') { staffAttendance[s.id] = { status: 'On Leave', in: null }; return; }
    const x = r();
    staffAttendance[s.id] = x < 0.05 ? { status: 'Absent', in: null } : x < 0.14 ? { status: 'Late', in: '08:' + pad(between(16, 48)) } : { status: 'Present', in: (s.dept === 'Transport' ? '06:' : '07:') + pad(between(12, 58)) };
  });
  // The added teachers use their own random numbers, so the rest of the sample data stays as it was
  const r2 = seeded(1734), upTo = (a, b) => Math.round(a + r2() * (b - a));
  const joined = later.map(t => { addTeacher(t); const s = staff[staff.length - 1], x = r2(); staffAttendance[s.id] = x < 0.1 ? { status: 'Late', in: '08:' + pad(upTo(16, 48)) } : { status: 'Present', in: '07:' + pad(upTo(12, 58)) }; return s; });
  // A second teacher is out today so substitutions have real work
  staffAttendance[staff.find(s => s.teacherId === 'T07').id] = { status: 'On Leave', in: null };
  const LEAVE_TYPES = ['Casual leave', 'Sick leave', 'Earned leave', 'Duty leave'];
  const staffLeave = [
    { id: 'SL1', staffId: staff.find(s => s.teacherId === 'T12').id, type: 'Earned leave', from: '2026-12-10', to: '2026-12-18', days: 7, reason: 'Family wedding in Mangaluru', status: 'Approved', applied: '2026-11-28' },
    { id: 'SL2', staffId: staff.find(s => s.teacherId === 'T07').id, type: 'Sick leave', from: '2026-12-14', to: '2026-12-15', days: 2, reason: 'Viral fever, medical certificate attached', status: 'Approved', applied: '2026-12-13' },
    { id: 'SL3', staffId: staff.find(s => s.teacherId === 'T03').id, type: 'Casual leave', from: '2026-12-19', to: '2026-12-19', days: 1, reason: 'Personal work at bank', status: 'Pending', applied: '2026-12-12' },
    { id: 'SL4', staffId: byDept('Transport')[3].id, type: 'Casual leave', from: '2026-12-17', to: '2026-12-18', days: 2, reason: 'Native place visit', status: 'Pending', applied: '2026-12-11' },
    { id: 'SL5', staffId: byDept('Accounts')[1].id, type: 'Earned leave', from: '2026-12-24', to: '2026-12-31', days: 6, reason: 'Year-end vacation', status: 'Pending', applied: '2026-12-09' },
    { id: 'SL6', staffId: staff.find(s => s.teacherId === 'T01').id, type: 'Duty leave', from: '2026-11-20', to: '2026-11-21', days: 2, reason: 'CBSE evaluator training', status: 'Approved', applied: '2026-11-10' },
    { id: 'SL7', staffId: byDept('Housekeeping')[2].id, type: 'Sick leave', from: '2026-12-02', to: '2026-12-03', days: 2, reason: 'Back pain', status: 'Rejected', applied: '2026-12-02', note: 'Insufficient sick leave balance; marked as LOP' }
  ];
  const leaveBalance = {}; staff.forEach(s => { const n = joined.includes(s) ? upTo : between; leaveBalance[s.id] = { 'Casual leave': n(3, 12), 'Sick leave': n(2, 10), 'Earned leave': n(4, 18) }; });

  /* ------------------------------ Transport ------------------------------ */
  const ROUTE_DEFS = [
    ['R1', 'Route 1 · Jayanagar', 'KA-01-AF-4521', ['Jayanagar 4th Block', 'South End Circle', 'Lalbagh West Gate', 'Shanti Nagar', 'Richmond Circle']],
    ['R2', 'Route 2 · Koramangala', 'KA-01-AG-1187', ['Koramangala 5th Block', 'Forum Mall', 'Ejipura Signal', 'Domlur Flyover', 'Old Airport Road']],
    ['R3', 'Route 3 · Indiranagar', 'KA-03-MK-9034', ['Indiranagar 100 ft Rd', 'CMH Road', 'Ulsoor Lake', 'Trinity Circle']],
    ['R4', 'Route 4 · Malleshwaram', 'KA-04-NB-3310', ['Malleshwaram 18th Cross', 'Sankey Tank', 'Mekhri Circle', 'Cunningham Road', 'Vasanth Nagar']],
    ['R5', 'Route 5 · Banashankari', 'KA-05-HJ-7752', ['Banashankari Temple', 'Kathriguppe', 'Basavanagudi', 'National College', 'Lalbagh Main Gate', 'Wilson Garden']],
    ['R6', 'Route 6 · HSR Layout', 'KA-51-AC-2268', ['HSR Sector 2', 'Agara Lake', 'BTM Water Tank', 'Madiwala', 'Adugodi']]
  ];
  // Map coordinates (0–1000 × 0–620): routes converge on the school at (520, 300)
  const SCHOOL_XY = [520, 300];
  const ANGLES = [205, 145, 15, 290, 245, 95];
  const drivers = byDept('Transport').filter(s => s.designation === 'Bus Driver'), attendants = byDept('Transport').filter(s => s.designation === 'Bus Attendant');
  const routes = ROUTE_DEFS.map(([id, name, reg, stopNames], i) => {
    const a = ANGLES[i] * Math.PI / 180, len = 360 + (i % 3) * 30;
    const stops = stopNames.map((s, k) => {
      const f = 1 - k / stopNames.length * 0.85; const wob = Math.sin(k * 1.7 + i) * 38;
      const x = SCHOOL_XY[0] + Math.cos(a) * len * f - Math.sin(a) * wob, y = SCHOOL_XY[1] + Math.sin(a) * len * f * 0.85 + Math.cos(a) * wob;
      const mins = 6 + k * between(7, 10);
      return { name: s, x: Math.round(Math.max(30, Math.min(970, x))), y: Math.round(Math.max(30, Math.min(590, y))), pickup: '06:' + pad(40 + Math.min(19, k * 4)) , am: mins };
    });
    stops.forEach((s, k) => { const t = 6 * 60 + 35 + k * 8; s.pickup = pad(Math.floor(t / 60)) + ':' + pad(t % 60); const d = 14 * 60 + 40 + (stops.length - k) * 8; s.drop = pad(Math.floor(d / 60)) + ':' + pad(d % 60); });
    return { id, name, vehicle: reg, capacity: i % 3 === 2 ? 32 : 40, driver: drivers[i].id, attendant: attendants[i].id, stops, fee: [21000, 19500, 18000, 21000, 22500, 19500][i], km: 14 + i * 2 + (i % 2) * 3 };
  });
  const vehicles = routes.map((rt, i) => ({ reg: rt.vehicle, route: rt.id, make: i % 2 ? 'Tata Starbus 40' : 'Ashok Leyland Sunshine', year: 2019 + (i % 5), seats: rt.capacity, gps: 'GPS-' + (7100 + i), odometer: 42000 + i * 9123,
    insurance: addDays(TODAY, [210, 18, 140, 300, 75, -4][i]), fitness: addDays(TODAY, [95, 180, 26, 240, 160, 120][i]), permit: addDays(TODAY, [400, 330, 260, 12, 180, 510][i]), puc: addDays(TODAY, [40, 70, 22, 90, 9, 55][i]), lastService: addDays(TODAY, -[22, 61, 15, 40, 88, 30][i]) }));
  // Allocate students to routes (about a quarter ride the bus), leaving a few seats free on each bus; keep the demo family on Route 1
  const transportAlloc = {};
  transportAlloc.STU0801 = { route: 'R1', stop: 1, since: '2026-04-01' };
  transportAlloc.STU0402 = { route: 'R1', stop: 1, since: '2026-04-01' };
  const seatsLeft = Object.fromEntries(routes.map(rt => [rt.id, rt.capacity - 2 - (rt.id === 'R1' ? 2 : 0) - (rt.id === 'R5' ? 0 : 3)]));
  DB.students.forEach(s => {
    if (transportAlloc[s.id] || r() > (['LKG', 'UKG'].includes(s.grade) ? 0.2 : 0.27)) return;
    const open = routes.filter(rt => seatsLeft[rt.id] > 0); if (!open.length) return;
    const rt = open[Math.floor(r() * open.length)]; seatsLeft[rt.id]--;
    transportAlloc[s.id] = { route: rt.id, stop: Math.floor(r() * rt.stops.length), since: '2026-04-01' };
  });
  const transportRequests = [
    { id: 'TR1', studentId: DB.students[120].id, type: 'New allocation', route: 'R3', stop: 2, date: '2026-12-10', status: 'Pending', note: 'Moved house to Ulsoor' },
    { id: 'TR2', studentId: DB.students[333].id, type: 'Change stop', route: 'R5', stop: 4, date: '2026-12-11', status: 'Pending', note: 'Grandparents will drop at Lalbagh' },
    { id: 'TR3', studentId: DB.students[512].id, type: 'Discontinue', route: null, stop: null, date: '2026-12-08', status: 'Pending', note: 'Parent will drop from January' }
  ];

  /* ------------------------------ Hostel ------------------------------ */
  const blocks = [{ id: 'HB', name: 'Himalaya Block', gender: 'M', warden: byDept('Hostel')[0].id, floors: 3, roomsPerFloor: 8 }, { id: 'HG', name: 'Nilgiri Block', gender: 'F', warden: byDept('Hostel')[1].id, floors: 3, roomsPerFloor: 7 }];
  const rooms = [];
  blocks.forEach(b => { for (let f = 1; f <= b.floors; f++) for (let k = 1; k <= b.roomsPerFloor; k++) rooms.push({ id: b.id + '-' + f + pad(k), block: b.id, floor: f, no: f + pad(k), beds: k % 4 === 0 ? 2 : 4, type: k % 4 === 0 ? 'Twin (senior)' : 'Four-bed', ac: f === 3 }); });
  const hostelResidents = {};
  const hostelPool = DB.students.filter(s => ['VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'].includes(s.grade) && !transportAlloc[s.id] && s.id !== 'STU0801');
  hostelPool.forEach(s => {
    if (r() > 0.42) return;
    const b = s.gender === 'M' ? 'HB' : 'HG';
    const senior = ['XI', 'XII'].includes(s.grade);
    const free = rooms.filter(rm => rm.block === b && (senior ? true : rm.beds === 4) && Object.values(hostelResidents).filter(x => x.room === rm.id).length < rm.beds);
    if (!free.length) return;
    const rm = free[Math.floor(r() * Math.min(free.length, 6))];
    hostelResidents[s.id] = { room: rm.id, since: '2026-04-0' + between(1, 9), guardian: 'Local guardian · ' + pick(FIRST) + ' ' + pick(LAST), mess: r() < 0.7 ? 'Veg' : 'Non-veg' };
  });
  const residentIds = Object.keys(hostelResidents);
  const gatePasses = [
    { id: 'GP1', studentId: residentIds[2], type: 'Weekend home leave', out: '2026-12-18T16:00', in: '2026-12-20T18:00', by: 'Father', status: 'Pending' },
    { id: 'GP2', studentId: residentIds[7], type: 'Medical visit', out: '2026-12-14T10:30', in: '2026-12-14T13:00', by: 'School nurse', status: 'Out' },
    { id: 'GP3', studentId: residentIds[11], type: 'Weekend home leave', out: '2026-12-18T16:00', in: '2026-12-20T18:00', by: 'Mother', status: 'Pending' },
    { id: 'GP4', studentId: residentIds[15], type: 'Day outing', out: '2026-12-13T10:00', in: '2026-12-13T17:30', by: 'Local guardian', status: 'Returned' },
    { id: 'GP5', studentId: residentIds[20], type: 'Family function', out: '2026-12-19T08:00', in: '2026-12-21T19:00', by: 'Uncle (authorised)', status: 'Pending' }
  ];
  const messMenu = {
    Mon: ['Idli, sambar, chutney', 'Rice, dal, beans palya, curd', 'Sundal, tea', 'Chapati, paneer butter masala, rice, rasam'],
    Tue: ['Poha, banana', 'Bisi bele bath, raita, papad', 'Biscuits, milk', 'Chapati, mixed veg curry, rice, dal'],
    Wed: ['Dosa, aloo palya', 'Rice, sambar, cabbage poriyal', 'Bajji, tea', 'Veg biryani / chicken biryani, raita'],
    Thu: ['Upma, kesari bath', 'Chapati, chana masala, rice, curd', 'Fruit bowl', 'Rice, rasam, egg curry / mushroom curry'],
    Fri: ['Puri, sagu', 'Rice, dal tadka, bhindi fry, buttermilk', 'Corn chaat', 'Chapati, rajma, jeera rice'],
    Sat: ['Pongal, vada', 'Lemon rice, curd rice, pickle', 'Cake, milk', 'Pulao, kurma, payasam'],
    Sun: ['Aloo paratha, curd', 'Special meals', 'Popcorn', 'Chapati, kadai veg / fish fry, rice']
  };

  /* ------------------------------ Inventory & assets ------------------------------ */
  const ITEMS = [
    ['Stationery', 'A4 copier paper (ream)', 'ream', 280, 120, 240], ['Stationery', 'Whiteboard markers (box of 10)', 'box', 260, 40, 18], ['Stationery', 'Exam answer booklets', 'pc', 9, 4000, 2650], ['Stationery', 'Chalk (box)', 'box', 45, 60, 140], ['Stationery', 'Printer toner (HP 88A)', 'pc', 2400, 6, 3],
    ['Lab consumables', 'Hydrochloric acid 500 ml', 'bottle', 210, 15, 22], ['Lab consumables', 'Test tubes (pack of 25)', 'pack', 380, 10, 6], ['Lab consumables', 'Litmus paper booklet', 'pc', 35, 50, 84], ['Lab consumables', 'Microscope slides (box)', 'box', 190, 12, 15], ['Lab consumables', 'Copper sulphate 500 g', 'jar', 320, 5, 2],
    ['Housekeeping', 'Floor cleaner 5 L', 'can', 540, 20, 31], ['Housekeeping', 'Hand wash 5 L', 'can', 620, 15, 9], ['Housekeeping', 'Garbage bags (roll)', 'roll', 90, 80, 64], ['Housekeeping', 'Toilet rolls (pack of 12)', 'pack', 360, 25, 48],
    ['Sports', 'Football (size 5)', 'pc', 950, 10, 14], ['Sports', 'Cricket ball (leather)', 'pc', 420, 24, 11], ['Sports', 'Badminton shuttles (tube)', 'tube', 540, 20, 26],
    ['IT accessories', 'USB keyboard', 'pc', 450, 10, 7], ['IT accessories', 'USB mouse', 'pc', 280, 15, 19], ['IT accessories', 'HDMI cable 3 m', 'pc', 350, 8, 12], ['IT accessories', 'Projector lamp', 'pc', 6800, 2, 1],
    ['Uniform & books', 'School diary 2027', 'pc', 85, 200, 0], ['Uniform & books', 'Sports T-shirt (assorted)', 'pc', 320, 100, 186], ['Uniform & books', 'ID card holders', 'pc', 25, 150, 410],
    ['Medical', 'First-aid kit refill', 'kit', 750, 6, 4], ['Medical', 'Paracetamol 500 mg (strip)', 'strip', 18, 40, 72]
  ];
  const items = ITEMS.map(([cat, name, unit, cost, reorder, stock], i) => ({ id: 'IT' + pad(i + 1, 3), cat, name, unit, cost, reorder, stock, store: cat === 'Lab consumables' ? 'Science lab store' : cat === 'Medical' ? 'Infirmary' : cat === 'Sports' ? 'Sports room' : 'Main store' }));
  const vendors = [
    { id: 'V1', name: 'Sri Ganesh Stationers', cat: 'Stationery', gst: '29ABCDE1234F1Z5', phone: '+91 80 2654 1122', rating: 4.5 },
    { id: 'V2', name: 'Scientific Lab Supplies', cat: 'Lab consumables', gst: '29FGHIJ5678K1Z2', phone: '+91 80 2234 7788', rating: 4.2 },
    { id: 'V3', name: 'CleanCare Distributors', cat: 'Housekeeping', gst: '29KLMNO9012P1Z8', phone: '+91 80 4110 2290', rating: 3.9 },
    { id: 'V4', name: 'Champion Sports', cat: 'Sports', gst: '29PQRST3456U1Z1', phone: '+91 80 2558 6610', rating: 4.6 },
    { id: 'V5', name: 'Techline Computers', cat: 'IT accessories', gst: '29UVWXY7890Z1Z4', phone: '+91 80 4092 3311', rating: 4.1 },
    { id: 'V6', name: 'Print House Bengaluru', cat: 'Uniform & books', gst: '29ZABCD2345E1Z7', phone: '+91 80 2670 9045', rating: 4.0 },
    { id: 'V7', name: 'MedPlus Wholesale', cat: 'Medical', gst: '29EFGHI6789J1Z3', phone: '+91 80 2333 4400', rating: 4.4 }
  ];
  const purchaseOrders = [
    { id: 'PO-2026-041', vendor: 'V6', date: '2026-11-20', lines: [['IT022', 800, 82]], status: 'Approved', expected: '2026-12-20' },
    { id: 'PO-2026-042', vendor: 'V2', date: '2026-12-02', lines: [['IT007', 20, 365], ['IT010', 10, 310]], status: 'Pending approval', expected: '2026-12-16' },
    { id: 'PO-2026-039', vendor: 'V1', date: '2026-11-04', lines: [['IT001', 200, 272], ['IT003', 3000, 8.5]], status: 'Received', expected: '2026-11-12', received: '2026-11-11' },
    { id: 'PO-2026-040', vendor: 'V4', date: '2026-11-12', lines: [['IT016', 36, 410], ['IT015', 6, 920]], status: 'Received', expected: '2026-11-22', received: '2026-11-25' },
    { id: 'PO-2026-043', vendor: 'V5', date: '2026-12-09', lines: [['IT021', 2, 6600], ['IT018', 10, 440]], status: 'Draft', expected: '2026-12-23' },
    { id: 'PO-2026-044', vendor: 'V1', date: '2026-12-11', lines: [['IT001', 160, 272], ['IT003', 2500, 8.5]], status: 'Pending approval', expected: '2026-12-22' }
  ];
  const stockMoves = [
    { date: '2026-12-12', item: 'IT003', qty: -350, to: 'Examination cell', by: 'Store Keeper', note: 'Half-yearly exams' },
    { date: '2026-12-11', item: 'IT002', qty: -6, to: 'Middle school staff room', by: 'Store Keeper' },
    { date: '2026-12-11', item: 'IT006', qty: -4, to: 'Chemistry lab', by: 'Lab Assistant' },
    { date: '2026-12-10', item: 'IT011', qty: -8, to: 'Housekeeping', by: 'Store Keeper' },
    { date: '2026-11-25', item: 'IT016', qty: 36, to: 'Received · PO-2026-040', by: 'Store Keeper' },
    { date: '2026-11-11', item: 'IT003', qty: 3000, to: 'Received · PO-2026-039', by: 'Store Keeper' }
  ];
  const ASSETS = [
    ['Smart board 86" (classrooms)', 'IT & AV', 28, 185000, '2023-06-15', 7], ['Projector (labs & AV room)', 'IT & AV', 9, 62000, '2022-04-20', 5], ['Desktop computer (computer lab)', 'IT & AV', 42, 48000, '2024-05-10', 5],
    ['Laptop (staff)', 'IT & AV', 18, 64000, '2025-06-01', 4], ['School bus (40-seater)', 'Vehicles', 4, 2850000, '2021-03-12', 10], ['School bus (32-seater)', 'Vehicles', 2, 2240000, '2023-01-18', 10],
    ['Compound microscope', 'Laboratory', 24, 14500, '2022-07-08', 10], ['Physics lab kit (CBSE)', 'Laboratory', 8, 38000, '2023-07-01', 8], ['Classroom desk & bench', 'Furniture', 640, 6800, '2020-05-20', 12],
    ['Staff room furniture set', 'Furniture', 6, 92000, '2021-05-30', 12], ['Diesel generator 125 kVA', 'Infrastructure', 1, 1450000, '2020-02-10', 15], ['Water purifier (RO 200 LPH)', 'Infrastructure', 3, 135000, '2024-01-15', 8],
    ['CCTV camera system (64 ch.)', 'Security', 1, 680000, '2023-09-01', 7], ['Hostel beds & mattresses', 'Hostel', 150, 11500, '2022-04-01', 10], ['Gym & sports equipment', 'Sports', 1, 520000, '2024-03-12', 8]
  ];
  const LOC = { 'IT & AV': 'Classrooms / labs', Vehicles: 'Transport yard', Laboratory: 'Science labs', Furniture: 'Academic blocks', Infrastructure: 'Utility block', Security: 'Campus-wide', Hostel: 'Hostel blocks', Sports: 'Sports complex' };
  const assets = ASSETS.map(([name, cat, qty, cost, bought, life], i) => ({ id: 'AST-' + pad(i + 1, 3), tag: 'DPC/' + cat.split(' ')[0].toUpperCase().slice(0, 3) + '/' + pad(i + 1, 3), name, cat, qty, cost, bought, life, location: LOC[cat],
    amc: ['IT & AV', 'Infrastructure', 'Security', 'Vehicles'].includes(cat) ? addDays(TODAY, [45, 12, 160, 280, 20, 90, 0, 0, 0, 0, 25, 200, 8, 0, 0][i] || 120) : null, condition: [ 'Good', 'Needs repair', 'Good', 'Good', 'Good', 'Good', 'Good', 'Good', 'Fair', 'Good', 'Good', 'Good', 'Good', 'Fair', 'Good'][i] }));
  const maintenance = [
    { id: 'MT1', asset: 'AST-002', issue: 'Projector in Chemistry lab shows colour cast; lamp near end of life', raised: '2026-12-09', by: 'Lab Assistant', status: 'Open', priority: 'High' },
    { id: 'MT2', asset: 'AST-009', issue: '14 benches in Block B need re-varnishing and two have broken legs', raised: '2026-12-04', by: 'Housekeeping', status: 'In progress', priority: 'Medium' },
    { id: 'MT3', asset: 'AST-011', issue: 'Generator quarterly service due', raised: '2026-12-01', by: 'Electrician', status: 'Scheduled', priority: 'Medium' },
    { id: 'MT4', asset: 'AST-001', issue: 'Smart board touch not responding in VII-B', raised: '2026-11-27', by: 'IT Administrator', status: 'Resolved', priority: 'High' }
  ];

  /* ------------------------------ Library circulation ------------------------------ */
  const BOOKS = [
    ['The Story of My Experiments with Truth', 'M. K. Gandhi', 'Biography', 4], ['Wings of Fire', 'A. P. J. Abdul Kalam', 'Biography', 6], ['Malgudi Days', 'R. K. Narayan', 'Fiction', 5], ['Swami and Friends', 'R. K. Narayan', 'Fiction', 4],
    ['The Room on the Roof', 'Ruskin Bond', 'Fiction', 5], ['The Blue Umbrella', 'Ruskin Bond', 'Fiction', 6], ['Panchatantra Tales', 'Vishnu Sharma (retold)', 'Children', 8], ['Tenali Raman Stories', 'Anonymous (retold)', 'Children', 6],
    ['The Discovery of India', 'Jawaharlal Nehru', 'History', 3], ['India After Gandhi', 'Ramachandra Guha', 'History', 2], ['A Brief History of Time', 'Stephen Hawking', 'Science', 3], ['The Selfish Gene', 'Richard Dawkins', 'Science', 2],
    ['Surely You’re Joking, Mr. Feynman!', 'Richard Feynman', 'Science', 2], ['The Man Who Knew Infinity', 'Robert Kanigel', 'Biography', 3], ['Ignited Minds', 'A. P. J. Abdul Kalam', 'Non-fiction', 4], ['The Jungle Book', 'Rudyard Kipling', 'Classics', 5],
    ['Treasure Island', 'R. L. Stevenson', 'Classics', 4], ['Little Women', 'Louisa May Alcott', 'Classics', 3], ['Charlotte’s Web', 'E. B. White', 'Children', 5], ['Matilda', 'Roald Dahl', 'Children', 6],
    ['Harry Potter and the Philosopher’s Stone', 'J. K. Rowling', 'Fiction', 6], ['The Hobbit', 'J. R. R. Tolkien', 'Fiction', 3], ['Animal Farm', 'George Orwell', 'Classics', 4], ['To Kill a Mockingbird', 'Harper Lee', 'Classics', 3],
    ['Concepts of Physics Vol. 1', 'H. C. Verma', 'Reference', 8], ['Mathematics for Class X (RD)', 'R. D. Sharma', 'Reference', 10], ['Oxford Student Atlas for India', 'Oxford', 'Reference', 6], ['Learner’s Dictionary of English', 'Oxford', 'Reference', 8],
    ['The Diary of a Young Girl', 'Anne Frank', 'Biography', 3], ['Gitanjali', 'Rabindranath Tagore', 'Poetry', 3], ['Amar Chitra Katha: Shivaji', 'Amar Chitra Katha', 'Comics', 6], ['Tinkle Digest 312', 'Tinkle', 'Comics', 5],
    ['The Alchemist', 'Paulo Coelho', 'Fiction', 4], ['Sapiens: A Brief History of Humankind', 'Yuval Noah Harari', 'History', 2], ['Number Theory for Beginners', 'André Weil', 'Science', 1], ['Ponniyin Selvan (English, Vol. 1)', 'Kalki Krishnamurthy', 'Fiction', 2]
  ];
  let acc = 1001;
  const books = BOOKS.map(([title, author, cat, copies], i) => ({ id: 'BK' + pad(i + 1, 3), title, author, cat, copies, isbn: '978-81-' + between(1000, 9999) + '-' + between(100, 999) + '-' + (i % 10), shelf: cat.slice(0, 3).toUpperCase() + '-' + pad(between(1, 24)), acc: Array.from({ length: copies }, () => 'ACC' + (acc++)) }));
  const members = () => DB.students.filter(s => !['LKG', 'UKG'].includes(s.grade));
  const loans = [];
  const memberPool = members();
  for (let i = 0; i < 70; i++) {
    const b = books[Math.floor(r() * books.length)];
    const on = loans.filter(l => l.book === b.id && !l.returned).length; if (on >= b.copies) continue;
    const st = memberPool[Math.floor(r() * memberPool.length)];
    const issued = addDays(TODAY, -between(1, 34)); const due = addDays(issued, 14);
    const returned = r() < 0.38 ? addDays(issued, between(4, 18)) : null;
    loans.push({ id: 'LN' + pad(i + 1, 3), book: b.id, copy: b.acc[on], member: st.id, issued, due, returned, fine: 0 });
  }
  // The demo student has one current and one overdue loan
  loans.push({ id: 'LN901', book: 'BK002', copy: books[1].acc[5], member: 'STU0801', issued: '2026-12-05', due: '2026-12-19', returned: null, fine: 0 });
  loans.push({ id: 'LN902', book: 'BK011', copy: books[10].acc[2], member: 'STU0801', issued: '2026-11-21', due: '2026-12-05', returned: null, fine: 0 });
  loans.push({ id: 'LN903', book: 'BK020', copy: books[19].acc[4], member: 'STU0402', issued: '2026-12-08', due: '2026-12-22', returned: null, fine: 0 });
  const reservations = [{ id: 'RS1', book: 'BK021', member: DB.students[640].id, date: '2026-12-10', status: 'Waiting' }, { id: 'RS2', book: 'BK010', member: DB.students[700].id, date: '2026-12-12', status: 'Waiting' }];

  /* ------------------------------ Finance ------------------------------ */
  const ACCOUNTS = [
    ['1001', 'Cash in hand', 'Asset'], ['1002', 'HDFC Bank · current account', 'Asset'], ['1003', 'Payment gateway settlement', 'Asset'], ['1101', 'Fee receivable', 'Asset'],
    ['2001', 'Statutory dues payable (PF / ESI / PT / TDS)', 'Liability'], ['2002', 'Vendor payables', 'Liability'], ['2003', 'Caution deposits', 'Liability'],
    ['4001', 'Tuition fee', 'Income'], ['4002', 'Transport fee', 'Income'], ['4003', 'Hostel & mess fee', 'Income'], ['4004', 'Admission & registration fee', 'Income'], ['4005', 'Other income (events, sale of uniforms)', 'Income'], ['4006', 'Library fines', 'Income'],
    ['5001', 'Salaries & wages', 'Expense'], ['5002', 'Employer PF & ESI contribution', 'Expense'], ['5003', 'Transport: fuel & maintenance', 'Expense'], ['5004', 'Electricity & water', 'Expense'], ['5005', 'Repairs & maintenance', 'Expense'],
    ['5006', 'Purchases: stationery & consumables', 'Expense'], ['5007', 'Mess provisions', 'Expense'], ['5008', 'Events & activities', 'Expense'], ['5009', 'Administrative expenses', 'Expense'], ['5010', 'Software & subscriptions', 'Expense']
  ].map(([code, name, type]) => ({ code, name, type }));
  const FY_MONTHS = ['2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
  let vouchers = [];
  const V = (date, type, dr, cr, amount, narration) => vouchers.push({ id: '', date, type, dr, cr, amount: Math.round(amount), narration });
  const monthlyPayroll = staff.reduce((a, s) => a + s.basic * 1.62, 0);
  FY_MONTHS.forEach((m, i) => {
    const qMonth = [0, 3, 6].includes(i);
    const d = k => m + '-' + pad(k);
    if (qMonth) {
      V(d(10), 'Receipt', '1002', '4001', 1.06e7 * (1 - i * 0.01), 'Tuition fee · quarter instalment collections (bank)');
      V(d(12), 'Receipt', '1003', '4001', 0.62e7, 'Tuition fee · online collections via payment gateway');
      V(d(10), 'Receipt', '1002', '4002', 0.29e7, 'Transport fee · quarter instalment');
      V(d(10), 'Receipt', '1002', '4003', 0.31e7, 'Hostel & mess fee · quarter instalment');
    } else {
      V(d(14), 'Receipt', '1002', '4001', between(4, 9) * 1e5, 'Tuition fee · late and part payments');
      V(d(15), 'Receipt', '1001', '4005', between(40, 160) * 1e3, i === 1 ? 'Sale of uniforms and diaries' : 'Event and activity contributions');
    }
    if (i < 3) V(d(5), 'Receipt', '1002', '4004', [18.5e5, 6.2e5, 2.1e5][i], 'Admission & registration fees');
    V(d(28), 'Payment', '5001', '1002', monthlyPayroll * 0.86, 'Net salaries · ' + m);
    V(d(28), 'Journal', '5001', '2001', Math.round(monthlyPayroll * 0.16) - Math.round(monthlyPayroll * 0.07), 'Salary deductions payable · ' + m); // with the employer's share, this is what is remitted next month
    V(d(28), 'Journal', '5002', '2001', monthlyPayroll * 0.07, 'Employer PF & ESI contribution · ' + m);
    if (i > 0) V(d(7), 'Payment', '2001', '1002', monthlyPayroll * 0.16, 'Statutory dues remitted (PF, ESI, PT, TDS)');
    V(d(6), 'Payment', '5003', '1002', between(31, 42) * 1e4, 'Diesel and bus servicing');
    V(d(9), 'Payment', '5004', '1002', between(26, 38) * 1e4, 'BESCOM electricity and BWSSB water bills');
    V(d(18), 'Payment', '5007', '1002', between(24, 30) * 1e4, 'Mess provisions · vegetables, grains, dairy');
    V(d(3), 'Contra', '1001', '1002', 1e5, 'Cash withdrawn for petty expenses');
    V(d(20), 'Payment', '5005', '1001', between(4, 16) * 1e4, 'Repairs · plumbing, electrical, carpentry');
    V(d(21), 'Payment', '5009', '1001', between(3, 7) * 1e4, 'Office expenses, postage, printing');
    if (i % 3 === 1) V(d(22), 'Payment', '5008', '1002', between(12, 45) * 1e4, ['', 'Investiture ceremony', '', '', 'Independence Day & sports meet', '', '', 'Annual day rehearsals', ''][i] || 'School events');
    if (i % 2 === 0) V(d(25), 'Journal', '5006', '2002', between(8, 22) * 1e4, 'Stationery and lab consumables (vendor bills)');
    if (i % 3 === 2) V(d(26), 'Payment', '2002', '1002', between(15, 30) * 1e4, 'Vendor payments released');
    V(d(27), 'Contra', '1002', '1003', qMonth ? 0.54e7 : between(2, 4) * 1e5, 'Gateway settlement to bank');
    if (i === 0 || i === 6) V(d(16), 'Payment', '5010', '1002', 3.4e5, 'Platform subscription · DynPro Campus');
  });
  // The books stop at the demo date, and voucher numbers follow the dates
  vouchers = vouchers.filter(v => v.date <= TODAY).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  vouchers.forEach((v, i) => { v.id = ({ Receipt: 'RV', Payment: 'PV', Journal: 'JV', Contra: 'CV' }[v.type]) + '-' + pad(i + 1, 4); });
  const budget = { '5001': 4.3e7, '5002': 0.33e7, '5003': 0.48e7, '5004': 0.42e7, '5005': 0.14e7, '5006': 0.12e7, '5007': 0.34e7, '5008': 0.18e7, '5009': 0.07e7, '5010': 0.08e7,
    '4001': 7.6e7, '4002': 1.15e7, '4003': 1.25e7, '4004': 0.3e7, '4005': 0.12e7, '4006': 0.002e7 };
  const feeHeads = [
    { id: 'FH1', name: 'Tuition fee', basis: 'Annual · 4 instalments', bands: { 'Pre-Primary': 52000, Primary: 60000, Middle: 68000, Secondary: 76000, 'Senior Secondary': 84000 }, refundable: false },
    { id: 'FH2', name: 'Annual charges (sports, library, activities)', basis: 'Annual · with Q1', bands: { 'Pre-Primary': 6000, Primary: 7500, Middle: 8500, Secondary: 9000, 'Senior Secondary': 9500 }, refundable: false },
    { id: 'FH3', name: 'Laboratory fee', basis: 'Annual · with Q1', bands: { 'Pre-Primary': 0, Primary: 0, Middle: 2500, Secondary: 3500, 'Senior Secondary': 6000 }, refundable: false },
    { id: 'FH4', name: 'Admission fee', basis: 'One-time · new students', bands: { 'Pre-Primary': 25000, Primary: 25000, Middle: 30000, Secondary: 30000, 'Senior Secondary': 35000 }, refundable: false },
    { id: 'FH5', name: 'Caution deposit', basis: 'One-time · refundable', bands: { 'Pre-Primary': 10000, Primary: 10000, Middle: 10000, Secondary: 10000, 'Senior Secondary': 10000 }, refundable: true }
  ];
  const instalments = [{ q: 'Q1', due: '2026-04-10', share: 25 }, { q: 'Q2', due: '2026-07-10', share: 25 }, { q: 'Q3', due: '2026-10-10', share: 25 }, { q: 'Q4', due: '2027-01-10', share: 25 }];
  const lateFee = { graceDays: 10, perDay: 25, cap: 1500 };
  const concessionTypes = [
    { id: 'CN1', name: 'Sibling concession', rule: '10% of tuition for the second child onwards', pct: 10 },
    { id: 'CN2', name: 'Staff ward', rule: '50% of tuition for children of permanent staff', pct: 50 },
    { id: 'CN3', name: 'Merit scholarship', rule: '25% of tuition for 95%+ in the previous board exam', pct: 25 },
    { id: 'CN4', name: 'RTE 25% quota', rule: 'Full tuition reimbursed by the state under RTE Act section 12(1)(c)', pct: 100 },
    { id: 'CN5', name: 'Financial hardship', rule: 'Case-by-case; principal and management approval', pct: 0 }
  ];
  const concessions = [
    { id: 'C1', studentId: 'STU0402', type: 'CN1', pct: 10, status: 'Approved', by: 'Principal', date: '2026-04-02' },
    ...DB.students.filter((s, i) => i % 41 === 7).slice(0, 14).map((s, i) => ({ id: 'C' + (i + 2), studentId: s.id, type: ['CN1', 'CN1', 'CN3', 'CN4', 'CN2', 'CN1', 'CN4'][i % 7], pct: [10, 10, 25, 100, 50, 10, 100][i % 7], status: 'Approved', by: 'Principal', date: '2026-04-' + pad(3 + i) })),
    { id: 'C90', studentId: DB.students[455].id, type: 'CN5', pct: 40, status: 'Pending', by: null, date: '2026-12-08', note: 'Father lost job in October; requests 40% for Q4' },
    { id: 'C91', studentId: DB.students[610].id, type: 'CN3', pct: 25, status: 'Pending', by: null, date: '2026-12-11', note: 'Scored 96.4% in Class X CBSE 2026' }
  ];
  const gatewayTxns = [];
  DB.fees.filter((f, i) => i % 9 === 0).slice(0, 34).forEach((f, i) => { const st = i % 11 === 5 ? 'Failed' : i < 4 ? 'Pending settlement' : 'Settled'; gatewayTxns.push({ id: 'pay_' + (8200000 + i * 731).toString(36).toUpperCase(), studentId: f.studentId, amount: f.installments[2].amount, method: ['UPI', 'UPI', 'Card', 'Net banking', 'UPI'][i % 5], date: addDays('2026-10-02', i % 12) + 'T' + pad(9 + i % 10) + ':' + pad(i * 7 % 60), status: st, fee: st === 'Failed' ? 0 : Math.round(f.installments[2].amount * (i % 5 === 2 ? 0.018 : 0.008)) }); });

  window.ERPDB = { TODAY, addDays, staff, staffById: Object.fromEntries(staff.map(s => [s.id, s])), staffByTeacher: Object.fromEntries(staff.filter(s => s.teacherId).map(s => [s.teacherId, s])), staffAttendance, staffLeave, leaveBalance, LEAVE_TYPES,
    routes, routeById: Object.fromEntries(routes.map(x => [x.id, x])), vehicles, transportAlloc, transportRequests, SCHOOL_XY,
    blocks, rooms, hostelResidents, gatePasses, messMenu,
    items, vendors, purchaseOrders, stockMoves, assets, maintenance,
    books, bookById: Object.fromEntries(books.map(b => [b.id, b])), loans, reservations,
    ACCOUNTS, FY_MONTHS, vouchers, budget, feeHeads, instalments, lateFee, concessionTypes, concessions, gatewayTxns };
})();
