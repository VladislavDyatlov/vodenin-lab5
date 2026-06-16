'use client';
import { useState } from 'react';
import InputForm from '@/components/InputForm';
import TableauView from '@/components/TableauView';
import {
  generateLP,
  GenerationResult,
  varLabel,
} from '@/lib/lpGenerator';

export default function Home() {
  const [result, setResult] = useState<GenerationResult | null>(null);

  const handleGenerate = (n: number, m: number, x: number[], F?: number) => {
    const res = generateLP(n, m, x, F);
    setResult(res);
  };

  return (
    <main className="max-w-5xl mx-auto py-8 px-4">
      <h1 className="text-3xl font-bold text-center mb-6">
        Генерация задачи ЛП с заданным ответом
      </h1>

      <InputForm onGenerate={handleGenerate} />

      {result && (
        <div className="mt-8 space-y-6">
          {result.error ? (
            <div className="p-4 bg-red-100 text-red-800 rounded">
              Ошибка: {result.error}
            </div>
          ) : (
            <>
              {/* LP problem description */}
              <section className="bg-white p-6 rounded-xl shadow text-black">
                <h2 className="text-xl font-semibold mb-3">
                  Сгенерированная задача линейного программирования
                </h2>
                <p className="mb-2">
                  Целевая функция (максимизация):
                </p>
                <p className="font-mono bg-gray-50 p-2 rounded">
                  max Z ={' '}
                  {result.problem.c
                    .map((cj, j) => `${cj}·x${j + 1}`)
                    .join(' + ')}
                </p>
                <p className="mt-3 mb-2">Ограничения:</p>
                <ul className="list-disc pl-5 space-y-1">
                  {result.problem.A.map((row, i) => (
                    <li key={i} className="font-mono">
                      {row
                        .map((aij, j) => `${aij}·x${j + 1}`)
                        .join(' + ')}{' '}
                      ≤ {result.problem.b[i]}
                    </li>
                  ))}
                  <li className="text-sm text-gray-500">
                    x₁, …, x<sub>{result.problem.n}</sub> ≥ 0
                  </li>
                </ul>
              </section>

              {/* Optimal answer */}
              <section className="bg-white p-6 rounded-xl shadow text-black">
                <h2 className="text-xl font-semibold mb-2">
                  Заданный оптимальный ответ
                </h2>
                <p className="font-mono">
                  x = ({result.optimalX.join(', ')}), F = {result.optimalValue}
                </p>
              </section>

              {/* Simplex tables */}
              <section className="space-y-6">
                <h2 className="text-2xl font-bold">Симплекс-таблицы</h2>

                {/* Initial tableau */}
                <TableauView
                  tableau={result.tableaux[0]}
                  n={result.problem.n}
                  m={result.problem.m}
                  caption="Начальная симплекс-таблица"
                />

                {/* Steps */}
                {result.pivotInfo.map((info, idx) => (
                  <div key={idx}>
                    <p className="text-indigo-700 font-medium mt-6 mb-2">
                      Шаг {idx + 1}: в базис вводится {info.entering}, выводится{' '}
                      {info.leaving}
                    </p>
                    <TableauView
                      tableau={result.tableaux[idx + 1]}
                      n={result.problem.n}
                      m={result.problem.m}
                    />
                  </div>
                ))}

                {/* Final tableau */}
                <TableauView
                  tableau={result.tableaux[result.tableaux.length - 1]}
                  n={result.problem.n}
                  m={result.problem.m}
                  caption="Итоговая симплекс-таблица"
                />
              </section>
            </>
          )}
        </div>
      )}
    </main>
  );
}