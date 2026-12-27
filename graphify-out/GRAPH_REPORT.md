# Graph Report - .  (2026-12-27)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 526 nodes · 1202 edges · 35 communities (31 shown, 4 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 4 edges (avg confidence: 0.65)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fee7db2f`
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
- Community 27
- Community 28
- Community 29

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
- `POST()` --indirect_call--> `doc()`  [INFERRED]
  app/api/generate/route.ts → lib/__tests__/normalize-document.test.ts
- `SetupScreen()` --calls--> `apiFetch()`  [EXTRACTED]
  app/AuthGate.tsx → lib/api.ts
- `POST()` --calls--> `getAuthConfig()`  [EXTRACTED]
  app/api/auth/passcode/route.ts → lib/auth/server.ts
- `POST()` --calls--> `setSessionCookie()`  [EXTRACTED]
  app/api/auth/passcode/route.ts → lib/auth/server.ts
- `POST()` --calls--> `supabaseAdminAvailable()`  [EXTRACTED]
  app/api/auth/passcode/route.ts → lib/supabase-server.ts

## Import Cycles
- None detected.

## Communities (35 total, 4 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.09
Nodes (46): POST(), POST(), POST(), POST(), POST(), GET(), Body, POST() (+38 more)

### Community 1 - "Community 1"
Cohesion: 0.10
Nodes (56): cleanTranscript(), POST(), repairHeadingEchoSummary(), RequestBody, runAnthropic(), RunResult, stripFences(), UserContent (+48 more)

### Community 2 - "Community 2"
Cohesion: 0.10
Nodes (38): ALLOWED_STATUS, Ctx, DELETE(), gate(), GET(), PATCH(), PatchBody, LANG_LABEL (+30 more)

### Community 3 - "Community 3"
Cohesion: 0.11
Nodes (33): POST(), POST(), POST(), POST(), GET(), LANG_NAME, metadata, ReadPage() (+25 more)

### Community 4 - "Community 4"
Cohesion: 0.06
Nodes (32): eslint, eslint-config-next, @eslint/eslintrc, devDependencies, eslint, eslint-config-next, @eslint/eslintrc, @types/node (+24 more)

### Community 5 - "Community 5"
Cohesion: 0.07
Nodes (14): BookPanel, EMPTY_META, ImagePayload, Job, LANG_LABEL, Metadata, primeAlerts(), registerPush() (+6 more)

### Community 6 - "Community 6"
Cohesion: 0.12
Nodes (24): checkEmphasisBudget(), checkKeyVerse(), checkNesting(), checkSectionNumbering(), checkSummaryIsNotHeadingEcho(), extractSectionDigest(), findNestingProblems(), findStructuralProblems() (+16 more)

### Community 7 - "Community 7"
Cohesion: 0.07
Nodes (26): dom, dom.iterable, esnext, next-env.d.ts, .next/types/**/*.ts, node_modules, **/*.ts, **/*.tsx (+18 more)

### Community 8 - "Community 8"
Cohesion: 0.16
Nodes (17): bestTitle(), Body, Item, Parsed, parseItem(), POST(), stitchParts(), detectLang() (+9 more)

### Community 9 - "Community 9"
Cohesion: 0.09
Nodes (23): @anthropic-ai/sdk, jszip, next, node-html-parser, dependencies, @anthropic-ai/sdk, jszip, next (+15 more)

### Community 10 - "Community 10"
Cohesion: 0.18
Nodes (4): Phase, SetupScreen(), Status, apiFetch()

### Community 11 - "Community 11"
Cohesion: 0.29
Nodes (7): AppleIcon(), size, GET(), GET(), Icon(), size, iconArt()

### Community 12 - "Community 12"
Cohesion: 0.20
Nodes (9): attempts, client, db, jar, join(), login(), open(), post() (+1 more)

### Community 13 - "Community 13"
Cohesion: 0.22
Nodes (7): bodyKR, bodyLat, displayKR, displayLat, metadata, monoLat, viewport

### Community 14 - "Community 14"
Cohesion: 0.25
Nodes (8): announce(), formatEntryDate(), playChime(), Sermorizer(), upsert(), waitForRow(), cloudGet(), cloudList()

### Community 15 - "Community 15"
Cohesion: 0.25
Nodes (5): API, jar, OPEN, routes, touched

### Community 16 - "Community 16"
Cohesion: 0.43
Nodes (5): addTranscriptFiles(), combineTranscripts(), compareTranscriptNames(), moveTranscriptFile(), TranscriptFile

### Community 17 - "Community 17"
Cohesion: 0.43
Nodes (5): formatCost(), PER_M, totalTokens(), usageToCost(), SummaryUsage

### Community 18 - "Community 18"
Cohesion: 0.38
Nodes (4): acceptsFile(), skippedMessage(), UploadZone, ZONE_TAKES

### Community 19 - "Community 19"
Cohesion: 0.43
Nodes (6): extractTitleText(), FONT_SWAP, reassembleTranslatedHtml(), SplitTranslationDoc, swapFonts(), withLang()

### Community 20 - "Community 20"
Cohesion: 0.33
Nodes (4): out, root, stamp, { tool_name, tool_input = {}, cwd = root }

### Community 21 - "Community 21"
Cohesion: 0.67
Nodes (4): formatServiceDate(), parseServiceDate(), serviceDateOnly(), ServiceDateParts

### Community 22 - "Community 22"
Cohesion: 0.33
Nodes (3): hook, repo, stamp

### Community 23 - "Community 23"
Cohesion: 0.50
Nodes (4): Palette, Theme, themeHint(), THEMES

### Community 24 - "Community 24"
Cohesion: 0.67
Nodes (4): canvasToPayload(), fileToPayloads(), imageToBase64(), pdfToImages()

### Community 25 - "Community 25"
Cohesion: 0.50
Nodes (3): cspDirectives, nextConfig, securityHeaders

## Knowledge Gaps
- **143 isolated node(s):** `root`, `out`, `stamp`, `{ tool_name, tool_input = {}, cwd = root }`, `Status` (+138 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `buildEpub()` connect `Community 2` to `Community 9`?**
  _High betweenness centrality (0.157) - this node is a cross-community bridge._
- **Why does `dependencies` connect `Community 9` to `Community 4`?**
  _High betweenness centrality (0.156) - this node is a cross-community bridge._
- **Why does `jszip` connect `Community 9` to `Community 2`?**
  _High betweenness centrality (0.155) - this node is a cross-community bridge._
- **What connects `root`, `out`, `stamp` to the rest of the system?**
  _143 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.09165386584741424 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.09781420765027322 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.09863945578231292 - nodes in this community are weakly interconnected._