// Requires: npm install chart.js react-chartjs-2
import React from 'react';
import { motion } from 'framer-motion';
// Charts: react-chartjs-2 + chart.js
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Filler, Tooltip, Legend);

// small stat card component (not used directly in this view)

const Dashboard: React.FC = () => {
  // Dummy baseline assumptions (these are example numbers used for visualization only).
  const baselineAnnualLiters = 3.785e10; // example: 10 billion gallons -> liters
  const savePct = 15; // from user

  // Derived numbers
  const annualSavedLiters = baselineAnnualLiters * (savePct / 100);
  const usdPer1000Gal = 15.21;
  const litersPerGallon = 3.78541;
  const annualSavedGallons = annualSavedLiters / litersPerGallon;
  const annualSavedDollars = (annualSavedGallons / 1000) * usdPer1000Gal;

  // Lives impacted estimate: assume 300 L/person/day baseline (example)
  const perPersonDailyLiters = 300;
  const livesImpacted = Math.round(annualSavedLiters / (perPersonDailyLiters * 365));

  // Monthly projection (12 months) showing baseline vs optimized
  const months = Array.from({length:12}, (_,i)=>`M${i+1}`);
  const baselineMonthly = months.map(() => baselineAnnualLiters / 12);
  const optimizedMonthly = baselineMonthly.map(v => v * (1 - savePct/100));

  const monthlyData = {
    labels: months,
    datasets: [
      {
        label: 'Baseline (L)',
        data: baselineMonthly,
        borderColor: 'rgba(99,102,241,0.9)',
        backgroundColor: 'rgba(99,102,241,0.12)',
        fill: true,
        tension: 0.3,
      },
      {
        label: 'Optimized (L)',
        data: optimizedMonthly,
        borderColor: 'rgba(34,197,94,0.9)',
        backgroundColor: 'rgba(34,197,94,0.12)',
        fill: true,
        tension: 0.3,
      }
    ]
  };

  // Sprinkler rotation comparison (60 time steps)
  const steps = Array.from({length:60}, (_,i)=>i);
  const normalFlow = steps.map(()=>8); // constant level
  // smart sprinkler: dip in middle
  const smartFlow = steps.map(i => {
    const center = 30;
    const dist = Math.abs(i - center);
    const reduction = Math.max(0, (10 - dist)/10); // simple bell-ish
    const level = 8 - reduction * 3; // drop by up to 3 levels
    return Math.round(level*10)/10;
  });

  const sprinklerData = {
    labels: steps,
    datasets: [
      { label: 'Normal Sprinkler (flow level)', data: normalFlow, borderColor: 'rgba(239,68,68,0.9)', tension: 0.2 },
      { label: 'Smart Sprinkler (flow level)', data: smartFlow, borderColor: 'rgba(34,197,94,0.95)', tension: 0.2 }
    ]
  };

  // Coverage bar: equal coverage but different water usage
  const coverageData = {
    labels: ['Coverage (m²)'],
    datasets: [
      { label: 'Normal (water L)', data: [baselineAnnualLiters], backgroundColor: 'rgba(239,68,68,0.7)' },
      { label: 'Smart (water L)', data: [annualSavedLiters ? baselineAnnualLiters*(1-savePct/100) : 0], backgroundColor: 'rgba(34,197,94,0.7)' }
    ]
  };

  // Projected growth polygon: simple projection over 5 years compounding small adoption growth
  const years = [0,1,2,3,4,5];
  const adoption = years.map(y => 1 - Math.pow(0.9, y)); // adoption fraction
  const yearlySaved = adoption.map(a => baselineAnnualLiters * (savePct/100) * a);
  const polygonData = {
    labels: years.map(y=>`Y${y}`),
    datasets: [{ label: 'Projected Annual Saved (L)', data: yearlySaved, backgroundColor: 'rgba(59,130,246,0.2)', borderColor: 'rgba(59,130,246,0.9)', fill: true }]
  };

  const fadeUp = { initial: { opacity: 0, y: 16 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true }, transition: { duration: 0.6 } };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-blue-900 to-black text-white py-8">
      <div className="w-full max-w-7xl mx-auto space-y-6 px-4">
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-12 md:col-span-4">
            <motion.div {...fadeUp} className="bg-black/60 border border-blue-800/60 rounded-xl p-6 shadow-xl">
              <h3 className="text-sm text-blue-200 font-medium">Annual Water Saved</h3>
              <p className="text-3xl text-white font-bold mt-3">{annualSavedLiters.toLocaleString(undefined, {maximumFractionDigits:0})} L</p>
              <p className="text-xs text-gray-300 mt-2">Estimated savings at {savePct}%</p>
            </motion.div>
            <motion.div {...fadeUp} className="mt-4 bg-black/60 border border-blue-800/60 rounded-xl p-6 shadow-xl">
              <h3 className="text-sm text-blue-200 font-medium">Estimated $ Savings</h3>
              <p className="text-3xl text-white font-bold mt-3">${annualSavedDollars.toLocaleString(undefined, {maximumFractionDigits:0})}</p>
              <p className="text-xs text-gray-300 mt-2">Assumes ${usdPer1000Gal}/1000 gal</p>
            </motion.div>
            <motion.div {...fadeUp} className="mt-4 bg-black/60 border border-blue-800/60 rounded-xl p-6 shadow-xl">
              <h3 className="text-sm text-blue-200 font-medium">Estimated Lives Impacted</h3>
              <p className="text-3xl text-white font-bold mt-3">{livesImpacted.toLocaleString()}</p>
              <p className="text-xs text-gray-300 mt-2">Assumes ~{perPersonDailyLiters} L per person per day</p>
            </motion.div>
          </div>

          <div className="col-span-12 md:col-span-5 space-y-6">
            <motion.div {...fadeUp} className="bg-black/50 border border-blue-800/40 rounded-xl p-6 shadow-xl">
              <h3 className="text-sm text-blue-200 font-medium">Monthly Usage Projection</h3>
              <div className="mt-4">
                <Line data={monthlyData} options={{ responsive: true, plugins: { legend: { position: 'bottom' } }, scales: { y: { ticks: { callback: (v: any) => Number(v).toLocaleString() } } } }} />
              </div>
            </motion.div>

            <motion.div {...fadeUp} className="bg-black/50 border border-blue-800/40 rounded-xl p-6 shadow-xl">
              <h3 className="text-sm text-blue-200 font-medium">Sprinkler Flow Comparison (one rotation)</h3>
              <div className="mt-4">
                <Line data={sprinklerData} options={{ responsive: true, plugins: { legend: { position: 'bottom' } }, scales: { y: { min: 0, max: 10 } } }} />
              </div>
            </motion.div>
          </div>

          <div className="col-span-12 md:col-span-3 space-y-6">
            <motion.div {...fadeUp} className="bg-black/50 border border-blue-800/40 rounded-xl p-6 shadow-xl">
              <h3 className="text-sm text-blue-200 font-medium">Coverage vs Water</h3>
              <div className="mt-4">
                <Bar data={coverageData} options={{ indexAxis: 'y', responsive: true, plugins: { legend: { position: 'bottom' } } }} />
                <p className="text-xs text-gray-300 mt-2">Coverage equal; smart sprinkler reduces total water by {savePct}%.</p>
              </div>
            </motion.div>

            <motion.div {...fadeUp} className="bg-black/50 border border-blue-800/40 rounded-xl p-6 shadow-xl">
              <h3 className="text-sm text-blue-200 font-medium">Projected Saved Growth</h3>
              <div className="mt-4">
                <Bar data={polygonData} options={{ responsive: true, plugins: { legend: { display: false } } }} />
                <p className="text-xs text-gray-300 mt-2">Assumes gradual adoption; visualizes cumulative saved liters per year.</p>
              </div>
            </motion.div>
          </div>
        </div>

        
      </div>
    </div>
  );
};

export default Dashboard;
