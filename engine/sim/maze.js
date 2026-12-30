// Pure maze geometry for StarBuggy Challenge Screens (no DOM, no rendering).
// Matches docs/rulebook.md in the main StarBuggy engine.

export const BLOCK_PITCH = 24.0;         // Center-to-center distance between parallel roads
export const BUILDING_SIZE = 16.0;       // Square building width & height
export const ROAD_WIDTH = 8.0;           // Clear road gap between adjacent buildings
export const BORDER_PAD = 5.0;           // Outer road centerline to inner frame edge
export const HEADER_HEIGHT = 18.0;       // Top HUD band above the playfield frame
export const OUTER_MARGIN = 4.0;         // Black outer margin around playfield frame
export const FRAME_STROKE = 1.28;        // Fuchsia rounded frame thickness
export const FRAME_CORNER_RADIUS = 3.0;  // Fuchsia inner corner radius

export function createMaze(buildingsPerSide = 8) {
  const n = Math.max(2, Math.min(24, Math.floor(buildingsPerSide)));
  const roadCount = n + 1;
  const innerSize = n * BLOCK_PITCH + 2 * BORDER_PAD;
  const worldWidth = innerSize + 2 * OUTER_MARGIN;
  const worldHeight = HEADER_HEIGHT + innerSize + 2 * OUTER_MARGIN;

  return {
    buildingsPerSide: n,
    roadCount,
    blockPitch: BLOCK_PITCH,
    buildingSize: BUILDING_SIZE,
    roadWidth: ROAD_WIDTH,
    borderPad: BORDER_PAD,
    headerHeight: HEADER_HEIGHT,
    outerMargin: OUTER_MARGIN,
    innerSize,
    playfieldX: OUTER_MARGIN,
    playfieldY: HEADER_HEIGHT + OUTER_MARGIN,
    worldWidth,
    worldHeight,
    minRoad: BORDER_PAD,
    maxRoad: BORDER_PAD + n * BLOCK_PITCH,
  };
}

export function roadCenter(index) {
  return BORDER_PAD + index * BLOCK_PITCH;
}

export function nearestRoadIndex(coord, maze) {
  const raw = Math.round((coord - BORDER_PAD) / BLOCK_PITCH);
  return Math.max(0, Math.min(maze.buildingsPerSide, raw));
}

export function nearestRoadCenter(coord, maze) {
  return roadCenter(nearestRoadIndex(coord, maze));
}

export function buildingRect(col, row) {
  const halfGap = ROAD_WIDTH * 0.5;
  return {
    x: BORDER_PAD + col * BLOCK_PITCH + halfGap,
    y: BORDER_PAD + row * BLOCK_PITCH + halfGap,
    w: BUILDING_SIZE,
    h: BUILDING_SIZE,
    cx: BORDER_PAD + col * BLOCK_PITCH + BLOCK_PITCH * 0.5,
    cy: BORDER_PAD + row * BLOCK_PITCH + BLOCK_PITCH * 0.5,
  };
}

export function toGridCoord(coord) {
  return (coord - BORDER_PAD) / BLOCK_PITCH;
}
