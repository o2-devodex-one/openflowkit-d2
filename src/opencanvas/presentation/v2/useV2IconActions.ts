import { useCallback, type RefObject } from 'react';
import type { DocumentCommand } from '../../domain/commands/types';
import type { ScenePage } from '../../domain/document/types';
import { buildRemoveIconCommand, hasIcon } from '../../application/dsl/iconCommands';
import { buildSetIconCommand } from '../../domain/commands/iconCommands';
import type { IconChoice } from '../../domain/nodes/iconNode';
import { nodeD2IconUrl } from '../../../dsl/d2/d2Catalog';

interface V2IconActionsOptions {
  readonly pageRef: RefObject<ScenePage | null>;
  readonly readOnly: boolean;
  readonly commit: (command: DocumentCommand) => void;
  readonly announce: (message: string) => void;
}

export function useV2IconActions(options: V2IconActionsOptions) {
  const { pageRef, readOnly, commit, announce } = options;

  const removeIcons = useCallback((nodeIds: readonly string[]) => {
    const page = pageRef.current;
    if (!page || readOnly) return;
    const nodes = page.nodes.filter((node) => nodeIds.includes(node.id) && (hasIcon(node) || Boolean(nodeD2IconUrl(node))));
    if (!nodes.length) return;
    const cmd = buildRemoveIconCommand(page, nodes.map((n) => n.id));
    if (cmd) {
      commit(cmd);
      announce(nodes.length === 1 ? 'Icon removed.' : `${nodes.length} icons removed.`);
    }
  }, [pageRef, readOnly, commit, announce]);

  const setIcons = useCallback((nodeIds: readonly string[], icon: IconChoice) => {
    const page = pageRef.current;
    if (!page || readOnly) return;
    const nodes = page.nodes.filter((node) => nodeIds.includes(node.id));
    if (!nodes.length) return;
    const cmd = buildSetIconCommand(page, nodes.map((n) => n.id), icon);
    if (cmd) commit(cmd);
  }, [pageRef, readOnly, commit]);

  return { removeIcons, setIcons };
}
