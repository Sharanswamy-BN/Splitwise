import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Splitwise Settlement Discovery Engine",
  description:
    "Why shared expenses stay open past 7 days — public-conversation discovery for Splitwise.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
