/* =========================================================================
   Live class chat, shown beside a whiteboard while it is live.
   Students type a doubt or record it with the microphone (up to 30 seconds)
   and raise a hand. The teacher replies, lowers hands and can pause the chat.
   Everything is kept in state.liveRooms[boardId], so a teacher window and a
   student window in the same browser see each other's messages at once.
   Live two-way audio needs a server and is not part of this POC.
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, avatar, toast } = UI;
  const S = () => State.get();
  const MAX_SECS = 30, MAX_VOICE = 6, MAX_TEXT = 500; // recordings share the browser's small storage, so only the latest are kept
  const clock = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return p(d.getHours()) + ':' + p(d.getMinutes()); };
  const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

  // The sample board is already live when the demo opens, so its chat starts with a few messages
  function sample(b) {
    if (b.id !== 'WB1') return [];
    const kid = App.classStudents(b.classId).find(s => s.id !== DB.demo.aarav), t = DB.teacherById[b.owner];
    return [
      { id: 'LM1', from: t.id, name: t.full, at: '10:20', text: 'Good morning! Type your doubts here, or record them with the microphone.' },
      { id: 'LM2', from: kid.id, name: kid.name, at: '10:22', text: 'Ma\'am, why does −3 become +3 on the other side?' },
      { id: 'LM3', from: t.id, name: t.full, at: '10:23', text: 'Good question. We add 3 to both sides, so the −3 on the left cancels and the right side becomes 7 + 3.' }
    ];
  }
  function room(b) { const r = S().liveRooms = S().liveRooms || {}; return r[b.id] = r[b.id] || { msgs: sample(b), hands: {}, paused: false }; }
  function start(b) { (S().liveRooms = S().liveRooms || {})[b.id] = { msgs: [], hands: {}, paused: false }; }
  const hands = b => Object.keys(room(b).hands);
  function setHand(b, sid, up) { const h = room(b).hands; if (up) h[sid] = true; else delete h[sid]; State.save(); }

  // Saves the message, or takes it back when the browser has no room left
  function post(b, me, o) {
    const r = room(b), before = r.msgs;
    let voice = 0;
    r.msgs = before.concat(Object.assign({ id: UI.uid('LM'), from: me.id, name: me.name, at: clock() }, o)).reverse()
      .map(m => m.audio && ++voice > MAX_VOICE ? Object.assign({}, m, { audio: null }) : m).reverse();
    if (State.save()) return true;
    r.msgs = before; toast('Not sent: this browser has no storage left', 'bad'); return false;
  }

  /* host: element to fill. o: { board, me: { id, name }, teacher: true for the board's owner } */
  function mount(host, o) {
    const b = o.board, me = o.me;
    let rec = null, stream = null, tick = null, secs = 0, clip = null, player = null, playing = null, closed = false, asking = false;
    host.innerHTML = `<div class="card pad0 live-chat">
      <div class="chat-head"><span class="grow"><b>Class chat</b><span class="subtle" style="display:block">${o.teacher ? 'Doubts from ' + esc(b.classId) : 'Your teacher and class can see this'}</span></span>${o.teacher ? `<button class="btn sm" id="lc-pause"></button>` : ''}</div>
      <div class="chat-msgs" id="lc-msgs" role="log" aria-label="Class chat"></div>
      <div id="lc-foot"></div></div>`;
    const box = $('#lc-msgs', host), foot = $('#lc-foot', host);

    function drawMsgs() {
      const r = room(b), atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
      box.innerHTML = r.msgs.map(m => `<div class="msg ${m.from === me.id ? 'me' : ''}">${m.from === me.id ? '' : `<b class="lc-name">${esc(m.name)}${m.from === b.owner ? ' · Teacher' : ''}</b>`}${m.secs ? (m.audio
        ? `<button class="btn sm lc-play" data-play="${esc(m.id)}">${icon(playing === m.id ? 'stop' : 'play', 'sm')} ${playing === m.id ? 'Stop' : 'Play voice doubt'} · ${mmss(m.secs)}</button>`
        : `<span class="subtle">Voice doubt · ${mmss(m.secs)} · no longer available</span>`) : esc(m.text)}<small>${esc(m.at)}</small></div>`).join('') || `<p class="subtle" style="text-align:center;margin:auto">No messages yet.${o.teacher ? '' : ' Ask the first doubt.'}</p>`;
      if (atEnd) box.scrollTop = box.scrollHeight;
      $$('[data-play]', box).forEach(x => x.onclick = () => { const m = room(b).msgs.find(y => y.id === x.dataset.play); if (playing === m.id) stopPlay(); else play(m.audio, m.id); });
    }
    function stopPlay() { if (player) { player.pause(); player = null; } playing = null; if (!closed) { drawMsgs(); drawPreview(); } }
    function play(src, id) {
      stopPlay(); const p = player = new Audio(src); playing = id; drawMsgs(); drawPreview();
      p.onended = () => { if (player === p) stopPlay(); };
      p.play().catch(() => { if (player !== p) return; stopPlay(); toast('This recording cannot be played', 'bad'); });
    }
    function drawPreview() { const x = $('#lc-hear', foot); if (x) x.innerHTML = `${icon(playing === 'clip' ? 'stop' : 'play', 'sm')} ${playing === 'clip' ? 'Stop' : 'Listen'} · ${mmss(clip.secs)}`; }

    /* ---------- the row at the bottom: type, recording, or check the recording ---------- */
    function drawFoot() {
      const paused = room(b).paused;
      if (o.teacher) { const p = $('#lc-pause', host); p.textContent = paused ? 'Resume chat' : 'Pause chat'; }
      if (paused && !o.teacher) { foot.innerHTML = `<div class="chat-input subtle">${icon('lock', 'sm')} Your teacher has paused the chat. You can still raise your hand.</div>`; return; }
      if (rec) {
        foot.innerHTML = `<div class="chat-input"><span class="lc-rec grow" role="status"><i></i>Recording <b id="lc-secs">${mmss(secs)}</b> / ${mmss(MAX_SECS)}</span><button class="btn sm" id="lc-cancel">Cancel</button><button class="btn sm primary" id="lc-stop">${icon('stop', 'sm')} Stop</button></div>`;
        $('#lc-cancel', foot).onclick = () => { release(); drawFoot(); };
        $('#lc-stop', foot).onclick = () => rec && rec.state !== 'inactive' && rec.stop();
        return;
      }
      if (clip) {
        foot.innerHTML = `<div class="chat-input"><button class="btn sm grow" id="lc-hear"></button><button class="btn sm ghost" id="lc-drop">${icon('trash', 'sm')} Delete</button><button class="btn sm primary" id="lc-send">${icon('send', 'sm')} Send</button></div>`;
        drawPreview();
        $('#lc-hear', foot).onclick = () => playing === 'clip' ? stopPlay() : play(clip.audio, 'clip');
        $('#lc-drop', foot).onclick = () => { stopPlay(); clip = null; drawFoot(); };
        $('#lc-send', foot).onclick = () => { stopPlay(); if (post(b, me, clip)) { clip = null; drawFoot(); sent(); } };
        return;
      }
      foot.innerHTML = `<div class="chat-input"><input class="input" id="lc-in" maxlength="${MAX_TEXT}" placeholder="${o.teacher ? 'Reply to the class…' : 'Type your doubt…'}" aria-label="${o.teacher ? 'Reply to the class' : 'Type your doubt'}" autocomplete="off">${o.teacher ? '' : `<button class="icon-btn lc-mic" id="lc-mic" title="Record your doubt" aria-label="Record your doubt">${icon('mic')}</button>`}<button class="icon-btn lc-go" id="lc-send" title="Send" aria-label="Send">${icon('send')}</button></div>`;
      const inp = $('#lc-in', foot), send = () => { const v = inp.value.trim(); if (v && post(b, me, { text: v })) { inp.value = ''; sent(); } inp.focus(); };
      $('#lc-send', foot).onclick = send;
      inp.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) send(); };
      const mic = $('#lc-mic', foot); if (mic) mic.onclick = record;
    }
    function sent() { drawMsgs(); box.scrollTop = box.scrollHeight; }

    /* ---------- microphone ---------- */
    function release() { // stops the microphone without keeping anything
      clearInterval(tick); if (rec) { rec.onstop = rec.ondataavailable = null; if (rec.state !== 'inactive') rec.stop(); rec = null; }
      if (stream) stream.getTracks().forEach(t => t.stop()); stream = null;
    }
    async function record() {
      if (asking || rec) return;
      if (!navigator.mediaDevices || !window.MediaRecorder) { toast('This browser cannot record sound. Please type your doubt.', 'bad'); return; }
      asking = true; stopPlay();
      let s; try { s = await navigator.mediaDevices.getUserMedia({ audio: true }); }
      catch (e) { if (!closed) toast(e.name === 'NotAllowedError' ? 'Microphone is blocked. Allow it in the browser\'s address bar, or type your doubt.' : 'No working microphone was found. Please type your doubt.', 'bad'); return; }
      finally { asking = false; }
      if (closed || room(b).paused) { s.getTracks().forEach(t => t.stop()); return; } // left the page, or the chat was paused, while the browser asked
      stream = s; secs = 0; const parts = [], began = Date.now(), r = rec = new MediaRecorder(s, { audioBitsPerSecond: 16000 });
      r.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
      r.onstop = () => {
        const len = Math.max(1, Math.min(MAX_SECS, Math.round((Date.now() - began) / 1000))), f = new FileReader(); release();
        f.onload = () => { if (closed) return; clip = { audio: f.result, secs: len }; drawFoot(); };
        f.readAsDataURL(new Blob(parts, { type: r.mimeType }));
      };
      r.start(); drawFoot();
      tick = setInterval(() => { secs = Math.floor((Date.now() - began) / 1000); const x = $('#lc-secs', foot); if (x) x.textContent = mmss(Math.min(secs, MAX_SECS)); if (secs >= MAX_SECS && r.state !== 'inactive') r.stop(); }, 250);
    }

    if (o.teacher) $('#lc-pause', host).onclick = () => { const r = room(b); r.paused = !r.paused; State.save(); drawFoot(); toast(r.paused ? 'Chat paused. Students cannot send messages.' : 'Chat is open again', 'info'); };
    drawMsgs(); drawFoot(); box.scrollTop = box.scrollHeight;
    let count = room(b).msgs.length, paused = room(b).paused;
    return {
      // Called when another window has saved something. Leaves a half-typed message alone.
      refresh() {
        const r = room(b), last = r.msgs[r.msgs.length - 1];
        if (r.msgs.length > count && last.from !== me.id && (o.teacher || last.from === b.owner)) toast(last.name + (last.secs ? ' sent a voice doubt' : o.teacher ? ' asked a doubt' : ' replied'), 'info');
        count = r.msgs.length; drawMsgs();
        if (r.paused !== paused) { paused = r.paused; if (paused && !o.teacher) { release(); if (playing === 'clip') stopPlay(); clip = null; } drawFoot(); }
      },
      destroy() { closed = true; release(); if (player) player.pause(); player = null; }
    };
  }

  window.LiveChat = { start, hands, setHand, mount };
})();
