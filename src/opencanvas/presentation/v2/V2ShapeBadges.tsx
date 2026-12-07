import { IconArrowUpRight, IconNotes } from '@tabler/icons-react';
import { worldToScreen } from '../../domain/camera/camera';
import type { CanvasCamera } from '../../domain/camera/types';
import type { SceneDocumentV1, SceneNode, ScenePage } from '../../domain/document/types';
import { hasNodeNote, resolveLinkedPage } from '../../domain/nodes/nodeMetadata';
import { Icon } from '../design-system';

interface V2ShapeBadgesProps {
  readonly document?: SceneDocumentV1 | null;
  readonly page: ScenePage;
  readonly camera: CanvasCamera;
  readonly previewNodes?: readonly SceneNode[] | null;
  readonly onSelectNode: (nodeId: string) => void;
  readonly onSelectPage?: (pageId: string) => void;
}

/** Compute screen top-right badge anchor for every node, overlaying live drag/resize preview transforms. */
export function computeShapeBadgePositions(
  page: ScenePage,
  camera: CanvasCamera,
  previewNodes?: readonly SceneNode[] | null,
): Map<string, { readonly x: number; readonly y: number }> {
  const byId = new Map<string, SceneNode>(page.nodes.map((n) => [n.id, n]));
  if (previewNodes) {
    for (const node of previewNodes) byId.set(node.id, node);
  }
  const positions = new Map<string, { readonly x: number; readonly y: number }>();
  for (const node of byId.values()) {
    let x = node.transform.translation.x;
    let y = node.transform.translation.y;
    let pid = node.parentId;
    while (pid) {
      const parent = byId.get(pid);
      if (!parent) break;
      x += parent.transform.translation.x;
      y += parent.transform.translation.y;
      pid = parent.parentId;
    }
    const topRight = worldToScreen(camera, { x: x + node.size.width, y });
    positions.set(node.id, { x: topRight.x, y: topRight.y });
  }
  return positions;
}

/** Synchronously reposition mounted badge elements during pointer drag without React re-renders. */
export function syncShapeBadgeDomPositions(
  root: HTMLElement | null,
  page: ScenePage | null,
  camera: CanvasCamera,
  previewNodes: readonly SceneNode[] | null,
): void {
  if (!root || !page) return;
  const badges = root.querySelectorAll<HTMLElement>('[data-badge-node-id]');
  if (badges.length === 0) return;
  const positions = computeShapeBadgePositions(page, camera, previewNodes);
  for (const el of badges) {
    const id = el.dataset.badgeNodeId;
    if (!id) continue;
    const pos = positions.get(id);
    if (!pos) continue;
    el.style.left = `${pos.x - 4}px`;
    el.style.top = `${pos.y - 10}px`;
  }
}

/** Lightweight clickable canvas indicators for shapes carrying Markdown notes or Page links. */
export function V2ShapeBadges({
  document,
  page,
  camera,
  previewNodes,
  onSelectNode,
  onSelectPage,
}: V2ShapeBadgesProps): React.JSX.Element | null {
  const positions = computeShapeBadgePositions(page, camera, previewNodes);
  const items = page.nodes.flatMap((node) => {
    const note = hasNodeNote(node);
    const linked = document ? resolveLinkedPage(document, node) : null;
    if (!note && !linked) return [];
    const pos = positions.get(node.id);
    if (!pos) return [];
    return [{ node, note, linked, x: pos.x, y: pos.y }];
  });

  if (items.length === 0) return null;

  return (
    <div className="ofk-d2-badges-layer" aria-hidden="false">
      {items.map(({ node, note, linked, x, y }) => (
        <div key={node.id} data-badge-node-id={node.id} className="ofk-d2-shape-badges" style={{ left: x - 4, top: y - 10 }}>
          {note ? (
            <button type="button" className="ofk-d2-shape-badge" title="View shape note" aria-label="View shape note"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onSelectNode(node.id)}>
              <Icon icon={IconNotes} />
            </button>
          ) : null}
          {linked && onSelectPage ? (
            <button type="button" className="ofk-d2-shape-badge ofk-d2-shape-badge--link"
              title={`Go to ${linked.name}`} aria-label={`Go to ${linked.name}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onSelectPage(linked.id)}>
              <Icon icon={IconArrowUpRight} />
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}
