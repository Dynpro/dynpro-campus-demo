/* =========================================================================
   Lesson Builder: compose lessons from reusable drag-and-drop blocks
   (text, image, video, 3D model, virtual lab, question / question set),
   generate a draft with AI (simulated), preview, save, publish, print
   lessons and worksheets, and present in classroom projection mode.
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, modal, toast, opts, formData, pageHead, confirmBox, uid } = UI;
  const S = () => State.get();

  const svgURI = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  const GALLERY = [
    ['Number line', svgURI('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 160"><rect width="600" height="160" rx="16" fill="#EEF2FF"/><path d="M30 80h540" stroke="#334155" stroke-width="3"/>' + [-3, -2, -1, 0, 1, 2, 3].map((n, i) => `<path d="M${60 + i * 80} 70v20" stroke="#334155" stroke-width="3"/><text x="${60 + i * 80}" y="118" font-family="Segoe UI,sans-serif" font-size="20" text-anchor="middle" fill="#334155">${n}</text>`).join('') + '<circle cx="340" cy="80" r="9" fill="#DB2777"/><text x="340" y="56" font-family="Segoe UI,sans-serif" font-size="18" text-anchor="middle" fill="#DB2777" font-weight="700">1/2</text></svg>')],
    ['Fractions', svgURI('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 200"><rect width="600" height="200" rx="16" fill="#FFF7ED"/><circle cx="150" cy="100" r="70" fill="#FED7AA" stroke="#C2410C" stroke-width="3"/><path d="M150 100V30A70 70 0 0 1 220 100Z" fill="#F97316"/><path d="M80 100h140M150 30v140" stroke="#C2410C" stroke-width="3"/><rect x="320" y="60" width="220" height="80" fill="#BFDBFE" stroke="#1D4ED8" stroke-width="3"/><rect x="320" y="60" width="110" height="80" fill="#3B82F6"/><path d="M430 60v80" stroke="#1D4ED8" stroke-width="3"/><text x="150" y="192" font-family="Segoe UI" font-size="18" text-anchor="middle">1/4</text><text x="430" y="170" font-family="Segoe UI" font-size="18" text-anchor="middle">1/2</text></svg>')],
    ['Bar graph', svgURI('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 220"><rect width="600" height="220" rx="16" fill="#F8FAFC"/><path d="M60 190h500M60 30v160" stroke="#94A3B8" stroke-width="2"/>' + [90, 140, 70, 120, 160].map((h, i) => `<rect x="${100 + i * 90}" y="${190 - h}" width="48" height="${h}" rx="5" fill="#4F46E5"/>`).join('') + '</svg>')],
    ['Plant cell', svgURI('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 260"><rect x="40" y="20" width="520" height="220" rx="40" fill="#DCFCE7" stroke="#15803D" stroke-width="8"/><ellipse cx="340" cy="130" rx="130" ry="70" fill="#BFDBFE"/><circle cx="140" cy="100" r="42" fill="#C4B5FD"/><circle cx="134" cy="96" r="14" fill="#6D28D9"/>' + [[120, 190], [220, 200], [470, 70], [480, 190]].map(p => `<ellipse cx="${p[0]}" cy="${p[1]}" rx="22" ry="11" fill="#16A34A"/>`).join('') + '</svg>')],
    ['Circuit', svgURI('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 220"><rect width="600" height="220" rx="16" fill="#FFFBEB"/><rect x="100" y="40" width="400" height="140" fill="none" stroke="#F59E0B" stroke-width="5"/><path d="M90 100h20M84 120h32" stroke="#0F172A" stroke-width="5"/><path d="M500 80l-14 7 28 14-28 14 28 14-14 7" fill="none" stroke="#0F172A" stroke-width="4"/><circle cx="300" cy="180" r="22" fill="#FDE047" stroke="#475569" stroke-width="3"/></svg>')]
  ];
  const MODELS3D = [['heart', '🫀 Human heart'], ['solar', '🪐 Solar system'], ['cell', '🌿 Plant cell'], ['atom', '⚛️ Atom (Bohr model)']];
  const LABS = [['ohm', '⚡ Ohm\'s law circuit'], ['titration', '🧪 Acid–base titration'], ['microscope', '🔬 Microscope'], ['pendulum', '🕰️ Simple pendulum']];
  const qsetSkills = () => [['VIII', 'math'], ['VIII', 'science'], ['VIII', 'english'], ['X', 'math'], ['X', 'science'], ['X', 'english'], ['VI', 'math'], ['VI', 'science'], ['VI', 'english'], ['III', 'math'], ['III', 'evs'], ['III', 'english']].flatMap(([g, s]) => DB.allSkills(g, s).filter(k => k.detailed));

  const TEMPLATES = {
    rational: { title: 'Introduction to Rational Numbers', subject: 'math', classId: 'VIII-A', duration: 40, sections: [
      { type: 'heading', text: 'What are rational numbers?' },
      { type: 'text', text: 'A rational number is any number that can be written in the form p/q, where p and q are integers and q ≠ 0. Integers, fractions and terminating or repeating decimals are all rational numbers.' },
      { type: 'image', src: GALLERY[0][1], caption: 'Rational numbers can be placed on the number line' },
      { type: 'callout', text: 'Remember: every integer is a rational number because it can be written with denominator 1.' },
      { type: 'video', url: '', caption: 'Concept video: rational numbers on the number line (6 min)' },
      { type: 'question', q: 'Which of the following is NOT a rational number?', options: ['−3/7', '0', '√2', '5'], answer: 2, explain: '√2 cannot be expressed as p/q, so it is irrational.' },
      { type: 'qset', skill: 'm8-rn-1', count: 4 }
    ] },
    cells: { title: 'Plant Cells vs Animal Cells', subject: 'science', classId: 'VIII-A', duration: 35, sections: [
      { type: 'heading', text: 'Comparing plant and animal cells' },
      { type: 'text', text: 'Both plant and animal cells have a nucleus, cytoplasm and cell membrane. Plant cells additionally have a cell wall, chloroplasts and a large central vacuole.' },
      { type: 'model3d', model: 'cell', caption: 'Explore the plant cell: click each organelle' },
      { type: 'lab', lab: 'microscope', text: 'Observe onion peel and cheek cells under the microscope. Record which structures you can see in each.' },
      { type: 'question', q: 'Which structure is found only in plant cells?', options: ['Nucleus', 'Cell wall', 'Mitochondria', 'Cell membrane'], answer: 1, explain: 'The cellulose cell wall is unique to plant cells.' }
    ] },
    blank: { title: 'Untitled lesson', subject: 'math', classId: 'VIII-A', duration: 40, sections: [{ type: 'heading', text: 'Lesson heading' }, { type: 'text', text: '' }] }
  };

  /* ---------- "Generate with AI" presets (simulated: predefined content per topic) ---------- */
  const AI_TOPICS = {
    rational: { label: 'Rational Numbers · Maths VIII', subject: 'math', cls: 'VIII-A', build: () => TEMPLATES.rational.sections },
    heart: { label: 'The Human Heart & Double Circulation · Science X', subject: 'science', cls: 'X-A', build: () => [
      { type: 'heading', text: 'How does the heart pump blood?' },
      { type: 'text', text: 'The human heart is a muscular organ with four chambers. The right side receives deoxygenated blood from the body and pumps it to the lungs. The left side receives oxygen-rich blood from the lungs and pumps it to the whole body through the aorta.' },
      { type: 'model3d', model: 'heart', caption: 'Rotate the heart and click each chamber' },
      { type: 'callout', text: 'Double circulation: blood passes through the heart twice in one complete cycle, keeping oxygenated and deoxygenated blood separate.' },
      { type: 'video', url: '', caption: 'Animation: the cardiac cycle (5 min)' },
      { type: 'qset', skill: 's10-lp-1', count: 4 }] },
    ohm: { label: 'Ohm\'s Law · Science X', subject: 'science', cls: 'X-A', build: () => [
      { type: 'heading', text: 'Ohm\'s Law: V = I × R' },
      { type: 'text', text: 'At constant temperature, the current through a conductor is directly proportional to the potential difference across its ends. The constant of proportionality is the resistance R, measured in ohms (Ω).' },
      { type: 'image', src: GALLERY[4][1], caption: 'A simple circuit with a cell, resistor and bulb' },
      { type: 'lab', lab: 'ohm', text: 'Keep R fixed at 10 Ω. Record I for V = 2, 4, 6 and 8 V, then plot the V–I graph.' },
      { type: 'qset', skill: 's10-el-1', count: 4 }] },
    acids: { label: 'Acids, Bases & Titration · Science X', subject: 'science', cls: 'X-A', build: () => [
      { type: 'heading', text: 'Neutralisation and titration' },
      { type: 'text', text: 'When an acid reacts with a base, a salt and water are formed. In a titration we add a base of known concentration from a burette to an acid until the indicator changes colour at the end point.' },
      { type: 'callout', text: 'M₁V₁ = M₂V₂ lets you find an unknown concentration from the titre volume.' },
      { type: 'lab', lab: 'titration', text: 'Titrate 20 mL of the unknown HCl sample with 0.1 M NaOH using phenolphthalein. Repeat for concordant readings.' },
      { type: 'qset', skill: 's10-ab-1', count: 4 }] },
    cells: { label: 'Plant & Animal Cells · Science VIII', subject: 'science', cls: 'VIII-A', build: () => TEMPLATES.cells.sections },
    fractions: { label: 'Equivalent Fractions · Maths VI', subject: 'math', cls: 'VI-A', build: () => [
      { type: 'heading', text: 'Equivalent fractions' },
      { type: 'text', text: 'Fractions that name the same amount are called equivalent fractions. Multiply or divide the numerator and denominator by the same non-zero number to make an equivalent fraction: 1/2 = 2/4 = 4/8.' },
      { type: 'image', src: GALLERY[1][1], caption: 'Different shapes, same amount' },
      { type: 'callout', text: 'To simplify a fraction, divide both parts by their HCF.' },
      { type: 'qset', skill: 'm6-fr-1', count: 4 }] },
    quadratic: { label: 'Quadratic Equations · Maths X', subject: 'math', cls: 'X-A', build: () => [
      { type: 'heading', text: 'Solving quadratic equations by factorisation' },
      { type: 'text', text: 'Write the equation as ax² + bx + c = 0. Split the middle term into two terms whose product is ac and whose sum is b, factorise, and set each factor to zero.' },
      { type: 'callout', text: 'The discriminant D = b² − 4ac tells you whether the roots are real and distinct (D > 0), equal (D = 0) or not real (D < 0).' },
      { type: 'video', url: '', caption: 'Worked examples: splitting the middle term (7 min)' },
      { type: 'qset', skill: 'm10-qe-1', count: 4 }] },
    solar: { label: 'Our Solar System · Science VI', subject: 'science', cls: 'VI-A', build: () => [
      { type: 'heading', text: 'The Sun and its family' },
      { type: 'text', text: 'Eight planets move around the Sun in fixed paths called orbits. Mercury, Venus, Earth and Mars are rocky inner planets; Jupiter, Saturn, Uranus and Neptune are giant outer planets.' },
      { type: 'model3d', model: 'solar', caption: 'Explore the planets: click one to learn about it' },
      { type: 'question', q: 'Which is the largest planet in our solar system?', options: ['Earth', 'Jupiter', 'Saturn', 'Neptune'], answer: 1, explain: 'Jupiter is more than 11 times wider than Earth.' }] },
    plants: { label: 'Parts of a Plant · EVS III', subject: 'evs', cls: 'III-A', build: () => [
      { type: 'heading', text: 'Meet the plant 🌱' },
      { type: 'text', text: 'Every plant has roots, a stem and leaves. Roots drink water from the soil, the stem carries it up, and the leaves make food using sunlight.' },
      { type: 'image', src: GALLERY[3][1], caption: 'Inside a leaf: tiny green cells make food' },
      { type: 'qset', skill: 'evs3-pf-1', count: 3 }] }
  };

  const clone = o => JSON.parse(JSON.stringify(o));
  const BLOCKS = [['heading', 'heading', 'Heading'], ['text', 'type', 'Text'], ['image', 'image', 'Image'], ['video', 'video', 'Video'], ['model3d', 'cube', '3D Model'], ['lab', 'flask', 'Virtual Lab'], ['question', 'help', 'Question'], ['qset', 'list', 'Question Set'], ['callout', 'bulb', 'Key point'], ['whiteboard', 'pen', 'Whiteboard']];
  const blockMeta = t => BLOCKS.find(b => b[0] === t) || BLOCKS[1];
  const BLANK = { heading: { text: 'New section' }, text: { text: '' }, image: { src: GALLERY[2][1], caption: '' }, video: { url: '', caption: 'Concept video' }, model3d: { model: 'heart', caption: '' }, lab: { lab: 'ohm', text: 'Follow the procedure and record your observations.' }, question: { q: '', options: ['', '', '', ''], answer: 0, explain: '' }, qset: { skill: 'm8-rn-1', count: 4 }, callout: { text: '' }, whiteboard: { board: 'WB1', caption: '' } };

  function ytEmbed(url) { const m = /(?:youtu\.be\/|v=|embed\/)([\w-]{11})/.exec(url || ''); return m ? 'https://www.youtube.com/embed/' + m[1] : null; }
  function qsetQuestions(s) { const k = DB.findSkill(s.skill); if (!k) return { k: null, qs: [] }; const list = (DB.QSETS[k.id] || DB.questionsFor(k, 6)).slice(0, s.count || 4); return { k, qs: list }; }
  function renderSection(s, i, interactive) {
    switch (s.type) {
      case 'heading': return `<h2>${esc(s.text || 'Heading')}</h2>`;
      case 'text': return `<p style="font-size:15.5px;line-height:1.75;white-space:pre-wrap">${esc(s.text || '')}</p>`;
      case 'callout': return `<div class="callout warn">${icon('bulb')}<div><b>Key point:</b> ${esc(s.text || '')}</div></div>`;
      case 'whiteboard': { const wb = window.Whiteboard && Whiteboard.board(s.board); if (!wb) return '<div class="empty">Choose a whiteboard</div>'; return `<figure class="figure"><img class="lb-img" src="${Whiteboard.thumb(wb.id, true)}" alt="${esc(wb.title)}" style="margin:0 auto;border:1px solid var(--border)"><figcaption>${icon('pen', 'sm')} ${esc(s.caption || wb.title)}${interactive ? ` · <button class="link" data-go="whiteboard:${esc(wb.id)}" data-close>Open board</button>` : ''}</figcaption></figure>`; }
      case 'image': return s.src ? `<figure class="figure"><img class="lb-img" src="${s.src}" alt="${esc(s.caption || '')}" style="margin:0 auto"><figcaption>${esc(s.caption || '')}</figcaption></figure>` : '<div class="empty">No image selected</div>';
      case 'video': { const yt = interactive && ytEmbed(s.url); return yt ? `<div style="aspect-ratio:16/9"><iframe src="${yt}" style="width:100%;height:100%;border:0;border-radius:12px" allowfullscreen title="${esc(s.caption || 'Video')}"></iframe></div><p class="subtle">${esc(s.caption || '')}</p>` : s.url && interactive ? `<video src="${esc(s.url)}" controls style="width:100%;border-radius:12px"></video><p class="subtle">${esc(s.caption || '')}</p>` : `<div class="video-ph"><div class="play">${icon('play', 'lg')}</div><div style="position:absolute;bottom:14px;left:16px;font-weight:600">${esc(s.caption || 'Video')}</div></div>`; }
      case 'model3d': { const m = MODELS3D.find(x => x[0] === s.model) || MODELS3D[0]; return interactive ? `<div class="lb-3d" data-3d="${esc(s.model)}"></div><p class="subtle">${icon('cube', 'sm')} ${esc(s.caption || m[1])}</p>` : `<div class="block-ph tint-3d"><span>${m[1].split(' ')[0]}</span><div><b>3D model: ${esc(m[1].slice(3))}</b><small>${esc(s.caption || 'Interactive: rotate, zoom and select parts')}</small></div></div>`; }
      case 'lab': { const l = LABS.find(x => x[0] === s.lab) || LABS[0]; return `<div class="block-ph tint-lab"><span>${l[1].split(' ')[0]}</span><div class="grow"><b>Virtual lab: ${esc(l[1].slice(3))}</b><small>${esc(s.text || '')}</small></div>${interactive ? `<button class="btn sm primary" data-go="labs:${esc(s.lab)}" data-close>${icon('flask', 'sm')} Open lab</button>` : ''}</div>`; }
      case 'question': return `<div class="card" style="background:var(--surface-2)"><div class="q-num">Check your understanding</div><div class="li-title" style="font-size:16px;margin:6px 0 12px">${esc(s.q || '')}</div><div class="col" style="gap:8px">${(s.options || []).map((o, j) => `<button class="opt" ${interactive ? `data-pq="${i}" data-po="${j}"` : 'disabled'}><span class="ol">${'ABCD'[j]}</span>${esc(o)}</button>`).join('')}</div><div data-pfb="${i}" class="mt"></div></div>`;
      case 'qset': {
        const { k, qs } = qsetQuestions(s); const H = UI.practiceHelpers;
        if (!k) return '<div class="empty">Choose a skill for this question set</div>';
        return `<div class="card qset" style="background:var(--surface-2)"><div class="row between"><div class="q-num">Question set · ${esc(k.code)} ${esc(k.name)}</div>${UI.ncertTag(k)}</div>${qs.map((q, j) => { const t = H.qType(q); return `<div class="qs-item" data-qs="${i}-${j}"><div class="li-title" style="margin:10px 0 6px">${j + 1}. ${esc(q.q)} <span class="badge">${H.TYPE_LABEL[t]}</span></div>${interactive ? ((t === 'mcq' || t === 'tf') ? `<div class="tq-opts">${q.options.map((o, n) => `<button class="tq-opt" data-n="${n}">${esc(o)}</button>`).join('')}</div>` : `<div class="row" style="gap:6px;max-width:360px"><input class="input sm tq-in" placeholder="Your answer"><button class="btn sm tq-check">Check</button></div>`) + '<div class="tq-fb"></div>' : ''}</div>`; }).join('')}</div>`;
      }
    }
    return '';
  }
  // wire interactive questions + 3D embeds inside a rendered lesson container; returns cleanup
  function activate(root, L) {
    const H = UI.practiceHelpers; const embeds = [];
    $$('[data-pq]', root).forEach(b => b.onclick = () => {
      const i = +b.dataset.pq, j = +b.dataset.po, s = L.sections[i];
      $$(`[data-pq="${i}"]`, root).forEach((x, k) => { x.disabled = true; if (k === s.answer) x.classList.add('correct'); else if (k === j) x.classList.add('wrong'); });
      $(`[data-pfb="${i}"]`, root).innerHTML = `<div class="callout ${j === s.answer ? 'good' : 'bad'}">${icon(j === s.answer ? 'check-circle' : 'x-circle')}<span><b>${j === s.answer ? 'Correct!' : 'Not quite.'}</b> ${esc(s.explain || '')}</span></div>`;
    });
    $$('[data-qs]', root).forEach(card => {
      const [i, j] = card.dataset.qs.split('-').map(Number); const q = qsetQuestions(L.sections[i]).qs[j]; if (!q) return; const fb = $('.tq-fb', card);
      const show = ok => { fb.innerHTML = ok ? `<span class="up">✔ Correct!</span> ${esc(q.explain || '')}` : `<span class="down">✗ Not quite.</span> Answer: <b>${esc(H.answerText(q))}</b>. ${esc(q.explain || '')}`; };
      $$('.tq-opt', card).forEach(b => b.onclick = () => { $$('.tq-opt', card).forEach(x => { x.disabled = true; if (+x.dataset.n === q.answer) x.classList.add('ok'); }); if (+b.dataset.n !== q.answer) b.classList.add('bad'); show(+b.dataset.n === q.answer); });
      const c = $('.tq-check', card); if (c) c.onclick = () => { const v = $('.tq-in', card).value; if (!v.trim()) return; c.disabled = true; show(H.isCorrect(q, null, v)); };
    });
    $$('[data-3d]', root).forEach(h => { if (window.Viewer3D) embeds.push(Viewer3D.embed(h, h.dataset['3d'])); });
    return () => embeds.forEach(e => e.destroy());
  }

  /* ---------- printing ---------- */
  function printableSection(s) {
    switch (s.type) {
      case 'heading': return `<h2>${esc(s.text || '')}</h2>`;
      case 'text': return `<p>${esc(s.text || '').replace(/\n/g, '<br>')}</p>`;
      case 'callout': return `<div class="callout"><b>Key point:</b> ${esc(s.text || '')}</div>`;
      case 'whiteboard': { const wb = window.Whiteboard && Whiteboard.board(s.board); return wb ? `<img src="${Whiteboard.thumb(wb.id, true)}" alt=""><div style="text-align:center;color:#64748B;font-size:12px">${esc(s.caption || wb.title)}</div>` : ''; }
      case 'image': return s.src ? `<img src="${s.src}" alt=""><div style="text-align:center;color:#64748B;font-size:12px">${esc(s.caption || '')}</div>` : '';
      case 'video': return `<div class="ph">▶ Video: ${esc(s.caption || 'Video')}${s.url ? ' · ' + esc(s.url) : ''}</div>`;
      case 'model3d': { const m = MODELS3D.find(x => x[0] === s.model) || MODELS3D[0]; return `<div class="ph">3D model: ${esc(m[1].slice(3))}. Explore it in DynPro Campus → Learning Centre → Interactive 3D.</div>`; }
      case 'lab': { const l = LABS.find(x => x[0] === s.lab) || LABS[0]; return `<div class="box"><b>Virtual lab: ${esc(l[1].slice(3))}</b><br>${esc(s.text || '')}<br><br>Observations:<div class="line"></div><div class="line"></div></div>`; }
      default: return '';
    }
  }
  function worksheetQuestions(L) {
    const out = [];
    L.sections.forEach(s => {
      if (s.type === 'question' && s.q) out.push({ type: 'mcq', q: s.q, options: s.options, answer: s.answer, explain: s.explain });
      if (s.type === 'qset') qsetQuestions(s).qs.forEach(q => out.push(q));
    });
    return out;
  }
  function qPrint(q, n) {
    const t = UI.practiceHelpers.qType(q);
    const body = t === 'mcq' ? `<div class="opts">${q.options.map((o, j) => `<div>(${'abcd'[j]}) ${esc(o)}</div>`).join('')}</div>` : t === 'tf' ? '<div class="opts"><div>☐ True</div><div>☐ False</div></div>' : '<div class="line" style="width:60%"></div>';
    return `<div class="q"><b>${n}.</b> ${esc(q.q.replace('____', '__________'))}${body}</div>`;
  }
  function printLesson(L) {
    const t = App.teacher();
    const qs = worksheetQuestions(L);
    UI.printDoc(L.title, `<h1>${esc(L.title)}</h1><div class="meta"><span>${DB.subjects[L.subject].name} · Class ${esc(L.classId)} · ${L.duration} min</span><span>${esc(t.full)}</span></div>${L.sections.filter(s => s.type !== 'question' && s.type !== 'qset').map(printableSection).join('')}${qs.length ? `<h2>Check your understanding</h2>${qs.map((q, i) => qPrint(q, i + 1)).join('')}` : ''}`);
  }
  function printWorksheet(L) {
    const qs = worksheetQuestions(L); const t = App.teacher();
    if (!qs.length) { toast('Add a question or question set to create a worksheet', 'info'); return; }
    const H = UI.practiceHelpers;
    UI.printDoc(L.title + ' · Worksheet', `<h1>Worksheet: ${esc(L.title)}</h1><div class="meta"><span>${DB.subjects[L.subject].name} · Class ${esc(L.classId)}</span><span>Name: ____________________ &nbsp; Roll no.: ______ &nbsp; Date: __________</span></div><p><i>Answer all questions. Show your working where needed.</i></p>${qs.map((q, i) => qPrint(q, i + 1)).join('')}<div class="key"><h2>Answer key (teacher copy)</h2><table><tr><th>#</th><th>Answer</th><th>Explanation</th></tr>${qs.map((q, i) => `<tr><td>${i + 1}</td><td><b>${esc(H.answerText(q))}</b></td><td>${esc(q.explain || '')}</td></tr>`).join('')}</table><p style="color:#64748B;font-size:12px">Prepared by ${esc(t.full)} with DynPro Campus Lesson Builder.</p></div>`);
  }

  /* ---------- classroom projection mode ---------- */
  function projector(L) {
    const slides = []; let cur = null;
    L.sections.forEach(s => { if (s.type === 'heading' || !cur) { cur = { title: s.type === 'heading' ? s.text : L.title, items: [] }; slides.push(cur); if (s.type === 'heading') return; } cur.items.push(s); });
    slides.unshift({ title: L.title, cover: true, items: [] });
    let n = 0, cleanup = null;
    const ov = document.createElement('div'); ov.className = 'projector'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Projector mode');
    document.body.appendChild(ov);
    function draw() {
      if (cleanup) { cleanup(); cleanup = null; }
      const sl = slides[n];
      const fake = { sections: sl.items };
      ov.innerHTML = `<div class="pj-top"><b>${esc(L.title)}</b><span>${DB.subjects[L.subject].name} · ${esc(L.classId)}</span><span class="grow"></span><span>Slide ${n + 1} / ${slides.length}</span><button class="pj-btn" id="pj-print" title="Print">${icon('print', 'sm')}</button><button class="pj-btn" id="pj-x" title="Exit (Esc)" aria-label="Exit projector mode">${icon('x', 'sm')}</button></div>
        <div class="pj-slide">${sl.cover ? `<div class="pj-cover"><div style="font-size:64px">${DB.subjects[L.subject].emoji}</div><h1>${esc(L.title)}</h1><p>${DB.subjects[L.subject].name} · Class ${esc(L.classId)} · ${L.duration} min · ${esc(App.teacher().full)}</p></div>` : `<h1>${esc(sl.title)}</h1><div class="lesson-view">${sl.items.map((s, i) => `<section>${renderSection(s, i, true)}</section>`).join('')}</div>`}</div>
        <div class="pj-nav"><button class="pj-btn" id="pj-prev" ${n === 0 ? 'disabled' : ''}>${icon('chevron-left')} Previous</button><div class="pj-dots">${slides.map((_, i) => `<i class="${i === n ? 'on' : ''}"></i>`).join('')}</div><button class="pj-btn" id="pj-next" ${n === slides.length - 1 ? 'disabled' : ''}>Next ${icon('chevron-right')}</button></div>`;
      cleanup = activate(ov, fake);
      $('#pj-prev', ov).onclick = () => { if (n > 0) { n--; draw(); } };
      $('#pj-next', ov).onclick = () => { if (n < slides.length - 1) { n++; draw(); } };
      $('#pj-x', ov).onclick = close;
      $('#pj-print', ov).onclick = () => printLesson(L);
      $$('[data-go]', ov).forEach(b => b.addEventListener('click', close));
    }
    const onKey = e => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight' || e.key === 'PageDown') { if (n < slides.length - 1) { n++; draw(); } } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { if (n > 0) { n--; draw(); } } };
    function close() { if (cleanup) cleanup(); document.removeEventListener('keydown', onKey); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); ov.remove(); }
    document.addEventListener('keydown', onKey);
    if (ov.requestFullscreen) ov.requestFullscreen().catch(() => {});
    draw();
  }

  Nav.register('lesson-builder', {
    title: 'Lesson Builder',
    render(el) {
      let L = S().lessonDraft ? S().lessonDraft : clone(TEMPLATES.rational);
      let sel = 0;
      const t = App.teacher();
      const persist = () => { S().lessonDraft = L; State.save(); };
      const skillOpts = qsetSkills();

      el.innerHTML = pageHead('Lesson Builder', 'Drag reusable blocks (text, images, video, 3D models, virtual labs and question sets) into your lesson, or generate a first draft with AI. Then preview, print, present and publish.', `<select class="select sm" id="lb-tpl" style="width:auto" aria-label="Start from template"><option value="">Start from template…</option>${opts([['rational', 'Rational Numbers (Maths VIII)'], ['cells', 'Plant vs Animal Cells (Science VIII)'], ['blank', 'Blank lesson']])}</select><button class="btn ai-btn" id="lb-ai">${icon('sparkles', 'sm')} Generate with AI</button><button class="btn" id="lb-prev">${icon('eye', 'sm')} Preview</button><button class="btn" id="lb-proj">${icon('monitor', 'sm')} Present</button><button class="btn" id="lb-save">${icon('check', 'sm')} Save draft</button><button class="btn primary" id="lb-pub">${icon('send', 'sm')} Publish & assign</button>`) +
        `<div class="builder"><div class="col">
          <div class="card" style="padding:14px"><div class="li-title" style="margin-bottom:4px">Content blocks</div><div class="subtle" style="margin-bottom:10px">Drag into the lesson, or click to add below the selected block</div>${BLOCKS.map(b => `<button class="block-btn" draggable="true" data-add="${b[0]}">${icon('grip', 'sm')}${icon(b[1], 'sm')} ${b[2]}</button>`).join('')}</div>
          <div class="card" style="padding:14px"><div class="li-title" style="margin-bottom:8px">Lesson details</div>
            <div class="field"><label for="m-sub">Subject</label><select class="select sm" id="m-sub">${opts(Object.values(DB.subjects).map(s => [s.id, s.name]), L.subject)}</select></div>
            <div class="field"><label for="m-cls">Class</label><select class="select sm" id="m-cls">${opts(t.classes, L.classId)}</select></div>
            <div class="field" style="margin:0"><label for="m-dur">Duration (min)</label><input class="input sm" type="number" id="m-dur" value="${L.duration}"></div></div>
        </div>
        <div><div class="card" style="padding:14px 16px;margin-bottom:12px"><input class="input" id="m-title" value="${esc(L.title)}" style="font-size:18px;font-weight:700;border:0;padding:0;height:34px;box-shadow:none" aria-label="Lesson title"><div class="subtle" id="m-meta"></div></div><div id="canvas" class="lb-canvas"></div></div>
        <div class="col builder-side">
          <div class="card" style="padding:14px"><div class="li-title" style="margin-bottom:8px">Outline</div><div id="outline"></div></div>
          <div class="card" style="padding:14px"><div class="li-title" style="margin-bottom:8px">Print & present</div><div class="col" style="gap:6px"><button class="btn sm" id="lb-print">${icon('print', 'sm')} Print lesson</button><button class="btn sm" id="lb-ws">${icon('file', 'sm')} Print worksheet + answer key</button><button class="btn sm" id="lb-proj2">${icon('monitor', 'sm')} Classroom projection mode</button></div></div>
          <div class="card" style="padding:14px"><div class="li-title" style="margin-bottom:8px">My lessons</div><div id="saved"></div></div>
        </div></div>`;

      const canvas = $('#canvas', el);
      function meta() { $('#m-meta', el).textContent = `${L.sections.length} blocks · ${L.sections.filter(s => s.type === 'question').length + L.sections.filter(s => s.type === 'qset').reduce((n, s) => n + (s.count || 4), 0)} questions · ${DB.subjects[L.subject].name} · ${L.classId} · ${L.duration} min`; }
      function editor(s, i) {
        switch (s.type) {
          case 'heading': return `<input class="input" data-f="text" value="${esc(s.text || '')}" placeholder="Section heading" style="font-weight:700;font-size:16px" aria-label="Heading text">`;
          case 'text': return `<textarea class="textarea" data-f="text" placeholder="Write lesson content…" rows="4" aria-label="Text content">${esc(s.text || '')}</textarea>`;
          case 'callout': return `<input class="input" data-f="text" value="${esc(s.text || '')}" placeholder="Key point to remember" aria-label="Key point">`;
          case 'whiteboard': return `<div class="form-grid"><div class="field"><label>Whiteboard</label><select class="select sm" data-f="board">${opts(Whiteboard.list(App.teacher().id).map(b => [b.id, b.title + (b.classId ? ' · ' + b.classId : '')]), s.board)}</select></div><div class="field"><label>Caption</label><input class="input sm" data-f="caption" value="${esc(s.caption || '')}" placeholder="e.g. Worked example from class"></div></div>${renderSection(s, i, false)}`;
          case 'image': return `${s.src ? `<img class="lb-img" src="${s.src}" alt="" style="max-height:220px;margin-bottom:10px">` : ''}<div class="row wrap" style="margin-bottom:8px">${GALLERY.map((g, j) => `<button class="btn sm" data-gal="${j}">${esc(g[0])}</button>`).join('')}<label class="btn sm">${icon('upload', 'sm')} Upload<input type="file" accept="image/*" data-up hidden></label></div><input class="input sm" data-f="caption" value="${esc(s.caption || '')}" placeholder="Caption" aria-label="Caption">`;
          case 'video': return `<input class="input sm" data-f="url" value="${esc(s.url || '')}" placeholder="Paste a YouTube or video URL (optional)" aria-label="Video URL"><input class="input sm" data-f="caption" value="${esc(s.caption || '')}" placeholder="Video title / caption" aria-label="Video caption"><div style="max-width:360px">${renderSection(s, i, false)}</div>`;
          case 'model3d': return `<div class="form-grid"><div class="field"><label>3D model</label><select class="select sm" data-f="model">${opts(MODELS3D, s.model)}</select></div><div class="field"><label>Instruction / caption</label><input class="input sm" data-f="caption" value="${esc(s.caption || '')}" placeholder="e.g. Click each chamber"></div></div>${renderSection(s, i, false)}`;
          case 'lab': return `<div class="form-grid"><div class="field"><label>Virtual lab</label><select class="select sm" data-f="lab">${opts(LABS, s.lab)}</select></div><div class="field full"><label>Task for students</label><textarea class="textarea" rows="2" data-f="text">${esc(s.text || '')}</textarea></div></div>`;
          case 'qset': return `<div class="form-grid"><div class="field"><label>Skill</label><select class="select sm" data-f="skill">${opts(skillOpts.map(k => [k.id, DB.gradeById[k.grade].label + ' · ' + k.code + ' · ' + k.name]), s.skill)}</select></div><div class="field"><label>Number of questions</label><select class="select sm" data-f="count">${opts([3, 4, 5, 6], s.count || 4)}</select></div></div><div class="subtle">${(() => { const r = qsetQuestions(s); return r.qs.map((q, n) => `${n + 1}. ${esc(q.q.slice(0, 70))}${q.q.length > 70 ? '…' : ''} <span class="badge">${UI.practiceHelpers.TYPE_LABEL[UI.practiceHelpers.qType(q)]}</span>`).join('<br>'); })()}</div>`;
          case 'question': return `<input class="input" data-f="q" value="${esc(s.q || '')}" placeholder="Question text" aria-label="Question text">${[0, 1, 2, 3].map(j => `<div class="row" style="margin-bottom:6px"><input type="radio" name="ans${i}" data-ans="${j}" ${s.answer === j ? 'checked' : ''} title="Mark as correct" aria-label="Mark option ${'ABCD'[j]} as correct"><input class="input sm" data-opt="${j}" value="${esc((s.options || [])[j] || '')}" placeholder="Option ${'ABCD'[j]}" aria-label="Option ${'ABCD'[j]}"></div>`).join('')}<input class="input sm" data-f="explain" value="${esc(s.explain || '')}" placeholder="Explanation shown after answering" aria-label="Explanation">`;
        }
        return '';
      }
      function draw() {
        meta();
        canvas.innerHTML = L.sections.length ? L.sections.map((s, i) => { const bm = blockMeta(s.type); return `<div class="lb-section ${i === sel ? 'sel' : ''}" data-i="${i}"><div class="lb-sec-head"><span class="drag-handle" draggable="true" title="Drag to reorder" aria-label="Drag to reorder">${icon('grip', 'sm')}</span>${icon(bm[1], 'sm')} ${bm[2]} <span class="subtle">· Block ${i + 1}</span><span class="grow"></span><button class="icon-btn" data-act="up" title="Move up" aria-label="Move up" ${i === 0 ? 'disabled' : ''} style="width:30px;height:30px">${icon('arrow-up', 'sm')}</button><button class="icon-btn" data-act="down" title="Move down" aria-label="Move down" ${i === L.sections.length - 1 ? 'disabled' : ''} style="width:30px;height:30px">${icon('arrow-down', 'sm')}</button><button class="icon-btn" data-act="dup" title="Duplicate" aria-label="Duplicate" style="width:30px;height:30px">${icon('copy', 'sm')}</button><button class="icon-btn" data-act="del" title="Delete" aria-label="Delete" style="width:30px;height:30px">${icon('trash', 'sm')}</button></div><div class="lb-sec-body">${editor(s, i)}</div></div>`; }).join('') : `<div class="lb-empty">${UI.empty('layers', 'Your lesson is empty', 'Drag blocks here from the left panel, or use Generate with AI.')}</div>`;
        $('#outline', el).innerHTML = L.sections.map((s, i) => `<div class="toc-item ${i === sel ? 'active' : ''}" data-o="${i}" style="display:flex;gap:8px;padding:6px 8px;border-radius:8px;cursor:pointer;font-size:12.5px">${icon(blockMeta(s.type)[1], 'sm')}<span class="grow" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(String(s.text || s.q || s.caption || (s.type === 'qset' ? (DB.findSkill(s.skill) || {}).name : '') || blockMeta(s.type)[2]).slice(0, 40))}</span></div>`).join('');
        $$('[data-o]', el).forEach(o => o.onclick = () => { sel = +o.dataset.o; draw(); const sec = $(`.lb-section[data-i="${sel}"]`, canvas); sec && sec.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
        $$('.lb-section', canvas).forEach(sec => {
          const i = +sec.dataset.i; const s = L.sections[i];
          sec.addEventListener('focusin', () => { if (sel !== i) { sel = i; $$('.lb-section', canvas).forEach(x => x.classList.toggle('sel', x === sec)); $$('[data-o]', el).forEach(x => x.classList.toggle('active', +x.dataset.o === i)); } });
          $$('[data-f]', sec).forEach(inp => {
            const isSel = inp.tagName === 'SELECT';
            inp[isSel ? 'onchange' : 'oninput'] = () => { s[inp.dataset.f] = inp.dataset.f === 'count' ? +inp.value : inp.value; persist(); meta(); if (isSel) draw(); };
          });
          $$('[data-opt]', sec).forEach(inp => inp.oninput = () => { s.options = s.options || []; s.options[+inp.dataset.opt] = inp.value; persist(); });
          $$('[data-ans]', sec).forEach(r => r.onchange = () => { s.answer = +r.dataset.ans; persist(); });
          $$('[data-gal]', sec).forEach(b => b.onclick = () => { s.src = GALLERY[+b.dataset.gal][1]; s.caption = s.caption || GALLERY[+b.dataset.gal][0]; persist(); draw(); });
          const up = $('[data-up]', sec); if (up) up.onchange = () => { const f = up.files[0]; if (!f) return; if (f.size > 1.5e6) { toast('Please choose an image under 1.5 MB', 'bad'); return; } const r = new FileReader(); r.onload = () => { s.src = r.result; s.caption = s.caption || f.name; persist(); draw(); toast('Image added'); }; r.readAsDataURL(f); };
          $$('[data-act]', sec).forEach(b => b.onclick = () => {
            const a = b.dataset.act;
            if (a === 'up' && i > 0) { [L.sections[i - 1], L.sections[i]] = [L.sections[i], L.sections[i - 1]]; sel = i - 1; }
            if (a === 'down' && i < L.sections.length - 1) { [L.sections[i + 1], L.sections[i]] = [L.sections[i], L.sections[i + 1]]; sel = i + 1; }
            if (a === 'dup') { L.sections.splice(i + 1, 0, clone(s)); sel = i + 1; }
            if (a === 'del') { L.sections.splice(i, 1); sel = Math.max(0, i - 1); toast('Block removed', 'info'); }
            persist(); draw();
          });
          const h = $('.drag-handle', sec);
          h.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', 'move:' + i); e.dataTransfer.effectAllowed = 'move'; sec.classList.add('dragging'); });
          h.addEventListener('dragend', () => sec.classList.remove('dragging'));
        });
        drawSaved();
      }
      /* ---- drag & drop: palette → canvas (insert) and handle → canvas (reorder) ---- */
      let dropAt = -1; const line = document.createElement('div'); line.className = 'drop-line';
      function dropIndex(y) { const secs = $$('.lb-section', canvas); for (let k = 0; k < secs.length; k++) { const r = secs[k].getBoundingClientRect(); if (y < r.top + r.height / 2) return k; } return secs.length; }
      canvas.addEventListener('dragover', e => {
        e.preventDefault(); dropAt = dropIndex(e.clientY);
        const secs = $$('.lb-section', canvas);
        if (secs[dropAt]) canvas.insertBefore(line, secs[dropAt]); else canvas.appendChild(line);
        canvas.classList.add('drag-over');
      });
      canvas.addEventListener('dragleave', e => { if (!canvas.contains(e.relatedTarget)) { line.remove(); canvas.classList.remove('drag-over'); } });
      canvas.addEventListener('drop', e => {
        e.preventDefault(); line.remove(); canvas.classList.remove('drag-over');
        const d = e.dataTransfer.getData('text/plain') || ''; const at = dropAt < 0 ? L.sections.length : dropAt;
        if (d.startsWith('new:')) { const type = d.slice(4); L.sections.splice(at, 0, Object.assign({ type }, clone(BLANK[type]))); sel = at; toast(blockMeta(type)[2] + ' block added', 'info'); }
        else if (d.startsWith('move:')) { const from = +d.slice(5); const [it] = L.sections.splice(from, 1); const to = at > from ? at - 1 : at; L.sections.splice(to, 0, it); sel = to; }
        persist(); draw();
      });
      $$('[data-add]', el).forEach(b => {
        b.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', 'new:' + b.dataset.add); e.dataTransfer.effectAllowed = 'copy'; });
        b.onclick = () => {
          const type = b.dataset.add;
          L.sections.splice(sel + 1, 0, Object.assign({ type }, clone(BLANK[type]))); sel = Math.min(sel + 1, L.sections.length - 1);
          persist(); draw();
          const sec = $(`.lb-section[data-i="${sel}"]`, canvas); if (sec) { sec.scrollIntoView({ behavior: 'smooth', block: 'center' }); const f = $('input,textarea', sec); f && f.focus(); }
        };
      });
      function drawSaved() {
        const list = S().lessons;
        $('#saved', el).innerHTML = list.length ? list.map((l, i) => `<div class="li" style="padding:8px 0"><div class="grow"><div class="li-title" style="font-size:12.5px">${esc(l.title)}</div><div class="li-sub">${l.classId} · ${l.status}</div></div><button class="icon-btn" data-load="${i}" title="Open" aria-label="Open lesson" style="width:28px;height:28px">${icon('edit', 'sm')}</button><button class="icon-btn" data-rm="${i}" title="Delete" aria-label="Delete lesson" style="width:28px;height:28px">${icon('trash', 'sm')}</button></div>`).join('') : '<p class="subtle">Saved lessons appear here.</p>';
        $$('[data-load]', el).forEach(b => b.onclick = () => { L = clone(S().lessons[+b.dataset.load]); sel = 0; persist(); syncMeta(); draw(); toast('Lesson opened', 'info'); });
        $$('[data-rm]', el).forEach(b => b.onclick = () => confirmBox('Delete lesson?', 'This lesson will be removed from your library.', 'Delete', () => { S().lessons.splice(+b.dataset.rm, 1); State.save(); drawSaved(); }, true));
      }
      function syncMeta() { $('#m-title', el).value = L.title; $('#m-sub', el).value = L.subject; $('#m-cls', el).value = t.classes.includes(L.classId) ? L.classId : t.classes[0]; $('#m-dur', el).value = L.duration; }
      $('#m-title', el).oninput = e => { L.title = e.target.value; persist(); };
      $('#m-sub', el).onchange = e => { L.subject = e.target.value; persist(); meta(); };
      $('#m-cls', el).onchange = e => { L.classId = e.target.value; persist(); meta(); };
      $('#m-dur', el).oninput = e => { L.duration = +e.target.value || 0; persist(); meta(); };
      $('#lb-tpl', el).onchange = e => { const k = e.target.value; if (!k) return; const go = () => { L = clone(TEMPLATES[k]); sel = 0; persist(); syncMeta(); draw(); toast('Template loaded', 'info'); }; e.target.value = ''; if (L.sections.length > 2) confirmBox('Replace current lesson?', 'Unsaved changes in the current lesson will be replaced by the template.', 'Use template', go); else go(); };
      function saveLesson(status) {
        const list = S().lessons; const i = list.findIndex(x => x.id === L.id);
        L.id = L.id || uid('L'); L.status = status; L.updated = DB.school.today;
        if (i >= 0) list[i] = clone(L); else list.unshift(clone(L));
        persist(); drawSaved();
      }
      $('#lb-save', el).onclick = () => { if (!L.title.trim()) { toast('Give your lesson a title', 'bad'); return; } saveLesson('Draft'); toast('Draft saved'); };
      $('#lb-prev', el).onclick = () => preview(L);
      $('#lb-proj', el).onclick = () => projector(L);
      $('#lb-proj2', el).onclick = () => projector(L);
      $('#lb-print', el).onclick = () => printLesson(L);
      $('#lb-ws', el).onclick = () => printWorksheet(L);
      $('#lb-pub', el).onclick = () => modal({ title: 'Publish & assign lesson', icon: 'send', body: `<div class="field"><label>Assign to</label><select class="select" name="cls" multiple size="4">${opts(t.classes, L.classId)}</select><span class="subtle">Hold Ctrl / Cmd to select multiple classes</span></div><div class="form-grid"><div class="field"><label>Available from</label><input class="input" type="date" name="from" value="2026-12-15"></div><div class="field"><label>Complete by</label><input class="input" type="date" name="by" value="2026-12-19"></div></div><label class="row" style="font-size:13px"><input type="checkbox" name="notify" value="1" checked> Notify students and parents</label>`, okText: 'Publish', onOk: m => { const d = formData(m); const cls = d.cls && d.cls.length ? d.cls : [L.classId]; saveLesson('Published');
        cls.forEach(c => Flow.assign({ title: 'Lesson: ' + L.title, subject: DB.subjects[L.subject] ? L.subject : t.subject, classId: c, teacher: t.id, chapter: L.title, due: d.by, points: 10, type: 'Lesson', target: 'Whole class', instructions: `Go through the lesson and note anything you did not understand.`, lesson: Object.assign(clone(L), { by: t.full }) }));
        toast(`“${L.title}” published to ${cls.join(', ')}. Students will find it under Assignments.`); } });
      $('#lb-ai', el).onclick = () => modal({ title: 'Generate lesson with AI', icon: 'sparkles', size: 'wide', okText: 'Generate draft', body: `
          <div class="callout info mb">${icon('info')}<span>Simulated AI: drafts come from prepared, curriculum-aligned content for each topic. Review and edit before publishing.</span></div>
          <div class="field"><label>Topic</label><select class="select" name="topic">${opts(Object.entries(AI_TOPICS).map(([k, v]) => [k, v.label]).concat([['custom', 'Other topic (type below)…']]))}</select></div>
          <div class="field"><label>Custom topic (optional)</label><input class="input" name="custom" placeholder="e.g. Photosynthesis, Arithmetic progressions, Pendulum"></div>
          <div class="form-grid"><div class="field"><label>Class</label><select class="select" name="cls">${opts(t.classes, L.classId)}</select></div><div class="field"><label>Duration</label><select class="select" name="dur">${opts([['30', '30 min'], ['40', '40 min'], ['60', '60 min']], '40')}</select></div></div>
          <div class="row wrap" style="gap:14px;font-size:13px"><label class="row"><input type="checkbox" name="inc" value="media" checked> Media (image / video / 3D)</label><label class="row"><input type="checkbox" name="inc" value="lab" checked> Virtual lab activity</label><label class="row"><input type="checkbox" name="inc" value="qs" checked> Question set</label></div>`,
        onOk: m => {
          const d = formData(m); const inc = d.inc || [];
          const go = () => generate(d, inc);
          if (L.sections.length > 2) confirmBox('Replace current lesson?', 'The generated draft will replace the blocks in the current lesson.', 'Generate', go); else go();
        } });
      function generate(d, inc) {
        const ov = modal({ title: 'Generating lesson…', icon: 'sparkles', foot: false, body: `<div class="gen-steps">${['Reading the NCERT chapter and learning outcomes', 'Outlining the lesson', 'Writing explanations and examples', 'Adding media, labs and questions'].map((x, i) => `<div class="gen-step" data-s="${i}"><span class="spinner"></span>${x}</div>`).join('')}</div>` });
        $$('.gen-step', ov.el).forEach((x, i) => setTimeout(() => { x.classList.add('done'); }, 280 * (i + 1)));
        setTimeout(() => {
          ov.close();
          let preset = AI_TOPICS[d.topic]; let title, sections, subject;
          if (d.topic === 'custom' || d.custom) {
            const txt = (d.custom || '').toLowerCase();
            const key = Object.keys(AI_TOPICS).find(k => txt && (AI_TOPICS[k].label.toLowerCase().includes(txt) || txt.includes(k)));
            if (key) preset = AI_TOPICS[key];
            else {
              const c = DB.tutor.concepts.find(x => x.keys.some(k => txt.includes(k))) || null;
              const sk = qsetSkills().find(k => txt && (k.name + ' ' + k.chapter).toLowerCase().split(/\W+/).some(w => w.length > 4 && txt.includes(w)));
              title = d.custom ? d.custom.replace(/^\w/, ch => ch.toUpperCase()) : 'New lesson';
              subject = sk ? sk.subject : L.subject;
              sections = [{ type: 'heading', text: 'Introduction: ' + title }, { type: 'text', text: c ? c.explain : `In this lesson we explore ${title}. We will start from what students already know, build the key definitions, and work through examples together.` }, { type: 'callout', text: c ? c.example : 'Key idea: connect the new concept to an everyday example before formal definitions.' }, { type: 'text', text: c ? 'Think of it this way: ' + c.analogy : 'Discussion: where do we see this idea in daily life?' }];
              if (sk) sections.push({ type: 'qset', skill: sk.id, count: 4 }); else sections.push({ type: 'question', q: 'Write one thing you learnt today and one question you still have.', options: ['I can explain it', 'I need more practice', 'I have a question', 'Not sure yet'], answer: 0, explain: 'Exit ticket: all honest answers are accepted.' });
              preset = null;
            }
          }
          if (preset) { title = preset.label.split(' · ')[0]; sections = clone(preset.build()); subject = preset.subject; }
          sections = sections.filter(s => (inc.includes('media') || !['image', 'video', 'model3d'].includes(s.type)) && (inc.includes('lab') || s.type !== 'lab') && (inc.includes('qs') || s.type !== 'qset'));
          L = { title, subject: DB.subjects[subject] ? subject : L.subject, classId: d.cls || L.classId, duration: +d.dur || 40, sections };
          sel = 0; persist(); syncMeta(); draw();
          S().aiLessons = (S().aiLessons || 0) + 1; State.save();
          toast(`Draft generated: “${title}” with ${sections.length} blocks. Review and edit before publishing.`);
        }, 1400);
      }
      draw();
    }
  });

  function preview(L) {
    let cleanup = null;
    modal({ title: App.role === 'student' ? 'Lesson' : 'Lesson preview', icon: 'eye', size: 'xl', body: `<div class="lesson-view"><div class="row mb">${UI.subIcon(L.subject, 44)}<div><h1 style="font-size:26px">${esc(L.title)}</h1><div class="subtle">${DB.subjects[L.subject].name} · ${L.classId} · ${L.duration} min · ${esc(L.by || App.teacher().full)}</div></div></div>${L.sections.map((s, i) => `<section>${renderSection(s, i, true)}</section>`).join('')}</div>`,
      foot: `<button class="btn" id="pv-print">${icon('print', 'sm')} Print</button><button class="btn" id="pv-ws">${icon('file', 'sm')} Worksheet</button><button class="btn" id="pv-proj">${icon('monitor', 'sm')} Projector mode</button><span class="grow"></span><button class="btn primary" data-close>Close preview</button>`,
      onOpen: (m, close) => {
        cleanup = activate(m, L);
        const root = m.parentElement;
        $('#pv-print', root).onclick = () => printLesson(L);
        $('#pv-ws', root).onclick = () => printWorksheet(L);
        $('#pv-proj', root).onclick = () => { close(); projector(L); };
        $$('[data-go]', m).forEach(b => b.addEventListener('click', close));
      },
      onClose: () => cleanup && cleanup() });
  }
  window.LessonTools = { open: preview, renderSection, activate, printWorksheet, printLesson, projector };
})();
