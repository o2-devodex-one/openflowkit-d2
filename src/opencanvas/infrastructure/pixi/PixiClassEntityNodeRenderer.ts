import { Container, Graphics } from 'pixi.js';
import { createBounds2d } from '../../domain/geometry/bounds';
import { applyMatrixToPoint } from '../../domain/geometry/matrix';
import type { Matrix2d } from '../../domain/geometry/types';
import type { SceneNode } from '../../domain/document/types';
import { basicNodeOutlinePoints } from '../../domain/nodes/basicNodeOutline';
import {
  projectClassEntityNodeVisual,
  type PixiClassEntityNodeVisual,
} from './classEntityNodeVisual';
import { drawDashedPath } from './PixiConnectorRenderer';
import type { PixiNodeDebugRecord } from './pixiNodeDebug';
import { drawPixiLocalRect, drawPixiNodeOutline } from './pixiNodeOutline';
import { applyPixiNodeMatrix } from './pixiNodeTransform';
import { createPixiText } from './pixiText';
import {
  classEntityLayout,
  type ClassEntityLayout,
  CLASS_ENTITY_HEADER_HEIGHT as HEADER_HEIGHT,
} from '../../domain/nodes/classEntityRows';

export interface PixiClassEntityNodeDrawResult {
  readonly label: Container;
  readonly debug: PixiNodeDebugRecord;
}

export class PixiClassEntityNodeRenderer {
  drawNode(
    node: SceneNode,
    matrix: Matrix2d,
    graphics: Graphics
  ): PixiClassEntityNodeDrawResult | null {
    const visual = projectClassEntityNodeVisual(node);
    if (!visual) return null;
    const layout = classEntityLayout(node)!;
    this.drawChrome(node, matrix, graphics, visual, layout);
    const label = this.createLabel(layout, visual);
    label.alpha = visual.opacity;
    applyPixiNodeMatrix(label, matrix);
    const rowCount =
      visual.presentation.kind === 'class'
        ? visual.presentation.attributes.length + visual.presentation.methods.length
        : visual.presentation.fields.length;
    return {
      label,
      debug: {
        id: node.id,
        kind: visual.presentation.kind,
        shape: visual.presentation.kind === 'class' ? 'class-compartments' : 'entity-table',
        fill: visual.fill,
        stroke: visual.stroke,
        mediaState: 'none',
        rowCount,
        compartmentCount: visual.presentation.kind === 'class' ? 3 : 2,
      },
    };
  }

  private drawChrome(
    node: SceneNode,
    matrix: Matrix2d,
    graphics: Graphics,
    visual: PixiClassEntityNodeVisual,
    layout: ClassEntityLayout
  ): void {
    const shape = visual.cornerRadius > 0 ? 'rounded' : 'rectangle';
    const alpha = visual.opacity;
    const strokeAlpha = alpha * visual.strokeAlpha;

    if (visual.multiple) {
      for (const offset of [8, 4]) {
        drawPixiNodeOutline(
          graphics,
          shape,
          node.size,
          { ...matrix, tx: matrix.tx + offset, ty: matrix.ty - offset },
          undefined,
          visual.cornerRadius,
        );
        if (visual.fillAlpha > 0) graphics.fill({ color: visual.fill, alpha: alpha * visual.fillAlpha });
        if (visual.strokeAlpha > 0 && visual.strokeWidth > 0) {
          graphics.stroke({ color: visual.stroke, width: visual.strokeWidth, alpha: strokeAlpha });
        }
      }
    }

    if (visual.shadow && visual.fillAlpha > 0) {
      drawPixiNodeOutline(
        graphics,
        shape,
        node.size,
        { ...matrix, tx: matrix.tx + 2, ty: matrix.ty + 4 },
        undefined,
        visual.cornerRadius,
      );
      graphics.fill({ color: 0x0f172a, alpha: 0.12 * alpha });
    }

    drawPixiNodeOutline(graphics, shape, node.size, matrix, undefined, visual.cornerRadius);
    if (visual.fillAlpha > 0) {
      graphics.fill({ color: visual.fill, alpha: alpha * visual.fillAlpha });
      drawPixiLocalRect(
        graphics,
        createBounds2d(1, 1, Math.max(0, node.size.width - 2), HEADER_HEIGHT - 1),
        matrix,
        Math.max(0, visual.cornerRadius - 1),
      );
      graphics.fill({ color: visual.headerFill, alpha: alpha * visual.fillAlpha });
    }

    if (visual.strokeAlpha > 0 && visual.strokeWidth > 0) {
      if (visual.dash.length > 0) {
        const outline = basicNodeOutlinePoints(shape, node.size, undefined, visual.cornerRadius)
          .map((point) => applyMatrixToPoint(matrix, point));
        drawDashedPath(graphics, [...outline, outline[0]!], {
          color: `#${visual.stroke.toString(16).padStart(6, '0')}`,
          width: visual.strokeWidth,
          opacity: strokeAlpha,
          dash: visual.dash,
        });
      } else {
        drawPixiNodeOutline(graphics, shape, node.size, matrix, undefined, visual.cornerRadius);
        graphics.stroke({ color: visual.stroke, width: visual.strokeWidth, alpha: strokeAlpha });
      }
      for (const y of layout.dividers) {
        drawPixiLocalRect(graphics, createBounds2d(0, y, node.size.width, 1), matrix);
        graphics.fill({ color: visual.stroke, alpha: strokeAlpha });
      }
    }
  }

  private createLabel(layout: ClassEntityLayout, visual: PixiClassEntityNodeVisual): Container {
    const content = new Container();
    for (const run of layout.texts) {
      const text = createPixiText(run.text, {
        size: run.size,
        weight: String(run.weight),
        fill: visual[run.ink],
        family: run.family,
      });
      text.anchor.set(run.anchor === 'start' ? 0 : run.anchor === 'middle' ? 0.5 : 1, 0);
      text.position.set(run.x, run.y);
      content.addChild(text);
    }
    return content;
  }
}
