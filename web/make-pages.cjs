// Writes the Minerva-style sub-pages: /explorer/, /network/, /verify/, /core/. Run: node make-pages.cjs
const fs = require("fs");
const path = require("path");
const SITE = path.join(__dirname, "site");

const shell = (page, title, desc, body) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · AETERNA</title>
<meta name="description" content="${desc}">
<meta property="og:title" content="${title} · AETERNA">
<meta property="og:description" content="${desc}">
<meta property="og:image" content="https://aeternachain.org/assets/img/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="https://aeternachain.org/${page}/">
<meta name="theme-color" content="#070504">
<link rel="icon" type="image/png" href="/assets/img/t0.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;1,300;1,400&family=Jost:wght@300;400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/css/docs.css">
</head>
<body data-page="${page}">
<header class="top">
  <a class="brand" href="/"><img src="/assets/img/t3.png" alt="" width="38" height="38"><span>AETERNA</span></a>
  <nav class="tabs" aria-label="Network pages">
    <a data-tab="explorer" href="/explorer/">Explorer</a>
    <a data-tab="bridge" href="/bridge/">Bridge</a>
    <a data-tab="network" href="/network/">Network &amp; Supply</a>
    <a data-tab="miners" href="/miners/">Miners</a>
    <a data-tab="build" href="/build/">Build</a>
    <a data-tab="verify" href="/verify/">Check it yourself</a>
    <a data-tab="proof" href="/proof/">Proof</a>
    <a data-tab="core" href="/core/">Core v1</a>
    <a data-tab="roadmap" href="/roadmap/">Roadmap</a>
  </nav>
  <div class="top-r"><a class="gh-ico" href="https://x.com/aeternachain" target="_blank" rel="noopener" aria-label="AETERNA on X" title="@aeternachain on X"><img src="/assets/img/brand/x.svg" width="16" height="16" alt=""></a><a class="gh-ico" href="https://github.com/yodalucu01/aeterna" target="_blank" rel="noopener" aria-label="Source code on GitHub" title="Source code on GitHub"><img src="/assets/img/brand/github.svg" width="18" height="18" alt=""></a><a class="gh-ico" href="https://www.npmjs.com/package/aeterna-chain" target="_blank" rel="noopener" aria-label="SDK on npm" title="aeterna-chain SDK on npm"><img src="/assets/img/brand/npm.svg" width="20" height="20" alt=""></a><a class="home" href="/#mining">Mine</a></div>
</header>
<main>
${body}
</main>
<footer class="foot"><span id="netState"><span class="live-dot"></span>Connecting…</span><span>AETERNA Chain · a post-quantum proof-of-work Layer 1 · built from Minerva (MIT) · <a class="ul" href="https://github.com/yodalucu01/aeterna" target="_blank" rel="noopener">source on GitHub</a> · <a class="ul" href="https://www.npmjs.com/package/aeterna-chain" target="_blank" rel="noopener">SDK on npm</a> · <a class="ul" href="https://x.com/aeternachain" target="_blank" rel="noopener">X @aeternachain</a> · <a class="ul" href="/proof/">proof</a></span></footer>
<script src="/assets/js/brandmarks.js" defer></script>
<script src="/assets/js/config.js"></script>
<script src="/assets/js/aeterna-chain.js"></script>
<script src="/assets/js/docs.js"></script>
${page === 'bridge' ? '<script src="/assets/js/bridge.js"></script>' : ''}
</body>
</html>
`;

const pages = {
  explorer: shell("explorer", "Explorer", "Every AETERNA Chain block, miner and transaction, read live from the node.", `
<p class="eyebrow">Explorer</p>
<h1>Blocks and <em class="gold">accounts</em></h1>
<p class="lead">Read straight from an AETERNA node. Look up a block number, a transaction hash or any post-quantum address.</p>
<div class="cards reveal">
  <div><p class="k">Height</p><div class="v" id="eHeight">—</div></div>
  <div><p class="k">Block time (avg)</p><div class="v" id="eTime">—</div></div>
  <div><p class="k">Difficulty</p><div class="v" id="eDiff">—</div></div>
  <div><p class="k">Block reward</p><div class="v" id="eReward">—</div></div>
  <div><p class="k">Transactions</p><div class="v" id="eTxs">—</div></div>
  <div><p class="k">Base fee burned</p><div class="v" id="eBurn">—</div></div>
</div>
<h2>Look <em class="gold">up</em></h2>
<form class="search" id="lookupForm"><input id="q" placeholder="block number · 0x… address · 0x… transaction hash" autocomplete="off" spellcheck="false"><button class="btn solid" type="submit">Look up</button></form>
<div id="lookup"></div>
<h2>Latest <em class="gold">blocks</em></h2>
<div class="tbl"><table><thead><tr><th>Block</th><th>Age</th><th>Miner</th><th>Txs</th><th>Gas used</th><th>Reward</th><th>Burned</th></tr></thead><tbody id="blocks"><tr><td colspan="7">Loading…</td></tr></tbody></table></div>
<h2>Top <em class="gold">miners</em></h2>
<div class="tbl"><table><thead><tr><th>Miner</th><th>Blocks</th><th>Earned</th><th>Last block</th></tr></thead><tbody id="miners"><tr><td colspan="4">Loading…</td></tr></tbody></table></div>
`),

  network: shell("network", "Network & Supply", "AETERNA Chain parameters, system contracts and a supply statement counted block by block.", `
<p class="eyebrow">Network &amp; Supply</p>
<h1>The chain in <em class="gold">numbers</em></h1>
<p class="lead">Everything below comes from the genesis file and the node. Nothing is typed in by hand.</p>
<h2>Add the <em class="gold">network</em></h2>
<div class="tbl"><table class="kv"><tbody id="params"><tr><td>Loading…</td></tr></tbody></table></div>
<p class="fine">Genesis file: <a class="ul" href="/genesis.json" download>genesis.json</a>. Wallets that sign with ECDSA (MetaMask and others) cannot send on AETERNA; use the account on the home page.</p>
<h2>Supply <em class="gold">statement</em></h2>
<div class="tbl"><table class="kv"><tbody id="supply"><tr><td>Loading…</td></tr></tbody></table></div>
<h2>System <em class="gold">contracts</em></h2>
<div class="tbl"><table><thead><tr><th>Name</th><th>Address</th><th>Code</th></tr></thead><tbody id="system"><tr><td colspan="3">Loading…</td></tr></tbody></table></div>
`),

  verify: shell("verify", "Check it yourself", "Commands anyone can run against an AETERNA node, with the answer you should get.", `
<p class="eyebrow">Check it yourself</p>
<h1>Don't trust. <em class="gold">Run it.</em></h1>
<p class="lead">Each claim has a command you can paste into a terminal and the answer it should return. The Run button asks this site's node the same question.</p>
<div id="checks"></div>
<p class="fine" style="margin-top:28px">RPC used by the commands: <code id="rpcUrl"></code></p>
`),

  core: shell("core", "Core v1", "What AETERNA Chain does today, feature by feature, compared with Minerva.", `
<p class="eyebrow">Core v1</p>
<h1>What is <em class="gold">real</em> today</h1>
<p class="lead">AETERNA Chain is a fork of Minerva's node (CoreGeth, MIT licence) with its own chain ids, genesis and network. Every row says what state it is in. <span class="tag live">Live</span> runs on the public network, <span class="tag live">Testnet</span> runs on the devnet and is tested, <span class="tag planned">Planned</span> is not built yet.</p>
<div class="tbl"><table><thead><tr><th>Feature</th><th>Status</th><th>Detail</th></tr></thead><tbody>
<tr><td>Proof-of-work chain (Ethash)</td><td><span class="tag live">Testnet</span></td><td>Chain 46638 (devnet 46637), mining, difficulty retarget every block toward 12 s</td></tr>
<tr><td>ML-DSA-65 accounts only</td><td><span class="tag live">Testnet</span></td><td>Only type 0x4D transactions are accepted; a legacy ECDSA transaction is refused by the node</td></tr>
<tr><td>Replay protection</td><td><span class="tag live">Testnet</span></td><td>A transaction signed for another Minerva-family chain id is refused as invalid sender</td></tr>
<tr><td>ML-DSA-65 precompile</td><td><span class="tag live">Testnet</span></td><td>0x…4D00 verifies signatures for contracts; 0x…4D01 exposes the transaction context</td></tr>
<tr><td>Account factory and registries</td><td><span class="tag live">Testnet</span></td><td>System contracts 0x0201 to 0x0205 exist from block 0; the migration reserve holds 1,000,000 like Minerva's</td></tr>
<tr><td>Emission</td><td><span class="tag live">Testnet</span></td><td>1 AETERNA per block, halving every 10,500,000 blocks, 21,000,000 in all</td></tr>
<tr><td>Base fee split</td><td><span class="tag live">Testnet</span></td><td>70% burned, 30% to the block's miner, enforced in consensus</td></tr>
<tr><td>Contracts on chain</td><td><span class="tag live">Testnet</span></td><td>Gallery contract deployed by a post-quantum account; mints split 70% burn, 30% miner</td></tr>
<tr><td>Browser accounts</td><td><span class="tag live">Testnet</span></td><td>Key made in the browser, encrypted Recovery Kit, transfers and mints signed in the page</td></tr>
<tr><td>Explorer, supply statement, checks</td><td><span class="tag live">Testnet</span></td><td>This site, counted block by block from the node</td></tr>
<tr><td>Public testnet (46638)</td><td><span class="tag live">Testnet</span></td><td>One public node mines today; more nodes and outside miners can join with the genesis file</td></tr>
<tr><td>Mainnet (46639)</td><td><span class="tag planned">Planned</span></td><td>After the testnet has run without resets, on dedicated servers</td></tr>
<tr><td>Bridge to Robinhood Chain</td><td><span class="tag live">Testnet</span></td><td>Minerva Bridge contracts: 0x0301 to 0x0303 at genesis (ML-DSA-65 guardians, 2 of 3), 7 contracts on Robinhood Chain testnet, relayer with fast lane. Mainnet side waits for the token</td></tr>
<tr><td>Desktop wallet</td><td><span class="tag planned">Planned</span></td><td>Fork of Minerva Wallet with AETERNA networks</td></tr>
<tr><td>External audit</td><td><span class="tag planned">Not yet</span></td><td>Neither the node changes nor the contracts have been reviewed by a third party</td></tr>
</tbody></table></div>
`),
  miners: shell("miners", "Miners", "Download the AETERNA node, point it at your post-quantum address and mine the testnet.", `
<p class="eyebrow">Miners</p>
<h1>Mine <em class="gold">AETERNA</em></h1>
<p class="lead">AETERNA is proof of work. Your node finds blocks and pays them to your own post-quantum address: 1 AETERNA per block plus 30% of the block's base fees. Testnet coins have no value.</p>
<h2>1. Download the <em class="gold">node</em></h2>
<div class="tbl"><table><thead><tr><th>System</th><th>File</th><th>SHA-256</th></tr></thead><tbody id="downloads"><tr><td colspan="3">Loading…</td></tr></tbody></table></div>
<p class="fine">Built from the AETERNA fork of Minerva's node (CoreGeth 1.12.22, MIT). The files are not code-signed yet: check the SHA-256 before running. Linux build is static and runs on any x86-64 distribution.</p>
<h2>2. Get an <em class="gold">address</em></h2>
<p class="lead" style="margin-top:0">Create a post-quantum account on the <a class="ul" href="/#account">home page</a>. Only that kind of address can spend what you mine; keep its Recovery Kit safe.</p>
<h2>3. Start <em class="gold">mining</em></h2>
<pre class="code" id="mineSteps"></pre>
<div class="row"><button class="btn solid" id="copySteps" type="button">Copy commands</button><a class="btn" href="/download/aeterna-testnet-genesis.json" download>Download genesis.json</a></div>
<h2>Bootnode</h2>
<pre class="code">enode://ed08652f77feca5743a222ddef5ad5898f3774b4646d27081f4ce9ff2d834257cb4348ab8c09c36f7fa3fe71cdaa06a7595e2a029facda38ee9d4df5a615b8ba@203.194.113.116:30403</pre>
<p class="fine" id="p2pNote">The public node takes peers on TCP/UDP port 30403.</p>
<h2>Good to know</h2>
<div class="tbl"><table class="kv"><tbody>
<tr><td>Algorithm</td><td>Ethash. The first DAG (about 1 GB) is built on the first start and takes a few minutes</td></tr>
<tr><td>Target</td><td>One block every 12 seconds; difficulty adjusts every block</td></tr>
<tr><td>Reward</td><td>1 AETERNA per block, halving every 10,500,000 blocks, plus 30% of base fees</td></tr>
<tr><td>GPU miners</td><td>Ethash miners that use getWork can point at your own node's RPC. Not tested by us yet</td></tr>
</tbody></table></div>
`),

  build: shell("build", "Build", "RPC, chain id and the post-quantum transaction SDK for building on AETERNA Chain.", `
<p class="eyebrow">Build</p>
<h1>Build on <em class="gold">AETERNA</em></h1>
<p class="lead">AETERNA runs the Ethereum JSON-RPC and EVM (Shanghai). The difference: every transaction is type 0x4D, signed with ML-DSA-65, and is sent with <code>minerva_sendRawPQTransaction</code>.</p>
<h2>Endpoints</h2>
<div class="tbl"><table class="kv"><tbody>
<tr><td>RPC</td><td class="mono" id="bRpc">https://aeternachain.org/rpc</td></tr>
<tr><td>Chain id</td><td>46638 testnet · 46637 devnet · 46639 mainnet (not live)</td></tr>
<tr><td>Explorer</td><td class="mono">https://aeternachain.org/explorer/</td></tr>
<tr><td>Genesis</td><td class="mono">https://aeternachain.org/genesis.json</td></tr>
<tr><td>Public RPC methods</td><td>Reads (eth_call, getBalance, getLogs, blocks, receipts…) and minerva_sendRawPQTransaction. Admin, personal and miner methods are not served</td></tr>
</tbody></table></div>
<h2>SDK and CLI: <em class="gold">aeterna-chain</em> on npm</h2>
<p>ML-DSA-65 accounts and type-0x4D transactions from a terminal or Node.js. Recovery Kits use the same format as this site, so an account made here works in the CLI and the other way round. <a class="ul" href="https://www.npmjs.com/package/aeterna-chain" target="_blank" rel="noopener">npmjs.com/package/aeterna-chain</a> · <a class="ul" href="https://github.com/yodalucu01/aeterna/tree/main/sdk" target="_blank" rel="noopener">source</a></p>
<pre class="code">npx aeterna-chain new                 # ML-DSA-65 account, saved as an encrypted Recovery Kit
npx aeterna-chain faucet              # 10 test AETERNA
npx aeterna-chain send 0x000000000000000000000000000000000000dEaD 1
npx aeterna-chain tx &lt;hash&gt;           # type 0x4d (post-quantum, ML-DSA-65)
npx aeterna-chain check-ecdsa         # sends an ordinary ECDSA tx and prints the node's refusal</pre>
<h2>Send a transaction from <em class="gold">Node.js</em></h2>
<pre class="code">npm install @minervaquantum/pq-native-tx

import { generateMLDSA65KeyPair, deriveMinervaPQAccountAddress,
  signMinervaPQTxV1, MINERVA_ZERO_HASH } from "@minervaquantum/pq-native-tx";

const RPC = "https://aeternachain.org/rpc";
const rpc = async (method, params) => (await (await fetch(RPC, { method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json()).result;

const key = generateMLDSA65KeyPair(process.env.AETERNA_SEED);   // 32-byte hex seed, keep secret
const from = deriveMinervaPQAccountAddress(key.publicKey, MINERVA_ZERO_HASH);
const nonce = BigInt(await rpc("eth_getTransactionCount", [from, "pending"]));
const base = BigInt((await rpc("eth_getBlockByNumber", ["latest", false])).baseFeePerGas);

const { rawTransaction } = signMinervaPQTxV1({
  chainId: 46638, nonce, gas: 30000n,
  gasTipCap: 1_000_000_000n, gasFeeCap: base * 2n + 1_000_000_000n,
  factorySalt: MINERVA_ZERO_HASH, to: "0x…", value: 10n ** 18n, data: "0x",
  pqPublicKey: key.publicKey, pqPrivateKey: key.privateKey });

console.log(await rpc("minerva_sendRawPQTransaction", [rawTransaction]));</pre>
<h2>Contracts</h2>
<div class="tbl"><table class="kv"><tbody>
<tr><td>EVM</td><td>Compile for Shanghai (PUSH0 yes, Cancun opcodes no)</td></tr>
<tr><td>Deploy</td><td>Same transaction with <code>to</code> left out and the bytecode as <code>data</code></td></tr>
<tr><td>Verify signatures in a contract</td><td>ML-DSA-65 precompile at 0x…4D00, transaction context at 0x…4D01</td></tr>
<tr><td>Example</td><td>The gallery on the home page is a contract deployed this way</td></tr>
</tbody></table></div>
<p class="fine">The SDK is Minerva's MIT-licensed package; AETERNA uses the same transaction format with its own chain id, so signatures cannot be replayed between the two chains.</p>
`),

  roadmap: shell("roadmap", "Roadmap", "What is done on AETERNA Chain and what comes next.", `
<p class="eyebrow">Roadmap</p>
<h1>From testnet to <em class="gold">mainnet</em></h1>
<p class="lead">Every item says where it stands. Nothing here has a date until it is done.</p>
<h2>Done</h2>
<div class="tbl"><table class="kv"><tbody>
<tr><td>Own chain from Minerva's node (MIT): chain ids 46637, 46638, 46639</td><td><span class="tag live">Done</span></td></tr>
<tr><td>Devnet: post-quantum transactions, ECDSA refused, emission and 70/30 fee split</td><td><span class="tag live">Done</span></td></tr>
<tr><td>Public testnet 46638 with explorer, supply statement, faucet and checks</td><td><span class="tag live">Done</span></td></tr>
<tr><td>Browser accounts with encrypted Recovery Kit; gallery contract on chain</td><td><span class="tag live">Done</span></td></tr>
<tr><td>Node downloads for Linux and Windows</td><td><span class="tag live">Done</span></td></tr>
<tr><td>AETERNA client name and doctor command that checks the AETERNA networks</td><td><span class="tag live">Done</span></td></tr>
<tr><td>Public bootnode, P2P port 30403 open</td><td><span class="tag live">Done</span></td></tr>
<tr><td>Bridge on testnet: AETERNA testnet ↔ Robinhood Chain testnet, Minerva Bridge contracts and relayer</td><td><span class="tag live">Done</span></td></tr>
</tbody></table></div>
<h2>Next</h2>
<div class="tbl"><table class="kv"><tbody>
<tr><td>Outside miners and nodes joining the testnet</td><td><span class="tag planned">Next</span></td></tr>
<tr><td>Desktop wallet (fork of Minerva Wallet)</td><td><span class="tag planned">Next</span></td></tr>
</tbody></table></div>
<h2>Later</h2>
<div class="tbl"><table class="kv"><tbody>
<tr><td>Mainnet 46639 on dedicated servers</td><td><span class="tag planned">Later</span></td></tr>
<tr><td>AETERNA token on Robinhood Chain and the mainnet bridge to native AETERNA</td><td><span class="tag planned">Later</span></td></tr>
<tr><td>Mining pool</td><td><span class="tag planned">Later</span></td></tr>
<tr><td>Third-party audit of the node changes and contracts</td><td><span class="tag planned">Later</span></td></tr>
</tbody></table></div>
`),
  bridge: shell("bridge", "Bridge", "Move AETERNA between Robinhood Chain and AETERNA Chain. Liquidity-backed, no wrapped token, guarded by ML-DSA-65 guardians.", `
<p class="eyebrow">Bridge</p>
<h1>Cross into <em class="gold">AETERNA</em></h1>
<p class="lead">The ERC-20 on <span id="rName">Robinhood Chain</span> and the native coin on AETERNA are the same asset. Nothing is wrapped or minted: each side pays out of a liquidity vault. AETERNA-side releases need 2 of 3 ML-DSA-65 guardian signatures, checked on chain.</p>
<div class="cards" id="bStats">
  <div class="card"><p>AETERNA vault</p><b id="sNative">…</b></div>
  <div class="card"><p><span class="rShort">Robinhood</span> vault</p><b id="sRemote">…</b></div>
  <div class="card"><p>Bridge fee</p><b id="sFee">0.3%</b></div>
  <div class="card"><p>Relayer</p><b id="sRelayer">…</b></div>
</div>

<section class="bx" id="bx">
  <div class="bx-dir">
    <button type="button" class="on" data-dir="in"><span class="rShort">Robinhood</span> → AETERNA</button>
    <button type="button" data-dir="out">AETERNA → <span class="rShort">Robinhood</span></button>
  </div>
  <div class="bx-grid">
    <div>
      <label class="field">Amount<input id="bAmt" inputmode="decimal" placeholder="10" autocomplete="off"></label>
      <p class="fine" id="bBal">&nbsp;</p>
      <label class="field">Recipient <span class="fine" id="bRecipHint"></span><input id="bTo" placeholder="0x…" autocomplete="off" spellcheck="false"></label>
      <div class="row" id="bActs"></div>
      <p class="fine" id="bMsg"></p>
    </div>
    <div class="quote" id="bQuote">
      <div><span>You send</span><b id="qSend">—</b></div>
      <div><span>Bridge fee</span><b id="qFee">—</b></div>
      <div><span>You receive</span><b id="qGet">—</b></div>
      <div><span>Lane</span><b id="qLane">—</b></div>
      <p class="fine" id="qNote"></p>
    </div>
  </div>
</section>

<h2>Your <em class="gold">transfers</em></h2>
<div class="tbl"><table><thead><tr><th>When</th><th>Direction</th><th>Amount</th><th>Status</th><th>Source tx</th></tr></thead><tbody id="bHist"><tr><td colspan="5">No transfers from this browser yet.</td></tr></tbody></table></div>

<h2>Provide <em class="gold">liquidity</em></h2>
<p class="lead" style="margin-top:0">LPs deposit the ERC-20 into the <span class="rShort">Robinhood</span> vault. It pays out AETERNA → <span class="rShort">Robinhood</span> transfers, and LPs earn ETH rewards each epoch from bridge fees, weighted by how long their liquidity stays in. Withdrawals have a cooldown.</p>
<div class="cards lp">
  <div class="card"><p>Your share</p><b id="lShare">—</b></div>
  <div class="card"><p>Pool</p><b id="lPool">—</b></div>
  <div class="card"><p>ETH rewards</p><b id="lRew">—</b></div>
</div>
<div class="row" style="margin-top:18px"><input id="lAmt" class="inp" inputmode="decimal" placeholder="Amount to deposit"><button class="btn solid" id="lDep" type="button">Deposit</button><button class="btn" id="lWd" type="button">Request withdrawal</button><button class="btn" id="lClaim" type="button">Claim ETH</button></div>
<p class="fine" id="lMsg"></p>

<h2>Contracts</h2>
<div class="tbl"><table class="kv"><tbody id="bContracts"></tbody></table></div>
<p class="fine">Built from Minerva Bridge (MIT): the same contracts, guardian scheme, fees and caps. This is the testnet bridge: the ERC-20 is a test token and the AETERNA side is the public testnet.</p>

<div class="modal" id="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle"><div class="modal-box"><button class="x" type="button" id="modalX" aria-label="Close">×</button><div id="modalBody"></div></div></div>
<div class="toasts" id="toasts" aria-live="polite"></div>
`),
};

for (const [name, html] of Object.entries(pages)) {
  fs.mkdirSync(path.join(SITE, name), { recursive: true });
  fs.writeFileSync(path.join(SITE, name, "index.html"), html);
  console.log(name, html.length);
}
