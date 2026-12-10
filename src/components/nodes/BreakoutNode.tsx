import { Fragment, memo } from 'react';
import type { CSSProperties } from 'react';
import { Handle, NodeResizer, Position, type NodeProps } from '@xyflow/react';
import { ArrowUpRight, Layers3 } from 'lucide-react';
import type { BreakoutNode, Port } from '../../types';
import { NODE_KINDS } from '../../constants';
import { getIcon } from '../../lib/icons';
import { getPortCoordinates } from '../../lib/graph';
import { useAppStore } from '../../store/useAppStore';

const POSITION: Record<Port['side'], Position> = {
  left: Position.Left,
  right: Position.Right,
  top: Position.Top,
  bottom: Position.Bottom,
};

function portHandleStyle(port: Port, coordinate: { x: number; y: number }, width: number, height: number) {
  const style: Record<string, string | number> = { background: port.direction === 'in' ? '#93b8ff' : '#5ee2a8' };
  if (port.side === 'left' || port.side === 'right') {
    style.left = port.side === 'left' ? 0 : width;
    style.top = coordinate.y;
    style.right = 'auto';
    style.bottom = 'auto';
  } else {
    style.top = port.side === 'top' ? 0 : height;
    style.left = coordinate.x;
    style.right = 'auto';
    style.bottom = 'auto';
  }
  return style;
}

function portLabelStyle(port: Port, coordinate: { x: number; y: number }) {
  if (port.side === 'left') return { left: 12, top: coordinate.y };
  if (port.side === 'right') return { right: 12, top: coordinate.y };
  if (port.side === 'top') return { left: coordinate.x, top: 8 };
  return { left: coordinate.x, bottom: 8 };
}

function BreakoutNodeComponent({ id, data, selected, width, height }: NodeProps<BreakoutNode>) {
  const enterScope = useAppStore((state) => state.enterScope);
  const beginHistory = useAppStore((state) => state.beginHistory);
  const childCount = useAppStore(
    (state) => state.nodes.filter((node) => node.parentId === id).length,
  );
  const meta = NODE_KINDS[data.kind] ?? NODE_KINDS.custom;
  const Icon = getIcon(data.icon);
  const isSubsystem = data.isSubsystem || data.kind === 'subsystem';
  const nodeWidth = width ?? (isSubsystem ? 620 : 248);
  const nodeHeight = height ?? (isSubsystem ? 380 : 138);
  const coordinates = getPortCoordinates(data.ports, nodeWidth, nodeHeight, isSubsystem);
  const inputs = data.ports.filter((port) => port.direction === 'in').length;
  const outputs = data.ports.length - inputs;

  return (
    <div
      className={`breakout-node${isSubsystem ? ' is-subsystem' : ''}`}
      style={{ '--node-color': data.color || meta.color } as CSSProperties}
      data-testid={`node-${id}`}
      data-kind={data.kind}
    >
      <NodeResizer
        isVisible={Boolean(selected)}
        minWidth={isSubsystem ? 320 : 190}
        minHeight={isSubsystem ? 200 : 100}
        maxWidth={1800}
        maxHeight={1400}
        color="#7aa7ff"
        handleClassName="breakout-resizer-handle"
        lineClassName="breakout-resizer-line"
        onResizeStart={() => beginHistory()}
      />
      <div className="breakout-card">
        <div className="breakout-node-accent" aria-hidden />
        <div className="breakout-node-header">
          <span className="breakout-node-icon" aria-hidden>
            <Icon size={isSubsystem ? 21 : 17} strokeWidth={1.9} />
          </span>
          <div className="breakout-node-heading">
            <h4 className="breakout-node-title" title={data.label}>
              {data.label}
            </h4>
            <span className="breakout-node-kind">
              {isSubsystem ? 'Subsystem' : meta.label}
            </span>
          </div>
          {isSubsystem ? (
            <button
              type="button"
              className="breakout-open-button nodrag nopan"
              onClick={(event) => {
                event.stopPropagation();
                enterScope(id);
              }}
              title="Open subsystem"
            >
              <ArrowUpRight size={15} />
              <span>Open</span>
            </button>
          ) : (
            <span className="breakout-node-mini-badge" title={`${data.ports.length} ports`}>
              {data.ports.length}
            </span>
          )}
        </div>

        {isSubsystem ? (
          <div className="breakout-subsystem-body">
            <p className="breakout-node-description">{data.description || meta.blurb}</p>
            <div className="breakout-subsystem-divider" aria-hidden />
            <div className="breakout-subsystem-footer">
              <span className="breakout-subsystem-count">
                <Layers3 size={13} />
                {childCount} {childCount === 1 ? 'component' : 'components'}
              </span>
              <span className="breakout-subsystem-hint">Double-click to open</span>
            </div>
          </div>
        ) : (
          <>
            {data.description ? (
              <p className="breakout-node-description">{data.description}</p>
            ) : null}
            <div className="breakout-node-footer">
              <span>
                {inputs} in · {outputs} out
              </span>
              {data.metadata.length > 0 || data.custom.length > 0 ? (
                <span>{data.metadata.length + data.custom.length} props</span>
              ) : null}
            </div>
          </>
        )}

        {data.ports.map((port) => {
          const coordinate = coordinates.get(port.id) ?? { x: 0, y: 0, side: port.side };
          const labelStyle = portLabelStyle(port, coordinate);
          return (
            <Fragment key={port.id}>
              <Handle
                id={port.id}
                type={port.direction === 'out' ? 'source' : 'target'}
                position={POSITION[port.side]}
                className={`breakout-handle breakout-handle-${port.direction} breakout-handle-${port.side}`}
                style={portHandleStyle(port, coordinate, nodeWidth, nodeHeight)}
                aria-label={`${port.name} ${port.direction === 'in' ? 'input' : 'output'}`}
              />
              <span
                className={`breakout-port-label breakout-port-label-${port.side} breakout-port-label-${port.direction}`}
                style={labelStyle}
              >
                {port.name}
              </span>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

export const BreakoutNodeView = memo(BreakoutNodeComponent);
