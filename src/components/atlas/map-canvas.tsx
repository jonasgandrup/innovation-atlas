"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { select, type Selection } from "d3-selection";
import { zoom as d3zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import "d3-transition";
import { easeCubicInOut } from "d3-ease";
import type { Dot, GeoData, Innovation, Mode, Person } from "@/lib/types";
import { GROUPS, type GroupId } from "@/lib/taxonomy";
import { yearToT } from "@/lib/timescale";

export type MapPalette = {
  landDot: string;
  landFill: string;
  border: string;
  ring: string;
  labelBg: string;
  labelFg: string;
  glow: boolean;
  groups: Record<GroupId, string>;
};

/**
 * Space the panels take from each side. `float`: the left panel floats over the map (the iPad sheet), so the
 * world isn't refitted beside it; it only keeps flights and callouts clear of it.
 */
export type Insets = { top: number; right: number; bottom: number; left: number; float?: boolean };
/** How far from the left the whole world is fitted. */
const fitLeftOf = (i: Insets) => (i.float ? 0 : i.left);

export type MapHandle = {
  zoomBy: (factor: number) => void;
  reset: () => void;
  flyToInnovation: (inv: Innovation) => void;
  /** Fit every place in a person's or a place's journeys. */
  flyToFocus: (focus: MapFocus) => void;
  /** What is under a point on screen (for a context menu): one person's dot, a place's callout, or nothing. */
  hitAt: (clientX: number, clientY: number) => MapHit;
};

export type MapHit = { kind: "dot"; dot: Dot } | { kind: "place"; ref: PlaceRef } | null;

/** A recorded place, as it appears in the data (a work location, birthplace or heritage). */
export type PlaceRef = { place: string; country: string; lat: number; lng: number };

/**
 * A person's or a place's page: the dots in `lit` stay bright and each trip's journey (heritage → birthplace →
 * where the work happened) is drawn. On a place page the place's own callout comes first, named by `anchor`.
 */
export type MapFocus = {
  trips: { inv: Innovation; people: Person[] }[];
  lit: Set<number>;
  anchor?: { lng: number; lat: number; title: string; sub: string };
  /** Fit these instead of every place in the trips (near you: you and the closest places, not where everyone came from). */
  fit?: { lng: number; lat: number }[];
  /** How far in a flight may zoom (default 4.5, a region): Near you goes closer. */
  maxZoom?: number;
};

/** What the pointer is over: one person's dot, or a grouped circle of several. */
export type HoverTarget = { dot: Dot; group?: Dot[] };

type Props = {
  geo: GeoData;
  dots: Dot[];
  mode: Mode;
  visible: Uint8Array;
  emphasis: GroupId | null;
  selected: Innovation | null;
  /** A person or place whose page is open. */
  focus: MapFocus | null;
  journeys: boolean;
  /** Ring each dot as it appears (while playing through time). */
  pulse: boolean;
  palette: MapPalette;
  insets: Insets;
  project: (lng: number, lat: number) => [number, number];
  onHover: (target: HoverTarget | null, x: number, y: number) => void;
  onSelect: (dot: Dot | null) => void;
  /** Whether a callout's place has a page, and opening it. */
  hasPlace: (p: PlaceRef) => boolean;
  onPlace: (p: PlaceRef) => void;
  /** The visitor's location, once they've asked for what happened near them: the blue dot, as in Maps. */
  me?: { lng: number; lat: number } | null;
  /** Tapping the blue dot. */
  onMe?: () => void;
};

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const TAU = Math.PI * 2;
const MAX_ZOOM = 16;
const FONT = "-apple-system, BlinkMacSystemFont, 'SF Pro Text', Inter, 'Segoe UI', Roboto, sans-serif";
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** The location blue, as in Maps (it reads on both the light and the dark map). */
const ME_BLUE = "#0a84ff";

type Bead = { x: number; y: number; n: number; g: number[]; ids: number[] };

type Engine = {
  W: number; H: number; dpr: number;
  s0: number; ox: number; oy: number;
  /** smallest zoom: lets a selection whose places span the globe fit between the panels */
  kMin: number;
  t: ZoomTransform;
  n: number;
  // animated state, base-map units for position and unit-spiral units for offset
  cx: Float32Array; cy: Float32Array; cdx: Float32Array; cdy: Float32Array;
  fx: Float32Array; fy: Float32Array; fdx: Float32Array; fdy: Float32Array;
  tx: Float32Array; ty: Float32Array; tdx: Float32Array; tdy: Float32Array;
  t0: Float64Array; dur: Float32Array;
  alpha: Float32Array; emph: Float32Array; appear: Float64Array;
  sx: Float32Array; sy: Float32Array;
  order: Uint32Array;
  grid: Map<number, number[]>;
  hover: number;
  /** previous visibility, to notice dots that just appeared */
  was: Uint8Array; born: Float64Array;
  /** 1 = places drawn as grouped circles (world zoom), 0 = one dot per person; eased between */
  beadMix: number;
  beads: Bead[]; beadKey: string; hoverBead: number;
  /** callouts drawn this frame that open a place page when clicked */
  labelHits: { px: number; py: number; w: number; h: number; refs: PlaceRef[] }[];
  /** fit animation when the sidebar opens or closes */
  fitFrom: [number, number, number] | null; fitTo: [number, number, number] | null; fitT0: number; fitLeft: number; fitTop: number;
  /** how much bigger dots are drawn when only a few are showing (eased) */
  boost: number;
  landCanvas: HTMLCanvasElement | null;
  landKey: string;
  landPath: Path2D | null;
  bordersPath: Path2D | null;
  glow: Map<string, HTMLCanvasElement>;
  sprites: Map<string, HTMLCanvasElement>;
  spriteKey: string;
  raf: number;
  last: number;
  selStart: number;
  initialized: boolean;
  mode: Mode | null;
};

function makeGlow(color: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, color);
  grad.addColorStop(0.25, color + "88");
  grad.addColorStop(1, color + "00");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

export const MapCanvas = forwardRef<MapHandle, Props>(function MapCanvas(props, ref) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const zoomRef = useRef<ZoomBehavior<HTMLCanvasElement, unknown> | null>(null);
  const selRef = useRef<Selection<HTMLCanvasElement, unknown, null, undefined> | null>(null);
  const hitRef = useRef<((x: number, y: number) => MapHit) | null>(null);
  const engRef = useRef<Engine | null>(null);
  const kick = useRef<() => void>(() => {});

  // ---- engine setup (once per dots array) --------------------------------------------------
  if (!engRef.current || engRef.current.n !== props.dots.length) {
    const n = props.dots.length;
    const f32 = () => new Float32Array(n);
    engRef.current = {
      W: 0, H: 0, dpr: 1, s0: 1, ox: 0, oy: 0, kMin: 1, t: zoomIdentity, n,
      cx: f32(), cy: f32(), cdx: f32(), cdy: f32(),
      fx: f32(), fy: f32(), fdx: f32(), fdy: f32(),
      tx: f32(), ty: f32(), tdx: f32(), tdy: f32(),
      t0: new Float64Array(n), dur: f32(),
      alpha: f32(), emph: new Float32Array(n).fill(1), appear: new Float64Array(n),
      sx: f32(), sy: f32(), order: new Uint32Array(n),
      grid: new Map(), hover: -1,
      was: new Uint8Array(n), born: new Float64Array(n),
      beadMix: 1, beads: [], beadKey: "", hoverBead: -1, labelHits: [],
      fitFrom: null, fitTo: null, fitT0: 0, fitLeft: -1, fitTop: -1, boost: 1,
      landCanvas: null, landKey: "", landPath: null, bordersPath: null,
      glow: new Map(), sprites: new Map(), spriteKey: "", raf: 0, last: 0, selStart: 0, initialized: false, mode: null,
    };
  }

  // ---- layout: target positions + sunflower offsets for the visible set ---------------------
  useEffect(() => {
    const e = engRef.current!;
    const { dots, mode, visible } = props;
    const now = performance.now();
    const modeChanged = e.mode !== null && e.mode !== mode;
    e.mode = mode;

    const clusters = new Map<string, number[]>();
    for (let i = 0; i < dots.length; i++) {
      const [x, y] = dots[i].pos[mode];
      e.tx[i] = x; e.ty[i] = y;
      if (!visible[i]) continue;
      const key = `${Math.round(x * 1.5)},${Math.round(y * 1.5)}`;
      let arr = clusters.get(key);
      if (!arr) clusters.set(key, (arr = []));
      arr.push(i);
    }
    for (const arr of clusters.values()) {
      arr.sort((a, b) => dots[a].groupOrder - dots[b].groupOrder || dots[a].innovation.year - dots[b].innovation.year);
      // centre the cluster on the mean position
      let mx = 0, my = 0;
      for (const i of arr) { mx += e.tx[i]; my += e.ty[i]; }
      mx /= arr.length; my /= arr.length;
      arr.forEach((i, j) => {
        e.tx[i] = mx; e.ty[i] = my;
        const r = Math.sqrt(j);
        e.tdx[i] = r * Math.cos(j * GOLDEN);
        e.tdy[i] = r * Math.sin(j * GOLDEN);
      });
    }
    for (let i = 0; i < dots.length; i++) {
      if (!e.initialized) {
        e.cx[i] = e.fx[i] = e.tx[i]; e.cy[i] = e.fy[i] = e.ty[i];
        e.cdx[i] = e.fdx[i] = e.tdx[i]; e.cdy[i] = e.fdy[i] = e.tdy[i];
        e.dur[i] = 0;
        // first load: light the dots up in chronological order
        const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        e.appear[i] = reduce ? 0 : now + 350 + yearToT(dots[i].innovation.year) * 2600;
        continue;
      }
      if (visible[i] && !e.was[i]) e.born[i] = now;
      e.fx[i] = e.cx[i]; e.fy[i] = e.cy[i]; e.fdx[i] = e.cdx[i]; e.fdy[i] = e.cdy[i];
      if (modeChanged) {
        e.t0[i] = now + (e.tx[i] / 1000) * 320 + (i % 7) * 12;
        e.dur[i] = 1100;
      } else {
        e.t0[i] = now;
        e.dur[i] = visible[i] ? 520 : 0;
        if (!visible[i]) { e.fdx[i] = e.cdx[i]; e.fdy[i] = e.cdy[i]; e.tdx[i] = e.cdx[i]; e.tdy[i] = e.cdy[i]; e.tx[i] = e.cx[i]; e.ty[i] = e.cy[i]; }
      }
    }
    e.was.set(visible);
    e.initialized = true;
    kick.current();
  }, [props.dots, props.mode, props.visible]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const e = engRef.current!;
    e.selStart = performance.now();
    kick.current();
  }, [props.selected, props.focus]);

  useEffect(() => { kick.current(); }, [props.emphasis, props.palette, props.journeys, props.me]);
  // the sidebar opening or closing refits the world beside it
  const refit = useRef<() => void>(() => {});
  useEffect(() => {
    const e = engRef.current!;
    // so does the map's top edge moving (on iPhone it sits under the map buttons, measured once they're drawn)
    if ((e.fitLeft >= 0 && e.fitLeft !== fitLeftOf(props.insets)) || (e.fitTop >= 0 && e.fitTop !== props.insets.top)) refit.current();
    else kick.current();
  }, [props.insets]);

  // ---- main effect: canvas, zoom, render loop -----------------------------------------------
  useEffect(() => {
    const canvas = canvasRef.current!;
    const wrap = wrapRef.current!;
    const ctx = canvas.getContext("2d")!;
    const e = engRef.current!;

    const toScreenX = (bx: number) => e.t.x + e.t.k * (e.ox + bx * e.s0);
    const toScreenY = (by: number) => e.t.y + e.t.k * (e.oy + by * e.s0);

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      const { insets } = propsRef.current;
      e.W = Math.max(1, r.width);
      e.H = Math.max(1, r.height);
      e.dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(e.W * e.dpr);
      canvas.height = Math.round(e.H * e.dpr);
      canvas.style.width = `${e.W}px`;
      canvas.style.height = `${e.H}px`;
      e.fitTo = null;
      e.fitLeft = fitLeftOf(insets);
      e.fitTop = insets.top;
      applyFit(computeFit());
      kick.current();
    };

    // how far the dots reach across the map, in any view (the land runs a little further, into the Pacific)
    let span: { dots: unknown; x: [number, number] } | null = null;
    const dataSpan = (width: number): [number, number] => {
      const { dots } = propsRef.current;
      if (span?.dots === dots) return span.x;
      let x0 = width, x1 = 0;
      for (const d of dots) for (const m of ["heritage", "birthplace", "location"] as const) { const x = d.pos[m][0]; if (x < x0) x0 = x; if (x > x1) x1 = x; }
      span = { dots, x: x1 > x0 ? [Math.max(0, x0 - 8), Math.min(width, x1 + 8)] : [0, width] };
      return span.x;
    };
    // the whole world, centred in the space the panels leave free
    const computeFit = (): [number, number, number] => {
      const { geo, insets } = propsRef.current;
      const availH = Math.max(120, e.H - insets.top - insets.bottom);
      const left = fitLeftOf(insets);
      let s0: number, ox: number;
      if (left > 0) {
        // beside the sidebar: fit whole, so nothing hides under it
        const availW = Math.max(200, e.W - left - 32);
        s0 = Math.min(availW / geo.width, availH / geo.height);
        ox = left + 16 + (availW - geo.width * s0) / 2;
      } else if (e.W / geo.width < Math.min((e.H * 0.5) / geo.height, availH / geo.height)) {
        // portrait (iPhone, iPad upright): every dot from the Americas to Japan across the width, only empty
        // ocean past the edges
        const [x0, x1] = dataSpan(geo.width);
        s0 = (e.W - 24) / (x1 - x0);
        ox = 12 - x0 * s0;
      } else {
        s0 = Math.max(e.W / geo.width, Math.min((e.H * 0.5) / geo.height, availH / geo.height));
        if (geo.height * s0 > availH && e.W / geo.width < s0) s0 = Math.max(e.W / geo.width, availH / geo.height);
        ox = (e.W - geo.width * s0) / 2;
      }
      return [s0, ox, insets.top + (availH - geo.height * s0) / 2];
    };
    const applyFit = ([s0, ox, oy]: [number, number, number]) => {
      const { geo } = propsRef.current;
      e.s0 = s0; e.ox = ox; e.oy = oy;
      const mw = geo.width * e.s0, mh = geo.height * e.s0;
      e.kMin = Math.min(0.6, e.W / mw);
      zoomRef.current?.scaleExtent([e.kMin, MAX_ZOOM]);
      zoomRef.current?.translateExtent([
        [Math.min(0, e.ox) - e.W * 0.2, Math.min(0, e.oy) - e.H * 0.3],
        [Math.max(e.W, e.ox + mw) + e.W * 0.2, Math.max(e.H, e.oy + mh) + e.H * 0.3],
      ]);
      e.landKey = "";
    };
    refit.current = () => {
      e.fitFrom = [e.s0, e.ox, e.oy];
      e.fitTo = computeFit();
      e.fitT0 = performance.now();
      e.fitLeft = fitLeftOf(propsRef.current.insets);
      e.fitTop = propsRef.current.insets.top;
      kick.current();
    };

    // land layer cache
    const drawLand = (pal: MapPalette) => {
      const key = `${e.W}x${e.H}@${e.dpr}|${e.s0.toFixed(4)},${e.ox.toFixed(2)},${e.oy.toFixed(2)}|${e.t.k.toFixed(4)},${e.t.x.toFixed(2)},${e.t.y.toFixed(2)}|${pal.landDot}${pal.landFill}`;
      if (key === e.landKey && e.landCanvas) return;
      e.landKey = key;
      const { geo } = propsRef.current;
      if (!e.landCanvas) e.landCanvas = document.createElement("canvas");
      const lc = e.landCanvas;
      if (lc.width !== canvas.width || lc.height !== canvas.height) { lc.width = canvas.width; lc.height = canvas.height; }
      const g = lc.getContext("2d")!;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, lc.width, lc.height);
      if (!e.landPath) e.landPath = new Path2D(geo.landPath);
      if (!e.bordersPath) e.bordersPath = new Path2D(geo.bordersPath);
      const k = e.t.k;
      const scale = k * e.s0;
      // faint land fill and borders fade in as you zoom
      const fillAlpha = clamp((k - 1) / 3, 0, 1);
      g.setTransform(e.dpr * scale, 0, 0, e.dpr * scale, e.dpr * (e.t.x + k * e.ox), e.dpr * (e.t.y + k * e.oy));
      g.globalAlpha = 0.42 + fillAlpha * 0.58;
      g.fillStyle = pal.landFill;
      g.fill(e.landPath);
      if (k > 1.8) {
        g.globalAlpha = clamp((k - 1.8) / 2, 0, 1);
        g.strokeStyle = pal.border;
        g.lineWidth = 0.7 / scale;
        g.stroke(e.bordersPath);
      }
      // dotted land
      g.setTransform(e.dpr, 0, 0, e.dpr, 0, 0);
      g.globalAlpha = 1 - fillAlpha * 0.45;
      g.fillStyle = pal.landDot;
      const step = geo.dotStep * scale;
      const r = clamp(step * 0.24, 0.55, 2.1);
      const d = geo.landDots;
      g.beginPath();
      for (let i = 0; i < d.length; i += 2) {
        const x = toScreenX(d[i]), y = toScreenY(d[i + 1]);
        if (x < -4 || y < -4 || x > e.W + 4 || y > e.H + 4) continue;
        g.moveTo(x + r, y);
        g.arc(x, y, r, 0, TAU);
      }
      g.fill();
      g.globalAlpha = 1;
    };

    const curve = (x1: number, y1: number, x2: number, y2: number) => {
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      const bend = Math.min(0.28 * len, 160);
      // bend "upwards" (north) for a classic flight-path look
      let nx = -dy / (len || 1), ny = dx / (len || 1);
      if (ny > 0) { nx = -nx; ny = -ny; }
      return { cx: mx + nx * bend, cy: my + ny * bend, len };
    };

    type Rect = { px: number; py: number; w: number; h: number };
    const TITLE_FONT = `600 12.5px ${FONT}`;
    const SUB_FONT = `400 11.5px ${FONT}`;
    // where a callout for an anchor at (x, y) goes: right of the anchor, flipped left near the edge, kept inside the insets
    const callRect = (t1: string, t2: string, x: number, y: number, dot?: string): Rect => {
      ctx.font = TITLE_FONT;
      const w1 = ctx.measureText(t1).width + (dot ? 12 : 0);
      ctx.font = SUB_FONT;
      const w = Math.max(w1, ctx.measureText(t2).width) + 22;
      const h = 38;
      const { insets } = propsRef.current;
      let px = x + 12;
      const maxX = e.W - insets.right - 64; // keep clear of the zoom and journeys buttons on the right edge
      if (px + w > maxX) px = x - 12 - w > insets.left + 8 ? x - 12 - w : Math.max(insets.left + 8, maxX - w);
      const py = clamp(y - h / 2, insets.top + 4, e.H - insets.bottom - h - 4);
      return { px, py, w, h };
    };
    const callout = (t1: string, t2: string, { px, py, w, h }: Rect, pal: MapPalette, dot?: string) => {
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.22)";
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = pal.labelBg;
      ctx.beginPath();
      ctx.roundRect(px, py, w, h, 11);
      ctx.fill();
      ctx.restore();
      let tx = px + 11;
      if (dot) {
        ctx.fillStyle = dot;
        ctx.beginPath();
        ctx.arc(px + 14, py + 13.5, 3.5, 0, TAU);
        ctx.fill();
        tx = px + 23;
      }
      ctx.textBaseline = "middle";
      ctx.fillStyle = pal.labelFg;
      ctx.font = TITLE_FONT;
      ctx.fillText(t1, tx, py + 13.5);
      const a = ctx.globalAlpha;
      ctx.globalAlpha = a * 0.62;
      ctx.font = SUB_FONT;
      ctx.fillText(t2, px + 11, py + 27);
      ctx.globalAlpha = a;
    };

    // ---- grouped circles ----------------------------------------------------------------------
    const beadRadius = (n: number, r: number) => (n < 2 ? r : Math.min(24, 4.2 + 0.78 * Math.sqrt(n)));
    /** Merge visible dots into circles that don't overlap. Positions are zoomed but not panned, so panning reuses them. */
    const groupBeads = (r: number): Bead[] => {
      const { dots, visible } = propsRef.current;
      const k = e.t.k;
      const start = new Map<number, Bead>();
      for (let i = 0; i < e.n; i++) {
        if (!visible[i] || e.alpha[i] < 0.5) continue;
        const x = k * (e.ox + e.cx[i] * e.s0), y = k * (e.oy + e.cy[i] * e.s0);
        const key = Math.round(x) * 100003 + Math.round(y);
        let b = start.get(key);
        if (!b) start.set(key, (b = { x, y, n: 0, g: new Array(GROUPS.length).fill(0), ids: [] }));
        b.n++;
        b.g[dots[i].groupOrder]++;
        b.ids.push(i);
      }
      let beads = [...start.values()].sort((a, b) => b.n - a.n);
      const cell = 54; // ≥ two largest radii plus the gap, so neighbours are always in adjacent cells
      for (let pass = 0; pass < 6; pass++) {
        const grid = new Map<number, Bead[]>();
        const out: Bead[] = [];
        let merged = false;
        for (const b of beads) {
          const gx = Math.floor(b.x / cell), gy = Math.floor(b.y / cell);
          const rb = beadRadius(b.n, r);
          let hit: Bead | null = null;
          for (let ix = gx - 1; ix <= gx + 1 && !hit; ix++)
            for (let iy = gy - 1; iy <= gy + 1 && !hit; iy++)
              for (const a of grid.get(ix * 100003 + iy) ?? [])
                if (Math.hypot(a.x - b.x, a.y - b.y) < beadRadius(a.n, r) + rb + 3) { hit = a; break; }
          if (!hit) {
            out.push(b);
            const gk = gx * 100003 + gy;
            const cellArr = grid.get(gk);
            if (cellArr) cellArr.push(b); else grid.set(gk, [b]);
            continue;
          }
          merged = true;
          hit.x = (hit.x * hit.n + b.x * b.n) / (hit.n + b.n);
          hit.y = (hit.y * hit.n + b.y * b.n) / (hit.n + b.n);
          hit.n += b.n;
          for (let j = 0; j < b.g.length; j++) hit.g[j] += b.g[j];
          for (const i of b.ids) hit.ids.push(i);
        }
        beads = out.sort((a, b) => b.n - a.n);
        if (!merged) break;
      }
      return beads;
    };
    const drawBeads = (pal: MapPalette, r: number, spriteCss: number, mix: number) => {
      const tx = e.t.x, ty = e.t.y;
      for (let bi = e.beads.length - 1; bi >= 0; bi--) {
        const b = e.beads[bi];
        const x = b.x + tx, y = b.y + ty;
        const rr = beadRadius(b.n, r);
        if (x < -rr * 3 || y < -rr * 3 || x > e.W + rr * 3 || y > e.H + rr * 3) continue;
        let main = 0;
        for (let j = 1; j < b.g.length; j++) if (b.g[j] > b.g[main]) main = j;
        const mainId = GROUPS[main].id;
        if (b.n === 1) {
          ctx.globalAlpha = mix;
          ctx.drawImage(e.sprites.get(mainId)!, x - spriteCss / 2, y - spriteCss / 2, spriteCss, spriteCss);
          if (bi === e.hoverBead) {
            ctx.lineWidth = 2;
            ctx.strokeStyle = pal.labelFg;
            ctx.beginPath(); ctx.arc(x, y, r + 3.5, 0, TAU); ctx.stroke();
          }
          continue;
        }
        if (pal.glow) {
          const col = pal.groups[mainId];
          let sprite = e.glow.get(col);
          if (!sprite) { sprite = makeGlow(col); e.glow.set(col, sprite); }
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.32 * mix;
          ctx.drawImage(sprite, x - rr * 2.4, y - rr * 2.4, rr * 4.8, rr * 4.8);
          ctx.globalCompositeOperation = "source-over";
        }
        ctx.globalAlpha = mix;
        // a thin ring in the colours of every heritage making up at least 6% of the circle
        const parts: number[] = [];
        for (let j = 0; j < b.g.length; j++) if (b.g[j] / b.n >= 0.06) parts.push(j);
        const mixed = parts.length > 1;
        ctx.fillStyle = pal.ring;
        ctx.beginPath(); ctx.arc(x, y, rr + (mixed ? 4.5 : 1.5), 0, TAU); ctx.fill();
        if (mixed) {
          const tot = parts.reduce((s, j) => s + b.g[j], 0);
          let a0 = -Math.PI / 2;
          ctx.lineWidth = 2.5;
          for (const j of parts) {
            const a1 = a0 + (b.g[j] / tot) * TAU;
            ctx.strokeStyle = pal.groups[GROUPS[j].id];
            ctx.beginPath(); ctx.arc(x, y, rr + 2.6, a0 + 0.06, a1 - 0.06); ctx.stroke();
            a0 = a1;
          }
        }
        ctx.fillStyle = pal.groups[mainId];
        ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fill();
        if (rr >= 8.5) {
          ctx.fillStyle = "#fff";
          ctx.font = `600 ${Math.round(clamp(rr * 0.62, 9.5, 15))}px ${FONT}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(b.n >= 1000 ? `${(b.n / 1000).toFixed(1)}k` : String(b.n), x, y + 0.5);
          ctx.textAlign = "start";
        }
        if (bi === e.hoverBead) {
          ctx.lineWidth = 2;
          ctx.strokeStyle = pal.labelFg;
          ctx.beginPath(); ctx.arc(x, y, rr + (mixed ? 7 : 4), 0, TAU); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    };

    const render = (now: number) => {
      e.raf = 0;
      const { dots, visible, emphasis, selected, focus, palette: pal, journeys, pulse, me } = propsRef.current;
      const project = propsRef.current.project;
      const dt = e.last ? Math.min(64, now - e.last) : 16;
      e.last = now;
      let animating = false;

      if (e.fitTo && e.fitFrom) {
        const p = (now - e.fitT0) / 480;
        if (p >= 1) { applyFit(e.fitTo); e.fitTo = null; }
        else {
          const q = easeCubicInOut(Math.max(0, p));
          applyFit([0, 1, 2].map((j) => e.fitFrom![j] + (e.fitTo![j] - e.fitFrom![j]) * q) as [number, number, number]);
          animating = true;
        }
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawLand(pal);
      ctx.drawImage(e.landCanvas!, 0, 0);
      ctx.setTransform(e.dpr, 0, 0, e.dpr, 0, 0);

      const k = e.t.k;
      const lk = Math.log2(k);
      // a filter that leaves only a few dots draws them bigger, so they don't vanish at world zoom
      let nVis = 0;
      for (let i = 0; i < e.n; i++) nVis += visible[i];
      const boostTo = nVis >= 300 ? 1 : 1 + 0.75 * (1 - Math.sqrt(nVis / 300));
      if (Math.abs(e.boost - boostTo) > 0.004) { e.boost += (boostTo - e.boost) * (1 - Math.exp(-dt / 140)); animating = true; }
      else e.boost = boostTo;
      const r = clamp(2.3 + lk * 0.62, 2.3, 5.2) * e.boost;
      const spacing = (r * 2 + 1.2) / 1.75;
      // pre-rendered dot sprites (ring + fill) per group colour at the current radius
      const spriteKey = `${r.toFixed(2)}@${e.dpr}|${pal.ring}|${Object.values(pal.groups).join()}`;
      const spritePx = Math.ceil((r + 1.5) * 2 * e.dpr) + 2;
      if (e.spriteKey !== spriteKey) {
        e.spriteKey = spriteKey;
        e.sprites.clear();
        for (const [gid, col] of Object.entries(pal.groups)) {
          const c = document.createElement("canvas");
          c.width = c.height = spritePx;
          const g = c.getContext("2d")!;
          g.scale(e.dpr, e.dpr);
          const m = spritePx / e.dpr / 2;
          g.fillStyle = pal.ring;
          g.beginPath(); g.arc(m, m, r + 1, 0, TAU); g.fill();
          g.fillStyle = col;
          g.beginPath(); g.arc(m, m, r, 0, TAU); g.fill();
          e.sprites.set(gid, c);
        }
      }
      const spriteCss = spritePx / e.dpr;
      const fade = 1 - Math.exp(-dt / 110);
      const selId = selected?.id ?? null;

      // advance tweens, alpha and emphasis; compute screen positions
      let nOrder = 0;
      for (let i = 0; i < e.n; i++) {
        if (e.dur[i] > 0) {
          const p = (now - e.t0[i]) / e.dur[i];
          if (p >= 1) {
            e.cx[i] = e.tx[i]; e.cy[i] = e.ty[i]; e.cdx[i] = e.tdx[i]; e.cdy[i] = e.tdy[i]; e.dur[i] = 0;
          } else {
            animating = true;
            const q = p <= 0 ? 0 : easeCubicInOut(p);
            e.cx[i] = e.fx[i] + (e.tx[i] - e.fx[i]) * q;
            e.cy[i] = e.fy[i] + (e.ty[i] - e.fy[i]) * q;
            e.cdx[i] = e.fdx[i] + (e.tdx[i] - e.fdx[i]) * q;
            e.cdy[i] = e.fdy[i] + (e.tdy[i] - e.fdy[i]) * q;
          }
        }
        const waiting = now < e.appear[i];
        if (waiting && visible[i]) animating = true;
        const ta = visible[i] && !waiting ? 1 : 0;
        if (Math.abs(e.alpha[i] - ta) > 0.004) { e.alpha[i] += (ta - e.alpha[i]) * fade; animating = true; } else e.alpha[i] = ta;
        const d = dots[i];
        const te = selId
          ? (d.innovation.id === selId ? 1 : 0.22)
          : focus
            ? (focus.lit.has(i) ? 1 : 0.16)
            : emphasis ? (d.group === emphasis ? 1 : 0.12) : 1;
        if (Math.abs(e.emph[i] - te) > 0.004) { e.emph[i] += (te - e.emph[i]) * fade; animating = true; } else e.emph[i] = te;
        e.sx[i] = toScreenX(e.cx[i]) + e.cdx[i] * spacing;
        e.sy[i] = toScreenY(e.cy[i]) + e.cdy[i] * spacing;
        if (e.alpha[i] > 0.01) e.order[nOrder++] = i;
      }
      // draw dimmed first, emphasised on top
      const ord = Array.from(e.order.subarray(0, nOrder)).sort((a, b) => e.emph[a] - e.emph[b]);
      const moved = animating;

      // at world zoom nearby places merge into one circle with a count; zooming in splits them
      const beadTarget = selId || focus ? 0 : clamp((2.4 - k) / 0.6, 0, 1);
      if (Math.abs(e.beadMix - beadTarget) > 0.004) { e.beadMix += (beadTarget - e.beadMix) * (1 - Math.exp(-dt / 90)); animating = true; }
      else e.beadMix = beadTarget;
      const mix = e.beadMix;
      if (mix > 0.01) {
        const key = `${k.toFixed(4)}|${e.s0.toFixed(4)},${e.ox.toFixed(2)},${e.oy.toFixed(2)}|${r.toFixed(2)}`;
        if (moved || key !== e.beadKey) { e.beadKey = key; e.beads = groupBeads(r); }
      } else e.beads = [];
      const dotMix = 1 - mix;

      // journeys: faint arcs from each person's heritage to where the work happened
      if (journeys) {
        ctx.lineWidth = 1;
        ctx.lineCap = "round";
        const byGroup = new Map<GroupId, Path2D>();
        for (let i = 0; i < e.n; i++) {
          if (!visible[i] || e.alpha[i] < 0.5 || (selId && dots[i].innovation.id !== selId)) continue;
          const d = dots[i];
          const h = d.pos.heritage, l = d.pos.location;
          const x1 = toScreenX(h[0]), y1 = toScreenY(h[1]), x2 = toScreenX(l[0]), y2 = toScreenY(l[1]);
          if (Math.hypot(x2 - x1, y2 - y1) < 6) continue;
          const c = curve(x1, y1, x2, y2);
          let p = byGroup.get(d.group);
          if (!p) byGroup.set(d.group, (p = new Path2D()));
          p.moveTo(x1, y1);
          p.quadraticCurveTo(c.cx, c.cy, x2, y2);
        }
        if (pal.glow) ctx.globalCompositeOperation = "lighter";
        for (const [g, p] of byGroup) {
          ctx.strokeStyle = pal.groups[g];
          ctx.globalAlpha = (emphasis && emphasis !== g ? 0.025 : pal.glow ? 0.16 : 0.22) * (selId ? 0.6 : 1);
          ctx.stroke(p);
        }
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
      }

      // glow pass (dark theme)
      if (pal.glow && dotMix > 0.02) {
        ctx.globalCompositeOperation = "lighter";
        const gr = r * 4.2;
        for (const i of ord) {
          const x = e.sx[i], y = e.sy[i];
          if (x < -gr || y < -gr || x > e.W + gr || y > e.H + gr) continue;
          const col = pal.groups[dots[i].group];
          let sprite = e.glow.get(col);
          if (!sprite) { sprite = makeGlow(col); e.glow.set(col, sprite); }
          ctx.globalAlpha = 0.28 * e.alpha[i] * e.emph[i] * e.emph[i] * dotMix;
          ctx.drawImage(sprite, x - gr, y - gr, gr * 2, gr * 2);
        }
        ctx.globalCompositeOperation = "source-over";
      }

      // dots
      const grid = e.grid;
      grid.clear();
      const cell = 24;
      for (const i of dotMix > 0.02 ? ord : []) {
        const x = e.sx[i], y = e.sy[i];
        if (x < -8 || y < -8 || x > e.W + 8 || y > e.H + 8) continue;
        ctx.globalAlpha = e.alpha[i] * (0.25 + 0.75 * e.emph[i]) * dotMix;
        const sz = spriteCss * (0.55 + 0.45 * e.alpha[i]);
        ctx.drawImage(e.sprites.get(dots[i].group)!, x - sz / 2, y - sz / 2, sz, sz);
        if (visible[i] && e.emph[i] > 0.5 && mix < 0.5) {
          const gk = Math.floor(x / cell) * 100000 + Math.floor(y / cell);
          let arr = grid.get(gk);
          if (!arr) grid.set(gk, (arr = []));
          arr.push(i);
        }
      }
      ctx.globalAlpha = 1;

      if (mix > 0.02) drawBeads(pal, r, spriteCss, mix);

      // dots that just appeared ring once, like a ripple
      if (pulse) {
        ctx.lineWidth = 1.5;
        for (const i of ord) {
          const age = (now - e.born[i]) / 1100;
          if (age < 0 || age >= 1 || e.emph[i] < 0.5) continue;
          animating = true;
          ctx.strokeStyle = pal.groups[dots[i].group];
          ctx.globalAlpha = (1 - age) * (1 - age) * 0.5;
          ctx.beginPath();
          ctx.arc(e.sx[i], e.sy[i], r + 1.5 + age * 11, 0, TAU);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // selection: arcs heritage → birthplace → location, markers and labels. An open person page
      // draws the same for every one of their works.
      const trips: { inv: Innovation; people: Person[] }[] = selected
        ? [{ inv: selected, people: selected.people }]
        : focus?.trips ?? [];
      e.labelHits = [];
      if (trips.length) {
        const sp = clamp((now - e.selStart) / 900, 0, 1);
        if (sp < 1) animating = true;
        const ease = easeCubicInOut(sp);
        const inv0Culture = trips[0].inv.attribution === "culture";
        type Label = { x: number; y: number; who: string | null; roles: string[]; place: string; dot?: string; subs: string[]; refs: PlaceRef[] };
        const labels: Label[] = [];
        const addLabel = (x: number, y: number, role: string, ref: PlaceRef, who: string | null, dot?: string, sub?: string) => {
          const near = labels.find((l) => Math.hypot(l.x - x, l.y - y) < 8 && (l.who === who || !who || !l.who));
          if (near) {
            if (!near.roles.includes(role)) near.roles.push(role);
            near.who = near.who ?? who;
            near.dot = near.dot ?? dot;
            if (sub && !near.subs.includes(sub)) near.subs.push(sub);
            near.refs.push(ref);
            return;
          }
          labels.push({ x, y, who, roles: [role], place: ref.place, dot, subs: sub ? [sub] : [], refs: [ref] });
        };
        const showPersonLabels = !!focus || (selected?.people.length ?? 0) <= 3;
        ctx.lineCap = "round";
        const seg = (x1: number, y1: number, x2: number, y2: number, dashed: boolean, color: string, prog: number) => {
          const c = curve(x1, y1, x2, y2);
          if (c.len < 3 || prog <= 0) return;
          const approx = c.len * 1.15;
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.75;
          ctx.setLineDash(dashed ? [5, 5] : [approx, approx]);
          ctx.lineDashOffset = dashed ? 0 : approx * (1 - prog);
          ctx.globalAlpha = dashed ? prog * 0.95 : 0.95;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.quadraticCurveTo(c.cx, c.cy, x2, y2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
        };
        const diamonds: [number, number][] = [];
        for (const { inv, people } of trips) {
          const L = project(inv.location.lng, inv.location.lat);
          const lx = toScreenX(L[0]), ly = toScreenY(L[1]);
          for (const p of people) {
            const col = pal.groups[p.group];
            const Hh = project(p.heritage.lng, p.heritage.lat);
            const B = p.birthplace ? project(p.birthplace.lng, p.birthplace.lat) : Hh;
            const hx = toScreenX(Hh[0]), hy = toScreenY(Hh[1]);
            const bx = toScreenX(B[0]), by = toScreenY(B[1]);
            seg(hx, hy, bx, by, true, col, clamp(ease * 2, 0, 1));
            seg(bx, by, lx, ly, false, pal.labelFg, clamp(ease * 2 - 0.6, 0, 1));
            // heritage marker: ring in group colour
            ctx.lineWidth = 2;
            ctx.strokeStyle = col;
            ctx.fillStyle = pal.ring;
            ctx.beginPath();
            ctx.arc(hx, hy, 6.5, 0, TAU);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(hx, hy, 2.5, 0, TAU);
            ctx.fill();
            if (Math.hypot(hx - bx, hy - by) >= 6) {
              ctx.fillStyle = pal.labelFg;
              ctx.strokeStyle = pal.ring;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(bx, by, 4, 0, TAU);
              ctx.stroke();
              ctx.fill();
            }
            if (showPersonLabels) {
              const who = focus || inv.attribution === "culture" ? null : p.name.split(" ").slice(-1)[0];
              addLabel(hx, hy, "heritage", p.heritage, who, col);
              if (p.birthplace) addLabel(bx, by, "born", p.birthplace, who);
            }
          }
          diamonds.push([lx, ly]);
          addLabel(lx, ly, "work", inv.location, null, undefined, focus ? inv.title : undefined);
        }
        // location markers: rounded diamonds
        for (const [lx, ly] of diamonds) {
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = pal.labelFg;
          ctx.strokeStyle = pal.ring;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(-5.5, -5.5, 11, 11, 2.5);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        if (sp > 0.35) {
          ctx.globalAlpha = clamp((sp - 0.35) / 0.4, 0, 1);
          const join = (r: string[]) => (r.length < 2 ? r[0] : `${r.slice(0, -1).join(", ")} & ${r[r.length - 1]}`);
          // most useful first: where it happened, then heritage, then birthplaces; a label that can't find
          // free space nearby is dropped (the panel lists every place), and small map areas get fewer
          const { insets, hasPlace } = propsRef.current;
          // a place page's own place first
          const anchor = focus?.anchor;
          const ax = anchor ? toScreenX(project(anchor.lng, anchor.lat)[0]) : 0, ay = anchor ? toScreenY(project(anchor.lng, anchor.lat)[1]) : 0;
          const isAnchor = (l: Label) => !!anchor && Math.hypot(l.x - ax, l.y - ay) < 10;
          const rank = (l: Label) => (isAnchor(l) ? -1 : l.roles.includes("work") ? 0 : l.roles.includes("heritage") ? 1 : 2);
          const maxLabels = Math.max(3, Math.floor((e.H - insets.top - insets.bottom) / 52));
          const placed: Rect[] = [];
          const hits = (a: Rect) => placed.some((b) => a.px < b.px + b.w + 4 && b.px < a.px + a.w + 4 && a.py < b.py + b.h + 3 && b.py < a.py + a.h + 3);
          const short = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t);
          let anchorDrawn = false;
          for (const l of [...labels].sort((a, b) => rank(a) - rank(b))) {
            if (placed.length >= maxLabels) break;
            // the place's own callout speaks for everything at that spot
            if (isAnchor(l)) { if (anchorDrawn) continue; anchorDrawn = true; }
            // Maps-style callout: the place in bold, what happened there underneath
            const roles = l.roles.map((x, i) => {
              const t = x === "work" ? (inv0Culture ? "where it’s from" : "where it happened") : x;
              return i ? t : t[0].toUpperCase() + t.slice(1);
            });
            const t1 = isAnchor(l) ? short(anchor!.title, 32) : short(l.place.replace(/\s*\(.*?\)/g, ""), 32);
            // on a person's page, a work place names the work, or how many happened there
            const t2 =
              isAnchor(l) ? anchor!.sub
              : l.subs.length === 1 ? short(l.subs[0], 34)
              : l.subs.length > 1 ? `${l.subs.length} works`
              : `${join(roles)}${l.who ? " · " + short(l.who, 18) : ""}`;
            for (const dy of [0, 42, -42, 84, -84]) {
              const rc = callRect(t1, t2, l.x, l.y + dy, l.dot);
              if (hits(rc)) continue;
              callout(t1, t2, rc, pal, l.dot);
              placed.push(rc);
              const refs = l.refs.filter(hasPlace);
              if (refs.length) e.labelHits.push({ ...rc, refs });
              break;
            }
          }
          ctx.globalAlpha = 1;
        }
      }

      // you are here: a blue dot in a white ring with a soft halo, on top of everything as in Maps
      if (me) {
        const [mx0, my0] = project(me.lng, me.lat);
        const mx = toScreenX(mx0), my = toScreenY(my0);
        ctx.fillStyle = ME_BLUE;
        ctx.globalAlpha = 0.18;
        ctx.beginPath();
        ctx.arc(mx, my, 17, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.35)";
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 1;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(mx, my, 8.5, 0, TAU);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = ME_BLUE;
        ctx.beginPath();
        ctx.arc(mx, my, 6, 0, TAU);
        ctx.fill();
      }

      // hover ring
      if (e.beadMix < 0.5 && e.hover >= 0 && e.alpha[e.hover] > 0.5) {
        const x = e.sx[e.hover], y = e.sy[e.hover];
        ctx.lineWidth = 2;
        ctx.strokeStyle = pal.labelFg;
        ctx.beginPath();
        ctx.arc(x, y, r + 3.5, 0, TAU);
        ctx.stroke();
      }

      if (animating) e.raf = requestAnimationFrame(render);
      else e.last = 0;
    };

    kick.current = () => {
      if (!e.raf) e.raf = requestAnimationFrame(render);
    };

    // zoom behaviour
    const zb = d3zoom<HTMLCanvasElement, unknown>()
      .scaleExtent([1, MAX_ZOOM])
      .on("zoom", (ev) => {
        e.t = ev.transform;
        kick.current();
      });
    zoomRef.current = zb;
    const sel = select(canvas);
    selRef.current = sel;
    sel.call(zb).on("dblclick.zoom", null);

    // hit testing
    const pick = (x: number, y: number) => {
      const cell = 24;
      const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
      let best = -1, bd = 12 * 12;
      for (let ix = gx - 1; ix <= gx + 1; ix++)
        for (let iy = gy - 1; iy <= gy + 1; iy++) {
          const arr = e.grid.get(ix * 100000 + iy);
          if (!arr) continue;
          for (const i of arr) {
            const d = (e.sx[i] - x) ** 2 + (e.sy[i] - y) ** 2;
            if (d < bd) { bd = d; best = i; }
          }
        }
      return best;
    };
    // a callout names a place: clicking it opens the place
    const pickLabel = (x: number, y: number) => {
      for (let j = e.labelHits.length - 1; j >= 0; j--) {
        const h = e.labelHits[j];
        if (x >= h.px && x <= h.px + h.w && y >= h.py && y <= h.py + h.h) return h;
      }
      return null;
    };
    const pickBead = (x: number, y: number) => {
      if (e.beadMix < 0.5) return -1;
      const r = clamp(2.3 + Math.log2(e.t.k) * 0.62, 2.3, 5.2) * e.boost;
      let best = -1, bd = Infinity;
      e.beads.forEach((b, i) => {
        const d = Math.hypot(b.x + e.t.x - x, b.y + e.t.y - y);
        const reach = Math.max(beadRadius(b.n, r) + 3, 10);
        if (d < reach && d < bd) { bd = d; best = i; }
      });
      return best;
    };
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerType === "touch") return;
      const rect = canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left, y = ev.clientY - rect.top;
      const { dots } = propsRef.current;
      const onLabel = !ev.buttons && !!pickLabel(x, y);
      const bi = ev.buttons || onLabel ? -1 : pickBead(x, y);
      const i = ev.buttons || onLabel || bi >= 0 || e.beadMix >= 0.5 ? -1 : pick(x, y);
      canvas.style.cursor = onLabel || i >= 0 || bi >= 0 || (!ev.buttons && onMe(x, y)) ? "pointer" : "grab";
      if (i !== e.hover || bi !== e.hoverBead) {
        e.hover = i;
        e.hoverBead = bi;
        kick.current();
      }
      if (bi >= 0) {
        const b = e.beads[bi];
        propsRef.current.onHover(b.n > 1 ? { dot: dots[b.ids[0]], group: b.ids.map((j) => dots[j]) } : { dot: dots[b.ids[0]] }, x, y);
      } else propsRef.current.onHover(i >= 0 ? { dot: dots[i] } : null, x, y);
    };
    const onLeave = () => {
      e.hover = -1;
      e.hoverBead = -1;
      kick.current();
      propsRef.current.onHover(null, 0, 0);
    };
    const onMe = (x: number, y: number) => {
      const { me, project } = propsRef.current;
      if (!me) return false;
      const [mx, my] = project(me.lng, me.lat);
      return Math.hypot(toScreenX(mx) - x, toScreenY(my) - y) < 14;
    };
    const onClick = (ev: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left, y = ev.clientY - rect.top;
      if (onMe(x, y)) { propsRef.current.onMe?.(); return; }
      const label = pickLabel(x, y);
      if (label) { propsRef.current.onPlace(label.refs[0]); return; }
      const bi = pickBead(x, y);
      if (bi >= 0 && e.beads[bi].n > 1) {
        // a grouped circle: zoom in on it until it splits into its people
        const b = e.beads[bi];
        const { insets } = propsRef.current;
        const k = clamp(Math.max(2.8, e.t.k * 2.5), e.kMin, MAX_ZOOM);
        const ux = b.x / e.t.k, uy = b.y / e.t.k;
        const cxs = insets.left + (e.W - insets.left - insets.right) / 2;
        const cys = insets.top + (e.H - insets.top - insets.bottom) / 2;
        // keep the circle under the pointer if it's comfortably inside the map area, else bring it to the middle
        const inside = x > insets.left + 80 && x < e.W - insets.right - 80 && y > insets.top + 60 && y < e.H - insets.bottom - 60;
        const fx = inside ? x : cxs, fy = inside ? y : cys;
        selRef.current?.transition().duration(750).ease(easeCubicInOut).call(zoomRef.current!.transform, zoomIdentity.translate(fx - k * ux, fy - k * uy).scale(k));
        propsRef.current.onHover(null, 0, 0);
        return;
      }
      const i = bi >= 0 ? e.beads[bi].ids[0] : e.beadMix >= 0.5 ? -1 : pick(x, y);
      propsRef.current.onSelect(i >= 0 ? propsRef.current.dots[i] : null);
    };
    hitRef.current = (cx, cy) => {
      const rect = canvas.getBoundingClientRect();
      const x = cx - rect.left, y = cy - rect.top;
      const label = pickLabel(x, y);
      if (label) return { kind: "place", ref: label.refs[0] };
      const bi = pickBead(x, y);
      if (bi >= 0) return e.beads[bi].n === 1 ? { kind: "dot", dot: propsRef.current.dots[e.beads[bi].ids[0]] } : null;
      const i = e.beadMix >= 0.5 ? -1 : pick(x, y);
      return i >= 0 ? { kind: "dot", dot: propsRef.current.dots[i] } : null;
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("click", onClick);

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    return () => {
      ro.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("click", onClick);
      sel.on(".zoom", null);
      if (e.raf) cancelAnimationFrame(e.raf);
      e.raf = 0;
    };
  }, []);

  // theme change invalidates glow sprites and land cache
  useEffect(() => {
    const e = engRef.current!;
    e.glow.clear();
    e.landKey = "";
    kick.current();
  }, [props.palette]);

  const flyToPoints = (pts: [number, number][], maxK = 4.5) => {
    const sel = selRef.current, zb = zoomRef.current, e = engRef.current;
    if (!sel || !zb || !e) return;
    const { insets } = propsRef.current;
    // a refit under way (the sidebar just hid or showed) moves the world: aim for where it ends up
    const [s0, ox, oy] = e.fitTo ?? [e.s0, e.ox, e.oy];
    const us = pts.map(([x, y]) => [ox + x * s0, oy + y * s0]);
    const xs = us.map((p) => p[0]), ys = us.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const availW = Math.max(200, e.W - insets.left - insets.right - 120);
    const availH = Math.max(160, e.H - insets.top - insets.bottom - 120);
    const fit = Math.min(availW / Math.max(1, x1 - x0), availH / Math.max(1, y1 - y0));
    const k = clamp(fit, Math.min(1, e.kMin), Math.min(maxK, MAX_ZOOM));
    const cxs = insets.left + (e.W - insets.left - insets.right) / 2;
    const cys = insets.top + (e.H - insets.top - insets.bottom) / 2;
    const t = zoomIdentity.translate(cxs - k * (x0 + x1) / 2, cys - k * (y0 + y1) / 2).scale(k);
    sel.transition().duration(1200).ease(easeCubicInOut).call(zb.transform, t);
  };

  useImperativeHandle(ref, () => ({
    hitAt: (x, y) => hitRef.current?.(x, y) ?? null,
    zoomBy(factor) {
      const sel = selRef.current, zb = zoomRef.current;
      if (!sel || !zb) return;
      sel.transition().duration(350).call(zb.scaleBy, factor);
    },
    reset() {
      const sel = selRef.current, zb = zoomRef.current;
      if (!sel || !zb) return;
      sel.transition().duration(900).ease(easeCubicInOut).call(zb.transform, zoomIdentity);
    },
    flyToInnovation(inv) {
      const { project } = propsRef.current;
      const pts: [number, number][] = [project(inv.location.lng, inv.location.lat)];
      for (const p of inv.people) {
        pts.push(project(p.heritage.lng, p.heritage.lat));
        if (p.birthplace) pts.push(project(p.birthplace.lng, p.birthplace.lat));
      }
      flyToPoints(pts);
    },
    flyToFocus(focus) {
      const { project } = propsRef.current;
      if (focus.fit?.length) {
        flyToPoints(focus.fit.map((p) => project(p.lng, p.lat)), focus.maxZoom);
        return;
      }
      const pts: [number, number][] = focus.anchor ? [project(focus.anchor.lng, focus.anchor.lat)] : [];
      for (const { inv, people } of focus.trips) {
        pts.push(project(inv.location.lng, inv.location.lat));
        for (const p of people) {
          pts.push(project(p.heritage.lng, p.heritage.lat));
          if (p.birthplace) pts.push(project(p.birthplace.lng, p.birthplace.lat));
        }
      }
      if (pts.length) flyToPoints(pts);
    },
  }));

  return (
    <div ref={wrapRef} className="absolute inset-0" style={{ background: "radial-gradient(120% 90% at 50% 45%, var(--map-bg-1), var(--map-bg-2))" }}>
      <canvas ref={canvasRef} className="block touch-none" style={{ cursor: "grab" }} aria-label="World map of innovations. Use search or the list view for a text alternative." role="img" />
    </div>
  );
});

export function readPalette(): MapPalette {
  const cs = getComputedStyle(document.documentElement);
  const v = (n: string) => cs.getPropertyValue(n).trim();
  const groups = Object.fromEntries(GROUPS.map((g) => [g.id, v(`--g-${g.id}`) || g.dark])) as Record<GroupId, string>;
  return {
    landDot: v("--map-land-dot"),
    landFill: v("--map-land-fill"),
    border: v("--map-border"),
    ring: v("--map-ring"),
    labelBg: v("--map-label-bg"),
    labelFg: v("--map-label-fg"),
    glow: v("--map-glow") === "1",
    groups,
  };
}
