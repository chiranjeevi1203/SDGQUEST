// World layout: where everything lives on the main floating island (metres).
// The island top is y = 0. The player arrives at the hub in the south and the path leads north to the Recycling Arena.
export const L = {
  // Hub: plaza, entrance gate (north), leaderboard (right), signpost, arena portal (left)
  hub: { x: 0, z: 42.5, r: 7.2 },
  arrival: { x: 0, z: 44 },
  start: { x: 0, z: 46.5 },
  gate: { x: 0, z: 36.4 },
  leaderboard: { x: 6.4, z: 40.6, rot: -0.95 },
  signpost: { x: -3.4, z: 38.6 },
  portal: { x: -6.2, z: 43.2, rot: 1.15 },

  lake: { x: 17, z: -2, rx: 9.5, rz: 11 },
  dock: { x0: 5.2, x1: 12.5, z: -6.5, w: 1.8 },
  pond: { x: -17, z: 13, rx: 6.2, rz: 4.8 },
  // stream from the pond to the lake (flows east)
  stream: [[-11.5, 12.2], [-6, 10.6], [-1.5, 10], [3.5, 10], [6.8, 7.2], [8.6, 3], [10, -0.5]],
  streamW: 1.55,
  bridge: { x: 0.5, z: 10, len: 8.4, w: 2.6, h: 1.15 }, // stone arch bridge (runs north-south)

  house: { x: -21.5, z: -21, rot: Math.PI / 2 },        // SDG House (door faces +x)
  station: { x: 0, z: -51 },          // recycling longhouse centre
  stationSpot: { x: 0, z: -40.2 },    // where the player stands to sort
  campfire: { x: -14, z: -41 },
  windmill: { x: -33, z: 15 },
  nursery: { x: 10.5, z: 23.5 },
  cottages: [
    { x: -13.5, z: 41, rot: 1.0, c: 0 }, { x: 14.5, z: 35, rot: -0.75, c: 1 }, { x: -21, z: 30, rot: 1.25, c: 2 },
    { x: 24, z: 18, rot: -1.5, c: 1 }, { x: -31, z: -4, rot: 1.55, c: 0 }, { x: -29, z: 40, rot: 0.6, c: 2 },
  ],
  appleTrees: [[-9.5, 32.5], [7, 29.5], [-11, 22], [6.5, 15.5], [-9, -3.5]],
  spiritGrove: { x: 33, z: -38 },
  // Winding path from the gate to the recycling arena (17 SDG boards along it)
  path: [
    [0, 38], [-2.5, 31], [-5, 24.5], [-4.2, 18.5], [0.5, 14.6], [0.5, 10], [0.5, 5.4], [-1.5, -0.5],
    [-5, -6.5], [-9, -12.5], [-11, -19], [-9, -26], [-5, -32.5], [0, -38.5],
  ],
  // short stone side-paths
  spurs: [
    [[-10.8, -20.2], [-13, -20.8], [-14.6, -21]],           // to the SDG House door
    [[-2.6, -2.6], [1.5, -5], [5.4, -6.5]],                 // to the boat dock
  ],
};
