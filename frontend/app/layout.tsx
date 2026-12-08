import type { Metadata, Viewport } from "next";
import "@fontsource-variable/anek-latin/wdth.css";
import "@fontsource-variable/anek-devanagari/wdth.css";
import "leaflet/dist/leaflet.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Monsoon Shield Jabalpur",
  description: "See which streets of Jabalpur flood in a storm, check the forecast, and report open drain chambers.",
};

export const viewport: Viewport = { themeColor: "#0d4a3e" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
