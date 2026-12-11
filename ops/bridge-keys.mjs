// Creates the AETERNA testnet bridge keys on the server (never printed, never leaves it):
// 3 ML-DSA-65 guardians (2-of-3), the PQ relayer account that submits releases on AETERNA,
// and on Robinhood Chain testnet one deployer/relayer EOA plus 3 ECDSA guardians (2-of-3).
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import { keccak256, toHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { generateMLDSA65KeyPair, deriveMinervaPQAccountAddress, MINERVA_ZERO_HASH } from "@minervaquantum/pq-native-tx";
const OUT = process.argv[2] || "/etc/aeterna/bridge-testnet.env";
if (fs.existsSync(OUT) && !process.argv.includes("--force")) { console.log("exists", OUT); const e = fs.readFileSync(OUT, "utf8"); console.log("deployer", e.match(/^DEPLOYER_ADDRESS=(.*)$/m)[1]); console.log("pq relayer", e.match(/^MINERVA_BRIDGE_GUARDIAN_ADDRESS=(.*)$/m)[1]); process.exit(0); }
const hex = () => "0x" + randomBytes(32).toString("hex");
const pk = (k) => typeof k === "string" ? k : toHex(k);
const guardians = [0, 1, 2].map(() => { const seed = hex(); const { publicKey } = generateMLDSA65KeyPair(seed); return { seed, publicKey: pk(publicKey) }; });
const relSeed = hex(); const rel = generateMLDSA65KeyPair(relSeed); const relAddr = deriveMinervaPQAccountAddress(rel.publicKey, MINERVA_ZERO_HASH);
const dep = hex(); const depAddr = privateKeyToAccount(dep).address;
const eg = [0, 1, 2].map(() => hex());
fs.writeFileSync(OUT, [
  "# AETERNA testnet bridge secrets. Never print or copy off this server.",
  `MINERVA_GUARDIAN_PQ_SEEDS=${guardians.map((g) => g.seed).join(",")}`,
  `MINERVA_GUARDIAN_PQ_PUBLIC_KEYS=${guardians.map((g) => g.publicKey).join(",")}`,
  `MINERVA_GUARDIAN_PQ_KEY_HASHES=${guardians.map((g) => keccak256(g.publicKey)).join(",")}`,
  `MINERVA_RELAYER_PQ_SEED=${relSeed}`,
  `MINERVA_BRIDGE_GUARDIAN_ADDRESS=${relAddr}`,
  `MINERVA_BRIDGE_ADMIN_ADDRESS=${relAddr}`,
  `DEPLOYER_PRIVATE_KEY=${dep}`,
  `DEPLOYER_ADDRESS=${depAddr}`,
  `RELAYER_ADDRESS=${depAddr}`,
  `BRIDGE_ROBINHOOD_TESTNET_RELAYER_PRIVATE_KEY=${dep}`,
  `BRIDGE_ROBINHOOD_TESTNET_GUARDIAN_PRIVATE_KEYS=${eg.join(",")}`,
  `REMOTE_GUARDIAN_ADDRESSES=${eg.map((k) => privateKeyToAccount(k).address).join(",")}`,
  "",
].join("\n"), { mode: 0o600 });
fs.chmodSync(OUT, 0o600);
console.log("deployer", depAddr);
console.log("pq relayer", relAddr);
