export interface TableauData {
  basis: number[];       
  cb: number[];         
  rows: number[][];      
  objRow: number[];      
}

export interface LPProblem {
  n: number;
  m: number;
  c: number[];         
  A: number[][];        
  b: number[];           
}

export type ProblemType = 'optimal' | 'infeasible' | 'unbounded';

export interface GenerationResult {
  problem: LPProblem;
  tableaux: TableauData[];   
  optimalX?: number[];      
  optimalValue?: number;    
  pivotInfo: { entering: string; leaving: string }[];
  error?: string;
  message?: string;          
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function cloneTableau(t: TableauData): TableauData {
  return {
    basis: [...t.basis],
    cb: [...t.cb],
    rows: t.rows.map(row => [...row]),
    objRow: [...t.objRow],
  };
}

function pivot(
  tableau: TableauData,
  pivotRow: number,
  pivotCol: number,
  originalC: number[]
): TableauData {
  const m = tableau.rows.length;
  const totalVars = tableau.rows[0].length - 1; 
  let newRows = tableau.rows.map(row => [...row]);
  let newObjRow = [...tableau.objRow];
  let newBasis = [...tableau.basis];
  let newCb = [...tableau.cb];

  const p = newRows[pivotRow][1 + pivotCol];
  if (Math.abs(p) < 1e-9) throw new Error('Zero pivot element');

  for (let j = 0; j <= totalVars; j++) {
    newRows[pivotRow][j] /= p;
  }

  for (let i = 0; i < m; i++) {
    if (i === pivotRow) continue;
    const factor = newRows[i][1 + pivotCol];
    for (let j = 0; j <= totalVars; j++) {
      newRows[i][j] -= factor * newRows[pivotRow][j];
    }
  }

  const objFactor = newObjRow[1 + pivotCol];
  for (let j = 0; j <= totalVars; j++) {
    newObjRow[j] -= objFactor * newRows[pivotRow][j];
  }

  newBasis[pivotRow] = pivotCol;
  newCb[pivotRow] = originalC[pivotCol];

  return {
    basis: newBasis,
    cb: newCb,
    rows: newRows,
    objRow: newObjRow,
  };
}

export function varLabel(idx: number, n: number): string {
  if (idx < n) return `x${idx + 1}`;
  const slackIdx = idx - n;
  return `s${slackIdx + 1}`;
}

function generateOptimalLP(
  n: number,
  m: number,
  x: number[],
  F: number | undefined,
  minC: number,
  maxC: number,
  minA: number,
  maxA: number
): GenerationResult {
  if (x.length !== n) return { error: `Вектор x должен иметь длину ${n}` } as any;
  if (!x.every(v => v >= 0)) return { error: 'Все компоненты x ≥ 0' } as any;
  const positiveIndices = x.map((v,i) => v > 0 ? i : -1).filter(i => i !== -1);
  if (positiveIndices.length !== m)
    return { error: `Должно быть ровно ${m} положительных компонент` } as any;

  const B = [...positiveIndices];
  const v = B.map(i => x[i]);

  let Cb: number[];
  if (F === undefined) {
    Cb = B.map(() => randInt(minC, maxC));
    F = Cb.reduce((sum, c, i) => sum + c * v[i], 0);
  } else {
    const sumV = v.reduce((s, vi) => s + vi, 0);
    if (F < sumV) return { error: `F должно быть ≥ ${sumV}` } as any;
    Cb = new Array(m).fill(minC);
    let curF = sumV * minC;
    while (curF < F) {
      const r = randInt(0, m-1);
      if (Cb[r] < maxC) { Cb[r]++; curF += v[r]; }
      else break;
    }
    if (curF !== F) {
      Cb[m-1] += F - curF;
    }
  }

  const totalVars = n + m;
  const originalC: number[] = new Array(totalVars).fill(0);
  B.forEach((bi, r) => { originalC[bi] = Cb[r]; });

  const rows: number[][] = [];
  for (let r=0; r<m; r++) {
    const row = new Array(1+totalVars).fill(0);
    row[0] = v[r];             
    row[1 + B[r]] = 1;              
    row[1 + n + r] = 1;          
    rows.push(row);
  }

  const nonBasicStructural: number[] = [];
  for (let j=0; j<n; j++) {
    if (B.includes(j)) continue;
    nonBasicStructural.push(j);
    for (let r=0; r<m; r++) {
      rows[r][1+j] = randInt(minA, maxA);
    }
  }

  for (const j of nonBasicStructural) {
    let z = 0;
    for (let r=0; r<m; r++) z += Cb[r] * rows[r][1+j];
    const cj = randInt(minC, Math.min(z, maxC));
    originalC[j] = cj;
  }

  const objRow: number[] = new Array(1+totalVars).fill(0);
  objRow[0] = F!;
  for (let p=0; p<totalVars; p++) {
    let z_p = 0;
    for (let r=0; r<m; r++) z_p += Cb[r] * rows[r][1+p];
    objRow[1+p] = z_p - originalC[p];
  }

  const finalTableau: TableauData = {
    basis: [...B],
    cb: [...Cb],
    rows,
    objRow,
  };

  const revTableaux = [cloneTableau(finalTableau)];
  for (let k=0; k<m; k++) {
    const cur = cloneTableau(revTableaux[revTableaux.length-1]);
    const sCol = n + k;
    let pivotRow = -1;
    for (let r=0; r<m; r++) {
      if (Math.abs(cur.rows[r][1+sCol]) > 1e-9) { pivotRow = r; break; }
    }
    if (pivotRow === -1) return { error: 'Обратный шаг невозможен' } as any;
    const newTab = pivot(cur, pivotRow, sCol, originalC);
    revTableaux.push(newTab);
  }
  const forwardTableaux = revTableaux.reverse();

  const init = forwardTableaux[0];
  const A: number[][] = [];
  const b: number[] = [];
  for (let r=0; r<m; r++) {
    A.push(init.rows[r].slice(1, 1+n));
    b.push(init.rows[r][0]);
  }
  const c: number[] = originalC.slice(0, n);

  const pivotInfo: { entering: string; leaving: string }[] = [];
  for (let step=1; step<=m; step++) {
    const prev = forwardTableaux[step-1].basis;
    const next = forwardTableaux[step].basis;
    const enteringIdx = next.find(v => !prev.includes(v));
    const leavingIdx = prev.find(v => !next.includes(v));
    pivotInfo.push({
      entering: enteringIdx !== undefined ? varLabel(enteringIdx, n) : '?',
      leaving: leavingIdx !== undefined ? varLabel(leavingIdx, n) : '?',
    });
  }

  return {
    problem: { n, m, c, A, b },
    tableaux: forwardTableaux,
    optimalX: [...x],
    optimalValue: F!,
    pivotInfo,
  };
}

function generateInfeasibleLP(
  n: number,
  m: number,
  minC: number,
  maxC: number,
  minA: number,
  maxA: number
): GenerationResult {
  const totalVars = n + m + m;     
  const artStartIdx = n + m;

  const rows: number[][] = [];
  for (let r=0; r<m-1; r++) {
    const row = new Array(1+totalVars).fill(0);
    row[0] = randInt(1, 5);
    for (let j=0; j<n+m; j++) {
      row[1+j] = randInt(minA, maxA);
    }
    row[1 + artStartIdx + r] = 1;   
    rows.push(row);
  }
  const lastRow = new Array(1+totalVars).fill(0);
  lastRow[0] = randInt(2, 6);
  for (let j=0; j<n+m; j++) lastRow[1+j] = 0;
  lastRow[1 + artStartIdx + (m-1)] = 1;
  rows.push(lastRow);

  const objRow = new Array(1+totalVars).fill(0);
  objRow[0] = lastRow[0];
  for (let j=0; j<totalVars; j++) {
    let sum = 0;
    for (let r=0; r<m; r++) sum += rows[r][1+j];
    objRow[1+j] = sum;
  }

  const basis: number[] = [];
  const cb: number[] = [];
  for (let r=0; r<m; r++) {
    basis.push(artStartIdx + r);
    cb.push(1);
  }

  const phase1Final: TableauData = { basis, cb, rows, objRow };

  const revTableaux = [cloneTableau(phase1Final)];
  for (let step=0; step<m-1; step++) {
    const cur = cloneTableau(revTableaux[revTableaux.length-1]);
    let foundCol = -1, foundRow = -1;
    for (let j=0; j<n+m; j++) {
      for (let r=0; r<m-1; r++) {
        if (Math.abs(cur.rows[r][1+j]) > 1e-9) {
          foundCol = j; foundRow = r; break;
        }
      }
      if (foundCol !== -1) break;
    }
    if (foundCol === -1) break;
    const newTab = pivot(cur, foundRow, foundCol, new Array(totalVars).fill(0));
    revTableaux.push(newTab);
  }

  const forwardTableaux = revTableaux.reverse();
  const init = forwardTableaux[0];
  const A: number[][] = [];
  const b: number[] = [];
  for (let r=0; r<m; r++) {
    A.push(init.rows[r].slice(1, 1+n));
    b.push(init.rows[r][0]);
  }
  const c = Array.from({length: n}, () => randInt(minC, maxC));

  const pivotInfo: { entering: string; leaving: string }[] = [];
  for (let i=1; i<forwardTableaux.length; i++) {
    const prev = forwardTableaux[i-1].basis;
    const next = forwardTableaux[i].basis;
    const entering = next.find(v => !prev.includes(v));
    const leaving = prev.find(v => !next.includes(v));
    pivotInfo.push({
      entering: entering !== undefined ? varLabel(entering, n) : '?',
      leaving: leaving !== undefined ? varLabel(leaving, n) : '?',
    });
  }

  return {
    problem: { n, m, c, A, b },
    tableaux: forwardTableaux,
    pivotInfo,
    message: 'Задача не имеет допустимых решений (в оптимальной таблице первого этапа осталась искусственная переменная с положительным значением).',
  };
}

function generateUnboundedLP(
  n: number,
  m: number,
  minC: number,
  maxC: number,
  minA: number,
  maxA: number
): GenerationResult {
  const totalVars = n + m;
  const rows: number[][] = [];
  const basis: number[] = [];
  const cb: number[] = [];
  for (let r=0; r<m; r++) {
    basis.push(r);
    cb.push(randInt(minC, maxC));
    const row = new Array(1+totalVars).fill(0);
    row[0] = randInt(5, 15);
    row[1+r] = 1;
    for (let j=0; j<n; j++) {
      if (j !== r) row[1+j] = randInt(minA, maxA);
    }
    for (let s=0; s<m; s++) {
      row[1+n+s] = randInt(minA, maxA);
    }
    rows.push(row);
  }

  const unbColIdx = n-1;
  for (let r=0; r<m; r++) {
    rows[r][1+unbColIdx] = -randInt(0, maxA);  
  }

  const originalC: number[] = new Array(totalVars).fill(0);
  for (let r=0; r<m; r++) originalC[basis[r]] = cb[r];
  let z_unb = 0;
  for (let r=0; r<m; r++) z_unb += cb[r] * rows[r][1+unbColIdx];
  originalC[unbColIdx] = z_unb - randInt(1, 5);

  for (let j=0; j<totalVars; j++) {
    if (j === unbColIdx || basis.includes(j)) continue;
    let zj = 0;
    for (let r=0; r<m; r++) zj += cb[r] * rows[r][1+j];
    originalC[j] = randInt(minC, Math.min(zj, maxC));
  }

  const objRow = new Array(1+totalVars).fill(0);
  objRow[0] = cb.reduce((sum, c, i) => sum + c * rows[i][0], 0);
  for (let p=0; p<totalVars; p++) {
    let z_p = 0;
    for (let r=0; r<m; r++) z_p += cb[r] * rows[r][1+p];
    objRow[1+p] = z_p - originalC[p];
  }

  const finalTableau: TableauData = { basis, cb, rows, objRow };

  const revTableaux = [cloneTableau(finalTableau)];
  for (let k=0; k<m; k++) {
    const cur = cloneTableau(revTableaux[revTableaux.length-1]);
    const sCol = n + k;
    let pivotRow = -1;
    for (let r=0; r<m; r++) {
      if (Math.abs(cur.rows[r][1+sCol]) > 1e-9) { pivotRow = r; break; }
    }
    if (pivotRow === -1) return { error: 'Обратный шаг невозможен' } as any;
    const newTab = pivot(cur, pivotRow, sCol, originalC);
    revTableaux.push(newTab);
  }
  const forwardTableaux = revTableaux.reverse();

  const init = forwardTableaux[0];
  const A: number[][] = [];
  const b: number[] = [];
  for (let r=0; r<m; r++) {
    A.push(init.rows[r].slice(1, 1+n));
    b.push(init.rows[r][0]);
  }
  const c: number[] = originalC.slice(0, n);

  const pivotInfo: { entering: string; leaving: string }[] = [];
  for (let i=1; i<=m; i++) {
    const prev = forwardTableaux[i-1].basis;
    const next = forwardTableaux[i].basis;
    const entering = next.find(v => !prev.includes(v));
    const leaving = prev.find(v => !next.includes(v));
    pivotInfo.push({
      entering: entering !== undefined ? varLabel(entering, n) : '?',
      leaving: leaving !== undefined ? varLabel(leaving, n) : '?',
    });
  }

  return {
    problem: { n, m, c, A, b },
    tableaux: forwardTableaux,
    pivotInfo,
    message: `Целевая функция неограничена сверху (переменная ${varLabel(unbColIdx, n)} может быть увеличена до бесконечности, не нарушая ограничений).`,
  };
}

export function generateProblem(
  type: ProblemType,
  n: number,
  m: number,
  x?: number[],
  F?: number,
  ranges?: { cMin?: number; cMax?: number; aMin?: number; aMax?: number }
): GenerationResult {
  const cMin = ranges?.cMin ?? 1;
  const cMax = ranges?.cMax ?? 10;
  const aMin = ranges?.aMin ?? 0;
  const aMax = ranges?.aMax ?? 5;

  switch (type) {
    case 'optimal':
      if (!x) return { error: 'Для оптимальной задачи необходимо задать x' } as any;
      return generateOptimalLP(n, m, x, F, cMin, cMax, aMin, aMax);
    case 'infeasible':
      return generateInfeasibleLP(n, m, cMin, cMax, aMin, aMax);
    case 'unbounded':
      return generateUnboundedLP(n, m, cMin, cMax, aMin, aMax);
    default:
      return { error: 'Неизвестный тип задачи' } as any;
  }
}