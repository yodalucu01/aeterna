// A user-style lock on the AETERNA devnet; the running relayer service must release it on the remote side.
import { createPublicClient, encodeFunctionData, http, parseAbi, getAddress } from "viem";
const root = new URL("../../", import.meta.url).href; // run from minerva-bridge/scripts/aeterna/
const pq = await import(root + "packages/minerva-pq-tx/src/index.ts");
const seed = process.env.MINERVA_RELAYER_PQ_SEED!;
const kp = pq.generateMLDSA65KeyPair(seed);
const from = pq.deriveMinervaPQAccountAddress(kp.publicKey);
const to = getAddress("0x" + "c0ffee".padStart(40, "0"));
const minerva = createPublicClient({ transport: http("http://127.0.0.1:8655") });
const remote = createPublicClient({ transport: http("http://127.0.0.1:8546") });
const token = process.env.BRIDGE_ROBINHOOD_TESTNET_MRV_TOKEN as `0x${string}`;
const erc = parseAbi(["function balanceOf(address) view returns (uint256)"]);
const before = await remote.readContract({ address: token, abi: erc, functionName: "balanceOf", args: [to] });
const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
const data = encodeFunctionData({ abi: parseAbi(["function lockNativeMRVTo(uint256 remoteChainId, address recipient, uint256 deadline) payable returns (bytes32)"]), functionName: "lockNativeMRVTo", args: [46630n, to, deadline] });
const nonce = await minerva.getTransactionCount({ address: from });
const signed = pq.signMinervaPQTxV1({ chainId: 46637, nonce, gasTipCap: 1_000_000_000n, gasFeeCap: 2_000_000_000n, gas: 1_500_000n, factorySalt: pq.MINERVA_ZERO_HASH ?? "0x" + "00".repeat(32), to: "0x0000000000000000000000000000000000000303", value: 5n * 10n ** 18n, data, pqPublicKey: kp.publicKey, pqPrivateKey: kp.privateKey });
const hash = await pq.sendRawMinervaPQTxV1(signed.rawTransaction, { rpcUrl: "http://127.0.0.1:8655" });
const r = await minerva.waitForTransactionReceipt({ hash });
console.log("lock", r.status, hash, "block", r.blockNumber);
const t0 = Date.now();
for (;;) {
  const now = await remote.readContract({ address: token, abi: erc, functionName: "balanceOf", args: [to] });
  if (now > before) { console.log("released by the relayer service:", (now - before).toString(), "wei after", Math.round((Date.now() - t0) / 1000), "s"); break; }
  if (Date.now() - t0 > 600000) { console.log("not released within 10 min"); process.exit(1); }
  await new Promise((s) => setTimeout(s, 3000));
}
