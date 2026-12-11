/* Puts the official logo next to every mention of Robinhood, Ethereum/ETH, MetaMask and Minerva in visible text.
   Runs on load and on text that scripts add later (live numbers, toasts). Skips code, inputs and gradient text. */
(() => {
  const B = '/assets/img/brand/';
  const MARKS = [
    [/\bRobinhood Chain\b|\bRobinhood\b/g, 'robinhood.svg', 'Robinhood'],
    [/Ethereum|\bETH\b/g, 'ethereum.svg', 'Ethereum'],
    [/\bMetaMask\b/g, 'metamask.svg', 'MetaMask'],
    [/\bMinerva(?: Chain)?\b/g, 'minerva.png', 'Minerva'],
  ];
  const ANY = new RegExp(MARKS.map(([r]) => r.source).join('|'), 'g');
  const SKIP = 'script,style,code,pre,textarea,input,select,option,title,.gold,.bm,[data-nobrand],svg';
  const css = document.createElement('style');
  css.textContent = '.bm{display:inline;white-space:nowrap}.bm img{display:inline-block;width:1em;height:1em;margin:0 .3em 0 .05em;vertical-align:-.14em;object-fit:contain}.bm img.round{border-radius:50%;box-shadow:0 0 0 1px rgba(226,197,138,.35)}';
  document.head.appendChild(css);
  function wrap(node) {
    const t = node.nodeValue;
    ANY.lastIndex = 0;
    if (!ANY.test(t)) return;
    const frag = document.createDocumentFragment();
    let last = 0;
    ANY.lastIndex = 0;
    for (let m; (m = ANY.exec(t));) {
      const mk = MARKS.find(([r]) => { r.lastIndex = 0; const x = r.exec(m[0]); return x && x[0] === m[0]; });
      if (!mk) continue;
      frag.appendChild(document.createTextNode(t.slice(last, m.index)));
      const s = document.createElement('span'); s.className = 'bm';
      const img = document.createElement('img'); img.src = B + mk[1]; img.alt = ''; img.width = 16; img.height = 16; img.decoding = 'async';
      if (mk[1].endsWith('.png')) img.className = 'round';
      s.append(img, m[0]); frag.appendChild(s);
      last = m.index + m[0].length;
    }
    frag.appendChild(document.createTextNode(t.slice(last)));
    node.replaceWith(frag);
  }
  function scan(root) {
    if (root.nodeType === 3) { if (root.parentElement && !root.parentElement.closest(SKIP)) wrap(root); return; }
    if (root.nodeType !== 1 || root.closest(SKIP)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => n.parentElement.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const list = []; for (let n; (n = w.nextNode());) list.push(n);
    list.forEach(wrap);
  }
  const go = () => {
    scan(document.body);
    new MutationObserver((ms) => ms.forEach((m) => { if (m.type === 'characterData') scan(m.target); else m.addedNodes.forEach(scan); })).observe(document.body, { childList: true, subtree: true, characterData: true });
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go();
})();
