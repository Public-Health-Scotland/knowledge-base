import { describe, expect, it } from "vitest";
import { markExternalLinks } from "../../lib/external-links.mjs";
import { renderMarkdown } from "../../lib/docs/render.mjs";

describe("markExternalLinks", () => {
  it.each([
    [
      "names the link and gives it a tooltip",
      '<a href="https://example.org">Text</a>',
      '<a href="https://example.org" target="_blank" rel="noopener noreferrer" class="external-link" aria-label="Text (opens in new tab)" title="Text (opens in new tab)" aria-description="">Text</a>',
    ],
    ["leaves page links", '<a href="#a">A</a>', '<a href="#a">A</a>'],
    ["leaves site links", '<a href="/docs/">A</a>', '<a href="/docs/">A</a>'],
    [
      "leaves email links",
      '<a href="mailto:a@b.c">A</a>',
      '<a href="mailto:a@b.c">A</a>',
    ],
  ])("%s", (_name, html, expected) => {
    expect(markExternalLinks(html)).toBe(expected);
  });

  it("names a linked image from its description, alongside any text", () => {
    const html = markExternalLinks(
      '<a href="https://example.org"><img src="a.png" alt="Logo" /> and <em>text</em></a>',
    );
    expect(html).toContain('aria-label="Logo and text (opens in new tab)"');
  });

  it("keeps a tooltip the doc gives", () => {
    const html = markExternalLinks(
      '<a href="https://example.org" title="More">Text</a>',
    );
    expect(html).toContain('title="More (opens in new tab)"');
    expect(html).toContain('aria-label="Text (opens in new tab)"');
  });

  it("can't be broken out of by a link's text", () => {
    const html = renderMarkdown(
      '[a" onclick="x() &lt;b&gt; $& $1](https://example.org)',
      { path: "a.md", links: { legacy: () => null } },
    );
    expect(html).toContain(
      'aria-label="a&quot; onclick=&quot;x() &lt;b&gt; $&amp; $1 (opens in new tab)"',
    );
  });

  it("doesn't name a link with nothing in it", () => {
    expect(markExternalLinks('<a href="https://example.org"></a>')).toContain(
      'aria-label="https://example.org (opens in new tab)"',
    );
  });
});
