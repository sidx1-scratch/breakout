import { useMemo, type ComponentType } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  CopyPlus,
  FileDown,
  FileImage,
  FileText,
  Layers3,
  Minus,
  Pencil,
  Plus,
  Save,
  SlidersHorizontal,
  Trash2,
  Ungroup,
  X,
} from 'lucide-react';
import type { BreakoutEdge, BreakoutNode, BreakoutNodeData, ConnectionStyle, KeyValueEntry } from '../types';
import {
  EDGE_COLORS,
  EDGE_STYLES,
  KIND_ORDER,
  NODE_COLORS,
  NODE_KINDS,
  PORT_SIDES,
  PROTOCOLS,
  RELATIONSHIPS,
} from '../constants';
import { getIcon, ICON_LABELS, ICON_NAMES } from '../lib/icons';
import { createKeyValueEntry, sanitizeLabel } from '../lib/graph';
import { formatRelativeTime } from '../lib/id';
import { useAppStore } from '../store/useAppStore';
import { Button, Field, IconButton, Pill, Section, Toggle } from './ui/Controls';
import { useExportActions } from '../hooks/useExportActions';

function ColorField({
  value,
  colors,
  onChange,
  label = 'Color',
}: {
  value: string;
  colors: string[];
  onChange: (color: string) => void;
  label?: string;
}) {
  return (
    <Field label={label}>
      <div className="color-field">
        {colors.map((color) => (
          <button
            key={color}
            type="button"
            className={`color-swatch${value.toLowerCase() === color.toLowerCase() ? ' is-active' : ''}`}
            style={{ background: color }}
            onClick={() => onChange(color)}
            title={color}
            aria-label={`Set color ${color}`}
          >
            {value.toLowerCase() === color.toLowerCase() ? <Check size={11} /> : null}
          </button>
        ))}
        <label className="color-custom" title="Custom color">
          <input
            type="color"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            aria-label="Custom color"
          />
          <span style={{ background: value }} />
        </label>
      </div>
    </Field>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T;
  options: { value: T; label: string; icon?: ComponentType<{ size?: number }> }[];
  onChange: (value: T) => void;
  ariaLabel: string;
}) {
  return (
    <div className="segmented" role="group" aria-label={ariaLabel}>
      {options.map((option) => {
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            className={value === option.value ? 'is-active' : ''}
            onClick={() => onChange(option.value)}
          >
            {Icon ? <Icon size={13} /> : null}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function PropertyEditor({
  entries,
  title,
  onChange,
  onAdd,
  onDelete,
  idPrefix,
}: {
  entries: KeyValueEntry[];
  title: string;
  onChange: (entryId: string, patch: Partial<KeyValueEntry>, part: string) => void;
  onAdd: () => void;
  onDelete: (entryId: string) => void;
  idPrefix: string;
}) {
  return (
    <Section
      title={title}
      actions={
        <IconButton label={`Add ${title.toLowerCase()}`} size="sm" onClick={onAdd}>
          <Plus size={14} />
        </IconButton>
      }
    >
      {entries.length === 0 ? (
        <p className="properties-empty-line">
          No {title.toLowerCase()} yet. Add key-value pairs to capture runtime details, ownership,
          and constraints.
        </p>
      ) : (
        <div className="kv-list">
          {entries.map((entry) => (
            <div className="kv-row" key={entry.id} data-prefix={idPrefix}>
              <input
                className="text-input kv-key"
                value={entry.key}
                placeholder="Key"
                aria-label={`${title} key`}
                onChange={(event) => onChange(entry.id, { key: event.target.value }, 'key')}
              />
              <input
                className="text-input"
                value={entry.value}
                placeholder="Value"
                aria-label={`${title} value`}
                onChange={(event) => onChange(entry.id, { value: event.target.value }, 'value')}
              />
              <IconButton
                label={`Remove ${entry.key || 'property'}`}
                size="sm"
                tone="danger"
                onClick={() => onDelete(entry.id)}
              >
                <X size={13} />
              </IconButton>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

function NodeEditor({ node }: { node: BreakoutNode }) {
  const nodes = useAppStore((state) => state.nodes);
  const template = useAppStore((state) =>
    node.data.templateId
      ? state.project?.templates.find((entry) => entry.id === node.data.templateId)
      : undefined,
  );
  const updateNodeData = useAppStore((state) => state.updateNodeData);
  const addNodePort = useAppStore((state) => state.addNodePort);
  const updateNodePort = useAppStore((state) => state.updateNodePort);
  const deleteNodePort = useAppStore((state) => state.deleteNodePort);
  const duplicateSelection = useAppStore((state) => state.duplicateSelection);
  const deleteSelection = useAppStore((state) => state.deleteSelection);
  const enterScope = useAppStore((state) => state.enterScope);
  const ungroupNode = useAppStore((state) => state.ungroupNode);
  const openDialog = useAppStore((state) => state.openDialog);

  const data = node.data;
  const meta = NODE_KINDS[data.kind] ?? NODE_KINDS.custom;
  const Icon = getIcon(data.icon);
  const children = nodes.filter((entry) => entry.parentId === node.id);
  const isSubsystem = data.isSubsystem;
  const kindOptions = KIND_ORDER.filter((kind) => kind !== 'subsystem');

  const updateEntries = (
    field: 'metadata' | 'custom',
    entries: KeyValueEntry[],
    entryId: string,
    patch: Partial<KeyValueEntry>,
    part: string,
  ) => {
    const next = entries.map((entry) => (entry.id === entryId ? { ...entry, ...patch } : entry));
    updateNodeData(node.id, { [field]: next }, `node:${node.id}:${field}:${entryId}:${part}`);
  };

  const addEntry = (field: 'metadata' | 'custom') => {
    const entries = field === 'metadata' ? data.metadata : data.custom;
    updateNodeData(
      node.id,
      { [field]: [...entries, createKeyValueEntry()] },
      `node:${node.id}:${field}:add:${Date.now()}`,
    );
  };

  const removeEntry = (field: 'metadata' | 'custom', entryId: string) => {
    const entries = field === 'metadata' ? data.metadata : data.custom;
    updateNodeData(node.id, { [field]: entries.filter((entry) => entry.id !== entryId) });
  };

  const changeKind = (kind: BreakoutNodeData['kind']) => {
    if (kind === data.kind) return;
    const previousMeta = NODE_KINDS[data.kind] ?? NODE_KINDS.custom;
    const nextMeta = NODE_KINDS[kind] ?? NODE_KINDS.custom;
    const patch: Partial<BreakoutNodeData> = { kind };
    if (data.icon === previousMeta.icon) patch.icon = nextMeta.icon;
    if (data.color === previousMeta.color) patch.color = nextMeta.color;
    updateNodeData(node.id, patch);
  };

  return (
    <div className="properties-content">
      <div className="selection-header">
        <span
          className="selection-header-icon"
          style={{ color: data.color, background: `${data.color}18`, borderColor: `${data.color}36` }}
        >
          <Icon size={19} />
        </span>
        <div className="selection-header-copy">
          <span className="selection-header-kicker">{isSubsystem ? 'Subsystem' : meta.label}</span>
          <strong>{data.label}</strong>
          <small>{isSubsystem ? `${children.length} components inside` : `${data.ports.length} ports`}</small>
        </div>
        <div className="selection-header-actions">
          <IconButton label="Duplicate component" size="sm" onClick={duplicateSelection}>
            <CopyPlus size={14} />
          </IconButton>
          <IconButton label="Delete component" size="sm" tone="danger" onClick={deleteSelection}>
            <Trash2 size={14} />
          </IconButton>
        </div>
      </div>

      <Section title="Identity">
        <Field label="Name" htmlFor="node-name">
          <input
            id="node-name"
            className="text-input"
            value={data.label}
            onChange={(event) =>
              updateNodeData(node.id, { label: event.target.value }, `node:${node.id}:label`)
            }
            onBlur={(event) =>
              updateNodeData(node.id, { label: sanitizeLabel(event.target.value) }, `node:${node.id}:label-blur`)
            }
            placeholder="Component name"
          />
        </Field>
        {!isSubsystem ? (
          <Field label="Kind">
            <select
              className="select-input"
              value={data.kind}
              onChange={(event) => changeKind(event.target.value as BreakoutNodeData['kind'])}
            >
              {kindOptions.map((kind) => (
                <option key={kind} value={kind}>
                  {NODE_KINDS[kind].label}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <div className="subsystem-badge-row">
            <Pill tone="accent">System boundary</Pill>
            <span>Contains its own internal canvas.</span>
          </div>
        )}
        <Field label="Description" hint="Shown on the card and in the outline.">
          <textarea
            className="text-area"
            rows={3}
            value={data.description}
            onChange={(event) =>
              updateNodeData(node.id, { description: event.target.value }, `node:${node.id}:description`)
            }
            placeholder="What does this component do?"
          />
        </Field>
      </Section>

      <Section title="Appearance">
        <Field label="Icon">
          <div className="icon-select-row">
            <span className="icon-select-preview" style={{ color: data.color }}>
              <Icon size={16} />
            </span>
            <select
              className="select-input"
              value={data.icon}
              onChange={(event) =>
                updateNodeData(node.id, { icon: event.target.value }, `node:${node.id}:icon`)
              }
            >
              {ICON_NAMES.map((name) => (
                <option key={name} value={name}>
                  {ICON_LABELS[name] ?? name}
                </option>
              ))}
            </select>
          </div>
        </Field>
        <ColorField
          value={data.color}
          colors={NODE_COLORS}
          onChange={(color) => updateNodeData(node.id, { color }, `node:${node.id}:color`)}
        />
      </Section>

      {isSubsystem ? (
        <Section title="Structure">
          <div className="structure-row">
            <span className="structure-icon">
              <Layers3 size={16} />
            </span>
            <div>
              <strong>{children.length} components</strong>
              <p>Double-click the subsystem on canvas to focus its internal view.</p>
            </div>
          </div>
          <div className="button-row">
            <Button
              variant="secondary"
              size="sm"
              icon={ArrowUpRight}
              onClick={() => enterScope(node.id)}
              block
            >
              Open canvas
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={Ungroup}
              onClick={() =>
                openDialog({
                  kind: 'confirm',
                  title: 'Dissolve this subsystem?',
                  message:
                    'The subsystem card will be removed and its components will move to the parent canvas. Connections between them are kept.',
                  confirmLabel: 'Dissolve subsystem',
                  danger: true,
                  onConfirm: () => ungroupNode(node.id),
                })
              }
            >
              Dissolve
            </Button>
          </div>
        </Section>
      ) : null}

      <Section
        title="Ports"
        actions={
          <span className="section-count">
            {data.ports.filter((port) => port.direction === 'in').length} in ·{' '}
            {data.ports.filter((port) => port.direction === 'out').length} out
          </span>
        }
      >
        {data.ports.length === 0 ? (
          <p className="properties-empty-line">
            No ports yet. Add inputs and outputs to connect this component.
          </p>
        ) : (
          <div className="port-list">
            {data.ports.map((port) => (
              <div className="port-row" key={port.id}>
                <span className={`port-direction is-${port.direction}`} title={port.direction === 'in' ? 'Input' : 'Output'}>
                  {port.direction === 'in' ? <ArrowDownLeft size={12} /> : <ArrowUpRight size={12} />}
                </span>
                <input
                  className="text-input"
                  value={port.name}
                  aria-label="Port name"
                  onChange={(event) =>
                    updateNodePort(node.id, port.id, { name: event.target.value })
                  }
                  onBlur={(event) => {
                    if (!event.target.value.trim()) {
                      updateNodePort(node.id, port.id, { name: port.direction === 'in' ? 'Input' : 'Output' });
                    }
                  }}
                />
                <select
                  className="select-input port-side-select"
                  value={port.side}
                  aria-label="Port side"
                  onChange={(event) =>
                    updateNodePort(node.id, port.id, {
                      side: event.target.value as (typeof PORT_SIDES)[number]['value'],
                    })
                  }
                >
                  {PORT_SIDES.map((side) => (
                    <option key={side.value} value={side.value}>
                      {side.label}
                    </option>
                  ))}
                </select>
                <IconButton
                  label={`Delete ${port.name} port`}
                  size="sm"
                  tone="danger"
                  onClick={() => deleteNodePort(node.id, port.id)}
                >
                  <Trash2 size={12} />
                </IconButton>
              </div>
            ))}
          </div>
        )}
        <div className="button-row">
          <Button variant="secondary" size="sm" icon={ArrowDownLeft} onClick={() => addNodePort(node.id, 'in')} block>
            Add input
          </Button>
          <Button variant="secondary" size="sm" icon={ArrowUpRight} onClick={() => addNodePort(node.id, 'out')} block>
            Add output
          </Button>
        </div>
        <p className="properties-hint">Ports accept multiple connections from other components.</p>
      </Section>

      <PropertyEditor
        title="Metadata"
        entries={data.metadata}
        idPrefix={`metadata-${node.id}`}
        onChange={(entryId, patch, part) =>
          updateEntries('metadata', data.metadata, entryId, patch, part)
        }
        onAdd={() => addEntry('metadata')}
        onDelete={(entryId) => removeEntry('metadata', entryId)}
      />

      <PropertyEditor
        title="Custom properties"
        entries={data.custom}
        idPrefix={`custom-${node.id}`}
        onChange={(entryId, patch, part) => updateEntries('custom', data.custom, entryId, patch, part)}
        onAdd={() => addEntry('custom')}
        onDelete={(entryId) => removeEntry('custom', entryId)}
      />

      <Section title="Reuse">
        <p className="properties-hint">
          Save this component’s name, appearance, and ports as a reusable custom template in your
          library.
        </p>
        <Button
          variant="secondary"
          size="sm"
          icon={CopyPlus}
          block
          onClick={() =>
            openDialog({
              kind: 'template-create',
              initial: {
                name: data.label,
                description: data.description,
                category: data.category || 'Custom',
                kind: data.kind,
                icon: data.icon,
                color: data.color,
                ports: data.ports.map((port) => ({
                  name: port.name,
                  direction: port.direction,
                  side: port.side,
                })),
              },
            })
          }
        >
          Save as template
        </Button>
        {data.templateId ? (
          <p className="properties-hint">
            This component was created from the “{template?.name ?? 'saved'}” template.
          </p>
        ) : null}
      </Section>

      <div className="properties-danger">
        <Button variant="danger" size="sm" icon={Trash2} block onClick={deleteSelection}>
          Delete component
        </Button>
      </div>
    </div>
  );
}

function EdgeEditor({ edge }: { edge: BreakoutEdge }) {
  const nodes = useAppStore((state) => state.nodes);
  const updateEdgeData = useAppStore((state) => state.updateEdgeData);
  const deleteSelection = useAppStore((state) => state.deleteSelection);
  const data = edge.data;

  if (!data) return null;
  const source = nodes.find((node) => node.id === edge.source);
  const target = nodes.find((node) => node.id === edge.target);
  const sourcePort =
    source?.data.ports.find((port) => port.id === edge.sourceHandle)?.name ?? 'Output';
  const targetPort =
    target?.data.ports.find((port) => port.id === edge.targetHandle)?.name ?? 'Input';
  const update = (patch: Partial<typeof data>, key: string) =>
    updateEdgeData(edge.id, patch, `edge:${edge.id}:${key}`);

  const styleOptions: { value: ConnectionStyle; label: string; icon?: ComponentType<{ size?: number }> }[] = [
    { value: 'curved', label: 'Curved' },
    { value: 'orthogonal', label: 'Elbow' },
    { value: 'straight', label: 'Straight', icon: Minus },
  ];

  return (
    <div className="properties-content">
      <div className="selection-header is-edge">
        <span className="selection-header-icon is-edge">
          <ArrowUpRight size={19} />
        </span>
        <div className="selection-header-copy">
          <span className="selection-header-kicker">Connection</span>
          <strong>{data.label || 'Untitled connection'}</strong>
          <small>{data.protocol || 'Protocol not set'}</small>
        </div>
        <div className="selection-header-actions">
          <IconButton label="Delete connection" size="sm" tone="danger" onClick={deleteSelection}>
            <Trash2 size={14} />
          </IconButton>
        </div>
      </div>

      <div className="endpoint-card">
        <div className="endpoint-row">
          <span className="endpoint-dot is-source" />
          <span>
            <small>From</small>
            <strong>{source?.data.label ?? 'Unknown'}</strong>
            <em>{sourcePort}</em>
          </span>
        </div>
        <div className="endpoint-line" aria-hidden>
          <ArrowDownLeft size={13} />
        </div>
        <div className="endpoint-row">
          <span className="endpoint-dot is-target" />
          <span>
            <small>To</small>
            <strong>{target?.data.label ?? 'Unknown'}</strong>
            <em>{targetPort}</em>
          </span>
        </div>
      </div>

      <Section title="Semantics">
        <Field label="Label">
          <input
            className="text-input"
            value={data.label}
            placeholder="e.g. Checkout route"
            onChange={(event) => update({ label: event.target.value }, 'label')}
          />
        </Field>
        <Field label="Description">
          <textarea
            className="text-area"
            rows={3}
            value={data.description}
            placeholder="Describe what flows across this connection."
            onChange={(event) => update({ description: event.target.value }, 'description')}
          />
        </Field>
        <div className="two-column-fields">
          <Field label="Protocol">
            <input
              className="text-input"
              list="protocol-options"
              value={data.protocol}
              onChange={(event) => update({ protocol: event.target.value }, 'protocol')}
            />
          </Field>
          <Field label="Relationship">
            <input
              className="text-input"
              list="relationship-options"
              value={data.relationship}
              onChange={(event) => update({ relationship: event.target.value }, 'relationship')}
            />
          </Field>
        </div>
        <datalist id="protocol-options">
          {PROTOCOLS.map((protocol) => (
            <option key={protocol} value={protocol} />
          ))}
        </datalist>
        <datalist id="relationship-options">
          {RELATIONSHIPS.map((relationship) => (
            <option key={relationship} value={relationship} />
          ))}
        </datalist>
      </Section>

      <Section title="Path">
        <Field label="Routing">
          <Segmented
            ariaLabel="Edge path style"
            value={data.style}
            options={styleOptions}
            onChange={(style) => update({ style }, 'style')}
          />
        </Field>
        <ColorField
          label="Line color"
          value={data.color}
          colors={EDGE_COLORS}
          onChange={(color) => update({ color }, 'color')}
        />
        <Field label="Stroke width" hint={`${data.strokeWidth.toFixed(2)} px`}>
          <input
            className="range-input"
            type="range"
            min={0.75}
            max={5}
            step={0.25}
            value={data.strokeWidth}
            onChange={(event) => update({ strokeWidth: Number(event.target.value) }, 'strokeWidth')}
          />
        </Field>
        <div className="toggle-list">
          <Toggle
            label="Dashed line"
            description="Useful for replicas or asynchronous flows."
            checked={data.dashed}
            onChange={(dashed) => update({ dashed }, 'dashed')}
          />
          <Toggle
            label="Animated flow"
            description="Adds a subtle motion to the connection."
            checked={data.animated}
            onChange={(animated) => update({ animated }, 'animated')}
          />
          <Toggle
            label="Arrowhead"
            description="Show the direction of the relationship."
            checked={data.showArrow}
            onChange={(showArrow) => update({ showArrow }, 'showArrow')}
          />
        </div>
      </Section>

      <div className="properties-danger">
        <Button variant="danger" size="sm" icon={Trash2} block onClick={deleteSelection}>
          Delete connection
        </Button>
      </div>
    </div>
  );
}

function MultiEditor() {
  const nodes = useAppStore((state) => state.nodes);
  const selectedNodeIds = useAppStore((state) => state.selectedNodeIds);
  const selectedEdgeIds = useAppStore((state) => state.selectedEdgeIds);
  const duplicateSelection = useAppStore((state) => state.duplicateSelection);
  const groupSelection = useAppStore((state) => state.groupSelection);
  const deleteSelection = useAppStore((state) => state.deleteSelection);
  const selectedNodes = nodes.filter((node) => selectedNodeIds.includes(node.id));

  return (
    <div className="properties-content">
      <div className="selection-header">
        <span className="selection-header-icon" style={{ color: '#9fc1ff', background: '#7aa7ff18', borderColor: '#7aa7ff36' }}>
          <Layers3 size={19} />
        </span>
        <div className="selection-header-copy">
          <span className="selection-header-kicker">Selection</span>
          <strong>{selectedNodeIds.length + selectedEdgeIds.length} items</strong>
          <small>{selectedNodeIds.length} components · {selectedEdgeIds.length} connections</small>
        </div>
      </div>

      <Section title="Selected components">
        <div className="selected-chip-list">
          {selectedNodes.slice(0, 12).map((node) => {
            const Icon = getIcon(node.data.icon);
            return (
              <span className="selected-chip" key={node.id}>
                <Icon size={12} style={{ color: node.data.color }} />
                {node.data.label}
              </span>
            );
          })}
          {selectedNodes.length > 12 ? (
            <span className="selected-chip is-more">+{selectedNodes.length - 12} more</span>
          ) : null}
        </div>
      </Section>

      <Section title="Bulk actions">
        <p className="properties-hint">
          Group components into a new subsystem to keep the canvas legible. Internal connections
          are preserved.
        </p>
        <Button variant="primary" size="sm" icon={Layers3} block onClick={groupSelection}>
          Group into subsystem
        </Button>
        <div className="button-row">
          <Button variant="secondary" size="sm" icon={CopyPlus} onClick={duplicateSelection} block>
            Duplicate
          </Button>
          <Button variant="danger" size="sm" icon={Trash2} onClick={deleteSelection} block>
            Delete
          </Button>
        </div>
      </Section>

      <div className="properties-danger">
        <p>Grouping requires all selected components to share the same parent canvas.</p>
      </div>
    </div>
  );
}

function DiagramEditor() {
  const project = useAppStore((state) => state.project);
  const diagramId = useAppStore((state) => state.diagramId);
  const updateDiagramMeta = useAppStore((state) => state.updateDiagramMeta);
  const ui = useAppStore((state) => state.ui);
  const setGridVisible = useAppStore((state) => state.setGridVisible);
  const setSnapToGrid = useAppStore((state) => state.setSnapToGrid);
  const setMinimapVisible = useAppStore((state) => state.setMinimapVisible);
  const setDefaultConnectionStyle = useAppStore((state) => state.setDefaultConnectionStyle);
  const openDialog = useAppStore((state) => state.openDialog);
  const saveNow = useAppStore((state) => state.saveNow);
  const saveStatus = useAppStore((state) => state.saveStatus);
  const lastSavedAt = useAppStore((state) => state.lastSavedAt);
  const exports = useExportActions();

  const diagram = project?.diagrams.find((entry) => entry.id === diagramId) ?? null;
  const stats = useMemo(() => {
    const nodes = diagram?.nodes ?? [];
    return {
      components: nodes.filter((node) => !node.data.isSubsystem).length,
      subsystems: nodes.filter((node) => node.data.isSubsystem).length,
      connections: diagram?.edges.length ?? 0,
      ports: nodes.reduce((sum, node) => sum + node.data.ports.length, 0),
      properties: nodes.reduce((sum, node) => sum + node.data.metadata.length + node.data.custom.length, 0),
    };
  }, [diagram]);

  if (!project || !diagram) return null;

  const styleOptions: { value: ConnectionStyle; label: string }[] = EDGE_STYLES.map((style) => ({
    value: style.value,
    label: style.label,
  }));

  return (
    <div className="properties-content">
      <div className="diagram-summary">
        <span className="diagram-summary-kicker">Diagram properties</span>
        <h2>{diagram.name}</h2>
        <p>{diagram.description || 'No description for this diagram yet.'}</p>
        <div className="diagram-summary-meta">
          <span className={`save-dot is-${saveStatus}`} />
          {saveStatus === 'saving'
            ? 'Saving changes…'
            : saveStatus === 'error'
              ? 'Autosave failed'
              : lastSavedAt
                ? `Autosaved ${formatRelativeTime(lastSavedAt)}`
                : 'Autosave ready'}
        </div>
      </div>

      <Section title="General">
        <Field label="Diagram name">
          <input
            className="text-input"
            value={diagram.name}
            onChange={(event) => updateDiagramMeta({ name: event.target.value })}
            onBlur={(event) => updateDiagramMeta({ name: sanitizeLabel(event.target.value, 'Untitled diagram') })}
          />
        </Field>
        <Field label="Description">
          <textarea
            className="text-area"
            rows={3}
            value={diagram.description}
            placeholder="What does this diagram document?"
            onChange={(event) => updateDiagramMeta({ description: event.target.value })}
          />
        </Field>
      </Section>

      <Section title="At a glance">
        <div className="stats-grid">
          <div><span>Components</span><strong>{stats.components}</strong></div>
          <div><span>Subsystems</span><strong>{stats.subsystems}</strong></div>
          <div><span>Connections</span><strong>{stats.connections}</strong></div>
          <div><span>Ports</span><strong>{stats.ports}</strong></div>
          <div><span>Properties</span><strong>{stats.properties}</strong></div>
          <div><span>Diagrams</span><strong>{project.diagrams.length}</strong></div>
        </div>
      </Section>

      <Section title="Canvas">
        <div className="toggle-list">
          <Toggle label="Dot grid" checked={ui.gridVisible} onChange={setGridVisible} />
          <Toggle label="Snap to grid" checked={ui.snapToGrid} onChange={setSnapToGrid} />
          <Toggle label="Minimap" checked={ui.minimapVisible} onChange={setMinimapVisible} />
        </div>
        <Field label="Default connection style">
          <Segmented
            ariaLabel="Default connection style"
            value={ui.defaultConnectionStyle}
            options={styleOptions}
            onChange={setDefaultConnectionStyle}
          />
        </Field>
      </Section>

      <Section title="Project">
        <div className="project-summary-row">
          <span className="project-summary-avatar">{project.name.slice(0, 1).toUpperCase()}</span>
          <span>
            <strong>{project.name}</strong>
            <small>{project.diagrams.length} diagrams · {project.templates.length} templates</small>
          </span>
          <IconButton
            label="Rename project"
            size="sm"
            onClick={() => openDialog({ kind: 'project-rename', projectId: project.id })}
          >
            <Pencil size={13} />
          </IconButton>
        </div>
        <Button
          variant="secondary"
          size="sm"
          icon={Save}
          block
          onClick={() => void saveNow()}
        >
          Save now
        </Button>
      </Section>

      <Section title="Export this diagram">
        <div className="export-grid">
          <button type="button" onClick={exports.exportPng} disabled={Boolean(exports.busy)}>
            <FileImage size={16} />
            PNG
          </button>
          <button type="button" onClick={exports.exportSvg} disabled={Boolean(exports.busy)}>
            <FileDown size={16} />
            SVG
          </button>
          <button type="button" onClick={exports.exportPdf} disabled={Boolean(exports.busy)}>
            <FileText size={16} />
            PDF
          </button>
        </div>
        <p className="properties-hint">
          Exports render the full diagram at high resolution, including nested subsystems and
          cross-system connections.
        </p>
      </Section>

      <p className="properties-footer-note">
        <SlidersHorizontal size={12} />
        Select a component or connection to edit its details.
      </p>
    </div>
  );
}

export function PropertiesPanel() {
  const selectedNodeIds = useAppStore((state) => state.selectedNodeIds);
  const selectedEdgeIds = useAppStore((state) => state.selectedEdgeIds);
  const nodes = useAppStore((state) => state.nodes);
  const edges = useAppStore((state) => state.edges);
  const toggleProperties = useAppStore((state) => state.toggleProperties);

  const selectedNode =
    selectedNodeIds.length === 1 && selectedEdgeIds.length === 0
      ? nodes.find((node) => node.id === selectedNodeIds[0])
      : undefined;
  const selectedEdge =
    selectedEdgeIds.length === 1 && selectedNodeIds.length === 0
      ? edges.find((edge) => edge.id === selectedEdgeIds[0])
      : undefined;
  const multi = selectedNodeIds.length + selectedEdgeIds.length > 1;

  return (
    <aside className="properties-panel" aria-label="Properties">
      <header className="panel-header">
        <div className="properties-panel-heading">
          <SlidersHorizontal size={14} />
          <span>Properties</span>
        </div>
        <IconButton label="Hide properties" size="sm" onClick={toggleProperties}>
          <X size={15} />
        </IconButton>
      </header>
      <div className="panel-body properties-scroll">
        {multi ? (
          <MultiEditor />
        ) : selectedNode ? (
          <NodeEditor node={selectedNode} key={selectedNode.id} />
        ) : selectedEdge ? (
          <EdgeEditor edge={selectedEdge} key={selectedEdge.id} />
        ) : (
          <DiagramEditor />
        )}
      </div>
    </aside>
  );
}
