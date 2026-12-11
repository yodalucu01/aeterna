// Recovery Kit: the 32-byte account seed encrypted with scrypt (N=2^15, r=8, p=1) + XChaCha20-Poly1305.
// Byte-for-byte the format aeternachain.org downloads, so a kit made on the site opens here and the other way round.
import { keccak_256 } from "@noble/hashes/sha3.js";
import { scrypt } from "@noble/hashes/scrypt.js";
import { randomBytes } from "@noble/hashes/utils.js";
import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";

export const hex = (b) => "0x" + Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
export function bytes(h) {
  if (h instanceof Uint8Array) return h;
  const s = String(h).replace(/^0x/, "");
  if (s.length % 2 || /[^0-9a-f]/i.test(s)) throw new Error("not hex: " + String(h).slice(0, 20));
  return Uint8Array.from(s.match(/../g) || [], (x) => parseInt(x, 16));
}
const kdf = (pass, salt) => scrypt(new TextEncoder().encode(pass), salt, { N: 1 << 15, r: 8, p: 1, dkLen: 32 });

export function makeRecoveryKit(seed, passphrase, account) {
  if (String(passphrase).length < 12) throw new Error("Use a passphrase of at least 12 characters.");
  const salt = randomBytes(16), nonce = randomBytes(24);
  const ct = xchacha20poly1305(kdf(passphrase, salt), nonce).encrypt(bytes(seed));
  const identity = hex(keccak_256(ml_dsa65.keygen(bytes(seed)).publicKey));
  return { v: 1, kind: "aeterna-recovery-kit", account, identity, kdf: "scrypt-N32768-r8-p1", salt: hex(salt), nonce: hex(nonce), ct: hex(ct) };
}
export function openRecoveryKit(kit, passphrase) {
  if (!kit || kit.kind !== "aeterna-recovery-kit") throw new Error("This is not an AETERNA Recovery Kit.");
  try { return hex(xchacha20poly1305(kdf(passphrase, bytes(kit.salt)), bytes(kit.nonce)).decrypt(bytes(kit.ct))); }
  catch { throw new Error("Wrong passphrase for this Recovery Kit."); }
}
