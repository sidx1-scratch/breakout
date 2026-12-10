import { useCallback, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { exportDiagramPdf, exportDiagramPng, exportDiagramSvg } from '../lib/export';
import { serializeProject } from '../lib/projectFile';
import { downloadBlob, slugify } from '../lib/id';

type ExportKind = 'png' | 'svg' | 'pdf' | 'json';

export function useExportActions() {
  const project = useAppStore((state) => state.project);
  const diagramId = useAppStore((state) => state.diagramId);
  const pushToast = useAppStore((state) => state.pushToast);
  const [busy, setBusy] = useState<ExportKind | null>(null);

  const activeDiagram = project?.diagrams.find((diagram) => diagram.id === diagramId) ?? null;

  const run = useCallback(
    async (kind: ExportKind, action: () => Promise<void> | void) => {
      if (!project) return;
      if (kind !== 'json' && !activeDiagram) {
        pushToast('Nothing to export', {
          message: 'Open a diagram before exporting an image.',
          tone: 'error',
        });
        return;
      }
      setBusy(kind);
      try {
        await action();
        pushToast(
          kind === 'json' ? 'Project exported' : `Exported as ${kind.toUpperCase()}`,
          {
            message:
              kind === 'json'
                ? `“${project.name}” was downloaded as a Breakout JSON file.`
                : `“${activeDiagram?.name}” was saved to your downloads.`,
            tone: 'success',
          },
        );
      } catch (error) {
        console.error('[breakout] export failed', error);
        pushToast('Export failed', {
          message: error instanceof Error ? error.message : 'The diagram could not be rendered.',
          tone: 'error',
        });
      } finally {
        setBusy(null);
      }
    },
    [activeDiagram, project, pushToast],
  );

  const exportPng = useCallback(() => {
    if (!project || !activeDiagram) return;
    void run('png', () => exportDiagramPng(project, activeDiagram));
  }, [activeDiagram, project, run]);

  const exportSvg = useCallback(() => {
    if (!project || !activeDiagram) return;
    void run('svg', () => exportDiagramSvg(project, activeDiagram));
  }, [activeDiagram, project, run]);

  const exportPdf = useCallback(() => {
    if (!project || !activeDiagram) return;
    void run('pdf', () => exportDiagramPdf(project, activeDiagram));
  }, [activeDiagram, project, run]);

  const exportJson = useCallback(() => {
    if (!project) return;
    void run('json', () => {
      const text = serializeProject(project);
      downloadBlob(
        new Blob([text], { type: 'application/json;charset=utf-8' }),
        `${slugify(project.name)}.breakout.json`,
      );
    });
  }, [project, run]);

  return { busy, exportPng, exportSvg, exportPdf, exportJson };
}
