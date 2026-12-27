import { describe, expect, it } from "vitest";
import { POST as postDecisions } from "@/app/api/decisions/route";
import {
  encodeHtmlOutput,
  preventCSVFormulaInjection,
  sanitizeUserText,
  scanUploadedFile,
  SecurityError,
  validateExternalURL,
  validateRedirectUrl
} from "@/security";

describe("Injection, XSS, SSRF, Open Redirect, CSV & Upload protections", () => {
  it("rejects SQL injection payloads safely via Zod schema validation without leaking errors", async () => {
    const req = new Request("http://localhost/api/decisions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        input: {
          lot: {
            lotId: "1'; DROP TABLE lots; --",
            bagCount: "60 OR 1=1" // invalid type rejected by Zod
          }
        }
      })
    });
    const res = await postDecisions(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(JSON.stringify(json)).not.toContain("PostgreSQL");
    expect(JSON.stringify(json)).not.toContain("stack");
  });

  it("strips and encodes malicious HTML/XSS payloads", () => {
    const malicious = `<script>alert('xss')</script><img src=x onerror=alert(1)>Teja`;
    const stripped = sanitizeUserText(malicious);
    expect(stripped).toBe("Teja");
    expect(encodeHtmlOutput(`<script>`)).toBe("&lt;script&gt;");
  });

  it("blocks SSRF to localhost, metadata IP, and non-HTTPS URLs", () => {
    expect(() => validateExternalURL("http://169.254.169.254/latest/meta-data")).toThrowError(
      SecurityError
    );
    expect(() => validateExternalURL("https://localhost:5432/admin")).toThrowError(
      SecurityError
    );
    expect(validateExternalURL("https://api.open-meteo.com/v1/forecast").hostname).toBe(
      "api.open-meteo.com"
    );
  });

  it("neutralizes CSV formula injection and open redirects", () => {
    expect(preventCSVFormulaInjection("=CMD('calc')")).toBe("'=CMD('calc')");
    expect(preventCSVFormulaInjection("+14000")).toBe("'+14000");
    expect(() => validateRedirectUrl("https://evil.example.com/phish")).toThrowError(
      SecurityError
    );
    expect(validateRedirectUrl("/demo")).toBe("/demo");
  });

  it("quarantines spoofed or un-scanned binary uploads", () => {
    const exeInPdf = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]); // MZ header
    const res = scanUploadedFile({
      filename: "lab-report.pdf",
      bytes: exeInPdf,
      malwareScannerAvailable: false
    });
    expect(res.safe).toBe(false);

    const realPdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);
    const resNoScanner = scanUploadedFile({
      filename: "lab-report.pdf",
      bytes: realPdf,
      malwareScannerAvailable: false
    });
    expect(resNoScanner.safe).toBe(false);
  });
});
