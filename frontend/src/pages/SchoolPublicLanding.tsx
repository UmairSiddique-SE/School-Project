import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import {
  ArrowLeft, ArrowRight, ArrowUp, BookOpen, Building2, Calendar,
  CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Compass,
  ExternalLink, FileText, FlaskConical, GraduationCap, Library,
  Mail, MapPin, Menu, MessageSquare, Monitor, Phone, Quote,
  ShieldCheck, Trees, Users, X, ZoomIn,
} from "lucide-react";
import apiClient from "@/api/apiClient";
import { SchoolPreparingCard } from "@/components/SchoolPreparingCard";

interface WebsiteConfig {
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  faviconUrl?: string;
  typographyPreset?: "editorial" | "classic-serif" | "modern-sans";
  headerStyle?: "transparent" | "solid";
  sectionVisibility?: Record<string, boolean>;
  heroFocalPoint?: "center" | "top" | "bottom";
  heroOverlayStrength?: number;
  primaryCtaText?: string;
  primaryCtaLink?: string;
  secondaryCtaText?: string;
  secondaryCtaLink?: string;
  aboutHeading?: string;
  aboutSecondaryImage?: string;
  aboutHighlights?: string[];
  principalPortraitUrl?: string;
  principalDesignation?: string;
  academicPrograms?: Array<{ id: string; title: string; description: string; imageUrl?: string; link?: string; isPublished?: boolean }>;
  facilities?: Array<{ id: string; title: string; description: string; imageUrl?: string; isPublished?: boolean }>;
  admissionsHeading?: string;
  admissionsDescription?: string;
  admissionsProcess?: string[];
  admissionsDocuments?: string[];
  galleryItems?: Array<{ url: string; caption?: string; category?: string; visible?: boolean }>;
  testimonials?: Array<{ quote: string; author: string; designation?: string; approved?: boolean }>;
  whatsappNumber?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  youtubeUrl?: string;
  linkedinUrl?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoOgImage?: string;
}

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
  websiteConfig?: WebsiteConfig | null;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  isActive: boolean;
  isPreview?: boolean;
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
}

const isValidColor = (value?: string) => /^#[0-9a-f]{6}$/i.test(value || "");

function optimizeCloudinaryUrl(url?: string | null, width = 1200): string {
  if (!url) return "";
  if (url.includes("res.cloudinary.com") && url.includes("/upload/") && !url.includes("f_auto")) {
    return url.replace("/upload/", `/upload/f_auto,q_auto,w_${width}/`);
  }
  return url;
}

function formatWhatsAppDigits(raw?: string | null): string {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0") && digits.length >= 10) return `92${digits.slice(1)}`;
  if (digits.startsWith("3") && digits.length === 10) return `92${digits}`;
  return digits;
}

export default function SchoolPublicLanding() {
  const { schoolSlug: routeSchoolSlug } = useParams<{ schoolSlug: string }>();
  const hostname = typeof window === "undefined" ? "" : window.location.hostname.toLowerCase();
  const rootDomain = "schoolos.click";
  const hostSlug = hostname.endsWith(`.${rootDomain}`)
    ? hostname.slice(0, -(rootDomain.length + 1))
    : "";
  const reservedHosts = new Set(["www", "api", "admin", "app", "mail", "support", "help", "portal", "login", "super-admin"]);
  const schoolSlug = routeSchoolSlug || (
    /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(hostSlug) && !reservedHosts.has(hostSlug)
      ? hostSlug
      : undefined
  );
  const location = useLocation();
  const isPreviewRequested = new URLSearchParams(location.search).get("preview") === "1";
  const prefersReducedMotion = useReducedMotion();

  const [school, setSchool] = useState<SchoolPublicData | null>(null);
  const [pendingSchool, setPendingSchool] = useState<{ name: string; slug: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [portalMenuOpen, setPortalMenuOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [activeNewsItem, setActiveNewsItem] = useState<{ title: string; date: string; body: string; tag: string } | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [showTopBtn, setShowTopBtn] = useState(false);

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 160, damping: 26, restDelta: 0.001 });

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);
      setShowTopBtn(window.scrollY > 550);
    };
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

    const fetchSite = async () => {
      try {
        let data: SchoolPublicData | null = null;
        if (isPreviewRequested) {
          try {
            const previewRes = await apiClient.get("/schools/my-school/website-preview");
            if (previewRes.data?.slug === schoolSlug) {
              data = previewRes.data;
            }
          } catch {
            // Fall back to published public data if not logged in as this school's admin
          }
        }
        if (!data) {
          const res = await apiClient.get(`/public/tenant/slug/${encodeURIComponent(schoolSlug)}`);
          data = res.data;
        }
        if (cancelled || !data) return;
        if (!data.isActive && !data.isPreview) {
          setPendingSchool({ name: data.name, slug: data.slug });
          return;
        }
        setPendingSchool(null);
        setSchool(data);

        const cfg = data.websiteConfig || {};
        const citySuffix = data.city ? ` in ${data.city}` : "";
        const seoTitle = cfg.seoTitle || `${data.name} | Quality Education${citySuffix}`;
        const seoDesc =
          cfg.seoDescription ||
          data.heroSubtitle ||
          `Discover ${data.name}${citySuffix} — academic programs, campus facilities, admissions, and parent-student portal.`;
        const canonicalUrl = window.location.hostname.toLowerCase() === `${data.slug}.schoolos.click` ? `${window.location.origin}/` : `${window.location.origin}/school/${data.slug}`;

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
        if (cfg.seoOgImage || data.heroImageUrl || data.logoUrl) {
          setMeta("property", "og:image", cfg.seoOgImage || data.heroImageUrl || data.logoUrl || "");
        }

        let canonical = document.querySelector('link[rel="canonical"]');
        if (!canonical) {
          canonical = document.createElement("link");
          canonical.setAttribute("rel", "canonical");
          document.head.appendChild(canonical);
        }
        canonical.setAttribute("href", canonicalUrl);

        if (cfg.faviconUrl) {
          let icon = document.querySelector('link[rel="icon"]');
          if (!icon) {
            icon = document.createElement("link");
            icon.setAttribute("rel", "icon");
            document.head.appendChild(icon);
          }
          icon.setAttribute("href", cfg.faviconUrl);
        }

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
      } catch {
        try {
          const listRes = await apiClient.get<Array<{ name?: string; slug?: string; status?: string }>>("/public/schools");
          const match = Array.isArray(listRes.data)
            ? listRes.data.find((s) => s.slug === schoolSlug && s.status === "PENDING_APPROVAL")
            : undefined;
          if (!cancelled && match?.slug) {
            setPendingSchool({ name: match.name || schoolSlug, slug: match.slug });
            return;
          }
        } catch {
          // Fall back to standard unavailable error if discovery fails.
        }
        if (!cancelled) setError("School website not found or currently unavailable.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void fetchSite();
    return () => {
      cancelled = true;
    };
  }, [schoolSlug, isPreviewRequested]);

  useEffect(() => {
    if (!pendingSchool || !schoolSlug) return;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        const res = await apiClient.get(`/public/tenant/slug/${encodeURIComponent(schoolSlug)}`);
        if (!cancelled && res.data?.isActive) {
          setPendingSchool(null);
          setSchool(res.data);
          setError(null);
        }
      } catch {
        // School is still being prepared / awaiting approval.
      }
    }, 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [pendingSchool, schoolSlug]);

  const cfg: WebsiteConfig = school?.websiteConfig || {};
  const vis = cfg.sectionVisibility || {};

  const gallery = useMemo(() => {
    if (Array.isArray(cfg.galleryItems) && cfg.galleryItems.length > 0) {
      return cfg.galleryItems.filter((g) => g.visible !== false && g.url);
    }
    return [...new Set((school?.galleryUrls || []).filter((url): url is string => Boolean(url)))].map((url) => ({
      url,
      caption: "",
      category: "Campus",
      visible: true,
    }));
  }, [cfg.galleryItems, school?.galleryUrls]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightboxIndex(null);
      if (event.key === "ArrowRight") setLightboxIndex((c) => (c === null ? null : (c + 1) % gallery.length));
      if (event.key === "ArrowLeft") setLightboxIndex((c) => (c === null ? null : (c - 1 + gallery.length) % gallery.length));
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lightboxIndex, gallery.length]);

  const navy = isValidColor(cfg.primaryColor) ? cfg.primaryColor! : "#0B1930";
  const royal = isValidColor(cfg.secondaryColor) ? cfg.secondaryColor! : isValidColor(school?.themeColor) ? school!.themeColor! : "#1D4778";
  const gold = isValidColor(cfg.accentColor) ? cfg.accentColor! : isValidColor(school?.accentColor) ? school!.accentColor! : "#C9A96E";

  const fadeUp = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 26 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: false, amount: 0.12 },
        transition: { duration: 0.55, ease: "easeOut" as const },
      };

  if (loading) {
    return (
      <SchoolPreparingCard
        fullScreen
        schoolName={schoolSlug ? schoolSlug.replace(/-/g, " ") : undefined}
        description="Your school's portal is loading. This takes just a moment — this page refreshes by itself."
        autoRefreshNote="Connecting to school portal..."
      />
    );
  }

  if (pendingSchool) {
    return (
      <SchoolPreparingCard
        fullScreen
        schoolName={pendingSchool.name}
        description="Your school's database and workspace are being set up. This takes about a minute — this page refreshes by itself. Then open the setup link you were given to finish."
        autoRefreshNote="Auto-refreshing every 15 seconds"
        setupHref="/onboarding"
        setupLabel="Open setup link"
        loginHref={`/school-login/${encodeURIComponent(pendingSchool.slug)}`}
        onRefresh={() => window.location.reload()}
      />
    );
  }

  if (error || !school) {
    return (
      <div className="min-h-screen bg-[#F7F5EF] flex items-center justify-center p-6 text-[#17243A]">
        <div className="max-w-md w-full rounded-xl border border-slate-200 bg-white p-8 text-center space-y-5 shadow-md">
          <div className="mx-auto h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center text-[#0B1930]">
            <ShieldCheck size={24} />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold tracking-tight">Website Unavailable</h1>
            <p className="text-sm text-slate-600">{error || "School website could not be loaded."}</p>
          </div>
          <a
            href="https://schoolos.click/"
            className="inline-flex items-center gap-2 rounded-lg bg-[#0B1930] text-white px-5 py-2.5 text-xs font-semibold hover:bg-[#1D4778] transition"
          >
            <ArrowLeft size={14} /> Return Home
          </a>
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
  const waDigits = formatWhatsAppDigits(cfg.whatsappNumber || contactPhone);
  const loginBase = `/${school.slug}/login`;

  // Never use school logo as a campus/classroom photograph
  const heroImage = optimizeCloudinaryUrl(school.heroImageUrl || gallery[0]?.url || "", 1800);
  const aboutMainImage = optimizeCloudinaryUrl(school.headerImageUrl || gallery[1]?.url || gallery[0]?.url || "", 1100);
  const aboutSecondaryImage = optimizeCloudinaryUrl(cfg.aboutSecondaryImage || gallery[2]?.url || "", 700);
  const principalPortrait = optimizeCloudinaryUrl(cfg.principalPortraitUrl || "", 800);

  const focalClass =
    cfg.heroFocalPoint === "top"
      ? "object-top"
      : cfg.heroFocalPoint === "bottom"
        ? "object-bottom"
        : "object-center";
  const overlayAlpha = Math.min(0.92, Math.max(0.3, (cfg.heroOverlayStrength || 65) / 100));

  const publishedPrograms = (cfg.academicPrograms || []).filter((p) => p.isPublished !== false && p.title);
  const publishedFacilities = (cfg.facilities || []).filter((f) => f.isPublished !== false && f.title);
  const approvedTestimonials = (cfg.testimonials || []).filter((t) => t.approved && t.quote && t.author);

  const derivedBuildingFacilities = (() => {
    const blds = school.buildings || [];
    if (blds.length === 0) return [];
    const items: Array<{ title: string; description: string; icon: typeof Building2 }> = [];
    blds.forEach((b) => {
      items.push({
        title: b.name,
        description: b.buildingType || "Dedicated Academic Wing & Classrooms",
        icon: Building2,
      });
    });
    if (blds.some((b) => b.hasScienceLab)) {
      items.push({ title: "Science Laboratories", description: "Equipped Physics, Chemistry & Biology practical laboratories.", icon: FlaskConical });
    }
    if (blds.some((b) => b.hasComputerLab)) {
      items.push({ title: "Computer Laboratory", description: "Modern computing workstations for digital literacy & coding.", icon: Monitor });
    }
    if (blds.some((b) => b.hasLibrary)) {
      items.push({ title: "School Library", description: "Quiet reading room and curated academic resource collection.", icon: Library });
    }
    if (blds.some((b) => b.hasPlayground)) {
      items.push({ title: "Sports & Playground", description: "Supervised outdoor athletics and physical education grounds.", icon: Trees });
    }
    return items;
  })();

  const hasNewsOrEvents = (school.announcements?.length || 0) > 0 || (school.events?.length || 0) > 0;
  const isTransparentHeader = cfg.headerStyle !== "solid" && !scrolled;

  const headingFont =
    cfg.typographyPreset === "modern-sans"
      ? "font-sans"
      : "font-serif";

  return (
    <div className="min-h-screen bg-[#F7F5EF] text-[#17243A] antialiased scroll-smooth overflow-x-hidden selection:bg-[#1D4778] selection:text-white">
      {/* Scroll Progress Bar */}
      {!prefersReducedMotion && (
        <motion.div
          className="fixed top-0 left-0 right-0 h-[3px] z-50 origin-left"
          style={{ scaleX, backgroundColor: gold }}
        />
      )}

      {/* Preview Mode Banner */}
      {school.isPreview && (
        <div className="bg-amber-500 text-[#0B1930] text-center text-[11px] font-black uppercase tracking-widest py-1.5 px-4">
          Draft Preview Mode — Unpublished changes are visible only to School Admin
        </div>
      )}

      {/* Top Utility Bar */}
      <div className="text-slate-200 text-[11px] py-2 px-4 border-b border-white/10" style={{ backgroundColor: navy }}>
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
              Admissions Information
            </a>
          </div>
        </div>
      </div>

      {/* Transparent-to-Solid Sticky Navigation */}
      <header
        className={`sticky top-0 z-40 transition-all duration-300 ${
          isTransparentHeader
            ? "bg-[#0B1930]/85 backdrop-blur-md text-white border-b border-white/10"
            : "bg-white/95 backdrop-blur-md text-[#17243A] border-b border-slate-200 shadow-md"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 py-3 flex items-center justify-between gap-4">
          <a href="#home" className="flex items-center gap-3 min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A96E] rounded-lg">
            <div className="h-11 w-11 rounded-lg border border-slate-200/30 bg-white flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
              {school.logoUrl ? (
                <img src={optimizeCloudinaryUrl(school.logoUrl, 200)} alt={`${school.name} crest`} className="h-full w-full object-contain p-1" />
              ) : (
                <span className="text-sm font-bold tracking-wider" style={{ color: navy }}>{initials || "SC"}</span>
              )}
            </div>
            <div className="min-w-0">
              <span className={`block text-sm sm:text-base font-bold truncate tracking-tight ${isTransparentHeader ? "text-white" : "text-[#0B1930]"}`}>
                {school.name}
              </span>
              {school.websiteTagline && (
                <span className={`block text-[11px] truncate ${isTransparentHeader ? "text-slate-300" : "text-slate-500"}`}>
                  {school.websiteTagline}
                </span>
              )}
            </div>
          </a>

          <nav className="hidden xl:flex items-center gap-6 text-xs font-semibold uppercase tracking-wider" aria-label="Main Navigation">
            <a href="#home" className="hover:opacity-75 transition">Home</a>
            {vis.about !== false && <a href="#about" className="hover:opacity-75 transition">About</a>}
            {vis.academics !== false && <a href="#academics" className="hover:opacity-75 transition">Academics</a>}
            {vis.facilities !== false && (publishedFacilities.length > 0 || derivedBuildingFacilities.length > 0) && (
              <a href="#facilities" className="hover:opacity-75 transition">Facilities</a>
            )}
            {vis.admissions !== false && <a href="#admissions" className="hover:opacity-75 transition">Admissions</a>}
            {vis.news !== false && <a href="#news" className="hover:opacity-75 transition">News &amp; Events</a>}
            {vis.contact !== false && <a href="#contact" className="hover:opacity-75 transition">Contact</a>}
          </nav>

          <div className="flex items-center gap-2.5">
            <div className="relative">
              <button
                type="button"
                onClick={() => setPortalMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-[#0B1930] shadow-sm active:scale-[0.98] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A96E]"
                style={{ backgroundColor: gold }}
                aria-expanded={portalMenuOpen}
              >
                <GraduationCap size={15} />
                <span>Portal Login</span>
                <ChevronDown size={14} className={`transition-transform ${portalMenuOpen ? "rotate-180" : ""}`} />
              </button>

              <AnimatePresence>
                {portalMenuOpen && (
                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    className="absolute right-0 mt-2 w-52 rounded-lg border border-slate-200 bg-white text-[#17243A] p-1.5 shadow-xl z-50"
                  >
                    <Link
                      to={`${loginBase}?portal=STUDENT`}
                      onClick={() => setPortalMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-semibold hover:bg-[#F7F5EF]"
                    >
                      <GraduationCap size={14} style={{ color: royal }} /> Student Portal
                    </Link>
                    <Link
                      to={`${loginBase}?portal=TEACHER`}
                      onClick={() => setPortalMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-semibold hover:bg-[#F7F5EF]"
                    >
                      <Users size={14} style={{ color: gold }} /> Teacher Portal
                    </Link>
                    <Link
                      to={`${loginBase}?portal=SCHOOL_ADMIN`}
                      onClick={() => setPortalMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-semibold hover:bg-[#F7F5EF]"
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
              className={`xl:hidden rounded-lg border p-2 transition ${
                isTransparentHeader ? "border-white/20 text-white hover:bg-white/10" : "border-slate-200 text-[#17243A] hover:bg-slate-100"
              }`}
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
              className="xl:hidden border-t border-slate-200 bg-white text-[#17243A] overflow-hidden"
            >
              <nav className="px-4 py-3 flex flex-col gap-1 text-sm font-semibold">
                <a href="#home" onClick={() => setMenuOpen(false)} className="rounded-md px-3 py-2 hover:bg-[#F7F5EF]">Home</a>
                <a href="#about" onClick={() => setMenuOpen(false)} className="rounded-md px-3 py-2 hover:bg-[#F7F5EF]">About Us</a>
                <a href="#academics" onClick={() => setMenuOpen(false)} className="rounded-md px-3 py-2 hover:bg-[#F7F5EF]">Academics</a>
                <a href="#facilities" onClick={() => setMenuOpen(false)} className="rounded-md px-3 py-2 hover:bg-[#F7F5EF]">Facilities</a>
                <a href="#admissions" onClick={() => setMenuOpen(false)} className="rounded-md px-3 py-2 hover:bg-[#F7F5EF]">Admissions</a>
                <a href="#news" onClick={() => setMenuOpen(false)} className="rounded-md px-3 py-2 hover:bg-[#F7F5EF]">News &amp; Events</a>
                <a href="#contact" onClick={() => setMenuOpen(false)} className="rounded-md px-3 py-2 hover:bg-[#F7F5EF]">Contact Us</a>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* PHASE 2 — CINEMATIC FULL-SCREEN HERO */}
      <section id="home" className="relative min-h-[82vh] flex items-center text-white overflow-hidden" style={{ backgroundColor: navy }}>
        {heroImage && (
          <motion.img
            initial={prefersReducedMotion ? false : { scale: 1.06, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 1.1, ease: "easeOut" }}
            src={heroImage}
            alt={`${school.name} campus`}
            className={`absolute inset-0 h-full w-full object-cover ${focalClass}`}
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background: heroImage
              ? `linear-gradient(105deg, rgba(11,25,48,${overlayAlpha}) 0%, rgba(16,31,55,${Math.max(0.45, overlayAlpha - 0.15)}) 55%, rgba(11,25,48,0.45) 100%)`
              : `linear-gradient(135deg, ${navy} 0%, ${royal} 100%)`,
          }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 sm:py-32 w-full">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65 }}
            className="max-w-3xl space-y-6"
          >
            <div className="flex items-center gap-3">
              <span className="h-[2px] w-10" style={{ backgroundColor: gold }} />
              <p className="text-xs font-bold uppercase tracking-[0.26em]" style={{ color: gold }}>
                Welcome to {school.name}
              </p>
            </div>

            <h1 className={`text-[clamp(2.25rem,5vw,4.1rem)] font-bold tracking-tight leading-[1.08] ${headingFont}`}>
              {school.heroTitle || "Education That Inspires. Character That Leads."}
            </h1>

            <p className="text-base sm:text-xl text-slate-200 leading-relaxed max-w-2xl">
              {school.heroSubtitle ||
                "Building knowledge, confidence and values for a brighter tomorrow."}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-3">
              <a
                href={cfg.primaryCtaLink || "#about"}
                className="group inline-flex items-center gap-2.5 rounded-lg px-7 py-3.5 text-xs sm:text-sm font-bold text-[#0B1930] shadow-lg transition hover:brightness-105 active:scale-[0.98]"
                style={{ backgroundColor: gold }}
              >
                <span>{cfg.primaryCtaText || "Discover Our School"}</span>
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
              </a>
              <a
                href={cfg.secondaryCtaLink || "#academics"}
                className="inline-flex items-center gap-2 rounded-lg border border-white/35 bg-white/10 backdrop-blur-xs px-7 py-3.5 text-xs sm:text-sm font-semibold text-white hover:bg-white/20 active:scale-[0.98] transition"
              >
                <span>{cfg.secondaryCtaText || "Explore Academics"}</span>
              </a>
            </div>

            <p className="pt-6 text-xs font-medium tracking-[0.2em] uppercase text-slate-300">
              Excellence in Education &nbsp;|&nbsp; Character &nbsp;|&nbsp; Leadership
            </p>
          </motion.div>
        </div>

        {/* Scroll Indicator */}
        {!prefersReducedMotion && (
          <a
            href="#about"
            aria-label="Scroll to About Section"
            className="absolute bottom-7 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 text-[10px] uppercase tracking-[0.25em] text-slate-300 hover:text-white transition"
          >
            <span>Scroll</span>
            <motion.span animate={{ y: [0, 6, 0] }} transition={{ repeat: Infinity, duration: 1.8 }}>
              <ChevronDown size={16} style={{ color: gold }} />
            </motion.span>
          </a>
        )}
      </section>

      {/* SECTION: ABOUT OUR SCHOOL (Warm Ivory #F7F5EF + Asymmetrical Overlapping Composition) */}
      {vis.about !== false && (
        <motion.section id="about" {...fadeUp} className="bg-[#F7F5EF] py-20 sm:py-28">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            {aboutMainImage && (
              <div className="lg:col-span-6 relative pb-8 sm:pb-12">
                <div className="rounded-xl overflow-hidden shadow-xl aspect-[4/3] bg-slate-200 border border-slate-200/80">
                  <img
                    src={aboutMainImage}
                    alt={`${school.name} campus`}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </div>
                {aboutSecondaryImage && (
                  <div className="hidden sm:block absolute -bottom-2 -right-4 w-52 lg:w-60 aspect-[4/3] rounded-xl overflow-hidden border-4 border-[#F7F5EF] shadow-2xl">
                    <img
                      src={aboutSecondaryImage}
                      alt={`${school.name} learning space`}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
              </div>
            )}

            <div className={`${aboutMainImage ? "lg:col-span-6" : "lg:col-span-10"} space-y-6`}>
              <div className="flex items-center gap-3">
                <span className="h-[2px] w-8" style={{ backgroundColor: gold }} />
                <p className="text-xs font-bold uppercase tracking-[0.22em]" style={{ color: gold }}>
                  About Our Institution
                </p>
              </div>
              <h2 className={`text-[clamp(1.75rem,3.3vw,2.65rem)] font-bold tracking-tight text-[#0B1930] leading-tight ${headingFont}`}>
                {cfg.aboutHeading || "Tradition of Academic Rigor & Character Formation"}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {school.mission ||
                  `${school.name} is dedicated to cultivating intellectual curiosity, moral integrity, and disciplined scholarship in a supportive campus environment.`}
              </p>
              {school.vision && (
                <p className="text-sm sm:text-base text-slate-700 leading-relaxed border-l-2 pl-4 italic" style={{ borderColor: gold }}>
                  {school.vision}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                {(cfg.aboutHighlights && cfg.aboutHighlights.length > 0
                  ? cfg.aboutHighlights
                  : [
                      "Structured Academic Curriculum",
                      "Character & Leadership Formation",
                      "Safe & Disciplined Campus",
                      "Parent-Teacher Partnership",
                    ]
                ).map((hl) => (
                  <div key={hl} className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#0B1930] bg-white rounded-lg px-3.5 py-2.5 border border-slate-200/80 shadow-2xs">
                    <CheckCircle2 size={16} className="shrink-0" style={{ color: gold }} />
                    <span>{hl}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.section>
      )}

      {/* SECTION: PRINCIPAL'S MESSAGE (Deep Navy #0B1930 + Actual Portrait) */}
      {vis.principal !== false && (school.principalName || school.principalMessage) && (
        <motion.section {...fadeUp} className="text-white py-20 sm:py-28" style={{ backgroundColor: navy }}>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {principalPortrait && (
              <div className="lg:col-span-4">
                <div className="relative rounded-xl overflow-hidden border-2 shadow-2xl aspect-[3/4] max-w-xs mx-auto" style={{ borderColor: gold }}>
                  <img
                    src={principalPortrait}
                    alt={school.principalName || "Principal"}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            )}
            <div className={`${principalPortrait ? "lg:col-span-8" : "lg:col-span-12"} space-y-6`}>
              <div className="flex items-center gap-3">
                <Quote size={28} style={{ color: gold }} />
                <p className="text-xs font-bold uppercase tracking-[0.24em]" style={{ color: gold }}>
                  From the Principal&apos;s Desk
                </p>
              </div>
              {school.principalMessage && (
                <blockquote className={`text-lg sm:text-2xl text-slate-100 leading-relaxed italic ${headingFont}`}>
                  &ldquo;{school.principalMessage}&rdquo;
                </blockquote>
              )}
              <div className="pt-4 border-t border-white/15">
                <p className="text-base font-bold text-white">{school.principalName || "Office of the Principal"}</p>
                <p className="text-xs uppercase tracking-wider mt-0.5" style={{ color: gold }}>
                  {cfg.principalDesignation || "Principal"}, {school.name}
                </p>
              </div>
            </div>
          </div>
        </motion.section>
      )}

      {/* SECTION: ACADEMIC PROGRAMS (Pure White #FFFFFF + Image-Led Cards) */}
      {vis.academics !== false && (
        <motion.section id="academics" {...fadeUp} className="bg-white py-20 sm:py-28">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.22em]" style={{ color: royal }}>
                Academic Pathways
              </p>
              <h2 className={`text-[clamp(1.75rem,3.3vw,2.65rem)] font-bold tracking-tight text-[#0B1930] ${headingFont}`}>
                Academic Programs
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                Structured educational levels designed to build mastery, critical inquiry, and board examination readiness.
              </p>
            </div>

            {publishedPrograms.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {publishedPrograms.map((prog, idx) => (
                  <motion.div
                    key={prog.id}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: false, amount: 0.12 }}
                    transition={{ duration: 0.45, delay: Math.min(idx * 0.06, 0.25) }}
                    whileHover={prefersReducedMotion ? undefined : { y: -5 }}
                    className="group rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm hover:shadow-xl transition flex flex-col"
                  >
                    {prog.imageUrl && (
                      <div className="aspect-[16/10] overflow-hidden bg-slate-100">
                        <img
                          src={optimizeCloudinaryUrl(prog.imageUrl, 900)}
                          alt={prog.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                        />
                      </div>
                    )}
                    <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <h3 className="text-lg font-bold text-[#0B1930]">{prog.title}</h3>
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{prog.description}</p>
                      </div>
                      <a
                        href={prog.link || "#admissions"}
                        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
                        style={{ color: royal }}
                      >
                        <span>Explore Program</span>
                        <ArrowRight size={14} className="transition-transform group-hover:translate-x-1.5" />
                      </a>
                    </div>
                  </motion.div>
                ))}
              </div>
            ) : school.classes && school.classes.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {school.classes.map((cls, idx) => (
                  <motion.div
                    key={cls.id}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: false, amount: 0.12 }}
                    transition={{ duration: 0.4, delay: Math.min(idx * 0.04, 0.24) }}
                    whileHover={prefersReducedMotion ? undefined : { y: -4 }}
                    className="group rounded-xl border border-slate-200 bg-[#F7F5EF]/60 p-6 shadow-xs hover:shadow-md hover:border-[#1D4778]/50 transition space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-white" style={{ backgroundColor: navy }}>
                        <BookOpen size={18} style={{ color: gold }} />
                      </span>
                      {cls.numeric !== null && (
                        <span className="text-[11px] font-mono font-semibold text-slate-400">Level {cls.numeric}</span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-[#0B1930]">{cls.name}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Comprehensive syllabus with continuous assessment and dedicated faculty guidance.
                    </p>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-[#F7F5EF] p-8 text-center text-sm text-slate-500">
                Academic programs are configured by {school.name} administration.
              </div>
            )}
          </div>
        </motion.section>
      )}

      {/* SECTION: WHY CHOOSE OUR SCHOOL (Warm Ivory #F7F5EF) */}
      {vis.whyChoose !== false && (
        <motion.section {...fadeUp} className="bg-[#F7F5EF] border-y border-slate-200 py-20 sm:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.22em]" style={{ color: royal }}>
                Institutional Pillars
              </p>
              <h2 className={`text-[clamp(1.75rem,3.3vw,2.65rem)] font-bold tracking-tight text-[#0B1930] ${headingFont}`}>
                Why Families Choose {school.name}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                { title: "Qualified Faculty", desc: "Dedicated subject educators committed to conceptual clarity and personal mentorship.", icon: Users },
                { title: "Quality Education", desc: "Structured syllabus, regular assessments, and transparent progress reporting.", icon: BookOpen },
                { title: "Character Development", desc: "Emphasis on discipline, respect, ethical conduct, and leadership.", icon: Compass },
                { title: "Parent-School Connect", desc: "Real-time digital portal keeping parents informed on attendance and academics.", icon: ShieldCheck },
              ].map((item, idx) => (
                <motion.div
                  key={item.title}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: false, amount: 0.12 }}
                  transition={{ duration: 0.4, delay: idx * 0.06 }}
                  whileHover={prefersReducedMotion ? undefined : { y: -4 }}
                  className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 shadow-xs hover:shadow-lg transition"
                >
                  <div className="h-10 w-10 rounded-lg text-white flex items-center justify-center" style={{ backgroundColor: navy }}>
                    <item.icon size={18} style={{ color: gold }} />
                  </div>
                  <h3 className="text-sm font-bold text-[#0B1930]">{item.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.section>
      )}

      {/* SECTION: CAMPUS & FACILITIES (Deep Navy #101F37 Editorial Grid) */}
      {vis.facilities !== false && (publishedFacilities.length > 0 || derivedBuildingFacilities.length > 0) && (
        <motion.section id="facilities" {...fadeUp} className="bg-[#101F37] text-white py-20 sm:py-28">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.22em]" style={{ color: gold }}>
                Campus Infrastructure
              </p>
              <h2 className={`text-[clamp(1.75rem,3.3vw,2.65rem)] font-bold tracking-tight ${headingFont}`}>
                Campus &amp; Facilities
              </h2>
            </div>

            {publishedFacilities.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {publishedFacilities.map((fac, idx) => (
                  <motion.div
                    key={fac.id}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: false, amount: 0.12 }}
                    transition={{ duration: 0.45, delay: Math.min(idx * 0.05, 0.25) }}
                    className="group relative rounded-xl overflow-hidden border border-white/15 bg-[#0B1930] min-h-[260px] flex items-end"
                  >
                    {fac.imageUrl && (
                      <img
                        src={optimizeCloudinaryUrl(fac.imageUrl, 900)}
                        alt={fac.title}
                        loading="lazy"
                        className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105 opacity-75"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B1930] via-[#0B1930]/60 to-transparent" />
                    <div className="relative p-6 space-y-1.5">
                      <h3 className="text-base font-bold text-white">{fac.title}</h3>
                      <p className="text-xs text-slate-300 leading-relaxed">{fac.description}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {derivedBuildingFacilities.map((fac) => (
                  <div key={fac.title} className="rounded-xl border border-white/15 bg-white/5 p-6 flex items-start gap-4">
                    <div className="h-10 w-10 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                      <fac.icon size={18} style={{ color: gold }} />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-white">{fac.title}</h3>
                      <p className="text-xs text-slate-300 leading-relaxed">{fac.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </motion.section>
      )}

      {/* SECTION: ADMISSIONS INFORMATION (Pure White #FFFFFF — No Enquiry Form) */}
      {vis.admissions !== false && (
        <motion.section id="admissions" {...fadeUp} className="bg-white py-20 sm:py-28 border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-3xl space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.22em]" style={{ color: royal }}>
                Admissions
              </p>
              <h2 className={`text-[clamp(1.75rem,3.3vw,2.65rem)] font-bold tracking-tight text-[#0B1930] ${headingFont}`}>
                {cfg.admissionsHeading || "Begin Your Child's Journey Towards Excellence."}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {cfg.admissionsDescription ||
                  "We welcome applications from families seeking a disciplined, supportive, and academically strong learning environment."}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="rounded-xl border border-slate-200 bg-[#F7F5EF] p-6 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: royal }}>
                  1. Admission Process
                </h3>
                <ol className="text-xs sm:text-sm text-slate-700 space-y-2 list-decimal list-inside leading-relaxed">
                  {(cfg.admissionsProcess && cfg.admissionsProcess.length > 0
                    ? cfg.admissionsProcess
                    : [
                        "Visit the campus Admissions Office or contact us by phone.",
                        "Complete the official admission registration and placement assessment.",
                        "Receive your Admission Slip and School Portal credentials.",
                      ]
                  ).map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>

              <div className="rounded-xl border border-slate-200 bg-[#F7F5EF] p-6 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: royal }}>
                  <FileText size={14} /> 2. Required Documents
                </h3>
                <ul className="text-xs sm:text-sm text-slate-700 space-y-2 list-disc list-inside leading-relaxed">
                  {(cfg.admissionsDocuments && cfg.admissionsDocuments.length > 0
                    ? cfg.admissionsDocuments
                    : [
                        "Student B-Form / Birth Certificate copy",
                        "Parent / Guardian CNIC copy",
                        "Previous school report card / leaving certificate",
                        "Two recent passport-size photographs",
                      ]
                  ).map((doc) => (
                    <li key={doc}>{doc}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl p-6 text-white flex flex-col justify-between space-y-5" style={{ backgroundColor: navy }}>
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: gold }}>
                    3. Admissions Office
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                    {school.classes && school.classes.length > 0
                      ? `Enrolling across ${school.classes.length} academic levels.`
                      : "Contact our campus office for grade availability and fee schedules."}
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  {contactPhone && (
                    <a
                      href={`tel:${contactPhone}`}
                      className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold text-[#0B1930] hover:brightness-105 transition"
                      style={{ backgroundColor: gold }}
                    >
                      <Phone size={14} /> Contact Admissions Office
                    </a>
                  )}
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
                </div>
              </div>
            </div>
          </div>
        </motion.section>
      )}

      {/* SECTION: NEWS & EVENTS (Warm Ivory #F7F5EF Magazine Cards) */}
      {vis.news !== false && (
        <motion.section id="news" {...fadeUp} className="bg-[#F7F5EF] py-20 sm:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.22em]" style={{ color: royal }}>
                Campus Chronicle
              </p>
              <h2 className={`text-[clamp(1.75rem,3.3vw,2.65rem)] font-bold tracking-tight text-[#0B1930] ${headingFont}`}>
                News &amp; Events
              </h2>
            </div>

            {hasNewsOrEvents ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {(school.announcements || []).map((ann) => (
                  <article key={ann.id} className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 shadow-xs hover:shadow-md transition flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                        <span className="uppercase tracking-wider" style={{ color: royal }}>Announcement</span>
                        <span>{new Date(ann.publishedAt).toLocaleDateString()}</span>
                      </div>
                      <h3 className="text-base font-bold text-[#0B1930]">{ann.title}</h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-3">{ann.content}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveNewsItem({
                          title: ann.title,
                          date: new Date(ann.publishedAt).toLocaleDateString(),
                          body: ann.content,
                          tag: "Announcement",
                        })
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-bold self-start hover:underline"
                      style={{ color: royal }}
                    >
                      Read More <ArrowRight size={13} />
                    </button>
                  </article>
                ))}
                {(school.events || []).map((evt) => (
                  <article key={evt.id} className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 shadow-xs hover:shadow-md transition flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                        <span className="inline-flex items-center gap-1 uppercase tracking-wider" style={{ color: gold }}>
                          <Calendar size={12} /> School Event
                        </span>
                        <span>{new Date(evt.startDate).toLocaleDateString()}</span>
                      </div>
                      <h3 className="text-base font-bold text-[#0B1930]">{evt.title}</h3>
                      {evt.description && <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-3">{evt.description}</p>}
                    </div>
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
          </div>
        </motion.section>
      )}

      {/* SECTION: EDITORIAL MASONRY GALLERY (Pure White #FFFFFF) */}
      {vis.gallery !== false && gallery.length > 0 && (
        <motion.section id="gallery" {...fadeUp} className="bg-white py-20 sm:py-28 border-t border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-[0.22em]" style={{ color: royal }}>Campus Life</p>
                <h2 className={`text-[clamp(1.75rem,3.3vw,2.65rem)] font-bold tracking-tight text-[#0B1930] ${headingFont}`}>
                  Photo Gallery
                </h2>
              </div>
              <span className="text-xs font-semibold text-slate-500">{gallery.length} Photographs</span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 auto-rows-[180px] sm:auto-rows-[210px]">
              {gallery.map((item, idx) => {
                const isFeature = idx === 0 || idx === 5;
                return (
                  <button
                    key={`${item.url}-${idx}`}
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    className={`group relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4778] ${
                      isFeature ? "col-span-2 row-span-2" : ""
                    }`}
                  >
                    <img
                      src={optimizeCloudinaryUrl(item.url, isFeature ? 1200 : 700)}
                      alt={item.caption || `${school.name} campus photograph ${idx + 1}`}
                      loading="lazy"
                      className="h-full w-full object-cover group-hover:scale-105 transition duration-700"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B1930]/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition flex items-end justify-between p-4 text-left">
                      <span className="text-xs font-semibold text-white truncate">{item.caption || school.name}</span>
                      <ZoomIn size={18} className="text-white shrink-0" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </motion.section>
      )}

      {/* SECTION: GENUINE APPROVED TESTIMONIALS ONLY */}
      {vis.testimonials !== false && approvedTestimonials.length > 0 && (
        <motion.section {...fadeUp} className="bg-[#101F37] text-white py-20 sm:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.22em]" style={{ color: gold }}>Community Voices</p>
              <h2 className={`text-[clamp(1.75rem,3.3vw,2.5rem)] font-bold tracking-tight ${headingFont}`}>
                Parent &amp; Student Perspectives
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {approvedTestimonials.map((t, i) => (
                <div key={i} className="rounded-xl border border-white/15 bg-white/5 p-7 space-y-4">
                  <Quote size={20} style={{ color: gold }} />
                  <p className="text-sm sm:text-base text-slate-200 leading-relaxed italic">&ldquo;{t.quote}&rdquo;</p>
                  <div className="pt-2 border-t border-white/10">
                    <p className="text-sm font-bold text-white">{t.author}</p>
                    {t.designation && <p className="text-xs text-slate-400">{t.designation}</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.section>
      )}

      {/* SECTION: CONTACT & INSTITUTIONAL FOOTER (#0B1930) */}
      {vis.contact !== false && (
        <section id="contact" className="bg-[#F7F5EF] border-t border-slate-200 py-16 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.22em]" style={{ color: royal }}>Contact Office</p>
              <h2 className={`text-[clamp(1.6rem,3vw,2.35rem)] font-bold tracking-tight text-[#0B1930] ${headingFont}`}>
                Visit {school.name}
              </h2>
              <p className="text-sm text-slate-600">
                Reach our administration directly for campus visits, academic inquiries, and parent support.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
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
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#0B1930] hover:bg-slate-50 transition"
                  >
                    <MapPin size={14} /> Google Maps <ExternalLink size={12} />
                  </a>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2 shadow-xs">
                <MapPin size={18} style={{ color: royal }} />
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Address</p>
                <p className="text-xs sm:text-sm font-semibold text-[#0B1930]">{contactAddress || "Main Campus"}</p>
              </div>
              <a
                href={contactPhone ? `tel:${contactPhone}` : "#contact"}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-2 shadow-xs hover:border-[#1D4778]/50 transition"
              >
                <Phone size={18} style={{ color: royal }} />
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Phone</p>
                <p className="text-xs sm:text-sm font-semibold text-[#0B1930]">{contactPhone || "Contact Office"}</p>
              </a>
              <a
                href={contactEmail ? `mailto:${contactEmail}` : "#contact"}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-2 shadow-xs hover:border-[#1D4778]/50 transition"
              >
                <Mail size={18} style={{ color: royal }} />
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Email</p>
                <p className="text-xs sm:text-sm font-semibold text-[#0B1930] break-all">{contactEmail || "info@school.edu.pk"}</p>
              </a>
            </div>
          </div>
        </section>
      )}

      {/* Dark Institutional Footer */}
      <footer className="text-slate-300 border-t border-white/10" style={{ backgroundColor: navy }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-white flex items-center justify-center overflow-hidden shrink-0">
                {school.logoUrl ? (
                  <img src={optimizeCloudinaryUrl(school.logoUrl, 200)} alt={`${school.name} logo`} className="h-full w-full object-contain p-1" />
                ) : (
                  <span className="text-xs font-bold text-[#0B1930]">{initials || "SC"}</span>
                )}
              </div>
              <span className="text-base font-bold text-white">{school.name}</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {school.websiteTagline || "Dedicated to academic excellence, character development, and leadership."}
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">Navigation</h4>
            <ul className="space-y-2 text-xs">
              <li><a href="#home" className="hover:text-white transition">Home</a></li>
              <li><a href="#about" className="hover:text-white transition">About Us</a></li>
              <li><a href="#academics" className="hover:text-white transition">Academics</a></li>
              <li><a href="#news" className="hover:text-white transition">News &amp; Events</a></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">Portals &amp; Admissions</h4>
            <ul className="space-y-2 text-xs">
              <li><a href="#admissions" className="hover:text-white transition">Admissions Information</a></li>
              <li><Link to={`${loginBase}?portal=STUDENT`} className="hover:text-white transition">Student Portal</Link></li>
              <li><Link to={`${loginBase}?portal=TEACHER`} className="hover:text-white transition">Teacher Portal</Link></li>
              <li><Link to={`${loginBase}?portal=SCHOOL_ADMIN`} className="hover:text-white transition">Staff Login</Link></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">Connect</h4>
            <ul className="space-y-2 text-xs text-slate-400">
              {contactAddress && <li>{contactAddress}</li>}
              {contactPhone && <li><a href={`tel:${contactPhone}`} className="hover:text-white">{contactPhone}</a></li>}
              {contactEmail && <li><a href={`mailto:${contactEmail}`} className="hover:text-white break-all">{contactEmail}</a></li>}
            </ul>
            {(cfg.facebookUrl || cfg.instagramUrl || cfg.youtubeUrl || cfg.linkedinUrl) && (
              <div className="flex flex-wrap gap-3 pt-1 text-xs font-semibold" style={{ color: gold }}>
                {cfg.facebookUrl && <a href={cfg.facebookUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">Facebook</a>}
                {cfg.instagramUrl && <a href={cfg.instagramUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">Instagram</a>}
                {cfg.youtubeUrl && <a href={cfg.youtubeUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">YouTube</a>}
                {cfg.linkedinUrl && <a href={cfg.linkedinUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">LinkedIn</a>}
              </div>
            )}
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
      <AnimatePresence>
        {showTopBtn && (
          <motion.button
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="fixed bottom-6 right-6 z-40 h-10 w-10 rounded-lg text-[#0B1930] shadow-xl flex items-center justify-center hover:brightness-110 transition"
            style={{ backgroundColor: gold }}
            aria-label="Back to top"
          >
            <ArrowUp size={16} />
          </motion.button>
        )}
      </AnimatePresence>

      {/* News Read-More Modal */}
      <AnimatePresence>
        {activeNewsItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#0B1930]/80 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setActiveNewsItem(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-lg w-full rounded-xl bg-white p-6 sm:p-8 shadow-2xl space-y-4 text-[#17243A]"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: royal }}>
                  {activeNewsItem.tag} &bull; {activeNewsItem.date}
                </span>
                <button type="button" onClick={() => setActiveNewsItem(null)} className="p-1 rounded hover:bg-slate-100">
                  <X size={18} />
                </button>
              </div>
              <h3 className={`text-xl font-bold text-[#0B1930] ${headingFont}`}>{activeNewsItem.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">{activeNewsItem.body}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {lightboxIndex !== null && gallery[lightboxIndex] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#0B1930]/95 flex flex-col items-center justify-center p-4"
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
              src={optimizeCloudinaryUrl(gallery[lightboxIndex].url, 1600)}
              alt={gallery[lightboxIndex].caption || `${school.name} campus photograph ${lightboxIndex + 1}`}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[82vh] max-w-[90vw] rounded-lg object-contain shadow-2xl"
            />
            {gallery[lightboxIndex].caption && (
              <p className="mt-3 text-xs font-medium text-slate-200">{gallery[lightboxIndex].caption}</p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
