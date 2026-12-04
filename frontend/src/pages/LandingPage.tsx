import { useEffect, useState } from "react";
import { motion, useScroll, useSpring } from "framer-motion";
import "@/styles/landing.css";
import { Navbar, type ModalType } from "@/components/landing/Navbar";
import { Hero } from "@/components/landing/Hero";
import { SocialProof } from "@/components/landing/SocialProof";
import { FeaturesToolkit } from "@/components/landing/FeaturesToolkit";
import { Showcase } from "@/components/landing/Showcase";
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

  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 28, restDelta: 0.001 });

  useEffect(() => {
    const prev = document.documentElement.style.background;
    document.documentElement.style.background = theme === "dark" ? "#07111f" : "#f5f7ff";
    return () => {
      document.documentElement.style.background = prev;
    };
  }, [theme]);

  return (
    <div
      className={`schoolos-landing schoolos-grid-bg ${
        theme === "dark" ? "schoolos-dark" : "schoolos-light"
      }`}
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
        onOpenModal={setModalType}
      />

      <main id="main-content">
        <Hero onOpenModal={setModalType} />
        <SocialProof />
        <Showcase onOpenModal={setModalType} />
        <FeaturesToolkit />
        <CampusesDirectory onOpenModal={setModalType} />
        <Benefits onOpenModal={setModalType} />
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
