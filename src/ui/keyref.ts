let k: CryptoKey | null = null
export function setVaultKey(x: CryptoKey | null) { k = x }
export function getVaultKey() { return k }
