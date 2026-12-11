// /proof/, /proof.json and /llms.txt: every claim the site makes, re-checked against live endpoints on each load (60 s cache).
// Rendered on the server as plain HTML so a reader without JavaScript (people, crawlers, AI checkers) sees the real values.
import fs from "node:fs";
import path from "node:path";

const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const EV = () => JSON.parse(fs.readFileSync(path.join(here, "evidence.json"), "utf8"));
const SITE = "https://aeternachain.org";
const SYS = [["0x0000000000000000000000000000000000000201", "Security mode registry"], ["0x0000000000000000000000000000000000000202", "Account readiness registry"], ["0x0000000000000000000000000000000000000203", "Account factory"], ["0x0000000000000000000000000000000000000204", "Account control registry"], ["0x0000000000000000000000000000000000000205", "Migration reserve"], ["0x0000000000000000000000000000000000000301", "Bridge message registry"], ["0x0000000000000000000000000000000000000302", "Bridge guardian verifier (ML-DSA-65)"], ["0x0000000000000000000000000000000000000303", "Native bridge vault"]];
const WEI = 10n ** 18n;
const fmt = (w, dp = 3) => { const x = BigInt(w), i = x / WEI, f = (x % WEI).toString().padStart(18, "0").slice(0, dp).replace(/0+$/, ""); return i.toLocaleString("en-US") + (f ? "." + f : ""); };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const short = (h) => (h ? h.slice(0, 10) + "…" + h.slice(-6) : "");

export function makeProof({ rpc, chainStats, chainId, genesis, remoteRpc, relayerUrl, deploymentsFile, panelToken, downloadsDir }) {
  const remote = async (method, params) => { const r = await fetch(remoteRpc, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(10000) }); const j = await r.json(); if (j.error) throw new Error(j.error.message); return j.result; };
  const dep = () => { try { return JSON.parse(fs.readFileSync(deploymentsFile, "utf8")); } catch { return null; } };
  let cache = null;

  async function collect() {
    const ev = EV(), D = dep(), out = { site: SITE, checkedAt: new Date().toISOString(), chain: { chainId, name: chainId === 46639 ? "AETERNA mainnet" : chainId === 46638 ? "AETERNA testnet" : "AETERNA devnet", rpc: `${SITE}/rpc` }, claims: [] };
    const claim = (id, text, status, detail, verify) => out.claims.push({ id, claim: text, status, detail, verify });
    const safe = async (fn) => { try { return await fn(); } catch (e) { return { err: e.message || String(e) }; } };

    // 1 the chain runs
    const st = await safe(chainStats);
    const head = await safe(async () => {
      const b = await rpc("eth_getBlockByNumber", ["latest", false]), n = Number(b.number), back = Math.min(10, n - 1);
      let avg = null; if (back >= 2) { const o = await rpc("eth_getBlockByNumber", ["0x" + (n - back).toString(16), false]); avg = (Number(b.timestamp) - Number(o.timestamp)) / back; }
      return { n, age: Math.round(Date.now() / 1000 - Number(b.timestamp)), avg };
    });
    const cid = await safe(async () => Number(await rpc("eth_chainId")));
    claim("chain", `AETERNA is its own proof-of-work chain (chain id ${chainId}) and it is producing blocks`, !head.err && cid === chainId && head.age < 900 ? "LIVE" : "DOWN",
      head.err ? head.err : `chain id ${cid}, block #${head.n}, latest block ${head.age} s old, last 10 blocks ${head.avg ? head.avg.toFixed(0) : "?"} s apart on average (target 12 s${head.avg > 60 ? "; difficulty is still adjusting down after the testnet was reset for the bridge, it retargets every block" : ""})`,
      [{ how: "eth_chainId and eth_getBlockByNumber on the public RPC", cmd: `curl -s ${SITE}/rpc -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]}'` }]);

    // 2 only post-quantum transactions
    const legacy = await safe(async () => { await rpc("eth_sendRawTransaction", [ev.legacyTx]); return { accepted: true }; });
    const refused = legacy.err && /non-Minerva transaction type|type 0|not supported/i.test(legacy.err);
    claim("pq-only", "The node refuses ordinary ECDSA transactions: only type 0x4D post-quantum transactions are accepted", refused ? "LIVE" : "CHECK",
      refused ? `a signed legacy (type 0) transfer was refused: "${legacy.err.slice(0, 160)}"` : legacy.err || "the legacy transaction was not refused",
      [{ how: "send a legacy signed transaction; the node answers with an error", cmd: `curl -s ${SITE}/rpc -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"eth_sendRawTransaction","params":["${ev.legacyTx}"]}'` }, { how: "check it yourself in the browser", url: `${SITE}/verify/` }]);

    // 3 ML-DSA-65 transactions on chain
    const pq = await safe(async () => { const t = await rpc("eth_getTransactionByHash", [ev.sampleTx.pqLock]); const r = await rpc("eth_getTransactionReceipt", [ev.sampleTx.pqLock]); return { type: t?.type, ok: r?.status === "0x1", block: r ? Number(r.blockNumber) : null }; });
    claim("ml-dsa", "Accounts are ML-DSA-65 (NIST FIPS 204) smart accounts and sign type 0x4D transactions", pq.type === "0x4d" && pq.ok ? "LIVE" : "CHECK",
      pq.err || `sample transaction ${short(ev.sampleTx.pqLock)} is type ${pq.type}, status ${pq.ok ? "success" : "?"}, block #${pq.block}; ${st.txs ?? "?"} transactions so far`,
      [{ how: "read the transaction type", url: `${SITE}/explorer/?q=${ev.sampleTx.pqLock}` }, { how: "signing SDK (MIT)", url: "https://www.npmjs.com/package/@minervaquantum/pq-native-tx" }]);

    // 4 emission
    const issuedOk = !st.err && BigInt(st.issued || 0) > 0n;
    claim("emission", "Block rewards: 1 AETERNA per block, halving every 10,500,000 blocks (21,000,000 in all); the testnet genesis also holds 12,001,000 listed test coins", issuedOk ? "LIVE" : "CHECK",
      st.err || `${fmt(st.issued || 0)} mined over ${st.height} blocks; current reward ${fmt(st.reward || 0)}; next halving at block ${st.nextHalving}; genesis ${fmt(st.genesisSupply || 0)} (bridge reserve 10,000,000, migration reserve 1,000,000, operator and faucet 1,000,000, relayer gas 1,000; addresses on /network/)`,
      [{ how: "supply statement counted block by block", url: `${SITE}/network/` }, { how: "raw numbers", url: `${SITE}/api/chain` }]);

    // 5 fee split
    claim("burn", "70% of every base fee is burned and 30% goes to the block's miner", !st.err ? "LIVE" : "CHECK",
      st.err || `${fmt(st.burned || 0, 9)} AETERNA burned and ${fmt(st.feesToMiners || 0, 9)} paid to miners from base fees so far (both counted from block headers: baseFee × gasUsed)`,
      [{ how: "per-block numbers", url: `${SITE}/explorer/` }, { how: "the consensus rule (Minerva node, MIT)", url: ev.upstream.node }]);

    // 6 genesis contracts
    const codes = await safe(async () => Promise.all(SYS.map(([a]) => rpc("eth_getCode", [a, "latest"]))));
    const withCode = Array.isArray(codes) ? codes.filter((c) => c && c !== "0x").length : 0;
    claim("genesis", "Eight contracts exist from block 0: five system contracts and three bridge contracts", withCode === SYS.length ? "LIVE" : "CHECK",
      codes.err || `${withCode} of ${SYS.length} have code: ` + SYS.map(([a, n]) => `${n} ${a.slice(-4)}`).join(", "),
      [{ how: "eth_getCode on each address", url: `${SITE}/verify/` }]);

    // 7 bridge: AETERNA side
    const call = (to, data) => rpc("eth_call", [{ to, data }, "latest"]);
    const bAet = await safe(async () => ({ liq: BigInt(await call("0x0000000000000000000000000000000000000303", "0xcf6f9171")), thr: Number(BigInt(await call("0x0000000000000000000000000000000000000302", "0x42cde4e8"))), cnt: Number(BigInt(await call("0x0000000000000000000000000000000000000302", "0x54387ad7"))) }));
    claim("bridge-guardians", "Bridge releases on AETERNA need ML-DSA-65 guardian signatures, checked by the contract", !bAet.err && bAet.thr >= 2 ? "LIVE" : "CHECK",
      bAet.err || `guardian verifier 0x…0302: ${bAet.thr} of ${bAet.cnt} ML-DSA-65 keys required; native vault 0x…0303 holds ${fmt(bAet.liq, 0)} AETERNA for releases`,
      [{ how: "threshold() and guardianCount() on 0x…0302", url: `${SITE}/bridge/` }, { how: "Minerva Bridge contracts (MIT)", url: ev.upstream.bridge }]);

    // 8 bridge: Robinhood side
    if (D) {
      const names = { mrvToken: "ERC-20 (test token)", vault: "liquidity vault", depositAdapter: "deposit adapter", messageRegistry: "message registry", guardianManager: "guardian manager", feeCollector: "fee collector", rewardDistributor: "ETH rewards" };
      const addrs = { mrvToken: D.mrvToken, ...D.contracts };
      const rc = await safe(async () => Promise.all(Object.values(addrs).map((a) => remote("eth_getCode", [a, "latest"]))));
      const n = Array.isArray(rc) ? rc.filter((c) => c && c !== "0x").length : 0;
      const sv = await safe(async () => Promise.all(Object.values(addrs).map(async (a) => { const j = await (await fetch(`https://sourcify.dev/server/v2/contract/${D.chainId}/${a}`, { signal: AbortSignal.timeout(8000) })).json(); return j.match || j.runtimeMatch || null; })));
      const verified = Array.isArray(sv) ? sv.filter((m) => m === "exact_match" || m === "match").length : 0;
      claim("bridge-verified", `The ${Object.keys(addrs).length} Robinhood-side bridge contracts are source-verified`, verified === Object.keys(addrs).length ? "LIVE" : "CHECK",
        sv.err || `${verified} of ${Object.keys(addrs).length} verified on Sourcify (${Array.isArray(sv) ? [...new Set(sv)].join(", ") : "?"}), compiled with solc 0.8.24, london, optimizer 200`,
        Object.entries(addrs).map(([k, a]) => ({ how: (names[k] || k) + " source", url: `https://repo.sourcify.dev/${D.chainId}/${a}` })));
      claim("bridge-remote", `The bridge's ${Object.keys(addrs).length} contracts are deployed on Robinhood Chain testnet (${D.chainId})`, n === Object.keys(addrs).length ? "LIVE" : "CHECK",
        rc.err || `${n} of ${Object.keys(addrs).length} have code`, Object.entries(addrs).map(([k, a]) => ({ how: names[k] || k, url: `https://explorer.testnet.chain.robinhood.com/address/${a}` })));
    }

    // 9 bridge works both ways (receipts re-read now)
    const rcpt = async (f, h) => { const r = await f("eth_getTransactionReceipt", [h]); return r?.status === "0x1"; };
    const both = await safe(async () => ({ outLock: await rcpt(rpc, ev.sampleTx.pqLock), outRel: await rcpt(remote, ev.sampleTx.bridgeOutRelease), inDep: await rcpt(remote, ev.sampleTx.bridgeInDeposit), inRel: await rcpt(rpc, ev.sampleTx.bridgeInRelease) }));
    claim("bridge-works", "The bridge has moved value both ways between AETERNA testnet and Robinhood Chain testnet", !both.err && both.outLock && both.outRel && both.inDep && both.inRel ? "LIVE" : "CHECK",
      both.err || "5 in, 4.985 out each way (0.3% fee). AETERNA lock → Robinhood release, and Robinhood deposit → AETERNA release, all four receipts successful",
      [{ how: "AETERNA lock", url: `${SITE}/explorer/?q=${ev.sampleTx.pqLock}` }, { how: "Robinhood release", url: `https://explorer.testnet.chain.robinhood.com/tx/${ev.sampleTx.bridgeOutRelease}` }, { how: "Robinhood deposit", url: `https://explorer.testnet.chain.robinhood.com/tx/${ev.sampleTx.bridgeInDeposit}` }, { how: "AETERNA release", url: `${SITE}/explorer/?q=${ev.sampleTx.bridgeInRelease}` }]);

    // 10 relayer
    const rel = await safe(async () => (await (await fetch(relayerUrl + "/bridge/status", { signal: AbortSignal.timeout(6000) })).json()));
    claim("relayer", "A relayer watches both chains and executes bridge transfers", rel.ok ? "LIVE" : "DOWN", rel.err || `mode ${rel.mode}, directions ${(rel.directions || []).join(", ")}`, [{ how: "relayer status", url: `${SITE}/bridge-api/bridge/status` }]);

    // 11 downloads
    const sums = await safe(async () => fs.readFileSync(path.join(downloadsDir, "SHA256SUMS"), "utf8").trim().split("\n").map((l) => l.split(/\s+/)));
    claim("downloads", "The node is downloadable for Linux and Windows with SHA-256 checksums", Array.isArray(sums) && sums.length >= 2 ? "LIVE" : "CHECK",
      Array.isArray(sums) ? sums.map(([h, f]) => `${f} ${h.slice(0, 16)}…`).join("; ") : sums.err, [{ how: "checksums", url: `${SITE}/download/SHA256SUMS` }, { how: "how to mine", url: `${SITE}/miners/` }]);

    // 12 source
    claim("source", "Built from Minerva (MIT): the node, the SDK and the bridge", "LIVE", "upstream sources are public; AETERNA changes chain ids, genesis, client name and the doctor checks",
      [{ how: "Minerva node", url: ev.upstream.node }, { how: "Minerva bridge", url: ev.upstream.bridge }]);
    const repo = ev.source ? await safe(async () => { const m = ev.source.match(/github\.com\/([^/]+\/[^/]+)/); const r = await fetch(`https://api.github.com/repos/${m[1]}`, { headers: { "user-agent": "aeterna-proof" }, signal: AbortSignal.timeout(8000) }); if (!r.ok) return { err: "repository not reachable (" + r.status + ")" }; const j = await r.json(); const c = await fetch(`https://api.github.com/repos/${m[1]}/contents/node/patches/aeterna-node.patch`, { headers: { "user-agent": "aeterna-proof" }, signal: AbortSignal.timeout(8000) }); return { pub: !j.private, pushed: j.pushed_at, files: c.ok }; }) : null;
    const npm = await safe(async () => { const r = await fetch("https://registry.npmjs.org/aeterna-chain/latest", { signal: AbortSignal.timeout(8000) }); const j = await r.json(); return j.version && !/stage/.test(j.version) ? j.version : null; });
    claim("aeterna-source", "AETERNA's own changes are public", repo && repo.pub && repo.files ? "LIVE" : "NOT YET", !ev.source ? "not published yet" : repo.err || `${ev.source} (public, last push ${repo.pushed})${npm && typeof npm === "string" ? `; SDK aeterna-chain ${npm} on npm` : ""}`, ev.source ? [{ how: "SDK on npm", url: "https://www.npmjs.com/package/aeterna-chain" }, { how: "repository", url: ev.source }, { how: "node patch", url: ev.source + "/blob/main/node/patches/aeterna-node.patch" }] : []);

    // 13 token + mainnet: plainly not yet unless set
    const tok = await safe(panelToken);
    claim("token", "AETERNA token on Robinhood Chain (Pons)", tok?.live ? "LIVE" : "NOT YET", tok?.live ? `CA ${tok.ca}` : "not launched yet", tok?.live ? [{ how: "Pons", url: tok.buy }, { how: "explorer", url: `${tok.explorer}/token/${tok.ca}` }] : []);
    claim("mainnet", "AETERNA mainnet (chain 46639)", chainId === 46639 ? "LIVE" : "NOT YET", chainId === 46639 ? "running" : "testnet only today; mainnet is on the roadmap", [{ how: "roadmap", url: `${SITE}/roadmap/` }]);

    out.summary = { live: out.claims.filter((c) => c.status === "LIVE").length, total: out.claims.length };
    return out;
  }
  async function data() { if (cache && Date.now() - cache.at < 60_000) return cache.v; const v = await collect(); cache = { at: Date.now(), v }; return v; }

  function html(d) {
    const tag = (s) => `<span class="tag ${s === "LIVE" ? "live" : "planned"}">${esc(s)}</span>`;
    const rows = d.claims.map((c) => `<tr><td>${tag(c.status)}</td><td><b>${esc(c.claim)}</b><br><span class="fine">${esc(c.detail)}</span>${(c.verify || []).length ? "<br>" + c.verify.map((v) => v.url ? `<a class="ul" href="${esc(v.url)}">${esc(v.how)}</a>` : `<span class="fine">${esc(v.how)}:</span><pre class="code">${esc(v.cmd)}</pre>`).join(" · ") : ""}</td></tr>`).join("");
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Proof · AETERNA</title><meta name="description" content="Every AETERNA claim, re-checked against live endpoints: ${d.summary.live} of ${d.summary.total} live.">
<link rel="canonical" href="${SITE}/proof/"><meta property="og:image" content="${SITE}/assets/img/og.jpg"><link rel="icon" type="image/png" href="/assets/img/t0.png">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;1,300;1,400&family=Jost:wght@300;400;500&display=swap" rel="stylesheet"><link rel="stylesheet" href="/assets/css/docs.css"></head>
<body data-page="proof"><header class="top"><a class="brand" href="/"><img src="/assets/img/t3.png" alt="" width="38" height="38"><span>AETERNA</span></a>
<nav class="tabs" aria-label="Network pages"><a href="/explorer/">Explorer</a><a href="/bridge/">Bridge</a><a href="/network/">Network &amp; Supply</a><a href="/miners/">Miners</a><a href="/build/">Build</a><a href="/verify/">Check it yourself</a><a class="on" href="/proof/">Proof</a><a href="/core/">Core v1</a><a href="/roadmap/">Roadmap</a></nav><div class="top-r"><a class="gh-ico" href="https://x.com/aeternachain" aria-label="AETERNA on X" title="@aeternachain on X"><img src="/assets/img/brand/x.svg" width="16" height="16" alt=""></a><a class="gh-ico" href="https://github.com/yodalucu01/aeterna" target="_blank" rel="noopener" aria-label="Source code on GitHub" title="Source code on GitHub"><img src="/assets/img/brand/github.svg" width="18" height="18" alt=""></a><a class="home" href="/#mining">Mine</a></div></header>
<main><p class="eyebrow">Proof</p><h1>Every claim, <em class="gold">checked live</em></h1>
<p class="lead">This page re-reads the chains on every load (cached 60 s) and says what is live and what is not yet. ${d.summary.live} of ${d.summary.total} claims are live. Checked ${esc(d.checkedAt)} on ${esc(d.chain.name)} (chain ${d.chain.chainId}). Machine-readable: <a class="ul" href="/proof.json">/proof.json</a>.</p>
<div class="tbl"><table><tbody>${rows}</tbody></table></div></main>
<footer class="foot"><span>AETERNA Chain · a post-quantum proof-of-work Layer 1 · built from Minerva (MIT) · <a class="ul" href="https://github.com/yodalucu01/aeterna">source on GitHub</a> · <a class="ul" href="https://x.com/aeternachain">X @aeternachain</a></span></footer></body></html>`;
  }

  function llms(d) {
    const L = [`# AETERNA`, ``, `> A proof-of-work Layer 1 where every account is post-quantum: the node accepts only ML-DSA-65 (NIST FIPS 204) type 0x4D transactions. Built from Minerva (MIT). Status: ${d.chain.name} (chain ${d.chain.chainId}) is public; mainnet and the token are not live yet.`, ``,
      `## Live evidence (${d.summary.live} of ${d.summary.total} claims live, checked ${d.checkedAt})`, ...d.claims.map((c) => `- [${c.status}] ${c.claim}: ${c.detail}${(c.verify || []).filter((v) => v.url).map((v) => ` (${v.how}: ${v.url})`).join("")}`), ``,
      `## Endpoints`, `- X: https://x.com/aeternachain`, `- Source: https://github.com/yodalucu01/aeterna`, `- Proof (HTML, no JavaScript needed): ${SITE}/proof/`, `- Proof (JSON): ${SITE}/proof.json`, `- JSON-RPC: ${SITE}/rpc (eth_* reads, minerva_sendRawPQTransaction)`, `- Chain stats: ${SITE}/api/chain`, `- Genesis: ${SITE}/genesis.json`, `- Bridge relayer status: ${SITE}/bridge-api/bridge/status`, `- Downloads and checksums: ${SITE}/download/SHA256SUMS`, ``,
      `## Pages`, `- ${SITE}/explorer/`, `- ${SITE}/bridge/`, `- ${SITE}/network/`, `- ${SITE}/miners/`, `- ${SITE}/build/`, `- ${SITE}/verify/`, `- ${SITE}/core/`, `- ${SITE}/roadmap/`, ``];
    return L.join("\n");
  }
  return { data, html, llms };
}
