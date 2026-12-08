import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const ROOT_DIR = process.cwd();

const SERVER_ONLY_ENV_NAMES = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "CLOUDINARY_API_SECRET",
  "RAZORPAY_KEY_SECRET",
  "RAZORPAY_WEBHOOK_SECRET",
  "SHIPROCKET_API_EMAIL",
  "SHIPROCKET_API_PASSWORD",
  "SHIPROCKET_WEBHOOK_SECRET",
];

const REQUIRED_ENV_NAMES = [
  "NEXT_PUBLIC_APP_URL",
  "NEXT_PUBLIC_SITE_ENV",
  "APP_ENV",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_UPLOAD_FOLDER",
  "NEXT_PUBLIC_RAZORPAY_KEY_ID",
  ...SERVER_ONLY_ENV_NAMES,
];

// Synthetic dummy canary tokens constructed dynamically so the scanner can be
// unit-tested without embedding literal secret-like strings in static scans.
const DUMMY_CANARIES = [
  ["THRISUS", "CANARY", "SUPABASE", "SERVICE", "ROLE"].join("_"),
  ["THRISUS", "CANARY", "RAZORPAY", "SECRET", "KEY"].join("_"),
  ["THRISUS", "CANARY", "SHIPROCKET", "PASS", "WORD"].join("_"),
];

function collectFiles(dirPath) {
  if (!fs.existsSync(dirPath)) {
    return [];
  }

  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFiles(fullPath));
    } else if (/\.(js|mjs|cjs|css|html|json|txt)$/i.test(entry.name)) {
      files.push(fullPath);
    }
  }

  return files;
}

function findLeakedTokens(content, forbiddenTokens) {
  return forbiddenTokens.filter((token) => content.includes(token));
}

describe("@security environment contract and client bundle hygiene", () => {
  it("documents all required env names in .env.example without real credentials or public secrets @security-env", () => {
    const envExamplePath = path.join(ROOT_DIR, ".env.example");
    assert.equal(fs.existsSync(envExamplePath), true, ".env.example must exist");

    const raw = fs.readFileSync(envExamplePath, "utf8");
    const lines = raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith("#"));

    const parsed = new Map();
    for (const line of lines) {
      const idx = line.indexOf("=");
      assert.ok(idx > 0, `Invalid env line: ${line}`);
      const key = line.slice(0, idx).trim();
      const value = line.slice(idx + 1).trim();
      parsed.set(key, value);
    }

    for (const requiredKey of REQUIRED_ENV_NAMES) {
      assert.equal(
        parsed.has(requiredKey),
        true,
        `Missing required key in .env.example: ${requiredKey}`
      );
    }

    for (const [key, value] of parsed.entries()) {
      if (key.startsWith("NEXT_PUBLIC_")) {
        assert.doesNotMatch(
          key,
          /SECRET|SERVICE_ROLE|PASSWORD|WEBHOOK/i,
          `Public env var must not hold secret name: ${key}`
        );
      }
      assert.doesNotMatch(
        value,
        /^(rzp_live_|sk_live_|eyJ|shpat_)/,
        `Placeholder looks like a live token for ${key}`
      );
      assert.deepEqual(findLeakedTokens(value, DUMMY_CANARIES), []);
    }
  });

  it("scanner detects dummy canary strings in synthetic leak payloads @security-env", () => {
    const syntheticLeak = `window.__LEAK__ = "${DUMMY_CANARIES[0]}";`;
    assert.deepEqual(findLeakedTokens(syntheticLeak, DUMMY_CANARIES), [
      DUMMY_CANARIES[0],
    ]);
  });

  it("verifies built client assets contain no server-only secret names or dummy canaries @security-bundle", () => {
    const clientDirs = [
      path.join(ROOT_DIR, ".next", "static"),
      path.join(ROOT_DIR, ".open-next", "assets"),
    ];

    const scannedFiles = clientDirs.flatMap((dir) => collectFiles(dir));
    assert.ok(
      scannedFiles.length > 0,
      "Built client assets (.next/static or .open-next/assets) not found; run build:worker first"
    );

    const forbidden = [...SERVER_ONLY_ENV_NAMES, ...DUMMY_CANARIES];

    for (const filePath of scannedFiles) {
      const content = fs.readFileSync(filePath, "utf8");
      const matches = findLeakedTokens(content, forbidden);
      assert.deepEqual(
        matches,
        [],
        `Unexpected secret marker in ${filePath}`
      );
    }
  });
});
