// Storage layer. Demo: localStorage + BroadcastChannel (two tabs on one computer stay in sync).
// Later: swap these four functions for a shared backend so two phones see the same board.
(function () {
  const KEY = 'home-quests-v2';
  const chan = 'BroadcastChannel' in window ? new BroadcastChannel(KEY) : null;
  const listeners = [];

  const seed = () => ({
    players: { a: { name: '', hearts: 0 }, b: { name: '', hearts: 0 } },
    quests: [],
    // Example rewards only. Each person edits their own list in the app.
    offers: [
      { id: uid(), owner: 'a', title: 'Sleep-in morning, I take the kid', cost: 3 },
      { id: uid(), owner: 'a', title: 'Back rub', cost: 2 },
      { id: uid(), owner: 'b', title: 'You pick the takeaway', cost: 2 },
      { id: uid(), owner: 'b', title: '2 hours to yourself', cost: 4 },
    ],
    feed: [],
  });

  function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { return seed(); }
  }
  function save(state) {
    localStorage.setItem(KEY, JSON.stringify(state));
    chan && chan.postMessage('changed');
  }
  function onChange(fn) { listeners.push(fn); }

  chan && (chan.onmessage = () => listeners.forEach(f => f(load())));
  window.addEventListener('storage', e => { if (e.key === KEY) listeners.forEach(f => f(load())); });

  window.Store = { load, save, onChange, uid };
})();
