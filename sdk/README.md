# aeterna-chain

SDK and CLI for **AETERNA Chain**, a proof-of-work Layer 1 where every account is post-quantum: the node accepts only type `0x4D` transactions signed with **ML-DSA-65** (NIST FIPS 204) and refuses ordinary ECDSA transactions.

- Accounts and signing use Minerva's MIT SDK, [`@minervaquantum/pq-native-tx`](https://www.npmjs.com/package/@minervaquantum/pq-native-tx). AETERNA is a Minerva fork with its own chain ids.
- Recovery Kits use the same format as [aeternachain.org](https://aeternachain.org), so a kit downloaded from the site works here and the other way round.
- Network today: **AETERNA testnet, chain 46638**. Test coins have no value. Mainnet is not live.

## CLI

```bash
npx aeterna-chain new                      # ML-DSA-65 account, saved as ./aeterna-kit.json (encrypted)
npx aeterna-chain faucet                   # 10 test AETERNA
npx aeterna-chain send 0x000000000000000000000000000000000000dEaD 1
npx aeterna-chain tx <hash>                # type 0x4d (post-quantum, ML-DSA-65)
npx aeterna-chain check-ecdsa              # sends the node an ordinary ECDSA tx and prints its refusal
npx aeterna-chain chain                    # height, block time, mined, burned, supply
```

`--kit <file>` picks a Recovery Kit (default `./aeterna-kit.json` or `AETERNA_KIT`). `AETERNA_PASSPHRASE` skips the prompt in scripts.

## SDK

```js
import { AeternaClient, newAccount, toKit, accountFromKit, parseUnits, DEAD } from "aeterna-chain";

const c = new AeternaClient("testnet");
const acc = newAccount();                         // { seed, publicKey, privateKey, address }
const kit = toKit(acc, "a long passphrase");      // store this, not the seed
await c.wait((await c.faucet(acc.address)).hash);
const hash = await c.send(acc, { to: DEAD, value: parseUnits("1") });
const receipt = await c.wait(hash);               // status 0x1; the transaction is type 0x4d
```

| Export | What it does |
|---|---|
| `newAccount(seed?)` | 32-byte seed -> ML-DSA-65 key pair -> account address |
| `toKit(account, pass)` / `accountFromKit(kit, pass)` | encrypted Recovery Kit (scrypt N=2^15 + XChaCha20-Poly1305) |
| `AeternaClient#send(account, { to, value, data, gas })` | signs one type-0x4D transaction and sends it with `minerva_sendRawPQTransaction` |
| `AeternaClient#rpc / balance / wait / receipt / transaction / faucet / stats` | JSON-RPC and site API helpers |
| `parseUnits / formatUnits` | 18-decimal amounts |

## Test

`npm test` runs against the live testnet: kit round-trip, wrong passphrase refused, ECDSA refused by the node, faucet, and one ML-DSA-65 transfer that must come back as type `0x4d`, status success.

## Status

Technical experiment. Neither the node changes nor this SDK have had a third-party audit. Source: [github.com/yodalucu01/aeterna](https://github.com/yodalucu01/aeterna). MIT.
