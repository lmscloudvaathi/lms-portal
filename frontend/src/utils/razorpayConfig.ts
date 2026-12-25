/** Shared Razorpay frontend config + helpers. */

export function getRazorpayKeyId(): string {
  return String(import.meta.env.VITE_RAZORPAY_KEY_ID || "").trim();
}

export function getRazorpayPayLinkUrl(): string {
  return String(import.meta.env.VITE_RAZORPAY_PAYLINK_URL || "").trim();
}

export function isRazorpayKeyConfigured(): boolean {
  const key = getRazorpayKeyId();
  return Boolean(key) && !key.includes("replace_me") && !key.includes("your_razorpay");
}

function isUsableQuizCheckoutKey(key: string): boolean {
  const value = key.trim();
  if (!value) return false;
  const lower = value.toLowerCase();
  if (lower.includes("replace_me") || lower.includes("your_razorpay") || lower.includes("placeholder")) {
    return false;
  }
  return value.startsWith("rzp_");
}

/** Prefer the key returned with the Razorpay order so quiz checkout uses the same account already set up on the server. */
export function resolveRazorpayCheckoutKey(orderKeyId?: unknown): string {
  const fromOrder = String(orderKeyId || "").trim();
  if (isUsableQuizCheckoutKey(fromOrder)) return fromOrder;
  const fromEnv = getRazorpayKeyId();
  return isUsableQuizCheckoutKey(fromEnv) ? fromEnv : "";
}

/** Opens the hosted Razorpay.me payment link in a new tab. */
export function openRazorpayPayLink(): boolean {
  const url = getRazorpayPayLinkUrl();
  if (!url) return false;
  window.open(url, "_blank", "noopener,noreferrer");
  return true;
}
