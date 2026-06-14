import type { ReactNode } from 'react';

export interface Column<Row> {
  key: keyof Row & string;
  label: string;
  type?: 'text' | 'number' | 'toggle';
  width?: number;
  options?: { value: string; label: string }[]; // renders a <select>
}

interface Props<Row extends { id: string }> {
  columns: Column<Row>[];
  rows: Row[];
  onChange: (id: string, key: keyof Row & string, value: string | number | boolean) => void;
  onRemove: (id: string) => void;
  onAdd: () => void;
  addLabel: string;
  footer?: ReactNode;
}

export function DataTable<Row extends { id: string }>(props: Props<Row>) {
  const { columns, rows, onChange, onRemove, onAdd, addLabel, footer } = props;

  return (
    <div>
      <table className="dt">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} style={c.width ? { width: c.width } : undefined}>{c.label}</th>
            ))}
            <th style={{ width: 36 }} />
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {columns.map((c) => {
                const raw = row[c.key];
                if (c.type === 'toggle') {
                  return (
                    <td key={c.key}>
                      <input
                        type="checkbox"
                        checked={Boolean(raw)}
                        onChange={(e) => onChange(row.id, c.key, e.target.checked)}
                      />
                    </td>
                  );
                }
                if (c.options) {
                  return (
                    <td key={c.key}>
                      <select
                        className="cell"
                        value={String(raw ?? '')}
                        onChange={(e) => onChange(row.id, c.key, e.target.value)}
                      >
                        {c.options.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </td>
                  );
                }
                const isNum = c.type === 'number';
                return (
                  <td key={c.key}>
                    <input
                      className={isNum ? 'cell num' : 'cell'}
                      type={isNum ? 'number' : 'text'}
                      value={raw == null ? '' : String(raw)}
                      onChange={(e) =>
                        onChange(row.id, c.key, isNum ? Number(e.target.value) : e.target.value)}
                    />
                  </td>
                );
              })}
              <td>
                <button className="dt__x" title="Remove row" onClick={() => onRemove(row.id)}>×</button>
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr><td colSpan={columns.length + 1} style={{ color: 'var(--text-faint)', padding: '12px 8px' }}>
              No rows yet.
            </td></tr>
          )}
        </tbody>
      </table>
      <button className="btn btn--ghost dt__add" onClick={onAdd}>+ {addLabel}</button>
      {footer}
    </div>
  );
}
