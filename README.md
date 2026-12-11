# AETERNA

A proof-of-work Layer 1 where every account is post-quantum. The node accepts only type `0x4D` transactions signed with ML-DSA-65 (NIST FIPS 204); ordinary ECDSA transactions are refused at the protocol. 70% of every base fee is burned and 30% goes to the block's miner. New coins come only from mining: 1 AETERNA per block, halving every 10,500,000 blocks.

AETERNA is built from [Minerva](https://github.com/MinervaQuantum/minerva-network) (MIT). It keeps Minerva's consensus rules, system contracts and bridge, and changes the chain ids, the genesis, the client name and the `doctor` checks.

- Site: https://aeternachain.org
- X: https://x.com/aeternachain
- Proof, every claim re-checked live (no JavaScript needed): https://aeternachain.org/proof/ · [JSON](https://aeternachain.org/proof.json) · [llms.txt](https://aeternachain.org/llms.txt)

## Status

| Part | State | Check it |
|---|---|---|
| Public testnet, chain id 46638 | Live, one public node mining | `curl -s https://aeternachain.org/rpc -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]}'` |
| Post-quantum only | Live: legacy transactions are refused | [/verify/](https://aeternachain.org/verify/) sends a signed legacy transfer and shows the node's error |
| Genesis contracts | Live: 0x0201 to 0x0205 (system), 0x0301 to 0x0303 (bridge) | [/network/](https://aeternachain.org/network/) |
| Bridge to Robinhood Chain testnet (46630) | Live: value moved both ways, relayer running | [/bridge/](https://aeternachain.org/bridge/), contracts verified on [Sourcify](https://repo.sourcify.dev/46630/0x4315864c1c900993b5c585eed90fa17d6cb5f680) |
| Node downloads (Linux static, Windows) | Live with SHA-256 | [/download/SHA256SUMS](https://aeternachain.org/download/SHA256SUMS) |
| AETERNA token on Robinhood Chain | Not launched yet | |
| Mainnet, chain id 46639 | Not yet | [/roadmap/](https://aeternachain.org/roadmap/) |
| Third-party audit | Not done | |

## Repository

```
node/       patch on top of minerva-network (CoreGeth 1.12.22): client name "aeterna", doctor knows aeterna-devnet/testnet/mainnet
networks/   genesis files: devnet 46637, testnet 46638 (with the bridge contracts), testnet bridge deployment record
bridge/     AETERNA port of Minerva Bridge tooling: Foundry-free remote deploy, Sourcify verification, compile script, installer patch
contracts/  AeternaGalleryNative.sol (the gallery on the home page, Shanghai EVM)
ops/        genesis maker, gallery deploy, bridge key generator, bridge live check, systemd units, nginx config
web/        site server (filtered RPC proxy, block indexer, faucet, owner panel, /proof), static site and page generators
```

## Build the node

```sh
git clone https://github.com/MinervaQuantum/minerva-network
cd minerva-network
git checkout "$(cut -d' ' -f3 ../aeterna/node/UPSTREAM)"
git apply ../aeterna/node/patches/aeterna-node.patch
cd clients/minerva-node/coregeth
# static Linux build (works on old glibc, e.g. AlmaLinux 8)
docker run --rm -v "$PWD":/src -w /src golang:1.22-alpine sh -c \
  'apk add -q build-base linux-headers && CGO_ENABLED=1 go build -trimpath -ldflags "-s -w -linkmode external -extldflags -static" -o aeterna-geth ./cmd/geth'
```

## Run a testnet node and mine

```sh
./aeterna-geth init --datadir aeterna networks/aeterna-testnet/genesis.json
./aeterna-geth --datadir aeterna --networkid 46638 \
  --bootnodes enode://ed08652f77feca5743a222ddef5ad5898f3774b4646d27081f4ce9ff2d834257cb4348ab8c09c36f7fa3fe71cdaa06a7595e2a029facda38ee9d4df5a615b8ba@203.194.113.116:30403 \
  --mine --miner.threads 4 --miner.etherbase <your AETERNA post-quantum address>
./aeterna-geth doctor --rpc http://127.0.0.1:8545 --network aeterna-testnet
```

Create a post-quantum address on https://aeternachain.org (the key is made and kept in your browser) or with the SDK `@minervaquantum/pq-native-tx`. Only that kind of address can spend what it mines.

## Bridge

AETERNA uses Minerva Bridge unchanged (MIT, https://github.com/MinervaQuantum/minerva-bridge): liquidity-backed, no wrapped token. On AETERNA, `MinervaNativeBridgeVault` (0x…0303) releases native coins after 2 of 3 ML-DSA-65 guardian signatures checked by `MinervaPQGuardianVerifier` (0x…0302). On Robinhood Chain the ERC-20 is held in `MRVBridgeLiquidityVault`, deposits go through `MRVBridgeDepositAdapter`, and releases need 2 of 3 ECDSA guardians. Fee 0.3%, max 100,000 per transfer, 500,000 per day.

Testnet deployment (Robinhood Chain testnet, all exact matches on Sourcify): see [bridge/deployments/robinhood-testnet.json](bridge/deployments/robinhood-testnet.json).

To reproduce: clone minerva-bridge, apply `bridge/patches/aeterna-bridge.patch`, copy `bridge/scripts/*` to `scripts/aeterna/`, then

```sh
node compile-forge-style.cjs                                  # solc 0.8.24, london, optimizer 200
node scripts/aeterna/deploy-remote.mjs --env <secrets file>   # remote side
node scripts/minerva/install-native-bridge-genesis.mjs --network aeterna-testnet --genesis <genesis.json>
node scripts/aeterna/sourcify-verify.cjs deployments/robinhood-testnet.json
```

Keys are never in this repository. `ops/bridge-keys.mjs` creates them on the server into a 0600 file.

## Site

`web/server.mjs` serves the site, a method-filtered RPC proxy, a block indexer (`/api/chain`), the testnet faucet, the bridge proxies and `/proof`. `web/panel.mjs` is the owner panel: sign-in by wallet signature, CA posting, buy back and burn, and dev burn, all signed by the owner's wallet; the server holds no key.

## Security

This is a technical experiment. Neither the node changes nor the contracts have been audited by a third party. The testnet has one public node today, and the bridge's guardians and relayer are run by one operator.

## License

MIT for the AETERNA changes, see [LICENSE](LICENSE). The node is a fork of CoreGeth / go-ethereum (LGPL-3.0 library, GPL-3.0 binaries) through Minerva; the patch in `node/` is distributed under the same terms as the files it changes.
