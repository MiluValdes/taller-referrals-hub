import type { MatchScore } from "@/config/suggestion";
import type { EchoCandidate, EchoProcess, EchoRole } from "@/lib/echo";

const openRoles: EchoRole[] = [
  {
    id: "r-1",
    title: "Senior React Developer",
    jobDescription: "Build and maintain customer-facing web apps for a US fintech client, working with designers and backend engineers.",
    requirements: "5+ years with React and TypeScript; testing with Jest or Vitest; advanced English.",
    priority: "High",
    status: "open",
  },
  {
    id: "r-2",
    title: "Java Backend Engineer",
    jobDescription: "Design REST services and event-driven integrations for a healthcare platform.",
    requirements: "4+ years with Java and Spring Boot; SQL; Kafka is a plus; upper-intermediate English.",
    priority: "High",
    status: "open",
  },
  {
    id: "r-3",
    title: "Data Engineer",
    jobDescription: "Own batch and streaming pipelines feeding the client's analytics warehouse.",
    requirements: "3+ years with Python and SQL; Airflow or dbt; a cloud data warehouse (Snowflake, BigQuery).",
    priority: "Medium",
    status: "open",
  },
  {
    id: "r-4",
    title: "QA Automation Engineer",
    jobDescription: "Grow the end-to-end and API test suites of a SaaS product and keep the CI pipeline green.",
    requirements: "3+ years in test automation with Cypress or Playwright; API testing; CI experience.",
    priority: "Medium",
    status: "open",
  },
  {
    id: "r-5",
    title: "Senior .NET Developer",
    jobDescription: "Modernize a legacy .NET Framework system into .NET 8 services on Azure.",
    requirements: "5+ years with C# and .NET; Azure; SQL Server; advanced English.",
    priority: "Low",
    status: "open",
  },
];

/** Roles that are not open: never a Best fit; scored only as a candidate's pipeline without Echo's rating. */
const otherRoles: EchoRole[] = [
  { id: "r-6", title: "Java Developer", jobDescription: "Maintain a Spring monolith for a logistics client.", requirements: "3+ years with Java.", priority: "Medium", status: "filled" },
  { id: "r-7", title: "DevOps Engineer", jobDescription: "Run AWS infrastructure with Terraform.", requirements: "3+ years with AWS and Terraform.", priority: "High", status: "closed" },
  { id: "r-8", title: "UX Designer", jobDescription: "Research and design flows for a mobile banking app.", requirements: "3+ years in UX; Figma.", priority: "Low", status: "closed" },
  { id: "r-9", title: "Product Designer", jobDescription: "Own the design system of a B2B SaaS product.", requirements: "4+ years in product design; Figma.", priority: "Medium", status: "on_hold" },
  { id: "r-10", title: "Python Developer", jobDescription: "Build Django APIs for an e-commerce client.", requirements: "3+ years with Python and Django.", priority: "Medium", status: "filled" },
  { id: "r-11", title: "Analytics Engineer", jobDescription: "Model the client's warehouse with dbt.", requirements: "2+ years with SQL and dbt.", priority: "Medium", status: "on_hold" },
  { id: "r-12", title: "Backend Python Engineer", jobDescription: "Build FastAPI services for a media client.", requirements: "4+ years with Python; FastAPI.", priority: "High", status: "closed" },
  { id: "r-13", title: "Data Analyst", jobDescription: "Build dashboards for a retail client.", requirements: "2+ years with SQL and Looker.", priority: "Low", status: "closed" },
];

/** A process in the given role; its title and status come from the role, as in Echo. */
function process(roleId: string, stage: string, source: string, createdAt: string, echoRating: MatchScore | null = null): EchoProcess {
  const role = [...openRoles, ...otherRoles].find((r) => r.id === roleId)!;
  return { roleId, role: role.title, stage, positionStatus: role.status, echoRating, source, createdAt };
}

/**
 * Mock Echo for demo mode and local development, matching the sample referrals in
 * `mock/referral-sheet.ts`: some found by email, one by LinkedIn, some by name only, and
 * Sofía Herrera and Camila Torres not in Echo yet ('Received – pending review').
 *
 * Echo roles cases: Lucía and Andrés have one open pipeline (with and without Echo's rating);
 * Diego Silva has 5 pipelines (Open, On hold, Filled and two Closed: '+2 more'); Mateo has a
 * Filled position frozen at 'Rejected by Client'; Javier's only position is Closed; Valentina
 * has a Closed position and an On hold one.
 */
export const mockEcho: {
  candidates: EchoCandidate[];
  processes: Record<string, EchoProcess[]>;
  openRoles: EchoRole[];
  otherRoles: EchoRole[];
} = {
  candidates: [
    { id: "c-101", name: "Lucía Fernández", email: "lucia.fernandez@example.com", linkedin: "" },
    // Different email in Echo: found by LinkedIn.
    { id: "c-102", name: "Mateo Gómez", email: "mateo.g@gmail.com", linkedin: "https://www.linkedin.com/in/Mateo-Gomez/" },
    { id: "c-103", name: "Javier Ruiz", email: "javier.ruiz@example.com", linkedin: "" },
    // Found by name only (no accent and extra space in Echo).
    { id: "c-104", name: "Diego  Silva", email: "dsilva@gmail.com", linkedin: "" },
    { id: "c-105", name: "Valentina Rojas", email: "valentina.rojas@example.com", linkedin: "" },
    { id: "c-106", name: "Andres Castillo", email: "", linkedin: "" },
  ],
  processes: {
    "c-101": [process("r-1", "1st Client Interview Scheduled", "Taller Referral", "2026-10-05T12:00:00Z", 4)],
    // A previous 'Taller Recruitment' process, then the current referral one (admission rule 4).
    "c-102": [
      process("r-6", "Rejected by Client", "Taller Recruitment", "2025-04-14T12:00:00Z"),
      process("r-2", "Screened Candidate to be Reviewed", "Taller Referral", "2026-10-22T12:00:00Z", 3),
    ],
    "c-103": [process("r-7", "Undesirable Behavior", "Taller Referral", "2026-11-05T12:00:00Z", 2)],
    // Only 'Taller Referral' processes.
    "c-104": [
      process("r-13", "Rejected", "Taller Referral", "2024-03-02T12:00:00Z", 2),
      process("r-10", "Presented to Client", "Taller Referral", "2025-08-01T12:00:00Z", 4),
      process("r-12", "1st Client Interview Scheduled", "Taller Referral", "2025-11-10T12:00:00Z"),
      process("r-11", "Screened Candidate to be Reviewed", "Taller Referral", "2026-09-15T12:00:00Z"),
      process("r-3", "Technical Interview Scheduled", "Taller Referral", "2026-11-20T12:00:00Z", 4),
    ],
    // An earlier 'Taller Referral' process: does not reject the new referral.
    "c-105": [
      process("r-8", "Withdrew", "Taller Referral", "2024-06-10T12:00:00Z", 3),
      process("r-9", "Offer Sent", "Taller Referral", "2026-12-03T12:00:00Z", 5),
    ],
    "c-106": [process("r-1", "Screened Candidate to be Reviewed", "Taller Referral", "2026-12-13T12:00:00Z")],
  },
  openRoles,
  otherRoles,
};
