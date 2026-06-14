import { useMemo } from 'react';
import { AgGridReact } from 'ag-grid-react';
import type { ColDef } from 'ag-grid-community';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-quartz.css';
import { formatINR, formatQty } from '../../lib/estimating';

export interface GridRow {
  id: number;
  description: string;
  unit: string;
  qty: number;
  internalCost: number;
  markupPct: number;
  clientPrice: number;
}

interface Props {
  rows: GridRow[];
  onSelectLine: (id: number) => void;
}

export function EstimateGrid({ rows, onSelectLine }: Props) {
  const columnDefs = useMemo<ColDef<GridRow>[]>(() => [
    { headerName: 'Item', field: 'description', flex: 2, minWidth: 220 },
    { headerName: 'Unit', field: 'unit', width: 90 },
    {
      headerName: 'Qty', field: 'qty', width: 120, type: 'rightAligned',
      cellClass: 'num', valueFormatter: (p) => formatQty(p.value as number),
    },
    {
      headerName: 'Internal', field: 'internalCost', width: 140, type: 'rightAligned',
      cellClass: 'num', valueFormatter: (p) => formatINR(p.value as number),
    },
    {
      headerName: 'Markup', field: 'markupPct', width: 100, type: 'rightAligned',
      cellClass: 'num', valueFormatter: (p) => `${p.value}%`,
    },
    {
      headerName: 'Client', field: 'clientPrice', width: 150, type: 'rightAligned',
      cellClass: 'num', valueFormatter: (p) => formatINR(p.value as number),
    },
  ], []);

  return (
    <div className="ag-theme-quartz-dark" style={{ height: '100%', width: '100%' }}>
      <AgGridReact<GridRow>
        rowData={rows}
        columnDefs={columnDefs}
        headerHeight={34}
        rowHeight={32}
        rowSelection="single"
        onRowClicked={(e) => e.data && onSelectLine(e.data.id)}
        defaultColDef={{ sortable: true, resizable: true, suppressMovable: false }}
      />
    </div>
  );
}
