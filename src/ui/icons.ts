const paths = {
  home: "M3 10l9-7 9 7v11h-6v-7H9v7H3Z",
  catalog: "M12 6C9 4 5 4 2 5v15q5-2 10 0 5-2 10 0V5q-5-2-10 1v14",
  models: "M12 2 2 7.5 12 13l10-5.5Z M2 8v9l10 5 10-5V8m-10 5v9",
  methods: "M4 4h4v16H4zM10 4h3v16h-3zm5 1 3-1 4 15-3 1Z",
  lab: "M8 3h8m-6 0v6L3 19q-1 2 2 2h14q3 0 2-2L14 9V3M7 14h10",
  moon: "M21 14A9.4 9.4 0 0 1 10 3a9.2 9.2 0 1 0 11 11Z",
  sun: "M7 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
  reset: "M3 10a9 9 0 1 1 2 8M3 4v6h6",
  play: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M10 8l6 4-6 4Z",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
};
export function icon(name: keyof typeof paths) {
  return (
    '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[name] +
    '"/></svg>'
  );
}
