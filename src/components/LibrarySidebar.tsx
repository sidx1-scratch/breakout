import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  CornerDownRight,
  GripVertical,
  Layers3,
  LayoutList,
  LibraryBig,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { NodeTemplate } from '../types';
import { NODE_KINDS } from '../constants';
import { BUILTIN_TEMPLATES, TEMPLATE_CATEGORIES, type BuiltinTemplate } from '../data/templates';
import { getIcon } from '../lib/icons';
import { TEMPLATE_DND_TYPE, type TemplateDragPayload } from '../lib/dnd';
import { getCanvasCenterFlowPosition } from '../lib/flowBridge';
import { getNodeById, getNodePath } from '../lib/graph';
import { useAppStore } from '../store/useAppStore';
import { Button, IconButton, Pill } from './ui/Controls';

type PanelTab = 'library' | 'outline';

const EMPTY_TEMPLATES: NodeTemplate[] = [];

interface LibraryEntry {
  template: BuiltinTemplate | NodeTemplate;
  custom: boolean;
}

function DraggableTemplateCard({ entry }: { entry: LibraryEntry }) {
  const addNodeFromTemplate = useAppStore((state) => state.addNodeFromTemplate);
  const toggleProperties = useAppStore((state) => state.toggleProperties);
  const openDialog = useAppStore((state) => state.openDialog);
  const { template, custom } = entry;
  const Icon = getIcon(template.icon);
  const meta = NODE_KINDS[template.kind] ?? NODE_KINDS.custom;

  const addToCanvas = () => {
    const position = getCanvasCenterFlowPosition();
    addNodeFromTemplate(template, {
      x: position.x + (Math.random() - 0.5) * 70,
      y: position.y + (Math.random() - 0.5) * 70,
    });
    if (!useAppStore.getState().ui.propertiesOpen) toggleProperties();
  };

  return (
    <div
      className={`library-card${custom ? ' is-custom' : ''}`}
      draggable
      onDragStart={(event) => {
        const payload: TemplateDragPayload = { id: template.id, kind: custom ? 'custom' : 'builtin' };
        event.dataTransfer.setData(TEMPLATE_DND_TYPE, JSON.stringify(payload));
        event.dataTransfer.effectAllowed = 'copy';
      }}
      onDoubleClick={addToCanvas}
      title="Drag onto the canvas, or double-click to add"
      data-testid={`library-item-${template.id}`}
    >
      <span
        className="library-card-icon"
        style={{
          color: template.color || meta.color,
          background: `${template.color || meta.color}18`,
          borderColor: `${template.color || meta.color}33`,
        }}
      >
        <Icon size={16} strokeWidth={1.9} />
      </span>
      <span className="library-card-copy">
        <span className="library-card-title-row">
          <strong>{template.name}</strong>
          {custom ? <Pill tone="accent">Custom</Pill> : null}
        </span>
        <span className="library-card-description">{template.description}</span>
        <span className="library-card-ports">
          {template.ports.filter((port) => port.direction === 'in').length} in ·{' '}
          {template.ports.filter((port) => port.direction === 'out').length} out
        </span>
      </span>
      {custom ? (
        <span className="library-card-actions">
          <IconButton
            label={`Edit ${template.name} template`}
            size="sm"
            onClick={(event) => {
              event.stopPropagation();
              openDialog({ kind: 'template-edit', templateId: template.id });
            }}
          >
            <Pencil size={12} />
          </IconButton>
          <IconButton
            label={`Delete ${template.name} template`}
            size="sm"
            tone="danger"
            onClick={(event) => {
              event.stopPropagation();
              openDialog({ kind: 'template-delete', templateId: template.id });
            }}
          >
            <Trash2 size={12} />
          </IconButton>
        </span>
      ) : (
        <span className="library-card-grip" aria-hidden>
          <GripVertical size={14} />
        </span>
      )}
    </div>
  );
}

function LibraryView() {
  const customTemplates = useAppStore((state) => state.project?.templates ?? EMPTY_TEMPLATES);
  const openDialog = useAppStore((state) => state.openDialog);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('all');
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const focusSearch = () => searchRef.current?.focus();
    window.addEventListener('breakout:focus-library', focusSearch);
    return () => window.removeEventListener('breakout:focus-library', focusSearch);
  }, []);

  const entries = useMemo<LibraryEntry[]>(
    () => [
      ...customTemplates.map((template) => ({ template, custom: true })),
      ...BUILTIN_TEMPLATES.map((template) => ({ template, custom: false })),
    ],
    [customTemplates],
  );

  const categories = useMemo(() => {
    const set = new Set<string>(TEMPLATE_CATEGORIES);
    for (const template of customTemplates) set.add(template.category || 'Custom');
    return [...set];
  }, [customTemplates]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return entries.filter(({ template }) => {
      if (category !== 'all' && template.category !== category) return false;
      if (!normalized) return true;
      return (
        template.name.toLowerCase().includes(normalized) ||
        template.description.toLowerCase().includes(normalized) ||
        template.category.toLowerCase().includes(normalized) ||
        NODE_KINDS[template.kind].label.toLowerCase().includes(normalized)
      );
    });
  }, [entries, query, category]);

  const grouped = useMemo(() => {
    const map = new Map<string, LibraryEntry[]>();
    for (const entry of filtered) {
      const key = entry.template.category || 'Other';
      const list = map.get(key) ?? [];
      list.push(entry);
      map.set(key, list);
    }
    return [...map.entries()].sort((a, b) => {
      const order = categories.indexOf(a[0]) - categories.indexOf(b[0]);
      return order !== 0 ? order : a[0].localeCompare(b[0]);
    });
  }, [filtered, categories]);

  return (
    <div className="library-view">
      <div className="library-search-row">
        <span className="library-search">
          <Search size={14} />
          <input
            ref={searchRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search components…"
            aria-label="Search component library"
          />
          {query ? (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear search">
              <X size={13} />
            </button>
          ) : (
            <kbd>⌘K</kbd>
          )}
        </span>
        <IconButton
          label="Create a reusable template"
          onClick={() => openDialog({ kind: 'template-create' })}
        >
          <Plus size={16} />
        </IconButton>
      </div>

      <div className="library-categories" role="tablist" aria-label="Component categories">
        <button
          type="button"
          role="tab"
          aria-selected={category === 'all'}
          className={category === 'all' ? 'is-active' : ''}
          onClick={() => setCategory('all')}
        >
          All
          <span>{entries.length}</span>
        </button>
        {categories.map((item) => {
          const count = entries.filter(({ template }) => template.category === item).length;
          if (count === 0) return null;
          return (
            <button
              type="button"
              role="tab"
              aria-selected={category === item}
              key={item}
              className={category === item ? 'is-active' : ''}
              onClick={() => setCategory(item)}
            >
              {item}
              <span>{count}</span>
            </button>
          );
        })}
      </div>

      <div className="library-scroll">
        {filtered.length === 0 ? (
          <div className="library-empty">
            <Search size={20} />
            <strong>No components found</strong>
            <p>Try another search, or create a custom template.</p>
            <Button
              variant="secondary"
              size="sm"
              icon={Plus}
              onClick={() => openDialog({ kind: 'template-create' })}
            >
              New template
            </Button>
          </div>
        ) : (
          grouped.map(([group, groupEntries]) => (
            <section className="library-group" key={group}>
              <header className="library-group-header">
                <span>{group}</span>
                <span>{groupEntries.length}</span>
              </header>
              <div className="library-group-list">
                {groupEntries.map((entry) => (
                  <DraggableTemplateCard entry={entry} key={`${entry.custom ? 'custom' : 'builtin'}:${entry.template.id}`} />
                ))}
              </div>
            </section>
          ))
        )}
        <div className="library-footer-hint">
          <GripVertical size={13} />
          Drag a component onto the canvas to place it
        </div>
      </div>
    </div>
  );
}

function OutlineRow({
  nodeId,
  depth,
}: {
  nodeId: string;
  depth: number;
}) {
  const nodes = useAppStore((state) => state.nodes);
  const selectedNodeIds = useAppStore((state) => state.selectedNodeIds);
  const revealNode = useAppStore((state) => state.revealNode);
  const enterScope = useAppStore((state) => state.enterScope);
  const [collapsed, setCollapsed] = useState(false);
  const node = getNodeById(nodes, nodeId);
  if (!node) return null;
  const children = nodes.filter((child) => child.parentId === node.id);
  const isSubsystem = node.data.isSubsystem;
  const selected = selectedNodeIds.includes(node.id);
  const Icon = getIcon(node.data.icon);
  const meta = NODE_KINDS[node.data.kind] ?? NODE_KINDS.custom;

  return (
    <>
      <div
        className={`outline-row${selected ? ' is-selected' : ''}`}
        style={{ paddingLeft: 8 + depth * 15 }}
      >
        {isSubsystem && children.length > 0 ? (
          <button
            type="button"
            className="outline-chevron"
            aria-label={collapsed ? 'Expand subsystem' : 'Collapse subsystem'}
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
          </button>
        ) : (
          <span className="outline-chevron-spacer" />
        )}
        <button
          type="button"
          className="outline-main"
          onClick={() => revealNode(node.id)}
          onDoubleClick={() => {
            if (isSubsystem) enterScope(node.id);
          }}
          title={node.data.description || node.data.label}
        >
          <span
            className="outline-node-icon"
            style={{ color: node.data.color || meta.color }}
          >
            <Icon size={13} />
          </span>
          <span className="outline-node-copy">
            <strong>{node.data.label}</strong>
            <small>{isSubsystem ? `Subsystem · ${children.length}` : meta.label}</small>
          </span>
        </button>
        {isSubsystem ? (
          <button
            type="button"
            className="outline-enter"
            onClick={() => enterScope(node.id)}
            title={`Open ${node.data.label}`}
            aria-label={`Open ${node.data.label}`}
          >
            <CornerDownRight size={13} />
          </button>
        ) : null}
      </div>
      {isSubsystem && !collapsed
        ? children.map((child) => (
            <OutlineRow nodeId={child.id} depth={depth + 1} key={child.id} />
          ))
        : null}
    </>
  );
}

function OutlineView() {
  const nodes = useAppStore((state) => state.nodes);
  const edges = useAppStore((state) => state.edges);
  const project = useAppStore((state) => state.project);
  const focusId = useAppStore((state) => state.focusId);
  const revealNode = useAppStore((state) => state.revealNode);
  const addNodeFromTemplate = useAppStore((state) => state.addNodeFromTemplate);

  const roots = nodes.filter((node) => !node.parentId);
  const subsystems = nodes.filter((node) => node.data.isSubsystem);
  const maxDepth = useMemo(() => {
    let max = 0;
    for (const node of nodes) {
      max = Math.max(max, getNodePath(nodes, node.id).length - 1);
    }
    return max;
  }, [nodes]);

  return (
    <div className="outline-view">
      <div className="outline-project-card">
        <span className="outline-project-kicker">Current project</span>
        <strong>{project?.name ?? 'Untitled'}</strong>
        <p>{project?.description || 'A visual map of your system architecture.'}</p>
        <div className="outline-project-stats">
          <span><strong>{nodes.length}</strong> components</span>
          <span><strong>{edges.length}</strong> connections</span>
        </div>
      </div>
      <div className="outline-toolbar">
        <span>Structure</span>
        <Button
          variant="ghost"
          size="sm"
          icon={Plus}
          onClick={() => {
            const center = getCanvasCenterFlowPosition();
            addNodeFromTemplate(BUILTIN_TEMPLATES[0], {
              x: center.x + 80,
              y: center.y + 40,
            });
          }}
        >
          Subsystem
        </Button>
      </div>
      <div className="outline-tree">
        {roots.length === 0 ? (
          <div className="outline-empty">
            <Layers3 size={18} />
            <span>No components yet</span>
          </div>
        ) : (
          roots.map((node) => <OutlineRow nodeId={node.id} depth={0} key={node.id} />)
        )}
      </div>
      {focusId ? (
        <button
          type="button"
          className="outline-focus-link"
          onClick={() => revealNode(focusId)}
        >
          <CornerDownRight size={13} />
          Focusing inside a subsystem
        </button>
      ) : null}
      <div className="outline-stats">
        <div><strong>{nodes.length}</strong><span>Components</span></div>
        <div><strong>{edges.length}</strong><span>Connections</span></div>
        <div><strong>{subsystems.length}</strong><span>Subsystems</span></div>
        <div><strong>{maxDepth + (nodes.length > 0 ? 1 : 0)}</strong><span>Levels</span></div>
      </div>
    </div>
  );
}

export function LibrarySidebar() {
  const [tab, setTab] = useState<PanelTab>('library');
  const toggleLibrary = useAppStore((state) => state.toggleLibrary);

  useEffect(() => {
    const openLibrary = () => setTab('library');
    window.addEventListener('breakout:focus-library', openLibrary);
    return () => window.removeEventListener('breakout:focus-library', openLibrary);
  }, []);

  return (
    <aside className="library-panel" aria-label="Component library">
      <header className="panel-header">
        <div className="panel-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'library'}
            className={tab === 'library' ? 'is-active' : ''}
            onClick={() => setTab('library')}
          >
            <LibraryBig size={14} />
            Library
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'outline'}
            className={tab === 'outline' ? 'is-active' : ''}
            onClick={() => setTab('outline')}
          >
            <LayoutList size={14} />
            Outline
          </button>
        </div>
        <IconButton label="Hide library" size="sm" onClick={toggleLibrary}>
          <X size={15} />
        </IconButton>
      </header>
      <div className="panel-body">
        {tab === 'library' ? <LibraryView /> : <OutlineView />}
      </div>
    </aside>
  );
}
