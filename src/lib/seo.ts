import type { Locale } from "@/lib/i18n.config";
import { localeMetadata } from "./localeMetadata";

// The person credited with the guide's content: <meta name="author">, <link rel="author">, <meta name="creator">,
// Open Graph article authors, the structured data of articles and the Twitter/X card creator.
export const author = { name: "Anvar Jumabaev", url: "https://anvarinho.github.io", twitter: "@anvarinho" } as const;

export const siteUrl = (process.env.SITE_URL || "https://central-asia.live").replace(/\/+$/, "");

// Bare language codes target every speaker; region codes would restrict each page to one country.
export const hreflangByLocale = Object.fromEntries(
  Object.entries(localeMetadata).map(([code, info]) => [code, info.tag]),
) as Record<Locale, string>;

export function absoluteSiteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return new URL(path.replace(/^\/+/, ""), `${siteUrl}/`).toString();
}

export function localizedAlternates(section: "places" | "tours" | "articles", slug: string) {
  return localizedPageAlternates(`${section}/${encodeURIComponent(slug)}`);
}

export function localizedPageAlternates(path = ""): Record<string, string> {
  const suffix = path ? `/${path.replace(/^\/+|\/+$/g, "")}` : "";
  return {
    ...Object.fromEntries(Object.entries(hreflangByLocale).map(([locale, language]) => [
      language, absoluteSiteUrl(`${locale}${suffix}`),
    ])),
    "x-default": absoluteSiteUrl(`en${suffix}`),
  };
}

export function listingAlternates(lang: Locale, section: "tours" | "articles") {
  return {
    canonical: absoluteSiteUrl(`${lang}/${section}`),
    languages: localizedPageAlternates(section),
  };
}

export function cleanSeoText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/^\s{0,3}(?:#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
    .replace(/(\*\*|__|`)(.+?)\1/g, "$2")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function metaDescription(...parts: unknown[]): string {
  const text = parts.map(cleanSeoText).filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  if (text.length <= 160) return text;
  const shortened = text.slice(0, 157);
  const lastSpace = shortened.lastIndexOf(" ");
  return `${shortened.slice(0, lastSpace > 110 ? lastSpace : 157).trimEnd()}…`;
}

export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
