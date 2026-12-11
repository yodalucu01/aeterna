// AETERNA owner panel (/owner/). Ported from the Olympus Vault studio: sign in with the owner wallet,
// post the CA, buy back and burn, burn the dev supply. The owner's own wallet signs every transaction.
(function () {
  const $ = (i) => document.getElementById(i);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  let KEY = sessionStorage.aetPanelKey || "", S = null, postTouched = false, PROV = null, ACCT = "", timer = null;
  const CHAIN = "0x1237"; // Robinhood Chain, 4663

  function sessionEnded(msg) {
    KEY = ""; sessionStorage.removeItem("aetPanelKey"); clearInterval(timer);
    $("app").hidden = true; $("gate").hidden = false;
    const m = $("cm"); m.className = "fine msg bad"; m.textContent = msg || "Your session ended. Connect the wallet again.";
  }
  const api = async (p, o = {}) => {
    if (!KEY) throw Object.assign(new Error("Connect the wallet again."), { status: 401 });
    const r = await fetch("/api/panel" + p, { ...o, headers: { "x-panel-key": KEY, "content-type": "application/json" } });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) sessionEnded(j.error);
    if (!r.ok) throw Object.assign(new Error(j.error || "Request failed"), { status: r.status });
    return j;
  };
  const say = (id, t, ok) => { const m = $(id); m.textContent = t; m.className = "fine msg " + (t ? (ok ? "ok" : "bad") : ""); };
  const usd = (v) => (v == null ? "—" : "$" + Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 }));
  const num = (v, d = 4) => (v == null ? "—" : Number(v).toLocaleString("en-US", { maximumFractionDigits: d }));
  const txl = (h) => (h ? `<a class="ul" href="${S.explorer}/tx/${esc(h)}" target="_blank" rel="noopener">${esc(h.slice(0, 10))}…</a>` : "—");
  const walletErr = (x) => (x && x.code === 4001 ? "You cancelled in the wallet." : (x && (x.shortMessage || x.message)) || "Failed.");

  // ---- 01 · token + the launch post (X counts every link as 23 characters)
  const xLen = (t) => t.replace(/https?:\/\/\S+|\b[a-z0-9-]+\.(org|xyz|com|fun|io)\b\S*/gi, "x".repeat(23)).length;
  const defaultPost = (c) => `AETERNA is live on Robinhood Chain.\n\nA proof-of-work Layer 1 where every account is post-quantum: only ML-DSA-65 transactions, 70% of every fee burned. Public testnet and bridge are running.\n\nCA: ${c.ca}\n\naeternachain.org`;
  function renderPost() {
    const c = S.config, has = /^0x[0-9a-fA-F]{40}$/.test(c.ca || "");
    $("postBox").hidden = !has;
    const lt = $("liveTag"); lt.className = "tag " + (has ? "live" : "planned"); lt.textContent = has ? "Live on the site" : "Not live yet";
    if (!has) return;
    if (!postTouched) $("postTx").value = defaultPost(c);
    $("buyLink").href = "https://ponsfamily.com/launchpad/" + c.ca;
    $("caLink").href = S.explorer + "/token/" + c.ca;
    count();
  }
  function count() { const n = xLen($("postTx").value), el = $("postCount"); el.textContent = n + " / 280 characters on X"; el.className = "fine count" + (n > 280 ? " over" : ""); }
  $("postTx").oninput = () => { postTouched = true; count(); };
  const copy = async (text, btn, label) => { try { await navigator.clipboard.writeText(text); btn.textContent = "Copied"; } catch { btn.textContent = "Select and copy"; } setTimeout(() => (btn.textContent = label), 1600); };
  $("copyPost").onclick = () => copy($("postTx").value, $("copyPost"), "Copy post");
  $("copyCa").onclick = () => copy(S.config.ca, $("copyCa"), "Copy CA");

  function render() {
    const c = S.config;
    if (document.activeElement !== $("ca")) $("ca").value = c.ca || "";
    if (document.activeElement !== $("sym")) $("sym").value = c.symbol || "";
    renderPost();
    const T = S.totals || {};
    $("tBurn").textContent = num(T.burned, 0); $("tBuy").textContent = num(T.bought, 0) + (T.boughtUsd ? ` · ${usd(T.boughtUsd)}` : ""); $("tDev").textContent = num(T.devBurned, 0);
    if (S.error && !$("bm").textContent) say("bm", S.error, false);
    $("ht").innerHTML = S.history.map((h) => `<tr><td>${esc(h.t.slice(0, 16).replace("T", " "))}</td><td>${h.kind === "devburn" ? "Dev burn" : "Buyback"}</td><td>${h.usd != null ? usd(h.usd) : "—"}</td><td>${num(h.burned, 0)}</td><td>${txl(h.burnTx)}</td></tr>`).join("") || '<tr><td colspan="5">No burns yet.</td></tr>';
    $("lt").innerHTML = S.logs.map((l) => `<tr><td style="white-space:nowrap">${esc(l.t.slice(5, 19).replace("T", " "))}</td><td>${esc(l.level)}</td><td>${esc(l.text)}</td></tr>`).join("") || "<tr><td>Nothing yet.</td></tr>";
  }
  async function load() { S = await api("/status"); render(); }
  async function enter() {
    try { await load(); $("gate").hidden = true; $("app").hidden = false; clearInterval(timer); timer = setInterval(() => load().catch(() => {}), 20000); }
    catch (e) { if (e.status !== 401) sessionEnded("Could not load the panel: " + e.message); }
  }

  // ---- connect wallet (EIP-6963 discovery, the injected wallet as fallback)
  const found = new Map();
  addEventListener("eip6963:announceProvider", (e) => { const d = e.detail; if (d && d.info && d.provider) found.set(d.info.uuid || d.info.rdns || d.info.name, d); });
  dispatchEvent(new Event("eip6963:requestProvider"));
  async function wallets() {
    dispatchEvent(new Event("eip6963:requestProvider")); await new Promise((r) => setTimeout(r, 250));
    const list = [...found.values()].map((d) => ({ name: d.info.name, icon: d.info.icon, provider: d.provider }));
    if (!list.length && window.ethereum) list.push({ name: "Browser wallet", icon: null, provider: window.ethereum });
    return list;
  }
  async function post(path, body) {
    const r = await fetch("/api/panel" + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "Request failed"); return j;
  }
  async function signIn(provider) {
    const cm = $("cm"); cm.className = "fine msg"; cm.textContent = "Waiting for the wallet…";
    try {
      const [account] = await provider.request({ method: "eth_requestAccounts" });
      const { nonce, message } = await post("/nonce", { wallet: account });
      cm.textContent = "Sign the message in your wallet. It is free.";
      const hex = "0x" + Array.from(new TextEncoder().encode(message), (b) => b.toString(16).padStart(2, "0")).join("");
      const signature = await provider.request({ method: "personal_sign", params: [hex, account] });
      const j = await post("/verify", { wallet: account, nonce, signature });
      PROV = provider; ACCT = account; KEY = j.token; sessionStorage.aetPanelKey = KEY; $("who").textContent = j.wallet.slice(0, 6) + "…" + j.wallet.slice(-4);
      cm.textContent = ""; enter();
    } catch (e) { cm.className = "fine msg bad"; cm.textContent = e && e.code === 4001 ? "You cancelled in the wallet." : (e && e.message) || "Could not sign in."; }
  }
  $("connect").onclick = async () => {
    const list = await wallets();
    if (!list.length) { say("cm", "No wallet found in this browser. Install MetaMask or Rabby, or open this page in your wallet's browser.", false); return; }
    if (list.length === 1) return signIn(list[0].provider);
    const box = $("wlist"); box.innerHTML = "";
    list.forEach((w) => { const b = document.createElement("button"); b.type = "button"; b.className = "wopt"; b.innerHTML = (w.icon ? `<img src="${esc(w.icon)}" alt="">` : "") + `<span>${esc(w.name)}</span>`; b.onclick = () => { box.innerHTML = ""; signIn(w.provider); }; box.append(b); });
  };
  fetch("/api/panel/open").then((r) => r.json()).then((o) => { if (o && o.claimOpen) { $("gatelead").textContent = "This panel has no owner yet. The first wallet that connects and signs becomes its only owner. Signing is free and sends nothing."; $("connect").textContent = "Connect and claim"; } }).catch(() => {});
  $("logout").onclick = (e) => { e.preventDefault(); sessionEnded("Signed out."); };
  if (KEY) enter();

  $("tf").onsubmit = async (e) => {
    e.preventDefault();
    const b = $("tf").querySelector(".btn"); b.disabled = true; b.textContent = "Saving…"; say("tm", "Saving and checking the CA on Pons…", true);
    try {
      const r = await api("/token", { method: "POST", body: JSON.stringify({ ca: $("ca").value.trim(), symbol: $("sym").value.trim() }) });
      postTouched = false;
      say("tm", r.warn || (r.config.ca ? "Saved. The CA is on the site now. Copy the post below for X." : "Saved. The CA is hidden on the site."), !r.warn);
      await load();
    } catch (x) { say("tm", x.message, false); }
    finally { b.disabled = false; b.textContent = "Save and post on the site"; }
  };

  // ---- the owner's own wallet signs every burn
  async function signer() {
    if (!PROV) { const list = await wallets(); if (!list.length) throw new Error("No wallet found in this browser. Install MetaMask or Rabby."); PROV = list[0].provider; }
    const [a] = await PROV.request({ method: "eth_requestAccounts" }); ACCT = a;
    const cur = await PROV.request({ method: "eth_chainId" }).catch(() => "");
    if (String(cur).toLowerCase() !== CHAIN) {
      try { await PROV.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN }] }); }
      catch (e) {
        if (e && (e.code === 4902 || /unrecognized|not added|unknown chain/i.test(e.message || ""))) await PROV.request({ method: "wallet_addEthereumChain", params: [{ chainId: CHAIN, chainName: "Robinhood Chain", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: ["https://rpc.mainnet.chain.robinhood.com"], blockExplorerUrls: [S.explorer] }] });
        else throw e;
      }
    }
    return ACCT;
  }
  const sendTx = (t, from) => PROV.request({ method: "eth_sendTransaction", params: [{ from, to: t.to, value: t.value || "0x0", data: t.data, ...(t.gas ? { gas: t.gas } : {}) }] });
  async function recordTx(hash, id) {
    say(id, "Sent. Waiting for the chain to confirm " + hash.slice(0, 10) + "…", true);
    for (let i = 0; i < 4; i++) {
      try { const r = await api("/owner-record", { method: "POST", body: JSON.stringify({ hash }) }); say(id, `Burned ${num(r.burned, 0)} $${S.config.symbol}. Tx ${hash.slice(0, 10)}… is on the site now.`, true); return; }
      catch (x) { if (!/not found yet/i.test(x.message) || i === 3) { say(id, x.message + " Tx " + hash, false); return; } }
    }
  }

  // 02 · buy and burn: quote first (simulated on chain), then one transaction from the wallet
  let Q = null;
  $("usd").oninput = () => { Q = null; $("bgo").disabled = true; $("bq").textContent = ""; };
  document.querySelectorAll(".usdq [data-usd]").forEach((x) => (x.onclick = () => { $("usd").value = x.dataset.usd; $("usd").oninput(); document.querySelectorAll(".usdq [data-usd]").forEach((y) => y.classList.toggle("on", y === x)); $("bquote").click(); }));
  $("bquote").onclick = async () => {
    const u = $("usd").value.trim(); if (!u) return say("bm", "Enter dollars first.", false);
    const b = $("bquote"); b.disabled = true; say("bm", "Simulating the buy on the chain…", true);
    try {
      const from = await signer(); Q = await api("/owner-quote", { method: "POST", body: JSON.stringify({ usd: u, wallet: from }) });
      $("bq").textContent = `$${Q.usd} = ${Number(Q.eth).toFixed(6)} ETH · about ${num(Q.tokens, 0)} $${Q.symbol} to 0x…dEaD · via ${Q.path}`;
      $("bgo").disabled = false; say("bm", "Quote ready. Press Buy and burn and confirm in your wallet.", true);
    } catch (x) { Q = null; $("bgo").disabled = true; say("bm", walletErr(x), false); } finally { b.disabled = false; }
  };
  $("bf").onsubmit = async (e) => {
    e.preventDefault(); if (!Q) return;
    const b = $("bgo"); b.disabled = true; say("bm", "Confirm the transaction in your wallet.", true);
    try { const from = await signer(); const hash = await sendTx(Q.tx, from); Q = null; $("usd").value = ""; $("bq").textContent = ""; await recordTx(hash, "bm"); }
    catch (x) { say("bm", walletErr(x), false); b.disabled = false; } finally { load().catch(() => {}); }
  };

  // 03 · dev burn: every token the connected wallet holds, one transfer
  let D = null;
  $("scheck").onclick = async () => {
    const b = $("scheck"); b.disabled = true; $("sgo").disabled = true; say("sm", "Reading the wallet…", true);
    try {
      const from = await signer(); D = await api("/owner-devburn", { method: "POST", body: JSON.stringify({ wallet: from }) });
      $("sq").innerHTML = `This wallet holds <b>${esc(num(D.amount, 0))} $${esc(D.symbol)}</b>. All of it goes to 0x…dEaD.`; $("sgo").disabled = false; say("sm", "", true);
    } catch (x) { D = null; $("sq").textContent = "Press Check to see what this wallet holds."; say("sm", walletErr(x), false); } finally { b.disabled = false; }
  };
  $("sgo").onclick = async () => {
    if (!D) return; const b = $("sgo"); b.disabled = true; say("sm", "Confirm the transfer in your wallet. It cannot be undone.", true);
    try { const from = await signer(); const hash = await sendTx(D.tx, from); D = null; $("sq").textContent = "Press Check to see what this wallet holds."; await recordTx(hash, "sm"); }
    catch (x) { say("sm", walletErr(x), false); b.disabled = false; } finally { load().catch(() => {}); }
  };
})();
