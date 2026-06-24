import {
  GEOMETRY_COMMAND_TYPES,
  GEOMETRY_COMPONENT_TYPES,
  type CircleLabRenderProps,
  type GeometryBoardElement,
  type GeometryBoardLiteRenderProps,
  type GeometryCommand,
  type GeometryPoint,
  type PointSetRenderProps,
  type PolygonLabRenderProps,
  type SegmentAndAngleBoardRenderProps,
  type TriangleLabRenderProps,
} from "@zhiqiran/protocol";
import type { Point2D } from "@zhiqiran/shared-types";

import type { RuntimeModule } from "../types/public-types";

export interface GeometryRuntimeState {
  readonly geometryBoard: GeometryBoardLiteRenderProps;
  readonly pointSet: PointSetRenderProps;
  readonly segmentBoard: SegmentAndAngleBoardRenderProps;
  readonly triangleLab: TriangleLabRenderProps;
  readonly circleLab: CircleLabRenderProps;
  readonly polygonLab: PolygonLabRenderProps;
}

const componentIds = {
  geometryBoard: "demo-geometry-board",
  pointSet: "demo-point-set",
  segmentBoard: "demo-segment-angle-board",
  triangleLab: "demo-triangle-lab",
  circleLab: "demo-circle-lab",
  polygonLab: "demo-polygon-lab",
} as const;

function cloneState<TState>(state: TState): TState {
  return JSON.parse(JSON.stringify(state)) as TState;
}

function regularizeVertices(vertices: Point2D[]): Point2D[] {
  const count = vertices.length;
  const radius = 4;
  return Array.from({ length: count }, (_, index) => {
    const angle = (-90 + (360 / count) * index) * (Math.PI / 180);
    return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
  });
}

const geometryBoardElements: GeometryBoardElement[] = [
  { id: "point-a", type: "point", position: { x: -4, y: 2 }, label: "A" },
  { id: "point-b", type: "point", position: { x: 3, y: 3 }, label: "B" },
];

const pointSetPoints: GeometryPoint[] = [
  { id: "p1", label: "P", position: { x: -4, y: 2 } },
  { id: "p2", label: "Q", position: { x: -1, y: 3.5 } },
];

export const defaultGeometryRuntimeState: GeometryRuntimeState = {
  geometryBoard: {
    elements: geometryBoardElements,
    showGrid: true,
    showCoordinates: true,
    showMeasurements: true,
    snapToGrid: true,
    snapToAngle: false,
    allowConstruction: true,
    allowDrag: true,
    theme: "classic",
  },
  pointSet: {
    points: pointSetPoints,
    labelMode: "nameWithCoordinates",
    showCoordinates: true,
    draggable: true,
    constraint: "保持在第一象限",
    style: "soft",
  },
  segmentBoard: {
    points: [
      { id: "a", label: "A", position: { x: -4, y: -1 } },
      { id: "b", label: "B", position: { x: 3, y: -2 } },
      { id: "c", label: "C", position: { x: -1, y: 4 } },
    ],
    segments: [
      { id: "ab", startId: "a", endId: "b" },
      { id: "bc", startId: "b", endId: "c" },
    ],
    angles: [{ id: "angle-a", vertexId: "a", fromId: "b", toId: "c" }],
    showLengths: true,
    showAngleValues: true,
    showBisector: false,
    showPerpendicularMarker: false,
    showParallelMarker: false,
  },
  triangleLab: {
    vertices: [
      { x: -4, y: -1 },
      { x: 4, y: -2 },
      { x: -1, y: 4 },
    ],
    showSideLengths: true,
    showAngles: true,
    showArea: true,
    showPerimeter: true,
    showAltitude: false,
    showMedian: false,
    showAngleBisector: false,
    showCircumcenter: false,
    showIncenter: false,
    showCentroid: true,
    showOrthocenter: false,
  },
  circleLab: {
    center: { x: 0, y: 0 },
    radius: 3.5,
    showRadius: true,
    showDiameter: true,
    showChord: true,
    showArc: true,
    showSector: false,
    showTangent: false,
    showCentralAngle: true,
    showInscribedAngle: false,
  },
  polygonLab: {
    polygonType: "hexagon",
    vertices: [
      { x: -4, y: 0 },
      { x: -1.5, y: 4 },
      { x: 2.5, y: 3.5 },
      { x: 4.5, y: 0.5 },
      { x: 2, y: -3.5 },
      { x: -2.5, y: -3 },
    ],
    showInteriorAngles: true,
    showExteriorAngles: false,
    showDiagonals: true,
    showArea: true,
    allowVertexDrag: true,
  },
};

export const geometryRuntimeModule: RuntimeModule<GeometryRuntimeState, GeometryCommand> = {
  sceneType: "geometry",
  defaultState: defaultGeometryRuntimeState,
  cloneState,
  adapters: [
    {
      componentType: GEOMETRY_COMPONENT_TYPES.geometryBoardLite,
      componentIds: [componentIds.geometryBoard],
      executeCommand(state, command) {
        switch (command.type) {
          case GEOMETRY_COMMAND_TYPES.addPoint:
            return {
              ...state,
              geometryBoard: {
                ...state.geometryBoard,
                elements: [
                  ...state.geometryBoard.elements,
                  {
                    id: command.params.id ?? `point-${state.geometryBoard.elements.length + 1}`,
                    type: "point",
                    label: command.params.label ?? "N",
                    position: { x: command.params.x, y: command.params.y },
                  },
                ],
              },
            };
          case GEOMETRY_COMMAND_TYPES.addSegment:
            return {
              ...state,
              geometryBoard: {
                ...state.geometryBoard,
                elements: [
                  ...state.geometryBoard.elements,
                  {
                    id: command.params.id,
                    type: "segment",
                    from: command.params.from,
                    to: command.params.to,
                    label: command.params.label,
                  },
                ],
              },
            };
          case GEOMETRY_COMMAND_TYPES.addCircle:
            return {
              ...state,
              geometryBoard: {
                ...state.geometryBoard,
                elements: [
                  ...state.geometryBoard.elements,
                  {
                    id: command.params.id,
                    type: "circle",
                    center: command.params.center,
                    radius: command.params.radius,
                    label: command.params.label,
                  },
                ],
              },
            };
          case GEOMETRY_COMMAND_TYPES.highlightShape:
            return {
              ...state,
              geometryBoard: {
                ...state.geometryBoard,
                elements: state.geometryBoard.elements.map((item) =>
                  item.id === command.params.elementId ? { ...item, highlighted: true } : item,
                ),
              },
            };
          case GEOMETRY_COMMAND_TYPES.resetGeometryBoard:
            return {
              ...state,
              geometryBoard: cloneState(defaultGeometryRuntimeState.geometryBoard),
            };
          default:
            throw new Error(`几何总画板适配器不支持指令：${command.type}`);
        }
      },
      exportConfig(state) {
        return state.geometryBoard;
      },
      importConfig(state, config) {
        return {
          ...state,
          geometryBoard: {
            ...state.geometryBoard,
            ...(config as Partial<GeometryBoardLiteRenderProps>),
          },
        };
      },
      reset(state) {
        return {
          ...state,
          geometryBoard: cloneState(defaultGeometryRuntimeState.geometryBoard),
        };
      },
    },
    {
      componentType: GEOMETRY_COMPONENT_TYPES.pointSet,
      componentIds: [componentIds.pointSet],
      executeCommand(state, command) {
        switch (command.type) {
          case GEOMETRY_COMMAND_TYPES.movePoint:
          case GEOMETRY_COMMAND_TYPES.setPointPosition:
            return {
              ...state,
              pointSet: {
                ...state.pointSet,
                points: state.pointSet.points.map((item) =>
                  item.id === command.params.pointId
                    ? {
                        ...item,
                        position: { x: command.params.x, y: command.params.y },
                      }
                    : item,
                ),
              },
            };
          case GEOMETRY_COMMAND_TYPES.renamePoint:
            return {
              ...state,
              pointSet: {
                ...state.pointSet,
                points: state.pointSet.points.map((item) =>
                  item.id === command.params.pointId
                    ? { ...item, label: command.params.label }
                    : item,
                ),
              },
            };
          case GEOMETRY_COMMAND_TYPES.highlightPoint:
            return {
              ...state,
              pointSet: {
                ...state.pointSet,
                points: state.pointSet.points.map((item) =>
                  item.id === command.params.pointId ? { ...item, highlighted: true } : item,
                ),
              },
            };
          case GEOMETRY_COMMAND_TYPES.showPointCoordinates:
            return { ...state, pointSet: { ...state.pointSet, showCoordinates: true } };
          case GEOMETRY_COMMAND_TYPES.hidePointCoordinates:
            return { ...state, pointSet: { ...state.pointSet, showCoordinates: false } };
          default:
            throw new Error(`点集适配器不支持指令：${command.type}`);
        }
      },
      exportConfig(state) {
        return state.pointSet;
      },
      importConfig(state, config) {
        return { ...state, pointSet: { ...state.pointSet, ...(config as Partial<PointSetRenderProps>) } };
      },
      reset(state) {
        return { ...state, pointSet: cloneState(defaultGeometryRuntimeState.pointSet) };
      },
    },
    {
      componentType: GEOMETRY_COMPONENT_TYPES.segmentAndAngleBoard,
      componentIds: [componentIds.segmentBoard],
      executeCommand(state, command) {
        switch (command.type) {
          case GEOMETRY_COMMAND_TYPES.highlightAngle:
            return {
              ...state,
              segmentBoard: {
                ...state.segmentBoard,
                angles: state.segmentBoard.angles.map((item) =>
                  item.id === command.params.angleId ? { ...item, highlighted: true } : item,
                ),
              },
            };
          case GEOMETRY_COMMAND_TYPES.drawBisector:
            return { ...state, segmentBoard: { ...state.segmentBoard, showBisector: true } };
          case GEOMETRY_COMMAND_TYPES.drawPerpendicular:
            return {
              ...state,
              segmentBoard: { ...state.segmentBoard, showPerpendicularMarker: true },
            };
          case GEOMETRY_COMMAND_TYPES.drawParallel:
            return {
              ...state,
              segmentBoard: { ...state.segmentBoard, showParallelMarker: true },
            };
          default:
            throw new Error(`线段角度板适配器不支持指令：${command.type}`);
        }
      },
      exportConfig(state) {
        return state.segmentBoard;
      },
      importConfig(state, config) {
        return {
          ...state,
          segmentBoard: {
            ...state.segmentBoard,
            ...(config as Partial<SegmentAndAngleBoardRenderProps>),
          },
        };
      },
      reset(state) {
        return {
          ...state,
          segmentBoard: cloneState(defaultGeometryRuntimeState.segmentBoard),
        };
      },
    },
    {
      componentType: GEOMETRY_COMPONENT_TYPES.triangleLab,
      componentIds: [componentIds.triangleLab],
      executeCommand(state, command) {
        switch (command.type) {
          case GEOMETRY_COMMAND_TYPES.moveVertex: {
            const vertices = [...state.triangleLab.vertices] as [Point2D, Point2D, Point2D];
            vertices[command.params.index] = {
              x: command.params.x,
              y: command.params.y,
            };
            return { ...state, triangleLab: { ...state.triangleLab, vertices } };
          }
          case GEOMETRY_COMMAND_TYPES.showTriangleCenter:
            return {
              ...state,
              triangleLab: {
                ...state.triangleLab,
                showCentroid: command.params.center === "centroid",
                showCircumcenter: command.params.center === "circumcenter",
                showIncenter: command.params.center === "incenter",
                showOrthocenter: command.params.center === "orthocenter",
              },
            };
          case GEOMETRY_COMMAND_TYPES.drawAltitude:
            return { ...state, triangleLab: { ...state.triangleLab, showAltitude: true } };
          case GEOMETRY_COMMAND_TYPES.drawMedian:
            return { ...state, triangleLab: { ...state.triangleLab, showMedian: true } };
          default:
            throw new Error(`三角形实验板适配器不支持指令：${command.type}`);
        }
      },
      exportConfig(state) {
        return state.triangleLab;
      },
      importConfig(state, config) {
        return {
          ...state,
          triangleLab: { ...state.triangleLab, ...(config as Partial<TriangleLabRenderProps>) },
        };
      },
      reset(state) {
        return { ...state, triangleLab: cloneState(defaultGeometryRuntimeState.triangleLab) };
      },
    },
    {
      componentType: GEOMETRY_COMPONENT_TYPES.circleLab,
      componentIds: [componentIds.circleLab],
      executeCommand(state, command) {
        switch (command.type) {
          case GEOMETRY_COMMAND_TYPES.setRadius:
            return { ...state, circleLab: { ...state.circleLab, radius: command.params.radius } };
          case GEOMETRY_COMMAND_TYPES.drawTangent:
            return { ...state, circleLab: { ...state.circleLab, showTangent: true } };
          case GEOMETRY_COMMAND_TYPES.highlightArc:
            return {
              ...state,
              circleLab: { ...state.circleLab, showArc: true, showSector: true },
            };
          default:
            throw new Error(`圆实验板适配器不支持指令：${command.type}`);
        }
      },
      exportConfig(state) {
        return state.circleLab;
      },
      importConfig(state, config) {
        return { ...state, circleLab: { ...state.circleLab, ...(config as Partial<CircleLabRenderProps>) } };
      },
      reset(state) {
        return { ...state, circleLab: cloneState(defaultGeometryRuntimeState.circleLab) };
      },
    },
    {
      componentType: GEOMETRY_COMPONENT_TYPES.polygonLab,
      componentIds: [componentIds.polygonLab],
      executeCommand(state, command) {
        switch (command.type) {
          case GEOMETRY_COMMAND_TYPES.moveVertex: {
            const vertices = [...state.polygonLab.vertices];
            vertices[command.params.index] = {
              x: command.params.x,
              y: command.params.y,
            };
            return { ...state, polygonLab: { ...state.polygonLab, vertices } };
          }
          case GEOMETRY_COMMAND_TYPES.addDiagonals:
            return { ...state, polygonLab: { ...state.polygonLab, showDiagonals: true } };
          case GEOMETRY_COMMAND_TYPES.showAreaDecomposition:
            return { ...state, polygonLab: { ...state.polygonLab, showArea: true } };
          case GEOMETRY_COMMAND_TYPES.regularizePolygon:
            return {
              ...state,
              polygonLab: {
                ...state.polygonLab,
                vertices: regularizeVertices(state.polygonLab.vertices),
              },
            };
          default:
            throw new Error(`多边形实验板适配器不支持指令：${command.type}`);
        }
      },
      exportConfig(state) {
        return state.polygonLab;
      },
      importConfig(state, config) {
        return { ...state, polygonLab: { ...state.polygonLab, ...(config as Partial<PolygonLabRenderProps>) } };
      },
      reset(state) {
        return { ...state, polygonLab: cloneState(defaultGeometryRuntimeState.polygonLab) };
      },
    },
  ],
};
