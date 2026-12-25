// Compares the forbidden points found by rules.js with the engine's own answer on random positions.
// Run: node tests/forbidden.js [number of positions]
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), count = +process.argv[2] || 4000;
process.argv.length = 2; // the engine would read our arguments as its own
const Rules = require(path.join(root, 'rules.js')), Rapfi = require(path.join(root, 'rapfi.js'));

let seed = 7;
const random = () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
function randomPosition() {
  const moves = [], seen = new Set(), n = 12 + 2 * Math.floor(random() * 14);
  while (moves.length < n) {
    const p = [4 + Math.floor(random() * 7), 4 + Math.floor(random() * 7)];
    if (!seen.has(p + '')) { seen.add(p + ''); moves.push(p); }
  }
  return moves;
}
// a game that already holds five in a row, or an overline, is over
function finished(moves, board) {
  return moves.some((p, i) => {
    const b = board.slice();
    b[Rules.idx(...p)] = 0;
    const s = Rules.shape(b, p, i % 2 + 1);
    return s.five || s.over;
  });
}

(async () => {
  let out = [];
  const engine = await Rapfi({
    wasmBinary: fs.readFileSync(path.join(root, 'rapfi.wasm')),
    onReceiveStdout: l => out.push(l),
    onReceiveStderr: l => out.push(l),
    wasmMemory: new WebAssembly.Memory({ initial: 1024, maximum: 16384 }),
  });
  const send = c => engine.sendCommand(c);
  send('START 15');
  send('INFO RULE 4');
  let points = 0, forbidden = 0, wrong = 0, skipped = 0;
  for (let g = 0; g < count; g++) {
    const moves = randomPosition(), board = Rules.board(moves);
    if (finished(moves, board)) { skipped++; continue; }
    send(['YXBOARD', ...moves.map(([x, y], i) => `${x},${y},${i % 2 + 1}`), 'DONE'].join('\n'));
    out = [];
    send('YXSHOWFORBID');
    const theirs = new Set((out[0].slice(7).match(/\d{4}/g) || []).map(s => `${+s.slice(0, 2)},${+s.slice(2)}`));
    for (let x = 0; x < 15; x++) for (let y = 0; y < 15; y++) {
      if (board[Rules.idx(x, y)]) continue;
      points++;
      const ours = !!Rules.forbidden(board, [x, y]), engineSays = theirs.has(`${x},${y}`);
      if (engineSays) forbidden++;
      if (ours !== engineSays) { wrong++; console.log(Rules.name([x, y]), { ours, engineSays }, moves.map(Rules.name).join(' ')); }
    }
  }
  console.log({ points, forbidden, wrong, skipped });
  process.exit(wrong ? 1 : 0);
})();
