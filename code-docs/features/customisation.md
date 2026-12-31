---
title: "Customisation"
summary: "Custom fields for tasks and ideas, tag colours, project accent and priority colours, and per-account theme and mode."
type: "feature"
tags: ["feature", "customisation", "fields", "themes"]
aliases: ["TT-040", "TT-070", "fields", "themes"]
related: ["[[features/ideas]]", "[[features/tasks]]", "[[features/projects-and-boards]]", "[[svc-fields]]", "[[svc-tags]]", "[[svc-preferences]]", "[[ui-settings]]", "[[0016-idea-fields-share-field-definitions]]"]
source: ["backend/app/services/fields.py", "backend/app/services/tags.py", "backend/app/services/preferences.py", "backend/app/api/customise.py", "frontend/src/theme.css", "frontend/src/lib/theme.ts"]
updated: 2026-12-30
---

# Customisation

## What it does

Click your name at the bottom of the sidebar (on a phone, your initials in the top bar) to open your
account menu. Your installed app version (for example, `v1.0.0`) appears below your account role.
The menu has these groups.

- **Account:** **Password and sign-in** (password, authenticator, personal tokens).
- **Administration**, only for the roles that have it: **Administration** (application admins) and **Security
  events** (application admins and auditors). They are not in the sidebar.
- **Appearance:** **Theme: <name>** opens the themes (**Soft studio**, **Night shift**, **Drafting
  table**, **High contrast**, **Warm**, **Forest**, **Ocean** or **Mono**), and the mode sits below it:
  **Light**, **Dark** or **System**, which follows your computer's setting and is the default. The choice
  is saved on your account, so it follows you to every browser.
- **Sign out**, last.

When one of those pages is open, the menu marks it and the button on your name shows its name.

Each stack keeps its own sign-in cookie (`tt_session_<tag>`, the tag derived from `TRACKER_SECRET_KEY`):
browsers share cookies between all the ports of one host, so with one shared name, signing in to a
second stack on `localhost` (another worktree, the production build of another checkout) used to sign
you out of the first.

A sign-in lasts 12 hours. Five minutes before it ends, a notice at the bottom of the page says when, so
you can save your work. When a session has ended (expired, or signed out elsewhere), the app goes
straight to the sign-in page and says "Your session ended. Sign in again."

The sidebar lists your projects and, under **Workspace**, **Home**, **Personal**, **All ideas** and
**Claude sessions**. Opening the app (`/`) always shows Home.

The sidebar collapses to a narrow rail of icons with the button next to the app name, and remembers
that choice. While collapsed, resting the pointer on the rail opens it over the page until the pointer
leaves; that does not change the remembered choice.

## How it works

- **Fields.** [`fields`](../modules/svc-fields.md): definitions are per project and shared by all its boards; values live in `Task.fields` (and `Idea.fields`). `applies_to` is `tasks` (default), `ideas` or `both` ([ADR-0016](../adr/0016-idea-fields-share-field-definitions.md)); `list_defs(db, project_id, kind="tasks")` returns only what applies to that kind. Values are validated against the definitions and unknown keys are an error. Narrowing `applies_to` or deleting a field strips its key from the rows it no longer covers.
- **Tags.** [`tags`](../modules/svc-tags.md): tasks keep plain `text[]` tags; the `Tag` table only adds a colour per name. Pages that need a project's tags use `useTags` (`GET /projects/{id}/tags`).
- **Colours.** Project accent and priority colours live in `Project.settings` and are applied as CSS variables by `ProjectLayout`.
- **Themes.** Eight presets are `html[data-preset]` blocks in `theme.css`; each defines the full token set for light and dark, and `tests/test_theme_contrast.py` checks every token and that `theme.css`, `lib/theme.ts` and `services/preferences.py` list the same ids. Theme and mode (Light, Dark, System) are saved on the account ([`preferences`](../modules/svc-preferences.md): `users.preferences`, `GET`/`PATCH /api/me/preferences`); `localStorage` is only a cache painted before the first render.

## Source and tests

Source:

- [`backend/app/services/fields.py`](../../backend/app/services/fields.py)
- [`backend/app/services/tags.py`](../../backend/app/services/tags.py)
- [`backend/app/services/preferences.py`](../../backend/app/services/preferences.py)
- [`backend/app/api/customise.py`](../../backend/app/api/customise.py)
- [`frontend/src/theme.css`](../../frontend/src/theme.css)
- [`frontend/src/lib/theme.ts`](../../frontend/src/lib/theme.ts)

Module pages: [fields](../modules/svc-fields.md), [tags](../modules/svc-tags.md), [preferences](../modules/svc-preferences.md), [ui settings](../modules/ui-settings.md).

Interfaces:

- [REST API reference](../api/rest.md)
- MCP tools: the *Customisation* section of [mcp-tools](../mcp-tools.md)

Tests:

- [`backend/tests/test_customise.py`](../../backend/tests/test_customise.py)
- [`backend/tests/test_idea_fields.py`](../../backend/tests/test_idea_fields.py)
- [`backend/tests/test_preferences.py`](../../backend/tests/test_preferences.py)
- [`e2e/tests/themes.spec.ts`](../../e2e/tests/themes.spec.ts)
- [Desktop version display](../../e2e/tests/app-version.spec.ts) and [phone version display](../../e2e/tests/phone/app-version.spec.ts)
- [`tests/test_theme_contrast.py`](../../tests/test_theme_contrast.py)

Decisions: [ADR-0016](../adr/0016-idea-fields-share-field-definitions.md).

See also: [ideas](ideas.md), [tasks](tasks.md), [projects-and-boards](projects-and-boards.md).
