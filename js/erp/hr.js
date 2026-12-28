/* =========================================================================
   HR & Payroll: Staff & Attendance, Payroll, Substitutions, and the
   teacher's self-service "My Pay & Leave" page
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, avatar, fmtDate, inr, stat, status, pageHead, modal, toast, opts, formData, chart, scalesY, PALETTE, drawer, bar } = UI;
  const X = ERPDB;
  const D = () => ERP.db();
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const WEEK = DAYS.map((d, i) => [X.addDays(X.TODAY, i), d]); // 14 Dec 2026 is a Monday
  const PERIOD_TIMES = DB.periods.filter(p => typeof p.no === 'number');
  const tName = id => (DB.teacherById[id] || {}).full || '—';
  const st = id => X.staffById[id];

  /* ============================ Staff & Attendance ============================ */
  Nav.register('staff', {
    title: 'Staff & Attendance',
    render(el, param) {
      el.innerHTML = pageHead('Staff & Attendance', `${X.staff.length} staff · ${X.staff.filter(s => s.type === 'Teaching').length} teaching, ${X.staff.filter(s => s.type !== 'Teaching').length} non-teaching · ${fmtDate(X.TODAY)}`, `<button class="btn" id="sf-x">${icon('download', 'sm')} Export</button>`);
      $('#sf-x', el).onclick = () => { UI.download('staff.csv', 'Employee ID,Name,Designation,Department,Type,Joined,Phone,Today\n' + X.staff.map(s => [s.id, s.name, s.designation, s.dept, s.type, s.joined, s.phone, D().staffAttendance[s.id].status].join(',')).join('\n')); toast('Staff list exported'); };
      return ERP.tabbed(el, [
        { id: 'directory', label: 'Directory', icon: 'users' },
        { id: 'attendance', label: 'Today’s attendance', icon: 'clock' },
        { id: 'leave', label: 'Leave requests', icon: 'calendar', count: D().staffLeave.filter(l => l.status === 'Pending').length || null }
      ], param, (tab, body) => ({ directory, attendance, leave })[tab](body));
    }
  });

  function directory(body) {
    const depts = [...new Set(X.staff.map(s => s.dept))];
    body.innerHTML = `<div class="grid g-2-1"><div id="sf-t"></div><div class="card"><div class="card-head"><h3>Staff by department</h3></div><div class="chart-box lg"><canvas id="sf-c"></canvas></div></div></div>`;
    UI.dataTable($('#sf-t', body), { rows: X.staff, pageSize: 12, placeholder: 'Search name, ID or designation…', text: s => s.name + ' ' + s.id + ' ' + s.designation + ' ' + s.dept,
      filters: [{ label: 'All departments', options: depts, fn: (s, v) => s.dept === v }, { label: 'All types', options: ['Teaching', 'Non-teaching'], fn: (s, v) => s.type === v }],
      cols: [
        { label: 'Employee', key: 'name', render: s => `<div class="person">${avatar(s.short || s.name, 'sm')}<div><b>${esc(s.name)}</b><small>${s.id} · ${esc(s.designation)}</small></div></div>` },
        { label: 'Department', key: 'dept' }, { label: 'Joined', key: 'joined', render: s => fmtDate(s.joined) },
        { label: 'Today', sort: s => D().staffAttendance[s.id].status, render: s => status(D().staffAttendance[s.id].status) }
      ], onRow: profile });
    const counts = depts.map(d => [d, X.staff.filter(s => s.dept === d).length]).sort((a, b) => b[1] - a[1]);
    chart($('#sf-c', body), { type: 'bar', data: { labels: counts.map(c => c[0]), datasets: [{ label: 'Staff', data: counts.map(c => c[1]), backgroundColor: PALETTE[0], maxBarThickness: 16 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false } } } } });
  }

  function profile(s) {
    const p = ERP.payslip(s.id, '2026-11'); const bal = D().leaveBalance[s.id]; const a = D().staffAttendance[s.id];
    drawer({ title: 'Staff profile', body: `<div class="row mb">${avatar(s.short || s.name, 'xl')}<div><h2>${esc(s.name)}</h2><div class="subtle">${s.id} · ${esc(s.designation)}</div><div class="row" style="margin-top:6px">${status(a.status)}<span class="badge">${esc(s.dept)}</span></div></div></div>
      <dl class="kv mb"><dt>Joined</dt><dd>${fmtDate(s.joined)}</dd><dt>Phone</dt><dd>${esc(s.phone)}</dd><dt>Email</dt><dd>${esc(s.email)}</dd><dt>Biometric in-time</dt><dd>${a.in || '—'}</dd><dt>Bank account</dt><dd>HDFC ••••${String(s.id.slice(3) * 37).padStart(4, '0').slice(-4)}</dd><dt>PAN</dt><dd>•••••${s.id.slice(-3)}X</dd></dl>
      <h3 style="margin-bottom:8px">Leave balance</h3><div class="grid g3 mb" style="gap:10px">${Object.entries(bal).map(([k, v]) => `<div class="mini-kpi"><small>${k.replace(' leave', '')}</small><b>${v}</b><span class="subtle">days left</span></div>`).join('')}</div>
      <h3 style="margin-bottom:8px">Salary (November 2026)</h3><dl class="kv"><dt>Gross</dt><dd>${inr(p.gross)}</dd><dt>Deductions</dt><dd>${inr(p.ded)}</dd><dt>Net pay</dt><dd><b>${inr(p.net)}</b></dd></dl>`,
      foot: `<button class="btn" id="pf-ps">${icon('receipt', 'sm')} November payslip</button>${s.teacherId ? `<button class="btn primary" data-go="timetable" data-close>${icon('calendar', 'sm')} Timetable</button>` : ''}`,
      onOpen: (d, close) => { $('#pf-ps', d).onclick = () => payslipModal(s.id, '2026-11'); $$('[data-go]', d).forEach(b => b.addEventListener('click', close)); } });
  }

  function attendance(body) {
    const A = D().staffAttendance;
    const count = k => X.staff.filter(s => A[s.id].status === k).length;
    body.innerHTML = `<div class="kpi-row mb">${stat({ icon: 'check-circle', tint: 'teal', label: 'Present', value: count('Present') })}${stat({ icon: 'clock', tint: 'amber', label: 'Late arrivals', value: count('Late'), sub: 'after 08:15' })}${stat({ icon: 'calendar', tint: 'indigo', label: 'On leave', value: count('On Leave') })}${stat({ icon: 'x-circle', tint: 'pink', label: 'Absent (no leave)', value: count('Absent') })}</div>
      <div class="callout info mb">${icon('info')}<span>In-times come from the biometric device at the main gate (simulated). Correct a record if someone forgot to punch in. Teachers who are absent appear on the <a class="link" data-go="substitutions">Substitutions</a> page.</span></div><div id="sa-t"></div>`;
    UI.dataTable($('#sa-t', body), { rows: X.staff, pageSize: 12, placeholder: 'Search staff…', text: s => s.name + ' ' + s.dept,
      filters: [{ label: 'All statuses', options: ['Present', 'Late', 'On Leave', 'Absent'], fn: (s, v) => A[s.id].status === v }, { label: 'All departments', options: [...new Set(X.staff.map(s => s.dept))], fn: (s, v) => s.dept === v }],
      cols: [
        { label: 'Employee', key: 'name', render: s => `<div class="person">${avatar(s.short || s.name, 'sm')}<div><b>${esc(s.name)}</b><small>${esc(s.designation)}</small></div></div>` }, { label: 'Department', key: 'dept' },
        { label: 'In-time', sort: s => A[s.id].in || '99', render: s => A[s.id].in ? `<span class="mono">${A[s.id].in}</span>` : '—' },
        { label: 'Status', sort: s => A[s.id].status, render: s => status(A[s.id].status) },
        { label: '', sort: false, render: s => `<select class="select sm" data-mark="${s.id}">${opts(['Present', 'Late', 'On Leave', 'Absent'], A[s.id].status)}</select>` }
      ],
      afterDraw: root => $$('[data-mark]', root).forEach(sel => sel.onchange = () => { ERP.markStaff(sel.dataset.mark, sel.value); toast(`${st(sel.dataset.mark).name}: ${sel.value}`); attendance(body); }) });
  }

  function leave(body) {
    const L = () => D().staffLeave;
    body.innerHTML = '<div id="lv-t"></div>';
    UI.dataTable($('#lv-t', body), { rows: () => L().slice().sort((a, b) => (a.status === 'Pending' ? 0 : 1) - (b.status === 'Pending' ? 0 : 1) || (a.applied < b.applied ? 1 : -1)), pageSize: 10, placeholder: 'Search staff or reason…', text: l => st(l.staffId).name + ' ' + l.reason,
      actions: `<button class="btn sm primary" id="lv-new">${icon('plus', 'sm')} Record leave</button>`,
      filters: [{ label: 'All statuses', options: ['Pending', 'Approved', 'Rejected', 'Cancelled'], fn: (l, v) => l.status === v }, { label: 'All types', options: X.LEAVE_TYPES, fn: (l, v) => l.type === v }],
      cols: [
        { label: 'Staff', sort: l => st(l.staffId).name, render: l => `<div class="person">${avatar(st(l.staffId).short || st(l.staffId).name, 'sm')}<div><b>${esc(st(l.staffId).name)}</b><small>${esc(st(l.staffId).designation)}</small></div></div>` },
        { label: 'Leave', key: 'type', render: l => `${esc(l.type)}<div class="subtle" style="font-size:12px">${esc(l.reason)}</div>` },
        { label: 'Dates', key: 'from', render: l => `${fmtDate(l.from, 'short')}${l.to !== l.from ? ' – ' + fmtDate(l.to, 'short') : ''}<div class="subtle" style="font-size:12px">${l.days} day${l.days > 1 ? 's' : ''}</div>` },
        { label: 'Balance', sort: false, render: l => { const b = (D().leaveBalance[l.staffId] || {})[l.type]; return b == null ? '—' : `<span class="${b < l.days && l.status === 'Pending' ? 'down' : ''}">${b} left</span>`; } },
        { label: 'Status', key: 'status', render: l => status(l.status) },
        { label: '', sort: false, render: l => l.status === 'Pending' && ERP.chain('Staff leave', l.days)[D().approvalSteps['leave:' + l.id]] === 'principal' ? '<small class="subtle">Waiting for the Principal</small>' : l.status === 'Pending' ? `<div class="row" style="gap:6px;justify-content:flex-end"><button class="btn sm primary" data-ok="${l.id}">${ERP.needsPrincipal('Staff leave', l.days) ? 'Send to Principal' : 'Approve'}</button><button class="btn sm" data-no="${l.id}">Reject</button></div>` : (l.note ? `<small class="subtle">${esc(l.note)}</small>` : '') }
      ],
      afterDraw: root => {
        $$('[data-ok]', root).forEach(b => b.onclick = () => decide(b.dataset.ok, true));
        $$('[data-no]', root).forEach(b => b.onclick = () => decide(b.dataset.no, false));
      } });
    function decide(id, ok) {
      const p = L().find(x => x.id === id);
      if (ok && ERP.needsPrincipal('Staff leave', p.days)) { D().approvalSteps['leave:' + id] = ERP.chain('Staff leave', p.days).indexOf('principal'); ERP.log(`${p.type} for ${st(p.staffId).name} sent to the Principal`, 'Staff leave'); ERP.save(); toast('Sent to the Principal for the final decision', 'info'); leave(body); return; }
      const l = ERP.decideLeave(id, ok);
      toast(`${l.type} ${ok ? 'approved' : 'rejected'} for ${st(l.staffId).name}${ok && st(l.staffId).teacherId ? ' · arrange substitutes on those days' : ''}`, ok ? 'good' : 'info'); leave(body);
    }
    $('#lv-new', body).onclick = () => leaveModal(null, () => leave(body));
  }

  // Approval chain from ERP Settings. The Principal step applies only above the limit.
  ERP.chain = (type, size) => { const a = D().settings.approvals.find(x => x.type === type) || { steps: ['admin'] }; const l = a.steps.filter(s => s !== 'principal' || size > (a.limit || 0)); return l.length ? l : ['admin']; };
  ERP.needsPrincipal = (type, size) => ERP.chain(type, size).includes('principal');
  // The one place where leave is decided: used by the office, the approvals inbox and the Principal
  ERP.decideLeave = (id, ok, note) => {
    const l = D().staffLeave.find(x => x.id === id); if (l.status !== 'Pending') return l; l.status = ok ? 'Approved' : 'Rejected'; delete D().approvalSteps['leave:' + id]; if (note) l.note = note;
    const bal = D().leaveBalance[l.staffId];
    if (ok && bal && bal[l.type] != null) { if (bal[l.type] < l.days) l.note = `${l.days - bal[l.type]} day(s) as loss of pay`; l.used = Math.min(bal[l.type], l.days); bal[l.type] -= l.used; }
    if (ok && l.from <= X.TODAY && l.to >= X.TODAY) { D().staffAttendance[l.staffId] = { status: 'On Leave', in: null }; }
    ERP.log(`${ok ? 'Approved' : 'Rejected'} ${l.type.toLowerCase()} for ${st(l.staffId).name}`, 'Staff leave'); ERP.syncTeachers(); tellStaff(l.staffId, { icon: 'calendar', type: 'Leave', title: `Your ${l.type.toLowerCase()} for ${span(l)} was ${ok ? 'approved' : 'rejected'}${l.note ? '. ' + l.note : ''}`, link: 'my-hr' });
    if (ok && st(l.staffId).teacherId) { const n = WEEK.filter(([d]) => l.from <= d && l.to >= d).reduce((a, [d]) => a + gaps(d).filter(g => g.absent === st(l.staffId).teacherId).length, 0); if (n) tellOffice({ icon: 'swap', type: 'Staff', title: `${st(l.staffId).name} is on leave ${span(l)}: ${n} period${n > 1 ? 's' : ''} need cover this week`, link: 'substitutions' }); }
    ERP.save(); return l;
  };
  const span = l => fmtDate(l.from, 'short') + (l.to !== l.from ? ' – ' + fmtDate(l.to, 'short') : '');
  const tellOffice = n => { if (window.Flow) Flow.office(n); };
  const tellStaff = (id, n) => { if (window.Flow && st(id).teacherId) Flow.teacher(st(id).teacherId, n); };
  // Returns the request, or the reason it cannot be made
  ERP.applyLeave = d => {
    if (!d.reason) return 'Enter a reason'; if (!d.from || !d.to || d.to < d.from) return 'The end date is before the start date';
    const same = D().staffLeave.find(l => l.staffId === d.staffId && ['Pending', 'Approved'].includes(l.status) && l.from <= d.to && l.to >= d.from); if (same) return `Leave is already ${same.status === 'Approved' ? 'approved' : 'requested'} for ${span(same)}`;
    const l = { id: ERP.nextId('SL'), staffId: d.staffId, type: d.type, from: d.from, to: d.to, days: ERP.days(d.from, d.to) + 1, reason: d.reason, status: 'Pending', applied: X.TODAY };
    D().staffLeave.unshift(l); ERP.log(`Leave request: ${st(l.staffId).name}, ${l.days} day(s)`, 'Staff leave');
    tellOffice({ icon: 'calendar', type: 'Leave', title: `${st(l.staffId).name} applied for ${l.type.toLowerCase()} · ${span(l)}`, link: 'approvals' }); ERP.save(); return l;
  };
  // Waiting, or approved and not started yet. Gives back the days and removes the cover arranged for them.
  ERP.canCancelLeave = l => l.status === 'Pending' || l.status === 'Approved' && l.from > X.TODAY;
  ERP.cancelLeave = id => {
    const l = D().staffLeave.find(x => x.id === id), t = l && st(l.staffId).teacherId; if (!l || !ERP.canCancelLeave(l)) return null;
    if (l.status === 'Approved') {
      if (l.used) D().leaveBalance[l.staffId][l.type] += l.used;
      if (t) WEEK.filter(([d]) => l.from <= d && l.to >= d).forEach(([d, day]) => { const m = D().subs[d] || {}; Object.keys(m).forEach(k => { const [sec, p] = k.split('|'), c = ERP.row(sec, day)[+p]; if (c && c.teacher === t) { if (window.Flow) Flow.teacher(m[k], { icon: 'swap', type: 'Cover', title: `Cover no longer needed: ${sec} period ${+p + 1}, ${fmtDate(d, 'short')}`, link: 'my-hr' }); delete m[k]; } }); });
    }
    l.status = 'Cancelled'; delete D().approvalSteps['leave:' + id]; ERP.log(`Leave cancelled: ${st(l.staffId).name}, ${span(l)}`, 'Staff leave');
    tellOffice({ icon: 'calendar', type: 'Leave', title: `${st(l.staffId).name} cancelled leave for ${span(l)}`, link: 'staff' }); ERP.save(); return l;
  };
  // Today's staff register. The Teachers page, timetables and cover all follow it.
  ERP.markStaff = (id, status) => {
    const a = D().staffAttendance[id]; if (!a) return; a.status = status; const inSchool = ['Present', 'Late'].includes(status);
    a.in = inSchool ? a.in || '08:00' : null; ERP.log(`Marked ${st(id).name} ${status.toLowerCase()}`, 'Staff attendance'); ERP.syncTeachers(); ERP.save();
  };
  ERP.syncTeachers = () => DB.teachers.forEach(t => { const s = X.staffByTeacher[t.id], a = s && D().staffAttendance[s.id]; if (a) t.status = a.status === 'On Leave' ? 'On Leave' : 'Active'; });

  function leaveModal(staffId, done) {
    modal({ title: staffId ? 'Apply for leave' : 'Record staff leave', icon: 'calendar', okText: staffId ? 'Submit request' : 'Save', body: `<div class="form-grid">${staffId ? '' : `<div class="field full"><label>Staff member</label><select class="select" name="sid">${opts(X.staff.map(s => [s.id, s.name + ' · ' + s.designation]))}</select></div>`}
      <div class="field"><label>Type</label><select class="select" name="type">${opts(X.LEAVE_TYPES)}</select></div><div class="field"><label>From</label><input class="input" type="date" name="from" value="${X.addDays(X.TODAY, 3)}"></div><div class="field"><label>To</label><input class="input" type="date" name="to" value="${X.addDays(X.TODAY, 3)}"></div><div class="field full"><label>Reason</label><input class="input" name="reason"></div></div>`,
      onOk: m => { const d = formData(m); const sid = staffId || d.sid; 
        const l = ERP.applyLeave(Object.assign(d, { staffId: sid })); if (typeof l === 'string') { toast(l, 'bad'); return false; }
        const left = (D().leaveBalance[sid] || {})[l.type], over = left != null && l.days > left ? ` ${l.days - left} day(s) are above the balance and may be loss of pay.` : '';
        toast((staffId ? 'Leave request sent to the office for approval.' : 'Leave recorded; approve it from the list.') + over); done && done(); } });
  }

  /* ============================ Payroll ============================ */
  const MONTHS = ['2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
  const STEPS = ['Not started', 'Processed', 'Approved', 'Paid'];
  Nav.register('payroll', {
    title: 'Payroll',
    render(el, param) {
      const month = MONTHS.includes(param) ? param : '2026-12';
      draw(el, month);
    }
  });
  function draw(el, month) {
    const run = D().payroll[month];
    const hold = run.hold || (run.hold = []);
    const slips = X.staff.map(s => ERP.payslip(s.id, month));
    const t = ERP.payrollTotals(month);
    const step = STEPS.indexOf(run.status);
    const editable = step < 2;
    el.innerHTML = pageHead('Payroll', `${ERP.monthLabel(month)} · ${X.staff.length} employees · salaries are paid on the last working day`, `<select class="select" id="pr-m" style="width:auto">${opts(MONTHS.map(m => [m, ERP.monthLabel(m)]), month)}</select>`) + `
      <div class="card mb"><div class="row wrap" style="gap:14px">${STEPS.map((s, i) => `<div class="row" style="gap:8px"><span class="li-ic ${i <= step ? 'tint-good' : 'tint-indigo'}" style="width:30px;height:30px">${i < step || run.status === 'Paid' ? icon('check', 'sm') : '<b>' + (i + 1) + '</b>'}</span><div><b>${['Attendance & LOP', 'Run payroll', 'Approve', 'Disburse'][i]}</b><div class="subtle" style="font-size:12px">${i === 0 ? 'Loss-of-pay days' : i === 1 ? 'Compute salaries' : i === 2 ? 'Principal / management' : 'Bank file & vouchers'}</div></div></div>${i < 3 ? `<span class="subtle">${icon('chevron-right', 'sm')}</span>` : ''}`).join('')}
        <div class="grow"></div>${status(run.status)}${run.status === 'Not started' ? `<button class="btn primary" id="pr-run">${icon('play', 'sm')} Run payroll</button>` : run.status === 'Processed' ? `<button class="btn" id="pr-undo">${icon('undo', 'sm')} Re-open</button><button class="btn primary" id="pr-ok">${icon('check', 'sm')} Approve</button>` : run.status === 'Approved' ? `<button class="btn primary" id="pr-pay">${icon('send', 'sm')} Disburse salaries</button>` : `<button class="btn" id="pr-bank">${icon('download', 'sm')} Bank file</button>`}</div></div>
      <div class="kpi-row mb">${stat({ icon: 'briefcase', tint: 'indigo', label: 'Gross earnings', value: ERP.crore(t.gross) })}${stat({ icon: 'receipt', tint: 'amber', label: 'Deductions', value: ERP.money(t.ded), sub: 'PF, ESI, PT, TDS' })}${stat({ icon: 'wallet', tint: 'teal', label: 'Net pay', value: ERP.crore(t.net), sub: t.count + ' employees' + (hold.length ? ' · ' + hold.length + ' on hold' : '') })}${stat({ icon: 'landmark', tint: 'pink', label: 'Employer PF & ESI', value: ERP.money(t.employer) })}</div>
      <div class="grid g-2-1"><div id="pr-t"></div><div class="col" style="gap:18px"><div class="card"><div class="card-head"><h3>Statutory summary</h3></div><dl class="kv">${[['Provident fund', 0], ['ESI', 1], ['Professional tax', 2], ['Income tax (TDS)', 3]].map(([l, k]) => `<dt>${l}</dt><dd>${inr(slips.filter(p => !hold.includes(p.s.id)).reduce((a, p) => a + p.deductions[k][1], 0))}</dd>`).join('')}</dl><button class="btn sm mt" id="pr-stat">${icon('download', 'sm')} Challan data (CSV)</button></div>
      <div class="card"><div class="card-head"><h3>Net pay by department</h3></div><div class="chart-box"><canvas id="pr-c"></canvas></div></div></div></div>`;
    $('#pr-m', el).onchange = e => Nav.go('payroll', e.target.value);
    UI.dataTable($('#pr-t', el), { rows: slips, pageSize: 12, placeholder: 'Search employee…', text: p => p.s.name + ' ' + p.s.id + ' ' + p.s.dept,
      filters: [{ label: 'All departments', options: [...new Set(X.staff.map(s => s.dept))], fn: (p, v) => p.s.dept === v }],
      cols: [
        { label: 'Employee', sort: p => p.s.name, render: p => `<div class="person">${avatar(p.s.short || p.s.name, 'sm')}<div><b>${esc(p.s.name)}</b><small>${p.s.id} · ${esc(p.s.dept)}</small></div></div>` },
        { label: 'LOP days', sort: p => p.lop, render: p => editable ? `<input class="input sm" type="number" min="0" max="30" value="${p.lop}" data-lop="${p.s.id}" style="width:64px">` : (p.lop || '—') },
        { label: 'Gross', sort: p => p.earned, cls: 'num', render: p => inr(p.earned) }, { label: 'Deductions', sort: p => p.ded, cls: 'num', render: p => inr(p.ded) },
        { label: 'Net pay', sort: p => p.net, cls: 'num', render: p => `<b>${inr(p.net)}</b>` },
        { label: '', sort: false, render: p => `<div class="row" style="gap:6px;justify-content:flex-end">${hold.includes(p.s.id) ? status('On hold') : ''}${editable ? `<button class="btn sm" data-hold="${p.s.id}" title="Hold or release salary">${icon(hold.includes(p.s.id) ? 'play' : 'pause', 'sm')}</button>` : ''}<button class="btn sm" data-slip="${p.s.id}">${icon('receipt', 'sm')} Slip</button></div>` }
      ],
      afterDraw: root => {
        $$('[data-lop]', root).forEach(i => i.onchange = () => { run.lop[i.dataset.lop] = Math.max(0, Math.min(30, +i.value || 0)); if (run.status === 'Processed') run.status = 'Not started'; ERP.save(); draw(el, month); });
        $$('[data-hold]', root).forEach(b => b.onclick = () => { const id = b.dataset.hold; const k = hold.indexOf(id); if (k >= 0) hold.splice(k, 1); else hold.push(id); ERP.log(`${k >= 0 ? 'Released' : 'Held'} ${ERP.monthLabel(month)} salary for ${st(id).name}`, 'Payroll'); ERP.save(); draw(el, month); });
        $$('[data-slip]', root).forEach(b => b.onclick = () => payslipModal(b.dataset.slip, month));
      } });
    const depts = [...new Set(X.staff.map(s => s.dept))].map(d => [d, slips.filter(p => p.s.dept === d && !hold.includes(p.s.id)).reduce((a, p) => a + p.net, 0)]).sort((a, b) => b[1] - a[1]);
    const top = depts.slice(0, 5).concat([['Other', depts.slice(5).reduce((a, x) => a + x[1], 0)]]);
    chart($('#pr-c', el), { type: 'doughnut', data: { labels: top.map(x => x[0]), datasets: [{ data: top.map(x => Math.round(x[1] / 1000)), backgroundColor: PALETTE.concat(['#94A3B8']) }] }, options: { cutout: '62%', plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => c.label + ': ₹' + c.raw + 'k' } } } } });
    const act = (id, fn) => { const b = $(id, el); if (b) b.onclick = fn; };
    act('#pr-run', () => { run.status = 'Processed'; run.runOn = X.TODAY; ERP.log(`Ran ${ERP.monthLabel(month)} payroll · net ${inr(t.net)}`, 'Payroll'); ERP.save(); toast(`Payroll computed for ${t.count} employees`); draw(el, month); });
    act('#pr-undo', () => { run.status = 'Not started'; ERP.save(); draw(el, month); });
    act('#pr-ok', () => { run.status = 'Approved'; ERP.log(`Approved ${ERP.monthLabel(month)} payroll`, 'Payroll'); ERP.save(); toast('Payroll approved; ready to disburse'); draw(el, month); });
    act('#pr-pay', () => UI.confirmBox('Disburse salaries?', `This sends a bank transfer file for <b>${inr(t.net)}</b> to ${t.count} employees and posts the salary vouchers to the books. In this demo no money moves.`, 'Disburse', () => {
      run.status = 'Paid'; run.paidOn = X.TODAY;
      ERP.addVoucher('Payment', '5001', '1002', t.net, `Net salaries · ${ERP.monthLabel(month)}`);
      ERP.addVoucher('Journal', '5001', '2001', t.ded, `Salary deductions payable · ${ERP.monthLabel(month)}`);
      ERP.addVoucher('Journal', '5002', '2001', t.employer, `Employer PF & ESI contribution · ${ERP.monthLabel(month)}`);
      ERP.log(`Disbursed ${ERP.monthLabel(month)} salaries · ${inr(t.net)} to ${t.count} staff`, 'Payroll'); ERP.save(); bankFile(month); toast('Salaries disbursed and vouchers posted to Accounts'); draw(el, month);
    }));
    act('#pr-bank', () => bankFile(month));
    $('#pr-stat', el).onclick = () => { UI.download(`statutory-${month}.csv`, 'Employee ID,Name,PF wages,PF (employee),ESI,Professional tax,TDS\n' + slips.filter(p => !hold.includes(p.s.id)).map(p => [p.s.id, p.s.name, Math.min(p.s.basic, 15000), p.deductions[0][1], p.deductions[1][1], p.deductions[2][1], p.deductions[3][1]].join(',')).join('\n')); toast('Statutory data exported'); };
  }
  function bankFile(month) {
    const hold = D().payroll[month].hold || [];
    UI.download(`salary-bank-file-${month}.csv`, 'Employee ID,Name,Account (masked),IFSC,Amount,Narration\n' + X.staff.filter(s => !hold.includes(s.id)).map(s => [s.id, s.name, 'XXXXXX' + String(s.id.slice(3) * 37).padStart(4, '0').slice(-4), 'HDFC0000XXX', ERP.payslip(s.id, month).net, 'Salary ' + ERP.monthLabel(month)].join(',')).join('\n'));
  }
  function payslipHTML(p) {
    return `<div class="row between mb"><div><b>${esc(p.s.name)}</b><div class="subtle">${p.s.id} · ${esc(p.s.designation)} · ${esc(p.s.dept)}</div></div><div style="text-align:right"><div class="subtle">Pay period</div><b>${ERP.monthLabel(p.month)}</b></div></div>
      <div class="grid g2" style="gap:14px"><table class="tbl"><thead><tr><th>Earnings</th><th class="num">₹</th></tr></thead><tbody>${p.earnings.map(e => `<tr><td>${e[0]}</td><td class="num">${inr(e[1])}</td></tr>`).join('')}${p.lop ? `<tr><td>Loss of pay (${p.lop} day${p.lop > 1 ? 's' : ''})</td><td class="num down">−${inr(p.lopAmt)}</td></tr>` : ''}<tr><td><b>Gross earnings</b></td><td class="num"><b>${inr(p.earned)}</b></td></tr></tbody></table>
      <table class="tbl"><thead><tr><th>Deductions</th><th class="num">₹</th></tr></thead><tbody>${p.deductions.map(e => `<tr><td>${e[0]}</td><td class="num">${e[1] ? inr(e[1]) : '—'}</td></tr>`).join('')}<tr><td><b>Total deductions</b></td><td class="num"><b>${inr(p.ded)}</b></td></tr></tbody></table></div>
      <div class="callout good mt">${icon('wallet')}<span>Net pay <b>${inr(p.net)}</b> credited to HDFC account ending ${String(p.s.id.slice(3) * 37).padStart(4, '0').slice(-4)}</span></div>`;
  }
  function payslipModal(staffId, month) {
    const p = ERP.payslip(staffId, month);
    modal({ title: 'Payslip', icon: 'receipt', size: 'wide', body: payslipHTML(p) + `<p class="subtle mt" style="font-size:12px">Tax is estimated under the new regime. Figures are illustrative demo data.</p>`, foot: `<button class="btn" data-close>Close</button><button class="btn primary" id="ps-p">${icon('print', 'sm')} Print / save PDF</button>`,
      onOpen: m => { $('#ps-p', m).onclick = () => UI.printDoc('Payslip ' + p.s.name + ' ' + month, `<h1>${esc(DB.school.name)}</h1><div class="meta"><span>Payslip · ${ERP.monthLabel(month)}</span><span>${esc(DB.school.address)}</span></div>` + payslipHTML(p).replace(/class="grid g2"[^>]*/, '')); } });
  }

  /* ============================ Substitutions ============================ */
  function absentOn(date) {
    if (date === X.TODAY) return ERP.absentTeachers(); // approving leave for today marks the register, which the office can still correct
    const ids = new Set(D().staffLeave.filter(l => l.status === 'Approved' && l.from <= date && l.to >= date).map(l => l.staffId));
    return [...ids].map(st).filter(s => s && s.teacherId);
  }
  function busy(tid, day, p, date) {
    if (Object.keys(DB.timetables).some(sec => { const c = ERP.row(sec, day)[p]; return c && c.teacher === tid; })) return true;
    return Object.entries(D().subs[date] || {}).some(([k, v]) => v === tid && +k.split('|')[1] === p);
  }
  function gaps(date) {
    const day = WEEK.find(w => w[0] === date)[1];
    const out = [];
    absentOn(date).forEach(s => Object.keys(DB.timetables).forEach(sec => ERP.row(sec, day).forEach((c, p) => { if (c && c.teacher === s.teacherId) out.push({ sec, p, subject: c.subject, absent: s.teacherId, key: sec + '|' + p }); })));
    return out.sort((a, b) => a.p - b.p || (a.sec < b.sec ? -1 : 1));
  }
  function candidates(g, date) {
    const day = WEEK.find(w => w[0] === date)[1];
    const out = new Set(absentOn(date).map(s => s.teacherId));
    const load = tid => Object.keys(DB.timetables).reduce((n, sec) => n + ERP.row(sec, day).filter(c => c && c.teacher === tid).length, 0) + Object.values(D().subs[date] || {}).filter(v => v === tid).length;
    return DB.teachers.filter(t => !out.has(t.id) && t.status !== 'On Leave' && !busy(t.id, day, g.p, date) && D().subs[date]?.[g.key] !== t.id)
      .map(t => ({ t, same: t.subjects.includes(g.subject), knows: t.classes.includes(g.sec), load: load(t.id) }))
      .sort((a, b) => (b.same - a.same) || (b.knows - a.knows) || (a.load - b.load));
  }
  // Puts a teacher in an open period, or takes them off, and tells them. The office and the Principal both use it.
  ERP.setCover = (date, key, tid) => {
    const m = D().subs[date] = D().subs[date] || {}, was = m[key]; if (was === tid) return; const [sec, p] = key.split('|'), text = `${sec} period ${+p + 1}, ${fmtDate(date, 'short')}`;
    if (tid) m[key] = tid; else delete m[key]; if (!window.Flow) return;
    if (was) Flow.teacher(was, { icon: 'swap', type: 'Cover', title: `You no longer cover ${text}`, link: 'my-hr' });
    if (tid) Flow.teacher(tid, { icon: 'swap', type: 'Cover', title: `You cover ${text} (${PERIOD_TIMES[+p].time})`, link: 'timetable' });
  };
  // One lesson in this week's timetable: who is away and who covers it
  const dateOf = day => (WEEK.find(w => w[1] === day) || [])[0];
  function lessonInfo(sec, day, p) {
    const c = ERP.row(sec, day)[p]; if (!c) return null; const date = dateOf(day), away = !!c.teacher && absentOn(date).some(s => s.teacherId === c.teacher);
    return Object.assign({ sec, p, away, cover: away && (D().subs[date] || {})[sec + '|' + p] || null }, c);
  }
  // A teacher's day: own lessons (one for each period) and the lessons they cover
  function teacherDay(tid, day) {
    const out = [], subs = Object.entries(D().subs[dateOf(day)] || {}).filter(x => x[1] === tid).map(x => x[0]), t = DB.teacherById[tid];
    PERIOD_TIMES.forEach((x, p) => {
      const own = t.classes.filter(sec => DB.timetables[sec]).map(sec => lessonInfo(sec, day, p)).find(l => l && l.teacher === tid), cov = subs.filter(k => +k.split('|')[1] === p).map(k => lessonInfo(k.split('|')[0], day, p)).find(l => l && l.cover === tid);
      const l = own || cov; if (l) out.push(Object.assign({}, l, { covering: !own, time: x.time }));
    });
    return out;
  }
  // For the sidebar: the lesson running now, or the next one today
  function nextClass(tid) {
    const d = new Date(), t = d.toTimeString().slice(0, 5), l = teacherDay(tid, 'Mon').filter(x => !x.away).find(x => x.time.split(' – ')[1].trim().padStart(5, '0') > t); if (!l) return null;
    const from = l.time.split(' – ')[0].trim().padStart(5, '0');
    return { from, on: from <= t, sec: l.sec, cover: l.covering, name: DB.subjects[l.subject] ? DB.subjects[l.subject].name : l.subject, room: (DB.sections.find(s => s.id === l.sec) || {}).room };
  }
  Nav.register('substitutions', {
    title: 'Substitutions',
    render(el, param) {
      const date = WEEK.some(w => w[0] === param) ? param : X.TODAY;
      const subs = (D().subs[date] = D().subs[date] || {});
      const list = gaps(date);
      const covered = list.filter(g => subs[g.key]).length;
      const absent = absentOn(date);
      el.innerHTML = pageHead('Substitutions', 'Cover the periods of teachers who are on leave or absent, using free teachers ranked by subject and workload') + `
        <div class="row wrap mb" style="gap:10px">${ERP.seg(WEEK.map(([d, k]) => [d, k + ' ' + d.slice(8)]), date)}<div class="grow"></div><button class="btn" id="sb-print">${icon('print', 'sm')} Print for notice board</button><button class="btn primary" id="sb-auto" ${covered === list.length ? 'disabled' : ''}>${icon('sparkles', 'sm')} Auto-assign</button></div>
        <div class="kpi-row mb">${stat({ icon: 'users', tint: 'pink', label: 'Teachers away', value: absent.length, sub: absent.map(s => s.short.split(' ')[0]).join(', ') || 'none' })}${stat({ icon: 'calendar', tint: 'indigo', label: 'Periods to cover', value: list.length })}${stat({ icon: 'check-circle', tint: 'teal', label: 'Covered', value: covered })}${stat({ icon: 'alert', tint: 'amber', label: 'Still open', value: list.length - covered })}</div>
        ${list.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Period</th><th>Class</th><th>Subject</th><th>Teacher away</th><th>Substitute</th><th></th></tr></thead><tbody>${list.map(g => { const c = candidates(g, date); const cur = subs[g.key];
          return `<tr><td><b>P${g.p + 1}</b><div class="subtle" style="font-size:12px">${PERIOD_TIMES[g.p].time}</div></td><td><b>${g.sec}</b></td><td>${DB.subjects[g.subject] ? UI.subjectChip(g.subject) : esc(g.subject)}</td><td>${esc(tName(g.absent))}</td>
            <td><select class="select sm" data-sub="${g.key}" style="min-width:230px"><option value="">— Choose a free teacher —</option>${cur ? `<option value="${cur}" selected>${esc(tName(cur))} (assigned)</option>` : ''}${c.map(x => `<option value="${x.t.id}">${esc(x.t.full)} · ${x.same ? 'same subject' : esc(DB.subjects[x.t.subject] ? DB.subjects[x.t.subject].name : x.t.subject)}${x.knows ? ' · teaches ' + g.sec : ''} · ${x.load} periods</option>`).join('')}</select></td>
            <td>${status(cur ? 'Assigned' : 'Unassigned')}</td></tr>`; }).join('')}</tbody></table></div>` : `<div class="card">${UI.empty('check-circle', 'No cover needed', 'Every teacher is in school on this day.')}</div>`}`;
      ERP.wireSeg(el, d => Nav.go('substitutions', d));
      $$('[data-sub]', el).forEach(s => s.onchange = () => { ERP.setCover(date, s.dataset.sub, s.value || null); ERP.save(); if (s.value) { const [sec, p] = s.dataset.sub.split('|'); ERP.log(`${tName(s.value)} covers ${sec} P${+p + 1} on ${fmtDate(date, 'short')}`, 'Substitutions'); toast(`${tName(s.value)} has been told`); } Nav.route(); });
      $('#sb-auto', el).onclick = () => { let n = 0; list.forEach(g => { if (subs[g.key]) return; const c = candidates(g, date)[0]; if (c) { ERP.setCover(date, g.key, c.t.id); n++; } }); ERP.log(`Auto-assigned ${n} substitutions for ${fmtDate(date, 'short')}`, 'Substitutions'); ERP.save(); toast(n ? `${n} periods covered; teachers notified` : 'No free teachers found for the open periods', n ? 'good' : 'bad'); Nav.route(); };
      $('#sb-print', el).onclick = () => UI.printDoc('Substitutions ' + date, `<h1>Substitution chart</h1><div class="meta"><span>${esc(DB.school.name)}</span><span>${fmtDate(date)}</span></div><table><tr><th>Period</th><th>Class</th><th>Subject</th><th>In place of</th><th>Substitute</th></tr>${list.map(g => `<tr><td>P${g.p + 1} · ${PERIOD_TIMES[g.p].time}</td><td>${g.sec}</td><td>${esc(DB.subjects[g.subject] ? DB.subjects[g.subject].name : g.subject)}</td><td>${esc(tName(g.absent))}</td><td>${subs[g.key] ? esc(tName(subs[g.key])) : '<b>NOT COVERED</b>'}</td></tr>`).join('')}</table>`);
    }
  });

  /* ============================ Teacher self-service ============================ */
  Nav.register('my-hr', {
    title: 'My Pay & Leave',
    render(el) {
      const t = App.teacher(); const me = X.staffByTeacher[t.id];
      const paid = MONTHS.filter(m => D().payroll[m].status === 'Paid');
      const bal = D().leaveBalance[me.id]; const a = D().staffAttendance[me.id];
      const mine = D().staffLeave.filter(l => l.staffId === me.id);
      const duties = WEEK.flatMap(([date, day]) => Object.entries(D().subs[date] || {}).filter(([, v]) => v === t.id).map(([k]) => { const [sec, p] = k.split('|'); const c = ERP.row(sec, day)[+p]; return { date, day, sec, p: +p, subject: c ? c.subject : '' }; }));
      const last = paid.length ? ERP.payslip(me.id, paid[paid.length - 1]) : null;
      el.innerHTML = pageHead('My Pay & Leave', `${esc(me.name)} · ${me.id} · ${esc(me.designation)}`, `<button class="btn primary" id="mh-lv">${icon('calendar', 'sm')} Apply for leave</button>`) + `
        <div class="kpi-row mb">${stat({ icon: 'clock', tint: 'teal', label: 'Today', value: a.status, sub: a.in ? 'Punched in at ' + a.in : '' })}${stat({ icon: 'wallet', tint: 'indigo', label: 'Last net pay', value: last ? inr(last.net) : '—', sub: last ? ERP.monthLabel(last.month) : '' })}${stat({ icon: 'calendar', tint: 'amber', label: 'Casual leave left', value: bal['Casual leave'] + ' days' })}${stat({ icon: 'swap', tint: 'pink', label: 'Cover duties this week', value: duties.length })}</div>
        <div class="grid g2 mb"><div class="card"><div class="card-head"><h3>Substitution duties</h3><span class="subtle">This week</span></div>${duties.length ? `<div class="list">${duties.map(d => `<div class="li"><span class="li-ic tint-pink">${icon('swap', 'sm')}</span><div class="grow"><b>${d.sec} · Period ${d.p + 1}</b><div class="subtle" style="font-size:12.5px">${d.day} ${fmtDate(d.date, 'short')} · ${PERIOD_TIMES[d.p].time} · ${esc(DB.subjects[d.subject] ? DB.subjects[d.subject].name : d.subject)}</div></div></div>`).join('')}</div>` : UI.empty('check-circle', 'No cover duties', 'The office will notify you when you are assigned a substitution.')}</div>
        <div class="card"><div class="card-head"><h3>Leave balance</h3></div><div class="grid g3 mb" style="gap:10px">${Object.entries(bal).map(([k, v]) => `<div class="mini-kpi"><small>${k}</small><b>${v}</b><span class="subtle">days</span></div>`).join('')}</div>
          ${mine.length ? `<div class="list">${mine.map(l => `<div class="li"><div class="grow"><b>${esc(l.type)}</b> · ${fmtDate(l.from, 'short')}${l.to !== l.from ? ' – ' + fmtDate(l.to, 'short') : ''}<div class="subtle" style="font-size:12.5px">${l.days} day${l.days > 1 ? 's' : ''} · ${esc(l.reason)}${l.note ? ' · ' + esc(l.note) : ''}</div></div>${status(l.status)}${ERP.canCancelLeave(l) ? `<button class="btn sm" data-cl="${l.id}">Cancel</button>` : ''}</div>`).join('')}</div>` : '<p class="subtle">No leave requests yet.</p>'}</div></div>
        <div class="card"><div class="card-head"><h3>Payslips</h3><span class="subtle">FY 2026-27</span></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Month</th><th class="num">Gross</th><th class="num">Deductions</th><th class="num">Net pay</th><th>Paid on</th><th></th></tr></thead><tbody>${paid.slice().reverse().map(m => { const p = ERP.payslip(me.id, m); return `<tr><td><b>${ERP.monthLabel(m)}</b></td><td class="num">${inr(p.earned)}</td><td class="num">${inr(p.ded)}</td><td class="num"><b>${inr(p.net)}</b></td><td>${fmtDate(D().payroll[m].paidOn)}</td><td><button class="btn sm" data-slip="${m}">${icon('receipt', 'sm')} View</button></td></tr>`; }).join('')}</tbody></table></div>
          <button class="btn sm mt" id="mh-16">${icon('download', 'sm')} Tax summary (Form 16 preview)</button></div>`;
      $$('[data-slip]', el).forEach(b => b.onclick = () => payslipModal(me.id, b.dataset.slip));
      $$('[data-cl]', el).forEach(b => b.onclick = () => UI.confirmBox('Cancel this leave?', 'The office will be told. Approved days go back to your balance.', 'Cancel leave', () => { if (ERP.cancelLeave(b.dataset.cl)) toast('Leave cancelled'); Nav.route(); }, true));
      $('#mh-lv', el).onclick = () => leaveModal(me.id, () => Nav.route());
      $('#mh-16', el).onclick = () => { const ps = paid.map(m => ERP.payslip(me.id, m)); UI.download('tax-summary-2026-27.txt', `${DB.school.name}\nTAX SUMMARY (PREVIEW, NOT FORM 16)\n\nEmployee: ${me.name} (${me.id})\nFinancial year: 2026-27 (April to ${ERP.monthLabel(paid[paid.length - 1])})\n\nGross salary paid: Rs ${ps.reduce((a, p) => a + p.earned, 0).toLocaleString('en-IN')}\nProvident fund: Rs ${ps.reduce((a, p) => a + p.deductions[0][1], 0).toLocaleString('en-IN')}\nProfessional tax: Rs ${ps.reduce((a, p) => a + p.deductions[2][1], 0).toLocaleString('en-IN')}\nTDS deducted: Rs ${ps.reduce((a, p) => a + p.deductions[3][1], 0).toLocaleString('en-IN')}\n\nDemo document generated by DynPro Campus.`, 'text/plain'); toast('Tax summary downloaded'); };
    }
  });

  ERP.cover = { gaps, candidates };
  window.ERPHR = { payslipModal, absentOn, gaps, lessonInfo, teacherDay, nextClass };
})();
