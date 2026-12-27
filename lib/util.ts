/* Shared helpers used by both client and server. Kept dependency-free so it
   ships into the smallest bundle possible. */

import type { Lang } from "./types";

const ENTITY: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

export function slug(s: string, fallback = "sermon"): string {
  const out = (s || "")
    .trim()
    .replace(/[\\/:*?"<>|]+/g, " ")
    .replace(/\s+/g, "-")
    .slice(0, 60)
    // The cut can split an emoji in two, and encodeURIComponent throws on half.
    .replace(/[\uD800-\uDBFF]$/, "");
  return out || fallback;
}

/** `YYYY-MM-DD-<occasion>-<title>[-EN | -中文版].html` */
export function fileName(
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

export function escapeHtml(s: string): string {
  return (s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function escapeXml(s: string): string {
  return escapeHtml(s).replace(/'/g, "&apos;");
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function decodeEntities(s: string): string {
  return s
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, e) => ENTITY[e] ?? "")
    .replace(/&#(\d+);/g, (_, n) => {
      try {
        return String.fromCodePoint(Number(n));
      } catch {
        return "";
      }
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
      try {
        return String.fromCodePoint(parseInt(h, 16));
      } catch {
        return "";
      }
    });
}

/** Pull a human-friendly title from a generated HTML document: <h1> first
 *  (decodes entities), then <title>, rejecting obvious placeholders. */
export function extractHtmlTitle(html: string): string {
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  if (h1) {
    const text = decodeEntities(
      h1.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
    );
    if (text) return text;
  }
  const t = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1];
  if (t) {
    const text = decodeEntities(t.trim());
    if (text && !/^(sermon|summary|sermon summary|untitled)$/i.test(text)) {
      return text;
    }
  }
  return "";
}
