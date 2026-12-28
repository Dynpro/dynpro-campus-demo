/* =========================================================================
   Virtual Laboratories: Ohm's Law circuit simulator, Simple Pendulum
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, toast, pageHead, chart, PALETTE, confetti } = UI;
  const S = () => State.get();

  function fitCanvas(cv) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }
  function markRun(k) {
    const id = App.student().id;
    const r = (S().labsRun[id] = S().labsRun[id] || {}); r[k] = true; State.save();
    if (App.role === 'student' && r.ohm && r.pendulum) App.earnBadge('b6');
  }

  const LABS = {
    ohm: { name: 'Ohm\'s Law Circuit', emoji: '⚡', cls: 'Physics · Class X Electricity', aim: 'To verify Ohm\'s law: the current through a conductor is directly proportional to the potential difference across it (V = I × R), at constant temperature.', steps: ['Close the switch to complete the circuit.', 'Keep the resistance fixed and increase the voltage in steps.', 'Record the ammeter and voltmeter readings each time.', 'Plot the V–I graph. A straight line through the origin verifies Ohm\'s law.', 'Repeat with a different resistance and compare the slopes.'] },
    titration: { name: 'Acid–Base Titration', emoji: '🧪', cls: 'Chemistry · Class X Acids, Bases and Salts', aim: 'To find the concentration of a hydrochloric acid solution by titrating it against standard sodium hydroxide using an indicator, and observe the pH change at the equivalence point.', steps: ['Pipette a known volume of HCl into the conical flask and add 2 drops of indicator.', 'Fill the burette with standard NaOH and note the initial reading.', 'Open the stopcock and add NaOH while swirling; slow down to drops near the end point.', 'Stop at the first permanent colour change and record the final reading.', 'Repeat for concordant readings and use M₁V₁ = M₂V₂ to find the acid concentration.'] },
    microscope: { name: 'Microscope', emoji: '🔬', cls: 'Biology · Class VIII Cell: Structure and Functions', aim: 'To observe plant and animal cells and leaf stomata under a compound microscope, practise focusing at different magnifications and identify cell structures.', steps: ['Choose a slide and start with the 4× objective.', 'Use the coarse focus to get the image sharp; adjust the light.', 'Switch to 10×, refocus, then 40× using only the fine focus.', 'Add a stain to make the nucleus clearer.', 'Drag to move the slide, click structures to identify them, then record your observation.'] },
    pendulum: { name: 'Simple Pendulum', emoji: '🕰️', cls: 'Physics · Class XI Oscillations', aim: 'To study how the time period of a simple pendulum depends on its length, mass, amplitude and gravity, and verify T = 2π√(L/g).', steps: ['Set a length and release the bob from a small angle (< 15°).', 'Observe the time for oscillations shown by the timer.', 'Change the mass: does the period change?', 'Record readings for different lengths.', 'Try the Moon or Jupiter to see the effect of gravity.'] }
  };

  const IMPL = { ohm: [() => ohmHTML(), h => ohmLab(h)], titration: [() => titHTML(), h => titLab(h)], microscope: [() => micHTML(), h => micLab(h)], pendulum: [() => pendHTML(), h => pendLab(h)] };

  Nav.register('labs', {
    title: 'Virtual Labs',
    render(el, param) {
      let key = LABS[param] ? param : 'ohm';
      let cleanup = null;
      el.innerHTML = pageHead(App.isKid() ? '🔦 Science Lab' : 'Virtual Laboratories', 'Run safe, interactive experiments, record observations and plot graphs, just like a real school lab.') +
        `<div class="model-tabs">${Object.entries(LABS).map(([k, l]) => `<button class="model-tab ${k === key ? 'active' : ''}" data-l="${k}"><span class="mt-emoji">${l.emoji}</span><span><b>${l.name}</b><br><small class="subtle">${l.cls}</small></span></button>`).join('')}</div><div id="lab"></div>`;
      function load() {
        if (cleanup) cleanup();
        const L = LABS[key];
        const host = $('#lab', el);
        host.innerHTML = `<div class="callout info mb">${icon('flask')}<div><b>Aim:</b> ${L.aim} <button class="link" id="lab-proc">View procedure</button></div></div>` + IMPL[key][0]();
        $('#lab-proc', host).onclick = () => UI.modal({ title: L.name + ': Procedure', icon: 'list', body: `<ol style="padding-left:18px;line-height:1.9">${L.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol><div class="callout warn">${icon('alert')}<span>Safety: in a real lab, never connect an ammeter in parallel and always start with the lowest voltage.</span></div>`, foot: '<button class="btn primary" data-close>Got it</button>' });
        cleanup = IMPL[key][1](host);
        labQuiz(host, key);
        markRun(key);
      }
      $$('[data-l]', el).forEach(b => b.onclick = () => { key = b.dataset.l; $$('[data-l]', el).forEach(x => x.classList.toggle('active', x === b)); UI.destroyCharts(); load(); });
      load();
      return () => cleanup && cleanup();
    }
  });

  /* ============================ Ohm's law ============================ */
  function ohmHTML() {
    return `<div class="grid g-2-1">
      <div class="card pad0" style="overflow:hidden"><canvas class="lab-canvas" id="ohm-cv" style="border:0;border-radius:0"></canvas></div>
      <div class="card">
        <div class="ctrl"><div class="row"><label>Voltage (V)</label><output id="o-v">6.0 V</output></div><input type="range" class="range" id="s-v" min="0" max="12" step="0.5" value="6"></div>
        <div class="ctrl"><div class="row"><label>Resistance (R)</label><output id="o-r">10 Ω</output></div><input type="range" class="range" id="s-r" min="1" max="100" step="1" value="10"></div>
        <div class="row between ctrl"><label style="font-weight:600">Switch</label><label class="row" style="gap:8px"><span class="subtle" id="sw-l">Open</span><span class="toggle"><input type="checkbox" id="s-sw"><span></span></span></label></div>
        <div class="readout mb"><div><span>Current</span><b id="r-i">0.00 A</b></div><div><span>Power</span><b id="r-p">0.00 W</b></div><div><span>V / I</span><b id="r-vi">—</b></div></div>
        <div class="row"><button class="btn primary grow" id="rec">${icon('plus', 'sm')} Record reading</button><button class="btn" id="clr">${icon('trash', 'sm')}</button></div>
        <div class="callout warn mt hidden" id="fuse">${icon('alert')}<div><b>Fuse blown!</b> Current exceeded 3 A. Increase the resistance or reduce the voltage, then reset. <button class="link" id="fuse-reset">Reset fuse</button></div></div>
      </div></div>
      <div class="grid g2 mt">
        <div class="card"><div class="card-head"><h3>Observation table</h3><span class="subtle" id="obs-n">0 readings</span></div><div class="table-wrap"><table class="tbl"><thead><tr><th>#</th><th class="num">V (volts)</th><th class="num">R (Ω)</th><th class="num">I (amperes)</th><th class="num">V / I (Ω)</th></tr></thead><tbody id="obs"><tr><td colspan="5" class="subtle center">Close the switch and record readings.</td></tr></tbody></table></div></div>
        <div class="card"><div class="card-head"><h3>V–I graph</h3><span class="subtle">Current vs voltage</span></div><div class="chart-box"><canvas id="ohm-ch"></canvas></div><div class="callout good mt hidden" id="concl">${icon('check-circle')}<span></span></div></div>
      </div>`;
  }
  function ohmLab(host) {
    const cv = $('#ohm-cv', host);
    let V = 6, R = 10, closed = false, blown = false, phase = 0, raf;
    const readings = [];
    const ch = chart($('#ohm-ch', host), { type: 'scatter', data: { datasets: [] }, options: { animation: false, scales: { x: { title: { display: true, text: 'Voltage V (volts)' }, min: 0, max: 12 }, y: { title: { display: true, text: 'Current I (A)' }, beginAtZero: true } }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => `V = ${c.parsed.x} V, I = ${c.parsed.y.toFixed(3)} A` } } }, interaction: { mode: 'nearest', intersect: true } } });
    const I = () => closed && !blown ? V / R : 0;
    function update() {
      $('#o-v', host).textContent = V.toFixed(1) + ' V'; $('#o-r', host).textContent = R + ' Ω';
      const i = I();
      if (closed && V / R > 3 && !blown) { blown = true; $('#fuse', host).classList.remove('hidden'); toast('Fuse blown: current too high!', 'bad'); }
      $('#r-i', host).textContent = (i < 1 ? (i * 1000).toFixed(0) + ' mA' : i.toFixed(2) + ' A');
      $('#r-p', host).textContent = (V * I()).toFixed(2) + ' W';
      $('#r-vi', host).textContent = I() ? (V / I()).toFixed(1) + ' Ω' : '—';
      $('#sw-l', host).textContent = closed ? 'Closed' : 'Open';
    }
    function draw() {
      const { ctx, w, h } = fitCanvas(cv);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#FBFCFE'; ctx.fillRect(0, 0, w, h);
      // grid
      ctx.strokeStyle = '#EEF2F7'; ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y < h; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      const L = w * 0.14, Rt = w * 0.78, T = h * 0.2, B = h * 0.78;
      const i = I(); const live = i > 0;
      // wires
      ctx.lineWidth = 4; ctx.strokeStyle = live ? '#F59E0B' : '#64748B'; ctx.lineCap = 'round';
      const path = [[L, B], [L, T], [Rt, T], [Rt, B], [L, B]];
      ctx.beginPath(); path.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
      // battery (left)
      const by = (T + B) / 2; ctx.fillStyle = '#FBFCFE'; ctx.fillRect(L - 14, by - 40, 28, 80);
      const cells = Math.max(1, Math.round(V / 1.5));
      for (let k = 0; k < Math.min(cells, 6); k++) { const yy = by - 30 + k * 12; ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(L - 16, yy); ctx.lineTo(L + 16, yy); ctx.stroke(); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(L - 8, yy + 5); ctx.lineTo(L + 8, yy + 5); ctx.stroke(); }
      label(ctx, `Battery ${V.toFixed(1)} V`, L - 20, by + 58, 'right');
      // switch (top middle)
      const sx = (L + Rt) / 2 - 90;
      ctx.fillStyle = '#FBFCFE'; ctx.fillRect(sx - 4, T - 10, 58, 20);
      ctx.fillStyle = '#0F172A'; dot(ctx, sx, T, 5); dot(ctx, sx + 50, T, 5);
      ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(sx, T); ctx.lineTo(sx + 48, closed ? T : T - 26); ctx.stroke();
      label(ctx, closed ? 'Switch: closed' : 'Switch: open (click)', sx + 25, T - 34, 'center');
      // ammeter (top right)
      meter(ctx, (L + Rt) / 2 + 80, T, 'A', (i < 1 ? (i * 1000).toFixed(0) + ' mA' : i.toFixed(2) + ' A'), '#4F46E5');
      // resistor (right side)
      const ry = (T + B) / 2;
      ctx.fillStyle = '#FBFCFE'; ctx.fillRect(Rt - 10, ry - 50, 20, 100);
      ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(Rt, ry - 50);
      for (let k = 0; k < 8; k++) ctx.lineTo(Rt + (k % 2 ? -12 : 12), ry - 44 + k * 12); ctx.lineTo(Rt, ry + 50); ctx.stroke();
      label(ctx, `Resistor ${R} Ω`, Rt - 22, ry + 4, 'right');
      // voltmeter across resistor
      ctx.strokeStyle = '#0D9488'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(Rt, ry - 60); ctx.lineTo(Rt + 70, ry - 60); ctx.lineTo(Rt + 70, ry - 28); ctx.moveTo(Rt + 70, ry + 28); ctx.lineTo(Rt + 70, ry + 60); ctx.lineTo(Rt, ry + 60); ctx.stroke(); ctx.setLineDash([]);
      meter(ctx, Rt + 70, ry, 'V', live ? V.toFixed(1) + ' V' : '0.0 V', '#0D9488', true);
      // bulb (bottom)
      const bx = (L + Rt) / 2, bY = B;
      const glow = Math.min(1, i / 1.2);
      if (glow > 0) { const g = ctx.createRadialGradient(bx, bY - 14, 4, bx, bY - 14, 30 + glow * 50); g.addColorStop(0, `rgba(253,224,71,${0.35 + glow * 0.6})`); g.addColorStop(1, 'rgba(253,224,71,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, bY - 14, 30 + glow * 50, 0, 7); ctx.fill(); }
      ctx.fillStyle = glow > 0 ? `rgb(255,${220 + glow * 35},${120 + glow * 80})` : '#E2E8F0'; ctx.strokeStyle = '#475569'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(bx, bY - 16, 18, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#94A3B8'; ctx.fillRect(bx - 9, bY - 2, 18, 10);
      label(ctx, 'Bulb (indicator)', bx, bY + 30, 'center');
      // electrons
      if (live) {
        const per = 2 * ((Rt - L) + (B - T));
        phase = (phase + i * 2.2) % 40;
        ctx.fillStyle = '#2563EB';
        for (let d = phase; d < per; d += 40) { const p = along(d); dot(ctx, p[0], p[1], 3.5); }
      }
      function along(d) { // electrons flow from - to + : counter-clockwise from battery
        const seg = [[L, B, L, T], [L, T, Rt, T], [Rt, T, Rt, B], [Rt, B, L, B]];
        for (const s of seg) { const len = Math.hypot(s[2] - s[0], s[3] - s[1]); if (d <= len) return [s[0] + (s[2] - s[0]) * d / len, s[1] + (s[3] - s[1]) * d / len]; d -= len; }
        return [L, B];
      }
      if (blown) { ctx.fillStyle = 'rgba(220,38,38,.9)'; ctx.font = '700 15px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('⚠ FUSE BLOWN', w / 2, h / 2); }
      cv._hit = { sx, T };
      raf = requestAnimationFrame(draw);
    }
    function dot(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
    function label(ctx, t, x, y, a) { ctx.fillStyle = '#334155'; ctx.font = '600 12.5px ' + getComputedStyle(document.body).fontFamily; ctx.textAlign = a; ctx.fillText(t, x, y); }
    function meter(ctx, x, y, s, val, col, vert) {
      ctx.fillStyle = '#fff'; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 24, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.font = '800 17px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(s, x, y + 6);
      ctx.fillStyle = '#0F172A'; ctx.font = '700 12.5px sans-serif'; ctx.fillText(val, vert ? x + 2 : x, vert ? y + 44 : y + 44);
    }
    cv.addEventListener('click', e => { const r = cv.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top; const hh = cv._hit; if (hh && x > hh.sx - 20 && x < hh.sx + 70 && Math.abs(y - hh.T) < 40) { $('#s-sw', host).click(); } });
    $('#s-v', host).oninput = e => { V = +e.target.value; update(); };
    $('#s-r', host).oninput = e => { R = +e.target.value; update(); };
    $('#s-sw', host).onchange = e => { closed = e.target.checked; update(); };
    $('#fuse-reset', host).onclick = () => { blown = false; closed = false; $('#s-sw', host).checked = false; $('#fuse', host).classList.add('hidden'); update(); };
    $('#rec', host).onclick = () => {
      if (!I()) { toast('Close the switch first to take a reading', 'info'); return; }
      readings.push({ V, R, I: I() });
      $('#obs', host).innerHTML = readings.map((r, k) => `<tr><td>${k + 1}</td><td class="num">${r.V.toFixed(1)}</td><td class="num">${r.R}</td><td class="num">${r.I.toFixed(3)}</td><td class="num">${(r.V / r.I).toFixed(1)}</td></tr>`).join('');
      $('#obs-n', host).textContent = readings.length + ' readings';
      const byR = {}; readings.forEach(r => (byR[r.R] = byR[r.R] || []).push(r));
      ch.data.datasets = Object.entries(byR).map(([r, list], k) => ({ label: `R = ${r} Ω`, data: list.slice().sort((a, b) => a.V - b.V).map(x => ({ x: x.V, y: +x.I.toFixed(4) })), borderColor: PALETTE[k % 6], backgroundColor: PALETTE[k % 6], showLine: true, pointRadius: 5, borderWidth: 2 }));
      ch.update();
      const same = byR[R];
      if (same && same.length >= 3) { const c = $('#concl', host); c.classList.remove('hidden'); c.querySelector('span').innerHTML = `<b>Conclusion:</b> For R = ${R} Ω, V/I stays constant at ${R} Ω, and the V–I graph is a straight line through the origin. Ohm's law is verified ✔`; if (same.length === 3) confetti(); }
    };
    $('#clr', host).onclick = () => { readings.length = 0; $('#obs', host).innerHTML = '<tr><td colspan="5" class="subtle center">Close the switch and record readings.</td></tr>'; $('#obs-n', host).textContent = '0 readings'; ch.data.datasets = []; ch.update(); $('#concl', host).classList.add('hidden'); };
    update(); draw();
    return () => cancelAnimationFrame(raf);
  }

  /* ============================ Pendulum ============================ */
  function pendHTML() {
    return `<div class="grid g-2-1">
      <div class="card pad0" style="overflow:hidden"><canvas class="lab-canvas" id="pd-cv" style="border:0;border-radius:0"></canvas></div>
      <div class="card">
        <div class="ctrl"><div class="row"><label>Length (L)</label><output id="o-l">1.00 m</output></div><input type="range" class="range" id="s-l" min="0.2" max="2" step="0.05" value="1"></div>
        <div class="ctrl"><div class="row"><label>Mass of bob</label><output id="o-m">200 g</output></div><input type="range" class="range" id="s-m" min="50" max="1000" step="50" value="200"></div>
        <div class="ctrl"><div class="row"><label>Release angle</label><output id="o-a">12°</output></div><input type="range" class="range" id="s-a" min="5" max="60" step="1" value="12"></div>
        <div class="ctrl"><div class="row"><label>Gravity</label></div><select class="select sm" id="s-g"><option value="9.81">Earth (9.81 m/s²)</option><option value="1.62">Moon (1.62 m/s²)</option><option value="3.71">Mars (3.71 m/s²)</option><option value="24.79">Jupiter (24.79 m/s²)</option></select></div>
        <div class="row between ctrl"><label style="font-weight:600">Air resistance (damping)</label><span class="toggle"><input type="checkbox" id="s-d"><span></span></span></div>
        <div class="row"><button class="btn primary grow" id="pd-go">${icon('play', 'sm')} Release</button><button class="btn" id="pd-reset">${icon('refresh', 'sm')}</button><button class="btn" id="pd-rec">${icon('plus', 'sm')} Record</button></div>
      </div></div>
      <div class="grid g3 mt">
        <div class="card"><div class="readout" style="grid-template-columns:1fr 1fr"><div><span>Theory T</span><b id="r-tt">2.006 s</b></div><div><span>Measured T</span><b id="r-tm">—</b></div><div><span>Oscillations</span><b id="r-n">0</b></div><div><span>Timer</span><b id="r-t">0.0 s</b></div></div><div class="callout info mt" style="font-size:12.5px">${icon('info')}<span>T = 2π√(L/g). The mass does not affect the period, so try changing it!</span></div></div>
        <div class="card"><div class="card-head"><h3>Angle vs time</h3></div><div class="chart-box sm"><canvas id="pd-live"></canvas></div></div>
        <div class="card"><div class="card-head"><h3>Observations</h3><span class="subtle" id="pd-n">0</span></div><div class="table-wrap" style="max-height:200px;overflow:auto"><table class="tbl"><thead><tr><th class="num">L (m)</th><th class="num">g</th><th class="num">T measured</th><th class="num">T theory</th></tr></thead><tbody id="pd-obs"><tr><td colspan="4" class="subtle center">Release the bob, then record.</td></tr></tbody></table></div></div>
      </div>`;
  }
  function pendLab(host) {
    const cv = $('#pd-cv', host);
    let Lm = 1, mass = 200, amp = 12, g = 9.81, damp = false, running = false;
    let th = amp * Math.PI / 180, w = 0, t = 0, crossings = [], lastSign = 1, raf, lastT = performance.now(), trail = [];
    const obs = [];
    const live = chart($('#pd-live', host), { type: 'line', data: { labels: [], datasets: [{ label: 'θ (degrees)', data: [], borderColor: PALETTE[3], pointRadius: 0, borderWidth: 2, tension: 0.3 }] }, options: { animation: false, plugins: { legend: { display: false }, tooltip: { enabled: false } }, scales: { x: { display: false }, y: { min: -65, max: 65, ticks: { callback: v => v + '°' } } } } });
    const Tth = () => 2 * Math.PI * Math.sqrt(Lm / g);
    function reset() { running = false; th = amp * Math.PI / 180; w = 0; t = 0; crossings = []; lastSign = 1; trail = []; live.data.labels = []; live.data.datasets[0].data = []; live.update(); $('#pd-go', host).innerHTML = icon('play', 'sm') + ' Release'; readout(); }
    function readout() {
      $('#o-l', host).textContent = Lm.toFixed(2) + ' m'; $('#o-m', host).textContent = mass + ' g'; $('#o-a', host).textContent = amp + '°';
      $('#r-tt', host).textContent = Tth().toFixed(3) + ' s';
      const meas = crossings.length >= 3 ? (crossings[crossings.length - 1] - crossings[0]) / ((crossings.length - 1) / 2) : null;
      $('#r-tm', host).textContent = meas ? meas.toFixed(3) + ' s' : '—';
      $('#r-n', host).textContent = Math.floor(crossings.length / 2);
      $('#r-t', host).textContent = t.toFixed(1) + ' s';
      return meas;
    }
    let frame = 0;
    function step(now) {
      const dt = Math.min(0.033, (now - lastT) / 1000); lastT = now;
      if (running) {
        const sub = 8; const h = dt / sub;
        for (let k = 0; k < sub; k++) { const a = -(g / Lm) * Math.sin(th) - (damp ? 0.25 : 0) * w; w += a * h; th += w * h; t += h; const sg = Math.sign(th); if (sg !== lastSign && sg !== 0) { crossings.push(t); lastSign = sg; } }
        if (++frame % 4 === 0) { live.data.labels.push(t.toFixed(2)); live.data.datasets[0].data.push(+(th * 180 / Math.PI).toFixed(2)); if (live.data.labels.length > 120) { live.data.labels.shift(); live.data.datasets[0].data.shift(); } live.update('none'); readout(); }
      }
      draw();
      raf = requestAnimationFrame(step);
    }
    function draw() {
      const { ctx, w: W, h: H } = fitCanvas(cv);
      ctx.clearRect(0, 0, W, H);
      const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#F8FAFC'); sky.addColorStop(1, '#EEF2FF'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      const px = W / 2, py = 36, scale = (H - 90) / 2.05;
      // stand
      ctx.fillStyle = '#334155'; ctx.fillRect(px - 120, py - 12, 240, 10);
      // protractor arc
      ctx.strokeStyle = '#CBD5E1'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px, py, 70, Math.PI / 2 - 1.1, Math.PI / 2 + 1.1); ctx.stroke();
      ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + Lm * scale + 30); ctx.stroke(); ctx.setLineDash([]);
      const bx = px + Math.sin(th) * Lm * scale, by = py + Math.cos(th) * Lm * scale;
      trail.push([bx, by]); if (trail.length > 60) trail.shift();
      ctx.strokeStyle = 'rgba(79,70,229,.18)'; ctx.lineWidth = 2; ctx.beginPath(); trail.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bx, by); ctx.stroke();
      const r = 10 + Math.cbrt(mass) * 1.6;
      const gr = ctx.createRadialGradient(bx - r / 3, by - r / 3, 2, bx, by, r); gr.addColorStop(0, '#A5B4FC'); gr.addColorStop(1, '#4338CA');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); ctx.fill();
      ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(px, py, 4, 0, 7); ctx.fill();
      ctx.fillStyle = '#334155'; ctx.font = '600 12.5px ' + getComputedStyle(document.body).fontFamily; ctx.textAlign = 'left';
      ctx.fillText(`θ = ${(th * 180 / Math.PI).toFixed(1)}°`, 16, H - 40);
      ctx.fillText(`L = ${Lm.toFixed(2)} m · g = ${g} m/s²`, 16, H - 20);
      ctx.textAlign = 'right'; ctx.fillText(running ? '● Running' : 'Paused', W - 16, H - 20);
    }
    const bind = (id, fn) => { $(id, host).oninput = e => { fn(e.target); reset(); }; };
    bind('#s-l', e => { Lm = +e.value; });
    bind('#s-m', e => { mass = +e.value; });
    bind('#s-a', e => { amp = +e.value; });
    $('#s-g', host).onchange = e => { g = +e.target.value; reset(); };
    $('#s-d', host).onchange = e => { damp = e.target.checked; };
    $('#pd-go', host).onclick = e => { running = !running; e.currentTarget.innerHTML = running ? icon('pause', 'sm') + ' Pause' : icon('play', 'sm') + ' Resume'; };
    $('#pd-reset', host).onclick = reset;
    $('#pd-rec', host).onclick = () => {
      const m = readout();
      if (!m) { toast('Let the pendulum complete at least one full oscillation first', 'info'); return; }
      obs.push({ L: Lm, g, m, tt: Tth() });
      $('#pd-obs', host).innerHTML = obs.map(o => `<tr><td class="num">${o.L.toFixed(2)}</td><td class="num">${o.g}</td><td class="num">${o.m.toFixed(3)} s</td><td class="num">${o.tt.toFixed(3)} s</td></tr>`).join('');
      $('#pd-n', host).textContent = obs.length;
      const err = Math.abs(m - Tth()) / Tth() * 100;
      toast(`Recorded: measured ${m.toFixed(3)} s vs theory ${Tth().toFixed(3)} s (${err.toFixed(1)}% difference${amp > 20 ? ', large angle' : ''})`, 'info');
    };
    reset(); raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }
  /* ============================ Lab quizzes ============================ */
  const QUIZ = {
    ohm: [['If the voltage across a fixed resistor is doubled, the current:', ['Doubles', 'Halves', 'Stays the same', 'Becomes zero'], 0, 'V = IR with R fixed, so I ∝ V.'], ['The slope of a V–I graph (V on y-axis) gives:', ['Resistance', 'Power', 'Charge', 'Energy'], 0, 'V/I = R.'], ['An ammeter is always connected in:', ['Series', 'Parallel', 'Either', 'Neither'], 0, 'It must carry the same current as the circuit.']],
    pendulum: [['The time period of a simple pendulum depends on:', ['Length and gravity', 'Mass of the bob', 'Colour of the bob', 'Amplitude only'], 0, 'T = 2π√(L/g).'], ['If the length is made four times, the period becomes:', ['Twice', 'Four times', 'Half', 'Unchanged'], 0, 'T ∝ √L, so √4 = 2.'], ['On the Moon (lower g), a pendulum swings:', ['More slowly', 'Faster', 'At the same rate', 'Not at all'], 0, 'Lower g gives a larger period.']],
    titration: [['Phenolphthalein in a basic solution is:', ['Pink', 'Colourless', 'Yellow', 'Blue'], 0, 'It turns pink above pH ≈ 8.2.'], ['At the equivalence point of a strong acid–strong base titration, pH is about:', ['7', '1', '4', '13'], 0, 'The salt NaCl is neutral.'], ['If 20 mL of 0.1 M NaOH neutralises 10 mL of HCl, the HCl is:', ['0.2 M', '0.1 M', '0.05 M', '0.4 M'], 0, 'M₁V₁ = M₂V₂ → 0.1 × 20 / 10 = 0.2 M.']],
    microscope: [['Total magnification with a 10× eyepiece and 40× objective is:', ['400×', '50×', '40×', '4000×'], 0, '10 × 40 = 400.'], ['At high power you should focus using only the:', ['Fine focus knob', 'Coarse focus knob', 'Stage clips', 'Mirror'], 0, 'Coarse focus can crack the slide at high power.'], ['Which structure is seen in onion cells but not in cheek cells?', ['Cell wall', 'Nucleus', 'Cytoplasm', 'Cell membrane'], 0, 'Plant cells have a cellulose cell wall.']]
  };
  function labQuiz(host, key) {
    const qs = QUIZ[key]; const st = App.student(); const k = st.id + '|' + key;
    const box = document.createElement('div'); box.className = 'card mt'; host.appendChild(box);
    const ans = qs.map(() => null);
    function draw(done) {
      const prev = S().labQuiz[k];
      box.innerHTML = `<div class="card-head"><h3>${icon('help', 'sm')} Quick quiz</h3><span class="subtle">${prev != null ? 'Best: ' + prev + '/' + qs.length : qs.length + ' questions'}</span></div><div class="grid g3">${qs.map((q, i) => `<div><div class="li-title" style="margin-bottom:8px">${i + 1}. ${esc(q[0])}</div><div class="col" style="gap:6px">${q[1].map((o, j) => `<button class="opt ${ans[i] === j ? 'selected' : ''} ${done && j === q[2] ? 'correct' : ''} ${done && ans[i] === j && j !== q[2] ? 'wrong' : ''}" style="padding:8px 12px;font-size:13px" data-q="${i}" data-o="${j}" ${done ? 'disabled' : ''}><span class="ol" style="width:24px;height:24px">${'ABCD'[j]}</span>${esc(o)}</button>`).join('')}</div>${done ? `<div class="subtle" style="margin-top:6px">${esc(q[3])}</div>` : ''}</div>`).join('')}</div><div class="row mt">${done ? `<span class="badge ${ans.filter((a, i) => a === qs[i][2]).length === qs.length ? 'good' : 'info'}">Score: ${ans.filter((a, i) => a === qs[i][2]).length}/${qs.length}</span><span class="grow"></span><button class="btn sm" id="lq-retry">${icon('refresh', 'sm')} Try again</button>` : `<span class="grow"></span><button class="btn primary sm" id="lq-check">${icon('check', 'sm')} Check answers</button>`}</div>`;
      $$('[data-q]', box).forEach(b => b.onclick = () => { ans[+b.dataset.q] = +b.dataset.o; draw(false); });
      const c = $('#lq-check', box); if (c) c.onclick = () => { if (ans.includes(null)) { toast('Answer all questions first', 'info'); return; } const sc = ans.filter((a, i) => a === qs[i][2]).length; S().labQuiz[k] = Math.max(S().labQuiz[k] || 0, sc); State.save(); if (App.role === 'student') App.addPoints(sc * 5); if (sc === qs.length) confetti(); draw(true); };
      const r = $('#lq-retry', box); if (r) r.onclick = () => { ans.fill(null); draw(false); };
    }
    draw(false);
  }

  /* ============================ Chemistry: acid–base titration ============================ */
  function titHTML() {
    return `<div class="grid g-2-1">
      <div class="card pad0" style="overflow:hidden"><canvas class="lab-canvas" id="tit-cv" style="border:0;border-radius:0"></canvas></div>
      <div class="card">
        <div class="ctrl"><div class="row"><label>HCl in flask (pipette)</label><output id="o-va">20.0 mL</output></div><input type="range" class="range" id="s-va" min="10" max="25" step="1" value="20"></div>
        <div class="row" style="gap:10px"><div class="ctrl grow"><label style="font-weight:600;font-size:13px">HCl concentration</label><select class="select sm" id="s-ma"><option value="0.1">0.10 M</option><option value="0.05">0.05 M</option><option value="0.12" selected>Unknown sample A</option></select></div><div class="ctrl grow"><label style="font-weight:600;font-size:13px">NaOH in burette</label><select class="select sm" id="s-mb"><option value="0.1" selected>0.10 M</option><option value="0.2">0.20 M</option></select></div></div>
        <div class="ctrl"><label style="font-weight:600;font-size:13px">Indicator</label><div class="seg" id="s-ind"><button data-ind="php" class="active">Phenolphthalein</button><button data-ind="mo">Methyl orange</button></div></div>
        <div class="readout mb"><div><span>NaOH added</span><b id="t-vb">0.00 mL</b></div><div><span>pH</span><b id="t-ph">1.00</b></div><div><span>Colour</span><b id="t-col">Colourless</b></div></div>
        <div class="row wrap" style="gap:6px"><button class="btn primary" id="t-flow" style="flex:1 1 100%">${icon('play', 'sm')} Open stopcock</button><button class="btn" id="t-ml">+1 mL</button><button class="btn" id="t-drop">+1 drop</button><button class="btn" id="t-rst" title="Refill and reset" aria-label="Refill and reset">${icon('refresh', 'sm')}</button></div>
        <button class="btn block mt" id="t-rec">${icon('plus', 'sm')} Record end point</button>
      </div></div>
      <div class="grid g2 mt">
        <div class="card"><div class="card-head"><h3>Observation table</h3><span class="subtle" id="t-n">0 trials</span></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Trial</th><th class="num">Initial (mL)</th><th class="num">Final (mL)</th><th class="num">NaOH used (mL)</th><th>Indicator</th></tr></thead><tbody id="t-obs"><tr><td colspan="5" class="subtle center">Titrate until the colour changes, then record the end point.</td></tr></tbody></table></div><div class="callout good mt hidden" id="t-calc">${icon('calculator')}<span></span></div></div>
        <div class="card"><div class="card-head"><h3>Titration curve</h3><span class="subtle">pH vs volume of NaOH</span></div><div class="chart-box"><canvas id="t-ch"></canvas></div></div>
      </div>`;
  }
  function titLab(host) {
    const cv = $('#tit-cv', host);
    let Va = 20, Ma = 0.12, Mb = 0.1, Vb = 0, ind = 'php', flowing = false, raf, last = performance.now(), drops = [], burette0 = 0;
    const trials = [];
    const ch = chart($('#t-ch', host), { type: 'line', data: { datasets: [{ label: 'pH', data: [], borderColor: PALETTE[0], pointRadius: 0, borderWidth: 2, tension: 0 }] }, options: { animation: false, parsing: false, scales: { x: { type: 'linear', min: 0, max: 50, title: { display: true, text: 'NaOH added (mL)' } }, y: { min: 0, max: 14, title: { display: true, text: 'pH' } } }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${c.parsed.x.toFixed(1)} mL → pH ${c.parsed.y.toFixed(2)}` } } } } });
    const pH = vb => { const na = Ma * Va, nb = Mb * vb, V = (Va + vb) / 1000; if (Math.abs(na - nb) < 1e-9) return 7; if (nb < na) return Math.max(0, -Math.log10((na - nb) / 1000 / V)); return Math.min(14, 14 + Math.log10((nb - na) / 1000 / V)); };
    const eqV = () => Ma * Va / Mb;
    const eff = () => Vb - burette0; // NaOH added in the current trial (fresh flask each trial)
    function colour(ph) {
      if (ind === 'php') { if (ph < 8.2) return ['Colourless', 'rgba(219,234,254,.55)']; const k = Math.min(1, (ph - 8.2) / 2); return [k > 0.6 ? 'Deep pink' : 'Pale pink', `rgba(236,72,153,${0.25 + k * 0.55})`]; }
      if (ph < 3.1) return ['Red', 'rgba(220,38,38,.6)']; if (ph < 4.4) return ['Orange', 'rgba(234,88,12,.55)']; return ['Yellow', 'rgba(250,204,21,.55)'];
    }
    function sync() {
      const p = pH(eff()); const c = colour(p);
      $('#o-va', host).textContent = Va.toFixed(1) + ' mL'; $('#t-vb', host).textContent = eff().toFixed(2) + ' mL'; $('#t-ph', host).textContent = p.toFixed(2); $('#t-col', host).textContent = c[0];
      const e = eff(); const d = ch.data.datasets[0].data; if (!d.length || e - d[d.length - 1].x >= 0.05 || e < d[d.length - 1].x) { if (e < (d.length ? d[d.length - 1].x : 0)) d.length = 0; d.push({ x: +e.toFixed(2), y: +p.toFixed(2) }); ch.options.scales.x.max = Math.max(50, Math.ceil(eqV() * 1.6 / 5) * 5); ch.update('none'); }
    }
    function addVol(v) {
      if (Vb >= 50) { flowing = false; toast('Burette is empty. Refill to continue.', 'info'); return; }
      const before = pH(eff()); Vb = Math.min(50, Vb + v); drops.push({ y: 0, t: 0 });
      const after = pH(eff());
      const thr = ind === 'php' ? 8.2 : 4.4;
      if (before < thr && after >= thr) { flowing = false; $('#t-flow', host).innerHTML = icon('play', 'sm') + ' Open stopcock'; toast(`Colour change after ${eff().toFixed(2)} mL of NaOH. End point reached!`, 'good'); }
      sync();
    }
    function draw(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (flowing) { const before = Vb; addVol(dt * 1.2); if (Vb === before) flowing = false; }
      const { ctx, w: W, h: H } = fitCanvas(cv); ctx.clearRect(0, 0, W, H);
      const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#F8FAFC'); bg.addColorStop(1, '#EEF2FF'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      const cx = W / 2, bTop = 18, bH = H * 0.5, bW = 26;
      // stand
      ctx.fillStyle = '#94A3B8'; ctx.fillRect(cx - 110, H - 22, 220, 8); ctx.fillRect(cx - 100, 10, 6, H - 26); ctx.fillRect(cx - 100, bTop + 40, 100 - bW / 2, 5);
      // burette with liquid
      const frac = 1 - Vb / 50;
      ctx.fillStyle = 'rgba(191,219,254,.75)'; ctx.fillRect(cx - bW / 2 + 3, bTop + (1 - frac) * bH, bW - 6, frac * bH);
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 2; ctx.strokeRect(cx - bW / 2, bTop, bW, bH);
      ctx.fillStyle = '#64748B'; ctx.font = '10px ' + getComputedStyle(document.body).fontFamily; ctx.textAlign = 'right';
      for (let i = 0; i <= 50; i += 10) { const y = bTop + i / 50 * bH; ctx.fillRect(cx - bW / 2, y, 7, 1); ctx.fillText(i, cx - bW / 2 - 4, y + 3); }
      // stopcock + tip
      ctx.fillStyle = flowing ? '#16A34A' : '#334155'; ctx.fillRect(cx - 14, bTop + bH + 4, 28, 7);
      ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.moveTo(cx - 4, bTop + bH); ctx.lineTo(cx + 4, bTop + bH); ctx.lineTo(cx + 1, bTop + bH + 30); ctx.lineTo(cx - 1, bTop + bH + 30); ctx.fill();
      // drops
      const fy = H - 150;
      drops.forEach(d => { d.t += dt; d.y = bTop + bH + 32 + d.t * d.t * 900; }); drops = drops.filter(d => d.y < fy + 40);
      ctx.fillStyle = 'rgba(96,165,250,.9)'; drops.forEach(d => { ctx.beginPath(); ctx.arc(cx, d.y, 3, 0, 7); ctx.fill(); });
      if (flowing && Math.random() < 0.5) drops.push({ y: 0, t: 0 });
      // conical flask
      const c = colour(pH(eff()));
      ctx.save(); ctx.beginPath(); ctx.moveTo(cx - 14, fy); ctx.lineTo(cx + 14, fy); ctx.lineTo(cx + 14, fy + 30); ctx.lineTo(cx + 70, H - 32); ctx.lineTo(cx - 70, H - 32); ctx.lineTo(cx - 14, fy + 30); ctx.closePath(); ctx.clip();
      const level = H - 32 - (40 + (Va + eff()) * 0.9); ctx.fillStyle = c[1]; ctx.fillRect(cx - 80, level, 160, H);
      ctx.restore();
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 14, fy); ctx.lineTo(cx - 14, fy + 30); ctx.lineTo(cx - 70, H - 32); ctx.lineTo(cx + 70, H - 32); ctx.lineTo(cx + 14, fy + 30); ctx.lineTo(cx + 14, fy); ctx.stroke();
      // labels
      ctx.fillStyle = '#334155'; ctx.font = '600 12.5px ' + getComputedStyle(document.body).fontFamily; ctx.textAlign = 'left';
      ctx.fillText(`Burette: NaOH ${Mb.toFixed(2)} M`, cx + 24, bTop + 14); ctx.fillText(`Reading: ${Vb.toFixed(2)} mL`, cx + 24, bTop + 32);
      ctx.fillText(`Flask: ${Va} mL HCl + ${ind === 'php' ? 'phenolphthalein' : 'methyl orange'}`, 14, H - 8);
      ctx.textAlign = 'right'; ctx.fillText(`pH ${pH(eff()).toFixed(2)}`, W - 14, H - 8);
      raf = requestAnimationFrame(draw);
    }
    const reset = () => { Vb = 0; burette0 = 0; flowing = false; drops = []; ch.data.datasets[0].data = []; $('#t-flow', host).innerHTML = icon('play', 'sm') + ' Open stopcock'; sync(); };
    $('#s-va', host).oninput = e => { Va = +e.target.value; reset(); };
    $('#s-ma', host).onchange = e => { Ma = +e.target.value; reset(); };
    $('#s-mb', host).onchange = e => { Mb = +e.target.value; reset(); };
    $$('[data-ind]', host).forEach(b => b.onclick = () => { ind = b.dataset.ind; $$('[data-ind]', host).forEach(x => x.classList.toggle('active', x === b)); sync(); });
    $('#t-flow', host).onclick = e => { flowing = !flowing; e.currentTarget.innerHTML = flowing ? icon('pause', 'sm') + ' Close stopcock' : icon('play', 'sm') + ' Open stopcock'; };
    $('#t-ml', host).onclick = () => addVol(1);
    $('#t-drop', host).onclick = () => addVol(0.05);
    $('#t-rst', host).onclick = () => { reset(); toast('Burette refilled to 0.00 mL', 'info'); };
    $('#t-rec', host).onclick = () => {
      const thr = ind === 'php' ? 8.2 : 4.4;
      if (pH(eff()) < thr) { toast('The colour has not changed yet. Keep adding NaOH slowly.', 'info'); return; }
      const used = eff();
      trials.push({ i: burette0, f: Vb, used, ind });
      $('#t-obs', host).innerHTML = trials.map((t, k) => `<tr><td>${k + 1}</td><td class="num">${t.i.toFixed(2)}</td><td class="num">${t.f.toFixed(2)}</td><td class="num"><b>${t.used.toFixed(2)}</b></td><td>${t.ind === 'php' ? 'Phenolphthalein' : 'Methyl orange'}</td></tr>`).join('');
      $('#t-n', host).textContent = trials.length + ' trial' + (trials.length > 1 ? 's' : '');
      const avgV = trials.reduce((t, x) => t + x.used, 0) / trials.length;
      const M = Mb * avgV / Va;
      const c = $('#t-calc', host); c.classList.remove('hidden');
      c.querySelector('span').innerHTML = `<b>Calculation:</b> M(HCl) = M(NaOH) × V(NaOH) ÷ V(HCl) = ${Mb.toFixed(2)} × ${avgV.toFixed(2)} ÷ ${Va} = <b>${M.toFixed(3)} M</b>${trials.length >= 2 ? (Math.abs(trials[trials.length - 1].used - trials[trials.length - 2].used) <= 0.1 ? ' · Concordant readings ✔' : ' · Repeat until two readings agree within 0.1 mL') : ' · Repeat for concordant readings'}`;
      toast('Trial recorded: ' + used.toFixed(2) + ' mL used');
      // next trial: fresh acid in the flask; the burette continues from its current reading
      burette0 = Vb; ch.data.datasets[0].data = []; sync();
      if (Vb > 50 - eqV() - 2) toast('Not enough NaOH left for another trial. Refill the burette.', 'info'); else toast('Flask refilled with fresh HCl for the next trial', 'info');
    };
    sync(); raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }

  /* ============================ Biology: interactive microscope ============================ */
  function micHTML() {
    return `<div class="grid g-2-1">
      <div class="card pad0 mic-wrap"><canvas class="lab-canvas" id="mic-cv" style="border:0;border-radius:0;cursor:grab"></canvas><div class="mic-tip" id="mic-tip" hidden></div></div>
      <div class="card">
        <div class="ctrl"><label style="font-weight:600;font-size:13px">Specimen slide</label><select class="select sm" id="m-spec"><option value="onion">Onion peel (plant cells)</option><option value="cheek">Human cheek cells (animal cells)</option><option value="leaf">Leaf epidermis (stomata)</option></select></div>
        <div class="ctrl"><label style="font-weight:600;font-size:13px">Objective lens (eyepiece 10×)</label><div class="seg" id="m-obj"><button data-obj="4" class="active">4×</button><button data-obj="10">10×</button><button data-obj="40">40×</button></div></div>
        <div class="ctrl"><div class="row"><label>Coarse focus</label><output id="o-cf">20</output></div><input type="range" class="range" id="m-cf" min="0" max="100" step="1" value="20"></div>
        <div class="ctrl"><div class="row"><label>Fine focus</label><output id="o-ff">0</output></div><input type="range" class="range" id="m-ff" min="-10" max="10" step="0.5" value="0"></div>
        <div class="ctrl"><div class="row"><label>Light intensity</label><output id="o-li">60%</output></div><input type="range" class="range" id="m-li" min="10" max="100" step="5" value="60"></div>
        <div class="row between ctrl"><label style="font-weight:600" id="m-stain-l">Stain (iodine)</label><span class="toggle"><input type="checkbox" id="m-stain" aria-labelledby="m-stain-l"><span></span></span></div>
        <div class="readout mb"><div><span>Magnification</span><b id="m-mag">40×</b></div><div><span>Field of view</span><b id="m-fov">4.5 mm</b></div><div><span>Focus</span><b id="m-foc">—</b></div></div>
        <button class="btn primary block" id="m-rec">${icon('plus', 'sm')} Record observation</button>
      </div></div>
      <div class="card mt"><div class="card-head"><h3>Observation table</h3><span class="subtle" id="m-n">0 observations</span></div><div class="table-wrap"><table class="tbl"><thead><tr><th>#</th><th>Specimen</th><th class="num">Magnification</th><th>Stain</th><th class="num">Focus</th><th>Structures identified</th></tr></thead><tbody id="m-obs"><tr><td colspan="6" class="subtle center">Focus the specimen, click structures to identify them, then record your observation.</td></tr></tbody></table></div></div>`;
  }
  function micLab(host) {
    const cv = $('#mic-cv', host), tip = $('#mic-tip', host);
    let spec = 'onion', obj = 4, coarse = 20, fine = 0, light = 60, stain = false, panX = 0, panY = 0, raf, drag = null;
    const found = new Set(); const obs = [];
    const TARGET = { 4: 46, 10: 58, 40: 64 }; // coarse focus position where each objective is sharp (fine adds ±)
    const focusQ = () => { const d = Math.abs(coarse + fine * 0.6 - TARGET[obj]); return Math.max(0, Math.round(100 - d * (obj === 40 ? 14 : obj === 10 ? 7 : 4))); };
    const blurPx = () => Math.min(14, (100 - focusQ()) / 8);
    const SPEC = { onion: 'Onion peel', cheek: 'Cheek cells', leaf: 'Leaf epidermis' };
    const rnd = DB.seeded(7);
    const cheek = Array.from({ length: 40 }, () => ({ x: (rnd() - 0.5) * 900, y: (rnd() - 0.5) * 900, r: 22 + rnd() * 10, a: rnd() * 6, n: [(rnd() - 0.5) * 8, (rnd() - 0.5) * 8] }));
    const stom = Array.from({ length: 14 }, () => ({ x: (rnd() - 0.5) * 900, y: (rnd() - 0.5) * 900, a: rnd() * 3 }));
    function scene(ctx, s, R) {
      // returns hit-test list of {x,y,r,label}
      const hits = [];
      if (spec === 'onion') {
        const w = 64 * s, h = 24 * s;
        ctx.fillStyle = stain ? 'rgba(234,179,8,.18)' : 'rgba(226,232,240,.35)'; ctx.fillRect(-R, -R, 2 * R, 2 * R);
        ctx.strokeStyle = stain ? 'rgba(161,98,7,.8)' : 'rgba(100,116,139,.7)'; ctx.lineWidth = Math.max(1.5, s * 1.4);
        for (let row = -Math.ceil(R / h) - 2; row <= Math.ceil(R / h) + 2; row++) {
          const off = (row % 2) * w / 2;
          for (let c = -Math.ceil(R / w) - 2; c <= Math.ceil(R / w) + 2; c++) {
            const x = c * w + off + (panX * s % w), y = row * h + (panY * s % h);
            ctx.strokeRect(x, y, w, h);
            const nx = x + w * (0.3 + ((row * 7 + c * 3) % 5) / 12), ny = y + h / 2;
            ctx.fillStyle = stain ? 'rgba(120,53,15,.85)' : 'rgba(148,163,184,.45)'; ctx.beginPath(); ctx.ellipse(nx, ny, 5 * s, 4 * s, 0, 0, 7); ctx.fill();
            hits.push({ x: nx, y: ny, r: 7 * s, label: 'Nucleus' }); hits.push({ x: x + w / 2, y, r: 4 * s, label: 'Cell wall', wall: true });
          }
        }
      } else if (spec === 'cheek') {
        ctx.fillStyle = 'rgba(241,245,249,.5)'; ctx.fillRect(-R, -R, 2 * R, 2 * R);
        cheek.forEach(c => {
          const x = (c.x + panX) * s / 2, y = (c.y + panY) * s / 2, r = c.r * s;
          ctx.fillStyle = stain ? 'rgba(59,130,246,.18)' : 'rgba(226,232,240,.55)'; ctx.strokeStyle = stain ? 'rgba(37,99,235,.7)' : 'rgba(148,163,184,.8)'; ctx.lineWidth = Math.max(1, s);
          ctx.beginPath(); for (let k = 0; k <= 9; k++) { const a = c.a + k / 9 * Math.PI * 2; const rr = r * (0.85 + 0.15 * Math.sin(k * 2.3 + c.a)); ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = stain ? 'rgba(30,64,175,.9)' : 'rgba(100,116,139,.55)'; ctx.beginPath(); ctx.arc(x + c.n[0] * s, y + c.n[1] * s, 4.5 * s, 0, 7); ctx.fill();
          hits.push({ x: x + c.n[0] * s, y: y + c.n[1] * s, r: 6 * s, label: 'Nucleus' }); hits.push({ x, y, r: r * 0.8, label: 'Cytoplasm' });
        });
      } else {
        ctx.fillStyle = 'rgba(220,252,231,.55)'; ctx.fillRect(-R, -R, 2 * R, 2 * R);
        ctx.strokeStyle = 'rgba(21,128,61,.45)'; ctx.lineWidth = Math.max(1, s);
        for (let k = -12; k <= 12; k++) { ctx.beginPath(); for (let t = -R; t <= R; t += 6) ctx.lineTo(t, k * 34 * s + Math.sin((t + panX * s) / (14 * s)) * 6 * s + panY * s % (34 * s)); ctx.stroke(); }
        stom.forEach(c => {
          const x = (c.x + panX) * s / 2, y = (c.y + panY) * s / 2;
          ctx.save(); ctx.translate(x, y); ctx.rotate(c.a);
          ctx.fillStyle = 'rgba(22,163,74,.75)'; [-1, 1].forEach(sd => { ctx.beginPath(); ctx.ellipse(sd * 5 * s, 0, 5 * s, 12 * s, 0, 0, 7); ctx.fill(); });
          ctx.fillStyle = 'rgba(15,23,42,.65)'; ctx.beginPath(); ctx.ellipse(0, 0, 1.6 * s, 8 * s, 0, 0, 7); ctx.fill();
          ctx.fillStyle = 'rgba(21,128,61,.9)'; for (let q = 0; q < 4; q++) { ctx.beginPath(); ctx.arc((q % 2 ? 6 : -6) * s, (q < 2 ? -5 : 5) * s, 1.6 * s, 0, 7); ctx.fill(); }
          ctx.restore();
          hits.push({ x, y, r: 6 * s, label: 'Stoma (pore)' }); hits.push({ x, y, r: 14 * s, label: 'Guard cells' });
        });
      }
      return hits;
    }
    let lastHits = [];
    function draw() {
      const { ctx, w: W, h: H } = fitCanvas(cv);
      ctx.fillStyle = '#0B1120'; ctx.fillRect(0, 0, W, H);
      const R = Math.min(W, H) / 2 - 16, cx = W / 2, cy = H / 2;
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.clip();
      const lb = light / 100;
      ctx.fillStyle = `rgb(${Math.round(250 * lb + 5)},${Math.round(248 * lb + 5)},${Math.round(240 * lb + 5)})`; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
      ctx.translate(cx, cy);
      ctx.filter = `blur(${blurPx().toFixed(1)}px) brightness(${0.55 + lb * 0.6})`;
      lastHits = scene(ctx, obj / 4, R).map(h => ({ ...h, x: h.x + cx, y: h.y + cy }));
      ctx.filter = 'none';
      ctx.restore();
      const vg = ctx.createRadialGradient(cx, cy, R * 0.75, cx, cy, R); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); ctx.fillStyle = vg; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
      ctx.strokeStyle = '#1E293B'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, R + 3, 0, 7); ctx.stroke();
      ctx.fillStyle = '#CBD5E1'; ctx.font = '600 12px ' + getComputedStyle(document.body).fontFamily; ctx.textAlign = 'left';
      ctx.fillText(`${SPEC[spec]} · ${obj * 10}×`, 12, 20); ctx.textAlign = 'right'; ctx.fillText(focusQ() >= 85 ? 'In focus ✓' : 'Adjust focus', W - 12, 20);
      // scale bar
      const um = { 4: 200, 10: 100, 40: 20 }[obj]; const px = um / ({ 4: 4500, 10: 1800, 40: 450 }[obj]) * 2 * R;
      ctx.fillStyle = '#E2E8F0'; ctx.fillRect(W - 24 - px, H - 22, px, 4); ctx.fillText(um + ' µm', W - 24, H - 28);
      raf = requestAnimationFrame(draw);
    }
    function sync() {
      $('#o-cf', host).textContent = coarse; $('#o-ff', host).textContent = fine; $('#o-li', host).textContent = light + '%';
      $('#m-mag', host).textContent = obj * 10 + '×'; $('#m-fov', host).textContent = { 4: '4.5 mm', 10: '1.8 mm', 40: '0.45 mm' }[obj];
      const q = focusQ(); const f = $('#m-foc', host); f.textContent = q + '%'; f.style.color = q >= 85 ? 'var(--good)' : q >= 50 ? 'var(--warn)' : 'var(--bad)';
    }
    $('#m-spec', host).onchange = e => { spec = e.target.value; found.clear(); panX = panY = 0; sync(); };
    $$('[data-obj]', host).forEach(b => b.onclick = () => { const n = +b.dataset.obj; if (n === 40 && Math.abs(coarse - TARGET[10]) > 6 && obj !== 40) toast('Tip: focus at 10× first, then switch to 40× and use only the fine focus.', 'info'); obj = n; $$('[data-obj]', host).forEach(x => x.classList.toggle('active', x === b)); if (obj === 40) coarse = Math.max(coarse, TARGET[40] - 4); $('#m-cf', host).value = coarse; sync(); });
    $('#m-cf', host).oninput = e => { coarse = +e.target.value; if (obj === 40) toast('Careful: at 40× use the fine focus to avoid cracking the slide.', 'info'); sync(); };
    $('#m-ff', host).oninput = e => { fine = +e.target.value; sync(); };
    $('#m-li', host).oninput = e => { light = +e.target.value; sync(); };
    $('#m-stain', host).onchange = e => { stain = e.target.checked; $('#m-stain-l', host).textContent = spec === 'cheek' ? 'Stain (methylene blue)' : 'Stain (iodine)'; if (stain) toast(spec === 'cheek' ? 'Methylene blue added: nuclei appear dark blue' : 'Iodine added: nuclei and cell walls are clearer', 'info'); };
    cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, px: panX, py: panY, moved: false }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; });
    cv.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true; panX = drag.px + dx / (obj / 4); panY = drag.py + dy / (obj / 4); });
    cv.addEventListener('pointerup', e => {
      const wasDrag = drag && drag.moved; drag = null; cv.style.cursor = 'grab'; if (wasDrag) return;
      const r = cv.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top;
      if (focusQ() < 70) { toast('The image is blurry. Adjust the focus before identifying structures.', 'info'); return; }
      const h = lastHits.filter(t => Math.hypot(t.x - x, t.y - y) <= t.r).sort((a, b) => a.r - b.r)[0];
      const label = h ? h.label : spec === 'onion' ? 'Cytoplasm' : spec === 'leaf' ? 'Epidermal cell' : 'Background (no cell)';
      if (spec === 'onion' && !stain && label === 'Nucleus') { tip.hidden = false; tip.textContent = 'Something is there… add a stain to see it clearly'; }
      else { found.add(label); tip.hidden = false; tip.innerHTML = `<b>${esc(label)}</b>`; }
      tip.style.left = x + 'px'; tip.style.top = y + 'px'; clearTimeout(tip._t); tip._t = setTimeout(() => { tip.hidden = true; }, 1800);
    });
    $('#m-rec', host).onclick = () => {
      const q = focusQ();
      if (q < 80) { toast('Get a sharper image first (focus ≥ 80%).', 'info'); return; }
      obs.push({ spec: SPEC[spec], mag: obj * 10, stain, q, found: [...found] });
      $('#m-obs', host).innerHTML = obs.map((o, i) => `<tr><td>${i + 1}</td><td>${o.spec}</td><td class="num">${o.mag}×</td><td>${o.stain ? 'Yes' : 'No'}</td><td class="num">${o.q}%</td><td>${o.found.length ? o.found.map(f => `<span class="badge">${esc(f)}</span>`).join(' ') : '<span class="subtle">None yet: click on structures</span>'}</td></tr>`).join('');
      $('#m-n', host).textContent = obs.length + ' observation' + (obs.length > 1 ? 's' : '');
      toast('Observation recorded');
    };
    sync(); raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }
})();
