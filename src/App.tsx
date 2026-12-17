/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AppsScriptGuide } from './components/AppsScriptGuide';
import { ElcFormWorkspace } from './components/ElcFormWorkspace';
import { ActiveView, TopBar } from './components/TopBar';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('form');
  const [resetSignal, setResetSignal] = useState(0);

  const handleResetForm = () => {
    setResetSignal((prev) => prev + 1);
    setActiveView('form');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <TopBar
        activeView={activeView}
        onNavigate={setActiveView}
        onResetForm={handleResetForm}
      />

      <div className="flex-1">
        {activeView === 'form' ? (
          <ElcFormWorkspace
            resetSignal={resetSignal}
            onOpenSetup={() => setActiveView('setup')}
          />
        ) : (
          <AppsScriptGuide />
        )}
      </div>
    </div>
  );
}
