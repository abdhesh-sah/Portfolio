
// ================= CUSTOM API SCHEMAS =================

export function isValidUrl(url: string | null | undefined): boolean {
  if (!url || url.trim() === "" || url === "#") return true;

  // Allow relative paths and anchor links, but prevent javascript:, data:, and vbscript: protocols
  if (url.startsWith("/") || url.startsWith("#")) {
    const lower = url.toLowerCase().trim();
    return (
      !lower.startsWith("javascript:") &&
      !lower.startsWith("data:") &&
      !lower.startsWith("vbscript:")
    );
  }

  try {
    /* eslint-disable-next-line no-undef */
    const parsed = new URL(url);
    // Only allow safe protocols
    return ["http:", "https:", "mailto:", "tel:"].includes(parsed.protocol);
  } catch {
    return false;
  }
}
