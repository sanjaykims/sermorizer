/* /about — what Sermorizer is, for a reader who has just been invited. Open
   without signing in, so it names no person, church or sermon. */

import type { Metadata } from "next";
import { BackButton } from "./BackButton";

export const metadata: Metadata = {
  title: "Sermorizer",
  description: "설교 녹취록을 휴대폰에서 읽기 좋은 글로 정리하는 앱이에요.",
  robots: { index: false, follow: false },
  manifest: null,
};

export default function AboutPage() {
  return (
    <main className="wrap reader about">
      <h1>Sermorizer</h1>
      <p className="about-name">
        <b>Sermon</b> 설교
        <br />
        <b>Summarizer</b> 요약자
        <br />두 가지의 결합, <b>Sermorizer</b>
      </p>
      <p>
        Sermorizer는 한 시간 남짓한 설교를 휴대폰에서 읽기 좋은 한 편의 글로 정리하는
        앱이에요.
      </p>
      <p>
        설교를 대신하려는 글이 아니에요. 들은 말씀을 한 주 동안 다시 떠올리고, 함께 듣지
        못한 분과 나누도록 돕는 글이에요.
      </p>

      <h2>왜 만들었나요</h2>
      <p>
        2026년 5월, 교회에서 성경 66권의 숲을 보는 세미나가 있었어요. 두 시간 반 동안 최선을
        다해 들었는데도 머릿속에 훤히 그려지지는 않았어요. 그래서 AI로 요약본을 만들어 수시로
        읽으며 머릿속에 넣기로 했어요. 매번 손으로 하던 그 일을 앱으로 만든 것이
        Sermorizer예요.
      </p>

      <h2>이렇게 동작해요</h2>
      <ol className="about-flow">
        <li>
          <b>설교 영상이나 녹음</b>
          유튜브에 올라온 설교 영상은 소리 파일(mp3)로 바꿔요.
        </li>
        <li>
          <b>글자로 옮기기</b>
          클로바노트가 설교를 받아 적어 녹취록을 만들어요.
        </li>
        <li>
          <b>Sermorizer가 정리</b>
          AI(Claude)가 녹취록을 읽고 본문 말씀, 예화, 적용을 설교하신 흐름대로 풀어 써요.
        </li>
        <li>
          <b>휴대폰에서 읽기</b>
          바로 읽거나 파일로 내려받아요. 영어와 중국어로 옮긴 글도 있어요.
        </li>
      </ol>

      <h2>요약에는 설교만 담아요</h2>
      <p>
        설교를 주제별로 나누어 풀어 쓰고, 마지막에 핵심을 짧게 모아 한눈에 볼 수 있게 해요.
        기도, 찬양, 광고 같은 예배의 다른 순서는 넣지 않아요.
      </p>

      <h2>초대받은 분은 이렇게 쓰세요</h2>
      <ul>
        <li>교회를 고르고 설교마다 <b>읽기</b>를 누르면 바로 열려요.</li>
        <li><b>내려받기</b>를 누르면 파일로 저장돼요. 저장한 파일은 로그인 없이도 열려요.</li>
        <li>설교 요약은 초대받은 분만 로그인해서 볼 수 있어요.</li>
      </ul>

      <h2>알아 두세요</h2>
      <p>
        AI가 정리한 글이라 이름, 숫자, 성경 구절이 틀릴 수 있어요. 다른 분께 전하시기 전에
        한 번 확인해 주세요. 틀린 곳을 찾으시면 초대해 주신 분께 알려 주세요.
      </p>
      <BackButton />
    </main>
  );
}
