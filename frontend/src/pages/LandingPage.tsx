import { useEffect, useState } from "react";
import { motion, useScroll, useSpring } from "framer-motion";
import "@/styles/landing.css";
import { Navbar, type ModalType } from "@/components/landing/Navbar";
import { Hero } from "@/components/landing/Hero";
import { SocialProof } from "@/components/landing/SocialProof";
import { FeaturesToolkit } from "@/components/landing/FeaturesToolkit";
import { Showcase } from "@/components/landing/Showcase";
import { PortalsShowcase } from "@/components/landing/PortalsShowcase";
import { PrintsShowcase } from "@/components/landing/PrintsShowcase";
import { JoinSteps } from "@/components/landing/JoinSteps";
import { CampusesDirectory } from "@/components/landing/CampusesDirectory";
import { Benefits } from "@/components/landing/Benefits";
import { Testimonials } from "@/components/landing/Testimonials";
import { Pricing } from "@/components/landing/Pricing";
import { FAQ } from "@/components/landing/FAQ";
import { CTASection } from "@/components/landing/CTASection";
import { Footer } from "@/components/landing/Footer";
import { SchoolModal } from "@/components/landing/SchoolModal";

export default function LandingPage() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [modalType, setModalType] = useState<ModalType>(null);
  const openModal = (type: ModalType) => {
    if (type === "register") {
      document.getElementById("pricing")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setModalType(type);
  };

  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 28, restDelta: 0.001 });

  useEffect(() => {
    const root = document.documentElement;
    const prevHtmlBg = root.style.background;
    const prevBodyBg = document.body.style.background;
    const prevScheme = root.style.colorScheme;
    const bg = theme === "dark" ? "#07111f" : "#f5f7ff";

    root.classList.toggle("dark", theme === "dark");
    root.classList.toggle("light", theme === "light");
    root.style.colorScheme = theme;
    root.style.background = bg;
    document.body.style.background = bg;

    return () => {
      root.style.background = prevHtmlBg;
      document.body.style.background = prevBodyBg;
      root.style.colorScheme = prevScheme;
    };
  }, [theme]);

  return (
    <div
      className={`schoolos-landing schoolos-grid-bg ${
        theme === "dark" ? "schoolos-dark" : "schoolos-light"
      }`}
      style={{
        backgroundColor: theme === "dark" ? "#07111f" : "#f5f7ff",
        backgroundImage:
          theme === "dark"
            ? "radial-gradient(ellipse at 12% 4%, rgba(30, 105, 143, 0.28), transparent 36%), radial-gradient(ellipse at 90% 18%, rgba(94, 72, 160, 0.24), transparent 38%), linear-gradient(145deg, #07111f 0%, #0b1c2d 48%, #15182e 100%)"
            : "radial-gradient(ellipse at 9% 5%, rgba(143, 208, 225, 0.34), transparent 34%), radial-gradient(ellipse at 92% 12%, rgba(190, 174, 238, 0.3), transparent 36%), linear-gradient(145deg, #f8fbff 0%, #eff3ff 52%, #f7f1ff 100%)",
        color: theme === "dark" ? "#f4f7ff" : "#17243a",
      }}
    >
      <motion.div
        style={{ scaleX: progress }}
        className="fixed inset-x-0 top-0 z-50 h-[3px] origin-left bg-gradient-to-r from-cyan-400 via-indigo-400 to-violet-400"
      />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-cyan-400 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-slate-950"
      >
        Skip to main content
      </a>

      <Navbar
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        onOpenModal={openModal}
      />

      <main id="main-content">
        <Hero onOpenModal={setModalType} />
        <SocialProof />
        <Showcase onOpenModal={setModalType} />
        <PortalsShowcase onOpenModal={setModalType} />
        <FeaturesToolkit />
        <PrintsShowcase />
        <CampusesDirectory onOpenModal={setModalType} />
        <Benefits onOpenModal={setModalType} />
        <JoinSteps onOpenModal={setModalType} />
        <Testimonials />
        <Pricing onOpenModal={setModalType} />
        <FAQ />
        <CTASection onOpenModal={setModalType} />
      </main>

      <Footer />

      <SchoolModal type={modalType} onClose={() => setModalType(null)} />
    </div>
  );
}
