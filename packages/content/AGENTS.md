# Shared editorial contracts

These modules are shared by Payload maintenance and Astro rendering/preview.
Keep them independent of Node APIs, framework runtimes and browser globals.

- Put compatibility conversion here once. V2 `sections: []` means an empty body.
- `posts` is a legacy block value normalized to `caseStudies`, never a second
  publication source. Preserve authored order and publication state.
- Update adjacent `.d.mts` declarations when an `.mjs` export changes. JSDoc on
  declarations is the IDE reference; explain edge cases, not obvious syntax.
- `media.mjs` visits known upload fields only. Numeric IDs in other relationships
  are not media IDs. Conversion must not mutate input exports or stored drafts.
- `routes.mjs` protects owned/system paths as well as formatting. Coordinate new
  route namespaces with CMS field validation and static path generation.
- Add a compact regression fixture to `tests/content` for compatibility changes.
  Do not copy client content or private exports into fixtures.
