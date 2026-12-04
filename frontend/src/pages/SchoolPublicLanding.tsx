import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import {
  ArrowLeft, ArrowRight, ArrowUp, Award, BookOpen, Building2, Calendar,
  CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Compass,
  ExternalLink, GraduationCap, Mail, MapPin, Menu, Phone,
  Quote, ShieldCheck, Sparkles, Users, X, ZoomIn,
} from "lucide-react";
import apiClient from "@/api/apiClient";

interface SchoolPublicData {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  heroImageUrl?: string;
  headerImageUrl?: string;
  themeColor?: string;
  accentColor?: string;
  websiteTagline?: string;
  newsText?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  mapsUrl?: string;
  mission?: string;
  vision?: string;
  principalName?: string;
  principalMessage?: string;
  galleryUrls?: string[];
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  isActive: boolean;
  adminContact?: { name: string; email: string; phone: string; address: string };
  classes?: Array<{ id: string; name: string; numeric: number | null }>;
  buildings?: Array<{ id: string; name: string; buildingType: string | null }>;
  offlineNotice?: { title: string; message: string } | null;
}

const isValidColor = (value?: string) => /^#[0-9a-f]{6}$/i.test(value || "");
const imageAlt = (schoolName: string, index: number) => `${schoolName} campus photograph ${index + 1}`;

export default function SchoolPublicLanding() {
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const [school, setSchool] = useState<SchoolPublicData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [portalMenuOpen, setPortalMenuOpen] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [activeWing, setActiveWing] = useState<"early" | "primary" | "secondary" | "cocurricular">("early");
  const [inquiry, setInquiry] = useState({ parentName: "", studentName: "", phone: "", grade: "" });
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [showTopBtn, setShowTopBtn] = useState(false);
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 24, restDelta: 0.001 });

  useEffect(() => {
    const onScroll = () => setShowTopBtn(window.scrollY > 450);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!schoolSlug) {
      setError("School portal not found.");
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiClient.get(`/public/tenant/slug/${encodeURIComponent(schoolSlug)}`)
      .then(({ data }) => {
        if (cancelled) return;
        if (!data.isActive) {
          setError("This school's public website is currently offline.");
          return;
        }
        setSchool(data);
        document.title = `${data.name} | Official School Website`;
        const description = [data.heroSubtitle, data.address, data.city].filter(Boolean).join(" — ");
        let meta = document.querySelector('meta[name="description"]');
        if (!meta) {
          meta = document.createElement("meta");
          meta.setAttribute("name", "description");
          document.head.appendChild(meta);
        }
        meta.setAttribute("content", description || `Official website of ${data.name}.`);
      })
      .catch(() => {
        if (!cancelled) setError("School portal not found or inactive.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [schoolSlug]);

  const gallery = useMemo(
    () => [...new Set((school?.galleryUrls || []).filter((url): url is string => Boolean(url)))].slice(0, 8),
    [school?.galleryUrls],
  );
  const slides = useMemo(
    () => [...new Set([school?.heroImageUrl, ...gallery].filter((url): url is string => Boolean(url)))],
    [school?.heroImageUrl, gallery],
  );

  useEffect(() => {
    if (slides.length < 2) return;
    const timer = window.setInterval(() => setActiveSlide((current) => (current + 1) % slides.length), 5500);
    return () => window.clearInterval(timer);
  }, [slides]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightboxIndex(null);
      if (event.key === "ArrowRight") setLightboxIndex((current) => current === null ? null : (current + 1) % gallery.length);
      if (event.key === "ArrowLeft") setLightboxIndex((current) => current === null ? null : (current - 1 + gallery.length) % gallery.length);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lightboxIndex, gallery.length]);

  const primary = isValidColor(school?.themeColor) ? school!.themeColor! : "#0f766e";
  const accent = isValidColor(school?.accentColor) ? school!.accentColor! : "#0284c7";

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-4 text-slate-900">
        <div className="h-12 w-12 rounded-2xl border-2 border-teal-600/25 border-t-teal-600 animate-spin" />
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">Loading Campus Portal...</p>
      </div>
    );
  }

  if (error || !school) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-slate-900">
        <div className="max-w-md w-full rounded-3xl border border-slate-200 bg-white p-8 text-center space-y-5 shadow-xl">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
            <ShieldCheck size={28} />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-black tracking-tight text-slate-900">Portal Unavailable</h1>
            <p className="text-sm text-slate-600">{error || "School website could not be loaded."}</p>
          </div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 text-white px-5 py-2.5 text-xs font-bold hover:bg-slate-800 transition"
          >
            <ArrowLeft size={14} /> Return to Home
          </Link>
        </div>
      </div>
    );
  }

  const initials = school.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");

  const contactPhone = school.phone || school.adminContact?.phone;
  const contactEmail = school.email || school.adminContact?.email;
  const contactAddress = [school.address || school.adminContact?.address, school.city, school.country].filter(Boolean).join(", ");
  const loginBase = `/${school.slug}/login`;

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 selection:bg-teal-600 selection:text-white [background-image:radial-gradient(#cbd5e1_0.8px,transparent_0.8px)] [background-size:24px_24px]">
      {/* Scroll Progress Bar */}
      <motion.div
        className="fixed top-0 left-0 right-0 h-1 z-50 origin-left"
        style={{ scaleX, background: `linear-gradient(90deg, ${primary}, ${accent})` }}
      />
      {/* Top Utility Bar */}
      <div className="bg-slate-900 text-slate-200 text-[11px] py-2 px-4 hidden sm:block">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-5">
            {contactPhone && (
              <span className="inline-flex items-center gap-1.5">
                <Phone size={12} className="text-teal-400" /> {contactPhone}
              </span>
            )}
            {contactEmail && (
              <span className="inline-flex items-center gap-1.5">
                <Mail size={12} className="text-sky-400" /> {contactEmail}
              </span>
            )}
            {school.city && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={12} className="text-amber-400" /> {school.city}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 font-bold">
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Admissions Open 2026–2027
            </span>
          </div>
        </div>
      </div>

      {/* Top Announcement Bar */}
      {school.newsText && (
        <div
          className="text-white text-xs font-semibold py-2 px-4 text-center relative overflow-hidden"
          style={{ background: `linear-gradient(90deg, ${primary}, ${accent})` }}
        >
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider">
              <Sparkles size={10} /> Notice
            </span>
            <span className="truncate">{school.newsText}</span>
          </div>
        </div>
      )}

      {/* Sticky Glassmorphic Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 py-3 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-3 min-w-0 group">
            <div
              className="h-11 w-11 rounded-xl flex items-center justify-center overflow-hidden border border-slate-200 bg-white shadow-sm shrink-0 group-hover:scale-105 transition"
            >
              {school.logoUrl ? (
                <img src={school.logoUrl} alt={`${school.name} logo`} className="h-full w-full object-contain p-1" />
              ) : (
                <span className="text-sm font-black tracking-wider" style={{ color: primary }}>{initials || "SO"}</span>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-black text-slate-900 truncate tracking-tight">{school.name}</p>
              <p className="text-[11px] font-medium text-slate-500 truncate">
                {school.websiteTagline || "Excellence in Education & Character"}
              </p>
            </div>
          </a>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-bold uppercase tracking-wider text-slate-600">
            <a href="#why-us" className="hover:text-slate-950 transition">Why Us</a>
            <a href="#about" className="hover:text-slate-950 transition">About</a>
            <a href="#academics" className="hover:text-slate-950 transition">Academics</a>
            <a href="#admissions" className="hover:text-slate-950 transition">Admissions</a>
            {gallery.length > 0 && <a href="#gallery" className="hover:text-slate-950 transition">Gallery</a>}
            <a href="#contact" className="hover:text-slate-950 transition">Contact</a>
          </nav>

          {/* Portal Login Dropdown & Mobile Toggle */}
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <button
                type="button"
                onClick={() => setPortalMenuOpen((v) => !v)}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-black text-white shadow-md hover:brightness-110 transition"
                style={{ background: `linear-gradient(135deg, ${primary}, ${accent})` }}
              >
                <GraduationCap size={15} />
                <span>Portal Login</span>
                <ChevronDown size={14} className={`transition-transform ${portalMenuOpen ? "rotate-180" : ""}`} />
              </button>

              <AnimatePresence>
                {portalMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl z-50"
                  >
                    <Link
                      to={`${loginBase}?portal=STUDENT`}
                      onClick={() => setPortalMenuOpen(false)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
                    >
                      <GraduationCap size={15} style={{ color: primary }} /> Student Portal
                    </Link>
                    <Link
                      to={`${loginBase}?portal=PARENT`}
                      onClick={() => setPortalMenuOpen(false)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
                    >
                      <Users size={15} style={{ color: accent }} /> Parent Portal
                    </Link>
                    <Link
                      to={`${loginBase}?portal=SCHOOL_ADMIN`}
                      onClick={() => setPortalMenuOpen(false)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
                    >
                      <ShieldCheck size={15} className="text-slate-600" /> Staff & Admin Login
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="md:hidden rounded-xl border border-slate-200 p-2.5 text-slate-700 hover:bg-slate-100 transition"
              aria-label="Toggle Menu"
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="md:hidden border-t border-slate-200 bg-white overflow-hidden"
            >
              <div className="px-4 py-4 flex flex-col gap-2 text-sm font-bold text-slate-700">
                <a href="#about" onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-2 hover:bg-slate-100">About</a>
                <a href="#academics" onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-2 hover:bg-slate-100">Academics</a>
                {gallery.length > 0 && (
                  <a href="#gallery" onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-2 hover:bg-slate-100">Gallery</a>
                )}
                <a href="#contact" onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-2 hover:bg-slate-100">Contact</a>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Executive Light Hero Section */}
      <section
        id="top"
        className="relative overflow-hidden bg-white border-b border-slate-200"
      >
        <div
          className="absolute inset-0 opacity-[0.07] pointer-events-none"
          style={{
            background: `radial-gradient(circle at 15% 20%, ${primary}, transparent 45%), radial-gradient(circle at 85% 80%, ${accent}, transparent 45%)`,
          }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
          <div className={`grid grid-cols-1 ${slides.length > 0 ? "lg:grid-cols-12" : ""} gap-10 items-center`}>
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className={`${slides.length > 0 ? "lg:col-span-7" : "max-w-3xl"} space-y-5`}
            >
              <div
                className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold uppercase tracking-widest"
                style={{ borderColor: `${primary}33`, backgroundColor: `${primary}0d`, color: primary }}
              >
                <Award size={14} />
                <span>{school.city ? `${school.city} Campus` : "Official Academic Portal"}</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.1] text-slate-900">
                {school.heroTitle || `Shaping Future Leaders at ${school.name}`}
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                {school.heroSubtitle ||
                  "A modern learning environment combining academic rigor, character development, and digital campus connectivity for students, parents, and faculty."}
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <a
                  href="#admissions"
                  className="inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 text-xs sm:text-sm font-black text-white shadow-lg hover:brightness-110 transition"
                  style={{ background: `linear-gradient(135deg, ${primary}, ${accent})` }}
                >
                  <span>Admissions 2026–2027</span>
                  <ArrowRight size={16} />
                </a>
                <Link
                  to={`${loginBase}?portal=STUDENT`}
                  className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white px-6 py-3.5 text-xs sm:text-sm font-bold text-slate-800 hover:bg-slate-50 transition shadow-xs"
                >
                  <GraduationCap size={16} />
                  <span>Student / Parent Portal</span>
                </Link>
              </div>
            </motion.div>

            {slides.length > 0 && (
              <div className="lg:col-span-5">
                <div className="relative aspect-[4/3] rounded-3xl overflow-hidden border border-slate-200 bg-slate-100 shadow-xl">
                  <AnimatePresence mode="wait">
                    <motion.img
                      key={slides[activeSlide]}
                      src={slides[activeSlide]}
                      alt={imageAlt(school.name, activeSlide)}
                      initial={{ opacity: 0, scale: 1.03 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.7 }}
                      className="h-full w-full object-cover"
                    />
                  </AnimatePresence>
                </div>
              </div>
            )}
          </div>

          {/* Quick Stats Strip */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Academic Levels", value: `${school.classes?.length || 12}+ Classes`, icon: BookOpen },
              { label: "Campus Facilities", value: `${school.buildings?.length || 1}+ Blocks`, icon: Building2 },
              { label: "Digital Campus", value: "24/7 Portal Access", icon: GraduationCap },
              { label: "Academic Session", value: "2026–2027 Active", icon: Calendar },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 flex items-center gap-3.5"
              >
                <div
                  className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0 text-white"
                  style={{ backgroundColor: primary }}
                >
                  <stat.icon size={18} />
                </div>
                <div>
                  <p className="text-sm sm:text-base font-black text-slate-900">{stat.value}</p>
                  <p className="text-[11px] font-medium text-slate-500">{stat.label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose Us Pillars */}
      <section id="why-us" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 sm:pt-20">
        <div className="text-center max-w-2xl mx-auto space-y-2 mb-10">
          <p className="text-xs font-black uppercase tracking-[0.2em]" style={{ color: primary }}>Why Choose {school.name}</p>
          <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900">Built for Academic &amp; Character Excellence</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { title: "Qualified Faculty", desc: "Dedicated subject specialists focused on conceptual clarity and mentorship.", icon: Users },
            { title: "Modern Campus", desc: "Well-equipped classrooms, science & computer labs, and safe learning spaces.", icon: Building2 },
            { title: "Digital Parent Connect", desc: "Real-time attendance, exam results, homework, and fee updates via SchoolOS.", icon: ShieldCheck },
            { title: "Holistic Growth", desc: "Balanced focus on academics, discipline, leadership, and co-curriculars.", icon: Award },
          ].map((item, idx) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4, delay: idx * 0.06 }}
              whileHover={{ y: -4 }}
              className="rounded-3xl border border-slate-200 bg-white/90 backdrop-blur-sm p-6 shadow-xs hover:shadow-lg transition space-y-3"
            >
              <div className="h-11 w-11 rounded-2xl flex items-center justify-center text-white shadow-sm" style={{ backgroundColor: primary }}>
                <item.icon size={20} />
              </div>
              <h3 className="text-base font-black text-slate-900">{item.title}</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Interactive Academic Wings */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 sm:pt-20">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-black uppercase tracking-[0.2em]" style={{ color: primary }}>Academic Framework</p>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">Structured Learning Wings</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { id: "early", label: "Early Years" },
                { id: "primary", label: "Primary Wing" },
                { id: "secondary", label: "Middle & High" },
                { id: "cocurricular", label: "Co-Curriculars" },
              ].map((tab) => {
                const active = activeWing === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveWing(tab.id as any)}
                    className={`rounded-xl px-4 py-2 text-xs font-black transition ${
                      active ? "text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                    style={active ? { backgroundColor: primary } : undefined}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {(() => {
            const wings = {
              early: {
                title: "Early Years & Montessori Foundation",
                subtitle: "Playgroup, Nursery & Prep — joyful discovery, phonics, numeracy, and social confidence.",
                points: ["Activity-based sensory learning", "Dedicated caring early-childhood educators", "Safe, colorful, child-friendly classrooms"],
              },
              primary: {
                title: "Primary School (Grades 1 – 5)",
                subtitle: "Building strong core literacy, mathematics, science curiosity, and Islamic & moral values.",
                points: ["Concept-first teaching methodology", "Weekly reading, writing & STEM projects", "Regular parent-teacher progress updates"],
              },
              secondary: {
                title: "Middle & High School (Grades 6 – 10)",
                subtitle: "Rigorous board & concept preparation with practical science and computer labs.",
                points: ["Subject-specialist faculty & lab practicals", "Structured monthly assessments & test series", "Career & academic counseling"],
              },
              cocurricular: {
                title: "Sports, Debates & Character Building",
                subtitle: "Developing leadership, teamwork, public speaking, and physical fitness beyond textbooks.",
                points: ["Inter-house debates, quizzes & science fairs", "Organized sports & physical education", "Community service & leadership clubs"],
              },
            }[activeWing];
            return (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center rounded-2xl bg-slate-50 border border-slate-200/80 p-6">
                <div className="lg:col-span-7 space-y-2">
                  <h3 className="text-xl font-black text-slate-900">{wings.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{wings.subtitle}</p>
                </div>
                <div className="lg:col-span-5 space-y-2.5">
                  {wings.points.map((pt) => (
                    <div key={pt} className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-slate-800 bg-white rounded-xl border border-slate-200 px-3.5 py-2.5">
                      <CheckCircle2 size={16} className="shrink-0" style={{ color: primary }} />
                      <span>{pt}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      </section>

      {/* Principal's Message & Mission / Vision */}
      <section id="about" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Principal's Desk */}
          <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-7 sm:p-10 shadow-sm flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-wider text-white"
                style={{ backgroundColor: primary }}
              >
                Principal&apos;s Message
              </span>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
                Committed to Academic Excellence &amp; Holistic Growth
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {school.principalMessage ||
                  `Welcome to ${school.name}. Our dedicated faculty and modern curriculum empower every student to achieve their highest intellectual, moral, and creative potential in a supportive campus environment.`}
              </p>
            </div>
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-sm font-black text-slate-900">{school.principalName || "Office of the Principal"}</p>
                <p className="text-xs font-medium text-slate-500">{school.name}</p>
              </div>
              <GraduationCap size={28} className="text-slate-300" />
            </div>
          </div>

          {/* Mission & Vision */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="flex-1 rounded-3xl border border-slate-200 bg-white p-7 shadow-sm space-y-3">
              <div className="h-10 w-10 rounded-xl flex items-center justify-center text-white" style={{ backgroundColor: primary }}>
                <Compass size={20} />
              </div>
              <h3 className="text-lg font-black text-slate-900">Our Mission</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {school.mission ||
                  "To nurture curious minds through structured academics, ethical values, and modern digital tools that prepare students for lifelong success."}
              </p>
            </div>

            <div className="flex-1 rounded-3xl border border-slate-200 bg-white p-7 shadow-sm space-y-3">
              <div className="h-10 w-10 rounded-xl flex items-center justify-center text-white" style={{ backgroundColor: accent }}>
                <Sparkles size={20} />
              </div>
              <h3 className="text-lg font-black text-slate-900">Our Vision</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {school.vision ||
                  "To be a benchmark institution recognized for academic distinction, disciplined character, and strong school-parent partnership."}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Academics & Campus Facilities */}
      <section id="academics" className="bg-white border-y border-slate-200 py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-black uppercase tracking-[0.2em]" style={{ color: primary }}>
              Academics &amp; Infrastructure
            </p>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900">
              Programs &amp; Campus Facilities
            </h2>
            <p className="text-sm text-slate-600">
              Structured grade levels and dedicated learning spaces designed for focused student development.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Classes Offered */}
            <div className="rounded-3xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black text-slate-900 flex items-center gap-2.5">
                  <BookOpen size={20} style={{ color: primary }} /> Classes Offered
                </h3>
                <span className="text-xs font-bold text-slate-500">{school.classes?.length || 0} Levels</span>
              </div>
              {school.classes && school.classes.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {school.classes.map((cls) => (
                    <div
                      key={cls.id}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 shadow-xs flex items-center justify-between"
                    >
                      <span className="truncate">{cls.name}</span>
                      {cls.numeric !== null && (
                        <span className="text-[10px] font-mono text-slate-400">#{cls.numeric}</span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">Academic class directory is managed through the school portal.</p>
              )}
            </div>

            {/* Campus Buildings */}
            <div className="rounded-3xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black text-slate-900 flex items-center gap-2.5">
                  <Building2 size={20} style={{ color: accent }} /> Campus Facilities
                </h3>
                <span className="text-xs font-bold text-slate-500">{school.buildings?.length || 0} Blocks</span>
              </div>
              {school.buildings && school.buildings.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {school.buildings.map((bld) => (
                    <div
                      key={bld.id}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs space-y-1"
                    >
                      <p className="text-xs font-black text-slate-900">{bld.name}</p>
                      <p className="text-[11px] font-medium text-slate-500">{bld.buildingType || "Academic Block"}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">Dedicated classrooms, science &amp; computer labs, and student activity areas.</p>
              )}
            </div>
          </div>

          {/* Admissions Process Roadmap */}
          <div id="admissions" className="rounded-3xl border border-slate-200 bg-slate-50 p-6 sm:p-10 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-black uppercase tracking-[0.2em]" style={{ color: primary }}>Admissions 2026–2027</p>
                <h3 className="text-xl sm:text-2xl font-black text-slate-900">Simple 3-Step Admission Process</h3>
              </div>
              {contactPhone && (
                <a
                  href={`tel:${contactPhone}`}
                  className="inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-xs font-black text-white shadow-md hover:brightness-110 transition self-start sm:self-auto"
                  style={{ background: `linear-gradient(135deg, ${primary}, ${accent})` }}
                >
                  <Phone size={14} /> Call Admission Office
                </a>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                { step: "01", title: "Inquiry & Form", desc: "Visit the campus admission office or contact us to collect the registration form." },
                { step: "02", title: "Assessment & Interview", desc: "A friendly placement check and parent-principal interaction for grade readiness." },
                { step: "03", title: "Enrollment & Portal", desc: "Receive your official Admission Slip, Student ID, and SchoolOS Portal credentials." },
              ].map((s) => (
                <div key={s.step} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black px-2.5 py-1 rounded-lg text-white" style={{ backgroundColor: primary }}>Step {s.step}</span>
                    <CheckCircle2 size={16} className="text-emerald-500" />
                  </div>
                  <h4 className="text-sm font-black text-slate-900 pt-1">{s.title}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">{s.desc}</p>
                </div>
              ))}
            </div>

            {/* Quick Admission Inquiry Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const digits = String(contactPhone || "").replace(/\D/g, "");
                const waPhone = digits.startsWith("0") && digits.length >= 10 ? `92${digits.slice(1)}` : digits;
                const msg = `Assalam-o-Alaikum, I would like to inquire about admission at ${school.name}.\nParent Name: ${inquiry.parentName || "N/A"}\nStudent Name: ${inquiry.studentName || "N/A"}\nPhone: ${inquiry.phone || "N/A"}\nTarget Class: ${inquiry.grade || "N/A"}`;
                if (waPhone) {
                  window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
                } else if (contactEmail) {
                  window.location.href = `mailto:${contactEmail}?subject=${encodeURIComponent(`Admission Inquiry - ${school.name}`)}&body=${encodeURIComponent(msg)}`;
                }
              }}
              className="rounded-2xl border border-slate-200 bg-white p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end shadow-xs"
            >
              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Parent Name</label>
                <input
                  required
                  value={inquiry.parentName}
                  onChange={(e) => setInquiry((p) => ({ ...p, parentName: e.target.value }))}
                  placeholder="e.g. Tariq Mahmood"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Student Name</label>
                <input
                  required
                  value={inquiry.studentName}
                  onChange={(e) => setInquiry((p) => ({ ...p, studentName: e.target.value }))}
                  placeholder="e.g. Bilal Tariq"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Mobile Number</label>
                <input
                  required
                  type="tel"
                  value={inquiry.phone}
                  onChange={(e) => setInquiry((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="0300-1234567"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Class Applying For</label>
                <input
                  value={inquiry.grade}
                  onChange={(e) => setInquiry((p) => ({ ...p, grade: e.target.value }))}
                  placeholder="e.g. Grade 5"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl py-2.5 px-4 text-xs font-black text-white shadow-md hover:brightness-110 transition"
                style={{ background: `linear-gradient(135deg, ${primary}, ${accent})` }}
              >
                Send Admission Inquiry
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Campus Gallery */}
      {gallery.length > 0 && (
        <section id="gallery" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-8">
          <div className="flex items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-black uppercase tracking-[0.2em]" style={{ color: primary }}>Campus Life</p>
              <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900">Photo Gallery</h2>
            </div>
            <span className="text-xs font-bold text-slate-500">{gallery.length} Photos</span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {gallery.map((url, idx) => (
              <button
                key={url}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className="group relative aspect-[4/3] rounded-2xl overflow-hidden border border-slate-200 bg-slate-200 shadow-sm focus:outline-none"
              >
                <img
                  src={url}
                  alt={imageAlt(school.name, idx)}
                  className="h-full w-full object-cover group-hover:scale-105 transition duration-500"
                />
                <div className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/40 transition flex items-center justify-center">
                  <ZoomIn size={22} className="text-white opacity-0 group-hover:opacity-100 transition" />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Parent Voices & FAQ Accordion */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Parent Testimonials */}
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-black uppercase tracking-[0.2em]" style={{ color: primary }}>Community Trust</p>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">What Parents Say</h2>
            <div className="space-y-4 pt-2">
              {[
                {
                  quote: "The teachers are attentive and the SchoolOS portal keeps us updated on attendance, homework, and exam results every single day.",
                  author: "Parent of Grade 7 Student",
                },
                {
                  quote: "Strong focus on both academics and moral character. Our children genuinely enjoy coming to campus.",
                  author: "Parent of Grade 3 Student",
                },
              ].map((t, i) => (
                <div key={i} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
                  <Quote size={18} style={{ color: primary }} />
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                  <p className="text-xs font-black text-slate-900">— {t.author}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive FAQ Accordion */}
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs font-black uppercase tracking-[0.2em]" style={{ color: accent }}>Admissions &amp; Portal FAQ</p>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">Frequently Asked Questions</h2>
            <div className="space-y-3 pt-2">
              {[
                {
                  q: "How do I apply for admission for the 2026–2027 session?",
                  a: "Fill out the Quick Admission Inquiry form above or visit our campus admission office. Our team will schedule a friendly placement assessment and parent interaction.",
                },
                {
                  q: "How do parents and students access the online portal?",
                  a: "Upon admission, every student receives a Friendly Login ID and password. Click 'Portal Login' in the top bar to view attendance, timetables, homework, and fee receipts.",
                },
                {
                  q: "What safety and campus facilities are provided?",
                  a: "Our campus features dedicated academic blocks, science and computer labs, supervised activity areas, and strict visitor verification.",
                },
              ].map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={faq.q} className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left text-xs sm:text-sm font-black text-slate-900 hover:bg-slate-50 transition"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown size={16} className={`shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                    </button>
                    <AnimatePresence>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <p className="px-5 pb-4 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                            {faq.a}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Contact & Location (Light Theme) */}
      <section id="contact" className="bg-slate-100 border-t border-slate-200 text-slate-900 py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-black uppercase tracking-[0.2em]" style={{ color: primary }}>Get In Touch</p>
              <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900">Visit or Contact {school.name}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                For admissions, academic inquiries, or parent support, reach out to our campus administration office.
              </p>
              {school.mapsUrl && (
                <a
                  href={school.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-white border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 transition shadow-xs"
                >
                  <MapPin size={14} style={{ color: primary }} /> Open in Google Maps <ExternalLink size={12} />
                </a>
              )}
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2 shadow-xs">
                <Phone size={18} style={{ color: primary }} />
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Phone</p>
                <p className="text-sm font-bold text-slate-900 break-all">{contactPhone || "Contact Office"}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2 shadow-xs">
                <Mail size={18} style={{ color: accent }} />
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Email</p>
                <p className="text-sm font-bold text-slate-900 break-all">{contactEmail || "info@school.edu.pk"}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2 shadow-xs">
                <MapPin size={18} style={{ color: primary }} />
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Campus Address</p>
                <p className="text-sm font-bold text-slate-900">{contactAddress || "Main Campus"}</p>
              </div>
            </div>
          </div>

          <div className="pt-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <p>© {new Date().getFullYear()} {school.name}. All rights reserved.</p>
            <p>Powered by <span className="font-bold text-slate-800">SchoolOS ERP</span></p>
          </div>
        </div>
      </section>

      {/* Back to Top Button */}
      <AnimatePresence>
        {showTopBtn && (
          <motion.button
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="fixed bottom-6 right-6 z-40 h-11 w-11 rounded-2xl text-white shadow-xl flex items-center justify-center hover:brightness-110 transition"
            style={{ background: `linear-gradient(135deg, ${primary}, ${accent})` }}
            aria-label="Back to top"
          >
            <ArrowUp size={18} />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {lightboxIndex !== null && gallery[lightboxIndex] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setLightboxIndex(null)}
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              className="absolute top-5 right-5 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20 transition"
              aria-label="Close"
            >
              <X size={20} />
            </button>
            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIndex((lightboxIndex - 1 + gallery.length) % gallery.length);
                  }}
                  className="absolute left-4 rounded-full bg-white/10 p-3 text-white hover:bg-white/20 transition"
                  aria-label="Previous"
                >
                  <ChevronLeft size={22} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIndex((lightboxIndex + 1) % gallery.length);
                  }}
                  className="absolute right-4 rounded-full bg-white/10 p-3 text-white hover:bg-white/20 transition"
                  aria-label="Next"
                >
                  <ChevronRight size={22} />
                </button>
              </>
            )}
            <img
              src={gallery[lightboxIndex]}
              alt={imageAlt(school.name, lightboxIndex)}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[85vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
