// Verifies the Robinhood Chain testnet bridge contracts on Sourcify with the exact compiler input used to deploy them.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../..'), SRC = path.join(ROOT, 'contracts/src');
const dep = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const sources = {}; for (const f of fs.readdirSync(SRC)) if (f.endsWith('.sol')) sources['src/' + f] = { content: fs.readFileSync(path.join(SRC, f), 'utf8') };
const stdJsonInput = { language: 'Solidity', sources, settings: { evmVersion: 'london', optimizer: { enabled: true, runs: 200 }, outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object', 'metadata'] } } } };
const jobs = [['MockMRV', dep.mrvToken], ['TimeWeightedETHRewardDistributor', dep.contracts.rewardDistributor], ['MRVBridgeLiquidityVault', dep.contracts.vault], ['BridgeMessageRegistry', dep.contracts.messageRegistry], ['BridgeGuardianManager', dep.contracts.guardianManager], ['BridgeFeeCollector', dep.contracts.feeCollector], ['MRVBridgeDepositAdapter', dep.contracts.depositAdapter]];
const API = 'https://sourcify.dev/server';
(async () => {
  for (const [name, addr] of jobs) {
    const r = await fetch(`${API}/v2/verify/${dep.chainId}/${addr}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ stdJsonInput, compilerVersion: '0.8.24+commit.e11b9ed9', contractIdentifier: `src/${name}.sol:${name}` }) });
    const j = await r.json().catch(() => ({}));
    if (!j.verificationId) { console.log(name, addr, 'submit', r.status, JSON.stringify(j).slice(0, 200)); continue; }
    let s = null; for (let i = 0; i < 40; i++) { await new Promise((x) => setTimeout(x, 3000)); s = await (await fetch(`${API}/v2/verify/${j.verificationId}`)).json(); if (s.isJobCompleted) break; }
    console.log(name.padEnd(34), addr, s?.contract?.match || s?.contract?.runtimeMatch || '-', s?.error ? 'ERROR ' + (s.error.customCode || '') + ' ' + String(s.error.message).slice(0, 140) : '');
  }
})();
