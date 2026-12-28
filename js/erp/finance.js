/* =========================================================================
   Finance: Fee Structure & Concessions, Accounts & Ledger
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, avatar, fmtDate, inr, stat, status, pageHead, modal, toast, opts, formData, chart, scalesY, PALETTE, confirmBox, bar } = UI;
  const X = ERPDB;
  const D = () => ERP.db();
  const BANDS = ['Pre-Primary', 'Primary', 'Middle', 'Secondary', 'Senior Secondary'];
  const band = s => DB.gradeById[s.grade].band;
  const stu = id => DB.studentById[id] || { name: id, classId: '—', id };
  const ctype = id => X.concessionTypes.find(c => c.id === id) || { name: id };

  /* ============================ Fee Structure & Concessions ============================ */
  Nav.register('fee-setup', {
    title: 'Fee Structure & Concessions',
    render(el, param) {
      el.innerHTML = pageHead('Fee Structure & Concessions', `${DB.school.currentYear} · fee heads by stage, instalments, late fees, concessions and online payments`, `<button class="btn" data-go="fees">${icon('wallet', 'sm')} Fee records</button>`);
      return ERP.tabbed(el, [
        { id: 'structure', label: 'Fee structure', icon: 'table' },
        { id: 'concessions', label: 'Concessions', icon: 'heart', count: D().concessions.filter(c => c.status === 'Pending').length || null },
        { id: 'gateway', label: 'Online payments', icon: 'globe' },
        { id: 'rules', label: 'Instalments & late fee', icon: 'calendar' }
      ], param, (tab, body) => ({ structure, concessions, gateway, rules })[tab](body));
    }
  });

  function structure(body) {
    const heads = D().feeHeads;
    const total = b => heads.filter(h => !/One-time/.test(h.basis)).reduce((a, h) => a + (h.bands[b] || 0), 0);
    body.innerHTML = `<div class="card"><div class="card-head"><h3>Fee heads by stage</h3><button class="btn sm" id="fs-add">${icon('plus', 'sm')} Add fee head</button><button class="btn sm" id="fs-print">${icon('print', 'sm')} Print fee circular</button></div>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>Fee head</th><th>Basis</th>${BANDS.map(b => `<th class="num">${b}</th>`).join('')}<th></th></tr></thead><tbody>
      ${heads.map(h => `<tr><td><b>${esc(h.name)}</b>${h.refundable ? ' <span class="badge teal">Refundable</span>' : ''}</td><td class="subtle">${esc(h.basis)}</td>${BANDS.map(b => `<td class="num">${h.bands[b] ? inr(h.bands[b]) : '—'}</td>`).join('')}<td><button class="btn sm" data-ed="${h.id}">${icon('edit', 'sm')}</button></td></tr>`).join('')}
      <tr style="background:var(--surface-2)"><td><b>Annual total (recurring)</b></td><td></td>${BANDS.map(b => `<td class="num"><b>${inr(total(b))}</b></td>`).join('')}<td></td></tr>
      </tbody></table></div>
      <p class="subtle mt" style="font-size:12.5px">Transport (${inr(Math.min(...X.routes.map(r => r.fee)))} – ${inr(Math.max(...X.routes.map(r => r.fee)))} a year by route) and hostel fees are billed separately from <a class="link" data-go="transport:routes">Transport</a> and <a class="link" data-go="hostel">Hostel</a>.</p></div>
      <div class="grid g3 mt">${BANDS.slice(0, 3).concat(BANDS.slice(3)).map((b, i) => { const n = DB.students.filter(s => band(s) === b).length; return `<div class="card"><div class="subtle">${b}</div><div class="row between mt" style="margin-top:6px"><b style="font-size:20px">${inr(total(b))}</b><span class="subtle">${n} students</span></div><div class="subtle" style="font-size:12.5px">Billed this year: ${ERP.crore(total(b) * n)}</div></div>`; }).join('')}</div>`;
    const edit = h => modal({ title: h ? 'Edit fee head' : 'Add fee head', icon: 'receipt', size: 'wide', body: `<div class="form-grid"><div class="field"><label>Name</label><input class="input" name="name" value="${esc(h ? h.name : '')}"></div><div class="field"><label>Basis</label><select class="select" name="basis">${opts(['Annual · 4 instalments', 'Annual · with Q1', 'One-time · new students', 'One-time · refundable'], h && h.basis)}</select></div>
      ${BANDS.map(b => `<div class="field"><label>${b} (₹)</label><input class="input" type="number" min="0" name="b_${b}" value="${h ? h.bands[b] || 0 : 0}"></div>`).join('')}</div>`,
      onOk: m => { const d = formData(m); if (!d.name) { toast('Enter a name for the fee head', 'bad'); return false; }
        const t = h || { id: ERP.nextId('FH'), bands: {} }; t.name = d.name; t.basis = d.basis; t.refundable = /refundable/.test(d.basis); BANDS.forEach(b => { t.bands[b] = +d['b_' + b] || 0; });
        if (!h) heads.push(t); ERP.log(`${h ? 'Updated' : 'Added'} fee head “${t.name}”`, 'Fee structure'); ERP.save(); toast('Fee structure saved'); structure(body); } });
    $$('[data-ed]', body).forEach(b => b.onclick = () => edit(heads.find(h => h.id === b.dataset.ed)));
    $('#fs-add', body).onclick = () => edit(null);
    $('#fs-print', body).onclick = () => UI.printDoc('Fee circular ' + DB.school.currentYear, `<h1>${esc(DB.school.name)}</h1><div class="meta"><span>Fee circular · ${DB.school.currentYear}</span><span>${esc(DB.school.address)}</span></div>
      <table><tr><th>Fee head</th><th>Basis</th>${BANDS.map(b => `<th>${b}</th>`).join('')}</tr>${heads.map(h => `<tr><td>${esc(h.name)}</td><td>${esc(h.basis)}</td>${BANDS.map(b => `<td>${h.bands[b] ? inr(h.bands[b]) : '—'}</td>`).join('')}</tr>`).join('')}</table>
      <h2>Instalments</h2><table><tr><th>Instalment</th><th>Due date</th><th>Share of annual fee</th></tr>${X.instalments.map(i => `<tr><td>${i.q}</td><td>${fmtDate(i.due)}</td><td>${i.share}%</td></tr>`).join('')}</table>
      <div class="callout">A late fee of ${inr(D().lateFee.perDay)} a day applies ${D().lateFee.graceDays} days after the due date, up to ${inr(D().lateFee.cap)} per instalment.</div>`);
  }

  function concessions(body) {
    const list = () => D().concessions;
    const held = c => !!window.GroupAdmin && GroupAdmin.concessionHeld(c), closed = c => { if (c.status === 'Pending' && !held(c)) return false; toast('Head office decides this one', 'info'); concessions(body); return true; };
    const annualTuition = s => (D().feeHeads[0].bands[band(s)] || 0);
    const value = c => Math.round(annualTuition(stu(c.studentId)) * c.pct / 100);
    const approved = list().filter(c => c.status === 'Approved');
    body.innerHTML = `<div class="kpi-row mb">${stat({ icon: 'heart', tint: 'pink', label: 'Students with concessions', value: approved.length })}${stat({ icon: 'wallet', tint: 'indigo', label: 'Concession value this year', value: ERP.crore(approved.reduce((a, c) => a + value(c), 0)) })}${stat({ icon: 'clock', tint: 'amber', label: 'Awaiting approval', value: list().filter(c => c.status === 'Pending').length })}${stat({ icon: 'award', tint: 'teal', label: 'RTE quota seats', value: approved.filter(c => c.type === 'CN4').length })}</div>
      <div class="grid g-1-2"><div class="card"><div class="card-head"><h3>Concession types</h3></div><div class="list">${X.concessionTypes.map(t => `<div class="li"><span class="li-ic tint-pink">${icon('heart', 'sm')}</span><div class="grow"><b>${esc(t.name)}</b><div class="subtle" style="font-size:12.5px">${esc(t.rule)}</div></div><span class="badge">${t.pct ? t.pct + '%' : 'Varies'}</span></div>`).join('')}</div></div>
      <div><div id="cn-t"></div></div></div>`;
    UI.dataTable($('#cn-t', body), { rows: list, pageSize: 8, placeholder: 'Search student…', text: c => stu(c.studentId).name + ' ' + c.studentId,
      actions: `<button class="btn primary sm" id="cn-new">${icon('plus', 'sm')} New concession</button>`,
      filters: [{ label: 'All statuses', options: ['Approved', 'Pending', 'Rejected'], fn: (c, v) => c.status === v }, { label: 'All types', options: X.concessionTypes.map(t => [t.id, t.name]), fn: (c, v) => c.type === v }],
      cols: [
        { label: 'Student', sort: c => stu(c.studentId).name, render: c => { const s = stu(c.studentId); return `<div class="person">${avatar(s.name, 'sm')}<div><b>${esc(s.name)}</b><small>${s.id} · ${s.classId}</small></div></div>`; } },
        { label: 'Type', render: c => esc(ctype(c.type).name) + (c.note ? `<div class="subtle" style="font-size:12px;max-width:260px">${esc(c.note)}</div>` : '') },
        { label: 'Rate', key: 'pct', cls: 'num', render: c => c.pct + '%' },
        { label: 'Annual value', cls: 'num', sort: c => value(c), render: c => inr(value(c)) },
        { label: 'Status', key: 'status', render: c => status(c.status) },
        { label: '', sort: false, render: c => held(c) ? '<small class="subtle">Waiting for head office</small>' : c.status === 'Pending' ? `<div class="row" style="gap:6px;justify-content:flex-end"><button class="btn sm primary" data-ok="${c.id}">Approve</button><button class="btn sm" data-no="${c.id}">Reject</button></div>` : `<small class="subtle">${c.by ? esc(c.by) + ' · ' : ''}${fmtDate(c.date)}</small>` }
      ],
      afterDraw: root => {
        $$('[data-ok]', root).forEach(b => b.onclick = () => { const c = list().find(x => x.id === b.dataset.ok); if (closed(c)) return; c.status = 'Approved'; c.by = App.role === 'group' ? 'Group Admin' : 'Campus Admin'; c.date = X.TODAY; ERP.log(`Approved ${ctype(c.type).name} (${c.pct}%) for ${stu(c.studentId).name}`, 'Concessions'); Flow.decided('Fee concession', c.studentId, true, c.pct + '%', 'fee-bill'); ERP.save(); toast(`Concession approved · ${inr(value(c))} a year`); concessions(body); });
        $$('[data-no]', root).forEach(b => b.onclick = () => { const c = list().find(x => x.id === b.dataset.no); if (closed(c)) return; c.status = 'Rejected'; c.by = App.role === 'group' ? 'Group Admin' : 'Campus Admin'; c.date = X.TODAY; ERP.log(`Rejected concession request for ${stu(c.studentId).name}`, 'Concessions'); Flow.decided('Fee concession', c.studentId, false, c.pct + '%', 'fee-bill'); ERP.save(); toast('Concession request rejected', 'info'); concessions(body); });
      } });
    $('#cn-new', body).onclick = () => modal({ title: 'New concession', icon: 'heart', body: `<div class="form-grid"><div class="field full"><label>Student ID</label><input class="input" name="sid" placeholder="e.g. STU0801" list="cn-stu"><datalist id="cn-stu">${DB.students.slice(0, 400).map(s => `<option value="${s.id}">${esc(s.name)} · ${s.classId}</option>`).join('')}</datalist></div>
      <div class="field"><label>Type</label><select class="select" name="type">${opts(X.concessionTypes.map(t => [t.id, t.name]))}</select></div><div class="field"><label>Rate (%)</label><input class="input" type="number" name="pct" value="10" min="1" max="100"></div><div class="field full"><label>Reason</label><input class="input" name="note"></div></div>`,
      onOk: m => { const d = formData(m); if (!DB.studentById[d.sid]) { toast('Enter a valid student ID', 'bad'); return false; } list().unshift({ id: ERP.nextId('C'), studentId: d.sid, type: d.type, pct: +d.pct, status: 'Pending', date: X.TODAY, note: d.note }); ERP.log(`Concession requested for ${stu(d.sid).name}`, 'Concessions'); ERP.save(); toast('Concession request created; awaiting approval'); concessions(body); } });
  }

  function gateway(body) {
    const tx = () => D().gatewayTxns;
    const sum = st => tx().filter(t => t.status === st).reduce((a, t) => a + t.amount, 0);
    body.innerHTML = ERP.demoNote('online payments are simulated. No payment provider is connected and no card or bank details are collected.') + `
      <div class="kpi-row mb">${stat({ icon: 'check-circle', tint: 'teal', label: 'Settled to bank', value: ERP.money(sum('Settled')) })}${stat({ icon: 'clock', tint: 'amber', label: 'Pending settlement', value: ERP.money(sum('Pending settlement')) })}${stat({ icon: 'x-circle', tint: 'pink', label: 'Failed attempts', value: tx().filter(t => t.status === 'Failed').length })}${stat({ icon: 'receipt', tint: 'indigo', label: 'Gateway charges', value: inr(tx().reduce((a, t) => a + t.fee, 0)) })}</div>
      <div class="grid g-2-1"><div id="gw-t"></div><div class="card"><div class="card-head"><h3>Payment methods</h3></div><div class="chart-box sm"><canvas id="gw-c"></canvas></div><div class="divider"></div>
      <dl class="kv"><dt>Gateway</dt><dd>Demo gateway (sandbox)</dd><dt>Settlement</dt><dd>T+2 to HDFC current account</dd><dt>Payment link</dt><dd>Sent with fee reminders</dd><dt>Auto-reconcile</dt><dd>${status('Active')}</dd></dl></div></div>`;
    UI.dataTable($('#gw-t', body), { rows: tx, pageSize: 10, placeholder: 'Search transaction or student…', text: t => t.id + ' ' + stu(t.studentId).name,
      actions: `<button class="btn sm" id="gw-rec">${icon('refresh', 'sm')} Reconcile</button>`,
      filters: [{ label: 'All statuses', options: ['Settled', 'Pending settlement', 'Failed'], fn: (t, v) => t.status === v }, { label: 'All methods', options: ['UPI', 'Card', 'Net banking'], fn: (t, v) => t.method === v }],
      cols: [
        { label: 'Transaction', key: 'id', render: t => `<span class="mono">${t.id}</span><div class="subtle" style="font-size:12px">${fmtDate(t.date, 'time')}</div>` },
        { label: 'Student', sort: t => stu(t.studentId).name, render: t => `<b>${esc(stu(t.studentId).name)}</b><div class="subtle" style="font-size:12px">${t.studentId}</div>` },
        { label: 'Method', key: 'method' }, { label: 'Amount', key: 'amount', cls: 'num', render: t => inr(t.amount) }, { label: 'Charges', key: 'fee', cls: 'num', render: t => t.fee ? inr(t.fee) : '—' },
        { label: 'Status', key: 'status', render: t => status(t.status) }
      ] });
    $('#gw-rec', body).onclick = () => { const p = tx().filter(t => t.status === 'Pending settlement'); if (!p.length) { toast('Everything is already reconciled', 'info'); return; } const amt = p.reduce((a, t) => a + t.amount, 0); p.forEach(t => { t.status = 'Settled'; }); ERP.addVoucher('Contra', '1002', '1003', amt, `Gateway settlement · ${p.length} payments`); ERP.log(`Reconciled ${p.length} gateway payments (${inr(amt)})`, 'Online payments'); ERP.save(); toast(`${p.length} payments matched to bank credit of ${inr(amt)}`); gateway(body); };
    const m = ['UPI', 'Card', 'Net banking'];
    chart($('#gw-c', body), { type: 'doughnut', data: { labels: m, datasets: [{ data: m.map(x => tx().filter(t => t.method === x).length), backgroundColor: [PALETTE[0], PALETTE[3], PALETTE[1]] }] }, options: { cutout: '64%', plugins: { legend: { position: 'bottom' } } } });
  }

  function rules(body) {
    const lf = D().lateFee;
    body.innerHTML = `<div class="grid g2"><div class="card"><div class="card-head"><h3>Instalment plan</h3><span class="subtle">${DB.school.currentYear}</span></div>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>Instalment</th><th>Period</th><th>Due date</th><th class="num">Share</th><th>Status</th></tr></thead><tbody>${X.instalments.map((i, k) => `<tr><td><b>${i.q}</b></td><td>${['Apr – Jun', 'Jul – Sep', 'Oct – Dec', 'Jan – Mar'][k]}</td><td>${fmtDate(i.due)}</td><td class="num">${i.share}%</td><td>${status(i.due < X.TODAY ? 'Closed' : 'Upcoming')}</td></tr>`).join('')}</tbody></table></div>
      <div class="callout info mt">${icon('bell')}<span>Reminders go to parents 7 days and 1 day before each due date, and every 5 days while a balance is overdue.</span></div></div>
      <div class="card"><div class="card-head"><h3>Late fee rule</h3></div><div class="form-grid"><div class="field"><label>Grace period (days)</label><input class="input" type="number" id="lf-g" value="${lf.graceDays}"></div><div class="field"><label>Late fee per day (₹)</label><input class="input" type="number" id="lf-d" value="${lf.perDay}"></div><div class="field"><label>Maximum per instalment (₹)</label><input class="input" type="number" id="lf-c" value="${lf.cap}"></div><div class="field"><label>Example: paid 20 days late</label><div id="lf-x" style="padding-top:8px;font-weight:600"></div></div></div>
      <div class="row mt"><div class="grow"></div><button class="btn primary" id="lf-s">${icon('check', 'sm')} Save rule</button></div></div></div>`;
    const ex = () => { const g = +$('#lf-g', body).value, d = +$('#lf-d', body).value, c = +$('#lf-c', body).value; $('#lf-x', body).textContent = inr(Math.min(c, Math.max(0, 20 - g) * d)); };
    $$('input', body).forEach(i => i.oninput = ex); ex();
    $('#lf-s', body).onclick = () => { lf.graceDays = +$('#lf-g', body).value; lf.perDay = +$('#lf-d', body).value; lf.cap = +$('#lf-c', body).value; ERP.log('Updated the late fee rule', 'Fee structure'); ERP.save(); toast('Late fee rule saved'); };
  }

  /* ============================ Accounts & Ledger ============================ */
  Nav.register('accounts', {
    title: 'Accounts & Ledger',
    render(el, param) {
      el.innerHTML = pageHead('Accounts & Ledger', 'FY 2026-27 · double-entry books with vouchers, ledgers, budget and statements', `<button class="btn primary" id="ac-new">${icon('plus', 'sm')} New voucher</button>`);
      let refresh = null;
      $('#ac-new', el).onclick = () => voucherModal(() => refresh && refresh());
      return ERP.tabbed(el, [
        { id: 'overview', label: 'Overview', icon: 'chart' }, { id: 'daybook', label: 'Day book', icon: 'list' }, { id: 'ledger', label: 'Ledger', icon: 'book' }, { id: 'budget', label: 'Budget vs actual', icon: 'target' }, { id: 'statements', label: 'Statements', icon: 'file' }
      ], param, (tab, body) => { refresh = () => ({ overview, daybook, ledger, budget, statements })[tab](body); refresh(); });
    }
  });

  const accName = c => (ERP.accById[c] || { name: c }).name;
  function voucherModal(done) {
    const byType = t => X.ACCOUNTS.filter(a => a.type === t).map(a => [a.code, a.code + ' · ' + a.name]);
    const money = ['1001', '1002'].map(c => [c, accName(c)]);
    modal({ title: 'New voucher', icon: 'receipt', size: 'wide', okText: 'Post voucher', body: `<div class="form-grid"><div class="field"><label>Voucher type</label><select class="select" name="type" id="vt">${opts(['Payment', 'Receipt', 'Journal', 'Contra'])}</select></div><div class="field"><label>Date</label><input class="input" type="date" name="date" value="${X.TODAY}"></div>
      <div class="field"><label>Debit account</label><select class="select" name="dr" id="vdr"></select></div><div class="field"><label>Credit account</label><select class="select" name="cr" id="vcr"></select></div>
      <div class="field"><label>Amount (₹)</label><input class="input" type="number" name="amount" min="1"></div><div class="field"><label>Reference</label><input class="input" name="ref" placeholder="Bill / cheque no."></div><div class="field full"><label>Narration</label><input class="input" name="narration"></div></div>`,
      onOpen: m => { const set = () => { const t = $('#vt', m).value; const all = X.ACCOUNTS.map(a => [a.code, a.code + ' · ' + a.name]);
        const [dr, cr] = t === 'Payment' ? [byType('Expense').concat(byType('Liability')), money] : t === 'Receipt' ? [money.concat([['1003', accName('1003')]]), byType('Income').concat(byType('Liability'))] : t === 'Contra' ? [money.concat([['1003', accName('1003')]]), money.concat([['1003', accName('1003')]])] : [all, all];
        $('#vdr', m).innerHTML = opts(dr); $('#vcr', m).innerHTML = opts(cr, t === 'Contra' ? '1001' : null); }; $('#vt', m).onchange = set; set(); },
      onOk: m => { const d = formData(m); if (!(+d.amount > 0) || !d.narration) { toast('Enter an amount and a narration', 'bad'); return false; } if (d.dr === d.cr) { toast('Debit and credit accounts must differ', 'bad'); return false; }
        const v = ERP.addVoucher(d.type, d.dr, d.cr, +d.amount, d.narration + (d.ref ? ' · ref ' + d.ref : ''), d.date); v.auto = false; ERP.log(`Posted ${v.id} · ${inr(v.amount)} · ${d.narration}`, 'Accounts'); ERP.save(); toast(`${v.id} posted`); done && done(); } });
  }

  function overview(body) {
    const b = ERP.balances(); const nat = c => ERP.natural(c, b);
    const inc = X.ACCOUNTS.filter(a => a.type === 'Income'), exp = X.ACCOUNTS.filter(a => a.type === 'Expense');
    const ti = inc.reduce((a, x) => a + nat(x.code), 0), te = exp.reduce((a, x) => a + nat(x.code), 0);
    body.innerHTML = `<div class="kpi-row mb">${stat({ icon: 'landmark', tint: 'teal', label: 'Bank balance (HDFC)', value: ERP.crore(nat('1002')) })}${stat({ icon: 'wallet', tint: 'indigo', label: 'Cash in hand', value: ERP.money(nat('1001')) })}${stat({ icon: 'trending', tint: 'amber', label: 'Income to date', value: ERP.crore(ti) })}${stat({ icon: 'pie', tint: 'pink', label: 'Surplus to date', value: ERP.crore(ti - te), sub: Math.round((ti - te) / ti * 100) + '% of income' })}</div>
      <div class="grid g-2-1"><div class="card"><div class="card-head"><h3>Cash flow by month</h3><span class="subtle">₹ lakh</span></div><div class="chart-box"><canvas id="ac-f"></canvas></div></div>
      <div class="card"><div class="card-head"><h3>Where the money goes</h3></div><div class="chart-box"><canvas id="ac-e"></canvas></div></div></div>`;
    const vs = ERP.allVouchers();
    const flow = (m, t) => vs.filter(v => v.date.startsWith(m) && ERP.accById[t === 'Income' ? v.cr : v.dr].type === t).reduce((a, v) => a + v.amount, 0) / 1e5;
    chart($('#ac-f', body), { type: 'line', data: { labels: X.FY_MONTHS.map(ERP.monthLabel), datasets: [{ label: 'Income', data: X.FY_MONTHS.map(m => Math.round(flow(m, 'Income'))), borderColor: PALETTE[1], backgroundColor: c => UI.gradientFill(c, PALETTE[1]), fill: true }, { label: 'Expenditure', data: X.FY_MONTHS.map(m => Math.round(flow(m, 'Expense'))), borderColor: PALETTE[2] }] }, options: { scales: scalesY(null, 'L'), plugins: { legend: { position: 'bottom' } } } });
    const top = exp.map(a => [a.name.split(/[:&(]/)[0].trim(), nat(a.code)]).sort((a, c) => c[1] - a[1]); const main = top.slice(0, 5); const rest = top.slice(5).reduce((a, x) => a + x[1], 0);
    chart($('#ac-e', body), { type: 'doughnut', data: { labels: main.map(x => x[0]).concat('Other'), datasets: [{ data: main.map(x => Math.round(x[1] / 1e5)).concat(Math.round(rest / 1e5)), backgroundColor: PALETTE.concat(['#94A3B8']) }] }, options: { cutout: '62%', plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => c.label + ': ₹' + c.raw + ' L' } } } } });
  }

  function daybook(body) {
    body.innerHTML = '<div id="db-t"></div>';
    UI.dataTable($('#db-t', body), { rows: () => ERP.allVouchers().slice().reverse(), pageSize: 14, placeholder: 'Search narration, voucher or account…', text: v => v.id + ' ' + v.narration + ' ' + accName(v.dr) + ' ' + accName(v.cr),
      actions: `<button class="btn sm" id="db-x">${icon('download', 'sm')} Export</button>`,
      filters: [{ label: 'All types', options: ['Receipt', 'Payment', 'Journal', 'Contra'], fn: (v, x) => v.type === x }, { label: 'All months', options: X.FY_MONTHS.map(m => [m, ERP.monthLabel(m)]), fn: (v, x) => v.date.startsWith(x) }],
      cols: [
        { label: 'Date', key: 'date', render: v => fmtDate(v.date) }, { label: 'Voucher', key: 'id', render: v => `<span class="mono">${v.id}</span>` }, { label: 'Type', key: 'type', render: v => `<span class="badge ${{ Receipt: 'good', Payment: 'warn', Journal: 'info', Contra: 'teal' }[v.type]}">${v.type}</span>` },
        { label: 'Narration', key: 'narration', render: v => esc(v.narration) + (v.auto ? ' <span class="badge" title="Posted automatically by another module">auto</span>' : '') },
        { label: 'Debit', sort: v => accName(v.dr), render: v => `<small>${esc(accName(v.dr))}</small>` }, { label: 'Credit', sort: v => accName(v.cr), render: v => `<small>${esc(accName(v.cr))}</small>` },
        { label: 'Amount', key: 'amount', cls: 'num', render: v => `<b>${inr(v.amount)}</b>` }
      ] });
    $('#db-x', body).onclick = () => { UI.download('day-book.csv', 'Date,Voucher,Type,Narration,Debit,Credit,Amount\n' + ERP.allVouchers().map(v => [v.date, v.id, v.type, '"' + v.narration + '"', '"' + accName(v.dr) + '"', '"' + accName(v.cr) + '"', v.amount].join(',')).join('\n')); toast('Day book exported'); };
  }

  function ledger(body, code) {
    code = code || '1002';
    const a = ERP.accById[code]; const o = ERP.OPENING[code] || [0, 0];
    const debitNature = ['Asset', 'Expense'].includes(a.type);
    let run = debitNature ? o[0] - o[1] : o[1] - o[0];
    const lines = ERP.allVouchers().filter(v => v.dr === code || v.cr === code).map(v => { const dr = v.dr === code ? v.amount : 0, cr = v.cr === code ? v.amount : 0; run += debitNature ? dr - cr : cr - dr; return { v, dr, cr, bal: run, other: v.dr === code ? v.cr : v.dr }; });
    body.innerHTML = `<div class="card"><div class="card-head"><select class="select" id="lg-a" style="max-width:420px">${['Asset', 'Liability', 'Fund', 'Income', 'Expense'].map(t => `<optgroup label="${t}">${opts(X.ACCOUNTS.filter(x => x.type === t).map(x => [x.code, x.code + ' · ' + x.name]), code)}</optgroup>`).join('')}</select><span class="subtle">${a.type} · ${lines.length} entries · closing ${inr(run)} ${debitNature ? 'Dr' : 'Cr'}</span></div>
      <div class="table-wrap" style="max-height:560px;overflow:auto"><table class="tbl"><thead><tr><th>Date</th><th>Voucher</th><th>Particulars</th><th class="num">Debit</th><th class="num">Credit</th><th class="num">Balance</th></tr></thead><tbody>
      <tr style="background:var(--surface-2)"><td>${fmtDate('2026-04-01')}</td><td></td><td><b>Opening balance</b></td><td class="num">${o[0] ? inr(o[0]) : ''}</td><td class="num">${o[1] ? inr(o[1]) : ''}</td><td class="num"><b>${inr(debitNature ? o[0] - o[1] : o[1] - o[0])}</b></td></tr>
      ${lines.map(l => `<tr><td>${fmtDate(l.v.date)}</td><td class="mono">${l.v.id}</td><td>${esc(accName(l.other))}<div class="subtle" style="font-size:12px">${esc(l.v.narration)}</div></td><td class="num">${l.dr ? inr(l.dr) : ''}</td><td class="num">${l.cr ? inr(l.cr) : ''}</td><td class="num"><b>${inr(l.bal)}</b></td></tr>`).join('')}
      </tbody></table></div></div>`;
    $('#lg-a', body).onchange = e => ledger(body, e.target.value);
  }

  function budget(body) {
    const b = ERP.balances(); const elapsed = X.FY_MONTHS.length / 12;
    const rows = Object.keys(X.budget).map(code => { const a = ERP.accById[code]; const actual = ERP.natural(code, b); const bud = X.budget[code]; const pro = bud * elapsed; return { a, actual, bud, pro, used: actual / bud * 100, varPct: (actual - pro) / pro * 100 }; });
    const tbl = list => `<div class="table-wrap"><table class="tbl"><thead><tr><th>Account</th><th class="num">Annual budget</th><th class="num">Pro-rata (9 months)</th><th class="num">Actual</th><th style="width:180px">Used of annual</th><th class="num">Variance</th></tr></thead><tbody>${list.map(r => { const bad = r.a.type === 'Expense' ? r.varPct > 5 : r.varPct < -5; return `<tr><td><b>${esc(r.a.name)}</b></td><td class="num">${ERP.money(r.bud)}</td><td class="num">${ERP.money(r.pro)}</td><td class="num">${ERP.money(r.actual)}</td><td>${bar(r.used, r.used > 100 ? 'var(--bad)' : r.used > 80 ? 'var(--warn)' : 'var(--teal)', 'thin')}<small class="subtle">${Math.round(r.used)}%</small></td><td class="num"><b class="${bad ? 'down' : 'up'}">${r.varPct > 0 ? '+' : ''}${Math.round(r.varPct)}%</b></td></tr>`; }).join('')}</tbody></table></div>`;
    body.innerHTML = `<div class="callout info mb">${icon('info')}<span>Nine of twelve months have passed, so the pro-rata budget is 75% of the annual figure. Red variance means spending above plan, or income below plan.</span></div>
      <div class="card mb"><div class="card-head"><h3>Income</h3></div>${tbl(rows.filter(r => r.a.type === 'Income'))}</div><div class="card"><div class="card-head"><h3>Expenditure</h3></div>${tbl(rows.filter(r => r.a.type === 'Expense'))}</div>`;
  }

  function statements(body, which) {
    which = which || 'ie';
    const b = ERP.balances(); const nat = c => ERP.natural(c, b);
    let html;
    if (which === 'ie') {
      const inc = X.ACCOUNTS.filter(a => a.type === 'Income'), exp = X.ACCOUNTS.filter(a => a.type === 'Expense');
      const ti = inc.reduce((a, x) => a + nat(x.code), 0), te = exp.reduce((a, x) => a + nat(x.code), 0);
      html = `<h2>Income and expenditure account</h2><p class="subtle">1 April 2026 to ${fmtDate(X.TODAY)}</p><div class="grid g2"><table class="tbl"><thead><tr><th>Expenditure</th><th class="num">₹</th></tr></thead><tbody>${exp.map(a => `<tr><td>${esc(a.name)}</td><td class="num">${inr(nat(a.code))}</td></tr>`).join('')}<tr><td><b>Surplus carried to general fund</b></td><td class="num"><b>${inr(ti - te)}</b></td></tr><tr style="background:var(--surface-2)"><td><b>Total</b></td><td class="num"><b>${inr(ti)}</b></td></tr></tbody></table>
        <table class="tbl"><thead><tr><th>Income</th><th class="num">₹</th></tr></thead><tbody>${inc.map(a => `<tr><td>${esc(a.name)}</td><td class="num">${inr(nat(a.code))}</td></tr>`).join('')}<tr style="background:var(--surface-2)"><td><b>Total</b></td><td class="num"><b>${inr(ti)}</b></td></tr></tbody></table></div>`;
    } else {
      let tdr = 0, tcr = 0;
      const rows = X.ACCOUNTS.map(a => { const x = b[a.code]; const net = x.dr - x.cr; const dr = net > 0 ? net : 0, cr = net < 0 ? -net : 0; tdr += dr; tcr += cr; return `<tr><td class="mono">${a.code}</td><td>${esc(a.name)}</td><td>${a.type}</td><td class="num">${dr ? inr(dr) : ''}</td><td class="num">${cr ? inr(cr) : ''}</td></tr>`; }).join('');
      html = `<h2>Trial balance</h2><p class="subtle">As on ${fmtDate(X.TODAY)}</p><table class="tbl"><thead><tr><th>Code</th><th>Account</th><th>Group</th><th class="num">Debit</th><th class="num">Credit</th></tr></thead><tbody>${rows}<tr style="background:var(--surface-2)"><td></td><td><b>Total</b></td><td></td><td class="num"><b>${inr(tdr)}</b></td><td class="num"><b>${inr(tcr)}</b></td></tr></tbody></table>
        <div class="callout ${Math.round(tdr) === Math.round(tcr) ? 'good' : 'bad'} mt">${icon(Math.round(tdr) === Math.round(tcr) ? 'check-circle' : 'alert')}<span>${Math.round(tdr) === Math.round(tcr) ? 'Debits equal credits: the books balance.' : 'Debits and credits differ by ' + inr(Math.abs(tdr - tcr))}</span></div>`;
    }
    body.innerHTML = `<div class="card"><div class="card-head">${ERP.seg([['ie', 'Income & expenditure'], ['tb', 'Trial balance']], which)}<button class="btn sm" id="st-p">${icon('print', 'sm')} Print</button></div><div id="st-body">${html}</div></div>`;
    ERP.wireSeg(body, w => statements(body, w));
    $('#st-p', body).onclick = () => UI.printDoc(which === 'ie' ? 'Income and expenditure' : 'Trial balance', `<h1>${esc(DB.school.name)}</h1><div class="meta"><span>FY 2026-27 · unaudited · demo data</span><span>${esc(DB.school.address)}</span></div>` + $('#st-body', body).innerHTML.replace(/class="grid g2"/, ''));
  }

  window.ERPFinance = { voucherModal };
})();
