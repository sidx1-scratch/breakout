import type { ComponentKind, ConnectionStyle, PortDirection, PortSide } from './types';

export interface KindMeta {
  label: string;
  shortLabel: string;
  icon: string;
  color: string;
  blurb: string;
}

export const NODE_KINDS: Record<ComponentKind, KindMeta> = {
  server: {
    label: 'Server',
    shortLabel: 'Compute',
    icon: 'Server',
    color: '#6ea8fe',
    blurb: 'A compute instance or machine running workloads.',
  },
  database: {
    label: 'Database',
    shortLabel: 'Data',
    icon: 'Database',
    color: '#a78bfa',
    blurb: 'Structured data stored in a database engine.',
  },
  api: {
    label: 'API',
    shortLabel: 'Interface',
    icon: 'Webhook',
    color: '#34d399',
    blurb: 'A programmable interface exposed to other systems.',
  },
  service: {
    label: 'Service',
    shortLabel: 'Service',
    icon: 'Component',
    color: '#60a5fa',
    blurb: 'A logical service, application, or worker.',
  },
  cache: {
    label: 'Cache',
    shortLabel: 'Data',
    icon: 'Zap',
    color: '#fbbf24',
    blurb: 'Fast, ephemeral data near the consumer.',
  },
  queue: {
    label: 'Queue',
    shortLabel: 'Messaging',
    icon: 'Inbox',
    color: '#fb923c',
    blurb: 'Asynchronous messages buffered between systems.',
  },
  storage: {
    label: 'Storage',
    shortLabel: 'Data',
    icon: 'HardDrive',
    color: '#22d3ee',
    blurb: 'Object, block, or file storage.',
  },
  network: {
    label: 'Network',
    shortLabel: 'Network',
    icon: 'Network',
    color: '#38bdf8',
    blurb: 'A network device or connectivity layer.',
  },
  security: {
    label: 'Security',
    shortLabel: 'Security',
    icon: 'ShieldCheck',
    color: '#f472b6',
    blurb: 'Authentication, authorization, or a security boundary.',
  },
  hardware: {
    label: 'Hardware',
    shortLabel: 'Hardware',
    icon: 'Cpu',
    color: '#94a3b8',
    blurb: 'A physical device, sensor, or IoT endpoint.',
  },
  client: {
    label: 'Client',
    shortLabel: 'Client',
    icon: 'Monitor',
    color: '#c084fc',
    blurb: 'A person-facing app or interface.',
  },
  cloud: {
    label: 'Cloud',
    shortLabel: 'Platform',
    icon: 'Cloud',
    color: '#7dd3fc',
    blurb: 'A managed cloud platform or provider.',
  },
  subsystem: {
    label: 'Subsystem',
    shortLabel: 'System',
    icon: 'Boxes',
    color: '#7aa7ff',
    blurb: 'A system boundary that contains other components.',
  },
  custom: {
    label: 'Component',
    shortLabel: 'Custom',
    icon: 'Box',
    color: '#9ca3af',
    blurb: 'A custom component for anything else.',
  },
};

export const KIND_ORDER: ComponentKind[] = [
  'server',
  'service',
  'api',
  'database',
  'cache',
  'queue',
  'storage',
  'network',
  'security',
  'hardware',
  'client',
  'cloud',
  'custom',
];

export const NODE_COLORS = [
  '#6ea8fe',
  '#8b7cff',
  '#c084fc',
  '#f472b6',
  '#ff7a90',
  '#ff9f6b',
  '#f5c65b',
  '#4ade80',
  '#34d399',
  '#22d3ee',
  '#38bdf8',
  '#a3b3c7',
];

export const EDGE_COLORS = [
  '#7aa7ff',
  '#9d8cff',
  '#d08cff',
  '#f472b6',
  '#ff8b9b',
  '#ffae7a',
  '#f5c65b',
  '#5ee2a8',
  '#3dd9c2',
  '#5ed7f2',
  '#8b9bb0',
];

export const EDGE_STYLES: { value: ConnectionStyle; label: string }[] = [
  { value: 'straight', label: 'Straight' },
  { value: 'curved', label: 'Curved' },
  { value: 'orthogonal', label: 'Orthogonal' },
];

export const PORT_SIDES: { value: PortSide; label: string; short: string }[] = [
  { value: 'left', label: 'Left edge', short: 'L' },
  { value: 'right', label: 'Right edge', short: 'R' },
  { value: 'top', label: 'Top edge', short: 'T' },
  { value: 'bottom', label: 'Bottom edge', short: 'B' },
];

export const PORT_DIRECTIONS: { value: PortDirection; label: string }[] = [
  { value: 'in', label: 'Input' },
  { value: 'out', label: 'Output' },
];

export const PROTOCOLS = [
  'HTTP',
  'HTTPS',
  'TCP',
  'UDP',
  'REST',
  'GraphQL',
  'gRPC',
  'SQL',
  'AMQP',
  'Kafka',
  'Redis',
  'WebSocket',
  'SSH',
  'DNS',
  'SMTP',
  'S3',
];

export const RELATIONSHIPS = [
  'depends on',
  'data flow',
  'request / response',
  'publishes to',
  'subscribes to',
  'reads from',
  'writes to',
  'authenticates',
  'routes to',
  'replicates to',
  'backup to',
  'monitors',
];

export const GRID_SIZE = 16;
export const MIN_ZOOM = 0.12;
export const MAX_ZOOM = 2.5;

export const DEFAULT_EDGE_COLOR = '#7aa7ff';
export const DEFAULT_NODE_COLOR = '#6ea8fe';
export const CANVAS_BACKGROUND = '#0a0f15';
