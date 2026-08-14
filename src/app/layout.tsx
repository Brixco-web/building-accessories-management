import type { Metadata } from "next";
import "./globals.css";
import { SessionProviderWrapper } from "@/components/SessionProviderWrapper";
import { QueryProvider } from "@/components/QueryProvider";

export const metadata: Metadata = {
  title: "Apex Building Accessories — Shop Management",
  description: "Professional stock and inventory management system for Apex Building Accessories shop.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        <QueryProvider>
          <SessionProviderWrapper>{children}</SessionProviderWrapper>
        </QueryProvider>
      </body>
    </html>
  );
}
