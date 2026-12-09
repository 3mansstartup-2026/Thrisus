import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  categoryUpsertSchema,
  productUpsertSchema,
  validateProductPublishReadiness,
} from "../../src/lib/admin/catalog-schemas.ts";
import {
  computeCloudinarySignature,
  MAX_CLOUDINARY_IMAGE_BYTES,
  sanitizeUploadFolder,
  signUploadRequestSchema,
  validateReturnedCloudinaryAsset,
} from "../../src/lib/media/cloudinary-validation.ts";

describe("@admin @catalog @security catalog CRUD validation and Cloudinary signer", () => {
  it("rejects invalid image filenames, SVG/HTML MIME types, oversized uploads, and path traversal @security", async () => {
    const svgUpload = signUploadRequestSchema.safeParse({
      filename: "malicious.svg",
      mimeType: "image/svg+xml",
      sizeBytes: 1024,
    });
    assert.equal(svgUpload.success, false);

    const htmlUpload = signUploadRequestSchema.safeParse({
      filename: "payload.html",
      mimeType: "text/html",
      sizeBytes: 1024,
    });
    assert.equal(htmlUpload.success, false);

    const oversized = signUploadRequestSchema.safeParse({
      filename: "photo.jpg",
      mimeType: "image/jpeg",
      sizeBytes: MAX_CLOUDINARY_IMAGE_BYTES + 1,
    });
    assert.equal(oversized.success, false);

    const traversalName = signUploadRequestSchema.safeParse({
      filename: "../escape.png",
      mimeType: "image/png",
      sizeBytes: 2048,
    });
    assert.equal(traversalName.success, false);

    const validUpload = signUploadRequestSchema.safeParse({
      filename: "haram-hero.webp",
      mimeType: "image/webp",
      sizeBytes: 120_000,
    });
    assert.equal(validUpload.success, true);

    assert.throws(() => sanitizeUploadFolder("../outside"));
    assert.equal(sanitizeUploadFolder("/thrisus/dev/"), "thrisus/dev");

    const sig1 = await computeCloudinarySignature(
      {
        allowed_formats: "jpg,jpeg,png,webp,avif",
        folder: "thrisus/dev/products",
        timestamp: 1700000000,
      },
      "test_secret"
    );
    const sig2 = await computeCloudinarySignature(
      {
        timestamp: 1700000000,
        folder: "thrisus/dev/products",
        allowed_formats: "jpg,jpeg,png,webp,avif",
      },
      "test_secret"
    );
    assert.equal(sig1.length, 40);
    assert.equal(sig1, sig2);
  });

  it("validates returned Cloudinary URLs, cloud names, and folder prefixes before attaching @security", () => {
    const ok = validateReturnedCloudinaryAsset({
      cloudinaryPublicId: "thrisus/dev/products/haram-1",
      secureUrl: "https://res.cloudinary.com/demo-cloud/image/upload/v1/thrisus/dev/products/haram-1.webp",
      width: 800,
      height: 1000,
      bytes: 150000,
      expectedFolderPrefix: "thrisus/dev",
      expectedCloudName: "demo-cloud",
    });
    assert.equal(ok.ok, true);

    const badHost = validateReturnedCloudinaryAsset({
      cloudinaryPublicId: "thrisus/dev/products/haram-1",
      secureUrl: "https://evil.example.com/haram.webp",
      expectedFolderPrefix: "thrisus/dev",
    });
    assert.equal(badHost.ok, false);

    const wrongFolder = validateReturnedCloudinaryAsset({
      cloudinaryPublicId: "other-tenant/haram-1",
      secureUrl: "https://res.cloudinary.com/demo-cloud/image/upload/other.webp",
      expectedFolderPrefix: "thrisus/dev",
    });
    assert.equal(wrongFolder.ok, false);
  });

  it("enforces pricing, SKU/slug, and publish readiness guardrails for unapproved claims @admin @catalog", () => {
    const badPrice = productUpsertSchema.safeParse({
      slug: "test-choker",
      sku: "TH-TEST-01",
      title: "Test Choker",
      mrpPaise: 100000,
      pricePaise: 120000,
    });
    assert.equal(badPrice.success, false);

    const badCat = categoryUpsertSchema.safeParse({
      name: "Bad Slug",
      slug: "Bad_Slug!",
    });
    assert.equal(badCat.success, false);

    const blockedPublish = validateProductPublishReadiness({
      categoryId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
      mrpPaise: 200000,
      pricePaise: 150000,
      title: "Bridal Necklace",
      description: "22K micron hypoallergenic necklace",
      materialDisclosure: "Brass alloy",
      platingDisclosure: "Gold-tone finish",
      careInstructions: "Wipe dry.",
      claimsApproved: false,
      activeVariantCount: 0,
      imageCount: 0,
    });
    assert.equal(blockedPublish.ok, false);
    if (!blockedPublish.ok) {
      assert.ok(blockedPublish.reasons.length >= 3);
    }

    const readyToPublish = validateProductPublishReadiness({
      categoryId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
      mrpPaise: 200000,
      pricePaise: 150000,
      title: "Bridal Necklace",
      description: "Synthetic sample bridal necklace",
      materialDisclosure: "Brass alloy (approved)",
      platingDisclosure: "Gold-tone finish (approved)",
      careInstructions: "Wipe dry after wear.",
      claimsApproved: true,
      activeVariantCount: 1,
      imageCount: 1,
    });
    assert.equal(readyToPublish.ok, true);
  });
});
