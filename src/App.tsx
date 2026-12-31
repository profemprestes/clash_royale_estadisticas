// ./src/App.tsx
import React from 'react';
import { DataHubModal } from './components/DataHubModal';
import { LayoutShell } from './components/LayoutShell';
import { RoyaleProvider } from './context/RoyaleContext';
import { useRoyale } from './hooks/useRoyale';
import { AccountsDiagnosticPage } from './pages/AccountsDiagnosticPage';
import { DeckOptimizerPage } from './pages/DeckOptimizerPage';
import { MergeTacticsPage } from './pages/MergeTacticsPage';
import { MetaExplorerPage } from './pages/MetaExplorerPage';

const RoyaleDashboardRouter: React.FC = () => {
  const { activeNav } = useRoyale();

  return (
    <LayoutShell>
      {activeNav === 'cuentas' && <AccountsDiagnosticPage />}
      {activeNav === 'constructor' && <DeckOptimizerPage />}
      {activeNav === 'meta' && <MetaExplorerPage />}
      {activeNav === 'merge' && <MergeTacticsPage />}
      <DataHubModal />
    </LayoutShell>
  );
};

export default function App() {
  return (
    <RoyaleProvider>
      <RoyaleDashboardRouter />
    </RoyaleProvider>
  );
}
