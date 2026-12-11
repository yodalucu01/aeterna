// Compiles contracts/src with solc 0.8.24 (london, optimizer 200 = contracts/foundry.toml)
// and writes Foundry-style artifacts to contracts/out/<File>.sol/<Contract>.json.
const fs = require('fs'), path = require('path');
const solc = require(process.env.SOLC_JS || 'solc'); // npm i solc@0.8.24
const SRC = path.join(__dirname, 'contracts/src'), OUT = path.join(__dirname, 'contracts/out');
const sources = {};
for (const f of fs.readdirSync(SRC)) if (f.endsWith('.sol')) sources['src/' + f] = { content: fs.readFileSync(path.join(SRC, f), 'utf8') };
const input = { language: 'Solidity', sources, settings: { evmVersion: 'london', optimizer: { enabled: true, runs: 200 },
  outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object', 'evm.deployedBytecode.immutableReferences', 'evm.methodIdentifiers'] } } } };
const out = JSON.parse(solc.compile(JSON.stringify(input), { import: (p) => { const f = path.join(__dirname, 'contracts', p); return fs.existsSync(f) ? { contents: fs.readFileSync(f, 'utf8') } : { error: 'not found ' + p }; } }));
const errs = (out.errors || []).filter(e => e.severity === 'error'); if (errs.length) { console.error(errs.map(e => e.formattedMessage).join('\n')); process.exit(1); }
let n = 0;
for (const [file, cs] of Object.entries(out.contracts)) for (const [name, c] of Object.entries(cs)) {
  const dir = path.join(OUT, path.basename(file)); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify({ abi: c.abi,
    bytecode: { object: '0x' + c.evm.bytecode.object }, deployedBytecode: { object: '0x' + c.evm.deployedBytecode.object, immutableReferences: c.evm.deployedBytecode.immutableReferences || {} },
    methodIdentifiers: c.evm.methodIdentifiers }, null, 1)); n++;
}
console.log('compiled', n, 'contracts with', solc.version());
