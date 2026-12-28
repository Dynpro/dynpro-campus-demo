/* =========================================================================
   Campus finance figures for the Principal's page and the dashboards.
   Totals come from ERP.campusModel, the same source as Group Finance & HR.
   Knowledge Park is read live from the ledger and payroll; for the other
   campuses the modelled totals are spread over months and accounts here.
   ========================================================================= */
(function () {
  'use strict';
  const { esc, $, stat, chart, scalesY, PALETTE, bar } = UI;
  const X = ERPDB, MONTHS = X.FY_MONTHS, NOW = '2026-12', ELAPSED = MONTHS.length / 12;
  const INCOME = X.ACCOUNTS.filter(a => a.type === 'Income'), SPEND = X.ACCOUNTS.filter(a => a.type === 'Expense');
  const money = n => n < 0 ? '−' + ERP.money(-n) : ERP.money(n), pct = (a, b) => b ? Math.round(a / b * 100) : null, show = p => p == null ? '—' : p + '%', sum = (l, f) => l.reduce((n, x) => n + f(x), 0);

  /* ------------------------------ Modelled books ------------------------------ */
  const PLAN = { C12: [1.03, 'Processed', 6400000], C13: [0.92, 'Not started', 3100000], C21: [1.02, 'Paid', 5200000], C22: [0.87, 'Not started', 1900000], C31: [1.05, 'Processed', 4300000] }; // spending plan, December payroll, opening balance
  const SHARE = { 5001: 0.66, 5002: 0.055, 5003: 0.08, 5004: 0.08, 5005: 0.035, 5006: 0.03, 5008: 0.02, 5009: 0.03, 5010: 0.01 };
  function sampleBooks(c) {
    const m = ERP.campusModel(c), [plan, payroll, opening] = PLAN[c.id] || [1, 'Not started', 0], r = DB.seeded(+c.id.slice(1) * 31 || 7), months = Object.fromEntries(MONTHS.map(k => [k, {}])), tuition = Math.min(m.income, SIS.stats(c.id).collected), rest = m.income - tuition;
    // Splits a total over months by weight; the last month takes the rounding
    const spread = (code, total, weights) => { const w = weights.reduce((a, b) => a + b, 0); let left = Math.round(total); MONTHS.forEach((k, i) => { const n = i === MONTHS.length - 1 ? left : Math.round(total * weights[i] / w); left -= n; if (n) months[k][code] = n; }); };
    const quarter = MONTHS.map((k, i) => i % 3 ? 0 : 1); spread(4001, tuition, quarter); spread(4002, rest * 0.7, quarter); spread(4004, rest * 0.2, [7, 2, 1, 0, 0, 0, 0, 0, 0]); spread(4005, rest - Math.round(rest * 0.7) - Math.round(rest * 0.2), MONTHS.map(() => 1));
    let left = m.expense; const codes = Object.keys(SHARE); codes.forEach((k, i) => { const n = i === codes.length - 1 ? left : Math.round(m.expense * SHARE[k]); left -= n; spread(k, n, MONTHS.map(() => +k <= 5002 ? 1 : 0.8 + r() * 0.4)); });
    return { live: false, months, budget: Object.fromEntries(codes.map(k => [k, m.expense / ELAPSED * SHARE[k] * plan])), cash: opening + m.income - m.expense, payroll: { staff: m.staff, cost: Math.round(m.expense * SHARE[5001] / MONTHS.length), status: payroll } };
  }
  function ledgerBooks() {
    const months = Object.fromEntries(MONTHS.map(m => [m, {}])), add = (m, code, n) => { if (months[m]) months[m][code] = (months[m][code] || 0) + n; };
    ERP.allVouchers().forEach(v => { const m = v.date.slice(0, 7), dr = ERP.accById[v.dr].type, cr = ERP.accById[v.cr].type; if (dr === 'Expense') add(m, v.dr, v.amount); if (cr === 'Expense') add(m, v.cr, -v.amount); if (cr === 'Income') add(m, v.cr, v.amount); if (dr === 'Income') add(m, v.dr, -v.amount); });
    const b = ERP.balances(), t = ERP.payrollTotals(NOW);
    return { live: true, months, budget: Object.fromEntries(Object.entries(X.budget).filter(([k]) => k[0] === '5')), cash: ERP.natural('1001', b) + ERP.natural('1002', b) + ERP.natural('1003', b), payroll: { staff: t.count, cost: t.gross, status: ERP.db().payroll[NOW].status } };
  }
  const EMPTY = () => ({ live: false, none: true, months: Object.fromEntries(MONTHS.map(m => [m, {}])), budget: {}, cash: 0, payroll: { staff: 0, cost: 0, status: 'Not started' } });

  /* ------------------------------ Figures ------------------------------ */
  function campusFin(c) {
    const b = c.id === SIS.MAIN ? ledgerBooks() : SIS.activeIn([c.id]).length ? sampleBooks(c) : EMPTY(), f = SIS.stats(c.id), set = window.GroupAdmin && GroupAdmin.budgetMap(c.id); if (set) b.budget = set; // the budget set by head office, once there is one
    const acc = code => sum(MONTHS, m => b.months[m][code] || 0), income = sum(INCOME, a => acc(a.code)), spend = sum(SPEND, a => acc(a.code)), budget = sum(Object.values(b.budget), x => +x);
    return Object.assign(b, { c, budgets: b.budget, acc, income, spend, surplus: income - spend, budget, over: budget ? Math.round((spend / (budget * ELAPSED) - 1) * 100) : 0, staffCost: acc('5001') + acc('5002'), students: f.strength, expected: f.expected, collected: f.collected, due: f.due, dueCount: f.dueCount });
  }
  // The caller sees only campuses where the role may see at least fee totals
  const campuses = () => SIS.viewCampuses('fees', 'S').filter(c => c.status !== 'Setup');
  function totals(l) { const t = {}; ['income', 'spend', 'surplus', 'budget', 'staffCost', 'expected', 'collected', 'due', 'dueCount', 'cash', 'students'].forEach(k => { t[k] = sum(l, x => x[k]); }); t.staff = sum(l, x => x.payroll.staff); t.payroll = sum(l, x => x.payroll.cost); return t; }
  const monthly = (l, list) => MONTHS.map(m => sum(l, x => sum(list, a => x.months[m][a.code] || 0)));
  const drawMonths = (canvas, l) => chart(canvas, { type: 'bar', data: { labels: MONTHS.map(m => UI.MONTHS[+m.slice(5) - 1]), datasets: [['Income', INCOME, PALETTE[1]], ['Spending', SPEND, PALETTE[2]]].map(([label, list, color]) => ({ label, data: monthly(l, list).map(n => Math.round(n / 1e5)), backgroundColor: color, maxBarThickness: 22 })) }, options: { scales: scalesY(null, 'L'), plugins: { legend: { position: 'bottom' } } } });
  const YEAR_SO_FAR = 'April to December 2026';

  /* ------------------------------ Campus page ------------------------------ */
  function campusHTML(x) {
    const c = x.c, rows = (list, all) => `<div class="list">${list.filter(a => x.acc(a.code)).sort((a, b) => x.acc(b.code) - x.acc(a.code)).map(a => `<div class="li"><div class="grow"><div class="row between"><span class="li-title">${esc(a.name)}</span><b>${money(x.acc(a.code))}</b></div>${bar(pct(x.acc(a.code), all), 'var(--primary)', 'thin')}</div></div>`).join('') || '<p class="muted">No entries yet.</p>'}</div>`;
    return `<div class="row mb wrap"><span class="badge ${x.live ? 'good' : ''}">${x.live ? 'Live accounts' : x.none ? 'No accounts yet' : 'Modelled accounts'}</span><span class="subtle">${esc(SIS.school(c.school).name)} · ${YEAR_SO_FAR}</span></div>
      <div class="kpi-row mb">${stat({ icon: 'wallet', tint: 'teal', label: 'Income', value: money(x.income) })}${stat({ icon: 'receipt', tint: 'amber', label: 'Spending', value: money(x.spend), sub: x.over > 5 ? x.over + '% over budget' : 'Within budget' })}${stat({ icon: 'chart', tint: x.surplus < 0 ? 'bad' : 'indigo', label: x.surplus < 0 ? 'Shortfall' : 'Surplus', value: money(Math.abs(x.surplus)) })}${stat({ icon: 'clock', tint: 'pink', label: 'Fees outstanding', value: money(x.due), sub: show(pct(x.collected, x.expected)) + ' collected' })}</div>
      <div class="card mb"><h3 style="margin-bottom:12px">Income and spending by month (₹ lakh)</h3><div class="chart-box sm"><canvas id="gf-c"></canvas></div></div>
      <div class="grid g2"><div class="card"><h3 style="margin-bottom:8px">Where income came from</h3>${rows(INCOME, x.income)}</div><div class="card"><h3 style="margin-bottom:8px">Where money was spent</h3>${rows(SPEND, x.spend)}</div></div>`;
  }
  const campusDraw = (el, x) => drawMonths($('#gf-c', el), [x]);
  const budgetRows = x => SPEND.filter(a => x.budget && (+x.budgets[a.code] || x.acc(a.code))).map(a => { const budget = +x.budgets[a.code] || 0, planned = budget * ELAPSED, spent = x.acc(a.code); return { name: a.name, budget, planned, spent, over: planned ? Math.round((spent / planned - 1) * 100) : null }; });
  const staffCount = cid => ERP.campusModel(SIS.campus(cid)).staff;

  /* ------------------------------ Dashboard section ------------------------------ */
  function dashHTML() { const l = SIS.viewCampuses('fees', 'S').filter(c => c.status === 'Active').map(ERP.campusModel); if (!l.length) return ''; const inc = sum(l, x => x.income), exp = sum(l, x => x.expense), go = 'group-erp'; return `<div class="kpi-row mt">${stat({ icon: 'trending', tint: 'teal', label: 'Income this year', value: money(inc), link: go })}${stat({ icon: 'pie', tint: 'amber', label: 'Spending this year', value: money(exp), link: go })}${stat({ icon: 'landmark', tint: inc < exp ? 'bad' : 'indigo', label: inc < exp ? 'Shortfall' : 'Surplus', value: money(Math.abs(inc - exp)), sub: l.some(x => !x.live) ? 'Partly modelled for the demo' : '', link: go })}${stat({ icon: 'users', tint: 'pink', label: 'Staff', value: sum(l, x => x.staff), sub: 'Monthly payroll ' + money(sum(l, x => x.payroll)), link: go })}</div>`; }

  window.GroupFin = { campuses, campusFin, totals, dashHTML, money, campusHTML, campusDraw, budgetRows, staffCount };
})();
