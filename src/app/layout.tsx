import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AppQueryProvider } from "@/lib/query/provider";
import { ToastProvider } from "@/components/feedback";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: {
    default: `${process.env.NEXT_PUBLIC_PRODUCT_NAME || "Veridian Workspace"} — Modular Business Operating System`,
    template: `%s · ${process.env.NEXT_PUBLIC_PRODUCT_NAME || "Veridian Workspace"}`,
  },
  description:
    "Multi-tenant modular SaaS platform uniting HR, Payroll, CRM, LMS, Recruitment, Equipment, Reception, Staff Tasks, and Finance in isolated organization workspaces.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <AppQueryProvider>
          <ToastProvider>{children}</ToastProvider>
        </AppQueryProvider>
      </body>
    </html>
  );
}
