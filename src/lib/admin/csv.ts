import { z } from "zod";

export const MAX_CSV_BYTES = 524_288;
export const MAX_CSV_ROWS = 500;
const MAX_PRICE_PAISE = 10_000_000;
const MAX_STOCK_QUANTITY = 100_000;

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SKU_REGEX = /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/;
const UNVERIFIED_CLAIM_REGEX =
  /22k\s*micron|hypoallergenic|nickel[\s-]*free|lead[\s-]*free|lifetime\s*(?:polish|replating)|authenticity\s*guarantee/i;
const FORMULA_INJECTION_REGEX = /^[=+\-@\t\r]|^\s+[=+\-@]/;

export const CATALOG_CSV_HEADERS = [
  "product_slug",
  "product_sku",
  "title",
  "category_slug",
  "variant_sku",
  "size_label",
  "color_label",
  "mrp_paise",
  "price_paise",
  "stock_quantity",
  "status",
  "material_disclosure",
  "plating_disclosure",
  "care_instructions",
] as const;

export const REQUIRED_CSV_HEADERS = [
  "product_slug",
  "product_sku",
  "title",
  "category_slug",
  "variant_sku",
  "mrp_paise",
  "price_paise",
  "stock_quantity",
  "status",
] as const;

export const csvDryRunRequestSchema = z
  .object({
    csvText: z
      .string()
      .min(1, "CSV content cannot be empty.")
      .max(MAX_CSV_BYTES, `CSV payload exceeds ${MAX_CSV_BYTES} characters.`),
  })
  .strict();

export interface CsvDryRunRowIssue {
  rowNumber: number;
  field: string;
  code: string;
  message: string;
}

export interface CsvDryRunRowPreview {
  rowNumber: number;
  productSlug: string;
  productSku: string;
  variantSku: string;
  mrpPaise: number;
  pricePaise: number;
  stockQuantity: number;
  status: "draft" | "active" | "archived";
  action: "create_or_update" | "update_existing";
}

export interface CsvDryRunReport {
  dryRunOnly: true;
  applied: false;
  valid: boolean;
  totalRows: number;
  validRows: number;
  errorRows: number;
  headersFound: string[];
  fatalError: string | null;
  issues: CsvDryRunRowIssue[];
  preview: CsvDryRunRowPreview[];
}

export interface CatalogCsvExportRow {
  product_slug: string;
  product_sku: string;
  title: string;
  category_slug: string;
  variant_sku: string;
  size_label: string | null;
  color_label: string | null;
  mrp_paise: number;
  price_paise: number;
  stock_quantity: number;
  status: string;
  material_disclosure: string | null;
  plating_disclosure: string | null;
  care_instructions: string | null;
}

export function hasCsvFormulaPrefix(value: string): boolean {
  return FORMULA_INJECTION_REGEX.test(value);
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and safely RFC-4180 quotes a CSV cell.
 */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }
  let text = String(value);
  if (hasCsvFormulaPrefix(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text) || text.startsWith("'")) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildFormulaSafeCatalogCsv(rows: readonly CatalogCsvExportRow[]): string {
  const headerLine = CATALOG_CSV_HEADERS.join(",");
  const dataLines = rows.map((row) =>
    CATALOG_CSV_HEADERS.map((key) => escapeCsvCell(row[key])).join(",")
  );
  return [headerLine, ...dataLines].join("\r\n");
}

interface ParsedCsvResult {
  ok: true;
  headers: string[];
  rows: Array<{ rowNumber: number; cells: string[] }>;
}

interface ParsedCsvError {
  ok: false;
  error: string;
}

export function parseCsvText(rawText: string): ParsedCsvResult | ParsedCsvError {
  const byteLength = new TextEncoder().encode(rawText).byteLength;
  if (byteLength > MAX_CSV_BYTES) {
    return { ok: false, error: `CSV file exceeds maximum size of ${MAX_CSV_BYTES} bytes.` };
  }
  if (rawText.includes("\0")) {
    return { ok: false, error: "Malformed CSV: null byte detected." };
  }

  const normalized = rawText.startsWith("\uFEFF") ? rawText.slice(1) : rawText;
  const records: Array<{ rowNumber: number; cells: string[] }> = [];

  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;
  let fieldQuoted = false;
  let rowStartLine = 1;
  let lineNumber = 1;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i]!;

    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        if (ch === "\n") {
          lineNumber += 1;
        }
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      if (currentField.length > 0 || fieldQuoted) {
        return {
          ok: false,
          error: `Malformed CSV: unexpected quote inside unquoted field on line ${lineNumber}.`,
        };
      }
      inQuotes = true;
      fieldQuoted = true;
      continue;
    }

    if (ch === ",") {
      currentRow.push(currentField);
      currentField = "";
      fieldQuoted = false;
      continue;
    }

    if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && normalized[i + 1] === "\n") {
        i += 1;
      }
      currentRow.push(currentField);
      if (currentRow.some((cell) => cell.trim() !== "") || currentRow.length > 1) {
        records.push({ rowNumber: rowStartLine, cells: currentRow });
      }
      currentRow = [];
      currentField = "";
      fieldQuoted = false;
      lineNumber += 1;
      rowStartLine = lineNumber;
      continue;
    }

    currentField += ch;
  }

  if (inQuotes) {
    return {
      ok: false,
      error: `Malformed CSV: unclosed quoted field starting on line ${rowStartLine}.`,
    };
  }

  if (currentField.length > 0 || fieldQuoted || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.some((cell) => cell.trim() !== "") || currentRow.length > 1) {
      records.push({ rowNumber: rowStartLine, cells: currentRow });
    }
  }

  if (records.length === 0) {
    return { ok: false, error: "CSV must include a header row and at least one data row." };
  }

  const headerRecord = records[0]!;
  const headers = headerRecord.cells.map((h) => h.trim().toLowerCase());
  const dataRows = records.slice(1);

  if (dataRows.length === 0) {
    return { ok: false, error: "CSV contains headers only and zero catalog rows." };
  }
  if (dataRows.length > MAX_CSV_ROWS) {
    return { ok: false, error: `CSV exceeds maximum of ${MAX_CSV_ROWS} data rows per dry-run.` };
  }

  return { ok: true, headers, rows: dataRows };
}

function parseStrictNonNegativeInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const num = Number(trimmed);
  return Number.isSafeInteger(num) ? num : null;
}

export function validateCatalogCsvDryRun(
  rawText: string,
  context?: {
    categorySlugs?: ReadonlySet<string>;
    existingVariantSkus?: ReadonlySet<string>;
  }
): CsvDryRunReport {
  const parsed = parseCsvText(rawText);
  if (!parsed.ok) {
    return {
      dryRunOnly: true,
      applied: false,
      valid: false,
      totalRows: 0,
      validRows: 0,
      errorRows: 0,
      headersFound: [],
      fatalError: parsed.error,
      issues: [],
      preview: [],
    };
  }

  const { headers, rows } = parsed;
  const headerCounts = new Map<string, number>();
  for (const h of headers) {
    headerCounts.set(h, (headerCounts.get(h) ?? 0) + 1);
  }
  const duplicateHeader = [...headerCounts.entries()].find(([, count]) => count > 1)?.[0];
  if (duplicateHeader) {
    return {
      dryRunOnly: true,
      applied: false,
      valid: false,
      totalRows: rows.length,
      validRows: 0,
      errorRows: rows.length,
      headersFound: headers,
      fatalError: `Duplicate CSV header "${duplicateHeader}" detected.`,
      issues: [],
      preview: [],
    };
  }

  const missingHeaders = REQUIRED_CSV_HEADERS.filter((required) => !headers.includes(required));
  if (missingHeaders.length > 0) {
    return {
      dryRunOnly: true,
      applied: false,
      valid: false,
      totalRows: rows.length,
      validRows: 0,
      errorRows: rows.length,
      headersFound: headers,
      fatalError: `Missing required CSV header(s): ${missingHeaders.join(", ")}.`,
      issues: [],
      preview: [],
    };
  }

  const headerIndex = new Map<string, number>();
  headers.forEach((h, idx) => headerIndex.set(h, idx));

  const issues: CsvDryRunRowIssue[] = [];
  const preview: CsvDryRunRowPreview[] = [];
  const seenVariantSkus = new Set<string>();
  const rowsWithErrors = new Set<number>();

  const pushIssue = (rowNumber: number, field: string, code: string, message: string) => {
    rowsWithErrors.add(rowNumber);
    issues.push({ rowNumber, field, code, message });
  };

  for (const row of rows) {
    if (row.cells.length !== headers.length) {
      pushIssue(
        row.rowNumber,
        "row",
        "COLUMN_COUNT_MISMATCH",
        `Expected ${headers.length} columns but found ${row.cells.length}.`
      );
      continue;
    }

    const readCell = (name: string): string => {
      const idx = headerIndex.get(name);
      return idx === undefined ? "" : (row.cells[idx] ?? "").trim();
    };

    const productSlug = readCell("product_slug");
    const productSku = readCell("product_sku");
    const title = readCell("title");
    const categorySlug = readCell("category_slug");
    const variantSku = readCell("variant_sku");
    const mrpRaw = readCell("mrp_paise");
    const priceRaw = readCell("price_paise");
    const stockRaw = readCell("stock_quantity");
    const statusRaw = readCell("status") || "draft";
    const material = readCell("material_disclosure");
    const plating = readCell("plating_disclosure");
    const care = readCell("care_instructions");

    for (const [fieldName, cellVal] of [
      ["product_slug", productSlug],
      ["product_sku", productSku],
      ["title", title],
      ["category_slug", categorySlug],
      ["variant_sku", variantSku],
      ["size_label", readCell("size_label")],
      ["color_label", readCell("color_label")],
      ["material_disclosure", material],
      ["plating_disclosure", plating],
      ["care_instructions", care],
    ] as const) {
      if (cellVal && hasCsvFormulaPrefix(cellVal)) {
        pushIssue(
          row.rowNumber,
          fieldName,
          "FORMULA_INJECTION_DETECTED",
          `Field "${fieldName}" starts with a spreadsheet formula character (=, +, -, @, tab, or CR).`
        );
      }
    }

    if (!SLUG_REGEX.test(productSlug) || productSlug.length > 120) {
      pushIssue(
        row.rowNumber,
        "product_slug",
        "INVALID_SLUG",
        "product_slug must be 1-120 lowercase alphanumeric characters with hyphens."
      );
    }

    if (!SKU_REGEX.test(productSku) || productSku.length > 64) {
      pushIssue(
        row.rowNumber,
        "product_sku",
        "INVALID_PRODUCT_SKU",
        "product_sku must be 1-64 uppercase alphanumeric characters with hyphens."
      );
    }

    if (title.length < 1 || title.length > 180) {
      pushIssue(row.rowNumber, "title", "INVALID_TITLE", "title must be between 1 and 180 characters.");
    }

    if (!SLUG_REGEX.test(categorySlug)) {
      pushIssue(
        row.rowNumber,
        "category_slug",
        "INVALID_CATEGORY_SLUG",
        "category_slug must be a valid lowercase slug."
      );
    } else if (context?.categorySlugs && context.categorySlugs.size > 0 && !context.categorySlugs.has(categorySlug)) {
      pushIssue(
        row.rowNumber,
        "category_slug",
        "UNKNOWN_CATEGORY_SLUG",
        `Category slug "${categorySlug}" was not found in the existing catalog.`
      );
    }

    if (!SKU_REGEX.test(variantSku) || variantSku.length > 64) {
      pushIssue(
        row.rowNumber,
        "variant_sku",
        "INVALID_VARIANT_SKU",
        "variant_sku must be 1-64 uppercase alphanumeric characters with hyphens."
      );
    } else if (seenVariantSkus.has(variantSku)) {
      pushIssue(
        row.rowNumber,
        "variant_sku",
        "DUPLICATE_VARIANT_SKU",
        `Duplicate variant_sku "${variantSku}" inside CSV upload.`
      );
    } else {
      seenVariantSkus.add(variantSku);
    }

    const mrpPaise = parseStrictNonNegativeInt(mrpRaw);
    if (mrpPaise === null || mrpPaise < 1 || mrpPaise > MAX_PRICE_PAISE) {
      pushIssue(
        row.rowNumber,
        "mrp_paise",
        "INVALID_MRP_PAISE",
        `mrp_paise must be an integer in paise between 1 and ${MAX_PRICE_PAISE}.`
      );
    }

    const pricePaise = parseStrictNonNegativeInt(priceRaw);
    if (pricePaise === null || pricePaise < 0 || pricePaise > MAX_PRICE_PAISE) {
      pushIssue(
        row.rowNumber,
        "price_paise",
        "INVALID_PRICE_PAISE",
        `price_paise must be an integer in paise between 0 and ${MAX_PRICE_PAISE}.`
      );
    } else if (mrpPaise !== null && pricePaise > mrpPaise) {
      pushIssue(
        row.rowNumber,
        "price_paise",
        "PRICE_EXCEEDS_MRP",
        "price_paise cannot exceed mrp_paise."
      );
    }

    const stockQuantity = parseStrictNonNegativeInt(stockRaw);
    if (stockQuantity === null || stockQuantity < 0 || stockQuantity > MAX_STOCK_QUANTITY) {
      pushIssue(
        row.rowNumber,
        "stock_quantity",
        "INVALID_STOCK_QUANTITY",
        `stock_quantity must be a whole integer between 0 and ${MAX_STOCK_QUANTITY}.`
      );
    }

    if (statusRaw !== "draft" && statusRaw !== "active" && statusRaw !== "archived") {
      pushIssue(
        row.rowNumber,
        "status",
        "INVALID_STATUS",
        'status must be one of "draft", "active", or "archived".'
      );
    }

    for (const [fieldName, text] of [
      ["title", title],
      ["material_disclosure", material],
      ["plating_disclosure", plating],
      ["care_instructions", care],
    ] as const) {
      if (text && UNVERIFIED_CLAIM_REGEX.test(text)) {
        pushIssue(
          row.rowNumber,
          fieldName,
          "UNVERIFIED_CLAIM_BLOCKED",
          `Field "${fieldName}" contains an unapproved claim pattern (client sign-off required).`
        );
      }
    }

    if (
      !rowsWithErrors.has(row.rowNumber) &&
      mrpPaise !== null &&
      pricePaise !== null &&
      stockQuantity !== null &&
      (statusRaw === "draft" || statusRaw === "active" || statusRaw === "archived") &&
      preview.length < 50
    ) {
      preview.push({
        rowNumber: row.rowNumber,
        productSlug,
        productSku,
        variantSku,
        mrpPaise,
        pricePaise,
        stockQuantity,
        status: statusRaw,
        action: context?.existingVariantSkus?.has(variantSku) ? "update_existing" : "create_or_update",
      });
    }
  }

  return {
    dryRunOnly: true,
    applied: false,
    valid: issues.length === 0,
    totalRows: rows.length,
    validRows: rows.length - rowsWithErrors.size,
    errorRows: rowsWithErrors.size,
    headersFound: headers,
    fatalError: null,
    issues: issues.slice(0, 200),
    preview,
  };
}
