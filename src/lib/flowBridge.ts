import type { ReactFlowInstance } from '@xyflow/react';
import type { BreakoutEdge, BreakoutNode } from '../types';

let flowInstance: ReactFlowInstance<BreakoutNode, BreakoutEdge> | null = null;
let canvasElement: HTMLElement | null = null;

export function registerFlowInstance(instance: ReactFlowInstance<BreakoutNode, BreakoutEdge> | null): void {
  flowInstance = instance;
}

export function registerCanvasElement(element: HTMLElement | null): void {
  canvasElement = element;
}

export function getFlowInstance(): ReactFlowInstance<BreakoutNode, BreakoutEdge> | null {
  return flowInstance;
}

export function getCanvasCenterClientPosition(): { x: number; y: number } {
  if (canvasElement) {
    const rect = canvasElement.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
}

export function getCanvasCenterFlowPosition(): { x: number; y: number } {
  const instance = flowInstance;
  if (!instance) return { x: 0, y: 0 };
  return instance.screenToFlowPosition(getCanvasCenterClientPosition());
}
