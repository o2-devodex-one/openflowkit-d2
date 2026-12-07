import { useRef, useState } from 'react';
import {
  IconArrowRight,
  IconMoodSmile,
  IconPlus,
  IconPointer,
  IconSquare,
  IconTypography,
} from '@tabler/icons-react';
import type { IconChoice } from '../../domain/nodes/iconNode';
import { FloatingRegion, Icon, IconButton, Popover, Toolbar, Tooltip } from '../design-system';
import { V2IconPicker } from './V2IconPicker';
import { FlyoutButton } from './V2Flyout';
import {
  CONNECTOR_OPTIONS,
  INSERT_SECTIONS,
  POINTER_OPTIONS,
  SHAPE_SECTIONS,
  TEXT_CODE_OPTIONS,
  type V2ConnectorTool,
  type V2MoreItem,
  type V2Tool,
  type V2ToolConfig,
} from './v2ToolCatalog';
import type { ShapeKind } from '../../domain/nodes/shapeNode';
import type { V2ShapeKind } from '../../domain/commands/sceneEdits';

type V2FlyoutId = 'pointer' | 'shapes' | 'connector' | 'text';

function skipCorners(event: React.KeyboardEvent<HTMLDivElement>): void {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !(event.target instanceof HTMLButtonElement)) return;
  const tools = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
    .filter((button) => !button.classList.contains('ofk-v2-flyout-corner') && button.closest('[role="toolbar"]') === event.currentTarget);
  const from = event.target.classList.contains('ofk-v2-flyout-corner')
    ? event.target.parentElement?.querySelector<HTMLButtonElement>('button:not(.ofk-v2-flyout-corner)') ?? null : event.target;
  const index = from ? tools.indexOf(from) : -1;
  if (index < 0) return;
  event.preventDefault();
  tools[(index + (event.key === 'ArrowDown' ? 1 : tools.length - 1)) % tools.length]?.focus();
}

export type { V2Tool, V2ToolConfig, V2ConnectorTool };

const POINTER_TOOLS = new Set<V2Tool>(['select', 'hand']);

/** Left creation toolbar: strictly D2-compatible tools, shapes, connections, text/code, icons, and D2 special objects. */
export function V2CreationToolbar(props: {
  readonly tool: V2Tool;
  readonly toolConfig: V2ToolConfig;
  readonly onToolChange: (tool: V2Tool) => void;
  readonly onPickShape: (shape: ShapeKind) => void;
  readonly onPlaceShape: (shape: V2ShapeKind, square?: boolean) => void;
  readonly onPickConnector: (kind: V2ConnectorTool) => void;
  readonly onInsertIcon: (icon: IconChoice) => void;
  readonly iconsOpen: boolean;
  readonly onIconsOpenChange: (open: boolean) => void;
  readonly moreOpen: boolean;
  readonly onMoreOpenChange: (open: boolean) => void;
  readonly onPickMore: (item: V2MoreItem) => void;
}): React.JSX.Element {
  const toolsRef = useRef<HTMLDivElement>(null);
  const iconsRef = useRef<HTMLButtonElement>(null);
  const [flyout, setFlyout] = useState<V2FlyoutId | null>(null);
  const setFlyoutOpen = (id: V2FlyoutId) => (open: boolean) => {
    if (open) props.onMoreOpenChange(false);
    setFlyout(open ? id : null);
  };
  const { tool } = props;
  const shapePick = tool === 'square' ? 'tool:square' : tool === 'rectangle' ? 'tool:rectangle' : tool === 'ellipse' ? 'tool:ellipse' : props.toolConfig.shape;
  const shapeArmed = tool === 'square' || tool === 'rectangle' || tool === 'ellipse' || tool === 'shape';
  const [lastUsed, setLastUsed] = useState<{ pointer: V2Tool; shapes: V2Tool }>({ pointer: 'select', shapes: 'square' });
  const group = POINTER_TOOLS.has(tool) ? 'pointer' : shapeArmed ? 'shapes' : null;
  if (group && lastUsed[group] !== tool) setLastUsed({ ...lastUsed, [group]: tool });
  const shapeVariant = lastUsed.shapes === 'square' ? 'tool:square' : lastUsed.shapes === 'rectangle' ? 'tool:rectangle' : lastUsed.shapes === 'ellipse' ? 'tool:ellipse' : props.toolConfig.shape;
  const variants = {
    pointer: POINTER_OPTIONS.find((option) => option.id === lastUsed.pointer),
    shapes: SHAPE_SECTIONS.flatMap((section) => section.options).find((option) => option.id === shapeVariant),
    connector: CONNECTOR_OPTIONS.find((option) => option.id === props.toolConfig.connector),
    text: TEXT_CODE_OPTIONS[0],
  };

  return (
    <FloatingRegion ref={toolsRef} slot="top-start" className="ofk-v2-tools">
      <Toolbar label="Create" orientation="vertical" onKeyDown={skipCorners}>
        <FlyoutButton label="Select" icon={<Icon icon={IconPointer} />}
          selected={POINTER_TOOLS.has(tool)} open={flyout === 'pointer'}
          onActivate={() => props.onToolChange(lastUsed.pointer)} variant={variants.pointer}
          onOpenChange={setFlyoutOpen('pointer')} options={POINTER_OPTIONS} columns={2}
          selectedId={POINTER_TOOLS.has(tool) ? tool : null} onPick={props.onToolChange} />
        <span className="ofk-v2-tools-separator" aria-hidden="true" />
        <FlyoutButton label="Shapes" icon={<Icon icon={IconSquare} />}
          selected={shapeArmed} open={flyout === 'shapes'}
          onActivate={() => props.onToolChange(lastUsed.shapes)} variant={variants.shapes}
          onOpenChange={setFlyoutOpen('shapes')} options={SHAPE_SECTIONS} columns={6}
          selectedId={shapePick}
          onPick={(id, keyboard) => {
            if (id === 'tool:square') props.onToolChange('square');
            else if (id === 'tool:rectangle') props.onToolChange('rectangle');
            else if (id === 'tool:ellipse') props.onToolChange('ellipse');
            else props.onPickShape(id);
            if (keyboard) props.onPlaceShape(id === 'tool:square' || id === 'tool:rectangle' ? 'rectangle' : id === 'tool:ellipse' ? 'ellipse' : id, id === 'tool:square');
          }} />
        <FlyoutButton label="Connector" shortcut="A" icon={<Icon icon={IconArrowRight} />}
          selected={tool === 'connector'} open={flyout === 'connector'}
          onActivate={() => props.onToolChange('connector')} variant={variants.connector}
          onOpenChange={setFlyoutOpen('connector')} options={CONNECTOR_OPTIONS} columns={4}
          selectedId={props.toolConfig.connector} onPick={props.onPickConnector} />
        <FlyoutButton label="Text & Code" shortcut="T" icon={<Icon icon={IconTypography} />}
          selected={tool === 'text'} open={flyout === 'text'}
          onActivate={() => props.onToolChange('text')} variant={variants.text}
          onOpenChange={setFlyoutOpen('text')} options={TEXT_CODE_OPTIONS} columns={4}
          selectedId={tool === 'text' ? 'text' : null}
          onPick={(kind) => {
            if (kind === 'text') props.onToolChange('text');
            else props.onPickMore(`text:${kind}`);
          }} />
        <span className="ofk-v2-tools-separator" aria-hidden="true" />
        <Tooltip content="Icons" shortcut="I">
          <IconButton ref={iconsRef} variant="quiet" label="Icons" icon={<Icon icon={IconMoodSmile} />}
            selected={props.iconsOpen} aria-haspopup="dialog" aria-expanded={props.iconsOpen}
            onClick={() => props.onIconsOpenChange(!props.iconsOpen)} />
        </Tooltip>
        <FlyoutButton label="D2 Objects" shortcut="⇧S" icon={<Icon icon={IconPlus} />}
          selected={false} open={props.moreOpen}
          onOpenChange={(open) => { if (open) setFlyout(null); props.onMoreOpenChange(open); }}
          options={INSERT_SECTIONS} columns={5} selectedId={null}
          onPick={(id) => props.onPickMore(id)} />
      </Toolbar>
      <Popover role="dialog" aria-label="Icon library" open={props.iconsOpen} anchorRef={iconsRef}
        onClose={() => props.onIconsOpenChange(false)} placement="right-start" gap={12}
        className="ofk-style-panel ofk-style-panel--icons" onPointerDown={(event) => event.stopPropagation()}>
        <V2IconPicker onClose={() => props.onIconsOpenChange(false)}
          onPick={(icon) => { props.onInsertIcon(icon); props.onIconsOpenChange(false); }} />
      </Popover>
    </FloatingRegion>
  );
}
