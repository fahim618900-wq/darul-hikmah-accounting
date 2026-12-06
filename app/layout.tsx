import type { Metadata, Viewport } from "next";
import "./globals.css";
import PwaRegister from "./pwa-register";
import SuccessGlow from "./components/success-glow";

export const metadata: Metadata = {
  title: "দারুল হিকমাহ মডেল মাদ্রাসা - হিসাব ব্যবস্থাপনা",
  description: "মাদ্রাসার আয়-ব্যয় ব্যবস্থাপনা সিস্টেম",
  applicationName: "দারুল হিকমাহ হিসাব",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    title: "দারুল হিকমাহ",
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f766e",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="bn">
      <body>
        {children}
        <SuccessGlow />
        <PwaRegister />
      </body>
    </html>
  );
}
