import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Campus Table · MPSTME Mumbai",
  description: "Compare campus food, reserve your lunch and organise event meals.",
  icons: { icon: "/campus-icon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
