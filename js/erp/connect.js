/* =========================================================================
   ERP connective tissue: operations-staff portal, Student 360, Staff 360,
   unified fee statement, approvals inbox, ERP settings & import,
   and group-level finance & HR
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, avatar, fmtDate, inr, stat, status, pageHead, modal, toast, opts, formData, chart, scalesY, PALETTE, bar, drawer, confirmBox } = UI;
  const X = ERPDB;
  const D = () => ERP.db();
  const S = () => State.get();
  const stu = id => DB.studentById[id];
  const staff = id => X.staffById[id];
  const sub = t => `<div class="subtle" style="font-size:12.5px">${t}</div>`;

  /* ============================ Operations-staff portal ============================ */
  const deskOf = userId => Object.keys(X.DESKS).find(k => X.DESKS[k].staff === userId) || 'accounts';
  const myDesk = () => { const s = S().session; return s && s.role === 'ops' ? deskOf(s.userId) : s && s.role === 'admin' ? 'admin' : null; };
  function opsMe(userId) { const s = staff(userId); const d = X.DESKS[deskOf(userId)]; return { name: s.name, sub: s.designation + ' · ' + d.name, rec: s }; }

  /* ============================ Approvals ============================ */
  const rule = type => (D().settings.approvals.find(a => a.type === type) || { steps: ['admin'] });
  const DESK_NAME = k => k === 'admin' ? 'Campus Admin' : k === 'principal' ? 'Principal' : k === 'head' ? 'Head office' : (X.DESKS[k] || { name: k }).name;
  const elsewhere = i => i.desk === 'principal' || i.desk === 'head'; // decided on the Principal's or Group Admin's own page
  function approvalItems() {
    const d = D(); const out = [];
    const push = (type, key, o) => { let steps = ERP.chain(type, o.size); if (type === 'Refund' && window.GroupAdmin && GroupAdmin.refundNeedsHead(o.amount)) steps = steps.concat('head'); let done = Math.min(d.approvalSteps[key] || 0, steps.length - 1); if (window.GroupAdmin && GroupAdmin.holds(key)) { steps = type === 'Purchase order' ? steps.slice(0, d.approvalSteps[key] || 0).filter(s => s !== 'principal').concat('principal', 'head') : ['head']; done = steps.length - 1; } out.push(Object.assign({ type, key, steps, done, desk: steps[done] }, o)); };
    d.staffLeave.filter(l => l.status === 'Pending').forEach(l => push('Staff leave', 'leave:' + l.id, { title: `${staff(l.staffId).name} · ${l.type}`, sub: `${fmtDate(l.from, 'short')}${l.to !== l.from ? ' – ' + fmtDate(l.to, 'short') : ''} · ${l.days} day(s) · ${l.reason}`, date: l.applied, size: l.days, link: 'staff:leave',
      apply: ok => ERP.decideLeave(l.id, ok) }));
    d.purchaseOrders.filter(p => p.status === 'Pending approval').forEach(p => { const amt = ERP.poTotal(p); push('Purchase order', 'po:' + p.id, { title: `${p.id} · ${(X.vendors.find(v => v.id === p.vendor) || {}).name}`, sub: p.lines.length + ' item line(s)', amount: amt, size: amt, date: p.date, link: 'inventory:orders', apply: ok => ERP.decideOrder(p.id, ok) }); });
    d.concessions.filter(c => c.status === 'Pending').forEach(c => push('Fee concession', 'cn:' + c.id, { title: `${stu(c.studentId).name} · ${c.pct}% ${(X.concessionTypes.find(t => t.id === c.type) || {}).name}`, sub: c.note || '', date: c.date, link: 'fee-setup:concessions', kid: c.studentId, note: c.pct + '%', page: 'fee-bill', apply: ok => { c.status = ok ? 'Approved' : 'Rejected'; c.by = 'Approval chain'; c.date = X.TODAY; } }));
    d.gatePasses.filter(g => g.status === 'Pending').forEach(g => push('Gate pass', 'gp:' + g.id, { title: `${stu(g.studentId).name} · ${g.type}`, sub: `Out ${fmtDate(g.out, 'time')} · back ${fmtDate(g.in, 'time')} · with ${g.by}`, date: g.out.slice(0, 10), link: 'hostel:passes', kid: g.studentId, note: g.type, apply: ok => { g.status = ok ? 'Approved' : 'Rejected'; } }));
    d.transportRequests.filter(t => t.status === 'Pending').forEach(t => push('Transport change', 'tr:' + t.id, { title: `${stu(t.studentId).name} · ${t.type}`, sub: t.note, date: t.date, link: 'transport:requests', kid: t.studentId, note: t.type, page: 'bus-tracking', apply: ok => { t.status = ok ? 'Approved' : 'Rejected'; if (ok) { if (t.type === 'Discontinue') delete d.transportAlloc[t.studentId]; else d.transportAlloc[t.studentId] = { route: t.route, stop: t.stop, since: X.TODAY }; } } }));
    d.earlyPickups.filter(e => e.status === 'Pending').forEach(e => push('Early pick-up', 'ep:' + e.id, { title: `${stu(e.studentId).name} · ${e.time}`, sub: `${e.by} (${e.rel}) · ${e.reason}`, date: X.TODAY, link: 'front-office:pickups', kid: e.studentId, note: `${e.by}, ${e.time}`, warn: e.rel === 'Not on list' ? 'Person is not on the authorised pick-up list' : null, apply: ok => { e.status = ok ? 'Released' : 'Rejected'; } }));
    d.refunds.filter(f => f.status === 'Pending').forEach(f => push('Refund', 'rf:' + f.id, { title: `${stu(f.studentId).name} · ${inr(f.amount)}`, sub: f.reason, amount: f.amount, date: f.date, link: 'fee-bill:' + f.studentId, kid: f.studentId, note: inr(f.amount), page: 'fee-bill', apply: ok => { f.status = ok ? 'Paid' : 'Rejected'; if (ok) ERP.addVoucher('Payment', '2003', '1002', f.amount, `Refund · ${stu(f.studentId).name} · ${f.reason}`); } }));
    d.bookings.filter(b => b.status === 'Requested').forEach(b => push('Facility booking', 'fb:' + b.id, { title: `${b.facility} · ${fmtDate(b.date, 'short')} ${b.from}–${b.to}`, sub: `${b.by} · ${b.purpose}`, date: b.date, link: 'events:bookings', by: b.by, apply: ok => { b.status = ok ? 'Confirmed' : 'Rejected'; } }));
    return out.sort((a, b) => (a.date || '') < (b.date || '') ? -1 : 1);
  }
  const mine = () => { const k = myDesk(); return approvalItems().filter(i => k === 'admin' || i.desk === k); };
  function decide(item, ok) {
    const d = D(); if (elsewhere(item)) { toast('This is waiting for ' + (item.desk === 'head' ? 'head office' : 'the Principal'), 'info'); return; }
    if (!ok || item.done + 1 >= item.steps.length) { item.apply(ok); if (item.kid) Flow.decided(item.type, item.kid, ok, item.note || '', item.page); if (item.by) { const t = DB.teachers.find(x => x.full === item.by); if (t) Flow.teacher(t.id, { icon: 'pin', type: 'Booking', title: `${item.type} ${ok ? 'confirmed' : 'not approved'}: ${item.title}`, link: 'events' }); } delete d.approvalSteps[item.key]; ERP.log(`${ok ? 'Approved' : 'Rejected'} ${item.type.toLowerCase()}: ${item.title}`, 'Approvals'); }
    else { d.approvalSteps[item.key] = item.done + 1; ERP.log(`${DESK_NAME(item.desk)} approved ${item.type.toLowerCase()} (${item.title}); sent to ${DESK_NAME(item.steps[item.done + 1])}`, 'Approvals'); }
    ERP.save();
  }
  Nav.register('approvals', {
    title: 'Approvals',
    render(el) {
      const k = myDesk(); const list = mine(); const all = approvalItems();
      const types = [...new Set(list.map(i => i.type))];
      el.innerHTML = pageHead(k === 'admin' ? 'Approvals Inbox' : 'My Approvals', k === 'admin' ? 'Every request waiting anywhere in the campus, with where it is in its approval chain. You can approve any step except those of the Principal and head office.' : `Requests waiting for ${esc(DESK_NAME(k))}. Approved items move to the next step automatically.`, `<button class="btn" data-go="${k === 'admin' ? 'erp-settings:approvals' : 'dashboard'}">${icon(k === 'admin' ? 'settings' : 'home', 'sm')} ${k === 'admin' ? 'Approval rules' : 'Dashboard'}</button>`) + `
        <div class="kpi-row mb">${stat({ icon: 'inbox', tint: 'indigo', label: 'Waiting for you', value: list.filter(i => !elsewhere(i)).length })}${stat({ icon: 'clock', tint: 'amber', label: 'Waiting elsewhere', value: all.length - list.filter(i => !elsewhere(i)).length })}${stat({ icon: 'alert', tint: 'pink', label: 'Older than 3 days', value: list.filter(i => i.date && ERP.days(i.date, X.TODAY) > 3).length })}${stat({ icon: 'check-circle', tint: 'teal', label: 'Decided today', value: D().log.filter(l => l.area === 'Approvals' && l.at.slice(0, 10) === new Date().toISOString().slice(0, 10)).length })}</div>
        <div class="mb" id="ap-f"></div><div id="ap-l"></div>`;
      const draw = t => {
        const rows = list.filter(i => !t || i.type === t);
        $('#ap-l', el).innerHTML = rows.length ? `<div class="card"><div class="list">${rows.map(i => `<div class="li" style="align-items:flex-start"><span class="li-ic tint-indigo">${icon({ 'Staff leave': 'calendar', 'Purchase order': 'package', 'Fee concession': 'heart', 'Gate pass': 'logout', 'Transport change': 'bus', 'Early pick-up': 'user', Refund: 'wallet', 'Facility booking': 'pin' }[i.type] || 'inbox', 'sm')}</span>
          <div class="grow"><div class="row" style="gap:8px"><b>${esc(i.title)}</b><span class="badge">${esc(i.type)}</span>${i.amount ? `<span class="badge info">${inr(i.amount)}</span>` : ''}</div>${sub(esc(i.sub))}${i.warn ? `<div class="down" style="font-size:12.5px;margin-top:3px">${icon('alert', 'sm')} ${esc(i.warn)}</div>` : ''}
          <div class="row" style="gap:4px;margin-top:8px;flex-wrap:wrap">${i.steps.map((s, n) => `<span class="badge ${n < i.done ? 'good' : n === i.done ? 'warn' : ''}">${n < i.done ? '✓ ' : ''}${esc(DESK_NAME(s))}</span>${n < i.steps.length - 1 ? icon('chevron-right', 'sm') : ''}`).join('')}<span class="subtle" style="font-size:12px;margin-left:6px">${i.date ? 'requested ' + fmtDate(i.date, 'short') : ''}</span></div></div>
          <div class="row" style="gap:6px"><button class="btn sm" data-go="${i.link}">${icon('eye', 'sm')}</button>${elsewhere(i) ? `<span class="subtle">Waiting for ${i.desk === 'head' ? 'head office' : 'the Principal'}</span>` : `<button class="btn sm" data-no="${esc(i.key)}">Reject</button><button class="btn sm primary" data-ok="${esc(i.key)}">${i.done + 1 >= i.steps.length ? 'Approve' : 'Approve & forward'}</button>`}</div></div>`).join('')}</div></div>` : `<div class="card">${UI.empty('check-circle', 'Nothing waiting', 'You are all caught up.')}</div>`;
        $$('[data-ok]', el).forEach(b => b.onclick = () => { const it = list.find(i => i.key === b.dataset.ok); decide(it, true); toast(it.done + 1 >= it.steps.length ? `${it.type} approved` : `Approved; forwarded to ${DESK_NAME(it.steps[it.done + 1])}`); Nav.route(); });
        $$('[data-no]', el).forEach(b => b.onclick = () => { const it = list.find(i => i.key === b.dataset.no); decide(it, false); toast(`${it.type} rejected; requester notified`, 'info'); Nav.route(); });
      };
      UI.tabs($('#ap-f', el), [{ id: '', label: 'All', count: list.length }].concat(types.map(t => ({ id: t, label: t, count: list.filter(i => i.type === t).length }))), '', draw);
      draw('');
    }
  });

  /* ============================ Ops dashboard ============================ */
  const DESK_KPIS = {
    accounts: () => { const b = ERP.balances(); return [['landmark', 'teal', 'Bank balance', ERP.crore(ERP.natural('1002', b)), 'accounts'], ['wallet', 'indigo', 'Fees overdue', DB.fees.filter(f => f.status === 'Overdue' && !S().feePayments[f.studentId]).length + ' students', 'fees'], ['globe', 'amber', 'Gateway pending', D().gatewayTxns.filter(t => t.status === 'Pending settlement').length, 'fee-setup:gateway'], ['briefcase', 'pink', 'December payroll', D().payroll['2026-12'].status, 'payroll']]; },
    hr: () => [['users', 'teal', 'Staff present', Object.values(D().staffAttendance).filter(a => ['Present', 'Late'].includes(a.status)).length + ' / ' + X.staff.length, 'staff:attendance'], ['swap', 'pink', 'Teachers away', ERP.absentTeachers().length, 'substitutions'], ['user', 'indigo', 'Open positions', D().openings.filter(o => o.status === 'Open').length, 'hr-lifecycle'], ['award', 'amber', 'Appraisals pending', Object.values(D().appraisals).filter(a => !a.principal).length, 'hr-lifecycle:appraisals']],
    admissions: () => { const L = D().leads; return [['user', 'indigo', 'Open enquiries', L.filter(l => !['Fee paid', 'Lost'].includes(l.stage)).length, 'enquiries'], ['clock', 'amber', 'Follow-ups due', L.filter(l => l.next && l.next <= X.TODAY).length, 'enquiries'], ['check-circle', 'teal', 'Seats confirmed', L.filter(l => l.stage === 'Fee paid').length, 'enquiries'], ['trending', 'pink', 'Conversion', Math.round(L.filter(l => l.stage === 'Fee paid').length / L.length * 100) + '%', 'enquiries']]; },
    front: () => [['users', 'indigo', 'Visitors in campus', D().visitors.filter(v => !v.out).length, 'front-office'], ['clock', 'amber', 'Late-comers today', D().lateComers.filter(l => l.date === X.TODAY).length, 'front-office:late'], ['user', 'pink', 'Pick-ups pending', D().earlyPickups.filter(e => e.status === 'Pending').length, 'front-office:pickups'], ['mail', 'teal', 'Post to deliver', D().postal.filter(p => p.status === 'Pending').length, 'front-office:postal']],
    transport: () => [['bus', 'indigo', 'Buses', X.routes.length, 'transport'], ['users', 'teal', 'Riders', Object.keys(D().transportAlloc).length, 'transport:riders'], ['alert', 'pink', 'Documents due', D().vehicles.reduce((n, v) => n + ['insurance', 'fitness', 'permit', 'puc'].filter(k => ERP.docStatus(v[k]) !== 'Valid').length, 0), 'transport:fleet'], ['inbox', 'amber', 'Requests', D().transportRequests.filter(t => t.status === 'Pending').length, 'transport:requests']],
    hostel: () => [['bed', 'indigo', 'Residents', Object.keys(D().hostelResidents).length, 'hostel:residents'], ['logout', 'amber', 'Out on pass', D().gatePasses.filter(g => g.status === 'Out').length, 'hostel:passes'], ['check', 'teal', 'Roll call marked', Object.keys(D().nightRoll[X.TODAY] || {}).length, 'hostel:roll'], ['heart', 'pink', 'Infirmary visits today', D().healthVisits.filter(v => v.date === X.TODAY && D().hostelResidents[v.studentId]).length, 'health']],
    library: () => { const out = D().loans.filter(l => !l.returned); return [['book', 'indigo', 'On loan', out.length, 'library-desk'], ['alert', 'pink', 'Overdue', out.filter(l => l.due < X.TODAY).length, 'library-desk:overdue'], ['bookmark', 'amber', 'Reservations', D().reservations.filter(r => r.status === 'Waiting').length, 'library-desk:reservations'], ['layers', 'teal', 'Titles', X.books.length, 'library-desk:catalogue']]; },
    stores: () => [['package', 'indigo', 'Low stock', D().items.filter(i => ERP.stockStatus(i) !== 'In stock').length, 'inventory:stock'], ['receipt', 'amber', 'POs open', D().purchaseOrders.filter(p => ['Draft', 'Pending approval', 'Approved'].includes(p.status)).length, 'inventory:orders'], ['wallet', 'teal', 'Canteen sales today', inr(D().sales.filter(s => s.date === X.TODAY).reduce((a, s) => a + s.total, 0)), 'store-pos'], ['settings', 'pink', 'Maintenance open', D().maintenance.filter(m => m.status !== 'Resolved').length, 'inventory:maintenance']],
    health: () => [['heart', 'pink', 'Visits today', D().healthVisits.filter(v => v.date === X.TODAY).length, 'health'], ['logout', 'amber', 'Sent home this week', D().healthVisits.filter(v => v.outcome === 'Sent home').length, 'health'], ['alert', 'indigo', 'Students with allergies', Object.values(D().healthRecords).filter(h => h.allergies.length).length, 'health:records'], ['shield', 'teal', 'Vaccines due', Object.values(D().healthRecords).filter(h => h.vaccines !== 'Complete').length, 'health:records']]
  };
  function opsDash(el) {
    const k = myDesk(); const me = staff(S().session.userId); const d = X.DESKS[k];
    const items = mine();
    const m = Nav.menu('ops').filter(x => x.items).flatMap(g => g.items).concat(Nav.menu('ops').filter(x => x.id && !['dashboard', 'directory'].includes(x.id)).map(x => [x.id, x.label]));
    el.innerHTML = pageHead(`Good morning, ${esc(me.short.split(' ')[0])}`, `${esc(me.designation)} · ${esc(d.name)} desk · ${fmtDate(X.TODAY)}`) + `<div class="kpi-row mb">${DESK_KPIS[k]().map(([ic, tint, label, value, link]) => stat({ icon: ic, tint, label, value, link })).join('')}</div>
      <div class="grid g-2-1"><div class="card"><div class="card-head"><h3>Waiting for you</h3><button class="btn sm" data-go="approvals">Open inbox</button></div>${items.length ? `<div class="list">${items.slice(0, 6).map(i => `<div class="li" data-go="approvals" style="cursor:pointer"><span class="li-ic tint-amber">${icon('inbox', 'sm')}</span><div class="grow"><b>${esc(i.title)}</b>${sub(esc(i.type) + (i.amount ? ' · ' + inr(i.amount) : ''))}</div>${icon('chevron-right', 'sm')}</div>`).join('')}</div>` : UI.empty('check-circle', 'No approvals waiting', 'Requests that need your desk will appear here.')}</div>
      <div class="card"><div class="card-head"><h3>Your screens</h3></div><div class="list">${m.map(([id, l]) => `<div class="li" data-go="${id}" style="cursor:pointer"><span class="li-ic tint-${d.tint}">${icon('arrow-right', 'sm')}</span><div class="grow"><b>${esc(l)}</b></div></div>`).join('')}</div></div></div>`;
  }

  /* ============================ Fee statement ============================ */
  function feeStatement(sid) {
    const s = stu(sid); const f = DB.fees.find(x => x.studentId === sid) || { installments: [], annual: 0 };
    const d = D(); const band = DB.gradeById[s.grade].band;
    const alloc = d.transportAlloc[sid], rt = alloc && X.routeById[alloc.route], hostel = d.hostelResidents[sid];
    const conc = d.concessions.filter(c => c.studentId === sid && c.status === 'Approved');
    const tuitionQ = q => q.amount;
    const lines = []; const L = (date, text, charge, credit, kind) => lines.push({ date, text, charge: charge || 0, credit: credit || 0, kind });
    const counter = S().feePayments[sid] || 0;
    const annualExtra = (d.feeHeads.find(h => h.id === 'FH2').bands[band] || 0) + (d.feeHeads.find(h => h.id === 'FH3').bands[band] || 0);
    f.installments.forEach((q, i) => {
      const due = q.date; const upcoming = due > X.TODAY;
      let amt = tuitionQ(q); L(due, `${q.q} tuition fee`, amt, 0, upcoming ? 'upcoming' : 'charge');
      if (i === 0 && annualExtra) { L(due, 'Annual charges (sports, library, activities, lab)', annualExtra, 0, 'charge'); amt += annualExtra; }
      if (rt) { L(due, `${q.q} transport · ${rt.name}`, rt.fee / 4, 0, upcoming ? 'upcoming' : 'charge'); amt += rt.fee / 4; }
      if (hostel) { L(due, `${q.q} hostel & mess`, d.settings.hostelFee / 4, 0, upcoming ? 'upcoming' : 'charge'); amt += d.settings.hostelFee / 4; }
      conc.forEach(c => { const v = Math.round(q.amount * c.pct / 100); L(due, `${q.q} concession · ${(X.concessionTypes.find(t => t.id === c.type) || {}).name} (${c.pct}%)`, 0, v, upcoming ? 'upcoming' : 'credit'); amt -= v; });
      if (q.status === 'Paid') L(X.addDays(due, i === 0 ? -3 : 2), `Payment received · ${q.q} (${['UPI', 'Net banking', 'Card', 'Cheque'][(sid.charCodeAt(5) + i) % 4]})`, 0, amt, 'payment');
      else if (!upcoming && counter) L(X.TODAY, `Payment at fee counter · ${q.q}`, 0, amt, 'payment');
      else if (q.status === 'Overdue' && !upcoming) { const late = Math.max(0, ERP.days(due, X.TODAY) - d.lateFee.graceDays); if (late) L(X.addDays(due, d.lateFee.graceDays + 1), `Late fee · ${late} days × ${inr(d.lateFee.perDay)} (capped)`, Math.min(d.lateFee.cap, late * d.lateFee.perDay), 0, 'charge'); }
    });
    d.loans.filter(l => l.member === sid && ERP.loanFine(l) && !l.returned).forEach(l => L(l.due, `Library fine (accruing) · ${(X.bookById[l.book] || {}).title}`, ERP.loanFine(l), 0, 'charge'));
    d.feePaid.filter(p => p.sid === sid).forEach(p => L(p.date, `Payment received · ${p.mode}${p.ref ? ' · ' + p.ref : ''}`, 0, p.amount, 'payment'));
    d.refunds.filter(r => r.studentId === sid).forEach(r => L(r.date, `Refund ${r.status === 'Paid' ? 'paid' : 'requested'} · ${r.reason}`, 0, 0, 'info'));
    lines.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.kind === 'payment' ? 1 : -1);
    let bal = 0; lines.forEach(l => { if (l.kind !== 'upcoming') bal += l.charge - l.credit; l.bal = bal; });
    const upcoming = lines.filter(l => l.kind === 'upcoming').reduce((a, l) => a + l.charge - l.credit, 0);
    return { s, lines, due: Math.max(0, Math.round(bal)), advance: Math.max(0, -Math.round(bal)), upcoming: Math.round(upcoming), rt, hostel, conc, wallet: d.wallets[sid] };
  }
  function studentPicker(page, current) {
    const list = DB.students;
    return `<div class="row mb"><input class="input" id="pk-s" list="pk-l" placeholder="Search a student by name or ID…" style="max-width:360px"><datalist id="pk-l">${list.map(s => `<option value="${s.id}">${esc(s.name)} · ${s.classId}</option>`).join('')}</datalist><button class="btn" id="pk-go">${icon('search', 'sm')} Open</button>${current ? `<span class="subtle">Showing ${esc(current.name)}</span>` : ''}</div>`;
  }
  function wirePicker(el, page) { const go = () => { const v = $('#pk-s', el).value.trim(); const s = stu(v) || DB.students.find(x => x.name.toLowerCase() === v.toLowerCase()); if (s) Nav.go(page, s.id); else toast('No student found', 'bad'); }; $('#pk-go', el).onclick = go; $('#pk-s', el).onkeydown = e => { if (e.key === 'Enter') go(); }; }
  Nav.register('fee-bill', {
    title: 'Fee Statement',
    render(el, param, role) {
      const parent = role === 'parent';
      const sid = parent ? App.student().id : (stu(param) ? param : 'STU0801');
      const st = feeStatement(sid); const s = st.s;
      el.innerHTML = pageHead(parent ? 'Fee Statement' : 'Student Fee Statement', parent ? `${esc(s.name)} · every charge, concession and payment in one place` : 'Tuition, transport, hostel, concessions, late fees, fines and payments on one bill', `<button class="btn" id="fb-p">${icon('print', 'sm')} Print statement</button>${!parent && st.due ? `<button class="btn primary" id="fb-pay">${icon('wallet', 'sm')} Collect ${inr(st.due)}</button>` : ''}${parent && st.due ? `<button class="btn primary" data-go="fees">${icon('wallet', 'sm')} Pay ${inr(st.due)}</button>` : ''}`) + (parent ? '' : studentPicker('fee-bill', s)) + `
        <div class="kpi-row mb">${stat({ icon: 'alert', tint: st.due ? 'pink' : 'teal', label: 'Due now', value: inr(st.due), sub: st.advance ? inr(st.advance) + ' in advance' : '' })}${stat({ icon: 'calendar', tint: 'amber', label: 'Next instalment (Q4)', value: inr(st.upcoming), sub: 'Due ' + fmtDate('2027-01-10') })}${stat({ icon: 'bus', tint: 'indigo', label: 'Services billed', value: [st.rt ? 'Transport' : '', st.hostel ? 'Hostel' : ''].filter(Boolean).join(' + ') || 'Tuition only' })}${stat({ icon: 'heart', tint: 'teal', label: 'Concessions', value: st.conc.length ? st.conc.map(c => c.pct + '%').join(', ') : 'None' })}</div>
        <div class="card"><div class="card-head"><div class="person">${avatar(s.name)}<div><b>${esc(s.name)}</b><small>${s.id} · ${s.classId}${st.rt ? ' · ' + esc(st.rt.name) : ''}${st.hostel ? ' · hosteller' : ''}</small></div></div>${parent ? '' : `<button class="btn sm" data-go="student-360:${s.id}">${icon('user', 'sm')} Student 360</button><button class="btn sm" id="fb-rf">${icon('undo', 'sm')} Refund request</button>`}</div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Particulars</th><th class="num">Charges</th><th class="num">Credits & payments</th><th class="num">Balance</th></tr></thead><tbody>${st.lines.map(l => `<tr style="${l.kind === 'upcoming' ? 'color:var(--text-3)' : ''}"><td>${fmtDate(l.date)}</td><td>${esc(l.text)}${l.kind === 'upcoming' ? ' <span class="badge">Upcoming</span>' : ''}</td><td class="num">${l.charge ? inr(l.charge) : ''}</td><td class="num">${l.credit ? `<span class="up">${inr(l.credit)}</span>` : ''}</td><td class="num">${l.kind === 'upcoming' || l.kind === 'info' ? '' : `<b>${l.bal < 0 ? inr(-l.bal) + ' Cr' : inr(l.bal)}</b>`}</td></tr>`).join('')}</tbody></table></div></div>`;
      if (!parent) wirePicker(el, 'fee-bill');
      $('#fb-p', el).onclick = () => { const T = D().settings.templates; UI.printDoc('Fee statement ' + s.name, `<h1>${esc(T.receiptHeader)}</h1><div class="meta"><span>Fee statement · ${DB.school.currentYear}</span><span>${fmtDate(X.TODAY)}</span></div><p><b>${esc(s.name)}</b> · ${s.id} · ${s.classId}</p><table><tr><th>Date</th><th>Particulars</th><th>Charges</th><th>Credits</th><th>Balance</th></tr>${st.lines.filter(l => l.kind !== 'upcoming').map(l => `<tr><td>${fmtDate(l.date)}</td><td>${esc(l.text)}</td><td>${l.charge ? inr(l.charge) : ''}</td><td>${l.credit ? inr(l.credit) : ''}</td><td>${l.bal < 0 ? inr(-l.bal) + ' Cr' : inr(l.bal)}</td></tr>`).join('')}</table><p><b>Due now: ${inr(st.due)}</b> · Next instalment ${inr(st.upcoming)} on 10 Jan 2027</p><div class="callout">${esc(T.receiptFooter)}</div>`); };
      const pay = $('#fb-pay', el); if (pay) pay.onclick = () => modal({ title: 'Collect payment', icon: 'wallet', okText: 'Record & print receipt', body: `<div class="form-grid"><div class="field"><label>Amount (₹)</label><input class="input" type="number" name="amount" value="${st.due}"></div><div class="field"><label>Mode</label><select class="select" name="mode">${opts(['Cash', 'UPI', 'Cheque', 'Bank transfer', 'Card (POS)'])}</select></div><div class="field full"><label>Reference</label><input class="input" name="ref" placeholder="Cheque / UTR no."></div></div>`,
        onOk: m => { const v = formData(m); const amt = +v.amount; if (!(amt > 0)) { toast('Enter an amount', 'bad'); return false; } const no = D().settings.numbering.receipt + String(D().feePaid.length + 4101).padStart(5, '0');
          D().feePaid.push({ sid, amount: amt, date: X.TODAY, mode: v.mode, ref: v.ref || no }); ERP.addVoucher('Receipt', v.mode === 'Cash' ? '1001' : '1002', '4001', amt, `Fee collected · ${s.name} · ${no}`); ERP.log(`Collected ${inr(amt)} from ${s.name} (${v.mode})`, 'Fee counter'); ERP.save();
          const T = D().settings.templates; UI.printDoc('Receipt ' + no, `<h1>${esc(T.receiptHeader)}</h1><div class="meta"><span>Fee receipt ${no}</span><span>${fmtDate(X.TODAY)}</span></div><table><tr><th>Student</th><td>${esc(s.name)} (${s.id}) · ${s.classId}</td></tr><tr><th>Amount</th><td>${inr(amt)}</td></tr><tr><th>Mode</th><td>${esc(v.mode)} ${esc(v.ref || '')}</td></tr></table><div class="callout">${esc(T.receiptFooter)}</div>`, { silent: true }); toast(`Receipt ${no} issued`); Nav.route(); } });
      const rf = $('#fb-rf', el); if (rf) rf.onclick = () => modal({ title: 'Raise a refund', icon: 'undo', okText: 'Send for approval', body: `<div class="form-grid"><div class="field"><label>Amount (₹)</label><input class="input" type="number" name="amount" value="10000"></div><div class="field"><label>Reason</label><select class="select" name="reason">${opts(['Caution deposit · leaving school', 'Excess payment', 'Transport discontinued mid-term', 'Hostel vacated'])}</select></div></div><p class="subtle">Goes to Accounts, then the Campus Admin, as set in the approval rules.</p>`,
        onOk: m => { const v = formData(m); D().refunds.unshift({ id: ERP.nextId('RF'), studentId: sid, amount: +v.amount, reason: v.reason, status: 'Pending', date: X.TODAY }); ERP.save(); toast('Refund sent for approval'); Nav.route(); } });
    }
  });

  /* ============================ Student 360 ============================ */
  Nav.register('student-360', {
    title: 'Student 360',
    render(el, param) {
      const s = stu(param) || stu('STU0801'); const d = D();
      const p = DB.parentById[s.parentId] || {}; const fs = feeStatement(s.id);
      const alloc = d.transportAlloc[s.id], rt = alloc && X.routeById[alloc.route]; const h = d.hostelResidents[s.id];
      const room = h && X.rooms.find(r => r.id === h.room);
      const loans = d.loans.filter(l => l.member === s.id); const out = loans.filter(l => !l.returned);
      const hr = d.healthRecords[s.id] || { allergies: [], conditions: [] }; const visits = d.healthVisits.filter(v => v.studentId === s.id);
      const w = d.wallets[s.id]; const spend = d.sales.filter(x => x.studentId === s.id);
      const pick = d.pickupAuth[s.id] || []; const lates = d.lateComers.filter(l => l.studentId === s.id);
      const subs = Object.keys(s.marks || {});
      const timeline = [
        ...visits.map(v => [v.date, 'heart', `Infirmary: ${v.complaint} · ${v.outcome}`]), ...loans.map(l => [l.returned || l.issued, 'book', `${l.returned ? 'Returned' : 'Borrowed'} “${(X.bookById[l.book] || {}).title}”`]),
        ...spend.slice(0, 4).map(x => [x.date, 'wallet', `Canteen/store purchase ${inr(x.total)} (${x.pay})`]), ...lates.map(l => [l.date, 'clock', `Late arrival ${l.time} · ${l.reason}`]),
        ...fs.lines.filter(l => l.kind === 'payment').map(l => [l.date, 'receipt', `${l.text} · ${inr(l.credit)}`]), ...(alloc ? [[alloc.since, 'bus', `Transport allocated · ${rt.name}`]] : []), ...(h ? [[h.since, 'bed', `Hostel room ${room.no} allotted`]] : [])
      ].sort((a, b) => a[0] < b[0] ? 1 : -1).slice(0, 12);
      const card = (title, ic, body, go) => `<div class="card"><div class="card-head"><span class="li-ic tint-indigo" style="width:32px;height:32px">${icon(ic, 'sm')}</span><h3>${title}</h3>${go ? `<button class="btn sm" data-go="${go}">${icon('arrow-right', 'sm')}</button>` : ''}</div>${body}</div>`;
      el.innerHTML = pageHead('Student 360', 'Everything the school knows about one student, from every module') + studentPicker('student-360', s) + `
        <div class="card mb"><div class="row wrap" style="gap:16px">${avatar(s.name, 'xl')}<div class="grow"><h2>${esc(s.name)}</h2><div class="subtle">${s.id} · ${DB.gradeById[s.grade].label} – ${s.section} · Roll ${s.roll} · ${s.house} House · born ${fmtDate(s.dob)}</div>
          <div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap">${status('Active')}${rt ? '<span class="badge info">Bus rider</span>' : ''}${h ? '<span class="badge violet">Hosteller</span>' : ''}${hr.allergies.length ? `<span class="badge bad">Allergy: ${esc(hr.allergies.join(', '))}</span>` : ''}${hr.conditions.length ? `<span class="badge warn">${esc(hr.conditions.join(', '))}</span>` : ''}${fs.due ? `<span class="badge bad">${inr(fs.due)} fees due</span>` : '<span class="badge good">Fees clear</span>'}</div></div>
          <dl class="kv" style="min-width:280px"><dt>Parent</dt><dd>${esc(p.name || '—')} ${p.relation ? '(' + esc(p.relation) + ')' : ''}</dd><dt>Phone</dt><dd>${esc(p.phone || '—')}</dd><dt>Blood group</dt><dd>${esc(hr.blood || '—')}</dd></dl></div></div>
        <div class="grid g3 mb">
          ${card('Academics', 'graduation', `<div class="row between mb"><span>Overall</span><b>${App.overall(s)}%</b></div><div class="row between mb"><span>Attendance</span><b class="${s.attendance < 85 ? 'down' : ''}">${s.attendance}%</b></div>${subs.slice(0, 5).map(k => `<div class="row" style="gap:8px;margin-bottom:6px"><span style="width:90px;font-size:12.5px">${esc(DB.subjects[k] ? DB.subjects[k].name : k)}</span><div class="grow">${bar(App.pct(s, k), DB.subjects[k] && DB.subjects[k].color, 'thin')}</div><small>${App.pct(s, k)}%</small></div>`).join('')}`, 'exam-ops:reportcard')}
          ${card('Fees', 'wallet', `<div class="row between mb"><span>Due now</span><b class="${fs.due ? 'down' : 'up'}">${inr(fs.due)}</b></div><div class="row between mb"><span>Next instalment</span><b>${inr(fs.upcoming)}</b></div><div class="row between"><span>Concessions</span><b>${fs.conc.length ? fs.conc.map(c => c.pct + '%').join(', ') : 'None'}</b></div>`, 'fee-bill:' + s.id)}
          ${card('Transport', 'bus', rt ? `<dl class="kv"><dt>Route</dt><dd>${esc(rt.name)}</dd><dt>Stop</dt><dd>${esc(rt.stops[alloc.stop].name)}</dd><dt>Pick-up</dt><dd>${rt.stops[alloc.stop].pickup}</dd><dt>Bus</dt><dd>${rt.vehicle}</dd></dl>` : '<p class="subtle">Does not use school transport.</p>', rt ? 'transport:riders' : null)}
          ${card('Hostel', 'bed', h ? `<dl class="kv"><dt>Room</dt><dd>${X.blocks.find(b => b.id === room.block).name} ${room.no}</dd><dt>Since</dt><dd>${fmtDate(h.since)}</dd><dt>Mess</dt><dd>${h.mess}</dd><dt>Guardian</dt><dd>${esc(h.guardian)}</dd></dl>` : '<p class="subtle">Day scholar.</p>', h ? 'hostel:residents' : null)}
          ${card('Library', 'book', out.length ? `<div class="list">${out.map(l => `<div class="li" style="padding:6px 0"><div class="grow" style="font-size:13px">${esc((X.bookById[l.book] || {}).title)}</div>${status(l.due < X.TODAY ? 'Overdue' : 'Issued')}</div>`).join('')}</div>` : `<p class="subtle">No books out · ${loans.length} borrowed this year.</p>`, 'library-desk')}
          ${card('Health', 'heart', `<dl class="kv"><dt>Allergies</dt><dd>${esc(hr.allergies.join(', ') || 'None recorded')}</dd><dt>Conditions</dt><dd>${esc(hr.conditions.join(', ') || 'None recorded')}</dd><dt>Vision</dt><dd>${esc(hr.vision || '—')}</dd><dt>Vaccines</dt><dd>${esc(hr.vaccines || '—')}</dd><dt>Infirmary visits</dt><dd>${visits.length}</dd></dl>`, 'health:records')}
          ${card('Wallet', 'wallet', w ? `<div class="row between mb"><span>Balance</span><b>${inr(w.balance)}</b></div><div class="row between mb"><span>Daily limit</span><b>${inr(w.limit)}</b></div><div class="row between"><span>Purchases this term</span><b>${spend.length}</b></div>` : '<p class="subtle">No canteen wallet.</p>', 'store-pos:wallets')}
          ${card('Pick-up & gate', 'shield', `<div class="list">${pick.map(a => `<div class="li" style="padding:6px 0"><div class="grow" style="font-size:13px"><b>${esc(a.name)}</b> · ${esc(a.rel)}</div>${a.photo ? '<span class="badge good">Photo on file</span>' : '<span class="badge warn">No photo</span>'}</div>`).join('') || '<p class="subtle">No authorised people recorded.</p>'}</div><div class="subtle mt" style="font-size:12.5px">${lates.length} late arrival(s) this term</div>`, 'front-office:pickups')}
          ${card('Timeline', 'clock', timeline.length ? `<div class="list">${timeline.map(t => `<div class="li" style="padding:6px 0">${icon(t[1], 'sm')}<div class="grow" style="font-size:12.5px">${esc(t[2])}</div><small class="subtle">${fmtDate(t[0], 'short')}</small></div>`).join('')}</div>` : '<p class="subtle">No activity yet.</p>')}
        </div>`;
      wirePicker(el, 'student-360');
    }
  });

  /* ============================ Staff 360 ============================ */
  Nav.register('staff-360', {
    title: 'Staff 360',
    render(el, param) {
      const s = staff(param) || X.staff[0]; const d = D();
      const a = d.staffAttendance[s.id]; const bal = d.leaveBalance[s.id]; const lv = d.staffLeave.filter(l => l.staffId === s.id);
      const t = s.teacherId && DB.teacherById[s.teacherId];
      const today = t ? Object.keys(DB.timetables).flatMap(sec => ERP.row(sec, 'Mon').map((c, p) => c && c.teacher === t.id ? { sec, p, subject: c.subject } : null).filter(Boolean)).sort((x, y) => x.p - y.p) : [];
      const covers = Object.entries(d.subs).flatMap(([date, m]) => Object.entries(m).filter(([, v]) => t && v === t.id).map(([k]) => ({ date, k })));
      const trn = d.training.filter(x => x.staffId === s.id); const hrs = trn.reduce((n, x) => n + x.hours, 0);
      const ap = d.appraisals[s.id] || {}; const last = ERP.payslip(s.id, '2026-11');
      const assets = X.issuedAssets[s.id] || []; const exit = d.exits.find(e => e.staffId === s.id);
      el.innerHTML = pageHead('Staff 360', 'One view of a staff member across HR, payroll, timetable, training and assets') + `<div class="row mb"><select class="select" id="s3-p" style="max-width:420px">${opts(X.staff.map(x => [x.id, x.name + ' · ' + x.designation]), s.id)}</select></div>
        <div class="card mb"><div class="row wrap" style="gap:16px">${avatar(s.short || s.name, 'xl')}<div class="grow"><h2>${esc(s.name)}</h2><div class="subtle">${s.id} · ${esc(s.designation)} · ${esc(s.dept)} · joined ${fmtDate(s.joined)}</div><div class="row" style="margin-top:8px;gap:6px">${status(a.status)}${exit ? '<span class="badge warn">Serving notice · last day ' + fmtDate(exit.lastDay, 'short') + '</span>' : ''}${t ? `<span class="badge info">${esc(DB.subjects[t.subject].name)}</span>` : ''}</div></div><dl class="kv" style="min-width:260px"><dt>Phone</dt><dd>${esc(s.phone)}</dd><dt>Email</dt><dd>${esc(s.email)}</dd><dt>In-time today</dt><dd>${a.in || '—'}</dd></dl></div></div>
        <div class="grid g3">
          <div class="card"><div class="card-head"><h3>Today’s timetable</h3></div>${t ? (today.length ? `<div class="list">${today.map(x => `<div class="li" style="padding:6px 0"><b style="width:30px">P${x.p + 1}</b><div class="grow">${x.sec} · ${esc(DB.subjects[x.subject] ? DB.subjects[x.subject].name : x.subject)}</div></div>`).join('')}</div>` : '<p class="subtle">No periods today.</p>') + `<div class="subtle mt" style="font-size:12.5px">${covers.length} substitution(s) covered this week</div>` : '<p class="subtle">Non-teaching role.</p>'}</div>
          <div class="card"><div class="card-head"><h3>Leave</h3><button class="btn sm" data-go="staff:leave">${icon('arrow-right', 'sm')}</button></div><div class="grid g3 mb" style="gap:8px">${Object.entries(bal).map(([k, v]) => `<div class="mini-kpi"><small>${k.split(' ')[0]}</small><b>${v}</b></div>`).join('')}</div>${lv.map(l => `<div class="row between" style="font-size:12.5px;padding:3px 0"><span>${esc(l.type)} · ${fmtDate(l.from, 'short')}</span>${status(l.status)}</div>`).join('')}</div>
          <div class="card"><div class="card-head"><h3>Pay (Nov 2026)</h3><button class="btn sm" data-go="payroll:2026-11">${icon('arrow-right', 'sm')}</button></div><dl class="kv"><dt>Gross</dt><dd>${inr(last.earned)}</dd><dt>Deductions</dt><dd>${inr(last.ded)}</dd><dt>Net pay</dt><dd><b>${inr(last.net)}</b></dd><dt>Annual CTC</dt><dd>${ERP.lakh(last.gross * 12 + last.employer * 12)}</dd></dl></div>
          <div class="card"><div class="card-head"><h3>Training (CPD)</h3><button class="btn sm" data-go="hr-lifecycle:training">${icon('arrow-right', 'sm')}</button></div>${s.type === 'Teaching' ? `<div class="row between mb"><span>${hrs} of 50 hours</span><b class="${hrs >= 50 ? 'up' : 'down'}">${Math.round(hrs / 50 * 100)}%</b></div>${bar(hrs / 50 * 100, hrs >= 50 ? 'var(--good)' : 'var(--warn)')}<div class="list mt">${trn.slice(0, 4).map(x => `<div class="li" style="padding:5px 0;font-size:12.5px"><div class="grow">${esc(x.title)}</div><small>${x.hours} h</small></div>`).join('')}</div>` : '<p class="subtle">CPD target applies to teachers.</p>'}</div>
          <div class="card"><div class="card-head"><h3>Appraisal 2026-27</h3><button class="btn sm" data-go="hr-lifecycle:appraisals">${icon('arrow-right', 'sm')}</button></div><dl class="kv"><dt>Self rating</dt><dd>${'★'.repeat(ap.self || 0)}</dd><dt>HOD rating</dt><dd>${ap.hod ? '★'.repeat(ap.hod) : 'Pending'}</dd><dt>Principal</dt><dd>${ap.principal ? '★'.repeat(ap.principal) : 'Pending'}</dd><dt>Increment</dt><dd>${ap.increment != null ? ap.increment + '%' : '—'}</dd></dl></div>
          <div class="card"><div class="card-head"><h3>Assets issued</h3></div>${assets.length ? `<div class="list">${assets.map(x => `<div class="li" style="padding:6px 0"><div class="grow"><b style="font-size:13px">${esc(x.name)}</b>${sub(x.tag + ' · since ' + fmtDate(x.since, 'short'))}</div></div>`).join('')}</div>` : '<p class="subtle">None.</p>'}</div>
        </div>`;
      $('#s3-p', el).onchange = e => Nav.go('staff-360', e.target.value);
    }
  });

  /* ============================ ERP settings & import ============================ */
  Nav.register('erp-settings', {
    title: 'ERP Settings',
    render(el, param) {
      el.innerHTML = pageHead('ERP Settings & Import', 'Masters and rules used across finance, HR and campus services. Changes apply immediately in this demo.');
      return ERP.tabbed(el, [{ id: 'salary', label: 'Salary structure', icon: 'briefcase' }, { id: 'leave', label: 'Leave policy', icon: 'calendar' }, { id: 'holidays', label: 'Holidays', icon: 'star' }, { id: 'approvals', label: 'Approval rules', icon: 'check' }, { id: 'templates', label: 'Print templates', icon: 'print' }, { id: 'import', label: 'Bulk import', icon: 'upload' }], param, (tab, body) => SETTINGS[tab](body));
    }
  });
  const SETTINGS = {
    salary(body) {
      const R = D().settings.salary;
      const F = [['hra', 'HRA (% of basic)'], ['da', 'DA (% of basic)'], ['conveyance', 'Conveyance (₹ / month)'], ['special', 'Special allowance (% of basic)'], ['pfRate', 'PF rate (%)'], ['pfCap', 'PF wage ceiling (₹)'], ['esiRate', 'ESI employee rate (%)'], ['esiLimit', 'ESI gross limit (₹)'], ['pt', 'Professional tax (₹)'], ['ptThreshold', 'PT applies from gross (₹)']];
      const ex = () => { const p = ERP.payslip(X.staff[0].id, '2026-12'); return `${esc(p.s.name)} · basic ${inr(p.s.basic)} → gross ${inr(p.gross)}, net ${inr(p.net)}`; };
      body.innerHTML = `<div class="card"><div class="form-grid">${F.map(([k, l]) => `<div class="field"><label>${l}</label><input class="input" type="number" step="0.01" data-k="${k}" value="${R[k]}"></div>`).join('')}</div><div class="callout info mt">${icon('info')}<span id="sl-x">${ex()}</span></div><div class="row mt"><span class="subtle">Applies to payroll runs that are not yet paid.</span><div class="grow"></div><button class="btn primary" id="sl-s">${icon('check', 'sm')} Save</button></div></div>`;
      $('#sl-s', body).onclick = () => { $$('[data-k]', body).forEach(i => { R[i.dataset.k] = +i.value; }); ERP.log('Updated salary structure', 'Settings'); ERP.save(); $('#sl-x', body).textContent = ex(); toast('Salary structure saved'); };
    },
    leave(body) {
      const P = D().settings.leavePolicy;
      body.innerHTML = `<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Leave type</th><th class="num">Days a year</th><th class="num">Carry forward up to</th><th>Encashable</th></tr></thead><tbody>${P.map((p, i) => `<tr><td><b>${esc(p.type)}</b></td><td class="num"><input class="input sm" type="number" data-i="${i}" data-k="days" value="${p.days}" style="width:80px;text-align:right"></td><td class="num"><input class="input sm" type="number" data-i="${i}" data-k="carry" value="${p.carry}" style="width:80px;text-align:right"></td><td><label class="toggle"><input type="checkbox" data-i="${i}" data-k="encash" ${p.encash ? 'checked' : ''}><span></span></label></td></tr>`).join('')}</tbody></table></div><div class="row mt"><div class="grow"></div><button class="btn primary" id="lp-s">${icon('check', 'sm')} Save policy</button></div></div>`;
      $('#lp-s', body).onclick = () => { $$('[data-k]', body).forEach(i => { P[+i.dataset.i][i.dataset.k] = i.type === 'checkbox' ? i.checked : +i.value; }); ERP.log('Updated leave policy', 'Settings'); ERP.save(); toast('Leave policy saved'); };
    },
    holidays(body) {
      const H = D().holidays;
      body.innerHTML = `<div class="grid g-2-1"><div class="card"><div class="list">${H.slice().sort((a, b) => a.date < b.date ? -1 : 1).map(h => `<div class="li"><span class="li-ic tint-amber">${icon('star', 'sm')}</span><div class="grow"><b>${esc(h.name)}</b>${sub(fmtDate(h.date) + ' · ' + new Date(h.date + 'T00:00').toLocaleDateString('en-IN', { weekday: 'long' }))}</div><button class="btn sm" data-rm="${h.date}|${esc(h.name)}">${icon('trash', 'sm')}</button></div>`).join('')}</div></div>
        <div class="card"><div class="card-head"><h3>Add a holiday</h3></div><div class="field"><label>Date</label><input class="input" type="date" id="hd-d" value="2027-03-14"></div><div class="field"><label>Name</label><input class="input" id="hd-n" placeholder="e.g. Holi"></div><button class="btn primary mt" id="hd-a">${icon('plus', 'sm')} Add</button><p class="subtle mt" style="font-size:12.5px">Holidays appear on the Events calendar and are skipped by substitutions and attendance.</p></div></div>`;
      $$('[data-rm]', body).forEach(b => b.onclick = () => { const [dt, n] = b.dataset.rm.split('|'); const i = H.findIndex(h => h.date === dt && h.name === n); H.splice(i, 1); ERP.save(); SETTINGS.holidays(body); });
      $('#hd-a', body).onclick = () => { const n = $('#hd-n', body).value.trim(); if (!n) { toast('Enter a name', 'bad'); return; } H.push({ date: $('#hd-d', body).value, name: n }); ERP.log(`Added holiday ${n}`, 'Settings'); ERP.save(); toast('Holiday added'); SETTINGS.holidays(body); };
    },
    approvals(body) {
      if (App.role === 'group') { body.innerHTML = `<div class="card">${UI.empty('check-circle', 'Set these under Approval Rules', 'Head office has its own page for who approves what.')}<div class="row" style="justify-content:center"><button class="btn primary" data-go="ga-workflow">Open Approval Rules</button></div></div>`; return; }
      const A = D().settings.approvals; const desks = [['admin', 'Campus Admin']].concat(Object.entries(X.DESKS).map(([k, v]) => [k, v.name]));
      body.innerHTML = `<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Request type</th><th>Approval chain (in order)</th><th>Limit</th></tr></thead><tbody>${A.map((a, i) => `<tr><td><b>${esc(a.type)}</b>${a.note ? sub(esc(a.note)) : ''}</td><td><div class="row wrap" style="gap:6px">${a.steps.map((s, n) => `<span class="badge info">${n + 1}. ${esc(DESK_NAME(s))}${a.locked ? '' : ` <button class="link" data-del="${i}|${n}" title="Remove step" style="margin-left:4px">×</button>`}</span>`).join('')}${a.locked ? `<span class="subtle">${icon('lock', 'sm')} Set by head office</span>` : `<select class="select sm" data-add="${i}" style="width:auto"><option value="">+ Add step</option>${opts(['Staff leave', 'Purchase order'].includes(a.type) ? desks.concat([['principal', 'Principal']]) : desks)}</select>`}</div></td><td>${a.limit != null ? `<input class="input sm" type="number" data-lim="${i}" value="${a.limit}" ${a.locked ? 'disabled' : ''} style="width:110px">${a.unit ? ' ' + a.unit : ''}` : '—'}</td></tr>`).join('')}</tbody></table></div><p class="subtle mt" style="font-size:12.5px">Requests already in progress keep their current position; new steps apply from the next approval.</p></div>`;
      $$('[data-del]', body).forEach(b => b.onclick = () => { const [i, n] = b.dataset.del.split('|').map(Number); if (A[i].steps.length === 1) { toast('A chain needs at least one step', 'bad'); return; } A[i].steps.splice(n, 1); ERP.save(); SETTINGS.approvals(body); });
      $$('[data-add]', body).forEach(s => s.onchange = () => { if (!s.value) return; A[+s.dataset.add].steps.push(s.value); ERP.log(`Approval chain for ${A[+s.dataset.add].type} changed`, 'Settings'); ERP.save(); SETTINGS.approvals(body); });
      $$('[data-lim]', body).forEach(i => i.onchange = () => { A[+i.dataset.lim].limit = +i.value; ERP.save(); toast('Limit saved'); });
    },
    templates(body) {
      const T = D().settings.templates;
      const preview = () => `<div style="border:1px solid var(--border);border-radius:10px;padding:16px;background:#fff"><div style="border-bottom:2px solid ${T.idCardColor};padding-bottom:8px;margin-bottom:10px"><b>${esc(T.receiptHeader)}</b><div class="subtle" style="font-size:12px">Fee receipt ${esc(D().settings.numbering.receipt)}04101 · ${fmtDate(X.TODAY)}</div></div><dl class="kv"><dt>Student</dt><dd>Aarav Sharma (STU0801) · VIII-A</dd><dt>Amount</dt><dd>₹17,000</dd><dt>Mode</dt><dd>UPI</dd></dl><p class="subtle" style="font-size:12px;margin-top:10px">${esc(T.receiptFooter)}</p></div>
        <div class="row mt" style="gap:14px"><div style="width:200px;border-radius:12px;overflow:hidden;border:1px solid var(--border)"><div style="background:${T.idCardColor};color:#fff;padding:8px 10px;font-weight:700;font-size:13px">${esc(DB.school.name)}</div><div style="padding:10px" class="row">${avatar('Aarav Sharma')}<div><b style="font-size:13px">Aarav Sharma</b><div class="subtle" style="font-size:11.5px">VIII-A · STU0801</div></div></div></div><span class="subtle">ID card preview</span></div>`;
      body.innerHTML = `<div class="grid g2"><div class="card"><div class="field"><label>Receipt header</label><input class="input" data-t="receiptHeader" value="${esc(T.receiptHeader)}"></div><div class="field"><label>Receipt footer</label><textarea class="input textarea" data-t="receiptFooter">${esc(T.receiptFooter)}</textarea></div><div class="field"><label>Transfer certificate note</label><input class="input" data-t="tcNote" value="${esc(T.tcNote)}"></div><div class="field"><label>ID card colour</label><input class="input" type="color" data-t="idCardColor" value="${T.idCardColor}" style="height:40px;width:80px"></div><div class="field"><label>Receipt number prefix</label><input class="input" id="tp-n" value="${esc(D().settings.numbering.receipt)}"></div><button class="btn primary" id="tp-s">${icon('check', 'sm')} Save templates</button></div><div class="card"><div class="card-head"><h3>Preview</h3></div><div id="tp-p">${preview()}</div></div></div>`;
      $$('[data-t]', body).forEach(i => i.oninput = () => { T[i.dataset.t] = i.value; $('#tp-p', body).innerHTML = preview(); });
      $('#tp-s', body).onclick = () => { D().settings.numbering.receipt = $('#tp-n', body).value; ERP.log('Updated print templates', 'Settings'); ERP.save(); toast('Templates saved'); };
    },
    import(body) {
      const KINDS = { items: { label: 'Stock items', cols: ['name', 'category', 'unit', 'cost', 'reorder', 'stock'], sample: 'name,category,unit,cost,reorder,stock\nGraph paper (pad),Stationery,pad,60,30,45\nBeaker 250 ml,Lab consumables,pc,140,20,12' },
        books: { label: 'Library books', cols: ['title', 'author', 'category', 'copies'], sample: 'title,author,category,copies\nThe Guide,R. K. Narayan,Fiction,3\nTrain to Pakistan,Khushwant Singh,Fiction,2' },
        holidays: { label: 'Holidays', cols: ['date', 'name'], sample: 'date,name\n2027-03-04,Holi\n2027-03-31,Ugadi' },
        alumni: { label: 'Alumni', cols: ['name', 'batch', 'university', 'city'], sample: 'name,batch,university,city\nNikhil Rao,2015,IIT Bombay,Mumbai\nSara Thomas,2019,Christ University,Bengaluru' } };
      let kind = 'items', rows = [];
      const draw = () => {
        const K = KINDS[kind];
        body.innerHTML = `<div class="grid g-1-2"><div class="card"><div class="field"><label>What are you importing?</label><select class="select" id="im-k">${opts(Object.entries(KINDS).map(([k, v]) => [k, v.label]), kind)}</select></div><div class="field"><label>Upload CSV</label><input class="input" type="file" accept=".csv,text/csv" id="im-f"></div><div class="or-sep"><span>or paste</span></div><textarea class="input textarea" id="im-t" style="min-height:140px;font-family:monospace;font-size:12.5px">${esc(K.sample)}</textarea><div class="row mt"><button class="btn" id="im-tpl">${icon('download', 'sm')} Template</button><div class="grow"></div><button class="btn primary" id="im-v">${icon('eye', 'sm')} Validate</button></div></div>
          <div class="card"><div class="card-head"><h3>Preview</h3><span class="subtle">${rows.length ? rows.filter(r => !r.err).length + ' valid · ' + rows.filter(r => r.err).length + ' with errors' : 'Validate to see rows'}</span></div>${rows.length ? `<div class="table-wrap"><table class="tbl"><thead><tr>${K.cols.map(c => `<th>${c}</th>`).join('')}<th>Check</th></tr></thead><tbody>${rows.map(r => `<tr>${K.cols.map((c, i) => `<td>${esc(r.v[i] || '')}</td>`).join('')}<td>${r.err ? `<span class="badge bad">${esc(r.err)}</span>` : '<span class="badge good">OK</span>'}</td></tr>`).join('')}</tbody></table></div><div class="row mt"><div class="grow"></div><button class="btn primary" id="im-go" ${rows.some(r => !r.err) ? '' : 'disabled'}>${icon('upload', 'sm')} Import ${rows.filter(r => !r.err).length} rows</button></div>` : UI.empty('upload', 'Nothing to preview', 'Upload or paste a CSV, then validate.')}</div></div>`;
        $('#im-k', body).onchange = e => { kind = e.target.value; rows = []; draw(); };
        $('#im-tpl', body).onclick = () => UI.download(kind + '-template.csv', K.cols.join(',') + '\n');
        $('#im-f', body).onchange = e => { const f = e.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { $('#im-t', body).value = rd.result; validate(); }; rd.readAsText(f); };
        const validate = () => { const lines = $('#im-t', body).value.trim().split(/\r?\n/).filter(Boolean); const head = lines.shift().split(',').map(x => x.trim().toLowerCase());
          if (K.cols.some((c, i) => head[i] !== c)) { toast('Columns must be: ' + K.cols.join(', '), 'bad'); return; }
          rows = lines.map(l => { const v = l.split(',').map(x => x.trim()); let err = v.length < K.cols.length || v.some(x => !x) ? 'Missing value' : null;
            if (!err && kind === 'items' && [3, 4, 5].some(i => isNaN(+v[i]))) err = 'Numbers expected'; if (!err && kind === 'books' && isNaN(+v[3])) err = 'Copies must be a number'; if (!err && kind === 'holidays' && !/^\d{4}-\d{2}-\d{2}$/.test(v[0])) err = 'Date as YYYY-MM-DD'; if (!err && kind === 'alumni' && isNaN(+v[1])) err = 'Batch must be a year';
            return { v, err }; }); draw(); };
        $('#im-v', body).onclick = validate;
        const go = $('#im-go', body); if (go) go.onclick = () => { const ok = rows.filter(r => !r.err); const d = D();
          ok.forEach(({ v }, n) => {
            if (kind === 'items') d.items.push({ id: 'IT' + (900 + d.items.length), name: v[0], cat: v[1], unit: v[2], cost: +v[3], reorder: +v[4], stock: +v[5], store: 'Main store' });
            if (kind === 'books') { let acc = 9000 + d.booksAdded.length * 10; const b = { id: 'BKX' + (d.booksAdded.length + 1), title: v[0], author: v[1], cat: v[2], copies: +v[3], isbn: '—', shelf: v[2].slice(0, 3).toUpperCase() + '-NEW', acc: Array.from({ length: +v[3] }, () => 'ACC' + (acc++)) }; d.booksAdded.push(b); X.books.push(b); X.bookById[b.id] = b; }
            if (kind === 'holidays') d.holidays.push({ date: v[0], name: v[1] });
            if (kind === 'alumni') d.alumni.unshift({ id: 'ALU' + (5000 + d.alumni.length + n), name: v[0], batch: +v[1], uni: v[2], career: '—', city: v[3], mentor: false, email: '' });
          });
          ERP.log(`Imported ${ok.length} ${KINDS[kind].label.toLowerCase()}`, 'Bulk import'); ERP.save(); toast(`${ok.length} ${KINDS[kind].label.toLowerCase()} imported`); rows = []; draw(); };
      };
      draw();
    }
  };

  /* ============================ Group-level finance & HR ============================ */
  Nav.register('group-erp', {
    title: 'Group Finance & HR',
    render(el) {
      const camps = SIS.viewCampuses ? SIS.viewCampuses('students', 'V') : SIS.allCampuses();
      const list = (camps.length ? camps : SIS.allCampuses()).filter(c => c.status === 'Active');
      const rows = list.map(ERP.campusModel);
      const T = k => rows.reduce((a, r) => a + r[k], 0);
      el.innerHTML = pageHead('Group Finance & HR', `${list.length} campuses · FY 2026-27 to ${fmtDate(X.TODAY)} · Knowledge Park figures are live; other campuses are modelled for the demo`) + `
        <div class="kpi-row mb">${stat({ icon: 'trending', tint: 'teal', label: 'Group income', value: ERP.crore(T('income')) })}${stat({ icon: 'pie', tint: 'amber', label: 'Group expenditure', value: ERP.crore(T('expense')) })}${stat({ icon: 'landmark', tint: 'indigo', label: 'Surplus', value: ERP.crore(T('income') - T('expense')), sub: Math.round((T('income') - T('expense')) / T('income') * 100) + '% margin' })}${stat({ icon: 'users', tint: 'pink', label: 'Staff', value: T('staff'), sub: 'Monthly payroll ' + ERP.crore(T('payroll')) })}</div>
        <div class="grid g2 mb"><div class="card"><div class="card-head"><h3>Income and surplus by campus</h3><span class="subtle">₹ lakh</span></div><div class="chart-box"><canvas id="ge-c"></canvas></div></div><div class="card"><div class="card-head"><h3>Fee collection rate</h3></div><div class="chart-box"><canvas id="ge-f"></canvas></div></div></div>
        <div class="card mb"><div class="table-wrap"><table class="tbl"><thead><tr><th>Campus</th><th class="num">Students</th><th class="num">Staff</th><th class="num">Student : staff</th><th class="num">Income</th><th class="num">Expenditure</th><th class="num">Surplus</th><th class="num">Fee collection</th><th class="num">Staff attrition</th></tr></thead><tbody>${rows.map(r => `<tr><td><b>${esc(r.c.name)}</b>${sub(esc(r.school.name))}</td><td class="num">${r.students}</td><td class="num">${r.staff}</td><td class="num">${Math.round(r.students / r.staff)} : 1</td><td class="num">${ERP.crore(r.income)}</td><td class="num">${ERP.crore(r.expense)}</td><td class="num"><b class="${r.income > r.expense ? 'up' : 'down'}">${ERP.crore(r.income - r.expense)}</b></td><td class="num">${r.collection}%</td><td class="num">${r.attrition.toFixed(1)}%</td></tr>`).join('')}<tr style="background:var(--surface-2)"><td><b>Group</b></td><td class="num"><b>${T('students')}</b></td><td class="num"><b>${T('staff')}</b></td><td></td><td class="num"><b>${ERP.crore(T('income'))}</b></td><td class="num"><b>${ERP.crore(T('expense'))}</b></td><td class="num"><b>${ERP.crore(T('income') - T('expense'))}</b></td><td></td><td></td></tr></tbody></table></div></div>
        <div class="card"><div class="card-head"><h3>Staff transfers between campuses</h3><button class="btn sm primary" id="ge-t">${icon('plus', 'sm')} New transfer</button></div><div class="list">${D().staffTransfers.map(t => `<div class="li"><span>${avatar(staff(t.staffId).short)}</span><div class="grow"><b>${esc(staff(t.staffId).name)}</b> · ${esc(staff(t.staffId).designation)}${sub(`${esc(SIS.campus(t.from).name)} → ${esc(SIS.campus(t.to).name)} from ${fmtDate(t.date)} · ${esc(t.reason)}`)}</div>${t.status === 'Pending' ? `<button class="btn sm" data-tn="${t.id}|Rejected">Reject</button><button class="btn sm primary" data-tn="${t.id}|Approved">Approve</button>` : status(t.status)}</div>`).join('')}</div></div>`;
      chart($('#ge-c', el), { type: 'bar', data: { labels: rows.map(r => r.c.name), datasets: [{ label: 'Income', data: rows.map(r => Math.round(r.income / 1e5)), backgroundColor: PALETTE[1], maxBarThickness: 26 }, { label: 'Surplus', data: rows.map(r => Math.round((r.income - r.expense) / 1e5)), backgroundColor: PALETTE[0], maxBarThickness: 26 }] }, options: { scales: scalesY(null, 'L'), plugins: { legend: { position: 'bottom' } } } });
      chart($('#ge-f', el), { type: 'bar', data: { labels: rows.map(r => r.c.name), datasets: [{ label: 'Collected', data: rows.map(r => r.collection), backgroundColor: rows.map(r => r.collection < 85 ? '#D97706' : PALETTE[1]), maxBarThickness: 26 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { min: 60, max: 100, ticks: { callback: v => v + '%' } }, y: { grid: { display: false } } } } });
      $$('[data-tn]', el).forEach(b => b.onclick = () => { const [id, st] = b.dataset.tn.split('|'); D().staffTransfers.find(t => t.id === id).status = st; ERP.save(); toast('Transfer ' + st.toLowerCase()); Nav.route(); });
      $('#ge-t', el).onclick = () => modal({ title: 'Transfer a staff member', icon: 'swap', body: `<div class="form-grid"><div class="field full"><label>Staff (Knowledge Park)</label><select class="select" name="sid">${opts(X.staff.map(s => [s.id, s.name + ' · ' + s.designation]))}</select></div><div class="field"><label>To campus</label><select class="select" name="to">${opts(SIS.allCampuses().filter(c => c.id !== 'C11').map(c => [c.id, c.name]))}</select></div><div class="field"><label>From</label><input class="input" type="date" name="date" value="2027-04-01"></div><div class="field full"><label>Reason</label><input class="input" name="reason"></div></div>`,
        onOk: m => { const v = formData(m); D().staffTransfers.unshift({ id: ERP.nextId('ST'), staffId: v.sid, from: 'C11', to: v.to, date: v.date, reason: v.reason || 'Staffing need', status: 'Pending' }); ERP.save(); toast('Transfer request created'); Nav.route(); } });
    }
  });

  /* ============================ Search ============================ */
  function searchItems(role) {
    const items = [];
    X.staff.forEach(s => items.push({ type: 'Staff', label: s.name, sub: s.designation + ' · ' + s.id, go: ['staff-360', s.id], ic: 'user' }));
    if (role === 'ops') DB.students.forEach(s => items.push({ type: 'Students', label: s.name, sub: s.classId + ' · ' + s.id, go: ['student-360', s.id], ic: 'user' }));
    D().vehicles.forEach(v => items.push({ type: 'Vehicles', label: v.reg, sub: X.routeById[v.route].name, go: ['transport', 'fleet'], ic: 'bus' }));
    D().purchaseOrders.forEach(p => items.push({ type: 'Purchase orders', label: p.id, sub: (X.vendors.find(v => v.id === p.vendor) || {}).name + ' · ' + p.status, go: ['inventory', 'orders'], ic: 'package' }));
    X.books.forEach(b => items.push({ type: 'Library', label: b.title, sub: b.author, go: ['library-desk', 'catalogue'], ic: 'book' }));
    D().leads.forEach(l => items.push({ type: 'Enquiries', label: l.child, sub: l.id + ' · ' + l.stage, go: ['enquiries', l.id], ic: 'user' }));
    return items;
  }

  window.ERPConnect = { deskOf, myDesk, opsMe, opsDash, approvalItems, mine, decide, feeStatement, searchItems, DESK_NAME };
})();
