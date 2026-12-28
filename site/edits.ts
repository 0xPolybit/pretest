export type Edit = { from: number; to: number; insert: string };

/** The parts of `before` to replace to get `after`, in order. Lines the two share are left alone. */
export function edits(before: string, after: string): Edit[] {
  const a = before.split("\n");
  const b = after.split("\n");
  // shared[i][j] is the most lines a.slice(i) and b.slice(j) have in common.
  const shared = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      shared[i][j] = a[i] === b[j] ? shared[i + 1][j + 1] + 1 : Math.max(shared[i + 1][j], shared[i][j + 1]);
    }
  }

  const found: Edit[] = [];
  let from = 0;
  for (let i = 0, j = 0; i < a.length || j < b.length; ) {
    if (i < a.length && a[i] === b[j]) {
      from += a[i].length + 1;
      i++;
      j++;
      continue;
    }
    const [startA, startB] = [i, j];
    while ((i < a.length || j < b.length) && !(i < a.length && a[i] === b[j])) {
      if (j === b.length || (i < a.length && shared[i + 1][j] >= shared[i][j + 1])) i++;
      else j++;
    }
    let old = a.slice(startA, i).join("\n");
    let insert = b.slice(startB, j).join("\n");
    let start = from;
    from += i > startA ? old.length + 1 : 0;
    if (i === startA || j === startB) {
      // Whole lines come and go with the line break before them, so typing never pushes the next line along.
      const lineBreak = (text: string, lines: number) => (lines === 0 ? "" : startA > 0 ? `\n${text}` : `${text}\n`);
      old = lineBreak(old, i - startA);
      insert = lineBreak(insert, j - startB);
      if (startA > 0) start--;
    }
    let head = 0;
    while (head < Math.min(old.length, insert.length) && old[head] === insert[head]) head++;
    let tail = 0;
    while (tail < Math.min(old.length, insert.length) - head && old.at(-1 - tail) === insert.at(-1 - tail)) tail++;
    found.push({ from: start + head, to: start + old.length - tail, insert: insert.slice(head, insert.length - tail) });
  }
  return found;
}
