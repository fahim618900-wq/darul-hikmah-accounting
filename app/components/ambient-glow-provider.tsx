"use client";

import { useEffect, useState } from "react";

type SuccessDetail = { title?: string; description?: string };
type SuccessState = SuccessDetail & { id: number };

export default function AmbientGlowProvider() {
  const [success, setSuccess] = useState<SuccessState | null>(null);

  useEffect(() => {
    let sequence = 0;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    const onSuccess = (event: Event) => {
      const detail = (event as CustomEvent<SuccessDetail>).detail || {};
      if (hideTimer) clearTimeout(hideTimer);
      setSuccess({
        id: ++sequence,
        title: detail.title || "সফলভাবে সম্পন্ন হয়েছে!",
        description: detail.description || "আপনার কাজটি সফলভাবে সংরক্ষণ করা হয়েছে।",
      });
      hideTimer = setTimeout(() => setSuccess(null), 2600);
    };
    window.addEventListener("ambient-glow:success", onSuccess);
    return () => {
      window.removeEventListener("ambient-glow:success", onSuccess);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, []);

  if (!success) return null;

  return (
    <div key={success.id} className="ambient-success-overlay" role="status" aria-live="polite">
      <div className="ambient-glow ambient-glow-a" />
      <div className="ambient-glow ambient-glow-b" />
      <div className="ambient-glow ambient-glow-c" />
      <div className="ambient-success-content">
        <div className="ambient-success-icon">
          <svg viewBox="0 0 52 52" fill="none" aria-hidden="true">
            <circle className="ambient-check-circle" cx="26" cy="26" r="22" />
            <path className="ambient-check-mark" d="m15 26.5 7.2 7.2L37.5 18" />
          </svg>
        </div>
        <div className="ambient-success-title">{success.title}</div>
        <div className="ambient-success-description">{success.description}</div>
        <div className="ambient-success-progress"><span /></div>
      </div>
    </div>
  );
}
