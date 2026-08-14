import React from 'react';
import { Activity, BarChart2, Layers, Cpu, PlaySquare } from 'lucide-react';

interface NavbarProps {
  activeTab: 'dashboard' | 'models' | 'experiments' | 'evaluate';
  setActiveTab: (tab: 'dashboard' | 'models' | 'experiments' | 'evaluate') => void;
  apiConnected: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab, apiConnected }) => {
  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: BarChart2 },
    { id: 'models', label: 'Models', icon: Cpu },
    { id: 'experiments', label: 'Experiments', icon: Layers },
    { id: 'evaluate', label: 'Evaluate', icon: PlaySquare },
  ] as const;

  return (
    <header className="border-b border-[#E4E4E7] bg-[#FAFAFA] sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14">
          {/* Logo & Paper Reference */}
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-2">
              <span className="font-mono font-bold text-lg tracking-tight text-[#18181B]">
                REASON<span className="text-[#4F46E5]">BENCH</span>
              </span>
              <span className="text-xs font-mono text-[#71717A] bg-[#F4F4F5] border border-[#E4E4E7] px-2 py-0.5 rounded">
                Wei et al. 2022
              </span>
            </div>
          </div>

          {/* Navigation Tabs (Exactly 4, in exact order) */}
          <nav className="flex space-x-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center space-x-2 px-3 py-1.5 text-xs font-mono rounded transition-colors ${
                    isActive
                      ? 'bg-[#18181B] text-white font-medium shadow-sm'
                      : 'text-[#71717A] hover:text-[#18181B] hover:bg-[#F4F4F5]'
                  }`}
                >
                  <Icon className="w-4 h-4 stroke-[1.75]" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* System Backend Health Status */}
          <div className="flex items-center space-x-2 text-xs font-mono text-[#71717A]">
            <Activity className={`w-3.5 h-3.5 ${apiConnected ? 'text-emerald-600' : 'text-amber-600'}`} />
            <span className="hidden sm:inline">
              {apiConnected ? 'API Connected' : 'API Connecting...'}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
