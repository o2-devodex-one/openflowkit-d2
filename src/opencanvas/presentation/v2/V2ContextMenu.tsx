import { useRef } from 'react';
import { Menu, MenuItem, MenuSeparator, MenuSubmenu } from '../design-system';
import type { SceneDocumentV1, ScenePage } from '../../domain/document/types';
import type { DocumentCommand } from '../../domain/commands/types';
import { buildStyleConnectorCommand } from '../../domain/commands/styleConnectors';
import {
  buildCreateAndLinkPageCommand,
  buildSetNodePageLinkCommand,
  resolveLinkedPage,
} from '../../domain/nodes/nodeMetadata';
import type { useV2EditActions } from './useV2EditActions';
import { mintV2Id } from './v2Document';
import { platformKeys } from './v2Shortcuts';

interface MenuTrigger { readonly left: number; readonly top: number; readonly width: number; readonly height: number }

export type ContextMenuTarget =
  | { readonly kind: 'nodes'; readonly x: number; readonly y: number; readonly trigger?: MenuTrigger }
  | { readonly kind: 'connector'; readonly id: string; readonly x: number; readonly y: number; readonly trigger?: MenuTrigger }
  | { readonly kind: 'canvas'; readonly x: number; readonly y: number };

interface V2ContextMenuProps {
  readonly target: ContextMenuTarget | null;
  readonly document?: SceneDocumentV1 | null;
  readonly page: ScenePage;
  readonly selectionCount: number;
  readonly selectedNodeId: string | null;
  readonly readOnly: boolean;
  readonly actions: ReturnType<typeof useV2EditActions>;
  readonly commit: (command: DocumentCommand) => void;
  readonly onEditLabel: () => void;
  readonly iconCount: number;
  readonly onRemoveIcons: () => void;
  readonly onSelectAll: () => void;
  readonly onSelectPage?: (pageId: string) => void;
  readonly onExport: () => void;
  readonly onZoomToFit: () => void;
  readonly onZoomToSelection: () => void;
  readonly onZoomTo100: () => void;
  readonly showGrid: boolean;
  readonly snapToGrid: boolean;
  readonly onToggleGrid: () => void;
  readonly onToggleSnap: () => void;
  readonly onClose: () => void;
}

export function V2ContextMenu(props: V2ContextMenuProps): React.JSX.Element | null {
  const anchorRef = useRef<HTMLDivElement>(null);
  const { target, actions, readOnly } = props;
  if (!target) return null;
  const trigger = target.kind === 'canvas' ? undefined : target.trigger;
  const many = props.selectionCount > 1;
  const edit = !readOnly;
  const singleNode = target.kind === 'nodes' && props.selectionCount === 1 && props.selectedNodeId
    ? props.page.nodes.find((node) => node.id === props.selectedNodeId) ?? null
    : null;
  const linkedPage = singleNode && props.document ? resolveLinkedPage(props.document, singleNode) : null;

  return (
    <>
      <div ref={anchorRef} aria-hidden="true" style={{ position: 'fixed', pointerEvents: 'none',
        ...(trigger ? trigger : { left: target.x, top: target.y, width: 1, height: 1 }) }} />
      <Menu open anchorRef={anchorRef} onClose={props.onClose} label="Canvas actions" placement={trigger ? 'bottom-end' : 'bottom-start'}
        data-context-menu onPointerDown={(event) => event.stopPropagation()}>
        {target.kind === 'canvas' ? (
          <>
            <MenuItem onSelect={() => { actions.pasteShapes(); }} shortcut={platformKeys('⌘V')} disabled={!edit || !actions.hasClipboard()}>Paste</MenuItem>
            <MenuItem onSelect={props.onSelectAll} shortcut={platformKeys('⌘A')}>Select all</MenuItem>
            <MenuSeparator />
            <MenuItem onSelect={props.onZoomToFit} shortcut={platformKeys('⇧1')}>Zoom to fit</MenuItem>
            <MenuItem onSelect={props.onZoomTo100} shortcut={platformKeys('⌘0')}>Zoom to 100%</MenuItem>
            <MenuSeparator />
            <MenuItem onSelect={props.onToggleGrid} checked={props.showGrid} keepOpen>Show grid</MenuItem>
            <MenuItem onSelect={props.onToggleSnap} checked={props.snapToGrid} keepOpen>Snap to grid</MenuItem>
          </>
        ) : target.kind === 'connector' ? (
          <>
            <MenuItem onSelect={props.onEditLabel} shortcut={platformKeys('↵')} disabled={!edit}>Edit label</MenuItem>
            <MenuSeparator />
            <MenuItem onSelect={() => { const c = buildStyleConnectorCommand(props.page, target.id, { reverse: true }); if (c) props.commit(c); }} disabled={!edit}>
              Reverse direction
            </MenuItem>
            <MenuSeparator />
            <MenuSubmenu label="Style">
              <MenuItem onSelect={actions.copyStyle} shortcut={platformKeys('⌘⌥C')}>Copy style</MenuItem>
              <MenuItem onSelect={actions.pasteStyle} shortcut={platformKeys('⌘⌥V')} disabled={!edit}>Paste style</MenuItem>
            </MenuSubmenu>
            <MenuSeparator />
            <MenuItem onSelect={props.onExport}>Export…</MenuItem>
            <MenuSeparator />
            <MenuItem onSelect={actions.deleteSelection} shortcut={platformKeys('⌫')} disabled={!edit} danger>Delete</MenuItem>
          </>
        ) : (
          <>
            <MenuItem onSelect={actions.cutSelection} shortcut={platformKeys('⌘X')} disabled={!edit}>Cut</MenuItem>
            <MenuItem onSelect={actions.copySelection} shortcut={platformKeys('⌘C')}>Copy</MenuItem>
            <MenuItem onSelect={actions.duplicateSelection} shortcut={platformKeys('⌘D')} disabled={!edit}>Duplicate</MenuItem>
            <MenuSeparator />
            <MenuItem onSelect={props.onEditLabel} shortcut={platformKeys('↵')} disabled={!edit || many}>Edit label</MenuItem>
            {props.iconCount > 0 ? (
              <MenuItem onSelect={props.onRemoveIcons} disabled={!edit}>{props.iconCount === 1 ? 'Remove icon' : `Remove ${props.iconCount} icons`}</MenuItem>
            ) : null}
            {singleNode && props.document && props.onSelectPage ? (
              <>
                <MenuSeparator />
                {linkedPage ? (
                  <>
                    <MenuItem onSelect={() => props.onSelectPage!(linkedPage.id)}>Go to Page: {linkedPage.name}</MenuItem>
                    <MenuItem disabled={!edit} onSelect={() => {
                      const cmd = buildSetNodePageLinkCommand(props.page, singleNode.id, null);
                      if (cmd) props.commit(cmd);
                    }}>Remove page link</MenuItem>
                  </>
                ) : (
                  <MenuItem disabled={!edit} onSelect={() => {
                    const label = typeof singleNode.content.label === 'string' && singleNode.content.label.trim()
                      ? singleNode.content.label.trim()
                      : 'Linked page';
                    const newId = mintV2Id('page');
                    const cmd = buildCreateAndLinkPageCommand(props.document!, props.page.id, singleNode.id, newId, `${label} (${props.document!.pages.length + 1})`);
                    if (cmd) props.commit(cmd);
                  }}>Create &amp; link new Page</MenuItem>
                )}
              </>
            ) : null}
            <MenuSubmenu label="Style">
              <MenuItem onSelect={actions.copyStyle} shortcut={platformKeys('⌘⌥C')}>Copy style</MenuItem>
              <MenuItem onSelect={actions.pasteStyle} shortcut={platformKeys('⌘⌥V')} disabled={!edit}>Paste style</MenuItem>
            </MenuSubmenu>
            <MenuSeparator />
            <MenuSubmenu label="Reorder">
              <MenuItem onSelect={() => actions.reorderSelection('front')} shortcut={platformKeys('⌘⌥]')} disabled={!edit}>Bring to front</MenuItem>
              <MenuItem onSelect={() => actions.reorderSelection('forward')} shortcut={platformKeys('⌘]')} disabled={!edit}>Bring forward</MenuItem>
              <MenuItem onSelect={() => actions.reorderSelection('backward')} shortcut={platformKeys('⌘[')} disabled={!edit}>Send backward</MenuItem>
              <MenuItem onSelect={() => actions.reorderSelection('back')} shortcut={platformKeys('⌘⌥[')} disabled={!edit}>Send to back</MenuItem>
            </MenuSubmenu>
            <MenuSubmenu label="Transform">
              <MenuItem onSelect={() => actions.flipSelection('horizontal')} shortcut={many ? platformKeys('⇧H') : undefined} disabled={!edit}>Flip horizontal</MenuItem>
              <MenuItem onSelect={() => actions.flipSelection('vertical')} shortcut={many ? platformKeys('⇧V') : undefined} disabled={!edit}>Flip vertical</MenuItem>
              {many ? <>
                {(['left', 'center-x', 'right', 'top', 'center-y', 'bottom'] as const).map((mode, index) =>
                  <MenuItem key={mode} onSelect={() => actions.alignSelection(mode)} disabled={!edit}>
                    {['Align left', 'Align centre', 'Align right', 'Align top', 'Align middle', 'Align bottom'][index]}
                  </MenuItem>)}
                <MenuItem onSelect={() => actions.distributeSelection('horizontal')} disabled={!edit || props.selectionCount < 3}>Distribute horizontally</MenuItem>
                <MenuItem onSelect={() => actions.distributeSelection('vertical')} disabled={!edit || props.selectionCount < 3}>Distribute vertically</MenuItem>
              </> : null}
            </MenuSubmenu>
            {many ? <MenuItem onSelect={actions.groupSelection} shortcut={platformKeys('⌘G')} disabled={!edit}>Group</MenuItem> : null}
            <MenuItem onSelect={actions.wrapInSection} shortcut={platformKeys('⌘⌥G')} disabled={!edit}>Wrap in container</MenuItem>
            {actions.canUngroup() ? <MenuItem onSelect={actions.ungroupSelection} shortcut={platformKeys('⌘⇧G')} disabled={!edit}>Ungroup</MenuItem> : null}
            <MenuSeparator />
            <MenuItem onSelect={props.onExport}>Export…</MenuItem>
            <MenuSeparator />
            <MenuItem onSelect={props.onZoomToSelection} shortcut={platformKeys('⇧2')}>Zoom to selection</MenuItem>
            <MenuSeparator />
            <MenuItem onSelect={actions.toggleLock} shortcut={platformKeys('⌘L')} disabled={!edit}>{actions.selectionLocked() ? 'Unlock' : 'Lock'}</MenuItem>
            <MenuItem onSelect={actions.deleteSelection} shortcut={platformKeys('⌫')} disabled={!edit} danger>Delete</MenuItem>
          </>
        )}
      </Menu>
    </>
  );
}
