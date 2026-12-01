ALTER TABLE "Category" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX "Category_active_idx" ON "Category"("active");

INSERT INTO "Category" ("id", "name", "slug", "customMeasurements", "active", "createdAt", "updatedAt")
VALUES ('kids-collection-category', 'Kids Collection', 'kids-collection', false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;
