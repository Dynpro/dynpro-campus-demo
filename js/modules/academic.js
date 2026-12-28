/* =========================================================================
   Academic Management: Academic Years, Grades & Sections, Subjects &
   Curriculum (Year → Grade → Subject → Chapter → Topic → Skill),
   Courses, Timetables
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, avatar, fmtDate, bar, ring, stat, subIcon, subjectChip, status, chart, scalesY, PALETTE, modal, toast, opts, formData, pageHead, confirmBox, drawer } = UI;
  const S = () => State.get();

  /* ============================ Academic Years ============================ */
  const calendar = [
    { date: '2026-04-01', title: 'Academic year begins', type: 'Academic' }, { date: '2026-06-15', title: 'Unit Test 1', type: 'Exam' },
    { date: '2026-08-15', title: 'Independence Day', type: 'Holiday' }, { date: '2026-08-18', title: 'Unit Test 2', type: 'Exam' },
    { date: '2026-09-14', title: 'Half-Yearly Examinations', type: 'Exam' }, { date: '2026-10-02', title: 'Gandhi Jayanti', type: 'Holiday' },
    { date: '2026-10-20', title: 'Diwali break (2 days)', type: 'Holiday' }, { date: '2026-11-14', title: 'Children\'s Day', type: 'Event' },
    { date: '2026-11-17', title: 'Unit Test 3', type: 'Exam' }, { date: '2026-12-20', title: 'Annual Day – Kaleidoscope', type: 'Event' },
    { date: '2026-12-21', title: 'Pre-Board 1 (X, XII)', type: 'Exam' }, { date: '2026-12-25', title: 'Winter break begins', type: 'Holiday' },
    { date: '2027-01-26', title: 'Republic Day', type: 'Holiday' }, { date: '2027-02-22', title: 'Annual Examinations', type: 'Exam' },
    { date: '2027-03-31', title: 'Academic year ends', type: 'Academic' }
  ];
  // The list above is the starting calendar. The first edit saves a full copy, which is used from then on.
  const CAL_TYPES = ['Exam', 'Holiday', 'Event', 'Academic'];
  const calendarList = () => (S().schoolCalendar || calendar.map((c, i) => Object.assign({ id: 'SC' + (i + 1) }, c))).slice().sort((a, b) => a.date.localeCompare(b.date));
  function saveCalendar(list, note) { S().schoolCalendar = list; ERP.log(note, 'School calendar'); State.save(); }
  function calendarModal(entry, type, done) {
    const y = DB.academicYears.find(x => x.id === DB.school.currentYear);
    modal({ title: entry ? 'Edit calendar entry' : 'Add calendar entry', icon: 'calendar', okText: entry ? 'Save changes' : 'Add entry',
      body: `<div class="form-grid"><div class="field full"><label for="sc-t">Title</label><input class="input" id="sc-t" name="title" maxlength="80" value="${esc(entry ? entry.title : '')}"></div><div class="field"><label for="sc-d">Date</label><input class="input" id="sc-d" type="date" name="date" min="${y.start}" max="${y.end}" value="${entry ? entry.date : DB.school.today}"></div><div class="field"><label for="sc-y">Type</label><select class="select" id="sc-y" name="type">${opts(CAL_TYPES, entry ? entry.type : type)}</select></div></div>`,
      onOk: m => {
        const d = formData(m), list = calendarList();
        if (!d.title) { toast('Enter a title', 'bad'); return false; }
        if (!d.date || d.date < y.start || d.date > y.end) { toast(`Choose a date between ${fmtDate(y.start)} and ${fmtDate(y.end)}`, 'bad'); return false; }
        if (list.some(c => c.date === d.date && c.title.toLowerCase() === d.title.toLowerCase() && !(entry && c.id === entry.id))) { toast('This entry is already on that date', 'bad'); return false; }
        const next = { id: entry ? entry.id : UI.uid('SC'), date: d.date, title: d.title, type: d.type };
        saveCalendar(entry ? list.map(c => c.id === entry.id ? next : c) : list.concat(next), `${entry ? 'Updated' : 'Added'} ${d.title} (${fmtDate(d.date)})`);
        toast(entry ? 'Calendar entry updated' : 'Calendar entry added'); done(next);
      } });
  }
  Nav.register('academic-years', {
    title: 'Academic Years',
    render(el) {
      const years = DB.academicYears.concat(S().newYears || []);
      el.innerHTML = pageHead('Academic Years', 'Configure academic sessions, terms and the school calendar.', `<button class="btn" id="ay-promote">${icon('arrow-up', 'sm')} Promote students</button><button class="btn primary" id="ay-add">${icon('plus', 'sm')} Add academic year</button>`) + `
        <div class="grid g4">${years.map(y => `<div class="card" style="${y.status === 'Current' ? 'border-color:var(--primary);box-shadow:0 0 0 3px var(--primary-100)' : ''}">
          <div class="row between"><h2>${y.id}</h2>${status(y.status)}</div>
          <div class="subtle" style="margin:4px 0 12px">${fmtDate(y.start)} – ${fmtDate(y.end)}</div>
          ${y.terms.map(t => `<div class="row between" style="font-size:13px;padding:6px 0;border-top:1px solid var(--border)"><b>${t.name}</b><span class="muted">${t.start} – ${t.end}</span></div>`).join('')}
          <div class="row between" style="margin-top:10px"><span class="subtle">${y.students ? y.students.toLocaleString('en-IN') + ' students' : 'Enrolment opens Jan 2027'}</span>${y.status === 'Current' ? '' : `<button class="btn sm" data-set="${y.id}">${y.status === 'Planning' ? 'Configure' : 'View'}</button>`}</div>
        </div>`).join('')}</div>
        <div class="grid g-2-1 mt">
          <div class="card">
            <div class="card-head" style="flex-wrap:wrap"><h3>School calendar 2026-27</h3><div class="chips" id="cal-f">${['All', 'Exam', 'Holiday', 'Event', 'Academic'].map((c, i) => `<button class="chip ${i === 0 ? 'active' : ''}" data-c="${c}">${c}</button>`).join('')}</div><button class="btn sm primary hidden" id="cal-add">${icon('plus', 'sm')} Add entry</button><button class="btn sm" id="cal-edit"></button></div>
            <div class="list" id="cal-list"></div>
          </div>
          <div class="card">
            <div class="card-head"><h3>Term progress</h3></div>
            <div style="display:grid;place-items:center">${ring(70, 150, 'var(--primary)', '70%', 'of year complete')}</div>
            <div class="divider"></div>
            <dl class="kv"><dt>Current term</dt><dd>${DB.school.currentTerm} (Oct – Mar)</dd><dt>Working days</dt><dd>214 planned · 151 completed</dd><dt>Grading scheme</dt><dd>CBSE 8-point (A1 – E)</dd><dt>Assessment</dt><dd>3 Unit Tests + Half-Yearly + Annual</dd></dl>
            <button class="btn block mt" id="ay-grading">${icon('settings', 'sm')} Grading & assessment settings</button>
          </div>
        </div>`;
      let filter = 'All', editing = false;
      const drawCal = () => {
        const list = calendarList().filter(c => filter === 'All' || c.type === filter);
        $$('[data-c]', $('#cal-f', el)).forEach(x => x.classList.toggle('active', x.dataset.c === filter));
        $('#cal-add', el).classList.toggle('hidden', !editing);
        $('#cal-edit', el).innerHTML = editing ? `${icon('check', 'sm')} Done` : `${icon('edit', 'sm')} Edit calendar`;
        $('#cal-list', el).innerHTML = list.map(c => `<div class="li"><div class="date-box"><span>${UI.MONTHS[+c.date.slice(5, 7) - 1]}</span><b>${+c.date.slice(8)}</b></div><div class="grow"><div class="li-title">${esc(c.title)}</div><div class="li-sub">${fmtDate(c.date)}${c.date < DB.school.today ? ' · completed' : ''}</div></div><span class="badge ${c.type === 'Exam' ? 'warn' : c.type === 'Holiday' ? 'teal' : c.type === 'Event' ? 'violet' : 'info'}">${c.type}</span>${editing ? `<button class="icon-btn" data-ce="${c.id}" title="Edit" aria-label="Edit ${esc(c.title)}">${icon('edit', 'sm')}</button><button class="icon-btn" data-cd="${c.id}" title="Delete" aria-label="Delete ${esc(c.title)}">${icon('trash', 'sm')}</button>` : ''}</div>`).join('') || UI.empty('calendar', 'No entries', 'Nothing of this type is on the calendar.');
      };
      drawCal();
      // Show the saved entry even if its type no longer matches the chosen filter
      const saved = c => { if (filter !== 'All' && filter !== c.type) filter = 'All'; drawCal(); };
      $('#cal-f', el).onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; filter = b.dataset.c; drawCal(); };
      $('#cal-edit', el).onclick = () => { editing = !editing; drawCal(); };
      $('#cal-add', el).onclick = () => calendarModal(null, filter === 'All' ? 'Event' : filter, saved);
      $('#cal-list', el).onclick = e => {
        const b = e.target.closest('[data-ce], [data-cd]'); if (!b) return;
        const c = calendarList().find(x => x.id === (b.dataset.ce || b.dataset.cd)); if (!c) { drawCal(); return; }
        if (b.dataset.ce) calendarModal(c, null, saved);
        else confirmBox('Delete calendar entry', `Remove ${esc(c.title)} (${fmtDate(c.date)}) from the school calendar?`, 'Delete', () => { saveCalendar(calendarList().filter(x => x.id !== c.id), `Deleted ${c.title} (${fmtDate(c.date)})`); toast('Calendar entry deleted'); drawCal(); }, true);
      };
      $$('[data-set]', el).forEach(b => b.onclick = () => toast(`${b.dataset.set}: ${b.textContent === 'View' ? 'archived records are read-only in this demo' : 'configuration wizard opened (demo)'}`, 'info'));
      $('#ay-add', el).onclick = () => modal({ title: 'Add academic year', icon: 'calendar', body: `<div class="form-grid"><div class="field"><label>Academic year</label><input class="input" name="id" value="2028-29"></div><div class="field"><label>Status</label><select class="select" name="status">${opts(['Planning', 'Current'])}</select></div><div class="field"><label>Start date</label><input class="input" type="date" name="start" value="2028-04-01"></div><div class="field"><label>End date</label><input class="input" type="date" name="end" value="2029-03-31"></div><div class="field full"><label>Terms</label><select class="select" name="terms">${opts(['2 Terms', '3 Trimesters'])}</select></div></div>`, okText: 'Create year', onOk: m => {
        const d = formData(m); if (!d.id) { toast('Enter a year', 'bad'); return false; }
        (S().newYears = S().newYears || []).push({ id: d.id, start: d.start, end: d.end, status: 'Planning', students: 0, terms: [{ name: 'Term 1', start: 'Apr', end: 'Sep' }, { name: 'Term 2', start: 'Oct', end: 'Mar' }] });
        State.save(); toast('Academic year ' + d.id + ' created'); Nav.route();
      } });
      $('#ay-promote', el).onclick = () => Nav.go('promotion');
      $('#ay-grading', el).onclick = () => modal({ title: 'Grading scheme', icon: 'settings', body: `<table class="tbl"><thead><tr><th>Grade</th><th>Marks range</th><th>Grade point</th></tr></thead><tbody>${[['A1', '91 – 100', 10], ['A2', '81 – 90', 9], ['B1', '71 – 80', 8], ['B2', '61 – 70', 7], ['C1', '51 – 60', 6], ['C2', '41 – 50', 5], ['D', '33 – 40', 4], ['E', 'Below 33', '—']].map(r => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table>`, okText: 'Done', onOk: () => toast('Grading scheme saved') });
    }
  });

  /* ============================ Grades & Sections ============================ */
  Nav.register('grades', {
    title: 'Grades & Classes',
    render(el, param, role) {
      if (role === 'group') return SISUI.groupClasses(el, param); // every campus, in js/group/pages-modules.js
      if (param) return sectionDetail(el, param, role);
      const t = role === 'teacher' ? App.teacher() : null;
      const extra = S().newSections || [];
      const sections = DB.sections.concat(extra);
      el.innerHTML = pageHead(role === 'teacher' ? 'Grades & Classes' : 'Grades & Sections', 'LKG to Class XII · 2 sections per grade · CBSE curriculum', role === 'admin' ? `<button class="btn primary" id="add-sec">${icon('plus', 'sm')} Add section</button>` : '') +
        (t ? `<div class="card mb"><div class="card-head"><h3>My classes</h3></div><div class="grid g4">${t.classes.map(c => { const sec = DB.sections.find(s => s.id === c); const ss = DB.students.filter(s => s.classId === c); const avg = Math.round(ss.reduce((x, s) => x + App.pct(s, t.subject), 0) / ss.length); return `<div class="card hover" data-go="grades:${c}"><div class="row between"><h2>${c}</h2>${c === t.classTeacher ? '<span class="badge info">Class teacher</span>' : ''}</div><div class="subtle">${sec.strength} students · ${sec.room}</div><div class="row mt"><div class="grow">${bar(avg, UI.pctColor(avg))}</div><b>${avg}%</b></div><div class="subtle">Avg. ${DB.subjects[t.subject].short} score</div></div>`; }).join('')}</div></div>` : '') +
        `<div class="grid g3" id="grade-grid">${DB.grades.map(g => { const secs = sections.filter(s => s.grade === g.id); const total = secs.reduce((x, s) => x + s.strength, 0); return `<div class="card">
          <div class="row"><div class="ch-no" style="width:44px;height:44px;font-size:${g.id.length > 3 ? 12 : 15}px">${g.id}</div><div class="grow"><h3>${g.label}</h3><div class="subtle">${g.band} · ${DB.gradeSubjects(g.id).length} subjects · ${total} students</div></div></div>
          <div class="list mt">${secs.map(s => { const ct = DB.teacherById[s.classTeacher]; return `<div class="li clickable" data-go="grades:${s.id}"><div class="li-ic tint-indigo"><b>${s.section}</b></div><div class="grow"><div class="li-title">Section ${s.section} · ${s.room}</div><div class="li-sub">${ct ? esc(ct.full) : 'Unassigned'} · ${s.strength} students</div></div>${icon('chevron-right', 'sm')}</div>`; }).join('')}</div>
        </div>`; }).join('')}</div>`;
      const add = $('#add-sec', el);
      if (add) add.onclick = () => modal({ title: 'Add section', icon: 'users', body: `<div class="form-grid"><div class="field"><label>Grade</label><select class="select" name="grade">${opts(DB.grades.map(g => [g.id, g.label]))}</select></div><div class="field"><label>Section</label><input class="input" name="section" value="C"></div><div class="field"><label>Room</label><input class="input" name="room" value="R-301"></div><div class="field"><label>Class teacher</label><select class="select" name="ct">${opts(DB.teachers.map(t => [t.id, t.full]))}</select></div><div class="field"><label>Capacity</label><input class="input" type="number" name="cap" value="35"></div></div>`, okText: 'Add section', onOk: m => {
        const d = formData(m);
        (S().newSections = S().newSections || []).push({ id: d.grade + '-' + d.section.toUpperCase(), grade: d.grade, section: d.section.toUpperCase(), room: d.room, classTeacher: d.ct, strength: 0 });
        State.save(); toast(`Section ${d.grade}-${d.section.toUpperCase()} created`); Nav.route();
      } });
    }
  });

  function sectionDetail(el, id, role) {
    const sec = DB.sections.concat(S().newSections || []).find(s => s.id === id);
    if (!sec) { el.innerHTML = UI.empty('alert', 'Section not found'); return; }
    const g = DB.gradeById[sec.grade];
    const ss = App.classStudents(id);
    const subs = DB.gradeSubjects(sec.grade);
    const ct = DB.teacherById[sec.classTeacher];
    const avg = ss.length ? Math.round(ss.reduce((x, s) => x + App.overall(s), 0) / ss.length * 10) / 10 : 0;
    const att = ss.length ? Math.round(ss.reduce((x, s) => x + s.attendance, 0) / ss.length * 10) / 10 : 0;
    el.innerHTML = pageHead(`Class ${esc(id)}`, `${g.label} · Section ${sec.section} · Room ${sec.room} · Class teacher ${ct ? esc(ct.full) : '—'}`, `<button class="btn" data-go="timetable:${id}">${icon('calendar', 'sm')} Timetable</button><button class="btn" data-go="attendance:${id}">${icon('check-circle', 'sm')} Attendance</button>${role !== 'student' ? `<button class="btn primary" data-go="gradebook:${id}">${icon('table', 'sm')} Gradebook</button>` : ''}`, [['Grades & Classes', 'grades'], ['Class ' + id]]) + `
      <div class="kpi-row">${stat({ icon: 'users', tint: 'indigo', label: 'Students', value: ss.length, sub: ss.filter(s => s.gender === 'F').length + ' girls · ' + ss.filter(s => s.gender === 'M').length + ' boys' })}${stat({ icon: 'trending', tint: 'teal', label: 'Class average', value: avg + '%', sub: 'Grade ' + DB.letter(avg) })}${stat({ icon: 'calendar', tint: 'amber', label: 'Attendance', value: att + '%', sub: 'This term' })}${stat({ icon: 'book', tint: 'pink', label: 'Subjects', value: subs.length, sub: subs.map(s => DB.subjects[s].short).join(', ') })}</div>
      <div class="grid g-2-1 mt">
        <div class="card"><div class="card-head"><h3>Subject averages</h3></div><div class="chart-box"><canvas id="c-sec"></canvas></div></div>
        <div class="card"><div class="card-head"><h3>Subject teachers</h3></div><div class="list">${subs.map(s => { const t = DB.teachers.find(t => t.subjects.includes(s) && t.classes.includes(id)) || DB.teachers.find(t => t.subjects.includes(s)); return `<div class="li">${subIcon(s, 34)}<div class="grow"><div class="li-title">${DB.subjects[s].name}</div><div class="li-sub">${t ? esc(t.full) : '—'}</div></div></div>`; }).join('')}</div></div>
      </div>
      <div class="card pad0 mt"><div style="padding:16px 20px 0"><h3>Class roster</h3></div><div id="roster" style="padding:12px 16px 16px"></div></div>`;
    chart($('#c-sec', el), { type: 'bar', data: { labels: subs.map(s => DB.subjects[s].short), datasets: [{ label: 'Average %', data: subs.map(s => ss.length ? Math.round(ss.reduce((x, st) => x + App.pct(st, s), 0) / ss.length) : 0), backgroundColor: PALETTE[0], maxBarThickness: 34 }] }, options: { plugins: { legend: { display: false } }, scales: scalesY(100, '%') } });
    UI.dataTable($('#roster', el), { rows: ss, pageSize: 10, placeholder: 'Search students…', cols: [
      { label: 'Roll', key: 'roll', cls: 'num' },
      { label: 'Student', key: 'name', render: s => `<div class="person">${avatar(s.name, 'sm')}<div><b>${esc(s.name)}</b><small>${s.id}</small></div></div>` },
      { label: 'Overall', sort: s => App.overall(s), render: s => `<b>${App.overall(s)}%</b> <span class="subtle">${DB.letter(App.overall(s))}</span>` },
      { label: 'Attendance', key: 'attendance', render: s => s.attendance + '%' },
      { label: 'House', key: 'house' },
      { label: 'Fees', key: 'feeStatus', render: s => status(s.feeStatus) }
    ], onRow: s => Nav.go('students', s.id) });
  }

  /* ============================ Subjects & Curriculum ============================ */
  Nav.register('curriculum', {
    title: 'Subjects & Curriculum',
    render(el, param, role) {
      const st = role === 'student' ? App.student() : null;
      let grade = st ? st.grade : (S().curGrade || 'VIII'); // students see only their own class
      let subject = param && DB.subjects[param] ? param : null;
      function draw() {
        const subs = DB.gradeSubjects(grade);
        if (!subject || !subs.includes(subject)) subject = st && !param ? null : subs[0];
        const head = st ? pageHead(App.isKid() ? '🎒 My Subjects' : 'My Subjects', `${DB.gradeById[grade].label} · NCERT-aligned curriculum · Academic Year ${DB.school.currentYear}`)
          : pageHead('Subjects & Curriculum', 'Browse the curriculum hierarchy and map NCERT chapters, topics, skills and learning outcomes.', role === 'admin' ? `<button class="btn" id="cur-export">${icon('download', 'sm')} Export mapping</button><button class="btn primary" id="cur-add">${icon('plus', 'sm')} Add chapter</button>` : `<button class="btn" id="cur-export">${icon('download', 'sm')} Export mapping</button>`);
        const gradeTabs = st ? '' : `<div class="grade-tabs">${DB.grades.map(g => `<button data-g="${g.id}" class="${g.id === grade ? 'active' : ''}">${g.id}</button>`).join('')}</div>`;
        if (st && !subject) {
          // student landing: subject cards
          el.innerHTML = head + `<div class="grid g3">${subs.map(s => { const sk = DB.allSkills(grade, s); const done = sk.filter(k => App.skillScore(k.id) >= 90).length; const p = st.marks[s] ? App.pct(st, s) : Math.round(sk.reduce((t, k) => t + App.skillScore(k.id), 0) / sk.length); return `<div class="card hover subject-card" data-sub="${s}"><div class="sc-top">${subIcon(s, 48)}<div class="grow"><h3>${App.isKid() ? DB.subjects[s].emoji + ' ' : ''}${DB.subjects[s].name}</h3><div class="subtle">${DB.curriculum(grade, s).length} chapters · ${sk.length} skills</div></div></div><div><div class="row between subtle"><span>Skills mastered</span><b style="color:var(--text)">${done}/${sk.length}</b></div>${bar(done / sk.length * 100, DB.subjects[s].color)}</div><div class="row between"><span class="subtle">Term score</span><b>${p}% · ${DB.letter(p)}</b></div></div>`; }).join('')}</div>`;
          $$('[data-sub]', el).forEach(c => c.onclick = () => { subject = c.dataset.sub; Nav.go('curriculum', subject); });
          return;
        }
        const chapters = DB.curriculum(grade, subject);
        const topics = chapters.reduce((t, c) => t + c.topics.length, 0);
        const skills = chapters.reduce((t, c) => t + c.skillCount, 0);
        const outcomes = grade === 'VIII' ? DB.learningOutcomes.filter(o => o.subject === subject) : grade === 'IV' ? DB.learningOutcomesIV.filter(o => o.subject === subject) : [];
        el.innerHTML = head + gradeTabs + `
          <div class="crumbs" style="margin-bottom:14px;font-size:13px">${icon('layers', 'sm')} <span>AY ${DB.school.currentYear}</span>${icon('chevron-right', 'sm')}<span>${DB.gradeById[grade].label}</span>${icon('chevron-right', 'sm')}<b style="color:var(--text)">${DB.subjects[subject].name}</b>${icon('chevron-right', 'sm')}<span>Chapter</span>${icon('chevron-right', 'sm')}<span>Topic</span>${icon('chevron-right', 'sm')}<span>Skill</span></div>
          <div class="grid" style="grid-template-columns:240px minmax(0,1fr);align-items:start" id="cur-grid">
            <div class="card" style="padding:10px">${subs.map(s => `<button class="nav-item ${s === subject ? 'active' : ''}" data-s="${s}">${subIcon(s, 28)}<span class="nav-label">${DB.subjects[s].name}</span></button>`).join('')}${st ? `<div class="divider"></div><button class="btn sm block" data-go="curriculum">${icon('arrow-left', 'sm')} All subjects</button>` : ''}</div>
            <div>
              <div class="grid g4 mb">${[['Chapters', chapters.length, 'book', 'indigo'], ['Topics', topics, 'list', 'teal'], ['Skills', skills, 'target', 'amber'], ['Outcomes mapped', outcomes.length || Math.round(chapters.length * 1.3), 'check-circle', 'pink']].map(x => `<div class="card stat" style="padding:14px"><div class="s-ic tint-${x[3]}" style="width:38px;height:38px">${icon(x[2], 'sm')}</div><div><div class="s-lbl">${x[0]}</div><div class="s-val" style="font-size:20px">${x[1]}</div></div></div>`).join('')}</div>
              <div class="row mb"><div class="search-in grow" style="position:relative;max-width:340px">${icon('search', 'sm')}<input class="input sm" id="cur-q" placeholder="Filter chapters, topics or skills…" style="padding-left:34px"></div><button class="btn sm" id="cur-exp">Expand all</button><button class="btn sm ghost" id="cur-col">Collapse</button></div>
              <div class="tree" id="tree"></div>
              ${outcomes.length ? `<div class="card mt"><div class="card-head"><h3>NCERT learning outcomes</h3><span class="subtle">${DB.gradeById[grade].label} · ${DB.subjects[subject].name}</span></div><div class="list">${outcomes.map(o => `<div class="li"><span class="skill-code">${o.code}</span><div class="grow"><div class="li-title" style="font-weight:550">${esc(o.text)}</div></div>${st ? `<span class="cell-mastery" style="background:${UI.alpha('#4F46E5', .1)}">${o.mastery}%</span>` : `<span class="subtle">Class avg ${o.cls}%</span>`}</div>`).join('')}</div></div>` : ''}
            </div>
          </div>`;
        const tree = $('#tree', el);
        function drawTree(q) {
          q = (q || '').toLowerCase();
          tree.innerHTML = chapters.filter(c => !q || JSON.stringify([c.name, c.topics.map(t => [t.name, t.skills.map(k => k.name)])]).toLowerCase().includes(q)).map((c, i) => {
            const sk = c.topics.flatMap(t => t.skills);
            const avg = Math.round(sk.reduce((t, k) => t + App.skillScore(k.id), 0) / sk.length);
            return `<div class="chapter ${q || (i === 0 && c.topics[0].skills[0].detailed) ? 'open' : ''}"><div class="chapter-head"><div class="ch-no">${c.no}</div><div class="grow"><div class="li-title">${esc(c.name)}</div><div class="li-sub">${c.topics.length} topics · ${sk.length} skills${sk.some(k => k.detailed) ? ' · <span style="color:var(--teal);font-weight:650">Interactive practice</span>' : ''}</div></div>${role === 'student' || role === 'parent' ? `<div style="width:120px" class="row">${bar(avg, null, 'thin')}<span class="subtle">${avg}%</span></div>` : `<span class="badge">${['Completed', 'Completed', 'In progress', 'Planned'][Math.min(3, Math.floor(i / 3))]}</span>`}${icon('chevron-right', 'chev')}</div>
              <div class="chapter-body">${c.topics.map(t => `<div class="topic"><div class="topic-name">${icon('list', 'sm')} ${esc(t.name)}</div>${t.skills.map(k => { const v = App.skillScore(k.id); return `<div class="skill-row" data-skill="${k.id}"><span class="skill-code">${k.code}</span><span class="grow">${esc(k.name)}</span>${v >= 90 ? '<span class="medal" title="Mastered">🏅</span>' : ''}${UI.ncertTag(k)}${role === 'student' ? UI.mring(v, v ? UI.pctColor(v) : '#CBD5E1', 34) : ''}<button class="btn sm ghost">${role === 'student' ? 'Practise' : 'View skill'} ${icon('arrow-right', 'sm')}</button></div>`; }).join('')}</div>`).join('')}</div></div>`;
          }).join('') || UI.empty('search', 'Nothing matches your filter');
          $$('.chapter-head', tree).forEach(h => h.onclick = () => h.parentElement.classList.toggle('open'));
          $$('[data-skill]', tree).forEach(r => r.onclick = () => Nav.go('practice', r.dataset.skill));
        }
        drawTree();
        $('#cur-q', el).oninput = e => drawTree(e.target.value);
        $('#cur-exp', el).onclick = () => $$('.chapter', tree).forEach(c => c.classList.add('open'));
        $('#cur-col', el).onclick = () => $$('.chapter', tree).forEach(c => c.classList.remove('open'));
        $$('[data-s]', el).forEach(b => b.onclick = () => { subject = b.dataset.s; if (st) Nav.go('curriculum', subject); else draw(); });
        $$('[data-g]', el).forEach(b => b.onclick = () => { grade = b.dataset.g; S().curGrade = grade; State.save(); subject = null; draw(); });
        const ex = $('#cur-export', el);
        if (ex) ex.onclick = () => { const rows = [['Grade', 'Subject', 'Chapter', 'Topic', 'Skill code', 'Skill']]; chapters.forEach(c => c.topics.forEach(t => t.skills.forEach(k => rows.push([grade, DB.subjects[subject].name, c.name, t.name, k.code, k.name])))); UI.download(`curriculum-${grade}-${subject}.csv`, rows.map(r => r.map(x => `"${x}"`).join(',')).join('\n')); toast('Curriculum mapping exported'); };
        const add = $('#cur-add', el);
        if (add) add.onclick = () => modal({ title: 'Add chapter', icon: 'book', body: `<div class="field"><label>Chapter name</label><input class="input" name="name" placeholder="e.g. Playing with Numbers"></div><div class="field"><label>Topics (one per line)</label><textarea class="textarea" name="topics" placeholder="Introduction\nApplications"></textarea></div><div class="field"><label>Linked learning outcome</label><input class="input" name="lo" placeholder="e.g. M8.LO6"></div>`, okText: 'Add chapter', onOk: m => {
          const d = formData(m); if (!d.name) { toast('Enter a chapter name', 'bad'); return false; }
          const no = chapters.length + 1; const tps = (d.topics || 'Introduction').split('\n').filter(Boolean);
          chapters.push({ id: grade + subject + no, no, name: d.name, skillCount: tps.length, topics: tps.map((t, i) => ({ id: 'n' + i, name: t, skills: [{ id: 'gen-new-' + no + '-' + i, name: 'Understand ' + t.toLowerCase(), code: 'NEW.' + no + '.' + (i + 1), subject, grade, chapter: d.name }] })) });
          toast('Chapter added to ' + DB.subjects[subject].name); draw();
        } });
      }
      draw();
    }
  });

  /* ============================ Courses ============================ */
  Nav.register('courses', {
    title: 'Courses',
    render(el, param, role) {
      if (param) return courseDetail(el, param, role);
      const st = role === 'student' ? App.student() : null;
      let list = DB.courses;
      if (st) list = list.filter(c => c.classes.includes(st.classId) || c.grade === st.grade);
      if (role === 'teacher') list = list.filter(c => c.teacher === App.teacher().id).concat(list.filter(c => c.teacher !== App.teacher().id));
      el.innerHTML = pageHead(st ? 'My Courses' : 'Courses', st ? 'Your enrolled core and enrichment courses' : 'Course catalogue across grades: core curriculum and enrichment programmes', role === 'admin' || role === 'teacher' ? `<button class="btn primary" id="crs-new">${icon('plus', 'sm')} New course</button>` : '') + `
        <div class="toolbar"><div class="chips" id="crs-f">${['All', 'Core', 'Enrichment'].map((c, i) => `<button class="chip ${i === 0 ? 'active' : ''}" data-c="${c}">${c}</button>`).join('')}</div></div>
        <div class="grid g3" id="crs-grid"></div>`;
      const draw = f => {
        $('#crs-grid', el).innerHTML = list.filter(c => f === 'All' || c.type === f).map(c => { const t = DB.teacherById[c.teacher]; const s = DB.subjects[c.subject]; return `<div class="card hover pad0" data-go="courses:${c.id}" style="overflow:hidden">
          <div style="height:92px;background:linear-gradient(135deg,${s.color},${UI.alpha(s.color, .55)});position:relative;padding:16px;color:#fff"><span class="badge" style="background:rgba(255,255,255,.25);color:#fff;border:0">${c.type}</span><div style="position:absolute;right:16px;bottom:8px;font-size:44px;opacity:.9">${s.emoji}</div></div>
          <div style="padding:16px 18px"><h3>${esc(c.title)}</h3><p class="subtle" style="margin:6px 0 12px;min-height:38px">${esc(c.desc.slice(0, 92))}…</p>
          <div class="row" style="margin-bottom:10px">${avatar(t.name, 'sm')}<span class="muted" style="font-size:12.5px">${esc(t.full)}</span><span class="grow"></span><span class="subtle">${c.lessons} lessons</span></div>
          <div class="row"><div class="grow">${bar(c.progress, s.color, 'thin')}</div><b style="font-size:12.5px">${c.progress}%</b></div></div></div>`; }).join('');
      };
      draw('All');
      $('#crs-f', el).onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; $$('.chip', $('#crs-f', el)).forEach(x => x.classList.toggle('active', x === b)); draw(b.dataset.c); };
      const nb = $('#crs-new', el);
      if (nb) nb.onclick = () => modal({ title: 'Create course', icon: 'book', body: `<div class="form-grid"><div class="field full"><label>Course title</label><input class="input" name="title" placeholder="e.g. Spoken English Lab"></div><div class="field"><label>Subject</label><select class="select" name="subject">${opts(Object.values(DB.subjects).map(s => [s.id, s.name]))}</select></div><div class="field"><label>Grade</label><select class="select" name="grade">${opts(DB.grades.map(g => [g.id, g.label]), 'VIII')}</select></div><div class="field"><label>Type</label><select class="select" name="type">${opts(['Core', 'Enrichment'])}</select></div><div class="field"><label>Teacher</label><select class="select" name="teacher">${opts(DB.teachers.map(t => [t.id, t.full]), role === 'teacher' ? App.teacher().id : '')}</select></div><div class="field full"><label>Description</label><textarea class="textarea" name="desc"></textarea></div></div>`, okText: 'Create course', onOk: m => {
        const d = formData(m); if (!d.title) { toast('Add a course title', 'bad'); return false; }
        DB.courses.unshift({ id: 'C-' + Date.now().toString(36), title: d.title, subject: d.subject, grade: d.grade, teacher: d.teacher, classes: [d.grade + '-A'], progress: 0, lessons: 0, resources: 0, type: d.type, desc: d.desc || 'New course created in the demo.' });
        toast('Course created'); Nav.route();
      } });
    }
  });

  function courseDetail(el, id, role) {
    const c = DB.courses.find(x => x.id === id);
    if (!c) { el.innerHTML = UI.empty('alert', 'Course not found'); return; }
    const t = DB.teacherById[c.teacher]; const s = DB.subjects[c.subject];
    const gradeId = DB.gradeById[c.grade] ? c.grade : 'VIII';
    const chapters = DB.curriculum(gradeId, c.subject);
    const enrolled = DB.students.filter(x => c.classes.includes(x.classId));
    const doneUpTo = Math.round(chapters.length * c.progress / 100);
    el.innerHTML = pageHead(esc(c.title), esc(c.desc), `<button class="btn" data-go="library">${icon('book', 'sm')} Textbook</button><button class="btn primary" data-go="${role === 'student' ? 'practice' : 'lesson-builder'}">${icon(role === 'student' ? 'play' : 'edit', 'sm')} ${role === 'student' ? 'Continue learning' : 'Add lesson'}</button>`, [['Courses', 'courses'], [c.title]]) + `
      <div class="kpi-row">${stat({ icon: 'trending', tint: 'indigo', label: 'Syllabus covered', value: c.progress + '%', sub: doneUpTo + ' of ' + chapters.length + ' units' })}${stat({ icon: 'play', tint: 'teal', label: 'Lessons', value: c.lessons, sub: 'Videos, notes & activities' })}${stat({ icon: 'database', tint: 'amber', label: 'Resources', value: c.resources, sub: 'Worksheets, PDFs, links' })}${stat({ icon: 'users', tint: 'pink', label: 'Enrolled', value: enrolled.length, sub: c.classes.join(', ') })}</div>
      <div class="grid g-2-1 mt">
        <div class="card"><div id="crs-tabs"></div><div id="crs-body"></div></div>
        <div class="card"><div class="card-head"><h3>Instructor</h3></div><div class="row">${avatar(t.name, 'lg')}<div><b>${esc(t.full)}</b><div class="subtle">${esc(t.qual)}</div><div class="subtle">${t.exp} years experience</div></div></div>
          <div class="divider"></div><dl class="kv"><dt>Subject</dt><dd>${subjectChip(c.subject)}</dd><dt>Grade</dt><dd>${esc(c.grade)}</dd><dt>Type</dt><dd>${c.type}</dd><dt>Schedule</dt><dd>6 periods / week</dd></dl>
          ${role !== 'student' ? '' : `<div class="divider"></div><div class="li-title">My progress</div>${bar(Math.min(100, c.progress + 8), s.color)}<div class="subtle" style="margin-top:4px">${Math.min(100, c.progress + 8)}% complete · ahead of class pace</div>`}
        </div>
      </div>`;
    const body = $('#crs-body', el);
    const views = {
      units: () => `<div class="list">${chapters.map((ch, i) => `<div class="li clickable" data-u="${i}"><div class="ch-no">${ch.no}</div><div class="grow"><div class="li-title">${esc(ch.name)}</div><div class="li-sub">${ch.topics.length} topics · ${2 + (i % 3)} lessons · ${ch.skillCount} skills</div></div>${status(i < doneUpTo ? 'Completed' : i === doneUpTo ? 'Open' : 'Upcoming')}</div>`).join('')}</div>`,
      resources: () => `<div class="list">${[['file', 'Chapter notes (PDF)', '1.2 MB'], ['video', 'Concept video: introduction', '12 min'], ['clipboard', 'Practice worksheet set A', '10 questions'], ['cube', 'Interactive 3D model', 'Learning Centre'], ['flask', 'Virtual lab activity', 'Learning Centre'], ['file', 'Previous year questions', '24 questions']].map(r => `<div class="li"><div class="li-ic tint-indigo">${icon(r[0], 'sm')}</div><div class="grow"><div class="li-title">${r[1]}</div><div class="li-sub">${r[2]}</div></div><button class="btn sm" data-res="${r[1]}">${icon(r[0] === 'cube' || r[0] === 'flask' ? 'external' : 'download', 'sm')} ${r[0] === 'cube' || r[0] === 'flask' ? 'Open' : 'Download'}</button></div>`).join('')}</div>`,
      students: () => `<div class="list">${enrolled.slice(0, 12).map(x => `<div class="li clickable" data-go="students:${x.id}">${avatar(x.name, 'sm')}<div class="grow"><div class="li-title">${esc(x.name)}</div><div class="li-sub">${x.classId}</div></div><div style="width:140px">${bar(App.pct(x, c.subject) || 60, null, 'thin')}</div><b style="width:44px;text-align:right">${App.pct(x, c.subject) || '—'}%</b></div>`).join('')}</div><p class="subtle mt">Showing 12 of ${enrolled.length} students</p>`
    };
    const tabList = [{ id: 'units', label: 'Units & lessons' }, { id: 'resources', label: 'Resources' }];
    if (role !== 'student') tabList.push({ id: 'students', label: 'Students', count: enrolled.length });
    const show = v => {
      body.innerHTML = views[v]();
      $$('[data-u]', body).forEach(u => u.onclick = () => Nav.go('curriculum', role === 'student' ? c.subject : undefined));
      $$('[data-res]', body).forEach(b => b.onclick = () => { const n = b.dataset.res; if (/3D/.test(n)) Nav.go('learn3d'); else if (/lab/.test(n)) Nav.go('labs'); else toast('Downloaded “' + n + '” (sample file)'); });
    };
    UI.tabs($('#crs-tabs', el), tabList, 'units', show);
    show('units');
  }

  /* ============================ Timetable ============================ */
  // The demo's school day (DB.school.today) with the computer's real time, so the running period moves during a demo
  const SLOTS = DB.periods.map(p => { const [from, to] = p.time.split(' – ').map(t => { const [h, m] = t.split(':'); return h * 60 + +m; }); return { no: p.no, from, to }; });
  const TODAY_NAME = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(DB.school.today + 'T00:00').getDay()];
  const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  Nav.register('timetable', {
    title: 'Timetable',
    render(el, param, role) {
      const st = role === 'student' || role === 'parent' ? App.student() : null;
      const t = role === 'teacher' ? App.teacher() : null;
      let mode = t && !param ? 'mine' : 'class';
      let cls = param && DB.timetables[param] ? param : st ? st.classId : t ? t.classTeacher : 'VIII-A';
      let shown = '', mine = {};
      const editable = role === 'admin' || role === 'teacher';
      const cellFor = (classId, day, i) => ERP.row(classId, day)[i];
      const short = id => { const x = DB.teacherById[id]; return x ? x.title + ' ' + x.name.split(' ')[1] : ''; };
      // This week's lesson in a cell, with who is on leave and who covers it. null when the period is free.
      function lessonAt(day, p) {
        if (mode !== 'mine') return ERPHR.lessonInfo(cls, day, p);
        if (!mine[day]) mine[day] = ERPHR.teacherDay(t.id, day);
        return mine[day].find(x => x.p === p) || null;
      }
      function draw() {
        const classes = role === 'admin' ? DB.sections.map(s => s.id) : t ? t.classes : [cls];
        const slots = DB.periods;
        let pi; mine = {};
        const rows = DB.days.map(d => {
          pi = -1;
          return `<tr><td class="tt-day" data-day="${d}">${d}</td>${slots.map((p, si) => {
            if (typeof p.no !== 'number') return `<td><div class="tt-break" data-slot="${d}${si}">${p.no}</div></td>`;
            pi++;
            const c = lessonAt(d, pi); if (!c) return `<td data-slot="${d}${si}"></td>`;
            const sj = DB.subjects[c.subject], name = sj ? sj.short : c.subject, col = sj ? sj.color : '#64748B', open = c.away && !c.cover;
            const label = mode === 'mine' ? 'Class ' + c.sec : name;
            const sub = mode === 'mine' ? name + (c.covering ? ' · cover for ' + short(c.teacher) : c.away ? ' · you are on leave' : '') : c.cover ? short(c.cover) + ' covers ' + short(c.teacher) : short(c.teacher) || 'Activity';
            return `<td><div class="tt-cell" data-slot="${d}${si}" data-d="${d}" data-p="${pi}" style="background:${UI.alpha(col, .1)};border-color:${open ? 'var(--bad)' : UI.alpha(col, .25)}"><b style="color:${col}">${esc(label)}</b><span>${esc(sub)}${open && mode !== 'mine' ? ' · <b style="color:var(--bad)">on leave</b>' : ''}</span></div></td>`;
          }).join('')}</tr>`;
        }).join('');
        el.innerHTML = pageHead(st ? 'Class Timetable' : 'Timetables', st ? `Weekly timetable for ${st.classId} · Room ${DB.sections.find(s => s.id === st.classId).room}` : 'Weekly period allocation · 8 periods, Monday to Saturday', `${t ? `<div class="seg"><button data-m="mine" class="${mode === 'mine' ? 'active' : ''}">My timetable</button><button data-m="class" class="${mode === 'class' ? 'active' : ''}">Class timetable</button></div>` : ''}${!st && mode === 'class' ? `<select class="select sm" id="tt-cls" style="width:auto">${opts(classes, cls)}</select>` : ''}<button class="btn" id="tt-print">${icon('print', 'sm')} Print</button>`) +
          (role === 'admin' ? awayNote() : '') +
          '<div class="callout info mb" id="tt-now" role="status"></div>' +
          `<div class="card" id="tt-box" style="overflow-x:auto"><table class="tt"><thead><tr><th></th>${slots.map(p => `<th>${typeof p.no === 'number' ? 'P' + p.no : p.no}<small>${p.time}</small></th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
          <div class="legend">${DB.gradeSubjects(cls.split('-')[0]).map(s => `<span><i style="background:${DB.subjects[s].color}"></i>${DB.subjects[s].name}</span>`).join('')}<span><i style="background:#64748B"></i>Activities (Library, Games, Art, Music, Yoga)</span></div>`;
        shown = ''; showNow();
        $$('[data-m]', el).forEach(b => b.onclick = () => { mode = b.dataset.m; draw(); });
        const sel = $('#tt-cls', el); if (sel) sel.onchange = () => { cls = sel.value; draw(); };
        $('#tt-print', el).onclick = () => window.print();
        $$('.tt-cell', el).forEach(c => c.onclick = () => {
          const d = c.dataset.d, p = +c.dataset.p;
          if (mode === 'mine') { toast('Switch to Class timetable to edit a period', 'info'); return; }
          const cur = cellFor(cls, d, p), info = lessonAt(d, p);
          if (!editable) { const te = cur.teacher && DB.teacherById[cur.teacher]; modal({ title: `${d} · Period ${p + 1}`, icon: 'clock', body: `<dl class="kv"><dt>Subject</dt><dd>${DB.subjects[cur.subject] ? DB.subjects[cur.subject].name : cur.subject}</dd><dt>Teacher</dt><dd>${te ? esc(te.full) : '—'}${info.away ? ` <span class="badge warn">On leave</span>` : ''}</dd>${info.cover ? `<dt>Covered by</dt><dd>${esc(DB.teacherById[info.cover].full)}</dd>` : ''}<dt>Time</dt><dd>${DB.periods.filter(x => typeof x.no === 'number')[p].time}</dd><dt>Room</dt><dd>${DB.sections.find(s => s.id === cls).room}</dd></dl>`, foot: '<button class="btn primary" data-close>Close</button>' }); return; }
          const subjects = DB.gradeSubjects(cls.split('-')[0]).concat(['Library', 'Games', 'Art', 'Music', 'Yoga']);
          modal({ title: `Edit ${cls} · ${d} P${p + 1}`, icon: 'calendar', body: `<div class="field"><label>Subject / activity</label><select class="select" name="subject">${opts(subjects.map(s => [s, DB.subjects[s] ? DB.subjects[s].name : s]), cur.subject)}</select></div><div class="field"><label>Teacher ${cur.teacher && info.away ? '<span class="badge bad">Current teacher on leave</span>' : ''}</label><select class="select" name="teacher"><option value="">— None —</option>${opts(DB.teachers.filter(x => x.status === 'Active').map(x => [x.id, x.full + ' · ' + DB.subjects[x.subject].short]), cur.teacher)}</select></div><div class="callout info">${icon('info')}<span>Conflicts are checked against the teacher's other classes in this period.</span></div>`, okText: 'Save period', onOk: m => {
            const v = formData(m);
            const clash = v.teacher && DB.sections.some(s => s.id !== cls && (cellFor(s.id, d, p) || {}).teacher === v.teacher);
            (S().timetableEdits[cls] = S().timetableEdits[cls] || {})[d + p] = { subject: v.subject, teacher: v.teacher || null, sub: cur.teacher !== v.teacher };
            if (v.teacher && v.teacher !== cur.teacher && !(t && t.id === v.teacher)) Flow.teacher(v.teacher, { icon: 'calendar', type: 'Timetable', title: `You now take ${cls} on ${d}, period ${p + 1}`, link: 'timetable' });
            State.save(); draw();
            toast(clash ? 'Saved, but the teacher has another class in this period' : 'Timetable updated', clash ? 'info' : 'good');
          } });
        });
      }

      // The teachers away today, for the campus office
      function awayNote() {
        const away = ERP.absentTeachers(), open = ERPHR.gaps(DB.school.today).filter(g => !(ERPHR.lessonInfo(g.sec, 'Mon', g.p) || {}).cover).length;
        return away.length ? `<div class="callout ${open ? 'warn' : 'good'} mb">${icon(open ? 'alert' : 'check-circle')}<div class="grow"><b>${away.map(s => esc(DB.teacherById[s.teacherId].full)).join(', ')} ${away.length > 1 ? 'are' : 'is'} away today.</b> ${open ? `${open} period${open > 1 ? 's have' : ' has'} no cover. They are marked in red.` : 'Every period is covered.'}</div><button class="btn sm" data-go="substitutions">Arrange cover</button></div>` : '';
      }

      /* ---- The lesson running now ---- */
      const teaching = SLOTS.filter(s => typeof s.no === 'number');
      function lesson(day, s) { // null when the class has no lesson in that slot
        const c = typeof s.no === 'number' ? lessonAt(day, teaching.indexOf(s)) : null; if (!c || mode === 'mine' && c.away && !c.covering) return null;
        const name = esc(DB.subjects[c.subject] ? DB.subjects[c.subject].name : c.subject), who = short(c.away && c.cover || c.teacher);
        return mode === 'mine' ? `${name}, Class ${c.sec}, Room ${(DB.sections.find(x => x.id === c.sec) || {}).room}${c.covering ? ' (cover)' : ''}` : name + (who ? ' with ' + esc(who) + (c.cover ? ' (cover)' : '') : '');
      }
      function showNow() {
        const d = new Date(), min = d.getHours() * 60 + d.getMinutes(), day = TODAY_NAME;
        const has = DB.days.includes(day) ? SLOTS.filter(s => lesson(day, s)) : [], end = has.length ? has[has.length - 1].to : 0;
        const at = min < end ? SLOTS.findIndex(s => min >= s.from && min < s.to) : -1, s = SLOTS[at];
        const next = has.find(x => x.from > min), then = next ? ` Next: <b>${lesson(day, next)}</b> at ${hhmm(next.from)}.` : '';
        let text;
        if (s) {
          const l = lesson(day, s);
          text = `<b>Now: ${l || (typeof s.no === 'number' ? 'Free period' : s.no)}</b>${l ? ' · Period ' + s.no : ''} · ends at ${hhmm(s.to)} (${s.to - min} min left).${then || ' This is the last class today.'}`;
        } else if (next) text = `School has not started yet.${then}`;
        else {
          const nd = DB.days[(DB.days.indexOf(day) + 1) % DB.days.length], f = SLOTS.find(x => lesson(nd, x));
          text = `${has.length ? 'Classes are over for today.' : 'There are no classes today.'}${f ? ` Next: <b>${lesson(nd, f)}</b> on ${nd} at ${hhmm(f.from)}.` : ''}`;
        }
        if (text === shown) return;
        shown = text; $('#tt-now', el).innerHTML = icon('clock') + `<span>${text}</span>`;
        $$('.tt-now', el).forEach(x => { x.classList.remove('tt-now'); x.removeAttribute('aria-current'); });
        $$('[data-day]', el).forEach(x => x.classList.toggle('tt-today', x.dataset.day === day));
        const cell = s && $(`[data-slot="${day}${at}"]`, el);
        if (cell) { cell.classList.add('tt-now'); cell.setAttribute('aria-current', 'time'); }
      }
      draw(); el.live = App.whenIdle(draw);
      const live = $('.tt-now', el), box = $('#tt-box', el);
      if (live && box.scrollWidth > box.clientWidth) box.scrollLeft = live.getBoundingClientRect().left - box.getBoundingClientRect().left - 80; // small screens: bring it into view
      const timer = setInterval(showNow, 5000);
      return () => clearInterval(timer);
    }
  });
})();
