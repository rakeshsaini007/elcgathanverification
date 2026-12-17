import { RotateCcw } from 'lucide-react';

export type ActiveView = 'form' | 'setup';

interface TopBarProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  onResetForm: () => void;
}

export function TopBar({ activeView, onNavigate, onResetForm }: TopBarProps) {
  return (
    <header className="bg-white border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => onNavigate('form')}
          className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          ELC School Portal
        </button>

        <nav className="hidden sm:flex items-center gap-6 text-sm font-medium" aria-label="Primary">
          <button
            type="button"
            onClick={() => onNavigate('form')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-t ${
              activeView === 'form'
                ? 'border-blue-700 text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            ELC Submission
          </button>
          <button
            type="button"
            onClick={() => onNavigate('setup')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-t ${
              activeView === 'setup'
                ? 'border-blue-700 text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Apps Script (code.js)
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          {activeView === 'form' ? (
            <button
              type="button"
              onClick={onResetForm}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 sm:px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Form</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('form')}
              className="inline-flex items-center min-h-[40px] px-3.5 sm:px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-xl hover:bg-blue-800 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Submission Form
            </button>
          )}
        </div>
      </div>

      {/* Mobile navigation tabs */}
      <div className="sm:hidden border-t border-slate-100 px-4 py-2 bg-slate-50/70">
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/70 rounded-xl" role="tablist" aria-label="Mobile navigation">
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'form'}
            onClick={() => onNavigate('form')}
            className={`min-h-[40px] px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              activeView === 'form'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ELC Submission
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'setup'}
            onClick={() => onNavigate('setup')}
            className={`min-h-[40px] px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              activeView === 'setup'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Apps Script
          </button>
        </div>
      </div>
    </header>
  );
}
