/* AETERNA Chain settings. Every page reads this file.
   rpc and api are served by server.mjs next to the site (a filtered proxy to an AETERNA node + the indexer). */
window.CONFIG = {
  chainId: 46638,                 // 46637 devnet · 46638 testnet · 46639 mainnet
  chainName: 'AETERNA testnet',
  rpc: '/rpc',
  api: '/api/chain',
  faucet: true,                   // devnet/testnet only
  ticker: 'AETERNA',
  gallery: '0xeb4257263d3d0daf207f840ef6886d8fa3e05f5b',
  bootnodes: 'enode://ed08652f77feca5743a222ddef5ad5898f3774b4646d27081f4ce9ff2d834257cb4348ab8c09c36f7fa3fe71cdaa06a7595e2a029facda38ee9d4df5a615b8ba@203.194.113.116:30403',                  // enode list for miners, filled when the public nodes run
  // AETERNA on Robinhood Chain (Pons), bridged like MRV. Empty until launch.
  token: '', buyUrl: '', x: 'https://x.com/aeternachain'
};
