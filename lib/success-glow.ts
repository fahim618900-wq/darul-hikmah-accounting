export function showSuccessGlow(title?: string, description?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("dh-success-glow", {
    detail: {
      title: title || "সফলভাবে সম্পন্ন হয়েছে",
      description: description || "আপনার কাজটি সফলভাবে সংরক্ষণ করা হয়েছে",
      duration: 2600,
    },
  }));
}
