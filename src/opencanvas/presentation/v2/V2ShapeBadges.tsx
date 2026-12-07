import { IconArrowUpRight, IconNotes } from '@tabler/icons-react';
import { worldToScreen } from '../../domain/camera/camera';
import type { CanvasCamera } from '../../domain/camera/types';
import type { SceneDocumentV1, ScenePage } from '../../domain/document/types';
import { hasNodeNote, resolveLinkedPage } from '../../domain/nodes/nodeMetadata';
import { Icon } from '../design-system';

interface V2ShapeBadgesProps {
  readonly document?: SceneDocumentV1 | null;
  readonly page: ScenePage;
  readonly camera: CanvasCamera;
  readonly onSelectNode: (nodeId: string) => void;
  readonly onSelectPage?: (pageId: string) => void;
}

/** Lightweight clickable canvas indicators for shapes carrying Markdown notes or Page links. */
export function V2ShapeBadges({ document, page, camera, onSelectNode, onSelectPage }: V2ShapeBadgesProps): React.JSX.Element | null {
  const byId = new Map(page.nodes.map((n) => [n.id, n]));
  const worldOrigin = (node: ScenePage['nodes'][number]) => {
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
    return { x, y };
  };

  const items = page.nodes.flatMap((node) => {
    const note = hasNodeNote(node);
    const linked = document ? resolveLinkedPage(document, node) : null;
    if (!note && !linked) return [];
    const origin = worldOrigin(node);
    const topRight = worldToScreen(camera, { x: origin.x + node.size.width, y: origin.y });
    return [{ node, note, linked, x: topRight.x, y: topRight.y }];
  });

  if (items.length === 0) return null;

  return (
    <div className="ofk-d2-badges-layer" aria-hidden="false">
      {items.map(({ node, note, linked, x, y }) => (
        <div key={node.id} className="ofk-d2-shape-badges" style={{ left: x - 4, top: y - 10 }}>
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
