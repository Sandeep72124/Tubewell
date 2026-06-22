import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "State Tubewells IoT Monitoring",
  description: "Real-time tubewell monitoring dashboard",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-[#060d1f] antialiased">
        {children}
      </body>
    </html>
  );
}