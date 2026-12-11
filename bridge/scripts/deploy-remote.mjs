#!/usr/bin/env node
// AETERNA port of Minerva's remote-chain scripts (no Foundry needed): runs, in the same order,
//   scripts/ethereum/deploy-remote-chain.sh   (MockMRV on testnets, rewards, vault, registry, guardians, fees, wiring)
//   scripts/ethereum/deploy-remote-adapter.sh (MRVBridgeDepositAdapter + relayer role)
//   scripts/ethereum/set-remote-guardians.sh  (rotate the guardian set away from the deployer)
//   scripts/ethereum/seed-remote-liquidity.sh (approve + deposit LP liquidity)
//
// Env (read from process.env, or from the file given with --env):
//   REMOTE_RPC_URL, REMOTE_EXPECTED_CHAIN_ID, DEPLOYER_PRIVATE_KEY, AETERNA_CHAIN_ID,
//   REMOTE_TOKEN (empty + TESTNET=1 -> deploy MockMRV), RELAYER_ADDRESS, REMOTE_GUARDIAN_ADDRESSES,
//   REMOTE_GUARDIAN_THRESHOLD (default majority), SEED_LIQUIDITY_WEI (default 0), SEED_MINT_TEST=1,
//   PAUSE_DEPOSITS_ON_DEPLOY=1, OUT (deployment json path)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, getAddress, http, keccak256, toBytes, defineChain } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const envIdx = process.argv.indexOf("--env");
if (envIdx > 0) for (const line of fs.readFileSync(process.argv[envIdx + 1], "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/); if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].trim();
}
const env = (k, d) => { const v = process.env[k]; if (v === undefined || v === "") { if (d === undefined) throw new Error(`${k} is required`); return d; } return v; };
const log = (...a) => console.log("[aeterna-remote]", ...a);

const art = (file, name = file) => JSON.parse(fs.readFileSync(path.join(root, `contracts/out/${file}.sol/${name}.json`), "utf8"));
const RPC = env("REMOTE_RPC_URL"), EXPECTED = Number(env("REMOTE_EXPECTED_CHAIN_ID"));
const account = privateKeyToAccount(env("DEPLOYER_PRIVATE_KEY"));
const chain = defineChain({ id: EXPECTED, name: `remote-${EXPECTED}`, nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RPC] } } });
const pub = createPublicClient({ chain, transport: http(RPC) });
const wal = createWalletClient({ chain, account, transport: http(RPC) });

const chainId = await pub.getChainId();
if (chainId !== EXPECTED) throw new Error(`RPC chain id is ${chainId}, expected ${EXPECTED}`);
const AETERNA = BigInt(env("AETERNA_CHAIN_ID"));
const COOLDOWN = BigInt(env("WITHDRAWAL_COOLDOWN_SECONDS", "604800"));
const EPOCH = BigInt(env("EPOCH_LENGTH_SECONDS", "604800"));
const MAX1 = BigInt(env("MAX_SINGLE_RELEASE_MRV_WEI", "100000000000000000000000"));
const DAILY = BigInt(env("DAILY_RELEASE_CAP_MRV_WEI", "500000000000000000000000"));
const EXPIRY = BigInt(env("BRIDGE_EXPIRY_MARGIN_SECONDS", "900"));
const MINB = BigInt(env("MIN_BRIDGE_AMOUNT_WEI", "1000000000000000000"));
const FEE = BigInt(env("BRIDGE_FEE_BPS", "30"));
const me = account.address;
log(`chain ${chainId} deployer ${me} balance ${await pub.getBalance({ address: me })} wei`);

async function deploy(file, args = [], name = file) {
  const a = art(file, name);
  const hash = await wal.deployContract({ abi: a.abi, bytecode: a.bytecode.object, args });
  const r = await pub.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error(`${name} deploy failed`);
  log(`deployed ${name} ${r.contractAddress}`);
  return r.contractAddress;
}
async function send(address, file, functionName, args = [], name = file) {
  const hash = await wal.writeContract({ address, abi: art(file, name).abi, functionName, args });
  const r = await pub.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error(`${name}.${functionName} reverted`);
}
const read = (address, file, functionName, args = []) => pub.readContract({ address, abi: art(file).abi, functionName, args });
const role = (s) => keccak256(toBytes(s));

// ---- deploy-remote-chain.sh
let token = process.env.REMOTE_TOKEN || "";
if (token) {
  if ((await pub.getCode({ address: token })) in { undefined: 1, "0x": 1 }) throw new Error(`token ${token} has no code`);
  token = getAddress(token);
} else {
  if (env("TESTNET", "0") !== "1") throw new Error("REMOTE_TOKEN is required (TESTNET=1 deploys MockMRV)");
  log("deploying MockMRV test token (testnet only)");
  token = await deploy("MockMRV");
}
const rewards = await deploy("TimeWeightedETHRewardDistributor", [me, EPOCH, 0n]);
const vault = await deploy("MRVBridgeLiquidityVault", [me, token, 10n ** 18n, COOLDOWN, MAX1, DAILY]);
const registry = await deploy("BridgeMessageRegistry", [me]);
const guardians = await deploy("BridgeGuardianManager", [me, [me], 1n]);
const fees = await deploy("BridgeFeeCollector", [me, me, me]);

log("wiring contracts");
await send(rewards, "TimeWeightedETHRewardDistributor", "setVault", [vault]);
await send(vault, "MRVBridgeLiquidityVault", "setRewardDistributor", [rewards]);
await send(vault, "MRVBridgeLiquidityVault", "grantRole", [role("RELAYER_ROLE"), me]);
await send(vault, "MRVBridgeLiquidityVault", "grantRole", [role("PAUSER_ROLE"), me]);
await send(vault, "MRVBridgeLiquidityVault", "grantRole", [role("CAP_MANAGER_ROLE"), me]);
await send(registry, "BridgeMessageRegistry", "grantRole", [role("RELAYER_ROLE"), me]);
await send(guardians, "BridgeGuardianManager", "grantRole", [role("GUARDIAN_MANAGER_ROLE"), me]);
await send(fees, "BridgeFeeCollector", "grantRole", [role("FEE_MANAGER_ROLE"), me]);
await send(fees, "BridgeFeeCollector", "setRewardDistributor", [rewards]);
await send(vault, "MRVBridgeLiquidityVault", "configureBridge", [AETERNA, BigInt(chainId), registry, guardians, EXPIRY]);
await send(registry, "BridgeMessageRegistry", "grantRole", [role("VAULT_ROLE"), vault]);

// ---- deploy-remote-adapter.sh
const relayer = getAddress(env("RELAYER_ADDRESS"));
const adapter = await deploy("MRVBridgeDepositAdapter", [me, token, BigInt(chainId), AETERNA, vault, MINB, MAX1, DAILY, FEE]);
await send(adapter, "MRVBridgeDepositAdapter", "setGuardianManager", [guardians]);
await send(adapter, "MRVBridgeDepositAdapter", "grantRole", [role("RELAYER_ROLE"), relayer]);
// the relayer also releases from the vault and records messages (Minerva's relayer = deployer on testnets)
if (relayer !== me) {
  await send(vault, "MRVBridgeLiquidityVault", "grantRole", [role("RELAYER_ROLE"), relayer]);
  await send(registry, "BridgeMessageRegistry", "grantRole", [role("RELAYER_ROLE"), relayer]);
}
if (env("PAUSE_DEPOSITS_ON_DEPLOY", "0") === "1") {
  await send(adapter, "MRVBridgeDepositAdapter", "pauseDeposits", [true]);
  log("deposits paused on the new adapter");
}

// ---- set-remote-guardians.sh
const set = env("REMOTE_GUARDIAN_ADDRESSES", "").split(",").map((s) => s.trim()).filter(Boolean).map((s) => getAddress(s));
if (set.length) {
  const threshold = BigInt(env("REMOTE_GUARDIAN_THRESHOLD", String(Math.floor(set.length / 2) + 1)));
  for (const g of set) if (!(await read(guardians, "BridgeGuardianManager", "isGuardian", [g]))) await send(guardians, "BridgeGuardianManager", "addGuardian", [g]);
  if ((await read(guardians, "BridgeGuardianManager", "threshold")) !== threshold) await send(guardians, "BridgeGuardianManager", "setThreshold", [threshold]);
  if (!set.includes(me) && (await read(guardians, "BridgeGuardianManager", "isGuardian", [me]))) await send(guardians, "BridgeGuardianManager", "removeGuardian", [me]);
  log(`guardian set: ${await read(guardians, "BridgeGuardianManager", "guardianCount")} guardians, threshold ${await read(guardians, "BridgeGuardianManager", "threshold")}`);
}

// ---- seed-remote-liquidity.sh
const seed = BigInt(env("SEED_LIQUIDITY_WEI", "0"));
if (seed > 0n) {
  if (env("SEED_MINT_TEST", "0") === "1") await send(token, "MockMRV", "mint", [me, seed]);
  await send(token, "MockMRV", "approve", [vault, seed]);
  await send(vault, "MRVBridgeLiquidityVault", "deposit", [seed]);
  log(`available liquidity ${await read(vault, "MRVBridgeLiquidityVault", "availableLiquidity")} wei`);
}

const out = { network: `remote-${chainId}`, chainId, aeternaChainId: Number(AETERNA), deployedAt: new Date().toISOString(), deployer: me, mrvToken: token,
  contracts: { rewardDistributor: rewards, vault, messageRegistry: registry, guardianManager: guardians, feeCollector: fees, depositAdapter: adapter }, depositEvent: "MRVBridgeDeposit" };
const file = env("OUT", path.join(root, `deployments/aeterna-remote-${chainId}.json`));
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
log(`wrote ${file}`);
