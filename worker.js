// Runs the Rapfi engine (GPL v3) off the main thread. One job at a time: a search blocks this worker until it ends.
let engine, out = [];
const send = c => engine.sendCommand(c);
const post = (type, data) => self.postMessage({ type, ...data });

async function init({ base, data }) {
  const tNet = performance.now();
  if (!self.Rapfi) importScripts(base + 'rapfi.js');
  engine = await self.Rapfi({
    wasmBinary: data,
    onReceiveStdout: o => out.push(o),
    onReceiveStderr: o => out.push('ERROR ' + o),
    onExit: c => post('fail', { msg: '엔진이 종료됐습니다 (' + c + ')' }),
    wasmMemory: new WebAssembly.Memory({ initial: 1024, maximum: 16384 }),
  });
  ['START 15', 'INFO RULE 4', 'INFO THREAD_NUM 1', 'INFO SHOW_DETAIL 2', 'INFO TIMEOUT_MATCH 100000000', 'INFO TIME_LEFT 100000000'].forEach(send);
  post('ready', { boot: performance.now() - tNet });
}

// moves: [[x, y], ...] with y counted from the bottom, Black first
function search({ id, moves, ms, n = 2, strength = 100, depth: maxDepth = 99, fresh }) {
  out = [];
  const own = moves.length % 2, t = performance.now();
  if (fresh) send('YXHASHCLEAR');
  ['INFO TIMEOUT_TURN ' + ms, 'INFO STRENGTH ' + strength, 'INFO MAX_DEPTH ' + maxDepth].forEach(send);
  send(['YXBOARD', ...moves.map(([x, y], i) => `${x},${y},${i % 2 === own ? 1 : 2}`), 'DONE'].join('\n'));
  out = [];
  send('YXSHOWFORBID');
  const f = (out.find(l => l.startsWith('FORBID')) || '').slice(7).match(/\d{4}/g) || [];
  out = [];
  send('YXNBEST ' + n);
  const pv = [], hist = [];
  let c = {}, nodes = 0, depth = 0;
  for (const l of out) {
    const m = l.match(/^INFO (\w+) (.*)$/);
    if (m) {
      const [, k, v] = m;
      if (k === 'PV' && v !== 'DONE') c = { i: +v };
      else if (k === 'PV') { if (c.line && c.line.length) { pv[c.i] = c; if (c.i === 0 && c.depth) hist.push([c.depth, c.line[0]]); } }
      else if (k === 'DEPTH') { c.depth = +v; depth = Math.max(depth, +v); }
      else if (k === 'EVAL') c.ev = v;
      else if (k === 'WINRATE') c.wr = +v;
      else if (k === 'TOTALNODES') nodes = Math.max(nodes, +v);
      else if (k === 'BESTLINE') c.line = v.match(/\d+,\d+/g)?.map(s => s.split(',').map(Number));
    }
  }
  const last = out[out.length - 1] || '';
  post('result', { id, forbid: f.map(s => [+s.slice(0, 2), +s.slice(2)]), pv: pv.filter(Boolean), hist, nodes, depth, move: /^\d+,\d+$/.test(last) ? last.split(',').map(Number) : null, took: performance.now() - t, err: out.find(l => l.startsWith('ERROR')) });
}

self.onmessage = e => {
  const { type } = e.data;
  if (type === 'init') init(e.data).catch(err => post('fail', { msg: String(err && err.message || err) }));
  else if (type === 'search') { try { search(e.data); } catch (err) { post('fail', { msg: String(err && err.message || err) }); } }
};
