import type { Metadata } from "next";
import LegalDocument, { type LegalSection } from "@/app/components/LegalDocument";

export const metadata: Metadata = {
  title: "Privacy Policy | Axion Labs",
  description:
    "How Axion Engineering Labs (AXE Labs) collects, uses, stores, and protects your data on axelabs.org in line with the Nigeria Data Protection Act (NDPA) 2023.",
  alternates: {
    canonical: "/privacy",
  },
};

const sections: LegalSection[] = [
  {
    id: "information-we-collect",
    number: "01",
    title: "Information We Collect",
    paragraphs: [
      "When you browse, create an account, enter challenges, submit designs, or place orders on axelabs.org, we collect only the information needed to operate and improve the platform:",
    ],
    bullets: [
      {
        lead: "Account & profile details",
        text: "Your full name, email address, and encrypted authentication credentials when you sign up with email and password, or basic profile information (name and email address) provided by Google if you use Google sign-in. If you choose to add optional profile details in the future (such as a bio, school, discipline, or portfolio links), we collect only what you provide.",
      },
      {
        lead: "Community submissions & interactions",
        text: "3D CAD models (such as .glb and .stl files), rendered images, drawings, project titles, descriptions, software/tools tags, comments, likes, and creator display names you share in the monthly gallery or challenges.",
      },
      {
        lead: "Challenge verification data",
        text: "When you attempt a timed modelling challenge (signed in or as a guest), we record your display name, server-side start and submission timestamps, committed model SHA-256 hashes, calculated model mass, automated integrity flags, and screen recordings (uploaded in video chunks) used to confirm originality.",
      },
      {
        lead: "Store orders & custom quotes",
        text: "If you order a 3D print or request a custom quote through the Axion Store, we collect your order specifications (product, material, color, scale, quantity, and modification notes) and payment reference status. Card and bank details are handled directly by Paystack—AXE Labs never sees or stores your full payment credentials.",
      },
      {
        lead: "Cookies, local storage & technical logs",
        text: "Standard server and security logs (such as IP address, browser/device type, and request timestamps), essential authentication session cookies, a signed httpOnly guest cookie (axion_guest) to track guest challenge attempts, and browser local storage (axion-theme) to remember your light or dark theme.",
      },
      {
        lead: "Site analytics",
        text: "We use Google Tag Manager and connected analytics tools to measure aggregated page views, traffic sources, device types, and feature usage so we can understand what members actually use and improve axelabs.org.",
      },
    ],
    callout: {
      label: "Screen recording tip",
      text: "Before starting a timed modelling challenge, please close private messages, passwords, banking tabs, or other confidential windows so they are not captured in your verification recording.",
    },
  },
  {
    id: "how-we-use-information",
    number: "02",
    title: "How We Use Your Information",
    paragraphs: [
      "Under the Nigeria Data Protection Act (NDPA) 2023, we process your personal data based on contract performance (delivering the platform), your consent (optional analytics and community updates), legitimate interests (security, moderation, and fair competition), and legal obligations (transaction record-keeping). We use your data to:",
    ],
    bullets: [
      {
        text: "Create, verify, and manage your member account, including email verification codes and Google sign-in.",
      },
      {
        text: "Host, moderate, and display your gallery projects, comments, creator profile, and challenge leaderboard entries with attribution to you.",
      },
      {
        text: "Time and verify challenge submissions, including reviewing uploaded screen recordings, file hashes, and mass tolerances for originality.",
      },
      {
        text: "Process store orders, custom print quote requests, and payment verification via Paystack.",
      },
      {
        text: "Send essential account and transactional notifications (verification codes, submission review outcomes, and order updates) as well as community updates you opt into.",
      },
      {
        text: "Prevent spam, cheating, unauthorized access, and abuse, and analyze aggregated site usage to improve reliability and features.",
      },
    ],
    callout: {
      label: "No data selling",
      text: "We do not sell, rent, or trade your personal data to advertisers, data brokers, or any third party.",
    },
  },
  {
    id: "public-vs-private",
    number: "03",
    title: "What Is Public vs. Private",
    bullets: [
      {
        lead: "Public",
        text: "Your display name, public creator profile, published gallery entries (renders, 3D models, titles, descriptions, tools, and tags), public gallery comments, and verified challenge leaderboard rankings and times can be viewed by other members and visitors.",
      },
      {
        lead: "Private",
        text: "Your email address, login credentials, verification codes, store order and quote records, integrity flags, and challenge verification screen recordings (unless you explicitly choose to share a timelapse publicly) are kept private and accessible only to authorized AXE Labs administrators when needed to run the platform or review submissions.",
      },
    ],
  },
  {
    id: "storage-and-providers",
    number: "04",
    title: "Where Your Data Is Stored & Service Providers",
    paragraphs: [
      "We rely on established third-party infrastructure providers to run axelabs.org securely, including cloud application hosting, managed PostgreSQL and authentication (Neon), object file storage (Cloudflare R2), transactional email delivery (Amazon SES), payment processing (Paystack), Google OAuth sign-in, and Google Tag Manager for site analytics.",
      "These providers process your data only as necessary to deliver their services on our behalf. Because several cloud providers operate infrastructure outside Nigeria, your data may be processed internationally using appropriate contractual and technical safeguards consistent with the NDPA 2023.",
    ],
  },
  {
    id: "retention-and-rights",
    number: "05",
    title: "Data Retention, Your Rights & Deleting Your Data",
    paragraphs: [
      "We keep your account information and uploads while your account remains active or as needed to operate the platform. Challenge verification recordings are retained only as long as reasonably required for judging, dispute resolution, and anti-cheating audits. If you place a paid store order, transaction and order records may be retained for the period required by Nigerian tax, accounting, and fraud-prevention laws.",
      "In line with the Nigeria Data Protection Act (NDPA) 2023, you have the right to:",
    ],
    bullets: [
      {
        lead: "Access your data",
        text: "Ask what personal data we hold about you and request a copy.",
      },
      {
        lead: "Correct inaccuracies",
        text: "Update your display name directly in Account Settings, or contact us to correct other inaccurate account information.",
      },
      {
        lead: "Request deletion",
        text: "Ask us to delete your account and your uploaded files at any time (subject to financial or legal records we must retain, in which case personal details are minimized or anonymized where possible). Self-service account deletion is currently disabled while order-retention workflows are finalized, so all deletion requests are handled directly by our team.",
      },
      {
        lead: "Withdraw consent or object",
        text: "Opt out of optional community announcements, restrict non-essential processing, or manage/block analytics cookies through your browser settings.",
      },
      {
        lead: "Lodge a complaint",
        text: "If you believe your privacy rights have not been respected after contacting us, you may file a complaint with the Nigeria Data Protection Commission (NDPC).",
      },
    ],
    closing:
      "To request account deletion, data access, or corrections—or to ask any privacy question—email hello@axelabs.org from the email address linked to your account. We will verify and process requests within 14 days.",
  },
  {
    id: "childrens-privacy",
    number: "06",
    title: "Children's Privacy",
    paragraphs: [
      "axelabs.org is intended for builders, students, and engineers aged 13 and older. If you are under 18, please use the platform with the permission and guidance of a parent or legal guardian, especially before entering rewarded challenges or placing store orders.",
      "We do not knowingly collect personal data from children under 13. If you believe a child under 13 has submitted personal data to axelabs.org, email hello@axelabs.org and we will promptly remove it.",
    ],
  },
  {
    id: "policy-updates",
    number: "07",
    title: "Updates to This Policy",
    paragraphs: [
      "Because AXE Labs is actively growing, we may update this Privacy Policy as we introduce new features or as legal requirements evolve. When we make meaningful updates, we will revise the effective date at the top of this page and notify members through the site or official community channels.",
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalDocument
      eyebrow="Legal & Privacy"
      title="Privacy Policy"
      subtitle='Axion Engineering Labs ("AXE Labs", "we", "us") runs axelabs.org as a community platform for 3D CAD, engineering design, timed modelling challenges, monthly galleries, and collaborative building. This policy explains what data we collect, how we use it, and the control you have over it.'
      effectiveDate="December 21, 2026"
      currentPath="/privacy"
      sections={sections}
    />
  );
}
