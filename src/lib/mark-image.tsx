import { ImageResponse } from "next/og";
import { iconSvg } from "./mark";

/** The mark as a data URL, for drawing it into the generated PNGs. Build time only. */
export const markDataUrl = (opts?: Parameters<typeof iconSvg>[0]) =>
  `data:image/svg+xml;base64,${Buffer.from(iconSvg(opts)).toString("base64")}`;

/** The app icon as a square PNG (the system rounds it). */
export function iconPng(size: number, opts?: Parameters<typeof iconSvg>[0]) {
  return new ImageResponse(
    // eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG at build time
    <img src={markDataUrl({ square: true, ...opts })} width={size} height={size} alt="" />,
    { width: size, height: size },
  );
}
