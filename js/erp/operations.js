/* =========================================================================
   Campus operations: Transport (with simulated live tracking), Hostel,
   Inventory & Assets, Library Circulation, plus parent bus tracking and
   the student's library page
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, avatar, fmtDate, inr, stat, status, pageHead, modal, toast, opts, formData, chart, PALETTE, drawer, bar, confirmBox } = UI;
  const X = ERPDB;
  const D = () => ERP.db();
  const stu = id => DB.studentById[id] || { name: id, id, classId: '—' };
  const staffName = id => (X.staffById[id] || {}).name || '—';
  const COLORS = ['#4F46E5', '#0D9488', '#D97706', '#DB2777', '#0284C7', '#65A30D'];

  /* ------------------------------ Live tracking simulation ------------------------------ */
  const path = rt => rt.stops.map(s => [s.x, s.y]).concat([X.SCHOOL_XY]);
  const tripMin = rt => rt.stops.length * 8 + 10;
  function busState(rt, i, now) {
    // Each bus loops a morning pickup run; the cycle is compressed so the demo moves visibly
    const cycle = 150, f = (((now / 1000) + i * 23) % cycle) / cycle;
    const prog = Math.min(1, f * 1.2); // the last part of each cycle the bus waits at school
    const pts = path(rt); const seg = []; let total = 0;
    for (let k = 1; k < pts.length; k++) { const l = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); seg.push(l); total += l; }
    let d = prog * total, k = 0; while (k < seg.length - 1 && d > seg[k]) { d -= seg[k]; k++; }
    const t = seg[k] ? Math.min(1, d / seg[k]) : 1;
    const x = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t, y = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t;
    const atSchool = prog >= 1;
    const delayed = i === 4 && !atSchool && prog > 0.3; // one bus is stuck in traffic for the demo
    const mins = Math.round((1 - prog) * tripMin(rt)) + (delayed ? 6 : 0);
    // Share of the whole trip at which the bus reaches each stop (stop k is point k of the path)
    const at = [0]; seg.forEach((l, n) => at.push(at[n] + l / total));
    return { x, y, prog, k, t, at, atSchool, delayed, mins, speed: atSchool ? 0 : delayed ? 8 : 22 + ((i * 7 + Math.floor(now / 4000)) % 14) };
  }
  // Minutes until the bus reaches a stop: -1 once it has passed, null when the run is over
  const etaTo = (rt, st, stopIdx) => { if (st.atSchool) return null; if (st.prog >= st.at[stopIdx]) return -1; return Math.max(1, Math.round((st.at[stopIdx] - st.prog) * tripMin(rt))) + (st.delayed ? 6 : 0); };
  function mapSVG(routes, o) {
    o = o || {};
    const roads = [[0, 120, 1000, 160], [0, 420, 1000, 380], [180, 0, 240, 620], [760, 0, 700, 620], [0, 300, 1000, 300], [520, 0, 520, 620]];
    return `<svg class="erp-map" viewBox="0 0 1000 620" role="img" aria-label="Map of bus routes">
      <rect width="1000" height="620" fill="#F1F5F9"/>
      <path d="M60 520 Q 140 470 220 540 T 380 560" fill="#DCFCE7" opacity=".9"/><ellipse cx="820" cy="170" rx="70" ry="38" fill="#DBEAFE"/><ellipse cx="300" cy="230" rx="44" ry="26" fill="#DBEAFE"/>
      ${roads.map(r => `<line x1="${r[0]}" y1="${r[1]}" x2="${r[2]}" y2="${r[3]}" stroke="#fff" stroke-width="9"/>`).join('')}
      ${routes.map(rt => { const i = X.routes.indexOf(rt); const c = COLORS[i]; const faded = o.focus && o.focus !== rt.id; return `<g opacity="${faded ? 0.25 : 1}"><polyline points="${path(rt).map(p => p.join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="4" stroke-linejoin="round" stroke-dasharray="${faded ? '6 6' : ''}"/>
        ${rt.stops.map((s, k) => `<g><circle cx="${s.x}" cy="${s.y}" r="${o.mark && o.mark.route === rt.id && o.mark.stop === k ? 9 : 5}" fill="#fff" stroke="${c}" stroke-width="${o.mark && o.mark.route === rt.id && o.mark.stop === k ? 4 : 2.5}"/>${o.labels || (o.mark && o.mark.route === rt.id) ? `<text x="${s.x + 9}" y="${s.y - 8}" class="erp-map-lbl">${esc(s.name)}</text>` : ''}</g>`).join('')}</g>`; }).join('')}
      <g transform="translate(${X.SCHOOL_XY[0]},${X.SCHOOL_XY[1]})"><rect x="-17" y="-17" width="34" height="34" rx="9" fill="#0F172A"/><path d="M8 -3 0 -7 -8 -3 0 1 8 -3Z M-5 -1.5v3.5c2.5 2 7.5 2 10 0v-3.5" fill="none" stroke="#fff" stroke-width="1.6" transform="scale(1.3)"/><text y="32" text-anchor="middle" class="erp-map-lbl" style="font-weight:700">School</text></g>
      <g id="buses"></g></svg>`;
  }
  function drawBuses(svg, routes, focus) {
    const g = svg.querySelector('#buses'); const now = Date.now();
    g.innerHTML = routes.map(rt => { const i = X.routes.indexOf(rt); const s = busState(rt, i, now); return `<g transform="translate(${s.x.toFixed(1)},${s.y.toFixed(1)})" class="erp-bus" data-bus="${rt.id}" opacity="${focus && focus !== rt.id ? 0.35 : 1}"><circle r="15" fill="${COLORS[i]}" stroke="#fff" stroke-width="3"/>${s.delayed ? '<circle r="20" fill="none" stroke="#DC2626" stroke-width="2" stroke-dasharray="4 3"/>' : ''}<text text-anchor="middle" y="4.5" fill="#fff" style="font:700 12px var(--font)">${i + 1}</text></g>`; }).join('');
  }

  /* ============================ Transport ============================ */
  Nav.register('transport', {
    title: 'Transport',
    render(el, param) {
      const d = D();
      const seats = X.routes.reduce((a, r) => a + r.capacity, 0), riding = Object.keys(d.transportAlloc).length;
      el.innerHTML = pageHead('Transport', `${X.routes.length} routes · ${riding} students · ${seats} seats · GPS tracking and parent alerts`) + `
        <div class="kpi-row mb">${stat({ icon: 'bus', tint: 'indigo', label: 'Buses on the road', value: X.routes.length })}${stat({ icon: 'users', tint: 'teal', label: 'Students using transport', value: riding, sub: Math.round(riding / seats * 100) + '% of seats' })}${stat({ icon: 'wallet', tint: 'amber', label: 'Transport fee billed', value: ERP.crore(Object.values(d.transportAlloc).reduce((a, x) => a + X.routeById[x.route].fee, 0)) })}${stat({ icon: 'alert', tint: 'pink', label: 'Vehicle documents due', value: d.vehicles.reduce((n, v) => n + ['insurance', 'fitness', 'permit', 'puc'].filter(k => ERP.docStatus(v[k]) !== 'Valid').length, 0) })}</div>`;
      return ERP.tabbed(el, [{ id: 'live', label: 'Live tracking', icon: 'map' }, { id: 'routes', label: 'Routes & stops', icon: 'pin' }, { id: 'riders', label: 'Students', icon: 'users' }, { id: 'fleet', label: 'Fleet & compliance', icon: 'bus' }, { id: 'requests', label: 'Requests', icon: 'inbox', count: d.transportRequests.filter(r => r.status === 'Pending').length || null }], param,
        (tab, body) => ({ live, routes: routesTab, riders, fleet, requests })[tab](body));
    }
  });

  function live(body) {
    let focus = null;
    body.innerHTML = ERP.demoNote('bus positions are simulated and loop every few minutes. A real deployment would read GPS devices fitted in each bus.') + `<div class="grid g-3-2"><div class="card" style="padding:10px"><div id="tr-map"></div><div class="row wrap mt" style="gap:12px;padding:0 6px 4px">${X.routes.map((r, i) => `<span class="row" style="gap:6px;font-size:12.5px"><i style="width:14px;height:4px;border-radius:2px;background:${COLORS[i]}"></i>${esc(r.name.split(' · ')[1])}</span>`).join('')}</div></div><div class="card"><div class="card-head"><h3>Fleet status</h3><span class="subtle" id="tr-clock"></span></div><div class="list" id="tr-list"></div></div></div>`;
    $('#tr-map', body).innerHTML = mapSVG(X.routes, {});
    let svg = $('svg.erp-map', body);
    const tick = () => {
      if (!document.body.contains(svg)) return;
      drawBuses(svg, X.routes, focus);
      const now = Date.now();
      $('#tr-clock', body).textContent = 'Updated ' + new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      $('#tr-list', body).innerHTML = X.routes.map((rt, i) => { const s = busState(rt, i, now); const v = D().vehicles[i]; const total = ERP.riders(rt.id).length;
        return `<div class="li" data-focus="${rt.id}" style="cursor:pointer;${focus === rt.id ? 'background:var(--primary-50);border-radius:10px;padding-left:8px' : ''}"><span class="li-ic" style="background:${COLORS[i]};color:#fff">${icon('bus', 'sm')}</span><div class="grow"><b>${esc(rt.name)}</b><div class="subtle" style="font-size:12.5px">${v.reg} · ${s.atSchool ? 'Reached school' : 'Next: ' + esc(s.k + 1 < rt.stops.length ? rt.stops[s.k + 1].name : 'School') + ' · ' + s.speed + ' km/h'}</div><div style="margin-top:4px">${bar(s.prog * 100, COLORS[i], 'thin')}</div></div><div style="text-align:right;min-width:86px">${status(s.atSchool ? 'At school' : s.delayed ? 'Late' : 'On route')}<div class="subtle" style="font-size:12px;margin-top:3px">${s.atSchool ? total + ' on board' : s.mins + ' min to school'}</div></div></div>`; }).join('');
      $$('[data-focus]', body).forEach(x => x.onclick = () => { focus = focus === x.dataset.focus ? null : x.dataset.focus; $('#tr-map', body).innerHTML = mapSVG(X.routes, { focus, labels: !!focus }); svg = $('svg.erp-map', body); tick(); });
    };
    tick(); const id1 = setInterval(tick, 1000);
    return () => clearInterval(id1);
  }

  const arrive = rt => { const t = 6 * 60 + 35 + rt.stops.length * 8 + 10; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  function routesTab(body) {
    body.innerHTML = `<div class="grid g2">${X.routes.map((rt, i) => { const rid = ERP.riders(rt.id); return `<div class="card"><div class="card-head"><span class="li-ic" style="background:${COLORS[i]};color:#fff">${icon('bus', 'sm')}</span><h3>${esc(rt.name)}</h3><span class="subtle">${rt.km} km · ${inr(rt.fee)}/yr</span></div>
      <div class="row mb" style="gap:16px;font-size:13px"><span>${icon('bus', 'sm')} ${rt.vehicle}</span><span>${icon('user', 'sm')} ${esc(staffName(rt.driver))}</span><span>${icon('users', 'sm')} ${rid.length}/${rt.capacity}</span></div>${bar(rid.length / rt.capacity * 100, rid.length / rt.capacity > 0.9 ? 'var(--warn)' : COLORS[i], 'thin')}
      <div class="table-wrap mt"><table class="tbl"><thead><tr><th>#</th><th>Stop</th><th>Pick-up</th><th>Drop</th><th class="num">Students</th></tr></thead><tbody>${rt.stops.map((s, k) => `<tr><td>${k + 1}</td><td>${esc(s.name)}</td><td class="mono">${s.pickup}</td><td class="mono">${s.drop}</td><td class="num">${rid.filter(r => r.stop === k).length}</td></tr>`).join('')}<tr><td></td><td><b>School</b></td><td class="mono">${arrive(rt)}</td><td class="mono">14:40</td><td></td></tr></tbody></table></div>
      <div class="subtle mt" style="font-size:12.5px">Attendant: ${esc(staffName(rt.attendant))}</div></div>`; }).join('')}</div>`;
  }

  function riders(body) {
    const rows = () => Object.entries(D().transportAlloc).map(([sid, a]) => ({ s: stu(sid), a, rt: X.routeById[a.route] })).filter(x => x.s.classId);
    body.innerHTML = '<div id="rd-t"></div>';
    const tbl = UI.dataTable($('#rd-t', body), { rows, pageSize: 12, placeholder: 'Search student or stop…', text: x => x.s.name + ' ' + x.s.id + ' ' + x.rt.stops[x.a.stop].name,
      actions: `<button class="btn sm" id="rd-x">${icon('download', 'sm')} Export</button><button class="btn sm primary" id="rd-add">${icon('plus', 'sm')} Allocate</button>`,
      filters: [{ label: 'All routes', options: X.routes.map(r => [r.id, r.name]), fn: (x, v) => x.a.route === v }],
      cols: [
        { label: 'Student', sort: x => x.s.name, render: x => `<div class="person">${avatar(x.s.name, 'sm')}<div><b>${esc(x.s.name)}</b><small>${x.s.id} · ${x.s.classId}</small></div></div>` },
        { label: 'Route', sort: x => x.a.route, render: x => `<span class="row" style="gap:6px"><i style="width:10px;height:10px;border-radius:3px;background:${COLORS[X.routes.indexOf(x.rt)]}"></i>${esc(x.rt.name)}</span>` },
        { label: 'Stop', sort: x => x.a.stop, render: x => esc(x.rt.stops[x.a.stop].name) }, { label: 'Pick-up', sort: false, render: x => `<span class="mono">${x.rt.stops[x.a.stop].pickup}</span>` },
        { label: 'Fee', sort: x => x.rt.fee, cls: 'num', render: x => inr(x.rt.fee) },
        { label: '', sort: false, render: x => `<button class="btn sm" data-rm="${x.s.id}" title="Discontinue transport">${icon('x', 'sm')}</button>` }
      ],
      afterDraw: root => $$('[data-rm]', root).forEach(b => b.onclick = () => confirmBox('Discontinue transport?', `${esc(stu(b.dataset.rm).name)} will be removed from the route from tomorrow. The transport fee is pro-rated on the next invoice.`, 'Discontinue', () => { delete D().transportAlloc[b.dataset.rm]; ERP.log(`Discontinued transport for ${stu(b.dataset.rm).name}`, 'Transport'); ERP.save(); toast('Transport discontinued'); tbl.redraw(); }, true)) });
    $('#rd-x', body).onclick = () => { UI.download('transport-students.csv', 'Student ID,Name,Class,Route,Stop,Pick-up\n' + rows().map(x => [x.s.id, x.s.name, x.s.classId, x.rt.name, x.rt.stops[x.a.stop].name, x.rt.stops[x.a.stop].pickup].join(',')).join('\n')); toast('Exported'); };
    $('#rd-add', body).onclick = () => allocModal(null, () => tbl.redraw());
  }
  function allocModal(req, done) {
    modal({ title: 'Allocate transport', icon: 'bus', body: `<div class="form-grid"><div class="field full"><label>Student ID</label><input class="input" name="sid" value="${req ? req.studentId : ''}" placeholder="e.g. STU0120"></div><div class="field"><label>Route</label><select class="select" name="route" id="al-r">${opts(X.routes.map(r => [r.id, r.name]), req && req.route)}</select></div><div class="field"><label>Stop</label><select class="select" name="stop" id="al-s"></select></div><div class="field full" id="al-cap"></div></div>`,
      onOpen: m => { const set = () => { const rt = X.routeById[$('#al-r', m).value]; $('#al-s', m).innerHTML = opts(rt.stops.map((s, k) => [k, s.name + ' · ' + s.pickup]), req && req.stop); const n = ERP.riders(rt.id).length; $('#al-cap', m).innerHTML = `<div class="callout ${n >= rt.capacity ? 'bad' : 'info'}">${icon('users')}<span>${n} of ${rt.capacity} seats taken on ${esc(rt.vehicle)} · fee ${inr(rt.fee)} a year</span></div>`; }; $('#al-r', m).onchange = set; set(); },
      onOk: m => { const d = formData(m); if (!DB.studentById[d.sid]) { toast('Enter a valid student ID', 'bad'); return false; } const rt = X.routeById[d.route]; if (ERP.riders(rt.id).length >= rt.capacity) { toast('This bus is full; choose another route', 'bad'); return false; }
        D().transportAlloc[d.sid] = { route: d.route, stop: +d.stop, since: X.TODAY }; ERP.log(`Allocated ${stu(d.sid).name} to ${rt.name}`, 'Transport'); ERP.save(); toast(`${stu(d.sid).name} added to ${rt.name}; parents notified`); done && done(); } });
  }

  function fleet(body) {
    const V = D().vehicles;
    const docs = [['insurance', 'Insurance'], ['fitness', 'Fitness certificate'], ['permit', 'Permit'], ['puc', 'Pollution (PUC)']];
    body.innerHTML = `<div class="table-wrap"><table class="tbl"><thead><tr><th>Vehicle</th><th>Route</th><th>Driver</th>${docs.map(d => `<th>${d[1]}</th>`).join('')}<th>Last service</th><th></th></tr></thead><tbody>${V.map((v, i) => `<tr><td><b>${v.reg}</b><div class="subtle" style="font-size:12px">${v.make} · ${v.year} · ${v.seats} seats · ${v.gps}</div></td><td>${esc(X.routeById[v.route].name.split(' · ')[1])}</td><td>${esc(staffName(X.routeById[v.route].driver))}</td>
      ${docs.map(([k]) => { const s = ERP.docStatus(v[k]); return `<td>${status(s)}<div class="subtle" style="font-size:12px">${fmtDate(v[k])}</div>${s !== 'Valid' ? `<button class="link" style="font-size:12px" data-renew="${i}|${k}">Renew</button>` : ''}</td>`; }).join('')}<td>${fmtDate(v.lastService)}<div class="subtle" style="font-size:12px">${v.odometer.toLocaleString('en-IN')} km</div></td><td><button class="btn sm" data-svc="${i}">${icon('settings', 'sm')} Service</button></td></tr>`).join('')}</tbody></table></div>
      <div class="callout info mt">${icon('shield')}<span>Every bus has a GPS device, CCTV, speed governor (40 km/h), first-aid kit, fire extinguisher and a female attendant, as required by the school bus safety guidelines.</span></div>`;
    $$('[data-renew]', body).forEach(b => b.onclick = () => { const [i, k] = b.dataset.renew.split('|'); const v = V[+i]; modal({ title: 'Renew document', icon: 'file', okText: 'Save renewal', body: `<p class="muted mb">${v.reg} · ${k.toUpperCase()}</p><div class="form-grid"><div class="field"><label>New expiry date</label><input class="input" type="date" name="d" value="${X.addDays(X.TODAY, k === 'puc' ? 180 : 365)}"></div><div class="field"><label>Certificate no.</label><input class="input" name="no" value="${k.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-6)}"></div></div>`, onOk: m => { v[k] = formData(m).d; ERP.log(`Renewed ${k} for ${v.reg}`, 'Transport'); if (k === 'insurance') ERP.addVoucher('Payment', '5003', '1002', 48000, `Vehicle insurance renewal · ${v.reg}`); ERP.save(); toast('Renewal recorded'); fleet(body); } }); });
    $$('[data-svc]', body).forEach(b => b.onclick = () => { const v = V[+b.dataset.svc]; v.lastService = X.TODAY; v.odometer += 12; ERP.addVoucher('Payment', '5003', '1002', 14500, `Bus servicing · ${v.reg}`); ERP.log(`Logged service for ${v.reg}`, 'Transport'); ERP.save(); toast(`Service logged for ${v.reg}; expense posted to Accounts`); fleet(body); });
  }

  function requests(body) {
    const R = D().transportRequests;
    body.innerHTML = R.length ? `<div class="list">${R.map(r => { const s = stu(r.studentId); const rt = r.route && X.routeById[r.route]; return `<div class="li"><span>${avatar(s.name)}</span><div class="grow"><b>${esc(s.name)}</b> · ${s.classId} <span class="badge">${r.type}</span><div class="subtle" style="font-size:12.5px">${rt ? esc(rt.name) + ' · ' + esc(rt.stops[r.stop].name) + ' · ' : ''}${esc(r.note)} · ${fmtDate(r.date)}</div></div>${r.status === 'Pending' ? `<button class="btn sm" data-no="${r.id}">Decline</button><button class="btn sm primary" data-ok="${r.id}">Approve</button>` : status(r.status)}</div>`; }).join('')}</div>` : UI.empty('inbox', 'No requests', 'Parents’ transport requests appear here.');
    $$('[data-ok]', body).forEach(b => b.onclick = () => { const r = R.find(x => x.id === b.dataset.ok); if (r.type === 'Discontinue') delete D().transportAlloc[r.studentId]; else D().transportAlloc[r.studentId] = { route: r.route, stop: r.stop, since: X.TODAY }; r.status = 'Approved'; ERP.log(`Approved transport request (${r.type}) for ${stu(r.studentId).name}`, 'Transport'); Flow.decided('Transport change', r.studentId, true, r.type, 'bus-tracking'); ERP.save(); toast('Request approved; parent notified'); requests(body); });
    $$('[data-no]', body).forEach(b => b.onclick = () => { const r = R.find(x => x.id === b.dataset.no); r.status = 'Rejected'; Flow.decided('Transport change', r.studentId, false, r.type, 'bus-tracking'); ERP.save(); toast('Request declined; parent notified', 'info'); requests(body); });
  }

  /* ============================ Parent: bus tracking ============================ */
  Nav.register('bus-tracking', {
    title: 'Bus Tracking',
    render(el) {
      const kids = App.children().filter(k => D().transportAlloc[k.id]);
      if (!kids.length) { el.innerHTML = pageHead('Bus Tracking', 'Live location of your child’s school bus') + `<div class="card">${UI.empty('bus', 'No school transport', 'Your children do not use school transport. Ask the office to allocate a route.')}</div>`; return; }
      const k = kids.find(x => x.id === App.student().id) || kids[0];
      const a = D().transportAlloc[k.id]; const rt = X.routeById[a.route]; const i = X.routes.indexOf(rt); const v = D().vehicles[i]; const stop = rt.stops[a.stop];
      const alerts = (D().busAlerts = D().busAlerts || { near: true, board: true, school: true });
      el.innerHTML = pageHead('Bus Tracking', `${esc(kids.map(x => x.name.split(' ')[0]).join(' and '))} · ${esc(rt.name)} · pick-up at ${esc(stop.name)}`) + ERP.demoNote('the bus position is simulated for this preview.') + `
        <div class="grid g-3-2"><div class="card" style="padding:10px"><div id="bt-map"></div></div>
        <div class="col" style="gap:18px"><div class="card"><div class="row mb"><span class="li-ic" style="background:${COLORS[i]};color:#fff;width:46px;height:46px">${icon('bus')}</span><div class="grow"><h3>${esc(rt.name)}</h3><div class="subtle">${v.reg} · ${v.make}</div></div><span id="bt-st"></span></div>
          <div class="grid g2" style="gap:10px"><div class="mini-kpi"><small>Arrives at your stop</small><b id="bt-eta">—</b><span class="subtle">${esc(stop.name)} · ${stop.pickup}</span></div><div class="mini-kpi"><small>Reaches school</small><b id="bt-sch">—</b><span class="subtle" id="bt-sp"></span></div></div>
          <div class="divider"></div><dl class="kv"><dt>Driver</dt><dd>${esc(staffName(rt.driver))}</dd><dt>Attendant</dt><dd>${esc(staffName(rt.attendant))}</dd><dt>Contact</dt><dd>Calls go through the transport desk: <a class="link" href="tel:+918000000000">+91 80 •••• 0000</a></dd><dt>Drop-off</dt><dd>${stop.drop} at ${esc(stop.name)}</dd></dl></div>
        <div class="card"><div class="card-head"><h3>Alerts</h3></div>${[['near', 'When the bus is two stops away'], ['board', 'When my child boards and gets off (RFID card)'], ['school', 'When the bus reaches school']].map(([key, l]) => `<div class="row between" style="padding:6px 0"><span>${l}</span><label class="toggle"><input type="checkbox" data-al="${key}" ${alerts[key] ? 'checked' : ''}><span></span></label></div>`).join('')}
          <button class="btn sm mt" id="bt-chg">${icon('edit', 'sm')} Request a stop change</button></div></div></div>`;
      $('#bt-map', el).innerHTML = mapSVG([rt], { mark: { route: rt.id, stop: a.stop } });
      const tick = () => { const svg = $('svg.erp-map', el); if (!svg) return; drawBuses(svg, [rt]); const s = busState(rt, i, Date.now()); const eta = etaTo(rt, s, a.stop);
        $('#bt-eta', el).textContent = s.atSchool ? 'Done' : eta === -1 ? 'Picked up' : eta + ' min'; $('#bt-sch', el).textContent = s.atSchool ? 'Arrived' : s.mins + ' min'; $('#bt-sp', el).textContent = s.atSchool ? 'Students are in school' : s.speed + ' km/h'; $('#bt-st', el).innerHTML = status(s.atSchool ? 'At school' : s.delayed ? 'Late' : 'On route'); };
      tick(); const id = setInterval(tick, 1000);
      $$('[data-al]', el).forEach(c => c.onchange = () => { alerts[c.dataset.al] = c.checked; ERP.save(); toast(c.checked ? 'Alert turned on' : 'Alert turned off', 'info'); });
      $('#bt-chg', el).onclick = () => modal({ title: 'Request a stop change', icon: 'pin', okText: 'Send request', body: `<div class="form-grid"><div class="field"><label>Route</label><select class="select" name="route" id="sc-r">${opts(X.routes.map(r => [r.id, r.name]), rt.id)}</select></div><div class="field"><label>Stop</label><select class="select" name="stop" id="sc-s"></select></div><div class="field full"><label>Reason</label><input class="input" name="note"></div></div>`,
        onOpen: m => { const set = () => { $('#sc-s', m).innerHTML = opts(X.routeById[$('#sc-r', m).value].stops.map((s, n) => [n, s.name])); }; $('#sc-r', m).onchange = set; set(); },
        onOk: m => { const d = formData(m); Flow.office({ icon: 'bus', type: 'Transport', title: `Bus stop change requested for ${k.name}`, link: 'approvals' }); D().transportRequests.unshift({ id: ERP.nextId('TR'), studentId: k.id, type: 'Change stop', route: d.route, stop: +d.stop, date: X.TODAY, status: 'Pending', note: d.note || 'Requested by parent' }); ERP.save(); toast('Request sent to the transport desk'); } });
      return () => clearInterval(id);
    }
  });

  /* ============================ Hostel ============================ */
  Nav.register('hostel', {
    title: 'Hostel',
    render(el, param) {
      const d = D(); const beds = X.rooms.reduce((a, r) => a + r.beds, 0); const res = Object.keys(d.hostelResidents).length;
      el.innerHTML = pageHead('Hostel', `${X.blocks.map(b => b.name).join(' and ')} · ${X.rooms.length} rooms · ${beds} beds`) + `<div class="kpi-row mb">${stat({ icon: 'bed', tint: 'indigo', label: 'Residents', value: res, sub: Math.round(res / beds * 100) + '% occupancy' })}${stat({ icon: 'check-circle', tint: 'teal', label: 'Vacant beds', value: beds - res })}${stat({ icon: 'logout', tint: 'amber', label: 'Out on pass now', value: d.gatePasses.filter(g => g.status === 'Out').length })}${stat({ icon: 'clock', tint: 'pink', label: 'Passes to approve', value: d.gatePasses.filter(g => g.status === 'Pending').length })}</div>`;
      return ERP.tabbed(el, [{ id: 'rooms', label: 'Rooms', icon: 'bed' }, { id: 'residents', label: 'Residents', icon: 'users' }, { id: 'passes', label: 'Gate passes', icon: 'logout' }, { id: 'roll', label: 'Night roll call', icon: 'check' }, { id: 'mess', label: 'Mess menu', icon: 'calendar' }], param,
        (tab, body) => ({ rooms, residents, passes, roll, mess })[tab](body));
    }
  });
  function rooms(body, blockId) {
    blockId = blockId || 'HB';
    const b = X.blocks.find(x => x.id === blockId);
    body.innerHTML = `<div class="row mb">${ERP.seg(X.blocks.map(x => [x.id, x.name + (x.gender === 'M' ? ' (boys)' : ' (girls)')]), blockId)}<div class="grow"></div><span class="subtle">Warden: ${esc(staffName(b.warden))}</span></div>
      ${[1, 2, 3].map(f => `<div class="card mb"><div class="card-head"><h3>Floor ${f}</h3><span class="subtle">${f === 3 ? 'Air-conditioned · senior students' : ''}</span></div><div class="erp-rooms">${X.rooms.filter(r => r.block === blockId && r.floor === f).map(r => { const o = ERP.occupants(r.id).length; return `<button class="erp-room ${o >= r.beds ? 'full' : o === 0 ? 'empty' : ''}" data-room="${r.id}"><b>${r.no}</b><span>${o}/${r.beds}</span><div class="erp-beds">${Array.from({ length: r.beds }, (_, k) => `<i class="${k < o ? 'on' : ''}"></i>`).join('')}</div></button>`; }).join('')}</div></div>`).join('')}
      <div class="row" style="gap:14px;font-size:12.5px"><span class="row" style="gap:6px"><i class="erp-key"></i>Vacant</span><span class="row" style="gap:6px"><i class="erp-key part"></i>Part occupied</span><span class="row" style="gap:6px"><i class="erp-key full"></i>Full</span></div>`;
    ERP.wireSeg(body, id => rooms(body, id));
    $$('[data-room]', body).forEach(btn => btn.onclick = () => roomDrawer(btn.dataset.room, () => rooms(body, blockId)));
  }
  function roomDrawer(id, done) {
    const r = X.rooms.find(x => x.id === id); const occ = ERP.occupants(id); const b = X.blocks.find(x => x.id === r.block);
    drawer({ title: `Room ${r.no} · ${b.name}`, body: `<dl class="kv mb"><dt>Type</dt><dd>${r.type}${r.ac ? ' · AC' : ''}</dd><dt>Beds</dt><dd>${occ.length} of ${r.beds} occupied</dd><dt>Warden</dt><dd>${esc(staffName(b.warden))}</dd></dl>
      <h3 style="margin-bottom:8px">Residents</h3>${occ.length ? `<div class="list mb">${occ.map(o => `<div class="li">${avatar(o.student.name, 'sm')}<div class="grow"><b>${esc(o.student.name)}</b><div class="subtle" style="font-size:12.5px">${o.student.classId} · since ${fmtDate(o.since)} · ${o.mess}</div></div><button class="btn sm" data-out="${o.student.id}" title="Check out">${icon('logout', 'sm')}</button></div>`).join('')}</div>` : '<p class="subtle mb">This room is empty.</p>'}
      ${occ.length < r.beds ? `<h3 style="margin-bottom:8px">Allot a bed</h3><div class="row"><select class="select" id="rm-s">${opts(DB.students.filter(s => s.gender === b.gender && ['VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'].includes(s.grade) && !D().hostelResidents[s.id]).slice(0, 120).map(s => [s.id, s.name + ' · ' + s.classId]))}</select><button class="btn primary" id="rm-a">Allot</button></div>` : ''}`,
      onOpen: (dEl, close) => {
        const a = $('#rm-a', dEl); if (a) a.onclick = () => { const sid = $('#rm-s', dEl).value; D().hostelResidents[sid] = { room: id, since: X.TODAY, guardian: 'To be added', mess: 'Veg' }; ERP.log(`Allotted room ${r.no} (${b.name}) to ${stu(sid).name}`, 'Hostel'); ERP.save(); toast(`Bed allotted to ${stu(sid).name}`); close(); done(); };
        $$('[data-out]', dEl).forEach(x => x.onclick = () => { delete D().hostelResidents[x.dataset.out]; ERP.log(`Checked out ${stu(x.dataset.out).name} from room ${r.no}`, 'Hostel'); ERP.save(); toast('Resident checked out'); close(); done(); });
      } });
  }
  const roomOf = sid => { const h = D().hostelResidents[sid]; const r = h && X.rooms.find(x => x.id === h.room); return r ? X.blocks.find(b => b.id === r.block).name.split(' ')[0] + ' ' + r.no : '—'; };
  function residents(body) {
    body.innerHTML = '<div id="hr-t"></div>';
    UI.dataTable($('#hr-t', body), { rows: () => Object.entries(D().hostelResidents).map(([sid, h]) => Object.assign({ s: stu(sid) }, h)), pageSize: 12, placeholder: 'Search resident…', text: x => x.s.name + ' ' + x.s.id + ' ' + roomOf(x.s.id),
      filters: [{ label: 'All blocks', options: X.blocks.map(b => [b.id, b.name]), fn: (x, v) => x.room.startsWith(v) }, { label: 'All mess plans', options: ['Veg', 'Non-veg'], fn: (x, v) => x.mess === v }],
      cols: [{ label: 'Student', sort: x => x.s.name, render: x => `<div class="person">${avatar(x.s.name, 'sm')}<div><b>${esc(x.s.name)}</b><small>${x.s.id} · ${x.s.classId}</small></div></div>` }, { label: 'Room', sort: x => x.room, render: x => roomOf(x.s.id) }, { label: 'Since', key: 'since', render: x => fmtDate(x.since) }, { label: 'Mess', key: 'mess' }, { label: 'Local guardian', key: 'guardian', render: x => `<small>${esc(x.guardian)}</small>` }] });
  }
  function passes(body) {
    const G = D().gatePasses;
    body.innerHTML = `<div class="row mb"><div class="grow"></div><button class="btn primary sm" id="gp-new">${icon('plus', 'sm')} New gate pass</button></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Student</th><th>Purpose</th><th>Out</th><th>Due back</th><th>Collected by</th><th>Status</th><th></th></tr></thead><tbody>${G.map(g => { const s = stu(g.studentId); return `<tr><td><b>${esc(s.name)}</b><div class="subtle" style="font-size:12px">${s.classId} · ${roomOf(g.studentId)}</div></td><td>${esc(g.type)}</td><td>${fmtDate(g.out, 'time')}</td><td>${fmtDate(g.in, 'time')}</td><td>${esc(g.by)}</td><td>${status(g.status)}</td>
      <td>${g.status === 'Pending' ? `<div class="row" style="gap:6px"><button class="btn sm" data-gp="${g.id}|Rejected">Reject</button><button class="btn sm primary" data-gp="${g.id}|Approved">Approve</button></div>` : g.status === 'Approved' ? `<button class="btn sm" data-gp="${g.id}|Out">Mark out</button>` : g.status === 'Out' ? `<button class="btn sm primary" data-gp="${g.id}|Returned">Mark returned</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>
      <div class="callout info mt">${icon('shield')}<span>Students leave only with a guardian on the authorised list. Parents get an SMS when a pass is approved, when the student leaves and when they are back.</span></div>`;
    $$('[data-gp]', body).forEach(b => b.onclick = () => { const [id, st] = b.dataset.gp.split('|'); const g = G.find(x => x.id === id); g.status = st; ERP.log(`Gate pass ${st.toLowerCase()} for ${stu(g.studentId).name}`, 'Hostel'); if (st === 'Approved' || st === 'Rejected') Flow.decided('Gate pass', g.studentId, st === 'Approved', g.type); else Flow.parents([g.studentId], { icon: 'logout', type: 'Hostel', title: `${stu(g.studentId).name.split(' ')[0]} ${st === 'Out' ? 'has left the hostel' : 'is back in the hostel'} · ${g.type}` }); ERP.save(); toast(`${stu(g.studentId).name}: ${st}`); passes(body); });
    $('#gp-new', body).onclick = () => modal({ title: 'New gate pass', icon: 'logout', body: `<div class="form-grid"><div class="field full"><label>Resident</label><select class="select" name="sid">${opts(Object.keys(D().hostelResidents).map(id => [id, stu(id).name + ' · ' + roomOf(id)]))}</select></div><div class="field"><label>Purpose</label><select class="select" name="type">${opts(['Weekend home leave', 'Day outing', 'Medical visit', 'Family function'])}</select></div><div class="field"><label>Collected by</label><input class="input" name="by" value="Father"></div><div class="field"><label>Out</label><input class="input" type="datetime-local" name="out" value="${X.addDays(X.TODAY, 4)}T16:00"></div><div class="field"><label>Back by</label><input class="input" type="datetime-local" name="in" value="${X.addDays(X.TODAY, 6)}T18:00"></div></div>`,
      onOk: m => { const d = formData(m); G.unshift({ id: ERP.nextId('GP'), studentId: d.sid, type: d.type, out: d.out, in: d.in, by: d.by, status: 'Approved' }); Flow.decided('Gate pass', d.sid, true, d.type); ERP.save(); toast('Gate pass issued; parent notified'); passes(body); } });
  }
  function roll(body) {
    const R = (D().nightRoll[X.TODAY] = D().nightRoll[X.TODAY] || {});
    const out = new Set(D().gatePasses.filter(g => g.status === 'Out').map(g => g.studentId));
    const ids = Object.keys(D().hostelResidents).sort((a, b) => D().hostelResidents[a].room < D().hostelResidents[b].room ? -1 : 1);
    const marked = ids.filter(id => R[id]).length;
    body.innerHTML = `<div class="row mb"><b>${fmtDate(X.TODAY)} · 21:30 roll call</b><span class="subtle">${marked} of ${ids.length} marked</span><div class="grow"></div><button class="btn sm" id="rc-all">${icon('check', 'sm')} Mark the rest present</button></div>
      <div class="erp-roll">${ids.map(id => { const v = out.has(id) ? 'pass' : R[id]; return `<div class="erp-roll-i ${v || ''}"><div class="grow"><b>${esc(stu(id).name)}</b><div class="subtle" style="font-size:12px">${roomOf(id)} · ${stu(id).classId}</div></div>${out.has(id) ? '<span class="badge warn">On pass</span>' : `<div class="seg"><button data-rc="${id}|P" class="${v === 'P' ? 'active' : ''}">P</button><button data-rc="${id}|A" class="${v === 'A' ? 'active' : ''}">A</button></div>`}</div>`; }).join('')}</div>`;
    $$('[data-rc]', body).forEach(b => b.onclick = () => { const [id, v] = b.dataset.rc.split('|'); R[id] = v; ERP.save(); if (v === 'A') toast(`${stu(id).name} missing at roll call · warden and parent alerted`, 'bad'); roll(body); });
    $('#rc-all', body).onclick = () => { ids.forEach(id => { if (!R[id] && !out.has(id)) R[id] = 'P'; }); ERP.log('Completed night roll call', 'Hostel'); ERP.save(); toast('Roll call complete'); roll(body); };
  }
  function mess(body) {
    const M = D().messMenu; const meals = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
    const n = Object.keys(D().hostelResidents).length;
    body.innerHTML = `<div class="card"><div class="card-head"><h3>Weekly menu</h3><span class="subtle">Click a cell to edit · today’s headcount ${n} (${Object.values(D().hostelResidents).filter(h => h.mess === 'Veg').length} veg)</span></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Day</th>${meals.map(m => `<th>${m}</th>`).join('')}</tr></thead><tbody>${Object.keys(M).map(d => `<tr style="${d === 'Mon' ? 'background:var(--primary-50)' : ''}"><td><b>${d}</b>${d === 'Mon' ? ' <span class="badge info">Today</span>' : ''}</td>${M[d].map((x, k) => `<td><span contenteditable="true" data-mm="${d}|${k}" style="outline:none;display:block">${esc(x)}</span></td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
    $$('[data-mm]', body).forEach(c => c.onblur = () => { const [d, k] = c.dataset.mm.split('|'); if (M[d][+k] !== c.textContent.trim()) { M[d][+k] = c.textContent.trim(); ERP.save(); toast('Menu updated'); } });
  }

  /* ============================ Inventory & Assets ============================ */
  Nav.register('inventory', {
    title: 'Inventory & Assets',
    render(el, param) {
      const d = D();
      const low = d.items.filter(i => ERP.stockStatus(i) !== 'In stock').length;
      const bv = d.assets.reduce((a, x) => a + ERP.bookValue(x).value, 0);
      el.innerHTML = pageHead('Inventory & Assets', 'Stores, purchasing, fixed assets and maintenance') + `<div class="kpi-row mb">${stat({ icon: 'package', tint: 'indigo', label: 'Stock value', value: ERP.money(d.items.reduce((a, i) => a + i.stock * i.cost, 0)), sub: d.items.length + ' items' })}${stat({ icon: 'alert', tint: 'pink', label: 'Low or out of stock', value: low })}${stat({ icon: 'landmark', tint: 'teal', label: 'Asset book value', value: ERP.crore(bv) })}${stat({ icon: 'settings', tint: 'amber', label: 'Open maintenance', value: d.maintenance.filter(m => m.status !== 'Resolved').length })}</div>`;
      return ERP.tabbed(el, [{ id: 'stock', label: 'Stock', icon: 'package' }, { id: 'orders', label: 'Purchase orders', icon: 'receipt', count: d.purchaseOrders.filter(p => p.status === 'Pending approval').length || null }, { id: 'assets', label: 'Asset register', icon: 'landmark' }, { id: 'maintenance', label: 'Maintenance', icon: 'settings' }, { id: 'vendors', label: 'Vendors', icon: 'users' }], param,
        (tab, body) => ({ stock, orders, assets, maintenance, vendors })[tab](body));
    }
  });
  const item = id => D().items.find(i => i.id === id) || { name: id, unit: '' };
  const vendor = id => X.vendors.find(v => v.id === id) || { name: id };
  function stock(body) {
    const I = D().items;
    body.innerHTML = `<div class="grid g-2-1"><div id="sk-t"></div><div class="card"><div class="card-head"><h3>Recent movements</h3></div><div class="list">${D().stockMoves.slice(0, 9).map(m => `<div class="li"><span class="li-ic ${m.qty > 0 ? 'tint-good' : 'tint-amber'}">${icon(m.qty > 0 ? 'arrow-down' : 'arrow-up', 'sm')}</span><div class="grow"><b>${m.qty > 0 ? '+' : ''}${m.qty} ${esc(item(m.item).unit)}</b> ${esc(item(m.item).name)}<div class="subtle" style="font-size:12px">${esc(m.to)} · ${fmtDate(m.date, 'short')}</div></div></div>`).join('')}</div></div></div>`;
    UI.dataTable($('#sk-t', body), { rows: I, pageSize: 12, placeholder: 'Search items…', text: i => i.name + ' ' + i.cat,
      actions: `<button class="btn sm" id="sk-po">${icon('receipt', 'sm')} Order low stock</button>`,
      filters: [{ label: 'All categories', options: [...new Set(I.map(i => i.cat))], fn: (i, v) => i.cat === v }, { label: 'All levels', options: ['In stock', 'Low stock', 'Out of stock'], fn: (i, v) => ERP.stockStatus(i) === v }],
      cols: [
        { label: 'Item', key: 'name', render: i => `<b>${esc(i.name)}</b><div class="subtle" style="font-size:12px">${i.id} · ${esc(i.cat)} · ${esc(i.store)}</div>` },
        { label: 'In stock', key: 'stock', cls: 'num', render: i => `<b>${i.stock}</b> <small class="subtle">${i.unit}</small>` }, { label: 'Reorder at', key: 'reorder', cls: 'num' },
        { label: 'Value', sort: i => i.stock * i.cost, cls: 'num', render: i => inr(i.stock * i.cost) }, { label: 'Level', sort: i => ERP.stockStatus(i), render: i => status(ERP.stockStatus(i)) },
        { label: '', sort: false, render: i => `<div class="row" style="gap:6px;justify-content:flex-end"><button class="btn sm" data-iss="${i.id}">Issue</button><button class="btn sm" data-rcv="${i.id}">Receive</button></div>` }
      ],
      afterDraw: root => {
        $$('[data-iss]', root).forEach(b => b.onclick = () => move(item(b.dataset.iss), -1));
        $$('[data-rcv]', root).forEach(b => b.onclick = () => move(item(b.dataset.rcv), 1));
      } });
    function move(it, sign) {
      modal({ title: (sign < 0 ? 'Issue ' : 'Receive ') + it.name, icon: 'package', okText: sign < 0 ? 'Issue' : 'Receive', body: `<div class="form-grid"><div class="field"><label>Quantity (${it.unit})</label><input class="input" type="number" min="1" name="q" value="${sign < 0 ? 1 : it.reorder}"></div><div class="field"><label>${sign < 0 ? 'Issued to' : 'From'}</label>${sign < 0 ? `<select class="select" name="to">${opts(['Primary staff room', 'Middle school staff room', 'Senior school staff room', 'Examination cell', 'Chemistry lab', 'Physics lab', 'Biology lab', 'Computer lab', 'Housekeeping', 'Sports department', 'Hostel', 'Office'])}</select>` : `<select class="select" name="to">${opts(X.vendors.map(v => [v.name, v.name]))}</select>`}</div></div><p class="subtle">Available: ${it.stock} ${it.unit}</p>`,
        onOk: m => { const d = formData(m); const q = +d.q; if (!(q > 0)) { toast('Enter a quantity', 'bad'); return false; } if (sign < 0 && q > it.stock) { toast('Not enough stock', 'bad'); return false; }
          it.stock += sign * q; D().stockMoves.unshift({ date: X.TODAY, item: it.id, qty: sign * q, to: sign < 0 ? d.to : 'Received · ' + d.to, by: 'Store Keeper' });
          if (sign > 0) ERP.addVoucher('Journal', '5006', '2002', q * it.cost, `Goods received · ${it.name} × ${q}`);
          ERP.log(`${sign < 0 ? 'Issued' : 'Received'} ${q} ${it.unit} ${it.name}`, 'Stores'); ERP.save(); toast(`${it.name}: ${it.stock} ${it.unit} in stock${sign < 0 && ERP.stockStatus(it) !== 'In stock' ? ' · below reorder level' : ''}`); stock(body); } });
    }
    $('#sk-po', body).onclick = () => { const low = I.filter(i => ERP.stockStatus(i) !== 'In stock'); if (!low.length) { toast('Nothing is below its reorder level', 'info'); return; }
      const byV = {}; low.forEach(i => { const v = X.vendors.find(x => x.cat === i.cat) || X.vendors[0]; (byV[v.id] = byV[v.id] || []).push([i.id, Math.max(i.reorder * 2 - i.stock, i.reorder), i.cost]); });
      Object.entries(byV).forEach(([v, lines]) => D().purchaseOrders.unshift({ id: 'PO-2026-' + String(D().purchaseOrders.length + 41).padStart(3, '0'), vendor: v, date: X.TODAY, lines, status: 'Draft', expected: X.addDays(X.TODAY, 7) }));
      ERP.log(`Raised ${Object.keys(byV).length} draft purchase orders for ${low.length} low-stock items`, 'Purchasing'); ERP.save(); toast(`${Object.keys(byV).length} draft purchase orders created`); Nav.go('inventory', 'orders'); };
  }
  ERP.poTotal = p => Math.round(p.lines.reduce((a, l) => a + l[1] * l[2], 0) * 1.18);
  ERP.poLimit = () => D().settings.approvals.find(a => a.type === 'Purchase order').limit || 0;
  ERP.poNeedsPrincipal = p => ERP.needsPrincipal('Purchase order', ERP.poTotal(p));
  // The one place where an order is approved or rejected
  ERP.decideOrder = (id, ok, note) => { const p = D().purchaseOrders.find(x => x.id === id); if (p.status !== 'Pending approval') return p; p.status = ok ? 'Approved' : 'Rejected'; if (note) p.note = note; delete D().approvalSteps['po:' + id]; ERP.log(`${id} ${p.status.toLowerCase()}`, 'Purchasing'); ERP.save(); return p; };
  function orders(body) {
    const P = D().purchaseOrders; const total = p => p.lines.reduce((a, l) => a + l[1] * l[2], 0);
    body.innerHTML = `<div class="table-wrap"><table class="tbl"><thead><tr><th>PO</th><th>Vendor</th><th>Items</th><th class="num">Value (incl. GST)</th><th>Expected</th><th>Status</th><th></th></tr></thead><tbody>${P.map(p => `<tr><td><b class="mono">${p.id}</b><div class="subtle" style="font-size:12px">${fmtDate(p.date)}</div></td><td>${esc(vendor(p.vendor).name)}</td><td><small>${p.lines.map(l => `${l[1]} × ${esc(item(l[0]).name)}`).join('<br>')}</small></td><td class="num"><b>${inr(total(p) * 1.18)}</b></td><td>${fmtDate(p.received || p.expected)}</td><td>${status(p.status)}</td>
      <td>${p.status === 'Draft' ? `<button class="btn sm" data-po="${p.id}|Pending approval">Submit</button>` : p.status === 'Pending approval' && ERP.poNeedsPrincipal(p) ? `<span class="subtle">Needs the Principal</span><div><button class="link" data-go="approvals">Open approvals</button></div>` : p.status === 'Pending approval' ? `<div class="row" style="gap:6px"><button class="btn sm" data-po="${p.id}|Rejected">Reject</button><button class="btn sm primary" data-po="${p.id}|Approved">Approve</button></div>` : p.status === 'Approved' ? `<button class="btn sm primary" data-po="${p.id}|Received">Receive goods</button>` : `<button class="btn sm" data-pr="${p.id}">${icon('print', 'sm')}</button>`}</td></tr>`).join('')}</tbody></table></div>
      <div class="callout info mt">${icon('info')}<span>Purchase orders above ${inr(ERP.poLimit())} need the Principal’s approval. Receiving goods adds the quantities to stock and posts the vendor bill to Accounts.</span></div>`;
    $$('[data-po]', body).forEach(b => b.onclick = () => { const [id, st] = b.dataset.po.split('|'); const p = P.find(x => x.id === id); if (['Approved', 'Rejected'].includes(st)) { ERP.decideOrder(id, st === 'Approved'); toast(`${id}: ${st}`); orders(body); return; } p.status = st;
      if (st === 'Received') { p.received = X.TODAY; p.lines.forEach(([iid, q]) => { const it = item(iid); it.stock += q; D().stockMoves.unshift({ date: X.TODAY, item: iid, qty: q, to: 'Received · ' + p.id, by: 'Store Keeper' }); }); ERP.addVoucher('Journal', '5006', '2002', total(p) * 1.18, `Vendor bill · ${vendor(p.vendor).name} · ${p.id}`); }
      ERP.log(`${p.id} ${st.toLowerCase()}`, 'Purchasing'); ERP.save(); toast(`${p.id}: ${st}${st === 'Received' ? ' · stock updated and bill posted' : ''}`); orders(body); });
    $$('[data-pr]', body).forEach(b => b.onclick = () => { const p = P.find(x => x.id === b.dataset.pr); const v = vendor(p.vendor); UI.printDoc(p.id, `<h1>Purchase order ${p.id}</h1><div class="meta"><span>${esc(DB.school.name)}</span><span>${fmtDate(p.date)}</span></div><p><b>To:</b> ${esc(v.name)} · GSTIN ${v.gst}</p><table><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr>${p.lines.map(l => `<tr><td>${esc(item(l[0]).name)}</td><td>${l[1]}</td><td>${inr(l[2])}</td><td>${inr(l[1] * l[2])}</td></tr>`).join('')}<tr><td colspan="3">GST 18%</td><td>${inr(total(p) * 0.18)}</td></tr><tr><th colspan="3">Total</th><th>${inr(total(p) * 1.18)}</th></tr></table>`); });
  }
  function assets(body) {
    const A = D().assets;
    body.innerHTML = `<div id="as-t"></div>`;
    UI.dataTable($('#as-t', body), { rows: A, pageSize: 15, placeholder: 'Search assets…', text: a => a.name + ' ' + a.tag + ' ' + a.cat,
      actions: `<button class="btn sm" id="as-x">${icon('download', 'sm')} Export register</button>`,
      filters: [{ label: 'All categories', options: [...new Set(A.map(a => a.cat))], fn: (a, v) => a.cat === v }],
      cols: [
        { label: 'Asset', key: 'name', render: a => `<b>${esc(a.name)}</b><div class="subtle" style="font-size:12px">${a.tag} · ${esc(a.location)}</div>` }, { label: 'Qty', key: 'qty', cls: 'num' },
        { label: 'Bought', key: 'bought', render: a => fmtDate(a.bought) }, { label: 'Cost', sort: a => a.cost * a.qty, cls: 'num', render: a => ERP.money(a.cost * a.qty) },
        { label: 'Depreciation', sort: a => ERP.bookValue(a).dep, render: a => { const b = ERP.bookValue(a); return `<div style="min-width:110px">${bar(b.dep / b.total * 100, 'var(--warn)', 'thin')}<small class="subtle">${a.life}-yr straight line</small></div>`; } },
        { label: 'Book value', sort: a => ERP.bookValue(a).value, cls: 'num', render: a => `<b>${ERP.money(ERP.bookValue(a).value)}</b>` },
        { label: 'AMC', sort: a => a.amc || 'z', render: a => a.amc ? `${status(ERP.docStatus(a.amc))}<div class="subtle" style="font-size:12px">${fmtDate(a.amc)}</div>` : '—' },
        { label: 'Condition', key: 'condition', render: a => status(a.condition) }
      ] });
    $('#as-x', body).onclick = () => { UI.download('asset-register.csv', 'Tag,Asset,Category,Location,Qty,Purchase date,Cost,Accumulated depreciation,Book value,Condition\n' + A.map(a => { const b = ERP.bookValue(a); return [a.tag, '"' + a.name + '"', a.cat, a.location, a.qty, a.bought, b.total, b.dep, b.value, a.condition].join(','); }).join('\n')); toast('Asset register exported'); };
  }
  function maintenance(body) {
    const M = D().maintenance; const asset = id => D().assets.find(a => a.id === id) || { name: id };
    body.innerHTML = `<div class="row mb"><div class="grow"></div><button class="btn primary sm" id="mt-new">${icon('plus', 'sm')} Raise ticket</button></div><div class="list">${M.map(m => `<div class="li"><span class="li-ic ${m.priority === 'High' ? 'tint-bad' : 'tint-amber'}">${icon('settings', 'sm')}</span><div class="grow"><b>${esc(asset(m.asset).name)}</b> <span class="badge">${m.priority}</span><div style="font-size:13px">${esc(m.issue)}</div><div class="subtle" style="font-size:12px">Raised by ${esc(m.by)} · ${fmtDate(m.raised)}</div></div>${status(m.status)}${m.status !== 'Resolved' ? `<button class="btn sm" data-mt="${m.id}">${m.status === 'Open' ? 'Start work' : 'Resolve'}</button>` : ''}</div>`).join('')}</div>`;
    $$('[data-mt]', body).forEach(b => b.onclick = () => { const m = M.find(x => x.id === b.dataset.mt); if (m.status === 'Open' || m.status === 'Scheduled') m.status = 'In progress'; else { m.status = 'Resolved'; ERP.addVoucher('Payment', '5005', '1001', 3500, `Repair · ${asset(m.asset).name}`); } ERP.log(`Maintenance ticket ${m.id}: ${m.status}`, 'Maintenance'); ERP.save(); toast(`Ticket ${m.status.toLowerCase()}`); maintenance(body); });
    $('#mt-new', body).onclick = () => modal({ title: 'Raise maintenance ticket', icon: 'settings', body: `<div class="form-grid"><div class="field full"><label>Asset</label><select class="select" name="asset">${opts(D().assets.map(a => [a.id, a.name]))}</select></div><div class="field"><label>Priority</label><select class="select" name="priority">${opts(['High', 'Medium', 'Low'], 'Medium')}</select></div><div class="field"><label>Raised by</label><input class="input" name="by" value="Campus Admin"></div><div class="field full"><label>Problem</label><input class="input" name="issue"></div></div>`,
      onOk: m => { const d = formData(m); if (!d.issue) { toast('Describe the problem', 'bad'); return false; } M.unshift({ id: ERP.nextId('MT'), asset: d.asset, issue: d.issue, raised: X.TODAY, by: d.by, status: 'Open', priority: d.priority }); ERP.save(); toast('Ticket raised; maintenance team notified'); maintenance(body); } });
  }
  function vendors(body) {
    const P = D().purchaseOrders;
    body.innerHTML = `<div class="grid g3">${X.vendors.map(v => { const pos = P.filter(p => p.vendor === v.id); return `<div class="card"><div class="row mb">${avatar(v.name)}<div class="grow"><b>${esc(v.name)}</b><div class="subtle" style="font-size:12.5px">${esc(v.cat)}</div></div><span class="badge">${icon('star', 'sm')} ${v.rating}</span></div><dl class="kv"><dt>GSTIN</dt><dd class="mono" style="font-size:12.5px">${v.gst}</dd><dt>Phone</dt><dd>${v.phone}</dd><dt>Orders</dt><dd>${pos.length} · ${inr(pos.reduce((a, p) => a + p.lines.reduce((b, l) => b + l[1] * l[2], 0), 0) * 1.18)}</dd></dl></div>`; }).join('')}</div>`;
  }

  /* ============================ Library circulation ============================ */
  const book = id => X.bookById[id] || { title: id, copies: 0, acc: [] };
  const onLoan = id => D().loans.filter(l => l.book === id && !l.returned);
  const available = id => book(id).copies - onLoan(id).length;
  Nav.register('library-desk', {
    title: 'Library Circulation',
    render(el, param) {
      const L = D().loans; const out = L.filter(l => !l.returned); const od = out.filter(l => l.due < X.TODAY);
      el.innerHTML = pageHead('Library Circulation', `${X.books.length} titles · ${X.books.reduce((a, b) => a + b.copies, 0)} copies · fine ${inr(ERP.FINE_PER_DAY)} a day after the due date`) + `<div class="kpi-row mb">${stat({ icon: 'book', tint: 'indigo', label: 'On loan', value: out.length })}${stat({ icon: 'alert', tint: 'pink', label: 'Overdue', value: od.length, sub: inr(od.reduce((a, l) => a + ERP.loanFine(l), 0)) + ' in fines' })}${stat({ icon: 'check-circle', tint: 'teal', label: 'Returned this month', value: L.filter(l => l.returned && l.returned >= '2026-12-01').length })}${stat({ icon: 'bookmark', tint: 'amber', label: 'Reservations', value: D().reservations.filter(r => r.status === 'Waiting').length })}</div>`;
      return ERP.tabbed(el, [{ id: 'desk', label: 'Issue & return', icon: 'swap' }, { id: 'catalogue', label: 'Catalogue', icon: 'book' }, { id: 'overdue', label: 'Overdue & fines', icon: 'alert', count: od.length || null }, { id: 'reservations', label: 'Reservations', icon: 'bookmark' }, { id: 'record', label: 'Borrowing record', icon: 'users' }], param,
        (tab, body) => ({ desk, catalogue, overdue, reservations, record })[tab](body));
    }
  });
  function desk(body) {
    body.innerHTML = `<div class="grid g2 mb"><div class="card"><div class="card-head"><h3>Issue a book</h3></div><div class="form-grid"><div class="field"><label>Member ID</label><input class="input" id="ds-m" placeholder="e.g. STU0801" list="ds-ml"><datalist id="ds-ml">${DB.students.slice(400, 800).map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</datalist></div><div class="field"><label>Book</label><select class="select" id="ds-b">${opts(X.books.map(b => [b.id, b.title + ' (' + available(b.id) + ' free)']))}</select></div></div><div id="ds-info" class="subtle" style="font-size:12.5px;min-height:20px"></div><div class="row mt"><div class="grow"></div><button class="btn primary" id="ds-i">${icon('arrow-right', 'sm')} Issue for 14 days</button></div></div>
      <div class="card"><div class="card-head"><h3>Return a book</h3></div><div class="field"><label>Accession number</label><input class="input" id="ds-a" placeholder="Scan or type, e.g. ACC1003"></div><div id="ds-r" class="mt"></div></div></div>
      <div class="card"><div class="card-head"><h3>Today’s desk</h3></div><div id="ds-t"></div></div>`;
    const info = () => { const s = DB.studentById[$('#ds-m', body).value.trim()]; if (!s) { $('#ds-info', body).textContent = ''; return; } const mine = D().loans.filter(l => l.member === s.id && !l.returned); $('#ds-info', body).innerHTML = `${esc(s.name)} · ${s.classId} · ${mine.length} book(s) out${mine.some(l => l.due < X.TODAY) ? ' · <b class="down">has overdue books</b>' : ''}`; };
    $('#ds-m', body).oninput = info;
    $('#ds-i', body).onclick = () => { const sid = $('#ds-m', body).value.trim(); const s = DB.studentById[sid]; const bid = $('#ds-b', body).value;
      if (!s) { toast('Enter a valid member ID', 'bad'); return; } if (available(bid) <= 0) { toast('No copies free; place a reservation instead', 'bad'); return; }
      const mine = D().loans.filter(l => l.member === sid && !l.returned); if (mine.length >= 3) { toast('Limit reached: 3 books per student', 'bad'); return; }
      const b = book(bid); const used = new Set(onLoan(bid).map(l => l.copy)); const copy = b.acc.find(a => !used.has(a));
      D().loans.unshift({ id: ERP.nextId('LN'), book: bid, copy, member: sid, issued: X.TODAY, due: X.addDays(X.TODAY, 14), returned: null, fine: 0 });
      ERP.log(`Issued “${b.title}” (${copy}) to ${s.name}`, 'Library'); ERP.save(); toast(`Issued ${copy} to ${s.name} · due ${fmtDate(X.addDays(X.TODAY, 14), 'short')}`); desk(body); };
    $('#ds-a', body).oninput = e => { const acc = e.target.value.trim().toUpperCase(); const l = D().loans.find(x => x.copy === acc && !x.returned); const r = $('#ds-r', body);
      if (!l) { r.innerHTML = acc.length >= 7 ? '<p class="subtle">No open loan for this copy.</p>' : ''; return; }
      const f = ERP.loanFine(l); r.innerHTML = `<div class="callout ${f ? 'warn' : 'info'}">${icon('book')}<div class="grow"><b>${esc(book(l.book).title)}</b><div>${esc(stu(l.member).name)} · issued ${fmtDate(l.issued, 'short')} · due ${fmtDate(l.due, 'short')}</div>${f ? `<div><b>Late by ${ERP.days(l.due, X.TODAY)} days · fine ${inr(f)}</b></div>` : ''}</div></div><div class="row mt"><div class="grow"></div>${f ? `<button class="btn" id="ds-w">Waive fine</button>` : ''}<button class="btn primary" id="ds-ret">${f ? 'Collect ' + inr(f) + ' & return' : 'Return'}</button></div>`;
      const ret = waive => { l.returned = X.TODAY; l.fine = waive ? 0 : f; if (l.fine) ERP.addVoucher('Receipt', '1001', '4006', l.fine, `Library fine · ${stu(l.member).name}`); const rs = D().reservations.find(x => x.book === l.book && x.status === 'Waiting'); ERP.log(`Returned “${book(l.book).title}”${l.fine ? ' · fine ' + inr(l.fine) : ''}`, 'Library'); ERP.save(); toast(`Returned${l.fine ? ' · fine ' + inr(l.fine) + ' collected' : ''}${rs ? ' · reserved by ' + stu(rs.member).name + ', notified' : ''}`); if (rs) rs.status = 'Ready'; ERP.save(); desk(body); };
      $('#ds-ret', body).onclick = () => ret(false); const w = $('#ds-w', body); if (w) w.onclick = () => ret(true); };
    const today = D().loans.filter(l => l.issued === X.TODAY || l.returned === X.TODAY);
    $('#ds-t', body).innerHTML = today.length ? `<div class="list">${today.map(l => `<div class="li"><span class="li-ic ${l.returned === X.TODAY ? 'tint-good' : 'tint-indigo'}">${icon(l.returned === X.TODAY ? 'arrow-down' : 'arrow-up', 'sm')}</span><div class="grow"><b>${esc(book(l.book).title)}</b> <span class="mono subtle">${l.copy}</span><div class="subtle" style="font-size:12.5px">${l.returned === X.TODAY ? 'Returned by' : 'Issued to'} ${esc(stu(l.member).name)}${l.fine ? ' · fine ' + inr(l.fine) : ''}</div></div></div>`).join('')}</div>` : '<p class="subtle">No transactions yet today. Try issuing a book, or return copy ACC1047.</p>';
  }
  function catalogue(body) {
    body.innerHTML = '<div id="ct-t"></div>';
    UI.dataTable($('#ct-t', body), { rows: X.books, pageSize: 12, placeholder: 'Search title, author or ISBN…', text: b => b.title + ' ' + b.author + ' ' + b.isbn,
      actions: `<button class="btn sm" id="ct-lbl">${icon('print', 'sm')} Spine labels</button>`,
      filters: [{ label: 'All categories', options: [...new Set(X.books.map(b => b.cat))].sort(), fn: (b, v) => b.cat === v }, { label: 'Availability', options: [['y', 'Available'], ['n', 'All copies out']], fn: (b, v) => v === 'y' ? available(b.id) > 0 : available(b.id) <= 0 }],
      cols: [
        { label: 'Title', key: 'title', render: b => `<b>${esc(b.title)}</b><div class="subtle" style="font-size:12px">${esc(b.author)}</div>` }, { label: 'Category', key: 'cat' }, { label: 'Shelf', key: 'shelf', render: b => `<span class="mono">${b.shelf}</span>` },
        { label: 'ISBN', key: 'isbn', render: b => `<small class="mono">${b.isbn}</small>` },
        { label: 'Available', sort: b => available(b.id), render: b => `<b class="${available(b.id) ? 'up' : 'down'}">${available(b.id)}</b> / ${b.copies}` }
      ], onRow: b => drawer({ title: b.title, body: `<dl class="kv mb"><dt>Author</dt><dd>${esc(b.author)}</dd><dt>Category</dt><dd>${esc(b.cat)}</dd><dt>Shelf</dt><dd>${b.shelf}</dd><dt>ISBN</dt><dd>${b.isbn}</dd></dl><h3 style="margin-bottom:8px">Copies</h3><div class="list">${b.acc.map(a => { const l = onLoan(b.id).find(x => x.copy === a); return `<div class="li"><span class="mono">${a}</span><div class="grow subtle" style="font-size:12.5px">${l ? 'With ' + esc(stu(l.member).name) + ' · due ' + fmtDate(l.due, 'short') : ''}</div>${status(l ? (l.due < X.TODAY ? 'Overdue' : 'Issued') : 'Available')}</div>`; }).join('')}</div>` }) });
    $('#ct-lbl', body).onclick = () => UI.printDoc('Spine labels', `<h1>Spine labels</h1><table>${X.books.slice(0, 24).map(b => `<tr><td><b>${b.shelf}</b></td><td>${esc(b.title)}</td><td>${b.acc.join(', ')}</td></tr>`).join('')}</table>`);
  }
  function overdue(body) {
    const od = () => D().loans.filter(l => !l.returned && l.due < X.TODAY);
    body.innerHTML = '<div id="od-t"></div>';
    UI.dataTable($('#od-t', body), { rows: od, pageSize: 12, placeholder: 'Search member or book…', text: l => stu(l.member).name + ' ' + book(l.book).title, sortKey: 3, sortDir: -1,
      actions: `<button class="btn sm primary" id="od-rem">${icon('bell', 'sm')} Remind all</button>`,
      cols: [
        { label: 'Member', sort: l => stu(l.member).name, render: l => `<div class="person">${avatar(stu(l.member).name, 'sm')}<div><b>${esc(stu(l.member).name)}</b><small>${l.member} · ${stu(l.member).classId}</small></div></div>` },
        { label: 'Book', sort: l => book(l.book).title, render: l => `${esc(book(l.book).title)}<div class="subtle mono" style="font-size:12px">${l.copy}</div>` },
        { label: 'Due', key: 'due', render: l => fmtDate(l.due) }, { label: 'Days late', sort: l => ERP.days(l.due, X.TODAY), cls: 'num', render: l => `<b class="down">${ERP.days(l.due, X.TODAY)}</b>` },
        { label: 'Fine', sort: l => ERP.loanFine(l), cls: 'num', render: l => inr(ERP.loanFine(l)) }
      ] });
    $('#od-rem', body).onclick = () => { ERP.log(`Sent overdue reminders for ${od().length} books`, 'Library'); Flow.families([...new Set(od().map(l => l.member))], { icon: 'book', type: 'Library', title: 'A library book is overdue. Please return it.', link: 'my-library' }, { link: 'notifications' }); ERP.save(); toast(`Reminders sent to ${new Set(od().map(l => l.member)).size} students and their parents`); };
  }
  // Every loan, current and returned: which student has or had which book
  function record(body) {
    const state = l => l.returned ? 'Returned' : l.due < X.TODAY ? 'Overdue' : 'Issued', fine = l => l.returned ? l.fine || 0 : ERP.loanFine(l), classes = [...new Set(D().loans.map(l => stu(l.member).classId).filter(Boolean))], order = DB.sections.map(s => s.id);
    body.innerHTML = '<div id="br-t"></div>';
    UI.dataTable($('#br-t', body), { rows: () => D().loans, pageSize: 12, placeholder: 'Search student, ID or book…', text: l => [stu(l.member).name, l.member, stu(l.member).classId, book(l.book).title, l.copy].join(' '), sortKey: 2, sortDir: -1,
      filters: [{ label: 'All loans', options: [['out', 'Not returned'], ['Overdue', 'Overdue'], ['Returned', 'Returned']], fn: (l, v) => v === 'out' ? !l.returned : state(l) === v }, { label: 'All classes', options: classes.sort((a, b) => order.indexOf(a) - order.indexOf(b)), fn: (l, v) => stu(l.member).classId === v }],
      cols: [
        { label: 'Student', sort: l => stu(l.member).name, render: l => `<div class="person">${avatar(stu(l.member).name, 'sm')}<div><b>${esc(stu(l.member).name)}</b><small>${esc(l.member)} · ${esc(stu(l.member).classId || '—')}</small></div></div>` },
        { label: 'Book', sort: l => book(l.book).title, render: l => `${esc(book(l.book).title)}<div class="subtle mono" style="font-size:12px">${esc(l.copy)}</div>` },
        { label: 'Borrowed', key: 'issued', render: l => fmtDate(l.issued) }, { label: 'Due', key: 'due', render: l => fmtDate(l.due) },
        { label: 'Returned', sort: l => l.returned || '', render: l => l.returned ? fmtDate(l.returned) : '—' },
        { label: 'Fine', sort: fine, cls: 'num', render: l => fine(l) ? inr(fine(l)) : '—' }, { label: 'Status', sort: state, render: l => status(state(l)) }
      ] });
  }
  function reservations(body) {
    const R = D().reservations;
    body.innerHTML = R.length ? `<div class="list">${R.map(r => `<div class="li"><span class="li-ic tint-amber">${icon('bookmark', 'sm')}</span><div class="grow"><b>${esc(book(r.book).title)}</b><div class="subtle" style="font-size:12.5px">${esc(stu(r.member).name)} · ${stu(r.member).classId} · reserved ${fmtDate(r.date, 'short')} · ${available(r.book)} copies free</div></div>${status(r.status)}${r.status !== 'Collected' && r.status !== 'Cancelled' ? `<button class="btn sm" data-rs="${r.id}|Cancelled">Cancel</button>` : ''}</div>`).join('')}</div>` : UI.empty('bookmark', 'No reservations', 'Students can reserve a book when every copy is out.');
    $$('[data-rs]', body).forEach(b => b.onclick = () => { const [id, st] = b.dataset.rs.split('|'); const r = R.find(x => x.id === id); r.status = st; Flow.push('student', { to: [r.member], icon: 'book', type: 'Library', title: `Your reservation was cancelled: ${book(r.book).title}`, link: 'my-library' }); ERP.save(); toast('Reservation cancelled', 'info'); reservations(body); });
  }

  /* ============================ Student: my library ============================ */
  Nav.register('my-library', {
    title: 'My Library Books',
    render(el) {
      const me = App.student();
      const mine = D().loans.filter(l => l.member === me.id);
      const cur = mine.filter(l => !l.returned);
      const fines = cur.reduce((a, l) => a + ERP.loanFine(l), 0);
      el.innerHTML = pageHead('My Library Books', 'Books you have borrowed from the school library, due dates and reservations') + `
        <div class="kpi-row mb">${stat({ icon: 'book', tint: 'indigo', label: 'Borrowed now', value: cur.length + ' / 3' })}${stat({ icon: 'alert', tint: 'pink', label: 'Overdue', value: cur.filter(l => l.due < X.TODAY).length })}${stat({ icon: 'wallet', tint: 'amber', label: 'Fine so far', value: inr(fines), sub: 'Pay at the library desk' })}${stat({ icon: 'check-circle', tint: 'teal', label: 'Books read this year', value: mine.filter(l => l.returned).length + 9 })}</div>
        <div class="grid g2 mb">${cur.length ? cur.map(l => { const b = book(l.book); const late = l.due < X.TODAY; const left = ERP.days(X.TODAY, l.due); return `<div class="card"><div class="row"><span class="li-ic ${late ? 'tint-bad' : 'tint-indigo'}" style="width:48px;height:48px">${icon('book')}</span><div class="grow"><h3>${esc(b.title)}</h3><div class="subtle">${esc(b.author)} · ${l.copy}</div></div>${status(late ? 'Overdue' : 'Issued')}</div><div class="divider"></div><div class="row between"><span>Due ${fmtDate(l.due)}</span><b class="${late ? 'down' : ''}">${late ? ERP.days(l.due, X.TODAY) + ' days late · ' + inr(ERP.loanFine(l)) : left + ' days left'}</b></div></div>`; }).join('') : `<div class="card span2">${UI.empty('book', 'No books borrowed', 'Find a book below and visit the library to borrow it.')}</div>`}</div>
        <div class="card"><div class="card-head"><h3>Find a book</h3></div><div id="ml-t"></div></div>`;
      UI.dataTable($('#ml-t', el), { rows: X.books, pageSize: 8, placeholder: 'Search title or author…', text: b => b.title + ' ' + b.author,
        filters: [{ label: 'All categories', options: [...new Set(X.books.map(b => b.cat))].sort(), fn: (b, v) => b.cat === v }],
        cols: [{ label: 'Title', key: 'title', render: b => `<b>${esc(b.title)}</b><div class="subtle" style="font-size:12px">${esc(b.author)}</div>` }, { label: 'Category', key: 'cat' }, { label: 'Shelf', key: 'shelf' },
          { label: 'Available', sort: b => available(b.id), render: b => available(b.id) > 0 ? status('Available') : status('Issued') },
          { label: '', sort: false, render: b => available(b.id) > 0 ? '' : D().reservations.some(r => r.book === b.id && r.member === me.id && r.status === 'Waiting') ? '<small class="subtle">Reserved</small>' : `<button class="btn sm" data-res="${b.id}">${icon('bookmark', 'sm')} Reserve</button>` }],
        afterDraw: root => $$('[data-res]', root).forEach(btn => btn.onclick = () => { D().reservations.push({ id: ERP.nextId('RS'), book: btn.dataset.res, member: me.id, date: X.TODAY, status: 'Waiting' }); ERP.save(); toast('Reserved. We will tell you when a copy is back.'); Nav.route(); }) });
    }
  });
})();
