import { Position, getBezierPath, getSmoothStepPath, getStraightPath } from '@xyflow/react';
import { jsPDF } from 'jspdf';
import type {
  BreakoutEdge,
  BreakoutNode,
  Diagram,
  KeyValueEntry,
  PortSide,
  Project,
} from '../types';
import { NODE_KINDS } from '../constants';
import {
  findPort,
  getAbsoluteRect,
  getPortCoordinates,
  nodeHeight,
  nodeWidth,
} from './graph';
import { downloadBlob, slugify } from './id';

const BACKGROUND = '#0a0f15';
const CARD = '#0e151f';
const TEXT = '#e6edf7';
const MUTED = '#8b9bb0';
const BORDER = 'rgba(255,255,255,0.1)';
const FONT = "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

const SIDE_POSITION: Record<PortSide, Position> = {
  left: Position.Left,
  right: Position.Right,
  top: Position.Top,
  bottom: Position.Bottom,
};

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function sanitizeId(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function truncate(value: string, max: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

function wrapText(value: string, width: number, fontSize: number, maxLines: number): string[] {
  const text = value.replace(/\s+/g, ' ').trim();
  if (!text) return [];
  const maxChars = Math.max(8, Math.floor(width / (fontSize * 0.54)));
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxChars) {
      current = next;
      continue;
    }
    if (current) lines.push(current);
    current = word.length > maxChars ? `${word.slice(0, maxChars - 1)}…` : word;
    if (lines.length === maxLines) break;
  }
  if (lines.length < maxLines && current) lines.push(current);
  if (lines.length > maxLines) lines.length = maxLines;
  const last = lines[maxLines - 1];
  if (last && lines.length === maxLines) {
    const consumed = lines.join(' ').length;
    if (consumed < text.length - 1) lines[maxLines - 1] = truncate(`${last} …`, maxChars);
  }
  return lines;
}

function glyphForKind(kind: BreakoutNode['data']['kind'], color: string): string {
  const stroke = color;
  const common = `fill="none" stroke="${stroke}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"`;
  switch (kind) {
    case 'database':
      return `<ellipse cx="8" cy="4.4" rx="5.2" ry="2.1" ${common}/><path d="M2.8 4.4v7.2c0 1.2 2.3 2.1 5.2 2.1s5.2-.9 5.2-2.1V4.4" ${common}/><path d="M2.8 8c0 1.2 2.3 2.1 5.2 2.1s5.2-.9 5.2-2.1" ${common}/>`;
    case 'server':
      return `<rect x="2.4" y="2.6" width="11.2" height="4.6" rx="1" ${common}/><rect x="2.4" y="8.8" width="11.2" height="4.6" rx="1" ${common}/><circle cx="5" cy="4.9" r=".55" fill="${stroke}"/><circle cx="5" cy="11.1" r=".55" fill="${stroke}"/>`;
    case 'api':
      return `<path d="M5.3 2.9 2 8l3.3 5.1M10.7 2.9 14 8l-3.3 5.1" ${common}/><circle cx="8" cy="8" r="1.4" ${common}/>`;
    case 'service':
      return `<rect x="2.4" y="2.4" width="4.3" height="4.3" rx="1" ${common}/><rect x="9.3" y="2.4" width="4.3" height="4.3" rx="1" ${common}/><rect x="2.4" y="9.3" width="4.3" height="4.3" rx="1" ${common}/><rect x="9.3" y="9.3" width="4.3" height="4.3" rx="1" ${common}/>`;
    case 'cache':
      return `<path d="M8.6 1.8 3.2 9h4.1l-.6 5.2L12.8 7H8.5l.1-5.2Z" ${common}/>`;
    case 'queue':
      return `<path d="M2 5.2h7.5M2 8h5.5M2 10.8h7.5" ${common}/><path d="m10.8 7 3.2 3-3.2 3" ${common}/>`;
    case 'storage':
      return `<rect x="2.4" y="2.4" width="11.2" height="4.4" rx="1.4" ${common}/><rect x="2.4" y="9.2" width="11.2" height="4.4" rx="1.4" ${common}/><path d="M5 4.6h.01M5 11.4h.01" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>`;
    case 'network':
      return `<circle cx="8" cy="3.2" r="1.6" ${common}/><circle cx="3.4" cy="12" r="1.6" ${common}/><circle cx="12.6" cy="12" r="1.6" ${common}/><path d="M7.1 4.5 4.2 10.5M8.9 4.5l2.9 6M5 12h6" ${common}/>`;
    case 'security':
      return `<path d="M8 2.1 12.9 4v3.7c0 3.1-2.1 5.3-4.9 6.2-2.8-.9-4.9-3.1-4.9-6.2V4L8 2.1Z" ${common}/><path d="m5.9 7.9 1.4 1.4 2.8-2.8" ${common}/>`;
    case 'hardware':
      return `<rect x="3.6" y="3.6" width="8.8" height="8.8" rx="1.3" ${common}/><rect x="6.2" y="6.2" width="3.6" height="3.6" rx=".7" ${common}/><path d="M6 1.7v1.9M10 1.7v1.9M6 12.4v1.9M10 12.4v1.9M1.7 6h1.9M1.7 10h1.9M12.4 6h1.9M12.4 10h1.9" ${common}/>`;
    case 'client':
      return `<rect x="1.8" y="2.8" width="12.4" height="8.2" rx="1.2" ${common}/><path d="M5.4 13.6h5.2M8 11v2.6" ${common}/>`;
    case 'cloud':
      return `<path d="M4.3 11.7a3 3 0 0 1-.2-6 4.2 4.2 0 0 1 8 .5 2.8 2.8 0 0 1-.4 5.5H4.3Z" ${common}/>`;
    case 'subsystem':
      return `<rect x="1.8" y="1.8" width="12.4" height="12.4" rx="2.2" ${common}/><rect x="4.6" y="4.6" width="6.8" height="6.8" rx="1.2" ${common}/><path d="M8 4.6v6.8M4.6 8h6.8" ${common} opacity=".5"/>`;
    default:
      return `<path d="M8 1.9l5.4 3.1v6L8 14.1 2.6 11V5L8 1.9Z" ${common}/><path d="M8 6.1 5.4 7.6v3L8 12.1l2.6-1.5v-3L8 6.1Z" ${common} opacity=".7"/>`;
  }
}

function nodeIcon(kind: BreakoutNode['data']['kind'], color: string, x: number, y: number, size: number): string {
  const glyphSize = 16;
  const scale = (size / glyphSize).toFixed(2);
  return `<g transform="translate(${x} ${y})"><rect width="${size}" height="${size}" rx="${(size * 0.28).toFixed(1)}" fill="${color}" fill-opacity="0.14" stroke="${color}" stroke-opacity="0.28"/><g transform="scale(${scale})" transform-origin="0 0">${glyphForKind(kind, color)}</g></g>`;
}

function renderMetadata(entries: KeyValueEntry[], limit = 2): string {
  return entries
    .filter((entry) => entry.key.trim())
    .slice(0, limit)
    .map((entry) => `${entry.key}: ${entry.value}`)
    .join(' · ');
}

interface EdgeGeometry {
  path: string;
  labelX: number;
  labelY: number;
  color: string;
  markerId: string;
}

function edgeGeometry(edge: BreakoutEdge, nodes: BreakoutNode[]): EdgeGeometry | null {
  const sourceNode = nodes.find((node) => node.id === edge.source);
  const targetNode = nodes.find((node) => node.id === edge.target);
  if (!sourceNode || !targetNode) return null;
  const sourceRect = getAbsoluteRect(nodes, sourceNode);
  const targetRect = getAbsoluteRect(nodes, targetNode);
  const sourcePort = findPort(sourceNode, edge.sourceHandle);
  const targetPort = findPort(targetNode, edge.targetHandle);
  const sourceCoordinates = getPortCoordinates(
    sourceNode.data.ports,
    sourceRect.width,
    sourceRect.height,
    sourceNode.data.isSubsystem,
  );
  const targetCoordinates = getPortCoordinates(
    targetNode.data.ports,
    targetRect.width,
    targetRect.height,
    targetNode.data.isSubsystem,
  );
  const sourcePortCoordinate = sourcePort ? sourceCoordinates.get(sourcePort.id) : undefined;
  const targetPortCoordinate = targetPort ? targetCoordinates.get(targetPort.id) : undefined;
  const sourceX = sourceRect.x + (sourcePortCoordinate?.x ?? sourceRect.width);
  const sourceY = sourceRect.y + (sourcePortCoordinate?.y ?? sourceRect.height / 2);
  const targetX = targetRect.x + (targetPortCoordinate?.x ?? 0);
  const targetY = targetRect.y + (targetPortCoordinate?.y ?? targetRect.height / 2);
  const sourcePosition = SIDE_POSITION[sourcePort?.side ?? 'right'];
  const targetPosition = SIDE_POSITION[targetPort?.side ?? 'left'];
  const style = edge.data?.style ?? 'curved';
  const [path, labelX, labelY] =
    style === 'straight'
      ? getStraightPath({ sourceX, sourceY, targetX, targetY })
      : style === 'orthogonal'
        ? getSmoothStepPath({
            sourceX,
            sourceY,
            sourcePosition,
            targetX,
            targetY,
            targetPosition,
            borderRadius: 14,
            offset: 22,
          })
        : getBezierPath({
            sourceX,
            sourceY,
            sourcePosition,
            targetX,
            targetY,
            targetPosition,
            curvature: 0.32,
          });
  return {
    path,
    labelX,
    labelY,
    color: edge.data?.color ?? '#7aa7ff',
    markerId: `arrow-${sanitizeId(edge.id)}`,
  };
}

export interface DiagramSvgResult {
  svg: string;
  width: number;
  height: number;
}

export function buildDiagramSvg(diagram: Diagram): DiagramSvgResult {
  if (diagram.nodes.length === 0) {
    throw new Error('This diagram is empty. Add some components before exporting.');
  }
  const rects = diagram.nodes.map((node) => ({ node, rect: getAbsoluteRect(diagram.nodes, node) }));
  const minX = Math.min(...rects.map((entry) => entry.rect.x));
  const minY = Math.min(...rects.map((entry) => entry.rect.y));
  const maxX = Math.max(...rects.map((entry) => entry.rect.x + entry.rect.width));
  const maxY = Math.max(...rects.map((entry) => entry.rect.y + entry.rect.height));
  const padding = 72;
  const width = Math.max(560, Math.ceil(maxX - minX + padding * 2));
  const height = Math.max(360, Math.ceil(maxY - minY + padding * 2));
  const offsetX = padding - minX;
  const offsetY = padding - minY;

  const edges = diagram.edges
    .map((edge) => ({ edge, geometry: edgeGeometry(edge, diagram.nodes) }))
    .filter((entry): entry is { edge: BreakoutEdge; geometry: EdgeGeometry } => entry.geometry !== null);

  const markerDefs = edges
    .map(
      ({ geometry }) => `<marker id="${geometry.markerId}" markerWidth="12" markerHeight="12" refX="8" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L8,4 L0,8 Z" fill="${geometry.color}" opacity="0.95"/></marker>`,
    )
    .join('');

  const edgeLayer = edges
    .map(({ edge, geometry }) => {
      const data = edge.data;
      const dash =
        data?.dashed || data?.animated ? ' stroke-dasharray="7 6"' : '';
      const marker = data?.showArrow !== false ? ` marker-end="url(#${geometry.markerId})"` : '';
      return `<g><path d="${geometry.path}" fill="none" stroke="${geometry.color}" stroke-width="${data?.strokeWidth ?? 1.75}" stroke-linecap="round"${dash}${marker} opacity="0.92"/></g>`;
    })
    .join('');

  // Edge labels live above the node layer so they stay legible even when an
  // edge midpoint sits on top of a card or subsystem boundary.
  const edgeLabelLayer = edges
    .map(({ edge, geometry }) => {
      const data = edge.data;
      const labelText = [data?.label?.trim(), data?.protocol?.trim()].filter(Boolean).join(' · ');
      if (!labelText) return '';
      const labelWidth = Math.min(340, labelText.length * 5.9 + 20);
      return `<g transform="translate(${geometry.labelX.toFixed(1)} ${geometry.labelY.toFixed(1)})"><rect x="${(-labelWidth / 2).toFixed(1)}" y="-10.5" width="${labelWidth.toFixed(1)}" height="21" rx="7" fill="#0b121b" stroke="${geometry.color}" stroke-opacity="0.55"/><text x="0" y="3.5" text-anchor="middle" font-family="${FONT}" font-size="10" fill="#dce7f7">${escapeXml(truncate(labelText, 52))}</text></g>`;
    })
    .join('');

  const nodeLayer = [...rects]
    .sort((a, b) => {
      const depth = (node: BreakoutNode): number => {
        let count = 0;
        let parentId = node.parentId;
        const guard = new Set<string>();
        while (parentId && !guard.has(parentId)) {
          guard.add(parentId);
          count += 1;
          parentId = diagram.nodes.find((entry) => entry.id === parentId)?.parentId;
        }
        return count;
      };
      return depth(a.node) - depth(b.node);
    })
    .map(({ node, rect }) => {
      const data = node.data;
      const meta = NODE_KINDS[data.kind] ?? NODE_KINDS.custom;
      const isSubsystem = data.isSubsystem || data.kind === 'subsystem';
      const nodeW = nodeWidth(node);
      const nodeH = nodeHeight(node);
      const color = data.color || meta.color;
      const x = rect.x + offsetX;
      const y = rect.y + offsetY;
      const headerHeight = isSubsystem ? 64 : 54;
      const iconSize = isSubsystem ? 34 : 28;
      const titleX = isSubsystem ? 60 : 52;
      const titleSize = isSubsystem ? 14.5 : 12.8;
      const descriptionLines = wrapText(data.description || meta.blurb, nodeW - 32, 10, isSubsystem ? 2 : 2);
      const descriptionStart = isSubsystem ? 100 : 82;
      const description = descriptionLines
        .map(
          (line, index) =>
            `<text x="${x + 16}" y="${y + descriptionStart + index * 14.5}" font-family="${FONT}" font-size="10" fill="${MUTED}">${escapeXml(line)}</text>`,
        )
        .join('');
      const metadata = renderMetadata(data.metadata, 2);
      const footerY = y + nodeH - 15;
      const portLabels = data.ports
        .map((port) => {
          const coordinate = getPortCoordinates(data.ports, nodeW, nodeH, isSubsystem).get(port.id);
          if (!coordinate) return '';
          const dot = `<circle cx="${(x + coordinate.x).toFixed(1)}" cy="${(y + coordinate.y).toFixed(1)}" r="4.2" fill="${BACKGROUND}" stroke="${port.direction === 'in' ? '#93b8ff' : '#5ee2a8'}" stroke-width="2"/>`;
          if (port.side === 'left') {
            return `${dot}<text x="${x + 12}" y="${(y + coordinate.y + 3.2).toFixed(1)}" font-family="${FONT}" font-size="9.2" fill="#93a5ba">${escapeXml(truncate(port.name, 20))}</text>`;
          }
          if (port.side === 'right') {
            return `${dot}<text x="${x + nodeW - 12}" y="${(y + coordinate.y + 3.2).toFixed(1)}" text-anchor="end" font-family="${FONT}" font-size="9.2" fill="#93a5ba">${escapeXml(truncate(port.name, 20))}</text>`;
          }
          if (port.side === 'top') {
            return `${dot}<text x="${(x + coordinate.x).toFixed(1)}" y="${y + 18}" text-anchor="middle" font-family="${FONT}" font-size="9" fill="#93a5ba">${escapeXml(truncate(port.name, 16))}</text>`;
          }
          return `${dot}<text x="${(x + coordinate.x).toFixed(1)}" y="${y + nodeH - 9}" text-anchor="middle" font-family="${FONT}" font-size="9" fill="#93a5ba">${escapeXml(truncate(port.name, 16))}</text>`;
        })
        .join('');
      const footer = isSubsystem
        ? `<text x="${x + 16}" y="${footerY}" font-family="${FONT}" font-size="9.2" fill="${MUTED}">${data.ports.length} ports · double-click to open</text>`
        : `<text x="${x + 16}" y="${footerY}" font-family="${FONT}" font-size="9.2" fill="${MUTED}">${data.ports.filter((port) => port.direction === 'in').length} in · ${data.ports.filter((port) => port.direction === 'out').length} out</text><text x="${x + nodeW - 16}" y="${footerY}" text-anchor="end" font-family="${FONT}" font-size="9.2" fill="${MUTED}">${escapeXml(metadata ? truncate(metadata, 34) : meta.shortLabel)}</text>`;
      return `<g><rect x="${x}" y="${y}" width="${nodeW}" height="${nodeH}" rx="12" fill="${CARD}" stroke="${BORDER}"/><rect x="${x}" y="${y}" width="${nodeW}" height="${isSubsystem ? headerHeight + 18 : headerHeight}" rx="12" fill="${color}" fill-opacity="0.055"/><line x1="${x + 1}" y1="${y + 1}" x2="${x + nodeW - 1}" y2="${y + 1}" stroke="${color}" stroke-opacity="0.85" stroke-width="2"/>${nodeIcon(data.kind, color, x + 14, y + 13, iconSize)}<text x="${x + titleX}" y="${y + 29}" font-family="${FONT}" font-size="${titleSize}" font-weight="600" fill="${TEXT}">${escapeXml(truncate(data.label, Math.floor((nodeW - titleX - 16) / 7.2)))}</text><text x="${x + titleX}" y="${y + 43}" font-family="${FONT}" font-size="8.6" font-weight="600" letter-spacing="0.8" fill="${color}">${escapeXml((isSubsystem ? 'SUBSYSTEM' : meta.label).toUpperCase())}</text>${description}${data.ports.length > 0 ? `<line x1="${x + 16}" y1="${y + headerHeight + 8}" x2="${x + nodeW - 16}" y2="${y + headerHeight + 8}" stroke="${BORDER}" stroke-dasharray="2 3"/>` : ''}${portLabels}${footer}${isSubsystem ? `<rect x="${x + 12}" y="${y + 72}" width="${nodeW - 24}" height="${nodeH - 98}" rx="9" fill="${color}" fill-opacity="0.025" stroke="${color}" stroke-opacity="0.13" stroke-dasharray="4 5"/>` : ''}</g>`;
    })
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><pattern id="grid" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.7" fill="#22303f"/></pattern>${markerDefs}</defs><rect width="${width}" height="${height}" fill="${BACKGROUND}"/><rect width="${width}" height="${height}" fill="url(#grid)" opacity="0.55"/>${edgeLayer}${nodeLayer}${edgeLabelLayer}</svg>`;
  return { svg, width, height };
}

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

async function svgToPngDataUrl(svg: string, width: number, height: number, scale = 2): Promise<string> {
  const maxSide = 9000;
  const actualScale = Math.min(scale, maxSide / Math.max(width, height));
  const image = new Image();
  image.decoding = 'sync';
  const loaded = new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('The diagram image could not be rendered.'));
  });
  image.src = svgToDataUrl(svg);
  await loaded;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * actualScale));
  canvas.height = Math.max(1, Math.round(height * actualScale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Your browser does not support canvas rendering.');
  context.scale(actualScale, actualScale);
  context.drawImage(image, 0, 0, width, height);
  return canvas.toDataURL('image/png');
}

function fileBase(project: Project, diagram: Diagram): string {
  return `${slugify(project.name)}-${slugify(diagram.name)}`;
}

export async function exportDiagramSvg(project: Project, diagram: Diagram): Promise<void> {
  const { svg } = buildDiagramSvg(diagram);
  downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `${fileBase(project, diagram)}.svg`);
}

export async function exportDiagramPng(project: Project, diagram: Diagram): Promise<void> {
  const { svg, width, height } = buildDiagramSvg(diagram);
  const dataUrl = await svgToPngDataUrl(svg, width, height, 2);
  const response = await fetch(dataUrl);
  downloadBlob(await response.blob(), `${fileBase(project, diagram)}.png`);
}

export async function exportDiagramPdf(project: Project, diagram: Diagram): Promise<void> {
  const { svg, width, height } = buildDiagramSvg(diagram);
  const dataUrl = await svgToPngDataUrl(svg, width, height, 2);
  const orientation = width >= height ? 'landscape' : 'portrait';
  const pdf = new jsPDF({ orientation, unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 34;
  const headerHeight = 48;
  pdf.setFillColor(10, 15, 21);
  pdf.rect(0, 0, pageWidth, pageHeight, 'F');
  pdf.setTextColor(230, 237, 247);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text(diagram.name || 'System diagram', margin, margin + 6);
  pdf.setFontSize(9.5);
  pdf.setTextColor(139, 155, 176);
  pdf.setFont('helvetica', 'normal');
  pdf.text(`${project.name} · exported ${new Date().toLocaleDateString()}`, margin, margin + 21);
  const availableWidth = pageWidth - margin * 2;
  const availableHeight = pageHeight - margin * 2 - headerHeight;
  const scale = Math.min(availableWidth / width, availableHeight / height);
  const imageWidth = width * scale;
  const imageHeight = height * scale;
  const x = (pageWidth - imageWidth) / 2;
  const y = margin + headerHeight + (availableHeight - imageHeight) / 2;
  pdf.addImage(dataUrl, 'PNG', x, y, imageWidth, imageHeight, undefined, 'FAST');
  pdf.save(`${fileBase(project, diagram)}.pdf`);
}
