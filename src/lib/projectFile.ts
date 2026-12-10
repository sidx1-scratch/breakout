import type {
  BreakoutEdge,
  BreakoutEdgeData,
  BreakoutNode,
  BreakoutNodeData,
  ComponentKind,
  ConnectionStyle,
  Diagram,
  KeyValueEntry,
  NodeTemplate,
  NodeTemplatePort,
  Port,
  PortDirection,
  PortSide,
  Project,
} from '../types';
import { NODE_KINDS } from '../constants';
import { defaultEdgeData, edgeMarker, makePort, orderNodesParentFirst, sanitizeLabel } from './graph';
import { uid } from './id';

export const PROJECT_FILE_FORMAT = 'breakout-project';
export const PROJECT_FILE_VERSION = 1;

const KINDS = new Set(Object.keys(NODE_KINDS));
const PORT_SIDES = new Set<PortSide>(['left', 'right', 'top', 'bottom']);
const PORT_DIRECTIONS = new Set<PortDirection>(['in', 'out']);
const EDGE_STYLES = new Set<ConnectionStyle>(['straight', 'curved', 'orthogonal']);

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return fallback;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asTimestamp(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function normalizeEntries(value: unknown): KeyValueEntry[] {
  if (Array.isArray(value)) {
    return value
      .map((entry) => {
        if (!isRecord(entry)) return null;
        return {
          id: asString(entry.id, uid('kv')),
          key: asString(entry.key),
          value: asString(entry.value),
        };
      })
      .filter((entry): entry is KeyValueEntry => entry !== null);
  }
  if (isRecord(value)) {
    return Object.entries(value).map(([key, entryValue]) => ({
      id: uid('kv'),
      key,
      value: asString(entryValue),
    }));
  }
  return [];
}

function normalizePort(value: unknown): Port | null {
  if (!isRecord(value)) return null;
  const direction = asString(value.direction, 'in') as PortDirection;
  const side = asString(value.side, direction === 'in' ? 'left' : 'right') as PortSide;
  if (!PORT_DIRECTIONS.has(direction) || !PORT_SIDES.has(side)) return null;
  return makePort(
    asString(value.name, direction === 'in' ? 'Input' : 'Output').slice(0, 60),
    direction,
    side,
    asString(value.id, uid('port')).slice(0, 80),
  );
}

function normalizeNodeData(value: unknown, nodeIndex: number): BreakoutNodeData {
  const raw = isRecord(value) ? value : {};
  const kind = (KINDS.has(asString(raw.kind)) ? raw.kind : 'custom') as ComponentKind;
  const meta = NODE_KINDS[kind];
  const portsRaw = Array.isArray(raw.ports) ? raw.ports : [];
  const ports: Port[] = [];
  const seenPortIds = new Set<string>();
  for (const rawPort of portsRaw) {
    const port = normalizePort(rawPort);
    if (!port) continue;
    if (seenPortIds.has(port.id)) port.id = uid('port');
    seenPortIds.add(port.id);
    ports.push(port);
  }
  return {
    label: sanitizeLabel(asString(raw.label), `Component ${nodeIndex + 1}`),
    description: asString(raw.description).slice(0, 4000),
    kind,
    icon: asString(raw.icon, meta.icon),
    color: asString(raw.color, meta.color),
    ports,
    metadata: normalizeEntries(raw.metadata),
    custom: normalizeEntries(raw.custom),
    isSubsystem: Boolean(raw.isSubsystem) || kind === 'subsystem',
    templateId: typeof raw.templateId === 'string' ? raw.templateId : undefined,
    category: typeof raw.category === 'string' ? raw.category : undefined,
  };
}

function normalizeNodes(value: unknown): BreakoutNode[] {
  if (!Array.isArray(value)) return [];
  const nodes: BreakoutNode[] = [];
  const seen = new Set<string>();
  let index = 0;
  for (const raw of value) {
    if (!isRecord(raw)) continue;
    let id = asString(raw.id, uid('node'));
    if (seen.has(id)) id = uid('node');
    seen.add(id);
    const rawData = normalizeNodeData(raw.data, index);
    const width = Math.max(80, Math.min(6000, asNumber(raw.width, rawData.isSubsystem ? 620 : 248)));
    const rawHeight =
      typeof raw.height === 'number' && Number.isFinite(raw.height)
        ? Math.max(40, Math.min(6000, raw.height))
        : rawData.isSubsystem
          ? 380
          : undefined;
    const positionRaw = isRecord(raw.position) ? raw.position : {};
    const node: BreakoutNode = {
      id,
      type: 'breakout',
      position: {
        x: asNumber(positionRaw.x, 0),
        y: asNumber(positionRaw.y, 0),
      },
      width,
      data: rawData,
    };
    if (rawHeight !== undefined) node.height = rawHeight;
    const rawParent = typeof raw.parentId === 'string' ? raw.parentId : undefined;
    if (rawParent && seen.has(rawParent) && rawParent !== id) node.parentId = rawParent;
    nodes.push(node);
    index += 1;
  }

  // Resolve parents only when they exist and are subsystems. Drop cycles.
  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (const node of nodes) {
    if (!node.parentId) continue;
    const parent = byId.get(node.parentId);
    if (!parent || !parent.data.isSubsystem) {
      delete node.parentId;
      delete node.extent;
      continue;
    }
    let current: BreakoutNode | undefined = parent;
    const guard = new Set<string>([node.id]);
    while (current) {
      if (guard.has(current.id)) {
        delete node.parentId;
        delete node.extent;
        break;
      }
      guard.add(current.id);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
    if (node.parentId) node.extent = 'parent';
  }

  return orderNodesParentFirst(nodes);
}

function normalizeEdge(
  raw: unknown,
  nodes: BreakoutNode[],
  seen: Set<string>,
): BreakoutEdge | null {
  if (!isRecord(raw)) return null;
  const sourceNode = nodes.find((node) => node.id === raw.source);
  const targetNode = nodes.find((node) => node.id === raw.target);
  if (!sourceNode || !targetNode || sourceNode.id === targetNode.id) return null;

  let source = sourceNode;
  let target = targetNode;
  let sourceHandle = asString(raw.sourceHandle) || null;
  let targetHandle = asString(raw.targetHandle) || null;
  let sourcePort = source.data.ports.find((port) => port.id === sourceHandle);
  let targetPort = target.data.ports.find((port) => port.id === targetHandle);

  if (sourcePort?.direction === 'in' && targetPort?.direction === 'out') {
    [source, target] = [target, source];
    [sourceHandle, targetHandle] = [targetHandle, sourceHandle];
    [sourcePort, targetPort] = [targetPort, sourcePort];
  }
  if (!sourcePort || sourcePort.direction !== 'out') {
    sourcePort = source.data.ports.find((port) => port.direction === 'out');
    sourceHandle = sourcePort?.id ?? null;
  }
  if (!targetPort || targetPort.direction !== 'in') {
    targetPort = target.data.ports.find((port) => port.direction === 'in');
    targetHandle = targetPort?.id ?? null;
  }
  if (!sourcePort || !targetPort) return null;

  let id = asString(raw.id, uid('edge'));
  if (seen.has(id)) id = uid('edge');
  seen.add(id);

  const dataRaw = isRecord(raw.data) ? raw.data : {};
  const style = (EDGE_STYLES.has(asString(dataRaw.style) as ConnectionStyle)
    ? dataRaw.style
    : 'curved') as ConnectionStyle;
  const defaults = defaultEdgeData(style);
  const color = asString(dataRaw.color, defaults.color);
  const showArrow = typeof dataRaw.showArrow === 'boolean' ? dataRaw.showArrow : true;
  const data: BreakoutEdgeData = {
    label: asString(dataRaw.label, asString(raw.label)).slice(0, 200),
    description: asString(dataRaw.description).slice(0, 4000),
    protocol: asString(dataRaw.protocol, defaults.protocol).slice(0, 80),
    relationship: asString(dataRaw.relationship, defaults.relationship).slice(0, 80),
    style,
    color,
    strokeWidth: Math.min(8, Math.max(0.5, asNumber(dataRaw.strokeWidth, defaults.strokeWidth))),
    dashed: Boolean(dataRaw.dashed),
    animated: Boolean(dataRaw.animated),
    showArrow,
  };

  return {
    id,
    type: 'breakout',
    source: source.id,
    target: target.id,
    sourceHandle,
    targetHandle,
    data,
    markerEnd: edgeMarker(color, showArrow),
    selected: false,
  };
}

function normalizeEdges(value: unknown, nodes: BreakoutNode[]): BreakoutEdge[] {
  if (!Array.isArray(value)) return [];
  const edges: BreakoutEdge[] = [];
  const seen = new Set<string>();
  for (const raw of value) {
    const edge = normalizeEdge(raw, nodes, seen);
    if (edge) edges.push(edge);
  }
  return edges;
}

function normalizeViewport(value: unknown): Diagram['viewport'] {
  if (!isRecord(value)) return null;
  const zoom = asNumber(value.zoom, 1);
  if (zoom < 0.05 || zoom > 4) return null;
  return {
    x: asNumber(value.x, 0),
    y: asNumber(value.y, 0),
    zoom,
  };
}

function normalizeDiagram(value: unknown, index: number): Diagram {
  const raw = isRecord(value) ? value : {};
  const now = Date.now();
  const nodes = normalizeNodes(raw.nodes);
  const edges = normalizeEdges(raw.edges, nodes);
  return {
    id: asString(raw.id, uid('diagram')),
    name: sanitizeLabel(asString(raw.name), `Diagram ${index + 1}`),
    description: asString(raw.description).slice(0, 2000),
    nodes,
    edges,
    viewport: normalizeViewport(raw.viewport),
    createdAt: asTimestamp(raw.createdAt, now),
    updatedAt: asTimestamp(raw.updatedAt, now),
  };
}

function normalizeTemplatePort(value: unknown): NodeTemplatePort | null {
  if (!isRecord(value)) return null;
  const direction = asString(value.direction, 'in') as PortDirection;
  const side = asString(value.side, direction === 'in' ? 'left' : 'right') as PortSide;
  if (!PORT_DIRECTIONS.has(direction) || !PORT_SIDES.has(side)) return null;
  return {
    name: asString(value.name, direction === 'in' ? 'Input' : 'Output').slice(0, 60),
    direction,
    side,
  };
}

function normalizeTemplates(value: unknown): NodeTemplate[] {
  if (!Array.isArray(value)) return [];
  const now = Date.now();
  const templates: NodeTemplate[] = [];
  const seen = new Set<string>();
  for (const raw of value) {
    if (!isRecord(raw)) continue;
    let id = asString(raw.id, uid('tpl'));
    if (seen.has(id)) id = uid('tpl');
    seen.add(id);
    const kind = (KINDS.has(asString(raw.kind)) ? raw.kind : 'custom') as ComponentKind;
    const meta = NODE_KINDS[kind];
    const ports = Array.isArray(raw.ports)
      ? raw.ports.map(normalizeTemplatePort).filter((port): port is NodeTemplatePort => port !== null)
      : [];
    templates.push({
      id,
      name: sanitizeLabel(asString(raw.name), 'Custom template'),
      description: asString(raw.description).slice(0, 1000),
      category: sanitizeLabel(asString(raw.category), 'Custom'),
      kind,
      icon: asString(raw.icon, meta.icon),
      color: asString(raw.color, meta.color),
      ports,
      createdAt: asTimestamp(raw.createdAt, now),
      updatedAt: asTimestamp(raw.updatedAt, now),
    });
  }
  return templates;
}

export function normalizeProject(rawInput: unknown): Project {
  const rawEnvelope = isRecord(rawInput) ? rawInput : {};
  const raw = isRecord(rawEnvelope.project) ? rawEnvelope.project : rawEnvelope;
  const now = Date.now();

  if (!isRecord(raw)) {
    throw new Error('This file does not contain a Breakout project.');
  }
  if (
    typeof raw.name !== 'string' &&
    !Array.isArray(raw.diagrams) &&
    !Array.isArray(raw.nodes) &&
    !Array.isArray(raw.edges)
  ) {
    throw new Error('Unrecognized project JSON. Expected a Breakout project export.');
  }

  const diagramsRaw = Array.isArray(raw.diagrams) ? raw.diagrams : [];
  const diagrams = diagramsRaw.map(normalizeDiagram);
  if (diagrams.length === 0) {
    diagrams.push({
      id: uid('diagram'),
      name: 'Main system',
      description: '',
      nodes: [],
      edges: [],
      viewport: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  const name = sanitizeLabel(asString(raw.name), 'Imported project');
  return {
    schemaVersion: 1,
    id: uid('project'),
    name,
    description: asString(raw.description).slice(0, 2000),
    diagrams,
    templates: normalizeTemplates(raw.templates),
    createdAt: asTimestamp(raw.createdAt, now),
    updatedAt: now,
  };
}

export function serializeProject(project: Project): string {
  return JSON.stringify(
    {
      format: PROJECT_FILE_FORMAT,
      version: PROJECT_FILE_VERSION,
      exportedAt: new Date().toISOString(),
      project,
    },
    null,
    2,
  );
}

export function parseProject(text: string): Project {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }
  return normalizeProject(parsed);
}
