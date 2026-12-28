/* =========================================================================
   Policies & Data Compliance
   - Policies & Privacy (all roles): read, acknowledge, print; admin manages versions
   - Privacy & Data tab in Profile (consents, rights requests, download my data)
   - Verifiable parental consent prompt (simulated DigiLocker check)
   - Admin: Compliance overview, Consent register, Data requests, Retention,
     Audit log, Incidents & breaches, CBSE Mandatory disclosure
   Preview mock-ups for the POC. Policy wording is sample text.
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, avatar, fmtDate, status, modal, drawer, toast, opts, formData, pageHead, empty, stat, bar } = UI;
  const S = () => State.get();
  const NOW = '2026-12-14T11:00';
  const TODAY = '2026-12-14';
  const clone = o => JSON.parse(JSON.stringify(o));
  const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00') - new Date(a + 'T00:00')) / 86400000);
  const addDays = (iso, n) => { const d = new Date(iso + 'T00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const SAMPLE = `<div class="callout warn mb">${icon('info')}<span><b>Sample text for the demo.</b> Drafted against the DPDP Act 2023, DPDP Rules 2025, CBSE and NCPCR guidance. The school must review it before real use.</span></div>`;

  /* ------------------------------ policies: versions & acknowledgements ------------------------------ */
  const pol = id => DB.policies.find(p => p.id === id);
  const version = p => (S().policyVersions || {})[p.id] || p.version;
  const forRole = role => DB.policies.filter(p => p.roles.includes(role));
  function acks(role) {
    S().policyAcks = S().policyAcks || {};
    if (!S().policyAcks[role]) { S().policyAcks[role] = Object.fromEntries((DB.policyAckSeed[role] || []).map(id => [id, { v: pol(id).version, on: '2026-09-02' }])); State.save(); }
    return S().policyAcks[role];
  }
  const acked = (role, p) => { const a = acks(role)[p.id]; return a && a.v === version(p) ? a : null; };
  const pending = role => forRole(role).filter(p => p.ack && !acked(role, p));
  function audit(action, record) { (S().auditExtra = S().auditExtra || []).unshift({ time: NOW, user: App.me() ? App.me().name : 'System', role: App.role || 'system', action, record, ip: '10.12.4.•••', device: 'This browser' }); State.save(); }

  function policyHTML(p, role, inModal) {
    const a = role && acked(role, p);
    const kid = role === 'student' && p.kid;
    const changes = (S().policyChanges || {})[p.id] || [];
    return `<div class="row" style="align-items:flex-start;gap:12px"><span class="li-ic tint-${p.tint}">${icon(p.icon)}</span><div class="grow"><h2>${esc(p.title)}</h2><div class="row wrap" style="gap:6px;margin-top:6px"><span class="badge info">Version ${esc(version(p))}</span><span class="badge">${icon('calendar', 'sm')} Effective ${fmtDate((S().policyEff || {})[p.id] || p.effective)}</span><span class="badge teal">${esc(p.basis)}</span></div></div>${inModal ? '' : `<button class="btn sm" id="pl-print">${icon('print', 'sm')} Print</button>`}</div>
      <p class="muted" style="margin:14px 0">${esc(p.summary)}</p>${SAMPLE}
      ${kid ? `<div class="card mb" style="background:linear-gradient(135deg,var(--primary-50),var(--teal-50))"><h3>${icon('sparkles', 'sm')} In short</h3><ul style="margin:8px 0 0;padding-left:20px;line-height:1.8">${p.kid.map(k => `<li>${esc(k)}</li>`).join('')}</ul></div>` : ''}
      <div class="policy-body">${p.sections.map((s, i) => `<h3>${i + 1}. ${esc(s[0])}</h3><p>${esc(s[1])}</p>`).join('')}</div>
      ${(p.changes || changes.length) ? `<div class="divider"></div><h3 style="margin-bottom:8px">What changed</h3><div class="list">${changes.concat(p.changes || []).map(c => `<div class="li"><span class="badge info">v${esc(c[0])}</span><div class="grow li-sub">${fmtDate(c[1])} · ${esc(c[2])}</div></div>`).join('')}</div>` : ''}
      ${!inModal && role && p.ack ? (a ? `<div class="callout good mt">${icon('check-circle')}<span>You acknowledged version ${esc(a.v)} on ${fmtDate(a.on)}.</span></div>` : `<div class="card mt" style="background:var(--surface-2)"><label class="row" style="gap:8px;font-weight:600"><input type="checkbox" id="pl-chk"> I have read and understood this ${role === 'parent' ? 'policy on behalf of my family' : 'policy'}.</label><button class="btn primary" id="pl-ack" style="margin-top:12px" disabled>${icon('check', 'sm')} Acknowledge</button></div>`) : ''}`;
  }
  function printPolicy(p) { UI.printDoc(p.title, `<h1>${esc(p.title)}</h1><div class="meta"><span>${esc(DB.school.name)} · Version ${esc(version(p))}</span><span>Effective ${fmtDate(p.effective)}</span></div><p><i>Sample policy text for the demo.</i></p>${p.sections.map((s, i) => `<h2>${i + 1}. ${esc(s[0])}</h2><p>${esc(s[1])}</p>`).join('')}`); }
  function policyModal(id) { const p = pol(id); modal({ title: esc(p.title), icon: p.icon, tint: p.tint, size: 'wide', foot: '<button class="btn primary" data-close>Close</button>', body: policyHTML(p, null, true) }); }

  Nav.register('policies', {
    title: 'Policies & Privacy',
    render(el, param, role) {
      const admin = role === 'admin';
      let tab = admin && param === 'manage' ? 'manage' : 'read';
      let cur = (param && pol(param) && pol(param).roles.includes(role)) ? param : (pending(role)[0] || forRole(role)[0]).id;
      el.innerHTML = pageHead('Policies & Privacy', 'School policies that apply to you, with version history and acknowledgement.', `<button class="btn" data-go="profile:privacy">${icon('shield', 'sm')} My privacy & data</button>`) + (admin ? '<div id="pl-tabs"></div>' : '') + '<div id="pl-body"></div>';
      if (admin) UI.tabs($('#pl-tabs', el), [{ id: 'read', label: 'Read policies', icon: 'book-open' }, { id: 'manage', label: 'Policy manager', icon: 'settings' }], tab, t => { tab = t; body(); });
      function body() {
        const host = $('#pl-body', el);
        if (tab === 'read') {
          host.innerHTML = `<div class="grid g-1-2"><div class="card pad0"><div class="list" id="pl-list" style="padding:6px 14px"></div></div><div class="card" id="pl-doc"></div></div>`;
          const list = () => { $('#pl-list', host).innerHTML = forRole(role).map(p => `<div class="li" data-pl="${p.id}" style="cursor:pointer;${p.id === cur ? 'background:var(--primary-50);margin:0 -14px;padding-left:14px;padding-right:14px' : ''}"><span class="li-ic tint-${p.tint}">${icon(p.icon, 'sm')}</span><div class="grow"><div class="li-title">${esc(p.title)}</div><div class="li-sub">v${esc(version(p))} · ${fmtDate(p.effective)}</div></div>${p.ack ? status(acked(role, p) ? 'Acknowledged' : 'Action needed') : '<span class="subtle">For information</span>'}</div>`).join(''); $$('[data-pl]', host).forEach(x => x.onclick = () => { cur = x.dataset.pl; list(); doc(); }); };
          const doc = () => {
            const p = pol(cur); const d = $('#pl-doc', host); d.innerHTML = policyHTML(p, role);
            $('#pl-print', d).onclick = () => printPolicy(p);
            const c = $('#pl-chk', d); if (c) { c.onchange = () => { $('#pl-ack', d).disabled = !c.checked; }; $('#pl-ack', d).onclick = () => { acks(role)[p.id] = { v: version(p), on: TODAY }; State.save(); audit('Acknowledged policy', p.title + ' v' + version(p)); toast('Thank you. Your acknowledgement has been recorded.'); list(); doc(); App.refreshChrome(); }; }
          };
          list(); doc();
        } else {
          const rows = DB.policies.map(p => { const st = DB.policyAckStats[p.id]; const bumped = (S().policyVersions || {})[p.id]; return { p, st: st && bumped ? Object.fromEntries(Object.keys(st).map(k => [k, k === 'admin' && acked('admin', p) ? 100 : 0])) : st }; });
          host.innerHTML = `<div class="callout info mb">${icon('info')}<span>Publishing a new version asks everyone in the selected roles to acknowledge it again. A banner appears on their dashboard.</span></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Policy</th><th>Version</th><th>Audience</th><th style="min-width:260px">Acknowledged</th><th></th></tr></thead><tbody>${rows.map(({ p, st }) => `<tr><td><div class="person"><span class="li-ic tint-${p.tint}" style="width:32px;height:32px">${icon(p.icon, 'sm')}</span><div><b>${esc(p.title)}</b><small>${esc(p.basis)}</small></div></div></td><td>v${esc(version(p))}<div class="subtle">${fmtDate((S().policyEff || {})[p.id] || p.effective)}</div></td><td>${p.roles.map(r => `<span class="badge" style="margin:2px">${App.roleName(r)}</span>`).join('')}</td><td>${p.ack && st ? Object.entries(st).map(([r, v]) => `<div class="row" style="gap:8px;font-size:12px"><span style="width:84px" class="subtle">${App.roleName(r)}</span><span class="grow">${bar(v, v >= 90 ? 'var(--good)' : v >= 70 ? 'var(--primary)' : 'var(--warn)', 'thin')}</span><b style="width:36px;text-align:right">${v}%</b></div>`).join('') : '<span class="subtle">For information only</span>'}</td><td><div class="row" style="justify-content:flex-end"><button class="btn sm" data-rem="${p.id}" ${p.ack ? '' : 'disabled'}>${icon('bell', 'sm')} Remind</button><button class="btn sm primary" data-pub="${p.id}">${icon('upload', 'sm')} New version</button></div></td></tr>`).join('')}</tbody></table></div>`;
          $$('[data-rem]', host).forEach(b => b.onclick = () => { const p = pol(b.dataset.rem); toast(`Reminder sent to everyone who has not acknowledged “${p.title}”`); });
          $$('[data-pub]', host).forEach(b => b.onclick = () => { const p = pol(b.dataset.pub); const parts = String(version(p)).split('.'); const nv = parts.length > 1 ? parts[0] + '.' + (+parts[1] + 1) : version(p) + '.1';
            modal({ title: 'Publish new version: ' + esc(p.title), icon: 'upload', okText: 'Publish', body: `<div class="form-grid"><div class="field"><label>New version</label><input class="input" name="v" value="${esc(nv)}"></div><div class="field"><label>Effective from</label><input class="input" type="date" name="eff" value="2026-12-20"></div><div class="field full"><label>What changed (shown to users)</label><textarea class="textarea" name="what" rows="3" placeholder="e.g. Added the retention period for voice recordings"></textarea></div></div><label class="row" style="gap:8px"><input type="checkbox" name="re" value="y" checked> Ask ${p.roles.map(r => App.roleName(r).toLowerCase() + 's').join(', ')} to acknowledge again</label>`,
              onOk: m => { const d = formData(m); if (!d.what) { toast('Describe what changed', 'bad'); return false; } S().policyVersions = S().policyVersions || {}; S().policyVersions[p.id] = d.v; (S().policyEff = S().policyEff || {})[p.id] = d.eff; const ch = (S().policyChanges = S().policyChanges || {}); (ch[p.id] = ch[p.id] || []).unshift([d.v, d.eff, d.what]); State.save(); audit('Published policy', p.title + ' v' + d.v); toast(`Version ${d.v} published. ${p.roles.length} roles notified.`); body(); } }); });
        }
      }
      body();
    }
  });

  /* ------------------------------ consents ------------------------------ */
  function consentsFor(stuId) {
    const c = S().consents = S().consents || {};
    if (!c[stuId]) c[stuId] = clone(DB.consentSeed[stuId] || Object.fromEntries(DB.consentPurposes.filter(p => !p.required).map(p => [p.id, true])));
    return c[stuId];
  }
  function setConsent(stuId, pid, v) {
    consentsFor(stuId)[pid] = v;
    (S().consentLog = S().consentLog || []).unshift({ stu: stuId, pid, v, time: NOW, by: App.me().name });
    State.save();
    audit(v ? 'Gave consent' : 'Withdrew consent', DB.consentPurposes.find(p => p.id === pid).label + ' · ' + DB.studentById[stuId].name);
  }
  const vpcDone = () => S().vpc && S().vpc.done;

  function consentPrompt(onDone) {
    const kids = App.children();
    let verified = false;
    modal({ title: 'Confirm your consent', icon: 'shield', tint: 'indigo', size: 'wide', okText: 'Save my choices',
      body: `<p class="muted" style="margin-top:0">Because ${kids.map(k => esc(k.name.split(' ')[0])).join(' and ')} ${kids.length > 1 ? 'are' : 'is'} under 18, the school needs a verified parent or guardian to confirm these choices. You can change them any time in Profile & Settings → Privacy & Data.</p>
        <div class="card mb" style="background:var(--surface-2)"><div class="row"><span class="li-ic tint-indigo">${icon('user', 'sm')}</span><div class="grow"><div class="li-title">Step 1 · Confirm you are a parent or guardian</div><div class="li-sub" id="vp-st">Not yet verified</div></div><button class="btn sm primary" id="vp-dl">${icon('lock', 'sm')} Verify with DigiLocker</button><button class="btn sm" id="vp-off">Verify at school office</button></div></div>
        <div class="li-title" style="margin-bottom:8px">Step 2 · Choose what the school may do</div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>Purpose</th>${kids.map(k => `<th style="text-align:center">${esc(k.name.split(' ')[0])}</th>`).join('')}</tr></thead><tbody>${DB.consentPurposes.map(p => `<tr><td><b>${esc(p.label)}</b><div class="subtle">${esc(p.desc)}</div></td>${kids.map(k => `<td style="text-align:center">${p.required ? '<span class="badge">Required</span>' : `<input type="checkbox" data-c="${k.id}|${p.id}" ${consentsFor(k.id)[p.id] ? 'checked' : ''} aria-label="${esc(p.label)} for ${esc(k.name)}">`}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="subtle" style="margin-top:10px">Simulated verification: no connection to DigiLocker is made in this demo.</p>`,
      foot: '<button class="btn" data-close id="vp-later">Remind me later</button><button class="btn primary" data-ok>Save my choices</button>',
      onOpen: m => {
        const ok = $('[data-ok]', m); ok.disabled = true;
        const doVerify = (how) => { const b = how === 'DigiLocker' ? $('#vp-dl', m) : $('#vp-off', m); b.innerHTML = '<span class="spinner"></span> Verifying…'; setTimeout(() => { verified = how; $('#vp-st', m).innerHTML = `${status('Verified')} ${esc(App.me().name)} · adult guardian · via ${how}`; $('#vp-dl', m).remove(); $('#vp-off', m).remove(); ok.disabled = false; }, how === 'DigiLocker' ? 1200 : 600); };
        $('#vp-dl', m).onclick = () => doVerify('DigiLocker');
        $('#vp-off', m).onclick = () => doVerify('School office document check');
        $('#vp-later', m).addEventListener('click', () => { S().vpcLater = true; State.save(); });
      },
      onOk: m => {
        if (!verified) return false;
        $$('[data-c]', m).forEach(c => { const [k, p] = c.dataset.c.split('|'); if (!!consentsFor(k)[p] !== c.checked) setConsent(k, p, c.checked); });
        S().vpc = { done: true, method: verified, on: TODAY }; State.save();
        audit('Verified parental consent', kids.map(k => k.name).join(', '));
        toast('Thank you. Your consent choices are saved.'); onDone && onDone();
      } });
  }

  /* ------------------------------ data requests ------------------------------ */
  function dataRequests() {
    const ed = S().drEdits || {};
    return clone(DB.dataRequestsSeed).concat(clone(S().dataRequests || [])).map(r => Object.assign(r, ed[r.id] || {}));
  }
  function newDataRequest(type, subject, note) {
    const id = 'DR-0' + (32 + (S().dataRequests || []).length);
    const me = App.me();
    (S().dataRequests = S().dataRequests || []).unshift({ id, type, requester: me.name.replace(/^(Mr|Ms|Mrs|Dr)\.\s*/, ''), requesterId: App.session().userId, rel: App.roleName(App.role), subject, received: TODAY, status: 'Received', note }); Flow.office({ icon: 'shield', type: 'Privacy', title: `New data request ${id}: ${type}`, link: 'data-requests' }); State.save();
    State.save(); audit('Raised data request', id + ' · ' + type);
    toast(`Request ${id} sent to the Data Protection Officer. You will get a reply within 30 days.`);
    return id;
  }

  /* ------------------------------ Profile → Privacy & Data ------------------------------ */
  function privacyTab(host, role) {
    const me = App.me();
    let child = role === 'parent' ? App.student().id : null;
    function draw() {
      const myReqs = dataRequests().filter(r => r.requesterId === App.session().userId);
      let consentCard = '';
      if (role === 'parent') {
        const c = consentsFor(child); const v = S().vpc;
        consentCard = `<div class="card"><div class="card-head"><h3>${icon('shield', 'sm')} Consent choices</h3>${App.children().length > 1 ? `<div class="seg">${App.children().map(k => `<button class="${k.id === child ? 'active' : ''}" data-ch="${k.id}">${esc(k.name.split(' ')[0])}</button>`).join('')}</div>` : ''}</div>
          <div class="callout ${vpcDone() ? 'good' : 'warn'} mb">${icon(vpcDone() ? 'check-circle' : 'alert')}<span>${vpcDone() ? `Verified parent · ${esc(v.method)} · ${fmtDate(v.on)}` : 'Your consent is not verified yet.'}</span>${vpcDone() ? '' : `<button class="btn sm primary" id="pv-verify" style="margin-left:auto">Verify now</button>`}</div>
          <div class="list">${DB.consentPurposes.map(p => `<div class="li"><div class="grow"><div class="li-title">${esc(p.label)} ${p.required ? '<span class="badge">Required for school</span>' : ''}</div><div class="li-sub">${esc(p.desc)}</div></div>${p.required ? status('Given') : `<span class="toggle"><input type="checkbox" data-cp="${p.id}" ${c[p.id] ? 'checked' : ''} aria-label="${esc(p.label)}"><span></span></span>`}</div>`).join('')}</div>
          <p class="subtle" style="margin:10px 0 0">Withdrawing consent takes effect immediately and does not affect your child's place, marks or report card.</p></div>`;
      } else if (role === 'student') {
        const c = consentsFor(me.rec.id);
        consentCard = `<div class="card"><div class="card-head"><h3>${icon('shield', 'sm')} ${App.isKid() ? 'What your parents said yes to' : 'Your privacy choices'}</h3></div><p class="subtle" style="margin-top:-6px">Your parent or guardian manages these choices for you.</p><div class="list">${DB.consentPurposes.map(p => `<div class="li"><div class="grow"><div class="li-title">${esc(p.label)}</div></div>${status(p.required || c[p.id] ? 'Given' : 'Not given')}</div>`).join('')}</div></div>`;
      } else {
        const sc = (S().staffConsents = S().staffConsents || {}); const staff = [['photo', 'My photo in the school directory and website', true], ['parentsSee', 'Show my school email to parents of my classes', true], ['newsletter', 'Staff newsletter by email', false]];
        consentCard = `<div class="card"><div class="card-head"><h3>${icon('shield', 'sm')} Your choices</h3></div><div class="list">${staff.map(([k, l, d]) => `<div class="li"><div class="grow li-title">${esc(l)}</div><span class="toggle"><input type="checkbox" data-sc="${k}" ${(sc[k] != null ? sc[k] : d) ? 'checked' : ''}><span></span></span></div>`).join('')}</div></div>`;
      }
      const held = role === 'student' ? ['Your name, class and roll number', 'Attendance and marks', 'Homework, practice and reading activity', 'Messages your teachers send to your parents'] : role === 'parent' ? ['Your name, phone, email and relationship', 'Your children\'s school records', 'Fee payments and receipts', 'Messages and support requests'] : ['Your staff profile and contact details', 'Classes, timetable and qualifications', 'Records you create (marks, attendance, lessons)', 'Sign-in and access logs'];
      host.innerHTML = `<div class="grid g2">${consentCard}
        <div class="col" style="gap:18px"><div class="card"><div class="card-head"><h3>${icon('user', 'sm')} Your rights</h3></div>
          <div class="list">
            <div class="li"><span class="li-ic tint-indigo">${icon('download', 'sm')}</span><div class="grow"><div class="li-title">Download my data</div><div class="li-sub">A copy of your ${role === 'parent' ? 'and your children\'s ' : ''}records in a readable file</div></div><button class="btn sm" data-rt="download">Download</button></div>
            <div class="li"><span class="li-ic tint-teal">${icon('edit', 'sm')}</span><div class="grow"><div class="li-title">Correct my information</div><div class="li-sub">Fix a wrong name, date of birth or contact detail</div></div><button class="btn sm" data-rt="correct">Request</button></div>
            ${role !== 'student' ? `<div class="li"><span class="li-ic tint-bad">${icon('trash', 'sm')}</span><div class="grow"><div class="li-title">Erase data</div><div class="li-sub">Delete optional data the school no longer needs</div></div><button class="btn sm" data-rt="erase">Request</button></div>
            <div class="li"><span class="li-ic tint-violet">${icon('users', 'sm')}</span><div class="grow"><div class="li-title">Nominate someone</div><div class="li-sub">A person who can use these rights for you if you cannot</div></div><button class="btn sm" data-rt="nominate">Nominate</button></div>` : ''}
            <div class="li"><span class="li-ic tint-amber">${icon('flag', 'sm')}</span><div class="grow"><div class="li-title">Raise a privacy complaint</div><div class="li-sub">Goes to the Data Protection & Grievance Officer</div></div><button class="btn sm" data-rt="grievance">Complain</button></div>
          </div></div>
          <div class="card"><div class="card-head"><h3>What the school holds</h3><button class="btn sm ghost" data-go="policies:privacy">Privacy notice ${icon('arrow-right', 'sm')}</button></div><ul style="margin:0;padding-left:18px;line-height:1.9" class="muted">${held.map(h => `<li>${esc(h)}</li>`).join('')}</ul></div>
          <div class="card"><div class="card-head"><h3>My privacy requests</h3></div>${myReqs.length ? `<div class="list">${myReqs.map(r => `<div class="li"><div class="grow"><div class="li-title">${esc(r.type)}</div><div class="li-sub">${esc(r.id)} · ${fmtDate(r.received)} · reply by ${fmtDate(addDays(r.received, 30))}</div></div>${status(r.status)}</div>`).join('')}</div>` : '<p class="subtle" style="margin:0">No requests yet.</p>'}</div>
        </div></div>`;
      $$('[data-ch]', host).forEach(b => b.onclick = () => { child = b.dataset.ch; draw(); });
      $$('[data-cp]', host).forEach(i => i.onchange = () => { const p = DB.consentPurposes.find(x => x.id === i.dataset.cp); setConsent(child, p.id, i.checked); toast(i.checked ? `Consent given for ${p.label}` : `Consent withdrawn for ${p.label}. This takes effect immediately.`, i.checked ? 'good' : 'info'); });
      $$('[data-sc]', host).forEach(i => i.onchange = () => { S().staffConsents[i.dataset.sc] = i.checked; State.save(); toast('Preference saved'); });
      const vb = $('#pv-verify', host); if (vb) vb.onclick = () => consentPrompt(draw);
      const subj = role === 'parent' ? DB.studentById[child].name + ' (' + DB.studentById[child].classId + ')' : 'Self';
      $$('[data-rt]', host).forEach(b => b.onclick = () => {
        const t = b.dataset.rt;
        if (t === 'download') { const pack = { generated: NOW, school: DB.school.name, person: { name: me.name, role: App.roleName(role) }, record: me.rec, children: role === 'parent' ? App.children().map(k => ({ id: k.id, name: k.name, class: k.classId, attendance: k.attendance, consents: consentsFor(k.id) })) : undefined, note: 'Sample data export from the DynPro Campus demo.' }; UI.download('my-data-' + App.session().userId + '.json', JSON.stringify(pack, null, 2), 'application/json'); audit('Downloaded own data', me.name); toast('Your data file has been downloaded'); }
        else if (t === 'correct') modal({ title: 'Correct my information', icon: 'edit', okText: 'Send request', body: `<div class="field"><label>What needs correcting?</label><select class="select" name="f">${opts(['Name spelling', 'Date of birth', 'Phone number', 'Email address', 'Address', 'Something else'])}</select></div>${role === 'parent' ? `<div class="field"><label>For</label><select class="select" name="who">${opts([me.name].concat(App.children().map(k => k.name)))}</select></div>` : ''}<div class="field"><label>Correct value</label><input class="input" name="v"></div><div class="field"><label>Supporting document (optional)</label><input type="file" class="input" style="padding-top:7px"></div>`, onOk: m => { const d = formData(m); if (!d.v) { toast('Enter the correct value', 'bad'); return false; } newDataRequest('Correction', d.who || subj, d.f + ' → ' + d.v); draw(); } });
        else if (t === 'erase') modal({ title: 'Request erasure', icon: 'trash', tint: 'bad', okText: 'Send request', body: `<p class="muted" style="margin-top:0">Choose what you would like deleted. Records the school must keep by law, such as report cards, transfer certificates and fee receipts, stay for the required period.</p>${['Photos & videos in school media', 'Voice recordings', 'AI Tutor conversations', 'Practice history older than this year', 'My account after my child leaves school'].map(x => `<label class="row" style="gap:8px;margin-bottom:8px"><input type="checkbox" name="what" value="${esc(x)}"> ${esc(x)}</label>`).join('')}`, onOk: m => { const d = formData(m); if (!d.what.length) { toast('Choose at least one item', 'bad'); return false; } newDataRequest('Erasure', subj, d.what.join('; ')); draw(); } });
        else if (t === 'nominate') modal({ title: 'Nominate someone', icon: 'users', okText: 'Save nominee', body: `<p class="muted" style="margin-top:0">Your nominee can use your privacy rights if you are unable to, for example because of illness.</p><div class="form-grid"><div class="field"><label>Name</label><input class="input" name="n"></div><div class="field"><label>Relationship</label><input class="input" name="r" placeholder="e.g. Spouse"></div><div class="field"><label>Phone</label><input class="input" name="p"></div><div class="field"><label>Email</label><input class="input" name="e"></div></div>`, onOk: m => { const d = formData(m); if (!d.n) { toast('Enter the nominee\'s name', 'bad'); return false; } newDataRequest('Nomination', 'Self', d.n + ' (' + (d.r || 'relation not given') + ')'); draw(); } });
        else modal({ title: 'Privacy complaint', icon: 'flag', tint: 'amber', okText: 'Send complaint', body: `<div class="field"><label>What is your concern?</label><textarea class="textarea" name="t" rows="4"></textarea></div><p class="subtle">The Data Protection & Grievance Officer (Ms. Revathi Nair) will reply in writing. If you are not satisfied, you may approach the Data Protection Board of India.</p>`, onOk: m => { const d = formData(m); if (!d.t) { toast('Describe your concern', 'bad'); return false; } newDataRequest('Grievance', subj, d.t); draw(); } });
      });
    }
    draw();
  }

  /* ------------------------------ dashboard banner + first sign-in ------------------------------ */
  function dashBanner(pageEl, role) {
    const items = [];
    const open = Nav.allowed(role), pend = open.includes('policies') ? pending(role) : [];
    if (role === 'parent' && !vpcDone()) items.push(`<div class="callout warn">${icon('shield')}<span class="grow"><b>Please confirm your consent.</b> Verify that you are ${esc(App.children().map(k => k.name.split(' ')[0]).join(' and '))}'s parent and review what the school may do with their data.</span><button class="btn sm primary" id="db-vpc">Review now</button></div>`);
    if (pend.length) items.push(`<div class="callout info">${icon('file')}<span class="grow"><b>${pend.length} ${pend.length === 1 ? 'policy needs' : 'policies need'} your acknowledgement:</b> ${pend.map(p => esc(p.title)).join(', ')}.</span><button class="btn sm primary" data-go="policies:${pend[0].id}">Review</button></div>`);
    if (role === 'admin' && open.includes('compliance')) {
      const dr = dataRequests(); const open = dr.filter(r => !['Completed'].includes(r.status)); const over = dr.filter(r => r.status === 'Overdue' || (r.status !== 'Completed' && daysBetween(r.received, TODAY) > 30));
      const cn = SIS.openConcernCount();
      items.push(`<div class="callout info">${icon('shield')}<span class="grow"><b>Data & compliance:</b> ${open.length} data requests open${over.length ? ` (<b style="color:var(--bad)">${over.length} overdue</b>)` : ''} · ${cn} safeguarding ${cn === 1 ? 'concern' : 'concerns'} open · DPDP Rules apply in <b>${daysBetween(TODAY, DB.dpdpDeadline)} days</b>.</span><button class="btn sm primary" data-go="compliance">Open overview</button></div>`);
    }
    if (!items.length) return;
    const div = document.createElement('div'); div.className = 'col mb'; div.style.gap = '10px'; div.innerHTML = items.join('');
    pageEl.insertBefore(div, pageEl.children[1] || null);
    const v = $('#db-vpc', div); if (v) v.onclick = () => consentPrompt(() => Nav.route());
  }
  function onStart(role) {
    if (role === 'parent' && !App.atCollegeDoor() && !vpcDone() && !S().vpcLater) setTimeout(() => { if (App.role === 'parent' && !document.querySelector('.modal-back')) consentPrompt(() => Nav.route()); }, 700);
  }

  /* ============================ Admin: Compliance overview ============================ */
  function consentRegister() {
    return DB.students.map(s => {
      const r = DB.seeded([...s.id].reduce((a, c) => a + c.charCodeAt(0) * 7, 0))();
      const r2 = DB.seeded(parseInt(s.id.replace(/\D/g, ''), 10) * 13)();
      const verified = [DB.demo.aarav, DB.demo.diya].includes(s.id) ? (vpcDone() ? 'Verified' : 'Pending verification') : r < 0.93 ? 'Verified' : 'Pending verification';
      const method = verified === 'Verified' ? ([DB.demo.aarav, DB.demo.diya].includes(s.id) ? S().vpc.method : r2 < 0.62 ? 'DigiLocker' : r2 < 0.9 ? 'School office document check' : 'Email OTP + ID') : '—';
      const base = (S().consents || {})[s.id] || DB.consentSeed[s.id];
      const c = base ? base : Object.fromEntries(DB.consentPurposes.filter(p => !p.required).map((p, i) => [p.id, DB.seeded(i * 101 + s.roll * 17 + s.id.charCodeAt(4))() < [0.9, 0.78, 0.85, 0.82, 0.7, 0.55][i]]));
      return { s, verified, method, c, updated: base && S().consents && S().consents[s.id] ? TODAY : '2026-0' + (4 + Math.floor(r * 5)) + '-1' + Math.floor(r2 * 9) };
    });
  }
  Nav.register('compliance', {
    title: 'Compliance Overview',
    render(el) {
      const reg = consentRegister();
      const pctVer = Math.round(reg.filter(x => x.verified === 'Verified').length / reg.length * 1000) / 10;
      const dr = dataRequests(); const openDr = dr.filter(r => r.status !== 'Completed');
      const ackAvg = Math.round(Object.values(DB.policyAckStats).flatMap(o => Object.values(o)).reduce((a, b, _, arr) => a + b / arr.length, 0));
      const left = daysBetween(TODAY, DB.dpdpDeadline);
      const disc = DB.disclosure.flatMap(s => s.items); const discEd = S().disclosureEdits || {}; const pub = disc.filter(i => (discEd[i[0]] || i[1]) === 'Published').length;
      const chk = DB.dpdpChecklist; const done = chk.filter(c => c[1] === 'Done').length;
      el.innerHTML = pageHead('Data & Compliance', 'Data protection, child safety and CBSE disclosure in one place.', `<button class="btn" id="co-print">${icon('print', 'sm')} Compliance report</button>`) + `
        <div class="hero mb"><h1>DPDP Act 2023 readiness: ${Math.round(done / chk.length * 100)}%</h1><p>The DPDP Rules 2025 were notified on 13 Nov 2025. Most duties for schools apply from <b>13 May 2027</b>: ${left} days from today.</p><div class="hero-row"><div class="hm"><b>${done}/${chk.length}</b><span>Checklist items done</span></div><div class="hm"><b>${pctVer}%</b><span>Verified parental consent</span></div><div class="hm"><b>${pub}/${disc.length}</b><span>CBSE disclosures published</span></div></div></div>
        <div class="kpi-row mb">${stat({ icon: 'shield', tint: 'indigo', label: 'Verified parental consent', value: pctVer + '%', sub: reg.filter(x => x.verified !== 'Verified').length + ' pending verification', link: 'consents' })}${stat({ icon: 'inbox', tint: 'amber', label: 'Open data requests', value: openDr.length, sub: openDr.filter(r => r.status === 'Overdue').length + ' overdue', link: 'data-requests' })}${stat({ icon: 'file', tint: 'teal', label: 'Policy acknowledgement', value: ackAvg + '%', sub: 'Average across roles', link: 'policies:manage' })}${stat({ icon: 'alert', tint: 'bad', label: 'Incidents this year', value: incidents().length, sub: incidents().filter(i => i.personal).length + ' personal-data breach' + (incidents().filter(i => i.personal).length === 1 ? '' : 'es'), link: 'incidents' })}</div>
        <div class="grid g2"><div class="card"><div class="card-head"><h3>${icon('check-circle', 'sm')} DPDP readiness checklist</h3><span class="subtle">${done} of ${chk.length} done</span></div><div class="list">${chk.map(c => `<div class="li ${c[2] ? 'clickable' : ''}" ${c[2] ? `data-go="${c[2]}" style="cursor:pointer"` : ''}><span class="li-ic ${c[1] === 'Done' ? 'tint-good' : c[1] === 'In progress' ? 'tint-indigo' : 'tint-amber'}">${icon(c[1] === 'Done' ? 'check' : c[1] === 'In progress' ? 'clock' : 'alert', 'sm')}</span><div class="grow li-title">${esc(c[0])}</div>${status(c[1])}</div>`).join('')}</div></div>
          <div class="col" style="gap:18px"><div class="card"><div class="card-head"><h3>${icon('chart', 'sm')} Consent by purpose</h3><button class="btn sm ghost" data-go="consents">Register ${icon('arrow-right', 'sm')}</button></div><div class="chart-box" style="height:250px"><canvas id="co-c"></canvas></div></div>
          <div class="grid g2"><div class="card hover" data-go="support-desk:concerns"><h3>${icon('heart', 'sm')} Child safety</h3><div class="list" style="margin-top:8px"><div class="li"><div class="grow li-sub">POCSO committee published</div>${status('Done')}</div><div class="li"><div class="grow li-sub">Anti-bullying committee</div>${status('Done')}</div><div class="li"><div class="grow li-sub">Open concerns</div><b>${SIS.openConcernCount()}</b></div></div></div>
          <div class="card hover" data-go="disclosure"><h3>${icon('landmark', 'sm')} CBSE disclosure</h3><div style="margin:12px 0 6px">${bar(pub / disc.length * 100, 'var(--teal)')}</div><div class="subtle">${pub} of ${disc.length} items published · ${disc.filter(i => (discEd[i[0]] || i[1]) === 'Expiring').length} expiring · ${disc.filter(i => (discEd[i[0]] || i[1]) === 'Missing').length} missing</div></div></div>
          <div class="card"><div class="card-head"><h3>${icon('users', 'sm')} Service providers (processors)</h3></div><div class="list">${DB.processors.map(p => `<div class="li"><div class="grow li-title">${esc(p[0])}</div>${status(p[1])}</div>`).join('')}</div></div></div></div>`;
      UI.chart($('#co-c', el), { type: 'bar', data: { labels: DB.consentPurposes.filter(p => !p.required).map(p => p.label.replace(' & recommendations', '').replace(' in school media', '')), datasets: [{ label: 'Consent given', data: DB.consentPurposes.filter(p => !p.required).map(p => Math.round(reg.filter(x => x.c[p.id]).length / reg.length * 100)), backgroundColor: '#4F46E5', maxBarThickness: 18, borderRadius: 4 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { max: 100, ticks: { callback: v => v + '%' } } } } });
      $('#co-print', el).onclick = () => UI.printDoc('Compliance report', `<h1>Data & Compliance report</h1><div class="meta"><span>${esc(DB.school.name)}</span><span>${fmtDate(TODAY)}</span></div><h2>DPDP readiness</h2><ul>${chk.map(c => `<li>${esc(c[0])}: <b>${esc(c[1])}</b></li>`).join('')}</ul><h2>Key figures</h2><ul><li>Verified parental consent: ${pctVer}%</li><li>Open data requests: ${openDr.length}</li><li>Policy acknowledgement: ${ackAvg}%</li><li>CBSE disclosures published: ${pub} of ${disc.length}</li></ul><p><i>Demo report generated from sample data.</i></p>`);
    }
  });

  /* ============================ Consent register ============================ */
  Nav.register('consents', {
    title: 'Consent Register',
    render(el) {
      const reg = consentRegister(); const optional = DB.consentPurposes.filter(p => !p.required);
      const short = { analytics: 'Analytics', ai: 'AI Tutor', voice: 'Voice', photos: 'Photos', thirdparty: '3rd-party', newsletter: 'Newsletter' };
      const pend = reg.filter(x => x.verified !== 'Verified').length;
      el.innerHTML = pageHead('Consent Register', 'Verifiable parental consent for every student, by purpose.', `<button class="btn" id="cr-exp">${icon('download', 'sm')} Export CSV</button><button class="btn primary" id="cr-rem">${icon('bell', 'sm')} Remind ${pend} pending</button>`) + `
        <div class="kpi-row mb">${stat({ icon: 'users', tint: 'indigo', label: 'Students', value: reg.length.toLocaleString('en-IN') })}${stat({ icon: 'check-circle', tint: 'good', label: 'Verified parent', value: Math.round((reg.length - pend) / reg.length * 100) + '%' })}${stat({ icon: 'clock', tint: 'amber', label: 'Pending verification', value: pend })}${stat({ icon: 'x-circle', tint: 'bad', label: 'Withdrawals (30 days)', value: 9 + (S().consentLog || []).filter(l => !l.v).length })}</div>
        <div class="callout info mb">${icon('info')}<span>Core school services (attendance, marks, report cards) are processed for the school's educational activities and do not need consent. Optional purposes need verified consent from a parent or guardian for students under 18.</span></div><div id="cr-t"></div>`;
      UI.dataTable($('#cr-t', el), { rows: reg, pageSize: 12, placeholder: 'Search students or parents…', text: x => x.s.name + ' ' + x.s.classId + ' ' + (DB.parentById[x.s.parentId] || {}).name,
        filters: [{ label: 'Verification', options: ['Verified', 'Pending verification'], fn: (x, v) => x.verified === v }, { label: 'Withdrawn purpose', options: optional.map(p => [p.id, p.label]), fn: (x, v) => !x.c[v] }],
        cols: [
          { label: 'Student', sort: x => x.s.name, render: x => `<div class="person">${avatar(x.s.name, 'sm')}<div><b>${esc(x.s.name)}</b><small>${x.s.id} · ${x.s.classId}</small></div></div>` },
          { label: 'Parent', sort: x => (DB.parentById[x.s.parentId] || {}).name, render: x => esc((DB.parentById[x.s.parentId] || {}).name || '—') },
          { label: 'Verification', sort: x => x.verified, render: x => status(x.verified) + `<div class="subtle">${esc(x.method)}</div>` },
          { label: 'Optional consents', sort: x => optional.filter(p => x.c[p.id]).length, render: x => `<div class="row wrap" style="gap:4px">${optional.map(p => `<span class="badge ${x.c[p.id] ? 'good' : ''}" title="${esc(p.label)}: ${x.c[p.id] ? 'given' : 'not given'}">${icon(x.c[p.id] ? 'check' : 'x', 'sm')}${short[p.id]}</span>`).join('')}</div>` },
          { label: 'Updated', key: 'updated', render: x => `<span class="subtle">${fmtDate(x.updated)}</span>` }
        ],
        onRow: x => modal({ title: esc(x.s.name) + ' · consents', icon: 'shield', foot: `<button class="btn" data-close>Close</button><button class="btn primary" data-ok>${icon('bell', 'sm')} Ask parent to review</button>`, onOk: () => toast('Review request sent to ' + (DB.parentById[x.s.parentId] || {}).name),
          body: `<dl class="kv mb"><dt>Class</dt><dd>${x.s.classId}</dd><dt>Parent</dt><dd>${esc((DB.parentById[x.s.parentId] || {}).name || '—')}</dd><dt>Verification</dt><dd>${status(x.verified)} ${esc(x.method)}</dd></dl><div class="list">${DB.consentPurposes.map(p => `<div class="li"><div class="grow"><div class="li-title">${esc(p.label)}</div><div class="li-sub">${esc(p.basis)}</div></div>${status(p.required || x.c[p.id] ? 'Given' : 'Not given')}</div>`).join('')}</div>${(S().consentLog || []).filter(l => l.stu === x.s.id).length ? `<h3 style="margin:14px 0 6px">History</h3><div class="list">${S().consentLog.filter(l => l.stu === x.s.id).map(l => `<div class="li"><div class="grow li-sub">${fmtDate(l.time, 'time')} · ${esc(l.by)} ${l.v ? 'gave' : 'withdrew'} consent for ${esc(DB.consentPurposes.find(p => p.id === l.pid).label)}</div></div>`).join('')}</div>` : ''}` }) });
      $('#cr-rem', el).onclick = () => toast(`Verification reminders sent to ${pend} parents by SMS and email`);
      $('#cr-exp', el).onclick = () => { UI.download('consent-register.csv', 'Student,Class,Verification,Method,' + optional.map(p => p.label).join(',') + '\n' + reg.map(x => [x.s.name, x.s.classId, x.verified, x.method].concat(optional.map(p => x.c[p.id] ? 'Given' : 'Not given')).map(v => '"' + v + '"').join(',')).join('\n'), 'text/csv'); toast('Consent register exported'); };
    }
  });

  /* ============================ Data requests ============================ */
  Nav.register('data-requests', {
    title: 'Data Requests',
    render(el) {
      el.innerHTML = pageHead('Data Requests', 'Requests from students, parents and staff to access, correct or erase their data, nominate someone or raise a privacy grievance.') + '<div class="kpi-row mb" id="dr-k"></div>' + `<div class="callout info mb">${icon('clock')}<span>School target: acknowledge within 2 working days and complete within 30 days. Requests are handled by the Data Protection & Grievance Officer.</span></div><div id="dr-t"></div>`;
      let tb;
      const due = r => addDays(r.received, 30);
      const isLate = r => r.status !== 'Completed' && (r.status === 'Overdue' || daysBetween(due(r), TODAY) > 0);
      function kpis() { const l = dataRequests(); $('#dr-k', el).innerHTML = stat({ icon: 'inbox', tint: 'indigo', label: 'Open', value: l.filter(r => r.status !== 'Completed').length }) + stat({ icon: 'alert', tint: 'bad', label: 'Overdue', value: l.filter(isLate).length }) + stat({ icon: 'check-circle', tint: 'good', label: 'Completed (90 days)', value: l.filter(r => r.status === 'Completed').length }) + stat({ icon: 'clock', tint: 'teal', label: 'Average time to close', value: '12 days' }); }
      const refresh = () => { kpis(); tb.redraw(); };
      tb = UI.dataTable($('#dr-t', el), { rows: dataRequests, pageSize: 10, placeholder: 'Search requests…', text: r => r.id + r.type + r.requester + r.subject,
        filters: [{ label: 'Type', options: ['Access (copy of data)', 'Correction', 'Erasure', 'Withdraw consent', 'Nomination', 'Grievance'], fn: (r, v) => r.type === v }, { label: 'Status', options: ['Received', 'In Progress', 'Overdue', 'Completed'], fn: (r, v) => r.status === v }],
        cols: [
          { label: 'Ref', key: 'id', render: r => `<b>${esc(r.id)}</b>` },
          { label: 'Type', key: 'type' },
          { label: 'Requested by', key: 'requester', render: r => `<div class="person">${avatar(r.requester, 'sm')}<div><b>${esc(r.requester)}</b><small>${esc(r.rel)}</small></div></div>` },
          { label: 'About', key: 'subject' },
          { label: 'Received', key: 'received', render: r => fmtDate(r.received) },
          { label: 'Due', sort: due, render: r => r.status === 'Completed' ? '<span class="subtle">—</span>' : isLate(r) ? `<span class="badge bad"><span class="bdot"></span>${Math.abs(daysBetween(due(r), TODAY))} days late</span>` : `<span class="badge warn"><span class="bdot"></span>${daysBetween(TODAY, due(r))} days left</span>` },
          { label: 'Status', key: 'status', render: r => status(r.status) }
        ], sortKey: 4, sortDir: -1,
        onRow: r => drawer({ title: esc(r.id) + ' · ' + esc(r.type), body: '', foot: ' ', onOpen: (d, close) => {
          const steps = ['Identity of requester verified', 'Records located in all systems', 'Reviewed by the Data Protection Officer', 'Response sent to requester'];
          const sd = (S().drSteps = S().drSteps || {}); const mine = sd[r.id] || (r.status === 'Completed' ? [0, 1, 2, 3] : r.status === 'In Progress' ? [0, 1] : []);
          d.querySelector('.modal-body').innerHTML = `<dl class="kv mb"><dt>Requested by</dt><dd>${esc(r.requester)} (${esc(r.rel)})</dd><dt>About</dt><dd>${esc(r.subject)}</dd><dt>Received</dt><dd>${fmtDate(r.received)}</dd><dt>Due by</dt><dd>${fmtDate(due(r))}</dd><dt>Status</dt><dd>${status(r.status)}</dd></dl>${r.note ? `<div class="callout info mb">${icon('note')}<span>${esc(r.note)}</span></div>` : ''}<h3 style="margin-bottom:6px">Steps</h3><div class="list">${steps.map((s, i) => `<label class="li" style="cursor:pointer"><input type="checkbox" data-st="${i}" ${mine.includes(i) ? 'checked' : ''}><div class="grow li-title">${esc(s)}</div></label>`).join('')}</div>${r.type.startsWith('Access') ? `<button class="btn mt" id="dr-pack">${icon('download', 'sm')} Generate data pack</button>` : ''}`;
          d.querySelector('.modal-foot').innerHTML = `<button class="btn" data-close>Close</button><span class="grow"></span>${r.status !== 'Completed' ? `<button class="btn primary" id="dr-done">${icon('check', 'sm')} Mark complete</button>` : ''}`;
          $$('[data-close]', d).forEach(b => b.onclick = close);
          $$('[data-st]', d).forEach(c => c.onchange = () => { sd[r.id] = $$('[data-st]', d).filter(x => x.checked).map(x => +x.dataset.st); const ed = (S().drEdits = S().drEdits || {}); if (r.status === 'Received') ed[r.id] = Object.assign({}, ed[r.id], { status: 'In Progress' }); State.save(); refresh(); });
          const pk = $('#dr-pack', d); if (pk) pk.onclick = () => { UI.download(r.id + '-data-pack.json', JSON.stringify({ request: r, generated: NOW, note: 'Sample data pack for the demo' }, null, 2), 'application/json'); toast('Data pack generated. Share it through a secure link that expires in 7 days.'); };
          const dn = $('#dr-done', d); if (dn) dn.onclick = () => { const ed = (S().drEdits = S().drEdits || {}); ed[r.id] = Object.assign({}, ed[r.id], { status: 'Completed' }); sd[r.id] = [0, 1, 2, 3]; if (r.requesterId) ['student', 'parent', 'teacher'].filter(x => App.roleName(x) === r.rel).forEach(x => Flow.push(x, { to: [r.requesterId], icon: 'shield', type: 'Privacy', title: `Your data request ${r.id} is complete`, link: 'policies' })); State.save(); audit('Completed data request', r.id + ' · ' + r.type); toast(r.id + ' completed. The requester has been informed.'); close(); refresh(); };
        } }) });
      kpis();
    }
  });

  /* ============================ Retention & deletion ============================ */
  Nav.register('retention', {
    title: 'Retention & Deletion',
    render(el) {
      function draw() {
        const done = S().retentionDone || {};
        const rows = DB.retention.map(r => Object.assign({}, r, { count: done[r.cat] ? 0 : r.count }));
        const dueN = rows.filter(r => r.count).length;
        el.innerHTML = pageHead('Retention & Deletion', 'How long each kind of data is kept, and what is due to be deleted.', `<button class="btn" data-go="audit-log">${icon('list', 'sm')} Deletion log</button>`) + `
          <div class="callout info mb">${icon('info')}<span>Personal data is deleted or anonymised once its purpose is over and its retention period has ended. Security and access logs are kept for at least one year. Periods shown are sample school policy.</span></div>
          <div class="kpi-row mb">${stat({ icon: 'database', tint: 'indigo', label: 'Data categories', value: rows.length })}${stat({ icon: 'trash', tint: dueN ? 'amber' : 'good', label: 'Due for deletion', value: dueN, sub: rows.reduce((a, r) => a + r.count, 0).toLocaleString('en-IN') + ' records' })}${stat({ icon: 'check-circle', tint: 'good', label: 'Deletion runs this year', value: 14 + Object.keys(done).length })}${stat({ icon: 'clock', tint: 'teal', label: 'Next scheduled run', value: '15 Dec', sub: 'Nightly at 01:00' })}</div>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>Data category</th><th>Kept for</th><th>Reason</th><th>Next review</th><th class="num">Due now</th><th></th></tr></thead><tbody>${rows.map(r => `<tr><td><div class="person"><span class="li-ic tint-indigo" style="width:32px;height:32px">${icon(r.icon, 'sm')}</span><b>${esc(r.cat)}</b></div></td><td>${esc(r.period)}</td><td><span class="badge">${esc(r.basis)}</span></td><td>${/^\d{4}/.test(r.next) ? fmtDate(r.next) : esc(r.next)}</td><td class="num">${r.count ? `<b style="color:var(--warn)">${r.count.toLocaleString('en-IN')}</b>` : '<span class="subtle">0</span>'}</td><td>${r.count ? `<button class="btn sm danger" data-del="${esc(r.cat)}">${icon('trash', 'sm')} Review & delete</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
        $$('[data-del]', el).forEach(b => b.onclick = () => { const r = rows.find(x => x.cat === b.dataset.del); UI.confirmBox('Delete ' + r.count.toLocaleString('en-IN') + ' records?', `<b>${esc(r.cat)}</b> past their retention period (${esc(r.period)}) will be permanently deleted. A deletion certificate is saved in the audit log.`, 'Delete records', () => { (S().retentionDone = S().retentionDone || {})[r.cat] = true; State.save(); audit('Deleted data (retention)', r.count + ' × ' + r.cat); toast(r.count.toLocaleString('en-IN') + ' records deleted. Deletion certificate saved.'); draw(); }, true); });
      }
      draw();
    }
  });

  /* ============================ Audit log ============================ */
  function auditRows() {
    const rnd = DB.seeded(4411);
    const pick = a => a[Math.floor(rnd() * a.length)];
    const actions = [['Signed in', 'Access'], ['Viewed student record', 'Records'], ['Updated marks', 'Records'], ['Exported gradebook', 'Export'], ['Downloaded report card', 'Export'], ['Changed consent', 'Privacy'], ['Granted parent access', 'Access'], ['Failed sign-in', 'Security'], ['Viewed safeguarding case', 'Privacy'], ['Marked attendance', 'Records'], ['Viewed fee record', 'Records'], ['Reset password', 'Security']];
    const users = [[DB.teacherById.T01.full, 'teacher'], [DB.teacherById.T02.full, 'teacher'], [DB.teacherById.T06.full, 'teacher'], [DB.admin.title + ' ' + DB.admin.name, 'admin'], ['Rajesh Sharma', 'parent'], ['Harish Iyer', 'parent'], ['Aarav Sharma', 'student'], ['Accounts Team', 'admin']];
    let t = new Date(NOW).getTime();
    const rows = [];
    for (let i = 0; i < 90; i++) {
      t -= Math.floor(rnd() * 55 + 3) * 60000;
      const u = pick(users); let a = pick(actions);
      if (u[1] === 'student' || u[1] === 'parent') a = pick([['Signed in', 'Access'], ['Downloaded report card', 'Export'], ['Changed consent', 'Privacy'], ['Viewed fee record', 'Records']]);
      const st = pick(DB.students.slice(0, 120));
      const iso = new Date(t - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      rows.push({ time: iso, user: u[0], role: u[1], action: a[0], cat: a[1], record: /Signed|Failed|Reset/.test(a[0]) ? 'Account' : st.name + ' (' + st.classId + ')', ip: '10.12.' + Math.floor(rnd() * 9) + '.•••', device: pick(['Chrome · Windows', 'DynPro app · Android', 'Safari · iPhone', 'Edge · School lab PC']) });
    }
    return (S().auditExtra || []).map(x => Object.assign({ cat: /consent|data|polic/i.test(x.action) ? 'Privacy' : 'Records' }, x)).concat(rows);
  }
  Nav.register('audit-log', {
    title: 'Audit Log',
    render(el) {
      const rows = auditRows();
      el.innerHTML = pageHead('Audit Log', 'Who viewed or changed what, and when.', `<button class="btn" id="al-exp">${icon('download', 'sm')} Export CSV</button>`) + `
        <div class="kpi-row mb">${stat({ icon: 'list', tint: 'indigo', label: 'Events (24 h)', value: '1,284' })}${stat({ icon: 'eye', tint: 'teal', label: 'Student record views', value: 342 })}${stat({ icon: 'download', tint: 'amber', label: 'Exports & downloads', value: 57 })}${stat({ icon: 'lock', tint: 'bad', label: 'Failed sign-ins', value: 11, sub: '2 accounts locked' })}</div>
        <div class="callout info mb">${icon('lock')}<span>Entries cannot be edited or deleted. Logs are kept for at least one year (DPDP Rules 2025).</span></div><div id="al-t"></div>`;
      UI.dataTable($('#al-t', el), { rows, pageSize: 15, placeholder: 'Search user, action or record…', text: r => r.user + ' ' + r.action + ' ' + r.record,
        filters: [{ label: 'Category', options: ['Access', 'Records', 'Export', 'Privacy', 'Security'], fn: (r, v) => r.cat === v }, { label: 'Role', options: [['teacher', 'Teacher'], ['admin', 'Administrator'], ['parent', 'Parent'], ['student', 'Student']], fn: (r, v) => r.role === v }],
        cols: [
          { label: 'Time', key: 'time', render: r => `<span class="mono" style="font-size:12.5px">${fmtDate(r.time, 'time')}</span>` },
          { label: 'User', key: 'user', render: r => `<div class="person">${avatar(r.user, 'sm')}<div><b>${esc(r.user)}</b><small>${App.roleName(r.role) || r.role}</small></div></div>` },
          { label: 'Action', key: 'action', render: r => `<span class="badge ${r.cat === 'Security' ? 'bad' : r.cat === 'Privacy' ? 'violet' : r.cat === 'Export' ? 'warn' : ''}">${esc(r.action)}</span>` },
          { label: 'Record', key: 'record' },
          { label: 'IP / device', sort: false, render: r => `<span class="subtle">${esc(r.ip)} · ${esc(r.device)}</span>` }
        ] });
      $('#al-exp', el).onclick = () => { UI.download('audit-log.csv', 'Time,User,Role,Action,Record,IP,Device\n' + rows.map(r => [r.time, r.user, r.role, r.action, r.record, r.ip, r.device].map(v => '"' + v + '"').join(',')).join('\n'), 'text/csv'); toast('Audit log exported'); };
    }
  });

  /* ============================ Incidents & breaches ============================ */
  const STEPS = [['detected', 'Detected'], ['contained', 'Contained'], ['certin', 'Reported to CERT-In (within 6 h)'], ['board', 'Data Protection Board informed'], ['users', 'Affected families informed'], ['rca', 'Root cause & fix recorded']];
  function incidents() { const ed = S().incidentEdits || {}; return clone(S().incidents || []).concat(clone(DB.incidentsSeed)).map(i => { const e = ed[i.id] || {}; return Object.assign(i, e, { steps: Object.assign({}, i.steps, e.steps || {}) }); }); }
  Nav.register('incidents', {
    title: 'Incidents & Breaches',
    render(el) {
      function draw() {
        const list = incidents();
        el.innerHTML = pageHead('Incidents & Breaches', 'Security incidents and personal-data breaches, with reporting steps.', `<button class="btn primary" id="in-new">${icon('plus', 'sm')} Log incident</button>`) + `
          <div class="kpi-row mb">${stat({ icon: 'alert', tint: 'bad', label: 'Open incidents', value: list.filter(i => i.status !== 'Closed').length })}${stat({ icon: 'check-circle', tint: 'good', label: 'Closed this year', value: list.filter(i => i.status === 'Closed').length })}${stat({ icon: 'users', tint: 'amber', label: 'Personal-data breaches', value: list.filter(i => i.personal).length })}${stat({ icon: 'clock', tint: 'teal', label: 'Average time to contain', value: '38 min' })}</div>
          <div class="callout warn mb">${icon('info')}<span><b>When something goes wrong:</b> contain it, report cyber incidents to CERT-In within 6 hours, and for personal-data breaches inform the Data Protection Board and the affected families without delay.</span></div>
          <div class="col" style="gap:14px">${list.map(i => `<div class="card"><div class="row" style="align-items:flex-start"><span class="li-ic tint-${i.status === 'Closed' ? 'good' : 'bad'}">${icon(i.status === 'Closed' ? 'check-circle' : 'alert')}</span><div class="grow"><div class="row wrap" style="gap:6px"><h3>${esc(i.title)}</h3>${status(i.status === 'Closed' ? 'Closed' : 'Open')}<span class="badge ${i.severity === 'High' ? 'bad' : i.severity === 'Medium' ? 'warn' : ''}">${esc(i.severity)} severity</span>${i.personal ? '<span class="badge violet">Personal data</span>' : ''}</div><div class="subtle">${esc(i.id)} · detected ${fmtDate(i.date, 'time')}${i.affected ? ' · ' + i.affected + ' affected' : ''}</div><p style="margin:8px 0 12px">${esc(i.summary)}</p>
            <div class="grid g3" style="gap:8px">${STEPS.map(([k, l]) => { const v = i.steps[k]; const doneS = v && v !== 'Pending'; return `<div class="mini-kpi" style="${doneS ? '' : 'border-style:dashed'}"><small>${esc(l)}</small>${doneS ? `<span style="color:${v === 'Not required' ? 'var(--text-3)' : 'var(--good)'}">${v === 'Not required' ? 'Not required' : '✓ ' + fmtDate(v, 'time')}</span>` : `<button class="btn sm" data-step="${i.id}|${k}" style="margin-top:4px">Mark done</button>`}</div>`; }).join('')}</div>
            ${i.status !== 'Closed' && STEPS.every(([k]) => i.steps[k] && i.steps[k] !== 'Pending') ? `<button class="btn primary sm mt" data-close-inc="${i.id}">${icon('check', 'sm')} Close incident</button>` : ''}</div></div></div>`).join('')}</div>`;
        $$('[data-step]', el).forEach(b => b.onclick = () => { const [id, k] = b.dataset.step.split('|'); const ed = (S().incidentEdits = S().incidentEdits || {}); ed[id] = ed[id] || {}; (ed[id].steps = ed[id].steps || {})[k] = NOW; State.save(); audit('Updated incident', id + ' · ' + STEPS.find(s => s[0] === k)[1]); toast('Step recorded'); draw(); });
        $$('[data-close-inc]', el).forEach(b => b.onclick = () => { const ed = (S().incidentEdits = S().incidentEdits || {}); ed[b.dataset.closeInc] = Object.assign(ed[b.dataset.closeInc] || {}, { status: 'Closed' }); State.save(); toast('Incident closed'); draw(); });
        $('#in-new', el).onclick = () => modal({ title: 'Log an incident', icon: 'alert', tint: 'bad', okText: 'Log incident', size: 'wide', body: `<div class="form-grid"><div class="field full"><label>What happened?</label><input class="input" name="title" placeholder="e.g. Marks spreadsheet emailed to the wrong group"></div><div class="field"><label>Severity</label><select class="select" name="sev">${opts(['High', 'Medium', 'Low'], 'Medium')}</select></div><div class="field"><label>Personal data involved?</label><select class="select" name="pd">${opts([['y', 'Yes'], ['n', 'No / not sure']])}</select></div><div class="field"><label>People affected (estimate)</label><input class="input" type="number" name="aff" value="0"></div><div class="field full"><label>Details</label><textarea class="textarea" name="sum" rows="3"></textarea></div></div><div class="callout warn">${icon('clock')}<span>The 6-hour CERT-In reporting clock starts now: report by <b>17:00 today</b>.</span></div>`,
          onOk: m => { const d = formData(m); if (!d.title) { toast('Describe the incident', 'bad'); return false; } const id = 'INC-00' + (8 + (S().incidents || []).length); (S().incidents = S().incidents || []).unshift({ id, title: d.title, date: NOW, severity: d.sev, personal: d.pd === 'y', affected: +d.aff || 0, status: 'Open', summary: d.sum || 'Details to be added.', steps: { detected: NOW, contained: 'Pending', certin: 'Pending', board: d.pd === 'y' ? 'Pending' : 'Not required', users: d.pd === 'y' ? 'Pending' : 'Not required', rca: 'Pending' } }); State.save(); audit('Logged incident', id + ' · ' + d.title); toast(id + ' logged. Response team notified.'); draw(); } });
      }
      draw();
    }
  });

  /* ============================ CBSE mandatory disclosure ============================ */
  Nav.register('disclosure', {
    title: 'Mandatory Disclosure',
    render(el) {
      function draw() {
        const ed = S().disclosureEdits || {};
        const st = i => ed[i[0]] || i[1];
        const all = DB.disclosure.flatMap(s => s.items); const pub = all.filter(i => st(i) === 'Published').length;
        el.innerHTML = pageHead('CBSE Mandatory Public Disclosure', 'Appendix IX of the CBSE Affiliation Bye-Laws: information every affiliated school must show prominently on its website.', `<button class="btn" id="md-prev">${icon('eye', 'sm')} Preview public page</button>`) + `
          <div class="card mb"><div class="row"><div class="grow"><b>${pub} of ${all.length} items published</b><div style="margin-top:8px">${bar(pub / all.length * 100, 'var(--teal)')}</div></div><div class="row" style="gap:6px">${status('Published')}<b>${pub}</b>${status('Expiring')}<b>${all.filter(i => st(i) === 'Expiring').length}</b>${status('Missing')}<b>${all.filter(i => st(i) === 'Missing').length}</b></div></div></div>
          <div class="grid g2">${DB.disclosure.map(s => `<div class="card"><div class="card-head"><h3>${esc(s.sec)}</h3></div><div class="list">${s.items.map(i => `<div class="li"><span class="li-ic tint-${st(i) === 'Published' ? 'good' : st(i) === 'Expiring' ? 'amber' : 'bad'}">${icon(st(i) === 'Published' ? 'check' : 'file', 'sm')}</span><div class="grow"><div class="li-title">${esc(i[0])}</div>${st(i) === 'Expiring' && i[2] ? `<div class="li-sub">Expires ${fmtDate(i[2])}</div>` : ''}</div>${status(st(i))}${st(i) !== 'Published' ? `<button class="btn sm" data-up="${esc(i[0])}">${icon('upload', 'sm')} ${st(i) === 'Expiring' ? 'Renew' : 'Upload'}</button>` : ''}</div>`).join('')}</div></div>`).join('')}</div>`;
        $$('[data-up]', el).forEach(b => b.onclick = () => { (S().disclosureEdits = S().disclosureEdits || {})[b.dataset.up] = 'Published'; State.save(); audit('Published disclosure document', b.dataset.up); toast('Document uploaded and published on the school website (demo)'); draw(); });
        $('#md-prev', el).onclick = () => modal({ title: 'Mandatory Public Disclosure · ' + esc(DB.school.name), icon: 'landmark', size: 'wide', foot: '<button class="btn primary" data-close>Close</button>', body: `<p class="subtle" style="margin-top:0">${esc(DB.school.affiliation)} · ${esc(DB.school.address)}</p>${DB.disclosure.map(s => `<h3 style="margin:14px 0 6px">${esc(s.sec)}</h3><div class="table-wrap"><table class="tbl"><tbody>${s.items.map(i => `<tr><td>${esc(i[0])}</td><td style="text-align:right">${st(i) === 'Missing' ? '<span class="subtle">Not yet available</span>' : `<button class="link">${icon('file', 'sm')} View document</button>`}</td></tr>`).join('')}</tbody></table></div>`).join('')}` });
      }
      draw();
    }
  });

  window.Compliance = { consentRegister, dataRequests, incidents, retention: () => DB.retention.map(r => Object.assign({}, r, { count: (S().retentionDone || {})[r.cat] ? 0 : r.count })), privacyTab, dashBanner, onStart, policyModal, pending, consentPrompt };
})();
