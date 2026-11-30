// What links to other sites say to screen readers and in their tooltip.
export const newTab = (text) =>
  `${text.replace(/\s+/g, " ").trim()} (opens in new tab)`;

const attribute = (attribs, name) =>
  attribs.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

// Adds the icon, name and tooltip to links to other sites in sanitised HTML,
// and opens them in a new tab, as components/ExternalLink.vue does for pages.
// They're attributes rather than hidden text, which would end up in contents
// lists and search.
export function markExternalLinks(html) {
  return html.replace(
    /<a\b([^>]*)>([\s\S]*?)<\/a>/g,
    (link, attribs, content) => {
      const href = attribute(attribs, "href") ?? "";
      const blank = attribute(attribs, "target") === "_blank";
      if (!href || (!blank && !/^https?:/i.test(href))) return link;

      const text = content
        .replace(/<img\b[^>]*>/g, (image) => attribute(image, "alt") ?? "")
        .replace(/<[^>]*>/g, "")
        .replace(/"/g, "&quot;")
        .trim();
      const label = newTab(text || href);
      const title = attribute(attribs, "title");
      const kept = attribs.replace(/\s(?:target|rel|title)="[^"]*"/g, "");
      return `<a${kept} target="_blank" rel="noopener noreferrer" class="external-link" aria-label="${label}" ${title ? `title="${newTab(title)}"` : `title="${label}" aria-description=""`}>${content}</a>`;
    },
  );
}
