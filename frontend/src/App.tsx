import { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { DashboardView } from './components/DashboardView';
import { ModelsView } from './components/ModelsView';
import { ExperimentsView } from './components/ExperimentsView';
import { EvaluateView } from './components/EvaluateView';
import { RunSummary, QuestionResult, ModelsResponse } from './types';

export function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'models' | 'experiments' | 'evaluate'>('dashboard');

  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [experiments, setExperiments] = useState<QuestionResult[]>([]);
  const [evaluatedModels, setEvaluatedModels] = useState<string[]>([]);
  const [runnableModels, setRunnableModels] = useState<string[]>([]);

  const [apiConnected, setApiConnected] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchData = async () => {
    try {
      setLoading(true);

      // Fetch runs, models, and experiments in parallel
      const [runsRes, modelsRes, expRes] = await Promise.all([
        fetch('/api/runs'),
        fetch('/api/models'),
        fetch('/api/experiments'),
      ]);

      if (runsRes.ok && modelsRes.ok && expRes.ok) {
        const runsData: RunSummary[] = await runsRes.json();
        const modelsData: ModelsResponse = await modelsRes.json();
        const expData: QuestionResult[] = await expRes.json();

        setRuns(runsData);
        setEvaluatedModels(modelsData.evaluated);
        setRunnableModels(modelsData.runnable);
        setExperiments(expData);
        setApiConnected(true);
      } else {
        setApiConnected(false);
      }
    } catch (err) {
      console.error('Failed to fetch data from ReasonBench API backend:', err);
      setApiConnected(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#18181B] flex flex-col font-sans">
      {/* Navigation Header */}
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} apiConnected={apiConnected} />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {loading ? (
          <div className="h-64 flex items-center justify-center border border-dashed border-[#E4E4E7] rounded-sm bg-white">
            <div className="text-center font-mono text-xs text-[#71717A] space-y-2">
              <div className="inline-block w-4 h-4 border-2 border-[#18181B] border-t-transparent rounded-full animate-spin"></div>
              <div>Loading ReasonBench experiment data from disk...</div>
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <DashboardView
                runs={runs}
                experiments={experiments}
                evaluatedModels={evaluatedModels}
                runnableModels={runnableModels}
              />
            )}

            {activeTab === 'models' && (
              <ModelsView
                experiments={experiments}
                evaluatedModels={evaluatedModels}
                runnableModels={runnableModels}
              />
            )}

            {activeTab === 'experiments' && (
              <ExperimentsView experiments={experiments} evaluatedModels={evaluatedModels} />
            )}

            {activeTab === 'evaluate' && (
              <EvaluateView runnableModels={runnableModels} />
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default App;
