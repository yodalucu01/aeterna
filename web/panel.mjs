// AETERNA owner panel (/owner/): post the CA on the site, buy back and burn, and burn the dev supply.
// Ported from the Olympus Vault studio (owner-wallet mode only): the server never holds a key. It builds each transaction,
// the owner's own wallet signs it, and the server reads the receipt back so only what really reached 0x…dEaD is recorded.
// Sign-in: the owner wallet signs a one-time message (free, sends nothing). AETERNA_OWNER_WALLETS is the allowlist.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ethers } from "ethers";

const DIR = process.env.PANEL_DIR || path.join(process.cwd(), "panel-data");
fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")); } catch { return d; } };
const write = (f, v) => { const p = path.join(DIR, f), tmp = `${p}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(v, null, 1), { mode: 0o600 }); fs.renameSync(tmp, p); };

const TOKEN_SYMBOL = process.env.TOKEN_SYMBOL || "AETERNA";
const RPC = process.env.TOKEN_RPC || "https://rpc.mainnet.chain.robinhood.com";
const provider = new ethers.JsonRpcProvider(RPC, Number(process.env.TOKEN_CHAIN_ID || 4663), { staticNetwork: true, cacheTimeout: -1, pollingInterval: 500 });
export const EXPLORER = process.env.TOKEN_EXPLORER || "https://explorer.mainnet.chain.robinhood.com";
// Pons v2 and Uniswap v4 on Robinhood Chain (same addresses the Olympus panel burns through)
const FACTORY = "0x7eD598BcEf8bd9Edd8C97A195C6d13f40801EC7e", HOOK = "0xE5e702641Ea86F4ae6cC3cDaeD2B886f976Be044";
const ROUTER = "0x8876789976dEcBfCbBbe364623C63652db8C0904", POOL_MANAGER = "0x8366a39CC670B4001A1121B8F6A443A643e40951";
export const DEAD = "0x000000000000000000000000000000000000dEaD";
const POOL_CREATED = 2, BPS = 10_000n, SLIPPAGE_BPS = 500n;
const MAX_USD = Number(process.env.BURN_MAX_USD || 500);
const FACTORY_ABI = [
  "function getLaunchedToken(address token) view returns (tuple(address token, address curve, address deployer, address creatorFeeRecipient, address pairToken, uint256 graduationThreshold, uint24 poolFee, int24 tickSpacing, uint16 creatorTaxBps, bool buybackEnabled, uint8 phase, uint256 sweptQuote, uint256 sweptTokens, uint256 sweptAt, bool exists))",
  "function getLaunchFeePolicy(address token) view returns (tuple(address protocolFeeRecipient, uint16 protocolFeeShareBps, uint16 buybackBurnBps, uint16 hookFeeBps, uint16 maxInternalPriceImpactBps))",
];
const CURVE_ABI = [
  "function buy(uint256 quoteIn, uint256 minTokensOut, address recipient) payable returns (uint256)",
  "function getReserves() view returns (uint256 quoteReserve, uint256 tokenReserve)", "function sellableTokens() view returns (uint256)",
  "function feeBps() view returns (uint256)", "function creatorTaxBps() view returns (uint256)", "function currentSnipeTaxBps(address recipient) view returns (uint256)",
];
const ERC20 = ["function balanceOf(address) view returns (uint256)", "function transfer(address to, uint256 amount) returns (bool)", "function symbol() view returns (string)"];
const isAddr = (a) => /^0x[0-9a-fA-F]{40}$/.test(String(a || ""));
const lc = (a) => String(a || "").toLowerCase();
const hex = (n) => "0x" + BigInt(n).toString(16);

async function again(fn, tries = 5) {
  for (let i = 1; ; i++) { try { return await fn(); } catch (e) { if (["CALL_EXCEPTION", "INSUFFICIENT_FUNDS"].includes(e.code)) throw e; if (i >= tries) throw new Error(`Robinhood Chain's RPC is busy (${e.shortMessage || e.message}). Try again in a minute.`); await new Promise((r) => setTimeout(r, 1200 * i)); } }
}

// ---------------------------------------------------------------- sign in with the owner wallet
// The owner is the wallet in AETERNA_OWNER_WALLETS, or, when that is empty, the first wallet that connects and signs (saved in owner.json).
export const ownerWallets = () => { const env = (process.env.AETERNA_OWNER_WALLETS || "").split(",").map((x) => x.trim().toLowerCase()).filter(isAddr); if (env.length) return env; const o = read("owner.json", null); return o && isAddr(o.wallet) ? [lc(o.wallet)] : []; };
export const claimOpen = () => ownerWallets().length === 0;
const nonces = new Map(), SESSION_MS = 12 * 3600_000;
const tokHash = (t) => crypto.createHash("sha256").update(String(t || "")).digest("hex");
const sessions = new Map(Object.entries(read("sessions.json", {})).filter(([, v]) => v && v.exp > Date.now()));
const saveSessions = () => write("sessions.json", Object.fromEntries(sessions));
export function authNonce(wallet) {
  if (!isAddr(wallet)) throw new Error("Connect a wallet first.");
  if (!claimOpen() && !ownerWallets().includes(lc(wallet))) throw new Error(`This wallet (${ethers.getAddress(wallet)}) is not the owner of this panel. Switch to the owner wallet in your wallet app and connect again.`);
  for (const [k, v] of nonces) if (v.exp < Date.now()) nonces.delete(k);
  if (nonces.size > 500) nonces.clear();
  const nonce = crypto.randomBytes(16).toString("hex");
  const message = `AETERNA owner panel\n\n${claimOpen() ? "Claim this panel: this wallet becomes its only owner.\n" : ""}Sign in as ${ethers.getAddress(wallet)}.\nThis signature is free and sends nothing.\n\nNonce: ${nonce}\nIssued: ${new Date().toISOString()}`;
  nonces.set(nonce, { wallet: lc(wallet), message, exp: Date.now() + 5 * 60_000 });
  return { nonce, message };
}
export function authVerify(wallet, nonce, signature) {
  const n = nonces.get(String(nonce || "")); nonces.delete(String(nonce || ""));
  if (!n || n.exp < Date.now() || n.wallet !== lc(wallet)) throw new Error("The sign-in request expired. Try again.");
  let who = ""; try { who = lc(ethers.verifyMessage(n.message, String(signature || ""))); } catch {}
  if (who !== n.wallet) throw new Error("That signature does not match the wallet.");
  if (claimOpen()) { write("owner.json", { wallet: who, claimedAt: new Date().toISOString() }); log("ok", `Panel claimed by ${ethers.getAddress(who)}`); }
  if (!ownerWallets().includes(who)) throw new Error("This wallet is not the owner of this panel.");
  for (const [k, v] of sessions) if (v.exp < Date.now()) sessions.delete(k);
  const token = "s." + crypto.randomBytes(32).toString("hex");
  sessions.set(tokHash(token), { wallet: who, exp: Date.now() + SESSION_MS }); saveSessions();
  log("info", `Owner signed in: ${ethers.getAddress(who)}`);
  return { token, wallet: ethers.getAddress(who), expires: new Date(Date.now() + SESSION_MS).toISOString() };
}
export const sessionOk = (token) => { const v = sessions.get(tokHash(token)); return !!v && v.exp > Date.now() && ownerWallets().includes(v.wallet); };

// ---------------------------------------------------------------- log, history
let logs = read("log.json", []);
function log(level, text) { logs = [{ t: new Date().toISOString(), level, text }, ...logs].slice(0, 120); write("log.json", logs); console.log(`[panel] ${level} ${text}`); }
const history = () => read("history.json", []);
const sameCa = (a, b) => !!a && !!b && lc(a) === lc(b);
const doneFor = (ca) => history().filter((h) => h.status === "done" && +h.burned > 0 && sameCa(h.ca, ca));
function record(entry) { const h = history(); h.unshift({ id: crypto.randomBytes(5).toString("hex"), t: new Date().toISOString(), ca: tokenConfig().ca, ...entry }); write("history.json", h.slice(0, 500)); return h[0]; }

// ---------------------------------------------------------------- prices
let ethUsdCache = { at: 0, v: 0 };
async function ethUsd() {
  if (Date.now() - ethUsdCache.at < 60_000 && ethUsdCache.v) return ethUsdCache.v;
  for (const [url, pick] of [["https://api.coinbase.com/v2/prices/ETH-USD/spot", (j) => +j.data.amount], ["https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd", (j) => +j.ethereum.usd]]) {
    try { const v = pick(await (await fetch(url, { signal: AbortSignal.timeout(6000) })).json()); if (v > 0) { ethUsdCache = { at: Date.now(), v }; return v; } } catch {}
  }
  if (ethUsdCache.v) return ethUsdCache.v;
  throw new Error("Could not read the ETH price. Try again in a minute.");
}
const usdIn = (v) => { const n = Number(String(v ?? "").trim().replace(/^\$/, "").replace(",", ".")); if (!(n > 0)) throw new Error("Enter an amount in dollars, for example 10."); return n; };

// ---------------------------------------------------------------- token settings (what the site shows)
export const tokenConfig = () => ({ ca: "", symbol: TOKEN_SYMBOL, ...read("token.json", {}) });
const coder = ethers.AbiCoder.defaultAbiCoder();
const poolId = (token, k) => ethers.keccak256(coder.encode(["address", "address", "uint24", "int24", "address"], [ethers.ZeroAddress, token, k.fee, k.tickSpacing, k.hooks]));
async function launchOf(token) {
  const l = await new ethers.Contract(FACTORY, FACTORY_ABI, provider).getLaunchedToken(token);
  if (!l?.exists) return null;
  return { curve: l.curve, pairToken: l.pairToken, phase: Number(l.phase), creatorTaxBps: BigInt(l.creatorTaxBps), pool: { fee: Number(l.poolFee), tickSpacing: Number(l.tickSpacing), hooks: HOOK } };
}
export async function saveToken({ ca, symbol }) {
  const out = { ...tokenConfig() };
  if (ca !== undefined) { const c = String(ca).trim(); if (c === "") out.ca = ""; else { if (!ethers.isAddress(c)) throw new Error("That is not a contract address."); out.ca = ethers.getAddress(c); } }
  if (symbol !== undefined) { const s = String(symbol).trim().replace(/^\$/, "").toUpperCase(); if (!/^[A-Z0-9]{1,12}$/.test(s)) throw new Error("Ticker: 1 to 12 letters or digits."); out.symbol = s; }
  write("token.json", out); cache = null;
  let warn = null;
  if (out.ca) {
    const l = await Promise.race([again(() => launchOf(out.ca), 3).catch(() => null), new Promise((r) => setTimeout(() => r(undefined), 12_000))]);
    if (l === undefined) warn = "Saved. The chain was slow to confirm this CA on Pons; check that it is the right address.";
    else if (!l) warn = "Saved, but the Pons factory has no launch for this address. Check the CA.";
  }
  log("info", `Token set: ${out.ca || "(none)"} $${out.symbol}`);
  return { config: out, warn };
}

// ---------------------------------------------------------------- quotes
const minOut = (expected, feeBps = 0n) => (expected * (BPS - feeBps) * (BPS - SLIPPAGE_BPS)) / (BPS * BPS);
async function quoteCurve(curveAddr, quoteIn, recipient) {
  const c = new ethers.Contract(curveAddr, CURVE_ABI, provider);
  const [[qr, tr], sellable, fee, tax, snipe0] = await Promise.all([c.getReserves(), c.sellableTokens(), c.feeBps(), c.creatorTaxBps(), c.currentSnipeTaxBps(recipient)]);
  const snipe = snipe0 > BPS - fee - tax - 100n ? BPS - fee - tax - 100n : snipe0;
  const net = quoteIn - (quoteIn * fee) / BPS - (quoteIn * tax) / BPS - (snipe > 0n ? (quoteIn * snipe) / BPS : 0n);
  const out = (net * tr) / (qr + net);
  return out <= sellable ? out : sellable;
}
async function quoteV4(token, key, amountIn) {
  const m = new ethers.Contract(POOL_MANAGER, ["function extsload(bytes32 slot) view returns (bytes32)"], provider);
  const state = BigInt(ethers.keccak256(coder.encode(["bytes32", "uint256"], [poolId(token, key), 6n])));
  const [slot0, liq] = await Promise.all([m.extsload(ethers.toBeHex(state, 32)), m.extsload(ethers.toBeHex(state + 3n, 32))]);
  const P = BigInt(slot0) & ((1n << 160n) - 1n), L = BigInt(liq) & ((1n << 128n) - 1n), Q96 = 1n << 96n;
  if (!P || !L) throw new Error("The Uniswap v4 pool has no price or liquidity yet.");
  return (L * (P - (L * Q96 * P) / (L * Q96 + amountIn * P))) / Q96;
}
function v4BuyToDead(token, amountIn, key, min) {
  const swap = coder.encode(["tuple(tuple(address,address,uint24,int24,address),bool,uint128,uint128,bytes)"], [[[ethers.ZeroAddress, token, key.fee, key.tickSpacing, key.hooks], true, amountIn, min, "0x"]]);
  // V4_SWAP: SWAP_EXACT_IN_SINGLE, SETTLE_ALL (pay ETH), TAKE (every token bought straight to 0x…dEaD)
  const input = coder.encode(["bytes", "bytes[]"], ["0x060c0e", [swap, coder.encode(["address", "uint256"], [ethers.ZeroAddress, amountIn]), coder.encode(["address", "address", "uint256"], [token, DEAD, 0n])]]);
  return new ethers.Interface(["function execute(bytes commands, bytes[] inputs, uint256 deadline) payable"]).encodeFunctionData("execute", ["0x10", [input], Math.floor(Date.now() / 1000) + 600]);
}
const TRANSFER = ethers.id("Transfer(address,address,uint256)");

/** A buy whose tokens go straight to 0x…dEaD in the same transaction, sized in dollars, for the owner's wallet to sign. */
export async function ownerBuyQuote(usdRaw, wallet) {
  const cfg = tokenConfig(); if (!ethers.isAddress(cfg.ca)) throw new Error("Post the CA first.");
  if (!isAddr(wallet)) throw new Error("Connect the owner wallet first.");
  const usd = usdIn(usdRaw); if (usd > MAX_USD) throw new Error(`At most $${MAX_USD} per buy and burn.`);
  const token = ethers.getAddress(cfg.ca), from = ethers.getAddress(wallet);
  const l = await again(() => launchOf(token));
  if (!l) throw new Error("The Pons factory has no launch for this CA.");
  if (l.pairToken !== ethers.ZeroAddress) throw new Error("Only native ETH Pons launches are supported.");
  if (l.phase !== 0 && l.phase !== POOL_CREATED) throw new Error(`The launch is moving from the curve to its pool (phase ${l.phase}). Try again in a minute.`);
  const price = await ethUsd(), value = ethers.parseEther((usd / price).toFixed(18));
  let tx, expected;
  if (l.phase === POOL_CREATED) {
    const fee = BigInt((await again(() => new ethers.Contract(FACTORY, FACTORY_ABI, provider).getLaunchFeePolicy(token))).hookFeeBps) + l.creatorTaxBps;
    expected = await again(() => quoteV4(token, l.pool, value)); const min = minOut(expected, fee);
    tx = { to: ROUTER, value, data: v4BuyToDead(token, value, l.pool, min) };
  } else {
    expected = await again(() => quoteCurve(l.curve, value, DEAD)); const min = minOut(expected);
    tx = { to: l.curve, value, data: new ethers.Interface(CURVE_ABI).encodeFunctionData("buy", [value, min, DEAD]) };
  }
  // run it on the latest block first (with enough ETH lent to the wallet), so a buy that would fail costs nothing
  let gas = null;
  try {
    const r = await provider.send("eth_simulateV1", [{ blockStateCalls: [{ stateOverrides: { [from]: { balance: hex(value + 10n ** 18n) } }, calls: [{ from, to: tx.to, data: tx.data, value: hex(value) }] }] }, "latest"]);
    const c = r?.[0]?.calls?.[0];
    if (c && c.status !== "0x1") throw new Error("The buy would fail right now" + (c.error?.message ? ": " + String(c.error.message).slice(0, 160) : "."));
    if (c) {
      const toDead = (c.logs || []).filter((g) => lc(g.address) === lc(token) && g.topics[0] === TRANSFER && lc(g.topics[2]).endsWith(DEAD.slice(2).toLowerCase())).reduce((a, g) => a + BigInt(g.data), 0n);
      if (!toDead) throw new Error("The simulation sent no tokens to 0x…dEaD, so nothing would burn.");
      expected = toDead; gas = (BigInt(c.gasUsed) * 13n) / 10n + 20_000n;
    }
  } catch (e) { if (/would fail|nothing would burn/.test(e.message)) throw e; }
  return { usd, ethUsd: price, eth: ethers.formatEther(value), tokens: ethers.formatUnits(expected, 18), symbol: cfg.symbol,
    path: l.phase === POOL_CREATED ? "Pons pool (Uniswap v4)" : "Pons curve",
    tx: { to: tx.to, value: hex(value), data: tx.data, ...(gas ? { gas: hex(gas) } : {}) } };
}
/** The dev burn: every token the owner's wallet holds, sent to 0x…dEaD with one transfer. */
export async function ownerDevBurnTx(wallet) {
  const cfg = tokenConfig(); if (!ethers.isAddress(cfg.ca)) throw new Error("Post the CA first.");
  if (!isAddr(wallet)) throw new Error("Connect the owner wallet first.");
  const token = ethers.getAddress(cfg.ca), from = ethers.getAddress(wallet);
  const bal = await again(() => new ethers.Contract(token, ERC20, provider).balanceOf(from));
  if (!bal) throw new Error(`This wallet holds 0 $${cfg.symbol}. On Pons the deployer only holds tokens if the launch had a dev buy, so there is nothing to burn here: use Buy back and burn instead.`);
  const data = new ethers.Interface(ERC20).encodeFunctionData("transfer", [DEAD, bal]);
  let gas; try { gas = hex(((await provider.estimateGas({ from, to: token, data })) * 13n) / 10n); } catch {}
  return { symbol: cfg.symbol, amount: ethers.formatUnits(bal, 18), tx: { to: token, value: "0x0", data, ...(gas ? { gas } : {}) } };
}
/** After the owner's wallet sends a burn: read the receipt and add it to the public history (only what really reached 0x…dEaD). */
export async function ownerRecord(hashRaw) {
  const cfg = tokenConfig(); if (!ethers.isAddress(cfg.ca)) throw new Error("The CA is not set yet.");
  const hash = lc(String(hashRaw || "").trim()); if (!/^0x[0-9a-f]{64}$/.test(hash)) throw new Error("That is not a transaction hash.");
  const have = history().find((h) => lc(h.burnTx) === hash); if (have) return have;
  let rc = null; for (let i = 0; i < 12 && !rc; i++) { rc = await provider.getTransactionReceipt(hash).catch(() => null); if (!rc) await new Promise((s) => setTimeout(s, 2500)); }
  if (!rc) throw new Error("Transaction not found yet. Press Refresh in a few seconds.");
  if (rc.status !== 1) throw new Error("That transaction failed on chain. Nothing was burned.");
  let amount = 0n;
  for (const g of rc.logs) if (lc(g.address) === lc(cfg.ca) && g.topics[0] === TRANSFER && g.topics.length === 3 && lc(g.topics[2]).endsWith(DEAD.slice(2).toLowerCase())) amount += BigInt(g.data);
  if (!amount) throw new Error(`No $${cfg.symbol} went to 0x…dEaD in that transaction.`);
  const tx = await again(() => provider.getTransaction(hash)), paid = tx.value || 0n, kind = paid > 0n ? "buyback" : "devburn";
  const price = paid > 0n ? await ethUsd().catch(() => null) : null;
  const e = record({ kind, status: "done", wallet: lc(tx.from), burned: ethers.formatUnits(amount, 18), burnTx: hash, ...(kind === "buyback" ? { spentEth: ethers.formatEther(paid), usd: price ? +(Number(ethers.formatEther(paid)) * price).toFixed(2) : 0 } : {}) });
  cache = null;
  log("ok", `${kind === "buyback" ? "Bought and burned" : "Dev burn:"} ${ethers.formatUnits(amount, 18)} $${cfg.symbol} (${hash})`);
  return e;
}

// ---------------------------------------------------------------- views
const totalsFor = (ca) => {
  const done = doneFor(ca), buys = done.filter((h) => h.kind === "buyback"), dev = done.filter((h) => h.kind === "devburn");
  const sum = (xs, k) => xs.reduce((a, h) => a + Number(h[k] || 0), 0);
  return { burned: String(sum(done, "burned")), bought: String(sum(buys, "burned")), buybacks: buys.length, boughtUsd: +sum(buys, "usd").toFixed(2), devBurned: String(sum(dev, "burned")), devBurns: dev.length };
};
let cache = null, lastDead = null;
/** Public: what the site shows (CA, buy link, burns). */
export async function publicView() {
  if (cache && Date.now() - cache.at < 60_000) return cache.v;
  const cfg = tokenConfig(); let v = { live: false, symbol: cfg.symbol };
  if (cfg.ca) {
    let dead = null; try { dead = ethers.formatUnits(await again(() => new ethers.Contract(cfg.ca, ERC20, provider).balanceOf(DEAD), 2), 18); lastDead = { ca: cfg.ca, dead }; } catch { if (lastDead?.ca === cfg.ca) dead = lastDead.dead; }
    v = { live: true, ca: cfg.ca, symbol: cfg.symbol, buy: `https://ponsfamily.com/launchpad/${cfg.ca}`, chart: `https://www.geckoterminal.com/robinhood/tokens/${cfg.ca}`, explorer: EXPLORER, deadBalance: dead, totals: totalsFor(cfg.ca),
      burns: doneFor(cfg.ca).slice(0, 10).map(({ t, kind, burned, usd, burnTx }) => ({ t, kind, burned, usd: usd ?? null, burnTx })) };
  }
  cache = { at: Date.now(), v }; return v;
}
/** Owner: settings, live price and phase, history and log. */
export async function status() {
  const cfg = tokenConfig(), out = { config: cfg, explorer: EXPLORER, maxUsd: MAX_USD, totals: totalsFor(cfg.ca), logs: logs.slice(0, 40), history: history().filter((h) => sameCa(h.ca, cfg.ca)).slice(0, 30) };
  const reads = (async () => {
    out.ethUsd = await ethUsd().catch(() => null);
    if (ethers.isAddress(cfg.ca)) { const l = await again(() => launchOf(cfg.ca), 3).catch(() => null); out.onPons = !!l; out.phase = l ? (l.phase === POOL_CREATED ? "Uniswap v4 pool" : l.phase === 0 ? "Pons curve" : "graduating") : null; }
  })();
  reads.catch(() => {});
  const timedOut = await Promise.race([reads.then(() => false), new Promise((r) => setTimeout(() => r(true), 10_000))]).catch(() => false);
  if (timedOut) out.error = "The chain is slow right now; numbers fill in on the next refresh.";
  return out;
}
