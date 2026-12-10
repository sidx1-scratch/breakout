import { useState, type CSSProperties, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  Check,
  FileJson,
  Layers3,
  Trash2,
  X,
} from 'lucide-react';
import type { ComponentKind, DialogRequest, NodeTemplate, NodeTemplatePort, PortSide } from '../types';
import { KIND_ORDER, NODE_COLORS, NODE_KINDS, PORT_SIDES } from '../constants';
import { getIcon, ICON_LABELS, ICON_NAMES } from '../lib/icons';
import { useAppStore } from '../store/useAppStore';
import { Button, Field, Kbd } from './ui/Controls';

const TEMPLATE_CATEGORIES = ['Custom', 'Structure', 'Compute', 'Data', 'Integration', 'Networking', 'Security', 'Clients', 'Hardware', 'Other'];

function DialogFrame({
  title,
  kicker,
  description,
  children,
  footer,
  onClose,
  icon,
  size = 'md',
}: {
  title: string;
  kicker?: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  icon?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}) {
  return (
    <div className="dialog-layer">
      <div className="dialog-backdrop" onMouseDown={onClose} aria-hidden />
      <div className={`dialog dialog-${size}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className="dialog-header">
          <span className="dialog-icon">{icon ?? <Boxes size={18} />}</span>
          <div className="dialog-heading">
            {kicker ? <span>{kicker}</span> : null}
            <h2>{title}</h2>
            {description ? <p>{description}</p> : null}
          </div>
          <button type="button" className="dialog-close" onClick={onClose} aria-label="Close dialog">
            <X size={16} />
          </button>
        </header>
        <div className="dialog-body">{children}</div>
        {footer ? <footer className="dialog-footer">{footer}</footer> : null}
      </div>
    </div>
  );
}

function NameDialog({
  title,
  kicker,
  description,
  label,
  initial,
  submitLabel,
  onSubmit,
}: {
  title: string;
  kicker: string;
  description?: string;
  label: string;
  initial?: string;
  submitLabel: string;
  onSubmit: (name: string) => Promise<void> | void;
}) {
  const closeDialog = useAppStore((state) => state.closeDialog);
  const [name, setName] = useState(initial ?? '');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      await onSubmit(name.trim());
      closeDialog();
    } finally {
      setBusy(false);
    }
  };

  return (
    <DialogFrame
      title={title}
      kicker={kicker}
      description={description}
      onClose={closeDialog}
      footer={
        <>
          <Button variant="ghost" onClick={closeDialog}>Cancel</Button>
          <Button variant="primary" onClick={() => void submit()} disabled={!name.trim() || busy}>
            {busy ? 'Working…' : submitLabel}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <Field label={label} htmlFor="dialog-name">
          <input
            id="dialog-name"
            className="text-input"
            value={name}
            autoFocus
            onChange={(event) => setName(event.target.value)}
            onFocus={(event) => event.currentTarget.select()}
            placeholder="Enter a name"
          />
        </Field>
      </form>
    </DialogFrame>
  );
}

function ProjectCreateDialog({ dialog }: { dialog: Extract<DialogRequest, { kind: 'project-create' }> }) {
  const createProject = useAppStore((state) => state.createProject);
  void dialog;
  return (
    <NameDialog
      title="Create a project"
      kicker="New project"
      description="A project holds one or more diagrams. Everything is stored locally in your browser."
      label="Project name"
      initial="Untitled project"
      submitLabel="Create project"
      onSubmit={(name) => createProject(name)}
    />
  );
}

function ProjectRenameDialog({ dialog }: { dialog: Extract<DialogRequest, { kind: 'project-rename' }> }) {
  const projects = useAppStore((state) => state.projects);
  const project = useAppStore((state) => state.project);
  const renameProject = useAppStore((state) => state.renameProject);
  const meta = projects.find((entry) => entry.id === dialog.projectId);
  const name = project?.id === dialog.projectId ? project.name : meta?.name ?? '';
  return (
    <NameDialog
      title="Rename project"
      kicker="Project"
      label="Project name"
      initial={name}
      submitLabel="Save name"
      onSubmit={(next) => renameProject(dialog.projectId, next)}
    />
  );
}

function ProjectDeleteDialog({ dialog }: { dialog: Extract<DialogRequest, { kind: 'project-delete' }> }) {
  const closeDialog = useAppStore((state) => state.closeDialog);
  const deleteProject = useAppStore((state) => state.deleteProject);
  const projects = useAppStore((state) => state.projects);
  const project = useAppStore((state) => state.project);
  const meta = projects.find((entry) => entry.id === dialog.projectId);
  const active = project?.id === dialog.projectId;
  return (
    <DialogFrame
      title="Delete this project?"
      kicker="Destructive action"
      icon={<AlertTriangle size={18} />}
      description="This permanently removes the project and all of its diagrams from this browser."
      size="sm"
      onClose={closeDialog}
      footer={
        <>
          <Button variant="ghost" onClick={closeDialog}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              closeDialog();
              void deleteProject(dialog.projectId);
            }}
          >
            Delete project
          </Button>
        </>
      }
    >
      <div className="confirm-summary">
        <strong>{meta?.name ?? 'This project'}</strong>
        <span>
          {meta?.diagramCount ?? 0} diagram{meta?.diagramCount === 1 ? '' : 's'} · saved locally
        </span>
      </div>
      <p className="dialog-note">
        {active
          ? 'Because this is the open project, another project will be opened automatically. If it was the last project, a blank one will be created.'
          : 'You can export a JSON backup first from the Export menu.'}
      </p>
    </DialogFrame>
  );
}

function DiagramCreateDialog() {
  const createDiagram = useAppStore((state) => state.createDiagram);
  return (
    <NameDialog
      title="New diagram"
      kicker="Diagram"
      description="Diagrams are independent canvases inside this project."
      label="Diagram name"
      initial="Untitled diagram"
      submitLabel="Create diagram"
      onSubmit={(name) => createDiagram(name)}
    />
  );
}

function DiagramRenameDialog({ dialog }: { dialog: Extract<DialogRequest, { kind: 'diagram-rename' }> }) {
  const project = useAppStore((state) => state.project);
  const renameDiagram = useAppStore((state) => state.renameDiagram);
  const closeDialog = useAppStore((state) => state.closeDialog);
  const diagram = project?.diagrams.find((entry) => entry.id === dialog.diagramId);
  if (!diagram) {
    return (
      <DialogFrame title="Diagram not found" onClose={closeDialog} size="sm">
        <p className="dialog-note">It may have been deleted. Pick another diagram from the tab bar.</p>
      </DialogFrame>
    );
  }
  return (
    <NameDialog
      title="Rename diagram"
      kicker="Diagram"
      label="Diagram name"
      initial={diagram.name}
      submitLabel="Save name"
      onSubmit={(name) => renameDiagram(dialog.diagramId, name)}
    />
  );
}

function DiagramDeleteDialog({ dialog }: { dialog: Extract<DialogRequest, { kind: 'diagram-delete' }> }) {
  const closeDialog = useAppStore((state) => state.closeDialog);
  const deleteDiagram = useAppStore((state) => state.deleteDiagram);
  const project = useAppStore((state) => state.project);
  const diagram = project?.diagrams.find((entry) => entry.id === dialog.diagramId);
  return (
    <DialogFrame
      title="Delete this diagram?"
      kicker="Destructive action"
      icon={<AlertTriangle size={18} />}
      description="The diagram, its components, and its connections will be removed from this project."
      size="sm"
      onClose={closeDialog}
      footer={
        <>
          <Button variant="ghost" onClick={closeDialog}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              closeDialog();
              deleteDiagram(dialog.diagramId);
            }}
          >
            Delete diagram
          </Button>
        </>
      }
    >
      <div className="confirm-summary">
        <strong>{diagram?.name ?? 'This diagram'}</strong>
        <span>
          {diagram?.nodes.length ?? 0} components · {diagram?.edges.length ?? 0} connections
        </span>
      </div>
      <p className="dialog-note">
        You can keep at least one diagram per project. This action can’t be undone.
      </p>
    </DialogFrame>
  );
}

function TemplateEditorDialog({ template }: { template?: NodeTemplate }) {
  const closeDialog = useAppStore((state) => state.closeDialog);
  const saveTemplate = useAppStore((state) => state.saveTemplate);
  const initial = useAppStore((state) =>
    state.dialog?.kind === 'template-create' ? state.dialog.initial : undefined,
  ) as Partial<NodeTemplate> | undefined;
  const [name, setName] = useState(template?.name ?? initial?.name ?? '');
  const [description, setDescription] = useState(template?.description ?? initial?.description ?? '');
  const [category, setCategory] = useState(template?.category ?? initial?.category ?? 'Custom');
  const [kind, setKind] = useState<ComponentKind>(template?.kind ?? initial?.kind ?? 'custom');
  const [icon, setIcon] = useState(template?.icon ?? initial?.icon ?? NODE_KINDS[kind].icon);
  const [color, setColor] = useState(template?.color ?? initial?.color ?? NODE_KINDS[kind].color);
  const [ports, setPorts] = useState<NodeTemplatePort[]>(
    template?.ports ?? initial?.ports ?? [
      { name: 'Input', direction: 'in', side: 'left' },
      { name: 'Output', direction: 'out', side: 'right' },
    ],
  );
  const Icon = getIcon(icon);

  const changeKind = (next: ComponentKind) => {
    const previousMeta = NODE_KINDS[kind];
    const nextMeta = NODE_KINDS[next];
    setKind(next);
    if (icon === previousMeta.icon) setIcon(nextMeta.icon);
    if (color === previousMeta.color) setColor(nextMeta.color);
  };

  const addPort = (direction: 'in' | 'out') => {
    setPorts((current) => [
      ...current,
      {
        name: `${direction === 'in' ? 'Input' : 'Output'} ${current.filter((port) => port.direction === direction).length + 1}`,
        direction,
        side: direction === 'in' ? 'left' : 'right',
      },
    ]);
  };

  const submit = () => {
    if (!name.trim()) return;
    saveTemplate(
      {
        name: name.trim(),
        description: description.trim(),
        category: category.trim() || 'Custom',
        kind,
        icon,
        color,
        ports,
      },
      template?.id,
    );
    closeDialog();
  };

  return (
    <DialogFrame
      title={template ? 'Edit template' : 'Create a custom template'}
      kicker="Component library"
      description="Reusable node types carry their own appearance, ports, and description into any diagram."
      icon={<Boxes size={18} />}
      size="lg"
      onClose={closeDialog}
      footer={
        <>
          <Button variant="ghost" onClick={closeDialog}>Cancel</Button>
          <Button variant="primary" onClick={submit} disabled={!name.trim()}>
            {template ? 'Save template' : 'Create template'}
          </Button>
        </>
      }
    >
      <div className="template-editor">
        <div className="template-editor-preview">
          <span className="template-preview-label">Preview</span>
          <div
            className="template-preview-card"
            style={{ '--preview-color': color } as CSSProperties}
          >
            <span className="template-preview-header">
              <span style={{ color, background: `${color}18`, borderColor: `${color}36` }}>
                <Icon size={17} />
              </span>
              <span>
                <strong>{name || 'Untitled component'}</strong>
                <small>{NODE_KINDS[kind].label}</small>
              </span>
            </span>
            <p>{description || 'Your template description will appear here.'}</p>
            <span className="template-preview-ports">
              {ports.filter((port) => port.direction === 'in').length} in ·{' '}
              {ports.filter((port) => port.direction === 'out').length} out
            </span>
          </div>
        </div>

        <div className="template-editor-fields">
          <Field label="Template name" htmlFor="template-name">
            <input
              id="template-name"
              className="text-input"
              value={name}
              autoFocus
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Kafka broker"
            />
          </Field>
          <Field label="Description">
            <textarea
              className="text-area"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What is this component used for?"
            />
          </Field>
          <div className="two-column-fields">
            <Field label="Category">
              <input
                className="text-input"
                list="template-categories"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              />
              <datalist id="template-categories">
                {TEMPLATE_CATEGORIES.map((entry) => <option key={entry} value={entry} />)}
              </datalist>
            </Field>
            <Field label="Kind">
              <select
                className="select-input"
                value={kind}
                onChange={(event) => changeKind(event.target.value as ComponentKind)}
              >
                {[...KIND_ORDER, 'subsystem' as ComponentKind].map((entry) => (
                  <option key={entry} value={entry}>{NODE_KINDS[entry].label}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="two-column-fields">
            <Field label="Icon">
              <div className="icon-select-row">
                <span className="icon-select-preview" style={{ color }}>
                  <Icon size={16} />
                </span>
                <select
                  className="select-input"
                  value={icon}
                  onChange={(event) => setIcon(event.target.value)}
                >
                  {ICON_NAMES.map((entry) => (
                    <option key={entry} value={entry}>{ICON_LABELS[entry] ?? entry}</option>
                  ))}
                </select>
              </div>
            </Field>
            <Field label="Accent color">
              <div className="template-color-row">
                {NODE_COLORS.slice(0, 8).map((entry) => (
                  <button
                    key={entry}
                    type="button"
                    className={`color-swatch${color === entry ? ' is-active' : ''}`}
                    style={{ background: entry }}
                    onClick={() => setColor(entry)}
                    aria-label={`Set template color ${entry}`}
                  >
                    {color === entry ? <Check size={10} /> : null}
                  </button>
                ))}
                <label className="color-custom">
                  <input type="color" value={color} onChange={(event) => setColor(event.target.value)} aria-label="Custom template color" />
                  <span style={{ background: color }} />
                </label>
              </div>
            </Field>
          </div>
        </div>
      </div>

      <div className="template-ports-block">
        <div className="template-ports-heading">
          <div>
            <h3>Ports</h3>
            <p>Ports appear on the node and become connectable anchors.</p>
          </div>
          <span>{ports.length}</span>
        </div>
        <div className="template-ports-list">
          {ports.map((port, index) => (
            <div className="port-row" key={index}>
              <span className={`port-direction is-${port.direction}`}>
                {port.direction === 'in' ? <ArrowDownLeft size={12} /> : <ArrowUpRight size={12} />}
              </span>
              <input
                className="text-input"
                value={port.name}
                aria-label="Template port name"
                onChange={(event) =>
                  setPorts((current) =>
                    current.map((entry, entryIndex) =>
                      entryIndex === index ? { ...entry, name: event.target.value } : entry,
                    ),
                  )
                }
              />
              <select
                className="select-input"
                value={port.direction}
                aria-label="Template port direction"
                onChange={(event) =>
                  setPorts((current) =>
                    current.map((entry, entryIndex) =>
                      entryIndex === index
                        ? {
                            ...entry,
                            direction: event.target.value as 'in' | 'out',
                            side:
                              event.target.value === 'in'
                                ? entry.side === 'right' ? 'left' : entry.side
                                : entry.side === 'left' ? 'right' : entry.side,
                          }
                        : entry,
                    ),
                  )
                }
              >
                <option value="in">Input</option>
                <option value="out">Output</option>
              </select>
              <select
                className="select-input"
                value={port.side}
                aria-label="Template port side"
                onChange={(event) =>
                  setPorts((current) =>
                    current.map((entry, entryIndex) =>
                      entryIndex === index
                        ? { ...entry, side: event.target.value as PortSide }
                        : entry,
                    ),
                  )
                }
              >
                {PORT_SIDES.map((side) => (
                  <option key={side.value} value={side.value}>{side.label}</option>
                ))}
              </select>
              <button
                type="button"
                className="icon-button-danger"
                onClick={() => setPorts((current) => current.filter((_, entryIndex) => entryIndex !== index))}
                aria-label={`Remove ${port.name} port`}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
        <div className="button-row">
          <Button variant="secondary" size="sm" icon={ArrowDownLeft} onClick={() => addPort('in')} block>
            Add input
          </Button>
          <Button variant="secondary" size="sm" icon={ArrowUpRight} onClick={() => addPort('out')} block>
            Add output
          </Button>
        </div>
      </div>
    </DialogFrame>
  );
}

function TemplateDeleteDialog({ templateId }: { templateId: string }) {
  const closeDialog = useAppStore((state) => state.closeDialog);
  const deleteTemplate = useAppStore((state) => state.deleteTemplate);
  const template = useAppStore((state) => state.project?.templates.find((entry) => entry.id === templateId));
  return (
    <DialogFrame
      title="Delete this template?"
      kicker="Component library"
      icon={<AlertTriangle size={18} />}
      description="Existing components made from this template stay on the canvas, but the template will no longer appear in your library."
      size="sm"
      onClose={closeDialog}
      footer={
        <>
          <Button variant="ghost" onClick={closeDialog}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              closeDialog();
              deleteTemplate(templateId);
            }}
          >
            Delete template
          </Button>
        </>
      }
    >
      <div className="confirm-summary">
        <strong>{template?.name ?? 'This template'}</strong>
        <span>{template?.category ?? 'Custom'} · {template?.ports.length ?? 0} ports</span>
      </div>
    </DialogFrame>
  );
}

const SHORTCUT_GROUPS: { title: string; items: { keys: string[]; label: string }[] }[] = [
  {
    title: 'Canvas',
    items: [
      { keys: ['Drag'], label: 'Pan the canvas' },
      { keys: ['Space', 'Drag'], label: 'Pan while a tool is active' },
      { keys: ['Scroll'], label: 'Zoom in and out' },
      { keys: ['Shift', 'Drag'], label: 'Box-select components' },
      { keys: ['⌘', 'Click'], label: 'Add to selection' },
      { keys: ['Double-click'], label: 'Open a subsystem' },
    ],
  },
  {
    title: 'Editing',
    items: [
      { keys: ['⌘', 'Z'], label: 'Undo' },
      { keys: ['⇧', '⌘', 'Z'], label: 'Redo' },
      { keys: ['⌘', 'D'], label: 'Duplicate selection' },
      { keys: ['⌘', 'G'], label: 'Group into subsystem' },
      { keys: ['⌫'], label: 'Delete selection' },
      { keys: ['⌘', 'A'], label: 'Select on this canvas' },
      { keys: ['Esc'], label: 'Clear selection' },
      { keys: ['Enter'], label: 'Open selected subsystem' },
    ],
  },
  {
    title: 'Workspace',
    items: [
      { keys: ['⌘', 'S'], label: 'Save now' },
      { keys: ['⌘', 'K'], label: 'Search the component library' },
      { keys: ['⌘', 'B'], label: 'Toggle the library' },
      { keys: ['⌘', '\\'], label: 'Toggle properties' },
      { keys: ['?'], label: 'Show this reference' },
    ],
  },
];

function ShortcutsDialog() {
  const closeDialog = useAppStore((state) => state.closeDialog);
  return (
    <DialogFrame
      title="Keyboard shortcuts"
      kicker="Reference"
      description="Work quickly without leaving the canvas. On Windows and Linux, use Ctrl in place of ⌘."
      icon={<Layers3 size={18} />}
      size="lg"
      onClose={closeDialog}
      footer={<Button variant="primary" onClick={closeDialog}>Done</Button>}
    >
      <div className="shortcut-groups">
        {SHORTCUT_GROUPS.map((group) => (
          <section key={group.title} className="shortcut-group">
            <h3>{group.title}</h3>
            {group.items.map((item) => (
              <div className="shortcut-row" key={item.label}>
                <span>{item.label}</span>
                <span className="shortcut-keys">
                  {item.keys.map((key) => <Kbd key={key}>{key}</Kbd>)}
                </span>
              </div>
            ))}
          </section>
        ))}
      </div>
    </DialogFrame>
  );
}

function ImportErrorDialog({ message }: { message: string }) {
  const closeDialog = useAppStore((state) => state.closeDialog);
  return (
    <DialogFrame
      title="Could not import this file"
      kicker="Project import"
      icon={<FileJson size={18} />}
      description="Breakout expects a native project export, wrapped in Breakout’s JSON format."
      size="sm"
      onClose={closeDialog}
      footer={<Button variant="primary" onClick={closeDialog}>Close</Button>}
    >
      <div className="import-error-message">{message}</div>
      <p className="dialog-note">
        Export a project from Breakout first using <strong>Export → Project JSON</strong>, then try
        importing that file. Other JSON files are not supported.
      </p>
    </DialogFrame>
  );
}

function GenericConfirmDialog({ dialog }: { dialog: Extract<DialogRequest, { kind: 'confirm' }> }) {
  const closeDialog = useAppStore((state) => state.closeDialog);
  return (
    <DialogFrame
      title={dialog.title}
      kicker="Please confirm"
      icon={<AlertTriangle size={18} />}
      description={dialog.message}
      size="sm"
      onClose={closeDialog}
      footer={
        <>
          <Button variant="ghost" onClick={closeDialog}>Cancel</Button>
          <Button
            variant={dialog.danger ? 'danger' : 'primary'}
            onClick={() => {
              closeDialog();
              dialog.onConfirm();
            }}
          >
            {dialog.confirmLabel}
          </Button>
        </>
      }
    >
      <div className="dialog-note">
        This action is applied to the current project and updates local autosave immediately.
      </div>
    </DialogFrame>
  );
}

export function DialogHost() {
  const dialog = useAppStore((state) => state.dialog);
  const project = useAppStore((state) => state.project);
  if (!dialog) return null;

  switch (dialog.kind) {
    case 'project-create':
      return <ProjectCreateDialog dialog={dialog} key="project-create" />;
    case 'project-rename':
      return <ProjectRenameDialog dialog={dialog} key={`project-rename-${dialog.projectId}`} />;
    case 'project-delete':
      return <ProjectDeleteDialog dialog={dialog} key={`project-delete-${dialog.projectId}`} />;
    case 'project-import-error':
      return <ImportErrorDialog message={dialog.message} key="import-error" />;
    case 'diagram-create':
      return <DiagramCreateDialog key="diagram-create" />;
    case 'diagram-rename':
      return <DiagramRenameDialog dialog={dialog} key={`diagram-rename-${dialog.diagramId}`} />;
    case 'diagram-duplicate':
      return <DiagramRenameDialog dialog={{ kind: 'diagram-rename', diagramId: dialog.diagramId }} key="diagram-duplicate" />;
    case 'diagram-delete':
      return <DiagramDeleteDialog dialog={dialog} key={`diagram-delete-${dialog.diagramId}`} />;
    case 'template-create':
      return <TemplateEditorDialog key={`template-create-${JSON.stringify(dialog.initial ?? {})}`} />;
    case 'template-edit': {
      const template = project?.templates.find((entry) => entry.id === dialog.templateId);
      if (!template) return <ShortcutsDialog key="missing-template" />;
      return <TemplateEditorDialog template={template} key={`template-edit-${template.id}`} />;
    }
    case 'template-delete':
      return <TemplateDeleteDialog templateId={dialog.templateId} key={`template-delete-${dialog.templateId}`} />;
    case 'shortcuts':
      return <ShortcutsDialog key="shortcuts" />;
    case 'confirm':
      return <GenericConfirmDialog dialog={dialog} key="confirm" />;
    default:
      return null;
  }
}
