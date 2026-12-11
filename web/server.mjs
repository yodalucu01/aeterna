// AETERNA site server: static site + /rpc (filtered proxy to an AETERNA Chain node) + /api/chain (indexer)
// + /api/faucet (devnet and testnet only).
//   NODE_RPC=http://127.0.0.1:8645 GENESIS=../../aeterna-chain/networks/aeterna-devnet/genesis.json node server.mjs 5720
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "site");
const port = +process.argv[2] || +process.env.PORT || 5720;
const NODE = process.env.NODE_RPC || "http://127.0.0.1:8645";
const GENESIS = process.env.GENESIS || path.join(here, "../../aeterna-chain/networks/aeterna-devnet/genesis.json");
const STATE = process.env.INDEX_FILE || path.join(here, "index-state.json");
const DEAD = "0x000000000000000000000000000000000000dead";
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".json": "application/json", ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8" };

// ---------------------------------------------------------------- node access
let rid = 0;
async function rpc(method, params = []) {
  const r = await fetch(NODE, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++rid, method, params }) });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message);
  return j.result;
}
async function batch(calls) {
  const r = await fetch(NODE, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(calls.map(([m, p], i) => ({ jsonrpc: "2.0", id: i, method: m, params: p }))) });
  const j = await r.json();
  return j.sort((a, b) => a.id - b.id).map((x) => { if (x.error) throw new Error(x.error.message); return x.result; });
}

// ---------------------------------------------------------------- chain parameters from the genesis
const genesis = JSON.parse(fs.readFileSync(GENESIS, "utf8"));
const CHAIN_ID = Number(genesis.config.chainId);
const schedule = Object.entries(genesis.config.blockReward || {}).map(([b, r]) => [BigInt(b), BigInt(r)]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
const rewardAt = (n) => { let r = 0n; for (const [b, v] of schedule) if (BigInt(n) >= b) r = v; else break; return r; };
const genesisSupply = Object.values(genesis.alloc).reduce((t, a) => t + BigInt(a.balance || 0), 0n);
const halvingEvery = schedule.length > 1 ? schedule[1][0] - schedule[0][0] : 0n;
const scheduleCap = schedule.reduce((t, [b, v], i) => t + v * ((i + 1 < schedule.length ? schedule[i + 1][0] : b) - b), 0n);

// ---------------------------------------------------------------- indexer
// Totals over every block: subsidy issued, base fee burned (70 %), base fee to miners (30 %), tips, blocks per miner.
const S = { height: -1, issued: "0", burned: "0", feesToMiners: "0", tips: "0", txs: 0, miners: {}, recent: [] };
try { Object.assign(S, JSON.parse(fs.readFileSync(STATE, "utf8"))); if (S.chainId !== CHAIN_ID || S.genesisHash !== genesis.extraData) throw 0; } catch { Object.assign(S, { height: -1, issued: "0", burned: "0", feesToMiners: "0", tips: "0", txs: 0, miners: {}, recent: [] }); }
S.chainId = CHAIN_ID; S.genesisHash = genesis.extraData;
let indexing = false, lastError = "", nodeOk = false;

async function blockFees(b) {
  const base = BigInt(b.baseFeePerGas || "0x0"), used = BigInt(b.gasUsed);
  const total = base * used, toMiner = (total * 3000n) / 10000n;
  let tips = 0n;
  if (b.transactions.length) {
    const rcs = await batch(b.transactions.map((t) => ["eth_getTransactionReceipt", [t.hash]]));
    for (const rc of rcs) tips += BigInt(rc.gasUsed) * (BigInt(rc.effectiveGasPrice) - base);
  }
  return { burned: total - toMiner, toMiner, tips };
}
async function index() {
  if (indexing) return; indexing = true;
  try {
    const head = Number(await rpc("eth_blockNumber")); nodeOk = true;
    let issued = BigInt(S.issued), burned = BigInt(S.burned), fees = BigInt(S.feesToMiners), tips = BigInt(S.tips);
    for (let from = S.height + 1; from <= head; from += 50) {
      const to = Math.min(head, from + 49);
      const blocks = await batch(Array.from({ length: to - from + 1 }, (_, i) => ["eth_getBlockByNumber", ["0x" + (from + i).toString(16), true]]));
      for (const b of blocks) {
        const n = Number(b.number), miner = b.miner.toLowerCase();
        const sub = n === 0 ? 0n : rewardAt(n), f = await blockFees(b);
        issued += sub; burned += f.burned; fees += f.toMiner; tips += f.tips; S.txs += b.transactions.length;
        if (n > 0) { const m = (S.miners[miner] ||= { blocks: 0, earned: "0", last: 0 }); m.blocks++; m.earned = (BigInt(m.earned) + sub + f.toMiner + f.tips).toString(); m.last = n; }
        S.recent.unshift({ n, hash: b.hash, miner, time: Number(b.timestamp), txs: b.transactions.length, gasUsed: Number(b.gasUsed), baseFee: BigInt(b.baseFeePerGas || "0x0").toString(), difficulty: BigInt(b.difficulty).toString(), subsidy: sub.toString(), burned: f.burned.toString(), fees: (f.toMiner + f.tips).toString() });
        S.height = n;
      }
      S.recent = S.recent.slice(0, 60);
      Object.assign(S, { issued: issued.toString(), burned: burned.toString(), feesToMiners: fees.toString(), tips: tips.toString() });
    }
    fs.writeFileSync(STATE, JSON.stringify(S));
    lastError = "";
  } catch (e) { lastError = e.message; nodeOk = false; }
  indexing = false;
}
setInterval(index, 3000); index();

async function chainStats() {
  const r = S.recent, n = Math.min(r.length - 1, 30);
  const avg = n > 0 ? (r[0].time - r[n].time) / n : 0;
  const diff = r[0] ? BigInt(r[0].difficulty) : 0n;
  const dead = nodeOk ? BigInt(await rpc("eth_getBalance", [DEAD, "latest"]).catch(() => "0x0")) : 0n;
  const issued = BigInt(S.issued), burned = BigInt(S.burned);
  const height = BigInt(Math.max(S.height, 0));
  return {
    chainId: CHAIN_ID, name: genesis.config.chainId === 46639 ? "AETERNA Chain" : CHAIN_ID === 46638 ? "AETERNA testnet" : "AETERNA devnet",
    node: nodeOk, error: lastError || undefined, height: S.height, avgBlockTime: avg, targetBlockTime: 12,
    difficulty: diff.toString(), hashrate: avg > 0 ? Number(diff) / avg : 0,
    reward: rewardAt(height + 1n).toString(), halvingEvery: halvingEvery.toString(), nextHalving: halvingEvery ? ((height / halvingEvery + 1n) * halvingEvery).toString() : null,
    scheduleCap: scheduleCap.toString(), genesisSupply: genesisSupply.toString(), issued: S.issued, burned: S.burned, feesToMiners: S.feesToMiners, tips: S.tips,
    sentToDead: dead.toString(), supply: (genesisSupply + issued - burned).toString(), circulating: (genesisSupply + issued - burned - dead).toString(), txs: S.txs,
    miners: Object.entries(S.miners).map(([a, m]) => ({ address: a, ...m })).sort((a, b) => b.blocks - a.blocks).slice(0, 20),
    recent: S.recent.slice(0, 30), extraData: Buffer.from(genesis.extraData.slice(2), "hex").toString(),
  };
}

// ---------------------------------------------------------------- RPC proxy: read methods + PQ submit only
const ALLOWED = new Set(["eth_chainId", "net_version", "eth_blockNumber", "eth_getBalance", "eth_getCode", "eth_getTransactionCount", "eth_call", "eth_estimateGas", "eth_gasPrice", "eth_maxPriorityFeePerGas", "eth_feeHistory", "eth_getBlockByNumber", "eth_getBlockByHash", "eth_getTransactionByHash", "eth_getTransactionReceipt", "eth_getLogs", "eth_sendRawTransaction", "minerva_sendRawPQTransaction", "web3_clientVersion", "eth_syncing", "net_peerCount", "eth_mining", "eth_hashrate", "eth_getStorageAt"]);
async function proxy(body) {
  const list = Array.isArray(body) ? body : [body];
  if (list.length > 50) return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "batch too large" } };
  for (const c of list) if (!ALLOWED.has(c?.method)) return { jsonrpc: "2.0", id: c?.id ?? null, error: { code: -32601, message: `method ${c?.method} is not served here` } };
  const r = await fetch(NODE, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return r.json();
}

// ---------------------------------------------------------------- bridge: remote-chain RPC + relayer status
// The remote chain (Robinhood Chain) is proxied so the bridge page works where an ISP blocks its domain.
const REMOTE_RPC = process.env.BRIDGE_REMOTE_RPC || "";
const RELAYER = process.env.BRIDGE_RELAYER_URL || "";
const REMOTE_ALLOWED = new Set(["eth_chainId", "net_version", "eth_blockNumber", "eth_getBalance", "eth_getCode", "eth_getTransactionCount", "eth_call", "eth_estimateGas", "eth_gasPrice", "eth_maxPriorityFeePerGas", "eth_feeHistory", "eth_getBlockByNumber", "eth_getTransactionByHash", "eth_getTransactionReceipt", "eth_sendRawTransaction"]);
async function remoteProxy(body) {
  if (!REMOTE_RPC) throw new Error("bridge remote RPC not configured");
  const list = Array.isArray(body) ? body : [body];
  if (list.length > 20) return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "batch too large" } };
  for (const c of list) if (!REMOTE_ALLOWED.has(c?.method)) return { jsonrpc: "2.0", id: c?.id ?? null, error: { code: -32601, message: `method ${c?.method} is not served here` } };
  const r = await fetch(REMOTE_RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return r.json();
}
async function relayerGet(p) {
  if (!RELAYER) throw new Error("bridge relayer not configured");
  if (!/^\/bridge\/(status|messages\/0x[0-9a-fA-F]{64}|finality\/[\w-]+\/0x[0-9a-fA-F]{64})$/.test(p)) throw new Error("not found");
  const r = await fetch(RELAYER + p, { signal: AbortSignal.timeout(8000) });
  return { code: r.status, body: await r.json() };
}

// ---------------------------------------------------------------- owner panel (/owner/): CA, buyback and burn, dev burn
// Loaded on first use. Every /api/panel call except sign-in needs the session from signing with an owner wallet.
let PANEL = null;
const panel = async () => (PANEL ||= await import("./panel.mjs"));
const panelMiss = new Map();
function panelBlocked(ip) { const v = panelMiss.get(ip); return v && v.n >= 10 && Date.now() - v.t < 600_000; }
function panelMissed(ip) { const v = panelMiss.get(ip) || { n: 0, t: Date.now() }; if (Date.now() - v.t > 600_000) { v.n = 0; v.t = Date.now(); } v.n++; panelMiss.set(ip, v); if (panelMiss.size > 5000) panelMiss.clear(); }
async function panelRoute(p, req, ip) {
  if (panelBlocked(ip)) throw Object.assign(new Error("Too many failed sign-ins. Wait 10 minutes."), { status: 429 });
  const P = await panel();
  const body = req.method === "POST" ? JSON.parse((await readBody(req)) || "{}") : {};
  if (p === "/api/panel/open") return { claimOpen: P.claimOpen() };
  if (p === "/api/panel/nonce" && req.method === "POST") return P.authNonce(body.wallet);
  if (p === "/api/panel/verify" && req.method === "POST") { try { return P.authVerify(body.wallet, body.nonce, body.signature); } catch (e) { panelMissed(ip); throw Object.assign(e, { status: 401 }); } }
  // an ended session is not a guess (sessions are 256-bit random), so it never counts toward the lockout
  if (!P.sessionOk(String(req.headers["x-panel-key"] || ""))) { throw Object.assign(new Error("Your session ended. Connect the wallet again."), { status: 401 }); }
  if (p === "/api/panel/status") return P.status();
  if (p === "/api/panel/token" && req.method === "POST") return P.saveToken(body);
  if (p === "/api/panel/owner-quote" && req.method === "POST") return P.ownerBuyQuote(body.usd, body.wallet);
  if (p === "/api/panel/owner-devburn" && req.method === "POST") return P.ownerDevBurnTx(body.wallet);
  if (p === "/api/panel/owner-record" && req.method === "POST") return P.ownerRecord(body.hash);
  throw Object.assign(new Error("not found"), { status: 404 });
}

// ---------------------------------------------------------------- proof: /proof/, /proof.json, /llms.txt
let PROOF = null;
const proof = async () => (PROOF ||= (await import("./proof.mjs")).makeProof({
  rpc, chainStats, chainId: CHAIN_ID, genesis, remoteRpc: REMOTE_RPC, relayerUrl: RELAYER,
  deploymentsFile: process.env.BRIDGE_DEPLOYMENTS || "/opt/aeterna/ops/bridge/deployments/robinhood-testnet.json",
  downloadsDir: process.env.DOWNLOADS_DIR || "/var/www/aeternachain/download",
  panelToken: async () => (await panel()).publicView(),
}));
const send = (res, code, type, body) => { res.writeHead(code, { "content-type": type, "cache-control": "no-store" }); res.end(body); };

// ---------------------------------------------------------------- faucet (devnet/testnet only)
const FAUCET_SEED = process.env.FAUCET_SEED_FILE ? fs.readFileSync(process.env.FAUCET_SEED_FILE, "utf8").trim() : process.env.FAUCET_SEED || (CHAIN_ID === 46637 ? "0x" + "51".repeat(32) : "");
const FAUCET_AMOUNT = 10n * 10n ** 18n, faucetLog = new Map();
let SDK = null;
async function faucet(to, ip) {
  if (!FAUCET_SEED || CHAIN_ID === 46639) throw new Error("No faucet on mainnet.");
  if (!/^0x[0-9a-fA-F]{40}$/.test(to || "")) throw new Error("Send a 0x account address.");
  const key = to.toLowerCase(), now = Date.now();
  for (const k of [key, "ip:" + ip]) if (now - (faucetLog.get(k) || 0) < 10 * 60_000) throw new Error("One drip per address every 10 minutes.");
  SDK ||= await import("@minervaquantum/pq-native-tx").catch(() => import("../core/node_modules/@minervaquantum/pq-native-tx/dist/index.js"));
  const kp = SDK.generateMLDSA65KeyPair(FAUCET_SEED), from = SDK.deriveMinervaPQAccountAddress(kp.publicKey, SDK.MINERVA_ZERO_HASH);
  const nonce = BigInt(await rpc("eth_getTransactionCount", [from, "pending"]));
  const base = BigInt((await rpc("eth_getBlockByNumber", ["latest", false])).baseFeePerGas || "0x0");
  const s = SDK.signMinervaPQTxV1({ chainId: CHAIN_ID, nonce, gasTipCap: 1_000_000_000n, gasFeeCap: base * 2n + 1_000_000_000n, gas: 30_000n, factorySalt: SDK.MINERVA_ZERO_HASH, to, value: FAUCET_AMOUNT, data: "0x", pqPublicKey: kp.publicKey, pqPrivateKey: kp.privateKey });
  const hash = await rpc("minerva_sendRawPQTransaction", [s.rawTransaction]);
  faucetLog.set(key, now); faucetLog.set("ip:" + ip, now);
  return { hash, amount: FAUCET_AMOUNT.toString() };
}

// ---------------------------------------------------------------- http
const json = (res, code, obj) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(obj)); };
const readBody = (req) => new Promise((ok, bad) => { let s = ""; req.on("data", (d) => { s += d; if (s.length > 2e6) { bad(new Error("too large")); req.destroy(); } }); req.on("end", () => ok(s)); });

http.createServer(async (req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  try {
    if (p === "/rpc" && req.method === "POST") return json(res, 200, await proxy(JSON.parse(await readBody(req))));
    if (p === "/api/chain") return json(res, 200, await chainStats());
    if (p === "/api/faucet" && req.method === "POST") { const { to } = JSON.parse(await readBody(req)); return json(res, 200, await faucet(to, process.env.TRUST_PROXY ? String(req.headers["x-real-ip"] || req.socket.remoteAddress) : req.socket.remoteAddress)); }
    if (p === "/genesis.json") return json(res, 200, genesis);
    if (p === "/api/token") return json(res, 200, await (await panel()).publicView());
    if (p === "/proof.json") return json(res, 200, await (await proof()).data());
    if (p === "/proof" || p === "/proof/") { const P = await proof(); return send(res, 200, "text/html; charset=utf-8", P.html(await P.data())); }
    if (p === "/llms.txt") { const P = await proof(); return send(res, 200, "text/plain; charset=utf-8", P.llms(await P.data())); }
    if (p.startsWith("/api/panel/")) { const ip = process.env.TRUST_PROXY ? String(req.headers["x-real-ip"] || req.socket.remoteAddress) : req.socket.remoteAddress; try { return json(res, 200, await panelRoute(p, req, ip)); } catch (e) { return json(res, e.status || 400, { error: e.shortMessage || e.message }); } }
    if (p === "/rpc-remote" && req.method === "POST") return json(res, 200, await remoteProxy(JSON.parse(await readBody(req))));
    if (p.startsWith("/bridge-api/")) { const r = await relayerGet(p.slice("/bridge-api".length)); return json(res, r.code, r.body); }
  } catch (e) { return json(res, 400, { error: e.message }); }
  if (p.endsWith("/")) p += "index.html";
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end("not found"); }
  res.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
}).listen(port, process.env.HOST || "0.0.0.0", () => console.log(`AETERNA site on http://127.0.0.1:${port} · node ${NODE} · chain ${CHAIN_ID}`));
