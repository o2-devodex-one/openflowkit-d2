import type { DslDiagnostic } from '../ast';
import { D2_ARROWHEAD_SET, type D2ArrowheadShape, type D2ConnectionOp } from './d2Catalog';
import {
  BLOCK_MARK,
  D2_RESERVED_FIELDS,
  D2StatementReader,
  plainSeg,
  QUOTED_MARK,
  type D2Item,
} from './d2StatementReader';

export interface ParsedNode {
  readonly path: string;
  readonly key: string;
  readonly parentPath: string | null;
  label?: string;
  hasExplicitLabel?: boolean;
  shape?: string;
  blockLang?: string;
  blockSource?: string;
  icon?: string;
  width?: number;
  height?: number;
  style: Record<string, string | number | boolean>;
  rows: { name: string; type: string; constraints: string[] }[];
  classMembers: { key: string; type: string }[];
  grid?: { rows?: number; columns?: number; gridGap?: number; verticalGap?: number; horizontalGap?: number; dominant?: 'rows' | 'columns' };
  sequenceNotes: { actorPath: string; text: string; order: number }[];
  childOrder: string[];
}

export interface ParsedEdge {
  readonly from: string;
  readonly to: string;
  readonly op: D2ConnectionOp;
  readonly scopePath: string | null;
  readonly order: number;
  label?: string;
  style: Record<string, string | number | boolean>;
  sourceArrowhead?: { shape?: D2ArrowheadShape; filled?: boolean; label?: string };
  targetArrowhead?: { shape?: D2ArrowheadShape; filled?: boolean; label?: string };
}

function parseScalarBool(v: string | undefined): boolean | undefined {
  if (v === 'true') return true;
  if (v === 'false') return false;
  return undefined;
}

function parseNum(v: string | undefined): number | undefined {
  if (!v) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

export function parseD2Ast(text: string): {
  nodes: Map<string, ParsedNode>;
  edges: ParsedEdge[];
  rootOrder: string[];
  problems: DslDiagnostic[];
} {
  const reader = new D2StatementReader(text);
  const problems: DslDiagnostic[] = [];
  let items: D2Item[];
  try {
    items = reader.items();
  } catch (err) {
    problems.push({ code: 'E200', severity: 'error', line: 1, col: 1, endCol: 2, message: err instanceof Error ? err.message : 'Parse error', source: 'parse' });
    return { nodes: new Map(), edges: [], rootOrder: [], problems };
  }
  for (const p of reader.problems) {
    problems.push({ code: 'W200', severity: 'warning', line: p.line, col: 1, endCol: 2, message: p.message, source: 'parse' });
  }

  const nodes = new Map<string, ParsedNode>();
  const edges: ParsedEdge[] = [];
  const rootOrder: string[] = [];
  let seqEdgeCounter = 0;

  const ensureNode = (segments: readonly string[]): ParsedNode | null => {
    if (segments.length === 0) return null;
    let parentPath: string | null = null;
    let node: ParsedNode | null = null;
    for (let depth = 1; depth <= segments.length; depth++) {
      const key = plainSeg(segments[depth - 1]!);
      const fullPath = segments.slice(0, depth).map(plainSeg).join('.');
      node = nodes.get(fullPath) ?? null;
      if (!node) {
        node = {
          path: fullPath,
          key,
          parentPath,
          style: {},
          rows: [],
          classMembers: [],
          sequenceNotes: [],
          childOrder: [],
        };
        nodes.set(fullPath, node);
        if (parentPath) nodes.get(parentPath)?.childOrder.push(fullPath);
        else rootOrder.push(fullPath);
      }
      parentPath = fullPath;
    }
    return node;
  };

  const resolveScope = (scope: readonly string[], segments: readonly string[]): string[] | null => {
    const out = [...scope];
    for (const seg of segments) {
      if (seg === '_') {
        if (out.pop() === undefined) return null;
      } else {
        out.push(plainSeg(seg));
      }
    }
    return out;
  };

  const applyStyle = (target: Record<string, string | number | boolean>, key: string, rawVal: string | undefined): void => {
    if (rawVal === undefined) return;
    const k = key.toLowerCase();
    if (k === 'fill' || k === 'stroke' || k === 'font-color' || k === 'fill-pattern' || k === 'font' || k === 'text-transform') {
      target[k] = rawVal;
    } else if (k === 'stroke-width' || k === 'stroke-dash' || k === 'border-radius' || k === 'font-size' || k === 'opacity') {
      const n = parseNum(rawVal);
      if (n !== undefined) target[k] = n;
    } else if (k === 'shadow' || k === '3d' || k === 'multiple' || k === 'double-border' || k === 'bold' || k === 'italic' || k === 'underline' || k === 'animated' || k === 'filled') {
      const b = parseScalarBool(rawVal);
      if (b !== undefined) target[k] = b;
    }
  };

  const applyArrowhead = (
    edge: ParsedEdge,
    side: 'source-arrowhead' | 'target-arrowhead',
    rest: readonly string[],
    item: D2Item,
  ): void => {
    const current = (side === 'source-arrowhead' ? edge.sourceArrowhead : edge.targetArrowhead) ?? {};
    const next = { ...current };
    if (rest.length === 0) {
      if (item.value) next.label = item.value;
      if (item.block) {
        for (const child of item.block) {
          const ck = child.paths[0]?.map((s) => plainSeg(s).toLowerCase()).join('.') ?? '';
          if (ck === 'shape' && child.value && D2_ARROWHEAD_SET.has(child.value.toLowerCase())) {
            next.shape = child.value.toLowerCase() as D2ArrowheadShape;
          } else if (ck === 'label' && child.value) {
            next.label = child.value;
          } else if (ck === 'style.filled') {
            const b = parseScalarBool(child.value);
            if (b !== undefined) next.filled = b;
          } else if (ck === 'style' && child.block) {
            for (const sc of child.block) {
              if (plainSeg(sc.paths[0]?.[0] ?? '').toLowerCase() === 'filled') {
                const b = parseScalarBool(sc.value);
                if (b !== undefined) next.filled = b;
              }
            }
          }
        }
      }
    } else if (rest[0]?.toLowerCase() === 'shape' && item.value && D2_ARROWHEAD_SET.has(item.value.toLowerCase())) {
      next.shape = item.value.toLowerCase() as D2ArrowheadShape;
    } else if (rest[0]?.toLowerCase() === 'label' && item.value) {
      next.label = item.value;
    } else if (rest.join('.').toLowerCase() === 'style.filled') {
      const b = parseScalarBool(item.value);
      if (b !== undefined) next.filled = b;
    }
    if (side === 'source-arrowhead') edge.sourceArrowhead = next;
    else edge.targetArrowhead = next;
  };

  const applyField = (node: ParsedNode | null, fieldPath: readonly string[], item: D2Item): void => {
    if (!node) return;
    const head = plainSeg(fieldPath[0] ?? '').toLowerCase();
    const rest = fieldPath.slice(1);
    const val = item.value?.startsWith(BLOCK_MARK) ? item.value.slice(1) : item.value;

    if (head === 'shape' && val) { node.shape = val.toLowerCase(); return; }
    if (head === 'label' && val !== undefined) { node.label = val; node.hasExplicitLabel = true; return; }
    if (head === 'icon' && val) { node.icon = val; return; }
    if (head === 'width') { const n = parseNum(val); if (n !== undefined) node.width = n; return; }
    if (head === 'height') { const n = parseNum(val); if (n !== undefined) node.height = n; return; }
    if (head === 'grid-rows' || head === 'grid-columns' || head === 'grid-gap' || head === 'vertical-gap' || head === 'horizontal-gap') {
      const n = parseNum(val);
      if (n === undefined) return;
      node.grid = node.grid ?? {};
      if (head === 'grid-rows') {
        node.grid.rows = Math.max(1, Math.round(n));
        if (!node.grid.dominant) node.grid.dominant = 'rows';
      } else if (head === 'grid-columns') {
        node.grid.columns = Math.max(1, Math.round(n));
        if (!node.grid.dominant) node.grid.dominant = 'columns';
      } else if (head === 'grid-gap') node.grid.gridGap = Math.max(0, Math.round(n));
      else if (head === 'vertical-gap') node.grid.verticalGap = Math.max(0, Math.round(n));
      else node.grid.horizontalGap = Math.max(0, Math.round(n));
      return;
    }
    if (head === 'style') {
      if (rest.length > 0) applyStyle(node.style, rest.join('.'), val);
      if (item.block) {
        for (const child of item.block) {
          applyStyle(node.style, child.paths[0]?.map(plainSeg).join('.') ?? '', child.value);
        }
      }
    }
  };

  const walk = (list: readonly D2Item[], scope: readonly string[]): void => {
    for (const item of list) {
      if (item.ops.length > 0) {
        if (item.paths.some((p) => p.some((s) => s.includes('*')))) continue;
        const resolved = item.paths.map((p) => resolveScope(scope, p));
        if (resolved.some((r) => !r || r.length === 0)) continue;
        const ends = resolved as string[][];
        for (const end of ends) ensureNode(end);
        for (let i = 0; i < item.ops.length; i++) {
          const edge: ParsedEdge = {
            from: ends[i]!.join('.'),
            to: ends[i + 1]!.join('.'),
            op: item.ops[i]!,
            scopePath: scope.length ? scope.join('.') : null,
            order: ++seqEdgeCounter,
            ...(item.value !== undefined ? { label: item.value.startsWith(BLOCK_MARK) ? item.value.slice(1) : item.value } : {}),
            style: {},
          };
          if (item.block) {
            for (const entry of item.block) {
              const segs = entry.paths[0] ?? [];
              const first = plainSeg(segs[0] ?? '').toLowerCase();
              const rest = segs.slice(1);
              if (first === 'label' && entry.value !== undefined) edge.label = entry.value;
              else if (first === 'style') {
                if (rest.length > 0) applyStyle(edge.style, rest.join('.'), entry.value);
                if (entry.block) {
                  for (const child of entry.block) {
                    applyStyle(edge.style, child.paths[0]?.map(plainSeg).join('.') ?? '', child.value);
                  }
                }
              } else if (first === 'source-arrowhead' || first === 'target-arrowhead') {
                applyArrowhead(edge, first, rest, entry);
              }
            }
          }
          edges.push(edge);
        }
        continue;
      }

      const segs = item.paths[0] ?? [];
      if (segs.some((s) => s.includes('*'))) continue;
      const reservedIdx = segs.findIndex((s) => !s.startsWith(QUOTED_MARK) && D2_RESERVED_FIELDS.has(plainSeg(s).toLowerCase()));
      const nodeSegs = reservedIdx === -1 ? segs : segs.slice(0, reservedIdx);
      const resolved = resolveScope(scope, nodeSegs);
      if (!resolved) continue;

      if (reservedIdx !== -1) {
        const node = resolved.length ? ensureNode(resolved) : null;
        applyField(node, segs.slice(reservedIdx), item);
        continue;
      }

      const parentPath = resolved.length > 1 ? resolved.slice(0, -1).join('.') : null;
      const parentNode = parentPath ? nodes.get(parentPath) : undefined;
      const leafKey = plainSeg(resolved[resolved.length - 1]!);

      if (parentNode?.shape === 'sql_table') {
        const constraintVal = item.block?.find((c) => plainSeg(c.paths[0]?.[0] ?? '').toLowerCase() === 'constraint')?.value ?? '';
        const constraints = constraintVal.replace(/[[\]]/g, '').split(/[;,\s]+/).map((s) => s.trim()).filter(Boolean);
        parentNode.rows.push({ name: leafKey, type: item.value ?? '', constraints });
        continue;
      }
      if (parentNode?.shape === 'class') {
        parentNode.classMembers.push({ key: leafKey, type: item.value ?? '' });
        continue;
      }
      if (parentNode && parentNode.parentPath && nodes.get(parentNode.parentPath)?.shape === 'sequence_diagram' && segs[resolved.length - 1 - scope.length]?.startsWith(QUOTED_MARK) && !item.block && item.value === undefined) {
        const seqNode = nodes.get(parentNode.parentPath)!;
        seqNode.sequenceNotes.push({ actorPath: parentNode.path, text: leafKey, order: ++seqEdgeCounter });
        continue;
      }

      const node = ensureNode(resolved)!;
      if (item.value !== undefined) {
        if (item.value.startsWith(BLOCK_MARK)) {
          node.blockSource = item.value.slice(1);
          node.blockLang = item.blockLang ?? 'md';
          node.label = node.blockSource;
          node.hasExplicitLabel = true;
        } else {
          node.label = item.value;
          node.hasExplicitLabel = true;
        }
      }
      if (item.block) {
        const shapeItem = item.block.find((c) => c.paths[0]?.length === 1 && plainSeg(c.paths[0][0]!).toLowerCase() === 'shape');
        if (shapeItem) applyField(node, ['shape'], shapeItem);
        walk(item.block.filter((c) => c !== shapeItem), resolved);
      }
    }
  };

  walk(items, []);
  return { nodes, edges, rootOrder, problems };
}
