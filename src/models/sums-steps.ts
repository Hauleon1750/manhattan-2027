import { superscript, type Fraction } from "../math/sequences.ts";
import { isOne, minus, plus, type Method, type Study } from "../math/sums.ts";
import { indexLabel as sub, readValue } from "./sequences-lesson.ts";

type Phase =
  | "source"
  | "split"
  | "align"
  | "focus"
  | "cancel"
  | "reduce"
  | "answer"
  | "invalid";
type Step = {
  phase: Phase;
  title: string;
  equation: string;
  detail: string;
  at: number;
  column: number;
  pair?: number;
};
type Column = [string, string, string];
export type Cell = {
  row: number;
  column: number;
  label: string;
  tone: "plain" | "hot" | "crossed" | "result";
};
export type Proof = {
  method: Method;
  n: number;
  width: number;
  labels: Column;
  columns: Column[];
  steps: Step[];
};
const item = (i: number) => "a" + sub(i);
const total = (i: number) => "S" + sub(i);
const U = (i: number) => "U" + sub(i);
const V = (i: number) => "v" + sub(i);
const X = (i: number) => "X" + sub(i);
const coefficient = (i: number) => (i === 1 ? "" : String(i));
const result = (x: Fraction) => {
  const t = readValue(x);
  return t.startsWith("≈") ? " ≈ " + t.slice(1) : " = " + t;
};

export function proof(s: Study): Proof {
  const { method, n, y } = s;
  const p: Proof = {
    method,
    n,
    width: n,
    labels: ["", "", ""],
    columns: [],
    steps: [],
  };
  const add = (
    phase: Phase,
    title: string,
    equation: string,
    detail: string,
    at = 1,
    column = at,
    pair?: number,
  ) => p.steps.push({ phase, title, equation, detail, at, column, pair });
  if (!s.valid) {
    const j = s.zeroFactor;
    add(
      "invalid",
      "先检查分母",
      `b + ${j} = 0`,
      `第 ${s.badIndex} 项用到的分母含 b + ${j}，代入 b = −${j} 后为零。即使分子也为零，原式仍无定义，不能先约分。` +
        (s.badIndex === 1
          ? "请调整 b。"
          : `请调整 b，或缩短至前 ${s.badIndex - 1} 项。`),
      s.badIndex,
    );
    return p;
  }
  const columns = (
    labels: Column,
    count: number,
    make: (k: number) => Column,
  ) => {
    p.labels = labels;
    p.width = count;
    p.columns = Array.from({ length: count }, (_, i) => make(i + 1));
  };
  const row = (k: number) => s.rows[k - 1];
  const a = (k: number) => item(k) + result(row(k).term);
  const answer = (s.goal === "sum" ? total(n) : item(n)) + result(s.answer);
  const end = (why: string) =>
    add(
      "answer",
      "代入与检验",
      answer,
      why + " 代入得 " + answer + "。",
      n,
      p.width,
    );
  const isUnit = isOne(y);
  const single = () => {
    columns(["初值", "次数", "结果"], 1, () => ["a₁", "0", "a₁"]);
    add(
      "source",
      "先读初值",
      "n = 1",
      "只求第一项，从初值到自身需要零次递推。",
    );
    end("首项已给出，不涉及后续递推式的乘除运算。");
  };
  switch (method) {
    case "group": {
      columns(["原项", "等差", "幂次"], n, (k) => [
        item(k),
        coefficient(k) + "p",
        "q" + superscript(k),
      ]);
      add(
        "source",
        "辨认两组",
        "aₖ = pk + qᵏ",
        "每一项都有两部分。先按下标展开，再用加法交换律和结合律，把含 p 的项与 q 的幂分别收集。",
      );
      for (let k = 1; k <= n; k++) {
        const line =
          item(k) + " = " + coefficient(k) + "p + q" + superscript(k);
        add(
          "focus",
          "分出第 " + k + " 项",
          line,
          "把 " +
            coefficient(k) +
            "p 放进等差组，把 q" +
            superscript(k) +
            " 放进幂次组。两部分相加还原原项，" +
            a(k) +
            "。",
          k,
        );
      }
      add(
        "reduce",
        "先算等差组",
        n === 1 ? "p × 1 = p" : "p(1 + ⋯ + n) = pn(n + 1)/2",
        "正序与倒序相加，每列都是 n + 1，共 n 列。两排合计后除以 2，再乘系数 p。",
        n,
      );
      const geo = !y.num
        ? "q = 0，所有幂次项均为零。"
        : isUnit
          ? "q = 1，每项都等于 1，逐项相加得到 n。"
          : "幂次组记作 G。用 G 减去 qG，中间的同次幂抵消，(1 − q)G = q − qⁿ⁺¹。因 q ≠ 1，可除以 1 − q。";
      add(
        "reduce",
        "再算幂次组",
        !y.num ? "G = 0" : isUnit ? "G = n" : "G = q(1 − qⁿ)/(1 − q)",
        geo,
        n,
      );
      end("两组不重不漏，Sₙ = pn(n + 1)/2 + G。");
      break;
    }
    case "telescope": {
      columns(["加项", "减项", "保留"], n + 1, (k) => [
        k <= n ? U(k) : "",
        k > 1 ? "−" + U(k) : "",
        k === 1 ? U(1) : k === n + 1 ? "−" + U(k) : "0",
      ]);
      add(
        "source",
        "找相邻分母",
        "Uₖ = c/(k + b)",
        "原分母的两因子相差 1。先核对 b + 1 到 b + (n + 1) 都不为零，才可以把原项写成相邻两项之差。",
      );
      add(
        "split",
        "每项裂成一差",
        "aₖ = Uₖ − Uₖ₊₁",
        "把右边通分，分子为 c[(k + b + 1) − (k + b)] = c，分母恰为原来的两个因子的积。",
      );
      add(
        "align",
        "下行右移一列",
        n === 1 ? "U₁ − U₂" : "−Uₖ 与 Uₖ 对齐",
        n === 1
          ? "仅有第一项，U₁ 与 −U₂ 没有同下标搭档，都要保留。"
          : "移动只整理位置，同下标的 Uₖ 和 −Uₖ 互为相反数。加减号表示运算，Uₖ 本身也可为负或为零。",
      );
      for (let j = 2; j <= n; j++) {
        const u = U(j);
        add(
          "focus",
          "找相反数",
          u + " 与 −" + u,
          `第 ${j - 1} 项拆出的 −${u} 和第 ${j} 项拆出的 ${u} 相加为零。先确认下标和正负号。`,
          j,
          j,
          j - 1,
        );
        add(
          "cancel",
          "消去这一对",
          u + " − " + u + " = 0",
          "这一列的和为零，不改变总和。保留两端未找到搭档的项。",
          j,
          j,
          j - 1,
        );
      }
      add(
        "reduce",
        "检查左右边界",
        "Sₙ = U₁ − Uₙ₊₁",
        "第一项留下 U₁，最后一项留下 −Uₙ₊₁。负号来自最后一次拆分。",
        n,
        n + 1,
      );
      end("将 Uₖ 还原为 c/(k + b)，Sₙ = c/(1 + b) − c/(n + 1 + b)。");
      break;
    }
    case "shift": {
      columns(["Sₙ", "qSₙ", "相减"], n + 1, (k) => [
        k <= n ? coefficient(k) + X(k - 1) : "",
        k > 1 ? coefficient(k - 1) + X(k - 1) : "",
        k <= n ? X(k - 1) : "−" + coefficient(n) + X(n),
      ]);
      add(
        "source",
        "标记相同幂次",
        "X₀ = c，Xⱼ₊₁ = qXⱼ",
        "从 X₀ = c 开始，每步乘 q。原项 aₖ = kXₖ₋₁，系数依次增加 1。首项直接取 c。",
      );
      add(
        "split",
        "整行乘以 q",
        "kXₖ₋₁ × q = kXₖ",
        "整式乘 q，每个 X 的下标加 1，前面的整数系数不变。第二行此时还没有与同下标的项对齐。",
      );
      add(
        "align",
        "将第二行右移一列",
        "Sₙ − qSₙ = (1 − q)Sₙ",
        "按 X 的下标排成竖列，第一列和最后一列各只有一项。相减时每一列都用上行减下行。",
      );
      for (let k = 1; k <= n + 1; k++) {
        const u = X(k - 1),
          i = Math.min(k, n);
        const eq =
          k === 1
            ? "X₀ − 0 = X₀"
            : k === n + 1
              ? "0 − " + coefficient(n) + u + " = −" + coefficient(n) + u
              : coefficient(k) + u + " − " + coefficient(k - 1) + u + " = " + u;
        const detail =
          k === 1
            ? "第一列只有上行的 X₀，保留正号。"
            : k === n + 1
              ? "最后一列只有下行的 " +
                coefficient(n) +
                u +
                "。它被整体减去，必须保留负号。"
              : "本列的 X 下标相同。系数相减为 " +
                k +
                " − " +
                (k - 1) +
                " = 1，所以只剩一个 " +
                u +
                "。";
        add("focus", "第 " + k + " 列相减", eq, detail, i, k);
      }
      add(
        "reduce",
        "合并各列",
        "(1 − q)Sₙ = G − nXₙ",
        "把 X₀ 到 Xₙ₋₁ 之和记作 G。逐列相减后还要减去 nXₙ。",
        n,
        n + 1,
      );
      if (isUnit) {
        add(
          "reduce",
          "检查除数",
          "q = 1，左右都是零",
          "此时 1 − q = 0，不能除以零。回到原项，aₖ = ck，改用等差数列求和。",
          n,
          n + 1,
        );
        end("用首尾配对，Sₙ = cn(n + 1)/2。");
      } else if (!y.num) {
        end("q = 0 时只有首项可能非零，第二项起均为零，Sₙ = c。");
      } else {
        add(
          "reduce",
          "再消去幂次",
          "G = c(1 − qⁿ)/(1 − q)",
          "由 G − qG = X₀ − Xₙ = c(1 − qⁿ)，且 1 − q 不为零，先解出 G。",
          n,
        );
        end("代回并再除以 1 − q，Sₙ = [c(1 − qⁿ)/(1 − q) − ncqⁿ]/(1 − q)。");
      }
      break;
    }
    case "reverse": {
      columns(["顺序", "倒序", "相加"], n, (k) => [
        item(k),
        item(n + 1 - k),
        "T",
      ]);
      add(
        "source",
        "写出原顺序",
        "aₖ = c + (k − 1)d",
        "原数列从 c 起，每项增加 d。先按原下标顺序写出前 n 项。",
      );
      add(
        "split",
        "同一笔和倒写",
        "T = a₁ + aₙ",
        "第二排从末项写到首项，两排的和各是 Sₙ。同一列的两个下标相加都为 n + 1。",
      );
      for (let k = 1; k <= n; k++) {
        const j = n + 1 - k;
        const pairTotal = plus(row(k).term, row(j).term);
        const eq = item(k) + " + " + item(j) + " = T";
        const part =
          k === j
            ? "中间项在两排各出现一次，合计两次。"
            : "一项从首项走了 " +
              (k - 1) +
              " 步，另一项走了 " +
              (j - 1) +
              " 步。";
        add(
          "focus",
          "配第 " + k + " 对",
          eq,
          part +
            "两项共含 n − 1 个公差，T = 2c + (n − 1)d" +
            result(pairTotal) +
            "。",
          k,
          k,
          j,
        );
      }
      add(
        "reduce",
        "两排共计 n 对",
        "2Sₙ = nT",
        "每列的和相等。共有 n 列，每一项又恰好被计算了两次。",
        n,
      );
      end("两边除以 2，Sₙ = n[2c + (n − 1)d]/2。");
      break;
    }
    case "add":
    case "multiply": {
      const product = method === "multiply";
      if (n === 1) {
        single();
        break;
      }
      if (product) {
        columns(["分子", "分母", "乘到"], n - 1, (j) => [
          V(j + 1),
          V(j),
          item(j + 1),
        ]);
        add(
          "source",
          "写出各乘数",
          "vₖ = k + b",
          "第 k 步把当前项乘以 vₖ₊₁/vₖ。先检查所有分母 v₁ 至 vₙ₋₁ 均不为零。",
        );
        add(
          "split",
          "把乘数逐个相乘",
          n === 2 ? "a₂ = c × (v₂/v₁)" : "aₙ = c × (v₂/v₁) × ⋯ × (vₙ/vₙ₋₁)",
          "第一项到第 n 项共乘 n − 1 次。这里直接展开乘法递推，不把相邻的数列项相除，首项为零也成立。",
        );
      } else {
        columns(["后项", "负前项", "相差"], n - 1, (j) => [
          item(j + 1),
          "−" + item(j),
          coefficient(j) + "p+1",
        ]);
        add(
          "source",
          "写出各次增加量",
          "aₖ₊₁ − aₖ = pk + 1",
          "从首项到第 n 项共走 n − 1 步，把每一步的增量写出来。",
        );
        add(
          "split",
          "逐个加上差式",
          "aₙ − a₁ = ∑(pk + 1)",
          "∑ 表示把指定项依次加起来。这里 k 从 1 取到 n − 1，左边相邻两式中，前式的后项与后式的负前项互为相反数。",
        );
      }
      for (let j = 2; j < n; j++) {
        const u = product ? V(j) : item(j);
        add(
          "focus",
          product ? "核对相邻因子" : "核对相邻项",
          product ? u + " 与 " + u : u + " 与 −" + u,
          product
            ? "第 " +
                (j - 1) +
                " 步的分子等于第 " +
                j +
                " 步的分母 " +
                u +
                "，且该分母不为零。"
            : "第 " +
                (j - 1) +
                " 个差式含 " +
                u +
                "，下一个差式含 −" +
                u +
                "。",
          j,
          j,
          j - 1,
        );
        add(
          "cancel",
          product ? "约去非零因子" : "消去相反数",
          product ? u + "/" + u + " = 1" : u + " − " + u + " = 0",
          product
            ? "相同的非零因子相除为 1，乘以 1 不改变积。"
            : "这两项合为零，不改变全部差式的和。",
          j,
          j,
          j - 1,
        );
      }
      if (product) {
        add(
          "reduce",
          "留下首分母与末分子",
          "aₙ = c × vₙ/v₁",
          "只余第一步的分母与最后一步的分子。末分子允许为零，因为没有再除以它。",
          n,
          n - 1,
        );
        end("在上述分母均非零时，aₙ = c(n + b)/(1 + b)。");
      } else {
        add(
          "reduce",
          "合并全部增量",
          "aₙ − c = pn(n − 1)/2 + n − 1",
          "1 到 n − 1 相加为 n(n − 1)/2。每个增量里还有一个 1，共有 n − 1 个。",
          n,
          n - 1,
        );
        end("把首项加回，aₙ = c + pn(n − 1)/2 + n − 1。");
      }
      break;
    }
    case "construct": {
      const h = s.fixed;
      columns(
        h ? ["原项", "平移", "还原"] : ["原项", "增加", "通项"],
        n,
        (k) => [
          item(k),
          h ? "b" + sub(k) : String(2 * (k - 1)),
          h ? "h+b" + sub(k) : "c+" + 2 * (k - 1),
        ],
      );
      add(
        "source",
        "先看首项和乘数",
        "a₁ = c，aₖ₊₁ = qaₖ + 2",
        "希望找一个常数 h，让每项都减去它之后，递推关系中不再有额外的常数项。",
      );
      if (h) {
        add(
          "split",
          "求不变的数",
          "h = qh + 2",
          "解 (1 − q)h = 2。因 q ≠ 1，可以除以 1 − q，h = 2/(1 − q)" +
            result(h) +
            "。",
        );
        add(
          "split",
          "构造新数列",
          "bₖ = aₖ − h",
          "从递推式两边减去 h，aₖ₊₁ − h = q(aₖ − h)，所以 b₁ = c − h，bₖ₊₁ = qbₖ。",
        );
        if (!minus(s.x, h).num)
          add(
            "split",
            "先辨别零列",
            "c = h，bₖ = 0",
            "初值平移后为零，反复乘 q 仍为零。全零列不符合教材等比数列的定义，原数列恒为 h。",
          );
        else if (!y.num)
          add(
            "split",
            "单看乘数为零",
            "q = 0，aₖ₊₁ = 2",
            "从第二项起都等于 2。新数列含零项，不能按相邻项之比称它为等比数列。",
          );
        else
          add(
            "split",
            "连续相乘",
            "bₖ = (c − h)qᵏ⁻¹",
            "首项 c − h 与公比 q 都不为零。新数列为等比数列，从第一项到第 k 项要乘 k − 1 次 q。",
          );
      } else {
        add(
          "split",
          "直接转为等差",
          "q = 1，aₖ₊₁ − aₖ = 2",
          "不能除以 1 − q。此时相邻两项之差恒为 2，是公差为 2 的等差数列。",
        );
      }
      for (let k = 1; k <= n; k++) {
        const delta = h ? minus(row(k).term, h) : null;
        const reason = delta
          ? "平移后 b" + sub(k) + result(delta) + "。加回 h 还原原项，"
          : "从首项出发，累计增加 " + 2 * (k - 1) + "，";
        add(
          "focus",
          "还原第 " + k + " 项",
          h ? item(k) + " = h + b" + sub(k) : item(k) + " = c + " + 2 * (k - 1),
          reason + a(k) + "。",
          k,
        );
      }
      end(
        !h
          ? "通项为 aₙ = c + 2(n − 1)。"
          : !y.num
            ? "首项为 c，从第二项起均为 2。"
            : "先算平移后的第 n 项，再加回 h，aₙ = h + (c − h)qⁿ⁻¹。",
      );
      break;
    }
    case "recover": {
      columns(["前缀和", "减去", "单项"], n, (k) => [
        total(k),
        k === 1 ? "0" : total(k - 1),
        item(k),
      ]);
      add(
        "source",
        "先查已知和的范围",
        "Sₖ = pk² + c，k ≥ 1",
        "和的公式只对正整数下标给出。空和 S₀ 约定为 0，不能直接把 k = 0 代入题给公式。",
      );
      add(
        "focus",
        "单列首项",
        "a₁ = S₁ = p + c",
        "n = 1 时前一项和为空和。首项就是 S₁，" + a(1) + "。",
      );
      add(
        "split",
        "相邻两和相减",
        "aₙ = Sₙ − Sₙ₋₁",
        "当 n ≥ 2，两个正整数下标都能使用题给公式。Sₙ 与 Sₙ₋₁ 共有的前 n − 1 项相减后消去。",
      );
      for (let k = 2; k <= n; k++) {
        add(
          "focus",
          "相减取第 " + k + " 项",
          item(k) + " = " + total(k) + " − " + total(k - 1),
          `相减时两个常数 c 抵消。${k}² − ${k - 1}² = ${2 * k - 1}，所以 ${a(k)}。`,
          k,
          k,
          k - 1,
        );
      }
      add(
        "reduce",
        s.x.num ? "用平方差化简" : "两和均为常数",
        s.x.num ? "aₙ = p(2n − 1)，n ≥ 2" : "aₙ = c − c = 0，n ≥ 2",
        s.x.num
          ? "因为 n² − (n − 1)² = [n − (n − 1)][n + (n − 1)] = 2n − 1，所以差分后只剩一次式。"
          : "p = 0 时，每个正整数下标的前缀和都等于 c。首项为 c，从第二项起相邻两和之差恒为 0。",
        n,
      );
      end(
        !y.num
          ? "c = 0，代入 n = 1 也得到 p，可以合并为一个公式。"
          : "c ≠ 0。第一项为 p + c，从第二项起为 p(2n − 1)，不能省略首项的例外。",
      );
      break;
    }
  }
  return p;
}

export function frameForTerm(p: Proof, k: number) {
  const chosen = p.steps.findIndex((f) => f.at === k && f.phase === "focus");
  return chosen >= 0
    ? chosen
    : Math.max(
        0,
        p.steps.findIndex((f) => f.at === k),
      );
}

export function frameAt(p: Proof, index: number) {
  const step = p.steps[index],
    cells: Cell[] = [];
  const { phase, column } = step;
  const shifted = p.method === "shift" || p.method === "telescope";
  const diagonal = p.method === "add" || p.method === "multiply";
  const done = phase === "reduce" || phase === "answer";
  const focusing = phase === "focus",
    crossing = phase === "cancel";
  p.columns.forEach((entries, i) => {
    const j = i + 1;
    entries.forEach((label, row) => {
      if (!label || (row > 0 && phase === "source")) return;
      const offset = shifted && row === 1 && phase === "split" ? 1 : 0;
      if (!done) {
        if (row === 2 && !diagonal) {
          if (p.method === "telescope") {
            if (j === 1 || j > p.n || j > column || (j === column && !crossing))
              return;
          } else if (p.method === "recover" && phase === "split") {
            if (j > 1) return;
          } else if (!focusing || j > column) return;
        }
        if (row === 1 && p.method === "group" && j > column) return;
      }
      let tone: Cell["tone"] = row === 2 ? "result" : "plain";
      if (row < 2) {
        if (diagonal || p.method === "telescope") {
          const key = diagonal && row === 0 ? j + 1 : j;
          if (key >= 2 && key <= (diagonal ? p.n - 1 : p.n)) {
            if (
              done ||
              (focusing && key < column) ||
              (crossing && key <= column)
            )
              tone = "crossed";
            else if (focusing && key === column) tone = "hot";
          } else if (done) tone = "hot";
        } else if (focusing && j === column) tone = "hot";
      }
      cells.push({ row, column: j - offset, label, tone });
    });
  });
  return { ...step, cells };
}
export type Frame = ReturnType<typeof frameAt>;
