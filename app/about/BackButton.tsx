"use client";

/** Back to wherever they came from: a link to /read would lose an unused invite. */
export function BackButton() {
  return (
    <button
      type="button"
      className="session-btn"
      onClick={() => (history.length > 1 ? history.back() : location.assign("/read"))}
    >
      돌아가기
    </button>
  );
}
