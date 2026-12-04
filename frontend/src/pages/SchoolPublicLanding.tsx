import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Building2,
  CalendarDays,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Flame,
  FlaskConical,
  GraduationCap,
  HeartPulse,
  ImageOff,
  Library,
  Mail,
  MapPin,
  Menu,
  Monitor,
  ParkingCircle,
  Phone,
  Quote,
  Shield,
  ShieldCheck,
  Trees,
  Utensils,
  X,
} from "lucide-react";
import apiClient from "@/api/apiClient";
import "./SchoolPublicLanding.css";
import {
  getContrastText,
  getEmailAddress,
  getPhoneHref,
  getPublicAnnouncements,
  getReadableBrandColor,
  getSchoolGallery,
  getSchoolHeroSlides,
  getSchoolInitials,
  getSchoolLocation,
  getSchoolPortalUrl,
  getSchoolSections,
  getSchoolSeoContent,
  safeExternalUrl,
  safeImageUrl,
  type PublicSchoolData,
} from "./schoolSiteUtils";

const isValidColor = (value?: string | null) => /^#[0-9a-f]{6}$/i.test(value || "");
const displayText = (value?: string | null) => value?.trim() || "";

function setMetaContent(selector: string, attribute: "name" | "property", key: string, value?: string) {
  let element = document.head.querySelector<HTMLMetaElement>(selector);
  if (!value) {
    element?.remove();
    return;
  }
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute("content", value);
}

function applySchoolSeo(school: PublicSchoolData) {
  const canonicalSelector = 'link[rel="canonical"]';
  const selectors = [
    'meta[name="description"]',
    'meta[property="og:type"]',
    'meta[property="og:site_name"]',
    'meta[property="og:url"]',
    'meta[property="og:title"]',
    'meta[property="og:description"]',
    'meta[property="og:image"]',
    'meta[property="og:image:alt"]',
    'meta[name="twitter:card"]',
    'meta[name="twitter:title"]',
    'meta[name="twitter:description"]',
    'meta[name="twitter:image"]',
    canonicalSelector,
  ];
  const previousTitle = document.title;
  // Snapshot the metadata before applying this school's identity, so navigating
  // back into the main SchoolOS site restores its original metadata.
  const previous = selectors.map((selector) => {
    const node = document.head.querySelector<HTMLElement>(selector);
    return {
      selector,
      node,
      content: node?.getAttribute("content") ?? null,
      href: node?.getAttribute("href") ?? null,
    };
  });

  const content = getSchoolSeoContent(school);
  const socialImage = content.image ? new URL(content.image, window.location.origin).href : undefined;
  let canonical = document.head.querySelector<HTMLLinkElement>(canonicalSelector);
  if (!canonical) {
    canonical = document.createElement("link");
    canonical.rel = "canonical";
    document.head.appendChild(canonical);
  }
  canonical.href = `${window.location.origin}${window.location.pathname}`;
  document.title = content.title;

  setMetaContent('meta[name="description"]', "name", "description", content.description);
  setMetaContent('meta[property="og:type"]', "property", "og:type", "website");
  setMetaContent('meta[property="og:site_name"]', "property", "og:site_name", school.name);
  setMetaContent('meta[property="og:url"]', "property", "og:url", canonical.href);
  setMetaContent('meta[property="og:title"]', "property", "og:title", content.title);
  setMetaContent('meta[property="og:description"]', "property", "og:description", content.description);
  setMetaContent('meta[property="og:image"]', "property", "og:image", socialImage);
  setMetaContent('meta[property="og:image:alt"]', "property", "og:image:alt", socialImage ? `${school.name} school website image` : undefined);
  setMetaContent('meta[name="twitter:card"]', "name", "twitter:card", socialImage ? "summary_large_image" : "summary");
  setMetaContent('meta[name="twitter:title"]', "name", "twitter:title", content.title);
  setMetaContent('meta[name="twitter:description"]', "name", "twitter:description", content.description);
  setMetaContent('meta[name="twitter:image"]', "name", "twitter:image", socialImage);

  return () => {
    document.title = previousTitle;
    previous.forEach(({ selector, node, content: oldContent, href: oldHref }) => {
      if (!node) {
        document.head.querySelector(selector)?.remove();
        return;
      }
      if (!document.head.contains(node)) document.head.appendChild(node);
      if (oldContent === null) node.removeAttribute("content");
      else node.setAttribute("content", oldContent);
      if (oldHref === null) node.removeAttribute("href");
      else node.setAttribute("href", oldHref);
    });
  };
}

function SchoolLogo({ school, className = "" }: { school: PublicSchoolData; className?: string }) {
  const [failed, setFailed] = useState(false);
  const logoUrl = safeImageUrl(school.logoUrl);
  useEffect(() => setFailed(false), [logoUrl]);

  if (logoUrl && !failed) {
    return (
      <img
        src={logoUrl}
        alt={`${school.name} logo`}
        className={`school-logo-image ${className}`}
        loading="eager"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span className={`school-logo-monogram ${className}`} role="img" aria-label={`${school.name} monogram`}>
      {getSchoolInitials(school.name)}
    </span>
  );
}

function SchoolPhoto({
  src,
  alt,
  className = "",
  fallbackClassName = "",
  loading = "lazy",
  fetchPriority,
  onFailure,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackClassName?: string;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
  onFailure?: (src: string) => void;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  if (failed) {
    return (
      <div className={`school-image-fallback ${fallbackClassName}`} role="img" aria-label={`${alt} — image unavailable`}>
        <ImageOff size={22} aria-hidden="true" />
        <span>Image unavailable</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={`school-photo ${className}`}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
      onError={() => {
        setFailed(true);
        onFailure?.(src);
      }}
    />
  );
}

function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16 }}
      transition={{ duration: reduceMotion ? 0 : 0.55, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

function getFacilityIcon(label: string) {
  const key = label.toLowerCase();
  if (key.includes("computer")) return Monitor;
  if (key.includes("science")) return FlaskConical;
  if (key.includes("library")) return Library;
  if (key.includes("playground")) return Trees;
  if (key.includes("canteen")) return Utensils;
  if (key.includes("parking")) return ParkingCircle;
  if (key.includes("cctv")) return Camera;
  if (key.includes("security")) return Shield;
  if (key.includes("fire")) return Flame;
  if (key.includes("first-aid")) return HeartPulse;
  return Building2;
}

function formatPublishedDate(value: string | Date): string | null {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

export default function SchoolPublicLanding() {
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const reduceMotion = useReducedMotion();
  const headerRef = useRef<HTMLElement | null>(null);
  const [school, setSchool] = useState<PublicSchoolData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [portalMenuOpen, setPortalMenuOpen] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [failedImages, setFailedImages] = useState<Set<string>>(() => new Set());
  const [requiresCleanLoad] = useState(() => typeof window !== "undefined" && Boolean((window as Window & { __schoolOSMarketingAssistantLoaded?: boolean }).__schoolOSMarketingAssistantLoaded));

  useEffect(() => {
    if (requiresCleanLoad) window.location.replace(window.location.href);
  }, [requiresCleanLoad]);

  useEffect(() => {
    document.documentElement.classList.add("school-site-scroll");
    return () => document.documentElement.classList.remove("school-site-scroll");
  }, []);

  useEffect(() => {
    if (requiresCleanLoad) return;
    if (!schoolSlug) {
      setError("School website not found.");
      setLoading(false);
      return;
    }

    let cancelled = false;
    setSchool(null);
    setLoading(true);
    setError(null);
    setFailedImages(new Set());
    setActiveSlide(0);
    setLightboxIndex(null);
    setMenuOpen(false);
    setPortalMenuOpen(false);

    apiClient.get(`/public/tenant/slug/${encodeURIComponent(schoolSlug)}`)
      .then(({ data }: { data: PublicSchoolData }) => {
        if (cancelled) return;
        const responseSlug = displayText(data?.slug).toLowerCase();
        if (!data || !displayText(data.name) || responseSlug !== schoolSlug.toLowerCase()) {
          setError("School website not found or unavailable.");
          return;
        }
        if (!data.isActive) {
          setError("This school's public website is currently offline.");
          return;
        }
        setSchool(data);
      })
      .catch(() => {
        if (!cancelled) setError("School website not found or unavailable.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [schoolSlug, requiresCleanLoad]);

  const reportFailedImage = useCallback((url: string) => {
    setFailedImages((current) => {
      if (current.has(url)) return current;
      const next = new Set(current);
      next.add(url);
      return next;
    });
  }, []);

  const gallery = useMemo(
    () => getSchoolGallery(school).filter((url) => !failedImages.has(url)),
    [school, failedImages],
  );
  const slides = useMemo(
    () => getSchoolHeroSlides(school).filter((url) => !failedImages.has(url)),
    [school, failedImages],
  );
  const announcements = useMemo(() => getPublicAnnouncements(school), [school]);
  const sections = useMemo(() => getSchoolSections(school), [school]);
  const classes = useMemo(
    () => (Array.isArray(school?.classes) ? school.classes : []).filter((item) => displayText(item.name)),
    [school],
  );
  const facilities = useMemo(
    () => [...new Set((Array.isArray(school?.facilities) ? school.facilities : []).map(displayText).filter(Boolean))],
    [school],
  );
  const location = getSchoolLocation(school);
  const email = getEmailAddress(school?.email);
  const phoneHref = getPhoneHref(school?.phone);
  const mapHref = safeExternalUrl(school?.mapsUrl);
  const websiteHref = safeExternalUrl(school?.website);
  const themeColor = isValidColor(school?.themeColor) ? school!.themeColor! : "#174d43";
  const accentColor = isValidColor(school?.accentColor) ? school!.accentColor! : "#c9a969";
  const brandStyle = {
    "--school-primary": themeColor,
    "--school-primary-contrast": getContrastText(themeColor),
    "--school-readable-primary": getReadableBrandColor(themeColor),
    "--school-accent": accentColor,
    "--school-accent-contrast": getContrastText(accentColor),
  } as CSSProperties;
  const currentSlide = slides.length ? activeSlide % slides.length : 0;
  const activeSlideUrl = slides[currentSlide];

  const navLinks = [
    ...(sections.about ? [{ label: "About", href: "#about" }] : []),
    ...(sections.principal ? [{ label: "Principal's message", href: "#principal" }] : []),
    ...(sections.academics ? [{ label: "Academics", href: "#academics" }] : []),
    ...(sections.facilities ? [{ label: "Campus", href: "#facilities" }] : []),
    ...(gallery.length ? [{ label: "Gallery", href: "#gallery" }] : []),
    ...(announcements.length ? [{ label: "News", href: "#news" }] : []),
    ...(sections.contact ? [{ label: "Contact", href: "#contact" }] : []),
    { label: "Portals", href: "#portals" },
  ];

  const primaryAction = sections.academics
    ? { href: "#academics", label: "Explore academics" }
    : sections.about
      ? { href: "#about", label: "About the school" }
      : sections.principal
        ? { href: "#principal", label: "Read the message" }
        : gallery.length
          ? { href: "#gallery", label: "View the gallery" }
          : sections.contact
            ? { href: "#contact", label: "Contact the school" }
            : null;

  useEffect(() => {
    if (!school) return;
    return applySchoolSeo(school);
  }, [school]);

  useEffect(() => {
    setActiveSlide((current) => slides.length ? current % slides.length : 0);
  }, [slides.length]);

  useEffect(() => {
    if (reduceMotion || slides.length < 2) return;
    const timer = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % slides.length);
    }, 6200);
    return () => window.clearInterval(timer);
  }, [reduceMotion, slides.length]);

  useEffect(() => {
    if (lightboxIndex === null || !gallery.length) return;
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightboxIndex(null);
      if (event.key === "ArrowRight") setLightboxIndex((current) => current === null ? null : (current + 1) % gallery.length);
      if (event.key === "ArrowLeft") setLightboxIndex((current) => current === null ? null : (current - 1 + gallery.length) % gallery.length);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lightboxIndex, gallery.length]);

  useEffect(() => {
    if (lightboxIndex !== null && lightboxIndex >= gallery.length) setLightboxIndex(null);
  }, [lightboxIndex, gallery.length]);

  useEffect(() => {
    if (!menuOpen && !portalMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setPortalMenuOpen(false);
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !headerRef.current?.contains(event.target)) {
        setMenuOpen(false);
        setPortalMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [menuOpen, portalMenuOpen]);

  if (requiresCleanLoad) return null;

  if (loading) {
    return (
      <main className="school-state-page" aria-live="polite">
        <div className="school-loading-mark" aria-hidden="true"><span /></div>
        <p>Opening school website</p>
      </main>
    );
  }

  if (error || !school) {
    const offlineUrl = schoolSlug ? `/${encodeURIComponent(schoolSlug)}/offline` : null;
    return (
      <main className="school-state-page">
        <div className="school-state-panel">
          <span className="school-state-icon"><Building2 size={25} /></span>
          <p className="school-eyebrow">School website</p>
          <h1>Website unavailable</h1>
          <p className="school-state-copy">{error || "This school website could not be found."}</p>
          <div className="school-state-actions">
            <Link to="/school-login" className="school-button school-button-primary">Find a school portal <ArrowRight size={16} /></Link>
            {offlineUrl && <Link to={offlineUrl} className="school-button school-button-secondary">View portal status</Link>}
          </div>
        </div>
      </main>
    );
  }

  const schoolName = displayText(school.name);
  const tagline = displayText(school.websiteTagline);
  const heroTitle = displayText(school.heroTitle) || `Welcome to ${schoolName}`;
  const heroSubtitle = displayText(school.heroSubtitle);
  const newsText = displayText(school.newsText);
  const principalMessage = displayText(school.principalMessage);
  const principalName = displayText(school.principalName);

  const portalOptions = [
    { role: "school_admin" as const, label: "Administration", description: "School administrators and operations staff", icon: ShieldCheck },
    { role: "teacher" as const, label: "Teacher portal", description: "Teaching staff sign-in", icon: BookOpen },
    { role: "student" as const, label: "Student portal", description: "Student learning portal sign-in", icon: GraduationCap },
  ];

  const slideDirection = (direction: -1 | 1) => {
    if (!slides.length) return;
    setActiveSlide((current) => (current + direction + slides.length) % slides.length);
  };

  return (
    <div className="school-site" style={brandStyle}>
      {newsText && (
        <div className="school-announcement-bar" role="status">
          <span className="school-announcement-dot" aria-hidden="true" />
          <span>{newsText}</span>
        </div>
      )}

      <header className="school-header" ref={headerRef}>
        <div className="school-header-inner">
          <Link to={`/school/${encodeURIComponent(school.slug)}`} className="school-brand" aria-label={`${schoolName} official school website`}>
            <SchoolLogo school={school} />
            <span className="school-brand-copy">
              <strong>{schoolName}</strong>
              {tagline && <span>{tagline}</span>}
            </span>
          </Link>

          <nav className="school-desktop-nav" aria-label="Main navigation">
            {navLinks.map((item) => <a key={item.href} href={item.href}>{item.label}</a>)}
          </nav>

          <div className="school-header-actions">
            <div className="school-portal-menu-wrap">
              <button
                type="button"
                className="school-header-portal"
                onClick={() => setPortalMenuOpen((open) => !open)}
                aria-expanded={portalMenuOpen}
                aria-haspopup="menu"
              >
                <ShieldCheck size={16} /> <span>Portal sign in</span> <ChevronDown size={15} className={portalMenuOpen ? "is-rotated" : ""} />
              </button>
              <AnimatePresence>
                {portalMenuOpen && (
                  <motion.div
                    className="school-portal-dropdown"
                    role="menu"
                    initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: reduceMotion ? 0 : 0.16 }}
                  >
                    {portalOptions.map(({ role, label, icon: Icon }) => (
                      <Link key={role} to={getSchoolPortalUrl(school.slug, role)} role="menuitem" onClick={() => setPortalMenuOpen(false)}>
                        <Icon size={16} /><span>{label}</span><ArrowUpRight size={14} />
                      </Link>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <button
              type="button"
              className="school-mobile-toggle"
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={menuOpen}
              aria-controls="school-mobile-nav"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
        <AnimatePresence>
          {menuOpen && (
            <motion.nav
              id="school-mobile-nav"
              className="school-mobile-nav"
              aria-label="Mobile navigation"
              initial={reduceMotion ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.2 }}
            >
              {navLinks.map((item) => (
                <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>{item.label}<ArrowUpRight size={14} /></a>
              ))}
              <div className="school-mobile-portals">
                {portalOptions.map(({ role, label, icon: Icon }) => (
                  <Link key={role} to={getSchoolPortalUrl(school.slug, role)} onClick={() => setMenuOpen(false)}>
                    <Icon size={16} /> {label}
                  </Link>
                ))}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <main>
        <section className="school-hero" aria-labelledby="school-hero-title">
          <div className="school-hero-inner">
            <motion.div
              className="school-hero-copy"
              initial={reduceMotion ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.58, ease: "easeOut" }}
            >
              <p className="school-eyebrow school-hero-eyebrow"><span /> Official school website</p>
              {tagline && <p className="school-hero-tagline">{tagline}</p>}
              <h1 id="school-hero-title">{heroTitle}</h1>
              {heroSubtitle && <p className="school-hero-subtitle">{heroSubtitle}</p>}
              <div className="school-hero-actions">
                {primaryAction && <a href={primaryAction.href} className="school-button school-button-primary">{primaryAction.label}<ArrowRight size={17} /></a>}
                <Link to={getSchoolPortalUrl(school.slug, "school_admin")} className="school-button school-button-secondary">School portal<ArrowUpRight size={16} /></Link>
              </div>
              {location && (
                <div className="school-hero-location"><MapPin size={16} /><span>{location}</span></div>
              )}
            </motion.div>

            <div className={`school-hero-visual ${activeSlideUrl ? "has-photo" : "no-photo"}`}>
              {activeSlideUrl ? (
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    className="school-hero-slide"
                    key={activeSlideUrl}
                    initial={reduceMotion ? false : { opacity: 0, scale: 1.015 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: reduceMotion ? 0 : 0.55, ease: "easeOut" }}
                  >
                    <SchoolPhoto
                      src={activeSlideUrl}
                      alt={`${schoolName} campus photograph`}
                      loading="eager"
                      fetchPriority="high"
                      onFailure={reportFailedImage}
                    />
                  </motion.div>
                </AnimatePresence>
              ) : (
                <div className="school-hero-placeholder" aria-label={`${schoolName} school branding`}>
                  <div className="school-placeholder-orbit school-placeholder-orbit-one" />
                  <div className="school-placeholder-orbit school-placeholder-orbit-two" />
                  <SchoolLogo school={school} className="school-placeholder-logo" />
                </div>
              )}
              <div className="school-hero-photo-shade" />
              {activeSlideUrl && <div className="school-hero-photo-label"><span className="school-photo-label-icon"><Camera size={15} /></span><span>School images</span></div>}
              {slides.length > 1 && (
                <div className="school-slide-controls" aria-label="Campus image slideshow controls">
                  <button type="button" className="school-slide-arrow" onClick={() => slideDirection(-1)} aria-label="Previous school image"><ChevronLeft size={18} /></button>
                  <div className="school-slide-dots">
                    {slides.map((url, index) => (
                      <button
                        key={url}
                        type="button"
                        aria-label={`Show school image ${index + 1}`}
                        aria-pressed={currentSlide === index}
                        className={currentSlide === index ? "is-active" : ""}
                        onClick={() => setActiveSlide(index)}
                      />
                    ))}
                  </div>
                  <span className="school-slide-count">{String(currentSlide + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}</span>
                  <button type="button" className="school-slide-arrow" onClick={() => slideDirection(1)} aria-label="Next school image"><ChevronRight size={18} /></button>
                </div>
              )}
              <div className="school-hero-seal"><SchoolLogo school={school} /><span>{schoolName}</span></div>
            </div>
          </div>
        </section>

        {sections.about && (
          <section id="about" className="school-section school-about-section" aria-labelledby="school-about-title">
            <Reveal className="school-section-inner">
              <div className="school-section-heading school-section-heading-split">
                <div>
                  <p className="school-eyebrow">School profile</p>
                  <h2 id="school-about-title">About {schoolName}</h2>
                </div>
                <span className="school-heading-mark" aria-hidden="true"><Building2 size={29} /></span>
              </div>
              <div className="school-values-grid">
                {displayText(school.mission) && (
                  <article className="school-value-block">
                    <span className="school-value-number">01</span>
                    <div><p className="school-value-label">Our mission</p><p className="school-value-copy">{school.mission}</p></div>
                  </article>
                )}
                {displayText(school.vision) && (
                  <article className="school-value-block">
                    <span className="school-value-number">02</span>
                    <div><p className="school-value-label">Our vision</p><p className="school-value-copy">{school.vision}</p></div>
                  </article>
                )}
              </div>
            </Reveal>
          </section>
        )}

        {sections.principal && principalMessage && (
          <section id="principal" className="school-principal-section" aria-labelledby="school-principal-title">
            <Reveal className="school-principal-inner">
              <div className="school-principal-intro">
                <p className="school-eyebrow school-eyebrow-light">School leadership</p>
                <h2 id="school-principal-title">A message from the principal</h2>
                <Quote size={48} className="school-quote-icon" aria-hidden="true" />
              </div>
              <div className="school-principal-message">
                <blockquote>{principalMessage}</blockquote>
                {principalName && <p className="school-principal-name">{principalName}<span>Principal</span></p>}
              </div>
            </Reveal>
          </section>
        )}

        {sections.academics && classes.length > 0 && (
          <section id="academics" className="school-section school-academics-section" aria-labelledby="school-academics-title">
            <Reveal className="school-section-inner">
              <div className="school-section-heading school-section-heading-split">
                <div>
                  <p className="school-eyebrow">Academics</p>
                  <h2 id="school-academics-title">Classes and subjects</h2>
                </div>
                <p className="school-heading-note">Current classes configured by the school</p>
              </div>
              <div className="school-class-list">
                {classes.map((item, index) => {
                  const subjects = [...new Set((item.subjects || []).map(displayText).filter(Boolean))];
                  return (
                    <article className="school-class-row" key={item.id || `${item.name}-${index}`}>
                      <span className="school-class-index">{String(index + 1).padStart(2, "0")}</span>
                      <div className="school-class-main"><h3>{item.name}</h3>{subjects.length > 0 && <p>{subjects.join(" · ")}</p>}</div>
                      <BookOpen size={20} className="school-class-icon" aria-hidden="true" />
                    </article>
                  );
                })}
              </div>
            </Reveal>
          </section>
        )}

        {sections.facilities && facilities.length > 0 && (
          <section id="facilities" className="school-section school-facilities-section" aria-labelledby="school-facilities-title">
            <Reveal className="school-section-inner">
              <div className="school-section-heading">
                <p className="school-eyebrow">Campus & facilities</p>
                <h2 id="school-facilities-title">Facilities at {schoolName}</h2>
              </div>
              <ul className="school-facility-list">
                {facilities.map((facility) => {
                  const Icon = getFacilityIcon(facility);
                  return <li key={facility}><span><Icon size={19} aria-hidden="true" /></span><strong>{facility}</strong></li>;
                })}
              </ul>
            </Reveal>
          </section>
        )}

        {gallery.length > 0 && (
          <section id="gallery" className="school-section school-gallery-section" aria-labelledby="school-gallery-title">
            <Reveal className="school-section-inner">
              <div className="school-section-heading school-section-heading-split">
                <div>
                  <p className="school-eyebrow">Photo gallery</p>
                  <h2 id="school-gallery-title">A closer look at our school</h2>
                </div>
                <p className="school-heading-note">{gallery.length} {gallery.length === 1 ? "photo" : "photos"}</p>
              </div>
              <div className="school-gallery-grid">
                {gallery.map((url, index) => (
                  <button
                    type="button"
                    key={url}
                    className={`school-gallery-item ${index === 0 ? "school-gallery-item-featured" : ""}`}
                    onClick={() => setLightboxIndex(index)}
                    aria-label={`Open school photograph ${index + 1} of ${gallery.length}`}
                  >
                    <SchoolPhoto
                      src={url}
                      alt={`${schoolName} school photograph ${index + 1}`}
                      onFailure={reportFailedImage}
                    />
                    <span className="school-gallery-zoom" aria-hidden="true"><ArrowUpRight size={20} /></span>
                  </button>
                ))}
              </div>
            </Reveal>
          </section>
        )}

        {announcements.length > 0 && (
          <section id="news" className="school-section school-news-section" aria-labelledby="school-news-title">
            <Reveal className="school-section-inner">
              <div className="school-section-heading school-section-heading-split">
                <div>
                  <p className="school-eyebrow">School updates</p>
                  <h2 id="school-news-title">News & announcements</h2>
                </div>
                <span className="school-news-mark"><CalendarDays size={19} /> Published by the school</span>
              </div>
              <div className="school-news-list">
                {announcements.map((item) => {
                  const date = formatPublishedDate(item.publishedAt);
                  return (
                    <article className="school-news-item" key={item.id}>
                      <div className="school-news-date">{date || <span>Update</span>}</div>
                      <div className="school-news-copy"><h3>{item.title}</h3><p>{item.content}</p></div>
                      <ArrowUpRight size={18} className="school-news-icon" aria-hidden="true" />
                    </article>
                  );
                })}
              </div>
            </Reveal>
          </section>
        )}

        {sections.contact && (
          <section id="contact" className="school-section school-contact-section" aria-labelledby="school-contact-title">
            <Reveal className="school-contact-inner">
              <div className="school-contact-main">
                <p className="school-eyebrow">Contact</p>
                <h2 id="school-contact-title">Get in touch</h2>
                <p className="school-contact-school-name">{schoolName}</p>
                <address className="school-contact-list">
                  {location && <div className="school-contact-item"><span><MapPin size={19} /></span><p>{location}</p></div>}
                  {phoneHref && <a className="school-contact-item" href={phoneHref}><span><Phone size={19} /></span><p>{school.phone}</p><ArrowUpRight size={16} /></a>}
                  {email && <a className="school-contact-item" href={`mailto:${email}`}><span><Mail size={19} /></span><p>{email}</p><ArrowUpRight size={16} /></a>}
                  {websiteHref && <a className="school-contact-item" href={websiteHref} target="_blank" rel="noopener noreferrer"><span><ExternalLink size={18} /></span><p>School website</p><ArrowUpRight size={16} /></a>}
                </address>
              </div>
              <div className="school-contact-aside">
                <span className="school-contact-aside-icon"><MapPin size={22} /></span>
                <p className="school-eyebrow school-eyebrow-light">Visit or connect</p>
                <h3>{schoolName}</h3>
                <div className="school-contact-aside-actions">
                  {mapHref && <a href={mapHref} target="_blank" rel="noopener noreferrer" className="school-button school-button-light">Open map<ArrowUpRight size={16} /></a>}
                  {phoneHref && <a href={phoneHref} className="school-button school-button-outline">Call the school<Phone size={16} /></a>}
                  {email && <a href={`mailto:${email}`} className="school-button school-button-outline">Email the school<Mail size={16} /></a>}
                </div>
              </div>
            </Reveal>
          </section>
        )}

        <section id="portals" className="school-section school-portals-section" aria-labelledby="school-portals-title">
          <Reveal className="school-section-inner">
            <div className="school-section-heading school-section-heading-split">
              <div>
                <p className="school-eyebrow">Secure access</p>
                <h2 id="school-portals-title">School portals</h2>
              </div>
              <p className="school-heading-note">Choose the sign-in portal for your role</p>
            </div>
            <div className="school-portal-cards">
              {portalOptions.map(({ role, label, description, icon: Icon }) => (
                <Link key={role} to={getSchoolPortalUrl(school.slug, role)} className="school-portal-card">
                  <span className="school-portal-card-icon"><Icon size={21} /></span>
                  <span className="school-portal-card-copy"><strong>{label}</strong><span>{description}</span></span>
                  <ArrowUpRight size={17} className="school-portal-card-arrow" />
                </Link>
              ))}
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="school-footer">
        <div className="school-footer-inner">
          <Link to={`/school/${encodeURIComponent(school.slug)}`} className="school-footer-brand">
            <SchoolLogo school={school} />
            <span><strong>{schoolName}</strong>{tagline && <small>{tagline}</small>}</span>
          </Link>
          <nav className="school-footer-links" aria-label="Footer navigation">
            {navLinks.map((item) => <a key={item.href} href={item.href}>{item.label}</a>)}
            {email && <a href={`mailto:${email}`}>Email</a>}
            {phoneHref && <a href={phoneHref}>Call</a>}
          </nav>
          <div className="school-footer-bottom">
            <p>© {new Date().getFullYear()} {schoolName}. All rights reserved.</p>
            <Link to="/" className="school-footer-credit">SchoolOS<ArrowUpRight size={13} /></Link>
          </div>
        </div>
      </footer>

      <AnimatePresence>
        {lightboxIndex !== null && gallery[lightboxIndex] && (
          <motion.div
            className="school-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={`School image ${lightboxIndex + 1} of ${gallery.length}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxIndex(null)}
          >
            <button type="button" className="school-lightbox-close" aria-label="Close image viewer" onClick={() => setLightboxIndex(null)}><X size={22} /></button>
            {gallery.length > 1 && (
              <button
                type="button"
                className="school-lightbox-arrow school-lightbox-previous"
                aria-label="Previous image"
                onClick={(event) => { event.stopPropagation(); setLightboxIndex((current) => current === null ? null : (current - 1 + gallery.length) % gallery.length); }}
              ><ArrowLeft size={21} /></button>
            )}
            <div className="school-lightbox-image-wrap" onClick={(event) => event.stopPropagation()}>
              <SchoolPhoto
                src={gallery[lightboxIndex]}
                alt={`${schoolName} school photograph ${lightboxIndex + 1}`}
                loading="eager"
                onFailure={reportFailedImage}
                fallbackClassName="school-lightbox-fallback"
              />
            </div>
            {gallery.length > 1 && (
              <button
                type="button"
                className="school-lightbox-arrow school-lightbox-next"
                aria-label="Next image"
                onClick={(event) => { event.stopPropagation(); setLightboxIndex((current) => current === null ? null : (current + 1) % gallery.length); }}
              ><ArrowRight size={21} /></button>
            )}
            <p className="school-lightbox-count" aria-live="polite">{lightboxIndex + 1} / {gallery.length}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
