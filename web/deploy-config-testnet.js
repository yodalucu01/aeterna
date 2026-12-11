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
  token: '', buyUrl: '', x: 'https://x.com/aeternachain',
  // Testnet bridge: Minerva Bridge contracts on Robinhood Chain testnet (46630) <-> AETERNA testnet.
  bridge: { remoteChainId: 46630, remoteName: 'Robinhood Chain Testnet', remoteShort: 'Robinhood', remoteRpc: '/rpc-remote', remoteRpcPublic: ['https://rpc.testnet.chain.robinhood.com'], remoteExplorer: 'https://explorer.testnet.chain.robinhood.com', testToken: true, feeBps: 30, fastLaneMax: '1000',
    nativeVault: '0x0000000000000000000000000000000000000303', token: '0xa1b4bf76e5c5abcbfe15196e05199b2334a93f7e', adapter: '0x4315864c1c900993b5c585eed90fa17d6cb5f680', vault: '0xc8ba43785ecb8e42de0b9fad23face8481bfae66', rewards: '0x597049e000b3f2b87def46eb0a5ea7660965a085', registry: '0x1ae17f12f44a812982cab37fb33a1f204e6a1988', guardians: '0x8b3a9086b9cb8c8e2143fde727998d076ddbbfed', fees: '0x78d4eccea33cd06c8d4536f86cb3d8479cd6338b' }
};
