import type { Metadata } from "next"
import { JetBrains_Mono, Manrope } from "next/font/google"

import { ThemeHotkey } from "@/components/ui/theme"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"

import "./globals.css"

const ui = Manrope({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font-ui" })
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-code" })

export const metadata: Metadata = {
  title: "Userflow",
  description: "See any project as a map of its screens, states and triggers.",
  icons: "/icon.svg",
}

// Sets the theme before first paint. Dark by default: a canvas tool reads best dark.
const themeScript = `(function(){try{var d=localStorage.getItem('theme')!=='light',e=document.documentElement;e.classList.toggle('dark',d);e.style.colorScheme=d?'dark':'light'}catch(e){}})()`

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${ui.variable} ${mono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-sans antialiased">
        <ThemeHotkey />
        <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
        <Toaster position="bottom-center" />
      </body>
    </html>
  )
}
