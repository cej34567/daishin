"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const MENUS = [
  { href: "/", label: "흐름도" },
  { href: "/logic", label: "로직 등록" },
  { href: "/review", label: "영향도·간소화" },
];

export default function NavBar() {
  const pathname = usePathname();

  return (
    <header className="border-b border-gray-300 bg-white">
      <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between px-6">
        <Link href="/" className="text-base font-semibold text-accent">
          데이터 원천 추적기
        </Link>
        <nav className="flex gap-6 text-sm">
          {MENUS.map((menu) => {
            const active = menu.href === "/" ? pathname === "/" : pathname.startsWith(menu.href);
            return (
              <Link
                key={menu.href}
                href={menu.href}
                className={
                  active
                    ? "font-semibold text-accent underline underline-offset-8 decoration-2"
                    : "text-gray-700 hover:text-accent"
                }
              >
                {menu.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
