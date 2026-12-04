import { loadRecaptcha, requestContactToken, validSiteKey } from './recaptcha';

interface ContactReply { ok: boolean; deliveryAccepted: boolean; message: string; }

/** An incomplete acknowledgement must never erase the visitor's only copy. */
export function parseContactReply(value: unknown): ContactReply {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Unrecognized contact acknowledgement.');
  const reply = value as Record<string, unknown>;
  if (typeof reply.ok !== 'boolean' || typeof reply.deliveryAccepted !== 'boolean' ||
      typeof reply.message !== 'string' || !reply.message.trim() || reply.message.length > 1000 ||
      (reply.deliveryAccepted && !reply.ok)) throw new Error('Unrecognized contact acknowledgement.');
  return { ok: reply.ok, deliveryAccepted: reply.deliveryAccepted, message: reply.message };
}

/** Only detail-free lifecycle signals leave the form; no field data enters analytics. */
export function initContactForms() {
  const editorPreview = (window.parent !== window || !!window.opener) && new URLSearchParams(location.search).get('livePreview') === '1';
  for (const form of document.querySelectorAll<HTMLFormElement>('form[data-contact-form]')) {
    if (form.dataset.contactReady) continue;
    form.dataset.contactReady = 'true';
    const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    const status = form.closest('[data-section-type="contactForm"]')?.querySelector<HTMLElement>('[data-contact-status]');
    if (!button || !status) continue;
    const siteKey = form.dataset.recaptchaSiteKey || '';
    const required = form.dataset.recaptchaRequired !== 'false';
    const unavailable = required && !validSiteKey(siteKey);
    if (editorPreview || unavailable) {
      form.addEventListener('submit', event => event.preventDefault());
      button.disabled = true;
      status.textContent = editorPreview
        ? 'Editor preview only. Open the published page to send a message.'
        : 'The form is temporarily unavailable. Please use the email link instead.';
      continue;
    }
    button.disabled = false;
    button.addEventListener('click', event => {
      if (button.getAttribute('aria-disabled') === 'true') event.preventDefault();
    });
    // Security is separate from optional analytics. Warm the script on intent,
    // but request a token only on submission. The CMS creates the assessment.
    if (required) form.addEventListener('focusin', () => { void loadRecaptcha(siteKey).catch(() => {}); }, { once: true });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (form.getAttribute('aria-busy') === 'true' || !form.reportValidity()) return;
      const submitted = new FormData(form);
      const body = new URLSearchParams();
      for (const [key, value] of submitted) if (typeof value === 'string') body.append(key, value);
      // Keep the focused button in the tab order and all draft fields editable.
      button.setAttribute('aria-disabled', 'true');
      form.setAttribute('aria-busy', 'true');
      delete status.dataset.error;
      let sending = false;
      try {
        if (required) {
          status.textContent = 'Checking the form…';
          body.set('recaptchaToken', await requestContactToken(siteKey));
        }
        status.textContent = 'Sending your message…';
        sending = true;
        const response = await fetch(form.action, { method: 'POST', body, headers: { Accept: 'application/json' }, credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(20_000) });
        const result = parseContactReply(await response.json());
        if (response.ok && result.ok === true) {
          const draft = new FormData(form);
          const edited = Array.from(submitted).some(([name, value]) => draft.get(name) !== value);
          if (!edited) form.reset();
          status.textContent = edited ? `${result.message} Your newer edits are still in the form as an unsent draft.` : result.message;
          // Only SES acceptance counts as a lead, including when a newer draft exists.
          if (result.deliveryAccepted === true) form.dispatchEvent(new CustomEvent('rc:contact-success', { bubbles: true }));
        } else {
          status.dataset.error = 'true';
          status.textContent = result.message;
        }
      } catch {
        status.textContent = sending
          ? 'We could not confirm that your message was sent. Your text is still here. Please try later or use the email link.'
          : 'We could not verify this submission. Your text is still here. Please retry or use the email link instead.';
        status.dataset.error = 'true';
      } finally {
        button.removeAttribute('aria-disabled');
        form.removeAttribute('aria-busy');
      }
    });
  }
}
