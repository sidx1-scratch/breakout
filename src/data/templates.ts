import type { ComponentKind, NodeTemplatePort, PortDirection, PortSide } from '../types';
import { NODE_KINDS } from '../constants';

export interface BuiltinTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  kind: ComponentKind;
  icon: string;
  color: string;
  ports: NodeTemplatePort[];
}

export const TEMPLATE_CATEGORIES = [
  'Structure',
  'Compute',
  'Data',
  'Integration',
  'Networking',
  'Security',
  'Clients',
  'Hardware',
  'Other',
] as const;

const port = (name: string, direction: PortDirection, side: PortSide): NodeTemplatePort => ({
  name,
  direction,
  side,
});

const inOut = (inName = 'In', outName = 'Out', inSide: PortSide = 'left', outSide: PortSide = 'right') => [
  port(inName, 'in', inSide),
  port(outName, 'out', outSide),
];

const make = (
  id: string,
  name: string,
  category: string,
  kind: ComponentKind,
  description: string,
  ports: NodeTemplatePort[],
  icon?: string,
  color?: string,
): BuiltinTemplate => ({
  id,
  name,
  category,
  kind,
  description,
  icon: icon ?? NODE_KINDS[kind].icon,
  color: color ?? NODE_KINDS[kind].color,
  ports,
});

export const BUILTIN_TEMPLATES: BuiltinTemplate[] = [
  // Structure
  make(
    'builtin-subsystem',
    'Subsystem',
    'Structure',
    'subsystem',
    'A named system boundary that contains its own canvas of components.',
    [],
    'Boxes',
    '#7aa7ff',
  ),
  make(
    'builtin-custom',
    'Custom component',
    'Structure',
    'custom',
    'A blank component for when none of the presets fit.',
    inOut(),
    'Box',
  ),

  // Compute
  make(
    'builtin-server',
    'Server',
    'Compute',
    'server',
    'A physical or virtual machine running your workloads.',
    inOut('Ingress', 'Egress'),
  ),
  make(
    'builtin-vm',
    'Virtual machine',
    'Compute',
    'server',
    'An isolated compute instance running in a hypervisor.',
    inOut('Management', 'Traffic'),
    'Container',
  ),
  make(
    'builtin-container',
    'Container',
    'Compute',
    'server',
    'A containerized workload scheduled on a cluster.',
    inOut('Requests', 'Traffic'),
    'Container',
  ),
  make(
    'builtin-function',
    'Serverless function',
    'Compute',
    'service',
    'An event-driven function that scales on demand.',
    inOut('Events', 'Results'),
    'Zap',
    '#f5c65b',
  ),
  make(
    'builtin-worker',
    'Background worker',
    'Compute',
    'service',
    'A process that consumes jobs and performs async work.',
    [port('Jobs', 'in', 'left'), port('Events', 'out', 'right')],
    'Workflow',
    '#60a5fa',
  ),

  // Data
  make(
    'builtin-postgres',
    'PostgreSQL',
    'Data',
    'database',
    'A relational database with structured tables and strong consistency.',
    inOut('Queries', 'Results'),
    'Database',
  ),
  make(
    'builtin-nosql',
    'Document store',
    'Data',
    'database',
    'A schema-flexible document database for evolving data.',
    inOut('Read / write', 'Documents'),
    'Database',
    '#8b7cff',
  ),
  make(
    'builtin-cache',
    'Cache',
    'Data',
    'cache',
    'An in-memory cache for low-latency reads.',
    inOut('Lookups', 'Hits'),
    'Zap',
    '#fbbf24',
  ),
  make(
    'builtin-object-storage',
    'Object storage',
    'Data',
    'storage',
    'Durable object storage for files, media, and backups.',
    inOut('Uploads', 'Downloads'),
    'HardDrive',
  ),
  make(
    'builtin-warehouse',
    'Data warehouse',
    'Data',
    'database',
    'Analytical storage optimized for large scans and aggregation.',
    inOut('Load', 'Query'),
    'BarChart3',
    '#a78bfa',
  ),
  make(
    'builtin-search',
    'Search index',
    'Data',
    'database',
    'A full-text search index for fast querying.',
    inOut('Index', 'Search'),
    'ScanLine',
    '#c084fc',
  ),

  // Integration
  make(
    'builtin-api',
    'API service',
    'Integration',
    'api',
    'A public or internal API surface consumed by other systems.',
    inOut('Requests', 'Responses'),
    'Webhook',
    '#34d399',
  ),
  make(
    'builtin-gateway',
    'API gateway',
    'Integration',
    'api',
    'A single entry point routing traffic to upstream services.',
    inOut('Requests', 'Upstream'),
    'Route',
    '#34d399',
  ),
  make(
    'builtin-microservice',
    'Microservice',
    'Integration',
    'service',
    'A focused service with its own business capability.',
    inOut('Ingress', 'Calls'),
    'Component',
    '#60a5fa',
  ),
  make(
    'builtin-queue',
    'Message queue',
    'Integration',
    'queue',
    'A durable queue that decouples producers and consumers.',
    inOut('Publish', 'Consume'),
    'Inbox',
    '#fb923c',
  ),
  make(
    'builtin-event-stream',
    'Event stream',
    'Integration',
    'queue',
    'An append-only event log for real-time data pipelines.',
    inOut('Produce', 'Subscribe'),
    'Activity',
    '#ff9f6b',
  ),
  make(
    'builtin-webhook',
    'Webhook',
    'Integration',
    'api',
    'An outbound HTTP callback that notifies another system.',
    inOut('Subscribe', 'Deliver'),
    'Webhook',
    '#4ade80',
  ),

  // Networking
  make(
    'builtin-load-balancer',
    'Load balancer',
    'Networking',
    'network',
    'Distributes incoming traffic across healthy targets.',
    inOut('Ingress', 'Backends'),
    'GitFork',
    '#38bdf8',
  ),
  make(
    'builtin-cdn',
    'CDN',
    'Networking',
    'network',
    'A globally distributed edge cache for static content.',
    inOut('Requests', 'Origin'),
    'Globe',
    '#22d3ee',
  ),
  make(
    'builtin-dns',
    'DNS',
    'Networking',
    'network',
    'Resolves names to addresses and service endpoints.',
    inOut('Lookups', 'Answers'),
    'Radar',
    '#7dd3fc',
  ),
  make(
    'builtin-firewall',
    'Firewall',
    'Networking',
    'security',
    'Filters and inspects traffic at a network boundary.',
    inOut('Traffic', 'Allowed'),
    'Shield',
    '#f472b6',
  ),
  make(
    'builtin-router',
    'Router / switch',
    'Networking',
    'network',
    'Routes packets between networks or subnets.',
    inOut('Uplink', 'Downlink'),
    'Router',
    '#38bdf8',
  ),
  make(
    'builtin-vpn',
    'VPN gateway',
    'Networking',
    'security',
    'Provides a private, encrypted path between networks.',
    inOut('Private', 'Tunnel'),
    'Lock',
    '#f472b6',
  ),

  // Security
  make(
    'builtin-auth',
    'Auth service',
    'Security',
    'security',
    'Authenticates users and issues access tokens.',
    inOut('Credentials', 'Tokens'),
    'Fingerprint',
    '#f472b6',
  ),
  make(
    'builtin-vault',
    'Secrets vault',
    'Security',
    'security',
    'Stores and brokers access to secrets and keys.',
    inOut('Requests', 'Secrets'),
    'KeyRound',
    '#f472b6',
  ),
  make(
    'builtin-identity',
    'Identity provider',
    'Security',
    'security',
    'Federates identity and authorization across systems.',
    inOut('Assertions', 'Identity'),
    'Users',
    '#f472b6',
  ),

  // Clients
  make(
    'builtin-web-app',
    'Web app',
    'Clients',
    'client',
    'A browser-based application used by people.',
    inOut('Responses', 'Requests', 'left', 'right'),
    'Monitor',
    '#c084fc',
  ),
  make(
    'builtin-mobile',
    'Mobile app',
    'Clients',
    'client',
    'A native or cross-platform app running on mobile devices.',
    inOut('Responses', 'Requests', 'left', 'right'),
    'Smartphone',
    '#c084fc',
  ),
  make(
    'builtin-admin',
    'Admin console',
    'Clients',
    'client',
    'An internal interface for operators and administrators.',
    inOut('Responses', 'Requests', 'left', 'right'),
    'Terminal',
    '#b794f4',
  ),
  make(
    'builtin-user',
    'End user',
    'Clients',
    'client',
    'A person interacting with the system.',
    [port('Sessions', 'out', 'right')],
    'Users',
    '#d8b4fe',
  ),

  // Hardware
  make(
    'builtin-edge',
    'Edge device',
    'Hardware',
    'hardware',
    'A physical device at the edge of the network.',
    inOut('Uplink', 'Telemetry'),
    'Cpu',
    '#94a3b8',
  ),
  make(
    'builtin-iot',
    'IoT sensor',
    'Hardware',
    'hardware',
    'A sensor streaming measurements into the platform.',
    [port('Readings', 'out', 'right')],
    'Radio',
    '#94a3b8',
  ),
  make(
    'builtin-gpu',
    'GPU node',
    'Hardware',
    'hardware',
    'A high-throughput compute node with GPU acceleration.',
    inOut('Jobs', 'Results'),
    'CircuitBoard',
    '#a3b3c7',
  ),
  make(
    'builtin-camera',
    'Camera',
    'Hardware',
    'hardware',
    'A video source feeding a streaming pipeline.',
    [port('Stream', 'out', 'right')],
    'Cctv',
    '#a3b3c7',
  ),
  make(
    'builtin-kiosk',
    'Kiosk',
    'Hardware',
    'hardware',
    'A fixed-purpose terminal in a physical location.',
    inOut('Responses', 'Requests'),
    'Printer',
    '#b0bec5',
  ),

  // Other
  make(
    'builtin-external',
    'External system',
    'Other',
    'custom',
    'A third-party or out-of-scope system your platform talks to.',
    inOut('Requests', 'Responses'),
    'Globe',
    '#9ca3af',
  ),
  make(
    'builtin-research',
    'Service dependency',
    'Other',
    'service',
    'A dependency that supports the system without owning data.',
    inOut('Calls', 'Signals'),
    'Share2',
    '#9ca3af',
  ),
];

export const BUILTIN_BY_ID = new Map(BUILTIN_TEMPLATES.map((template) => [template.id, template]));

export function searchTemplates(templates: BuiltinTemplate[], query: string): BuiltinTemplate[] {
  const q = query.trim().toLowerCase();
  if (!q) return templates;
  return templates.filter((template) =>
    [template.name, template.category, template.description, template.kind, ...template.ports.map((p) => p.name)]
      .join(' ')
      .toLowerCase()
      .includes(q),
  );
}
