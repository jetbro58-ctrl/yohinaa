export type DiffLine = { kind: 'same' | 'add' | 'del'; text: string; a?: number; b?: number };

const MAX_CELLS = 4_000_000;

/** Line diff by longest common subsequence; very large inputs degrade to a whole-file replace. */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = before.split('\n');
  const b = after.split('\n');
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const head: DiffLine[] = a.slice(0, start).map((text, i) => ({ kind: 'same', text, a: i + 1, b: i + 1 }));
  const tail: DiffLine[] = a.slice(endA).map((text, i) => ({ kind: 'same', text, a: endA + i + 1, b: endB + i + 1 }));
  const ma = a.slice(start, endA);
  const mb = b.slice(start, endB);
  const mid: DiffLine[] = [];
  if (ma.length * mb.length > MAX_CELLS) {
    ma.forEach((text, i) => mid.push({ kind: 'del', text, a: start + i + 1 }));
    mb.forEach((text, i) => mid.push({ kind: 'add', text, b: start + i + 1 }));
  } else {
    const n = ma.length;
    const m = mb.length;
    const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = ma[i] === mb[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    let i = 0;
    let j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && ma[i] === mb[j]) mid.push({ kind: 'same', text: ma[i], a: start + ++i, b: start + ++j });
      else if (j < m && (i >= n || dp[i][j + 1] >= dp[i + 1][j])) mid.push({ kind: 'add', text: mb[j], b: start + ++j });
      else mid.push({ kind: 'del', text: ma[i], a: start + ++i });
    }
  }
  return [...head, ...mid, ...tail];
}

export function diffStats(lines: DiffLine[]) {
  let add = 0;
  let del = 0;
  for (const l of lines) if (l.kind === 'add') add++;
  else if (l.kind === 'del') del++;
  return { add, del };
}

/** Collapses long unchanged runs, keeping `context` lines around each change. */
export function hunks(lines: DiffLine[], context = 3): (DiffLine | { kind: 'gap'; count: number })[] {
  const keep = new Uint8Array(lines.length);
  lines.forEach((l, i) => {
    if (l.kind === 'same') return;
    for (let k = Math.max(0, i - context); k <= Math.min(lines.length - 1, i + context); k++) keep[k] = 1;
  });
  const out: (DiffLine | { kind: 'gap'; count: number })[] = [];
  let gap = 0;
  lines.forEach((l, i) => {
    if (keep[i]) {
      if (gap) out.push({ kind: 'gap', count: gap });
      gap = 0;
      out.push(l);
    } else gap++;
  });
  if (gap) out.push({ kind: 'gap', count: gap });
  return out;
}
