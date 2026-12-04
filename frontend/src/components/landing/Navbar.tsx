import React from "react";
import { Menu, X, Sun, Moon, ArrowRight, LogIn } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Logo } from "./Logo";

export type ModalType = "register" | "login" | "demo" | null;

interface NavbarProps {
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onOpenModal: (type: ModalType) => void;
}

const LINKS = [
  { label: "Product", href: "#product" },
  { label: "Toolkit", href: "#toolkit" },
  { label: "Who it's for", href: "#personas" },
  { label: "Schools", href: "#schools" },
  { label: "Pricing", href: "#pricing" },
  { label: "FAQ", href: "#faq" },
];

export const Navbar: React.FC<NavbarProps> = ({ theme, onToggleTheme, onOpenModal }) => {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-2xl transition-colors duration-300"
      style={{
        backgroundColor: theme === "dark" ? "rgba(7, 17, 31, 0.90)" : "rgba(249, 251, 255, 0.92)",
        color: theme === "dark" ? "#f4f7ff" : "#17243a",
        borderColor: "var(--so-line)",
        boxShadow: "0 10px 38px rgba(0,0,0,0.12)",
      }}
    >
      <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <a href="#" aria-label="SchoolOS home">
          <Logo size={38} />
        </a>

        <nav aria-label="Main navigation" className="hidden items-center gap-7 lg:flex">
          {LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="so-nav-link text-[13.5px] font-medium opacity-80 transition-opacity hover:opacity-100"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          <button
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            className="flex h-10 w-10 items-center justify-center rounded-xl border transition-all hover:-translate-y-0.5"
            style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-300" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-600" />
            )}
          </button>

          <button
            onClick={() => onOpenModal("login")}
            className="inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all hover:-translate-y-0.5"
            style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }}
          >
            <LogIn className="h-4 w-4 opacity-70" />
            School login
          </button>

          <button
            onClick={() => onOpenModal("register")}
            className="so-cta-gradient group inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-bold transition-all hover:-translate-y-0.5"
          >
            Register your school
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <button
            onClick={onToggleTheme}
            aria-label="Toggle colour theme"
            className="flex h-10 w-10 items-center justify-center rounded-xl border"
            style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-300" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-600" />
            )}
          </button>
          <button
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
            className="flex h-10 w-10 items-center justify-center rounded-xl border"
            style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t lg:hidden"
            style={{ borderColor: "var(--so-line)", background: "var(--so-header-bg)" }}
          >
            <div className="space-y-1 px-4 py-4">
              {LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-xl px-3.5 py-2.5 text-sm font-medium opacity-85 hover:opacity-100"
                >
                  {item.label}
                </a>
              ))}
              <div
                className="mt-3 grid grid-cols-2 gap-2.5 border-t pt-4"
                style={{ borderColor: "var(--so-line)" }}
              >
                <button
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenModal("login");
                  }}
                  className="rounded-xl border px-4 py-2.5 text-sm font-semibold"
                  style={{ borderColor: "var(--so-line)" }}
                >
                  School login
                </button>
                <button
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenModal("register");
                  }}
                  className="so-cta-gradient rounded-xl px-4 py-2.5 text-sm font-bold"
                >
                  Register
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
