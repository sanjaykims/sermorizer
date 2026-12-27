# Graph Report - .  (2026-12-27)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 529 nodes · 1206 edges · 31 communities (26 shown, 5 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 4 edges (avg confidence: 0.65)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `342c8374`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17
- Community 18
- Community 19
- Community 20
- Community 21
- Community 22
- Community 23
- Community 24
- Community 25
- Community 26

## God Nodes (most connected - your core abstractions)
1. `getSupabaseAdmin()` - 34 edges
2. `POST()` - 33 edges
3. `supabaseAdminAvailable()` - 27 edges
4. `withSupabaseRetry()` - 25 edges
5. `getAuthConfig()` - 18 edges
6. `requireSessionOrUnauthorized()` - 18 edges
7. `compilerOptions` - 16 edges
8. `Lang` - 15 edges
9. `Sermorizer()` - 14 edges
10. `toChurchId()` - 14 edges

## Surprising Connections (you probably didn't know these)
- `SetupScreen()` --calls--> `apiFetch()`  [EXTRACTED]
  app/AuthGate.tsx → lib/api.ts
- `POST()` --calls--> `getAuthConfig()`  [EXTRACTED]
  app/api/auth/passcode/route.ts → lib/auth/server.ts
- `POST()` --calls--> `setSessionCookie()`  [EXTRACTED]
  app/api/auth/passcode/route.ts → lib/auth/server.ts
- `POST()` --calls--> `supabaseAdminAvailable()`  [EXTRACTED]
  app/api/auth/passcode/route.ts → lib/supabase-server.ts
- `POST()` --calls--> `supabaseAdminAvailable()`  [EXTRACTED]
  app/api/auth/passkey/login-begin/route.ts → lib/supabase-server.ts

## Import Cycles
- None detected.

## Communities (31 total, 5 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.05
Nodes (74): cleanTranscript(), POST(), repairHeadingEchoSummary(), RequestBody, runAnthropic(), RunResult, stripFences(), UserContent (+66 more)

### Community 1 - "Community 1"
Cohesion: 0.09
Nodes (43): POST(), POST(), POST(), POST(), POST(), POST(), GET(), clearReaderCookie() (+35 more)

### Community 2 - "Community 2"
Cohesion: 0.13
Nodes (36): Body, POST(), POST(), ALLOWED_STATUS, Ctx, DELETE(), gate(), GET() (+28 more)

### Community 3 - "Community 3"
Cohesion: 0.12
Nodes (31): POST(), POST(), POST(), GET(), LANG_NAME, metadata, ReadPage(), ReaderForm() (+23 more)

### Community 4 - "Community 4"
Cohesion: 0.06
Nodes (32): eslint, eslint-config-next, @eslint/eslintrc, devDependencies, eslint, eslint-config-next, @eslint/eslintrc, @types/node (+24 more)

### Community 5 - "Community 5"
Cohesion: 0.15
Nodes (25): BookLabels, BookMeta, buildBookHtml(), Chapter, cleanTitle(), collectScriptureRefs(), compileChapters(), coverInner() (+17 more)

### Community 6 - "Community 6"
Cohesion: 0.08
Nodes (13): announce(), BookPanel, EMPTY_META, ImagePayload, Job, LANG_LABEL, Metadata, playChime() (+5 more)

### Community 7 - "Community 7"
Cohesion: 0.07
Nodes (26): dom, dom.iterable, esnext, next-env.d.ts, .next/types/**/*.ts, node_modules, **/*.ts, **/*.tsx (+18 more)

### Community 8 - "Community 8"
Cohesion: 0.09
Nodes (23): @anthropic-ai/sdk, jszip, next, node-html-parser, dependencies, @anthropic-ai/sdk, jszip, next (+15 more)

### Community 9 - "Community 9"
Cohesion: 0.17
Nodes (16): bestTitle(), Body, Item, Parsed, parseItem(), stitchParts(), detectLang(), importGroupKey() (+8 more)

### Community 10 - "Community 10"
Cohesion: 0.14
Nodes (15): LANG_LABEL, LANG_ORDER, waitForRow(), Church, CHURCH_IDS, cloudDelete(), cloudGet(), cloudList() (+7 more)

### Community 11 - "Community 11"
Cohesion: 0.18
Nodes (4): Phase, SetupScreen(), Status, apiFetch()

### Community 12 - "Community 12"
Cohesion: 0.29
Nodes (7): AppleIcon(), size, GET(), GET(), Icon(), size, iconArt()

### Community 13 - "Community 13"
Cohesion: 0.20
Nodes (9): attempts, client, db, jar, join(), login(), open(), post() (+1 more)

### Community 14 - "Community 14"
Cohesion: 0.27
Nodes (7): formatEntryDate(), Sermorizer(), upsert(), acceptsFile(), skippedMessage(), UploadZone, ZONE_TAKES

### Community 15 - "Community 15"
Cohesion: 0.22
Nodes (7): bodyKR, bodyLat, displayKR, displayLat, metadata, monoLat, viewport

### Community 16 - "Community 16"
Cohesion: 0.43
Nodes (5): addTranscriptFiles(), combineTranscripts(), compareTranscriptNames(), moveTranscriptFile(), TranscriptFile

### Community 17 - "Community 17"
Cohesion: 0.33
Nodes (4): out, root, stamp, { tool_name, tool_input = {}, cwd = root }

### Community 18 - "Community 18"
Cohesion: 0.53
Nodes (4): formatCost(), PER_M, totalTokens(), usageToCost()

### Community 19 - "Community 19"
Cohesion: 0.33
Nodes (3): hook, repo, stamp

### Community 21 - "Community 21"
Cohesion: 0.67
Nodes (4): canvasToPayload(), fileToPayloads(), imageToBase64(), pdfToImages()

### Community 22 - "Community 22"
Cohesion: 0.50
Nodes (3): cspDirectives, nextConfig, securityHeaders

## Knowledge Gaps
- **144 isolated node(s):** `root`, `out`, `stamp`, `{ tool_name, tool_input = {}, cwd = root }`, `Status` (+139 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `buildEpub()` connect `Community 5` to `Community 8`, `Community 10`?**
  _High betweenness centrality (0.155) - this node is a cross-community bridge._
- **Why does `dependencies` connect `Community 8` to `Community 4`?**
  _High betweenness centrality (0.154) - this node is a cross-community bridge._
- **Why does `jszip` connect `Community 8` to `Community 5`?**
  _High betweenness centrality (0.153) - this node is a cross-community bridge._
- **What connects `root`, `out`, `stamp` to the rest of the system?**
  _144 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.05225718194254446 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.08709273182957393 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.12525252525252525 - nodes in this community are weakly interconnected._