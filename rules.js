// Renju shapes and move grading. Colours: 1 = Black, 2 = White. Points are [x, y], y from the bottom.
const Rules = (() => {
  const N = 15, D = [[1, 0], [0, 1], [1, 1], [1, -1]], idx = (x, y) => y * N + x, inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
  const name = p => 'ABCDEFGHIJKLMNO'[p[0]] + (p[1] + 1);
  const ga = p => name(p) + (/[2459]$/.test(name(p)) ? '가' : '이'); // Korean subject particle, by how the number is read
  const ro = L => L.slice(0, 5).join(' ') + (L.length > 5 ? ' …으로' : /([036])$/.test(L[Math.min(L.length, 5) - 1]) ? '으로' : '로');
  const board = (moves, n = moves.length) => { const b = new Uint8Array(N * N); for (let i = 0; i < n; i++) b[idx(...moves[i])] = i % 2 + 1; return b; };
  const at = (b, x, y) => inside(x, y) ? b[idx(x, y)] : 3;
  const run = (b, x, y, [dx, dy], c) => { let n = 1; for (const s of [1, -1]) for (let i = 1; at(b, x + s * i * dx, y + s * i * dy) === c; i++) n++; return n; };
  const isFive = (n, c) => c === 1 ? n === 5 : n >= 5;
  // points in direction d that turn the stone at x,y into five
  function fourPts(b, x, y, d, c) {
    const r = [];
    for (let i = -4; i <= 4; i++) {
      const qx = x + i * d[0], qy = y + i * d[1];
      if (!i || at(b, qx, qy) !== 0) continue;
      let ok = true; for (let k = Math.sign(i); k !== i; k += Math.sign(i)) if (at(b, x + k * d[0], y + k * d[1]) !== c) ok = false;
      if (ok && isFive(run(b, qx, qy, d, c), c)) r.push([qx, qy]);
    }
    return r;
  }
  function shape(b0, [x, y], c, deep = 0) {
    const b = b0.slice(); b[idx(x, y)] = c;
    const s = { five: false, over: false, four: 0, open4: 0, three: 0 };
    for (const d of D) { const n = run(b, x, y, d, c); if (isFive(n, c)) s.five = true; else if (n > 5) s.over = true; }
    if (s.five) return s;
    for (const d of D) {
      const f = fourPts(b, x, y, d, c);
      if (f.length) {
        s.four++;
        // two fives on one line are either an open four or, when the points sit apart, two separate fours
        if (f.length > 1) { const gap = Math.max(Math.abs(f[0][0] - f[1][0]), Math.abs(f[0][1] - f[1][1])); if (gap === 5 && run(b, x, y, d, c) === 4) s.open4++; else s.four++; }
        continue;
      }
      for (let i = -3; i <= 3; i++) {
        const q = [x + i * d[0], y + i * d[1]];
        if (!i || at(b, ...q) !== 0) continue;
        b[idx(...q)] = c;
        const g = fourPts(b, ...q, d, c), straight = g.length > 1 && run(b, ...q, d, c) === 4 && within(b, q, [x, y], d, c);
        b[idx(...q)] = 0;
        if (straight && !(c === 1 && (D.some(e => run(b, ...q, e, 1) === 5) || (deep < 3 && forbidden(b, q, deep + 1))))) { s.three++; break; }
      }
    }
    return s;
  }
  const within = (b, a, p, d, c) => { for (const s of [1, -1]) for (let i = 1; at(b, a[0] + s * i * d[0], a[1] + s * i * d[1]) === c; i++) if (a[0] + s * i * d[0] === p[0] && a[1] + s * i * d[1] === p[1]) return true; return false; };
  function forbidden(b, p, deep = 0) { const s = shape(b, p, 1, deep); return !s.five && (s.over || s.four > 1 || s.three > 1); }
  function fives(b, c) { const r = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!b[idx(x, y)] && D.some(d => isFive(run(b, x, y, d, c), c))) r.push([x, y]); return r; }
  // Result of the game after its last move: null while it is still open
  function result(moves) {
    if (!moves.length) return null;
    const c = (moves.length - 1) % 2 + 1, p = moves[moves.length - 1], b = board(moves, moves.length - 1), s = shape(b, p, c);
    if (s.five || (c === 2 && s.over)) return { win: c, why: 'five' };
    if (c === 1 && forbidden(b, p)) return { win: 2, why: 'forbid' };
    return null;
  }
  function parse(t) {
    const r = [], seen = new Set();
    for (const m of t.toUpperCase().matchAll(/([A-O])\s*(1[0-5]|[1-9])(?!\d)/g)) {
      const p = ['ABCDEFGHIJKLMNO'.indexOf(m[1]), +m[2] - 1], k = name(p);
      if (seen.has(k)) return { moves: r, err: `${k}에 두 번 뒀습니다.` };
      seen.add(k); r.push(p);
      if (result(r)) break;
    }
    return { moves: r };
  }
  // AI levels. Level 1 looks two moves ahead and often settles for a lesser candidate; 2 to 5 use the engine's own strength setting.
  const LEVELS = [null, { n: 8, ms: 60, depth: 2 }, { n: 1, ms: 60, strength: 0 }, { n: 1, ms: 120, strength: 25 }, { n: 1, ms: 250, strength: 50 }, { n: 1, ms: 1000 }];
  function choose(level, moves, r, rnd = Math.random) {
    const top = r.pv[0]?.line[0] || r.move, c = moves.length % 2 + 1, b = board(moves);
    if (level > 1) return r.move || top;
    if (fives(b, c).length || fives(b, 3 - c).length || r.pv.length < 2 || rnd() < .45) return top;
    return r.pv[1 + Math.floor(rnd() * Math.min(5, r.pv.length - 1))].line[0];
  }
  const mate = ev => { const m = /^([+-])M(\d+)/.exec(ev || ''); return m ? (m[1] === '+' ? 1 : -1) * Math.max(1, +m[2]) : 0; };
  const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];

  // Why a proven win works when it ends on a point Black may not play
  function forbidTrick(moves, n, line, c) {
    if (c !== 2) return null;
    const m = moves.slice(0, n).concat(line), b = board(m);
    if (m.length % 2) return null;
    const f = fives(b, 2);
    if (!f.length || !f.every(p => forbidden(b, p))) return null;
    const s = shape(b, f[0], 1);
    return { p: f[0], kind: s.over ? '장목' : s.four > 1 ? '4-4' : '3-3' };
  }
  // Black must block a four but every blocking point is forbidden: the game is lost, and the engine names no real move
  const trapped = moves => { if (moves.length % 2) return false; const b = board(moves), f = fives(b, 2); return !!f.length && !fives(b, 1).length && f.every(p => forbidden(b, p)); };
  // replaces a move the engine could not really name (occupied, forbidden, or given up) with the nearest legal one
  function settle(moves, r) {
    const b = board(moves), black = moves.length % 2 === 0, [lx, ly] = moves[moves.length - 1] || [7, 7];
    const ok = p => p && !b[idx(...p)] && !(black && forbidden(b, p)), top = r.pv[0]?.line[0], lost = trapped(moves);
    if (!lost && ok(top || r.move) && ok(r.move || top)) return r;
    const free = [];
    for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) if (ok([x, y])) free.push([x, y]);
    const p = free.sort((a, c) => Math.hypot(a[0] - lx, a[1] - ly) - Math.hypot(c[0] - lx, c[1] - ly))[0] || null;
    if (p) { r.move = p; if (r.pv[0]) r.pv[0].line = [p]; }
    return r;
  }
  // the opponent already has an open three, so answering it is expected
  const openThree = (b, c) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!b[idx(x, y)] && shape(b, [x, y], c).open4) return true; return false; };
  const made = s => s.open4 ? '양쪽이 열린 4' : s.four && s.three ? '4와 열린 3' : s.four > 1 ? '4 두 개' : s.four ? '4' : s.three > 1 ? '열린 3 두 개' : s.three ? '열린 3' : '';

  // pre = search before the move, post = search after it, prev = the same player's previous turn
  function grade(moves, i, pre, post, prev) {
    const p = moves[i], c = i % 2 + 1, opp = 3 - c, b = board(moves, i), s = shape(b, p, c), end = i === moves.length - 1 ? result(moves) : null;
    const top = pre?.pv?.[0], sec = pre?.pv?.[1], best = top?.line?.[0] || pre?.move, line = top?.line || [];
    const g = { best, line, loss: 0, acc: null };
    const m0 = mate(top?.ev), wr = top ? top.wr : .5;
    const reply = post?.pv?.[0], m1 = mate(reply?.ev), wr1 = end ? (end.win === c ? 1 : 0) : reply ? 1 - reply.wr : wr;
    g.loss = Math.max(0, wr - wr1); g.after = c === 1 ? wr1 : 1 - wr1;
    g.sure = end ? end.win : m1 > 0 ? opp : m1 < 0 ? c : 0;
    const shapeText = made(s), say = shapeText ? `${shapeText}${/3$/.test(shapeText) ? '을' : /개$/.test(shapeText) ? '를' : '를'} 만들었습니다.` : '';
    const set = (k, t) => Object.assign(g, { k, t });
    const hit = same(p, best), acc = () => { g.acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-4.354 * g.loss) - 3.1669)); };
    const punish = () => { const L = (reply?.line || []).map(name), tr = forbidTrick(moves, i + 1, reply?.line || [], opp); return `상대에게 ${ro(L)} 이기는 수순을 내줬습니다.` + (tr ? ` 흑이 막아야 할 ${ga(tr.p)} ${tr.kind} 금수가 됩니다.` : ''); };
    if (end) return end.why === 'five' ? set('win', '다섯 개를 이어 이겼습니다.') : (g.loss = wr, set('forbid', `흑이 ${s.over ? '장목' : s.four > 1 ? '4-4' : '3-3'} 금수 자리에 뒀습니다.`));
    const threat = fives(b, opp), mine = fives(b, c);
    if (threat.length && !mine.length && threat.some(q => same(q, p))) return set('forced', threat.length > 1 ? '상대의 4를 한쪽만 막을 수 있습니다.' : '상대의 4를 막는 유일한 자리입니다.' + (say ? ' ' + say : ''));
    if (m0 < 0) return set('lost', '이미 상대의 승리가 확정된 뒤의 수라 등급을 매기지 않습니다.');
    if (m0 > 0 && !(m1 < 0)) {
      acc(); const tr = forbidTrick(moves, i, line, c), L = line.map(name);
      set('miss', `${ro(L)} 이길 수 있었습니다.` + (tr ? ` 흑이 막아야 할 ${ga(tr.p)} ${tr.kind} 금수라서 막을 수 없습니다.` : ''));
      if (m1 > 0) g.t += ' 게다가 상대에게 확정 승을 내줬습니다.';
      return g;
    }
    if (m0 > 0) {
      acc(); g.acc = 100;
      if (m0 >= 9 && pre.hist?.length && !same(pre.hist[0][1], p) && !(prev && mate(prev.pv?.[0]?.ev) > 0)) return set('brill', `${m0}수짜리 확정 승 수순의 첫 수를 찾았습니다.` + (say ? ' ' + say : ''));
      return set('best', (say ? say + ' ' : '') + '확정 승 수순을 이어 갑니다.');
    }
    if (m1 > 0) { acc(); return set(wr < .1 ? 'mistake' : 'blunder', punish()); }
    if (i < 3) return set('open', '초반 세 수는 등급을 매기지 않습니다.');
    acc();
    const pct = Math.round(g.loss * 100), better = best && !hit ? ` ${ga(best)} 더 좋았습니다.` : '';
    if (hit || g.loss < .005) {
      const gap = sec ? wr - sec.wr : 0;
      if (hit && pre.pv.length > 1 && gap >= .2 && !openThree(b, opp)) return set('only', `다른 수를 두면 승률이 ${Math.round(gap * 100)}%p 넘게 떨어집니다.` + (say ? ' ' + say : ''));
      return set('best', say || '엔진의 첫 번째 추천과 같은 가치의 수입니다.');
    }
    const lose = pct ? `승률이 ${pct}%p 떨어졌습니다.` : '손해가 거의 없습니다.';
    return set(g.loss <= .02 ? 'exc' : g.loss <= .05 ? 'good' : g.loss <= .1 ? 'inacc' : g.loss <= .2 ? 'mistake' : 'blunder', (say ? say + ' ' : '') + lose + (g.loss > .02 ? better : ''));
  }
  return { N, name, board, idx, shape, forbidden, fives, result, parse, mate, same, grade, made, ga, ro, LEVELS, choose, trapped, settle };
})();
if (typeof module !== 'undefined') module.exports = Rules;
