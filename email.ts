import nodemailer from 'nodemailer';
import { config } from './config';

let transporter: nodemailer.Transporter | null = null;

export async function initializeEmailTransporter() {
  try {
    // If ETHEREAL_EMAIL and ETHEREAL_PASSWORD are set, use them; otherwise create a test account
    let authCredentials = {
      user: config.email.etherealEmail,
      pass: config.email.etherealPassword,
    };

    if (!authCredentials.user || !authCredentials.pass) {
      const testAccount = await nodemailer.createTestAccount();
      authCredentials = { user: testAccount.user, pass: testAccount.pass };
      console.log('ℹ️ No Ethereal credentials found — created test account for development');
      console.log(`ℹ️ Ethereal test account -> user: ${testAccount.user} pass: ${testAccount.pass}`);
    }

    transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: authCredentials,
      // Ethereal may present self-signed certs in some environments —
      // allow this for local development/testing only.
      tls: {
        rejectUnauthorized: false,
      },
    });

    // Verify connection
    try {
      await transporter.verify();
      console.log('✅ Email transporter initialized successfully');
    } catch (err: any) {
      // If authentication fails, attempt to create a test account and retry (development convenience)
      if (err && (err.code === 'EAUTH' || err.responseCode === 535)) {
        console.warn('⚠️ Ethereal authentication failed — falling back to auto-created test account for development.');
        const testAccount = await nodemailer.createTestAccount();
        authCredentials = { user: testAccount.user, pass: testAccount.pass };
        console.log(`ℹ️ New Ethereal test account -> user: ${testAccount.user} pass: ${testAccount.pass}`);

        transporter = nodemailer.createTransport({
          host: 'smtp.ethereal.email',
          port: 587,
          secure: false,
          auth: authCredentials,
          tls: { rejectUnauthorized: false },
        });

        await transporter.verify();
        console.log('✅ Email transporter initialized successfully (using auto-created test account)');
      } else {
        throw err;
      }
    }
  } catch (error) {
    console.error('❌ Email transporter initialization failed:', error);
    throw error;
  }
}

export async function sendEmail(
  to: string,
  subject: string,
  body: string,
  from: string
): Promise<{
  success: boolean;
  messageId?: string;
  error?: string;
  previewUrl?: string;
}> {
  if (!transporter) {
    return {
      success: false,
      error: 'Email transporter not initialized',
    };
  }

  try {
    const info = await transporter.sendMail({
      from: from || config.email.etherealEmail,
      to,
      subject,
      html: body,
    });

    const preview = nodemailer.getTestMessageUrl(info);

    return {
      success: true,
      messageId: info.messageId,
      previewUrl: typeof preview === 'string' ? preview : undefined,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      error: errorMessage,
    };
  }
}

export function getTransporter() {
  return transporter;
}
