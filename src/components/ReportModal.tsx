'use client';

import { useState, useEffect } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { FileText, Download, X, Calendar, CheckCircle2 } from 'lucide-react';
import ActionButton from './ActionButton';
import { useAsyncAction } from '@/hooks/useAsyncAction';

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  initialMonth?: string;
  initialYear?: string;
}

type PeriodType = 'THIS_MONTH' | 'LAST_MONTH' | 'YTD' | 'ALL_TIME' | 'CUSTOM_MONTH' | 'CUSTOM_RANGE';
type ReportScope = 'FULL' | 'EXECUTIVE' | 'INVENTORY';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];
const YEARS = ['2024', '2025', '2026', '2027'];

const formatGhc = (n: number | undefined | null) =>
  `GH₵ ${(n ?? 0).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

interface ReportDataResponse {
  periodLabel: string;
  totalRevenue: number;
  totalCommission: number;
  totalStockReceived: number;
  inventoryValue: number;
  netCashFlow: number;
  totalOutstandingDebt: number;
  suppliersWithDebt?: { name: string; amountOwed: number }[];
  breakdown: {
    itemName: string;
    unit: string;
    stockInQty: number;
    stockInValue: number;
    soldQty: number;
    salesValue: number;
  }[];
}

export default function ReportModal({ open, onClose, initialMonth, initialYear }: ReportModalProps) {
  const now = new Date();
  const [periodType, setPeriodType] = useState<PeriodType>('THIS_MONTH');
  const [month, setMonth] = useState(initialMonth || String(now.getMonth() + 1));
  const [year, setYear] = useState(initialYear || String(now.getFullYear()));
  const [startDate, setStartDate] = useState(new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(now.toISOString().split('T')[0]);
  const [scope, setScope] = useState<ReportScope>('FULL');

  const [loadingData, setLoadingData] = useState(false);
  const [reportData, setReportData] = useState<ReportDataResponse | null>(null);

  useEffect(() => {
    if (!open) return;

    let params = '';
    if (periodType === 'THIS_MONTH') {
      const m = now.getMonth() + 1;
      const y = now.getFullYear();
      params = `month=${m}&year=${y}`;
    } else if (periodType === 'LAST_MONTH') {
      const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const m = lastMonthDate.getMonth() + 1;
      const y = lastMonthDate.getFullYear();
      params = `month=${m}&year=${y}`;
    } else if (periodType === 'CUSTOM_MONTH') {
      params = `month=${month}&year=${year}`;
    } else if (periodType === 'YTD') {
      const start = `${now.getFullYear()}-01-01`;
      const end = now.toISOString().split('T')[0];
      params = `startDate=${start}&endDate=${end}`;
    } else if (periodType === 'ALL_TIME') {
      params = `allTime=true`;
    } else if (periodType === 'CUSTOM_RANGE') {
      params = `startDate=${startDate}&endDate=${endDate}`;
    }

    let ignore = false;
    setLoadingData(true);

    fetch(`/api/reports/custom?${params}`)
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (!ignore && data) {
          setReportData(data);
          setLoadingData(false);
        }
      })
      .catch(() => {
        if (!ignore) {
          setReportData(null);
          setLoadingData(false);
        }
      });

    return () => { ignore = true; };
  }, [open, periodType, month, year, startDate, endDate]);

  const { run: handleGeneratePDF, loading: generatingPDF } = useAsyncAction(async () => {
    if (!reportData) return;

    const doc = new jsPDF();
    const periodLabel = reportData.periodLabel || 'Custom Period';

    // Header
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('APEX BUILDING ACCESSORIES & HARDWARE', 14, 20);

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(40, 40, 40);
    const scopeLabel = scope === 'FULL'
      ? 'Comprehensive Business & Financial Statement'
      : scope === 'EXECUTIVE'
        ? 'Executive Financial Summary'
        : 'Inventory & Dispatches Audit Statement';
    doc.text(scopeLabel, 14, 27);

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100);
    doc.text(`Report Period: ${periodLabel}`, 14, 33);
    doc.text(`Date Generated: ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`, 14, 38);

    doc.setLineWidth(0.5);
    doc.setDrawColor(220);
    doc.line(14, 42, 196, 42);

    let startY = 48;

    // Financial Overview Table (For FULL and EXECUTIVE)
    if (scope === 'FULL' || scope === 'EXECUTIVE') {
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(0);
      doc.text('Financial Summary Snapshot', 14, startY);
      startY += 4;

      const finColumns = ['Financial Metric', 'Amount (GH₵)'];
      const finRows = [
        ['Total Sales Revenue', formatGhc(reportData.totalRevenue)],
        ['Gross Profit / Commission', formatGhc(reportData.totalCommission)],
        ['Stock Received (Restock Investment)', formatGhc(reportData.totalStockReceived)],
        ['Current Stock Inventory Value', formatGhc(reportData.inventoryValue)],
        ['Net Cash Flow (Revenue - Restocks)', formatGhc(reportData.netCashFlow)],
        ['Total Outstanding Supplier Debt', formatGhc(reportData.totalOutstandingDebt)],
      ];

      autoTable(doc, {
        head: [finColumns],
        body: finRows,
        startY: startY,
        theme: 'striped',
        styles: { fontSize: 8.5 },
        headStyles: { fillColor: [30, 41, 59] },
        columnStyles: { 1: { fontStyle: 'bold', halign: 'right' } },
      });

      startY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || startY + 40;
      startY += 10;
    }

    // Item Breakdown Table (For FULL and INVENTORY)
    if ((scope === 'FULL' || scope === 'INVENTORY') && reportData.breakdown && reportData.breakdown.length > 0) {
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(0);
      doc.text('Inventory & Sales Breakdown by Item', 14, startY);
      startY += 4;

      const itemColumns = ['Item Name', 'Unit', 'Stock In (Qty)', 'Stock In Value', 'Sold (Qty)', 'Sales Value'];
      const itemRows: (string | number)[][] = [];

      let totStockInQty = 0;
      let totStockInVal = 0;
      let totSoldQty = 0;
      let totSalesVal = 0;

      reportData.breakdown.forEach(item => {
        totStockInQty += item.stockInQty;
        totStockInVal += item.stockInValue;
        totSoldQty += item.soldQty;
        totSalesVal += item.salesValue;

        itemRows.push([
          item.itemName,
          item.unit,
          item.stockInQty,
          formatGhc(item.stockInValue),
          item.soldQty,
          formatGhc(item.salesValue),
        ]);
      });

      itemRows.push([
        'TOTALS',
        '',
        totStockInQty,
        formatGhc(totStockInVal),
        totSoldQty,
        formatGhc(totSalesVal),
      ]);

      autoTable(doc, {
        head: [itemColumns],
        body: itemRows,
        startY: startY,
        theme: 'grid',
        styles: { fontSize: 8 },
        headStyles: { fillColor: [41, 128, 185] },
        columnStyles: {
          2: { halign: 'right' },
          3: { halign: 'right' },
          4: { halign: 'right' },
          5: { halign: 'right' },
        },
        didParseCell: function (data) {
          if (data.row.index === itemRows.length - 1) {
            data.cell.styles.fontStyle = 'bold';
          }
        },
      });

      startY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || startY + 50;
      startY += 10;
    }

    // Outstanding Supplier Debts Table (For FULL)
    if (scope === 'FULL' && reportData.suppliersWithDebt && reportData.suppliersWithDebt.length > 0) {
      if (startY > 240) {
        doc.addPage();
        startY = 20;
      }

      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(0);
      doc.text('Outstanding Supplier Debt Snapshot', 14, startY);
      startY += 4;

      const debtCols = ['Supplier Name', 'Amount Owed (GH₵)'];
      const debtRows = reportData.suppliersWithDebt.map(sup => [sup.name, formatGhc(sup.amountOwed)]);

      autoTable(doc, {
        head: [debtCols],
        body: debtRows,
        startY: startY,
        theme: 'striped',
        styles: { fontSize: 8.5 },
        headStyles: { fillColor: [185, 28, 28] },
        columnStyles: { 1: { fontStyle: 'bold', halign: 'right' } },
      });

      startY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || startY + 30;
      startY += 10;
    }

    // Footer Signature
    if (startY > 250) {
      doc.addPage();
      startY = 20;
    }

    doc.setFontSize(9);
    doc.setTextColor(50);
    doc.text('Management Authorization Signature: ___________________________', 14, startY + 10);

    doc.setFontSize(7.5);
    doc.setTextColor(150);
    doc.text('Generated by Apex Building Accessories & Hardware Shop Management System', 14, startY + 20);

    doc.save(`Apex-Business-Report-${periodLabel.replace(/\s+/g, '-')}.pdf`);
  });

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl border border-gray-100 flex flex-col">
        
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
              <FileText size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Generate Business Report</h2>
              <p className="text-xs text-slate-500">Select report period, date range, and scope to export PDF</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-6 flex-1">
          {/* Step 1: Select Time Range */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2 flex items-center gap-1.5">
              <Calendar size={14} /> 1. Select Time Range / Period
            </label>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
              {[
                { id: 'THIS_MONTH', label: 'This Month' },
                { id: 'LAST_MONTH', label: 'Last Month' },
                { id: 'YTD', label: 'Year to Date' },
                { id: 'ALL_TIME', label: 'All-Time' },
                { id: 'CUSTOM_MONTH', label: 'Select Month' },
                { id: 'CUSTOM_RANGE', label: 'Custom Dates' },
              ].map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPeriodType(opt.id as PeriodType)}
                  className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all text-center ${
                    periodType === opt.id
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Sub-selectors for custom options */}
            {periodType === 'CUSTOM_MONTH' && (
              <div className="flex gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <select value={month} onChange={e => setMonth(e.target.value)} className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm font-semibold bg-white">
                  {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                </select>
                <select value={year} onChange={e => setYear(e.target.value)} className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm font-semibold bg-white">
                  {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            )}

            {periodType === 'CUSTOM_RANGE' && (
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Start Date</label>
                  <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-semibold bg-white" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">End Date</label>
                  <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-semibold bg-white" />
                </div>
              </div>
            )}
          </div>

          {/* Step 2: Select Report Scope */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2 flex items-center gap-1.5">
              <FileText size={14} /> 2. Report Type & Scope
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: 'FULL', title: 'Full Business Audit', desc: 'Financials, inventory breakdown, & debts' },
                { id: 'EXECUTIVE', title: 'Executive Summary', desc: '1-page financial overview & margins' },
                { id: 'INVENTORY', title: 'Stock & Dispatches', desc: 'Item-level Stock-In & sales movement' },
              ].map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScope(item.id as ReportScope)}
                  className={`p-3 rounded-xl text-left border transition-all ${
                    scope === item.id
                      ? 'border-blue-600 bg-blue-50/60 ring-2 ring-blue-500/20'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900">{item.title}</p>
                  <p className="text-[11px] text-slate-500 mt-1 leading-snug">{item.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Live Preview Summary Box */}
          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-emerald-500" /> Report Summary Preview
              </span>
              <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-100">
                {reportData?.periodLabel || 'Loading...'}
              </span>
            </div>

            {loadingData ? (
              <div className="h-16 bg-slate-200/60 rounded-xl animate-pulse" />
            ) : reportData ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Sales Revenue</p>
                  <p className="text-sm font-bold font-mono text-slate-900">{formatGhc(reportData.totalRevenue)}</p>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Commission / Profit</p>
                  <p className="text-sm font-bold font-mono text-emerald-600">{formatGhc(reportData.totalCommission)}</p>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Stock Received</p>
                  <p className="text-sm font-bold font-mono text-amber-600">{formatGhc(reportData.totalStockReceived)}</p>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Net Cash Flow</p>
                  <p className={`text-sm font-bold font-mono ${reportData.netCashFlow >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {formatGhc(reportData.netCashFlow)}
                  </p>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Supplier Debt</p>
                  <p className="text-sm font-bold font-mono text-red-600">{formatGhc(reportData.totalOutstandingDebt)}</p>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Items Traded</p>
                  <p className="text-sm font-bold font-mono text-slate-800">{reportData.breakdown?.length || 0} products</p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">No data available for this range.</p>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-5 border-t border-gray-100 flex justify-end gap-3 bg-gray-50/50 rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-200/60 rounded-xl transition-colors"
          >
            Cancel
          </button>

          <ActionButton
            onClick={handleGeneratePDF}
            loading={generatingPDF}
            loadingText="Generating PDF..."
            disabled={!reportData || loadingData}
            className="px-5 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md shadow-blue-600/20 transition-all flex items-center gap-2 disabled:opacity-50"
          >
            <Download size={16} /> Download PDF Report
          </ActionButton>
        </div>

      </div>
    </div>
  );
}
