import nodemailer, { type Transporter } from "nodemailer";

let cached: Transporter | null | undefined;

/**
 * Build (once) a nodemailer transport from SMTP_* env vars.
 * If SMTP is not configured, returns null and we fall back to console logging
 * so the OTP/reset flows remain testable in development without a mail server.
 */
function getTransporter(): Transporter | null {
  if (cached !== undefined) return cached;

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
    const port = Number(SMTP_PORT || 587);
    cached = nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
  } else {
    cached = null;
  }
  return cached;
}

export async function sendMail(opts: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<void> {
  const transporter = getTransporter();
  const from = process.env.SMTP_FROM || "Dreamora Store <no-reply@dreamorastore.local>";

  if (!transporter) {
    // Development fallback — no SMTP configured.
    // eslint-disable-next-line no-console
    console.log(
      `\n[MAILER:DEV] SMTP not configured — email not sent.\n  To: ${opts.to}\n  Subject: ${opts.subject}\n  ${opts.text ?? opts.html}\n`
    );
    return;
  }

  await transporter.sendMail({ from, ...opts });
}

const brandWrap = (title: string, body: string) => `
  <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#171717">
    <h2 style="margin:0 0 16px">${title}</h2>
    ${body}
    <p style="margin-top:24px;font-size:12px;color:#737373">If you didn't request this, you can safely ignore this email.</p>
  </div>`;

export async function sendOtpEmail(to: string, otp: string): Promise<void> {
  await sendMail({
    to,
    subject: "Your verification code",
    text: `Your verification code is ${otp}. It expires in 10 minutes.`,
    html: brandWrap(
      "Verify your email",
      `<p>Use the code below to verify your account. It expires in 10 minutes.</p>
       <div style="font-size:32px;font-weight:700;letter-spacing:8px;padding:16px 0">${otp}</div>`
    ),
  });
}

export async function sendPasswordResetEmail(to: string, otp: string): Promise<void> {
  await sendMail({
    to,
    subject: "Reset your password",
    text: `Your password reset code is ${otp}. It expires in 10 minutes.`,
    html: brandWrap(
      "Reset your password",
      `<p>Use the code below to reset your password. It expires in 10 minutes.</p>
       <div style="font-size:32px;font-weight:700;letter-spacing:8px;padding:16px 0">${otp}</div>`
    ),
  });
}
