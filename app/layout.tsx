import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Service Booking",
  description: "A service-booking platform, built one lesson at a time.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
