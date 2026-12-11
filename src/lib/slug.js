// "TechFest 2027: Opening Night!" -> "techfest-2027-opening-night"
export function slugify(text) {
  const slug = String(text)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // drop accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .replace(/-+$/g, "");
  return slug || "event";
}
