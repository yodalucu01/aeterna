// Live test against AETERNA testnet: new account -> faucet -> ML-DSA-65 transfer -> receipt type 0x4D; ECDSA refused; kit round-trip.
import { AeternaClient, newAccount, accountFromKit, toKit, parseUnits, formatUnits, DEAD } from "../index.mjs";
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts";
const c = new AeternaClient("testnet"); let fail = 0;
const ok = (cond, msg) => { console.log((cond ? "PASS " : "FAIL ") + msg); if (!cond) fail++; };
ok((await c.chainId()) === 46638, "RPC is AETERNA testnet (46638)");
const acc = newAccount(), kit = toKit(acc, "correct horse battery staple");
ok(accountFromKit(kit, "correct horse battery staple").address === acc.address, "Recovery Kit round-trip gives the same address");
let wrong = false; try { accountFromKit(kit, "wrong passphrase here"); } catch { wrong = true; } ok(wrong, "wrong passphrase is refused");
const w = privateKeyToAccount(generatePrivateKey());
const raw = await w.signTransaction({ type: "legacy", chainId: 46638, nonce: 0, gasPrice: 2_000_000_000n, gas: 21_000n, to: DEAD, value: 1n });
let refused = ""; try { await c.rpc("eth_sendRawTransaction", [raw]); } catch (e) { refused = e.message; } ok(/not supported/.test(refused), "ECDSA transaction refused by the node");
if (process.env.SKIP_FAUCET) { console.log("skip faucet/send"); process.exit(fail ? 1 : 0); }
const f = await c.faucet(acc.address); await c.wait(f.hash);
ok((await c.balance(acc.address)) > 0n, "faucet funded the new account: " + formatUnits(await c.balance(acc.address)));
const h = await c.send(acc, { to: DEAD, value: parseUnits("1") }); const r = await c.wait(h); const t = await c.transaction(h);
ok(r.status === "0x1" && t.type === "0x4d", `ML-DSA-65 transfer ${h} type ${t.type} status ${r.status}`);
process.exit(fail ? 1 : 0);
