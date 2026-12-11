/* AETERNA Chain sub-pages: explorer, network & supply, checks. Everything is read from the node (/rpc) and the indexer (/api/chain). */
(() => {
  const CONFIG = window.CONFIG;
  const $ = (s, r = document) => r.querySelector(s);
  const WEI = 10n ** 18n;
  const fmt = (wei, dp = 2) => { const w = BigInt(wei), i = w / WEI, f = (w % WEI).toString().padStart(18, '0').slice(0, dp).replace(/0+$/, ''); return i.toLocaleString('en-US') + (f ? '.' + f : ''); };
  const tiny = (wei, dp = 8) => { const w = BigInt(wei); if (w === 0n) return '0'; if (w < 10n ** 14n) return (Number(w) / 1e9).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' gwei'; return fmt(w, dp); };
  const num = (n) => BigInt(n).toLocaleString('en-US');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const short = (a) => a.slice(0, 8) + '…' + a.slice(-6);
  const q = (v) => `<a class="mono" href="/explorer/?q=${v}">${short(v)}</a>`;
  const ago = (t) => { const s = Math.max(0, Math.round(Date.now() / 1000 - t)); return s < 120 ? s + ' s' : s < 7200 ? Math.round(s / 60) + ' min' : Math.round(s / 3600) + ' h'; };
  const set = (sel, html) => { const el = $(sel); if (el) el.innerHTML = html; };
  const T = CONFIG.ticker;
  let id = 0;
  async function rpc(method, params = []) {
    const r = await fetch(CONFIG.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) });
    const j = await r.json();
    if (j.error) throw new Error(j.error.message);
    return j.result;
  }
  const stats = async () => { const s = await (await fetch(CONFIG.api, { cache: 'no-store' })).json(); if (!s.node) throw new Error(s.error || 'node offline'); return s; };

  async function status() {
    try { const bn = await rpc('eth_blockNumber'); set('#netState', `<span class="live-dot ok"></span>${CONFIG.chainName} · chain ${CONFIG.chainId} · block #${num(bn)}`); }
    catch { set('#netState', '<span class="live-dot err"></span>Node unreachable'); }
  }

  // ---------------------------------------------------------------- explorer
  async function explorer() {
    const s = await stats();
    set('#eHeight', '#' + num(s.height));
    set('#eTime', s.avgBlockTime ? s.avgBlockTime.toFixed(1) + '<small>s · target 12</small>' : '—');
    set('#eDiff', num(s.difficulty));
    set('#eReward', fmt(s.reward, 4) + `<small>${T}</small>`);
    set('#eTxs', num(s.txs));
    set('#eBurn', tiny(s.burned, 6) + `<small>${T}</small>`);
    set('#blocks', s.recent.map((b) => `<tr><td><a href="/explorer/?q=${b.n}">#${num(b.n)}</a></td><td>${ago(b.time)}</td><td>${q(b.miner)}</td><td>${b.txs}</td><td>${num(b.gasUsed)}</td><td>${fmt(BigInt(b.subsidy) + BigInt(b.fees), 4)}</td><td>${tiny(b.burned)}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">No blocks yet.</td></tr>');
    set('#miners', s.miners.map((m) => `<tr><td>${q(m.address)}</td><td>${num(m.blocks)}</td><td>${fmt(m.earned, 2)} ${T}</td><td><a href="/explorer/?q=${m.last}">#${num(m.last)}</a></td></tr>`).join('') || '<tr><td colspan="4" class="empty">No miners yet.</td></tr>');
  }
  const row = (k, v) => `<tr><td>${k}</td><td>${v}</td></tr>`;
  async function lookup(raw) {
    const v = String(raw).trim(), box = $('#lookup');
    box.innerHTML = '<p class="fine">Looking up…</p>';
    try {
      if (/^#?\d+$/.test(v)) {
        const b = await rpc('eth_getBlockByNumber', ['0x' + BigInt(v.replace('#', '')).toString(16), true]);
        if (!b) throw new Error('No block with that number yet.');
        const base = BigInt(b.baseFeePerGas || '0x0'), fee = base * BigInt(b.gasUsed);
        box.innerHTML = `<div class="tbl"><table class="kv"><tbody>${row('Block', '#' + num(b.number))}${row('Hash', `<span class="mono">${b.hash}</span>`)}${row('Time', new Date(Number(b.timestamp) * 1000).toISOString().replace('T', ' ').slice(0, 19) + ' UTC')}${row('Miner', q(b.miner))}${row('Difficulty', num(b.difficulty))}${row('Gas used', num(b.gasUsed))}${row('Base fee', num(base) + ' wei')}${row('Base fee burned (70%)', fmt(fee - fee * 3000n / 10000n, 10) + ' ' + T)}${row('Transactions', b.transactions.length ? b.transactions.map((t) => `<a class="mono" href="/explorer/?q=${t.hash}">${t.hash.slice(0, 18)}…</a>`).join('<br>') : 'none')}</tbody></table></div>`;
      } else if (/^0x[0-9a-fA-F]{64}$/.test(v)) {
        const [t, rc] = await Promise.all([rpc('eth_getTransactionByHash', [v]), rpc('eth_getTransactionReceipt', [v])]);
        if (!t) throw new Error('No transaction with that hash.');
        box.innerHTML = `<div class="tbl"><table class="kv"><tbody>${row('Transaction', `<span class="mono">${t.hash}</span>`)}${row('Type', t.type + (t.type === '0x4d' ? ' · post-quantum (ML-DSA-65)' : ''))}${row('Status', rc ? (rc.status === '0x1' ? '✓ success' : '✗ reverted') : 'pending')}${row('Block', rc ? `<a href="/explorer/?q=${Number(rc.blockNumber)}">#${num(rc.blockNumber)}</a>` : '—')}${row('From', q(t.from))}${row('To', t.to ? q(t.to) : rc?.contractAddress ? 'new contract ' + q(rc.contractAddress) : '—')}${row('Value', fmt(t.value, 6) + ' ' + T)}${row('Gas used', rc ? num(rc.gasUsed) : '—')}</tbody></table></div>`;
      } else if (/^0x[0-9a-fA-F]{40}$/.test(v)) {
        const [bal, n, code] = await Promise.all([rpc('eth_getBalance', [v, 'latest']), rpc('eth_getTransactionCount', [v, 'latest']), rpc('eth_getCode', [v, 'latest'])]);
        const s = await stats().catch(() => null), m = s?.miners.find((x) => x.address === v.toLowerCase());
        box.innerHTML = `<div class="tbl"><table class="kv"><tbody>${row('Address', `<span class="mono">${v}</span>`)}${row('Balance', fmt(bal, 6) + ' ' + T)}${row('Transactions sent', num(n))}${row('Kind', code !== '0x' ? `Contract (${(code.length - 2) / 2} bytes)` : 'Post-quantum account')}${m ? row('Blocks mined', `${num(m.blocks)} · earned ${fmt(m.earned, 4)} ${T}`) : ''}</tbody></table></div>`;
      } else throw new Error('Enter a block number, a 0x address (40 hex) or a transaction hash (64 hex).');
    } catch (e) { box.innerHTML = `<p class="fine bad">${esc(e.message)}</p>`; }
  }

  // ---------------------------------------------------------------- network
  const SYSTEM = [['Security mode registry', '0x0000000000000000000000000000000000000201'], ['Account readiness registry', '0x0000000000000000000000000000000000000202'], ['Account factory', '0x0000000000000000000000000000000000000203'], ['Account control registry', '0x0000000000000000000000000000000000000204'], ['Migration reserve', '0x0000000000000000000000000000000000000205'], ['Bridge message registry', '0x0000000000000000000000000000000000000301'], ['Bridge guardian verifier (ML-DSA-65)', '0x0000000000000000000000000000000000000302'], ['Native bridge vault', '0x0000000000000000000000000000000000000303']];
  async function network() {
    const s = await stats();
    const origin = location.origin;
    set('#params', [
      row('Network name', esc(s.name)), row('Chain id', `${s.chainId} <span class="fine">(0x${s.chainId.toString(16)})</span>`), row('Currency symbol', T),
      row('RPC', `<span class="mono">${esc(origin + CONFIG.rpc)}</span>`), row('Explorer', `<span class="mono">${esc(origin)}/explorer/</span>`),
      row('Consensus', 'Proof of work (Ethash) · target 12 s per block'), row('Signatures', 'ML-DSA-65 only (transaction type 0x4D)'),
      row('Block reward', `${fmt(s.reward, 4)} ${T} · halves every ${num(s.halvingEvery)} blocks`), row('Base fee', '70% burned · 30% to the block\'s miner'),
      row('Genesis message', esc(s.extraData)),
    ].join(''));
    set('#supply', [
      row('Genesis allocation', `${fmt(s.genesisSupply, 0)} ${T} <span class="fine">${CONFIG.chainId === 46639 ? '' : '(test coins, no value)'}</span>`),
      ...(CONFIG.chainId === 46639 ? [] : [['Bridge liquidity reserve', '0x0000000000000000000000000000000000000303', '10,000,000'], ['Migration reserve (as in Minerva)', '0x0000000000000000000000000000000000000205', '1,000,000'], ['Operator and faucet', '0x40c0bc973905c6be5fe861c36620753c786ddc65', '1,000,000'], ['Bridge relayer gas', '0xb8094752adb9db446e3cbe5548c6129abe82fee0', '1,000']].map(([n, ad, v]) => row('&nbsp;&nbsp;· ' + n, `${v} ${T} <a class="mono fine" href="/explorer/?q=${ad}">${ad.slice(0, 6)}…${ad.slice(-4)}</a>`))),
      row('Mined so far', `${fmt(s.issued, 4)} ${T} <span class="fine">of ${fmt(s.scheduleCap, 0)} scheduled</span>`),
      row('Base fee burned', `${fmt(s.burned, 10)} ${T}`), row('Held at 0x…dEaD', `${fmt(s.sentToDead, 6)} ${T}`),
      row('Fees paid to miners', `${fmt(BigInt(s.feesToMiners) + BigInt(s.tips), 10)} ${T}`),
      row('Total supply', `<b>${fmt(s.supply, 4)} ${T}</b> <span class="fine">= genesis + mined − burned</span>`),
      row('Circulating', `${fmt(s.circulating, 4)} ${T} <span class="fine">= supply − 0x…dEaD</span>`), row('Counted up to', `block #${num(s.height)}`),
    ].join(''));
    const codes = await Promise.all(SYSTEM.map(([, a]) => rpc('eth_getCode', [a, 'latest']).catch(() => '0x')));
    set('#system', SYSTEM.map(([n, a], i) => `<tr><td>${n}</td><td><a class="mono" href="/explorer/?q=${a}">${a}</a></td><td>${codes[i] !== '0x' ? '✓ ' + (codes[i].length - 2) / 2 + ' bytes' : '✗ none'}</td></tr>`).join('')
      + `<tr><td>ML-DSA-65 precompile</td><td class="mono">0x0000000000000000000000000000000000004D00</td><td>built into the node</td></tr><tr><td>Tx context precompile</td><td class="mono">0x0000000000000000000000000000000000004D01</td><td>built into the node</td></tr>`);
  }

  // ---------------------------------------------------------------- checks
  // A legacy (ECDSA, type 0) transfer signed by a throwaway key for chain 46637. The node must refuse it.
  const LEGACY_TX = '0xf86680843b9aca0082520894000000000000000000000000000000000000dead808083016c7ea09994d58385bd3b959afadad203e54d41a2591c77fed12d3463467d9569967bdda02aaf535c1b14947c0edc7b43c01619fdb621f2e5d3c42c96d90a2125fae5b71d';
  const hexText = (h) => { try { return decodeURIComponent((h || '').slice(2).replace(/(..)/g, '%$1')); } catch { return h; } };
  const CHECKS = [
    { t: `The chain id is ${CONFIG.chainId}`, req: { method: 'eth_chainId', params: [] }, ok: (r) => Number(r) === CONFIG.chainId, show: (r) => `eth_chainId = ${r} (${Number(r)})`, expect: `0x${CONFIG.chainId.toString(16)}` },
    { t: 'An ordinary ECDSA transaction is refused', req: { method: 'eth_sendRawTransaction', params: [LEGACY_TX] }, ok: (r, e) => !!e && /type 0|non-Minerva|not supported/i.test(e.message), show: (r, e) => e ? e.message : 'accepted: ' + r, expect: 'An error saying transaction type 0 is not supported on a native-only network.' },
    { t: 'The account factory exists from block 0', req: { method: 'eth_getCode', params: ['0x0000000000000000000000000000000000000203', '0x0'] }, ok: (r) => r && r.length > 100, show: (r) => `${(r.length - 2) / 2} bytes of code at block 0`, expect: 'Non-empty code at 0x…0203.' },
    { t: 'All eight genesis contracts are present (5 system + 3 bridge)', multi: async () => { const c = await Promise.all(SYSTEM.map(([, a]) => rpc('eth_getCode', [a, 'latest']))); const n = c.filter((x) => x !== '0x').length; return { ok: n === 8, show: `${n} of 8 have code (0x…0201 to 0x…0205, 0x…0301 to 0x…0303)` }; }, expect: 'All eight have code.' },
    { t: 'The genesis block is AETERNA\'s own', req: { method: 'eth_getBlockByNumber', params: ['0x0', false] }, ok: (r) => /AETERNA/.test(hexText(r.extraData)), show: (r) => `extraData: "${hexText(r.extraData)}"`, expect: 'A message starting with AETERNA.' },
    { t: 'Blocks carry a base fee (EIP-1559)', req: { method: 'eth_getBlockByNumber', params: ['latest', false] }, ok: (r) => r && r.baseFeePerGas !== undefined, show: (r) => `block #${num(r.number)} baseFeePerGas = ${num(r.baseFeePerGas)} wei`, expect: 'A baseFeePerGas field. 70% of base fee × gas used is burned.' },
    { t: 'The chain is being mined', req: { method: 'eth_getBlockByNumber', params: ['latest', false] }, ok: (r) => Date.now() / 1000 - Number(r.timestamp) < 600, show: (r) => `latest block #${num(r.number)} is ${ago(Number(r.timestamp))} old`, expect: 'The latest block is only minutes old.' },
    { t: 'The block reward is 1 AETERNA, halving at 10,500,000', multi: async () => { const g = await (await fetch('/genesis.json')).json(); const ks = Object.keys(g.config.blockReward).map((k) => [BigInt(k), BigInt(g.config.blockReward[k])]).sort((a, b) => (a[0] < b[0] ? -1 : 1)); return { ok: ks[0][1] === WEI && ks[1][0] === 10500000n && ks[1][1] === WEI / 2n, show: `block ${num(ks[0][0])}: ${fmt(ks[0][1], 4)} · block ${num(ks[1][0])}: ${fmt(ks[1][1], 4)}` }; }, expect: '1.0 from block 0, then 0.5 from block 10,500,000.' },
  ];
  const curl = (req) => `curl -s -X POST ${location.origin}${CONFIG.rpc} \\\n  -H 'content-type: application/json' \\\n  -d '${JSON.stringify({ jsonrpc: '2.0', id: 1, ...req })}'`;
  function verifyPage() {
    set('#rpcUrl', esc(location.origin + CONFIG.rpc));
    $('#checks').innerHTML = `<div class="row" style="margin-bottom:22px"><button class="btn solid" id="runAll" type="button">Run all</button></div>` + CHECKS.map((c, i) => `<section class="check reveal"><header><h3>${i + 1}. ${esc(c.t)}</h3><button class="btn" data-run="${i}" type="button">Run</button></header>
      <div class="body">${c.req ? `<pre>${esc(curl(c.req))}</pre>` : ''}<p class="note">Expected: ${esc(c.expect)}</p><div class="res" id="r${i}">Not run yet.</div></div></section>`).join('');
    document.querySelectorAll('[data-run]').forEach((b) => b.onclick = () => run(+b.dataset.run));
    $('#runAll').onclick = () => CHECKS.forEach((_, i) => run(i));
  }
  async function run(i) {
    const c = CHECKS[i], el = $('#r' + i);
    el.className = 'res'; el.textContent = 'Running…';
    try {
      let ok, show;
      if (c.multi) ({ ok, show } = await c.multi());
      else { let r = null, e = null; try { r = await rpc(c.req.method, c.req.params); } catch (x) { e = x; } ok = c.ok(r, e); show = c.show(r, e); }
      el.className = 'res ' + (ok ? 'ok' : 'bad'); el.textContent = (ok ? '✓ ' : '✗ ') + show;
    } catch (e) { el.className = 'res bad'; el.textContent = '✗ ' + e.message; }
  }


  // ---------------------------------------------------------------- miners
  async function miners() {
    const files = [['Linux x86-64 (static)', 'aeterna-geth-linux-amd64'], ['Windows x86-64', 'aeterna-geth-windows-amd64.exe']];
    let sums = {};
    try { (await (await fetch('/download/SHA256SUMS', { cache: 'no-store' })).text()).split('\n').forEach((l) => { const [h, f] = l.trim().split(/\s+\*?/); if (h && f) sums[f] = h; }); } catch {}
    set('#downloads', files.map(([os, f]) => `<tr><td>${os}</td><td>${sums[f] ? `<a class="ul" href="/download/${f}" download>${f}</a>` : f + ' <span class="fine">(coming)</span>'}</td><td class="mono">${sums[f] || '—'}</td></tr>`).join(''));
    let addr = '<your AETERNA address>';
    try { const k = JSON.parse(localStorage.getItem('aeterna.chain.kit.' + CONFIG.chainId) || 'null'); if (k?.account) addr = k.account; } catch {}
    const boot = CONFIG.bootnodes ? ` --bootnodes ${CONFIG.bootnodes}` : '';
    const steps = `# once: create the chain database from the genesis file
./aeterna-geth init --datadir aeterna aeterna-testnet-genesis.json

# then: connect, sync and mine to your post-quantum address
./aeterna-geth --datadir aeterna --networkid ${CONFIG.chainId}${boot} \\
  --mine --miner.threads 4 --miner.etherbase ${addr}`;
    set('#mineSteps', esc(steps));
    $('#copySteps').onclick = async () => { try { await navigator.clipboard.writeText(steps); $('#copySteps').textContent = 'Copied'; setTimeout(() => $('#copySteps').textContent = 'Copy commands', 1800); } catch {} };
  }

  // ---------------------------------------------------------------- boot
  const page = document.body.dataset.page;
  document.querySelectorAll('.tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === page));
  status(); setInterval(status, 10000);
  if (page === 'explorer') {
    const fail = () => set('#blocks', '<tr><td colspan="7" class="empty">Could not reach the node. Try again in a moment.</td></tr>');
    explorer().catch(fail); setInterval(() => explorer().catch(() => {}), 6000);
    $('#lookupForm').onsubmit = (e) => { e.preventDefault(); lookup($('#q').value); };
    const p = new URLSearchParams(location.search).get('q'); if (p) { $('#q').value = p; lookup(p); }
  }
  if (page === 'network') network().catch((e) => set('#params', `<tr><td>Could not reach the node: ${esc(e.message)}</td></tr>`));
  if (page === 'verify') verifyPage();
  if (page === 'miners') miners();
  if (page === 'build') set('#bRpc', esc(location.origin + CONFIG.rpc));
  const io = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { threshold: .08 });
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
})();
