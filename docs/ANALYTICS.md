# Analytics for a quote-led business

Measure whether useful content leads people to contact you. Do not treat every
scroll, button click or attempted form submission as a conversion. The standard
[GA4](https://marketingplatform.google.com/about/analytics/) and
[GTM](https://marketingplatform.google.com/about/tag-manager/compare/) products are
free; this implementation needs neither 360 nor paid server-side tagging.

## What is measured

| GA4 event | Exact meaning | Use |
| --- | --- | --- |
| `page_view` | One clean canonical page view after analytics consent | Landing pages and content reach |
| `case_study_read` | At least 30 focused, recently active seconds and 75% of the main content reached | Meaningful case-study readership |
| `contact_start` | First genuine input into a contact field | Form friction; never includes the field/value |
| `generate_lead` | The server acknowledged successful contact delivery to SES | Accepted form enquiry; not proof of inbox arrival or a qualified sale |
| `contact_email_click` | A mailto link was activated | Email intent; cannot prove an email was written or sent |

Each event is capped at once per loaded page. Repeated clicks and duplicate
success callbacks cannot inflate it. A subsequent page load starts a new cap;
Analytics event totals are not an authoritative count of unique people or emails.
No price, revenue, `value`, quote amount or invented lead value is sent.

A qualified case-study read stores that **public permalink** for 30 minutes in
consent-gated session storage. Later contact events include `assisting_case_study`.
This means “last qualified study in this browser tab within 30 minutes,” not a
claim of causation or complete multi-session attribution. It expires, is cleared
on refusal, and is absent if storage is unavailable. Paths above GA4's 100-character
custom-parameter limit are omitted rather than truncated; the full clean page URL
still identifies their page views.

## Consent, privacy and intentional omissions

- GTM/GA4 do not load before opt-in. Both choices have equal prominence. Choices
  expire after 180 days, including an open or restored tab; **Analytics preferences**
  remains available below the footer. Browser GPC/DNT preferences keep analytics off.
- Refusal stops local event collection, activates Google's measurement-ID disable
  flag and removes accessible GA cookies. Previously sent/in-flight requests
  cannot be recalled. Do not add unrelated tags to this curated container.
- Only `analytics_storage` is granted. Ads storage, advertising user data,
  personalization and Google Signals remain off. Google cookies are configured
  for 180 days without sliding expiry.
- No form content, visitor name/company/email, mailto URL, link text, raw page title,
  URL query/fragment, reset token or user ID enters the data layer. A page's public
  canonical path and generic page type identify content. Referrers retain only
  their origin, not external paths or queries.
- UTM/click-ID query parameters are intentionally discarded. Initial reporting
  covers organic/referral/direct acquisition and useful content. If paid campaigns
  are added, add a reviewed allowlist of campaign IDs; do not blindly forward
  arbitrary query strings or enable user-provided-data collection.
- Collection requires the exact HTTPS canonical site origin and is disabled in
  local development, CMS preview, iframe embeds and noindex pages. It respects
  blockers. There is no proxy designed to evade them.
- reCAPTCHA is a separate security service for the form; declining optional
  analytics does not disable its anti-abuse checks. See the public `/privacy` page.

## 1. Create the two Google resources

1. In [Google Analytics](https://analytics.google.com/), create a standard GA4
   property for Red Clover Software. Use the Halifax reporting timezone and CAD
   so reports align with the business; no currency/value events are fabricated.
2. Create a **Web** data stream using the canonical public origin. Copy its
   **Measurement ID** (`G-…`). Turn **Enhanced measurement off**, including
   history page changes, automatic form interactions, outbound clicks and scrolls.
   This site supplies its own events; automatic form tracking can produce false
   leads and collect unnecessary parameters.
3. In [Google Tag Manager](https://tagmanager.google.com/), create a **Web** container
   and copy its **Container ID** (`GTM-…`). Restrict publish access and use 2FA.
4. Add the IDs to local site configuration when needed:
   `PUBLIC_GTM_ID=GTM-…` and `PUBLIC_GA4_MEASUREMENT_ID=G-…`. Both are public
   identifiers; neither is an API secret. Both blank disables analytics; a partial
   or malformed pair is a configuration error.
5. For AWS publication, use the retained infrastructure parameters described in
   [AWS operations](AWS.md). They are supplied to both local and CI site
   builds. Changing an `.env` file after static HTML has been built has no effect.

**Do not paste Google's extra script or noscript iframe snippets into the site.**
`Analytics.astro` is the sole consent-aware loader. Do not put Analytics in Payload
admin, add a second gtag.js loader, or install GTM via the CMS content editor.

## 2. Configure one Google tag and one event tag in GTM

Create **Data Layer Variables**, version **2**, for these names. Give each variable
a readable name such as `DLV — rc_page_location`; set its default to an empty string.

| Data layer name | GA4 field/event parameter |
| --- | --- |
| `rc_page_location` | `page_location` |
| `rc_page_referrer` | `page_referrer` |
| `rc_page_title` | `page_title` |
| `rc_page_type` | `page_type` |
| `rc_contact_method` | `contact_method` |
| `rc_contact_placement` | `contact_placement` |
| `rc_assisting_case_study` | `assisting_case_study` |

Also create a version-2 Data Layer Variable named `DLV — rc_measurement_id`,
reading `rc_measurement_id`, with an empty default. Use it for both tag destinations,
not as an event parameter. The site supplies the same validated `G-…` ID used by
its revocation switch, avoiding an independently maintained GTM copy. Then create:

**Tag 1 — Google tag**

- Tag ID: `{{DLV — rc_measurement_id}}`.
- Trigger: **Initialization — All Pages**. GTM itself loads only after consent.
- Configuration settings: `send_page_view=false`, `allow_google_signals=false`,
  `allow_ad_personalization_signals=false`, `ads_data_redaction=true`,
  `cookie_expires=15552000`, `cookie_update=false`.
- Set `page_location`, `page_referrer` and `page_title` to their variables above.
  Use these controlled values, never Page URL, Referrer or DOM-text variables.
- Consent settings: **Require additional consent for tag to fire** →
  `analytics_storage`. Do not add Ads destinations.

**Tag 2 — Google Analytics: GA4 Event**

- Measurement ID: `{{DLV — rc_measurement_id}}`.
- Create a **Lookup Table** variable with input `{{Event}}` and the five exact
  mappings below. Use it for Event Name; leave its default unset.
- Add the seven event-parameter mappings in the table above.
- Consent settings: require `analytics_storage` here too.
- Create one **Custom Event** trigger with regex matching enabled and this exact
  expression: `^rc_(page_view|case_study_read|contact_start|generate_lead|contact_email_click)$`.

| GTM event | GA4 event name |
| --- | --- |
| `rc_page_view` | `page_view` |
| `rc_case_study_read` | `case_study_read` |
| `rc_contact_start` | `contact_start` |
| `rc_generate_lead` | `generate_lead` |
| `rc_contact_email_click` | `contact_email_click` |

There are no All Clicks, Form Submission, Scroll Depth, timer or page-history
triggers. Do not create a second GA4-derived `generate_lead` from `form_submit`.
The app queues safe page context before `gtm.js`, then its manual page-view event;
the Google tag is initialized before the event tag processes that event.

## 3. Keep GA4 useful at low volume

- Mark `generate_lead` and `contact_email_click` as **separate key events**. Use
  once-per-session key-event counting for each; do not sum them and label the
  total “leads.” One person can use both methods. Leave starts/reads as diagnostics.
- Add event-scoped custom dimensions for `page_type`, `contact_method`,
  `contact_placement` and `assisting_case_study`. Use the built-in Page path
  dimension for the current page; avoid registering duplicate URL dimensions.
- Keep Google Signals, advertising personalization and user-provided-data
  collection disabled. Turn on GA4 email/query redaction as defense in depth;
  source filtering remains the primary protection.
- Set event/user data retention to **14 months** if year-over-year explorations
  matter; disable “reset user data on new activity.” Standard reports and custom
  explorations have different retention behavior.
- Keep your normal admin browser opted out. Use a separate QA browser/profile
  for consent and Tag Assistant. If using GA4 developer/internal filters, leave
  them in **Testing** first; activation permanently excludes matching data.

Start with three saved reports/explorations, reviewed monthly on a rolling 90-day
window while traffic is small:

| Question | Dimensions and metrics |
| --- | --- |
| Which channels bring contact intent? | Session source/medium; sessions; separate form and email key-event counts/rates |
| Which case studies are worth expanding? | Filter `page_type=case_study`; Page path; views/users; `case_study_read` counts; compare each study with its own age since publication |
| Which content assists enquiries? | Filter event name to `generate_lead` or `contact_email_click`; break down by `assisting_case_study` and contact method; retain the “unknown/no qualified study” group |

For form friction, compare sessions containing `contact_start` with sessions
containing `generate_lead`; inspect technical failures separately from people
choosing email instead. Low-volume ratios are directional, not statistical proof.
Link Search Console to GA4 for organic-query/landing-page context rather than
trying to infer search terms from visitor URLs. Keep all-time article totals out
of weekly rankings: older studies naturally have had more time to collect views.

## 4. Verify before publishing the container

Use an owner-authorized live check or a controlled HTTPS QA deployment with its
own matching canonical origin and test property. Local/preview pages intentionally
do not send production analytics. Source/unit tests cannot verify a GTM account.

1. Clear analytics consent, reload and confirm **no GTM/GA requests** before opt-in.
   reCAPTCHA requests after form interaction are separate security traffic.
2. Accept. Check exactly one manual `page_view`; inspect outgoing `dl`, `dr`, `dt`
   and custom parameters in DevTools. Add harmless test queries/fragments and
   confirm none appear. Inspect auto events too, not only custom events.
3. Check a mailto click produces only `contact_email_click`. A failed form must
   not produce `generate_lead`; one deliberate successful test enquiry may, after
   its SES acknowledgement. Never send repeated test enquiries to prove analytics.
4. On a case study, verify a background tab/quick scroll does not qualify. Read
   actively, then navigate to contact; the eventual contact event should carry
   only the public assisting study path.
5. Decline/revoke, reload and confirm collection stops. Check keyboard access to
   both choices and the permanent preferences control.
6. Publish a named GTM container version only after inspection. Recheck GA4
   DebugView/Realtime; consent refusal and blockers mean GA4 will undercount
   actual enquiries. Email reception remains the operational source of truth.

## Source contracts and references

The site owns consent, event eligibility and fields. GTM owns routing to one GA4
property. Review container changes like code because they can execute scripts.
ContactForm emits a detail-free `rc:contact-success` event only when a successful
server reply includes `deliveryAccepted: true`; a honeypot's generic success or
local capture is not a lead. The analytics listener never observes response text.

- [Basic consent mode](https://developers.google.com/tag-platform/security/guides/consent?consentmode=basic)
- [Google privacy controls and disable flag](https://developers.google.com/tag-platform/security/guides/privacy)
- [Manual page views and duplicate prevention](https://developers.google.com/analytics/devguides/collection/ga4/views)
- [PII prevention](https://support.google.com/analytics/answer/6366371)
- [Enhanced measurement fields](https://support.google.com/analytics/answer/9216061)
- [Internal/developer filters](https://support.google.com/analytics/answer/13296761)
- [GA4 event limits](https://support.google.com/analytics/answer/9267744)
