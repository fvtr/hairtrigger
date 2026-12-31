// where was the hand, d milliseconds ago?
//
// every pointer sample is kept with the browser's own time stamp, and the path is read between the samples.
// so a delay doesn't have to be a whole number of frames: 3 ms is 3 ms on a 60 Hz screen too.
'use strict';
globalThis.HT = globalThis.HT || {};

HT.Hand = class {
  constructor() { this.clear(); }

  // forget the path: the pointer left, or came back somewhere else
  clear() {
    this.t = []; this.x = []; this.y = [];
    this.gaps = []; this.ages = [];
    this.every = 8;        // ms between two reports of this mouse or finger
    this.lead = 24;        // how old the newest sample may be before the hand counts as still
    this.seen = -1e9;      // newest sample at the last frame
    this.clock = -1e9;
    this.moved = false;
  }

  // one pointer event with everything the browser folded into it
  event(e, x0 = 0, y0 = 0) {
    let list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    if (!list.length) list = [e];
    for (const c of list) this.push(c.timeStamp, c.clientX - x0, c.clientY - y0);
  }

  push(t, x, y) {
    const n = this.t.length;
    if (!n) { this.t.push(t); this.x.push(x); this.y.push(y); return; }
    const last = this.t[n - 1], gap = t - last;
    if (gap < 0) return;
    if (gap === 0) { this.x[n - 1] = x; this.y[n - 1] = y; return; }
    if (gap < 45) {
      this.gaps.push(gap); if (this.gaps.length > 21) this.gaps.shift();
      this.every = [...this.gaps].sort((a, b) => a - b)[this.gaps.length >> 1];
    }
    // no reports for a while means the hand lay still. without this point the late dot would
    // start sliding before the hand did, and the delay would vanish at every start
    if (gap > Math.max(12, 2.6 * this.every)) {
      this.t.push(t - this.every); this.x.push(this.x[n - 1]); this.y.push(this.y[n - 1]);
    }
    this.t.push(t); this.x.push(x); this.y.push(y);
    if (this.t.length > 4000) { this.t.splice(0, 2000); this.x.splice(0, 2000); this.y.splice(0, 2000); }
  }

  // position at time t, between samples, standing still before the first and after the last
  at(t) {
    const T = this.t; let i = T.length - 1;
    if (i < 0) return null;
    if (t >= T[i]) return [this.x[i], this.y[i]];
    while (i > 0 && T[i] > t) i--;
    if (t <= T[i]) return [this.x[i], this.y[i]];
    const k = (t - T[i]) / (T[i + 1] - T[i]);
    return [this.x[i] + (this.x[i + 1] - this.x[i]) * k, this.y[i] + (this.y[i + 1] - this.y[i]) * k];
  }

  // the time both versions count from. while the hand moves it is the newest sample, so A is as quick as a page can be
  // and nothing is added to it. once the hand rests it runs on with the clock, so that a late dot arrives.
  frame(now) {
    const n = this.t.length; if (!n) return now;
    const last = this.t[n - 1], age = now - last;
    this.moved = last > this.seen;
    if (this.moved) {
      this.ages.push(age); if (this.ages.length > 16) this.ages.shift();
      this.lead = Math.min(80, Math.max(0, ...this.ages) + 1.5 * this.every + 1);
      this.seen = last;
    }
    this.clock = Math.max(this.clock, last + Math.max(0, age - this.lead));
    return this.clock;
  }

  // the dot, d milliseconds late, for the frame that frame() was called for
  late(d) { return this.at(this.clock - d); }
};

// how coarse is this browser's clock? some privacy modes round it to 16 or 100 ms, and then nothing small can be tested
HT.clockStep = () => {
  let step = Infinity, seen = 0, a = performance.now(); const start = Date.now();
  // a busy computer can stop this loop for longer than it would last. so it goes on until it has seen a few steps
  for (let i = 0; i < 2e6; i++) {
    const t = Date.now() - start; if (t > 1000 || t > 40 && seen > 3) break;
    const b = performance.now(); if (b > a) { step = Math.min(step, b - a); a = b; seen++; }
  }
  return step === Infinity ? 40 : step;
};
