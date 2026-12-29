import { describe, it, expect } from "vitest";
import { buildLevel } from "../../src/levels/builder";
import { validateLevel } from "../../src/levels/validate";
import { createLevelRaycaster } from "../../src/levels/lib/bvh";
import { KRONENTURM as werk } from "../../src/levels/kronenturm";
import { Rider } from "./harness";
import { werkRunde } from "./routes/stahlwerk";
import { TURMRUNDEN } from "./routes/kronenturm";

describe("Kronenturm", () => {
  const b = buildLevel(werk);
  it("hat geschlossene Fahrflächen und eindeutige Ziele", () => {
    expect(validateLevel(werk, b)).toEqual([]);
    expect(b.rails.length).toBeGreaterThanOrEqual(70);
    expect(
      b.rails.reduce((total, rail) => total + rail.length, 0),
    ).toBeGreaterThanOrEqual(2500);
    expect(new Set(werk.gaps.map((g) => g.id)).size).toBe(34);
    expect(werk.goals).toHaveLength(15);
    const strom = werk.rails.filter((s) => s.strom);
    expect(strom.length).toBeGreaterThan(0);
    for (const s of strom)
      expect(Math.abs(s.points[0].y - s.points.at(-1)!.y)).toBeGreaterThan(8);
  });

  for (const route of TURMRUNDEN) {
    it(
      route.name + " mit versetzten Starts, Sprüngen und Kurven",
      () => {
        const fehler: string[] = [];
        for (let i = 1; i <= 12; i++) {
          const l = werkRunde(
            route,
            {
              seed: i,
              dz: 0.25 * Math.sin(i),
              jitterMs: 33,
              laps: 2,
              trick: i % 2 ? "flip" : "grab",
            },
            werk,
            route.hoehe,
          );
          if (!l.ok || !l.rider.ev("comboBanked").length)
            fehler.push(i + " " + l.why);
          expect(
            Math.min(...l.rider.log.map((s) => s.skater.pos.y)),
          ).toBeGreaterThan(-0.15);
        }
        expect(fehler).toEqual([]);
      },
      30000,
    );
  }
  it("rollt auch aus allen Ecken und von den Terrassen wieder weg", () => {
    const ray = createLevelRaycaster(b.collider),
      fehler: string[] = [];
    const r = new Rider(werk);
    for (let x = 2; x < 168; x += 6)
      for (let z = 1; z < 320; z += 6) {
        const hit = ray.raycast({ x, y: 70, z }, { x: 0, y: -1, z: 0 }, 72);
        if (!hit) {
          fehler.push("Loch " + x + "/" + z);
          continue;
        }
        const a = x * 13 + z * 11;
        r.at(
          { ...hit.point, y: hit.point.y + 0.05 },
          { x: Math.cos(a), y: 0, z: Math.sin(a) },
          10,
        );
        r.log = [];
        r.events = [];
        r.inputs = [];
        r.release("ollie");
        r.dir = "N";
        r.run(2.5, (f) => {
          if (f.log.length > 160) f.dir = "L";
        });
        if (
          !r.log.every((s) => {
            const p = s.skater.pos;
            return (
              p.y >= -0.1 &&
              p.x >= -0.1 &&
              p.z >= -0.1 &&
              p.x <= 168.1 &&
              p.z <= 320.1
            );
          }) ||
          !r.log
            .slice(90)
            .some((s) => Math.hypot(s.skater.pos.x - x, s.skater.pos.z - z) > 2)
        )
          fehler.push(
            x +
              "/" +
              z +
              " " +
              JSON.stringify(hit.point) +
              " " +
              JSON.stringify(r.k.pos) +
              " " +
              r.k.state +
              " min " +
              Math.min(...r.log.map((s) => s.skater.pos.y)),
          );
      }
    expect(fehler).toEqual([]);
  }, 90000);
});
