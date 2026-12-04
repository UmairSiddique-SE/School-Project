import {
  UserPlus,
  ClipboardCheck,
  Receipt,
  GraduationCap,
  Users,
  CalendarClock,
  BookOpen,
  Megaphone,
  Bus,
  Library,
  BarChart3,
  Globe2,
} from "lucide-react";

export interface ToolkitModule {
  id: string;
  tag: string;
  name: string;
  description: string;
  icon: typeof UserPlus;
  tone: string;
  bgTone: string;
}

export interface TourTab {
  id: string;
  label: string;
  kicker: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  bullets: string[];
  metrics: [string, string][];
  completion: number;
  statusTag: string;
}

export interface Persona {
  id: string;
  label: string;
  kicker: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  points: string[];
  stat: { value: string; label: string };
}

export interface CampusItem {
  name: string;
  city: string;
  curriculum: string;
  strength: string;
  initial: string;
  gradient: string;
}

export interface TestimonialItem {
  quote: string;
  name: string;
  role: string;
  institution: string;
  avatar: string;
  badge: string;
}

export interface FAQItem {
  question: string;
  answer: string;
}

export const HERO_STATS = [
  { value: "128+", label: "Schools running daily on SchoolOS" },
  { value: "92,400", label: "Student records actively managed" },
  { value: "Rs 2.4B", label: "Fees processed through vouchers" },
  { value: "99.94%", label: "Platform uptime last 12 months" },
];

export const TRUST_ITEMS = [
  "Cambridge & O/A Levels",
  "IB-aligned grading",
  "Matric / FSc boards",
  "Multi-campus groups",
  "Offline-tolerant marking",
  "OTP-secured logins",
  "Unlimited staff seats",
  "Data export anytime",
];

export const TOOLKIT_MODULES: ToolkitModule[] = [
  {
    id: "admissions",
    tag: "Enrollment",
    name: "Admissions Pipeline",
    description:
      "Enquiry to enrolled in one flow — application forms, document checks, roll numbers and section placement, handled automatically.",
    icon: UserPlus,
    tone: "text-cyan-400",
    bgTone: "bg-cyan-500/10",
  },
  {
    id: "attendance",
    tag: "Daily Ops",
    name: "Roll Call & Attendance",
    description:
      "Mark a full section in seconds from a phone. Parents get absence alerts before the first period is over.",
    icon: ClipboardCheck,
    tone: "text-emerald-400",
    bgTone: "bg-emerald-500/10",
  },
  {
    id: "fees",
    tag: "Finance",
    name: "Fee Vouchers & Ledger",
    description:
      "Generate month-wise vouchers for every class at once, track dues, and reconcile bank deposits without a spreadsheet.",
    icon: Receipt,
    tone: "text-violet-400",
    bgTone: "bg-violet-500/10",
  },
  {
    id: "exams",
    tag: "Academics",
    name: "Exams & Report Cards",
    description:
      "Configure terms, weightages and grading scales, then publish branded result cards with a single click.",
    icon: GraduationCap,
    tone: "text-amber-400",
    bgTone: "bg-amber-500/10",
  },
  {
    id: "staff",
    tag: "HR & Faculty",
    name: "Staff Records & Leave",
    description:
      "Faculty profiles, subject loads, attendance, leave requests and payroll summaries in one tidy register.",
    icon: Users,
    tone: "text-blue-400",
    bgTone: "bg-blue-500/10",
  },
  {
    id: "timetable",
    tag: "Scheduling",
    name: "Clash-Free Timetables",
    description:
      "Build period grids across sections, labs and campuses with instant conflict detection for teachers and rooms.",
    icon: CalendarClock,
    tone: "text-indigo-400",
    bgTone: "bg-indigo-500/10",
  },
  {
    id: "homework",
    tag: "Learning",
    name: "Homework & Classwork",
    description:
      "Assign tasks per section, attach resources and track submissions — students see everything on their own portal.",
    icon: BookOpen,
    tone: "text-teal-400",
    bgTone: "bg-teal-500/10",
  },
  {
    id: "notices",
    tag: "Communication",
    name: "Notices & Alerts",
    description:
      "Send a circular to one class, one campus or the whole school — delivered to the portal and the parent app.",
    icon: Megaphone,
    tone: "text-rose-400",
    bgTone: "bg-rose-500/10",
  },
  {
    id: "transport",
    tag: "Campus",
    name: "Transport & Routes",
    description:
      "Route planning, stop assignments, driver records and transport fees linked to each student profile.",
    icon: Bus,
    tone: "text-sky-400",
    bgTone: "bg-sky-500/10",
  },
  {
    id: "library",
    tag: "Resources",
    name: "Library Circulation",
    description:
      "Catalogue books, issue and return with a scan, and send automatic overdue nudges to guardians.",
    icon: Library,
    tone: "text-purple-400",
    bgTone: "bg-purple-500/10",
  },
  {
    id: "reports",
    tag: "Analytics",
    name: "Reports & Exports",
    description:
      "Attendance trends, fee recovery, exam cohorts and audit trails — downloadable as PDF or Excel whenever you need.",
    icon: BarChart3,
    tone: "text-emerald-400",
    bgTone: "bg-emerald-500/10",
  },
  {
    id: "multicampus",
    tag: "Cloud",
    name: "Multi-Campus Control",
    description:
      "Run several branches under one group account, with separate permissions, branding and reporting for each campus.",
    icon: Globe2,
    tone: "text-cyan-400",
    bgTone: "bg-cyan-500/10",
  },
];

export const TOUR_TABS: TourTab[] = [
  {
    id: "admissions",
    label: "Admissions",
    kicker: "Enrollment, without the queue",
    title: "Every admission, document and guardian link in one searchable record.",
    description:
      "Stop re-typing the same form into three registers. SchoolOS captures the application once, verifies the documents, assigns the roll number and opens the student portal — all in a single pass.",
    image: "images/admin-office.jpg",
    imageAlt: "School administrators reviewing admissions and reports on a laptop in a modern office",
    bullets: [
      "Online admission form with document upload",
      "Sibling linking so one guardian sees every child",
      "Section placement and roll numbers generated for you",
    ],
    metrics: [
      ["Applications open", "312"],
      ["Verified this week", "86"],
      ["Avg. processing", "1.4 days"],
      ["Waiting on docs", "9"],
    ],
    completion: 92,
    statusTag: "Admissions synced",
  },
  {
    id: "attendance",
    label: "Attendance",
    kicker: "The morning register, solved",
    title: "Mark the whole class in under 20 seconds — even on weak Wi-Fi.",
    description:
      "Teachers tap through a section grid on any phone. Absences notify parents instantly, and monthly percentages calculate themselves instead of being added up at the end of term.",
    image: "images/classroom-tech.jpg",
    imageAlt: "Teacher and students using tablets and laptops in a bright modern classroom",
    bullets: [
      "Offline queue saves marks and syncs when the network returns",
      "Automatic absence alerts to guardians",
      "Per-student monthly and term attendance percentages",
    ],
    metrics: [
      ["Present today", "94.8%"],
      ["Sections marked", "36 / 36"],
      ["Guardian alerts", "24"],
      ["Time to mark", "18 sec"],
    ],
    completion: 100,
    statusTag: "All sections marked",
  },
  {
    id: "fees",
    label: "Fees & Finance",
    kicker: "From voucher to reconciled",
    title: "Issue a month of fee vouchers in one run, and see exactly what is still due.",
    description:
      "Define the fee structure once and let the ledger do the rest — instalments, concessions, transport charges, sibling discounts and bank reconciliations, all in your own currency.",
    image: "images/global-campus.jpg",
    imageAlt: "Aerial view of a modern school campus at dusk representing connected finance across campuses",
    bullets: [
      "Bulk voucher generation by class, section or campus",
      "Concessions, scholarships and late-fee rules",
      "Bank deposits matched against vouchers automatically",
    ],
    metrics: [
      ["Recovery rate", "96.2%"],
      ["Vouchers issued", "1,248"],
      ["Reconciled today", "$18,450"],
      ["Overdue follow-ups", "34"],
    ],
    completion: 96,
    statusTag: "Ledger balanced",
  },
  {
    id: "results",
    label: "Exams & Portals",
    kicker: "Results day minus the panic",
    title: "Enter marks once and publish report cards parents can actually read.",
    description:
      "Set up terms, subjects, weightages and remarks on day one. When marks are entered, grades, positions and branded result cards are ready — and appear instantly in the parent and student portals.",
    image: "images/graduation.jpg",
    imageAlt: "Graduating students celebrating at dusk after published results",
    bullets: [
      "Supports percentage, GPA, Cambridge and IB-style scales",
      "Merit lists, positions and subject-wise analytics",
      "Live portals for admins, teachers, parents and students",
    ],
    metrics: [
      ["Results published", "100%"],
      ["Honour roll", "214"],
      ["Parent logins", "1,890"],
      ["Portal uptime", "99.98%"],
    ],
    completion: 98,
    statusTag: "Term results live",
  },
];

export const PERSONAS: Persona[] = [
  {
    id: "leadership",
    label: "Principals & Owners",
    kicker: "Total clarity",
    title: "See the real state of your school before the first bell rings.",
    description:
      "Fee recovery, today's attendance anomalies, staff on leave and admission momentum — on one screen instead of five WhatsApp threads and a stack of registers.",
    image: "images/admin-office.jpg",
    imageAlt: "School leadership reviewing live performance data in an office",
    points: [
      "Live dashboard across one or many campuses",
      "Role-based access with a full audit trail",
      "Board-ready exports in PDF and Excel",
    ],
    stat: { value: "6.5 hrs", label: "saved per week on reporting" },
  },
  {
    id: "teachers",
    label: "Teachers & Faculty",
    kicker: "Less admin, more teaching",
    title: "The tools you actually use on a school day — and nothing you don't.",
    description:
      "Roll call, homework, marks and class remarks live in one clean interface built for a phone held in one hand between periods.",
    image: "images/classroom-tech.jpg",
    imageAlt: "Teacher guiding students working on tablets in class",
    points: [
      "One-screen attendance and homework posting",
      "Gradebooks that calculate themselves",
      "Timetable and substitute alerts built in",
    ],
    stat: { value: "18 sec", label: "average time to mark a class" },
  },
  {
    id: "families",
    label: "Parents & Students",
    kicker: "Connected at last",
    title: "One app for fees, attendance, homework and results — for every child.",
    description:
      "Guardians stop calling the office for a fee receipt or a result card. Everything is in their portal, on their phone, updated the moment the school records it.",
    image: "images/parent-app.jpg",
    imageAlt: "Parent and child checking the school portal together on a tablet at home",
    points: [
      "Instant fee vouchers, receipts and due reminders",
      "Attendance, homework and exam alerts in real time",
      "Separate logins for each child in the family",
    ],
    stat: { value: "1,890+", label: "daily parent portal logins" },
  },
];

export const CAMPUSES: CampusItem[] = [
  {
    name: "Beaconhouse Grammar",
    city: "Lahore, Pakistan",
    curriculum: "O & A Levels",
    strength: "1,420 students",
    initial: "B",
    gradient: "from-cyan-400 to-blue-600",
  },
  {
    name: "Meridian Oak International",
    city: "Geneva, Switzerland",
    curriculum: "IB Continuum",
    strength: "860 students",
    initial: "M",
    gradient: "from-violet-400 to-indigo-600",
  },
  {
    name: "Crescent Valley College",
    city: "Islamabad, Pakistan",
    curriculum: "Matric & FSc",
    strength: "2,150 students",
    initial: "C",
    gradient: "from-emerald-400 to-teal-600",
  },
  {
    name: "Nordic Crest Preparatory",
    city: "London, United Kingdom",
    curriculum: "British National",
    strength: "640 students",
    initial: "N",
    gradient: "from-amber-400 to-orange-500",
  },
  {
    name: "Horizon Harbor School",
    city: "Singapore",
    curriculum: "IB & STEM",
    strength: "1,110 students",
    initial: "H",
    gradient: "from-sky-400 to-indigo-500",
  },
  {
    name: "Al-Noor Modern Campus",
    city: "Dubai, UAE",
    curriculum: "IGCSE & IB",
    strength: "1,780 students",
    initial: "A",
    gradient: "from-rose-400 to-purple-600",
  },
];

export const TESTIMONIALS: TestimonialItem[] = [
  {
    quote:
      "Our fee section used to take the whole first week of every month. Vouchers, dues lists, receipts, bank matching — all manual. Now it is one workflow, and the recovery rate went up because parents see their dues instantly.",
    name: "Dr. Tariq Mahmood",
    role: "Principal",
    institution: "Beaconhouse Grammar, Lahore",
    avatar:
      "https://images.pexels.com/photos/15019490/pexels-photo-15019490.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
    badge: "96% fee recovery",
  },
  {
    quote:
      "We moved three campuses onto SchoolOS in under a week. The part that surprised our teachers most was attendance — marking a class on a phone between periods is genuinely faster than calling the roll.",
    name: "Claire Beaumont",
    role: "Director of Operations",
    institution: "Meridian Oak International, Geneva",
    avatar:
      "https://images.pexels.com/photos/7752808/pexels-photo-7752808.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
    badge: "3 campuses live",
  },
  {
    quote:
      "Parents stopped calling the office for result cards and receipts. Everything is in the app, and our front desk finally handles real questions instead of printing duplicates all day.",
    name: "Sana Al-Mansoor",
    role: "Academic Coordinator",
    institution: "Al-Noor Modern Campus, Dubai",
    avatar:
      "https://images.pexels.com/photos/7752815/pexels-photo-7752815.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
    badge: "1,780 students",
  },
];

export const PRICING_FEATURES = [
  "Admissions, students, staff & class records",
  "Attendance with guardian absence alerts",
  "Fee vouchers, dues, concessions & ledger",
  "Exams, grading scales & branded report cards",
  "Timetable, homework, notices & transport",
  "Admin, teacher, parent & student portals",
  "Public school website with admission form",
  "Unlimited user seats — no per-student billing",
  "PDF / Excel exports and audit logs",
  "Guided onboarding, email & chat support",
];

export const FAQS: FAQItem[] = [
  {
    question: "How long does it take to get our school live on SchoolOS?",
    answer:
      "Most schools are running within a week. After a short verification call we set up your workspace, you fill our Excel templates for students, classes and fee structures, and our onboarding team checks the data with you before go-live. No hardware or installation is needed — it runs in the browser.",
  },
  {
    question: "Does it work for Cambridge, IB, Matric and other grading systems?",
    answer:
      "Yes. Grading is configurable per exam term: percentage marks, GPA, Cambridge letter grades, IB-style points or a custom scale. Report cards use your school's branding, subject names and remarks, so results match how your board actually works.",
  },
  {
    question: "What happens to our data if we decide to leave?",
    answer:
      "Your data is yours. Students, staff, fee ledgers and exam records can be exported to Excel or PDF at any time, and a full export is provided if you close your account. We never lock your records behind a paywall.",
  },
  {
    question: "Can parents with several children use one login?",
    answer:
      "Yes. One guardian account can be linked to multiple children — even across different campuses or branches — and switching between them takes a single tap inside the parent portal.",
  },
  {
    question: "Is our school's data visible to any other school?",
    answer:
      "Never. Each school runs in an isolated workspace with role-based permissions, encrypted sessions and OTP-verified logins. Administrators, teachers, parents and students each see only what their role allows.",
  },
  {
    question: "What does support look like after we start?",
    answer:
      "Every plan includes guided onboarding plus email and chat support during working hours. School owners and administrators also get priority response for urgent issues such as result publishing or fee runs.",
  },
];
