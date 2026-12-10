import { useEffect } from 'react';
import { isEditableTarget } from '../lib/id';
import { useAppStore } from '../store/useAppStore';

function focusLibrarySearch() {
  const state = useAppStore.getState();
  if (!state.ui.libraryOpen) state.toggleLibrary();
  for (const delay of [40, 140, 280]) {
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('breakout:focus-library'));
    }, delay);
  }
}

export function useHotkeys() {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const state = useAppStore.getState();
      const key = event.key;

      if (key === 'Escape') {
        if (state.dialog) {
          state.closeDialog();
          return;
        }
        if (state.selectedNodeIds.length > 0 || state.selectedEdgeIds.length > 0) {
          state.clearSelection();
        }
        return;
      }

      if (state.dialog) return;
      if (isEditableTarget(event.target)) return;

      const mod = event.metaKey || event.ctrlKey;
      const lower = key.toLowerCase();

      if (mod && lower === 'z') {
        event.preventDefault();
        if (event.shiftKey) state.redo();
        else state.undo();
        return;
      }
      if (mod && lower === 'y') {
        event.preventDefault();
        state.redo();
        return;
      }
      if (mod && lower === 'd') {
        event.preventDefault();
        state.duplicateSelection();
        return;
      }
      if (mod && lower === 'g') {
        event.preventDefault();
        state.groupSelection();
        return;
      }
      if (mod && lower === 'a') {
        event.preventDefault();
        state.selectAllInScope();
        return;
      }
      if (mod && lower === 's') {
        event.preventDefault();
        void state.saveNow();
        return;
      }
      if (mod && lower === 'k') {
        event.preventDefault();
        focusLibrarySearch();
        return;
      }
      if (mod && lower === 'b') {
        event.preventDefault();
        state.toggleLibrary();
        return;
      }
      if (mod && key === '\\') {
        event.preventDefault();
        state.toggleProperties();
        return;
      }
      if (key === 'Delete' || key === 'Backspace') {
        event.preventDefault();
        state.deleteSelection();
        return;
      }
      if (key === 'Enter') {
        if (state.selectedNodeIds.length === 1 && state.selectedEdgeIds.length === 0) {
          const node = state.nodes.find((entry) => entry.id === state.selectedNodeIds[0]);
          if (node?.data.isSubsystem) {
            event.preventDefault();
            state.enterScope(node.id);
          }
        }
        return;
      }
      if (key === '?') {
        event.preventDefault();
        state.openDialog({ kind: 'shortcuts' });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}
