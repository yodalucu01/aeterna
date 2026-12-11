// Builds web/site/index.html from the user's AETERNA template (site/_template-extracted.html):
// keeps its look, fonts, CSS and effects; swaps the Minerva/MRV parts for the Robinhood Chain engine.
const fs = require("fs");
const path = require("path");
const SITE = path.join(__dirname, "site");
let h = fs.readFileSync(path.join(SITE, "_template-extracted.html"), "utf8");
let n = 0;
function rep(from, to) {
  if (typeof from === "string") { if (!h.includes(from)) throw new Error("not found: " + from.slice(0, 80)); h = h.split(from).join(to); }
  else { if (!from.test(h)) throw new Error("not found: " + from); h = h.replace(from, to); }
  n++;
}
const between = (start, end, to) => { const i = h.indexOf(start), j = h.indexOf(end, i); if (i < 0 || j < 0) throw new Error("block not found: " + start); h = h.slice(0, i) + to + h.slice(j); n++; };

// ---------------------------------------------------------------- head
rep(/<title>[^<]*<\/title>/, `<title>AETERNA · A post-quantum proof-of-work Layer 1</title>
<meta name="description" content="AETERNA is a mineable Layer 1 where every account is post-quantum: only ML-DSA-65 (NIST FIPS 204) transactions are accepted. 70% of every base fee is burned, 30% pays the miner.">
<link rel="canonical" href="https://aeternachain.org/">
<meta property="og:type" content="website">
<meta property="og:url" content="https://aeternachain.org/">
<meta property="og:site_name" content="AETERNA">
<meta property="og:title" content="AETERNA · A chain where every account is post-quantum">
<meta property="og:description" content="A mineable Layer 1 that accepts only ML-DSA-65 signatures. 70% of every base fee burned, 30% to miners.">
<meta property="og:image" content="https://aeternachain.org/assets/img/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="AETERNA · A chain where every account is post-quantum">
<meta name="twitter:description" content="A mineable Layer 1 that accepts only ML-DSA-65 signatures. 70% of every base fee burned, 30% to miners.">
<meta name="twitter:image" content="https://aeternachain.org/assets/img/og.jpg">
<meta name="theme-color" content="#070504">`);
h = h.replace(/<meta name="claude:search"[^>]*>\s*/, "").replace(/<meta name="description" content="Pameran[^>]*>\s*/, "");

// ---------------------------------------------------------------- images
for (const [a, b] of [["t4.jpg", "hero-aeterna.webp"], ["t5.jpg", "quote-giganti.webp"], ["t6.jpg", "sky-dome.webp"]]) rep("assets/img/" + a, "assets/img/" + b);

// ---------------------------------------------------------------- nav
rep(`<a class="ul" href="#koleksi">Koleksi</a>
    <a class="ul" href="#langit">Langit-langit</a>
    <a class="ul" href="#tiket">Tiket</a>`, `<a class="ul" href="#akun">Akun</a>
    <a class="ul" href="#mining">Mining</a>
    <a class="ul" href="#altar">Burn</a>
    <a class="ul" href="#koleksi">Galeri</a>
    <a class="ul" href="/bridge/">Bridge</a>
    <a class="ul" href="/explorer/">Explorer</a>`);
rep(`aria-label="Hubungkan Minerva Wallet"`, `aria-label="Hubungkan dompet"`);
rep(`<div class="nav-right">`, `<div class="nav-right">
    <a class="gh-ico" href="https://x.com/aeternachain" target="_blank" rel="noopener" aria-label="AETERNA on X" title="@aeternachain on X"><img src="assets/img/brand/x.svg" width="16" height="16" alt=""></a>
    <a class="gh-ico" href="https://github.com/yodalucu01/aeterna" target="_blank" rel="noopener" aria-label="Source code on GitHub" title="Source code on GitHub"><img src="assets/img/brand/github.svg" width="18" height="18" alt=""></a>
    <a class="gh-ico" href="https://www.npmjs.com/package/aeterna-chain" target="_blank" rel="noopener" aria-label="SDK on npm" title="aeterna-chain SDK on npm"><img src="assets/img/brand/npm.svg" width="20" height="20" alt=""></a>
    <button class="ca-chip" id="caChip" type="button" hidden title="Salin alamat kontrak"><span>CA</span><code>—</code></button>`);

// ---------------------------------------------------------------- hero
rep(`<p class="eyebrow">Pameran Fresko &amp; Lukisan Barok</p>`, `<p class="eyebrow">Post-Quantum Layer 1 · Proof of Work</p>`);
rep(`<p class="hero-sub rise" style="animation-delay:.7s">Catatan dari langit-langit Eropa</p>`, `<p class="hero-sub rise" style="animation-delay:.7s">A chain where every account is post-quantum</p>`);
rep(/<p class="hero-desc rise"[^>]*>[\s\S]*?<\/p>/, `<p class="hero-desc rise" style="animation-delay:.85s">AETERNA is its own mineable blockchain. The chain accepts only transactions signed with ML-DSA-65 (NIST FIPS 204): ordinary ECDSA wallets are refused at the protocol. 70% of every base fee is burned, 30% pays the miner.</p>`);
rep(`<a class="btn solid" href="#tiket">Pesan Tiket · MRV</a>
      <a class="btn" href="#koleksi">Koleksi Digital</a>`, `<a class="btn solid" href="#akun">Create account</a>
      <a class="btn" href="#mining">Start mining</a>
      <a class="btn gh-btn" href="https://github.com/yodalucu01/aeterna" target="_blank" rel="noopener"><img src="assets/img/brand/github.svg" width="16" height="16" alt="">Source on GitHub</a>
      <a class="btn gh-btn" href="https://www.npmjs.com/package/aeterna-chain" target="_blank" rel="noopener"><img src="assets/img/brand/npm.svg" width="18" height="18" alt="">SDK on npm</a>
      <a class="btn gh-btn" href="https://x.com/aeternachain" target="_blank" rel="noopener"><img src="assets/img/brand/x.svg" width="14" height="14" alt="">Follow @aeternachain</a>
      <a class="btn" id="buyLink" href="#" target="_blank" rel="noopener" hidden>Buy</a>`);
rep(`<span>Tanggal<b>[TANGGAL PAMERAN]</b></span>
      <span>Lokasi<b>[KOTA]</b></span>
      <span>Edisi<b>Vol. I</b></span>`, `<span>Signatures<b>ML-DSA-65</b></span>
      <span>Consensus<b>Proof of Work</b></span>
      <span>Base fee<b>70% burned</b></span>`);

// ---------------------------------------------------------------- live chain box
rep(`aria-label="Data Minerva Chain langsung"`, `aria-label="Live AETERNA Chain data"`);
rep(`<p class="chain-k">Minerva Chain</p>`, `<p class="chain-k">AETERNA Chain</p>`);
rep(`<div><p class="chain-k">Gas price</p><div class="chain-v" id="cGas">—</div></div>
    <div><p class="chain-k">Tanda tangan</p><div class="chain-v" style="font-size:22px">ML-DSA-65<small>post-quantum</small></div></div>`,
`<div><p class="chain-k">Burned</p><div class="chain-v" id="cBurned">—</div></div>
    <div><p class="chain-k">Supply</p><div class="chain-v" id="cSupply">—</div></div>
    <div><p class="chain-k">Network hashrate</p><div class="chain-v" id="cHash">—</div></div>`);
rep(`grid-template-columns:minmax(220px,1.2fr) repeat(4,minmax(0,1fr))`, `grid-template-columns:minmax(220px,1.2fr) repeat(5,minmax(0,1fr))`);

// ---------------------------------------------------------------- intro
rep(`<h2 class="h2">Ketika langit dilukis, dan dewa-dewi turun ke <em class="gold">ruang manusia.</em></h2>`,
  `<h2 class="h2">Built to outlast the day <em class="gold">today's keys break.</em></h2>`);
between(`<div class="intro-text reveal">`, `</section>`, `<div class="intro-text reveal">
    <p><span class="drop gold">A</span> large enough quantum computer will break ECDSA, the signature that guards almost every crypto wallet today. On most chains that means every account at once. AETERNA removes ECDSA from the chain itself.</p>
    <p>Every AETERNA account is bound to an ML-DSA-65 key from the first block. The node checks that signature for every transaction; there is no other way in. Your key is made in your browser and never leaves it.</p>
    <p>Block rewards follow a fixed schedule: one coin per block, halving every 10.5 million blocks, 21 million in all. The testnet genesis also holds 12,001,000 test coins for the bridge reserve, the migration reserve and the faucet, listed address by address on the <a href="/network/">Network</a> page.</p>
  </div>
`);

// ---------------------------------------------------------------- gallery header
rep(`<p class="eyebrow">II &nbsp;—&nbsp; Edisi NFT Terbatas</p>`, `<p class="eyebrow">V &nbsp;—&nbsp; Gallery · Limited editions</p>`);
rep(`Sorotan <em class="gold">Koleksi</em>`, `The <em class="gold">Eternal</em> Gallery`);
rep(`<p class="hint">`, `<p class="hint">Each mint is paid in AETERNA by your post-quantum account: 70% is burned, 30% goes to the miner of that block. `);
rep(`<a class="btn" href="#tiket">Pesan Kunjungan</a>`, `<a class="btn" href="#koleksi">See the gallery</a>`);
rep(`<p class="eyebrow" style="margin-bottom:28px">III &nbsp;—&nbsp; Quadratura</p>`, `<p class="eyebrow" style="margin-bottom:28px">VI &nbsp;—&nbsp; Quadratura</p>`);

// ---------------------------------------------------------------- how it works
between(`<div class="how-grid reveal">`, `</section>`, `<div class="how-grid reveal">
    <div><div class="how-n gold">i.</div><h3>Create an account</h3><p>Your ML-DSA-65 key is made in this browser. You download its encrypted Recovery Kit. The address is yours at once; no transaction is needed to open it.</p><a class="ul" href="#akun">Create account</a></div>
    <div><div class="how-n gold">ii.</div><h3>Mine</h3><p>Run an AETERNA node with your address as the payout. Every block it finds pays one coin plus 30% of the block's base fees, straight to your post-quantum account.</p><a class="ul" href="#mining">Start mining</a></div>
    <div><div class="how-n gold">iii.</div><h3>Burn</h3><p>Every transaction pays a base fee. The protocol burns 70% of it forever. The more the chain is used, the more AETERNA disappears.</p><a class="ul" href="#altar">See the burn</a></div>
  </div>
`);
rep(`Tiga langkah menuju <em class="gold">koleksi abadi</em>`, `Three steps to <em class="gold">eternal gold</em>`);

// ---------------------------------------------------------------- tickets -> account, mining, burn
between(`<section id="tiket" class="visit">`, `<!-- FAQ -->`, `<section id="akun" class="visit">
  <div class="visit-in">
    <div style="text-align:center" class="reveal">
      <p class="eyebrow" style="margin-bottom:24px">II &nbsp;—&nbsp; Post-Quantum Account</p>
      <h2 class="h2" style="font-size:clamp(44px,5vw,72px)">One key, <em class="gold">checked on every transaction</em></h2>
    </div>
    <div class="visit-grid">
      <div class="info reveal">
        <div><p class="chain-k" style="color:var(--gold)">Signature</p><p class="v">ML-DSA-65 · NIST FIPS 204</p></div>
        <div><p class="chain-k" style="color:var(--gold)">Checked by</p><p class="v">The node, for every transaction</p></div>
        <div><p class="chain-k" style="color:var(--gold)">Transaction type</p><p class="v">0x4D only · ECDSA refused</p></div>
        <div><p class="chain-k" style="color:var(--gold)">Replay</p><p class="v">Bound to this chain's id · cannot be replayed elsewhere</p></div>
      </div>
      <div class="ticket reveal">
        <h3>Your account</h3>
        <p class="sub">Stored encrypted in this browser. No server ever holds your key.</p>
        <div id="pqBox"><p class="lead-s">Loading…</p></div>
      </div>
    </div>
  </div>
</section>

<section id="mining" class="mine">
  <div class="mine-in">
    <div class="mine-top">
    <div class="reveal mine-head">
      <p class="eyebrow" style="margin-bottom:24px">III &nbsp;—&nbsp; Mining</p>
      <h2 class="h2" style="font-size:clamp(44px,5vw,72px)">Gold that is <em class="gold">mined, not printed</em></h2>
      <p class="lead">AETERNA is proof of work (Ethash, the algorithm Ethereum mined with). Difficulty adjusts every block to keep about one block every 12 seconds. The reward halves every 10.5 million blocks, and it can only be paid to a post-quantum address.</p>
    </div>
    <figure class="mine-coin reveal" aria-label="The AETERNA coin">
      <div class="coin-glow"></div>
      <video class="coin-vid" autoplay muted loop playsinline preload="metadata" poster="assets/img/coin-still.webp" width="560" height="560"><source src="assets/img/coin-spin.webm" type="video/webm"></video>
      <img class="coin-still" src="assets/img/coin-still.webp" alt="AETERNA gold coin" width="560" height="560" loading="lazy">
      <figcaption><span>1 AETERNA</span> per block<i> · halving every 10.5M</i></figcaption>
    </figure>
    </div>
    <div class="mine-grid reveal">
      <div class="mine-card" id="mineCard">
        <div class="mine-stats">
          <div><p class="chain-k">Network</p><div class="chain-v" id="mRate">—</div></div>
          <div><p class="chain-k">Block reward</p><div class="chain-v" id="mReward">—</div></div>
          <div><p class="chain-k">Block time</p><div class="chain-v" id="mEta">—</div></div>
          <div><p class="chain-k">Your blocks</p><div class="chain-v" id="mFound">0</div></div>
        </div>
        <p class="chain-k" style="margin:0 0 10px">Run a miner</p>
        <pre class="cmd" id="mCmd"></pre>
        <div class="row" style="margin-top:14px"><button class="btn solid" id="mCopy" type="button">Copy command</button><a class="btn" href="/genesis.json" download="genesis.json">Download genesis.json</a></div>
        <p class="hashline" id="mHalving"></p>
        <p class="fine" id="mineHint">Loading…</p>
      </div>
      <ul class="points mine-rules">
        <li><span>i.</span>The payout address is set on your node. Only post-quantum addresses can spend what it earns.</li>
        <li><span>ii.</span>Miners also earn 30% of every base fee in their block. The other 70% is burned.</li>
        <li><span>iii.</span>The 21 million mining schedule is paid only through blocks. Genesis coins (bridge reserve, migration reserve, faucet) are separate and listed on the Network page.</li>
      </ul>
    </div>
  </div>
</section>

<section id="altar" class="visit altar">
  <div class="visit-in">
    <div style="text-align:center" class="reveal">
      <p class="eyebrow" style="margin-bottom:24px">IV &nbsp;—&nbsp; The burn</p>
      <h2 class="h2" style="font-size:clamp(44px,5vw,72px)">Seven parts to the fire, <em class="gold">three to the miner</em></h2>
    </div>
    <div class="altar-grid reveal">
      <div><p class="chain-k">Base fee burned</p><div class="chain-v big" id="aBurned">—</div><small>by the protocol, AETERNA</small></div>
      <div><p class="chain-k">Sent to 0x…dEaD</p><div class="chain-v big" id="aDead">—</div><small>gallery mints and burns, AETERNA</small></div>
      <div><p class="chain-k">Fees paid to miners</p><div class="chain-v big" id="aMiners">—</div><small>30% share plus tips, AETERNA</small></div>
      <div><p class="chain-k">Mined so far</p><div class="chain-v big" id="aIssued">—</div><small>of 21,000,000 AETERNA</small></div>
    </div>
    <div class="reveal" style="text-align:center;margin-top:40px">
      <a class="btn solid" href="/network/">Full supply statement</a>
      <p class="fine" style="max-width:600px;margin:18px auto 0">These numbers are counted block by block from the chain itself. Anyone can check them against their own node: see <a class="ul" href="/verify/">Check it yourself</a>.</p>
    </div>
  </div>
</section>


`);

rep(`<footer>Giulio Romano · Sala dei Giganti, Mantua</footer>`, `<footer>AETERNA · after the painted ceilings of Europe</footer>`);

// ---------------------------------------------------------------- FAQ
between(`<div class="reveal">
    <details>`, `</section>`, `<div class="reveal">
    <details><summary><span>What is AETERNA?</span></summary><p>A proof-of-work Layer 1 blockchain where the only accepted transaction is type 0x4D, signed with ML-DSA-65. It is built from Minerva's open-source code (MIT licence) with its own chain id, genesis and network.</p></details>
    <details><summary><span>Do I need MetaMask?</span></summary><p>No. MetaMask signs with ECDSA, which AETERNA refuses. Your key is made in your browser and signs transactions itself. Keep the Recovery Kit it gives you.</p></details>
    <details><summary><span>What if I lose my Recovery Kit or passphrase?</span></summary><p>Nobody can recover the account or what it holds, including the AETERNA team. Keep the kit in two places and never share the passphrase.</p></details>
    <details><summary><span>Where do new coins come from?</span></summary><p>Only from mining: one coin per block, halving every 10.5 million blocks, 21 million in all. 70% of every base fee is burned, so supply can shrink when the chain is busy.</p></details>
    <details><summary><span>Is this the mainnet?</span></summary><p>Not yet. This site runs on the public AETERNA testnet (chain 46638): test coins have no value and the testnet may be reset before mainnet. Mainnet will be chain 46639.</p></details>
    <details><summary><span>Is this investment advice?</span></summary><p>No. AETERNA is a technical experiment and has not been audited by a third party. Read the code before relying on it.</p></details>
  </div>
`);

// ---------------------------------------------------------------- footer
between(`<div class="news">`, `<div class="foot-bottom">`, `<div class="news">
    <div style="flex:1 1 360px">
      <p style="margin:0 0 14px;font-family:var(--serif);font-size:clamp(32px,3vw,44px);font-weight:300;color:var(--ivory)">The chain, <em class="gold">open</em></p>
      <p style="margin:0;font-size:16px;line-height:1.7;color:var(--muted-2)">System contracts live at fixed addresses from the first block. Check any of them in the explorer.</p>
      <p class="doclinks"><a class="ul" href="https://x.com/aeternachain" target="_blank" rel="noopener">X @aeternachain</a><a class="ul" href="https://github.com/yodalucu01/aeterna" target="_blank" rel="noopener">GitHub</a><a class="ul" href="https://www.npmjs.com/package/aeterna-chain" target="_blank" rel="noopener">npm</a><a class="ul" href="/proof/">Proof</a><a class="ul" href="/bridge/">Bridge</a><a class="ul" href="/explorer/">Explorer</a><a class="ul" href="/network/">Network &amp; Supply</a><a class="ul" href="/verify/">Check it yourself</a><a class="ul" href="/core/">Core v1</a></p>
    </div>
    <ul class="contracts" id="contracts"></ul>
  </div>
  `);
rep(`<a class="ul" href="https://minervachain.org/" target="_blank" rel="noopener">Minerva Chain</a>`, `<a class="ul" href="#" target="_blank" rel="noopener" id="xLink" hidden>X</a>`);
rep(`<a class="ul" href="#">[INSTAGRAM]</a>`, ``);
rep(`<span>© [TAHUN] [NAMA ANDA]</span>`, `<span>© 2026 AETERNA</span>`);
rep(`<div class="sticky-cta" id="stickyCta"><span>Tiket <em class="gold">AETERNA</em></span><a class="btn solid" href="#tiket">Pesan · MRV</a></div>`,
  `<div class="sticky-cta" id="stickyCta"><span>Mine <em class="gold">AETERNA</em></span><a class="btn solid" href="#mining">Start</a></div>`);

// ---------------------------------------------------------------- scripts
const scripts = [...h.matchAll(/<script[^>]*>[\s\S]*?<\/script>/g)].map((m) => m[0]);
if (scripts.length !== 3) throw new Error("expected 3 template scripts, got " + scripts.length);
let fx = scripts[2]
  .replace(/\/\* lightbox \*\/[\s\S]*?addEventListener\('keydown'[^\n]*\n/, "")
  .replace("['koleksi','langit','tiket']", "['akun','mining','altar','koleksi']")
  .replace("tiket=document.getElementById('tiket')", "tiket=document.getElementById('mining')");
h = h.replace(scripts[0], `<script src="assets/js/brandmarks.js" defer></script>\n<script src="assets/js/config.js"></script>\n<script src="assets/js/aeterna-chain.js"></script>\n<script src="assets/js/app.js"></script>`).replace(scripts[2], fx);

// ---------------------------------------------------------------- order: engine first, then the gallery
{
  const a = h.indexOf("<!-- COLLECTION -->"), z = h.indexOf("<!-- HOW IT WORKS -->"), f = h.indexOf("<!-- FAQ -->");
  if (a < 0 || z < 0 || f < 0 || !(a < z && z < f)) throw new Error("section markers moved");
  const art = h.slice(a, z);
  h = h.slice(0, a) + h.slice(z, f) + art + h.slice(f);
  n++;
}
rep(`<p class="eyebrow" style="margin-bottom:24px">V &nbsp;—&nbsp; Pertanyaan</p>`, `<p class="eyebrow" style="margin-bottom:24px">VII &nbsp;—&nbsp; Questions</p>`);

// ---------------------------------------------------------------- extra styles
rep("</head>", `<style>
[hidden]{display:none!important}
@media (min-width:881px){.nav .brand{order:-1;justify-self:start}.nav .nav-links{justify-content:center}}
.soon{font-family:var(--sans);font-size:12px;letter-spacing:.22em;text-transform:uppercase;color:var(--muted-3)}
.meter{height:3px;background:rgba(200,162,94,.14);margin-top:12px}
.meter i{display:block;height:100%;width:0;background:var(--bad);transition:width .4s var(--ease),background .4s}
.meter i[data-s="2"]{background:#c8a25e}.meter i[data-s="3"],.meter i[data-s="4"]{background:var(--ok)}
.hashline{margin:16px 0 0;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;letter-spacing:.06em;color:var(--gold-2);min-height:1em}
.mine-card{position:relative;overflow:hidden;transition:box-shadow .8s var(--ease)}
.mine-card.running{box-shadow:0 0 60px rgba(226,197,138,.12) inset}
.mine-card.running::before{content:"";position:absolute;left:-40%;top:0;width:40%;height:1px;background:linear-gradient(90deg,transparent,var(--gold-2),transparent);animation:sweep 2.2s linear infinite}
@keyframes sweep{to{left:100%}}
.modal-card .fine{margin:10px 0 0}
.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace!important;font-size:13px!important;word-break:break-all;line-height:1.5}
.row{display:flex;flex-wrap:wrap;gap:12px;margin-top:22px}
.btn.ghost{border-color:transparent;color:var(--muted-2)}
.btn:disabled{opacity:.45;cursor:not-allowed}
.lead-s{margin:0;font-size:16px;color:var(--muted)}
.steps{list-style:none;margin:22px 0 0;padding:0;display:grid;gap:10px;counter-reset:s}
.steps li{counter-increment:s;display:flex;gap:14px;align-items:center;font-size:15px;color:var(--muted)}
.steps li::before{content:counter(s);width:26px;height:26px;flex:none;display:grid;place-items:center;border:1px solid var(--line-2);border-radius:50%;font-size:12px;color:var(--muted-2)}
.steps li.ok{color:var(--ivory)}
.steps li.ok::before{content:"✓";border-color:var(--gold-2);color:var(--gold-2);background:rgba(200,162,94,.12)}
.field{display:grid;gap:8px;margin:14px 0 0;font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:var(--muted-2)}
.field input{background:transparent;border:1px solid var(--line-2);color:var(--ivory);padding:14px 16px;font:inherit;font-size:16px;letter-spacing:0;text-transform:none}
.field input:focus{outline:none;border-color:var(--gold-2)}
.ca-chip{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 14px;background:transparent;border:1px solid var(--line-2);color:var(--ivory-2)}
.ca-chip span{font-size:10px;letter-spacing:.3em;color:var(--gold)}
.ca-chip code{font-size:12px}
@media (max-width:880px){.ca-chip{display:none}}
.mine{max-width:1280px;margin:0 auto;padding:150px var(--pad) 130px}
@media (max-width:760px){.mine{padding:96px var(--pad) 80px}.mine-grid,.visit-grid{margin-top:40px;gap:36px}.mine-stats{gap:22px 16px}.mine-stats .chain-v{font-size:22px}.altar-grid{margin-top:40px}}
.mine-head{max-width:820px}
.gh-btn img{margin-right:10px;vertical-align:-3px;opacity:.9}
.gh-ico{display:inline-grid;place-items:center;width:40px;height:40px;border:1px solid rgba(226,197,138,.22);margin-right:10px;transition:border-color .3s,background .3s}
.gh-ico:hover{border-color:#e2c58a;background:rgba(226,197,138,.08)}.gh-ico img{opacity:.85}
@media (max-width:760px){.gh-ico{width:36px;height:36px;margin-right:6px}}
@media (max-width:600px){.nav-right .gh-ico{display:none}}
.mine-top{display:grid;grid-template-columns:minmax(0,1fr) clamp(260px,30vw,420px);gap:clamp(32px,5vw,80px);align-items:center}
.mine-coin{position:relative;margin:0;aspect-ratio:1;display:grid;place-items:center}
.mine-coin video,.mine-coin img{position:relative;width:100%;height:auto;grid-area:1/1;filter:drop-shadow(0 30px 40px rgba(0,0,0,.55)) brightness(1.14) saturate(1.06)}
.mine-coin .coin-still{display:none}
.mine-coin .coin-glow{position:absolute;inset:6%;border-radius:50%;background:radial-gradient(circle,rgba(231,180,90,.32) 0%,rgba(200,140,60,.1) 42%,transparent 70%);filter:blur(10px);animation:coinGlow 6s ease-in-out infinite}
.mine-coin figcaption{position:absolute;left:0;right:0;bottom:-6px;text-align:center;font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:var(--muted)}
.mine-coin figcaption span{color:var(--gold-2)}.mine-coin figcaption i{font-style:normal}@media (max-width:860px){.mine-coin figcaption i{display:none}}
@keyframes coinGlow{50%{opacity:.6;transform:scale(.96)}}
@keyframes coinFloat{50%{transform:translateY(-10px) rotate(-2deg)}}
.no-alpha-video .mine-coin video{display:none}.no-alpha-video .mine-coin .coin-still{display:block;animation:coinFloat 6s ease-in-out infinite}
@media (max-width:860px){.mine-top{grid-template-columns:1fr}.mine-coin{order:-1;width:min(62vw,300px);margin:0 auto 8px}}
@media (prefers-reduced-motion:reduce){.mine-coin video{display:none}.mine-coin .coin-still{display:block;animation:none}.mine-coin .coin-glow{animation:none}}
.mine-head .lead{margin:28px 0 0;font-size:18px;line-height:1.8;color:var(--muted)}
.mine-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:56px;margin-top:64px;align-items:start}
.mine-card{border:1px solid transparent;border-image:var(--metal) 1;padding:clamp(28px,3vw,44px);background:linear-gradient(180deg,rgba(200,162,94,.08),rgba(200,162,94,0))}
.mine-stats{display:grid;grid-template-columns:1fr 1fr;gap:28px 24px;margin-bottom:32px}
.mine-stats .chain-v{font-size:26px}
.mine-card .btn{width:100%}
.mine-rules li{line-height:1.6}
.altar-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:1px;background:var(--line);border:1px solid var(--line);margin-top:64px}
.altar-grid>div{background:var(--ink-2);padding:36px 34px}
.altar-grid .big{font-size:clamp(34px,3.4vw,48px)}
.altar-grid small{display:block;margin-top:10px;font-size:12px;letter-spacing:.14em;color:var(--muted-3)}
.foot .news{align-items:flex-start}
.doclinks{display:flex;flex-wrap:wrap;gap:10px 26px;margin:22px 0 0;font-size:12px;letter-spacing:.22em;text-transform:uppercase}.doclinks a{color:var(--gold-2)}
.contracts{list-style:none;margin:0;padding:0;flex:1 1 420px;max-width:620px;display:grid;gap:0;border-top:1px solid var(--line)}
.contracts li{display:flex;justify-content:space-between;gap:16px;padding:14px 0;border-bottom:1px solid var(--line);font-size:14px;color:var(--muted)}
.contracts em{font-style:normal;color:var(--muted-3)}
.contracts .mono{font-size:13px!important}
.cmd{margin:0;padding:16px 18px;border:1px solid var(--line-2);background:rgba(0,0,0,.35);font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12.5px;line-height:1.7;color:var(--ivory-2);white-space:pre-wrap;word-break:break-all}
.acct-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:18px}.acct-grid .v{margin:6px 0 0;font-size:20px}.acct .addr{margin:6px 0 0}.link{background:none;border:0;color:var(--gold-2);cursor:pointer;font-size:12px;letter-spacing:.14em;text-transform:uppercase;padding:0 0 0 8px}
@media (max-width:560px){.acct-grid{grid-template-columns:1fr 1fr}}
</style>
</head>`);

for (const [a, c] of require("./i18n-en.cjs").sort((x, y) => y[0].length - x[0].length)) { if (!h.includes(a)) continue; h = h.split(a).join(c); }
h = h.split('id="akun"').join('id="account"').split('href="#akun"').join('href="#account"').split('id="koleksi"').join('id="gallery"').split('href="#koleksi"').join('href="#gallery"').split("'akun','mining','altar','koleksi'").join("'account','mining','altar','gallery'");
fs.writeFileSync(path.join(SITE, "index.html"), h);
const left = (h.match(/MRV|Minerva Wallet|\[[A-Z ]{4,}\]/g) || []);
console.log("replacements", n, "| bytes", h.length, "| leftovers", left.length ? [...new Set(left)].join(",") : "none");
