# Graph Report - .  (2026-12-04)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 440 nodes · 909 edges · 25 communities (22 shown, 3 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 4 edges (avg confidence: 0.73)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `559999e7`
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

## God Nodes (most connected - your core abstractions)
1. `getSupabaseAdmin()` - 30 edges
2. `POST()` - 29 edges
3. `supabaseAdminAvailable()` - 27 edges
4. `withSupabaseRetry()` - 22 edges
5. `requireSessionOrUnauthorized()` - 18 edges
6. `compilerOptions` - 16 edges
7. `getAuthConfig()` - 14 edges
8. `buildEpub()` - 13 edges
9. `setSessionCookie()` - 10 edges
10. `findStructuralProblems()` - 10 edges

## Surprising Connections (you probably didn't know these)
- `POST()` --indirect_call--> `doc()`  [INFERRED]
  app/api/generate/route.ts → lib/__tests__/normalize-document.test.ts
- `Sermorizer()` --indirect_call--> `f()`  [INFERRED]
  app/page.tsx → lib/__tests__/upload-accept.test.ts
- `bumpAttempt()` --calls--> `getSupabaseAdmin()`  [EXTRACTED]
  app/api/auth/passcode/route.ts → lib/supabase-server.ts
- `bumpAttempt()` --calls--> `withSupabaseRetry()`  [EXTRACTED]
  app/api/auth/passcode/route.ts → lib/supabase-server.ts
- `clearAttempt()` --calls--> `getSupabaseAdmin()`  [EXTRACTED]
  app/api/auth/passcode/route.ts → lib/supabase-server.ts

## Import Cycles
- None detected.

## Communities (25 total, 3 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.09
Nodes (46): POST(), POST(), POST(), POST(), POST(), POST(), GET(), Body (+38 more)

### Community 1 - "Community 1"
Cohesion: 0.09
Nodes (52): cleanTranscript(), POST(), repairHeadingEchoSummary(), RequestBody, runAnthropic(), RunResult, stripFences(), UserContent (+44 more)

### Community 2 - "Community 2"
Cohesion: 0.09
Nodes (32): LANG_LABEL, LANG_ORDER, BookLabels, BookMeta, buildBookHtml(), Chapter, cleanTitle(), collectScriptureRefs() (+24 more)

### Community 3 - "Community 3"
Cohesion: 0.07
Nodes (24): announce(), BookPanel, canvasToPayload(), EMPTY_META, fileToPayloads(), formatEntryDate(), ImagePayload, imageToBase64() (+16 more)

### Community 4 - "Community 4"
Cohesion: 0.06
Nodes (32): eslint, eslint-config-next, @eslint/eslintrc, devDependencies, eslint, eslint-config-next, @eslint/eslintrc, @types/node (+24 more)

### Community 5 - "Community 5"
Cohesion: 0.12
Nodes (24): checkEmphasisBudget(), checkKeyVerse(), checkNesting(), checkSectionNumbering(), checkSummaryIsNotHeadingEcho(), extractSectionDigest(), findNestingProblems(), findStructuralProblems() (+16 more)

### Community 6 - "Community 6"
Cohesion: 0.07
Nodes (26): dom, dom.iterable, esnext, next-env.d.ts, .next/types/**/*.ts, node_modules, **/*.ts, **/*.tsx (+18 more)

### Community 7 - "Community 7"
Cohesion: 0.09
Nodes (23): @anthropic-ai/sdk, jszip, next, node-html-parser, dependencies, @anthropic-ai/sdk, jszip, next (+15 more)

### Community 8 - "Community 8"
Cohesion: 0.17
Nodes (16): bestTitle(), Body, Item, Parsed, parseItem(), POST(), detectLang(), importGroupKey() (+8 more)

### Community 9 - "Community 9"
Cohesion: 0.18
Nodes (4): Phase, SetupScreen(), Status, apiFetch()

### Community 10 - "Community 10"
Cohesion: 0.29
Nodes (7): AppleIcon(), size, GET(), GET(), Icon(), size, iconArt()

### Community 11 - "Community 11"
Cohesion: 0.40
Nodes (7): bumpAttempt(), clearAttempt(), clientIp(), POST(), hashPasscode(), scryptAsync, verifyPasscode()

### Community 12 - "Community 12"
Cohesion: 0.22
Nodes (7): bodyKR, bodyLat, displayKR, displayLat, metadata, monoLat, viewport

### Community 13 - "Community 13"
Cohesion: 0.39
Nodes (7): ALLOWED_STATUS, Ctx, DELETE(), gate(), GET(), PATCH(), PatchBody

### Community 14 - "Community 14"
Cohesion: 0.46
Nodes (6): f(), addTranscriptFiles(), combineTranscripts(), compareTranscriptNames(), moveTranscriptFile(), TranscriptFile

### Community 15 - "Community 15"
Cohesion: 0.43
Nodes (6): extractTitleText(), FONT_SWAP, reassembleTranslatedHtml(), SplitTranslationDoc, swapFonts(), withLang()

### Community 16 - "Community 16"
Cohesion: 0.53
Nodes (4): formatCost(), PER_M, totalTokens(), usageToCost()

### Community 17 - "Community 17"
Cohesion: 0.50
Nodes (3): cspDirectives, nextConfig, securityHeaders

## Knowledge Gaps
- **116 isolated node(s):** `Status`, `Phase`, `LANG_LABEL`, `LANG_ORDER`, `RequestBody` (+111 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `dependencies` connect `Community 7` to `Community 4`?**
  _High betweenness centrality (0.156) - this node is a cross-community bridge._
- **Why does `buildEpub()` connect `Community 2` to `Community 7`?**
  _High betweenness centrality (0.154) - this node is a cross-community bridge._
- **Why does `jszip` connect `Community 7` to `Community 2`?**
  _High betweenness centrality (0.152) - this node is a cross-community bridge._
- **What connects `Status`, `Phase`, `LANG_LABEL` to the rest of the system?**
  _116 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.09375 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.09134906231094979 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.09468599033816426 - nodes in this community are weakly interconnected._