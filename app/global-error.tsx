"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="bn">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
          background: "#f8fafc",
          color: "#0f172a",
          fontFamily:
            '"Noto Sans Bengali", "Inter", system-ui, -apple-system, sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: 420,
            width: "100%",
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: 24,
            padding: "32px 24px",
            textAlign: "center",
            boxShadow: "0 10px 30px rgba(15,23,42,.08)",
          }}
        >
          <h1 style={{ fontSize: 20, margin: "0 0 10px", color: "#b91c1c" }}>
            সিস্টেমে গুরুতর সমস্যা হয়েছে
          </h1>
          <p style={{ margin: "0 0 8px", fontSize: 14, color: "#475569", lineHeight: 1.7 }}>
            অ্যাপটি লোড করা যায়নি। আপনার ডেটা নিরাপদ আছে।
          </p>
          <p style={{ margin: 0, fontSize: 14, color: "#475569", lineHeight: 1.7 }}>
            আবার চেষ্টা করুন, সমস্যা থাকলে Admin-কে জানান।
          </p>
          {error.digest && (
            <p style={{ marginTop: 12, fontFamily: "monospace", fontSize: 11, color: "#64748b" }}>
              ত্রুটি কোড: {error.digest}
            </p>
          )}
          <button
            type="button"
            onClick={() => reset()}
            style={{
              marginTop: 20,
              width: "100%",
              border: 0,
              borderRadius: 14,
              padding: "13px 16px",
              fontSize: 15,
              fontWeight: 600,
              background: "#0f766e",
              color: "#ffffff",
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            আবার চেষ্টা করুন
          </button>
          <a
            href="/dashboard"
            style={{
              display: "block",
              marginTop: 10,
              padding: "12px 16px",
              borderRadius: 14,
              border: "1px solid #e2e8f0",
              color: "#334155",
              fontSize: 14,
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            ড্যাশবোর্ডে যান
          </a>
        </div>
      </body>
    </html>
  );
}
