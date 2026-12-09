import type { Metadata } from "next";
import NavBar from "@/components/NavBar";
import "./globals.css";

export const metadata: Metadata = {
  title: "데이터 원천 추적기",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <NavBar />
        <main className="mx-auto max-w-[1280px] px-6 py-6">{children}</main>
      </body>
    </html>
  );
}
