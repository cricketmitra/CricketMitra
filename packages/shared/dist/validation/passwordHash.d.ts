/**
 * CricketMitra password hashing & verification helpers.
 *
 * New hashes use salted PBKDF2-HMAC-SHA256 via WebCrypto (available in modern
 * browsers, Node 18+ and edge runtimes). Legacy unsalted `sha256:` hashes are
 * still accepted for verification during migration so existing accounts are
 * not locked out, but they are never generated for new passwords and
 * plaintext password comparison is rejected.
 */
/**
 * Hash a password with a unique random salt using PBKDF2-HMAC-SHA256.
 * The historical function name is retained for API compatibility.
 */
export declare function hashPasswordSha256(plain: string): Promise<string>;
export declare function verifyPasswordHash(plain: string, stored: string): Promise<boolean>;
export declare function isLegacyPasswordHash(stored: string): boolean;
//# sourceMappingURL=passwordHash.d.ts.map