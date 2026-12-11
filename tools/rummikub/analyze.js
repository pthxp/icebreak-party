'use strict';
// rummikub_sim.js가 쓴 csv를 읽어 표를 낸다.   node analyze.js <csv 폴더>
const fs = require('fs'), path = require('path');
const dir = process.argv[2];
function load(prefix) {
  const rows = [];
  for (const f of fs.readdirSync(dir)) {
    if (!f.startsWith(prefix + '_')) continue;
    const txt = fs.readFileSync(path.join(dir, f), 'utf8');
    let i = 0;
    while (i < txt.length) {
      let j = txt.indexOf('\n', i); if (j < 0) j = txt.length;
      const p = txt.slice(i, j).split(','); i = j + 1;
      if (p.length < 15) continue;
      rows.push({ g: p[0], seat: +p[1], st: p[2], jok: +p[3], tJ: +p[4], vJ: +p[5], tN: +p[6], vN: +p[7], sum: +p[8], par: +p[9], mt: +p[10], win: +p[11], left: +p[12], turns: +p[13], stale: +p[14] });
    }
  }
  return rows;
}
const pc = x => (100 * x).toFixed(1) + '%';
function rate(rows) { let w = 0; for (const r of rows) w += r.win; const n = rows.length, p = n ? w / n : 0; return { n, p, se: n ? Math.sqrt(p * (1 - p) / n) : 0 }; }
function cell(rows) { const r = rate(rows); return r.n ? `${pc(r.p)} (±${(196 * r.se).toFixed(1)}, ${r.n}명)` : '-'; }
function by(rows, f) { const m = new Map(); for (const r of rows) { const k = f(r); if (k === null) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return m; }
function line(title, rows, f, order) { const m = by(rows, f); console.log('  ' + title + ': ' + (order || [...m.keys()].sort()).filter(k => m.has(k)).map(k => k + ' ' + cell(m.get(k))).join(' | ')); }
function terc(title, rows, key) {
  const v = rows.slice().sort((a, b) => a[key] - b[key]), n = v.length, out = [];
  for (let i = 0; i < 3; i++) { const part = v.slice(Math.floor(n * i / 3), Math.floor(n * (i + 1) / 3)); out.push(['낮은 1/3', '가운데', '높은 1/3'][i] + ' ' + pc(rate(part).p) + ' (' + part[0][key] + '~' + part[part.length - 1][key] + ')'); }
  console.log('  ' + title + ': ' + out.join(' | '));
}
const tb = r => r.tN === 0 ? '0장' : r.tN <= 5 ? '3~5장' : r.tN <= 8 ? '6~8장' : '9장 이상';
const TB = ['0장', '3~5장', '6~8장', '9장 이상'];
const mb = r => r.mt === 0 ? '끝까지 못 함' : r.mt === 1 ? '1턴' : r.mt <= 3 ? '2~3턴' : r.mt <= 6 ? '4~6턴' : '7턴 이후';
const MB = ['1턴', '2~3턴', '4~6턴', '7턴 이후', '끝까지 못 함'];
// 첫 손패의 특징 칸(조커 수 x 낼 수 있는 장수 x 30점 여부)별 승률로 손패를 줄 세워 3등분
function composite(rows) {
  const m = by(rows, r => r.jok + '/' + r.tN + '/' + (r.vJ >= 30 ? 1 : 0) + '/' + Math.min(4, Math.floor(r.par / 3)));
  const pred = new Map(); for (const [k, v] of m) pred.set(k, rate(v).p);
  const v = rows.map(r => ({ p: pred.get(r.jok + '/' + r.tN + '/' + (r.vJ >= 30 ? 1 : 0) + '/' + Math.min(4, Math.floor(r.par / 3))), win: r.win })).sort((a, b) => a.p - b.p);
  const n = v.length, q = (a, b) => rate(v.slice(Math.floor(n * a), Math.floor(n * b))).p;
  console.log('  첫 손패를 좋은 순으로 줄 세우면: 나쁜 1/3 ' + pc(q(0, 1 / 3)) + ' | 가운데 ' + pc(q(1 / 3, 2 / 3)) + ' | 좋은 1/3 ' + pc(q(2 / 3, 1)) + '   (나쁜 10% ' + pc(q(0, .1)) + ', 좋은 10% ' + pc(q(.9, 1)) + ')');
}
function report(title, prefix, opt) {
  opt = opt || {};
  let rows = load(prefix);
  if (!rows.length) { console.log('\n## ' + title + ': 자료 없음'); return; }
  const np = Math.max(...rows.slice(0, 100).map(r => r.seat)) + 1, games = rows.length / np;
  console.log('\n## ' + title + ` (${games}판, 한 사람 기준 ${rows.length}번, 운이 없으면 ${pc(1 / np)})`);
  let tsum = 0, st = 0; for (const r of rows) { tsum += r.turns; st += r.stale; }
  console.log('  판 길이 평균 ' + (tsum / rows.length / np).toFixed(1) + '바퀴, 더미가 떨어져 끝난 판 ' + pc(st / rows.length) + ', 첫 손패로 바로 등록 가능 ' + pc(rows.filter(r => r.vJ >= 30).length / rows.length) + ', 조커 없이 낼 묶음이 하나도 없는 손패 ' + pc(rows.filter(r => r.tN === 0).length / rows.length));
  line('자리별', rows, r => (r.seat + 1) + '번');
  if (opt.strat) {
    line('봇 종류별', rows, r => r.st);
    for (const s of [...new Set(rows.map(r => r.st))].sort()) { const sub = rows.filter(r => r.st === s); console.log('  [' + s + ']'); line('  첫 손패의 조커', sub, r => r.jok ? '있음' : '없음', ['없음', '있음']); line('  바로 등록', sub, r => r.vJ >= 30 ? '가능' : '불가', ['불가', '가능']); composite(sub); }
    return;
  }
  line('첫 손패의 조커 수', rows, r => r.jok + '장');
  line('첫 손패로 바로 등록(30점)', rows, r => r.vJ >= 30 ? '가능' : '불가', ['불가', '가능']);
  line('조커 빼고 낼 수 있는 장수', rows, tb, TB);
  terc('짝이 있는 타일 수(같은 숫자 다른 색, 같은 색 2칸 안)', rows, 'par');
  terc('숫자 합', rows, 'sum');
  terc('조커 빼고 낼 수 있는 점수', rows, 'vN');
  composite(rows);
  const j0 = rows.filter(r => r.jok === 0), j1 = rows.filter(r => r.jok > 0);
  if (j1.length) {
    console.log('  [조커 없는 손패만]');
    line('  바로 등록', j0, r => r.vJ >= 30 ? '가능' : '불가', ['불가', '가능']);
    line('  낼 수 있는 장수', j0, tb, TB);
    composite(j0);
    console.log('  [조커 있는 손패만]');
    line('  조커 없이도 바로 등록', j1, r => r.vN >= 30 ? '가능' : '불가', ['불가', '가능']);
    line('  조커 빼고 낼 수 있는 장수', j1, tb, TB);
    composite(j1);
    console.log('  [같은 장수끼리 조커의 값]');
    for (const k of TB) { const a = rate(j0.filter(r => tb(r) === k)), b = rate(j1.filter(r => tb(r) === k)); console.log('    ' + k + ': 조커 없음 ' + pc(a.p) + ' → 있음 ' + pc(b.p) + '  (+' + (100 * (b.p - a.p)).toFixed(1) + '점, 있음 ' + b.n + '명)'); }
  }
  line('첫 등록을 한 턴(판 중의 운 포함)', rows, mb, MB);
  const mt = k => { const s = rows.filter(r => k(r) && r.mt > 0); return (s.reduce((a, r) => a + r.mt, 0) / s.length).toFixed(2); };
  console.log('  첫 등록까지 평균 턴: 조커 없음 ' + mt(r => r.jok === 0) + ', 있음 ' + mt(r => r.jok > 0) + ' | 낼 묶음 0장 ' + mt(r => r.tN === 0) + ', 6장 이상 ' + mt(r => r.tN >= 6));
}
report('A. 4인, 조커 2장, 조커를 아끼는 봇 넷', 'A');
report('B. 4인, 조커를 뺀 104장, 같은 봇 넷', 'B');
report('C. 4인, 조커 2장, 조커를 바로 내는 봇 넷', 'C');
report('D. 4인, 조커 아끼는 봇(C) 2 대 바로 내는 봇(G) 2', 'D', { strat: true });
report('I. 3인, 조커 2장', 'I');
report('E. 2인, 조커 2장', 'E');
report('G. 2인, 조커 없음', 'G');
report('F. 4인, 판을 다시 짜는 봇(C) 2 대 손에서 새 묶음만 내는 봇(H) 2', 'F', { strat: true });
report('M. 4인, 보통 봇(C) 2 대 네 턴에 한 번 판을 못 읽는 봇(M) 2', 'M', { strat: true });
report('N. 4인, 보통 봇(C) 2 대 두 턴에 한 번 판을 못 읽는 봇(N) 2', 'N', { strat: true });
