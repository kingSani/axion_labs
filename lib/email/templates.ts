import { siteUrl } from "@/lib/site-url";

export type EmailTemplate = {
  subject: string;
  html: string;
  text: string;
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatDuration(elapsedMs?: number | null): string | null {
  if (elapsedMs == null || elapsedMs < 0) return null;
  const totalSeconds = Math.floor(elapsedMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
}

function renderLayout(params: {
  heading: string;
  badge?: { label: string; color: string; bg: string };
  paragraphs: string[];
  cta?: { label: string; href: string };
  footerNote?: string;
}): string {
  const badgeHtml = params.badge
    ? `<span style="display:inline-block;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:600;color:${params.badge.color};background:${params.badge.bg};margin-bottom:14px;">${escapeHtml(params.badge.label)}</span>`
    : "";

  const bodyHtml = params.paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#27272a;">${p}</p>`,
    )
    .join("");

  const ctaHtml = params.cta
    ? `<div style="margin:24px 0 8px;">
        <a href="${escapeHtml(params.cta.href)}" style="display:inline-block;padding:11px 20px;border-radius:8px;background:#18181b;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;">${escapeHtml(params.cta.label)}</a>
      </div>`
    : "";

  const footer =
    params.footerNote ??
    "You received this email because of your activity on Axion Labs.";

  return `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:0;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e4e4e7;">
            <tr>
              <td style="background:#09090b;padding:20px 28px;">
                <span style="color:#ffffff;font-size:16px;font-weight:700;letter-spacing:0.04em;">AXION LABS</span>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                ${badgeHtml}
                <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:#09090b;">${escapeHtml(params.heading)}</h1>
                ${bodyHtml}
                ${ctaHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:16px 28px;background:#fafafa;border-top:1px solid #e4e4e7;font-size:12px;line-height:1.5;color:#71717a;">
                ${escapeHtml(footer)}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function gallerySubmittedEmail(params: {
  recipientName: string;
  submissionTitle: string;
  themeTitle: string;
  themeSlug: string;
}): EmailTemplate {
  const galleryUrl = `${siteUrl}/gallery/${params.themeSlug}`;
  const subject = `Submission received: "${params.submissionTitle}"`;
  const html = renderLayout({
    badge: { label: "Pending Review", color: "#92400e", bg: "#fef3c7" },
    heading: "We received your gallery submission",
    paragraphs: [
      `Hi ${escapeHtml(params.recipientName)},`,
      `Thanks for submitting <strong>${escapeHtml(params.submissionTitle)}</strong> to the <strong>${escapeHtml(params.themeTitle)}</strong> community gallery.`,
      "Our team will review your submission shortly. You'll receive another email as soon as it is approved or if it could not be published.",
    ],
    cta: { label: "View Gallery Theme", href: galleryUrl },
  });
  const text = [
    `Hi ${params.recipientName},`,
    "",
    `Thanks for submitting "${params.submissionTitle}" to the "${params.themeTitle}" community gallery.`,
    "Our team will review your submission shortly and email you once a decision is made.",
    "",
    `View theme: ${galleryUrl}`,
  ].join("\n");

  return { subject, html, text };
}

export function galleryApprovedEmail(params: {
  recipientName: string;
  submissionTitle: string;
  themeTitle: string;
  themeSlug: string;
}): EmailTemplate {
  const galleryUrl = `${siteUrl}/gallery/${params.themeSlug}`;
  const subject = `Approved: "${params.submissionTitle}" is now live on Axion Labs`;
  const html = renderLayout({
    badge: { label: "Approved", color: "#166534", bg: "#dcfce7" },
    heading: "Your gallery submission is live!",
    paragraphs: [
      `Hi ${escapeHtml(params.recipientName)},`,
      `Great news — your submission <strong>${escapeHtml(params.submissionTitle)}</strong> for <strong>${escapeHtml(params.themeTitle)}</strong> has been approved and published to the community gallery.`,
    ],
    cta: { label: "View in Gallery", href: galleryUrl },
  });
  const text = [
    `Hi ${params.recipientName},`,
    "",
    `Great news — your submission "${params.submissionTitle}" for "${params.themeTitle}" has been approved and published to the community gallery.`,
    "",
    `View in gallery: ${galleryUrl}`,
  ].join("\n");

  return { subject, html, text };
}

export function galleryRejectedEmail(params: {
  recipientName: string;
  submissionTitle: string;
  themeTitle: string;
  themeSlug: string;
}): EmailTemplate {
  const galleryUrl = `${siteUrl}/gallery/${params.themeSlug}`;
  const subject = `Update on your gallery submission: "${params.submissionTitle}"`;
  const html = renderLayout({
    badge: { label: "Not Approved", color: "#991b1b", bg: "#fee2e2" },
    heading: "Your gallery submission was not approved",
    paragraphs: [
      `Hi ${escapeHtml(params.recipientName)},`,
      `Unfortunately, your submission <strong>${escapeHtml(params.submissionTitle)}</strong> for <strong>${escapeHtml(params.themeTitle)}</strong> was not approved for publication.`,
      "You're welcome to refine your entry and submit again while the theme remains open.",
    ],
    cta: { label: "Back to Gallery", href: galleryUrl },
  });
  const text = [
    `Hi ${params.recipientName},`,
    "",
    `Unfortunately, your submission "${params.submissionTitle}" for "${params.themeTitle}" was not approved for publication.`,
    "You're welcome to refine your entry and submit again while the theme remains open.",
    "",
    `Gallery: ${galleryUrl}`,
  ].join("\n");

  return { subject, html, text };
}

export function challengeSubmittedEmail(params: {
  recipientName: string;
  challengeTitle: string;
  challengeSlug: string;
  elapsedMs?: number | null;
  submittedMassG?: string | null;
  targetMassG?: string | null;
  errorPct?: string | null;
}): EmailTemplate {
  const challengeUrl = `${siteUrl}/challenges/${params.challengeSlug}`;
  const duration = formatDuration(params.elapsedMs);
  const statsParts = [
    duration ? `Time: <strong>${escapeHtml(duration)}</strong>` : null,
    params.submittedMassG && params.targetMassG
      ? `Mass: <strong>${escapeHtml(params.submittedMassG)} g</strong> (target ${escapeHtml(params.targetMassG)} g${params.errorPct ? `, ${escapeHtml(params.errorPct)}% error` : ""})`
      : null,
  ].filter(Boolean);

  const subject = `Challenge submitted: "${params.challengeTitle}"`;
  const html = renderLayout({
    badge: { label: "Submission Verified", color: "#1d4ed8", bg: "#dbeafe" },
    heading: "Your challenge submission was received",
    paragraphs: [
      `Hi ${escapeHtml(params.recipientName)},`,
      `Your STL for <strong>${escapeHtml(params.challengeTitle)}</strong> passed the automatic mass check and has been recorded.`,
      ...(statsParts.length > 0 ? [statsParts.join(" &middot; ")] : []),
      "Our moderators will review your screen recording. You'll receive another email once the review is complete.",
    ],
    cta: { label: "View Challenge Leaderboard", href: challengeUrl },
  });
  const text = [
    `Hi ${params.recipientName},`,
    "",
    `Your STL for "${params.challengeTitle}" passed the automatic mass check and has been recorded.`,
    ...(duration ? [`Time: ${duration}`] : []),
    ...(params.submittedMassG && params.targetMassG
      ? [
          `Mass: ${params.submittedMassG} g (target ${params.targetMassG} g${params.errorPct ? `, ${params.errorPct}% error` : ""})`,
        ]
      : []),
    "Our moderators will review your screen recording and email you once the review is complete.",
    "",
    `Leaderboard: ${challengeUrl}`,
  ].join("\n");

  return { subject, html, text };
}

export function challengeAutoRejectedEmail(params: {
  recipientName: string;
  challengeTitle: string;
  challengeSlug: string;
  reason: string;
}): EmailTemplate {
  const challengeUrl = `${siteUrl}/challenges/${params.challengeSlug}`;
  const subject = `Challenge attempt rejected: "${params.challengeTitle}"`;
  const html = renderLayout({
    badge: { label: "Rejected", color: "#991b1b", bg: "#fee2e2" },
    heading: "Your challenge attempt did not pass verification",
    paragraphs: [
      `Hi ${escapeHtml(params.recipientName)},`,
      `Your submission for <strong>${escapeHtml(params.challengeTitle)}</strong> was rejected during automatic verification.`,
      `<strong>Reason:</strong> ${escapeHtml(params.reason)}`,
      "You can start a new attempt anytime on the challenge page.",
    ],
    cta: { label: "Try Again", href: challengeUrl },
  });
  const text = [
    `Hi ${params.recipientName},`,
    "",
    `Your submission for "${params.challengeTitle}" was rejected during automatic verification.`,
    `Reason: ${params.reason}`,
    "",
    `Try again: ${challengeUrl}`,
  ].join("\n");

  return { subject, html, text };
}

export function challengeApprovedEmail(params: {
  recipientName: string;
  challengeTitle: string;
  challengeSlug: string;
  elapsedMs?: number | null;
}): EmailTemplate {
  const challengeUrl = `${siteUrl}/challenges/${params.challengeSlug}`;
  const duration = formatDuration(params.elapsedMs);
  const subject = `Challenge approved: "${params.challengeTitle}"`;
  const html = renderLayout({
    badge: { label: "Approved", color: "#166534", bg: "#dcfce7" },
    heading: "Your challenge attempt has been approved!",
    paragraphs: [
      `Hi ${escapeHtml(params.recipientName)},`,
      `Your video review for <strong>${escapeHtml(params.challengeTitle)}</strong>${duration ? ` (${escapeHtml(duration)})` : ""} has been approved by our team.`,
      "Great work — your verified run stands on the leaderboard.",
    ],
    cta: { label: "View Leaderboard", href: challengeUrl },
  });
  const text = [
    `Hi ${params.recipientName},`,
    "",
    `Your video review for "${params.challengeTitle}"${duration ? ` (${duration})` : ""} has been approved by our team.`,
    "Great work — your verified run stands on the leaderboard.",
    "",
    `View leaderboard: ${challengeUrl}`,
  ].join("\n");

  return { subject, html, text };
}

export function challengeRejectedEmail(params: {
  recipientName: string;
  challengeTitle: string;
  challengeSlug: string;
}): EmailTemplate {
  const challengeUrl = `${siteUrl}/challenges/${params.challengeSlug}`;
  const subject = `Challenge review update: "${params.challengeTitle}"`;
  const html = renderLayout({
    badge: { label: "Rejected", color: "#991b1b", bg: "#fee2e2" },
    heading: "Your challenge attempt was not approved",
    paragraphs: [
      `Hi ${escapeHtml(params.recipientName)},`,
      `After reviewing your submission for <strong>${escapeHtml(params.challengeTitle)}</strong>, our moderators could not approve this attempt.`,
      "You're welcome to review the challenge rules and submit a fresh attempt.",
    ],
    cta: { label: "Open Challenge", href: challengeUrl },
  });
  const text = [
    `Hi ${params.recipientName},`,
    "",
    `After reviewing your submission for "${params.challengeTitle}", our moderators could not approve this attempt.`,
    "You're welcome to review the challenge rules and submit a fresh attempt.",
    "",
    `Open challenge: ${challengeUrl}`,
  ].join("\n");

  return { subject, html, text };
}

export function adminNewSubmissionEmail(params: {
  kind: "gallery" | "challenge";
  title: string;
  authorName: string;
  detail: string;
}): EmailTemplate {
  const adminUrl = `${siteUrl}/admin`;
  const label =
    params.kind === "gallery" ? "Gallery Submission" : "Challenge Submission";
  const subject = `[Axion Admin] New ${label}: ${params.title}`;
  const html = renderLayout({
    badge: { label: `New ${label}`, color: "#3730a3", bg: "#e0e7ff" },
    heading: `New ${label.toLowerCase()} awaiting review`,
    paragraphs: [
      `<strong>${escapeHtml(params.authorName)}</strong> submitted <strong>${escapeHtml(params.title)}</strong>.`,
      escapeHtml(params.detail),
    ],
    cta: { label: "Open Admin Console", href: adminUrl },
    footerNote: "Sent to configured Axion Labs admin notification addresses.",
  });
  const text = [
    `New ${label}: ${params.title}`,
    `Author: ${params.authorName}`,
    params.detail,
    "",
    `Review in Admin Console: ${adminUrl}`,
  ].join("\n");

  return { subject, html, text };
}
