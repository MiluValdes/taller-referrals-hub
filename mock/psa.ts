import type { CandidateIdentity } from "@/lib/candidate-match";

/**
 * Mock of Taller PSA's Talents Database (current and former talents) for demo mode and local
 * development. Camila Torres, one of the sample referrals, worked at Taller.
 */
export const mockPsaTalents: CandidateIdentity[] = [
  { name: "Camila Torres", email: "camila.torres@example.com", linkedin: "" },
  { name: "Martín Acosta", email: "martin.acosta@tallertechnologies.net", linkedin: "https://www.linkedin.com/in/martin-acosta" },
];
