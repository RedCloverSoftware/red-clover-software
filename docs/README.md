# Documentation map

Read [Architecture](ARCHITECTURE.md) once, then use the task table. Commands assume the repository root unless stated otherwise.

| I need to… | Read |
| --- | --- |
| Run the applications locally or preserve an existing setup | [Local development](LOCAL.md) |
| Find the right code or understand a shared contract | [Architecture](ARCHITECTURE.md) |
| Edit, preview or publish content; replace an image | [Content](CONTENT.md) |
| Run checks or add a useful regression test | [Testing](TESTING.md) |
| Configure IDE assistance or update generated documentation | [Development](DEVELOPMENT.md) |
| Configure the form, capture a local message or diagnose delivery | [Contact form](CONTACT-FORM.md) |
| Create reCAPTCHA keys, configure verification or estimate its cost | [reCAPTCHA](RECAPTCHA.md) |
| Set up GTM/GA4 and measure useful contact intent | [Analytics](ANALYTICS.md) |
| Review technical SEO, publish a case study or check indexing | [SEO audit and reference](SEO.md) |
| Add/offboard an administrator, recover access or fix preview/sign-out | [Administrator workflows](PAYLOAD-ADMIN-WORKFLOWS.md) |
| Understand the public API or activate the production identity gate | [CMS HTTP boundary](PAYLOAD-EXTERNAL-SECURITY.md) |
| Release code/content to the existing AWS stack | [AWS operations](AWS.md) |
| Set up the business fork, OIDC and protected releases | [GitHub Actions](GITHUB-ACTIONS.md) |
| See unresolved security work and known limits | [Security decisions](SECURITY-REVIEW.md) |
| Collect redacted live metadata or database ownership evidence | [Security evidence](SECURITY-EVIDENCE.md), [database probe](SECURITY-FOLLOWUP.md) |
| Change the visual language or homepage artwork | [Design reference](reference/MONOLITH-DESIGN-SYSTEM.md), [hero artwork](HERO-ART.md) |

## Use only for the matching situation

These procedures preserve unique recovery details. They are not a checklist to replay on an already-running site.

| Situation | Procedure |
| --- | --- |
| Transfer local content into a genuinely empty production target | [First launch](FIRST-LAUNCH.md) |
| Resume a completed first-launch import | [Post-import continuation](POST-IMPORT-LAUNCH.md) |
| Convert a local database still using the old section/Post model | [Legacy content conversion](SECTION-MODULARITY-RELEASE.md) |
| Create alongside the unrelated old CMS hostname | [Separate CMS hostname](SEPARATE-CMS-HOSTNAME.md) |
| Move apex/www aliases from another CloudFront distribution | [CloudFront cutover](CLOUDFRONT-CUTOVER.md) |
| Resume the saved cutover plan after missing TXT proof | [Alias TXT recovery](ALIAS-TXT-RECOVERY.md) |
| Inspect/release an exact stale CMS DNS record | [CMS DNS recovery](CMS-DNS-RECOVERY.md) |
| Recover an exact failed initial CloudFormation creation | [Failed-create recovery](FAILED-CREATE-RECOVERY.md) |
| Resume after an image build fails following successful base creation | [CMS image build recovery](CMS-IMAGE-BUILD-RECOVERY.md) |

[Historical changes](HISTORY.md) records the old content transitions without duplicating current instructions. Old release-note filenames redirect to the relevant durable guide.

## Keeping these docs useful

- Put setup, contracts and reasoning here; put function/type detail beside the code where IDEs can show it.
- Update the guide that owns a behavior in the same change. Link to it instead of copying release instructions into every page.
- Record observed deployment evidence with a date and image tag. Do not infer live state from source or a passing local test.
- Keep commands copyable on one line. Label commands that send mail, write data or change AWS.
- Generated Payload types, import maps and migration snapshots are tracked artifacts. Do not replace them with hand-maintained documentation.
