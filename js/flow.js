/* =========================================================================
   Flow: how one person's action reaches the people it concerns.
   Notifications are addressed to a person, to a child's family or to an
   office, so each user sees only their own. Also holds the small records
   that pass between two roles: assignments handed out, announcements and
   who may read them, meeting requests and teacher feedback.
   No DOM code lives here.
   ========================================================================= */
(function () {
  'use strict';
  const S = () => State.get();
  const TODAY = DB.school.today;
  const MAX = 150; // notifications kept for each role

  // The demo day with the computer's clock, never earlier than 11:00 so that new items follow the sample ones
  const now = () => { const d = new Date(), p = n => String(n).padStart(2, '0'), t = p(d.getHours()) + ':' + p(d.getMinutes()); return TODAY + 'T' + (t < '11:00' ? '11:00' : t); };
  const uid = () => S().session && S().session.userId;
  const role = () => S().session && S().session.role;

  /* ------------------------------ Notifications ------------------------------ */
  // to: user IDs · kids: student IDs (seen by those students or their parents) · about: the child a parent's item is about
  // ann: an announcement, seen by whoever may read it · campus: that campus office · none of these: everyone in the role
  function push(r, n) {
    const x = S().extraNotifs = S().extraNotifs || {}, l = x[r] = x[r] || [];
    l.unshift(Object.assign({ id: UI.uid('NT'), icon: 'bell', time: now(), read: false, link: 'notifications', type: 'Update' }, n));
    if (l.length > MAX) l.length = MAX;
  }
  const teacher = (id, n) => { if (id) push('teacher', Object.assign({ to: [id] }, n)); };
  const office = (n, campus) => push('admin', Object.assign({ campus: campus || SIS.MAIN }, n));
  // Students and their parents. `forParent` changes the wording or the link for parents; false leaves parents out.
  function families(ids, n, forParent) {
    if (!ids.length) return;
    push('student', Object.assign({ kids: ids }, n));
    if (forParent !== false) push('parent', Object.assign({ kids: ids }, n, forParent || {}));
  }
  const parents = (ids, n) => { if (ids.length) push('parent', Object.assign({ kids: ids }, n)); };
  const guardian = (gid, sid, n) => push('parent', Object.assign({ to: [gid], about: sid }, n));
  const classTeacher = sid => { const s = DB.studentById[sid], c = s && DB.sections.find(x => x.id === s.classId); return c ? c.classTeacher : null; };
  // The answer to something a family asked the office for
  function decided(what, sid, ok, detail, link) { parents([sid], { icon: ok ? 'check-circle' : 'x-circle', type: 'Request', title: `${what} ${ok ? 'approved' : 'not approved'}${detail ? ': ' + detail : ''}`, link: link || 'notifications' }); }

  const myKids = () => role() === 'student' ? [uid()] : role() === 'parent' ? SIS.childrenOf().filter(l => l.rights.messages).map(l => l.student) : [];
  function visible(n) {
    if (n.ann) { const a = App.announcements().find(x => x.id === n.ann); return !!a && canRead(a); }
    if (n.to) return n.to.includes(uid());
    if (n.kids) { const k = myKids(); return n.kids.some(id => k.includes(id)); }
    return !n.campus || SIS.scopeCampuses().some(c => c.id === n.campus);
  }
  // The child a parent's notification is about, when it is only one of them
  function childOf(n) { if (role() !== 'parent') return null; const l = n.about ? [n.about] : n.kids ? myKids().filter(k => n.kids.includes(k)) : []; return l.length === 1 ? l[0] : null; }
  // Addressed items are marked as read by each person, not for the whole role
  const readKey = n => n.to || n.kids || n.ann ? n.id + '|' + uid() : n.id;

  /* ------------------------------ Announcements ------------------------------ */
  const order = g => (DB.gradeById[g] || {}).order;
  function reaches(audience, cls) {
    if (audience === 'All' || audience === cls) return true;
    if (!/^Classes /.test(audience)) return false;
    const g = order(cls.split('-')[0]);
    return audience.slice(8).split(',').some(part => { const [a, b] = part.split('–').map(x => x.trim()); return g >= order(a) && g <= order(b || a); });
  }
  function canRead(a) {
    const r = role(), some = (l, aud) => l.some(c => a.classes ? a.classes.includes(c) : reaches(aud, c));
    if (r === 'student') return !/^(Parents|Teachers)/.test(a.audience) && some([App.student().classId], a.audience);
    if (r === 'parent') return a.audience === 'Parents' || a.audience !== 'Teachers' && some(App.children().map(k => k.classId), a.audience.replace(/^Parents of /, ''));
    if (r === 'teacher') return a.byId === uid() || ['Teachers', 'Parents'].includes(a.audience) || some(App.teacher().classes, a.audience.replace(/^Parents of /, ''));
    return true;
  }
  function announce(d, notify) {
    const a = Object.assign({ id: UI.uid('AN'), date: TODAY, byId: uid(), isNew: true }, d); S().newAnnouncements.unshift(a);
    if (notify) ['student', 'parent', 'teacher'].filter(r => r !== role()).forEach(r => push(r, { ann: a.id, icon: 'megaphone', type: 'Announcement', title: a.title, link: 'announcements' }));
    State.save(); return a;
  }
  const ackKey = id => uid() + '|' + id;
  const acked = id => !!(S().ack || {})[ackKey(id)];
  const ackCount = id => Object.keys(S().ack || {}).filter(k => k.endsWith('|' + id)).length;
  function ack(id) { (S().ack = S().ack || {})[ackKey(id)] = true; State.save(); }

  /* ------------------------------ Assignments ------------------------------ */
  const roster = a => DB.students.filter(s => s.classId === a.classId && (!a.students || a.students.includes(s.id))).map(s => s.id);
  // Every way of giving work to students comes through here
  function assign(a) {
    let n = 900 + S().newAssignments.length; while (S().newAssignments.some(x => x.id === 'ASG' + n)) n++;
    const rec = Object.assign({ id: 'ASG' + n, assigned: TODAY, status: 'Open', questions: [] }, a); S().newAssignments.push(rec);
    const by = DB.teacherById[rec.teacher], due = UI.fmtDate(rec.due, 'short');
    families(roster(rec), { icon: 'clipboard', type: 'Assignment', title: `New ${DB.subjects[rec.subject].short} work from ${by ? by.full : 'your teacher'}: ${rec.title} (due ${due})`, link: 'assignments:' + rec.id });
    State.save(); return rec;
  }
  function setAssignment(id, o) { const e = S().asgEdits = S().asgEdits || {}; e[id] = Object.assign({}, e[id], o); State.save(); }
  function remindAssignment(a) {
    const ids = App.subsFor(a).filter(s => s.status === 'Pending').map(s => s.studentId);
    families(ids, { icon: 'bell', type: 'Reminder', title: `Reminder: ${a.title} is due ${UI.fmtDate(a.due, 'short')}`, link: 'assignments:' + a.id }); State.save(); return ids.length;
  }

  /* ------------------------------ Parent–teacher meetings ------------------------------ */
  const meetings = () => (S().meetings || []).filter(m => role() === 'parent' ? m.parent === uid() : role() === 'teacher' && m.teacher === uid());
  function askMeeting(d) {
    if (meetings().some(m => m.teacher === d.teacher && m.student === d.student && m.status === 'Requested')) return null;
    const m = { id: UI.uid('MT'), parent: uid(), student: d.student, teacher: d.teacher, slot: d.slot, note: d.note || '', status: 'Requested', at: now() }; (S().meetings = S().meetings || []).unshift(m);
    teacher(m.teacher, { icon: 'calendar', type: 'Meeting', title: `${App.me().name} asks to meet you about ${DB.studentById[m.student].name} · ${m.slot}`, link: 'messages' }); State.save(); return m;
  }
  function answerMeeting(id, status, reply) {
    const m = meetings().find(x => x.id === id); if (!m || !['Requested', 'Confirmed'].includes(m.status)) return null;
    m.status = status; if (reply) m.reply = reply; const name = DB.studentById[m.student].name.split(' ')[0];
    if (role() === 'parent') teacher(m.teacher, { icon: 'calendar', type: 'Meeting', title: `Meeting about ${name} cancelled by the parent · ${m.slot}`, link: 'messages' });
    else guardian(m.parent, m.student, { icon: 'calendar', type: 'Meeting', title: `${DB.teacherById[m.teacher].full} ${status === 'Confirmed' ? 'confirmed' : 'could not accept'} the meeting · ${m.slot}${reply ? '. ' + reply : ''}`, link: 'feedback' });
    State.save(); return m;
  }

  /* ------------------------------ Teacher feedback ------------------------------ */
  const feedbackFor = sid => (S().feedback || []).filter(f => f.student === sid).concat(DB.teacherFeedback.filter(f => f.student === sid));
  function giveFeedback(d) {
    const t = App.teacher(), f = { id: UI.uid('FB'), student: d.student, teacher: t.id, subject: t.subject, date: TODAY, rating: +d.rating, text: d.text }; (S().feedback = S().feedback || []).unshift(f);
    parents([d.student], { icon: 'message', type: 'Feedback', title: `New feedback from ${t.full}`, link: 'feedback' }); State.save(); return f;
  }
  const thankKey = f => uid() + '|' + (f.id || f.teacher + f.student + f.date);
  const thanked = f => !!(S().thanked || {})[thankKey(f)];
  function thank(f) { (S().thanked = S().thanked || {})[thankKey(f)] = true; teacher(f.teacher, { icon: 'heart', type: 'Message', title: `${App.me().name} thanked you for your feedback on ${DB.studentById[f.student].name}`, link: 'messages' }); State.save(); }

  window.Flow = { now, push, teacher, office, families, parents, guardian, classTeacher, decided, visible, childOf, readKey, canRead, announce, acked, ackCount, ack, assign, roster, setAssignment, remindAssignment, meetings, askMeeting, answerMeeting, feedbackFor, giveFeedback, thanked, thank };
})();
