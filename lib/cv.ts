import { JWT } from "google-auth-library";
import mammoth from "mammoth";
import { extractText } from "unpdf";
import { shouldUseMockData } from "@/lib/data-mode";
import { mockCvs } from "@/mock/cv";

/** A CV file in Google Drive. */
export type CvFile = { id: string; mimeType: string; modifiedTime: string };

/** The only way the app reads CVs. Server only: CV text never reaches the browser. */
export interface CvReader {
  stat(fileId: string): Promise<CvFile>;
  text(file: CvFile): Promise<string>;
}

/** The Drive file id in a form upload link ('…/open?id=X' or '…/file/d/X/view'); the first one if several. */
export function driveFileId(link: string): string | null {
  return link.match(/[?&]id=([\w-]+)/)?.[1] ?? link.match(/\/d\/([\w-]+)/)?.[1] ?? null;
}

const docxMimeType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Reads CVs from Drive with the same service account as the sheet; the form's upload folder must be shared with it. */
export function driveCvReader(email: string, key: string): CvReader {
  const client = new JWT({
    email,
    key: key.replace(/\\n/g, "\n"),
    scopes: ["https://www.googleapis.com/auth/drive.readonly"],
  });
  const fileUrl = (id: string) => `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}`;

  return {
    async stat(id) {
      const res = await client.request<{ mimeType: string; modifiedTime: string }>({
        url: fileUrl(id),
        params: { fields: "mimeType,modifiedTime", supportsAllDrives: true },
      });
      return { id, mimeType: res.data.mimeType, modifiedTime: res.data.modifiedTime };
    },
    async text(file) {
      if (file.mimeType === "application/vnd.google-apps.document") {
        const res = await client.request<string>({
          url: `${fileUrl(file.id)}/export`,
          params: { mimeType: "text/plain" },
          responseType: "text",
        });
        return res.data;
      }
      if (file.mimeType !== "application/pdf" && file.mimeType !== docxMimeType) {
        throw new Error(`Unsupported CV file type: ${file.mimeType}`);
      }
      const res = await client.request<ArrayBuffer>({
        url: fileUrl(file.id),
        params: { alt: "media", supportsAllDrives: true },
        responseType: "arraybuffer",
      });
      if (file.mimeType === "application/pdf") return (await extractText(new Uint8Array(res.data), { mergePages: true })).text;
      return (await mammoth.extractRawText({ buffer: Buffer.from(res.data) })).value;
    },
  };
}

/** CVs from `mock/cv.ts`, for demo mode and local development. */
export const mockCvReader: CvReader = {
  async stat(id) {
    const cv = mockCvs[id];
    if (!cv) throw new Error("Mock CV not found");
    return { id, mimeType: "text/plain", modifiedTime: cv.modifiedTime };
  },
  text: async (file) => mockCvs[file.id]?.text ?? "",
};

/** The mock in demo mode or, outside production, without the service account; throws in production without it. */
export function getCvReader(): CvReader {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;
  if (shouldUseMockData(!!email && !!key)) return mockCvReader;
  if (!email || !key) throw new Error("CV reader is not configured: missing the Google service account");
  return driveCvReader(email, key);
}
