import { areStructurallyEqual } from '../commands/equality';
import type {
  BatchDocumentCommand as BatchCommand,
  DocumentCommand,
  InsertNodeCommand,
  SetNodeCommand,
} from '../commands/types';
import type { JsonObject } from '../document/json';
import type { SceneNode, ScenePage } from '../document/types';
import type { Point2d } from '../geometry/types';
import { createShapeNode, nextNodeZIndex } from './shapeNode';

export interface D2GridConfig {
  readonly rows?: number;
  readonly columns?: number;
  readonly gridGap?: number;
  readonly verticalGap?: number;
  readonly horizontalGap?: number;
  readonly dominant: 'rows' | 'columns';
}

/** Create a Grid diagram container + initial child cells arranged according to D2 grid rules. */
export function createD2GridDiagramCommands(
  page: ScenePage,
  options: { readonly at: Point2d; readonly mintId: (prefix: string) => string; readonly label?: string },
): { readonly containerId: string; readonly command: BatchCommand } {
  const containerId = options.mintId('node');
  const grid: D2GridConfig = { rows: 2, gridGap: 16, dominant: 'rows' };
  const padX = 24;
  const padTop = 52;
  const padBottom = 24;
  const cellW = 140;
  const cellH = 68;
  const gap = grid.gridGap ?? 16;
  const containerSize = {
    width: padX * 2 + cellW * 2 + gap,
    height: padTop + padBottom + cellH * 2 + gap,
  };
  const container: SceneNode = {
    id: containerId,
    kind: 'section',
    parentId: null,
    layerId: page.layers[0]?.id ?? 'default',
    zIndex: nextNodeZIndex(page),
    transform: { translation: { ...options.at }, rotationRadians: 0, scale: { x: 1, y: 1 } },
    size: containerSize,
    content: {
      label: options.label ?? 'Grid',
      d2Kind: 'grid',
      d2Grid: grid as unknown as JsonObject,
    },
    appearance: {},
    ports: [],
    metadata: {},
    extensions: {},
  };

  const cmds: InsertNodeCommand[] = [
    { kind: 'insert-node', id: `grid:${containerId}`, label: 'Add grid diagram', pageId: page.id, index: page.nodes.length, node: container },
  ];
  const cellNames = ['Cell 1', 'Cell 2', 'Cell 3', 'Cell 4'];
  cellNames.forEach((name, idx) => {
    const row = Math.floor(idx / 2);
    const col = idx % 2;
    const cellId = options.mintId('node');
    const cellBase = createShapeNode(page, {
      kind: 'rectangle',
      id: cellId,
      at: { x: padX + col * (cellW + gap), y: padTop + row * (cellH + gap) },
      size: { width: cellW, height: cellH },
      label: name,
    });
    const cell: SceneNode = { ...cellBase, parentId: containerId, zIndex: container.zIndex + 1 + idx };
    cmds.push({ kind: 'insert-node', id: `grid-cell:${cellId}`, label: 'Add grid cell', pageId: page.id, index: page.nodes.length + 1 + idx, node: cell });
  });

  return {
    containerId,
    command: { kind: 'batch', id: `create-grid:${containerId}`, label: 'Add grid diagram', commands: cmds },
  };
}

export function gridConfigOfNode(node: SceneNode): D2GridConfig {
  const raw = (node.content.d2Grid ?? {}) as JsonObject;
  return {
    ...(typeof raw.rows === 'number' ? { rows: raw.rows } : {}),
    ...(typeof raw.columns === 'number' ? { columns: raw.columns } : {}),
    ...(typeof raw.gridGap === 'number' ? { gridGap: raw.gridGap } : {}),
    ...(typeof raw.verticalGap === 'number' ? { verticalGap: raw.verticalGap } : {}),
    ...(typeof raw.horizontalGap === 'number' ? { horizontalGap: raw.horizontalGap } : {}),
    dominant: raw.dominant === 'columns' ? 'columns' : 'rows',
  };
}

function layoutGridNodes(
  container: SceneNode,
  children: readonly SceneNode[],
  grid: D2GridConfig,
): { readonly container: SceneNode; readonly children: readonly SceneNode[] } {
  const count = Math.max(1, children.length);
  let cols: number;
  let rows: number;
  if (grid.dominant === 'columns' && grid.columns && grid.columns > 0) {
    cols = grid.columns;
    rows = grid.rows && grid.rows > 0 ? grid.rows : Math.max(1, Math.ceil(count / cols));
  } else if (grid.dominant === 'rows' && grid.rows && grid.rows > 0) {
    rows = grid.rows;
    cols = grid.columns && grid.columns > 0 ? grid.columns : Math.max(1, Math.ceil(count / rows));
  } else {
    cols = Math.max(1, Math.ceil(Math.sqrt(count)));
    rows = Math.max(1, Math.ceil(count / cols));
  }

  const hGap = grid.horizontalGap ?? grid.gridGap ?? 16;
  const vGap = grid.verticalGap ?? grid.gridGap ?? 16;
  const padX = 24;
  const padTop = 52;
  const padBottom = 24;
  const cellW = children.reduce((max, c) => Math.max(max, c.size.width), 140);
  const cellH = children.reduce((max, c) => Math.max(max, c.size.height), 68);

  const positioned = children.map((child, idx) => {
    const col = grid.dominant === 'columns' ? Math.floor(idx / rows) : idx % cols;
    const row = grid.dominant === 'columns' ? idx % rows : Math.floor(idx / cols);
    return {
      ...child,
      transform: {
        ...child.transform,
        translation: { x: padX + col * (cellW + hGap), y: padTop + row * (cellH + vGap) },
      },
    };
  });

  const maxCol = positioned.reduce((m, _, idx) => Math.max(m, grid.dominant === 'columns' ? Math.floor(idx / rows) : idx % cols), 0) + 1;
  const maxRow = positioned.reduce((m, _, idx) => Math.max(m, grid.dominant === 'columns' ? idx % rows : Math.floor(idx / cols)), 0) + 1;
  const finalCols = Math.max(maxCol, grid.dominant === 'columns' && grid.columns ? grid.columns : maxCol);
  const finalRows = Math.max(maxRow, grid.dominant === 'rows' && grid.rows ? grid.rows : maxRow);

  const cleanGrid: JsonObject = {
    ...(typeof grid.rows === 'number' && grid.rows > 0 ? { rows: Math.round(grid.rows) } : {}),
    ...(typeof grid.columns === 'number' && grid.columns > 0 ? { columns: Math.round(grid.columns) } : {}),
    ...(typeof grid.gridGap === 'number' && grid.gridGap >= 0 ? { gridGap: Math.round(grid.gridGap) } : {}),
    ...(typeof grid.verticalGap === 'number' && grid.verticalGap >= 0 ? { verticalGap: Math.round(grid.verticalGap) } : {}),
    ...(typeof grid.horizontalGap === 'number' && grid.horizontalGap >= 0 ? { horizontalGap: Math.round(grid.horizontalGap) } : {}),
    dominant: grid.dominant,
  };

  return {
    container: {
      ...container,
      size: {
        width: Math.max(240, padX * 2 + finalCols * cellW + Math.max(0, finalCols - 1) * hGap),
        height: Math.max(160, padTop + padBottom + finalRows * cellH + Math.max(0, finalRows - 1) * vGap),
      },
      content: { ...container.content, d2Grid: cleanGrid },
    },
    children: positioned,
  };
}

export function buildUpdateD2GridCommand(
  page: ScenePage,
  containerId: string,
  grid: D2GridConfig,
): DocumentCommand | null {
  const container = page.nodes.find((n) => n.id === containerId);
  if (!container || container.content.d2Kind !== 'grid') return null;
  const children = page.nodes.filter((n) => n.parentId === containerId).sort((a, b) => a.zIndex - b.zIndex);
  const laid = layoutGridNodes(container, children, grid);
  const commands: SetNodeCommand[] = [];
  if (!areStructurallyEqual(container, laid.container)) {
    commands.push({ kind: 'set-node', id: `grid-cfg:${containerId}`, label: 'Update grid layout', pageId: page.id, before: container, after: laid.container });
  }
  children.forEach((before, idx) => {
    const after = laid.children[idx]!;
    if (!areStructurallyEqual(before, after)) {
      commands.push({ kind: 'set-node', id: `grid-pos:${before.id}`, label: 'Update grid layout', pageId: page.id, before, after });
    }
  });
  return commands.length > 0 ? { kind: 'batch', id: `grid-update:${containerId}`, label: 'Update grid layout', commands } : null;
}

export function buildAddD2GridCellCommand(
  page: ScenePage,
  containerId: string,
  mintId: (prefix: string) => string,
): DocumentCommand | null {
  const container = page.nodes.find((n) => n.id === containerId);
  if (!container || container.content.d2Kind !== 'grid') return null;
  const existing = page.nodes.filter((n) => n.parentId === containerId).sort((a, b) => a.zIndex - b.zIndex);
  const cellId = mintId('node');
  const newCellBase = createShapeNode(page, {
    kind: 'rectangle',
    id: cellId,
    at: { x: 24, y: 52 },
    size: { width: 140, height: 68 },
    label: `Cell ${existing.length + 1}`,
  });
  const newCell: SceneNode = { ...newCellBase, parentId: containerId, zIndex: nextNodeZIndex(page) };
  const laid = layoutGridNodes(container, [...existing, newCell], gridConfigOfNode(container));
  const commands: DocumentCommand[] = [];
  if (!areStructurallyEqual(container, laid.container)) {
    commands.push({ kind: 'set-node', id: `grid-grow:${containerId}`, label: 'Add grid cell', pageId: page.id, before: container, after: laid.container });
  }
  existing.forEach((before, idx) => {
    const after = laid.children[idx]!;
    if (!areStructurallyEqual(before, after)) {
      commands.push({ kind: 'set-node', id: `grid-relayout:${before.id}`, label: 'Add grid cell', pageId: page.id, before, after });
    }
  });
  commands.push({ kind: 'insert-node', id: `grid-add:${cellId}`, label: 'Add grid cell', pageId: page.id, index: page.nodes.length, node: laid.children[laid.children.length - 1]! });
  return { kind: 'batch', id: `grid-add-cell:${containerId}`, label: 'Add grid cell', commands };
}
