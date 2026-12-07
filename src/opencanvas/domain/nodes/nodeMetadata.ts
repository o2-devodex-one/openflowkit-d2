import type { BatchDocumentCommand as BatchCommand, DocumentCommand, InsertPageCommand, SetNodeCommand } from '../commands/types';
import { createDefaultSceneLayer } from '../document/defaults';
import type { SceneDocumentV1, SceneNode, ScenePage } from '../document/types';

export function getNodeNote(node: SceneNode | undefined): string {
  return typeof node?.metadata.note === 'string' ? node.metadata.note : '';
}

export function hasNodeNote(node: SceneNode | undefined): boolean {
  return getNodeNote(node).trim().length > 0;
}

export function buildSetNodeNoteCommand(
  page: ScenePage,
  nodeId: string,
  markdown: string,
): SetNodeCommand | null {
  const before = page.nodes.find((n) => n.id === nodeId);
  if (!before) return null;
  const trimmed = markdown.trim();
  const nextMeta = { ...before.metadata };
  if (trimmed) nextMeta.note = markdown;
  else delete nextMeta.note;
  if (getNodeNote(before) === (typeof nextMeta.note === 'string' ? nextMeta.note : '')) return null;
  return {
    kind: 'set-node',
    id: `node-note:${nodeId}`,
    label: trimmed ? 'Update shape note' : 'Remove shape note',
    pageId: page.id,
    before,
    after: { ...before, metadata: nextMeta },
  };
}

export function getNodePageLink(node: SceneNode | undefined): string | null {
  const link = node?.metadata.pageLink;
  return typeof link === 'string' && link.trim().length > 0 ? link : null;
}

export function resolveLinkedPage(document: SceneDocumentV1 | null | undefined, node: SceneNode | undefined): ScenePage | null {
  const targetId = getNodePageLink(node);
  if (!document || !targetId) return null;
  return document.pages.find((p) => p.id === targetId) ?? null;
}

export function buildSetNodePageLinkCommand(
  page: ScenePage,
  nodeId: string,
  targetPageId: string | null,
): SetNodeCommand | null {
  const before = page.nodes.find((n) => n.id === nodeId);
  if (!before) return null;
  const nextMeta = { ...before.metadata };
  if (targetPageId && targetPageId.trim()) nextMeta.pageLink = targetPageId.trim();
  else delete nextMeta.pageLink;
  if (getNodePageLink(before) === (typeof nextMeta.pageLink === 'string' ? nextMeta.pageLink : null)) return null;
  return {
    kind: 'set-node',
    id: `node-page-link:${nodeId}`,
    label: targetPageId ? 'Link shape to page' : 'Remove page link',
    pageId: page.id,
    before,
    after: { ...before, metadata: nextMeta },
  };
}

export function buildCreateAndLinkPageCommand(
  document: SceneDocumentV1,
  sourcePageId: string,
  nodeId: string,
  newPageId: string,
  newPageName: string,
): BatchCommand | null {
  const page = document.pages.find((p) => p.id === sourcePageId);
  const nextName = newPageName.trim();
  if (!page || !newPageId.trim() || !nextName || document.pages.some((p) => p.id === newPageId)) return null;
  const insertCmd: InsertPageCommand = {
    kind: 'insert-page',
    id: `insert-page:${newPageId}`,
    label: 'Add page',
    index: document.pages.length,
    page: {
      id: newPageId,
      name: nextName,
      diagramKind: 'd2',
      layers: [createDefaultSceneLayer()],
      nodes: [],
      connectors: [],
      metadata: {},
      extensions: {},
    },
  };
  const linkCmd = buildSetNodePageLinkCommand(page, nodeId, newPageId);
  if (!linkCmd) return null;
  return {
    kind: 'batch',
    id: `create-link-page:${nodeId}:${newPageId}`,
    label: `Create and link ${nextName}`,
    commands: [insertCmd, linkCmd],
  };
}

export function buildCleanBrokenPageLinksCommands(
  document: SceneDocumentV1,
  removedPageId: string,
): readonly DocumentCommand[] {
  const commands: SetNodeCommand[] = [];
  for (const page of document.pages) {
    if (page.id === removedPageId) continue;
    for (const node of page.nodes) {
      if (getNodePageLink(node) === removedPageId) {
        const cmd = buildSetNodePageLinkCommand(page, node.id, null);
        if (cmd) commands.push(cmd);
      }
    }
  }
  return commands;
}
