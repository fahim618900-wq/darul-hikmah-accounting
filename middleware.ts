import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    // স্ট্যাটিক ফাইল ও PWA ফাইল (manifest, service worker, offline পেজ, আইকন)
    // লগইন ছাড়াই পাওয়া যেতে হবে, নইলে অ্যাপ ইনস্টল কাজ করবে না।
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline.html|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
