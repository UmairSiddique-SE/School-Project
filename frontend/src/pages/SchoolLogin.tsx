import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, LockKeyhole,
  Mail, ShieldCheck, School,
} from "lucide-react";
import { toast } from "sonner";
import apiClient, { buildTenantPath } from "@/api/apiClient";
import { useAuth } from "@/context/AuthContext";

export default function SchoolLogin() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [otpStep, setOtpStep] = useState(false);
  const [loading, setLoading] = useState(false);

  const enterSchoolAccount = (user: any, accessToken: string) => {
    if (user?.role !== "SCHOOL_ADMIN") {
      toast.error("This login is for School Administrators only. Use your school's portal for other roles.");
      return;
    }
    if (!user?.schoolSlug) {
      toast.error("Your school account is not linked to a portal yet. Contact SchoolOS support.");
      return;
    }

    login(accessToken, user);
    if (user.activationStatus === "ACTIVE") {
      toast.success("Signed in successfully.");
      navigate(buildTenantPath("/dashboard", user.schoolSlug), { replace: true });
      return;
    }

    toast.info("Sign-in successful. Your payment and school approval status is shown securely below.");
    navigate("/onboarding", { replace: true });
  };

  const submitCredentials = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!identifier.trim() || !password || loading) return;
    setLoading(true);
    try {
      const response = await apiClient.post("/auth/login", {
        email: identifier.trim(),
        password,
        portalRole: "SCHOOL_ADMIN",
      });
      if (response.data?.verificationRequired) {
        setChallengeId(response.data.loginChallengeId);
        setOtp("");
        setOtpStep(true);
        toast.info(`A sign-in code was sent to ${response.data.email || "your registered email"}.`);
        return;
      }
      enterSchoolAccount(response.data.user, response.data.accessToken);
    } catch (error: any) {
      const data = error?.response?.data;
      if (data?.isSchoolOffline) {
        toast.error(data.message || "Your school portal is currently unavailable.");
      } else {
        toast.error(data?.message || "Unable to sign in. Check your email/Login ID and password.");
      }
    } finally {
      setLoading(false);
    }
  };

  const verifyDevice = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!challengeId || !/^\\d{6}$/.test(otp.trim()) || loading) {
      toast.error("Enter the 6-digit verification code.");
      return;
    }
    setLoading(true);
    try {
      const response = await apiClient.post("/auth/verify-login-otp", {
        challengeId,
        otp: otp.trim(),
      });
      enterSchoolAccount(response.data.user, response.data.accessToken);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Unable to verify this code.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-slate-50 px-4 py-8 text-slate-900 dark:bg-[#07111f] dark:text-white sm:px-6">
      <div className="w-full max-w-md">
        <header className="mb-6 flex items-center justify-between">
          <Link to="/" className="inline-flex min-h-11 items-center gap-2.5 rounded-xl" aria-label="SchoolOS home">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 text-lg font-black text-white shadow-md">S</span>
            <span className="text-lg font-black tracking-tight">School<span className="text-blue-600 dark:text-cyan-400">OS</span></span>
          </Link>
          <Link to="/" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-xs font-bold text-slate-500 transition hover:text-blue-700 dark:text-slate-400 dark:hover:text-cyan-300">
            <ArrowLeft size={15} /> Home
          </Link>
        </header>

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,.10)] dark:border-white/10 dark:bg-[#0c1728] dark:shadow-black/30">
          <div className="border-b border-slate-100 bg-gradient-to-r from-blue-50 to-cyan-50 px-6 py-6 dark:border-white/10 dark:from-blue-500/[.10] dark:to-cyan-400/[.06] sm:px-8">
            <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white shadow-lg shadow-blue-600/20">
              {otpStep ? <ShieldCheck size={24} /> : <School size={24} />}
            </div>
            <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-blue-700 dark:text-cyan-300">Secure administrator access</p>
            <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-950 dark:text-white sm:text-[28px]">
              {otpStep ? "Verify your sign-in" : "School Admin Login"}
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
              {otpStep
                ? "Enter the one-time code sent to your registered email address."
                : "Sign in with the administrator account created during school registration."}
            </p>
          </div>

          <form onSubmit={otpStep ? verifyDevice : submitCredentials} className="space-y-5 px-6 py-6 sm:px-8 sm:py-7">
            {otpStep ? (
              <>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-slate-600 dark:text-slate-300">6-digit email verification code</span>
                  <input
                    autoFocus
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={otp}
                    onChange={event => setOtp(event.target.value.replace(/\\D/g, "").slice(0, 6))}
                    placeholder="000000"
                    required
                    className="h-14 w-full rounded-xl border border-slate-200 bg-slate-50 text-center text-2xl font-black tracking-[.4em] text-slate-900 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-white/10 dark:bg-white/[.04] dark:text-white"
                  />
                </label>
                <button type="button" onClick={() => { setOtpStep(false); setOtp(""); setChallengeId(""); }} className="min-h-10 text-sm font-bold text-blue-700 hover:text-blue-900 dark:text-cyan-300">
                  Back to credentials
                </button>
              </>
            ) : (
              <>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-slate-700 dark:text-slate-300">Administrator email or Login ID</span>
                  <span className="relative block">
                    <Mail size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={identifier}
                      onChange={event => setIdentifier(event.target.value)}
                      autoComplete="username"
                      autoFocus
                      required
                      placeholder="Enter registered email or Login ID"
                      className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 dark:border-white/10 dark:bg-white/[.04] dark:text-white dark:focus:bg-white/[.07]"
                    />
                  </span>
                </label>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-slate-700 dark:text-slate-300">Password</span>
                  <span className="relative block">
                    <LockKeyhole size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={event => setPassword(event.target.value)}
                      autoComplete="current-password"
                      required
                      placeholder="Enter your password"
                      className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-12 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 dark:border-white/10 dark:bg-white/[.04] dark:text-white dark:focus:bg-white/[.07]"
                    />
                    <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(value => !value)} className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white">
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </span>
                </label>
                <div className="flex justify-end">
                  <Link to="/forgot-password" className="min-h-9 inline-flex items-center text-xs font-bold text-blue-700 hover:text-blue-900 dark:text-cyan-300">Forgot password?</Link>
                </div>
              </>
            )}

            <button type="submit" disabled={loading || (otpStep && otp.length !== 6)} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-5 text-sm font-extrabold text-white shadow-lg shadow-blue-600/20 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60">
              {loading ? <Loader2 size={18} className="animate-spin" /> : otpStep ? <ShieldCheck size={18} /> : <ArrowRight size={18} />}
              {loading ? "Please wait..." : otpStep ? "Verify & Continue" : "Sign in securely"}
            </button>
          </form>

          <div className="border-t border-slate-100 px-6 py-5 dark:border-white/10 sm:px-8">
            <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5 dark:bg-white/[.04]">
              <ShieldCheck size={18} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <p className="text-xs leading-5 text-slate-600 dark:text-slate-400">
                Only School Administrators can access this page. After sign-in, your payment review and portal approval status will be shown in your private onboarding area.
              </p>
            </div>
            <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
              Not registered yet? <Link to="/register-school" className="font-extrabold text-blue-700 hover:underline dark:text-cyan-300">Register your school</Link>
            </p>
          </div>
        </section>

        <p className="mt-5 text-center text-[11px] text-slate-400">SchoolOS · Protected school administration portal</p>
      </div>
    </main>
  );
}
