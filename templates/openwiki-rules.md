## OpenWiki first

For any question about the repositories (architecture, flows, APIs, errors,
configuration, data models, or how services interact), ALWAYS query the
OpenWiki MCP tools before reading source files or calling any other tools.

1. Immediately call `mcp__openwiki__openwiki_search` with `root` set to the
   search root in the "OpenWiki workspace" rule (and `workspace` if needed).
2. Call `mcp__openwiki__openwiki_read` on the most relevant search results.
3. Answer from the wiki. Reading the code is optional. If you do read code and
   it disagrees with the wiki, trust the code and say the wiki is out of date.
4. State a number, route, status code or default only if the wiki or the code
   you read says it. If neither does, say so.

Tool rules:
- ALWAYS use `mcp__openwiki__openwiki_search` and `mcp__openwiki__openwiki_read`
  directly when available. Do NOT call `use_skill("openwiki")` just to search or
  read wikis (the skill is only for generating/updating wikis).
- If any `mcp__openwiki__*` tool is missing from your tool list (such as in
  scheduled runs), invoke it through the kit helper:
  `node ~/.openwiki-kit/openwiki-mcp-call.mjs <tool_name> '<json_args>'`
  Exact schemas for lifecycle tools (do not guess extra keys):
  - `openwiki_begin`: `{"root":"<abs-git-root>","mode":"init"|"update"}`
  - `openwiki_submit_plan`: `{"runId":"<uuid>","pages":[{"path":"/openwiki/...md","title":"...","purpose":"..."}]}`
  - `openwiki_next_page`: `{"runId":"<uuid>"}`
  - `openwiki_inspect_page_claims`: `{"runId":"<uuid>","jobId":"<uuid>"}`
  - `openwiki_submit_page`: `{"runId":"<uuid>","jobId":"<uuid>","confirmedClaimIds":[...],"claims":[...],"retractedClaimIds":[...]}` (write the Markdown file on disk first; `openwiki_submit_page` takes no `content`/`markdown` field)
  - `openwiki_finish`: `{"runId":"<uuid>"}`
- NEVER read `openwiki/*.md` files directly with file-reading or grep tools when
  answering questions.
- `openwiki_read` needs `root`, `page`, the result's `wiki` id, and at least one
  entry in `sections`: the anchor after `#` in a search result's `ref`. An empty
  `sections` array is an error.
- If search returns `status=workspace_required`, retry with `workspace` set to
  the workspace named in the "OpenWiki workspace" rule.
- If an MCP tool call fails, fix the arguments and retry.
