// Følsomhet med seNorge-pådriv: terskel og smeltefaktor
const { M, evaluate } = require('./run.js');
const base = { ...M.SM };
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
for (const [lab, ch] of [['standard', {}], ['t50=0.5', { t50: 0.5 }], ['ddf×0.8', { ddfMin: 2.0, ddfMax: 3.6 }], ['ddf×1.2', { ddfMin: 3.0, ddfMax: 5.4 }]]){
  Object.assign(M.SM, base, ch);
  const r = evaluate('nve').filter(x => x.oswe > 1 || x.sswe > 1);
  const by = m => r.filter(x => m.includes(x.m));
  const f = a => `${mean(a.map(x => x.sswe - x.oswe)).toFixed(0).padStart(5)} (${(100 * mean(a.map(x => x.sswe)) / mean(a.map(x => x.oswe))).toFixed(0)} %)`;
  console.log(lab.padEnd(10), 'SWE-avvik nov–jan', f(by([11, 12, 1])), ' feb–mar', f(by([2, 3])), ' apr–jun', f(by([4, 5, 6])));
}
