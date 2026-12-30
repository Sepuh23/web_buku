import sanitizeHtml from "sanitize-html";

const ALLOWED_TAGS = [
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "h2",
  "h3",
  "h4",
  "blockquote",
  "ul",
  "ol",
  "li",
  "hr",
  "span",
  "a",
];

const ALLOWED_ATTRIBUTES: sanitizeHtml.IOptions["allowedAttributes"] = {
  a: ["href", "target", "rel"],
  p: ["class"],
  span: ["class"],
};

/**
 * Membersihkan HTML dari editor teks visual untuk mencegah serangan XSS
 * sambil menjaga pemformatan judul, kutipan, daftar, serta jeda baris puisi (<br>, <p>).
 */
export function sanitizeRichHtml(dirty: string | null | undefined): string {
  if (!dirty) return "";

  return sanitizeHtml(dirty, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: ALLOWED_ATTRIBUTES,
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesAppliedToAttributes: ["href"],
    disallowedTagsMode: "discard",
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href?.trim() ?? "";
        const isExternal = href.startsWith("http://") || href.startsWith("https://");
        return {
          tagName,
          attribs: {
            href,
            ...(isExternal
              ? { target: "_blank", rel: "noopener noreferrer nofollow" }
              : {}),
          },
        };
      },
    },
  });
}

export function sanitizePlainText(input: string | null | undefined, maxLength = 5000): string {
  if (!input) return "";
  return input
    .replace(/<[^>]*>/g, "")
    .trim()
    .slice(0, maxLength);
}

const ALLOWED_INSTAGRAM_EMBED_HOSTS = new Set([
  "instagram.com",
  "www.instagram.com",
  "m.instagram.com",
  "instagr.am",
]);

function isAllowedInstagramHref(raw: string | undefined): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    return (
      parsed.protocol === "https:" &&
      ALLOWED_INSTAGRAM_EMBED_HOSTS.has(parsed.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}

/**
 * Sanitasi ketat untuk HTML hasil resmi Meta Instagram oEmbed API.
 * Menghapus SEMUA tag <script>, <iframe>, event handler, dan tautan di luar domain Instagram resmi.
 */
export function sanitizeInstagramEmbedHtml(
  dirty: string | null | undefined
): string {
  if (!dirty || !dirty.trim()) return "";

  return sanitizeHtml(dirty, {
    allowedTags: ["blockquote", "div", "p", "a", "span", "br"],
    allowedAttributes: {
      blockquote: [
        "class",
        "data-instgrm-captioned",
        "data-instgrm-permalink",
        "data-instgrm-version",
      ],
      a: ["href", "target", "rel"],
      div: ["class"],
      p: ["class"],
      span: ["class"],
    },
    allowedClasses: {
      blockquote: ["instagram-media"],
    },
    allowedSchemes: ["https"],
    disallowedTagsMode: "discard",
    transformTags: {
      blockquote: (tagName, attribs) => {
        const permalink = attribs["data-instgrm-permalink"];
        const safeAttribs: Record<string, string> = {
          class: "instagram-media",
        };
        if (isAllowedInstagramHref(permalink)) {
          safeAttribs["data-instgrm-permalink"] = permalink.trim();
        }
        if (attribs["data-instgrm-version"]) {
          safeAttribs["data-instgrm-version"] = attribs[
            "data-instgrm-version"
          ].replace(/[^0-9.]/g, "");
        }
        if ("data-instgrm-captioned" in attribs) {
          safeAttribs["data-instgrm-captioned"] = "";
        }
        return { tagName, attribs: safeAttribs };
      },
      a: (tagName, attribs): sanitizeHtml.Tag => {
        const href = attribs.href?.trim();
        if (!isAllowedInstagramHref(href)) {
          return { tagName: "span", attribs: {} };
        }
        return {
          tagName,
          attribs: {
            href: href!,
            target: "_blank",
            rel: "noopener noreferrer nofollow",
          },
        };
      },
    },
  }).trim();
}
