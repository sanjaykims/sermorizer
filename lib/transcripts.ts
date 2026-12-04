/* Several transcript files → the one transcript the rest of the app expects.
 *
 * A sermon is sometimes recorded in more than one piece — the recording was
 * paused, the phone ran out of storage, or Clova Note split a long file — so
 * the upload step accepts several .txt files. Everything downstream (the
 * proofread pass, split generation, the server) works on ONE string, and
 * that is deliberate: a longer combined transcript already crosses
 * SPLIT_TRANSCRIPT_CHARS and is generated in parts automatically, so joining
 * here is the whole feature and nothing else has to change.
 */

export type TranscriptFile = { name: string; text: string };

/** Natural order, so "녹음 2.txt" comes before "녹음 10.txt". */
export function compareTranscriptNames(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

/**
 * Add newly picked files to the list. Files picked together are put in
 * natural name order (a file dialog returns them in no reliable order), and
 * land after the ones already there, so picking "part 1" and then "part 2"
 * keeps that order. A file identical to one already listed — same name, same
 * text — is skipped, so picking the same file twice cannot double the sermon.
 */
export function addTranscriptFiles(
  current: TranscriptFile[],
  picked: TranscriptFile[],
): TranscriptFile[] {
  const sorted = [...picked].sort((a, b) => compareTranscriptNames(a.name, b.name));
  const out = [...current];
  for (const f of sorted) {
    if (out.some((e) => e.name === f.name && e.text === f.text)) continue;
    out.push(f);
  }
  return out;
}

/** Move the file at `from` one place up (-1) or down (+1). Out-of-range moves
 *  return the list unchanged. */
export function moveTranscriptFile(
  list: TranscriptFile[],
  from: number,
  dir: -1 | 1,
): TranscriptFile[] {
  const to = from + dir;
  if (from < 0 || from >= list.length || to < 0 || to >= list.length) return list;
  const out = [...list];
  [out[from], out[to]] = [out[to], out[from]];
  return out;
}

/**
 * Join the files, in list order, into one transcript. Each piece loses a
 * leading byte-order mark — harmless at the very start of a file but a stray
 * invisible character in the middle of a joined one — and its surrounding
 * whitespace; pieces are separated by a blank line so the last sentence of
 * one recording never runs into the first of the next. Empty files are
 * dropped.
 */
export function combineTranscripts(list: TranscriptFile[]): string {
  return list
    .map((f) => f.text.replace(/^﻿/, "").trim())
    .filter(Boolean)
    .join("\n\n");
}
