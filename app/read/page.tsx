/* /read — where an invited reader joins, signs in, and finds the summaries of
   the churches they were invited to. Rendered on the server, so nothing but what
   is printed here (no transcript, cost or error) ever reaches their browser. */

import type { Metadata } from "next";
import { fileKeys, isInviteOpen, readReader } from "@/lib/auth/reader";
import { CHURCHES } from "@/lib/churches";
import { formatServiceDate } from "@/lib/service-date";
import { listSummariesServer } from "@/lib/summaries-server";
import type { Lang } from "@/lib/types";
import { fileName } from "@/lib/util";
import { ReaderForm, SignOutButton } from "./ReaderForm";

export const metadata: Metadata = {
  title: "Sermorizer",
  description: "초대받은 분이 설교 요약을 읽고 내려받는 곳이에요.",
  robots: { index: false, follow: false },
  // The app's manifest opens the owner's screen from a home-screen icon.
  manifest: null,
};

const LANG_NAME: Record<Lang, string> = { ko: "한국어", en: "English", zh: "中文" };

export default async function ReadPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string | string[]; church?: string | string[] }>;
}) {
  const { invite, church: asked } = await searchParams;
  if (typeof invite === "string" && (await isInviteOpen(invite))) {
    return <ReaderForm invite={invite} />;
  }
  const reader = await readReader();
  if (!reader) return <ReaderForm spentInvite={invite !== undefined} />;

  const church = reader.churches.find((c) => c === asked) ?? reader.churches[0];
  if (!church) return <ReaderForm />;
  const summaries = (await listSummariesServer(church))
    .map((s) => ({
      ...s,
      langs: (["ko", "en", "zh"] as const).filter((l) => s.docs[l]),
    }))
    .filter((s) => s.langs.length > 0)
    .sort((a, b) => (b.serviceDate ?? "").localeCompare(a.serviceDate ?? ""));
  const keys = await fileKeys(
    reader,
    summaries.map((s) => s.id),
  );

  return (
    <main className="wrap reader">
      <h1>Sermorizer</h1>
      {reader.churches.length > 1 && (
        <nav className="lang-tabs" aria-label="교회">
          {reader.churches.map((c) => (
            <a
              key={c}
              className={`lang-tab${c === church ? " active" : ""}`}
              aria-current={c === church ? "page" : undefined}
              href={`/read?church=${c}`}
            >
              {CHURCHES[c].name.ko}
            </a>
          ))}
        </nav>
      )}
      <h2>{CHURCHES[church].name.ko} 설교 요약</h2>
      <p className="hist-note">
        AI가 설교 녹취록을 정리한 글이라 틀린 곳이 있을 수 있어요. iPhone 카카오톡에서
        내려받은 파일을 찾기 어려우시면 Safari에서 이 페이지를 열고 다시 로그인해 주세요.{" "}
        <a href="/about">Sermorizer 소개</a>
      </p>
      <ul className="hist-list">
        {summaries.map((s, i) => (
          <li key={s.id}>
            <div className="hist-meta">
              <span className="hist-title">{s.title}</span>
              <span className="hist-date">{formatServiceDate(s.serviceDate)}</span>
            </div>
            {s.langs.map((l) => (
              <div key={l} className="hist-btns">
                <a className="hist-dl" href={`/read/${s.id}?lang=${l}`}>
                  {LANG_NAME[l]} 읽기
                </a>
                <a className="hist-dl" href={`/read/${s.id}/${encodeURIComponent(fileName(s, l))}?lang=${l}&k=${keys[i]}`}>
                  내려받기
                </a>
              </div>
            ))}
          </li>
        ))}
      </ul>
      {summaries.length === 0 && <p className="hist-note">아직 올라온 요약이 없어요.</p>}
      <SignOutButton />
    </main>
  );
}
