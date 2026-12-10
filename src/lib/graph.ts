import { MarkerType } from '@xyflow/react';
import type { Connection, EdgeMarkerType } from '@xyflow/react';
import type {
  BreakoutEdge,
  BreakoutEdgeData,
  BreakoutNode,
  BreakoutNodeData,
  ConnectionStyle,
  KeyValueEntry,
  NodeTemplate,
  Port,
  PortDirection,
  PortSide,
} from '../types';
import type { BuiltinTemplate } from '../data/templates';
import { NODE_KINDS } from '../constants';
import { uid } from './id';

export const DEFAULT_NODE_WIDTH = 248;
export const DEFAULT_NODE_HEIGHT = 132;
export const SUBSYSTEM_WIDTH = 620;
export const SUBSYSTEM_HEIGHT = 380;
export const SUBSYSTEM_HEADER = 60;

export interface LibraryInput {
  name: string;
  description: string;
  kind: BreakoutNodeData['kind'];
  icon: string;
  color: string;
  category: string;
  ports: { name: string; direction: PortDirection; side: PortSide }[];
  templateId?: string;
}

export function makePort(
  name: string,
  direction: PortDirection,
  side: PortSide,
  id?: string,
): Port {
  return { id: id ?? uid('port'), name, direction, side };
}

export function templateToLibraryInput(template: BuiltinTemplate | NodeTemplate): LibraryInput {
  return {
    name: template.name,
    description: template.description,
    kind: template.kind,
    icon: template.icon,
    color: template.color,
    category: template.category,
    ports: template.ports.map((port) => ({ name: port.name, direction: port.direction, side: port.side })),
    templateId: template.id,
  };
}

export function makeNodeData(input: LibraryInput): BreakoutNodeData {
  const meta = NODE_KINDS[input.kind] ?? NODE_KINDS.custom;
  return {
    label: input.name,
    description: input.description,
    kind: input.kind,
    icon: input.icon || meta.icon,
    color: input.color || meta.color,
    ports: input.ports.map((port) => makePort(port.name, port.direction, port.side)),
    metadata: [],
    custom: [],
    isSubsystem: input.kind === 'subsystem',
    templateId: input.templateId,
    category: input.category,
  };
}

export interface CreateNodeOptions {
  position: { x: number; y: number };
  parentId?: string;
  width?: number;
  height?: number;
  snap?: boolean;
  gridSize?: number;
}

export function createNodeFromLibrary(input: LibraryInput, options: CreateNodeOptions): BreakoutNode {
  const isSubsystem = input.kind === 'subsystem';
  const snap = (value: number) =>
    options.snap ? Math.round(value / (options.gridSize ?? 16)) * (options.gridSize ?? 16) : value;
  const node: BreakoutNode = {
    id: uid('node'),
    type: 'breakout',
    position: {
      x: snap(options.position.x),
      y: snap(options.position.y),
    },
    data: makeNodeData(input),
    width: options.width ?? (isSubsystem ? SUBSYSTEM_WIDTH : DEFAULT_NODE_WIDTH),
  };
  if (isSubsystem) {
    node.height = options.height ?? SUBSYSTEM_HEIGHT;
  } else if (options.height) {
    node.height = options.height;
  }
  if (options.parentId) {
    node.parentId = options.parentId;
    node.extent = 'parent';
  }
  return node;
}

export function makeSubsystemData(name: string): BreakoutNodeData {
  const meta = NODE_KINDS.subsystem;
  return {
    label: name,
    description: 'Double-click to open this system’s internal canvas.',
    kind: 'subsystem',
    icon: meta.icon,
    color: meta.color,
    ports: [],
    metadata: [],
    custom: [],
    isSubsystem: true,
    category: 'Structure',
  };
}

export function makeSubsystemNode(options: CreateNodeOptions & { name?: string }): BreakoutNode {
  const node: BreakoutNode = {
    id: uid('system'),
    type: 'breakout',
    position: options.position,
    width: options.width ?? SUBSYSTEM_WIDTH,
    height: options.height ?? SUBSYSTEM_HEIGHT,
    data: makeSubsystemData(options.name ?? 'New subsystem'),
    zIndex: 0,
  };
  if (options.parentId) {
    node.parentId = options.parentId;
    node.extent = 'parent';
  }
  return node;
}

export interface NodeRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function nodeWidth(node: BreakoutNode): number {
  return node.measured?.width ?? node.width ?? DEFAULT_NODE_WIDTH;
}

export function nodeHeight(node: BreakoutNode): number {
  return node.measured?.height ?? node.height ?? DEFAULT_NODE_HEIGHT;
}

export function nodeMap(nodes: BreakoutNode[]): Map<string, BreakoutNode> {
  return new Map(nodes.map((node) => [node.id, node]));
}

export function getAbsolutePosition(
  nodes: BreakoutNode[],
  nodeOrId: BreakoutNode | string,
): { x: number; y: number } {
  const map = nodeMap(nodes);
  let node = typeof nodeOrId === 'string' ? map.get(nodeOrId) : nodeOrId;
  let x = 0;
  let y = 0;
  const guard = new Set<string>();
  while (node) {
    x += node.position.x;
    y += node.position.y;
    if (!node.parentId || guard.has(node.parentId)) break;
    guard.add(node.parentId);
    node = map.get(node.parentId);
  }
  return { x, y };
}

export function getAbsoluteRect(nodes: BreakoutNode[], node: BreakoutNode): NodeRect {
  const { x, y } = getAbsolutePosition(nodes, node);
  return { x, y, width: nodeWidth(node), height: nodeHeight(node) };
}

export function getNodesBoundsRect(
  nodes: BreakoutNode[],
  resolveNodes: BreakoutNode[] = nodes,
): NodeRect | null {
  if (nodes.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of nodes) {
    if (node.hidden) continue;
    const rect = getAbsoluteRect(resolveNodes, node);
    minX = Math.min(minX, rect.x);
    minY = Math.min(minY, rect.y);
    maxX = Math.max(maxX, rect.x + rect.width);
    maxY = Math.max(maxY, rect.y + rect.height);
  }
  if (!Number.isFinite(minX)) return null;
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

export function childMap(nodes: BreakoutNode[]): Map<string | undefined, BreakoutNode[]> {
  const map = new Map<string | undefined, BreakoutNode[]>();
  for (const node of nodes) {
    const key = node.parentId;
    const list = map.get(key) ?? [];
    list.push(node);
    map.set(key, list);
  }
  return map;
}

export function getChildren(nodes: BreakoutNode[], parentId: string | null): BreakoutNode[] {
  return nodes.filter((node) => (node.parentId ?? null) === parentId);
}

export function getDescendantIds(nodes: BreakoutNode[], id: string): Set<string> {
  const result = new Set<string>();
  const children = childMap(nodes);
  const stack = [...(children.get(id) ?? [])];
  while (stack.length > 0) {
    const node = stack.pop()!;
    if (result.has(node.id)) continue;
    result.add(node.id);
    stack.push(...(children.get(node.id) ?? []));
  }
  return result;
}

export function getDescendantNodes(nodes: BreakoutNode[], id: string): BreakoutNode[] {
  const ids = getDescendantIds(nodes, id);
  return nodes.filter((node) => ids.has(node.id));
}

export function getAncestorIds(nodes: BreakoutNode[], id: string): string[] {
  const map = nodeMap(nodes);
  const chain: string[] = [];
  let current = map.get(id);
  const guard = new Set<string>();
  while (current?.parentId && !guard.has(current.parentId)) {
    chain.unshift(current.parentId);
    guard.add(current.parentId);
    current = map.get(current.parentId);
  }
  return chain;
}

export function getNodePath(nodes: BreakoutNode[], id: string): BreakoutNode[] {
  const map = nodeMap(nodes);
  const path: BreakoutNode[] = [];
  let current = map.get(id);
  const guard = new Set<string>();
  while (current && !guard.has(current.id)) {
    path.unshift(current);
    guard.add(current.id);
    current = current.parentId ? map.get(current.parentId) : undefined;
  }
  return path;
}

export function isNodeInScope(nodes: BreakoutNode[], nodeId: string, scopeId: string | null): boolean {
  if (!scopeId) return true;
  if (nodeId === scopeId) return true;
  return getAncestorIds(nodes, nodeId).includes(scopeId);
}

export function getScopeIds(nodes: BreakoutNode[], scopeId: string | null): Set<string> {
  if (!scopeId) return new Set(nodes.map((node) => node.id));
  return new Set([scopeId, ...getDescendantIds(nodes, scopeId)]);
}

export function orderNodesParentFirst(nodes: BreakoutNode[]): BreakoutNode[] {
  const map = nodeMap(nodes);
  const depthCache = new Map<string, number>();
  const depthOf = (node: BreakoutNode): number => {
    const cached = depthCache.get(node.id);
    if (cached !== undefined) return cached;
    let depth = 0;
    let current = node;
    const guard = new Set<string>();
    while (current.parentId && map.has(current.parentId) && !guard.has(current.parentId)) {
      guard.add(current.id);
      depth += 1;
      current = map.get(current.parentId)!;
    }
    depthCache.set(node.id, depth);
    return depth;
  };
  return nodes
    .map((node, index) => ({ node, index, depth: depthOf(node) }))
    .sort((a, b) => a.depth - b.depth || a.index - b.index)
    .map((item) => item.node);
}

export function createKeyValueEntry(key = '', value = ''): KeyValueEntry {
  return { id: uid('kv'), key, value };
}

export function kvToRecord(entries: KeyValueEntry[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const entry of entries) {
    if (entry.key.trim()) result[entry.key.trim()] = entry.value;
  }
  return result;
}

export function getNodeById(nodes: BreakoutNode[], id: string): BreakoutNode | undefined {
  return nodes.find((node) => node.id === id);
}

export function findPort(node: BreakoutNode | undefined, handleId: string | null | undefined): Port | undefined {
  if (!node) return undefined;
  if (!handleId) return undefined;
  return node.data.ports.find((port) => port.id === handleId);
}

export function firstPort(node: BreakoutNode | undefined, direction: PortDirection): Port | undefined {
  return node?.data.ports.find((port) => port.direction === direction);
}

export function defaultEdgeData(style: ConnectionStyle, overrides: Partial<BreakoutEdgeData> = {}): BreakoutEdgeData {
  return {
    label: '',
    description: '',
    protocol: 'HTTPS',
    relationship: 'depends on',
    style,
    color: '#7aa7ff',
    strokeWidth: 1.75,
    dashed: false,
    animated: false,
    showArrow: true,
    ...overrides,
  };
}

export function edgeMarker(color: string, showArrow: boolean): EdgeMarkerType {
  if (!showArrow) return '';
  return {
    type: MarkerType.ArrowClosed,
    color,
    width: 18,
    height: 18,
  };
}

export interface NormalizedConnection {
  source: string;
  target: string;
  sourceHandle: string;
  targetHandle: string;
  sourcePort: Port;
  targetPort: Port;
}

export function normalizeConnection(
  nodes: BreakoutNode[],
  connection: Pick<Connection, 'source' | 'target' | 'sourceHandle' | 'targetHandle'>,
): NormalizedConnection | null {
  const sourceNode = getNodeById(nodes, connection.source);
  const targetNode = getNodeById(nodes, connection.target);
  if (!sourceNode || !targetNode || sourceNode.id === targetNode.id) return null;

  const sourcePort = findPort(sourceNode, connection.sourceHandle) ?? firstPort(sourceNode, 'out');
  const targetPort = findPort(targetNode, connection.targetHandle) ?? firstPort(targetNode, 'in');
  if (!sourcePort || !targetPort) return null;

  if (sourcePort.direction === 'out' && targetPort.direction === 'in') {
    return {
      source: sourceNode.id,
      target: targetNode.id,
      sourceHandle: sourcePort.id,
      targetHandle: targetPort.id,
      sourcePort,
      targetPort,
    };
  }

  if (sourcePort.direction === 'in' && targetPort.direction === 'out') {
    return {
      source: targetNode.id,
      target: sourceNode.id,
      sourceHandle: targetPort.id,
      targetHandle: sourcePort.id,
      sourcePort: targetPort,
      targetPort: sourcePort,
    };
  }

  return null;
}

export function makeEdge(
  connection: NormalizedConnection,
  style: ConnectionStyle,
  overrides: Partial<BreakoutEdgeData> = {},
): BreakoutEdge {
  const data = defaultEdgeData(style, overrides);
  return {
    id: uid('edge'),
    type: 'breakout',
    source: connection.source,
    target: connection.target,
    sourceHandle: connection.sourceHandle,
    targetHandle: connection.targetHandle,
    data,
    markerEnd: edgeMarker(data.color, data.showArrow),
  };
}

export function withEdgeMarker(edge: BreakoutEdge): BreakoutEdge {
  return {
    ...edge,
    markerEnd: edgeMarker(edge.data?.color ?? '#7aa7ff', edge.data?.showArrow ?? true),
  };
}

export function collectSelectedSubtreeIds(nodes: BreakoutNode[], selectedIds: string[]): Set<string> {
  const result = new Set<string>();
  for (const id of selectedIds) {
    result.add(id);
    for (const child of getDescendantIds(nodes, id)) result.add(child);
  }
  return result;
}

export interface PortCoordinate {
  x: number;
  y: number;
  side: PortSide;
}

/**
 * Relative coordinates for each port on a node card. Shared by the on-canvas
 * node (for handle placement) and the SVG exporter so both stay aligned.
 */
export function getPortCoordinates(
  ports: Port[],
  width: number,
  height: number,
  isSubsystem: boolean,
): Map<string, PortCoordinate> {
  const result = new Map<string, PortCoordinate>();
  const groups: Record<PortSide, Port[]> = { left: [], right: [], top: [], bottom: [] };
  for (const port of ports) groups[port.side].push(port);

  const topInset = isSubsystem ? 88 : 66;
  const bottomInset = 26;
  for (const side of ['left', 'right'] as const) {
    const list = groups[side];
    const span = Math.max(30, height - topInset - bottomInset);
    list.forEach((port, index) => {
      const y = topInset + (span * (index + 1)) / (list.length + 1);
      result.set(port.id, { x: side === 'left' ? 0 : width, y, side });
    });
  }
  for (const side of ['top', 'bottom'] as const) {
    const list = groups[side];
    list.forEach((port, index) => {
      const x = (width * (index + 1)) / (list.length + 1);
      const y = side === 'top' ? 0 : height;
      result.set(port.id, { x, y, side });
    });
  }
  return result;
}

export function connectablePortCounts(node: BreakoutNode): { inputs: number; outputs: number } {
  let inputs = 0;
  let outputs = 0;
  for (const port of node.data.ports) {
    if (port.direction === 'in') inputs += 1;
    else outputs += 1;
  }
  return { inputs, outputs };
}

export function sanitizeLabel(label: string, fallback = 'Untitled'): string {
  const trimmed = label.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 80) : fallback;
}

export function cloneGraphNodes(nodes: BreakoutNode[], edges: BreakoutEdge[], selectedIds: string[]) {
  const subtree = collectSelectedSubtreeIds(nodes, selectedIds);
  const originalById = new Map(nodes.map((node) => [node.id, node]));
  const idMap = new Map<string, string>();
  for (const id of subtree) idMap.set(id, uid('node'));

  const newNodes: BreakoutNode[] = [];
  for (const node of nodes) {
    if (!subtree.has(node.id)) continue;
    const copy: BreakoutNode = structuredClone(node);
    const newId = idMap.get(node.id)!;
    copy.id = newId;
    copy.selected = false;
    copy.dragging = false;
    if (copy.parentId && idMap.has(copy.parentId)) {
      copy.parentId = idMap.get(copy.parentId);
    } else {
      // The parent stays behind: offset the copy so it does not overlap the original.
      copy.position = { x: copy.position.x + 36, y: copy.position.y + 36 };
      if (!copy.parentId) {
        delete copy.extent;
      }
      if (copy.parentId && !idMap.has(copy.parentId) && !originalById.has(copy.parentId)) {
        delete copy.parentId;
      }
    }
    newNodes.push(copy);
  }

  const newEdges: BreakoutEdge[] = [];
  for (const edge of edges) {
    if (!subtree.has(edge.source) || !subtree.has(edge.target)) continue;
    const copy = structuredClone(edge);
    copy.id = uid('edge');
    copy.selected = false;
    copy.source = idMap.get(edge.source)!;
    copy.target = idMap.get(edge.target)!;
    newEdges.push(copy);
  }

  return { nodes: newNodes, edges: newEdges, idMap };
}
