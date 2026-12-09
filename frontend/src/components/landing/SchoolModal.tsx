import React from "react";
import { X, CheckCircle2, ArrowRight, ShieldCheck, Users } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import type { ModalType } from "./Navbar";
import { LogoMark } from "./Logo";
import { useNavigate } from "react-router-dom";

interface SchoolModalProps {
  type: ModalType;
  onClose: () => void;
}

const isLoginModal = (value: ModalType): boolean => value === "login";
const isRegisterModal = (value: ModalType): boolean => value === "register";

export const SchoolModal: React.FC<SchoolModalProps> = ({ type, onClose }) => {
  const navigate = useNavigate();
  const [submitted, setSubmitted] = React.useState(false);
  const [schoolName, setSchoolName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [city, setCity] = React.useState("");
  const [role, setRole] = React.useState("School Admin");

  React.useEffect(() => setSubmitted(false), [type]);

  React.useEffect(() => {
    if (isLoginModal(type)) {
      onClose();
      navigate("/school-login");
    } else if (isRegisterModal(type)) {
      onClose();
      navigate("/register-school");
    }
  }, [type, navigate, onClose]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    if (type && type !== "login" && type !== "register") window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [type, onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (type === 'register') {
      onClose();
      navigate('/register-school/plans');
      return;
    }
    setSubmitted(true);
  };

  if (isLoginModal(type) || isRegisterModal(type)) return null;

  const inputStyle = {
    borderColor: "var(--so-line)",
    background: "var(--so-surface-soft)",
    color: "var(--so-text)",
  } as const;

  return (
    <AnimatePresence>
      {type && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 16 }}
            transition={{ duration: 0.22 }}
            className="so-card relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl p-7 sm:p-8"
            style={{ background: "var(--so-surface-strong)" }}
          >
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-400 via-indigo-400 to-violet-400" />

            <button
              onClick={onClose}
              aria-label="Close dialog"
              className="absolute right-5 top-5 rounded-full p-2 opacity-60 transition hover:opacity-100"
            >
              <X className="h-5 w-5" />
            </button>

            {!submitted ? (
              <>
                <div className="flex items-center gap-2.5">
                  <LogoMark size={30} />
                  <p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--so-accent)" }}>
                    {type === "register"
                      ? "School onboarding"
                      : isLoginModal(type)
                        ? "Portal access"
                        : "Guided product tour"}
                  </p>
                </div>

                <h3 className="mt-3 text-2xl font-extrabold tracking-tight">
                  {type === "register"
                    ? "Let's set up your school"
                    : isLoginModal(type)
                      ? "Sign in to your portal"
                      : "See SchoolOS with your own data"}
                </h3>

                <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--so-body)" }}>
                  {type === "register"
                    ? "Choose a plan, enter your school information, verify your email and submit payment if you choose a paid plan."
                    : isLoginModal(type)
                      ? "Choose your role — each one opens a different, permission-locked view of the school."
                      : "A 30-minute walkthrough of admissions, attendance, fees and results — tailored to your school's structure."}
                </p>

                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                  {isLoginModal(type) ? (
                    <>
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider opacity-75">
                          I am a
                        </label>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          {["School Admin", "Teacher", "Parent", "Student"].map((r) => (
                            <button
                              type="button"
                              key={r}
                              onClick={() => setRole(r)}
                              aria-pressed={role === r}
                              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold transition ${
                                role === r ? "so-cta-gradient border-transparent" : ""
                              }`}
                              style={role !== r ? inputStyle : undefined}
                            >
                              <Users className="h-3.5 w-3.5" />
                              {r}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider opacity-75">
                          School code or email
                        </label>
                        <input
                          required
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="admin@yourschool.edu"
                          className="mt-1.5 w-full rounded-xl border px-4 py-3 text-sm outline-none"
                          style={inputStyle}
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider opacity-75">
                          School name
                        </label>
                        <input
                          required
                          type="text"
                          value={schoolName}
                          onChange={(e) => setSchoolName(e.target.value)}
                          placeholder="e.g. Crescent Valley College"
                          className="mt-1.5 w-full rounded-xl border px-4 py-3 text-sm outline-none"
                          style={inputStyle}
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider opacity-75">
                            City & country
                          </label>
                          <input
                            required
                            type="text"
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            placeholder="Lahore, Pakistan"
                            className="mt-1.5 w-full rounded-xl border px-4 py-3 text-sm outline-none"
                            style={inputStyle}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider opacity-75">
                            Your email
                          </label>
                          <input
                            required
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="principal@school.edu"
                            className="mt-1.5 w-full rounded-xl border px-4 py-3 text-sm outline-none"
                            style={inputStyle}
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <button
                    type="submit"
                    className="so-cta-gradient group inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold transition hover:-translate-y-0.5"
                  >
                    {type === "register"
                      ? "View school plans"
                      : isLoginModal(type)
                        ? `Continue as ${role}`
                        : "Book my walkthrough"}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </button>

                  <p
                    className="flex items-center justify-center gap-1.5 text-center text-xs"
                    style={{ color: "var(--so-muted)" }}
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                    Encrypted sessions · OTP verification · Your data stays yours
                  </p>
                </form>
              </>
            ) : (
              <div className="py-6 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <h3 className="text-2xl font-extrabold">
                  {isLoginModal(type) ? `${role} portal ready` : "You're all set!"}
                </h3>
                <p className="mx-auto mt-2.5 max-w-sm text-sm leading-relaxed" style={{ color: "var(--so-body)" }}>
                  {isLoginModal(type)
                    ? `We sent a secure sign-in link to ${email}. You'll land straight in the ${role} view.`
                    : `Thanks! We'll email ${email} within one working day to schedule setup for ${schoolName || "your school"}${city ? ` in ${city}` : ""}.`}
                </p>
                <button
                  onClick={onClose}
                  className="so-cta-gradient mt-7 inline-flex items-center justify-center rounded-xl px-6 py-3 text-sm font-bold"
                >
                  Back to SchoolOS
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
