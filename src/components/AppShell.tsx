"use client";

import { useState, useEffect, useRef } from "react";
import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes,
  LayoutDashboard,
  PackagePlus,
  ShoppingCart,
  FileBarChart2,
  DollarSign,
  ClipboardList,
  Truck,
  Settings,
  LogOut,
  X,
  ChevronDown,
  LayoutGrid,
} from "lucide-react";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
};

const ownerNav: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventory", icon: Boxes },
  { href: "/orders", label: "Orders", icon: PackagePlus },
  { href: "/sales", label: "Sales", icon: ShoppingCart },
  { href: "/financial", label: "Financial", icon: DollarSign },
  { href: "/reports", label: "Reports", icon: FileBarChart2 },
  { href: "/activity-logs", label: "Activity Logs", icon: ClipboardList },
  { href: "/suppliers", label: "Suppliers", icon: Truck },
  { href: "/settings", label: "Settings", icon: Settings },
];

const staffNav: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventory", icon: Boxes },
  { href: "/orders", label: "Orders", icon: PackagePlus },
  { href: "/sales", label: "Sales", icon: ShoppingCart },
  { href: "/settings", label: "Settings", icon: Settings },
];

// Primary bottom tabs (mobile only)
const ownerPrimaryTabs: NavItem[] = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventory", icon: Boxes },
  { href: "/sales", label: "Sales", icon: ShoppingCart },
  { href: "/financial", label: "Financial", icon: DollarSign },
];

const staffPrimaryTabs: NavItem[] = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventory", icon: Boxes },
  { href: "/orders", label: "Orders", icon: PackagePlus },
  { href: "/sales", label: "Sales", icon: ShoppingCart },
];

function getMoreMenuItems(isOwner: boolean): NavItem[] {
  const nav = isOwner ? ownerNav : staffNav;
  const primaryHrefs = new Set((isOwner ? ownerPrimaryTabs : staffPrimaryTabs).map(t => t.href));
  return nav.filter(item => !primaryHrefs.has(item.href));
}

function NavIconBox({
  icon: Icon,
  active = false,
  accent = false,
  onDark = false,
}: {
  icon: React.ComponentType<{ className?: string; size?: number }>;
  active?: boolean;
  accent?: boolean;
  onDark?: boolean;
}) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-lg p-1.5 ${
        onDark
          ? "bg-white/15"
          : active
            ? "bg-slate-900"
            : accent
              ? "bg-amber-500"
              : "bg-slate-100"
      }`}
    >
      <Icon
        className={`h-4 w-4 ${
          onDark || active || accent ? "text-white" : "text-slate-500"
        }`}
        size={16}
      />
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const role = session?.user?.role;
  const fullName = session?.user?.fullName ?? "User";
  const isOwner = role === "OWNER";
  const nav = isOwner ? ownerNav : staffNav;
  const primaryTabs = isOwner ? ownerPrimaryTabs : staffPrimaryTabs;
  const moreMenuItems = getMoreMenuItems(isOwner);
  const moreMenuHrefs = new Set(moreMenuItems.map(item => item.href));
  const isMoreSectionActive = moreMenuHrefs.has(pathname);

  // Close profile dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);



  // Prevent body scroll when more menu is open
  useEffect(() => {
    document.body.style.overflow = moreOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [moreOpen]);

  // Close more menu on route change
  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  const initials = fullName
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();

  return (
    <div className="min-h-screen bg-gray-50">
      {/* ── Top Navigation Bar ── */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200/80 shadow-sm">
        <div className="flex items-center justify-between px-3 sm:px-4 h-14">

          {/* Left: Logo */}
          <div className="flex items-center gap-2">
            <Link href="/" className="flex items-center gap-2 select-none">
              <NavIconBox icon={Boxes} active />
              <span className="font-serif font-bold text-slate-900 text-sm leading-tight hidden sm:block">
                Apex Building
                <span className="block text-[11px] font-normal text-slate-500 font-sans">
                  Accessories &amp; Hardware
                </span>
              </span>
            </Link>
          </div>

          {/* Center: Desktop Nav Links (lg and above) */}
          <nav className="hidden lg:flex items-center gap-0.5">
            {nav.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                    active
                      ? "text-slate-900"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <NavIconBox icon={Icon} active={active} />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right: Settings + Profile */}
          <div className="flex items-center gap-1 sm:gap-2">
            <Link
              href="/settings"
              className="rounded-lg transition-colors"
              aria-label="Settings"
            >
              <NavIconBox icon={Settings} active={pathname === "/settings"} />
            </Link>

            <div className="relative" ref={profileRef}>
            <button
              onClick={() => setProfileOpen(!profileOpen)}
              className="flex items-center gap-2 px-2 sm:px-3 py-1.5 rounded-xl hover:bg-gray-100 transition-colors"
              aria-label="Profile menu"
            >
              {/* Avatar circle with initials */}
              <div className="w-7 h-7 bg-gradient-to-br from-slate-700 to-slate-900 rounded-full flex items-center justify-center shrink-0">
                <span className="text-white text-[10px] font-bold">{initials}</span>
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold text-slate-900 leading-none truncate max-w-[100px]">{fullName}</p>
                <p className="text-[10px] text-slate-400 leading-none mt-0.5 capitalize">
                  {role?.toLowerCase() ?? "staff"}
                </p>
              </div>
              <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${profileOpen ? "rotate-180" : ""}`} />
            </button>

            {profileOpen && (
              <div className="absolute right-0 top-full mt-2 w-52 bg-white border border-gray-200 rounded-2xl shadow-xl py-2 z-50 animate-in fade-in slide-in-from-top-1">
                <div className="px-4 py-3 border-b border-gray-100">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-gradient-to-br from-slate-700 to-slate-900 rounded-full flex items-center justify-center shrink-0">
                      <span className="text-white text-xs font-bold">{initials}</span>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900 truncate">{fullName}</p>
                      <p className="text-xs text-slate-400 capitalize">{role?.toLowerCase()}</p>
                    </div>
                  </div>
                </div>
                <div className="pt-1">
                  <button
                    onClick={() => signOut({ callbackUrl: "/login" })}
                    className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              </div>
            )}
            </div>
          </div>
        </div>
      </header>

      {/* ── Page Content ── */}
      <main className="pt-14 min-h-screen pb-24 lg:pb-0">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-6 py-4 sm:py-6">
          {children}
        </div>
      </main>

      {/* ── Mobile: More menu + bottom tab bar ── */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-slate-900/40 backdrop-blur-[2px]"
          onClick={() => setMoreOpen(false)}
          aria-hidden="true"
        />
      )}

      {moreOpen && (
        <div className="fixed bottom-[5.25rem] right-3 z-50 lg:hidden flex max-h-[58vh] flex-col items-end gap-2.5 overflow-y-auto pb-1 pl-4">
          {moreMenuItems.map(({ href, label, icon: Icon }, index) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMoreOpen(false)}
                style={{ animationDelay: `${index * 55}ms` }}
                className={`flex min-w-[11.5rem] items-center gap-3 rounded-2xl border px-4 py-3.5 text-sm font-bold shadow-[0_8px_30px_rgba(15,23,42,0.14)] backdrop-blur-md transition-all animate-in fade-in slide-in-from-bottom-4 duration-300 active:scale-[0.97] ${
                  active
                    ? "border-slate-700 bg-slate-900 text-white shadow-slate-900/25"
                    : "border-white/80 bg-white/95 text-slate-800 hover:-translate-y-0.5 hover:shadow-[0_12px_36px_rgba(15,23,42,0.18)]"
                }`}
              >
                <span className="shrink-0">
                  <NavIconBox icon={Icon} onDark={active} />
                </span>
                <span className="truncate">{label}</span>
              </Link>
            );
          })}
        </div>
      )}

      {/* Mobile bottom tab bar */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-50 lg:hidden"
        aria-label="Main navigation"
      >
        <div className="mx-auto max-w-lg px-3 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-5 gap-1 rounded-[1.75rem] border border-slate-200/90 bg-white/95 p-1.5 shadow-[0_-10px_40px_rgba(15,23,42,0.1)] backdrop-blur-xl">
            {primaryTabs.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className={`relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2.5 transition-all active:scale-95 ${
                    active
                      ? "bg-slate-900 text-white shadow-md shadow-slate-900/20"
                      : "text-slate-400 hover:bg-slate-50 hover:text-slate-700"
                  }`}
                >
                  <Icon size={active ? 22 : 20} />
                  <span className="truncate max-w-full text-[10px] font-bold leading-none">{label}</span>
                </Link>
              );
            })}

            <button
              type="button"
              onClick={() => setMoreOpen(prev => !prev)}
              aria-label="More pages"
              aria-expanded={moreOpen}
              className={`relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2.5 transition-all active:scale-95 ${
                moreOpen || isMoreSectionActive
                  ? "bg-slate-900 text-white shadow-md shadow-slate-900/25 ring-2 ring-amber-300/60"
                  : "bg-amber-500 text-white shadow-md shadow-amber-500/30 hover:bg-amber-600"
              }`}
            >
              {moreOpen ? (
                <>
                  <X size={22} strokeWidth={2.5} />
                  <span className="truncate max-w-full text-[10px] font-extrabold leading-none">Close</span>
                </>
              ) : (
                <>
                  <LayoutGrid size={22} strokeWidth={2.5} />
                  <span className="truncate max-w-full text-[10px] font-extrabold leading-none">More</span>
                </>
              )}
            </button>
          </div>
        </div>
      </nav>
    </div>
  );
}
