import { describe, expect, it } from "vitest";
import {
  addTranscriptFiles,
  combineTranscripts,
  moveTranscriptFile,
  type TranscriptFile,
} from "../transcripts";

const f = (name: string, text = name): TranscriptFile => ({ name, text });

describe("addTranscriptFiles", () => {
  it("puts files picked together in natural name order", () => {
    const out = addTranscriptFiles([], [f("녹음 10.txt"), f("녹음 2.txt"), f("녹음 1.txt")]);
    expect(out.map((x) => x.name)).toEqual(["녹음 1.txt", "녹음 2.txt", "녹음 10.txt"]);
  });

  it("appends a later pick after the files already listed", () => {
    const out = addTranscriptFiles([f("b.txt")], [f("a.txt")]);
    expect(out.map((x) => x.name)).toEqual(["b.txt", "a.txt"]);
  });

  it("skips a file that is already listed, so the sermon is not doubled", () => {
    const out = addTranscriptFiles([f("a.txt", "same")], [f("a.txt", "same")]);
    expect(out).toHaveLength(1);
  });

  it("keeps two different files that happen to share a name", () => {
    const out = addTranscriptFiles([f("a.txt", "one")], [f("a.txt", "two")]);
    expect(out).toHaveLength(2);
  });
});

describe("moveTranscriptFile", () => {
  const list = [f("1"), f("2"), f("3")];
  it("moves a file up and down", () => {
    expect(moveTranscriptFile(list, 2, -1).map((x) => x.name)).toEqual(["1", "3", "2"]);
    expect(moveTranscriptFile(list, 0, 1).map((x) => x.name)).toEqual(["2", "1", "3"]);
  });
  it("ignores a move past either end", () => {
    expect(moveTranscriptFile(list, 0, -1)).toBe(list);
    expect(moveTranscriptFile(list, 2, 1)).toBe(list);
  });
});

describe("combineTranscripts", () => {
  it("joins files in list order with a blank line between them", () => {
    expect(combineTranscripts([f("a", "첫 부분입니다."), f("b", "둘째 부분입니다.")])).toBe(
      "첫 부분입니다.\n\n둘째 부분입니다.",
    );
  });

  it("strips a byte-order mark that would otherwise land mid-transcript", () => {
    const out = combineTranscripts([f("a", "﻿하나"), f("b", "﻿둘")]);
    expect(out).toBe("하나\n\n둘");
    expect(out).not.toContain("﻿");
  });

  it("drops empty files and returns '' for none", () => {
    expect(combineTranscripts([f("a", "  \n "), f("b", "내용")])).toBe("내용");
    expect(combineTranscripts([])).toBe("");
  });

  it("leaves a single file's text as it was, apart from trimming", () => {
    expect(combineTranscripts([f("a", "\n줄 1\n줄 2\n")])).toBe("줄 1\n줄 2");
  });
});
