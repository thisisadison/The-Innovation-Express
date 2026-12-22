/**
 * Optional Cloudflare Turnstile verification (works globally including mainland China).
 * Automatically bypassed when `TURNSTILE_SECRET_KEY` is not set (local dev).
 */
export async function verifyTurnstileToken(
  token: string | undefined | null,
  remoteIp?: string
): Promise<{ ok: boolean; error?: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    return { ok: true };
  }

  if (!token || typeof token !== "string" || token.trim().length === 0) {
    return { ok: false, error: "Please complete the bot verification check." };
  }

  try {
    const form = new URLSearchParams();
    form.set("secret", secret);
    form.set("response", token.trim());
    if (remoteIp) form.set("remoteip", remoteIp);

    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form.toString(),
      }
    );

    if (!res.ok) {
      return { ok: false, error: "Verification service temporarily unavailable." };
    }

    const data = (await res.json()) as { success?: boolean };
    if (!data.success) {
      return { ok: false, error: "Bot verification failed. Please try again." };
    }

    return { ok: true };
  } catch {
    return { ok: false, error: "Could not reach verification service." };
  }
}
