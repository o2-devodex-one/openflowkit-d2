import type { V2SettingsProps } from './V2Settings';
import type { SceneDocumentV1 } from '../../domain/document/types';
import type { ToastItem } from '../design-system';
import { V2CameraControls } from './V2CameraControls';
import { V2CreationToolbar, type V2Tool } from './V2CreationToolbar';
import type { V2ConnectorTool, V2MoreItem, V2ToolConfig } from './v2ToolCatalog';
import type { ShapeKind } from '../../domain/nodes/shapeNode';
import { V2DocumentBar } from './V2DocumentBar';
import type { V2SaveStatus } from './useV2Autosave';
import type { IconChoice } from '../../domain/nodes/iconNode';

interface V2ChromeProps extends V2SettingsProps {
  readonly document: SceneDocumentV1;
  readonly pages: ReturnType<typeof import('./useV2Pages').useV2Pages>;
  readonly pageId: string;
  readonly saveStatus: V2SaveStatus;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly readOnly: boolean;
  readonly canvasUnavailable: boolean;
  readonly tool: V2Tool;
  readonly zoomPercent: number;
  readonly treeOpen: boolean;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  readonly onRetrySave: () => void;
  readonly onReload: () => void;
  readonly onToast: (toast: ToastItem) => void;
  readonly onRename: (name: string) => void;
  readonly workspace?: {
    readonly name: string | null;
    readonly onOpenFolder: () => void;
    readonly onCloseFolder: () => void;
  };
  readonly onToolChange: (tool: V2Tool) => void;
  readonly toolConfig: V2ToolConfig;
  readonly onPickShape: (shape: ShapeKind) => void;
  readonly onPlaceShape: (shape: ShapeKind, square?: boolean) => void;
  readonly onPickConnector: (kind: V2ConnectorTool) => void;
  readonly iconsOpen: boolean;
  readonly onIconsOpenChange: (open: boolean) => void;
  readonly onInsertIcon: (icon: IconChoice) => void;
  readonly moreOpen: boolean;
  readonly onMoreOpenChange: (open: boolean) => void;
  readonly onPickMore: (item: V2MoreItem) => void;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly onZoomTo: (percent: number) => void;
  readonly onFitView: () => void;
  readonly onToggleTree: () => void;
  readonly onOpenExport: (anchor: HTMLElement | null) => void;
  readonly onOpenFile: () => void;
  readonly onOpenShare?: (anchor: HTMLElement | null) => void;
  readonly onDismissExport: () => void;
  readonly onEditShared?: () => Promise<void>;
}

export function V2Chrome(props: V2ChromeProps): React.JSX.Element {
  return (
    <>
      <V2DocumentBar
        preferences={props.preferences} canvasDefaultColor={props.canvasDefaultColor}
        onPreferencesChange={props.onPreferencesChange}
        document={props.document}
        pages={props.pages}
        pageId={props.pageId}
        saveStatus={props.saveStatus}
        readOnly={props.readOnly}
        onRetrySave={props.onRetrySave}
        onReload={props.onReload}
        onToast={props.onToast}
        onRename={props.onRename}
        {...(props.workspace ? { workspace: props.workspace } : {})}
        onOpenExport={props.onOpenExport}
        onOpenFile={props.onOpenFile}
        {...(props.onOpenShare ? { onOpenShare: props.onOpenShare } : {})}
        onDismissExport={props.onDismissExport}
        {...(props.onEditShared ? { onEditShared: props.onEditShared } : {})}
      />
      {props.readOnly || props.canvasUnavailable ? null : (
        <V2CreationToolbar tool={props.tool} onToolChange={props.onToolChange}
          toolConfig={props.toolConfig} onPickShape={props.onPickShape}
          onPlaceShape={props.onPlaceShape}
          onPickConnector={props.onPickConnector}
          iconsOpen={props.iconsOpen} onIconsOpenChange={props.onIconsOpenChange} onInsertIcon={props.onInsertIcon}
          moreOpen={props.moreOpen} onMoreOpenChange={props.onMoreOpenChange} onPickMore={props.onPickMore} />
      )}
      {props.canvasUnavailable ? null : <V2CameraControls
        preferences={props.preferences} canvasDefaultColor={props.canvasDefaultColor}
        onPreferencesChange={props.onPreferencesChange}
        canUndo={props.canUndo} canRedo={props.canRedo}
        onUndo={props.onUndo} onRedo={props.onRedo}
        zoomPercent={props.zoomPercent}
        treeOpen={props.treeOpen}
        onZoomIn={props.onZoomIn}
        onZoomOut={props.onZoomOut}
        onZoomTo={props.onZoomTo}
        onFitView={props.onFitView}
        onToggleTree={props.onToggleTree}
      />}
    </>
  );
}
