import React from 'react';
import { RunSummary, QuestionResult } from '../types';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Cpu, HelpCircle, CheckCircle, TrendingUp, AlertTriangle } from 'lucide-react';

interface DashboardViewProps {
  runs: RunSummary[];
  experiments: QuestionResult[];
  evaluatedModels: string[];
  runnableModels: string[];
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  runs,
  experiments,
  evaluatedModels,
  runnableModels,
}) => {
  // Exclude dry-runs from summary metrics
  const validRuns = runs.filter((r) => !r.dry_run);

  // Compute aggregated total questions, correct standard, correct cot
  let totalStandardCorrect = 0;
  let totalStandardTotal = 0;
  let totalCotCorrect = 0;
  let totalCotTotal = 0;

  validRuns.forEach((r) => {
    if (r.summary.standard) {
      totalStandardCorrect += r.summary.standard.correct;
      totalStandardTotal += r.summary.standard.total;
    }
    if (r.summary.cot) {
      totalCotCorrect += r.summary.cot.correct;
      totalCotTotal += r.summary.cot.total;
    }
  });

  const overallStandardAcc = totalStandardTotal > 0 ? (totalStandardCorrect / totalStandardTotal) * 100 : 0;
  const overallCotAcc = totalCotTotal > 0 ? (totalCotCorrect / totalCotTotal) * 100 : 0;
  const overallImprovement = overallCotAcc - overallStandardAcc;

  // Prepare Grouped Bar Chart Data: Standard vs CoT per Model
  const modelChartData = evaluatedModels.map((modelName) => {
    const modelRuns = validRuns.filter((r) => r.model_name === modelName);
    let stdCorr = 0, stdTot = 0, cotCorr = 0, cotTot = 0;

    modelRuns.forEach((r) => {
      if (r.summary.standard) {
        stdCorr += r.summary.standard.correct;
        stdTot += r.summary.standard.total;
      }
      if (r.summary.cot) {
        cotCorr += r.summary.cot.correct;
        cotTot += r.summary.cot.total;
      }
    });

    const stdAcc = stdTot > 0 ? Number(((stdCorr / stdTot) * 100).toFixed(1)) : 0;
    const cotAcc = cotTot > 0 ? Number(((cotCorr / cotTot) * 100).toFixed(1)) : 0;

    return {
      model: modelName,
      Standard: stdAcc,
      CoT: cotAcc,
    };
  });

  // Prepare Net CoT Gain Data (+pp Delta per Model)
  const deltaChartData = modelChartData.map((d) => ({
    model: d.model,
    'CoT Gain (+pp)': Number((d.CoT - d.Standard).toFixed(1)),
    stdAcc: d.Standard,
    cotAcc: d.CoT,
  }));

  // Prepare Grouped Bar Chart Data: Standard vs CoT by Category / Type
  const categoryStats: Record<string, { stdCorrect: number; stdTotal: number; cotCorrect: number; cotTotal: number }> = {};

  experiments.forEach((exp) => {
    const cat = exp.type || 'general';
    if (!categoryStats[cat]) {
      categoryStats[cat] = { stdCorrect: 0, stdTotal: 0, cotCorrect: 0, cotTotal: 0 };
    }
    if (exp.mode === 'standard') {
      categoryStats[cat].stdTotal += 1;
      if (exp.correct) categoryStats[cat].stdCorrect += 1;
    } else if (exp.mode === 'cot') {
      categoryStats[cat].cotTotal += 1;
      if (exp.correct) categoryStats[cat].cotCorrect += 1;
    }
  });

  const categoryChartData = Object.keys(categoryStats).map((cat) => {
    const s = categoryStats[cat];
    const stdAcc = s.stdTotal > 0 ? Number(((s.stdCorrect / s.stdTotal) * 100).toFixed(1)) : 0;
    const cotAcc = s.cotTotal > 0 ? Number(((s.cotCorrect / s.cotTotal) * 100).toFixed(1)) : 0;
    return {
      category: cat.toUpperCase(),
      Standard: stdAcc,
      CoT: cotAcc,
    };
  });

  // Model Parameter Scale Order (Wei et al. 2022 scaling curve)
  const modelScaleOrder = [
    'llama3.2',                  // ~3B
    'phi3:mini',                 // ~3.8B
    'mistral:7b',                // ~7B
    'llama3.1:8b-text-q4_K_M',   // ~8B
    'llama3.1:8b',               // ~8B
    'gemma2:9b',                 // ~9B
    'llama-3.3-70b-versatile',   // ~70B
  ];

  const solveRateLineData = evaluatedModels
    .slice()
    .sort((a, b) => {
      const ia = modelScaleOrder.indexOf(a);
      const ib = modelScaleOrder.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    })
    .map((modelName) => {
      const modelRuns = validRuns.filter((r) => r.model_name === modelName);
      let stdCorr = 0, stdTot = 0, cotCorr = 0, cotTot = 0;

      modelRuns.forEach((r) => {
        if (r.summary.standard) {
          stdCorr += r.summary.standard.correct;
          stdTot += r.summary.standard.total;
        }
        if (r.summary.cot) {
          cotCorr += r.summary.cot.correct;
          cotTot += r.summary.cot.total;
        }
      });

      const stdAcc = stdTot > 0 ? Number(((stdCorr / stdTot) * 100).toFixed(1)) : 0;
      const cotAcc = cotTot > 0 ? Number(((cotCorr / cotTot) * 100).toFixed(1)) : 0;

      return {
        model: modelName,
        'Standard Prompting': stdAcc,
        'Chain-of-Thought': cotAcc,
      };
    });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#18181B] font-sans">
          Experiment Dashboard
        </h1>
        <p className="text-xs font-mono text-[#71717A] mt-0.5">
          Real-time summary of Chain-of-Thought reasoning evaluation runs from disk
        </p>
      </div>

      {/* Summary Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Card 1: Evaluated Models Count */}
        <div className="bg-white border border-[#E4E4E7] p-4 rounded-sm shadow-none border-l-[3px] border-l-[#18181B]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-[#71717A]">MODELS EVALUATED</span>
            <Cpu className="w-4 h-4 text-[#71717A]" />
          </div>
          <div className="text-2xl font-mono font-bold text-[#18181B] mt-2">
            {evaluatedModels.length}
          </div>
          <div className="text-[11px] font-mono text-[#71717A] mt-1">
            of {runnableModels.length} runnable models
          </div>
        </div>

        {/* Card 2: Total Questions Evaluated */}
        <div className="bg-white border border-[#E4E4E7] p-4 rounded-sm shadow-none border-l-[3px] border-l-[#71717A]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-[#71717A]">TOTAL EVALUATIONS</span>
            <HelpCircle className="w-4 h-4 text-[#71717A]" />
          </div>
          <div className="text-2xl font-mono font-bold text-[#18181B] mt-2">
            {experiments.length}
          </div>
          <div className="text-[11px] font-mono text-[#71717A] mt-1">
            standard + CoT queries
          </div>
        </div>

        {/* Card 3: Overall Standard Accuracy */}
        <div className="bg-white border border-[#E4E4E7] p-4 rounded-sm shadow-none border-l-[3px] border-l-[#D97706]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-[#D97706]">STANDARD ACCURACY</span>
            <CheckCircle className="w-4 h-4 text-[#D97706]" />
          </div>
          <div className="text-2xl font-mono font-bold text-[#18181B] mt-2">
            {validRuns.length > 0 ? `${overallStandardAcc.toFixed(1)}%` : 'Not Evaluated'}
          </div>
          <div className="text-[11px] font-mono text-[#71717A] mt-1">
            {totalStandardCorrect}/{totalStandardTotal} questions correct
          </div>
        </div>

        {/* Card 4: Overall CoT Accuracy */}
        <div className="bg-white border border-[#E4E4E7] p-4 rounded-sm shadow-none border-l-[3px] border-l-[#4F46E5]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-[#4F46E5]">CoT ACCURACY</span>
            <CheckCircle className="w-4 h-4 text-[#4F46E5]" />
          </div>
          <div className="text-2xl font-mono font-bold text-[#18181B] mt-2">
            {validRuns.length > 0 ? `${overallCotAcc.toFixed(1)}%` : 'Not Evaluated'}
          </div>
          <div className="text-[11px] font-mono text-[#71717A] mt-1">
            {totalCotCorrect}/{totalCotTotal} questions correct
          </div>
        </div>

        {/* Card 5: Overall CoT Improvement (pp) */}
        <div className="bg-white border border-[#E4E4E7] p-4 rounded-sm shadow-none border-l-[3px] border-l-[#4F46E5]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-[#71717A]">CoT IMPROVEMENT</span>
            <TrendingUp className="w-4 h-4 text-[#4F46E5]" />
          </div>
          <div className="text-2xl font-mono font-bold text-[#4F46E5] mt-2">
            {validRuns.length > 0
              ? `${overallImprovement >= 0 ? '+' : ''}${overallImprovement.toFixed(1)} pp`
              : 'Not Evaluated'}
          </div>
          <div className="text-[11px] font-mono text-[#71717A] mt-1">
            percentage point gain
          </div>
        </div>
      </div>

      {/* Paper-Style Solve Rate Scaling Curve (Line Chart - Wei et al. 2022) */}
      <div className="bg-white border border-[#E4E4E7] p-5 rounded-sm shadow-none space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold font-sans text-[#18181B] flex items-center space-x-2">
              <TrendingUp className="w-4.5 h-4.5 text-[#4F46E5]" />
              <span>Model Solve Rate Scaling Curve: Standard vs. Chain-of-Thought</span>
            </h2>
            <p className="text-xs font-mono text-[#71717A] mt-0.5">
              Empirical solve rate (%) across models ordered by scale (Wei et al. 2022 paper visualization style)
            </p>
          </div>
          <span className="text-[11px] font-mono text-[#71717A] bg-[#FAFAFA] border border-[#E4E4E7] px-2.5 py-1 rounded">
            Dashed = Standard | Solid = CoT
          </span>
        </div>

        {solveRateLineData.length > 0 ? (
          <div className="h-72 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={solveRateLineData} margin={{ top: 15, right: 30, left: -10, bottom: 25 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F0" vertical={true} />
                <XAxis
                  dataKey="model"
                  tick={{ fontSize: 11, fontFamily: 'monospace', fill: '#18181B' }}
                  dy={10}
                />
                <YAxis
                  domain={[0, 100]}
                  unit="%"
                  tick={{ fontSize: 11, fontFamily: 'monospace', fill: '#71717A' }}
                />
                <Tooltip
                  contentStyle={{ backgroundColor: '#18181B', borderColor: '#18181B', borderRadius: '4px', color: '#FFF' }}
                  itemStyle={{ fontSize: '12px', fontFamily: 'monospace' }}
                  formatter={(val: any) => [`${val}%`, '']}
                />
                <Legend wrapperStyle={{ fontSize: '12px', fontFamily: 'monospace', paddingTop: '15px' }} />
                <Line
                  type="monotone"
                  dataKey="Standard Prompting"
                  stroke="#D97706"
                  strokeWidth={2.5}
                  strokeDasharray="5 5"
                  dot={{ r: 5, fill: '#D97706' }}
                  activeDot={{ r: 7 }}
                />
                <Line
                  type="monotone"
                  dataKey="Chain-of-Thought"
                  stroke="#4F46E5"
                  strokeWidth={3}
                  dot={{ r: 6, fill: '#4F46E5' }}
                  activeDot={{ r: 8 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-48 flex items-center justify-center border border-dashed border-[#E4E4E7] rounded-sm bg-[#FAFAFA]">
            <div className="text-center">
              <AlertTriangle className="w-6 h-6 text-[#71717A] mx-auto mb-2" />
              <span className="text-xs font-mono text-[#71717A]">No evaluation run files found to generate solve rate curve</span>
            </div>
          </div>
        )}
      </div>

      {/* Grouped Bar Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Net CoT Accuracy Gain (+pp) by Model */}
        <div className="bg-white border border-[#E4E4E7] p-5 rounded-sm shadow-none">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold font-sans text-[#18181B]">
                Net CoT Accuracy Gain by Model (+pp)
              </h2>
              <p className="text-xs font-mono text-[#71717A]">
                Percentage point accuracy gain achieved by enabling CoT (CoT % - Standard %)
              </p>
            </div>
          </div>

          {deltaChartData.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deltaChartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F0" vertical={false} />
                  <XAxis dataKey="model" tick={{ fontSize: 11, fontFamily: 'monospace', fill: '#71717A' }} />
                  <YAxis domain={[0, 'auto']} tick={{ fontSize: 11, fontFamily: 'monospace', fill: '#71717A' }} unit="pp" />
                  <Tooltip
                    content={({ active, payload, label }: any) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="bg-[#18181B] text-white p-3 rounded text-xs font-mono border border-[#27272A] shadow-md space-y-1">
                            <div className="font-bold text-white border-b border-[#3F3F46] pb-1">{label}</div>
                            <div>Standard Acc: <span className="text-[#D97706] font-bold">{data.stdAcc}%</span></div>
                            <div>CoT Acc: <span className="text-[#818CF8] font-bold">{data.cotAcc}%</span></div>
                            <div className="pt-1 text-[#A1A1AA]">
                              CoT Gain: <span className="text-[#818CF8] font-bold">+{data['CoT Gain (+pp)']} pp</span>
                              {data.stdAcc === 100 && (
                                <span className="block text-[10px] text-[#A1A1AA] mt-0.5 text-[#34D399]">
                                  (Ceiling Accuracy: 100% Direct Acc)
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="CoT Gain (+pp)" fill="#4F46E5" radius={[2, 2, 0, 0]} minPointSize={4} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center border border-dashed border-[#E4E4E7] rounded-sm bg-[#FAFAFA]">
              <div className="text-center">
                <AlertTriangle className="w-6 h-6 text-[#71717A] mx-auto mb-2" />
                <span className="text-xs font-mono text-[#71717A]">Not Evaluated — No run files found</span>
              </div>
            </div>
          )}
        </div>

        {/* Chart 2: Standard vs CoT Accuracy by Question Type */}
        <div className="bg-white border border-[#E4E4E7] p-5 rounded-sm shadow-none">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold font-sans text-[#18181B]">
                Accuracy by Category / Question Type
              </h2>
              <p className="text-xs font-mono text-[#71717A]">
                Evaluating performance across problem categories
              </p>
            </div>
          </div>

          {categoryChartData.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F0" vertical={false} />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fontFamily: 'monospace', fill: '#71717A' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fontFamily: 'monospace', fill: '#71717A' }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#18181B', borderColor: '#18181B', borderRadius: '2px', color: '#FFF' }}
                    itemStyle={{ fontSize: '12px', fontFamily: 'monospace' }}
                    formatter={(val: any) => [`${val}%`, '']}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', fontFamily: 'monospace', paddingTop: '10px' }} />
                  <Bar dataKey="Standard" fill="#D97706" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="CoT" fill="#4F46E5" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center border border-dashed border-[#E4E4E7] rounded-sm bg-[#FAFAFA]">
              <div className="text-center">
                <AlertTriangle className="w-6 h-6 text-[#71717A] mx-auto mb-2" />
                <span className="text-xs font-mono text-[#71717A]">Not Evaluated — No category data available</span>
              </div>
            </div>
          )}
        </div>
      </div>

    </div>
  );
};
