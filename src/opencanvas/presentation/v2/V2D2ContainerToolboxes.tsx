import { useState } from 'react';
import { IconLayoutGrid, IconPlus, IconSchema, IconTrash } from '@tabler/icons-react';
import type { DocumentCommand } from '../../domain/commands/types';
import type { SceneNode, ScenePage } from '../../domain/document/types';
import {
  buildAddD2GridCellCommand,
  buildUpdateD2GridCommand,
  buildUpdateD2SequenceCommand,
  gridConfigOfNode,
  readD2SequenceSpec,
  type D2GridConfig,
  type D2SequenceActorSpec,
  type D2SequenceSpec,
} from '../../domain/nodes/d2SpecialNodes';
import { Button, Icon, IconButton, NumberField, Segmented } from '../design-system';
import { PanelRow, StyleButton } from './V2StyleControls';
import { mintV2Id } from './v2Document';

interface ContainerToolboxProps {
  readonly page: ScenePage;
  readonly node: SceneNode;
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly onClose: () => void;
  readonly commit: (command: DocumentCommand) => void;
}

export function D2SequenceToolbox({ page, node, open, onToggle, onClose, commit }: ContainerToolboxProps): React.JSX.Element {
  const initialSpec = readD2SequenceSpec(page, node.id) ?? { title: 'Sequence', actors: [], messages: [], notes: [] };
  const [spec, setSpec] = useState<D2SequenceSpec>(initialSpec);
  const [prevId, setPrevId] = useState(node.id);
  if (prevId !== node.id) {
    setPrevId(node.id);
    setSpec(initialSpec);
  }

  const commitSpec = (next: D2SequenceSpec) => {
    setSpec(next);
    const cmd = buildUpdateD2SequenceCommand(page, node.id, next, mintV2Id);
    if (cmd) commit(cmd);
  };

  return (
    <StyleButton label="Sequence" open={open} onToggle={onToggle} onClose={onClose}
      panelClassName="ofk-style-panel--wide" preview={<Icon icon={IconSchema} />}>
      <PanelRow label="Title">
        <input type="text" className="ofk-d2-input" aria-label="Sequence title" value={spec.title}
          onChange={(e) => setSpec({ ...spec, title: e.target.value })}
          onBlur={() => commitSpec(spec)} />
      </PanelRow>
      <div className="ofk-d2-section-head">Actors</div>
      <div className="ofk-d2-list">
        {spec.actors.map((actor, idx) => (
          <div key={idx} className="ofk-d2-list-row">
            <input type="text" className="ofk-d2-input" aria-label={`Actor ${idx + 1} name`} value={actor.label}
              onChange={(e) => setSpec({ ...spec, actors: spec.actors.map((a, i) => i === idx ? { ...a, label: e.target.value } : a) })}
              onBlur={() => commitSpec(spec)} />
            <select className="ofk-d2-select" aria-label={`Actor ${idx + 1} shape`} value={actor.shape}
              onChange={(e) => commitSpec({ ...spec, actors: spec.actors.map((a, i) => i === idx ? { ...a, shape: e.target.value as D2SequenceActorSpec['shape'] } : a) })}>
              <option value="rectangle">Box</option>
              <option value="person">Person</option>
              <option value="cylinder">Database</option>
              <option value="queue">Queue</option>
            </select>
            {spec.actors.length > 1 ? (
              <IconButton variant="quiet" label={`Remove actor ${idx + 1}`} icon={<Icon icon={IconTrash} />}
                onClick={() => commitSpec({
                  ...spec,
                  actors: spec.actors.filter((_, i) => i !== idx),
                  messages: spec.messages.filter((m) => m.fromIndex !== idx && m.toIndex !== idx)
                    .map((m) => ({
                      ...m,
                      fromIndex: m.fromIndex > idx ? m.fromIndex - 1 : m.fromIndex,
                      toIndex: m.toIndex > idx ? m.toIndex - 1 : m.toIndex,
                    })),
                })} />
            ) : null}
          </div>
        ))}
      </div>
      <Button variant="secondary" onClick={() => commitSpec({ ...spec, actors: [...spec.actors, { label: `Actor ${spec.actors.length + 1}`, shape: 'rectangle' }] })}>
        <Icon icon={IconPlus} /> Add actor
      </Button>
      <div className="ofk-d2-section-head">Messages</div>
      <div className="ofk-d2-list">
        {spec.messages.map((msg, idx) => (
          <div key={idx} className="ofk-d2-list-row">
            <select className="ofk-d2-select" aria-label={`Message ${idx + 1} from`} value={msg.fromIndex}
              onChange={(e) => commitSpec({ ...spec, messages: spec.messages.map((m, i) => i === idx ? { ...m, fromIndex: Number(e.target.value) } : m) })}>
              {spec.actors.map((a, ai) => <option key={ai} value={ai}>{a.label}</option>)}
            </select>
            <select className="ofk-d2-select" aria-label={`Message ${idx + 1} to`} value={msg.toIndex}
              onChange={(e) => commitSpec({ ...spec, messages: spec.messages.map((m, i) => i === idx ? { ...m, toIndex: Number(e.target.value) } : m) })}>
              {spec.actors.map((a, ai) => <option key={ai} value={ai}>{a.label}</option>)}
            </select>
            <input type="text" className="ofk-d2-input" aria-label={`Message ${idx + 1} label`} value={msg.label}
              onChange={(e) => setSpec({ ...spec, messages: spec.messages.map((m, i) => i === idx ? { ...m, label: e.target.value } : m) })}
              onBlur={() => commitSpec(spec)} />
            <button type="button" className="ofk-d2-flag" aria-pressed={msg.dashed}
              onClick={() => commitSpec({ ...spec, messages: spec.messages.map((m, i) => i === idx ? { ...m, dashed: !m.dashed } : m) })}>
              Dashed
            </button>
            <IconButton variant="quiet" label={`Delete message ${idx + 1}`} icon={<Icon icon={IconTrash} />}
              onClick={() => commitSpec({ ...spec, messages: spec.messages.filter((_, i) => i !== idx) })} />
          </div>
        ))}
      </div>
      {spec.actors.length >= 2 ? (
        <Button variant="secondary" onClick={() => commitSpec({ ...spec, messages: [...spec.messages, { fromIndex: 0, toIndex: 1, label: 'call()', dashed: false }] })}>
          <Icon icon={IconPlus} /> Add message
        </Button>
      ) : null}
    </StyleButton>
  );
}

export function D2GridToolbox({ page, node, open, onToggle, onClose, commit }: ContainerToolboxProps): React.JSX.Element {
  const grid = gridConfigOfNode(node);
  const childCount = Math.max(1, page.nodes.filter((n) => n.parentId === node.id).length);
  const displayCols = grid.columns && grid.columns > 0
    ? grid.columns
    : grid.rows && grid.rows > 0
      ? Math.max(1, Math.ceil(childCount / grid.rows))
      : Math.max(1, Math.ceil(Math.sqrt(childCount)));
  const displayRows = grid.rows && grid.rows > 0
    ? grid.rows
    : Math.max(1, Math.ceil(childCount / displayCols));

  const update = (patch: Partial<D2GridConfig>) => {
    const cmd = buildUpdateD2GridCommand(page, node.id, { ...grid, ...patch });
    if (cmd) commit(cmd);
  };

  return (
    <StyleButton label="Grid" open={open} onToggle={onToggle} onClose={onClose}
      panelClassName="ofk-style-panel--wide" preview={<Icon icon={IconLayoutGrid} />}>
      <PanelRow label="Rows">
        <NumberField stepper="stacked" label="Grid rows" hideLabel value={displayRows}
          min={1} max={12} step={1}
          onChange={() => undefined} onCommit={(rows) => update({ rows, columns: undefined, dominant: 'rows' })} />
      </PanelRow>
      <PanelRow label="Columns">
        <NumberField stepper="stacked" label="Grid columns" hideLabel value={displayCols}
          min={1} max={12} step={1}
          onChange={() => undefined} onCommit={(columns) => update({ columns, rows: undefined, dominant: 'columns' })} />
      </PanelRow>
      <PanelRow label="Fill order">
        <Segmented<'rows' | 'columns'> label="Dominant direction" value={grid.dominant}
          onChange={(dominant) => update({ dominant })}
          options={[{ value: 'rows', label: 'Rows first' }, { value: 'columns', label: 'Columns first' }]} />
      </PanelRow>
      <PanelRow label="Grid gap">
        <NumberField stepper="stacked" label="Grid gap" hideLabel value={grid.gridGap ?? 16}
          min={0} max={100} step={4} unit="px"
          onChange={() => undefined} onCommit={(gridGap) => update({ gridGap })} />
      </PanelRow>
      <PanelRow label="H / V gap">
        <NumberField stepper="stacked" label="Horizontal gap" hideLabel value={grid.horizontalGap ?? grid.gridGap ?? 16}
          min={0} max={100} step={4} unit="px"
          onChange={() => undefined} onCommit={(horizontalGap) => update({ horizontalGap })} />
        <NumberField stepper="stacked" label="Vertical gap" hideLabel value={grid.verticalGap ?? grid.gridGap ?? 16}
          min={0} max={100} step={4} unit="px"
          onChange={() => undefined} onCommit={(verticalGap) => update({ verticalGap })} />
      </PanelRow>
      <div className="ofk-d2-toolbox-actions">
        <Button variant="secondary" onClick={() => {
          const cmd = buildAddD2GridCellCommand(page, node.id, mintV2Id);
          if (cmd) commit(cmd);
        }}><Icon icon={IconPlus} /> Add cell</Button>
      </div>
    </StyleButton>
  );
}
