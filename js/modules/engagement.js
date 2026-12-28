/* =========================================================================
   Gamification, Parent portal pages (Child Overview, Weekly Report,
   Teacher Feedback) and Profile & Settings
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, avatar, fmtDate, bar, ring, stat, subIcon, subjectChip, status, chart, scalesY, PALETTE, modal, toast, opts, formData, pageHead, confirmBox, confetti, gradientFill } = UI;
  const S = () => State.get();

  /* ============================ Gamification ============================ */
  Nav.register('gamification', {
    title: 'Achievements',
    render(el) {
      const st = App.student(); const kid = App.isKid();
      const pts = S().points[st.id] || 0, stars = S().stars[st.id] || 0, streak = S().streak[st.id] || 0;
      const level = Math.floor(pts / 400) + 1, into = pts % 400;
      const earned = b => b.earned || S().earnedBadges.includes(b.id);
      const mates = App.classStudents(st.classId).map(s => ({ s, p: s.id === st.id ? pts : Math.round(800 + s.ability * 2600 + (parseInt(s.id.replace(/\D/g, ''), 10) % 37) * 9) })).sort((a, b) => b.p - a.p);
      const myRank = mates.findIndex(x => x.s.id === st.id) + 1;
      const days = Array.from({ length: 35 }, (_, i) => { const back = 34 - i; return back < streak ? 3 : ((i * 7) % 5 === 0 ? 0 : (i * 3) % 4); });
      el.innerHTML = pageHead(kid ? '🏆 My Treasure Chest' : 'Achievements & Rewards', 'Earn points, stars and badges as you learn. Keep your streak alive!') + `
        <div class="hero"><div class="hero-row" style="margin-top:0;align-items:center">
          <div class="hm" style="text-align:center"><div style="font-size:30px">🔥</div><b>${streak} days</b><span>Current streak</span></div>
          <div class="hm" style="text-align:center"><div style="font-size:30px">⭐</div><b>${stars}</b><span>Stars</span></div>
          <div class="hm" style="text-align:center"><div style="font-size:30px">💎</div><b>${pts.toLocaleString('en-IN')}</b><span>Points</span></div>
          <div class="hm" style="text-align:center"><div style="font-size:30px">🏅</div><b>${DB.badges.filter(earned).length}/${DB.badges.length}</b><span>Badges</span></div>
          <div class="grow" style="min-width:220px"><b style="font-size:18px">Level ${level} · ${['Explorer', 'Achiever', 'Scholar', 'Champion', 'Legend'][Math.min(4, Math.floor(level / 3))]}</b><div style="margin:8px 0 4px;background:rgba(255,255,255,.25);border-radius:99px;height:10px;overflow:hidden"><i style="display:block;height:100%;width:${into / 4}%;background:#fff;border-radius:99px"></i></div><span style="font-size:12.5px;opacity:.9">${400 - into} points to Level ${level + 1}</span></div>
        </div></div>
        <div class="grid g-2-1 mt">
          <div class="card"><div class="card-head"><h3>Badges</h3><span class="subtle">Click a badge for details</span></div><div class="badge-grid">${DB.badges.map(b => `<div class="bdg ${earned(b) ? '' : 'locked'}" data-b="${b.id}"><div class="bi">${b.icon}</div><b>${b.name}</b><small>${earned(b) ? 'Earned' : 'Locked'}</small></div>`).join('')}</div></div>
          <div class="col">
            <div class="card"><div class="card-head"><h3>Class leaderboard</h3><span class="badge info">You are #${myRank}</span></div>${mates.slice(0, 6).map((x, i) => `<div class="lb-row ${x.s.id === st.id ? 'me' : ''}"><span class="lb-rank">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>${avatar(x.s.name, 'sm')}<span class="grow" style="font-weight:600;font-size:13px">${esc(x.s.name)}${x.s.id === st.id ? ' (you)' : ''}</span><b style="font-size:13px">${x.p.toLocaleString('en-IN')}</b></div>`).join('')}${myRank > 6 ? `<div class="lb-row me"><span class="lb-rank">${myRank}</span>${avatar(st.name, 'sm')}<span class="grow" style="font-weight:600">You</span><b>${pts}</b></div>` : ''}</div>
            <div class="card"><div class="card-head"><h3>Learning streak</h3><span class="subtle">Last 5 weeks</span></div><div class="heat">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<div class="hd">${d}</div>`).join('')}${days.map((v, i) => `<div class="hc" title="${v ? v * 10 + ' min practised' : 'No practice'}" style="background:${['#EEF1F6', '#C7D2FE', '#818CF8', '#4F46E5'][v]};${i === 34 ? 'box-shadow:0 0 0 2px #F59E0B' : ''}"></div>`).join('')}</div><div class="legend"><span>Less</span>${['#EEF1F6', '#C7D2FE', '#818CF8', '#4F46E5'].map(c => `<span><i style="background:${c}"></i></span>`).join('')}<span>More</span></div></div>
          </div>
        </div>
        <div class="grid g2 mt">
          <div class="card"><div class="card-head"><h3>Challenges</h3></div><div class="list">${[['Daily: answer 20 questions', 14, 20, 'practice', '🎯', 50], ['Daily: read for 15 minutes', 15, 15, 'reading', '📖', 30], ['Weekly: master 3 new skills', 2, 3, 'practice', '🏅', 150], ['Weekly: complete a virtual lab', 0, 1, 'labs', '⚗️', 80], ['Explore: visit all 3D models', Object.keys((S().modelsViewed[st.id] || {})).length, 4, 'learn3d', '🪐', 60]].map(c => `<div class="li"><div class="li-ic" style="background:#FEF3C7;font-size:20px">${c[4]}</div><div class="grow"><div class="row between"><div class="li-title">${c[0]}</div><span class="subtle">${Math.min(c[1], c[2])}/${c[2]}</span></div>${bar(Math.min(100, c[1] / c[2] * 100), c[1] >= c[2] ? 'var(--good)' : null, 'thin')}</div>${c[1] >= c[2] ? '<span class="badge good">+' + c[5] + '</span>' : `<button class="btn sm" data-go="${c[3]}">Go</button>`}</div>`).join('')}</div></div>
          <div class="card"><div class="card-head"><h3>Reward shop</h3><span class="badge warn">⭐ ${stars} stars</span></div><div class="grid g2" style="gap:10px">${[['🎩', 'Wizard hat avatar', 20], ['🦸', 'Superhero frame', 35], ['🌈', 'Rainbow theme', 50], ['🐉', 'Dragon pet', 80]].map(r => `<div class="card" style="padding:12px;text-align:center"><div style="font-size:34px">${r[0]}</div><div class="li-title" style="font-size:13px">${r[1]}</div><button class="btn sm block mt" data-buy="${r[2]}" data-n="${r[1]}" ${(S().bought || []).includes(r[1]) ? 'disabled' : ''}>${(S().bought || []).includes(r[1]) ? 'Owned' : '⭐ ' + r[2]}</button></div>`).join('')}</div></div>
        </div>`;
      $$('[data-b]', el).forEach(c => c.onclick = () => { const b = DB.badges.find(x => x.id === c.dataset.b); modal({ title: b.name, body: `<div style="text-align:center"><div class="bdg ${earned(b) ? '' : 'locked'}" style="border:0;cursor:default"><div class="bi" style="width:96px;height:96px;font-size:46px">${b.icon}</div></div><p class="muted">${b.desc}</p>${earned(b) ? '<span class="badge good">' + icon('check', 'sm') + ' Earned</span>' : '<span class="badge">' + icon('lock', 'sm') + ' Keep going to unlock</span>'}</div>`, foot: '<button class="btn primary" data-close>Close</button>' }); });
      $$('[data-buy]', el).forEach(b => b.onclick = () => { const cost = +b.dataset.buy; if (S().stars[st.id] < cost) { toast('Not enough stars yet. Keep practising!', 'info'); return; } S().stars[st.id] -= cost; (S().bought = S().bought || []).push(b.dataset.n); State.save(); confetti(); toast('Unlocked: ' + b.dataset.n); App.refreshChrome(); Nav.route(); });
    }
  });

  /* ============================ Parent: Child Overview ============================ */
  Nav.register('child-overview', {
    title: 'Child Overview',
    render(el) {
      const st = App.student(); const subs = Object.keys(st.marks);
      const sec = DB.sections.find(s => s.id === st.classId); const ct = DB.teacherById[sec.classTeacher];
      const today = ERP.row(st.classId, 'Mon').filter(Boolean);
      const LO = DB.isKidGrade(st.grade) ? DB.learningOutcomesIV : DB.learningOutcomes;
      const best = LO.slice().sort((a, b) => b.mastery - a.mastery)[0], worst = LO.slice().sort((a, b) => a.mastery - b.mastery)[0];
      el.innerHTML = pageHead('Child Overview', 'A complete picture of your child\'s school life') + `
        <div class="card row wrap">${avatar(st.name, 'xl')}<div class="grow"><h1>${esc(st.name)}</h1><div class="muted">${DB.gradeById[st.grade].label} – ${st.section} · Roll ${st.roll} · ${st.id} · ${st.house} House</div><div class="row wrap mt"><span class="badge info">${icon('user', 'sm')} Class teacher: ${esc(ct.full)}</span><span class="badge">${icon('home', 'sm')} Room ${sec.room}</span><span class="badge">${icon('calendar', 'sm')} DOB ${fmtDate(st.dob)}</span></div></div><div class="row" style="gap:18px">${ring(App.overall(st), 96, 'var(--teal)', DB.letter(App.overall(st)), App.overall(st) + '%')}${ring(st.attendance, 96, 'var(--blue)', st.attendance + '%', 'attendance')}</div></div>
        <div class="grid g-2-1 mt">
          <div class="card"><div class="card-head"><h3>Subjects</h3><button class="btn sm ghost" data-go="gradebook">Report card</button></div><div class="list">${subs.map(s => { const t = DB.teachers.find(t => t.subjects.includes(s) && t.classes.includes(st.classId)) || DB.teachers.find(t => t.subjects.includes(s)); const p = App.pct(st, s); return `<div class="li">${subIcon(s, 38)}<div class="grow"><div class="li-title">${DB.subjects[s].name}</div><div class="li-sub">${t ? esc(t.full) : ''}</div></div><div style="width:160px">${bar(p, DB.subjects[s].color)}</div><b style="width:52px;text-align:right">${p}%</b><span class="badge" style="width:38px;justify-content:center">${DB.letter(p)}</span></div>`; }).join('')}</div></div>
          <div class="col">
            <div class="card"><div class="card-head"><h3>Today's timetable</h3><span class="subtle">Monday</span></div><div class="list">${today.slice(0, 6).map((p, i) => `<div class="li" style="padding:7px 0"><span class="subtle" style="width:44px">P${i + 1}</span><span class="subject-chip"><i style="background:${DB.subjects[p.subject] ? DB.subjects[p.subject].color : '#64748B'}"></i>${DB.subjects[p.subject] ? DB.subjects[p.subject].name : p.subject}</span></div>`).join('')}</div><button class="btn sm block mt" data-go="timetable">Full timetable</button></div>
            <div class="card"><div class="card-head"><h3>At a glance</h3></div><div class="callout good mb">${icon('trending')}<div><b>Strength:</b> ${esc(best.text)} (${best.mastery}%)</div></div><div class="callout warn">${icon('target')}<div><b>Focus area:</b> ${esc(worst.text)} (${worst.mastery}%)</div></div><button class="btn sm block mt" data-go="mastery">See all strengths & weaknesses</button></div>
          </div>
        </div>
        <div class="grid g4 mt">${[['weekly-report', 'file', 'Weekly report', 'teal'], ['attendance', 'calendar', 'Attendance', 'blue'], ['feedback', 'message', 'Teacher feedback', 'pink'], ['fees', 'wallet', 'Fee payments', 'amber']].map(x => `<button class="card hover row" data-go="${x[0]}" style="text-align:left"><span class="li-ic tint-${x[3]}">${icon(x[1], 'sm')}</span><b>${x[2]}</b><span class="grow"></span>${icon('chevron-right', 'sm')}</button>`).join('')}</div>`;
    }
  });

  /* ============================ Parent: Weekly Report ============================ */
  Nav.register('weekly-report', {
    title: 'Weekly Report',
    render(el) {
      const st = App.student(); const kid = DB.isKidGrade(st.grade);
      const wa = DB.weeklyActivity[st.id]; const n = wa.minutes.length;
      const daily = kid ? [25, 30, 20, 35, 30, 40, 0] : [45, 50, 35, 60, 55, 65, 0];
      const asg = App.assignmentsFor(st).map(a => ({ a, s: App.getSub(a.id, st.id) }));
      const fb = Flow.feedbackFor(st.id);
      const first = App.firstName(st.name);
      el.innerHTML = pageHead('Weekly Progress Report', `${esc(st.name)} · Week of 7 – 13 December 2026`, `<select class="select sm" id="wk" style="width:auto">${opts(['7 – 13 Dec 2026', '30 Nov – 6 Dec 2026', '23 – 29 Nov 2026'])}</select><button class="btn" id="wr-print">${icon('print', 'sm')} Print</button><button class="btn primary" id="wr-dl">${icon('download', 'sm')} Download</button>`) + `
        <div class="card mb" style="background:linear-gradient(135deg,var(--teal-50),#fff)"><div class="row" style="align-items:flex-start">${icon('sparkles', 'lg')}<div><h3>Summary</h3><p style="margin:6px 0 0;font-size:14.5px">${esc(first)} had an <b>excellent week</b>, spending <b>${wa.minutes[n - 1]} minutes</b> learning online (up ${wa.minutes[n - 1] - wa.minutes[n - 2]} minutes on last week) and mastering <b>${wa.skills[n - 1]} new skills</b>. The average practice score rose to <b>${wa.score[n - 1]}%</b>. ${kid ? 'Diya loved the honeybee activity and is reading fluently.' : 'Aarav continues to excel in Science and Computer Science; Social Science map work needs regular revision.'} ${asg.filter(x => x.s.status === 'Pending').length} assignments are due next week.</p></div></div></div>
        <div class="kpi-row">${stat({ icon: 'clock', tint: 'teal', label: 'Time learning', value: wa.minutes[n - 1] + ' min', delta: '+' + Math.round((wa.minutes[n - 1] / wa.minutes[n - 2] - 1) * 100) + '% vs last week' })}${stat({ icon: 'target', tint: 'indigo', label: 'Skills mastered', value: wa.skills[n - 1], delta: '+' + (wa.skills[n - 1] - wa.skills[n - 2]) })}${stat({ icon: 'trending', tint: 'amber', label: 'Avg. score', value: wa.score[n - 1] + '%', delta: '+' + (wa.score[n - 1] - wa.score[n - 2]) + ' pts' })}${stat({ icon: 'calendar', tint: 'pink', label: 'Attendance', value: '6 / 6 days', sub: '100% this week' })}</div>
        <div class="grid g2 mt"><div class="card"><div class="card-head"><h3>Daily learning minutes</h3></div><div class="chart-box sm"><canvas id="wr-d"></canvas></div></div><div class="card"><div class="card-head"><h3>12-week score trend</h3></div><div class="chart-box sm"><canvas id="wr-t"></canvas></div></div></div>
        <div class="grid g2 mt"><div class="card"><div class="card-head"><h3>Assignments</h3></div><div class="list">${asg.map(x => `<div class="li">${subIcon(x.a.subject, 32)}<div class="grow"><div class="li-title">${esc(x.a.title)}</div><div class="li-sub">Due ${fmtDate(x.a.due, 'short')}${x.s.score != null ? ' · ' + x.s.score + '/' + x.a.points : ''}</div></div>${status(x.s.status)}</div>`).join('')}</div></div>
        <div class="card"><div class="card-head"><h3>Teacher notes this week</h3></div><div class="list">${fb.map(f => { const t = DB.teacherById[f.teacher]; return `<div class="li" style="align-items:flex-start">${avatar(t.name, 'sm')}<div class="grow"><div class="li-title">${esc(t.full)} · <span class="subtle">${DB.subjects[f.subject].short}</span></div><div class="muted" style="font-size:13px">${esc(f.text)}</div></div></div>`; }).join('')}</div></div></div>`;
      chart($('#wr-d', el), { type: 'bar', data: { labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], datasets: [{ label: 'Minutes', data: daily, backgroundColor: PALETTE[1], maxBarThickness: 30 }] }, options: { plugins: { legend: { display: false } }, scales: scalesY(null, ' min') } });
      chart($('#wr-t', el), { type: 'line', data: { labels: DB.weeks, datasets: [{ label: 'Score', data: wa.score, borderColor: PALETTE[0], backgroundColor: c => gradientFill(c, PALETTE[0]), fill: true, pointRadius: 3 }] }, options: { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { min: 60, max: 100, ticks: { callback: v => v + '%' } } } } });
      $('#wk', el).onchange = () => toast('Showing archived report for ' + $('#wk', el).value, 'info');
      $('#wr-print', el).onclick = () => window.print();
      $('#wr-dl', el).onclick = () => { UI.download(`weekly-report-${st.id}.txt`, `${DB.school.name}\nWeekly Progress Report: ${st.name} (${st.classId})\nWeek of 7–13 December 2026\n\nTime learning: ${wa.minutes[n - 1]} min\nSkills mastered: ${wa.skills[n - 1]}\nAverage score: ${wa.score[n - 1]}%\nAttendance: 6/6 days\n\nTeacher notes:\n${fb.map(f => '- ' + DB.teacherById[f.teacher].full + ': ' + f.text).join('\n')}`, 'text/plain'); toast('Report downloaded'); };
    }
  });

  /* ============================ Parent: Teacher Feedback ============================ */
  Nav.register('feedback', {
    title: 'Teacher Feedback',
    render(el) {
      const st = App.student();
      const list = Flow.feedbackFor(st.id), meets = Flow.meetings();
      el.innerHTML = pageHead('Teacher Feedback', `Comments and observations about ${esc(st.name)} from subject teachers`) + `<div class="grid g2">${list.map((f, i) => { const t = DB.teacherById[f.teacher], done = Flow.thanked(f); return `<div class="card"><div class="row">${avatar(t.name)}<div class="grow"><b>${esc(t.full)}</b><div class="subtle">${DB.subjects[f.subject].name} · ${fmtDate(f.date)}</div></div><span title="${f.rating} out of 5" aria-label="${f.rating} out of 5" style="color:#F59E0B;letter-spacing:1px">${'★'.repeat(f.rating)}<span style="color:#E2E8F0">${'★'.repeat(5 - f.rating)}</span></span></div><p style="margin:12px 0;font-size:14px">“${esc(f.text)}”</p><div class="row">${subjectChip(f.subject)}<span class="grow"></span><button class="btn sm" data-go="messages">${icon('message', 'sm')} Reply</button><button class="btn sm ghost" data-thank="${i}" ${done ? 'disabled' : ''}>${icon(done ? 'check' : 'heart', 'sm')} ${done ? 'Thanked' : 'Thank'}</button></div></div>`; }).join('')}</div>
        <div class="card mt"><div class="card-head"><h3>Request a parent–teacher meeting</h3></div><div class="form-grid"><div class="field"><label>Teacher</label><select class="select" id="ptm-t">${opts(DB.teachers.filter(t => t.classes.includes(st.classId)).map(t => [t.id, t.full + ' · ' + DB.subjects[t.subject].short]))}</select></div><div class="field"><label>Preferred slot</label><select class="select" id="ptm-s">${opts(['Sat 19 Dec · 10:00', 'Sat 19 Dec · 11:30', 'Mon 21 Dec · 14:30 (online)'])}</select></div><div class="field full"><label>What would you like to discuss? (optional)</label><input class="input" id="ptm-n" maxlength="160"></div></div><button class="btn primary" id="ptm">${icon('calendar', 'sm')} Request meeting</button>
          ${meets.length ? `<div class="divider"></div><h3 style="margin-bottom:6px">Your meeting requests</h3><div class="list">${meets.map(m => `<div class="li"><div class="li-ic tint-teal">${icon('calendar', 'sm')}</div><div class="grow"><b>${esc(DB.teacherById[m.teacher].full)}</b> · about ${esc(App.firstName(DB.studentById[m.student].name))}<div class="li-sub">${esc(m.slot)}${m.reply ? ' · ' + esc(m.reply) : ''}</div></div>${status(m.status)}${['Requested', 'Confirmed'].includes(m.status) ? `<button class="btn sm" data-mc="${m.id}">Cancel</button>` : ''}</div>`).join('')}</div>` : ''}</div>`;
      $$('[data-thank]', el).forEach(b => b.onclick = () => { const f = list[+b.dataset.thank]; Flow.thank(f); toast('Your thanks were sent to ' + DB.teacherById[f.teacher].full); Nav.route(); });
      $$('[data-mc]', el).forEach(b => b.onclick = () => UI.confirmBox('Cancel this meeting?', 'The teacher will be told.', 'Cancel meeting', () => { Flow.answerMeeting(b.dataset.mc, 'Cancelled'); toast('Meeting cancelled'); Nav.route(); }, true));
      $('#ptm', el).onclick = () => { const t = DB.teacherById[$('#ptm-t', el).value], m = Flow.askMeeting({ teacher: t.id, student: st.id, slot: $('#ptm-s', el).value, note: $('#ptm-n', el).value.trim() }); toast(m ? 'Meeting request sent to ' + t.full : 'You already have a request waiting with ' + t.full, m ? 'good' : 'info'); if (m) Nav.route(); };
    }
  });

  /* ============================ Profile & Settings ============================ */
  Nav.register('profile', {
    title: 'Profile & Settings',
    render(el, param, role) {
      let tab = ['settings', 'security', 'privacy', 'demo'].includes(param) ? param : 'profile';
      const me = App.me();
      el.innerHTML = pageHead('Profile & Settings', 'Manage your account, preferences and demo data.') + '<div id="pf-tabs"></div><div id="pf-body"></div>';
      UI.tabs($('#pf-tabs', el), [{ id: 'profile', label: 'Profile', icon: 'user' }, { id: 'settings', label: 'Preferences', icon: 'settings' }, { id: 'security', label: 'Security', icon: 'lock' }, { id: 'privacy', label: 'Privacy & Data', icon: 'shield' }, { id: 'demo', label: 'Demo data', icon: 'database' }], tab, x => { tab = x; body(); });
      function details() {
        const r = me.rec;
        if (role === 'student' && r.away) return [['Student ID', r.no], ['Class', r.classId], ['Date of birth', fmtDate(r.dob)]];
        if (role === 'student') return [['Student ID', r.id], ['Class', r.classId + ' · Roll ' + r.roll], ['Date of birth', fmtDate(r.dob)], ['House', r.house], ['Parent', DB.parentById[r.parentId].name], ['Email', r.id.toLowerCase() + '@student.dynpro.example']];
        if (role === 'teacher') return [['Staff ID', r.id], ['Subjects', r.subjects.map(s => DB.subjects[s].name).join(', ')], ['Classes', r.classes.join(', ')], ['Class teacher', r.classTeacher], ['Qualification', r.qual], ['Email', r.email], ['Phone', r.phone]];
        if (role === 'parent') return [['Parent ID', r.id], ['Children', SIS.family().map(k => k.student.name + ' (' + SIS.classOf(k.enrol) + ', ' + SIS.campusLabel(k.enrol.campus) + ')').join(', ')], ['Occupation', r.occupation], ['Email', r.email], ['Phone', r.phone]];
        return [['Staff ID', r.id], ['Role', r.role], ['Access', SIS.assignments(r.id).map(a => SIS.scopeName(a.scopeType, a.scopeId)).join(', ')], ['Email', r.email], ['Phone', r.phone]];
      }
      function body() {
        const host = $('#pf-body', el); const p = S().prefs;
        if (tab === 'profile') {
          host.innerHTML = `<div class="grid g-1-2"><div class="card" style="text-align:center"><div style="display:grid;place-items:center">${avatar(me.name, 'xl')}</div><h2 style="margin-top:12px">${esc(me.name)}</h2><div class="subtle">${esc(me.sub)}</div><div class="row" style="justify-content:center;margin-top:12px">${status('Active')}<span class="badge">${App.roleName(role)}</span></div><button class="btn block mt" id="pf-photo">${icon('upload', 'sm')} Change photo</button></div>
            <div class="card"><div class="card-head"><h3>Personal information</h3><button class="btn sm" id="pf-edit">${icon('edit', 'sm')} Edit</button></div><dl class="kv">${details().map(d => `<dt>${d[0]}</dt><dd>${esc(d[1] || '—')}</dd>`).join('')}</dl></div></div>`;
          $('#pf-photo', host).onclick = () => toast('Photo upload is disabled in the demo', 'info');
          $('#pf-edit', host).onclick = () => modal({ title: 'Edit profile', icon: 'edit', body: `<div class="field"><label>Display name</label><input class="input" value="${esc(me.name)}"></div><div class="field"><label>Phone</label><input class="input" value="${esc(me.rec.phone || '+91 98450 00000')}"></div><div class="field"><label>Preferred language</label><select class="select">${opts(['English', 'हिन्दी', 'ಕನ್ನಡ', 'தமிழ்'])}</select></div>`, onOk: () => toast('Profile updated') });
        } else if (tab === 'settings') {
          const row = (k, title, sub) => `<div class="li"><div class="grow"><div class="li-title">${title}</div><div class="li-sub">${sub}</div></div><span class="toggle"><input type="checkbox" data-p="${k}" ${p[k] ? 'checked' : ''}><span></span></span></div>`;
          host.innerHTML = `<div class="grid g2"><div class="card"><div class="card-head"><h3>Preferences</h3></div><div class="list">${row('reduceMotion', 'Reduce motion', 'Minimise animations and confetti effects')}${row('tts', 'Read-aloud buttons', 'Show text-to-speech controls in lessons')}${row('emailDigest', 'Weekly email digest', 'Summary of progress every Saturday')}${row('sound', 'Sound effects', 'Play sounds for correct answers')}</div></div>
            <div class="card"><div class="card-head"><h3>Notifications</h3></div><div class="list">${[['Assignments & due dates', true], ['Grades & feedback', true], ['Announcements', true], ['Messages', true], ['Fee reminders', role === 'parent' || role === 'admin']].map(([l, v], i) => `<div class="li"><div class="grow li-title">${l}</div><select class="select sm" style="width:auto" data-n="${i}">${opts(['Push + email', 'Push only', 'Email only', 'Off'], v ? 'Push + email' : 'Off')}</select></div>`).join('')}</div></div>
            <div class="card"><div class="card-head"><h3>Language & region</h3></div><div class="field"><label>Language</label><select class="select" id="pf-lang">${opts(['English (India)', 'हिन्दी', 'ಕನ್ನಡ', 'தமிழ்', 'मराठी'])}</select></div><div class="field"><label>Date format</label><select class="select">${opts(['14 Dec 2026', '14/12/2026', '2026-12-14'])}</select></div></div></div>`;
          $$('[data-p]', host).forEach(i => i.onchange = () => { p[i.dataset.p] = i.checked; State.save(); if (i.dataset.p === 'reduceMotion') document.body.classList.toggle('reduce-motion', i.checked); toast('Preference saved'); });
          $$('[data-n]', host).forEach(s => s.onchange = () => toast('Notification preference saved'));
          $('#pf-lang', host).onchange = e => toast(e.target.value === 'English (India)' ? 'Language set to English' : 'Translations are not included in this demo', 'info');
        } else if (tab === 'security') {
          host.innerHTML = `<div class="grid g2"><div class="card"><div class="card-head"><h3>Change password</h3></div><div class="field"><label>Current password</label><input class="input" type="password" value="demo1234"></div><div class="field"><label>New password</label><input class="input" type="password" id="np"></div><div class="field"><label>Confirm new password</label><input class="input" type="password" id="np2"></div><button class="btn primary" id="pw">Update password</button></div>
            <div class="card"><div class="card-head"><h3>Sessions</h3></div><div class="list">${[['monitor', 'This browser · Bengaluru', 'Active now'], ['phone', 'DynPro Campus app · Android', '2 days ago'], ['monitor', 'Chrome · School lab PC-14', '5 days ago']].map((s, i) => `<div class="li"><div class="li-ic tint-indigo">${icon(s[0], 'sm')}</div><div class="grow"><div class="li-title">${s[1]}</div><div class="li-sub">${s[2]}</div></div>${i ? `<button class="btn sm" data-so>Sign out</button>` : '<span class="badge good">Current</span>'}</div>`).join('')}</div><div class="divider"></div><div class="li"><div class="grow"><div class="li-title">Two-factor authentication</div><div class="li-sub">Use an authenticator app or SMS</div></div><span class="toggle"><input type="checkbox" id="tfa"><span></span></span></div></div></div>`;
          $('#pw', host).onclick = () => { const a = $('#np', host).value, b = $('#np2', host).value; if (a.length < 8) toast('Use at least 8 characters', 'bad'); else if (a !== b) toast('Passwords do not match', 'bad'); else toast('Password updated (demo)'); };
          $$('[data-so]', host).forEach(b => b.onclick = () => { b.closest('.li').remove(); toast('Session signed out'); });
          $('#tfa', host).onchange = e => toast(e.target.checked ? 'Two-factor authentication enabled (demo)' : 'Two-factor authentication disabled', 'info');
        } else if (tab === 'privacy') {
          Compliance.privacyTab(host, role);
        } else {
          host.innerHTML = `<div class="card" style="max-width:720px"><div class="card-head"><h3>Demo data</h3></div><p class="muted">Everything you do in this demo is saved in your browser's local storage: submissions, grades, lessons, attendance, payments, messages, points and progress.</p><div class="callout info mb">${icon('info')}<span>Storage used: <b>${Math.round((localStorage.getItem('gis-campus-demo-v1') || '').length / 1024)} KB</b></span></div><div class="row wrap"><button class="btn danger" id="reset">${icon('refresh', 'sm')} Reset all demo data</button><button class="btn" id="export">${icon('download', 'sm')} Export demo state (JSON)</button></div></div>`;
          $('#reset', host).onclick = () => confirmBox('Reset demo data?', 'All changes made in the demo will be cleared, but you will stay signed in.', 'Reset', () => { State.reset(); toast('Demo data reset'); App.startApp(); }, true);
          $('#export', host).onclick = () => { UI.download('campus-demo-state.json', JSON.stringify(State.get(), null, 2), 'application/json'); toast('Demo state exported'); };
        }
      }
      body();
    }
  });
})();
