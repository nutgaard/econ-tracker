import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Formue",
  description: "Oversikt over formuesutvikling",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="nb">
      <body>{children}</body>
    </html>
  );
}
