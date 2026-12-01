/** Read-only deployment gate. Never logs mailboxes or sends an email. */
import { getPayload } from 'payload';
import { SESv2Client, GetAccountCommand, GetEmailIdentityCommand } from '@aws-sdk/client-sesv2';
import config from './payload.config';
import { contactEmail } from './contact/validation';
import { recaptchaConfiguration } from './contact/recaptcha';

const domain = 'redcloversoftware.ca';
const client = new SESv2Client({ region: process.env.SES_REGION || process.env.AWS_REGION, maxAttempts: 2 });
async function identity(name: string) {
  try { return await client.send(new GetEmailIdentityCommand({ EmailIdentity: name })); }
  catch (error) { if (error instanceof Error && error.name === 'NotFoundException') return undefined; throw error; }
}
try {
  if (process.env.CONTACT_DELIVERY_MODE !== 'ses') throw new Error('Production contact delivery mode must be ses.');
  if (process.env.CONTACT_SENDER_DOMAIN !== domain || process.env.SES_REGION !== 'us-east-1') throw new Error('Contact sender domain or SES region does not match the stack.');
  const recaptcha = recaptchaConfiguration();
  if (!recaptcha.enabled) throw new Error('Production contact verification must be required.');
  const permittedHosts = (process.env.CONTACT_ALLOWED_ORIGINS || process.env.SITE_BASE_URL || '').split(',').map(origin => new URL(origin.trim()).hostname);
  if (!permittedHosts.length || permittedHosts.some(host => !recaptcha.hostnames.has(host))) throw new Error('Every allowed contact origin must have an exact reCAPTCHA hostname match.');
  const payload = await getPayload({ config });
  const settings = await payload.findGlobal({ slug: 'contact-settings', depth: 0, overrideAccess: true });
  if (!settings.enabled || !contactEmail(settings.senderEmail) || !contactEmail(settings.recipientEmail)) throw new Error('Configure and enable Administration → Contact Settings in the production CMS.');
  if (settings.senderEmail!.split('@')[1].toLowerCase() !== domain) throw new Error('Contact sender must be a mailbox at redcloversoftware.ca.');
  const account = await client.send(new GetAccountCommand({}));
  if (!account.SendingEnabled) throw new Error('SES sending is disabled for this account/region.');
  const sender = await identity(domain);
  if (!sender?.VerifiedForSendingStatus || sender.DkimAttributes?.Status !== 'SUCCESS' || !sender.DkimAttributes?.SigningEnabled) throw new Error('The SES domain identity and DKIM signing must finish verification. Run setup-email / email-status.');
  if (sender.MailFromAttributes?.BehaviorOnMxFailure === 'REJECT_MESSAGE' && sender.MailFromAttributes.MailFromDomainStatus !== 'SUCCESS') throw new Error('The existing custom MAIL FROM configuration rejects mail until its MX verification succeeds.');
  if (!account.ProductionAccessEnabled) {
    const recipient = settings.recipientEmail!;
    const parts = recipient.split('@')[1].toLowerCase().split('.');
    const candidates = [recipient, ...parts.slice(0, -1).map((_, index) => parts.slice(index).join('.'))];
    let verified = false;
    for (const candidate of candidates) { if ((await identity(candidate))?.VerifiedForSendingStatus) { verified = true; break; } }
    if (!verified) throw new Error('SES sandbox: verify the configured recipient mailbox/domain in us-east-1, or obtain production access.');
  }
  console.info('Contact configuration ready: private Payload settings, required reCAPTCHA configuration, SES sending, DKIM and recipient eligibility checked. Google key permissions and challenge acceptance need a deliberate browser submission; no assessment or message was sent. Inbox delivery still needs confirmation.');
  client.destroy();
  process.exit(0);
} catch (error) {
  client.destroy();
  // AWS errors may include identities; only our own configuration messages are printed.
  console.error(error instanceof Error && error.name === 'Error' ? error.message : `Contact readiness failed (${error instanceof Error ? error.name : 'unknown error'}). Inspect AWS permissions and SES status.`);
  process.exit(1);
}
