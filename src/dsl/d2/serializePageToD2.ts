import type { JsonObject } from '../../opencanvas/domain/document/json';
import type { ScenePage } from '../../opencanvas/domain/document/types';
import { resolveClassEntityNodePresentation } from '../../opencanvas/domain/nodes/classEntityNodePresentation';
import { d2CategoryOfNode, nodeD2IconUrl, toD2Shape, type D2Shape } from './d2Catalog';
import {
  appendStyleBlock,
  classMemberType,
  collectNodeStyleLines,
  connectorD2Op,
  emitBlock,
  escapeClassMemberKey,
  formatD2Key,
  formatNodeComments,
  formatPipeBlock,
  quoteD2String,
  serializeConnectorStyle,
  serializeSequenceBlock,
  sqlConstraintText,
  uniqueKeyInScope,
} from './d2SerializeHelpers';

const FREEFORM_STROKE_KINDS = new Set(['pen', 'highlighter', 'line', 'arrow']);

/** Serialize an entire ScenePage into valid, clean D2 source code. */
export function serializePageToD2(page: ScenePage, options?: { readonly pages?: readonly ScenePage[] }): string {
  const pages = options?.pages;
  const nodes = page.nodes.filter((n) => !FREEFORM_STROKE_KINDS.has(n.kind));
  if (nodes.length === 0 && page.connectors.length === 0) return '';

  const pathByNodeId = new Map<string, string>();
  const sequenceHandledIds = new Set<string>();
  const lines: string[] = [];

  const serializeScope = (parentId: string | null, parentPath: string, indent: string): string[] => {
    const scopeLines: string[] = [];
    const used = new Set<string>();
    const children = nodes
      .filter((n) => n.parentId === parentId)
      .sort((a, b) => a.zIndex - b.zIndex);

    for (const node of children) {
      if (sequenceHandledIds.has(node.id)) continue;
      const rawLabel = typeof node.content.label === 'string' ? node.content.label.trim() : '';
      const key = uniqueKeyInScope(
        typeof node.metadata.d2Key === 'string' ? node.metadata.d2Key : undefined,
        rawLabel || node.id,
        used,
      );
      const fullPath = parentPath ? `${parentPath}.${formatD2Key(key)}` : formatD2Key(key);
      pathByNodeId.set(node.id, fullPath);

      const category = d2CategoryOfNode(node);
      scopeLines.push(...formatNodeComments(node, indent, pages));

      if (category === 'sequence_diagram') {
        for (const child of nodes) {
          if (child.parentId === node.id) sequenceHandledIds.add(child.id);
        }
        scopeLines.push(...serializeSequenceBlock(node, key, nodes, page.connectors, indent, pages));
        continue;
      }

      if (category === 'markdown' || category === 'code' || category === 'latex') {
        const lang = category === 'markdown' ? 'md'
          : category === 'latex' ? 'tex'
            : (typeof node.content.codeLang === 'string' && node.content.codeLang.trim() ? node.content.codeLang.trim() : 'ts');
        const body = typeof node.content.d2Source === 'string' ? node.content.d2Source : rawLabel;
        scopeLines.push(`${indent}${formatD2Key(key)}: ${formatPipeBlock(lang, body)}`);
        const styleLines = collectNodeStyleLines(node, category, 'rectangle');
        if (styleLines.length > 0) {
          const styleBlock: string[] = [];
          appendStyleBlock(styleBlock, styleLines);
          scopeLines.push(...emitBlock(formatD2Key(key), styleBlock, indent));
        }
        continue;
      }

      if (category === 'image') {
        const iconUrl = nodeD2IconUrl(node) ?? 'https://icons.d2lang.com/dev/react.svg';
        const body: string[] = [
          'shape: image',
          `icon: ${iconUrl}`,
          `width: ${Math.max(16, Math.round(node.size.width))}`,
          `height: ${Math.max(16, Math.round(node.size.height))}`,
        ];
        appendStyleBlock(body, collectNodeStyleLines(node, category, 'rectangle'));
        const head = rawLabel && rawLabel !== key ? `${formatD2Key(key)}: ${quoteD2String(rawLabel)}` : formatD2Key(key);
        scopeLines.push(...emitBlock(head, body, indent));
        continue;
      }

      if (category === 'sql_table') {
        const presentation = resolveClassEntityNodePresentation(node);
        const body: string[] = ['shape: sql_table'];
        if (presentation?.kind === 'er_entity') {
          for (const field of presentation.fields) {
            if (!field.name.trim()) continue;
            const colType = field.dataType.trim() || 'text';
            body.push(`${formatD2Key(field.name.trim())}: ${colType}${sqlConstraintText(field)}`);
          }
        }
        appendStyleBlock(body, collectNodeStyleLines(node, category, 'rectangle'));
        const head = rawLabel && rawLabel !== key ? `${formatD2Key(key)}: ${quoteD2String(rawLabel)}` : formatD2Key(key);
        scopeLines.push(...emitBlock(head, body, indent));
        continue;
      }

      if (category === 'class') {
        const presentation = resolveClassEntityNodePresentation(node);
        const body: string[] = ['shape: class'];
        if (presentation?.kind === 'class') {
          for (const attr of presentation.attributes) {
            const memberKey = escapeClassMemberKey(attr.symbol, attr.signature);
            const memberType = classMemberType(attr.signature) || 'any';
            if (memberKey) body.push(`${memberKey}: ${memberType}`);
          }
          for (const method of presentation.methods) {
            const memberKey = escapeClassMemberKey(method.symbol, method.signature);
            const ret = classMemberType(method.signature);
            if (memberKey) body.push(ret ? `${memberKey}: ${ret}` : memberKey);
          }
        }
        appendStyleBlock(body, collectNodeStyleLines(node, category, 'rectangle'));
        const head = rawLabel && rawLabel !== key ? `${formatD2Key(key)}: ${quoteD2String(rawLabel)}` : formatD2Key(key);
        scopeLines.push(...emitBlock(head, body, indent));
        continue;
      }

      if (category === 'grid') {
        const grid = (node.content.d2Grid ?? {}) as JsonObject;
        const body: string[] = [];
        const rows = typeof grid.rows === 'number' && grid.rows > 0 ? Math.round(grid.rows) : undefined;
        const cols = typeof grid.columns === 'number' && grid.columns > 0 ? Math.round(grid.columns) : undefined;
        if (grid.dominant === 'columns') {
          if (cols) body.push(`grid-columns: ${cols}`);
          if (rows) body.push(`grid-rows: ${rows}`);
        } else {
          if (rows) body.push(`grid-rows: ${rows}`);
          if (cols) body.push(`grid-columns: ${cols}`);
        }
        if (typeof grid.gridGap === 'number' && grid.gridGap >= 0) body.push(`grid-gap: ${Math.round(grid.gridGap)}`);
        if (typeof grid.verticalGap === 'number' && grid.verticalGap >= 0) body.push(`vertical-gap: ${Math.round(grid.verticalGap)}`);
        if (typeof grid.horizontalGap === 'number' && grid.horizontalGap >= 0) body.push(`horizontal-gap: ${Math.round(grid.horizontalGap)}`);
        appendStyleBlock(body, collectNodeStyleLines(node, category, 'rectangle'));
        body.push(...serializeScope(node.id, fullPath, ''));
        const head = rawLabel && rawLabel !== key ? `${formatD2Key(key)}: ${quoteD2String(rawLabel)}` : formatD2Key(key);
        scopeLines.push(...emitBlock(head, body, indent));
        continue;
      }

      if (category === 'container') {
        const body: string[] = [];
        appendStyleBlock(body, collectNodeStyleLines(node, category, 'rectangle'));
        body.push(...serializeScope(node.id, fullPath, ''));
        const head = rawLabel && rawLabel !== key ? `${formatD2Key(key)}: ${quoteD2String(rawLabel)}` : formatD2Key(key);
        scopeLines.push(...emitBlock(head, body, indent));
        continue;
      }

      const d2Shape: D2Shape = category === 'text' ? 'rectangle' : toD2Shape(node.content.shape);
      const body: string[] = [];
      if (category === 'text') body.push('shape: text');
      else if (d2Shape !== 'rectangle') body.push(`shape: ${d2Shape}`);
      const iconUrl = nodeD2IconUrl(node);
      if (iconUrl) body.push(`icon: ${iconUrl}`);
      appendStyleBlock(body, collectNodeStyleLines(node, category, d2Shape));
      body.push(...serializeScope(node.id, fullPath, ''));

      const head = rawLabel === '' && category === 'standard-shape' && body.length === 0
        ? formatD2Key(key)
        : rawLabel && rawLabel !== key
          ? `${formatD2Key(key)}: ${quoteD2String(rawLabel)}`
          : formatD2Key(key);
      scopeLines.push(...emitBlock(head, body, indent));
    }

    return scopeLines;
  };

  lines.push(...serializeScope(null, '', ''));

  const seqNodeIds = new Set(nodes.filter((n) => d2CategoryOfNode(n) === 'sequence_diagram').map((n) => n.id));
  const seqMemberIds = new Set(nodes.filter((n) => n.parentId && seqNodeIds.has(n.parentId)).map((n) => n.id));

  for (const connector of page.connectors) {
    if (!connector.source.nodeId || !connector.target.nodeId) continue;
    if (seqMemberIds.has(connector.source.nodeId) || seqMemberIds.has(connector.target.nodeId)) continue;
    const srcPath = pathByNodeId.get(connector.source.nodeId);
    const dstPath = pathByNodeId.get(connector.target.nodeId);
    if (!srcPath || !dstPath) continue;
    const op = connectorD2Op(connector);
    const label = connector.labels[0]?.text.trim();
    const head = `${srcPath} ${op} ${dstPath}${label ? `: ${quoteD2String(label)}` : ''}`;
    lines.push(...emitBlock(head, serializeConnectorStyle(connector, op), ''));
  }

  return lines.join('\n');
}
