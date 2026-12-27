/* The churches whose sermons Sermorizer keeps apart. Each saved summary carries
   one of these ids (`summaries.church`), which decides its folder in the app
   and the church and pastor named in the prompts and the book export. */

import type { ChurchId, Lang } from "./types";

type Church = {
  name: Record<Lang, string>;
  /** Senior pastor with title, as printed. */
  pastor: Record<Lang, string>;
  /** Imprint on the book's copyright page. */
  publisher: Record<Lang, string>;
  /** What the prompts say this church is. */
  about: string;
  /** Glossary lines only this church needs (see churchGlossary in prompt.ts). */
  glossary: string;
  /** Senior pastor's bare name, plus misspellings the ASR keeps producing. */
  pastorName: string;
  pastorNever: string;
};

export const CHURCHES: Record<ChurchId, Church> = {
  galilee: {
    name: { ko: "갈릴리교회", en: "Galilee Church", zh: "加利利教会" },
    pastor: {
      ko: "김영복 담임목사",
      en: "Rev. Kim Young-bok",
      zh: "金永福主任牧师",
    },
    publisher: {
      ko: "갈릴리교회 (기독교대한감리회)",
      en: "Galilee Church (Korean Methodist Church)",
      zh: "加利利教会 (基督教大韩监理会)",
    },
    about: "a Korean Methodist church in Dobong-gu, Seoul",
    glossary: `- **갈릴리교회** — the church. Misheard as "갈릴래교회", "칼릴리교회".
- **김영복 담임목사** — the senior pastor. NEVER 김용복, NEVER 김영범.
- **속회 / 구역예배** — the Methodist small-group meeting.
- **기독교대한감리회 / 감리회** — the denomination.`,
    pastorName: "김영복",
    pastorNever: " NEVER write 김용복 and NEVER write 김영범.",
  },
  // The English name and the denomination are the church's own, from its slide.
  // The Chinese church name is our translation, and the pastor's hanja is not
  // known, so his name stays in English letters there.
  beautiful: {
    name: { ko: "아름다운교회", en: "Gorgeous Church", zh: "美丽教会" },
    pastor: {
      ko: "최형순 담임목사",
      en: "Rev. Choi Hyung-soon",
      zh: "Choi Hyung-soon 主任牧师",
    },
    publisher: {
      ko: "아름다운교회 (기독교대한감리회)",
      en: "Gorgeous Church (Korean Methodist Church)",
      zh: "美丽教会 (基督教大韩监理会)",
    },
    about: "a Korean Methodist church",
    glossary: `- **아름다운교회** — the church. A proper name written as one word, not the phrase
  "a beautiful church".
- **최형순 담임목사** — the senior pastor.
- **기독교대한감리회 / 감리회** — the denomination.`,
    pastorName: "최형순",
    pastorNever: "",
  },
};

export const CHURCH_IDS = Object.keys(CHURCHES) as ChurchId[];

export function isChurchId(v: unknown): v is ChurchId {
  return typeof v === "string" && Object.hasOwn(CHURCHES, v);
}

/** Unknown or missing (a page loaded before churches existed) → the first church. */
export function toChurchId(v: unknown): ChurchId {
  return isChurchId(v) ? v : "galilee";
}
