import { bytesToHex, randomBytes } from "@noble/hashes/utils.js";

export function createRecurringExpenseId(): string {
  // getRandomValues is also available when the ledger is served over HTTP on a LAN.
  const bytes = randomBytes(16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytesToHex(bytes);
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}
