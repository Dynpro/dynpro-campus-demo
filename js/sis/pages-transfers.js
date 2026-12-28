/* =========================================================================
   SIS screen: transfers between campuses, and withdrawals from the group
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, fmtDate, inr, stat, modal, toast, opts, formData, pageHead, dataTable } = UI;
  const { act, badge, person, field, area, reasonBox, kv, csv, campusName, campusOpts, pc, label } = SISUI;
  const st = id => SIS.get('students', id), days = n => n === 0 ? 'Today' : n === 1 ? '1 day' : n + ' days';
  const btn = (a, text, cls) => `<button class="btn ${cls || ''}" data-a="${a}">${text}</button>`;
  const callout = (tone, ic, html) => `<div class="callout ${tone} mb">${icon(ic)}<span>${html}</span></div>`;

  Nav.register('transfers', { title: 'Transfers and Withdrawals', render(el, param) {
    const cs = SIS.viewCampuses('transfers', 'V'), ids = cs.map(c => c.id), multi = cs.length > 1, narrowed = ids.length < SIS.allCampuses().length;
    const link = /^(late|mine)=1$/.exec(param || ''), f = { tab: param === 'withdrawals' || /^WD-/.test(param || '') ? 'withdrawals' : 'transfers', show: link ? link[1] : 'open', q: '', campus: '', dir: '' };
    const moves = () => f.tab === 'withdrawals' ? SIS.withdrawalList() : SIS.transferList();
    const nameOf = m => m.snapshot ? m.snapshot.name : st(m.student).name, where = m => m.to ? [m.from, m.to] : [m.campus];
    const inn = t => ids.includes(t.to), out = t => ids.includes(t.from);
    const is = { open: m => SIS.openTransfer(m), mine: m => SIS.moveTurn(m), late: m => SIS.moveInfo(m).late, Completed: m => m.status === 'Completed', closed: m => ['Rejected', 'Cancelled'].includes(m.status), all: () => true };
    const base = () => moves().filter(m => (!f.campus || where(m).includes(f.campus)) && (!f.dir || !m.to || (f.dir === 'in' ? inn(m) && !out(m) : f.dir === 'out' ? out(m) && !inn(m) : true)) && (!f.q || (nameOf(m) + ' ' + m.id + ' ' + st(m.student).no + ' ' + where(m).map(SIS.campusLabel).join(' ')).toLowerCase().includes(f.q.toLowerCase())));
    // Longest waiting first, then the most recent of the closed ones
    const rows = () => base().filter(is[f.show]).map(m => ({ m, i: SIS.moveInfo(m) })).sort((a, b) => b.i.open - a.i.open || (a.i.open ? b.i.late - a.i.late || b.i.days - a.i.days : (a.m.effective || a.m.lastDay) < (b.m.effective || b.m.lastDay) ? 1 : -1)).map(x => x.m);

    function draw() {
      const every = SIS.transferList().concat(SIS.withdrawalList()), n = k => every.filter(is[k]).length, some = (c, w) => c + ' ' + w + (c === 1 ? '' : 's'), split = k => some(SIS.transferList().filter(is[k]).length, 'transfer') + ', ' + some(SIS.withdrawalList().filter(is[k]).length, 'withdrawal'), late = n('late'), T = f.tab === 'transfers';
      const remind = moves().filter(m => is.late(m) && SIS.canNudgeMove(m) && !m.nudge);
      el.innerHTML = pageHead('Transfers and Withdrawals', 'Moves inside the group keep the same student number and full history.', `${remind.length ? `<button class="btn" id="tr-r">${icon('bell', 'sm')} Remind ${remind.length} overdue</button>` : ''}<button class="btn" id="tr-x">${icon('download', 'sm')} Export</button>${SIS.can('transfers', 'M') ? '<button class="btn primary" data-go="students">Choose a student to transfer</button>' : ''}`)
        + `<div class="kpi-row mb">${stat({ icon: 'swap', tint: 'indigo', label: 'In progress', value: n('open'), sub: split('open') })}${stat({ icon: 'clock', tint: late ? 'bad' : 'good', label: 'Overdue', value: late, sub: split('late') })}${stat({ icon: 'user', tint: 'amber', label: 'Waiting for you', value: n('mine'), sub: split('mine') })}${stat({ icon: 'check-circle', tint: 'teal', label: 'Completed this year', value: n('Completed'), sub: split('Completed') })}</div>
        <div id="tr-tabs"></div><div class="toolbar"><div class="search-in">${icon('search', 'sm')}<input class="input" id="tr-q" placeholder="Name, number or campus" value="${esc(f.q)}"></div>${multi ? `<select class="select sm" id="tr-c" aria-label="Campus">${opts(campusOpts(cs, 'All campuses'), f.campus)}</select>` : ''}${T && narrowed ? `<select class="select sm" id="tr-d" aria-label="Direction">${opts([['', 'In and out'], ['in', 'Moving in'], ['out', 'Moving out']], f.dir)}</select>` : ''}</div><div id="tr-b"></div>`;
      UI.tabs($('#tr-tabs', el), [{ id: 'transfers', label: 'Transfers', icon: 'swap' }, { id: 'withdrawals', label: 'Withdrawals', icon: 'logout' }], f.tab, x => { f.tab = x; draw(); });
      $('#tr-q', el).oninput = e => { f.q = e.target.value; list(); }; [['#tr-c', 'campus'], ['#tr-d', 'dir']].forEach(([q, k]) => { const s = $(q, el); if (s) s.onchange = () => { f[k] = s.value; list(); }; });
      $('#tr-x', el).onclick = exportList; const r = $('#tr-r', el); if (r) r.onclick = () => remindBox(`Remind ${remind.length} overdue`, 'Whoever has the next step on each one', text => SIS.tx(() => remind.forEach(m => SIS.nudgeMove(m.id, text))), draw);
      list();
    }
    function list() {
      const b = base(), T = f.tab === 'transfers', host = $('#tr-b', el);
      host.innerHTML = `<div class="chips mb">${[['open', 'In progress'], ['mine', 'Waiting for you'], ['late', 'Overdue'], ['Completed', 'Completed'], ['closed', 'Rejected or cancelled'], ['all', 'All']].map(([k, t]) => `<button class="chip ${k === f.show ? 'active' : ''}" data-s="${k}">${t} (${b.filter(is[k]).length})</button>`).join('')}</div><div id="tr-t"></div>`;
      $$('[data-s]', host).forEach(x => x.onclick = () => { f.show = x.dataset.s; list(); });
      const date = T ? { label: 'Moves on', key: 'effective', render: m => fmtDate(m.effective) } : { label: 'Last day', key: 'lastDay', render: m => fmtDate(m.lastDay) };
      dataTable($('#tr-t', host), { rows: rows(), search: false, pageSize: 12, onRow: m => open(m.id), cols: [{ label: 'Student', sort: nameOf, render: m => person({ name: nameOf(m) }, st(m.student).no) }].concat(
        T ? [{ label: 'From', sort: m => SIS.campusLabel(m.from), render: m => campusName(m.from) }, { label: 'To', sort: m => SIS.campusLabel(m.to), render: m => campusName(m.to) }, { label: 'Grade', sort: m => DB.gradeById[m.grade].order, render: m => esc(label(m.grade)) }] : [{ label: 'Campus', sort: m => SIS.campusLabel(m.campus), render: m => campusName(m.campus) }, { label: 'Reason', key: 'reason' }],
        [date, { label: 'Status', key: 'status', render: m => badge(m.status) + (SIS.openTransfer(m) && m.nudge ? ' <span class="badge warn">Reminder</span>' : '') },
          { label: 'Waiting with', sort: m => SIS.moveInfo(m).open ? SIS.moveInfo(m).days : -1, render: m => { const i = SIS.moveInfo(m); return !i.open ? '<span class="subtle">Closed</span>' : i.step ? `${SIS.moveTurn(m) ? '<span class="badge warn">Your turn</span>' : `<b>${esc(i.owner)}</b>`}<div class="${i.late ? 'down' : 'subtle'}">${i.late ? 'Overdue · ' : ''}${days(i.days)}</div>` : `<span class="subtle">Approved. Moves on ${fmtDate(m.effective)}</span>`; } }]) });
    }
    function exportList() {
      const T = f.tab === 'transfers', tail = m => { const i = SIS.moveInfo(m); return [m.reason, m.status, i.step ? i.owner : '', i.step ? i.days : '', i.late ? 'Yes' : 'No']; }, h = ['Reason', 'Status', 'Waiting with', 'Days waiting', 'Overdue'];
      if (T) csv('transfers', ['Transfer', 'Student number', 'Name', 'From school', 'From campus', 'To school', 'To campus', 'Grade', 'Moves on'].concat(h), rows().map(m => [m.id, st(m.student).no, nameOf(m), SIS.schoolOf(m.from).name, SIS.campusLabel(m.from), SIS.schoolOf(m.to).name, SIS.campusLabel(m.to), label(m.grade), m.effective].concat(tail(m))));
      else csv('withdrawals', ['Withdrawal', 'Student number', 'Name', 'School', 'Campus', 'Last day'].concat(h), rows().map(m => [m.id, st(m.student).no, nameOf(m), SIS.schoolOf(m.campus).name, SIS.campusLabel(m.campus), m.lastDay].concat(tail(m))));
    }
    const remindBox = (title, to, fn, after) => modal({ title, icon: 'bell', okText: 'Send', body: `<p class="muted">To: ${esc(to)}</p>${field('Message (optional)', area('text'))}<p class="subtle">It appears here and in their to-do list.</p>`, onOk: m => act(() => fn(formData(m).text), 'Reminder sent', after) });

    /* ---- Details dialog, shared by transfers and withdrawals ---- */
    let shown = null;
    function open(id) {
      const T = !/^WD-/.test(id), m = T ? SIS.transfer(id) : SIS.withdrawalList().find(w => w.id === id); if (!m) return;
      const i = SIS.moveInfo(m), turn = SIS.moveTurn(m), sees = !!SIS.student(m.student), from = T ? m.from : m.campus, src = SIS.get('enrol', T ? m.fromEnrol : m.enrol), p = SIS.perf(src), can = SIS.can('transfers', 'M', from), feesOk = i.open && SIS.can('fees', 'V', from), due = feesOk ? SIS.fees(m.student).due : 0, seats = T ? SIS.admSeats(m.to, m.grade) : null, accepted = T && m.steps.some(s => s.key === 'destination');
      const steps = T ? SIS.stepsFor(m) : [{ key: 'approval', label: 'Principal approval', campus: m.campus, done: m.steps.find(s => s.key === 'approval') || (m.status === 'Completed' ? { decision: 'Approved', user: 'System', at: m.at } : null) }];
      const L = [], R = []; if (SIS.canNudgeMove(m)) L.push(btn('nudge', 'Send reminder')); if (T && i.open && can) L.push(btn('cancel', 'Cancel transfer', 'ghost'));
      if (turn) R.push(btn('no', 'Reject', 'danger'), btn('yes', { destination: 'Accept student', clearance: 'Confirm clearance' }[i.step] || 'Approve', 'primary'));
      if (T && m.status === 'Scheduled' && (can || SIS.can('transfers', 'M', m.to))) R.push(btn('run', 'Run now (demo)', 'primary'));
      const notes = [
        i.step ? callout(i.late ? 'warn' : 'info', i.late ? 'alert' : 'clock', `<b>${turn ? 'Waiting for you' : 'Waiting with ' + esc(i.owner)}</b>${i.people.length && !turn ? ` (${esc(i.people.join(', '))})` : ''} · ${days(i.days)}, limit ${i.limit}`) : m.status === 'Scheduled' ? callout('good', 'check-circle', `Every step is approved. The student moves on ${fmtDate(m.effective)}.`) : '',
        i.open && m.nudge ? callout('warn', 'bell', `<b>Reminder from ${esc(SIS.userName(m.nudge.by))}</b>${m.nudge.text ? ': ' + esc(m.nudge.text) : ''}`) : '',
        T && i.step && !accepted && !seats.free ? callout('warn', 'alert', `No seats are free in ${esc(label(m.grade))} at ${esc(SIS.campusLabel(m.to))}, so it cannot be accepted there yet.`) : '',
        due ? callout('warn', 'wallet', `Unpaid fees: <b>${inr(due)}</b>. School policy: ${esc(SIS.setting('dues', from).value.toLowerCase())}.`) : '',
        !sees ? callout('info', 'lock', 'You see this summary because the student may join your campus. The full record opens when the transfer is complete.') : ''].join('');
      const dlg = modal({ title: esc(nameOf(m)), icon: T ? 'swap' : 'logout', size: 'xl', body: `<div class="row mb wrap">${badge(m.status)}${i.late ? '<span class="badge bad">Overdue</span>' : ''}<span class="subtle">${m.id} · ${st(m.student).no} · requested ${fmtDate(m.at)}</span>${sees ? `<button class="link" data-go="student:${m.student}">Open student record</button>` : ''}</div>${notes}
        <div class="grid g2"><div class="card"><h3 style="margin-bottom:12px">${T ? 'Transfer' : 'Withdrawal'}</h3>${kv((T ? [['From', esc(SIS.scopeName('campus', m.from))], ['To', esc(SIS.scopeName('campus', m.to))], ['Grade', esc(label(m.grade))], ['Moves on', fmtDate(m.effective)]] : [['Campus', esc(SIS.scopeName('campus', m.campus))], ['Class', esc(SIS.classOf(src))], ['Last day', fmtDate(m.lastDay)]]).concat([['Reason', esc(m.reason)], ['Average', pc(p.score)], ['Attendance', pc(p.att)]], T && i.open ? [['Seats free there', seats.free]] : [], feesOk ? [['Unpaid fees', due ? inr(due) : 'None']] : [], m.carried ? [['Fees carried over', inr(m.carried)]] : []))}</div>
        <div class="card"><h3 style="margin-bottom:8px">Approval steps</h3><div class="list"><div class="li"><span class="li-ic tint-good">${icon('check', 'sm')}</span><div class="grow"><div class="li-title">Requested</div><div class="li-sub">${esc(SIS.campusLabel(from))} · ${esc(SIS.userName(m.by))}, ${fmtDate(m.at)}</div></div></div>${steps.map(s => { const d = s.done, now = i.step === s.key; return `<div class="li"><span class="li-ic tint-${d ? d.decision === 'Approved' ? 'good' : 'bad' : now ? 'amber' : 'blue'}">${icon(d ? d.decision === 'Approved' ? 'check' : 'x' : 'clock', 'sm')}</span><div class="grow"><div class="li-title">${esc(s.label)}</div><div class="li-sub">${esc(/^school/.test(s.key) ? SIS.schoolOf(s.campus).name : SIS.campusLabel(s.campus))}${d ? ` · ${esc(SIS.userName(d.user))}, ${fmtDate(d.at)}${d.note ? ' · ' + esc(d.note) : ''}` : now ? ' · waiting now' : ''}</div></div></div>`; }).join('')}</div>${m.cancelNote ? `<p class="muted mt">Cancelled: ${esc(m.cancelNote)}</p>` : ''}<p class="subtle mt">${!T ? 'A Transfer Certificate is issued when the withdrawal is approved.' : SIS.crossSchool(m) ? 'This move is between two schools, so both School Admins approve it and a Transfer Certificate is issued.' : 'This move stays within one school, so no School Admin approval or Transfer Certificate is needed.'}</p></div></div>`,
        foot: `<div class="adm-foot">${L.join('')}<span class="grow"></span><button class="btn" data-close>Close</button>${R.join('')}</div>` });
      const d = dlg.el, re = () => { dlg.close(); App.refreshChrome(); draw(); open(id); }, ask = (title, ok, fn, msg) => reasonBox(title, ok, r => act(() => fn(r), msg, re));
      shown = { el: d, re };
      $$('[data-go]', d).forEach(b => b.addEventListener('click', dlg.close));
      const F = {
        yes: () => T ? act(() => SIS.decideTransfer(id, true), r => r.status === 'Completed' ? 'Transfer completed' : 'Step approved', re) : act(() => SIS.decideWithdrawal(id, true), 'Withdrawal completed and certificate issued', re),
        no: () => T ? ask('Reject transfer', 'Reject', r => SIS.decideTransfer(id, false, r), 'Transfer rejected') : ask('Reject withdrawal', 'Reject', r => SIS.decideWithdrawal(id, false, r), 'Withdrawal rejected'),
        cancel: () => ask('Cancel transfer', 'Cancel transfer', r => SIS.cancelTransfer(id, r), 'Transfer cancelled'), run: () => act(() => SIS.completeTransfer(id, true), 'Transfer completed', re),
        nudge: () => remindBox('Send reminder', i.owner + (i.people.length ? ' (' + i.people.join(', ') + ')' : ''), text => SIS.nudgeMove(id, text), re)
      };
      $$('[data-a]', d).forEach(b => b.onclick = F[b.dataset.a]);
    }
    // Redraw when another window changes something, including the open details dialog
    el.live = () => { if (shown && shown.el.isConnected && $$('.modal-back').length === 1) shown.re(); else draw(); };
    draw(); if (param && !link && param !== 'withdrawals') open(param);
  } });
})();
