import {
  inverse,
  superscript,
  fractionText,
  type Fraction,
  type Sequence,
  type InverseMode,
} from "../math/sequences.ts";

export const indexLabel = (k: number) =>
  String(k).replace(/[0-9]/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[Number(d)]);
const group = (s: string) =>
  s.startsWith("−") || s.includes("/") ? "(" + s + ")" : s;

// Round (p/den)^(1/d) after scaling it into [100000, 1000000).
// Compare each half-step exactly, even when the floating root lands on
// the wrong side. The upper endpoint allows a carry to the next power of 10.
function roundedDigits(p: bigint, den: bigint, d: bigint) {
  if (d === 1n) return Number((2n * p + den) / (2n * den));
  const scaled = 2n ** d * p;
  let lo = 100000n,
    hi = 1000000n;
  while (lo < hi) {
    const m = (lo + hi + 1n) / 2n;
    if ((2n * m - 1n) ** d * den <= scaled) lo = m;
    else hi = m - 1n;
  }
  return Number(lo);
}

function roundedFraction({ num, den }: Fraction, degree = 1) {
  if (!num) return "0";
  let p = num < 0n ? -num : num;
  const d = BigInt(degree);
  let exp = Math.floor((String(p).length - String(den).length) / degree);
  // The digit counts give the exponent or one above it. Put six digits
  // before the decimal point, then round once, including a possible carry.
  if (exp <= 5) p *= 10n ** (BigInt(5 - exp) * d);
  else den *= 10n ** (BigInt(exp - 5) * d);
  if (p < 100000n ** d * den) {
    p *= 10n ** d;
    exp--;
  }
  let digits = roundedDigits(p, den, d);
  if (digits === 1000000) {
    digits = 100000;
    exp++;
  }
  const sign = num < 0n ? "−" : "";
  return (
    sign +
    (exp > 5 || exp < -3
      ? digits / 100000 + "×10" + superscript(exp)
      : String(digits / 10 ** (5 - exp)))
  );
}

export function readValue(q: Fraction) {
  const exact = fractionText(q);
  return exact.length <= 10 ? exact : "≈" + roundedFraction(q);
}
const result = (q: Fraction) => {
  const s = readValue(q);
  return s.startsWith("≈") ? " ≈ " + s.slice(1) : " = " + s;
};

function classification(s: Sequence) {
  if (s.classification === "zeroFirst")
    return "首项为零，乘法递推得到全零列。相邻项的比为 0/0，无定义，不是等比数列。";
  if (s.classification === "zeroRatio")
    return "乘数为零，从第二项起全为零。首对相邻项的比为零，不是等比数列。";
  const sign = s.trend === "up" ? "正" : "负";
  const effect = s.trend === "up" ? "递增" : "递减";
  if (s.kind === "arithmetic") {
    if (!s.step.num)
      return s.first.num
        ? "公差为零，各项恒等于非零首项。它也是公比为 1 的等比数列。"
        : "公差和首项都为零。全零列是等差数列，但相邻项不能作商。";
    return "相邻两项的差恒为公差 d，d 为" + sign + "，等差数列" + effect + "。";
  }
  if (s.trend === "constant")
    return "公比为 1，各项恒等于非零首项。求和要直接用项数乘首项。";
  if (s.trend === "alternate")
    return s.step.num === -s.step.den
      ? "公比为 −1，相邻两项互为相反数。前偶数项的和为零，前奇数项的和为首项。"
      : "公比为负，每次乘法改变符号。各项正负交替，整个等比数列不单调。";
  return (
    "公比为正，各项与首项同号。相邻项之差 aₖ(q − 1) 为" +
    sign +
    "，数列" +
    effect +
    "。"
  );
}

export function lesson(s: Sequence, k: number) {
  const row = s.rows[k - 1];
  const a = fractionText(s.first),
    d = fractionText(s.step);
  const term = readValue(row.term),
    sum = readValue(row.sum);
  const ai = "a" + indexLabel(k),
    si = "S" + indexLabel(k);
  const arithmetic = s.kind === "arithmetic";
  let formula: string, termRule: string, sumRule: string;
  if (arithmetic) {
    formula = "aₖ = a₁ + (k − 1)d";
    termRule =
      ai + " = " + a + " + " + (k - 1) + " × " + group(d) + result(row.term);
    sumRule = si + " = " + k + " × (a₁ + " + ai + ")/2" + result(row.sum);
  } else if (!s.first.num || !s.step.num) {
    formula = !s.first.num ? "aₖ = 0" : "aₖ = 0（k ≥ 2）";
    termRule =
      k === 1
        ? "直接取首项 a₁ = " + a
        : ai + " = a" + indexLabel(k - 1) + " × " + group(d) + " = 0";
    sumRule = si + " = a₁ = " + a;
  } else {
    formula = "aₖ = a₁qᵏ⁻¹";
    termRule =
      ai +
      " = " +
      group(a) +
      " × " +
      group(d) +
      superscript(k - 1) +
      result(row.term);
    sumRule =
      s.step.num === s.step.den
        ? si + " = " + k + " × " + group(a) + result(row.sum)
        : si + " = a₁(1 − q" + superscript(k) + ")/(1 − q)" + result(row.sum);
  }
  const prev = k === 1 ? "0" : readValue(s.rows[k - 2].sum);
  const addition = [prev, term, sum].some((x) => x.startsWith("≈"))
    ? "上一步 " + prev + "，本项 " + term + "，累计 " + sum
    : si + " = " + prev + " + " + group(term) + " = " + sum;
  return {
    formula,
    term,
    sum,
    termRule,
    sumRule,
    addition,
    classification: classification(s),
  };
}

export function reverseLesson(
  s: Sequence,
  mode: InverseMode,
  target: Fraction,
) {
  const { kind, first, step, n } = s;
  const known = mode === "step" ? first : step;
  const recovered = inverse(kind, mode, known, target, n);
  const q = kind === "geometric" ? "q" : "d";
  const symbol = mode === "step" ? q : "a₁";
  const conditions =
    (mode === "step" ? "a₁" : q) +
    " = " +
    fractionText(known) +
    "，" +
    (mode === "sum" ? "S" : "a") +
    indexLabel(n) +
    " = " +
    fractionText(target);
  function explain() {
    switch (recovered.reason) {
      case "zeroTerm":
        if (mode === "sum")
          return step.num === step.den
            ? "q = 1，Sₙ = na₁。因 n ≥ 1，零和要求 a₁ = 0，不符合等比定义。"
            : "(1 − qⁿ)/(1 − q) 非零，Sₙ = 0 要求 a₁ = 0，不符合等比定义。";
        return "此条件要求至少一项为零，与等比数列各项非零的条件矛盾。";
      case "zeroRatio":
        return "教材中的公比必须非零。乘法递推可以继续，但不能按等比数列反求。";
      case "same":
        return (
          "只知同一个首项，" +
          (kind === "geometric" ? "任意非零公比" : "任意实数公差") +
          "均可。"
        );
      case "different":
        return "n = 1 时末项就是首项，给定的两个数却不相等。";
      case "negativeEven":
        return (
          "q" + superscript(n - 1) + " = aₙ/a₁ 为负，实数的偶次幂不可能为负。"
        );
      case "cancelled":
        return "q = −1，前 n 项两两抵消。任何非零首项都能使和为零。";
      case "impossibleSum":
        return "q = −1 且 n 为偶数，前 n 项两两抵消，和不能为非零数。";
      case "arithmetic":
        return mode === "step"
          ? "两项相隔 n − 1 步，d = (aₙ − a₁)/(n − 1)。"
          : mode === "first"
            ? "从末项往回退 n − 1 步，a₁ = aₙ − (n − 1)d。"
            : "将等差求和公式除以 n 并移项，a₁ = Sₙ/n − (n − 1)d/2。";
      case "power":
        return (
          "q" +
          superscript(n - 1) +
          " = aₙ/a₁。" +
          (n % 2 === 1
            ? "偶次幂等于正数，保留正负两个公比。"
            : "奇次幂保留底数的正负，实数解唯一。")
        );
      case "divide":
        return (
          "公比非零，可以用末项除以公比的幂，a₁ = aₙ/q" +
          superscript(n - 1) +
          "。"
        );
      case "sum":
        return step.num === step.den
          ? "q = 1，每一项相等，a₁ = Sₙ/n。"
          : "1 − qⁿ ≠ 0，等比求和公式变形为 a₁ = Sₙ(1 − q)/(1 − qⁿ)。";
    }
  }
  const full = recovered.solutions.map((r) => r.expression).join("、");
  const answer =
    recovered.status === "many"
      ? "无穷多解"
      : recovered.status === "none"
        ? "无解"
        : full.length <= 34
          ? symbol + " = " + full
          : symbol +
            " ≈ " +
            recovered.solutions
              .map((r) =>
                r.exact
                  ? roundedFraction(r.exact)
                  : (r.value < 0 ? "−" : "") +
                    roundedFraction(r.radicand, r.degree),
              )
              .join("、");
  return { ...recovered, conditions, rule: explain(), answer, full };
}
