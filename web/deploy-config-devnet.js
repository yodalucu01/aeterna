/* AETERNA Chain settings. Every page reads this file.
   rpc and api are served by server.mjs next to the site (a filtered proxy to an AETERNA node + the indexer). */
window.CONFIG = {
  chainId: 46637,                 // 46637 devnet · 46638 testnet · 46639 mainnet
  chainName: 'AETERNA devnet',
  rpc: '/rpc',
  api: '/api/chain',
  faucet: true,                   // devnet/testnet only
  ticker: 'AETERNA',
  gallery: '0xc601bfe403cf5a8c3986ae3438bdecfe7b486229',
  bootnodes: '',                  // enode list for miners, filled when the public nodes run
  // AETERNA on Robinhood Chain (Pons), bridged like MRV. Empty until launch.
  token: '', buyUrl: '', x: ''
};
