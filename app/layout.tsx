import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Viva Boss",
  description: "Adaptive mock viva practice and personalised revision.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
