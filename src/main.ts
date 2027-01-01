import "./style.css";
import { models } from "./models";
import { chapters, chapter, methods } from "./content";
import { icon } from "./ui/icons";
import { readingHistory } from "./ui/reading.ts";
import { keepEditorVisible } from "./ui/editor-viewport.ts";
import { chapterOptions, companion, lesson, library } from "./ui/study.ts";
import type { Model } from "./ui/controls";
const main = document.querySelector("main")!;
const nav = document.querySelector("nav")!;
const visits = readingHistory(main);
keepEditorVisible(main, nav);
const theme = document.querySelector<HTMLButtonElement>("#theme")!;
const system = matchMedia("(prefers-color-scheme: dark)");
let preference: string | null = null;
try {
  preference = localStorage.getItem("manhattan-theme");
} catch {}
function paint() {
  const dark = preference ? preference === "dark" : system.matches;
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  theme.innerHTML = icon(dark ? "sun" : "moon");
  theme.title = dark ? "切换浅色模式" : "切换深色模式";
  theme.setAttribute("aria-label", theme.title);
}
theme.onclick = () => {
  preference =
    document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  try {
    localStorage.setItem("manhattan-theme", preference);
  } catch {}
  paint();
};
system.addEventListener("change", paint);
paint();
const routes = {
  home: "首页",
  catalog: "知识目录",
  models: "模型工厂",
  methods: "方法库",
  lab: "自由实验室",
};
type Page = keyof typeof routes;
const pages = Object.keys(routes) as Page[];
nav.innerHTML = pages
  .map((id) => `<a href="#${id}">${icon(id)}${routes[id]}</a>`)
  .join("");
const hero = `<section class="hero"><div>
<div class="kicker"><span></span>曼哈顿 2027 计划</div>
<h1>数学超级工厂</h1>
<p>在交互实验中，发现数学规律。</p>
<a class="primary" href="#models">${icon("models")}探索模型</a>
<a class="secondary" href="#catalog">${icon("catalog")}知识目录</a></div></section>`;
function featureCards() {
  return (
    '<div class="cards">' +
    models
      .map(
        (m) =>
          `<a class="card" href="#${m.id}"><div class="copy"><small>${chapter(m.chapter)} · ${m.section ?? m.topic}</small><h3>${m.title}</h3><p>${m.description}</p><span>${icon("play")}开始实验</span></div><div class="sketch">${m.preview()}</div></a>`,
      )
      .join("") +
    "</div>"
  );
}
function catalog() {
  return (
    '<div class="catalog">' +
    chapters
      .map((name, i) => {
        const entries = models.filter((m) => m.chapter === i + 1);
        const heading = `<b>${chapter(i + 1)}</b><span>${name}</span>`;
        if (!entries.length)
          return (
            '<div class="chapter">' + heading + "<small>待开发</small></div>"
          );
        return `<details><summary class="chapter">${heading}<small>${entries.length} 个实验</small></summary><div class="links">${entries.map((m) => `<a href="#${m.id}">${icon("play")}${m.section ? m.section + " · " : ""}${m.title}</a>`).join("")}</div></details>`;
      })
      .join("") +
    "</div>"
  );
}
function bar(title: string, link: string, text: string) {
  return `<div class="bar"><h2>${title}</h2><a href="#${link}">${icon(link === "models" ? "grid" : "catalog")}${text}</a></div>`;
}
const intro = (title: string, desc: string) =>
  `<div class="intro"><h1>${title}</h1><p>${desc}</p></div>`;
let dispose: (() => void) | void;
function mount(m: Model, example?: string) {
  dispose?.();
  dispose = m.mount(main.querySelector(".experiment")!, example);
}
function route() {
  const place = visits.enter();
  dispose?.();
  dispose = undefined;
  const [hash, example] = location.hash.slice(1).split("?example=");
  const model = models.find((m) => m.id === hash);
  const active = model ? "models" : (pages.find((p) => p === hash) ?? "home");
  for (const a of nav.querySelectorAll("a")) {
    if (a.hash === "#" + active) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  document.title = (model?.title ?? routes[active]) + " · 数学超级工厂";
  if (model) {
    main.innerHTML =
      `<div class="crumb"><a href="#models">模型工厂</a> / ${chapter(model.chapter)}${model.section ? " · " + model.section : ""}</div><h1>${model.title}</h1><div class="experiment"></div>${companion(model.id, models)}<div class="bar"><h2>相关方法</h2></div>` +
      methods
        .filter((m) => m.model === model.id)
        .map((m) => lesson(m))
        .join("");
    visits.backLink((id) =>
      pages.includes(id as Page) ? routes[id as Page] : "上个实验",
    );
    mount(model, example);
  } else if (active === "home") {
    main.innerHTML =
      hero +
      bar("精选实验", "models", "全部模型") +
      featureCards() +
      bar("知识目录", "catalog", "全部十章") +
      catalog();
  } else if (active === "catalog")
    main.innerHTML =
      intro(routes[active], "共十章，展开已开放的章节进入实验。") + catalog();
  else if (active === "models")
    main.innerHTML =
      intro(routes[active], "选择一个模型，动手验证数学规律。") +
      featureCards();
  else if (active === "methods") {
    main.innerHTML =
      intro(routes[active], "查解法、读释义，再用实验验证。") +
      '<div class="study-library"></div>';
    library(main.querySelector(".study-library")!, models, place);
  } else {
    main.innerHTML =
      `<div class="intro lab-intro"><h1>${routes.lab}</h1><select class="study-chapter" aria-label="选择实验章节">${chapterOptions(models)}</select><p>自由切换实验，切换时参数恢复默认值。</p></div>` +
      '<div class="tabs">' +
      models.map((m) => "<button>" + m.title + "</button>").join("") +
      '</div><div class="experiment"></div><div class="lab-study"></div>';
    const tabs = main.querySelectorAll<HTMLButtonElement>(".tabs button");
    const scope = main.querySelector<HTMLSelectElement>(".study-chapter")!;
    scope.onchange = () => {
      const visible: number[] = [];
      tabs.forEach((btn, i) => {
        btn.hidden = !!scope.value && String(models[i].chapter) !== scope.value;
        btn.classList.remove("last-single");
        if (!btn.hidden) visible.push(i);
      });
      if (visible.length % 2)
        tabs[visible[visible.length - 1]].classList.add("last-single");
      if (!visible.some((i) => tabs[i].getAttribute("aria-pressed") === "true"))
        choose(visible[0]);
    };
    function choose(i: number) {
      tabs.forEach((btn, k) =>
        btn.setAttribute("aria-pressed", String(k === i)),
      );
      mount(models[i]);
      main.querySelector(".lab-study")!.innerHTML = companion(
        models[i].id,
        models,
      );
    }
    tabs.forEach(
      (btn, i) =>
        (btn.onclick = () => {
          if (btn.getAttribute("aria-pressed") !== "true") choose(i);
        }),
    );
    if (tabs.length % 2) tabs[tabs.length - 1].classList.add("last-single");
    choose(place && place.tab >= 0 ? place.tab : 0);
    if (place?.chapter) {
      scope.value = place.chapter;
      scope.dispatchEvent(new Event("change"));
    }
  }
  visits.restore(place);
}
function navigate() {
  if (visits.isCurrent()) return;
  route();
  main.focus({ preventScroll: true });
}
window.addEventListener("popstate", navigate);
window.addEventListener("hashchange", navigate);
route();
