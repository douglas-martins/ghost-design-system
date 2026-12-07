import { referencePath, toReference } from "../scripts/reference.mjs";

test.each([
  ["drops frontmatter", "---\ntitle: X\n---\n\n# X\n\nText.\n", "# X\n\nText.\n"],
  [
    "drops HTML blocks",
    '# A\n\n<div class="d">\n  <span>x</span>\n</div>\n\nAfter.\n',
    "# A\n\nAfter.\n",
  ],
  ["drops a one-line block", '<p>one <a href="/g">g</a></p>\nKept.\n', "Kept.\n"],
  ["keeps code", "```html\n<div>code</div>\n```\n", "```html\n<div>code</div>\n```\n"],
  ["drops ::: markers", "::: code-group\n```sh\nx\n```\n:::\n", "```sh\nx\n```\n"],
  [
    "drops headings left empty",
    "# A\n\n## Preview\n\n<div>\n</div>\n\n## Use\n\nText.\n",
    "# A\n\n## Use\n\nText.\n",
  ],
  ["drops a trailing empty heading", "# A\n\nText.\n\n## End\n", "# A\n\nText.\n"],
  [
    "keeps a heading followed by a subheading",
    "## A\n\n### B\n\nText.\n",
    "## A\n\n### B\n\nText.\n",
  ],
  [
    "rewrites absolute links",
    "See [tokens](/guide/tokens#tiers).\n",
    "See [tokens](../guide/tokens.md#tiers).\n",
  ],
  [
    "rewrites relative links",
    "See [button](./button) and [all](./).\n",
    "See [button](./button.md) and [all](./index.md).\n",
  ],
  [
    "leaves other links",
    "[a](https://x.test) [b](#here) [c](./g.html)\n",
    "[a](https://x.test) [b](#here) [c](./g.html)\n",
  ],
  ["reads quoted > inside a tag", '<button onclick="a > b">\nx\n</button>\nKept.\n', "Kept.\n"],
  ["reads single quotes", "<p title='a > \"b\"'>x</p>\nKept.\n", "Kept.\n"],
  ["handles tags split over lines", '<div\n  class="a"\n>\nx\n</div>\nKept.\n', "Kept.\n"],
  ["handles comments", "<!--\n<div>\n-->\nKept.\n", "Kept.\n"],
  ["handles void and self-closing tags", "<br>\n<x-icon />\n<img src='a'>\nKept.\n", "Kept.\n"],
  ["ignores quotes and > in the text of a block", "<p>it's 2 > 1</p>\nKept.\n", "Kept.\n"],
  ["ignores a tag start inside a tag", "<p <b>x</p>\nKept.\n", "Kept.\n"],
  ["survives a stray closing tag", "</div>\nKept.\n", "Kept.\n"],
])("%s", (_, input, expected) => {
  expect(toReference(input, "components/page.md")).toBe(expected);
});

test("referencePath maps site paths to reference files", () => {
  expect(referencePath("/components/", "guide/a.md")).toEqual({
    file: "components/index.md",
    anchor: "",
  });
  expect(referencePath("tokens.md", "guide/a.md")).toEqual({ file: "guide/tokens.md", anchor: "" });
  expect(referencePath("mailto:a@b.test", "guide/a.md")).toBeUndefined();
});

test("links from the references root and into sibling folders", () => {
  expect(toReference("[g](/guide/tokens)\n", "index.md")).toBe("[g](./guide/tokens.md)\n");
});
