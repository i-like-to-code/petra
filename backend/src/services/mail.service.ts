import nodemailer, { Transporter } from 'nodemailer';

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (transporter) return transporter;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) {
    throw new Error('SMTP_USER / SMTP_PASS are not configured in environment variables');
  }
  const port = Number(process.env.SMTP_PORT) || 465;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: { user, pass: pass.replace(/\s+/g, '') },
  });
  return transporter;
}

export async function sendOtpEmail(to: string, code: string, purposeLabel: string): Promise<void> {
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;
  await getTransporter().sendMail({
    from,
    to,
    subject: `Petra Cements - Your OTP for ${purposeLabel}`,
    text: `Your OTP for ${purposeLabel} is ${code}. It is valid for 10 minutes. Do not share it with anyone.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px">
      <h2 style="color:#dc2626;margin:0 0 12px">Petra Cements</h2>
      <p style="color:#334155">Your OTP for <b>${purposeLabel}</b> is:</p>
      <p style="font-size:32px;letter-spacing:8px;font-weight:800;color:#0f172a;margin:16px 0">${code}</p>
      <p style="color:#64748b;font-size:13px">Valid for 10 minutes. Do not share this code with anyone.</p>
    </div>`,
  });
}
