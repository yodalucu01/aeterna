#!/usr/bin/env node
// aeterna-chain CLI: post-quantum (ML-DSA-65) accounts on AETERNA testnet, from the terminal.
import fs from "node:fs";
import readline from "node:readline";
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts";
import { AeternaClient, NETWORKS, DEAD, newAccount, accountFromKit, toKit, parseUnits, formatUnits, isAddress } from "../index.mjs";

const VERSION = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url))).version;
const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf("--" + name); if (i < 0) return undefined; const v = argv[i + 1]; argv.splice(i, v && !v.startsWith("--") ? 2 : 1); return v && !v.startsWith("--") ? v : true; };
const KIT = flag("kit") || process.env.AETERNA_KIT || "aeterna-kit.json";
const OUT = flag("out");
const NO_WAIT = flag("no-wait");
const net = NETWORKS.testnet, c = new AeternaClient(net);
const T = "AETERNA";
const xl = (q) => net.explorer + "?q=" + q;
const die = (m) => { console.error("error: " + m); process.exit(1); };

function ask(q, hidden) {
  if (!process.stdin.isTTY) return new Promise((res) => { let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => res(s.split(/\r?\n/)[0])); });
  return new Promise((res) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) rl._writeToOutput = (s) => { if (s.includes(q)) rl.output.write(s); };
    rl.question(q, (a) => { rl.close(); if (hidden) process.stdout.write("\n"); res(a); });
  });
}
const passphrase = async (twice) => {
  if (process.env.AETERNA_PASSPHRASE) return process.env.AETERNA_PASSPHRASE;
  const a = await ask("Passphrase: ", true);
  if (twice && a !== (await ask("Repeat passphrase: ", true))) die("The passphrases differ.");
  return a;
};
const readKit = () => { if (!fs.existsSync(KIT)) die(`No Recovery Kit at ${KIT}. Create one with: aeterna-chain new  (or pass --kit <file>)`); return JSON.parse(fs.readFileSync(KIT, "utf8")); };
const kitAddress = () => readKit().account;
const target = (a) => a ? (isAddress(a) ? a : die(`Not an address: ${a}`)) : kitAddress();

const HELP = `aeterna-chain ${VERSION}  ·  AETERNA testnet (chain ${net.chainId})  ·  ${net.rpc}

  aeterna-chain new [--out file]            create an ML-DSA-65 account, saved as an encrypted Recovery Kit
  aeterna-chain address [--kit file]        the account's address
  aeterna-chain balance [address]           balance in ${T}
  aeterna-chain faucet [address]            10 test ${T} (one drip per address and IP every 10 minutes)
  aeterna-chain send <to> <amount>          sign with ML-DSA-65 and send a type-0x4D transfer
  aeterna-chain tx <hash>                   type, status and block of a transaction
  aeterna-chain chain                       height, block time, supply and burn
  aeterna-chain check-ecdsa                 send the node an ordinary ECDSA transaction and print its answer

  --kit <file>     Recovery Kit to use (default ./aeterna-kit.json, or AETERNA_KIT). Kits from aeternachain.org work too.
  AETERNA_PASSPHRASE=…  skips the passphrase prompt (scripts only).
  Docs: https://aeternachain.org/build/  ·  Source: https://github.com/yodalucu01/aeterna`;

const cmd = argv.shift();
try {
  switch (cmd) {
    case "new": {
      const file = typeof OUT === "string" ? OUT : KIT;
      if (fs.existsSync(file)) die(`${file} already exists. Pick another name with --out <file>.`);
      const pass = await passphrase(true);
      const acc = newAccount(), kit = toKit(acc, pass);
      fs.writeFileSync(file, JSON.stringify(kit, null, 2), { mode: 0o600 });
      console.log(`address   ${acc.address}\nkit       ${file}  (encrypted; keep it and the passphrase in two safe places: nobody can reset them)\nnext      aeterna-chain faucet --kit ${file}`);
      break;
    }
    case "address": console.log(kitAddress()); break;
    case "balance": { const a = target(argv[0]); console.log(`${formatUnits(await c.balance(a))} ${T}  ${a}`); break; }
    case "faucet": {
      const a = target(argv[0]), r = await c.faucet(a);
      console.log(`${formatUnits(r.amount, 0)} test ${T} sent to ${a}\ntx        ${r.hash}\nexplorer  ${xl(r.hash)}`);
      if (!NO_WAIT) { const rc = await c.wait(r.hash); console.log(`confirmed block #${Number(rc.blockNumber)} · balance ${formatUnits(await c.balance(a))} ${T}`); }
      break;
    }
    case "send": {
      const [to, amt] = argv; if (!isAddress(to) || !amt) die("usage: aeterna-chain send <to> <amount>");
      const value = parseUnits(amt), kit = readKit(), acc = accountFromKit(kit, await passphrase(false));
      const bal = await c.balance(acc.address); if (bal < value) die(`Balance is ${formatUnits(bal)} ${T}.`);
      const hash = await c.send(acc, { to, value });
      console.log(`signed    ML-DSA-65, type 0x4D\ntx        ${hash}\nexplorer  ${xl(hash)}`);
      if (!NO_WAIT) { const rc = await c.wait(hash); console.log(`status    ${rc.status === "0x1" ? "success" : "reverted"} · block #${Number(rc.blockNumber)} · gas ${Number(rc.gasUsed)}`); }
      break;
    }
    case "tx": {
      const h = argv[0]; if (!/^0x[0-9a-f]{64}$/i.test(h || "")) die("usage: aeterna-chain tx <hash>");
      const [t, r] = await Promise.all([c.transaction(h), c.receipt(h)]); if (!t) die("Transaction not found.");
      console.log(`type      ${t.type}${t.type === "0x4d" ? " (post-quantum, ML-DSA-65)" : ""}\nfrom      ${t.from}\nto        ${t.to}\nvalue     ${formatUnits(t.value)} ${T}\nstatus    ${r ? (r.status === "0x1" ? "success" : "reverted") + " · block #" + Number(r.blockNumber) : "pending"}`);
      break;
    }
    case "chain": {
      const s = await c.stats();
      console.log(`${s.name || net.name} · chain ${s.chainId}\nheight    #${s.height}\nblock     ${Number(s.avgBlockTime).toFixed(1)}s average (target ${s.targetBlockTime}s)\nmined     ${formatUnits(s.issued, 2)} ${T}\nburned    ${formatUnits(s.burned, 9)} ${T} (70% of base fees)\nsupply    ${formatUnits(s.supply, 2)} ${T}`);
      break;
    }
    case "check-ecdsa": {
      const w = privateKeyToAccount(generatePrivateKey());
      const raw = await w.signTransaction({ type: "legacy", chainId: net.chainId, nonce: 0, gasPrice: 2_000_000_000n, gas: 21_000n, to: DEAD, value: 1n });
      console.log(`sent      an ordinary ECDSA-signed transfer (type 0) from a fresh key ${w.address}`);
      try { const h = await c.rpc("eth_sendRawTransaction", [raw]); console.log(`ACCEPTED  ${h}  (this should not happen)`); process.exit(2); }
      catch (e) { console.log(`refused   error ${e.code}: ${e.message}`); }
      break;
    }
    case "--version": case "-v": console.log(VERSION); break;
    default: console.log(HELP); if (cmd && cmd !== "help" && cmd !== "--help" && cmd !== "-h") process.exit(1);
  }
} catch (e) { die(e.message); }
