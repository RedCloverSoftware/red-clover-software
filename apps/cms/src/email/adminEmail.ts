import { APIError, type EmailAdapter } from 'payload';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { contactEmail } from '../contact/validation';

// Payload auth email is independent of Contact Settings. A disabled contact
// form or changed enquiry recipient must not disable administrator recovery.
export const adminEmail: EmailAdapter = () => ({
  name: 'red-clover-admin-email',
  defaultFromAddress: process.env.CMS_ADMIN_EMAIL_FROM || 'cms@redcloversoftware.ca',
  defaultFromName: 'Red Clover CMS',
  sendEmail: async message => {
    const production = process.env.NODE_ENV === 'production';
    const mode = process.env.CMS_ADMIN_EMAIL_MODE || 'disabled';
    const sender = process.env.CMS_ADMIN_EMAIL_FROM || 'cms@redcloversoftware.ca';
    const recipients = Array.isArray(message.to) ? message.to : [message.to];
    const candidate = recipients[0];
    const recipient = typeof candidate === 'string' ? candidate : candidate && typeof candidate === 'object' && 'address' in candidate ? candidate.address : undefined;
    const html = typeof message.html === 'string' ? message.html : undefined;
    const text = typeof message.text === 'string' ? message.text : undefined;
    const subject = typeof message.subject === 'string' ? message.subject : '';
    if (recipients.length !== 1 || !contactEmail(recipient) || !contactEmail(sender) || !subject || /[\r\n]/.test(subject) || subject.length > 200 || (!html && !text) || Buffer.byteLength((html || '') + (text || '')) > 256 * 1024 || message.cc || message.bcc || message.attachments?.length) throw new APIError('Administrator email could not be prepared.', 503);
    if (!production && mode === 'capture') {
      // Contains password-reset tokens. Never write it to logs or a source ZIP.
      const directory = path.resolve(process.cwd(), '.local/admin-outbox');
      await mkdir(directory, { recursive: true, mode: 0o700 });
      await writeFile(path.join(directory, `${Date.now()}-${randomUUID()}.json`), JSON.stringify({ to: recipient, from: sender, subject, html, text }, null, 2), { flag: 'wx', mode: 0o600 });
      return { messageId: 'local-capture' };
    }
    const region = process.env.SES_REGION || process.env.AWS_REGION;
    const domain = process.env.CONTACT_SENDER_DOMAIN;
    if (mode !== 'ses' || !region || !domain || sender.split('@')[1].toLowerCase() !== domain.toLowerCase()) throw new APIError('Administrator email delivery is not configured. Ask the deployment administrator to check SES.', 503);
    const client = new SESv2Client({ region, maxAttempts: 1 });
    try {
      const result = await client.send(new SendEmailCommand({ FromEmailAddress: sender, Destination: { ToAddresses: [recipient] },
        Content: { Simple: { Subject: { Data: subject, Charset: 'UTF-8' }, Body: {
          ...(html ? { Html: { Data: html, Charset: 'UTF-8' } } : {}), ...(text ? { Text: { Data: text, Charset: 'UTF-8' } } : {}),
        } } },
      }), { abortSignal: AbortSignal.timeout(10_000) });
      return { messageId: result.MessageId };
    } catch {
      // Do not propagate AWS messages, mailboxes, HTML or reset tokens to logs.
      throw new APIError('Administrator email delivery failed. Check SES status and recipient eligibility, then retry.', 503);
    } finally { client.destroy(); }
  },
});
