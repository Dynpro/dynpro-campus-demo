/* =========================================================================
   Role dashboards: Student (middle/senior + kid variant), Teacher, Parent, Admin
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, avatar, fmtDate, daysUntil, inr, bar, ring, stat, subIcon, subjectChip, status, chart, scalesY, PALETTE, gradientFill } = UI;
  const S = () => State.get();
  const greet = () => 'Good morning';

  function dueLabel(iso) {
    const d = daysUntil(iso);
    if (d < 0) return `<span class="badge bad">${icon('alert', 'sm')}${-d}d overdue</span>`;
    if (d === 0) return '<span class="badge warn">Due today</span>';
    if (d === 1) return '<span class="badge warn">Due tomorrow</span>';
    return `<span class="badge">${icon('clock', 'sm')}in ${d} days</span>`;
  }

  // Leave that is waiting or approved and not over yet
  function leaveNote(st) {
    const l = SIS.leaveList(st.id).filter(x => ['Pending', 'Approved'].includes(x.status) && x.to >= DB.school.today).sort((a, b) => a.from < b.from ? -1 : 1)[0]; if (!l) return '';
    return `<div class="callout ${l.status === 'Approved' ? 'good' : 'info'} mt">${icon('calendar')}<span class="grow"><b>Leave ${l.status === 'Approved' ? 'approved' : 'requested'}</b> for ${esc(App.firstName(st.name))}: ${fmtDate(l.from, 'short')}${l.to !== l.from ? ' – ' + fmtDate(l.to, 'short') : ''} · ${esc(l.reason)}${l.status === 'Pending' ? '. Waiting for an answer from the school.' : ''}</span></div>`;
  }

  /* ============================ STUDENT ============================ */
  function studentDash(el) {
    const st = App.student();
    if (App.isKid()) return kidDash(el, st);
    const subs = Object.keys(st.marks);
    const overall = App.overall(st);
    const asg = App.assignmentsFor(st).map(a => ({ a, s: App.getSub(a.id, st.id) }));
    const due = asg.filter(x => x.a.status === 'Open' && x.s.status === 'Pending').sort((x, y) => x.a.due.localeCompare(y.a.due));
    const skills = subs.flatMap(sub => DB.allSkills(st.grade, sub));
    const mastered = skills.filter(k => App.skillScore(k.id) >= 90).length;
    const inProgress = skills.filter(k => { const v = App.skillScore(k.id); return v > 0 && v < 90; }).slice(0, 4);
    const quizzes = App.quizzes().filter(q => q.classId === st.classId && q.status !== 'Completed').sort((a, b) => (b.status === 'Live') - (a.status === 'Live') || (a.date < b.date ? -1 : 1));
    const wa = DB.weeklyActivity[st.id];

    el.innerHTML = `
      <div class="hero">
        <h1>${greet()}, ${esc(App.firstName(st.name))} 👋</h1>
        <p>You have <b>${due.length} assignments</b> due${quizzes[0] ? ` and <b>${esc(quizzes[0].title)}</b> ${quizzes[0].status === 'Live' ? 'is live now' : 'on ' + fmtDate(quizzes[0].date, 'short')}` : ''}. Keep your ${S().streak[st.id]}-day streak going!</p>
        <div class="hero-row">
          <div class="hm"><b>🔥 ${S().streak[st.id]} days</b><span>Learning streak</span></div>
          <div class="hm"><b>${(S().points[st.id]).toLocaleString('en-IN')}</b><span>Points earned</span></div>
          <div class="hm"><b>${mastered}/${skills.length}</b><span>Skills mastered</span></div>
          <div class="hm"><b>${DB.letter(overall)}</b><span>Current grade · ${overall}%</span></div>
          <button class="btn white" data-go="practice" style="align-self:center;margin-left:auto">${icon('play', 'sm')} Continue practice</button>
        </div>
      </div>
      <div class="kpi-row mt">
        ${stat({ icon: 'trending', tint: 'indigo', label: 'Overall score', value: overall + '%', delta: '+2.4% this term', link: 'gradebook' })}
        ${stat({ icon: 'calendar', tint: 'teal', label: 'Attendance', value: st.attendance + '%', sub: '3 absences this term', link: 'progress' })}
        ${stat({ icon: 'clipboard', tint: 'amber', label: 'Assignments due', value: due.length, sub: due[0] ? 'Next: ' + fmtDate(due[0].a.due, 'short') : 'All caught up', link: 'assignments' })}
        ${stat({ icon: 'target', tint: 'pink', label: 'Skills mastered', value: mastered, delta: '+8 this week', link: 'mastery' })}
      </div>
      ${leaveNote(st)}
      ${Plus.encourageBanner(st)}
      ${Plus.studentExtras(st)}
      <div class="grid g-2-1 mt">
        <div class="card">
          <div class="card-head"><h3>Continue learning</h3><button class="btn sm ghost" data-go="practice">All skills ${icon('arrow-right', 'sm')}</button></div>
          <div class="grid g2">${inProgress.map(k => { const v = App.skillScore(k.id); return `<div class="card hover" data-go="practice:${k.id}" style="padding:14px"><div class="row">${subIcon(k.subject, 36)}<div class="grow"><div class="li-title">${esc(k.name)}</div><div class="li-sub">${k.code} · ${esc(k.chapter)}</div></div></div><div class="row" style="margin-top:12px"><div class="grow">${bar(v, DB.subjects[k.subject].color, 'thin')}</div><b class="smart">${v}</b></div></div>`; }).join('')}</div>
          <div class="divider"></div>
          <div class="card-head" style="margin-bottom:8px"><h3>Weekly performance</h3><span class="subtle">Average practice score, last 12 weeks</span></div>
          <div class="chart-box sm"><canvas id="c-week"></canvas></div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Upcoming</h3><button class="btn sm ghost" data-go="assignments">View all</button></div>
          <div class="list">
            ${due.slice(0, 3).map(x => `<div class="li clickable" data-go="assignments:${x.a.id}"><div class="date-box"><span>${fmtDate(x.a.due, 'short').split(' ')[1]}</span><b>${x.a.due.slice(8)}</b></div><div class="grow"><div class="li-title">${esc(x.a.title)}</div><div class="li-sub">${DB.subjects[x.a.subject].name} · ${x.a.points} pts</div></div>${dueLabel(x.a.due)}</div>`).join('')}
            ${quizzes.map(q => `<div class="li clickable" data-go="assessments"><div class="date-box"><span>${fmtDate(q.date, 'short').split(' ')[1]}</span><b>${q.date.slice(8)}</b></div><div class="grow"><div class="li-title">${esc(q.title)}</div><div class="li-sub">Quiz · ${q.duration} min</div></div>${status(q.status)}</div>`).join('')}
            <div class="li clickable" data-go="announcements"><div class="date-box"><span>Dec</span><b>20</b></div><div class="grow"><div class="li-title">Annual Day – Kaleidoscope 2026</div><div class="li-sub">Event · Auditorium, 4:00 PM</div></div><span class="badge teal">Event</span></div>
          </div>
        </div>
      </div>
      <div class="grid g3 mt">
        <div class="card"><div class="card-head"><h3>Subject performance</h3><button class="btn sm ghost" data-go="subject-performance">Details</button></div><div class="chart-box sm"><canvas id="c-subj"></canvas></div></div>
        <div class="card">
          <div class="card-head"><h3>Explore & learn</h3></div>
          <div class="grid g2" style="gap:10px">
            ${[['learn3d', '🫀', 'Interactive 3D', 'Heart, cells, planets'], ['labs', '⚡', 'Virtual Labs', 'Circuits & pendulum'], ['library', '📚', 'Digital Library', '12 textbooks'], ['reading', '🎧', 'Reading & Listening', 'Read along with audio']].map(t => `<div class="card hover" data-go="${t[0]}" style="padding:12px"><div style="font-size:24px">${t[1]}</div><div class="li-title" style="margin-top:6px">${t[2]}</div><div class="li-sub">${t[3]}</div></div>`).join('')}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Announcements</h3><button class="btn sm ghost" data-go="announcements">All</button></div>
          <div class="list">${App.announcements().filter(Flow.canRead).slice(0, 3).map(a => `<div class="li clickable" data-go="announcements"><div class="li-ic tint-${a.category === 'Event' ? 'pink' : a.category === 'Exam' ? 'amber' : 'indigo'}">${icon('megaphone', 'sm')}</div><div class="grow"><div class="li-title">${esc(a.title)}</div><div class="li-sub">${esc(a.author)} · ${fmtDate(a.date, 'short')}</div></div></div>`).join('')}</div>
        </div>
      </div>`;

    chart($('#c-week', el), { type: 'line', data: { labels: DB.weeks, datasets: [{ label: 'Score', data: wa.score, borderColor: PALETTE[0], backgroundColor: c => gradientFill(c, PALETTE[0]), fill: true }] }, options: { plugins: { legend: { display: false } }, scales: scalesY(100, '%') } });
    chart($('#c-subj', el), { type: 'bar', data: { labels: subs.map(s => DB.subjects[s].short), datasets: [{ label: 'Score %', data: subs.map(s => App.pct(st, s)), backgroundColor: PALETTE[0], maxBarThickness: 26 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { max: 100, beginAtZero: true, ticks: { callback: v => v + '%' } }, y: { grid: { display: false } } } } });
  }

  function kidDash(el, st) {
    const subs = Object.keys(st.marks);
    const asg = App.assignmentsFor(st).map(a => ({ a, s: App.getSub(a.id, st.id) })).filter(x => x.a.status === 'Open' && x.s.status === 'Pending');
    const skills = subs.flatMap(sub => DB.allSkills(st.grade, sub));
    const pending = skills.filter(k => App.skillScore(k.id) < 90);
    const next = pending.filter(k => DB.QSETS[k.id]).concat(pending.filter(k => !DB.QSETS[k.id] && /^(math|evs)/.test(k.subject || ''))).concat(pending).filter((k, i, a) => a.indexOf(k) === i).slice(0, 3);
    const emojis = { english: '📖', math: '🔢', evs: '🌻', cs: '💻' };
    const colors = { english: 'linear-gradient(135deg,#F472B6,#FB7185)', math: 'linear-gradient(135deg,#818CF8,#6366F1)', evs: 'linear-gradient(135deg,#84CC16,#22C55E)', cs: 'linear-gradient(135deg,#A78BFA,#8B5CF6)' };
    el.innerHTML = `
      <div class="hero">
        <div class="row wrap" style="position:relative;z-index:1">
          <div style="font-size:64px;line-height:1">🦄</div>
          <div class="grow"><h1>Hi ${esc(App.firstName(st.name))}! Ready for today's adventure?</h1><p>You have collected <b>${S().stars[st.id]} stars</b> ⭐ and kept your streak for <b>${S().streak[st.id]} days</b> 🔥. Amazing!</p></div>
          <button class="btn white lg" data-go="practice${next[0] ? ':' + next[0].id : ''}">${icon('play')} Let's play & learn</button>
        </div>
      </div>
      ${leaveNote(st)}
      ${Plus.encourageBanner(st)}
      <h2 class="mt" style="margin-bottom:12px">🎒 My subjects</h2>
      <div class="grid g4">${subs.map(s => `<div class="card hover" data-go="curriculum:${s}" style="background:${colors[s]};color:#fff;border:0;text-align:center;padding:24px 14px"><div style="font-size:48px">${emojis[s]}</div><div style="font-weight:800;font-size:18px;margin-top:6px">${DB.subjects[s].short}</div><div style="margin-top:10px;background:rgba(255,255,255,.3);border-radius:99px;height:10px;overflow:hidden"><i style="display:block;height:100%;width:${App.pct(st, s)}%;background:#fff;border-radius:99px"></i></div><div style="font-size:13px;margin-top:6px;opacity:.9">${'⭐'.repeat(Math.round(App.pct(st, s) / 20))}</div></div>`).join('')}</div>
      <div class="grid g3 mt">
        <div class="card">
          <h2 style="margin-bottom:12px">🎯 Today's challenges</h2>
          <div class="list">${next.map((k, i) => `<div class="li clickable" data-go="practice:${k.id}"><div class="li-ic" style="background:#FEF3C7;font-size:20px">${['🐝', '🍕', '🚀'][i]}</div><div class="grow"><div class="li-title">${esc(k.name)}</div><div class="li-sub">Win up to 50 points</div></div>${icon('chevron-right')}</div>`).join('')}</div>
        </div>
        <div class="card">
          <h2 style="margin-bottom:12px">📝 My homework</h2>
          <div class="list">${asg.length ? asg.map(x => `<div class="li clickable" data-go="assignments:${x.a.id}"><div class="li-ic" style="background:#E0E7FF;font-size:20px">✏️</div><div class="grow"><div class="li-title">${esc(x.a.title)}</div><div class="li-sub">Due ${fmtDate(x.a.due, 'short')}</div></div></div>`).join('') : '<p>All done! 🎉</p>'}</div>
        </div>
        <div class="card" style="text-align:center">
          <h2 style="margin-bottom:8px">🏆 My stars</h2>
          ${ring(78, 130, '#F97316', '⭐ ' + S().stars[st.id], 'stars')}
          <p class="muted" style="margin-top:10px">Only <b>14 more stars</b> to unlock the <b>Super Reader</b> badge!</p>
          <button class="btn primary" data-go="gamification">See my badges</button>
        </div>
      </div>
      <h2 class="mt" style="margin-bottom:12px">✨ Fun zone</h2>
      <div class="grid g4">
        ${[['learn3d', '🪐', 'Visit the planets', '#DBEAFE'], ['reading', '🎧', 'Story time', '#FCE7F3'], ['library', '📚', 'My books', '#DCFCE7'], ['labs', '🔦', 'Science lab', '#FEF3C7']].map(t => `<div class="card hover" data-go="${t[0]}" style="background:${t[3]};border:0;text-align:center;padding:22px"><div style="font-size:44px">${t[1]}</div><b style="font-size:16px">${t[2]}</b></div>`).join('')}
      </div>`;
  }

  /* ============================ TEACHER ============================ */
  function teacherDash(el) {
    const t = App.teacher();
    const myClasses = t.classes;
    const students = DB.students.filter(s => myClasses.includes(s.classId));
    const myAsg = App.assignments().filter(a => a.teacher === t.id);
    const toGrade = myAsg.reduce((n, a) => n + App.subsFor(a).filter(s => s.status === 'Submitted' || s.status === 'Late').length, 0);
    const avgFor = cid => { const ss = DB.students.filter(s => s.classId === cid); return Math.round(ss.reduce((x, s) => x + App.pct(s, t.subject), 0) / ss.length * 10) / 10; };
    const classAvg = Math.round(myClasses.reduce((x, c) => x + avgFor(c), 0) / myClasses.length * 10) / 10;
    const sched = ERPHR.teacherDay(t.id, 'Mon'); // today is Mon 14 Dec 2026
    const reg = SIS.register(SIS.MAIN, t.classTeacher, DB.school.today), here = reg.list.length - Object.values(reg.marks).filter(m => m === 'A').length;
    const leaves = SIS.leaveList().filter(l => SIS.canDecideLeave(l)), meets = Flow.meetings().filter(m => m.status === 'Requested');
    const nextQuiz = App.quizzes().filter(q => q.teacher === t.id && q.status !== 'Completed').sort((a, b) => a.date < b.date ? -1 : 1)[0];
    const atRisk = DB.students.filter(s => s.classId === t.classTeacher || s.classId === 'VIII-A').filter(s => App.pct(s, 'math') < 62).slice(0, 5);

    el.innerHTML = `
      <div class="hero">
        <h1>${greet()}, ${esc(t.title + ' ' + t.name.split(' ')[1])} ☀️</h1>
        <p>You have <b>${sched.length} classes</b> today, <b>${toGrade} submissions</b> waiting to be graded${nextQuiz ? ` and ${esc(nextQuiz.title)} ${nextQuiz.status === 'Live' ? 'live now' : 'on ' + fmtDate(nextQuiz.date, 'short')} for ${nextQuiz.classId}` : ''}.</p>
        <div class="hero-row">
          <button class="btn white" data-go="assignments:new">${icon('plus', 'sm')} New assignment</button>
          <button class="btn white" data-go="lesson-builder">${icon('edit', 'sm')} Build a lesson</button>
          <button class="btn white" data-go="attendance">${icon('check-circle', 'sm')} Take attendance</button>
          <button class="btn white" data-go="announcements:new">${icon('megaphone', 'sm')} Post announcement</button>
        </div>
      </div>
      <div class="kpi-row mt">
        ${stat({ icon: 'users', tint: 'indigo', label: 'My students', value: students.length, sub: myClasses.length + ' classes · ' + myClasses.join(', '), link: 'students' })}
        ${stat({ icon: 'inbox', tint: 'amber', label: 'To grade', value: toGrade, sub: 'Across ' + myAsg.filter(a => a.status === 'Open').length + ' open assignments', link: 'assignments' })}
        ${stat({ icon: 'trending', tint: 'teal', label: 'Avg. class score', value: classAvg + '%', delta: '+1.8% vs last month', link: 'class-reports' })}
        ${stat({ icon: 'check-circle', tint: 'pink', label: 'Attendance today', value: reg.submitted ? Math.round(here / reg.list.length * 1000) / 10 + '%' : 'Not taken', sub: reg.submitted ? `${t.classTeacher} · ${here} of ${reg.list.length} present` : `${t.classTeacher} register is waiting`, link: 'attendance' })}
      </div>
      ${leaves.length || meets.length ? `<div class="grid g2 mt">${leaves.length ? `<div class="card"><div class="card-head"><h3>Leave requests</h3><button class="btn sm ghost" data-go="leave">All</button></div><div class="list">${leaves.slice(0, 4).map(l => { const s = DB.studentById[l.student] || { name: SIS.userName(l.student), classId: '' }; return `<div class="li">${avatar(s.name, 'sm')}<div class="grow"><div class="li-title">${esc(s.name)} · ${s.classId}</div><div class="li-sub">${fmtDate(l.from, 'short')}${l.to !== l.from ? ' – ' + fmtDate(l.to, 'short') : ''} · ${esc(l.reason)}</div></div><button class="btn sm" data-go="leave">Answer</button></div>`; }).join('')}</div></div>` : ''}${meets.length ? `<div class="card"><div class="card-head"><h3>Meeting requests</h3><button class="btn sm ghost" data-go="messages">All</button></div><div class="list">${meets.slice(0, 4).map(m => `<div class="li"><div class="li-ic tint-teal">${icon('calendar', 'sm')}</div><div class="grow"><div class="li-title">${esc(DB.parentById[m.parent].name)}</div><div class="li-sub">About ${esc(DB.studentById[m.student].name)} · ${esc(m.slot)}</div></div><button class="btn sm" data-go="messages">Answer</button></div>`).join('')}</div></div>` : ''}</div>` : ''}
      <div class="grid g-2-1 mt">
        <div class="card pad0"><div class="card-head" style="padding:16px 20px 0"><h3>Class overview</h3><button class="btn sm ghost" data-go="class-analytics">Class analytics ${icon('arrow-right', 'sm')}</button></div>${Plus.classOverview(t)}</div>
        <div class="card"><div class="card-head"><h3>Parent-access requests</h3><button class="btn sm ghost" data-go="students:requests">Manage</button></div><div id="pr-host"></div></div>
      </div>
      <div class="grid g-2-1 mt">
        <div class="card">
          <div class="card-head"><h3>Class performance · ${DB.subjects[t.subject].name}</h3><button class="btn sm ghost" data-go="class-reports">Full report</button></div>
          <div class="card-sub">Average term score by class and assessment</div>
          <div class="chart-box"><canvas id="c-cls"></canvas></div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Today · Monday</h3><button class="btn sm ghost" data-go="timetable">Week</button></div>
          <div class="list">${sched.map(x => `<div class="li"><div style="width:62px" class="subtle"><b style="color:var(--text);font-size:13px">${x.time.split(' – ')[0]}</b><br>P${x.p + 1}</div><div class="li-ic tint-${x.covering ? 'pink' : 'indigo'}">${icon(x.covering ? 'swap' : 'users', 'sm')}</div><div class="grow"><div class="li-title">Class ${x.sec}${x.covering ? ' <span class="badge info">Cover</span>' : ''}</div><div class="li-sub">${DB.subjects[x.subject] ? DB.subjects[x.subject].name : x.subject} · ${DB.sections.find(s => s.id === x.sec).room}</div></div></div>`).join('') || '<p class="muted">No classes scheduled today.</p>'}</div>
        </div>
      </div>
      <div class="grid g3 mt">
        <div class="card">
          <div class="card-head"><h3>Needs grading</h3><button class="btn sm ghost" data-go="assignments">Open</button></div>
          <div class="list">${myAsg.filter(a => a.status === 'Open').map(a => { const subs = App.subsFor(a); const n = subs.filter(s => ['Submitted', 'Late', 'Graded'].includes(s.status)).length, g = subs.filter(s => s.status === 'Submitted' || s.status === 'Late').length; return `<div class="li clickable" data-go="assignments:${a.id}"><div class="li-ic tint-amber">${icon('clipboard', 'sm')}</div><div class="grow"><div class="li-title">${esc(a.title)}</div><div class="li-sub">${a.classId} · ${n} of ${subs.length} submitted${g ? ` · <b>${g} to grade</b>` : ''}</div>${bar(n / subs.length * 100, null, 'thin')}</div></div>`; }).join('')}</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Students needing support</h3><button class="btn sm ghost" data-go="mastery">Insights</button></div>
          <div class="list">${atRisk.map(s => `<div class="li clickable" data-go="students:${s.id}">${avatar(s.name, 'sm')}<div class="grow"><div class="li-title">${esc(s.name)}</div><div class="li-sub">${s.classId} · Maths ${App.pct(s, 'math')}%</div></div><span class="badge warn">${icon('alert', 'sm')}Below 62%</span></div>`).join('')}</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Assignment completion</h3></div>
          <div class="chart-box sm"><canvas id="c-comp"></canvas></div>
        </div>
      </div>`;

    chart($('#c-cls', el), { type: 'bar', data: { labels: DB.assessments.map(a => a.name), datasets: myClasses.map((c, i) => ({ label: c, data: DB.assessments.map(a => { const ss = DB.students.filter(s => s.classId === c); return Math.round(ss.reduce((x, s) => x + App.marks(s, t.subject, a.id) / a.max * 100, 0) / ss.length); }), backgroundColor: PALETTE[i], maxBarThickness: 18 })) }, options: { scales: scalesY(100, '%'), plugins: { legend: { position: 'bottom' } } } });
    Plus.parentRequests($('#pr-host', el), { compact: true });
    const all = myAsg.flatMap(a => App.subsFor(a));
    const cnt = k => all.filter(s => s.status === k).length;
    chart($('#c-comp', el), { type: 'doughnut', data: { labels: ['Graded', 'Submitted', 'Late', 'Pending', 'Missing'], datasets: [{ data: [cnt('Graded'), cnt('Submitted'), cnt('Late'), cnt('Pending'), cnt('Missing')], backgroundColor: ['#16A34A', PALETTE[0], '#D97706', '#CBD5E1', '#DC2626'] }] }, options: { cutout: '68%', plugins: { legend: { position: 'right' } } } });
  }

  /* ============================ PARENT ============================ */
  function parentDash(el) {
    const kids = App.children();
    const st = App.student();
    const subs = Object.keys(st.marks);
    const asg = App.assignmentsFor(st).map(a => ({ a, s: App.getSub(a.id, st.id) }));
    const pending = asg.filter(x => x.a.status === 'Open' && x.s.status === 'Pending').sort((x, y) => x.a.due < y.a.due ? -1 : 1);
    const paidNow = S().feePayments[st.id] || 0, fee = Object.assign({}, DB.fees.find(f => f.studentId === st.id), paidNow ? { status: 'Paid', due: 0 } : {});
    const ct = DB.teacherById[DB.sections.find(s => s.id === st.classId).classTeacher];
    const fb = Flow.feedbackFor(st.id);
    el.innerHTML = `
      ${UI.pageHead('Welcome, ' + esc(App.me().name.replace(/^(Mr\.|Ms\.|Mrs\.)\s+(\S+)\s+(.*)$/, '$1 $3')) + ' 👋', 'Here is how your children are doing this week. Tap a child to switch.', `<button class="btn" data-go="child-report">${icon('file', 'sm')} Child report</button><button class="btn primary" data-go="messages:encourage">${icon('heart', 'sm')} Send encouragement</button>`)}
      <div class="grid g2">${kids.map(k => { const o = App.overall(k); return `<div class="card hover" data-child="${k.id}" style="${k.id === st.id ? 'border-color:var(--teal);box-shadow:0 0 0 3px var(--teal-50)' : ''}"><div class="row">${avatar(k.name, 'lg')}<div class="grow"><h2>${esc(k.name)}</h2><div class="muted">${DB.gradeById[k.grade].label} – ${k.section} · Roll ${k.roll}</div>${k.id === st.id ? '<span class="badge teal" style="margin-top:6px">Viewing</span>' : '<span class="badge" style="margin-top:6px">Tap to view</span>'}</div><div class="row" style="gap:18px">${ring(o, 76, 'var(--teal)', DB.letter(o), o + '%')}${ring(k.attendance, 76, 'var(--blue)', k.attendance + '%', 'attend.')}</div></div></div>`; }).join('')}</div>
      <div class="kpi-row mt">
        ${stat({ icon: 'trending', tint: 'teal', label: 'Overall score', value: App.overall(st) + '%', delta: 'Improving steadily', link: 'gradebook' })}
        ${stat({ icon: 'calendar', tint: 'blue', label: 'Attendance', value: st.attendance + '%', sub: 'Class average 92%', link: 'attendance' })}
        ${stat({ icon: 'clipboard', tint: 'amber', label: 'Pending work', value: pending.length, sub: pending[0] ? 'Next due ' + fmtDate(pending[0].a.due, 'short') : 'All submitted', link: 'assignments' })}
        ${stat({ icon: 'wallet', tint: fee.status === 'Paid' ? 'good' : 'pink', label: 'Fees', value: fee.status === 'Paid' ? 'Paid' : inr(fee.due), sub: fee.status === 'Paid' ? 'Next: Q4 on 10 Jan' : 'Q3 instalment due', link: 'fees' })}
      </div>
      ${leaveNote(st)}
      ${Plus.parentExtras(st)}
      <div class="grid g-3-2 mt">
        <div class="card"><div class="card-head"><h3>Subject scores</h3><button class="btn sm ghost" data-go="subject-performance">Details</button></div><div class="card-sub">${esc(App.firstName(st.name))}'s term score compared with the class average</div><div class="chart-box"><canvas id="c-ps"></canvas></div></div>
        <div class="card">
          <div class="card-head"><h3>Assignments & tests</h3><button class="btn sm ghost" data-go="assignments">All</button></div>
          <div class="list">${asg.slice().sort((x, y) => (y.s.status === 'Pending') - (x.s.status === 'Pending') || (x.a.due < y.a.due ? 1 : -1)).slice(0, 5).map(x => `<div class="li">${subIcon(x.a.subject, 34)}<div class="grow"><div class="li-title">${esc(x.a.title)}</div><div class="li-sub">Due ${fmtDate(x.a.due, 'short')}${x.s.score != null ? ' · Score ' + x.s.score + '/' + x.a.points : ''}</div></div>${status(x.s.status)}</div>`).join('')}</div>
        </div>
      </div>
      <div class="grid g3 mt">
        <div class="card"><div class="card-head"><h3>Monthly attendance</h3></div><div class="chart-box sm"><canvas id="c-pa"></canvas></div></div>
        <div class="card">
          <div class="card-head"><h3>Latest teacher feedback</h3><button class="btn sm ghost" data-go="feedback">All</button></div>
          ${fb.slice(0, 2).map(f => { const tt = DB.teacherById[f.teacher]; return `<div class="li" style="align-items:flex-start">${avatar(tt.name, 'sm')}<div class="grow"><div class="li-title">${esc(tt.full)} <span class="subtle">· ${DB.subjects[f.subject].short}</span></div><div class="muted" style="font-size:13px">“${esc(f.text)}”</div></div></div>`; }).join('')}
        </div>
        <div class="card">
          <div class="card-head"><h3>Class teacher</h3></div>
          <div class="row">${avatar(ct.name, 'lg')}<div><b>${esc(ct.full)}</b><div class="subtle">Class teacher · ${st.classId}</div><div class="subtle">${esc(ct.phone)}</div></div></div>
          <div class="row mt"><button class="btn primary sm" data-go="messages">${icon('message', 'sm')} Send message</button><button class="btn sm" data-go="weekly-report">${icon('file', 'sm')} Weekly report</button></div>
          <div class="divider"></div>
          <div class="li-title">Next event</div><div class="li-sub">Annual Day · Sat 20 Dec, 4:00 PM</div>
        </div>
      </div>`;
    $$('[data-child]', el).forEach(c => c.onclick = () => { S().session.childId = c.dataset.child; State.save(); App.refreshChrome(); Nav.route(); });
    const classmates = DB.students.filter(s => s.classId === st.classId);
    chart($('#c-ps', el), { type: 'bar', data: { labels: subs.map(s => DB.subjects[s].short), datasets: [{ label: App.firstName(st.name), data: subs.map(s => App.pct(st, s)), backgroundColor: PALETTE[1], maxBarThickness: 26 }, { label: 'Class average', data: subs.map(s => Math.round(classmates.reduce((x, c) => x + App.pct(c, s), 0) / classmates.length)), backgroundColor: '#CBD5E1', maxBarThickness: 26 }] }, options: { scales: scalesY(100, '%'), plugins: { legend: { position: 'bottom' } } } });
    const ma = DB.monthlyAttendance[st.id];
    chart($('#c-pa', el), { type: 'line', data: { labels: ma.map(m => m.m), datasets: [{ label: 'Attendance', data: ma.map(m => m.v), borderColor: PALETTE[4], backgroundColor: c => gradientFill(c, PALETTE[4]), fill: true, pointRadius: 3 }] }, options: { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { min: 80, max: 100, ticks: { callback: v => v + '%' } } } } });
  }

  /* ============================ ADMIN ============================ */
  function adminDash(el) {
    const total = DB.students.length + S().newStudents.length, att = SIS.today([SIS.MAIN]);
    const awayNow = ERP.absentTeachers(), noCover = ERPHR.gaps(DB.school.today).filter(g => !((ERP.db().subs[DB.school.today] || {})[g.key]));
    const fees = DB.fees;
    const collected = fees.reduce((t, f) => t + f.paid + ((S().feePayments[f.studentId] || 0)), 0);
    const expected = fees.reduce((t, f) => t + f.annual * 0.75, 0);
    const overdue = fees.filter(f => f.status === 'Overdue' && !S().feePayments[f.studentId]).length;
    const byGrade = DB.grades.map(g => DB.students.filter(s => s.grade === g.id).length);
    const bands = ['Pre-Primary', 'Primary', 'Middle', 'Secondary', 'Senior Secondary'];
    const bandAvg = bands.map(b => { const ss = DB.students.filter(s => DB.gradeById[s.grade].band === b); return Math.round(ss.reduce((t, s) => t + App.overall(s), 0) / ss.length * 10) / 10; });
    el.innerHTML = `
      <div class="hero">
        <h1>${esc(DB.school.name)}</h1>
        <p>Academic Year ${DB.school.currentYear} · ${DB.school.currentTerm} · Monday, 14 December 2026</p>
        <div class="hero-row">
          <div class="hm"><b>${total.toLocaleString('en-IN')}</b><span>Students enrolled</span></div>
          <div class="hm"><b>${DB.teachers.length}</b><span>Teaching staff</span></div>
          <div class="hm"><b>${DB.sections.length}</b><span>Sections · LKG–XII</span></div>
          <div class="hm"><b>${Math.round(collected / expected * 100)}%</b><span>Fee collection (to Q3)</span></div>
        </div>
      </div>
      <div class="kpi-row mt">
        ${stat({ icon: 'users', tint: 'indigo', label: 'Total students', value: total.toLocaleString('en-IN'), delta: (() => { const ys = DB.academicYears, i = ys.findIndex(y => y.status === 'Current'), prev = ys[i - 1]; return prev && prev.students ? '+' + ((total / prev.students - 1) * 100).toFixed(1) + '% vs last year' : ''; })(), link: 'students' })}
        ${stat({ icon: 'check-circle', tint: 'teal', label: 'Attendance today', value: att.pct == null ? '—' : att.pct + '%', sub: `${att.present.toLocaleString('en-IN')} present · ${att.total - att.present} absent · ${att.pending} class${att.pending === 1 ? '' : 'es'} pending`, link: 'attendance' })}
        ${stat({ icon: 'wallet', tint: 'amber', label: 'Fees collected', value: '₹' + (collected / 1e7).toFixed(2) + ' Cr', sub: overdue + ' overdue accounts', link: 'fees' })}
        ${stat({ icon: 'award', tint: 'pink', label: 'School average', value: Math.round(DB.students.reduce((t, s) => t + App.overall(s), 0) / DB.students.length * 10) / 10 + '%', delta: '+1.2% vs Term 1', link: 'class-reports' })}
      </div>
      ${Plus.adminKpis()}
      <div class="grid g-2-1 mt">
        <div class="card"><div class="card-head"><h3>Enrolment by grade</h3><button class="btn sm ghost" data-go="grades">Manage sections</button></div><div class="chart-box"><canvas id="c-enr"></canvas></div></div>
        <div class="card"><div class="card-head"><h3>Fee collection status</h3><button class="btn sm ghost" data-go="fees">Records</button></div><div class="chart-box"><canvas id="c-fee"></canvas></div></div>
      </div>
      <div class="grid g3 mt">
        <div class="card"><div class="card-head"><h3>Attendance trend</h3></div><div class="chart-box sm"><canvas id="c-att"></canvas></div></div>
        <div class="card"><div class="card-head"><h3>Average score by stage</h3></div><div class="chart-box sm"><canvas id="c-band"></canvas></div></div>
        <div class="card">
          <div class="card-head"><h3>Needs attention</h3></div>
          <div class="list">
            <div class="li clickable" data-go="fees"><div class="li-ic tint-bad">${icon('wallet', 'sm')}</div><div class="grow"><div class="li-title">${overdue} fee accounts overdue</div><div class="li-sub">Send reminders to parents</div></div>${icon('chevron-right', 'sm')}</div>
            ${awayNow.length ? `<div class="li clickable" data-go="substitutions"><div class="li-ic tint-${noCover.length ? 'amber' : 'good'}">${icon(noCover.length ? 'alert' : 'check', 'sm')}</div><div class="grow"><div class="li-title">${noCover.length ? noCover.length + ' period' + (noCover.length > 1 ? 's need' : ' needs') + ' a substitute' : 'Every period is covered'}</div><div class="li-sub">${awayNow.map(s => esc(DB.teacherById[s.teacherId].full)).join(', ')} away today</div></div>${icon('chevron-right', 'sm')}</div>` : ''}
            <div class="li clickable" data-go="exams"><div class="li-ic tint-indigo">${icon('calendar', 'sm')}</div><div class="grow"><div class="li-title">Pre-Board 1 starts 21 Dec</div><div class="li-sub">Admit cards on 18 Dec</div></div>${icon('chevron-right', 'sm')}</div>
            <div class="li clickable" data-go="students"><div class="li-ic tint-teal">${icon('users', 'sm')}</div><div class="grow"><div class="li-title">3 admission enquiries</div><div class="li-sub">For academic year 2027-28</div></div>${icon('chevron-right', 'sm')}</div>
          </div>
        </div>
      </div>
      <div class="grid g2 mt">
        <div class="card pad0"><div class="card-head" style="padding:16px 20px 0"><h3>Upcoming examinations</h3><button class="btn sm ghost" data-go="exams">All exams</button></div>
          <table class="tbl"><thead><tr><th>Exam</th><th>Grades</th><th>Dates</th><th>Status</th></tr></thead><tbody>${App.exams().filter(e => e.status !== 'Results Published').map(e => `<tr class="clickable" data-go="exams"><td><b>${esc(e.name)}</b></td><td>${e.grades}</td><td>${fmtDate(e.start, 'short')} – ${fmtDate(e.end, 'short')}</td><td>${status(e.status)}</td></tr>`).join('')}</tbody></table></div>
        <div class="card">
          <div class="card-head"><h3>Quick actions</h3></div>
          <div class="grid g2" style="gap:10px">
            ${[['students:new', 'plus', 'Admit a student', 'indigo'], ['announcements:new', 'megaphone', 'Post announcement', 'pink'], ['exams:new', 'calendar', 'Schedule exam', 'amber'], ['academic-years', 'layers', 'Academic calendar', 'teal'], ['teachers', 'users', 'Staff directory', 'blue'], ['class-reports', 'file', 'Generate reports', 'violet']].map(a => `<button class="card hover row" data-go="${a[0]}" style="padding:12px;text-align:left"><span class="li-ic tint-${a[3]}">${icon(a[1], 'sm')}</span><b style="font-size:13px">${a[2]}</b></button>`).join('')}
          </div>
        </div>
      </div>`;
    chart($('#c-enr', el), { type: 'bar', data: { labels: DB.grades.map(g => g.id), datasets: [{ label: 'Students', data: byGrade, backgroundColor: PALETTE[0], maxBarThickness: 28 }] }, options: { plugins: { legend: { display: false } }, scales: scalesY() } });
    const paidN = fees.filter(f => f.status === 'Paid' || S().feePayments[f.studentId]).length, dueN = fees.filter(f => f.status === 'Due' && !S().feePayments[f.studentId]).length;
    chart($('#c-fee', el), { type: 'doughnut', data: { labels: ['Paid', 'Due', 'Overdue'], datasets: [{ data: [paidN, dueN, overdue], backgroundColor: ['#16A34A', '#D97706', '#DC2626'] }] }, options: { cutout: '66%', plugins: { legend: { position: 'bottom' } } } });
    chart($('#c-att', el), { type: 'line', data: { labels: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], datasets: [{ label: 'Attendance', data: [93.1, 92.4, 94.0, 91.8, 93.5, 94.2], borderColor: PALETTE[1], backgroundColor: c => gradientFill(c, PALETTE[1]), fill: true, pointRadius: 3 }] }, options: { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { min: 85, max: 100, ticks: { callback: v => v + '%' } } } } });
    Plus.adminCharts(el);
    chart($('#c-band', el), { type: 'bar', data: { labels: ['Pre-Pri.', 'Primary', 'Middle', 'Second.', 'Sr. Sec.'], datasets: [{ label: 'Average score', data: bandAvg, backgroundColor: PALETTE[4], maxBarThickness: 30 }] }, options: { plugins: { legend: { display: false } }, scales: scalesY(100, '%') } });
  }

  Nav.register('dashboard', {
    title: 'Dashboard',
    render(el, p, role) {
      if (role === 'student') return studentDash(el);
      if (role === 'teacher') return teacherDash(el);
      if (role === 'parent') return parentDash(el);
      if (role === 'ops') return ERPConnect.opsDash(el);
      return adminDash(el);
    }
  });
})();
