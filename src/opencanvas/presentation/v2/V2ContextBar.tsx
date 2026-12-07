import type { DocumentCommand } from '../../domain/commands/types';
import type { SceneDocumentV1, ScenePage } from '../../domain/document/types';
import type { IconChoice } from '../../domain/nodes/iconNode';
import type { JsonObject } from '../../domain/document/json';
import { V2NodeStylePanels } from './V2NodeStyle';
import { V2ArrangeControls } from './V2ArrangeControls';
import { V2ConnectorStyle } from './V2ConnectorStyle';
import { V2NodeNotePopover } from './V2NodeNotePopover';
import { V2NodePageLinkPopover } from './V2NodePageLinkPopover';
import type { ConnectorStylePatch } from '../../domain/commands/styleConnectors';
import { IconDots } from '@tabler/icons-react';
import { ContextBar, ContextGroup, Icon, IconButton, Tooltip } from '../design-system';

interface V2ContextBarProps {
  readonly document?: SceneDocumentV1 | null;
  readonly page: ScenePage;
  readonly nodeIds: readonly string[];
  readonly connectorId: string | null;
  readonly commit: (command: DocumentCommand) => void;
  readonly onSelectPage?: (pageId: string) => void;
  readonly onStylePreview: (patch: JsonObject | null) => void;
  /** Sticky defaults: the last committed style patch seeds the next created item. */
  readonly onNodeStyleCommitted: (patch: JsonObject) => void;
  readonly onRemoveIcons: () => void;
  readonly onSetIcon: (icon: IconChoice) => void;
  readonly onConnectorStyleCommitted: (patch: ConnectorStylePatch) => void;
  readonly style: React.CSSProperties;
  /** The selection's screen bounds: style popovers keep clear of them. */
  readonly selection: DOMRect;
  /** The ⋯ button's box: the menu hangs off it. */
  readonly onOpenMenu: (trigger: DOMRect) => void;
}

interface ContextBarLayout {
  /** Measured bar width; the caller observes the element. */
  readonly width: number;
  /** Visible canvas edges in viewport px: side panels shrink them. */
  readonly left: number;
  readonly right: number;
}

/** Canvas edges not covered by the layers/workspace panels. */
export function visibleCanvasEdges(root: HTMLElement | null): Pick<ContextBarLayout, 'left' | 'right'> {
  const style = root ? getComputedStyle(root) : null;
  const panel = root?.dataset.workspaceOpen === 'true' ? parseFloat(style?.getPropertyValue('--v2-panel-width') ?? '') || 0 : 0;
  const left = root?.dataset.leftOpen === 'true' ? parseFloat(style?.getPropertyValue('--v2-left-width') ?? '') || 0 : 0;
  return { left, right: window.innerWidth - panel };
}

/** The edges the selection bar clamps between: the side panels', pulled in to the floating tool and workspace rails. */
export function contextBarEdges(root: HTMLElement | null): Pick<ContextBarLayout, 'left' | 'right'> {
  const { left, right } = visibleCanvasEdges(root);
  const rail = (label: string) => root?.querySelector<HTMLElement>(`[role="toolbar"][aria-label="${label}"]`)?.getBoundingClientRect();
  const tools = rail('Create');
  const workspace = rail('Workspace');
  const inner = {
    left: tools?.width ? Math.max(left, tools.right) : left,
    right: workspace?.width ? Math.min(right, workspace.left) : right,
  };
  return inner.right - inner.left >= (right - left) / 2 ? inner : { left, right };
}

const BAR_HEIGHT = 48;

export function contextBarStyle(anchor: DOMRect, layout: ContextBarLayout, avoid: readonly DOMRect[] = []): React.CSSProperties {
  const left = anchor.width === 0 ? anchor.x - layout.width / 2 : anchor.x;
  const minLeft = layout.left + 8;
  const x = Math.max(minLeft, Math.min(left, Math.max(minLeft, layout.right - layout.width - 8)));
  const covers = (y: number) => avoid.some((rect) => rect.x - 8 < x + layout.width && rect.x + rect.width + 8 > x
    && rect.y - 8 < y + BAR_HEIGHT && rect.y + rect.height + 8 > y);
  const above = anchor.y - 104;
  const below = anchor.y + anchor.height + 40;
  const lifted = Math.min(...avoid.filter((rect) => rect.x - 8 < x + layout.width && rect.x + rect.width + 8 > x
    && rect.y - 8 < above + BAR_HEIGHT && rect.y + rect.height + 8 > above).map((rect) => rect.y)) - BAR_HEIGHT - 8;
  const top = above < 80 ? below
    : !covers(above) ? above
      : !covers(below) ? below
        : lifted >= 80 && !covers(lifted) ? lifted : above;
  return {
    position: 'absolute',
    left: x,
    top: Math.max(80, Math.min(top, window.innerHeight - 144)),
    zIndex: 35,
  };
}

export function sameRect(a: DOMRect, b: DOMRect): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

export function unionScreenBounds(rects: readonly (DOMRect | null | undefined)[]): DOMRect | null {
  const boxes = rects.filter((rect): rect is DOMRect => !!rect);
  if (boxes.length === 0) return null;
  const left = Math.min(...boxes.map((box) => box.x));
  const top = Math.min(...boxes.map((box) => box.y));
  const right = Math.max(...boxes.map((box) => box.x + box.width));
  const bottom = Math.max(...boxes.map((box) => box.y + box.height));
  return new DOMRect(left, top, right - left, bottom - top);
}

export function V2ContextBar(props: V2ContextBarProps): React.JSX.Element {
  const connectorId = props.nodeIds.length === 0 ? props.connectorId : null;
  const openMenu = (button: HTMLButtonElement) => props.onOpenMenu(button.getBoundingClientRect());
  if (connectorId) {
    return (
      <ContextBar label="Connector actions" data-context-bar style={props.style} selection={props.selection}
        onPointerDown={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}>
        <ContextGroup label="Appearance">
          <V2ConnectorStyle page={props.page} connectorId={connectorId} commit={props.commit}
            onCommitted={props.onConnectorStyleCommitted} />
        </ContextGroup>
        <ContextGroup label="Actions">
          <Tooltip content="More options">
            <IconButton variant="quiet" label="More options" icon={<Icon icon={IconDots} />}
              onClick={(event) => openMenu(event.currentTarget)} />
          </Tooltip>
        </ContextGroup>
      </ContextBar>
    );
  }
  const singleNode = props.nodeIds.length === 1
    ? props.page.nodes.find((node) => node.id === props.nodeIds[0]) ?? null
    : null;
  return (
    <ContextBar label="Selection actions" data-context-bar style={props.style} selection={props.selection}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}>
      <ContextGroup label="Appearance">
        <V2NodeStylePanels key={props.nodeIds.join(':')} page={props.page} nodeIds={props.nodeIds}
          commit={props.commit} onPreview={props.onStylePreview} onCommitted={props.onNodeStyleCommitted}
          onRemoveIcons={props.onRemoveIcons} onSetIcon={props.onSetIcon} />
      </ContextGroup>
      {singleNode ? (
        <ContextGroup label="Notes and links">
          <V2NodeNotePopover page={props.page} node={singleNode} commit={props.commit} />
          {props.document && props.onSelectPage ? (
            <V2NodePageLinkPopover document={props.document} page={props.page} node={singleNode}
              commit={props.commit} onSelectPage={props.onSelectPage} />
          ) : null}
        </ContextGroup>
      ) : null}
      <ContextGroup label="Arrange">
        <V2ArrangeControls page={props.page} nodeIds={props.nodeIds} commit={props.commit} />
      </ContextGroup>
      <ContextGroup label="Actions">
        <Tooltip content="More options">
          <IconButton variant="quiet" label="More options" icon={<Icon icon={IconDots} />}
            onClick={(event) => openMenu(event.currentTarget)} />
        </Tooltip>
      </ContextGroup>
    </ContextBar>
  );
}
