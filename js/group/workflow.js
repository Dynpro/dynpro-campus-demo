/* =========================================================================
   Approval rules set by head office: who approves each kind of request, in
   what order, above what limit and how fast. No DOM code lives here.
   The rules are the ones Knowledge Park's approval inbox already runs on
   (settings.approvals), so a change applies to its requests at once.
   The other campuses do not keep these requests in the app yet.
   ========================================================================= */
(function () {
  'use strict';
  const { MAIN, TODAY } = SIS, X = ERPDB, H = GroupAdmin, C = ERPConnect, D = () => ERP.db(), S = () => State.get();
  const need = (ok, m) => { if (!ok) throw new SIS.SisError(m || 'You do not have permission to do this.'); }, act = fn => SIS.tx(() => { need(H.isHead()); return fn(); }), whole = (n, min) => Number.isInteger(n) && n >= min;
  // principal: the Principal has a page for these requests. unit: what the limits count. dated: we know when it was asked, so it can be late.
  const TYPES = {
    'Purchase order': { icon: 'package', about: 'Orders to suppliers, with GST', principal: true, unit: '₹', head: 'limit', dated: true },
    'Fee concession': { icon: 'heart', about: 'Discounts on fees', unit: '%', head: 'caps', dated: true },
    Refund: { icon: 'wallet', about: 'Money returned to parents', unit: '₹', head: 'limit', dated: true },
    'Staff leave': { icon: 'calendar', about: 'Leave for all staff', principal: true, unit: 'days', dated: true },
    'Transport change': { icon: 'bus', about: 'New route, stop or cancellation', dated: true },
    'Gate pass': { icon: 'logout', about: 'Hostel students going out' }, 'Early pick-up': { icon: 'user', about: 'Students leaving before the last bell' }, 'Facility booking': { icon: 'pin', about: 'Halls, laboratories and grounds' }
  };
  const DAYS = 3, DESKS = [['admin', 'Campus Admin']].concat(Object.keys(X.DESKS).map(k => [k, X.DESKS[k].name])), row = type => { const r = D().settings.approvals.find(a => a.type === type); need(r && TYPES[type], 'Choose a kind of request.'); return r; };
  const headLimit = type => type === 'Purchase order' ? H.poLimit() : type === 'Refund' ? H.refundLimit() : null;
  function rule(type) { const r = row(type), t = TYPES[type]; return Object.assign({ type, desks: r.steps.filter(s => s !== 'principal'), byPrincipal: r.steps.includes('principal'), limit: r.limit || 0, headLimit: headLimit(type), days: t.dated ? r.days || DAYS : null, locked: !!r.locked, changed: r.changed || null }, t, { principal: !!t.principal }); }
  const rules = () => Object.keys(TYPES).map(rule);
  // The people a request of this size goes through
  function path(type, size) {
    if (type === 'Fee concession' && size > H.capOf(MAIN)) return ['head'];
    const l = ERP.chain(type, size), h = headLimit(type); return h != null && size > h && (type === 'Refund' || l.includes('principal')) ? l.concat('head') : l;
  }
  function check(type, d) {
    const t = TYPES[type]; need(t, 'Choose a kind of request.'); const desks = (d.desks || []).filter(Boolean);
    need(desks.length, 'Choose at least one desk.'); need(desks.every(k => DESKS.some(x => x[0] === k)), 'Choose a desk from the list.'); need(new Set(desks).size === desks.length, 'Each desk can approve only once.');
    if (d.byPrincipal) { need(t.principal, 'The Principal does not handle these requests.'); need(whole(d.limit, 0), 'Enter the Principal’s limit, or 0 for every request.'); }
    if (type === 'Purchase order') { need(whole(d.headLimit, 1), 'Enter the head-office limit in rupees.'); need(d.byPrincipal, 'Large orders reach head office through the Principal, so the Principal must stay in this rule.'); need(d.limit <= d.headLimit, 'The Principal’s limit cannot be above the head-office limit.'); }
    if (type === 'Refund') need(d.headLimit == null || whole(d.headLimit, 0), 'Enter the head-office limit in rupees, or leave it empty.');
    if (t.dated) need(whole(d.days, 1) && d.days <= 30, 'Enter a time limit from 1 to 30 days.');
    if (type === 'Fee concession') Object.values(d.caps || {}).forEach(n => need(whole(n, 0) && n <= 100, 'Enter a discount limit from 0 to 100.'));
    return desks;
  }
  const words = type => { const r = rule(type); return r.desks.map(C.DESK_NAME).concat(r.byPrincipal ? 'Principal above ' + r.limit : [], r.headLimit != null ? 'Head office above ' + r.headLimit : []).join(' → '); };
  function save(type, d) {
    return act(() => {
      const desks = check(type, d), r = row(type), old = words(type), open = C.approvalItems().filter(i => i.type === type && i.done);
      r.steps = desks.concat(d.byPrincipal ? 'principal' : []); if (d.byPrincipal) r.limit = d.limit; if (TYPES[type].dated) r.days = d.days; r.locked = !!d.locked; r.changed = { at: TODAY, by: S().session.userId };
      if (type === 'Purchase order' && d.headLimit !== H.poLimit()) H.setPoLimit(d.headLimit); if (type === 'Refund') H.setRefundLimit(d.headLimit);
      if (type === 'Fee concession') Object.entries(d.caps || {}).forEach(([sid, n]) => { if (H.feePlan(sid).cap !== n) H.setCap(sid, n); });
      // A request keeps the approvals it already has, and waits at the first desk of the new order that has not approved it
      open.filter(i => !H.isForwarded(i.key.slice(3))).forEach(i => { const had = i.steps.slice(0, i.done); let n = 0; while (n < r.steps.length - 1 && had.includes(r.steps[n])) n++; if (n) D().approvalSteps[i.key] = n; else delete D().approvalSteps[i.key]; });
      SIS.audit('Changed approval rule', type, { old, now: words(type) }); return rule(type);
    });
  }
  function saveSenior(textList) { return act(() => { const l = [...new Set(String(textList || '').split(',').map(x => x.trim()).filter(Boolean))]; need(l.length, 'Enter at least one post.'); const old = H.seniorPosts().join(', '); H.start().senior = l; SIS.audit('Changed senior posts', 'Hiring approved by head office', { old, now: l.join(', ') }); }); }
  // Every request waiting at Knowledge Park, and where it is
  function progress() { if (!H.campuses().some(c => c.id === MAIN)) return []; return C.approvalItems().map(i => { const r = rule(i.type), age = r.dated && i.date ? Math.max(0, ERP.days(i.date, TODAY)) : null; const steps = i.type === 'Purchase order' && i.steps[i.steps.length - 1] === 'principal' && i.amount > H.poLimit() ? i.steps.concat('head') : i.steps; return Object.assign({}, i, { steps, age, late: age != null && age > r.days, allowed: r.days }); }).sort((a, b) => b.late - a.late || (b.age || 0) - (a.age || 0)); }
  const late = () => progress().filter(i => i.late && i.desk !== 'head');
  window.GroupWorkflow = { TYPES, DESKS, rule, rules, path, save, saveSenior, progress, late };
})();
