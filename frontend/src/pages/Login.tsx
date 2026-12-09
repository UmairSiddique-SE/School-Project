import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft, ArrowRight, LockKeyhole, Loader2,
  Mail, ShieldCheck, AlertTriangle, School, Eye, EyeOff
} from "lucide-react";
import apiClient, { buildTenantPath, getHostTenantSlug, setAccessToken } from "@/api/apiClient";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

function normalizeLoginIdentifier(value: string) {
  const trimmed = value.trim();
  const match = trimmed.match(/^(.+)@student\.edu\.pk$/i);
  return match ? match[1].trim() : trimmed;
}

export default function LoginPage() {
  const { schoolSlug: urlSchoolSlug } = useParams();
  const hostSlug = getHostTenantSlug();
  const effectiveSchoolSlug = hostSlug && urlSchoolSlug && urlSchoolSlug.toLowerCase() !== hostSlug
    ? hostSlug
    : (hostSlug || urlSchoolSlug);

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [loginChallengeId, setLoginChallengeId] = useState("");
  const [otpStep, setOtpStep] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [schoolStatus, setSchoolStatus] = useState<any>(null);
  const [firstLoginUser, setFirstLoginUser] = useState<any>(null);
  const [firstLoginCurrentPassword, setFirstLoginCurrentPassword] = useState("");
  const [firstLoginNewPassword, setFirstLoginNewPassword] = useState("");
  const [firstLoginConfirmPassword, setFirstLoginConfirmPassword] = useState("");
  const navigate = useNavigate();
  const { login } = useAuth();
  const schoolName = schoolStatus?.name || (effectiveSchoolSlug ? effectiveSchoolSlug.replace(/-/g, " ") : "your school");

  useEffect(() => {
    if (effectiveSchoolSlug) {
      apiClient
        .get(`/public/tenant/slug/${encodeURIComponent(effectiveSchoolSlug)}`)
        .then((res) => {
          setSchoolStatus(res.data);
          if (res.data && res.data.isActive === false) {
            toast.warning(`Note: ${res.data.name} is currently offline.`, {
              action: {
                label: "View Notice",
                onClick: () => navigate(buildTenantPath("/offline", effectiveSchoolSlug)),
              },
            });
          }
        })
        .catch(() => {});
    }
  }, [effectiveSchoolSlug, navigate]);

  const completeLogin = (user: any, accessToken: string) => {
    if (user?.role === "SUPER_ADMIN") {
      if (hostSlug) {
        toast.error("Super Admin accounts must sign in on the main platform domain.");
        return;
      }
      login(accessToken, user);
      toast.success(`Welcome back, ${user.name}!`);
      navigate("/super-admin", { replace: true });
      return;
    }

    if (
      effectiveSchoolSlug &&
      user?.schoolSlug &&
      user.schoolSlug.toLowerCase() !== effectiveSchoolSlug.toLowerCase()
    ) {
      toast.error("This account belongs to another school and cannot sign in here.");
      return;
    }

    if (user?.role === "STUDENT" && user?.mustChangePassword) {
      setAccessToken(accessToken);
      setFirstLoginUser(user);
      setFirstLoginCurrentPassword(password);
      return;
    }

    login(accessToken, user);
    toast.success(`Welcome back, ${user.name}!`);
    const slug = user.schoolSlug || effectiveSchoolSlug || "school";
    if (user.role === "PARENT") navigate(buildTenantPath("/parent-portal", slug), { replace: true });
    else if (user.role === "STUDENT") navigate(buildTenantPath("/student-portal", slug), { replace: true });
    else if (user.role === "TEACHER") navigate(buildTenantPath("/teacher/classes", slug), { replace: true });
    else if (user.role === "ACCOUNTANT") navigate(buildTenantPath("/finance", slug), { replace: true });
    else if (user.role === "HR_MANAGER") navigate(buildTenantPath("/staff", slug), { replace: true });
    else if (user.role === "RECEPTIONIST") navigate(buildTenantPath("/students", slug), { replace: true });
    else if (user.activationStatus === "ACTIVE") navigate(buildTenantPath("/dashboard", slug), { replace: true });
    else { toast.info("Your school portal is locked until approval. You can continue from onboarding."); navigate("/onboarding", { replace: true }); }
  };

  const handleFirstLoginPasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (firstLoginNewPassword.length < 8) { toast.error("Your new password must be at least 8 characters."); return; }
    if (firstLoginNewPassword !== firstLoginConfirmPassword) { toast.error("The new passwords do not match."); return; }
    setLoading(true);
    try {
      await apiClient.patch("/auth/change-password", { currentPassword: firstLoginCurrentPassword, newPassword: firstLoginNewPassword });
      setAccessToken(null);
      toast.success("Password updated. Sign in again with your new password.");
      const slug = firstLoginUser.schoolSlug || effectiveSchoolSlug || "school";
      navigate(buildTenantPath("/login", slug), { replace: true });
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Unable to update your password. Check your current password and try again.");
    } finally { setLoading(false); }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginChallengeId || !/^\d{6}$/.test(otpCode.trim())) { toast.error("Enter the 6-digit code sent to your registered email."); return; }
    setLoading(true);
    try {
      const res = await apiClient.post("/auth/verify-login-otp", { challengeId: loginChallengeId, otp: otpCode.trim() });
      completeLogin(res.data.user, res.data.accessToken);
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Unable to verify this code. Please try again.");
    } finally { setLoading(false); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) return;
    setLoading(true);
    try {
      const loginIdentifier = normalizeLoginIdentifier(identifier);
      const res = await apiClient.post("/auth/login", {
        email: loginIdentifier,
        password,
        schoolSlug: effectiveSchoolSlug,
      });

      if (res.data?.verificationRequired) {
        setLoginChallengeId(res.data.loginChallengeId);
        setOtpStep(true);
        setOtpCode("");
        toast.info(`A sign-in code was sent to ${res.data.email || "your registered email"}.`);
        return;
      }
      completeLogin(res.data.user, res.data.accessToken);
    } catch (err: any) {
      const data = err.response?.data;
      if (data?.isSchoolOffline) {
        const slug = data.school?.slug || effectiveSchoolSlug || "school";
        toast.error(data.message || "This school is currently offline or suspended.");
        navigate(buildTenantPath("/offline", slug), { replace: true });
        return;
      }
      toast.error(err.response?.data?.message || "Invalid Login ID or password. Please verify your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 text-slate-900 selection:bg-cyan-500/20">
      {/* Background ambient decoration */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-cyan-400/10 blur-[130px]" />
        <div className="absolute -right-40 bottom-[-120px] h-[520px] w-[520px] rounded-full bg-indigo-500/10 blur-[130px]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(15,23,42,0.04)_1px,transparent_0)] bg-[size:32px_32px]" />
      </div>

      {/* Header */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Link
          to="/"
          className="group inline-flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/90 px-3.5 py-2 shadow-sm backdrop-blur-xl transition hover:border-cyan-400/40 hover:bg-white hover:shadow-md"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 font-black text-white shadow-md shadow-cyan-500/25">
            S
          </span>
          <span className="text-sm font-black text-slate-900">
            SchoolOS <span className="text-cyan-600">Cloud</span>
          </span>
        </Link>
        <Link
          to={hostSlug ? "/" : "/school-login"}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
        >
          <ArrowLeft size={15} /> {hostSlug ? "Back to School Website" : "Back to Schools"}
        </Link>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto flex min-h-[calc(100vh-86px)] w-full max-w-6xl items-center justify-center px-4 pb-12 pt-2 sm:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="w-full max-w-xl"
        >
          {/* School Header Badge / Identity */}
          <div className="mb-6 text-center">
            {effectiveSchoolSlug && (
              <div className="mb-4 flex flex-col items-center justify-center gap-2.5">
                {schoolStatus?.logoUrl ? (
                  <img
                    src={schoolStatus.logoUrl}
                    alt={schoolName + " logo"}
                    className="h-20 w-20 rounded-2xl border border-slate-200 bg-white object-contain p-2 shadow-lg shadow-slate-200/60"
                  />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-slate-200 bg-cyan-50 text-cyan-600 shadow-md">
                    <School size={36} />
                  </div>
                )}
                <div className="max-w-full">
                  <p className="text-xl font-black capitalize tracking-tight text-slate-900 sm:text-2xl">
                    {schoolName}
                  </p>
                  <p className="mt-0.5 text-[11px] font-bold uppercase tracking-[.22em] text-slate-400">
                    School Portal
                  </p>
                </div>
              </div>
            )}

            <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-cyan-200 bg-cyan-50 px-3.5 py-1 text-[11px] font-black uppercase tracking-[.18em] text-cyan-700">
              <ShieldCheck size={13} /> Unified School Sign In
            </div>

            <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
              Sign in to {schoolName}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              One login for School Admin, Teachers, Students, Parents &amp; Staff
            </p>
          </div>

          {/* School Offline Alert */}
          {schoolStatus && schoolStatus.isActive === false && (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-800 shadow-sm">
              <div className="flex min-w-0 items-center gap-2">
                <AlertTriangle size={16} className="shrink-0 text-amber-600" />
                <span className="truncate font-semibold">This school is currently offline by admin.</span>
              </div>
              <Link
                to={buildTenantPath("/offline", effectiveSchoolSlug)}
                className="shrink-0 font-bold underline hover:text-amber-950"
              >
                View Notice
              </Link>
            </div>
          )}

          {/* Main Login Card */}
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60">
            {/* Portal Header Banner */}
            <div className="bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-4 text-white">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 shadow-inner">
                  <School size={20} className="text-white" />
                </div>
                <div>
                  <p className="text-sm font-black text-white">SchoolOS Portal Login</p>
                  <p className="text-[11px] text-white/80">Your role and workspace are detected automatically after sign in</p>
                </div>
              </div>
            </div>

            {/* Form */}
            {firstLoginUser ? (
              <form onSubmit={handleFirstLoginPasswordChange} className="space-y-5 p-6 sm:p-8">
                <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-950">
                  <p className="font-black">Secure your student account</p>
                  <p className="mt-1 text-xs leading-5 text-indigo-800">For your protection, change the temporary password before entering the Student Portal.</p>
                </div>
                <label className="block space-y-2 text-xs font-bold text-slate-700">
                  <span>Temporary password</span>
                  <input type="password" value={firstLoginCurrentPassword} onChange={(e) => setFirstLoginCurrentPassword(e.target.value)} required autoComplete="current-password" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm" />
                </label>
                <label className="block space-y-2 text-xs font-bold text-slate-700">
                  <span>New password (minimum 8 characters)</span>
                  <input type="password" value={firstLoginNewPassword} onChange={(e) => setFirstLoginNewPassword(e.target.value)} required minLength={8} autoComplete="new-password" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm" />
                </label>
                <label className="block space-y-2 text-xs font-bold text-slate-700">
                  <span>Confirm new password</span>
                  <input type="password" value={firstLoginConfirmPassword} onChange={(e) => setFirstLoginConfirmPassword(e.target.value)} required minLength={8} autoComplete="new-password" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm" />
                </label>
                <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-3.5 text-sm font-black text-white shadow-lg disabled:opacity-60">
                  {loading ? <Loader2 size={18} className="animate-spin" /> : <LockKeyhole size={18} />}
                  {loading ? "Updating Password..." : "Change Password & Sign In Again"}
                </button>
              </form>
            ) : (
            <form onSubmit={otpStep ? handleVerifyOtp : handleSubmit} className="space-y-5 p-6 sm:p-8">
              {otpStep ? (
                <div className="space-y-3">
                  <div className="rounded-xl border border-cyan-100 bg-cyan-50 p-4 text-sm text-cyan-900">
                    <p className="font-bold">Verify this new device</p>
                    <p className="mt-1 text-xs text-cyan-800">Enter the 6-digit code sent to your registered email. This device will stay trusted for 30 days.</p>
                  </div>
                  <label className="block text-xs font-black uppercase tracking-[.14em] text-slate-700" htmlFor="login-email-otp">Email verification code</label>
                  <input id="login-email-otp" value={otpCode} onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus placeholder="Enter 6-digit code" className="w-full rounded-xl border border-slate-200 bg-slate-50 py-4 text-center text-xl font-black tracking-[.45em] text-slate-900 outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-500/10" />
                  <button type="button" onClick={() => { setOtpStep(false); setOtpCode(""); setLoginChallengeId(""); }} className="text-xs font-bold text-cyan-700 hover:text-cyan-900">Back to sign in</button>
                </div>
              ) : (
                <>
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-[.14em] text-slate-700">
                  Email, Login ID, Admission No, or Phone
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                  <input
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    required
                    autoFocus
                    autoComplete="username"
                    placeholder="Enter your email, Login ID, Admission No, or phone"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-3.5 pl-11 pr-4 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-500/10"
                  />
                </div>
                <p className="text-[11px] leading-5 text-slate-500">
                  Use your registered school email, Login ID, Admission No, or parent phone number.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black uppercase tracking-[.14em] text-slate-700">
                    Password
                  </label>
                </div>
                <div className="relative">
                  <LockKeyhole className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-3.5 pl-11 pr-11 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-500/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <div className="flex justify-end">
                  <Link to="/forgot-password" className="text-xs font-bold text-cyan-700 hover:text-cyan-900">
                    Forgot password?
                  </Link>
                </div>
              </div>

                </>
              )}
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 py-3.5 text-sm font-black text-white shadow-lg shadow-cyan-500/25 transition hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? <Loader2 size={18} className="animate-spin" /> : <ArrowRight size={18} />}
                {loading ? (otpStep ? "Verifying Code..." : "Checking Credentials...") : (otpStep ? "Verify & Sign In" : "Sign In")}
              </button>
            </form>
            )}
          </div>

          <p className="mt-6 text-center text-[11px] text-slate-400">
            SchoolOS Cloud · Strict Role-Based Portal Security &amp; Multi-Tenant Access
          </p>
        </motion.div>
      </main>
    </div>
  );
}
