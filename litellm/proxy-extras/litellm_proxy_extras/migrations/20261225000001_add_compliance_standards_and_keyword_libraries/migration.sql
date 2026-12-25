SET LOCAL lock_timeout = '10s';

CREATE TABLE IF NOT EXISTS "LiteLLM_ComplianceStandard" (
    "standard_id" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LiteLLM_ComplianceStandard_pkey" PRIMARY KEY ("standard_id")
);

CREATE TABLE IF NOT EXISTS "LiteLLM_GuardrailKeywordLibrary" (
    "id" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "standard_id" TEXT,
    "category" TEXT NOT NULL,
    "keywords" JSONB NOT NULL,
    "source_url" TEXT,
    "source_format" TEXT,
    "version" TEXT,
    "last_updated_at" TIMESTAMP(3),
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LiteLLM_GuardrailKeywordLibrary_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LiteLLM_GuardrailKeywordLibrary_language_category_key"
    ON "LiteLLM_GuardrailKeywordLibrary"("language", "category");
CREATE INDEX IF NOT EXISTS "LiteLLM_GuardrailKeywordLibrary_language_idx"
    ON "LiteLLM_GuardrailKeywordLibrary"("language");
CREATE INDEX IF NOT EXISTS "LiteLLM_GuardrailKeywordLibrary_standard_id_idx"
    ON "LiteLLM_GuardrailKeywordLibrary"("standard_id");
