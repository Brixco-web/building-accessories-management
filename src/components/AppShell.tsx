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
  Menu,
  X,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

const ownerNav = [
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

const staffNav = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventory", icon: Boxes },
  { href: "/orders", label: "Orders", icon: PackagePlus },
  { href: "/sales", label: "Sales", icon: ShoppingCart },
  { href: "/settings", label: "Settings", icon: Settings },
];

// Bottom tab bar shows these links (mobile only)
const mobileTabItems = (isOwner: boolean) =>
  isOwner
    ? [
        { href: "/", label: "Home", icon: LayoutDashboard },
        { href: "/inventory", label: "Inventory", icon: Boxes },
        { href: "/sales", label: "Sales", icon: ShoppingCart },
        { href: "/reports", label: "Reports", icon: FileBarChart2 },
      ]
    : [
        { href: "/", label: "Home", icon: LayoutDashboard },
        { href: "/inventory", label: "Inventory", icon: Boxes },
        { href: "/sales", label: "Sales", icon: ShoppingCart },
        { href: "/settings", label: "Settings", icon: Settings },
      ];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const role = session?.user?.role;
  const fullName = session?.user?.fullName ?? "User";
  const isOwner = role === "OWNER";
  const nav = isOwner ? ownerNav : staffNav;
  const tabItems = mobileTabItems(isOwner);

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



  // Prevent body scroll when drawer is open
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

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

          {/* Left: Hamburger (mobile) + Logo */}
          <div className="flex items-center gap-2">
            {/* Hamburger — only on < lg */}
            <button
              className="lg:hidden p-2 rounded-xl hover:bg-slate-100 text-slate-600 transition-colors"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Brand */}
            <Link href="/" className="flex items-center gap-2 select-none">
              <div className="bg-slate-900 p-1.5 rounded-lg shrink-0">
                <Boxes className="h-4 w-4 text-white" />
              </div>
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
                      ? "bg-slate-900 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right: Profile Dropdown */}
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
                  <Link
                    href="/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-600 hover:bg-gray-50 hover:text-slate-900 transition-colors"
                  >
                    <Settings className="h-4 w-4 text-slate-400" />
                    Settings
                  </Link>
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
      </header>

      {/* ── Mobile Drawer Overlay ── */}
      {/* Backdrop */}
      <div
        className={`fixed inset-0 z-40 lg:hidden transition-all duration-300 ${mobileOpen ? "visible bg-slate-900/50 backdrop-blur-sm" : "invisible bg-transparent"}`}
        onClick={() => setMobileOpen(false)}
      />

      {/* Slide-in Drawer */}
      <aside
        className={`fixed top-0 left-0 bottom-0 z-50 lg:hidden w-72 bg-white shadow-2xl flex flex-col transition-transform duration-300 ease-in-out ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="bg-slate-900 p-2 rounded-xl">
              <Boxes className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="font-serif font-bold text-slate-900 text-sm">Apex Building</p>
              <p className="text-[11px] text-slate-500 font-sans">Accessories &amp; Hardware</p>
            </div>
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* User Info Strip */}
        <div className="mx-4 mt-4 mb-2 bg-slate-50 rounded-2xl px-4 py-3 flex items-center gap-3 border border-slate-100">
          <div className="w-10 h-10 bg-gradient-to-br from-slate-700 to-slate-900 rounded-full flex items-center justify-center shrink-0">
            <span className="text-white text-sm font-bold">{initials}</span>
          </div>
          <div className="overflow-hidden">
            <p className="text-sm font-semibold text-slate-900 truncate">{fullName}</p>
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold mt-0.5 ${isOwner ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"}`}>
              {role?.toLowerCase()}
            </span>
          </div>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5">
          {nav.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-all group ${
                  active
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`h-4.5 w-4.5 shrink-0 ${active ? "text-white" : "text-slate-400 group-hover:text-slate-600"}`} size={18} />
                  {label}
                </div>
                {active && <ChevronRight className="h-3.5 w-3.5 text-white/60" />}
              </Link>
            );
          })}
        </nav>

        {/* Drawer Footer */}
        <div className="px-3 py-4 border-t border-gray-100 shrink-0">
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="flex items-center gap-3 w-full px-4 py-3 text-sm text-rose-600 hover:bg-rose-50 rounded-xl transition-colors font-medium"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* ── Page Content ── */}
      {/* pb-20 on mobile to account for bottom tab bar */}
      <main className="pt-14 min-h-screen pb-20 lg:pb-0">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-6 py-4 sm:py-6">
          {children}
        </div>
      </main>

      {/* ── Mobile Bottom Tab Bar (visible < lg only) ── */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-white border-t border-gray-200 shadow-lg">
        <div className="grid grid-cols-4 h-16">
          {tabItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-all relative ${
                  active ? "text-slate-900" : "text-slate-400 hover:text-slate-700"
                }`}
              >
                {/* Active indicator dot */}
                {active && (
                  <span className="absolute top-1.5 w-4 h-0.5 bg-slate-900 rounded-full" />
                )}
                <Icon
                  size={20}
                  className={`transition-transform duration-200 ${active ? "scale-110" : ""}`}
                />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
