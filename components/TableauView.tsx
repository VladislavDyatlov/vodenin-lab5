import { TableauData, varLabel } from "@/lib/lpGenerator";
import { FiList } from "react-icons/fi";

interface Props {
  tableau: TableauData;
  n: number;
  m: number;
  caption?: string;
}

export default function TableauView({ tableau, n, m, caption }: Props) {
  // Определяем общее число переменных в таблице (могут быть искусственные)
  const totalCols = tableau.rows[0].length - 1; // минус A0
  const hasArtificial = totalCols > n + m;
  const colHeaders: string[] = [];
  for (let j = 0; j < n; j++) colHeaders.push(`x${j + 1}`);
  for (let j = 0; j < m; j++) colHeaders.push(`s${j + 1}`);
  if (hasArtificial) {
    for (let j = 0; j < m; j++) colHeaders.push(`a${j + 1}`);
  }

  return (
    <div className="my-6 rounded-2xl shadow-md border border-slate-200 bg-white overflow-hidden animate-fade-in-up">
      {caption && (
        <div className="px-5 py-3 bg-slate-100 border-b border-slate-200 flex items-center gap-2">
          <FiList className="w-4 h-4 text-slate-600" />
          <h4 className="font-semibold text-slate-700">{caption}</h4>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="min-w-max w-full text-sm">
          <thead>
            <tr className="bg-indigo-600 text-white">
              <th className="px-4 py-3 text-left font-semibold">Базис</th>
              <th className="px-4 py-3 text-left font-semibold">Cб</th>
              <th className="px-4 py-3 text-left font-semibold">A0</th>
              {colHeaders.map((h) => (
                <th key={h} className="px-4 py-3 text-center font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tableau.rows.map((row, r) => (
              <tr
                key={r}
                className="even:bg-slate-50 hover:bg-indigo-50 transition-colors"
              >
                <td className="border-b border-slate-200 px-4 py-2.5 font-medium text-slate-800">
                  {varLabel(tableau.basis[r], n, m)}
                </td>
                <td className="border-b border-slate-200 px-4 py-2.5 text-center text-slate-700">
                  {tableau.cb[r]}
                </td>
                <td className="border-b border-slate-200 px-4 py-2.5 text-center font-mono text-slate-800">
                  {row[0]}
                </td>
                {row.slice(1).map((val, idx) => (
                  <td
                    key={idx}
                    className="border-b border-slate-200 px-4 py-2.5 text-center font-mono text-slate-700"
                  >
                    {val}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="bg-amber-50 font-semibold border-t-2 border-amber-300">
              <td className="px-4 py-3 text-slate-800">Z</td>
              <td className="px-4 py-3"></td>
              <td className="px-4 py-3 text-center font-mono text-amber-900">
                {tableau.objRow[0]}
              </td>
              {tableau.objRow.slice(1).map((val, idx) => (
                <td
                  key={idx}
                  className="px-4 py-3 text-center font-mono text-amber-900"
                >
                  {val}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
 