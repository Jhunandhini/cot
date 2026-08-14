import React, { useState, useMemo } from 'react';
import { QuestionResult } from '../types';
import { Search, Filter, Check, X, ChevronDown, ChevronUp } from 'lucide-react';

interface ExperimentsViewProps {
  experiments: QuestionResult[];
  evaluatedModels: string[];
}

export const ExperimentsView: React.FC<ExperimentsViewProps> = ({ experiments, evaluatedModels }) => {
  const [search, setSearch] = useState('');
  const [modelFilter, setModelFilter] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [correctFilter, setCorrectFilter] = useState<string>('all');

  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const categories = useMemo(() => {
    return Array.from(new Set(experiments.map((e) => e.type || 'general'))).sort();
  }, [experiments]);

  // Filtered experiments
  const filteredExperiments = useMemo(() => {
    return experiments.filter((e) => {
      if (modelFilter !== 'all' && e.model_name !== modelFilter) return false;
      if (modeFilter !== 'all' && e.mode !== modeFilter) return false;
      if (categoryFilter !== 'all' && (e.type || 'general') !== categoryFilter) return false;
      if (correctFilter === 'pass' && !e.correct) return false;
      if (correctFilter === 'fail' && e.correct) return false;

      if (search.trim()) {
        const query = search.toLowerCase();
        const qMatch = e.question.toLowerCase().includes(query);
        const predMatch = (e.predicted_answer || '').toLowerCase().includes(query);
        const idMatch = (e.id || '').toLowerCase().includes(query);
        if (!qMatch && !predMatch && !idMatch) return false;
      }

      return true;
    });
  }, [experiments, modelFilter, modeFilter, categoryFilter, correctFilter, search]);

  const toggleRow = (key: string) => {
    setExpandedRow((prev) => (prev === key ? null : key));
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#18181B] font-sans">
          Raw Experiment Records ({filteredExperiments.length} of {experiments.length})
        </h1>
        <p className="text-xs font-mono text-[#71717A] mt-0.5">
          Complete, filterable database of individual question evaluation executions
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-[#E4E4E7] p-4 rounded-sm shadow-none space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search question text, ID, or predicted answer..."
              className="w-full bg-[#FAFAFA] border border-[#E4E4E7] text-xs font-mono pl-9 pr-3 py-2 rounded-sm focus:outline-none focus:border-[#18181B]"
            />
          </div>

          <div className="flex items-center space-x-2 text-xs font-mono text-[#71717A]">
            <Filter className="w-3.5 h-3.5" />
            <span>Filters:</span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
          {/* Model Filter */}
          <div>
            <label className="block text-[10px] text-[#71717A] mb-1">MODEL</label>
            <select
              value={modelFilter}
              onChange={(e) => setModelFilter(e.target.value)}
              className="w-full bg-[#FAFAFA] border border-[#E4E4E7] py-1.5 px-2 rounded-sm focus:outline-none focus:border-[#18181B]"
            >
              <option value="all">All Models ({evaluatedModels.length})</option>
              {evaluatedModels.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {/* Mode Filter */}
          <div>
            <label className="block text-[10px] text-[#71717A] mb-1">PROMPT MODE</label>
            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              className="w-full bg-[#FAFAFA] border border-[#E4E4E7] py-1.5 px-2 rounded-sm focus:outline-none focus:border-[#18181B]"
            >
              <option value="all">All Modes</option>
              <option value="standard">Standard (Q → A)</option>
              <option value="cot">CoT (Step-by-Step)</option>
            </select>
          </div>

          {/* Category Filter */}
          <div>
            <label className="block text-[10px] text-[#71717A] mb-1">CATEGORY</label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full bg-[#FAFAFA] border border-[#E4E4E7] py-1.5 px-2 rounded-sm focus:outline-none focus:border-[#18181B]"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c.toUpperCase()}
                </option>
              ))}
            </select>
          </div>

          {/* Correctness Filter */}
          <div>
            <label className="block text-[10px] text-[#71717A] mb-1">RESULT</label>
            <select
              value={correctFilter}
              onChange={(e) => setCorrectFilter(e.target.value)}
              className="w-full bg-[#FAFAFA] border border-[#E4E4E7] py-1.5 px-2 rounded-sm focus:outline-none focus:border-[#18181B]"
            >
              <option value="all">All Results</option>
              <option value="pass">Pass (✓ Correct)</option>
              <option value="fail">Fail (✗ Incorrect)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Experiments Table */}
      <div className="bg-white border border-[#E4E4E7] rounded-sm overflow-hidden shadow-none">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs font-mono">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-[#E4E4E7] text-[#71717A] text-[11px]">
                <th className="py-2.5 px-3 w-10">MODE</th>
                <th className="py-2.5 px-3">MODEL</th>
                <th className="py-2.5 px-3">ID</th>
                <th className="py-2.5 px-3">CATEGORY</th>
                <th className="py-2.5 px-3">PREDICTED / GOLD</th>
                <th className="py-2.5 px-3 text-center">RESULT</th>
                <th className="py-2.5 px-3 text-right">LATENCY</th>
                <th className="py-2.5 px-3 text-right">TOKENS</th>
                <th className="py-2.5 px-3 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7]">
              {filteredExperiments.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-[#71717A]">
                    No experiment records found matching current filters
                  </td>
                </tr>
              ) : (
                filteredExperiments.map((row, idx) => {
                  const rowKey = `${row.run_id}-${row.id}-${row.mode}-${idx}`;
                  const isExpanded = expandedRow === rowKey;
                  const isCot = row.mode === 'cot';

                  return (
                    <React.Fragment key={rowKey}>
                      <tr
                        onClick={() => toggleRow(rowKey)}
                        className={`cursor-pointer transition-colors hover:bg-[#FAFAFA] ${
                          isExpanded ? 'bg-[#FAFAFA]' : ''
                        } ${
                          isCot
                            ? 'border-l-[3px] border-l-[#4F46E5]'
                            : 'border-l-[3px] border-l-[#D97706]'
                        }`}
                      >
                        {/* Mode Indicator Badge */}
                        <td className="py-2.5 px-3">
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                              isCot
                                ? 'bg-indigo-50 border-indigo-200 text-[#4F46E5]'
                                : 'bg-amber-50 border-amber-200 text-[#D97706]'
                            }`}
                          >
                            {isCot ? 'CoT' : 'STD'}
                          </span>
                        </td>

                        {/* Model Name */}
                        <td className="py-2.5 px-3 font-semibold text-[#18181B] truncate max-w-[160px]">
                          {row.model_name}
                        </td>

                        {/* Question ID */}
                        <td className="py-2.5 px-3 text-[#71717A]">{row.id}</td>

                        {/* Category */}
                        <td className="py-2.5 px-3 text-[#71717A] uppercase text-[10px]">
                          {row.type || 'general'}
                        </td>

                        {/* Predicted vs Gold Answer */}
                        <td className="py-2.5 px-3">
                          <div className="flex items-center space-x-1.5">
                            <span className={row.correct ? 'text-emerald-700 font-bold' : 'text-red-600 font-bold'}>
                              {row.predicted_answer || '(Empty)'}
                            </span>
                            <span className="text-[#71717A]">/</span>
                            <span className="text-[#71717A]">{row.gold_answer}</span>
                          </div>
                        </td>

                        {/* Result Check/Cross */}
                        <td className="py-2.5 px-3 text-center">
                          {row.correct ? (
                            <span className="inline-flex items-center text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 text-[11px]">
                              <Check className="w-3 h-3 mr-0.5" /> Pass
                            </span>
                          ) : (
                            <span className="inline-flex items-center text-red-600 bg-red-50 px-1.5 py-0.5 rounded border border-red-200 text-[11px]">
                              <X className="w-3 h-3 mr-0.5" /> Fail
                            </span>
                          )}
                        </td>

                        {/* Latency */}
                        <td className="py-2.5 px-3 text-right text-[#71717A]">
                          {row.latency_ms} ms
                        </td>

                        {/* Tokens */}
                        <td className="py-2.5 px-3 text-right text-[#71717A]">
                          {row.token_count}
                        </td>

                        {/* Expand Action */}
                        <td className="py-2.5 px-3 text-right text-[#71717A]">
                          {isExpanded ? <ChevronUp className="w-4 h-4 inline" /> : <ChevronDown className="w-4 h-4 inline" />}
                        </td>
                      </tr>

                      {/* Expanded Completion & Prompt Panel */}
                      {isExpanded && (
                        <tr className="bg-[#FAFAFA] border-b border-[#E4E4E7]">
                          <td colSpan={9} className="p-4 space-y-3">
                            {/* Question text */}
                            <div className="bg-white border border-[#E4E4E7] p-3 rounded-sm">
                              <span className="text-[10px] font-mono text-[#71717A] block mb-1">
                                QUESTION TEXT ({row.id})
                              </span>
                              <p className="text-xs font-sans text-[#18181B] font-medium">{row.question}</p>
                            </div>

                            {/* Grid for Raw Completion and Full Prompt */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {/* Raw Output Completion */}
                              <div className="bg-[#18181B] text-white p-3 rounded-sm font-mono text-xs overflow-x-auto">
                                <div className="text-[10px] text-[#A1A1AA] mb-1 flex items-center justify-between">
                                  <span>// RAW MODEL COMPLETION</span>
                                  <span>{row.token_count} tokens • {row.latency_ms} ms</span>
                                </div>
                                <pre className="whitespace-pre-wrap">{row.raw_output}</pre>
                              </div>

                              {/* Full Prompt Sent to LLM */}
                              <div className="bg-white border border-[#E4E4E7] text-[#18181B] p-3 rounded-sm font-mono text-xs overflow-x-auto max-h-64">
                                <div className="text-[10px] text-[#71717A] mb-1">
                                  // FULL PROMPT (FEW-SHOT EXEMPLARS + QUESTION)
                                </div>
                                <pre className="whitespace-pre-wrap text-[11px] text-[#71717A]">{row.prompt}</pre>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
