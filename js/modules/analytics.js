/* =========================================================================
   Performance & Analytics: Student Progress, Subject-Wise Performance,
   Learning Outcome Mastery, Class Reports
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, avatar, fmtDate, bar, ring, stat, subIcon, subjectChip, status, chart, scalesY, PALETTE, modal, toast, opts, pageHead, gradientFill } = UI;
  const S = () => State.get();
  const avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length * 10) / 10 : 0;
  // sequential indigo scale for heatmaps (light → dark), with legible text
  function heat(v) {
    const steps = [[40, '#EEF2FF', '#3730A3'], [55, '#E0E7FF', '#3730A3'], [70, '#C7D2FE', '#312E81'], [80, '#A5B4FC', '#1E1B4B'], [90, '#6366F1', '#FFFFFF'], [101, '#4338CA', '#FFFFFF']];
    const s = steps.find(x => v < x[0]) || steps[steps.length - 1];
    return `background:${s[1]};color:${s[2]}`;
  }
  const masteryLevel = v => v >= 90 ? ['Mastered', 'good'] : v >= 75 ? ['Proficient', 'info'] : v >= 60 ? ['Developing', 'warn'] : ['Beginning', 'bad'];
  const heatLegend = () => `<div class="legend"><span class="subtle">Mastery %</span>${[['< 40', '#EEF2FF'], ['40–54', '#E0E7FF'], ['55–69', '#C7D2FE'], ['70–79', '#A5B4FC'], ['80–89', '#6366F1'], ['90+', '#4338CA']].map(x => `<span><i style="background:${x[1]};border:1px solid #C7D2FE"></i>${x[0]}</span>`).join('')}</div>`;

  /* ============================ Student Progress ============================ */
  Nav.register('progress', {
    title: 'Student Progress',
    render(el, param, role) {
      if (role === 'teacher') {
        const t = App.teacher();
        const pool = t.classes.flatMap(c => App.classStudents(c));
        const sid = param && DB.studentById[param] ? param : DB.demo.aarav;
        el.innerHTML = pageHead('Student Progress', 'Individual learning journeys across practice, assessments and attendance.', `<select class="select sm" id="sp" style="width:auto;min-width:240px">${opts(pool.map(s => [s.id, s.name + ' · ' + s.classId]), sid)}</select>`) + '<div id="sp-body"></div>';
        $('#sp', el).onchange = e => Nav.go('progress', e.target.value);
        return individual($('#sp-body', el), DB.studentById[sid], true);
      }
      el.innerHTML = pageHead(App.isKid() ? '🌈 My Progress' : 'My Progress', 'Your learning activity, scores and skills over the last 12 weeks.') + '<div id="sp-body"></div>';
      individual($('#sp-body', el), App.student(), false);
    }
  });

  function weeklyFor(st) {
    if (DB.weeklyActivity[st.id]) return DB.weeklyActivity[st.id];
    const r = DB.seeded(parseInt(st.id.replace(/\D/g, ''), 10) * 13);
    const base = st.ability * 100;
    return { minutes: DB.weeks.map(() => Math.round(90 + r() * 180)), skills: DB.weeks.map(() => Math.round(1 + r() * 6)), score: DB.weeks.map((w, i) => Math.round(Math.min(98, base - 6 + i * 0.6 + (r() - 0.5) * 8))) };
  }
  function individual(host, st, teacherView) {
    const wa = weeklyFor(st); const subs = Object.keys(st.marks);
    const log = S().practiceLog.filter(l => l.student === st.id).slice(-6).reverse();
    const allSkills = subs.flatMap(s => DB.allSkills(st.grade, s));
    const mastered = allSkills.filter(k => App.skillScore(k.id, st) >= 90).length;
    host.innerHTML = `
      ${teacherView ? `<div class="card mb row">${avatar(st.name, 'lg')}<div class="grow"><h2>${esc(st.name)}</h2><div class="subtle">${st.id} · Class ${st.classId} · Roll ${st.roll} · House ${st.house}</div></div><button class="btn" data-go="messages">${icon('message', 'sm')} Message parent</button><button class="btn primary" data-go="students:${st.id}">${icon('user', 'sm')} Full profile</button></div>` : ''}
      <div class="kpi-row">${stat({ icon: 'trending', tint: 'indigo', label: 'Overall score', value: App.overall(st) + '%', delta: '+' + (wa.score[11] - wa.score[0]) + ' pts in 12 weeks' })}${stat({ icon: 'target', tint: 'teal', label: 'Skills mastered', value: mastered + ' / ' + allSkills.length })}${stat({ icon: 'clock', tint: 'amber', label: 'Practice time', value: Math.round(wa.minutes.reduce((a, b) => a + b, 0) / 60) + ' h', sub: 'Last 12 weeks' })}${stat({ icon: 'calendar', tint: 'pink', label: 'Attendance', value: st.attendance + '%' })}</div>
      <div class="grid g2 mt">
        <div class="card"><div class="card-head"><h3>Average practice score</h3><span class="subtle">Weekly</span></div><div class="chart-box"><canvas id="pg-s"></canvas></div></div>
        <div class="card"><div class="card-head"><h3>Time spent learning</h3><span class="subtle">Minutes per week</span></div><div class="chart-box"><canvas id="pg-m"></canvas></div></div>
      </div>
      <div class="grid g-2-1 mt">
        <div class="card"><div class="card-head"><h3>Topic-wise progress</h3><span class="subtle">Average SmartScore per chapter</span></div><div id="pg-topics"></div></div>
        <div class="card"><div class="card-head"><h3>Recent practice</h3></div>${log.length ? `<div class="list">${log.map(l => { const k = DB.findSkill(l.skill); return `<div class="li">${subIcon(k.subject, 32)}<div class="grow"><div class="li-title">${esc(k.name)}</div><div class="li-sub">${l.correct}/${l.questions} correct · ${Math.round(l.seconds / 60)} min</div></div><b style="color:${UI.pctColor(l.score)}">${l.score}</b></div>`; }).join('')}</div>` : `<div class="list">${[['Find rational numbers between two numbers', 'math', 92, '8/8'], ['Identify parts of a cell', 'science', 96, '6/6'], ['Solve equations with variables on both sides', 'math', 81, '7/8'], ['Use tenses correctly', 'english', 74, '5/7']].slice(0, 4).map(x => `<div class="li">${subIcon(x[1], 32)}<div class="grow"><div class="li-title">${x[0]}</div><div class="li-sub">${x[3]} correct</div></div><b style="color:${UI.pctColor(x[2])}">${x[2]}</b></div>`).join('')}</div>`}</div>
      </div>`;
    chart($('#pg-s', host), { type: 'line', data: { labels: DB.weeks, datasets: [{ label: 'Score', data: wa.score, borderColor: PALETTE[0], backgroundColor: c => gradientFill(c, PALETTE[0]), fill: true, pointRadius: 3 }] }, options: { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { min: 50, max: 100, ticks: { callback: v => v + '%' } } } } });
    chart($('#pg-m', host), { type: 'bar', data: { labels: DB.weeks, datasets: [{ label: 'Minutes', data: wa.minutes, backgroundColor: PALETTE[1], maxBarThickness: 22 }] }, options: { plugins: { legend: { display: false } }, scales: scalesY(null, ' min') } });
    const mainSub = subs[0] === 'english' && subs.includes('math') ? 'math' : subs[0];
    const chs = DB.curriculum(st.grade, mainSub).slice(0, 8);
    $('#pg-topics', host).innerHTML = `<div class="row mb"><select class="select sm" id="pg-sub" style="width:auto">${opts(subs.map(s => [s, DB.subjects[s].name]), mainSub)}</select></div><div class="list" id="pg-tl"></div>`;
    const drawT = sub => { $('#pg-tl', host).innerHTML = DB.curriculum(st.grade, sub).slice(0, 8).map(c => { const sk = c.topics.flatMap(t => t.skills); const v = Math.round(sk.reduce((t, k) => t + App.skillScore(k.id, st), 0) / sk.length); return `<div class="li"><div class="ch-no" style="width:28px;height:28px;font-size:11.5px">${c.no}</div><div class="grow"><div class="li-title" style="font-size:13px">${esc(c.name)}</div>${bar(v, UI.pctColor(v), 'thin')}</div><b style="width:40px;text-align:right">${v}%</b></div>`; }).join(''); };
    drawT(mainSub); void chs;
    $('#pg-sub', host).onchange = e => drawT(e.target.value);
    Plus.progressExtras(host, st);
  }

  /* ============================ Subject-Wise Performance ============================ */
  Nav.register('subject-performance', {
    title: 'Subject-Wise Performance',
    render(el, param, role) {
      if (role === 'admin') return adminSubjects(el);
      if (role === 'teacher') return teacherSubjects(el);
      const st = App.student(); const subs = Object.keys(st.marks);
      const mates = DB.students.filter(s => s.classId === st.classId);
      const cls = s => avg(mates.map(m => App.pct(m, s)));
      const sorted = subs.slice().sort((a, b) => App.pct(st, b) - App.pct(st, a));
      el.innerHTML = pageHead('Subject-Wise Performance', `${esc(st.name)} · ${st.classId} · compared with the class average`) + `
        <div class="grid g-3-2">
          <div class="card"><div class="card-head"><h3>Term score vs class average</h3></div><div class="chart-box lg"><canvas id="sw-b"></canvas></div></div>
          <div class="card"><div class="card-head"><h3>Skill profile</h3></div><div class="chart-box lg"><canvas id="sw-r"></canvas></div></div>
        </div>
        <div class="grid g3 mt">${sorted.map((s, i) => { const p = App.pct(st, s), c = cls(s), d = Math.round((p - c) * 10) / 10; return `<div class="card"><div class="row">${subIcon(s, 40)}<div class="grow"><h3>${DB.subjects[s].name}</h3><div class="subtle">${DB.teachers.find(t => t.subjects.includes(s) && t.classes.includes(st.classId)) ? DB.teachers.find(t => t.subjects.includes(s) && t.classes.includes(st.classId)).full : ''}</div></div>${i < 2 ? '<span class="badge good">' + icon('arrow-up', 'sm') + 'Strength</span>' : i >= sorted.length - 1 ? '<span class="badge warn">' + icon('target', 'sm') + 'Focus area</span>' : ''}</div><div class="row mt"><b style="font-size:26px">${p}%</b><span class="badge">${DB.letter(p)}</span><span class="grow"></span><span class="${d >= 0 ? 'up' : 'down'}" style="font-weight:650;font-size:13px">${d >= 0 ? '+' : ''}${d} vs class</span></div>${bar(p, DB.subjects[s].color)}<div class="row mt" style="gap:4px">${DB.assessments.map(a => { const v = Math.round(App.marks(st, s, a.id) / a.max * 100); return `<div style="flex:1;text-align:center" title="${a.name}: ${v}%"><div style="height:46px;display:flex;align-items:flex-end;justify-content:center"><i style="display:block;width:16px;border-radius:4px 4px 0 0;height:${v * 0.46}px;background:${DB.subjects[s].color};opacity:${0.45 + v / 200}"></i></div><small class="subtle">${a.id}</small></div>`; }).join('')}</div></div>`; }).join('')}</div>`;
      chart($('#sw-b', el), { type: 'bar', data: { labels: subs.map(s => DB.subjects[s].short), datasets: [{ label: App.firstName(st.name), data: subs.map(s => App.pct(st, s)), backgroundColor: PALETTE[0], maxBarThickness: 28 }, { label: 'Class average', data: subs.map(cls), backgroundColor: '#CBD5E1', maxBarThickness: 28 }] }, options: { scales: scalesY(100, '%'), plugins: { legend: { position: 'bottom' } } } });
      chart($('#sw-r', el), { type: 'radar', data: { labels: subs.map(s => DB.subjects[s].short), datasets: [{ label: App.firstName(st.name), data: subs.map(s => App.pct(st, s)), borderColor: PALETTE[0], backgroundColor: UI.alpha(PALETTE[0], .15), pointRadius: 3, pointBackgroundColor: PALETTE[0] }, { label: 'Class', data: subs.map(cls), borderColor: '#94A3B8', backgroundColor: 'rgba(148,163,184,.1)', pointRadius: 0, borderWidth: 1.5 }] }, options: { plugins: { legend: { position: 'bottom' } }, scales: { r: { min: 40, max: 100, ticks: { display: false, stepSize: 20 } } } } });
    }
  });

  function teacherSubjects(el) {
    const t = App.teacher(); const sub = t.subject;
    const chs = DB.curriculum('VIII', sub).slice(0, 7);
    const ss = App.classStudents('VIII-A');
    const topicAvg = chs.map(c => { const sk = c.topics.flatMap(x => x.skills); return Math.round(avg(ss.map(s => avg(sk.map(k => App.skillScore(k.id, s)))))); });
    el.innerHTML = pageHead('Subject-Wise Performance', `${DB.subjects[sub].name} · all my classes · ${DB.school.currentYear}`) + `
      <div class="grid g2"><div class="card"><div class="card-head"><h3>Average by class</h3></div><div class="chart-box"><canvas id="ts-c"></canvas></div></div><div class="card"><div class="card-head"><h3>Topic-wise mastery · VIII-A</h3><span class="subtle">Average SmartScore per chapter</span></div><div class="chart-box"><canvas id="ts-t"></canvas></div></div></div>
      <div class="card mt"><div class="card-head"><h3>Class × assessment heatmap</h3>${heatLegend()}</div><div class="table-wrap"><table class="tbl"><thead><tr><th>Class</th>${DB.assessments.map(a => `<th class="center">${a.name}</th>`).join('')}<th class="center">Overall</th></tr></thead><tbody>${t.classes.map(c => { const cs = App.classStudents(c); const vals = DB.assessments.map(a => Math.round(avg(cs.map(s => App.marks(s, sub, a.id) / a.max * 100)))); return `<tr><td><b>${c}</b></td>${vals.map(v => `<td class="center"><span class="cell-mastery" style="${heat(v)}">${v}%</span></td>`).join('')}<td class="center"><b>${Math.round(avg(cs.map(s => App.pct(s, sub))))}%</b></td></tr>`; }).join('')}</tbody></table></div></div>`;
    chart($('#ts-c', el), { type: 'bar', data: { labels: t.classes, datasets: [{ label: 'Average %', data: t.classes.map(c => avg(App.classStudents(c).map(s => App.pct(s, sub)))), backgroundColor: PALETTE[0], maxBarThickness: 40 }] }, options: { plugins: { legend: { display: false } }, scales: scalesY(100, '%') } });
    chart($('#ts-t', el), { type: 'bar', data: { labels: chs.map(c => c.name.length > 18 ? c.name.slice(0, 17) + '…' : c.name), datasets: [{ label: 'Average SmartScore', data: topicAvg, backgroundColor: PALETTE[1], maxBarThickness: 18 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { max: 100, beginAtZero: true }, y: { grid: { display: false } } } } });
  }

  function adminSubjects(el) {
    const subjects = Object.keys(DB.subjects);
    const gradesList = DB.grades;
    const cell = (g, s) => { const ss = DB.students.filter(x => x.grade === g && x.marks[s]); return ss.length ? Math.round(avg(ss.map(x => App.pct(x, s)))) : null; };
    el.innerHTML = pageHead('Subject-Wise Performance', 'School-wide average term score by grade and subject') + `
      <div class="card"><div class="card-head"><h3>Grade × subject heatmap</h3>${heatLegend()}</div><div class="table-wrap"><table class="tbl"><thead><tr><th>Grade</th>${subjects.map(s => `<th class="center">${DB.subjects[s].short}</th>`).join('')}</tr></thead><tbody>${gradesList.map(g => `<tr><td><b>${g.label}</b></td>${subjects.map(s => { const v = cell(g.id, s); return `<td class="center">${v == null ? '<span class="subtle">—</span>' : `<span class="cell-mastery" style="${heat(v)}">${v}%</span>`}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div></div>
      <div class="card mt"><div class="card-head"><h3>Average by subject (all grades)</h3></div><div class="chart-box"><canvas id="as-b"></canvas></div></div>`;
    chart($('#as-b', el), { type: 'bar', data: { labels: subjects.map(s => DB.subjects[s].short), datasets: [{ label: 'Average %', data: subjects.map(s => avg(DB.students.filter(x => x.marks[s]).map(x => App.pct(x, s)))), backgroundColor: PALETTE[0], maxBarThickness: 36 }] }, options: { plugins: { legend: { display: false } }, scales: scalesY(100, '%') } });
  }

  /* ============================ Learning Outcome Mastery ============================ */
  Nav.register('mastery', {
    title: 'Learning Outcome Mastery',
    render(el, param, role) {
      if (role === 'teacher') return teacherMastery(el);
      if (role === 'admin') return adminMastery(el);
      const st = App.student();
      const LO = DB.isKidGrade(st.grade) ? DB.learningOutcomesIV : DB.learningOutcomes;
      const strengths = LO.filter(o => o.mastery >= 85).sort((a, b) => b.mastery - a.mastery);
      const weak = LO.filter(o => o.mastery < 75).sort((a, b) => a.mastery - b.mastery);
      const subs = [...new Set(LO.map(o => o.subject))];
      el.innerHTML = pageHead(role === 'parent' ? 'Strengths & Weaknesses' : 'Learning Outcome Mastery', `${esc(st.name)} · NCERT learning outcomes for ${DB.gradeById[st.grade].label}`) + `
        <div class="grid g2">
          <div class="card"><div class="card-head"><h3>${icon('trending', 'sm')} Strengths</h3><span class="badge good">${strengths.length} outcomes ≥ 85%</span></div><div class="list">${strengths.slice(0, 5).map(o => `<div class="li"><div class="li-ic tint-good">${icon('check', 'sm')}</div><div class="grow"><div class="li-title" style="font-weight:550;font-size:13px">${esc(o.text)}</div><div class="li-sub">${o.code} · ${DB.subjects[o.subject].name}</div></div><b class="up">${o.mastery}%</b></div>`).join('')}</div></div>
          <div class="card"><div class="card-head"><h3>${icon('target', 'sm')} Needs more practice</h3><span class="badge warn">${weak.length} outcomes &lt; 75%</span></div><div class="list">${weak.slice(0, 5).map(o => `<div class="li"><div class="li-ic tint-amber">${icon('alert', 'sm')}</div><div class="grow"><div class="li-title" style="font-weight:550;font-size:13px">${esc(o.text)}</div><div class="li-sub">${o.code} · ${DB.subjects[o.subject].name} · class avg ${o.cls}%</div></div><b class="down">${o.mastery}%</b></div>`).join('') || '<p class="muted">No weak areas. Excellent work!</p>'}</div>${weak.length && role === 'student' ? `<button class="btn primary block mt" data-go="practice">${icon('target', 'sm')} Practise focus areas</button>` : role === 'parent' ? '<div class="callout info mt">' + icon('bulb') + '<span><b>How you can help:</b> encourage 15 minutes of daily practice on the focus areas in the Learning Centre.</span></div>' : ''}</div>
        </div>
        <div class="card mt"><div class="card-head"><h3>All learning outcomes</h3><div class="legend" style="margin:0">${[['Mastered ≥ 90', 'good'], ['Proficient 75–89', 'info'], ['Developing 60–74', 'warn'], ['Beginning < 60', 'bad']].map(x => `<span class="badge ${x[1]}">${x[0]}</span>`).join('')}</div></div>
          ${subs.map(s => `<div class="topic-name" style="margin-top:14px">${subjectChip(s)}</div><div class="list">${LO.filter(o => o.subject === s).map(o => { const ml = masteryLevel(o.mastery); return `<div class="li"><span class="skill-code">${o.code}</span><div class="grow"><div style="font-size:13px">${esc(o.text)}</div><div class="row" style="margin-top:4px"><div class="grow" style="position:relative">${bar(o.mastery, UI.pctColor(o.mastery), 'thin')}<span title="Class average" style="position:absolute;top:-3px;left:${o.cls}%;width:2px;height:12px;background:#0F172A"></span></div></div></div><span class="badge ${ml[1]}" style="min-width:92px;justify-content:center">${ml[0]}</span><b style="width:40px;text-align:right">${o.mastery}%</b></div>`; }).join('')}</div>`).join('')}
          <p class="subtle mt">The black tick on each bar marks the class average.</p></div>`;
    }
  });

  function teacherMastery(el) {
    const t = App.teacher();
    let cls = t.classTeacher;
    function draw() {
      const ss = App.classStudents(cls);
      const LO = DB.learningOutcomes.filter(o => o.subject === t.subject);
      const val = (s, o, i) => { if (s.id === 'STU0801') return o.mastery; const r = DB.seeded(parseInt(s.id.replace(/\D/g, ''), 10) * 31 + i * 7)(); return Math.max(25, Math.min(100, Math.round(s.ability * 100 + (o.cls - 72) + (r - 0.5) * 22))); };
      const grid = ss.map(s => LO.map((o, i) => val(s, o, i)));
      const loAvg = LO.map((o, i) => Math.round(avg(grid.map(r => r[i]))));
      const atRisk = ss.map((s, i) => ({ s, v: avg(grid[i]) })).filter(x => x.v < 62).sort((a, b) => a.v - b.v);
      el.innerHTML = pageHead('Learning Outcome Mastery', `${DB.subjects[t.subject].name} · Class ${cls} · NCERT learning outcomes`, `<select class="select sm" id="tm-c" style="width:auto">${opts(t.classes.filter(c => c.startsWith('VIII')), cls)}</select><button class="btn primary" id="tm-rem">${icon('sparkles', 'sm')} Assign remedial practice</button>`) + `
        <div class="grid g4 mb">${LO.map((o, i) => { const ml = masteryLevel(loAvg[i]); return `<div class="card"><div class="row between"><span class="skill-code">${o.code}</span><span class="badge ${ml[1]}">${ml[0]}</span></div><div style="font-size:12.5px;margin:8px 0;min-height:54px" class="muted">${esc(o.text)}</div><div class="row"><div class="grow">${bar(loAvg[i], UI.pctColor(loAvg[i]))}</div><b>${loAvg[i]}%</b></div></div>`; }).slice(0, 4).join('')}</div>
        <div class="grid g-2-1"><div class="card pad0"><div class="card-head" style="padding:16px 20px 0"><h3>Student × outcome heatmap</h3></div><div style="padding:0 20px">${heatLegend()}</div><div class="table-wrap" style="margin:12px;max-height:520px;overflow:auto"><table class="tbl"><thead><tr><th>Student</th>${LO.map(o => `<th class="center" title="${esc(o.text)}">${o.code}</th>`).join('')}<th class="center">Avg</th></tr></thead><tbody>${ss.map((s, si) => `<tr class="clickable" data-go="progress:${s.id}"><td><div class="person">${avatar(s.name, 'sm')}<b>${esc(s.name)}</b></div></td>${grid[si].map(v => `<td class="center"><span class="cell-mastery" style="${heat(v)}">${v}</span></td>`).join('')}<td class="center"><b>${Math.round(avg(grid[si]))}</b></td></tr>`).join('')}</tbody></table></div></div>
        <div class="card"><div class="card-head"><h3>Students needing support</h3><span class="badge bad">${atRisk.length}</span></div><div class="list">${atRisk.map(x => `<div class="li clickable" data-go="progress:${x.s.id}">${avatar(x.s.name, 'sm')}<div class="grow"><div class="li-title">${esc(x.s.name)}</div><div class="li-sub">Weakest: ${LO[grid[ss.indexOf(x.s)].indexOf(Math.min(...grid[ss.indexOf(x.s)]))].code}</div></div><b class="down">${Math.round(x.v)}%</b></div>`).join('') || '<p class="muted">Everyone is on track 🎉</p>'}</div><div class="divider"></div><div class="callout info">${icon('bulb')}<span><b>Insight:</b> ${LO[loAvg.indexOf(Math.min(...loAvg))].code} has the lowest class mastery (${Math.min(...loAvg)}%). Consider a re-teach using the Lesson Builder.</span></div></div></div>`;
      $('#tm-c', el).onchange = e => { cls = e.target.value; draw(); };
      $('#tm-rem', el).onclick = () => {
        const weakLO = LO[loAvg.indexOf(Math.min(...loAvg))];
        UI.confirmBox('Assign remedial practice?', `Create a targeted practice assignment on <b>${weakLO.code}</b> for the ${atRisk.length || 5} students with the lowest mastery in ${cls}.`, 'Assign', () => {
          Flow.assign({ title: 'Remedial: ' + weakLO.text.slice(0, 40) + '…', subject: t.subject, classId: cls, teacher: t.id, chapter: 'Comparing Quantities', due: '2026-12-19', points: 10, type: 'Worksheet', target: 'Group: Needs Support', instructions: 'Complete the targeted skill practice for ' + weakLO.code + ' until you reach a SmartScore of 80.', students: (atRisk.length ? atRisk.map(x => x.s.id) : ss.slice(0, 5).map(s => s.id)) });
          toast('Remedial practice assigned to ' + (atRisk.length || 5) + ' students');
        });
      };
    }
    draw();
  }

  function adminMastery(el) {
    const LO = DB.learningOutcomes;
    el.innerHTML = pageHead('Learning Outcome Mastery', 'Class VIII outcomes, school-wide mastery (sample grade)') + `<div class="card"><div class="card-head"><h3>Outcome mastery · VIII-A vs VIII-B</h3>${heatLegend()}</div><div class="table-wrap"><table class="tbl"><thead><tr><th>Code</th><th>Learning outcome</th><th>Subject</th><th class="center">VIII-A</th><th class="center">VIII-B</th><th>Status</th></tr></thead><tbody>${LO.map((o, i) => { const b = Math.max(40, o.cls + ((i * 7) % 9) - 4); const m = masteryLevel(Math.round((o.cls + b) / 2)); return `<tr><td><span class="skill-code">${o.code}</span></td><td style="max-width:420px">${esc(o.text)}</td><td>${subjectChip(o.subject)}</td><td class="center"><span class="cell-mastery" style="${heat(o.cls)}">${o.cls}%</span></td><td class="center"><span class="cell-mastery" style="${heat(b)}">${b}%</span></td><td><span class="badge ${m[1]}">${m[0]}</span></td></tr>`; }).join('')}</tbody></table></div></div>`;
  }

  /* ============================ Class Reports ============================ */
  Nav.register('class-reports', {
    title: 'Class Reports',
    render(el, param, role) {
      const t = role === 'teacher' ? App.teacher() : null;
      const classes = t ? t.classes : DB.sections.map(s => s.id);
      let cls = param && classes.includes(param) ? param : (t ? t.classTeacher : 'VIII-A');
      function draw() {
        const ss = App.classStudents(cls); const g = cls.split('-')[0]; const subs = DB.gradeSubjects(g);
        const overall = ss.map(s => App.overall(s));
        const sib = DB.sections.filter(s => s.grade === g).map(s => s.id);
        const bins = [0, 0, 0, 0, 0, 0]; overall.forEach(p => bins[p >= 90 ? 5 : p >= 80 ? 4 : p >= 70 ? 3 : p >= 60 ? 2 : p >= 50 ? 1 : 0]++);
        const asg = App.assignments().filter(a => a.classId === cls);
        const subsAll = asg.flatMap(a => App.subsFor(a));
        const ranked = ss.map((s, i) => ({ s, v: overall[i] })).sort((a, b) => b.v - a.v);
        el.innerHTML = pageHead('Class Reports', `Class ${cls} · ${ss.length} students · ${DB.school.currentYear} ${DB.school.currentTerm}`, `<select class="select sm" id="cr-c" style="width:auto">${opts(classes, cls)}</select><button class="btn" id="cr-print">${icon('print', 'sm')} Print</button><button class="btn primary" id="cr-share">${icon('send', 'sm')} Share report</button>`) + `
          <div class="kpi-row">${stat({ icon: 'trending', tint: 'indigo', label: 'Class average', value: avg(overall) + '%', sub: 'Grade ' + DB.letter(avg(overall)) })}${stat({ icon: 'calendar', tint: 'teal', label: 'Avg. attendance', value: avg(ss.map(s => s.attendance)) + '%' })}${stat({ icon: 'clipboard', tint: 'amber', label: 'Assignment completion', value: Math.round(subsAll.filter(s => s.status !== 'Pending' && s.status !== 'Missing').length / Math.max(1, subsAll.length) * 100) + '%', sub: asg.length + ' assignments' })}${stat({ icon: 'alert', tint: 'pink', label: 'At risk (< 60%)', value: overall.filter(p => p < 60).length })}</div>
          <div class="grid g2 mt"><div class="card"><div class="card-head"><h3>Subject averages</h3></div><div class="chart-box"><canvas id="cr-s"></canvas></div></div><div class="card"><div class="card-head"><h3>Score distribution</h3><span class="subtle">Number of students by overall score</span></div><div class="chart-box"><canvas id="cr-d"></canvas></div></div></div>
          <div class="grid g3 mt">
            <div class="card"><div class="card-head"><h3>Section comparison · ${DB.gradeById[g].label}</h3></div><div class="chart-box sm"><canvas id="cr-x"></canvas></div></div>
            <div class="card"><div class="card-head"><h3>Top performers</h3></div><div class="list">${ranked.slice(0, 5).map((x, i) => `<div class="li clickable" data-go="${role === 'teacher' ? 'progress' : 'students'}:${x.s.id}"><b class="lb-rank">${i + 1}</b>${avatar(x.s.name, 'sm')}<div class="grow li-title">${esc(x.s.name)}</div><b>${x.v}%</b></div>`).join('')}</div></div>
            <div class="card"><div class="card-head"><h3>Assignment completion</h3></div><div class="chart-box sm"><canvas id="cr-a"></canvas></div></div>
          </div>`;
        $('#cr-c', el).onchange = e => { cls = e.target.value; draw(); };
        $('#cr-print', el).onclick = () => window.print();
        $('#cr-share', el).onclick = () => modal({ title: 'Share class report', icon: 'send', body: `<div class="field"><label>Send to</label><select class="select" name="to">${opts(['Principal · Dr. Meera Iyer', 'Academic Coordinator', 'All subject teachers of ' + cls, 'Parents of ' + cls + ' (summary only)'])}</select></div><div class="field"><label>Message</label><textarea class="textarea" name="msg">Please find attached the Term 2 progress report for Class ${cls}.</textarea></div><label class="row" style="font-size:13px"><input type="checkbox" checked> Attach PDF</label>`, okText: 'Send', onOk: () => toast('Report shared successfully') });
        chart($('#cr-s', el), { type: 'bar', data: { labels: subs.map(s => DB.subjects[s].short), datasets: [{ label: 'Average %', data: subs.map(s => avg(ss.map(x => App.pct(x, s)))), backgroundColor: PALETTE[0], maxBarThickness: 36 }] }, options: { plugins: { legend: { display: false } }, scales: scalesY(100, '%') } });
        chart($('#cr-d', el), { type: 'bar', data: { labels: ['< 50', '50–59', '60–69', '70–79', '80–89', '90+'], datasets: [{ label: 'Students', data: bins, backgroundColor: PALETTE[1], maxBarThickness: 40 }] }, options: { plugins: { legend: { display: false } }, scales: scalesY() } });
        chart($('#cr-x', el), { type: 'bar', data: { labels: subs.map(s => DB.subjects[s].short), datasets: sib.map((c, i) => ({ label: c, data: subs.map(s => avg(App.classStudents(c).map(x => App.pct(x, s)))), backgroundColor: PALETTE[i], maxBarThickness: 16 })) }, options: { scales: scalesY(100, '%'), plugins: { legend: { position: 'bottom' } } } });
        const cnt = k => subsAll.filter(s => s.status === k).length;
        chart($('#cr-a', el), { type: 'doughnut', data: { labels: ['Graded', 'Submitted', 'Late', 'Pending', 'Missing'], datasets: [{ data: [cnt('Graded'), cnt('Submitted'), cnt('Late'), cnt('Pending'), cnt('Missing')], backgroundColor: ['#16A34A', PALETTE[0], '#D97706', '#CBD5E1', '#DC2626'] }] }, options: { cutout: '66%', plugins: { legend: { position: 'right' } } } });
      }
      draw();
    }
  });
})();
