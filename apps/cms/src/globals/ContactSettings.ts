import { APIError, type GlobalConfig } from 'payload';
import { isAdmin } from '../access/isAdmin';
import { contactEmail } from '../contact/validation';

function contactAddressValidation(message: string) {
  // Field validation receives form data, which may be partial. Narrow the
  // sibling object here instead of relying on Payload's generic email context.
  return (value: unknown, { siblingData }: { siblingData?: unknown }): true | string => {
    const enabled = typeof siblingData === 'object' && siblingData !== null &&
      'enabled' in siblingData && Boolean(siblingData.enabled);
    return !enabled || contactEmail(value) || message;
  };
}

export const ContactSettings: GlobalConfig = {
  slug: 'contact-settings',
  label: 'Contact Settings',
  admin: { group: 'Administration', description: 'Private delivery settings for every Contact Form section. These addresses are never included in the public site or public API.' },
  access: { read: isAdmin, update: isAdmin },
  hooks: { beforeChange: [({ data, originalDoc }) => {
    // Global PATCHes may omit enabled or either address. Validate the merged
    // saved state, not just the fields currently visible in the form delta.
    const changes = data || {};
    const next = { ...originalDoc, ...changes };
    for (const field of ['recipientEmail', 'senderEmail'] as const) {
      if (typeof next[field] === 'string') next[field] = next[field].trim();
    }
    if (next.enabled) {
      if (!contactEmail(next.recipientEmail) || !contactEmail(next.senderEmail)) throw new APIError('Enabled contact delivery needs a valid recipient and sender. Disable delivery before clearing either address.', 400);
      const domain = process.env.CONTACT_SENDER_DOMAIN?.toLowerCase();
      if (process.env.CONTACT_DELIVERY_MODE === 'ses' && (!domain || next.senderEmail.split('@')[1].toLowerCase() !== domain)) throw new APIError('The sender must belong to the configured SES domain. Changing it to another domain would stop delivery.', 400);
    }
    // Return only submitted values plus address normalization, retaining the
    // framework's update/locking semantics and generated metadata.
    return { ...changes, ...('recipientEmail' in changes ? { recipientEmail: next.recipientEmail } : {}), ...('senderEmail' in changes ? { senderEmail: next.senderEmail } : {}) };
  }] },
  fields: [
    { name: 'enabled', type: 'checkbox', defaultValue: false, label: 'Accept contact form submissions', admin: { description: 'Enable after configuring delivery. The server also needs CONTACT_DELIVERY_MODE=ses (or capture for local development).' } },
    { name: 'recipientEmail', type: 'email', label: 'Site admin recipient', validate: contactAddressValidation('Enter one valid recipient address before enabling the form.'), admin: { description: 'All contact forms forward here. Changing this address takes effect immediately, without rebuilding Astro.' } },
    { name: 'senderEmail', type: 'email', label: 'Verified sender address', validate: contactAddressValidation('Enter one valid sender address before enabling the form.'), admin: { description: 'A mailbox under your verified SES domain. Use the visitor address only through the automatic Reply-To header, never as the sender.' } },
  ],
};
