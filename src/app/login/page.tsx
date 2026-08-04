"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, User, Boxes } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [form, setForm] = useState({ username: "", password: "", remember: false });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const result = await signIn("credentials", {
      username: form.username,
      password: form.password,
      redirect: false,
    });

    setLoading(false);

    if (result?.error) {
      setError("Invalid username or password. Please try again.");
    } else {
      router.push("/");
      router.refresh();
    }
  };

  return (
    <div className="min-h-screen flex bg-white relative">
      {/*
        Mobile / Tablet (below lg):
        The same side image becomes a full background with a light blur
        so you can still see the hardware products through it.
        A simple semi-transparent dark overlay sits on top for contrast,
        and the form card is clean white with slight transparency.
      */}
      <div className="fixed inset-0 lg:hidden" style={{ zIndex: 0 }}>
        <img
          src="/building_accessories_bg.png"
          alt=""
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            filter: "blur(6px)",
          }}
        />
        {/* Light dark overlay — lets the image features show through */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "rgba(15, 23, 42, 0.55)",
          }}
        />
      </div>

      {/* ─── Desktop: Left Panel — Side Image (lg+ only) ─── */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-slate-950">
        <img
          src="/building_accessories_bg.png"
          alt="Building Accessories"
          className="absolute inset-0 w-full h-full object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-900/80 to-amber-950/40" />

        {/* Branding + Business Promotion */}
        <div className="relative z-10 flex flex-col justify-end p-12 lg:p-16 text-white">
          <div className="flex items-center gap-3 mb-6">
            <div className="bg-gradient-to-tr from-amber-600 to-amber-500 p-3.5 rounded-2xl shadow-xl shadow-amber-900/40 border border-amber-400/30">
              <Boxes className="h-8 w-8 text-white" />
            </div>
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white leading-tight mb-4 tracking-tight drop-shadow-md">
            Apex Building<br />Accessories
          </h1>
          <p className="text-slate-200 text-base sm:text-lg leading-relaxed max-w-md font-medium">
            Your trusted source for quality hardware, fittings &amp; construction supplies — serving contractors, builders &amp; homeowners across the region.
          </p>
          <div className="mt-10 pt-8 border-t border-white/15">
            <p className="text-amber-300 font-semibold text-xs tracking-wider uppercase">
              Bulk Orders · Competitive Pricing · Same-Day Dispatch
            </p>
          </div>
        </div>
      </div>

      {/* ─── Right Panel (Desktop) / Center Card (Mobile) ─── */}
      <div
        className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12"
        style={{ position: "relative", zIndex: 10 }}
      >
        <div className="w-full max-w-md login-form-card">
          {/* Mobile branding — hidden on desktop */}
          <div className="lg:hidden" style={{ marginBottom: "1.75rem" }}>
            <div className="flex items-center gap-3" style={{ marginBottom: "0.75rem" }}>
              <div
                className="bg-amber-600 rounded-xl"
                style={{ padding: "0.625rem" }}
              >
                <Boxes className="h-6 w-6 text-white" />
              </div>
              <span className="login-mobile-brand font-bold tracking-tight text-slate-900" style={{ fontSize: "1.375rem" }}>
                Apex Building Accessories
              </span>
            </div>
            <p className="login-mobile-tagline font-medium text-slate-600" style={{ fontSize: "0.875rem", lineHeight: "1.5" }}>
              Quality hardware &amp; building supplies — bulk orders welcome.
            </p>
          </div>

          {/* Section heading */}
          <div style={{ marginBottom: "2rem" }}>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight login-heading">
              Welcome Back
            </h2>
            <p className="text-sm sm:text-base font-medium text-slate-600 login-subtext" style={{ marginTop: "0.375rem" }}>
              Sign in to access your shop management system
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Username */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider login-label text-slate-800" style={{ marginBottom: "0.5rem" }}>
                Username
              </label>
              <div className="relative">
                <User className="absolute left-4 top-3.5 h-4 w-4 login-icon" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  placeholder="Enter your username"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  className="login-input w-full rounded-xl pl-11 pr-4 py-3 text-sm font-semibold text-slate-900 transition-all focus:outline-none focus:ring-2"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider login-label text-slate-800" style={{ marginBottom: "0.5rem" }}>
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-4 top-3.5 h-4 w-4 login-icon" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="login-input w-full rounded-xl pl-11 pr-12 py-3 text-sm font-semibold text-slate-900 transition-all focus:outline-none focus:ring-2"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-3.5 login-toggle transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Remember Me */}
            <div className="flex items-center gap-2.5">
              <input
                type="checkbox"
                id="remember"
                checked={form.remember}
                onChange={(e) => setForm({ ...form, remember: e.target.checked })}
                className="w-4 h-4 rounded login-checkbox accent-amber-600"
              />
              <label htmlFor="remember" className="text-xs sm:text-sm font-semibold cursor-pointer login-remember text-slate-700">
                Remember me on this device
              </label>
            </div>

            {/* Error Message */}
            {error && (
              <div className="text-xs sm:text-sm font-semibold px-4 py-3 rounded-xl login-error">
                {error}
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="login-btn w-full text-white font-bold py-3.5 rounded-xl text-sm sm:text-base transition-all flex items-center justify-center gap-2 shadow-lg shadow-amber-600/20"
            >
              {loading ? (
                <>
                  <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  Signing In...
                </>
              ) : (
                "Sign In to Dashboard"
              )}
            </button>
          </form>

          <div className="login-divider text-center" style={{ marginTop: "2.5rem", paddingTop: "1.5rem" }}>
            <p className="text-xs font-medium login-footer">
              Powered by Brixco Web Systems &nbsp;·&nbsp; &copy; {new Date().getFullYear()}
            </p>
          </div>
        </div>
      </div>

      {/* ── Responsive styles ── */}
      <style dangerouslySetInnerHTML={{ __html: `
        /* ── MOBILE / TABLET (< 1024px) ── */
        @media (max-width: 1023px) {
          .login-form-card {
            background: rgba(255, 255, 255, 0.96);
            border-radius: 1.5rem;
            padding: 2rem;
            box-shadow: 0 20px 50px rgba(0, 0, 0, 0.25);
            border: 1px solid rgba(255, 255, 255, 0.8);
          }
          @media (min-width: 640px) {
            .login-form-card { padding: 2.5rem; }
          }
          .login-mobile-brand { color: #0f172a !important; text-shadow: none !important; }
          .login-mobile-tagline { color: #475569 !important; }
          .login-heading { color: #0f172a !important; }
          .login-subtext { color: #475569 !important; }
          .login-label { color: #1e293b !important; }
          .login-icon { color: #64748b !important; }
          .login-toggle { color: #64748b !important; }
          .login-toggle:hover { color: #0f172a !important; }
          .login-input {
            background: #ffffff !important;
            border: 1.5px solid #cbd5e1 !important;
            color: #0f172a !important;
          }
          .login-input::placeholder { color: #64748b !important; }
          .login-input:focus {
            border-color: #d97706 !important;
            box-shadow: 0 0 0 3px rgba(217, 119, 6, 0.2) !important;
          }
          .login-checkbox { accent-color: #d97706 !important; }
          .login-remember { color: #334155 !important; }
          .login-error {
            background: #fff1f2 !important;
            border: 1px solid #fecdd3 !important;
            color: #be123c !important;
          }
          .login-btn {
            background: #d97706 !important;
            box-shadow: 0 4px 14px rgba(217, 119, 6, 0.35) !important;
          }
          .login-btn:hover:not(:disabled) { background: #b45309 !important; }
          .login-btn:disabled { background: #94a3b8 !important; }
          .login-divider { border-top: 1px solid #e2e8f0; }
          .login-footer { color: #64748b !important; }
        }

        /* ── DESKTOP (≥ 1024px) ── */
        @media (min-width: 1024px) {
          .login-form-card {
            background: transparent;
            border: none;
            box-shadow: none;
            border-radius: 0;
            padding: 0;
          }
          .login-heading { color: #0f172a !important; }
          .login-subtext { color: #475569 !important; }
          .login-label { color: #1e293b !important; }
          .login-icon { color: #64748b !important; }
          .login-toggle { color: #64748b !important; }
          .login-toggle:hover { color: #0f172a !important; }
          .login-input {
            background: #f8fafc !important;
            border: 1.5px solid #cbd5e1 !important;
            color: #0f172a !important;
          }
          .login-input::placeholder { color: #64748b !important; }
          .login-input:focus {
            background: #ffffff !important;
            border-color: #d97706 !important;
            box-shadow: 0 0 0 3px rgba(217, 119, 6, 0.15) !important;
          }
          .login-checkbox { accent-color: #d97706 !important; }
          .login-remember { color: #334155 !important; }
          .login-error {
            background: #fff1f2 !important;
            border: 1px solid #fecdd3 !important;
            color: #be123c !important;
          }
          .login-btn {
            background: #d97706 !important;
            box-shadow: 0 4px 14px rgba(217, 119, 6, 0.3) !important;
          }
          .login-btn:hover:not(:disabled) { background: #b45309 !important; }
          .login-btn:disabled { background: #94a3b8 !important; }
          .login-divider { border-top: 1px solid #e2e8f0; }
          .login-footer { color: #64748b !important; }
        }
      `}} />
    </div>
  );
}
