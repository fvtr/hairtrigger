// finds the limit with few questions.
//
// after Watson, "QUEST+: a general multidimensional Bayesian adaptive psychometric method", Journal of Vision 2017.
// it keeps a probability for every possible person (limit, steepness, slips), and asks the question that
// is expected to teach it the most. the limit is the delay a person gets right three times out of four.
'use strict';
globalThis.HT = globalThis.HT || {};

HT.Method = class {
  constructor(random = Math.random) {
    this.random = random;
    this.limits = Array.from({ length: 81 }, (_, i) => Math.exp(Math.log(500) * i / 80));   // 1 to 500 ms
    this.steep = [1, 1.6, 2.5, 4];
    this.slips = [0.005, 0.03, 0.09];
    this.delays = Array.from({ length: 56 }, (_, i) => Math.exp(Math.log(HT.Method.MAX) * i / 55));
    this.people = [];
    for (const a of this.limits) for (const b of this.steep) for (const s of this.slips) this.people.push([a, b, s]);
    // before the first answer: anything from a few to a few hundred ms, most weight around 40
    const w = this.people.map(([a]) => Math.exp(-0.5 * ((Math.log(a) - Math.log(40)) / 1.2) ** 2));
    const sum = w.reduce((x, y) => x + y);
    this.p = w.map((x) => x / sum);
    this.table = this.delays.map((d) => Float64Array.from(this.people, (q) => HT.Method.right(d, q)));
    this.noise = this.table.map((row) => row.map((q) => -q * Math.log(q) - (1 - q) * Math.log(1 - q)));
    this.evidence = 0;     // log of: how much better "feels it" explains the answers than "tosses a coin"
    this.rounds = [];
  }

  // chance that person [limit, steepness, slips] picks the late one
  static right(d, [a, b, s]) { return 0.5 + (0.5 - s) * (1 - 2 ** -((d / a) ** b)); }

  // the next delay to try
  next() {
    const n = this.rounds.length;
    if (n < 3) return [130, 75, 45][n];
    if (n % 6 === 5) return Math.min(HT.Method.MAX, 3 * this.answer().limit);   // an easy one, for the mood
    // what is left to learn after asking about delay k: the answers' own noise, less how open the answer is.
    // (the full sum has a logarithm in every cell, but those parts are the same for all delays and cancel)
    let best = Infinity, pick = 0;
    for (let k = 0; k < this.table.length; k++) {
      const row = this.table[k], noise = this.noise[k];
      let r = 0, h = 0;
      for (let i = 0; i < row.length; i++) { r += this.p[i] * row[i]; h += this.p[i] * noise[i]; }
      h += r * Math.log(r) + (1 - r) * Math.log(1 - r);
      if (h < best) { best = h; pick = k; }
    }
    // a small shake, so nobody meets the same delay ten times
    return this.delays[Math.max(0, Math.min(this.delays.length - 1, pick + Math.floor(this.random() * 5) - 2))];
  }

  tell(d, right) {
    let sum = 0;
    for (let i = 0; i < this.p.length; i++) {
      const q = HT.Method.right(d, this.people[i]);
      sum += this.p[i] *= right ? q : 1 - q;
    }
    for (let i = 0; i < this.p.length; i++) this.p[i] /= sum;
    this.evidence += Math.log(sum / 0.5);
    this.rounds.push({ d, right });
  }

  answer() {
    const per = this.steep.length * this.slips.length, m = this.limits.map(() => 0);
    this.p.forEach((p, i) => { m[Math.floor(i / per)] += p; });
    const at = (q) => {
      let c = 0;
      for (let i = 0; i < m.length; i++) {
        if (c + m[i] >= q) return Math.exp(Math.log(500) * (i - 0.5 + (q - c) / m[i]) / 80);
        c += m[i];
      }
      return 500;
    };
    return {
      limit: Math.max(1, at(0.5)), low: Math.max(1, at(0.05)), high: at(0.95),
      // odds of 100 to 1 against a coin. somebody who only guesses gets that far less than once in a hundred tests,
      // however long they go on (Ville's inequality)
      sure: this.evidence >= Math.log(100),
    };
  }

  // thirty rounds, and up to ten more while the answer is still wide
  done() {
    const n = this.rounds.length; if (n < HT.Method.FEW) return false;
    if (n >= HT.Method.MANY) return true;
    const a = this.answer(); return a.sure && a.high / a.low < 2.6;
  }
};
HT.Method.MAX = 250; HT.Method.FEW = 30; HT.Method.MANY = 40;
