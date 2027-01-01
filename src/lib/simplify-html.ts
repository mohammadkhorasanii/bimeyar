// What the backend keeps in articles (`apps/content/html.py`).
const KEPT = new Set(
  "h2 h3 h4 p br hr blockquote strong b em i u sub sup a ul ol li table caption thead tbody tr th td".split(
    " ",
  ),
);
const DROPPED = "script, style, meta, link, title, template, iframe, object";
const BLOCKS = "h2, h3, h4, p, ul, ol, table, blockquote, div, hr";
const RENAMED: Record<string, string> = { h1: "h2", h5: "h4", h6: "h4" };

/**
 * Leaves the structure of a text, without looks: what word processors and
 * browsers put into an editor has far more. Not a security measure.
 */
export function simplifyHtml(html: string): string {
  const { body } = new DOMParser().parseFromString(html, "text/html");
  body.querySelectorAll(DROPPED).forEach((element) => element.remove());
  body.querySelectorAll("*").forEach(simplify);
  // Browsers put lists into paragraphs, where HTML does not allow them.
  body.querySelectorAll("p").forEach((paragraph) => {
    if (paragraph.querySelector(BLOCKS)) unwrap(paragraph);
  });
  body.querySelectorAll("p").forEach((paragraph) => {
    if (!paragraph.textContent?.trim()) paragraph.remove();
  });
  return body.innerHTML.trim();
}

function simplify(element: Element) {
  const name = element.localName;
  // A `div` that only holds text is a paragraph.
  const isParagraph = name === "div" && !element.querySelector(BLOCKS);
  const newName = isParagraph ? "p" : (RENAMED[name] ?? name);
  if (!KEPT.has(newName)) {
    unwrap(element);
    return;
  }

  const attributes = Array.from(element.attributes).filter(
    ({ name: attribute, value }) =>
      (newName === "a" &&
        attribute === "href" &&
        /^(https?:|mailto:|tel:)/i.test(value)) ||
      attribute === "colspan" ||
      attribute === "rowspan",
  );
  if (newName === "a" && attributes.length === 0) {
    unwrap(element);
    return;
  }
  const copy = element.ownerDocument.createElement(newName);
  attributes.forEach(({ name: attribute, value }) =>
    copy.setAttribute(attribute, value),
  );
  copy.append(...element.childNodes);
  element.replaceWith(copy);
}

function unwrap(element: Element) {
  element.replaceWith(...element.childNodes);
}
