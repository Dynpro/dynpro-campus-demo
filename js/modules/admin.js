/* =========================================================================
   Administration: Students, Teachers, Parents, Attendance, Examinations, Fees
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, avatar, fmtDate, inr, bar, ring, stat, subIcon, subjectChip, status, chart, scalesY, PALETTE, modal, toast, opts, formData, pageHead, confirmBox, drawer, empty } = UI;
  const S = () => State.get();
  const allStudents = () => DB.students.concat(S().newStudents);
  const feeOf = id => { const f = DB.fees.find(x => x.studentId === id); if (!f) return { status: 'Paid', due: 0, paid: 0, annual: 0, installments: [] }; const extra = S().feePayments[id] || 0; return extra ? Object.assign({}, f, { status: 'Paid', due: 0, paid: f.paid + extra, installments: f.installments.map(i => i.status === 'Upcoming' ? i : Object.assign({}, i, { status: 'Paid' })) }) : f; };

  /* ============================ Students ============================ */
  Nav.register('students', {
    title: 'Students',
    render(el, param, role) {
      const t = role === 'teacher' ? App.teacher() : null;
      const rows = () => allStudents().filter(s => !t || t.classes.includes(s.classId));
      el.innerHTML = pageHead(t ? 'My Students' : 'Student Management', t ? `${rows().length} students across ${t.classes.join(', ')}` : `${rows().length.toLocaleString('en-IN')} students enrolled · LKG – XII · ${DB.school.currentYear}`, `<button class="btn" id="st-x">${icon('download', 'sm')} Export</button>${t ? Plus.teacherStudentButtons() : `<button class="btn primary" id="st-add">${icon('plus', 'sm')} New admission</button>`}`) + '<div id="st-t"></div>';
      const tbl = UI.dataTable($('#st-t', el), {
        rows, pageSize: 12, placeholder: 'Search by name, ID or class…', text: s => s.name + ' ' + s.id + ' ' + s.classId,
        filters: [
          { label: 'All grades', options: (t ? [...new Set(t.classes.map(c => c.split('-')[0]))] : DB.grades.map(g => g.id)).map(g => [g, DB.gradeById[g].label]), fn: (s, v) => s.grade === v },
          { label: 'All sections', options: ['A', 'B'], fn: (s, v) => s.section === v },
          { label: 'Fee status', options: ['Paid', 'Due', 'Overdue'], fn: (s, v) => feeOf(s.id).status === v }
        ],
        cols: [
          { label: 'Student', key: 'name', render: s => `<div class="person">${avatar(s.name, 'sm')}<div><b>${esc(s.name)}</b><small>${s.id}${s.isNew ? ' · <span class="up">New admission</span>' : ''}</small></div></div>` },
          { label: 'Class', key: 'classId', sort: s => DB.gradeById[s.grade].order * 10 + (s.section === 'B' ? 1 : 0) },
          { label: 'Roll', key: 'roll', cls: 'num' },
          { label: 'Gender', key: 'gender' },
          { label: 'Overall', sort: s => App.overall(s), render: s => `<div class="row" style="min-width:110px"><div class="grow">${bar(App.overall(s), UI.pctColor(App.overall(s)), 'thin')}</div><b style="font-size:12.5px">${App.overall(s)}%</b></div>` },
          { label: 'Attendance', key: 'attendance', render: s => `<span class="${s.attendance < 85 ? 'down' : ''}">${s.attendance}%</span>` },
          { label: 'Fees', sort: s => feeOf(s.id).status, render: s => status(feeOf(s.id).status) }
        ],
        onRow: s => profile(s)
      });
      $('#st-x', el).onclick = () => { const r = $('#st-t', el)._rows; UI.download('students.csv', 'ID,Name,Class,Roll,Gender,Overall %,Attendance %,Fee status\n' + r.map(s => [s.id, s.name, s.classId, s.roll, s.gender, App.overall(s), s.attendance, feeOf(s.id).status].join(',')).join('\n')); toast(`Exported ${r.length} students`); };
      const add = $('#st-add', el);
      const admit = () => modal({ title: 'New admission', icon: 'user', size: 'wide', okText: 'Admit student', body: `
        <div class="form-grid"><div class="field"><label>First name</label><input class="input" name="first"></div><div class="field"><label>Last name</label><input class="input" name="last"></div>
        <div class="field"><label>Date of birth</label><input class="input" type="date" name="dob" value="2013-05-10"></div><div class="field"><label>Gender</label><select class="select" name="gender">${opts([['F', 'Female'], ['M', 'Male']])}</select></div>
        <div class="field"><label>Admit to grade</label><select class="select" name="grade">${opts(DB.grades.map(g => [g.id, g.label]), 'VIII')}</select></div><div class="field"><label>Section</label><select class="select" name="section">${opts(['A', 'B'])}</select></div>
        <div class="field"><label>House</label><select class="select" name="house">${opts(['Ganga', 'Yamuna', 'Kaveri', 'Narmada'])}</select></div><div class="field"><label>Previous school</label><input class="input" name="prev" placeholder="Optional"></div>
        <div class="field full"><div class="divider" style="margin:4px 0 8px"></div><b>Parent / guardian</b></div>
        <div class="field"><label>Name</label><input class="input" name="pname"></div><div class="field"><label>Phone</label><input class="input" name="phone" placeholder="+91"></div><div class="field full"><label>Email</label><input class="input" type="email" name="email"></div></div>`,
        onOk: m => {
          const d = formData(m);
          if (!d.first || !d.last || !d.pname) { toast('Fill in student and parent names', 'bad'); return false; }
          const id = 'STU' + (9000 + S().newStudents.length);
          const roster = App.classStudents(d.grade + '-' + d.section);
          const marks = {}; DB.gradeSubjects(d.grade).forEach(s => { marks[s] = {}; DB.assessments.forEach(a => { marks[s][a.id] = 0; }); });
          S().newStudents.push({ id, name: d.first + ' ' + d.last, gender: d.gender, grade: d.grade, section: d.section, classId: d.grade + '-' + d.section, roll: roster.length + 1, ability: 0.7, attendance: 100, dob: d.dob, parentId: 'P0001', feeStatus: 'Due', house: d.house, marks, isNew: true });
          State.save(); toast(`${d.first} ${d.last} admitted to ${d.grade}-${d.section} (ID ${id})`); tbl.redraw();
        } });
      if (add) add.onclick = admit;
      if (t) Plus.wireTeacherStudents(el, t, () => tbl.redraw(), param);
      if (param === 'new' && !t) admit();
      else if (param && allStudents().find(s => s.id === param)) profile(allStudents().find(s => s.id === param));

      function profile(s) {
        const p = DB.parentById[s.parentId]; const f = feeOf(s.id); const ct = DB.teacherById[(DB.sections.find(x => x.id === s.classId) || {}).classTeacher];
        drawer({ title: 'Student profile', body: `
          <div class="row mb">${avatar(s.name, 'xl')}<div><h2>${esc(s.name)}</h2><div class="subtle">${s.id} · ${DB.gradeById[s.grade].label} – ${s.section} · Roll ${s.roll}</div><div class="row" style="margin-top:6px">${status('Active')}<span class="badge">${s.house} House</span></div></div></div>
          <div class="grid g3 mb" style="gap:10px">${[['Overall', App.overall(s) + '%'], ['Attendance', s.attendance + '%'], ['Grade', DB.letter(App.overall(s))]].map(x => `<div class="card" style="padding:10px 12px"><div class="subtle">${x[0]}</div><b style="font-size:18px">${x[1]}</b></div>`).join('')}</div>
          <h3 class="mb" style="margin-bottom:8px">Subjects</h3><div class="list mb">${Object.keys(s.marks).map(k => `<div class="li" style="padding:6px 0">${subIcon(k, 28)}<div class="grow" style="font-size:13px">${DB.subjects[k].name}</div><div style="width:110px">${bar(App.pct(s, k), DB.subjects[k].color, 'thin')}</div><b style="width:46px;text-align:right;font-size:13px">${App.pct(s, k)}%</b></div>`).join('')}</div>
          <h3 style="margin-bottom:8px">Details</h3><dl class="kv mb"><dt>Date of birth</dt><dd>${fmtDate(s.dob)}</dd><dt>Class teacher</dt><dd>${ct ? esc(ct.full) : '—'}</dd><dt>Parent</dt><dd>${esc(p.name)} (${p.relation})</dd><dt>Phone</dt><dd>${esc(p.phone)}</dd><dt>Email</dt><dd>${esc(p.email)}</dd><dt>Fees</dt><dd>${status(f.status)} ${f.due ? inr(f.due) + ' due' : ''}</dd></dl>`,
          foot: `<button class="btn" data-go="${role === 'teacher' ? 'messages' : 'fees'}" data-close>${icon(role === 'teacher' ? 'message' : 'wallet', 'sm')} ${role === 'teacher' ? 'Message parent' : 'Fee record'}</button><button class="btn primary" data-go="${role === 'teacher' ? 'progress:' + s.id : 'class-reports:' + s.classId}" data-close>${icon('chart', 'sm')} ${role === 'teacher' ? 'View progress' : 'Class report'}</button>`,
          onOpen: (d, close) => $$('[data-go]', d).forEach(b => b.addEventListener('click', close)) });
      }
    }
  });

  /* ============================ Teachers ============================ */
  Nav.register('teachers', {
    title: 'Teachers',
    render(el, param) {
      const list = () => DB.teachers;
      el.innerHTML = pageHead('Teacher Management', `${DB.teachers.length} teaching staff · ${DB.teachers.filter(t => t.status === 'Active').length} active today`, `<button class="btn primary" id="tc-add">${icon('plus', 'sm')} Add teacher</button>`) + `
        <div class="kpi-row mb">${stat({ icon: 'users', tint: 'indigo', label: 'Teaching staff', value: DB.teachers.length })}${stat({ icon: 'award', tint: 'teal', label: 'Avg. experience', value: Math.round(DB.teachers.reduce((a, t) => a + t.exp, 0) / DB.teachers.length) + ' yrs' })}${stat({ icon: 'calendar', tint: 'amber', label: 'On leave today', value: DB.teachers.filter(t => t.status === 'On Leave').length })}${stat({ icon: 'trending', tint: 'pink', label: 'Student : teacher', value: Math.round(DB.students.length / DB.teachers.length) + ' : 1' })}</div><div id="tc-t"></div>`;
      const tbl = UI.dataTable($('#tc-t', el), { rows: list, placeholder: 'Search teachers…', text: t => t.name + ' ' + t.subject + ' ' + t.classes.join(' '),
        filters: [{ label: 'All subjects', options: [...new Set(DB.teachers.map(t => t.subject))].map(s => [s, DB.subjects[s].name]), fn: (t, v) => t.subjects.includes(v) }, { label: 'All statuses', options: ['Active', 'On Leave'], fn: (t, v) => t.status === v }],
        cols: [
          { label: 'Teacher', key: 'name', render: t => `<div class="person">${avatar(t.name, 'sm')}<div><b>${esc(t.full)}</b><small>${t.id} · ${esc(t.email)}</small></div></div>` },
          { label: 'Subject', key: 'subject', render: t => subjectChip(t.subject) },
          { label: 'Classes', sort: t => t.classes.length, render: t => `<div class="tag-row">${t.classes.slice(0, 4).map(c => `<span class="badge">${c}</span>`).join('')}${t.classes.length > 4 ? `<span class="badge">+${t.classes.length - 4}</span>` : ''}</div>` },
          { label: 'Class teacher', key: 'classTeacher', render: t => t.classTeacher || '—' },
          { label: 'Experience', key: 'exp', render: t => t.exp + ' yrs' },
          { label: 'Status', key: 'status', render: t => status(t.status) }
        ], onRow: t => profile(t) });
      function profile(t) {
        const periods = DB.sections.reduce((n, s) => n + DB.days.reduce((m, d) => m + ERP.lessonsOn(s.id, d).filter(p => p && p.teacher === t.id).length, 0), 0);
        drawer({ title: 'Teacher profile', body: `<div class="row mb">${avatar(t.name, 'xl')}<div><h2>${esc(t.full)}</h2><div class="subtle">${DB.subjects[t.subject].name} · ${t.id}</div><div style="margin-top:6px">${status(t.status)}</div></div></div>
          <div class="grid g3 mb" style="gap:10px">${[['Experience', t.exp + ' yrs'], ['Classes', t.classes.length], ['Periods/week', periods]].map(x => `<div class="card" style="padding:10px 12px"><div class="subtle">${x[0]}</div><b style="font-size:18px">${x[1]}</b></div>`).join('')}</div>
          <dl class="kv mb"><dt>Qualification</dt><dd>${esc(t.qual)}</dd><dt>Subjects</dt><dd>${t.subjects.map(s => DB.subjects[s].name).join(', ')}</dd><dt>Classes</dt><dd>${t.classes.join(', ')}</dd><dt>Class teacher</dt><dd>${t.classTeacher || '—'}</dd><dt>Phone</dt><dd>${esc(t.phone)}</dd><dt>Email</dt><dd>${esc(t.email)}</dd></dl>
          <h3 style="margin-bottom:8px">Workload</h3>${bar(periods / 36 * 100, periods > 32 ? 'var(--warn)' : null)}<div class="subtle" style="margin-top:4px">${periods} of 36 maximum periods per week</div>`,
          foot: `<button class="btn" id="tp-leave">${t.status === 'Active' ? 'Mark on leave' : 'Mark active'}</button><button class="btn" data-go="timetable" data-close>${icon('calendar', 'sm')} Timetable</button>${window.ERPDB && ERPDB.staffByTeacher[t.id] ? `<button class="btn primary" data-go="staff-360:${ERPDB.staffByTeacher[t.id].id}" data-close>All details</button>` : ''}`,
          onOpen: (d, close) => { $('#tp-leave', d).onclick = () => { const s = ERPDB.staffByTeacher[t.id]; if (s) ERP.markStaff(s.id, t.status === 'Active' ? 'On Leave' : 'Present'); else t.status = t.status === 'Active' ? 'On Leave' : 'Active'; toast(`${t.full} marked ${t.status.toLowerCase()}${t.status === 'On Leave' ? '. Arrange cover under Substitutions.' : ''}`); close(); tbl.redraw(); }; $$('[data-go]', d).forEach(b => b.addEventListener('click', close)); } });
      }
      $('#tc-add', el).onclick = () => modal({ title: 'Add teacher', icon: 'user', size: 'wide', okText: 'Add teacher', body: `<div class="form-grid"><div class="field"><label>Title</label><select class="select" name="title">${opts(['Ms.', 'Mr.', 'Mrs.', 'Dr.'])}</select></div><div class="field"><label>Full name</label><input class="input" name="name"></div><div class="field"><label>Primary subject</label><select class="select" name="subject">${opts(Object.values(DB.subjects).map(s => [s.id, s.name]))}</select></div><div class="field"><label>Experience (years)</label><input class="input" type="number" name="exp" value="5"></div><div class="field full"><label>Qualification</label><input class="input" name="qual" placeholder="e.g. M.Sc., B.Ed."></div><div class="field"><label>Phone</label><input class="input" name="phone"></div><div class="field"><label>Assign classes</label><select class="select" name="classes" multiple size="4">${opts(DB.sections.map(s => s.id))}</select></div></div>`,
        onOk: m => { const d = formData(m); if (!d.name) { toast('Enter the teacher\'s name', 'bad'); return false; } const id = 'T' + (DB.teachers.length + 1); DB.teachers.push({ id, name: d.name, title: d.title, full: d.title + ' ' + d.name, subject: d.subject, subjects: [d.subject], classes: d.classes || [], classTeacher: '', exp: +d.exp || 0, qual: d.qual || '—', phone: d.phone || '—', email: d.name.toLowerCase().replace(/[^a-z]+/g, '.') + '@dynpro.example', status: 'Active' }); DB.teacherById[id] = DB.teachers[DB.teachers.length - 1]; toast(d.title + ' ' + d.name + ' added to staff'); tbl.redraw(); } });
      if (param && DB.teacherById[param]) profile(DB.teacherById[param]);
    }
  });

  /* ============================ Parents ============================ */
  Nav.register('parents', {
    title: 'Parents',
    render(el) {
      el.innerHTML = pageHead('Parent Management', `${DB.parents.length.toLocaleString('en-IN')} parent accounts linked to student records`, `<button class="btn" id="pa-inv">${icon('mail', 'sm')} Invite pending</button>`) + '<div id="pa-t"></div>';
      const portal = p => (p.id.charCodeAt(4) + p.id.charCodeAt(3)) % 7 === 0 ? 'Invited' : 'Active';
      UI.dataTable($('#pa-t', el), { rows: DB.parents, pageSize: 12, placeholder: 'Search parents or children…', text: p => p.name + ' ' + p.children.map(c => DB.studentById[c].name).join(' '),
        filters: [{ label: 'Portal status', options: ['Active', 'Invited'], fn: (p, v) => portal(p) === v }],
        cols: [
          { label: 'Parent', key: 'name', render: p => `<div class="person">${avatar(p.name, 'sm')}<div><b>${esc(p.name)}</b><small>${p.id} · ${p.relation}</small></div></div>` },
          { label: 'Children', sort: p => p.children.length, render: p => p.children.map(c => { const s = DB.studentById[c]; return `<span class="badge" style="margin:2px">${esc(s.name.split(' ')[0])} · ${s.classId}</span>`; }).join('') },
          { label: 'Phone', key: 'phone' }, { label: 'Email', key: 'email' }, { label: 'Occupation', key: 'occupation' },
          { label: 'Portal', sort: portal, render: p => `<span class="badge ${portal(p) === 'Active' ? 'good' : 'warn'}"><span class="bdot"></span>${portal(p)}</span>` }
        ], onRow: p => modal({ title: esc(p.name), icon: 'user', body: `<dl class="kv"><dt>Relation</dt><dd>${p.relation}</dd><dt>Phone</dt><dd>${esc(p.phone)}</dd><dt>Email</dt><dd>${esc(p.email)}</dd><dt>Occupation</dt><dd>${esc(p.occupation || '—')}</dd><dt>Children</dt><dd>${p.children.map(c => esc(DB.studentById[c].name) + ' (' + DB.studentById[c].classId + ')').join('<br>')}</dd></dl>`, foot: `<button class="btn" data-close>Close</button><button class="btn primary" data-ok>${icon('mail', 'sm')} Send portal invite</button>`, onOk: () => toast('Invite sent to ' + p.email) }) });
      $('#pa-inv', el).onclick = () => toast(`Portal invitations re-sent to ${DB.parents.filter(p => portal(p) === 'Invited').length} parents`);
    }
  });

  /* ============================ Attendance ============================ */
  Nav.register('attendance', {
    title: 'Attendance',
    render(el, param, role) {
      if (role === 'parent') return childAttendance(el);
      const t = role === 'teacher' ? App.teacher() : null;
      const classes = t ? t.classes : DB.sections.map(s => s.id);
      let cls = param && classes.includes(param) ? param : (t ? t.classTeacher : 'VIII-A');
      let date = DB.school.today;
      let tab = role === 'admin' && !param ? 'overview' : 'mark';
      let dirty = false; // marks changed but not submitted
      function draw() {
        el.innerHTML = pageHead('Attendance', role === 'admin' ? 'School-wide daily attendance and class registers' : 'Mark and review daily attendance for your classes') + '<div id="at-tabs"></div><div id="at-body"></div>';
        if (role === 'admin') UI.tabs($('#at-tabs', el), [{ id: 'overview', label: 'School overview', icon: 'chart' }, { id: 'mark', label: 'Class register', icon: 'check-circle' }], tab, x => { tab = x; body(); });
        body();
      }
      function body() {
        const host = $('#at-body', el);
        if (tab === 'overview') {
          const byGrade = DB.grades.map(g => { const ss = DB.students.filter(s => s.grade === g.id); return Math.round(ss.reduce((a, s) => a + s.attendance, 0) / ss.length * 10) / 10; });
          const low = DB.students.filter(s => s.attendance < 82).sort((a, b) => a.attendance - b.attendance);
          const regs = SIS.sectionsOf(SIS.MAIN).map(s => SIS.register(SIS.MAIN, SIS.secClass(s), date)).filter(r => r.list.length), done = regs.filter(r => r.submitted), n = k => done.reduce((a, r) => a + Object.values(r.marks).filter(m => m === k).length, 0), marked = done.reduce((a, r) => a + r.list.length, 0), away = n('A'), onLeave = regs.reduce((a, r) => a + r.list.filter(e => SIS.leaveOn(e.student, date)).length, 0);
          host.innerHTML = `<div class="kpi-row">${stat({ icon: 'check-circle', tint: 'teal', label: 'Present today', value: (marked - away).toLocaleString('en-IN'), sub: Math.round((marked - away) / Math.max(1, marked) * 1000) / 10 + '% of ' + marked.toLocaleString('en-IN') + ' marked' })}${stat({ icon: 'x-circle', tint: 'pink', label: 'Absent today', value: away, sub: onLeave ? onLeave + ' on approved leave' : '' })}${stat({ icon: 'clock', tint: 'amber', label: 'Late arrivals', value: n('L') })}${stat({ icon: 'users', tint: 'indigo', label: 'Registers submitted', value: done.length + ' / ' + regs.length, sub: regs.length - done.length + ' sections pending' })}</div>
            <div class="grid g-2-1 mt"><div class="card"><div class="card-head"><h3>Average attendance by grade</h3></div><div class="chart-box"><canvas id="at-g"></canvas></div></div><div class="card"><div class="card-head"><h3>Chronic absenteeism (&lt; 82%)</h3><span class="badge bad">${low.length}</span></div><div class="list" style="max-height:280px;overflow:auto">${low.slice(0, 12).map(s => `<div class="li clickable" data-go="students:${s.id}">${avatar(s.name, 'sm')}<div class="grow"><div class="li-title">${esc(s.name)}</div><div class="li-sub">${s.classId}</div></div><b class="down">${s.attendance}%</b></div>`).join('')}</div><button class="btn block mt" id="at-notify">${icon('bell', 'sm')} Notify parents</button></div></div>`;
          chart($('#at-g', host), { type: 'bar', data: { labels: DB.grades.map(g => g.id), datasets: [{ label: 'Attendance %', data: byGrade, backgroundColor: PALETTE[1], maxBarThickness: 28 }] }, options: { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { min: 80, max: 100, ticks: { callback: v => v + '%' } } } } });
          $('#at-notify', host).onclick = () => { Flow.parents(low.map(s => s.id), { icon: 'alert', type: 'Attendance', title: 'Attendance is below 82%. Please talk to the class teacher.', link: 'attendance' }); State.save(); toast(`Attendance alerts sent to the parents of ${low.length} students`); };
          return;
        }
        const ss = App.classStudents(cls);
        const reg = SIS.register(SIS.MAIN, cls, date), saved = reg.submitted, leave = id => SIS.leaveOn(id, date), open = SIS.registerOpen(SIS.MAIN, date), waiting = SIS.leaveList().filter(l => l.status === 'Pending' && ss.some(s => s.id === l.student)).length;
        // Before it is submitted everyone starts as present, except students on approved leave
        const marks = Object.fromEntries(ss.map(s => [s.id, saved ? reg.marks[s.id] || 'P' : leave(s.id) ? 'A' : 'P'])); dirty = false;
        const draw2 = () => {
          const c = k => Object.values(marks).filter(v => v === k).length;
          host.innerHTML = `<div class="toolbar"><select class="select sm" id="at-c">${opts(classes, cls)}</select><input class="input sm" type="date" id="at-d" value="${date}" max="${DB.school.today}" style="width:auto"><span class="grow"></span>${saved ? `<span class="badge good">${icon('check', 'sm')} Submitted</span>` : `${date === SIS.TODAY ? `<span class="subtle">Submit by ${SIS.setting('attCutoff', SIS.MAIN).value}</span>` : ''}<span class="badge warn">Not submitted</span>`}${open ? '' : '<span class="badge">Locked by policy</span>'}<button class="btn sm" id="at-all">${icon('check-circle', 'sm')} Mark all present</button><button class="btn primary sm" id="at-save" ${open ? '' : 'disabled'}>${icon('check', 'sm')} Submit register</button></div>
            ${waiting ? `<div class="callout info mb">${icon('calendar')}<span class="grow">${waiting} leave request${waiting > 1 ? 's' : ''} from ${cls} waiting for an answer.</span><button class="btn sm" data-go="leave">Review</button></div>` : ''}
            <div class="kpi-row mb">${stat({ icon: 'check-circle', tint: 'good', label: 'Present', value: c('P') })}${stat({ icon: 'x-circle', tint: 'bad', label: 'Absent', value: c('A') })}${stat({ icon: 'clock', tint: 'amber', label: 'Late', value: c('L') })}${stat({ icon: 'trending', tint: 'indigo', label: 'Attendance', value: Math.round((c('P') + c('L')) / ss.length * 1000) / 10 + '%' })}</div>
            <div class="table-wrap"><table class="tbl"><thead><tr><th>Roll</th><th>Student</th><th>Term attendance</th><th class="center">Today</th></tr></thead><tbody>${ss.map(s => `<tr><td>${s.roll}</td><td><div class="person">${avatar(s.name, 'sm')}<div><b>${esc(s.name)}</b>${leave(s.id) ? `<small><span class="badge info">On approved leave · ${esc(leave(s.id).reason)}</span></small>` : ''}</div></div></td><td><div class="row" style="width:160px"><div class="grow">${bar(s.attendance, s.attendance < 85 ? 'var(--warn)' : 'var(--good)', 'thin')}</div><span class="subtle">${s.attendance}%</span></div></td><td class="center"><div class="seg">${[['P', 'Present'], ['A', 'Absent'], ['L', 'Late']].map(([k, l]) => `<button class="${marks[s.id] === k ? 'active' : ''}" data-s="${s.id}" data-k="${k}" title="${l}" style="${marks[s.id] === k ? `color:${k === 'P' ? 'var(--good)' : k === 'A' ? 'var(--bad)' : 'var(--warn)'}` : ''}">${l}</button>`).join('')}</div></td></tr>`).join('')}</tbody></table></div>`;
          $$('[data-k]', host).forEach(b => b.onclick = () => { marks[b.dataset.s] = b.dataset.k; dirty = true; draw2(); });
          $('#at-all', host).onclick = () => { ss.forEach(s => { marks[s.id] = leave(s.id) ? 'A' : 'P'; }); dirty = true; draw2(); };
          $('#at-save', host).onclick = () => { SISUI.act(() => SIS.submitRegister(SIS.MAIN, cls, date, marks), n => `Register for ${cls} on ${fmtDate(date)} submitted` + (n ? `. Parents of ${n} absent student${n > 1 ? 's' : ''} have been told (SMS simulated).` : ''), body); };
          $('#at-c', host).onchange = e => { cls = e.target.value; body(); };
          $('#at-d', host).onchange = e => { date = e.target.value || DB.school.today; body(); };
        };
        draw2();
      }
      draw(); el.live = App.whenIdle(() => { if (!dirty) body(); });
    }
  });

  function childAttendance(el) {
    const st = App.student();
    // The sample calendar, then what the class register says, then approved leave
    const base = DB.dailyAttendance[st.id] || (() => { const out = []; for (let d = '2026-09-01'; d < DB.school.today; d = SIS.addDays(d, 1)) out.push({ date: d, status: new Date(d + 'T00:00').getDay() ? SIS.register(SIS.MAIN, st.classId, d).marks[st.id] || 'P' : 'H' }); return out; })();
    const reg = SIS.register(SIS.MAIN, st.classId, DB.school.today), days = base.filter(d => d.date !== DB.school.today).map(d => { const r = S().attendanceEdits[st.classId + '|' + d.date]; return r && r[st.id] ? { date: d.date, status: r[st.id] } : d; });
    if (reg.submitted) days.push({ date: DB.school.today, status: reg.marks[st.id] || 'P' });
    const leaves = SIS.leaveList(st.id).slice().reverse(), today = reg.submitted ? { P: 'Present', A: SIS.leaveOn(st.id, DB.school.today) ? 'On approved leave' : 'Absent', L: 'Late' }[reg.marks[st.id] || 'P'] : 'Register not taken yet';
    const months = [['2026-09', 'September 2026'], ['2026-10', 'October 2026'], ['2026-11', 'November 2026'], ['2026-12', 'December 2026']];
    const cnt = k => days.filter(d => d.status === k).length;
    const working = days.filter(d => d.status !== 'H').length;
    el.innerHTML = pageHead('Attendance', `${esc(st.name)} · ${st.classId} · Term 2`, `<button class="btn primary" id="leave">${icon('calendar', 'sm')} Apply for leave</button>`) + `
      <div class="kpi-row mb">${stat({ icon: 'trending', tint: 'teal', label: 'This term', value: Math.round((cnt('P') + cnt('L')) / working * 1000) / 10 + '%', sub: 'Year to date ' + st.attendance + '%' })}${stat({ icon: 'check-circle', tint: 'good', label: 'Days present', value: cnt('P'), sub: 'of ' + working + ' working days' })}${stat({ icon: 'x-circle', tint: 'bad', label: 'Days absent', value: cnt('A') })}${stat({ icon: 'clock', tint: 'amber', label: 'Late arrivals', value: cnt('L') })}</div>
      <div class="grid g2 mb"><div class="card"><div class="card-head"><h3>Today</h3></div><div class="row"><span class="li-ic tint-indigo">${icon('calendar', 'sm')}</span><div><b>${today}</b><div class="subtle">${fmtDate(DB.school.today)}</div></div></div></div>
      <div class="card"><div class="card-head"><h3>Leave applications</h3></div>${leaves.length ? `<div class="list">${leaves.map(l => `<div class="li"><div class="grow"><b>${fmtDate(l.from, 'short')}${l.to !== l.from ? ' – ' + fmtDate(l.to, 'short') : ''}</b> · ${esc(l.reason)}<div class="subtle" style="font-size:12.5px">${l.status === 'Pending' ? 'Waiting for the class teacher or the school office' : l.decidedBy ? `Answered by ${esc((DB.teacherById[l.decidedBy] || {}).full || SIS.userName(l.decidedBy))}${l.answer ? ': ' + esc(l.answer) : ''}` : 'Cancelled by you'}</div></div>${status(l.status)}${SIS.canCancelLeave(l) ? `<button class="btn sm" data-lc="${l.id}">Cancel</button>` : ''}</div>`).join('')}</div>` : '<p class="subtle">No leave applied for yet.</p>'}</div></div>
      <div class="grid g2">${months.map(([m, label]) => { const md = days.filter(d => d.date.startsWith(m)); const first = new Date(m + '-01T00:00').getDay(); const lead = (first + 6) % 7; const n = new Date(+m.slice(0, 4), +m.slice(5), 0).getDate(); return `<div class="card"><div class="card-head"><h3>${label}</h3><span class="subtle">${md.filter(d => d.status === 'A').length} absent</span></div><div class="heat">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<div class="hd">${d}</div>`).join('')}${'<div></div>'.repeat(lead)}${Array.from({ length: n }, (_, i) => { const iso = m + '-' + String(i + 1).padStart(2, '0'); const d = md.find(x => x.date === iso); const lv = SIS.leaveOn(st.id, iso), s = new Date(iso).getDay() === 0 ? 'H' : lv && (!d || d.status === 'A') ? 'V' : d ? d.status : ''; return `<div class="hc ${s} ${iso === DB.school.today ? 'today' : ''}" title="${fmtDate(iso)}: ${({ P: 'Present', A: 'Absent', L: 'Late', H: 'Holiday / Sunday', V: 'On approved leave' })[s] || 'Upcoming'}">${i + 1}</div>`; }).join('')}</div></div>`; }).join('')}</div>
      <div class="legend mt"><span><i style="background:#D1FAE5"></i>Present</span><span><i style="background:#FEE2E2"></i>Absent</span><span><i style="background:#FEF3C7"></i>Late</span><span><i style="background:#DBEAFE"></i>Approved leave</span><span><i style="background:#F1F5F9"></i>Holiday / Sunday</span></div>`;
    const again = () => childAttendance(el); el.live = App.whenIdle(again); SISUI.wireCancelLeave(el, again);
    $('#leave', el).onclick = () => SISUI.leaveForm(st.id, again);
  }

  /* ============================ Examinations ============================ */
  Nav.register('exams', {
    title: 'Examinations',
    render(el, param) {
      let sel = 'EX02';
      const all = () => App.exams();
      function draw() {
        const e = all().find(x => x.id === sel);
        // Admit cards are for exams still to finish, and results for exams that are over
        const over = e.status === 'Results Published' || e.end < SIS.TODAY;
        const sched = DB.dateSheet(e), said = ((S().principal || {}).exams || {})['C11|' + e.id];
        el.innerHTML = pageHead('Examinations', 'Plan exam schedules, issue admit cards and publish results.', `<button class="btn primary" id="ex-new">${icon('plus', 'sm')} Schedule exam</button>`) + `
          <div class="grid" style="grid-template-columns:340px minmax(0,1fr);align-items:start">
            <div class="card" style="padding:10px">${all().map(x => `<div class="li clickable" data-e="${x.id}" style="padding:10px;border-radius:10px;${x.id === sel ? 'background:var(--primary-50)' : ''}"><div class="li-ic tint-${x.status === 'Results Published' ? 'good' : x.status === 'Scheduled' ? 'indigo' : 'amber'}">${icon('calendar', 'sm')}</div><div class="grow"><div class="li-title">${esc(x.name)}</div><div class="li-sub">${fmtDate(x.start, 'short')} – ${fmtDate(x.end, 'short')} · ${x.grades}</div></div></div>`).join('')}</div>
            <div class="col" style="gap:18px">
              <div class="card"><div class="row wrap"><div class="grow"><h2>${esc(e.name)}</h2><div class="subtle">${e.type} · Grades ${e.grades} · Max marks ${e.maxMarks}</div></div>${status(e.status)}</div>${said ? `<div class="callout ${said.ok ? 'good' : 'warn'} mt">${icon(said.ok ? 'check-circle' : 'note')}<span>${said.ok ? 'The Principal approved this date sheet.' : 'The Principal asked for changes: ' + esc(said.note)}</span></div>` : e.status === 'Scheduled' ? `<div class="callout info mt">${icon('clock')}<span>Waiting for the Principal to approve the date sheet.</span></div>` : ''}
                <div class="row wrap mt">${over ? '' : `<button class="btn sm" id="ex-admit">${icon('file', 'sm')} Generate admit cards</button>`}<button class="btn sm" id="ex-seat">${icon('table', 'sm')} Seating plan</button><button class="btn sm" id="ex-inv">${icon('users', 'sm')} Assign invigilators</button>${over && e.status !== 'Results Published' ? `<button class="btn sm primary" id="ex-pub">${icon('send', 'sm')} Publish results</button>` : ''}</div></div>
              ${e.status === 'Results Published' ? `<div class="card"><div class="card-head"><h3>Results summary</h3></div><div class="grid g2"><div class="chart-box sm"><canvas id="ex-r"></canvas></div><div class="col">${[['Students appeared', DB.students.length.toLocaleString('en-IN')], ['Pass percentage', '97.8%'], ['School average', Math.round(DB.students.reduce((a, s) => a + App.overall(s), 0) / DB.students.length) + '%'], ['Distinctions (≥ 90%)', DB.students.filter(s => App.overall(s) >= 90).length]].map(x => `<div class="row between" style="padding:8px 0;border-bottom:1px solid var(--border)"><span class="muted">${x[0]}</span><b>${x[1]}</b></div>`).join('')}</div></div></div>` : ''}
              <div class="card pad0"><div style="padding:16px 20px 6px" class="row between"><h3>Date sheet</h3><button class="btn sm ghost" id="ex-print">${icon('print', 'sm')} Print</button></div><table class="tbl"><thead><tr><th>Date</th><th>Day</th><th>Grade</th><th>Subject</th><th>Time</th><th>Venue</th></tr></thead><tbody>${sched.map(r => `<tr><td><b>${fmtDate(r.date, 'short')}</b></td><td>${r.day}</td><td>${r.grade}</td><td>${esc(r.subject)}</td><td>${r.time}</td><td>${r.room}</td></tr>`).join('')}</tbody></table></div>
            </div></div>`;
        $$('[data-e]', el).forEach(x => x.onclick = () => { sel = x.dataset.e; draw(); });
        if ($('#ex-admit', el)) $('#ex-admit', el).onclick = () => toast('Admit cards generated for ' + e.grades + ' (sample PDF)');
        $('#ex-seat', el).onclick = () => modal({ title: 'Seating plan · Hall A', icon: 'table', size: 'wide', body: `<div style="display:grid;grid-template-columns:repeat(8,1fr);gap:6px">${DB.students.filter(s => s.grade === 'X').slice(0, 48).map((s, i) => `<div style="border:1px solid var(--border);border-radius:8px;padding:6px;font-size:11px;text-align:center"><b>${String.fromCharCode(65 + Math.floor(i / 8))}${i % 8 + 1}</b><br>${esc(s.name.split(' ')[0])}<br><span class="subtle">${s.id}</span></div>`).join('')}</div>`, foot: '<button class="btn primary" data-close>Close</button>' });
        $('#ex-inv', el).onclick = () => toast('Invigilation duties assigned to ' + DB.teachers.filter(x => x.status === 'Active').length + ' teachers');
        const pb = $('#ex-pub', el); if (pb) pb.onclick = () => confirmBox('Publish results?', 'Results will be visible to students and parents, and report cards will be generated.', 'Publish', () => { (S().examEdits = S().examEdits || {})[e.id] = { status: 'Results Published' }; Flow.families(DB.students.filter(s => Principal.examFor(e, s.grade)).map(s => s.id), { icon: 'award', type: 'Exam', title: `Results published: ${e.name}`, link: 'gradebook' }); State.save(); toast('Results published for ' + e.name); draw(); });
        $('#ex-print', el).onclick = () => window.print();
        $('#ex-new', el).onclick = create;
        const rc = $('#ex-r', el); if (rc) chart(rc, { type: 'bar', data: { labels: ['Pre-Pri.', 'Primary', 'Middle', 'Second.', 'Sr. Sec.'], datasets: [{ label: 'Average %', data: ['Pre-Primary', 'Primary', 'Middle', 'Secondary', 'Senior Secondary'].map(b => { const ss = DB.students.filter(s => DB.gradeById[s.grade].band === b); return Math.round(ss.reduce((a, s) => a + App.overall(s), 0) / ss.length); }), backgroundColor: PALETTE[0], maxBarThickness: 30 }] }, options: { plugins: { legend: { display: false } }, scales: scalesY(100, '%') } });
      }
      function create() {
        modal({ title: 'Schedule examination', icon: 'calendar', okText: 'Schedule', body: `<div class="form-grid"><div class="field full"><label>Exam name</label><input class="input" name="name" placeholder="e.g. Pre-Board 2"></div><div class="field"><label>Type</label><select class="select" name="type">${opts(['Unit Test', 'Term End', 'Board Preparation', 'Competitive'])}</select></div><div class="field"><label>Grades</label><input class="input" name="grades" value="VI – IX"></div><div class="field"><label>Start date</label><input class="input" type="date" name="start" value="2027-01-18"></div><div class="field"><label>End date</label><input class="input" type="date" name="end" value="2027-01-27"></div><div class="field"><label>Maximum marks</label><input class="input" type="number" name="max" value="80"></div></div>`,
          onOk: m => { const d = formData(m); if (!d.name) { toast('Enter an exam name', 'bad'); return false; } if (!d.start || !d.end || d.end < d.start) { toast('Enter a start date and an end date that is not before it', 'bad'); return false; } const id = 'EXN' + ((S().newExams || []).length + 1); (S().newExams = S().newExams || []).push({ id, name: d.name, type: d.type, grades: d.grades, start: d.start, end: d.end, status: 'Scheduled', maxMarks: +d.max }); State.save(); sel = id; toast(d.name + ' scheduled'); draw(); } });
      }
      draw(); el.live = App.whenIdle(draw);
      if (param === 'new') create();
    }
  });

  /* ============================ Fees ============================ */
  Nav.register('fees', {
    title: 'Fee Records',
    render(el, param, role) {
      if (role === 'parent') return parentFees(el);
      function kpis() {
        const f = DB.fees.map(x => feeOf(x.studentId));
        const expected = f.reduce((a, x) => a + x.annual * 0.75, 0), collected = f.reduce((a, x) => a + x.paid, 0);
        return { f, expected, collected, due: f.filter(x => x.status === 'Due').reduce((a, x) => a + x.due, 0), overdue: f.filter(x => x.status === 'Overdue') };
      }
      const k = kpis();
      el.innerHTML = pageHead('Fee Records', `${DB.school.currentYear} · Quarterly instalments · Q4 due 10 Jan 2027`, `<button class="btn" id="fe-rem">${icon('bell', 'sm')} Send reminders</button><button class="btn" id="fe-x">${icon('download', 'sm')} Export</button>`) + `
        <div class="kpi-row">${stat({ icon: 'wallet', tint: 'indigo', label: 'Expected (Q1–Q3)', value: '₹' + (k.expected / 1e7).toFixed(2) + ' Cr' })}${stat({ icon: 'check-circle', tint: 'teal', label: 'Collected', value: '₹' + (k.collected / 1e7).toFixed(2) + ' Cr', sub: Math.round(k.collected / k.expected * 100) + '% collection rate' })}${stat({ icon: 'clock', tint: 'amber', label: 'Due', value: inr(k.due) })}${stat({ icon: 'alert', tint: 'pink', label: 'Overdue accounts', value: k.overdue.length, sub: inr(k.overdue.reduce((a, x) => a + x.due, 0)) })}</div>
        <div class="grid g-2-1 mt"><div class="card"><div class="card-head"><h3>Collection by stage</h3><span class="subtle">Collected vs outstanding (₹ lakh)</span></div><div class="chart-box"><canvas id="fe-b"></canvas></div></div><div class="card"><div class="card-head"><h3>Accounts by status</h3></div><div class="chart-box"><canvas id="fe-d"></canvas></div></div></div>
        <div class="mt" id="fe-t"></div>`;
      const bands = ['Pre-Primary', 'Primary', 'Middle', 'Secondary', 'Senior Secondary'];
      const byBand = b => k.f.filter(x => DB.gradeById[DB.studentById[x.studentId].grade].band === b);
      chart($('#fe-b', el), { type: 'bar', data: { labels: ['Pre-Pri.', 'Primary', 'Middle', 'Second.', 'Sr. Sec.'], datasets: [{ label: 'Collected', data: bands.map(b => Math.round(byBand(b).reduce((a, x) => a + x.paid, 0) / 1e5)), backgroundColor: PALETTE[1], maxBarThickness: 34 }, { label: 'Outstanding', data: bands.map(b => Math.round(byBand(b).reduce((a, x) => a + x.due, 0) / 1e5)), backgroundColor: '#D97706', maxBarThickness: 34 }] }, options: { scales: scalesY(null, 'L', true), plugins: { legend: { position: 'bottom' } } } });
      chart($('#fe-d', el), { type: 'doughnut', data: { labels: ['Paid', 'Due', 'Overdue'], datasets: [{ data: ['Paid', 'Due', 'Overdue'].map(s => k.f.filter(x => x.status === s).length), backgroundColor: ['#16A34A', '#D97706', '#DC2626'] }] }, options: { cutout: '66%', plugins: { legend: { position: 'bottom' } } } });
      const tbl = UI.dataTable($('#fe-t', el), { rows: () => DB.fees.map(x => feeOf(x.studentId)), pageSize: 10, placeholder: 'Search student or ID…', text: f => DB.studentById[f.studentId].name + ' ' + f.studentId,
        filters: [{ label: 'All statuses', options: ['Paid', 'Due', 'Overdue'], fn: (f, v) => f.status === v }, { label: 'All grades', options: DB.grades.map(g => [g.id, g.label]), fn: (f, v) => DB.studentById[f.studentId].grade === v }],
        cols: [
          { label: 'Student', sort: f => DB.studentById[f.studentId].name, render: f => { const s = DB.studentById[f.studentId]; return `<div class="person">${avatar(s.name, 'sm')}<div><b>${esc(s.name)}</b><small>${s.id} · ${s.classId}</small></div></div>`; } },
          { label: 'Annual fee', key: 'annual', cls: 'num', render: f => inr(f.annual) },
          { label: 'Paid', key: 'paid', cls: 'num', render: f => inr(f.paid) },
          { label: 'Due', key: 'due', cls: 'num', render: f => f.due ? `<b class="${f.status === 'Overdue' ? 'down' : ''}">${inr(f.due)}</b>` : '—' },
          { label: 'Instalments', sort: false, render: f => `<div class="row" style="gap:4px">${f.installments.map(i => `<span title="${i.q}: ${i.status}" style="width:22px;height:8px;border-radius:4px;background:${i.status === 'Paid' ? 'var(--good)' : i.status === 'Overdue' ? 'var(--bad)' : i.status === 'Due' ? 'var(--warn)' : '#E2E8F0'}"></span>`).join('')}</div>` },
          { label: 'Status', key: 'status', render: f => status(f.status) },
          { label: '', sort: false, render: f => f.due ? `<button class="btn sm primary" data-pay="${f.studentId}">Collect</button>` : `<button class="btn sm" data-rc="${f.studentId}">Receipt</button>` }
        ],
        afterDraw: root => {
          $$('[data-pay]', root).forEach(b => b.onclick = () => { const f = feeOf(b.dataset.pay); const s = DB.studentById[b.dataset.pay]; modal({ title: 'Collect fee payment', icon: 'wallet', okText: 'Record payment', body: `<div class="row mb">${avatar(s.name)}<div><b>${esc(s.name)}</b><div class="subtle">${s.id} · ${s.classId}</div></div></div><div class="form-grid"><div class="field"><label>Amount (₹)</label><input class="input" type="number" name="amt" value="${f.due}"></div><div class="field"><label>Mode</label><select class="select" name="mode">${opts(['Cash', 'Cheque', 'UPI', 'Bank transfer'])}</select></div><div class="field full"><label>Reference / receipt no.</label><input class="input" name="ref" value="RCPT-${Date.now().toString().slice(-6)}"></div></div>`, onOk: m => { const d = formData(m); if (!(+d.amt > 0)) { toast('Enter the amount received', 'bad'); return false; } S().feePayments[s.id] = +d.amt; Flow.parents([s.id], { icon: 'wallet', type: 'Fees', title: `Payment of ${inr(+d.amt)} received. Thank you.`, link: 'fees' }); State.save(); toast(`${inr(+d.amt)} received from ${s.name} via ${d.mode}`); tbl.redraw(); } }); });
          $$('[data-rc]', root).forEach(b => b.onclick = () => receipt(b.dataset.rc));
        } });
      $('#fe-rem', el).onclick = () => { const l = kpis().f.filter(x => x.due); Flow.parents(l.map(x => x.studentId), { icon: 'wallet', type: 'Fees', title: 'A school fee instalment is due. Please pay it soon.', link: 'fees' }); State.save(); toast(`Fee reminders sent to the parents of ${l.length} students`); };
      $('#fe-x', el).onclick = () => { UI.download('fees.csv', 'Student ID,Name,Class,Annual,Paid,Due,Status\n' + DB.fees.map(x => feeOf(x.studentId)).map(f => { const s = DB.studentById[f.studentId]; return [s.id, s.name, s.classId, f.annual, f.paid, f.due, f.status].join(','); }).join('\n')); toast('Fee records exported'); };
    }
  });

  function receipt(sid) {
    const s = DB.studentById[sid]; const f = feeOf(sid);
    UI.download(`receipt-${sid}.txt`, `${DB.school.name}\nFEE RECEIPT (DEMO)\n\nStudent: ${s.name} (${s.id})\nClass: ${s.classId}\nAcademic year: ${DB.school.currentYear}\n\n${f.installments.map(i => `${i.q}  ${inr(i.amount).replace('₹', 'Rs ')}  ${i.status}`).join('\n')}\n\nTotal paid: ${inr(f.paid).replace('₹', 'Rs ')}\n\nThis is a computer-generated sample receipt for demonstration purposes.`, 'text/plain');
    toast('Receipt downloaded');
  }

  function parentFees(el) {
    const kids = App.children();
    el.innerHTML = pageHead('Fee Payments', 'Fee schedule, payments and receipts for your children') + `<div class="col" style="gap:18px">${kids.map(s => { const f = feeOf(s.id); return `<div class="card"><div class="row wrap">${avatar(s.name, 'lg')}<div class="grow"><h2>${esc(s.name)}</h2><div class="subtle">${s.id} · ${DB.gradeById[s.grade].label} – ${s.section} · Annual fee ${inr(f.annual)}</div></div>${status(f.status)}${f.due ? `<button class="btn primary" data-pay="${s.id}">${icon('wallet', 'sm')} Pay ${inr(f.due)}</button>` : ''}<button class="btn" data-rc="${s.id}">${icon('download', 'sm')} Receipt</button></div>
      <div class="table-wrap mt"><table class="tbl"><thead><tr><th>Instalment</th><th>Due date</th><th class="num">Amount</th><th>Status</th></tr></thead><tbody>${f.installments.map(i => `<tr><td><b>${i.q}</b> · ${['Apr – Jun', 'Jul – Sep', 'Oct – Dec', 'Jan – Mar'][+i.q[1] - 1]}</td><td>${fmtDate(i.date)}</td><td class="num">${inr(i.amount)}</td><td>${status(i.status)}</td></tr>`).join('')}</tbody></table></div>
      <div class="row mt"><div class="grow">${bar(f.paid / f.annual * 100, 'var(--teal)')}</div><span class="subtle">${inr(f.paid)} of ${inr(f.annual)} paid</span></div></div>`; }).join('')}</div>`;
    $$('[data-rc]', el).forEach(b => b.onclick = () => receipt(b.dataset.rc));
    $$('[data-pay]', el).forEach(b => b.onclick = () => { const s = DB.studentById[b.dataset.pay]; const f = feeOf(s.id); modal({ title: 'Pay school fees', icon: 'wallet', okText: 'Confirm demo payment', body: `<div class="callout warn mb">${icon('info')}<span><b>Demo mode:</b> no money is charged and no payment details are collected.</span></div><dl class="kv mb"><dt>Student</dt><dd>${esc(s.name)} (${s.classId})</dd><dt>Amount</dt><dd><b>${inr(f.due)}</b></dd></dl><div class="field"><label>Payment method</label><div class="chips">${['UPI', 'Net banking', 'Card'].map((m, i) => `<label class="chip ${i === 0 ? 'active' : ''}"><input type="radio" name="m" value="${m}" ${i === 0 ? 'checked' : ''} hidden>${m}</label>`).join('')}</div></div>`, onOpen: m => $$('.chip input', m).forEach(r => r.onchange = () => $$('.chip', m).forEach(c => c.classList.toggle('active', c.contains(r) && r.checked))), onOk: () => { S().feePayments[s.id] = f.due; Flow.office({ icon: 'wallet', type: 'Fees', title: `${inr(f.due)} paid online for ${s.name} (${s.classId})`, link: 'fees' }); State.save(); UI.confetti(); toast(`Payment of ${inr(f.due)} recorded for ${s.name}`); App.refreshChrome(); Nav.route(); } }); });
  }
})();
