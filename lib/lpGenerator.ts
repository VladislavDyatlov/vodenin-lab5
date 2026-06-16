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
  
  export interface GenerationResult {
    problem: LPProblem;
    tableaux: TableauData[];  
    optimalX: number[];
    optimalValue: number;
    pivotInfo: { entering: string; leaving: string }[];
    error?: string;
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
    return idx < n ? `x${idx + 1}` : `s${idx - n + 1}`;
  }
  
  export function generateLP(
    n: number,
    m: number,
    x: number[],
    F?: number
  ): GenerationResult {
    if (x.length !== n) {
      return { error: `Вектор x должен иметь длину ${n}` } as any;
    }
    if (!x.every((v) => v >= 0)) {
      return { error: 'Все компоненты x должны быть неотрицательными' } as any;
    }
    const positiveIndices = x
      .map((val, idx) => (val > 0 ? idx : -1))
      .filter((idx) => idx !== -1);
    if (positiveIndices.length !== m) {
      return {
        error: `Количество положительных компонент x должно быть равно m (${m}), сейчас ${positiveIndices.length}`,
      } as any;
    }
  
    const B = [...positiveIndices]; 
    const v = B.map((i) => x[i]);
  
    let Cb: number[] = [];
    if (F === undefined) {
      Cb = B.map(() => randInt(1, 5));
      F = Cb.reduce((sum, c, i) => sum + c * v[i], 0);
    } else {
      const sumV = v.reduce((s, vi) => s + vi, 0);
      if (F < sumV) {
        return { error: `F должно быть не меньше суммы x_i = ${sumV}` } as any;
      }
      Cb = new Array(m).fill(1);
      let curF = sumV;
      while (curF < F) {
        const r = randInt(0, m - 1);
        Cb[r]++;
        curF += v[r];
      }
      if (curF !== F) {
        Cb = new Array(m).fill(1);
        let partial = Cb.reduce((s, c, i) => s + c * v[i], 0);
        Cb[m - 1] += F - partial;
      }
    }

    const totalVars = n + m;
    const originalC: number[] = new Array(totalVars).fill(0);
    B.forEach((bi, r) => {
      originalC[bi] = Cb[r];
    });

    const rows: number[][] = [];
    for (let r = 0; r < m; r++) {
      const row = new Array(1 + totalVars).fill(0);
      row[0] = v[r];                        
      row[1 + B[r]] = 1;                   
      row[1 + n + r] = 1;
      rows.push(row);
    }
  
    const nonBasicStructural: number[] = [];
    for (let j = 0; j < n; j++) {
      if (B.includes(j)) continue;
      nonBasicStructural.push(j);
      for (let r = 0; r < m; r++) {
        rows[r][1 + j] = randInt(0, 4);
      }
    }
  
    for (const j of nonBasicStructural) {
      let z = 0;
      for (let r = 0; r < m; r++) {
        z += Cb[r] * rows[r][1 + j];
      }
      const cj = randInt(0, z);
      originalC[j] = cj;
    }
  
    const objRow: number[] = new Array(1 + totalVars).fill(0);
    objRow[0] = F!; 
    for (let p = 0; p < totalVars; p++) {
      let z_p = 0;
      for (let r = 0; r < m; r++) {
        z_p += Cb[r] * rows[r][1 + p];
      }
      objRow[1 + p] = z_p - originalC[p];
    }
  
    const finalTableau: TableauData = {
      basis: [...B],
      cb: [...Cb],
      rows,
      objRow,
    };
  
    const revTableaux: TableauData[] = [cloneTableau(finalTableau)];
  
    for (let k = 0; k < m; k++) {
      const cur = cloneTableau(revTableaux[revTableaux.length - 1]);
      const sCol = n + k;
      let pivotRow = -1;
      for (let r = 0; r < m; r++) {
        if (Math.abs(cur.rows[r][1 + sCol]) > 1e-9) {
          pivotRow = r;
          break;
        }
      }
      if (pivotRow === -1) {
        return { error: 'Не удалось выполнить обратный шаг симплекса' } as any;
      }
      const newTab = pivot(cur, pivotRow, sCol, originalC);
      revTableaux.push(newTab);
    }
  
    const forwardTableaux = revTableaux.reverse(); 
  
    const init = forwardTableaux[0];
    const A: number[][] = [];
    const b: number[] = [];
    for (let r = 0; r < m; r++) {
      const rowCoeffs: number[] = [];
      for (let j = 0; j < n; j++) {
        rowCoeffs.push(init.rows[r][1 + j]);
      }
      A.push(rowCoeffs);
      b.push(init.rows[r][0]);
    }

    const c: number[] = [];
    for (let j = 0; j < n; j++) {
      c.push(-init.objRow[1 + j]);
    }
  
    const pivotInfo: { entering: string; leaving: string }[] = [];
    for (let step = 1; step <= m; step++) {
      const prev = forwardTableaux[step - 1].basis;
      const next = forwardTableaux[step].basis;
      const enteringIdx = next.find((v) => !prev.includes(v));
      const leavingIdx = prev.find((v) => !next.includes(v));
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