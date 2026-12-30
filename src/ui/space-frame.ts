// These plots own their SVG. Pointer capture and keyboard listeners live
// on the stable HTML host. Only trusted output of the 3D renderers enters
// this function, never a URL fragment, form value or arbitrary HTML.
function syncElement(current: Element, fresh: Element) {
  for (const name of current.getAttributeNames()) {
    if (!fresh.hasAttribute(name)) current.removeAttribute(name);
  }
  for (const { name, value } of fresh.attributes) {
    if (current.getAttribute(name) !== value) current.setAttribute(name, value);
  }
  // Keep matching primitives attached across frames. Replacing every
  // path and label on a camera turn incurs a costly full WebKit repaint.
  const source = Array.from(fresh.childNodes);
  source.forEach((next, i) => {
    const previous = current.childNodes[i];
    if (!previous) current.appendChild(next);
    else if (
      previous.nodeName !== next.nodeName ||
      previous.nodeType !== next.nodeType
    )
      current.replaceChild(next, previous);
    else if (previous instanceof Element && next instanceof Element)
      syncElement(previous, next);
    else if (previous.nodeValue !== next.nodeValue)
      previous.nodeValue = next.nodeValue;
  });
  while (current.childNodes.length > source.length) current.lastChild!.remove();
}

// Parse off-document so the SVG namespace, viewBox, gradient stops and
// subscript labels follow the browser's parser exactly. No retained copy,
// observers, element listeners or render frames need their own cleanup.
export function commitSpaceFrame(host: HTMLElement, markup: string) {
  // There is nothing to reconcile on first entry. The host is an HTML
  // element, so its parser handles the SVG namespace and viewBox directly.
  if (!host.firstElementChild) {
    host.innerHTML = markup;
    return;
  }
  const pending = document.createElement("template");
  pending.innerHTML = markup;
  const fresh = pending.content.firstElementChild;
  const current = host.firstElementChild;
  if (current && fresh && current.nodeName === fresh.nodeName)
    syncElement(current, fresh);
  else host.replaceChildren(pending.content);
}
