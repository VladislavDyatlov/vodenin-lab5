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

export type ProblemType = "optimal" | "infeasible" | "unbounded";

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
    rows: t.rows.map((row) => [...row]),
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
  const newRows = tableau.rows.map((row) => [...row]);
  const newObjRow = [...tableau.objRow];
  const newBasis = [...tableau.basis];
  const newCb = [...tableau.cb];

  const p = newRows[pivotRow][1 + pivotCol];
  if (Math.abs(p) < 1e-9) throw new Error("Нулевой ведущий элемент");

  for (let j = 0; j <= totalVars; j++) newRows[pivotRow][j] /= p;

  for (let i = 0; i < m; i++) {
    if (i === pivotRow) continue;
    const factor = newRows[i][1 + pivotCol];
    for (let j = 0; j <= totalVars; j++)
      newRows[i][j] -= factor * newRows[pivotRow][j];
  }

  const objFactor = newObjRow[1 + pivotCol];
  for (let j = 0; j <= totalVars; j++)
    newObjRow[j] -= objFactor * newRows[pivotRow][j];

  newBasis[pivotRow] = pivotCol;
  newCb[pivotRow] = originalC[pivotCol];

  return { basis: newBasis, cb: newCb, rows: newRows, objRow: newObjRow };
}

export function varLabel(idx: number, n: number, m: number): string {
  if (idx < n) return `x${idx + 1}`;
  const slackEnd = n + m;
  if (idx < slackEnd) return `s${idx - n + 1}`;
  return `a${idx - slackEnd + 1}`;
}

function obfuscateRows(A: number[][], b: number[]): void {
  const m = A.length;
  for (let step = 0; step < m * 2; step++) {
    const src = randInt(0, m - 1);
    let dst = randInt(0, m - 1);
    if (dst === src) continue;
    const k = randInt(-2, 2);
    if (k === 0) continue;

    let valid = true;
    const newB = b[dst] + k * b[src];
    if (newB < 0) valid = false;

    if (valid) {
      for (let j = 0; j < A[0].length; j++) {
        A[dst][j] += k * A[src][j];
      }
      b[dst] = newB;
    }
  }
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
  if (x.length !== n)
    return { error: `Вектор x должен иметь длину ${n}` } as any;
  if (!x.every((v) => v >= 0)) return { error: "Все компоненты x ≥ 0" } as any;
  const B = x.map((v, i) => (v > 0 ? i : -1)).filter((i) => i !== -1);
  if (B.length !== m)
    return { error: `Должно быть ровно ${m} положительных компонент` } as any;
  const xB = B.map((i) => x[i]);

  let Cb: number[];
  if (F === undefined) {
    Cb = B.map(() => randInt(minC, maxC));
    F = Cb.reduce((sum, c, i) => sum + c * xB[i], 0);
  } else {
    const sumV = xB.reduce((s, vi) => s + vi, 0);
    if (F < sumV) return { error: `F должно быть ≥ ${sumV}` } as any;
    Cb = new Array(m).fill(minC);
    let curF = sumV * minC;
    while (curF < F) {
      const r = randInt(0, m - 1);
      if (Cb[r] < maxC) {
        Cb[r]++;
        curF += xB[r];
      } else break;
    }
    if (curF !== F) Cb[m - 1] += F - curF;
  }

  const totalVars = n + m;
  const originalC: number[] = new Array(totalVars).fill(0);
  B.forEach((bi, r) => (originalC[bi] = Cb[r]));

  const rows: number[][] = [];
  for (let r = 0; r < m; r++) {
    const row = new Array(1 + totalVars).fill(0);
    row[0] = xB[r];
    row[1 + B[r]] = 1;
    row[1 + n + r] = 1;
    rows.push(row);
  }
  for (let j = 0; j < n; j++) {
    if (B.includes(j)) continue;
    for (let r = 0; r < m; r++) rows[r][1 + j] = randInt(minA, maxA);
  }
  for (let j = 0; j < n; j++) {
    if (B.includes(j)) continue;
    let z = 0;
    for (let r = 0; r < m; r++) z += Cb[r] * rows[r][1 + j];
    originalC[j] = randInt(minC, Math.min(z, maxC));
  }
  const objRow = new Array(1 + totalVars).fill(0);
  objRow[0] = F;
  for (let p = 0; p < totalVars; p++) {
    let z_p = 0;
    for (let r = 0; r < m; r++) z_p += Cb[r] * rows[r][1 + p];
    objRow[1 + p] = z_p - originalC[p];
  }
  const finalTableau: TableauData = {
    basis: [...B],
    cb: [...Cb],
    rows,
    objRow,
  };

  const revTableaux = [cloneTableau(finalTableau)];
  for (let k = 0; k < m; k++) {
    const cur = cloneTableau(revTableaux[revTableaux.length - 1]);
    const sCol = n + k;
    let pivotRow = -1;
    for (let r = 0; r < m; r++)
      if (Math.abs(cur.rows[r][1 + sCol]) > 1e-9) {
        pivotRow = r;
        break;
      }
    if (pivotRow === -1) return { error: "Обратный шаг невозможен" } as any;
    revTableaux.push(pivot(cur, pivotRow, sCol, originalC));
  }
  const forwardTableaux = revTableaux.reverse();

  const init = forwardTableaux[0];
  const A = init.rows.map((row) => row.slice(1, 1 + n));
  const b = init.rows.map((row) => row[0]);
  const c = originalC.slice(0, n);

  obfuscateRows(A, b);

  const newRows = A.map((row, i) => {
    const newRow = [b[i], ...row];
    for (let s = 0; s < m; s++) newRow.push(s === i ? 1 : 0);
    return newRow;
  });
  const newBasis = Array.from({ length: m }, (_, i) => n + i);
  const newCb = new Array(m).fill(0);
  const newObjRow = new Array(1 + n + m).fill(0);
  newObjRow[0] = 0;
  for (let j = 0; j < n; j++) newObjRow[1 + j] = -c[j];
  const newInitialTableau: TableauData = {
    basis: newBasis,
    cb: newCb,
    rows: newRows,
    objRow: newObjRow,
  };

  const newTableaux = [newInitialTableau];
  const currentBasis = [...newBasis];
  const currentCb = [...newCb];
  const currentRows = newRows.map((row) => [...row]);
  const currentObj = [...newObjRow];
  const fullC = [...c, ...new Array(m).fill(0)];

  for (const bj of B) {
    const pivotRow = currentRows.findIndex(
      (row) => Math.abs(row[1 + bj]) > 1e-9
    );
    if (pivotRow === -1) continue;
    const tab = pivot(
      {
        basis: currentBasis,
        cb: currentCb,
        rows: currentRows,
        objRow: currentObj,
      },
      pivotRow,
      bj,
      fullC
    );
    currentBasis.splice(0, m, ...tab.basis);
    currentCb.splice(0, m, ...tab.cb);
    for (let i = 0; i < m; i++)
      for (let j = 0; j < tab.rows[i].length; j++)
        currentRows[i][j] = tab.rows[i][j];
    for (let j = 0; j < tab.objRow.length; j++) currentObj[j] = tab.objRow[j];
    newTableaux.push(cloneTableau(tab));
  }

  const pivotInfo = newTableaux.slice(1).map((tab, idx) => {
    const prev = newTableaux[idx].basis;
    const curr = tab.basis;
    const entering = curr.find((v) => !prev.includes(v));
    const leaving = prev.find((v) => !curr.includes(v));
    return {
      entering: entering !== undefined ? varLabel(entering, n, m) : "?",
      leaving: leaving !== undefined ? varLabel(leaving, n, m) : "?",
    };
  });

  return {
    problem: { n, m, c, A, b },
    tableaux: newTableaux,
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
  const maxAttempts = 10;

  let A: number[][] = [];
  let b: number[] = [];
  let success = false;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    A = [];
    b = [];
    const firstRow: number[] = Array.from({ length: n }, () =>
      randInt(minA, maxA)
    );
    const firstB = randInt(5, 15);
    A.push(firstRow);
    b.push(firstB);

    const k = randInt(2, 4);
    const secondRow = firstRow.map((v) => v * k);
    const secondB = firstB * k + randInt(1, 5);
    A.push(secondRow);
    b.push(secondB);

    for (let i = 2; i < m; i++) {
      const row = Array.from({ length: n }, () => randInt(minA, maxA));
      A.push(row);
      b.push(randInt(5, 15));
    }

    obfuscateRows(A, b);

    const hasZeroRow = A.some(
      (row, idx) => row.every((val) => val === 0) && b[idx] !== 0
    );

    if (!hasZeroRow) {
      success = true;
      break;
    }
  }

  if (!success) {
    return {
      error:
        "Не удалось сгенерировать несовместную задачу без очевидной строки. Попробуйте другие параметры.",
    } as any;
  }

  const c = Array.from({ length: n }, () => randInt(minC, maxC));

  const totalVars = n + m + m;
  const artStart = n + m;
  const rows = A.map((row, i) => {
    const r = [b[i], ...row];
    const ext = new Array(m).fill(0);
    ext[i] = 1;
    r.push(...new Array(m).fill(0));
    r.push(...ext);
    return r;
  });
  const basis = Array.from({ length: m }, (_, i) => artStart + i);
  const cb = new Array(m).fill(1);
  const objRow = new Array(1 + totalVars).fill(0);
  objRow[0] = b.reduce((s, val) => s + val, 0);
  for (let j = 0; j < n; j++) {
    let sum = 0;
    for (let i = 0; i < m; i++) sum += rows[i][1 + j];
    objRow[1 + j] = sum;
  }
  for (let j = n; j < totalVars; j++) {
    let sum = 0;
    for (let i = 0; i < m; i++) sum += rows[i][1 + j];
    objRow[1 + j] = sum - (j >= artStart ? 1 : 0);
  }

  const initialTableau: TableauData = { basis, cb, rows, objRow };

  const tableaux = [initialTableau];
  let current = cloneTableau(initialTableau);
  for (let iter = 0; iter < m; iter++) {
    let pivotCol = -1,
      pivotRow = -1;
    for (const bIdx of current.basis) {
      if (bIdx >= artStart) {
        for (let j = 0; j < n; j++) {
          const rowIdx = current.basis.indexOf(bIdx);
          if (Math.abs(current.rows[rowIdx][1 + j]) > 1e-9) {
            pivotCol = j;
            pivotRow = rowIdx;
            break;
          }
        }
        if (pivotCol !== -1) break;
      }
    }
    if (pivotCol === -1) break;
    current = pivot(current, pivotRow, pivotCol, new Array(totalVars).fill(0));
    tableaux.push(cloneTableau(current));
  }

  const hasArtificial = current.basis.some(
    (idx) =>
      idx >= artStart && current.rows[current.basis.indexOf(idx)][0] > 1e-9
  );
  const message = hasArtificial
    ? "Задача не имеет допустимых решений (после первого этапа осталась искусственная переменная с положительным значением)."
    : "Несовместность не подтверждена (ошибка генерации).";

  const pivotInfo = tableaux.slice(1).map((tab, idx) => {
    const prev = tableaux[idx].basis;
    const curr = tab.basis;
    const entering = curr.find((v) => !prev.includes(v));
    const leaving = prev.find((v) => !curr.includes(v));
    return {
      entering: entering !== undefined ? varLabel(entering, n, m) : "?",
      leaving: leaving !== undefined ? varLabel(leaving, n, m) : "?",
    };
  });

  return {
    problem: { n, m, c, A, b },
    tableaux,
    pivotInfo,
    message,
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

  // Базис — первые m переменных (как и было)
  const B = Array.from({ length: m }, (_, i) => i);
  const xB = B.map(() => randInt(1, 5));

  // Cb – отрицательные, чтобы была минимизация (оценки в objRow отрицательные для оптимальности)
  const cb = B.map(() => -randInt(minC, maxC));

  // Индекс столбца, по которому будет неограниченность.
  // Оставляем n-1 (последняя исходная переменная), но можно выбрать случайный небазисный индекс.
  const unbCol = n - 1;
  if (unbCol < 0 || unbCol >= n) {
    return { error: "Некорректное число переменных для неограниченной задачи" } as any;
  }

  // Построение строк финальной симплекс-таблицы
  const rows: number[][] = [];
  for (let r = 0; r < m; r++) {
    const row = new Array(1 + totalVars).fill(0);
    row[0] = xB[r];                     // A0 (правая часть)
    row[1 + B[r]] = 1;                  // базисная переменная
    row[1 + n + r] = 1;                 // slack-переменная
    // Все небазисные столбцы будут заполнены ниже отдельным циклом
    rows.push(row);
  }

  // Заполняем ВСЕ небазисные исходные переменные (j < n, j ∉ B)
  for (let j = 0; j < n; j++) {
    if (B.includes(j)) continue;

    if (j === unbCol) {
      // Столбец, отвечающий за неограниченность: все элементы делаем отрицательными
      for (let r = 0; r < m; r++) {
        rows[r][1 + j] = -randInt(1, maxA);
      }
    } else {
      // Обычные небазисные столбцы: случайные целые из [minA, maxA]
      for (let r = 0; r < m; r++) {
        rows[r][1 + j] = randInt(minA, maxA);
      }
    }
  }

  // Построение originalC (коэффициенты целевой функции)
  const originalC: number[] = new Array(totalVars).fill(0);

  // Для базисных переменных cb уже известны
  B.forEach((bi, r) => (originalC[bi] = cb[r]));

  // Рассчитываем z_j = Σ cb[r] * row[r][1+j] для всех j и устанавливаем c_j
  for (let p = 0; p < totalVars; p++) {
    let zp = 0;
    for (let r = 0; r < m; r++) {
      zp += cb[r] * rows[r][1 + p];
    }

    if (B.includes(p)) {
      // базисные уже установлены – ничего не делаем
    } else if (p === unbCol) {
      // Для неограниченного столбца: оценка zp - c_p должна быть > 0
      // Делаем c_p = zp - delta, где delta > 0.
      const z_unb = zp; // zp гарантированно положительно (cb<0, rows<0)
      const delta = randInt(1, Math.max(1, z_unb - minC));
      originalC[p] = z_unb - delta;
    } else {
      // Для остальных небазисных столбцов: оценка должна быть ≤ 0
      // c_p = zp + offset (offset ≥ 0)  =>  оценка zp - c_p = -offset ≤ 0
      const offset = randInt(0, maxC - minC);
      originalC[p] = zp + offset;
    }
  }

  // Строка целевой функции в финальной таблице
  const objRow = new Array(1 + totalVars).fill(0);
  objRow[0] = cb.reduce((sum, val, r) => sum + val * rows[r][0], 0);
  for (let p = 0; p < totalVars; p++) {
    let zp = 0;
    for (let r = 0; r < m; r++) {
      zp += cb[r] * rows[r][1 + p];
    }
    objRow[1 + p] = zp - originalC[p];
  }

  const finalTableau: TableauData = {
    basis: [...B],
    cb: [...cb],
    rows,
    objRow,
  };

  // Обратные преобразования (возврат к начальному базису из slack-переменных)
  const revTableaux = [cloneTableau(finalTableau)];
  for (let k = 0; k < m; k++) {
    const cur = cloneTableau(revTableaux[revTableaux.length - 1]);
    const sCol = n + k;
    const pivotRow = k;   // каждая slack-переменная выводит соответствующую базисную x
    revTableaux.push(pivot(cur, pivotRow, sCol, originalC));
  }
  const forwardTableaux = revTableaux.reverse();

  const init = forwardTableaux[0];
  const A = init.rows.map((row) => row.slice(1, 1 + n));
  const b = init.rows.map((row) => row[0]);
  const c = originalC.slice(0, n);

  // Обфускация строк (линейные комбинации), чтобы задача не выглядела тривиально
  obfuscateRows(A, b);

  // Построение начальной таблицы с базисом из slack-переменных
  const newRows = A.map((row, i) => {
    const r = [b[i], ...row];
    for (let s = 0; s < m; s++) r.push(s === i ? 1 : 0);
    return r;
  });
  const newBasis = Array.from({ length: m }, (_, i) => n + i);
  const newCb = new Array(m).fill(0);
  const newObjRow = new Array(1 + n + m).fill(0);
  newObjRow[0] = 0;
  for (let j = 0; j < n; j++) newObjRow[1 + j] = -c[j];

  const tableaux: TableauData[] = [
    {
      basis: [...newBasis],
      cb: [...newCb],
      rows: newRows.map((row) => [...row]),
      objRow: [...newObjRow],
    },
  ];

  // Прямое решение: выполняем симплекс-шаги, пока либо не достигнем оптимума,
  // либо не обнаружим неограниченность.
  const fullC = [...c, ...new Array(m).fill(0)];

  let currentBasis = [...newBasis];
  let currentCb = [...newCb];
  let currentRows = newRows.map((row) => [...row]);
  let currentObjRow = [...newObjRow];

  let unboundedColumnIndex: number | null = null;

  while (true) {
    // Поиск вводимой переменной (первая положительная оценка)
    let enteringCol = -1;
    for (let j = 0; j < n + m; j++) {
      if (currentObjRow[1 + j] > 1e-9) {
        enteringCol = j;
        break;
      }
    }

    if (enteringCol === -1) break; // оптимальное решение достигнуто (не должно случиться)

    // Проверка неограниченности: все коэффициенты столбца ≤ 0
    const allNonPositive = currentRows.every(
      (row) => row[1 + enteringCol] <= 1e-9
    );

    if (allNonPositive) {
      unboundedColumnIndex = enteringCol;
      break;
    }

    // Обычный шаг: поиск выводимой переменной по минимальному отношению
    let pivotRow = -1;
    let minRatio = Infinity;
    for (let r = 0; r < m; r++) {
      const coeff = currentRows[r][1 + enteringCol];
      if (coeff > 1e-9) {
        const ratio = currentRows[r][0] / coeff;
        if (ratio < minRatio - 1e-9) {
          minRatio = ratio;
          pivotRow = r;
        }
      }
    }

    if (pivotRow === -1) {
      // Формально тоже неограниченность, но по логике выше мы не должны сюда попасть
      unboundedColumnIndex = enteringCol;
      break;
    }

    const next = pivot(
      {
        basis: currentBasis,
        cb: currentCb,
        rows: currentRows,
        objRow: currentObjRow,
      },
      pivotRow,
      enteringCol,
      fullC
    );

    currentBasis = [...next.basis];
    currentCb = [...next.cb];
    currentRows = next.rows.map((row) => [...row]);
    currentObjRow = [...next.objRow];

    tableaux.push(cloneTableau(next));
  }

  // Информация о вводимых/выводимых переменных на каждом шаге
  const pivotInfo = tableaux.slice(1).map((tab, idx) => {
    const prev = tableaux[idx].basis;
    const curr = tab.basis;
    const entering = curr.find((v) => !prev.includes(v));
    const leaving = prev.find((v) => !curr.includes(v));
    return {
      entering: entering !== undefined ? varLabel(entering, n, m) : "?",
      leaving: leaving !== undefined ? varLabel(leaving, n, m) : "?",
    };
  });

  const message =
    unboundedColumnIndex !== null
      ? `Целевая функция неограничена (переменная ${varLabel(
          unboundedColumnIndex,
          n,
          m
        )} может быть увеличена до бесконечности).`
      : "Неограниченность не подтверждена (ошибка генерации).";

  return {
    problem: { n, m, c, A, b },
    tableaux,
    pivotInfo,
    message,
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
    case "optimal":
      if (!x)
        return { error: "Для оптимальной задачи необходимо задать x" } as any;
      return generateOptimalLP(n, m, x, F, cMin, cMax, aMin, aMax);
    case "infeasible":
      return generateInfeasibleLP(n, m, cMin, cMax, aMin, aMax);
    case "unbounded":
      return generateUnboundedLP(n, m, cMin, cMax, aMin, aMax);
    default:
      return { error: "Неизвестный тип задачи" } as any;
  }
}
