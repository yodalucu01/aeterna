// aeterna-chain: ML-DSA-65 accounts and type-0x4D transactions for AETERNA Chain.
// Signing comes from Minerva's MIT SDK (@minervaquantum/pq-native-tx); AETERNA is a Minerva fork with its own chain ids.
import { generateMLDSA65KeyPair, deriveMinervaPQAccountAddress, signMinervaPQTxV1, MINERVA_ZERO_HASH } from "@minervaquantum/pq-native-tx";
import { randomBytes } from "@noble/hashes/utils.js";
import { hex, makeRecoveryKit, openRecoveryKit } from "./kit.mjs";
export { makeRecoveryKit, openRecoveryKit } from "./kit.mjs";

export const NETWORKS = {
  testnet: { name: "AETERNA testnet", chainId: 46638, rpc: "https://aeternachain.org/rpc", api: "https://aeternachain.org/api/chain", faucet: "https://aeternachain.org/api/faucet", explorer: "https://aeternachain.org/explorer/" },
};
export const DEAD = "0x000000000000000000000000000000000000dEaD";
const WEI = 10n ** 18n;

/** Parses "1.5" into wei (18 decimals). */
export function parseUnits(v) {
  const s = String(v).trim();
  if (!/^\d+(\.\d{0,18})?$/.test(s)) throw new Error(`Not an amount: ${v}`);
  const [i, f = ""] = s.split(".");
  return BigInt(i) * WEI + BigInt((f + "0".repeat(18)).slice(0, 18));
}
/** Formats wei as a decimal string. */
export function formatUnits(w, dp = 6) {
  w = BigInt(w); const i = w / WEI, f = (w % WEI).toString().padStart(18, "0").slice(0, dp).replace(/0+$/, "");
  return i.toString() + (f ? "." + f : "");
}
export const isAddress = (a) => /^0x[0-9a-fA-F]{40}$/.test(a || "");

/** A new account. 32 random bytes are the whole secret; the ML-DSA-65 key pair and the address follow from them. */
export function newAccount(seed = hex(randomBytes(32))) {
  const kp = generateMLDSA65KeyPair(seed);
  return { seed, publicKey: kp.publicKey, privateKey: kp.privateKey, address: deriveMinervaPQAccountAddress(kp.publicKey, MINERVA_ZERO_HASH) };
}
/** Opens a Recovery Kit (from aeternachain.org or this CLI) and rebuilds the account. */
export const accountFromKit = (kit, passphrase) => newAccount(openRecoveryKit(kit, passphrase));
/** Encrypts an account into a Recovery Kit. */
export const toKit = (account, passphrase) => makeRecoveryKit(account.seed, passphrase, account.address);

export class AeternaClient {
  constructor(net = NETWORKS.testnet) { this.net = typeof net === "string" ? NETWORKS[net] : net; if (!this.net) throw new Error("Unknown network"); this.id = 0; }
  async rpc(method, params = []) {
    const r = await fetch(this.net.rpc, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++this.id, method, params }) });
    const j = await r.json();
    if (j.error) { const e = new Error(j.error.message); e.code = j.error.code; throw e; }
    return j.result;
  }
  async chainId() { return Number(await this.rpc("eth_chainId")); }
  async blockNumber() { return Number(await this.rpc("eth_blockNumber")); }
  async balance(address) { return BigInt(await this.rpc("eth_getBalance", [address, "latest"])); }
  async receipt(hash) { return this.rpc("eth_getTransactionReceipt", [hash]); }
  async transaction(hash) { return this.rpc("eth_getTransactionByHash", [hash]); }
  async stats() { return (await fetch(this.net.api)).json(); }
  /** Asks the testnet faucet for test coins (one drip per address and per IP every 10 minutes). */
  async faucet(address) {
    if (!this.net.faucet) throw new Error("No faucet on this network.");
    const j = await (await fetch(this.net.faucet, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ to: address }) })).json();
    if (j.error) throw new Error(j.error);
    return j;
  }
  /** Signs one type-0x4D transaction with the account's ML-DSA-65 key and sends it. Returns the hash. */
  async send(account, { to, value = 0n, data = "0x", gas = 30_000n, tip = 1_000_000_000n } = {}) {
    if (to !== undefined && !isAddress(to)) throw new Error(`Not an address: ${to}`);
    const chainId = await this.chainId();
    if (chainId !== this.net.chainId) throw new Error(`RPC is chain ${chainId}, expected ${this.net.chainId}`);
    const [nonce, block] = await Promise.all([this.rpc("eth_getTransactionCount", [account.address, "pending"]), this.rpc("eth_getBlockByNumber", ["latest", false])]);
    const base = BigInt(block.baseFeePerGas || "0x0");
    const signed = signMinervaPQTxV1({ chainId, nonce: BigInt(nonce), gasTipCap: tip, gasFeeCap: base * 2n + tip, gas: BigInt(gas), factorySalt: MINERVA_ZERO_HASH, to, value: BigInt(value), data, pqPublicKey: account.publicKey, pqPrivateKey: account.privateKey });
    return this.rpc("minerva_sendRawPQTransaction", [signed.rawTransaction]);
  }
  /** Waits for a receipt (default 3 minutes). */
  async wait(hash, { timeoutMs = 180_000, everyMs = 1500 } = {}) {
    const end = Date.now() + timeoutMs;
    for (;;) { const r = await this.receipt(hash).catch(() => null); if (r) return r; if (Date.now() > end) throw new Error(`No receipt for ${hash} yet`); await new Promise((s) => setTimeout(s, everyMs)); }
  }
}
