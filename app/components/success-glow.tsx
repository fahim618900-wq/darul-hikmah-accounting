"use client";

import { useEffect, useState } from "react";

type GlowDetail = { title?: string; description?: string; duration?: number };

export function showSuccessGlow(
  title = "সফলভাবে সম্পন্ন হয়েছে",
  description = "আপনার কাজটি সফলভাবে সংরক্ষণ করা হয়েছে"
) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<GlowDetail>("dh-success-glow", {
    detail: { title, description, duration: 2600 },
  }));
}

function getSuccessCopy(url: string) {
  const path = new URL(url, window.location.origin).pathname;
  const table = path.split("/rest/v1/")[1]?.split("/")[0] || "";
  if (table === "students") {
    return { title: "শিক্ষার্থী ভর্তি সফল!", description: "নতুন শিক্ষার্থীর তথ্য সফলভাবে সংরক্ষণ করা হয়েছে।" };
  }
  if (table === "payments") {
    return { title: "পেমেন্ট সফল!", description: "পেমেন্টটি সফলভাবে সম্পন্ন ও সংরক্ষণ করা হয়েছে।" };
  }
  if (table === "incomes") {
    return { title: "আয় সংরক্ষণ সফল!", description: "আয়ের তথ্য সফলভাবে সংরক্ষণ করা হয়েছে।" };
  }
  if (table === "expenses") {
    return { title: "ব্যয় সংরক্ষণ সফল!", description: "ব্যয়ের তথ্য সফলভাবে সংরক্ষণ করা হয়েছে।" };
  }
  if (table === "events") {
    return { title: "ইভেন্টের কাজ সফল!", description: "ইভেন্টের তথ্য সফলভাবে সংরক্ষণ করা হয়েছে।" };
  }
  return { title: "কাজ সফলভাবে সম্পন্ন হয়েছে!", description: "আপনার পরিবর্তনগুলো সফলভাবে সংরক্ষণ করা হয়েছে।" };
}

export default function SuccessGlow() {
  const [message, setMessage] = useState<GlowDetail | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let debounceTimer: ReturnType<typeof setTimeout> | undefined;

    const onSuccess = (event: Event) => {
      const detail = (event as CustomEvent<GlowDetail>).detail || {};
      setMessage(detail);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setMessage(null), detail.duration || 2600);
    };

    window.addEventListener("dh-success-glow", onSuccess);

    // সব পেজে Supabase-এর সফল database write শনাক্ত করে একই অ্যানিমেশন দেখায়।
    const originalFetch = window.fetch;
    window.fetch = async (...args: Parameters<typeof fetch>) => {
      const response = await originalFetch.apply(window, args);
      try {
        const request = args[0];
        const requestUrl = typeof request === "string"
          ? request
          : request instanceof URL
            ? request.href
            : request.url;
        const method = (args[1]?.method || (request instanceof Request ? request.method : "GET")).toUpperCase();
        if (
          response.ok &&
          ["POST", "PATCH", "PUT", "DELETE"].includes(method) &&
          requestUrl.includes("/rest/v1/")
        ) {
          const copy = getSuccessCopy(requestUrl);
          if (debounceTimer) clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => showSuccessGlow(copy.title, copy.description), 350);
        }
      } catch {
        // অ্যানিমেশন শনাক্তকরণ ব্যর্থ হলেও মূল নেটওয়ার্ক অনুরোধ অপরিবর্তিত থাকবে।
      }
      return response;
    };

    return () => {
      window.removeEventListener("dh-success-glow", onSuccess);
      if (timer) clearTimeout(timer);
      if (debounceTimer) clearTimeout(debounceTimer);
      window.fetch = originalFetch;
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
