import { create } from 'zustand';
import type { EdgeChangeset, NodeChangeset, Viewport } from '@xyflow/react';
import type {
  BreakoutEdge,
  BreakoutEdgeData,
  BreakoutNode,
  BreakoutNodeData,
  ConnectionStyle,
  Diagram,
  DialogRequest,
  GraphSnapshot,
  NodeTemplate,
  NodeTemplatePort,
  Port,
  Project,
  ProjectMeta,
  SaveStatus,
  Toast,
  UIState,
} from '../types';
import type { BuiltinTemplate } from '../data/templates';
import { createBlankProject, createSampleProject } from '../data/sample';
import {
  clamp,
  formatRelativeTime,
  uid,
} from '../lib/id';
import {
  collectSelectedSubtreeIds,
  createNodeFromLibrary,
  edgeMarker,
  getAbsolutePosition,
  getDescendantIds,
  getNodeById,
  makeSubsystemData,
  nodeHeight,
  nodeWidth,
  normalizeConnection,
  orderNodesParentFirst,
  templateToLibraryInput,
} from '../lib/graph';
import type { LibraryInput } from '../lib/graph';
import {
  loadAllProjects,
  loadProject,
  metaFromProjects,
  persistProject,
  projectToMeta,
  removeProject,
} from '../lib/db';


const UI_STORAGE_KEY = 'breakout:ui:v1';
const LAST_PROJECT_KEY = 'breakout:last-project:v1';
const LAST_DIAGRAM_KEY = 'breakout:last-diagram:v1';

export interface TemplateDraftInput {
  name: string;
  description: string;
  category: string;
  kind: NodeTemplate['kind'];
  icon: string;
  color: string;
  ports: NodeTemplatePort[];
}

interface RevealRequest {
  nodeId: string;
  nonce: number;
}

interface AppState {
  hydrated: boolean;
  hydrationError: string | null;
  project: Project | null;
  projects: ProjectMeta[];
  diagramId: string | null;
  nodes: BreakoutNode[];
  edges: BreakoutEdge[];
  focusId: string | null;
  selectedNodeIds: string[];
  selectedEdgeIds: string[];
  past: GraphSnapshot[];
  future: GraphSnapshot[];
  saveStatus: SaveStatus;
  lastSavedAt: number | null;
  lastHistoryKey: string | null;
  lastHistoryAt: number;
  ui: UIState;
  dialog: DialogRequest | null;
  toasts: Toast[];
  revealRequest: RevealRequest | null;
  init: () => Promise<void>;
  createProject: (name: string) => Promise<void>;
  openProject: (id: string) => Promise<void>;
  renameProject: (id: string, name: string) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  importProject: (project: Project) => Promise<void>;
  createDiagram: (name: string) => void;
  openDiagram: (id: string) => void;
  renameDiagram: (id: string, name: string) => void;
  duplicateDiagram: (id: string) => void;
  deleteDiagram: (id: string) => void;
  updateDiagramMeta: (patch: Partial<Pick<Diagram, 'name' | 'description'>>) => void;
  setViewport: (viewport: Viewport) => void;
  onNodesChange: (changes: NodeChangeset<BreakoutNode>) => void;
  onEdgesChange: (changes: EdgeChangeset<BreakoutEdge>) => void;
  syncSelectionFromFlow: (nodeIds: string[], edgeIds: string[]) => void;
  selectEntities: (nodeIds: string[], edgeIds: string[]) => void;
  selectAllInScope: () => void;
  clearSelection: () => void;
  beginHistory: (coalesceKey?: string) => void;
  undo: () => void;
  redo: () => void;
  addNodeFromTemplate: (template: BuiltinTemplate | NodeTemplate, flowPosition: { x: number; y: number }) => void;
  onConnect: (connection: {
    source: string;
    target: string;
    sourceHandle?: string | null;
    targetHandle?: string | null;
  }) => void;
  updateNodeData: (nodeId: string, patch: Partial<BreakoutNodeData>, coalesceKey?: string) => void;
  addNodePort: (nodeId: string, direction: 'in' | 'out') => void;
  updateNodePort: (nodeId: string, portId: string, patch: Partial<Pick<Port, 'name' | 'side'>>) => void;
  deleteNodePort: (nodeId: string, portId: string) => void;
  updateEdgeData: (edgeId: string, patch: Partial<BreakoutEdgeData>, coalesceKey?: string) => void;
  deleteSelection: () => void;
  duplicateSelection: () => void;
  groupSelection: () => void;
  ungroupNode: (nodeId: string) => void;
  enterScope: (nodeId: string) => void;
  goToScope: (nodeId: string | null) => void;
  goUpScope: () => void;
  revealNode: (nodeId: string) => void;
  clearReveal: () => void;
  saveTemplate: (draft: TemplateDraftInput, templateId?: string) => string;
  deleteTemplate: (templateId: string) => void;
  toggleLibrary: () => void;
  toggleProperties: () => void;
  setGridVisible: (visible: boolean) => void;
  setSnapToGrid: (enabled: boolean) => void;
  setMinimapVisible: (visible: boolean) => void;
  setDefaultConnectionStyle: (style: ConnectionStyle) => void;
  openDialog: (dialog: DialogRequest) => void;
  closeDialog: () => void;
  pushToast: (title: string, options?: { message?: string; tone?: Toast['tone'] }) => void;
  dismissToast: (id: string) => void;
  saveNow: () => Promise<void>;
  flushSave: () => Promise<void>;
}

export type TemplateDraft = TemplateDraftInput;

function readUI(): UIState {
  const defaults: UIState = {
    libraryOpen: true,
    propertiesOpen: true,
    gridVisible: true,
    snapToGrid: true,
    minimapVisible: true,
    defaultConnectionStyle: 'curved',
  };
  try {
    const raw = localStorage.getItem(UI_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<UIState>;
    return {
      libraryOpen: typeof parsed.libraryOpen === 'boolean' ? parsed.libraryOpen : defaults.libraryOpen,
      propertiesOpen:
        typeof parsed.propertiesOpen === 'boolean' ? parsed.propertiesOpen : defaults.propertiesOpen,
      gridVisible: typeof parsed.gridVisible === 'boolean' ? parsed.gridVisible : defaults.gridVisible,
      snapToGrid: typeof parsed.snapToGrid === 'boolean' ? parsed.snapToGrid : defaults.snapToGrid,
      minimapVisible:
        typeof parsed.minimapVisible === 'boolean' ? parsed.minimapVisible : defaults.minimapVisible,
      defaultConnectionStyle:
        parsed.defaultConnectionStyle === 'straight' ||
        parsed.defaultConnectionStyle === 'curved' ||
        parsed.defaultConnectionStyle === 'orthogonal'
          ? parsed.defaultConnectionStyle
          : defaults.defaultConnectionStyle,
    };
  } catch {
    return defaults;
  }
}

function persistUI(ui: UIState): void {
  try {
    localStorage.setItem(UI_STORAGE_KEY, JSON.stringify(ui));
  } catch {
    // UI preferences are best-effort.
  }
}

function lastDiagramKey(projectId: string): string {
  return `${LAST_DIAGRAM_KEY}:${projectId}`;
}

function readLastDiagram(projectId: string): string | null {
  try {
    return localStorage.getItem(lastDiagramKey(projectId));
  } catch {
    return null;
  }
}

function stripSelection(nodes: BreakoutNode[], edges: BreakoutEdge[]): { nodes: BreakoutNode[]; edges: BreakoutEdge[] } {
  return {
    nodes: nodes.map((node) => (node.selected ? { ...node, selected: false } : node)),
    edges: edges.map((edge) => (edge.selected ? { ...edge, selected: false } : edge)),
  };
}

function selectionFromFlags(nodes: BreakoutNode[], edges: BreakoutEdge[]): {
  selectedNodeIds: string[];
  selectedEdgeIds: string[];
} {
  return {
    selectedNodeIds: nodes.filter((node) => node.selected).map((node) => node.id),
    selectedEdgeIds: edges.filter((edge) => edge.selected).map((edge) => edge.id),
  };
}

function sortMetas(metas: ProjectMeta[]): ProjectMeta[] {
  return [...metas].sort((a, b) => b.updatedAt - a.updatedAt);
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let saveSequence = 0;
let initPromise: Promise<void> | null = null;

export const useAppStore = create<AppState>()((set, get) => {
  const persistPrefs = () => persistUI(get().ui);

  const mergeProjectMeta = (project: Project) => {
    const meta = projectToMeta(project);
    const current = get().projects;
    const exists = current.some((entry) => entry.id === meta.id);
    const next = exists
      ? current.map((entry) => (entry.id === meta.id ? meta : entry))
      : [...current, meta];
    set({ projects: sortMetas(next) });
  };

  const applyDiagram = (diagram: Diagram) => {
    const clean = stripSelection(diagram.nodes, diagram.edges);
    set({
      nodes: clean.nodes,
      edges: clean.edges,
      focusId: null,
      selectedNodeIds: [],
      selectedEdgeIds: [],
      past: [],
      future: [],
      lastHistoryKey: null,
      lastHistoryAt: 0,
      revealRequest: null,
    });
  };

  const applyProject = (project: Project) => {
    let diagram =
      project.diagrams.find((entry) => entry.id === readLastDiagram(project.id)) ??
      project.diagrams[0] ??
      null;
    if (!diagram) {
      const now = Date.now();
      diagram = {
        id: uid('diagram'),
        name: 'Main system',
        description: '',
        nodes: [],
        edges: [],
        viewport: null,
        createdAt: now,
        updatedAt: now,
      };
      project = { ...project, diagrams: [diagram], updatedAt: now };
      void persistProject(project);
    }
    set({
      project,
      diagramId: diagram.id,
      nodes: stripSelection(diagram.nodes, diagram.edges).nodes,
      edges: stripSelection(diagram.nodes, diagram.edges).edges,
      focusId: null,
      selectedNodeIds: [],
      selectedEdgeIds: [],
      past: [],
      future: [],
      lastHistoryKey: null,
      lastHistoryAt: 0,
      saveStatus: 'saved',
      lastSavedAt: project.updatedAt,
      revealRequest: null,
    });
    try {
      localStorage.setItem(LAST_PROJECT_KEY, project.id);
      localStorage.setItem(lastDiagramKey(project.id), diagram.id);
    } catch {
      // ignore storage failures
    }
  };

  const scheduleSave = () => {
    if (saveTimer) clearTimeout(saveTimer);
    set({ saveStatus: 'saving' });
    saveTimer = setTimeout(() => {
      saveTimer = null;
      void get().flushSave();
    }, 700);
  };

  const syncGraph = (nextNodes: BreakoutNode[], nextEdges: BreakoutEdge[]) => {
    const state = get();
    let focusId = state.focusId;
    if (focusId) {
      const focusNode = nextNodes.find((node) => node.id === focusId);
      if (!focusNode || !focusNode.data.isSubsystem) focusId = null;
    }
    let nextProject = state.project;
    if (state.project && state.diagramId) {
      const now = Date.now();
      nextProject = {
        ...state.project,
        updatedAt: now,
        diagrams: state.project.diagrams.map((diagram) =>
          diagram.id === state.diagramId
            ? { ...diagram, nodes: nextNodes, edges: nextEdges, updatedAt: now }
            : diagram,
        ),
      };
    }
    set({ nodes: nextNodes, edges: nextEdges, project: nextProject, focusId });
    if (nextProject) scheduleSave();
  };

  const pushHistorySnapshot = (coalesceKey?: string) => {
    const state = get();
    const now = Date.now();
    if (
      coalesceKey &&
      state.lastHistoryKey === coalesceKey &&
      now - state.lastHistoryAt < 800
    ) {
      set({ lastHistoryAt: now });
      return;
    }
    const snapshot: GraphSnapshot = { nodes: state.nodes, edges: state.edges };
    set({
      past: [...state.past.slice(-79), snapshot],
      future: [],
      lastHistoryKey: coalesceKey ?? null,
      lastHistoryAt: now,
    });
  };

  const flushSave = async (): Promise<void> => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    const project = get().project;
    if (!project) return;
    const sequence = ++saveSequence;
    try {
      const toSave: Project = { ...project, updatedAt: Date.now() };
      await persistProject(toSave);
      mergeProjectMeta(toSave);
      if (sequence === saveSequence) {
        if (get().project === project) {
          set({
            saveStatus: 'saved',
            lastSavedAt: toSave.updatedAt,
            project: { ...project, updatedAt: toSave.updatedAt },
          });
        } else {
          // Changes arrived during the write; schedule a follow-up save.
          set({ saveStatus: 'saving' });
          scheduleSave();
        }
      }
    } catch (error) {
      console.error('[breakout] save failed', error);
      if (sequence === saveSequence) set({ saveStatus: 'error' });
      get().pushToast('Could not save project', {
        message: 'Your browser storage may be unavailable or full.',
        tone: 'error',
      });
    }
  };

  return {
    hydrated: false,
    hydrationError: null,
    project: null,
    projects: [],
    diagramId: null,
    nodes: [],
    edges: [],
    focusId: null,
    selectedNodeIds: [],
    selectedEdgeIds: [],
    past: [],
    future: [],
    saveStatus: 'saved',
    lastSavedAt: null,
    lastHistoryKey: null,
    lastHistoryAt: 0,
    ui: readUI(),
    dialog: null,
    toasts: [],
    revealRequest: null,

    init: async () => {
      if (get().hydrated) return;
      if (initPromise) return initPromise;
      initPromise = (async () => {
      try {
        let all = await loadAllProjects();
        if (all.length === 0) {
          const sample = createSampleProject();
          await persistProject(sample);
          all = [sample];
        }
        let lastId: string | null = null;
        try {
          lastId = localStorage.getItem(LAST_PROJECT_KEY);
        } catch {
          lastId = null;
        }
        const recent = [...all].sort((a, b) => b.updatedAt - a.updatedAt);
        const chosen = recent.find((project) => project.id === lastId) ?? recent[0];
        set({ hydrated: true, projects: metaFromProjects(all), hydrationError: null });
        applyProject(chosen);
      } catch (error) {
        console.error('[breakout] initialization failed', error);
        set({
          hydrated: true,
          hydrationError:
            'Breakout could not open its local workspace. IndexedDB may be blocked or unavailable in this browser.',
          toasts: [],
        });
      }
      })();
      return initPromise;
    },

    createProject: async (name: string) => {
      await get().flushSave();
      const project = createBlankProject(name.trim() || 'Untitled project');
      await persistProject(project);
      mergeProjectMeta(project);
      applyProject(project);
      get().pushToast('Project created', { message: `“${project.name}” is ready.`, tone: 'success' });
    },

    openProject: async (id: string) => {
      if (get().project?.id === id) return;
      await get().flushSave();
      const project = await loadProject(id);
      if (!project) {
        get().pushToast('Project not found', { message: 'It may have been deleted.', tone: 'error' });
        return;
      }
      applyProject(project);
      mergeProjectMeta(project);
    },

    renameProject: async (id: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      if (get().project?.id === id) {
        const project = { ...get().project!, name: trimmed, updatedAt: Date.now() };
        set({ project });
        mergeProjectMeta(project);
        scheduleSave();
        return;
      }
      const project = await loadProject(id);
      if (!project) return;
      const updated = { ...project, name: trimmed, updatedAt: Date.now() };
      await persistProject(updated);
      mergeProjectMeta(updated);
    },

    deleteProject: async (id: string) => {
      const wasActive = get().project?.id === id;
      await removeProject(id);
      const remaining = get().projects.filter((project) => project.id !== id);
      if (!wasActive) {
        set({ projects: remaining });
        get().pushToast('Project deleted');
        return;
      }
      if (remaining.length > 0) {
        const next = await loadProject(remaining[0].id);
        if (next) {
          applyProject(next);
          mergeProjectMeta(next);
          get().pushToast('Project deleted', { message: `Opened “${next.name}”.` });
          return;
        }
      }
      const replacement = createBlankProject('Untitled project');
      await persistProject(replacement);
      set({ projects: sortMetas([projectToMeta(replacement)]) });
      applyProject(replacement);
      get().pushToast('Project deleted', { message: 'A blank project was created.' });
    },

    importProject: async (project: Project) => {
      await get().flushSave();
      const existingNames = new Set(get().projects.map((entry) => entry.name.toLowerCase()));
      const now = Date.now();
      const imported: Project = {
        ...project,
        // Always import as a new project so restoring a backup never overwrites
        // the project it was exported from.
        id: uid('project'),
        name: existingNames.has(project.name.toLowerCase()) ? `${project.name} (imported)` : project.name,
        createdAt: now,
        updatedAt: now,
      };
      await persistProject(imported);
      mergeProjectMeta(imported);
      applyProject(imported);
      get().pushToast('Project imported', {
        message: `“${imported.name}” · ${imported.diagrams.length} diagram${imported.diagrams.length === 1 ? '' : 's'}`,
        tone: 'success',
      });
    },

    createDiagram: (name: string) => {
      const state = get();
      if (!state.project) return;
      const now = Date.now();
      const diagram: Diagram = {
        id: uid('diagram'),
        name: name.trim() || 'Untitled diagram',
        description: '',
        nodes: [],
        edges: [],
        viewport: null,
        createdAt: now,
        updatedAt: now,
      };
      const project = {
        ...state.project,
        diagrams: [...state.project.diagrams, diagram],
        updatedAt: now,
      };
      set({ project });
      mergeProjectMeta(project);
      applyDiagram(diagram);
      set({ diagramId: diagram.id });
      try {
        localStorage.setItem(lastDiagramKey(project.id), diagram.id);
      } catch {
        // ignore
      }
      scheduleSave();
    },

    openDiagram: (id: string) => {
      const { project } = get();
      if (!project || id === get().diagramId) return;
      const diagram = project.diagrams.find((entry) => entry.id === id);
      if (!diagram) return;
      applyDiagram(diagram);
      set({ diagramId: id });
      try {
        localStorage.setItem(lastDiagramKey(project.id), id);
      } catch {
        // ignore
      }
    },

    renameDiagram: (id: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const state = get();
      if (!state.project) return;
      const now = Date.now();
      const project = {
        ...state.project,
        updatedAt: now,
        diagrams: state.project.diagrams.map((diagram) =>
          diagram.id === id ? { ...diagram, name: trimmed, updatedAt: now } : diagram,
        ),
      };
      set({ project });
      mergeProjectMeta(project);
      scheduleSave();
    },

    duplicateDiagram: (id: string) => {
      const state = get();
      const source = state.project?.diagrams.find((diagram) => diagram.id === id);
      if (!state.project || !source) return;
      const now = Date.now();
      const idMap = new Map<string, string>();
      for (const node of source.nodes) idMap.set(node.id, uid('node'));
      const nodes = source.nodes.map((node) => {
        const copy = structuredClone(node);
        copy.id = idMap.get(node.id)!;
        copy.selected = false;
        copy.dragging = false;
        if (copy.parentId) copy.parentId = idMap.get(copy.parentId) ?? copy.parentId;
        return copy;
      });
      const edges = source.edges.map((edge) => {
        const copy = structuredClone(edge);
        copy.id = uid('edge');
        copy.selected = false;
        copy.source = idMap.get(edge.source) ?? edge.source;
        copy.target = idMap.get(edge.target) ?? edge.target;
        return copy;
      });
      const diagram: Diagram = {
        id: uid('diagram'),
        name: `${source.name} copy`,
        description: source.description,
        nodes: orderNodesParentFirst(nodes),
        edges,
        viewport: source.viewport ? { ...source.viewport } : null,
        createdAt: now,
        updatedAt: now,
      };
      const project = {
        ...state.project,
        diagrams: [...state.project.diagrams, diagram],
        updatedAt: now,
      };
      set({ project });
      mergeProjectMeta(project);
      applyDiagram(diagram);
      set({ diagramId: diagram.id });
      try {
        localStorage.setItem(lastDiagramKey(project.id), diagram.id);
      } catch {
        // ignore
      }
      scheduleSave();
      get().pushToast('Diagram duplicated', { message: `Created “${diagram.name}”.`, tone: 'success' });
    },

    deleteDiagram: (id: string) => {
      const state = get();
      if (!state.project) return;
      if (state.project.diagrams.length <= 1) {
        get().pushToast('Cannot delete the only diagram', {
          message: 'Create another diagram first.',
          tone: 'error',
        });
        return;
      }
      const remaining = state.project.diagrams.filter((diagram) => diagram.id !== id);
      const project = {
        ...state.project,
        diagrams: remaining,
        updatedAt: Date.now(),
      };
      set({ project });
      mergeProjectMeta(project);
      if (state.diagramId === id) {
        applyDiagram(remaining[0]);
        set({ diagramId: remaining[0].id });
        try {
          localStorage.setItem(lastDiagramKey(project.id), remaining[0].id);
        } catch {
          // ignore
        }
      }
      scheduleSave();
      get().pushToast('Diagram deleted');
    },

    updateDiagramMeta: (patch) => {
      const state = get();
      if (!state.project || !state.diagramId) return;
      const project = {
        ...state.project,
        updatedAt: Date.now(),
        diagrams: state.project.diagrams.map((diagram) =>
          diagram.id === state.diagramId ? { ...diagram, ...patch, updatedAt: Date.now() } : diagram,
        ),
      };
      set({ project });
      mergeProjectMeta(project);
      scheduleSave();
    },

    setViewport: (viewport) => {
      const state = get();
      if (!state.project || !state.diagramId) return;
      const project = {
        ...state.project,
        diagrams: state.project.diagrams.map((diagram) =>
          diagram.id === state.diagramId ? { ...diagram, viewport } : diagram,
        ),
      };
      set({ project });
      scheduleSave();
    },

    onNodesChange: (changes) => {
      const state = get();
      const next = changes.applyTo(state.nodes);
      const list = changes.toArray();
      const graphChanged = list.some((change) => change.type !== 'select');
      set({ nodes: next });
      if (graphChanged) syncGraph(next, state.edges);
    },

    onEdgesChange: (changes) => {
      const state = get();
      const next = changes.applyTo(state.edges);
      const list = changes.toArray();
      const graphChanged = list.some((change) => change.type !== 'select');
      set({ edges: next });
      if (graphChanged) syncGraph(state.nodes, next);
    },

    syncSelectionFromFlow: (nodeIds, edgeIds) => {
      set({ selectedNodeIds: nodeIds, selectedEdgeIds: edgeIds });
    },

    selectEntities: (nodeIds, edgeIds) => {
      const nodeSet = new Set(nodeIds);
      const edgeSet = new Set(edgeIds);
      const state = get();
      set({
        nodes: state.nodes.map((node) =>
          Boolean(node.selected) === nodeSet.has(node.id) ? node : { ...node, selected: nodeSet.has(node.id) },
        ),
        edges: state.edges.map((edge) =>
          Boolean(edge.selected) === edgeSet.has(edge.id) ? edge : { ...edge, selected: edgeSet.has(edge.id) },
        ),
        selectedNodeIds: nodeIds,
        selectedEdgeIds: edgeIds,
      });
    },

    selectAllInScope: () => {
      const state = get();
      const parentId = state.focusId ?? null;
      const ids = state.nodes
        .filter((node) => (node.parentId ?? null) === parentId)
        .map((node) => node.id);
      get().selectEntities(ids, []);
    },

    clearSelection: () => {
      get().selectEntities([], []);
    },

    beginHistory: (coalesceKey) => {
      pushHistorySnapshot(coalesceKey);
    },

    undo: () => {
      const state = get();
      const previous = state.past[state.past.length - 1];
      if (!previous) return;
      const current: GraphSnapshot = { nodes: state.nodes, edges: state.edges };
      const nextFuture = [...state.future, current].slice(-80);
      set({
        past: state.past.slice(0, -1),
        future: nextFuture,
        lastHistoryKey: null,
        lastHistoryAt: 0,
      });
      syncGraph(previous.nodes, previous.edges);
      set({
        ...selectionFromFlags(previous.nodes, previous.edges),
      });
    },

    redo: () => {
      const state = get();
      const next = state.future[state.future.length - 1];
      if (!next) return;
      const current: GraphSnapshot = { nodes: state.nodes, edges: state.edges };
      set({
        past: [...state.past, current].slice(-80),
        future: state.future.slice(0, -1),
        lastHistoryKey: null,
        lastHistoryAt: 0,
      });
      syncGraph(next.nodes, next.edges);
      set({
        ...selectionFromFlags(next.nodes, next.edges),
      });
    },

    addNodeFromTemplate: (template, flowPosition) => {
      const state = get();
      const input: LibraryInput = templateToLibraryInput(template);
      const isSubsystem = input.kind === 'subsystem';
      const focusNode = state.focusId ? getNodeById(state.nodes, state.focusId) : undefined;
      const parent = focusNode?.data.isSubsystem ? focusNode : undefined;
      const parentAbs = parent ? getAbsolutePosition(state.nodes, parent) : { x: 0, y: 0 };
      let width = isSubsystem ? 620 : 248;
      let height = isSubsystem ? 380 : 140;
      if (parent) {
        const parentW = nodeWidth(parent);
        const parentH = nodeHeight(parent);
        width = Math.min(width, Math.max(220, parentW - 40));
        height = Math.min(height, Math.max(150, parentH - 120));
      }
      let x = flowPosition.x - parentAbs.x - width / 2;
      let y = flowPosition.y - parentAbs.y - height / 2;
      if (state.ui.snapToGrid) {
        x = Math.round(x / 16) * 16;
        y = Math.round(y / 16) * 16;
      }
      if (parent) {
        const parentW = nodeWidth(parent);
        const parentH = nodeHeight(parent);
        x = clamp(x, 16, Math.max(16, parentW - width - 16));
        y = clamp(y, 68, Math.max(68, parentH - height - 16));
      }
      get().beginHistory();
      const node = createNodeFromLibrary(input, {
        position: { x, y },
        parentId: parent?.id,
        width,
        height: isSubsystem ? height : undefined,
      });
      node.selected = true;
      const nodes = orderNodesParentFirst([
        ...state.nodes.map((entry) => (entry.selected ? { ...entry, selected: false } : entry)),
        node,
      ]);
      const edges = state.edges.map((edge) => (edge.selected ? { ...edge, selected: false } : edge));
      syncGraph(nodes, edges);
      set({ selectedNodeIds: [node.id], selectedEdgeIds: [] });
    },

    onConnect: (connection) => {
      const state = get();
      const normalized = normalizeConnection(state.nodes, {
        source: connection.source,
        target: connection.target,
        sourceHandle: connection.sourceHandle ?? null,
        targetHandle: connection.targetHandle ?? null,
      });
      if (!normalized) {
        get().pushToast('Cannot create this connection', {
          message: 'Connect an output port to an input port on a different component.',
          tone: 'error',
        });
        return;
      }
      get().beginHistory();
      const edge = {
        id: uid('edge'),
        type: 'breakout' as const,
        source: normalized.source,
        target: normalized.target,
        sourceHandle: normalized.sourceHandle,
        targetHandle: normalized.targetHandle,
        data: {
          label: '',
          description: '',
          protocol: 'HTTPS',
          relationship: 'depends on',
          style: state.ui.defaultConnectionStyle,
          color: '#7aa7ff',
          strokeWidth: 1.75,
          dashed: false,
          animated: false,
          showArrow: true,
        },
        markerEnd: edgeMarker('#7aa7ff', true),
        selected: true,
      };
      const nodes = state.nodes.map((node) => (node.selected ? { ...node, selected: false } : node));
      const edges = [...state.edges.map((entry) => (entry.selected ? { ...entry, selected: false } : entry)), edge];
      syncGraph(nodes, edges);
      set({ selectedNodeIds: [], selectedEdgeIds: [edge.id] });
    },

    updateNodeData: (nodeId, patch, coalesceKey) => {
      const state = get();
      const node = getNodeById(state.nodes, nodeId);
      if (!node) return;
      get().beginHistory(coalesceKey ?? `node:${nodeId}:fields`);
      const nodes = state.nodes.map((entry) =>
        entry.id === nodeId ? { ...entry, data: { ...entry.data, ...patch } } : entry,
      );
      syncGraph(nodes, state.edges);
    },

    addNodePort: (nodeId, direction) => {
      const state = get();
      const node = getNodeById(state.nodes, nodeId);
      if (!node) return;
      get().beginHistory();
      const count = node.data.ports.filter((port) => port.direction === direction).length + 1;
      const port: Port = {
        id: uid('port'),
        name: `${direction === 'in' ? 'Input' : 'Output'} ${count}`,
        direction,
        side: direction === 'in' ? 'left' : 'right',
      };
      const nodes = state.nodes.map((entry) =>
        entry.id === nodeId
          ? { ...entry, data: { ...entry.data, ports: [...entry.data.ports, port] } }
          : entry,
      );
      syncGraph(nodes, state.edges);
    },

    updateNodePort: (nodeId, portId, patch) => {
      const state = get();
      get().beginHistory(`port:${nodeId}:${portId}:${Object.keys(patch).join(',')}`);
      const nodes = state.nodes.map((entry) => {
        if (entry.id !== nodeId) return entry;
        return {
          ...entry,
          data: {
            ...entry.data,
            ports: entry.data.ports.map((port) =>
              port.id === portId ? { ...port, ...patch } : port,
            ),
          },
        };
      });
      syncGraph(nodes, state.edges);
    },

    deleteNodePort: (nodeId, portId) => {
      const state = get();
      get().beginHistory();
      const nodes = state.nodes.map((entry) => {
        if (entry.id !== nodeId) return entry;
        return {
          ...entry,
          data: {
            ...entry.data,
            ports: entry.data.ports.filter((port) => port.id !== portId),
          },
        };
      });
      const edges = state.edges.filter(
        (edge) =>
          !(edge.source === nodeId && edge.sourceHandle === portId) &&
          !(edge.target === nodeId && edge.targetHandle === portId),
      );
      syncGraph(nodes, edges);
    },

    updateEdgeData: (edgeId, patch, coalesceKey) => {
      const state = get();
      const edge = state.edges.find((entry) => entry.id === edgeId);
      if (!edge) return;
      get().beginHistory(coalesceKey ?? `edge:${edgeId}:${Object.keys(patch).join(',')}`);
      const edges = state.edges.map((entry) => {
        if (entry.id !== edgeId) return entry;
        const data = { ...entry.data!, ...patch };
        const needsMarker = patch.color !== undefined || patch.showArrow !== undefined;
        return {
          ...entry,
          data,
          markerEnd: needsMarker ? edgeMarker(data.color, data.showArrow) : entry.markerEnd,
        };
      });
      syncGraph(state.nodes, edges);
    },

    deleteSelection: () => {
      const state = get();
      const selectedNodeIds = state.selectedNodeIds;
      const selectedEdgeIds = state.selectedEdgeIds;
      if (selectedNodeIds.length === 0 && selectedEdgeIds.length === 0) return;
      const removedNodeIds = collectSelectedSubtreeIds(state.nodes, selectedNodeIds);
      let focusId = state.focusId;
      if (focusId && removedNodeIds.has(focusId)) {
        const byId = new Map(state.nodes.map((node) => [node.id, node]));
        let candidate = byId.get(focusId)?.parentId ?? null;
        const guard = new Set<string>();
        while (candidate && removedNodeIds.has(candidate) && !guard.has(candidate)) {
          guard.add(candidate);
          candidate = byId.get(candidate)?.parentId ?? null;
        }
        focusId = candidate;
      }
      if (removedNodeIds.size === 0 && selectedEdgeIds.length === 0) return;
      get().beginHistory();
      const selectedEdgeSet = new Set(selectedEdgeIds);
      const nodes = state.nodes
        .filter((node) => !removedNodeIds.has(node.id))
        .map((node) => (node.selected ? { ...node, selected: false } : node));
      const edges = state.edges
        .filter(
          (edge) =>
            !selectedEdgeSet.has(edge.id) &&
            !removedNodeIds.has(edge.source) &&
            !removedNodeIds.has(edge.target),
        )
        .map((edge) => (edge.selected ? { ...edge, selected: false } : edge));
      if (focusId !== state.focusId) set({ focusId });
      syncGraph(nodes, edges);
      set({ selectedNodeIds: [], selectedEdgeIds: [] });
      const edgeCount = state.edges.length - edges.length;
      get().pushToast(
        removedNodeIds.size > 0
          ? `Deleted ${removedNodeIds.size} component${removedNodeIds.size === 1 ? '' : 's'}`
          : `Deleted ${edgeCount} connection${edgeCount === 1 ? '' : 's'}`,
        {
          message: edgeCount > 0 && removedNodeIds.size > 0 ? `${edgeCount} connection${edgeCount === 1 ? '' : 's'} removed too.` : undefined,
        },
      );
    },

    duplicateSelection: () => {
      const state = get();
      if (state.selectedNodeIds.length === 0) return;
      get().beginHistory();
      const selectedSet = new Set(state.selectedNodeIds);
      const allIds = new Set<string>();
      for (const id of state.selectedNodeIds) {
        allIds.add(id);
        for (const child of getDescendantIds(state.nodes, id)) allIds.add(child);
      }
      const idMap = new Map<string, string>();
      for (const id of allIds) idMap.set(id, uid('node'));
      const copies: BreakoutNode[] = [];
      for (const node of state.nodes) {
        if (!allIds.has(node.id)) continue;
        const copy = structuredClone(node);
        copy.id = idMap.get(node.id)!;
        copy.selected = true;
        copy.dragging = false;
        if (copy.parentId && idMap.has(copy.parentId)) {
          copy.parentId = idMap.get(copy.parentId);
          copy.extent = 'parent';
        } else {
          copy.position = { x: copy.position.x + 36, y: copy.position.y + 36 };
          if (!copy.parentId) delete copy.extent;
        }
        copies.push(copy);
      }
      const copiedEdges: BreakoutEdge[] = [];
      for (const edge of state.edges) {
        if (!selectedSet.has(edge.source) && !allIds.has(edge.source)) continue;
        if (!allIds.has(edge.target)) continue;
        if (!allIds.has(edge.source)) continue;
        const copy = structuredClone(edge);
        copy.id = uid('edge');
        copy.selected = false;
        copy.source = idMap.get(edge.source)!;
        copy.target = idMap.get(edge.target)!;
        copiedEdges.push(copy);
      }
      const nodes = orderNodesParentFirst([
        ...state.nodes.map((node) => (node.selected ? { ...node, selected: false } : node)),
        ...copies,
      ]);
      const edges = [
        ...state.edges.map((edge) => (edge.selected ? { ...edge, selected: false } : edge)),
        ...copiedEdges,
      ];
      syncGraph(nodes, edges);
      set({
        selectedNodeIds: copies.map((node) => node.id),
        selectedEdgeIds: [],
      });
      get().pushToast(`Duplicated ${copies.filter((node) => selectedSet.has(node.id) || allIds.has(node.id)).length} components`, {
        message: copiedEdges.length > 0 ? `${copiedEdges.length} internal connections copied.` : undefined,
      });
    },

    groupSelection: () => {
      const state = get();
      const selectedNodes = state.nodes.filter((node) => state.selectedNodeIds.includes(node.id));
      if (selectedNodes.length === 0) {
        get().pushToast('Select components to group', { tone: 'error' });
        return;
      }
      const parentId = selectedNodes[0].parentId ?? null;
      if (selectedNodes.some((node) => (node.parentId ?? null) !== parentId)) {
        get().pushToast('Cannot group across canvases', {
          message: 'Only components that share the same parent system can be grouped together.',
          tone: 'error',
        });
        return;
      }
      get().beginHistory();
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const node of selectedNodes) {
        minX = Math.min(minX, node.position.x);
        minY = Math.min(minY, node.position.y);
        maxX = Math.max(maxX, node.position.x + nodeWidth(node));
        maxY = Math.max(maxY, node.position.y + nodeHeight(node));
      }
      const paddingX = 24;
      const headerSpace = 68;
      const paddingBottom = 24;
      const groupX = minX - paddingX;
      const groupY = minY - headerSpace;
      const groupWidth = Math.max(300, maxX - minX + paddingX * 2);
      const groupHeight = Math.max(220, maxY - minY + headerSpace + paddingBottom);
      const subsystemCount = state.nodes.filter((node) => node.data.isSubsystem).length;
      const group = {
        id: uid('system'),
        type: 'breakout' as const,
        position: { x: groupX, y: groupY },
        width: groupWidth,
        height: groupHeight,
        data: makeSubsystemData(`Subsystem ${subsystemCount + 1}`),
        selected: true,
        zIndex: 0,
      } as BreakoutNode;
      if (parentId) {
        group.parentId = parentId;
        group.extent = 'parent';
      }
      const groupNodeIds = new Set(selectedNodes.map((node) => node.id));
      const nodes = orderNodesParentFirst([
        ...state.nodes.map((node) => {
          if (groupNodeIds.has(node.id)) {
            return {
              ...node,
              parentId: group.id,
              extent: 'parent' as const,
              position: { x: node.position.x - groupX, y: node.position.y - groupY },
              selected: false,
            };
          }
          if (node.selected) return { ...node, selected: false };
          return node;
        }),
        group,
      ]);
      const edges = state.edges.map((edge) => (edge.selected ? { ...edge, selected: false } : edge));
      syncGraph(nodes, edges);
      set({ selectedNodeIds: [group.id], selectedEdgeIds: [] });
      get().pushToast('Subsystem created', {
        message: 'Double-click it to open the internal canvas.',
        tone: 'success',
      });
    },

    ungroupNode: (nodeId) => {
      const state = get();
      const group = getNodeById(state.nodes, nodeId);
      if (!group || !group.data.isSubsystem) return;
      get().beginHistory();
      const parentId = group.parentId ?? null;
      const childIds: string[] = [];
      const nodes = state.nodes
        .filter((node) => node.id !== nodeId)
        .map((node) => {
          if (node.parentId !== group.id) {
            return node.selected ? { ...node, selected: false } : node;
          }
          childIds.push(node.id);
          const promoted: BreakoutNode = {
            ...node,
            position: {
              x: node.position.x + group.position.x,
              y: node.position.y + group.position.y,
            },
            selected: true,
          };
          if (parentId) {
            promoted.parentId = parentId;
            promoted.extent = 'parent';
          } else {
            delete promoted.parentId;
            delete promoted.extent;
          }
          return promoted;
        });
      const edges = state.edges
        .filter((edge) => edge.source !== nodeId && edge.target !== nodeId)
        .map((edge) => (edge.selected ? { ...edge, selected: false } : edge));
      if (focusOf(state.focusId, groupIdSet(nodeId))) {
        get().goToScope(parentId);
      }
      syncGraph(orderNodesParentFirst(nodes), edges);
      set({ selectedNodeIds: childIds, selectedEdgeIds: [] });
      get().pushToast('Subsystem dissolved', {
        message: childIds.length > 0 ? 'Components were moved to the parent canvas.' : undefined,
        tone: 'success',
      });
    },

    enterScope: (nodeId) => {
      const node = getNodeById(get().nodes, nodeId);
      if (!node?.data.isSubsystem) return;
      set({ focusId: node.id, selectedNodeIds: [], selectedEdgeIds: [] });
      get().selectEntities([], []);
    },

    goToScope: (nodeId) => {
      if (nodeId) {
        const node = getNodeById(get().nodes, nodeId);
        if (!node?.data.isSubsystem) return;
      }
      get().selectEntities([], []);
      set({ focusId: nodeId });
    },

    goUpScope: () => {
      const state = get();
      if (!state.focusId) return;
      const focusNode = getNodeById(state.nodes, state.focusId);
      get().goToScope(focusNode?.parentId ?? null);
    },

    revealNode: (nodeId) => {
      const state = get();
      const node = getNodeById(state.nodes, nodeId);
      if (!node) return;
      const inFocus = (() => {
        if (!state.focusId) return true;
        let current: BreakoutNode | undefined = node;
        const guard = new Set<string>();
        while (current) {
          if (current.id === state.focusId) return true;
          if (guard.has(current.id)) return false;
          guard.add(current.id);
          current = current.parentId ? getNodeById(state.nodes, current.parentId) : undefined;
        }
        return false;
      })();
      set({
        focusId: inFocus ? state.focusId : null,
        selectedNodeIds: [nodeId],
        selectedEdgeIds: [],
        revealRequest: { nodeId, nonce: Date.now() },
        nodes: state.nodes.map((entry) => ({
          ...entry,
          selected: entry.id === nodeId,
        })),
        edges: state.edges.map((edge) => (edge.selected ? { ...edge, selected: false } : edge)),
      });
    },

    clearReveal: () => set({ revealRequest: null }),

    saveTemplate: (draft, templateId) => {
      const state = get();
      if (!state.project) return '';
      const now = Date.now();
      const ports = draft.ports.map((port) => ({
        name: port.name.trim() || (port.direction === 'in' ? 'Input' : 'Output'),
        direction: port.direction,
        side: port.side,
      }));
      if (templateId) {
        let found = false;
        const templates = state.project.templates.map((template) => {
          if (template.id !== templateId) return template;
          found = true;
          return {
            ...template,
            ...draft,
            ports,
            updatedAt: now,
          };
        });
        if (!found) return '';
        const project = { ...state.project, templates, updatedAt: now };
        set({ project });
        mergeProjectMeta(project);
        scheduleSave();
        get().pushToast('Template updated', { message: `“${draft.name}” is available in your library.`, tone: 'success' });
        return templateId;
      }
      const template: NodeTemplate = {
        id: uid('tpl'),
        ...draft,
        ports,
        createdAt: now,
        updatedAt: now,
      };
      const project = {
        ...state.project,
        templates: [...state.project.templates, template],
        updatedAt: now,
      };
      set({ project });
      mergeProjectMeta(project);
      scheduleSave();
      get().pushToast('Template saved', { message: `“${template.name}” is ready to reuse.`, tone: 'success' });
      return template.id;
    },

    deleteTemplate: (templateId) => {
      const state = get();
      if (!state.project) return;
      const project = {
        ...state.project,
        templates: state.project.templates.filter((template) => template.id !== templateId),
        updatedAt: Date.now(),
      };
      set({ project });
      mergeProjectMeta(project);
      scheduleSave();
      get().pushToast('Template deleted');
    },

    toggleLibrary: () => {
      const ui = { ...get().ui, libraryOpen: !get().ui.libraryOpen };
      set({ ui });
      persistPrefs();
    },

    toggleProperties: () => {
      const ui = { ...get().ui, propertiesOpen: !get().ui.propertiesOpen };
      set({ ui });
      persistPrefs();
    },

    setGridVisible: (visible) => {
      const ui = { ...get().ui, gridVisible: visible };
      set({ ui });
      persistPrefs();
    },

    setSnapToGrid: (enabled) => {
      const ui = { ...get().ui, snapToGrid: enabled };
      set({ ui });
      persistPrefs();
    },

    setMinimapVisible: (visible) => {
      const ui = { ...get().ui, minimapVisible: visible };
      set({ ui });
      persistPrefs();
    },

    setDefaultConnectionStyle: (style) => {
      const ui = { ...get().ui, defaultConnectionStyle: style };
      set({ ui });
      persistPrefs();
    },

    openDialog: (dialog) => set({ dialog }),

    closeDialog: () => set({ dialog: null }),

    pushToast: (title, options) => {
      const id = uid('toast');
      const toast: Toast = {
        id,
        title,
        message: options?.message,
        tone: options?.tone ?? 'default',
      };
      set({ toasts: [...get().toasts.slice(-3), toast] });
      window.setTimeout(() => {
        set({ toasts: get().toasts.filter((entry) => entry.id !== id) });
      }, 4800);
    },

    dismissToast: (id) => {
      set({ toasts: get().toasts.filter((toast) => toast.id !== id) });
    },

    saveNow: async () => {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      const state = get();
      if (!state.project) return;
      set({ saveStatus: 'saving' });
      await flushSave();
      const saved = get().lastSavedAt;
      if (saved) {
        get().pushToast('Project saved', { message: `Saved locally ${formatRelativeTime(saved)}.`, tone: 'success' });
      }
    },

    flushSave,
  };
});

function focusOf(focusId: string | null, ids: Set<string>): boolean {
  return Boolean(focusId && ids.has(focusId));
}

function groupIdSet(id: string): Set<string> {
  return new Set([id]);
}
