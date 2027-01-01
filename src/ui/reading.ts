// Reading positions belong to visits, not hashes: two visits to #methods
// may have different queries. Keep only plain values in a bounded tab-local
// cache. Never keep a detached lab, a search term in the URL or a running timer.
type Visit = { id: string; hash: string; parent?: string };
type Bookmark = ReturnType<typeof capture>;

function capture(root: HTMLElement) {
  const tabs = Array.from(
    root.querySelectorAll<HTMLButtonElement>(".tabs button"),
  );
  return {
    chapter:
      root.querySelector<HTMLSelectElement>(".study-chapter")?.value ?? "",
    query:
      root.querySelector<HTMLInputElement>(".study-filter input")?.value ?? "",
    glossary: !!root.querySelector(
      '.study-filter button:last-child[aria-pressed="true"]',
    ),
    tab: tabs.findIndex((b) => b.getAttribute("aria-pressed") === "true"),
    open: Array.from(root.querySelectorAll("details"), (el) => el.open),
    y: window.scrollY,
  };
}

export function readingHistory(root: HTMLElement) {
  const saved = new Map<string, Visit & { place: Bookmark }>();
  let current: Visit | undefined;
  let pending: MutationObserver | undefined;
  let number = 0;
  history.scrollRestoration = "manual";
  const entryId = () =>
    window.navigation?.currentEntry?.key ?? history.state?.readingId;

  function enter() {
    pending?.disconnect();
    pending = undefined;
    if (current) {
      saved.set(current.id, { ...current, place: capture(root) });
      if (saved.size > 40) saved.delete(saved.keys().next().value!);
    }
    const hash = location.hash || "#home";
    const key = entryId();
    const past = saved.get(key);
    if (past && past.hash === hash && past.id !== current?.id) {
      saved.delete(past.id);
      current = { id: past.id, hash, parent: past.parent };
      return past.place;
    }
    // Prefer the browser's opaque key. Older Safari needs a history marker
    // and rate-limits writes, so a refused marker must not block navigation.
    const id = key ?? performance.timeOrigin + "-" + ++number;
    if (!key) {
      try {
        history.replaceState({ ...history.state, readingId: id }, "");
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "SecurityError"))
          throw error;
      }
    }
    const entry = window.navigation?.currentEntry;
    const parent = entry
      ? window.navigation.entries()[entry.index - 1]?.key
      : key
        ? undefined
        : current?.id;
    current = { id, hash, parent };
  }

  function backLink(label: (hash: string) => string) {
    const link = root.querySelector<HTMLAnchorElement>(".crumb a");
    const parent = current?.parent && saved.get(current.parent);
    if (!link || !parent) return;
    link.href = parent.hash;
    link.textContent = "返回" + label(parent.hash.slice(1).split("?")[0]);
    link.onclick = (e) => {
      // Preserve native open-in-new-tab and copy-link behavior.
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      history.back();
    };
  }

  function restore(place?: Bookmark) {
    if (!place) {
      window.scrollTo(0, 0);
      return;
    }
    const { open, y } = place;
    function apply() {
      pending?.disconnect();
      pending = undefined;
      root.querySelectorAll("details").forEach((el, i) => {
        if (i < open.length) el.open = open[i];
      });
      window.scrollTo(0, y);
    }
    // A lazy 3D import must finish before the document is tall enough.
    const loading = root.querySelector(".experiment > .panel[role=status]");
    if (loading) {
      pending = new MutationObserver(apply);
      pending.observe(loading.parentElement!, { childList: true });
    } else apply();
  }
  // A traversal can finish before a queued hashchange from the earlier tap.
  const isCurrent = () =>
    current?.id === entryId() && current?.hash === (location.hash || "#home");
  return { enter, backLink, restore, isCurrent };
}
