/* =====================================================================
   AETERNA Bridge page. Minerva Bridge (MIT) contracts, liquidity-backed, no wrapped token.
   Remote side (Robinhood Chain): MetaMask signs approve + bridgeToMinerva / LP actions.
   AETERNA side: the browser's ML-DSA-65 account (same Recovery Kit as the home page) signs
   lockNativeMRVTo as a type-0x4D transaction. Status comes from the relayer via /bridge-api.
   ===================================================================== */
(() => {
  const C = window.CONFIG, B = C.bridge, K = window.AeternaChain;
  if (!B) return;
  const $ = (s) => document.querySelector(s);
  const WEI = 10n ** 18n;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const isAddr = (a) => /^0x[0-9a-fA-F]{40}$/.test(a || '');
  const short = (a) => a.slice(0, 6) + '…' + a.slice(-4);
  const fmt = (wei, dp = 4) => { const w = BigInt(wei), i = w / WEI, f = (w % WEI).toString().padStart(18, '0').slice(0, dp).replace(/0+$/, ''); return i.toLocaleString('en-US') + (f ? '.' + f : ''); };
  const toWei = (v) => { const s = String(v).trim().replace(',', '.'); if (!/^\d*\.?\d*$/.test(s) || !s || s === '.') throw new Error('Enter an amount like 25'); const [i, f = ''] = s.split('.'); return BigInt(i || '0') * WEI + BigInt((f + '0'.repeat(18)).slice(0, 18)); };
  const word = (v) => BigInt(v).toString(16).padStart(64, '0');
  const addrWord = (a) => a.slice(2).toLowerCase().padStart(64, '0');
  const SEL = { balanceOf: '0x70a08231', allowance: '0xdd62ed3e', approve: '0x095ea7b3', mint: '0x40c10f19', bridgeToMinerva: '0xd2e724d8', lockNativeMRVTo: '0x1b0a4376', availableNativeLiquidity: '0xcf6f9171', availableLiquidity: '0x74375359', deposit: '0xb6b55f25', sharesOf: '0xf5eb42dc', totalShares: '0x3a98ef39', requestWithdraw: '0x745400c9', completeWithdraw: '0x2087ed5c', pendingRewards: '0x31d7a262', claim: '0x4e71d92d', minBridgeAmount: '0xc3c22475', depositsPaused: '0x60da3e83' };
  const EV_DEPOSIT = '0x2e65b4c24ee3ef6e27572bcd73ddd48f8179daa8c143c1c8298b6dff560f93b9';
  const EV_LOCK = '0xdd09a7d7b570cc187b6a35b7374e5ebbbccb3b65bb408e0c1507b5ef1484c9c7';
  const EV_WREQ = '0x7a74e1828c0c82a2b291536f39b26a8feef6e0965de2521452f2a501aa7bc6b6';
  const REMOTE_HEX = '0x' + B.remoteChainId.toString(16);

  /* ---------------- ui helpers ---------------- */
  function toast(msg, type = '', ms = 7000) { const t = document.createElement('div'); t.className = 'toast ' + type; t.innerHTML = msg; $('#toasts').appendChild(t); setTimeout(() => t.remove(), ms); }
  function modal(html) { $('#modalBody').innerHTML = html; $('#modal').classList.add('open'); }
  function closeModal() { $('#modal').classList.remove('open'); }
  $('#modalX').onclick = closeModal;
  $('#modal').onclick = (e) => { if (e.target.id === 'modal') closeModal(); };
  const busy = (btn, on, label) => { if (!btn) return; if (on) { btn.dataset.l = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<i class="spin"></i>' + (label || 'Working…'); } else { btn.disabled = false; btn.innerHTML = btn.dataset.l || btn.innerHTML; } };
  document.querySelectorAll('.rShort').forEach((e) => (e.textContent = B.remoteShort));
  $('#rName').textContent = B.remoteName;

  /* ---------------- rpc ---------------- */
  let rid = 0;
  async function call(url, method, params = []) {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++rid, method, params }) });
    const j = await r.json(); if (j.error) throw new Error(j.error.message); return j.result;
  }
  const aet = (m, p) => call(C.rpc, m, p);
  const rem = (m, p) => call(B.remoteRpc, m, p);
  const view = async (fn, to, data) => BigInt(await fn('eth_call', [{ to, data }, 'latest']));

  /* ---------------- AETERNA PQ account (same kit as the home page) ---------------- */
  const KIT_KEY = 'aeterna.chain.kit.' + C.chainId;
  const ACC = { kit: null, key: null };
  try { const old = 'aeterna.chain.kit.46637'; if (C.chainId !== 46637 && !localStorage.getItem(KIT_KEY) && localStorage.getItem(old)) { localStorage.setItem(KIT_KEY, localStorage.getItem(old)); localStorage.removeItem(old); } } catch {}
  try { ACC.kit = JSON.parse(localStorage.getItem(KIT_KEY) || 'null'); } catch {}
  const pqAddr = () => ACC.key?.address || ACC.kit?.account || null;
  function unlock() {
    if (ACC.key) return Promise.resolve(true);
    return new Promise((resolve) => {
      modal(`<h3 id="modalTitle">Unlock your AETERNA account</h3><p>Enter your Recovery Kit passphrase. The key stays in this tab.</p>
        <label class="field">Passphrase<input type="password" id="pp1" autocomplete="current-password"></label><p class="fine" id="ppErr"></p>
        <button class="btn solid" id="ppGo" type="button">Unlock</button>`);
      $('#pp1').focus(); $('#pp1').onkeydown = (e) => { if (e.key === 'Enter') $('#ppGo').click(); };
      $('#ppGo').onclick = async () => {
        $('#ppGo').innerHTML = '<i class="spin"></i>Unlocking…'; $('#ppGo').disabled = true; await new Promise((r) => setTimeout(r, 30));
        try { ACC.key = K.openAccount(ACC.kit, $('#pp1').value); closeModal(); render(); resolve(true); }
        catch { $('#ppErr').textContent = 'Wrong passphrase.'; $('#ppGo').disabled = false; $('#ppGo').textContent = 'Unlock'; }
      };
    });
  }
  async function pqSend({ to, value = 0n, data = '0x', gas = 1_500_000n }) {
    if (!(await unlock())) throw new Error('locked');
    const k = ACC.key;
    const [nonce, block] = await Promise.all([aet('eth_getTransactionCount', [k.address, 'pending']), aet('eth_getBlockByNumber', ['latest', false])]);
    const base = BigInt(block.baseFeePerGas || '0x0'), tip = 1_000_000_000n;
    const s = K.signMinervaPQTxV1({ chainId: C.chainId, nonce: BigInt(nonce), gasTipCap: tip, gasFeeCap: base * 2n + tip, gas, factorySalt: K.ZERO_SALT, to, value, data, pqPublicKey: k.publicKey, pqPrivateKey: k.privateKey });
    const hash = await aet('minerva_sendRawPQTransaction', [s.rawTransaction]);
    for (let i = 0; i < 200; i++) { const rc = await aet('eth_getTransactionReceipt', [hash]).catch(() => null); if (rc) { if (rc.status !== '0x1') throw new Error('Reverted on AETERNA'); return rc; } await new Promise((r) => setTimeout(r, 1500)); }
    throw new Error('Not confirmed yet; check the explorer.');
  }

  /* ---------------- remote wallet (MetaMask or any EIP-1193) ---------------- */
  let evm = null;
  async function connect() {
    if (!window.ethereum) throw new Error('No browser wallet found. Install MetaMask or another EVM wallet.');
    const [a] = await window.ethereum.request({ method: 'eth_requestAccounts' });
    evm = a; await ensureChain(); render(); return a;
  }
  async function ensureChain() {
    const cur = await window.ethereum.request({ method: 'eth_chainId' });
    if (cur === REMOTE_HEX) return;
    try { await window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: REMOTE_HEX }] }); }
    catch (e) {
      if (e.code !== 4902) throw e;
      await window.ethereum.request({ method: 'wallet_addEthereumChain', params: [{ chainId: REMOTE_HEX, chainName: B.remoteName, nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: B.remoteRpcPublic, blockExplorerUrls: [B.remoteExplorer] }] });
    }
  }
  async function evmSend(to, data, label) {
    await ensureChain();
    const hash = await window.ethereum.request({ method: 'eth_sendTransaction', params: [{ from: evm, to, data }] });
    toast(`${label} sent · <a href="${B.remoteExplorer}/tx/${hash}" target="_blank" rel="noopener">view</a>`, '', 5000);
    for (let i = 0; i < 200; i++) { const rc = await rem('eth_getTransactionReceipt', [hash]).catch(() => null); if (rc) { if (rc.status !== '0x1') throw new Error(label + ' reverted'); return rc; } await new Promise((r) => setTimeout(r, 1500)); }
    throw new Error(label + ' not confirmed yet');
  }
  if (window.ethereum) { window.ethereum.on?.('accountsChanged', (a) => { evm = a[0] || null; render(); }); window.ethereum.request({ method: 'eth_accounts' }).then((a) => { evm = a[0] || null; render(); }).catch(() => {}); }

  /* ---------------- state + quote ---------------- */
  let dir = 'in';
  const FEE = BigInt(B.feeBps), FAST = toWei(B.fastLaneMax);
  document.querySelectorAll('.bx-dir button').forEach((b) => (b.onclick = () => { document.querySelectorAll('.bx-dir button').forEach((x) => x.classList.toggle('on', x === b)); dir = b.dataset.dir; $('#bTo').value = ''; render(); }));
  $('#bAmt').oninput = quote;
  function quote() {
    let amt = 0n; try { amt = toWei($('#bAmt').value || '0'); } catch {}
    const fee = amt * FEE / 10000n;
    $('#qSend').textContent = amt ? fmt(amt) + ' ' + C.ticker : '—';
    $('#qFee').textContent = amt ? fmt(fee) + ' (' + (Number(FEE) / 100) + '%)' : '—';
    $('#qGet').textContent = amt ? fmt(amt - fee) + ' ' + C.ticker : '—';
    const fast = amt > 0n && amt <= FAST;
    $('#qLane').textContent = !amt ? '—' : fast ? 'Fast lane · ~15 s' : (dir === 'in' ? 'Full finality · ~20–30 min' : 'Full finality · ~50 AETERNA blocks');
    $('#qNote').textContent = amt && !fast ? `Above ${B.fastLaneMax} the relayer waits for full finality on the source chain.` : 'Releases need 2 of 3 guardian signatures, verified by the contract.';
  }

  async function render() {
    quote();
    const acts = $('#bActs'); acts.innerHTML = '';
    const btn = (label, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + cls; b.innerHTML = label; b.onclick = () => fn(b); acts.appendChild(b); return b; };
    if (dir === 'in') {
      $('#bRecipHint').textContent = '· your AETERNA account';
      if (!$('#bTo').value && pqAddr()) $('#bTo').value = pqAddr();
      if (!evm) { btn('Connect wallet', 'solid', (b) => run(b, connect)); $('#bBal').innerHTML = `Pay from a ${esc(B.remoteName)} wallet.`; }
      else {
        btn('Bridge to AETERNA', 'solid', (b) => run(b, bridgeIn, 'Bridging…'));
        if (B.testToken) btn('Get 1,000 test tokens', '', (b) => run(b, mintTest, 'Minting…'));
        const bal = await view(rem, B.token, SEL.balanceOf + addrWord(evm)).catch(() => null);
        $('#bBal').innerHTML = `Wallet ${short(evm)} · ${bal === null ? '…' : fmt(bal)} ${esc(C.ticker)} on ${esc(B.remoteShort)}`;
      }
      if (!pqAddr()) $('#bMsg').innerHTML = 'No AETERNA account in this browser yet: <a class="ul" href="/#account">create one</a> or paste any AETERNA address.';
      else $('#bMsg').textContent = '';
    } else {
      $('#bRecipHint').textContent = `· your ${B.remoteShort} wallet`;
      if (!$('#bTo').value && evm) $('#bTo').value = evm;
      if (!pqAddr()) { btn('Create an AETERNA account', 'solid', () => (location.href = '/#account')); $('#bBal').textContent = 'Send from your AETERNA account.'; }
      else {
        btn(ACC.key ? 'Bridge to ' + esc(B.remoteShort) : 'Unlock and bridge', 'solid', (b) => run(b, bridgeOut, 'Bridging…'));
        if (!evm && window.ethereum) btn('Use my wallet address', '', (b) => run(b, connect));
        const bal = await aet('eth_getBalance', [pqAddr(), 'latest']).then(BigInt).catch(() => null);
        $('#bBal').innerHTML = `Account ${short(pqAddr())} · ${bal === null ? '…' : fmt(bal)} ${esc(C.ticker)} on AETERNA`;
      }
      $('#bMsg').textContent = '';
    }
    renderLp();
  }
  async function run(b, fn, label) { busy(b, true, label); try { await fn(); } catch (e) { if (e.message !== 'locked') toast(esc(e.message || String(e)), 'err'); } finally { busy(b, false); render(); } }

  /* ---------------- transfers ---------------- */
  const deadline = () => BigInt(Math.floor(Date.now() / 1000) + 2 * 3600);
  const HIST_KEY = 'aeterna.bridge.hist.' + C.chainId;
  const hist = () => { try { return JSON.parse(localStorage.getItem(HIST_KEY) || '[]'); } catch { return []; } };
  const saveHist = (h) => localStorage.setItem(HIST_KEY, JSON.stringify(h.slice(0, 50)));
  function remember(rec) { const h = hist(); h.unshift(rec); saveHist(h); renderHist(); }
  function msgHash(rc, topic) { const l = rc.logs.find((x) => x.topics[0] === topic); return l ? l.topics[1] : null; }

  async function amountAndTo() {
    const amt = toWei($('#bAmt').value);
    const to = $('#bTo').value.trim();
    if (!isAddr(to)) throw new Error('Enter a 0x recipient address.');
    if (amt < WEI) throw new Error('The minimum is 1 ' + C.ticker + '.');
    return { amt, to };
  }
  async function bridgeIn() {
    const { amt, to } = await amountAndTo();
    if (!evm) await connect();
    const allowance = await view(rem, B.token, SEL.allowance + addrWord(evm) + addrWord(B.adapter));
    if (allowance < amt) await evmSend(B.token, SEL.approve + addrWord(B.adapter) + word(amt), 'Approval');
    const rc = await evmSend(B.adapter, SEL.bridgeToMinerva + addrWord(to) + word(amt) + word(deadline()), 'Bridge deposit');
    const hash = msgHash(rc, EV_DEPOSIT);
    remember({ t: Date.now(), dir: 'in', amt: amt.toString(), tx: rc.transactionHash, hash, status: 'Sent' });
    toast('Deposit recorded. The relayer releases it on AETERNA once it clears its lane.', 'ok');
    $('#bAmt').value = '';
  }
  async function bridgeOut() {
    const { amt, to } = await amountAndTo();
    const avail = await view(rem, B.vault, SEL.availableLiquidity);
    if (avail < amt) throw new Error(`The ${B.remoteShort} vault only has ${fmt(avail)} available right now.`);
    const rc = await pqSend({ to: B.nativeVault, value: amt, data: SEL.lockNativeMRVTo + word(B.remoteChainId) + addrWord(to) + word(deadline()) });
    const hash = msgHash(rc, EV_LOCK);
    remember({ t: Date.now(), dir: 'out', amt: amt.toString(), tx: rc.transactionHash, hash, status: 'Sent' });
    toast('Locked on AETERNA. The relayer releases it on ' + esc(B.remoteShort) + ' after the guardians sign.', 'ok');
    $('#bAmt').value = '';
  }
  async function mintTest() {
    if (!evm) await connect();
    await evmSend(B.token, SEL.mint + addrWord(evm) + word(1000n * WEI), 'Test token mint');
    toast('1,000 test tokens added to your wallet.', 'ok');
  }

  const LABEL = { Sent: 'Sent', Unknown: 'Waiting for relayer', Locked: 'Locked', Observed: 'Seen by relayer', WaitingFinality: 'Waiting for finality', PendingLiquidity: 'Waiting for liquidity', Attested: 'Guardians signed', ReadyToSubmit: 'Releasing', Submitted: 'Releasing', Executed: 'Delivered', Refundable: 'Refundable', Refunded: 'Refunded', Failed: 'Retrying', Reorged: 'Source reorged' };
  async function renderHist() {
    const h = hist();
    if (!h.length) return;
    $('#bHist').innerHTML = h.map((r, i) => {
      const src = r.dir === 'in' ? `${B.remoteExplorer}/tx/${r.tx}` : `/explorer/?q=${r.tx}`;
      return `<tr><td>${new Date(r.t).toLocaleString()}</td><td>${r.dir === 'in' ? esc(B.remoteShort) + ' → AETERNA' : 'AETERNA → ' + esc(B.remoteShort)}</td><td>${fmt(r.amt)}</td><td id="hs${i}"><span class="tag ${/Delivered/.test(LABEL[r.status] || '') ? 'live' : 'planned'}">${esc(LABEL[r.status] || r.status)}</span></td><td><a class="ul" href="${src}" target="_blank" rel="noopener">${short(r.tx)}</a></td></tr>`;
    }).join('');
  }
  async function pollHist() {
    const h = hist(); let changed = false;
    for (const r of h.slice(0, 10)) {
      if (!r.hash || /Executed|Refunded/.test(r.status)) continue;
      try { const j = await (await fetch('/bridge-api/bridge/messages/' + r.hash)).json(); const s = j.status; if (s && s !== r.status) { r.status = s; changed = true; if (s === 'Executed') toast(`Transfer of ${fmt(r.amt)} ${esc(C.ticker)} delivered.`, 'ok'); } } catch {}
    }
    if (changed) { saveHist(h); renderHist(); render(); }
  }

  /* ---------------- liquidity (remote vault) ---------------- */
  async function renderLp() {
    try {
      const [pool, total] = await Promise.all([view(rem, B.vault, SEL.availableLiquidity), view(rem, B.vault, SEL.totalShares)]);
      $('#lPool').textContent = fmt(pool, 0) + ' ' + C.ticker;
      if (evm) {
        const [sh, rew] = await Promise.all([view(rem, B.vault, SEL.sharesOf + addrWord(evm)), view(rem, B.rewards, SEL.pendingRewards + addrWord(evm))]);
        $('#lShare').textContent = total ? (Number(sh * 1000000n / total) / 10000).toFixed(2) + '%' : '0%';
        $('#lRew').textContent = fmt(rew, 6) + ' ETH';
      } else { $('#lShare').textContent = 'Connect wallet'; $('#lRew').textContent = '—'; }
    } catch { $('#lPool').textContent = '—'; }
  }
  $('#lDep').onclick = () => run($('#lDep'), async () => {
    if (!evm) await connect();
    const amt = toWei($('#lAmt').value);
    const allowance = await view(rem, B.token, SEL.allowance + addrWord(evm) + addrWord(B.vault));
    if (allowance < amt) await evmSend(B.token, SEL.approve + addrWord(B.vault) + word(amt), 'Approval');
    await evmSend(B.vault, SEL.deposit + word(amt), 'Liquidity deposit');
    $('#lMsg').textContent = 'Deposited. Your share starts earning from the next block.'; $('#lAmt').value = '';
  }, 'Depositing…');
  $('#lWd').onclick = () => run($('#lWd'), async () => {
    if (!evm) await connect();
    const sh = await view(rem, B.vault, SEL.sharesOf + addrWord(evm));
    if (!sh) throw new Error('You have no liquidity in the vault.');
    const rc = await evmSend(B.vault, SEL.requestWithdraw + word(sh), 'Withdrawal request');
    const l = rc.logs.find((x) => x.topics[0] === EV_WREQ);
    const id = l ? BigInt(l.topics[2]) : null;
    $('#lMsg').innerHTML = id === null ? 'Withdrawal requested.' : `Withdrawal #${id} requested. After the cooldown, come back and press it again to complete: <button class="btn" type="button" id="lDone">Complete #${id}</button>`;
    if (id !== null) $('#lDone').onclick = () => run($('#lDone'), () => evmSend(B.vault, SEL.completeWithdraw + word(id), 'Withdrawal'), 'Completing…');
  }, 'Requesting…');
  $('#lClaim').onclick = () => run($('#lClaim'), async () => { if (!evm) await connect(); await evmSend(B.rewards, SEL.claim, 'Reward claim'); }, 'Claiming…');

  /* ---------------- stats + contracts ---------------- */
  async function stats() {
    view(aet, B.nativeVault, SEL.availableNativeLiquidity).then((v) => ($('#sNative').textContent = fmt(v, 0))).catch(() => ($('#sNative').textContent = '—'));
    view(rem, B.vault, SEL.availableLiquidity).then((v) => ($('#sRemote').textContent = fmt(v, 0))).catch(() => ($('#sRemote').textContent = '—'));
    $('#sFee').textContent = (Number(B.feeBps) / 100) + '%';
    try { const s = await (await fetch('/bridge-api/bridge/status')).json(); $('#sRelayer').innerHTML = s.ok ? '<span class="live-dot"></span>Online' : 'Down'; } catch { $('#sRelayer').textContent = 'Unreachable'; }
  }
  const rows = [
    ['AETERNA native vault', B.nativeVault, '/explorer/?q='], ['AETERNA message registry', '0x0000000000000000000000000000000000000301', '/explorer/?q='], ['AETERNA guardian verifier (ML-DSA-65, 2 of 3)', '0x0000000000000000000000000000000000000302', '/explorer/?q='],
    [B.remoteShort + ' ERC-20' + (B.testToken ? ' (test token)' : ''), B.token], [B.remoteShort + ' deposit adapter', B.adapter], [B.remoteShort + ' liquidity vault', B.vault], [B.remoteShort + ' ETH rewards', B.rewards], [B.remoteShort + ' message registry', B.registry], [B.remoteShort + ' guardian manager (2 of 3)', B.guardians], [B.remoteShort + ' fee collector', B.fees],
  ];
  $('#bContracts').innerHTML = rows.map(([n, a, local]) => `<tr><td>${esc(n)}</td><td class="mono"><a class="ul" href="${local ? local + a : B.remoteExplorer + '/address/' + a}" ${local ? '' : 'target="_blank" rel="noopener"'}>${a}</a></td></tr>`).join('');

  render(); renderHist(); stats();
  setInterval(pollHist, 5000); setInterval(stats, 20000);
})();
