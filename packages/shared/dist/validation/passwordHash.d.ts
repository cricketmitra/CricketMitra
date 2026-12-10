/**
 * Portable SHA-256 password hashing & verification for Web, Node, and React Native.
 * Uses a standard pure-JS SHA-256 implementation as fallback when crypto.subtle
 * is unavailable (e.g. React Native Hermes), ensuring identical 64-char hashes
 * across Web, Server, and Mobile, while remaining backward-compatible with
 * legacy 16-char fallback hashes and plain-text passwords.
 */
export declare function hashPasswordSha256(plain: string): Promise<string>;
export declare function verifyPasswordHash(plain: string, stored: string): Promise<boolean>;
//# sourceMappingURL=passwordHash.d.ts.map