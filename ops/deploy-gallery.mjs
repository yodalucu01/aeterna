// Deploys AeternaGalleryNative from the operator account with a type-0x4D (ML-DSA-65) contract creation.
// Usage: RPC=http://127.0.0.1:8745 node deploy-gallery.mjs  -> prints the gallery address
import { generateMLDSA65KeyPair, deriveMinervaPQAccountAddress, MINERVA_ZERO_HASH, signMinervaPQTxV1 } from "@minervaquantum/pq-native-tx";
import { encodeAbiParameters, getContractAddress } from "viem";
import { readFileSync } from "node:fs";
const RPC = process.env.RPC || "http://127.0.0.1:8745";
const rpc = async (m, p = []) => { const r = await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: m, params: p }) })).json(); if (r.error) throw new Error(m + ": " + r.error.message); return r.result; };
const kp = generateMLDSA65KeyPair(readFileSync("/etc/aeterna/operator.seed", "utf8").trim());
const from = deriveMinervaPQAccountAddress(kp.publicKey, MINERVA_ZERO_HASH);
const art = JSON.parse(readFileSync(new URL("./gallery.json", import.meta.url), "utf8"));
const E = (n) => BigInt(n) * 10n ** 18n;
const args = encodeAbiParameters([{ type: "uint256[4]" }, { type: "uint256[4]" }, { type: "string" }], [[E(1), E(2), E(3), E(4)], [33n, 333n, 333n, 333n], "https://aeternachain.org/works/"]);
const chainId = Number(await rpc("eth_chainId"));
const nonce = BigInt(await rpc("eth_getTransactionCount", [from, "pending"]));
const base = BigInt((await rpc("eth_getBlockByNumber", ["latest", false])).baseFeePerGas || "0x0");
const s = signMinervaPQTxV1({ chainId, nonce, gasTipCap: 1_000_000_000n, gasFeeCap: base * 2n + 1_000_000_000n, gas: 3_000_000n, factorySalt: MINERVA_ZERO_HASH, to: undefined, value: 0n, data: art.bytecode + args.slice(2), pqPublicKey: kp.publicKey, pqPrivateKey: kp.privateKey });
const h = await rpc("minerva_sendRawPQTransaction", [s.rawTransaction]);
for (let i = 0; i < 300; i++) { const r = await rpc("eth_getTransactionReceipt", [h]); if (r) { const a = r.contractAddress || getContractAddress({ from, nonce }); console.log(JSON.stringify({ status: r.status, gallery: a, block: Number(r.blockNumber), tx: h })); process.exit(0); } await new Promise((t) => setTimeout(t, 2000)); }
throw new Error("not mined in 10 minutes");
