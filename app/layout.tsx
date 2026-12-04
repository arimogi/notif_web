import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MyNotif — Notification Inbox",
  description: "A lightweight notification receiver powered by Next.js and Neon.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
