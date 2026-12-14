import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sarenga · Admin",
  description: "Private content administration for the Sarenga district app.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
