# How Sermorizer works

> **Sermorizer** = *sermon* + *summarize* + *-r* (the one who does it) —
> the one who summarizes sermons.

**한국어:** [ARCHITECTURE.ko.md](ARCHITECTURE.ko.md)

Drawn from the code as it stands, not from intentions. It opens with the
whole journey on one page, from the Sunday sermon to the finished summary;
the sections after it name the file or route that does each piece of work,
so a reader can go straight to it.

## At a glance

![How Sermorizer works, in one picture](architecture.en.png)

It starts from the sermon itself. Grey boxes are what I do — record it, write
notes, turn the recording into a transcript; purple boxes are steps the app
takes; teal ones are outside services.
The picture is also kept as Mermaid source, so it can be edited and redrawn:

<details>
<summary>Mermaid source</summary>

```mermaid
flowchart TB
    sermon(["Sermon<br/>Sunday service"])
    rec["Record<br/>I record the sermon"]
    note["Handwrite notes<br/>notes · bulletin photos"]
    tx["Transcribe<br/>recording → text .txt<br/>Clova Note"]
    upload["Upload to Sermorizer<br/>after signing in,<br/>files tidied in the browser"]
    proof["Proofread (optional)<br/>falls back to the raw text"]
    size{"Transcript length"}
    one["Written in one go<br/>up to 12,000 characters"]
    many["Written in parts, in parallel<br/>over 12,000 characters"]
    claude[("Claude Opus 5.6<br/>proofreads ·<br/>writes the summary")]
    finish["Finished on the server<br/>parts joined into one,<br/>styled and<br/>structure-checked"]
    save["Saved<br/>completes even if<br/>the app is closed"]
    db[("Supabase<br/>summaries · login data")]
    push["Push notification<br/>to every enrolled device"]
    view["View the result<br/>download ·<br/>English · Chinese"]

    sermon --> rec
    sermon --> note
    rec --> tx
    tx --> upload
    note --> upload
    upload --> proof --> size
    size --> one
    size --> many
    one <--> claude <--> many
    one --> finish
    many --> finish
    finish --> save --> db
    upload -. "login data" .-> db
    save --> push
    save --> view

    subgraph legend["Legend"]
        direction LR
        lme["What I do"]
        la["App step"]
        lb[("Outside service")]
    end

    classDef me fill:#f1f1f1,stroke:#8a8a8a,color:#2b2b2b,stroke-width:1.5px
    classDef app fill:#efe9fb,stroke:#7c5cc4,color:#2b1d52,stroke-width:1.5px
    classDef ext fill:#e3f4f2,stroke:#2a8c80,color:#0f3d37,stroke-width:1.5px
    classDef choice fill:#f7f4fd,stroke:#7c5cc4,color:#2b1d52
    class sermon,rec,note,tx,lme me
    class upload,proof,one,many,finish,save,push,view,la app
    class claude,db,lb ext
    class size choice
    style legend fill:#ffffff,stroke:#cfcfcf
```

</details>

## 1. The whole system

```mermaid
flowchart TB
    user(["Church member — phone or computer"])

    subgraph browser["① Browser — app/page.tsx"]
        direction LR
        gate["Sign in<br/>AuthGate"]
        form["Upload<br/>details · note · transcript .txt · bulletin"]
        prep["Prepare<br/>photos → small JPEG<br/>PDF → page images, max 8<br/>.txt files → one transcript"]
        poll["Wait<br/>polls every 3 s"]
        out["Read & export<br/>sandboxed preview · .html download<br/>English / 中文 · book / EPUB"]
        gate --> form --> prep
        poll --> out
    end

    subgraph server["② Server — Next.js API routes on Vercel"]
        direction LR
        authApi["/api/auth/*<br/>passcode · passkey · session"]
        genApi["/api/generate<br/>generate · proofread · part · translate"]
        sumApi["/api/summaries<br/>list · get · edit · delete · upload"]
        pushApi["/api/push/subscribe"]
    end

    subgraph backing["③ Outside services"]
        direction LR
        claude[("Anthropic API<br/>Claude Opus 5.6")]
        db[("Supabase Postgres<br/>summaries · auth_config<br/>passkeys · push_subscriptions")]
        sw["Web Push → service worker<br/>“Your sermon summary is ready.”"]
    end

    user --> gate
    gate <--> authApi
    prep --> genApi
    poll <--> sumApi
    form -. "allow notifications" .-> pushApi
    authApi <--> db
    genApi <--> claude
    genApi --> db
    sumApi <--> db
    pushApi --> db
    genApi -- "when finished" --> sw
```

Every route except `/api/auth/*` checks the session cookie first
(`requireSessionOrUnauthorized` in `lib/auth/server.ts`). The Claude key stays
on the server (`ANTHROPIC_API_KEY`); the browser never sees it.

## 2. How a summary is made

`/api/generate` answers at once and does the slow work afterwards in
Next.js `after()`, so a summary finishes even if the app is closed mid-job.
The browser only polls for the result.

```mermaid
flowchart TB
    go(["Generate pressed"]) --> long{"Transcript longer than<br/>12,000 characters?"}

    long -- "no" --> single["mode: generate<br/>row claimed in summaries<br/>status = generating"]
    single --> pr1{"Proofread<br/>ticked?"}
    pr1 -- "yes" --> clean["Claude proofreads the transcript<br/>falls back to the raw text on any failure"]
    pr1 -- "no" --> write
    clean --> write["Claude writes the Korean summary<br/>semantic HTML, no CSS of its own"]

    long -- "yes" --> split["Transcript split by lines<br/>into N parts"]
    split --> pr2{"Proofread<br/>ticked?"}
    pr2 -- "yes" --> pp["N × mode: proofread, in parallel<br/>→ summaries.proofread_parts"]
    pr2 -- "no" --> parts
    pp --> parts["N × mode: part, in parallel<br/>each → summaries.parts[i]"]
    parts --> last{"Last part<br/>arrived?"}
    last -- "not yet" --> wait(["wait for the others"])
    last -- "yes" --> stitch["stitchPartsServer — lib/stitch.ts<br/>one document, sections renumbered,<br/>tab bar + at-a-glance list"]

    write --> check
    stitch --> check["Stylesheet injected — lib/enhance.ts<br/>normalizeDocument repairs house style<br/>findStructuralProblems logs faults"]
    check --> fin["Finalised exactly once<br/>compare-and-set on status = generating<br/>docs.ko stored · status = done"]
    fin --> push["Web Push: summary ready"]
    fin --> echo{"Split sermon:<br/>summary list just<br/>repeats headings?"}
    echo -- "yes" --> take["Claude writes one takeaway per section<br/>and the list is replaced"]

    fin -. "later, on request" .-> tr["mode: translate → EN or 中文<br/>Korean HTML cut into chunks, translated in parallel,<br/>reassembled; fonts and html lang swapped<br/>→ docs.en / docs.zh"]
```

A `gen_token` on each row fences out stragglers: if a generation is retried,
late writes from the abandoned attempt carry the old token and are ignored.

## 3. How login works

One owner, no usernames. First run sets a passcode; after that the owner
signs in with a passkey (Face ID, fingerprint) or the passcode.

```mermaid
flowchart TB
    open(["App opened"]) --> status["AuthGate asks<br/>GET /api/auth/status"]
    status --> first{"Passcode<br/>set yet?"}
    first -- "no — first run" --> setup["POST /api/auth/setup<br/>passcode hashed with scrypt<br/>→ auth_config"]
    first -- "yes" --> has{"Valid session<br/>cookie?"}
    has -- "yes" --> app(["App unlocked"])
    has -- "no" --> signin["Sign-in screen"]

    signin -- "passkey" --> pk["passkey/login-begin → challenge cookie<br/>device confirms (Face ID / fingerprint)<br/>passkey/login-finish checks it against passkeys"]
    signin -- "passcode" --> pc["POST /api/auth/passcode<br/>scrypt, timing-safe compare<br/>10 failures per IP → wait a few minutes"]

    setup --> cookie["sermorizer_session cookie<br/>HMAC-SHA256, signed with<br/>auth_config.session_secret"]
    pk --> cookie
    pc --> cookie
    cookie --> app

    app -. "optional" .-> reg["Add a passkey on this device<br/>passkey/register-begin<br/>and register-finish<br/>needs a session → passkeys"]
```

## 4. What is stored in Supabase

| Table | What it holds |
|---|---|
| `summaries` | One row per sermon: `title`, `church` (`galilee` or `beautiful`, its folder in the app), `service_date`, `occasion`; `docs` — the finished HTML keyed `ko` / `en` / `zh`; `status` (generating → done, or error), `error`; the in-flight `parts` and `proofread_parts` of a split sermon, cleared once stitched; `usage` — tokens spent, for the cost panel; `gen_token` — the fence above. |
| `auth_config` | A single row: the passcode's scrypt hash and salt, the secret that signs session cookies, the WebAuthn user id. |
| `passkeys` | One row per enrolled device: credential id, public key, signature counter, label, last used. |
| `sermon_readers` | One row per invited reader: the `churches` they may open, their own ID, the scrypt hash of their password, and the hash of an unused invite. They read and download at `/read` and reach nothing else. |
| `push_subscriptions` | One row per device that allowed notifications. A finished summary is pushed to all of them — by design, since there is one owner. |

The failed-passcode counter lives in a database function
(`bump_auth_attempt`), so the limit holds across every server instance.

## What comes out

Each summary is one self-contained `.html` file: the model writes only
semantic HTML with the standard classes, and the app injects the whole Hearth
stylesheet (`lib/enhance.ts`), with the colour picked per sermon. The owner
previews it in a sandboxed iframe, downloads it as
`YYYY-MM-DD-<occasion>-<title>.html`, asks for an English or Chinese version,
or compiles several into a book or EPUB (`lib/book.ts`, `lib/epub.ts`).
Existing `.html` summaries can also be uploaded into the library.
