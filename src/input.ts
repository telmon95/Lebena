// Shared mutable state between the touch layer and the 3D loop.
export const view = {
  yaw: 0,        // 0 = looking from the front of the gate
  zoom: 1,
  top: false,
  cam: 'play' as 'play' | 'top' | 'yard',
  spin: 0,       // -1 right, 0 none, 1 left
  aim: null as { dx: number; dz: number } | null,
  marbleScreen: { x: -999, y: -999 },
}
