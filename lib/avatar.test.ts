import { describe, expect, it } from "vitest";
import { avatar, avatarTints } from "@/lib/avatar";

describe("avatar", () => {
  it("uses the first letters of the first and last words", () => {
    expect(avatar("Lucía Fernández").initials).toBe("LF");
    expect(avatar("  diego  andrés silva ").initials).toBe("DS");
  });

  it("uses the first two letters of a one-word name", () => {
    expect(avatar("Cher").initials).toBe("CH");
  });

  it("keeps accented letters, composed or decomposed", () => {
    expect(avatar("Álvaro Íñiguez").initials).toBe("ÁÍ");
    const decomposed = "A\u0301lvaro I\u0301n\u0303iguez";
    expect(avatar(decomposed)).toEqual(avatar("Álvaro Íñiguez"));
  });

  it("gives a name the same tint every time, whatever the case", () => {
    expect(avatar("Bruno Díaz").tint).toBe(avatar("Bruno Díaz").tint);
    expect(avatar("bruno díaz").tint).toBe(avatar("Bruno Díaz").tint);
    expect(avatarTints).toContain(avatar("Bruno Díaz").tint);
  });

  it("spreads names over more than one tint", () => {
    const names = ["Ana Torres", "Bruno Díaz", "Carla Méndez", "Sofía Herrera", "Diego Silva", "Mateo Gómez"];
    expect(new Set(names.map((n) => avatar(n).tint)).size).toBeGreaterThan(1);
  });
});
