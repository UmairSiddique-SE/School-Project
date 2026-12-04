import React from "react";
import { Mail, ArrowRight, CheckCircle2, MapPin, Phone } from "lucide-react";
import { Logo } from "./Logo";

export const Footer: React.FC = () => {
  const [email, setEmail] = React.useState("");
  const [subscribed, setSubscribed] = React.useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      setSubscribed(true);
      setEmail("");
    }
  };

  return (
    <footer
      className="border-t pt-16 pb-10"
      style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Logo size={38} />
            <p className="mt-5 max-w-sm text-sm leading-relaxed" style={{ color: "var(--so-body)" }}>
              SchoolOS is the school operating system for ambitious institutions â€” admissions,
              academics, finance and family communication, finally working from the same record.
            </p>

            <div className="mt-5 space-y-2 text-sm" style={{ color: "var(--so-body)" }}>
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 opacity-60" />
                hello@schoolos.app
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 opacity-60" />
                +92 42 3800 1200
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 opacity-60" />
                Gulberg III, Lahore Â· Dubai Internet City
              </p>
            </div>

            <div className="mt-6">
              <p className="text-xs font-bold uppercase tracking-wider">Product updates</p>
              {!subscribed ? (
                <form onSubmit={handleSubmit} className="mt-2.5 flex max-w-sm gap-2">
                  <div className="relative flex-1">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="principal@yourschool.edu"
                      aria-label="Email address for product updates"
                      className="w-full rounded-xl border py-2.5 pl-9 pr-3 text-sm outline-none transition"
                      style={{
                        borderColor: "var(--so-line)",
                        background: "var(--so-surface)",
                        color: "var(--so-text)",
                      }}
                    />
                  </div>
                  <button
                    type="submit"
                    aria-label="Subscribe to product updates"
                    className="so-cta-gradient inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-bold"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              ) : (
                <p className="mt-2.5 inline-flex items-center gap-2 rounded-xl bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  You're on the list â€” updates are on the way.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-8">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider">Product</h4>
              <ul className="mt-4 space-y-2.5 text-sm" style={{ color: "var(--so-body)" }}>
                <li>
                  <a href="#product" className="transition hover:opacity-100">
                    How it works
                  </a>
                </li>
                <li>
                  <a href="#toolkit" className="transition hover:opacity-100">
                    Module toolkit
                  </a>
                </li>
                <li>
                  <a href="#personas" className="transition hover:opacity-100">
                    For teachers & parents
                  </a>
                </li>
                <li>
                  <a href="#pricing" className="transition hover:opacity-100">
                    Pricing
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider">Solutions</h4>
              <ul className="mt-4 space-y-2.5 text-sm" style={{ color: "var(--so-body)" }}>
                <li>
                  <span>Private schools</span>
                </li>
                <li>
                  <span>Multi-campus groups</span>
                </li>
                <li>
                  <span>International academies</span>
                </li>
                <li>
                  <span>Colleges & coaching institutes</span>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider">Support</h4>
              <ul className="mt-4 space-y-2.5 text-sm" style={{ color: "var(--so-body)" }}>
                <li>
                  <a href="#faq" className="transition hover:opacity-100">
                    Onboarding & FAQ
                  </a>
                </li>
                <li>
                  <a href="#schools" className="transition hover:opacity-100">
                    Schools on SchoolOS
                  </a>
                </li>
                <li>
                  <span>Data export policy</span>
                </li>
                <li>
                  <span>Security & roles</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div
          className="mt-14 flex flex-col items-center justify-between gap-4 border-t pt-8 text-xs sm:flex-row"
          style={{ borderColor: "var(--so-line)", color: "var(--so-muted)" }}
        >
          <p>Â© {new Date().getFullYear()} SchoolOS. Built for schools that would rather be teaching.</p>
          <div className="flex flex-wrap gap-6">
            <a href="#faq">Privacy Policy</a>
            <a href="#faq">Terms of Service</a>
            <a href="#faq">Accessibility</a>
          </div>
        </div>
      </div>
    </footer>
  );
};


