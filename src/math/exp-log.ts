export function validBase(a: number) {
  return Number.isFinite(a) && a > 0 && a !== 1;
}

export function expLog(a: number) {
  if (!validBase(a)) throw new RangeError("底数必须大于 0 且不等于 1。");
  const lnBase = Math.log(a);
  return {
    a,
    increasing: a > 1,
    exponential: (x: number) => a ** x,
    logarithm(x: number) {
      if (!Number.isFinite(x) || x <= 0)
        throw new RangeError("对数的真数必须是正实数。");
      return x === 1 ? 0 : Math.log(x) / lnBase;
    },
  };
}

export type ExpLog = ReturnType<typeof expLog>;
