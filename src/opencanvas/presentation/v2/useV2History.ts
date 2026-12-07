import type { useDocumentSession } from '../../application/session/useDocumentSession';
import type { DocumentCommand } from '../../domain/commands/types';
import { pageOfCommand } from '../../domain/commands/pageTouch';
import type { ScenePage } from '../../domain/document/types';

interface HistoryInput {
  readonly session: ReturnType<typeof useDocumentSession>;
  readonly page: ScenePage | null;
  readonly setActivePageId: (pageId: string | null) => void;
}

/** Undo and redo that follow the page they change. */
export function useV2History({ session, page, setActivePageId }: HistoryInput) {
  const followStep = (step: { readonly command: DocumentCommand } | undefined, gone: 'insert-page' | 'remove-page') => {
    const removes = (command: DocumentCommand): boolean => command.kind === 'batch' ? command.commands.some(removes) : command.kind === gone;
    const target = step && !removes(step.command) ? pageOfCommand(step.command) : null;
    const document = session.document;
    if (!target || !page || target === page.id || !document?.pages.some((candidate) => candidate.id === target)) return false;
    setActivePageId(target);
    return true;
  };
  const undo = () => {
    const step = session.session?.history.past.at(-1);
    followStep(step, 'insert-page');
    session.undo();
  };
  const redo = () => {
    const step = session.session?.history.future[0];
    followStep(step, 'remove-page');
    session.redo();
  };
  return { undo, redo };
}
