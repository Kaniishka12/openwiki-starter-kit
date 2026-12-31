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
- If `mcp__openwiki__openwiki_search` or `mcp__openwiki__openwiki_read` are not
  in your direct tool list, load them with `bob_tool_search` (queries
  `["openwiki search", "openwiki read"]`), `bob_tool_describe`, and invoke them
  with `bob_tool_call`.
- `openwiki_read` needs `root`, `page`, the result's `wiki` id, and at least one
  entry in `sections`: the anchor after `#` in a search result's `ref`. An empty
  `sections` array is an error.
- If search returns `status=workspace_required`, retry with `workspace` set to
  the workspace named in the "OpenWiki workspace" rule.
- If a tool call fails, fix the arguments and retry. Don't fall back to listing
  `openwiki/` and reading the pages by hand.
