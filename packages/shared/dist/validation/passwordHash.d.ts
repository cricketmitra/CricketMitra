/**
 * Portable SHA-256 password hashing & verification for Web, Node, and React Native.
 * Supports verifying both `sha256:<hex>` hashes and legacy plain-text passwords.
 */
export declare function hashPasswordSha256(plain: string): Promise<string>;
export declare function verifyPasswordHash(plain: string, stored: string): Promise<boolean>;
//# sourceMappingURL=passwordHash.d.ts.map