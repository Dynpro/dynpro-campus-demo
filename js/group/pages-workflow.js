/* =========================================================================
   Group Admin screen: Approval Rules. Rules live in js/group/workflow.js.
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, fmtDate, inr, stat, modal, formData, pageHead, tabs } = UI, { act, table, field, input, select, where, csv } = SISUI, H = GroupAdmin, W = GroupWorkflow;
  const name = ERPConnect.DESK_NAME, badge = (tone, t) => `<span class="badge ${tone}">${esc(t)}</span>`, redo = () => Nav.route(), int = v => v === '' ? NaN : +v, orNone = v => v === '' ? null : +v;
  const size = (n, unit) => unit === '₹' ? inr(n) : unit === '%' ? n + '%' : n + (n === 1 ? ' day' : ' days'), arrow = icon('chevron-right', 'sm');
  const chips = l => `<div class="row wrap" style="gap:6px">${l.join(arrow)}</div>`, on = (el, key, fn) => $$(`[data-${key}]`, el).forEach(b => { b.onclick = () => fn(b.dataset[key]); });
  const route = r => chips(r.desks.map(d => badge('', name(d))).concat(r.byPrincipal ? badge('info', 'Principal' + (r.limit ? ' above ' + size(r.limit, r.unit) : '')) : [], r.headLimit != null ? badge('violet', 'Head office above ' + size(r.headLimit, r.unit)) : []))
    + (r.head === 'caps' ? `<div class="subtle" style="margin-top:6px">Straight to head office above ${SIS.all('schools', s => s.status === 'Active').map(s => `${H.feePlan(s.id).cap}% (${esc(s.code)})`).join(', ')}</div>` : '');
  function edit(type) {
    const r = W.rule(type), unit = r.unit === '₹' ? '₹' : r.unit, slots = Math.max(3, r.desks.length), schools = SIS.all('schools', s => s.status === 'Active');
    const read = m => { const f = formData(m); return { desks: Array.from({ length: slots }, (_, i) => f['d' + i]), byPrincipal: f.byPrincipal === 'yes', limit: f.limit == null ? 0 : int(f.limit), headLimit: f.headLimit == null ? null : orNone(f.headLimit), days: f.days == null ? null : int(f.days), locked: f.locked.length > 0, caps: r.head === 'caps' ? Object.fromEntries(schools.map(s => [s.id, int(f['cap' + s.id])])) : undefined }; };
    modal({ title: esc(type), icon: r.icon, size: 'wide', body: `<div class="form-grid">${Array.from({ length: slots }, (_, i) => field('Step ' + (i + 1), select('d' + i, [['', i ? 'No one' : 'Choose a desk']].concat(W.DESKS), r.desks[i] || ''))).join('')}
      ${r.principal ? field('Then the Principal', type === 'Purchase order' ? '<input type="hidden" name="byPrincipal" value="yes"><p class="muted" style="margin:8px 0">Always part of this rule</p>' : select('byPrincipal', [['yes', 'Yes, above the limit'], ['no', 'No']], r.byPrincipal ? 'yes' : 'no')) + field(`Principal’s limit (${unit}), 0 for all`, input('limit', r.limit, 'type="number" min="0"')) : ''}
      ${r.head === 'limit' ? field(`Head office approves above (₹)${type === 'Refund' ? ', empty for never' : ''}`, input('headLimit', r.headLimit, 'type="number" min="0"')) : ''}${r.head === 'caps' ? schools.map(s => field(`${esc(s.code)}: head office above (%)`, input('cap' + s.id, H.feePlan(s.id).cap, 'type="number" min="0" max="100"'))).join('') : ''}
      ${r.dated ? field('Days to decide', input('days', r.days, 'type="number" min="1" max="30"')) : ''}</div><label class="row mt" style="gap:8px"><input type="checkbox" name="locked" value="yes" ${r.locked ? 'checked' : ''}> Only head office can change this rule</label><p class="subtle mt">Requests already waiting keep the approvals they have.</p>`,
      onOk: m => act(() => W.save(type, read(m)), 'Rule saved', redo) });
  }
  let tab = 'rules';
  Nav.register('ga-workflow', { title: 'Approval Rules', render(el, param) {
    const rules = W.rules(), all = W.progress(), late = all.filter(i => i.late), head = all.filter(i => i.desk === 'head').length; if (param === 'progress' || param === 'rules') tab = param;
    el.innerHTML = pageHead('Approval Rules', 'Who approves what, in which order and how fast', `<button class="btn" data-go="ga-approvals">${icon('inbox', 'sm')} My approvals</button>`)
      + `<div class="kpi-row mb">${stat({ icon: 'clipboard', tint: 'indigo', label: 'Requests in progress', value: all.length })}${stat({ icon: 'clock', tint: 'bad', label: 'Waiting too long', value: late.length })}${stat({ icon: 'landmark', tint: 'amber', label: 'Waiting for head office', value: head })}${stat({ icon: 'lock', tint: 'teal', label: 'Rules only you can change', value: rules.filter(r => r.locked).length + ' of ' + rules.length })}</div><div id="wf-t" class="mb"></div><div id="wf-b"></div>`;
    const draw = t => {
      tab = t; const b = $('#wf-b', el);
      if (t === 'progress') {
        b.innerHTML = table(['Request', 'Approval path', 'Waiting for', 'Time', ''], all.map((i, n) => [`<b>${esc(i.title)}</b><div class="subtle">${esc(i.type)}${i.amount ? ' · ' + inr(i.amount) : ''}</div>`, chips(i.steps.map((s, k) => badge(k < i.done ? 'good' : k === i.done ? 'warn' : '', (k < i.done ? '✓ ' : '') + name(s)))), esc(name(i.desk)), i.age == null ? '—' : i.late ? badge('bad', `${size(i.age)} (limit ${i.allowed})`) : size(i.age), i.desk === 'head' ? '<button class="btn sm primary" data-go="ga-approvals">Decide</button>' : i.late ? `<button class="btn sm" data-ask="${n}">Send task</button>` : '']), 'Nothing is waiting at Knowledge Park') + '<p class="subtle mt">These are Knowledge Park’s live requests. The other campuses do not keep these requests in the app yet.</p>';
        on(b, 'ask', n => { const i = all[+n]; SISUI.headCompose({ kind: 'Task', to: ['principal', 'office'], campuses: [SIS.MAIN], title: 'Decide: ' + i.title, body: `This ${i.type.toLowerCase()} has waited ${size(i.age)} with ${name(i.desk)}. The limit is ${size(i.allowed)}.\n\nPlease decide it.` }); });
        return;
      }
      b.innerHTML = table(['Request', 'Who approves, in order', 'Days to decide', 'Who can change it', ''], rules.map(r => [`<div class="row" style="gap:10px"><span class="li-ic tint-indigo">${icon(r.icon, 'sm')}</span><div><b>${esc(r.type)}</b><div class="subtle">${esc(r.about)}</div></div></div>`, route(r), r.days || '—', (r.locked ? 'Head office only' : 'Head office and campus') + (r.changed ? `<div class="subtle">Changed ${fmtDate(r.changed.at, 'short')} by ${esc(SIS.userName(r.changed.by))}</div>` : ''), `<button class="btn sm" data-ed="${esc(r.type)}">${icon('edit', 'sm')} Edit</button>`])
        .concat([['<b>Senior hiring</b><div class="subtle">' + esc(H.seniorPosts().join(', ')) + '</div>', chips([badge('', 'Campus HR or Principal'), badge('violet', 'Head office')]), '—', 'Head office only', `<button class="btn sm" id="wf-s">${icon('edit', 'sm')} Edit</button>`], ['<b>Budget increase</b><div class="subtle">More than the yearly budget</div>', chips([badge('info', 'Principal'), badge('violet', 'Head office')]), '—', 'Fixed', '']]))
        + `<div class="card mt"><h3 style="margin-bottom:12px">Test a rule</h3><div class="row wrap" style="gap:12px;align-items:flex-end">${field('Request', select('type', rules.map(r => r.type), 'Purchase order'))}<div id="wf-n"></div></div><div id="wf-p" aria-live="polite"></div></div><p class="subtle mt">The rules apply to Knowledge Park’s requests at once. The other campuses do not keep these requests in the app yet.</p>`;
      const type = $('[name=type]', b), show = () => { const n = $('[name=size]', b); $('#wf-p', b).innerHTML = '<p class="subtle" style="margin:12px 0 6px">It goes to</p>' + chips(W.path(type.value, n ? +n.value || 0 : 0).map((s, i) => badge(s === 'head' ? 'violet' : s === 'principal' ? 'info' : '', (i + 1) + '. ' + name(s)))); };
      const pick = () => { const u = W.TYPES[type.value].unit; $('#wf-n', b).innerHTML = u ? field(u === '₹' ? 'Amount (₹)' : u === '%' ? 'Discount (%)' : 'Days', input('size', u === '₹' ? 60000 : u === '%' ? 20 : 5, 'type="number" min="0"')) : ''; if (u) $('[name=size]', b).oninput = show; show(); };
      type.onchange = pick; pick(); on(b, 'ed', edit);
      $('#wf-s', b).onclick = () => modal({ title: 'Senior posts', icon: 'user', body: field('Posts that need head office, separated by commas', input('posts', H.seniorPosts().join(', '))), onOk: m => act(() => W.saveSenior(formData(m).posts), 'Senior posts saved', redo) });
    };
    tabs($('#wf-t', el), [{ id: 'rules', label: 'Rules' }, { id: 'progress', label: 'In progress', count: all.length }], tab, draw); draw(tab);
  } });
})();
