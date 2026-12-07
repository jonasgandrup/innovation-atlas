/**
 * Launch images for the atlas opened from the Home Screen on iPhone and iPad. iOS shows one while the page loads; it
 * matches the launch screen (the icon, in the same place, on the same ground) so the app seems to open straight into it.
 * iOS picks an image by exact screen size, so there is one per current device size, portrait, in light and dark.
 */
const DEVICES: [w: number, h: number, dpr: number][] = [
  [440, 956, 3], [430, 932, 3], [428, 926, 3], [402, 874, 3], [393, 852, 3], [390, 844, 3], [375, 812, 3],
  [414, 896, 2], [375, 667, 2],
  [1032, 1376, 2], [1024, 1366, 2], [834, 1194, 2], [820, 1180, 2], [810, 1080, 2], [768, 1024, 2], [744, 1133, 2],
];

export const SPLASH_THEMES = { light: "#f5f5f7", dark: "#000000" } as const;
export type SplashTheme = keyof typeof SPLASH_THEMES;

/** The launch screen's icon: its size, and how far its centre sits above the middle of the screen (CSS px). */
export const LAUNCH_ICON = { size: 88, lift: 61 };

export const SPLASHES = DEVICES.flatMap(([w, h, dpr]) =>
  (Object.keys(SPLASH_THEMES) as SplashTheme[]).map((theme) => ({
    file: `${w * dpr}x${h * dpr}-${theme}.png`,
    w, h, dpr, theme,
    media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait) and (prefers-color-scheme: ${theme})`,
  })),
);
