import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, FormEvent, ReactNode } from 'react';
import {
  ArrowRight, BadgeCheck, Building2, Check, ChevronLeft,
  Eye, EyeOff, Globe2, ImagePlus,
  Loader2, LockKeyhole, Mail, MapPin, Phone, RefreshCw,
  ShieldCheck, Sparkles, UserRound,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import apiClient from '@/api/apiClient';
import { compressImageToDataUrl } from '@/api/media';
import { useAuth } from '@/context/AuthContext';
import ThemeToggle from '@/components/ThemeToggle';
import { SchoolOnboardingStepper } from '@/components/SchoolOnboardingStepper';
import {
  clearPendingSchoolRegistrationStorage,
  clearRegistrationDraftStorage,
  isEmailLikeAddress,
  LEGACY_PENDING_SCHOOL_REGISTRATION_KEY,
  parsePendingSchoolRegistration,
  PENDING_SCHOOL_REGISTRATION_KEY,
  REGISTRATION_DRAFT_KEY,
  sanitizeRegistrationForm,
  serializePendingSchoolRegistration,
} from '@/utils/schoolRegistrationSession';

/* ─── Types ─────────────────────────────────────────────────────────────── */
type FormState = {
  schoolName: string; schoolSlug: string; schoolCode: string;
  schoolType: 'SCHOOL' | 'COLLEGE' | 'ACADEMY'; logoUrl: string;
  province: string; city: string; tehsil: string; address: string;
  adminName: string; adminEmail: string; adminPhone: string; adminPassword: string;
};
type Plan = { planKey: string; name: string; price: number; currency?: string; period: string; maxStudents?: number; features?: string[] };

/* ─── Constants ──────────────────────────────────────────────────────────── */
const initial: FormState = {
  schoolName: '', schoolSlug: '', schoolCode: '', schoolType: 'SCHOOL', logoUrl: '',
  province: '', city: '', tehsil: '', address: '',
  adminName: '', adminEmail: '', adminPhone: '', adminPassword: '',
};
const slugify = (v: string) =>
  v.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70);
const sanitizePhone = (v: string) => v.replace(/\D/g, '').slice(0, 11);

const PAKISTAN_LOCATIONS: Record<string, Record<string, string[]>> = {
  Punjab: {
    Lahore: ["Lahore City","Cantonment","Model Town","Gulberg","DHA","Raiwind","Shalimar"],
    Faisalabad: ["Faisalabad City","Jaranwala","Samundri","Tandlianwala","Chak Jhumra"],
    Rawalpindi: ["Rawalpindi City","Murree","Kahuta","Taxila","Gujar Khan"],
    Gujranwala: ["Gujranwala City","Wazirabad","Kamoke","Nowshera Virkan"],
    Multan: ["Multan City","Shujabad","Lodhran","Jalapur Pirwala"],
    Bahawalpur: ["Bahawalpur City","Ahmadpur East","Hasilpur","Yazman"],
    Sialkot: ["Sialkot City","Daska","Sambrial","Pasrur"],
    Sargodha: ["Sargodha City","Bhalwal","Kot Momin","Sahiwal (Sargodha)"],
    Sahiwal: ["Sahiwal City","Okara","Pakpattan","Chichawatni"],
    Sheikhupura: ["Sheikhupura City","Muridke","Ferozewala","Nankana Sahib"],
    Kasur: ["Kasur City","Chunian","Pattoki","Kot Radha Kishan"],
    Dera_Ghazi_Khan: ["D.G. Khan City","Taunsa Sharif","Rajanpur","Kot Chutta"],
    Mianwali: ["Mianwali City","Piplan","Wan Bachran"], Khushab: ["Joharabad","Noorpur","Hadali","Quaidabad"],
    Muzaffargarh: ["Muzaffargarh City","Kot Addu","Alipur","Jatoi"], Attock: ["Attock City","Hazro","Fateh Jang","Pindigheb"],
    Chakwal: ["Chakwal City","Talagang","Choa Saidan Shah"], Jhelum: ["Jhelum City","Pind Dadan Khan","Sohawa"],
    Hafizabad: ["Hafizabad City","Pindi Bhattian","Kolo Tarar"], Narowal: ["Narowal City","Shakargarh","Zafarwal"],
    Gujrat: ["Gujrat City","Kharian","Sarai Alamgir"], Mandi_Bahauddin: ["Mandi Bahauddin City","Phalia","Malakwal"],
    Chiniot: ["Chiniot City","Bhawana","Lalian"], Toba_Tek_Singh: ["Toba Tek Singh City","Gojra","Kamalia","Rajana"],
    Vehari: ["Vehari City","Burewala","Mailsi"], Bhakkar: ["Bhakkar City","Mankera","Darya Khan"],
    Layyah: ["Layyah City","Chaubara","Karor Lal Esan"], Lodhran: ["Lodhran City","Kehror Pakka","Dunyapur"],
    Nankana_Sahib: ["Nankana Sahib City","Shahkot","Sangla Hill"], Pakpattan: ["Pakpattan City","Arifwala","Depalpur"],
    Okara: ["Okara City","Renala Khurd","Depalpur"], Rajanpur: ["Rajanpur City","Rojhan","Jampur"],
  },
  Sindh: {
    Karachi: ["Karachi Central","Karachi East","Karachi West","Karachi South","Malir","Korangi","Keamari","Bin Qasim"],
    Hyderabad: ["Hyderabad City","Latifabad","Qasimabad","Kotri"], Sukkur: ["Sukkur City","Rohri","Salehpat","Pano Aqil"],
    Larkana: ["Larkana City","Ratodero","Dokri","Bakrani"], Jacobabad: ["Jacobabad City","Thull","Garhi Khairo"],
    Shikarpur: ["Shikarpur City","Khanpur (Sindh)","Lakhi"], Khairpur: ["Khairpur City","Kot Diji","Gambat","Faiz Ganj"],
    Nawabshah: ["Nawabshah City","Sakrand","Daur","Qazi Ahmed"], Mirpur_Khas: ["Mirpur Khas City","Digri","Umerkot","Kot Ghulam Muhammad"],
    Sanghar: ["Sanghar City","Shahdadpur","Sinjhoro","Jam Nawaz Ali"], Dadu: ["Dadu City","Mehar","Khairpur Nathan Shah","Johi"],
    Matiari: ["Hala","Matiari City","Saeedabad"], Tando_Allah_Yar: ["Tando Allah Yar City","Chamber","Tando Ghulam Ali"],
    Tando_Muhammad_Khan: ["Tando Muhammad Khan City","Bulri Shah Karim"], Badin: ["Badin City","Talhar","Tando Bago","Matli"],
    Thatta: ["Thatta City","Mirpur Sakro","Ghorabari","Sujawal"], Ghotki: ["Ghotki City","Ubauro","Daharki","Mirpur Mathelo"],
    Kashmore: ["Kandhkot","Kashmore City","Tangwani"], Naushahro_Feroze: ["Naushahro Feroze City","Moro","Kandiaro"],
    Kambar_Shahdadkot: ["Kambar City","Shahdadkot","Qubo Saeed Khan"], Jamshoro: ["Sehwan Sharif","Manjhand","Kotri (Jamshoro)"],
    Umerkot: ["Umerkot City","Kunri","Pithoro","Samaro"], Sujawal: ["Sujawal City","Jati","Shah Bandar"],
  },
  "Khyber Pakhtunkhwa": {
    Peshawar: ["Peshawar City","Hayatabad","Bara","Chamkani"], Mardan: ["Mardan City","Takht Bhai","Katlang"], Swat: ["Mingora","Saidu Sharif","Kabal","Matta","Bahrain"],
    Abbottabad: ["Abbottabad City","Havelian","Mansehra Road","Lora"], Mansehra: ["Mansehra City","Oghi","Balakot","Shinkiari"],
    Nowshera: ["Nowshera City","Pabbi","Jehangira"], Charsadda: ["Charsadda City","Shabqadar","Tangi"], Kohat: ["Kohat City","Lachi","Gumbat"],
    Bannu: ["Bannu City","Domel","Miryan"], Dera_Ismail_Khan: ["D.I. Khan City","Kulachi","Paroa"], Haripur: ["Haripur City","Ghazi","Khanpur (KPK)"],
    Malakand: ["Malakand City","Batkhela","Thana"], Swabi: ["Swabi City","Topi","Lahor (KPK)","Gadoon"], Lakki_Marwat: ["Lakki City","Serai Naurang"],
    Tank: ["Tank City","Kulachi (Tank)"], Buner: ["Daggar","Sowari","Sultanpur"], Dir_Upper: ["Timergara","Wari","Sheringal"],
    Dir_Lower: ["Timergara (Lower)","Adenzai","Balambat"], Shangla: ["Alpuri","Bisham","Chakesar"], Kohistan_Upper: ["Dassu","Pattan","Kandia"],
    Battagram: ["Battagram City","Allai","Oghi (Battagram)"], Tor_Ghar: ["Behrain","Darora"], Chitral: ["Chitral City","Drosh","Ayun"],
    Kurram: ["Parachinar","Sadda","Alizai"], North_Waziristan: ["Miranshah","Mir Ali","Razmak"], South_Waziristan: ["Wana","Sararogha"],
    Bajaur: ["Khar","Nawagai","Salarzai"], Mohmand: ["Ghalanai","Ekka Ghund"], Khyber: ["Landi Kotal","Jamrud","Ali Masjid"], Orakzai: ["Kalaya","Hangu Road"],
  },
  Balochistan: {
    Quetta: ["Quetta City","Sariab","Samungli","Brewery Road"], Gwadar: ["Gwadar City","Ormara","Jiwani","Pasni"], Turbat: ["Turbat City","Mand","Hoshab"],
    Khuzdar: ["Khuzdar City","Wadh","Naal"], Kalat: ["Kalat City","Surab","Mangochar"], Chaman: ["Chaman City","Khanozai","Gulistan"],
    Loralai: ["Loralai City","Barkhan","Duki"], Zhob: ["Zhob City","Muslim Bagh","Sherani"], Sibi: ["Sibi City","Dera Bugti","Baap"],
    Nasirabad: ["Dera Murad Jamali","Tamboo","Loti"], Jaffarabad: ["Usta Muhammad","Sohbatpur","Gandakha"], Lasbela: ["Hub","Bela","Uthal"],
    Panjgur: ["Panjgur City","Gichk","Paroom"], Awaran: ["Awaran City","Jhal Jhao","Mashkel"], Kech: ["Turbat (Kech)","Tump","Buleda"],
    Nushki: ["Nushki City","Dhadar"], Chaghi: ["Dalbandin","Taftan"], Washuk: ["Kharan","Nag"], Harnai: ["Harnai City","Shahrag"],
    Bolan: ["Mach","Bhag","Dadhar"], Mastung: ["Mastung City","Dasht"], Ziarat: ["Ziarat City","Kawas"], Musakhel: ["Kingri","Thal (Balochistan)"],
    Sherani: ["Sherani City","Drazinda"], Lehri: ["Lehri City","Sibi Junction"], Kohlu: ["Kohlu City","Tamboo (Kohlu)"], Barkhan: ["Barkhan City","Rakhni"],
  },
  "Azad Kashmir": {
    Muzaffarabad: ["Muzaffarabad City","Chattar Katas","Nauseri"], Mirpur: ["Mirpur City","Chakswari","Dadyal","Alibeg"], Rawalakot: ["Rawalakot City","Banjosa","Hajira"],
    Bhimber: ["Bhimber City","Samahni","Barnala"], Kotli: ["Kotli City","Sehnsa","Fatehpur"], Bagh: ["Bagh City","Dhirkot","Sudhanoti"],
    Haveli: ["Forward Kahuta","Kahuta (AJK)"], Neelum: ["Athmuqam","Sharda","Kel"], Hattian: ["Hattian Bala","Domel (AJK)"], Jhelum_Valley: ["Chakothi","Karot","Doonian"],
  },
  "Gilgit-Baltistan": {
    Gilgit: ["Gilgit City","Jutial","Sakwar"], Skardu: ["Skardu City","Shigar","Khaplu"], Hunza: ["Karimabad","Aliabad","Gulmit"], Nagar: ["Nagar City","Hispar","Hopar"],
    Diamer: ["Chilas","Darel","Tangir"], Ghanche: ["Khaplu (Ghanche)","Daghoni"], Ghizer: ["Gahkuch","Phander","Yasin"], Astore: ["Astore City","Rama","Minimarg"],
  },
  "Islamabad Capital Territory": { Islamabad: ["F-Sector","G-Sector","I-Sector","E-Sector","Bhara Kahu","Tarnol","Saidpur","Golra Sharif","Fateh Jhang"] },
};
const PROVINCES = Object.keys(PAKISTAN_LOCATIONS);

/* ─── Logo compressor ────────────────────────────────────────────────────── */
async function compressImage(file: File): Promise<string> {
  return compressImageToDataUrl(file);
}

/* ═══════════════════════════════════════════════════════════════════════════
   Main Component
═══════════════════════════════════════════════════════════════════════════ */
const OTP_HASH = '#verify-otp';

export default function RegisterSchoolPremium() {
  const navigate = useNavigate();
  const location = useLocation();
  const planKey = (() => {\n    const requested = new URLSearchParams(location.search).get('plan') || sessionStorage.getItem('edusphere_registration_plan') || 'FREE_TRIAL';\n    return ['FREE_TRIAL', 'PROFESSIONAL', 'PREMIUM'].includes(requested.toUpperCase()) ? requested.toUpperCase() : 'FREE_TRIAL';\n  })();
  const { login } = useAuth();

  /* state */
  const [initialSession] = useState(() => {
    const hasOtpHash = location.hash === OTP_HASH;
    let pending: ReturnType<typeof parsePendingSchoolRegistration>;
    try {
      pending = parsePendingSchoolRegistration(
        sessionStorage.getItem(PENDING_SCHOOL_REGISTRATION_KEY) ||
        sessionStorage.getItem(LEGACY_PENDING_SCHOOL_REGISTRATION_KEY),
      );
    } catch {
      pending = null;
    }

    let draft: Record<string, unknown> = {};
    let draftEditingId = '';
    try {
      const savedDraft = sessionStorage.getItem(REGISTRATION_DRAFT_KEY);
      if (savedDraft) {
        const parsedDraft = JSON.parse(savedDraft);
        if (parsedDraft && typeof parsedDraft === 'object' && !Array.isArray(parsedDraft)) {
          draft = sanitizeRegistrationForm(parsedDraft);
          if (typeof parsedDraft.editingVerificationUserId === 'string') {
            draftEditingId = parsedDraft.editingVerificationUserId;
          }
        }
      }
    } catch {
      draft = {};
    }

    // Only resume OTP directly when the URL still points at the OTP step (#verify-otp).
    // If the user navigated back or opened registration fresh, return to the editable details form.
    const shouldResumeOtp = Boolean(pending && hasOtpHash);
    if (pending && !hasOtpHash) {
      clearPendingSchoolRegistrationStorage();
    }

    const mergedForm: FormState = {
      ...initial,
      ...(draft as Partial<FormState>),
      ...((pending?.form || {}) as Partial<FormState>),
      adminPassword: '',
    };

    return {
      step: shouldResumeOtp ? ('otp' as const) : ('details' as const),
      verificationUserId: shouldResumeOtp ? (pending?.verificationUserId || '') : '',
      editingVerificationUserId: pending?.verificationUserId || draftEditingId,
      form: mergedForm,
    };
  });

  const [form, setForm] = useState<FormState>(initialSession.form);
  const [step, setStep] = useState<'details' | 'otp'>(initialSession.step);
  const [verificationUserId, setVerificationUserId] = useState(
    initialSession.verificationUserId,
  );
  const [editingVerificationUserId, setEditingVerificationUserId] = useState(
    initialSession.editingVerificationUserId,
  );
  const [otp, setOtp] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [resendBusy, setResendBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [plans, setPlans] = useState<Plan[]>([]);
  const update = (key: keyof FormState, value: string) =>
    setForm(p => (
      key === 'schoolName'
        ? { ...p, schoolName: value, schoolSlug: slugify(value) }
        : key === 'province' ? { ...p, province: value, city: '', tehsil: '' }
        : key === 'city' ? { ...p, city: value, tehsil: '' }
        : { ...p, [key]: value }
    ));

  const selectedPlan = plans.find(p => p.planKey === planKey) || plans.find(p => p.planKey === 'FREE_TRIAL');

  /* Scrub legacy pending sessions that may have stored the password before
     the secure session format was introduced, and clean stale #verify-otp hashes. */
  useEffect(() => {
    if (step === 'otp') {
      try {
        const safeSession = serializePendingSchoolRegistration(
          verificationUserId,
          form,
        );
        sessionStorage.setItem(PENDING_SCHOOL_REGISTRATION_KEY, safeSession);
        sessionStorage.setItem(LEGACY_PENDING_SCHOOL_REGISTRATION_KEY, safeSession);
      } catch {
        // The OTP session remains in memory even if browser storage is unavailable.
      }
    } else if (location.hash === OTP_HASH) {
      navigate(`${location.pathname}${location.search}`, { replace: true });
    }
    // Only run once on mount to normalize restored state/URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Handle browser Back button from OTP step: return cleanly to editable details. */
  useEffect(() => {
    if (step === 'otp' && location.hash !== OTP_HASH) {
      clearPendingSchoolRegistrationStorage();
      if (verificationUserId) setEditingVerificationUserId(verificationUserId);
      setVerificationUserId('');
      setOtp('');
      setStep('details');
    }
  }, [location.hash, step, verificationUserId]);

  /* ── Init ────────────────────────────────────────────────────────────── */
  useEffect(() => {
    sessionStorage.setItem('schoolos_registration_plan', planKey);
    sessionStorage.setItem('edusphere_registration_plan', planKey);

    apiClient.get<Plan[]>('/public/plans')
      .then(r => {
        const list = Array.isArray(r.data) ? r.data : [];
        const fallbacks: Plan[] = [
          { planKey: 'FREE_TRIAL', name: 'Free', price: 0, currency: 'PKR', period: '1 day', maxStudents: 20, features: ['Basic school dashboard', 'Up to 20 students', 'One-day trial'] },
          { planKey: 'PROFESSIONAL', name: 'Professional', price: 3000, currency: 'PKR', period: 'per month', maxStudents: 500, features: ['Up to 500 students', 'Complete school management'] },
          { planKey: 'PREMIUM', name: 'Premium', price: 5000, currency: 'PKR', period: 'per month', maxStudents: 999999, features: ['Unlimited students', 'Premium support'] },
        ];
        setPlans(fallbacks.map(fallback => list.find(p => p.planKey === fallback.planKey) || fallback));
      })
      .catch(() => setPlans([
        { planKey: 'FREE_TRIAL', name: 'Free', price: 0, currency: 'PKR', period: '1 day', maxStudents: 20 },
        { planKey: 'PROFESSIONAL', name: 'Professional', price: 3000, currency: 'PKR', period: 'per month', maxStudents: 500 },
        { planKey: 'PREMIUM', name: 'Premium', price: 5000, currency: 'PKR', period: 'per month', maxStudents: 999999 },
      ]));
  }, [planKey]);

  /* ── Cooldown timer ──────────────────────────────────────────────────── */
  useEffect(() => {
    if (!cooldown) return;
    const t = window.setInterval(() => setCooldown(v => Math.max(0, v - 1)), 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  /* Save editable details locally so a refresh never skips to OTP. */
  useEffect(() => {
    if (step !== 'details') return;
    try {
      const draft = {
        ...sanitizeRegistrationForm(form),
        adminPassword: '',
        ...(editingVerificationUserId ? { editingVerificationUserId } : {}),
      };
      sessionStorage.setItem(REGISTRATION_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage access errors.
    }
  }, [form, step, editingVerificationUserId]);

  /* ── Password hint ───────────────────────────────────────────────────── */
  const passwordHint = useMemo(() => {
    if (!form.adminPassword) return 'Minimum 8 characters';
    if (form.adminPassword.length >= 12) return 'Strong password ✓';
    if (form.adminPassword.length >= 8) return 'Good password';
    return `${8 - form.adminPassword.length} more characters required`;
  }, [form.adminPassword]);

  /* ── Logo handler ────────────────────────────────────────────────────── */
  const handleLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoBusy(true);
    try {
      update('logoUrl', await compressImage(file));
      toast.success('School logo added.');
    } catch (err: any) {
      toast.error(err?.message || 'Unable to add logo.');
    } finally {
      setLogoBusy(false);
    }
  };

  /* ── Validation ──────────────────────────────────────────────────────── */
  const validate = () => {
    if (!form.schoolName.trim()) return 'Enter your school name.';
    if (form.schoolCode.trim() && !/^[A-Za-z0-9]{2,10}$/.test(form.schoolCode.trim())) return 'School code must be 2-10 letters or numbers.';
    if (!form.logoUrl) return 'School logo is required.';
    if (!form.province || !form.city || !form.tehsil) return 'Select province, city and tehsil.';
    if (!form.address.trim()) return 'Enter school address.';
    if (isEmailLikeAddress(form.address)) return 'Enter a valid physical school address, not an email address.';
    if (!form.adminName.trim()) return 'Enter administrator name.';
    if (!/^\S+@\S+\.\S+$/.test(form.adminEmail.trim())) return 'Enter a valid email address.';
    if (sanitizePhone(form.adminPhone).length < 10) return 'Enter a valid mobile number.';
    if (form.adminPassword.length < 8) return 'Password must be at least 8 characters.';
    return '';
  };

  /* ── Submit registration ─────────────────────────────────────────────── */
  const submitRegistration = async (e: FormEvent) => {
    e.preventDefault();
    const err = validate();
    if (err) { toast.error(err); return; }
    setSaving(true);
    try {
      const resolvedSlug = form.schoolSlug.trim().toLowerCase() || slugify(form.schoolName);
      const response = await apiClient.post('/auth/register-school', {
        schoolName: form.schoolName.trim(),
        schoolSlug: resolvedSlug,
        schoolCode: form.schoolCode.trim().toUpperCase() || undefined,
        schoolType: form.schoolType,
        logoUrl: form.logoUrl,
        schoolAddress: [form.address.trim(), `Tehsil ${form.tehsil}`, `City ${form.city}`, form.province].filter(Boolean).join(', '),
        schoolPhone: sanitizePhone(form.adminPhone),
        country: 'Pakistan',
        city: form.city.trim(),
        adminName: form.adminName.trim(),
        adminEmail: form.adminEmail.trim().toLowerCase(),
        adminPhone: sanitizePhone(form.adminPhone),
        adminPassword: form.adminPassword,
        requestedPlan: planKey,
        verificationUserId: editingVerificationUserId || undefined,
      });
      const data = response.data;
      const nextSlug = data.schoolSlug || resolvedSlug;
      setVerificationUserId(data.verificationUserId);
      setEditingVerificationUserId(data.verificationUserId);
      setForm(p => ({ ...p, schoolSlug: nextSlug }));
      const session = serializePendingSchoolRegistration(
        data.verificationUserId,
        { ...form, schoolSlug: nextSlug },
      );
      sessionStorage.setItem(PENDING_SCHOOL_REGISTRATION_KEY, session);
      sessionStorage.setItem(LEGACY_PENDING_SCHOOL_REGISTRATION_KEY, session); // backward compat
      setOtp('');
      setCooldown(45);
      setStep('otp');
      if (location.hash !== OTP_HASH) {
        navigate(`${location.pathname}${location.search}${OTP_HASH}`);
      }
      toast.success('Verification code sent! Check your email inbox.');
    } catch (err: any) {
      const response = err?.response?.data;
      const message = Array.isArray(response?.message)
        ? response.message.join(', ')
        : response?.message || 'Unable to start school registration.';
      toast.error(
        response?.requestId
          ? `${message} (Reference: ${response.requestId})`
          : message,
      );
    } finally {
      setSaving(false);
    }
  };

  /* ── Verify OTP ──────────────────────────────────────────────────────── */
  const verifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp)) { toast.error('Enter the 6-digit OTP.'); return; }
    if (!verificationUserId) {
      toast.error('Registration session expired. Please register again.');
      setStep('details');
      return;
    }
    setOtpBusy(true);
    try {
      const response = await apiClient.post('/auth/verify-email', {
        userId: verificationUserId,
        otp: otp.trim(),
      });
      const { accessToken, user } = response.data;
      clearPendingSchoolRegistrationStorage();
      clearRegistrationDraftStorage();
      setEditingVerificationUserId('');
      setVerificationUserId('');
      login(accessToken, user);
      toast.success('Email verified! Continue to payment and school approval.');
      navigate('/onboarding', { replace: true, state: { loginId: user?.loginId || form.adminEmail, email: form.adminEmail, password: form.adminPassword, schoolSlug: user?.schoolSlug || form.schoolSlug } });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Invalid or expired OTP. Use the latest code or resend.');
    } finally {
      setOtpBusy(false);
    }
  };

  /* ── Resend OTP ──────────────────────────────────────────────────────── */
  const resendOtp = async () => {
    if (!verificationUserId || cooldown > 0 || resendBusy) return;
    setResendBusy(true);
    try {
      const response = await apiClient.post('/auth/resend-otp', { userId: verificationUserId });
      const session = serializePendingSchoolRegistration(verificationUserId, form);
      sessionStorage.setItem(PENDING_SCHOOL_REGISTRATION_KEY, session);
      sessionStorage.setItem(LEGACY_PENDING_SCHOOL_REGISTRATION_KEY, session);
      setCooldown(45);
      setOtp('');
      toast.success(response.data?.message || 'A new OTP has been sent.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Unable to resend OTP.');
    } finally {
      setResendBusy(false);
    }
  };

  /* ── Return to editable details / reset form ─────────────────────────── */
  const handleBackToEdit = () => {
    clearPendingSchoolRegistrationStorage();
    if (verificationUserId) setEditingVerificationUserId(verificationUserId);
    setVerificationUserId('');
    setOtp('');
    setCooldown(0);
    setStep('details');
    if (location.hash === OTP_HASH) {
      navigate(`${location.pathname}${location.search}`, { replace: true });
    }
  };

  const handleResetForm = () => {
    clearPendingSchoolRegistrationStorage();
    clearRegistrationDraftStorage();
    setEditingVerificationUserId('');
    setVerificationUserId('');
    setOtp('');
    setCooldown(0);
    setForm(initial);
    setStep('details');
    if (location.hash === OTP_HASH) {
      navigate(`${location.pathname}${location.search}`, { replace: true });
    }
    toast.success('Registration form cleared.');
  };

  /* ══════════════════════════════════════════════════════════════════════
     Render
  ══════════════════════════════════════════════════════════════════════ */
  return (
    <div className="school-registration-page relative isolate min-h-screen w-full overflow-x-clip text-slate-900 dark:text-white">
      <div className="school-reg-shell relative mx-auto w-full max-w-[1540px]">
        <section className="school-reg-hero relative overflow-hidden px-5 pb-10 sm:px-8 lg:px-12 lg:pb-16">
          <div className="school-reg-hero-visual absolute inset-x-0 top-0 -z-10 h-[560px]" />
          <header className="school-reg-header relative z-20 flex items-center justify-between py-4 sm:py-5">
            <Link to="/" className="flex items-center gap-3.5">
              <span className="schoolos-brand-mark grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-white shadow-lg shadow-blue-500/25"><Sparkles size={21} /></span>
              <span className="leading-none">
                <span className="block text-[24px] font-black tracking-[-.04em] text-[#102b73] dark:text-white sm:text-[28px]">School<span className="text-blue-600">OS</span></span>
                <span className="mt-1 block text-[9px] font-black uppercase tracking-[.34em] text-slate-500 dark:text-slate-400">School ERP</span>
              </span>
            </Link>
            <div className="flex items-center gap-2.5">
              <ThemeToggle />
              <Link to="/school-login" className="inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/85 px-5 py-2.5 text-sm font-black text-[#12347f] shadow-[0_10px_30px_rgba(30,64,175,.12)] backdrop-blur transition hover:-translate-y-0.5 hover:shadow-lg dark:border-white/10 dark:bg-white/[.08] dark:text-white">
                <LockKeyhole size={15} /> School Login
              </Link>
            </div>
          </header>

          <div className="school-reg-sky absolute inset-0 -z-20" />
          <div className="school-reg-orb school-reg-orb-one absolute -left-20 top-20 -z-10 h-72 w-72 rounded-full bg-cyan-300/25 blur-3xl" />
          <div className="school-reg-orb school-reg-orb-two absolute right-0 top-0 -z-10 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl" />

          <div className="grid items-start gap-8 pt-5 lg:grid-cols-[minmax(0,.82fr)_minmax(520px,1.18fr)] xl:gap-12 lg:pt-10">
            <div className="relative z-10 max-w-2xl pt-2 lg:pt-8">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/90 px-4 py-2 text-xs font-black text-emerald-700 shadow-sm dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300">
                <ShieldCheck size={15} /> Secure Onboarding
              </div>
              <h1 className="max-w-3xl text-[clamp(2.65rem,6vw,5.8rem)] font-black leading-[.92] tracking-[-.055em] text-[#102b73] dark:text-white">
                Launch your<br />school on <span className="schoolos-gradient-text">SchoolOS.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base font-medium leading-7 text-slate-600 dark:text-slate-300 sm:text-lg">
                Create your school workspace, verify your email, then complete payment. Your data stays private until email verification is completed.
              </p>
              <div id="features" className="mt-7 grid max-w-2xl gap-3 sm:grid-cols-2">
                {[
                  'Three simple registration steps',
                  'Secure email verification with OTP',
                  'Free public school website included',
                  'Super Admin approval after payment',
                ].map(item => (
                  <div key={item} className="flex items-start gap-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-cyan-100 text-cyan-600 dark:bg-cyan-400/15 dark:text-cyan-300"><Check size={15} strokeWidth={3} /></span>
                    <span className="pt-0.5 text-sm font-bold leading-5 text-[#203b79] dark:text-slate-200">{item}</span>
                  </div>
                ))}
              </div>
              <div id="pricing" className="mt-8 inline-flex items-center gap-4 rounded-[22px] border border-white/80 bg-white/90 px-5 py-4 shadow-[0_18px_45px_rgba(30,64,175,.13)] backdrop-blur dark:border-white/10 dark:bg-slate-900/60">
                <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-amber-300 to-yellow-500 text-white shadow-lg shadow-amber-400/25"><BadgeCheck size={22} /></div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[.18em] text-slate-500 dark:text-slate-400">Active Plan</p>
                  <p className="mt-0.5 text-base font-black text-[#12347f] dark:text-white">{selectedPlan?.name || 'Professional'} <span className="mx-2 text-slate-300">|</span><span className="text-blue-600 dark:text-cyan-300">{selectedPlan && Number(selectedPlan.price) === 0 ? 'Free' : `${selectedPlan?.currency || 'PKR'} ${Number(selectedPlan?.price || 3000).toLocaleString()}`}<span className="text-xs font-bold text-slate-400">{selectedPlan && Number(selectedPlan.price) === 0 ? ' / 1 day' : ' / month'}</span></span></p>
                </div>
              </div>
            </div>

            <div className="school-reg-workspace relative z-20 w-full lg:sticky lg:top-6">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              className="school-reg-card overflow-hidden rounded-[28px] border bg-white/95 shadow-[0_30px_80px_rgba(30,64,175,.16)] backdrop-blur-xl dark:bg-slate-950/90"
            >
              <div className="school-reg-card-header flex items-center justify-between border-b px-5 py-5 sm:px-8">
                <div className="flex items-center gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-cyan-500 via-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-600/25"><Building2 size={22} /></div>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[.2em] text-cyan-600 dark:text-cyan-400">
                      {step === 'details' ? 'Create Workspace' : 'Verify Email'}
                    </p>
                    <h2 className="mt-0.5 text-xl font-black text-[#102b73] dark:text-white sm:text-2xl">
                      {step === 'details'
                        ? 'Start your SchoolOS journey in just a few steps.'
                        : 'Confirm your email address to continue.'}
                    </h2>
                  </div>
                </div>
                {step === 'details' && (Boolean(editingVerificationUserId || form.schoolName || form.adminEmail || form.address)) && (
                  <button
                    type="button"
                    onClick={handleResetForm}
                    className="shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 dark:border-white/10 dark:bg-white/[.06] dark:text-slate-300 dark:hover:bg-white/[.12]"
                  >
                    Reset form
                  </button>
                )}
              </div>
              <div className="school-reg-card-body px-5 py-5 sm:px-8 sm:py-7">
                <SchoolOnboardingStepper currentStep={step === 'details' ? 1 : 2} />
                <AnimatePresence mode="wait">
                  {step === 'details' ? (
                    <motion.div
                      key="step-details"
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 12 }}
                      transition={{ duration: 0.22, ease: 'easeOut' }}
                    >
                      <DetailsForm
                        form={form}
                        update={update}
                        selectedPlan={selectedPlan}
                        saving={saving}
                        logoBusy={logoBusy}
                        showPassword={showPassword}
                        passwordHint={passwordHint}
                        onLogoChange={handleLogo}
                        onTogglePassword={() => setShowPassword(v => !v)}
                        onSubmit={submitRegistration}
                      />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="step-otp"
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -12 }}
                      transition={{ duration: 0.22, ease: 'easeOut' }}
                    >
                      <OtpForm email={form.adminEmail} schoolSlug={form.schoolSlug} otp={otp} otpBusy={otpBusy} resendBusy={resendBusy} cooldown={cooldown} onOtpChange={setOtp} onSubmit={verifyOtp} onResend={resendOtp} onBack={handleBackToEdit} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
            </div>
          </div>
        </section>

        <footer id="about" className="school-reg-footer relative z-10 flex flex-col gap-4 px-5 py-7 text-white sm:flex-row sm:items-center sm:justify-between sm:px-10">
          <Link to="/" className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/10 text-cyan-200"><Sparkles size={20} /></span>
            <span><span className="block text-lg font-black">School<span className="text-cyan-300">OS</span></span><span className="block text-[9px] font-bold uppercase tracking-[.25em] text-white/60">School ERP</span></span>
          </Link>
          <div className="text-sm font-bold text-white/80">Smarter School Management <span className="hidden sm:inline">for a Better Tomorrow.</span></div>
          <div className="flex items-center gap-2">
            <a href="#features" aria-label="Features" className="grid h-10 w-10 place-items-center rounded-full bg-white/10 transition hover:bg-white/20"><Globe2 size={17} /></a>
            <a href="#about" aria-label="About" className="grid h-10 w-10 place-items-center rounded-full bg-white/10 transition hover:bg-white/20"><ShieldCheck size={17} /></a>
            <Link to="/school-login" aria-label="School login" className="grid h-10 w-10 place-items-center rounded-full bg-white/10 transition hover:bg-white/20"><LockKeyhole size={17} /></Link>
          </div>
        </footer>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   Details Form
═══════════════════════════════════════════════════════════════════════════ */
function DetailsForm({
  form, update, selectedPlan,
  saving, logoBusy, showPassword, passwordHint,
  onLogoChange, onTogglePassword, onSubmit,
}: {
  form: FormState;
  update: (k: keyof FormState, v: string) => void;
  selectedPlan?: { name: string; price: number; currency?: string; period: string; maxStudents?: number };
  saving: boolean; logoBusy: boolean; showPassword: boolean; passwordHint: string;
  onLogoChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onTogglePassword: () => void;
  onSubmit: (e: FormEvent) => void;
}) {
  return (
    <form onSubmit={onSubmit} autoComplete="off" className="space-y-5">

      {/* Compact Plan Pill (avoids duplicate plan page feel) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-cyan-200/80 bg-cyan-50/70 px-4 py-2.5 text-xs dark:border-cyan-400/20 dark:bg-cyan-400/[.06]">
        <span className="inline-flex items-center gap-2 font-bold text-[#12347f] dark:text-slate-200">
          <BadgeCheck size={16} className="text-cyan-600 dark:text-cyan-400" />
          {selectedPlan?.name || 'Professional'} Plan
        </span>
        <span className="font-black text-blue-600 dark:text-cyan-300">
          {selectedPlan && Number(selectedPlan.price) === 0 ? 'Free' : selectedPlan ? `${selectedPlan.currency || 'PKR'} ${selectedPlan.price.toLocaleString()}` : 'PKR 3,000'}
          <span className="ml-1 font-semibold text-slate-500 dark:text-slate-400">
            {selectedPlan && Number(selectedPlan.price) === 0 ? '/ 1 day' : '/ month'}
          </span>
        </span>
      </div>

      {/* School identity */}
      <Section label="School Identity">
        <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
          <Field
            label="School name" icon={<Building2 size={15} />}
            name="school-name"
            autoComplete="organization"
            value={form.schoolName}
            onChange={v => update('schoolName', v)}
            placeholder="e.g. Umair Model School"
          />
          {/* Logo upload */}
          <label className="group cursor-pointer">
            <span className="mb-2 block text-xs font-bold text-slate-500 dark:text-slate-400">Logo</span>
            <div className="flex h-[78px] items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 transition group-hover:border-cyan-400 dark:border-white/10 dark:bg-black/20 dark:group-hover:border-cyan-400/60">
              {form.logoUrl
                ? <img src={form.logoUrl} alt="School logo" className="h-full w-full object-cover" />
                : logoBusy
                  ? <Loader2 className="animate-spin text-cyan-500" size={22} />
                  : (
                    <div className="text-center text-slate-400 dark:text-slate-500">
                      <ImagePlus className="mx-auto mb-1" size={20} />
                      <span className="text-[10px] font-bold">Any image · Auto-compressed below 20 KB</span>
                    </div>
                  )
              }
              <input type="file" accept="image/*" onChange={onLogoChange} className="hidden" />
            </div>
          </label>
        </div>

        {/* School code + institution type */}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field
            label="School short code" icon={<Building2 size={15} />}
            name="school-code"
            autoComplete="off"
            value={form.schoolCode}
            onChange={v => update('schoolCode', v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))}
            placeholder="UMS"
          />
          <SelectField
            label="Institution" value={form.schoolType}
            onChange={v => update('schoolType', v)}
            options={[['SCHOOL', 'School'], ['COLLEGE', 'College'], ['ACADEMY', 'Academy']]}
          />
        </div>
        <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
          Short code is optional. Leave it empty and SchoolOS will generate one automatically from the school name.
        </p>
      </Section>

      {/* Location */}
      <Section label="Location">
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField
            label="Province / territory" value={form.province}
            onChange={v => update('province', v)}
            options={PROVINCES.map(p => [p, p])}
          />
          <SelectField
            label="City" value={form.city}
            onChange={v => update('city', v)}
            options={form.province ? Object.keys(PAKISTAN_LOCATIONS[form.province] || {}).map(city => [city, city.replace(/_/g, ' ')]) : []}
          />
          <SelectField
            label="Tehsil" value={form.tehsil}
            onChange={v => update('tehsil', v)}
            options={form.province && form.city ? (PAKISTAN_LOCATIONS[form.province]?.[form.city] || []).map(tehsil => [tehsil, tehsil]) : []}
          />
        </div>
        <div className="mt-4">
          <Field
            label="School address" icon={<MapPin size={15} />}
            name="school-physical-address"
            autoComplete="new-password"
            suppressAutofill
            value={form.address}
            onChange={v => update('address', v)}
            placeholder="Street, area, landmark"
          />
        </div>
      </Section>

      {/* Admin account */}
      <Section label="Administrator Account">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Administrator name" icon={<UserRound size={15} />}
            name="admin-full-name"
            autoComplete="name"
            value={form.adminName}
            onChange={v => update('adminName', v)}
            placeholder="Principal / owner name"
          />
          <Field
            label="Email address" icon={<Mail size={15} />}
            type="email"
            name="admin-email"
            autoComplete="email"
            value={form.adminEmail}
            onChange={v => update('adminEmail', v)}
            placeholder="you@example.com"
          />
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field
            label="Mobile number" icon={<Phone size={15} />}
            name="admin-phone"
            autoComplete="tel"
            value={form.adminPhone}
            onChange={v => update('adminPhone', v.replace(/\D/g, '').slice(0, 11))}
            placeholder="03XXXXXXXXX"
          />
          {/* Password field */}
          <label className="block">
            <span className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
              <LockKeyhole size={15} />Password
            </span>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                name="admin-password"
                autoComplete="new-password"
                minLength={8}
                value={form.adminPassword}
                onChange={e => update('adminPassword', e.target.value)}
                placeholder="Create secure password"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-3 pr-11 text-sm text-slate-900 outline-none placeholder:text-slate-300 transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-400/10 dark:border-white/10 dark:bg-black/20 dark:text-white dark:placeholder:text-slate-600 dark:focus:border-cyan-400/50 dark:focus:ring-cyan-400/5"
              />
              <button
                type="button"
                onClick={onTogglePassword}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <span className="mt-1 block text-[11px] text-slate-400 dark:text-slate-500">{passwordHint}</span>
          </label>
        </div>
      </Section>

      {/* Submit */}
      <button
        disabled={saving || logoBusy}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 to-teal-500 px-5 font-black text-white shadow-lg shadow-cyan-500/20 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {saving
          ? <Loader2 className="animate-spin" size={18} />
          : <><span>Continue to email verification</span><ArrowRight size={18} /></>
        }
      </button>
      <p className="text-center text-[11px] leading-5 text-slate-400">
        By continuing you agree to SchoolOS onboarding terms.{' '}
        <strong className="text-slate-500 dark:text-slate-400">No school is created until OTP verification.</strong>
      </p>
    </form>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   OTP Form
═══════════════════════════════════════════════════════════════════════════ */
function OtpForm({
  email, schoolSlug, otp, otpBusy, resendBusy, cooldown,
  onOtpChange, onSubmit, onResend, onBack,
}: {
  email: string; schoolSlug: string; otp: string;
  otpBusy: boolean; resendBusy: boolean; cooldown: number;
  onOtpChange: (v: string) => void;
  onSubmit: (e: FormEvent) => void;
  onResend: () => void;
  onBack: () => void;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {/* Email info card */}
      <div className="rounded-2xl border border-cyan-100 bg-cyan-50 p-6 text-center dark:border-cyan-400/15 dark:bg-gradient-to-br dark:from-cyan-400/[.07] dark:to-indigo-400/[.05]">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-cyan-100 text-cyan-600 dark:bg-cyan-400/15 dark:text-cyan-300">
          <Mail size={25} />
        </div>
        <h3 className="mt-4 text-lg font-black text-slate-900 dark:text-white">Check your inbox</h3>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500 dark:text-slate-400">
          We sent a 6-digit code to{' '}
          <span className="font-bold text-slate-800 dark:text-slate-200">{email}</span>.
          The code expires in 30 minutes.
        </p>
        <div className="mt-4 rounded-xl border border-cyan-200 bg-white/80 px-4 py-3 text-left dark:border-cyan-400/15 dark:bg-slate-950/40">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Your SchoolOS portal</p>
          <a
            href={`https://${encodeURIComponent(schoolSlug)}.schoolos.click/login`}
            className="mt-1 inline-block break-all text-sm font-bold text-cyan-700 underline-offset-4 hover:underline dark:text-cyan-300"
          >
            {schoolSlug}.schoolos.click/login
          </a>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Your school-specific login page. Portal access is enabled after Super Admin approval.</p>
        </div>
      </div>

      {/* OTP input */}
      <div>
        <label className="mb-2 block text-xs font-black uppercase tracking-widest text-slate-400">
          Verification code
        </label>
        <input
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={otp}
          onChange={e => onOtpChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="000000"
          className="h-14 w-full rounded-2xl border border-slate-200 bg-white text-center text-3xl font-black tracking-[.45em] text-slate-900 outline-none placeholder:text-slate-200 transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-400/10 dark:border-white/10 dark:bg-black/20 dark:text-white dark:placeholder:text-slate-700 dark:focus:border-cyan-400/50 dark:focus:ring-cyan-400/5"
        />
      </div>

      {/* Verify button */}
      <button
        disabled={otpBusy || otp.length !== 6}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 to-teal-500 px-5 font-black text-white shadow-lg shadow-cyan-500/20 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {otpBusy
          ? <Loader2 className="animate-spin" size={18} />
          : <><span>Verify email &amp; continue</span><ArrowRight size={18} /></>
        }
      </button>

      {/* Actions row */}
      <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
        <button
          type="button"
          onClick={onResend}
          disabled={cooldown > 0 || resendBusy}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-40 dark:border-white/10 dark:bg-white/[.03] dark:text-slate-300 dark:hover:bg-white/[.07]"
        >
          {resendBusy ? <Loader2 className="animate-spin" size={15} /> : <RefreshCw size={15} />}
          {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
        </button>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-bold text-slate-400 transition hover:text-slate-700 dark:hover:text-slate-200"
        >
          <ChevronLeft size={15} />
          Edit registration
        </button>
      </div>

      {/* Security note */}
      <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-center text-xs leading-5 text-slate-500 dark:border-emerald-400/10 dark:bg-emerald-400/[.04] dark:text-slate-400">
        <ShieldCheck className="mx-auto mb-2 text-emerald-500 dark:text-emerald-300" size={18} />
        After verification, you will sign in and complete{' '}
        <strong className="text-slate-700 dark:text-slate-300">payment</strong>.
        Super Admin approval happens after payment verification.
      </div>
    </form>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   Shared UI primitives
═══════════════════════════════════════════════════════════════════════════ */
function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-3 text-[11px] font-black uppercase tracking-[.18em] text-slate-400">{label}</p>
      {children}
    </div>
  );
}

function Field({
  label, icon, value, onChange, placeholder, type = 'text', name, autoComplete, suppressAutofill = false,
}: {
  label: string; icon: ReactNode; value: string;
  onChange: (v: string) => void; placeholder: string; type?: string;
  name?: string; autoComplete?: string; suppressAutofill?: boolean;
}) {
  const [locked, setLocked] = useState(suppressAutofill);
  return (
    <label className="block">
      <span className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
        {icon}{label}
      </span>
      <input
        type={type}
        name={name}
        autoComplete={autoComplete}
        readOnly={locked}
        onFocus={suppressAutofill ? () => setLocked(false) : undefined}
        onBlur={suppressAutofill ? () => setLocked(true) : undefined}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none placeholder:text-slate-300 transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-400/10 dark:border-white/10 dark:bg-black/20 dark:text-white dark:placeholder:text-slate-600 dark:focus:border-cyan-400/50 dark:focus:ring-cyan-400/5"
      />
    </label>
  );
}

function SelectField({
  label, value, onChange, options,
}: {
  label: string; value: string;
  onChange: (v: string) => void; options: string[][];
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-bold text-slate-500 dark:text-slate-400">{label}</span>
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-400/10 dark:border-white/10 dark:bg-[#0b121b] dark:text-slate-200 dark:focus:border-cyan-400/50"
      >
        <option value="">Select</option>
        {options.map(([key, name]) => (
          <option key={key} value={key}>{name}</option>
        ))}
      </select>
    </label>
  );
}