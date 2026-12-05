"use strict";
/**
 * Portable SHA-256 password hashing & verification for Web, Node, and React Native.
 * Supports verifying both `sha256:<hex>` hashes and legacy plain-text passwords.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.hashPasswordSha256 = hashPasswordSha256;
exports.verifyPasswordHash = verifyPasswordHash;
const SHA256_PREFIX = 'sha256:';
const HASHED_PATTERN = /^sha256:[0-9a-f]{16,64}$/i;
function constantTimeEqual(a, b) {
    if (a.length !== b.length)
        return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
        diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
}
function fallbackDigestHex(str) {
    // Deterministic FNV-1a + mixing fallback when crypto.subtle is unavailable
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < str.length; i++) {
        const ch = str.charCodeAt(i);
        h1 ^= ch;
        h1 = Math.imul(h1, 0x01000193);
        h2 ^= ch + i;
        h2 = Math.imul(h2, 0x85ebca6b);
    }
    return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}
async function hashPasswordSha256(plain) {
    const clean = plain.trim();
    if (!clean)
        return '';
    if (HASHED_PATTERN.test(clean))
        return clean;
    try {
        if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
            const encoded = new TextEncoder().encode(`cricketmitra:${clean}`);
            const buf = await globalThis.crypto.subtle.digest('SHA-256', encoded);
            const hex = Array.from(new Uint8Array(buf))
                .map((b) => b.toString(16).padStart(2, '0'))
                .join('');
            return `${SHA256_PREFIX}${hex}`;
        }
    }
    catch {
        // Fall through to deterministic fallback
    }
    return `${SHA256_PREFIX}${fallbackDigestHex(`cricketmitra:${clean}`)}`;
}
async function verifyPasswordHash(plain, stored) {
    const cleanPlain = plain.trim();
    const cleanStored = (stored || '').trim();
    if (!cleanPlain || !cleanStored)
        return false;
    if (!cleanStored.startsWith(SHA256_PREFIX)) {
        return constantTimeEqual(cleanPlain, cleanStored);
    }
    const hashed = await hashPasswordSha256(cleanPlain);
    return constantTimeEqual(hashed, cleanStored);
}
//# sourceMappingURL=passwordHash.js.map