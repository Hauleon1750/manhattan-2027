import { chapter, methods } from "../content.ts";
import { guide, studyKey, studyQuery } from "../lessons/study-guide.ts";
import type { Model } from "./controls.ts";
import { icon } from "./icons.ts";
import "./study.css";

// Escape textbook comparisons as plain text even when x<y has no spaces.
const plain = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
type Method = (typeof methods)[number];

export function lesson(m: Method, link = false) {
  const destination =
    "#" + m.model + ("example" in m ? "?example=" + m.example : "");
  const button = link
    ? '<a href="' + destination + '">' + icon("play") + "用实验验证</a>"
    : "";
  return (
    '<details class="lesson"><summary>' +
    plain(m.title) +
    "</summary><ol>" +
    m.steps.map((s) => "<li>" + plain(s) + "</li>").join("") +
    "</ol>" +
    button +
    "</details>"
  );
}

export function companion(id: string, models: Model[]) {
  const topic = guide[id];
  if (!topic) return "";
  const definitions = topic.words
    .map(
      ([name, meaning]) =>
        "<div><dt>" +
        plain(name) +
        "</dt><dd>" +
        plain(meaning) +
        "</dd></div>",
    )
    .join("");
  const links = topic.next
    .map(([target, question]) => {
      const model = models.find((m) => m.id === target);
      if (!model) return "";
      return (
        '<a href="#' +
        target +
        '"><span>' +
        icon("play") +
        plain(model.title) +
        "</span>" +
        plain(question) +
        "</a>"
      );
    })
    .join("");
  return (
    '<div class="study-companion" data-model="' +
    id +
    '">' +
    "<details><summary>本节名词速查</summary><dl>" +
    definitions +
    "</dl></details>" +
    (links
      ? '<h2>换个角度想一想</h2><div class="study-next">' + links + "</div>"
      : "") +
    "</div>"
  );
}

export function chapterOptions(models: Model[]) {
  const options = [...new Set(models.map((m) => m.chapter))]
    .sort((a, b) => a - b)
    .map((n) => '<option value="' + n + '">' + chapter(n) + "</option>")
    .join("");
  return '<option value="">全部章节</option>' + options;
}

export function library(
  root: HTMLElement,
  models: Model[],
  place?: { query: string; chapter: string; glossary: boolean },
) {
  const byId = new Map(models.map((m) => [m.id, m]));
  const prepare = (m: Model, markup: string, ...content: string[]) => ({
    markup,
    chapter: String(m.chapter),
    key: studyKey(chapter(m.chapter), m.title, ...content),
  });
  const lessons = methods.map((m) =>
    prepare(byId.get(m.model)!, lesson(m, true), m.title, ...m.steps),
  );
  const words = models.flatMap((m) =>
    (guide[m.id]?.words ?? []).map(([name, description]) => {
      const markup =
        '<details class="study-word"><summary>' +
        plain(name) +
        "</summary><p>" +
        plain(description) +
        '</p><a href="#' +
        m.id +
        '">' +
        icon("play") +
        plain(m.title) +
        "</a></details>";
      return prepare(m, markup, name, description);
    }),
  );
  root.innerHTML = `<div class="study-filter" role="search" aria-label="方法与名词">
    <div class="segments" role="group" aria-label="查阅类型">
      <button aria-pressed="true">解题方法</button><button aria-pressed="false">名词速查</button>
    </div>
    <div class="study-fields">
      <input type="search" placeholder="输入关键词或公式" aria-label="搜索方法和名词" enterkeyhint="search">
      <select class="study-chapter" aria-label="筛选章节">${chapterOptions(models)}</select>
      <button class="study-clear">清空筛选</button>
    </div>
    <div class="study-tally"><p class="study-total" role="status" aria-atomic="true"></p>
      <small>多个关键词用空格分开</small></div>
  </div>
  <p class="study-empty" hidden>没有匹配的内容。请换个关键词，或清空筛选。</p>
  <div class="study-results"></div><div class="study-results" hidden></div>`;

  const input = root.querySelector("input")!;
  const scope = root.querySelector("select")!;
  const empty = root.querySelector<HTMLElement>(".study-empty")!;
  const total = root.querySelector<HTMLElement>(".study-total")!;
  const switches = root.querySelectorAll<HTMLButtonElement>(".segments button");
  const lists = root.querySelectorAll<HTMLElement>(".study-results");
  const groups = [lessons, words];
  let index = 0;
  function filter() {
    const match = studyQuery(input.value);
    const list = lists[index];
    const entries = groups[index];
    // Build each list once. Keep expanded derivations open while narrowing the search.
    if (!list.childElementCount)
      list.innerHTML = entries.map((e) => e.markup).join("");
    let count = 0;
    entries.forEach((row, i) => {
      const shown =
        (!scope.value || row.chapter === scope.value) && match(row.key);
      (list.children[i] as HTMLElement).hidden = !shown;
      if (shown) count++;
    });
    total.textContent = "共 " + count + (index ? " 个名词" : " 种方法");
    empty.hidden = count > 0;
  }
  switches.forEach((btn, i) => {
    btn.onclick = () => {
      index = i;
      switches.forEach((b, k) => {
        b.setAttribute("aria-pressed", String(i === k));
        lists[k].hidden = i !== k;
      });
      filter();
    };
  });
  input.oninput = scope.onchange = filter;
  root.querySelector<HTMLButtonElement>(".study-clear")!.onclick = () => {
    input.value = scope.value = "";
    filter();
    input.focus({ preventScroll: true });
  };
  if (place) {
    input.value = place.query;
    scope.value = place.chapter;
  }
  filter();
  if (place?.glossary) switches[1].click();
}
