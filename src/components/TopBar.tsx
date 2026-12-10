import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Download,
  FileDown,
  FileImage,
  FileJson,
  FileText,
  FolderPlus,
  HelpCircle,
  Layers3,
  Loader2,
  PanelLeft,
  PanelRight,
  Pencil,
  Plus,
  Redo2,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useExportActions } from '../hooks/useExportActions';
import { formatRelativeTime } from '../lib/id';
import { parseProject } from '../lib/projectFile';
import { Button, IconButton } from './ui/Controls';

export function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 30 30" aria-hidden>
      <defs>
        <linearGradient id="brand-gradient" x1="4" y1="3" x2="27" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8fb8ff" />
          <stop offset="0.55" stopColor="#7c8cff" />
          <stop offset="1" stopColor="#b98cff" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="28" height="28" rx="9" fill="#0d1522" stroke="url(#brand-gradient)" strokeWidth="1.4" />
      <rect x="7" y="8" width="7.5" height="5.5" rx="2" fill="#7aa7ff" fillOpacity="0.22" stroke="#9fc1ff" />
      <rect x="16.5" y="16.5" width="7" height="5.5" rx="2" fill="#b98cff" fillOpacity="0.22" stroke="#cbb2ff" />
      <path d="M10.75 13.5v3.1a2 2 0 0 0 2 2h4.25" stroke="#9db8ff" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <circle cx="20" cy="10" r="2.1" fill="#5ee2a8" fillOpacity="0.25" stroke="#7af0bf" />
    </svg>
  );
}

export function TopBar() {
  const project = useAppStore((state) => state.project);
  const projects = useAppStore((state) => state.projects);
  const diagrams = project?.diagrams ?? [];
  const diagramId = useAppStore((state) => state.diagramId);
  const saveStatus = useAppStore((state) => state.saveStatus);
  const lastSavedAt = useAppStore((state) => state.lastSavedAt);
  const ui = useAppStore((state) => state.ui);
  const past = useAppStore((state) => state.past);
  const future = useAppStore((state) => state.future);
  const openProject = useAppStore((state) => state.openProject);
  const openDiagram = useAppStore((state) => state.openDiagram);
  const undo = useAppStore((state) => state.undo);
  const redo = useAppStore((state) => state.redo);
  const saveNow = useAppStore((state) => state.saveNow);
  const openDialog = useAppStore((state) => state.openDialog);
  const importProject = useAppStore((state) => state.importProject);
  const toggleLibrary = useAppStore((state) => state.toggleLibrary);
  const toggleProperties = useAppStore((state) => state.toggleProperties);
  const duplicateDiagram = useAppStore((state) => state.duplicateDiagram);

  const exports = useExportActions();
  const [projectMenu, setProjectMenu] = useState(false);
  const [exportMenu, setExportMenu] = useState(false);
  const [tabMenu, setTabMenu] = useState<{ id: string; top: number; right: number } | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);
  const tabsRef = useRef<HTMLDivElement | null>(null);

  const anyMenuOpen = projectMenu || exportMenu || Boolean(tabMenu);
  const closeMenus = () => {
    setProjectMenu(false);
    setExportMenu(false);
    setTabMenu(null);
  };

  useEffect(() => {
    if (!anyMenuOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenus();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [anyMenuOpen]);

  useEffect(() => {
    const active = tabsRef.current?.querySelector<HTMLElement>(`[data-diagram="${diagramId}"]`);
    active?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [diagramId]);

  const handleImportClick = () => {
    closeMenus();
    importRef.current?.click();
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseProject(text);
      await importProject(imported);
    } catch (error) {
      openDialog({
        kind: 'project-import-error',
        message: error instanceof Error ? error.message : 'The project file could not be read.',
      });
    }
  };

  const handleExport = (kind: 'png' | 'svg' | 'pdf' | 'json') => {
    closeMenus();
    if (kind === 'png') exports.exportPng();
    else if (kind === 'svg') exports.exportSvg();
    else if (kind === 'pdf') exports.exportPdf();
    else exports.exportJson();
  };

  const saveLabel =
    saveStatus === 'saving' ? 'Saving' : saveStatus === 'error' ? 'Save failed' : 'Saved';
  const saveTitle = lastSavedAt ? `${saveLabel} ${formatRelativeTime(lastSavedAt)}` : 'Local autosave';

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="brand" title="breakout · visual systems architecture">
          <BrandMark />
          <span className="brand-word">breakout</span>
        </div>

        <span className="topbar-divider" />

        <div className="project-switcher-wrap">
          <button
            type="button"
            className={`project-switcher${projectMenu ? ' is-open' : ''}`}
            onClick={() => {
              setProjectMenu((open) => !open);
              setExportMenu(false);
              setTabMenu(null);
            }}
            title="Switch project"
          >
            <span className="project-switcher-avatar">
              {project?.name?.slice(0, 1).toUpperCase() ?? 'B'}
            </span>
            <span className="project-switcher-copy">
              <span className="project-switcher-label">Project</span>
              <strong>{project?.name ?? 'Loading…'}</strong>
            </span>
            <ChevronDown size={14} className="project-switcher-chevron" />
          </button>

          {projectMenu ? (
            <div className="menu project-menu" role="menu" aria-label="Projects">
              <div className="menu-heading">
                <span>Local workspace</span>
                <span className="menu-heading-count">{projects.length}</span>
              </div>
              <div className="project-menu-list">
                {projects.map((meta) => {
                  const active = meta.id === project?.id;
                  return (
                    <div className={`project-menu-row${active ? ' is-active' : ''}`} key={meta.id}>
                      <button
                        type="button"
                        className="project-menu-main"
                        onClick={() => {
                          closeMenus();
                          if (!active) void openProject(meta.id);
                        }}
                      >
                        <span className="project-menu-check">
                          {active ? <Check size={13} /> : <span className="project-menu-dot" />}
                        </span>
                        <span className="project-menu-copy">
                          <strong>{meta.name}</strong>
                          <small>
                            {meta.diagramCount} diagram{meta.diagramCount === 1 ? '' : 's'} ·{' '}
                            {formatRelativeTime(meta.updatedAt)}
                          </small>
                        </span>
                      </button>
                      <span className="project-menu-actions">
                        <IconButton
                          label="Rename project"
                          size="sm"
                          onClick={() => {
                            closeMenus();
                            openDialog({ kind: 'project-rename', projectId: meta.id });
                          }}
                        >
                          <Pencil size={13} />
                        </IconButton>
                        <IconButton
                          label="Delete project"
                          size="sm"
                          tone="danger"
                          onClick={() => {
                            closeMenus();
                            openDialog({ kind: 'project-delete', projectId: meta.id });
                          }}
                        >
                          <Trash2 size={13} />
                        </IconButton>
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="menu-footer">
                <button
                  type="button"
                  className="menu-action"
                  onClick={() => {
                    closeMenus();
                    openDialog({ kind: 'project-create' });
                  }}
                >
                  <FolderPlus size={15} />
                  <span>New project</span>
                </button>
                <button type="button" className="menu-action" onClick={handleImportClick}>
                  <Upload size={15} />
                  <span>Import JSON</span>
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className="diagram-tabs-wrap">
        <div className="diagram-tabs" ref={tabsRef} role="tablist" aria-label="Diagrams">
          {diagrams.map((diagram) => {
            const active = diagram.id === diagramId;
            return (
              <div
                className={`diagram-tab${active ? ' is-active' : ''}`}
                key={diagram.id}
                data-diagram={diagram.id}
                role="tab"
                aria-selected={active}
              >
                <button
                  type="button"
                  className="diagram-tab-main"
                  onClick={() => openDiagram(diagram.id)}
                  onDoubleClick={() => openDialog({ kind: 'diagram-rename', diagramId: diagram.id })}
                  title={diagram.description || diagram.name}
                >
                  <Layers3 size={13} />
                  <span>{diagram.name}</span>
                </button>
                <button
                  type="button"
                  className="diagram-tab-menu-button"
                  aria-label={`Diagram options for ${diagram.name}`}
                  onClick={(event) => {
                    const rect = event.currentTarget.getBoundingClientRect();
                    setTabMenu((current) =>
                      current?.id === diagram.id
                        ? null
                        : {
                            id: diagram.id,
                            top: rect.bottom + 7,
                            right: Math.max(12, window.innerWidth - rect.right),
                          },
                    );
                    setProjectMenu(false);
                    setExportMenu(false);
                  }}
                >
                  <ChevronDown size={12} />
                </button>
              </div>
            );
          })}
          <button
            type="button"
            className="diagram-tab-add"
            onClick={() => openDialog({ kind: 'diagram-create' })}
            title="New diagram"
            aria-label="New diagram"
          >
            <Plus size={15} />
          </button>
        </div>
      </div>

      <div className="topbar-actions">
        <button
          type="button"
          className={`save-status is-${saveStatus}`}
          onClick={() => void saveNow()}
          title={saveTitle}
        >
          {saveStatus === 'saving' ? (
            <Loader2 size={13} className="spin" />
          ) : saveStatus === 'error' ? (
            <AlertTriangle size={13} />
          ) : (
            <span className="save-status-dot" />
          )}
          <span>{saveLabel}</span>
        </button>
        <div className="topbar-action-group">
          <IconButton label="Undo (⌘Z)" disabled={past.length === 0} onClick={undo}>
            <Undo2 size={16} />
          </IconButton>
          <IconButton label="Redo (⇧⌘Z)" disabled={future.length === 0} onClick={redo}>
            <Redo2 size={16} />
          </IconButton>
        </div>
        <div className="export-wrap">
          <Button
            variant="secondary"
            size="sm"
            icon={Download}
            iconRight={ChevronDown}
            className={`export-button${exportMenu ? ' is-open' : ''}`}
            onClick={() => {
              setExportMenu((open) => !open);
              setProjectMenu(false);
              setTabMenu(null);
            }}
            disabled={Boolean(exports.busy)}
          >
            {exports.busy ? 'Exporting…' : 'Export'}
          </Button>
          {exportMenu ? (
            <div className="menu export-menu" role="menu" aria-label="Export">
              <div className="menu-heading">Export diagram</div>
              <button type="button" className="export-menu-item" onClick={() => handleExport('png')}>
                <span className="export-menu-icon is-png"><FileImage size={17} /></span>
                <span><strong>PNG image</strong><small>High-resolution raster</small></span>
              </button>
              <button type="button" className="export-menu-item" onClick={() => handleExport('svg')}>
                <span className="export-menu-icon is-svg"><FileDown size={17} /></span>
                <span><strong>SVG vector</strong><small>Scalable, editable output</small></span>
              </button>
              <button type="button" className="export-menu-item" onClick={() => handleExport('pdf')}>
                <span className="export-menu-icon is-pdf"><FileText size={17} /></span>
                <span><strong>PDF document</strong><small>Share-ready one-pager</small></span>
              </button>
              <div className="menu-separator" />
              <div className="menu-heading">Project data</div>
              <button type="button" className="export-menu-item" onClick={() => handleExport('json')}>
                <span className="export-menu-icon is-json"><FileJson size={17} /></span>
                <span><strong>Project JSON</strong><small>Native, lossless backup</small></span>
              </button>
              <button type="button" className="export-menu-item" onClick={handleImportClick}>
                <span className="export-menu-icon"><Upload size={17} /></span>
                <span><strong>Import project</strong><small>Open a .breakout.json file</small></span>
              </button>
            </div>
          ) : null}
        </div>
        <div className="topbar-action-group">
          <IconButton
            label={ui.libraryOpen ? 'Hide library' : 'Show library'}
            active={ui.libraryOpen}
            onClick={toggleLibrary}
          >
            <PanelLeft size={16} />
          </IconButton>
          <IconButton
            label={ui.propertiesOpen ? 'Hide properties' : 'Show properties'}
            active={ui.propertiesOpen}
            onClick={toggleProperties}
          >
            <PanelRight size={16} />
          </IconButton>
          <IconButton label="Keyboard shortcuts" onClick={() => openDialog({ kind: 'shortcuts' })}>
            <HelpCircle size={16} />
          </IconButton>
        </div>
      </div>

      {anyMenuOpen ? <div className="menu-scrim" onClick={closeMenus} aria-hidden /> : null}

      {tabMenu ? (
        <div
          className="menu tab-menu"
          style={{ top: tabMenu.top, right: tabMenu.right }}
          role="menu"
          aria-label="Diagram options"
        >
          <button
            type="button"
            className="menu-action"
            onClick={() => {
              openDialog({ kind: 'diagram-rename', diagramId: tabMenu.id });
              closeMenus();
            }}
          >
            <Pencil size={14} /> Rename diagram
          </button>
          <button
            type="button"
            className="menu-action"
            onClick={() => {
              duplicateDiagram(tabMenu.id);
              closeMenus();
            }}
          >
            <Layers3 size={14} /> Duplicate diagram
          </button>
          <div className="menu-separator" />
          <button
            type="button"
            className="menu-action is-danger"
            disabled={diagrams.length <= 1}
            onClick={() => {
              openDialog({ kind: 'diagram-delete', diagramId: tabMenu.id });
              closeMenus();
            }}
          >
            <Trash2 size={14} /> Delete diagram
          </button>
        </div>
      ) : null}

      <input
        ref={importRef}
        type="file"
        accept=".json,application/json"
        className="visually-hidden"
        onChange={(event) => void handleImportFile(event)}
      />
    </header>
  );
}
