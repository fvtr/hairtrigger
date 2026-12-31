// a made-up person inside the page: swings the light, looks at A and B, picks. used by the page tests
export const robot = () => {
  window.robot = {
    going: true, x: 0, seen: 0,
    // feel(d) is the chance of picking the late one
    async play({ feel, kind = 'mouse', stop = 1e9, tries = 1e9, still = false, wiggle = 0, pick = null }) {
      const id = kind === 'mouse' ? 1 : 7, app = HT.app, el = (i) => document.getElementById(i), wait = () => new Promise(requestAnimationFrame);
      const send = (type, x, y) => document.body.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: id, isPrimary: true, pointerType: kind, bubbles: true }));
      const t0 = performance.now(), Y = innerHeight * 0.42; let played = 0, tried = 0; const before = app.method.rounds.length;
      if (kind === 'touch') send('pointerdown', innerWidth / 2, Y);
      while (app.screen === 'test' && played < stop && tried < tries && performance.now() - t0 < 240000) {
        const t = (performance.now() - t0) / 1000, a = wiggle || innerWidth * 0.36;
        if (!still) send('pointermove', innerWidth / 2 + a * Math.sin(t * 9), Y + a * 0.12 * Math.sin(t * 5));
        const r = app.round;
        if (r && r.seen[r.view].full === 1) {
          if (!el('late').disabled) {
            const want = pick ? pick() : Math.random() < feel(r.d) ? r.late : r.late === 'a' ? 'b' : 'a';
            if (r.view !== want) el(want).click();
            else { if (!app.practice) tried++; el('late').click(); played = app.method.rounds.length - before; }   // a round the page threw away isn't played
          } else el(r.view === 'a' ? 'b' : 'a').click();
        }
        await wait();
      }
      if (kind === 'touch') send('pointerup', innerWidth / 2, Y);
      return { played, screen: app.screen };
    },
    // most rounds answered without the screen, so that a test doesn't take three minutes
    skip(n, feel) { const m = HT.app.method; for (let i = 0; i < n; i++) { const d = m.next(); m.tell(d, Math.random() < feel(d)); } },
  };
};
export const feels = (a) => new Function('d', `return HT.Method.right(d, [${a}, 2, 0.02])`);
