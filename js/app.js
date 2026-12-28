/* =========================================================================
   App shell: demo login, layout, top bar, global search, notifications,
   and shared data accessors used by every module.
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, avatar, toast } = UI;
  const S = () => State.get();

  const ROLE_INFO = {
    student: { name: 'Student', icon: 'graduation', tint: 'indigo', desc: 'Learn, practise and track progress' },
    teacher: { name: 'Teacher', icon: 'edit', tint: 'teal', desc: 'Manage classes, lessons and grades' },
    parent: { name: 'Parent', icon: 'heart', tint: 'pink', desc: 'Follow your child\'s learning journey' },
    admin: { name: 'Campus Admin', icon: 'school', tint: 'amber', desc: 'Run one campus, day to day' },
    principal: { name: 'Principal', icon: 'award', tint: 'violet', desc: 'Oversee and approve for a campus' },
    school: { name: 'School Admin', icon: 'layers', tint: 'blue', desc: 'Manage a school and its campuses' },
    group: { name: 'Group Admin', icon: 'landmark', tint: 'indigo', desc: 'Oversee every school and campus' },
    counsellor: { name: 'Counsellor', icon: 'shield', tint: 'teal', desc: 'Private student support records' },
    college: { name: 'School & College', icon: 'inbox', tint: 'blue', desc: 'Parents apply and change; admissions officers review' },
    ops: { name: 'Operations Staff', icon: 'briefcase', tint: 'teal', desc: 'Accounts, HR, admissions, front office, transport, hostel, library, stores' }
  };

  const App = {
    roleName: r => ROLE_INFO[r].name,
    // A parent can sign in through the School & College portal (session.door). The role, and so every rule, stays "parent".
    atCollegeDoor: () => App.role === 'parent' && S().session.door === 'college',
    portalName: () => ROLE_INFO[App.atCollegeDoor() ? 'college' : App.role].name,
    get role() { return S().session && S().session.role; },
    session: () => S().session,

    /* ---------- identity ---------- */
    me() {
      const s = S().session; if (!s) return null;
      if (s.role === 'student') { const st = App.student(); return { name: st.name, sub: DB.gradeById[st.grade].label + (st.section ? ' – ' + st.section : ''), rec: st }; }
      if (s.role === 'teacher') { const t = DB.teacherById[s.userId]; return { name: t.full, sub: DB.subjects[t.subject].name + ' Teacher', rec: t }; }
      if (s.role === 'parent') { const p = DB.parentById[s.userId]; return { name: (p.title ? p.title + ' ' : '') + p.name, sub: 'Parent', rec: p }; }
      if (s.role === 'college') { const c = SIS.hsMyCollege(); return { name: c.officer.name, sub: 'Admissions · ' + c.short, rec: { id: c.officer.id, role: 'Admissions officer, ' + c.name, email: c.officer.email, phone: c.officer.phone } }; }
      if (s.role === 'ops') return ERPConnect.opsMe(s.userId);
      const u = SIS.user(s.userId), a = SIS.assignments(s.userId)[0];
      return { name: u.name, sub: a ? SIS.get('roles', a.role).name + ' · ' + (a.scopeType === 'campus' ? SIS.campusLabel(a.scopeId) : SIS.scopeName(a.scopeType, a.scopeId)) : 'No current role', rec: Object.assign({}, u, { role: SIS.get('roles', u.role).name }) };
    },
    student() {
      const s = S().session; if (!s) return null;
      // A student of another campus has a master record and enrolment, but no sample coursework here
      const rec = id => { if (DB.studentById[id]) return DB.studentById[id]; const m = SIS.get('students', id), e = SIS.currentOf(id) || SIS.enrolments(id).slice(-1)[0]; return Object.assign({}, m, { grade: e.grade, section: '', classId: SIS.classOf(e), away: true }); };
      if (s.role === 'student') return rec(s.userId);
      // Original parent screens cover children at the original school only
      if (s.role === 'parent') { const k = DB.parentById[s.userId].children; return rec(k.includes(s.childId) ? s.childId : k[0] || s.childId || SIS.family()[0].student.id); }
      return DB.studentById[DB.demo.aarav];
    },
    children() { const s = S().session; return s && s.role === 'parent' ? DB.parentById[s.userId].children.map(id => DB.studentById[id]) : []; },
    teacher() { const s = S().session; return s && s.role === 'teacher' ? DB.teacherById[s.userId] : DB.teacherById[DB.demo.teacher]; },
    isKid() { const s = S().session; return s && s.role === 'student' && !App.student().away && DB.isKidGrade(App.student().grade); },
    firstName(n) { return n.replace(/^(Mr|Ms|Mrs|Dr)\.\s*/, '').split(' ')[0]; },

    /* ---------- merged demo records ---------- */
    assignments() { const e = S().asgEdits || {}; return DB.assignments.concat(S().newAssignments).map(a => e[a.id] ? Object.assign({}, a, e[a.id]) : a); },
    exams() { const e = S().examEdits || {}; return DB.exams.concat(S().newExams || []).map(x => e[x.id] ? Object.assign({}, x, e[x.id]) : x); },
    assignmentsFor(student) { return App.assignments().filter(a => a.classId === student.classId && (!a.students || a.students.includes(student.id))); },
    getSub(aid, sid) {
      const upd = (S().subUpdates[aid] || {})[sid];
      const base = (DB.submissions[aid] || []).find(x => x.studentId === sid) || { studentId: sid, status: 'Pending', score: null, submittedOn: null, feedback: '' };
      const sub = Object.assign({}, base, upd || {});
      if (sub.status === 'Pending' && ((S().asgEdits || {})[aid] || {}).status === 'Closed') sub.status = 'Missing'; // closed before it was handed in
      return sub;
    },
    setSub(aid, sid, o) { const u = (S().subUpdates[aid] = S().subUpdates[aid] || {}); u[sid] = Object.assign({}, u[sid] || {}, o); return State.save(); },
    subsFor(a) { return DB.students.filter(s => s.classId === a.classId && (!a.students || a.students.includes(s.id))).map(s => App.getSub(a.id, s.id)); },
    announcements() { return S().newAnnouncements.concat(DB.announcements); },
    notifs() {
      const role = App.role; const read = S().readNotifs[role] || {}, kids = role === 'parent' ? SIS.childrenOf().length : 0;
      return ((S().extraNotifs || {})[role] || []).filter(Flow.visible).map(n => {
        const child = Flow.childOf(n), name = child && SIS.get('students', child).name.split(' ')[0];
        return Object.assign({}, n, { child, title: name && kids > 1 && !n.title.includes(name) ? name + ': ' + n.title : n.title, read: n.read || !!read[Flow.readKey(n)] });
      }).concat((SIS.menuKey(role) === role && DB.notifications[role] || []).map(n => Object.assign({}, n, { read: n.read || !!read[n.id] })));
    },
    unreadCount() { return App.role ? App.notifs().filter(n => !n.read).length : 0; },
    markRead(id) { const r = (S().readNotifs[App.role] = S().readNotifs[App.role] || {}); App.notifs().forEach(n => { if (!id || n.id === id) r[Flow.readKey(n)] = true; }); State.save(); App.refreshChrome(); },
    // Opens what a notification is about. For a parent it first switches to that child.
    openNotif(id) {
      const n = App.notifs().find(x => x.id === id); App.markRead(id); if (!n) return false;
      const [page, param] = n.link.split(':'); if (!Nav.allowed(App.role).includes(page)) return false;
      if (n.child && S().session.childId !== n.child) { S().session.childId = n.child; State.save(); App.refreshChrome(); }
      Nav.go(page, param); return true;
    },
    pendingAssignments() { const st = App.student(); if (!st || App.role !== 'student') return 0; return App.assignmentsFor(st).filter(a => ['Pending'].includes(App.getSub(a.id, st.id).status) && a.status === 'Open').length; },
    marks(student, sub, aid) { const e = (S().gradeEdits[student.id] || {})[sub]; return e && e[aid] != null ? e[aid] : student.marks[sub][aid]; },
    pct(student, sub) {
      let got = 0, max = 0; DB.assessments.forEach(a => { got += +App.marks(student, sub, a.id); max += a.max; });
      return Math.round(got / max * 1000) / 10;
    },
    overall(student) { const subs = Object.keys(student.marks); return Math.round(subs.reduce((t, k) => t + App.pct(student, k), 0) / subs.length * 10) / 10; },
    classStudents(classId) { return DB.students.concat(S().newStudents).filter(s => s.classId === classId).sort((a, b) => a.roll - b.roll); },
    skillScore(skillId, student) {
      const v = S().skillScores[(student || App.student()).id + '|' + skillId];
      if (v != null) return v;
      // seeded baseline so the demo starts with realistic progress
      const st = student || App.student();
      const r = DB.seeded([...skillId].reduce((a, c) => a + c.charCodeAt(0), 0) + parseInt(st.id.replace(/\D/g, ''), 10))();
      if (r < 0.32) return 0;
      return Math.min(100, Math.round((st.ability * 0.7 + r * 0.45) * 100));
    },
    addPoints(n) {
      const st = App.student(); if (!st) return;
      S().points[st.id] = (S().points[st.id] || 0) + n;
      S().stars[st.id] = (S().stars[st.id] || 0) + Math.max(1, Math.round(n / 25));
      State.save(); App.refreshChrome();
    },
    earnBadge(id) {
      if (S().earnedBadges.includes(id) || DB.badges.find(b => b.id === id && b.earned)) return;
      S().earnedBadges.push(id); State.save();
      const b = DB.badges.find(x => x.id === id);
      setTimeout(() => { UI.confetti(); toast(`Badge unlocked: ${b.icon} ${b.name}!`); }, 400);
    },

    /* ---------- demo role switching (login, Google SSO simulation, demo directory) ---------- */
    classCode(classId) { const [g, sec] = classId.split('-'); const n = DB.gradeById[g].num; return 'DPC-' + (n <= 0 ? g : n) + sec + '-' + (((n + 3) * 389 + sec.charCodeAt(0) * 53) % 9000 + 1000); },
    switchTo(role, page, param, userId, door) {
      const ids = { student: DB.demo.aarav, teacher: DB.demo.teacher, parent: DB.demo.parent, admin: 'A01', group: 'U01', school: 'U02', principal: 'H01', counsellor: 'K01', college: 'CO1', ops: ERPDB.DESKS.accounts.staff };
      const was = S().session, who = userId || ids[role], same = was && was.role === role && was.userId === who; // the same parent keeps the chosen child
      S().session = { role, userId: who, childId: role === 'parent' ? (same && was.childId) || DB.demo.aarav : null };
      if (role === 'parent' && door) S().session.door = door;
      State.save();
      document.querySelectorAll('.modal-back, .drawer, .drawer-back, .tutor-panel').forEach(x => x.remove());
      history.replaceState(null, '', '#/' + (page || 'dashboard') + (param ? '/' + encodeURIComponent(param) : ''));
      startApp();
    },

    /* ---------- chrome ---------- */
    showLogin, startApp, refreshChrome() { renderTopbar(); renderSidebarFoot(); Nav.renderSidebar(App.role, Nav.parse().page); }
  };
  window.App = App;

  /* ------------------------------ Login ------------------------------ */
  function showLogin() {
    document.body.className = '';
    let role = 'student', who = DB.demo.aarav, staff = null, guardian = DB.demo.parent, officer = 'CO1', visitor = 'parent';
    const hs = SIS.HS.demo, saraParent = DB.studentById[hs.x].parentId, arnavParent = DB.studentById[hs.xii].parentId, loginStudents = [DB.demo.aarav, DB.demo.diya, hs.x, hs.xii];
    SIS.ready();
    const root = $('#root');
    root.innerHTML = `
    <div class="login">
      <section class="login-hero">
        <div class="brand"><span class="logo">${icon('graduation')}</span>DynPro Campus</div>
        <div style="position:relative;z-index:1">
          <h1>One platform for learning, teaching and running your school.</h1>
          <p class="lead">Skill-based practice, digital textbooks, 3D models, virtual labs, gradebooks, attendance, fees and analytics, connected across LKG to Class XII.</p>
          <div class="hero-chips"><span>📚 NCERT-aligned curriculum</span><span>🎯 Skill practice</span><span>🫀 Interactive 3D</span><span>⚡ Virtual labs</span><span>📊 Live analytics</span><span>👪 Parent connect</span></div>
          <div class="hero-stats"><div><b>${DB.students.length.toLocaleString('en-IN')}</b><span>Students</span></div><div><b>${DB.grades.length}</b><span>Grades · LKG–XII</span></div><div><b>${Object.keys(DB.subjects).length}</b><span>Subjects</span></div><div><b>94.2%</b><span>Attendance</span></div></div>
        </div>
        <div style="font-size:12.5px;opacity:.7;position:relative">DynPro Campus</div>
        <div class="hero-orbit"></div>
      </section>
      <section class="login-panel">
        <div class="login-card">
          <h2>Welcome back 👋</h2>
          <p class="muted">Choose a role to explore the demo portal.</p>
          <div class="role-grid">${Object.entries(ROLE_INFO).map(([k, r]) => `<button class="role-card ${k === role ? 'active' : ''}" data-role="${k}"><span class="ri tint-${r.tint}">${icon(r.icon)}</span><span><b>${r.name}</b><small>${r.desc}</small></span></button>`).join('')}</div>
          <div id="profile-pick"></div>
          <div id="lg-fields"></div>
          <div class="lg-err hidden" id="lg-err" role="alert"></div>
          <button class="btn primary lg block" id="lg-go">Sign in as <span id="lg-role">Student</span> ${icon('arrow-right')}</button>
          <div class="or-sep"><span>or</span></div>
          <button class="btn lg block sso-btn" id="lg-google"><span class="sso-g">G</span> Sign in with Google <span class="badge" style="margin-left:4px">Simulated</span></button>
          <div class="login-foot">${icon('lock', 'sm')} Demo mode: no real authentication. All data is sample data stored in your browser.</div>
          <button class="link block-link" id="lg-dir">${icon('map', 'sm')} Browse the demo directory: every screen, by role</button>
          <div class="login-legal"><button class="link" data-pol="privacy">Privacy Notice</button><span>·</span><button class="link" data-pol="terms">Terms of Use</button><span>·</span><button class="link" data-pol="child-protection">Child Protection</button><span>·</span><button class="link" id="lg-help">Help with signing in</button></div>
        </div>
      </section>
    </div>`;
    $$('[data-pol]').forEach(b => b.onclick = () => Compliance.policyModal(b.dataset.pol));
    $('#lg-help').onclick = () => UI.modal({ title: 'Help with signing in', icon: 'help', foot: '<button class="btn primary" data-close>Close</button>', body: `<div class="list">${DB.faqs.filter(f => f.topic === 'account').slice(0, 3).map(f => `<div class="li" style="align-items:flex-start"><span class="li-ic tint-indigo">${icon('help', 'sm')}</span><div class="grow"><div class="li-title">${esc(f.q)}</div><div class="li-sub" style="font-size:13px;margin-top:4px">${esc(f.a)}</div></div></div>`).join('')}</div><div class="callout info mt">${icon('phone')}<span>IT Helpdesk: ${esc(DB.supportContacts.find(c => c.id === 'it').phone)} · ${esc(DB.supportContacts.find(c => c.id === 'it').email)}</span></div>` });
    function sync() {
      $$('.role-card').forEach(b => b.classList.toggle('active', b.dataset.role === role));
      const asParent = role === 'parent' || (role === 'college' && visitor === 'parent');
      $('#lg-role').textContent = role !== 'college' ? ROLE_INFO[role].name : asParent ? 'Parent' : 'Admissions officer';
      const pp = $('#profile-pick');
      if (role === 'student') {
        const view = s => s.id === hs.x ? 'Tracks applications · Class X' : s.id === hs.xii ? 'Agrees to applications · 18' : DB.isKidGrade(s.grade) ? 'Primary view' : 'Middle school view';
        pp.innerHTML = `<div class="profile-pick wrap">${loginStudents.map(id => DB.studentById[id]).map(s => `<button data-who="${s.id}" class="${who === s.id ? 'active' : ''}">${avatar(s.name, 'sm')}<span><b style="font-size:13px">${esc(s.name)}</b><br><small class="subtle">${DB.gradeById[s.grade].label}-${s.section} · ${view(s)}</small></span></button>`).join('')}</div>`;
        $$('[data-who]', pp).forEach(b => b.onclick = () => { who = b.dataset.who; sync(); });
      } else if (role === 'parent' || role === 'college') {
        const kids = id => DB.parentById[id].children.map(c => App.firstName(DB.studentById[c].name) + ' (' + DB.studentById[c].classId + ')').join(' & ');
        const visitors = role === 'college' ? `<div class="field"><label>I am a</label><div class="profile-pick" role="group">${[['parent', 'Parent', 'Apply for or change a school or college'], ['officer', 'Admissions officer', 'Review applications']].map(v => `<button data-visitor="${v[0]}" aria-pressed="${visitor === v[0]}" class="${visitor === v[0] ? 'active' : ''}"><span><b style="font-size:13px">${v[1]}</b><br><small class="subtle">${v[2]}</small></span></button>`).join('')}</div></div>` : '';
        pp.innerHTML = visitors + (!asParent ? `<div class="field"><label for="lg-col">Sign in as</label><select class="select" id="lg-col">${UI.opts(SIS.hsColleges().filter(c => c.onPlatform !== false).map(c => [c.officer.id, c.officer.name + ' · ' + c.name]), officer)}</select></div>` : `<div class="profile-pick wrap">${[DB.demo.parent, saraParent, arnavParent].map(id => DB.parentById[id]).map(g => `<button data-gd="${g.id}" class="${guardian === g.id ? 'active' : ''}">${avatar(g.name, 'sm')}<span><b style="font-size:13px">${esc(g.name)}</b><br><small class="subtle">${esc(kids(g.id))}</small></span></button>`).join('')}</div>`);
        $$('[data-gd]', pp).forEach(b => b.onclick = () => { guardian = b.dataset.gd; sync(); });
        $$('[data-visitor]', pp).forEach(b => b.onclick = () => { visitor = b.dataset.visitor; sync(); });
        if (!asParent) $('#lg-col').onchange = e => { officer = e.target.value; sync(); };
      } else pp.innerHTML = '';
      const people = ['admin', 'principal', 'school', 'counsellor'].includes(role) ? SIS.personas(role) : [];
      if (people.length > 1) {
        if (!people.some(u => u.id === staff)) staff = people[0].id;
        const place = u => { const a = SIS.assignments(u.id)[0]; return SIS.scopeName(a.scopeType, a.scopeId); };
        pp.innerHTML = `<div class="field"><label for="lg-staff">Sign in as</label><select class="select" id="lg-staff">${UI.opts(people.map(u => [u.id, u.name + ' · ' + place(u)]), staff)}</select></div>`;
        $('#lg-staff').onchange = e => { staff = e.target.value; sync(); };
      }
      if (role === 'ops') {
        const desks = Object.values(ERPDB.DESKS);
        if (!desks.some(d => d.staff === staff)) staff = desks[0].staff;
        pp.innerHTML = `<div class="field"><label for="lg-staff">Sign in as</label><select class="select" id="lg-staff">${UI.opts(desks.map(d => [d.staff, ERPDB.staffById[d.staff].name + ' · ' + d.name]), staff)}</select></div>`;
        $('#lg-staff').onchange = e => { staff = e.target.value; sync(); };

      }
      const ids = { group: 'ananth.bhat@dynpro.example', teacher: 'priya.rao@dynpro.example', parent: 'rajesh.sharma@mail.example', admin: 'vikram.malhotra@dynpro.example', ops: role === 'ops' && ERPDB.staffById[staff] ? ERPDB.staffById[staff].email : '' };
      const st = DB.studentById[who];
      $('#lg-err').classList.add('hidden');
      $('#lg-fields').innerHTML = role === 'student'
        ? `<div class="form-grid" style="gap:0 12px"><div class="field"><label for="lg-code">Class code</label><input class="input" id="lg-code" value="${App.classCode(st.classId)}" autocomplete="off" spellcheck="false"></div><div class="field"><label for="lg-name">Student name</label><input class="input" id="lg-name" list="lg-names" value="${esc(st.name)}" autocomplete="off"><datalist id="lg-names"></datalist></div></div><div class="field"><label for="lg-pw">Password</label><input class="input" id="lg-pw" type="password" value="demo1234"></div>`
        : `<div class="field"><label>Email or user ID</label><input class="input" id="lg-user" value="${asParent ? DB.parentById[guardian].email : role === 'college' ? SIS.hsColleges().find(c => c.officer.id === officer).officer.email : people.length ? SIS.user(staff || people[0].id).email : ids[role]}" readonly></div><div class="field"><label>Password</label><input class="input" type="password" value="demo1234" readonly></div>`;
      if (role === 'student') {
        const fill = () => { const c = classFromCode($('#lg-code').value); $('#lg-names').innerHTML = c ? App.classStudents(c).map(x => `<option value="${esc(x.name)}">`).join('') : ''; };
        $('#lg-code').oninput = fill; fill();
      }
    }
    function classFromCode(code) { code = (code || '').trim().toUpperCase(); const sec = DB.sections.find(x => App.classCode(x.id) === code); return sec ? sec.id : null; }
    function loginErr(msg) { const e = $('#lg-err'); e.innerHTML = icon('alert', 'sm') + ' ' + msg; e.classList.remove('hidden'); }
    $$('.role-card').forEach(b => b.onclick = () => { role = b.dataset.role; sync(); });
    $('#lg-go').onclick = () => {
      if (role === 'student') {
        const cls = classFromCode($('#lg-code').value);
        if (!cls) { loginErr('That class code was not recognised. Ask your teacher for your class code (e.g. ' + App.classCode('VIII-A') + ').'); return; }
        const name = $('#lg-name').value.trim().toLowerCase();
        const st = App.classStudents(cls).find(x => x.name.toLowerCase() === name);
        if (!st) { loginErr('No student with that name in class ' + cls + '. Pick your name from the list.'); return; }
        if (!$('#lg-pw').value) { loginErr('Enter your password.'); return; }
        if (!loginStudents.includes(st.id)) { loginErr('Found ' + esc(st.name) + ' in ' + cls + '. This demo includes these student accounts: ' + loginStudents.map(id => esc(DB.studentById[id].name) + ' (' + DB.studentById[id].classId + ')').join(', ') + '.'); return; }
        App.switchTo('student', 'dashboard', null, st.id); return;
      }
      if (role === 'college' && visitor === 'parent') { App.switchTo('parent', 'dashboard', null, guardian, 'college'); return; }
      App.switchTo(role, 'dashboard', null, role === 'parent' ? guardian : role === 'college' ? officer : role === 'ops' ? staff : ['admin', 'principal', 'school', 'counsellor'].includes(role) && staff && SIS.personas(role).some(u => u.id === staff) ? staff : null);
    };
    $('#lg-google').onclick = () => UI.modal({ title: 'Choose an account', icon: 'user', body: `<p class="muted" style="margin-top:0">Simulated single sign-on for the demo. No connection to Google is made and no data leaves this browser.</p><div class="list">${[['student', DB.demo.aarav, 'Aarav Sharma', 'aarav.sharma@student.dynpro.example', 'Student · VIII-A'], ['student', DB.demo.diya, 'Diya Sharma', 'diya.sharma@student.dynpro.example', 'Student · IV-B'], ['teacher', 'T01', 'Ms. Priya Rao', 'priya.rao@dynpro.example', 'Teacher · Mathematics'], ['parent', 'P0001', 'Mr. Rajesh Sharma', 'rajesh.sharma@mail.example', 'Parent'], ['admin', 'A01', DB.admin.title + ' ' + DB.admin.name, DB.admin.email, 'Campus Admin']].map(a => `<button class="li clickable sso-acct" data-sso="${a[0]}|${a[1]}">${avatar(a[2], 'sm')}<span class="grow" style="text-align:left"><b style="font-size:13.5px">${esc(a[2])}</b><br><small class="subtle">${esc(a[3])}</small></span><span class="badge">${a[4]}</span></button>`).join('')}</div>`, foot: '<button class="btn" data-close>Cancel</button>',
      onOpen: (m, close) => $$('[data-sso]', m).forEach(b => b.onclick = () => { const [r, id] = b.dataset.sso.split('|'); b.innerHTML = '<span class="spinner"></span> Signing in…'; setTimeout(() => { close(); App.switchTo(r, 'dashboard', null, id); toast('Signed in with Google (simulated)', 'info'); }, 650); }) });
    $('#lg-dir').onclick = () => window.Directory && window.Directory.modal();
    sync();
  }

  /* ------------------------------ Shell ------------------------------ */
  // Learning-portal data (streak, points, weekly activity) exists only for the two original demo children.
  // Any other student who signs in (e.g. the Higher Studies demo students) gets the same deterministic
  // numbers the analytics pages already derive for them.
  function fillLearner(id) {
    const st = DB.studentById[id]; if (!st) return;
    const n = parseInt(id.replace(/\D/g, ''), 10) || 1, s = S();
    if (!DB.weeklyActivity[id]) { const r = DB.seeded(n * 13), base = (st.ability || 0.7) * 100; DB.weeklyActivity[id] = { minutes: DB.weeks.map(() => Math.round(90 + r() * 180)), skills: DB.weeks.map(() => Math.round(1 + r() * 6)), score: DB.weeks.map((w, i) => Math.round(Math.min(98, base - 6 + i * 0.6 + (r() - 0.5) * 8))) }; }
    if (!DB.monthlyAttendance[id]) { const r = DB.seeded(n * 17), att = st.attendance || 92; DB.monthlyAttendance[id] = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map(m => ({ m, v: Math.max(60, Math.min(100, Math.round(att + (r() - 0.5) * 8))) })); }
    const r = DB.seeded(n * 7);
    if (s.points[id] == null) s.points[id] = 600 + Math.round(r() * 1800);
    if (s.stars[id] == null) s.stars[id] = 10 + Math.round(r() * 40);
    if (s.streak[id] == null) s.streak[id] = 2 + Math.round(r() * 10);
  }
  function startApp() {
    const role = App.role;
    SIS.ready();
    const sess = S().session;
    if (role === 'student') fillLearner(sess.userId);
    if (role === 'parent' && DB.parentById[sess.userId]) DB.parentById[sess.userId].children.forEach(fillLearner);
    document.body.className = 'theme-' + (role === 'student' ? (App.isKid() ? 'kid' : 'student') : role === 'parent' ? 'parent' : 'admin');
    if (S().prefs.reduceMotion) document.body.classList.add('reduce-motion');
    $('#root').innerHTML = `
    <div class="app ${S().collapsed ? 'collapsed' : ''}">
      <aside class="sidebar">
        <div class="sb-head"><span class="logo">${icon('graduation')}</span><div class="sb-brand"><b>DynPro Campus</b><span>${esc(App.portalName())} Portal</span></div></div>
        <nav class="sb-nav" id="sb-nav"></nav>
        <div class="sb-foot" id="sb-foot"></div>
      </aside>
      <div class="sb-overlay"></div>
      <main class="main"><header class="topbar" id="topbar"></header><div id="page"></div></main>
    </div>`;
    UI.chartDefaults();
    renderTopbar();
    renderSidebarFoot();
    $('.sb-overlay').onclick = () => $('.app').classList.remove('sb-open');
    Nav.route();
    ERP.syncTeachers(); known = { user: S().session.userId, ids: new Set(App.notifs().map(n => n.id)) };
    if (window.Compliance) Compliance.onStart(role);
  }

  function renderSidebarFoot() {
    const f = $('#sb-foot'); if (!f) return;
    const role = App.role, k = SIS.selectedChild();
    if (role === 'ops') {
      const d = ERPDB.DESKS[ERPConnect.deskOf(S().session.userId)];
      f.innerHTML = `<div class="sb-card"><b>${esc(d.name)} desk</b>${esc(DB.school.short)} · ${DB.school.currentYear}<br><button class="link" data-go="directory" style="margin-top:6px">Switch desk →</button></div>`;
    } else if (App.atCollegeDoor()) {
      f.innerHTML = '<div class="sb-card"><b>Looking for marks, attendance or fees?</b><button class="link" id="sb-parent" style="margin-top:6px">Open the Parent Portal →</button></div>';
      $('#sb-parent').onclick = () => App.switchTo('parent', 'dashboard', null, S().session.userId);
    } else if (['studentAway', 'family'].includes(SIS.menuKey(role))) {
      const e = role === 'parent' ? k && k.enrol : SIS.currentOf(S().session.userId);
      f.innerHTML = e ? `<div class="sb-card"><b>${esc(SIS.school(e.school).name)}</b>${esc(SIS.campusLabel(e.campus))} · ${esc(SIS.classOf(e))} · ${SIS.YEAR}</div>` : '';
    } else if (role === 'student') {
      const st = App.student();
      f.innerHTML = `<div class="sb-card"><b>🔥 ${S().streak[st.id] || 0}-day streak</b>${(S().points[st.id] || 0).toLocaleString('en-IN')} points · ⭐ ${S().stars[st.id] || 0} stars<div style="margin-top:8px">${UI.bar(72, null, 'thin')}</div><div class="subtle" style="margin-top:4px">Level 7 · 280 pts to Level 8</div></div>`;
    } else if (role === 'teacher') {
      const n = ERPHR.nextClass(App.teacher().id);
      f.innerHTML = `<div class="sb-card">${n ? `<b>${n.on ? 'Now' : 'Next class'} · ${n.from}</b>${UI.esc(n.name)} · ${n.sec}${n.cover ? ' (cover)' : ''} · Room ${n.room}` : '<b>No more classes today</b>'}<br><button class="link" data-go="timetable" style="margin-top:6px">View timetable →</button></div>`;
    } else if (role === 'parent') {
      f.innerHTML = `<div class="sb-card"><b>Need help?</b>Message your child's teachers, or raise a request with the school.<br><button class="link" data-go="messages" style="margin-top:6px">Messages →</button> &nbsp;<button class="link" data-go="help" style="margin-top:6px">Help Centre →</button></div>`;
    } else if (role === 'college') {
      const c = SIS.hsMyCollege();
      f.innerHTML = `<div class="sb-card"><b>${esc(c.name)}</b>${esc(c.city)} · ${c.deadline < SIS.TODAY ? 'Applications closed' : 'Applications close ' + UI.fmtDate(c.deadline)}</div>`;
    } else if (SIS.menuKey(role) !== 'admin') {
      f.innerHTML = `<div class="sb-card"><b>${esc(SIS.get('org', 'ORG').name)}</b>${SIS.scopeCampuses().length} ${SIS.scopeCampuses().length === 1 ? 'campus' : 'campuses'} in your scope · ${SIS.YEAR}</div>`;
    } else {
      f.innerHTML = `<div class="sb-card"><b>${esc(DB.school.short)} · ${DB.school.board}</b>${DB.school.currentYear} · ${DB.school.currentTerm}<br><button class="link" data-go="academic-years" style="margin-top:6px">Academic calendar →</button></div>`;
    }
  }

  function renderTopbar() {
    const tb = $('#topbar'); if (!tb) return;
    const me = App.me(); const role = App.role;
    const unread = App.unreadCount();
    const kid = role === 'parent' && !App.atCollegeDoor() && SIS.selectedChild(); // that portal has its own child buttons
    const childSel = kid ? `<div class="dd-wrap"><button class="year-pill" id="child-btn" style="display:flex">${avatar(kid.student.name, 'sm')} ${esc(App.firstName(kid.student.name))} · ${DB.gradeById[kid.enrol.grade].label}${icon('chevron-down', 'sm')}</button></div>` : '';
    // Narrows the whole portal to one school or campus without signing in again
    const v = SIS.view(), mine = ['group', 'school'].includes(role) ? SIS.scopeCampuses() : [];
    const scopeSel = mine.length > 1 ? `<select class="select sm scope-sel" id="scope-sel" aria-label="School or campus"><option value="">All ${role === 'group' ? 'schools' : 'campuses'}</option>${[...new Set(mine.map(c => c.school))].map(id => `<optgroup label="${esc(SIS.school(id).name)}">${role === 'group' ? `<option value="${id}|" ${v.school === id && !v.campus ? 'selected' : ''}>All of ${esc(SIS.school(id).code)}</option>` : ''}${mine.filter(c => c.school === id).map(c => `<option value="${id}|${c.id}" ${v.campus === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</optgroup>`).join('')}</select>` : '';
    const original = SIS.menuKey(role) === role && ['student', 'teacher', 'parent', 'admin'].includes(role);
    tb.innerHTML = `
      <button class="icon-btn" id="sb-toggle" aria-label="Toggle sidebar">${icon('sidebar')}</button>
      <div class="search">${icon('search')}<input id="g-search" placeholder="${role === 'student' ? 'Search skills, books, topics…' : 'Search students, classes, pages…'}" autocomplete="off"><kbd>/</kbd><div class="search-results" id="g-results"></div></div>
      <div class="tb-right">
        ${scopeSel}${childSel}
        <div class="dd-wrap ${original ? '' : 'hidden'}"><button class="year-pill" id="year-btn">${icon('calendar', 'sm')} AY ${DB.school.currentYear}</button></div>
        <div class="dd-wrap ${original ? '' : 'hidden'}"><button class="icon-btn" id="help-btn" aria-label="Help" title="Help">${icon('help')}</button></div>
        <div class="dd-wrap ${original ? '' : 'hidden'}"><button class="icon-btn" id="notif-btn" aria-label="Notifications">${icon('bell')}${unread ? `<span class="dot">${unread}</span>` : ''}</button></div>
        <div class="dd-wrap"><button class="user-btn" id="user-btn">${avatar(me.name)}<span class="ut"><b>${esc(me.name)}</b><span>${esc(me.sub)}</span></span>${icon('chevron-down', 'sm')}</button></div>
      </div>`;
    $('#sb-toggle').onclick = () => {
      const app = $('.app');
      if (window.innerWidth <= 900) app.classList.toggle('sb-open');
      else { app.classList.toggle('collapsed'); S().collapsed = app.classList.contains('collapsed'); State.save(); }
    };
    $('#notif-btn').onclick = e => toggleDD(e.currentTarget, notifDD);
    $('#help-btn').onclick = e => toggleDD(e.currentTarget, d => Support.helpDD(d, closeDD));
    $('#user-btn').onclick = e => toggleDD(e.currentTarget, userDD);
    $('#year-btn').onclick = e => toggleDD(e.currentTarget, yearDD);
    if (scopeSel) $('#scope-sel').onchange = e => { const [school, campus] = e.target.value.split('|'); SIS.setView(school ? { school, campus: campus || undefined } : {}); if (Nav.parse().param) Nav.go(Nav.parse().page === 'student' ? 'students' : Nav.parse().page); else Nav.route(); };
    if (childSel) $('#child-btn').onclick = e => toggleDD(e.currentTarget, childDD);
    setupSearch();
  }

  let openDD = null;
  function closeDD() { if (openDD) { openDD.remove(); openDD = null; } }
  function toggleDD(btn, builder) {
    const wrap = btn.parentElement;
    if (openDD && openDD.parentElement === wrap) { closeDD(); return; }
    closeDD();
    const d = document.createElement('div');
    d.className = 'dropdown';
    builder(d);
    wrap.appendChild(d);
    openDD = d;
  }
  document.addEventListener('mousedown', e => { if (openDD && !e.target.closest('.dd-wrap')) closeDD(); });

  function notifDD(d) {
    d.classList.add('notif-dd');
    const list = App.notifs();
    d.innerHTML = `<div class="nd-head"><h3>Notifications</h3><button class="link" id="nd-all">Mark all as read</button></div><div class="notif-list">${list.map(n => `<div class="notif ${n.read ? '' : 'unread'}" data-n="${n.id}" data-link="${n.link}"><div class="n-ic">${icon(n.icon, 'sm')}</div><div><div class="n-title">${esc(n.title)}</div><div class="n-time">${n.type} · ${UI.relTime(n.time)}</div></div></div>`).join('')}</div><div style="padding:10px 16px;border-top:1px solid var(--border)"><button class="btn sm block" id="nd-view">View all notifications</button></div>`;
    $('#nd-all', d).onclick = () => { App.markRead(); toast('All notifications marked as read'); };
    $('#nd-view', d).onclick = () => { closeDD(); Nav.go('notifications'); };
    $$('.notif', d).forEach(n => n.onclick = () => {
      closeDD(); if (!App.openNotif(n.dataset.n)) Nav.go('notifications');
    });
  }
  function userDD(d) {
    const me = App.me();
    d.innerHTML = `<div class="dd-head row">${avatar(me.name)}<div><b>${esc(me.name)}</b><div class="subtle">${esc(me.sub)}</div></div></div><div class="dd-sep"></div>
      <button class="dd-item" data-dd="profile">${icon('user', 'sm')} My profile</button>
      <button class="dd-item" data-dd="settings">${icon('settings', 'sm')} Settings & preferences</button>
      ${App.role === 'student' ? `<button class="dd-item" data-dd="gamification">${icon('trophy', 'sm')} My achievements</button>` : ''}
      <button class="dd-item" data-dd="privacy">${icon('shield', 'sm')} Privacy & data</button>
      <button class="dd-item ${Nav.allowed(App.role).includes('help') ? '' : 'hidden'}" data-dd="help">${icon('lifebuoy', 'sm')} Help & support</button>
      <div class="dd-sep"></div>
      <button class="dd-item" data-dd="switch">${icon('swap', 'sm')} Switch role</button>
      <button class="dd-item" data-dd="logout" style="color:var(--bad)">${icon('logout', 'sm')} Sign out</button>`;
    $$('[data-dd]', d).forEach(b => b.onclick = () => {
      closeDD();
      const a = b.dataset.dd;
      if (a === 'profile') Nav.go('profile');
      else if (a === 'settings') Nav.go('profile', 'settings');
      else if (a === 'gamification') Nav.go('gamification');
      else if (a === 'privacy') Nav.go('profile', 'privacy');
      else if (a === 'help') Nav.go('help');
      else { S().session = null; State.save(); location.hash = ''; showLogin(); if (a === 'logout') toast('You have been signed out', 'info'); }
    });
  }
  function yearDD(d) {
    d.innerHTML = `<div class="dd-head"><b>Academic year</b><div class="subtle">Switch the year you are viewing</div></div>` + DB.academicYears.map(y => `<button class="dd-item" data-y="${y.id}">${icon(y.id === DB.school.currentYear ? 'check-circle' : 'calendar', 'sm')} ${y.id} <span style="margin-left:auto">${UI.status(y.status)}</span></button>`).join('');
    $$('[data-y]', d).forEach(b => b.onclick = () => {
      closeDD();
      if (b.dataset.y === DB.school.currentYear) toast('You are viewing the current academic year', 'info');
      else toast(`${b.dataset.y} is ${DB.academicYears.find(y => y.id === b.dataset.y).status.toLowerCase()}. Its records are read-only in this demo.`, 'info');
    });
  }
  function childDD(d) {
    d.innerHTML = `<div class="dd-head"><b>Switch child</b></div>` + SIS.family().map(k => `<button class="dd-item" data-c="${k.student.id}">${avatar(k.student.name, 'sm')} <span><b>${esc(k.student.name)}</b><br><small class="subtle">${esc(SIS.classOf(k.enrol))} · ${esc(SIS.school(k.enrol.school).name)}, ${esc(SIS.campusLabel(k.enrol.campus))}</small></span>${k.student.id === SIS.selectedChild().student.id ? icon('check', 'sm') : ''}</button>`).join('');
    $$('[data-c]', d).forEach(b => b.onclick = () => { closeDD(); S().session.childId = b.dataset.c; State.save(); renderTopbar(); if (Nav.allowed('parent').includes(Nav.parse().page)) Nav.route(); else Nav.go('dashboard'); toast('Now viewing ' + SIS.get('students', b.dataset.c).name, 'info'); });
  }

  /* ------------------------------ Global search ------------------------------ */
  function searchIndex() {
    const role = App.role; const items = [];
    Nav.allowed(role).forEach(id => items.push({ type: 'Pages', label: Nav.labelFor(role, id), sub: Nav.groupFor(role, id) || '', go: [id], ic: 'arrow-right' }));
    if (!['student', 'parent', 'teacher', 'ops'].includes(role)) SIS.directory().forEach(e => { const s = SIS.get('students', e.student); items.push({ type: 'Students', label: s.name, sub: SIS.classOf(e) + ' · ' + s.no, go: ['student', s.id], ic: 'user' }); });
    if (role === 'teacher') {
      DB.students.filter(s => App.teacher().classes.includes(s.classId)).forEach(s => items.push({ type: 'Students', label: s.name, sub: s.classId + ' · ' + s.id, go: ['students', s.id], ic: 'user' }));
    }
    if (role === 'admin' || role === 'group') DB.teachers.forEach(t => items.push({ type: 'Teachers', label: t.full, sub: DB.subjects[t.subject].name, go: ['teachers', t.id], ic: 'user' }));
    if (role === 'student' || role === 'teacher') {
      const g = role === 'student' ? App.student().grade : 'VIII';
      DB.gradeSubjects(g).forEach(sub => DB.allSkills(g, sub).forEach(k => items.push({ type: 'Skills', label: k.name, sub: k.code + ' · ' + k.chapter, go: ['practice', k.id], ic: 'target' })));
    }
    if (role !== 'parent') DB.textbooks.forEach(b => items.push({ type: 'Books', label: b.title + ' – Class ' + b.grade, sub: b.series, go: ['library', b.id], ic: 'book' }));
    if (role === 'group') GroupModules.classes().forEach(c => items.push({ type: 'Classes', label: 'Class ' + c.cls, sub: SIS.campusLabel(c.campus) + ' · ' + c.students + ' students', go: ['grades', c.id], ic: 'users' }));
    else if (role !== 'student') DB.sections.forEach(s => items.push({ type: 'Classes', label: 'Class ' + s.id, sub: s.strength + ' students', go: ['grades', s.id], ic: 'users' }));
    if (['admin', 'ops', 'group'].includes(role) && window.ERPConnect) ERPConnect.searchItems(role).forEach(i => items.push(i));
    (DB.faqs || []).filter(f => f.roles.includes(role)).forEach(f => items.push({ type: 'Help', label: f.q, sub: 'Help Centre', go: ['help', f.id], ic: 'help' }));
    (DB.policies || []).filter(p => p.roles.includes(role)).forEach(p => items.push({ type: 'Policies', label: p.title, sub: 'v' + p.version, go: ['policies', p.id], ic: 'shield' }));
    return items.filter(i => Nav.allowed(role).includes(i.go[0]));
  }
  function setupSearch() {
    const inp = $('#g-search'), res = $('#g-results');
    let idx = null, hl = 0, found = [];
    function draw() {
      const q = inp.value.trim().toLowerCase();
      if (!q) { res.classList.remove('show'); return; }
      idx = idx || searchIndex();
      found = idx.filter(i => (i.label + ' ' + i.sub).toLowerCase().includes(q)).slice(0, 14);
      if (!found.length) { res.innerHTML = `<div class="sr-item">${icon('search', 'sm')} No results for “${esc(q)}”</div>`; res.classList.add('show'); return; }
      let lastType = '';
      res.innerHTML = found.map((f, i) => { const head = f.type !== lastType ? `<div class="sr-head">${f.type}</div>` : ''; lastType = f.type; return head + `<div class="sr-item ${i === hl ? 'hl' : ''}" data-i="${i}">${icon(f.ic, 'sm')}<span>${esc(f.label)}</span><small>${esc(f.sub)}</small></div>`; }).join('');
      res.classList.add('show');
    }
    function pick(i) { const f = found[i]; if (!f) return; inp.value = ''; res.classList.remove('show'); inp.blur(); Nav.go(f.go[0], f.go[1]); }
    inp.addEventListener('input', () => { hl = 0; draw(); });
    inp.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { hl = Math.min(found.length - 1, hl + 1); draw(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { hl = Math.max(0, hl - 1); draw(); e.preventDefault(); }
      else if (e.key === 'Enter') pick(hl);
      else if (e.key === 'Escape') { res.classList.remove('show'); inp.blur(); }
    });
    inp.addEventListener('blur', () => setTimeout(() => res.classList.remove('show'), 150));
    inp.addEventListener('focus', draw);
    res.addEventListener('mousedown', e => { const it = e.target.closest('[data-i]'); if (it) pick(+it.dataset.i); });
  }
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { const s = $('#g-search'); if (s) { e.preventDefault(); s.focus(); } }
  });

  /* ------------------------------ Global delegation ------------------------------ */
  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]');
    if (g && !g.disabled) {
      e.preventDefault();
      const [page, param] = g.dataset.go.split(':');
      Nav.go(page, param);
    }
  });
  /* ------------------------------ Live updates from other windows ------------------------------ */
  const LIVE = ['dashboard', 'schools', 'campuses', 'years', 'sections', 'students', 'parents', 'admissions', 'transfers', 'promotion', 'leave', 'early-warning', 'remedial', 'consent-requests', 'sis-users', 'sis-roles', 'sis-settings', 'sis-audit', 'sis-reports', 'group-erp', 'approvals', 'pr-attendance', 'pr-timetable', 'pr-exams', 'pr-staff', 'pr-finance', 'pr-requests', 'my-hr', 'staff', 'substitutions', 'inventory',
    'assignments', 'assessments', 'gradebook', 'attendance', 'timetable', 'announcements', 'notifications', 'messages', 'feedback', 'child-overview', 'child-report', 'child-record', 'my-record', 'family', 'weekly-report', 'bus-tracking', 'class-reports', 'exams', 'teachers', 'fees', 'fee-bill', 'support', 'support-desk', 'operations', 'transport', 'hostel', 'front-office', 'events', 'my-library', 'data-requests', 'hs-apply', 'library-desk'];
  let liveTimer, known = null;
  // A page sets el.live to redraw itself. With App.whenIdle it also waits until the person has finished typing.
  App.whenIdle = fn => { const f = () => fn(); f.wait = true; return f; };
  // Shows what has just arrived for this user from another window
  function announceNew() {
    const l = App.notifs().filter(n => !n.read), fresh = known && known.user === S().session.userId ? l.filter(n => !known.ids.has(n.id)) : [];
    known = { user: S().session.userId, ids: new Set(l.map(n => n.id)) };
    if (fresh.length) toast(fresh[0].title + (fresh.length > 1 ? ` (+${fresh.length - 1} more)` : ''), 'info');
  }
  function live() {
    clearTimeout(liveTimer); const el = $('#page > .page'); if (!S().session || !el || !LIVE.includes(Nav.parse().page)) return;
    SIS.ready(); const a = document.activeElement, typing = el.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName), y = window.scrollY;
    if ((typing || $('.modal-back, .drawer')) && (!el.live || el.live.wait)) { liveTimer = setTimeout(live, 800); return; } // wait until the person has finished
    if (el.live) { const id = typing && a.id, pos = id && a.selectionStart; el.live(); const n = id && document.getElementById(id); if (n) { n.focus(); if (pos != null && n.setSelectionRange) n.setSelectionRange(pos, pos); } }
    else { const tab = $('.tab.active[data-t]', el), chip = $('.chip.active[data-s]', el); Nav.route(); [tab && `.tab[data-t="${tab.dataset.t}"]`, chip && `.chip[data-s="${chip.dataset.s}"]`].forEach(q => { const b = q && $(q, $('#page')); if (b && !b.classList.contains('active')) b.click(); }); }
    window.scrollTo(0, y);
  }
  window.addEventListener('campus:changed', () => { if (S().session && $('#page')) { SIS.ready(); ERP.syncTeachers(); announceNew(); if (!/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) App.refreshChrome(); } live(); });
  // The teacher's "Now / Next class" card follows the clock
  setInterval(() => { if (S().session && App.role === 'teacher' && $('.sb-card')) renderSidebarFoot(); }, 10000);
  window.addEventListener('hashchange', () => { if (S().session || /^#\/(verify|records|application)\//.test(location.hash)) Nav.route(); });

  document.addEventListener('DOMContentLoaded', () => {
    if (/^#\/(verify|records|application)\//.test(location.hash)) Nav.route(); else if (S().session) startApp(); else showLogin();
  });
})();
