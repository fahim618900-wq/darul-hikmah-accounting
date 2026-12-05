export function announceSuccess(title: string, description?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("ambient-glow:success", {
      detail: { title, description },
    })
  );
}
