/* =========================================================================
   AI Tutor (simulated): concept explanations, hints, generated practice
   questions and personalised recommendations from predefined responses.
   Available as a slide-in panel on learning screens and as a full page.
   No AI service is called: every answer is composed locally from DB.tutor.
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, toast, pageHead } = UI;
  const S = () => State.get();
  const KB = () => DB.tutor;

  /* ---------------- response engine ---------------- */
  function findConcept(text) {
    const t = (text || '').toLowerCase();
    let best = null, bestLen = 0;
    KB().concepts.forEach(c => c.keys.forEach(k => { if (t.includes(k) && k.length > bestLen) { best = c; bestLen = k.length; } }));
    return best;
  }
  function skillFromText(text) {
    const st = App.student(); const t = (text || '').toLowerCase();
    const grades = [st ? st.grade : 'VIII', 'VIII', 'X', 'VI', 'III', 'IV'];
    for (const g of grades) for (const sub of DB.gradeSubjects(g)) {
      const k = DB.allSkills(g, sub).find(x => x.detailed && t.split(/\W+/).filter(w => w.length > 4).some(w => (x.name + ' ' + x.chapter).toLowerCase().includes(w)));
      if (k) return k;
    }
    return null;
  }
  function explain(ctx, simple) {
    const base = ctx.skill ? ctx.skill.name + ' ' + ctx.skill.chapter : ctx.text || '';
    const c = findConcept(base) || findConcept(ctx.text || '');
    if (!c) {
      const name = ctx.skill ? ctx.skill.name : 'this topic';
      return `<p><b>${esc(name)}</b> builds on what you already know. Here is a way to approach it:</p><ol><li>Read the key definition in your textbook chapter${ctx.skill ? ` (<i>${esc(ctx.skill.chapter)}</i>)` : ''}.</li><li>Look at one worked example and say each step out loud.</li><li>Try two easy questions, then one harder one.</li></ol><p class="subtle">${esc(KB().tips[(name.length) % KB().tips.length])}</p>`;
    }
    if (simple) return `<p><b>Super simple version 🧒</b></p><p>${esc(c.analogy)}</p><p>${esc(c.example)}</p>`;
    return `<p><b>${esc(c.title)}</b></p><p>${esc(c.explain)}</p><div class="tutor-ex"><b>Example:</b> ${esc(c.example)}</div><p class="subtle">💡 ${esc(c.analogy)}</p>`;
  }
  function hint(ctx) {
    const q = ctx.question;
    if (!q) return `<p>Open a question first and I will give you a hint without giving away the answer.</p>`;
    const first = q.steps && q.steps[0];
    return `<p>Let's think about it together, without giving away the answer.</p>${q.hint ? `<p>🔎 <b>Hint:</b> ${esc(q.hint)}</p>` : ''}${first ? `<p>👣 <b>Try this first:</b> ${esc(first)}</p>` : ''}<p class="subtle">${esc(KB().tips[q.q.length % KB().tips.length])}</p>`;
  }
  function paragraph(ctx) {
    const txt = (ctx.text || '').replace(/\s+/g, ' ').trim();
    const sentences = txt.split(/(?<=[.!?])\s+/).filter(Boolean);
    const terms = (ctx.terms || []).slice(0, 4);
    const c = findConcept(txt);
    return `<p><b>In simple words:</b> ${esc(sentences.slice(0, 2).join(' ').slice(0, 260))}${sentences.length > 2 ? '…' : ''}</p>${terms.length ? `<p><b>Key words to remember:</b></p><ul>${terms.map(t => { const s = sentences.find(x => x.toLowerCase().includes(t.toLowerCase())); return `<li><b>${esc(t)}</b>${s ? ': ' + esc(s.slice(0, 150)) : ''}</li>`; }).join('')}</ul>` : ''}${c ? `<p>💡 ${esc(c.analogy)}</p><div class="tutor-ex"><b>Example:</b> ${esc(c.example)}</div>` : ''}<p class="subtle">Want to check your understanding? Ask me to generate practice questions.</p>`;
  }
  function recommend() {
    const st = App.student();
    if (!st) return '<p>Recommendations are personalised for students.</p>';
    const skills = DB.gradeSubjects(st.grade).flatMap(s => DB.allSkills(st.grade, s));
    const weak = skills.filter(k => { const v = App.skillScore(k.id, st); return v > 0 && v < 75; }).sort((a, b) => App.skillScore(a.id, st) - App.skillScore(b.id, st)).slice(0, 3);
    const fresh = skills.filter(k => App.skillScore(k.id, st) === 0 && k.detailed).slice(0, 2);
    const row = (k, why) => `<button class="tutor-rec" data-go="practice:${k.id}">${UI.mring(App.skillScore(k.id, st), null, 34)}<span class="grow"><b>${esc(k.name)}</b><small>${k.code} · ${esc(why)}</small></span>${icon('chevron-right', 'sm')}</button>`;
    return `<p>Based on your SmartScores and recent practice, here is your personalised plan for this week, ${esc(App.firstName(st.name))}:</p>${weak.map(k => row(k, 'Strengthen: SmartScore ' + App.skillScore(k.id, st))).join('')}${fresh.map(k => row(k, 'New skill to start')).join('')}<p class="subtle">Aim for 20 minutes a day. Short, regular practice beats one long session.</p>`;
  }
  function generate(ctx) {
    const skill = ctx.skill || skillFromText(ctx.text) || DB.findSkill('m8-rn-1');
    const qs = DB.questionsFor(skill, 6).slice(0, 3);
    const H = UI.practiceHelpers;
    return { skill, html: `<p>Here are 3 fresh practice questions on <b>${esc(skill.name)}</b> ${UI.ncertTag(skill)}:</p>${qs.map((q, i) => {
      const t = H.qType(q);
      const body = (t === 'mcq' || t === 'tf') ? `<div class="tq-opts">${q.options.map((o, j) => `<button class="tq-opt" data-j="${j}">${esc(o)}</button>`).join('')}</div>` : `<div class="row" style="gap:6px"><input class="input sm tq-in" placeholder="${t === 'num' ? 'Number' : 'Your answer'}"><button class="btn sm tq-check">Check</button></div>`;
      return `<div class="tq" data-tq="${i}"><div class="tq-h">Q${i + 1} · ${H.TYPE_LABEL[t]}</div><div class="tq-q">${esc(q.q)}</div>${body}<div class="tq-fb"></div></div>`;
    }).join('')}<button class="btn sm primary" data-go="practice:${skill.id}">${icon('target', 'sm')} Practise this skill with SmartScore</button>`, qs };
  }

  /* ---------------- chat UI (used by panel and page) ---------------- */
  function chat(host, ctx, opts) {
    opts = opts || {};
    const st = App.student();
    const ctxLabel = ctx.skill ? `${ctx.skill.code} · ${ctx.skill.name}` : ctx.text ? 'Selected paragraph' : 'General help';
    host.innerHTML = `<div class="tutor-ctx">${icon('target', 'sm')} <span>Context: <b>${esc(ctxLabel)}</b></span></div>
      <div class="tutor-msgs" id="t-msgs" aria-live="polite"></div>
      <div class="tutor-chips">${[['explain', 'Explain this concept'], ['simple', 'Explain more simply'], ['hint', 'Give me a hint'], ['practice', 'Generate practice questions'], ['recommend', 'What should I learn next?']].map(c => `<button class="chip" data-a="${c[0]}">${c[1]}</button>`).join('')}</div>
      <form class="tutor-input" id="t-form"><input class="input" id="t-in" placeholder="Ask about any topic, e.g. “What is a rational number?”" autocomplete="off" aria-label="Ask the AI tutor"><button class="btn primary" aria-label="Send">${icon('send', 'sm')}</button></form>
      <div class="tutor-note">${icon('info', 'sm')} Simulated AI tutor: answers are prepared demo content, not a live AI model.</div>`;
    const msgs = $('#t-msgs', host);
    function add(who, html) {
      const d = document.createElement('div'); d.className = 'tmsg ' + who;
      d.innerHTML = who === 'bot' ? `<span class="tbot">${icon('sparkles', 'sm')}</span><div class="tb">${html}</div>` : `<div class="tb">${esc(html)}</div>`;
      msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; return d;
    }
    function reply(html, after) {
      const d = add('bot', '<span class="typing"><i></i><i></i><i></i></span>');
      setTimeout(() => { $('.tb', d).innerHTML = html; msgs.scrollTop = msgs.scrollHeight; if (after) after(d); }, 550);
    }
    function wireQuiz(d, qs) {
      const H = UI.practiceHelpers;
      $$('[data-tq]', d).forEach(card => {
        const q = qs[+card.dataset.tq]; const fb = $('.tq-fb', card);
        const show = ok => { fb.innerHTML = ok ? `<span class="up">✔ Correct!</span> ${esc(q.explain || '')}` : `<span class="down">✗ Not quite.</span> Answer: <b>${esc(H.answerText(q))}</b>. ${esc(q.explain || '')}`; S().tutorLog.push({ q: q.q, ok, date: DB.school.today }); State.save(); };
        $$('.tq-opt', card).forEach(b => b.onclick = () => { $$('.tq-opt', card).forEach(x => { x.disabled = true; if (+x.dataset.j === q.answer) x.classList.add('ok'); }); if (+b.dataset.j !== q.answer) b.classList.add('bad'); show(+b.dataset.j === q.answer); });
        const chk = $('.tq-check', card); if (chk) chk.onclick = () => { const v = $('.tq-in', card).value; if (!v.trim()) return; chk.disabled = true; show(H.isCorrect(q, null, v)); };
      });
    }
    function act(a, label) {
      add('me', label);
      if (a === 'explain') reply(ctx.text && !ctx.skill ? paragraph(ctx) : explain(ctx));
      else if (a === 'simple') reply(explain(ctx, true));
      else if (a === 'hint') reply(hint(ctx));
      else if (a === 'recommend') reply(recommend());
      else if (a === 'practice') { const g = generate(ctx); reply(g.html, d => wireQuiz(d, g.qs)); }
    }
    function ask(text) {
      add('me', text);
      const t = text.toLowerCase();
      if (/hint|stuck|help me (with|on) (this|the) question/.test(t)) return reply(hint(ctx));
      if (/practi[cs]e|quiz|question/.test(t)) { const g = generate(Object.assign({}, ctx, { skill: skillFromText(text) || ctx.skill, text })); return reply(g.html, d => wireQuiz(d, g.qs)); }
      if (/next|recommend|what should|weak|improve/.test(t)) return reply(recommend());
      const c = findConcept(t);
      if (c) return reply(`<p><b>${esc(c.title)}</b></p><p>${esc(c.explain)}</p><div class="tutor-ex"><b>Example:</b> ${esc(c.example)}</div><p class="subtle">💡 ${esc(c.analogy)}</p>`);
      if (/^(hi|hello|hey|namaste)\b/.test(t)) return reply(`<p>Hello${st ? ' ' + esc(App.firstName(st.name)) : ''}! 👋 I can explain concepts, give hints, create practice questions and suggest what to learn next. What would you like to do?</p>`);
      reply(`<p>I don't have a prepared answer for that in this demo yet. Try asking about topics such as <i>rational numbers, fractions, the cell, acids and bases, Ohm's law, the heart, quadratic equations</i>, or use the quick actions below.</p>`);
    }
    $$('[data-a]', host).forEach(b => b.onclick = () => act(b.dataset.a, b.textContent));
    $('#t-form', host).onsubmit = e => { e.preventDefault(); const v = $('#t-in', host).value.trim(); if (!v) return; $('#t-in', host).value = ''; ask(v); };
    add('bot', `<p>Hi${st && App.role === 'student' ? ' ' + esc(App.firstName(st.name)) : ''}! I'm your AI learning tutor ✨. ${ctx.skill ? `We're looking at <b>${esc(ctx.skill.name)}</b>.` : ctx.text ? 'I can explain the paragraph you selected.' : 'Ask me anything about your subjects.'}</p>`);
    if (opts.mode === 'explain' && ctx.text && !ctx.skill) act('explain', 'Explain this paragraph');
    else if (opts.mode === 'explain') act('explain', 'Explain this concept');
    else if (opts.mode === 'hint') act('hint', 'Give me a hint');
    else if (opts.mode === 'practice') act('practice', 'Generate practice questions');
    else if (opts.mode === 'recommend') act('recommend', 'What should I learn next?');
  }

  /* ---------------- slide-in panel ---------------- */
  function open(ctx) {
    ctx = ctx || {};
    $$('.tutor-panel').forEach(p => p.remove());
    const p = document.createElement('aside');
    p.className = 'tutor-panel'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'AI Tutor');
    p.innerHTML = `<div class="tutor-head"><span class="tbot lg">${icon('sparkles')}</span><div class="grow"><b>AI Tutor</b><div class="subtle">Explanations · hints · practice · next steps</div></div><button class="icon-btn" id="tp-close" aria-label="Close tutor">${icon('x')}</button></div><div class="tutor-body"></div>`;
    document.body.appendChild(p);
    requestAnimationFrame(() => p.classList.add('open'));
    const close = () => { p.classList.remove('open'); setTimeout(() => p.remove(), 250); document.removeEventListener('keydown', onKey); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    $('#tp-close', p).onclick = close;
    p.addEventListener('click', e => { if (e.target.closest('[data-go]')) close(); });
    chat($('.tutor-body', p), ctx, { mode: ctx.mode });
    setTimeout(() => { const i = $('#t-in', p); if (i) i.focus(); }, 300);
    return { close };
  }
  window.Tutor = { open };

  /* ---------------- floating button on learning screens ---------------- */
  const FAB_PAGES = ['practice', 'library', 'reading', 'learn3d', 'labs', 'lesson-builder', 'curriculum'];
  function syncFab() {
    const s = S().session; const page = Nav.parse().page;
    let fab = $('.tutor-fab');
    const show = s && (s.role === 'student' || s.role === 'teacher') && FAB_PAGES.includes(page) && $('.app');
    if (!show) { if (fab) fab.remove(); return; }
    if (!fab) { fab = document.createElement('button'); fab.className = 'tutor-fab'; fab.innerHTML = `${icon('sparkles')}<span>Ask AI Tutor</span>`; fab.setAttribute('aria-label', 'Open AI Tutor'); document.body.appendChild(fab); }
    fab.onclick = () => { const { page: pg, param } = Nav.parse(); const skill = pg === 'practice' && param ? DB.findSkill(param) : null; open({ skill }); };
  }
  window.addEventListener('hashchange', () => setTimeout(syncFab, 0));
  document.addEventListener('DOMContentLoaded', () => setTimeout(syncFab, 50));
  const _route = Nav.route; Nav.route = function () { const r = _route.apply(this, arguments); setTimeout(syncFab, 0); return r; };

  /* ---------------- full page (student) ---------------- */
  Nav.register('tutor', {
    title: 'AI Tutor',
    render(el, param) {
      const st = App.student();
      const skills = DB.gradeSubjects(st.grade).flatMap(s => DB.allSkills(st.grade, s)).filter(k => k.detailed);
      let skill = param ? DB.findSkill(param) : null;
      el.innerHTML = pageHead(App.isKid() ? '✨ My Learning Buddy' : 'AI Tutor', 'Get concept explanations, hints, extra practice and a personalised plan. This is a simulated tutor using prepared demo responses.') + `
        <div class="grid" style="grid-template-columns:minmax(0,1fr) 300px;align-items:start" id="tutor-grid">
          <div class="card tutor-page"><div id="tutor-chat" class="tutor-body"></div></div>
          <div class="col">
            <div class="card"><div class="li-title" style="margin-bottom:8px">Focus skill</div><select class="select sm" id="tp-skill"><option value="">General help</option>${UI.opts(skills.map(k => [k.id, k.code + ' · ' + k.name]), skill ? skill.id : '')}</select><p class="subtle" style="margin:8px 0 0">The tutor tailors explanations, hints and generated questions to this skill.</p></div>
            <div class="card"><div class="li-title" style="margin-bottom:8px">Popular topics</div><div class="tag-row">${KB().concepts.slice(0, 12).map(c => `<button class="chip" data-topic="${esc(c.keys[0])}">${esc(c.title)}</button>`).join('')}</div></div>
            <div class="card"><div class="li-title" style="margin-bottom:6px">Your tutor activity</div><div class="readout" style="grid-template-columns:1fr 1fr"><div><span>Questions tried</span><b>${S().tutorLog.length}</b></div><div><span>Correct</span><b>${S().tutorLog.filter(x => x.ok).length}</b></div></div></div>
          </div>
        </div>`;
      const host = $('#tutor-chat', el);
      const start = mode => chat(host, { skill }, { mode });
      start(skill ? 'explain' : 'recommend');
      $('#tp-skill', el).onchange = e => { skill = e.target.value ? DB.findSkill(e.target.value) : null; start(skill ? 'explain' : null); };
      $$('[data-topic]', el).forEach(b => b.onclick = () => { const i = $('#t-in', host); i.value = 'Explain ' + b.dataset.topic; $('#t-form', host).requestSubmit(); });
    }
  });
})();
