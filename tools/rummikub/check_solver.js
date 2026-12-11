'use strict';
// rummikub_sim.js의 solve를 묶음 전부를 늘어놓는 무식한 탐색과 견주어 검사한다.
// 사용: node check_solver.js [횟수] [씨앗]
const { solve, RES_USED, mulberry32 } = require('./rummikub_sim.js');

// 모든 묶음: {real: [타일 번호...], jok: 조커 수, jval: 조커가 대신한 숫자 합}
const SETS = [];
function addWithJokers(tiles, vals) {
  const n = tiles.length;
  SETS.push({ real: tiles.slice(), jok: 0, jval: 0 });
  for (let i = 0; i < n; i++) {
    SETS.push({ real: tiles.filter((_, k) => k !== i), jok: 1, jval: vals[i] });
    for (let j = i + 1; j < n; j++) SETS.push({ real: tiles.filter((_, k) => k !== i && k !== j), jok: 2, jval: vals[i] + vals[j] });
  }
}
for (let c = 0; c < 4; c++) for (let s = 1; s <= 11; s++) for (let L = 3; s + L - 1 <= 13; L++) {
  const t = [], vs = []; for (let v = s; v < s + L; v++) { t.push(c * 14 + v); vs.push(v); }
  addWithJokers(t, vs);
}
for (let v = 1; v <= 13; v++) for (let m = 1; m < 16; m++) {
  const t = []; for (let c = 0; c < 4; c++) if (m >> c & 1) t.push(c * 14 + v);
  if (t.length >= 3) addWithJokers(t, t.map(() => v));
}
const BY = Array.from({ length: 56 }, () => []);
for (const s of SETS) { if (s.real.length === 0) continue; BY[Math.min(...s.real)].push(s); }

function brute(T, H, TJ, HJ, wA, wB, wJ, wJD) {
  const cnt = new Int32Array(56), need = new Int32Array(56);
  for (let i = 0; i < 56; i++) { cnt[i] = T[i] + H[i]; need[i] = T[i]; }
  let best = -1e9;
  function rec(i, jLeft, score) {
    while (i < 56 && cnt[i] === 0) i++;
    if (i === 56) { if (TJ + HJ - jLeft >= TJ && score > best) best = score; return; }
    if (cnt[i] > need[i]) { cnt[i]--; rec(i, jLeft, score); cnt[i]++; }
    for (const s of BY[i]) {
      if (s.jok > jLeft) continue;
      let ok = true;
      for (const t of s.real) if (cnt[t] === 0) { ok = false; break; }
      if (!ok) continue;
      let add = s.jok * wJ + s.jval * wJD;
      const dec = [];
      for (const t of s.real) { cnt[t]--; add += wA + wB * (t % 14); if (need[t] > 0) { need[t]--; dec.push(t); } }
      rec(i, jLeft - s.jok, score + add);
      for (const t of s.real) cnt[t]++;
      for (const t of dec) need[t]++;
    }
  }
  rec(0, TJ + HJ, 0);
  return best;
}

const N = +(process.argv[2] || 300), seed = +(process.argv[3] || 1);
const rng = mulberry32(seed);
const WEIGHTS = [[1000, 1, 1000, 1], [0, 1, 0, 1], [1000, 1, -1, 0], [1000, 1, 1000, 0]];
let bad = 0, feasible = 0;
for (let it = 0; it < N; it++) {
  const T = new Uint8Array(56), H = new Uint8Array(56);
  let TJ = 0, HJ = 0, jl = 2;
  // 판: 무작위 묶음 0~3개 (겹쳐서 타일이 2장을 넘지 않게)
  const nSets = (rng() * 4) | 0;
  for (let k = 0; k < nSets; k++) {
    const s = SETS[(rng() * SETS.length) | 0];
    if (s.real.length + s.jok > 5 || s.jok > jl) continue;
    if (s.real.some(t => T[t] >= 2)) continue;
    s.real.forEach(t => T[t]++); TJ += s.jok; jl -= s.jok;
  }
  // 손: 좁은 범위에서 뽑아 묶음이 잘 생기게
  const nH = 3 + ((rng() * 9) | 0);
  const lo = 1 + ((rng() * 8) | 0);
  for (let k = 0; k < nH; k++) {
    const t = ((rng() * 4) | 0) * 14 + lo + ((rng() * 6) | 0);
    if (T[t] + H[t] < 2) H[t]++;
  }
  while (jl > 0 && rng() < 0.4) { HJ++; jl--; }
  for (const w of WEIGHTS) {
    const a = solve(T, H, TJ, HJ, ...w);
    const b = brute(T, H, TJ, HJ, ...w);
    if (b > -1e9) feasible++;
    if (a !== b) {
      bad++;
      if (bad <= 5) console.log('불일치', { a, b, w, TJ, HJ, T: [...T].map((x, i) => x ? i + 'x' + x : '').filter(Boolean).join(' '), H: [...H].map((x, i) => x ? i + 'x' + x : '').filter(Boolean).join(' ') });
    } else if (a > -1e9) {
      // 쓴 타일 수가 범위 안인지, 점수와 맞는지 (조커 점수 없는 가중치에서만)
      let ok = true, sc = 0;
      for (let i = 0; i < 56; i++) { if (RES_USED[i] < T[i] || RES_USED[i] > T[i] + H[i]) ok = false; sc += RES_USED[i] * (w[0] + w[1] * (i % 14)); }
      if (solve.jUsed < TJ || solve.jUsed > TJ + HJ) ok = false;
      if (w[3] === 0 && sc + solve.jUsed * w[2] !== a) ok = false;
      if (!ok) { bad++; if (bad <= 5) console.log('복원 불일치', a, sc, solve.jUsed); }
    }
  }
}
console.log(`검사 ${N * WEIGHTS.length}건 (해가 있는 것 ${feasible}건), 불일치 ${bad}건`);
