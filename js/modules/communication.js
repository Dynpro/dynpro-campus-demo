/* =========================================================================
   Communication: Announcements, Notifications, Teacher–Parent Messages
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, avatar, fmtDate, relTime, status, modal, toast, opts, formData, pageHead, empty } = UI;
  const S = () => State.get();
  const catTint = { Event: 'violet', Exam: 'warn', Academic: 'info', General: '', Fees: 'teal' };

  /* ============================ Announcements ============================ */
  Nav.register('announcements', {
    title: 'Announcements',
    render(el, param, role) {
      const canPost = role === 'teacher' || role === 'admin';
      let cat = 'All';
      function draw() {
        const all = App.announcements().filter(Flow.canRead);
        const list = all.filter(a => cat === 'All' || a.category === cat).sort((a, b) => (b.pinned - a.pinned) || b.date.localeCompare(a.date));
        el.innerHTML = pageHead('Announcements', role === 'parent' ? 'School news and notices for parents' : 'School-wide and class announcements', canPost ? `<button class="btn primary" id="an-new">${icon('plus', 'sm')} New announcement</button>` : '') + `
          <div class="toolbar"><div class="chips">${['All', 'Event', 'Exam', 'Academic', 'General', 'Fees'].map(c => `<button class="chip ${c === cat ? 'active' : ''}" data-c="${c}">${c} ${c === 'All' ? all.length : all.filter(a => a.category === c).length}</button>`).join('')}</div></div>
          <div class="col" style="gap:14px">${list.map(a => `<div class="card"${a.pinned ? ' style="border-color:var(--primary-100);background:linear-gradient(180deg,#FAFAFF,#fff)"' : ''}>
            <div class="row">${avatar(a.author)}<div class="grow"><div class="row wrap" style="gap:6px"><h3>${esc(a.title)}</h3>${a.pinned ? `<span class="badge info">${icon('pin', 'sm')} Pinned</span>` : ''}${a.isNew ? '<span class="badge good">New</span>' : ''}</div><div class="subtle">${esc(a.author)} · ${esc(a.role)} · ${fmtDate(a.date)}</div></div><span class="badge ${catTint[a.category] || ''}">${a.category}</span></div>
            <p style="margin:12px 0 10px;font-size:14px">${esc(a.body)}</p>
            <div class="row"><span class="badge">${icon('users', 'sm')} ${esc(a.audience)}</span><span class="grow"></span>${role === 'parent' || role === 'student' ? `<button class="btn sm ${Flow.acked(a.id) ? '' : 'primary'}" data-ack="${a.id}" ${Flow.acked(a.id) ? 'disabled' : ''}>${Flow.acked(a.id) ? icon('check', 'sm') + ' Acknowledged' : 'Acknowledge'}</button>` : `<span class="subtle">${icon('eye', 'sm')} ${a.isNew ? Flow.ackCount(a.id) + ' acknowledged' : `Seen by ${60 + (a.title.length * 7) % 35}%`}</span>`}${canPost && a.isNew && (role === 'admin' || a.byId === App.session().userId) ? `<button class="btn sm ghost danger" data-del="${a.id}">${icon('trash', 'sm')}</button>` : ''}</div>
          </div>`).join('') || empty('megaphone', 'No announcements in this category')}</div>`;
        $$('[data-c]', el).forEach(b => b.onclick = () => { cat = b.dataset.c; draw(); });
        $$('[data-ack]', el).forEach(b => b.onclick = () => { Flow.ack(b.dataset.ack); toast('Thanks for acknowledging'); draw(); });
        $$('[data-del]', el).forEach(b => b.onclick = () => UI.confirmBox('Delete announcement?', 'It will be removed for everyone.', 'Delete', () => { S().newAnnouncements = S().newAnnouncements.filter(x => x.id !== b.dataset.del); State.save(); draw(); }, true));
        const nb = $('#an-new', el); if (nb) nb.onclick = compose;
      }
      function compose() {
        const me = App.me();
        const auds = role === 'admin' ? ['All', 'Parents', 'Teachers', 'Classes I – V', 'Classes VI – X', 'Classes XI – XII', ...DB.sections.map(s => s.id)] : ['All my classes', ...App.teacher().classes, 'Parents of ' + App.teacher().classTeacher];
        modal({ title: 'New announcement', icon: 'megaphone', tint: 'pink', size: 'wide', okText: 'Publish', body: `<div class="form-grid"><div class="field full"><label>Title</label><input class="input" name="title" placeholder="e.g. Parent-Teacher Meeting on Saturday"></div><div class="field"><label>Audience</label><select class="select" name="audience">${opts(auds)}</select></div><div class="field"><label>Category</label><select class="select" name="category">${opts(['General', 'Academic', 'Event', 'Exam', 'Fees'])}</select></div><div class="field full"><label>Message</label><textarea class="textarea" name="body" rows="5" placeholder="Write your announcement…"></textarea></div><label class="row full" style="font-size:13px;margin-bottom:8px"><input type="checkbox" name="pin" value="1"> Pin to top</label><label class="row full" style="font-size:13px"><input type="checkbox" name="notify" value="1" checked> Send push & email notification</label></div>`,
          onOk: m => { const d = formData(m); if (!d.title || !d.body) { toast('Add a title and message', 'bad'); return false; } Flow.announce({ title: d.title, body: d.body, author: me.name.replace(/^(Mr|Ms|Mrs|Dr)\.\s*/, ''), role: role === 'admin' ? 'Administrator' : 'Teacher', audience: d.audience, classes: d.audience === 'All my classes' ? App.teacher().classes : undefined, category: d.category, pinned: (d.pin || []).length > 0 }, (d.notify || []).length > 0); toast('Announcement published' + ((d.notify || []).length ? ' and notifications sent' : '')); cat = 'All'; draw(); } });
      }
      draw(); el.live = App.whenIdle(draw);
      if (param === 'new' && canPost) compose();
    }
  });

  /* ============================ Notifications ============================ */
  Nav.register('notifications', {
    title: 'Notifications',
    render(el) {
      let tab = 'all';
      function draw() {
        const list = App.notifs().filter(n => tab === 'all' || !n.read).sort((a, b) => b.time.localeCompare(a.time));
        el.innerHTML = pageHead('Notifications', 'Updates on assignments, grades, messages and school activity.', `<button class="btn" id="nt-all">${icon('check', 'sm')} Mark all as read</button><button class="btn" data-go="profile:settings">${icon('settings', 'sm')} Preferences</button>`) + `<div id="nt-tabs"></div><div class="card pad0">${list.length ? list.map(n => `<div class="notif ${n.read ? '' : 'unread'}" data-n="${n.id}" data-l="${n.link}" style="padding:16px 20px"><div class="n-ic">${icon(n.icon, 'sm')}</div><div class="grow"><div class="n-title" style="font-size:14px">${esc(n.title)}</div><div class="n-time">${n.type} · ${relTime(n.time)} · ${fmtDate(n.time, 'time')}</div></div>${n.read ? '' : `<button class="btn sm ghost" data-r="${n.id}">Mark read</button>`}${icon('chevron-right', 'sm')}</div>`).join('') : empty('bell', 'You are all caught up', 'No unread notifications.')}</div>`;
        UI.tabs($('#nt-tabs', el), [{ id: 'all', label: 'All', count: App.notifs().length }, { id: 'unread', label: 'Unread', count: App.unreadCount() }], tab, t => { tab = t; draw(); });
        $('#nt-all', el).onclick = () => { App.markRead(); toast('All notifications marked as read'); draw(); };
        $$('[data-r]', el).forEach(b => b.onclick = e => { e.stopPropagation(); App.markRead(b.dataset.r); draw(); });
        $$('[data-n]', el).forEach(n => n.onclick = () => { if (!App.openNotif(n.dataset.n)) draw(); });
      }
      draw(); el.live = App.whenIdle(draw);
    }
  });

  /* ============================ Messages ============================ */
  const extraThreads = [
    { id: 'TH4', parent: null, teacher: 'T01', student: null, subject: 'Rohan – extra help in algebra', msgs: [{ from: 'parent', text: 'Hello Ma\'am, Rohan finds algebraic identities difficult. Is there any extra class?', time: '2026-12-11T19:05' }, { from: 'teacher', text: 'Hello! Yes, there is a remedial session every Thursday at 2:30 PM. I have also assigned him practice set M8.8.', time: '2026-12-12T10:20' }] },
    { id: 'TH5', parent: null, teacher: 'T01', student: null, subject: 'Leave application – Saanvi', msgs: [{ from: 'parent', text: 'Saanvi will be on leave on 17 and 18 December due to a family function. Kindly excuse her.', time: '2026-12-13T21:10' }] }
  ];
  function threads() {
    const role = App.role;
    const base = DB.messages.concat(extraThreads.map(t => {
      const name = t.id === 'TH4' ? 'Rohan Gupta' : 'Saanvi Nair';
      const s = DB.students.find(x => x.name === name && x.classId === 'VIII-A') || DB.students.find(x => x.classId === 'VIII-A' && x.roll === 5);
      return Object.assign({}, t, { student: s.id, parent: s.parentId });
    })).concat(S().newThreads || []);
    const list = role === 'parent' ? base.filter(t => t.parent === App.session().userId) : base.filter(t => t.teacher === App.teacher().id);
    return list.map(t => Object.assign({}, t, { msgs: t.msgs.concat((S().newMessages[t.id] || [])) }));
  }
  Nav.register('messages', {
    title: 'Messages',
    render(el, param, role) {
      const me = role === 'parent' ? 'parent' : 'teacher';
      let active = (param && param !== 'encourage' ? param : null) || (threads()[0] && threads()[0].id);
      el.innerHTML = pageHead(role === 'parent' ? 'Message Teachers' : 'Parent Messages', 'Secure teacher–parent communication. Messages are logged on the student record.', `${role === 'teacher' ? `<button class="btn" id="fb-new">${icon('star', 'sm')} Write feedback</button>` : ''}<button class="btn primary" id="msg-new">${icon('plus', 'sm')} New message</button>`) + (role === 'parent' ? '<div id="enc-host" class="mb"></div><h3 style="margin:4px 0 10px">Messages & feedback from teachers</h3>' : '<div id="mt-host"></div>') + `<div class="card pad0 chat"><div class="chat-list" id="th-list"></div><div class="chat-main" id="th-main"></div></div>`;
      function other(t) { return role === 'parent' ? DB.teacherById[t.teacher].full : DB.parentById[t.parent].name; }
      // Each person's own reading position in a conversation
      const readKey = t => App.session().userId + '|' + t.id;
      function unreadIn(t) { const at = (S().readThreads || {})[readKey(t)]; return at == null ? (t.msgs[t.msgs.length - 1].from !== me ? 1 : 0) : t.msgs.slice(at).filter(m => m.from !== me).length; }
      function markThread(t) { const r = S().readThreads = S().readThreads || {}; if (r[readKey(t)] !== t.msgs.length) { r[readKey(t)] = t.msgs.length; State.save(); } }
      const tell = (t, text) => { const n = { icon: 'message', type: 'Message', title: `${App.me().name}: ${text.length > 70 ? text.slice(0, 68) + '…' : text}`, link: 'messages:' + t.id }; if (me === 'parent') Flow.teacher(t.teacher, n); else Flow.guardian(t.parent, t.student, n); };
      const bubbles = t => t.msgs.map(m => `<div class="msg ${m.from === me ? 'me' : ''}">${esc(m.text)}<small>${fmtDate(m.time, 'time')}</small></div>`).join('');
      function drawList() {
        $('#th-list', el).innerHTML = threads().map(t => { const last = t.msgs[t.msgs.length - 1], unread = unreadIn(t); return `<div class="thread ${t.id === active ? 'active' : ''}" data-t="${t.id}">${avatar(other(t), 'sm')}<div class="grow" style="min-width:0"><div class="row between"><b style="font-size:13px">${esc(other(t))}</b><small class="subtle">${relTime(last.time)}</small></div><div style="font-size:12.5px;font-weight:600;color:var(--text-2)">${esc(t.subject)}</div><div class="subtle" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${last.from === me ? 'You: ' : ''}${esc(last.text)}</div></div>${unread ? '<span class="nav-count" style="align-self:center">${unread}</span>' : ''}</div>`; }).join('');
        $$('[data-t]', el).forEach(x => x.onclick = () => { active = x.dataset.t; drawMain(); drawList(); });
      }
      function drawMain() {
        const t = threads().find(x => x.id === active);
        const main = $('#th-main', el);
        if (!t) { main.innerHTML = empty('message', 'No conversation selected'); return; }
        const stu = DB.studentById[t.student]; markThread(t);
        main.innerHTML = `<div class="chat-head">${avatar(other(t))}<div class="grow"><b>${esc(other(t))}</b><div class="subtle">${esc(t.subject)} · re: ${esc(stu.name)} (${stu.classId})</div></div><button class="icon-btn" title="Call" id="th-call">${icon('phone', 'sm')}</button></div>
          <div class="chat-msgs" id="msgs">${bubbles(t)}</div>
          <div class="chat-input"><input class="input" id="msg-in" placeholder="Type a message…" autocomplete="off"><button class="btn primary" id="msg-send">${icon('send', 'sm')} Send</button></div>`;
        const box = $('#msgs', el); box.scrollTop = box.scrollHeight;
        $('#th-call', el).onclick = () => toast('Calling is not available in this demo. Phone: ' + (role === 'parent' ? DB.teacherById[t.teacher].phone : DB.parentById[t.parent].phone), 'info');
        const send = () => {
          const v = $('#msg-in', el).value.trim(); if (!v) return;
          (S().newMessages[t.id] = S().newMessages[t.id] || []).push({ from: me, text: v, time: Flow.now() }); tell(t, v);
          State.save(); drawMain(); drawList();
        };
        $('#msg-send', el).onclick = send;
        $('#msg-in', el).onkeydown = e => { if (e.key === 'Enter') send(); };
        $('#msg-in', el).focus();
      }
      $('#msg-new', el).onclick = () => {
        let to;
        if (role === 'parent') { const st = App.student(); to = DB.teachers.filter(t => t.classes.includes(st.classId)).map(t => [t.id, t.full + ' · ' + DB.subjects[t.subject].name]); }
        else to = App.teacher().classes.slice().sort((a, b) => (b === App.teacher().classTeacher) - (a === App.teacher().classTeacher)).flatMap(c => App.classStudents(c)).map(s => [s.id, DB.parentById[s.parentId].name + ' (parent of ' + s.name + ', ' + s.classId + ')']);
        modal({ title: 'New message', icon: 'message', okText: 'Send', body: `<div class="field"><label>To</label><select class="select" name="to">${opts(to)}</select></div><div class="field"><label>Subject</label><input class="input" name="subject" placeholder="e.g. Query about homework"></div><div class="field"><label>Message</label><textarea class="textarea" name="text"></textarea></div>`,
          onOk: m => {
            const d = formData(m); if (!d.text || !d.subject) { toast('Add a subject and message', 'bad'); return false; }
            const th = role === 'parent' ? { id: UI.uid('TH'), parent: App.session().userId, teacher: d.to, student: App.student().id, subject: d.subject, msgs: [{ from: 'parent', text: d.text, time: Flow.now() }] } : { id: UI.uid('TH'), parent: DB.studentById[d.to].parentId, teacher: App.teacher().id, student: d.to, subject: d.subject, msgs: [{ from: 'teacher', text: d.text, time: Flow.now() }] };
            (S().newThreads = S().newThreads || []).unshift(th); tell(th, d.subject); State.save(); active = th.id; drawList(); drawMain(); toast('Message sent');
          } });
      };
      drawMain(); drawList();
      // New messages appear without disturbing a half-typed reply
      let seen = JSON.stringify(threads());
      el.live = () => {
        const nowT = JSON.stringify(threads()); if (nowT !== seen) { seen = nowT; const t = threads().find(x => x.id === active), box = $('#msgs', el); if (t && box) { box.innerHTML = bubbles(t); box.scrollTop = box.scrollHeight; markThread(t); } else drawMain(); drawList(); }
        if (role === 'teacher') drawMeetings();
      };
      function drawMeetings() {
        const l = Flow.meetings(), host = $('#mt-host', el); host.innerHTML = l.length ? `<div class="card mb"><div class="card-head"><h3>Meeting requests from parents</h3></div><div class="list">${l.map(m => `<div class="li"><div class="li-ic tint-teal">${icon('calendar', 'sm')}</div><div class="grow"><b>${esc(DB.parentById[m.parent].name)}</b> · about ${esc(DB.studentById[m.student].name)} (${DB.studentById[m.student].classId})<div class="li-sub">${esc(m.slot)}${m.note ? ' · ' + esc(m.note) : ''}${m.reply ? ' · You said: ' + esc(m.reply) : ''}</div></div>${m.status === 'Requested' ? `<button class="btn sm" data-mn="${m.id}">Decline</button><button class="btn sm primary" data-my="${m.id}">Confirm</button>` : status(m.status)}</div>`).join('')}</div></div>` : '';
        $$('[data-my]', host).forEach(b => b.onclick = () => { Flow.answerMeeting(b.dataset.my, 'Confirmed'); toast('Meeting confirmed. The parent has been told.'); drawMeetings(); });
        $$('[data-mn]', host).forEach(b => b.onclick = () => modal({ title: 'Decline this meeting?', icon: 'calendar', okText: 'Decline', body: '<div class="field"><label>Message to the parent</label><input class="input" name="r" placeholder="e.g. Could we meet on Monday at 2:30 PM instead?"></div>', onOk: m => { const r = formData(m).r; if (!r) { toast('Write a short message', 'bad'); return false; } Flow.answerMeeting(b.dataset.mn, 'Declined', r); toast('The parent has been told'); drawMeetings(); } }));
      }
      const fb = $('#fb-new', el);
      if (fb) fb.onclick = () => {
        const t = App.teacher(), kids = c => App.classStudents(c).map(s => [s.id, s.name]);
        modal({ title: 'Write feedback', icon: 'message', okText: 'Send to parents', body: `<div class="form-grid"><div class="field"><label>Class</label><select class="select" name="cls">${opts(t.classes, t.classTeacher)}</select></div><div class="field"><label>Student</label><select class="select" name="student">${opts(kids(t.classTeacher))}</select></div><div class="field full"><label>Rating</label><select class="select" name="rating">${opts([['5', '5 · Excellent'], ['4', '4 · Very good'], ['3', '3 · Good'], ['2', '2 · Needs practice'], ['1', '1 · Needs support']], '4')}</select></div><div class="field full"><label>Feedback</label><textarea class="textarea" name="text" rows="4"></textarea></div></div>`,
          onOpen: m => { $('[name=cls]', m).onchange = e => { $('[name=student]', m).innerHTML = opts(kids(e.target.value)); }; },
          onOk: m => { const d = formData(m); if (!d.text) { toast('Write your feedback', 'bad'); return false; } Flow.giveFeedback(d); toast('Feedback sent to the parents of ' + DB.studentById[d.student].name); } });
      };
      if (role === 'teacher') drawMeetings();
      if (role === 'parent') Plus.encourage($('#enc-host', el), param === 'encourage');
    }
  });
})();
