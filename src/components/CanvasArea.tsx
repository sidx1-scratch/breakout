import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useViewportStore,
  type NodeMouseHandler,
  type OnConnect,
  type OnSelectionChangeFunc,
} from '@xyflow/react';
import {
  ChevronLeft,
  ChevronRight,
  Command,
  CopyPlus,
  CornerDownRight,
  Crosshair,
  Grid2X2,
  Grid2X2X,
  Layers3,
  Map,
  Maximize2,
  Minus,
  MousePointer2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { BreakoutEdge, BreakoutNode } from '../types';
import { useAppStore } from '../store/useAppStore';
import { BreakoutNodeView } from './nodes/BreakoutNode';
import { BreakoutEdgeView } from './edges/BreakoutEdge';
import {
  getAbsoluteRect,
  getNodeById,
  getNodePath,
  getNodesBoundsRect,
  getScopeIds,
  normalizeConnection,
} from '../lib/graph';
import { registerCanvasElement, registerFlowInstance } from '../lib/flowBridge';
import { BUILTIN_BY_ID, BUILTIN_TEMPLATES } from '../data/templates';
import { TEMPLATE_DND_TYPE, type TemplateDragPayload } from '../lib/dnd';
import { getIcon } from '../lib/icons';
import { NODE_KINDS } from '../constants';
import { Button, IconButton } from './ui/Controls';

const nodeTypes = { breakout: BreakoutNodeView };
const edgeTypes = { breakout: BreakoutEdgeView };

function ZoomValueButton({ title, onFit }: { title: string; onFit: () => void }) {
  const zoomPercent = useViewportStore((state) => Math.round(state.transform[2] * 100));
  return (
    <button type="button" className="canvas-zoom-value" onClick={onFit} title={title}>
      {zoomPercent}%
    </button>
  );
}

function CanvasInner() {
  const project = useAppStore((state) => state.project);
  const diagramId = useAppStore((state) => state.diagramId);
  const nodes = useAppStore((state) => state.nodes);
  const edges = useAppStore((state) => state.edges);
  const focusId = useAppStore((state) => state.focusId);
  const selectedNodeIds = useAppStore((state) => state.selectedNodeIds);
  const selectedEdgeIds = useAppStore((state) => state.selectedEdgeIds);
  const past = useAppStore((state) => state.past);
  const future = useAppStore((state) => state.future);
  const ui = useAppStore((state) => state.ui);
  const onNodesChange = useAppStore((state) => state.onNodesChange);
  const onEdgesChange = useAppStore((state) => state.onEdgesChange);
  const onConnect = useAppStore((state) => state.onConnect);
  const syncSelection = useAppStore((state) => state.syncSelectionFromFlow);
  const beginHistory = useAppStore((state) => state.beginHistory);
  const enterScope = useAppStore((state) => state.enterScope);
  const goToScope = useAppStore((state) => state.goToScope);
  const goUpScope = useAppStore((state) => state.goUpScope);
  const clearSelection = useAppStore((state) => state.clearSelection);
  const duplicateSelection = useAppStore((state) => state.duplicateSelection);
  const deleteSelection = useAppStore((state) => state.deleteSelection);
  const groupSelection = useAppStore((state) => state.groupSelection);
  const toggleLibrary = useAppStore((state) => state.toggleLibrary);
  const toggleProperties = useAppStore((state) => state.toggleProperties);
  const setGridVisible = useAppStore((state) => state.setGridVisible);
  const setSnapToGrid = useAppStore((state) => state.setSnapToGrid);
  const setMinimapVisible = useAppStore((state) => state.setMinimapVisible);
  const addNodeFromTemplate = useAppStore((state) => state.addNodeFromTemplate);
  const setViewport = useAppStore((state) => state.setViewport);
  const revealRequest = useAppStore((state) => state.revealRequest);
  const clearReveal = useAppStore((state) => state.clearReveal);
  const openDialog = useAppStore((state) => state.openDialog);
  const undo = useAppStore((state) => state.undo);
  const redo = useAppStore((state) => state.redo);

  const shellRef = useRef<HTMLDivElement | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const { fitView, fitBounds, screenToFlowPosition, zoomIn, zoomOut } = useReactFlow<BreakoutNode, BreakoutEdge>();

  const diagram = project?.diagrams.find((entry) => entry.id === diagramId) ?? null;
  const focusNode = focusId ? getNodeById(nodes, focusId) : undefined;
  const focusPath = focusId ? getNodePath(nodes, focusId) : [];
  const scopeIds = useMemo(
    () => (focusId ? getScopeIds(nodes, focusId) : null),
    [nodes, focusId],
  );

  const displayNodes = useMemo(() => {
    if (!focusId || !scopeIds) return nodes;
    return nodes.map((node) => {
      const outside = !scopeIds.has(node.id);
      const classes = [
        node.className,
        outside ? 'scope-dimmed' : '',
        node.id === focusId ? 'scope-root' : '',
      ]
        .filter(Boolean)
        .join(' ');
      return { ...node, className: classes || undefined };
    });
  }, [nodes, focusId, scopeIds]);

  const displayEdges = useMemo(() => {
    if (!focusId || !scopeIds) return edges;
    return edges.map((edge) => {
      const touchesScope = scopeIds.has(edge.source) || scopeIds.has(edge.target);
      const classes = [edge.className, touchesScope ? '' : 'scope-dimmed'].filter(Boolean).join(' ');
      return {
        ...edge,
        className: classes || undefined,
        data: edge.data ? { ...edge.data, scopeDimmed: !touchesScope } : edge.data,
      };
    });
  }, [edges, focusId, scopeIds]);

  const focusBounds = useMemo(() => {
    if (!focusId || !scopeIds) return null;
    return getNodesBoundsRect(
      nodes.filter((node) => scopeIds.has(node.id)),
      nodes,
    );
  }, [focusId, nodes, scopeIds]);

  const lastFocusRef = useRef<string | null>(null);

  const fitDiagram = useCallback(() => {
    if (focusId && focusBounds) {
      void fitBounds(focusBounds, { padding: '7%', duration: 360 });
      return;
    }
    void fitView({ padding: '6%', duration: 360 });
  }, [fitBounds, fitView, focusBounds, focusId]);

  useEffect(() => {
    registerCanvasElement(shellRef.current);
    return () => {
      registerCanvasElement(null);
      registerFlowInstance(null);
    };
  }, []);

  useEffect(() => {
    const previous = lastFocusRef.current;
    lastFocusRef.current = focusId;
    if (!focusId) {
      if (previous) {
        const timer = window.setTimeout(() => {
          void fitView({ padding: '6%', duration: 380 });
        }, 50);
        return () => window.clearTimeout(timer);
      }
      return;
    }
    if (!focusBounds) return;
    const timer = window.setTimeout(() => {
      void fitBounds(focusBounds, { padding: '7%', duration: 420 });
    }, 60);
    return () => window.clearTimeout(timer);
    // Fit when the requested scope changes; bounds changes alone should not re-frame the camera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusId]);

  useEffect(() => {
    if (!revealRequest) return;
    const state = useAppStore.getState();
    const node = getNodeById(state.nodes, revealRequest.nodeId);
    if (node) {
      const rect = getAbsoluteRect(state.nodes, node);
      const path = getNodePath(state.nodes, node.id);
      const isInsideFocus = !state.focusId || path.some((entry) => entry.id === state.focusId);
      const revealPadding = 70;
      void fitBounds(
        {
          x: rect.x - revealPadding,
          y: rect.y - revealPadding,
          width: rect.width + revealPadding * 2,
          height: rect.height + revealPadding * 2,
        },
        { padding: '3%', duration: 460 },
      );
      if (!isInsideFocus) {
        lastFocusRef.current = null;
      }
    }
    clearReveal();
  }, [revealRequest, fitBounds, clearReveal]);

  const handleSelectionChange: OnSelectionChangeFunc<BreakoutNode, BreakoutEdge> = useCallback(
    ({ nodes: selectedNodes, edges: selectedEdges }) => {
      syncSelection(
        selectedNodes.map((node) => node.id),
        selectedEdges.map((edge) => edge.id),
      );
    },
    [syncSelection],
  );

  const handleDoubleClick: NodeMouseHandler<BreakoutNode> = useCallback(
    (_event, node) => {
      if (node.data.isSubsystem) enterScope(node.id);
    },
    [enterScope],
  );

  const isValidConnection = useCallback(
    (connection: { source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null }) =>
      Boolean(
        normalizeConnection(useAppStore.getState().nodes, {
          source: connection.source,
          target: connection.target,
          sourceHandle: connection.sourceHandle ?? null,
          targetHandle: connection.targetHandle ?? null,
        }),
      ),
    [],
  );

  const handleConnect: OnConnect = useCallback(
    (connection) => {
      onConnect({
        source: connection.source,
        target: connection.target,
        sourceHandle: connection.sourceHandle ?? null,
        targetHandle: connection.targetHandle ?? null,
      });
    },
    [onConnect],
  );

  const handleDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      setDropActive(false);
      const raw = event.dataTransfer.getData(TEMPLATE_DND_TYPE);
      if (!raw) return;
      let payload: TemplateDragPayload;
      try {
        payload = JSON.parse(raw) as TemplateDragPayload;
      } catch {
        return;
      }
      const state = useAppStore.getState();
      const template =
        payload.kind === 'custom'
          ? state.project?.templates.find((entry) => entry.id === payload.id)
          : BUILTIN_BY_ID.get(payload.id);
      if (!template) return;
      const position = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      addNodeFromTemplate(template, position);
      if (!useAppStore.getState().ui.propertiesOpen) toggleProperties();
    },
    [addNodeFromTemplate, screenToFlowPosition, toggleProperties],
  );

  const handleDragOver = useCallback((event: React.DragEvent) => {
    if (!event.dataTransfer.types.includes(TEMPLATE_DND_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setDropActive(true);
  }, []);

  const handleDragLeave = useCallback((event: React.DragEvent) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setDropActive(false);
  }, []);

  const addDefaultComponent = useCallback(() => {
    const template = BUILTIN_BY_ID.get('builtin-service') ?? BUILTIN_TEMPLATES[0];
    if (!template) return;
    const center = screenToFlowPosition({
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    });
    addNodeFromTemplate(template, center);
    if (!useAppStore.getState().ui.propertiesOpen) toggleProperties();
  }, [addNodeFromTemplate, screenToFlowPosition, toggleProperties]);

  const directChildCount = focusId
    ? nodes.filter((node) => node.parentId === focusId).length
    : nodes.length;
  const isEmpty = nodes.length === 0;
  const isFocusEmpty = Boolean(focusId) && directChildCount === 0;
  const selectedCount = selectedNodeIds.length + selectedEdgeIds.length;
  const selectedNode = selectedNodeIds.length === 1 ? getNodeById(nodes, selectedNodeIds[0]) : undefined;
  const selectedEdge = selectedEdgeIds.length === 1 ? edges.find((edge) => edge.id === selectedEdgeIds[0]) : undefined;

  const selectedSummary = useMemo(() => {
    if (selectedNodeIds.length > 0 && selectedEdgeIds.length === 0) {
      if (selectedNode) {
        const meta = NODE_KINDS[selectedNode.data.kind];
        return {
          icon: getIcon(selectedNode.data.icon),
          label: selectedNode.data.label,
          detail: selectedNode.data.isSubsystem ? 'Subsystem' : meta.label,
        };
      }
      return { icon: Layers3, label: `${selectedNodeIds.length} components`, detail: 'Multiple selection' };
    }
    if (selectedEdgeIds.length === 1 && selectedEdge) {
      return {
        icon: CornerDownRight,
        label: selectedEdge.data?.label?.trim() || 'Connection',
        detail: selectedEdge.data?.protocol || 'Data flow',
      };
    }
    return { icon: MousePointer2, label: `${selectedCount} selected`, detail: 'Selection' };
  }, [selectedNode, selectedNodeIds.length, selectedEdgeIds.length, selectedEdge, selectedCount]);

  const SelectedIcon = selectedSummary.icon;

  return (
    <div
      className={`canvas-shell${dropActive ? ' is-drop-target' : ''}`}
      ref={shellRef}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <ReactFlow<BreakoutNode, BreakoutEdge>
        key={diagramId ?? 'empty'}
        nodes={displayNodes}
        edges={displayEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={handleConnect}
        isValidConnection={isValidConnection}
        onSelectionChange={handleSelectionChange}
        onNodeDoubleClick={handleDoubleClick}
        onNodeDragStart={() => beginHistory()}
        onMoveEnd={(_event, nextViewport) => setViewport(nextViewport)}
        onInit={(instance) => {
          registerFlowInstance(instance);
        }}
        defaultViewport={diagram?.viewport ?? { x: 0, y: 0, zoom: 1 }}
        fitView={!diagram?.viewport}
        fitViewOptions={{ padding: '12%', maxZoom: 1.05 }}
        minZoom={0.12}
        maxZoom={2.5}
        snapToGrid={ui.snapToGrid}
        snapGrid={[16, 16]}
        connectionMode={ConnectionMode.Loose}
        connectionRadius={26}
        connectionLineStyle={{ stroke: '#8fb8ff', strokeWidth: 2, strokeDasharray: '6 5' }}
        selectionKeyCode="Shift"
        multiSelectionKeyCode={['Meta', 'Control']}
        panActivationKeyCode="Space"
        deleteKeyCode={null}
        zoomOnDoubleClick={false}
        nodesDraggable
        nodesConnectable
        elementsSelectable
        onlyRenderVisibleElements
        elevateNodesOnSelect
        proOptions={{ hideAttribution: false }}
        className="canvas-flow"
        aria-label="System diagram canvas"
      >
        {ui.gridVisible ? (
          <Background
            variant={BackgroundVariant.Dots}
            gap={16}
            size={1}
            color="#2a3849"
            className="canvas-grid"
          />
        ) : null}
        {ui.minimapVisible ? (
          <MiniMap
            className="canvas-minimap"
            pannable
            zoomable
            nodeBorderRadius={6}
            nodeStrokeWidth={1}
            nodeColor={(node) => (node.data as BreakoutNode['data']).color || '#2a3a4f'}
            nodeStrokeColor={() => 'rgba(255,255,255,0.18)'}
            maskColor="rgba(5, 9, 14, 0.78)"
            bgColor="#0b1119"
          />
        ) : null}
      </ReactFlow>

      <div className="canvas-breadcrumbs">
        <div className="breadcrumb-trail" aria-label="Subsystem breadcrumb">
          <button
            type="button"
            className={`breadcrumb-root${focusPath.length === 0 ? ' is-current' : ''}`}
            onClick={() => goToScope(null)}
            title="All systems"
          >
            <Crosshair size={14} />
            <span>{project?.name ?? 'Architecture'}</span>
          </button>
          {focusPath.map((node, index) => {
            const last = index === focusPath.length - 1;
            const Icon = getIcon(node.data.icon);
            return (
              <span className="breadcrumb-segment" key={node.id}>
                <ChevronRight size={13} className="breadcrumb-chevron" />
                <button
                  type="button"
                  className={last ? 'is-current' : ''}
                  onClick={() => goToScope(node.id)}
                  title={`Open ${node.data.label}`}
                >
                  <Icon size={13} />
                  <span>{node.data.label}</span>
                </button>
              </span>
            );
          })}
        </div>
        {focusId ? (
          <button type="button" className="breadcrumb-up" onClick={goUpScope} title="Go up one level">
            <ChevronLeft size={14} />
            <span>Up</span>
          </button>
        ) : null}
      </div>

      {selectedCount > 0 ? (
        <div className="selection-bar">
          <span className="selection-bar-summary">
            <span className="selection-bar-icon">
              <SelectedIcon size={15} />
            </span>
            <span className="selection-bar-copy">
              <strong>{selectedSummary.label}</strong>
              <small>{selectedSummary.detail}</small>
            </span>
          </span>
          <span className="selection-bar-divider" />
          {selectedNodeIds.length > 0 ? (
            <>
              <IconButton
                label="Duplicate selection (⌘D)"
                size="sm"
                onClick={duplicateSelection}
              >
                <CopyPlus size={15} />
              </IconButton>
              <IconButton
                label="Group into subsystem (⌘G)"
                size="sm"
                onClick={groupSelection}
              >
                <Layers3 size={15} />
              </IconButton>
              {selectedNode?.data.isSubsystem ? (
                <IconButton
                  label="Open subsystem"
                  size="sm"
                  onClick={() => enterScope(selectedNode.id)}
                >
                  <CornerDownRight size={15} />
                </IconButton>
              ) : null}
            </>
          ) : null}
          <IconButton label="Delete selection (⌫)" size="sm" tone="danger" onClick={deleteSelection}>
            <Trash2 size={15} />
          </IconButton>
          <IconButton label="Clear selection (Esc)" size="sm" onClick={clearSelection}>
            <X size={15} />
          </IconButton>
        </div>
      ) : null}

      {isEmpty ? (
        <div className="canvas-empty">
          <div className="canvas-empty-panel">
            <span className="canvas-empty-kicker">Blank canvas</span>
            <h2>Map your first system</h2>
            <p>
              Drag a component from the library, or start with a subsystem and build the map from
              the inside out.
            </p>
            <div className="canvas-empty-actions">
              <Button variant="primary" icon={Plus} onClick={addDefaultComponent}>
                Add a component
              </Button>
              <Button
                variant="secondary"
                icon={Layers3}
                onClick={() => addNodeFromTemplate(BUILTIN_BY_ID.get('builtin-subsystem')!, screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 }))}
              >
                Add subsystem
              </Button>
              {!ui.libraryOpen ? (
                <Button variant="ghost" icon={Grid2X2} onClick={toggleLibrary}>
                  Open library
                </Button>
              ) : null}
            </div>
            <p className="canvas-empty-hint">
              Tip: press <kbd>⌘G</kbd> to group a selection into a subsystem.
            </p>
          </div>
        </div>
      ) : null}

      {!isEmpty && isFocusEmpty ? (
        <div className="canvas-focus-empty">
          <span className="canvas-focus-empty-icon">
            <Layers3 size={17} />
          </span>
          <div>
            <strong>This subsystem is empty</strong>
            <p>Drop components here or add one directly to its internal canvas.</p>
          </div>
          <Button variant="primary" size="sm" icon={Plus} onClick={addDefaultComponent}>
            Add component
          </Button>
        </div>
      ) : null}

      <div className="canvas-toolbar" role="toolbar" aria-label="Canvas controls">
        <div className="canvas-toolbar-group">
          <IconButton label="Zoom out" size="sm" onClick={() => void zoomOut({ duration: 180 })}>
            <Minus size={15} />
          </IconButton>
          <ZoomValueButton
            title={focusId ? 'Fit subsystem to view' : 'Fit diagram to view'}
            onFit={fitDiagram}
          />
          <IconButton label="Zoom in" size="sm" onClick={() => void zoomIn({ duration: 180 })}>
            <Plus size={15} />
          </IconButton>
          <IconButton
            label={focusId ? 'Fit subsystem' : 'Fit diagram'}
            size="sm"
            onClick={fitDiagram}
          >
            <Maximize2 size={14} />
          </IconButton>
        </div>
        <span className="canvas-toolbar-divider" />
        <div className="canvas-toolbar-group">
          <IconButton
            label="Toggle dot grid"
            size="sm"
            active={ui.gridVisible}
            onClick={() => setGridVisible(!ui.gridVisible)}
          >
            {ui.gridVisible ? <Grid2X2 size={15} /> : <Grid2X2X size={15} />}
          </IconButton>
          <IconButton
            label="Toggle snap to grid"
            size="sm"
            active={ui.snapToGrid}
            onClick={() => setSnapToGrid(!ui.snapToGrid)}
          >
            <Crosshair size={15} />
          </IconButton>
          <IconButton
            label="Toggle minimap"
            size="sm"
            active={ui.minimapVisible}
            onClick={() => setMinimapVisible(!ui.minimapVisible)}
          >
            <Map size={15} />
          </IconButton>
        </div>
        <span className="canvas-toolbar-divider" />
        <div className="canvas-toolbar-group">
          <IconButton label="Undo" size="sm" disabled={past.length === 0} onClick={undo}>
            <ChevronLeft size={15} />
          </IconButton>
          <IconButton label="Redo" size="sm" disabled={future.length === 0} onClick={redo}>
            <ChevronRight size={15} />
          </IconButton>
          <IconButton
            label="Edit diagram properties"
            size="sm"
            active={!selectedCount && ui.propertiesOpen}
            onClick={() => {
              clearSelection();
              if (!ui.propertiesOpen) toggleProperties();
            }}
          >
            <MousePointer2 size={14} />
          </IconButton>
        </div>
        <span className="canvas-toolbar-divider" />
        <button
          type="button"
          className="canvas-toolbar-export"
          onClick={() => openDialog({ kind: 'shortcuts' })}
          title="Keyboard shortcuts"
        >
          <Command size={13} />
          <span>Shortcuts</span>
        </button>
      </div>

      {dropActive ? (
        <div className="canvas-drop-overlay" aria-hidden>
          <div className="canvas-drop-card">
            <Layers3 size={22} />
            <strong>Drop to add to {focusNode ? focusNode.data.label : 'the canvas'}</strong>
            <span>Its ports and properties will be ready to configure.</span>
          </div>
        </div>
      ) : null}

      {!ui.propertiesOpen ? (
        <button
          type="button"
          className="canvas-panel-reopen"
          onClick={toggleProperties}
          title="Open properties panel"
        >
          <ChevronLeft size={11} />
          Properties
        </button>
      ) : null}
    </div>
  );
}

export function CanvasArea() {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  );
}
