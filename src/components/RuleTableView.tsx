import type { RuleTable } from '../data/rules'

// Tabela de regra (RuleTableView do iPad): cabeçalho escuro, linhas alternadas,
// rolagem horizontal quando é larga.
export function RuleTableView({ table, markRows = [], markColumn = null }: { table: RuleTable; markRows?: number[]; markColumn?: number | null }) {
  return (
    <div className="rule-table">
      {table.title && <p className="paper-soft">{table.title}</p>}
      <div className="rule-table-scroll">
        <table>
          {/* Tabela sem cabeçalho (pares "rótulo | valor" dos suplementos): sem thead. */}
          {table.headers.some((header) => header.trim() !== '') && (
            <thead>
              <tr>
                {table.headers.map((header, index) => (
                  <th key={index} className={index === markColumn ? 'rule-mark' : undefined}>
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {table.rows.map((row, rowIndex) => (
              <tr key={rowIndex} className={markRows.includes(rowIndex) ? 'rule-mark-row' : undefined}>
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex} className={cellIndex === markColumn ? 'rule-mark' : undefined}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
