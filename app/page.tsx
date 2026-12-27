"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { THEMES } from "@/lib/themes";
import {
  cloudList,
  cloudGet,
  cloudUpdate,
  cloudDelete,
  type Lang,
  type Summary,
} from "@/lib/summaries";
import { ENHANCE_LAYOUT_CSS } from "@/lib/enhance";
import { CHURCHES, CHURCH_IDS } from "@/lib/churches";
import type { ChurchId } from "@/lib/types";
import { slug, escapeHtml, downloadBlob, extractHtmlTitle } from "@/lib/util";
import { VAPID_PUBLIC_KEY } from "@/lib/push-key";
import { usageToCost, formatCost } from "@/lib/pricing";
import dynamic from "next/dynamic";
import AuthGate from "./AuthGate";
import SceneHero from "./SceneHero";
import { formatServiceDate } from "@/lib/service-date";
import {
  addTranscriptFiles,
  combineTranscripts,
  moveTranscriptFile,
  type TranscriptFile,
} from "@/lib/transcripts";
import { acceptsFile, skippedMessage, type UploadZone } from "@/lib/upload-accept";

// Lazy-load the book panel so it isn't shipped in the initial bundle.
const BookPanel = dynamic(() => import("./BookPanel"), { ssr: false, loading: () => null });

type Status = "idle" | "generating" | "translating" | "done" | "error";

type Metadata = {
  church: ChurchId;
  title: string;
  preacher: string;
  scripture: string;
  date: string;
  occasion: string;
  serviceType: string;
};

type ImagePayload = { media_type: string; data: string };

const LANG_LABEL: Record<Lang, string> = { ko: "Korean", en: "English", zh: "中文" };

/* ---- Inline icons (replace emoji glyphs; tinted via currentColor) ---- */
function IconDownload() {
  return (
    <svg
      className="ico"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}
function IconClose() {
  return (
    <svg
      className="ico"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}
/** Up/down arrow for the transcript reorder buttons; drawn like IconClose. */
function IconMove({ dir }: { dir: "up" | "down" }) {
  return (
    <svg
      className="ico"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={dir === "up" ? "m6 15 6-6 6 6" : "m6 9 6 6 6-6"} />
    </svg>
  );
}
function IconCoin() {
  return (
    <svg
      className="ico"
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v10" />
      <path d="M9 9.5c0-1.1 1.3-2 3-2s3 .9 3 2-1.3 2-3 2-3 .9-3 2 1.3 2 3 2 3-.9 3-2" />
    </svg>
  );
}
function IconCross() {
  return (
    <svg
      className="ico-lg"
      width="46"
      height="46"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 3v18" />
      <path d="M7 9h10" />
    </svg>
  );
}
/* Disclosure chevron for the four collapsible utility panels; rotated via
   CSS (.sum-chev) so it doubles as the open/close indicator. */
function IconChevron() {
  return (
    <svg
      className="ico sum-chev"
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}
function IconClock() {
  return (
    <svg
      className="ico"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15.5 14" />
    </svg>
  );
}
function IconPlus() {
  return (
    <svg
      className="ico"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}
function IconCheck() {
  return (
    <svg
      className="ico"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
function IconAlert() {
  return (
    <svg
      className="ico"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

const EMPTY_META: Metadata = {
  church: "galilee",
  title: "",
  preacher: CHURCHES.galilee.pastor.ko,
  scripture: "",
  date: "",
  occasion: "",
  serviceType: "Sunday Worship Service",
};

// Higher resolution = more accurate OCR of the Korean handwriting (a key
// quality input). Capped at 2048px / q0.85 to stay under the upload limit.
const MAX_EDGE = 2048;
const JPEG_QUALITY = 0.85;

/** Downscale an already-decoded page/photo to a base64 JPEG for the API. */
function canvasToPayload(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
): ImagePayload {
  const scale = Math.min(1, MAX_EDGE / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  ctx.drawImage(source, 0, 0, w, h);
  const out = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
  return { media_type: "image/jpeg", data: out.split(",")[1] ?? "" };
}

/** Load an image File, downscale it, and return base64 JPEG for the API. */
async function imageToBase64(file: File): Promise<ImagePayload> {
  const dataUrl: string = await new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result as string);
    fr.onerror = () => reject(new Error(`Could not read ${file.name}`));
    fr.readAsDataURL(file);
  });
  const img: HTMLImageElement = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error(`Could not decode ${file.name}`));
    i.src = dataUrl;
  });
  return canvasToPayload(img, img.width, img.height);
}

// A note PDF is rendered to one downscaled JPEG per page rather than sent as a
// raw `document` block. Sending the file itself looked simpler but did not
// actually work: a phone-scanned note PDF is routinely 5-15 MB, base64 inflates
// it by ~33%, and Vercel rejects any request body over 4.5 MB — so the upload
// failed at the platform before reaching this code, with no useful error.
// Rasterizing puts PDFs through the exact same downscale path as photos (which
// is the proven OCR path), so page count, not file size, is what matters.
const MAX_NOTE_IMAGES = 8; // must match MAX_IMAGES in app/api/generate/route.ts
const MAX_PDF_PAGES = MAX_NOTE_IMAGES;

/** Render each page of a PDF to a downscaled JPEG. Runs entirely in the
 *  browser; pdf.js is imported dynamically so it stays out of the initial
 *  bundle, and its worker is bundled same-origin to satisfy the CSP. */
async function pdfToImages(file: File): Promise<ImagePayload[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();

  const buf = await file.arrayBuffer();
  // Tear-down lives on the loading task, not the document — destroying the
  // task is what actually terminates the worker.
  const task = pdfjs.getDocument({ data: new Uint8Array(buf) });
  const doc = await task.promise;
  try {
    if (doc.numPages > MAX_PDF_PAGES) {
      throw new Error(
        `${file.name} has ${doc.numPages} pages (max ${MAX_PDF_PAGES}). Please attach a shorter PDF or the pages as photos.`,
      );
    }
    const out: ImagePayload[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      // Render at the target resolution directly — rendering at scale 1 first
      // and downscaling after would throw away detail the handwriting needs.
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({
        scale: Math.min(3, MAX_EDGE / Math.max(base.width, base.height)),
      });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas is not available in this browser.");
      // Scanned pages can carry transparency; flatten onto white so the
      // handwriting doesn't render on a black background in the JPEG.
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      page.cleanup();
      out.push(canvasToPayload(canvas, canvas.width, canvas.height));
    }
    return out;
  } finally {
    await task.destroy();
  }
}

/** Convert one note/bulletin File to API payloads. A PDF yields one payload per
 *  page; anything else yields a single downscaled image. */
async function fileToPayloads(file: File): Promise<ImagePayload[]> {
  const isPdf =
    file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  return isPdf ? pdfToImages(file) : [await imageToBase64(file)];
}

function fileName(
  parts: {
    title?: string;
    occasion?: string;
    date?: string;
    serviceDate?: string;
    createdAt?: number;
  },
  lang: Lang,
): string {
  const date =
    parts.date?.trim() ||
    // History rows are Summary objects whose service date lives in `serviceDate`
    // (not `date`); prefer it over the creation timestamp so a downloaded file
    // is named for the sermon's service date, not when the row was created.
    parts.serviceDate?.trim() ||
    (parts.createdAt ? new Date(parts.createdAt).toISOString().slice(0, 10) : "") ||
    new Date().toISOString().slice(0, 10);
  const occ = slug(parts.occasion || "", "sunday-service");
  const title = slug(parts.title || "", "sermon");
  const suffix = lang === "en" ? "-EN" : lang === "zh" ? "-中文版" : "";
  return `${date}-${occ}-${title}${suffix}.html`;
}

function formatEntryDate(e: Summary): string {
  // A stored service date may carry a time ("2026-07-19-19-30") when a second
  // service shares a Sunday; render that rather than printing it raw.
  if (e.serviceDate) return formatServiceDate(e.serviceDate);
  try {
    return new Date(e.createdAt).toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

function upsert(list: Summary[], row: Summary): Summary[] {
  return list.some((e) => e.id === row.id)
    ? list.map((e) => (e.id === row.id ? row : e))
    : [row, ...list];
}

/* ---- Completion alerts (sound / vibration / notification / tab title) ---- */

const APP_TITLE = "Sermorizer — Sermon Summary Tool";
let audioCtx: AudioContext | null = null;

/** Decode a base64url VAPID key to the bytes the Push API expects. */
function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const buffer = new ArrayBuffer(raw.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Register the service worker and subscribe to web-push so the server can
 *  notify the phone even when the app is closed. Best-effort: silently does
 *  nothing if unsupported, denied, or push isn't configured server-side. */
async function registerPush() {
  try {
    if (
      typeof navigator === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      Notification.permission !== "granted"
    ) {
      return;
    }
    await navigator.serviceWorker.register("/sw.js");
    // Wait for an ACTIVE worker before touching pushManager — register()
    // resolves while the worker is still installing, and subscribing on a
    // not-yet-active registration can reject with InvalidStateError on the
    // very first enrolment.
    const reg = await navigator.serviceWorker.ready;
    const existing = await reg.pushManager.getSubscription();
    const sub =
      existing ??
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
      }));
    const json = sub.toJSON() as {
      endpoint?: string;
      keys?: { p256dh?: string; auth?: string };
    };
    await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ subscription: json }),
    });
  } catch {
    /* push is optional — in-app alerts still fire */
  }
}

/** Create/resume the audio context during a user gesture so a chime can play later. */
function primeAlerts() {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (Ctx) {
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") void audioCtx.resume();
    }
  } catch {
    /* audio unavailable */
  }
  try {
    if ("Notification" in window && Notification.permission === "default") {
      void Notification.requestPermission().then((perm) => {
        if (perm === "granted") void registerPush();
      });
    } else if ("Notification" in window && Notification.permission === "granted") {
      void registerPush();
    }
  } catch {
    /* notifications unavailable */
  }
}

function playChime(ok: boolean) {
  if (!audioCtx) return;
  try {
    const ctx = audioCtx;
    // Android suspends the context when backgrounded; resume before scheduling
    // or the chime silently never plays on return to the foreground.
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    const notes = ok ? [880, 1174.66] : [392, 311.13];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const t = now + i * 0.18;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.42);
    });
  } catch {
    /* ignore */
  }
}

let titleRestore: (() => void) | null = null;

/** Fire every available "finished" cue. `message` is short, for the notification. */
function announce(message: string, ok: boolean) {
  playChime(ok);
  try {
    navigator.vibrate?.(ok ? [180, 90, 180] : [90, 60, 90, 60, 90]);
  } catch {
    /* vibration unsupported (e.g. iOS) */
  }
  if (typeof document !== "undefined" && document.visibilityState === "hidden") {
    try {
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("Sermorizer", { body: message, icon: "/icon-192" });
      }
    } catch {
      /* ignore */
    }
    // Remove any prior pending restorer so listeners can't stack up across
    // multiple completions while the tab stays hidden.
    if (titleRestore) titleRestore();
    // No emoji in product chrome (Hearth) — a plain word carries the status.
    document.title = `${ok ? "Done" : "Failed"} — ${message}`;
    const restore = () => {
      document.title = APP_TITLE;
      document.removeEventListener("visibilitychange", restore);
      titleRestore = null;
    };
    titleRestore = restore;
    document.addEventListener("visibilitychange", restore);
  }
}

/** Self-contained "(Ns)" ticker — owns its own 1Hz state so the parent tree
 *  doesn't re-render every second while a job runs. */
function ElapsedTimer() {
  const [s, setS] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => setS(Math.round((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(id);
  }, []);
  return <span className="elapsed">({s}s)</span>;
}

/* ---- Split generation: chunk a long transcript into multiple parts ---- */

// Above this transcript size, one generation risks exceeding the 300s server
// limit, so we split into parts of roughly this many characters each. (The
// proofreading pre-pass runs on the single-call path only — on the split
// path it's skipped so each part fits the time budget.) Conservative on
// purpose: a borderline-length sermon at the old 16000 cap could run Opus
// right up to Vercel's 300s function limit, so we split sooner.
const SPLIT_TRANSCRIPT_CHARS = 12000;
const STEP_TIMEOUT_MS = 330_000;

/** Read a non-2xx fetch Response and surface the server's `error` message if any. */
async function readErr(res: Response): Promise<string> {
  let msg = `Request failed (HTTP ${res.status}).`;
  try {
    const j = (await res.json()) as { error?: string };
    if (j?.error) msg = j.error;
  } catch {
    /* keep default */
  }
  return msg;
}

function splitTranscript(text: string, n: number): string[] {
  const lines = text.split(/\r?\n/);
  const per = Math.ceil(lines.length / n);
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const slice = lines.slice(i * per, (i + 1) * per).join("\n").trim();
    if (slice) out.push(slice);
  }
  return out.length ? out : [text];
}

/** Merge each part's #sermon-body into part 0's document → one continuous file,
 *  with a sticky tab table-of-contents and a numbered at-a-glance summary. */
function stitchParts(parts: Record<string, string>, n: number): string {
  const part0 = parts["0"];
  if (!part0) return "";
  const parser = new DOMParser();
  const base = parser.parseFromString(part0, "text/html");
  const body = base.querySelector("#sermon-body");
  if (!body) {
    throw new Error(
      'Stitching failed: part 1 is missing the <div id="sermon-body"> wrapper. Please try again.',
    );
  }

  for (let k = 1; k < n; k++) {
    const html = parts[String(k)];
    if (!html) continue;
    const d = parser.parseFromString(html, "text/html");
    const b = d.querySelector("#sermon-body");
    // Mirror lib/stitch.ts: give the seam between two parts the same divider
    // every other section boundary has.
    if (body.innerHTML.trim()) {
      body.insertAdjacentHTML("beforeend", '\n\n<div class="divider"></div>\n\n');
    }
    if (b) body.insertAdjacentHTML("beforeend", b.innerHTML);
  }

  // Renumber sections and collect the table of contents.
  const sections = Array.from(body.querySelectorAll("section"));
  const toc: { id: string; title: string; takeaway: string }[] = [];
  sections.forEach((sec, i) => {
    const id = `sec-${i + 1}`;
    sec.id = id;
    // Mirror lib/stitch.ts: renumber the visible badge, not just the id, or a
    // joined document contradicts its own TOC. Only a purely numeric badge is
    // rewritten, so ★ / emoji icons survive.
    const iconEl = sec.querySelector(".sec-icon");
    if (iconEl && /^\s*\d+\s*$/.test(iconEl.textContent ?? "")) {
      iconEl.textContent = String(i + 1);
    }
    const titleEl = sec.querySelector(".sec-title") ?? sec.querySelector("h2, h3");
    const title = (titleEl?.textContent ?? `Section ${i + 1}`).trim();
    // The at-a-glance list is assembled HERE, not by the model: the stitcher is
    // the only place that sees every part. It used to reuse the section title,
    // which made the list a verbatim echo of the tab bar — eleven headings
    // twice over, telling the reader nothing (2026-11-08 review). Prefer the
    // section's own data-takeaway, which the split-part prompt now asks for,
    // and fall back to the heading so a part that omits it still yields a card.
    const takeaway = (sec.getAttribute("data-takeaway") ?? "").trim();
    toc.push({ id, title, takeaway });
  });

  // Sticky tab bar: one link per section (tap to jump) + the summary.
  const tocEl = base.querySelector(".toc, #toc, nav.toc");
  if (tocEl && toc.length) {
    tocEl.innerHTML =
      toc.map((t) => `<a href="#${t.id}">${escapeHtml(t.title)}</a>`).join("") +
      `<a href="#summary">한눈에 보기</a>`;
  }

  // Numbered at-a-glance summary cards.
  if (toc.length) {
    const items = toc
      .map(
        (t, i) =>
          `<div class="sm-item"><div class="sm-num" aria-hidden="true">${i + 1}</div><div class="sm-text">${escapeHtml(
            t.takeaway || t.title,
          )}</div></div>`,
      )
      .join("");
    const summary = `<section class="summary" id="summary"><div class="sec-head"><span class="sec-icon">★</span><span class="sec-title">한눈에 보기</span></div><div class="sm-grid">${items}</div></section>`;
    body.insertAdjacentHTML("afterend", summary);
  }

  // Guarantee the tab-bar + summary-card layout regardless of generated CSS.
  const head = base.querySelector("head");
  if (head && !base.getElementById("sermorizer-layout")) {
    const style = base.createElement("style");
    style.id = "sermorizer-layout";
    style.textContent = ENHANCE_LAYOUT_CSS;
    head.appendChild(style);
  }

  return "<!DOCTYPE html>\n" + base.documentElement.outerHTML;
}

/** Poll a row until `predicate` is true, throwing on error/timeout. */
async function waitForRow(
  id: string,
  predicate: (r: Summary) => boolean,
  timeoutMs = STEP_TIMEOUT_MS,
): Promise<Summary> {
  const start = Date.now();
  for (;;) {
    let row: Summary | null = null;
    try {
      row = await cloudGet(id);
    } catch {
      /* transient — keep waiting */
    }
    if (row) {
      if (row.status === "error") throw new Error(row.error || "Generation failed.");
      if (predicate(row)) return row;
    }
    if (Date.now() - start > timeoutMs) {
      throw new Error("A part took longer than the server allows. Please try again.");
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
}

type Job = { id: string; kind: "generate" | "translate"; lang?: Lang };

export default function Page() {
  return (
    <AuthGate>
      <Sermorizer />
    </AuthGate>
  );
}

function Sermorizer() {
  const [meta, setMeta] = useState<Metadata>(EMPTY_META);
  const [theme, setTheme] = useState<string>("auto");
  const [noteFiles, setNoteFiles] = useState<File[]>([]);
  const [bulletinFiles, setBulletinFiles] = useState<File[]>([]);
  // One sermon may arrive as several recordings, so the transcript step takes
  // several .txt files. Everything downstream works on ONE string, so they are
  // joined here, in the order listed — see lib/transcripts.ts.
  const [transcriptFiles, setTranscriptFiles] = useState<TranscriptFile[]>([]);
  const transcript = useMemo(() => {
    const text = combineTranscripts(transcriptFiles);
    return text ? { text } : null;
  }, [transcriptFiles]);
  // Have Claude proofread the Clova Note transcript before summarizing. Off by
  // default — the Clova review + the summary step's own correction already
  // handle most ASR errors; turn it on for an unusually rough transcript.
  const [proofread, setProofread] = useState<boolean>(false);

  // Which drop zone a file is being dragged over (drives the highlight), and
  // the note shown under a zone when a drop held files that zone does not
  // take. Dropped files go through the same intake as the file picker.
  const [dragZone, setDragZone] = useState<UploadZone | null>(null);
  const [dropNote, setDropNote] = useState<{ zone: UploadZone; text: string } | null>(null);
  const onZoneDragOver = (zone: UploadZone) => (e: DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setDragZone(zone);
  };
  const onZoneDragLeave = (e: DragEvent) => {
    // dragleave also fires when the pointer moves onto the zone's own text;
    // only clear the highlight when it has really left the zone.
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragZone(null);
  };
  const onZoneDrop = (zone: UploadZone) => (e: DragEvent) => {
    e.preventDefault();
    setDragZone(null);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length === 0) return;
    setDropNote(
      (() => {
        const text = skippedMessage(
          zone,
          files.filter((f) => !acceptsFile(zone, f)).map((f) => f.name),
        );
        return text ? { zone, text } : null;
      })(),
    );
    if (zone === "transcript") void onTranscriptFiles(files);
    else addImages(zone, files);
  };

  // A file dropped anywhere OUTSIDE a drop zone would make the browser
  // navigate to it, throwing away everything typed into the form. Swallow
  // file drops on the rest of the page, and show "no drop" there.
  useEffect(() => {
    const isFileDrag = (e: globalThis.DragEvent) =>
      Array.from(e.dataTransfer?.types ?? []).includes("Files");
    const inZone = (e: globalThis.DragEvent) =>
      e.target instanceof Element && e.target.closest("label.drop") !== null;
    const onOver = (e: globalThis.DragEvent) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      if (!inZone(e) && e.dataTransfer) e.dataTransfer.dropEffect = "none";
    };
    const onDrop = (e: globalThis.DragEvent) => {
      if (isFileDrag(e)) e.preventDefault();
    };
    window.addEventListener("dragover", onOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("drop", onDrop);
    };
  }, []);

  const [status, setStatus] = useState<Status>("idle");
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [docs, setDocs] = useState<Partial<Record<Lang, string>>>({});
  const [activeLang, setActiveLang] = useState<Lang>("ko");
  const [history, setHistory] = useState<Summary[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  // List-row translations: `${entryId}:${lang}` keys currently in flight.
  const [entryTranslating, setEntryTranslating] = useState<Set<string>>(new Set());
  const entryTranslateStartsRef = useRef<Map<string, number>>(new Map());

  // Importing existing-summary HTML files into the app.
  const [importing, setImporting] = useState<boolean>(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  const busy = status === "generating" || status === "translating";
  const previewRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const jobRef = useRef<Job | null>(null);

  // Safety net: if a job never reports done/error within this window, the
  // server almost certainly hit its time limit and died without recording a
  // result. Surface it as a failure instead of spinning forever. (Server limit
  // is 300s; allow a 30s buffer.)
  const JOB_TIMEOUT_MS = 330_000;

  function revealPreview() {
    if (typeof window !== "undefined" && window.innerWidth <= 900) {
      previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function stopPolling() {
    if (pollRef.current) clearInterval(pollRef.current);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    pollRef.current = null;
    timeoutRef.current = null;
    jobRef.current = null;
  }

  // True only when `job` is still THE active job — same row AND same kind.
  // A translation reuses the generate row's id (startPolling({ id: currentId,
  // kind: "translate" })), so an id-only check would let a stale generate
  // poll stop/clobber a live translate job on the same row. Comparing kind too
  // closes that race.
  function ownsJob(job: Job): boolean {
    return jobRef.current?.id === job.id && jobRef.current?.kind === job.kind;
  }

  async function onJobTimeout(job: Job) {
    if (!ownsJob(job)) return;
    // The work may actually have completed — verify before declaring failure,
    // so a finished summary/translation is never mismarked as "error".
    try {
      const row = await cloudGet(job.id);
      // Re-check ownership AFTER the await: a concurrent pollOnce may have
      // settled this job and the user may already have started a new one (or a
      // translate reusing the same row id) — stopping polling / writing status
      // here would clobber the new job.
      if (!ownsJob(job)) return;
      // A recorded server error is NOT a timeout — surface the real message
      // and never overwrite it in the DB with a generic "timed out".
      if (row && row.status === "error") {
        stopPolling();
        if (currentIdRef.current === job.id) {
          setStatus("error");
          setStatusMsg(row.error || "It didn't finish — please try again.");
        }
        announce("It didn't finish — please try again.", false);
        setHistory((prev) => upsert(prev, row));
        return;
      }
      const haveResult =
        job.kind === "translate"
          ? Boolean(job.lang && row?.docs?.[job.lang])
          : Boolean(row?.docs?.ko);
      if (row && (row.status === "done" || haveResult)) {
        stopPolling();
        setHistory((prev) => upsert(prev, { ...row, status: "done" }));
        if (currentIdRef.current === job.id) {
          setDocs(row.docs);
          setActiveLang(
            job.kind === "translate" && job.lang
              ? job.lang
              : row.docs.ko
                ? "ko"
                : row.docs.en
                  ? "en"
                  : "zh",
          );
          setStatus("done");
          setStatusMsg(
            job.kind === "translate"
              ? "Your translation is ready."
              : "Your summary is ready and saved to the web.",
          );
        }
        announce(
          job.kind === "translate"
            ? "Your translation is ready."
            : "Your sermon summary is ready.",
          true,
        );
        if (row.status !== "done") {
          cloudUpdate(job.id, { status: "done", error: null }).catch(() => {});
        }
        return;
      }
    } catch {
      /* fall through to the genuine-timeout path */
    }

    if (!ownsJob(job)) return;
    stopPolling();
    if (currentIdRef.current === job.id) {
      setStatus("error");
      setStatusMsg(
        "This took longer than the server allows (~5 min) and was stopped. The sermon may be very long — please try again.",
      );
    }
    announce("It didn't finish in time — please try again.", false);
    setHistory((prev) =>
      prev.map((e) =>
        e.id === job.id ? { ...e, status: "error", error: "Timed out." } : e,
      ),
    );
    cloudUpdate(job.id, {
      status: "error",
      error: "Timed out — generation exceeded the server time limit.",
    }).catch(() => {});
  }

  async function pollOnce(job: Job) {
    let row: Summary | null;
    try {
      row = await cloudGet(job.id);
    } catch {
      return; // transient network error — keep polling
    }
    // Re-check ownership AFTER the await: if a newer job replaced this one
    // while the fetch was in flight, stopPolling() here would kill the NEW
    // job's interval and timeout. Compares kind too (translate reuses the id).
    if (!ownsJob(job)) return;
    if (!row) return;
    setHistory((prev) => upsert(prev, row!));

    if (row.status === "done") {
      stopPolling();
      // Only swap the preview if this job is still the one being viewed.
      if (currentIdRef.current === job.id) {
        setDocs(row.docs);
        setActiveLang(
          job.kind === "translate" && job.lang
            ? job.lang
            : row.docs.ko
              ? "ko"
              : row.docs.en
                ? "en"
                : "zh",
        );
        setStatus("done");
        setStatusMsg(
          job.kind === "translate"
            ? "Your translation is ready."
            : "Your summary is ready and saved to the web.",
        );
      }
      announce(
        job.kind === "translate"
          ? "Your translation is ready."
          : "Your sermon summary is ready.",
        true,
      );
    } else if (row.status === "error") {
      stopPolling();
      if (currentIdRef.current === job.id) {
        setStatus("error");
        setStatusMsg(row.error || "It didn't finish — please try again.");
      }
      announce("It didn't finish — please try again.", false);
    }
  }

  function startPolling(job: Job) {
    stopPolling();
    jobRef.current = job;
    pollRef.current = setInterval(() => void pollOnce(job), 3000);
    timeoutRef.current = setTimeout(() => void onJobTimeout(job), JOB_TIMEOUT_MS);
    void pollOnce(job);
  }

  // Keep a ref of currentId so the polling closure always sees the latest value.
  const currentIdRef = useRef<string | null>(null);
  useEffect(() => {
    currentIdRef.current = currentId;
  }, [currentId]);

  // Load saved summaries on mount; resume polling anything still in progress.
  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      let list: Summary[] = [];
      try {
        list = await cloudList();
      } catch {
        /* keep empty list on cloud-unreachable */
      }
      if (cancelled) return;
      setHistory(list);
      const pending = list.find(
        (e) => e.status === "generating" || e.status === "translating",
      );
      if (pending) {
        openChurch(pending.church);
        setCurrentId(pending.id);
        currentIdRef.current = pending.id;
        setStatus(pending.status === "translating" ? "translating" : "generating");
        setStatusMsg("Picking up a summary that was still being generated…");
        startPolling({
          id: pending.id,
          kind: pending.status === "translating" ? "translate" : "generate",
        });
      }
      // Resume any OTHER in-flight list-row translations (the app was closed
      // mid-translate). We don't know which language each was, so we watch the
      // missing one(s); the polling effect also settles on status done/error.
      const resumed = new Set<string>();
      for (const e of list) {
        if (e.id === pending?.id) continue;
        if (e.status !== "translating") continue;
        if (!e.docs?.ko) continue;
        const missing = (["en", "zh"] as const).find((l) => !e.docs?.[l]);
        if (missing) {
          const key = `${e.id}:${missing}`;
          resumed.add(key);
          entryTranslateStartsRef.current.set(key, Date.now());
        }
      }
      if (resumed.size) setEntryTranslating((prev) => new Set([...prev, ...resumed]));
    };
    void init();
    return () => {
      cancelled = true;
      stopPolling();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When the app returns to the foreground, poll immediately for a fast catch-up.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible" && jobRef.current) {
        void pollOnce(jobRef.current);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // If notification permission is already granted, register for web-push as
  // soon as the app opens — subscribing doesn't need a user gesture once
  // permission is granted, so the phone is ready for completion alerts
  // without first tapping Generate.
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      void registerPush();
    }
  }, []);

  // Poll any list-row translations the user kicked off until each one is
  // done, fails, or trips the per-job timeout. Runs alongside the main
  // jobRef pipeline so the preview panel keeps working independently.
  useEffect(() => {
    if (entryTranslating.size === 0) return;
    let cancelled = false;
    let ticking = false;
    const interval = setInterval(async () => {
      if (cancelled) return;
      // Re-entrancy guard: a slow tick (several awaited cloudGets) can still be
      // running when the next interval fires. Overlapping iterations would fire
      // duplicate completion chimes and could re-add a just-deleted row. Skip
      // this tick if the previous one hasn't finished.
      if (ticking) return;
      ticking = true;
      try {
      for (const key of Array.from(entryTranslating)) {
        const [id, langStr] = key.split(":");
        const lang = langStr as Lang;
        const started = entryTranslateStartsRef.current.get(key) ?? Date.now();
        if (Date.now() - started > STEP_TIMEOUT_MS) {
          entryTranslateStartsRef.current.delete(key);
          setEntryTranslating((prev) => {
            const n = new Set(prev);
            n.delete(key);
            return n;
          });
          announce(
            `${lang === "en" ? "English" : "Chinese"} translation took too long — please try again.`,
            false,
          );
          continue;
        }
        try {
          const row = await cloudGet(id);
          if (!row) continue;
          const clear = () => {
            entryTranslateStartsRef.current.delete(key);
            setEntryTranslating((prev) => {
              const n = new Set(prev);
              n.delete(key);
              return n;
            });
          };
          // Settle on the watched language arriving, OR the row reaching a
          // terminal state (covers a resumed translation whose language we
          // had to guess).
          if (row.docs?.[lang] || row.status === "done") {
            clear();
            setHistory((prev) => upsert(prev, row));
            announce(
              `Your ${lang === "en" ? "English" : "Chinese"} translation is ready.`,
              true,
            );
          } else if (row.status === "error") {
            clear();
            announce(
              `${lang === "en" ? "English" : "Chinese"} translation didn't finish — please try again.`,
              false,
            );
          }
        } catch {
          /* transient network error — keep polling */
        }
      }
      } finally {
        ticking = false;
      }
    }, 3000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [entryTranslating]);


  /** Open a church's folder. New sermons, imports and books follow it. The
   *  preacher switches too, unless a guest's name was typed in. */
  function openChurch(church: ChurchId) {
    setMeta((m) => ({
      ...m,
      church,
      preacher:
        !m.preacher.trim() || m.preacher === CHURCHES[m.church].pastor.ko
          ? CHURCHES[church].pastor.ko
          : m.preacher,
    }));
  }

  async function moveEntry(id: string, church: ChurchId) {
    try {
      await cloudUpdate(id, { church });
      setHistory((prev) => prev.map((e) => (e.id === id ? { ...e, church } : e)));
    } catch {
      window.alert("Could not move this summary — please try again.");
    }
  }

  function setField(key: Exclude<keyof Metadata, "church">, value: string) {
    setMeta((m) => ({ ...m, [key]: value }));
  }

  function addImages(kind: "note" | "bulletin", list: FileList | File[] | null) {
    if (!list) return;
    // Notes may be photos or a PDF scan; the bulletin stays photos-only. The
    // rule is shared with drag-and-drop — see lib/upload-accept.ts.
    const picked = Array.from(list).filter((f) => acceptsFile(kind, f));
    if (kind === "note") setNoteFiles((p) => [...p, ...picked]);
    else setBulletinFiles((p) => [...p, ...picked]);
  }

  async function onTranscriptFiles(list: FileList | File[] | null) {
    const picked = Array.from(list ?? []).filter((f) => acceptsFile("transcript", f));
    if (picked.length === 0) return;
    // Read every file before adding any, so one unreadable file cannot leave
    // the sermon half-assembled.
    const read: TranscriptFile[] = [];
    for (const f of picked) {
      try {
        read.push({ name: f.name, text: await f.text() });
      } catch {
        setStatusMsg(`Could not read ${f.name}.`);
        return;
      }
    }
    setTranscriptFiles((cur) => addTranscriptFiles(cur, read));
  }

  async function onGenerate() {
    if (!transcript || transcript.text.trim().length < 20) {
      setStatus("error");
      setStatusMsg("Please upload the recorded sermon transcript (.txt file).");
      return;
    }
    primeAlerts();
    stopPolling();
    setStatus("generating");
    setStatusMsg("Preparing your materials…");
    setDocs({});
    setCurrentId(null);
    currentIdRef.current = null;
    setActiveLang("ko");
    revealPreview();

    try {
      // One PDF can contribute several pages, so flatten per-file results.
      const noteImages = (
        await Promise.all(noteFiles.map(fileToPayloads))
      ).flat();
      // Caught here rather than at the server, which only knows the flattened
      // count and would report "too many images" for what the user sees as a
      // single PDF plus a photo.
      if (noteImages.length > MAX_NOTE_IMAGES) {
        throw new Error(
          `The note attachments come to ${noteImages.length} pages (max ${MAX_NOTE_IMAGES}). Please remove a photo or attach a shorter PDF.`,
        );
      }
      const bulletinImages = await Promise.all(bulletinFiles.map(imageToBase64));

      // One token identifies THIS generation attempt. Every request of the
      // attempt carries it; the server uses it to fence out stale workers from
      // a previous, reclaimed attempt for the same sermon.
      const genToken = crypto.randomUUID();

      // Long sermons are split into parts that each fit the 300s server limit,
      // then stitched into one continuous file. The proofreading pass runs on
      // the single-call path only — too slow to fit alongside per-part HTML
      // generation in 300s — so we skip it when we split.
      const nParts = Math.ceil(transcript.text.length / SPLIT_TRANSCRIPT_CHARS);
      if (nParts > 1) {
        await runSplitGeneration(transcript.text, nParts, noteImages, bulletinImages, genToken);
        return;
      }

      setStatusMsg(
        proofread ? "Proofreading the transcript, then writing…" : "Starting generation…",
      );
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "generate",
          metadata: meta,
          theme,
          transcript: transcript.text,
          noteImages,
          bulletinImages,
          proofread,
          genToken,
        }),
      });
      if (!res.ok) throw new Error(await readErr(res));
      const { id } = (await res.json()) as { id: string };
      setCurrentId(id);
      currentIdRef.current = id;
      setStatusMsg(
        (proofread
          ? "Claude is proofreading the transcript, then writing the summary, on the server"
          : "Claude is writing the summary on the server") +
          " — you can lock your phone or switch apps; it keeps working. You'll be alerted when it's ready.",
      );
      startPolling({ id, kind: "generate" });
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : "Something went wrong starting generation.";
      // Before declaring failure, check whether the server actually finished:
      // a client-side timeout/throw can race a job that completed server-side
      // (e.g. the split wait giving up on a row that was already stitched).
      // A completed document must never be stamped 'error' — that would both
      // mislead the user and make the row reclaimable — so recover it instead.
      const rid = currentIdRef.current;
      if (rid) {
        try {
          const row = await cloudGet(rid);
          if (row && (row.status === "done" || row.docs?.ko)) {
            setDocs(row.docs);
            setActiveLang("ko");
            setStatus("done");
            setStatusMsg("Your summary is ready and saved to the web.");
            announce("Your sermon summary is ready.", true);
            setHistory((prev) => upsert(prev, { ...row, status: "done" }));
            return;
          }
        } catch {
          /* cloud unreachable — fall through to the error path */
        }
      }
      setStatus("error");
      setStatusMsg(msg);
      announce("Generation didn't finish — please try again.", false);
      if (rid) {
        cloudUpdate(rid, { status: "error", error: msg }).catch(() => {});
      }
    }
  }

  /** Generate a long sermon in parts (each under the time limit) and stitch them. */
  async function runSplitGeneration(
    text: string,
    requestedParts: number,
    noteImages: ImagePayload[],
    bulletinImages: ImagePayload[],
    genToken: string,
  ) {
    const slices = splitTranscript(text, requestedParts);
    const n = slices.length;
    let id: string | null = null;
    let workingSlices = slices;

    // Phase 1 (optional): proofread every slice in parallel, then read the
    // cleaned text back from Supabase. Each server call is a single Opus
    // pass on one slice — well within the 300s function limit. Parallelism
    // keeps wall time at ~one slice's worth instead of N.
    if (proofread) {
      setStatusMsg(
        `Long sermon — proofreading ${n} parts in parallel on the server…`,
      );
      // The first proofread call creates the row; later ones reference it.
      // Kick off part 0 first so we have an id, then fan out the rest.
      const firstRes = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "proofread",
          id: null,
          partIndex: 0,
          partCount: n,
          metadata: meta,
          transcript: slices[0],
          genToken,
        }),
      });
      if (!firstRes.ok) throw new Error(await readErr(firstRes));
      const firstJson = (await firstRes.json()) as { id: string };
      id = firstJson.id;
      setCurrentId(id);
      currentIdRef.current = id;

      if (n > 1) {
        const fanout = slices.slice(1).map((slice, idx) =>
          fetch("/api/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mode: "proofread",
              id,
              partIndex: idx + 1,
              partCount: n,
              metadata: meta,
              transcript: slice,
              genToken,
            }),
          }).then(async (r) => {
            if (!r.ok) throw new Error(await readErr(r));
            return r.json();
          }),
        );
        await Promise.all(fanout);
      }

      // Wait until every cleaned slice is back; preserve the original on any
      // slice that failed/timed out so we never lose content.
      setStatusMsg(`Proofreading on the server (${n} parts)…`);
      const ready = await waitForRow(id, (r) => {
        const pp = r.proofreadParts ?? {};
        return Object.keys(pp).length >= n;
      });
      const cleaned = ready.proofreadParts ?? {};
      workingSlices = slices.map((s, k) => cleaned[String(k)] || s);
    }

    // Phase 2: per-part HTML generation. Fire part 0 first so we have the
    // row id, then fan out the remaining parts in PARALLEL. Each part runs
    // inside its own server-side `after()` block, so once submitted the
    // job is fully server-owned — the browser can be backgrounded or the
    // tab suspended and every part still completes. (Sequentially queueing
    // from the client would stall on browser suspension between parts.)
    setStatusMsg(
      `Long sermon — writing ${n} parts in parallel on the server… (you can switch away; it keeps working)`,
    );
    const firstPartRes = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "part",
        id,
        partIndex: 0,
        partCount: n,
        metadata: meta,
        theme,
        transcript: workingSlices[0],
        noteImages,
        bulletinImages,
        proofread: false,
        genToken,
      }),
    });
    if (!firstPartRes.ok) throw new Error(await readErr(firstPartRes));
    const firstPartJson = (await firstPartRes.json()) as { id: string };
    id = firstPartJson.id;
    if (!currentIdRef.current) {
      setCurrentId(id);
      currentIdRef.current = id;
    }

    if (n > 1) {
      const fanout = workingSlices.slice(1).map((slice, idx) =>
        fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "part",
            id,
            partIndex: idx + 1,
            partCount: n,
            metadata: meta,
            theme,
            transcript: slice,
            noteImages,
            bulletinImages: [],
            proofread: false,
            genToken,
          }),
        }).then(async (r) => {
          if (!r.ok) throw new Error(await readErr(r));
          return r.json();
        }),
      );
      await Promise.all(fanout);
    }

    // One wait covers all N parts: the server's own per-part finalize logic
    // stitches once the last part lands. Allow N × STEP_TIMEOUT_MS so a
    // slow part doesn't fail the whole job — parts run concurrently, so
    // real wall time is closer to ONE part, not N.
    //
    // CRITICAL: the predicate must accept docs.ko (the finalized document),
    // not just "all parts present". The server finalize clears `parts` in the
    // SAME update that stores docs.ko, so the all-parts-present state exists
    // only for a sub-second window between the last merge and the finalize —
    // a 3s poll usually never observes it. Waiting on parts alone made
    // successful long sermons time out and get falsely marked as errors.
    setStatusMsg(`All ${n} parts dispatched — waiting for the server to finish…`);
    await waitForRow(
      id!,
      (r) => {
        if (r.docs?.ko) return true; // server already stitched + finalized
        const ps = r.parts ?? {};
        for (let i = 0; i < n; i++) if (!ps[String(i)]) return false;
        return true;
      },
      STEP_TIMEOUT_MS * n,
    );

    // The server stitches the parts the moment the last one lands (so a long
    // sermon finishes even if the app was closed). Wait briefly for it; if the
    // server didn't finalize, stitch on the client as a fallback.
    setStatusMsg("Assembling the parts into one document…");
    let combined = "";
    let finalRow: Summary | null = null;
    try {
      finalRow = await waitForRow(id!, (r) => Boolean(r.docs?.ko), 60_000);
      combined = finalRow.docs?.ko ?? "";
    } catch {
      /* server didn't finalize in time — fall back to client stitch below */
    }
    if (!combined) {
      const row2 = await cloudGet(id!);
      // The server may have finalized late — after the wait above gave up but
      // before this fetch. In that case parts are already cleared and the
      // document lives in docs.ko; use it directly instead of stitching an
      // empty parts map (which would throw and stamp a finished job as failed).
      if (row2?.docs?.ko) {
        combined = row2.docs.ko;
        finalRow = row2;
      } else {
        combined = stitchParts(row2?.parts ?? {}, n);
        if (!combined.toLowerCase().includes("</html>")) {
          throw new Error("Could not assemble the parts. Please try again.");
        }
        const title = meta.title.trim() || extractHtmlTitle(combined) || "Untitled sermon";
        await cloudUpdate(id!, {
          docs: { ko: combined },
          title,
          status: "done",
          error: null,
          parts: {},
        });
        finalRow = row2;
      }
    }

    const finalTitle =
      finalRow?.title?.trim() ||
      meta.title.trim() ||
      extractHtmlTitle(combined) ||
      "Untitled sermon";

    setDocs({ ko: combined });
    setActiveLang("ko");
    setStatus("done");
    setStatusMsg(`Your summary is ready — assembled from ${n} parts — and saved to the web.`);
    announce("Your sermon summary is ready.", true);
    setHistory((prev) =>
      upsert(prev, {
        id: id!,
        title: finalTitle,
        church: finalRow?.church ?? meta.church,
        createdAt: finalRow?.createdAt ?? Date.now(),
        serviceDate: meta.date.trim() || undefined,
        occasion: meta.occasion.trim() || undefined,
        docs: { ko: combined },
        status: "done",
        // Carry the server-accumulated token usage so the cost panel shows this
        // (often most expensive) multi-part job's spend without a reload.
        usage: finalRow?.usage,
      }),
    );
  }

  async function onTranslate(lang: "en" | "zh") {
    if (docs[lang]) {
      setActiveLang(lang);
      revealPreview();
      return;
    }
    if (!docs.ko || !currentId) return;

    primeAlerts();
    stopPolling();
    setStatus("translating");
    setStatusMsg("Starting translation…");
    setActiveLang(lang);
    revealPreview();

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "translate",
          id: currentId,
          language: lang,
          sourceHtml: docs.ko,
        }),
      });
      if (!res.ok) throw new Error(await readErr(res));
      await res.json();
      setStatusMsg(
        "Translating on the server — you can switch away; it keeps working and will alert you when done.",
      );
      startPolling({ id: currentId, kind: "translate", lang });
    } catch (e) {
      setStatus("error");
      setStatusMsg(
        e instanceof Error ? e.message : "Something went wrong starting translation.",
      );
      announce("Translation didn't start — please try again.", false);
    }
  }

  /** Download a past summary's file directly — no in-app viewing. */
  async function downloadEntry(entry: Summary, lang: Lang) {
    let html = entry.docs?.[lang];
    if (!html) {
      try {
        const r = await cloudGet(entry.id);
        html = r?.docs?.[lang];
      } catch {
        /* leave undefined */
      }
    }
    if (!html) return;
    downloadBlob(
      new Blob([html], { type: "text/html;charset=utf-8" }),
      fileName(entry, lang),
    );
  }

  /** Kick off a translation of a PAST summary in the history list. The Korean
   *  HTML is the source of truth; the new language is appended to the row.
   *  Runs alongside any active job — the user can keep working with what's on
   *  the preview panel. Multiple list-row translations can be in flight at
   *  once across DIFFERENT entries; we serialize per-entry to avoid the
   *  read-merge-write race when EN and ZH would both write to the same row. */
  async function translateEntry(entry: Summary, lang: "en" | "zh") {
    const key = `${entry.id}:${lang}`;
    if (entryTranslating.has(key)) return;
    if (entry.docs?.[lang]) return;

    let ko = entry.docs?.ko;
    if (!ko) {
      try {
        const r = await cloudGet(entry.id);
        ko = r?.docs?.ko;
      } catch {
        /* leave undefined */
      }
    }
    if (!ko) {
      setStatusMsg(
        "This summary has no Korean version to translate from — please re-generate it first.",
      );
      return;
    }

    primeAlerts();
    entryTranslateStartsRef.current.set(key, Date.now());
    setEntryTranslating((prev) => new Set(prev).add(key));

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "translate",
          id: entry.id,
          language: lang,
          sourceHtml: ko,
        }),
      });
      if (!res.ok) throw new Error(await readErr(res));
      await res.json();
    } catch (e) {
      entryTranslateStartsRef.current.delete(key);
      setEntryTranslating((prev) => {
        const n = new Set(prev);
        n.delete(key);
        return n;
      });
      announce(
        e instanceof Error
          ? e.message
          : "Translation didn't start — please try again.",
        false,
      );
    }
  }

  /** Read each HTML file as text and POST to /api/summaries/upload. The server
   *  parses lang, date, occasion, and title; files sharing a date prefix merge
   *  into one summary (KO + EN + ZH triple → one row with all three). */
  async function onImportFiles(list: FileList | null) {
    if (!list || list.length === 0) return;
    const files = Array.from(list).filter(
      (f) => /\.html?$/i.test(f.name) || f.type.includes("html"),
    );
    if (files.length === 0) {
      setImportMsg("Please choose .html files.");
      return;
    }
    // 1.5 MB per file — matches the PATCH cap so an oversized one is caught
    // here with a friendly message instead of a 413.
    const MAX_FILE = 1_500_000;
    const tooBig = files.find((f) => f.size > MAX_FILE);
    if (tooBig) {
      setImportMsg(
        `${tooBig.name} is too large. Please keep each summary under 1.5 MB.`,
      );
      return;
    }
    setImporting(true);
    setImportMsg(`Reading ${files.length} file${files.length > 1 ? "s" : ""}…`);
    try {
      const items = await Promise.all(
        files.map(async (f) => ({ filename: f.name, html: await f.text() })),
      );
      setImportMsg("Importing…");
      const res = await fetch("/api/summaries/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ items, church: meta.church }),
      });
      if (!res.ok) throw new Error(await readErr(res));
      const j = (await res.json()) as {
        created: { id: string; title: string; langs: Lang[] }[];
        skipped: string[];
      };
      // Refresh the history so the new rows show up.
      try {
        const fresh = await cloudList();
        setHistory(fresh);
      } catch {
        /* ignore — they'll appear on next refresh */
      }
      const n = j.created.length;
      const langTotal = j.created.reduce((s, c) => s + c.langs.length, 0);
      const skipNote =
        j.skipped.length > 0 ? ` (${j.skipped.length} skipped)` : "";
      setImportMsg(
        n === 0
          ? `No summaries were imported${skipNote}.`
          : `Imported ${n} summar${n === 1 ? "y" : "ies"} from ${langTotal} file${langTotal === 1 ? "" : "s"}${skipNote}.`,
      );
    } catch (e) {
      setImportMsg(
        e instanceof Error ? e.message : "Could not import — please try again.",
      );
    } finally {
      setImporting(false);
    }
  }

  function deleteEntry(id: string) {
    const entry = history.find((e) => e.id === id);
    const label = entry?.title ? `“${entry.title}”` : "this summary";
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Delete ${label}? This permanently removes it and its translations.`)
    ) {
      return;
    }
    setHistory((prev) => prev.filter((e) => e.id !== id));
    cloudDelete(id).catch(() => {});
    // Clear any list-row translations still tracked for this id.
    setEntryTranslating((prev) => {
      const n = new Set<string>();
      for (const k of prev) if (!k.startsWith(`${id}:`)) n.add(k);
      return n;
    });
    if (currentId === id) {
      stopPolling();
      setCurrentId(null);
      currentIdRef.current = null;
      setDocs({});
      setStatus("idle");
      setStatusMsg("");
    }
  }

  function download() {
    const html = docs[activeLang];
    if (!html) return;
    const entry = currentId ? history.find((e) => e.id === currentId) : undefined;
    downloadBlob(
      new Blob([html], { type: "text/html;charset=utf-8" }),
      fileName(
        {
          title: entry?.title || meta.title,
          occasion: entry?.occasion || meta.occasion,
          date: entry?.serviceDate || meta.date,
          createdAt: entry?.createdAt,
        },
        activeLang,
      ),
    );
  }

  const previewHtml = docs[activeLang] ?? "";
  const folder = history.filter((e) => e.church === meta.church);
  const churchName = CHURCHES[meta.church].name.ko;
  const hasAnyDoc = Boolean(docs.ko || docs.en || docs.zh);

  return (
    <>
      <SceneHero />
      <div className="wrap">
      <header className="app-header app-header--bridge">
        <h1 className="wordmark">Sermorizer</h1>
        <hr className="rule" />
        <p className="tagline">
          Turn a week of sermon materials into one beautiful mobile summary
        </p>
      </header>

      <div className="util-panels">
      <div className="lang-tabs" role="group" aria-label="Church folder">
        {CHURCH_IDS.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={meta.church === c}
            className={`lang-tab${meta.church === c ? " active" : ""}`}
            onClick={() => openChurch(c)}
          >
            {CHURCHES[c].name.ko} ({history.filter((e) => e.church === c).length})
          </button>
        ))}
      </div>
      {folder.length > 0 && (
        <details className="panel history panel-secondary">
          <summary>
            <IconClock /> Download a past summary ({folder.length})
            <IconChevron />
          </summary>
          <div className="panel-body">
          <div className="panel-body-inner">
          <p className="hist-note">
            Past summaries aren&apos;t displayed — tap a language to download the
            file.
          </p>
          <ul className="hist-list">
            {folder.map((e) => {
              const inProgress =
                e.status === "generating" || e.status === "translating";
              const langs = (["ko", "en", "zh"] as Lang[]).filter(
                (l) => e.docs?.[l],
              );
              return (
                <li key={e.id}>
                  <div className="hist-meta">
                    <span className="hist-title">{e.title}</span>
                    <span className="hist-date">{formatEntryDate(e)}</span>
                  </div>
                  <div className="hist-actions">
                    <div className="hist-btns">
                      {/* Show downloads whenever files exist — even if the row was
                          mistakenly marked failed — so nothing usable is hidden. */}
                      {langs.length > 0 ? (
                        langs.map((l) => (
                          <button
                            key={l}
                            type="button"
                            className="hist-dl"
                            onClick={() => downloadEntry(e, l)}
                          >
                            <IconDownload /> {LANG_LABEL[l]}
                          </button>
                        ))
                      ) : inProgress ? (
                        <span className="hist-tag">generating…</span>
                      ) : e.status === "error" ? (
                        <span className="hist-tag">failed</span>
                      ) : (
                        <span className="hist-tag">no file</span>
                      )}
                      {/* Translate buttons for languages this row doesn't yet
                          have — only when a Korean source exists. We serialize
                          per-entry (disable the other target while one is in
                          flight) so concurrent docs writes can't race. */}
                      {e.docs?.ko && !inProgress &&
                        (["en", "zh"] as const).map((l) => {
                          if (e.docs?.[l]) return null;
                          const k = `${e.id}:${l}`;
                          const pending = entryTranslating.has(k);
                          const otherPending = entryTranslating.has(
                            `${e.id}:${l === "en" ? "zh" : "en"}`,
                          );
                          return (
                            <button
                              key={`t-${l}`}
                              type="button"
                              className="hist-tr"
                              disabled={pending || otherPending}
                              onClick={() => translateEntry(e, l)}
                            >
                              {pending ? "Translating…" : `+ ${LANG_LABEL[l]}`}
                            </button>
                          );
                        })}
                      {CHURCH_IDS.filter((c) => c !== e.church).map((c) => (
                        <button
                          key={c}
                          type="button"
                          className="hist-tr"
                          onClick={() => void moveEntry(e.id, c)}
                        >
                          Move to {CHURCHES[c].name.ko}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="hist-del"
                      aria-label="delete saved summary"
                      onClick={() => deleteEntry(e.id)}
                    >
                      <IconClose />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          </div>
          </div>
        </details>
      )}

      <details className="panel import panel-secondary">
        <summary>
          <IconPlus /> Import existing summaries
          <IconChevron />
        </summary>
        <div className="panel-body">
        <div className="panel-body-inner">
        <p className="hist-note">
          Already have sermon-summary HTML files from before Sermorizer? Drop
          them in here and they&apos;ll appear in the {churchName} list above — ready to
          download, translate, or include in a book. The standard filename
          (<code>YYYY-MM-DD-occasion-title.html</code>) is best, but any HTML
          will do. Files for the same sermon with <code>-EN</code> /
          <code>-中文版</code> are merged into one row.
        </p>
        <label className="drop">
          <strong>+ Choose .html file(s)</strong>
          <span>You can pick many at once</span>
          <input
            type="file"
            accept=".html,.htm,text/html"
            multiple
            hidden
            disabled={importing}
            onChange={(e) => {
              void onImportFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        {importMsg && (
          <div
            className={`status ${importing ? "working" : "done"}`}
            style={{ marginTop: 12 }}
          >
            {importMsg}
          </div>
        )}
        </div>
        </div>
      </details>

      {history.length > 0 && (() => {
        // Bucket the rows into "this month" and "all-time" totals so the
        // user can see what they're spending without doing the math. We show
        // the panel even when nothing is tracked yet (older summaries, or
        // brand-new installs) — totals are $0 and rows show "—" until a new
        // sermon populates them.
        const hasUsage = (e: Summary) =>
          Boolean(e.usage && Object.keys(e.usage).length > 0);
        const tracked = history.filter(hasUsage);
        const now = new Date();
        const ym = (t: number) => {
          const d = new Date(t);
          return d.getFullYear() * 12 + d.getMonth();
        };
        const thisYm = ym(now.getTime());
        const totalAll = tracked.reduce((s, e) => s + usageToCost(e.usage), 0);
        const totalMonth = tracked
          .filter((e) => ym(e.createdAt) === thisYm)
          .reduce((s, e) => s + usageToCost(e.usage), 0);
        const monthLabel = now.toLocaleString(undefined, {
          month: "long",
          year: "numeric",
        });
        return (
          <details className="panel costs panel-secondary">
            <summary>
              <IconCoin /> Cost · {formatCost(totalMonth)} this month
              <IconChevron />
            </summary>
            <div className="panel-body">
            <div className="panel-body-inner">
            <p className="hist-note">
              Actual Anthropic spend per summary for both churches, totaled from
              token usage.
              {tracked.length === 0
                ? " Tracking just started — your next summary will populate this."
                : " Summaries from before tracking started are shown as “—”."}
            </p>
            <div className="cost-totals">
              <div className="cost-card cost-card-primary">
                <span className="cost-label">{monthLabel}</span>
                <span className="cost-amount">{formatCost(totalMonth)}</span>
              </div>
              <div className="cost-card">
                <span className="cost-label">
                  All time {tracked.length > 0 ? `(${tracked.length})` : ""}
                </span>
                <span className="cost-amount">{formatCost(totalAll)}</span>
              </div>
            </div>
            <ul className="cost-list">
              {history.map((e) => {
                const c = hasUsage(e) ? usageToCost(e.usage) : null;
                return (
                  <li key={e.id}>
                    <div className="cost-row">
                      <span className="cost-title">{e.title}</span>
                      <span className="cost-amt">
                        {c === null ? "—" : formatCost(c)}
                      </span>
                    </div>
                    <div className="cost-sub">
                      {formatEntryDate(e)}
                      {e.usage?.input || e.usage?.output ? (
                        <>
                          {" · "}
                          {((e.usage?.input ?? 0) + (e.usage?.cache_create ?? 0) + (e.usage?.cache_read ?? 0)).toLocaleString()}
                          {" in / "}
                          {(e.usage?.output ?? 0).toLocaleString()}
                          {" out"}
                        </>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
            </div>
            </div>
          </details>
        );
      })()}

      {folder.length > 0 && (
        <BookPanel key={meta.church} summaries={folder} church={meta.church} />
      )}
      </div>

      <div className="layout">
        {/* ---------- Input panel ---------- */}
        <div className="steps">
        <section className="step-panel">
          <h2>
            <span className="step-num" aria-hidden="true">1</span>
            Sermon details
          </h2>
          <p className="hint">
            This sermon is saved under <strong>{churchName}</strong>. The
            transcript is the core input. Date/time and preacher are enough;
            leave the title and scripture blank when they should be inferred
            from the Clova Note text.
          </p>

          <div className="field">
            <label>
              Sermon title <span className="opt">(optional)</span>
            </label>
            <input
              type="text"
              value={meta.title}
              placeholder="Optional — inferred from the transcript if blank"
              autoCapitalize="none"
              spellCheck={false}
              onChange={(e) => setField("title", e.target.value)}
            />
          </div>
          <div className="row">
            <div className="field">
              <label>Preacher</label>
              <input
                type="text"
                value={meta.preacher}
                autoCapitalize="none"
                spellCheck={false}
                onChange={(e) => setField("preacher", e.target.value)}
              />
            </div>
            <div className="field">
              <label>
                Scripture passage <span className="opt">(optional)</span>
              </label>
              <input
                type="text"
                value={meta.scripture}
                placeholder="Optional — inferred from the transcript if blank"
                autoCapitalize="none"
                spellCheck={false}
                onChange={(e) => setField("scripture", e.target.value)}
              />
            </div>
          </div>
          <div className="row">
            <div className="field">
              <label>Service date / time</label>
              <input
                type="text"
                value={meta.date}
                placeholder="2026-05-17 11:00 (또는 2026.05.17)"
                inputMode="numeric"
                onChange={(e) => setField("date", e.target.value)}
              />
            </div>
            <div className="field">
              <label>
                Service type <span className="opt">(optional)</span>
              </label>
              <input
                type="text"
                value={meta.serviceType}
                onChange={(e) => setField("serviceType", e.target.value)}
              />
            </div>
          </div>
          <div className="field">
            <label>
              Occasion / liturgical season <span className="opt">(optional)</span>
            </label>
            <input
              type="text"
              value={meta.occasion}
              placeholder="e.g. Teachers' Sunday, Lent, Easter"
              autoCapitalize="none"
              spellCheck={false}
              onChange={(e) => setField("occasion", e.target.value)}
            />
          </div>
          <div className="field">
            <label id="theme-field-label">Color theme</label>
            <div
              className="theme-picker"
              role="group"
              aria-labelledby="theme-field-label"
            >
              {THEMES.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className="theme-swatch"
                  aria-pressed={theme === t.key}
                  title={t.label}
                  onClick={() => setTheme(t.key)}
                >
                  <span
                    className="dot"
                    style={{
                      background: t.palette
                        ? `linear-gradient(135deg, ${t.palette.brand}, ${t.palette.gilt})`
                        : "conic-gradient(from 0deg, var(--accent), var(--paper-3), var(--ink-2), var(--accent))",
                    }}
                    aria-hidden="true"
                  />
                  {t.key === "auto" ? "Auto" : t.label.split("—")[0].trim()}
                </button>
              ))}
            </div>
          </div>
        </section>

        <hr className="section-divider" />

        <section className="step-panel">
          <h2>
            <span className="step-num" aria-hidden="true">2</span>
            Handwritten note
          </h2>
          <p className="hint">
            Photo(s) or a PDF of the notes you wrote during the service
            (JPG/PNG/PDF). They are used to highlight the points that mattered
            most to you.
          </p>
          <label
            className={`drop${dragZone === "note" ? " drop-active" : ""}`}
            onDragOver={onZoneDragOver("note")}
            onDragLeave={onZoneDragLeave}
            onDrop={onZoneDrop("note")}
          >
            <strong>+ Add note image(s) or PDF</strong>
            <span>Photos or a PDF — select or drag in several</span>
            <input
              type="file"
              accept="image/*,application/pdf,.pdf"
              multiple
              hidden
              onChange={(e) => {
                setDropNote(null);
                addImages("note", e.target.files);
                e.target.value = "";
              }}
            />
          </label>
          {dropNote?.zone === "note" && (
            <p className="drop-note" role="status">
              {dropNote.text}
            </p>
          )}
          {noteFiles.length > 0 && (
            <ul className="files">
              {noteFiles.map((f, i) => (
                <li key={`${f.name}-${i}`}>
                  <span>{f.name}</span>
                  <button
                    type="button"
                    aria-label="remove"
                    onClick={() =>
                      setNoteFiles((p) => p.filter((_, idx) => idx !== i))
                    }
                  >
                    <IconClose />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <hr className="section-divider" />

        <section className="step-panel">
          <h2>
            <span className="step-num" aria-hidden="true">3</span>
            Recorded sermon transcript
          </h2>
          <p className="hint">
            A .txt file transcribed with Clova Note or similar. If the sermon
            was recorded in more than one piece, add every file — they are
            joined in the order listed below.
          </p>
          <label
            className={`drop${dragZone === "transcript" ? " drop-active" : ""}`}
            onDragOver={onZoneDragOver("transcript")}
            onDragLeave={onZoneDragLeave}
            onDrop={onZoneDrop("transcript")}
          >
            <strong>
              {transcriptFiles.length
                ? "+ Add another transcript .txt"
                : "+ Upload transcript .txt"}
            </strong>
            <span>One or more .txt files — select or drag them here</span>
            <input
              type="file"
              accept=".txt,text/plain"
              multiple
              hidden
              onChange={(e) => {
                setDropNote(null);
                const files = e.target.files;
                void onTranscriptFiles(files).finally(() => {
                  e.target.value = "";
                });
              }}
            />
          </label>
          {dropNote?.zone === "transcript" && (
            <p className="drop-note" role="status">
              {dropNote.text}
            </p>
          )}
          {transcriptFiles.length > 0 && (
            <ol className="files files-ordered">
              {transcriptFiles.map((f, i) => (
                <li key={`${f.name}-${i}`}>
                  <span className="file-order" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className="file-name">{f.name}</span>
                  {transcriptFiles.length > 1 && (
                    <>
                      <button
                        type="button"
                        className="move"
                        aria-label={`Move ${f.name} up`}
                        disabled={i === 0}
                        onClick={() =>
                          setTranscriptFiles((p) => moveTranscriptFile(p, i, -1))
                        }
                      >
                        <IconMove dir="up" />
                      </button>
                      <button
                        type="button"
                        className="move"
                        aria-label={`Move ${f.name} down`}
                        disabled={i === transcriptFiles.length - 1}
                        onClick={() =>
                          setTranscriptFiles((p) => moveTranscriptFile(p, i, 1))
                        }
                      >
                        <IconMove dir="down" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${f.name}`}
                    onClick={() =>
                      setTranscriptFiles((p) => p.filter((_, idx) => idx !== i))
                    }
                  >
                    <IconClose />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>

        <hr className="section-divider" />

        <section className="step-panel">
          <h2>
            <span className="step-num" aria-hidden="true">4</span>
            Order of service <span className="opt">(optional)</span>
          </h2>
          <p className="hint">
            A photo of the printed order of service (주보). It is used only to
            read any sermon details you left blank in step 1 (title, preacher,
            scripture, date) — it won&apos;t appear in the summary, which is the
            sermon only.
          </p>
          <label
            className={`drop${dragZone === "bulletin" ? " drop-active" : ""}`}
            onDragOver={onZoneDragOver("bulletin")}
            onDragLeave={onZoneDragLeave}
            onDrop={onZoneDrop("bulletin")}
          >
            <strong>+ Add bulletin image(s)</strong>
            <span>Select or drag in several</span>
            <input
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                setDropNote(null);
                addImages("bulletin", e.target.files);
                e.target.value = "";
              }}
            />
          </label>
          {dropNote?.zone === "bulletin" && (
            <p className="drop-note" role="status">
              {dropNote.text}
            </p>
          )}
          {bulletinFiles.length > 0 && (
            <ul className="files">
              {bulletinFiles.map((f, i) => (
                <li key={`${f.name}-${i}`}>
                  <span>{f.name}</span>
                  <button
                    type="button"
                    aria-label="remove"
                    onClick={() =>
                      setBulletinFiles((p) => p.filter((_, idx) => idx !== i))
                    }
                  >
                    <IconClose />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <hr className="section-divider" />

        <div className="lead-in">
          <label className="proofread-toggle">
            <input
              type="checkbox"
              checked={proofread}
              disabled={busy}
              onChange={(e) => setProofread(e.target.checked)}
            />
            <span>
              <strong>Proofread the transcript first</strong>
              <small>
                Optional. Claude cleans up the Clova Note transcript — fixing
                misheard words, the pastor&apos;s name, and Bible references —
                before writing the summary. Turn it on for an unusually rough
                transcript; it roughly doubles the cost and adds some time. For
                very long sermons the proofreading runs in parallel across
                parts, so the extra wait is about one part&apos;s worth.
              </small>
            </span>
          </label>

          <button
            type="button"
            className="btn btn-primary btn-cta"
            disabled={busy}
            onClick={onGenerate}
          >
            <span className="btn-cta-label">
              {status === "generating" ? (
                <>Generating… <ElapsedTimer /></>
              ) : (
                "Generate summary"
              )}
            </span>
          </button>
        </div>
        </div>

        {/* ---------- Preview panel ---------- */}
        <div className="panel preview-panel" ref={previewRef}>
          <div className="preview-bar">
            <div className="tabs">
              <button
                type="button"
                className={`tab ${activeLang === "ko" ? "active" : ""}`}
                disabled={!docs.ko || busy}
                onClick={() => setActiveLang("ko")}
              >
                Korean
              </button>
              <button
                type="button"
                className={`tab ${activeLang === "en" ? "active" : ""}`}
                disabled={!docs.en || busy}
                onClick={() => setActiveLang("en")}
              >
                English
              </button>
              <button
                type="button"
                className={`tab ${activeLang === "zh" ? "active" : ""}`}
                disabled={!docs.zh || busy}
                onClick={() => setActiveLang("zh")}
              >
                Chinese
              </button>
            </div>
            <div className="spacer" />
            <button
              type="button"
              className="btn btn-ghost"
              disabled={!docs[activeLang] || busy}
              onClick={download}
            >
              <IconDownload /> Download HTML
            </button>
          </div>

          {statusMsg && (() => {
            // Same precedence the badge/copy already used — just named once
            // so the icon and the className agree. No behavior change.
            const statusKind =
              status === "error"
                ? "error"
                : busy
                  ? "working"
                  : status === "done"
                    ? "done"
                    : "working";
            return (
              <div className={`status ${statusKind}`}>
                <span className="status-icon" aria-hidden="true">
                  {statusKind === "error" ? (
                    <IconAlert />
                  ) : statusKind === "done" ? (
                    <IconCheck />
                  ) : (
                    <span className="status-dot" />
                  )}
                </span>
                <span className="status-text">
                  {statusMsg} {busy && <ElapsedTimer />}
                </span>
              </div>
            );
          })()}

          {busy ? (
            <div className="placeholder placeholder-busy">
              <div className="busy-emblem" aria-hidden="true">
                <span className="busy-ring busy-ring-outer" />
                <span className="busy-ring busy-ring-inner" />
                <IconCross />
              </div>
              <p>
                Working on the server — this can take 1–3 minutes.
                <br />
                You can lock your phone or switch apps; it won&apos;t stop.
              </p>
            </div>
          ) : previewHtml ? (
            <iframe
              className="preview-frame"
              title="sermon preview"
              srcDoc={previewHtml}
              // sandbox="" is the strictest setting: no scripts, no same-origin,
              // no forms, no top-nav. The preview shows static HTML; any of the
              // disallowed capabilities would only be a foothold for an
              // attacker if the stored HTML were ever malicious.
              sandbox=""
            />
          ) : (
            <div className="placeholder placeholder-empty">
              <div className="empty-emblem" aria-hidden="true">
                <IconCross />
              </div>
              <p>
                Upload the Clova Note transcript, add the date/time and preacher,
                then tap <strong>Generate summary</strong> — the preview will
                appear here.
              </p>
            </div>
          )}

          {hasAnyDoc && !busy && (
            <div className="translate-row">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onTranslate("en")}
              >
                {docs.en ? "View English" : "Translate to English"}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onTranslate("zh")}
              >
                {docs.zh ? "View Chinese" : "Translate to Chinese"}
              </button>
            </div>
          )}
        </div>
      </div>

      <p className="foot">
        Sermorizer · Sermon summary tool · Powered by Claude
        (claude-opus-5-6)
      </p>
      </div>
    </>
  );
}
