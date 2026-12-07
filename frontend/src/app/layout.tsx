import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { FloatingAIAgent } from "@/components/FloatingAIAgent";
import { MobileBottomNav } from "@/components/MobileBottomNav";

export const metadata: Metadata = {
  title: "RAJ ASSOCIATES | AI Real Estate Transaction Agent — Made by Raj",
  description:
    "RAJ ASSOCIATES (Made by Raj): AI-powered broker-free real estate marketplace across India and Dubai/UAE. Discover, compare, negotiate, and coordinate directly with owners and developers.",
  manifest: "/manifest.json",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#0F172A",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A] pb-14 md:pb-0">
        <AppProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <FloatingAIAgent />
          <MobileBottomNav />
        </AppProvider>
      </body>
    </html>
  );
}
