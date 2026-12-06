/**
 * Piecewise-linear time axis: deep time (from the first stone tools, 3.3 million years ago) and
 * ancient history are compressed, and recent centuries, where most documented innovation sits,
 * get more room. Maps a year to [0, 1] and back.
 */
const STOPS: [number, number][] = [
  [-3300000, 0],
  [-1000000, 0.03],
  [-300000, 0.055],
  [-100000, 0.075],
  [-40000, 0.095],
  [-10000, 0.12],
  [-3000, 0.182],
  [-500, 0.243],
  [500, 0.305],
  [1450, 0.384],
  [1700, 0.463],
  [1800, 0.534],
  [1900, 0.648],
  [1950, 0.762],
  [2000, 0.894],
  [2026, 1],
];
export const MIN_YEAR = STOPS[0][0];
export const MAX_YEAR = STOPS[STOPS.length - 1][0];

export function yearToT(y: number) {
  if (y <= MIN_YEAR) return 0;
  if (y >= MAX_YEAR) return 1;
  for (let i = 1; i < STOPS.length; i++) {
    const [y1, t1] = STOPS[i];
    if (y <= y1) {
      const [y0, t0] = STOPS[i - 1];
      return t0 + ((y - y0) / (y1 - y0)) * (t1 - t0);
    }
  }
  return 1;
}

export function tToYear(t: number) {
  if (t <= 0) return MIN_YEAR;
  if (t >= 1) return MAX_YEAR;
  for (let i = 1; i < STOPS.length; i++) {
    const [y1, t1] = STOPS[i];
    if (t <= t1) {
      const [y0, t0] = STOPS[i - 1];
      const y = y0 + ((t - t0) / (t1 - t0)) * (y1 - y0);
      // Snap to sensible steps for the era.
      const step = y < -300000 ? 50000 : y < -40000 ? 5000 : y < -10000 ? 1000 : y < -1000 ? 100 : y < 1000 ? 10 : 1;
      return Math.round(y / step) * step;
    }
  }
  return MAX_YEAR;
}

export const AXIS_TICKS = [-3000000, -1000000, -300000, -100000, -10000, -3000, -500, 500, 1450, 1700, 1800, 1900, 1950, 2000];
