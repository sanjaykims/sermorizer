import { describe, expect, it } from "vitest";
import { acceptsFile, skippedMessage } from "../upload-accept";

const f = (name: string, type: string) => ({ name, type });

describe("acceptsFile", () => {
  it("takes .txt for the transcript, by type or by extension", () => {
    expect(acceptsFile("transcript", f("녹음 1.txt", "text/plain"))).toBe(true);
    expect(acceptsFile("transcript", f("녹음 1.txt", ""))).toBe(true);
    expect(acceptsFile("transcript", f("note.jpg", "image/jpeg"))).toBe(false);
    expect(acceptsFile("transcript", f("note.pdf", "application/pdf"))).toBe(false);
  });

  it("takes photos and PDFs for the note, including a typeless .pdf", () => {
    expect(acceptsFile("note", f("a.jpg", "image/jpeg"))).toBe(true);
    expect(acceptsFile("note", f("a.heic", "image/heic"))).toBe(true);
    expect(acceptsFile("note", f("a.pdf", "application/pdf"))).toBe(true);
    expect(acceptsFile("note", f("a.pdf", ""))).toBe(true);
    expect(acceptsFile("note", f("a.txt", "text/plain"))).toBe(false);
  });

  it("takes only photos for the bulletin", () => {
    expect(acceptsFile("bulletin", f("a.png", "image/png"))).toBe(true);
    expect(acceptsFile("bulletin", f("a.pdf", "application/pdf"))).toBe(false);
    expect(acceptsFile("bulletin", f("a.txt", "text/plain"))).toBe(false);
  });
});

describe("skippedMessage", () => {
  it("is null when nothing was skipped", () => {
    expect(skippedMessage("note", [])).toBeNull();
  });
  it("names a single skipped file and says what the box takes", () => {
    expect(skippedMessage("transcript", ["사진.jpg"])).toBe(
      "Skipped 사진.jpg — this box takes .txt files.",
    );
  });
  it("counts several skipped files", () => {
    expect(skippedMessage("bulletin", ["a.pdf", "b.txt"])).toBe(
      "Skipped 2 files — this box takes photos.",
    );
  });
});
