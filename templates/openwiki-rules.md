## OpenWiki first

For questions about architecture, flows, or how repositories interact, use the
OpenWiki wikis before anything else.

1. Call `mcp__openwiki__openwiki_search` with `root` set to the search root in
   the "OpenWiki workspace" rule. Then call `mcp__openwiki__openwiki_read` on the
   most relevant results.
2. Answer from the wiki. Reading the code is optional. If you do read code and
   it disagrees with the wiki, trust the code and say the wiki is out of date.
3. State a number, route, status code or default only if the wiki or the code
   you read says it. If neither does, say so.

Tool rules:
- These are MCP tools. Never run `openwiki_search` or `openwiki_read` in a shell.
- `openwiki_read` needs `root`, `page`, the result's `wiki` id, and at least one
  entry in `sections`: the anchor after `#` in a search result's `ref`. An empty
  `sections` array is an error.
- If search returns `status=workspace_required`, retry with `workspace` set to
  the workspace named in the "OpenWiki workspace" rule.
- If a tool call fails, fix the arguments and retry. Don't fall back to listing
  `openwiki/` and reading the pages by hand.
