# Graph Report - .  (2026-12-04)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 433 nodes · 934 edges · 27 communities (24 shown, 3 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 3 edges (avg confidence: 0.7)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `0c7f145c`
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

## God Nodes (most connected - your core abstractions)
1. `getSupabaseAdmin()` - 30 edges
2. `POST()` - 29 edges
3. `supabaseAdminAvailable()` - 27 edges
4. `withSupabaseRetry()` - 22 edges
5. `requireSessionOrUnauthorized()` - 18 edges
6. `compilerOptions` - 16 edges
7. `getAuthConfig()` - 14 edges
8. `buildEpub()` - 13 edges
9. `Sermorizer()` - 12 edges
10. `Lang` - 11 edges

## Surprising Connections (you probably didn't know these)
- `POST()` --indirect_call--> `doc()`  [INFERRED]
  app/api/generate/route.ts → lib/__tests__/normalize-document.test.ts
- `bumpAttempt()` --calls--> `getSupabaseAdmin()`  [EXTRACTED]
  app/api/auth/passcode/route.ts → lib/supabase-server.ts
- `bumpAttempt()` --calls--> `withSupabaseRetry()`  [EXTRACTED]
  app/api/auth/passcode/route.ts → lib/supabase-server.ts
- `clearAttempt()` --calls--> `getSupabaseAdmin()`  [EXTRACTED]
  app/api/auth/passcode/route.ts → lib/supabase-server.ts
- `clearAttempt()` --calls--> `withSupabaseRetry()`  [EXTRACTED]
  app/api/auth/passcode/route.ts → lib/supabase-server.ts

## Import Cycles
- None detected.

## Communities (27 total, 3 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.11
Nodes (44): POST(), POST(), POST(), POST(), POST(), POST(), GET(), Body (+36 more)

### Community 1 - "Community 1"
Cohesion: 0.09
Nodes (49): cleanTranscript(), POST(), repairHeadingEchoSummary(), RequestBody, runAnthropic(), RunResult, stripFences(), UserContent (+41 more)

### Community 2 - "Community 2"
Cohesion: 0.10
Nodes (32): LANG_LABEL, LANG_ORDER, fileName(), stitchParts(), BookLabels, BookMeta, buildBookHtml(), Chapter (+24 more)

### Community 3 - "Community 3"
Cohesion: 0.06
Nodes (34): @anthropic-ai/sdk, jszip, next, node-html-parser, dependencies, @anthropic-ai/sdk, jszip, next (+26 more)

### Community 4 - "Community 4"
Cohesion: 0.12
Nodes (24): checkEmphasisBudget(), checkKeyVerse(), checkNesting(), checkSectionNumbering(), checkSummaryIsNotHeadingEcho(), extractSectionDigest(), findNestingProblems(), findStructuralProblems() (+16 more)

### Community 5 - "Community 5"
Cohesion: 0.08
Nodes (13): announce(), BookPanel, EMPTY_META, ImagePayload, Job, LANG_LABEL, Metadata, playChime() (+5 more)

### Community 6 - "Community 6"
Cohesion: 0.07
Nodes (26): dom, dom.iterable, esnext, next-env.d.ts, .next/types/**/*.ts, node_modules, **/*.ts, **/*.tsx (+18 more)

### Community 7 - "Community 7"
Cohesion: 0.17
Nodes (18): ALLOWED_STATUS, Ctx, DELETE(), gate(), GET(), PATCH(), PatchBody, bestTitle() (+10 more)

### Community 8 - "Community 8"
Cohesion: 0.10
Nodes (21): eslint, eslint-config-next, @eslint/eslintrc, devDependencies, eslint, eslint-config-next, @eslint/eslintrc, @types/node (+13 more)

### Community 9 - "Community 9"
Cohesion: 0.18
Nodes (4): Phase, SetupScreen(), Status, apiFetch()

### Community 10 - "Community 10"
Cohesion: 0.29
Nodes (7): AppleIcon(), size, GET(), GET(), Icon(), size, iconArt()

### Community 11 - "Community 11"
Cohesion: 0.22
Nodes (10): formatEntryDate(), Sermorizer(), upsert(), waitForRow(), cloudDelete(), cloudGet(), cloudList(), cloudUpdate() (+2 more)

### Community 12 - "Community 12"
Cohesion: 0.40
Nodes (7): bumpAttempt(), clearAttempt(), clientIp(), POST(), hashPasscode(), scryptAsync, verifyPasscode()

### Community 13 - "Community 13"
Cohesion: 0.22
Nodes (7): bodyKR, bodyLat, displayKR, displayLat, metadata, monoLat, viewport

### Community 14 - "Community 14"
Cohesion: 0.46
Nodes (6): f(), addTranscriptFiles(), combineTranscripts(), compareTranscriptNames(), moveTranscriptFile(), TranscriptFile

### Community 15 - "Community 15"
Cohesion: 0.43
Nodes (5): formatCost(), PER_M, totalTokens(), usageToCost(), SummaryUsage

### Community 16 - "Community 16"
Cohesion: 0.43
Nodes (6): extractTitleText(), FONT_SWAP, reassembleTranslatedHtml(), SplitTranslationDoc, swapFonts(), withLang()

### Community 17 - "Community 17"
Cohesion: 0.67
Nodes (4): formatServiceDate(), parseServiceDate(), serviceDateOnly(), ServiceDateParts

### Community 18 - "Community 18"
Cohesion: 0.50
Nodes (4): Palette, Theme, themeHint(), THEMES

### Community 19 - "Community 19"
Cohesion: 0.67
Nodes (4): canvasToPayload(), fileToPayloads(), imageToBase64(), pdfToImages()

### Community 20 - "Community 20"
Cohesion: 0.50
Nodes (3): cspDirectives, nextConfig, securityHeaders

## Knowledge Gaps
- **115 isolated node(s):** `Status`, `Phase`, `LANG_LABEL`, `LANG_ORDER`, `RequestBody` (+110 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `buildEpub()` connect `Community 2` to `Community 3`?**
  _High betweenness centrality (0.188) - this node is a cross-community bridge._
- **Why does `jszip` connect `Community 3` to `Community 2`?**
  _High betweenness centrality (0.185) - this node is a cross-community bridge._
- **What connects `Status`, `Phase`, `LANG_LABEL` to the rest of the system?**
  _115 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.10520163646990065 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.09335839598997493 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.10077519379844961 - nodes in this community are weakly interconnected._
- **Should `Community 3` be split into smaller, more focused modules?**
  _Cohesion score 0.05714285714285714 - nodes in this community are weakly interconnected._