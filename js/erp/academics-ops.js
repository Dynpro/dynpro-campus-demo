/* =========================================================================
   ERP academics & community: Admissions CRM, Exam Operations, Timetable
   Generator, Events & Facilities, Statutory Returns, Alumni
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, avatar, fmtDate, inr, stat, status, pageHead, modal, toast, opts, formData, chart, scalesY, PALETTE, bar, drawer, confirmBox } = UI;
  const X = ERPDB;
  const D = () => ERP.db();
  const stu = id => DB.studentById[id];
  const sub = t => `<div class="subtle" style="font-size:12.5px">${t}</div>`;
  const subName = k => DB.subjects[k] ? DB.subjects[k].name : k;

  /* ============================ Admissions CRM ============================ */
  const STAGE_TINT = { Enquiry: 'indigo', 'Campus visit': 'blue', 'Entrance test': 'violet', 'Offer made': 'amber', 'Fee paid': 'good', Lost: 'bad' };
  Nav.register('enquiries', {
    title: 'Admissions CRM',
    render(el, param, role) {
      const L = D().leads; let view = 'board', fg = '', fs = '';
      const open = L.filter(l => !['Fee paid', 'Lost'].includes(l.stage));
      el.innerHTML = pageHead('Admissions CRM', 'Enquiries for 2027-28, from first call to seat confirmed', `<button class="btn" id="cr-x">${icon('download', 'sm')} Export</button><button class="btn primary" id="cr-new">${icon('plus', 'sm')} New enquiry</button>`) + `
        <div class="kpi-row mb">${stat({ icon: 'user', tint: 'indigo', label: 'Open enquiries', value: open.length })}${stat({ icon: 'clock', tint: 'amber', label: 'Follow-ups due', value: open.filter(l => l.next && l.next <= X.TODAY).length, sub: 'today or overdue' })}${stat({ icon: 'check-circle', tint: 'teal', label: 'Seats confirmed', value: L.filter(l => l.stage === 'Fee paid').length })}${stat({ icon: 'trending', tint: 'pink', label: 'Enquiry → seat', value: Math.round(L.filter(l => l.stage === 'Fee paid').length / L.length * 100) + '%' })}</div>
        <div class="grid g2 mb"><div class="card"><div class="card-head"><h3>Funnel</h3></div><div class="chart-box sm"><canvas id="cr-f"></canvas></div></div><div class="card"><div class="card-head"><h3>Where enquiries come from</h3></div><div class="chart-box sm"><canvas id="cr-s"></canvas></div></div></div>
        <div class="row wrap mb" style="gap:10px">${ERP.seg([['board', 'Pipeline'], ['list', 'List']], view)}<select class="select sm" id="cr-g" style="width:auto"><option value="">All grades</option>${opts(['LKG', 'UKG', 'I', 'II', 'III', 'V', 'VI', 'VIII', 'IX', 'XI'])}</select><select class="select sm" id="cr-so" style="width:auto"><option value="">All sources</option>${opts(X.SOURCES)}</select></div><div id="cr-b"></div>`;
      const filt = () => L.filter(l => (!fg || l.grade === fg) && (!fs || l.source === fs));
      const draw = () => {
        const rows = filt(); const b = $('#cr-b', el);
        if (view === 'board') b.innerHTML = `<div class="erp-board">${X.STAGES.concat('Lost').map(st => { const c = rows.filter(l => l.stage === st); return `<div class="erp-col"><div class="erp-col-h"><span class="badge ${STAGE_TINT[st] === 'good' ? 'good' : STAGE_TINT[st] === 'bad' ? 'bad' : ''}">${st}</span><span class="subtle">${c.length}</span></div>${c.map(l => `<button class="erp-card" data-lead="${l.id}"><b>${esc(l.child)}</b><span>Grade ${l.grade} · ${esc(l.source)}</span>${l.next ? `<span class="${l.next <= X.TODAY ? 'down' : 'subtle'}">${icon('clock', 'sm')} ${l.next <= X.TODAY ? 'Follow up now' : fmtDate(l.next, 'short')}</span>` : ''}${l.score != null ? `<span>Test ${l.score}%</span>` : ''}${l.sibling ? '<span class="badge teal">Sibling</span>' : ''}</button>`).join('')}</div>`; }).join('')}</div>`;
        else { b.innerHTML = '<div id="cr-t"></div>'; UI.dataTable($('#cr-t', b), { rows, pageSize: 12, placeholder: 'Search child, parent or ID…', text: l => l.child + ' ' + l.parent + ' ' + l.id, cols: [{ label: 'Child', key: 'child', render: l => `<b>${esc(l.child)}</b>${sub(l.id + ' · grade ' + l.grade)}` }, { label: 'Parent', key: 'parent', render: l => `${esc(l.parent)}${sub(l.phone)}` }, { label: 'Source', key: 'source' }, { label: 'Stage', key: 'stage', render: l => `<span class="badge">${l.stage}</span>` }, { label: 'Next follow-up', key: 'next', render: l => l.next ? `<span class="${l.next <= X.TODAY ? 'down' : ''}">${fmtDate(l.next)}</span>` : '—' }, { label: 'Created', key: 'created', render: l => fmtDate(l.created) }], onRow: l => lead(l) }); }
        $$('[data-lead]', b).forEach(x => x.onclick = () => lead(L.find(l => l.id === x.dataset.lead)));
      };
      ERP.wireSeg(el, v => { view = v; draw(); });
      $('#cr-g', el).onchange = e => { fg = e.target.value; draw(); }; $('#cr-so', el).onchange = e => { fs = e.target.value; draw(); };
      const st = X.STAGES; const reached = st.map((s, i) => L.filter(l => st.indexOf(l.stage) >= i).length);
      chart($('#cr-f', el), { type: 'bar', data: { labels: ['Enquired'].concat(st.slice(1)), datasets: [{ data: [L.length].concat(reached.slice(1)), backgroundColor: PALETTE[0], maxBarThickness: 30 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true }, y: { grid: { display: false } } } } });
      chart($('#cr-s', el), { type: 'doughnut', data: { labels: X.SOURCES, datasets: [{ data: X.SOURCES.map(s => L.filter(l => l.source === s).length), backgroundColor: PALETTE }] }, options: { cutout: '60%', plugins: { legend: { position: 'right' } } } });
      $('#cr-x', el).onclick = () => { UI.download('enquiries.csv', 'ID,Child,Grade,Parent,Phone,Source,Stage,Created,Next follow-up\n' + L.map(l => [l.id, l.child, l.grade, l.parent, l.phone, l.source, l.stage, l.created, l.next || ''].join(',')).join('\n')); toast('Exported'); };
      $('#cr-new', el).onclick = () => modal({ title: 'New enquiry', icon: 'user', size: 'wide', okText: 'Save enquiry', body: `<div class="form-grid"><div class="field"><label>Child’s name</label><input class="input" name="child"></div><div class="field"><label>Grade sought (2027-28)</label><select class="select" name="grade">${opts(DB.grades.map(g => g.id), 'I')}</select></div><div class="field"><label>Parent’s name</label><input class="input" name="parent"></div><div class="field"><label>Phone</label><input class="input" name="phone" placeholder="+91"></div><div class="field"><label>Source</label><select class="select" name="source">${opts(X.SOURCES)}</select></div><div class="field"><label>Current school</label><input class="input" name="prev"></div><div class="field full"><label>Notes</label><input class="input" name="note" placeholder="e.g. wants transport from HSR Layout"></div></div>`,
        onOk: m => { const v = formData(m); if (!v.child || !v.parent) { toast('Enter the child’s and parent’s names', 'bad'); return false; } L.unshift({ id: 'ENQ' + (2401 + L.length + 50), child: v.child, gender: '', grade: v.grade, parent: v.parent, phone: v.phone, source: v.source, stage: 'Enquiry', created: X.TODAY, next: X.addDays(X.TODAY, 1), prevSchool: v.prev, score: null, notes: [{ at: X.TODAY, text: v.note || 'Enquiry created', by: 'Admission Officer' }] }); ERP.log(`New enquiry: ${v.child} (grade ${v.grade})`, 'Admissions CRM'); ERP.save(); toast('Enquiry saved; follow-up set for tomorrow'); Nav.route(); } });
      draw();
      const p = L.find(l => l.id === param); if (p) lead(p);
      function lead(l) {
        const i = X.STAGES.indexOf(l.stage);
        drawer({ title: l.child, body: `<div class="row mb" style="gap:6px"><span class="badge">${l.stage}</span><span class="badge">Grade ${l.grade}</span><span class="badge">${esc(l.source)}</span></div>
          <dl class="kv mb"><dt>Enquiry</dt><dd>${l.id} · ${fmtDate(l.created)}</dd><dt>Parent</dt><dd>${esc(l.parent)}</dd><dt>Phone</dt><dd>${esc(l.phone)}</dd><dt>Current school</dt><dd>${esc(l.prevSchool || '—')}</dd><dt>Entrance test</dt><dd>${l.score != null ? l.score + '%' : '—'}</dd><dt>Next follow-up</dt><dd>${l.next ? fmtDate(l.next) : '—'}</dd>${l.lostReason ? `<dt>Lost because</dt><dd>${esc(l.lostReason)}</dd>` : ''}</dl>
          <div class="row mb" style="gap:4px;flex-wrap:wrap">${X.STAGES.map((s, n) => `<span class="badge ${n < i || l.stage === 'Fee paid' ? 'good' : n === i ? 'warn' : ''}">${s}</span>`).join(icon('chevron-right', 'sm'))}</div>
          <h3 style="margin-bottom:8px">Notes</h3><div class="list mb">${l.notes.map(n => `<div class="li" style="padding:6px 0"><div class="grow" style="font-size:13px">${esc(n.text)}${sub(fmtDate(n.at) + ' · ' + esc(n.by))}</div></div>`).join('')}</div>
          ${!['Fee paid', 'Lost'].includes(l.stage) ? `<div class="field"><label>Add a note / call log</label><input class="input" id="ld-n" placeholder="e.g. Called, visiting Saturday 11 am"></div><div class="row"><input class="input" type="date" id="ld-d" value="${X.addDays(X.TODAY, 2)}" style="max-width:170px"><button class="btn" id="ld-s">Save follow-up</button></div>` : ''}`,
          foot: !['Fee paid', 'Lost'].includes(l.stage) ? `<button class="btn" id="ld-lost">Mark lost</button>${l.stage === 'Offer made' ? `<button class="btn" id="ld-offer">${icon('print', 'sm')} Offer letter</button>` : ''}<button class="btn primary" id="ld-next">${{ Enquiry: 'Visit done', 'Campus visit': 'Test taken', 'Entrance test': 'Make offer', 'Offer made': 'Seat fee paid' }[l.stage]} ${icon('arrow-right', 'sm')}</button>` : l.stage === 'Fee paid' && role === 'admin' ? `<button class="btn primary" data-go="admissions" data-close>${icon('arrow-right', 'sm')} Complete admission</button>` : '',
          onOpen: (d, close) => {
            const save = $('#ld-s', d); if (save) save.onclick = () => { const t = $('#ld-n', d).value.trim(); if (!t) { toast('Write a note', 'bad'); return; } l.notes.push({ at: X.TODAY, text: t, by: 'Admission Officer' }); l.next = $('#ld-d', d).value; ERP.save(); toast('Follow-up saved'); close(); Nav.route(); };
            const nx = $('#ld-next', d); if (nx) nx.onclick = () => { const to = X.STAGES[i + 1];
              const finish = extra => { l.stage = to; l.notes.push({ at: X.TODAY, text: 'Moved to ' + to + (extra || ''), by: 'Admission Officer' }); l.next = to === 'Fee paid' ? null : X.addDays(X.TODAY, 3); if (to === 'Fee paid') ERP.addVoucher('Receipt', '1002', '4004', 25000, `Admission fee · ${l.child} (${l.id})`); ERP.log(`${l.child}: ${to}`, 'Admissions CRM'); ERP.save(); toast(to === 'Fee paid' ? 'Seat confirmed · admission fee posted to Accounts' : 'Moved to ' + to); close(); Nav.route(); };
              if (to === 'Offer made' && l.score == null) { modal({ title: 'Entrance test score', icon: 'award', okText: 'Save & make offer', body: `<div class="field"><label>Score (%)</label><input class="input" type="number" name="s" value="78"></div>`, onOk: m => { l.score = +formData(m).s; finish(' · test ' + l.score + '%'); } }); return; }
              finish(); };
            const lo = $('#ld-lost', d); if (lo) lo.onclick = () => modal({ title: 'Why was this enquiry lost?', icon: 'x-circle', okText: 'Mark lost', body: `<select class="select" name="r">${opts(['Fees too high', 'Chose another school', 'Relocating', 'Distance / transport', 'No seat in grade', 'No response'])}</select>`, onOk: m => { l.stage = 'Lost'; l.lostReason = formData(m).r; l.next = null; ERP.save(); toast('Marked lost', 'info'); close(); Nav.route(); } });
            const of = $('#ld-offer', d); if (of) of.onclick = () => UI.printDoc('Offer letter ' + l.child, `<h1>${esc(DB.school.name)}</h1><div class="meta"><span>Offer of admission · 2027-28</span><span>${fmtDate(X.TODAY)}</span></div><p>Dear ${esc(l.parent)},</p><p>We are pleased to offer <b>${esc(l.child)}</b> a seat in <b>Grade ${l.grade}</b> for the academic year 2027-28${l.score != null ? `, following the entrance assessment (score ${l.score}%)` : ''}.</p><p>Please confirm by paying the admission fee of ₹25,000 within 7 days. The seat is held until ${fmtDate(X.addDays(X.TODAY, 7))}.</p><p>Warm regards,<br>Admissions Office</p>`);
          } });
      }
    }
  });

  /* ============================ Exam operations ============================ */
  const EX_GRADES = ['VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  const paperFor = (g, i) => DB.gradeSubjects(g)[i] || null;
  const PASS = 27; // 33% of 80
  function defaultMark(s, k) { const p = App.pct(s, k); const n = (s.id.charCodeAt(6) * 7 + k.length * 13) % 11 - 5; return Math.max(8, Math.min(80, Math.round(p * 0.8 + n))); }
  const markOf = (cls, k, s) => { const m = (D().examMarks[cls + '|' + k] || {}).marks || {}; return m[s.id] != null ? m[s.id] : defaultMark(s, k); };
  const grade = p => p >= 91 ? 'A1' : p >= 81 ? 'A2' : p >= 71 ? 'B1' : p >= 61 ? 'B2' : p >= 51 ? 'C1' : p >= 41 ? 'C2' : p >= 33 ? 'D' : 'E';
  Nav.register('exam-ops', {
    title: 'Exam Operations',
    render(el, param) {
      const T = X.examTerm;
      el.innerHTML = pageHead('Exam Operations', `${esc(T.name)} · ${fmtDate(T.start, 'short')} – ${fmtDate(T.end)} · Classes VI–XII`);
      return ERP.tabbed(el, [{ id: 'schedule', label: 'Date sheet', icon: 'calendar' }, { id: 'seating', label: 'Seating plan', icon: 'table' }, { id: 'tickets', label: 'Hall tickets', icon: 'ticket' }, { id: 'invigilation', label: 'Invigilation', icon: 'eye' }, { id: 'marks', label: 'Marks & moderation', icon: 'edit' }, { id: 'reportcard', label: 'Report cards', icon: 'file' }], param, (tab, body) => EX[tab](body));
    }
  });
  // Seating plans. A plan maps 'room|row|column' to a student id; only plans edited by hand are saved.
  const Seating = {
    students: g => DB.students.filter(s => s.grade === g).sort((a, b) => a.classId < b.classId ? -1 : a.roll - b.roll),
    keys: () => X.examRooms.flatMap(r => Array.from({ length: r.cols }, (_, c) => Array.from({ length: r.rows }, (_, rw) => [r.id, rw, c].join('|'))).flat()),
    beside(k) { const [r, rw, c] = k.split('|'); return [[r, rw, +c - 1].join('|'), [r, rw, +c + 1].join('|')]; },
    auto(pair) {
      const lists = pair.split('|').map(Seating.students), seats = {};
      Seating.keys().forEach(k => { const s = lists[k.split('|')[2] % 2].shift(); if (s) seats[k] = s.id; });
      return { seats, left: lists[0].length + lists[1].length, edited: false };
    },
    load(pair) {
      const saved = (D().seating || {})[pair]; if (!saved) return Seating.auto(pair);
      // Students who have left lose their seat; students who joined since take a free one, away from their own class if possible
      const all = pair.split('|').flatMap(Seating.students), waiting = new Map(all.map(s => [s.id, s])), keys = Seating.keys(), seats = {};
      keys.forEach(k => { if (waiting.delete(saved[k])) seats[k] = saved[k]; });
      waiting.forEach(s => { const free = keys.filter(k => !seats[k]), k = free.find(f => !Seating.beside(f).some(n => seats[n] && stu(seats[n]).grade === s.grade)) || free[0]; if (k) { seats[k] = s.id; waiting.delete(s.id); } });
      return { seats, left: waiting.size, edited: true };
    },
    move(plan, from, to) { const a = plan.seats[from], b = plan.seats[to]; plan.seats[to] = a; if (b) plan.seats[from] = b; else delete plan.seats[from]; },
    clashes(plan) {
      const keys = new Set(); let pairs = 0;
      Object.keys(plan.seats).forEach(k => { const n = Seating.beside(k)[1]; if (plan.seats[n] && stu(plan.seats[n]).grade === stu(plan.seats[k]).grade) { pairs++; keys.add(k).add(n); } });
      return { pairs, keys };
    },
    save(pair, plan) {
      const d = D(), auto = Seating.auto(pair).seats, ks = Object.keys(plan.seats); d.seating = d.seating || {};
      if (ks.length === Object.keys(auto).length && ks.every(k => auto[k] === plan.seats[k])) delete d.seating[pair]; else d.seating[pair] = Object.assign({}, plan.seats);
    }
  };
  window.ExamSeating = Seating;
  let seatDraft = null; // unsaved edits, kept while other tabs are open
  const EX = {
    schedule(body) {
      const T = X.examTerm;
      body.innerHTML = `<div class="card"><div class="card-head"><h3>Date sheet</h3><span class="subtle">9:30 am – 12:30 pm · reading time 15 min</span><button class="btn sm" id="ds-p">${icon('print', 'sm')} Print</button></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Date</th>${EX_GRADES.map(g => `<th>Class ${g}</th>`).join('')}</tr></thead><tbody>${T.papers.map(([d], i) => `<tr><td><b>${fmtDate(d)}</b>${sub(new Date(d + 'T00:00').toLocaleDateString('en-IN', { weekday: 'long' }))}</td>${EX_GRADES.map(g => `<td>${paperFor(g, i) ? UI.subjectChip(paperFor(g, i)) : '<span class="subtle">—</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
      $('#ds-p', body).onclick = () => UI.printDoc('Date sheet', `<h1>${esc(T.name)}</h1><div class="meta"><span>${esc(DB.school.name)}</span><span>9:30 am – 12:30 pm</span></div><table><tr><th>Date</th>${EX_GRADES.map(g => `<th>${g}</th>`).join('')}</tr>${T.papers.map(([d], i) => `<tr><td>${fmtDate(d)}</td>${EX_GRADES.map(g => `<td>${paperFor(g, i) ? subName(paperFor(g, i)) : '—'}</td>`).join('')}</tr>`).join('')}</table>`);
    },
    seating(body, pair) {
      const draft = seatDraft; pair = draft ? draft.pair : pair || 'IX|X'; const [g1] = pair.split('|'), names = { 'IX|X': 'Classes IX and X', 'VI|VII': 'Classes VI and VII', 'VIII|IX': 'Classes VIII and IX', 'XI|XII': 'Classes XI and XII' };
      const plan = draft ? draft.plan : Seating.load(pair), clash = Seating.clashes(plan), sel = draft && draft.sel;
      const inRoom = r => Object.keys(plan.seats).filter(k => k.startsWith(r.id + '|')).length;
      const used = X.examRooms.filter(r => inRoom(r) || (draft && draft.rooms.includes(r.id))), spare = X.examRooms.filter(r => !used.includes(r));
      const place = k => { const [r, rw, c] = k.split('|'); return `${r}, row ${+rw + 1}, column ${+c + 1}`; };
      const count = Object.keys(plan.seats).length, pairs = clash.pairs === 1 ? '1 pair of neighbours writes' : clash.pairs + ' pairs of neighbours write';
      const seat = (r, rw, c) => {
        const k = [r.id, rw, c].join('|'), s = stu(plan.seats[k]), cls = `erp-seat ${s ? (s.grade === g1 ? 'a' : 'b') : 'empty'}${clash.keys.has(k) ? ' clash' : ''}${sel === k ? ' sel' : ''}`;
        const inner = s ? `${s.classId}<b>${s.roll}</b>` : '', tip = s ? `${esc(s.name)} · ${s.classId}` : '';
        return draft ? `<button type="button" class="${cls}" data-seat="${k}" ${s ? 'draggable="true"' : ''} aria-pressed="${sel === k}" title="${tip || 'Empty seat'}" aria-label="${s ? `${tip} roll ${s.roll}` : 'Empty seat'}, ${place(k)}">${inner}</button>` : `<span class="${cls}" title="${tip}">${inner}</span>`;
      };
      const picked = sel && stu(plan.seats[sel]);
      body.innerHTML = `<div class="row mb wrap" style="gap:10px"><select class="select" id="se-p" style="width:auto" aria-label="Classes" ${draft ? 'disabled' : ''}>${opts(Object.entries(names), pair)}</select>${draft
          ? `${spare.length ? `<select class="select" id="se-room" style="width:auto" aria-label="Add a room">${opts([['', 'Add a room…']].concat(spare.map(r => [r.id, `${r.id} (${r.rows * r.cols} seats)`])), '')}</select>` : ''}<div class="grow"></div><button class="btn" id="se-auto">${icon('refresh', 'sm')} Reset to automatic</button><button class="btn" id="se-cancel">Cancel</button><button class="btn primary" id="se-save">${icon('check', 'sm')} Save plan</button>`
          : `<span class="subtle">${plan.edited ? 'This plan was edited by hand.' : 'Alternate columns seat different classes so neighbours never write the same paper.'}</span><div class="grow"></div><button class="btn" id="se-edit">${icon('edit', 'sm')} Edit plan</button><button class="btn" id="se-pr">${icon('print', 'sm')} Print door charts</button>`}</div>
        ${draft ? `<div class="callout mb erp-seat-help" aria-live="polite">${icon('info')}<span>${picked ? `<b>${esc(picked.name)}</b> (${picked.classId}, roll ${picked.roll}) is in ${place(sel)}. Click an empty seat to move them, or another student to swap.` : 'Click a student, then click the seat to move them to. You can also drag. Choosing an occupied seat swaps the two students.'}</span></div>` : ''}
        ${plan.left ? `<div class="callout bad mb">${icon('alert')}<span>${plan.left} students do not fit; add a room.</span></div>` : `<div class="callout ${clash.pairs ? 'warn' : 'good'} mb">${icon(clash.pairs ? 'alert' : 'check-circle')}<span>${count} students seated in ${X.examRooms.filter(inRoom).length} rooms.${clash.pairs ? ` ${pairs} the same paper; their seats are outlined in red.` : ''}</span></div>`}
        <div class="grid g2">${used.map(r => `<div class="card"><div class="card-head"><h3>${r.id}</h3><span class="subtle">${inRoom(r)} / ${r.rows * r.cols} seats</span></div><div class="erp-seats" style="grid-template-columns:repeat(${r.cols},minmax(0,1fr))">${Array.from({ length: r.rows }, (_, rw) => Array.from({ length: r.cols }, (_, c) => seat(r, rw, c)).join('')).join('')}</div></div>`).join('')}</div>`;
      const redraw = focus => { EX.seating(body, pair); const f = focus && $$('[data-seat]', body).find(b => b.dataset.seat === focus); if (f) f.focus({ preventScroll: true }); };
      if (!draft) {
        $('#se-p', body).onchange = e => EX.seating(body, e.target.value);
        $('#se-edit', body).onclick = () => { seatDraft = { pair, plan, sel: null, rooms: used.map(r => r.id) }; redraw(); };
        $('#se-pr', body).onclick = () => UI.printDoc('Seating plan', used.map(r => `<h2>Room ${r.id}</h2><table>${Object.keys(plan.seats).map(k => k.split('|')).filter(k => k[0] === r.id).sort((a, b) => a[2] - b[2] || a[1] - b[1]).map(k => { const s = stu(plan.seats[k.join('|')]); return `<tr><td>Row ${+k[1] + 1}, column ${+k[2] + 1}</td><td>${esc(s.name)}</td><td>${s.classId}</td><td>Roll ${s.roll}</td></tr>`; }).join('')}</table>`).join(''));
        return;
      }
      const move = (from, to) => { Seating.move(plan, from, to); draft.sel = null; redraw(to); };
      $$('[data-seat]', body).forEach(b => {
        const k = b.dataset.seat;
        b.onclick = () => { if (draft.sel && draft.sel !== k) return move(draft.sel, k); if (!plan.seats[k]) return; draft.sel = draft.sel ? null : k; redraw(k); };
        b.ondragstart = e => { e.dataTransfer.setData('text/plain', k); e.dataTransfer.effectAllowed = 'move'; };
        b.ondragover = e => { e.preventDefault(); b.classList.add('over'); }; b.ondragleave = () => b.classList.remove('over');
        b.ondrop = e => { e.preventDefault(); b.classList.remove('over'); const from = e.dataTransfer.getData('text/plain'); if (plan.seats[from] && from !== k) move(from, k); };
      });
      const room = $('#se-room', body); if (room) room.onchange = e => { draft.rooms.push(e.target.value); redraw(); };
      $('#se-auto', body).onclick = () => { draft.plan = Seating.auto(pair); draft.sel = null; draft.rooms = []; redraw(); toast('Automatic plan restored; save to keep it', 'info'); };
      $('#se-cancel', body).onclick = () => { seatDraft = null; redraw(); };
      $('#se-save', body).onclick = () => { Seating.save(pair, plan); seatDraft = null; ERP.log(`Updated seating plan for ${names[pair]}`, 'Exams'); ERP.save(); redraw(); toast('Seating plan saved'); };
    },
    tickets(body, cls) {
      cls = cls || 'X-A'; const list = App.classStudents(cls); const g = cls.split('-')[0];
      body.innerHTML = `<div class="row mb"><select class="select" id="ht-c" style="width:auto">${opts(DB.sections.filter(s => EX_GRADES.includes(s.id.split('-')[0])).map(s => s.id), cls)}</select><span class="subtle">${list.length} students</span><div class="grow"></div><button class="btn primary" id="ht-p">${icon('print', 'sm')} Print hall tickets</button></div>
        <div class="grid g3">${list.slice(0, 6).map(s => `<div class="card"><div class="row mb">${avatar(s.name)}<div><b>${esc(s.name)}</b>${sub(s.classId + ' · Roll ' + s.roll)}</div></div><dl class="kv"><dt>Exam roll no.</dt><dd class="mono">DPC27-${g}-${String(s.roll).padStart(3, '0')}${s.section}</dd><dt>Papers</dt><dd>${X.examTerm.papers.filter((p, i) => paperFor(g, i)).length}</dd></dl></div>`).join('')}</div>${list.length > 6 ? `<p class="subtle mt">and ${list.length - 6} more in the printout.</p>` : ''}`;
      $('#ht-c', body).onchange = e => EX.tickets(body, e.target.value);
      $('#ht-p', body).onclick = () => UI.printDoc('Hall tickets ' + cls, list.map(s => `<div class="box"><b>${esc(DB.school.name)} · Admit card</b><br>${esc(X.examTerm.name)}<br><br><b>${esc(s.name)}</b> · ${s.classId} · Exam roll no. DPC27-${g}-${String(s.roll).padStart(3, '0')}${s.section}<table>${X.examTerm.papers.map(([d], i) => paperFor(g, i) ? `<tr><td>${fmtDate(d)}</td><td>${subName(paperFor(g, i))}</td><td>9:30 am</td></tr>` : '').join('')}</table>Signature of principal: ____________</div>`).join(''));
    },
    invigilation(body) {
      const T = X.examTerm; const inv = D().invigilation; const rooms = X.examRooms.slice(0, 8).map(r => r.id).concat(['Hall A', 'Hall B']);
      const load = id => Object.values(inv).reduce((n, day) => n + Object.values(day).filter(p => p.includes(id)).length, 0);
      const auto = () => { T.papers.forEach(([d], i) => { inv[d] = inv[d] || {}; const busy = new Set(); rooms.forEach(rm => { if ((inv[d][rm] || []).length === 2) { inv[d][rm].forEach(t => busy.add(t)); return; } const today = new Set(EX_GRADES.map(g => paperFor(g, i)));
        const pick = DB.teachers.filter(t => t.status !== 'On Leave' && !busy.has(t.id) && !t.subjects.some(s => today.has(s))).sort((a, b) => load(a.id) - load(b.id)).slice(0, 2); pick.forEach(t => busy.add(t.id)); inv[d][rm] = pick.map(t => t.id); }); }); ERP.log('Auto-assigned invigilation duties', 'Exams'); ERP.save(); EX.invigilation(body); toast('Duties assigned; teachers notified'); };
      const done = T.papers.every(([d]) => inv[d] && rooms.every(r => (inv[d][r] || []).length === 2));
      body.innerHTML = `<div class="row mb"><span class="subtle">Two invigilators a room. Teachers are never placed on the day their own subject is written.</span><div class="grow"></div><button class="btn primary" id="iv-a">${icon('sparkles', 'sm')} ${done ? 'Re-balance' : 'Auto-assign'}</button></div>
        <div class="grid g-2-1"><div class="table-wrap"><table class="tbl"><thead><tr><th>Room</th>${T.papers.map(([d]) => `<th>${fmtDate(d, 'short')}</th>`).join('')}</tr></thead><tbody>${rooms.map(rm => `<tr><td><b>${rm}</b></td>${T.papers.map(([d]) => { const p = (inv[d] || {})[rm] || []; return `<td style="font-size:12px">${p.length ? p.map(t => esc(DB.teacherById[t].name)).join('<br>') : '<span class="down">—</span>'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
        <div class="card"><div class="card-head"><h3>Duties per teacher</h3></div><div class="list">${DB.teachers.map(t => `<div class="li" style="padding:6px 0"><div class="grow" style="font-size:13px">${esc(t.full)}</div><b>${load(t.id)}</b></div>`).join('')}</div></div></div>`;
      $('#iv-a', body).onclick = () => { if (done) Object.keys(inv).forEach(k => delete inv[k]); auto(); };
    },
    marks(body, cls, k) {
      cls = cls || 'VIII-A'; const g = cls.split('-')[0]; k = DB.gradeSubjects(g).includes(k) ? k : DB.gradeSubjects(g)[0];
      const key = cls + '|' + k; const E = (D().examMarks[key] = D().examMarks[key] || { marks: {}, locked: false, grace: 0 });
      const list = App.classStudents(cls); const m = s => markOf(cls, k, s);
      const vals = list.map(m); const avg = vals.reduce((a, v) => a + v, 0) / (vals.length || 1); const pass = vals.filter(v => v >= PASS).length;
      body.innerHTML = `<div class="row wrap mb" style="gap:10px"><select class="select" id="mk-c" style="width:auto">${opts(DB.sections.filter(s => EX_GRADES.includes(s.id.split('-')[0])).map(s => s.id), cls)}</select><select class="select" id="mk-s" style="width:auto">${opts(DB.gradeSubjects(g).map(x => [x, subName(x)]), k)}</select>${E.locked ? status('Published') : status('Draft')}<div class="grow"></div>${E.locked ? `<button class="btn" id="mk-u">${icon('undo', 'sm')} Unlock</button>` : `<button class="btn" id="mk-g">${icon('sparkles', 'sm')} Moderate</button><button class="btn primary" id="mk-l">${icon('lock', 'sm')} Lock & publish</button>`}</div>
        <div class="kpi-row mb">${stat({ icon: 'chart', tint: 'indigo', label: 'Class average', value: Math.round(avg) + ' / 80' })}${stat({ icon: 'check-circle', tint: 'teal', label: 'Passed', value: pass + ' / ' + list.length, sub: 'pass mark ' + PASS })}${stat({ icon: 'award', tint: 'amber', label: 'Highest', value: Math.max(...vals) })}${stat({ icon: 'alert', tint: 'pink', label: 'Below pass', value: list.length - pass, sub: E.grace ? 'after ' + E.grace + ' grace' : '' })}</div>
        <div class="grid g-2-1"><div class="table-wrap"><table class="tbl"><thead><tr><th>Roll</th><th>Student</th><th class="num">Marks (80)</th><th class="num">%</th><th>Grade</th></tr></thead><tbody>${list.map(s => { const v = m(s); return `<tr><td>${s.roll}</td><td>${esc(s.name)}</td><td class="num">${E.locked ? `<b>${v}</b>` : `<input class="input sm" type="number" min="0" max="80" value="${v}" data-mk="${s.id}" style="width:70px;text-align:right">`}</td><td class="num">${Math.round(v / 80 * 100)}</td><td><span class="badge ${v < PASS ? 'bad' : ''}">${grade(v / 80 * 100)}</span></td></tr>`; }).join('')}</tbody></table></div>
        <div class="card"><div class="card-head"><h3>Distribution</h3></div><div class="chart-box"><canvas id="mk-h"></canvas></div></div></div>`;
      $('#mk-c', body).onchange = e => EX.marks(body, e.target.value, k); $('#mk-s', body).onchange = e => EX.marks(body, cls, e.target.value);
      $$('[data-mk]', body).forEach(i => i.onchange = () => { E.marks[i.dataset.mk] = Math.max(0, Math.min(80, +i.value)); ERP.save(); EX.marks(body, cls, k); });
      const bands = ['0–26', '27–39', '40–51', '52–63', '64–71', '72–80'], edges = [[0, 26], [27, 39], [40, 51], [52, 63], [64, 71], [72, 80]];
      chart($('#mk-h', body), { type: 'bar', data: { labels: bands, datasets: [{ data: edges.map(([a, b]) => vals.filter(v => v >= a && v <= b).length), backgroundColor: edges.map(([a]) => a < PASS ? '#DC2626' : PALETTE[0]), maxBarThickness: 30 }] }, options: { plugins: { legend: { display: false } }, scales: scalesY() } });
      const g2 = $('#mk-g', body); if (g2) g2.onclick = () => modal({ title: 'Moderate marks', icon: 'sparkles', okText: 'Apply grace marks', body: `<p class="muted">Raise students who are just below the pass mark. Grace is recorded and shown to the exam committee.</p><div class="field"><label>Maximum grace marks</label><input class="input" type="number" name="g" value="3" min="1" max="5"></div><p class="subtle">${list.filter(s => m(s) < PASS && m(s) >= PASS - 3).length} student(s) within 3 marks of passing.</p>`, onOk: md => { const gr = +formData(md).g; let n = 0; list.forEach(s => { const v = m(s); if (v < PASS && v >= PASS - gr) { E.marks[s.id] = PASS; n++; } }); E.grace = gr; ERP.log(`Moderated ${cls} ${subName(k)}: ${n} student(s) given grace`, 'Exams'); ERP.save(); toast(`${n} student(s) moderated to pass`); EX.marks(body, cls, k); } });
      const lk = $('#mk-l', body); if (lk) lk.onclick = () => { list.forEach(s => { if (E.marks[s.id] == null) E.marks[s.id] = m(s); }); E.locked = true; ERP.log(`Published ${cls} ${subName(k)} marks`, 'Exams'); ERP.save(); toast('Marks locked and published to report cards'); EX.marks(body, cls, k); };
      const un = $('#mk-u', body); if (un) un.onclick = () => { E.locked = false; ERP.save(); EX.marks(body, cls, k); };
    },
    reportcard(body, sid) {
      const s = stu(sid) || stu('STU0801'); const subs = Object.keys(s.marks); const best = (k, ids) => Math.max(...ids.map(a => App.marks(s, k, a) / DB.assessments.find(x => x.id === a).max));
      const rows = subs.map(k => { const pt = Math.round(best(k, ['UT1', 'UT2', 'UT3']) * 10 * 10) / 10; const nb = Math.min(5, Math.round(App.pct(s, k) / 20 * 10) / 10); const se = Math.min(5, Math.round((App.marks(s, k, 'ASG') / 20) * 5 * 10) / 10); const hy = Math.round(App.marks(s, k, 'HY') * 10) / 10; const tot = Math.round(pt + nb + se + hy); return { k, pt, nb, se, hy, tot, g: grade(tot) }; });
      const co = [['Work education', 'A'], ['Art education', s.ability > 0.7 ? 'A' : 'B'], ['Health & physical education', 'A'], ['Discipline', s.attendance > 90 ? 'A' : 'B']];
      const html = `<table><tr><th>Subject</th><th>Periodic test (10)</th><th>Notebook (5)</th><th>Subject enrichment (5)</th><th>Half-yearly (80)</th><th>Total (100)</th><th>Grade</th></tr>${rows.map(r => `<tr><td>${esc(subName(r.k))}</td><td>${r.pt}</td><td>${r.nb}</td><td>${r.se}</td><td>${r.hy}</td><td><b>${r.tot}</b></td><td>${r.g}</td></tr>`).join('')}</table><h3>Co-scholastic areas</h3><table>${co.map(c => `<tr><td>${c[0]}</td><td>${c[1]}</td></tr>`).join('')}</table><p>Attendance: ${s.attendance}% · Class teacher’s remarks: ${App.overall(s) > 80 ? 'Consistent and curious learner. Keep it up!' : 'Steady effort; regular revision will help.'}</p>`;
      body.innerHTML = `<div class="row mb"><input class="input" id="rc-s" list="rc-l" value="${s.id}" style="max-width:240px"><datalist id="rc-l">${DB.students.filter(x => EX_GRADES.includes(x.grade) || ['III', 'IV', 'V'].includes(x.grade)).slice(0, 500).map(x => `<option value="${x.id}">${esc(x.name)} · ${x.classId}</option>`).join('')}</datalist><button class="btn" id="rc-g">Open</button><div class="grow"></div><button class="btn primary" id="rc-p">${icon('print', 'sm')} Print report card</button></div>
        <div class="card"><div class="row mb">${avatar(s.name, 'lg')}<div><h2>${esc(s.name)}</h2>${sub(`${s.id} · ${s.classId} · Roll ${s.roll} · Term 1 (CBSE format)`)}</div></div><div class="table-wrap">${html.replace(/<table>/g, '<table class="tbl">').replace(/<h3>/, '<h3 class="mt" style="margin-bottom:8px">')}</div></div>`;
      $('#rc-g', body).onclick = () => EX.reportcard(body, $('#rc-s', body).value.trim());
      $('#rc-p', body).onclick = () => UI.printDoc('Report card ' + s.name, `<h1>${esc(DB.school.name)}</h1><div class="meta"><span>${DB.school.affiliation} · Report card ${DB.school.currentYear} · Term 1</span><span>${esc(s.name)} · ${s.classId} · Roll ${s.roll}</span></div>${html}<p style="margin-top:40px">Class teacher ____________ &nbsp;&nbsp; Principal ____________ &nbsp;&nbsp; Parent ____________</p>`);
    }
  };

  /* ============================ Timetable generator ============================ */
  Nav.register('timetable-gen', {
    title: 'Timetable Generator',
    render(el) {
      // The Group Admin can build one for any campus in view. The campus office builds its own.
      const cs = App.role === 'group' ? GroupAdmin.campuses() : [SIS.campus(SIS.MAIN)]; if (!cs.length) { el.innerHTML = pageHead('Timetable Generator') + UI.empty('school', 'No active campus here', 'Choose another school or campus at the top.'); return; }
      let cid = cs[0].id, src = GroupScreens.timetableOf(cid), sec = src.classes.includes('VIII-A') ? 'VIII-A' : src.classes[0], result = null;
      const draftKey = () => cid === SIS.MAIN ? sec : cid + '|' + sec;
      const defaults = g => { return Object.assign({}, DB.weekly(g), { Games: 2, Library: 1, Art: 1, Music: 1 }); };
      let counts = defaults(sec.split('-')[0]); let rules = { maxRun: 2, maxDay: 6 };
      // The teacher who now gives this class most of its lessons in the subject
      const teacherFor = (k, s) => { const n = {}; DB.days.forEach(d => { for (let p = 0; p < 8; p++) { const c = src.cell(s, d, p); if (c && c.subject === k && c.teacher) n[c.teacher] = (n[c.teacher] || 0) + 1; } }); const top = Object.keys(n).sort((a, b) => n[b] - n[a])[0]; return src.teachers.find(t => t.id === top) || src.teachers.find(t => t.subjects.includes(k)); };
      function generate() {
        const slots = []; DB.days.forEach(d => { for (let p = 0; p < (d === 'Sat' ? 4 : 8); p++) slots.push([d, p]); });
        const need = Object.entries(counts).flatMap(([k, n]) => Array(Math.max(0, n)).fill(k));
        // Teachers already teaching another section in each slot, and who can teach each subject (usual teacher first)
        const busy = {}, week = {}; src.all.filter(o => o !== sec).forEach(o => DB.days.forEach(d => { for (let p = 0; p < 8; p++) { const c = src.cell(o, d, p); if (c && c.teacher) { (busy[d + p] = busy[d + p] || new Set()).add(c.teacher); week[c.teacher] = (week[c.teacher] || 0) + 1; } } }));
        const pref = {}; Object.keys(counts).forEach(k => { const u = teacherFor(k, sec); pref[k] = DB.subjects[k] && u ? [u].concat(src.teachers.filter(t => t !== u && t.subjects.includes(k))) : []; });
        let best = null;
        for (let attempt = 0; attempt < 80; attempt++) {
          const pool = need.slice().sort(() => Math.random() - 0.5); const grid = {}; DB.days.forEach(d => { grid[d] = Array(8).fill(null); }); let clashes = 0; const dayLoad = {}, load = Object.assign({}, week); let freeLeft = slots.length - need.length;
          slots.forEach(([d, p]) => {
            const free = t => (dayLoad[t.id + d] || 0) < rules.maxDay && (load[t.id] || 0) < GroupScreens.MAX_PERIODS && !(busy[d + p] && busy[d + p].has(t.id));
            let chosen = null;
            let idx = pool.findIndex(k => { const prev = grid[d].slice(Math.max(0, p - rules.maxRun), p); if (prev.length === rules.maxRun && prev.every(c => c && c.subject === k)) return false; if (!pref[k].length) { chosen = null; return true; } chosen = pref[k].find(free) || null; return !!chosen; });
            // Nothing fits: use a free period while spare slots remain, otherwise force a clash
            if (idx < 0 && pool.length && freeLeft > 0) { freeLeft--; return; }
            if (idx < 0) { idx = pool.length ? 0 : -1; if (idx === 0) { clashes++; chosen = pref[pool[0]][0] || null; } }
            if (idx < 0) return; const k = pool.splice(idx, 1)[0]; const t = chosen; if (t) { dayLoad[t.id + d] = (dayLoad[t.id + d] || 0) + 1; load[t.id] = (load[t.id] || 0) + 1; }
            grid[d][p] = { subject: k, teacher: t ? t.id : null };
          });
          const score = clashes * 10 + pool.length;
          if (!best || score < best.score) best = { grid, clashes, unplaced: pool.length, score };
          if (score === 0) break;
        }
        return best;
      }
      const draw = () => {
        const g = sec.split('-')[0]; const total = Object.values(counts).reduce((a, n) => a + +n, 0); const slotsN = 5 * 8 + 4;
        el.innerHTML = pageHead('Timetable Generator', 'Build a clash-free weekly timetable from rules, then save it as a draft for next term', `<button class="btn" data-go="timetable">${icon('calendar', 'sm')} Current timetables</button>`) + `
          <div class="grid g-1-2"><div class="card"><div class="card-head"><h3>Rules</h3></div>${cs.length > 1 ? `<div class="field"><label for="tg-c">Campus</label><select class="select" id="tg-c">${opts(SISUI.campusOpts(cs), cid)}</select></div>` : ''}<div class="field"><label>Section</label><select class="select" id="tg-s">${opts(src.classes, sec)}</select></div>
            <div class="form-grid"><div class="field"><label>Max same subject in a row</label><input class="input" type="number" id="tg-r" value="${rules.maxRun}" min="1" max="3"></div><div class="field"><label>Max periods a teacher a day</label><input class="input" type="number" id="tg-d" value="${rules.maxDay}" min="3" max="8"></div></div>
            <h3 style="margin:6px 0 8px">Periods a week</h3><div class="form-grid">${Object.entries(counts).map(([k, n]) => `<div class="field"><label>${esc(subName(k))}</label><input class="input sm" type="number" min="0" max="10" data-c="${k}" value="${n}"></div>`).join('')}</div>
            <div class="callout ${total === slotsN ? 'good' : 'warn'}">${icon(total === slotsN ? 'check-circle' : 'info')}<span>${total} of ${slotsN} weekly periods allocated${total !== slotsN ? ' · ' + (total < slotsN ? (slotsN - total) + ' will be free periods' : (total - slotsN) + ' too many') : ''}</span></div>
            <button class="btn primary block mt" id="tg-g">${icon('sparkles', 'sm')} Generate timetable</button></div>
          <div class="card"><div class="card-head"><h3>${result ? 'Generated timetable · ' + sec + (cs.length > 1 ? ', ' + esc(SIS.campus(cid).name) : '') : 'Result'}</h3>${result ? `${result.clashes ? `<span class="badge bad">${result.clashes} clash(es)</span>` : '<span class="badge good">No teacher clashes</span>'}<button class="btn sm" id="tg-again">${icon('refresh', 'sm')} Regenerate</button><button class="btn sm primary" id="tg-save">${icon('check', 'sm')} Save draft</button>` : ''}</div>
            ${result ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Day</th>${[1, 2, 3, 4, 5, 6, 7, 8].map(p => `<th>P${p}</th>`).join('')}</tr></thead><tbody>${DB.days.map(d => `<tr><td><b>${d}</b></td>${result.grid[d].map(c => `<td style="font-size:12px">${c ? `${DB.subjects[c.subject] ? `<span class="subject-chip"><i style="background:${DB.subjects[c.subject].color}"></i>${esc(subName(c.subject))}</span>` : esc(c.subject)}${c.teacher ? `<div class="subtle">${esc((src.teachers.find(t => t.id === c.teacher) || { name: '' }).name.replace(/^(Mr|Mrs|Ms|Dr)\. /, '').split(' ')[0])}</div>` : ''}` : '<span class="subtle">—</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
              <div class="subtle mt" style="font-size:12.5px">Checked against all ${src.all.length - 1} other sections at this campus so no teacher is in two rooms at once.${D().ttDrafts[draftKey()] ? ' A draft is already saved for this section.' : ''}</div>` : UI.empty('calendar', 'No timetable yet', 'Set the rules and click Generate.')}</div></div>`;
        if ($('#tg-c', el)) $('#tg-c', el).onchange = e => { cid = e.target.value; src = GroupScreens.timetableOf(cid); if (!src.classes.includes(sec)) sec = src.classes[0]; counts = defaults(sec.split('-')[0]); result = null; draw(); };
        $('#tg-s', el).onchange = e => { sec = e.target.value; counts = defaults(sec.split('-')[0]); result = null; draw(); };
        $$('[data-c]', el).forEach(i => i.onchange = () => { counts[i.dataset.c] = +i.value; result = null; draw(); });
        $('#tg-r', el).onchange = e => { rules.maxRun = +e.target.value; }; $('#tg-d', el).onchange = e => { rules.maxDay = +e.target.value; };
        $('#tg-g', el).onclick = () => { result = generate(); draw(); toast(result.clashes ? `Generated with ${result.clashes} clash(es); try relaxing a rule` : 'Clash-free timetable generated'); };
        const ag = $('#tg-again', el); if (ag) ag.onclick = () => { result = generate(); draw(); };
        const sv = $('#tg-save', el); if (sv) sv.onclick = () => { D().ttDrafts[draftKey()] = result.grid; ERP.log(`Saved draft timetable for ${sec}${cs.length > 1 ? ' at ' + SIS.campus(cid).name : ''}`, 'Timetable'); ERP.save(); toast('Draft saved for Term 1, 2027-28'); draw(); };
      };
      draw();
    }
  });

  /* ============================ Events & facilities ============================ */
  Nav.register('events', {
    title: 'Events & Facilities',
    render(el, param, role) {
      el.innerHTML = pageHead('Events & Facilities', 'School calendar, holidays, trips and room bookings in one place', `<button class="btn primary" id="ev-b">${icon('plus', 'sm')} Book a facility</button>${role === 'admin' ? `<button class="btn" id="ev-n">${icon('plus', 'sm')} Add event</button>` : ''}`);
      $('#ev-b', el).onclick = () => bookModal(role);
      const ne = $('#ev-n', el); if (ne) ne.onclick = () => modal({ title: 'Add event', icon: 'calendar', body: `<div class="form-grid"><div class="field full"><label>Title</label><input class="input" name="title"></div><div class="field"><label>Date</label><input class="input" type="date" name="date" value="${X.addDays(X.TODAY, 7)}"></div><div class="field"><label>Type</label><select class="select" name="type">${opts(['Academic', 'Cultural', 'Sports', 'Trip', 'Safety', 'Exam', 'Meeting'])}</select></div><div class="field"><label>Venue</label><input class="input" name="venue" value="Auditorium"></div><div class="field"><label>Owner</label><input class="input" name="owner" value="Campus Admin"></div><div class="field full"><label class="row" style="gap:8px"><input type="checkbox" name="notify" value="y" checked> Notify parents in the app</label></div></div>`,
        onOk: m => { const v = formData(m); if (!v.title) { toast('Enter a title', 'bad'); return false; } D().events.push({ id: ERP.nextId('EV'), date: v.date, end: v.date, title: v.title, type: v.type, venue: v.venue, owner: v.owner }); ERP.log(`Added event ${v.title}`, 'Events'); ERP.save(); toast(v.notify.length ? 'Event added; parents notified' : 'Event added'); Nav.route(); } });
      return ERP.tabbed(el, [{ id: 'calendar', label: 'Calendar', icon: 'calendar' }, { id: 'bookings', label: 'Facility bookings', icon: 'pin' }], param, (tab, body) => tab === 'calendar' ? calendar(body, '2026-12') : bookings(body, role));
    }
  });
  function calendar(body, ym) {
    const [y, m] = ym.split('-').map(Number); const first = new Date(y, m - 1, 1); const days = new Date(y, m, 0).getDate(); const lead = (first.getDay() + 6) % 7;
    const dstr = n => `${y}-${String(m).padStart(2, '0')}-${String(n).padStart(2, '0')}`;
    const ev = D().events, hol = D().holidays, bk = D().bookings.filter(b => b.status !== 'Rejected');
    const TYPE = { Academic: 'info', Cultural: 'violet', Sports: 'good', Trip: 'teal', Safety: 'warn', Exam: 'bad', Meeting: '' };
    const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`, prev = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
    body.innerHTML = `<div class="card"><div class="card-head"><button class="icon-btn" id="cl-p">${icon('chevron-left')}</button><h3 style="flex:0">${UI.MONTHS[m - 1]} ${y}</h3><button class="icon-btn" id="cl-n">${icon('chevron-right')}</button><span class="subtle">${ev.filter(e => e.date.startsWith(ym)).length} events · ${hol.filter(h => h.date.startsWith(ym)).length} holidays</span></div>
      <div class="erp-cal">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<div class="erp-cal-h">${d}</div>`).join('')}${Array(lead).fill('<div class="erp-cal-d off"></div>').join('')}${Array.from({ length: days }, (_, i) => { const ds = dstr(i + 1); const h = hol.filter(x => x.date === ds); const e = ev.filter(x => x.date <= ds && x.end >= ds); const b = bk.filter(x => x.date === ds);
        return `<div class="erp-cal-d ${ds === X.TODAY ? 'today' : ''} ${h.length || new Date(ds + 'T00:00').getDay() === 0 ? 'hol' : ''}"><b>${i + 1}</b>${h.map(x => `<span class="erp-ev hol">${esc(x.name)}</span>`).join('')}${e.map(x => `<span class="erp-ev ${TYPE[x.type] || ''}" title="${esc(x.venue + ' · ' + x.owner)}">${esc(x.title)}</span>`).join('')}${b.length ? `<span class="subtle" style="font-size:11px">${b.length} booking${b.length > 1 ? 's' : ''}</span>` : ''}</div>`; }).join('')}</div></div>`;
    $('#cl-p', body).onclick = () => calendar(body, prev); $('#cl-n', body).onclick = () => calendar(body, next);
  }
  function bookings(body, role) {
    const B = D().bookings;
    body.innerHTML = `<div class="grid g-2-1"><div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Facility</th><th>When</th><th>Booked by</th><th>Purpose</th><th>Status</th></tr></thead><tbody>${B.slice().sort((a, b) => a.date < b.date ? -1 : 1).map(b => `<tr><td><b>${esc(b.facility)}</b></td><td>${fmtDate(b.date, 'short')} · ${b.from}–${b.to}</td><td>${esc(b.by)}</td><td>${esc(b.purpose)}</td><td>${status(b.status || 'Confirmed')}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="card"><div class="card-head"><h3>Today’s availability</h3></div><div class="list">${X.facilities.map(f => { const t = B.filter(b => b.facility === f && b.date === X.TODAY && b.status !== 'Rejected'); return `<div class="li" style="padding:7px 0"><div class="grow" style="font-size:13px">${esc(f)}</div>${t.length ? `<span class="badge warn">${t.map(x => x.from + '–' + x.to).join(', ')}</span>` : '<span class="badge good">Free all day</span>'}</div>`; }).join('')}</div></div></div>`;
  }
  function bookModal(role) {
    modal({ title: 'Book a facility', icon: 'pin', body: `<div class="form-grid"><div class="field"><label>Facility</label><select class="select" name="facility">${opts(X.facilities)}</select></div><div class="field"><label>Date</label><input class="input" type="date" name="date" value="${X.addDays(X.TODAY, 1)}"></div><div class="field"><label>From</label><input class="input" type="time" name="from" value="10:20"></div><div class="field"><label>To</label><input class="input" type="time" name="to" value="11:40"></div><div class="field full"><label>Purpose</label><input class="input" name="purpose"></div></div><div id="bk-c"></div>`,
      onOpen: m => { const chk = () => { const v = formData(m); const c = D().bookings.find(b => b.facility === v.facility && b.date === v.date && b.status !== 'Rejected' && b.from < v.to && v.from < b.to); $('#bk-c', m).innerHTML = c ? `<div class="callout bad">${icon('alert')}<span>Clashes with “${esc(c.purpose)}” (${c.from}–${c.to}, ${esc(c.by)}).</span></div>` : `<div class="callout good">${icon('check-circle')}<span>Available.</span></div>`; }; $$('input, select', m).forEach(i => i.addEventListener('change', chk)); chk(); },
      onOk: m => { const v = formData(m); if (D().bookings.some(b => b.facility === v.facility && b.date === v.date && b.status !== 'Rejected' && b.from < v.to && v.from < b.to)) { toast('That slot is taken', 'bad'); return false; } if (!v.purpose) { toast('Enter a purpose', 'bad'); return false; }
        const me = App.me(); const needs = role !== 'admin'; D().bookings.push({ id: ERP.nextId('FB'), facility: v.facility, date: v.date, from: v.from, to: v.to, by: me.name, purpose: v.purpose, status: needs ? 'Requested' : 'Confirmed' }); ERP.log(`Facility booking: ${v.facility} on ${v.date}`, 'Events'); ERP.save(); toast(needs ? 'Booking requested; the office will confirm' : 'Booking confirmed'); Nav.route(); } });
  }

  /* ============================ Statutory returns ============================ */
  Nav.register('statutory', {
    title: 'Statutory Returns',
    render(el, param) {
      el.innerHTML = pageHead('Statutory Returns', 'UDISE+, CBSE affiliation data, payroll tax returns and accounts export, built from the data already in the ERP') + ERP.demoNote('files are generated in the browser for review. Nothing is submitted to any government portal.');
      return ERP.tabbed(el, [{ id: 'udise', label: 'UDISE+', icon: 'database' }, { id: 'cbse', label: 'CBSE affiliation', icon: 'award' }, { id: 'tax', label: 'TDS, PF & PT', icon: 'receipt' }, { id: 'tally', label: 'Tally export', icon: 'download' }], param, (tab, body) => ST[tab](body));
    }
  });
  const ST = {
    udise(body) {
      const rows = DB.grades.map(g => { const s = DB.students.filter(x => x.grade === g.id); return [g.label, s.filter(x => x.gender === 'M').length, s.filter(x => x.gender === 'F').length]; });
      const checks = [['School profile & UDISE code', true], ['Enrolment by grade and gender', true], ['Teachers with qualifications', true], ['Infrastructure (rooms, toilets, ramps, labs)', true], ['CWSN students', false], ['Mid-day meal (not applicable, private unaided)', true], ['Previous year results (X, XII)', true]];
      body.innerHTML = `<div class="grid g-2-1"><div class="card"><div class="card-head"><h3>Enrolment 2026-27</h3><button class="btn sm" id="ud-x">${icon('download', 'sm')} Export CSV</button></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Grade</th><th class="num">Boys</th><th class="num">Girls</th><th class="num">Total</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td class="num">${r[1]}</td><td class="num">${r[2]}</td><td class="num"><b>${r[1] + r[2]}</b></td></tr>`).join('')}<tr style="background:var(--surface-2)"><td><b>Total</b></td><td class="num"><b>${rows.reduce((a, r) => a + r[1], 0)}</b></td><td class="num"><b>${rows.reduce((a, r) => a + r[2], 0)}</b></td><td class="num"><b>${DB.students.length}</b></td></tr></tbody></table></div></div>
        <div class="card"><div class="card-head"><h3>Readiness</h3><span class="subtle">${checks.filter(c => c[1]).length}/${checks.length}</span></div><div class="list">${checks.map(c => `<div class="li" style="padding:7px 0">${icon(c[1] ? 'check-circle' : 'alert', 'sm')}<div class="grow" style="font-size:13px">${c[0]}</div>${c[1] ? '<span class="badge good">Ready</span>' : '<span class="badge warn">Missing</span>'}</div>`).join('')}</div><div class="divider"></div><dl class="kv"><dt>Teachers</dt><dd>${DB.teachers.length}</dd><dt>Non-teaching</dt><dd>${X.staff.filter(s => s.type !== 'Teaching').length}</dd><dt>Classrooms</dt><dd>${DB.sections.length}</dd><dt>Buses</dt><dd>${X.routes.length}</dd></dl></div></div>`;
      $('#ud-x', body).onclick = () => { UI.download('udise-enrolment-2026-27.csv', 'Grade,Boys,Girls,Total\n' + rows.map(r => [r[0], r[1], r[2], r[1] + r[2]].join(',')).join('\n')); toast('UDISE+ enrolment exported'); };
    },
    cbse(body) {
      const cat = t => /M\.(Sc|A)|M\.Ed/.test(t.qual) ? 'PGT' : /B\.Ed/.test(t.qual) ? 'TGT' : 'PRT';
      const by = ['PGT', 'TGT', 'PRT'].map(c => [c, DB.teachers.filter(t => cat(t) === c).length]);
      body.innerHTML = `<div class="grid g2"><div class="card"><div class="card-head"><h3>Teaching staff for OASIS</h3></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Teacher</th><th>Qualification</th><th>Category</th><th class="num">Experience</th></tr></thead><tbody>${DB.teachers.map(t => `<tr><td>${esc(t.full)}</td><td><small>${esc(t.qual)}</small></td><td>${cat(t)}</td><td class="num">${t.exp} yrs</td></tr>`).join('')}</tbody></table></div></div>
        <div class="col" style="gap:18px"><div class="card"><div class="card-head"><h3>Summary</h3></div><dl class="kv">${by.map(([c, n]) => `<dt>${c}</dt><dd>${n}</dd>`).join('')}<dt>Student : teacher</dt><dd>${Math.round(DB.students.length / DB.teachers.length)} : 1 (CBSE norm 30 : 1)</dd><dt>Sections</dt><dd>${DB.sections.length}</dd><dt>CPD hours (avg.)</dt><dd>${Math.round(D().training.reduce((a, x) => a + x.hours, 0) / DB.teachers.length)} of 50</dd></dl></div>
        <div class="card"><div class="card-head"><h3>Related</h3></div><div class="list"><div class="li" data-go="disclosure" style="cursor:pointer">${icon('file', 'sm')}<div class="grow">Mandatory public disclosure</div>${icon('chevron-right', 'sm')}</div><div class="li" data-go="hr-lifecycle:training" style="cursor:pointer">${icon('award', 'sm')}<div class="grow">Teacher training records</div>${icon('chevron-right', 'sm')}</div></div></div></div></div>`;
    },
    tax(body) {
      const months = ['2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'].filter(m => D().payroll[m] && D().payroll[m].status === 'Paid');
      const sum = (ms, i) => ms.reduce((a, m) => a + X.staff.reduce((b, s) => b + ERP.payslip(s.id, m).deductions[i][1], 0), 0);
      const Q = [['Q1 (Apr–Jun)', ['2026-04', '2026-05', '2026-06'], '31 Jul 2026'], ['Q2 (Jul–Sep)', ['2026-07', '2026-08', '2026-09'], '31 Oct 2026'], ['Q3 (Oct–Dec)', ['2026-10', '2026-11', '2026-12'], '31 Jan 2027']];
      body.innerHTML = `<div class="card mb"><div class="card-head"><h3>Form 24Q (TDS on salaries)</h3></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Quarter</th><th class="num">TDS deducted</th><th class="num">PF (employee)</th><th class="num">ESI</th><th class="num">Professional tax</th><th>Due</th><th>Status</th></tr></thead><tbody>${Q.map(([q, ms, due], i) => { const paid = ms.filter(m => months.includes(m)); return `<tr><td><b>${q}</b></td><td class="num">${inr(sum(paid, 3))}</td><td class="num">${inr(sum(paid, 0))}</td><td class="num">${inr(sum(paid, 1))}</td><td class="num">${inr(sum(paid, 2))}</td><td>${due}</td><td>${status(i < 2 ? 'Submitted' : paid.length === 3 ? 'Pending' : 'Upcoming')}</td></tr>`; }).join('')}</tbody></table></div><div class="row mt"><button class="btn" id="tx-24">${icon('download', 'sm')} 24Q data (CSV)</button><button class="btn" data-go="payroll">${icon('briefcase', 'sm')} Monthly PF / ESI challans in Payroll</button></div></div>`;
      $('#tx-24', body).onclick = () => { UI.download('24q-q3-2026-27.csv', 'Employee ID,Name,PAN (masked),Gross paid,TDS\n' + X.staff.map(s => { const ps = months.filter(m => m >= '2026-10').map(m => ERP.payslip(s.id, m)); return [s.id, s.name, '•••••' + s.id.slice(-3) + 'X', ps.reduce((a, p) => a + p.earned, 0), ps.reduce((a, p) => a + p.deductions[3][1], 0)].join(','); }).join('\n')); toast('24Q data exported'); };
    },
    tally(body, month) {
      month = month || '2026-11'; const vs = ERP.allVouchers().filter(v => v.date.startsWith(month)); const acc = c => ERP.accById[c].name;
      const xml = `<ENVELOPE>\n <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>\n <BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>Vouchers</REPORTNAME></REQUESTDESC><REQUESTDATA>\n` + vs.map(v => `  <TALLYMESSAGE><VOUCHER VCHTYPE="${v.type}"><DATE>${v.date.replace(/-/g, '')}</DATE><VOUCHERNUMBER>${v.id}</VOUCHERNUMBER><NARRATION>${esc(v.narration)}</NARRATION>\n   <ALLLEDGERENTRIES.LIST><LEDGERNAME>${esc(acc(v.dr))}</LEDGERNAME><AMOUNT>-${v.amount}</AMOUNT></ALLLEDGERENTRIES.LIST>\n   <ALLLEDGERENTRIES.LIST><LEDGERNAME>${esc(acc(v.cr))}</LEDGERNAME><AMOUNT>${v.amount}</AMOUNT></ALLLEDGERENTRIES.LIST></VOUCHER></TALLYMESSAGE>`).join('\n') + '\n </REQUESTDATA></IMPORTDATA></BODY>\n</ENVELOPE>';
      body.innerHTML = `<div class="card"><div class="card-head"><select class="select" id="tl-m" style="width:auto">${opts(X.FY_MONTHS.map(m => [m, ERP.monthLabel(m)]), month)}</select><span class="subtle">${vs.length} vouchers</span><button class="btn primary sm" id="tl-x">${icon('download', 'sm')} Download Tally XML</button></div><pre style="background:var(--surface-2);border:1px solid var(--border);border-radius:10px;padding:12px;font-size:11.5px;max-height:380px;overflow:auto;white-space:pre-wrap">${esc(xml.slice(0, 2400))}${xml.length > 2400 ? '\n…' : ''}</pre></div>`;
      $('#tl-m', body).onchange = e => ST.tally(body, e.target.value);
      $('#tl-x', body).onclick = () => { UI.download(`tally-vouchers-${month}.xml`, xml, 'application/xml'); toast('Tally XML downloaded'); };
    }
  };

  /* ============================ Alumni ============================ */
  Nav.register('alumni', {
    title: 'Alumni',
    render(el) {
      const A = D().alumni; const C = D().campaigns;
      el.innerHTML = pageHead('Alumni', `${A.length} alumni from ${Math.min(...A.map(a => a.batch))} to ${Math.max(...A.map(a => a.batch))} · reunions, mentoring and giving`, `<button class="btn" id="al-n">${icon('mail', 'sm')} ${App.role === 'group' ? 'Message alumni' : 'Send newsletter'}</button>`) + `
        <div class="kpi-row mb">${stat({ icon: 'users', tint: 'indigo', label: 'Alumni on record', value: A.length })}${stat({ icon: 'globe', tint: 'teal', label: 'Living abroad', value: A.filter(a => ['Toronto', 'Singapore', 'London', 'San Francisco'].includes(a.city)).length })}${stat({ icon: 'heart', tint: 'pink', label: 'Mentors', value: A.filter(a => a.mentor).length })}${stat({ icon: 'wallet', tint: 'amber', label: 'Raised this year', value: ERP.crore(C.reduce((a, c) => a + c.raised, 0)) })}</div>
        <div class="grid g-2-1"><div id="al-t"></div><div class="col" style="gap:18px">${C.map(c => `<div class="card"><div class="card-head"><h3>${esc(c.title)}</h3></div><div class="row between mb"><b>${ERP.money(c.raised)}</b><span class="subtle">of ${ERP.money(c.goal)}</span></div>${bar(c.raised / c.goal * 100, 'var(--teal)')}<div class="row between mt"><span class="subtle">${c.donors} donors · ends ${fmtDate(c.ends, 'short')}</span><button class="btn sm" data-don="${c.id}">Record gift</button></div></div>`).join('')}
          <div class="card"><div class="card-head"><h3>Upcoming</h3></div><div class="list">${X.alumniEvents.map(e => `<div class="li"><span class="li-ic tint-violet">${icon('calendar', 'sm')}</span><div class="grow"><b>${esc(e.title)}</b>${sub(fmtDate(e.date) + ' · ' + e.rsvp + ' RSVPs')}</div></div>`).join('')}</div></div></div></div>`;
      UI.dataTable($('#al-t', el), { rows: A, pageSize: 12, placeholder: 'Search name, university or city…', text: a => a.name + ' ' + a.uni + ' ' + a.city + ' ' + a.career,
        filters: [{ label: 'All batches', options: [...new Set(A.map(a => a.batch))].sort().reverse().map(String), fn: (a, v) => String(a.batch) === v }, { label: 'All cities', options: [...new Set(A.map(a => a.city))].sort(), fn: (a, v) => a.city === v }, { label: 'Mentors', options: [['y', 'Mentors only']], fn: a => a.mentor }],
        cols: [{ label: 'Name', key: 'name', render: a => `<div class="person">${avatar(a.name, 'sm')}<div><b>${esc(a.name)}</b><small>Batch of ${a.batch}</small></div></div>` }, { label: 'University', key: 'uni' }, { label: 'Now', key: 'career' }, { label: 'City', key: 'city' }, { label: 'Mentor', key: 'mentor', render: a => a.mentor ? '<span class="badge teal">Mentor</span>' : '' }] });
      $$('[data-don]', el).forEach(b => b.onclick = () => modal({ title: 'Record a gift', icon: 'heart', body: `<div class="form-grid"><div class="field"><label>Donor</label><input class="input" name="d" list="al-dl"><datalist id="al-dl">${A.slice(0, 80).map(a => `<option value="${esc(a.name)}">`).join('')}</datalist></div><div class="field"><label>Amount (₹)</label><input class="input" type="number" name="a" value="25000"></div></div><p class="subtle">An 80G receipt is generated for tax-exempt gifts.</p>`, onOk: m => { const v = formData(m); const c = C.find(x => x.id === b.dataset.don); c.raised += +v.a; c.donors++; ERP.addVoucher('Receipt', '1002', '4005', +v.a, `Alumni gift · ${v.d || 'Anonymous'} · ${c.title}`); ERP.log(`Gift of ${inr(+v.a)} to ${c.title}`, 'Alumni'); ERP.save(); toast('Gift recorded; 80G receipt emailed'); Nav.route(); } }));
      $('#al-n', el).onclick = () => App.role === 'group' ? SISUI.messageAlumni(SIS.MAIN) : toast(`Newsletter queued for ${A.filter(a => a.email).length} alumni`, 'info');
    }
  });
})();
