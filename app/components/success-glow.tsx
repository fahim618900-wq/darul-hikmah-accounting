"use client";

import { useEffect, useState } from "react";

type GlowDetail = { title?: string; description?: string; duration?: number };

export function showSuccessGlow(title = "সফলভাবে সম্পন্ন হয়েছে", description = "আপনার কাজটি সফলভাবে সংরক্ষণ করা হয়েছে") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<GlowDetail>("dh-success-glow", {
    detail: { title, description, duration: 2600 },
  }));
}

export default function SuccessGlow() {
  const [message, setMessage] = useState<GlowDetail | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onSuccess = (event: Event) => {
      const detail = (event as CustomEvent<GlowDetail>).detail || {};
      setMessage(detail);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setMessage(null), detail.duration || 2600);
    };
    window.addEventListener("dh-success-glow", onSuccess);
    return () => {
      window.removeEventListener("dh-success-glow", onSuccess);
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (!message) return null;

  return (
    <div className="dh-success-glow" role="status" aria-live="polite">
      <div className="dh-glow-wash" />
      <div className="dh-glow-orb dh-glow-orb-a" />
      <div className="dh-glow-orb dh-glow-orb-b" />
      <div className="dh-success-content">
        <div className="dh-success-ring">
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <path d="m12 25 8 8 17-18" />
          </svg>
        </div>
        <div className="dh-success-kicker">DARUL HIKMAH · SUCCESS</div>
        <div className="dh-success-title">{message.title || "সফলভাবে সম্পন্ন হয়েছে"}</div>
        <div className="dh-success-description">{message.description || "আপনার কাজটি সফলভাবে সংরক্ষণ করা হয়েছে"}</div>
        <div className="dh-success-progress"><span /></div>
      </div>
    </div>
  );
}
