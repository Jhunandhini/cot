import { useState } from 'react';
import { EvaluateResponse } from '../types';
import { PlaySquare, Cpu, Loader2, AlertTriangle, CheckCircle, Clock, Zap } from 'lucide-react';

interface EvaluateViewProps {
  runnableModels: string[];
}

export const EvaluateView: React.FC<EvaluateViewProps> = ({ runnableModels }) => {
  const [question, setQuestion] = useState(
    'A shop had 40 bottles of juice. They sold 17 in the morning and bought 12 more in the evening. How many bottles do they have now?'
  );
  const [selectedModel, setSelectedModel] = useState<string>(runnableModels[0] || 'llama3.1:8b-text-q4_K_M');
  const [mode, setMode] = useState<'standard' | 'cot'>('cot');

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<EvaluateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleRun = async () => {
    if (!question.trim()) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch('/api/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: question.trim(),
          model: selectedModel,
          mode: mode,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ detail: 'HTTP ' + res.status + ' Error' }));
        throw new Error(errorData.detail || `Inference call failed (${res.status})`);
      }

      const data: EvaluateResponse = await res.json();
      setResult(data);
    } catch (err: any) {
      setError(err.message || 'Failed to communicate with LLM backend service');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#18181B] font-sans">
          Interactive Evaluation Playground
        </h1>
        <p className="text-xs font-mono text-[#71717A] mt-0.5">
          Execute live LLM inference queries using unchanged prompt construction and answer parsing algorithms
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Input Form Panel */}
        <div className="bg-white border border-[#E4E4E7] p-5 rounded-sm shadow-none space-y-4">
          <h2 className="text-sm font-semibold font-sans text-[#18181B] flex items-center space-x-2">
            <PlaySquare className="w-4 h-4 text-[#18181B]" />
            <span>Inference Parameters</span>
          </h2>

          {/* Question Text Area */}
          <div>
            <label className="block text-xs font-mono text-[#71717A] mb-1.5">
              TEST QUESTION PROMPT
            </label>
            <textarea
              rows={5}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Enter your multi-step arithmetic, logic, or symbolic reasoning question..."
              className="w-full bg-[#FAFAFA] border border-[#E4E4E7] text-xs font-sans p-3 rounded-sm focus:outline-none focus:border-[#18181B]"
            />
          </div>

          {/* Model Selection Dropdown */}
          <div>
            <label className="block text-xs font-mono text-[#71717A] mb-1.5 flex items-center justify-between">
              <span>MODEL SELECTION</span>
              <Cpu className="w-3.5 h-3.5 text-[#71717A]" />
            </label>
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="w-full bg-[#FAFAFA] border border-[#E4E4E7] text-xs font-mono p-2.5 rounded-sm focus:outline-none focus:border-[#18181B]"
            >
              {runnableModels.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {/* Mode Toggle Button (Standard vs CoT) */}
          <div>
            <label className="block text-xs font-mono text-[#71717A] mb-1.5">
              PROMPTING MODE
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('standard')}
                className={`py-2 px-3 text-xs font-mono rounded-sm border flex items-center justify-center space-x-2 transition-colors ${
                  mode === 'standard'
                    ? 'bg-[#D97706] text-white border-[#D97706] font-bold'
                    : 'bg-[#FAFAFA] text-[#71717A] border-[#E4E4E7] hover:text-[#18181B]'
                }`}
              >
                <span>Standard (Q → A)</span>
              </button>

              <button
                type="button"
                onClick={() => setMode('cot')}
                className={`py-2 px-3 text-xs font-mono rounded-sm border flex items-center justify-center space-x-2 transition-colors ${
                  mode === 'cot'
                    ? 'bg-[#4F46E5] text-white border-[#4F46E5] font-bold'
                    : 'bg-[#FAFAFA] text-[#71717A] border-[#E4E4E7] hover:text-[#18181B]'
                }`}
              >
                <span>CoT (Step-by-Step)</span>
              </button>
            </div>
          </div>

          {/* Run Action Button */}
          <button
            onClick={handleRun}
            disabled={loading || !question.trim()}
            className="w-full bg-[#18181B] hover:bg-black text-white text-xs font-mono font-bold py-3 px-4 rounded-sm flex items-center justify-center space-x-2 transition-colors disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Executing Live Inference...</span>
              </>
            ) : (
              <>
                <PlaySquare className="w-4 h-4" />
                <span>Run Inference via LLM Backend</span>
              </>
            )}
          </button>
        </div>

        {/* Right Column: Execution Output Panel */}
        <div className="space-y-4">
          <div className="bg-white border border-[#E4E4E7] p-5 rounded-sm shadow-none">
            <h2 className="text-sm font-semibold font-sans text-[#18181B] mb-3 flex items-center justify-between">
              <span>Execution Output & Parsed Result</span>
              {result && (
                <span className="text-xs font-mono text-emerald-600 flex items-center space-x-1">
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>Success</span>
                </span>
              )}
            </h2>

            {/* Error State Banner */}
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-sm font-mono text-xs space-y-1 mb-4 border-l-[3px] border-l-red-600">
                <div className="flex items-center space-x-1.5 font-bold">
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                  <span>Backend Error State</span>
                </div>
                <p className="text-xs">{error}</p>
                <div className="text-[10px] text-red-500 pt-1">
                  Ensure Ollama / API service is active and the selected model is pulled on disk.
                </div>
              </div>
            )}

            {!result && !error && !loading && (
              <div className="h-64 border border-dashed border-[#E4E4E7] rounded-sm bg-[#FAFAFA] flex items-center justify-center text-center p-6">
                <div>
                  <PlaySquare className="w-8 h-8 text-[#71717A] mx-auto mb-2 opacity-50" />
                  <span className="text-xs font-mono text-[#71717A]">
                    Click "Run Inference" to execute prompt construction, LLM completion, and answer parsing.
                  </span>
                </div>
              </div>
            )}

            {loading && (
              <div className="h-64 border border-[#E4E4E7] rounded-sm bg-[#FAFAFA] flex items-center justify-center text-center p-6">
                <div className="space-y-2">
                  <Loader2 className="w-8 h-8 text-[#4F46E5] animate-spin mx-auto" />
                  <span className="text-xs font-mono text-[#18181B] block">
                    Calling {selectedModel} ({mode.toUpperCase()} mode)...
                  </span>
                  <span className="text-[11px] font-mono text-[#71717A] block">
                    Enforcing stop=["Q:"] sequence
                  </span>
                </div>
              </div>
            )}

            {result && (
              <div className="space-y-4">
                {/* Result Highlights */}
                <div className="grid grid-cols-3 gap-3 font-mono text-xs">
                  <div className="bg-[#FAFAFA] border border-[#E4E4E7] p-2.5 rounded-sm">
                    <span className="text-[10px] text-[#71717A] block">PARSED ANSWER</span>
                    <span className="font-bold text-base text-[#18181B] block mt-0.5">
                      {result.parsed_answer || '(None parsed)'}
                    </span>
                  </div>

                  <div className="bg-[#FAFAFA] border border-[#E4E4E7] p-2.5 rounded-sm">
                    <div className="flex items-center space-x-1 text-[10px] text-[#71717A]">
                      <Clock className="w-3 h-3" />
                      <span>LATENCY</span>
                    </div>
                    <span className="font-bold text-base text-[#18181B] block mt-0.5">
                      {result.latency_ms} ms
                    </span>
                  </div>

                  <div className="bg-[#FAFAFA] border border-[#E4E4E7] p-2.5 rounded-sm">
                    <div className="flex items-center space-x-1 text-[10px] text-[#71717A]">
                      <Zap className="w-3 h-3" />
                      <span>TOKENS</span>
                    </div>
                    <span className="font-bold text-base text-[#18181B] block mt-0.5">
                      {result.token_count}
                    </span>
                  </div>
                </div>

                {/* Raw Completion Code Block */}
                <div>
                  <span className="text-xs font-mono text-[#71717A] block mb-1">
                    RAW MODEL COMPLETION
                  </span>
                  <div className="bg-[#18181B] text-white p-3 rounded-sm font-mono text-xs overflow-x-auto max-h-48 border-l-[3px] border-l-[#4F46E5]">
                    <pre className="whitespace-pre-wrap">{result.raw_output}</pre>
                  </div>
                </div>

                {/* Full Prompt Code Block */}
                <div>
                  <span className="text-xs font-mono text-[#71717A] block mb-1">
                    CONSTRUCTED PROMPT SENT TO MODEL
                  </span>
                  <div className="bg-[#FAFAFA] border border-[#E4E4E7] p-3 rounded-sm font-mono text-xs overflow-x-auto max-h-48 text-[#71717A]">
                    <pre className="whitespace-pre-wrap text-[11px]">{result.prompt}</pre>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
