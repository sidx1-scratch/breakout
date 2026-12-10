import { memo } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
  type EdgeProps,
} from '@xyflow/react';
import type { BreakoutEdge } from '../../types';
import { useAppStore } from '../../store/useAppStore';

function BreakoutEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  selected,
  data,
  animated,
}: EdgeProps<BreakoutEdge>) {
  const style = data?.style ?? 'curved';
  const pathArgs = { sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition };
  const [path, labelX, labelY] =
    style === 'straight'
      ? getStraightPath({ sourceX, sourceY, targetX, targetY })
      : style === 'orthogonal'
        ? getSmoothStepPath({ ...pathArgs, borderRadius: 14, offset: 22 })
        : getBezierPath({ ...pathArgs, curvature: 0.32 });

  const color = data?.color ?? '#7aa7ff';
  const width = data?.strokeWidth ?? 1.75;
  const label = data?.label?.trim() ?? '';
  const protocol = data?.protocol?.trim() ?? '';
  const relationship = data?.relationship?.trim() ?? '';
  const flowAnimated = Boolean(data?.animated ?? animated);
  const dimmed = Boolean(data?.scopeDimmed);

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        interactionWidth={24}
        className={flowAnimated ? 'breakout-edge-path is-animated' : 'breakout-edge-path'}
        style={{
          stroke: selected ? '#dbe8ff' : color,
          strokeWidth: selected ? Math.max(2.5, width + 0.75) : width,
          strokeDasharray: flowAnimated ? '6 6' : data?.dashed ? '7 6' : undefined,
          filter: selected ? 'drop-shadow(0 0 6px rgba(122, 167, 255, 0.6))' : undefined,
          opacity: flowAnimated ? 0.95 : 1,
        }}
      />
      {(label || protocol) && !dimmed && (
        <EdgeLabelRenderer>
          <button
            type="button"
            className={`breakout-edge-label nodrag nopan${selected ? ' is-selected' : ''}`}
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              borderColor: selected ? '#dbe8ff' : `${color}66`,
            }}
            title={relationship ? `${protocol} · ${relationship}` : protocol}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              useAppStore.getState().selectEntities([], [id]);
            }}
            onDoubleClick={(event) => {
              event.stopPropagation();
              const store = useAppStore.getState();
              store.selectEntities([], [id]);
              if (!store.ui.propertiesOpen) store.toggleProperties();
            }}
          >
            {label ? <span className="breakout-edge-label-text">{label}</span> : null}
            {protocol ? (
              <span className="breakout-edge-label-protocol" style={{ color }}>
                {protocol}
              </span>
            ) : null}
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const BreakoutEdgeView = memo(BreakoutEdgeComponent);
