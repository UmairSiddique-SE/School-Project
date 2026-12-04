import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, ExternalLink, Mail, MapPin, Phone, RefreshCw, ShieldAlert, School } from "lucide-react";
import apiClient from "@/api/apiClient";
import "./SchoolOfflinePage.css";
import { getEmailAddress, getPhoneHref, getSchoolLocation, safeExternalUrl, safeImageUrl } from "./schoolSiteUtils";

interface PublicSchoolStatus {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  website?: string | null;
  mapsUrl?: string | null;
  isActive: boolean;
}

export default function SchoolOfflinePage() {
  const { schoolSlug } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [school, setSchool] = useState<PublicSchoolStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [logoFailed, setLogoFailed] = useState(false);

  const fetchSchoolStatus = useCallback(async (isRefresh = false) => {
    if (!schoolSlug) {
      setError("School portal not found.");
      setLoading(false);
      return;
    }
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const { data } = await apiClient.get(`/public/tenant/slug/${encodeURIComponent(schoolSlug)}`);
      if (String(data?.slug || "").toLowerCase() !== schoolSlug.toLowerCase()) {
        throw new Error("School portal not found.");
      }
      setSchool(data);
      setError(null);
      if (data.isActive && isRefresh) navigate(`/${encodeURIComponent(schoolSlug)}/login`, { replace: true });
    } catch {
      setError("Unable to load the school portal status right now.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [navigate, schoolSlug]);

  useEffect(() => {
    void fetchSchoolStatus();
  }, [fetchSchoolStatus]);

  useEffect(() => setLogoFailed(false), [school?.logoUrl]);

  if (loading) {
    return (
      <main className="school-offline-state" aria-live="polite">
        <span className="school-offline-spinner" aria-hidden="true" />
        <p>Checking school portal status</p>
      </main>
    );
  }

  const location = getSchoolLocation(school);
  const phone = getPhoneHref(school?.phone);
  const email = getEmailAddress(school?.email);
  const map = safeExternalUrl(school?.mapsUrl);
  const website = safeExternalUrl(school?.website);
  const logo = safeImageUrl(school?.logoUrl);

  return (
    <main className="school-offline-page">
      <div className="school-offline-glow" aria-hidden="true" />
      <header className="school-offline-header">
        <Link to="/school-login" className="school-offline-back"><ArrowLeft size={15} /> All schools</Link>
        <button type="button" onClick={() => void fetchSchoolStatus(true)} disabled={refreshing} className="school-offline-refresh">
          <RefreshCw size={14} className={refreshing ? "school-offline-refreshing" : ""} />
          {refreshing ? "Checking..." : "Check status"}
        </button>
      </header>

      <section className="school-offline-card" aria-labelledby="school-offline-title">
        <div className="school-offline-identity">
          {logo && !logoFailed ? <img src={logo} alt={`${school?.name || "School"} logo`} onError={() => setLogoFailed(true)} /> : <span><School size={25} /></span>}
          <div>
            <p className="school-offline-eyebrow">School portal status</p>
            <h1>{school?.name || schoolSlug?.replace(/-/g, " ") || "School portal"}</h1>
            {location && <p className="school-offline-location"><MapPin size={14} />{location}</p>}
          </div>
        </div>

        <div className="school-offline-message">
          <span className="school-offline-icon"><ShieldAlert size={24} /></span>
          <div>
            <p className="school-offline-status">Portal unavailable</p>
            <h2 id="school-offline-title">{error ? "Status unavailable" : "This school portal is currently offline"}</h2>
            <p>{error || "Please check back later. The school portal will be available again when the school is active."}</p>
          </div>
        </div>

        {(phone || email || map || website) && (
          <div className="school-offline-contact">
            <p className="school-offline-eyebrow">Published school contact</p>
            <div className="school-offline-contact-links">
              {phone && <a href={phone}><Phone size={16} />{school?.phone}</a>}
              {email && <a href={`mailto:${email}`}><Mail size={16} />{email}</a>}
              {map && <a href={map} target="_blank" rel="noopener noreferrer"><MapPin size={16} />Map<ExternalLink size={13} /></a>}
              {website && <a href={website} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} />School website</a>}
            </div>
          </div>
        )}

        <div className="school-offline-actions">
          <Link to={`/${encodeURIComponent(schoolSlug || "")}/login?role=school_admin`} className="school-offline-primary">
            School admin sign in <ArrowRight size={16} />
          </Link>
          <Link to="/school-login" className="school-offline-secondary">Find another school</Link>
        </div>
      </section>

      <footer className="school-offline-footer">
        <span>{school?.name || "SchoolOS"}</span>
        <Link to="/" className="school-offline-home">SchoolOS home</Link>
      </footer>
    </main>
  );
}
