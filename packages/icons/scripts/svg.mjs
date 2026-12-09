// Reads the SVG subset Ghost accepts in custom/ and writes the SVG string of a generated icon.
// The reader is not an XML parser: it accepts a flat <svg> of self-contained elements, and fails on
// anything else (text, entities, nesting, doctypes, CDATA), so the lint never sees what it can't judge.

const SPACE = " \n\t\r";
// A name ends at whitespace or at one of these characters.
const NAME_END = `${SPACE}=/>"'<`;

/** Reads the text of an .svg file: the attributes of <svg> and its elements as `{ type, attrs }`. */
export function parseSvg(text) {
  let at = 0;
  const fail = (message) => {
    throw new Error(`${message} (character ${at})`);
  };
  const peek = (token) => text.startsWith(token, at);
  // Past the end, text[at] is undefined, which SPACE doesn't include: the loop ends there too.
  const skipSpace = () => {
    while (SPACE.includes(text[at])) at++;
  };
  const skipPast = (end) => {
    const found = text.indexOf(end, at);
    if (found === -1) fail(`missing ${end}`);
    at = found + end.length;
  };
  // Whitespace, the XML declaration and comments.
  const skipMisc = () => {
    skipSpace();
    if (peek("<?")) skipPast("?>");
    else if (peek("<!--")) skipPast("-->");
    else return;
    skipMisc();
  };
  const readName = () => {
    const start = at;
    while (at < text.length && !NAME_END.includes(text[at])) at++;
    if (at === start) fail("expected a name");
    return text.slice(start, at);
  };
  const readAttributes = () => {
    const attrs = {};
    skipSpace();
    while (!peek("/>") && !peek(">")) {
      const name = readName();
      skipSpace();
      if (!peek("=")) fail(`attribute ${name} has no value`);
      at++;
      skipSpace();
      const quote = text[at];
      if (quote !== '"' && quote !== "'") fail(`attribute ${name} must be quoted`);
      const end = text.indexOf(quote, at + 1);
      if (end === -1) fail(`attribute ${name} is not closed`);
      const value = text.slice(at + 1, end);
      if (value.includes("&")) fail(`attribute ${name} has an entity, which is not supported`);
      if (Object.hasOwn(attrs, name)) fail(`attribute ${name} is repeated`);
      attrs[name] = value;
      at = end + 1;
      skipSpace();
    }
    return attrs;
  };
  const readTag = () => {
    if (!peek("<")) fail("expected a tag");
    at++;
    const closing = peek("/");
    if (closing) at++;
    const name = readName();
    if (!/^[a-z]/i.test(name)) fail(`<${name} is not supported`);
    if (closing) {
      skipSpace();
      if (!peek(">")) fail(`</${name} must end with >`);
      at++;
      return { closing, name };
    }
    const attrs = readAttributes();
    const selfClosing = peek("/>");
    at += selfClosing ? 2 : 1;
    return { closing, name, attrs, selfClosing };
  };

  skipMisc();
  const root = readTag();
  if (root.closing || root.name !== "svg") fail("the file must start with <svg>");
  const elements = [];
  let open = !root.selfClosing;
  while (open) {
    skipMisc();
    const tag = readTag();
    if (tag.closing) {
      if (tag.name !== "svg") fail(`</${tag.name}> has no opening tag`);
      open = false;
    } else {
      elements.push({ type: tag.name, attrs: tag.attrs });
      if (!tag.selfClosing) {
        skipMisc();
        const end = readTag();
        if (!end.closing || end.name !== tag.name)
          fail(`<${tag.name}> must not contain text or other elements`);
      }
    }
  }
  skipMisc();
  if (at < text.length) fail("unexpected content after </svg>");
  return { attrs: root.attrs, elements };
}

export const escapeAttribute = (value) =>
  value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

const attributesOf = (attrs) =>
  Object.entries(attrs)
    .map(([name, value]) => ` ${name}="${escapeAttribute(value)}"`)
    .join("");

/**
 * The SVG string of a generated icon. It has no width, height or stroke-width: size and stroke
 * width come from CSS (web) or from the app (React Native).
 */
export const toSvg = ({ viewBox, elements }) =>
  `<svg viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">` +
  elements.map(({ type, attrs }) => `<${type}${attributesOf(attrs)}/>`).join("") +
  "</svg>";
