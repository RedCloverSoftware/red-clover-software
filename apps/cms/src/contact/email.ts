import { contactEmail, contactProse, contactSourcePath } from './validation';

export interface ContactEmailInput {
  name: string;
  email: string;
  company: string;
  message: string;
  sourcePath: string;
  siteOrigin: string;
}

/** HTML text-node escaping, never entity decoding, Markdown rendering or URL linkification. */
export function escapeEmailText(value: string): string {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
}

/**
 * Final delivery boundary: revalidate the entire enquiry, then emit text and HTML
 * from the same normalized values. Every dynamic HTML insertion is escaped text;
 * visitor data never controls markup, styles, links, images or message headers.
 */
export function renderContactEmail(input: ContactEmailInput): { text: string; html: string; replyTo: string } {
  const invalid = () => { throw new Error('Contact message failed final validation.'); };
  if (!input || !['name', 'email', 'company', 'message', 'sourcePath', 'siteOrigin'].every(key => typeof input[key as keyof ContactEmailInput] === 'string')) return invalid();
  const name = contactProse(input.name, 'name');
  const company = contactProse(input.company, 'company');
  const message = contactProse(input.message, 'message');
  if (name === undefined || company === undefined || message === undefined || !contactEmail(input.email) || contactSourcePath(input.sourcePath) !== input.sourcePath) return invalid();
  let site: URL;
  try { site = new URL(input.siteOrigin); } catch { return invalid(); }
  if (site.origin !== input.siteOrigin || site.username || site.password || (site.protocol !== 'https:' && !(site.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(site.hostname)))) return invalid();
  const page = new URL(input.sourcePath, site).toString();
  const text = `New website enquiry\n\nName: ${name}\nEmail: ${input.email}\nCompany: ${company || '(not supplied)'}\nPage: ${page}\n\nMessage:\n${message}\n\nReply to this email to respond to the visitor.\n`;
  const row = (label: string, value: string) => `<tr><th scope="row" style="padding:8px 16px 8px 0;vertical-align:top;text-align:left;width:82px;color:#564d5a;font-size:13px;font-weight:600">${label}</th><td style="padding:8px 0;color:#16101a;font-size:15px;line-height:1.5;overflow-wrap:anywhere">${escapeEmailText(value)}</td></tr>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no"><title>Website enquiry — Red Clover Software</title></head><body style="margin:0;padding:0;background:#f0ebe1;color:#16101a;font-family:Arial,Helvetica,sans-serif"><table role="presentation" style="width:100%;border-collapse:collapse;background:#f0ebe1"><tr><td style="padding:32px 16px"><table role="presentation" style="width:100%;max-width:640px;margin:0 auto;border-collapse:collapse;background:#fbf8f2;border:1px solid #e4dccd"><tr><td style="padding:28px 32px;background:#601350;color:#ffffff"><div style="font-size:13px;line-height:1.5;letter-spacing:2px;font-weight:700">RED CLOVER SOFTWARE</div><h1 style="margin:12px 0 0;font-size:28px;line-height:1.2;font-weight:700">New website enquiry</h1></td></tr><tr><td style="height:5px;background:#d8538f;font-size:1px;line-height:5px">&nbsp;</td></tr><tr><td style="padding:24px 32px"><table style="width:100%;border-collapse:collapse">${row('Name', name)}${row('Email', input.email)}${row('Company', company || '(not supplied)')}${row('Page', page)}</table><h2 style="margin:24px 0 12px;font-size:15px;line-height:1.5;color:#601350">Message</h2><div style="padding:20px;background:#f0ebe1;border-left:3px solid #601350;font-size:16px;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere">${escapeEmailText(message)}</div><p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:#564d5a">Reply to this email to respond to the visitor.</p></td></tr><tr><td style="padding:18px 32px;border-top:1px solid #e4dccd;color:#564d5a;font-size:12px;line-height:1.6">Red Clover Software · Website contact form<br>Visitor-supplied details are shown as plain text.</td></tr></table></td></tr></table></body></html>`;
  return { text, html, replyTo: input.email };
}
