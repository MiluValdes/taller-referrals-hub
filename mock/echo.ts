import type { EchoCandidate, EchoProcess, EchoRole } from "@/lib/echo";

/**
 * Mock Echo for demo mode and local development, matching the sample referrals in
 * `mock/referral-sheet.ts`: some found by email, one by LinkedIn, some by name only, and
 * Sofía Herrera and Camila Torres not in Echo yet ('Received – pending review').
 */
export const mockEcho: {
  candidates: EchoCandidate[];
  processes: Record<string, EchoProcess[]>;
  openRoles: EchoRole[];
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
    "c-101": [
      { role: "Senior React Developer", stage: "1st Client Interview Scheduled", source: "Taller Referral", createdAt: "2026-10-05T12:00:00Z" },
    ],
    // A previous 'Taller Recruitment' process, then the current referral one (admission rule 4).
    "c-102": [
      { role: "Java Developer", stage: "Rejected by Client", source: "Taller Recruitment", createdAt: "2025-04-14T12:00:00Z" },
      { role: "Java Backend Engineer", stage: "Screened Candidate to be Reviewed", source: "Taller Referral", createdAt: "2026-10-22T12:00:00Z" },
    ],
    "c-103": [
      { role: "DevOps Engineer", stage: "Undesirable Behavior", source: "Taller Referral", createdAt: "2026-11-05T12:00:00Z" },
    ],
    // Only a 'Taller Referral' process.
    "c-104": [
      { role: "Data Engineer", stage: "Technical Interview Scheduled", source: "Taller Referral", createdAt: "2026-11-20T12:00:00Z" },
    ],
    // An earlier 'Taller Referral' process: does not reject the new referral.
    "c-105": [
      { role: "UX Designer", stage: "Withdrew", source: "Taller Referral", createdAt: "2024-06-10T12:00:00Z" },
      { role: "Product Designer", stage: "Offer Sent", source: "Taller Referral", createdAt: "2026-12-03T12:00:00Z" },
    ],
    "c-106": [
      { role: "Senior React Developer", stage: "Screened Candidate to be Reviewed", source: "Taller Referral", createdAt: "2026-12-13T12:00:00Z" },
    ],
  },
  openRoles: [
    {
      id: "r-1",
      title: "Senior React Developer",
      jobDescription: "Build and maintain customer-facing web apps for a US fintech client, working with designers and backend engineers.",
      requirements: "5+ years with React and TypeScript; testing with Jest or Vitest; advanced English.",
      priority: "High",
    },
    {
      id: "r-2",
      title: "Java Backend Engineer",
      jobDescription: "Design REST services and event-driven integrations for a healthcare platform.",
      requirements: "4+ years with Java and Spring Boot; SQL; Kafka is a plus; upper-intermediate English.",
      priority: "High",
    },
    {
      id: "r-3",
      title: "Data Engineer",
      jobDescription: "Own batch and streaming pipelines feeding the client's analytics warehouse.",
      requirements: "3+ years with Python and SQL; Airflow or dbt; a cloud data warehouse (Snowflake, BigQuery).",
      priority: "Medium",
    },
    {
      id: "r-4",
      title: "QA Automation Engineer",
      jobDescription: "Grow the end-to-end and API test suites of a SaaS product and keep the CI pipeline green.",
      requirements: "3+ years in test automation with Cypress or Playwright; API testing; CI experience.",
      priority: "Medium",
    },
    {
      id: "r-5",
      title: "Senior .NET Developer",
      jobDescription: "Modernize a legacy .NET Framework system into .NET 8 services on Azure.",
      requirements: "5+ years with C# and .NET; Azure; SQL Server; advanced English.",
      priority: "Low",
    },
  ],
};
