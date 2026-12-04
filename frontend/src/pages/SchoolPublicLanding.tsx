import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft, ArrowRight, ArrowUp, BookOpen, Building2, Calendar,
  CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Compass,
  ExternalLink, FileText, FlaskConical, GraduationCap, Library,
  Mail, MapPin, Menu, MessageSquare, Monitor, Phone, Quote,
  ShieldCheck, Sparkles, Trees, Users, X, ZoomIn,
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
  adminContact?: { name: string; email?: string | null; phone?: string | null; address?: string | null } | null;
  classes?: Array<{ id: string; name: string; numeric: number | null }>;
  buildings?: Array<{
    id: string;
    name: string;
    buildingType: string | null;
    hasComputerLab?: boolean;
    hasScienceLab?: boolean;
    hasLibrary?: boolean;
    hasPlayground?: boolean;
  }>;
  announcements?: Array<{ id: string; title: string; content: string; publishedAt: string; isPinned?: boolean }>;
  events?: Array<{ id: string; title: string; description?: string | null; startDate: string; endDate?: string | null; location?: string | null }>;
  offlineNotice?: { title: string; message: string } | null;
}

const isValidColor = (value?: string) => /^#[0-9a-f]{6}$/i.test(value || "");

function formatWhatsAppDigits(raw?: string | null): string {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0") && digits.length >= 10) return `92${digits.slice(1)}`;
  if (digits.startsWith("3") && digits.length === 10) return `92${digits}`;
  return digits;
}

export default function SchoolPublicLanding() {
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const prefersReducedMotion = useReducedMotion();

  const [school, setSchool] = useState<SchoolPublicData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [portalMenuOpen, setPortalMenuOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [showTopBtn, setShowTopBtn] = useState(false);

  // Real Backend Admission Inquiry State
  const [admissionForm, setAdmissionForm] = useState({
    parentName: "",
    studentName: "",
    phone: "",
    email: "",
    grade: "",
    message: "",
  });
  const [admissionSubmitting, setAdmissionSubmitting] = useState(false);
  const [admissionStatus, setAdmissionStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  // Real Backend Contact Inquiry State
  const [contactForm, setContactForm] = useState({
    parentName: "",
    phone: "",
    email: "",
    message: "",
  });
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactStatus, setContactStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    const onScroll = () => setShowTopBtn(window.scrollY > 500);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!schoolSlug) {
      setError("School website not found.");
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiClient
      .get(`/public/tenant/slug/${encodeURIComponent(schoolSlug)}`)
      .then(({ data }) => {
        if (cancelled) return;
        if (!data.isActive) {
          setError("This school's public website is currently offline.");
          return;
        }
        setSchool(data);

        // Dynamic SEO Title, Meta Description, Canonical, OpenGraph & JSON-LD
        const citySuffix = data.city ? ` in ${data.city}` : "";
        const seoTitle = `${data.name} | Quality Education${citySuffix}`;
        const seoDesc =
          data.heroSubtitle ||
          `Discover ${data.name}${citySuffix} — academic programs, admissions, campus facilities, and parent-student portal.`;
        const canonicalUrl = `${window.location.origin}/school/${data.slug}`;

        document.title = seoTitle;

        const setMeta = (attr: "name" | "property", key: string, content: string) => {
          let el = document.querySelector(`meta[${attr}="${key}"]`);
          if (!el) {
            el = document.createElement("meta");
            el.setAttribute(attr, key);
            document.head.appendChild(el);
          }
          el.setAttribute("content", content);
        };

        setMeta("name", "description", seoDesc);
        setMeta("property", "og:title", seoTitle);
        setMeta("property", "og:description", seoDesc);
        setMeta("property", "og:type", "website");
        setMeta("property", "og:url", canonicalUrl);
        if (data.heroImageUrl || data.logoUrl) {
          setMeta("property", "og:image", data.heroImageUrl || data.logoUrl);
        }

        let canonical = document.querySelector('link[rel="canonical"]');
        if (!canonical) {
          canonical = document.createElement("link");
          canonical.setAttribute("rel", "canonical");
          document.head.appendChild(canonical);
        }
        canonical.setAttribute("href", canonicalUrl);

        // EducationalOrganization JSON-LD
        const ldId = "school-public-jsonld";
        let ldScript = document.getElementById(ldId) as HTMLScriptElement | null;
        if (!ldScript) {
          ldScript = document.createElement("script");
          ldScript.id = ldId;
          ldScript.type = "application/ld+json";
          document.head.appendChild(ldScript);
        }
        ldScript.textContent = JSON.stringify({
          "@context": "https://schema.org",
          "@type": "School",
          name: data.name,
          url: canonicalUrl,
          ...(data.logoUrl ? { logo: data.logoUrl } : {}),
          ...(data.email ? { email: data.email } : {}),
          ...(data.phone ? { telephone: data.phone } : {}),
          ...(data.address || data.city
            ? {
                address: {
                  "@type": "PostalAddress",
                  streetAddress: data.address || "",
                  addressLocality: data.city || "",
                  addressCountry: data.country || "Pakistan",
                },
              }
            : {}),
        });
      })
      .catch(() => {
        if (!cancelled) setError("School website not found or currently unavailable.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [schoolSlug]);

  const gallery = useMemo(
    () => [...new Set((school?.galleryUrls || []).filter((url): url is string => Boolean(url)))].slice(0, 12),
    [school?.galleryUrls],
  );

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightboxIndex(null);
      if (event.key === "ArrowRight") {
        setLightboxIndex((c) => (c === null ? null : (c + 1) % gallery.length));
      }
      if (event.key === "ArrowLeft") {
        setLightboxIndex((c) => (c === null ? null : (c - 1 + gallery.length) % gallery.length));
      }
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lightboxIndex, gallery.length]);

  const navy = "#10243A";
  const royal = isValidColor(school?.themeColor) ? school!.themeColor! : "#174B83";
  const gold = isValidColor(school?.accentColor) ? school!.accentColor! : "#C6A15B";

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAFAF7] flex flex-col items-center justify-center gap-4 text-[#10243A]">
        <div className="h-10 w-10 rounded-full border-2 border-[#174B83]/20 border-t-[#174B83] animate-spin" />
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Loading School Website...</p>
      </div>
    );
  }

  if (error || !school) {
    return (
      <div className="min-h-screen bg-[#FAFAF7] flex items-center justify-center p-6 text-[#10243A]">
        <div className="max-w-md w-full rounded-xl border border-slate-200 bg-white p-8 text-center space-y-5 shadow-sm">
          <div className="mx-auto h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center text-[#10243A]">
            <ShieldCheck size={24} />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold tracking-tight">Website Unavailable</h1>
            <p className="text-sm text-slate-600">{error || "School website could not be loaded."}</p>
          </div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-lg bg-[#10243A] text-white px-5 py-2.5 text-xs font-semibold hover:bg-[#174B83] transition"
          >
            <ArrowLeft size={14} /> Return Home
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

  const contactPhone = school.phone || school.adminContact?.phone || "";
  const contactEmail = school.email || school.adminContact?.email || "";
  const contactAddress = [school.address || school.adminContact?.address, school.city, school.country]
    .filter(Boolean)
    .join(", ");
  const waDigits = formatWhatsAppDigits(contactPhone);
  const loginBase = `/${school.slug}/login`;

  const heroImage = school.heroImageUrl || gallery[0] || "";
  const introImage = school.headerImageUrl || gallery[1] || gallery[0] || "";

  // Derive real campus facilities from school.buildings
  const derivedFacilities = (() => {
    const blds = school.buildings || [];
    if (blds.length === 0) return [];
    const items: Array<{ title: string; detail: string; icon: typeof Building2 }> = [];
    blds.forEach((b) => {
      items.push({
        title: b.name,
        detail: b.buildingType || "Dedicated Academic Wing & Classrooms",
        icon: Building2,
      });
    });
    if (blds.some((b) => b.hasScienceLab)) {
      items.push({ title: "Science Laboratories", detail: "Equipped Physics, Chemistry & Biology practical labs.", icon: FlaskConical });
    }
    if (blds.some((b) => b.hasComputerLab)) {
      items.push({ title: "Computer Laboratory", detail: "Modern computing workstations for digital literacy.", icon: Monitor });
    }
    if (blds.some((b) => b.hasLibrary)) {
      items.push({ title: "School Library", detail: "Quiet reading room and curated academic resource collection.", icon: Library });
    }
    if (blds.some((b) => b.hasPlayground)) {
      items.push({ title: "Sports & Playground", detail: "Supervised outdoor sports and physical education grounds.", icon: Trees });
    }
    return items;
  })();

  const handleAdmissionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdmissionSubmitting(true);
    setAdmissionStatus(null);
    try {
      const res = await apiClient.post(`/public/tenant/slug/${encodeURIComponent(school.slug)}/inquiry`, {
        ...admissionForm,
        type: "ADMISSION",
      });
      setAdmissionStatus({ ok: true, msg: res.data?.message || "Admission inquiry submitted successfully." });
      setAdmissionForm({ parentName: "", studentName: "", phone: "", email: "", grade: "", message: "" });
    } catch (err: any) {
      setAdmissionStatus({
        ok: false,
        msg: err?.response?.data?.message || "Unable to submit inquiry right now. Please contact the school office directly.",
      });
    } finally {
      setAdmissionSubmitting(false);
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactSubmitting(true);
    setContactStatus(null);
    try {
      const res = await apiClient.post(`/public/tenant/slug/${encodeURIComponent(school.slug)}/inquiry`, {
        ...contactForm,
        type: "CONTACT",
      });
      setContactStatus({ ok: true, msg: res.data?.message || "Your message has been sent to the school office." });
      setContactForm({ parentName: "", phone: "", email: "", message: "" });
    } catch (err: any) {
      setContactStatus({
        ok: false,
        msg: err?.response?.data?.message || "Unable to send message right now.",
      });
    } finally {
      setContactSubmitting(false);
    }
  };

  const hasNewsOrEvents = (school.announcements?.length || 0) > 0 || (school.events?.length || 0) > 0;

  return (
    <div className="min-h-screen bg-[#FAFAF7] text-[#10243A] antialiased selection:bg-[#174B83] selection:text-white">
      {/* 1. Top Institutional Utility Bar */}
      <div className="bg-[#10243A] text-slate-200 text-[11px] py-2 px-4 border-b border-white/10">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            {contactPhone && (
              <a href={`tel:${contactPhone}`} className="inline-flex items-center gap-1.5 hover:text-white transition">
                <Phone size={12} style={{ color: gold }} />
                <span>{contactPhone}</span>
              </a>
            )}
            {contactEmail && (
              <a href={`mailto:${contactEmail}`} className="inline-flex items-center gap-1.5 hover:text-white transition">
                <Mail size={12} style={{ color: gold }} />
                <span>{contactEmail}</span>
              </a>
            )}
            {school.city && (
              <span className="hidden md:inline-flex items-center gap-1.5 text-slate-300">
                <MapPin size={12} style={{ color: gold }} />
                <span>{school.city}{school.country ? `, ${school.country}` : ""}</span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-4">
            {school.newsText && (
              <span className="hidden lg:inline-block text-slate-300 truncate max-w-md">{school.newsText}</span>
            )}
            <a href="#admissions" className="font-semibold hover:underline" style={{ color: gold }}>
              Admissions Open
            </a>
          </div>
        </div>
      </div>

      {/* 2. Sticky Institutional Navigation */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 py-3 flex items-center justify-between gap-4">
          <a href="#home" className="flex items-center gap-3 min-w-0">
            <div className="h-11 w-11 rounded-lg border border-slate-200 bg-white flex items-center justify-center overflow-hidden shrink-0">
              {school.logoUrl ? (
                <img src={school.logoUrl} alt={`${school.name} official crest`} className="h-full w-full object-contain p-1" />
              ) : (
                <span className="text-sm font-bold tracking-wider" style={{ color: navy }}>{initials || "SC"}</span>
              )}
            </div>
            <div className="min-w-0">
              <span className="block text-sm sm:text-base font-bold text-[#10243A] truncate tracking-tight">
                {school.name}
              </span>
              {school.websiteTagline && (
                <span className="block text-[11px] text-slate-500 truncate">{school.websiteTagline}</span>
              )}
            </div>
          </a>

          <nav className="hidden xl:flex items-center gap-6 text-xs font-semibold uppercase tracking-wider text-slate-700" aria-label="Main Navigation">
            <a href="#home" className="hover:text-[#174B83] transition">Home</a>
            <a href="#about" className="hover:text-[#174B83] transition">About Us</a>
            <a href="#academics" className="hover:text-[#174B83] transition">Academics</a>
            <a href="#admissions" className="hover:text-[#174B83] transition">Admissions</a>
            {derivedFacilities.length > 0 && <a href="#facilities" className="hover:text-[#174B83] transition">Facilities</a>}
            <a href="#news" className="hover:text-[#174B83] transition">News &amp; Events</a>
            <a href="#contact" className="hover:text-[#174B83] transition">Contact Us</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href="#admissions"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#10243A] px-3.5 py-2 text-xs font-semibold text-[#10243A] hover:bg-[#10243A] hover:text-white transition"
            >
              Apply for Admission
            </a>

            <div className="relative">
              <button
                type="button"
                onClick={() => setPortalMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white transition hover:opacity-95"
                style={{ backgroundColor: royal }}
                aria-expanded={portalMenuOpen}
              >
                <GraduationCap size={15} />
                <span>Parent / Portal</span>
                <ChevronDown size={14} className={`transition-transform ${portalMenuOpen ? "rotate-180" : ""}`} />
              </button>

              <AnimatePresence>
                {portalMenuOpen && (
                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    className="absolute right-0 mt-2 w-52 rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg z-50"
                  >
                    <Link
                      to={`${loginBase}?portal=STUDENT`}
                      onClick={() => setPortalMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[#F3F5F8]"
                    >
                      <GraduationCap size={14} style={{ color: royal }} /> Student Portal
                    </Link>
                    <Link
                      to={`${loginBase}?portal=PARENT`}
                      onClick={() => setPortalMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[#F3F5F8]"
                    >
                      <Users size={14} style={{ color: gold }} /> Parent Portal
                    </Link>
                    <Link
                      to={`${loginBase}?portal=SCHOOL_ADMIN`}
                      onClick={() => setPortalMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[#F3F5F8]"
                    >
                      <ShieldCheck size={14} className="text-slate-600" /> Staff &amp; Admin Login
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="xl:hidden rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100"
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
              className="xl:hidden border-t border-slate-200 bg-white overflow-hidden"
            >
              <nav className="px-4 py-3 flex flex-col gap-1 text-sm font-semibold text-slate-700">
                <a href="#home" onClick={() => setMenuOpen(false)} className="rounded-md px-3 py-2 hover:bg-[#F3F5F8]">Home</a>
                <a href="#about" onClick={() => setMenuOpen(false)} className="rounded-md px-3 py-2 hover:bg-[#F3F5F8]">About Us</a>
                <a href="#academics" onClick={() => setMenuOpen(false)} className="rounded-md px-3 py-2 hover:bg-[#F3F5F8]">Academics</a>
                <a href="#admissions" onClick={() => setMenuOpen(false)} className="rounded-md px-3 py-2 hover:bg-[#F3F5F8]">Admissions</a>
                {derivedFacilities.length > 0 && (
                  <a href="#facilities" onClick={() => setMenuOpen(false)} className="rounded-md px-3 py-2 hover:bg-[#F3F5F8]">Facilities</a>
                )}
                <a href="#news" onClick={() => setMenuOpen(false)} className="rounded-md px-3 py-2 hover:bg-[#F3F5F8]">News &amp; Events</a>
                <a href="#contact" onClick={() => setMenuOpen(false)} className="rounded-md px-3 py-2 hover:bg-[#F3F5F8]">Contact Us</a>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* 3. Cinematic Editorial Hero Section (Single Strong Image, No Auto Slider) */}
      <section id="home" className="relative bg-[#10243A] text-white overflow-hidden">
        {heroImage && (
          <img
            src={heroImage}
            alt={`${school.name} campus`}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background: heroImage
              ? "linear-gradient(90deg, rgba(16,36,58,0.92) 0%, rgba(16,36,58,0.78) 55%, rgba(16,36,58,0.55) 100%)"
              : "linear-gradient(135deg, #10243A 0%, #174B83 100%)",
          }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 lg:py-36">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="max-w-2xl space-y-6"
          >
            <p className="text-xs font-bold uppercase tracking-[0.22em]" style={{ color: gold }}>
              Welcome to {school.name}
            </p>

            <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-bold tracking-tight leading-[1.12] font-serif">
              {school.heroTitle || "Inspiring Young Minds. Building Brighter Futures."}
            </h1>

            <p className="text-base sm:text-lg text-slate-200 leading-relaxed">
              {school.heroSubtitle ||
                "A place where knowledge, character and creativity come together to prepare students for a successful future."}
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <a
                href="#admissions"
                className="inline-flex items-center gap-2 rounded-lg px-6 py-3.5 text-xs sm:text-sm font-semibold text-[#10243A] shadow-sm transition hover:brightness-105"
                style={{ backgroundColor: gold }}
              >
                <span>Explore Admissions</span>
                <ArrowRight size={16} />
              </a>
              <a
                href="#about"
                className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-6 py-3.5 text-xs sm:text-sm font-semibold text-white hover:bg-white/20 transition"
              >
                <span>Discover Our School</span>
              </a>
            </div>

            <p className="pt-4 text-xs font-medium tracking-wider text-slate-300 border-t border-white/15 inline-block">
              Excellence in Education &nbsp;|&nbsp; Character &nbsp;|&nbsp; Leadership
            </p>
          </motion.div>
        </div>
      </section>

      {/* 4. School Introduction (About Us) */}
      <section id="about" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className={`grid grid-cols-1 ${introImage ? "lg:grid-cols-12" : ""} gap-10 lg:gap-14 items-center`}>
          {introImage && (
            <div className="lg:col-span-6">
              <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-white shadow-sm aspect-[4/3]">
                <img
                  src={introImage}
                  alt={`${school.name} learning environment`}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          )}

          <div className={`${introImage ? "lg:col-span-6" : "max-w-4xl"} space-y-5`}>
            <p className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: royal }}>
              About Our School
            </p>
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#10243A] font-serif">
              Tradition of Academic Rigor &amp; Character Building
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {school.mission ||
                `${school.name} is committed to providing a disciplined, supportive, and intellectually stimulating environment where students develop strong academic foundations alongside moral integrity.`}
            </p>
            {school.vision && (
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed border-l-2 pl-4" style={{ borderColor: gold }}>
                {school.vision}
              </p>
            )}

            <div className="grid grid-cols-2 gap-4 pt-3">
              {[
                "Educational Philosophy",
                "Structured Learning Environment",
                "Academic Development",
                "Student Character Building",
              ].map((pillar) => (
                <div key={pillar} className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#10243A]">
                  <CheckCircle2 size={16} className="shrink-0" style={{ color: gold }} />
                  <span>{pillar}</span>
                </div>
              ))}
            </div>

            <div className="pt-2">
              <a
                href="#academics"
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold hover:underline"
                style={{ color: royal }}
              >
                <span>Explore Academic Programs</span>
                <ArrowRight size={15} />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Principal's Message (Shown only when configured by school) */}
      {(school.principalName || school.principalMessage) && (
        <section className="bg-[#F3F5F8] border-y border-slate-200 py-16 sm:py-20">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-xl border border-slate-200 bg-white p-8 sm:p-12 shadow-sm space-y-6">
              <div className="flex items-center gap-3">
                <Quote size={26} style={{ color: gold }} />
                <p className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: royal }}>
                  Principal&apos;s Message
                </p>
              </div>
              {school.principalMessage && (
                <blockquote className="text-base sm:text-xl text-[#10243A] leading-relaxed font-serif italic">
                  &ldquo;{school.principalMessage}&rdquo;
                </blockquote>
              )}
              <div className="pt-4 border-t border-slate-100">
                <p className="text-sm font-bold text-[#10243A]">{school.principalName || "Office of the Principal"}</p>
                <p className="text-xs text-slate-500">Principal, {school.name}</p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 6. Academic Programs (Actual classes configured by school) */}
      <section id="academics" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-10">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: royal }}>
            Academic Programs
          </p>
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#10243A] font-serif">
            Educational Levels Offered
          </h2>
          <p className="text-sm text-slate-600">
            Structured grade levels tailored to foster curiosity, conceptual mastery, and examination readiness.
          </p>
        </div>

        {school.classes && school.classes.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {school.classes.map((cls) => (
              <div
                key={cls.id}
                className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs hover:border-[#174B83]/50 transition space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#F3F5F8] text-[#174B83]">
                    <BookOpen size={18} />
                  </span>
                  {cls.numeric !== null && (
                    <span className="text-[11px] font-mono font-semibold text-slate-400">Level {cls.numeric}</span>
                  )}
                </div>
                <h3 className="text-base font-bold text-[#10243A]">{cls.name}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Comprehensive curriculum with continuous assessment and dedicated faculty guidance.
                </p>
                <a
                  href="#admissions"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
                  style={{ color: royal }}
                >
                  <span>Inquire for {cls.name}</span>
                  <ArrowRight size={13} />
                </a>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Academic grade levels are managed by {school.name} administration. Contact our admissions office for class availability.
          </div>
        )}
      </section>

      {/* 7. Why Choose Our School */}
      <section className="bg-[#F3F5F8] border-y border-slate-200 py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: royal }}>
              Our Strengths
            </p>
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#10243A] font-serif">
              Why Families Trust {school.name}
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { title: "Qualified Faculty", desc: "Experienced educators committed to conceptual clarity and personal mentorship.", icon: Users },
              { title: "Quality Education", desc: "Structured syllabus, regular assessments, and transparent progress tracking.", icon: BookOpen },
              { title: "Character Development", desc: "Strong emphasis on ethics, discipline, respect, and civic responsibility.", icon: Compass },
              { title: "Parent-School Partnership", desc: "Dedicated online portal keeping parents informed on attendance and academics.", icon: ShieldCheck },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 shadow-xs">
                <div className="h-10 w-10 rounded-lg bg-[#10243A] text-white flex items-center justify-center">
                  <item.icon size={18} style={{ color: gold }} />
                </div>
                <h3 className="text-sm font-bold text-[#10243A]">{item.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Campus & Facilities (Actual buildings & lab flags) */}
      {derivedFacilities.length > 0 && (
        <section id="facilities" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-10">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: royal }}>
              Campus Infrastructure
            </p>
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#10243A] font-serif">
              Campus &amp; Facilities
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {derivedFacilities.map((fac) => (
              <div key={fac.title} className="rounded-xl border border-slate-200 bg-white p-6 flex items-start gap-4 shadow-xs">
                <div className="h-10 w-10 rounded-lg bg-[#F3F5F8] text-[#174B83] flex items-center justify-center shrink-0">
                  <fac.icon size={18} />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#10243A]">{fac.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{fac.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 9. Admissions Section (Real Backend Enquiry Integration) */}
      <section id="admissions" className="bg-[#10243A] text-white py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-bold uppercase tracking-[0.22em]" style={{ color: gold }}>
              Admissions
            </p>
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight font-serif">
              Begin Your Child&apos;s Journey Towards Excellence.
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              We welcome applications from families seeking a disciplined, supportive, and academically strong learning environment.
            </p>

            <div className="space-y-4 pt-2">
              <div className="rounded-lg border border-white/15 bg-white/5 p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: gold }}>
                  Admission Process
                </h3>
                <ol className="text-xs sm:text-sm text-slate-200 space-y-1.5 list-decimal list-inside">
                  <li>Submit an Admission Enquiry online or at the campus office.</li>
                  <li>Schedule an age-appropriate assessment and parent interaction.</li>
                  <li>Complete enrollment &amp; receive your official Student Portal credentials.</li>
                </ol>
              </div>

              <div className="rounded-lg border border-white/15 bg-white/5 p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: gold }}>
                  <FileText size={14} /> Required Documents
                </h3>
                <ul className="text-xs sm:text-sm text-slate-200 space-y-1 list-disc list-inside">
                  <li>Student B-Form / Birth Certificate copy</li>
                  <li>Parent / Guardian CNIC copy</li>
                  <li>Previous school report card / leaving certificate (if applicable)</li>
                  <li>Two recent passport-size photographs</li>
                </ul>
              </div>
            </div>

            {contactPhone && (
              <div className="flex flex-wrap gap-3 pt-2">
                <a
                  href={`tel:${contactPhone}`}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition"
                >
                  <Phone size={14} /> Contact Admissions Office
                </a>
                {waDigits && (
                  <a
                    href={`https://wa.me/${waDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition"
                  >
                    <MessageSquare size={14} /> WhatsApp Admissions
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Real Backend Admission Enquiry Form */}
          <div className="lg:col-span-6">
            <form
              onSubmit={handleAdmissionSubmit}
              className="rounded-xl bg-white text-[#10243A] p-6 sm:p-8 shadow-xl space-y-4"
            >
              <div className="space-y-1 border-b border-slate-100 pb-4">
                <h3 className="text-lg font-bold">Admission Enquiry Form</h3>
                <p className="text-xs text-slate-500">
                  Submit your details directly to {school.name}&apos;s admission office.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Parent / Guardian Name *</label>
                  <input
                    required
                    value={admissionForm.parentName}
                    onChange={(e) => setAdmissionForm((p) => ({ ...p, parentName: e.target.value }))}
                    placeholder="Full name"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#10243A] focus:outline-none focus:ring-2 focus:ring-[#174B83]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Student Name *</label>
                  <input
                    required
                    value={admissionForm.studentName}
                    onChange={(e) => setAdmissionForm((p) => ({ ...p, studentName: e.target.value }))}
                    placeholder="Child's full name"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#10243A] focus:outline-none focus:ring-2 focus:ring-[#174B83]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Mobile Number *</label>
                  <input
                    required
                    type="tel"
                    value={admissionForm.phone}
                    onChange={(e) => setAdmissionForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="0300-1234567"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#10243A] focus:outline-none focus:ring-2 focus:ring-[#174B83]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Class Applying For</label>
                  {school.classes && school.classes.length > 0 ? (
                    <select
                      value={admissionForm.grade}
                      onChange={(e) => setAdmissionForm((p) => ({ ...p, grade: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#10243A] bg-white focus:outline-none focus:ring-2 focus:ring-[#174B83]"
                    >
                      <option value="">Select Class</option>
                      {school.classes.map((c) => (
                        <option key={c.id} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      value={admissionForm.grade}
                      onChange={(e) => setAdmissionForm((p) => ({ ...p, grade: e.target.value }))}
                      placeholder="e.g. Grade 5"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#10243A] focus:outline-none focus:ring-2 focus:ring-[#174B83]"
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Email Address (Optional)</label>
                <input
                  type="email"
                  value={admissionForm.email}
                  onChange={(e) => setAdmissionForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="parent@example.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#10243A] focus:outline-none focus:ring-2 focus:ring-[#174B83]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Notes / Questions</label>
                <textarea
                  rows={3}
                  value={admissionForm.message}
                  onChange={(e) => setAdmissionForm((p) => ({ ...p, message: e.target.value }))}
                  placeholder="Any specific question regarding admission or schedule..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#10243A] focus:outline-none focus:ring-2 focus:ring-[#174B83]"
                />
              </div>

              {admissionStatus && (
                <div
                  className={`rounded-lg p-3 text-xs font-semibold ${
                    admissionStatus.ok ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-rose-50 text-rose-800 border border-rose-200"
                  }`}
                >
                  {admissionStatus.msg}
                </div>
              )}

              <button
                type="submit"
                disabled={admissionSubmitting}
                className="w-full rounded-lg py-3 text-xs sm:text-sm font-bold text-white transition hover:opacity-95 disabled:opacity-60"
                style={{ backgroundColor: royal }}
              >
                {admissionSubmitting ? "Submitting Enquiry..." : "Apply for Admission"}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* 10. News & Events (Real School Announcements & Events) */}
      <section id="news" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-10">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: royal }}>
            Campus Updates
          </p>
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#10243A] font-serif">
            News &amp; Events
          </h2>
        </div>

        {hasNewsOrEvents ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {(school.announcements || []).map((ann) => (
              <article key={ann.id} className="rounded-xl border border-slate-200 bg-white p-6 space-y-2.5 shadow-xs">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                  <span className="uppercase tracking-wider" style={{ color: royal }}>Announcement</span>
                  <span>{new Date(ann.publishedAt).toLocaleDateString()}</span>
                </div>
                <h3 className="text-base font-bold text-[#10243A]">{ann.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{ann.content}</p>
              </article>
            ))}
            {(school.events || []).map((evt) => (
              <article key={evt.id} className="rounded-xl border border-slate-200 bg-white p-6 space-y-2.5 shadow-xs">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                  <span className="inline-flex items-center gap-1 uppercase tracking-wider" style={{ color: gold }}>
                    <Calendar size={12} /> School Event
                  </span>
                  <span>{new Date(evt.startDate).toLocaleDateString()}</span>
                </div>
                <h3 className="text-base font-bold text-[#10243A]">{evt.title}</h3>
                {evt.description && <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{evt.description}</p>}
                {evt.location && (
                  <p className="text-xs text-slate-500 inline-flex items-center gap-1">
                    <MapPin size={12} /> {evt.location}
                  </p>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No published announcements or upcoming public events at this time.
          </div>
        )}
      </section>

      {/* 11. Photo Gallery (Only approved school gallery photos) */}
      {gallery.length > 0 && (
        <section id="gallery" className="bg-[#F3F5F8] border-t border-slate-200 py-16 sm:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: royal }}>Campus Life</p>
                <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#10243A] font-serif">Photo Gallery</h2>
              </div>
              <span className="text-xs font-semibold text-slate-500">{gallery.length} Photographs</span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {gallery.map((url, idx) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-white shadow-xs focus:outline-none focus:ring-2 focus:ring-[#174B83]"
                >
                  <img
                    src={url}
                    alt={`${school.name} campus photograph ${idx + 1}`}
                    loading="lazy"
                    className="h-full w-full object-cover group-hover:scale-105 transition duration-500"
                  />
                  <div className="absolute inset-0 bg-[#10243A]/0 group-hover:bg-[#10243A]/40 transition flex items-center justify-center">
                    <ZoomIn size={20} className="text-white opacity-0 group-hover:opacity-100 transition" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 12. Contact Section */}
      <section id="contact" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: royal }}>Contact Us</p>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#10243A] font-serif">
                Get in Touch with {school.name}
              </h2>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 flex items-start gap-3.5">
                <MapPin size={18} className="shrink-0 mt-0.5" style={{ color: royal }} />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Campus Address</p>
                  <p className="text-sm font-semibold text-[#10243A] mt-0.5">{contactAddress || "Main Campus"}</p>
                </div>
              </div>

              {contactPhone && (
                <a
                  href={`tel:${contactPhone}`}
                  className="rounded-xl border border-slate-200 bg-white p-4 flex items-start gap-3.5 hover:border-[#174B83]/50 transition block"
                >
                  <Phone size={18} className="shrink-0 mt-0.5" style={{ color: royal }} />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Phone</p>
                    <p className="text-sm font-semibold text-[#10243A] mt-0.5">{contactPhone}</p>
                  </div>
                </a>
              )}

              {contactEmail && (
                <a
                  href={`mailto:${contactEmail}`}
                  className="rounded-xl border border-slate-200 bg-white p-4 flex items-start gap-3.5 hover:border-[#174B83]/50 transition block"
                >
                  <Mail size={18} className="shrink-0 mt-0.5" style={{ color: royal }} />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Official Email</p>
                    <p className="text-sm font-semibold text-[#10243A] mt-0.5 break-all">{contactEmail}</p>
                  </div>
                </a>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              {waDigits && (
                <a
                  href={`https://wa.me/${waDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition"
                >
                  <MessageSquare size={14} /> WhatsApp Office
                </a>
              )}
              {school.mapsUrl && (
                <a
                  href={school.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#10243A] hover:bg-slate-50 transition"
                >
                  <MapPin size={14} /> View on Google Maps <ExternalLink size={12} />
                </a>
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            <form
              onSubmit={handleContactSubmit}
              className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-4"
            >
              <h3 className="text-lg font-bold text-[#10243A]">Send a Message</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Your Name *</label>
                  <input
                    required
                    value={contactForm.parentName}
                    onChange={(e) => setContactForm((p) => ({ ...p, parentName: e.target.value }))}
                    placeholder="Full name"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#10243A] focus:outline-none focus:ring-2 focus:ring-[#174B83]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Phone Number *</label>
                  <input
                    required
                    type="tel"
                    value={contactForm.phone}
                    onChange={(e) => setContactForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="0300-1234567"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#10243A] focus:outline-none focus:ring-2 focus:ring-[#174B83]"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Email (Optional)</label>
                <input
                  type="email"
                  value={contactForm.email}
                  onChange={(e) => setContactForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#10243A] focus:outline-none focus:ring-2 focus:ring-[#174B83]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Message *</label>
                <textarea
                  required
                  rows={4}
                  value={contactForm.message}
                  onChange={(e) => setContactForm((p) => ({ ...p, message: e.target.value }))}
                  placeholder="How can our administration assist you?"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#10243A] focus:outline-none focus:ring-2 focus:ring-[#174B83]"
                />
              </div>
              {contactStatus && (
                <div
                  className={`rounded-lg p-3 text-xs font-semibold ${
                    contactStatus.ok ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-rose-50 text-rose-800 border border-rose-200"
                  }`}
                >
                  {contactStatus.msg}
                </div>
              )}
              <button
                type="submit"
                disabled={contactSubmitting}
                className="rounded-lg px-6 py-2.5 text-xs sm:text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
                style={{ backgroundColor: navy }}
              >
                {contactSubmitting ? "Sending..." : "Submit Message"}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* 13. Institutional Footer */}
      <footer className="bg-[#10243A] text-slate-300 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-white flex items-center justify-center overflow-hidden shrink-0">
                {school.logoUrl ? (
                  <img src={school.logoUrl} alt={`${school.name} logo`} className="h-full w-full object-contain p-1" />
                ) : (
                  <span className="text-xs font-bold text-[#10243A]">{initials || "SC"}</span>
                )}
              </div>
              <span className="text-base font-bold text-white">{school.name}</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {school.websiteTagline || "Dedicated to academic excellence, character development, and lifelong learning."}
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">Quick Links</h4>
            <ul className="space-y-2 text-xs">
              <li><a href="#home" className="hover:text-white transition">Home</a></li>
              <li><a href="#about" className="hover:text-white transition">About Us</a></li>
              <li><a href="#academics" className="hover:text-white transition">Academic Programs</a></li>
              <li><a href="#news" className="hover:text-white transition">News &amp; Events</a></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">Admissions &amp; Portals</h4>
            <ul className="space-y-2 text-xs">
              <li><a href="#admissions" className="hover:text-white transition">Apply for Admission</a></li>
              <li><Link to={`${loginBase}?portal=STUDENT`} className="hover:text-white transition">Student Portal</Link></li>
              <li><Link to={`${loginBase}?portal=PARENT`} className="hover:text-white transition">Parent Portal</Link></li>
              <li><Link to={`${loginBase}?portal=SCHOOL_ADMIN`} className="hover:text-white transition">Staff Login</Link></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">Contact Details</h4>
            <ul className="space-y-2 text-xs text-slate-400">
              {contactAddress && <li>{contactAddress}</li>}
              {contactPhone && <li><a href={`tel:${contactPhone}`} className="hover:text-white">{contactPhone}</a></li>}
              {contactEmail && <li><a href={`mailto:${contactEmail}`} className="hover:text-white break-all">{contactEmail}</a></li>}
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 py-5 px-4">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
            <p>&copy; {new Date().getFullYear()} {school.name}. All rights reserved.</p>
            <p className="text-slate-500">Powered by SchoolOS</p>
          </div>
        </div>
      </footer>

      {/* Back to Top */}
      {showTopBtn && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="fixed bottom-6 right-6 z-40 h-10 w-10 rounded-lg bg-[#10243A] text-white shadow-lg flex items-center justify-center hover:bg-[#174B83] transition"
          aria-label="Back to top"
        >
          <ArrowUp size={16} />
        </button>
      )}

      {/* Lightbox Modal */}
      <AnimatePresence>
        {lightboxIndex !== null && gallery[lightboxIndex] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#10243A]/95 flex items-center justify-center p-4"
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
              alt={`${school.name} campus photograph ${lightboxIndex + 1}`}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[85vh] max-w-[90vw] rounded-lg object-contain shadow-2xl"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
