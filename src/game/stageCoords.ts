export function clientToStagePoint(
  clientX: number,
  clientY: number,
  isRotatedLandscape: boolean,
  portraitViewportWidth: number
): { x: number; y: number } {
  if (!isRotatedLandscape) {
    return { x: clientX, y: clientY };
  }
  // Container is rotated +90deg around top-left and translated +portraitViewportWidth on X
  return {
    x: clientY,
    y: portraitViewportWidth - clientX,
  };
}

export function clientDeltaToStageDelta(
  dx: number,
  dy: number,
  isRotatedLandscape: boolean
): { dx: number; dy: number } {
  if (!isRotatedLandscape) {
    return { dx, dy };
  }
  return {
    dx: dy,
    dy: -dx,
  };
}
