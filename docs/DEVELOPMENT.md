# IDE and documentation maintenance

Open the repository root in your editor. [LOCAL.md](LOCAL.md) covers setup;
[TESTING.md](TESTING.md) gives the checks to run for each kind of change.

## Where the useful information lives

| Need | Source of truth |
| --- | --- |
| Find the owning app or workflow | [Architecture](ARCHITECTURE.md) and [docs index](README.md) |
| Payload collection/global shape | Config under `apps/cms/src/`, generated `payload-types.ts` |
| Shared conversion API and edge cases | `packages/content/*.d.mts` JSDoc and `types.d.ts` |
| Static rendering contract | `apps/site/src/lib/types.ts` (a deliberate public subset) |
| Build/browser environment hints | `apps/site/src/env.d.ts` and each app's `.env.example` |
| Behavior examples | Focused regression fixtures beside their tests |
| Agent constraints | Root `AGENTS.md`, then the owning directory's guide |

VS Code recommendations and tasks are checked in. Choose **Use Workspace
Version** for TypeScript; Astro's extension provides `.astro` navigation and
diagnostics. Other editors can use the same TypeScript declarations and scripts.
No formatter-on-save or personal settings are forced. **Tests: fast offline** is
the default test task; browser tests are clearly labeled as building fixtures.
Database tests stay explicit because they write to a disposable service.

## Keep generated information useful

After a Payload field change, generate and review the type diff:

```bash
pnpm --filter @red-clover/cms generate:types
```

After adding, removing or moving an admin component, regenerate its import map:

```bash
pnpm --filter @red-clover/cms generate:importmap
```

Commit these outputs with their source changes. Update Astro's smaller public
types and both static/preview rendering separately; generated CMS types do not
prove an editor field appears on the website. Schema changes also need a reviewed
incremental migration against the existing history. Never replace migration
history with a freshly generated baseline.

Use JSDoc on exported boundaries for intent, inputs, side effects and failure
behavior. Keep rules near the owning function so IDE hover and code review see
them. Avoid a second generated HTML API site: the small API already has typed
navigation, and another published reference would need its own freshness gate.

## Maintain the guides

- Update the owning guide when behavior, commands or recovery decisions change.
  Link it from the index; do not append another “latest handoff” to `AGENTS.md`.
- Keep release notes in [CHANGES.md](CHANGES.md) short. Long-lived operational
  facts belong in a runbook; historical evidence belongs in [HISTORY.md](HISTORY.md)
  or the existing evidence record. A source change is not deployment evidence.
- Run `pnpm docs:check` after moving or renaming docs. It checks local Markdown
  destinations; it deliberately does not gate on external website uptime or
  pretend to validate command examples, heading anchors or live configuration.
- Keep shell commands on one line. Explain the dangerous or surprising part,
  then point to code instead of describing every function.

## Agent guidance and skills audit

The supplied snapshot had one root `AGENTS.md` and no project `SKILL.md` files.
The root now holds durable cross-app rules; six scoped guides cover the app,
shared-content, test and AWS boundaries. The old root's sequential release
instructions are replaced by links and preserved evidence/recovery guides.

No project skill was added: the current recurring work is already covered by
small guides, package scripts and deployment wrappers. A skill would presently
duplicate those instructions. Add one only for a reusable multi-step workflow
that needs task-specific orchestration; keep its description precise and link
canonical guides instead of copying them. Repository skills live under
`.agents/skills/<name>/SKILL.md`; a repository file is not an installation into
someone's personal ChatGPT account.

Reference: [OpenAI's AGENTS.md guidance](https://learn.chatgpt.com/docs/agent-configuration/agents-md)
and [skill authoring guidance](https://learn.chatgpt.com/docs/build-skills).
