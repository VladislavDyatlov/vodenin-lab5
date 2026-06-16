import { TableauData, varLabel } from '@/lib/lpGenerator';

interface Props {
  tableau: TableauData;
  n: number;
  m: number;
  caption?: string;
}

export default function TableauView({ tableau, n, m, caption }: Props) {
  const totalVars = n + m;
  const colHeaders: string[] = [];
  for (let j = 0; j < n; j++) colHeaders.push(`x${j + 1}`);
  for (let j = 0; j < m; j++) colHeaders.push(`s${j + 1}`);

  return (
    <div className="overflow-x-auto my-4">
      {caption && (
        <h4 className="text-md font-medium mb-2">{caption}</h4>
      )}
      <table className="min-w-max border-collapse border border-gray-300 text-sm">
        <thead>
          <tr className="bg-gray-100 text-black">
            <th className="border px-3 py-1">Базис</th>
            <th className="border px-3 py-1">Cб</th>
            <th className="border px-3 py-1">A0</th>
            {colHeaders.map((h) => (
              <th key={h} className="border px-3 py-1">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tableau.rows.map((row, r) => (
            <tr key={r} className="text-center">
              <td className="border px-3 py-1 font-medium">
                {varLabel(tableau.basis[r], n)}
              </td>
              <td className="border px-3 py-1">{tableau.cb[r]}</td>
              <td className="border px-3 py-1">{row[0]}</td>
              {row.slice(1).map((val, idx) => (
                <td key={idx} className="border px-3 py-1">{val}</td>
              ))}
            </tr>
          ))}
          {/* Objective row */}
          <tr className="text-center bg-yellow-50 font-medium text-black">
            <td className="border px-3 py-1">Z</td>
            <td className="border px-3 py-1"></td>
            <td className="border px-3 py-1">{tableau.objRow[0]}</td>
            {tableau.objRow.slice(1).map((val, idx) => (
              <td key={idx} className="border px-3 py-1">{val}</td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}