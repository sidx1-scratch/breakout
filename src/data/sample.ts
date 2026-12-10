import type {
  BreakoutEdge,
  BreakoutNode,
  BreakoutNodeData,
  ComponentKind,
  Diagram,
  NodeTemplate,
  Port,
  PortDirection,
  PortSide,
  Project,
} from '../types';
import { NODE_KINDS } from '../constants';
import { edgeMarker, makePort, orderNodesParentFirst } from '../lib/graph';
import { uid } from '../lib/id';

interface SampleNodeOptions {
  id: string;
  label: string;
  kind: ComponentKind;
  x: number;
  y: number;
  width?: number;
  height?: number;
  description?: string;
  parentId?: string;
  ports: [string, PortDirection, PortSide][];
  metadata?: Record<string, string>;
  color?: string;
  icon?: string;
  isSubsystem?: boolean;
}

function sampleNode(options: SampleNodeOptions): BreakoutNode {
  const meta = NODE_KINDS[options.kind];
  const data: BreakoutNodeData = {
    label: options.label,
    description: options.description ?? meta.blurb,
    kind: options.kind,
    icon: options.icon ?? meta.icon,
    color: options.color ?? meta.color,
    ports: options.ports.map(([name, direction, side]) => makePort(name, direction, side)),
    metadata: Object.entries(options.metadata ?? {}).map(([key, value]) => ({
      id: uid('kv'),
      key,
      value,
    })),
    custom: [],
    isSubsystem: Boolean(options.isSubsystem),
  };
  const node: BreakoutNode = {
    id: options.id,
    type: 'breakout',
    position: { x: options.x, y: options.y },
    width: options.width ?? 220,
    data,
  };
  if (options.height) node.height = options.height;
  if (options.parentId) {
    node.parentId = options.parentId;
    node.extent = 'parent';
  }
  return node;
}

function systemNode(options: {
  id: string;
  label: string;
  description: string;
  x: number;
  y: number;
  width: number;
  height: number;
}): BreakoutNode {
  return {
    id: options.id,
    type: 'breakout',
    position: { x: options.x, y: options.y },
    width: options.width,
    height: options.height,
    data: {
      label: options.label,
      description: options.description,
      kind: 'subsystem',
      icon: 'Boxes',
      color: '#7aa7ff',
      ports: [],
      metadata: [],
      custom: [],
      isSubsystem: true,
      category: 'Structure',
    },
    zIndex: 0,
  };
}

function findPort(node: BreakoutNode, name: string): Port {
  const port = node.data.ports.find((candidate) => candidate.name === name);
  if (!port) throw new Error(`Sample port ${name} not found on ${node.id}`);
  return port;
}

function sampleEdge(
  id: string,
  source: BreakoutNode,
  sourcePortName: string,
  target: BreakoutNode,
  targetPortName: string,
  options: {
    label?: string;
    description?: string;
    protocol?: string;
    relationship?: string;
    style?: 'straight' | 'curved' | 'orthogonal';
    color?: string;
    dashed?: boolean;
    animated?: boolean;
    strokeWidth?: number;
  } = {},
): BreakoutEdge {
  const sourcePort = findPort(source, sourcePortName);
  const targetPort = findPort(target, targetPortName);
  const color = options.color ?? '#7aa7ff';
  return {
    id,
    type: 'breakout',
    source: source.id,
    target: target.id,
    sourceHandle: sourcePort.id,
    targetHandle: targetPort.id,
    markerEnd: edgeMarker(color, true),
    data: {
      label: options.label ?? '',
      description: options.description ?? '',
      protocol: options.protocol ?? 'HTTPS',
      relationship: options.relationship ?? 'depends on',
      style: options.style ?? 'curved',
      color,
      strokeWidth: options.strokeWidth ?? 1.75,
      dashed: options.dashed ?? false,
      animated: options.animated ?? false,
      showArrow: true,
    },
  };
}

function createSampleTemplates(): NodeTemplate[] {
  const now = Date.now();
  return [
    {
      id: 'tpl_kafka_broker',
      name: 'Kafka broker',
      description: 'A partitioned, replicated event log for high-throughput streams.',
      category: 'Streaming',
      kind: 'queue',
      icon: 'Activity',
      color: '#ff9f6b',
      ports: [
        { name: 'Produce', direction: 'in', side: 'left' },
        { name: 'Consume', direction: 'out', side: 'right' },
        { name: 'Replication', direction: 'out', side: 'top' },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tpl_observability',
      name: 'Observability stack',
      description: 'Metrics, traces, and logs with alert routing.',
      category: 'Operations',
      kind: 'custom',
      icon: 'Gauge',
      color: '#a3b3c7',
      ports: [
        { name: 'Telemetry', direction: 'in', side: 'left' },
        { name: 'Alerts', direction: 'out', side: 'right' },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createSampleProject(): Project {
  const now = Date.now();

  const checkoutSystem = systemNode({
    id: 'sys_checkout',
    label: 'Checkout System',
    description: 'Cart, checkout, and payment processing. Owns order state.',
    x: 580,
    y: 70,
    width: 580,
    height: 430,
  });

  const checkoutService = sampleNode({
    id: 'node_checkout',
    label: 'Checkout Service',
    kind: 'service',
    x: 28,
    y: 84,
    width: 220,
    parentId: checkoutSystem.id,
    description: 'Orchestrates carts, pricing, and order placement.',
    ports: [
      ['API', 'in', 'left'],
      ['Events', 'out', 'right'],
    ],
    metadata: { Owner: 'Checkout team', Runtime: 'Node 22', Tier: 'critical' },
  });

  const paymentWorker = sampleNode({
    id: 'node_payment',
    label: 'Payment Worker',
    kind: 'service',
    x: 332,
    y: 84,
    width: 220,
    parentId: checkoutSystem.id,
    description: 'Captures payments and emits settlement events.',
    ports: [
      ['Jobs', 'in', 'left'],
      ['Settled', 'out', 'right'],
    ],
    metadata: { Owner: 'Money movement', Language: 'Go' },
    color: '#34d399',
  });

  const ordersDb = sampleNode({
    id: 'node_orders_db',
    label: 'Orders Database',
    kind: 'database',
    x: 180,
    y: 258,
    width: 220,
    parentId: checkoutSystem.id,
    description: 'System of record for orders and line items.',
    ports: [
      ['SQL', 'in', 'left'],
      ['CDC', 'out', 'right'],
    ],
    metadata: { Engine: 'PostgreSQL 16', Backup: 'continuous', Region: 'eu-west-1' },
  });

  const dataPlatform = systemNode({
    id: 'sys_data',
    label: 'Data Platform',
    description: 'Analytics and reporting assets fed by the operational systems.',
    x: 580,
    y: 550,
    width: 580,
    height: 260,
  });

  const warehouse = sampleNode({
    id: 'node_warehouse',
    label: 'Data Warehouse',
    kind: 'database',
    x: 28,
    y: 82,
    width: 220,
    parentId: dataPlatform.id,
    description: 'Columnar warehouse for reporting and analysis.',
    ports: [
      ['Load', 'in', 'left'],
      ['Query', 'out', 'right'],
    ],
    metadata: { Engine: 'Snowflake', Latency: 'sub-minute' },
  });

  const analyticsApi = sampleNode({
    id: 'node_analytics',
    label: 'Analytics API',
    kind: 'api',
    x: 332,
    y: 82,
    width: 220,
    parentId: dataPlatform.id,
    description: 'Serves curated metrics to internal dashboards.',
    ports: [
      ['SQL', 'in', 'left'],
      ['Dashboards', 'out', 'right'],
    ],
    metadata: { Owner: 'Data platform' },
  });

  const web = sampleNode({
    id: 'node_web',
    label: 'Web Storefront',
    kind: 'client',
    x: 24,
    y: 110,
    width: 216,
    description: 'Customer-facing shopping experience.',
    ports: [
      ['Responses', 'in', 'left'],
      ['Requests', 'out', 'right'],
    ],
    metadata: { Framework: 'Next.js', Users: '~120k / day' },
  });

  const mobile = sampleNode({
    id: 'node_mobile',
    label: 'Mobile Apps',
    kind: 'client',
    x: 24,
    y: 300,
    width: 216,
    description: 'iOS and Android clients sharing the same API.',
    ports: [
      ['Responses', 'in', 'left'],
      ['Requests', 'out', 'right'],
    ],
  });

  const gateway = sampleNode({
    id: 'node_gateway',
    label: 'API Gateway',
    kind: 'api',
    x: 290,
    y: 195,
    width: 220,
    description: 'TLS termination, rate limits, and request routing.',
    ports: [
      ['HTTPS', 'in', 'left'],
      ['Routes', 'out', 'right'],
    ],
    metadata: { Product: 'Envoy', RateLimit: '2,000 rps' },
  });

  const identity = sampleNode({
    id: 'node_identity',
    label: 'Identity Provider',
    kind: 'security',
    x: 290,
    y: 20,
    width: 220,
    description: 'Federated login, SSO, and access tokens.',
    ports: [
      ['Assertions', 'in', 'left'],
      ['Tokens', 'out', 'right'],
    ],
  });

  const redis = sampleNode({
    id: 'node_redis',
    label: 'Redis Cache',
    kind: 'cache',
    x: 290,
    y: 470,
    width: 220,
    description: 'Product and session cache in front of core services.',
    ports: [
      ['Lookups', 'in', 'left'],
      ['Hits', 'out', 'right'],
    ],
    metadata: { Mode: 'cluster', TTL: '15 min' },
  });

  const notifications = sampleNode({
    id: 'node_notifications',
    label: 'Notification Queue',
    kind: 'queue',
    x: 24,
    y: 580,
    width: 216,
    description: 'Fan-out queue for email and push notifications.',
    ports: [
      ['Events', 'in', 'left'],
      ['Delivery', 'out', 'right'],
    ],
  });

  const nodes = orderNodesParentFirst([
    checkoutSystem,
    checkoutService,
    paymentWorker,
    ordersDb,
    dataPlatform,
    warehouse,
    analyticsApi,
    web,
    mobile,
    gateway,
    identity,
    redis,
    notifications,
  ]);

  const edges: BreakoutEdge[] = [
    sampleEdge('edge_web_gateway', web, 'Requests', gateway, 'HTTPS', {
      label: 'Requests',
      protocol: 'HTTPS',
      relationship: 'request / response',
      color: '#7aa7ff',
      description: 'Browser requests for catalog, cart, and checkout.',
    }),
    sampleEdge('edge_mobile_gateway', mobile, 'Requests', gateway, 'HTTPS', {
      label: 'Mobile API',
      protocol: 'HTTPS',
      relationship: 'request / response',
      color: '#9d8cff',
    }),
    sampleEdge('edge_gateway_checkout', gateway, 'Routes', checkoutService, 'API', {
      label: 'Checkout route',
      protocol: 'REST',
      relationship: 'routes to',
      color: '#5ee2a8',
      description: 'Authenticated checkout traffic is forwarded to the service.',
    }),
    sampleEdge('edge_gateway_identity', gateway, 'Routes', identity, 'Assertions', {
      label: 'Token introspect',
      protocol: 'OIDC',
      relationship: 'authenticates',
      color: '#f472b6',
      style: 'orthogonal',
    }),
    sampleEdge('edge_gateway_redis', gateway, 'Routes', redis, 'Lookups', {
      label: 'Cache',
      protocol: 'Redis',
      relationship: 'reads from',
      color: '#fbbf24',
      style: 'orthogonal',
    }),
    sampleEdge('edge_checkout_payment', checkoutService, 'Events', paymentWorker, 'Jobs', {
      label: 'Charge',
      protocol: 'REST',
      relationship: 'request / response',
      color: '#3dd9c2',
    }),
    sampleEdge('edge_checkout_orders', checkoutService, 'Events', ordersDb, 'SQL', {
      label: 'Write order',
      protocol: 'SQL',
      relationship: 'writes to',
      color: '#9d8cff',
    }),
    sampleEdge('edge_payment_orders', paymentWorker, 'Settled', ordersDb, 'SQL', {
      label: 'Settlement',
      protocol: 'SQL',
      relationship: 'writes to',
      color: '#d08cff',
      style: 'straight',
    }),
    sampleEdge('edge_checkout_notifications', checkoutService, 'Events', notifications, 'Events', {
      label: 'Order placed',
      protocol: 'AMQP',
      relationship: 'publishes to',
      color: '#ffae7a',
      style: 'orthogonal',
      description: 'Cross-subsystem hand-off to the notification pipeline.',
    }),
    sampleEdge('edge_orders_warehouse', ordersDb, 'CDC', warehouse, 'Load', {
      label: 'CDC stream',
      protocol: 'Kafka',
      relationship: 'replicates to',
      color: '#5ed7f2',
      style: 'orthogonal',
      dashed: true,
      description: 'Postgres changes are replicated into the warehouse.',
    }),
    sampleEdge('edge_warehouse_analytics', warehouse, 'Query', analyticsApi, 'SQL', {
      label: 'Metrics',
      protocol: 'SQL',
      relationship: 'data flow',
      color: '#d08cff',
    }),
  ];

  const diagram: Diagram = {
    id: 'diagram_overview',
    name: 'System Overview',
    description: 'Customer-facing commerce platform and its core data flows.',
    nodes,
    edges,
    viewport: null,
    createdAt: now,
    updatedAt: now,
  };

  return {
    schemaVersion: 1,
    id: uid('project'),
    name: 'Atlas Commerce',
    description: 'Reference architecture for a modern commerce platform.',
    diagrams: [diagram],
    templates: createSampleTemplates(),
    createdAt: now,
    updatedAt: now,
  };
}

export function createBlankProject(name: string): Project {
  const now = Date.now();
  return {
    schemaVersion: 1,
    id: uid('project'),
    name,
    description: '',
    diagrams: [
      {
        id: uid('diagram'),
        name: 'Main system',
        description: '',
        nodes: [],
        edges: [],
        viewport: null,
        createdAt: now,
        updatedAt: now,
      },
    ],
    templates: [],
    createdAt: now,
    updatedAt: now,
  };
}
