/* =========================================================================
   School Plus: features added in the enhancement release
   - Dashboard extras for every role (mastery, recommendations, badges,
     class overview, parent-access requests, recent activity, usage KPIs)
   - Teacher: Class Analytics (student × skill heatmap, drill-down, gaps),
     roster tools (add student, Google Classroom import, parent requests)
   - Parent: Child Report, encouragement messages
   - Admin: Academic Setup (subjects, teacher mapping), Curriculum Mapping,
     Subscriptions
   - Demo Directory of every screen, grouped by role
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, avatar, fmtDate, bar, stat, subIcon, status, chart, scalesY, PALETTE, modal, toast, opts, formData, pageHead, confirmBox, drawer, empty, mring, ncertTag, inr } = UI;
  const S = () => State.get();
  const avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0;
  const clone = o => JSON.parse(JSON.stringify(o));
  const earned = b => b.earned || S().earnedBadges.includes(b.id);
  const CORE = ['math', 'science', 'english', 'evs'];
  // sequential indigo scale (same steps as Outcome Mastery heatmap)
  function heat(v) {
    if (!v) return 'background:#F1F5F9;color:#94A3B8';
    const steps = [[40, '#EEF2FF', '#3730A3'], [55, '#E0E7FF', '#3730A3'], [70, '#C7D2FE', '#312E81'], [80, '#A5B4FC', '#1E1B4B'], [90, '#6366F1', '#FFFFFF'], [101, '#4338CA', '#FFFFFF']];
    const s = steps.find(x => v < x[0]) || steps[steps.length - 1];
    return `background:${s[1]};color:${s[2]}`;
  }
  const heatLegend = () => `<div class="legend"><span class="subtle">SmartScore</span><span><i style="background:#F1F5F9;border:1px solid #E2E8F0"></i>Not started</span>${[['< 40', '#EEF2FF'], ['40–54', '#E0E7FF'], ['55–69', '#C7D2FE'], ['70–79', '#A5B4FC'], ['80–89', '#6366F1'], ['90+', '#4338CA']].map(x => `<span><i style="background:${x[1]};border:1px solid #C7D2FE"></i>${x[0]}</span>`).join('')}</div>`;
  const subjectMastery = (st, sub, grade) => { const sk = DB.allSkills(grade || st.grade, sub); return { sk, v: avg(sk.map(k => App.skillScore(k.id, st))), mastered: sk.filter(k => App.skillScore(k.id, st) >= 90).length }; };
  function weekly(st) {
    if (DB.weeklyActivity[st.id]) return DB.weeklyActivity[st.id];
    const r = DB.seeded(parseInt(st.id.replace(/\D/g, ''), 10) * 13); const base = st.ability * 100;
    return { minutes: DB.weeks.map(() => Math.round(90 + r() * 180)), skills: DB.weeks.map(() => Math.round(1 + r() * 6)), score: DB.weeks.map((w, i) => Math.round(Math.min(98, base - 6 + i * 0.6 + (r() - 0.5) * 8))) };
  }
  function recommended(st, n) {
    const subs = Object.keys(st.marks).filter(s => DB.allSkills(st.grade, s).length);
    const all = subs.flatMap(s => DB.allSkills(st.grade, s));
    const pl = S().placementDone && S().placementDone[st.id];
    const weak = all.filter(k => { const v = App.skillScore(k.id, st); return v > 0 && v < 70; }).sort((a, b) => (b.detailed - a.detailed) || App.skillScore(a.id, st) - App.skillScore(b.id, st)).map(k => ({ k, why: 'Strengthen', tint: 'warn' }));
    const next = all.filter(k => !App.skillScore(k.id, st)).sort((a, b) => b.detailed - a.detailed).map(k => ({ k, why: 'Next up', tint: 'info' }));
    const out = []; const seen = new Set();
    [weak[0], next[0], weak[1], next[1], weak[2], next[2]].concat(weak, next).forEach(x => { if (x && !seen.has(x.k.id) && out.length < n) { seen.add(x.k.id); out.push(x); } });
    if (pl && out[0]) out[0].why = 'From placement test';
    return out;
  }
  function activity(st) {
    const subs = Object.keys(st.marks);
    const sk = subs.flatMap(s => DB.allSkills(st.grade, s)).filter(k => App.skillScore(k.id, st) > 0).slice(0, 40);
    const r = DB.seeded(parseInt(st.id.replace(/\D/g, ''), 10) + 7);
    const pick = () => sk[Math.floor(r() * sk.length)];
    const log = S().practiceLog.filter(l => l.student === st.id).slice(-3).reverse().map(l => { const k = DB.findSkill(l.skill); return k && { ic: 'target', tint: 'indigo', t: `Practised “${k.name}”`, s: `${l.correct}/${l.questions} correct · ${DB.subjects[k.subject].name}`, when: 'Today' }; }).filter(Boolean);
    const items = log.concat([
      (k => k && { ic: 'target', tint: 'indigo', t: `Practised “${k.name}”`, s: `SmartScore ${App.skillScore(k.id, st)} · ${DB.subjects[k.subject].name}`, when: 'Today, 7:40 PM' })(pick()),
      (() => { const a = App.assignmentsFor(st).map(a => ({ a, s: App.getSub(a.id, st.id) })).find(x => x.s.status === 'Graded'); return a && { ic: 'clipboard', tint: 'amber', t: `Assignment graded: ${a.a.title}`, s: `Scored ${a.s.score}/${a.a.points}`, when: 'Yesterday' }; })(),
      { ic: 'book', tint: 'teal', t: 'Read a textbook chapter', s: App.isKid() ? 'EVS · Plant Fairy, 12 min' : 'Science · Cell: Structure and Functions, 18 min', when: 'Yesterday' },
      (k => k && { ic: 'award', tint: 'pink', t: `Mastered “${k.name}” 🏅`, s: 'SmartScore 90+', when: '2 days ago' })(sk.find(k => App.skillScore(k.id, st) >= 90)),
      { ic: 'headphones', tint: 'blue', t: 'Completed a reading activity', s: 'Read aloud with recording · 3 stars', when: '3 days ago' }
    ]).filter(Boolean);
    return items.slice(0, 5);
  }
  const actList = st => `<div class="list">${activity(st).map(a => `<div class="li"><div class="li-ic tint-${a.tint}">${icon(a.ic, 'sm')}</div><div class="grow"><div class="li-title">${esc(a.t)}</div><div class="li-sub">${esc(a.s)}</div></div><span class="subtle" style="white-space:nowrap">${a.when}</span></div>`).join('')}</div>`;

  /* ---------------- Parent-access requests ---------------- */
  function requests() {
    if (!S().parentRequests) { S().parentRequests = clone(DB.parentRequestsSeed).map(r => Object.assign(r, { status: 'Pending' })); State.save(); }
    return S().parentRequests;
  }
  function renderRequests(host, o) {
    o = o || {};
    const draw = () => {
      const list = requests().filter(r => !o.compact || r.status === 'Pending');
      const pend = requests().filter(r => r.status === 'Pending').length;
      const show = o.compact ? list.slice(0, 3) : list;
      host.innerHTML = (o.compact ? `<div class="subtle" style="margin:-6px 0 8px">${pend} pending · verify the parent before granting access</div>` : '') + (show.length ? `<div class="list">${show.map(r => { const st = r.student && DB.studentById[r.student]; return `<div class="li" style="align-items:flex-start">${avatar(r.parent, 'sm')}<div class="grow"><div class="li-title">${esc(r.parent)} <span class="subtle">· ${esc(r.relation)}</span></div><div class="li-sub">For <b>${esc(st ? st.name + ' (' + st.classId + ')' : r.studentName)}</b>${o.compact ? '' : ' · ' + esc(r.email)} · ${fmtDate(r.date, 'short')}</div>${!st ? `<div class="li-sub" style="color:#B45309">${icon('alert', 'sm')} ${o.compact ? 'Record not matched' : 'Student record not matched: check before approving'}</div>` : ''}${r.note && !o.compact ? `<div class="muted" style="font-size:12.5px;margin-top:4px">“${esc(r.note)}”</div>` : ''}${o.compact && r.status === 'Pending' ? `<div class="row" style="gap:6px;margin-top:6px"><button class="btn sm" data-deny="${r.id}">Deny</button><button class="btn sm primary" data-ok="${r.id}">Approve</button></div>` : ''}</div>${o.compact ? '' : r.status === 'Pending' ? `<div class="row" style="gap:6px"><button class="btn sm" data-deny="${r.id}">Deny</button><button class="btn sm primary" data-ok="${r.id}">Approve</button></div>` : status(r.status)}</div>`; }).join('')}</div>${o.compact && list.length > 3 ? `<button class="btn sm ghost block" data-go="students:requests">+${list.length - 3} more</button>` : ''}` : empty('check-circle', 'No pending requests', 'New parent-link requests will appear here.'));
      $$('[data-ok]', host).forEach(b => b.onclick = () => { const r = requests().find(x => x.id === b.dataset.ok); r.status = 'Approved'; State.save(); toast(`${r.parent} can now view ${r.student ? DB.studentById[r.student].name : r.studentName}'s progress`); draw(); o.onChange && o.onChange(); });
      $$('[data-deny]', host).forEach(b => b.onclick = () => { const r = requests().find(x => x.id === b.dataset.deny); modal({ title: 'Deny access request', icon: 'lock', okText: 'Deny request', body: `<p class="muted">${esc(r.parent)} will be told that the request could not be verified.</p><div class="field"><label>Reason</label><select class="select" name="why">${opts(['Could not verify identity', 'Not a registered guardian', 'Duplicate request', 'Other'])}</select></div>`, onOk: m => { r.status = 'Denied'; r.reason = formData(m).why; State.save(); toast('Request denied: ' + r.reason, 'info'); draw(); o.onChange && o.onChange(); } }); });
    };
    draw();
  }

  /* ---------------- Encouragement (parent → child) ---------------- */
  const STICKERS = ['🌟', '🎉', '💪', '🏆', '❤️', '🚀', '👏', '📚'];
  const TEMPLATES = ['So proud of your learning streak! Keep going 🔥', 'Great job on your maths practice this week!', 'Reading every day is making you stronger. Well done!', 'Remember: mistakes help us learn. You\'ve got this!', 'Can\'t wait to hear about your science lab!'];
  function encourage(host, focus) {
    const kids = App.children(); let to = App.student().id; let sticker = '🌟';
    const draw = () => {
      const st = DB.studentById[to];
      const sent = S().encouragements.filter(e => e.to === to);
      host.innerHTML = `<div class="card enc-card"><div class="card-head"><h3>${icon('heart', 'sm')} Send encouragement to ${esc(App.firstName(st.name))}</h3><span class="subtle">Appears on ${esc(App.firstName(st.name))}'s dashboard</span></div>
        <div class="grid g-3-2"><div>
          ${kids.length > 1 ? `<div class="row mb" style="gap:6px">${kids.map(k => `<button class="chip ${k.id === to ? 'active' : ''}" data-k="${k.id}">${esc(App.firstName(k.name))}</button>`).join('')}</div>` : ''}
          <div class="row wrap mb" style="gap:6px">${TEMPLATES.map((t, i) => `<button class="chip" data-tpl="${i}">${esc(t.length > 38 ? t.slice(0, 36) + '…' : t)}</button>`).join('')}</div>
          <div class="field"><label for="enc-text">Your message</label><textarea class="textarea" id="enc-text" rows="3" maxlength="240" placeholder="Write something encouraging…"></textarea></div>
          <div class="row wrap between"><div class="row stickers" role="group" aria-label="Choose a sticker">${STICKERS.map(s => `<button class="sticker ${s === sticker ? 'on' : ''}" data-st="${s}" aria-label="Sticker ${s}">${s}</button>`).join('')}</div><button class="btn primary" id="enc-send">${icon('send', 'sm')} Send to ${esc(App.firstName(st.name))}</button></div>
        </div>
        <div><div class="li-title" style="margin-bottom:8px">Sent messages</div>${sent.length ? `<div class="list">${sent.slice(0, 4).map(e => `<div class="li"><div class="enc-st">${e.sticker}</div><div class="grow"><div style="font-size:13px">${esc(e.text)}</div><div class="li-sub">${esc(e.when)}${e.reply ? ' · ' + esc(App.firstName(st.name)) + ' replied ' + esc(e.reply) : ''}</div></div>${e.read ? '<span class="badge good">Seen</span>' : '<span class="badge">Delivered</span>'}</div>`).join('')}</div>` : '<p class="subtle">No messages yet. Your first note will appear on your child\'s dashboard.</p>'}</div></div></div>`;
      $$('[data-k]', host).forEach(b => b.onclick = () => { to = b.dataset.k; draw(); });
      $$('[data-tpl]', host).forEach(b => b.onclick = () => { $('#enc-text', host).value = TEMPLATES[+b.dataset.tpl]; $('#enc-text', host).focus(); });
      $$('[data-st]', host).forEach(b => b.onclick = () => { sticker = b.dataset.st; $$('[data-st]', host).forEach(x => x.classList.toggle('on', x === b)); });
      $('#enc-send', host).onclick = () => {
        const text = $('#enc-text', host).value.trim(); if (!text) { toast('Write a short message first', 'bad'); $('#enc-text', host).focus(); return; }
        S().encouragements.unshift({ id: UI.uid('EN'), to, from: App.me().name, fromId: App.session().userId, text, sticker, when: 'Today, ' + new Date().toTimeString().slice(0, 5), read: false });
        Flow.push('student', { to: [to], icon: 'heart', type: 'Message', title: `${sticker} ${App.me().name} sent you a message`, link: 'dashboard' }); State.save(); toast(`Encouragement sent to ${App.firstName(st.name)} ${sticker}`); UI.confetti && UI.confetti(); draw();
      };
      if (focus) { focus = false; host.scrollIntoView({ block: 'start' }); setTimeout(() => $('#enc-text', host) && $('#enc-text', host).focus(), 60); }
    };
    draw();
  }
  function encourageBanner(st) {
    const e = S().encouragements.find(x => x.to === st.id && !x.reply);
    if (!e) return '';
    setTimeout(() => {
      const b = document.getElementById('enc-banner'); if (!b) return;
      if (!e.read) { e.read = true; State.save(); }
      $$('[data-reply]', b).forEach(x => x.onclick = () => { e.reply = x.dataset.reply; if (e.fromId) Flow.guardian(e.fromId, st.id, { icon: 'heart', type: 'Message', title: `${App.firstName(st.name)} replied ${e.reply} to your message`, link: 'messages' }); State.save(); b.innerHTML = `<div class="enc-st">${e.reply}</div><div class="grow"><b>Reply sent to ${esc(e.from)}!</b></div>`; toast('Reply sent ' + e.reply); });
    });
    return `<div class="card enc-banner mt" id="enc-banner"><div class="enc-st">${e.sticker}</div><div class="grow"><div class="subtle">Message from ${esc(e.from)} · ${esc(e.when)}</div><div style="font-weight:650;font-size:15px">${esc(e.text)}</div></div><div class="row" style="gap:6px">${['❤️', '😊', '👍'].map(r => `<button class="sticker" data-reply="${r}" aria-label="Reply ${r}">${r}</button>`).join('')}</div></div>`;
  }

  /* ---------------- Dashboard extras ---------------- */
  function studentExtras(st) {
    const subs = Object.keys(st.marks).filter(s => DB.allSkills(st.grade, s).length);
    const rec = recommended(st, 4);
    const got = DB.badges.filter(earned); const locked = DB.badges.filter(b => !earned(b));
    return `<div class="grid g3 mt">
      <div class="card"><div class="card-head"><h3>Subject mastery</h3><button class="btn sm ghost" data-go="curriculum">Catalogue</button></div>
        <div class="mastery-rings">${subs.map(s => { const m = subjectMastery(st, s); return `<button class="mr-item" data-go="curriculum:${s}">${mring(m.v, DB.subjects[s].color, 58)}<b>${DB.subjects[s].short}</b><small>${m.mastered}/${m.sk.length} mastered</small></button>`; }).join('')}</div></div>
      <div class="card"><div class="card-head"><h3>Recommended skills</h3><button class="btn sm ghost" data-go="tutor">Ask AI Tutor</button></div>
        <div class="list">${rec.map(x => `<div class="li clickable" data-go="practice:${x.k.id}">${subIcon(x.k.subject, 32)}<div class="grow" style="min-width:0"><div class="li-title">${esc(x.k.name)}</div><div class="li-sub">${x.k.code} ${ncertTag(x.k)}</div></div><span class="badge ${x.tint}">${x.why}</span></div>`).join('')}</div></div>
      <div class="card"><div class="card-head"><h3>Badges & achievements</h3><button class="btn sm ghost" data-go="gamification">Rewards</button></div>
        <div class="badge-strip">${got.slice(0, 6).map(b => `<span class="bs" title="${esc(b.name)}: ${esc(b.desc)}">${b.icon}</span>`).join('')}</div>
        <div class="subtle" style="margin:8px 0 4px">${got.length} of ${DB.badges.length} badges earned</div>
        ${locked[0] ? `<div class="li" style="padding:8px 0"><span class="bs locked">${locked[0].icon}</span><div class="grow"><div class="li-title">Next: ${esc(locked[0].name)}</div><div class="li-sub">${esc(locked[0].desc)}</div>${bar(60, '#D97706', 'thin')}</div></div>` : ''}</div>
    </div>`;
  }
  function classOverview(t) {
    const rows = t.classes.map(c => {
      const ss = App.classStudents(c); const sub = DB.gradeSubjects(c.split('-')[0]).includes(t.subject) ? t.subject : 'math';
      const sk = DB.allSkills(c.split('-')[0], sub).slice(0, 10); const sample = ss.slice(0, 12);
      const mast = avg(sample.map(s => avg(sk.map(k => App.skillScore(k.id, s)))));
      const support = ss.filter(s => App.pct(s, sub) < 60).length;
      return { c, n: ss.length, sc: avg(ss.map(s => App.pct(s, sub))), att: avg(ss.map(s => s.attendance)), mast, support };
    });
    return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Class</th><th class="num">Students</th><th>Avg. score</th><th class="num">Attendance</th><th>Skill mastery</th><th class="num">Need support</th></tr></thead><tbody>${rows.map(r => `<tr class="clickable" data-go="class-analytics:${r.c}"><td><b>${r.c}</b> <span class="subtle mono">${App.classCode(r.c)}</span></td><td class="num">${r.n}</td><td><div class="row" style="min-width:110px"><div class="grow">${bar(r.sc, UI.pctColor(r.sc), 'thin')}</div><b style="font-size:12.5px">${r.sc}%</b></div></td><td class="num">${r.att}%</td><td>${mring(r.mast, null, 30)}</td><td class="num">${r.support ? `<span class="badge warn">${r.support}</span>` : '<span class="badge good">0</span>'}</td></tr>`).join('')}</tbody></table></div>`;
  }
  function parentExtras(st) {
    const wa = weekly(st); const w = wa.minutes.length - 1;
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']; const r = DB.seeded(parseInt(st.id.replace(/\D/g, ''), 10) + 3);
    const daily = days.map((d, i) => i === 0 ? 34 : Math.round(wa.minutes[w] / 7 * (0.4 + r() * 1.2)));
    const max = Math.max(...daily);
    const got = DB.badges.filter(earned);
    const dScore = wa.score[w] - wa.score[w - 1]; const dMin = wa.minutes[w] - wa.minutes[w - 1];
    return `<div class="grid g3 mt">
      <div class="card"><div class="card-head"><h3>Weekly progress summary</h3><button class="btn sm ghost" data-go="weekly-report">Full report</button></div>
        <div class="grid g3" style="gap:8px;margin-bottom:12px">${[['Minutes', wa.minutes[w], dMin], ['Avg. score', wa.score[w] + '%', dScore], ['Skills', wa.skills[w], null]].map(x => `<div class="mini-kpi"><small>${x[0]}</small><b>${x[1]}</b>${x[2] != null ? `<span class="${x[2] >= 0 ? 'up' : 'down'}">${x[2] >= 0 ? '▲' : '▼'} ${Math.abs(x[2])}</span>` : '<span class="subtle">practised</span>'}</div>`).join('')}</div>
        <div class="spark-bars" role="img" aria-label="Minutes learned per day this week">${daily.map((v, i) => `<div title="${days[i]}: ${v} min"><i style="height:${Math.max(6, v / max * 100)}%"></i><small>${days[i][0]}</small></div>`).join('')}</div>
        <p class="subtle" style="margin-top:8px">${esc(App.firstName(st.name))} ${dScore >= 0 ? 'improved' : 'slipped slightly'} this week. ${dScore >= 0 ? 'Celebrate the effort!' : 'A short daily practice will help.'}</p></div>
      <div class="card"><div class="card-head"><h3>Recent learning activity</h3><button class="btn sm ghost" data-go="child-report">Child report</button></div>${actList(st)}</div>
      <div class="card"><div class="card-head"><h3>Badges & achievements</h3><span class="badge info">${got.length} earned</span></div>
        <div class="badge-strip">${got.map(b => `<span class="bs" title="${esc(b.name)}">${b.icon}</span>`).join('')}</div>
        <div class="row mt" style="gap:16px"><div><div class="subtle">Points</div><b style="font-size:18px">${((S().points || {})[st.id] || 0).toLocaleString('en-IN')}</b></div><div><div class="subtle">Streak</div><b style="font-size:18px">🔥 ${(S().streak || {})[st.id] || 0} days</b></div><div><div class="subtle">Stars</div><b style="font-size:18px">⭐ ${(S().stars || {})[st.id] || 0}</b></div></div>
        <button class="btn sm primary mt" data-go="messages:encourage">${icon('heart', 'sm')} Cheer ${esc(App.firstName(st.name))} on</button></div>
    </div>`;
  }
  function gradeMastery() {
    return DB.grades.map(g => {
      const ss = DB.students.filter(s => s.grade === g.id).slice(0, 8);
      const sk = DB.gradeSubjects(g.id).filter(s => CORE.includes(s)).flatMap(s => DB.allSkills(g.id, s).slice(0, 6));
      return avg(ss.map(s => avg(sk.map(k => App.skillScore(k.id, s)))));
    });
  }
  function adminKpis() {
    const total = DB.students.length + S().newStudents.length; const active = Math.round(total * 0.874);
    return `<div class="grid g3 mt">
      <div class="card"><div class="card-head"><h3>Active students</h3><span class="badge good">${Math.round(active / total * 100)}% weekly active</span></div>
        <div class="grid g2" style="gap:8px">${[['Weekly active', active.toLocaleString('en-IN')], ['Daily active (today)', Math.round(total * 0.61).toLocaleString('en-IN')], ['Practice sessions (7d)', (active * 4.6 | 0).toLocaleString('en-IN')], ['Avg. minutes / student', '38 min']].map(x => `<div class="mini-kpi"><small>${x[0]}</small><b>${x[1]}</b></div>`).join('')}</div>
        <div class="subtle mt">Teachers active this week: <b>${DB.teachers.length - 1} of ${DB.teachers.length}</b> · Parents: <b>71%</b></div></div>
      <div class="card"><div class="card-head"><h3>Platform usage</h3><span class="subtle">Learning minutes per day, last 14 days</span></div><div class="chart-box sm"><canvas id="c-usage"></canvas></div></div>
      <div class="card"><div class="card-head"><h3>Average mastery by grade</h3><button class="btn sm ghost" data-go="curriculum-mapping">Curriculum</button></div><div class="chart-box sm"><canvas id="c-mgrade"></canvas></div></div>
    </div>`;
  }
  function adminCharts(el) {
    const r = DB.seeded(42); const labels = Array.from({ length: 14 }, (_, i) => { const d = new Date('2026-12-14'); d.setDate(d.getDate() - 13 + i); return d.getDate() + ' ' + UI.MONTHS[d.getMonth()].slice(0, 3); });
    const mins = labels.map((l, i) => { const d = new Date('2026-12-14'); d.setDate(d.getDate() - 13 + i); const we = d.getDay() === 0 || d.getDay() === 6; return Math.round((we ? 9000 : 24000) + r() * 5000); });
    const u = $('#c-usage', el); if (u) chart(u, { type: 'bar', data: { labels, datasets: [{ label: 'Minutes', data: mins, backgroundColor: PALETTE[1], maxBarThickness: 16 }] }, options: { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 7 } }, y: { beginAtZero: true, ticks: { callback: v => (v / 1000) + 'k' } } } } });
    const g = $('#c-mgrade', el); if (g) chart(g, { type: 'bar', data: { labels: DB.grades.map(x => x.id), datasets: [{ label: 'Avg. SmartScore', data: gradeMastery(), backgroundColor: PALETTE[0], maxBarThickness: 18 }] }, options: { plugins: { legend: { display: false } }, scales: scalesY(100, '%') } });
  }

  /* ---------------- My Progress extras ---------------- */
  function progressExtras(host, st) {
    const subs = Object.keys(st.marks).filter(s => DB.allSkills(st.grade, s).length);
    const all = subs.flatMap(s => DB.allSkills(st.grade, s)).map(k => ({ k, v: App.skillScore(k.id, st) }));
    const strong = all.filter(x => x.v >= 85).sort((a, b) => b.v - a.v).slice(0, 5);
    const weak = all.filter(x => x.v > 0 && x.v < 65).sort((a, b) => a.v - b.v).slice(0, 5);
    const topics = subs.flatMap(s => DB.curriculum(st.grade, s).flatMap(c => c.topics.map(t => ({ s, c, t, v: avg(t.skills.map(k => App.skillScore(k.id, st))), done: t.skills.every(k => App.skillScore(k.id, st) >= 80) }))));
    const done = topics.filter(x => x.done);
    const wrap = document.createElement('div');
    wrap.innerHTML = `<div class="grid g3 mt">
      <div class="card"><div class="card-head"><h3>Subject-wise mastery</h3><span class="subtle">Avg. SmartScore across skills</span></div><div class="chart-box sm"><canvas id="pg-sm"></canvas></div></div>
      <div class="card"><div class="card-head"><h3>Strengths & weak areas</h3></div>
        <div class="sw-h up">${icon('trending', 'sm')} Strengths</div>${strong.map(x => `<div class="sw-row" data-go="practice:${x.k.id}"><span class="grow">${esc(x.k.name)}</span><b>${x.v}</b></div>`).join('') || '<p class="subtle">Keep practising to build strengths.</p>'}
        <div class="sw-h down" style="margin-top:10px">${icon('target', 'sm')} Needs practice</div>${weak.map(x => `<div class="sw-row" data-go="practice:${x.k.id}"><span class="grow">${esc(x.k.name)}</span><b>${x.v}</b></div>`).join('') || '<p class="subtle">No weak areas right now. 🎉</p>'}</div>
      <div class="card"><div class="card-head"><h3>Completed topics</h3><span class="badge good">${done.length} of ${topics.length}</span></div>
        <div class="list" style="max-height:290px;overflow:auto">${(done.length ? done : topics.sort((a, b) => b.v - a.v)).slice(0, 10).map(x => `<div class="li" style="padding:7px 0">${x.done ? `<span class="li-ic tint-good" style="width:26px;height:26px">${icon('check', 'sm')}</span>` : mring(x.v, null, 26)}<div class="grow"><div class="li-title" style="font-size:12.5px">${esc(x.t.name)}</div><div class="li-sub">${DB.subjects[x.s].short} · Ch ${x.c.no}</div></div></div>`).join('')}</div>${done.length ? '' : '<p class="subtle">Closest to completion shown. A topic completes when every skill reaches 80.</p>'}</div>
    </div>`;
    host.appendChild(wrap);
    const ms = subs.map(s => subjectMastery(st, s).v);
    chart($('#pg-sm', host), { type: 'bar', data: { labels: subs.map(s => DB.subjects[s].short), datasets: [{ label: 'Mastery', data: ms, backgroundColor: PALETTE[0], maxBarThickness: 22 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { max: 100, beginAtZero: true, ticks: { callback: v => v + '%' } }, y: { grid: { display: false } } } } });
  }

  /* ---------------- Teacher roster tools ---------------- */
  const teacherStudentButtons = () => { const n = requests().filter(r => r.status === 'Pending').length; return `<button class="btn" id="st-gc">${icon('download', 'sm')} Import from Google Classroom</button><button class="btn" id="st-pr">${icon('lock', 'sm')} Parent requests${n ? ` <span class="count-pill">${n}</span>` : ''}</button><button class="btn primary" id="st-tadd">${icon('plus', 'sm')} Add student</button>`; };
  // Only the campus office can admit a student, so a teacher's addition becomes an application for them to complete
  function newStudent(name, classId, extra) {
    return SIS.saveApplication(Object.assign({ campus: SIS.MAIN, name, grade: classId.split('-')[0], gender: 'F', dob: '' }, extra || {}));
  }
  function wireTeacherStudents(el, t, redraw, param) {
    const refreshBtn = () => { const b = $('#st-pr', el); if (b) { const n = requests().filter(r => r.status === 'Pending').length; b.innerHTML = `${icon('lock', 'sm')} Parent requests${n ? ` <span class="count-pill">${n}</span>` : ''}`; } };
    const add = () => modal({ title: 'Ask the campus office to add a student', icon: 'user', okText: 'Send request', body: `<div class="form-grid"><div class="field"><label>First name</label><input class="input" name="first"></div><div class="field"><label>Last name</label><input class="input" name="last"></div><div class="field"><label>Class</label><select class="select" name="cls">${opts(t.classes, t.classTeacher)}</select></div><div class="field"><label>Gender</label><select class="select" name="gender">${opts([['F', 'Female'], ['M', 'Male']])}</select></div><div class="field full"><label>Parent email (optional)</label><input class="input" type="email" name="email" placeholder="Sends a parent-link invitation"></div></div><div class="callout info">${icon('info')}<span>The student can sign in with class code <b class="mono" id="cc">${App.classCode(t.classTeacher)}</b> and their name.</span></div>`,
      onOpen: m => { $('[name=cls]', m).onchange = e => { $('#cc', m).textContent = App.classCode(e.target.value); }; },
      onOk: m => { const d = formData(m); if (!d.first || !d.last) { toast('Enter the student\'s first and last name', 'bad'); return false; } return SISUI.act(() => newStudent(d.first + ' ' + d.last, d.cls, { gender: d.gender, email: d.email || '' }), 'Request sent to the campus office'); } });
    const gc = () => {
      const done = S().gcImported;
      modal({ title: 'Import from Google Classroom', icon: 'download', size: 'wide', okText: 'Import selected', body: `<div class="callout info mb">${icon('info')}<span>Simulated: no Google account is contacted. The classes below are sample data.</span></div><div class="row mb" style="gap:10px"><span class="gc-logo">G</span><div class="grow"><b>${esc(t.email || 'priya.rao@dynpro.example')}</b><div class="subtle">Signed in to Google Classroom (demo)</div></div></div>
        ${DB.gcClasses.map(c => `<label class="gc-class ${done.includes(c.id) ? 'done' : ''}"><input type="checkbox" name="gc" value="${c.id}" ${done.includes(c.id) ? 'disabled' : ''}><div class="grow"><b>${esc(c.name)}</b><div class="subtle">${c.students.length} students: ${esc(c.students.join(', '))}</div></div>${done.includes(c.id) ? '<span class="badge good">Imported</span>' : ''}</label>`).join('')}
        <div class="field mt"><label>Add imported students to</label><select class="select" name="cls">${opts(t.classes, t.classTeacher)}</select></div>`,
        onOk: m => {
          const d = formData(m); const pick = d.gc || []; if (!pick.length) { toast('Select at least one class', 'bad'); return false; }
          const ov = modal({ title: 'Importing…', icon: 'download', foot: false, body: `<div class="row"><span class="spinner"></span><span>Fetching rosters and creating accounts…</span></div>` });
          setTimeout(() => { ov.close(); let n = 0; pick.forEach(id => { const c = DB.gcClasses.find(x => x.id === id); c.students.forEach(nm => { if (SISUI.act(() => newStudent(nm, d.cls))) n++; }); done.push(id); }); State.save(); redraw(); toast(`${n} requests sent to the campus office for ${d.cls}`); }, 1100);
        } });
    };
    const reqs = () => modal({ title: 'Parent-access requests', icon: 'lock', size: 'wide', foot: '<button class="btn primary" data-close>Done</button>', body: '<div id="pr-full"></div>', onOpen: m => renderRequests($('#pr-full', m), { onChange: refreshBtn }) });
    $('#st-tadd', el).onclick = add; $('#st-gc', el).onclick = gc; $('#st-pr', el).onclick = reqs;
    if (param === 'new') add(); else if (param === 'import') gc(); else if (param === 'requests') reqs();
  }

  /* ============================ Class Analytics (teacher) ============================ */
  Nav.register('class-analytics', {
    title: 'Class Analytics',
    render(el, param) {
      const t = App.teacher();
      let cls = t.classes.includes(param) ? param : t.classTeacher;
      let sub = null, chap = 'all', sortBy = 'roll';
      el.innerHTML = pageHead('Class Analytics', 'Student × skill heatmap, learning gaps and individual drill-down. Click a student or a cell for details.', `<button class="btn" id="ca-print">${icon('print', 'sm')} Print</button><button class="btn" id="ca-csv">${icon('download', 'sm')} Export CSV</button>`) + `
        <div class="filter-row card"><div class="field"><label for="ca-cls">Class</label><select class="select sm" id="ca-cls">${opts(t.classes, cls)}</select></div><div class="field"><label for="ca-sub">Subject</label><select class="select sm" id="ca-sub"></select></div><div class="field grow"><label for="ca-ch">Chapter</label><select class="select sm" id="ca-ch"></select></div><div class="field"><label for="ca-sort">Sort students</label><select class="select sm" id="ca-sort">${opts([['roll', 'Roll number'], ['low', 'Lowest mastery first'], ['high', 'Highest mastery first']])}</select></div></div>
        <div class="kpi-row mt" id="ca-kpi"></div>
        <div class="card mt pad0"><div class="card-head" style="padding:16px 20px 0"><h3>Student × skill heatmap</h3><div id="ca-leg"></div></div><div class="heat-scroll" id="ca-heat"></div></div>
        <div class="grid g2 mt"><div class="card"><div class="card-head"><h3>Learning gaps by skill</h3><span class="subtle">Class average, lowest first</span></div><div class="chart-box"><canvas id="ca-gap"></canvas></div></div>
        <div class="card"><div class="card-head"><h3>Mastery distribution</h3><span class="subtle">Students by average SmartScore</span></div><div class="chart-box"><canvas id="ca-dist"></canvas></div></div></div>
        <div class="card mt"><div class="card-head"><h3>Suggested interventions</h3></div><div id="ca-int"></div></div>`;
      let data = null;
      function compute() {
        const g = cls.split('-')[0];
        const subs = DB.gradeSubjects(g).filter(s => DB.allSkills(g, s).length && (CORE.includes(s) || t.subjects.includes(s)));
        if (!sub || !subs.includes(sub)) sub = subs.includes(t.subject) ? t.subject : subs[0];
        $('#ca-sub', el).innerHTML = opts(subs.map(s => [s, DB.subjects[s].name]), sub);
        const chapters = DB.curriculum(g, sub);
        if (chap !== 'all' && !chapters.find(c => String(c.no) === chap)) chap = 'all';
        $('#ca-ch', el).innerHTML = opts([['all', 'All chapters (key skills)']].concat(chapters.map(c => [String(c.no), 'Ch ' + c.no + ' · ' + c.name])), chap);
        const skills = chap === 'all' ? chapters.flatMap(c => c.topics.flatMap(tp => tp.skills).slice(0, 2)).slice(0, 14) : chapters.find(c => String(c.no) === chap).topics.flatMap(tp => tp.skills).slice(0, 14);
        let students = App.classStudents(cls).map(s => { const vals = skills.map(k => App.skillScore(k.id, s)); return { s, vals, avg: avg(vals) }; });
        if (sortBy === 'low') students.sort((a, b) => a.avg - b.avg); else if (sortBy === 'high') students.sort((a, b) => b.avg - a.avg);
        const skillAvg = skills.map((k, i) => ({ k, v: avg(students.map(x => x.vals[i])), below: students.filter(x => x.vals[i] < 60).length }));
        data = { g, skills, students, skillAvg };
      }
      function draw() {
        compute(); UI.destroyCharts && UI.destroyCharts(el);
        const { skills, students, skillAvg } = data;
        const clsAvg = avg(students.map(x => x.avg)); const support = students.filter(x => x.avg < 50);
        const notStarted = avg(skills.map((k, i) => students.filter(x => !x.vals[i]).length / students.length * 100));
        $('#ca-kpi', el).innerHTML = stat({ icon: 'users', tint: 'indigo', label: 'Students', value: students.length, sub: cls + ' · ' + DB.subjects[sub].name }) + stat({ icon: 'target', tint: 'teal', label: 'Class mastery', value: clsAvg + '%', sub: skills.length + ' skills shown' }) + stat({ icon: 'alert', tint: 'amber', label: 'Need support', value: support.length, sub: 'Average below 50' }) + stat({ icon: 'clock', tint: 'pink', label: 'Not started', value: notStarted + '%', sub: 'of student-skill pairs' });
        $('#ca-leg', el).innerHTML = heatLegend();
        $('#ca-heat', el).innerHTML = `<table class="heatmap"><thead><tr><th class="hm-name">Student</th>${skills.map(k => `<th title="${esc(k.name)}"><span>${esc(k.code)}</span></th>`).join('')}<th>Avg</th></tr></thead><tbody>${students.map(x => `<tr><th class="hm-name"><button class="link-btn" data-stu="${x.s.id}">${esc(x.s.name)}</button></th>${x.vals.map((v, i) => `<td><button class="hm-cell" style="${heat(v)}" data-stu="${x.s.id}" data-k="${skills[i].id}" title="${esc(x.s.name)} · ${esc(skills[i].name)}: ${v || 'not started'}">${v || '–'}</button></td>`).join('')}<td><b style="color:${UI.pctColor(x.avg)}">${x.avg}</b></td></tr>`).join('')}</tbody><tfoot><tr><th class="hm-name">Class average</th>${skillAvg.map(x => `<td><b>${x.v}</b></td>`).join('')}<td><b>${clsAvg}</b></td></tr></tfoot></table>`;
        $$('[data-stu]', el).forEach(b => b.onclick = () => drill(DB.studentById[b.dataset.stu] || S().newStudents.find(s => s.id === b.dataset.stu), b.dataset.k));
        const gaps = skillAvg.slice().sort((a, b) => a.v - b.v).slice(0, 8);
        chart($('#ca-gap', el), { type: 'bar', data: { labels: gaps.map(x => x.k.code + ' ' + (x.k.name.length > 26 ? x.k.name.slice(0, 25) + '…' : x.k.name)), datasets: [{ label: 'Class average', data: gaps.map(x => x.v), backgroundColor: PALETTE[0], maxBarThickness: 18 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { afterLabel: c => gaps[c.dataIndex].below + ' students below 60' } } }, scales: { x: { max: 100, beginAtZero: true, ticks: { callback: v => v + '%' } }, y: { grid: { display: false }, ticks: { font: { size: 11 } } } } } });
        const bands = [['Beginning (<50)', 0, 50], ['Developing (50–69)', 50, 70], ['Proficient (70–89)', 70, 90], ['Mastered (90+)', 90, 101]];
        chart($('#ca-dist', el), { type: 'bar', data: { labels: bands.map(b => b[0]), datasets: [{ label: 'Students', data: bands.map(b => students.filter(x => x.avg >= b[1] && x.avg < b[2]).length), backgroundColor: PALETTE[1], maxBarThickness: 46 }] }, options: { plugins: { legend: { display: false } }, scales: scalesY() } });
        const g3 = gaps.slice(0, 3);
        $('#ca-int', el).innerHTML = `<div class="grid g3">${g3.map(x => { const who = students.filter(s => s.vals[skills.indexOf(x.k)] < 60).map(s => s.s); return `<div class="card" style="background:var(--surface-2)"><div class="li-title">${esc(x.k.name)}</div><div class="li-sub">${x.k.code} ${ncertTag(x.k)} · class avg ${x.v}%</div><p class="subtle" style="margin:8px 0">${who.length} students below 60: ${esc(who.slice(0, 4).map(s => App.firstName(s.name)).join(', '))}${who.length > 4 ? ' +' + (who.length - 4) : ''}</p><div class="row" style="gap:6px"><button class="btn sm primary" data-assign="${x.k.id}" ${who.length ? '' : 'disabled'}>${icon('send', 'sm')} Assign practice to group</button><button class="btn sm" data-go="lesson-builder">${icon('edit', 'sm')} Re-teach lesson</button></div></div>`; }).join('')}</div>`;
        $$('[data-assign]', el).forEach(b => b.onclick = () => { const k = DB.findSkill(b.dataset.assign); const who = students.filter(s => s.vals[skills.indexOf(k)] < 60); assignPractice(k, who.map(x => x.s)); });
      }
      function assignPractice(k, who) {
        modal({ title: 'Assign targeted practice', icon: 'send', okText: 'Assign', body: `<p class="muted">Practice <b>${esc(k.code)} ${esc(k.name)}</b> for a group of <b>${who.length}</b> students in ${cls}.</p><div class="list mb" style="max-height:160px;overflow:auto">${who.map(s => `<label class="li" style="padding:5px 0"><input type="checkbox" name="who" value="${s.id}" checked>${avatar(s.name, 'sm')}<span class="grow">${esc(s.name)}</span><span class="subtle">SmartScore ${App.skillScore(k.id, s) || '–'}</span></label>`).join('')}</div><div class="form-grid"><div class="field"><label>Target SmartScore</label><select class="select" name="target">${opts(['70', '80', '90'], '80')}</select></div><div class="field"><label>Due</label><input class="input" type="date" name="due" value="2026-12-18"></div></div>`,
          onOk: m => { const d = formData(m); const n = (d.who || []).length; if (!n) { toast('Select at least one student', 'bad'); return false; } Flow.assign({ title: 'Practice: ' + k.name, subject: k.subject || sub, classId: cls, teacher: t.id, chapter: k.chapter || 'Skill practice', due: d.due, points: 10, type: 'Practice', target: n + ' student' + (n > 1 ? 's' : ''), instructions: `Practise ${k.code} until you reach a SmartScore of ${d.target}.`, skill: k.id, students: d.who }); toast(`Practice assigned to ${n} students · target ${d.target} by ${fmtDate(d.due, 'short')}`); } });
      }
      function drill(s, focusK) {
        const subs = Object.keys(s.marks).filter(x => DB.allSkills(s.grade, x).length);
        const rows = data.skills.map(k => ({ k, v: App.skillScore(k.id, s) }));
        drawer({ title: 'Student drill-down', body: `<div class="row mb">${avatar(s.name, 'lg')}<div class="grow"><h2>${esc(s.name)}</h2><div class="subtle">${s.id} · ${s.classId} · Roll ${s.roll}</div></div>${mring(avg(rows.map(r => r.v)), null, 56)}</div>
          <div class="grid g3 mb" style="gap:8px">${[['Term score', App.pct(s, sub) + '%'], ['Attendance', s.attendance + '%'], ['Overall', App.overall(s) + '%']].map(x => `<div class="mini-kpi"><small>${x[0]}</small><b>${x[1]}</b></div>`).join('')}</div>
          <h3 style="margin-bottom:6px">Skills · ${DB.subjects[sub].name}</h3><div class="list mb">${rows.map(r => `<div class="li ${r.k.id === focusK ? 'hl' : ''}" style="padding:6px 0">${mring(r.v, null, 30)}<div class="grow"><div class="li-title" style="font-size:12.5px">${esc(r.k.name)}</div><div class="li-sub">${r.k.code} ${ncertTag(r.k)}</div></div>${r.v && r.v < 60 ? '<span class="badge warn">Gap</span>' : r.v >= 90 ? '<span class="badge good">Mastered</span>' : ''}</div>`).join('')}</div>
          <h3 style="margin-bottom:6px">Subject mastery</h3><div class="chart-box sm"><canvas id="dd-c"></canvas></div>`,
          foot: `<button class="btn" data-go="messages" data-close>${icon('message', 'sm')} Message parent</button><button class="btn" data-go="progress:${s.id}" data-close>${icon('chart', 'sm')} Full progress</button><button class="btn primary" id="dd-as">${icon('send', 'sm')} Assign practice</button>`,
          onOpen: (d, close) => {
            $$('[data-go]', d).forEach(b => b.addEventListener('click', close));
            chart($('#dd-c', d), { type: 'bar', data: { labels: subs.map(x => DB.subjects[x].short), datasets: [{ label: s.name.split(' ')[0], data: subs.map(x => subjectMastery(s, x).v), backgroundColor: PALETTE[0], maxBarThickness: 20 }] }, options: { plugins: { legend: { display: false } }, scales: scalesY(100, '%') } });
            $('#dd-as', d).onclick = () => { const w = rows.filter(r => r.v < 70).sort((a, b) => a.v - b.v)[0] || rows[0]; close(); assignPractice(w.k, [s]); };
            const hl = $('.li.hl', d); if (hl) hl.scrollIntoView({ block: 'center' });
          } });
      }
      $('#ca-cls', el).onchange = e => { cls = e.target.value; history.replaceState(null, '', '#/class-analytics/' + cls); draw(); };
      $('#ca-sub', el).onchange = e => { sub = e.target.value; chap = 'all'; draw(); };
      $('#ca-ch', el).onchange = e => { chap = e.target.value; draw(); };
      $('#ca-sort', el).onchange = e => { sortBy = e.target.value; draw(); };
      $('#ca-csv', el).onclick = () => { const { skills, students } = data; UI.download(`class-analytics-${cls}-${sub}.csv`, ['Student,ID,' + skills.map(k => `"${k.code} ${k.name}"`).join(',') + ',Average'].concat(students.map(x => [`"${x.s.name}"`, x.s.id].concat(x.vals, x.avg).join(','))).join('\n')); toast(`Exported ${students.length} students × ${skills.length} skills`); };
      $('#ca-print', el).onclick = () => { const { skills, students } = data; UI.printDoc('Class analytics ' + cls, `<h1>Class Analytics · ${cls} · ${DB.subjects[sub].name}</h1><div class="meta"><span>${esc(t.full)} · ${DB.school.name}</span><span>${fmtDate(DB.school.today)}</span></div><table><tr><th>Student</th>${skills.map(k => `<th>${k.code}</th>`).join('')}<th>Avg</th></tr>${students.map(x => `<tr><td>${esc(x.s.name)}</td>${x.vals.map(v => `<td>${v || '–'}</td>`).join('')}<td><b>${x.avg}</b></td></tr>`).join('')}</table><h2>Skill key</h2>${skills.map(k => `<div>${k.code}: ${esc(k.name)}${k.ncert ? ' (' + esc(k.ncert) + ')' : ''}</div>`).join('')}`, { landscape: true }); };
      draw();
    }
  });

  /* ============================ Child Report (parent) ============================ */
  Nav.register('child-report', {
    title: 'Child Report',
    render(el) {
      const st = App.student(); const subs = Object.keys(st.marks).filter(s => DB.allSkills(st.grade, s).length);
      const classmates = App.classStudents(st.classId);
      const all = subs.flatMap(s => DB.allSkills(st.grade, s)).map(k => ({ k, v: App.skillScore(k.id, st) }));
      const improve = all.filter(x => x.v > 0 && x.v < 70).sort((a, b) => a.v - b.v).slice(0, 6);
      const strong = all.filter(x => x.v >= 90).slice(0, 6);
      const fb = Flow.feedbackFor(st.id);
      const ct = DB.teacherById[(DB.sections.find(s => s.id === st.classId) || {}).classTeacher];
      const comments = fb.length ? fb : [{ teacher: ct.id, subject: ct.subject, date: '2026-12-10', rating: 4, text: `${App.firstName(st.name)} participates well in class and is making steady progress. Regular reading at home will help further.` }];
      let tab = subs[0];
      el.innerHTML = pageHead('Child Report', `${esc(st.name)} · ${DB.gradeById[st.grade].label} – ${st.section} · Term 2, ${DB.school.currentYear}`, `<button class="btn" data-go="messages">${icon('message', 'sm')} Message teacher</button><button class="btn primary" id="cr-print">${icon('print', 'sm')} Print report</button>`) + `
        <div class="card row wrap mb">${avatar(st.name, 'lg')}<div class="grow"><h2>${esc(st.name)}</h2><div class="subtle">${st.id} · Roll ${st.roll} · Class teacher ${esc(ct.full)}</div></div>${[['Overall', App.overall(st) + '%'], ['Grade', DB.letter(App.overall(st))], ['Attendance', st.attendance + '%'], ['Skills mastered', all.filter(x => x.v >= 90).length + '/' + all.length]].map(x => `<div class="mini-kpi" style="min-width:110px"><small>${x[0]}</small><b>${x[1]}</b></div>`).join('')}</div>
        <div class="grid g-3-2"><div class="card"><div class="card-head"><h3>Subject-wise progress</h3><span class="subtle">Term score vs class average and skill mastery</span></div><div class="chart-box"><canvas id="cr-s"></canvas></div></div>
          <div class="card"><div class="card-head"><h3>Teacher comments</h3><button class="btn sm ghost" data-go="feedback">All feedback</button></div><div class="list">${comments.map(f => { const tt = DB.teacherById[f.teacher]; return `<div class="li" style="align-items:flex-start">${avatar(tt.name, 'sm')}<div class="grow"><div class="li-title">${esc(tt.full)} <span class="subtle">· ${DB.subjects[f.subject] ? DB.subjects[f.subject].short : ''} · ${fmtDate(f.date, 'short')}</span></div><div class="muted" style="font-size:13px">“${esc(f.text)}”</div><div style="color:#D97706;font-size:12px">${'★'.repeat(f.rating)}${'☆'.repeat(5 - f.rating)}</div></div></div>`; }).join('')}</div></div></div>
        <div class="card mt"><div class="card-head"><h3>Skill-wise mastery</h3><div class="row" id="cr-tabs" style="gap:6px">${subs.map(s => `<button class="chip ${s === tab ? 'active' : ''}" data-t="${s}">${DB.subjects[s].short}</button>`).join('')}</div></div><div id="cr-skills"></div></div>
        <div class="grid g2 mt"><div class="card"><div class="card-head"><h3>${icon('target', 'sm')} Areas requiring improvement</h3></div>${improve.length ? `<div class="list">${improve.map(x => `<div class="li">${mring(x.v, null, 32)}<div class="grow"><div class="li-title">${esc(x.k.name)}</div><div class="li-sub">${DB.subjects[x.k.subject].short} · ${esc(x.k.chapter)} ${ncertTag(x.k)}</div></div></div>`).join('')}</div><div class="callout info mt">${icon('bulb')}<span><b>How you can help:</b> 10 minutes of practice on these skills, three times a week, usually lifts the SmartScore above 70 within a fortnight.</span></div>` : '<p class="subtle">No skills below 70. Excellent work!</p>'}</div>
          <div class="card"><div class="card-head"><h3>${icon('award', 'sm')} Strengths</h3></div>${strong.length ? `<div class="list">${strong.map(x => `<div class="li">${mring(x.v, '#16A34A', 32)}<div class="grow"><div class="li-title">${esc(x.k.name)}</div><div class="li-sub">${DB.subjects[x.k.subject].short} · ${esc(x.k.chapter)}</div></div><span class="medal">🏅</span></div>`).join('')}</div>` : '<p class="subtle">Strengths appear when a skill reaches 90.</p>'}<button class="btn sm primary mt" data-go="messages:encourage">${icon('heart', 'sm')} Send encouragement</button></div></div>`;
      chart($('#cr-s', el), { type: 'bar', data: { labels: subs.map(s => DB.subjects[s].short), datasets: [{ label: App.firstName(st.name), data: subs.map(s => App.pct(st, s)), backgroundColor: PALETTE[1], maxBarThickness: 22 }, { label: 'Class average', data: subs.map(s => avg(classmates.map(c => App.pct(c, s)))), backgroundColor: '#CBD5E1', maxBarThickness: 22 }, { label: 'Skill mastery', data: subs.map(s => subjectMastery(st, s).v), backgroundColor: PALETTE[0], maxBarThickness: 22 }] }, options: { scales: scalesY(100, '%'), plugins: { legend: { position: 'bottom' } } } });
      const drawSkills = () => {
        $$('[data-t]', el).forEach(b => b.classList.toggle('active', b.dataset.t === tab));
        $('#cr-skills', el).innerHTML = `<div class="grid g2">${DB.curriculum(st.grade, tab).map(c => { const sk = c.topics.flatMap(t => t.skills); return `<div class="cr-ch"><div class="row between"><b>Ch ${c.no} · ${esc(c.name)}</b>${mring(avg(sk.map(k => App.skillScore(k.id, st))), null, 30)}</div><div class="cr-sk">${sk.map(k => { const v = App.skillScore(k.id, st); return `<span class="cr-pill" style="${heat(v)}" title="${esc(k.name)}: ${v || 'not started'}">${k.code.split('.').slice(-2).join('.')} · ${v || '–'}</span>`; }).join('')}</div></div>`; }).join('')}</div><div class="mt">${heatLegend()}</div>`;
      };
      $$('[data-t]', el).forEach(b => b.onclick = () => { tab = b.dataset.t; drawSkills(); });
      drawSkills();
      $('#cr-print', el).onclick = () => UI.printDoc('Report: ' + st.name, `<h1>Progress Report · ${esc(st.name)}</h1><div class="meta"><span>${DB.gradeById[st.grade].label} – ${st.section} · Roll ${st.roll} · ${esc(DB.school.name)}</span><span>Term 2 · ${DB.school.currentYear}</span></div>
        <table><tr><th>Subject</th><th>Term score</th><th>Class average</th><th>Skill mastery</th><th>Grade</th></tr>${subs.map(s => `<tr><td>${DB.subjects[s].name}</td><td>${App.pct(st, s)}%</td><td>${avg(classmates.map(c => App.pct(c, s)))}%</td><td>${subjectMastery(st, s).v}%</td><td>${DB.letter(App.pct(st, s))}</td></tr>`).join('')}</table>
        <p><b>Attendance:</b> ${st.attendance}% &nbsp; <b>Overall:</b> ${App.overall(st)}% (${DB.letter(App.overall(st))})</p>
        <h2>Areas requiring improvement</h2>${improve.map(x => `<div>• ${esc(x.k.name)} (${DB.subjects[x.k.subject].short}, SmartScore ${x.v})</div>`).join('') || '<p>None.</p>'}
        <h2>Strengths</h2>${strong.map(x => `<div>• ${esc(x.k.name)} (${x.v})</div>`).join('') || '<p>—</p>'}
        <h2>Teacher comments</h2>${comments.map(f => `<div class="box"><b>${esc(DB.teacherById[f.teacher].full)}</b>: ${esc(f.text)}</div>`).join('')}
        <p style="margin-top:30px">Parent's signature: ____________________ &nbsp;&nbsp; Class teacher: ____________________</p>`);
    }
  });

  /* ============================ Academic Setup (admin) ============================ */
  function defaultTeacher(cid, sub) {
    // The teacher with the most periods; a guest teacher may take one
    const n = {}; Object.values(DB.timetables[cid] || {}).forEach(l => (l || []).forEach(p => { if (p && p.subject === sub && p.teacher) n[p.teacher] = (n[p.teacher] || 0) + 1; }));
    const top = Object.keys(n).sort((a, b) => n[b] - n[a])[0]; if (top) return top;
    const tc = DB.teachers.find(t => t.classes.includes(cid) && t.subjects.includes(sub)); return tc ? tc.id : '';
  }
  const mapped = (cid, sub) => { const k = cid + '|' + sub; return S().teacherMap[k] != null ? S().teacherMap[k] : defaultTeacher(cid, sub); };
  Nav.register('academic-setup', {
    title: 'Academic Setup',
    render(el, param) {
      let tab = ['subjects', 'mapping', 'structure'].includes(param) ? param : 'subjects';
      let grade = 'VIII';
      el.innerHTML = pageHead('Academic Setup', 'Academic years, grades, sections, subjects and teacher-to-class mapping for ' + DB.school.currentYear + '.', `<button class="btn" data-go="academic-years">${icon('calendar', 'sm')} Academic years</button><button class="btn" data-go="grades">${icon('layers', 'sm')} Grades & sections</button>`) + `<div class="tabs" role="tablist">${[['subjects', 'Subjects'], ['mapping', 'Teacher-to-class mapping'], ['structure', 'Years, grades & sections']].map(t => `<button role="tab" class="tab ${t[0] === tab ? 'active' : ''}" data-tab="${t[0]}">${t[1]}</button>`).join('')}</div><div id="as-body" class="mt"></div>`;
      const body = $('#as-body', el);
      const subjects = () => Object.values(DB.subjects).map(s => Object.assign({ added: false }, s)).concat(S().subjectsAdded);
      function drawSubjects() {
        body.innerHTML = `<div class="card pad0"><div class="card-head" style="padding:16px 20px 0"><h3>Subjects offered</h3><button class="btn sm primary" id="as-add">${icon('plus', 'sm')} Add subject</button></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Subject</th><th>Code</th><th>Type</th><th>Grades offered</th><th class="num">Teachers</th><th class="num">Skills in catalogue</th><th></th></tr></thead><tbody>${subjects().map(s => { const gs = s.added ? s.grades : DB.grades.filter(g => DB.gradeSubjects(g.id).includes(s.id)).map(g => g.id); const tc = s.added ? 0 : DB.teachers.filter(t => t.subjects.includes(s.id)).length; const sk = s.added ? 0 : gs.reduce((n, g) => n + DB.allSkills(g, s.id).length, 0); return `<tr><td><div class="row">${s.added ? `<span class="li-ic tint-violet">${icon('book', 'sm')}</span>` : subIcon(s.id, 30)}<b>${esc(s.name)}</b></div></td><td class="mono">${esc((s.code || s.id).toUpperCase().slice(0, 4))}</td><td>${s.added ? esc(s.type) : ['math', 'english', 'science', 'evs', 'sst'].includes(s.id) ? 'Core' : 'Elective / stream'}</td><td>${gs.length ? `${gs[0]}–${gs[gs.length - 1]} <span class="subtle">(${gs.length})</span>` : '—'}</td><td class="num">${tc}</td><td class="num">${sk.toLocaleString('en-IN')}</td><td>${s.added ? `<button class="btn sm ghost" data-rm="${s.id}">${icon('trash', 'sm')}</button>` : `<button class="btn sm ghost" data-go="curriculum">Curriculum</button>`}</td></tr>`; }).join('')}</tbody></table></div></div>`;
        $('#as-add', body).onclick = () => modal({ title: 'Add subject', icon: 'book', okText: 'Add subject', body: `<div class="form-grid"><div class="field"><label>Subject name</label><input class="input" name="name" placeholder="e.g. Sanskrit"></div><div class="field"><label>Code</label><input class="input" name="code" placeholder="e.g. SKT" maxlength="4"></div><div class="field"><label>Type</label><select class="select" name="type">${opts(['Core', 'Second language', 'Elective', 'Co-curricular'])}</select></div><div class="field"><label>Grades</label><select class="select" name="grades" multiple size="5">${opts(DB.grades.map(g => [g.id, g.label]), 'VI')}</select></div></div>`,
          onOk: m => { const d = formData(m); if (!d.name) { toast('Enter a subject name', 'bad'); return false; } const gs = d.grades && d.grades.length ? d.grades : ['VI']; S().subjectsAdded.push({ id: 'x' + Date.now(), name: d.name, code: d.code || d.name.slice(0, 3), type: d.type, grades: gs, added: true }); State.save(); toast(`${d.name} added for ${gs.length} grade${gs.length > 1 ? 's' : ''}`); drawSubjects(); } });
        $$('[data-rm]', body).forEach(b => b.onclick = () => confirmBox('Remove subject?', 'The subject will be removed from the academic setup.', 'Remove', () => { S().subjectsAdded = S().subjectsAdded.filter(s => s.id !== b.dataset.rm); State.save(); drawSubjects(); }, true));
      }
      function drawMapping() {
        const secs = DB.sections.filter(s => s.id.split('-')[0] === grade);
        const subs = DB.gradeSubjects(grade);
        const load = {}; DB.sections.forEach(sc => DB.gradeSubjects(sc.id.split('-')[0]).forEach(sb => { const t = mapped(sc.id, sb); if (t) load[t] = (load[t] || 0) + 1; }));
        const changed = Object.keys(S().teacherMap).length;
        body.innerHTML = `<div class="row mb wrap"><div class="field" style="margin:0"><label for="as-g">Grade</label><select class="select sm" id="as-g" style="width:auto">${opts(DB.grades.map(g => [g.id, g.label]), grade)}</select></div><span class="grow"></span>${changed ? `<span class="badge info">${changed} change${changed > 1 ? 's' : ''} from timetable</span><button class="btn sm" id="as-reset">${icon('refresh', 'sm')} Reset to timetable</button>` : ''}<button class="btn sm primary" id="as-save">${icon('check', 'sm')} Save mapping</button></div>
          <div class="grid g-3-1"><div class="card pad0"><div class="tbl-wrap"><table class="tbl map-tbl"><thead><tr><th>Section</th><th>Class teacher</th>${subs.map(s => `<th>${DB.subjects[s].short}</th>`).join('')}</tr></thead><tbody>${secs.map(sc => `<tr><td><b>${sc.id}</b><div class="subtle">${sc.room}</div></td><td>${sc.classTeacher ? esc(DB.teacherById[sc.classTeacher].full) : '—'}</td>${subs.map(sb => { const cur = mapped(sc.id, sb); const cands = DB.teachers.filter(t => t.subjects.includes(sb)); const list = cands.concat(cur && !cands.find(t => t.id === cur) ? [DB.teacherById[cur]] : []); return `<td><select class="select sm ${S().teacherMap[sc.id + '|' + sb] != null ? 'changed' : ''} ${cur ? '' : 'unassigned'}" data-map="${sc.id}|${sb}" aria-label="${sc.id} ${DB.subjects[sb].name} teacher"><option value="">— Unassigned —</option>${list.map(t => `<option value="${t.id}" ${t.id === cur ? 'selected' : ''}>${esc(t.title + ' ' + t.name)}</option>`).join('')}</select></td>`; }).join('')}</tr>`).join('')}</tbody></table></div></div>
          <div class="card"><div class="card-head"><h3>Teacher load</h3><span class="subtle">Class-subjects, all grades</span></div><div class="list">${Object.entries(load).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id, n]) => `<div class="li" style="padding:6px 0">${avatar(DB.teacherById[id].name, 'sm')}<div class="grow"><div class="li-title" style="font-size:12.5px">${esc(DB.teacherById[id].full)}</div>${bar(Math.min(100, n / 10 * 100), n > 8 ? '#D97706' : null, 'thin')}</div><b style="font-size:12.5px">${n}</b>${n > 8 ? `<span title="Above recommended load">${icon('alert', 'sm')}</span>` : ''}</div>`).join('')}</div></div></div>`;
        $('#as-g', body).onchange = e => { grade = e.target.value; drawMapping(); };
        $$('[data-map]', body).forEach(s => s.onchange = () => { S().teacherMap[s.dataset.map] = s.value; State.save(); const t = DB.teacherById[s.value]; toast(t ? `${t.full} mapped to ${s.dataset.map.replace('|', ' · ')}` : 'Marked unassigned', t ? 'good' : 'info'); drawMapping(); });
        $('#as-save', body).onclick = () => { const un = secs.reduce((n, sc) => n + subs.filter(sb => !mapped(sc.id, sb)).length, 0); toast(un ? `Mapping saved · ${un} class-subject${un > 1 ? 's' : ''} still unassigned` : `Mapping saved for ${DB.gradeById[grade].label}. Timetables updated.`, un ? 'info' : 'good'); };
        const rs = $('#as-reset', body); if (rs) rs.onclick = () => confirmBox('Reset mapping?', 'All manual changes will be discarded and teachers re-derived from the timetable.', 'Reset', () => { S().teacherMap = {}; State.save(); drawMapping(); });
      }
      function drawStructure() {
        const yr = DB.academicYears.find(y => y.status === 'Current');
        body.innerHTML = `<div class="grid g3 mb">${DB.academicYears.map(y => `<div class="card ${y.status === 'Current' ? 'cur-year' : ''}"><div class="row between"><b>${y.id || y.name}</b>${status(y.status)}</div><div class="subtle">${y.start ? fmtDate(y.start, 'short') + ' – ' + fmtDate(y.end, 'short') : ''}</div><div class="mt"><b style="font-size:20px">${(y.students || 0).toLocaleString('en-IN')}</b> <span class="subtle">students</span></div></div>`).join('')}</div>
          <div class="card pad0"><div class="card-head" style="padding:16px 20px 0"><h3>Grades & sections · ${yr ? (yr.id || yr.name) : DB.school.currentYear}</h3><button class="btn sm" data-go="grades">Manage sections ${icon('arrow-right', 'sm')}</button></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Grade</th><th>Stage</th><th>Sections</th><th class="num">Students</th><th class="num">Subjects</th><th>Class teachers</th></tr></thead><tbody>${DB.grades.map(g => { const secs = DB.sections.filter(s => s.id.split('-')[0] === g.id); return `<tr class="clickable" data-go="grades"><td><b>${g.label}</b></td><td>${g.band}</td><td>${secs.map(s => s.id.split('-')[1]).join(', ')}</td><td class="num">${DB.students.filter(s => s.grade === g.id).length}</td><td class="num">${DB.gradeSubjects(g.id).length}</td><td class="subtle">${secs.map(s => s.classTeacher ? DB.teacherById[s.classTeacher].name : '—').join(', ')}</td></tr>`; }).join('')}</tbody></table></div></div>`;
      }
      const draw = () => { $$('[data-tab]', el).forEach(b => b.classList.toggle('active', b.dataset.tab === tab)); if (tab === 'subjects') drawSubjects(); else if (tab === 'mapping') drawMapping(); else drawStructure(); };
      $$('[data-tab]', el).forEach(b => b.onclick = () => { tab = b.dataset.tab; history.replaceState(null, '', '#/academic-setup/' + tab); draw(); });
      draw();
    }
  });

  /* ============================ Curriculum Mapping (admin) ============================ */
  function outcomesFor(grade, sub) {
    const given = grade === 'VIII' ? DB.learningOutcomes.filter(o => o.subject === sub) : grade === 'IV' ? DB.learningOutcomesIV.filter(o => o.subject === sub) : [];
    if (given.length) return given.map(o => ({ code: o.code, text: o.text }));
    const g = DB.gradeById[grade]; const L = DB.subjects[sub].short.slice(0, 1).toUpperCase();
    return DB.curriculum(grade, sub).map((c, i) => ({ code: `${L}${g.num > 0 ? g.num : g.id}.LO${i + 1}`, text: `Explains and applies the key ideas of “${c.name}”` }));
  }
  function mapState(k, los, i) {
    const o = S().loMap[k.id] || {};
    const r = DB.seeded([...k.id].reduce((a, c) => a + c.charCodeAt(0), 0))();
    const ncert = o.ncert !== undefined ? o.ncert : k.ncert;
    const lo = o.lo !== undefined ? o.lo : ((k.detailed || r < 0.72) && los.length ? los[(k.chapterNo - 1) % los.length].code : null);
    return { ncert, lo, manual: !!S().loMap[k.id] };
  }
  Nav.register('curriculum-mapping', {
    title: 'Curriculum Mapping',
    render(el) {
      let grade = S().cmGrade || 'X', sub = null, filter = 'all', q = '';
      el.innerHTML = pageHead('Curriculum Mapping', 'Map every skill to its NCERT chapter and learning outcome. Track coverage and close gaps.', `<button class="btn" id="cm-csv">${icon('download', 'sm')} Export</button><button class="btn ai-btn" id="cm-auto">${icon('sparkles', 'sm')} Auto-map with AI</button>`) +
        `<div class="filter-row card"><div class="field"><label for="cm-g">Grade</label><select class="select sm" id="cm-g">${opts(DB.grades.map(g => [g.id, g.label]), grade)}</select></div><div class="field"><label for="cm-s">Subject</label><select class="select sm" id="cm-s"></select></div><div class="field"><label for="cm-f">Show</label><select class="select sm" id="cm-f">${opts([['all', 'All skills'], ['mapped', 'Fully mapped'], ['unmapped', 'Unmapped / partial']])}</select></div><div class="field grow"><label for="cm-q">Search</label><input class="input sm" id="cm-q" placeholder="Skill, chapter or code…"></div></div>
        <div class="kpi-row mt" id="cm-kpi"></div>
        <div class="grid g-2-1 mt"><div class="card pad0"><div class="tbl-wrap" style="max-height:560px;overflow:auto"><table class="tbl cm-tbl"><thead><tr><th>Skill</th><th>Chapter</th><th>NCERT reference</th><th>Learning outcome</th><th>Status</th><th></th></tr></thead><tbody id="cm-rows"></tbody></table></div></div>
          <div class="col"><div class="card"><div class="card-head"><h3>Coverage</h3></div><div class="chart-box sm"><canvas id="cm-d"></canvas></div></div><div class="card"><div class="card-head"><h3>Coverage by subject</h3><span class="subtle" id="cm-gl"></span></div><div class="chart-box sm"><canvas id="cm-b"></canvas></div></div></div></div>`;
      function rows() { const los = outcomesFor(grade, sub); return { los, list: DB.allSkills(grade, sub).map((k, i) => Object.assign({ k }, mapState(k, los, i))) }; }
      const full = r => r.ncert && r.lo;
      function draw() {
        const subs = DB.gradeSubjects(grade).filter(s => DB.allSkills(grade, s).length);
        if (!sub || !subs.includes(sub)) sub = subs.includes('science') ? 'science' : subs[0];
        $('#cm-s', el).innerHTML = opts(subs.map(s => [s, DB.subjects[s].name]), sub);
        const { los, list } = rows();
        const fm = list.filter(full).length, nm = list.filter(r => r.ncert).length, lm = list.filter(r => r.lo).length;
        const cov = list.length ? Math.round(fm / list.length * 100) : 0;
        $('#cm-kpi', el).innerHTML = stat({ icon: 'target', tint: 'indigo', label: 'Skills', value: list.length, sub: DB.gradeById[grade].label + ' · ' + DB.subjects[sub].name }) + stat({ icon: 'book', tint: 'teal', label: 'NCERT mapped', value: nm, sub: Math.round(nm / list.length * 100) + '% of skills' }) + stat({ icon: 'check-circle', tint: 'amber', label: 'Outcome mapped', value: lm, sub: los.length + ' learning outcomes' }) + stat({ icon: 'pie', tint: 'pink', label: 'Curriculum coverage', value: cov + '%', sub: (list.length - fm) + ' skills need mapping' });
        const shown = list.filter(r => (filter === 'all' || (filter === 'mapped' ? full(r) : !full(r))) && (!q || (r.k.name + ' ' + r.k.chapter + ' ' + r.k.code).toLowerCase().includes(q)));
        $('#cm-rows', el).innerHTML = shown.slice(0, 200).map(r => { const lo = los.find(o => o.code === r.lo); return `<tr><td><span class="skill-code">${r.k.code}</span> ${esc(r.k.name)}</td><td class="subtle">Ch ${r.k.chapterNo} · ${esc(r.k.chapter)}</td><td>${r.ncert ? `<span class="ncert">${esc(r.ncert)}</span>` : '<span class="badge bad">Unmapped</span>'}</td><td>${lo ? `<span class="mono" title="${esc(lo.text)}">${esc(lo.code)}</span>` : '<span class="badge bad">Unmapped</span>'}</td><td>${full(r) ? '<span class="badge good">Mapped</span>' : r.ncert || r.lo ? '<span class="badge warn">Partial</span>' : '<span class="badge bad">Unmapped</span>'}${r.manual ? ' <span class="badge">Edited</span>' : ''}</td><td><button class="btn sm ghost" data-map="${r.k.id}">${icon('edit', 'sm')} Map</button></td></tr>`; }).join('') || `<tr><td colspan="6">${empty('search', 'No skills match')}</td></tr>`;
        $$('[data-map]', el).forEach(b => b.onclick = () => mapModal(list.find(r => r.k.id === b.dataset.map), los));
        UI.destroyCharts && UI.destroyCharts(el);
        chart($('#cm-d', el), { type: 'doughnut', data: { labels: ['Mapped', 'Partial', 'Unmapped'], datasets: [{ data: [fm, list.filter(r => !full(r) && (r.ncert || r.lo)).length, list.filter(r => !r.ncert && !r.lo).length], backgroundColor: ['#16A34A', '#D97706', '#DC2626'] }] }, options: { cutout: '66%', plugins: { legend: { position: 'right' } } } });
        $('#cm-gl', el).textContent = DB.gradeById[grade].label;
        const per = subs.map(s => { const l2 = outcomesFor(grade, s); const sk = DB.allSkills(grade, s).map((k, i) => mapState(k, l2, i)); return sk.length ? Math.round(sk.filter(full).length / sk.length * 100) : 0; });
        chart($('#cm-b', el), { type: 'bar', data: { labels: subs.map(s => DB.subjects[s].short), datasets: [{ label: 'Coverage %', data: per, backgroundColor: PALETTE[0], maxBarThickness: 22 }] }, options: { plugins: { legend: { display: false } }, scales: Object.assign(scalesY(100, '%'), { x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: false, font: { size: 10.5 } } } }) } });
      }
      function mapModal(r, los) {
        const chs = DB.curriculum(grade, sub); const g = DB.gradeById[grade];
        modal({ title: 'Map skill', icon: 'target', size: 'wide', okText: 'Save mapping', body: `<div class="mb"><span class="skill-code">${r.k.code}</span> <b>${esc(r.k.name)}</b><div class="subtle">${DB.gradeById[grade].label} · ${DB.subjects[sub].name} · Ch ${r.k.chapterNo} ${esc(r.k.chapter)}</div></div>
          <div class="field"><label>NCERT chapter reference</label><select class="select" name="ncert"><option value="">— Not mapped —</option>${chs.map(c => { const v = `NCERT ${g.num > 0 ? g.num : g.id} · Ch ${c.no}`; const cur = r.ncert && r.ncert.startsWith(v); return `<option value="${esc(cur ? r.ncert : v)}" ${cur ? 'selected' : ''}>Ch ${c.no}: ${esc(c.name)}</option>`; }).join('')}</select></div>
          <div class="field"><label>Section (optional)</label><input class="input" name="sec" placeholder="e.g. §4.3" value="${esc(((r.ncert || '').match(/§[\d.]+/) || [''])[0])}"></div>
          <div class="field"><label>Learning outcome</label><select class="select" name="lo"><option value="">— Not mapped —</option>${los.map(o => `<option value="${o.code}" ${o.code === r.lo ? 'selected' : ''}>${esc(o.code)}: ${esc(o.text)}</option>`).join('')}</select></div>`,
          onOk: m => { const d = formData(m); let n = d.ncert ? d.ncert.replace(/ · §[\d.]+$/, '') : ''; if (n && d.sec) n += ' · ' + (d.sec.startsWith('§') ? d.sec : '§' + d.sec); S().loMap[r.k.id] = { ncert: n || null, lo: d.lo || null }; State.save(); toast('Mapping saved for ' + r.k.code); draw(); } });
      }
      $('#cm-g', el).onchange = e => { grade = e.target.value; S().cmGrade = grade; State.save(); sub = null; draw(); };
      $('#cm-s', el).onchange = e => { sub = e.target.value; draw(); };
      $('#cm-f', el).onchange = e => { filter = e.target.value; draw(); };
      $('#cm-q', el).oninput = e => { q = e.target.value.toLowerCase(); draw(); };
      $('#cm-auto', el).onclick = () => {
        const { los, list } = rows(); const todo = list.filter(r => !full(r));
        if (!todo.length) { toast('Every skill in this subject is already mapped', 'info'); return; }
        const g = DB.gradeById[grade];
        modal({ title: 'Auto-map with AI', icon: 'sparkles', okText: `Apply ${todo.length} suggestions`, body: `<div class="callout info mb">${icon('info')}<span>Simulated: suggestions match each skill to its chapter's NCERT reference and outcome. Review before applying.</span></div><div class="tbl-wrap" style="max-height:300px;overflow:auto"><table class="tbl"><thead><tr><th>Skill</th><th>Suggested NCERT</th><th>Suggested outcome</th></tr></thead><tbody>${todo.slice(0, 40).map(r => `<tr><td>${r.k.code} ${esc(r.k.name)}</td><td>${esc(r.ncert || `NCERT ${g.num > 0 ? g.num : g.id} · Ch ${r.k.chapterNo}`)}</td><td>${esc(r.lo || (los.length ? los[(r.k.chapterNo - 1) % los.length].code : '—'))}</td></tr>`).join('')}</tbody></table></div>${todo.length > 40 ? `<p class="subtle">…and ${todo.length - 40} more</p>` : ''}`,
          onOk: () => { todo.forEach(r => { S().loMap[r.k.id] = { ncert: r.ncert || `NCERT ${g.num > 0 ? g.num : g.id} · Ch ${r.k.chapterNo}`, lo: r.lo || (los.length ? los[(r.k.chapterNo - 1) % los.length].code : null) }; }); State.save(); toast(`${todo.length} skills mapped. Coverage updated.`); draw(); } });
      };
      $('#cm-csv', el).onclick = () => { const { los, list } = rows(); UI.download(`curriculum-mapping-${grade}-${sub}.csv`, ['Code,Skill,Chapter,NCERT reference,Learning outcome,Outcome text,Status'].concat(list.map(r => { const lo = los.find(o => o.code === r.lo); return [r.k.code, r.k.name, r.k.chapter, r.ncert || '', r.lo || '', lo ? lo.text : '', full(r) ? 'Mapped' : r.ncert || r.lo ? 'Partial' : 'Unmapped'].map(x => `"${String(x).replace(/"/g, '""')}"`).join(','); })).join('\n')); toast('Mapping exported'); };
      draw();
    }
  });

  /* ============================ Subscriptions (admin) ============================ */
  Nav.register('subscriptions', {
    title: 'Subscriptions',
    render(el) {
      const SUB = DB.subscription;
      const draw = () => {
        const curId = S().subPlan || SUB.current.plan; const cur = SUB.plans.find(p => p.id === curId);
        const seats = SUB.current.seats + (S().subscriptionSeats || 0);
        const used = DB.students.length + S().newStudents.length; const pctU = Math.round(used / seats * 100);
        const invoices = (S().subInvoices || []).concat(SUB.invoices);
        el.innerHTML = pageHead('Subscriptions', 'Your DynPro Campus plan, seats, invoices and plan options. Billing is simulated in this demo.', `<button class="btn" id="sb-seats">${icon('plus', 'sm')} Add seats</button><button class="btn primary" id="sb-cmp">${icon('table', 'sm')} Compare plans</button>`) + `
          <div class="grid g-2-1" style="align-items:start">
            <div class="card sub-hero" style="--pc:${cur.color}"><div class="row wrap"><div class="grow"><span class="badge" style="background:rgba(255,255,255,.2);color:#fff">Current plan</span><h1 style="margin:8px 0 4px;color:#fff">${esc(cur.name)}</h1><div style="opacity:.9">${cur.type} · ${SUB.current.billing} billing · renews ${fmtDate(SUB.current.renews)}</div></div><div style="text-align:right"><b style="font-size:30px">${inr(cur.price)}</b><div style="opacity:.85">per student / year</div></div></div>
              <div class="row wrap mt" style="gap:8px">${cur.features.map(f => `<span class="sub-feat">${icon('check', 'sm')} ${esc(f)}</span>`).join('')}</div>
              <div class="row mt" style="gap:24px;flex-wrap:wrap"><div><small style="opacity:.8">Annual value</small><div style="font-weight:800;font-size:18px">${inr(cur.price * seats)}</div></div><div><small style="opacity:.8">Seats</small><div style="font-weight:800;font-size:18px">${seats.toLocaleString('en-IN')}</div></div><div><small style="opacity:.8">Staff accounts</small><div style="font-weight:800;font-size:18px">${SUB.current.teachers} teachers · ${SUB.current.admins} admins</div></div></div></div>
            <div class="card"><div class="card-head"><h3>Student seat usage</h3><span class="badge ${pctU > 95 ? 'bad' : pctU > 85 ? 'warn' : 'good'}">${pctU}% used</span></div><div style="text-align:center">${UI.ring(pctU, 130, pctU > 95 ? '#DC2626' : pctU > 85 ? '#D97706' : 'var(--primary)', used.toLocaleString('en-IN'), 'of ' + seats.toLocaleString('en-IN'))}</div><p class="subtle mt">${(seats - used).toLocaleString('en-IN')} seats free. New admissions and imports use seats automatically.</p><div class="chart-box sm"><canvas id="sb-u"></canvas></div></div>
          </div>
          <h2 class="mt" style="margin-bottom:12px">Plans</h2>
          <div class="plan-grid">${SUB.plans.map(p => `<div class="card plan ${p.id === curId ? 'current' : ''}" style="--pc:${p.color}"><div class="row between"><span class="badge">${p.type}</span>${p.id === curId ? '<span class="badge good">Current</span>' : ''}</div><h3 style="margin:10px 0 2px">${esc(p.name)}</h3><div><b style="font-size:22px">${inr(p.price)}</b> <span class="subtle">/ student / yr</span></div><ul class="plan-f">${p.features.map(f => `<li>${icon('check', 'sm')}${esc(f)}</li>`).join('')}</ul><button class="btn ${p.id === curId ? '' : 'primary'} block" data-plan="${p.id}" ${p.id === curId ? 'disabled' : ''}>${p.id === curId ? 'Your plan' : p.price > cur.price ? 'Upgrade' : 'Switch'}</button></div>`).join('')}</div>
          <div class="grid g2 mt"><div class="card pad0" id="sb-compare"><div class="card-head" style="padding:16px 20px 0"><h3>Plan comparison</h3></div><div class="tbl-wrap"><table class="tbl cmp"><thead><tr><th>Feature</th>${SUB.plans.map(p => `<th class="${p.id === curId ? 'cur' : ''}">${esc(p.name.split(' ')[0])}</th>`).join('')}</tr></thead><tbody>${SUB.compare.map(r => `<tr><td>${esc(r[0])}</td>${SUB.plans.map(p => `<td class="${p.id === curId ? 'cur' : ''}">${r.slice(1).includes(p.id) ? `<span class="up" aria-label="Included">${icon('check', 'sm')}</span>` : '<span class="subtle" aria-label="Not included">—</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>
            <div class="card pad0"><div class="card-head" style="padding:16px 20px 0"><h3>Invoice history</h3></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Invoice</th><th>Date</th><th>Description</th><th class="num">Amount</th><th>Status</th><th></th></tr></thead><tbody>${invoices.map(i => `<tr><td class="mono">${i.id}</td><td>${fmtDate(i.date, 'short')}</td><td>${esc(i.period)}</td><td class="num">${inr(i.amount)}</td><td>${status(i.status)}</td><td>${i.status === 'Upcoming' ? `<button class="btn sm primary" data-pay="${i.id}">Pay</button>` : `<button class="btn sm ghost" data-inv="${i.id}" aria-label="Download ${i.id}">${icon('download', 'sm')}</button>`}</td></tr>`).join('')}</tbody></table></div></div></div>`;
        const bands = ['Pre-Primary', 'Primary', 'Middle', 'Secondary', 'Senior Secondary'];
        chart($('#sb-u', el), { type: 'bar', data: { labels: ['Pre-Pri.', 'Primary', 'Middle', 'Second.', 'Sr. Sec.'], datasets: [{ label: 'Seats used', data: bands.map(b => DB.students.filter(s => DB.gradeById[s.grade].band === b).length), backgroundColor: PALETTE[0], maxBarThickness: 26 }] }, options: { plugins: { legend: { display: false } }, scales: scalesY() } });
        $('#sb-cmp', el).onclick = () => $('#sb-compare', el).scrollIntoView({ behavior: 'smooth', block: 'center' });
        $('#sb-seats', el).onclick = () => modal({ title: 'Add student seats', icon: 'users', okText: 'Purchase seats', body: `<div class="field"><label>Additional seats</label><input class="input" type="number" name="n" value="50" min="10" step="10"></div><p class="muted" id="sb-cost"></p><div class="callout info">${icon('info')}<span>Simulated purchase: no payment is taken. Cost is pro-rated to ${fmtDate(SUB.current.renews, 'short')}.</span></div>`,
          onOpen: m => { const upd = () => { const n = +$('[name=n]', m).value || 0; $('#sb-cost', m).innerHTML = `${n} seats × ${inr(cur.price)} × 4/12 months remaining = <b>${inr(Math.round(n * cur.price * 4 / 12))}</b>`; }; $('[name=n]', m).oninput = upd; upd(); },
          onOk: m => { const n = +formData(m).n; if (!n || n < 1) { toast('Enter the number of seats', 'bad'); return false; } S().subscriptionSeats = (S().subscriptionSeats || 0) + n; (S().subInvoices = S().subInvoices || []).unshift({ id: 'INV-2026-' + (130 + S().subInvoices.length), date: DB.school.today, period: `Add-on: ${n} seats`, amount: Math.round(n * cur.price * 4 / 12), status: 'Paid' }); State.save(); toast(`${n} seats added · new total ${(seats + n).toLocaleString('en-IN')}`); draw(); } });
        $$('[data-plan]', el).forEach(b => b.onclick = () => { const p = SUB.plans.find(x => x.id === b.dataset.plan); const diff = (p.price - cur.price) * seats; const lost = SUB.compare.filter(r => r.slice(1).includes(curId) && !r.slice(1).includes(p.id)).map(r => r[0]);
          modal({ title: (p.price > cur.price ? 'Upgrade' : 'Switch') + ' to ' + p.name, icon: 'wallet', okText: 'Confirm change', body: `<p class="muted">${esc(cur.name)} → <b>${esc(p.name)}</b> for ${seats.toLocaleString('en-IN')} seats.</p><p>Annual difference: <b class="${diff > 0 ? 'down' : 'up'}">${diff > 0 ? '+' : '−'}${inr(Math.abs(diff))}</b></p>${lost.length ? `<div class="callout warn">${icon('alert')}<span><b>You will lose:</b> ${esc(lost.join(', '))}</span></div>` : ''}`,
            onOk: () => { S().subPlan = p.id; State.save(); toast('Plan changed to ' + p.name + ' (simulated)'); draw(); } }); });
        $$('[data-pay]', el).forEach(b => b.onclick = () => { const inv = invoices.find(i => i.id === b.dataset.pay); confirmBox('Pay invoice ' + inv.id + '?', `${esc(inv.period)} · ${inr(inv.amount)}. Simulated: no payment is taken.`, 'Mark as paid', () => { inv.status = 'Paid'; if (!(S().subInvoices || []).includes(inv)) { S().subInvoices = (S().subInvoices || []).concat(); } State.save(); toast(inv.id + ' marked as paid'); draw(); }); });
        $$('[data-inv]', el).forEach(b => b.onclick = () => { const inv = invoices.find(i => i.id === b.dataset.inv); UI.download(inv.id + '.txt', `${DB.school.name}\nInvoice ${inv.id}\nDate: ${inv.date}\nDescription: ${inv.period}\nAmount: INR ${inv.amount}\nStatus: ${inv.status}\n\nDemo invoice generated by DynPro Campus POC.`); toast('Invoice downloaded'); });
      };
      draw();
    }
  });

  /* ============================ Demo Directory ============================ */
  const ROLE_META = {
    student: { name: 'Student', who: 'Aarav Sharma · Class VIII-A', icon: 'graduation', tint: 'indigo' },
    teacher: { name: 'Teacher', who: 'Ms. Priya Rao · Maths', icon: 'users', tint: 'teal' },
    parent: { name: 'Parent', who: 'Mr. Rajesh Sharma', icon: 'heart', tint: 'pink' },
    admin: { name: 'Campus Admin', who: 'Mr. Vikram Malhotra · Knowledge Park', icon: 'school', tint: 'amber' },
    group: { name: 'Group Admin', who: 'Dr. Ananth Bhat · all schools', icon: 'landmark', tint: 'indigo' },
    school: { name: 'School Admin', who: 'Ms. Revathi Shenoy · 3 campuses', icon: 'layers', tint: 'blue' },
    campus: { name: 'Campus Admin (second campus)', who: 'Ms. Shreya Kamath · Whitefield', icon: 'map', tint: 'amber', role: 'admin', user: 'A02' },
    principal: { name: 'Principal', who: 'Dr. Meera Iyer · Knowledge Park', icon: 'award', tint: 'violet' },
    counsellor: { name: 'Counsellor', who: 'Ms. Shalini Rao · Knowledge Park', icon: 'shield', tint: 'teal' },
    college: { name: 'School & College', who: 'Mrs. Anitha Rao · Lakeview PU College, or a parent', icon: 'inbox', tint: 'blue' },
    // Operations-staff desks: the person is looked up from the ERP data when the directory is drawn
    'ops-accounts': { name: 'Accounts desk', desk: 'accounts', icon: 'wallet', tint: 'indigo', role: 'ops' },
    'ops-hr': { name: 'HR & Admin desk', desk: 'hr', icon: 'briefcase', tint: 'teal', role: 'ops' },
    'ops-admissions': { name: 'Admissions desk', desk: 'admissions', icon: 'user', tint: 'pink', role: 'ops' },
    'ops-front': { name: 'Front office', desk: 'front', icon: 'school', tint: 'amber', role: 'ops' },
    'ops-transport': { name: 'Transport desk', desk: 'transport', icon: 'bus', tint: 'blue', role: 'ops' },
    'ops-hostel': { name: 'Hostel warden', desk: 'hostel', icon: 'bed', tint: 'violet', role: 'ops' },
    'ops-library': { name: 'Library desk', desk: 'library', icon: 'book', tint: 'teal', role: 'ops' },
    'ops-stores': { name: 'Stores & canteen', desk: 'stores', icon: 'package', tint: 'amber', role: 'ops' },
    'ops-health': { name: 'Infirmary', desk: 'health', icon: 'heart', tint: 'pink', role: 'ops' }
  };
  const meta = r => { const m = ROLE_META[r]; if (!m.desk) return m; const id = ERPDB.DESKS[m.desk].staff, p = ERPDB.staffById[id]; return Object.assign({}, m, { user: id, who: p.name + ' · ' + p.designation }); };
  const FEATURED = {
    student: [['wallet', 'My canteen wallet'], ['my-library', 'My library books'], ['practice:m10-qe-1', 'Practice: 4 question types + SmartScore', 'NEW'], ['placement', 'Adaptive placement test'], ['curriculum', 'Subject catalogue with mastery rings'], ['library:tb-s10', 'Textbook with video, 3D and AI explain'], ['learn3d:heart', '3D explorer · Human heart'], ['labs:titration', 'Lab · Acid–base titration'], ['labs:microscope', 'Lab · Microscope'], ['labs:pendulum', 'Lab · Pendulum'], ['reading', 'Reading with voice recording'], ['tutor', 'AI Tutor'], ['progress', 'My Progress'], ['gamification', 'Rewards & leaderboard'], ['whiteboard:WB1', 'Class board · live session'], ['help', 'Help Centre'], ['concern', 'Report a concern'], ['policies:privacy', 'Privacy notice (student view)']],
    teacher: [['my-hr', 'My pay, leave & cover duties'], ['events', 'Book a room or the AV hall'], ['lesson-builder', 'Lesson builder · drag & drop, AI, print'], ['class-analytics', 'Class analytics heatmap'], ['students:requests', 'Parent-access requests'], ['students:import', 'Google Classroom import'], ['assignments:new', 'Create assignment'], ['gradebook', 'Gradebook'], ['whiteboard', 'Whiteboard · draw, share, go live'], ['whiteboard:WB1', 'Live board · balancing equations'], ['support-desk', 'Parent & student tickets']],
    parent: [['fee-bill', 'One fee statement (tuition, bus, hostel, library)', 'NEW'], ['wallet', 'Canteen wallet & limits', 'NEW'], ['bus-tracking', 'Live bus tracking'], ['child-report', 'Child report (printable)'], ['messages:encourage', 'Send encouragement'], ['weekly-report', 'Weekly report'], ['help', 'Help Centre & FAQs'], ['support:new', 'Raise a request'], ['profile:privacy', 'Consent & privacy choices'], ['policies', 'Policies & acknowledgement']],
    admin: [['approvals', 'Approvals inbox', 'NEW'], ['student-360', 'Student 360°', 'NEW'], ['staff-360', 'Staff 360°', 'NEW'], ['enquiries', 'Admissions CRM', 'NEW'], ['exam-ops', 'Exam seating, hall tickets & moderation', 'NEW'], ['timetable-gen', 'Timetable generator', 'NEW'], ['events', 'Events calendar & room booking', 'NEW'], ['statutory', 'UDISE+, CBSE, 24Q & Tally', 'NEW'], ['erp-settings', 'ERP settings & CSV import', 'NEW'], ['front-office', 'Front office & gate'], ['health', 'Infirmary'], ['hr-lifecycle', 'Recruitment & lifecycle'], ['store-pos', 'Store & canteen'], ['alumni', 'Alumni'], ['operations', 'Operations overview'], ['payroll', 'Payroll run & payslips'], ['substitutions', 'Teacher substitutions'], ['transport', 'Live bus tracking'], ['accounts', 'Accounts & ledger'], ['hostel', 'Hostel rooms & gate passes'], ['inventory', 'Inventory & assets'], ['library-desk', 'Library issue & return'], ['subscriptions', 'Subscriptions'], ['curriculum-mapping', 'Curriculum mapping'], ['academic-setup:mapping', 'Teacher-to-class mapping'], ['timetable', 'Timetables'], ['compliance', 'Data & compliance overview'], ['consents', 'Consent register'], ['data-requests', 'Data requests'], ['incidents', 'Incidents & breaches'], ['disclosure', 'CBSE mandatory disclosure'], ['support-desk', 'Support desk'], ['support-desk:concerns', 'Safeguarding concerns'], ['policies:manage', 'Policy manager'], ['student:STU0801', 'Student record'], ['admissions', 'Admissions'], ['transfers', 'Transfers and withdrawals'], ['promotion', 'Promotion lists']],
    group: [['group-erp', 'Finance & HR across campuses', 'NEW'], ['schools', 'Schools'], ['schools:S1', 'Campuses of a school'], ['sis-reports:performance', 'Compare campuses'], ['sis-roles', 'Permissions matrix'], ['sis-users:grants', 'Sensitive access']],
    school: [['early-warning', 'Early warnings'], ['transfers', 'Transfers between schools'], ['sis-settings', 'School policies']],
    campus: [['students', 'Only this campus’s students'], ['attendance', 'Class register'], ['transfers', 'Incoming transfers']],
    principal: [['pr-attendance', 'Attendance today', 'NEW'], ['pr-timetable', 'Assign cover', 'NEW'], ['pr-exams', 'Approve date sheets', 'NEW'], ['pr-staff:leave', 'Staff leave requests', 'NEW'], ['pr-finance', 'Campus finance', 'NEW'], ['admissions', 'Decide applications'], ['transfers', 'Approve transfers'], ['concerns', 'Safeguarding cases']],
    counsellor: [['dashboard:referrals', 'New referrals'], ['dashboard:cases', 'Open cases'], ['concerns', 'Safeguarding cases'], ['hs-desk', 'Admissions desk']],
    college: [['hs-inbox', 'Applications inbox'], ['hs-courses', 'Courses and seats']],
    'ops-accounts': [['fee-bill', 'Collect fees on one statement', 'NEW'], ['approvals', 'Concession & refund approvals'], ['statutory:tally', 'Tally export']],
    'ops-hr': [['hr-lifecycle', 'Recruitment pipeline', 'NEW'], ['hr-lifecycle:exits', 'Exit & full-and-final'], ['approvals', 'Leave approvals']],
    'ops-admissions': [['enquiries', 'Admissions CRM board', 'NEW'], ['enquiries:list', 'Enquiry list & follow-ups']],
    'ops-front': [['front-office', 'Visitor check-in & badge', 'NEW'], ['front-office:pickups', 'Verified pick-ups'], ['front-office:late', 'Late arrivals']],
    'ops-transport': [['transport', 'Live bus map'], ['approvals', 'Route change requests']],
    'ops-hostel': [['hostel', 'Rooms & roll call'], ['approvals', 'Gate passes']],
    'ops-library': [['library-desk', 'Issue & return']],
    'ops-stores': [['store-pos', 'Point of sale & wallets', 'NEW'], ['inventory', 'Stock & purchase orders']],
    'ops-health': [['health', 'Infirmary visits', 'NEW'], ['health:records', 'Health records'], ['health:alerts', 'Medical alerts']]
  };
  const PORTALS = Object.keys(ROLE_META);
  function directoryHTML(inApp) {
    const total = PORTALS.reduce((n, r) => n + Nav.MENU[r].reduce((k, m) => k + (m.items ? m.items.length : 1), 0), 0);
    return `<p class="muted mb">${total} screens across ${PORTALS.length} portals. Click any screen to open it${inApp ? '; the demo switches role automatically when needed' : ' as that user'}.</p>
      <div class="dir-grid">${PORTALS.map(r => { const m = meta(r), q = m.role || r, u = m.user ? '||' + m.user : ''; return `<div class="card dir-role"><div class="row mb"><span class="li-ic tint-${m.tint}">${icon(m.icon, 'sm')}</span><div class="grow"><h3>${m.name} portal</h3><div class="subtle">${esc(m.who)}</div></div><button class="btn sm" data-dir="${q}|dashboard${u}">Open ${icon('arrow-right', 'sm')}</button></div>
        <div class="dir-feat">${FEATURED[r].map(f => `<button class="dir-link feat" data-dir="${q}|${f[0]}${u}">${icon('sparkles', 'sm')} ${esc(f[1])}</button>`).join('')}</div>
        ${Nav.MENU[r].map(g => g.items ? `<div class="dir-group"><div class="dir-gh">${icon(g.icon, 'sm')} ${esc(g.group)}</div>${g.items.map(i => `<button class="dir-link" data-dir="${q}|${i[0]}${u}">${esc(i[1])}</button>`).join('')}</div>` : '').join('')}
        <div class="dir-group"><div class="dir-gh">${icon('home', 'sm')} General</div>${Nav.MENU[r].filter(g => g.id).map(g => `<button class="dir-link" data-dir="${q}|${g.id}${u}">${esc(g.label)}</button>`).join('')}${r === 'student' ? `<button class="dir-link" data-dir="student|dashboard||${DB.demo.diya}">Diya (Class IV) · child-friendly view</button><button class="dir-link feat" data-dir="student|hs-move||${SIS.HS.demo.x}">${icon('graduation', 'sm')} Sara (Class X) · My Move</button><button class="dir-link feat" data-dir="student|hs-applications||${SIS.HS.demo.xii}">${icon('graduation', 'sm')} Arnav (Class XII, 18) · Agree to applications</button>` : ''}${r === 'college' ? [[DB.demo.parent, 'Aarav, Diya and Vihaan’s parent'], [DB.studentById[SIS.HS.demo.x].parentId, 'Sara’s parent'], [DB.studentById[SIS.HS.demo.xii].parentId, 'Arnav’s parent']].map(p => `<button class="dir-link feat" data-dir="parent|dashboard||${p[0]}|college">${icon('heart', 'sm')} ${p[1]} · apply or change</button>`).join('') : ''}</div></div>`; }).join('')}</div>`;
  }
  function wireDirectory(root, before) {
    $$('[data-dir]', root).forEach(b => b.onclick = () => {
      const [role, target, , user, door] = b.dataset.dir.split('|'); const [page, param] = target.split(':');
      before && before();
      const ses = S().session;
      const sameUser = ses && ses.role === role && (ses.door || '') === (door || '') && (!user || ses.userId === user) && (user || ses.userId === { student: DB.demo.aarav, teacher: 'T01', parent: 'P0001', admin: 'A01', group: 'U01', school: 'U02', principal: 'H01', counsellor: 'K01', college: 'CO1' }[role]);
      if (sameUser) Nav.go(page, param); else App.switchTo(role, page, param, user || undefined, door);
    });
  }
  Nav.register('directory', {
    title: 'Demo Directory',
    render(el) {
      el.innerHTML = pageHead('Demo Directory', 'Every screen in the platform, grouped by role. New features from this release are highlighted in purple.', `<button class="btn" id="dir-reset">${icon('refresh', 'sm')} Reset demo data</button>`) + directoryHTML(true);
      wireDirectory(el);
      $('#dir-reset', el).onclick = () => Nav.go('profile', 'demo');
    }
  });
  window.CurriculumMap = { coverage(grade, sub) { const los = outcomesFor(grade, sub), l = DB.allSkills(grade, sub).map((k, i) => mapState(k, los, i)); return { skills: l.length, mapped: l.filter(x => x.ncert && x.lo).length }; } };
  window.Directory = {
    modal() { modal({ title: 'Demo directory', icon: 'map', size: 'xl', foot: '<button class="btn primary" data-close>Close</button>', body: directoryHTML(false), onOpen: (m, close) => wireDirectory(m, close) }); }
  };

  window.Plus = { encourageBanner, studentExtras, classOverview, parentRequests: renderRequests, parentExtras, adminKpis, adminCharts, progressExtras, teacherStudentButtons, wireTeacherStudents, encourage, recommended, activity };
})();
