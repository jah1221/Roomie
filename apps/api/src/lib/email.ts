import nodemailer from 'nodemailer';
import type { ApiEnv } from '../config/env.js';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

export class ConsoleEmailSender implements EmailSender {
  readonly sent: EmailMessage[] = [];

  async send(message: EmailMessage): Promise<void> {
    this.sent.push(message);
    if (process.env.NODE_ENV !== 'test') {
      console.info(`[Roomie Email -> ${message.to}] ${message.subject}\n${message.text}`);
    }
  }
}

export class ResendEmailSender implements EmailSender {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}

  async send(message: EmailMessage): Promise<void> {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: this.from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Resend email delivery failed (${res.status}): ${body}`);
    }
  }
}

export class BrevoEmailSender implements EmailSender {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}

  private parseSender(): { name: string; email: string } {
    const match = this.from.trim().match(/^(.+?)\s*<([^>]+)>$/);
    if (match) {
      return { name: match[1].trim(), email: match[2].trim() };
    }
    return { name: 'Roomie', email: this.from.trim() };
  }

  async send(message: EmailMessage): Promise<void> {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': this.apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: this.parseSender(),
        to: [{ email: message.to }],
        subject: message.subject,
        textContent: message.text,
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Brevo email delivery failed (${res.status}): ${body}`);
    }
  }
}

export class WebhookEmailSender implements EmailSender {
  constructor(
    private readonly webhookUrl: string,
    private readonly secret?: string,
  ) {}

  async send(message: EmailMessage): Promise<void> {
    const res = await fetch(this.webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        secret: this.secret ?? '',
        to: message.to,
        subject: message.subject,
        text: message.text,
      }),
    });

    const bodyText = await res.text().catch(() => '');
    if (!res.ok) {
      throw new Error(`Webhook email delivery failed (${res.status}): ${bodyText}`);
    }
    if (bodyText.trim().toLowerCase() === 'unauthorized') {
      throw new Error('Webhook email delivery rejected: unauthorized secret.');
    }
    try {
      const parsed = JSON.parse(bodyText) as { ok?: boolean; error?: string };
      if (parsed && parsed.ok === false) {
        throw new Error(`Webhook email delivery failed: ${parsed.error ?? bodyText}`);
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('Webhook email delivery failed')) {
        throw err;
      }
    }
  }
}

export class GmailSmtpEmailSender implements EmailSender {
  private readonly transporter: nodemailer.Transporter;

  constructor(
    private readonly gmailUser: string,
    gmailAppPassword: string,
    private readonly from: string,
  ) {
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: gmailUser,
        pass: gmailAppPassword.replace(/\s+/g, ''),
      },
    });
  }

  async send(message: EmailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: this.from || `Roomie <${this.gmailUser}>`,
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
  }
}

export class GenericSmtpEmailSender implements EmailSender {
  private readonly transporter: nodemailer.Transporter;

  constructor(
    host: string,
    port: number,
    user: string,
    pass: string,
    private readonly from: string,
  ) {
    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }

  async send(message: EmailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: this.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
  }
}

export function createEmailSender(env: ApiEnv): EmailSender {
  if (env.EMAIL_PROVIDER === 'smtp' && env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
    return new GenericSmtpEmailSender(
      env.SMTP_HOST,
      env.SMTP_PORT,
      env.SMTP_USER,
      env.SMTP_PASS,
      env.EMAIL_FROM || `Roomie <${env.SMTP_USER}>`,
    );
  }
  if (env.EMAIL_PROVIDER === 'gmail' && env.GMAIL_USER && env.GMAIL_APP_PASSWORD) {
    return new GmailSmtpEmailSender(
      env.GMAIL_USER,
      env.GMAIL_APP_PASSWORD,
      env.EMAIL_FROM || `Roomie <${env.GMAIL_USER}>`,
    );
  }
  if (env.EMAIL_PROVIDER === 'webhook' && env.EMAIL_WEBHOOK_URL) {
    return new WebhookEmailSender(env.EMAIL_WEBHOOK_URL, env.EMAIL_WEBHOOK_SECRET);
  }
  if (env.EMAIL_PROVIDER === 'brevo' && env.BREVO_API_KEY) {
    return new BrevoEmailSender(env.BREVO_API_KEY, env.EMAIL_FROM);
  }
  if (env.EMAIL_PROVIDER === 'resend' && env.RESEND_API_KEY) {
    return new ResendEmailSender(env.RESEND_API_KEY, env.EMAIL_FROM);
  }
  return new ConsoleEmailSender();
}
