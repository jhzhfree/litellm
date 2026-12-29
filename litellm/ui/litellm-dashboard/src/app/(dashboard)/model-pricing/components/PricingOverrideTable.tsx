"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import type { ModelPricingOverride } from "../types";
import { formatRate } from "../utils";

interface PricingOverrideTableProps {
  overrides: ModelPricingOverride[];
  canEdit: boolean;
  onEdit: (override: ModelPricingOverride) => void;
  onDelete: (override: ModelPricingOverride) => void;
}

export function PricingOverrideTable({ overrides, canEdit, onEdit, onDelete }: PricingOverrideTableProps) {
  const { t } = useTranslation();

  if (overrides.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-10 text-center">
        <p className="text-sm font-medium text-foreground">{t("modelPricing.table.emptyTitle")}</p>
        <p className="mt-1 text-sm text-muted-foreground">{t("modelPricing.table.emptyDescription")}</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("modelPricing.table.provider")}</TableHead>
            <TableHead>{t("modelPricing.table.model")}</TableHead>
            <TableHead className="text-right">{t("modelPricing.table.inputRate")}</TableHead>
            <TableHead className="text-right">{t("modelPricing.table.outputRate")}</TableHead>
            <TableHead className="text-right">{t("modelPricing.table.cacheReadRate")}</TableHead>
            <TableHead className="text-right">{t("modelPricing.table.cacheWriteRate")}</TableHead>
            {canEdit && <TableHead className="text-right">{t("modelPricing.table.actions")}</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {overrides.map((override) => (
            <TableRow key={`${override.provider}/${override.model}`}>
              <TableCell className="font-medium">{override.provider}</TableCell>
              <TableCell className="max-w-xs truncate" title={override.model}>
                {override.model}
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatRate(override.input_cost_per_million)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatRate(override.output_cost_per_million)}</TableCell>
              <TableCell className="text-right tabular-nums">
                {formatRate(override.cache_read_cost_per_million)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatRate(override.cache_creation_cost_per_million)}
              </TableCell>
              {canEdit && (
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon" aria-label={t("modelPricing.table.edit")} onClick={() => onEdit(override)}>
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t("modelPricing.table.delete")}
                      onClick={() => onDelete(override)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
