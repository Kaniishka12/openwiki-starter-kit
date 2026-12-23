// Non-interactive replacement for the `openwiki link` TUI.
//
// Usage: node link-workspace.mjs <workspace-name> <repo-dir> <repo-dir> [...]
//
// Uses OpenWiki's own saveWikiWorkspaces(), so its validation still applies:
// at least two repositories, each a git repo containing openwiki/.last-update.json,
// and every path already in the registry must still exist. Existing workspaces
// are kept. Also writes ~/.bob/rules/openwiki-workspace.md with the workspace
// name and a search root, which the rules file tells the agent to use.
//
// This imports an internal OpenWiki module, so it is pinned to the version the
// kit installs (see bootstrap.sh).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [name, ...dirs] = process.argv.slice(2);
if (!name || dirs.length < 2) {
  console.error("Usage: node link-workspace.mjs <workspace-name> <repo-dir> <repo-dir> [...]");
  process.exit(2);
}

const prefix = process.env.OPENWIKI_PREFIX ?? path.join(os.homedir(), ".local");
const moduleFile = path.join(
  prefix, "lib", "node_modules", "openwiki", "dist", "linking", "wiki-workspaces.js",
);
if (!fs.existsSync(moduleFile)) {
  console.error(`OpenWiki is not installed under ${prefix}. Run bootstrap.sh first.`);
  process.exit(1);
}
const { readWikiWorkspaceRegistry, saveWikiWorkspaces, workspaceDrafts } =
  await import(pathToFileURL(moduleFile).href);

try {
  const roots = dirs.map((d) => path.resolve(d));
  const registry = await readWikiWorkspaceRegistry();
  const drafts = workspaceDrafts(registry).filter(
    (w) => w.name.toLowerCase() !== name.toLowerCase(),
  );
  drafts.push({ name, roots });
  const saved = await saveWikiWorkspaces(drafts);

  const rulesDir = path.join(os.homedir(), ".bob", "rules");
  fs.mkdirSync(rulesDir, { recursive: true });
  fs.writeFileSync(
    path.join(rulesDir, "openwiki-workspace.md"),
    [
      "## OpenWiki workspace",
      `- Workspace: \`${name}\``,
      `- Search root (use as \`root\` in OpenWiki tool calls): \`${fs.realpathSync(roots[0])}\``,
      `- Linked repositories: ${roots.map((r) => `\`${r}\``).join(", ")}`,
      "",
    ].join("\n"),
  );
  console.log(`Saved ${saved.workspaces.length} workspace(s). "${name}" links ${roots.length} repositories.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
