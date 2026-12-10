import { useEffect } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { BrandMark, TopBar } from './components/TopBar';
import { LibrarySidebar } from './components/LibrarySidebar';
import { CanvasArea } from './components/CanvasArea';
import { PropertiesPanel } from './components/PropertiesPanel';
import { DialogHost } from './components/DialogHost';
import { ToastHost } from './components/Toasts';
import { useAppStore } from './store/useAppStore';
import { useHotkeys } from './hooks/useHotkeys';
import { Button } from './components/ui/Controls';

function LoadingScreen() {
  return (
    <div className="app-loading">
      <div className="app-loading-mark">
        <BrandMark />
      </div>
      <h1>breakout</h1>
      <p>Opening your local systems workspace…</p>
      <span className="app-loading-bar" aria-hidden>
        <span />
      </span>
    </div>
  );
}

function FatalScreen({ message }: { message: string }) {
  return (
    <div className="app-fatal">
      <div className="app-fatal-card">
        <span className="app-fatal-icon">
          <AlertTriangle size={24} />
        </span>
        <span className="app-fatal-kicker">Local workspace unavailable</span>
        <h1>Breakout couldn’t open your storage</h1>
        <p>{message}</p>
        <p className="app-fatal-note">
          Breakout keeps every project in IndexedDB on this device. Private browsing, blocked site
          data, or a full disk can prevent access.
        </p>
        <Button variant="primary" icon={RefreshCw} onClick={() => window.location.reload()}>
          Try again
        </Button>
      </div>
    </div>
  );
}

export default function App() {
  const init = useAppStore((state) => state.init);
  const hydrated = useAppStore((state) => state.hydrated);
  const hydrationError = useAppStore((state) => state.hydrationError);
  const project = useAppStore((state) => state.project);
  const ui = useAppStore((state) => state.ui);

  useHotkeys();

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    document.title = project ? `${project.name} · breakout` : 'breakout · visual systems architecture';
  }, [project]);

  if (!hydrated) return <LoadingScreen />;
  if (hydrationError) return <FatalScreen message={hydrationError} />;
  if (!project) {
    return (
      <FatalScreen message="No project could be loaded, and a new workspace could not be created." />
    );
  }

  return (
    <div className="app-shell">
      <TopBar />
      <div className="app-body">
        {ui.libraryOpen ? <LibrarySidebar /> : null}
        <main className="canvas-column">
          <CanvasArea />
        </main>
        {ui.propertiesOpen ? <PropertiesPanel /> : null}
      </div>
      <DialogHost />
      <ToastHost />
    </div>
  );
}
