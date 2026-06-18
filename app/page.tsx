"use client";
import { useState } from "react";
import InputForm from "@/components/InputForm";
import TableauView from "@/components/TableauView";
import {
  generateProblem,
  GenerationResult,
  ProblemType,
} from "@/lib/lpGenerator";
import {
  FiBookOpen,
  FiAlertTriangle,
  FiCheckCircle,
  FiList,
} from "react-icons/fi";

export default function Home() {
  const [result, setResult] = useState<GenerationResult | null>(null);

  const handleGenerate = (
    type: ProblemType,
    n: number,
    m: number,
    x: number[],
    F?: number,
    ranges?: { cMin?: number; cMax?: number; aMin?: number; aMax?: number }
  ) => {
    const res = generateProblem(type, n, m, x, F, ranges);
    setResult(res);
    setTimeout(() => {
      document
        .getElementById("results")
        ?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  };

  return (
    <main className="max-w-6xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
      {/* Заголовок */}
      <div className="text-center mb-10">
        <h1 className="text-4xl text-white md:text-5xl font-bold text-slate-800 mb-2">
          Генератор задач ЗЛП
        </h1>
        <p className="text-lg text-slate-500 text-white max-w-2xl mx-auto">
          Учебный инструмент по исследованию операций: создайте задачу линейного
          программирования с заданными свойствами и наблюдайте симплекс-таблицы.
        </p>
      </div>

      <InputForm onGenerate={handleGenerate} />

      {result && (
        <div id="results" className="mt-12 space-y-8 animate-fade-in-up">
          {result.error ? (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-6 flex items-start gap-3 text-red-800">
              <FiAlertTriangle className="w-6 h-6 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-lg">Ошибка</h3>
                <p className="text-sm">{result.error}</p>
              </div>
            </div>
          ) : (
            <>
              {/* Условие задачи */}
              <section className="bg-white rounded-2xl shadow-md border border-slate-200 p-6 md:p-8">
                <h2 className="text-2xl font-semibold text-slate-800 flex items-center gap-2 mb-4">
                  <FiBookOpen className="w-6 h-6 text-indigo-600" />
                  Условие задачи (каноническая форма)
                </h2>
                <div className="bg-slate-50 rounded-xl p-5 border border-slate-200 space-y-4">
                  <div>
                    <p className="font-medium text-slate-600 mb-1">
                      Целевая функция (минимизация):
                    </p>
                    <p className="font-mono text-lg bg-white rounded-lg px-4 py-2 shadow-inner text-slate-800">
                      min Z ={" "}
                      {result.problem.c
                        .map((cj, j) => `${cj}·x${j + 1}`)
                        .join(" + ")}
                    </p>
                  </div>
                  <div>
                    <p className="font-medium text-slate-600 mb-1">
                      Ограничения:
                    </p>
                    <ul className="space-y-1">
                      {result.problem.A.map((row, i) => (
                        <li
                          key={i}
                          className="font-mono bg-white rounded-lg px-4 py-2 shadow-sm text-slate-700"
                        >
                          {row.map((aij, j) => `${aij}·x${j + 1}`).join(" + ")}{" "}
                          = {result.problem.b[i]}
                        </li>
                      ))}
                    </ul>
                    <p className="text-xs text-slate-500 mt-2 italic">
                      x₁, …, x<sub>{result.problem.n}</sub> ≥ 0
                    </p>
                  </div>
                </div>
              </section>

              {/* Сообщение (несовместность/неограниченность) */}
              {result.message && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-start gap-3 text-amber-800">
                  <FiAlertTriangle className="w-6 h-6 flex-shrink-0 mt-0.5" />
                  <p className="font-medium">{result.message}</p>
                </div>
              )}

              {/* Симплекс-таблицы */}
              <section>
                <h2 className="text-2xl text-white font-semibold text-slate-800 flex items-center gap-2 mb-4">
                  <FiList className="w-6 h-6 text-indigo-600" />
                  Симплекс-таблицы
                </h2>

                <TableauView
                  tableau={result.tableaux[0]}
                  n={result.problem.n}
                  m={result.problem.m}
                  caption="Начальная симплекс-таблица"
                />

                {result.pivotInfo.map((info, idx) => (
                  <div key={idx}>
                    <div className="flex items-center gap-2 my-4 text-indigo-700 font-medium">
                      <span className="bg-indigo-100 text-indigo-800 rounded-full w-7 h-7 flex items-center justify-center text-sm font-bold">
                        {idx + 1}
                      </span>
                      <span>
                        Шаг {idx + 1}: в базис вводится{" "}
                        <strong>{info.entering}</strong>, выводится{" "}
                        <strong>{info.leaving}</strong>
                      </span>
                    </div>
                    <TableauView
                      tableau={result.tableaux[idx + 1]}
                      n={result.problem.n}
                      m={result.problem.m}
                    />
                  </div>
                ))}

                <TableauView
                  tableau={result.tableaux[result.tableaux.length - 1]}
                  n={result.problem.n}
                  m={result.problem.m}
                  caption="Итоговая симплекс-таблица"
                />
              </section>

              {/* Оптимальное решение */}
              {result.optimalX && (
                <section className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 shadow-sm">
                  <h2 className="text-xl font-semibold text-emerald-800 flex items-center gap-2 mb-3">
                    <FiCheckCircle className="w-6 h-6" />
                    Оптимальное решение
                  </h2>
                  <div className="bg-white rounded-xl px-5 py-4 font-mono text-lg text-slate-800 shadow-inner">
                    <span className="text-slate-500">x</span> = (
                    {result.optimalX.join(", ")})
                    <span className="mx-3 text-slate-300">|</span>
                    <span className="text-slate-500">F</span> ={" "}
                    {result.optimalValue}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}
    </main>
  );
}
