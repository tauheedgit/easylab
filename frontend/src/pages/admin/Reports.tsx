import React, { useState } from 'react';
import api from '../../utils/api';
import { useToast } from '../../components/ui/Toast';
import Button from '../../components/ui/Button';
import { StatCard } from '../../components/ui/Card';

type ReportType = 'daily' | 'weekly' | 'monthly' | 'collector';

const Reports: React.FC = () => {
  const { showToast } = useToast();
  const [reportType, setReportType] = useState<ReportType>('daily');
  const [data, setData] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const fetchReport = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (dateFrom) params.from = dateFrom;
      if (dateTo) params.to = dateTo;
      const res = await api.get(`/reports/${reportType}`, { params });
      const d = res.data.data;
      if (Array.isArray(d)) {
        setData(d);
      } else {
        setData(d?.collections || []);
        setSummary(d);
      }
    } catch {
      setData([]);
      setSummary(null);
    }
    setLoading(false);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const params: any = {};
      if (dateFrom) params.from = dateFrom;
      if (dateTo) params.to = dateTo;
      const res = await api.get('/reports/export.csv', { params, responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `report-${reportType}-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Report exported');
    } catch {
      showToast('Export failed', 'error');
    }
    setExporting(false);
  };

  const tabStyles = (t: ReportType) =>
    reportType === t
      ? 'bg-primary-600 text-white'
      : 'bg-white text-gray-600 hover:bg-gray-50';

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Reports & Analytics</h1>
        <Button variant="outline" onClick={handleExport} loading={exporting}>Export CSV</Button>
      </div>

      {/* Report Type Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {(['daily', 'weekly', 'monthly', 'collector'] as ReportType[]).map((t) => (
          <button key={t} onClick={() => { setReportType(t); fetchReport(); }}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${tabStyles(t)}`}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* Date Range Filter */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">From</label>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="input-field sm:w-44" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">To</label>
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="input-field sm:w-44" />
        </div>
        <div className="flex items-end">
          <Button onClick={fetchReport} loading={loading}>Generate</Button>
        </div>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard title="Total Collections" value={summary.totalCollections ?? data.length} color="blue" icon={<span>📋</span>} />
          <StatCard title="Total Revenue" value={`₹${summary.totalRevenue ?? 0}`} color="teal" icon={<span>💰</span>} />
          <StatCard title="Total Paid" value={`₹${summary.totalPaid ?? 0}`} color="green" icon={<span>✅</span>} />
          <StatCard title="Total Pending" value={`₹${summary.totalPending ?? 0}`} color="red" icon={<span>⏳</span>} />
        </div>
      )}

      {/* Data Table */}
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-600 border-t-transparent" />
        </div>
      ) : data.length > 0 ? (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                {reportType === 'collector' ? (
                  <>
                    <th className="text-left py-3 px-3 font-medium text-gray-500">Collector</th>
                    <th className="text-right py-3 px-3 font-medium text-gray-500">Collections</th>
                    <th className="text-right py-3 px-3 font-medium text-gray-500">Revenue</th>
                  </>
                ) : (
                  <>
                    <th className="text-left py-3 px-3 font-medium text-gray-500">Date</th>
                    <th className="text-left py-3 px-3 font-medium text-gray-500">Collection ID</th>
                    <th className="text-left py-3 px-3 font-medium text-gray-500">Customer</th>
                    <th className="text-left py-3 px-3 font-medium text-gray-500">Collector</th>
                    <th className="text-right py-3 px-3 font-medium text-gray-500">Amount</th>
                    <th className="text-right py-3 px-3 font-medium text-gray-500">Paid</th>
                    <th className="text-right py-3 px-3 font-medium text-gray-500">Remaining</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {data.map((row: any, i: number) => (
                <tr key={i} className="border-b border-gray-50 hover:bg-gray-50">
                  {reportType === 'collector' ? (
                    <>
                      <td className="py-3 px-3 font-medium">{row.collector_name || 'Unknown'}</td>
                      <td className="py-3 px-3 text-right">{row.count || row.collections}</td>
                      <td className="py-3 px-3 text-right font-medium">₹{row.revenue || row.total}</td>
                    </>
                  ) : (
                    <>
                      <td className="py-3 px-3">{row.date || row.collection_date}</td>
                      <td className="py-3 px-3 font-mono text-xs text-primary-600">{row.collection_id}</td>
                      <td className="py-3 px-3">{row.customer_name}</td>
                      <td className="py-3 px-3">{row.collector_name || '—'}</td>
                      <td className="py-3 px-3 text-right">₹{row.total_amount}</td>
                      <td className="py-3 px-3 text-right">₹{row.paid_amount || 0}</td>
                      <td className="py-3 px-3 text-right">₹{row.remaining_amount || 0}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card text-center py-12">
          <p className="text-gray-400">No data found. Click "Generate" to fetch the report.</p>
        </div>
      )}
    </div>
  );
};

export default Reports;
