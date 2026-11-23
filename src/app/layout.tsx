import type { Metadata } from "next";
import "./globals.css";
import { SessionProviderWrapper } from "@/components/SessionProviderWrapper";
import { QueryProvider } from "@/components/QueryProvider";

export const metadata: Metadata = {
  title: "Attachris Venturs — Shop Management",
  description: "Professional stock and inventory management system for Attachris Venturs.",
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
