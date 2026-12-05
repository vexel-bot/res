import { Circle, Rect, Txt, makeScene2D } from "@revideo/2d";
import { all, useScene, waitFor } from "@revideo/core";

const decode = (value: string) => new TextDecoder().decode(Uint8Array.from(atob(value), char => char.charCodeAt(0)));

export default makeScene2D("brand-card", function* (view) {
  const vars = useScene().variables;
  const title = decode(vars.get("title", "Q2xpY2tv")());
  const subtitle = decode(vars.get("subtitle", "")());
  const background = vars.get("background", "#101221")();
  const accent = vars.get("accent", "#8281ff")();
  const ink = vars.get("ink", "#ffffff")();
  const seconds = vars.get("seconds", 2)();
  const width = view.width();
  const height = view.height();
  const basis = Math.min(width, height);
  view.fill(background);
  const ring = new Circle({x: -basis * .34, y: -basis * .29, width: basis * .25, height: basis * .25,
    lineWidth: basis * .006, stroke: accent, opacity: 0, scale: .7});
  const bar = new Rect({y: -basis * .143, width: 0, height: basis * .014, radius: basis * .007, fill: accent});
  const text = new Txt({text: title, y: basis * .018, opacity: 0, fill: ink, fontFamily: "DejaVu Sans",
    fontWeight: 700, fontSize: Math.min(basis * .12, width * .80 / Math.max(12, [...title].length))});
  const byline = new Txt({text: subtitle, y: basis * .151, opacity: 0, fill: ink, fontFamily: "DejaVu Sans",
    fontSize: Math.min(basis * .046, width * .80 / Math.max(14, [...subtitle].length))});
  view.add([ring, bar, text, byline]);
  const entry = Math.min(.48, seconds * .32);
  yield* all(ring.opacity(.8, entry), ring.scale(1, entry), bar.width(basis * .26, entry),
    text.opacity(1, entry), text.y(-basis * .014, entry), byline.opacity(.85, entry));
  yield* waitFor(seconds - entry);
});
