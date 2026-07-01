import type { Metadata } from "next";
import { JetBrains_Mono } from "next/font/google";
import "@/styles/globals.css";
import { Providers } from "./providers";
import AmbientBackground from "@/components/effects/AmbientBackground";

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title:       "Synapse — AI Memory Visualizer",
  description: "Interactive visual debugger for AI conversation memory",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className={`${jetbrainsMono.variable} font-sans antialiased`}>
        {/* Ambient node field lives at z-0; all UI is z-[1] and above */}
        <AmbientBackground />
        <div className="relative z-[1] h-full">
          <Providers>{children}</Providers>
        </div>
      </body>
    </html>
  );
}
