"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";

import useAuthorized from "@/app/(dashboard)/hooks/useAuthorized";
import { Page, PageContent } from "@/components/shared/Page";
import { PageHeader, PageHeaderDescription, PageHeaderTitle } from "@/components/shared/PageHeader";
import { toast } from "@/lib/toast";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { useModelPricing, usePricingCatalog } from "../hooks/useModelPricing";
import type { ModelPricingOverride, PricingFormValues } from "../types";
import { emptyFormValues, modelSuggestions, providerOptions, toFormValues, toPayload } from "../utils";
import { PricingOverrideForm } from "./PricingOverrideForm";
import { PricingOverrideTable } from "./PricingOverrideTable";

export function ModelPricingPage() {
  const { t } = useTranslation();
  const { accessToken, userRole } = useAuthorized();
  const canEdit = userRole === "proxy_admin" || userRole === "Admin";

  const { overrides, isLoading, save, remove } = useModelPricing(accessToken ?? null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [values, setValues] = useState<PricingFormValues>(emptyFormValues);
  const [pendingDelete, setPendingDelete] = useState<ModelPricingOverride | null>(null);

  const catalogQuery = usePricingCatalog(isDialogOpen);
  const catalog = catalogQuery.data ?? {};
  const providers = providerOptions(catalog);
  const suggestions = modelSuggestions(catalog, values.provider);

  const openCreate = () => {
    setValues(emptyFormValues());
    setIsDialogOpen(true);
  };

  const openEdit = (override: ModelPricingOverride) => {
    setValues(toFormValues(override));
    setIsDialogOpen(true);
  };

  const handleSubmit = async (formValues: PricingFormValues) => {
    let payload: ModelPricingOverride;
    try {
      payload = toPayload(formValues);
    } catch {
      toast.fromError(t("modelPricing.toasts.invalidInput"));
      return;
    }
    await save.mutateAsync(payload);
    setIsDialogOpen(false);
  };

  const handleConfirmDelete = async () => {
    if (pendingDelete === null) return;
    await remove.mutateAsync({ provider: pendingDelete.provider, model: pendingDelete.model });
    setPendingDelete(null);
  };

  return (
    <Page>
      <PageHeader>
        <PageHeaderTitle>{t("modelPricing.page.title")}</PageHeaderTitle>
        <PageHeaderDescription>{t("modelPricing.page.description")}</PageHeaderDescription>
      </PageHeader>

      <PageContent className="gap-4">
        {canEdit && (
          <div className="flex justify-end">
            <Button onClick={openCreate}>
              <Plus className="size-4" />
              {t("modelPricing.page.addButton")}
            </Button>
          </div>
        )}

        {isLoading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{t("modelPricing.page.loading")}</p>
        ) : (
          <PricingOverrideTable
            overrides={overrides}
            canEdit={canEdit}
            onEdit={openEdit}
            onDelete={setPendingDelete}
          />
        )}
      </PageContent>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("modelPricing.form.title")}</DialogTitle>
            <DialogDescription>{t("modelPricing.form.description")}</DialogDescription>
          </DialogHeader>
          <PricingOverrideForm
            values={values}
            providers={providers}
            suggestions={suggestions}
            isSaving={save.isPending}
            onChange={setValues}
            onSubmit={handleSubmit}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("modelPricing.delete.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("modelPricing.delete.description", {
                provider: pendingDelete?.provider ?? "",
                model: pendingDelete?.model ?? "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("modelPricing.delete.cancel")}</AlertDialogCancel>
            <Button variant="destructive" disabled={remove.isPending} onClick={handleConfirmDelete}>
              {t("modelPricing.delete.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Page>
  );
}
