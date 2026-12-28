/* =========================================================================
   Classroom Management: Assignments, Assessments & Quizzes, Question Bank,
   Gradebook (teacher) / Marks & Report Card (student, parent)
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, avatar, fmtDate, daysUntil, bar, ring, stat, subIcon, subjectChip, status, chart, scalesY, PALETTE, modal, toast, opts, formData, pageHead, confirmBox, confetti, drawer } = UI;
  const S = () => State.get();

  function dueText(iso) { const d = daysUntil(iso); return d < 0 ? `<span class="down">${-d}d overdue</span>` : d === 0 ? '<span class="down">Due today</span>' : d === 1 ? 'Due tomorrow' : `Due in ${d} days`; }

  /* ============================ Assignments ============================ */
  const questionsOf = a => (a.questions || []).map(id => DB.questionBank.concat(S().qbAdded).find(q => q.id === id)).filter(Boolean);
  const qRight = (q, v) => q.options && q.options.length ? v != null && +v === q.answer : null; // null: marked by the teacher
  const handedIn = s => s.status === 'Submitted' || s.status === 'Late' || s.status === 'Graded';
  // The student's answers, with right and wrong shown once the work is graded or to the teacher
  function answersHTML(a, s, marks) {
    const qs = questionsOf(a); if (!qs.length || !s.qa) return '';
    return `<div class="list mb">${qs.map((q, i) => { const v = s.qa[q.id], ok = qRight(q, v), has = v != null && v !== '', said = !has ? 'Not answered' : ok == null ? v : q.options[+v]; return `<div class="li" style="align-items:flex-start"><div class="li-ic ${!marks || ok == null ? 'tint-indigo' : ok ? 'tint-good' : 'tint-bad'}">${!marks || ok == null ? i + 1 : icon(ok ? 'check' : 'x', 'sm')}</div><div class="grow"><div class="li-title">${esc(q.q)}</div><div class="li-sub">${marks ? 'Answer given' : 'Your answer'}: ${esc(said)}${marks && ok === false ? ` · Correct: <b>${esc(q.options[q.answer])}</b>` : ''}</div></div></div>`; }).join('')}</div>`;
  }
  const FILE_MAX = 400 * 1024; // files up to this size are kept in the browser so that the teacher can open them
  const readFile = file => new Promise(ok => { if (!file || file.size > FILE_MAX) return ok(null); const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ok(null); r.readAsDataURL(file); });
  const fileHTML = s => !s.file ? '' : s.fileData ? `<a class="link" href="${esc(s.fileData)}" download="${esc(s.file)}">📎 ${esc(s.file)}</a>` : `📎 ${esc(s.file)}`;
  Nav.register('assignments', {
    title: 'Assignments',
    render(el, param, role) {
      if (role === 'teacher') return teacherAssignments(el, param);
      return studentAssignments(el, param, role);
    }
  });

  function studentAssignments(el, param, role) {
    const st = App.student();
    const parent = role === 'parent';
    let tab = 'pending';
    function rows() { return App.assignmentsFor(st).map(a => ({ a, s: App.getSub(a.id, st.id) })); }
    function draw() {
      const all = rows();
      const groups = { pending: all.filter(x => x.s.status === 'Pending' || x.s.status === 'Missing'), submitted: all.filter(x => x.s.status === 'Submitted' || x.s.status === 'Late'), graded: all.filter(x => x.s.status === 'Graded') };
      const graded = groups.graded;
      const avg = graded.length ? Math.round(graded.reduce((t, x) => t + x.s.score / x.a.points * 100, 0) / graded.length) : 0;
      el.innerHTML = pageHead(parent ? `${esc(App.firstName(st.name))}'s Assignments` : (App.isKid() ? '📝 My Homework' : 'Assignments'), parent ? `${st.classId} · Track homework, projects and submissions` : 'Submit your work and view teacher feedback.') + `
        <div class="kpi-row mb">${stat({ icon: 'clock', tint: 'amber', label: 'Pending', value: groups.pending.length })}${stat({ icon: 'upload', tint: 'indigo', label: 'Submitted', value: groups.submitted.length })}${stat({ icon: 'check-circle', tint: 'teal', label: 'Graded', value: graded.length })}${stat({ icon: 'award', tint: 'pink', label: 'Average score', value: avg + '%' })}</div>
        <div id="atabs"></div><div class="grid g2" id="alist"></div>`;
      UI.tabs($('#atabs', el), [{ id: 'pending', label: 'To do', count: groups.pending.length }, { id: 'submitted', label: 'Submitted', count: groups.submitted.length }, { id: 'graded', label: 'Graded', count: graded.length }], tab, t => { tab = t; list(); });
      function list() {
        const L = groups[tab];
        $('#alist', el).innerHTML = L.length ? L.map(x => `<div class="card hover" data-a="${x.a.id}"><div class="row">${subIcon(x.a.subject, 40)}<div class="grow"><div class="li-title">${esc(x.a.title)}</div><div class="li-sub">${DB.subjects[x.a.subject].name} · ${esc(x.a.type)} · ${DB.teacherById[x.a.teacher].full}</div></div>${status(x.s.status)}</div><p class="muted" style="font-size:13px;margin:10px 0">${esc(x.a.instructions.slice(0, 110))}${x.a.instructions.length > 110 ? '…' : ''}</p><div class="row between subtle"><span>${icon('calendar', 'sm')} ${fmtDate(x.a.due)} · ${x.s.status === 'Missing' ? '<span class="down">Not handed in</span>' : x.s.status === 'Pending' ? dueText(x.a.due) : x.s.submittedOn ? 'Submitted ' + fmtDate(x.s.submittedOn, 'short') : ''}</span><b style="color:var(--text)">${x.s.score != null ? x.s.score + ' / ' : ''}${x.a.points} pts</b></div></div>`).join('') : `<div class="span2">${UI.empty('check-circle', tab === 'pending' ? 'All caught up! 🎉' : 'Nothing here yet')}</div>`;
        $$('[data-a]', el).forEach(c => c.onclick = () => open(c.dataset.a));
      }
      list();
    }
    function open(id) {
      const a = App.assignments().find(x => x.id === id); if (!a) return;
      const s = App.getSub(a.id, st.id);
      const t = DB.teacherById[a.teacher];
      const open1 = a.status === 'Open', first = s.status === 'Pending' || s.status === 'Missing', waiting = s.status === 'Submitted' || s.status === 'Late';
      const canSubmit = !parent && open1 && (first || waiting), qs = questionsOf(a), skill = a.skill && DB.findSkill(a.skill), sc = skill ? App.skillScore(skill.id, st) || 0 : 0;
      modal({ title: esc(a.title), icon: 'clipboard', size: 'wide', body: `
        <div class="row wrap mb">${subjectChip(a.subject)}<span class="badge">${esc(a.type)}</span><span class="badge">${a.points} points</span>${status(s.status)}<span class="grow"></span><span class="subtle">${icon('calendar', 'sm')} Due ${fmtDate(a.due)} · ${dueText(a.due)}</span></div>
        <dl class="kv mb"><dt>Teacher</dt><dd>${esc(t.full)}</dd><dt>Chapter</dt><dd>${esc(a.chapter)}</dd><dt>Assigned</dt><dd>${fmtDate(a.assigned)} · ${esc(a.target)}</dd></dl>
        <div class="callout info mb">${icon('info')}<div><b>Instructions</b><br>${esc(a.instructions)}</div></div>
        ${s.status === 'Graded' ? `<div class="callout good">${icon('award')}<div><b>Score: ${s.score} / ${a.points}</b> (${Math.round(s.score / a.points * 100)}%)${s.feedback ? `<br>Teacher feedback: “${esc(s.feedback)}”` : ''}</div></div>${answersHTML(a, s, true) && `<h3 class="mt" style="margin-bottom:6px">Answers</h3>${answersHTML(a, s, true)}`}` : ''}
        ${s.status === 'Submitted' || s.status === 'Late' ? `<div class="callout info">${icon('check-circle')}<div>Submitted on ${fmtDate(s.submittedOn)}${s.answer ? `<br><i>“${esc(s.answer.slice(0, 200))}”</i>` : ''}${s.file ? '<br>' + fileHTML(s) : ''}<br>${parent ? 'Waiting for the teacher to grade it.' : `Waiting for your teacher to grade it.${canSubmit ? ' You can change your work until then.' : ''}`}</div></div>${parent ? `<div class="mt">${answersHTML(a, s)}</div>` : ''}` : ''}
        ${first && !open1 ? `<div class="callout warn">${icon('lock')}<div>${parent ? 'The teacher has closed this work and it was not handed in.' : 'Your teacher has closed this work, so it can no longer be handed in.'}</div></div>` : ''}
        ${a.lesson ? `<div class="row mb"><button class="btn primary" data-lesson>${icon('play', 'sm')} Open the lesson</button></div>` : ''}
        ${skill ? `<div class="callout info mb">${icon('target')}<div class="grow"><b>${esc(skill.name)}</b><br>SmartScore now: ${sc}</div>${parent ? '' : `<button class="btn sm" data-go="practice:${skill.id}" data-close>${icon('play', 'sm')} Practise</button>`}</div>` : ''}
        ${first && parent && qs.length ? `<h3 style="margin-bottom:6px">Questions (${qs.length})</h3><ol class="muted" style="margin:0;padding-left:20px">${qs.map(q => `<li>${esc(q.q)}</li>`).join('')}</ol>` : ''}
        ${canSubmit ? `<div class="divider"></div><h3 style="margin-bottom:10px">${waiting ? 'Change your work' : 'Your work'}</h3>${qs.map((q, i) => { const v = (s.qa || {})[q.id]; return `<div class="field"><label>${i + 1}. ${esc(q.q)}</label>${q.options && q.options.length ? q.options.map((o, j) => `<label class="row" style="gap:8px;padding:4px 0;font-weight:400"><input type="radio" name="q_${q.id}" value="${j}" ${v != null && +v === j ? 'checked' : ''}> ${esc(o)}</label>`).join('') : `<textarea class="textarea" name="q_${q.id}" rows="2">${esc(v || '')}</textarea>`}</div>`; }).join('')}<div class="field"><label>${qs.length ? 'Notes (optional)' : 'Answer / notes'}</label><textarea class="textarea" name="answer" placeholder="Type your answer or describe your work…">${esc(s.answer || '')}</textarea></div><div class="field"><label>Attach file${s.file ? ' (replaces ' + esc(s.file) + ')' : ''}</label><input class="input" type="file" name="file" style="padding:7px"></div>` : ''}`,
        foot: canSubmit ? `<button class="btn" data-close>Cancel</button><button class="btn primary" data-ok>${icon('upload', 'sm')} ${waiting ? 'Save changes' : 'Submit assignment'}</button>` : `${parent ? `<button class="btn" data-go="messages" data-close>${icon('message', 'sm')} Message teacher</button>` : ''}<button class="btn primary" data-close>Close</button>`,
        onOpen: m => { const l = $('[data-lesson]', m); if (l) l.onclick = () => LessonTools.open(a.lesson); },
        onOk: m => {
          const ans = $('[name=answer]', m).value.trim(), f = $('[name=file]', m).files[0], qa = {};
          qs.forEach(q => { const x = q.options && q.options.length ? $(`[name="q_${q.id}"]:checked`, m) : $(`[name="q_${q.id}"]`, m); if (x && x.value.trim() !== '') qa[q.id] = x.value.trim(); });
          const left = qs.filter(q => qa[q.id] == null).length;
          if (qs.length ? left && !ans && !f && left === qs.length : !ans && !f && !s.file && !skill && !a.lesson) { toast(qs.length ? 'Answer at least one question' : 'Add an answer or attach a file', 'bad'); return false; }
          readFile(f).then(data => {
            if ((App.assignments().find(x => x.id === a.id) || {}).status !== 'Open' || App.getSub(a.id, st.id).status === 'Graded') { toast('Your teacher has already closed or graded this work', 'bad'); draw(); return; }
            const old = App.getSub(a.id, st.id), rec = { status: daysUntil(a.due) < 0 ? 'Late' : 'Submitted', submittedOn: DB.school.today, answer: ans || (skill ? `Practice done. SmartScore ${sc}.` : a.lesson ? 'Lesson completed.' : ''), qa, file: f ? f.name : old.file || '', fileData: f ? data : old.fileData || null };
            if (App.setSub(a.id, st.id, rec) === false && rec.fileData) { rec.fileData = null; App.setSub(a.id, st.id, rec); } // no room for the file: keep its name
            Flow.teacher(a.teacher, { icon: 'inbox', type: 'Submission', title: `${st.name} ${waiting ? 'changed their work' : 'handed in'}: ${a.title}`, link: 'assignments:' + a.id }); State.save();
            const saved = f && !App.getSub(a.id, st.id).fileData ? ' The file is too large for this demo, so your teacher sees its name only.' : '';
            if (first) App.addPoints(15); toast((first ? 'Assignment submitted! +15 points.' : 'Your changes are saved.') + saved + (left ? ` ${left} question${left > 1 ? 's' : ''} left blank.` : '')); if (first && App.isKid()) confetti();
            App.refreshChrome(); draw();
          });
        }
      });
    }
    el.live = App.whenIdle(draw);
    draw();
    if (param && param !== 'new') open(param);
  }

  function teacherAssignments(el, param) {
    const t = App.teacher();
    if (param && param !== 'new' && App.assignments().find(a => a.id === param)) return submissionsView(el, param);
    const mine = () => App.assignments().filter(a => a.teacher === t.id);
    el.innerHTML = pageHead('Assignments', 'Create, assign and grade work for classes, groups or individual students.', `<button class="btn primary" id="new-a">${icon('plus', 'sm')} Create assignment</button>`) + `<div class="kpi-row mb" id="a-kpi"></div><div id="a-tbl"></div>`;
    function kpis() {
      const m = mine(); const subs = m.flatMap(a => App.subsFor(a));
      $('#a-kpi', el).innerHTML = stat({ icon: 'clipboard', tint: 'indigo', label: 'Active assignments', value: m.filter(a => a.status === 'Open').length, sub: m.length + ' total this term' }) + stat({ icon: 'inbox', tint: 'amber', label: 'Awaiting grading', value: subs.filter(s => s.status === 'Submitted' || s.status === 'Late').length }) + stat({ icon: 'check-circle', tint: 'teal', label: 'Submission rate', value: Math.round(subs.filter(s => s.status !== 'Pending' && s.status !== 'Missing').length / Math.max(1, subs.length) * 100) + '%' }) + stat({ icon: 'alert', tint: 'pink', label: 'Missing', value: subs.filter(s => s.status === 'Missing').length });
    }
    kpis();
    const tbl = UI.dataTable($('#a-tbl', el), {
      rows: mine, placeholder: 'Search assignments…', sortKey: 3, sortDir: -1,
      filters: [{ label: 'All classes', options: t.classes, fn: (a, v) => a.classId === v }, { label: 'All statuses', options: ['Open', 'Closed'], fn: (a, v) => a.status === v }],
      cols: [
        { label: 'Assignment', key: 'title', render: a => `<div class="person">${subIcon(a.subject, 34)}<div><b>${esc(a.title)}</b><small>${esc(a.type)} · ${esc(a.target)}</small></div></div>` },
        { label: 'Class', key: 'classId' },
        { label: 'Points', key: 'points', cls: 'num' },
        { label: 'Due', key: 'due', render: a => fmtDate(a.due, 'short') },
        { label: 'Submissions', sort: a => App.subsFor(a).filter(s => s.status !== 'Pending').length, render: a => { const s = App.subsFor(a); const n = s.filter(x => x.status !== 'Pending' && x.status !== 'Missing').length; return `<div style="min-width:120px"><div class="subtle">${n} / ${s.length}</div>${bar(n / Math.max(1, s.length) * 100, null, 'thin')}</div>`; } },
        { label: 'Status', key: 'status', render: a => status(a.status) },
        { label: '', sort: false, render: a => `<button class="btn sm" data-view="${a.id}">Grade ${icon('arrow-right', 'sm')}</button>` }
      ],
      onRow: a => Nav.go('assignments', a.id),
      afterDraw: root => $$('[data-view]', root).forEach(b => b.onclick = () => Nav.go('assignments', b.dataset.view))
    });
    $('#new-a', el).onclick = () => createAssignment(() => { tbl.redraw(); kpis(); });
    el.live = App.whenIdle(() => { tbl.redraw(); kpis(); });
    if (param === 'new') createAssignment(() => { tbl.redraw(); kpis(); });
  }

  function createAssignment(done) {
    const t = App.teacher();
    const inSubject = m => $('[name=subject]', m).value, gradeOf = m => $('#ca-cls', m).value.split('-')[0];
    const bankFor = (sub, g) => DB.questionBank.concat(S().qbAdded).filter(q => q.subject === sub).sort((a, b) => (b.grade === g) - (a.grade === g)).slice(0, 14);
    modal({ title: 'Create assignment', icon: 'clipboard', size: 'wide', okText: 'Assign', body: `
      <div class="form-grid">
        <div class="field full"><label>Title</label><input class="input" name="title" placeholder="e.g. Comparing Quantities: Discount Problems"></div>
        <div class="field"><label>Class</label><select class="select" name="classId" id="ca-cls">${opts(t.classes, t.classTeacher)}</select></div>
        <div class="field"><label>Subject</label><select class="select" name="subject" id="ca-sub">${opts(t.subjects.map(s => [s, DB.subjects[s].name]))}</select></div>
        <div class="field"><label>Assign to</label><select class="select" name="target" id="ca-tg">${opts(['Whole class', 'Group: Needs Support', 'Group: Advanced Learners', 'Individual students'])}</select></div>
        <div class="field"><label>Type</label><select class="select" name="type">${opts(['Worksheet', 'Project', 'Writing', 'Coding', 'Activity', 'Quiz'])}</select></div>
        <div class="field full hidden" id="ca-ind"><label>Select students</label><div id="ca-students" style="max-height:150px;overflow:auto;border:1px solid var(--border);border-radius:10px;padding:8px;display:grid;grid-template-columns:1fr 1fr;gap:4px"></div></div>
        <div class="field"><label>Due date</label><input class="input" type="date" name="due" value="2026-12-21" min="${DB.school.today}"></div>
        <div class="field"><label>Points</label><input class="input" type="number" name="points" value="20" min="1"></div>
        <div class="field full"><label>Chapter</label><select class="select" name="chapter" id="ca-ch"></select></div>
        <div class="field full"><label>Instructions</label><textarea class="textarea" name="instructions" placeholder="Describe the task…"></textarea></div>
        <div class="field full"><label>Attach questions from the question bank (optional)</label><div id="ca-qs" style="max-height:160px;overflow:auto;border:1px solid var(--border);border-radius:10px;padding:6px"></div></div>
      </div>`,
      onOpen: m => {
        const fillStudents = () => { $('#ca-students', m).innerHTML = App.classStudents($('#ca-cls', m).value).map(s => `<label class="row" style="font-size:13px;gap:6px"><input type="checkbox" name="students" value="${s.id}">${esc(s.name)}</label>`).join(''); };
        $('#ca-tg', m).onchange = e => { $('#ca-ind', m).classList.toggle('hidden', e.target.value !== 'Individual students'); fillStudents(); };
        const fillWork = () => {
          const g = gradeOf(m), sub = inSubject(m), ch = DB.curriculum(g, sub) || [];
          $('#ca-ch', m).innerHTML = opts(ch.length ? ch.map(c => c.name) : ['General']);
          $('#ca-qs', m).innerHTML = bankFor(sub, g).map(q => `<label class="row" style="padding:5px 6px;font-size:13px;gap:8px"><input type="checkbox" name="qs" value="${q.id}"><span class="skill-code">${q.id}</span><span class="grow">${esc(q.q.slice(0, 80))}</span><span class="badge">Class ${q.grade}</span><span class="badge">${q.difficulty}</span></label>`).join('') || '<p class="subtle" style="margin:6px">No questions for this subject yet.</p>';
        };
        $('#ca-cls', m).onchange = () => { fillStudents(); fillWork(); }; $('#ca-sub', m).onchange = fillWork; fillWork();
      },
      onOk: m => {
        const d = formData(m);
        if (!d.title) { toast('Please add a title', 'bad'); return false; }
        if (d.target === 'Individual students' && !(d.students || []).length) { toast('Select at least one student', 'bad'); return false; }
        if (!d.due || d.due < DB.school.today) { toast('Choose a due date from today onwards', 'bad'); return false; }
        if (!d.instructions && !(d.qs || []).length) { toast('Write the instructions or attach questions', 'bad'); return false; }
        const a = { title: d.title, subject: d.subject, classId: d.classId, teacher: t.id, chapter: d.chapter, due: d.due, points: +d.points || 10, type: d.type, target: d.target === 'Individual students' ? d.students.length + ' students' : d.target, instructions: d.instructions || 'Answer the attached questions.', questions: d.qs || [] };
        if (d.target === 'Individual students') a.students = d.students;
        else if (d.target.startsWith('Group')) { const roster = App.classStudents(d.classId).slice().sort((x, y) => App.pct(x, d.subject) - App.pct(y, d.subject)); a.students = (d.target.includes('Support') ? roster.slice(0, 8) : roster.slice(-8)).map(s => s.id); }
        Flow.assign(a);
        toast(`“${a.title}” given to ${a.classId} (${a.target}). ${Flow.roster(a).length} students and their parents have been told.`);
        done && done();
      }
    });
  }

  function submissionsView(el, id) {
    let a, filter = 'All'; const drafts = {}; // marks typed but not returned yet survive a refresh
    function draw() {
      a = App.assignments().find(x => x.id === id);
      const subs = App.subsFor(a);
      const cnt = k => subs.filter(s => s.status === k).length;
      const graded = subs.filter(s => s.status === 'Graded');
      el.innerHTML = pageHead(esc(a.title), `${a.classId} · ${DB.subjects[a.subject].name} · Due ${fmtDate(a.due)} · ${a.points} points · ${esc(a.target)}`, `<button class="btn" id="remind">${icon('bell', 'sm')} Remind pending</button><button class="btn" id="close-a">${a.status === 'Open' ? icon('lock', 'sm') + ' Close' : icon('refresh', 'sm') + ' Reopen'}</button><button class="btn primary" id="export">${icon('download', 'sm')} Export</button>`, [['Assignments', 'assignments'], [a.title]]) + `
        <div class="grid g-2-1 mb">
          <div class="card"><div class="callout info">${icon('info')}<span>${esc(a.instructions)}</span></div><div class="row wrap mt">${['All', 'Submitted', 'Late', 'Graded', 'Pending', 'Missing'].map(f => `<button class="chip ${f === filter ? 'active' : ''}" data-f="${f}">${f} ${f === 'All' ? subs.length : cnt(f)}</button>`).join('')}</div></div>
          <div class="card"><div class="row"><div style="width:140px;height:140px"><canvas id="sub-ch"></canvas></div><div class="col" style="gap:4px"><div><b style="font-size:22px">${graded.length ? Math.round(graded.reduce((t, s) => t + s.score, 0) / graded.length / a.points * 100) : '—'}${graded.length ? '%' : ''}</b><div class="subtle">Average of graded</div></div><div><b>${subs.length - cnt('Pending') - cnt('Missing')}/${subs.length}</b> <span class="subtle">turned in</span></div></div></div></div>
        </div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>Student</th><th>Status</th><th>Submitted</th><th>Work</th><th class="num">Score / ${a.points}</th><th>Feedback</th><th></th></tr></thead><tbody>${subs.filter(s => filter === 'All' || s.status === filter).map(s => { const st = DB.studentById[s.studentId]; return `<tr data-sid="${s.studentId}"><td><div class="person">${avatar(st.name, 'sm')}<div><b>${esc(st.name)}</b><small>Roll ${st.roll}</small></div></div></td><td>${status(s.status)}${s.status === 'Pending' && SIS.leaveOn(s.studentId, a.due) ? '<div class="subtle">On leave that day</div>' : ''}</td><td>${s.submittedOn ? fmtDate(s.submittedOn, 'short') : '—'}</td><td>${s.status === 'Pending' || s.status === 'Missing' ? '<span class="subtle">—</span>' : `<button class="link" data-work="${s.studentId}">${icon('file', 'sm')} View</button>`}</td><td class="num"><input class="input sm" type="number" min="0" max="${a.points}" value="${(drafts[s.studentId] || {}).score != null ? esc(drafts[s.studentId].score) : s.score != null ? s.score : ''}" style="width:72px;text-align:right" data-score ${s.status === 'Pending' ? 'disabled' : ''}></td><td><input class="input sm" value="${esc((drafts[s.studentId] || {}).fb != null ? drafts[s.studentId].fb : s.feedback || '')}" placeholder="Add feedback…" data-fb ${s.status === 'Pending' ? 'disabled' : ''}></td><td>${s.status === 'Pending' ? '' : `<button class="btn sm ${s.status === 'Graded' ? '' : 'primary'}" data-save>${s.status === 'Graded' ? 'Update' : 'Return'}</button>`}</td></tr>`; }).join('')}</tbody></table></div>`;
      chart($('#sub-ch', el), { type: 'doughnut', data: { labels: ['Graded', 'Submitted', 'Late', 'Pending', 'Missing'], datasets: [{ data: [cnt('Graded'), cnt('Submitted'), cnt('Late'), cnt('Pending'), cnt('Missing')], backgroundColor: ['#16A34A', PALETTE[0], '#D97706', '#CBD5E1', '#DC2626'] }] }, options: { cutout: '70%', plugins: { legend: { display: false } } } });
      $$('[data-f]', el).forEach(b => b.onclick = () => { filter = b.dataset.f; draw(); });
      $$('tr[data-sid]', el).forEach(tr => tr.oninput = () => { drafts[tr.dataset.sid] = { score: $('[data-score]', tr).value, fb: $('[data-fb]', tr).value }; });
      $$('[data-save]', el).forEach(b => b.onclick = () => {
        const tr = b.closest('tr'); const sc = $('[data-score]', tr).value;
        if (sc === '' || +sc < 0 || +sc > a.points) { toast(`Enter a score between 0 and ${a.points}`, 'bad'); return; }
        const sid = tr.dataset.sid, again = App.getSub(a.id, sid).status === 'Graded'; App.setSub(a.id, sid, { status: 'Graded', score: +sc, feedback: $('[data-fb]', tr).value }); delete drafts[sid];
        Flow.families([sid], { icon: 'check-circle', type: 'Grade', title: `${a.title} ${again ? 'mark changed' : 'graded'}: ${+sc}/${a.points}`, link: 'assignments:' + a.id }); State.save();
        toast('Graded and returned to ' + DB.studentById[tr.dataset.sid].name); draw();
      });
      $$('[data-work]', el).forEach(b => b.onclick = () => { const s = App.getSub(a.id, b.dataset.work); const st = DB.studentById[b.dataset.work]; const qs = questionsOf(a), own = s.qa || s.answer || s.file, auto = qs.filter(q => q.options && q.options.length), right = auto.filter(q => qRight(q, (s.qa || {})[q.id])).length, sug = s.qa && auto.length === qs.length && qs.length ? Math.round(right / qs.length * a.points) : null;
        modal({ title: `${esc(st.name)}: submission`, icon: 'file', size: qs.length ? 'wide' : '', body: `<p class="subtle">Submitted ${s.submittedOn ? fmtDate(s.submittedOn) : ''} ${s.status === 'Late' ? '(late)' : ''}</p>${answersHTML(a, s, true)}${sug != null ? `<div class="callout info mb">${icon('sparkles')}<span class="grow">${right} of ${qs.length} correct. Suggested score: <b>${sug} / ${a.points}</b></span><button class="btn sm primary" data-use>Use this score</button></div>` : ''}${own && !s.answer ? '' : `<div class="page-paper" style="min-height:auto;padding:22px;font-size:14px;white-space:pre-wrap">${s.answer ? esc(s.answer) : `<p><b>${esc(a.title)}</b></p><p>1. Let the number be x. Then 2x + 15 = 95 ⇒ x = 40 …</p><p>2. Verified by substitution: LHS = RHS ✔</p><p class="subtle">(Sample scanned worksheet, 2 pages)</p>`}</div>`}${s.file ? `<p class="mt">${fileHTML(s)}</p>${/^data:image\/(png|jpe?g|gif|webp);/.test(s.fileData || '') ? `<img src="${esc(s.fileData)}" alt="${esc(s.file)}" style="max-width:100%;border-radius:10px">` : ''}` : ''}`,
          onOpen: (m, close) => { const u = $('[data-use]', m); if (u) u.onclick = () => { drafts[s.studentId] = Object.assign({ fb: s.feedback || '' }, drafts[s.studentId], { score: String(sug) }); draw(); m.querySelector('[data-close]').click(); toast('Score filled in. Press Return to send it.', 'info'); }; }, foot: '<button class="btn primary" data-close>Close</button>' }); });
      $('#remind', el).onclick = () => { const n = Flow.remindAssignment(a); toast(n ? `Reminder sent to ${n} student${n > 1 ? 's' : ''} and their parents` : 'Everyone has handed in this work', n ? 'good' : 'info'); };
      $('#close-a', el).onclick = () => { const to = a.status === 'Open' ? 'Closed' : 'Open'; Flow.setAssignment(a.id, { status: to }); toast(to === 'Open' ? 'Assignment reopened' : 'Assignment closed. Students can no longer hand it in.'); draw(); };
      $('#export', el).onclick = () => { UI.download(a.id + '-submissions.csv', 'Student,Status,Submitted,Score,Feedback\n' + subs.map(s => [DB.studentById[s.studentId].name, s.status, s.submittedOn || '', s.score != null ? s.score : '', '"' + (s.feedback || '') + '"'].join(',')).join('\n')); toast('Exported submissions CSV'); };
    }
    draw(); el.live = App.whenIdle(draw);
  }

  /* ============================ Assessments & Quizzes ============================ */
  const liveState = () => (S().quizLive = S().quizLive || {});
  const quizzes = () => DB.quizzes.concat(S().quizzesAdded).map(q => Object.assign({}, q, liveState()[q.id] || {}));
  const setQuiz = (id, patch) => { liveState()[id] = Object.assign(liveState()[id] || {}, patch); State.save(); };
  App.quizzes = quizzes;
  const classIds = cls => App.classStudents(cls).map(s => s.id);
  const mark = (sid, q) => { const k = sid + '|' + q.id, own = S().quizDone[k]; return own != null ? own : (DB.quizResults[sid] || {})[q.id] != null ? DB.quizResults[sid][q.id] : q.scores ? q.scores[sid] : null; };
  // Opens quizzes whose set start time has come. Any open window does this, so it works for whoever is signed in.
  setInterval(() => {
    if (!S().session) return; const due = quizzes().filter(q => q.status === 'Scheduled' && q.startAt && q.startAt <= Date.now()); if (!due.length) return;
    due.forEach(q => { const o = { startAt: null, status: 'Live', startedAt: q.startAt, endsAt: q.startAt + q.duration * 60000 }; if (o.endsAt <= Date.now()) { o.startedAt = Date.now(); o.endsAt = o.startedAt + q.duration * 60000; } setQuiz(q.id, o); tellLive(q); });
    State.save(); window.dispatchEvent(new Event('campus:changed'));
  }, 5000);
  const quizQs = q => q.questions.flatMap(id => DB.QSETS[id] || DB.questionBank.filter(b => b.id === id)).slice(0, 10);
  Nav.register('assessments', {
    title: 'Assessments & Quizzes',
    render(el, param, role) {
      if (role === 'teacher') return teacherQuizzes(el, param);
      const st = App.student(); const parent = role === 'parent';
      const list = quizzes().filter(q => q.classId === st.classId);
      const res = id => { const q = quizzes().find(x => x.id === id); const v = q && mark(st.id, q); return v != null && q && q.status === 'Live' && q.settings && q.settings.results === 'after' ? 'hidden' : v; };
      el.innerHTML = pageHead(parent ? 'Assessments' : 'Quizzes & Tests', parent ? `${esc(st.name)} · Upcoming tests and results` : 'Take live quizzes and review your results.') + `
        <div class="grid g3">${list.map(q => { const r = res(q.id); const done = r != null; return `<div class="card"><div class="row">${subIcon(q.subject, 40)}<div class="grow"><div class="li-title">${esc(q.title)}</div><div class="li-sub">${fmtDate(q.date)} · ${q.duration} min · ${quizQs(q).length} questions</div></div></div><div class="row between mt">${r === 'hidden' ? `<span class="badge info">${icon('check', 'sm')} Submitted · results after quiz closes</span>` : done ? `<span class="badge good">${icon('check', 'sm')} Score ${r}%</span>` : q.status === 'Live' ? `<span class="badge bad"><span class="rec-dot"></span> Live now${q.endsAt ? ' · ends ' + new Date(q.endsAt).toTimeString().slice(0, 5) : ''}</span>` : status(q.status)}${parent || r === 'hidden' ? '' : done ? (q.status === 'Live' ? '' : `<button class="btn sm" data-take="${q.id}">Retake</button>`) : q.status === 'Live' ? `<button class="btn sm primary" data-take="${q.id}">${icon('play', 'sm')} Start now</button>` : q.status === 'Scheduled' ? `<button class="btn sm" data-go="practice:${q.questions[0]}">Prepare</button>` : ''}</div></div>`; }).join('')}</div>
        <div class="card mt pad0"><div style="padding:16px 20px 6px"><h3>Unit tests & examinations</h3></div><table class="tbl"><thead><tr><th>Subject</th>${DB.assessments.map(a => `<th class="num">${a.name}<br><small>/${a.max}</small></th>`).join('')}<th class="num">Total %</th></tr></thead><tbody>${Object.keys(st.marks).map(s => `<tr><td>${subjectChip(s)}</td>${DB.assessments.map(a => `<td class="num">${App.marks(st, s, a.id)}</td>`).join('')}<td class="num"><b>${App.pct(st, s)}%</b></td></tr>`).join('')}</tbody></table></div>
        <div class="card mt"><div class="card-head"><h3>Upcoming examinations</h3></div><div class="list">${App.exams().filter(e => e.status !== 'Results Published' && Principal.examFor(e, st.grade)).map(e => `<div class="li"><div class="li-ic tint-amber">${icon('calendar', 'sm')}</div><div class="grow"><div class="li-title">${esc(e.name)}</div><div class="li-sub">${fmtDate(e.start)} – ${fmtDate(e.end)} · ${e.grades}</div></div>${status(e.status)}</div>`).join('')}</div></div>`;
      $$('[data-take]', el).forEach(b => b.onclick = () => { const q = quizzes().find(x => x.id === b.dataset.take); if (b.textContent.includes('Start') && q.status !== 'Live') { toast('This quiz has closed', 'info'); Nav.route(); return; } takeQuiz(el, q); });
    }
  });

  function takeQuiz(el, quiz) {
    const qs = quizQs(quiz); const ans = new Array(qs.length).fill(null);
    const st = App.student(), key = st.id + '|' + quiz.id, wasLive = quiz.status === 'Live'; let left = quiz.duration * 60, ends = quiz.endsAt, timer, over = false;
    // The teacher's live monitor shows who has joined and how far they are
    const progress = () => { if (!wasLive || S().quizDone[key] != null) return; (S().quizAttempts = S().quizAttempts || {})[key] = { n: ans.filter(a => a !== null).length, right: ans.filter((a, i) => a === qs[i].answer).length, total: qs.length }; State.save(); };
    el.live = () => {}; // a refresh from another window must not clear the answers
    function draw() {
      el.innerHTML = pageHead(esc(quiz.title), `${DB.subjects[quiz.subject].name} · ${qs.length} questions`, `<span class="badge warn" style="font-size:14px;padding:7px 12px" id="qz-timer">${icon('clock', 'sm')} --:--</span>`, [['Quizzes & Tests', 'assessments'], [quiz.title]]) +
        `<div class="col" style="max-width:860px;margin:0 auto;gap:14px">${qs.map((q, i) => `<div class="card"><div class="q-num">Question ${i + 1}</div><div class="li-title" style="font-size:16px;margin:6px 0 12px">${esc(q.q)}</div><div class="options">${q.options.map((o, j) => `<button class="opt ${ans[i] === j ? 'selected' : ''}" data-q="${i}" data-o="${j}"><span class="ol">${'ABCD'[j]}</span>${esc(o)}</button>`).join('')}</div></div>`).join('')}<div class="row"><span class="subtle">${ans.filter(a => a !== null).length} of ${qs.length} answered</span><span class="grow"></span><button class="btn primary lg" id="qz-sub">${icon('check', 'sm')} Submit quiz</button></div></div>`;
      $$('[data-q]', el).forEach(b => b.onclick = () => { ans[+b.dataset.q] = +b.dataset.o; progress(); const y = window.scrollY; draw(); window.scrollTo(0, y); tick(); });
      $('#qz-sub', el).onclick = () => { const n = ans.filter(a => a === null).length; if (n) confirmBox('Submit quiz?', `${n} question(s) unanswered.`, 'Submit', finish); else finish(); };
    }
    function tick() { const t = $('#qz-timer', el); if (t) t.innerHTML = icon('clock', 'sm') + ` ${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')} left`; }
    function finish() {
      if (over) return; over = true; clearInterval(timer); if (Nav._quizTimer === timer) Nav._quizTimer = null;
      const correct = ans.filter((a, i) => a === qs[i].answer).length; const sc = Math.round(correct / qs.length * 100);
      const retake = S().quizDone[key] != null || mark(st.id, quizzes().find(x => x.id === quiz.id) || quiz) != null; S().quizDone[key] = sc; if (S().quizAttempts) delete S().quizAttempts[key];
      if (!retake) Flow.teacher(quiz.teacher, { icon: 'inbox', type: 'Quiz', title: `${st.name} finished ${quiz.title}`, link: 'assessments' + (wasLive ? ':live-' + quiz.id : '') });
      State.save(); App.addPoints(correct * 5);
      if (sc === 100) { confetti(); App.earnBadge('b8'); }
      const cur = quizzes().find(x => x.id === quiz.id) || quiz;
      if (cur.status === 'Live' && cur.settings && cur.settings.results === 'after') { el.innerHTML = pageHead('Quiz submitted', esc(quiz.title), `<button class="btn primary" data-go="assessments">Back to quizzes</button>`) + `<div class="card result-hero"><div class="trophy">📨</div><h1>Submitted!</h1><p class="muted">You answered ${ans.filter(a => a !== null).length} of ${qs.length} questions. Your teacher will release scores and answers when the quiz closes.</p></div>`; return; }
      el.innerHTML = pageHead('Quiz results', esc(quiz.title), `<button class="btn primary" data-go="assessments">Back to quizzes</button>`) + `<div class="card result-hero"><div class="trophy">${sc >= 80 ? '🏆' : sc >= 50 ? '👍' : '📘'}</div><h1>${sc}%</h1><p class="muted">${correct} of ${qs.length} correct · +${correct * 5} points</p></div><div class="card mt"><div class="list">${qs.map((q, i) => `<div class="li" style="align-items:flex-start"><div class="li-ic ${ans[i] === q.answer ? 'tint-good' : 'tint-bad'}">${icon(ans[i] === q.answer ? 'check' : 'x', 'sm')}</div><div class="grow"><div class="li-title">${esc(q.q)}</div><div class="li-sub">Your answer: ${ans[i] == null ? '—' : esc(q.options[ans[i]])} · Correct: <b>${esc(q.options[q.answer])}</b></div><div class="subtle">${esc(q.explain || '')}</div></div></div>`).join('')}</div></div>`;
    }
    draw(); tick(); progress();
    timer = setInterval(() => {
      const cur = quizzes().find(x => x.id === quiz.id) || quiz;
      if (wasLive && cur.status !== 'Live') { toast('Your teacher has closed the quiz. Your answers are submitted.', 'info'); $$('.modal-back').forEach(m => m.remove()); finish(); return; }
      if (ends && cur.endsAt > ends) { left += Math.round((cur.endsAt - ends) / 1000); ends = cur.endsAt; toast('Your teacher added more time', 'info'); }
      left--; tick(); if (left <= 0) { toast('Time is up! Submitting…', 'info'); finish(); } }, 1000);
    const prev = Nav._quizTimer; if (prev) clearInterval(prev); Nav._quizTimer = timer;
    window.addEventListener('hashchange', () => clearInterval(timer), { once: true });
  }

  function teacherQuizzes(el, param) {
    const t = App.teacher();
    const mine = () => quizzes().filter(q => q.teacher === t.id || t.classes.includes(q.classId));
    if (param && param.startsWith('live-')) return liveMonitor(el, param.slice(5));
    const liveNow = mine().filter(q => q.status === 'Live');
    el.innerHTML = pageHead('Assessments & Quizzes', 'Schedule quizzes from the question bank, take them live and analyse results.', `<button class="btn" id="gl">${icon('play', 'sm')} Go live…</button><button class="btn primary" id="nq">${icon('plus', 'sm')} Create quiz</button>`) + (liveNow.length ? `<div class="callout bad mb">${icon('zap')}<div class="grow"><b><span class="rec-dot"></span> ${liveNow.length} quiz${liveNow.length > 1 ? 'zes' : ''} live now:</b> ${liveNow.map(q => `<button class="link" data-go="assessments:live-${q.id}">${esc(q.title)} (${q.classId})</button>`).join(' · ')}</div></div>` : '') + `<div id="qt"></div>`;
    const tbl = UI.dataTable($('#qt', el), { rows: mine, placeholder: 'Search quizzes…', filters: [{ label: 'All classes', options: t.classes, fn: (q, v) => q.classId === v }, { label: 'All statuses', options: ['Live', 'Scheduled', 'Completed'], fn: (q, v) => q.status === v }],
      cols: [
        { label: 'Quiz', key: 'title', render: q => `<div class="person">${subIcon(q.subject, 34)}<div><b>${esc(q.title)}</b><small>${quizQs(q).length} questions · ${q.duration} min</small></div></div>` },
        { label: 'Class', key: 'classId' }, { label: 'Date', key: 'date', render: q => fmtDate(q.date, 'short') },
        { label: 'Status', key: 'status', render: q => status(q.status) },
        { label: 'Class avg', key: 'avg', cls: 'num', render: q => q.avg != null ? `<b>${q.avg}%</b>` : '—' },
        { label: '', sort: false, render: q => q.status === 'Completed' ? `<button class="btn sm" data-res="${q.id}">${icon('chart', 'sm')} Results</button>` : q.status === 'Live' ? `<div class="row" style="gap:6px;justify-content:flex-end"><button class="btn sm primary" data-go="assessments:live-${q.id}">${icon('eye', 'sm')} Monitor</button><button class="btn sm" data-end="${q.id}">${icon('stop', 'sm')} End</button></div>` : `<button class="btn sm primary" data-live="${q.id}">${icon('play', 'sm')} Go live</button>` }
      ],
      afterDraw: root => {
        $$('[data-res]', root).forEach(b => b.onclick = () => results(quizzes().find(q => q.id === b.dataset.res)));
        $$('[data-live]', root).forEach(b => b.onclick = () => goLive([b.dataset.live], () => tbl.redraw()));
        $$('[data-end]', root).forEach(b => b.onclick = () => endQuiz(b.dataset.end, () => tbl.redraw()));
      }
    });
    function results(q) {
      const ss = App.classStudents(q.classId); const r = DB.seeded(q.id.length * 77); const stored = q.scores || {};
      const all = ss.map(s => mark(s.id, q) != null ? mark(s.id, q) : stored[s.id] != null ? stored[s.id] : q.scores ? null : Math.max(20, Math.min(100, Math.round((s.ability + (r() - 0.5) * 0.25) * 100))));
      const scores = all.filter(v => v != null);
      const bins = [0, 0, 0, 0, 0]; scores.forEach(s => bins[Math.min(4, Math.floor(s / 20))]++);
      modal({ title: esc(q.title) + ': results', icon: 'chart', size: 'wide', body: `<div class="grid g3 mb">${stat({ icon: 'trending', tint: 'indigo', label: 'Average', value: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) + '%' : '—' })}${stat({ icon: 'arrow-up', tint: 'teal', label: 'Highest', value: scores.length ? Math.max(...scores) + '%' : '—' })}${stat({ icon: 'arrow-down', tint: 'pink', label: 'Lowest', value: scores.length ? Math.min(...scores) + '%' : '—' })}</div><div class="chart-box sm"><canvas id="qr-ch"></canvas></div><div class="divider"></div><div class="list" style="max-height:220px;overflow:auto">${ss.map((s, i) => `<div class="li">${avatar(s.name, 'sm')}<div class="grow li-title">${esc(s.name)}</div>${all[i] == null ? '<span class="badge">Absent</span>' : `<div style="width:160px">${bar(all[i], UI.pctColor(all[i]), 'thin')}</div><b style="width:44px;text-align:right">${all[i]}%</b>`}</div>`).join('')}</div>`, foot: '<button class="btn primary" data-close>Close</button>', onOpen: m => chart($('#qr-ch', m), { type: 'bar', data: { labels: ['0–19', '20–39', '40–59', '60–79', '80–100'], datasets: [{ label: 'Students', data: bins, backgroundColor: PALETTE[0], maxBarThickness: 40 }] }, options: { plugins: { legend: { display: false } }, scales: scalesY() } }) });
    }
    const create = () => {
      const bank = DB.questionBank.concat(S().qbAdded).filter(b => b.type !== 'Short Answer' && t.subjects.includes(b.subject));
      modal({ title: 'Create quiz', icon: 'target', size: 'wide', okText: 'Schedule quiz', body: `<div class="form-grid"><div class="field full"><label>Title</label><input class="input" name="title" placeholder="e.g. Exponents: Quick Check"></div><div class="field"><label>Class</label><select class="select" name="classId">${opts(t.classes)}</select></div><div class="field"><label>Date</label><input class="input" type="date" name="date" value="2026-12-18"></div><div class="field"><label>Duration (min)</label><input class="input" type="number" name="duration" value="15"></div><div class="field"><label>Shuffle questions</label><select class="select" name="shuffle">${opts(['Yes', 'No'])}</select></div><div class="field full"><label>Questions (<span id="qn">0</span> selected)</label><div style="max-height:220px;overflow:auto;border:1px solid var(--border);border-radius:10px;padding:6px">${bank.map(q => `<label class="row" style="padding:5px 6px;font-size:13px;gap:8px"><input type="checkbox" name="qs" value="${q.id}"><span class="skill-code">${q.id}</span><span class="grow">${esc(q.q.slice(0, 90))}</span><span class="badge">${q.difficulty}</span></label>`).join('')}</div></div></div>`,
        onOpen: m => m.addEventListener('change', () => { $('#qn', m).textContent = $$('[name=qs]:checked', m).length; }),
        onOk: m => { const d = formData(m); if (!d.title || !(d.qs || []).length) { toast('Add a title and select questions', 'bad'); return false; } if (d.date < DB.school.today) { toast('Choose a date from today onwards', 'bad'); return false; } S().quizzesAdded.push({ id: 'QZ' + (50 + S().quizzesAdded.length), title: d.title, subject: t.subject, classId: d.classId, teacher: t.id, date: d.date, duration: +d.duration, questions: d.qs, status: 'Scheduled', avg: null }); Flow.families(classIds(d.classId), { icon: 'calendar', type: 'Quiz', title: `Quiz on ${fmtDate(d.date, 'short')}: ${d.title}`, link: 'assessments' }); State.save(); toast('Quiz scheduled for ' + d.classId + '. Students and parents have been told.'); tbl.redraw(); } });
    };
    el.live = App.whenIdle(() => tbl.redraw());
    $('#nq', el).onclick = create;
    $('#gl', el).onclick = () => goLive([], () => Nav.route());
    if (param === 'new') create();
  }

  /* ---------- Going live: settings, notifications, live monitor ---------- */
  const SIM_SPEED = 12; // demo: one real second = 12 simulated seconds in the live monitor
  const tellLive = (q, forParent) => Flow.families(classIds(q.classId), { icon: 'zap', type: 'Quiz', title: `Quiz is live: ${q.title}`, link: 'assessments' }, forParent);

  function goLive(preselect, done) {
    const t = App.teacher();
    const cands = quizzes().filter(q => (q.teacher === t.id || t.classes.includes(q.classId)) && q.status === 'Scheduled');
    if (!cands.length) { toast('No scheduled quizzes to take live. Create one first.', 'info'); return; }
    modal({ title: 'Go live', icon: 'play', size: 'wide', okText: 'Go live now', body: `
      <div class="field"><label>Quizzes to open (${'<span id="gl-n">0</span>'} selected)</label>
        <div class="list" style="border:1px solid var(--border);border-radius:10px;padding:4px 10px;max-height:190px;overflow:auto">${cands.map(q => `<label class="li" style="padding:7px 0;gap:10px"><input type="checkbox" name="ids" value="${q.id}" ${preselect.includes(q.id) ? 'checked' : ''}>${subIcon(q.subject, 30)}<div class="grow"><div class="li-title">${esc(q.title)}</div><div class="li-sub">${q.classId} · ${quizQs(q).length} questions · ${q.duration} min · ${App.classStudents(q.classId).length} students</div></div></label>`).join('')}</div></div>
      <div class="form-grid">
        <div class="field"><label>Start</label><select class="select" name="start" id="gl-start">${opts([['now', 'Right now'], ['later', 'At a set time today']])}</select></div>
        <div class="field hidden" id="gl-at"><label>Start time</label><input class="input" type="time" name="at" value="11:30"></div>
        <div class="field"><label>Show results to students</label><select class="select" name="results">${opts([['after', 'When I close the quiz'], ['instant', 'Immediately after they submit']])}</select></div>
        <div class="field"><label>Late entry</label><select class="select" name="late">${opts([['5', 'Allowed for 5 minutes'], ['10', 'Allowed for 10 minutes'], ['0', 'Not allowed']])}</select></div>
        <div class="field"><label>Question order</label><select class="select" name="shuffle">${opts([['yes', 'Shuffle for each student'], ['no', 'Same order for everyone']])}</select></div>
        <div class="field"><label>Notify</label><select class="select" name="notify">${opts([['both', 'Students and parents'], ['students', 'Students only']])}</select></div>
      </div>
      <div class="callout info">${icon('info')}<div><b>What happens when you go live</b><ul style="margin:6px 0 0;padding-left:18px;line-height:1.7">
        <li>Students in the class get a notification and a <b>Start now</b> button on their dashboard and Quizzes page.</li>
        <li>The timer starts for each student when they open the quiz; it submits automatically when time runs out.</li>
        <li>You get a <b>live monitor</b>: who has joined, how far each student has got, who has submitted, and the running average.</li>
        <li>From the monitor you can add time, remind students who haven't joined, or end the quiz early.</li>
        <li>When it ends, scores go to the results view and gradebook, and parents can see them.</li></ul></div></div>`,
      onOpen: m => { const cnt = () => { $('#gl-n', m).textContent = $$('[name=ids]:checked', m).length; }; m.addEventListener('change', cnt); cnt(); $('#gl-start', m).onchange = e => { $('#gl-at', m).classList.toggle('hidden', e.target.value !== 'later'); $('.modal-foot .btn.primary', m).textContent = e.target.value === 'later' ? 'Schedule' : 'Go live now'; }; },
      onOk: m => {
        const d = formData(m); const ids = [].concat(d.ids || []);
        if (!ids.length) { toast('Select at least one quiz', 'bad'); return false; }
        const startAt = d.start === 'later' ? new Date().setHours(+d.at.slice(0, 2), +d.at.slice(3), 0, 0) : null;
        if (d.start === 'later' && !(startAt > Date.now())) { toast('That time has passed. Choose a later time or go live now.', 'bad'); return false; }
        const settings = { results: d.results, late: +d.late, shuffle: d.shuffle === 'yes' };
        ids.forEach(id => {
          const q = quizzes().find(x => x.id === id);
          if (d.start === 'later') { setQuiz(id, { date: DB.school.today, startTime: d.at, startAt, settings }); Flow.families(classIds(q.classId), { icon: 'clock', type: 'Quiz', title: `${q.title} opens today at ${d.at}`, link: 'assessments' }, d.notify === 'both' ? null : false); return; }
          const now = Date.now();
          setQuiz(id, { status: 'Live', startAt: null, date: DB.school.today, startedAt: now, endsAt: now + q.duration * 60000, settings });
          tellLive(q, d.notify === 'both' ? { title: `${q.title} has started` } : false);
        });
        State.save();
        if (d.start === 'later') toast(`${ids.length} quiz${ids.length > 1 ? 'zes' : ''} scheduled to open at ${d.at}`);
        else { toast(`${ids.length} quiz${ids.length > 1 ? 'zes are' : ' is'} live. Students have been notified.`); if (ids.length === 1) { Nav.go('assessments', 'live-' + ids[0]); return; } }
        done && done();
      } });
  }

  function simulate(q) {
    const ss = App.classStudents(q.classId); const total = quizQs(q).length;
    const r = DB.seeded([...q.id].reduce((a, c) => a + c.charCodeAt(0), 0) * 31);
    const el = (Date.now() - q.startedAt) / 1000 * SIM_SPEED + (q.extraSim || 0);
    return ss.map(s => {
      const join = r() * 150, pace = 25 + r() * 45, absent = r() < 0.07, sc = Math.max(20, Math.min(100, Math.round((s.ability + (r() - 0.5) * 0.3) * 100)));
      const real = S().quizDone[s.id + '|' + q.id];
      if (real != null) return { s, state: 'Submitted', answered: total, score: real };
      const doing = (S().quizAttempts || {})[s.id + '|' + q.id]; if (doing) return { s, state: 'In progress', answered: doing.n, right: doing.right, score: null };
      if (absent || el < join) return { s, state: 'Not joined', answered: 0, score: null };
      const answered = Math.min(total, Math.floor((el - join) / pace));
      return answered >= total ? { s, state: 'Submitted', answered, score: sc } : { s, state: 'In progress', answered, score: null };
    });
  }

  function endQuiz(id, done) {
    const q = quizzes().find(x => x.id === id);
    confirmBox('End quiz now?', `${q.title} will close for ${q.classId}. Students still answering will be submitted automatically with the answers they have.`, 'End quiz', () => finalize(q, done), true);
  }
  function finalize(q, done) {
    const rows = q.startedAt ? simulate(q) : [];
    const total = quizQs(q).length; const scores = {};
    rows.forEach(x => { if (x.state === 'Submitted') scores[x.s.id] = x.score; else if (x.state === 'In progress') scores[x.s.id] = x.right != null ? Math.round(x.right / total * 100) : Math.round((x.answered / total) * (x.s.ability * 100)); });
    const vals = Object.values(scores);
    setQuiz(q.id, { status: 'Completed', avg: vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 74, scores, endedAt: Date.now() });
    Flow.families(classIds(q.classId), { icon: 'chart', type: 'Quiz', title: `Results released: ${q.title}`, link: 'assessments' });
    State.save();
    toast(`${q.title} ended. Results are ready and shared with students and parents.`);
    done && done();
  }

  function liveMonitor(el, id) {
    let q = quizzes().find(x => x.id === id);
    if (!q) { el.innerHTML = UI.empty('alert', 'Quiz not found'); return; }
    if (q.status === 'Live' && !q.startedAt) { const now = Date.now() - 4 * 60000; setQuiz(id, { startedAt: now, endsAt: now + q.duration * 60000, settings: { results: 'after', late: 5, shuffle: true } }); q = quizzes().find(x => x.id === id); }
    if (q.status !== 'Live') { el.innerHTML = pageHead(esc(q.title), `${q.classId} · ${q.status}`, `<button class="btn" data-go="assessments">${icon('arrow-left', 'sm')} All quizzes</button>`) + UI.empty('clock', q.status === 'Completed' ? 'This quiz has ended. Open Results from the quiz list.' : 'This quiz is not live yet. Use Go live on the quiz list.'); return; }
    const total = quizQs(q).length;
    el.innerHTML = pageHead(esc(q.title), `${q.classId} · ${DB.subjects[q.subject].name} · ${total} questions · ${q.duration} min · results ${q.settings && q.settings.results === 'instant' ? 'shown on submit' : 'released when you close'}`,
      `<button class="btn" id="lm-time">${icon('plus', 'sm')} 5 min</button><button class="btn" id="lm-rem">${icon('bell', 'sm')} Remind not joined</button><button class="btn danger" id="lm-end">${icon('stop', 'sm')} End quiz</button>`, [['Assessments & Quizzes', 'assessments'], ['Live monitor']]) + `
      <div class="callout bad mb"><span class="rec-dot"></span><div class="grow"><b>Live now</b> · <span id="lm-left"></span> <span class="subtle">· Demo: student activity is simulated at ${SIM_SPEED}× speed</span></div></div>
      <div class="grid g4 mb" id="lm-kpi"></div>
      <div class="card pad0"><table class="tbl"><thead><tr><th>Student</th><th>Status</th><th>Progress</th><th class="num">Score</th></tr></thead><tbody id="lm-rows"></tbody></table></div>`;
    function draw() {
      q = quizzes().find(x => x.id === id);
      if (!q || q.status !== 'Live') { clearInterval(timer); return; }
      const left = Math.max(0, Math.round((q.endsAt - Date.now()) / 1000));
      if (left <= 0) { clearInterval(timer); finalize(q, () => Nav.go('assessments')); return; }
      const rows = simulate(q); const c = k => rows.filter(x => x.state === k).length;
      const sub = rows.filter(x => x.score != null); const avg = sub.length ? Math.round(sub.reduce((a, x) => a + x.score, 0) / sub.length) : null;
      $('#lm-left', el).textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')} left (ends ${new Date(q.endsAt).toTimeString().slice(0, 5)})`;
      $('#lm-kpi', el).innerHTML = stat({ icon: 'users', tint: 'indigo', label: 'Joined', value: `${rows.length - c('Not joined')} / ${rows.length}` }) + stat({ icon: 'edit', tint: 'amber', label: 'In progress', value: c('In progress') }) + stat({ icon: 'check-circle', tint: 'teal', label: 'Submitted', value: c('Submitted') }) + stat({ icon: 'trending', tint: 'pink', label: 'Average so far', value: avg == null ? '—' : avg + '%' });
      const order = { 'In progress': 0, 'Not joined': 1, Submitted: 2 };
      $('#lm-rows', el).innerHTML = rows.slice().sort((a, b) => order[a.state] - order[b.state] || a.s.roll - b.s.roll).map(x => `<tr><td><div class="person">${avatar(x.s.name, 'sm')}<b>${esc(x.s.name)}</b></div></td><td>${x.state === 'In progress' ? '<span class="badge warn">In progress</span>' : x.state === 'Submitted' ? '<span class="badge good">Submitted</span>' : '<span class="badge">Not joined</span>'}</td><td><div class="row" style="gap:8px"><div style="width:140px">${bar(Math.round(x.answered / total * 100), 'var(--primary)', 'thin')}</div><span class="subtle">${x.answered}/${total}</span></div></td><td class="num">${x.score != null ? `<b style="color:${UI.pctColor(x.score)}">${x.score}%</b>` : '—'}</td></tr>`).join('');
    }
    $('#lm-time', el).onclick = () => { setQuiz(id, { endsAt: q.endsAt + 5 * 60000 }); toast('Added 5 minutes for everyone'); draw(); };
    $('#lm-rem', el).onclick = () => { const away = simulate(q).filter(x => x.state === 'Not joined').map(x => x.s.id), n = away.length; Flow.families(away, { icon: 'bell', type: 'Quiz', title: `Join now: ${q.title} is live`, link: 'assessments' }, false); State.save(); toast(n ? `Reminder sent to ${n} student${n > 1 ? 's' : ''} who haven't joined` : 'Everyone has joined', n ? 'good' : 'info'); };
    $('#lm-end', el).onclick = () => endQuiz(id, () => Nav.go('assessments'));
    el.live = draw; draw(); const timer = setInterval(draw, 1000);
    return () => clearInterval(timer);
  }

  /* ============================ Question Bank ============================ */
  Nav.register('question-bank', {
    title: 'Question Bank',
    render(el) {
      const all = () => S().qbAdded.concat(DB.questionBank);
      el.innerHTML = pageHead('Question Bank', 'Curated, curriculum-tagged questions for practice, assignments and quizzes.', `<button class="btn" id="qb-imp">${icon('upload', 'sm')} Import</button><button class="btn primary" id="qb-add">${icon('plus', 'sm')} Add question</button>`) + `<div class="kpi-row mb" id="qb-k"></div><div id="qb"></div>`;
      const kp = () => { const a = all(); $('#qb-k', el).innerHTML = stat({ icon: 'database', tint: 'indigo', label: 'Total questions', value: a.length }) + stat({ icon: 'check-circle', tint: 'teal', label: 'Easy', value: a.filter(q => q.difficulty === 'Easy').length }) + stat({ icon: 'target', tint: 'amber', label: 'Medium', value: a.filter(q => q.difficulty === 'Medium').length }) + stat({ icon: 'flame', tint: 'pink', label: 'Hard', value: a.filter(q => q.difficulty === 'Hard').length }); };
      kp();
      const tbl = UI.dataTable($('#qb', el), { rows: all, pageSize: 12, placeholder: 'Search questions…', text: q => q.q + ' ' + q.id,
        filters: [{ label: 'All subjects', options: [...new Set(DB.questionBank.map(q => q.subject))].map(s => [s, DB.subjects[s].name]), fn: (q, v) => q.subject === v }, { label: 'All grades', options: ['IV', 'VIII'], fn: (q, v) => q.grade === v }, { label: 'All types', options: ['MCQ', 'True / False', 'Short Answer'], fn: (q, v) => q.type === v }, { label: 'Any difficulty', options: ['Easy', 'Medium', 'Hard'], fn: (q, v) => q.difficulty === v }],
        cols: [
          { label: 'ID', key: 'id', render: q => `<span class="skill-code">${q.id}</span>` },
          { label: 'Question', key: 'q', render: q => `<div style="max-width:420px">${esc(q.q)}</div>` },
          { label: 'Subject', key: 'subject', render: q => subjectChip(q.subject) },
          { label: 'Grade', key: 'grade' }, { label: 'Type', key: 'type' },
          { label: 'Difficulty', key: 'difficulty', render: q => `<span class="badge ${q.difficulty === 'Easy' ? 'good' : q.difficulty === 'Medium' ? 'warn' : 'bad'}">${q.difficulty}</span>` },
          { label: 'Bloom', key: 'bloom' }, { label: 'Used', key: 'uses', cls: 'num' },
          { label: '', sort: false, render: q => `<button class="icon-btn" data-dup="${q.id}" title="Duplicate">${icon('copy', 'sm')}</button>${q.custom ? `<button class="icon-btn" data-del="${q.id}" title="Delete">${icon('trash', 'sm')}</button>` : ''}` }
        ],
        onRow: q => preview(q),
        afterDraw: root => {
          $$('[data-dup]', root).forEach(b => b.onclick = () => { const q = all().find(x => x.id === b.dataset.dup); S().qbAdded.unshift(Object.assign({}, q, { id: 'QN' + String(S().qbAdded.length + 1).padStart(3, '0'), custom: true, uses: 0 })); State.save(); toast('Question duplicated'); tbl.redraw(); kp(); });
          $$('[data-del]', root).forEach(b => b.onclick = () => confirmBox('Delete question?', 'This cannot be undone.', 'Delete', () => { S().qbAdded = S().qbAdded.filter(x => x.id !== b.dataset.del); State.save(); tbl.redraw(); kp(); toast('Question deleted'); }, true));
        }
      });
      function preview(q) { modal({ title: 'Question ' + q.id, icon: 'eye', body: `<div class="row wrap mb">${subjectChip(q.subject)}<span class="badge">Class ${q.grade}</span><span class="badge">${q.type}</span><span class="badge">${q.difficulty}</span><span class="badge">${q.bloom}</span></div><div class="li-title" style="font-size:16px;margin-bottom:12px">${esc(q.q)}</div>${q.options.length ? `<div class="col" style="gap:6px">${q.options.map((o, i) => `<div class="opt ${i === q.answer ? 'correct' : ''}" style="cursor:default"><span class="ol">${'ABCD'[i]}</span>${esc(o)}</div>`).join('')}</div>` : '<div class="callout info">Open-ended question, marked manually against a rubric.</div>'}${q.hint ? `<p class="mt"><b>Hint:</b> ${esc(q.hint)}</p>` : ''}${q.explain ? `<p><b>Explanation:</b> ${esc(q.explain)}</p>` : ''}`, foot: '<button class="btn primary" data-close>Close</button>' }); }
      const add = () => modal({ title: 'Add question', icon: 'plus', size: 'wide', okText: 'Save question', body: `<div class="form-grid"><div class="field"><label>Subject</label><select class="select" name="subject">${opts([['math', 'Mathematics'], ['science', 'Science'], ['english', 'English'], ['evs', 'EVS']])}</select></div><div class="field"><label>Grade</label><select class="select" name="grade">${opts(['VIII', 'IV'])}</select></div><div class="field"><label>Type</label><select class="select" name="type" id="qt-type">${opts(['MCQ', 'True / False', 'Short Answer'])}</select></div><div class="field"><label>Difficulty</label><select class="select" name="difficulty">${opts(['Easy', 'Medium', 'Hard'])}</select></div><div class="field full"><label>Question</label><textarea class="textarea" name="q" placeholder="Type the question…"></textarea></div><div class="full" id="qt-opts">${[0, 1, 2, 3].map(i => `<div class="row" style="margin-bottom:8px"><input type="radio" name="answer" value="${i}" ${i === 0 ? 'checked' : ''} title="Correct answer"><input class="input sm" name="o${i}" placeholder="Option ${'ABCD'[i]}"></div>`).join('')}<div class="subtle mb">Select the radio button next to the correct answer.</div></div><div class="field full"><label>Hint</label><input class="input" name="hint"></div><div class="field full"><label>Explanation</label><input class="input" name="explain"></div></div>`,
        onOpen: m => { $('#qt-type', m).onchange = e => { const v = e.target.value; $('#qt-opts', m).classList.toggle('hidden', v === 'Short Answer'); if (v === 'True / False') { $('[name=o0]', m).value = 'True'; $('[name=o1]', m).value = 'False'; } }; },
        onOk: m => { const d = formData(m); if (!d.q) { toast('Enter the question text', 'bad'); return false; } const options = d.type === 'Short Answer' ? [] : [d.o0, d.o1, d.o2, d.o3].filter(Boolean); if (d.type !== 'Short Answer' && options.length < 2) { toast('Add at least two options', 'bad'); return false; } S().qbAdded.unshift({ id: 'QN' + String(S().qbAdded.length + 1).padStart(3, '0'), subject: d.subject, grade: d.grade, type: d.type, difficulty: d.difficulty, bloom: 'Apply', q: d.q, options, answer: options.length ? +d.answer : null, hint: d.hint, explain: d.explain, author: App.teacher().id, uses: 0, custom: true }); State.save(); toast('Question added to bank'); tbl.redraw(); kp(); } });
      $('#qb-add', el).onclick = add;
      $('#qb-imp', el).onclick = () => modal({ title: 'Import questions', icon: 'upload', body: `<div class="callout info mb">${icon('info')}<span>Upload a CSV with columns: question, option A–D, answer, difficulty.</span></div><input class="input" type="file" accept=".csv" style="padding:7px">`, okText: 'Import', onOk: () => toast('12 questions imported (demo)') });
    }
  });

  /* ============================ Gradebook ============================ */
  Nav.register('gradebook', {
    title: 'Gradebook',
    render(el, param, role) {
      if (role === 'teacher') return teacherGradebook(el, param);
      return reportCard(el, role);
    }
  });

  function teacherGradebook(el, param) {
    const t = App.teacher();
    let cls = param && t.classes.includes(param) ? param : t.classTeacher;
    let sub = t.subject;
    function draw() {
      const ss = App.classStudents(cls);
      const A = DB.assessments;
      const pctOf = s => App.pct(s, sub);
      const avgs = A.map(a => Math.round(ss.reduce((x, s) => x + App.marks(s, sub, a.id) / a.max * 100, 0) / ss.length));
      const overall = ss.map(pctOf);
      const classAvg = Math.round(overall.reduce((a, b) => a + b, 0) / overall.length * 10) / 10;
      el.innerHTML = pageHead('Gradebook', `${DB.subjects[sub].name} · Class ${cls} · ${DB.school.currentYear} ${DB.school.currentTerm}`, `<select class="select sm" id="gb-c" style="width:auto">${opts(t.classes, cls)}</select><select class="select sm" id="gb-s" style="width:auto">${opts(t.subjects.map(s => [s, DB.subjects[s].name]), sub)}</select><button class="btn" id="gb-x">${icon('download', 'sm')} Export CSV</button><button class="btn primary" id="gb-p">${icon('send', 'sm')} Publish to parents</button>`) + `
        <div class="kpi-row mb">${stat({ icon: 'trending', tint: 'indigo', label: 'Class average', value: classAvg + '%', sub: 'Grade ' + DB.letter(classAvg) })}${stat({ icon: 'arrow-up', tint: 'teal', label: 'Highest', value: Math.max(...overall) + '%', sub: ss[overall.indexOf(Math.max(...overall))].name })}${stat({ icon: 'arrow-down', tint: 'pink', label: 'Lowest', value: Math.min(...overall) + '%', sub: ss[overall.indexOf(Math.min(...overall))].name })}${stat({ icon: 'check-circle', tint: 'amber', label: 'Pass rate (≥ 33%)', value: Math.round(overall.filter(p => p >= 33).length / overall.length * 100) + '%', sub: overall.filter(p => p >= 85).length + ' students scored A grades' })}</div>
        <div class="callout info mb">${icon('edit')}<span>Click any mark to edit it. Totals, grades and charts update at once, and students and parents see the new mark. Use Publish to tell them.</span></div>
        <div class="table-wrap gb"><table class="tbl"><thead><tr><th class="sticky">Student</th>${A.map(a => `<th class="center">${a.name}<br><small style="text-transform:none">/ ${a.max}</small></th>`).join('')}<th class="num">Total %</th><th class="center">Grade</th><th>Trend</th></tr></thead><tbody>
          ${ss.map(s => { const p = pctOf(s); return `<tr><td class="sticky"><div class="person">${avatar(s.name, 'sm')}<div><b>${esc(s.name)}</b><small>Roll ${s.roll}</small></div></div></td>${A.map(a => { const v = App.marks(s, sub, a.id); const r = v / a.max; return `<td class="center ${r < 0.5 ? 'low' : r >= 0.9 ? 'high' : ''}"><input type="number" step="0.5" min="0" max="${a.max}" value="${v}" data-s="${s.id}" data-a="${a.id}" aria-label="${esc(s.name)} ${a.name}"></td>`; }).join('')}<td class="num"><b>${p}%</b></td><td class="center"><span class="badge ${p >= 81 ? 'good' : p >= 51 ? 'info' : p >= 33 ? 'warn' : 'bad'}">${DB.letter(p)}</span></td><td>${spark(A.map(a => App.marks(s, sub, a.id) / a.max * 100))}</td></tr>`; }).join('')}
          <tr style="background:var(--surface-2)"><td class="sticky" style="background:var(--surface-2)"><b>Class average</b></td>${avgs.map(v => `<td class="center"><b>${v}%</b></td>`).join('')}<td class="num"><b>${classAvg}%</b></td><td class="center"><b>${DB.letter(classAvg)}</b></td><td></td></tr>
        </tbody></table></div>
        <div class="grid g2 mt"><div class="card"><div class="card-head"><h3>Grade distribution</h3></div><div class="chart-box sm"><canvas id="gb-d"></canvas></div></div><div class="card"><div class="card-head"><h3>Average by assessment</h3></div><div class="chart-box sm"><canvas id="gb-a"></canvas></div></div></div>`;
      $$('input[data-s]', el).forEach(inp => inp.onchange = () => {
        const a = DB.assessments.find(x => x.id === inp.dataset.a);
        let v = Math.max(0, Math.min(a.max, +inp.value || 0)); v = Math.round(v * 2) / 2;
        const e = (S().gradeEdits[inp.dataset.s] = S().gradeEdits[inp.dataset.s] || {}); (e[sub] = e[sub] || {})[a.id] = v;
        State.save(); toast(`Saved: ${DB.studentById[inp.dataset.s].name}, ${a.name} = ${v}/${a.max}`);
        const y = window.scrollY; draw(); window.scrollTo(0, y);
      });
      $('#gb-c', el).onchange = e => { cls = e.target.value; draw(); };
      $('#gb-s', el).onchange = e => { sub = e.target.value; draw(); };
      $('#gb-x', el).onclick = () => { UI.download(`gradebook-${cls}-${sub}.csv`, ['Roll,Student,' + A.map(a => a.name).join(',') + ',Total %,Grade'].concat(ss.map(s => [s.roll, s.name, ...A.map(a => App.marks(s, sub, a.id)), pctOf(s), DB.letter(pctOf(s))].join(','))).join('\n')); toast('Gradebook exported'); };
      $('#gb-p', el).onclick = () => confirmBox('Publish marks to parents?', `Parents of ${ss.length} students in ${cls} will see the updated ${DB.subjects[sub].name} marks and receive a notification.`, 'Publish', () => { Flow.families(ss.map(s => s.id), { icon: 'award', type: 'Grade', title: `${DB.subjects[sub].name} marks published`, link: 'gradebook' }); State.save(); toast(`Marks published. ${ss.length} students and their parents have been told.`); });
      const letters = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'D', 'E'];
      chart($('#gb-d', el), { type: 'bar', data: { labels: letters, datasets: [{ label: 'Students', data: letters.map(l => overall.filter(p => DB.letter(p) === l).length), backgroundColor: PALETTE[0], maxBarThickness: 34 }] }, options: { plugins: { legend: { display: false } }, scales: scalesY() } });
      chart($('#gb-a', el), { type: 'line', data: { labels: A.map(a => a.name), datasets: [{ label: 'Class average', data: avgs, borderColor: PALETTE[1], pointRadius: 4, pointBackgroundColor: PALETTE[1] }] }, options: { plugins: { legend: { display: false } }, scales: scalesY(100, '%') } });
    }
    draw(); el.live = App.whenIdle(draw);
  }
  function spark(vals) {
    const w = 70, h = 22, max = 100, min = 30;
    const pts = vals.map((v, i) => `${(i / (vals.length - 1) * w).toFixed(1)},${(h - (Math.max(min, v) - min) / (max - min) * h).toFixed(1)}`).join(' ');
    const up = vals[vals.length - 1] >= vals[0];
    return `<svg width="${w}" height="${h}" aria-label="${up ? 'Improving' : 'Declining'} trend"><polyline points="${pts}" fill="none" stroke="${up ? '#16A34A' : '#DC2626'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  function reportCard(el, role) {
    const st = App.student(); const subs = Object.keys(st.marks); const o = App.overall(st);
    const ct = DB.teacherById[DB.sections.find(s => s.id === st.classId).classTeacher];
    const classmates = DB.students.filter(s => s.classId === st.classId);
    const rank = classmates.map(s => App.overall(s)).sort((a, b) => b - a).indexOf(o) + 1;
    el.innerHTML = pageHead(role === 'parent' ? 'Marks & Report Card' : (App.isKid() ? '⭐ My Marks' : 'My Marks'), `${esc(st.name)} · ${DB.gradeById[st.grade].label} – ${st.section} · Roll ${st.roll}`, `<button class="btn" id="rc-print">${icon('print', 'sm')} Print report card</button>`) + `
      <div class="kpi-row mb">${stat({ icon: 'award', tint: 'indigo', label: 'Overall', value: o + '%', sub: 'Grade ' + DB.letter(o) })}${stat({ icon: 'trophy', tint: 'amber', label: 'Class rank', value: '#' + rank, sub: 'of ' + classmates.length + ' students' })}${stat({ icon: 'trending', tint: 'teal', label: 'Best subject', value: DB.subjects[subs.slice().sort((a, b) => App.pct(st, b) - App.pct(st, a))[0]].short, sub: Math.max(...subs.map(s => App.pct(st, s))) + '%' })}${stat({ icon: 'calendar', tint: 'pink', label: 'Attendance', value: st.attendance + '%' })}</div>
      <div class="card pad0" id="rc"><div style="padding:20px 22px;display:flex;align-items:center;gap:14px;border-bottom:1px solid var(--border)"><span class="logo">${icon('graduation')}</span><div class="grow"><h2>${esc(DB.school.name)}</h2><div class="subtle">Progress Report · ${DB.school.currentYear} · ${DB.school.currentTerm} (provisional)</div></div><div style="text-align:right"><b>${esc(st.name)}</b><div class="subtle">${st.id} · ${st.classId}</div></div></div>
        <table class="tbl"><thead><tr><th>Subject</th>${DB.assessments.map(a => `<th class="num">${a.name}<br><small>/ ${a.max}</small></th>`).join('')}<th class="num">Total %</th><th class="center">Grade</th><th>Teacher's remark</th></tr></thead><tbody>${subs.map(s => { const p = App.pct(st, s); const fb = DB.teacherFeedback.find(f => f.student === st.id && f.subject === s); return `<tr><td>${subjectChip(s)}</td>${DB.assessments.map(a => `<td class="num">${App.marks(st, s, a.id)}</td>`).join('')}<td class="num"><b>${p}%</b></td><td class="center"><span class="badge ${p >= 81 ? 'good' : p >= 51 ? 'info' : 'warn'}">${DB.letter(p)}</span></td><td class="subtle" style="max-width:260px">${fb ? esc(fb.text.split('.')[0]) + '.' : 'Consistent effort.'}</td></tr>`; }).join('')}</tbody></table>
        <div style="padding:14px 22px;display:flex;gap:30px;flex-wrap:wrap;border-top:1px solid var(--border)" class="subtle"><span>Class teacher: <b style="color:var(--text)">${esc(ct.full)}</b></span><span>Overall: <b style="color:var(--text)">${o}% (${DB.letter(o)})</b></span><span>Attendance: <b style="color:var(--text)">${st.attendance}%</b></span></div></div>
      <div class="card mt"><div class="card-head"><h3>Performance across assessments</h3></div><div class="chart-box"><canvas id="rc-ch"></canvas></div></div>`;
    $('#rc-print', el).onclick = () => window.print();
    chart($('#rc-ch', el), { type: 'line', data: { labels: DB.assessments.map(a => a.name), datasets: subs.slice(0, 6).map((s, i) => ({ label: DB.subjects[s].short, data: DB.assessments.map(a => Math.round(App.marks(st, s, a.id) / a.max * 100)), borderColor: PALETTE[i], backgroundColor: PALETTE[i], pointRadius: 3 })) }, options: { scales: scalesY(100, '%'), plugins: { legend: { position: 'bottom' } } } });
  }
})();
