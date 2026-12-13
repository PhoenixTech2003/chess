export const cameraCommands = [
  ["left", "Rotate left", "M7 4 3 8l4 4M3 8h11a6 6 0 1 1 0 12h-3"],
  ["right", "Rotate right", "M17 4l4 4-4 4m4-4H10a6 6 0 0 0 0 12h3"],
  ["out", "Zoom out", "M5 12h14"],
  ["in", "Zoom in", "M5 12h14M12 5v14"],
  ["top", "View from above", "M4 4h16v16H4zM12 4v16M4 12h16"],
  ["reset", "Reset camera", "M3 11a9 9 0 1 1 2 7M3 5v6h6M9 12l3-3 3 3-3 3z"],
] as const
