#!/usr/bin/env python3
"""
Axion Engineering Labs (AXE Labs) — Legal Pages Installer

Installs the reviewed & tightened Privacy Policy (/privacy) and
Terms & Conditions (/terms) pages into the kingSani/axion_labs Next.js repo,
and optionally wires up links in Footer.tsx, AuthForm.tsx, and sitemap.ts.

Usage:
    python3 install_legal_pages.py                    # Run from inside the axion_labs repo root
    python3 install_legal_pages.py --repo-dir /path   # Point to a specific repo directory
    python3 install_legal_pages.py --dry-run          # Preview changes without modifying files
    python3 install_legal_pages.py --pages-only       # Only write the new page/component files
    python3 install_legal_pages.py --force            # Overwrite existing legal page files
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

EFFECTIVE_DATE = "December 21, 2026"

# ---------------------------------------------------------------------------
# Generated Files
# ---------------------------------------------------------------------------

LEGAL_DOCUMENT_COMPONENT = '''import Link from "next/link";
import { Suspense } from "react";
import Headers from "./Headers";
import Footer from "./Footer";

export type LegalBullet = {
  lead?: string;
  text: string;
};

export type LegalSection = {
  id: string;
  number: string;
  title: string;
  paragraphs?: string[];
  bullets?: LegalBullet[];
  closing?: string;
  callout?: {
    label: string;
    text: string;
  };
};

type LegalDocumentProps = {
  eyebrow: string;
  title: string;
  subtitle: string;
  effectiveDate: string;
  currentPath: "/privacy" | "/terms";
  sections: LegalSection[];
};

const tabs: { href: "/privacy" | "/terms"; label: string }[] = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms & Conditions" },
];

export default function LegalDocument({
  eyebrow,
  title,
  subtitle,
  effectiveDate,
  currentPath,
  sections,
}: LegalDocumentProps) {
  const sibling =
    currentPath === "/privacy"
      ? { href: "/terms", label: "Read Terms & Conditions" }
      : { href: "/privacy", label: "Read Privacy Policy" };

  return (
    <main className="flex min-h-screen flex-col bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Suspense fallback={null}>
        <Headers />
      </Suspense>

      <div className="mx-auto w-full max-w-7xl flex-1 px-6 pb-20 pt-8">
        {/* Hero / Header */}
        <header className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">
            {eyebrow}
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base sm:leading-7 dark:text-slate-400">
            {subtitle}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center rounded-full bg-white px-3.5 py-1.5 shadow-sm dark:bg-slate-900">
              Effective: {effectiveDate}
            </span>
            <span className="inline-flex items-center rounded-full bg-white px-3.5 py-1.5 shadow-sm dark:bg-slate-900">
              Website:{" "}
              <a
                href="https://axelabs.org"
                className="ml-1 font-semibold text-orange-600 hover:underline dark:text-orange-400"
              >
                axelabs.org
              </a>
            </span>
            <span className="inline-flex items-center rounded-full bg-white px-3.5 py-1.5 shadow-sm dark:bg-slate-900">
              Contact:{" "}
              <a
                href="mailto:hello@axelabs.org"
                className="ml-1 font-semibold text-orange-600 hover:underline dark:text-orange-400"
              >
                hello@axelabs.org
              </a>
            </span>
          </div>

          {/* Switcher between Privacy & Terms */}
          <nav
            aria-label="Legal documents"
            className="mt-6 inline-flex rounded-full bg-white p-1 shadow-sm dark:bg-slate-900"
          >
            {tabs.map((tab) => {
              const active = tab.href === currentPath;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={
                    active
                      ? "rounded-full bg-orange-500 px-4 py-2 text-xs font-semibold text-white transition"
                      : "rounded-full px-4 py-2 text-xs font-semibold text-slate-600 transition hover:text-orange-500 dark:text-slate-300 dark:hover:text-orange-400"
                  }
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>
        </header>

        {/* Body Layout */}
        <div className="mt-10 grid gap-8 lg:grid-cols-[260px_1fr] lg:items-start">
          {/* Table of Contents */}
          <aside className="rounded-3xl bg-white p-5 shadow-sm lg:sticky lg:top-8 dark:bg-slate-900">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
              On this page
            </p>
            <ol className="mt-4 space-y-2 text-sm">
              {sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="group flex items-start gap-2.5 rounded-xl px-2 py-1.5 text-slate-600 transition hover:bg-slate-50 hover:text-orange-600 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-orange-400"
                  >
                    <span className="mt-0.5 font-mono text-xs font-bold text-orange-500">
                      {section.number}
                    </span>
                    <span className="leading-5">{section.title}</span>
                  </a>
                </li>
              ))}
            </ol>

            <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
              <Link
                href={sibling.href}
                className="inline-flex items-center text-xs font-semibold text-orange-600 transition hover:text-orange-500 dark:text-orange-400"
              >
                {sibling.label} &rarr;
              </Link>
            </div>
          </aside>

          {/* Document Sections */}
          <article className="space-y-6">
            <div className="divide-y divide-slate-100 rounded-3xl bg-white px-6 py-4 shadow-sm sm:px-10 sm:py-6 dark:divide-slate-800 dark:bg-slate-900">
              {sections.map((section) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-8 py-6 first:pt-2 last:pb-2"
                >
                  <div className="flex items-baseline gap-3">
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-orange-500/10 font-mono text-xs font-bold text-orange-600 dark:text-orange-400">
                      {section.number}
                    </span>
                    <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
                      {section.title}
                    </h2>
                  </div>

                  {section.paragraphs?.map((paragraph, idx) => (
                    <p
                      key={idx}
                      className="mt-3 text-sm leading-6 text-slate-600 sm:text-[15px] sm:leading-7 dark:text-slate-300"
                    >
                      {paragraph}
                    </p>
                  ))}

                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="mt-4 space-y-2.5 text-sm leading-6 text-slate-600 sm:text-[15px] sm:leading-7 dark:text-slate-300">
                      {section.bullets.map((bullet, idx) => (
                        <li key={idx} className="flex items-start gap-3">
                          <span
                            aria-hidden="true"
                            className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500"
                          />
                          <span>
                            {bullet.lead && (
                              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                                {bullet.lead}:{" "}
                              </strong>
                            )}
                            {bullet.text}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {section.callout && (
                    <div className="mt-5 rounded-2xl border border-orange-200/80 bg-orange-50/70 px-4 py-3.5 text-sm leading-6 text-slate-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-slate-200">
                      <span className="font-semibold text-orange-700 dark:text-orange-400">
                        {section.callout.label}:{" "}
                      </span>
                      {section.callout.text}
                    </div>
                  )}

                  {section.closing && (
                    <p className="mt-4 text-sm leading-6 text-slate-600 sm:text-[15px] sm:leading-7 dark:text-slate-300">
                      {section.closing}
                    </p>
                  )}
                </section>
              ))}
            </div>

            {/* Bottom Contact Card */}
            <div className="flex flex-col justify-between gap-4 rounded-3xl bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:p-8 dark:bg-slate-900">
              <div>
                <h2 className="text-base font-semibold tracking-tight">
                  Questions, deletion requests, or takedown notices?
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Reach the Axion Engineering Labs team directly at{" "}
                  <a
                    href="mailto:hello@axelabs.org"
                    className="font-semibold text-orange-600 hover:underline dark:text-orange-400"
                  >
                    hello@axelabs.org
                  </a>
                  .
                </p>
              </div>
              <a
                href="mailto:hello@axelabs.org"
                className="inline-flex shrink-0 items-center justify-center rounded-full bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                Contact AXE Labs
              </a>
            </div>
          </article>
        </div>
      </div>

      <Footer />
    </main>
  );
}
'''

PRIVACY_PAGE = r'''import type { Metadata } from "next";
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
      effectiveDate="__EFFECTIVE_DATE__"
      currentPath="/privacy"
      sections={sections}
    />
  );
}
'''.replace("__EFFECTIVE_DATE__", EFFECTIVE_DATE)

TERMS_PAGE = r'''import type { Metadata } from "next";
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
      effectiveDate="__EFFECTIVE_DATE__"
      currentPath="/terms"
      sections={sections}
    />
  );
}
'''.replace("__EFFECTIVE_DATE__", EFFECTIVE_DATE)

# ---------------------------------------------------------------------------
# Installer Helpers
# ---------------------------------------------------------------------------


def write_new_file(
    path: Path,
    content: str,
    *,
    dry_run: bool,
    force: bool,
) -> str:
    if path.exists() and not force:
        existing = path.read_text(encoding="utf-8")
        if existing == content:
            return f"UNCHANGED  {path}"
        return f"SKIPPED    {path} (already exists; pass --force to overwrite)"

    action = "OVERWRITE" if path.exists() else "CREATE"
    if not dry_run:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8", newline="\n")
    return f"{action:<10} {path}"


def patch_footer(repo_dir: Path, *, dry_run: bool) -> str:
    path = repo_dir / "app" / "components" / "Footer.tsx"
    if not path.exists():
        return f"MISSING    {path} (skipped)"

    original = path.read_text(encoding="utf-8")
    if 'href="/privacy"' in original and 'href="/terms"' in original:
        return f"UNCHANGED  {path} (legal links already present)"

    updated = original

    # Ensure Link import is present
    if 'from "next/link"' not in updated and "from 'next/link'" not in updated:
        updated = updated.replace(
            'import Image from "next/image";\n',
            'import Image from "next/image";\nimport Link from "next/link";\n',
            1,
        )

    target = "<p>Built for curious minds</p>"
    replacement = (
        '<div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">\n'
        '          <Link\n'
        '            href="/privacy"\n'
        '            className="transition hover:text-orange-500 dark:hover:text-orange-400"\n'
        "          >\n"
        "            Privacy Policy\n"
        "          </Link>\n"
        '          <Link\n'
        '            href="/terms"\n'
        '            className="transition hover:text-orange-500 dark:hover:text-orange-400"\n'
        "          >\n"
        "            Terms &amp; Conditions\n"
        "          </Link>\n"
        "          <span>Built for curious minds</span>\n"
        "        </div>"
    )

    if target not in updated:
        return f"SKIPPED    {path} (expected footer markup not found; link /privacy and /terms manually)"

    updated = updated.replace(target, replacement, 1)
    if not dry_run:
        path.write_text(updated, encoding="utf-8", newline="\n")
    return f"PATCHED    {path}"


def patch_auth_form(repo_dir: Path, *, dry_run: bool) -> str:
    path = repo_dir / "app" / "components" / "auth" / "AuthForm.tsx"
    if not path.exists():
        return f"MISSING    {path} (skipped)"

    original = path.read_text(encoding="utf-8")
    if 'href="/terms"' in original and 'href="/privacy"' in original:
        return f"UNCHANGED  {path} (legal links already present)"

    pattern = re.compile(
        r"By continuing, you agree to Axion Labs(?:&apos;|') terms and privacy policy\.",
    )
    if not pattern.search(original):
        return f"SKIPPED    {path} (expected consent line not found; link /terms and /privacy manually)"

    replacement = (
        'By continuing, you agree to Axion Labs&apos;{" "}\n'
        "        <Link\n"
        '          href="/terms"\n'
        '          className="underline underline-offset-2 transition hover:text-orange-600"\n'
        "        >\n"
        "          Terms &amp; Conditions\n"
        '        </Link>{" "}\n'
        '        and{" "}\n'
        "        <Link\n"
        '          href="/privacy"\n'
        '          className="underline underline-offset-2 transition hover:text-orange-600"\n'
        "        >\n"
        "          Privacy Policy\n"
        "        </Link>\n"
        "        ."
    )
    updated = pattern.sub(replacement, original, count=1)
    if not dry_run:
        path.write_text(updated, encoding="utf-8", newline="\n")
    return f"PATCHED    {path}"


def patch_sitemap(repo_dir: Path, *, dry_run: bool) -> str:
    path = repo_dir / "app" / "sitemap.ts"
    if not path.exists():
        return f"MISSING    {path} (skipped)"

    original = path.read_text(encoding="utf-8")
    if "`${siteUrl}/privacy`" in original and "`${siteUrl}/terms`" in original:
        return f"UNCHANGED  {path} (legal routes already listed)"

    anchor = '{ url: `${siteUrl}/challenges`, changeFrequency: "weekly", priority: 0.8 },'
    if anchor not in original:
        return f"SKIPPED    {path} (expected challenges route entry not found; add /privacy and /terms manually)"

    addition = (
        f"{anchor}\n"
        '    { url: `${siteUrl}/privacy`, changeFrequency: "monthly", priority: 0.4 },\n'
        '    { url: `${siteUrl}/terms`, changeFrequency: "monthly", priority: 0.4 },'
    )
    updated = original.replace(anchor, addition, 1)
    if not dry_run:
        path.write_text(updated, encoding="utf-8", newline="\n")
    return f"PATCHED    {path}"


def validate_repo(repo_dir: Path) -> None:
    if not (repo_dir / "package.json").exists() or not (repo_dir / "app").is_dir():
        raise SystemExit(
            f"Error: {repo_dir} does not look like the axion_labs Next.js repository "
            "(missing package.json or app/ directory).\n"
            "Run this script from the repository root or pass --repo-dir /path/to/axion_labs."
        )


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Install Axion Labs Privacy Policy (/privacy) and Terms & Conditions (/terms) pages."
    )
    parser.add_argument(
        "--repo-dir",
        type=Path,
        default=Path("."),
        help="Path to the axion_labs repository root (default: current directory).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Preview files to create/update without writing any changes.",
    )
    parser.add_argument(
        "--pages-only",
        action="store_true",
        help="Only install the new legal pages and component without patching Footer, AuthForm, or sitemap.",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Overwrite existing LegalDocument.tsx, privacy/page.tsx, or terms/page.tsx if present.",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv if argv is not None else sys.argv[1:])
    repo_dir = args.repo_dir.resolve()
    validate_repo(repo_dir)

    mode = "DRY RUN (no files modified)" if args.dry_run else "INSTALLING"
    print(f"[{mode}] Target repo: {repo_dir}\n")

    results: list[str] = []

    new_files = [
        (repo_dir / "app" / "components" / "LegalDocument.tsx", LEGAL_DOCUMENT_COMPONENT),
        (repo_dir / "app" / "privacy" / "page.tsx", PRIVACY_PAGE),
        (repo_dir / "app" / "terms" / "page.tsx", TERMS_PAGE),
    ]

    for target_path, content in new_files:
        results.append(
            write_new_file(
                target_path,
                content,
                dry_run=args.dry_run,
                force=args.force,
            )
        )

    if not args.pages_only:
        results.append(patch_footer(repo_dir, dry_run=args.dry_run))
        results.append(patch_auth_form(repo_dir, dry_run=args.dry_run))
        results.append(patch_sitemap(repo_dir, dry_run=args.dry_run))

    for line in results:
        print(f"  {line}")

    print("\nNext steps:")
    if args.dry_run:
        print("  Re-run without --dry-run to apply these changes.")
    else:
        print("  1. Review changes:  git status && git diff")
        print("  2. Verify build:    npm run lint && npm run build")
        print("  3. Preview locally: http://localhost:3000/privacy and http://localhost:3000/terms")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
