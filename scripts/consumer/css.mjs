// Checks of the published CSS as an app gets it.

// A variable used without a fallback.
const USED = /var\(\s*(--[\w-]+)\s*\)/g;
// Every variable name, with the colon that follows when it is being set. The colon is optional so
// that a match never fails after the name, which would make the search backtrack.
// Stryker disable next-line Regex: requiring the colon finds the same variables, only slower.
const NAME = /(--[\w-]+)\s*(:?)/g;
const CLASS = /\.(ghost-[a-z0-9-]+)/g;

const found = (texts, pattern) =>
  new Set(texts.flatMap((text) => Array.from(text.matchAll(pattern), (match) => match[1])));

const setBy = (texts) =>
  new Set(
    texts.flatMap((text) =>
      Array.from(text.matchAll(NAME))
        .filter(([, , colon]) => colon)
        .map(([, name]) => name),
    ),
  );

/** The variables the stylesheets use that none of them sets. */
export function unsetVariables(stylesheets) {
  const set = setBy(stylesheets);
  return [...found(stylesheets, USED)].filter((name) => !set.has(name));
}

/** The Ghost component classes the stylesheets style. */
export const componentClasses = (stylesheets) => [...found(stylesheets, CLASS)];

/**
 * Runs in the browser: the classes that leave an element looking as it does without them.
 * It is sent to the page as source, so it can use nothing from this module.
 */
export function classesWithoutStyle(classes) {
  const look = (className) => {
    const element = document.createElement("div");
    element.className = className;
    document.body.append(element);
    const style = getComputedStyle(element);
    const values = Array.from(style, (property) => style.getPropertyValue(property)).join(";");
    element.remove();
    return values;
  };
  const plain = look("");
  return classes.filter((className) => look(className) === plain);
}

/** Runs in the browser, like the function above: the variables with no value on the page. */
export function variablesWithoutValue(names) {
  const style = getComputedStyle(document.documentElement);
  return names.filter((name) => !style.getPropertyValue(name));
}
