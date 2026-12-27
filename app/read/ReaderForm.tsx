"use client";

import Link from "next/link";
import { useState } from "react";
import { apiFetch as api } from "@/lib/api";

/** Join with an invite (choose an ID and password), or sign in without one. */
export function ReaderForm({
  invite,
  spentInvite,
}: {
  invite?: string;
  spentInvite?: boolean;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (invite && password !== confirm) {
      setErr("두 비밀번호가 서로 달라요.");
      return;
    }
    setErr(null);
    setBusy(true);
    try {
      await api(invite ? "/api/reader/join" : "/api/reader/login", {
        method: "POST",
        body: { invite, username, password },
      });
      window.location.replace("/read");
    } catch (e) {
      // Our own messages are Korean; a dropped connection's is the browser's.
      const msg = e instanceof Error ? e.message : "";
      setErr(/[가-힣]/.test(msg) ? msg : "연결이 끊겼어요. 잠시 뒤에 다시 해 주세요.");
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
      <form className="auth-card reader-form" onSubmit={submit}>
        <div className="auth-mark" aria-hidden="true">
          <span />
        </div>
        <h1>Sermorizer</h1>
        <p className="auth-sub">
          {invite
            ? "앞으로 쓰실 아이디와 비밀번호를 정해 주세요."
            : spentInvite
              ? "이미 사용됐거나 기한이 지난 링크예요. 아이디가 있으시면 로그인해 주세요."
              : "아이디와 비밀번호로 로그인해 주세요."}
        </p>
        <label className="auth-label" htmlFor="reader-id">
          아이디
        </label>
        <input
          id="reader-id"
          className="auth-input"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder={invite ? "영문자나 숫자로 4자 이상" : undefined}
        />
        <label className="auth-label" htmlFor="reader-pw">
          비밀번호
        </label>
        <input
          id="reader-pw"
          className="auth-input"
          type="password"
          autoComplete={invite ? "new-password" : "current-password"}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={invite ? "8자 이상" : undefined}
        />
        {invite && (
          <>
            <label className="auth-label" htmlFor="reader-pw2">
              비밀번호 한 번 더
            </label>
            <input
              id="reader-pw2"
              className="auth-input"
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </>
        )}
        {err && (
          <p className="auth-err" role="alert">
            {err}
          </p>
        )}
        <button type="submit" className="auth-btn auth-btn-primary" disabled={busy}>
          {invite ? "아이디 만들기" : "로그인"}
        </button>
        <p className="auth-hint">
          {invite ? (
            <>
              이미 아이디를 만드셨으면 <Link href="/read">로그인</Link>해 주세요.
            </>
          ) : (
            "비밀번호를 잊으셨으면 초대해 주신 분께 새 링크를 받아 주세요."
          )}
        </p>
        <p className="auth-hint">
          <Link href="/about">Sermorizer가 무엇인가요?</Link>
        </p>
      </form>
    </div>
  );
}

export function SignOutButton() {
  return (
    <button
      type="button"
      className="session-btn"
      onClick={() => {
        api("/api/auth/logout", { method: "POST" }).then(
          () => window.location.replace("/read"),
          () => window.alert("로그아웃하지 못했어요. 잠시 뒤에 다시 해 주세요."),
        );
      }}
    >
      로그아웃
    </button>
  );
}
