(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hearts = n => '♥'.repeat(n);
  const other = p => (p === 'a' ? 'b' : 'a');

  // ---------- icons (Lucide, ISC licence) ----------
  const CAT = { home: { color: 'var(--c-home)', hex: '#4FC3F7', icon: 'Brush' }, kid: { color: 'var(--c-kid)', hex: '#FFC145', icon: 'Baby' }, date: { color: 'var(--c-date)', hex: '#F26BA6', icon: 'Heart' } };
  const TITLE_ICON = {
    'Dishes': 'Utensils', 'Groceries': 'ShoppingCart', 'Bins out': 'Trash2', 'Laundry': 'Shirt', 'Coffee run': 'Coffee', 'Pick me up': 'Car',
    'Bath time': 'Bath', 'Playground run': 'FerrisWheel', 'Bedtime story': 'BookOpen', 'Morning shift': 'Sun', 'Kid lunch': 'Sandwich',
    'Date night': 'Wine', 'Christmas lights': 'Sparkles', 'Noodle night': 'Soup', 'Movie night': 'Clapperboard', 'Surprise me': 'Gift',
  };
  const iconOf = q => TITLE_ICON[q.title] || CAT[q.cat].icon;
  function glyph(name, size = 20, sw = 2.5) {
    if (!window.lucide) return '';
    const el = lucide.createElement(lucide.icons[name] || lucide.icons.MapPin);
    el.setAttribute('width', size); el.setAttribute('height', size); el.setAttribute('stroke-width', sw);
    return el.outerHTML;
  }
  function glyphInner(name) {
    if (!window.lucide) return '';
    return lucide.createElement(lucide.icons[name] || lucide.icons.MapPin).innerHTML;
  }
  const blip = (q, size = 36, pulse = false) =>
    `<span class="blip${pulse ? ' pulse' : ''}" style="--c:${CAT[q.cat].color};width:${size}px;height:${size}px">${glyph(iconOf(q), Math.round(size * 0.5))}</span>`;
  // same badge drawn inside the home-map SVG
  function svgBlip(q, cx, cy, pulse) {
    const c = CAT[q.cat].hex, r = 18;
    return `<g class="map-blip">${pulse ? `<circle class="ring" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${c}" stroke-width="3"/>` : ''}
      <circle cx="${cx}" cy="${cy + 2}" r="${r + 1}" fill="rgba(0,0,0,.35)"/>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}" stroke="#0E1226" stroke-width="3"/>
      <svg x="${cx - 11}" y="${cy - 11}" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round">${glyphInner(iconOf(q))}</svg></g>`;
  }

  let state = Store.load();
  let me = localStorage.getItem('home-quests-me');
  let seen = snapshot(state);

  // Placeholder floor plan. Swap for the real rooms later.
  const ROOMS = [
    { id: 'kitchen', label: 'KITCHEN', x: 20, y: 20, w: 170, h: 130 },
    { id: 'living', label: 'LIVING', x: 200, y: 20, w: 180, h: 200 },
    { id: 'laundry', label: 'LAUNDRY', x: 20, y: 160, w: 80, h: 60 },
    { id: 'bath', label: 'BATH', x: 110, y: 160, w: 80, h: 60 },
    { id: 'kid', label: "KID'S ROOM", x: 20, y: 230, w: 170, h: 130 },
    { id: 'bedroom', label: 'BEDROOM', x: 200, y: 230, w: 180, h: 130 },
    { id: 'door', label: 'FRONT DOOR', x: 20, y: 370, w: 120, h: 70 },
    { id: 'yard', label: 'YARD', x: 150, y: 370, w: 230, h: 130 },
  ];
  const roomName = id => (ROOMS.find(r => r.id === id) || {}).label || 'Home';

  const TEMPLATES = {
    home: [['Dishes', 'kitchen'], ['Groceries', null], ['Bins out', 'yard'], ['Laundry', 'laundry'], ['Coffee run', null], ['Pick me up', null]],
    kid: [['Bath time', 'bath'], ['Playground run', null], ['Bedtime story', 'kid'], ['Morning shift', null], ['Kid lunch', 'kitchen']],
    date: [['Date night', null], ['Christmas lights', null], ['Noodle night', null], ['Movie night', 'living'], ['Surprise me', null]],
  };
  const WHEN = { now: 'Now-ish', today: 'Today', week: 'This week' };

  // ---------- boot (runs at the end, after everything below is defined) ----------
  function whoScreen() {
    $('#nameA').value = state.players.a.name; $('#nameB').value = state.players.b.name;
    const sync = () => {
      const a = $('#nameA').value.trim(), b = $('#nameB').value.trim();
      $('#btnA').textContent = a || 'Player 1'; $('#avA').textContent = (a[0] || '1').toUpperCase();
      $('#btnB').textContent = b || 'Player 2'; $('#avB').textContent = (b[0] || '2').toUpperCase();
    };
    $('#nameA').oninput = $('#nameB').oninput = sync; sync();
    $('#who').classList.remove('hidden');
  }
  $$('.who-btn').forEach(b => b.onclick = () => {
    const a = $('#nameA').value.trim(), bn = $('#nameB').value.trim();
    if (!a || !bn) { (a ? $('#nameB') : $('#nameA')).focus(); return; }
    state.players.a.name = a; state.players.b.name = bn; Store.save(state);
    me = b.dataset.me; localStorage.setItem('home-quests-me', me); $('#who').classList.add('hidden'); start();
  });
  $('#switchMe').onclick = () => { localStorage.removeItem('home-quests-me'); location.reload(); };

  function start() {
    $('#app').classList.remove('hidden');
    drawHome();
    render();
  }

  Store.onChange(next => {
    const before = seen;
    state = next;
    seen = snapshot(state);
    if (me) { announce(before, seen); render(); }
  });

  function commit(feedText) {
    if (feedText) state.feed.unshift({ t: Date.now(), text: feedText });
    state.feed = state.feed.slice(0, 50);
    Store.save(state);
    seen = snapshot(state);
    render();
  }

  // ---------- tabs ----------
  $$('.tabs button').forEach(b => b.onclick = () => {
    $$('.tabs button').forEach(x => x.classList.toggle('on', x === b));
    $$('.tab').forEach(t => t.classList.toggle('on', t.id === 'tab-' + b.dataset.tab));
    $('#newQuest').classList.toggle('hidden', b.dataset.tab === 'shop');
  });
  $('#hearts').onclick = () => $('.tabs [data-tab="shop"]').click();

  $$('.map-switch button').forEach(b => b.onclick = () => {
    $$('.map-switch button').forEach(x => x.classList.toggle('on', x === b));
    const city = b.dataset.map === 'city';
    $('#home-map').classList.toggle('hidden', city);
    $('#city-map').classList.toggle('hidden', !city);
    $('#mapHint').textContent = city ? 'Tap the map to drop a pin' : 'Tap a room to send a quest there';
    if (city) initCity();
  });

  // ---------- home map ----------
  function drawHome() {
    const rooms = ROOMS.map(r => `
      <g data-room="${r.id}">
        <rect class="room" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="10"/>
        <text class="room-label" x="${r.x + 12}" y="${r.y + 24}">${r.label}</text>
      </g>`).join('');
    $('#home-map').innerHTML = `<svg viewBox="0 0 400 520" preserveAspectRatio="xMidYMid meet">${rooms}<g class="room-pins"></g></svg>`;
    $$('#home-map [data-room]').forEach(g => g.onclick = () => openSheet({ type: 'room', id: g.dataset.room }));
  }
  function drawHomePins() {
    const open = state.quests.filter(q => q.status !== 'done' && q.place.type === 'room');
    const byRoom = {};
    open.forEach(q => (byRoom[q.place.id] ||= []).push(q));
    $('#home-map .room-pins').innerHTML = Object.entries(byRoom).map(([id, qs]) => {
      const r = ROOMS.find(x => x.id === id); if (!r) return '';
      const shown = qs.slice(0, 3);
      const out = shown.map((q, i) => svgBlip(q, r.x + r.w - 26 - i * 42, r.h < 80 ? r.y + r.h / 2 + 6 : r.y + r.h - 28, q.to === me && q.status === 'open')).join('');
      return out + (qs.length > 3 ? `<text x="${r.x + 12}" y="${r.y + r.h - 18}" fill="#c4c9e6" font-weight="800">+${qs.length - 3}</text>` : '');
    }).join('');
    $$('#home-map [data-room]').forEach(g => g.querySelector('.room').classList.toggle('hot', !!byRoom[g.dataset.room]));
  }

  // ---------- city map ----------
  let map, markers = [];
  function initCity() {
    if (map) { map.resize(); drawCityPins(); return; }
    if (!window.maplibregl) { $('#city-map').innerHTML = '<p class="empty" style="padding:20px">Map could not load. Check the connection.</p>'; return; }
    map = new maplibregl.Map({
      container: 'city-map',
      style: 'https://tiles.openfreemap.org/styles/positron',
      center: [174.7633, -36.8485], zoom: 10.5, attributionControl: false,
    });
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
    map.on('click', e => openSheet({ type: 'city', lng: e.lngLat.lng, lat: e.lngLat.lat }));
    map.on('load', drawCityPins);
  }
  function drawCityPins() {
    if (!map) return;
    markers.forEach(m => m.remove()); markers = [];
    state.quests.filter(q => q.status !== 'done' && q.place.type === 'city').forEach(q => {
      const el = document.createElement('div');
      el.className = 'blip-pin';
      el.title = q.title;
      el.innerHTML = blip(q, 38, q.to === me && q.status === 'open');
      markers.push(new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([q.place.lng, q.place.lat]).addTo(map));
    });
  }

  // ---------- new quest sheet ----------
  let draft;
  function openSheet(place = { type: 'any' }) {
    draft = { cat: 'home', when: 'today', reward: 1, place };
    $('#toName').textContent = state.players[other(me)].name;
    $('#questForm').reset();
    setSeg('#catSeg', 'cat', 'home'); setSeg('#whenSeg', 'when', 'today'); setSeg('#rewardSeg', 'r', '1');
    drawTemplates(); drawWhere();
    $('#sheet').classList.remove('hidden');
    setTimeout(() => $('#qTitle').focus({ preventScroll: true }), 250);
  }
  function closeSheet() { $('#sheet').classList.add('hidden'); }
  $('#newQuest').onclick = () => openSheet();
  $('#closeSheet').onclick = closeSheet;
  $('#sheet').onclick = e => { if (e.target.id === 'sheet') closeSheet(); };

  function setSeg(sel, key, val) { $$(sel + ' button').forEach(b => b.classList.toggle('on', b.dataset[key] === val)); }
  $$('#catSeg button').forEach(b => b.onclick = () => { draft.cat = b.dataset.cat; setSeg('#catSeg', 'cat', draft.cat); drawTemplates(); });
  $$('#whenSeg button').forEach(b => b.onclick = () => { draft.when = b.dataset.when; setSeg('#whenSeg', 'when', draft.when); });
  $$('#rewardSeg button').forEach(b => b.onclick = () => { draft.reward = +b.dataset.r; setSeg('#rewardSeg', 'r', b.dataset.r); });

  function drawTemplates() {
    $('#templates').innerHTML = TEMPLATES[draft.cat].map(([t]) => `<button type="button">${glyph(TITLE_ICON[t] || CAT[draft.cat].icon, 15, 2.25)}${esc(t)}</button>`).join('');
    $$('#templates button').forEach((b, i) => b.onclick = () => {
      const [title, room] = TEMPLATES[draft.cat][i];
      $('#qTitle').value = title;
      if (room && draft.place.type === 'any') { draft.place = { type: 'room', id: room }; drawWhere(); }
    });
  }
  function placeText(p) {
    if (p.type === 'room') return '🏠 ' + roomName(p.id);
    if (p.type === 'city') return '📍 Pin on the city map';
    return '🏠 Anywhere at home';
  }
  function drawWhere() { $('#whereLabel').textContent = placeText(draft.place); }

  $('#questForm').onsubmit = e => {
    e.preventDefault();
    const title = $('#qTitle').value.trim(); if (!title) return;
    const q = {
      id: Store.uid(), from: me, to: other(me), cat: draft.cat, title,
      details: $('#qDetails').value.trim(), place: draft.place, when: draft.when,
      reward: draft.reward, status: 'open', created: Date.now(),
    };
    state.quests.unshift(q);
    closeSheet();
    commit(`<b>${esc(name(me))}</b> sent “${esc(title)}”`);
    flash('QUEST SENT', title, `to ${name(other(me))} · ${hearts(q.reward)}`, false, q);
  };

  // ---------- actions ----------
  function act(id, what) {
    const q = state.quests.find(x => x.id === id); if (!q) return;
    if (what === 'accept') { q.status = 'accepted'; commit(`<b>${esc(name(me))}</b> is on “${esc(q.title)}”`); }
    if (what === 'done') {
      q.status = 'done'; q.doneAt = Date.now();
      state.players[q.to].hearts += q.reward;
      commit(`<b>${esc(name(q.to))}</b> finished “${esc(q.title)}” ${hearts(q.reward)}`);
      flash('QUEST COMPLETE', q.title, `+${hearts(q.reward)}`, true, q);
      bumpHearts();
    }
    if (what === 'cancel') { state.quests = state.quests.filter(x => x.id !== id); commit(); }
  }
  function redeem(id) {
    const o = state.offers.find(x => x.id === id); if (!o) return;
    const p = state.players[me]; if (p.hearts < o.cost) return;
    p.hearts -= o.cost;
    commit(`<b>${esc(name(me))}</b> claimed “${esc(o.title)}” from ${esc(name(o.owner))}`);
    flash('REWARD CLAIMED', o.title, `-${hearts(o.cost)} · ${name(o.owner)} owes you one`, true);
  }
  $('#offerForm').onsubmit = e => {
    e.preventDefault();
    const title = $('#offerTitle').value.trim(); if (!title) return;
    state.offers.push({ id: Store.uid(), owner: me, title, cost: +$('#offerCost').value });
    $('#offerTitle').value = '';
    commit();
  };

  // ---------- render ----------
  const name = p => state.players[p].name;
  function card(q) {
    const fromMe = q.from === me;
    const meta = [fromMe ? `to ${name(q.to)}` : `from ${name(q.from)}`, placeText(q.place).slice(2), WHEN[q.when]].join(' · ');
    let actions = '';
    if (q.status !== 'done') {
      if (!fromMe && q.status === 'open') actions = `<button class="btn go" data-act="accept" data-id="${q.id}">ACCEPT</button><button class="btn ok" data-act="done" data-id="${q.id}">DONE</button>`;
      else if (!fromMe) actions = `<button class="btn ok" data-act="done" data-id="${q.id}">MARK DONE</button>`;
      else if (q.status === 'open') actions = `<button class="btn" data-act="cancel" data-id="${q.id}">TAKE BACK</button>`;
    }
    const status = q.status === 'accepted' ? ' · on it' : q.status === 'done' ? ' · done' : '';
    return `<div class="card from-${q.from}${q.status === 'done' ? ' done' : ''}">
      <div class="card-top"><span class="card-head">${blip(q, 38)}<span class="card-title">${esc(q.title)}</span></span><span class="card-reward">${hearts(q.reward)}</span></div>
      <div class="card-meta">${esc(meta)}${status}</div>
      ${q.details ? `<div class="card-details">${esc(q.details)}</div>` : ''}
      ${actions ? `<div class="card-actions">${actions}</div>` : ''}</div>`;
  }
  const listOr = (arr, empty) => arr.length ? arr.join('') : `<p class="empty">${empty}</p>`;

  function render() {
    if (!me) return;
    $('#heartCount').textContent = state.players[me].hearts;
    const live = state.quests.filter(q => q.status !== 'done');
    $('#forMe').innerHTML = listOr(live.filter(q => q.to === me).map(card), 'Nothing on the books right now.');
    $('#fromMe').innerHTML = listOr(live.filter(q => q.from === me).map(card), 'Send one with + NEW QUEST.');
    $('#doneList').innerHTML = listOr(state.quests.filter(q => q.status === 'done').slice(0, 10).map(card), 'None yet.');
    $$('[data-act]').forEach(b => b.onclick = () => act(b.dataset.id, b.dataset.act));

    const partner = other(me);
    $('#shopTitle').textContent = `Spend on ${name(partner)}`;
    $('#shopSub').textContent = `You have ${state.players[me].hearts} ♥ from finishing ${name(partner)}'s quests.`;
    const theirs = state.offers.filter(o => o.owner === partner);
    $('#shopList').innerHTML = listOr(theirs.map(o => `<div class="reward"><b>${esc(o.title)}</b><span class="cost">${hearts(o.cost)}</span>
      <button class="btn go" data-buy="${o.id}" ${state.players[me].hearts < o.cost ? 'disabled' : ''}>CLAIM</button></div>`), `${esc(name(partner))} hasn't offered anything yet.`);
    $$('[data-buy]').forEach(b => b.onclick = () => redeem(b.dataset.buy));
    const mine = state.offers.filter(o => o.owner === me);
    $('#offerList').innerHTML = listOr(mine.map(o => `<div class="reward"><b>${esc(o.title)}</b><span class="cost">${hearts(o.cost)}</span>
      <button class="btn" data-del="${o.id}" aria-label="Remove">✕</button></div>`), 'Add something below.');
    $$('[data-del]').forEach(b => b.onclick = () => { state.offers = state.offers.filter(o => o.id !== b.dataset.del); commit(); });

    const week = Date.now() - 7 * 864e5;
    $('#weekDone').textContent = state.quests.filter(q => q.status === 'done' && q.doneAt > week).length;
    $('#feed').innerHTML = listOr(state.feed.slice(0, 15).map(f => `<p class="feed-item">${f.text} · ${ago(f.t)}</p>`), 'Nothing yet.');

    drawHomePins(); drawCityPins();
  }
  function ago(t) {
    const m = Math.round((Date.now() - t) / 6e4);
    if (m < 1) return 'just now'; if (m < 60) return m + 'm ago';
    const h = Math.round(m / 60); return h < 24 ? h + 'h ago' : Math.round(h / 24) + 'd ago';
  }

  // ---------- banners ----------
  function snapshot(s) { return Object.fromEntries(s.quests.map(q => [q.id, q.status])); }
  function announce(before, after) {
    for (const q of state.quests) {
      if (!(q.id in before) && q.to === me) return flash('NEW QUEST', q.title, `from ${name(q.from)} · ${hearts(q.reward)}`, false, q);
      if (before[q.id] !== 'done' && after[q.id] === 'done' && q.from === me) return flash('QUEST COMPLETE', q.title, `${name(q.to)} did it`, true, q);
    }
  }
  let bannerTimer;
  function flash(kicker, title, sub, passed = false, q = null) {
    $('#bannerIcon').innerHTML = q ? blip(q, 64, !passed) : '';
    const b = $('#banner');
    clearTimeout(bannerTimer);
    b.classList.remove('hidden', 'out', 'passed');
    void b.offsetWidth;
    b.classList.toggle('passed', passed);
    $('#bannerKicker').textContent = kicker; $('#bannerTitle').textContent = title; $('#bannerSub').textContent = sub;
    bannerTimer = setTimeout(() => { b.classList.add('out'); bannerTimer = setTimeout(() => b.classList.add('hidden'), 350); }, 1800);
  }
  function bumpHearts() { const h = $('#hearts'); h.classList.remove('bump'); void h.offsetWidth; h.classList.add('bump'); }

  $$('[data-icon]').forEach(el => el.innerHTML = glyph(el.dataset.icon, 16, 2.25));
  if (me && state.players.a.name) start(); else whoScreen();
})();
