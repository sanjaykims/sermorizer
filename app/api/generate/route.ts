import Anthropic from "@anthropic-ai/sdk";
import { after } from "next/server";
import {
  generationSystemPrompt,
  translationSystemPrompt,
  partSystemPrompt,
  proofreadSystemPrompt,
  buildGenerationUserContent,
  buildTranslationUserContent,
  buildPartUserContent,
  buildProofreadUserContent,
  type SermonMetadata,
  type ImagePayload,
  isSupportedMediaType,
  SUPPORTED_MEDIA_TYPES,
  takeawaySystemPrompt,
  buildTakeawayUserContent,
} from "@/lib/prompt";
import {
  claimPendingSummaryServer,
  markSummaryErrorServer,
  finalizeSummaryIfGeneratingServer,
  updateSummaryServer,
  getSummaryServer,
  mergePartServer,
  mergeProofreadPartServer,
  mergeSummaryDocServer,
  addUsageServer,
} from "@/lib/summaries-server";
import type { SummaryUsage } from "@/lib/types";
import { sendPushToAll } from "@/lib/push";
import type { ChurchId, Lang } from "@/lib/types";
import { toChurchId } from "@/lib/churches";
import { ensureEnhanceCss } from "@/lib/enhance";
import { splitHtmlForTranslation, reassembleTranslatedHtml } from "@/lib/translate-split";
import { stitchPartsServer } from "@/lib/stitch";
import {
  findStructuralProblems,
  summaryEchoesHeadings,
  extractSectionDigest,
} from "@/lib/html-structure";
import { normalizeDocument, replaceSummaryTakeaways } from "@/lib/normalize-document";
import { extractHtmlTitle } from "@/lib/util";
import { requireSessionOrUnauthorized } from "@/lib/auth/server";
import { supabaseAdminAvailable } from "@/lib/supabase-server";

export const runtime = "nodejs";
// The heavy generation runs AFTER the HTTP response via next/server `after()`
// (so the client gets an id immediately and can lock the phone). That
// post-response work ONLY executes on Vercel Fluid Compute — on classic
// Lambdas the function is frozen the moment the response is sent, so the
// Anthropic call never runs, the row stays "generating", and the client
// eventually reports "A part took longer than the server allows". Fluid
// Compute is therefore REQUIRED and is enabled in vercel.json ({ "fluid":
// true }); do not remove it. maxDuration bounds the post-response work.
//
// 300 is the hard ceiling on this Vercel plan — a higher value FAILS THE BUILD
// ("maxDuration must be between 1 and 300"). Every model call is capped by
// max_tokens so it finishes inside this budget; a run that would exceed it
// truncates with a detectable stop_reason and fails cleanly instead of being
// killed mid-flight.
export const maxDuration = 300;

// The whole service runs on the latest, most capable Opus. Hard-coded default
// (the deliberate quality choice), with an emergency override so a sudden model
// retirement or rename can be patched via env without a redeploy.
const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-6";

/**
 * Replace an at-a-glance list that merely repeats the section headings with
 * real takeaways. Best-effort by design: every failure path leaves the stored
 * document exactly as it is, because the document is already saved and a worse
 * outcome than a heading-echo list is no list at all.
 */
async function repairHeadingEchoSummary(
  rowId: string,
  html: string,
  church: ChurchId,
): Promise<void> {
  try {
    if (!summaryEchoesHeadings(html)) return;
    const digest = extractSectionDigest(html);
    if (digest.length < 3) return;

    const { text, usage } = await runAnthropic(
      takeawaySystemPrompt(church),
      buildTakeawayUserContent(digest),
      // Small and shallow: one short line per section is not a reasoning task,
      // and this call is spending what is left of the 300s budget.
      { maxTokens: 2000, effort: "low" },
    );
    await addUsageServer(rowId, usage);

    const lines = text
      .split("\n")
      .map((l) => l.replace(/^\s*(?:[-*\u2022]|\d+[.)])\s*/, "").trim())
      .filter(Boolean);
    // A mismatch would pair takeaways with the wrong sections, which is worse
    // than leaving the headings in place.
    const rewritten =
      lines.length === digest.length ? replaceSummaryTakeaways(html, lines) : null;
    if (!rewritten) {
      console.warn("[sermorizer] takeaway repair produced an unusable result", {
        id: rowId,
        wanted: digest.length,
        got: lines.length,
      });
      return;
    }
    await mergeSummaryDocServer(rowId, "ko", rewritten);
    console.info("[sermorizer] replaced heading-echo summary with takeaways", {
      id: rowId,
      count: lines.length,
    });
  } catch (e) {
    console.warn("[sermorizer] takeaway repair failed; stored document kept as is", {
      id: rowId,
      err: e instanceof Error ? e.message : String(e),
    });
  }
}

type RequestBody = {
  mode?: "generate" | "translate" | "part" | "proofread";
  metadata?: SermonMetadata;
  theme?: string;
  transcript?: string;
  noteImages?: ImagePayload[];
  bulletinImages?: ImagePayload[];
  id?: string;
  language?: Lang;
  sourceHtml?: string;
  partIndex?: number;
  partCount?: number;
  /** When true, Claude proofreads the transcript before summarizing. */
  proofread?: boolean;
  /** Per-attempt token. Every request of one generation attempt carries the
   *  same token; it fences out stale workers from a previous, reclaimed
   *  attempt (they carry the old token). */
  genToken?: string;
};

type UserContent = ReturnType<typeof buildGenerationUserContent>;

function stripFences(s: string): string {
  let t = s.trim();
  if (t.startsWith("```")) t = t.replace(/^```[a-zA-Z]*\s*\n?/, "");
  if (t.endsWith("```")) t = t.replace(/\n?```$/, "");
  return t.trim();
}


/**
 * Run one Anthropic generation to completion and return the cleaned HTML.
 * Cost-bounded (target under $1): no extended thinking, effort medium,
 * max_tokens capped. The system prompt is prompt-cached. Streaming is used
 * only to assemble the full message without hitting the SDK's non-stream
 * timeout guard — nothing is streamed to a client here.
 */
type RunResult = { text: string; usage: SummaryUsage; stopReason: string | null };

async function runAnthropic(
  system: string,
  content: UserContent,
  opts?: { maxTokens?: number; effort?: "low" | "medium" | "high"; model?: string },
): Promise<RunResult> {
  const client = new Anthropic();
  const params = {
    model: opts?.model ?? MODEL,
    // Default output cap. This cap is bounded by TIME, not token appetite:
    // raising it does not buy a longer document, it only moves the failure
    // from a clean truncation to the function being killed mid-flight with the
    // row stuck in 'generating'/'translating' forever.
    //
    // 17000 is derived, not guessed. At Opus's typical ~60-70 output tok/s a
    // run that actually reaches this cap takes ~240-285s, which lands inside
    // maxDuration=300 — so hitting the cap produces a detectable
    // stop_reason:"max_tokens" and fails CLEANLY. The previous 20000 did NOT
    // hold that invariant (~285-330s, i.e. past the ceiling); it was survivable
    // only because nothing reached the cap while thinking was off. On Opus 5.6
    // thinking is always on and shares this budget, so the cap became reachable
    // and had to be brought back under the wall.
    //
    // Headroom check against production data (last 8 summaries): Korean
    // documents measure 19.8k-27.3k chars, and one generate call emits
    // ~10-13k output tokens. 17000 therefore leaves ~4-7k for thinking at
    // effort "low" — comfortable, with the cap still below the time ceiling.
    max_tokens: opts?.maxTokens ?? 17000,
    // There is deliberately no `thinking` field. On Claude Opus 5.6 (as on 5.5) thinking
    // is ALWAYS ON: `{type:"disabled"}` (and the budget_tokens form) returns a
    // 400 at EVERY effort level, so the previous explicit disable had to go.
    // Omitting the field is equivalent to `{type:"adaptive"}`. Effort is now
    // the only control over how much the model thinks — and therefore over
    // both budgets this service lives inside.
    //
    // "low" — NOT the API default of "medium" — is a deliberate, load-bearing
    // choice. Thinking counts against max_tokens even though its text is never
    // returned, and it burns wall-clock against maxDuration=300. This service
    // previously ran with thinking fully off; "low" keeps the thinking short
    // so the HTML document still fits inside both budgets. Per Anthropic's
    // testing Opus 5.5 at "low" lands near Opus 5 at "high" on comparable
    // work, so this should not cost quality — but if documents start
    // truncating (stop_reason "max_tokens"), the lever is lowering thinking
    // further or splitting the job, NOT raising max_tokens.
    //
    // `effort` stays typed low|medium|high: "xhigh"/"max" are accepted on 5.6
    // but make it think considerably more per turn, which a 300s ceiling
    // cannot absorb. Raise it only after re-deriving the token/time budget.
    output_config: { effort: opts?.effort ?? "low" },
    system: [
      {
        type: "text" as const,
        text: system,
        cache_control: { type: "ephemeral" as const },
      },
    ],
    messages: [{ role: "user" as const, content }],
  };
  const stream = client.messages.stream(params);
  const msg = await stream.finalMessage();
  const text = msg.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
  const u = msg.usage as {
    input_tokens?: number;
    output_tokens?: number;
    cache_creation_input_tokens?: number;
    cache_read_input_tokens?: number;
  };
  return {
    text: stripFences(text),
    usage: {
      input: u?.input_tokens ?? 0,
      output: u?.output_tokens ?? 0,
      cache_create: u?.cache_creation_input_tokens ?? 0,
      cache_read: u?.cache_read_input_tokens ?? 0,
    },
    stopReason: msg.stop_reason ?? null,
  };
}

/**
 * Optional proofreading pass: Claude cleans the messy Clova Note ASR transcript
 * (mishearings, the pastor's name, Bible references) before the summary is
 * written, so the summary works from a faithful script. Runs at low effort to
 * keep cost down. Best-effort — if it fails or returns a suspiciously short
 * result (a sign it summarized instead of proofreading), we fall back to the
 * original transcript so a proofreading hiccup never sinks the whole job.
 */
async function cleanTranscript(
  metadata: SermonMetadata,
  transcript: string,
): Promise<{ text: string; usage: SummaryUsage }> {
  try {
    const content = buildProofreadUserContent(metadata, transcript);
    // 16000 tokens ≈ 230s worst case — the proofread pass must leave time in
    // the same 300s function for whatever runs after it. Callers gate the
    // transcript size so a full proofread fits well inside this cap.
    const { text, usage, stopReason } = await runAnthropic(proofreadSystemPrompt(toChurchId(metadata.church)), content, {
      maxTokens: 16000,
      effort: "low",
    });
    // A max_tokens stop means the tail of the transcript was silently cut —
    // for a PROOFREAD (which must preserve everything) that is data loss, so
    // fall back to the raw transcript rather than summarize from a stump.
    if (stopReason === "max_tokens") {
      console.warn(
        "[sermorizer] proofread fallback: output hit the token cap — using raw transcript",
        { rawLen: transcript.length },
      );
      return { text: transcript, usage };
    }
    if (!text || text.length < transcript.length * 0.5) {
      console.warn(
        "[sermorizer] proofread fallback: cleaned output too short — using raw transcript",
        { cleanedLen: text?.length ?? 0, rawLen: transcript.length },
      );
      return { text: transcript, usage };
    }
    return { text, usage };
  } catch (e) {
    console.error(
      "[sermorizer] proofread threw — falling back to raw transcript:",
      e instanceof Error ? e.message : e,
    );
    return { text: transcript, usage: {} };
  }
}

export async function POST(req: Request): Promise<Response> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json(
      {
        error:
          "The server is missing its ANTHROPIC_API_KEY. Set it in the environment (.env.local locally, or project settings on Vercel) and restart.",
      },
      { status: 503 },
    );
  }
  if (!supabaseAdminAvailable()) {
    return Response.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
      { status: 503 },
    );
  }
  const guard = await requireSessionOrUnauthorized();
  if (guard) return guard;

  let body: RequestBody;
  try {
    body = (await req.json()) as RequestBody;
  } catch {
    return Response.json({ error: "Request body was not valid JSON." }, { status: 400 });
  }

  // Defensive input caps — bound worst-case Claude cost even after auth.
  const MAX_TRANSCRIPT = 400_000; // chars (~well beyond a 90-min sermon)
  const MAX_IMAGES = 8;
  const MAX_SOURCE_HTML = 600_000;
  if ((body.transcript?.length ?? 0) > MAX_TRANSCRIPT) {
    return Response.json({ error: "Transcript is too large." }, { status: 413 });
  }
  if (
    (body.noteImages?.length ?? 0) > MAX_IMAGES ||
    (body.bulletinImages?.length ?? 0) > MAX_IMAGES
  ) {
    return Response.json({ error: `Too many images (max ${MAX_IMAGES} each).` }, { status: 413 });
  }
  if ((body.sourceHtml?.length ?? 0) > MAX_SOURCE_HTML) {
    return Response.json({ error: "Source document is too large." }, { status: 413 });
  }
  // `ImagePayload.media_type` is a narrow union, but this body arrived as JSON,
  // so the type guarantees nothing until it is checked. Without this an
  // unsupported type (an iPhone "image/heic", say) would travel all the way to
  // the Messages API and come back a 400 that names no attachment — the kind of
  // failure this service has been bitten by before. Reject it here instead,
  // naming the offending value.
  for (const [label, list] of [
    ["note", body.noteImages],
    ["order-of-service", body.bulletinImages],
  ] as const) {
    const bad = (list ?? []).find((p) => !isSupportedMediaType(p?.media_type));
    if (bad) {
      return Response.json(
        {
          error:
            `A ${label} attachment has an unsupported format ` +
            `(${String(bad.media_type)}). Supported: ${SUPPORTED_MEDIA_TYPES.join(", ")}.`,
        },
        { status: 415 },
      );
    }
  }

  try {
    if (body.mode === "translate") {
      if (body.language !== "en" && body.language !== "zh") {
        throw new Error("Translation requires a language of 'en' or 'zh'.");
      }
      if (!body.id) throw new Error("Translation requires the saved summary id.");
      if (!body.sourceHtml || body.sourceHtml.trim().length < 50) {
        throw new Error("Translation requires the generated Korean HTML document.");
      }
      const id = body.id;
      const lang = body.language;
      const sourceHtml = body.sourceHtml;

      await updateSummaryServer(id, { status: "translating", error: null });

      // Detached background work — continues even if the client disconnects.
      after(async () => {
        try {
          // Split the document into a head (untranslated — fonts swapped
          // deterministically) and 1+ body chunks, and translate every chunk
          // in PARALLEL. This is what lets a long (or long, stitched
          // multi-part) document translate reliably: each chunk is a small,
          // independent fragment call bounded well inside the 300s function
          // limit, instead of one huge whole-document pass that risked
          // truncating past the output-token cap.
          const doc = splitHtmlForTranslation(sourceHtml);
          // The church comes from the row, so a summary moved to the other
          // folder is translated with that church's names.
          const system = translationSystemPrompt(
            toChurchId((await getSummaryServer(id))?.church),
          );
          const results = await Promise.all(
            doc.chunks.map((chunk) =>
              runAnthropic(system, buildTranslationUserContent(lang, chunk), {
                maxTokens: 12000,
              }),
            ),
          );
          for (const r of results) await addUsageServer(id, r.usage);
          if (results.some((r) => r.stopReason === "max_tokens")) {
            throw new Error(
              "A part of this document is too long to translate in one pass. Please try again.",
            );
          }
          // Translation preserves structure, so a fault in the Korean is
          // inherited by every translation — which is exactly how all three
          // 2026-11-08 documents ended up with the same defects. Normalise and
          // check each one on its own rather than trusting the source.
          const { html, changes: tfixes } = normalizeDocument(
            ensureEnhanceCss(
              reassembleTranslatedHtml(
                doc,
                lang,
                results.map((r) => r.text),
              ),
            ),
          );
          if (tfixes.length) {
            console.info("[sermorizer] normalised translation", { id, lang, changes: tfixes });
          }
          const tproblems = findStructuralProblems(html);
          if (tproblems.length) {
            console.warn("[sermorizer] translated document has structural problems", {
              id,
              lang,
              problems: tproblems,
            });
          }
          // Atomic merge — won't clobber a sibling-language translation that
          // finishes around the same time.
          await mergeSummaryDocServer(id, lang, html);
          await sendPushToAll({
            title: "Sermorizer",
            body: `Your ${lang === "en" ? "English" : "Chinese"} translation is ready.`,
          });
        } catch (e) {
          console.error("[sermorizer] translate failed", {
            id,
            lang,
            err: e instanceof Error ? e.message : String(e),
          });
          // NB: the row still holds the finished Korean doc (and any sibling
          // translation) — a translate failure must never endanger it. The
          // error status is safe to set because claimPendingSummaryServer
          // refuses to reclaim rows whose docs are non-empty.
          await markSummaryErrorServer(
            id,
            e instanceof Error ? e.message : "Translation failed.",
          );
        }
      });

      return Response.json({ id });
    }

    // Long-sermon proofread pre-phase: one Opus pass on a single transcript
    // slice, stored in proofread_parts[partIndex]. Single-pass per call keeps
    // every job comfortably inside the 300s function limit, and the client
    // fires N of these in parallel for speed.
    if (body.mode === "proofread") {
      const m = body.metadata ?? {};
      const partIndex = body.partIndex ?? 0;
      const partCount = body.partCount ?? 1;
      if (!body.transcript || body.transcript.trim().length < 10) {
        throw new Error("This proofread part is missing its transcript slice.");
      }
      if (partIndex < 0 || partCount < 1 || partIndex >= partCount) {
        throw new Error("Invalid proofread part index.");
      }

      // The first proofread part creates (or reclaims) the row; later proofread
      // parts (and the subsequent `part` HTML phase) reference it by id.
      const genToken = body.genToken;
      let id = body.id;
      if (partIndex === 0 && !id) {
        const pending = await claimPendingSummaryServer({
          title: m.title?.trim() || "Generating…",
          church: toChurchId(m.church),
          serviceDate: m.date?.trim() || undefined,
          occasion: m.occasion?.trim() || undefined,
          genToken,
        });
        id = pending.id;
      }
      if (!id) {
        throw new Error("A proofread part after the first requires the summary id.");
      }
      const rowId = id;
      const slice = body.transcript;

      after(async () => {
        try {
          // cleanTranscript is best-effort; on failure it returns `slice` so
          // we always end up storing usable text for this index.
          const { text: cleaned, usage } = await cleanTranscript(m, slice);
          await addUsageServer(rowId, usage);
          await mergeProofreadPartServer(rowId, String(partIndex), cleaned, genToken);
        } catch {
          // Fall back to the raw slice rather than fail the whole job — the
          // HTML pass can still produce a summary from the uncorrected text.
          try {
            await mergeProofreadPartServer(rowId, String(partIndex), slice, genToken);
          } catch (e) {
            console.error("[sermorizer] proofread part fallback also failed", {
              id: rowId,
              partIndex,
              err: e instanceof Error ? e.message : String(e),
            });
            await markSummaryErrorServer(
              rowId,
              e instanceof Error ? e.message : "Proofreading failed.",
              genToken,
            );
          }
        }
      });

      return Response.json({ id: rowId });
    }

    if (body.mode === "part") {
      const m = body.metadata ?? {};
      const partIndex = body.partIndex ?? 0;
      const partCount = body.partCount ?? 1;
      if (!body.transcript || body.transcript.trim().length < 10) {
        throw new Error("This part is missing its transcript slice.");
      }
      if (partIndex < 0 || partCount < 1 || partIndex >= partCount) {
        throw new Error("Invalid part index.");
      }

      // Part 0 creates (or reclaims) the row; later parts reference it by id.
      // When an id is passed (e.g. the proofread pre-phase already created the
      // row), reuse it instead of inserting a second, orphaned row.
      const genToken = body.genToken;
      let id = body.id;
      if (partIndex === 0 && !id) {
        const pending = await claimPendingSummaryServer({
          title: m.title?.trim() || "Generating…",
          church: toChurchId(m.church),
          serviceDate: m.date?.trim() || undefined,
          occasion: m.occasion?.trim() || undefined,
          genToken,
        });
        id = pending.id;
      }
      if (!id) throw new Error("A part after the first requires the summary id.");
      const rowId = id;
      const slice = body.transcript;
      // NB: the optional proofread pass is single-call only. For long sermons
      // (this `part` flow) doing two Opus passes per part can blow past the
      // 300s function limit, so we skip it here and trust the listener's
      // metadata + the per-section prompt to keep names/refs right.

      after(async () => {
        try {
          const content = buildPartUserContent({
            ...body,
            transcript: slice,
            partIndex,
            partCount,
          });
          // Cap part-mode output so a single part can never run Opus past
          // Vercel's 300s function limit. 14000 tokens ≈ 200–230s of output
          // at the model's typical rate — comfortable headroom — and each
          // part only covers a fraction of the sermon, so the cap is not
          // a real constraint on completeness.
          const { text: html, usage, stopReason } = await runAnthropic(
            partSystemPrompt(toChurchId(m.church)),
            content,
            { maxTokens: 14000 },
          );
          await addUsageServer(rowId, usage);
          // Reject a truncated part, and one missing the #sermon-body wrapper:
          // the stitcher silently drops wrapper-less parts (k>=1), so without
          // this check a whole slice of the sermon could vanish from a doc the
          // job still marks 'done'. Failing here reclaims the row on retry.
          if (
            stopReason === "max_tokens" ||
            !html.toLowerCase().includes("</html>") ||
            !/id\s*=\s*["']?sermon-body/i.test(html)
          ) {
            throw new Error("A part stopped early — please try again.");
          }
          // Atomic server-side merge — safe even if parts finish concurrently.
          // Fenced by genToken: a straggler from a reclaimed prior attempt is
          // skipped (merged === false) so it can't mix stale HTML in.
          const merged = await mergePartServer(rowId, String(partIndex), html, genToken);
          if (!merged) return;

          // If this completed the set, finalize server-side: stitch into one
          // document, set docs.ko + done, clear the now-unneeded parts, and
          // push a completion alert. Doing this on the server (not the client)
          // means a long sermon finishes even if the app was closed mid-job.
          const row = await getSummaryServer(rowId);
          const parts = row?.parts ?? {};
          let complete = true;
          for (let i = 0; i < partCount; i++) {
            if (!parts[String(i)]) {
              complete = false;
              break;
            }
          }
          if (complete && row && !row.docs?.ko) {
            try {
              const stitched = stitchPartsServer(parts, partCount);
              // Mechanical repairs BEFORE the structural check, so the check
              // reports only what code could not fix on its own.
              const { html: combined, changes, skipped } = normalizeDocument(stitched);
              if (skipped?.length) {
                console.warn("[sermorizer] stitched document too malformed to normalise", {
                  id: rowId,
                  problems: skipped,
                });
              }
              if (changes.length) {
                console.info("[sermorizer] normalised stitched document", {
                  id: rowId,
                  changes,
                });
              }
              const title =
                m.title?.trim() || extractHtmlTitle(combined) || "Untitled sermon";
              // Structural check before this document is stored. Warn, never discard:
              // a readable summary with a cosmetic fault is worth far more to the
              // reader than no summary at all, and these faults are repairable after
              // the fact. Counting tags is not enough — the 2026-11-08 documents had
              // equal open/close counts and still carried an orphan </blockquote>.
              const stitchProblems = findStructuralProblems(combined);
              if (stitchProblems.length) {
                console.warn("[sermorizer] stitched document has structural problems", {
                  id: rowId,
                  problems: stitchProblems,
                });
              }
              // Compare-and-set on status='generating': when the last two
              // parts finish in the same instant, both workers reach here —
              // exactly one wins, so the stitch is stored once and only one
              // completion push goes out.
              const won = await finalizeSummaryIfGeneratingServer(
                rowId,
                {
                  docs: { ko: combined },
                  title,
                  status: "done",
                  error: null,
                  parts: {},
                },
                genToken,
              );
              if (won) {
                await sendPushToAll({
                  title: "Sermorizer",
                  body: "Your sermon summary is ready.",
                });
                // Last gap closed in code rather than left to the prompt: for a
                // SPLIT sermon the at-a-glance list is assembled here, from the
                // parts' `data-takeaway` attributes — and when the parts supply
                // none it falls back to the section headings, which the tab bar
                // already shows. Only a model can write a takeaway, so ask for
                // exactly that, in one small call.
                //
                // Deliberately AFTER the document is stored and the push sent.
                // This runs inside the same function as the last part, already
                // close to maxDuration=300; if it overran BEFORE the finalize,
                // the row would be stranded at 'generating' — the exact failure
                // this service was bitten by. Running it after means the worst
                // case is a summary that still lists headings, never a lost one.
                await repairHeadingEchoSummary(rowId, combined, toChurchId(m.church));
              }
            } catch (stitchErr) {
              // Leave parts in place and status 'generating' so the client can
              // still stitch as a fallback (its waitForRow accepts all-parts-
              // present). Log it so a genuinely stuck row is diagnosable rather
              // than silently swallowed.
              console.error("[sermorizer] server stitch failed; leaving parts for client", {
                id: rowId,
                partCount,
                err: stitchErr instanceof Error ? stitchErr.message : String(stitchErr),
              });
            }
          }
        } catch (e) {
          console.error("[sermorizer] part failed", {
            id: rowId,
            partIndex,
            partCount,
            err: e instanceof Error ? e.message : String(e),
          });
          await markSummaryErrorServer(
            rowId,
            e instanceof Error ? e.message : "A part failed to generate.",
            genToken,
          );
        }
      });

      return Response.json({ id: rowId });
    }

    // mode: generate
    const m = body.metadata ?? {};
    if (!body.transcript || body.transcript.trim().length < 20) {
      throw new Error("A sermon transcript (.txt) is required.");
    }

    const rawTranscript = body.transcript;
    // The optional proofread pass adds a SECOND sequential Opus pass to the
    // same 300s function. Both passes only fit when the transcript is short:
    // ~6000 chars proofreads in ~130s, leaving ~170s for the summary itself.
    // Longer transcripts silently skip the proofread (the summary prompt
    // already corrects mishearings charitably) rather than risk the function
    // being killed mid-generation and the row sticking at 'generating'.
    const PROOFREAD_MAX_CHARS = 6000;
    const proofreadRequested = body.proofread !== false;
    const proofread = proofreadRequested && rawTranscript.length <= PROOFREAD_MAX_CHARS;
    if (proofreadRequested && !proofread) {
      console.warn("[sermorizer] proofread skipped: transcript too long for two passes", {
        chars: rawTranscript.length,
      });
    }

    // Create the pending row first so the client gets an id to poll immediately
    // — reclaiming a failed earlier attempt for the same sermon instead of
    // leaving a duplicate behind on every retry.
    const genToken = body.genToken;
    const pending = await claimPendingSummaryServer({
      title: m.title?.trim() || "Generating…",
      church: toChurchId(m.church),
      serviceDate: m.date?.trim() || undefined,
      occasion: m.occasion?.trim() || undefined,
      genToken,
    });

    after(async () => {
      try {
        // Optional: proofread the transcript before summarizing.
        let transcript = rawTranscript;
        if (proofread) {
          const cleaned = await cleanTranscript(m, rawTranscript);
          transcript = cleaned.text;
          await addUsageServer(pending.id, cleaned.usage);
        }
        const content = buildGenerationUserContent({ ...body, transcript });
        const { text: raw, usage, stopReason } = await runAnthropic(
          generationSystemPrompt(toChurchId(m.church)),
          content,
        );
        await addUsageServer(pending.id, usage);
        if (stopReason === "max_tokens" || !raw.toLowerCase().includes("</html>")) {
          throw new Error("Generation stopped early — please try again.");
        }
        const { html, changes: fixes, skipped: unsafe } = normalizeDocument(
          ensureEnhanceCss(raw),
        );
        if (unsafe?.length) {
          console.warn("[sermorizer] generated document too malformed to normalise", {
            id: pending.id,
            problems: unsafe,
          });
        }
        if (fixes.length) {
          console.info("[sermorizer] normalised generated document", {
            id: pending.id,
            changes: fixes,
          });
        }
        const title = m.title?.trim() || extractHtmlTitle(html) || "Untitled sermon";
        // Structural check before this document is stored. Warn, never discard:
        // a readable summary with a cosmetic fault is worth far more to the
        // reader than no summary at all, and these faults are repairable after
        // the fact. Counting tags is not enough — the 2026-11-08 documents had
        // equal open/close counts and still carried an orphan </blockquote>.
        const problems = findStructuralProblems(html);
        if (problems.length) {
          console.warn("[sermorizer] generated document has structural problems", {
            id: pending.id,
            problems,
          });
        }
        // Fenced finalize: only publish if this attempt still owns the row and
        // it's still 'generating'. A retry that reclaimed the row (new token)
        // means this straggler shouldn't overwrite the fresh attempt.
        const won = await finalizeSummaryIfGeneratingServer(
          pending.id,
          { docs: { ko: html }, title, status: "done", error: null, parts: {} },
          genToken,
        );
        if (won) {
          await sendPushToAll({
            title: "Sermorizer",
            body: "Your sermon summary is ready.",
          });
        }
      } catch (e) {
        console.error("[sermorizer] generate failed", {
          id: pending.id,
          err: e instanceof Error ? e.message : String(e),
        });
        await markSummaryErrorServer(
          pending.id,
          e instanceof Error ? e.message : "Generation failed.",
          genToken,
        );
      }
    });

    return Response.json({ id: pending.id });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Invalid request." },
      { status: 400 },
    );
  }
}
