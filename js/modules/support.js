/* =========================================================================
   Help & Support: Help Centre (FAQs, guides, contacts), My Requests
   (tickets routed to the right team), Support Desk (teacher / admin
   queue + confidential concerns) and Report a Concern.
   Preview mock-ups: everything is stored in the browser for the demo.
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, avatar, fmtDate, relTime, status, modal, drawer, toast, opts, formData, pageHead, empty, stat } = UI;
  const S = () => State.get();
  const NOW = Flow.now();
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ------------------------------ ticket store ------------------------------ */
  function allTickets() {
    const edits = S().ticketEdits || {};
    return clone(DB.ticketsSeed).concat(clone(S().tickets || [])).map(t => {
      const e = edits[t.id] || {};
      const msgs = t.msgs.concat(e.msgs || []);
      return Object.assign(t, e, { msgs });
    });
  }
  const ticket = id => allTickets().find(t => t.id === id);
  function patch(id, o) { const e = (S().ticketEdits = S().ticketEdits || {}); e[id] = Object.assign({}, e[id], o, { msgs: (e[id] || {}).msgs || [] }); State.save(); }
  function addMsg(id, m) { const e = (S().ticketEdits = S().ticketEdits || {}); e[id] = e[id] || { msgs: [] }; (e[id].msgs = e[id].msgs || []).push(m); e[id].updated = m.time; State.save(); }
  const myId = () => App.session().userId;
  function mine() { return allTickets().filter(t => t.requesterId === myId()).sort((a, b) => b.updated.localeCompare(a.updated)); }
  function deskTickets(role) {
    const list = allTickets().filter(t => !/^DynPro/.test(t.team));
    if (role === 'admin') return list;
    const me = App.teacher();
    return list.filter(t => t.assignee === me.id || (t.team === 'Class teacher' && t.student && DB.studentById[t.student] && DB.studentById[t.student].classId === me.classTeacher));
  }
  const SLA_H = { High: 4, Normal: 24, Low: 48 };
  function sla(t) {
    if (t.status === 'Resolved' || t.status === 'Closed') return '<span class="subtle">Met</span>';
    const answered = t.msgs.some(m => m.from === 'staff');
    if (answered) return '<span class="badge good">Responded</span>';
    const due = new Date(t.created).getTime() + SLA_H[t.priority] * 3600000;
    const left = Math.round((due - new Date(NOW).getTime()) / 3600000);
    return left < 0 ? `<span class="badge bad"><span class="bdot"></span>Overdue ${-left} h</span>` : `<span class="badge warn"><span class="bdot"></span>Due in ${left} h</span>`;
  }
  const isOverdue = t => !['Resolved', 'Closed'].includes(t.status) && !t.msgs.some(m => m.from === 'staff') && new Date(t.created).getTime() + SLA_H[t.priority] * 3600000 < new Date(NOW).getTime();
  function teamLabel(t) {
    if (t.assignee && DB.teacherById[t.assignee]) return t.team + ' · ' + DB.teacherById[t.assignee].full;
    return t.team;
  }
  const prioBadge = p => `<span class="badge ${p === 'High' ? 'bad' : p === 'Low' ? '' : 'info'}">${esc(p)}</span>`;

  // Tells the other side of a request: the person who raised it, or whoever handles it
  function tellRequester(t, title) { if (['student', 'parent', 'teacher'].includes(t.role)) Flow.push(t.role, { to: [t.requesterId], icon: 'ticket', type: 'Support', title, link: 'support' }); }
  function tellDesk(t, title) { if (/^DynPro/.test(t.team)) return; const n = { icon: 'ticket', type: 'Support', title, link: 'support-desk' }; if (t.assignee && DB.teacherById[t.assignee]) Flow.teacher(t.assignee, n); Flow.office(n); }

  /* ------------------------------ ticket drawer ------------------------------ */
  function openTicket(id, mode, onChange) {
    const draw = (d, close) => {
      const t = ticket(id);
      const reqSide = mode === 'requester';
      const stu = t.student && DB.studentById[t.student];
      const body = `<div class="row wrap" style="gap:6px;margin-bottom:12px">${status(t.status)}${prioBadge(t.priority)}<span class="badge">${icon('ticket', 'sm')} ${esc(t.id)}</span></div>
        <dl class="kv mb"><dt>Category</dt><dd>${esc(t.cat)}</dd><dt>Handled by</dt><dd>${esc(teamLabel(t))}</dd><dt>From</dt><dd>${esc(t.requester)} · ${App.roleName(t.role)}</dd>${stu ? `<dt>About</dt><dd>${esc(stu.name)} (${stu.classId})</dd>` : ''}<dt>Raised</dt><dd>${fmtDate(t.created, 'time')}</dd><dt>Response target</dt><dd>${DB.ticketSLA[t.priority][0]} · ${sla(t)}</dd></dl>
        <div class="chat-msgs" style="border:1px solid var(--border);border-radius:12px;max-height:340px">${t.msgs.map(m => m.from === 'note' ? `<div class="callout warn" style="align-self:stretch">${icon('lock', 'sm')}<span><b>Internal note · ${esc(m.name)}</b><br>${esc(m.text)}</span></div>` : `<div class="msg ${(m.from === 'req') === reqSide ? 'me' : ''}"><b style="font-size:12px">${esc(m.from === 'req' ? t.requester : m.name)}</b><br>${esc(m.text)}<small>${fmtDate(m.time, 'time')}</small></div>`).join('')}</div>
        ${t.status === 'Resolved' && reqSide ? `<div class="card mt" style="background:var(--surface-2)"><b>How did we do?</b><div class="row" style="margin-top:8px;gap:4px">${[1, 2, 3, 4, 5].map(n => `<button class="icon-btn" data-rate="${n}" aria-label="${n} stars" style="color:${(t.rating || 0) >= n ? 'var(--amber)' : 'var(--text-3)'}">${icon('star')}</button>`).join('')}<span class="subtle">${t.rating ? 'Thanks for your feedback' : 'Rate this response'}</span></div></div>` : ''}
        ${!reqSide ? `<div class="form-grid mt"><div class="field"><label>Status</label><select class="select sm" id="tk-st">${opts(['Open', 'In Progress', 'Waiting on requester', 'Resolved'], t.status)}</select></div><div class="field"><label>Priority</label><select class="select sm" id="tk-pr">${opts(['High', 'Normal', 'Low'], t.priority)}</select></div></div>
          <div class="chips" style="margin-bottom:8px">${DB.cannedReplies.map((c, i) => `<button class="chip" data-can="${i}">${esc(c.slice(0, 34))}…</button>`).join('')}</div>` : ''}
        <textarea class="textarea" id="tk-in" rows="3" placeholder="${reqSide ? 'Add a reply…' : 'Write a reply to the requester…'}" style="margin-top:12px"></textarea>
        ${!reqSide ? '<label class="row subtle" style="margin-top:8px;gap:6px"><input type="checkbox" id="tk-note"> Internal note (not visible to the requester)</label>' : ''}`;
      d.querySelector('.modal-body').innerHTML = body;
      d.querySelector('.modal-foot').innerHTML = reqSide
        ? `${t.status === 'Resolved' ? `<button class="btn" id="tk-reopen">${icon('refresh', 'sm')} Reopen</button>` : `<button class="btn" id="tk-done">${icon('check', 'sm')} Mark as resolved</button>`}<span class="grow"></span><button class="btn primary" id="tk-send">${icon('send', 'sm')} Send</button>`
        : `<span class="grow"></span><button class="btn primary" id="tk-send">${icon('send', 'sm')} Send reply</button>`;
      const box = $('.chat-msgs', d); box.scrollTop = box.scrollHeight;
      const me = App.me().name;
      $('#tk-send', d).onclick = () => {
        const v = $('#tk-in', d).value.trim(); if (!v) { toast('Write a message first', 'bad'); return; }
        const note = !reqSide && $('#tk-note', d).checked;
        addMsg(id, { from: reqSide ? 'req' : note ? 'note' : 'staff', name: me, text: v, time: NOW });
        if (!reqSide && !note && ticket(id).status === 'Open') patch(id, { status: 'In Progress' });
        if (!note) { (reqSide ? tellDesk : tellRequester)(ticket(id), `${reqSide ? 'New reply on' : 'The school replied to'} ${id}: ${ticket(id).title}`); State.save(); }
        toast(note ? 'Internal note added' : 'Reply sent'); draw(d, close); onChange && onChange();
      };
      $$('[data-can]', d).forEach(b => b.onclick = () => { $('#tk-in', d).value = DB.cannedReplies[+b.dataset.can]; });
      const st = $('#tk-st', d); if (st) st.onchange = () => { patch(id, { status: st.value, updated: NOW }); tellRequester(ticket(id), `${id} is now ${st.value}: ${ticket(id).title}`); State.save(); toast('Status set to ' + st.value); draw(d, close); onChange && onChange(); };
      const pr = $('#tk-pr', d); if (pr) pr.onchange = () => { patch(id, { priority: pr.value }); toast('Priority updated'); draw(d, close); onChange && onChange(); };
      const dn = $('#tk-done', d); if (dn) dn.onclick = () => { patch(id, { status: 'Resolved', updated: NOW }); toast('Request marked as resolved'); draw(d, close); onChange && onChange(); };
      const ro = $('#tk-reopen', d); if (ro) ro.onclick = () => { patch(id, { status: 'Open', updated: NOW }); tellDesk(ticket(id), `${id} was reopened: ${ticket(id).title}`); State.save(); toast('Request reopened', 'info'); draw(d, close); onChange && onChange(); };
      $$('[data-rate]', d).forEach(b => b.onclick = () => { patch(id, { rating: +b.dataset.rate }); toast('Thank you for rating this response'); draw(d, close); onChange && onChange(); });
    };
    // A reply from another window appears while the request is open, unless this person is writing
    let refresh; const off = () => window.removeEventListener('campus:changed', refresh);
    drawer({ title: esc(ticket(id).title), body: '', foot: ' ', onOpen: (d, close) => { draw(d, close); refresh = () => { if (!document.body.contains(d)) { off(); return; } const i = $('#tk-in', d); if (!i || !i.value.trim()) draw(d, close); }; window.addEventListener('campus:changed', refresh); } });
  }

  /* ------------------------------ new request ------------------------------ */
  function routeInfo(role, cat, childId) {
    const pair = DB.ticketCategories[role].find(c => c[0] === cat) || DB.ticketCategories[role][0];
    const team = pair[1]; let assignee = null; let who = team;
    if (team === 'Class teacher') {
      const st = role === 'parent' ? DB.studentById[childId] : App.student();
      const ct = DB.teachers.find(t => t.classTeacher === st.classId);
      if (ct) { assignee = ct.id; who = 'Class teacher · ' + ct.full; }
    }
    return { team, assignee, who };
  }
  function newRequest(role, preset, onDone) {
    const cats = DB.ticketCategories[role];
    const kids = role === 'parent' ? App.children() : [];
    modal({ title: role === 'admin' ? 'New request to DynPro Support' : 'Raise a request', icon: 'lifebuoy', tint: 'teal', size: 'wide', okText: 'Send request',
      body: `<div class="form-grid">
        <div class="field"><label>What is it about?</label><select class="select" name="cat" id="nr-cat">${opts(cats.map(c => c[0]), preset || cats[0][0])}</select></div>
        ${role === 'parent' ? `<div class="field"><label>Which child?</label><select class="select" name="child" id="nr-child">${opts(kids.map(k => [k.id, k.name + ' · ' + k.classId]), App.student().id)}</select></div>` : '<div class="field"><label>Priority</label><select class="select" name="priority">' + opts(['Normal', 'High', 'Low']) + '</select></div>'}
        <div class="field full"><label>Subject</label><input class="input" name="title" placeholder="A short summary, e.g. Fee receipt not received"></div>
        <div class="field full"><label>Details</label><textarea class="textarea" name="text" rows="4" placeholder="Tell us what happened and what you need"></textarea></div>
        ${role === 'parent' ? '<div class="field"><label>Priority</label><select class="select" name="priority">' + opts(['Normal', 'High', 'Low']) + '</select></div>' : ''}
        <div class="field"><label>Attachment (optional)</label><label class="btn sm" style="justify-content:flex-start">${icon('upload', 'sm')} <span id="nr-file">Choose a file</span><input type="file" hidden id="nr-up"></label></div>
      </div><div class="callout info" id="nr-route"></div>`,
      onOpen: m => {
        const upd = () => { const r = routeInfo(role, $('#nr-cat', m).value, kids.length ? $('#nr-child', m).value : null); const pr = $('[name=priority]', m).value; $('#nr-route', m).innerHTML = `${icon('arrow-right')}<span>Goes to <b>${esc(r.who)}</b> · first response within <b>${DB.ticketSLA[pr][0]}</b>.</span>`; };
        $('#nr-cat', m).onchange = upd; $('[name=priority]', m).onchange = upd; if (kids.length) $('#nr-child', m).onchange = upd; upd();
        $('#nr-up', m).onchange = e => { $('#nr-file', m).textContent = e.target.files[0] ? e.target.files[0].name : 'Choose a file'; };
      },
      onOk: m => {
        const d = formData(m); if (!d.title || !d.text) { toast('Add a subject and details', 'bad'); return false; }
        const r = routeInfo(role, d.cat, d.child);
        const n = 1060 + (S().tickets || []).length;
        const id = (role === 'admin' ? 'TKT-V' : 'TKT-') + n;
        const studentId = role === 'parent' ? d.child : role === 'student' ? myId() : null;
        (S().tickets = S().tickets || []).unshift({ id, title: d.title, cat: d.cat, team: r.team, assignee: r.assignee, role, requesterId: myId(), requester: App.me().name, student: studentId, priority: d.priority || 'Normal', status: 'Open', rating: null, created: NOW, updated: NOW, msgs: [{ from: 'req', text: d.text, time: NOW }] });
        tellDesk(ticket(id), `New request from ${App.me().name}: ${d.title}`); State.save();
        toast(`Request ${id} sent to ${r.team}`);
        setTimeout(() => { addMsg(id, { from: 'staff', name: r.who.replace('Class teacher · ', ''), text: `Hello, we have received your request (${id}) and will get back to you within ${DB.ticketSLA[d.priority || 'Normal'][0]}.`, time: NOW }); onDone && onDone(); }, 1600);
        onDone && onDone();
      } });
  }

  /* ============================ Help Centre ============================ */
  const roleFaqs = role => DB.faqs.filter(f => f.roles.includes(role));
  const roleTopics = role => DB.helpTopics.filter(t => t.roles.includes(role) && roleFaqs(role).some(f => f.topic === t.id));
  function guideModal(g) {
    modal({ title: esc(g.title), icon: 'map', tint: 'teal', foot: '<button class="btn primary" data-close>Done</button>',
      body: `<p class="subtle" style="margin-top:0">${g.mins} minute guide</p><div class="list">${g.steps.map((s, i) => `<div class="li"><span class="li-ic tint-indigo" style="font-weight:700">${i + 1}</span><div class="grow li-title">${esc(s[0])}</div>${s[1] && Nav.allowed(App.role).includes(s[1].split(':')[0]) ? `<button class="btn sm" data-go="${s[1]}" data-close>Open ${icon('arrow-right', 'sm')}</button>` : ''}</div>`).join('')}</div>` });
  }
  function contactsHTML(role, compact, only) {
    return `<div class="list">${DB.supportContacts.filter(c => c.roles.includes(role) && (!only || only.includes(c.id))).map(c => `<div class="li" style="align-items:flex-start"><span class="li-ic tint-${c.tint}">${icon(c.icon, 'sm')}</span><div class="grow"><div class="li-title">${esc(c.name)}</div><div class="li-sub">${esc(c.who)}</div>${compact ? '' : `<div class="li-sub">${esc(c.phone)}</div><div class="li-sub">${esc(c.email)}</div>`}<div class="li-sub">${esc(c.hours)}</div></div></div>`).join('')}</div>`;
  }

  Nav.register('help', {
    title: 'Help Centre',
    render(el, param, role) {
      let topic = null, q = '', openId = null;
      if (param && param.startsWith('q=')) q = param.slice(2);
      else if (param && DB.helpTopics.some(t => t.id === param)) topic = param;
      else if (param) { const f = DB.faqs.find(x => x.id === param); if (f) { openId = f.id; topic = f.topic; } }
      const kid = App.isKid();
      const raise = role === 'admin' ? 'support-desk' : 'support:new';
      el.innerHTML = pageHead('Help Centre', `Answers, guides and contacts for ${App.roleName(role).toLowerCase()}s.`, `<button class="btn" data-go="policies">${icon('shield', 'sm')} Policies</button><button class="btn primary" data-go="${role === 'admin' ? 'support:new' : raise}">${icon('lifebuoy', 'sm')} ${role === 'admin' ? 'Contact DynPro' : 'Raise a request'}</button>`) + `
        ${kid ? `<div class="grid g3 mb">
          <button class="card hover" data-go="support:new" style="text-align:center;font:inherit"><div style="font-size:40px">🙋</div><h3>Ask my teacher</h3><p class="subtle">Questions about homework or marks</p></button>
          <button class="card hover" data-go="concern" style="text-align:center;font:inherit"><div style="font-size:40px">🤗</div><h3>Someone was unkind</h3><p class="subtle">Tell a grown-up safely</p></button>
          <button class="card hover" id="kid-faq" style="text-align:center;font:inherit"><div style="font-size:40px">💡</div><h3>How do I…?</h3><p class="subtle">Easy answers</p></button></div>` : ''}
        <div class="hero mb"><h1>How can we help?</h1><p>Search answers about ${role === 'parent' ? 'your child\'s learning, fees, messages and privacy' : role === 'admin' ? 'running the school, support and compliance' : role === 'teacher' ? 'classes, lessons, whiteboards and parent communication' : 'homework, practice, boards and your account'}.</p>
          <div class="hero-row"><div class="search-in" style="position:relative;flex:1;max-width:560px">${icon('search', 'sm')}<input class="input" id="h-q" placeholder="Search help articles…" value="${esc(q)}" style="padding-left:34px;height:44px;color:var(--text)"></div></div></div>
        <div class="grid g-2-1"><div class="col" style="gap:18px">
          <div class="chips" id="h-topics"></div>
          <div class="card"><div class="card-head"><h3 id="h-title">Frequently asked questions</h3><span class="subtle" id="h-count"></span></div><div id="h-faqs"></div></div>
        </div><div class="col" style="gap:18px">
          <div class="card"><div class="card-head"><h3>${icon('map', 'sm')} Quick-start guides</h3></div><div class="list">${DB.quickGuides[role].map((g, i) => `<div class="li clickable" data-guide="${i}" style="cursor:pointer"><span class="li-ic tint-teal">${icon('play', 'sm')}</span><div class="grow"><div class="li-title">${esc(g.title)}</div><div class="li-sub">${g.steps.length} steps · ${g.mins} min</div></div>${icon('chevron-right', 'sm')}</div>`).join('')}</div></div>
          <div class="card"><div class="card-head"><h3>${icon('phone', 'sm')} Contacts</h3></div>${contactsHTML(role, false)}</div>
          <div class="card" style="background:linear-gradient(135deg,var(--primary-50),var(--teal-50))"><h3>Still need help?</h3><p class="subtle" style="margin:6px 0 12px">${role === 'admin' ? 'Contact the DynPro platform team. Critical issues are answered 24 × 7.' : 'Raise a request and it goes straight to the right team. You can track every reply.'}</p><div class="row wrap"><button class="btn primary sm" data-go="${role === 'admin' ? 'support:new' : 'support:new'}">${icon('lifebuoy', 'sm')} Raise a request</button>${role !== 'admin' ? `<button class="btn sm" data-go="concern">${icon('flag', 'sm')} Report a concern</button>` : ''}</div></div>
        </div></div>`;
      function draw() {
        const topics = roleTopics(role);
        $('#h-topics', el).innerHTML = `<button class="chip ${!topic ? 'active' : ''}" data-tp="">All topics</button>` + topics.map(t => `<button class="chip ${topic === t.id ? 'active' : ''}" data-tp="${t.id}">${icon(t.icon, 'sm')} ${esc(t.label)}</button>`).join('');
        $$('[data-tp]', el).forEach(b => b.onclick = () => { topic = b.dataset.tp || null; openId = null; draw(); });
        const ql = q.trim().toLowerCase();
        const list = roleFaqs(role).filter(f => (!topic || f.topic === topic) && (!ql || (f.q + ' ' + f.a).toLowerCase().includes(ql)));
        $('#h-title', el).textContent = ql ? `Results for “${q}”` : topic ? DB.helpTopics.find(t => t.id === topic).label : 'Frequently asked questions';
        $('#h-count', el).textContent = list.length + ' articles';
        $('#h-faqs', el).innerHTML = list.length ? list.map(f => `<details class="faq" id="faq-${f.id}" ${f.id === openId ? 'open' : ''}><summary>${esc(f.q)}${icon('chevron-down', 'sm')}</summary><div class="faq-a"><p>${esc(f.a)}</p><div class="row wrap">${f.page && Nav.allowed(role).includes(f.page) ? `<button class="btn sm" data-go="${f.page}">${icon('arrow-right', 'sm')} Go to ${esc(Nav.labelFor(role, f.page))}</button>` : ''}<span class="grow"></span><span class="subtle">Was this helpful?</span><button class="btn sm ghost" data-help="y">${icon('check', 'sm')} Yes</button><button class="btn sm ghost" data-help="n">${icon('x', 'sm')} No</button></div></div></details>`).join('') : empty('search', 'No answers found', 'Try other words, or raise a request and we will help.');
        $$('[data-help]', el).forEach(b => b.onclick = () => toast(b.dataset.help === 'y' ? 'Thanks for your feedback' : 'Sorry about that. Raise a request and our team will help.', b.dataset.help === 'y' ? 'good' : 'info'));
        if (openId) { const x = $('#faq-' + openId, el); if (x) setTimeout(() => x.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60); }
      }
      $('#h-q', el).oninput = e => { q = e.target.value; topic = null; openId = null; draw(); };
      $$('[data-guide]', el).forEach(b => b.onclick = () => guideModal(DB.quickGuides[role][+b.dataset.guide]));
      const kf = $('#kid-faq', el); if (kf) kf.onclick = () => $('#h-faqs', el).scrollIntoView({ behavior: 'smooth' });
      draw();
    }
  });

  /* ============================ My Requests ============================ */
  Nav.register('support', {
    title: 'My Requests',
    render(el, param, role) {
      const isAdmin = role === 'admin';
      el.innerHTML = pageHead(isAdmin ? 'DynPro Support Requests' : 'My Requests', isAdmin ? 'Requests from the school to the DynPro platform team.' : 'Raise a request and it is sent to the right team automatically. Track every reply here.', `<button class="btn" data-go="help">${icon('help', 'sm')} Help Centre</button><button class="btn primary" id="sr-new">${icon('plus', 'sm')} New request</button>`) + `
        <div class="kpi-row mb" id="sr-kpi"></div>
        <div class="grid g-2-1"><div class="card"><div class="card-head"><h3>${icon('ticket', 'sm')} Your requests</h3></div><div id="sr-t"></div></div>
        <div class="col" style="gap:18px"><div class="card"><div class="card-head"><h3>Who handles what</h3></div><div class="list">${DB.ticketCategories[role].map(c => `<div class="li"><div class="grow"><div class="li-title">${esc(c[0])}</div><div class="li-sub">${icon('arrow-right', 'sm')} ${esc(c[1])}</div></div></div>`).join('')}</div></div>
        <div class="card"><div class="card-head"><h3>Response targets</h3></div><div class="list">${Object.entries(DB.ticketSLA).map(([p, v]) => `<div class="li">${prioBadge(p)}<div class="grow li-sub">First reply ${v[0]} · resolved ${v[1]}</div></div>`).join('')}</div></div></div></div>`;
      let table;
      function kpis() {
        const l = mine(); const rated = l.filter(t => t.rating);
        $('#sr-kpi', el).innerHTML = stat({ icon: 'inbox', tint: 'indigo', label: 'Open', value: l.filter(t => t.status === 'Open').length }) + stat({ icon: 'clock', tint: 'amber', label: 'In progress', value: l.filter(t => ['In Progress', 'Waiting on requester'].includes(t.status)).length }) + stat({ icon: 'check-circle', tint: 'good', label: 'Resolved', value: l.filter(t => t.status === 'Resolved').length }) + stat({ icon: 'star', tint: 'pink', label: 'Your rating', value: rated.length ? (rated.reduce((a, t) => a + t.rating, 0) / rated.length).toFixed(1) + ' / 5' : '—' });
      }
      const refresh = () => { kpis(); table && table.redraw(); };
      table = UI.dataTable($('#sr-t', el), { rows: mine, pageSize: 8, placeholder: 'Search your requests…', text: t => t.id + ' ' + t.title + ' ' + t.cat,
        filters: [{ label: 'Status', options: ['Open', 'In Progress', 'Waiting on requester', 'Resolved'], fn: (t, v) => t.status === v }],
        cols: [
          { label: 'Request', key: 'title', render: t => `<b>${esc(t.title)}</b><div class="subtle">${esc(t.id)} · ${esc(t.cat)}${t.student && role === 'parent' ? ' · ' + esc(DB.studentById[t.student].name.split(' ')[0]) : ''}</div>` },
          { label: 'Sent to', sort: t => t.team, render: t => esc(teamLabel(t)) },
          { label: 'Status', key: 'status', render: t => status(t.status) },
          { label: 'Updated', key: 'updated', render: t => `<span class="subtle">${relTime(t.updated)}</span>` }
        ], sortKey: 3, sortDir: -1, onRow: t => openTicket(t.id, 'requester', refresh) });
      kpis();
      $('#sr-new', el).onclick = () => newRequest(role, null, refresh);
      if (param && param.startsWith('new')) newRequest(role, param.split(':')[1] || null, refresh);
      else if (param && ticket(param)) openTicket(param, 'requester', refresh);
    }
  });

  /* ============================ Support Desk ============================ */
  /* Safeguarding cases. Who may open which case is decided in SIS (sis/core.js). */
  const isOpenCase = c => !['Resolved', 'Closed'].includes(c.status);
  function drawCases(host) {
    const l = SIS.concernList(), draw = () => drawCases(host);
    host.innerHTML = `<div class="callout bad mb">${icon('lock')}<span><b>Confidential.</b> You see only the cases your team handles. Every time a case is opened, it is recorded.</span></div>` + (l.length ? `<div class="col" style="gap:14px">${l.map(c => { const ty = DB.concernTypes.find(x => x[0] === c.type) || ['', '', '✉️']; return `<div class="card"><div class="row"><div style="font-size:28px">${ty[2]}</div><div class="grow"><div class="row wrap" style="gap:6px"><h3>${esc(c.type)}</h3>${status(c.status)}<span class="badge">${esc(c.id)}</span></div><div class="subtle">${fmtDate(c.date)} · ${esc(c.team)}</div></div><button class="btn sm" data-cn="${esc(c.id)}">Open case</button></div></div>`; }).join('')}</div>` : empty('shield', 'No cases for you', 'Cases appear here when they are sent to a team you belong to.'));
    $$('[data-cn]', host).forEach(b => b.onclick = () => {
      let c; try { c = SIS.openConcern(b.dataset.cn); } catch (e) { toast(e.message, 'bad'); return; }
      modal({ title: 'Case ' + esc(c.id), icon: 'shield', tint: 'bad', okText: 'Save case', body: `<dl class="kv mb"><dt>Type</dt><dd>${esc(c.type)}</dd><dt>Team</dt><dd>${esc(c.team)}</dd><dt>Reported by</dt><dd>${esc(c.reporter)}</dd><dt>Reported on</dt><dd>${fmtDate(c.date)}</dd>${c.when ? `<dt>Happened on</dt><dd>${fmtDate(c.when)}</dd>` : ''}<dt>Where</dt><dd>${esc(c.where || '—')}</dd>${c.who ? `<dt>People involved</dt><dd>${esc(c.who)}</dd>` : ''}</dl><p class="muted">${esc(c.text)}</p><div class="field"><label>Status</label><select class="select" name="status">${opts(['Received', 'Under review', 'Resolved', 'Closed'], c.status)}</select></div><div class="field"><label>Action taken (case note)</label><textarea class="textarea" name="action" rows="3" placeholder="e.g. Spoke with both students and informed parents">${esc(c.action || '')}</textarea></div><label class="row subtle" style="gap:6px"><input type="checkbox" name="parentsTold" value="y" ${c.parentsTold ? 'checked' : ''}> The parents involved have been told${c.parentsTold ? ' (' + fmtDate(c.parentsTold) + ')' : ''}</label><details class="mt"><summary>Who has used this case (${c.log.length})</summary><div class="list">${c.log.slice(0, 30).map(x => `<div class="li"><div class="grow li-sub">${esc(x.name)} · ${esc(x.action)}</div><span class="subtle">${fmtDate(x.time, 'time')}</span></div>`).join('')}</div></details>${SIS.scopeCampuses('counselling', 'M').length ? '<button class="btn sm mt" data-support>Start a support case for a student</button>' : ''}`,
        onOpen: (m, close) => { const b = $('[data-support]', m); if (b) b.onclick = () => { close(); SISUI.caseFromConcern(c.id); }; },
        onOk: m => { const d = formData(m); try { SIS.saveConcern(c.id, { status: d.status, action: d.action, parentsTold: d.parentsTold.length > 0 }); } catch (e) { toast(e.message, 'bad'); return false; } toast('Case updated'); draw(); } });
    });
  }
  Nav.register('concerns', { title: 'Safeguarding Cases', render(el) { el.innerHTML = pageHead('Safeguarding Cases', 'Reports from students, parents and staff that your team handles.') + '<div id="sc-b"></div>'; drawCases($('#sc-b', el)); } });
  Nav.register('support-desk', {
    title: 'Support Desk',
    render(el, param, role) {
      const admin = role === 'admin', head = App.role === 'group'; // safeguarding cases are for the campus committee only
      let tab = param === 'concerns' && admin && !head ? 'concerns' : param === 'routing' && admin ? 'routing' : 'queue';
      el.innerHTML = pageHead(admin ? 'Support Desk' : 'Parent & Student Tickets', admin ? 'Every request from students, parents and staff, with response targets.' : 'Requests from parents and students that are assigned to you.', admin ? `<button class="btn" id="sd-exp">${icon('download', 'sm')} Export</button>` : '') + '<div class="kpi-row mb" id="sd-kpi"></div><div id="sd-tabs"></div><div id="sd-body"></div>';
      function kpis() {
        const l = deskTickets(role); const rated = l.filter(t => t.rating);
        $('#sd-kpi', el).innerHTML = stat({ icon: 'inbox', tint: 'indigo', label: 'Open requests', value: l.filter(t => !['Resolved', 'Closed'].includes(t.status)).length }) + stat({ icon: 'alert', tint: 'bad', label: 'Response overdue', value: l.filter(isOverdue).length, sub: 'Past first-reply target' }) + stat({ icon: 'check-circle', tint: 'good', label: 'Resolved', value: l.filter(t => t.status === 'Resolved').length }) + stat({ icon: 'star', tint: 'amber', label: 'Satisfaction', value: rated.length ? (rated.reduce((a, t) => a + t.rating, 0) / rated.length).toFixed(1) + ' / 5' : '—', sub: rated.length + ' ratings' });
      }
      const tabsList = [{ id: 'queue', label: 'Tickets', icon: 'ticket', count: deskTickets(role).filter(t => !['Resolved', 'Closed'].includes(t.status)).length }];
      if (admin) tabsList.push(...(head ? [] : [{ id: 'concerns', label: 'Safeguarding concerns', icon: 'shield', count: SIS.concernList().filter(isOpenCase).length }]), { id: 'routing', label: 'Routing & targets', icon: 'arrow-right' });
      UI.tabs($('#sd-tabs', el), tabsList, tab, t => { tab = t; body(); });
      function body() {
        const host = $('#sd-body', el);
        if (tab === 'queue') {
          let tb;
          const refresh = () => { kpis(); tb && tb.redraw(); };
          tb = UI.dataTable(host, { rows: () => deskTickets(role), pageSize: 10, placeholder: 'Search tickets…', text: t => t.id + ' ' + t.title + ' ' + t.requester + ' ' + t.cat,
            filters: [{ label: 'Status', options: ['Open', 'In Progress', 'Waiting on requester', 'Resolved'], fn: (t, v) => t.status === v }, { label: 'From', options: [['student', 'Students'], ['parent', 'Parents'], ['teacher', 'Teachers']], fn: (t, v) => t.role === v }].concat(admin ? [{ label: 'Team', options: ['Class teacher', 'Accounts', 'School office', 'IT Helpdesk', 'Academic coordinator', 'Data Protection Officer'], fn: (t, v) => t.team === v }] : []),
            cols: [
              { label: 'Request', key: 'title', render: t => `<b>${esc(t.title)}</b><div class="subtle">${esc(t.id)} · ${esc(t.cat)}</div>` },
              { label: 'From', key: 'requester', render: t => `<div class="person">${avatar(t.requester, 'sm')}<div><b>${esc(t.requester)}</b><small>${App.roleName(t.role)}</small></div></div>` },
              { label: 'Team', sort: t => t.team, render: t => esc(teamLabel(t)) },
              { label: 'Priority', key: 'priority', render: t => prioBadge(t.priority) },
              { label: 'First reply', sort: t => isOverdue(t) ? 0 : 1, render: sla },
              { label: 'Status', key: 'status', render: t => status(t.status) },
              { label: 'Updated', key: 'updated', render: t => `<span class="subtle">${relTime(t.updated)}</span>` }
            ], sortKey: 6, sortDir: -1, onRow: t => openTicket(t.id, 'desk', refresh) });
        } else if (tab === 'concerns') {
          drawCases(host);
        } else {
          host.innerHTML = `<div class="grid g2"><div class="card"><div class="card-head"><h3>Routing rules</h3><span class="subtle">Category → team</span></div><div class="table-wrap"><table class="tbl"><thead><tr><th>From</th><th>Category</th><th>Team</th></tr></thead><tbody>${['student', 'parent', 'teacher'].map(r => DB.ticketCategories[r].map(c => `<tr><td>${App.roleName(r)}</td><td>${esc(c[0])}</td><td>${esc(c[1])}</td></tr>`).join('')).join('')}</tbody></table></div></div>
            <div class="col" style="gap:18px"><div class="card"><div class="card-head"><h3>Response targets</h3><button class="btn sm" id="sla-ed">${icon('edit', 'sm')} Edit</button></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Priority</th><th>First reply</th><th>Resolution</th></tr></thead><tbody>${Object.entries(DB.ticketSLA).map(([p, v]) => `<tr><td>${prioBadge(p)}</td><td>${v[0]}</td><td>${v[1]}</td></tr>`).join('')}</tbody></table></div></div>
            <div class="card"><div class="card-head"><h3>Safeguarding routing</h3></div><div class="list">${DB.concernTypes.map(c => `<div class="li"><span style="font-size:20px">${c[2]}</span><div class="grow"><div class="li-title">${esc(c[0])}</div><div class="li-sub">${icon('arrow-right', 'sm')} ${esc(c[1])}</div></div></div>`).join('')}</div></div></div></div>`;
          $('#sla-ed', host).onclick = () => toast('Editing response targets is not part of this preview', 'info');
        }
      }
      kpis(); body();
      const ex = $('#sd-exp', el); if (ex) ex.onclick = () => { UI.download('support-tickets.csv', 'Ref,Title,Category,Team,From,Role,Priority,Status,Created\n' + deskTickets(role).map(t => [t.id, t.title, t.cat, t.team, t.requester, t.role, t.priority, t.status, t.created].map(x => '"' + String(x).replace(/"/g, '""') + '"').join(',')).join('\n'), 'text/csv'); toast('Tickets exported'); };
    }
  });

  /* ============================ Report a Concern ============================ */
  Nav.register('concern', {
    title: 'Report a Concern',
    render(el, param, role) {
      const kid = App.isKid();
      let type = null;
      el.innerHTML = pageHead('Report a Concern', kid ? 'You can tell us about anything that made you sad, scared or worried. A grown-up will help.' : 'Report bullying, a safety risk or a worry about a child. Reports go only to the safeguarding team.') + `
        <div class="grid g-2-1"><div class="card"><div class="card-head"><h3>${icon('flag', 'sm')} ${kid ? 'What happened?' : 'What would you like to report?'}</h3></div>
          <div class="grid g3" id="cn-types" style="gap:10px;margin-bottom:16px">${DB.concernTypes.map((c, i) => `<button class="card hover" data-ty="${i}" style="font:inherit;text-align:left;padding:14px"><div style="font-size:${kid ? 34 : 24}px">${c[2]}</div><div class="li-title" style="margin-top:6px">${esc(c[0])}</div></button>`).join('')}</div>
          <div id="cn-form" class="hidden"><div class="form-grid">
            ${role === 'parent' ? `<div class="field"><label>About which child?</label><select class="select" name="child">${opts(App.children().map(k => [k.id, k.name + ' · ' + k.classId]), App.student().id)}</select></div>` : ''}
            <div class="field"><label>Where did it happen?</label><input class="input" name="where" placeholder="${kid ? 'e.g. playground' : 'e.g. bus, playground, class group chat'}"></div>
            <div class="field"><label>When?</label><input class="input" type="date" name="when" value="2026-12-14"></div>
            ${kid ? '' : '<div class="field"><label>People involved (optional)</label><input class="input" name="who" placeholder="Names or class, if you know them"></div>'}
            <div class="field full"><label>${kid ? 'Tell us in your own words' : 'What happened?'}</label><textarea class="textarea" name="text" rows="4" placeholder="${kid ? 'You can write as much or as little as you like' : 'Describe what happened. Include anything that will help us act.'}"></textarea></div>
          </div>
          ${role !== 'admin' ? `<div class="li" style="border:0"><div class="grow"><div class="li-title">Report anonymously</div><div class="li-sub">Your name is not saved. You get a private code to follow up.</div></div><span class="toggle"><input type="checkbox" id="cn-anon"><span></span></span></div>` : ''}
          <div class="callout info" id="cn-route" style="margin:8px 0 14px"></div>
          <button class="btn primary" id="cn-send">${icon('send', 'sm')} Send report</button></div>
          <div id="cn-hint" class="subtle">Choose an option above to continue.</div>
        </div>
        <div class="col" style="gap:18px">
          <div class="card" style="border-color:#F8CACA;background:var(--bad-50)"><h3 style="color:#991B1B">${icon('alert', 'sm')} In danger right now?</h3><p style="margin:8px 0 10px;color:#991B1B">Tell the nearest teacher, or call:</p><div class="list"><div class="li"><b style="font-size:20px;color:#991B1B">112</b><div class="grow li-sub">Emergency response (police, ambulance)</div></div><div class="li"><b style="font-size:20px;color:#991B1B">1098</b><div class="grow li-sub">Childline · free, 24 hours</div></div></div></div>
          <div class="card"><div class="card-head"><h3>${icon('lock', 'sm')} Who will see this?</h3></div><p class="subtle" style="margin:0">${kid ? 'Only the special team of grown-ups whose job is to keep children safe. Your classmates will not see it.' : 'Only the team responsible. The Principal and the counsellor handle bullying and child protection, the counsellor handles wellbeing, and the Principal and the campus office handle unsafe places. Teachers are involved only if the committee asks. We acknowledge every report within 1 working day.'}</p></div>
          <div class="card"><div class="card-head"><h3>Talk to someone</h3></div>${contactsHTML(role, true, ['counsellor', 'pocso'])}</div>
          <div class="card"><div class="card-head"><h3>My reports</h3></div><div id="cn-mine"></div><div class="field" style="margin:14px 0 0"><label>Check an anonymous report</label><div class="row"><input class="input grow" id="cn-code" placeholder="Your private code" autocomplete="off"><button class="btn" id="cn-find">Check</button></div></div><div id="cn-found"></div></div>
        </div></div>`;
      function drawMine() {
        const l = SIS.myConcerns();
        $('#cn-mine', el).innerHTML = l.length ? `<div class="list">${l.map(c => `<div class="li"><div class="grow"><div class="li-title">${esc(c.type)}</div><div class="li-sub">${esc(c.id)} · ${fmtDate(c.date)}</div></div>${status(c.status)}</div>`).join('')}</div>` : '<p class="subtle" style="margin:0">You have not made any reports with your name.</p>';
      }
      $('#cn-find', el).onclick = () => { const c = SIS.concernByCode($('#cn-code', el).value); $('#cn-found', el).innerHTML = c ? `<div class="li"><div class="grow"><div class="li-title">${esc(c.type)}</div><div class="li-sub">${esc(c.id)} · ${fmtDate(c.date)}</div></div>${status(c.status)}</div>` : '<p class="subtle" style="margin:8px 0 0">No report has this code. Check it and try again.</p>'; };
      $$('[data-ty]', el).forEach(b => b.onclick = () => {
        type = DB.concernTypes[+b.dataset.ty];
        $$('[data-ty]', el).forEach(x => { x.style.borderColor = x === b ? 'var(--primary)' : ''; x.style.background = x === b ? 'var(--primary-50)' : ''; });
        $('#cn-form', el).classList.remove('hidden'); $('#cn-hint', el).classList.add('hidden');
        $('#cn-route', el).innerHTML = `${icon('shield')}<span>This goes privately to the <b>${esc(type[1])}</b>.</span>`;
      });
      $('#cn-send', el).onclick = () => {
        const d = formData($('#cn-form', el)); if (!d.text) { toast(kid ? 'Please write what happened' : 'Describe what happened', 'bad'); return; }
        const anon = $('#cn-anon', el) && $('#cn-anon', el).checked;
        const st = role === 'parent' ? DB.studentById[d.child] : role === 'student' ? App.student() : null;
        let r;
        try { r = SIS.reportConcern({ type: type[0], text: d.text, where: d.where, when: d.when, who: d.who, anon, classId: st ? st.classId : '', reporter: App.me().name + (st && role === 'student' ? ' (' + st.classId + ')' : role === 'parent' ? ' (parent of ' + st.name.split(' ')[0] + ')' : '') }); } catch (e) { toast(e.message, 'bad'); return; }
        modal({ title: kid ? 'Thank you for telling us 💛' : 'Report received', icon: 'check-circle', tint: 'good', foot: '<button class="btn primary" data-close>Close</button>', body: `<p>${kid ? 'You were brave to tell us. A grown-up from the safety team will talk to you soon.' : `Your report has been sent privately to the <b>${esc(type[1])}</b>. They will acknowledge it within 1 working day.`}</p><div class="callout info">${icon('ticket')}<span>${r.code ? `Your private code is <b>${r.code}</b>. Write it down. We did not save your name, so this code is the only way to follow up.` : `Your reference number is <b>${r.id}</b>. You can follow it under My reports.`}</span></div>` });
        $('#cn-form', el).querySelectorAll('input:not([type=date]):not([type=checkbox]), textarea').forEach(i => { i.value = ''; });
        drawMine();
      };
      drawMine();
    }
  });

  /* ------------------------------ top-bar help menu ------------------------------ */
  function helpDD(d, close) {
    const role = App.role; const page = Nav.parse().page;
    const here = roleFaqs(role).filter(f => f.page === page).slice(0, 3);
    const deskId = role === 'admin' ? 'support-desk' : 'support';
    d.innerHTML = `<div class="dd-head"><b>Help</b><div class="search-in" style="position:relative;margin-top:8px">${icon('search', 'sm')}<input class="input" id="hd-q" placeholder="Search help…" style="padding-left:32px;height:34px"></div></div>
      ${here.length ? `<div class="dd-sep"></div><div class="subtle" style="padding:6px 14px 2px;font-weight:700">Help for this page</div>${here.map(f => `<button class="dd-item" data-hd="help:${f.id}">${icon('help', 'sm')} ${esc(f.q)}</button>`).join('')}` : ''}
      <div class="dd-sep"></div>
      <button class="dd-item" data-hd="help">${icon('book-open', 'sm')} Help Centre</button>
      <button class="dd-item" data-hd="${deskId}">${icon('ticket', 'sm')} ${role === 'admin' ? 'Support desk' : 'My requests'}</button>
      ${role !== 'admin' ? `<button class="dd-item" data-hd="concern">${icon('flag', 'sm')} Report a concern</button>` : ''}
      <button class="dd-item" data-hd="policies">${icon('shield', 'sm')} Policies & privacy</button>`;
    $$('[data-hd]', d).forEach(b => b.onclick = () => { close(); const [p, x] = b.dataset.hd.split(':'); Nav.go(p, x); });
    const q = $('#hd-q', d); q.onkeydown = e => { if (e.key === 'Enter' && q.value.trim()) { close(); Nav.go('help', 'q=' + q.value.trim()); } };
    setTimeout(() => q.focus(), 30);
  }

  window.Support = { helpDD, allTickets, newRequest };
})();
