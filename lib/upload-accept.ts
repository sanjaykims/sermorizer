/* Which files each upload box takes — the single rule shared by the file
 * picker and drag-and-drop, so a file accepted one way is accepted the other.
 */

export type UploadZone = "note" | "transcript" | "bulletin";

/** True when `f` belongs in `zone`. */
export function acceptsFile(zone: UploadZone, f: { name: string; type: string }): boolean {
  if (zone === "transcript") return f.type === "text/plain" || /\.txt$/i.test(f.name);
  if (f.type.startsWith("image/")) return true;
  // Notes may also be a PDF scan. Some Android pickers report an empty MIME
  // type for a .pdf chosen by extension; accept those rather than drop them.
  return (
    zone === "note" &&
    (f.type === "application/pdf" || (f.type === "" && /\.pdf$/i.test(f.name)))
  );
}

/** What each box takes, phrased for the "skipped" message. */
export const ZONE_TAKES: Record<UploadZone, string> = {
  note: "photos or a PDF",
  transcript: ".txt files",
  bulletin: "photos",
};

/** The message shown under a box when a drop contained files it does not
 *  take, or null when every file was taken. */
export function skippedMessage(zone: UploadZone, skipped: string[]): string | null {
  if (skipped.length === 0) return null;
  const what = skipped.length === 1 ? skipped[0] : `${skipped.length} files`;
  return `Skipped ${what} — this box takes ${ZONE_TAKES[zone]}.`;
}
