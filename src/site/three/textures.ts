import * as THREE from "three";

// All surface detail is drawn on canvases at runtime: no model or texture downloads.

export const palette = {
  walnut: "#3B2A1F",
  walnutLight: "#5A4030",
  brass: "#C9A45C",
  paper: "#EFE8DA",
  felt: "#1F3B33",
  ink: "#141210",
};

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

function finish(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Walnut grain, for furniture. */
export function walnutTexture(seed = 1) {
  const [c, g] = canvas(512, 512);
  g.fillStyle = palette.walnut;
  g.fillRect(0, 0, 512, 512);
  let s = seed * 9301;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 140; i++) {
    const y = rnd() * 512;
    const amp = 2 + rnd() * 8;
    const freq = 0.005 + rnd() * 0.02;
    g.strokeStyle = rnd() > 0.5 ? "rgba(20,12,8,0.35)" : "rgba(120,86,60,0.25)";
    g.lineWidth = 0.6 + rnd() * 2.2;
    g.beginPath();
    for (let x = 0; x <= 512; x += 8) g.lineTo(x, y + Math.sin(x * freq + i) * amp);
    g.stroke();
  }
  const t = finish(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Vinyl record: grooves plus a paper label with text. */
export function vinylTexture(label: string, sub = "Gagan Deep Singh", labelColor: string = palette.brass) {
  const [c, g] = canvas(1024, 1024);
  const cx = 512;
  g.fillStyle = "#0c0b0a";
  g.fillRect(0, 0, 1024, 1024);
  for (let r = 500; r > 180; r -= 2) {
    g.strokeStyle = r % 6 === 0 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.5)";
    g.lineWidth = 1;
    g.beginPath();
    g.arc(cx, cx, r, 0, Math.PI * 2);
    g.stroke();
  }
  // track gaps
  [420, 340, 260].forEach((r) => {
    g.strokeStyle = "rgba(255,255,255,0.09)";
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, cx, r, 0, Math.PI * 2);
    g.stroke();
  });
  // label
  g.fillStyle = labelColor;
  g.beginPath();
  g.arc(cx, cx, 170, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = palette.ink;
  g.textAlign = "center";
  g.font = "700 64px Gloock, Georgia, serif";
  g.fillText(label, cx, cx - 40);
  g.font = "500 30px 'Instrument Sans', sans-serif";
  g.fillText(sub, cx, cx + 80);
  g.font = "500 22px 'Instrument Sans', sans-serif";
  g.fillText("33⅓ RPM", cx, cx + 125);
  g.beginPath();
  g.arc(cx, cx, 10, 0, Math.PI * 2);
  g.fill();
  return finish(c);
}

export function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

