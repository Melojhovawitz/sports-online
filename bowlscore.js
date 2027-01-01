// Ten-pin scoring: marks for each frame and running totals (blank until the bonus balls are known).
function bowlSheet(frames) {
  const rolls = frames.flat(), marks = [], totals = []; let i = 0, sum = 0;
  for (let n=0; n<10; n++) {
    const f = frames[n] || []; let standing = 10, fresh = true;
    marks.push(f.map((p,k) => {
      const first = fresh, clear = p === standing;
      standing = clear ? 10 : standing - p; fresh = clear;
      return clear && first ? 'X' : clear && k ? '/' : p === 0 ? '-' : String(p);
    }).join(' '));
    const a = rolls[i], b = rolls[i+1], c = rolls[i+2], strike = a === 10, spare = !strike && a+b === 10;
    const need = strike || spare ? c : b;
    if (need !== undefined && totals.length === n) { sum += strike || spare ? a+b+c : a+b; totals.push(sum); }
    i += strike ? 1 : 2;
  }
  let partial = 0, j = 0;   // running total so far, used for the winner
  for (let n=0; n<10 && j<rolls.length; n++) {
    const s = rolls[j] === 10, two = rolls[j] + (rolls[j+1] || 0);
    partial += s || two === 10 ? 10 + (s ? rolls[j+1] || 0 : 0) + (rolls[j+2] || 0) : two;
    j += s ? 1 : 2;
  }
  return {marks, totals, total: partial};
}
if (typeof module !== 'undefined') module.exports = bowlSheet;
