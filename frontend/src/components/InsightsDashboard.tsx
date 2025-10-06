import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../api/backend';

const formatNum = (n: number | null, suffix = '') => (n == null ? 'N/A' : `${n.toLocaleString()}${suffix}`);

const InsightsDashboard: React.FC = () => {
  const loc = useLocation();
  // expect plan analysis passed via navigation state
  const state: any = (loc.state || {});
  const summary = state.summary || {};
  const baseline = summary?.baseline || {};
  const chosen = summary?.chosen_loop || null;
  const chosen_loop_liters = summary?.chosen_loop_liters ?? null;

  // compute household-scale example based on waterSavingsPct
  const waterSavingsPct = state?.waterSavingsPct ?? null;
  const litersSaved = state?.litersSaved ?? null;

  // Derived numbers (from your spec): when we have percent we compute scaled examples
  const household_example = waterSavingsPct != null ? {
    daily_gal: Math.round((waterSavingsPct / 100) * 20.7 * 1000) / 1000
  } : null;

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-blue-900 to-black text-white p-8">
      <div className="max-w-6xl mx-auto bg-black/40 border border-blue-900/30 rounded-2xl p-8 grid grid-cols-12 gap-6" style={{backdropFilter: 'blur(8px)'}}>
        <div className="col-span-12">
          <h1 className="text-4xl font-bold">Insights Dashboard — Water Savings</h1>
          <p className="text-gray-300 mt-2">Summary derived from the last optimization run.</p>
        </div>

        <div className="col-span-4 bg-black/60 rounded-xl p-6">
          <h3 className="text-sm text-blue-200 font-medium">Plan Baseline (lawn)</h3>
          <div className="mt-3 text-white font-bold text-2xl">{formatNum(baseline?.total_liters)} L</div>
          <div className="text-sm text-gray-300 mt-2">Area: {formatNum(baseline?.covered_m2, ' m²')}</div>
        </div>

        <div className="col-span-4 bg-black/60 rounded-xl p-6">
          <h3 className="text-sm text-blue-200 font-medium">Optimized (chosen)</h3>
          <div className="mt-3 text-white font-bold text-2xl">{formatNum(chosen_loop_liters)} L</div>
          <div className="text-sm text-gray-300 mt-2">Loop chosen: {chosen ?? 'N/A'}</div>
        </div>

        <div className="col-span-4 bg-black/60 rounded-xl p-6">
          <h3 className="text-sm text-blue-200 font-medium">Savings</h3>
          <div className="mt-3 text-white font-bold text-2xl">{state?.waterSavingsPct ?? 'N/A'}%</div>
          <div className="text-sm text-gray-300 mt-2">Liters saved: {formatNum(state?.litersSaved)} L</div>
        </div>

        <div className="col-span-12 mt-4 bg-black/50 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-white">Scaled Impact Examples</h3>
          <div className="mt-3 text-gray-300">
            <p className="mb-2">Household example (based on your saved %):</p>
            <ul className="list-disc ml-6 text-sm text-gray-200">
              <li>Approx. {formatNum(litersSaved)} liters saved (example)</li>
              <li>Per month: ~{formatNum(litersSaved != null ? litersSaved * 30 : null)} liters</li>
            </ul>
          </div>
        </div>

        <div className="col-span-12 mt-4 bg-black/40 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-white">Large-scale Projections</h3>
          <div className="mt-3 text-gray-300 text-sm">
            <p className="mb-2">Using the percentages you provided, we can present example civic-scale numbers:</p>
            <ul className="list-disc ml-6 space-y-2">
              <li><strong>UTA Campus</strong> (120 acres): {"~5,386,500"} gallons/mo (~65,558,250 gal/yr)</li>
              <li><strong>Texas</strong>: ~38.4 billion gallons/year saved</li>
              <li><strong>USA</strong>: ~438 billion gallons/year saved</li>
            </ul>
            <p className="mt-3 text-yellow-300 italic">That’s nearly a million dollars a year that could be reinvested into student programs, scholarships, sustainability efforts, or deferred maintenance — from smarter watering alone.</p>
          </div>
        </div>

        <div className="col-span-12 mt-4 bg-black/30 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-white">AI Forecast Report</h3>
          <div className="mt-3 text-gray-300 text-sm">
            <ReportView state={state} />
          </div>
        </div>

      </div>
    </div>
  );
};

export default InsightsDashboard;

// Small component that requests a forecast report from backend and renders it
function ReportView({ state }: { state: any }) {
  const [report, setReport] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function fetchReport() {
      if (!state) return;
      const payload: any = {
        sessionId: state?.summary?.sessionId || undefined,
        waterSavingsPct: state?.waterSavingsPct,
        litersSaved: state?.litersSaved,
        extras: state?.summary || {}
      };
      try {
        setLoading(true);
        const res = await api.postForecastReport(payload);
        if (!mounted) return;
        setReport(res?.reportText || JSON.stringify(res));
      } catch (e) {
        console.warn('Forecast request failed', e);
        if (mounted) setReport('Forecast request failed.');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    fetchReport();
    return () => { mounted = false; };
  }, [state]);

  if (loading) return <div className="text-gray-300">Generating forecast report…</div>;
  if (!report) return <div className="text-gray-400">No forecast available.</div>;
  return <pre className="whitespace-pre-wrap text-sm text-gray-100 bg-black/20 p-3 rounded">{report}</pre>;
}
