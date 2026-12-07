const configuredSiteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.axelabs.org";

export const siteUrl = configuredSiteUrl.replace(/\/$/, "");
