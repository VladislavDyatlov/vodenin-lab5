"use client";
import { useState, useEffect } from "react";
import type { ProblemType } from "@/lib/lpGenerator";
import {
  FiSettings,
  FiGrid,
  FiHash,
  FiTarget,
  FiFlag,
  FiSliders,
  FiAlertCircle,
} from "react-icons/fi";

interface Props {
  onGenerate: (
    type: ProblemType,
    n: number,
    m: number,
    x: number[],
    F?: number,
    ranges?: { cMin?: number; cMax?: number; aMin?: number; aMax?: number }
  ) => void;
}

export default function InputForm({ onGenerate }: Props) {
  const [type, setType] = useState<ProblemType>("optimal");
  const [n, setN] = useState(4);
  const [m, setM] = useState(2);
  const [xStr, setXStr] = useState("0, 3, 0, 5");
  const [fStr, setFStr] = useState("");
  const [cMin, setCMin] = useState(1);
  const [cMax, setCMax] = useState(10);
  const [aMin, setAMin] = useState(0);
  const [aMax, setAMax] = useState(5);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
  }, [type, n, m]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (type === "optimal") {
      const parts = xStr
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s !== "");
      if (parts.length !== n) {
        setError(`Введите ровно ${n} чисел через запятую`);
        return;
      }
      const x = parts.map(Number);
      if (x.some(isNaN) || x.some((v) => v < 0)) {
        setError("Все компоненты x должны быть неотрицательными числами");
        return;
      }
      const F = fStr.trim() ? Number(fStr) : undefined;
      if (F !== undefined && (isNaN(F) || F < 0)) {
        setError("F должно быть неотрицательным числом");
        return;
      }
      onGenerate(type, n, m, x, F, { cMin, cMax, aMin, aMax });
    } else {
      onGenerate(type, n, m, [], undefined, { cMin, cMax, aMin, aMax });
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6 md:p-8 max-w-3xl mx-auto space-y-6"
    >
      <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
        <FiSettings className="w-6 h-6 text-indigo-600" />
        <h2 className="text-2xl font-semibold text-slate-800">
          Параметры задачи
        </h2>
      </div>

      {/* Тип задачи */}
      <div className="space-y-1">
        <label className="flex items-center gap-2 text-sm font-medium text-slate-600">
          <FiTarget className="w-4 h-4" /> Тип задачи
        </label>
        <select
          value={type}
          onChange={(e) => setType(e.target.value as ProblemType)}
          className="w-full rounded-xl border-slate-300 shadow-sm focus:border-indigo-500 focus:ring focus:ring-indigo-200 px-4 py-2.5 text-slate-800 bg-white"
        >
          <option value="optimal">Имеет оптимальное решение</option>
          <option value="infeasible">Нет допустимых решений</option>
          <option value="unbounded">Неограниченная целевая функция</option>
        </select>
      </div>

      {/* Размерность */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-600">
            <FiGrid className="w-4 h-4" /> Переменных (n = 3..8)
          </label>
          <input
            type="number"
            min={3}
            max={8}
            value={n}
            onChange={(e) => setN(Number(e.target.value))}
            className="mt-1 w-full rounded-xl text-black border-slate-300 shadow-sm focus:border-indigo-500 focus:ring focus:ring-indigo-200 px-4 py-2.5"
          />
        </div>
        <div>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-600">
            <FiHash className="w-4 h-4" /> Ограничений (m = 2..5)
          </label>
          <input
            type="number"
            min={2}
            max={5}
            value={m}
            onChange={(e) => setM(Number(e.target.value))}
            className="mt-1 w-full text-black rounded-xl border-slate-300 shadow-sm focus:border-indigo-500 focus:ring focus:ring-indigo-200 px-4 py-2.5"
          />
        </div>
      </div>

      {/* Оптимальное решение */}
      {type === "optimal" && (
        <div className="space-y-4 bg-indigo-50 rounded-xl p-4 border border-indigo-100">
          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-600">
              <FiTarget className="w-4 h-4" /> Оптимальное решение x
            </label>
            <input
              type="text"
              value={xStr}
              onChange={(e) => setXStr(e.target.value)}
              placeholder="0, 1, 0, 2, 3"
              className="mt-1 w-full text-black rounded-xl border-slate-300 shadow-sm focus:border-indigo-500 focus:ring focus:ring-indigo-200 px-4 py-2.5"
            />
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
              <FiAlertCircle className="w-3 h-3" /> Ровно {m} положительных
              значения
            </p>
          </div>
          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-600">
              <FiFlag className="w-4 h-4" /> Значение F(x) (необязательно)
            </label>
            <input
              type="number"
              value={fStr}
              onChange={(e) => setFStr(e.target.value)}
              placeholder="например, 17"
              className="mt-1 w-full rounded-xl text-black border-slate-300 shadow-sm focus:border-indigo-500 focus:ring focus:ring-indigo-200 px-4 py-2.5"
            />
          </div>
        </div>
      )}

      {/* Диапазоны */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-slate-500 flex items-center gap-2">
          <FiSliders className="w-4 h-4" /> Диапазоны коэффициентов
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-slate-50 p-3 rounded-xl">
            <span className="text-xs text-slate-500 block mb-1">
              Целевая функция (cⱼ)
            </span>
            <div className="flex gap-2">
              <input
                type="number"
                value={cMin}
                onChange={(e) => setCMin(Number(e.target.value))}
                placeholder="мин"
                className="w-full rounded-lg text-black border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={cMax}
                onChange={(e) => setCMax(Number(e.target.value))}
                placeholder="макс"
                className="w-full rounded-lg text-black border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="bg-slate-50 p-3 rounded-xl">
            <span className="text-xs text-slate-500 block mb-1">
              Ограничения (aᵢⱼ)
            </span>
            <div className="flex gap-2">
              <input
                type="number"
                value={aMin}
                onChange={(e) => setAMin(Number(e.target.value))}
                placeholder="мин"
                className="w-full text-black rounded-lg border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={aMax}
                onChange={(e) => setAMax(Number(e.target.value))}
                placeholder="макс"
                className="w-full text-black rounded-lg border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 text-sm">
          <FiAlertCircle className="w-4 h-4 flex-shrink-0" /> {error}
        </div>
      )}

      <button
        type="submit"
        className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 px-6 rounded-xl shadow-md hover:shadow-lg transition-all duration-200 flex items-center justify-center gap-2"
      > Сгенерировать задачу
      </button>
    </form>
  );
}
