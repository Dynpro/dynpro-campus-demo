/* =========================================================================
   Head office: the data and rules behind the Group Admin's pages. No DOM
   code lives here. Everything is kept in state.headOffice.
   Knowledge Park's orders, concessions, openings, stock, calendar and bus
   permits are read live from its ERP records, and decisions are written back
   to them. The other campuses keep no such records yet, so theirs are samples.
   ========================================================================= */
(function () {
  'use strict';
  const S = () => State.get(), { MAIN, YEAR, TODAY, addDays } = SIS, X = ERPDB, D = () => ERP.db();
  const NEXT = SIS_SEED.yearShift(YEAR, 1), ELAPSED = X.FY_MONTHS.length / 12, GST = 1.18;
  const need = (ok, m) => { if (!ok) throw new SIS.SisError(m || 'You do not have permission to do this.'); };
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0), whole = (n, min) => Number.isInteger(n) && n >= min, isDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !isNaN(Date.parse(d));
  const clock = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return p(d.getHours()) + ':' + p(d.getMinutes()); };
  const daysTo = d => Math.round((Date.parse(d) - Date.parse(TODAY)) / 864e5);
  const isHead = () => !!S().session && S().session.role === 'group' && SIS.scopeType() === 'org';
  // Check everything before changing anything: SIS.tx only undoes student records
  const act = fn => SIS.tx(() => { need(isHead()); return fn(); });
  const everyCampus = () => SIS.allCampuses().filter(c => c.status === 'Active');
  const campuses = () => SIS.viewCampuses('students', 'V').filter(c => c.status === 'Active');
  const inView = cid => campuses().some(c => c.id === cid);
  const nid = p => p + '-' + (++store().seq);

  /* ------------------------------ Starting data ------------------------------ */
  const seed = () => ({
    seq: 100, poLimit: 75000, caps: {}, norm: 1.2, orders: {}, hires: {}, decisions: [], fees: {}, plans: {}, moves: [], groupOrders: [],
    requests: [
      { id: 'RQ-1', type: 'Budget increase', campus: 'C12', by: 'H02', at: '2026-12-10', title: 'Refit of the science laboratory', note: 'Needed before the new Class XI science stream starts in April.', account: '5005', amount: 600000, status: 'Waiting' },
      { id: 'RQ-2', type: 'Senior hiring', campus: 'C22', by: 'H05', at: '2026-12-09', title: 'Vice Principal', note: 'The post has been vacant since October. Yearly cost shown.', amount: 1440000, status: 'Waiting' },
      { id: 'RQ-3', type: 'Budget increase', campus: 'C31', by: 'H06', at: '2026-12-11', title: 'One more school bus on hire', note: 'Two routes are over capacity.', account: '5003', amount: 450000, status: 'Waiting' }],
    circulars: [
      { id: 'HC-1', kind: 'Circular', title: 'Winter break and reopening', body: 'All campuses reopen after the winter break on 4 January 2027. Please tell parents this week.', campuses: ['C11', 'C12', 'C13', 'C21', 'C22', 'C31'], at: '2026-12-10', by: 'U01', bells: [], reminded: {}, read: { C11: { principal: '2026-12-10' }, C12: { principal: '2026-12-10', office: '2026-12-11' }, C21: { office: '2026-12-11' }, C31: { principal: '2026-12-12' } }, done: {} },
      { id: 'HC-2', kind: 'Task', title: 'Send the fire drill report', body: 'Hold one fire drill this term and send the date and evacuation time.', due: '2026-12-12', campuses: ['C12', 'C13', 'C21'], at: '2026-12-02', by: 'U01', bells: [], reminded: {}, read: { C12: { principal: '2026-12-03' }, C13: { principal: '2026-12-04' }, C21: { principal: '2026-12-03' } }, done: { C12: { at: '2026-12-09', by: 'H02', note: 'Held on 8 December. Building cleared in 4 minutes.' } } }],
    events: [
      { id: 'GE-1', title: 'Republic Day', type: 'Holiday', from: '2027-01-26', to: '2027-01-26', campuses: ['C11', 'C12', 'C13', 'C21', 'C22', 'C31'] },
      { id: 'GE-2', title: 'Inter-campus sports day', type: 'Event', from: '2027-01-30', to: '2027-01-30', campuses: ['C11', 'C12', 'C13', 'C21', 'C22', 'C31'] },
      { id: 'GE-3', title: 'Annual examinations', type: 'Exam', from: '2027-03-01', to: '2027-03-12', campuses: ['C11', 'C12', 'C13', 'C21', 'C22', 'C31'] }],
    // Days from today until each certificate expires: board, fire, building, health, bus
    certs: Object.fromEntries(Object.entries({ C11: [835, 41, 610, 220], C12: [470, 190, 95, 28, 150], C13: [1200, -6, 340, 130, 47], C21: [108, 260, 720, 88, 205], C22: [640, 75, 52, -19, 310], C31: [930, 145, 480, 260, 22] }).map(([c, l]) => [c, Object.fromEntries(l.map((n, i) => [CERTS[i][0], { expiry: addDays(TODAY, n), ref: CERTS[i][2] + '/' + c + '/' + (2100 + i * 37) }]))])),
    prices: { IT001: { vendor: 'V1', price: 258 }, IT002: { vendor: 'V1', price: 238 }, IT003: { vendor: 'V1', price: 8 }, IT005: { vendor: 'V5', price: 2180 }, IT012: { vendor: 'V3', price: 565 }, IT013: { vendor: 'V3', price: 82 }, IT014: { vendor: 'V3', price: 328 }, IT025: { vendor: 'V7', price: 690 } },
    needs: { C12: { IT001: 90, IT002: 20, IT012: 12, IT005: 2 }, C13: { IT001: 60, IT003: 2000, IT014: 15 }, C21: { IT001: 80, IT002: 15, IT013: 60, IT025: 4 }, C22: { IT001: 40, IT012: 8 }, C31: { IT001: 60, IT003: 1500, IT013: 40, IT005: 1 } }
  });
  const CERTS = [['board', 'Board affiliation', 'AFF'], ['fire', 'Fire safety certificate', 'FIRE'], ['building', 'Building safety certificate', 'BLDG'], ['health', 'Health and sanitation certificate', 'HLTH'], ['bus', 'School bus permits', 'PRMT']];
  function store() { const s = S(); if (!s.headOffice) { s.headOffice = seed(); syncCalendar(); } return s.headOffice; }

  // Only Knowledge Park's office and teachers have a bell. Everyone also sees messages on their dashboard and under From Head Office.
  function bell(cid, title, role) { if (cid !== MAIN) return null; const x = S().extraNotifs = S().extraNotifs || {}, n = { id: UI.uid('HO'), campus: cid, icon: 'megaphone', title, time: TODAY + 'T' + clock(), read: false, link: 'head-office', type: 'Head office' }; role = role || 'admin'; (x[role] = x[role] || []).unshift(n); return n.id; }

  /* ------------------------------ 1. Approvals ------------------------------ */
  const seniorPosts = () => store().senior || ['Principal', 'Head', 'Director', 'Dean', 'Coordinator'];
  const isSenior = title => seniorPosts().some(p => new RegExp('\\b' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(title));
  // Refunds above this go to head office after the campus desks. Empty means never.
  const refundLimit = () => { const n = store().refundLimit; return n == null ? null : n; };
  const refundNeedsHead = amount => refundLimit() != null && amount > refundLimit();
  const capOf = cid => { const v = store().caps[SIS.campus(cid).school]; return v == null ? 25 : v; };
  const needsHead = order => ERP.poTotal(order) > store().poLimit;
  // Above the school's discount limit, only head office can approve. Right to Education seats are set by law.
  const concessionHeld = c => c.status === 'Pending' && c.type !== 'CN4' && c.pct > capOf(MAIN);
  const holds = key => { const id = key.slice(3); return key.startsWith('po:') ? isForwarded(id) : key.startsWith('cn:') && D().concessions.some(c => c.id === id && concessionHeld(c)); };
  const isForwarded = id => (store().orders[id] || {}).status === 'Waiting';
  // Called when the Principal approves an order above the head-office limit. The order itself stays pending.
  function forwardOrder(id, note) { store().orders[id] = { status: 'Waiting', at: TODAY, by: S().session.userId, note: note || '' }; }
  function approvals(all) {
    const st = store(), out = [], see = cid => all || inView(cid), who = id => SIS.userName(id);
    if (see(MAIN)) {
      D().purchaseOrders.filter(p => p.status === 'Pending approval' && isForwarded(p.id)).forEach(p => { const f = st.orders[p.id]; out.push({ key: 'po:' + p.id, type: 'Large purchase', campus: MAIN, title: p.id + ' · ' + (X.vendors.find(v => v.id === p.vendor) || { name: '' }).name, note: p.lines.map(l => l[1] + ' × ' + (D().items.find(i => i.id === l[0]) || { name: l[0] }).name).join(', '), amount: ERP.poTotal(p), at: f.at, by: 'Approved by ' + who(f.by) }); });
      D().concessions.filter(concessionHeld).forEach(c => { const s = DB.studentById[c.studentId]; if (!s) return; out.push({ key: 'cn:' + c.id, type: 'Fee concession', campus: MAIN, title: `${c.pct}% for ${s.name}, Class ${s.classId}`, note: c.note || '', amount: Math.round((D().feeHeads[0].bands[DB.gradeById[s.grade].band] || 0) * c.pct / 100), at: c.date, by: 'Above the ' + capOf(MAIN) + '% limit · value for a full year' }); });
      D().openings.filter(o => o.status === 'Open' && isSenior(o.title) && !st.hires[o.id]).forEach(o => out.push({ key: 'job:' + o.id, type: 'Senior hiring', campus: MAIN, title: o.title, note: 'Opening posted by the campus HR desk', at: o.posted, by: '' }));
    }
    if (see(MAIN)) ERPConnect.approvalItems().filter(i => i.type === 'Refund' && i.desk === 'head').forEach(i => out.push({ key: i.key, type: 'Refund', campus: MAIN, title: i.title, note: i.sub, amount: i.amount, at: i.date, by: 'Approved by ' + i.steps.slice(0, i.done).map(ERPConnect.DESK_NAME).join(', ') }));
    st.requests.filter(r => r.status === 'Waiting' && see(r.campus)).forEach(r => out.push({ key: 'rq:' + r.id, type: r.type, campus: r.campus, title: r.title, note: r.note, amount: r.amount, account: r.account, at: r.at, by: 'Asked by ' + who(r.by) }));
    return out.sort((a, b) => a.at < b.at ? -1 : 1);
  }
  function decide(key, ok, note) {
    return act(() => {
      const it = approvals(true).find(x => x.key === key); need(it, 'This request has already been decided.'); note = (note || '').trim(); need(ok || note, 'Enter a reason.');
      const st = store(), id = key.slice(key.indexOf(':') + 1), kind = key.split(':')[0], word = ok ? 'Approved' : 'Rejected';
      if (kind === 'po') { ERP.decideOrder(id, ok, note); st.orders[id].status = word; }
      if (kind === 'cn') { const c = D().concessions.find(x => x.id === id); c.status = word; c.by = 'Group Admin'; c.date = TODAY; delete D().approvalSteps[key]; ERP.log(`Head office ${word.toLowerCase()} a concession: ${it.title}`, 'Concessions'); }
      if (kind === 'rf') { ERPConnect.approvalItems().find(i => i.key === key).apply(ok); delete D().approvalSteps[key]; ERP.log(`Head office ${word.toLowerCase()} a refund: ${it.title}`, 'Approvals'); }
      if (kind === 'job') { st.hires[id] = word; if (!ok) D().openings.find(o => o.id === id).status = 'Closed'; ERP.log(`Head office ${word.toLowerCase()} the opening for ${it.title}`, 'Recruitment'); }
      if (kind === 'rq') { const r = st.requests.find(x => x.id === id); if (ok && r.account) { const m = accountsOf(r.campus); m[r.account] = (m[r.account] || 0) + r.amount; plan(r.campus).accounts = m; } r.status = word; r.reply = note; r.decidedAt = TODAY; }
      st.decisions.unshift({ key, type: it.type, campus: it.campus, title: it.title, amount: it.amount, ok, note, at: TODAY, by: S().session.userId });
      bell(it.campus, `${it.type} ${word.toLowerCase()} by head office: ${it.title}${note ? '. ' + note : ''}`);
      SIS.audit(word + ' at head office', it.type + ' · ' + it.title, { campus: it.campus, reason: note || undefined }); return it;
    });
  }
  // What approving a budget increase would do to the campus's yearly budget
  function budgetEffect(it) { if (it.type !== 'Budget increase') return null; const now = total(accountsOf(it.campus)), account = X.ACCOUNTS.find(a => a.code === it.account); return { account: account ? account.name : '', now, after: now + it.amount, pct: now ? Math.round(it.amount / now * 1000) / 10 : null }; }
  /* The Principal's side: ask head office, and follow the answer */
  const REQUEST_TYPES = ['Budget increase', 'Senior hiring'], spendAccounts = () => X.ACCOUNTS.filter(a => a.type === 'Expense');
  const askingCampus = () => side() === 'principal' ? myCampus() : null;
  const myRequests = () => { const cid = askingCampus(); return cid ? store().requests.filter(r => r.campus === cid).sort((a, b) => a.at < b.at ? 1 : -1) : []; };
  function ask(d) {
    return SIS.tx(() => {
      const cid = askingCampus(); need(cid && everyCampus().some(c => c.id === cid)); need(REQUEST_TYPES.includes(d.type), 'Choose what you are asking for.');
      const title = (d.title || '').trim(), why = (d.note || '').trim(); need(title, d.type === 'Senior hiring' ? 'Enter the post.' : 'Enter what the money is for.'); need(d.type !== 'Budget increase' || spendAccounts().some(a => a.code === d.account), 'Choose the budget to increase.'); need(whole(d.amount, 1), 'Enter the amount in rupees.'); need(why, 'Say why it is needed.');
      need(!myRequests().some(r => r.status === 'Waiting' && r.type === d.type && r.title.toLowerCase() === title.toLowerCase()), 'This request is already waiting.');
      const r = { id: nid('RQ'), type: d.type, campus: cid, by: S().session.userId, at: TODAY, title, note: why, account: d.type === 'Budget increase' ? d.account : undefined, amount: d.amount, status: 'Waiting' };
      store().requests.unshift(r); SIS.audit('Sent request to head office', r.type + ' · ' + title, { campus: cid }); return r;
    });
  }
  function cancelRequest(id) { return SIS.tx(() => { const r = myRequests().find(x => x.id === id); need(r); need(r.status === 'Waiting', 'Head office has already decided this.'); r.status = 'Cancelled'; r.decidedAt = TODAY; SIS.audit('Cancelled request to head office', r.type + ' · ' + r.title, { campus: r.campus }); }); }
  const decisions = () => store().decisions.filter(d => inView(d.campus));
  function setPoLimit(n) { return act(() => { need(whole(n, 1), 'Enter the limit in rupees.'); const st = store(); SIS.audit('Changed head-office purchase limit', 'Purchases above', { old: st.poLimit, now: n }); st.poLimit = n; }); }
  function setRefundLimit(n) { return act(() => { need(n == null || whole(n, 0), 'Enter the limit in rupees.'); const st = store(), show = v => v == null ? 'Never' : v; if (refundLimit() === n) return; SIS.audit('Changed head-office refund limit', 'Refunds above', { old: show(refundLimit()), now: show(n) }); st.refundLimit = n; }); }
  // Orders the Principal never sees cannot reach head office either
  const limitGap = () => { const a = D().settings.approvals.find(x => x.type === 'Purchase order'); return !a || !a.steps.includes('principal') || (a.limit || 0) > store().poLimit; };

  /* ------------------------------ 2. Fees ------------------------------ */
  const currentFees = sid => { const g = {}; SIS.activeIn(SIS.all('campuses', c => c.school === sid).map(c => c.id)).forEach(e => { if (g[e.grade]) return; const f = SIS.fees(e.student).expected / 0.75; if (f) g[e.grade] = Math.round(f); }); return g; };
  const versions = sid => (store().fees[sid] || { versions: [] }).versions, published = sid => versions(sid)[0] || null;
  function feePlan(sid) {
    const f = store().fees[sid] || {}, now = currentFees(sid), last = published(sid), heads = D().feeHeads.find(h => h.id === 'FH4');
    return { rates: Object.fromEntries(SIS.school(sid).grades.map(g => { const r = (f.draft || {})[g] || (last && last.rates[g]); return [g, r ? Object.assign({}, r) : { yearly: now[g] || 0, admission: (heads && heads.bands[DB.gradeById[g].band]) || 0 }]; })), now, last, cap: store().caps[sid] == null ? 25 : store().caps[sid], draft: !!f.draft };
  }
  function checkRates(sid, rates) { return Object.fromEntries(SIS.school(sid).grades.map(g => { const r = rates[g] || {}, label = DB.gradeById[g].label; need(whole(r.yearly, 1), `Enter the yearly fee for ${label}.`); need(whole(r.admission, 0), `Enter the admission fee for ${label}, or 0.`); return [g, { yearly: r.yearly, admission: r.admission }]; })); }
  const feeRow = sid => { const f = store().fees; return f[sid] || (f[sid] = { versions: [] }); };
  function saveFees(sid, rates) { return act(() => { const r = checkRates(sid, rates); feeRow(sid).draft = r; SIS.audit('Saved fee draft', SIS.school(sid).name + ' · ' + NEXT); }); }
  function setCap(sid, n) { return act(() => { need(whole(n, 0) && n <= 100, 'Enter a discount limit from 0 to 100.'); const old = feePlan(sid).cap; store().caps[sid] = n; SIS.audit('Changed discount limit', SIS.school(sid).name, { old: old + '%', now: n + '%' }); }); }
  function publishFees(sid, rates) {
    return act(() => {
      const r = checkRates(sid, rates), last = published(sid), to = everyCampus().filter(c => c.school === sid).map(c => c.id); need(to.length, 'This school has no active campus.');
      need(!last || JSON.stringify(last.rates) !== JSON.stringify(r), 'These fees are already published.');
      const f = feeRow(sid), v = { no: f.versions.length + 1, at: TODAY, by: S().session.userId, rates: r }; f.versions.unshift(v); delete f.draft;
      post({ kind: 'Circular', title: `Fees for ${NEXT}${v.no > 1 ? ' (revised)' : ''}`, body: `Head office has published the ${NEXT} fees for ${SIS.school(sid).name}. Use these for new admissions and parent notices.`, campuses: to, fees: { school: sid, no: v.no } });
      SIS.audit('Published fees', SIS.school(sid).name + ' · ' + NEXT + ' · version ' + v.no); return { v, campuses: to.length };
    });
  }
  const feeVersion = f => versions(f.school).find(v => v.no === f.no);

  /* ------------------------------ 3. Circulars and tasks ------------------------------ */
  // Who a message can be sent to. A task is finished once per campus, so it goes only to the people who run one.
  const AUDIENCE = [['school', 'School Admins'], ['principal', 'Principals'], ['office', 'Campus Admins'], ['teacher', 'Teachers'], ['counsellor', 'Counsellors']], TASK_TO = ['school', 'principal', 'office'], USUAL = ['principal', 'office'];
  const audienceOf = portal => portal === 'admin' ? 'office' : AUDIENCE.some(a => a[0] === portal) ? portal : null, sentTo = c => c.to || USUAL;
  // The people with these roles at these campuses today, each with the campuses they cover
  function people(to, campusIds) {
    const m = new Map();
    SIS.all('assign', a => a.start <= TODAY && (!a.end || a.end >= TODAY)).forEach(a => {
      const who = audienceOf((SIS.get('roles', a.role) || {}).portal), u = SIS.get('users', a.user); if (!to.includes(who) || !u || u.status !== 'Active') return;
      const l = campusIds.filter(id => a.scopeType === 'org' || (a.scopeType === 'school' ? SIS.campus(id).school : id) === a.scopeId); if (!l.length) return;
      const k = who + '|' + u.id, p = m.get(k) || { key: k, who, user: u.id, name: u.name, campuses: [] }; p.campuses = [...new Set(p.campuses.concat(l))]; m.set(k, p);
    });
    return [...m.values()].sort((a, b) => AUDIENCE.findIndex(x => x[0] === a.who) - AUDIENCE.findIndex(x => x[0] === b.who));
  }
  // c.read holds the sample messages' dates, kept by role. Everything opened in the app is kept by person.
  const readAt = (c, p) => (c.people || {})[p.key] || (USUAL.includes(p.who) && p.campuses.map(id => (c.read[id] || {})[p.who]).find(Boolean)) || null;
  const recipients = c => people(sentTo(c), c.campuses).map(p => Object.assign(p, { at: readAt(c, p) }));
  const BELLS = { office: 'admin', teacher: 'teacher' };
  const ring = (c, to, title) => { if (c.campuses.includes(MAIN)) to.filter(w => BELLS[w]).forEach(w => c.bells.push(bell(MAIN, title, BELLS[w]))); };
  function post(d) { const c = { id: nid('HC'), kind: d.kind, title: d.title, body: d.body, due: d.kind === 'Task' ? d.due : null, to: d.to || USUAL, campuses: d.campuses, fees: d.fees, at: TODAY, by: S().session.userId, bells: [], reminded: {}, read: {}, people: {}, done: {} }; ring(c, c.to, `${c.kind === 'Task' ? 'Task due ' + UI.fmtDate(c.due, 'short') + ': ' : ''}${c.title}. ${c.body}`); store().circulars.unshift(c); return c; }
  const checkCampuses = l => { l = [...new Set(l || [])]; need(l.length, 'Choose at least one campus.'); need(l.every(id => everyCampus().some(c => c.id === id)), 'Choose active campuses only.'); return l; };
  function send(d) {
    return act(() => { const title = (d.title || '').trim(), body = (d.body || '').trim(), to = checkCampuses(d.campuses); need(['Circular', 'Task'].includes(d.kind)); need(title && body, 'Enter a title and a message.');
      const who = d.to ? [...new Set(d.to)] : USUAL; need(who.length, 'Choose who should receive this.'); need(who.every(w => AUDIENCE.some(a => a[0] === w))); need(d.kind !== 'Task' || who.every(w => TASK_TO.includes(w)), 'A task can go only to School Admins, Principals and Campus Admins.');
      const got = people(who, to), none = to.filter(id => !got.some(p => p.campuses.includes(id))); need(got.length, 'Nobody with this role works at the campuses you chose.'); need(d.kind !== 'Task' || !none.length, 'Nobody can finish this task at ' + none.map(SIS.campusLabel).join(', ') + '. Choose another role or remove the campus.');
      if (d.kind === 'Task') need(isDate(d.due) && d.due >= TODAY, 'Choose a due date from today onwards.');
      const c = post({ kind: d.kind, title, body, due: d.due, to: who, campuses: to }); SIS.audit(d.kind === 'Task' ? 'Sent task' : 'Sent circular', title + ' · ' + to.length + (to.length === 1 ? ' campus' : ' campuses')); return c; });
  }
  function receipts(c) {
    const all = recipients(c);
    return c.campuses.map(cid => { const l = all.filter(p => p.campuses.includes(cid)), first = w => (l.find(p => p.who === w && p.at) || {}).at || null, done = c.done[cid] || null; return { campus: cid, people: l, principal: first('principal'), office: first('office'), read: !!done || l.length > 0 && l.every(p => p.at), done, reminded: c.reminded[cid] || null, late: c.kind === 'Task' && !done && c.due < TODAY }; });
  }
  const pending = c => receipts(c).filter(r => c.kind === 'Task' ? !r.done : r.people.length && !r.read);
  const circulars = () => store().circulars.filter(c => c.campuses.some(inView));
  function remind(id) { return act(() => { const c = store().circulars.find(x => x.id === id); need(c && !c.withdrawn, 'This has been withdrawn.'); const l = pending(c).filter(r => r.reminded !== TODAY); need(l.length, 'Nobody is left to remind today.'); l.forEach(r => { c.reminded[r.campus] = TODAY; if (r.campus === MAIN) ring(c, sentTo(c).filter(w => c.kind === 'Task' || r.people.some(p => p.who === w && !p.at)), 'Reminder: ' + c.title + '. ' + c.body); }); SIS.audit('Sent reminder', c.title + ' · ' + l.map(r => SIS.campusLabel(r.campus)).join(', ')); return l.length; }); }
  function withdraw(id) { return act(() => { const c = store().circulars.find(x => x.id === id); need(c && !c.withdrawn, 'This has been withdrawn.'); c.withdrawn = TODAY; const x = S().extraNotifs || {}; Object.values(BELLS).forEach(r => { if (x[r]) x[r] = x[r].filter(n => !c.bells.includes(n.id)); }); SIS.audit('Withdrew ' + c.kind.toLowerCase(), c.title); }); }
  // The receiving side. Requests, decisions and dates are for the Principal and office of one campus; messages can reach every role above.
  const side = () => ({ principal: 'principal', admin: 'office' })[(S().session || {}).role] || null;
  const myCampus = () => side() ? (SIS.viewCampuses('students', 'V')[0] || {}).id : null;
  function me() { const s = S().session || {}, who = audienceOf(s.role), v = SIS.view(); if (!who) return null; const p = people([who], everyCampus().filter(c => (!v.school || c.school === v.school) && (!v.campus || c.id === v.campus)).map(c => c.id)).find(x => x.user === s.userId); return p || null; }
  function inbox() {
    const p = me(); if (!p) return [];
    return store().circulars.filter(c => !c.withdrawn && sentTo(c).includes(p.who) && c.campuses.some(id => p.campuses.includes(id))).map(c => {
      const l = receipts(c).filter(r => p.campuses.includes(r.campus)), left = l.filter(r => !r.done);
      return { c, campuses: l.map(r => r.campus), left: left.map(r => r.campus), r: Object.assign({}, l[0], { done: left.length ? null : l[0].done, late: l.some(r => r.late), reminded: l.map(r => r.reminded).find(Boolean) || null }), unread: !readAt(c, Object.assign({}, p, { campuses: l.map(r => r.campus) })), open: c.kind === 'Task' && left.length > 0 };
    });
  }
  const mine = id => { const x = inbox().find(i => i.c.id === id); need(x, 'This was not sent to you.'); return x; };
  function markRead(id) { return SIS.tx(() => { const x = mine(id), p = me(), role = S().session.role; if (x.unread) { (x.c.people = x.c.people || {})[p.key] = TODAY; SIS.audit('Read ' + x.c.kind.toLowerCase(), x.c.title, { campus: x.campuses[0] }); } if (Object.values(BELLS).includes(role)) { const n = S().readNotifs[role] = S().readNotifs[role] || {}; x.c.bells.forEach(b => { n[b] = true; }); } }); }
  // A School Admin finishes the task for each of their campuses that has not finished it yet
  function markDone(id, note) { return SIS.tx(() => { const x = mine(id); need(x.open, 'This task is already finished.'); note = (note || '').trim(); need(note, 'Say what was done.'); x.left.forEach(cid => { x.c.done[cid] = { at: TODAY, by: S().session.userId, note }; SIS.audit('Finished task', x.c.title, { campus: cid }); }); }); }
  const campusDecisions = () => { const cid = myCampus(); return cid ? store().decisions.filter(d => d.campus === cid) : []; };
  const campusEvents = () => { const cid = myCampus(); return cid ? store().events.filter(e => e.campuses.includes(cid) && e.to >= TODAY).sort((a, b) => a.from < b.from ? -1 : 1) : []; };

  /* ------------------------------ 4. Budgets and targets ------------------------------ */
  const plan = cid => { const p = store().plans; return p[cid] || (p[cid] = {}); };
  // GroupFin uses this in place of a campus's own budget once head office has set one
  const budgetMap = cid => (store().plans[cid] || {}).accounts || null;
  const accountsOf = cid => Object.fromEntries(Object.entries(GroupFin.campusFin(SIS.campus(cid)).budgets).map(([k, v]) => [k, Math.round(+v)]));
  const total = m => sum(Object.values(m), x => x);
  function targets(cid) { const p = store().plans[cid] || {}, d = (k, v) => p[k] == null ? v : p[k]; return { budget: total(accountsOf(cid)), admissions: d('admissions', Math.round(SIS.stats(cid).capacity / 50) * 5), collection: d('collection', 92), score: d('score', 70) }; }
  function progress(cid) {
    const t = targets(cid), s = SIS.stats(cid), spend = GroupFin.campusFin(SIS.campus(cid)).spend, planned = t.budget * ELAPSED, coll = s.expected ? Math.round(s.collected / s.expected * 100) : null;
    return { targets: t, spend, planned, admissions: s.admissions, collection: coll, score: s.score,
      behind: { budget: planned > 0 && spend > planned * 1.05, admissions: s.admissions < t.admissions * 0.9, collection: coll != null && coll < t.collection, score: s.score != null && s.score < t.score } };
  }
  function alerts(cid) { const p = progress(cid), t = p.targets, b = p.behind, m = GroupFin.money; return [b.budget && `Spending is ${m(p.spend)} against ${m(p.planned)} planned by now`, b.admissions && `${p.admissions} admissions against a target of ${t.admissions}`, b.collection && `${p.collection}% of fees collected against a target of ${t.collection}%`, b.score && `Average result is ${p.score}% against a target of ${t.score}%`].filter(Boolean); }
  function setTargets(cid, d) {
    return act(() => {
      need(everyCampus().some(c => c.id === cid)); need(whole(d.budget, 1), 'Enter the yearly budget in rupees.'); need(whole(d.admissions, 0), 'Enter the number of admissions.'); [['collection', 'fee collection'], ['score', 'results']].forEach(([k, l]) => need(d[k] >= 0 && d[k] <= 100, `Enter a ${l} target from 0 to 100.`));
      const old = accountsOf(cid), was = total(old), p = plan(cid);
      if (d.budget !== was) { // Keep each account's share. A campus without a budget starts with Knowledge Park's shares.
        const base = was ? old : accountsOf(MAIN), all = total(base), keys = Object.keys(base), m = {}; let left = d.budget; keys.slice(1).forEach(k => { m[k] = Math.round(base[k] / all * d.budget); left -= m[k]; }); m[keys[0]] = left; p.accounts = m;
      }
      p.admissions = d.admissions; p.collection = d.collection; p.score = d.score; SIS.audit('Set budget and targets', SIS.campusLabel(cid), { campus: cid, old: ERP.money(was), now: ERP.money(d.budget) });
    });
  }

  /* ------------------------------ 5. Group calendar ------------------------------ */
  const EVENT_TYPES = ['Holiday', 'Exam', 'Event', 'Meeting'];
  // Puts head-office dates on Knowledge Park's own Events calendar, tagged so that only these are replaced
  function syncCalendar() {
    const d = D(), l = S().headOffice.events.filter(e => e.campuses.includes(MAIN)); d.holidays = d.holidays.filter(h => !h.head); d.events = d.events.filter(e => !e.head);
    l.forEach(e => { if (e.type !== 'Holiday') { d.events.push({ id: 'HO-' + e.id, date: e.from, end: e.to, title: e.title, type: e.type === 'Event' ? 'Cultural' : e.type, venue: 'See circular', owner: 'Head office', head: e.id }); return; } for (let x = e.from; x <= e.to; x = addDays(x, 1)) if (!d.holidays.some(h => h.date === x && h.name === e.title)) d.holidays.push({ date: x, name: e.title, head: e.id }); });
  }
  const overlap = (a, b) => a.from <= b.to && b.from <= a.to && a.campuses.some(c => b.campuses.includes(c));
  function saveEvent(d) {
    return act(() => {
      const e = { title: (d.title || '').trim(), type: d.type, from: d.from, to: d.to || d.from, campuses: checkCampuses(d.campuses) }, others = store().events.filter(x => x.id !== d.id); need(e.title, 'Enter a title.'); need(EVENT_TYPES.includes(e.type)); need(isDate(e.from) && isDate(e.to) && e.from >= TODAY && e.to >= e.from, 'Check the dates. They must be today or later.'); need((Date.parse(e.to) - Date.parse(e.from)) / 864e5 <= 90, 'An entry can cover 90 days at most.');
      const clash = others.find(x => overlap(x, e) && (x.type === 'Holiday') !== (e.type === 'Holiday')); need(!clash, clash && `This overlaps with ${clash.title} (${clash.type.toLowerCase()}).`); need(!others.some(x => x.title === e.title && overlap(x, e)), 'This is already on the calendar.');
      const st = store(), old = d.id && st.events.find(x => x.id === d.id); need(!d.id || old, 'This entry has been removed.'); if (old) Object.assign(old, e); else st.events.push(Object.assign({ id: nid('GE') }, e)); syncCalendar(); bell(e.campuses.includes(MAIN) ? MAIN : null, `Group calendar: ${e.title}, ${UI.fmtDate(e.from)}`); SIS.audit(old ? 'Changed group calendar' : 'Added to group calendar', e.title + ' · ' + e.from);
    });
  }
  function removeEvent(id) { return act(() => { const st = store(), e = st.events.find(x => x.id === id); need(e, 'This entry has been removed.'); st.events = st.events.filter(x => x !== e); syncCalendar(); SIS.audit('Removed from group calendar', e.title); }); }
  // Group dates, plus the dates Knowledge Park keeps for itself
  function calendar() {
    const own = inView(MAIN) ? D().holidays.filter(h => !h.head).map(h => ({ title: h.name, type: 'Holiday', from: h.date, to: h.date, campuses: [MAIN], own: true })).concat(D().events.filter(e => !e.head).map(e => ({ title: e.title, type: e.type === 'Exam' ? 'Exam' : 'Event', from: e.date, to: e.end || e.date, campuses: [MAIN], own: true }))) : [], l = store().events.filter(e => e.campuses.some(inView));
    return l.concat(own.filter(o => !l.some(e => e.title === o.title && overlap(e, o)))).sort((a, b) => a.from < b.from ? -1 : 1);
  }

  /* ------------------------------ 6. Compliance ------------------------------ */
  const SOON = 60;
  function cert(cid, type) {
    let r = (store().certs[cid] || {})[type]; const live = cid === MAIN && type === 'bus';
    if (live) { const v = D().vehicles.slice().sort((a, b) => a.permit < b.permit ? -1 : 1)[0]; r = v ? { expiry: v.permit, ref: v.reg } : null; }
    const days = r ? daysTo(r.expiry) : null; return { campus: cid, type, label: CERTS.find(c => c[0] === type)[1], expiry: r && r.expiry, ref: r && r.ref, asked: (live ? store().askedBus : r && r.asked) || null, live, days, state: !r ? 'Missing' : days < 0 ? 'Expired' : days <= SOON ? 'Due soon' : 'Valid' };
  }
  const compliance = () => campuses().map(c => ({ c, list: CERTS.map(t => cert(c.id, t[0])) }));
  const certsDue = () => compliance().flatMap(x => x.list).filter(x => x.state !== 'Valid').sort((a, b) => (a.days == null ? -1e4 : a.days) - (b.days == null ? -1e4 : b.days));
  function renew(cid, type, d) { return act(() => { need(everyCampus().some(c => c.id === cid)); const x = cert(cid, type); need(!x.live, 'Bus permits for this campus come from its transport desk.'); need(isDate(d.expiry) && d.expiry > TODAY, 'Choose an expiry date in the future.'); need((d.ref || '').trim(), 'Enter the certificate number.'); const c = store().certs; (c[cid] = c[cid] || {})[type] = { expiry: d.expiry, ref: d.ref.trim() }; SIS.audit('Updated certificate', x.label, { campus: cid, old: x.expiry, now: d.expiry }); }); }
  function askRenewal(cid, type) {
    return act(() => { need(everyCampus().some(c => c.id === cid)); const x = cert(cid, type); need(x.state !== 'Valid', 'This certificate is not due yet.'); const open = x.asked && store().circulars.find(c => c.id === x.asked); need(!open || open.withdrawn || open.done[cid], 'The campus already has an open task for this.');
      const due = [addDays(TODAY, 14), x.expiry && x.expiry > TODAY ? x.expiry : addDays(TODAY, 7)].sort()[0], c = post({ kind: 'Task', title: 'Renew: ' + x.label, body: x.expiry ? `${x.live ? 'The permit for ' + x.ref : 'Certificate ' + x.ref} ${x.days < 0 ? 'expired' : 'expires'} on ${UI.fmtDate(x.expiry)}. Renew it and send the new number and date.` : 'Head office has no record of this certificate. Send its number and expiry date.', due, campuses: [cid] });
      if (x.live) store().askedBus = c.id; else { const r = store().certs; if ((r[cid] || {})[type]) r[cid][type].asked = c.id; } SIS.audit('Asked for renewal', x.label, { campus: cid }); return c; });
  }

  /* ------------------------------ 7. Staffing ------------------------------ */
  // Knowledge Park's staff moves live with its HR records, so they also show under Finance & HR
  const moves = () => D().staffTransfers.map(t => Object.assign({}, t, { live: true, name: (X.staffById[t.staffId] || { name: t.staffId }).name, designation: (X.staffById[t.staffId] || {}).designation || '' })).concat(store().moves).sort((a, b) => a.date < b.date ? -1 : 1);
  const teachers = cid => Principal.staffOf(cid).filter(s => s.type === 'Teaching'), planned = m => ['Pending', 'Approved'].includes(m.status);
  const movable = cid => { const l = moves().filter(planned).map(m => m.staffId); return teachers(cid).filter(t => !l.includes(t.id)); };
  function staffing() {
    const l = moves().filter(m => m.status === 'Approved'), isTeacher = m => !m.live || (X.staffById[m.staffId] || {}).type === 'Teaching';
    return campuses().map(c => { const have = teachers(c.id).length, sections = SIS.sectionsOf(c.id).length, want = Math.ceil(sections * store().norm), into = l.filter(m => m.to === c.id && isTeacher(m)).length, out = l.filter(m => m.from === c.id && isTeacher(m)).length; return { c, sections, have, want, gap: have - want, into, out, after: have + into - out - want, openings: c.id === MAIN ? D().openings.filter(o => o.status === 'Open' && o.dept === 'Teaching').length : 0 }; });
  }
  function setNorm(n) { return act(() => { need(n >= 0.5 && n <= 3, 'Enter a number from 0.5 to 3.'); SIS.audit('Changed staffing rule', 'Teachers for each section', { old: store().norm, now: n }); store().norm = n; }); }
  function moveStaff(d) {
    return act(() => { need(everyCampus().some(c => c.id === d.to) && everyCampus().some(c => c.id === d.from), 'Choose both campuses.'); need(d.from !== d.to, 'Choose a different campus.'); const t = movable(d.from).find(x => x.id === d.staffId); need(t, 'Choose a teacher who is not already moving.'); need(isDate(d.date) && d.date >= TODAY, 'Choose a start date from today onwards.'); const reason = (d.reason || '').trim(); need(reason, 'Enter a reason.');
      const m = { staffId: t.id, from: d.from, to: d.to, date: d.date, reason, status: 'Approved' }; if (d.from === MAIN) { D().staffTransfers.unshift(Object.assign({ id: ERP.nextId('ST') }, m)); ERP.log(`${t.name} will move to ${SIS.campusLabel(d.to)}`, 'Head office'); } else store().moves.unshift(Object.assign({ id: nid('SM'), name: t.name, designation: t.designation }, m));
      tellMove(m, t.name); SIS.audit('Moved staff', t.name, { campus: d.from, old: SIS.campusLabel(d.from), now: SIS.campusLabel(d.to), reason }); return t; });
  }
  const tellMove = (m, name) => { if (m.from === MAIN || m.to === MAIN) bell(MAIN, `${name} moves from ${SIS.campusLabel(m.from)} to ${SIS.campusLabel(m.to)} on ${UI.fmtDate(m.date)}`); };
  const moveRow = id => D().staffTransfers.find(t => t.id === id) || store().moves.find(t => t.id === id);
  function decideMove(id, ok) { return act(() => { const m = moveRow(id); need(m && m.status === 'Pending', 'This move has already been decided.'); m.status = ok ? 'Approved' : 'Rejected'; const name = moves().find(x => x.id === id).name; if (ok) tellMove(m, name); SIS.audit((ok ? 'Approved' : 'Rejected') + ' staff move', name, { campus: m.from }); }); }
  function cancelMove(id) { return act(() => { const m = moveRow(id); need(m && m.status === 'Approved' && m.date > TODAY, 'Only a move that has not started can be cancelled.'); m.status = 'Cancelled'; const name = moves().find(x => x.id === id).name; if (m.from === MAIN || m.to === MAIN) bell(MAIN, `The move of ${name} is cancelled`); SIS.audit('Cancelled staff move', name, { campus: m.from }); }); }

  /* ------------------------------ 8. Purchasing ------------------------------ */
  const item = id => D().items.find(i => i.id === id) || null, vendor = id => X.vendors.find(v => v.id === id) || { id, name: id };
  // What a campus needs. Knowledge Park: low stock that is not already on one of its own orders or an open group order.
  function needsOf(cid) {
    if (cid !== MAIN) return store().needs[cid] || {};
    const taken = new Set(D().purchaseOrders.filter(p => ['Draft', 'Pending approval', 'Approved'].includes(p.status)).flatMap(p => p.lines.map(l => l[0])).concat(store().groupOrders.filter(o => o.status === 'Ordered').flatMap(o => o.lines.filter(l => l.by[MAIN]).map(l => l.item))));
    return Object.fromEntries(D().items.filter(i => i.stock <= i.reorder && !taken.has(i.id)).map(i => [i.id, Math.max(i.reorder * 2 - i.stock, i.reorder)]));
  }
  const priceList = () => Object.entries(store().prices).filter(([id]) => item(id)).map(([id, p]) => ({ item: item(id), vendor: vendor(p.vendor), price: p.price }));
  function demand() {
    const l = campuses().map(c => [c.id, needsOf(c.id)]);
    return priceList().map(p => { const by = Object.fromEntries(l.filter(x => x[1][p.item.id]).map(x => [x[0], x[1][p.item.id]])), qty = sum(Object.values(by), x => x); return Object.assign(p, { by, qty, amount: qty * p.price, saving: qty * (p.item.cost - p.price) }); }).filter(x => x.qty);
  }
  const orderTotal = o => Math.round(sum(o.lines, l => sum(Object.values(l.by), x => x) * l.price) * GST);
  function placeOrder(vid) {
    return act(() => { const l = demand().filter(x => x.vendor.id === vid); need(l.length, 'Nothing is needed from this supplier.'); const st = store(), o = { id: nid('GPO'), vendor: vid, at: TODAY, status: 'Ordered', lines: l.map(x => ({ item: x.item.id, price: x.price, by: x.by })) };
      o.lines.forEach(x => Object.keys(x.by).forEach(c => { if (c !== MAIN) delete st.needs[c][x.item]; })); st.groupOrders.unshift(o); if (o.lines.some(x => x.by[MAIN])) bell(MAIN, `Head office ordered supplies for your campus: ${o.id} from ${vendor(vid).name}`); SIS.audit('Placed group order', o.id + ' · ' + vendor(vid).name, { now: ERP.money(orderTotal(o)) }); return o; });
  }
  const openOrder = id => { const o = store().groupOrders.find(x => x.id === id); need(o && o.status === 'Ordered', 'This order is already closed.'); return o; };
  // Knowledge Park's share goes into its stock and its books, the same way its own orders do
  function deliverOrder(id) {
    return act(() => { const o = openOrder(id), l = o.lines.filter(x => x.by[MAIN] && item(x.item)); o.status = 'Delivered'; o.closed = TODAY;
      l.forEach(x => { item(x.item).stock += x.by[MAIN]; D().stockMoves.unshift({ date: TODAY, item: x.item, qty: x.by[MAIN], to: 'Received · ' + id, by: 'Head office' }); }); if (l.length) { ERP.addVoucher('Journal', '5006', '2002', sum(l, x => x.by[MAIN] * x.price) * GST, `Vendor bill · ${vendor(o.vendor).name} · ${id}`); ERP.log(`${id} received`, 'Purchasing'); }
      SIS.audit('Received group order', id); return o; });
  }
  function cancelOrder(id) { return act(() => { const o = openOrder(id), n = store().needs; o.status = 'Cancelled'; o.closed = TODAY; o.lines.forEach(x => Object.entries(x.by).forEach(([c, q]) => { if (c !== MAIN) { n[c] = n[c] || {}; n[c][x.item] = (n[c][x.item] || 0) + q; } })); if (o.lines.some(x => x.by[MAIN])) bell(MAIN, `Group order ${id} is cancelled`); SIS.audit('Cancelled group order', id); }); }
  function setPrice(id, d) { return act(() => { need(item(id), 'Choose an item.'); need(X.vendors.some(v => v.id === d.vendor), 'Choose a supplier.'); need(d.price > 0, 'Enter the agreed price.'); const old = store().prices[id]; store().prices[id] = { vendor: d.vendor, price: d.price }; SIS.audit('Set group price', item(id).name, { old: old && old.price, now: d.price }); }); }
  function dropPrice(id) { return act(() => { need(store().prices[id], 'This item is not on the list.'); delete store().prices[id]; SIS.audit('Removed group price', item(id).name); }); }
  const groupOrders = () => store().groupOrders.filter(o => o.lines.some(l => Object.keys(l.by).some(inView)));

  /* ------------------------------ What needs attention ------------------------------ */
  function waiting() { return { approvals: approvals().length, tasks: circulars().filter(c => !c.withdrawn && receipts(c).some(r => r.late && inView(r.campus))).length, behind: campuses().filter(c => alerts(c.id).length).length, certs: certsDue().length, moves: moves().filter(m => m.status === 'Pending' && (inView(m.from) || inView(m.to))).length }; }

  window.GroupAdmin = { NEXT, CERTS, SOON, EVENT_TYPES, start: store, isHead, campuses, everyCampus, waiting,
    approvals, decide, decisions, setPoLimit, poLimit: () => store().poLimit, limitGap, refundLimit, refundNeedsHead, setRefundLimit, seniorPosts, capOf, needsHead, isForwarded, forwardOrder, holds, concessionHeld, budgetEffect, REQUEST_TYPES, spendAccounts, ask, myRequests, cancelRequest,
    feePlan, saveFees, setCap, publishFees, published, versions, feeVersion, AUDIENCE, TASK_TO, sentTo, people, recipients, send, circulars, receipts, pending, remind, withdraw, inbox, markRead, markDone, campusDecisions, campusEvents, myCampus,
    budgetMap, targets, progress, alerts, setTargets, calendar, saveEvent, removeEvent, cert, compliance, certsDue, renew, askRenewal,
    staffing, moves, movable, setNorm, norm: () => store().norm, moveStaff, decideMove, cancelMove, vendor, item, priceList, demand, orderTotal, placeOrder, deliverOrder, cancelOrder, setPrice, dropPrice, groupOrders };
})();
