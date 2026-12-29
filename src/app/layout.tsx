import type { Metadata } from "next";
import Script from "next/script";
import {
  JetBrains_Mono,
  Lora,
  Newsreader,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { MotionAndThemeRoot } from "@/components/ui/MotionAndThemeRoot";
import "./globals.css";

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
  display: "swap",
});

const lora = Lora({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  style: ["normal", "italic"],
  variable: "--font-lora",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Suka Cerita — Ahmad Farel",
    template: "%s | Suka Cerita",
  },
  description:
    "Katalog dan ruang baca online untuk cerpen, novel, puisi, dan buku karya Ahmad Farel.",
};

const THEME_PREPAINT_SCRIPT = `(function(){try{if(localStorage.getItem('suka_cerita_site_theme_v1')==='night'){document.documentElement.setAttribute('data-theme','night');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${newsreader.variable} ${lora.variable} ${plusJakarta.variable} ${jetbrainsMono.variable} h-full`}
    >
      <body className="min-h-full flex flex-col bg-cream text-ink antialiased">
        <Script
          id="suka-cerita-theme-prepaint"
          strategy="beforeInteractive"
        >
          {THEME_PREPAINT_SCRIPT}
        </Script>
        <MotionAndThemeRoot>
          <ToastProvider>{children}</ToastProvider>
        </MotionAndThemeRoot>
      </body>
    </html>
  );
}
