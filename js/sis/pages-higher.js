/* =========================================================================
   Change School or College: one page, four steps (get records, apply, confirm seat, move).
   Parent:  "Apply for School or College": find places, save them in order, compare, apply to several, track.
            "Change School or College": the four steps from records to leaving. Records and Recommendations
            open from it. Both work for any child in any class, or a child at another school.
            Parents use both in the School & College portal, which opens on an overview of the family (familyHome).
            They are not in the Parent Portal: a link there opens the School & College portal (parentsAtCollege).
   Student: "My Move" (Class X, Class XII and after Class XII): follow along; agree first at 18 or over.
   Staff:   Admissions Desk (records requests, corrections, leaving, students, report).
            Teachers and the Principal: Recommendation Requests.
   College or school: Overview, Applications Inbox (with records requests), Courses & Seats.
   Public (no sign-in): #/records/<token> for an outside school's office,
            #/application/<token> for a college that is not on the app.
   All rules live in SIS (core.js). These screens only display and call them.
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, avatar, fmtDate, inr, bar, stat, modal, formData, pageHead, empty, dataTable, drawer } = UI;
  const { act, field, input, select, area, kv, table, csv, pc, campusName } = SISUI;
  const HS = SIS.HS, S = () => State.get();

  /* ============================ Shared pieces ============================ */
  const TONE = { 'Not started': '', Draft: '', 'Awaiting verification': 'warn', 'Changes requested': 'bad', 'Re-verification needed': 'warn', Verified: 'good', 'Awaiting student consent': 'warn', Submitted: 'info', 'Under review': 'info', 'Action needed': 'warn', Offer: 'good', Waitlisted: 'violet', 'Not selected': 'bad', 'Seat confirmed': 'good', Joined: 'good', 'Declined by student': '', Withdrawn: '', 'Offer expired': '', 'Seat cancelled': '', Requested: 'warn', Declined: 'bad', Open: 'warn', Valid: 'good', Revoked: 'bad', Given: 'good', Pending: 'warn', Paid: 'good', 'To confirm': 'warn', 'TC issued': 'info', Moved: 'good', Overdue: 'bad', Sent: 'warn', Answered: 'good', Provisional: 'warn', Final: 'good', Refunded: 'teal' };
  const hb = t => `<span class="badge ${TONE[t] || ''}"><span class="bdot"></span>${esc(t)}</span>`;
  const LOCK = `<span class="badge good" title="Comes from the school record. Only the school can change it.">${icon('lock', 'sm')} From school</span>`;
  const CHECKED = `<span class="badge teal" title="The family fills this in. The school checks it against the documents.">${icon('shield', 'sm')} Checked by school</span>`;
  const SELF = `<span class="badge" title="The family fills this in.">${icon('edit', 'sm')} From you</span>`;
  const fromBadge = f => f ? `<span class="badge ${f === 'School' ? 'good' : f === 'DigiLocker' ? 'teal' : ''}">${esc(f === 'You' ? 'From you' : 'From ' + f)}</span>` : '';
  const card = (title, body, extra) => `<div class="card"><div class="card-head"><h3>${title}</h3><div class="row" style="gap:6px">${extra || ''}</div></div>${body}</div>`;
  const college = id => SIS.get('colleges', id), courseName = (c, k) => (SIS.courseOf(c, k) || {}).name || k;
  const unit = c => c.level === 'SCHOOL' ? 'Class' : 'Course';
  const fileName = v => String(v || '').split(/[\\/]/).pop();
  const lastLog = a => (a.log || []).slice(-1)[0];
  const first = n => App.firstName(n);
  const isParent = () => App.role === 'parent';
  const daysLeft = d => Math.round((Date.parse(d) - Date.parse(SIS.TODAY)) / 864e5);
  const ends = d => { const n = daysLeft(d); return n < 0 ? 'ended ' + fmtDate(d) : n === 0 ? 'ends today' : `ends in ${n} day${n > 1 ? 's' : ''} (${fmtDate(d)})`; };
  const hub = () => isParent() ? 'Change School or College' : 'My Move';
  const crumbsTo = label => [[hub(), 'hs-move'], [label, null]];
  const appCrumbs = label => isParent() ? [[APPLY, 'hs-apply:applications'], [label, null]] : crumbsTo(label);
  const offLink = c => c.onPlatform === false ? `<span class="badge" title="This institution does not use the app. It receives a secure link and a PDF with a QR code.">${icon('send', 'sm')} Not on the app</span>` : '';
  const condText = cd => cd ? `Provisional: needs a board result of ${cd.min}% or more · ${cd.status}` : '';
  // The child whose pages are open: the signed-in student, or the parent's selected child
  function subject() {
    if (App.role === 'student') return App.session().userId;
    const f = SIS.hsFamily(); if (!f.length) return null; const k = f.find(x => x.student.id === S().session.childId) || f[0]; return k.student.id;
  }
  const noChild = el => { el.innerHTML = pageHead(hub(), '') + empty('graduation', 'Nothing here yet', isParent() ? 'Add a child who studies at another school, or ask the school for help.' : 'This page opens in Class X and Class XII.'); };
  const pickChild = (sid, page) => { S().session.childId = sid; State.save(); App.refreshChrome(); Nav.go(page || 'hs-move'); };
  // Simulated payment for the application fee and the seat confirmation fee
  function payModal(o) {
    modal({ title: o.title, icon: 'wallet', okText: 'Pay ' + inr(o.amount), body: `<div class="callout info mb">${icon('wallet')}<span><b>${inr(o.amount)}</b> to ${esc(o.payee)}. ${o.note || ''}</span></div>${o.extra || ''}${field('Pay by', select('method', HS.PAY))}<p class="subtle">Simulated payment for the demo. No money moves.</p>`, onOk: m => o.onPay(formData(m)) });
  }
  // Confirm a seat, or switch to it from a seat already confirmed. Waiting lists can be kept open.
  function confirmSeat(a, after) {
    const c = college(a.college), sid = a.student, sf = SIS.seatFee(a.college, a.course), fn = first(SIS.get('students', sid).name), apps = SIS.hsApps(sid), old = apps.find(x => x.status === 'Seat confirmed');
    const others = apps.filter(x => x.id !== a.id && HS.ACTIVE.includes(x.status)), wait = others.filter(x => x.status === 'Waitlisted'), gone = others.filter(x => x.status !== 'Waitlisted'), rf = old ? SIS.hsRefund(old) : null, cd = a.decision && a.decision.condition;
    const extra = (old ? `<div class="callout warn mb">${icon('swap', 'sm')}<span>This replaces the seat at <b>${esc(college(old.college).short)}</b>. Refund for that seat: <b>${inr(rf.amount)}</b> (${esc(rf.why)}).</span></div>` : '')
      + (gone.length ? `<div class="callout warn mb">${icon('alert', 'sm')}<span>${esc(fn)}’s ${gone.length} other open application${gone.length > 1 ? 's' : ''} (${gone.map(x => esc(college(x.college).short)).join(', ')}) will be withdrawn.</span></div>` : '')
      + (wait.length ? `<h4 style="margin:6px 0">Keep a waiting list open?</h4><div class="list mb">${wait.map(x => `<label class="li"><input type="checkbox" name="keep" value="${x.id}"><span class="grow"><b>Keep ${esc(fn)} on the ${esc(college(x.college).short)} waiting list</b><div class="subtle">If it offers a place later, you can switch to it.</div></span></label>`).join('')}</div>` : '')
      + (cd ? `<p class="subtle">${icon('award', 'sm')} ${esc(condText(cd))}. If the result is lower, ${esc(c.short)} withdraws the offer and refunds the seat fee in full.</p>` : '')
      + `<p class="subtle">${icon('info', 'sm')} ${esc(SIS.refundNote(a.college))}</p>` + (SIS.atOurSchool(sid) && !old ? `<p class="subtle">${icon('logout', 'sm')} Next you confirm ${esc(fn)}’s last day at school, so the Transfer Certificate can be prepared.</p>` : '');
    payModal({ title: old ? 'Switch seat' : 'Confirm the seat', amount: sf, payee: c.name, note: `Seat confirmation fee for ${esc(fn)}, ${esc(courseName(a.college, a.course))}.`, extra,
      onPay: f => act(() => SIS.hsConfirmSeat(a.id, { method: f.method, keep: f.keep || [], switch: !!old }), x => 'Seat confirmed. Receipt ' + x.seat.ref, after) });
  }
  function cancelSeat(a, after) {
    const c = college(a.college), r = SIS.hsRefund(a), lv = (SIS.hsPassport(a.student) || {}).leaving;
    modal({ title: 'Cancel the seat at ' + esc(c.short), icon: 'x-circle', okText: 'Cancel seat', body: `<div class="callout ${r.amount ? 'info' : 'warn'} mb">${icon('wallet', 'sm')}<span>Refund if you cancel today: <b>${inr(r.amount)}</b> of ${inr(a.seat.amount)} (${esc(r.why)}).</span></div><p class="muted">${esc(c.short)} will no longer keep the details. Applications that were withdrawn when you confirmed this seat do not reopen.${lv && lv.status === 'Requested' ? ' The leaving request at school is cancelled too.' : lv && lv.status === 'TC issued' ? ' The Transfer Certificate has already been issued. Contact the school about staying on.' : ''}</p>${field('Reason (optional)', area('reason'))}`,
      onOk: m => act(() => SIS.hsCancelSeat(a.id, formData(m).reason), x => 'Seat cancelled. Refund ' + inr(x.cancelled.refund) + ' (simulated)', after) });
  }
  function feeCard(a) {
    const c = college(a.college), sf = SIS.seatFee(a.college, a.course);
    const rows = [['Application fee', inr(a.fee.amount), a.fee.paid ? hb('Paid') + ` <span class="subtle">${esc(a.fee.method || '')} · ${esc(a.fee.ref)}</span>` : `<span class="subtle">${a.status === 'Draft' ? 'Paid when the application is sent' : 'Charged when the student agrees'}</span>`],
      ['Seat confirmation fee', inr(a.seat ? a.seat.amount : sf), a.seat ? hb('Paid') + ` <span class="subtle">${esc(a.seat.method)} · ${esc(a.seat.ref)} · ${fmtDate(a.seat.at, 'time')}</span>` : a.status === 'Offer' ? `<span class="subtle">Pay by ${fmtDate(a.decision.expires)} to confirm the seat</span>` : '<span class="subtle">Only if a place is offered</span>']]
      .concat(a.cancelled ? [['Refund', inr(a.cancelled.refund), (a.cancelled.refund ? hb('Refunded') + ` <span class="subtle">${esc(a.cancelled.ref || '')} · ` : '<span class="subtle">') + esc(a.cancelled.why) + '</span>']] : []);
    return card('Fees', table(['Fee', 'Amount', 'Status'], rows) + `<p class="subtle mt">${icon('info', 'sm')} ${esc(SIS.refundNote(c.id))}</p>`).replace('<div class="card">', '<div class="card mb">');
  }

  /* ---- What a college receives: one renderer for the family preview, the college, the secure link and the school ---- */
  function snapshotHTML(s, o) {
    o = o || {}; if (!s) return empty('lock', 'Nothing is shared now', 'The college no longer has access to these details.');
    const r = s.record, school = s.level === 'SCHOOL';
    const trust = s.outside ? `<div class="callout teal mb" style="font-size:13px">${icon('shield', 'sm')}<span>Confirmed by <b>${esc(s.verifiedBy)}</b> on ${fmtDate(s.verifiedAt)}, through a secure link from the app.</span></div>` : `<div class="callout good mb" style="font-size:13px">${icon('shield', 'sm')}<span>Verified by ${esc(s.verifiedBy)} on ${fmtDate(s.verifiedAt)} · Academic Record <b>${esc(s.docNo)}</b></span></div>`;
    const recCard = card('School record', trust + kv([['Name', esc(r.name)], ['Date of birth', fmtDate(r.dob)], ['Gender', esc(r.gender)], ['School', esc(r.school) + (r.campus ? ', ' + esc(r.campus) : '')], ['Board', esc(r.board)], ['Class', esc(r.class) + ' · ' + esc(r.year)], ['Average', pc(r.score)], ['Attendance', pc(r.att)], ['APAAR ID', esc(r.ids.apaar) || 'Not linked'], ['PEN (UDISE+)', esc(r.ids.pen) || 'Not on record']])
      + (r.history.length > 1 ? `<h4 class="mt" style="margin-bottom:6px">Year by year</h4>` + table(['Year', 'Class', 'Average', 'Attendance'], r.history.slice().reverse().map(h => [esc(h.year), esc(h.class), pc(h.score), pc(h.att)])) : ''), LOCK);
    const pr = s.proof, proofCard = school ? '' : card('Category and eligibility', kv([['Category', esc(pr.category)], ['Disability', esc(pr.disability)], ['State of domicile', esc(pr.domicile)], ['Family income', esc(pr.income) || 'Not given']]), CHECKED);
    const resCard = s.result ? card('Board result', kv([['Result', `<b>${pc(s.result.score)}</b>`], ['Source', esc(s.result.source)], ['Added on', fmtDate(s.result.at)]]), `<span class="badge teal">${icon('shield', 'sm')} From DigiLocker</span>`) : '';
    const selfCard = card('From the family', kv([['Mobile', esc(s.contact.phone)], ['Email', esc(s.contact.email)], ['Address', esc(s.contact.address)]].concat(school ? [] : [['Interests', esc(s.about.interests)], ['Achievements', esc(s.about.achievements)]])) + (!school && s.about.statement ? `<h4 class="mt" style="margin-bottom:6px">Personal statement</h4><p class="hs-text">${esc(s.about.statement)}</p>` : '') + (s.exams.length ? `<h4 class="mt" style="margin-bottom:6px">Entrance exams (self-declared)</h4>` + table(['Exam', 'Roll number', 'Score or rank'], s.exams.map(x => [esc(x.name), esc(x.roll) || '—', esc(x.score)])) : ''), SELF);
    const ansCard = s.answers.length ? card(`Answers for ${esc(s.college)}`, s.answers.map(x => `<div class="mb"><div class="subtle">${esc(x.q)}</div><p class="hs-text">${esc(x.a)}</p></div>`).join(''), SELF) : '';
    const docs = (s.docNo ? [{ type: 'Academic Record', file: s.docNo, from: 'School' }] : []).concat(s.docs);
    const docCard = card('Documents sent', `<div class="list">${docs.map(d => `<div class="li"><span class="li-ic tint-indigo">${icon('file', 'sm')}</span><div class="grow"><div class="li-title">${esc(d.type)}</div><div class="li-sub">${esc(d.file)}</div></div>${fromBadge(d.from)}</div>`).join('')}</div>`);
    const recs = s.recs.length ? card('Recommendations', s.recs.map(x => x.sealed || o.sealed ? `<div class="li"><span class="li-ic tint-violet">${icon('lock', 'sm')}</span><div class="grow"><div class="li-title">Sealed letter from ${esc(x.by)}</div><div class="li-sub">${esc(x.role)} · The family can see that it was sent, not what it says.</div></div></div>` : `<div class="mb"><b>${esc(x.by)}</b> <span class="subtle">${esc(x.role)} · ${fmtDate(x.at)}</span><p class="hs-text">${esc(x.text)}</p></div>`).join('')) : '';
    return `<div class="grid g2">${recCard}<div class="grid" style="align-content:start">${resCard}${proofCard}${docCard}${recs}</div>${selfCard}${ansCard}</div>`;
  }

  /* ============================ Change School or College: one page, four steps ============================ */
  Nav.register('hs-move', { title: 'Change School or College', render(el) { movePage(el); } });
  function journey(sid) {
    const st = SIS.get('students', sid), p = SIS.hsPassport(sid), apps = SIS.hsApps(sid), o = SIS.outsideOf(sid);
    const offers = apps.filter(a => a.status === 'Offer' && SIS.liveOffer(a)), seat = apps.find(a => a.status === 'Seat confirmed'), joined = apps.find(a => a.status === 'Joined'), sent = apps.filter(a => a.sent || a.status === 'Awaiting student consent');
    const ready = p.status === 'Verified', step = joined ? 5 : seat || (p.leaving && !seat && p.leaving.elsewhere) ? 4 : offers.length ? 3 : ready ? 2 : 1;
    return { sid, st, p, apps, o, offers, seat, joined, sent, ready, step, fn: first(st.name), lv: p.leaving, ours: SIS.atOurSchool(sid), schoolName: o ? o.school : (SIS.currentOf(sid) ? SIS.schoolOf(SIS.currentOf(sid).campus).name : '') };
  }
  // The single most useful thing to do next, for the bar at the top and the dashboard
  function nextFor(J) {
    const parent = isParent(), fn = J.fn, p = J.p, st = p.status;
    const ask = J.apps.find(a => a.status === 'Action needed'); if (ask) return { tone: 'warn', text: `${esc(college(ask.college).short)} asked: “${esc((ask.requests.slice(-1)[0] || {}).text || '')}”`, btn: 'Reply', go: (parent ? 'hs-family:' : 'hs-applications:') + ask.id };
    if (!parent) { const agree = J.apps.filter(a => a.status === 'Awaiting student consent'); if (agree.length) return { tone: 'warn', text: `<b>Your parent wants to send ${agree.length} application${agree.length > 1 ? 's' : ''}.</b> Check what will be shared, then agree or not.`, btn: 'Review', go: 'hs-applications:' + agree[0].id }; }
    const off = J.offers.slice().sort((a, b) => a.decision.expires < b.decision.expires ? -1 : 1)[0];
    if (off) return { tone: 'warn', text: `<b>${esc(college(off.college).short)} offered ${esc(fn)} a seat.</b> ${parent ? `Pay ${inr(SIS.seatFee(off.college, off.course))} to keep it; the offer ${ends(off.decision.expires)}.` : `Your parent confirms it; the offer ${ends(off.decision.expires)}.`}`, btn: parent ? (J.seat ? 'Switch seat' : 'Confirm seat') : null, seat: off.id };
    if (J.lv && J.lv.status === 'To confirm') return { tone: 'warn', text: `<b>Confirm ${esc(fn)}’s last day at ${esc(J.schoolName)}</b> so the Transfer Certificate can be prepared.${J.lv.note ? ' ' + esc(J.lv.note) : ''}`, btn: parent ? 'Confirm last day' : null, act: 'leave' };
    if (['Changes requested', 'Re-verification needed'].includes(st)) return { tone: 'bad', text: st === 'Changes requested' ? `<b>The school asked for a change:</b> ${esc(p.note)}` : '<b>Details the school had checked were changed.</b> Send them to the school again.', btn: parent ? 'Fix and send' : null, act: 'records' };
    const cond = J.apps.find(a => a.decision && a.decision.condition && a.decision.condition.status === 'Waiting for board result' && ['Offer', 'Seat confirmed'].includes(a.status));
    if (cond && !p.result) return { tone: 'info', text: `The offer from ${esc(college(cond.college).short)} depends on ${esc(fn)}’s board result. Add it when results are out.`, btn: parent ? 'Add board result' : null, act: 'result' };
    if (parent) { const agree = J.apps.find(a => a.status === 'Awaiting student consent'); if (agree) return { tone: 'info', text: `Waiting for ${esc(fn)} to agree to the application to ${esc(college(agree.college).short)}.` }; }
    if (st === 'Draft') return { tone: 'info', text: parent ? `<b>Start here:</b> get ${esc(fn)}’s records ${J.o ? 'from ' + esc(J.o.school) : 'from the school'}. You fill in only what the school cannot know.` : 'Your parent starts by getting your records from the school.', btn: parent ? 'Get records' : null, act: 'records' };
    if (st === 'Awaiting verification') return { tone: 'info', text: `${J.o ? esc(J.o.school) : 'The school'} is preparing the records. Due by ${fmtDate(p.due)}.${p.due && p.due < SIS.TODAY ? ' <b>This is late.</b> The school has been reminded.' : ''}` };
    if (J.step === 2 && !J.sent.length) return { tone: 'good', text: `<b>Records are ready.</b> ${parent ? 'Choose where to apply. You can apply to several places at once.' : 'Your parent can now apply.'}`, btn: parent ? 'Choose places' : null, act: 'apply' };
    if (J.lv && J.lv.status === 'Requested') return { tone: 'info', text: `Waiting for the Principal to approve ${esc(fn)}’s leaving request. The Transfer Certificate follows.` };
    if (J.lv && J.lv.status === 'TC issued' && J.lv.elsewhere) return { tone: 'good', text: `<b>Transfer Certificate ${esc(J.lv.tcNo)} is ready.</b> Give it to ${esc(J.lv.elsewhere)} when ${esc(fn)} joins. The record is released in UDISE+ for them to import.` };
    if (J.seat) return { tone: 'info', text: `Waiting for ${esc(college(J.seat.college).short)} to mark ${esc(fn)} as joined.` };
    if (J.joined) return { tone: 'good', text: `<b>${esc(fn)} has joined ${esc(college(J.joined.college).name)}.</b> The move is complete.` };
    return { tone: 'good', text: 'Nothing needs you right now. We will tell you when something changes.' };
  }
  SISUI.hsNext = sid => nextFor(journey(sid));
  // The child buttons, the "Next for you" bar and its button: the same on both parent pages
  const kidsBar = (fam, sid) => fam.length > 1 ? `<div class="mv-kids">${fam.map(k => { const j = k.student.id === sid; return `<button class="mv-kid ${j ? 'active' : ''}" data-kid="${k.student.id}">${avatar(k.student.name, 'sm')}<span><b>${esc(first(k.student.name))}</b><small>${esc(SIS.hsTargetLabel(k.student.id))}${k.outside ? ' · elsewhere' : ''}</small></span></button>`; }).join('')}</div>` : '';
  const wireKids = (el, page) => $$('[data-kid]', el).forEach(b => b.onclick = () => pickChild(b.dataset.kid, page));
  const nextBar = nx => `<div class="mv-next ${nx.tone}">${icon(nx.tone === 'good' ? 'check-circle' : nx.tone === 'bad' ? 'alert' : nx.tone === 'warn' ? 'bell' : 'info')}<span class="grow"><span class="mv-tag">Next for you</span>${nx.text}</span>${nx.btn ? `<button class="btn primary" id="mv-go">${esc(nx.btn)}</button>` : ''}</div>`;
  function goNext(nx, sid, redraw) {
    if (nx.go) return Nav.go(...nx.go.split(':')); if (nx.seat) return confirmSeat(SIS.hsApp(nx.seat), redraw);
    if (nx.act === 'result') return act(() => SIS.hsAddResult(sid), p => 'Board result added: ' + p.result.score + '%', redraw);
    if (nx.act === 'apply') return Nav.go('hs-apply', SIS.hsList(sid).length ? 'list' : 'find');
    Nav.go('hs-move');
  }
  const stepBox = (n, title, state, summary, body) => `<section class="mv-step ${state}" id="mv-s${n}"><div class="mv-head"><span class="mv-num">${state === 'done' ? icon('check', 'sm') : n}</span><div class="grow"><h3>${title}</h3><div class="subtle">${summary}</div></div>${state === 'done' && body ? `<button class="btn sm" data-tog="${n}">Show</button>` : ''}</div>${body ? `<div class="mv-body" id="mv-b${n}" ${state === 'done' ? 'hidden' : ''}>${body}</div>` : ''}</section>`;
  function movePage(el) {
    const parent = isParent(), fam = parent ? SIS.hsFamily() : [], sid = subject(), redraw = () => movePage(el);
    if (!sid) { noChild(el); if (parent) { el.querySelector('.empty').insertAdjacentHTML('beforeend', `<button class="btn primary mt" id="mv-add">${icon('plus', 'sm')} Add a child who studies elsewhere</button>`); $('#mv-add', el).onclick = () => addChild(); } return; }
    const J = journey(sid), nx = nextFor(J);
    el.innerHTML = pageHead(hub(), `${esc(parent ? J.st.name : 'Your move')} · ${esc(SIS.hsTargetLabel(sid))}${J.o ? ' · studies at ' + esc(J.o.school) : ''}`, parent ? `<button class="btn" id="mv-add">${icon('plus', 'sm')} Add a child who studies elsewhere</button>` : '')
      + kidsBar(fam, sid) + nextBar(nx)
      + `<div class="mv-steps">${stepRecords(J)}${stepApply(J)}${stepSeat(J)}${stepMove(J)}</div>`;
    const on = (q, f) => { const b = $(q, el); if (b) b.onclick = f; };
    wireKids(el);
    $$('[data-tog]', el).forEach(b => b.onclick = () => { const x = $('#mv-b' + b.dataset.tog, el); x.hidden = !x.hidden; b.textContent = x.hidden ? 'Show' : 'Hide'; });
    on('#mv-add', () => addChild());
    on('#mv-go', () => { const n = { records: 1, leave: 4 }[nx.act]; if (!n) return goNext(nx, sid, redraw); const s = $('#mv-s' + n, el); if (s) { const b = $('#mv-b' + n, el); if (b) b.hidden = false; s.scrollIntoView({ behavior: 'smooth', block: 'start' }); const f = $('#mv-b' + n + ' input, #mv-b' + n + ' select', el); if (f) setTimeout(() => f.focus(), 300); } });
    wireRecords(el, J, redraw); wireSeat(el, J, redraw); wireMove(el, J, redraw);
  }

  /* ---- Step 1: get records ---- */
  function stepRecords(J) {
    const p = J.p, st = p.status, parent = isParent(), late = st === 'Awaiting verification' && p.due && p.due < SIS.TODAY;
    const summary = st === 'Verified' ? `Ready · ${J.o ? 'confirmed by' : 'verified by'} ${esc(SIS.verifiedBy(p))} on ${fmtDate(p.verified.at)}` : st === 'Awaiting verification' ? `${J.o ? 'Sent to ' + esc(J.o.school) : 'With the school'} since ${fmtDate(p.asked)} · due by ${fmtDate(p.due)} ${late ? hb('Overdue') : ''}` : st === 'Changes requested' ? 'The school asked for a change' : st === 'Re-verification needed' ? 'Changed details must be checked again' : 'Not started';
    const editable = parent && ['Draft', 'Changes requested', 'Re-verification needed'].includes(st);
    return stepBox(1, 'Get records', st === 'Verified' ? 'done' : 'now', summary, editable ? recordsForm(J) : recordsView(J));
  }
  // What the school provides, item by item
  function fromSchool(J) {
    const docs = SIS.hsSchoolDocs(J.sid), r = SIS.hsSchoolRecord(J.sid);
    if (J.o && !J.o.pack) return `<div class="hs-filled sm"><div>${icon('clock', 'sm')}<span><b>Marks, attendance, PEN and report card</b><small>${esc(J.o.school)} sends them through a secure link to ${esc(J.o.email)}</small></span></div><div>${icon('clock', 'sm')}<span><b>Birth certificate</b><small>From the school, or fetch it from DigiLocker</small></span></div></div>`;
    return `<div class="hs-filled sm"><div>${icon('check-circle', 'sm')}<span><b>${esc(r.name)} · Class ${esc(r.class)}</b><small>${esc(r.school)} · average ${pc(r.score)} · attendance ${pc(r.att)}</small></span></div><div>${icon('check-circle', 'sm')}<span><b>APAAR ${esc(r.ids.apaar) || 'not linked'} · PEN ${esc(r.ids.pen) || 'not on record'}</b><small>Government student IDs, masked</small></span></div>${docs.map(d => `<div>${icon('check-circle', 'sm')}<span><b>${esc(d.type)}</b><small>Already with the school · nothing to upload</small></span></div>`).join('')}</div>`;
  }
  function recordsForm(J) {
    const sid = J.sid, p = J.p, s = p.self, n = SIS.hsNeeds(sid), lvl = SIS.hsLevel(sid), have = new Set(p.uploads.map(u => u.type).concat(SIS.hsSchoolDocs(sid).map(d => d.type))), g = SIS.gradeNow(sid);
    const when = g ? `<div class="mv-when">${[['next', 'Next year', nextLabel(sid, 'next')], ['now', 'This year', nextLabel(sid, 'now')]].map(([v, t, sub]) => `<label class="mv-opt ${SIS.hsWhen(sid) === v ? 'active' : ''} ${sub ? '' : 'off'}"><input type="radio" name="when" value="${v}" ${SIS.hsWhen(sid) === v ? 'checked' : ''} ${sub ? '' : 'disabled'}><span><b>${t}</b><small>${sub || 'Not possible from this class'}</small></span></label>`).join('')}</div>` : '';
    const F = { phone: field('Mobile number', input('phone', s.phone)), email: field('Email', input('email', s.email, 'type="email"')), address: field('Address for letters', input('address', s.address), true), domicile: field('State of domicile', input('domicile', s.domicile || 'Karnataka')), statement: field('Personal statement (100 to 1,500 characters)', `<textarea class="textarea" name="statement" rows="4" maxlength="1500">${esc(s.statement)}</textarea>`, true) };
    const ups = n.docs.filter(t => !have.has(t) && !(J.o && !J.o.pack && t === 'Birth certificate')).map(t => field(esc(t), `<input class="input" type="file" name="up|${t}" accept=".pdf,.jpg,.jpeg,.png">`));
    const proof = n.proof ? field('Category', select('category', HS.CATEGORIES, s.category)) + `<div id="mv-cat" ${s.category === 'General' || have.has('Category certificate') ? 'hidden' : ''}>${field('Category certificate', `<input class="input" type="file" name="up|Category certificate" accept=".pdf,.jpg,.jpeg,.png">`)}</div>` : '';
    return (p.note && p.status === 'Changes requested' ? `<div class="callout bad mb">${icon('alert', 'sm')}<span><b>The school asked:</b> ${esc(p.note)}</span></div>` : '')
      + (when ? `<h4 class="mv-h">When is the move?</h4>${when}` : '')
      + `<div class="grid g2 mt"><div><h4 class="mv-h">${J.o ? 'From ' + esc(J.o.school) : 'From the school'} ${LOCK}</h4>${fromSchool(J)}</div>
        <div><h4 class="mv-h">Your part ${SELF}</h4><div class="form-grid" id="mv-form">${n.fields.map(k => F[k]).join('')}${proof}${ups.join('')}</div>
        ${lvl === 'XI' ? '<p class="subtle">A personal statement is optional for Class XI. Add one from “More details”.</p>' : ''}</div></div>
        <div class="row mt"><button class="btn primary" id="mv-send">${icon('send', 'sm')} ${J.o ? 'Send the request to ' + esc(J.o.school) : p.status === 'Draft' ? 'Send to the school' : 'Send to the school again'}</button><button class="link" data-go="hs-passport">More details (optional)</button><span class="grow"></span><span class="subtle">${J.o ? 'The office gets a secure link by email (simulated).' : 'The school checks it within ' + SIS.setting('hsDays', SIS.homeCampus(sid)).value + ' days.'}</span></div>`;
  }
  function nextLabel(sid, w) { const g = SIS.gradeNow(sid); if (!g) return ''; if (w === 'now') return g === 'XII' ? '' : g === 'XI' ? 'Class XI at another college' : 'Class ' + g + ' at a new school'; return HS.NEXT[g] === 'XI' ? 'Class XI at a pre-university college' : HS.NEXT[g] === 'UG' ? 'A degree after Class XII' : 'Class ' + (HS.GRADES[HS.GRADES.indexOf(g) + 1] || '') + ' at a new school'; }
  function recordsView(J) {
    const p = J.p, parent = isParent(), docs = SIS.hsShareable(J.sid);
    if (p.status === 'Awaiting verification') return `<div class="grid g2"><div><h4 class="mv-h">What the school sends ${LOCK}</h4>${fromSchool(J)}</div><div><h4 class="mv-h">Status</h4><p class="muted" style="margin-top:0">${J.o ? `A secure link went to <b>${esc(J.o.email)}</b> on ${fmtDate(p.asked)}. The office fills in the marks and attaches the report card.` : `The Campus Admin or Principal checks the record and issues an Academic Record with a QR code.`} Due by <b>${fmtDate(p.due)}</b>.</p>
      ${J.o && parent ? `<div class="row wrap"><button class="btn" id="mv-office">${icon('external', 'sm')} Open as the school office (demo)</button><button class="btn" id="mv-digi">${icon('download', 'sm')} Fetch from DigiLocker</button></div><p class="subtle">DigiLocker holds documents issued by government bodies, such as the birth certificate and the APAAR ID.</p>` : ''}</div></div>`;
    if (p.status !== 'Verified') return `<p class="muted">${parent ? '' : 'Your parent fills in the rest and sends it to the school.'} ${esc(p.status)}.</p>`;
    const miss = SIS.hsNeeds(J.sid).docs.filter(t => !docs.some(d => d.type === t));
    return `<div class="grid g2"><div><h4 class="mv-h">Records ${LOCK}</h4>${fromSchool(J)}</div><div><h4 class="mv-h">Documents that go with every application</h4><div class="list">${docs.map(d => `<div class="li"><span class="li-ic tint-${d.required ? 'teal' : 'indigo'}">${icon('file', 'sm')}</span><div class="grow"><div class="li-title">${esc(d.type)}</div><div class="li-sub">${esc(d.file)}</div></div>${fromBadge(d.from)}</div>`).join('')}</div>
      ${miss.length ? `<div class="callout warn mt">${icon('alert', 'sm')}<span>Still needed: <b>${miss.map(esc).join(', ')}</b>.</span>${parent ? `<button class="btn sm" id="mv-digi">Fetch from DigiLocker</button>` : ''}</div>` : ''}
      <div class="row mt"><button class="link" data-go="hs-passport">See all records${!J.o ? ' or ask for a correction' : ''}</button>${p.verified.docId ? `<button class="link" id="mv-ar">Academic Record</button>` : ''}</div></div></div>`;
  }
  function wireRecords(el, J, redraw) {
    const sid = J.sid, on = (q, f) => { const b = $(q, el); if (b) b.onclick = f; };
    const cat = $('#mv-b1 [name=category]', el); if (cat) cat.onchange = () => { $('#mv-cat', el).hidden = cat.value === 'General'; };
    $$('input[name=when]', el).forEach(r => r.onchange = () => act(() => SIS.hsSetWhen(sid, r.value), r.value === 'now' ? 'Moving this year' : 'Moving next year', redraw) || redraw());
    on('#mv-send', () => { const f = formData($('#mv-b1', el)), uploads = {}; $$('#mv-b1 input[type=file]', el).forEach(i => { if (i.value) uploads[i.name.split('|')[1]] = fileName(i.value); });
      const d = { uploads }; ['phone', 'email', 'address', 'domicile', 'statement', 'category'].forEach(k => { if (f[k] != null) d[k] = f[k]; });
      act(() => SIS.hsGetRecords(sid, d), J.o ? 'Request sent to ' + J.o.school : 'Sent to the school', redraw); });
    on('#mv-office', () => { location.hash = '#/records/' + J.p.request.token; });
    on('#mv-digi', () => act(() => SIS.hsDigiLocker(sid), got => 'Fetched from DigiLocker: ' + got.join(', '), redraw));
    on('#mv-ar', () => SISUI.certificate(J.p.verified.docId));
  }

  /* ---- Step 2: apply ---- */
  // Every place that admits this child, with the reason when it cannot be chosen
  function places(sid) {
    const lvl = SIS.hsLevel(sid), target = SIS.hsTarget(sid), mine = SIS.hsApps(sid), out = [];
    SIS.hsColleges().filter(c => c.level === lvl).forEach(c => c.courses.filter(k => lvl !== 'SCHOOL' || k.grade === target).forEach(k => {
      const a = mine.find(x => x.college === c.id && x.course === k.id && !HS.CLOSED.includes(x.status)), chk = SIS.hsCheck(sid, c.id, k.id);
      out.push({ c, k, a, ok: chk.ok && !a, full: chk.full, why: a ? 'Already applied' : chk.why[0], seats: SIS.hsSeats(c.id, k.id) }); }));
    return out;
  }
  function stepApply(J) {
    const parent = isParent(), n = s => J.apps.filter(a => s.includes(a.status)).length, live = J.apps.filter(a => a.status !== 'Draft');
    const state = J.step === 2 ? 'now' : J.step > 2 ? 'done' : 'later';
    const summary = live.length ? [live.length + ' sent', n(['Offer']) ? n(['Offer']) + ' offer' + (n(['Offer']) > 1 ? 's' : '') : '', n(['Waitlisted']) ? n(['Waitlisted']) + ' waiting list' : '', n(['Under review', 'Submitted', 'Action needed']) ? n(['Under review', 'Submitted', 'Action needed']) + ' in review' : ''].filter(Boolean).join(' · ') : state === 'later' ? 'Opens when the records are ready' : 'Choose one place, or several at once';
    if (parent) { const saved = SIS.hsList(J.sid).length;
      return stepBox(2, 'Apply', state, summary, `<div class="row wrap" style="gap:12px"><span class="grow muted">${J.seat || J.joined ? 'A seat is confirmed, so new applications are closed.' : !J.ready ? 'Meanwhile, you can look at places and save the ones you like.' : 'Find places, compare them and apply to several at once.'}${saved ? ` ${saved} saved.` : ''}</span><button class="btn ${state === 'now' ? 'primary' : ''}" data-go="hs-apply${live.length ? ':applications' : ''}">${live.length ? 'See applications' : 'Open ' + APPLY}</button></div>`); }
    if (state === 'later' && !J.apps.length) return stepBox(2, 'Apply', state, summary, '');
    const list = J.apps.length ? `<div class="list">${J.apps.map(a => { const c = college(a.college), lg = lastLog(a); return `<div class="li clickable" data-go="hs-applications:${a.id}">${placeIcon(c)}<div class="grow"><div class="li-title">${esc(c.short)} · ${esc(courseName(a.college, a.course))}</div><div class="li-sub">${lg ? esc(lg.text) + ' · ' + fmtDate(lg.at, 'time') : ''}</div></div>${offLink(c)}${hb(a.status)}</div>`; }).join('')}</div>` : '<p class="muted">Your parent chooses where to apply.</p>';
    return stepBox(2, 'Apply', state, summary, list);
  }
  // One form for one or many places: each place's own questions, the documents once, one payment
  function applyMany(sid, items, after) {
    const fn = first(SIS.get('students', sid).name), p = SIS.hsPassport(sid), n = SIS.hsNeeds(sid), adult = SIS.hsNeedsStudent(sid), share = SIS.hsShareable(sid), recs = n.recs ? SIS.hsRecs(sid).filter(r => r.status === 'Submitted') : [];
    const cs = items.map(it => ({ it, c: college(it.cid), k: SIS.courseOf(it.cid, it.kid) })), total = cs.reduce((t, x) => t + x.c.fee, 0), dr = it => it.draft || { answers: {}, docs: [], recs: [] };
    const filled = [p.verified.outside ? 'Records confirmed by ' + SIS.verifiedBy(p) : 'School record verified by ' + SIS.verifiedBy(p), 'Contact details', share.filter(s => s.required).map(s => s.type).join(' and ')].concat(n.statement ? ['Personal statement'] : []).filter(Boolean);
    const body = `<div class="callout good mb">${icon('sparkles')}<span><b>Already filled from ${esc(fn)}’s records:</b> ${filled.map(esc).join(' · ')}. You only answer what each place asks.</span></div>`
      + cs.map((x, i) => `<div class="mv-app"><div class="row between"><b>${esc(x.c.name)}</b><span class="subtle">${esc(x.k.name)} · ${inr(x.c.fee)}</span></div>${x.c.questions.length ? x.c.questions.map((q, j) => field(esc(q), `<textarea class="textarea" name="a_${i}_${j}" rows="2" maxlength="1500">${esc((dr(x.it).answers || {})[j] || '')}</textarea>`)).join('') : '<p class="subtle" style="margin:6px 0 0">No extra questions.</p>'}${x.c.onPlatform === false ? `<p class="subtle">${icon('send', 'sm')} Not on the app: sent as a secure link and a PDF to ${esc(x.c.email)}.</p>` : ''}</div>`).join('')
      + `<details class="mt"><summary><b>Documents sent with ${cs.length > 1 ? 'every application' : 'the application'}</b> <span class="subtle">(${share.filter(s => s.required).length} always${recs.length ? ', letters optional' : ''})</span></summary><div class="list mt"><label class="li"><input type="checkbox" checked disabled><span class="grow"><b>${p.verified.docId ? 'Academic Record' : 'School record'}</b> <span class="subtle">${p.verified.docId ? 'QR-verifiable' : 'Confirmed by the school office'}</span></span>${fromBadge('School')}</label>${share.map(s => `<label class="li"><input type="checkbox" name="docs" value="${esc(s.type)}" ${s.required ? 'checked disabled' : ''}><span class="grow"><b>${esc(s.type)}</b> <span class="subtle">${esc(s.file)}${s.required ? ' · always sent' : ''}</span></span>${fromBadge(s.from)}</label>`).join('')}
        ${recs.map(r => `<label class="li"><input type="checkbox" name="recs" value="${r.id}"><span class="grow"><b>Recommendation from ${esc(r.byName)}</b> <span class="subtle">${esc(r.role)} · sealed</span></span>${icon('lock', 'sm')}</label>`).join('')}</div></details>`
      + `<h3 style="margin:16px 0 8px">Fees</h3>${table(['Place', 'Application fee', 'Seat fee if offered'], cs.map(x => [esc(x.c.short), inr(x.c.fee), inr(SIS.seatFee(x.c.id, x.k.id))]).concat(cs.length > 1 ? [['<b>Total now</b>', `<b>${inr(total)}</b>`, '']] : []))}
      <div class="form-grid mt">${field('Pay by', select('method', HS.PAY))}</div>
      <div class="callout ${adult ? 'warn' : 'info'} mt">${icon(adult ? 'users' : 'user')}<span>${adult ? `<b>${esc(fn)} must agree first.</b> ${esc(fn)} is 18 or over, so nothing is sent until ${esc(fn)} agrees. The fees are charged then.` : `<b>You give consent as ${esc(fn)}’s parent.</b> ${cs.length > 1 ? 'They are' : 'It is'} sent as soon as you pay.`} Payments are simulated.</span></div>
      <label class="row mt" style="align-items:flex-start;gap:10px"><input type="checkbox" name="declare" value="1" style="margin-top:3px"><span>The details are correct, and I agree to share ${esc(fn)}’s details with ${cs.map(x => '<b>' + esc(x.c.short) + '</b>').join(', ')} for ${cs.length > 1 ? 'these applications' : 'this application'} only. I can withdraw before a decision.</span></label>`;
    modal({ title: cs.length > 1 ? `Apply to ${cs.length} places · ${esc(fn)}` : `Apply to ${esc(cs[0].c.short)} · ${esc(fn)}`, icon: 'send', size: 'wide', body, okText: adult ? 'Send to ' + esc(fn) + ' to agree' : 'Pay ' + inr(total) + ' and send',
      onOk: m => { const f = formData(m), list = cs.map((x, i) => ({ id: x.it.draft && x.it.draft.id, college: x.c.id, course: x.k.id, answers: Object.fromEntries(x.c.questions.map((q, j) => [j, f['a_' + i + '_' + j] || ''])), docs: f.docs || [], recs: f.recs || [] }));
        return act(() => SIS.hsApplyMany(sid, list, { method: f.method, declare: (f.declare || []).length > 0 }), r => `${r.length > 1 ? r.length + ' applications' : 'Application'} ${r[0].status === 'Submitted' ? 'sent. Fees paid (simulated)' : 'sent to ' + fn + ' to agree'}`, after); } });
  }

  /* ---- Step 3: confirm the seat ---- */
  function stepSeat(J) {
    const parent = isParent(), state = J.step === 3 ? 'now' : J.step > 3 ? 'done' : 'later', s = J.seat || J.joined;
    const summary = s ? `Seat confirmed at ${esc(college(s.college).short)} · receipt ${esc(s.seat.ref)}` : J.offers.length ? `${J.offers.length} offer${J.offers.length > 1 ? 's' : ''} waiting` : 'Opens when a place is offered';
    if (state === 'later') return stepBox(3, 'Confirm seat', state, summary, '');
    const g = SIS.gradeNow(J.sid), cond = J.apps.some(a => a.decision && a.decision.condition && ['Offer', 'Seat confirmed'].includes(a.status));
    const result = cond && ['X', 'XII'].includes(g) ? `<div class="callout ${J.p.result ? 'teal' : 'info'} mb">${icon('award', 'sm')}<span>${J.p.result ? `<b>Board result: ${pc(J.p.result.score)}</b> · from DigiLocker on ${fmtDate(J.p.result.at)}. It was added to every open application.` : `An offer depends on the Class ${esc(g)} board result. ${parent ? 'Add it when results are out (simulated: results normally come in May).' : 'Your parent adds it when results are out.'}`}</span>${!J.p.result && parent ? `<button class="btn sm" id="mv-res">Add board result</button>` : ''}</div>` : '';
    const offer = a => { const c = college(a.college), cd = a.decision.condition; return `<div class="card mv-offer" style="border-left:4px solid ${c.color}"><div class="row between"><div><b>${esc(c.name)}</b><div class="subtle">${esc(courseName(a.college, a.course))} · seat fee ${inr(SIS.seatFee(a.college, a.course))}</div></div>${hb(cd && cd.status !== 'Condition met' ? 'Provisional' : 'Offer')}</div>${a.decision.note ? `<p class="muted">${esc(a.decision.note)}</p>` : ''}${cd ? `<p class="subtle">${icon('award', 'sm')} ${esc(condText(cd))}</p>` : ''}<div class="row mt"><span class="subtle grow">${icon('clock', 'sm')} The offer ${ends(a.decision.expires)}</span>${parent ? `<button class="btn" data-dec="${a.id}">Decline</button><button class="btn primary" data-seat="${a.id}">${icon('wallet', 'sm')} ${J.seat ? 'Switch seat' : 'Confirm seat'} · ${inr(SIS.seatFee(a.college, a.course))}</button>` : ''}</div></div>`; };
    const seatCard = s ? (() => { const c = college(s.college), r = SIS.hsRefund(s), kept = J.apps.filter(a => (s.kept || []).includes(a.id) && a.status === 'Waitlisted'), cd = s.decision && s.decision.condition;
      return `<div class="callout good mb">${icon('check-circle')}<span><b>Seat confirmed at ${esc(c.name)}</b> for ${esc(courseName(s.college, s.course))}. Seat fee ${inr(s.seat.amount)} paid on ${fmtDate(s.seat.at)} · receipt ${esc(s.seat.ref)}.${cd ? ' ' + esc(condText(cd)) + '.' : ''}${s.status === 'Seat confirmed' ? ` If you cancel today, the refund is ${inr(r.amount)} (${esc(r.why)}).` : ''}</span>${parent && s.status === 'Seat confirmed' ? `<button class="btn sm" id="mv-cancel">Cancel seat</button>` : ''}</div>${kept.length ? `<p class="subtle">${icon('clock', 'sm')} Still on the waiting list at ${kept.map(a => esc(college(a.college).short)).join(', ')}. If a place is offered, you can switch.</p>` : ''}`; })() : '';
    const past = J.apps.filter(a => ['Offer expired', 'Seat cancelled'].includes(a.status));
    return stepBox(3, 'Confirm seat', state, summary, result + seatCard + (J.offers.length ? `<div class="grid g2">${J.offers.map(offer).join('')}</div>` : '') + (past.length ? `<details class="mt"><summary class="subtle">Earlier offers (${past.length})</summary><div class="list mt">${past.map(a => `<div class="li clickable" data-go="${parent ? 'hs-family' : 'hs-applications'}:${a.id}"><div class="grow"><div class="li-title">${esc(college(a.college).short)} · ${esc(courseName(a.college, a.course))}</div><div class="li-sub">${a.cancelled ? 'Refund ' + inr(a.cancelled.refund) + ' · ' + esc(a.cancelled.why) : 'Ended ' + fmtDate(a.decision.expires)}</div></div>${hb(a.status)}</div>`).join('')}</div></details>` : ''));
  }
  function wireSeat(el, J, redraw) {
    $$('[data-seat]', el).forEach(b => b.onclick = () => confirmSeat(SIS.hsApp(b.dataset.seat), redraw));
    $$('[data-dec]', el).forEach(b => b.onclick = () => UI.confirmBox('Decline this offer?', 'The college is told, and no longer keeps the details.', 'Decline', () => act(() => SIS.hsDeclineOffer(b.dataset.dec), 'Offer declined', redraw), true));
    const c = $('#mv-cancel', el); if (c) c.onclick = () => cancelSeat(J.seat, redraw);
    const r = $('#mv-res', el); if (r) r.onclick = () => act(() => SIS.hsAddResult(J.sid), p => 'Board result added: ' + p.result.score + '%', redraw);
  }

  /* ---- Step 4: the move ---- */
  function stepMove(J) {
    const parent = isParent(), lv = J.lv, s = J.seat || J.joined, c = s ? college(s.college) : null, fn = J.fn;
    const to = c ? c.short : lv && lv.elsewhere ? lv.elsewhere : '';
    const state = J.joined || (lv && (lv.status === 'Moved' || (lv.elsewhere && lv.status === 'TC issued'))) ? 'done' : s || (lv && lv.elsewhere) ? 'now' : 'later';
    const summary = J.joined ? `Joined ${esc(c.short)} on ${fmtDate(J.joined.joined)}. The move is complete.` : !lv ? (s ? `Waiting for ${esc(c.short)} to mark ${esc(fn)} as joined` : J.ours ? 'After the seat is confirmed, the school prepares the Transfer Certificate' : 'After the seat is confirmed, the new place marks the child as joined')
      : { 'To confirm': 'Confirm the last day at school', Requested: 'Waiting for the Principal to approve', 'TC issued': `TC ${esc(lv.tcNo)} issued${s ? ' · waiting for ' + esc(c.short) + ' to mark ' + esc(fn) + ' as joined' : ''}`, Moved: 'The move is complete' }[lv.status];
    const dots = lv ? [['Last day confirmed', lv.status !== 'To confirm'], ['Principal approved', ['TC issued', 'Moved'].includes(lv.status)], ['TC sent' + (s ? ' to ' + to : ''), ['TC issued', 'Moved'].includes(lv.status)], ['Joined', lv.status === 'Moved' || !!J.joined]] : null;
    let body = dots ? `<div class="hs-steps sm">${dots.map((d, i) => `<div class="hs-step ${d[1] ? 'done' : !i || dots[i - 1][1] ? 'now' : ''}"><span class="hs-dot">${icon(d[1] ? 'check' : 'circle', 'sm')}</span><div><b>${esc(d[0])}</b></div></div>`).join('')}</div>` : '';
    if (lv && lv.status === 'To confirm') body += (lv.note ? `<div class="callout warn mb">${icon('alert', 'sm')}<span>${esc(lv.note)}</span></div>` : '') + (parent ? `<div class="row wrap" style="align-items:flex-end;gap:12px"><div style="min-width:220px">${field(`Last day at ${esc(J.schoolName)}`, input('lastDay', lv.lastDay, `type="date" min="${SIS.TODAY}" max="${SIS.yearEnd(SIS.YEAR)}"`))}</div><button class="btn primary" id="mv-leave" style="margin-bottom:14px">${icon('logout', 'sm')} Confirm last day</button></div><p class="subtle">The Principal approves it and the school issues the Transfer Certificate. ${esc(SIS.HS.RTE.includes(SIS.gradeNow(J.sid)) ? 'For Classes I to VIII, unpaid fees never hold back the TC.' : '')}</p>` : `<p class="muted">Your parent confirms your last day at school.</p>`);
    if (lv && lv.status === 'Requested') body += `<p class="muted">Asked on ${fmtDate(lv.at)} for a last day of <b>${fmtDate(lv.lastDay)}</b>${lv.elsewhere ? ', to join ' + esc(lv.elsewhere) : ''}. The Principal approves it, then the Transfer Certificate is issued${s ? ' and sent to ' + esc(to) : ''}.</p>`;
    if (lv && ['TC issued', 'Moved'].includes(lv.status)) body += kv([['Transfer Certificate', `<b>${esc(lv.tcNo)}</b> <button class="link" id="mv-tc">View</button>`], ['Sent to', s ? esc(college(s.college).name) + ' with the application' : esc(lv.elsewhere || '—')], ['UDISE+', lv.udise === 'Released' ? `Released for the new school to import · PEN ${esc(lv.pen)}` : esc(lv.udise)], ['Last day', fmtDate(lv.lastDay)]]);
    if (!lv && s && !J.joined) body += `<p class="muted">${J.o ? `${esc(J.o.school)} issues the Transfer Certificate outside the app. ` : ''}${esc(c.short)} marks ${esc(fn)} as joined when ${esc(fn)} starts.</p>`;
    if (state === 'later' && parent && J.ours && !lv) return stepBox(4, 'Move', state, summary + ` · <button class="link" id="mv-else">Leaving for a school not listed here?</button>`, '');
    return stepBox(4, 'Move', state, summary, state === 'later' ? '' : body);
  }
  function wireMove(el, J, redraw) {
    const on = (q, f) => { const b = $(q, el); if (b) b.onclick = f; };
    on('#mv-leave', () => act(() => SIS.hsLeave(J.sid, { lastDay: $('[name=lastDay]', el).value }), 'Sent to the Principal for approval', redraw));
    on('#mv-tc', () => SISUI.certificate(J.lv.tc));
    on('#mv-else', () => modal({ title: 'Leaving for another school', icon: 'logout', okText: 'Ask for leaving documents', body: `<p class="muted" style="margin-top:0">Use this when ${esc(J.fn)} got a place somewhere not listed here. The Principal approves it and the school issues the Transfer Certificate.</p><div class="form-grid">${field('New school', input('elsewhere', '', 'placeholder="Name of the new school"'), true)}${field('Last day', input('lastDay', SIS.yearEnd(SIS.YEAR), `type="date" min="${SIS.TODAY}" max="${SIS.yearEnd(SIS.YEAR)}"`))}</div>`, onOk: m => act(() => SIS.hsLeave(J.sid, formData(m)), 'Sent to the Principal for approval', redraw) }));
  }
  function addChild() {
    const partners = SIS.hsColleges().filter(c => c.onPlatform !== false);
    modal({ title: 'Add a child who studies elsewhere', icon: 'plus', okText: 'Add child', body: `<p class="muted" style="margin-top:0">For a child at another school or a partner college. Their school sends the records through a secure link, so you do not have to collect them.</p><div class="form-grid">${field('Child’s full name', input('name'))}${field('Date of birth', input('dob', '', 'type="date"'))}${field('Gender', select('gender', [['F', 'Female'], ['M', 'Male'], ['O', 'Other']]))}${field('Class now', select('grade', HS.GRADES))}${field('Studies at', select('college', [['', 'A school that is not on the app']].concat(partners.map(c => [c.id, c.name + ' (partner)']))))}${field('School name', input('school', '', 'placeholder="If not a partner"'))}${field('School office email', input('email', '', 'type="email" placeholder="office@school.example"'))}${field('UDISE code (optional)', input('udise'))}</div>`,
      onOk: m => act(() => SIS.hsAddChild(formData(m)), s => first(s.name) + ' added. Next: get the records', s => pickChild(s.id)) });
  }

  /* ============================ Records (Admission Passport, full view) ============================ */
  Nav.register('hs-passport', { title: 'Records', under: 'hs-move', who: ['parent', 'student'], render(el) { const sid = subject(); if (!sid) return noChild(el); passportPage(el, sid); } });
  function passportPage(el, sid) {
    const p = SIS.hsPassport(sid), r = SIS.hsSchoolRecord(sid), n = SIS.hsNeeds(sid), lvl = SIS.hsLevel(sid), miss = SIS.hsMissing(p), pct = SIS.hsComplete(p), parent = isParent(), fn = first(r.name), o = SIS.outsideOf(sid);
    const redraw = () => passportPage(el, sid), awaiting = p.status === 'Awaiting verification', verified = p.status === 'Verified', canSend = ['Draft', 'Changes requested', 'Re-verification needed'].includes(p.status);
    const head = verified ? (p.verified.docId ? `<button class="btn" id="pp-doc">${icon('award', 'sm')} Academic Record</button>` : '') : awaiting ? `<button class="btn" disabled>${icon('clock', 'sm')} With the school</button>` : `<button class="btn primary" id="pp-ask">${icon('send', 'sm')} ${o ? 'Send the request' : 'Send to the school'}</button>`;
    const note = { Draft: ['info', 'info', `Fill in your part, then send it to ${o ? esc(o.school) : 'the school'}. ${miss.length ? 'Still needed: <b>' + miss.map(esc).join(', ') + '</b>.' : 'Everything is filled in.'}`],
      'Awaiting verification': ['warn', 'clock', `${o ? esc(o.school) + ' is' : 'The school is'} preparing the records (asked on ${fmtDate(p.asked)}, due by ${fmtDate(p.due)}). Contact details can still be changed.`],
      'Changes requested': ['bad', 'alert', `The school asked for changes: <b>${esc(p.note)}</b> Fix them, then send again.${miss.length ? ' Still needed: ' + miss.map(esc).join(', ') + '.' : ''}`],
      Verified: ['good', 'check-circle', `${o ? 'Confirmed by' : 'Verified by'} ${esc(SIS.verifiedBy(p))} on ${fmtDate(p.verified && p.verified.at)}. Every application reuses this copy.${parent ? '' : ' Your parent applies with it.'}`],
      'Re-verification needed': ['warn', 'refresh', `Details the school had checked were changed. Send them to the school again before new applications. Applications already sent keep the checked copy.${miss.length ? ' Still needed: ' + miss.map(esc).join(', ') + '.' : ''}`] }[p.status];
    const docs = HS.UPLOADS.filter(t => lvl === 'SCHOOL' ? ['Photograph', 'Birth certificate', 'Address proof', 'Medical certificate'].includes(t) : true), held = SIS.hsSchoolDocs(sid);
    const upl = docs.map(t => { const u = p.uploads.find(x => x.type === t), h = held.find(x => x.type === t), req = n.docs.includes(t) || (t === 'Category certificate' && n.proof && p.self.category !== 'General') || (t === 'Disability certificate' && n.proof && p.self.disability !== 'None');
      return `<div class="li"><span class="li-ic tint-${u || h ? 'teal' : req ? 'amber' : 'indigo'}">${icon(u || h ? 'check' : 'upload', 'sm')}</span><div class="grow"><div class="li-title">${esc(t)}${req ? ' <span class="subtle">· needed</span>' : ''}</div><div class="li-sub">${u ? esc(u.file) + ' · ' + fmtDate(u.at) : h ? esc(h.file) + ' · already with the school' : 'Not added'}</div></div>${u ? fromBadge(u.from || 'You') : h ? fromBadge('School') : ''}${parent || !u ? `<button class="btn sm" data-up="${esc(t)}" ${awaiting ? 'disabled' : ''}>${u || h ? 'Replace' : 'Upload'}</button>` : ''}</div>`; }).join('');
    const rec = o && !o.pack ? `<p class="muted">${esc(o.school)} has not sent the records yet. They arrive here when the office answers the secure link.</p>` : kv([['Name', esc(r.name)], ['Student number', esc(r.no)], ['Date of birth', fmtDate(r.dob)], ['Gender', esc(r.gender)], ['School', esc(r.school) + (r.campus ? ', ' + esc(r.campus) : '')], ['Board', esc(r.board)], ['Class', esc(r.class) + ' · ' + esc(r.year)], ['Average', pc(r.score)], ['Attendance', pc(r.att)], ['APAAR ID', r.ids.apaar ? esc(r.ids.apaar) : 'Not linked'], ['PEN (UDISE+)', r.ids.pen ? esc(r.ids.pen) : 'Not on record']])
      + (r.history.length > 1 ? `<h4 class="mt" style="margin-bottom:6px">Year by year</h4>` + table(['Year', 'Class', 'Average', 'Attendance'], r.history.slice().reverse().map(h => [esc(h.year), esc(h.class), pc(h.score), pc(h.att)])) : '');
    el.innerHTML = pageHead('Records' + (parent ? ' · ' + esc(fn) : ''), `${esc(SIS.hsTargetLabel(sid))} · Filled in once, checked once by the school, reused for every application.`, hb(p.status) + head, crumbsTo('Records'))
      + `<div class="callout ${note[0]} mb">${icon(note[1])}<span>${note[2]}</span></div>`
      + `<div class="grid g2">`
      + card('From the school record', rec + (!o ? `<div class="row mt"><span class="subtle grow">${icon('lock', 'sm')} Only the school can change this part.</span><button class="btn sm" id="pp-fix">Something wrong?</button></div>` : ''), LOCK)
      + `<div class="grid" style="align-content:start">`
      + card('Contact details', kv([['Mobile', esc(p.self.phone)], ['Email', esc(p.self.email)], ['Address for letters', esc(p.self.address)]]) + `<button class="btn sm mt" id="pp-c">${icon('edit', 'sm')} Edit</button>`, SELF)
      + (n.proof ? card('Category and eligibility', kv([['Category', esc(p.self.category)], ['Disability', esc(p.self.disability)], ['State of domicile', esc(p.self.domicile)], ['Annual family income', esc(p.self.income) || 'Not given']]) + (awaiting ? `<p class="subtle">Locked while the school is checking.</p>` : `<button class="btn sm mt" id="pp-p">${icon('edit', 'sm')} Edit</button>`), CHECKED) : '')
      + `</div>`
      + (lvl !== 'SCHOOL' ? card('About ' + esc(parent ? fn : 'you'), `<div class="subtle">Personal statement · ${(p.self.statement || '').length} of 1,500 characters${n.statement ? ' (at least 100)' : ' (optional)'}</div><p class="hs-text">${esc(p.self.statement) || '<span class="subtle">Not written yet.</span>'}</p>` + kv([['Interests', esc(p.self.interests)], ['Achievements', esc(p.self.achievements)]]) + `<button class="btn sm mt" id="pp-a">${icon('edit', 'sm')} Edit</button>`, SELF) : '')
      + (n.exams ? card('Entrance exams', (p.exams.length ? table(['Exam', 'Roll number', 'Score or rank', ''], p.exams.map((x, i) => [esc(x.name), esc(x.roll) || '—', esc(x.score), `<button class="icon-btn" data-rm="${i}" aria-label="Remove">${icon('trash', 'sm')}</button>`])) : '<p class="subtle">Add scores when you have them, for example CUET, JEE, NEET or KCET. They are self-declared and checked at admission.</p>') + `<button class="btn sm mt" id="pp-e">${icon('plus', 'sm')} Add an exam</button>`, SELF) : '')
      + card('Documents', `<div class="list">${upl}</div><p class="subtle mt">Documents the school holds go with every application. The file name is kept in this demo, not the file.</p>`)
      + card('Corrections and activity', (p.corrections.length ? `<div class="list mb">${p.corrections.slice().reverse().map(c => `<div class="li"><div class="grow"><div class="li-title">${esc(c.label)}: ${esc(c.current) || '—'} → ${esc(c.value)}</div><div class="li-sub">${esc(c.reason)}${c.note ? ' · School: ' + esc(c.note) : ''}</div></div>${hb(c.status)}</div>`).join('')}</div>` : '') + `<div class="list">${p.log.slice().reverse().slice(0, 8).map(l => `<div class="li"><div class="grow"><div class="li-title" style="font-weight:550">${esc(l.text)}</div><div class="li-sub">${esc(SIS.userName(l.by))} · ${fmtDate(l.at, 'time')}</div></div></div>`).join('') || '<p class="subtle">Nothing yet.</p>'}</div>`)
      + `</div>`;
    const on = (q, f) => { const b = $(q, el); if (b) b.onclick = f; }, save = (d, msg) => act(() => SIS.hsSave(sid, d), msg || 'Saved', redraw);
    on('#pp-ask', () => act(() => SIS.hsRequestVerify(sid), o ? 'Request sent to ' + o.school : 'Sent to the school', redraw));
    on('#pp-doc', () => SISUI.certificate(p.verified.docId));
    on('#pp-c', () => modal({ title: 'Contact details', icon: 'phone', body: `<div class="form-grid">${field('Mobile number', input('phone', p.self.phone))}${field('Email', input('email', p.self.email, 'type="email"'))}${field('Address for letters', area('address', p.self.address), true)}</div>`, onOk: m => save(formData(m)) }));
    on('#pp-p', () => modal({ title: 'Category and eligibility', icon: 'shield', body: `${verified ? `<div class="callout warn mb">${icon('alert', 'sm')}<span>The school has already checked these. If you change them, the school must check again before new applications.</span></div>` : ''}<div class="form-grid">${field('Category', select('category', HS.CATEGORIES, p.self.category))}${field('Disability', select('disability', HS.DISABILITY, p.self.disability))}${field('State of domicile', input('domicile', p.self.domicile))}${field('Annual family income (optional)', input('income', p.self.income))}</div><p class="subtle">Upload the certificate for any category other than General, and for a disability.</p>`, onOk: m => save(formData(m)) }));
    on('#pp-a', () => modal({ title: 'About ' + esc(parent ? fn : 'you'), icon: 'edit', size: 'wide', body: `${field('Personal statement' + (n.statement ? ' (100 to 1,500 characters)' : ' (optional)'), `<textarea class="textarea" name="statement" rows="7" maxlength="1500">${esc(p.self.statement)}</textarea><div class="subtle" id="pp-n"></div>`)}<div class="form-grid">${field('Interests', input('interests', p.self.interests))}${field('Achievements', input('achievements', p.self.achievements))}</div>`, onOpen: m => { const t = $('[name=statement]', m), c = () => { $('#pp-n', m).textContent = t.value.length + ' characters'; }; t.oninput = c; c(); }, onOk: m => save(formData(m)) }));
    on('#pp-e', () => modal({ title: 'Add an entrance exam', icon: 'award', body: `<div class="form-grid">${field('Exam', select('name', HS.EXAMS))}${field('Roll number', input('roll'))}${field('Score or rank', input('score', '', 'placeholder="For example, 96.4 percentile or Rank 12,400"'), true)}</div>`, onOk: m => { const d = formData(m); return save({ exams: p.exams.concat(d) }, 'Exam added'); } }));
    $$('[data-rm]', el).forEach(b => b.onclick = () => save({ exams: p.exams.filter((x, i) => i !== +b.dataset.rm) }, 'Exam removed'));
    $$('[data-up]', el).forEach(b => b.onclick = () => modal({ title: 'Upload ' + esc(b.dataset.up), icon: 'upload', body: `${field('File (PDF, JPG or PNG)', '<input class="input" type="file" name="file" accept=".pdf,.jpg,.jpeg,.png">')}${verified ? `<p class="subtle">The school checked the documents. A new file means the school must check again.</p>` : ''}`, onOk: m => act(() => SIS.hsUpload(sid, b.dataset.up, fileName(formData(m).file)), 'Uploaded', redraw) }));
    on('#pp-fix', () => modal({ title: 'Ask the school for a correction', icon: 'flag', body: `<p class="muted" style="margin-top:0">Only the school can change its record. Tell them what is wrong and they will check it.</p><div class="form-grid">${field('What is wrong', select('field', HS.FIX))}${field('Correct value', input('value'))}${field('Why', area('reason'), true)}</div>`, onOk: m => act(() => SIS.hsRequestCorrection(sid, formData(m)), 'Sent to the school', redraw) }));
  }

  /* ============================ Apply for School or College (parent): find, save, compare, apply, track ============================ */
  const APPLY = 'Apply for School or College', MAX_COMPARE = 3;
  // What the parent typed and ticked. Kept while the page redraws, and cleared when another child is chosen.
  const AP = { sid: null };
  const resetApply = sid => Object.assign(AP, { sid, q: '', city: '', kind: '', fee: '', hostel: false, can: false, picks: new Set() });
  const emptyGo = (ic, title, text, page, label) => empty(ic, title, text) + `<div class="row" style="justify-content:center"><button class="btn primary" data-go="${page}">${label}</button></div>`;
  const refundText = id => esc(SIS.refundNote(id).replace(/\d{4}-\d\d-\d\d/g, d => fmtDate(d)));
  const keyOf = x => x.c.id + '|' + x.k.id;
  const choiceTag = n => n ? `<span class="badge violet" title="Only you see this order. Schools and colleges do not.">Choice ${n}</span>` : '';
  const placeIcon = c => `<span class="li-ic" style="background:${c.color}22;color:${c.color}">${icon(c.level === 'SCHOOL' ? 'school' : 'graduation', 'sm')}</span>`;
  const whyNot = x => x.c.deadline < SIS.TODAY ? 'Closed on ' + fmtDate(x.c.deadline) : x.why;
  const placeState = x => x.a ? `<button class="link" data-go="hs-family:${x.a.id}">${hb(x.a.status)}</button>` : !x.ok ? `<span class="subtle">${icon('x-circle', 'sm')} ${esc(whyNot(x))}</span>` : x.full ? '<span class="badge warn">Full: waiting list only</span>' : '<span class="badge good">Can apply</span>';
  // Why nothing can be sent for this child right now, or ''
  const applyLock = J => !SIS.hsMayApply(J.sid) ? 'Only a parent who can give consent for this child can apply.' : J.seat || J.joined ? 'A seat is confirmed, so new applications are closed. To apply again, cancel the seat first.' : !J.ready ? `You can look around and save places now. You can apply when ${J.fn}’s records are ready.` : '';
  Nav.register('hs-apply', { title: APPLY, render(el, param) { applyPage(el, param); } });
  function applyPage(el, param) {
    const sid = subject(); if (!sid) return noChild(el); if (AP.sid !== sid) resetApply(sid);
    const J = journey(sid), nx = nextFor(J), redraw = () => Nav.route(), live = J.apps.filter(a => !HS.CLOSED.includes(a.status));
    const tab = ['find', 'list', 'applications'].includes(param) ? param : live.length ? 'applications' : SIS.hsList(sid).length ? 'list' : 'find';
    el.innerHTML = pageHead(APPLY, `${esc(J.st.name)} · ${esc(SIS.hsTargetLabel(sid))}${J.o ? ' · studies at ' + esc(J.o.school) : ''}`, `<button class="btn" id="mv-add">${icon('plus', 'sm')} Add a child who studies elsewhere</button>`)
      + kidsBar(SIS.hsFamily(), sid) + nextBar(nx.act === 'apply' ? Object.assign({}, nx, { btn: null }) : nx) + '<div id="ap-tabs" class="mb"></div><div id="ap-b"></div>';
    wireKids(el, 'hs-apply'); $('#mv-add', el).onclick = () => addChild(); const go = $('#mv-go', el); if (go) go.onclick = () => goNext(nx, sid, redraw);
    const host = $('#ap-b', el), draw = { find: drawFind, list: drawList, applications: drawApplications }[tab];
    const tabs = () => UI.tabs($('#ap-tabs', el), [{ id: 'find', label: 'Find', icon: 'search' }, { id: 'list', label: 'My List', icon: 'bookmark', count: SIS.hsList(sid).length }, { id: 'applications', label: 'Applications', icon: 'send', count: J.apps.length }], tab, t => Nav.go('hs-apply', t));
    tabs(); draw(host, J, tabs, redraw);
  }

  /* ---- Find: every place that takes this child, with filters ---- */
  function drawFind(host, J, tabs) {
    const sid = J.sid, all = places(sid), school = SIS.hsLevel(sid) === 'SCHOOL', may = SIS.hsMayApply(sid), uniq = f => [...new Set(all.map(f))].sort();
    const kindOf = x => school ? x.c.kind : x.k.name;
    host.innerHTML = `<div class="toolbar ap-tools mb"><div class="search-in">${icon('search', 'sm')}<input class="input" id="ap-q" placeholder="Search by name, city or course…" value="${esc(AP.q)}"></div>
        ${select('city', [['', 'All cities']].concat(uniq(x => x.c.city).map(c => [c, c])), AP.city, 'aria-label="City"')}${select('kind', [['', school ? 'All boards' : 'All courses']].concat(uniq(kindOf).map(c => [c, c])), AP.kind, `aria-label="${school ? 'Board' : 'Course'}"`)}${select('fee', [['', 'Any yearly fee']].concat([50000, 100000, 200000].map(n => [String(n), 'Up to ' + inr(n) + ' a year'])), AP.fee, 'aria-label="Yearly fee"')}
        <label class="row" style="gap:6px"><input type="checkbox" name="hostel" ${AP.hostel ? 'checked' : ''}> Has a hostel</label><label class="row" style="gap:6px"><input type="checkbox" name="can" ${AP.can ? 'checked' : ''}> Can apply now</label></div>
      <p class="subtle" id="ap-n"></p><div class="grid g2" id="ap-l"></div><div class="mv-bar" id="ap-bar"></div>`;
    const show = () => {
      const q = AP.q.trim().toLowerCase(), l = all.filter(x => (!q || (x.c.name + ' ' + x.c.city + ' ' + x.c.kind + ' ' + x.k.name).toLowerCase().includes(q)) && (!AP.city || x.c.city === AP.city) && (!AP.kind || kindOf(x) === AP.kind) && (!AP.fee || x.c.yearly <= +AP.fee) && (!AP.hostel || x.c.hostel) && (!AP.can || (x.ok && !x.full)));
      const cs = [...new Set(l.map(x => x.c))], saved = SIS.hsList(sid).length;
      $('#ap-n', host).textContent = `${cs.length} ${school ? 'school' : 'college'}${cs.length === 1 ? '' : 's'}. All places in this demo are fictional.`;
      $('#ap-l', host).innerHTML = cs.map(c => `<div class="card" style="border-top:4px solid ${c.color}"><div class="row between"><div><h3>${esc(c.name)}</h3><div class="subtle">${esc(c.kind)} · ${esc(c.city)}</div></div>${c.deadline < SIS.TODAY ? hb('Closed') : `<span class="badge">Apply by ${fmtDate(c.deadline)}</span>`}</div><p class="muted">${esc(c.about)}</p>
        <div class="row wrap mb" style="gap:6px"><span class="badge teal">${inr(c.yearly)} a year</span><span class="badge">Application fee ${inr(c.fee)}</span><span class="badge">Seat fee ${inr(c.seatFee)}</span>${c.facilities.map(f => `<span class="badge">${esc(f)}</span>`).join('')}${offLink(c)}</div>
        <div class="list">${l.filter(x => x.c === c).map(x => { const n = SIS.hsChoice(sid, c.id, x.k.id); return `<div class="li ap-row"><div class="grow"><div class="li-title">${esc(x.k.name)}</div><div class="li-sub">${Math.max(0, x.seats.free)} of ${x.seats.seats} seats left · ${x.k.min ? 'needs ' + x.k.min + '%' : 'no minimum mark'}</div></div>${placeState(x)}${may ? `<button class="btn sm ${n ? '' : 'primary'}" data-save="${keyOf(x)}" aria-pressed="${!!n}" title="${n ? 'Remove from My List' : 'Save to My List'}">${icon(n ? 'check' : 'bookmark', 'sm')} ${n ? 'Saved' : 'Save'}</button>` : ''}</div>`; }).join('')}</div></div>`).join('') || empty('search', 'Nothing matches', 'Clear a filter or search for something else.');
      $('#ap-bar', host).innerHTML = `<span class="grow">${saved ? `<b>${saved} place${saved > 1 ? 's' : ''} saved.</b> Compare them and apply in My List.` : 'Save the places you like. You compare them and apply in My List.'}</span><button class="btn primary" data-go="hs-apply:list" ${saved ? '' : 'disabled'}>Open My List</button>`;
      $$('[data-save]', host).forEach(b => b.onclick = () => { const key = b.dataset.save, [cid, kid] = key.split('|'), on = SIS.hsChoice(sid, cid, kid); act(() => on ? SIS.hsListRemove(sid, cid, kid) : SIS.hsListAdd(sid, cid, kid), on ? 'Removed from My List' : 'Saved to My List', () => { if (on) AP.picks.delete(key); tabs(); show(); const again = $(`[data-save="${key}"]`, host); if (again) again.focus(); }); });
    };
    $('#ap-q', host).oninput = e => { AP.q = e.target.value; show(); };
    $$('.ap-tools select', host).forEach(s => s.onchange = () => { AP[s.name] = s.value; show(); });
    $$('.ap-tools input[type=checkbox]', host).forEach(s => s.onchange = () => { AP[s.name] = s.checked; show(); });
    show();
  }

  /* ---- My List: saved places in order of preference. Tick to compare, or to apply to several at once ---- */
  function drawList(host, J, tabs, redraw) {
    const sid = J.sid, byKey = new Map(places(sid).map(x => [keyOf(x), x])), list = SIS.hsList(sid).map(x => byKey.get(x.college + '|' + x.course)).filter(Boolean), may = SIS.hsMayApply(sid), lock = applyLock(J), lim = SIS.hsLimit(sid);
    [...AP.picks].forEach(k => { if (!list.some(x => keyOf(x) === k)) AP.picks.delete(k); });
    if (!list.length) { host.innerHTML = emptyGo('bookmark', 'No places saved yet', 'Find schools or colleges for ' + esc(J.fn) + ' and save the ones you like.', 'hs-apply:find', 'Find places'); return; }
    host.innerHTML = `<p class="subtle">${icon('lock', 'sm')} Put your favourite first. Only ${esc(J.fn)}’s parents see this list and its order. Schools and colleges do not.</p>`
      + `<div class="list card" id="ap-list">${list.map((x, i) => `<div class="li ap-row"><input type="checkbox" data-pick="${keyOf(x)}" aria-label="Choose ${esc(x.c.name)}, ${esc(x.k.name)}" ${AP.picks.has(keyOf(x)) ? 'checked' : ''}><span class="mv-num">${i + 1}</span>${placeIcon(x.c)}<div class="grow"><div class="li-title">${esc(x.c.name)}</div><div class="li-sub">${esc(x.k.name)} · ${esc(x.c.city)} · ${inr(x.c.yearly)} a year · apply by ${fmtDate(x.c.deadline)}</div></div>${placeState(x)}${x.a ? '' : `<span class="mv-fee"><b>${inr(x.c.fee)}</b><small>to apply</small></span>`}
        ${may ? `<span class="row" style="gap:2px"><button class="icon-btn" data-mv="${keyOf(x)}|-1" ${i ? '' : 'disabled'} aria-label="Move ${esc(x.c.short)} up">${icon('arrow-up', 'sm')}</button><button class="icon-btn" data-mv="${keyOf(x)}|1" ${i < list.length - 1 ? '' : 'disabled'} aria-label="Move ${esc(x.c.short)} down">${icon('arrow-down', 'sm')}</button><button class="icon-btn" data-rm="${keyOf(x)}" aria-label="Remove ${esc(x.c.short)}">${icon('trash', 'sm')}</button></span>` : ''}</div>`).join('')}</div>`
      + `<div class="mv-bar"><span class="grow" id="ap-sum"></span><button class="btn" id="ap-cmp">${icon('table', 'sm')} Compare 2 or 3</button><button class="btn primary" id="ap-go"></button></div>`;
    const picked = () => list.filter(x => AP.picks.has(keyOf(x))), again = () => { tabs(); drawList(host, J, tabs, redraw); };
    const upd = () => {
      const p = picked(), ok = p.filter(x => x.ok), over = lim.open + ok.length > lim.max, sum = ok.reduce((t, x) => t + x.c.fee, 0);
      $('#ap-sum', host).innerHTML = lock ? `${icon('lock', 'sm')} ${esc(lock)}` : !p.length ? `Tick places to compare them or to apply. ${lim.open} of ${lim.max} applications open.` : over ? `<b>Too many.</b> A child can have ${lim.max} applications open, and ${lim.open} ${lim.open === 1 ? 'is' : 'are'} open now.` : `<b>${p.length} ticked.</b> ${ok.length ? `Application fees ${inr(sum)} in one payment.` : 'You cannot apply to these.'}${ok.length && ok.length < p.length ? ` ${p.length - ok.length} cannot be applied to and will be left out.` : ''}`;
      const c = $('#ap-cmp', host); c.disabled = p.length < 2 || p.length > MAX_COMPARE; c.title = `Tick 2 or ${MAX_COMPARE} places to compare`;
      const b = $('#ap-go', host); b.disabled = !!lock || over || !ok.length; b.innerHTML = icon('send', 'sm') + (ok.length ? ` Apply to ${ok.length}` : ' Apply');
    };
    $$('[data-pick]', host).forEach(b => b.onchange = () => { AP.picks[b.checked ? 'add' : 'delete'](b.dataset.pick); upd(); });
    $$('[data-mv]', host).forEach(b => b.onclick = () => { const [cid, kid, step] = b.dataset.mv.split('|'); act(() => SIS.hsListMove(sid, cid, kid, +step), null, () => { again(); const f = [step, String(-step)].map(s => $(`[data-mv="${cid}|${kid}|${s}"]`, host)).find(x => x && !x.disabled); if (f) f.focus(); }); });
    $$('[data-rm]', host).forEach(b => b.onclick = () => { const [cid, kid] = b.dataset.rm.split('|'); act(() => SIS.hsListRemove(sid, cid, kid), 'Removed from My List', again); });
    $('#ap-cmp', host).onclick = () => compare(J, picked());
    $('#ap-go', host).onclick = () => applyMany(sid, picked().filter(x => x.ok).map(x => ({ cid: x.c.id, kid: x.k.id })), () => { AP.picks.clear(); Nav.go('hs-apply', 'applications'); });
    upd();
  }
  function compare(J, l) {
    const row = (label, f) => [`<b>${label}</b>`].concat(l.map(f)), rec = J.ready ? J.p.verified.record : SIS.hsSchoolRecord(J.sid), score = rec && rec.score != null ? rec.score + '%' : 'not available';
    modal({ title: 'Compare places for ' + esc(J.fn), icon: 'table', size: 'wide', foot: '<button class="btn primary" data-close>Close</button>', body: table([''].concat(l.map(x => esc(x.c.short))), [
      row('Course or class', x => esc(x.k.name)), row('Can apply?', x => x.a ? hb(x.a.status) : placeState(x)), row('Type', x => esc(x.c.kind)), row('City', x => esc(x.c.city)),
      row(`Minimum mark (${esc(J.fn)}: ${score})`, x => x.k.min ? x.k.min + '%' : 'None'), row('Seats left', x => `${Math.max(0, x.seats.free)} of ${x.seats.seats}`), row('Apply by', x => fmtDate(x.c.deadline)),
      row('Yearly fee', x => `<b>${inr(x.c.yearly)}</b>`), row('Application fee', x => inr(x.c.fee)), row('Seat fee', x => inr(SIS.seatFee(x.c.id, x.k.id))), row('If you cancel the seat', x => refundText(x.c.id)),
      row('Hostel', x => x.c.hostel ? 'Yes' : 'No'), row('Facilities', x => x.c.facilities.map(esc).join(', '))]) });
  }

  /* ---- Applications: offers to choose from, then every application ---- */
  function drawApplications(host, J, tabs, redraw) {
    const sid = J.sid, n = a => SIS.hsChoice(sid, a.college, a.course), order = a => n(a) || 99, offers = J.offers.slice().sort((a, b) => order(a) - order(b)), open = J.apps.filter(a => !HS.CLOSED.includes(a.status)).sort((a, b) => order(a) - order(b)), closed = J.apps.filter(a => HS.CLOSED.includes(a.status));
    if (!J.apps.length) { host.innerHTML = emptyGo('send', 'No applications yet', 'Save places you like, then apply to several at once.', SIS.hsList(sid).length ? 'hs-apply:list' : 'hs-apply:find', SIS.hsList(sid).length ? 'Open My List' : 'Find places'); return; }
    host.innerHTML = (offers.length ? card(`${icon('award', 'sm')} ${offers.length > 1 ? 'Compare your offers' : 'Your offer'}`, table(['Place', 'Yearly fee', 'Seat fee', 'If you cancel', 'Answer by', ''], offers.map(a => { const c = college(a.college), cd = a.decision.condition; return [`<b>${esc(c.short)}</b> ${choiceTag(n(a))}<div class="subtle">${esc(courseName(a.college, a.course))}</div>${cd && cd.status !== 'Condition met' ? `<div class="subtle">${esc(condText(cd))}</div>` : ''}`, inr(c.yearly), inr(SIS.seatFee(a.college, a.course)), refundText(a.college), fmtDate(a.decision.expires), `<button class="btn sm primary" data-seat="${a.id}">${J.seat ? 'Switch seat' : 'Confirm seat'}</button>`]; })) + '<p class="subtle mt">You can confirm one seat. Your other open applications are then withdrawn, except waiting lists you choose to keep.</p>').replace('<div class="card">', '<div class="card mb">') : '')
      + (open.length ? `<div class="grid g2">${open.map(a => appCard(a, 'hs-family', n(a))).join('')}</div>` : '<p class="muted">No open applications.</p>')
      + (closed.length ? `<details class="mt"><summary class="subtle">Closed applications (${closed.length})</summary><div class="grid g2 mt">${closed.map(a => appCard(a, 'hs-family')).join('')}</div></details>` : '')
      + (J.seat ? `<p class="mt"><button class="link" data-go="hs-move">Continue in Change School or College</button> ${J.lv && J.lv.status !== 'To confirm' ? 'to follow the leaving request and the Transfer Certificate.' : 'to confirm the last day at school.'}</p>` : '');
    $$('[data-seat]', host).forEach(b => b.onclick = () => confirmSeat(SIS.hsApp(b.dataset.seat), redraw));
  }

  /* ============================ School & College portal: a parent's overview, all children together ============================ */
  function familyHome(el) {
    const fam = SIS.hsFamily().map(k => journey(k.student.id)), redraw = () => Nav.route();
    if (!fam.length) { el.innerHTML = pageHead('Overview', '') + empty('graduation', 'Nothing here yet', 'Add a child who studies at another school, or ask the school for help.') + `<div class="row" style="justify-content:center"><button class="btn primary" id="fh-add">Add a child</button></div>`; $('#fh-add', el).onclick = () => addChild(); return; }
    const next = fam.map(J => nextFor(J)), apps = [].concat(...fam.map(J => J.apps.map(a => ({ a, J })))), n = s => apps.filter(x => s.includes(x.a.status)).length, todo = next.filter(x => x.btn && ['warn', 'bad'].includes(x.tone)).length;
    const steps = J => [['Records', J.ready ? 'done' : 'now'], ['Applied', J.sent.length ? 'done' : J.ready ? 'now' : ''], ['Seat', J.seat || J.joined ? 'done' : J.offers.length ? 'now' : ''], ['Moved', J.joined ? 'done' : J.seat || J.lv ? 'now' : '']];
    const tcText = lv => lv && ['TC issued', 'Moved'].includes(lv.status) ? 'Transfer Certificate ' + (lv.tcNo || 'issued') : lv && lv.status === 'Requested' ? 'Waiting for the Principal' : 'Transfer Certificate not issued yet';
    const moveText = J => {
      const s = J.seat || J.joined, lv = J.lv, to = s ? college(s.college).name : lv && lv.elsewhere;
      const parts = !to ? ['Records: ' + (J.p.status === 'Draft' ? 'not requested yet' : J.p.status)] : J.joined ? ['Joined on ' + fmtDate(J.joined.joined)] : [s ? courseName(s.college, s.course) : '', lv && lv.lastDay ? 'Last day ' + fmtDate(lv.lastDay) + (lv.status === 'To confirm' ? ' (to confirm)' : '') : '', tcText(lv)];
      return `<div class="li-title">${esc(J.schoolName || 'Current school')}${to ? ' → ' + esc(to) : ''}</div><div class="li-sub">${esc(parts.filter(Boolean).join(' · '))}</div>`;
    };
    const appRow = (a, J, who) => `<div class="li clickable" data-go="hs-family:${a.id}">${placeIcon(college(a.college))}<div class="grow"><div class="li-title">${esc(college(a.college).name)}</div><div class="li-sub">${who ? esc(J.st.name) + ' · ' : ''}${esc(courseName(a.college, a.course))}</div></div>${hb(a.status)}</div>`;
    const kid = (J, i) => { const nx = next[i], live = J.apps.filter(a => !HS.CLOSED.includes(a.status)), saved = SIS.hsList(J.sid).length;
      return `<div class="card mb"><div class="row wrap" style="gap:14px">${avatar(J.st.name, 'lg')}<div class="grow"><h3>${esc(J.st.name)}</h3><div class="subtle">${esc(SIS.hsTargetLabel(J.sid))} · ${esc(J.schoolName)}</div></div></div>
        <div class="callout ${nx.tone} mt mb">${icon(nx.tone === 'good' ? 'check-circle' : nx.tone === 'info' ? 'info' : 'bell')}<span class="grow">${nx.text}</span>${nx.btn ? `<button class="btn sm primary" data-next="${i}">${esc(nx.btn)}</button>` : ''}</div>
        <div class="grid g2"><section class="fh-part"><div class="row between mb"><h4>${icon('graduation', 'sm')} ${APPLY}</h4><button class="btn sm" data-open="${J.sid}|hs-apply" aria-label="${APPLY}: ${esc(J.st.name)}">Open</button></div>${live.length ? `<div class="list">${live.slice(0, 3).map(a => appRow(a, J)).join('')}</div>${live.length > 3 ? `<p class="subtle">${live.length - 3} more</p>` : ''}` : `<p class="muted">No applications yet.${saved ? ` ${saved} place${saved > 1 ? 's' : ''} saved.` : ' Find places and apply to several at once.'}</p>`}</section>
        <section class="fh-part"><div class="row between mb"><h4>${icon('swap', 'sm')} Change School or College</h4><button class="btn sm" data-open="${J.sid}|hs-move" aria-label="Change School or College: ${esc(J.st.name)}">Open</button></div>${moveText(J)}<div class="fh-steps">${steps(J).map(s => `<span class="${s[1]}">${icon(s[1] === 'done' ? 'check-circle' : s[1] === 'now' ? 'clock' : 'circle', 'sm')} ${s[0]}</span>`).join('')}</div></section></div></div>`; };
    const when = x => (lastLog(x.a) || {}).at || '', recent = apps.slice().sort((x, y) => when(x) < when(y) ? 1 : -1).slice(0, 6);
    el.innerHTML = pageHead('Overview', `${esc(App.me().name)} · ${fam.map(J => esc(J.fn)).join(', ')}`, `<button class="btn" id="fh-add">${icon('plus', 'sm')} Add a child who studies elsewhere</button>`)
      + `<div class="callout info mb">${icon('shield')}<span>Apply to several schools or colleges with <b>one school-checked record</b>, and follow each move until your child joins. You see only your own children.</span></div>`
      + `<div class="kpi-row mb">${stat({ icon: 'bell', tint: 'amber', label: 'Needs you now', value: todo })}${stat({ icon: 'send', tint: 'indigo', label: 'In review', value: n(['Submitted', 'Under review', 'Action needed', 'Awaiting student consent']) })}${stat({ icon: 'award', tint: 'pink', label: 'Offers', value: fam.reduce((t, J) => t + J.offers.length, 0), sub: n(['Waitlisted']) + ' on a waiting list' })}${stat({ icon: 'check-circle', tint: 'teal', label: 'Seats confirmed', value: n(HS.WON) })}${stat({ icon: 'swap', tint: 'indigo', label: 'Moves in progress', value: fam.filter(J => (J.seat || J.lv) && !J.joined).length })}</div>`
      + fam.map(kid).join('') + card('Latest applications', recent.length ? `<div class="list">${recent.map(x => appRow(x.a, x.J, true)).join('')}</div>` : empty('send', 'No applications yet', 'Applications for all your children appear here.'));
    $('#fh-add', el).onclick = () => addChild();
    $$('[data-open]', el).forEach(b => b.onclick = () => { const [sid, page] = b.dataset.open.split('|'); pickChild(sid, page); });
    $$('[data-next]', el).forEach(b => b.onclick = () => { const i = +b.dataset.next; S().session.childId = fam[i].sid; State.save(); goNext(next[i], fam[i].sid, redraw); });
  }
  SISUI.hsFamilyHome = familyHome;

  /* ============================ Applications (student list) and one application (family) ============================ */
  Nav.register('hs-applications', { title: 'My Applications', under: 'hs-move', who: ['student'], render(el, param) {
    const sid = subject(); if (!sid) return noChild(el);
    if (param) { const a = SIS.hsApp(param); if (!a || a.student !== sid) { el.innerHTML = empty('search', 'Application not found', ''); return; } return familyDetail(el, a); }
    const l = SIS.hsApps(sid).filter(a => a.status !== 'Draft');
    el.innerHTML = pageHead('My Applications', 'Your parent applies using your checked records. Follow each application here.', '', crumbsTo('Applications'))
      + (l.length ? `<div class="grid g2">${l.map(a => appCard(a, 'hs-applications')).join('')}</div>` : empty('send', 'No applications yet', 'Your parent applies from the parent portal.'));
  } });
  function appCard(a, page, choice) {
    const c = college(a.college), lg = lastLog(a);
    return `<div class="card hover" data-go="${page}:${a.id}" style="cursor:pointer;border-left:4px solid ${c.color}"><div class="row between"><h3>${esc(c.short)} ${choiceTag(choice)}</h3>${hb(a.status)}</div><div class="muted">${esc(courseName(a.college, a.course))} · ${esc(c.city)}</div><div class="subtle mt">${lg ? esc(lg.text) + ' · ' + fmtDate(lg.at, 'time') : ''}</div>${a.status === 'Offer' && a.decision ? `<div class="badge good mt">The offer ${ends(a.decision.expires)}</div>` : ''}${a.status === 'Action needed' ? `<div class="badge warn mt">${icon('alert', 'sm')} The college needs something</div>` : ''}${a.status === 'Awaiting student consent' ? `<div class="badge warn mt">${icon('users', 'sm')} Waiting for the student to agree</div>` : ''}</div>`;
  }
  function timeline(a) {
    const order = ['Draft', 'Awaiting student consent', 'Submitted', 'Under review', 'Decision', 'Seat confirmed', 'Joined'];
    const at = a.status === 'Action needed' ? 'Under review' : ['Offer', 'Waitlisted', 'Not selected', 'Declined by student'].includes(a.status) ? 'Decision' : a.status;
    const list = order.filter(s => s !== 'Awaiting student consent' || (a.consent && a.consent.needed)), idx = list.indexOf(at), names = { Draft: 'Prepared', 'Awaiting student consent': 'Student agrees', Submitted: 'Sent', 'Under review': 'Reviewed', Decision: 'Decision', 'Seat confirmed': 'Seat confirmed', Joined: 'Joined' };
    if (a.status === 'Withdrawn') return `<div class="callout mb">${icon('x-circle')}<span><b>Withdrawn</b> on ${fmtDate(a.withdrawn && a.withdrawn.at)}${a.withdrawn && a.withdrawn.reason ? ' · ' + esc(a.withdrawn.reason) : ''}. The college can no longer see the details.</span></div>`;
    if (a.status === 'Offer expired') return `<div class="callout mb">${icon('clock')}<span><b>The offer expired</b> on ${fmtDate(a.decision.expires)} without a seat confirmation. The college no longer keeps the details.</span></div>`;
    if (a.status === 'Seat cancelled') return `<div class="callout mb">${icon('x-circle')}<span><b>Seat cancelled</b> on ${fmtDate(a.cancelled.at)} · ${esc(a.cancelled.reason)}. Refund ${inr(a.cancelled.refund)} (${esc(a.cancelled.why)}).</span></div>`;
    return `<div class="hs-steps sm">${list.map((s, i) => `<div class="hs-step ${i < idx || (i === idx && ['Seat confirmed', 'Joined'].includes(s)) ? 'done' : i === idx ? 'now' : ''}"><span class="hs-dot">${icon(i < idx || (i === idx && ['Seat confirmed', 'Joined'].includes(s)) ? 'check' : 'circle', 'sm')}</span><div><b>${names[s]}</b></div></div>`).join('')}</div>`;
  }
  // One application, for the family. Parents prepare, pay, withdraw, confirm, switch or cancel the seat. An adult student agrees first.
  function familyDetail(el, a) {
    const c = college(a.college), parentView = isParent(), redraw = () => Nav.route(), name = SIS.get('students', a.student).name, fn = first(name), adult = SIS.hsNeedsStudent(a.student), sf = SIS.seatFee(a.college, a.course), course = courseName(a.college, a.course), cd = a.decision && a.decision.condition;
    const seatNow = SIS.hsApps(a.student).find(x => x.status === 'Seat confirmed' && x.id !== a.id), actions = [];
    if (parentView) {
      if (a.status === 'Draft') actions.push(`<button class="btn" id="fd-del">${icon('trash', 'sm')} Delete draft</button><button class="btn primary" id="fd-cont">Continue</button>`);
      if (HS.ACTIVE.includes(a.status)) actions.push(`<button class="btn danger" id="fd-wd">Withdraw</button>`);
      if (c.onPlatform === false && ['Submitted', 'Under review', 'Waitlisted'].includes(a.status)) actions.push(`<button class="btn" id="fd-rec">Record their decision</button>`);
      if (a.status === 'Offer') actions.push(`<button class="btn" id="fd-dec">Decline offer</button><button class="btn primary" id="fd-seat">${icon('wallet', 'sm')} ${seatNow ? 'Switch seat' : 'Confirm seat'} · ${inr(sf)}</button>`);
      if (a.status === 'Seat confirmed') actions.push(`<button class="btn" id="fd-cancel">Cancel seat</button>`);
    } else {
      if (a.status === 'Awaiting student consent') actions.push(`<button class="btn" id="fd-no">Do not agree</button><button class="btn primary" id="fd-yes">${icon('check', 'sm')} Agree and send</button>`);
      else if (adult && HS.ACTIVE.includes(a.status)) actions.push(`<button class="btn danger" id="fd-wd">Withdraw my consent</button>`);
      if (adult && a.status === 'Offer') actions.push(`<button class="btn" id="fd-dec">Decline offer</button>`);
    }
    const declined = a.status === 'Draft' && a.consent && a.consent.status === 'Declined';
    const callout = declined ? `<div class="callout bad mb">${icon('alert')}<span>${parentView ? esc(fn) + ' did not agree to this application' : 'You did not agree to this application'}${a.consent.note ? ': “' + esc(a.consent.note) + '”' : ''}. Nothing was sent. ${parentView ? 'You can change it and send it again.' : 'Your parent can change it and send it again.'}</span></div>`
      : a.status === 'Awaiting student consent' ? `<div class="callout warn mb">${icon('users')}<span>${parentView ? `<b>Waiting for ${esc(fn)} to agree.</b> ${esc(fn)} is 18 or over, so nothing is sent until ${esc(fn)} agrees. The application fee is charged then.` : `<b>Your parent wants to send this application.</b> Check what ${esc(c.short)} will receive below. Nothing is sent until you agree.`}</span></div>`
      : a.status === 'Offer' ? `<div class="callout good mb">${icon('award')}<span><b>${cd && cd.status !== 'Condition met' ? 'Provisional offer' : 'Offer'} from ${esc(c.name)}.</b> ${esc(a.decision.note)}${cd ? ' ' + esc(condText(cd)) + '.' : ''} ${parentView ? `Pay the seat confirmation fee of <b>${inr(sf)}</b>; the offer ${ends(a.decision.expires)}.${seatNow ? ' This would replace the seat at ' + esc(college(seatNow.college).short) + '.' : ' Confirming withdraws ' + esc(fn) + '’s other open applications, except waiting lists you keep.'}` : `Your parent confirms the seat; the offer ${ends(a.decision.expires)}.`}</span></div>`
      : a.status === 'Waitlisted' ? `<div class="callout mb">${icon('clock')}<span><b>Waiting list.</b> ${esc(a.decision.note)}</span></div>`
      : a.status === 'Not selected' ? `<div class="callout bad mb">${icon('info')}<span>${esc(c.short)} did not offer a place${a.decision && a.decision.note ? ': ' + esc(a.decision.note) : ''}.${a.cancelled ? ' The seat fee is refunded in full: ' + inr(a.cancelled.refund) + '.' : ''} The college no longer keeps the details.</span></div>`
      : a.status === 'Seat confirmed' ? `<div class="callout good mb">${icon('check-circle')}<span><b>Seat confirmed at ${esc(c.name)}</b> for ${esc(course)}. Seat fee ${inr(a.seat.amount)} paid on ${fmtDate(a.seat.at)} · receipt ${esc(a.seat.ref)}.${cd ? ' ' + esc(condText(cd)) + '.' : ''} Next steps are on the <a data-go="hs-move">${esc(hub())}</a> page.</span></div>`
      : a.status === 'Joined' ? `<div class="callout good mb">${icon('check-circle')}<span><b>${esc(fn)} joined ${esc(c.name)}</b> on ${fmtDate(a.joined)}. The move is complete.</span></div>` : '';
    const req = a.requests.length ? card('Requests from the college', a.requests.map(r => `<div class="mb"><div><b>${esc(r.text)}</b> <span class="subtle">${fmtDate(r.at, 'time')}</span></div>${r.reply ? `<div class="subtle">${icon('send', 'sm')} Reply: ${esc(r.reply.text)}${r.reply.file ? ' · ' + esc(r.reply.file) : ''}</div>` : a.status === 'Action needed' ? `<div class="form-grid mt" id="fd-r">${field('Your reply', area('text'), true)}${field('Attach a file (optional)', '<input class="input" type="file" name="file" accept=".pdf,.jpg,.jpeg,.png">', true)}</div><button class="btn primary sm" id="fd-send">Send reply</button>` : ''}</div>`).join('')).replace('<div class="card">', '<div class="card mb">') : '';
    const views = a.views.length ? `<p class="subtle">${icon('eye', 'sm')} Opened by ${a.views.map(v => esc(v.name) + ' on ' + fmtDate(v.at, 'time')).join(', ')}.</p>` : a.sent ? `<p class="subtle">${icon('eye', 'sm')} Not opened yet.</p>` : '';
    const link = a.link ? `<p class="subtle">${icon('send', 'sm')} ${esc(c.short)} is not on the app. It received a secure link and a PDF at ${esc(a.link.email)}${a.link.views.length ? ' and opened it' : ''}. <a href="#/application/${a.link.token}">Open the secure link (demo)</a></p>` : '';
    el.innerHTML = pageHead(`${esc(c.short)} · ${esc(course)}`, `${esc(name)} · Application ${esc(a.id)} · ${esc(c.city)}`, hb(a.status) + actions.join(''), appCrumbs(c.short))
      + timeline(a) + callout + req + feeCard(a)
      + `<div class="row between mt mb"><h2 style="margin:0">What ${esc(c.short)} ${a.sent ? 'received' : 'will receive'}</h2><span class="subtle">${a.consent ? 'Consent: ' + hb(a.consent.status) + (a.consent.by && a.consent.status !== 'Pending' ? ' ' + esc(SIS.userName(a.consent.by)) : '') : ''}</span></div>${views}${link}`
      + (a.status === 'Draft' ? empty('edit', 'Not prepared yet', 'The copy for the college is made when the application is sent.') : snapshotHTML(a.snapshot, { sealed: true }))
      + card('History', `<div class="list">${a.log.slice().reverse().map(l => `<div class="li"><div class="grow"><div class="li-title" style="font-weight:550">${esc(l.text)}</div><div class="li-sub">${esc(SIS.userName(l.by))} · ${fmtDate(l.at, 'time')}</div></div></div>`).join('')}</div>`).replace('<div class="card">', '<div class="card mt">');
    const on = (q, f) => { const b = $(q, el); if (b) b.onclick = f; };
    on('#fd-cont', () => applyMany(a.student, [{ cid: a.college, kid: a.course, draft: a }], redraw));
    on('#fd-del', () => UI.confirmBox('Delete this draft?', 'Nothing has been sent, so nothing is shared.', 'Delete', () => act(() => SIS.hsDeleteDraft(a.id), 'Draft deleted', () => Nav.go('hs-apply', 'applications')), true));
    on('#fd-yes', () => UI.confirmBox('Agree and send?', `${esc(c.name)} will receive the details shown on this page, for this application only. Your parent pays the application fee of ${inr(a.fee.amount)}. You can withdraw your consent at any time before a decision.`, 'Agree and send', () => act(() => SIS.hsConsent(a.id, true), 'Sent to ' + c.short, redraw)));
    on('#fd-no', () => modal({ title: 'Do not agree', icon: 'x-circle', okText: 'Do not agree', body: `<p class="muted" style="margin-top:0">Nothing will be sent. Your parent can change the application and ask again.</p>${field('Message for your parent (optional)', area('note'))}`, onOk: m => act(() => SIS.hsConsent(a.id, false, formData(m).note), 'Not sent', redraw) }));
    on('#fd-wd', () => modal({ title: parentView ? 'Withdraw application' : 'Withdraw your consent', icon: 'x-circle', okText: 'Withdraw', body: `<p class="muted" style="margin-top:0">${esc(c.short)} will no longer be able to see the details. This cannot be undone.</p>${field('Reason (optional)', area('reason'))}`, onOk: m => act(() => SIS.hsWithdraw(a.id, formData(m).reason), 'Withdrawn', redraw) }));
    on('#fd-seat', () => confirmSeat(a, redraw));
    on('#fd-cancel', () => cancelSeat(a, redraw));
    on('#fd-rec', () => modal({ title: `Record ${esc(c.short)}’s decision`, icon: 'award', okText: 'Save', body: `<p class="muted" style="margin-top:0">${esc(c.short)} is not on the app. If they told you their decision by phone or email, record it here.</p>${field('Decision', select('decision', [['Offer', 'They offered a place'], ['Waitlisted', 'Waiting list'], ['Not selected', 'Not selected']]))}${field('Note', area('note'))}`, onOk: m => { const f = formData(m); return act(() => SIS.hsRecordDecision(a.id, f.decision, f.note), 'Decision recorded', redraw); } }));
    on('#fd-dec', () => UI.confirmBox('Decline this offer?', `${esc(c.short)} will be told, and will no longer keep the details.`, 'Decline', () => act(() => SIS.hsDeclineOffer(a.id), 'Offer declined', redraw), true));
    on('#fd-send', () => { const f = formData($('#fd-r', el)); act(() => SIS.hsReply(a.id, { text: f.text, file: fileName(f.file) }), 'Reply sent', redraw); });
  }

  /* ============================ Recommendations (student or parent, college applications only) ============================ */
  Nav.register('hs-recs', { title: 'Recommendations', under: 'hs-move', who: ['parent', 'student'], render(el) {
    const sid = subject(); if (!sid) return noChild(el); const l = SIS.hsRecs(sid), who = SIS.hsRecommenders(sid), fn = first(SIS.get('students', sid).name);
    if (!SIS.hsNeeds(sid).recs) { el.innerHTML = pageHead('Recommendations · ' + esc(fn), '', '', crumbsTo('Recommendations')) + empty('mail', 'Not needed for a school move', 'Recommendation letters are for college applications after Class X or Class XII.'); return; }
    if (!who.length && !l.length) { el.innerHTML = pageHead('Recommendations · ' + esc(fn), '', '', crumbsTo('Recommendations')) + empty('mail', 'No one to ask here', 'Letters come from teachers at a school on the app. Ask the current school for a letter and add it as a document.'); return; }
    el.innerHTML = pageHead('Recommendations' + (isParent() ? ' · ' + esc(fn) : ''), 'A teacher or the principal writes once. The same sealed letter can go with any college application.', `<button class="btn primary" id="rc-n">${icon('plus', 'sm')} Ask someone</button>`, crumbsTo('Recommendations'))
      + `<div class="callout info mb">${icon('lock')}<span>Letters are sealed, as in most admission systems. The family can see who has written one and choose which applications it goes with, but not what it says. You can ask up to three people.</span></div>`
      + (l.length ? `<div class="grid g2">${l.map(r => card(esc(r.byName), kv([['Role', esc(r.role)], ['Asked on', fmtDate(r.at)], ['Status', hb(r.status)], [r.status === 'Declined' ? 'Reply' : 'Written on', r.status === 'Declined' ? esc(r.reply) : r.done ? fmtDate(r.done) : '—']]) + (r.status === 'Submitted' ? `<p class="subtle mt">${icon('lock', 'sm')} Sealed letter ready to attach.</p>` : ''))).join('')}</div>` : empty('mail', 'No requests yet', 'Ask a teacher who knows the student’s work well.'));
    $('#rc-n', el).onclick = () => modal({ title: 'Ask for a recommendation', icon: 'mail', body: `${field('Who', select('by', who.map(x => [x.id, x.name + ' · ' + x.role])))}${field('Message (optional)', area('note', 'We are applying to colleges. Would you be able to write a recommendation?'))}`, onOk: m => act(() => SIS.hsRequestRec(sid, formData(m)), 'Request sent', Nav.route) });
  } });

  /* ============================ Parent: one application ============================ */
  Nav.register('hs-family', { title: 'Application', under: 'hs-apply', who: ['parent'], render(el, param) {
    if (!param) return applyPage(el, 'applications');
    const a = SIS.hsApp(param); if (!a || !SIS.hsFamily().some(k => k.student.id === a.student)) { el.innerHTML = empty('search', 'Application not found', ''); return; }
    familyDetail(el, a);
  } });

  /* ============================ Recommendation Requests (teacher, principal) ============================ */
  Nav.register('hs-recommend', { title: 'Recommendation Requests', render(el) {
    const l = SIS.hsRecsForMe().sort((a, b) => (a.status === 'Requested' ? 0 : 1) - (b.status === 'Requested' ? 0 : 1) || (a.at < b.at ? 1 : -1));
    el.innerHTML = pageHead('Recommendation Requests', 'Write once. The letter is sealed and sent with each application the family chooses.')
      + `<div class="kpi-row mb">${stat({ icon: 'mail', tint: 'amber', label: 'Waiting for you', value: l.filter(r => r.status === 'Requested').length })}${stat({ icon: 'check-circle', tint: 'teal', label: 'Written', value: l.filter(r => r.status === 'Submitted').length })}</div>`
      + (l.length ? `<div class="grid g2">${l.map(r => card(esc(r.name), kv([['Class', esc(r.class) + ' · ' + esc(r.campus)], ['Average', pc(r.score)], ['Attendance', pc(r.att)], ['Asked on', fmtDate(r.at)], ['Message', esc(r.note) || '—'], ['Status', hb(r.status)]]) + (r.status === 'Requested' ? `<div class="row mt"><button class="btn sm" data-dn="${r.id}">Decline</button><button class="btn sm primary" data-w="${r.id}">${icon('edit', 'sm')} Write</button></div>` : r.status === 'Submitted' ? `<details class="mt"><summary class="subtle">Your letter · ${fmtDate(r.done)}</summary><p class="hs-text">${esc(r.text)}</p></details>` : `<p class="subtle mt">Declined: ${esc(r.reply)}</p>`), esc(r.role))).join('')}</div>` : empty('mail', 'No requests', 'Families ask from the Recommendations page.'));
    $$('[data-w]', el).forEach(b => b.onclick = () => { const r = l.find(x => x.id === b.dataset.w); modal({ title: 'Recommendation for ' + esc(r.name), icon: 'edit', size: 'wide', okText: 'Submit', body: `<p class="muted" style="margin-top:0">The student and parents will not see this text. Colleges receive it only with the applications the family chooses.</p>${field('Letter (at least 80 characters)', `<textarea class="textarea" name="text" rows="9" maxlength="3000"></textarea><div class="subtle" id="rw-n">0 characters</div>`)}`, onOpen: m => { const t = $('[name=text]', m); t.oninput = () => { $('#rw-n', m).textContent = t.value.length + ' characters'; }; }, onOk: m => act(() => SIS.hsWriteRec(r.id, formData(m)), 'Recommendation submitted', Nav.route) }); });
    $$('[data-dn]', el).forEach(b => b.onclick = () => SISUI.reasonBox('Decline the request', 'Decline', reason => act(() => SIS.hsWriteRec(b.dataset.dn, { decline: true, note: reason }), 'Request declined', Nav.route), 'The family will see your reason and can ask someone else.'));
  } });

  /* ============================ Admissions Desk (school) ============================ */
  const LEAVE_LABEL = { 'To confirm': 'Waiting for the parent', Requested: 'Waiting for the Principal', 'TC issued': 'TC issued', Moved: 'Joined' };
  Nav.register('hs-desk', { title: 'Admissions Desk', render(el, param) {
    const rows = SIS.hsDesk(), q = SIS.hsVerifyQueue(), fx = SIS.hsCorrections(), lv = SIS.hsLeavingList(), late = SIS.hsOverdue(), can = id => SIS.can('higher', 'M', SIS.homeCampus(id)), multi = SIS.viewCampuses('higher', 'V').length > 1;
    let tab = ['queue', 'corrections', 'leaving', 'students', 'report'].includes(param) ? param : q.length || !fx.length ? 'queue' : 'corrections';
    const going = rows.filter(r => r.confirmed), waitingLv = lv.filter(r => r.w && r.w.status === 'Requested');
    el.innerHTML = pageHead('Admissions Desk', 'Send each child’s records once, approve leaving, and see where students are going.')
      + `<div class="kpi-row mb">${stat({ icon: 'users', tint: 'indigo', label: 'Students on the desk', value: rows.length, sub: 'Class X and XII, and any child with records' })}${stat({ icon: 'shield', tint: 'pink', label: 'Records requests', value: q.length, sub: late.length ? `<span style="color:var(--bad)">${late.length} overdue</span>` : 'None overdue' })}${stat({ icon: 'check-circle', tint: 'teal', label: 'Records verified', value: rows.filter(r => r.status === 'Verified').length })}${stat({ icon: 'award', tint: 'teal', label: 'Seats confirmed', value: going.length })}${stat({ icon: 'logout', tint: 'amber', label: 'Leaving to approve', value: waitingLv.length })}</div><div id="hd-tabs"></div><div id="hd-b"></div>`;
    UI.tabs($('#hd-tabs', el), [{ id: 'queue', label: 'Records requests', count: q.length }, { id: 'corrections', label: 'Corrections', count: fx.length }, { id: 'leaving', label: 'Leaving', count: lv.length }, { id: 'students', label: 'All students', count: rows.length }, { id: 'report', label: 'Report' }], tab, t => { tab = t; body(); });
    const host = $('#hd-b', el), who = sid => SIS.get('students', sid), redraw = t => Nav.go('hs-desk', t || tab);
    function body() {
      if (tab === 'queue') { host.innerHTML = (late.length ? `<div class="callout bad mb">${icon('clock', 'sm')}<span><b>${late.length} request${late.length > 1 ? 's are' : ' is'} past the due date.</b> Families are waiting to apply. School Admins see this too.</span></div>` : '') + (q.length ? table(['Student', 'Class', 'Applying for', multi ? 'Campus' : null, 'Asked on', 'Due by', 'Complete', ''].filter(x => x !== null), q.slice().sort((a, b) => (a.due || '') < (b.due || '') ? -1 : 1).map(p => { const e = SIS.currentOf(p.student) || SIS.enrolments(p.student).slice(-1)[0]; return [SISUI.person(who(p.student)), esc(SIS.classOf(e)), esc(SIS.hsTargetLabel(p.student)), multi ? campusName(e.campus) : null, fmtDate(p.asked), fmtDate(p.due) + (p.due < SIS.TODAY ? ' ' + hb('Overdue') : ''), SIS.hsComplete(p) + '%', `<button class="btn sm primary" data-rv="${p.student}">Review</button>`].filter(x => x !== null); })) : empty('check-circle', 'Nothing to send', 'Families ask from the Change School or College page.')); }
      if (tab === 'corrections') { host.innerHTML = fx.length ? table(['Student', 'What', 'On record', 'Asked for', 'Reason', ''], fx.map(({ p, c }) => [SISUI.person(who(p.student)), esc(c.label), esc(c.current) || '—', `<b>${esc(c.value)}</b>`, esc(c.reason), can(p.student) ? `<div class="row" style="gap:6px;justify-content:flex-end"><button class="btn sm" data-fx="${p.student}|${c.id}|0">Decline</button><button class="btn sm primary" data-fx="${p.student}|${c.id}|1">Accept</button></div>` : ''])) + `<p class="subtle mt">Accepting a name, date of birth, gender or address change updates the student record. If the records were verified, the Academic Record is revoked and they must be verified again.</p>` : empty('check-circle', 'No correction requests', ''); }
      if (tab === 'leaving') { host.innerHTML = `<div class="callout info mb">${icon('info', 'sm')}<span>When a parent confirms a seat, the leaving request is prepared. The parent confirms the last day; the Principal approves; the Transfer Certificate is issued and sent with the application. <b>For Classes I to VIII, unpaid fees never hold back the TC</b>: the dues stay on the fee account.</span></div>`
        + (lv.length ? table(['Student', 'Class', 'Going to', 'Last day', 'Status', 'TC', ''], lv.map(r => { const e = SIS.currentOf(r.sid) || SIS.enrolments(r.sid).slice(-1)[0], ok = r.w && r.w.status === 'Requested' && SIS.can('transfers', 'A', r.w.campus, 'campus');
          return [SISUI.person(who(r.sid)), esc(SIS.classOf(e)), r.a ? esc(college(r.a.college).name) : esc(r.lv.elsewhere || '—'), fmtDate(r.lv.lastDay), hb(r.lv.status === 'Requested' ? 'Requested' : r.lv.status) + `<div class="subtle">${esc(LEAVE_LABEL[r.lv.status] || '')}</div>`, r.lv.tcNo ? `<button class="link" data-tc="${r.lv.tc}">${esc(r.lv.tcNo)}</button>` : '—', ok ? `<div class="row" style="gap:6px;justify-content:flex-end"><button class="btn sm" data-wn="${r.w.id}">Return</button><button class="btn sm primary" data-wy="${r.w.id}">Approve and issue TC</button></div>` : r.w && r.w.status === 'Requested' ? '<span class="subtle">The Principal approves</span>' : '']; })) : empty('logout', 'No one is leaving yet', ''))
        + (going.length ? `<div class="row mt mb"><h3 class="grow" style="margin:0">Where students are going</h3><button class="btn sm" id="hd-csv">${icon('download', 'sm')} Export</button></div>` + table(['Student', 'Class', 'Going to', 'Course or class', 'Status'], going.map(r => [SISUI.person(who(r.sid)), esc(r.cls), esc(college(r.confirmed.college).name), esc(courseName(r.confirmed.college, r.confirmed.course)), hb(r.confirmed.status)])) : '');
        const x = $('#hd-csv', host); if (x) x.onclick = () => csv('student-destinations', ['Student', 'Number', 'Class', 'Going to', 'Course or class', 'Status'], going.map(r => [r.name, who(r.sid).no, r.cls, college(r.confirmed.college).name, courseName(r.confirmed.college, r.confirmed.course), r.confirmed.status])); }
      if (tab === 'students') { dataTable(host, { rows, pageSize: 12, placeholder: 'Search students…', text: r => r.name + r.cls, filters: [{ label: 'All records stages', options: ['Not started', 'Draft', 'Awaiting verification', 'Changes requested', 'Verified', 'Re-verification needed'], fn: (r, v) => r.status === v }, { label: 'All kinds', options: [['SCHOOL', 'Another school'], ['XI', 'After Class X'], ['UG', 'After Class XII']], fn: (r, v) => r.level === v }], cols: [{ label: 'Student', sort: r => r.name, render: r => SISUI.person(who(r.sid), r.alumni ? 'Former student' : who(r.sid).no) }, { label: 'Class', sort: r => r.cls, render: r => esc(r.cls) + (multi ? `<div class="subtle">${esc(SIS.campusLabel(r.campus))}</div>` : '') }, { label: 'Applying for', sort: r => r.target, render: r => esc(r.target) }, { label: 'Records', sort: r => r.status, render: r => hb(r.status) + (r.overdue ? ' ' + hb('Overdue') : '') }, { label: 'Complete', sort: r => r.complete, render: r => `<div style="min-width:70px">${bar(r.complete, r.complete === 100 ? 'var(--good)' : null, 'thin')}<small>${r.complete}%</small></div>` }, { label: 'Applications', sort: r => r.apps, render: r => r.apps || '—' }, { label: 'Seat', render: r => r.confirmed ? esc(college(r.confirmed.college).short) : '—' }, { label: 'Leaving', render: r => r.leaving ? hb(r.leaving) : '—' }], onRow: r => review(r.sid) }); }
      if (tab === 'report') reportInto(host);
      $$('[data-rv]', host).forEach(b => b.onclick = () => review(b.dataset.rv));
      $$('[data-tc]', host).forEach(b => b.onclick = () => SISUI.certificate(b.dataset.tc));
      $$('[data-wy]', host).forEach(b => b.onclick = () => UI.confirmBox('Approve and issue the Transfer Certificate?', 'The enrolment ends on the last day, the TC is issued and sent with the confirmed application, and the record is released in UDISE+ for the new school.', 'Approve', () => act(() => SIS.decideWithdrawal(b.dataset.wy, true), 'Approved. Transfer Certificate issued and sent', () => redraw('leaving'))));
      $$('[data-wn]', host).forEach(b => b.onclick = () => SISUI.reasonBox('Return the leaving request', 'Return', reason => act(() => SIS.decideWithdrawal(b.dataset.wn, false, reason), 'Returned to the parent', () => redraw('leaving')), 'The parent sees your reason and can confirm a new last day.'));
      $$('[data-fx]', host).forEach(b => b.onclick = () => { const [sid, id, ok] = b.dataset.fx.split('|'); if (ok === '1') act(() => SIS.hsResolveCorrection(sid, id, true), 'Correction made', () => redraw('corrections')); else SISUI.reasonBox('Decline the correction', 'Decline', reason => act(() => SIS.hsResolveCorrection(sid, id, false, reason), 'Correction declined', () => redraw('corrections')), 'The family will see your reason.'); });
    }
    body();
    // One drawer to check a child's records: the school record beside what the family entered and uploaded
    function review(sid) {
      const p = SIS.hsPassport(sid), r = SIS.hsSchoolRecord(sid), apps = SIS.hsApps(sid), waiting = p.status === 'Awaiting verification' && can(sid), miss = SIS.hsMissing(p), n = SIS.hsNeeds(sid);
      drawer({ title: esc(r.name), body: `<div class="row mb">${hb(p.status)}<span class="subtle">${esc(r.class)} · ${esc(r.campus)} · ${esc(SIS.hsTargetLabel(sid))} · ${SIS.hsComplete(p)}% complete${p.due ? ' · due by ' + fmtDate(p.due) : ''}</span></div>${miss.length ? `<div class="callout warn mb">${icon('alert', 'sm')}<span>Missing: ${miss.map(esc).join(', ')}</span></div>` : ''}${p.corrections.some(c => c.status === 'Open') ? `<div class="callout warn mb">${icon('flag', 'sm')}<span>There is an open correction request. Resolve it before verifying.</span></div>` : ''}
        <h3>School record ${LOCK}</h3>${kv([['Name', esc(r.name)], ['Date of birth', fmtDate(r.dob)], ['Average', pc(r.score)], ['Attendance', pc(r.att)], ['APAAR ID', esc(r.ids.apaar) || 'Not linked'], ['Documents the school holds', r.docs.map(esc).join(', ') || 'None']])}
        ${n.proof ? `<h3 class="mt">Check against documents ${CHECKED}</h3>${kv([['Category', esc(p.self.category)], ['Disability', esc(p.self.disability)], ['Domicile', esc(p.self.domicile)], ['Family income', esc(p.self.income) || 'Not given']])}` : ''}<div class="list mt">${p.uploads.map(u => `<div class="li"><span class="li-ic tint-teal">${icon('file', 'sm')}</span><div class="grow"><div class="li-title">${esc(u.type)}</div><div class="li-sub">${esc(u.file)} · ${fmtDate(u.at)}</div></div>${fromBadge(u.from || 'You')}</div>`).join('') || '<p class="subtle">No uploads. The school’s own documents are used.</p>'}</div>
        <h3 class="mt">Entered by the family ${SELF}</h3>${kv([['Mobile', esc(p.self.phone)], ['Email', esc(p.self.email)], ['Address', esc(p.self.address)]])}${p.self.statement ? `<p class="hs-text">${esc(p.self.statement)}</p>` : ''}
        ${apps.length ? `<h3 class="mt">Applications</h3>` + table(['Applied to', 'Course or class', 'Status'], apps.filter(a => a.status !== 'Draft').map(a => [esc(college(a.college).short), esc(courseName(a.college, a.course)), hb(a.status)])) : ''}`,
        foot: waiting ? `<button class="btn" id="rv-no">Ask for changes</button><button class="btn primary" id="rv-ok">${icon('shield', 'sm')} Verify and issue Academic Record</button>` : (p.verified && p.verified.docId ? `<button class="btn" id="rv-doc">${icon('award', 'sm')} Academic Record</button>` : ''),
        onOpen: (d, close) => { const on = (q, f) => { const b = $(q, d); if (b) b.onclick = f; };
          on('#rv-ok', () => act(() => SIS.hsVerify(sid, true), 'Verified. Academic Record issued with a QR code', x => { close(); Nav.route(); SISUI.certificate(x.verified.docId); }));
          on('#rv-no', () => SISUI.reasonBox('Ask for changes', 'Send to the family', reason => act(() => SIS.hsVerify(sid, false, reason), 'Sent back to the family', () => { close(); Nav.route(); }), 'Tell the family exactly what to fix.'));
          on('#rv-doc', () => SISUI.certificate(p.verified.docId)); } });
    }
  } });

  /* ============================ Report (a tab on the desk, and its own page for the group) ============================ */
  function reportInto(host) {
    const cs = SIS.viewCampuses('higher', 'S'), r = SIS.hsReport(cs.map(c => c.id)), sum = k => r.reduce((n, x) => n + x[k], 0), byC = {}, byL = {};
    r.forEach(x => { Object.entries(x.byCollege).forEach(([k, v]) => { byC[k] = (byC[k] || 0) + v; }); Object.entries(x.byLevel).forEach(([k, v]) => { byL[k] = (byL[k] || 0) + v; }); });
    const funnel = [['Records started', sum('started')], ['Verified by the school', sum('verified')], ['Children who applied', sum('applied')], ['Offers', sum('offers')], ['Seats confirmed', sum('confirmed')], ['Left with a TC', sum('left')], ['Joined', sum('joined')]], top = Math.max(1, funnel[0][1]);
    const head = ['Campus', 'Records', 'Verified', 'Waiting', 'Overdue', 'Applied', 'Applications', 'Offers', 'Seats confirmed', 'Seat fees paid', 'Refunds'];
    host.innerHTML = `<div class="row mb"><span class="grow subtle">From records to a new school · ${esc(SISUI.where())}</span><button class="btn sm" id="hr-csv">${icon('download', 'sm')} Export</button></div>`
      + `<div class="grid g2 mb">${card('Progress', funnel.map(f => `<div class="mb"><div class="row between"><span>${f[0]}</span><b>${f[1]}</b></div>${bar(f[1] / top * 100)}</div>`).join('') + `<p class="subtle">${icon('wallet', 'sm')} Seat fees paid: <b>${inr(sum('seatFees'))}</b> · refunded: <b>${inr(sum('refunds'))}</b></p>`)}${card('By kind', table(['Kind', 'Applications'], Object.entries(HS.LEVEL).map(([k, v]) => [esc(v), byL[k] || 0])))}</div>`
      + `<div class="mb">${card('By campus', table(head, r.map(x => [campusName(x.campus), x.started, x.verified, x.waiting, x.overdue, x.applied, x.apps, x.offers, x.confirmed, inr(x.seatFees), inr(x.refunds)]).concat(r.length > 1 ? [['<b>Total</b>', sum('started'), sum('verified'), sum('waiting'), sum('overdue'), sum('applied'), sum('apps'), sum('offers'), sum('confirmed'), inr(sum('seatFees')), inr(sum('refunds'))].map(v => typeof v === 'number' ? `<b>${v}</b>` : v)] : [])))}</div>`
      + `<div>${card('Applications by institution', table(['Institution', 'Type', 'For', 'Applications'], Object.entries(byC).sort((a, b) => b[1] - a[1]).map(([k, v]) => { const c = college(k); return [esc(c.name), esc(c.kind), esc(HS.LEVEL[c.level]), v]; }), 'No applications yet'))}</div>`;
    $('#hr-csv', host).onclick = () => csv('applications-report', head, r.map(x => [SIS.campusLabel(x.campus), x.started, x.verified, x.waiting, x.overdue, x.applied, x.apps, x.offers, x.confirmed, x.seatFees, x.refunds]));
  }
  Nav.register('hs-report', { title: 'Admissions Report', under: 'hs-desk', render(el) { el.innerHTML = pageHead('Admissions Report', 'From records to a new school') + '<div id="hr-b"></div>'; reportInto($('#hr-b', el)); } });

  /* ============================ College and school portal ============================ */
  function collegeHome(el) {
    const c = SIS.hsMyCollege(), l = SIS.hsInbox(), n = s => l.filter(a => s.includes(a.status)).length, free = c.courses.reduce((t, k) => t + SIS.hsSeats(c.id, k.id).free, 0), rq = SIS.hsCollegeRecords().filter(r => r.status === 'Sent');
    el.innerHTML = pageHead(esc(c.name), `${esc(c.kind)} · ${esc(c.city)} · Applications ${c.deadline < SIS.TODAY ? 'closed on' : 'close on'} ${fmtDate(c.deadline)}`)
      + `<div class="callout info mb">${icon('shield')}<span>Every application arrives with a <b>school-checked record</b>. You see only what the family chose to send, and you lose access if they withdraw. A seat is confirmed when the family pays your seat fee of <b>${inr(c.seatFee)}</b>. ${esc(SIS.refundNote(c.id))}</span></div>`
      + (rq.length ? `<div class="callout warn mb">${icon('file')}<span><b>${rq.length} family${rq.length > 1 ? ' families are' : ' is'} waiting for records</b> of a student who studies with you now.</span><button class="btn sm" data-go="hs-inbox:records">Send records</button></div>` : '')
      + `<div class="kpi-row mb">${stat({ icon: 'inbox', tint: 'indigo', label: 'New', value: n(['Submitted']), link: 'hs-inbox' })}${stat({ icon: 'eye', tint: 'teal', label: 'Under review', value: n(['Under review']), link: 'hs-inbox' })}${stat({ icon: 'clock', tint: 'amber', label: 'Waiting for the family', value: n(['Action needed']), link: 'hs-inbox' })}${stat({ icon: 'award', tint: 'pink', label: 'Offers made', value: n(['Offer', 'Seat confirmed', 'Joined']), sub: n(['Seat confirmed', 'Joined']) + ' seats confirmed · ' + n(['Joined']) + ' joined' })}${stat({ icon: 'layers', tint: 'indigo', label: 'Seats left', value: free, link: 'hs-courses' })}</div>`
      + card('Latest applications', l.length ? `<div class="list">${l.slice(0, 6).map(a => applicantRow(a)).join('')}</div>` : empty('inbox', 'No applications yet', ''), `<button class="btn sm" data-go="hs-inbox">Open inbox</button>`);
  }
  const applicantRow = a => { const s = a.snapshot; return `<div class="li clickable" data-go="hs-inbox:${a.id}">${avatar(s ? s.record.name : '?', 'sm')}<div class="grow"><div class="li-title">${s ? esc(s.record.name) : 'Details removed'}</div><div class="li-sub">${esc(courseName(a.college, a.course))}${s ? ' · ' + esc(s.record.school) + ' · ' + pc(s.record.score) : ''}</div></div>${hb(a.status)}</div>`; };
  SISUI.hsCollegeHome = collegeHome;
  // The form a current school's office fills in: used by a partner college signed in, and by the public link page
  const officeFields = () => `<div class="form-grid">${field('Average mark this year (%)', input('score', '', 'type="number" min="0" max="100" step="0.1"'))}${field('Attendance this year (%)', input('att', '', 'type="number" min="0" max="100"'))}${field('PEN (UDISE+, 11 digits, optional)', input('pen'))}${field('APAAR ID (12 digits, optional)', input('apaar'))}${field('Latest report card', '<input class="input" type="file" name="report" accept=".pdf,.jpg,.jpeg,.png">')}${field('Birth certificate (optional)', '<input class="input" type="file" name="birth" accept=".pdf,.jpg,.jpeg,.png">')}${field('Your name', input('name'))}${field('Your role', input('role', '', 'placeholder="For example, Office manager"'))}</div><label class="row mt" style="align-items:flex-start;gap:10px"><input type="checkbox" name="confirm" value="1" style="margin-top:3px"><span>I may send these records for the school, and they match the school’s register.</span></label>`;
  const officeData = m => { const f = formData(m); return Object.assign(f, { report: fileName(f.report), birth: fileName(f.birth), confirm: (f.confirm || []).length > 0 }); };
  Nav.register('hs-inbox', { title: 'Applications Inbox', render(el, param) {
    const c = SIS.hsMyCollege(); if (!c) { el.innerHTML = empty('lock', 'Not available', ''); return; }
    if (param && param !== 'records') return collegeDetail(el, param);
    const l = SIS.hsInbox(), rq = SIS.hsCollegeRecords(); let tab = param === 'records' ? 'records' : 'apps';
    el.innerHTML = pageHead('Applications Inbox', `${esc(c.name)} · ${l.length} applications received`) + '<div id="ci-tabs"></div><div id="ci-t"></div>';
    UI.tabs($('#ci-tabs', el), [{ id: 'apps', label: 'Applications', count: l.length }, { id: 'records', label: 'Records requests', count: rq.filter(r => r.status === 'Sent').length }], tab, t => { tab = t; draw(); });
    function draw() {
      const host = $('#ci-t', el);
      if (tab === 'records') { host.innerHTML = `<p class="muted">Parents of students who study with you now can ask for their records, to apply elsewhere. Send them once; they go into the family’s records for every application.</p>` + (rq.length ? table(['Student', 'Class', 'Parent', 'Asked on', 'Due by', 'Status', ''], rq.map(r => [esc(r.name), esc(r.grade), esc(r.parent) + ` <span class="subtle">${esc(r.relation)}</span>`, fmtDate(r.asked), fmtDate(r.due), hb(r.status), r.status === 'Sent' ? `<button class="btn sm primary" data-rq="${r.student}">Send records</button>` : `<span class="subtle">${esc(r.by || '')}</span>`])) : empty('file', 'No requests', ''));
        $$('[data-rq]', host).forEach(b => b.onclick = () => { const r = rq.find(x => x.student === b.dataset.rq); modal({ title: 'Send records for ' + esc(r.name), icon: 'file', size: 'wide', okText: 'Send records', body: `<p class="muted" style="margin-top:0">Class ${esc(r.grade)} · asked by ${esc(r.parent)} on ${fmtDate(r.asked)}.</p>` + officeFields(), onOk: m => act(() => SIS.hsOfficeAnswer({ student: r.student }, officeData(m)), 'Records sent to the family', () => Nav.go('hs-inbox', 'records')) }); });
        return; }
      dataTable(host, { rows: l, pageSize: 12, placeholder: 'Search applicants…', text: a => (a.snapshot ? a.snapshot.record.name + a.snapshot.record.school : '') + a.id, filters: [{ label: c.level === 'SCHOOL' ? 'All classes' : 'All courses', options: c.courses.map(k => [k.id, k.name]), fn: (a, v) => a.course === v }, { label: 'All statuses', options: ['Submitted', 'Under review', 'Action needed', 'Offer', 'Waitlisted', 'Not selected', 'Seat confirmed', 'Joined', 'Withdrawn', 'Declined by student', 'Offer expired', 'Seat cancelled'], fn: (a, v) => a.status === v }],
        cols: [{ label: 'Applicant', sort: a => a.snapshot ? a.snapshot.record.name : '', render: a => a.snapshot ? `<div class="person">${avatar(a.snapshot.record.name, 'sm')}<div><b>${esc(a.snapshot.record.name)}</b><small>${esc(a.snapshot.record.school)} · ${esc(a.snapshot.record.board)}</small></div></div>` : '<span class="subtle">Details removed</span>' }, { label: unit(c), sort: a => a.course, render: a => esc(courseName(a.college, a.course)) }, { label: 'Average', sort: a => a.snapshot ? a.snapshot.record.score : -1, render: a => a.snapshot ? pc(a.snapshot.record.score) : '—' }, { label: 'Received', sort: a => a.at, render: a => fmtDate(a.at) }, { label: 'Status', sort: a => a.status, render: a => hb(a.status) }], onRow: a => Nav.go('hs-inbox', a.id) });
    }
    draw();
  } });
  // What a college sees and does with one application. The same body serves the secure link page.
  function collegeBody(a, mode) {
    const s = a.snapshot, c = college(a.college), seats = SIS.hsSeats(a.college, a.course), cd = a.decision && a.decision.condition, hasTC = s && s.docs.some(d => d.type === 'Transfer Certificate');
    return (s ? `<div class="card mb"><div class="row wrap" style="gap:12px"><span class="li-ic tint-teal">${icon('shield')}</span><div class="grow"><b>${s.docNo ? 'Academic Record ' + esc(s.docNo) : 'Records confirmed by the school office'}</b><div class="subtle">${s.outside ? 'Confirmed by ' + esc(s.verifiedBy) : 'Verified by ' + esc(s.verifiedBy) + ', ' + esc(s.record.school)}, on ${fmtDate(s.verifiedAt)}.${s.docNo ? ' Check that the school still stands by it.' : ''}</div></div>${s.docNo ? `<div id="cd-v"></div><button class="btn" id="cd-chk">${icon('check-circle', 'sm')} Check QR record</button>` : ''}</div></div>` : '')
      + (a.status === 'Action needed' ? `<div class="callout warn mb">${icon('clock')}<span>Waiting for the family to reply to your request.</span></div>` : '')
      + (cd && cd.status === 'Waiting for board result' && ['Offer', 'Seat confirmed'].includes(a.status) ? `<div class="callout ${s && s.result ? (s.result.score >= cd.min ? 'good' : 'bad') : 'info'} mb">${icon('award')}<span><b>Provisional offer:</b> needs a board result of ${cd.min}% or more. ${s && s.result ? `The family added the result from DigiLocker: <b>${pc(s.result.score)}</b> (${s.result.score >= cd.min ? 'meets' : 'below'} the condition).` : 'Waiting for the family to add the board result.'}</span>${s && s.result && mode === 'officer' ? `<button class="btn sm" id="cd-fn">Withdraw offer</button><button class="btn sm primary" id="cd-fy">Make the offer final</button>` : ''}</div>` : cd ? `<p class="subtle">${icon('award', 'sm')} ${esc(condText(cd))}</p>` : '')
      + (a.status === 'Seat confirmed' ? `<div class="callout good mb">${icon('wallet')}<span><b>Seat confirmed.</b> Seat fee ${inr(a.seat.amount)} paid on ${fmtDate(a.seat.at)} (simulated, ${esc(a.seat.ref)}). ${hasTC ? '<b>The Transfer Certificate has arrived.</b>' : 'The Transfer Certificate arrives here when the current school issues it.'}</span><button class="btn sm primary" id="cd-join">Mark as joined</button></div>` : a.status === 'Joined' ? `<div class="callout good mb">${icon('check-circle')}<span><b>Joined</b> on ${fmtDate(a.joined)}. The move is complete.</span></div>` : a.decision ? `<div class="callout ${a.status === 'Not selected' ? 'bad' : 'good'} mb">${icon('award')}<span><b>${esc(a.decision.status)}</b> on ${fmtDate(a.decision.at)}${a.decision.note ? ' · ' + esc(a.decision.note) : ''}${a.decision.recorded ? ' · recorded by the parent' : ''}${a.decision.expires && a.status === 'Offer' ? ' · the family confirms by paying the seat fee by ' + fmtDate(a.decision.expires) : ''}</span></div>` : '')
      + (a.requests.length ? card('Your requests', a.requests.map(r => `<div class="mb"><b>${esc(r.text)}</b> <span class="subtle">${fmtDate(r.at, 'time')}</span>${r.reply ? `<div class="subtle">${icon('send', 'sm')} ${esc(r.reply.text)}${r.reply.file ? ' · ' + esc(r.reply.file) : ''}</div>` : '<div class="subtle">No reply yet.</div>'}</div>`).join('')).replace('<div class="card">', '<div class="card mb">') : '')
      + snapshotHTML(s)
      + (a.consent ? `<p class="subtle mt">Consent: ${a.consent.needed ? 'a parent applied, and the applicant (18 or over) agreed on ' + fmtDate(a.consent.at, 'time') : 'given by a parent on ' + fmtDate(a.consent.at, 'time')} · Application fee ${inr(a.fee.amount)} paid (simulated, ${esc(a.fee.ref || '—')}).</p>` : '');
  }
  const decideBody = (a, seats) => { const c = college(a.college); return `${field('Decision', select('decision', [['Offer', 'Offer a place (' + seats.free + ' of ' + seats.seats + ' seats left)'], ['Waitlisted', 'Waiting list'], ['Not selected', 'Not selected']].filter(x => x[0] !== a.status)))}${['XI', 'UG'].includes(c.level) ? field('Provisional on the board result? Minimum % (optional)', input('min', '', 'type="number" min="1" max="100" placeholder="Leave empty for a final offer"')) : ''}${field('Message to the family', area('note'))}<p class="subtle">An offer holds the seat for 14 days. The family confirms it by paying your seat fee of ${inr(SIS.seatFee(a.college, a.course))}. If the applicant is not selected, the details are removed.</p>`; };
  function collegeDetail(el, id) {
    let a = SIS.hsApp(id); if (!a) { el.innerHTML = empty('search', 'Application not found', 'It may have been sent to another college.'); return; }
    try { a = SIS.hsOpen(id); } catch (e) { if (!(e instanceof SIS.SisError)) throw e; }
    const s = a.snapshot, canAct = ['Under review', 'Waitlisted'].includes(a.status), seats = SIS.hsSeats(a.college, a.course);
    el.innerHTML = pageHead(s ? esc(s.record.name) : 'Details removed', `${esc(courseName(a.college, a.course))} · Application ${esc(a.id)} · received ${fmtDate(a.at)}`, hb(a.status) + (canAct ? `<button class="btn" id="cd-ask">${icon('message', 'sm')} Ask for information</button><button class="btn primary" id="cd-dec">${icon('award', 'sm')} Decide</button>` : ''), [['Applications Inbox', 'hs-inbox'], [s ? s.record.name : a.id, null]]) + collegeBody(a, 'officer');
    const on = (q, f) => { const b = $(q, el); if (b) b.onclick = f; };
    on('#cd-chk', () => checkQR(el, s));
    on('#cd-ask', () => modal({ title: 'Ask for information', icon: 'message', okText: 'Send request', body: `<p class="muted" style="margin-top:0">The family is notified. You can decide after they reply.</p>${field('What do you need?', area('text'))}`, onOk: m => act(() => SIS.hsAsk(id, formData(m).text), 'Request sent', Nav.route) }));
    on('#cd-dec', () => modal({ title: 'Decision', icon: 'award', okText: 'Send decision', body: decideBody(a, seats), onOk: m => { const f = formData(m); return act(() => SIS.hsDecide(id, f.decision, f.note, { min: f.min }), 'Decision sent', Nav.route); } }));
    on('#cd-fy', () => act(() => SIS.hsFinalise(id, true), 'The offer is final', Nav.route));
    on('#cd-fn', () => SISUI.reasonBox('Withdraw the provisional offer', 'Withdraw offer', reason => act(() => SIS.hsFinalise(id, false, reason), 'Offer withdrawn. Seat fee refunded in full if it was paid', Nav.route), 'The family is told. A paid seat fee is refunded in full.'));
    on('#cd-join', () => act(() => SIS.hsMarkJoined(id), 'Marked as joined', Nav.route));
  }
  function checkQR(el, s) { const v = SIS.verify(s.token); $('#cd-v', el).innerHTML = v.status === 'Valid' ? hb('Valid') + ` <span class="subtle">${esc(v.no)}</span>` : hb(v.status === 'Revoked' ? 'Revoked' : 'Not found'); if (v.status === 'Revoked') UI.toast('The school has revoked this record. Ask the family for an updated application.', 'bad'); }
  Nav.register('hs-courses', { title: 'Courses & Seats', render(el) {
    const c = SIS.hsMyCollege(), l = SIS.hsInbox();
    el.innerHTML = pageHead('Courses & Seats', `${esc(c.name)} · Application fee ${inr(c.fee)} · Seat fee ${inr(c.seatFee)}`)
      + `<div class="callout info mb">${icon('wallet')}<span>${esc(SIS.refundNote(c.id))} Refunds are worked out from this rule when a family cancels.</span></div>`
      + card(c.level === 'SCHOOL' ? 'Classes' : 'Courses', table([unit(c), 'Minimum average', 'Seats', 'Applications', 'Offers held', 'Seats confirmed', 'Joined', 'Seat fees received', 'Seats left'], c.courses.map(k => { const s = SIS.hsSeats(c.id, k.id), x = l.filter(a => a.course === k.id); return [esc(k.name), k.min ? k.min + '%' : 'None', k.seats + (s.filled ? `<div class="subtle">${s.filled} filled outside the app</div>` : ''), x.length, s.held, s.confirmed, x.filter(a => a.status === 'Joined').length, inr(x.filter(a => a.seat && !a.cancelled).reduce((t, a) => t + a.seat.amount, 0)), `${bar((s.free / s.seats) * 100, null, 'thin')}<small>${s.free}</small>`]; })));
  } });

  /* ============================ Public pages: no sign-in ============================ */
  const publicShell = (inner, wide) => { document.body.className = ''; $('#root').innerHTML = `<div class="sis-verify ${wide ? 'wide' : ''}"><div class="card"><div class="row mb"><span class="logo">${icon('graduation')}</span><div class="grow"><b>DynPro Campus</b><div class="subtle">Secure link · no sign-in needed</div></div><button class="btn sm" id="pub-back">${icon('arrow-left', 'sm')} Back to the app</button></div>${inner}</div></div>`; $('#pub-back').onclick = () => { location.hash = State.get().session ? '#/hs-move' : '#/'; }; };
  // The office of a child's current school (outside the app) sends the records once
  SISUI.recordsPage = function (tk) {
    SIS.ready(); document.title = 'Send a student’s records'; const r = SIS.hsRecordsRequest(tk);
    if (!r) return publicShell(`<div class="callout bad">${icon('alert')}<span><b>This link is not valid.</b> Ask the family to send it again.</span></div>`);
    if (r.status !== 'Sent') return publicShell(`<div class="callout good">${icon('check-circle')}<span><b>Thank you. The records were sent.</b> ${esc(r.by || '')}. The family can now apply.</span></div>`);
    publicShell(`<h2 style="margin:0 0 4px">Records for ${esc(r.name)}</h2><p class="muted" style="margin-top:0">Class ${esc(r.grade)} at ${esc(r.school)} · born ${fmtDate(r.dob)} · asked by ${esc(r.parent)} (${esc(r.relation)}) on ${fmtDate(r.asked)} · please reply by ${fmtDate(r.due)}.</p><div class="callout info mb">${icon('shield', 'sm')}<span>Send them once. They go into the family’s records and are reused for every school they apply to, so you are not asked again.</span></div><div id="pub-f">${officeFields()}</div><div class="row mt"><span class="grow"></span><button class="btn primary" id="pub-send">${icon('send', 'sm')} Send records</button></div>`);
    $('#pub-send').onclick = () => act(() => SIS.hsOfficeAnswer({ token: tk }, officeData($('#pub-f'))), 'Records sent to the family', () => SISUI.recordsPage(tk));
  };
  // A college that is not on the app opens the application, decides, and later marks the student joined
  SISUI.linkPage = function (tk) {
    SIS.ready(); document.title = 'Application'; let a = null; try { a = SIS.hsLinkApp(tk); } catch (e) { if (!(e instanceof SIS.SisError)) throw e; }
    if (!a) return publicShell(`<div class="callout bad">${icon('alert')}<span><b>This link is not valid.</b> The family may have withdrawn the application.</span></div>`);
    const c = college(a.college), s = a.snapshot, canAct = ['Under review', 'Waitlisted', 'Submitted'].includes(a.status), seats = SIS.hsSeats(a.college, a.course);
    publicShell(`<div class="row between mb"><div><h2 style="margin:0">${s ? esc(s.record.name) : 'Details removed'}</h2><div class="subtle">Application to ${esc(c.name)} · ${esc(courseName(a.college, a.course))} · ${esc(a.id)}</div></div>${hb(a.status)}</div>`
      + (canAct ? `<div class="card mb"><h3 style="margin-top:0">Your decision</h3><div id="pub-d">${decideBody(a, seats)}</div><div class="row"><span class="grow"></span><button class="btn primary" id="pub-dec">Send decision</button></div></div>` : '') + collegeBody(a, 'link'), true);
    const on = (q, f) => { const b = $(q); if (b) b.onclick = f; };
    on('#pub-dec', () => { const f = formData($('#pub-d')); act(() => SIS.hsLinkDecide(tk, f.decision, f.note, { min: f.min }), 'Decision sent to the family', () => SISUI.linkPage(tk)); });
    on('#cd-join', () => act(() => SIS.hsLinkJoined(tk), 'Marked as joined', () => SISUI.linkPage(tk)));
    on('#cd-chk', () => checkQR(document, s));
  };
  ['hs-apply', 'hs-move', 'hs-family', 'hs-passport', 'hs-recs'].forEach(id => { Nav.Pages[id].parentsAtCollege = true; });
})();
