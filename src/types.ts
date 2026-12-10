import type { Edge, Node, Viewport } from '@xyflow/react';

export type ComponentKind =
  | 'server'
  | 'database'
  | 'api'
  | 'service'
  | 'cache'
  | 'queue'
  | 'storage'
  | 'network'
  | 'security'
  | 'hardware'
  | 'client'
  | 'cloud'
  | 'subsystem'
  | 'custom';

export type PortDirection = 'in' | 'out';
export type PortSide = 'left' | 'right' | 'top' | 'bottom';
export type ConnectionStyle = 'straight' | 'curved' | 'orthogonal';

export interface Port {
  id: string;
  name: string;
  direction: PortDirection;
  side: PortSide;
}

export interface KeyValueEntry {
  id: string;
  key: string;
  value: string;
}

export interface BreakoutNodeData extends Record<string, unknown> {
  label: string;
  description: string;
  kind: ComponentKind;
  icon: string;
  color: string;
  ports: Port[];
  metadata: KeyValueEntry[];
  custom: KeyValueEntry[];
  isSubsystem: boolean;
  templateId?: string;
  category?: string;
}

export type BreakoutNode = Node<BreakoutNodeData, 'breakout'>;

export interface BreakoutEdgeData extends Record<string, unknown> {
  label: string;
  description: string;
  protocol: string;
  relationship: string;
  style: ConnectionStyle;
  color: string;
  strokeWidth: number;
  dashed: boolean;
  animated: boolean;
  showArrow: boolean;
  /** Render-only flag used while a subsystem scope is focused. */
  scopeDimmed?: boolean;
}

export type BreakoutEdge = Edge<BreakoutEdgeData, 'breakout'>;

export interface Diagram {
  id: string;
  name: string;
  description: string;
  nodes: BreakoutNode[];
  edges: BreakoutEdge[];
  viewport: Viewport | null;
  createdAt: number;
  updatedAt: number;
}

export interface NodeTemplatePort {
  name: string;
  direction: PortDirection;
  side: PortSide;
}

export interface NodeTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  kind: ComponentKind;
  icon: string;
  color: string;
  ports: NodeTemplatePort[];
  createdAt: number;
  updatedAt: number;
}

export interface Project {
  schemaVersion: 1;
  id: string;
  name: string;
  description: string;
  diagrams: Diagram[];
  templates: NodeTemplate[];
  createdAt: number;
  updatedAt: number;
}

export interface ProjectMeta {
  id: string;
  name: string;
  description: string;
  updatedAt: number;
  createdAt: number;
  diagramCount: number;
}

export interface GraphSnapshot {
  nodes: BreakoutNode[];
  edges: BreakoutEdge[];
}

export interface UIState {
  libraryOpen: boolean;
  propertiesOpen: boolean;
  gridVisible: boolean;
  snapToGrid: boolean;
  minimapVisible: boolean;
  defaultConnectionStyle: ConnectionStyle;
}

export type SaveStatus = 'saved' | 'saving' | 'error';

export interface Toast {
  id: string;
  title: string;
  message?: string;
  tone: 'default' | 'success' | 'error';
}

export type DialogRequest =
  | { kind: 'project-create' }
  | { kind: 'project-rename'; projectId: string }
  | { kind: 'project-delete'; projectId: string }
  | { kind: 'project-import-error'; message: string }
  | { kind: 'diagram-create' }
  | { kind: 'diagram-rename'; diagramId: string }
  | { kind: 'diagram-duplicate'; diagramId: string }
  | { kind: 'diagram-delete'; diagramId: string }
  | { kind: 'template-create'; initial?: Partial<NodeTemplate> }
  | { kind: 'template-edit'; templateId: string }
  | { kind: 'template-delete'; templateId: string }
  | { kind: 'shortcuts' }
  | { kind: 'confirm'; title: string; message: string; confirmLabel: string; danger?: boolean; onConfirm: () => void };

export const SCHEMA_VERSION = 1;
