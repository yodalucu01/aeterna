// Makes the AETERNA testnet genesis on the server. The operator seed is generated here, written to
// /etc/aeterna/operator.seed (0600) and never printed. Usage: node make-genesis.mjs <out.json>
import { generateMLDSA65KeyPair, deriveMinervaPQAccountAddress, MINERVA_ZERO_HASH } from "@minervaquantum/pq-native-tx";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { randomBytes } from "node:crypto";
const SEED_FILE = "/etc/aeterna/operator.seed";
mkdirSync("/etc/aeterna", { recursive: true, mode: 0o700 });
if (!existsSync(SEED_FILE)) writeFileSync(SEED_FILE, "0x" + randomBytes(32).toString("hex") + "\n", { mode: 0o600 });
const seed = readFileSync(SEED_FILE, "utf8").trim();
const op = deriveMinervaPQAccountAddress(generateMLDSA65KeyPair(seed).publicKey, MINERVA_ZERO_HASH).toLowerCase().slice(2);
const g = JSON.parse(readFileSync(new URL("./genesis-template.json", import.meta.url), "utf8"));
g.config.chainId = 46638; g.config.networkId = 46638;
g.timestamp = "0x" + Math.floor(Date.now() / 1000).toString(16);
g.extraData = "0x" + Buffer.from("AETERNA testnet - post-quantum accounts").toString("hex");
g.difficulty = "0x40000";
const alloc = {};
for (const [a, v] of Object.entries(g.alloc)) if (v.code) alloc[a] = { ...v }; // keep only the system contracts
alloc["0000000000000000000000000000000000000205"].balance = "0x0";
alloc["0000000000000000000000000000000000000205"].storage = { "0x0000000000000000000000000000000000000000000000000000000000000000": "0x" + op.padStart(64, "0") };
alloc[op] = { balance: (1_000_000n * 10n ** 18n).toString() }; // testnet faucet pool (no value)
g.alloc = alloc;
writeFileSync(process.argv[2], JSON.stringify(g, null, 2));
console.log("operator 0x" + op, "| system contracts", Object.keys(alloc).length - 1);
