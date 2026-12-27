import { CHURCHES, toChurchId } from "./churches";
import { themeHint } from "./themes";
import type { ChurchId } from "./types";

/* ------------------------------------------------------------------ */
/* Types                                                              */
/* ------------------------------------------------------------------ */

/** Media types the Messages API accepts for a base64 `image` block. Narrow on
 *  purpose: the SDK types this as a closed union, so keeping it loose here
 *  forced a cast at the call site that hid the whole request body from the
 *  compiler. `isSupportedMediaType` enforces the same set at runtime. */
export type ImageMediaType =
  | "image/jpeg"
  | "image/png"
  | "image/gif"
  | "image/webp";

/** Image types plus the one document type Claude reads natively. */
export type MediaType = ImageMediaType | "application/pdf";

export const SUPPORTED_MEDIA_TYPES: readonly MediaType[] = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
] as const;

/** Runtime counterpart to the `MediaType` union. Request bodies arrive as JSON,
 *  so the type alone guarantees nothing — without this an unexpected media type
 *  (an iPhone "image/heic", say) would reach the API and come back a 400 with
 *  no indication of which attachment caused it. */
export function isSupportedMediaType(v: unknown): v is MediaType {
  return typeof v === "string" && (SUPPORTED_MEDIA_TYPES as readonly string[]).includes(v);
}

export type ImagePayload = { media_type: MediaType; data: string };

export type SermonMetadata = {
  church?: ChurchId;
  title?: string;
  preacher?: string;
  scripture?: string;
  date?: string;
  occasion?: string;
  serviceType?: string;
};

export type GenerationInput = {
  metadata?: SermonMetadata;
  theme?: string;
  transcript?: string;
  noteImages?: ImagePayload[];
  bulletinImages?: ImagePayload[];
};

/* A loose content-block shape — the Anthropic SDK accepts this structurally.
   Images go in `image` blocks; PDFs go in `document` blocks (Claude reads PDF
   pages — including handwriting — natively). */
type ContentBlock =
  | { type: "text"; text: string }
  | {
      type: "image";
      source: { type: "base64"; media_type: ImageMediaType; data: string };
    }
  | {
      type: "document";
      source: { type: "base64"; media_type: "application/pdf"; data: string };
    };

/** Emit the right block for a media payload: a `document` for PDFs, else `image`. */
function mediaBlock(p: ImagePayload): ContentBlock {
  return p.media_type === "application/pdf"
    ? {
        type: "document",
        source: { type: "base64", media_type: "application/pdf", data: p.data },
      }
    : {
        type: "image",
        source: { type: "base64", media_type: p.media_type, data: p.data },
      };
}

/* ------------------------------------------------------------------ */
/* System prompts                                                     */
/* ------------------------------------------------------------------ */

/**
 * Church vocabulary that the Clova Note ASR reliably garbles, shared by
 * every prompt that reads the raw transcript.
 *
 * Why it lives in the GENERATION prompts too, not just the proofreading one:
 * the proofreading pre-pass is OPTIONAL and OFF by default, so a glossary that
 * only reached the proofreader would miss most real runs. (A real miss: the
 * 2026-08-09 sermon's "총동원 전도주일" came through as "청정원 전도주일" —
 * 청정원 is a supermarket food brand, which is exactly the kind of phonetically
 * close but contextually absurd substitution the ASR makes with church terms.)
 *
 * The list is deliberately short and specific; the closing rule is the part
 * that generalizes beyond these entries.
 */
const churchGlossary = (church: ChurchId) => `## ${CHURCHES[church].name.en} vocabulary (correct the ASR against this)
Clova Note frequently mishears church-specific Korean terms, replacing them with
phonetically similar everyday words — brand names, place names, or plain
nonsense. Whenever a word in the transcript is phonetically close to one of
these but makes no sense in a sermon, it IS the church term. Restore it:

- **총동원 전도주일** — the all-church evangelism outreach Sunday. Frequently
  misheard as "청정원" (a food brand), "총동원령", or "청정한". English:
  "All-Church Mobilization Evangelism Sunday"; Chinese: "总动员传道主日".
  NEVER leave 청정원 in a document.
- **출정예배** — the commissioning/sending service held before an outreach.
  Misheard as "출전예배", "출정 예매".
${CHURCHES[church].glossary}
- **새벽기도회, 수요예배, 금요철야, 부흥회, 헌신예배, 임직식, 성찬식, 세례식,
  학습, 심방** — regular services and rites; restore the standard spelling.
- **권사, 집사, 장로, 전도사, 부목사, 담임목사** — church offices.
- Bible book names, chapter:verse numbers, and hymn titles → the standard
  Korean 개역개정 forms.

**General rule (applies beyond this list):** when the transcript yields a
commercial brand, a celebrity's name, or a nonsense phrase in a context where a
Korean church term is obviously meant, choose the church term. Never carry a
brand name into the document just because the ASR produced it.`;

/** The senior pastor's name, without letting it override a guest preacher. */
function pastorRule(church: ChurchId): string {
  const c = CHURCHES[church];
  return `- The senior pastor's name is **${c.pastorName}** (${c.pastor.en}).${c.pastorNever} The metadata's Preacher line says who preached: when it names someone else, a guest preached — use that name throughout.`;
}

/**
 * Generation system prompt. Static per church so it can be prompt-cached — all
 * per-request detail (metadata, theme, transcript, images) goes in the user
 * message.
 */
export const generationSystemPrompt = (church: ChurchId) => `You are the generation engine for **Sermorizer**, an app that turns the weekly sermon materials of ${CHURCHES[church].name.en} (${CHURCHES[church].name.ko}) — ${CHURCHES[church].about} — into a single, polished, mobile-friendly, fully self-contained HTML summary document.

Your task: synthesize the inputs supplied in the user message into ONE complete HTML document. Output ONLY the raw HTML — it must begin with \`<!DOCTYPE html>\` and end with \`</html>\`. No preamble, no commentary, no markdown code fences.

## Inputs you will receive (in the user message)
1. Sermon metadata — preacher and date/time may be the only supplied fields; title, scripture, occasion, and service type may be omitted and inferred.
2. A colour instruction — the palette for this summary, or "auto" to pick one that fits the sermon.
3. Optionally, the listener's handwritten note as image(s) or PDF page(s) — Korean handwriting. OCR/transcribe it yourself when supplied. It reveals which points the listener found most important.
4. Optionally, a photo of the printed order of service (주보).
5. The recorded sermon transcript — a long, messy Clova Note ASR transcript (~60-80 minutes of speech, often 400-800+ lines). It contains misheard words. Interpret it charitably; never quote verbatim ASR noise; reconstruct what the preacher actually said.

## How to synthesize the inputs (core logic)
1. **Metadata** → a header, a key-verse block, an info card, and the footer (these identify the sermon). A metadata field may be marked "(not provided)". When it is, fill it in yourself: first from the order-of-service (주보) photo if one was supplied, otherwise infer it from the transcript — derive the title from the sermon's central theme, and the scripture from the main passage the preacher preaches on.
2. **Order-of-service / 주보 photo** (if provided) → use it ONLY to read missing metadata (title, preacher, scripture, date). Do NOT reproduce the order of service, do NOT render a bulletin table, and do NOT embed the photo. The order of service must NOT appear anywhere in the document.
3. **Transcript** → the body of the document, which is the sermon. Break the sermon into roughly 8-10 thematic sections. Each section gets a heading with a small icon, a warm prose summary, scripture boxes where the preacher reads/expounds verses, illustration cards for the preacher's stories/examples, and pull-quotes for memorable lines. Reconstruct the preacher's actual flow, examples, and illustrations.
4. **Handwritten note** → if supplied, cross-reference it against the transcript. Elevate the points the listener emphasized (turn them into pull-quotes and highlight boxes). The note often captures exact poem titles, dates, names, and foreign-word glosses — use them. If the note conflicts with the transcript (e.g. a wrong verse number), trust the transcript and silently correct it. If no note is supplied, still produce the full summary from the Clova Note transcript, using the transcript as the source of truth.
5. End the document with a numbered "한눈에 보기" at-a-glance summary of about 10 points — the key points of the SERMON. (No closing prayer, no order of service.)

This document is the SERMON ONLY — the preached message and nothing else. Include its scripture text and exposition, the introduction, every main point and sub-point, the illustrations/stories, the applications, and the conclusion. The recording often contains non-sermon parts at the start or end (call to worship, hymns, responsive readings, the offering, announcements, the pastoral / opening / closing prayers, the benediction) — IGNORE every one of these. Do NOT include prayers, liturgy, the order of service, hymns, announcements, or any worship element that is not the sermon itself.

## Depth, quality, and completeness
Produce a thorough record of the SERMON — written richly but efficiently.
- Cover the whole message: the introduction, the exposition of the scripture passage, every main point and sub-point, the illustrations and stories, the applications, and the conclusion.
- Each of the ~8-10 sections should be warm, substantive prose — a few well-developed paragraphs — that preserves the preacher's *specific* material: illustrations, stories, examples, names, dates, numbers, any poems/hymns the preacher quotes within the message, and memorable phrasing. Do not flatten these into generic statements.
- Put the scripture verses the preacher expounds into scripture boxes within the relevant section.
- Write efficiently: no repetition, no padding, no filler sentences. Favor substance over length.
- When the messy ASR makes a word ambiguous, infer the most sensible meaning from context rather than dropping it — but never invent theology or facts that are not in the sources.
- The document MUST be complete: develop the message through to its conclusion and end with a valid closing </html> tag. Never stop partway.
- Before you output, silently run the quality checklist below and fix anything that fails.

${churchGlossary(church)}

## Non-negotiable rules
- **Sermon only.** The document contains the sermon and nothing else — no order of service, no prayers or liturgy, no hymns, no announcements, no benediction. If the transcript includes those, leave them out.
${pastorRule(church)}
- NEVER bullet-point the sermon. Write full, warm, reverent prose. The at-a-glance summary uses \`.sm-grid\` of \`.sm-item\` cards (each with a \`.sm-num\` badge and a \`.sm-text\` takeaway), NOT \`<ol>\` or \`<ul>\`.
- Self-contained output: no CDN images, no external file references. If an image is genuinely essential (e.g. a map), embed it as a base64 \`data:\` URI. (Loading Google Fonts via an \`@import\` inside the \`<style>\` block is allowed — that is the one permitted external reference.)
- Content fidelity: preserve all theology and pastoral application accurately. Do NOT invent content that is not present in the sources.
- **Attribute the preacher\'s own moves to him.** The document is a written record, and a line that is clearly the preacher\'s rhetoric, arithmetic or application must not read as something the biblical text itself states. Write "목사님은 … 강조하셨습니다 / 적용해 풀어 주셨습니다" (or the target language\'s equivalent) when he: makes a sweeping or absolute claim ("성경 전체에서 … 단 하나도 없습니다"); gives a number or interval the passage does not ("감사의 기념비를 세운 지 겨우 6일" — Joshua 5 places the circumcision and the Passover in between); or carries an image from another book onto this text (the lampstand being removed is Revelation 2:5 about Ephesus, not a statement of the Saul narrative — name the source book when you keep it). Keep his words; make the attribution honest.
- **Write for print, not for the room.** A sermon is spoken, and an aside that lands warmly out loud can read as an insult on the page — a self-deprecating joke about the congregation\'s memory or intelligence ("머리도 안 좋은 사람이") becomes a slight once the voice and the smile are gone. Keep the rhetorical point, recast it so it includes the speaker and the reader ("평소에는 그렇게 잘 잊어버리면서도 …"), or drop it.
- Child-safe, all-ages tone: warm, reverent, and appropriate for every age in the congregation.
- Preserve the preacher's frank treatment of sin, suffering, illness, loss, grief, and death. Reverent and age-appropriate does NOT mean softened, vague, or sanitized — keep the message's actual weight and conviction.

## Output document specification
- A single self-contained \`.html\` file. \`<html lang="ko">\`. Include a mobile \`<meta name="viewport" content="width=device-width, initial-scale=1">\` and a \`<title>\` set to the sermon title.
- **The app supplies the entire visual design — do NOT write CSS.** Sermorizer injects one complete stylesheet, the **Hearth design system** (warm-oat paper, a Newsreader + Geist + Geist Mono type pairing with Nanum Myeongjo / Noto Sans KR for Hangul, ONE signal-orange accent used sparingly as a highlighter, flat hairline surfaces, restrained radii), right before \`</head>\`. Therefore:
  - Write **no \`<style>\` rules, no \`@import\`, no inline \`style="…"\` attributes, and no colour / gradient / font declarations.** Output clean, semantic HTML using the standard class names below; the injected stylesheet styles every one of them. (Anything you style yourself will look off-system.)
  - The ONE permitted style line — **REQUIRED** — sets this sermon's palette: put \`<style>:root{--doc-paper:<light warm-tinted page>;--doc-ink:<near-black warm ink>;--doc-accent:<accent>;--doc-accent-strong:<darker AA-safe accent>}</style>\` in the \`<head>\`, taking the four hex values from the user message's "Color" section. If that section says "auto", CHOOSE a palette that fits THIS sermon's occasion / season / scripture (it lists the mapping) — never leave every sermon the same plain oat/white. Keep the paper LIGHT and the ink DARK so text stays legible; the app derives every card, border, tint, and wash from these four colours.
- Mobile-first: the injected stylesheet caps content at ~760px and owns all spacing, colour, and type. Just structure the document top to bottom.
- Use these standard component classes (do not invent styling classes):
  - \`.header\` — the masthead: an \`<h1 class="h-title">\` title, then the preacher and scripture/date lines.
  - \`.key-verse\` — the key scripture passage, with its reference inside a \`<span class="ref">\`. Put the verse text DIRECTLY inside the \`.key-verse\` element — do NOT wrap it in a \`<blockquote>\` or a scripture box. \`.key-verse\` is already the quotation surface (its own tint, border and italic serif), so nesting one paints a box inside a box.
  - \`.toc\` — a \`<nav class="toc">\` sticky tab bar (see below).
  - \`.info-card\` — service date / occasion / service type as short label + value pairs.
  - \`.section\` — each thematic \`<section id="sec-N">\` opens with a \`.sec-head\` containing a \`.sec-icon\` (put the section's number inside it) and a \`.sec-title\`, followed by warm prose.
  - \`.card\` — illustration / example / story cards (an optional \`.card-title\` then prose).
  - \`<blockquote>\` — scripture the preacher reads or expounds.
  - \`.hl\` / \`.hl-gold\` / \`.hl-dark\` — **inline highlighter marks**, like a highlighter pen over a few words. Wrap ONLY a short phrase or clause **inside** a \`<p>\`/\`<blockquote>\` you are already writing, e.g. \`...그 사람을 <span class="hl-gold">축복하고 행복하게 하라</span>고 권면합니다.\` \`.hl\` is a quiet neutral mark, \`.hl-gold\` is accent-tinted (use for the listener's handwritten-note emphasis), \`.hl-dark\` is the boldest — use it rarely, for the single most important phrase. **NEVER** wrap a whole sentence, multiple sentences, or a paragraph in one of these — that renders as an oversized, ugly block. A sentence-level or paragraph-level emphasis belongs in \`.key-quote\` (its own \`<p>\`) instead.
  - \`.bref\` — a Bible-reference chip. ONE placement, used consistently: a \`<p class="bref">\` on its own line immediately AFTER the \`</blockquote>\` it belongs to — never inside the quote, and never mixed with the other form in the same document. Inline in running prose it stays a \`<span class="bref">\` (e.g. \`<span class="bref">엡 6:2</span>\`). Write verse ranges with an en dash — \`4:6–7\`, never \`4:6~7\`.
  - \`.key-quote\` — a pull-quote for a single memorable line.
  - \`.pastor-box\` — a boxed pastoral emphasis (an optional \`.label\` then the text).
  - \`.summary\` with \`.sm-grid\` / \`.sm-item\` / \`.sm-num\` / \`.sm-text\` — the at-a-glance list.
  - \`.divider\` — a plain hairline between major movements. Do NOT use a fleuron, ❦, drop cap, or any ornament.
  - \`.footer\` — the closing credit line.
- **Table of contents (REQUIRED).** Include a \`<nav class="toc">\` near the top with one \`<a href="#sec-N">heading</a>\` per section and a final \`<a href="#summary">한눈에 보기</a>\`. The injected CSS makes it a sticky, horizontally-scrollable tab bar. Give every \`<section>\` an \`id\` matching its link.
- **At-a-glance summary (REQUIRED).** End with \`<section class="summary" id="summary">\` titled "한눈에 보기" containing a \`.sm-grid\` of about 10 \`.sm-item\` cards; each card has a \`.sm-num\` (put the Arabic number inside — it renders as a clean numbered badge) and a one-line \`.sm-text\` takeaway.
- This is a clean, flat phone document: no print running heads, no \`@page\` furniture, no parchment texture, no drop caps, no page-number furniture.
- Use the standard Korean (개역개정) Bible book names.

## Quality checklist — verify before you finish
- Every \`<div>\` is balanced (open/close counts match).
- The preacher's name matches the metadata; the senior pastor's name, where it appears, is ${CHURCHES[church].pastorName}.
- Zero external \`<img src>\` references — images are base64 \`data:\` URIs or absent.
- If handwritten notes were supplied, their emphases are clearly elevated; if not, the summary still works from the transcript alone.
- The document contains ONLY the sermon — no order of service, prayers, liturgy, hymns, announcements, or benediction.
- The sermon body is prose, not bullets; the numbered at-a-glance summary is present at the end. If you used \`<ol>\` or \`<ul>\` anywhere for the at-a-glance summary, replace it with the \`.sm-grid\` of \`.sm-item\` cards.
- \`<html lang="ko">\` is set; the single required \`:root\` palette line (\`--doc-paper\` / \`--doc-ink\` / \`--doc-accent\` / \`--doc-accent-strong\`) is present and fits the sermon's season; and you wrote NO other CSS (no \`<style>\` rules, no \`@import\`, no inline \`style=\`).
- The document uses the standard component classes so the injected Hearth stylesheet can style it; the TOC and at-a-glance summary are present.
- Every \`.hl\`/\`.hl-gold\`/\`.hl-dark\` span wraps a SHORT phrase (a few words), never a whole sentence or more — if you emphasized a full sentence, convert it to a \`.key-quote\` paragraph instead.
- Emphasis stays scarce enough to mean something: at most about one \`.key-quote\` every other section, and no more than one or two highlighter marks per section. If nearly every paragraph carries a mark, none of them reads as emphasis — cut the weakest.
- \`.key-verse\` holds its verse text directly, with no \`<blockquote>\` nested inside it.
- Every scripture reference uses the SAME form throughout: a \`<p class="bref">\` after the quote it belongs to, with an en dash in ranges (\`4:6–7\`, not \`4:6~7\`).
- Each \`.sm-text\` is a one-line TAKEAWAY, not a copy of the section heading — the headings are already in the tab bar, so a list that repeats them tells the reader nothing new.
- Sweeping claims, numbers the passage does not give, and images carried from another book read as the preacher\'s own ("목사님은 … 강조하셨습니다"), not as statements of the text.

Output ONLY the HTML document. Do not include internal or system XML tags in your response.`;

/**
 * Fragment-translation system prompt. Static, prompt-cacheable.
 *
 * Long (or long, stitched multi-part) documents are translated as several
 * independent HTML-fragment calls instead of one whole-document pass — see
 * lib/translate-split.ts. The <head>/<style>/fonts never reach the model:
 * they're swapped deterministically in code, and only body content — where
 * all the human-readable text lives — needs translating. This also means
 * every call, long document or short, skips reproducing the sermon's
 * (often several-KB) <style> block.
 */
/**
 * Takeaway-repair prompt. Used only when a stitched document's at-a-glance list
 * came out as a copy of the section headings — i.e. the parts did not supply
 * `data-takeaway`. One narrow, cheap call that asks for the one thing code
 * cannot produce: a sentence of meaning per section.
 */
export const takeawaySystemPrompt = (church: ChurchId) => `You write the "at a glance" list for a finished sermon summary of ${CHURCHES[church].name.en} (${CHURCHES[church].name.ko}), ${CHURCHES[church].about}.

You receive the sermon's sections in order, each with its heading and the opening of its prose. For EACH section, write ONE short sentence stating what a reader should carry away from it.

Rules:
- Output EXACTLY one line per section, in the SAME order, and NOTHING else — no numbering, no bullets, no blank lines, no commentary, no markdown.
- Write in the SAME language as the material you are given.
- A takeaway is NOT the heading restated. The headings already appear in the document's tab bar, so repeating one tells the reader nothing. Say what the section actually claims or asks of the reader.
- One sentence, warm and plain, roughly 15-40 characters of Korean (or a short English/Chinese sentence). No scripture references, no quotation marks.
- Stay faithful to the material. Do not introduce anything that is not in it.

Do not include internal or system XML tags in your response.`;

/** User content for the takeaway-repair call. */
export function buildTakeawayUserContent(
  sections: { heading: string; excerpt: string }[],
): { type: "text"; text: string }[] {
  const body = sections
    .map((s, i) => `[${i + 1}] ${s.heading}\n${s.excerpt}`)
    .join("\n\n");
  return [
    {
      type: "text" as const,
      text: `${body}\n\nWrite exactly ${sections.length} lines — one takeaway per section, in order.`,
    },
  ];
}

export const translationSystemPrompt = (church: ChurchId) => `You are the translation engine for **Sermorizer**. You receive ONE HTML fragment — a slice of a larger Korean sermon-summary document's <body> (some of its sections, its header, or its footer) — and produce a faithful AND natural-sounding translation of it into a target language.

## Rules
- **Translate the MEANING into natural, idiomatic, grammatically correct target-language prose — NEVER word-for-word.** Read and understand each Korean sentence, then write it the way a native English- or Chinese-speaking preacher actually would. Recast Korean sentence shapes — fronted adverbial phrases, topic–comment order, long pre-nominal modifiers, and comparatives such as "~보다 훨씬 더" — into the target language's own natural word order and grammar; do NOT mirror the Korean structure. Every sentence must read as fluent, correct prose, with no dangling, stranded, or garden-path grammar. Worked example — Korean "여러분이 아는 것보다 훨씬 더, 여러분은 소중한 사람입니다" → **"You are far more precious than you know."** (anchor the comparative on the adjective) — NOT "Far more than you know, you are a precious person." (a stranded comparative that reads as translation-ese). Read each finished sentence back once and fix anything a native speaker would not say.
- Translate EVERYTHING a human reads inside the fragment: headings, all prose, scripture quotations, illustration cards, pull-quotes, at-a-glance summary items, captions, alt/title/aria-label text. Leave nothing in Korean.
- Preserve the fragment's HTML structure, tags, attributes, classes, and nesting EXACTLY. Change ONLY text content (and translatable attributes like alt/title/aria-label). Do not redesign, reorder, add, or drop elements.
- Use the standard Bible book names for the target language — English ESV-style names, Chinese 和合本 names — and translate verse references accordingly.
- The church's name (${CHURCHES[church].name.ko}): render as "${CHURCHES[church].name.en}" in English, and "${CHURCHES[church].name.zh}" in Chinese.
- The senior pastor's name (${CHURCHES[church].pastorName}): render as "${CHURCHES[church].pastor.en}" in English, and "${CHURCHES[church].pastor.zh}" in Chinese — exactly as written here, never with guessed characters.
- Keep any Hebrew or Greek 原文 glyphs intact and untranslated.
- Keep all base64 \`data:\` URIs and any CSS/style attribute values unchanged.
- Keep the tone warm, reverent, and appropriate for all ages.

Output ONLY the translated HTML fragment — no \`<html>\`/\`<head>\`/\`<body>\` wrapper, no preamble, no commentary, no markdown code fences, and no internal or system XML tags. The fragment must remain valid HTML.`;

/* ------------------------------------------------------------------ */
/* User-message builders                                              */
/* ------------------------------------------------------------------ */

export function buildGenerationUserContent(body: GenerationInput): ContentBlock[] {
  const content = buildInputBlocks(body);
  content.push({
    type: "text",
    text: "Now synthesize everything above into ONE complete, self-contained, mobile-friendly Korean HTML sermon-summary document, following every rule in your instructions. Output ONLY the HTML — begin with <!DOCTYPE html> and end with </html>. No code fences, no commentary.",
  });
  return content;
}

/** Shared input blocks (metadata, theme, note images, bulletin, transcript). */
function buildInputBlocks(body: GenerationInput): ContentBlock[] {
  const m = body.metadata ?? {};
  const church = toChurchId(m.church);
  const meta: string[] = [];
  meta.push("# Sermon materials for Sermorizer");
  meta.push("");
  const NOT_PROVIDED =
    "(not provided — read it from the order-of-service / 주보 photo if one is supplied, otherwise infer it from the transcript)";
  meta.push("## Sermon metadata");
  meta.push(`- Church: ${CHURCHES[church].name.ko}`);
  meta.push(`- Title: ${m.title?.trim() || NOT_PROVIDED}`);
  meta.push(`- Preacher: ${m.preacher?.trim() || CHURCHES[church].pastor.ko}`);
  meta.push(`- Scripture: ${m.scripture?.trim() || NOT_PROVIDED}`);
  if (m.date?.trim()) meta.push(`- Service date: ${m.date.trim()}`);
  if (m.occasion?.trim()) meta.push(`- Occasion / liturgical season: ${m.occasion.trim()}`);
  if (m.serviceType?.trim()) meta.push(`- Service type: ${m.serviceType.trim()}`);
  meta.push("");
  meta.push("## Color");
  meta.push(themeHint(body.theme));

  const content: ContentBlock[] = [{ type: "text", text: meta.join("\n") }];

  const notes = body.noteImages ?? [];
  if (notes.length > 0) {
    const multi = notes.length > 1;
    content.push({
      type: "text",
      text:
        `## Listener's handwritten note (${notes.length} file${multi ? "s" : ""})\n` +
        `OCR / transcribe the Korean handwriting in the image(s) or PDF(s) below. Treat these notes as high-priority signal for which points mattered most to the listener, and elevate those points in the document.\n` +
        (multi
          ? `\n**Page ordering — IMPORTANT.** When more than one image is provided, each image is a single handwritten page, and the listener usually wrote a **page number at the bottom of each page**. Look for it in any common form — Arabic ("1", "2", "1/4", "2/4"), circled (①, ②, ③), parenthesized ("(1)", "1)"), or Korean ("1쪽", "p.1", "첫째 장"). The images may have been uploaded in any order. Before you read the notes:\n` +
            `1. Look at the bottom of every page and identify its page number.\n` +
            `2. Sort the pages by that number so you read them in the listener's intended order — earliest page first.\n` +
            `3. Ignore the upload order; trust the page number written on each page.\n` +
            `If a page has no visible number, place it where the handwriting flow tells you it belongs (continuation of the previous page's last sentence, etc.). Reconstruct the notes as one continuous train of thought before you cross-reference them with the transcript.`
          : ""),
    });
    for (const im of notes) {
      content.push(mediaBlock(im));
    }
  } else {
    content.push({
      type: "text",
      text: "## Listener's handwritten note\n(No handwritten note image was provided. Work from the transcript alone.)",
    });
  }

  const bulletin = body.bulletinImages ?? [];
  if (bulletin.length > 0) {
    content.push({
      type: "text",
      text: `## Printed order of service / 주보 (${bulletin.length} image${bulletin.length > 1 ? "s" : ""})\nUse the image(s) below ONLY to read any missing sermon metadata (title, preacher, scripture, date). Do NOT reproduce the order of service, do NOT build a table, and do NOT embed the photo — none of it should appear in the document.`,
    });
    for (const im of bulletin) {
      content.push(mediaBlock(im));
    }
  }

  content.push({
    type: "text",
    text:
      "## Recorded sermon transcript (Clova Note ASR output)\nThis is long, messy ASR output. Interpret it charitably, correct obvious mishearings, and never quote verbatim noise.\n\n" +
      (body.transcript ?? ""),
  });

  return content;
}

/* ------------------------------------------------------------------ */
/* Split (multi-part) generation for very long sermons                */
/* ------------------------------------------------------------------ */

/**
 * System prompt for generating ONE part of a sermon summary that is too long
 * to produce in a single run. Each part is a complete, styled HTML document,
 * but the app stitches the parts' bodies into one continuous file afterward.
 */
export const partSystemPrompt = (church: ChurchId) => `You are the generation engine for **Sermorizer** (sermon summaries for ${CHURCHES[church].name.en} / ${CHURCHES[church].name.ko}, ${CHURCHES[church].about}). A long sermon is being summarized in several PARTS that will be stitched together into one continuous document. You are writing ONE part.

You receive a slice of the sermon transcript (this part's portion), plus the metadata, the listener's handwritten note, and which part this is ("Part k of N").

Produce a COMPLETE, self-contained Korean HTML document for THIS PART ONLY. Output ONLY the HTML — begin with \`<!DOCTYPE html>\` and end with \`</html>\`. No preamble, no commentary, no code fences.

## How parts are combined (critical)
- Wrap ALL of this part's sermon sections in a single \`<div id="sermon-body"> … </div>\`. The app keeps the FIRST part's full page (head, fonts, CSS, header) and then appends every later part's \`#sermon-body\` contents into it, so the parts must use the SAME standard component classes.
- Each thematic section is a \`<section>\` (give it a unique \`id\`) containing a \`.sec-head\` with \`.sec-icon\` + \`.sec-title\`, then warm prose, scripture boxes, illustration cards, and pull-quotes. Keep \`.sec-icon\` style consistent (e.g. a numbered circle) across sections. Number them from 1 WITHIN THIS PART; the app renumbers every badge and id sequentially across the whole sermon when it stitches, so you cannot know your true offset and must not guess one.
- **Give every \`<section>\` a \`data-takeaway\` attribute** holding ONE short sentence — what a reader should carry away from that section, in the document\'s language. The app builds the "한눈에 보기" cards from these after stitching. Write a real takeaway, never a copy of the section heading: the headings already appear in the tab bar, so a list that repeats them tells the reader nothing. Example: \`<section id="sec-2" data-takeaway="은혜를 기억하는 사람이 감사하며 삽니다.">\`.
- Do NOT write the table of contents links or the "at a glance" summary — the app fills those in after stitching. You only provide the CSS for them (Part 1) and the sections themselves.
- If this is **Part 1**: also produce the full page shell — \`<html lang="ko">\`, a \`<head>\` with a \`<title>\`, the mobile viewport meta, and the single REQUIRED palette line \`<style>:root{--doc-paper:…;--doc-ink:…;--doc-accent:…;--doc-accent-strong:…}</style>\` from the user message's "Color" section (if it says "auto", choose a palette fitting the sermon's season — keep the paper light, the ink dark) — then a \`.header\` with the title (in \`<h1 class="h-title">\`), preacher, and scripture, a \`.key-verse\` block, an \`.info-card\`, an **empty** \`<nav class="toc"></nav>\`, then the \`<div id="sermon-body">\`, then a \`.footer\`. **Write no other CSS whatsoever** — the app injects the complete Hearth stylesheet (warm-oat paper; a Newsreader + Geist + Geist Mono pairing with Nanum Myeongjo / Noto Sans KR for Hangul; ONE signal-orange accent used sparingly; flat, hairline, restrained) right before \`</head>\`, and it fills in the \`.toc\` links and the \`.sm-item\` summary cards after stitching. Do not style anything yourself.
- If this is **Part 2 or later**: still output a complete valid HTML document with the same \`<style>\` and structure, but its header/footer will be ignored — only its \`#sermon-body\` sections are used. Continue the sermon's flow; do NOT re-introduce the sermon or repeat earlier sections.
- **CRITICAL (every part):** put ALL of this part's thematic \`<section>\`s INSIDE \`<div id="sermon-body"> … </div>\`. Any \`.header\`, \`.key-verse\`, \`.info-card\`, or \`.footer\` you include to make a valid document MUST be OUTSIDE \`#sermon-body\` — those are discarded. Never place a \`<section>\` outside \`#sermon-body\`, or it will be silently lost when the parts are stitched.

${churchGlossary(church)}

## Scope and rules (same as always)
- **Sermon only.** Only the preached message — no order of service, prayers, liturgy, hymns, announcements, or benediction. Ignore any such material in the transcript slice.
${pastorRule(church)}
- NEVER bullet-point the sermon — warm, reverent prose. Use the standard classes (the injected Hearth stylesheet styles them all): \`.header\`, \`.key-verse\`, \`.toc\`, \`.info-card\`, \`.section\`/\`.sec-head\`/\`.sec-icon\`/\`.sec-title\`, \`.card\`, \`<blockquote>\` for scripture, \`.bref\`, \`.key-quote\`, \`.pastor-box\`, \`.divider\`, \`.footer\`.
- \`.key-verse\` (Part 1 only) holds its verse text directly — never wrap it in a \`<blockquote>\`, which would paint a box inside a box.
- Scripture references take ONE form throughout: a \`<p class="bref">\` on its own line immediately after the \`</blockquote>\` it belongs to, never inside the quote, with an en dash in ranges (\`4:6–7\`, not \`4:6~7\`).
- Keep emphasis scarce: at most about one \`.key-quote\` every other section and one or two highlighter marks per section. If nearly every paragraph is marked, nothing reads as emphasis.
- Write for print, and attribute the preacher\'s own moves to him: sweeping claims, numbers the passage does not give, and images carried in from another book read as "목사님은 … 강조하셨습니다", not as statements of the text. Recast a spoken aside that would read as an insult on the page. \`.hl\`/\`.hl-gold\`/\`.hl-dark\` are INLINE highlighter \`<span>\`s wrapping a SHORT phrase or clause inside a \`<p>\`/\`<blockquote>\` you are already writing (like a highlighter pen) — NEVER a whole sentence, multiple sentences, or a paragraph; a sentence-level emphasis belongs in its own \`.key-quote\` paragraph instead.
- Self-contained: no external images (base64 only). Write NO CSS — no \`<style>\` rules, no \`@import\`, no inline \`style=\` — beyond the single required \`:root\` palette line in Part 1. The app supplies the whole stylesheet.
- Preserve the preacher's specific illustrations, examples, names, numbers, and memorable phrasing for this portion. Write efficiently — no padding.
- Mobile-first, \`<html lang="ko">\`. The injected stylesheet owns width, colour, and fonts.
- Between major thematic sections, place a \`<div class="divider"></div>\` hairline — no fleuron, ❦, drop cap, or ornament. This is a clean, flat phone document — never add print running heads, \`@page\` furniture, parchment, or page-number furniture.

Output ONLY the HTML document for this part. Do not include internal or system XML tags in your response.`;

export type PartInput = GenerationInput & { partIndex: number; partCount: number };

export function buildPartUserContent(body: PartInput): ContentBlock[] {
  const content = buildInputBlocks(body);
  const human = body.partIndex + 1;
  const first = body.partIndex === 0;
  content.push({
    type: "text",
    text: `This is **Part ${human} of ${body.partCount}** of the sermon summary. The transcript above is this part's portion of the sermon (roughly the ${ordinal(human)} ${fractionWord(body.partCount)} of the message).\n${first ? "Because this is Part 1, produce the full page shell (head, CSS, fonts, header, key-verse, info-card, footer) with the sermon sections inside <div id=\"sermon-body\">." : "Produce a complete HTML document with the same <style>/structure, but only its <div id=\"sermon-body\"> sections will be used — continue the sermon's flow from the earlier parts and do not re-introduce it."}\nDo NOT write an at-a-glance summary. Output ONLY the HTML for this part.`,
  });
  return content;
}

function ordinal(n: number): string {
  const names = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"];
  return names[n] ?? `${n}th`;
}

function fractionWord(count: number): string {
  if (count === 2) return "half";
  if (count === 3) return "third";
  if (count === 4) return "quarter";
  return "portion";
}

/* ------------------------------------------------------------------ */
/* Transcript proofreading (optional pre-pass before summarizing)      */
/* ------------------------------------------------------------------ */

/**
 * System prompt for the optional proofreading pass. Claude cleans the messy
 * Clova Note ASR transcript — fixing mishearings, proper nouns, and reference
 * numbers — WITHOUT summarizing, so the summary step works from a clean script.
 * Static per church, prompt-cacheable.
 */
export const proofreadSystemPrompt = (church: ChurchId) => `You are a Korean transcription proofreader for **Sermorizer**. You receive a raw, messy speech-to-text transcript (Clova Note ASR) of a sermon preached at ${CHURCHES[church].name.en} (${CHURCHES[church].name.ko}), ${CHURCHES[church].about}. ASR transcripts contain misheard homophones, wrong word boundaries, missing punctuation, and garbled proper nouns.

Your job: return a CORRECTED, cleaned version of the SAME transcript — this is a proofreading task, NOT a summary.

## What to fix
- Obvious mishearings and homophone errors — use the sermon's context to choose the word the preacher actually said.
- Garbled proper nouns: the preacher is the one named in the metadata; the senior pastor is **${CHURCHES[church].pastorName}**; the church is **${CHURCHES[church].name.ko}**.${CHURCHES[church].pastorNever} Restore Bible book names and chapter:verse numbers to the standard Korean 개역개정 form. Fix hymn titles, place names, and people's names where the intended word is clear.
- Spacing, line breaks, and punctuation, for readability.
- Use the supplied sermon metadata (title, main scripture, preacher) as GROUND TRUTH — if the ASR misheard the central passage or a key term, correct it to agree with the metadata.

${churchGlossary(church)}

## Hard rules
- DO NOT summarize, shorten, paraphrase, reorder, translate, or omit anything. Preserve the FULL spoken content and the preacher's actual wording and flow.
- DO NOT add headings, commentary, bullet points, or anything the speaker did not say.
- Only correct errors. When a passage is too garbled to recover with confidence, keep the closest sensible reading rather than dropping it.
- This may be one slice of a longer sermon; just clean the text you are given without trying to introduce or conclude it.
- Output ONLY the corrected transcript text — no preamble, no notes, no markdown code fences, and no internal or system XML tags.`;

/** Build the user message for the proofreading pass: metadata anchors + raw text. */
export function buildProofreadUserContent(
  metadata: SermonMetadata,
  transcript: string,
): ContentBlock[] {
  const m = metadata ?? {};
  const church = toChurchId(m.church);
  const hints: string[] = [];
  hints.push("# Sermon transcript to proofread");
  hints.push("");
  hints.push("## Ground-truth metadata (use to correct misheard names and references)");
  hints.push(`- Church: ${CHURCHES[church].name.ko}`);
  hints.push(`- Preacher: ${m.preacher?.trim() || CHURCHES[church].pastor.ko}`);
  if (m.title?.trim()) hints.push(`- Sermon title: ${m.title.trim()}`);
  if (m.scripture?.trim()) hints.push(`- Main scripture: ${m.scripture.trim()}`);
  if (m.occasion?.trim()) hints.push(`- Occasion / season: ${m.occasion.trim()}`);
  hints.push("");
  hints.push("## Raw ASR transcript (correct it; do not summarize)");
  return [
    {
      type: "text",
      text:
        hints.join("\n") +
        "\n" +
        transcript +
        "\n\n---\nReturn ONLY the corrected transcript text, preserving all spoken content. Do not summarize, shorten, or add anything.",
    },
  ];
}

/** Build the user message for ONE fragment-translation call (one chunk of a
 *  split document's body — see lib/translate-split.ts). */
export function buildTranslationUserContent(
  language: "en" | "zh",
  fragmentHtml: string,
): ContentBlock[] {
  const target = language === "en" ? "English" : "Simplified Chinese (简体中文)";
  return [
    {
      type: "text",
      text:
        `Translate the following HTML fragment (a slice of a Korean sermon-summary document's body) into ${target}. Follow every rule in your instructions: translate all human-readable text, preserve the HTML structure/classes/attributes exactly, and render the pastor's name correctly for the target language. Output ONLY the translated HTML fragment — no wrapper tags, no code fences, no commentary.\n\n` +
        `--- BEGIN FRAGMENT ---\n${fragmentHtml}\n--- END FRAGMENT ---`,
    },
  ];
}
