import type { Metadata } from "next";
import LegalDocument, { type LegalSection } from "@/app/components/LegalDocument";

export const metadata: Metadata = {
  title: "Terms & Conditions | Axion Labs",
  description:
    "Plain-language Terms & Conditions for using axelabs.org, submitting 3D CAD work, entering modelling challenges, and using Axion Engineering Labs services.",
  alternates: {
    canonical: "/terms",
  },
};

const sections: LegalSection[] = [
  {
    id: "about-and-eligibility",
    number: "01",
    title: "About the Platform & Eligibility",
    paragraphs: [
      'axelabs.org is a community hub operated by Axion Engineering Labs ("AXE Labs", "we", "us") for CAD builders, engineers, and learners to showcase projects, compete in timed modelling challenges, join monthly design themes, and access optional 3D printing services.',
    ],
    bullets: [
      {
        lead: "Eligibility",
        text: "You must be at least 13 years old to use axelabs.org. If you are under 18, you confirm that a parent or legal guardian has reviewed these terms and consented to your use of the platform (including any challenge rewards or store orders).",
      },
      {
        lead: "Account responsibility",
        text: "Provide accurate information when creating your account, keep your login credentials confidential, and notify us at hello@axelabs.org if you suspect unauthorized access. You are responsible for activity conducted through your account.",
      },
    ],
  },
  {
    id: "intellectual-property",
    number: "02",
    title: "Your Work & Intellectual Property (You Keep Ownership)",
    bullets: [
      {
        lead: "You own your work",
        text: "Uploading a 3D model (.glb, .stl, or native CAD), rendered image, drawing, project write-up, or screen recording to axelabs.org does not transfer ownership to AXE Labs. You keep full intellectual property ownership of everything you create.",
      },
      {
        lead: "Permission to host and showcase",
        text: "By submitting work to axelabs.org, you grant AXE Labs a non-exclusive, worldwide, royalty-free license to host, store, generate previews/thumbnails of, review, and display your submission on axelabs.org and official AXE Labs community or social channels—always with attribution to you.",
      },
      {
        lead: "Gallery moderation",
        text: "Community gallery entries are reviewed by AXE Labs moderators before publication. We may decline, unpublish, or remove submissions that lack suitable renders, fall outside a monthly theme, or violate these terms.",
      },
      {
        lead: "Removing your work",
        text: "You may request removal of a submission or deletion of your account at any time by emailing hello@axelabs.org. Once removed, we will stop displaying it on axelabs.org (routine technical backups expire on their normal schedule, and past community recap posts or social highlights already published may remain unless you ask us to take them down).",
      },
      {
        lead: "Respect other members' work",
        text: "Do not download, claim, copy, redistribute, or commercially sell another member's 3D models, renders, or designs without their explicit permission.",
      },
    ],
  },
  {
    id: "original-work-and-challenges",
    number: "03",
    title: "Original Work & Modelling Challenge Rules",
    bullets: [
      {
        lead: "Submit only your own work",
        text: "Do not upload models copied from GrabCAD, Thingiverse, Printables, tutorials, AI-generated meshes presented as original CAD, or other creators and pass them off as your own entries. If a gallery build incorporates standard off-the-shelf hardware (such as bolts, bearings, or motors), credit or note it honestly.",
      },
      {
        lead: "Timed verification & integrity",
        text: "Modelling challenges are timed by our server and may require continuous screen recording, SHA-256 model commitment at submission, target-mass checks, or native CAD review to confirm originality. Editing a model after stopping the clock, spoofing recordings, bypassing integrity checks, or refusing verification will result in disqualification.",
      },
      {
        lead: "Guest vs. verified accounts",
        text: "Guest attempts are tracked through a browser cookie and may be claimed after signing in. AXE Labs may require a verified member account to appear on official standings or receive challenge rewards.",
      },
      {
        lead: "Judging & rewards",
        text: "Challenge reviews, leaderboard verifications, and judging decisions are made in good faith by the AXE Labs team and are final. Any announced rewards (such as airtime, vouchers, print credits, or community perks) are issued as described for that specific challenge, are non-transferable, and are not exchangeable for cash unless explicitly stated.",
      },
    ],
  },
  {
    id: "store-orders-and-quotes",
    number: "04",
    title: "Store Orders, Custom Prints & Quotes",
    paragraphs: [
      "When 3D printing services or store products are available on axelabs.org, pricing is stated in Nigerian Naira (NGN) and payments are processed through Paystack.",
    ],
    bullets: [
      {
        lead: "Estimates & print tolerances",
        text: "Displayed weights, dimensions, and custom print quotes are good-faith estimates based on calibrated model volume, material, and scale. Minor dimensional or surface variations inherent to additive manufacturing are normal and do not constitute defects.",
      },
      {
        lead: "Fulfillment & issues",
        text: "Production begins after payment is verified. If AXE Labs cannot fulfill your order or your print arrives materially defective or damaged, contact hello@axelabs.org with your order reference within 7 days of receipt so we can arrange a reprint or refund.",
      },
    ],
  },
  {
    id: "community-conduct",
    number: "05",
    title: "Community Conduct & Enforcement",
    paragraphs: ["When using axelabs.org, you agree not to:"],
    bullets: [
      {
        text: "Harass, threaten, impersonate, or abuse other members or AXE Labs staff.",
      },
      {
        text: "Upload malicious files, malware, spam, or content that violates Nigerian law or infringes another person's rights.",
      },
      {
        text: "Attempt to break, scrape, overload, reverse-engineer, or bypass security, moderation, or challenge anti-cheating rules on axelabs.org.",
      },
    ],
    closing:
      "We may remove content, invalidate leaderboard entries, or suspend or terminate accounts that violate these rules (without prior notice where necessary to protect the community or platform).",
  },
  {
    id: "copyright-complaints",
    number: "06",
    title: "Copyright Complaints & Takedowns",
    paragraphs: [
      "If you believe someone uploaded your design, render, or copyrighted material to axelabs.org without permission, email hello@axelabs.org with a link to the page, a brief description and proof of ownership, and your contact details. We will review complaints promptly and remove confirmed infringements.",
    ],
  },
  {
    id: "early-stage-and-liability",
    number: "07",
    title: 'Early-Stage Platform ("As Is") & Limitation of Liability',
    paragraphs: [
      'axelabs.org is an active, early-stage community platform provided "as is" and "as available." While we work hard to keep the site reliable and secure, outages, bugs, or feature changes can happen.',
      "To the fullest extent permitted by Nigerian law, AXE Labs and its team are not liable for indirect, incidental, or consequential damages, or for lost files, designs, or profits arising from your use of the platform. For any paid store order, our total liability is limited to the amount you paid for that specific order.",
    ],
    callout: {
      label: "Keep local backups",
      text: "Always maintain your own local backups of your CAD files, drawings, and renders—do not use axelabs.org as your only storage.",
    },
  },
  {
    id: "updates-and-governing-law",
    number: "08",
    title: "Updates, Governing Law & Contact",
    paragraphs: [
      "We may update these Terms & Conditions as axelabs.org grows. When we make meaningful changes, we will update the effective date at the top of this page and notify members through the site or community channels. Continuing to use axelabs.org after updated terms take effect means you agree to them.",
      "These terms are governed by the laws of the Federal Republic of Nigeria. If a concern or dispute arises, please contact us first at hello@axelabs.org so we can work toward a good-faith resolution; any unresolved dispute is subject to the jurisdiction of the courts of the Federal Republic of Nigeria.",
    ],
  },
];

export default function TermsPage() {
  return (
    <LegalDocument
      eyebrow="Legal & Community Rules"
      title="Terms & Conditions"
      subtitle="By creating an account, entering a challenge, submitting work, or placing an order on axelabs.org, you agree to these terms and our Privacy Policy. We have kept them in plain language so everyone knows where they stand."
      effectiveDate="December 21, 2026"
      currentPath="/terms"
      sections={sections}
    />
  );
}
