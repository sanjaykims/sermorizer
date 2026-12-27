"use client";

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
      setErr(e instanceof Error ? e.message : "잠시 뒤에 다시 해 주세요.");
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-mark" aria-hidden="true">
          <span />
        </div>
        <h1>설교 요약</h1>
        <p className="auth-sub">
          {invite
            ? "앞으로 쓰실 아이디와 비밀번호를 정해 주세요."
            : spentInvite
              ? "이미 쓴 링크이거나 기한이 지났어요. 아이디가 있으시면 로그인해 주세요."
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
        {!invite && (
          <p className="auth-hint">
            비밀번호를 잊으셨으면 초대해 주신 분께 새 링크를 받아 주세요.
          </p>
        )}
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
        void api("/api/auth/logout", { method: "POST" }).then(() =>
          window.location.replace("/read"),
        );
      }}
    >
      로그아웃
    </button>
  );
}
