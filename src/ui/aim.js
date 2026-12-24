// Normalized coordinates on the liquid disk. Both renderers put the stream,
// surface disturbance and new dye at the same position inside the rim.
export function aim(control, reduced = false) {
  const pitch = reduced ? 0 : control.pitch || 0, roll = reduced ? 0 : control.roll || 0;
  return { x: .1 + Math.max(-.55,Math.min(.55,roll / 60)), z: -.14 - pitch * .007 };
}
