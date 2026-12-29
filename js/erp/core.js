/* =========================================================================
   ERP core: persisted ERP state, shared calculations (payroll, ledger,
   depreciation, fines) and the Operations Overview page.
   All data lives in the browser (demo only).
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, fmtDate, inr, stat, status, pageHead, bar, chart, scalesY, PALETTE } = UI;
  const S = () => State.get();
  const X = ERPDB;
  const VERSION = 6;
  const clone = o => JSON.parse(JSON.stringify(o));

  // Mutable collections are copied into saved state on first use, so the demo can change them
  const MUTABLE = ['staffAttendance', 'staffLeave', 'leaveBalance', 'transportAlloc', 'transportRequests', 'vehicles', 'hostelResidents', 'gatePasses', 'messMenu', 'items', 'purchaseOrders', 'stockMoves', 'assets', 'maintenance',
    'loans', 'reservations', 'vouchers', 'feeHeads', 'lateFee', 'concessions', 'gatewayTxns',
    // phase 2
    'leads', 'visitors', 'earlyPickups', 'lateComers', 'postal', 'healthVisits', 'healthRecords', 'holidays', 'events', 'bookings', 'openings', 'applicants', 'onboarding', 'appraisals', 'training', 'exits',
    'products', 'wallets', 'sales', 'alumni', 'campaigns', 'settings', 'refunds', 'examMarks', 'ttDrafts', 'invigilation', 'booksAdded', 'staffTransfers', 'pickupAuth'];
  let booksMerged = false, staffMerged = false, vouchersChecked = false;
  function db() {
    const s = S();
    if (!s.erp || s.erp.v !== VERSION) {
      s.erp = { v: VERSION, payroll: {}, subs: {}, nightRoll: {}, log: [], seq: 100, approvalSteps: { 'po:PO-2026-044': 2 }, feePaid: [] }; // this order has passed Stores and Accounts
      MUTABLE.forEach(k => { s.erp[k] = clone(X[k]); });
      ['2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'].forEach(m => { s.erp.payroll[m] = { status: 'Paid', lop: {}, hold: [], paidOn: m + '-28' }; });
      s.erp.payroll['2026-12'] = { status: 'Not started', lop: {}, hold: [] };
      // Staff absent without leave this month start with one loss-of-pay day
      Object.entries(X.staffAttendance).forEach(([id, a]) => { if (a.status === 'Absent') s.erp.payroll['2026-12'].lop[id] = 1; });
      State.save();
    }
    // A browser that saved its data before new staff were added gets their records
    if (!staffMerged) { staffMerged = true; X.staff.forEach(p => { ['staffAttendance', 'leaveBalance', 'appraisals'].forEach(k => { if (!s.erp[k][p.id] && X[k][p.id]) s.erp[k][p.id] = clone(X[k][p.id]); }); }); const had = new Set(s.erp.training.map(t => t.staffId)); if (X.staff.length > 57 && !had.has(X.staff[57].id)) s.erp.training.push(...clone(X.training.filter(t => X.staff.indexOf(X.staffById[t.staffId]) >= 57))); }
    // A browser that saved older sample vouchers gets the current ones. Posted vouchers have `auto` set and are kept; one whose number is now taken gets the next free number.
    if (!vouchersChecked) { vouchersChecked = true; const sample = v => v.auto === undefined; if (JSON.stringify(s.erp.vouchers.filter(sample)) !== JSON.stringify(X.vouchers)) { const posted = s.erp.vouchers.filter(v => !sample(v)), no = v => +v.id.split('-')[1]; let last = Math.max(X.vouchers.length, ...posted.map(no)); posted.forEach(v => { if (no(v) <= X.vouchers.length) v.id = v.id.slice(0, 3) + String(++last).padStart(4, '0'); }); s.erp.vouchers = clone(X.vouchers).concat(posted); State.save(); } }
    // Books imported in Settings join the catalogue
    if (!booksMerged) { booksMerged = true; (s.erp.booksAdded || []).forEach(b => { if (!X.bookById[b.id]) { X.books.push(b); X.bookById[b.id] = b; } }); }
    return s.erp;
  }
  const save = () => State.save();
  const nextId = p => { const d = db(); d.seq = (d.seq || 100) + 1; return p + d.seq; };
  function log(text, area) { const d = db(); d.log.unshift({ at: new Date().toISOString(), text, area, by: App.me ? App.me().name : 'Admin' }); d.log = d.log.slice(0, 60); }

  /* ------------------------------ Money ------------------------------ */
  const lakh = n => '₹' + (n / 1e5).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' L';
  const crore = n => Math.abs(n) >= 1e7 ? '₹' + (n / 1e7).toFixed(2) + ' Cr' : lakh(n);
  const money = n => Math.abs(n) >= 1e5 ? crore(n) : inr(n);
  const monthLabel = m => { const [y, mo] = m.split('-'); return UI.MONTHS[+mo - 1] + ' ' + y; };

  /* ------------------------------ Payroll ------------------------------ */
  function slabTax(annual) {
    const taxable = Math.max(0, annual - 75000);
    if (taxable <= 1200000) return 0; // rebate under the new regime
    const slabs = [[400000, 0], [800000, 0.05], [1200000, 0.10], [1600000, 0.15], [2000000, 0.20], [2400000, 0.25], [Infinity, 0.30]];
    let tax = 0, prev = 0;
    slabs.forEach(([cap, rate]) => { if (taxable > prev) tax += (Math.min(taxable, cap) - prev) * rate; prev = cap; });
    return tax * 1.04;
  }
  function payslip(staffId, month) {
    const s = X.staffById[staffId]; const run = db().payroll[month] || { lop: {} };
    const R = (db().settings || X.settings).salary; // salary rules from Settings
    const basic = s.basic, hra = Math.round(basic * R.hra / 100), da = Math.round(basic * R.da / 100), conv = R.conveyance, special = Math.round(basic * R.special / 100);
    const gross = basic + hra + da + conv + special;
    const lop = (run.lop || {})[staffId] || 0;
    const lopAmt = Math.round(gross / 30 * lop);
    const earned = gross - lopAmt;
    const pf = Math.round(Math.min(basic, R.pfCap) * R.pfRate / 100);
    const esi = gross <= R.esiLimit ? Math.round(earned * R.esiRate / 100) : 0;
    const pt = earned >= R.ptThreshold ? R.pt : 0;
    const tds = Math.round(slabTax(gross * 12) / 12);
    const ded = pf + esi + pt + tds;
    return { s, month, lop, earnings: [['Basic', basic], ['House rent allowance', hra], ['Dearness allowance', da], ['Conveyance', conv], ['Special allowance', special]], gross, lopAmt, earned,
      deductions: [[`Provident fund (${R.pfRate}%)`, pf], [`ESI (${R.esiRate}%)`, esi], ['Professional tax', pt], ['Income tax (TDS)', tds]], ded, net: earned - ded, employer: Math.round(Math.min(basic, R.pfCap) * R.pfRate / 100 + (gross <= R.esiLimit ? earned * 0.0325 : 0)) };
  }
  const payrollTotals = month => X.staff.filter(s => !(db().payroll[month].hold || []).includes(s.id)).map(s => payslip(s.id, month)).reduce((a, p) => ({ gross: a.gross + p.earned, net: a.net + p.net, ded: a.ded + p.ded, employer: a.employer + p.employer, count: a.count + 1 }), { gross: 0, net: 0, ded: 0, employer: 0, count: 0 });

  /* ------------------------------ Ledger ------------------------------ */
  if (!X.ACCOUNTS.find(a => a.code === '3001')) X.ACCOUNTS.push({ code: '3001', name: 'General fund (opening balance)', type: 'Fund' });
  const accById = Object.fromEntries(X.ACCOUNTS.map(a => [a.code, a]));
  const OPENING = { '1001': [240000, 0], '1002': [18500000, 0], '2003': [0, 7800000], '3001': [0, 10940000] };
  // Fee counter collections made in the original Fee Records screen become receipt vouchers
  function allVouchers() {
    const extra = Object.entries(S().feePayments || {}).filter(([, amt]) => amt > 0).map(([sid, amt], i) => ({ id: 'RV-C' + (i + 1), date: X.TODAY, type: 'Receipt', dr: '1002', cr: '4001', amount: +amt, narration: 'Fee collected · ' + ((DB.studentById[sid] || {}).name || sid), auto: true }));
    return db().vouchers.concat(extra).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  }
  function balances(upto) {
    const b = {}; X.ACCOUNTS.forEach(a => { const o = OPENING[a.code] || [0, 0]; b[a.code] = { dr: o[0], cr: o[1] }; });
    allVouchers().forEach(v => { if (upto && v.date > upto) return; b[v.dr].dr += v.amount; b[v.cr].cr += v.amount; });
    return b;
  }
  const natural = (code, b) => { const a = accById[code]; const x = b[code]; return ['Asset', 'Expense'].includes(a.type) ? x.dr - x.cr : x.cr - x.dr; };
  function addVoucher(type, dr, cr, amount, narration, date) {
    const pre = { Receipt: 'RV', Payment: 'PV', Journal: 'JV', Contra: 'CV' }[type];
    const last = db().vouchers.reduce((n, v) => Math.max(n, +v.id.split('-')[1] || 0), 0);
    const v = { id: pre + '-' + String(last + 1).padStart(4, '0'), date: date || X.TODAY, type, dr, cr, amount: Math.round(amount), narration, auto: true };
    db().vouchers.push(v); return v;
  }

  /* ------------------------------ Other shared calculations ------------------------------ */
  function bookValue(a) {
    const years = (new Date(X.TODAY) - new Date(a.bought)) / (365.25 * 86400000);
    const total = a.cost * a.qty; const dep = Math.min(total, total / a.life * years);
    return { total, dep: Math.round(dep), value: Math.round(total - dep), years };
  }
  const days = (a, b) => Math.round((new Date(b + 'T00:00') - new Date(a + 'T00:00')) / 86400000);
  const FINE_PER_DAY = 2;
  const loanFine = l => l.returned ? (l.fine || 0) : Math.max(0, days(l.due, X.TODAY)) * FINE_PER_DAY;
  const stockStatus = it => it.stock <= 0 ? 'Out of stock' : it.stock <= it.reorder ? 'Low stock' : 'In stock';
  const docStatus = d => { const n = days(X.TODAY, d); return n < 0 ? 'Expired' : n <= 30 ? 'Expiring' : 'Valid'; };
  const riders = routeId => Object.entries(db().transportAlloc).filter(([, a]) => a.route === routeId).map(([sid, a]) => Object.assign({ student: DB.studentById[sid] }, a)).filter(x => x.student);
  const occupants = roomId => Object.entries(db().hostelResidents).filter(([, h]) => h.room === roomId).map(([sid, h]) => Object.assign({ student: DB.studentById[sid] }, h)).filter(x => x.student);
  const person = id => DB.studentById[id] || X.staffById[id] || { name: id };
  // One day of a Knowledge Park class, with the changes made to its timetable
  const lessonsOn = (sec, day) => { const e = (State.get().timetableEdits || {})[sec] || {}; return ((DB.timetables[sec] || {})[day] || []).map((c, p) => e[day + p] !== undefined ? e[day + p] : c); };
  const row = lessonsOn;
  const absentTeachers = () => X.staff.filter(s => s.teacherId && ['On Leave', 'Absent'].includes((db().staffAttendance[s.id] || {}).status));

  /* ------------------------------ Shared UI bits ------------------------------ */
  const seg = (list, active, attr) => `<div class="seg" ${attr || ''}>${list.map(([id, label]) => `<button data-seg="${id}" class="${id === active ? 'active' : ''}">${label}</button>`).join('')}</div>`;
  function wireSeg(root, onChange) { $$('[data-seg]', root).forEach(b => b.onclick = () => { $$('[data-seg]', b.parentElement).forEach(x => x.classList.toggle('active', x === b)); onChange(b.dataset.seg); }); }
  const demoNote = text => `<div class="callout warn mb">${icon('info')}<span><b>Demo:</b> ${text}</span></div>`;
  // Tabbed page: tabs drive an inner area; the hash param picks the first tab
  function tabbed(el, list, param, renderTab) {
    const first = list.find(t => t.id === param) ? param : list[0].id;
    const tabsEl = document.createElement('div'); tabsEl.className = 'mb';
    const body = document.createElement('div');
    el.append(tabsEl, body);
    let cleanup = null;
    const show = id => { if (cleanup) { try { cleanup(); } catch (e) { /* ignore */ } cleanup = null; } UI.destroyCharts(); body.innerHTML = ''; cleanup = renderTab(id, body) || null; history.replaceState(null, '', '#/' + Nav.parse().page + '/' + id); };
    UI.tabs(tabsEl, list, first, show);
    show(first);
    return () => { if (cleanup) cleanup(); };
  }

  /* ============================ Operations Overview ============================ */
  Nav.register('operations', {
    title: 'Operations Overview',
    render(el) {
      const d = db();
      const fees = DB.fees.map(f => { const extra = S().feePayments[f.studentId] || 0; return { annual: f.annual, paid: f.paid + extra, due: extra ? 0 : f.due, status: extra ? 'Paid' : f.status }; });
      const collected = fees.reduce((a, f) => a + f.paid, 0), expected = fees.reduce((a, f) => a + f.annual * 0.75, 0);
      const run = d.payroll['2026-12']; const pt = payrollTotals('2026-12');
      const seats = X.routes.reduce((a, r) => a + r.capacity, 0), riding = Object.keys(d.transportAlloc).length;
      const beds = X.rooms.reduce((a, r) => a + r.beds, 0), residents = Object.keys(d.hostelResidents).length;
      const low = d.items.filter(i => stockStatus(i) !== 'In stock');
      const overdue = d.loans.filter(l => !l.returned && l.due < X.TODAY);
      const docs = d.vehicles.flatMap(v => [['Insurance', v.insurance], ['Fitness', v.fitness], ['Permit', v.permit], ['PUC', v.puc]].filter(x => docStatus(x[1]) !== 'Valid').map(x => ({ v, doc: x[0], date: x[1] })));
      const presentStaff = Object.values(d.staffAttendance).filter(a => ['Present', 'Late'].includes(a.status)).length;
      const b = balances(); const cash = natural('1001', b) + natural('1002', b) + natural('1003', b);
      const subsToday = (d.subs[X.TODAY] || {});
      const uncovered = absentTeachers().reduce((n, s) => n + Object.keys(DB.timetables).reduce((k, sec) => k + lessonsOn(sec, 'Mon').filter((p, i) => p && p.teacher === s.teacherId && !subsToday[sec + '|' + i]).length, 0), 0);
      const todo = [
        [uncovered, 'periods without a substitute today', 'substitutions', 'swap', 'bad'],
        [d.staffLeave.filter(l => l.status === 'Pending').length, 'staff leave requests to approve', 'staff:leave', 'calendar', 'amber'],
        [run.status === 'Not started' ? 1 : 0, 'December payroll not yet run', 'payroll', 'briefcase', 'amber'],
        [d.concessions.filter(c => c.status === 'Pending').length, 'fee concession requests', 'fee-setup:concessions', 'receipt', 'amber'],
        [d.purchaseOrders.filter(p => p.status === 'Pending approval').length, 'purchase orders awaiting approval', 'inventory:orders', 'package', 'amber'],
        [low.length, 'stock items at or below reorder level', 'inventory:stock', 'alert', 'bad'],
        [docs.length, 'vehicle documents expired or expiring', 'transport:fleet', 'bus', 'bad'],
        [d.transportRequests.filter(t => t.status === 'Pending').length, 'transport change requests', 'transport:requests', 'map', 'amber'],
        [d.gatePasses.filter(g => g.status === 'Pending').length, 'hostel gate passes to approve', 'hostel:passes', 'bed', 'amber'],
        [overdue.length, 'library books overdue', 'library-desk:overdue', 'book', 'amber'],
        [d.maintenance.filter(m => m.status === 'Open').length, 'open maintenance tickets', 'inventory:maintenance', 'settings', 'amber']
      ].filter(t => t[0] > 0);
      el.innerHTML = pageHead('Operations Overview', `${esc(DB.school.name)} · Knowledge Park · ${fmtDate(X.TODAY)} · finance, people and campus services in one place`) + `
        <div class="kpi-row mb">
          ${stat({ icon: 'wallet', tint: 'indigo', label: 'Fee collection (Q1–Q3)', value: Math.round(collected / expected * 100) + '%', sub: crore(collected) + ' of ' + crore(expected), link: 'fees' })}
          ${stat({ icon: 'landmark', tint: 'teal', label: 'Cash & bank', value: crore(cash), sub: 'Cash, HDFC and gateway', link: 'accounts' })}
          ${stat({ icon: 'briefcase', tint: 'amber', label: 'December payroll', value: crore(pt.net), sub: run.status + ' · ' + pt.count + ' staff', link: 'payroll' })}
          ${stat({ icon: 'users', tint: 'pink', label: 'Staff present today', value: presentStaff + ' / ' + X.staff.length, sub: absentTeachers().length + ' teachers absent', link: 'staff' })}
        </div>
        <div class="grid g-2-1 mb">
          <div class="card"><div class="card-head"><h3>Needs attention</h3><span class="subtle">${todo.reduce((a, t) => a + t[0], 0)} items</span></div>
            ${todo.length ? `<div class="list">${todo.map(t => `<button class="li link-btn" data-go="${t[2]}" style="text-align:left;width:100%;background:none;border-left:0;border-right:0;border-top:0;cursor:pointer"><span class="li-ic tint-${t[4]}">${icon(t[3], 'sm')}</span><div class="grow"><b>${t[0]}</b> ${esc(t[1])}</div>${icon('chevron-right', 'sm')}</button>`).join('')}</div>` : UI.empty('check-circle', 'All clear', 'Nothing is waiting for you.')}
          </div>
          <div class="card"><div class="card-head"><h3>Campus services</h3></div>
            <div class="col" style="gap:14px">
              ${[['Transport seats used', riding, seats, 'bus', 'transport'], ['Hostel beds occupied', residents, beds, 'bed', 'hostel'], ['Library copies on loan', d.loans.filter(l => !l.returned).length, X.books.reduce((a, b) => a + b.copies, 0), 'book', 'library-desk']].map(([l, a, t, ic, go]) => `<div data-go="${go}" style="cursor:pointer"><div class="row between" style="margin-bottom:6px"><span class="row" style="gap:8px">${icon(ic, 'sm')} ${l}</span><b>${a} / ${t}</b></div>${bar(a / t * 100, a / t > 0.9 ? 'var(--warn)' : 'var(--teal)')}</div>`).join('')}
              <div class="divider"></div>
              <div class="grid g2" style="gap:10px">
                <div class="mini-kpi" data-go="inventory:stock" style="cursor:pointer"><small>Low-stock items</small><b>${low.length}</b><span class="down">reorder needed</span></div>
                <div class="mini-kpi" data-go="library-desk:overdue" style="cursor:pointer"><small>Overdue books</small><b>${overdue.length}</b><span class="down">${inr(overdue.reduce((a, l) => a + loanFine(l), 0))} fines</span></div>
              </div>
            </div>
          </div>
        </div>
        <div class="grid g2 mb">
          <div class="card"><div class="card-head"><h3>Income vs expenditure</h3><span class="subtle">${X.FY_MONTHS.length} months of FY 2026-27 (₹ lakh)</span></div><div class="chart-box"><canvas id="op-ie"></canvas></div></div>
          <div class="card"><div class="card-head"><h3>Recent ERP activity</h3></div>${d.log.length ? `<div class="list">${d.log.slice(0, 7).map(l => `<div class="li"><span class="li-ic tint-indigo">${icon('check', 'sm')}</span><div class="grow"><div>${esc(l.text)}</div><small class="subtle">${esc(l.area)} · ${esc(l.by)} · ${UI.relTime(l.at)}</small></div></div>`).join('')}</div>` : UI.empty('clock', 'No activity yet', 'Actions you take in finance, HR and campus services appear here.')}</div>
        </div>`;
      const vs = allVouchers();
      const sum = (m, type) => vs.filter(v => v.date.startsWith(m) && accById[type === 'Income' ? v.cr : v.dr].type === type).reduce((a, v) => a + v.amount, 0) / 1e5;
      chart($('#op-ie', el), { type: 'bar', data: { labels: X.FY_MONTHS.map(m => UI.MONTHS[+m.slice(5) - 1]), datasets: [{ label: 'Income', data: X.FY_MONTHS.map(m => Math.round(sum(m, 'Income'))), backgroundColor: PALETTE[1], maxBarThickness: 22 }, { label: 'Expenditure', data: X.FY_MONTHS.map(m => Math.round(sum(m, 'Expense'))), backgroundColor: PALETTE[2], maxBarThickness: 22 }] }, options: { scales: scalesY(null, 'L'), plugins: { legend: { position: 'bottom' } } } });
    }
  });

  /* ------------------------------ Figures for every campus ------------------------------ */
  // Knowledge Park is live. The other campuses are modelled from its opening books and their student numbers, so a new voucher here does not change them.
  const byType = (type, l) => l.reduce((n, v) => n + (accById[v.cr].type === type ? v.amount : 0) - (accById[v.dr].type === type ? v.amount : 0), 0);
  function campusModel(c) {
    const main = c.id === SIS.MAIN, n = SIS.activeIn([c.id]).length, f = n / (SIS.activeIn([SIS.MAIN]).length || 1), i = Math.max(0, SIS.allCampuses().findIndex(x => x.id === c.id)), jit = 0.9 + ((i * 37) % 20) / 100;
    const books = main ? allVouchers() : X.vouchers, inc = byType('Income', books), exp = -byType('Expense', books), pay = payrollTotals('2026-11').net, fee = SIS.stats(c.id);
    return { c, school: SIS.school(c.school), live: main, students: n, staff: main ? X.staff.length : Math.round(X.staff.length * f * 1.08), income: main ? inc : Math.round(inc * f * jit), expense: main ? exp : Math.round(exp * f * (jit + 0.04)), collection: fee.expected ? Math.round(fee.collected / fee.expected * 100) : 0, attrition: main ? 3.5 : 2 + (i * 7) % 6, payroll: main ? pay : pay * f * 1.05 };
  }

  window.ERP = { lessonsOn, campusModel, db, save, nextId, log, lakh, crore, money, monthLabel, payslip, payrollTotals, balances, natural, allVouchers, addVoucher, accById, OPENING, bookValue, days, loanFine, FINE_PER_DAY, stockStatus, docStatus, riders, occupants, person, row, absentTeachers, seg, wireSeg, demoNote, tabbed };
})();
