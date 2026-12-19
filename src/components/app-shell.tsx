"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "../app/actions";

const navigation = [
  ["/", "Tổng quan"], ["/discover", "Tìm khách hàng"], ["/leads", "Khách hàng đã lưu"],
  ["/tasks", "Liên hệ & công việc"], ["/system-status", "Cài đặt hệ thống"],
] as const;

export function AppShell({ actorName, children }: { actorName: string | null; children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname.startsWith("/r/") || pathname.startsWith("/demo/")) return <>{children}</>;
  return <div className="min-h-screen md:flex">
    {actorName && <aside className="bg-[#12233d] text-white p-4 md:sticky md:top-0 md:h-screen md:w-60 md:p-5 flex flex-col gap-5 shrink-0">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-3 font-bold tracking-wide text-sm">
          <span className="rounded-lg bg-blue-500 w-9 h-9 grid place-items-center text-lg" aria-hidden="true">S</span>SAOBEO LEAD
        </Link>
        <form action={logout} className="md:hidden"><button className="text-xs text-slate-200 underline">Đăng xuất</button></form>
      </div>
      <nav aria-label="Điều hướng chính" className="flex md:flex-col gap-1 overflow-x-auto pb-1">
        {navigation.map(([href, label]) => {
          const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
          return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`whitespace-nowrap rounded-lg px-3 py-2.5 text-sm ${active ? "bg-white/15 text-white font-semibold" : "text-slate-300 hover:bg-white/10 hover:text-white"}`}>{label}</Link>;
        })}
      </nav>
      <div className="hidden md:block mt-auto border-t border-white/15 pt-4 text-sm text-slate-300">
        <p className="truncate" title={actorName}>{actorName}</p>
        <form action={logout}><button className="mt-2 text-xs underline">Đăng xuất</button></form>
      </div>
    </aside>}
    <main className="min-w-0 flex-1 w-full p-4 md:p-8 max-w-[1600px]">{children}</main>
  </div>;
}
