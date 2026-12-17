import type { SheetCell } from "@/lib/referrals";

/** Date-time as a Google Sheets serial number, like the Sheets API returns it. */
const at = (dateTime: string) => Date.parse(`${dateTime}Z`) / 86_400_000 + 25569;

/**
 * Mock of the 'Control New Referrals (Form)' tab, used in demo mode or when no service account
 * is configured. Columns are in a different order than the real sheet and include internal
 * recruiter columns, so header lookup and column stripping are exercised too.
 *
 * Admission (with `mock/echo.ts` and `mock/psa.ts`): Camila Torres already worked at Taller;
 * Javier Ruiz lives in Spain; Bruno's Diego Silva was referred earlier by Ana; Mateo Gómez had an
 * earlier 'Taller Recruitment' process; Valentina Rojas had only an earlier 'Taller Referral'
 * process and is accepted, like the rest. Javier Ruiz's position was left blank ('Not specified').
 */
export const mockReferralSheet: SheetCell[][] = [
  [
    "Timestamp",
    "Email Address",
    "Your Full Name",
    "Your Referral\u2019s Full Name",
    "Your Referral's E-mail",
    "Position you're referring your friend / colleague for",
    "Your Referral's Current Country of Residence",
    "Your Referral's LinkedIn Profile",
    "Your Referral's CV in English",
    "What is your primary skill?",
    "Applicable?",
    "Why they are not applicable?",
    "Notas",
    "Referrals per referrer",
  ],
  [at("2026-10-02T09:14:00"), "ana.torres@tallertechnologies.net", "Ana Torres", "Lucía Fernández", "lucia.fernandez@example.com", "Senior React Developer", "Argentina", "https://www.linkedin.com/in/lucia-fernandez", "https://drive.google.com/file/d/mock-cv-lucia", "React", "Yes", "", "Strong frontend profile", 1],
  [at("2026-10-20T15:40:00"), "bruno.diaz@tallertechnologies.com", "Bruno Díaz", "Mateo Gómez", "mateo.gomez@example.com", "Java Backend Engineer", "Colombia", "linkedin.com/in/mateo-gomez", "https://drive.google.com/file/d/mock-cv-mateo", "Java", "Yes", "", "", 1],
  [at("2026-11-03T11:05:00"), "Ana.Torres@TallerTechnologies.net ", "Ana Torres", "Javier Ruiz", "javier.ruiz@example.com", " ", "Spain", "https://www.linkedin.com/in/javier-ruiz", "", "AWS", "No", "Lives outside Latin America", "Outside LATAM", 2],
  [at("2026-11-10T08:30:00"), "carla.mendez@tallertechnologies.net", "Carla Méndez", "Sofía Herrera", "sofia.herrera@example.com", "QA Automation Engineer", "Mexico", "", "https://drive.google.com/file/d/mock-cv-sofia", "Cypress", "Yes", "", "", 1],
  [at("2026-11-18T17:22:00"), "ana.torres@tallertechnologies.net", "Ana Torres", "Diego Silva", "diego.silva@example.com", "Data Engineer", "Brasil", "https://www.linkedin.com/in/diego-silva", "https://drive.google.com/file/d/mock-cv-diego", "Python", "", "", "", 3],
  [at("2026-11-25T10:00:00"), "bruno.diaz@tallertechnologies.com", "Bruno Díaz", "Diego Silva", "Diego.Silva@example.com", "Data Engineer", "Brazil", "https://www.linkedin.com/in/diego-silva", "", "Python", "No", "Already referred by another referrer", "Duplicate of Ana's referral", 2],
  [at("2026-12-01T13:45:00"), "carla.mendez@tallertechnologies.net", "Carla Méndez", "Valentina Rojas", "valentina.rojas@example.com", "Product Designer", "Chile", "https://www.linkedin.com/in/valentina-rojas", "https://drive.google.com/file/d/mock-cv-valentina", "Figma", "", "", "", 2],
  [at("2026-12-09T16:10:00"), "bruno.diaz@tallertechnologies.com", "Bruno Díaz", "Camila Torres", "camila.torres@example.com", "Senior .NET Developer", "Uruguay", "https://www.linkedin.com/in/camila-torres", "https://drive.google.com/file/d/mock-cv-camila", ".NET", "", "", "", 3],
  [at("2026-12-12T09:55:00"), "carla.mendez@tallertechnologies.net", "Carla Méndez", "Andrés Castillo", "andres.castillo@example.com", "Senior React Developer", "Perú ", "", "", "React", "", "", "Waiting for CV", 3],
  [],
];
