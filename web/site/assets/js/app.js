// legacy anchors from the first launch week
(() => { const m = { '#akun': '#account', '#koleksi': '#gallery' }; if (m[location.hash]) history.replaceState(null, '', m[location.hash]); })();
/* =====================================================================
   AETERNA Chain: a proof-of-work L1 where every account is an ML-DSA-65 (post-quantum) account.
   Built from Minerva (MIT). No wallet extension: your key lives in this browser, encrypted, and signs
   type-0x4D transactions itself. Reads come from /rpc (node proxy) and /api/chain (indexer).
   ===================================================================== */
const CONFIG = window.CONFIG;
const K = window.AeternaChain;
const SYSTEM = [
  ['ML-DSA-65 precompile', '0x0000000000000000000000000000000000004D00'],
  ['Tx context precompile', '0x0000000000000000000000000000000000004D01'],
  ['Security mode registry', '0x0000000000000000000000000000000000000201'],
  ['Account readiness registry', '0x0000000000000000000000000000000000000202'],
  ['Account factory', '0x0000000000000000000000000000000000000203'],
  ['Account control registry', '0x0000000000000000000000000000000000000204'],
  ['Migration reserve', '0x0000000000000000000000000000000000000205'],
  ['Bridge message registry', '0x0000000000000000000000000000000000000301'],
  ['Bridge guardian verifier', '0x0000000000000000000000000000000000000302'],
  ['Native bridge vault', '0x0000000000000000000000000000000000000303'],
];
const ARTWORKS = [
  { id: 0, title: 'The Triumph of the Church', artist: 'Peter Paul Rubens', year: '1628', img: 'assets/img/art-rubens.webp', ratio: '736/606', alt: 'Rubens, The Triumph of the Church' },
  { id: 1, title: 'School of Athens', artist: 'Raphael · Stanza della Segnatura', year: '1509–11', img: 'assets/img/art-raphael.webp', ratio: '736/490', alt: 'Raphael, School of Athens' },
  { id: 2, title: 'Iam Nova Progenies Coelo', artist: 'James Thornhill · Greenwich', year: 'c. 1720', img: 'assets/img/art-thornhill.webp', ratio: '2108/1560', alt: 'Painted architectural wall inscribed Iam Nova Progenies Coelo' },
  { id: 3, title: 'Apotheosis of Hercules', artist: 'François Lemoyne · Versailles', year: '1733–36', img: 'assets/img/art-lemoyne.webp', ratio: '736/487', alt: 'Blue ceiling with gods above the clouds' }
];

/* ===================== util ===================== */
const $ = (s) => document.querySelector(s);
const isAddr = (a) => /^0x[0-9a-fA-F]{40}$/.test(a || '');
const short = (a) => a.slice(0, 6) + '…' + a.slice(-4);
const WEI = 10n ** 18n;
const fromWei = (wei, dp = 2) => { const w = BigInt(wei), i = w / WEI, f = (w % WEI).toString().padStart(18, '0').slice(0, dp).replace(/0+$/, ''); return i.toLocaleString('en-US') + (f ? '.' + f : ''); };
const toWei = (v) => { const s = String(v).trim().replace(',', '.'); if (!/^\d*\.?\d*$/.test(s) || !s || s === '.') throw new Error('Enter an amount like 1.5'); const [i, f = ''] = s.split('.'); return BigInt(i || '0') * WEI + BigInt((f + '0'.repeat(18)).slice(0, 18)); };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const xLink = (q) => `/explorer/?q=${q}`;
const tiny = (wei, dp) => { const w = BigInt(wei); if (w === 0n) return '0'; if (w < 10n ** 14n) return (Number(w) / 1e9).toLocaleString('en-US', { maximumFractionDigits: 2 }) + '<small>gwei</small>'; return fromWei(w, dp); };
const compact = (n) => { n = Number(n); return n >= 1e9 ? (n / 1e9).toFixed(2) + ' G' : n >= 1e6 ? (n / 1e6).toFixed(2) + ' M' : n >= 1e3 ? (n / 1e3).toFixed(1) + ' k' : n.toFixed(0); };

function toast(msg, type = '', ms = 6500) {
  const t = document.createElement('div');
  t.className = 'toast ' + type; t.innerHTML = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), ms);
}
function modal(html) { $('#modalBody').innerHTML = html; $('#modal').classList.add('open'); }
function closeModal() { $('#modal').classList.remove('open'); }
$('#modalClose').onclick = closeModal;
$('#modal').onclick = (e) => { if (e.target.id === 'modal') closeModal(); };
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeModal(); $('#lightbox')?.classList.remove('open'); } });
function busy(btn, on, label) {
  if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<i class="spin"></i>${label}`; }
  else if (btn.dataset.label) { btn.disabled = false; btn.innerHTML = btn.dataset.label; }
}
const copy = async (text, what) => { try { await navigator.clipboard.writeText(text); toast(what + ' copied.', 'ok', 2500); } catch { toast('Copy failed: select it by hand.', 'err'); } };

/* ===================== chain access ===================== */
let rpcId = 0;
async function rpc(method, params = []) {
  const r = await fetch(CONFIG.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method, params }) });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message);
  return j.result;
}
const call = (to, sig, types = [], values = []) => rpc('eth_call', [{ to, data: K.calldata(sig, types, values) }, 'latest']);
const u = async (to, sig, types, values) => BigInt(await call(to, sig, types, values));
let STATS = null;

async function refreshChain() {
  try {
    const s = await (await fetch(CONFIG.api, { cache: 'no-store' })).json();
    if (!s.node) throw new Error(s.error || 'node offline');
    STATS = s;
    $('#cBlock').textContent = '#' + Number(s.height).toLocaleString('en-US');
    $('#cBurned').innerHTML = fromWei(BigInt(s.burned) + BigInt(s.sentToDead), 2) + `<small>${CONFIG.ticker}</small>`;
    $('#cSupply').innerHTML = fromWei(s.supply, 0) + `<small>${CONFIG.ticker}</small>`;
    $('#cHash').innerHTML = compact(s.hashrate) + '<small>H/s</small>';
    $('#liveState').className = 'live ok'; $('#liveText').textContent = 'Live';
    renderMining(); renderBurn();
  } catch { $('#liveState').className = 'live err'; $('#liveText').textContent = 'Node unreachable'; }
}
function tickAge() {
  if (!STATS?.recent?.length) return;
  const s = Math.max(0, Math.round(Date.now() / 1000 - STATS.recent[0].time));
  $('#cAge').innerHTML = s < 120 ? s + '<small>s ago</small>' : Math.round(s / 60) + '<small>min ago</small>';
}
$('#netName').textContent = `${CONFIG.chainName} · Chain ${CONFIG.chainId}`;
$('#explorerLink').href = '/explorer/';

/* ===================== the account ===================== */
// Only the encrypted Recovery Kit is stored. The key exists in memory after you unlock, until you close the tab.
const KIT_KEY = 'aeterna.chain.kit.' + CONFIG.chainId;
const ACC = { kit: null, key: null };
function loadKit() {
  // Accounts made while the site briefly ran with the devnet config were stored under the 46637 key: the key and address are the same on every chain, so move them over.
  try { const old = 'aeterna.chain.kit.46637'; if (CONFIG.chainId !== 46637 && !localStorage.getItem(KIT_KEY) && localStorage.getItem(old)) { localStorage.setItem(KIT_KEY, localStorage.getItem(old)); localStorage.removeItem(old); } } catch {}
  try { ACC.kit = JSON.parse(localStorage.getItem(KIT_KEY) || 'null'); } catch { ACC.kit = null; }
}
function saveKit(kit) { localStorage.setItem(KIT_KEY, JSON.stringify(kit)); ACC.kit = kit; }
const myAddress = () => ACC.key?.address || ACC.kit?.account || null;
function downloadKit(kit) {
  const blob = new Blob([JSON.stringify(kit, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `aeterna-recovery-kit-${kit.account.slice(2, 10)}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function passModal(title, body, confirmLabel, twice) {
  return new Promise((resolve) => {
    modal(`<h3 id="modalTitle">${title}</h3><p>${body}</p>
      <label class="field">Passphrase<input type="password" id="pp1" autocomplete="new-password" minlength="12"></label>
      ${twice ? '<div class="meter"><i id="ppBar"></i></div><p class="fine" id="ppTip">Use 12+ characters. A few unrelated words work well.</p><label class="field">Repeat passphrase<input type="password" id="pp2" autocomplete="new-password"></label>' : ''}
      <p class="fine" id="ppErr"></p><button class="btn solid" id="ppGo" type="button">${confirmLabel}</button>`);
    $('#pp1').focus();
    if (twice) $('#pp1').oninput = () => {
      const v = $('#pp1').value, sc = Math.min(4, (v.length >= 12) + (v.length >= 18) + (/[A-Z]/.test(v) && /[a-z]/.test(v)) + (/[\d\W_ ]/.test(v)));
      $('#ppBar').style.width = (sc / 4 * 100) + '%'; $('#ppBar').dataset.s = sc;
      $('#ppTip').textContent = ['Too short: use 12+ characters.', 'Weak: add length or mix in numbers/symbols.', 'Okay.', 'Strong.', 'Very strong.'][sc];
    };
    [$('#pp1'), $('#pp2')].forEach((el) => el && (el.onkeydown = (e) => { if (e.key === 'Enter') $('#ppGo').click(); }));
    $('#ppGo').onclick = () => {
      const a = $('#pp1').value, b = twice ? $('#pp2').value : a;
      if (a.length < 12) return ($('#ppErr').textContent = 'At least 12 characters.');
      if (a !== b) return ($('#ppErr').textContent = 'Passphrases do not match.');
      resolve(a);
    };
  });
}
async function newAccountFlow() {
  const pass = await passModal('Create your AETERNA account', 'Your ML-DSA-65 key is made in this browser and never leaves it. The passphrase locks your Recovery Kit. Nobody can reset it, including us.', 'Create account', true);
  $('#ppGo').innerHTML = '<i class="spin"></i>Creating key…'; $('#ppGo').disabled = true;
  await new Promise((r) => setTimeout(r, 30));
  const acc = K.newAccount();
  const kit = K.makeRecoveryKit(acc.seed, pass, acc.address);
  saveKit(kit); ACC.key = acc;
  downloadKit(kit);
  closeModal();
  toast('Account created. Your Recovery Kit was downloaded: keep it in two safe places.', 'ok', 9000);
  renderAccount();
}
function importFlow() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = async () => {
    try {
      const kit = JSON.parse(await inp.files[0].text());
      if (kit?.kind !== 'aeterna-recovery-kit') throw new Error('This is not an AETERNA Recovery Kit.');
      const pass = await passModal('Open Recovery Kit', 'Enter the passphrase of this kit.', 'Open');
      $('#ppGo').innerHTML = '<i class="spin"></i>Opening…'; $('#ppGo').disabled = true;
      await new Promise((r) => setTimeout(r, 30));
      let acc;
      try { acc = K.openAccount(kit, pass); } catch { closeModal(); return toast('Wrong passphrase.', 'err'); }
      kit.account = acc.address; saveKit(kit); ACC.key = acc; closeModal();
      toast('Account opened.', 'ok'); renderAccount();
    } catch (e) { toast(esc(e.message), 'err'); }
  };
  inp.click();
}
async function unlock() {
  if (ACC.key) return true;
  const pass = await passModal('Unlock your account', 'Enter your Recovery Kit passphrase. The key stays in this tab only.', 'Unlock');
  $('#ppGo').innerHTML = '<i class="spin"></i>Unlocking…'; $('#ppGo').disabled = true;
  await new Promise((r) => setTimeout(r, 30));
  try { ACC.key = K.openAccount(ACC.kit, pass); closeModal(); renderAccount(); return true; }
  catch { closeModal(); toast('Wrong passphrase.', 'err'); return false; }
}
function forgetFlow() {
  modal('<h3 id="modalTitle">Remove this account from this browser?</h3><p>Make sure your Recovery Kit is saved. Without the kit and its passphrase nobody can recover the account or what it holds.</p><div class="row"><button class="btn solid" id="forgetYes" type="button">Yes, remove it</button><button class="btn" id="forgetNo" type="button">Cancel</button></div>');
  $('#forgetNo').onclick = closeModal;
  $('#forgetYes').onclick = () => { localStorage.removeItem(KIT_KEY); ACC.kit = null; ACC.key = null; closeModal(); renderAccount(); };
}

/** Signs and sends one type-0x4D transaction with the unlocked ML-DSA-65 key, then waits for it. */
async function pqSend({ to, value = 0n, data = '0x', gas = 30_000n }, label) {
  if (!(await unlock())) throw new Error('locked');
  const k = ACC.key;
  const [nonce, block] = await Promise.all([rpc('eth_getTransactionCount', [k.address, 'pending']), rpc('eth_getBlockByNumber', ['latest', false])]);
  const base = BigInt(block.baseFeePerGas || '0x0'), tip = 1_000_000_000n;
  const signed = K.signMinervaPQTxV1({ chainId: CONFIG.chainId, nonce: BigInt(nonce), gasTipCap: tip, gasFeeCap: base * 2n + tip, gas, factorySalt: K.ZERO_SALT, to, value, data, pqPublicKey: k.publicKey, pqPrivateKey: k.privateKey });
  const hash = await rpc('minerva_sendRawPQTransaction', [signed.rawTransaction]);
  toast(`${label} sent · <a href="${xLink(hash)}">view</a>`, '', 5000);
  for (let i = 0; i < 180; i++) {
    const rc = await rpc('eth_getTransactionReceipt', [hash]).catch(() => null);
    if (rc) { if (rc.status !== '0x1') throw new Error(`${label} reverted on chain`); return rc; }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error('Not confirmed yet. Check the explorer in a minute.');
}

async function renderAccount() {
  loadKit();
  const box = $('#pqBox'), addr = myAddress();
  $('#walletLabel').textContent = addr ? short(addr) : 'Create account';
  $('#walletBtn').classList.toggle('on', !!ACC.key);
  if (!ACC.kit) {
    box.innerHTML = `<p class="lead-s">No account in this browser yet.</p>
      <ol class="steps"><li>Your ML-DSA-65 key is made here, in your browser.</li><li>You download its encrypted Recovery Kit.</li><li>Your address is ready at once: receive, mine, send.</li></ol>
      <div class="row"><button class="btn solid" id="pqNew" type="button">Create account</button><button class="btn" id="pqImport" type="button">Open a Recovery Kit</button></div>`;
    $('#pqNew').onclick = newAccountFlow; $('#pqImport').onclick = importFlow;
    renderMining();
    return;
  }
  let bal = null, nonce = null;
  try { [bal, nonce] = await Promise.all([rpc('eth_getBalance', [addr, 'latest']), rpc('eth_getTransactionCount', [addr, 'latest'])]); } catch {}
  box.innerHTML = `
    <div class="acct">
      <p class="chain-k">Address</p>
      <p class="mono addr"><a href="${xLink(addr)}">${addr}</a> <button class="link" id="pqCopy" type="button">copy</button></p>
      <div class="acct-grid">
        <div><p class="chain-k">Balance</p><p class="v">${bal == null ? '—' : fromWei(bal, 4)} <small>${CONFIG.ticker}</small></p></div>
        <div><p class="chain-k">Sent</p><p class="v">${nonce == null ? '—' : Number(nonce)} <small>tx</small></p></div>
        <div><p class="chain-k">Key</p><p class="v">${ACC.key ? 'Unlocked' : 'Locked'}</p></div>
      </div>
    </div>
    <div class="row">
      ${ACC.key ? '<button class="btn solid" id="pqSend" type="button">Send</button>' : '<button class="btn solid" id="pqUnlock" type="button">Unlock</button>'}
      ${CONFIG.faucet ? '<button class="btn" id="pqFaucet" type="button">Get test coins</button>' : ''}
      <button class="btn" id="pqKit" type="button">Download kit</button>
      <button class="btn ghost" id="pqForget" type="button">Remove</button>
    </div>
    <p class="fine">Every action is a type-0x4D transaction signed by your ML-DSA-65 key. The chain refuses every other kind.</p>`;
  $('#pqCopy').onclick = () => copy(addr, 'Address');
  $('#pqKit').onclick = () => downloadKit(ACC.kit);
  $('#pqForget').onclick = forgetFlow;
  if ($('#pqUnlock')) $('#pqUnlock').onclick = unlock;
  if ($('#pqSend')) $('#pqSend').onclick = sendFlow;
  if ($('#pqFaucet')) $('#pqFaucet').onclick = (e) => faucet(e.currentTarget);
  renderMining();
}
function sendFlow() {
  modal(`<h3 id="modalTitle">Send ${CONFIG.ticker}</h3>
    <label class="field">To (AETERNA address)<input id="sTo" placeholder="0x…" autocomplete="off" spellcheck="false"></label>
    <label class="field">Amount<input id="sAmt" inputmode="decimal" placeholder="1.0"></label>
    <p class="fine" id="sErr"></p><button class="btn solid" id="sGo" type="button">Sign and send</button>`);
  $('#sTo').focus();
  $('#sGo').onclick = async (e) => {
    const btn = e.currentTarget, to = $('#sTo').value.trim(); let value;
    if (!isAddr(to)) return ($('#sErr').textContent = 'Enter a 0x address with 40 hex characters.');
    try { value = toWei($('#sAmt').value); } catch (err) { return ($('#sErr').textContent = err.message); }
    if (value <= 0n) return ($('#sErr').textContent = 'Enter an amount above 0.');
    busy(btn, true, 'Signing…');
    try { await pqSend({ to, value, gas: 30_000n }, 'Transfer'); closeModal(); toast(`${fromWei(value, 4)} ${CONFIG.ticker} sent.`, 'ok'); renderAccount(); }
    catch (err) { busy(btn, false); if (err.message !== 'locked') $('#sErr').textContent = err.message; }
  };
}
async function faucet(btn) {
  busy(btn, true, 'Requesting…');
  try {
    const r = await (await fetch('/api/faucet', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ to: myAddress() }) })).json();
    if (r.error) throw new Error(r.error);
    toast(`${fromWei(r.amount, 0)} test ${CONFIG.ticker} on the way · <a href="${xLink(r.hash)}">view</a>`, 'ok', 8000);
    setTimeout(renderAccount, 8000);
  } catch (e) { toast(esc(e.message), 'err'); } finally { busy(btn, false); }
}

/* ===================== mining (proof of work on the node) ===================== */
function mineCommand(addr) {
  const boot = CONFIG.bootnodes ? ` \\\n  --bootnodes ${CONFIG.bootnodes}` : '';
  return `aeterna-geth init --datadir aeterna genesis.json\naeterna-geth --datadir aeterna --networkid ${CONFIG.chainId}${boot} \\\n  --mine --miner.threads 4 \\\n  --miner.etherbase ${addr || '<your AETERNA address>'}`;
}
function renderMining() {
  const addr = myAddress();
  $('#mCmd').textContent = mineCommand(addr);
  $('#mineHint').innerHTML = addr ? 'Your node pays every block it finds to your post-quantum address above.' : 'Create an account first: the command fills in your address.';
  if (!STATS) return;
  $('#mRate').innerHTML = compact(STATS.hashrate) + '<small>H/s</small>';
  $('#mReward').innerHTML = fromWei(STATS.reward, 4) + `<small>+ 30% fees</small>`;
  $('#mEta').innerHTML = STATS.avgBlockTime ? STATS.avgBlockTime.toFixed(1) + '<small>s · target 12</small>' : '—';
  const me = addr && STATS.miners.find((m) => m.address === addr.toLowerCase());
  $('#mFound').innerHTML = me ? `${me.blocks}<small>${fromWei(me.earned, 2)} ${CONFIG.ticker}</small>` : '0';
  $('#mHalving').textContent = STATS.nextHalving ? `Next halving at block #${Number(STATS.nextHalving).toLocaleString('en-US')}` : '';
}
$('#mCopy').onclick = () => copy($('#mCmd').textContent, 'Command');

/* ===================== burn ===================== */
function renderBurn() {
  if (!STATS) return;
  $('#aBurned').innerHTML = tiny(STATS.burned, 6);
  $('#aDead').textContent = fromWei(STATS.sentToDead, 4);
  $('#aMiners').innerHTML = tiny(BigInt(STATS.feesToMiners) + BigInt(STATS.tips), 6);
  $('#aIssued').textContent = fromWei(STATS.issued, 0);
}

/* ===================== gallery ===================== */
const gallery = { price: [], max: [], minted: [] };
function renderArt() {
  const on = isAddr(CONFIG.gallery);
  $('#artGrid').innerHTML = ARTWORKS.map((a) => `
    <figure class="art reveal">
      <div class="art-frame">
        <div style="aspect-ratio:${a.ratio}"><img src="${a.img}" alt="${a.alt}" loading="lazy"></div>
        <span class="art-badge">Limited edition · ERC-1155</span>
      </div>
      <figcaption>
        <span class="no">N° 0${a.id + 1}</span>
        <span><span class="t">${a.title}</span><span class="a">${a.artist}</span></span>
        <span class="y">${a.year}</span>
      </figcaption>
      <div class="mint-row">
        ${on ? `<div class="mint-meta">Minted <b id="m${a.id}">—</b> / <span id="x${a.id}">—</span><div class="bar"><i id="b${a.id}"></i></div></div>` : '<div class="mint-meta">Limited edition · paid in ' + CONFIG.ticker + '</div>'}
        ${on ? `<button class="btn" type="button" data-mint="${a.id}">Mint · <span id="p${a.id}">—</span> ${CONFIG.ticker}</button>` : '<button class="btn" type="button" disabled>Opens at launch</button>'}
      </div>
    </figure>`).join('');
  document.querySelectorAll('[data-mint]').forEach((b) => b.onclick = () => mint(Number(b.dataset.mint), b));
  document.querySelectorAll('.art-frame img').forEach((img, i) => { img.style.cursor = 'zoom-in'; img.onclick = () => { const a = ARTWORKS[i]; $('#lbImg').src = a.img; $('#lbImg').alt = a.alt; $('#lbCap').textContent = `${a.title} · ${a.artist} · ${a.year}`; $('#lightbox').classList.add('open'); }; });
}
$('#lbClose').onclick = () => $('#lightbox').classList.remove('open');
$('#lightbox').onclick = (e) => { if (e.target.id === 'lightbox') $('#lightbox').classList.remove('open'); };
async function loadMintData() {
  if (!isAddr(CONFIG.gallery)) return;
  for (const a of ARTWORKS) {
    try {
      const [p, m, n] = await Promise.all([u(CONFIG.gallery, 'price(uint256)', ['uint256'], [a.id]), u(CONFIG.gallery, 'maxSupply(uint256)', ['uint256'], [a.id]), u(CONFIG.gallery, 'minted(uint256)', ['uint256'], [a.id])]);
      gallery.price[a.id] = p; gallery.max[a.id] = m; gallery.minted[a.id] = n;
      $('#p' + a.id).textContent = fromWei(p, 2); $('#x' + a.id).textContent = m; $('#m' + a.id).textContent = n;
      $('#b' + a.id).style.width = Math.min(100, Number(n) / Number(m) * 100) + '%';
    } catch {}
  }
}
async function mint(id, btn) {
  if (!ACC.kit) { document.getElementById('account').scrollIntoView({ behavior: 'smooth' }); return toast('Create an account first.', '', 5000); }
  if (gallery.minted[id] >= gallery.max[id]) return toast('This edition is sold out.', 'err');
  busy(btn, true, 'Signing…');
  try {
    await pqSend({ to: CONFIG.gallery, value: gallery.price[id], data: K.calldata('mint(uint256,uint256,address)', ['uint256', 'uint256', 'address'], [id, 1, myAddress()]), gas: 250_000n }, 'Mint');
    toast(`<b>${ARTWORKS[id].title}</b> is yours. 70% of the payment was burned, 30% went to the block's miner.`, 'ok', 9000);
    loadMintData(); renderAccount(); refreshChain();
  } catch (e) { if (e.message !== 'locked') toast('Mint failed: ' + esc(e.message), 'err', 9000); } finally { busy(btn, false); }
}

/* ===================== token chip + contracts ===================== */
async function renderToken() {
  if (CONFIG.x) { $('#xLink').href = CONFIG.x; $('#xLink').hidden = false; }
  // the owner panel posts the CA to /api/token; config.js can still pin one by hand
  if (!isAddr(CONFIG.token)) { try { const t = await (await fetch('/api/token', { cache: 'no-store' })).json(); if (t.live && isAddr(t.ca)) { CONFIG.token = t.ca; CONFIG.buyUrl = CONFIG.buyUrl || t.buy; } } catch {} }
  const el = $('#caChip');
  if (!isAddr(CONFIG.token)) { el.hidden = true; return; }
  el.hidden = false; el.querySelector('code').textContent = short(CONFIG.token);
  el.onclick = () => copy(CONFIG.token, 'CA');
  if (CONFIG.buyUrl) { $('#buyLink').href = CONFIG.buyUrl; $('#buyLink').hidden = false; }
}
function renderContracts() {
  const rows = SYSTEM.concat(isAddr(CONFIG.gallery) ? [['Gallery', CONFIG.gallery]] : []);
  $('#contracts').innerHTML = rows.map(([n, a]) => `<li><span>${n}</span><a class="ul mono" href="${xLink(a)}">${short(a)}</a></li>`).join('');
}

/* ===================== UI ===================== */
const nav = $('#nav');
addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 40), { passive: true });
$('#menuBtn').onclick = () => { const o = $('#navLinks').classList.toggle('open'); $('#menuBtn').setAttribute('aria-expanded', o); };
document.querySelectorAll('#navLinks a').forEach((a) => a.onclick = () => $('#navLinks').classList.remove('open'));
$('#walletBtn').onclick = () => document.getElementById('account').scrollIntoView({ behavior: 'smooth' });

renderArt(); renderContracts(); renderToken(); renderAccount(); loadMintData();
refreshChain(); setInterval(refreshChain, 6000); setInterval(tickAge, 1000); setInterval(() => { if (ACC.kit) renderAccount(); }, 30000);
const io = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { threshold: .12 });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

// ---------------------------------------------------------------- coin video
(() => {
  const ua = navigator.userAgent;
  const safari = /Safari\//.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|Edg\//.test(ua);
  const v = document.querySelector('.mine-coin video');
  if (!v) return;
  if (safari || !v.canPlayType('video/webm; codecs="vp9"')) { document.documentElement.classList.add('no-alpha-video'); v.removeAttribute('autoplay'); v.pause(); return; }
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.05 }).observe(v);
})();
