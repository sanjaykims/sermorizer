"use client";

/** Shown when the database can't be reached while /read loads. */
export default function ReadError() {
  return (
    <div className="auth-shell">
      <div className="auth-card">
        <h1>Sermorizer</h1>
        <p className="auth-sub">잠시 문제가 생겼어요. 조금 뒤에 다시 열어 주세요.</p>
        <button
          type="button"
          className="auth-btn auth-btn-primary"
          onClick={() => window.location.reload()}
        >
          다시 열기
        </button>
      </div>
    </div>
  );
}
