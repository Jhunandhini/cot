import React, { useState } from 'react';
import { QuestionResult } from '../types';
import { Cpu, AlertCircle, Clock, Zap, ChevronDown, ChevronUp } from 'lucide-react';

interface ModelsViewProps {
  experiments: QuestionResult[];
  evaluatedModels: string[];
  runnableModels?: string[];
}

export const ModelsView: React.FC<ModelsViewProps> = ({
  experiments,
  evaluatedModels,
}) => {
  const [expandedFailures, setExpandedFailures] = useState<Record<string, boolean>>({});

  const toggleFailure = (key: string) => {
    setExpandedFailures((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#18181B] font-sans">
          Model Performance Cards
        </h1>
        <p className="text-xs font-mono text-[#71717A] mt-0.5">
          Detailed metrics, category breakdowns, and actual standard-mode failures by model
        </p>
      </div>

      {/* Section 1: Evaluated Model Cards */}
      <div className="space-y-6">
        {evaluatedModels.length === 0 ? (
          <div className="bg-white border border-[#E4E4E7] p-8 text-center rounded-sm">
            <Cpu className="w-8 h-8 text-[#71717A] mx-auto mb-2" />
            <p className="text-sm font-mono text-[#71717A]">Not Evaluated — No evaluated models found in results files</p>
          </div>
        ) : (
          evaluatedModels.map((modelName) => {
            const modelExps = experiments.filter((e) => e.model_name === modelName);
            const stdExps = modelExps.filter((e) => e.mode === 'standard');
            const cotExps = modelExps.filter((e) => e.mode === 'cot');

            const stdCorrect = stdExps.filter((e) => e.correct).length;
            const stdAcc = stdExps.length > 0 ? (stdCorrect / stdExps.length) * 100 : 0;

            const cotCorrect = cotExps.filter((e) => e.correct).length;
            const cotAcc = cotExps.length > 0 ? (cotCorrect / cotExps.length) * 100 : 0;

            const improvement = cotAcc - stdAcc;

            // Avg latency and token count
            const avgLatency =
              modelExps.length > 0
                ? Math.round(modelExps.reduce((acc, e) => acc + (e.latency_ms || 0), 0) / modelExps.length)
                : 0;

            const avgTokens =
              modelExps.length > 0
                ? Math.round(modelExps.reduce((acc, e) => acc + (e.token_count || 0), 0) / modelExps.length)
                : 0;

            // Category breakdown
            const categories: Record<string, { stdAcc: number; cotAcc: number }> = {};
            const catNames = Array.from(new Set(modelExps.map((e) => e.type || 'general')));

            catNames.forEach((cat) => {
              const catStd = stdExps.filter((e) => (e.type || 'general') === cat);
              const catCot = cotExps.filter((e) => (e.type || 'general') === cat);
              const sAcc = catStd.length > 0 ? (catStd.filter((e) => e.correct).length / catStd.length) * 100 : 0;
              const cAcc = catCot.length > 0 ? (catCot.filter((e) => e.correct).length / catCot.length) * 100 : 0;
              categories[cat] = { stdAcc: sAcc, cotAcc: cAcc };
            });

            // Up to 3 real standard-mode failure examples pulled directly from results[]
            const stdFailures = stdExps.filter((e) => !e.correct).slice(0, 3);

            return (
              <div
                key={modelName}
                className="bg-white border border-[#E4E4E7] rounded-sm shadow-none border-l-[3px] border-l-[#4F46E5] overflow-hidden"
              >
                {/* Model Header */}
                <div className="p-5 border-b border-[#E4E4E7] flex flex-wrap items-center justify-between gap-4 bg-[#FAFAFA]">
                  <div>
                    <div className="flex items-center space-x-2">
                      <Cpu className="w-4 h-4 text-[#18181B]" />
                      <h2 className="font-mono text-base font-bold text-[#18181B]">{modelName}</h2>
                      <span className="text-[10px] font-mono border border-[#E4E4E7] bg-white text-[#71717A] px-2 py-0.5 rounded">
                        Evaluated ({modelExps.length} records)
                      </span>
                    </div>
                  </div>

                  {/* Summary Metrics */}
                  <div className="flex items-center space-x-6">
                    <div className="text-right">
                      <span className="text-[10px] font-mono text-[#D97706] block">STANDARD</span>
                      <span className="font-mono text-sm font-bold text-[#18181B]">
                        {stdAcc.toFixed(1)}%
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-mono text-[#4F46E5] block">CoT ACCURACY</span>
                      <span className="font-mono text-sm font-bold text-[#18181B]">
                        {cotAcc.toFixed(1)}%
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-mono text-[#71717A] block">IMPROVEMENT</span>
                      <span className="font-mono text-sm font-bold text-[#4F46E5]">
                        {improvement >= 0 ? '+' : ''}
                        {improvement.toFixed(1)} pp
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Content Grid */}
                <div className="p-5 grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Left Column: Latency, Tokens & Categories */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-mono font-semibold text-[#71717A] uppercase tracking-wider">
                      Performance Metrics
                    </h3>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-[#FAFAFA] border border-[#E4E4E7] p-3 rounded-sm">
                        <div className="flex items-center space-x-1.5 text-xs text-[#71717A] font-mono">
                          <Clock className="w-3.5 h-3.5" />
                          <span>AVG LATENCY</span>
                        </div>
                        <div className="font-mono text-base font-bold text-[#18181B] mt-1">
                          {avgLatency} ms
                        </div>
                      </div>

                      <div className="bg-[#FAFAFA] border border-[#E4E4E7] p-3 rounded-sm">
                        <div className="flex items-center space-x-1.5 text-xs text-[#71717A] font-mono">
                          <Zap className="w-3.5 h-3.5" />
                          <span>AVG TOKENS</span>
                        </div>
                        <div className="font-mono text-base font-bold text-[#18181B] mt-1">
                          {avgTokens}
                        </div>
                      </div>
                    </div>

                    {/* Category Breakdown */}
                    <div>
                      <h4 className="text-xs font-mono text-[#71717A] mb-2">CATEGORY ACCURACY BREAKDOWN</h4>
                      <div className="space-y-2">
                        {Object.entries(categories).map(([cat, stats]) => (
                          <div key={cat} className="bg-[#FAFAFA] border border-[#E4E4E7] p-2.5 rounded-sm">
                            <div className="flex justify-between items-center text-xs font-mono mb-1">
                              <span className="font-medium text-[#18181B]">{cat.toUpperCase()}</span>
                              <span className="text-[#4F46E5]">
                                CoT: {stats.cotAcc.toFixed(0)}% vs Std: {stats.stdAcc.toFixed(0)}%
                              </span>
                            </div>
                            <div className="w-full bg-[#E4E4E7] h-1.5 rounded-full overflow-hidden flex">
                              <div
                                className="bg-[#D97706] h-full"
                                style={{ width: `${stats.stdAcc}%` }}
                                title={`Standard: ${stats.stdAcc.toFixed(1)}%`}
                              />
                              <div
                                className="bg-[#4F46E5] h-full"
                                style={{ width: `${Math.max(0, stats.cotAcc - stats.stdAcc)}%` }}
                                title={`CoT: ${stats.cotAcc.toFixed(1)}%`}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Right 2 Columns: Real Failure Examples (Standard-mode wrong answers) */}
                  <div className="lg:col-span-2 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-mono font-semibold text-[#71717A] uppercase tracking-wider flex items-center space-x-1.5">
                        <AlertCircle className="w-3.5 h-3.5 text-[#D97706]" />
                        <span>Standard-Mode Real Failure Examples (Max 3)</span>
                      </h3>
                      <span className="text-[11px] font-mono text-[#71717A]">
                        {stdExps.filter((e) => !e.correct).length} total failures
                      </span>
                    </div>

                    {stdFailures.length === 0 ? (
                      <div className="bg-[#FAFAFA] border border-[#E4E4E7] p-4 text-center rounded-sm">
                        <span className="text-xs font-mono text-[#71717A]">
                          No standard-mode failures recorded for this model
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {stdFailures.map((fail, idx) => {
                          const failKey = `${modelName}-${fail.id}-${idx}`;
                          const isExpanded = expandedFailures[failKey];

                          return (
                            <div
                              key={failKey}
                              className="bg-[#FAFAFA] border border-[#E4E4E7] rounded-sm p-3 border-l-[3px] border-l-[#D97706]"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="space-y-1">
                                  <div className="flex items-center space-x-2">
                                    <span className="font-mono text-xs font-bold text-[#18181B] bg-white px-1.5 py-0.5 border border-[#E4E4E7] rounded">
                                      {fail.id}
                                    </span>
                                    <span className="text-[10px] font-mono text-[#71717A] uppercase">
                                      {fail.type || 'general'}
                                    </span>
                                  </div>
                                  <p className="text-xs font-sans text-[#18181B] line-clamp-2">
                                    {fail.question}
                                  </p>
                                </div>

                                <button
                                  onClick={() => toggleFailure(failKey)}
                                  className="text-xs font-mono text-[#71717A] hover:text-[#18181B] flex items-center space-x-1 shrink-0 bg-white border border-[#E4E4E7] px-2 py-1 rounded"
                                >
                                  <span>{isExpanded ? 'Hide Output' : 'View Output'}</span>
                                  {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                </button>
                              </div>

                              <div className="mt-2 grid grid-cols-2 gap-2 text-xs font-mono pt-2 border-t border-[#E4E4E7]">
                                <div>
                                  <span className="text-[#71717A]">Gold Answer: </span>
                                  <span className="font-bold text-[#18181B]">{fail.gold_answer}</span>
                                </div>
                                <div>
                                  <span className="text-[#71717A]">Predicted: </span>
                                  <span className="font-bold text-red-600">{fail.predicted_answer || '(Empty)'}</span>
                                </div>
                              </div>

                              {isExpanded && (
                                <div className="mt-3 text-xs font-mono bg-[#18181B] text-white p-3 rounded-sm overflow-x-auto">
                                  <div className="text-[10px] text-[#A1A1AA] mb-1">// Raw Output Completion</div>
                                  <pre className="whitespace-pre-wrap">{fail.raw_output}</pre>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
