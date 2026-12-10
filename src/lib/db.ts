import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Project, ProjectMeta } from '../types';

interface BreakoutDB extends DBSchema {
  projects: {
    key: string;
    value: Project;
    indexes: { 'by-updated': number };
  };
}

let dbPromise: Promise<IDBPDatabase<BreakoutDB>> | null = null;

function getDB(): Promise<IDBPDatabase<BreakoutDB>> {
  if (!dbPromise) {
    dbPromise = openDB<BreakoutDB>('breakout', 1, {
      upgrade(db) {
        const store = db.createObjectStore('projects', { keyPath: 'id' });
        store.createIndex('by-updated', 'updatedAt');
      },
    });
  }
  return dbPromise;
}

export async function loadAllProjects(): Promise<Project[]> {
  const db = await getDB();
  return db.getAllFromIndex('projects', 'by-updated');
}

export async function loadProject(id: string): Promise<Project | undefined> {
  const db = await getDB();
  return db.get('projects', id);
}

export async function persistProject(project: Project): Promise<void> {
  const db = await getDB();
  await db.put('projects', project);
}

export async function removeProject(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('projects', id);
}

export function projectToMeta(project: Project): ProjectMeta {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    updatedAt: project.updatedAt,
    createdAt: project.createdAt,
    diagramCount: project.diagrams.length,
  };
}

export function metaFromProjects(projects: Project[]): ProjectMeta[] {
  return projects
    .map(projectToMeta)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}
