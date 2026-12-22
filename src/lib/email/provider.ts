export type EmailProviderName =
  | "console"
  | "mailpit"
  | "smtp"
  | "resend"
  | "brevo";

export interface OutboundEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export function getEmailProviderName(): EmailProviderName {
  const raw = (process.env.EMAIL_PROVIDER || "console").toLowerCase();
  if (
    raw === "mailpit" ||
    raw === "smtp" ||
    raw === "resend" ||
    raw === "brevo"
  ) {
    return raw;
  }
  return "console";
}

function getFromHeader(): string {
  return (
    process.env.EMAIL_FROM ||
    "The Innovation Express <noreply@the-innovation.org>"
  );
}

/**
 * Pluggable email dispatcher:
 * - `console`: logs OTP emails to stdout (local dev default)
 * - `mailpit` / `smtp`: dynamic `import("nodemailer")` so Cloudflare Workers never bundles it
 * - `resend`: pure HTTP fetch (free tier: 100/day, 3,000/mo)
 * - `brevo`: pure HTTP fetch (free tier: 300/day)
 */
export async function sendEmail(message: OutboundEmail): Promise<void> {
  const provider = getEmailProviderName();
  const from = getFromHeader();

  if (provider === "console") {
    console.log(
      [
        "================ [DEV EMAIL: CONSOLE] ================",
        `From:    ${from}`,
        `To:      ${message.to}`,
        `Subject: ${message.subject}`,
        "------------------------------------------------------",
        message.text,
        "======================================================",
      ].join("\n")
    );
    return;
  }

  if (provider === "mailpit" || provider === "smtp") {
    // Dynamic import keeps Cloudflare Workers bundle free of Node SMTP deps
    const nodemailer = await import("nodemailer");
    const host = process.env.SMTP_HOST || "localhost";
    const port = Number(process.env.SMTP_PORT || 1025);
    const secure = process.env.SMTP_SECURE === "true";
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: user && pass ? { user, pass } : undefined,
    });

    await transporter.sendMail({
      from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
    return;
  }

  if (provider === "resend") {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      throw new Error("RESEND_API_KEY is not configured.");
    }
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Resend API error (${res.status}): ${body.slice(0, 200)}`);
    }
    return;
  }

  if (provider === "brevo") {
    const apiKey = process.env.BREVO_API_KEY;
    if (!apiKey) {
      throw new Error("BREVO_API_KEY is not configured.");
    }
    // Parse "Display Name <addr@domain>" if provided
    const match = from.match(/^(.*?)\s*<([^>]+)>$/);
    const sender = match
      ? { name: match[1].replace(/^"|"$/g, "").trim(), email: match[2].trim() }
      : { name: "The Innovation Express", email: from.trim() };

    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sender,
        to: [{ email: message.to }],
        subject: message.subject,
        textContent: message.text,
        htmlContent: message.html,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Brevo API error (${res.status}): ${body.slice(0, 200)}`);
    }
  }
}

export function buildOtpEmail(
  purpose: "REGISTER" | "PASSWORD_RESET",
  code: string
): Omit<OutboundEmail, "to"> {
  const isRegister = purpose === "REGISTER";
  const subject = isRegister
    ? `Your verification code: ${code} — The Innovation Express`
    : `Password reset code: ${code} — The Innovation Express`;

  const headline = isRegister
    ? "Verify your institutional email"
    : "Reset your password";

  const intro = isRegister
    ? "Use the 6-digit code below to verify your institutional email address for The Innovation Express Fast-Track portal."
    : "Use the 6-digit code below to reset your password for The Innovation Express.";

  const text = [
    headline,
    "",
    intro,
    "",
    `Verification code: ${code}`,
    "",
    "This code expires in 10 minutes and can be used once.",
    "If you did not request this code, you can safely ignore this email.",
    "",
    "— The Innovation Express Editorial Office",
  ].join("\n");

  const html = `<!doctype html>
<html>
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#F8FAFC; padding:32px 16px; color:#0F172A;">
    <div style="max-width:520px; margin:0 auto; background:#FFFFFF; border:1px solid #E2E8F0; border-radius:12px; padding:32px;">
      <p style="margin:0 0 8px; font-size:12px; font-weight:600; letter-spacing:0.08em; text-transform:uppercase; color:#2563EB;">The Innovation Express</p>
      <h1 style="margin:0 0 12px; font-size:22px; color:#0F172A;">${headline}</h1>
      <p style="margin:0 0 24px; font-size:15px; line-height:1.5; color:#334155;">${intro}</p>
      <div style="background:#F1F5F9; border:1px solid #CBD5E1; border-radius:8px; padding:18px; text-align:center; margin-bottom:24px;">
        <span style="font-size:32px; font-weight:700; letter-spacing:0.24em; color:#0F172A; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;">${code}</span>
      </div>
      <p style="margin:0 0 8px; font-size:13px; color:#64748B;">This code expires in <strong>10 minutes</strong> and can only be used once.</p>
      <p style="margin:0; font-size:13px; color:#64748B;">If you did not request this email, please ignore it.</p>
    </div>
  </body>
</html>`;

  return { subject, text, html };
}
