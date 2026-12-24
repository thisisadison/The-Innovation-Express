import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "The Innovation Express — Fast-Track Submission Portal",
  description:
    "Institutional-email-verified fast-track research paper submission portal for The Innovation journal family.",
  icons: {
    icon: [
      { url: "/assets/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/assets/favicon-64.png", sizes: "64x64", type: "image/png" },
    ],
    apple: [
      { url: "/assets/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        <Navbar />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-slate-200 bg-white py-6 mt-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <p>
              The Innovation Express &mdash; Fast-Track Portal for{" "}
              <span className="font-medium text-slate-700">The Innovation</span>{" "}
              Journal Family
            </p>
            <p>
              Stage 1: Institutional Email Domain Verification &bull; Confidential Manuscripts
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
