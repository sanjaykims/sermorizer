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
      <div className="about-flow">
        <div>
          <b>설교 녹음 transcript</b>
          <span>+</span>
          <b>노트필기 한 내용 사진</b>
        </div>
        <span>↓</span>
        <b>설교 요약 파일</b>
      </div>
      <p>
        녹취록은 설교를 글자로 옮긴 파일이에요. 노트필기 사진은 있을 때만 함께 넣고, 없으면
        녹취록만으로 만들어요. AI(Claude)가 둘을 읽고 한 편의 글로 정리해요.
      </p>

      <h2>요약에 담기는 것</h2>
      <ul>
        <li>
          <b>설교만:</b> 설교하신 흐름대로 주제를 나누어 풀어 써요. 기도, 찬양, 광고 같은 예배의
          다른 순서는 넣지 않아요.
        </li>
        <li><b>본문 말씀과 예화:</b> 성경 구절과 설교에 나온 이야기를 따로 눈에 띄게 담아요.</li>
        <li><b>필기한 부분:</b> 노트에 적은 내용은 더 강조해요.</li>
        <li><b>한눈에 보기:</b> 마지막에 핵심을 짧게 모아요.</li>
        <li><b>절기에 맞는 색:</b> 사순절, 부활절처럼 절기와 설교에 어울리는 색을 입혀요.</li>
        <li><b>영어와 중국어:</b> 같은 글을 두 언어로도 옮길 수 있어요.</li>
      </ul>

      <h2>초대받은 분은 이렇게 쓰세요</h2>
      <ul>
        <li>교회를 고르고 설교마다 <b>읽기</b>를 누르면 바로 열려요.</li>
        <li><b>내려받기</b>를 누르면 파일로 저장돼요. 저장한 파일은 로그인 없이도 열려요.</li>
        <li>읽기와 내려받기만 할 수 있어서, 잘못 눌러 고치거나 지울 걱정이 없어요.</li>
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
