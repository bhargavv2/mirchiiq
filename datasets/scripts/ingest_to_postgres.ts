import crypto from "crypto";
import fs from "fs";
import path from "path";

const DATASETS_ROOT = path.resolve(__dirname, "..");

export function verifyPackagedChecksums(): {
  totalFiles: number;
  verifiedFiles: number;
  mismatches: string[];
} {
  const checksumPath = path.join(DATASETS_ROOT, "metadata", "checksums.sha256");
  const lines = fs
    .readFileSync(checksumPath, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const mismatches: string[] = [];
  for (const line of lines) {
    const [expectedHash, relPath] = line.split(/\s{2,}/);
    const fullPath = path.join(DATASETS_ROOT, relPath);
    if (!fs.existsSync(fullPath)) {
      mismatches.push(`Missing: ${relPath}`);
      continue;
    }
    const content = fs.readFileSync(fullPath);
    const actual = crypto.createHash("sha256").update(content).digest("hex");
    if (actual !== expectedHash) {
      mismatches.push(`Hash mismatch: ${relPath}`);
    }
  }

  return {
    totalFiles: lines.length,
    verifiedFiles: lines.length - mismatches.length,
    mismatches
  };
}
