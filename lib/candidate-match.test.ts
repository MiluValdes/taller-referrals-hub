import { describe, expect, it } from "vitest";
import { matchCandidate, normalizeEmail, normalizeLinkedin, normalizeName } from "@/lib/candidate-match";

describe("normalization helpers", () => {
  it("lowercases and trims emails", () => {
    expect(normalizeEmail("  Ana.P@Example.COM ")).toBe("ana.p@example.com");
  });

  it("strips protocol, www., query string and trailing slash from LinkedIn URLs, lowercased", () => {
    expect(normalizeLinkedin("https://www.linkedin.com/in/Ana-P/")).toBe("linkedin.com/in/ana-p");
    expect(normalizeLinkedin(" http://linkedin.com/in/ana-p?trk=public_profile ")).toBe("linkedin.com/in/ana-p");
    expect(normalizeLinkedin("www.LinkedIn.com/in/ana-p//")).toBe("linkedin.com/in/ana-p");
    expect(normalizeLinkedin("linkedin.com/in/ana-p")).toBe("linkedin.com/in/ana-p");
  });

  it("lowercases names, removes accents, collapses spaces and trims", () => {
    expect(normalizeName("José  Pérez ")).toBe("jose perez");
    expect(normalizeName("  MARÍA\tJOSÉ   Muñoz")).toBe("maria jose munoz");
  });
});

describe("matchCandidate", () => {
  const candidates = [
    { id: "same-name", email: "other@example.com", linkedin: "", name: "Ana Pérez" },
    { id: "by-email", email: "ana@example.com", linkedin: "", name: "Ana P." },
    { id: "by-linkedin", email: "", linkedin: "linkedin.com/in/ana-p", name: "A. Pérez" },
    { id: "by-name", email: "", linkedin: "", name: "jose perez" },
  ];

  it("finds by email first, even when another candidate shares the name", () => {
    const found = matchCandidate(candidates, { email: " ANA@example.com", linkedin: "", name: "Ana Pérez" });
    expect(found?.id).toBe("by-email");
  });

  it("uses the LinkedIn URL when no email matches", () => {
    const found = matchCandidate(candidates, {
      email: "nobody@example.com",
      linkedin: "https://www.linkedin.com/in/Ana-P/",
      name: "Ana Pérez",
    });
    expect(found?.id).toBe("by-linkedin");
  });

  it("falls back to the normalized name", () => {
    const found = matchCandidate(candidates, { email: "x@example.com", linkedin: "linkedin.com/in/x", name: "José  Pérez " });
    expect(found?.id).toBe("by-name");
  });

  it("returns null when nothing matches, and blank fields never match", () => {
    expect(matchCandidate(candidates, { email: "", linkedin: "", name: "Nobody" })).toBeNull();
    expect(matchCandidate([{ id: "blank", email: "", linkedin: "", name: "" }], { email: "", linkedin: "", name: "" })).toBeNull();
  });
});
