/**
 * Mock CVs for demo mode and local development, by the Drive file id in the sample referrals'
 * 'CV in English' links (`mock/referral-sheet.ts`). Andrés Castillo has no CV, so his
 * match reasons say the CV could not be read.
 */
export const mockCvs: Record<string, { modifiedTime: string; text: string }> = {
  "mock-cv-lucia": {
    modifiedTime: "2026-10-01T10:00:00.000Z",
    text: "Frontend engineer, 6 years. React, TypeScript, Next.js, Vitest and Jest. Built fintech dashboards for US clients. Advanced English.",
  },
  "mock-cv-mateo": {
    modifiedTime: "2026-10-19T10:00:00.000Z",
    text: "Backend developer, 5 years. Java, Spring Boot, Kafka, PostgreSQL and SQL. REST services for healthcare.",
  },
  "mock-cv-sofia": {
    modifiedTime: "2026-11-09T10:00:00.000Z",
    text: "QA engineer, 4 years in test automation. Cypress, Playwright, API testing with Postman, CI with GitHub Actions.",
  },
  "mock-cv-diego": {
    modifiedTime: "2026-11-17T10:00:00.000Z",
    text: "Data engineer, 4 years. Python, SQL, Airflow and dbt pipelines on Snowflake and BigQuery.",
  },
  "mock-cv-valentina": {
    modifiedTime: "2026-11-30T10:00:00.000Z",
    text: "Product designer, 5 years. Figma, design systems, user research and prototyping for SaaS products.",
  },
  "mock-cv-camila": {
    modifiedTime: "2026-12-08T10:00:00.000Z",
    text: "Software engineer, 7 years. C#, .NET 8, Azure and SQL Server. Advanced English.",
  },
};
