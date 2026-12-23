# OpenWiki onboarding

Run this once, in the first session. Guard: if `~/.openwiki-kit/onboarded`
exists, say onboarding is already done and stop.

The machine setup (CLI, skill, MCP entry, rules) was done by `bootstrap.sh`.
You only do the repository part.

## 1. Ask the user

Ask for:
- **Two or more repositories**, as `https://github.com/<owner>/<repo>` URLs.
  Only github.com is supported. Refuse other hosts and say why.
- **A workspace name** (lowercase letters, digits and `-`, e.g. `my-product`).

A workspace needs at least two repositories. With one, tell the user a single
wiki works without linking and offer to skip step 4.

## 2. Clone

For each URL: `git clone <url> ~/work/<owner-or-group>/<repo>`. Use a full
clone, not `--depth`, because OpenWiki updates diff against recorded commits.
Skip a repository that is already cloned.

## 3. Make sure each repository has a wiki

A repository has one when `<repo>/openwiki/.last-update.json` exists.

For each repository without one, tell the user that generating a wiki takes a
while and spends model tokens. Ask before starting. Generate it by following
the `openwiki` skill (`openwiki_begin` with `mode: init`), one repository at a
time. If a repository is large or has committed build artifacts, offer a
`.openwikiignore` first.

## 4. Link

```bash
node ~/.openwiki-kit/link-workspace.mjs <workspace-name> <repo-dir> <repo-dir> ...
```

If it fails, show the user the exact message. A missing path in any older
workspace in `~/.openwiki/wiki-workspaces.json` makes the save fail. Fix or
remove that entry with the user's agreement, then rerun.

## 5. Finish

1. `touch ~/.openwiki-kit/onboarded`.
2. Tell the user to **start a new chat**. The MCP server and rules load at
   session start, so this chat can't use them.
3. Suggest one test question that spans two of the repositories.
