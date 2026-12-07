import { iconPng } from "@/lib/mark-image";

// favicon.ico, for browsers and places (bookmarks, Windows, feed readers) that ask for it rather than the SVG:
// the tab version of the mark at 16, 32 and 48 px, as PNGs packed into one .ico file.
export const dynamic = "force-static";

export async function GET() {
  const sizes = [16, 32, 48];
  const pngs = await Promise.all(sizes.map(async (s) => Buffer.from(await iconPng(s, { small: true }).arrayBuffer())));
  const head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(0, 0); // reserved
  head.writeUInt16LE(1, 2); // type: icon
  head.writeUInt16LE(sizes.length, 4);
  let offset = head.length;
  sizes.forEach((s, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(s, e); // width
    head.writeUInt8(s, e + 1); // height
    head.writeUInt16LE(1, e + 4); // colour planes
    head.writeUInt16LE(32, e + 6); // bits per pixel
    head.writeUInt32LE(pngs[i].length, e + 8);
    head.writeUInt32LE(offset, e + 12);
    offset += pngs[i].length;
  });
  return new Response(Buffer.concat([head, ...pngs]), { headers: { "Content-Type": "image/x-icon" } });
}
