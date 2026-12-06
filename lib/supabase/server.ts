import { cache } from "react";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * একই রিকোয়েস্টে layout + page + helper সবাই একই client পায়, আর
 * auth.getUser() (যা প্রতিবার Supabase-এ নেটওয়ার্ক কল করে) মাত্র একবার চলে।
 * ফলে পেজে ঢোকার অপেক্ষা কমে। (মিডলওয়্যার আলাদাভাবে প্রতিবার যাচাই করে — নিরাপত্তা অপরিবর্তিত।)
 */
export const createClient = cache(async () => {
  const cookieStore = await cookies();

  const client = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(
          cookiesToSet: { name: string; value: string; options: CookieOptions }[]
        ) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Server Component থেকে কল করলে এটা কাজ করে না
          }
        },
      },
    }
  );

  const originalGetUser = client.auth.getUser.bind(client.auth);
  let pending: ReturnType<typeof originalGetUser> | null = null;
  (client.auth as any).getUser = (...args: any[]) => {
    if (args.length > 0) return (originalGetUser as any)(...args);
    if (!pending) pending = originalGetUser();
    return pending;
  };

  return client;
});
