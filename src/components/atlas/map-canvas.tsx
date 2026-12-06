"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { select, type Selection } from "d3-selection";
import { zoom as d3zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import "d3-transition";
import { easeCubicInOut } from "d3-ease";
import type { Dot, GeoData, Innovation, Mode } from "@/lib/types";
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

export type Insets = { top: number; right: number; bottom: number; left: number };

export type MapHandle = {
  zoomBy: (factor: number) => void;
  reset: () => void;
  flyToInnovation: (inv: Innovation) => void;
};

type Props = {
  geo: GeoData;
  dots: Dot[];
  mode: Mode;
  visible: Uint8Array;
  emphasis: GroupId | null;
  selected: Innovation | null;
  journeys: boolean;
  palette: MapPalette;
  insets: Insets;
  project: (lng: number, lat: number) => [number, number];
  onHover: (dot: Dot | null, x: number, y: number) => void;
  onSelect: (dot: Dot | null) => void;
};

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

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
    e.initialized = true;
    kick.current();
  }, [props.dots, props.mode, props.visible]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const e = engRef.current!;
    e.selStart = performance.now();
    kick.current();
  }, [props.selected]);

  useEffect(() => { kick.current(); }, [props.emphasis, props.palette, props.insets, props.journeys]);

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
      const { geo, insets } = propsRef.current;
      e.W = Math.max(1, r.width);
      e.H = Math.max(1, r.height);
      e.dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(e.W * e.dpr);
      canvas.height = Math.round(e.H * e.dpr);
      canvas.style.width = `${e.W}px`;
      canvas.style.height = `${e.H}px`;
      const availH = Math.max(120, e.H - insets.top - insets.bottom);
      e.s0 = Math.max(e.W / geo.width, Math.min((e.H * 0.5) / geo.height, availH / geo.height));
      if (geo.height * e.s0 > availH && e.W / geo.width < e.s0) e.s0 = Math.max(e.W / geo.width, availH / geo.height);
      e.ox = (e.W - geo.width * e.s0) / 2;
      e.oy = insets.top + (availH - geo.height * e.s0) / 2;
      const mw = geo.width * e.s0, mh = geo.height * e.s0;
      e.kMin = Math.min(0.6, e.W / mw);
      zoomRef.current?.scaleExtent([e.kMin, 60]);
      zoomRef.current?.translateExtent([
        [Math.min(0, e.ox) - e.W * 0.2, Math.min(0, e.oy) - e.H * 0.3],
        [Math.max(e.W, e.ox + mw) + e.W * 0.2, Math.max(e.H, e.oy + mh) + e.H * 0.3],
      ]);
      e.landKey = "";
      kick.current();
    };

    // land layer cache
    const drawLand = (pal: MapPalette) => {
      const key = `${e.W}x${e.H}@${e.dpr}|${e.t.k.toFixed(4)},${e.t.x.toFixed(2)},${e.t.y.toFixed(2)}|${pal.landDot}${pal.landFill}`;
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

    const LABEL_FONT = "500 12px -apple-system, BlinkMacSystemFont, 'SF Pro Text', Inter, 'Segoe UI', Roboto, sans-serif";
    type Rect = { px: number; py: number; w: number; h: number };
    // where a label pill for an anchor at (x, y) goes: right of the anchor, flipped left near the edge, kept inside the insets
    const pillRect = (text: string, x: number, y: number, dot?: string): Rect => {
      ctx.font = LABEL_FONT;
      const w = ctx.measureText(text).width + (dot ? 26 : 18);
      const h = 24;
      const { insets } = propsRef.current;
      let px = x + 12;
      const maxX = e.W - insets.right - 64; // keep clear of the zoom and journeys buttons on the right edge
      if (px + w > maxX) px = x - 12 - w > insets.left + 8 ? x - 12 - w : Math.max(insets.left + 8, maxX - w);
      const py = clamp(y - h / 2, insets.top + 4, e.H - insets.bottom - h - 4);
      return { px, py, w, h };
    };
    const pill = (text: string, { px, py, w, h }: Rect, pal: MapPalette, dot?: string) => {
      ctx.font = LABEL_FONT;
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.18)";
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = pal.labelBg;
      ctx.beginPath();
      ctx.roundRect(px, py, w, h, 12);
      ctx.fill();
      ctx.restore();
      let tx = px + 9;
      if (dot) {
        ctx.fillStyle = dot;
        ctx.beginPath();
        ctx.arc(px + 13, py + h / 2, 3.5, 0, TAU);
        ctx.fill();
        tx = px + 21;
      }
      ctx.fillStyle = pal.labelFg;
      ctx.textBaseline = "middle";
      ctx.fillText(text, tx, py + h / 2 + 0.5);
    };

    const render = (now: number) => {
      e.raf = 0;
      const { dots, visible, emphasis, selected, palette: pal, journeys } = propsRef.current;
      const project = propsRef.current.project;
      const dt = e.last ? Math.min(64, now - e.last) : 16;
      e.last = now;
      let animating = false;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawLand(pal);
      ctx.drawImage(e.landCanvas!, 0, 0);
      ctx.setTransform(e.dpr, 0, 0, e.dpr, 0, 0);

      const k = e.t.k;
      const lk = Math.log2(k);
      const r = clamp(2.3 + lk * 0.62, 2.3, 5.2);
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
        const te = selId ? (d.innovation.id === selId ? 1 : 0.22) : emphasis ? (d.group === emphasis ? 1 : 0.12) : 1;
        if (Math.abs(e.emph[i] - te) > 0.004) { e.emph[i] += (te - e.emph[i]) * fade; animating = true; } else e.emph[i] = te;
        e.sx[i] = toScreenX(e.cx[i]) + e.cdx[i] * spacing;
        e.sy[i] = toScreenY(e.cy[i]) + e.cdy[i] * spacing;
        if (e.alpha[i] > 0.01) e.order[nOrder++] = i;
      }
      // draw dimmed first, emphasised on top
      const ord = Array.from(e.order.subarray(0, nOrder)).sort((a, b) => e.emph[a] - e.emph[b]);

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
      if (pal.glow) {
        ctx.globalCompositeOperation = "lighter";
        const gr = r * 4.2;
        for (const i of ord) {
          const x = e.sx[i], y = e.sy[i];
          if (x < -gr || y < -gr || x > e.W + gr || y > e.H + gr) continue;
          const col = pal.groups[dots[i].group];
          let sprite = e.glow.get(col);
          if (!sprite) { sprite = makeGlow(col); e.glow.set(col, sprite); }
          ctx.globalAlpha = 0.28 * e.alpha[i] * e.emph[i] * e.emph[i];
          ctx.drawImage(sprite, x - gr, y - gr, gr * 2, gr * 2);
        }
        ctx.globalCompositeOperation = "source-over";
      }

      // dots
      const grid = e.grid;
      grid.clear();
      const cell = 24;
      for (const i of ord) {
        const x = e.sx[i], y = e.sy[i];
        if (x < -8 || y < -8 || x > e.W + 8 || y > e.H + 8) continue;
        ctx.globalAlpha = e.alpha[i] * (0.25 + 0.75 * e.emph[i]);
        const sz = spriteCss * (0.55 + 0.45 * e.alpha[i]);
        ctx.drawImage(e.sprites.get(dots[i].group)!, x - sz / 2, y - sz / 2, sz, sz);
        if (visible[i] && e.emph[i] > 0.5) {
          const gk = Math.floor(x / cell) * 100000 + Math.floor(y / cell);
          let arr = grid.get(gk);
          if (!arr) grid.set(gk, (arr = []));
          arr.push(i);
        }
      }
      ctx.globalAlpha = 1;

      // selection: arcs heritage → birthplace → location, markers and labels
      if (selected) {
        const sp = clamp((now - e.selStart) / 900, 0, 1);
        if (sp < 1) animating = true;
        const ease = easeCubicInOut(sp);
        const L = project(selected.location.lng, selected.location.lat);
        const lx = toScreenX(L[0]), ly = toScreenY(L[1]);
        type Label = { x: number; y: number; who: string | null; roles: string[]; place: string; dot?: string };
        const labels: Label[] = [];
        const addLabel = (x: number, y: number, role: string, place: string, who: string | null, dot?: string) => {
          const near = labels.find((l) => Math.hypot(l.x - x, l.y - y) < 8 && (l.who === who || !who || !l.who));
          if (near) {
            if (!near.roles.includes(role)) near.roles.push(role);
            near.who = near.who ?? who;
            near.dot = near.dot ?? dot;
            return;
          }
          labels.push({ x, y, who, roles: [role], place, dot });
        };
        const showPersonLabels = selected.people.length <= 3;
        selected.people.forEach((p) => {
          const col = pal.groups[p.group];
          const Hh = project(p.heritage.lng, p.heritage.lat);
          const B = p.birthplace ? project(p.birthplace.lng, p.birthplace.lat) : Hh;
          const hx = toScreenX(Hh[0]), hy = toScreenY(Hh[1]);
          const bx = toScreenX(B[0]), by = toScreenY(B[1]);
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
            const who = selected.attribution === "culture" ? null : p.name.split(" ").slice(-1)[0];
            addLabel(hx, hy, "heritage", p.heritage.place, who, col);
            if (p.birthplace) addLabel(bx, by, "born", p.birthplace.place, who);
          }
        });
        // location marker: rounded diamond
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
        addLabel(lx, ly, "work", selected.location.place, null);
        if (sp > 0.35) {
          ctx.globalAlpha = clamp((sp - 0.35) / 0.4, 0, 1);
          const join = (r: string[]) => (r.length < 2 ? r[0] : `${r.slice(0, -1).join(", ")} & ${r[r.length - 1]}`);
          // most useful first: where it happened, then heritage, then birthplaces; a label that can't find
          // free space nearby is dropped (the detail panel lists every place), and small map areas get fewer
          const rank = (l: Label) => (l.roles.includes("work") ? 0 : l.roles.includes("heritage") ? 1 : 2);
          const { insets } = propsRef.current;
          const maxLabels = Math.max(3, Math.floor((e.H - insets.top - insets.bottom) / 40));
          const placed: Rect[] = [];
          const hits = (a: Rect) => placed.some((b) => a.px < b.px + b.w + 4 && b.px < a.px + a.w + 4 && a.py < b.py + b.h + 3 && b.py < a.py + a.h + 3);
          for (const l of [...labels].sort((a, b) => rank(a) - rank(b))) {
            if (placed.length >= maxLabels) break;
            const short = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t);
            const text = `${l.who ? short(l.who, 18) + " · " : ""}${join(l.roles)} · ${short(l.place.replace(/\s*\(.*?\)/g, ""), 30)}`;
            for (const dy of [0, 27, -27, 54, -54]) {
              const r = pillRect(text, l.x, l.y + dy, l.dot);
              if (hits(r)) continue;
              pill(text, r, pal, l.dot);
              placed.push(r);
              break;
            }
          }
          ctx.globalAlpha = 1;
        }
      }

      // hover ring
      if (e.hover >= 0 && e.alpha[e.hover] > 0.5) {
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
      .scaleExtent([1, 60])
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
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerType === "touch") return;
      const rect = canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left, y = ev.clientY - rect.top;
      const i = ev.buttons ? -1 : pick(x, y);
      if (i !== e.hover) {
        e.hover = i;
        canvas.style.cursor = i >= 0 ? "pointer" : "grab";
        kick.current();
      }
      propsRef.current.onHover(i >= 0 ? propsRef.current.dots[i] : null, x, y);
    };
    const onLeave = () => {
      e.hover = -1;
      kick.current();
      propsRef.current.onHover(null, 0, 0);
    };
    const onClick = (ev: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const i = pick(ev.clientX - rect.left, ev.clientY - rect.top);
      propsRef.current.onSelect(i >= 0 ? propsRef.current.dots[i] : null);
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

  useImperativeHandle(ref, () => ({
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
      const sel = selRef.current, zb = zoomRef.current, e = engRef.current;
      if (!sel || !zb || !e) return;
      const { project, insets } = propsRef.current;
      const pts: [number, number][] = [project(inv.location.lng, inv.location.lat)];
      for (const p of inv.people) {
        pts.push(project(p.heritage.lng, p.heritage.lat));
        if (p.birthplace) pts.push(project(p.birthplace.lng, p.birthplace.lat));
      }
      const us = pts.map(([x, y]) => [e.ox + x * e.s0, e.oy + y * e.s0]);
      const xs = us.map((p) => p[0]), ys = us.map((p) => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const availW = Math.max(200, e.W - insets.left - insets.right - 120);
      const availH = Math.max(160, e.H - insets.top - insets.bottom - 120);
      const fit = Math.min(availW / Math.max(1, x1 - x0), availH / Math.max(1, y1 - y0));
      const k = clamp(fit, Math.min(1, e.kMin), 4.5);
      const cxs = insets.left + (e.W - insets.left - insets.right) / 2;
      const cys = insets.top + (e.H - insets.top - insets.bottom) / 2;
      const t = zoomIdentity.translate(cxs - k * (x0 + x1) / 2, cys - k * (y0 + y1) / 2).scale(k);
      sel.transition().duration(1200).ease(easeCubicInOut).call(zb.transform, t);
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
