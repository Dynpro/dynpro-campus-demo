/* =========================================================================
   Whiteboard: teacher boards (draw, shapes, text, sticky notes, maths
   templates, share with class, simulated live session) and student
   Class Boards (view shared boards, raise hand, personal boards).
   The chat and microphone beside a live board are in live-chat.js.
   Vector board model rendered on <canvas>; runs fully offline.
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, avatar, fmtDate, relTime, status, modal, toast, opts, formData, pageHead, empty } = UI;
  const S = () => State.get();
  const NOW = '2026-12-14T11:00';
  const W = 1200, H = 700;
  const FONT = 'Inter, "Segoe UI", system-ui, sans-serif';
  const COLORS = ['#0F172A', '#4F46E5', '#DB2777', '#16A34A', '#D97706', '#0284C7', '#DC2626'];
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ------------------------------ seed boards ------------------------------ */
  const tx = (x, y, text, s, c, b) => ({ t: 'text', x, y, text, s: s || 28, c: c || '#0F172A', b: !!b });
  const ln = (x1, y1, x2, y2, c, w) => ({ t: 'line', x1, y1, x2, y2, c: c || '#0F172A', w: w || 3 });
  const ar = (x1, y1, x2, y2, c, w) => ({ t: 'arrow', x1, y1, x2, y2, c: c || '#0F172A', w: w || 3 });
  const rc = (x1, y1, x2, y2, c, w, f) => ({ t: 'rect', x1, y1, x2, y2, c: c || '#0F172A', w: w || 3, f });
  const el = (x1, y1, x2, y2, c, w, f) => ({ t: 'ellipse', x1, y1, x2, y2, c: c || '#0F172A', w: w || 3, f });
  const st = (x, y, text, f) => ({ t: 'sticky', x, y, text, f: f || '#FEF3C7' });
  const wave = (x1, x2, y, c, w) => { const pts = []; for (let x = x1; x <= x2; x += 10) pts.push([x, y + Math.sin(x / 14) * 3]); return { t: 'pen', pts, c, w: w || 3 }; };
  function seed() {
    const grid = []; for (let i = 0; i < 100; i++) { const r = Math.floor(i / 10), c = i % 10; grid.push(rc(80 + c * 34, 150 + r * 34, 112 + c * 34, 182 + r * 34, '#94A3B8', 1, i < 25 ? '#C7D2FE' : null)); }
    const petals = [[600, 225], [640, 255], [625, 300], [575, 300], [560, 255]].map(([x, y]) => el(x - 24, y - 24, x + 24, y + 24, '#DB2777', 2, '#FBCFE8'));
    return [
      { id: 'WB1', title: 'Linear Equations: Balancing Both Sides', owner: 'T01', classId: 'VIII-A', subject: 'math', bg: 'grid', shared: true, live: true, updated: '2026-12-12T10:20', items: [
        tx(60, 70, 'Solving 5x − 3 = 3x + 7', 34, '#4F46E5', true), wave(60, 470, 92, '#4F46E5'),
        tx(80, 170, '5x − 3 = 3x + 7', 30), tx(80, 230, '5x − 3x = 7 + 3', 30), tx(80, 290, '2x = 10', 30), tx(92, 352, 'x = 5', 34, '#16A34A', true), rc(70, 318, 210, 368, '#16A34A', 3),
        ar(330, 222, 470, 196, '#DB2777'), tx(480, 204, 'Move x-terms left,', 20, '#DB2777'), tx(480, 230, 'numbers right', 20, '#DB2777'),
        tx(80, 430, 'Check: 5(5) − 3 = 22 and 3(5) + 7 = 22 ✓', 22, '#475569'),
        ln(720, 420, 1080, 420, '#0F172A', 5), ln(900, 420, 870, 520), ln(900, 420, 930, 520), ln(860, 520, 940, 520, '#0F172A', 5),
        ln(740, 420, 740, 470, '#475569', 2), ln(1060, 420, 1060, 470, '#475569', 2), el(680, 465, 800, 495, '#0F172A', 3, '#E0E7FF'), el(1000, 465, 1120, 495, '#0F172A', 3, '#E0E7FF'),
        tx(705, 455, '5x − 3', 22, '#4F46E5', true), tx(1022, 455, '3x + 7', 22, '#4F46E5', true),
        st(760, 120, 'Whatever you do to one side, do to the other!')] },
      { id: 'WB2', title: 'Percentages: Comparing Quantities', owner: 'T01', classId: 'VIII-A', subject: 'math', bg: 'plain', shared: true, updated: '2026-12-10T09:05', items: [
        tx(60, 80, 'What does 25% mean?', 34, '#4F46E5', true), wave(60, 420, 100, '#4F46E5')].concat(grid, [
        tx(500, 200, '25 out of 100 squares', 28), tx(500, 260, '25% = 25/100 = 1/4', 30, '#0F172A', true), ar(480, 250, 430, 250, '#DB2777'),
        tx(500, 360, 'Discount example', 24, '#D97706', true), tx(500, 405, '25% of ₹800 = ¼ × 800 = ₹200', 26), tx(500, 450, 'Sale price = ₹800 − ₹200 = ₹600', 26, '#16A34A'),
        st(900, 520, 'Per cent means “out of a hundred”', '#DCFCE7')]) },
      { id: 'WB3', title: 'Coordinate Geometry: Plotting Points', owner: 'T01', classId: 'X-A', subject: 'math', bg: 'graph', shared: true, updated: '2026-12-08T11:40', items: [
        ar(100, 350, 1100, 350, '#0F172A', 3), ar(1100, 350, 100, 350, '#0F172A', 3), ar(600, 660, 600, 40, '#0F172A', 3), ar(600, 40, 600, 660, '#0F172A', 3), tx(1110, 340, 'x', 24, '#0F172A', true), tx(612, 50, 'y', 24, '#0F172A', true), tx(610, 375, 'O', 20, '#475569'),
        el(714, 264, 726, 276, '#4F46E5', 2, '#4F46E5'), tx(732, 262, 'A(3, 2)', 22, '#4F46E5', true),
        el(514, 184, 526, 196, '#DB2777', 2, '#DB2777'), tx(420, 180, 'B(−2, 4)', 22, '#DB2777', true),
        el(434, 464, 446, 476, '#16A34A', 2, '#16A34A'), tx(330, 495, 'C(−4, −3)', 22, '#16A34A', true),
        ln(440, 470, 720, 270, '#94A3B8', 2), tx(60, 70, 'Plot A, B and C', 30, '#0F172A', true), st(860, 470, 'Distance AC = √(7² + 5²) = √74', '#E0F2FE')] },
      { id: 'WB4', title: 'Parts of a Plant', owner: 'T06', classId: 'IV-B', subject: 'evs', bg: 'plain', shared: true, updated: '2026-12-11T09:30', items: [
        tx(60, 80, 'Parts of a Plant 🌱', 38, '#16A34A', true),
        ln(300, 560, 900, 560, '#92400E', 4), ln(600, 560, 600, 300, '#16A34A', 10),
        el(500, 390, 596, 420, '#16A34A', 2, '#86EFAC'), el(604, 340, 700, 370, '#16A34A', 2, '#86EFAC')].concat(petals, [el(585, 245, 615, 275, '#D97706', 2, '#FDE047'),
        { t: 'pen', c: '#92400E', w: 4, pts: [[600, 560], [585, 600], [560, 630]] }, { t: 'pen', c: '#92400E', w: 4, pts: [[600, 560], [612, 605], [640, 640]] }, { t: 'pen', c: '#92400E', w: 4, pts: [[600, 560], [600, 620], [596, 660]] },
        ar(820, 250, 660, 262, '#DB2777'), tx(830, 260, 'Flower', 28, '#DB2777', true), ar(380, 380, 498, 402, '#16A34A'), tx(250, 390, 'Leaf', 28, '#16A34A', true),
        ar(820, 450, 612, 450, '#0F172A'), tx(830, 460, 'Stem', 28, '#0F172A', true), ar(420, 630, 560, 625, '#92400E'), tx(300, 640, 'Roots', 28, '#92400E', true),
        st(900, 560, 'Roots drink water from the soil 💧', '#E0F2FE')]) },
      { id: 'WB5', title: 'Quadratic Equations: Factorisation (draft)', owner: 'T01', classId: 'X-A', subject: 'math', bg: 'lines', shared: false, updated: '2026-12-13T20:10', items: [
        tx(100, 90, 'x² + 5x + 6 = 0', 32, '#0F172A', true), tx(100, 160, 'Find two numbers: product 6, sum 5 → 2 and 3', 24, '#475569'), tx(100, 240, '(x + 2)(x + 3) = 0', 32), tx(100, 320, 'x = −2   or   x = −3', 32, '#16A34A', true), st(780, 120, 'Next: completing the square')] }
    ];
  }
  let SEED = null;
  function boards() {
    SEED = SEED || seed();
    const own = S().boards || {};
    const del = S().boardsDeleted || {};
    const map = {}; SEED.forEach(b => { map[b.id] = b; }); Object.keys(own).forEach(k => { map[k] = own[k]; });
    return Object.values(map).filter(b => !del[b.id]);
  }
  const board = id => boards().find(b => b.id === id);
  function saveBoard(b) { (S().boards = S().boards || {})[b.id] = b; State.save(); thumbCache.delete(b.id); }
  const ownerName = id => DB.teacherById[id] ? DB.teacherById[id].full : DB.studentById[id] ? DB.studentById[id].name : '';

  /* ------------------------------ rendering ------------------------------ */
  function background(ctx, bg) {
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
    ctx.lineWidth = 1;
    if (bg === 'grid') { ctx.strokeStyle = '#EEF1F7'; for (let x = 40; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); } for (let y = 40; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } }
    if (bg === 'graph') { [[20, '#F3F5FA'], [100, '#DFE5EF']].forEach(([s, c]) => { ctx.strokeStyle = c; for (let x = 0; x < W; x += s) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); } for (let y = 50; y < H; y += s) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } }); }
    if (bg === 'lines') { ctx.strokeStyle = '#E3EBFA'; for (let y = 60; y < H; y += 44) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } ctx.strokeStyle = '#FBCFE8'; ctx.beginPath(); ctx.moveTo(72, 0); ctx.lineTo(72, H); ctx.stroke(); }
  }
  function wrap(ctx, text, max) { const words = String(text).split(' '); const lines = []; let cur = ''; words.forEach(w => { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > max && cur) { lines.push(cur); cur = w; } else cur = t; }); if (cur) lines.push(cur); return lines; }
  function drawItem(ctx, it) {
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = it.c; ctx.fillStyle = it.c; ctx.lineWidth = it.w || 3;
    if (it.t === 'pen' || it.t === 'hl') {
      if (it.t === 'hl') { ctx.globalAlpha = 0.32; ctx.lineWidth = (it.w || 3) * 5; ctx.lineCap = 'butt'; }
      ctx.beginPath(); it.pts.forEach((p, i) => { if (!i) ctx.moveTo(p[0], p[1]); else { const q = it.pts[i - 1]; ctx.quadraticCurveTo(q[0], q[1], (q[0] + p[0]) / 2, (q[1] + p[1]) / 2); } });
      if (it.pts.length === 1) ctx.lineTo(it.pts[0][0] + 0.1, it.pts[0][1]); ctx.stroke();
    } else if (it.t === 'line' || it.t === 'arrow') {
      ctx.beginPath(); ctx.moveTo(it.x1, it.y1); ctx.lineTo(it.x2, it.y2); ctx.stroke();
      if (it.t === 'arrow') { const a = Math.atan2(it.y2 - it.y1, it.x2 - it.x1), L = 10 + (it.w || 3) * 2.5; ctx.beginPath(); ctx.moveTo(it.x2, it.y2); ctx.lineTo(it.x2 - L * Math.cos(a - 0.45), it.y2 - L * Math.sin(a - 0.45)); ctx.moveTo(it.x2, it.y2); ctx.lineTo(it.x2 - L * Math.cos(a + 0.45), it.y2 - L * Math.sin(a + 0.45)); ctx.stroke(); }
    } else if (it.t === 'rect') {
      const x = Math.min(it.x1, it.x2), y = Math.min(it.y1, it.y2), w = Math.abs(it.x2 - it.x1), h = Math.abs(it.y2 - it.y1);
      if (it.f) { ctx.fillStyle = it.f; ctx.fillRect(x, y, w, h); } ctx.strokeRect(x, y, w, h);
    } else if (it.t === 'ellipse') {
      ctx.beginPath(); ctx.ellipse((it.x1 + it.x2) / 2, (it.y1 + it.y2) / 2, Math.abs(it.x2 - it.x1) / 2 || 1, Math.abs(it.y2 - it.y1) / 2 || 1, 0, 0, Math.PI * 2);
      if (it.f) { ctx.fillStyle = it.f; ctx.fill(); } ctx.stroke();
    } else if (it.t === 'text') {
      ctx.font = `${it.b ? 700 : 500} ${it.s}px ${FONT}`; ctx.textBaseline = 'alphabetic'; String(it.text).split('\n').forEach((l, i) => ctx.fillText(l, it.x, it.y + i * it.s * 1.25));
    } else if (it.t === 'sticky') {
      ctx.font = `600 20px ${FONT}`; const lines = wrap(ctx, it.text, 196); const h = 34 + lines.length * 26;
      ctx.shadowColor = 'rgba(15,23,42,.18)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4; ctx.fillStyle = it.f; ctx.fillRect(it.x, it.y, 228, h);
      ctx.shadowColor = 'transparent'; ctx.fillStyle = '#0F172A'; lines.forEach((l, i) => ctx.fillText(l, it.x + 16, it.y + 36 + i * 26));
    }
    ctx.restore();
  }
  function paint(ctx, b, extra) { background(ctx, b.bg); b.items.forEach(it => drawItem(ctx, it)); if (extra) drawItem(ctx, extra); }
  const thumbCache = new Map();
  function thumb(id, big) {
    const b = board(id); if (!b) return '';
    const key = id + (big ? ':L' : ':S');
    if (thumbCache.has(key)) return thumbCache.get(key);
    const k = big ? 0.6 : 0.3; const c = document.createElement('canvas'); c.width = W * k; c.height = H * k;
    const ctx = c.getContext('2d'); ctx.scale(k, k); paint(ctx, b);
    const url = c.toDataURL('image/png'); thumbCache.set(key, url); return url;
  }
  thumbCache.delete = (orig => function (id) { orig.call(this, id + ':S'); orig.call(this, id + ':L'); return true; })(thumbCache.delete);

  /* ------------------------------ hit testing (eraser) ------------------------------ */
  function segDist(px, py, x1, y1, x2, y2) { const dx = x2 - x1, dy = y2 - y1; const l = dx * dx + dy * dy; let t = l ? ((px - x1) * dx + (py - y1) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy)); }
  function hit(it, x, y) {
    const r = 14;
    if (it.t === 'pen' || it.t === 'hl') return it.pts.some((p, i) => i ? segDist(x, y, it.pts[i - 1][0], it.pts[i - 1][1], p[0], p[1]) < r + (it.t === 'hl' ? 8 : 0) : Math.hypot(x - p[0], y - p[1]) < r);
    if (it.t === 'line' || it.t === 'arrow') return segDist(x, y, it.x1, it.y1, it.x2, it.y2) < r;
    if (it.t === 'rect' || it.t === 'ellipse') { const x1 = Math.min(it.x1, it.x2) - r, x2 = Math.max(it.x1, it.x2) + r, y1 = Math.min(it.y1, it.y2) - r, y2 = Math.max(it.y1, it.y2) + r; return x > x1 && x < x2 && y > y1 && y < y2; }
    if (it.t === 'text') { const w = String(it.text).length * it.s * 0.52; return x > it.x - 6 && x < it.x + w && y > it.y - it.s && y < it.y + 8; }
    if (it.t === 'sticky') return x > it.x && x < it.x + 228 && y > it.y && y < it.y + 120;
    return false;
  }

  /* ------------------------------ templates ------------------------------ */
  const TEMPLATES = {
    numberline: () => { const a = [ar(150, 400, 1050, 400, '#0F172A', 3), ar(1050, 400, 150, 400, '#0F172A', 3)]; for (let i = -5; i <= 5; i++) { const x = 600 + i * 80; a.push(ln(x, 388, x, 412, '#0F172A', 2), tx(x - (i < 0 ? 14 : 7), 445, String(i).replace('-', '−'), 22, '#475569')); } return a; },
    axes: () => [ar(150, 380, 1050, 380, '#0F172A', 3), ar(600, 660, 600, 100, '#0F172A', 3), tx(1060, 372, 'x', 24, '#0F172A', true), tx(612, 104, 'y', 24, '#0F172A', true), tx(610, 404, 'O', 20, '#475569')],
    venn: () => [el(330, 180, 690, 560, '#4F46E5', 3, null), el(510, 180, 870, 560, '#DB2777', 3, null), tx(400, 170, 'A', 30, '#4F46E5', true), tx(770, 170, 'B', 30, '#DB2777', true), tx(568, 380, 'A ∩ B', 22, '#475569')],
    table: () => { const a = []; for (let r = 0; r <= 3; r++) a.push(ln(300, 200 + r * 80, 900, 200 + r * 80, '#475569', 2)); for (let c = 0; c <= 3; c++) a.push(ln(300 + c * 200, 200, 300 + c * 200, 440, '#475569', 2)); return a; }
  };

  /* ------------------------------ list view ------------------------------ */
  function card(b, role) {
    return `<div class="card hover pad0 wb-card" data-open="${b.id}"><img src="${thumb(b.id)}" alt="Preview of ${esc(b.title)}"><div style="padding:12px 14px"><div class="row wrap" style="gap:6px;margin-bottom:4px">${b.live ? '<span class="badge bad"><span class="bdot"></span>Live</span>' : ''}${b.owner && DB.teacherById[b.owner] ? status(b.shared ? 'Shared' : 'Private') : ''}${b.classId ? `<span class="badge">${esc(b.classId)}</span>` : ''}</div><div class="li-title">${esc(b.title)}</div><div class="li-sub">${role === 'student' && DB.teacherById[b.owner] ? esc(ownerName(b.owner)) + ' · ' : ''}${b.subject && DB.subjects[b.subject] ? esc(DB.subjects[b.subject].name) + ' · ' : ''}updated ${relTime(b.updated)}</div></div></div>`;
  }
  function newBoard(role) {
    const t = role === 'teacher' ? App.teacher() : null;
    modal({ title: 'New board', icon: 'pen', tint: 'pink', okText: 'Create board', body: `<div class="field"><label>Title</label><input class="input" name="title" placeholder="${role === 'teacher' ? 'e.g. Chapter 4 worked examples' : 'e.g. My maths notes'}"></div>${t ? `<div class="form-grid"><div class="field"><label>Class</label><select class="select" name="cls">${opts(t.classes)}</select></div><div class="field"><label>Subject</label><select class="select" name="sub">${opts(t.subjects.map(s => [s, DB.subjects[s].name]))}</select></div></div>` : ''}<div class="field"><label>Background</label><select class="select" name="bg">${opts([['plain', 'Plain'], ['grid', 'Grid'], ['graph', 'Graph paper'], ['lines', 'Ruled lines']])}</select></div>`,
      onOk: m => { const d = formData(m); const id = 'WB' + UI.uid('').toUpperCase(); saveBoard({ id, title: d.title || 'Untitled board', owner: App.session().userId, classId: d.cls || (role === 'student' ? App.student().classId : ''), subject: d.sub || '', bg: d.bg, shared: false, updated: NOW, items: [] }); Nav.go('whiteboard', id); } });
  }

  /* ------------------------------ editor ------------------------------ */
  function editor(el, b, role, rerender) {
    const me = App.session().userId;
    const canEdit = b.owner === me;
    const isTeacher = role === 'teacher';
    let tool = 'pen', color = COLORS[1], width = 4, drawing = null, undo = [], redo = [];
    let live = isTeacher && canEdit && !!b.live;
    const pupil = role === 'student' && !canEdit && !!b.live; // a student watching a live board
    const hands = new Set(); let timer = null; let chat = null; // hands: simulated classmates; real ones are in LiveChat
    const classKids = b.classId ? App.classStudents(b.classId).slice(0, 8) : [];
    const crumbs = [[role === 'student' ? 'Class Boards' : 'Whiteboard', 'whiteboard'], [b.title]];
    const actions = canEdit
      ? `${isTeacher ? `<button class="btn" id="wb-share">${icon(b.shared ? 'check-circle' : 'users', 'sm')} ${b.shared ? 'Shared with ' + esc(b.classId) : 'Share with class'}</button><button class="btn ${live ? 'danger solid' : ''}" id="wb-live">${icon(live ? 'stop' : 'video', 'sm')} ${live ? 'End live' : 'Go live'}</button>` : ''}<button class="btn" id="wb-png">${icon('download', 'sm')} PNG</button><button class="btn ghost" id="wb-del" title="Delete board">${icon('trash', 'sm')}</button>`
      : `<button class="btn" id="wb-copy">${icon('copy', 'sm')} Make a copy</button><button class="btn" id="wb-png">${icon('download', 'sm')} PNG</button>`;
    el.innerHTML = pageHead(esc(b.title), `${b.classId ? esc(b.classId) + ' · ' : ''}${b.subject && DB.subjects[b.subject] ? esc(DB.subjects[b.subject].name) + ' · ' : ''}${canEdit ? 'Your board' : 'By ' + esc(ownerName(b.owner)) + ' · view only'}`, actions, crumbs) + `
      ${!canEdit && b.live ? `<div class="callout bad mb">${icon('video')}<span class="grow"><b>Live now</b> with ${esc(ownerName(b.owner))}. You are watching the board in real time.</span>${pupil ? '<button class="btn sm" id="wb-hand"></button>' : ''}</div>` : ''}
      <div class="grid ${live || pupil ? 'g-3-1' : ''}" id="wb-grid"><div class="card wb-wrap">
        ${canEdit ? `<div class="wb-tools" role="toolbar" aria-label="Drawing tools">
          <div class="seg" id="wb-tool">${[['pen', 'pen', 'Pen'], ['hl', 'marker', 'Highlighter'], ['line', 'line', 'Line'], ['arrow', 'arrow-right', 'Arrow'], ['rect', 'square', 'Rectangle'], ['ellipse', 'circle', 'Ellipse'], ['text', 'type', 'Text'], ['sticky', 'sticky', 'Sticky note'], ['eraser', 'eraser', 'Eraser']].map(t => `<button data-tool="${t[0]}" class="${t[0] === tool ? 'active' : ''}" title="${t[2]}" aria-label="${t[2]}">${icon(t[1], 'sm')}</button>`).join('')}</div>
          <div class="row" style="gap:4px" id="wb-col">${COLORS.map(c => `<button class="wb-swatch ${c === color ? 'on' : ''}" data-c="${c}" style="background:${c}" aria-label="Colour ${c}"></button>`).join('')}</div>
          <div class="seg" id="wb-w">${[2, 4, 8].map(w => `<button data-w="${w}" class="${w === width ? 'active' : ''}" aria-label="Width ${w}"><i class="wb-dot" style="width:${w + 2}px;height:${w + 2}px"></i></button>`).join('')}</div>
          <select class="select sm" id="wb-bg" style="width:auto" aria-label="Background">${opts([['plain', 'Plain'], ['grid', 'Grid'], ['graph', 'Graph paper'], ['lines', 'Ruled']], b.bg)}</select>
          <select class="select sm" id="wb-tpl" style="width:auto" aria-label="Insert template"><option value="">Insert…</option>${opts([['numberline', 'Number line'], ['axes', 'Coordinate axes'], ['venn', 'Venn diagram'], ['table', 'Table 3 × 3']])}</select>
          <span class="grow"></span>
          <button class="icon-btn" id="wb-undo" title="Undo (Ctrl+Z)" aria-label="Undo">${icon('undo')}</button><button class="icon-btn" id="wb-redo" title="Redo" aria-label="Redo">${icon('redo')}</button><button class="btn sm ghost" id="wb-clear">${icon('trash', 'sm')} Clear</button>
        </div>` : ''}
        <div class="wb-stage" id="wb-stage"><canvas class="wb-canvas ${canEdit ? 'edit' : ''}" id="wb-c" aria-label="Whiteboard ${esc(b.title)}"></canvas><div class="wb-cursors" id="wb-cur"></div></div>
        <div class="row subtle" style="margin-top:10px;gap:14px">${icon('info', 'sm')}<span>${canEdit ? 'Saved automatically in this browser.' : 'Teacher boards are view only. Make a copy to add your own notes.'}</span><span class="grow"></span><span id="wb-meta"></span></div>
      </div><div><div id="wb-chat"></div><div id="wb-side"></div></div></div>`;
    const stage = $('#wb-stage', el), cv = $('#wb-c', el), ctx = cv.getContext('2d');
    let k = 1;
    function size() { const w = stage.clientWidth || 800; const dpr = window.devicePixelRatio || 1; cv.width = w * dpr; cv.height = w * H / W * dpr; cv.style.height = (w * H / W) + 'px'; k = w / W; ctx.setTransform(k * dpr, 0, 0, k * dpr, 0, 0); render(); }
    function render() { paint(ctx, b, drawing); $('#wb-meta', el).textContent = b.items.length + ' items · updated ' + relTime(b.updated); }
    function commit() { b.updated = NOW; saveBoard(b); render(); }
    function snap() { undo.push(JSON.stringify(b.items)); if (undo.length > 60) undo.shift(); redo = []; }
    function pos(e) { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * W), Math.round((e.clientY - r.top) / r.height * H)]; }
    function askText(sticky, x, y) {
      modal({ title: sticky ? 'Sticky note' : 'Add text', icon: sticky ? 'sticky' : 'type', okText: 'Add', body: sticky ? `<div class="field"><label>Note</label><textarea class="textarea" name="t" rows="3"></textarea></div><div class="field"><label>Colour</label><select class="select" name="f">${opts([['#FEF3C7', 'Yellow'], ['#DCFCE7', 'Green'], ['#E0F2FE', 'Blue'], ['#FCE7F3', 'Pink']])}</select></div>` : `<div class="field"><label>Text</label><input class="input" name="t" placeholder="e.g. x = 5"></div><div class="form-grid"><div class="field"><label>Size</label><select class="select" name="s">${opts([[22, 'Small'], [30, 'Medium'], [40, 'Large']], 30)}</select></div><div class="field"><label>Style</label><select class="select" name="bo">${opts([['', 'Regular'], ['b', 'Bold']])}</select></div></div>`,
        onOk: m => { const d = formData(m); if (!d.t) return false; snap(); b.items.push(sticky ? st(x, y, d.t, d.f) : tx(x, y, d.t, +d.s, color, !!d.bo)); commit(); } });
    }
    if (canEdit) {
      cv.addEventListener('pointerdown', e => {
        const [x, y] = pos(e);
        if (tool === 'text' || tool === 'sticky') { askText(tool === 'sticky', x, y); return; }
        cv.setPointerCapture(e.pointerId); snap();
        if (tool === 'eraser') { drawing = { t: 'erase' }; const n = b.items.length; b.items = b.items.filter(it => !hit(it, x, y)); if (b.items.length === n) undo.pop(); render(); return; }
        drawing = tool === 'pen' || tool === 'hl' ? { t: tool, c: color, w: width, pts: [[x, y]] } : { t: tool, c: color, w: width, x1: x, y1: y, x2: x, y2: y };
        render();
      });
      cv.addEventListener('pointermove', e => {
        if (!drawing) return; const [x, y] = pos(e);
        if (drawing.t === 'erase') { const n = b.items.length; b.items = b.items.filter(it => !hit(it, x, y)); if (n !== b.items.length) render(); return; }
        if (drawing.pts) drawing.pts.push([x, y]); else { drawing.x2 = x; drawing.y2 = y; }
        render();
      });
      const end = () => { if (!drawing) return; if (drawing.t !== 'erase') { const tiny = drawing.pts ? false : Math.hypot(drawing.x2 - drawing.x1, drawing.y2 - drawing.y1) < 4; if (!tiny) b.items.push(drawing); else undo.pop(); } drawing = null; commit(); };
      cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
      $$('[data-tool]', el).forEach(x => x.onclick = () => { tool = x.dataset.tool; $$('[data-tool]', el).forEach(y => y.classList.toggle('active', y === x)); cv.style.cursor = tool === 'eraser' ? 'cell' : tool === 'text' || tool === 'sticky' ? 'text' : 'crosshair'; });
      $$('[data-c]', el).forEach(x => x.onclick = () => { color = x.dataset.c; $$('[data-c]', el).forEach(y => y.classList.toggle('on', y === x)); if (tool === 'eraser') $('[data-tool="pen"]', el).click(); });
      $$('[data-w]', el).forEach(x => x.onclick = () => { width = +x.dataset.w; $$('[data-w]', el).forEach(y => y.classList.toggle('active', y === x)); });
      $('#wb-bg', el).onchange = e => { b.bg = e.target.value; commit(); };
      $('#wb-tpl', el).onchange = e => { const v = e.target.value; if (!v) return; snap(); b.items = b.items.concat(TEMPLATES[v]()); commit(); e.target.value = ''; toast('Template inserted', 'info'); };
      $('#wb-undo', el).onclick = () => { if (!undo.length) return; redo.push(JSON.stringify(b.items)); b.items = JSON.parse(undo.pop()); commit(); };
      $('#wb-redo', el).onclick = () => { if (!redo.length) return; undo.push(JSON.stringify(b.items)); b.items = JSON.parse(redo.pop()); commit(); };
      $('#wb-clear', el).onclick = () => UI.confirmBox('Clear the board?', 'Everything on this board will be removed. You can undo this.', 'Clear', () => { snap(); b.items = []; commit(); }, true);
      $('#wb-del', el).onclick = () => UI.confirmBox('Delete this board?', `“${esc(b.title)}” will be deleted${b.shared ? ' and removed from Class Boards for ' + esc(b.classId) : ''}.`, 'Delete', () => { (S().boardsDeleted = S().boardsDeleted || {})[b.id] = true; State.save(); toast('Board deleted'); Nav.go('whiteboard'); }, true);
    }
    const endLive = () => { b.live = false; LiveChat.hands(b).forEach(id => LiveChat.setHand(b, id, false)); };
    const sh = $('#wb-share', el); if (sh) sh.onclick = () => { b.shared = !b.shared; if (!b.shared) endLive(); commit(); toast(b.shared ? `Shared with ${b.classId}. Students can find it in Class Boards.` : 'Board is now private', b.shared ? 'good' : 'info'); rerender(); };
    const lv = $('#wb-live', el); if (lv) lv.onclick = () => { live = !live; if (live) { b.live = b.shared = true; LiveChat.start(b); } else endLive(); S().wbLive = live ? b.id : null; commit(); toast(live ? `Live session started for ${b.classId}` : 'Live session ended', live ? 'good' : 'info'); rerender(); };
    $('#wb-png', el).onclick = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; paint(c.getContext('2d'), b); const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = b.title.replace(/[^\w]+/g, '-').toLowerCase() + '.png'; a.click(); toast('Board exported as PNG'); };
    const cp = $('#wb-copy', el); if (cp) cp.onclick = () => { const id = 'WB' + UI.uid('').toUpperCase(); saveBoard(Object.assign(clone(b), { id, title: b.title + ' (my copy)', owner: me, shared: false, live: false, updated: NOW })); toast('Copied to My boards'); Nav.go('whiteboard', id); };
    const hb = $('#wb-hand', el), myHand = () => LiveChat.hands(b).includes(me);
    const drawHand = () => { hb.innerHTML = `${icon('hand', 'sm')} ${myHand() ? 'Lower hand' : 'Raise hand'}`; hb.classList.toggle('primary', myHand()); };
    if (hb) { drawHand(); hb.onclick = () => { LiveChat.setHand(b, me, !myHand()); drawHand(); toast(myHand() ? ownerName(b.owner) + ' can see your raised hand' : 'Hand lowered', 'info'); }; }

    // ---- simulated live session ----
    const cur = $('#wb-cur', el);
    function side() {
      if (!live) { $('#wb-side', el).innerHTML = ''; return; }
      const real = LiveChat.hands(b), up = s => real.includes(s.id) || hands.has(s.id), all = App.classStudents(b.classId);
      const list = all.filter(up).concat(classKids.filter(s => !up(s))); // raised hands first
      const allow = $('#wb-allow', el), drawOn = !!allow && allow.checked;
      $('#wb-side', el).innerHTML = `<div class="card"><div class="card-head"><h3>${icon('video', 'sm')} Live</h3><span class="badge bad"><span class="bdot"></span>${classKids.length ? Math.max(1, all.length - 3) : 0} joined</span></div>
        <div class="list">${list.map(s => `<div class="li"><span>${avatar(s.name, 'sm')}</span><div class="grow"><div class="li-title">${esc(s.name)}</div><div class="li-sub">${up(s) ? '✋ Hand raised' : 'Watching'}</div></div>${up(s) ? `<button class="btn sm" data-lower="${s.id}">Lower</button>` : ''}</div>`).join('')}</div>
        <div class="li" style="border:0"><div class="grow li-title">Let students draw</div><span class="toggle"><input type="checkbox" id="wb-allow" ${drawOn ? 'checked' : ''}><span></span></span></div></div>`;
      $$('[data-lower]', el).forEach(x => x.onclick = () => { hands.delete(x.dataset.lower); LiveChat.setHand(b, x.dataset.lower, false); side(); });
      $('#wb-allow', el).onchange = e => toast(e.target.checked ? 'Students can now draw on the board' : 'Only you can draw now', 'info');
    }
    if (live || pupil) chat = LiveChat.mount($('#wb-chat', el), { board: b, me: { id: me, name: live ? ownerName(me) : App.me().name }, teacher: live });
    // The teacher's and the student's windows share saved data: show what the other one did
    let seenHands = LiveChat.hands(b);
    const onStorage = e => {
      if (e.key !== null && !/-demo-v1$/.test(e.key)) return;
      const now = board(b.id);
      if (!canEdit) {
        if (!now || !now.shared || !!now.live !== !!b.live) { if (pupil) toast('The live class has ended', 'info'); Nav.route(); return; }
        thumbCache.delete(b.id); b = now; render();
      }
      const h = LiveChat.hands(b);
      if (live) { h.filter(id => !seenHands.includes(id)).forEach(id => toast('✋ ' + ownerName(id) + ' raised a hand', 'info')); side(); }
      if (pupil) { if (seenHands.includes(me) && !h.includes(me)) toast('Your teacher lowered your hand', 'info'); drawHand(); }
      seenHands = h; if (chat) chat.refresh();
    };
    window.addEventListener('storage', onStorage);
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    const watchers = live ? classKids.slice(0, 3).map(s => s.name.split(' ')[0]) : (!canEdit && b.live ? [ownerName(b.owner).replace(/^(Mr|Ms|Mrs|Dr)\.\s*/, '')] : []);
    if (watchers.length) {
      cur.innerHTML = watchers.map((n, i) => `<div class="wb-cursor" data-cur="${i}" style="left:${30 + i * 15}%;top:${40 + i * 8}%"><i style="background:${UI.PALETTE[(i + 1) % UI.PALETTE.length]}"></i>${esc(n)}</div>`).join('');
      let tick = 0;
      timer = setInterval(() => {
        if (!document.body.contains(cur)) { stop(); return; }
        $$('[data-cur]', cur).forEach(c => { c.style.left = (8 + Math.random() * 78) + '%'; c.style.top = (10 + Math.random() * 75) + '%'; });
        tick++;
        if (live && tick % 4 === 0 && classKids.length) { const s = classKids[Math.floor(Math.random() * classKids.length)]; if (!hands.has(s.id)) { hands.add(s.id); toast('✋ ' + s.name.split(' ')[0] + ' raised a hand', 'info'); side(); } }
      }, 1600);
    }
    side();
    const onKey = e => { if (!canEdit || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return; if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); $(e.shiftKey ? '#wb-redo' : '#wb-undo', el).click(); } };
    document.addEventListener('keydown', onKey);
    const ro = new ResizeObserver(size); ro.observe(stage); size();
    return () => { stop(); if (chat) chat.destroy(); window.removeEventListener('storage', onStorage); ro.disconnect(); document.removeEventListener('keydown', onKey); };
  }

  Nav.register('whiteboard', {
    title: 'Whiteboard',
    render(el, param, role) {
      if (param) { const b = board(param); if (b) { const me = App.session().userId; const st2 = App.student(); const visible = b.owner === me || (role === 'student' && b.shared && b.classId === st2.classId) || (role === 'teacher' && b.shared); if (visible) { let cl = null; const open = () => { if (cl) cl(); cl = editor(el, b, role, open); }; open(); return () => cl && cl(); } } el.innerHTML = empty('pen', 'Board not found', 'It may have been deleted or is not shared with you.'); return; }
      const me = App.session().userId;
      let filter = 'all';
      function draw() {
        if (role === 'teacher') {
          const t = App.teacher();
          const mine = boards().filter(b => b.owner === me && (filter === 'all' || (filter === 'shared' ? b.shared : !b.shared))).sort((a, b) => b.updated.localeCompare(a.updated));
          const colleagues = boards().filter(b => b.owner !== me && b.shared && DB.teacherById[b.owner] && t.classes.includes(b.classId));
          el.innerHTML = pageHead('Whiteboard', 'Draw worked examples, share them with your classes and teach live.', `<button class="btn primary" id="wb-new">${icon('plus', 'sm')} New board</button>`) + `
            <div class="toolbar"><div class="chips">${[['all', 'All boards'], ['shared', 'Shared'], ['private', 'Drafts']].map(c => `<button class="chip ${filter === c[0] ? 'active' : ''}" data-f="${c[0]}">${c[1]}</button>`).join('')}</div></div>
            ${mine.length ? `<div class="grid g3">${mine.map(b => card(b, role)).join('')}</div>` : empty('pen', 'No boards here yet', 'Create a board to start drawing.')}
            ${colleagues.length ? `<h3 style="margin:26px 0 12px">Shared by colleagues in your classes</h3><div class="grid g3">${colleagues.map(b => card(b, role)).join('')}</div>` : ''}`;
          $$('[data-f]', el).forEach(x => x.onclick = () => { filter = x.dataset.f; draw(); });
        } else {
          const st2 = App.student();
          const fromT = boards().filter(b => b.shared && b.classId === st2.classId && DB.teacherById[b.owner]).sort((a, b) => (b.live ? 1 : 0) - (a.live ? 1 : 0) || b.updated.localeCompare(a.updated));
          const mine = boards().filter(b => b.owner === me).sort((a, b) => b.updated.localeCompare(a.updated));
          const liveB = fromT.filter(b => b.live);
          el.innerHTML = pageHead('Class Boards', App.isKid() ? 'See what your teacher drew in class, and make your own drawings!' : 'Boards your teachers have shared with ' + esc(st2.classId) + ', and your own notes.', `<button class="btn primary" id="wb-new">${icon('plus', 'sm')} My new board</button>`) + `
            ${liveB.length ? `<div class="callout bad mb">${icon('video')}<span class="grow"><b>Live now:</b> ${esc(liveB[0].title)} with ${esc(ownerName(liveB[0].owner))}</span><button class="btn sm primary" data-open="${liveB[0].id}">Join</button></div>` : ''}
            <h3 style="margin-bottom:12px">From my teachers</h3>${fromT.length ? `<div class="grid g3">${fromT.map(b => card(b, role)).join('')}</div>` : empty('pen', 'No boards shared yet', 'When your teacher shares a board it appears here.')}
            <h3 style="margin:26px 0 12px">My boards</h3>${mine.length ? `<div class="grid g3">${mine.map(b => card(b, role)).join('')}</div>` : `<div class="card">${empty('edit', 'No boards yet', 'Make a copy of a teacher\'s board or start a new one for your own notes.')}</div>`}`;
        }
        $$('[data-open]', el).forEach(x => x.onclick = () => Nav.go('whiteboard', x.dataset.open));
        $('#wb-new', el).onclick = () => newBoard(role);
      }
      draw();
    }
  });

  window.Whiteboard = { thumb, list: owner => boards().filter(b => !owner || b.owner === owner), board };
})();
