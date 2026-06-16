'use client';
import { useState } from 'react';

interface Props {
  onGenerate: (
    n: number,
    m: number,
    x: number[],
    F?: number
  ) => void;
}

export default function InputForm({ onGenerate }: Props) {
  const [n, setN] = useState(4);
  const [m, setM] = useState(2);
  const [xStr, setXStr] = useState('0, 3, 0, 5');
  const [fStr, setFStr] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Parse x vector
    const parts = xStr.split(',').map(s => s.trim()).filter(s => s !== '');
    if (parts.length !== n) {
      setError(`Введите ровно ${n} чисел через запятую`);
      return;
    }
    const x = parts.map(Number);
    if (x.some(isNaN) || x.some(v => v < 0)) {
      setError('Все компоненты x должны быть неотрицательными числами');
      return;
    }

    const F = fStr.trim() ? Number(fStr) : undefined;
    if (F !== undefined && (isNaN(F) || F < 0)) {
      setError('F должно быть неотрицательным числом');
      return;
    }

    onGenerate(n, m, x, F);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white text-black p-6 rounded-xl shadow-md max-w-xl mx-auto space-y-4"
    >
      <h2 className="text-xl font-semibold">Параметры задачи</h2>

      <div className="flex gap-4">
        <label className="flex-1">
          <span className="text-sm">Кол-во переменных (n = 3..8)</span>
          <input
            type="number"
            min={3}
            max={8}
            value={n}
            onChange={(e) => setN(Number(e.target.value))}
            className="mt-1 block w-full border rounded px-3 py-2"
          />
        </label>
        <label className="flex-1">
          <span className="text-sm">Кол-во ограничений (m = 2..5)</span>
          <input
            type="number"
            min={2}
            max={5}
            value={m}
            onChange={(e) => setM(Number(e.target.value))}
            className="mt-1 block w-full border rounded px-3 py-2"
          />
        </label>
      </div>

      <label className="block">
        <span className="text-sm">Оптимальное решение x (через запятую)</span>
        <input
          type="text"
          value={xStr}
          onChange={(e) => setXStr(e.target.value)}
          placeholder="0, 1, 0, 2, 3"
          className="mt-1 block w-full border rounded px-3 py-2"
        />
        <p className="text-xs text-gray-500 mt-1">
          Ровно {m} положительных значения (остальные 0)
        </p>
      </label>

      <label className="block">
        <span className="text-sm">Значение F(x) (необязательно)</span>
        <input
          type="number"
          value={fStr}
          onChange={(e) => setFStr(e.target.value)}
          placeholder="например, 17"
          className="mt-1 block w-full border rounded px-3 py-2"
        />
      </label>

      {error && (
        <div className="text-red-600 text-sm bg-red-50 p-2 rounded">{error}</div>
      )}

      <button
        type="submit"
        className="w-full bg-indigo-600 text-white py-2 px-4 rounded hover:bg-indigo-700 transition"
      >
        Сгенерировать задачу
      </button>
    </form>
  );
}