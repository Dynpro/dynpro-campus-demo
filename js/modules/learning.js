/* =========================================================================
   Learning Centre: Skill-Based Practice, Placement Tests, Reading & Listening
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, bar, ring, stat, subIcon, status, chart, PALETTE, modal, toast, pageHead, confetti, TTS } = UI;
  const S = () => State.get();
  const L = ['A', 'B', 'C', 'D'];

  /* ============================ Skill Practice ============================ */
  Nav.register('practice', {
    title: 'Skill Practice',
    render(el, param, role) {
      if (param) return role === 'student' ? session(el, param, role) : skillOverview(el, param, role);
      if (role !== 'student') return skillLibrary(el, role);
      const st = App.student();
      let grade = role === 'student' ? st.grade : (S().pracGrade || 'VIII');
      let sub = null;
      function draw() {
        const subs = DB.gradeSubjects(grade);
        if (!sub || !subs.includes(sub)) sub = subs[0];
        const all = subs.flatMap(s => DB.allSkills(grade, s));
        const rec = all.filter(k => { const v = App.skillScore(k.id); return v > 0 && v < 80; }).slice(0, 3).concat(all.filter(k => App.skillScore(k.id) === 0 && k.detailed).slice(0, 1));
        const mastered = all.filter(k => App.skillScore(k.id) >= 90).length;
        const log = S().practiceLog.filter(l => l.student === st.id);
        el.innerHTML = pageHead(App.isKid() ? '🎯 Practice & Play' : 'Skill-Based Practice', role === 'student' ? `Practise skills at your own pace. Reach a SmartScore of 90 to master a skill, and 100 to earn a 🏅.` : 'Preview the student practice experience for any grade and subject.', role !== 'student' ? `<select class="select sm" id="pg" style="width:auto">${UI.opts(DB.grades.map(g => [g.id, g.label]), grade)}</select>` : '') + `
          <div class="grid g-3-2 mb">
            <div class="card"><div class="card-head"><h3>${App.isKid() ? '⭐ Try these next' : 'Recommended for you'}</h3><span class="subtle">Based on recent practice and test results</span></div>
              <div class="grid g2">${rec.map(k => { const v = App.skillScore(k.id); return `<div class="card hover" data-go="practice:${k.id}" style="padding:14px"><div class="row">${subIcon(k.subject, 34)}<div class="grow"><div class="li-title">${esc(k.name)}</div><div class="li-sub">${k.code} · ${DB.subjects[k.subject].short}</div></div></div><div class="row" style="margin-top:10px"><div class="grow">${bar(v, DB.subjects[k.subject].color, 'thin')}</div><b class="smart">${v || 'New'}</b></div></div>`; }).join('')}</div>
            </div>
            <div class="card"><div class="card-head"><h3>Practice summary</h3></div>
              <div class="row" style="justify-content:space-around">${ring(Math.round(mastered / all.length * 100), 110, 'var(--primary)', mastered, 'mastered')}<div class="col" style="gap:6px"><div><b style="font-size:20px">${all.length}</b> <span class="subtle">skills in ${DB.gradeById[grade].label}</span></div><div><b style="font-size:20px">${log.reduce((t, l) => t + l.questions, 0) + 342}</b> <span class="subtle">questions answered</span></div><div><b style="font-size:20px">${Math.round((log.reduce((t, l) => t + l.seconds, 0) + 41400) / 3600)} h</b> <span class="subtle">time practised</span></div></div></div>
            </div>
          </div>
          <div class="tabs" id="ptabs">${subs.map(s => `<button class="tab ${s === sub ? 'active' : ''}" data-s="${s}">${App.isKid() ? DB.subjects[s].emoji + ' ' : ''}${DB.subjects[s].name}</button>`).join('')}</div>
          <div class="tree">${DB.curriculum(grade, sub).map((c, i) => `<div class="chapter ${i < 2 ? 'open' : ''}"><div class="chapter-head"><div class="ch-no">${c.no}</div><div class="grow li-title">${esc(c.name)}</div><span class="subtle">${c.topics.flatMap(t => t.skills).filter(k => App.skillScore(k.id) >= 90).length}/${c.skillCount} mastered</span>${icon('chevron-right', 'chev')}</div><div class="chapter-body">${c.topics.flatMap(t => t.skills).map(k => { const v = App.skillScore(k.id); return `<div class="skill-row" data-go="practice:${k.id}"><span class="skill-code">${k.code}</span><span class="grow">${esc(k.name)}</span>${UI.ncertTag(k)}${v >= 100 ? '<span class="medal">🏅</span>' : v >= 90 ? '<span class="medal">⭐</span>' : ''}<div style="width:90px">${bar(v, UI.pctColor(v), 'thin')}</div><span class="smart" style="color:${v ? UI.pctColor(v) : 'var(--text-3)'}">${v || '—'}</span></div>`; }).join('')}</div></div>`).join('')}</div>`;
        $$('.chapter-head', el).forEach(h => h.onclick = () => h.parentElement.classList.toggle('open'));
        $$('[data-s]', el).forEach(b => b.onclick = () => { sub = b.dataset.s; draw(); });
        const pg = $('#pg', el); if (pg) pg.onchange = () => { grade = pg.value; S().pracGrade = grade; State.save(); sub = null; draw(); };
      }
      draw();
    }
  });

  /* ---- Staff view of practice: teachers don't take quizzes. They see the skill library with
         class mastery, the answer key, and actions (assign, print, project). "Try as a student"
         is still available as an optional preview. ---- */
  function staffClass(grade) {
    const t = App.role === 'teacher' ? App.teacher() : null;
    const mine = t && t.classes.find(c => c.split('-')[0] === grade);
    const pref = S().libClass && S().libClass[grade];
    return pref || mine || grade + '-A';
  }
  function classSkillStats(k, cls) {
    const roster = App.classStudents(cls);
    const vals = roster.map(s => ({ s, v: App.skillScore(k.id, s) }));
    const n = vals.length || 1;
    return { roster, vals, avg: Math.round(vals.reduce((a, x) => a + x.v, 0) / n), mastered: vals.filter(x => x.v >= 90).length, below: vals.filter(x => x.v < 70).length, notStarted: vals.filter(x => !x.v).length };
  }
  function staffClassesFor(grade) {
    const t = App.role === 'teacher' ? App.teacher() : null;
    const list = t ? t.classes.filter(c => c.split('-')[0] === grade) : [];
    return list.length ? list : ['A', 'B'].map(s => grade + '-' + s).filter(c => App.classStudents(c).length);
  }

  function skillLibrary(el, role) {
    let grade = S().pracGrade || 'VIII';
    let sub = null;
    function draw() {
      const subs = DB.gradeSubjects(grade);
      if (!sub || !subs.includes(sub)) sub = (role === 'teacher' && subs.includes(App.teacher().subject)) ? App.teacher().subject : subs[0];
      const cls = staffClass(grade);
      const classes = staffClassesFor(grade);
      const skills = DB.allSkills(grade, sub);
      const stats = new Map(skills.map(k => [k.id, classSkillStats(k, cls)]));
      const weakest = skills.filter(k => stats.get(k.id).roster.length).sort((a, b) => stats.get(a.id).avg - stats.get(b.id).avg).slice(0, 4);
      const avgAll = skills.length ? Math.round(skills.reduce((t, k) => t + stats.get(k.id).avg, 0) / skills.length) : 0;
      const mastered = skills.filter(k => stats.get(k.id).avg >= 90).length;
      el.innerHTML = pageHead('Skill Library', 'Students practise the skills; you see how your class is doing, check the answer key and assign practice. No need to take the quizzes yourself.',
        `<select class="select sm" id="pg" style="width:auto" aria-label="Grade">${UI.opts(DB.grades.map(g => [g.id, g.label]), grade)}</select>${classes.length ? `<select class="select sm" id="pc" style="width:auto" aria-label="Class">${UI.opts(classes, cls)}</select>` : ''}`) + `
        <div class="callout info mb">${icon('info')}<span><b>How this works:</b> students practise skills and earn a SmartScore. Here you see each skill's <b>class average</b> for ${esc(cls)}. Open a skill to see the questions with answers, who is struggling, and to assign it, print it as a worksheet or project it in class.</span></div>
        <div class="grid g-3-2 mb">
          <div class="card"><div class="card-head"><h3>Needs attention in ${esc(cls)}</h3><span class="subtle">Lowest class averages · ${DB.subjects[sub].name}</span></div>
            <div class="grid g2">${weakest.map(k => { const s = stats.get(k.id); return `<div class="card hover" data-go="practice:${k.id}" style="padding:14px"><div class="row">${subIcon(k.subject, 34)}<div class="grow"><div class="li-title">${esc(k.name)}</div><div class="li-sub">${k.code} · ${s.below} of ${s.roster.length} students below 70</div></div></div><div class="row" style="margin-top:10px"><div class="grow">${bar(s.avg, UI.pctColor(s.avg), 'thin')}</div><b class="smart">${s.avg}</b></div></div>`; }).join('') || UI.empty('users', 'No students in this class')}</div>
          </div>
          <div class="card"><div class="card-head"><h3>Class summary</h3><span class="subtle">${esc(cls)} · ${DB.subjects[sub].name}</span></div>
            <div class="row" style="justify-content:space-around">${ring(avgAll, 110, UI.pctColor(avgAll), avgAll, 'class avg')}<div class="col" style="gap:6px"><div><b style="font-size:20px">${skills.length}</b> <span class="subtle">skills</span></div><div><b style="font-size:20px">${mastered}</b> <span class="subtle">mastered by the class (avg ≥ 90)</span></div><div><b style="font-size:20px">${App.classStudents(cls).length}</b> <span class="subtle">students</span></div></div></div>
          </div>
        </div>
        <div class="tabs" id="ptabs">${subs.map(s => `<button class="tab ${s === sub ? 'active' : ''}" data-s="${s}">${DB.subjects[s].name}</button>`).join('')}</div>
        <div class="tree">${DB.curriculum(grade, sub).map((c, i) => `<div class="chapter ${i < 2 ? 'open' : ''}"><div class="chapter-head"><div class="ch-no">${c.no}</div><div class="grow li-title">${esc(c.name)}</div><span class="subtle">${c.skillCount} skills</span>${icon('chevron-right', 'chev')}</div><div class="chapter-body">${c.topics.flatMap(t => t.skills).map(k => { const s = stats.get(k.id) || classSkillStats(k, cls); return `<div class="skill-row" data-go="practice:${k.id}"><span class="skill-code">${k.code}</span><span class="grow">${esc(k.name)}</span>${UI.ncertTag(k)}<span class="subtle" style="white-space:nowrap">${s.mastered} mastered · ${s.below} below 70</span><div style="width:90px">${bar(s.avg, UI.pctColor(s.avg), 'thin')}</div><span class="smart" style="color:${UI.pctColor(s.avg)}" title="Class average SmartScore">${s.avg}</span></div>`; }).join('')}</div></div>`).join('')}</div>`;
      $$('.chapter-head', el).forEach(h => h.onclick = () => h.parentElement.classList.toggle('open'));
      $$('[data-s]', el).forEach(b => b.onclick = () => { sub = b.dataset.s; draw(); });
      $('#pg', el).onchange = e => { grade = e.target.value; S().pracGrade = grade; State.save(); sub = null; draw(); };
      const pc = $('#pc', el); if (pc) pc.onchange = () => { S().libClass = Object.assign(S().libClass || {}, { [grade]: pc.value }); State.save(); draw(); };
    }
    draw();
  }

  function skillOverview(el, skillId, role) {
    const skill = DB.findSkill(skillId);
    if (!skill) { el.innerHTML = UI.empty('alert', 'Skill not found'); return; }
    let cleanup = null;
    const subj = DB.subjects[skill.subject];
    const qs = DB.questionsFor(skill, 8);
    const cls = staffClass(skill.grade);
    const st = classSkillStats(skill, cls);
    const sorted = st.vals.slice().sort((a, b) => a.v - b.v);
    const keyHTML = q => {
      const t = qType(q);
      const opts = (t === 'mcq' || t === 'tf') ? `<div class="options${t === 'tf' ? ' tf' : ''}" style="margin:8px 0">${(t === 'tf' ? ['True', 'False'] : q.options).map((o, i) => `<div class="opt${i === q.answer ? ' correct' : ''}" style="cursor:default"><span class="ol">${t === 'tf' ? (i ? '✗' : '✓') : L[i]}</span><span>${esc(o)}</span></div>`).join('')}</div>` : `<div class="callout good" style="margin:8px 0">${icon('check-circle')}<div>Answer: <b>${esc(answerText(q))}</b></div></div>`;
      return opts;
    };
    function draw() {
      el.innerHTML = pageHead(esc(skill.name), `${skill.code} · ${DB.gradeById[skill.grade].label} · ${subj.name} · ${esc(skill.chapter)} ${UI.ncertTag(skill)}`,
        `<button class="btn" id="so-try">${icon('eye', 'sm')} Try as a student</button><button class="btn" id="so-print">${icon('print', 'sm')} Print worksheet</button><button class="btn" id="so-proj">${icon('monitor', 'sm')} Project in class</button><button class="btn primary" id="so-assign">${icon('send', 'sm')} Assign practice</button>`,
        [['Skill Library', 'practice'], [DB.gradeById[skill.grade].label], [subj.name, 'curriculum:' + skill.subject], [skill.chapter], [skill.code]]) + `
        <div class="grid g-3-2">
          <div class="card"><div class="card-head"><h3>Questions & answer key</h3><span class="subtle">${qs.length} questions students may see · correct answers highlighted</span></div>
            <div class="list">${qs.map((q, i) => `<div class="li" style="display:block;padding:14px 0"><div class="row between"><b>${i + 1}. ${esc(q.q)}</b><span class="badge">${TYPE_LABEL[qType(q)]}</span></div>${keyHTML(q)}${q.hint ? `<div class="subtle">${icon('bulb', 'sm')} Hint shown to students: ${esc(q.hint)}</div>` : ''}${(q.steps && q.steps.length) || q.explain ? `<details style="margin-top:6px"><summary class="link" style="cursor:pointer">Step-by-step solution</summary>${stepsHTML(q)}</details>` : ''}</div>`).join('')}</div>
          </div>
          <div class="col">
            <div class="card"><div class="card-head"><h3>Class ${esc(cls)}</h3><span class="subtle">SmartScore on this skill</span></div>
              <div class="row" style="justify-content:space-around;margin-bottom:12px">${ring(st.avg, 100, UI.pctColor(st.avg), st.avg, 'class avg')}<div class="col" style="gap:6px"><div><b style="font-size:18px">${st.mastered}</b> <span class="subtle">mastered (90+)</span></div><div><b style="font-size:18px">${st.below}</b> <span class="subtle">below 70</span></div><div><b style="font-size:18px">${st.notStarted}</b> <span class="subtle">not started</span></div></div></div>
              <div class="list" style="max-height:340px;overflow:auto">${sorted.map(x => `<div class="li" style="padding:6px 0">${UI.avatar(x.s.name, 'sm')}<span class="grow">${esc(x.s.name)}</span><div style="width:80px">${bar(x.v, UI.pctColor(x.v), 'thin')}</div><b class="smart" style="width:34px;text-align:right;color:${x.v ? UI.pctColor(x.v) : 'var(--text-3)'}">${x.v || '—'}</b></div>`).join('') || UI.empty('users', 'No students in this class')}</div>
            </div>
            <div class="card"><div class="li-title" style="margin-bottom:6px">${icon('bulb', 'sm')} Teaching support</div><div class="col" style="gap:6px">
              <button class="btn sm" id="so-ai">${icon('sparkles', 'sm')} Explain this skill (AI Tutor)</button>
              <button class="btn sm" data-go="lesson-builder">${icon('layers', 'sm')} Build a lesson on it</button>
              <button class="btn sm" data-go="class-analytics">${icon('chart', 'sm')} Class analytics</button>
            </div></div>
          </div>
        </div>`;
      $('#so-try', el).onclick = () => { cleanup = session(el, skillId, role, () => draw()); };
      $('#so-ai', el).onclick = () => window.Tutor && Tutor.open({ skill, question: qs[0], mode: 'explain' });
      const lesson = () => ({ title: skill.name, subject: skill.subject, classId: cls, duration: 40, sections: [{ type: 'heading', text: skill.name }, { type: 'text', text: `${skill.code} · ${skill.chapter}. Work through these questions together, then practise independently.` }, { type: 'qset', skill: skill.id, count: 6 }] });
      $('#so-print', el).onclick = () => window.LessonTools && LessonTools.printWorksheet(lesson());
      $('#so-proj', el).onclick = () => window.LessonTools && LessonTools.projector(lesson());
      $('#so-assign', el).onclick = () => assignSkill(skill, cls, st);
    }
    draw();
    return () => cleanup && cleanup();
  }

  function assignSkill(skill, cls, st) {
    const t = App.teacher();
    modal({ title: 'Assign skill practice', icon: 'send', okText: 'Assign', body: `
      <p class="muted">Students will practise <b>${esc(skill.code)} ${esc(skill.name)}</b> on their own. You'll see their SmartScores here and in the gradebook.</p>
      <div class="form-grid">
        <div class="field full"><label>Assign to</label><select class="select" name="target" id="as-tg">${UI.opts([['all', `Whole class ${cls} (${st.roster.length})`], ['below', `Students below 70 (${st.below})`], ['pick', 'Choose students']], st.below ? 'below' : 'all')}</select></div>
        <div class="field full hidden" id="as-pick"><div style="max-height:160px;overflow:auto;border:1px solid var(--border);border-radius:10px;padding:8px;display:grid;grid-template-columns:1fr 1fr;gap:4px">${st.vals.map(x => `<label class="row" style="font-size:13px;gap:6px"><input type="checkbox" name="who" value="${x.s.id}">${esc(x.s.name)} <span class="subtle">${x.v || '–'}</span></label>`).join('')}</div></div>
        <div class="field"><label>Target SmartScore</label><select class="select" name="goal">${UI.opts(['70', '80', '90'], '80')}</select></div>
        <div class="field"><label>Due date</label><input class="input" type="date" name="due" value="2026-12-21"></div>
      </div>`,
      onOpen: m => { $('#as-tg', m).onchange = e => $('#as-pick', m).classList.toggle('hidden', e.target.value !== 'pick'); },
      onOk: m => {
        const d = UI.formData(m);
        let who = d.target === 'all' ? st.roster : d.target === 'below' ? st.vals.filter(x => x.v < 70).map(x => x.s) : st.roster.filter(s => (d.who || []).includes(s.id));
        if (!who.length) { toast('Select at least one student', 'bad'); return false; }
        const a = { title: `Practice: ${skill.name}`, subject: skill.subject, classId: cls, teacher: t.id, chapter: skill.chapter, due: d.due, points: 10, type: 'Practice', target: d.target === 'all' ? 'Whole class' : who.length + ' students', instructions: `Practise ${skill.code} until you reach a SmartScore of ${d.goal}.`, skill: skill.id };
        if (d.target !== 'all') a.students = who.map(s => s.id);
        Flow.assign(a);
        toast(`Practice assigned to ${who.length} students in ${cls} · target ${d.goal} by ${UI.fmtDate(d.due, 'short')}`);
      } });
  }

  // ---- question-type helpers (MCQ, True/False, Fill in the blank, Numerical) ----
  const TYPE_LABEL = { mcq: 'Multiple choice', tf: 'True or false', fill: 'Fill in the blank', num: 'Numerical answer' };
  const qType = q => q.type || 'mcq';
  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/[−–]/g, '-').replace(/[\s,.;:!?'"“”‘’]/g, '');
  const toNum = s => { const t = String(s || '').trim().replace(/,/g, '').replace(/[−–]/g, '-').replace(/[^\d.\-/]/g, ''); if (/^-?\d+\/\d+$/.test(t)) { const [a, b] = t.split('/'); return +a / +b; } return t === '' ? NaN : +t; };
  function answerText(q) {
    const t = qType(q);
    if (t === 'fill') return q.accept[0];
    if (t === 'num') return (q.unit === '₹' ? '₹' : '') + q.value + (q.unit && q.unit !== '₹' ? ' ' + q.unit : '');
    return q.options[q.answer];
  }
  function isCorrect(q, picked, typed) {
    const t = qType(q);
    if (t === 'fill') return q.accept.some(a => norm(a) === norm(typed));
    if (t === 'num') { const v = toNum(typed); return !isNaN(v) && Math.abs(v - q.value) <= (q.tol || 0) + 1e-9; }
    return picked === q.answer;
  }
  function stepsHTML(q) {
    const steps = q.steps && q.steps.length ? q.steps : (q.explain ? [q.explain] : []);
    return steps.length ? `<div class="steps"><div class="steps-h">${icon('list', 'sm')} Step-by-step solution</div><ol>${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>` : '';
  }
  UI.practiceHelpers = { qType, answerText, isCorrect, stepsHTML, TYPE_LABEL };

  function session(el, skillId, role, onBack) {
    const skill = DB.findSkill(skillId);
    if (!skill) { el.innerHTML = UI.empty('alert', 'Skill not found'); return; }
    const kid = App.isKid() || DB.isKidGrade(skill.grade);
    const st = App.student();
    const saving = role === 'student';
    const qs = DB.questionsFor(skill, 8);
    const startScore = saving ? App.skillScore(skill.id) : 0;
    let score = startScore >= 100 ? 0 : startScore;
    let qi = 0, correct = 0, answered = 0, streak = 0, pts = 0, hintUsed = false, picked = null;
    const log = [];
    const t0 = Date.now();
    let timer;
    const subj = DB.subjects[skill.subject];
    el.innerHTML = pageHead(`${kid ? subj.emoji + ' ' : ''}${esc(skill.name)}`, `${skill.code} · ${DB.gradeById[skill.grade].label} · ${subj.name} · ${esc(skill.chapter)} ${UI.ncertTag(skill)}${saving ? '' : ' · <b>Student preview, nothing is saved</b>'}`, `<button class="btn" id="pr-tutor">${icon('sparkles', 'sm')} AI Tutor</button>${onBack ? `<button class="btn" id="pr-back">${icon('arrow-left', 'sm')} Back to teacher view</button>` : `<button class="btn" data-go="practice">${icon('arrow-left', 'sm')} All skills</button>`}`, [['Learning Centre', 'practice'], [DB.gradeById[skill.grade].label], [subj.name, 'curriculum:' + skill.subject], [skill.chapter], [skill.code]]) + `
      <div class="practice"><div class="card q-card" id="qc"></div>
        <div class="col">
          <div class="card smart-score"><div class="subtle" style="font-weight:700;letter-spacing:.06em">SMARTSCORE</div><div class="big" id="ss">${score}</div><div style="margin-top:10px">${bar(score, null, 'thick')}</div><div class="subtle" style="margin-top:6px" id="ss-msg">Reach 90 to master this skill</div></div>
          <div class="card"><div class="readout" style="grid-template-columns:1fr 1fr">
            <div><span>Questions</span><b id="r-q">0</b></div><div><span>Time</span><b id="r-t">00:00</b></div>
            <div><span>Correct</span><b id="r-c">0</b></div><div><span>Points</span><b id="r-p">+0</b></div>
          </div></div>
          <div class="card"><div class="li-title" style="margin-bottom:6px">${icon('bulb', 'sm')} Learn with</div><div class="col" style="gap:6px">
            <button class="btn sm" id="pr-ask">${icon('sparkles', 'sm')} Explain this skill (AI Tutor)</button>
            <button class="btn sm" data-go="library">${icon('book', 'sm')} Textbook chapter</button>
            ${['science', 'biology', 'evs'].includes(skill.subject) ? `<button class="btn sm" data-go="learn3d">${icon('cube', 'sm')} 3D model</button>` : ''}
            ${['science', 'physics', 'chemistry'].includes(skill.subject) ? `<button class="btn sm" data-go="labs">${icon('flask', 'sm')} Virtual lab</button>` : ''}
          </div></div>
        </div></div>`;
    const qc = $('#qc', el);
    const tutor = mode => window.Tutor && Tutor.open({ skill, question: qs[qi], mode });
    $('#pr-tutor', el).onclick = () => tutor('explain');
    $('#pr-ask', el).onclick = () => tutor('explain');
    if (onBack) $('#pr-back', el).onclick = () => { clearInterval(timer); onBack(); };
    timer = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); const n = $('#r-t', el); if (n) n.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }, 1000);
    function updateSide() {
      $('#ss', el).textContent = score;
      $('.smart-score .bar i', el).style.width = score + '%';
      $('#ss-msg', el).textContent = score >= 100 ? 'Perfect! Skill mastered 🏅' : score >= 90 ? 'Mastered! Keep going for 100' : score >= 70 ? 'Excellent! You\'re in the challenge zone' : 'Reach 90 to master this skill';
      $('#r-q', el).textContent = answered; $('#r-c', el).textContent = correct; $('#r-p', el).textContent = '+' + pts;
    }
    function showQ() {
      const q = qs[qi]; picked = null; hintUsed = false;
      const t = qType(q);
      let body;
      if (t === 'mcq') body = `<div class="q-text">${esc(q.q)}</div><div class="options">${q.options.map((o, i) => `<button class="opt" data-o="${i}"><span class="ol">${L[i]}</span><span>${esc(o)}</span></button>`).join('')}</div>`;
      else if (t === 'tf') body = `<div class="q-text">${esc(q.q)}</div><div class="options tf">${['True', 'False'].map((o, i) => `<button class="opt" data-o="${i}"><span class="ol">${i ? '✗' : '✓'}</span><span>${o}</span></button>`).join('')}</div>`;
      else if (t === 'fill') {
        const parts = q.q.split('____');
        body = parts.length > 1 ? `<div class="q-text fill-line">${esc(parts[0])}<input class="blank-in" id="ans" autocomplete="off" spellcheck="false" aria-label="Your answer" placeholder="type here">${esc(parts.slice(1).join('____'))}</div>` : `<div class="q-text">${esc(q.q)}</div><input class="input blank-in" id="ans" autocomplete="off" aria-label="Your answer">`;
      } else body = `<div class="q-text">${esc(q.q)}</div><div class="num-wrap">${q.unit === '₹' ? '<span class="unit">₹</span>' : ''}<input class="input num-in" id="ans" inputmode="decimal" autocomplete="off" placeholder="Enter a number" aria-label="Your numerical answer">${q.unit && q.unit !== '₹' ? `<span class="unit">${esc(q.unit)}</span>` : ''}</div><div class="subtle" style="margin-top:6px">${icon('info', 'sm')} Type a number. Fractions like 3/4 and decimals are accepted.</div>`;
      qc.innerHTML = `<div class="row between"><span class="q-num">Question ${qi + 1} of ${qs.length} · <span class="q-type">${TYPE_LABEL[t]}</span></span>${streak >= 2 ? `<span class="badge warn">🔥 ${streak} in a row</span>` : ''}</div>
        ${body}
        <div class="feedback" id="fb"></div>
        <div class="q-actions"><button class="btn ghost" id="hint">${icon('bulb', 'sm')} Hint</button><button class="btn ghost" id="ask">${icon('sparkles', 'sm')} Ask tutor</button>${TTS.supported ? `<button class="btn ghost" id="say">${icon('volume', 'sm')} Read aloud</button>` : ''}<span class="grow"></span><button class="btn primary lg" id="submit" disabled>Submit</button></div>`;
      const sub = $('#submit', qc);
      $$('.opt', qc).forEach(b => b.onclick = () => { picked = +b.dataset.o; $$('.opt', qc).forEach(x => x.classList.toggle('selected', x === b)); sub.disabled = false; });
      const inp = $('#ans', qc);
      if (inp) { inp.oninput = () => { sub.disabled = !inp.value.trim(); }; inp.onkeydown = e => { if (e.key === 'Enter' && inp.value.trim()) check(q); }; setTimeout(() => inp.focus(), 30); }
      $('#hint', qc).onclick = () => { if (!q.hint) { toast('No hint for this one. You can do it!', 'info'); return; } hintUsed = true; $('#fb', qc).innerHTML = `<div class="callout info">${icon('bulb')}<div><b>Hint:</b> ${esc(q.hint)}</div></div>`; };
      $('#ask', qc).onclick = () => { hintUsed = true; window.Tutor && Tutor.open({ skill, question: q, mode: 'hint' }); };
      const say = $('#say', qc); if (say) say.onclick = () => TTS.speak(q.q.replace(/____/g, 'blank').replace(/[^\w\s?.,'’-]/g, ' ') + (t === 'mcq' ? '. Options: ' + q.options.join(', ') : ''));
      sub.onclick = () => check(q);
    }
    function check(q) {
      const t = qType(q);
      const inp = $('#ans', qc);
      const typed = inp ? inp.value.trim() : null;
      if (inp && !typed) return;
      answered++;
      const ok = isCorrect(q, picked, typed);
      if (t === 'mcq' || t === 'tf') $$('.opt', qc).forEach((b, i) => { b.disabled = true; if (i === q.answer) b.classList.add('correct'); else if (i === picked) b.classList.add('wrong'); });
      if (inp) { inp.disabled = true; inp.classList.add(ok ? 'is-correct' : 'is-wrong'); }
      if (ok) { correct++; streak++; const inc = Math.max(4, Math.round((100 - score) * (hintUsed ? 0.14 : 0.26))); score = Math.min(100, score + inc); const p = hintUsed ? 5 : 10 + Math.min(10, streak * 2); pts += p; }
      else { streak = 0; score = Math.max(0, score - Math.max(4, Math.round(score * 0.1))); }
      log.push({ q: q.q, type: t, ok, picked: inp ? typed : (q.options[picked] || '—'), answer: answerText(q), explain: q.explain, steps: q.steps });
      $('#fb', qc).innerHTML = (ok
        ? `<div class="callout good">${icon('check-circle')}<div><b>${kid ? ['🎉 Awesome!', '🌟 Super star!', '👏 Well done!'][answered % 3] : ['Correct!', 'Excellent!', 'Great work!'][answered % 3]}</b> ${esc(q.explain || '')} <button class="link" id="show-steps">Show steps</button></div></div><div id="steps-box" class="hidden">${stepsHTML(q)}</div>`
        : `<div class="callout bad">${icon('x-circle')}<div><b>${kid ? 'Oops! Let\'s learn from this 💪' : 'Not quite.'}</b> The correct answer is <b>${esc(answerText(q))}</b>.</div></div>${stepsHTML(q)}`);
      const ss = $('#show-steps', qc); if (ss) ss.onclick = () => { $('#steps-box', qc).classList.toggle('hidden'); };
      $('.q-actions', qc).innerHTML = `${ok ? '' : `<button class="btn ghost" id="why">${icon('sparkles', 'sm')} Explain differently</button>`}<span class="grow"></span><button class="btn primary lg" id="next">${qi + 1 < qs.length && score < 100 ? 'Next question' : 'See results'} ${icon('arrow-right', 'sm')}</button>`;
      const why = $('#why', qc); if (why) why.onclick = () => window.Tutor && Tutor.open({ skill, question: q, mode: 'explain' });
      $('#next', qc).onclick = () => { qi++; if (qi < qs.length && score < 100) showQ(); else finish(); };
      $('#next', qc).focus();
      updateSide();
    }
    function finish() {
      clearInterval(timer);
      const secs = Math.round((Date.now() - t0) / 1000);
      const acc = Math.round(correct / Math.max(1, answered) * 100);
      if (saving) {
        const key = st.id + '|' + skill.id;
        S().skillScores[key] = Math.max(score, startScore >= 100 ? 100 : 0, score);
        S().practiceLog.push({ student: st.id, skill: skill.id, score, questions: answered, correct, seconds: secs, date: new Date().toISOString() });
        State.save();
        App.addPoints(pts);
        App.earnBadge('b1');
        if (score >= 90) confetti();
      }
      const byType = {}; log.forEach(l => { const b = (byType[l.type] = byType[l.type] || [0, 0]); b[1]++; if (l.ok) b[0]++; });
      const nextSkill = DB.allSkills(skill.grade, skill.subject).find(k => k.id !== skill.id && App.skillScore(k.id) < 90 && k.detailed) || DB.allSkills(skill.grade, skill.subject).find(k => k.id !== skill.id);
      qc.innerHTML = `<div class="result-hero"><div class="trophy">${score >= 90 ? '🏆' : acc >= 60 ? '🌟' : '💪'}</div><h1>${score >= 90 ? 'Skill mastered!' : acc >= 60 ? 'Great practice session!' : 'Good effort, keep practising!'}</h1><p class="muted">${esc(skill.name)} · ${skill.code}</p>
        <div class="row" style="justify-content:center;gap:28px;margin:22px 0;flex-wrap:wrap">${ring(score, 110, UI.pctColor(score), score, 'SmartScore')}${ring(acc, 110, 'var(--teal)', acc + '%', 'accuracy')}${ring(100, 110, '#F59E0B', '+' + pts, 'points')}</div>
        <div class="summary-grid"><div><span>Questions</span><b>${answered}</b></div><div><span>Correct</span><b>${correct}</b></div><div><span>Time</span><b>${Math.floor(secs / 60)}m ${secs % 60}s</b></div><div><span>SmartScore change</span><b>${score - (startScore >= 100 ? 0 : startScore) >= 0 ? '+' : ''}${score - (startScore >= 100 ? 0 : startScore)}</b></div></div>
        <div class="tag-row" style="justify-content:center;margin:14px 0">${Object.entries(byType).map(([k, v]) => `<span class="badge ${v[0] === v[1] ? 'good' : 'info'}">${TYPE_LABEL[k]}: ${v[0]}/${v[1]}</span>`).join('')}</div>
        <div class="row" style="justify-content:center;flex-wrap:wrap"><button class="btn" id="again">${icon('refresh', 'sm')} Practise again</button><button class="btn" id="review">${icon('eye', 'sm')} Review answers</button>${nextSkill ? `<button class="btn primary" data-go="practice:${nextSkill.id}">${icon('target', 'sm')} Next skill: ${esc(nextSkill.code)}</button>` : `<button class="btn primary" data-go="practice">${icon('target', 'sm')} More skills</button>`}</div></div><div id="rev"></div>`;
      $('#again', qc).onclick = () => Nav.route();
      $('#review', qc).onclick = () => { $('#rev', qc).innerHTML = `<div class="divider"></div><div class="list">${log.map((l, i) => `<div class="li" style="align-items:flex-start"><div class="li-ic ${l.ok ? 'tint-good' : 'tint-bad'}">${icon(l.ok ? 'check' : 'x', 'sm')}</div><div class="grow"><div class="li-title">${i + 1}. ${esc(l.q)} <span class="badge">${TYPE_LABEL[l.type]}</span></div><div class="li-sub">Your answer: <b>${esc(l.picked)}</b>${l.ok ? '' : ' · Correct: <b>' + esc(l.answer) + '</b>'}</div>${l.steps && l.steps.length ? `<ol class="subtle" style="margin:4px 0 0;padding-left:18px">${l.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : `<div class="subtle">${esc(l.explain || '')}</div>`}</div></div>`).join('')}</div>`; };
    }
    showQ(); updateSide();
    return () => clearInterval(timer);
  }

  /* ============================ Placement Tests (adaptive) ============================ */
  Nav.register('placement', {
    title: 'Placement Tests',
    render(el, param) {
      if (param && DB.placement[param]) return runPlacement(el, param);
      const st = App.student();
      el.innerHTML = pageHead('Adaptive Placement Tests', 'Diagnostic assessments that adapt to your answers, find your learning level and recommend where to start.') + `
        <div class="grid g3">${Object.entries(DB.placement).map(([k, p]) => { const done = S().placementDone[st.id + '|' + k]; return `<div class="card">
          <div class="row">${subIcon(k, 48)}<div class="grow"><h3>${p.title}</h3><div class="subtle">${p.ask} adaptive questions · ~${Math.round(p.ask * 1.2)} min · ${p.strands.length} strands</div></div></div>
          <div class="tag-row mt">${p.strands.map(s => `<span class="badge">${s}</span>`).join('')}</div>
          <div class="divider"></div>
          ${done ? `<div class="row between"><div><div class="subtle">Last attempt</div><b style="font-size:20px;color:${UI.pctColor(done.score)}">${done.score}%</b> <span class="subtle">${esc(done.level)}</span></div><button class="btn sm" data-view="${k}">View report</button></div>` : `<div class="subtle">Not attempted yet</div>`}
          <button class="btn ${done ? '' : 'primary'} block mt" data-go="placement:${k}">${icon('play', 'sm')} ${done ? 'Retake test' : 'Start test'}</button></div>`; }).join('')}</div>
        <div class="card mt"><div class="card-head"><h3>How adaptive placement works</h3></div><div class="grid g4">${[['target', 'Start in the middle', 'The first question is pitched at your grade level.'], ['trending', 'Adapt', 'A correct answer makes the next question harder; a miss makes it easier. You can go back and change answers until you finish.'], ['chart', 'Measure', 'Your level is estimated from the difficulty of questions you answer correctly.'], ['sparkles', 'Recommend', 'You get a learning level, a starting skill, and a simple explanation of every answer.']].map(x => `<div class="row" style="align-items:flex-start"><div class="li-ic tint-indigo">${icon(x[0], 'sm')}</div><div><b>${x[1]}</b><div class="subtle">${x[2]}</div></div></div>`).join('')}</div></div>`;
      $$('[data-view]', el).forEach(b => b.onclick = () => {
        const k = b.dataset.view; const r = S().placementDone[st.id + '|' + k]; const p = DB.placement[k];
        const items = r.items || (r.answers || []).map((a, i) => ({ i, level: p.questions[i].level || 2, ok: a === p.questions[i].answer, pick: a })).filter(x => x.pick != null);
        report(el, k, items, true);
      });
    }
  });

  function runPlacement(el, key) {
    const p = DB.placement[key];
    const N = p.ask || p.questions.length;
    // items: the questions seen so far, in order. The next one is chosen only when the student first moves past the last.
    // Going back can change an answer, but not which questions were asked.
    const items = []; let level = 2, at = -1, rot = 0; const t0 = Date.now();
    function choose() {
      const pool = p.questions.map((q, i) => ({ q, i })).filter(x => !items.some(y => y.i === x.i));
      for (const l of [level, level + 1, level - 1, level + 2, level - 2].filter(x => x >= 1 && x <= 3)) {
        const c = pool.filter(x => (x.q.level || 2) === l);
        if (c.length) { const s = c.find(x => x.q.strand === rot % p.strands.length) || c[0]; rot++; return s; }
      }
      return pool[0];
    }
    const isRight = x => x.pick === p.questions[x.i].answer;
    const shuffled = n => { const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    function next() {
      if (at === items.length - 1) {
        if (at >= 0) level = Math.max(1, Math.min(3, level + (isRight(items[at]) ? 1 : -1)));
        const c = choose(); items.push({ i: c.i, level: c.q.level || 2, pick: null, order: shuffled(c.q.options.length) }); // order: how the options are shown
      }
      at++; draw();
    }
    function finish() {
      const blank = items.filter(x => x.pick == null).length;
      UI.confirmBox('Finish the test?', `${blank ? `<b>${blank} ${blank === 1 ? 'question has' : 'questions have'} no answer</b> and will be marked wrong. ` : ''}You cannot change your answers after this.`, 'Finish test', () =>
        report(el, key, items.map(x => ({ i: x.i, level: x.level, ok: isRight(x), pick: x.pick })), false, Math.round((Date.now() - t0) / 1000)));
    }
    function draw() {
      const x = items[at], q = p.questions[x.i], last = at === N - 1;
      el.innerHTML = pageHead(p.title, 'You can go back and change an answer until you finish. New questions adjust to how you are doing.', `<button class="btn" id="pl-quit">${icon('x', 'sm')} Exit test</button>`, [['Placement Tests', 'placement'], [p.title]]) + `
        <div class="card q-card" style="max-width:860px;margin:0 auto">
          <div class="row between wrap"><span class="q-num">Question ${at + 1} of ${N} · ${p.strands[q.strand]}</span><span class="badge info">${icon('sparkles', 'sm')} Adaptive</span></div>
          <div class="q-nav" role="group" aria-label="Go to a question" id="pl-nav"></div>
          <div class="subtle" id="pl-count"></div>
          <div class="q-text" style="margin-top:20px">${esc(q.q)}</div>
          <div class="options">${x.order.map((o, j) => `<button class="opt" data-o="${o}"><span class="ol">${L[j]}</span><span>${esc(q.options[o])}</span></button>`).join('')}</div>
          <div class="q-actions"><button class="btn" id="prev" ${at ? '' : 'disabled'}>${icon('arrow-left', 'sm')} Previous</button><button class="btn ghost" id="clr">Clear answer</button><span class="grow"></span><button class="btn primary" id="nxt"></button></div>
        </div>`;
      // Difficulty is not shown during the test: together with Previous, it would give away whether the last answer was right
      const mark = () => {
        $$('.opt', el).forEach(b => { const on = x.pick === +b.dataset.o; b.classList.toggle('selected', on); b.setAttribute('aria-pressed', on); });
        $('#pl-nav', el).innerHTML = Array.from({ length: N }, (_, n) => { const it = items[n]; return `<button data-n="${n}" class="${it && it.pick != null ? 'done' : ''} ${n === at ? 'on' : ''}" ${it ? '' : 'disabled'} ${n === at ? 'aria-current="step"' : ''} aria-label="Question ${n + 1}, ${!it ? 'not reached yet' : it.pick == null ? 'not answered' : 'answered'}">${n + 1}</button>`; }).join('');
        $$('[data-n]', el).forEach(b => b.onclick = () => { at = +b.dataset.n; draw(); });
        $('#pl-count', el).textContent = `${items.filter(y => y.pick != null).length} of ${N} answered`;
        $('#clr', el).classList.toggle('hidden', x.pick == null);
        $('#nxt', el).innerHTML = last ? `${icon('check', 'sm')} Finish test` : `${x.pick == null ? 'Skip for now' : 'Next'} ${icon('arrow-right', 'sm')}`;
      };
      $$('.opt', el).forEach(b => b.onclick = () => { x.pick = +b.dataset.o; mark(); });
      $('#clr', el).onclick = () => { x.pick = null; mark(); };
      $('#prev', el).onclick = () => { at--; draw(); };
      $('#nxt', el).onclick = last ? finish : next;
      $('#pl-quit', el).onclick = () => UI.confirmBox('Exit placement test?', 'Your answers will not be saved.', 'Exit', () => Nav.go('placement'));
      mark();
    }
    next();
  }

  // One question after the test: what was chosen, what is right, and why, in simple words
  function explained(p, x, n) {
    const q = p.questions[x.i], blank = x.pick == null;
    return `<div class="pl-why"><div class="li-ic ${x.ok ? 'tint-good' : 'tint-bad'}">${icon(x.ok ? 'check' : 'x', 'sm')}</div><div class="grow">
      <div class="li-title">${n + 1}. ${esc(q.q)}</div><div class="li-sub">${esc(p.strands[q.strand])} · ${['', 'Easy', 'Medium', 'Hard'][x.level]}</div>
      ${x.ok ? '' : `<div class="pl-ans bad"><b>${blank ? 'You did not answer this question' : 'Your answer: ' + esc(q.options[x.pick])}</b>${blank ? '' : `<p>${esc((q.wrong || [])[x.pick] || '')}</p>`}</div>`}
      <div class="pl-ans good"><b>${x.ok ? 'Your answer is correct' : 'Correct answer'}: ${esc(q.options[q.answer])}</b><p>${esc(q.why || q.explain)}</p></div></div></div>`;
  }

  function placementResult(p, items, st, key) {
    const score = Math.round(items.reduce((t, x) => t + (x.ok ? x.level : 0), 0) / (3 * Math.max(1, items.length)) * 100);
    const acc = Math.round(items.filter(x => x.ok).length / Math.max(1, items.length) * 100);
    const g = DB.gradeById[st.grade]; const n = g.num;
    const lvl = score >= 80 ? [4, 'Advanced', n + 1] : score >= 60 ? [3, 'On grade level', n] : score >= 40 ? [2, 'Developing', Math.max(1, n - 1)] : [1, 'Foundation', Math.max(1, n - 2)];
    const strandScores = p.strands.map((s, si) => { const xs = items.filter(x => p.questions[x.i].strand === si); if (!xs.length) return null; return Math.round(xs.reduce((t, x) => t + (x.ok ? x.level : 0), 0) / xs.reduce((t, x) => t + x.level, 0) * 100); });
    const subj = key === 'science' ? (DB.gradeSubjects(st.grade).includes('science') ? 'science' : 'evs') : key;
    const pool = DB.allSkills(st.grade, subj);
    const findFor = strand => {
      const kws = (p.keywords && p.keywords[strand]) || [];
      const hit = pool.filter(k => kws.some(w => (k.name + ' ' + k.chapter).toLowerCase().includes(w)));
      const det = hit.find(k => k.detailed) || hit[0];
      if (det) return det;
      if (st.grade === 'VIII' && p.recommend[strand]) return DB.findSkill(p.recommend[strand]);
      return pool.find(k => k.detailed) || pool[0];
    };
    const ranked = p.strands.map((s, i) => ({ s, v: strandScores[i] })).sort((a, b) => (a.v == null ? 50 : a.v) - (b.v == null ? 50 : b.v));
    const path = ranked.map(r => ({ strand: r.s, v: r.v, skill: findFor(r.s) })).filter((x, i, a) => x.skill && a.findIndex(y => y.skill.id === x.skill.id) === i);
    return { score, acc, lvl, label: `Level ${lvl[0]} · ${lvl[1]}`, strandScores, path, start: path[0] };
  }

  function report(el, key, items, past, secs) {
    const p = DB.placement[key];
    const st = App.student();
    const R = placementResult(p, items, st, key);
    const g = DB.gradeById[st.grade];
    if (!past && App.role === 'student') { S().placementDone[st.id + '|' + key] = { score: R.score, level: R.label, items, date: DB.school.today }; State.save(); App.addPoints(30); if (R.score >= 80) confetti(); }
    const gl = num => (DB.grades.find(x => x.num === num) || g).label;
    el.innerHTML = pageHead(p.title + ' · Results', `${esc(st.name)} · ${g.label} · ${past ? 'Previous attempt' : 'Completed just now' + (secs ? ' in ' + Math.floor(secs / 60) + 'm ' + secs % 60 + 's' : '')}`, `<button class="btn" data-go="placement">${icon('arrow-left', 'sm')} All tests</button><button class="btn primary" data-go="placement:${key}">${icon('refresh', 'sm')} Retake</button>`, [['Placement Tests', 'placement'], ['Results']]) + `
      <div class="grid g3">
        <div class="card" style="text-align:center"><div class="subtle" style="font-weight:700">ASSIGNED LEARNING LEVEL</div><div style="margin:14px auto;display:grid;place-items:center">${ring(R.score, 150, UI.pctColor(R.score), 'L' + R.lvl[0], R.lvl[1])}</div><span class="badge ${R.lvl[0] >= 3 ? 'good' : R.lvl[0] === 2 ? 'info' : 'warn'}" style="font-size:13px">${R.label}</span><p class="muted mt">${R.lvl[0] === 4 ? `Working above ${g.label}. Try ${gl(R.lvl[2])} enrichment and challenge skills.` : R.lvl[0] === 3 ? `Working at ${g.label} level, with a few gaps to close.` : `Placed at ${gl(R.lvl[2])} level for ${DB.subjects[key === 'science' && !DB.gradeSubjects(st.grade).includes('science') ? 'evs' : key].name}. Build these foundations first.`}</p><div class="readout mt" style="grid-template-columns:1fr 1fr"><div><span>Ability score</span><b>${R.score}</b></div><div><span>Accuracy</span><b>${R.acc}%</b></div></div></div>
        <div class="card"><div class="card-head"><h3>Strand breakdown</h3></div><div class="chart-box"><canvas id="pl-radar"></canvas></div></div>
        <div class="card"><div class="card-head"><h3>Recommended starting point</h3></div>
          ${R.start ? `<div class="callout good mb" style="cursor:pointer" data-go="practice:${R.start.skill.id}">${icon('target')}<div><b>Start here: ${esc(R.start.skill.code)} ${esc(R.start.skill.name)}</b><div class="subtle">${esc(R.start.strand)}${R.start.v != null ? ' · ' + R.start.v + '%' : ''} · ${UI.ncertTag(R.start.skill)}</div></div></div>` : ''}
          <div class="li-title" style="margin-bottom:6px">Your learning path</div>
          <div class="list">${R.path.map((w, i) => `<div class="li clickable" data-go="practice:${w.skill.id}"><b class="lb-rank">${i + 1}</b><div class="grow"><div class="li-title">${esc(w.skill.name)}</div><div class="li-sub">${esc(w.strand)} · ${w.v == null ? 'not assessed' : w.v + '%'} · ${w.skill.code}</div></div>${icon('chevron-right', 'sm')}</div>`).join('')}</div></div>
      </div>
      <div class="card mt"><div class="card-head"><h3>Learn from your answers</h3><div class="chips" id="pl-f"></div></div><div id="pl-rev"></div></div>
      <div class="card mt"><div class="card-head"><h3>Adaptive difficulty path</h3><span class="subtle">Difficulty of each question · green = correct</span></div><div class="chart-box sm"><canvas id="pl-path"></canvas></div></div>`;
    const missed = items.filter(x => !x.ok).length; let show = missed ? 'missed' : 'all';
    const review = () => {
      $('#pl-f', el).innerHTML = [['missed', `To learn (${missed})`], ['all', `All questions (${items.length})`]].map(c => `<button class="chip ${show === c[0] ? 'active' : ''}" data-f="${c[0]}">${c[1]}</button>`).join('');
      $$('[data-f]', el).forEach(b => b.onclick = () => { show = b.dataset.f; review(); });
      $('#pl-rev', el).innerHTML = items.map((x, n) => show === 'all' || !x.ok ? explained(p, x, n) : '').join('') || UI.empty('check-circle', 'Every answer is correct', 'Open “All questions” to read why each answer is right.');
    };
    review();
    chart($('#pl-radar', el), { type: 'radar', data: { labels: p.strands, datasets: [{ label: 'Strand score', data: R.strandScores.map(v => v || 0), borderColor: PALETTE[0], backgroundColor: UI.alpha(PALETTE[0], .15), pointRadius: 4, pointBackgroundColor: PALETTE[0] }] }, options: { plugins: { legend: { display: false } }, scales: { r: { min: 0, max: 100, ticks: { stepSize: 25, display: false }, pointLabels: { font: { size: 11.5 } } } } } });
    chart($('#pl-path', el), { type: 'line', data: { labels: items.map((x, i) => 'Q' + (i + 1)), datasets: [{ label: 'Difficulty', data: items.map(x => x.level), borderColor: '#94A3B8', borderWidth: 2, stepped: true, pointRadius: 7, pointBackgroundColor: items.map(x => x.ok ? '#16A34A' : '#DC2626'), pointBorderColor: '#fff', pointBorderWidth: 2 }] }, options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => 'Level ' + c.raw + ' · ' + (items[c.dataIndex].ok ? 'correct' : 'incorrect') } } }, scales: { x: { grid: { display: false } }, y: { min: 0.5, max: 3.5, ticks: { stepSize: 1, callback: v => ['', 'Easy', 'Medium', 'Hard'][v] || '' } } } } });
  }

  /* ============================ Reading & Listening ============================ */
  Nav.register('reading', {
    title: 'Reading & Listening',
    render(el, param, role) {
      if (param) return reader(el, param, role);
      const st = App.student();
      const kid = App.isKid();
      let band = role === 'student' ? (kid ? 'Primary' : DB.gradeById[st.grade].num >= 9 ? 'Secondary' : 'Middle') : 'All';
      function draw() {
        const list = DB.passages.filter(p => band === 'All' || p.band === band);
        el.innerHTML = pageHead(kid ? '🎧 Story Time' : 'Reading & Listening', 'Levelled passages with read-aloud audio, word highlighting and comprehension quizzes.') + `
          <div class="toolbar"><div class="chips" id="rb">${['All', 'Primary', 'Middle', 'Secondary'].map(b => `<button class="chip ${b === band ? 'active' : ''}" data-b="${b}">${b}</button>`).join('')}</div><span class="grow"></span>${TTS.supported ? `<span class="badge good">${icon('volume', 'sm')} Audio available</span>` : '<span class="badge warn">Text-to-speech unavailable in this browser</span>'}</div>
          <div class="grid g3">${list.map(p => { const done = S().readingDone[st.id + '|' + p.id]; return `<div class="card hover" data-go="reading:${p.id}"><div class="row"><div class="level-badge" style="background:${p.band === 'Primary' ? '#F97316' : p.band === 'Middle' ? '#4F46E5' : '#0D9488'}">${p.level}</div><div class="grow"><h3>${esc(p.title)}</h3><div class="subtle">Level ${p.level} · ${p.words} words · ${p.questions.length} questions</div></div><div style="font-size:34px">${p.emoji}</div></div><p class="muted" style="margin:12px 0;font-size:13px">${esc(p.text.slice(0, 120))}…</p><div class="row between"><span class="subtle">Grades ${p.grades[0]}–${p.grades[p.grades.length - 1]}</span>${done ? `<span class="badge good">${icon('check', 'sm')} ${done}%</span>` : '<span class="badge">New</span>'}</div></div>`; }).join('')}</div>`;
        $$('[data-b]', el).forEach(b => b.onclick = () => { band = b.dataset.b; draw(); });
      }
      draw();
    }
  });

  /* ---------- Mock voice recorder: waveform, guided highlight, playback, fluency feedback ---------- */
  function recorder(host, p, st, role, passage) {
    const key = st.id + '|' + p.id;
    const takes = () => (S().recordings[key] = S().recordings[key] || []);
    let mode = 'idle', t0 = 0, raf = null, peaks = [], take = null, playT = 0, lastFrame = 0, guideIdx = -1;
    const wordsEls = () => $$('.w', passage);
    host.innerHTML = `<div class="row between wrap"><h3 style="margin:0">${icon('mic', 'sm')} Record your reading</h3><span class="badge">Simulated microphone · nothing is uploaded</span></div>
      <p class="subtle" style="margin:6px 0 10px">Press record and read the passage aloud. The highlight guides your pace; stop when you finish to get fluency feedback.</p>
      <div class="wave-box"><canvas class="wave" id="wave"></canvas><div class="wave-head" id="wave-head"></div></div>
      <div class="row wrap rec-ctrls"><button class="btn primary" id="rec-btn">${icon('mic', 'sm')} Start recording</button><button class="btn" id="rec-play" disabled>${icon('play', 'sm')} Play</button><button class="btn" id="rec-redo" disabled>${icon('refresh', 'sm')} Re-record</button><span class="rec-time" id="rec-time">00:00</span><span class="grow"></span><span class="rec-dot hidden" id="rec-dot">● REC</span></div>
      <div id="rec-fb"></div><div id="rec-list"></div>`;
    const cv = $('#wave', host), timeEl = $('#rec-time', host);
    const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    function resample(a, n) { if (!a || !a.length) return []; return Array.from({ length: n }, (_, i) => a[Math.floor(i / n * a.length)]); }
    function drawWave(progress) {
      const dpr = Math.min(2, window.devicePixelRatio || 1); const W = cv.clientWidth, H = cv.clientHeight;
      if (!W) return;
      if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const n = Math.max(1, Math.floor(W / 5)); const data = mode === 'recording' ? peaks.slice(-n) : resample(take ? take.peaks : [], n);
      ctx.strokeStyle = '#E2E8F0'; ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
      data.forEach((v, i) => { const h = Math.max(2, v * (H - 10)); const x = i * 5 + 1; ctx.fillStyle = mode === 'recording' ? '#DC2626' : (progress != null && i / data.length <= progress ? '#4F46E5' : '#C7D2FE'); ctx.fillRect(x, (H - h) / 2, 3, h); });
    }
    function guide(i) { const ws = wordsEls(); ws.forEach(w => w.classList.remove('guide')); if (ws[i]) ws[i].classList.add('guide'); }
    function loop(now) {
      if (mode === 'recording') {
        const el2 = (now - t0) / 1000; timeEl.textContent = fmt(el2);
        if (now - lastFrame > 60) { lastFrame = now; const talk = Math.sin(now / 180) * 0.5 + 0.5; peaks.push(Math.min(1, 0.12 + Math.random() * 0.55 * (0.4 + talk) + (Math.random() < 0.08 ? 0.3 : 0))); }
        const gi = Math.floor(el2 * 2.3); if (gi !== guideIdx) { guideIdx = gi; guide(gi); }
        drawWave();
      } else if (mode === 'playing') {
        const pr = Math.min(1, (now - playT) / 1000 / take.dur); timeEl.textContent = fmt(pr * take.dur) + ' / ' + fmt(take.dur);
        drawWave(pr); $('#wave-head', host).style.left = (pr * 100) + '%';
        if (pr >= 1) stopPlay();
      }
      raf = requestAnimationFrame(loop);
    }
    function startRec() {
      mode = 'recording'; peaks = []; t0 = performance.now(); guideIdx = -1; take = null; TTS.stop();
      const b = $('#rec-btn', host); b.innerHTML = icon('stop', 'sm') + ' Stop recording'; b.classList.add('danger', 'solid');
      $('#rec-dot', host).classList.remove('hidden'); $('#rec-play', host).disabled = true; $('#rec-redo', host).disabled = true; $('#rec-fb', host).innerHTML = '';
    }
    function stopRec() {
      const dur = (performance.now() - t0) / 1000; mode = 'ready'; guide(-1);
      const b = $('#rec-btn', host); b.innerHTML = icon('mic', 'sm') + ' Start recording'; b.classList.remove('danger', 'solid'); $('#rec-dot', host).classList.add('hidden');
      if (dur < 3) toast('That recording was very short. Try reading the whole passage.', 'info');
      const wpm = Math.max(35, Math.min(210, Math.round(p.words / Math.max(dur, 1) * 60)));
      const accuracy = Math.round(90 + DB.seeded(Math.round(dur * 100) + p.words)() * 8);
      const hard = [...new Set(p.text.replace(/[^A-Za-z\s-]/g, ' ').split(/\s+/).filter(w => w.length > 7))].sort((a, c) => c.length - a.length).slice(0, 3);
      take = { dur: Math.max(1, dur), peaks: resample(peaks, 120).map(v => +v.toFixed(2)), wpm, accuracy, date: new Date().toISOString(), hard };
      takes().unshift(take); takes().splice(5); State.save();
      if (role === 'student') App.addPoints(10);
      $('#rec-play', host).disabled = false; $('#rec-redo', host).disabled = false; timeEl.textContent = fmt(take.dur);
      feedback(take); list(); drawWave(0);
      toast('Recording saved. Press Play to listen back.');
    }
    function feedback(t) {
      const target = p.band === 'Primary' ? [60, 100] : p.band === 'Middle' ? [110, 150] : [130, 170];
      const pace = t.wpm < target[0] ? ['Try reading a little faster', 'warn'] : t.wpm > target[1] ? ['Slow down slightly for clarity', 'warn'] : ['Great pace!', 'good'];
      const stars = t.accuracy > 95 ? 5 : 4;
      $('#rec-fb', host).innerHTML = `<div class="grid g3 mt" style="gap:10px"><div class="card" style="padding:10px 12px"><div class="subtle">Reading speed</div><b style="font-size:18px">${t.wpm} wpm</b><div><span class="badge ${pace[1]}">${pace[0]}</span></div></div><div class="card" style="padding:10px 12px"><div class="subtle">Word accuracy (simulated)</div><b style="font-size:18px">${t.accuracy}%</b>${bar(t.accuracy, 'var(--teal)', 'thin')}</div><div class="card" style="padding:10px 12px"><div class="subtle">Expression</div><b style="font-size:18px;color:#D97706">${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}</b><div class="subtle">Pause at full stops</div></div></div>${t.hard && t.hard.length ? `<div class="callout info mt">${icon('volume')}<div><b>Practise these words:</b> ${t.hard.map(w => `<button class="link" data-say="${esc(w)}">${esc(w)}</button>`).join(', ')}</div></div>` : ''}`;
      $$('[data-say]', host).forEach(x => x.onclick = () => TTS.speak(x.dataset.say, { rate: 0.8 }));
    }
    function list() {
      const ts = takes();
      $('#rec-list', host).innerHTML = ts.length ? `<div class="li-title mt" style="margin-bottom:4px">My recordings</div><div class="list">${ts.map((t, i) => `<div class="li" style="padding:6px 0"><div class="li-ic tint-indigo">${icon('mic', 'sm')}</div><div class="grow"><div class="li-title" style="font-size:13px">Take ${ts.length - i} · ${fmt(t.dur)}</div><div class="li-sub">${t.wpm} wpm · ${t.accuracy}% accuracy · ${UI.relTime(t.date)}</div></div><button class="btn sm" data-tp="${i}">${icon('play', 'sm')} Play</button><button class="icon-btn" data-td="${i}" title="Delete take" aria-label="Delete take" style="width:30px;height:30px">${icon('trash', 'sm')}</button></div>`).join('')}</div>` : '';
      $$('[data-tp]', host).forEach(x => x.onclick = () => { if (mode === 'recording') return; take = Object.assign({}, takes()[+x.dataset.tp]); feedback(take); $('#rec-redo', host).disabled = false; play(); });
      $$('[data-td]', host).forEach(x => x.onclick = () => { takes().splice(+x.dataset.td, 1); State.save(); list(); toast('Recording deleted', 'info'); });
    }
    function play() {
      if (!take) return;
      mode = 'playing'; playT = performance.now();
      $('#rec-play', host).disabled = false; $('#rec-play', host).innerHTML = icon('stop', 'sm') + ' Stop';
      // simulated playback: the browser voice reads the passage at the recorded pace while words highlight
      TTS.speak(p.text, { rate: Math.max(0.6, Math.min(1.6, take.wpm / 150)), onBoundary: e => { const ws = wordsEls(); let acc = 0, idx = 0; for (let i = 0; i < ws.length; i++) { if (acc > e.charIndex) break; idx = i; acc += ws[i].textContent.length + 1; } guide(idx); } });
    }
    function stopPlay() { mode = take ? 'ready' : 'idle'; TTS.stop(); guide(-1); $('#rec-play', host).innerHTML = icon('play', 'sm') + ' Play'; $('#wave-head', host).style.left = '0'; drawWave(0); if (take) timeEl.textContent = fmt(take.dur); }
    $('#rec-btn', host).onclick = () => { if (mode === 'recording') stopRec(); else { if (mode === 'playing') stopPlay(); startRec(); } };
    $('#rec-play', host).onclick = () => { if (mode === 'playing') stopPlay(); else play(); };
    $('#rec-redo', host).onclick = () => { if (mode === 'playing') stopPlay(); startRec(); };
    list(); raf = requestAnimationFrame(loop);
    setTimeout(() => drawWave(), 30);
    return () => { cancelAnimationFrame(raf); };
  }

  function reader(el, id, role) {
    const p = DB.passages.find(x => x.id === id);
    if (!p) { el.innerHTML = UI.empty('alert', 'Passage not found'); return; }
    const st = App.student();
    const words = p.text.split(/(\s+)/);
    let offsets = [], pos = 0;
    words.forEach(w => { offsets.push(pos); pos += w.length; });
    let listening = false, rate = 1, playing = false;
    el.innerHTML = pageHead(`${p.emoji} ${esc(p.title)}`, `Level ${p.level} · ${p.words} words · ${p.band}`, `<button class="btn" data-go="reading">${icon('arrow-left', 'sm')} All passages</button>`, [['Reading & Listening', 'reading'], [p.title]]) + `
      <div class="grid g-3-2">
        <div class="card">
          <div class="row wrap mb">
            <button class="btn primary" id="rd-play">${icon('play', 'sm')} Read aloud</button>
            <button class="btn" id="rd-pause" disabled>${icon('pause', 'sm')} Pause</button>
            <button class="btn" id="rd-stop" disabled>${icon('stop', 'sm')} Stop</button>
            <div class="seg" id="rd-rate">${[0.75, 1, 1.25].map(r => `<button data-r="${r}" class="${r === 1 ? 'active' : ''}">${r}×</button>`).join('')}</div>
            <span class="grow"></span>
            <label class="row" style="font-size:13px;font-weight:600">${icon('headphones', 'sm')} Listening mode <span class="toggle"><input type="checkbox" id="rd-listen"><span></span></span></label>
          </div>
          <div class="callout info mb hidden" id="rd-lnote">${icon('headphones')}<span>Listening mode is on. The text is hidden, so listen carefully and then answer the questions.</span></div>
          <div class="passage" id="passage">${words.map((w, i) => /\S/.test(w) ? `<span class="w" data-i="${i}">${esc(w)}</span>` : w).join('')}</div>
          <p class="subtle mt">${icon('info', 'sm')} Tip: click any word to hear it pronounced.</p>
          <div class="divider"></div><div id="rec"></div>
        </div>
        <div class="card"><div class="card-head"><h3>Comprehension check</h3><span class="subtle">${p.questions.length} questions</span></div><div id="rq"></div></div>
      </div>`;
    const passage = $('#passage', el);
    function highlight(charIndex) {
      let idx = 0; for (let i = 0; i < offsets.length; i++) if (offsets[i] <= charIndex) idx = i;
      $$('.w.on', passage).forEach(x => x.classList.remove('on'));
      const w = $(`.w[data-i="${idx}"]`, passage); if (w) w.classList.add('on');
    }
    const btnPlay = $('#rd-play', el), btnPause = $('#rd-pause', el), btnStop = $('#rd-stop', el);
    function setPlaying(v) { playing = v; btnPause.disabled = !v; btnStop.disabled = !v; }
    btnPlay.onclick = () => {
      const u = TTS.speak(p.text, { rate, onBoundary: e => { if (e.name === 'word' || e.charIndex != null) highlight(e.charIndex); }, onEnd: () => { setPlaying(false); $$('.w.on', passage).forEach(x => x.classList.remove('on')); } });
      if (u) { setPlaying(true); btnPause.innerHTML = icon('pause', 'sm') + ' Pause'; }
    };
    btnPause.onclick = () => { if (speechSynthesis.paused) { TTS.resume(); btnPause.innerHTML = icon('pause', 'sm') + ' Pause'; } else { TTS.pause(); btnPause.innerHTML = icon('play', 'sm') + ' Resume'; } };
    btnStop.onclick = () => { TTS.stop(); setPlaying(false); $$('.w.on', passage).forEach(x => x.classList.remove('on')); };
    $$('[data-r]', el).forEach(b => b.onclick = () => { rate = +b.dataset.r; $$('[data-r]', el).forEach(x => x.classList.toggle('active', x === b)); if (playing) btnPlay.click(); });
    $('#rd-listen', el).onchange = e => { listening = e.target.checked; passage.classList.toggle('blurred', listening); $('#rd-lnote', el).classList.toggle('hidden', !listening); };
    passage.onclick = e => { const w = e.target.closest('.w'); if (w && !listening) TTS.speak(w.textContent.replace(/[^\w'’-]/g, ''), { rate: 0.85 }); };

    const ans = new Array(p.questions.length).fill(null);
    const rq = $('#rq', el);
    function drawQ(submitted) {
      rq.innerHTML = p.questions.map((q, i) => `<div style="margin-bottom:16px"><div class="li-title" style="margin-bottom:8px">${i + 1}. ${esc(q.q)}</div><div class="col" style="gap:6px">${q.options.map((o, j) => `<button class="opt ${ans[i] === j ? 'selected' : ''} ${submitted && j === q.answer ? 'correct' : ''} ${submitted && ans[i] === j && j !== q.answer ? 'wrong' : ''}" style="padding:9px 12px;font-size:13.5px" data-q="${i}" data-o="${j}" ${submitted ? 'disabled' : ''}><span class="ol" style="width:24px;height:24px">${L[j]}</span>${esc(o)}</button>`).join('')}</div>${submitted ? `<div class="subtle" style="margin-top:6px">${esc(q.explain)}</div>` : ''}</div>`).join('') +
        (submitted ? '' : `<button class="btn primary block" id="rq-sub">${icon('check', 'sm')} Check answers</button>`);
      $$('[data-q]', rq).forEach(b => b.onclick = () => { ans[+b.dataset.q] = +b.dataset.o; drawQ(false); });
      const sb = $('#rq-sub', rq);
      if (sb) sb.onclick = () => {
        if (ans.includes(null)) { toast('Please answer all questions', 'info'); return; }
        const sc = Math.round(ans.filter((a, i) => a === p.questions[i].answer).length / p.questions.length * 100);
        drawQ(true);
        rq.insertAdjacentHTML('afterbegin', `<div class="callout ${sc >= 75 ? 'good' : 'warn'} mb">${icon(sc >= 75 ? 'award' : 'info')}<div><b>You scored ${sc}%</b> ${sc >= 75 ? 'Excellent comprehension!' : 'Read the passage again and retry.'} ${listening ? '(Listening mode)' : ''}</div></div><button class="btn block mb" id="rq-retry">${icon('refresh', 'sm')} Try again</button>`);
        $('#rq-retry', rq).onclick = () => { ans.fill(null); drawQ(false); };
        if (role === 'student') { S().readingDone[st.id + '|' + p.id] = sc; State.save(); App.addPoints(Math.round(sc / 5)); if (sc === 100) confetti(); }
      };
    }
    drawQ(false);
    const stopRec = recorder($('#rec', el), p, st, role, passage);
    return () => { TTS.stop(); stopRec(); };
  }
})();
