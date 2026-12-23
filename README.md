# OpenWiki starter kit for DAM

Gives a DAM agent wiki-first answers across several repositories.

## What it sets up

| Step | By | What |
|---|---|---|
| Install | `bootstrap.sh` | OpenWiki 0.11.0 CLI in `~/.local`, the OpenWiki skill, the MCP entry in `~/.bob/settings/mcp.json`, and a rules file `~/.bob/rules/openwiki.md` |
| Onboarding | `ONBOARDING.md` | Asks for github.com repository URLs and a workspace name, clones them, builds a wiki for each (asks first, it costs tokens), links them with `scripts/link-workspace.mjs` |

After onboarding, start a **new chat**. The MCP server and the rules load at session start.

## What it needs from you

- At least two github.com repositories. Public ones need nothing else.
- A GitHub connection, only to clone private repositories (optional in `kit.yaml`).
- A model provider on the agent for wiki generation.
- Network: `github.com` and `registry.npmjs.org` (set in `kit.yaml`).

## Why a link script

`openwiki link` is an interactive terminal UI and exits with
"requires an interactive terminal" otherwise. `scripts/link-workspace.mjs` calls
OpenWiki's own `saveWikiWorkspaces()`, so the same checks apply. It imports an
internal module, so it is pinned to the version in `bootstrap.sh`. Check it
whenever you change `OPENWIKI_VERSION`.

## Tested locally

`bootstrap.sh` and `link-workspace.mjs` were run in an empty `HOME`: install, MCP
entry, rules file, link, re-link, and the failure cases (one repository, missing
`openwiki/.last-update.json`). The MCP server starts and lists its 10 tools.

## Not tested

- Running on DAM: the Node version on the image (`bootstrap.sh` needs 22.22.0
  or newer and stops with a message if it's older), whether `install.command`
  has network access to npm, whether `openwiki integrations install bob` works
  inside the agent, and whether `~/.bob/rules/` is loaded there (it was in
  earlier sessions, but not through a kit).
- Wiki generation (`openwiki_begin`) from onboarding.
- Whether the agent follows the rules file reliably. Rules guide the model but
  don't force tool choice.

## Publish

1. Push this folder as its own public github.com repository (`kit.yaml` at the root).
2. Try it: **Starter kits → Import from link**, paste the repository URL.
3. When it works, open a PR to `dam-agents/dam-starter-kits` adding the entry to
   `catalog.yaml`, with a `publisher` block.
