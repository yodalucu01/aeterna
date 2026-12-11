// Public testnet bridge check, run on the VPS. Both directions, processed by the running relayer service.
// AETERNA -> Robinhood: the operator PQ account locks 5 AETERNA to the deployer EOA.
// Robinhood -> AETERNA: the deployer EOA mints 5 test tokens, approves and bridges them to the operator account.
import fs from "node:fs";
import { createPublicClient, createWalletClient, http, encodeFunctionData, parseAbi, defineChain, getAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { generateMLDSA65KeyPair, deriveMinervaPQAccountAddress, signMinervaPQTxV1, MINERVA_ZERO_HASH } from "@minervaquantum/pq-native-tx";
const env = Object.fromEntries(fs.readFileSync("/etc/aeterna/bridge-testnet.env", "utf8").split("\n").filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const D = JSON.parse(fs.readFileSync("/opt/aeterna/ops/bridge/deployments/robinhood-testnet.json", "utf8"));
const AET = "http://127.0.0.1:8745", RH = "https://rpc.testnet.chain.robinhood.com";
const aet = createPublicClient({ transport: http(AET) });
const rhChain = defineChain({ id: 46630, name: "rh-testnet", nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RH] } } });
const rh = createPublicClient({ chain: rhChain, transport: http(RH) });
const dep = privateKeyToAccount(env.DEPLOYER_PRIVATE_KEY);
const rhw = createWalletClient({ chain: rhChain, account: dep, transport: http(RH) });
const seed = fs.readFileSync("/etc/aeterna/operator.seed", "utf8").trim();
const kp = generateMLDSA65KeyPair(seed), op = deriveMinervaPQAccountAddress(kp.publicKey, MINERVA_ZERO_HASH);
const erc = parseAbi(["function balanceOf(address) view returns (uint256)", "function mint(address,uint256)", "function approve(address,uint256) returns (bool)"]);
const AMT = 5n * 10n ** 18n, deadline = BigInt(Math.floor(Date.now() / 1000) + 7200);
const t0 = () => Date.now();
const rpc = async (method, params) => (await (await fetch(AET, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json());
async function waitFor(fn, label, ms = 1_800_000) { const s = t0(); for (;;) { if (await fn()) return Math.round((t0() - s) / 1000); if (t0() - s > ms) throw new Error(label + " timed out"); await new Promise((r) => setTimeout(r, 5000)); } }

// ---- AETERNA -> Robinhood
const rhBefore = await rh.readContract({ address: D.mrvToken, abi: erc, functionName: "balanceOf", args: [dep.address] });
const data = encodeFunctionData({ abi: parseAbi(["function lockNativeMRVTo(uint256,address,uint256) payable returns (bytes32)"]), functionName: "lockNativeMRVTo", args: [46630n, dep.address, deadline] });
const nonce = BigInt((await rpc("eth_getTransactionCount", [op, "pending"])).result), base = BigInt((await rpc("eth_getBlockByNumber", ["latest", false])).result.baseFeePerGas);
const s = signMinervaPQTxV1({ chainId: 46638, nonce, gasTipCap: 1_000_000_000n, gasFeeCap: base * 2n + 1_000_000_000n, gas: 1_500_000n, factorySalt: MINERVA_ZERO_HASH, to: "0x0000000000000000000000000000000000000303", value: AMT, data, pqPublicKey: kp.publicKey, pqPrivateKey: kp.privateKey });
const sent = await rpc("minerva_sendRawPQTransaction", [s.rawTransaction]);
if (sent.error) throw new Error("lock: " + sent.error.message);
console.log("AETERNA -> Robinhood: lock tx", sent.result);
const rc1 = await waitFor(async () => (await rpc("eth_getTransactionReceipt", [sent.result])).result, "lock receipt");
const r1 = (await rpc("eth_getTransactionReceipt", [sent.result])).result; console.log("  locked on AETERNA, status", r1.status, "block", Number(r1.blockNumber));
const sec1 = await waitFor(async () => (await rh.readContract({ address: D.mrvToken, abi: erc, functionName: "balanceOf", args: [dep.address] })) > rhBefore, "release on Robinhood");
const rhAfter = await rh.readContract({ address: D.mrvToken, abi: erc, functionName: "balanceOf", args: [dep.address] });
console.log(`  RELEASED on Robinhood testnet: +${Number(rhAfter - rhBefore) / 1e18} test tokens, ${sec1} s after the lock confirmed`);

// ---- Robinhood -> AETERNA
const aBefore = BigInt((await rpc("eth_getBalance", [op, "latest"])).result);
for (const [fn, args, to] of [["mint", [dep.address, AMT], D.mrvToken], ["approve", [D.contracts.depositAdapter, AMT], D.mrvToken]]) {
  const h = await rhw.writeContract({ address: to, abi: erc, functionName: fn, args }); await rh.waitForTransactionReceipt({ hash: h });
}
const h = await rhw.writeContract({ address: D.contracts.depositAdapter, abi: parseAbi(["function bridgeToMinerva(address,uint256,uint256) returns (bytes32)"]), functionName: "bridgeToMinerva", args: [getAddress(op), AMT, deadline] });
const rc = await rh.waitForTransactionReceipt({ hash: h });
console.log("Robinhood -> AETERNA: deposit tx", h, "status", rc.status);
const sec2 = await waitFor(async () => BigInt((await rpc("eth_getBalance", [op, "latest"])).result) > aBefore, "release on AETERNA");
const aAfter = BigInt((await rpc("eth_getBalance", [op, "latest"])).result);
console.log(`  RELEASED on AETERNA testnet: +${Number(aAfter - aBefore) / 1e18} AETERNA, ${sec2} s after the deposit confirmed`);
console.log("deployer ETH left on Robinhood testnet:", Number(await rh.getBalance({ address: dep.address })) / 1e18);
