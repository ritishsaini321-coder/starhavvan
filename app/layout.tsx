import type { Metadata } from "next";
import "../src/index.css";

export const metadata: Metadata = {
  title: "Starhaven",
  description: "A multiplayer colony board game for 2 to 4 players. Credits are play money only.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
