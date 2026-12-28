/* =========================================================================
   Head office: messages to parents, complaints, inspections, the admissions
   forecast and the list of what needs attention. No DOM code lives here.
   Data is kept in state.headOffice, next to that of js/group/core.js.
   Message delivery is simulated. Complaints and inspections start with samples,
   and parents' requests at Knowledge Park are read live from its support desk.
   ========================================================================= */
(function () {
  'use strict';
  const { MAIN, YEAR, TODAY, addDays } = SIS, H = GroupAdmin, M = GroupModules, P = Principal, S = () => State.get();
  const sum = (l, f) => l.reduce((n, x) => n + (f(x) || 0), 0), pct = (a, b) => b ? Math.round(a / b * 100) : null, days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5), plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
  const need = (ok, m) => { if (!ok) throw new SIS.SisError(m || 'You do not have permission to do this.'); };
  const act = fn => SIS.tx(() => { need(H.isHead()); return fn(); });
  const nid = p => p + '-' + (++H.start().seq), me = () => S().session.userId, text = v => String(v || '').trim(), isDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !isNaN(Date.parse(d));
  const part = (key, seed) => { const st = H.start(); return st[key] || (st[key] = seed()); };
  const inView = cid => H.campuses().some(c => c.id === cid), active = cid => H.everyCampus().some(c => c.id === cid);
  const checkCampuses = l => { l = [...new Set(l || [])]; need(l.length, 'Choose at least one campus.'); need(l.every(active), 'Choose active campuses only.'); return l; };
  const taskFor = (id, cid) => { const c = id && H.start().circulars.find(x => x.id === id); return c && !c.withdrawn ? { id: c.id, due: c.due, done: c.done[cid] || null } : null; };
  const STAFF = ['principal', 'office']; // who gets the tasks and circulars sent from these pages

  /* ------------------------------ 1. Messages to parents ------------------------------ */
  const CHANNELS = ['WhatsApp', 'SMS', 'Parent app'];
  const AUDIENCES = [['all', 'All parents'], ['due', 'Parents who owe fees'], ['absent', 'Parents of students absent today'], ['board', 'Parents of Class X and XII'], ['invite', 'Parents not on the parent app']];
  const audienceName = id => (AUDIENCES.find(a => a[0] === id) || AUDIENCES[0])[1];
  const seedMessages = () => ({
    templates: [
      { id: 'TP-1', name: 'Absent today', title: 'Attendance', body: 'Dear parent, {child} of Class {class} is absent from {school} today. Please reply with the reason.' },
      { id: 'TP-2', name: 'Fee reminder', title: 'Fee reminder', body: 'Dear parent, {amount} is due for {child}, Class {class}. Please pay in the parent app or at the school office.' },
      { id: 'TP-3', name: 'Board exam dates', title: 'Board exam preparation', body: 'Dear parent, pre-board exams for {child}, Class {class}, start on 11 January 2027. The date sheet is in the parent app.' },
      { id: 'TP-4', name: 'Join the parent app', title: 'Join the parent app', body: 'Dear parent, see attendance, marks and fees for {child} in the {school} parent app. Ask the school office for your invitation.' },
      { id: 'TP-5', name: 'Holiday notice', title: 'Winter break', body: 'Dear parent, {school} is closed for the winter break and reopens on 4 January 2027.' }],
    rules: [
      { id: 'AL-1', name: 'Student absent', when: 'Every school day at 10:30', audience: 'absent', template: 'TP-1', channel: 'WhatsApp', on: true, last: null },
      { id: 'AL-2', name: 'Fees overdue', when: 'Every Monday', audience: 'due', template: 'TP-2', channel: 'WhatsApp', on: true, last: null },
      { id: 'AL-3', name: 'Board exam dates', when: 'Four weeks before the exam', audience: 'board', template: 'TP-3', channel: 'WhatsApp', on: true, last: null },
      { id: 'AL-4', name: 'Parent app invitation', when: 'First day of the month', audience: 'invite', template: 'TP-4', channel: 'SMS', on: false, last: null }]
  });
  const centre = () => { const c = part('messaging', seedMessages); if (!c.started) { c.started = true; [['MH-1', 'Winter break', 'TP-5', 'WhatsApp', 'all', '2026-12-10'], ['MH-2', 'Fee reminder', 'TP-2', 'WhatsApp', 'due', '2026-12-07'], ['MH-3', 'Join the parent app', 'TP-4', 'SMS', 'invite', '2026-12-01']].reverse().forEach(([id, title, tp, channel, audience, at]) => { const to = H.everyCampus().map(x => x.id); M.messages().push(record({ id, title, body: c.templates.find(t => t.id === tp).body, channel, audience, campuses: to, at, by: 'U01' }, recipients(audience, to, channel))); }); M.messages().sort((a, b) => a.at < b.at ? 1 : a.at > b.at ? -1 : 0); } return c; };
  // One row for each parent. Fee and absence messages are about one child, so they go once for each child.
  function recipients(audience, list, channel) {
    const out = [], seen = new Set(), inApp = channel === 'Parent app';
    list.forEach(cid => {
      const away = audience === 'absent' && new Set(P.attendanceDay(cid, TODAY).filter(r => r.submitted).flatMap(r => [...r.names('A')])), right = audience === 'due' ? 'fees' : 'messages';
      SIS.activeIn([cid]).forEach(e => {
        if (away && !away.has(e.student) || audience === 'board' && !['X', 'XII'].includes(e.grade)) return;
        const owes = audience === 'due' ? SIS.fees(e.student).due : 0; if (audience === 'due' && !(owes > 0)) return;
        let l = SIS.linksOf(e.student).filter(x => x.rights.messages && x.rights[right]).map(x => ({ x, g: SIS.get('guardians', x.guardian) })).filter(x => x.g && (inApp ? x.g.portal === 'Active' : x.g.phone));
        if (audience === 'invite') l = l.filter(x => x.g.portal !== 'Active'); if (!['all', 'invite'].includes(audience)) l = l.sort((a, b) => b.x.primary - a.x.primary).slice(0, 1);
        l.forEach(({ g }) => { if (['all', 'invite'].includes(audience)) { if (seen.has(g.id)) return; seen.add(g.id); } out.push({ g, student: e.student, campus: cid, cls: SIS.classOf(e), owes }); });
      });
    });
    return out;
  }
  const fill = (body, r) => body.replace(/\{(\w+)\}/g, (all, k) => ({ child: () => SIS.get('students', r.student).name, class: () => r.cls, amount: () => UI.inr(r.owes), school: () => SIS.schoolOf(r.campus).name, campus: () => SIS.campusLabel(r.campus) }[k] || (() => all))());
  // Simulated delivery: a few numbers fail on WhatsApp and SMS, and parents read over the following days
  function record(m, to) { const r = DB.seeded([...m.id + m.title].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7) >>> 0), app = m.channel === 'Parent app', failed = app ? 0 : to.filter(() => r() < 0.035).length, delivered = to.length - failed; return Object.assign(m, { families: to.length, delivered, failed, read: m.channel === 'SMS' ? null : Math.round(delivered * (m.at === TODAY ? 0.4 : 0.8) + r() * delivered * 0.08) }); }
  function checkMessage(d) {
    const title = text(d.title), body = text(d.body); need(title && body, 'Enter a title and a message.'); need(CHANNELS.includes(d.channel), 'Choose how to send it.'); need(AUDIENCES.some(a => a[0] === d.audience), 'Choose who gets it.');
    const bad = (body.match(/\{\w+\}/g) || []).find(x => !['{child}', '{class}', '{amount}', '{school}', '{campus}'].includes(x)); need(!bad, bad + ' is not a field you can use.'); need(!body.includes('{amount}') || d.audience === 'due', '{amount} works only for parents who owe fees.'); need(!(d.audience === 'invite' && d.channel === 'Parent app'), 'These parents are not on the parent app. Choose WhatsApp or SMS.'); return { title, body };
  }
  function sendMessage(d) {
    return act(() => {
      centre(); const { title, body } = checkMessage(d), campuses = checkCampuses(d.campuses), to = recipients(d.audience, campuses, d.channel); need(to.length, 'No parent matches this choice.');
      need(!M.messages().some(m => m.at === TODAY && m.title === title && m.body === body && m.audience === d.audience && m.campuses.some(c => campuses.includes(c))), 'This message has already been sent today.');
      const m = record({ id: nid('PM'), title, body, channel: d.channel, audience: d.audience, campuses, at: TODAY, by: me(), rule: d.rule || undefined }, to); M.messages().unshift(m);
      // A message to everyone also goes on Knowledge Park's Announcements page, which has no fields to fill for one child
      if (d.audience === 'all' && campuses.includes(MAIN) && !/\{(child|class)\}/.test(body)) S().newAnnouncements.unshift({ id: UI.uid('AN'), title, body: fill(body, { campus: MAIN }), category: 'General', audience: 'Parents', author: SIS.userName(m.by), role: 'Group Admin', isNew: true, date: TODAY, pinned: false });
      SIS.audit('Sent message to parents', `${title} · ${d.channel} · ${audienceName(d.audience)} · ${campuses.map(SIS.campusLabel).join(', ')}`); return m;
    });
  }
  function resend(id) { return act(() => { const m = M.messages().find(x => x.id === id); need(m && m.channel === 'WhatsApp' && m.failed > 0, 'Nothing is left to resend.'); const n = m.failed; m.bySms = n; m.delivered += n; m.failed = 0; SIS.audit('Resent message by SMS', m.title + ' · ' + plural(n, 'parent')); return n; }); }
  const messages = () => { centre(); return M.messages().filter(m => m.campuses.some(inView)); };
  const ruleOf = id => { const r = centre().rules.find(x => x.id === id); need(r, 'This alert has been removed.'); return r; }, templateOf = id => centre().templates.find(t => t.id === id);
  function saveRule(id, d) { return act(() => { const r = ruleOf(id); need(CHANNELS.includes(d.channel) && !(r.audience === 'invite' && d.channel === 'Parent app'), 'Choose WhatsApp or SMS for this alert.'); const t = templateOf(d.template); need(t, 'Choose a template.'); checkMessage({ title: t.title, body: t.body, channel: d.channel, audience: r.audience }); r.channel = d.channel; r.template = d.template; SIS.audit('Changed automatic alert', r.name); }); }
  function toggleRule(id) { return act(() => { const r = ruleOf(id); r.on = !r.on; SIS.audit((r.on ? 'Turned on' : 'Turned off') + ' automatic alert', r.name); return r.on; }); }
  function runRule(id) { return act(() => { const r = ruleOf(id), t = templateOf(r.template); need(r.on, 'Turn this alert on first.'); need(r.last !== TODAY, 'This alert has already been sent today.'); const m = sendMessage({ title: t.title, body: t.body, channel: r.channel, audience: r.audience, campuses: H.campuses().map(c => c.id), rule: r.id }); r.last = TODAY; return m; }); }
  function saveTemplate(d) { return act(() => { const c = centre(), name = text(d.name), title = text(d.title), body = text(d.body); need(name && title && body, 'Enter a name, a title and a message.'); need(!c.templates.some(t => t.id !== d.id && t.name.toLowerCase() === name.toLowerCase()), 'Another template has this name.'); c.rules.filter(r => r.template === d.id).forEach(r => checkMessage({ title, body, channel: r.channel, audience: r.audience })); const t = templateOf(d.id); if (t) Object.assign(t, { name, title, body }); else c.templates.push({ id: nid('TP'), name, title, body }); SIS.audit('Saved message template', name); }); }

  /* ------------------------------ 2. Complaints ------------------------------ */
  const CATEGORIES = { Safety: 2, Transport: 3, 'Staff conduct': 3, Fees: 5, Teaching: 7, Buildings: 7, Other: 7 }, SOURCES = ['WhatsApp', 'Phone', 'Email', 'Visit', 'Parent app'];
  const seedComplaints = () => ({ days: Object.assign({}, CATEGORIES), list: [
    ['C13', 'Parent', 'Mrs. Lakshmi Prasad', 'Phone', 'Safety', 'Gate left open during dismissal', 'The side gate was open and unattended at 3:20 pm on two days.', 5, 'New'],
    ['C31', 'Parent', 'Mr. Harish Gowda', 'WhatsApp', 'Transport', 'Bus overcrowded on Route 2', 'Children are standing on the morning trip.', 6, 'In progress'],
    ['C22', 'Parent', 'Mr. Irfan Pasha', 'Email', 'Fees', 'Charged twice for the third quarter', 'Two payments were taken on 2 December. The office asked me to wait.', 10, 'In progress'],
    ['C12', 'Parent', 'Mrs. Reena Thomas', 'WhatsApp', 'Teaching', 'No Physics teacher for three weeks', 'Class IX has had free periods since the teacher left.', 9, 'New'],
    ['C21', 'Staff', 'Teaching staff', 'Email', 'Buildings', 'Staff room has no drinking water', 'The purifier has not worked since last week.', 4, 'In progress'],
    ['C12', 'Parent', 'Mr. Naveen Reddy', 'Parent app', 'Transport', 'Bus arrives 25 minutes late', 'Route 3 has been late every day this week.', 2, 'New'],
    ['C22', 'Student', 'Student council', 'Visit', 'Buildings', 'Broken basketball hoop', 'The hoop on the main court came loose.', 3, 'New'],
    ['C21', 'Parent', 'Mrs. Farida Khan', 'Phone', 'Fees', 'Receipt not received', 'Paid at the counter on 1 December.', 12, 'Resolved', 9, 'Receipt sent again by email and checked with the parent.'],
    ['C13', 'Parent', 'Mr. Suresh Babu', 'WhatsApp', 'Transport', 'Driver using a phone', 'Seen on the evening trip on 27 November.', 15, 'Resolved', 13, 'Driver taken off the route and retrained.'],
    ['C31', 'Parent', 'Mrs. Pushpa Raj', 'Visit', 'Teaching', 'Homework load in Class V', 'More than two hours every evening.', 20, 'Resolved', 11, 'Homework timetable changed after a meeting with parents.']
  ].map(([campus, who, from, source, category, title, detail, ago, status, doneAgo, note], i) => ({ id: 'CP-' + (i + 1), campus, who, from, source, category, title, detail, at: addDays(TODAY, -ago), status, closed: status === 'Resolved' ? addDays(TODAY, -doneAgo) : null, log: status === 'Resolved' ? [{ at: addDays(TODAY, -doneAgo), by: 'U01', text: note }] : [] })) });
  const desk = () => part('complaints', seedComplaints);
  function detail(c) { const open = c.status !== 'Resolved', limit = c.live ? 2 : desk().days[c.category], due = addDays(c.at, limit), late = open && due < TODAY; return Object.assign({}, c, { open, due, late, lateBy: late ? days(due, TODAY) : 0, took: c.closed ? days(c.at, c.closed) : null, inTime: c.closed ? c.closed <= due : null, taskState: taskFor(c.task, c.campus) }); }
  // Parents' requests at Knowledge Park stay with its support desk. Head office reads them there.
  const fromDesk = () => inView(MAIN) && window.Support ? Support.allTickets().filter(t => t.role === 'parent').map(t => ({ id: t.id, live: true, campus: MAIN, who: 'Parent', from: t.requester, source: 'Parent app', category: t.cat, title: t.title, detail: (t.msgs[0] || {}).text || '', at: t.created.slice(0, 10), status: ['Resolved', 'Closed'].includes(t.status) ? 'Resolved' : t.msgs.some(m => m.from === 'staff') ? 'In progress' : 'New', closed: ['Resolved', 'Closed'].includes(t.status) ? t.updated.slice(0, 10) : null, log: [] })) : [];
  const complaints = () => desk().list.filter(c => inView(c.campus)).concat(fromDesk()).map(detail).sort((a, b) => b.open - a.open || b.lateBy - a.lateBy || (a.due < b.due ? -1 : 1));
  const mine = id => { const c = desk().list.find(x => x.id === id); need(c, 'This complaint is handled at the campus support desk.'); return c; }, log = (c, t) => c.log.unshift({ at: TODAY, by: me(), text: t });
  function addComplaint(d) { return act(() => { const title = text(d.title), from = text(d.from), body = text(d.detail); need(active(d.campus), 'Choose a campus.'); need(desk().days[d.category], 'Choose a category.'); need(['Parent', 'Student', 'Staff'].includes(d.who) && SOURCES.includes(d.source), 'Choose who complained and how.'); need(from && title && body, 'Enter who complained, the subject and what happened.'); const c = { id: nid('CP'), campus: d.campus, who: d.who, from, source: d.source, category: d.category, title, detail: body, at: TODAY, status: 'New', closed: null, log: [] }; desk().list.unshift(c); SIS.audit('Logged complaint', title, { campus: c.campus }); return c; }); }
  function askCampus(id, note) { return act(() => { const c = mine(id), t = taskFor(c.task, c.campus); need(c.status !== 'Resolved', 'This complaint is closed.'); need(!t || t.done, 'The campus already has an open task for this.'); const due = [addDays(TODAY, 2), detail(c).due].sort()[1], k = H.send({ kind: 'Task', to: STAFF, title: 'Complaint: ' + c.title, body: `${c.detail}\n\n${text(note) || 'Please settle this and reply with what was done.'}`, due, campuses: [c.campus] }); c.task = k.id; c.status = 'In progress'; log(c, 'Asked the campus to settle this by ' + UI.fmtDate(due, 'short')); return k; }); }
  function addNote(id, note) { return act(() => { const c = mine(id); need(text(note), 'Enter a note.'); log(c, text(note)); if (c.status === 'New') c.status = 'In progress'; SIS.audit('Added note to complaint', c.title, { campus: c.campus }); }); }
  function resolveComplaint(id, note) { return act(() => { const c = mine(id); need(c.status !== 'Resolved', 'This complaint is already closed.'); need(text(note), 'Say how it was settled.'); c.status = 'Resolved'; c.closed = TODAY; log(c, text(note)); SIS.audit('Closed complaint', c.title, { campus: c.campus }); }); }
  function reopenComplaint(id, reason) { return act(() => { const c = mine(id); need(c.status === 'Resolved', 'This complaint is still open.'); need(text(reason), 'Enter a reason.'); c.status = 'In progress'; c.closed = null; log(c, 'Opened again: ' + text(reason)); SIS.audit('Opened complaint again', c.title, { campus: c.campus, reason: text(reason) }); }); }
  function setDeadlines(d) { return act(() => { const k = Object.keys(CATEGORIES); k.forEach(x => need(Number.isInteger(d[x]) && d[x] >= 1 && d[x] <= 30, `Enter 1 to 30 days for ${x}.`)); k.forEach(x => { desk().days[x] = d[x]; }); SIS.audit('Changed complaint deadlines', k.map(x => x + ' ' + d[x]).join(', ')); }); }

  /* ------------------------------ 3. Inspections ------------------------------ */
  const CHECKS = [
    ['Safety', ['Fire extinguishers checked and in date', 'Exits clear and marked', 'Gates staffed at arrival and dismissal', 'CCTV working at all entrances']],
    ['Teaching', ['Lesson plans up to date', 'Lessons observed this term', 'Homework marked within a week', 'Syllabus on schedule']],
    ['Buildings', ['Washrooms clean and stocked', 'Drinking water tested', 'Classrooms in good repair', 'Laboratories safe and equipped']],
    ['Records', ['Registers completed every day', 'Student files complete', 'Staff police checks on file', 'Fee receipts match the ledger']],
    ['Student care', ['Counsellor available', 'Child protection committee meets', 'First-aid room stocked', 'Parents’ complaints answered in time']]
  ], ITEMS = CHECKS.flatMap(([area, l]) => l.map(label => ({ area, label })));
  const makeFindings = (answers, date) => answers.map((v, i) => v === 2 ? null : { item: i, value: v, due: addDays(date, ITEMS[i].area === 'Safety' ? 7 : 30), fixed: null }).filter(Boolean);
  const seedInspections = () => { const l = [], add = (campus, ago, by, quality) => { const r = DB.seeded(+campus.slice(1) * 97 + ago), answers = ITEMS.map(() => { const x = r(); return x < quality ? 2 : x < quality + (1 - quality) * 0.7 ? 1 : 0; }), date = addDays(TODAY, -ago); l.push({ id: 'IN-' + (l.length + 1), campus, date, by, status: 'Done', answers, findings: makeFindings(answers, date).map(f => ago > 100 ? Object.assign(f, { fixed: { at: addDays(date, 25), note: 'Checked at the next visit' } }) : f) }); };
    add('C11', 215, 'Ms. Revathi Shenoy', 0.72); add('C11', 34, 'Ms. Revathi Shenoy', 0.86); add('C12', 200, 'Ms. Revathi Shenoy', 0.66); add('C12', 26, 'Ms. Revathi Shenoy', 0.74); add('C13', 48, 'Dr. Ananth Bhat', 0.5); add('C21', 190, 'Mr. Thomas Kurian', 0.7); add('C21', 19, 'Mr. Thomas Kurian', 0.8); add('C22', 226, 'Mr. Thomas Kurian', 0.62); add('C31', 40, 'Mrs. Girija Gowda', 0.68);
    l.push({ id: 'IN-20', campus: 'C22', date: addDays(TODAY, 8), by: 'Mr. Thomas Kurian', status: 'Planned', answers: [], findings: [] }); return { every: 180, list: l }; };
  const book = () => part('inspections', seedInspections), scoreOf = (answers, area) => { const l = answers.filter((v, i) => !area || ITEMS[i].area === area); return pct(sum(l, v => v), l.length * 2); }, gradeOf = s => s == null ? '—' : s >= 85 ? 'A' : s >= 70 ? 'B' : 'C';
  const inspections = cid => book().list.filter(x => x.status === 'Done' && (cid ? x.campus === cid : inView(x.campus))).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
  function quality(cid) { const l = inspections(cid), x = l[0] || null, prev = l[1] || null, score = x ? scoreOf(x.answers) : null, next = book().list.filter(i => i.campus === cid && i.status === 'Planned').sort((a, b) => a.date < b.date ? -1 : 1)[0] || null, open = x ? x.findings.filter(f => !f.fixed) : []; return { last: x, prev, score, grade: gradeOf(score), change: prev ? score - scoreOf(prev.answers) : null, areas: CHECKS.map(c => x ? scoreOf(x.answers, c[0]) : null), open, lateFindings: open.filter(f => f.due < TODAY), next, overdue: !x || addDays(x.date, book().every) < TODAY, task: x ? taskFor(x.task, cid) : null }; }
  const inspection = id => { const x = book().list.find(i => i.id === id); need(x, 'This inspection has been removed.'); return x; };
  function planInspection(d) { return act(() => { need(active(d.campus), 'Choose a campus.'); need(isDate(d.date) && d.date >= TODAY, 'Choose a date from today onwards.'); need(text(d.by), 'Enter who will inspect.'); need(!book().list.some(i => i.campus === d.campus && i.status === 'Planned'), 'This campus already has an inspection planned.'); const x = { id: nid('IN'), campus: d.campus, date: d.date, by: text(d.by), status: 'Planned', answers: [], findings: [] }; book().list.push(x); if (d.tell) H.send({ kind: 'Circular', to: STAFF, title: 'Inspection on ' + UI.fmtDate(d.date), body: `${x.by} will inspect the campus. Please keep safety, teaching, building, staff and student records ready.`, campuses: [d.campus] }); SIS.audit('Planned inspection', SIS.campusLabel(d.campus) + ' · ' + d.date, { campus: d.campus }); return x; }); }
  function cancelInspection(id) { return act(() => { const x = inspection(id); need(x.status === 'Planned', 'This inspection has been done.'); book().list = book().list.filter(i => i !== x); SIS.audit('Cancelled inspection', SIS.campusLabel(x.campus) + ' · ' + x.date, { campus: x.campus }); }); }
  function recordInspection(d) { return act(() => { need(active(d.campus), 'Choose a campus.'); need(isDate(d.date) && d.date <= TODAY, 'Choose a date up to today.'); need(text(d.by), 'Enter who inspected.'); need(d.answers && d.answers.length === ITEMS.length && d.answers.every(v => [0, 1, 2].includes(v)), 'Answer every check.'); const last = inspections(d.campus)[0]; need(!last || last.date < d.date, 'A later inspection is already recorded for this campus.'); const x = { id: nid('IN'), campus: d.campus, date: d.date, by: text(d.by), status: 'Done', answers: d.answers.slice(), findings: makeFindings(d.answers, d.date) }; book().list = book().list.filter(i => !(i.campus === d.campus && i.status === 'Planned')).concat(x); SIS.audit('Recorded inspection', SIS.campusLabel(d.campus) + ' · ' + scoreOf(x.answers) + '%', { campus: d.campus }); return x; }); }
  function sendFindings(id) { return act(() => { const x = inspection(id), open = x.findings.filter(f => !f.fixed), t = taskFor(x.task, x.campus); need(open.length, 'Nothing is left to fix.'); need(!t || t.done, 'The campus already has an open task for this.'); const due = [addDays(TODAY, 7), open.map(f => f.due).sort()[0]].sort()[1]; const k = H.send({ kind: 'Task', to: STAFF, title: 'Fix inspection findings', body: open.map(f => `${ITEMS[f.item].area}: ${ITEMS[f.item].label} (${f.value ? 'partly met' : 'not met'})`).join('\n') + '\n\nPlease reply with what was fixed.', due, campuses: [x.campus] }); x.task = k.id; return k; }); }
  function fixFinding(id, item, note) { return act(() => { const x = inspection(id), f = x.findings.find(y => y.item === item); need(f && !f.fixed, 'This has already been fixed.'); need(text(note), 'Say what was fixed.'); f.fixed = { at: TODAY, note: text(note) }; SIS.audit('Closed inspection finding', ITEMS[item].label, { campus: x.campus }); }); }

  /* ------------------------------ 4. Admissions forecast ------------------------------ */
  const ASSUME = { more: 400, apply: 60, join: 70, leave: 4 }, ORDER = DB.grades.map(g => g.id), EARLY = ['Enquiry', 'Campus visit'];
  const assumptions = () => Object.assign({}, ASSUME, H.start().forecast || {});
  function setAssumptions(d) { return act(() => { [['more', 'more enquiries', 500], ['apply', 'enquiries that apply', 100], ['join', 'applicants who join', 100], ['leave', 'students who leave', 50]].forEach(([k, l, max]) => need(d[k] >= 0 && d[k] <= max, `Enter ${l} from 0 to ${max}.`)); H.start().forecast = { more: d.more, apply: d.apply, join: d.join, leave: d.leave }; SIS.audit('Changed forecast assumptions', H.NEXT); }); }
  const resetAssumptions = () => act(() => { delete H.start().forecast; });
  /* For each class: students moving up, then new students up to the free seats. Seats stay as they are this year.
     Each step is worked out in fractions and rounded once, so the class rows add up to the campus totals. */
  function forecast(cid) {
    const a = assumptions(), sid = SIS.campus(cid).school, rates = H.feePlan(sid).rates, now = H.feePlan(sid).now, seats = {}, count = {}, enq = {}, apps = {};
    SIS.sectionsOf(cid).forEach(s => { seats[s.grade] = (seats[s.grade] || 0) + s.capacity; }); SIS.activeIn([cid]).forEach(e => { count[e.grade] = (count[e.grade] || 0) + 1; });
    const leads = M.service(cid).enquiries.filter(e => e.stage !== 'Lost'); leads.forEach(e => { const g = enq[e.grade] = enq[e.grade] || { all: 0, early: 0, late: 0, paid: 0 }; g.all++; g[e.stage === 'Fee paid' ? 'paid' : EARLY.includes(e.stage) ? 'early' : 'late']++; });
    SIS.all('apps', x => x.campus === cid && SIS.APP_OPEN.includes(x.stage)).forEach(x => { apps[x.grade] = (apps[x.grade] || 0) + 1; });
    const list = ORDER.filter(g => seats[g] || count[g]), moving = g => { const from = ORDER[ORDER.indexOf(g) - 1]; return seats[g] && from && count[from] ? Math.round(count[from] * (1 - a.leave / 100)) : 0; }, roomIn = g => Math.max(0, (seats[g] || 0) - moving(g)), rooms = sum(list, roomIn), all = sum(Object.values(enq), e => e.all); // enquiries still to come are spread by free seats
    const rows = list.map(g => {
      const e = enq[g] || { all: 0, early: 0, late: 0, paid: 0 }, cap = seats[g] || 0, back = moving(g), room = roomIn(g), future = room && rooms ? all * a.more / 100 * room / rooms : 0, applied = e.paid + e.late + (e.early + future) * a.apply / 100 + (apps[g] || 0), want = Math.round(e.paid + (applied - e.paid) * a.join / 100), fresh = Math.min(want, room), r = rates[g] || { yearly: 0 };
      return { grade: g, now: count[g] || 0, back, enquiries: e.all, expected: Math.round(e.all + future), applied: Math.round(applied), want, fresh, turned: want - fresh, seats: cap, total: back + fresh, free: Math.max(0, cap - back - fresh), over: Math.max(0, back - cap), income: (back + fresh) * r.yearly, incomeNow: (count[g] || 0) * (now[g] || 0) };
    });
    const t = { rows }; ['now', 'back', 'enquiries', 'expected', 'applied', 'want', 'fresh', 'turned', 'seats', 'total', 'free', 'over', 'income', 'incomeNow'].forEach(k => { t[k] = sum(rows, r => r[k]); }); t.leaving = t.now - t.back; return t;
  }

  /* ------------------------------ 5. Student support, in totals ------------------------------ */
  // The Group Admin sees how many students need help, not who they are
  function care(cid) { const l = SIS.activeIn([cid]).map(SIS.flagsFor).filter(f => f.length), r = SIS.all('remedial', x => x.campus === cid && x.status === 'Active'); return { students: l.length, share: pct(l.length, SIS.stats(cid).strength), rules: SIS.RULES.map(x => l.filter(f => f.some(y => y.rule === x[0])).length), waiting: l.filter(f => f.every(y => y.status === 'Open')).length, classes: r.length, helped: new Set(r.flatMap(x => x.members.map(m => m.student))).size }; }

  /* ------------------------------ 6. What needs attention ------------------------------ */
  /* Fixed rules, worst first. Safety and legal problems score 80 or more, then money, results and
     admissions, then routine delays. Within a rule, the bigger the gap, the higher it goes. */
  function attention() {
    const out = [], cs = H.campuses(), money = GroupFin.money, add = (campus, score, area, title, why, go, ask, o) => out.push({ campus, score: Math.round(score), level: score >= 80 ? 'Urgent' : score >= 60 ? 'Important' : 'Watch', area, title, why, go, ask, task: (o && o.task) || title, run: (o && o.run) || null });
    H.compliance().forEach(({ c, list }) => list.filter(x => x.state !== 'Valid').forEach(x => add(c.id, x.state === 'Due soon' ? x.days <= 30 ? 68 : 45 : 95, 'Compliance', x.label + ': ' + { Missing: 'missing', Expired: 'expired', 'Due soon': 'due soon' }[x.state], x.expiry ? `${x.days < 0 ? 'Expired' : 'Expires'} on ${UI.fmtDate(x.expiry)}` : 'Head office has no copy', 'ga-compliance', `Renew the ${x.label.toLowerCase()} and send the new number and date.`, { task: 'Renew: ' + x.label, run: ['cert', x.type] })));
    complaints().filter(c => c.open && (c.late || c.category === 'Safety')).forEach(c => add(c.campus, c.category === 'Safety' ? 92 : Math.min(79, 70 + c.lateBy), 'Complaints', c.title, c.late ? `${c.category} complaint, ${plural(c.lateBy, 'day')} past its deadline` : `Safety complaint, due ${UI.fmtDate(c.due, 'short')}`, 'ga-complaints:' + c.id, c.detail, { task: 'Complaint: ' + c.title, run: [c.live ? 'desk' : 'complaint', c.id] }));
    cs.forEach(c => {
      const p = H.progress(c.id), t = p.targets, b = p.behind, s = SIS.stats(c.id), q = quality(c.id), d = SIS.today([c.id]), safety = q.lateFindings.filter(f => ITEMS[f.item].area === 'Safety'), late = SIS.all('apps', a => a.campus === c.id && SIS.appInfo(a).late).length;
      if (b.budget) add(c.id, Math.min(79, 65 + (p.spend / p.planned - 1) * 100), 'Finance', 'Spending is above plan', `${money(p.spend)} spent against ${money(p.planned)} planned by now`, 'ga-budgets', 'Send a plan to bring spending back within budget.');
      if (b.collection) add(c.id, Math.min(79, 62 + (t.collection - p.collection) / 2), 'Finance', 'Fee collection is below target', `${p.collection}% collected against ${t.collection}%. ${plural(s.dueCount, 'student')} owe ${money(s.due)}`, 'gm-fees', 'Contact the families who owe fees and send a collection plan.');
      if (b.score) add(c.id, Math.min(79, 60 + t.score - p.score), 'Results', 'Results are below target', `Average is ${p.score}% against ${t.score}%`, 'gm-exams', 'Send a plan to improve results in the weakest classes.');
      if (b.admissions) add(c.id, Math.min(75, 50 + (1 - p.admissions / (t.admissions || 1)) * 20), 'Admissions', 'Admissions are behind target', `${p.admissions} joined against a target of ${t.admissions}`, 'ga-forecast', 'Send a plan to follow up open enquiries.');
      const low = SIS.setting('attDay', c.id).value; if (d.pct != null && d.pct < low) add(c.id, d.pct < low - 4 ? 72 : 58, 'Attendance', 'Attendance is low today', `${d.pct}% present`, 'gm-attendance', 'Call the parents of absent students and send the reasons.');
      if (d.pending) add(c.id, 40 + Math.min(15, d.pending), 'Attendance', plural(d.pending, 'register') + ' not submitted', 'Today’s attendance is incomplete', 'gm-attendance', 'Submit today’s attendance registers.', { task: 'Submit today’s attendance registers' });
      if (safety.length) add(c.id, 85, 'Inspections', plural(safety.length, 'safety finding') + ' not fixed', 'Not met: ' + ITEMS[safety[0].item].label + (safety.length > 1 ? ' and ' + (safety.length - 1) + ' more' : ''), 'ga-quality:' + c.id, 'Fix these today: ' + safety.map(f => ITEMS[f.item].label).join('; ') + '.', { task: 'Fix inspection findings', run: ['findings', q.last.id] });
      if (q.overdue) add(c.id, 48, 'Inspections', 'Inspection is overdue', q.last ? 'Last inspected on ' + UI.fmtDate(q.last.date) + (q.next ? '. Planned for ' + UI.fmtDate(q.next.date) : '') : 'Never inspected', 'ga-quality:' + c.id, 'Prepare for an inspection by head office.');
      if (late) add(c.id, 50 + Math.min(9, late), 'Admissions', plural(late, 'application') + ' waiting too long', 'Past the time set in the admissions policy', 'admissions:late=1', 'Clear the applications that have passed their time limit.');
    });
    const slow = window.GroupWorkflow ? GroupWorkflow.late() : [];
    if (slow.length) add(MAIN, 55 + Math.min(20, slow[0].age - slow[0].allowed), 'Approvals', plural(slow.length, 'approval') + ' waiting too long', `Oldest: ${slow[0].title}, ${plural(slow[0].age, 'day')} with ${ERPConnect.DESK_NAME(slow[0].desk)}`, 'ga-workflow:progress', 'Decide the requests that have passed their time limit.');
    return out.map(x => Object.assign(x, { sent: H.start().circulars.find(c => c.kind === 'Task' && !c.withdrawn && c.title === x.task && c.campuses.includes(x.campus) && !c.done[x.campus]) || null })).sort((a, b) => b.score - a.score || (a.campus < b.campus ? -1 : 1));
  }

  window.GroupInsight = { CHANNELS, AUDIENCES, audienceName, centre, recipients, fill, checkMessage, sendMessage, resend, messages, saveRule, toggleRule, runRule, templateOf, saveTemplate,
    CATEGORIES, SOURCES, deadlines: () => desk().days, complaints, addComplaint, askCampus, addNote, resolveComplaint, reopenComplaint, setDeadlines,
    CHECKS, ITEMS, scoreOf, gradeOf, inspections, quality, inspection, planInspection, cancelInspection, recordInspection, sendFindings, fixFinding,
    ASSUME, assumptions, setAssumptions, resetAssumptions, forecast, care, attention };
})();
