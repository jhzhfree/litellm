import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Save } from "lucide-react";
import { createGuardrailCall } from "@/components/networking";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { UiLoadingSpinner } from "@/components/ui/ui-loading-spinner";
import { toast } from "@/lib/toast";
import { LOCAL_GUARDRAIL_TEMPLATES, LOCAL_GUARDRAIL_TEMPLATE_ITEMS, type LocalGuardrailTemplate, type LocalTemplateId } from "./catalog";
import { buildLocalTemplatePayload, localTemplateToFormValues, type LocalTemplateFormValues } from "./mapper";

interface LocalTemplateModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
  accessToken: string | null;
}

const findTemplate = (id: string): LocalGuardrailTemplate =>
  LOCAL_GUARDRAIL_TEMPLATES.find((template) => template.id === id) ?? LOCAL_GUARDRAIL_TEMPLATES[0];

const LocalTemplateModal: React.FC<LocalTemplateModalProps> = ({ visible, onClose, onSuccess, accessToken }) => {
  const { t } = useTranslation();
  const [selectedId, setSelectedId] = useState<LocalTemplateId>(LOCAL_GUARDRAIL_TEMPLATES[0].id);
  const [values, setValues] = useState<LocalTemplateFormValues>(() =>
    localTemplateToFormValues(LOCAL_GUARDRAIL_TEMPLATES[0]),
  );
  const [isSaving, setIsSaving] = useState(false);
  const template = useMemo(() => findTemplate(selectedId), [selectedId]);
  const templateItems = useMemo(
    () => LOCAL_GUARDRAIL_TEMPLATE_ITEMS.map(({ value, labelKey }) => ({ value, label: t(labelKey) })),
    [t],
  );

  const applyTemplate = (id: string) => {
    const nextTemplate = findTemplate(id);
    setSelectedId(nextTemplate.id);
    setValues(localTemplateToFormValues(nextTemplate));
  };

  const setParamValue = (key: string, value: string | boolean) => {
    setValues((current) => ({ ...current, params: { ...current.params, [key]: value } }));
  };

  const handleSave = async () => {
    if (!accessToken) {
      toast.fromError(t("guardrails.localTemplates.toast.noAccessToken"));
      return;
    }
    if (!values.guardrailName.trim()) {
      toast.fromError(t("guardrails.localTemplates.toast.nameRequired"));
      return;
    }

    setIsSaving(true);
    try {
      await createGuardrailCall(accessToken, buildLocalTemplatePayload(values));
      toast.success(t("guardrails.localTemplates.toast.created"));
      onSuccess();
      onClose();
    } catch (error) {
      console.error("Failed to create guardrail from template:", error);
      toast.fromError(
        t("guardrails.localTemplates.toast.createFailed", {
          error: error instanceof Error ? error.message : String(error),
        }),
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={visible} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("guardrails.localTemplates.title")}</DialogTitle>
          <DialogDescription>{t("guardrails.localTemplates.description")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="local-template-id">{t("guardrails.localTemplates.fields.template")}</Label>
            <Select items={templateItems} value={selectedId} onValueChange={(value) => value && applyTemplate(value)}>
              <SelectTrigger id="local-template-id">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {templateItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">{t(template.descriptionKey)}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="local-template-name">{t("guardrails.localTemplates.fields.guardrailName")}</Label>
              <Input
                id="local-template-name"
                value={values.guardrailName}
                onChange={(event) => setValues((current) => ({ ...current, guardrailName: event.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="local-template-mode">{t("guardrails.localTemplates.fields.mode")}</Label>
              <Select
                value={values.mode}
                onValueChange={(mode) => mode && setValues((current) => ({ ...current, mode }))}
              >
                <SelectTrigger id="local-template-mode">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pre_call">{t("guardrails.customCode.modes.preCall")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="local-template-class">{t("guardrails.localTemplates.fields.guardrailClass")}</Label>
            <Input id="local-template-class" value={values.guardrailClass} readOnly />
          </div>

          <div className="flex items-center justify-between rounded-md border border-border p-3">
            <Label htmlFor="local-template-default-on">{t("guardrails.localTemplates.fields.defaultOn")}</Label>
            <Switch
              id="local-template-default-on"
              checked={values.defaultOn}
              onCheckedChange={(defaultOn) => setValues((current) => ({ ...current, defaultOn }))}
            />
          </div>

          <div className="space-y-3">
            {template.fields.map((field) =>
              field.type === "boolean" ? (
                <div className="flex items-center justify-between rounded-md border border-border p-3" key={field.key}>
                  <Label htmlFor={`local-template-${field.key}`}>{t(field.labelKey)}</Label>
                  <Switch
                    id={`local-template-${field.key}`}
                    checked={values.params[field.key] === true}
                    onCheckedChange={(checked) => setParamValue(field.key, checked)}
                  />
                </div>
              ) : (
                <div className="space-y-2" key={field.key}>
                  <Label htmlFor={`local-template-${field.key}`}>{t(field.labelKey)}</Label>
                  <Input
                    id={`local-template-${field.key}`}
                    value={String(values.params[field.key] ?? "")}
                    onChange={(event) => setParamValue(field.key, event.target.value)}
                  />
                </div>
              ),
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
          <Button variant="secondary" onClick={onClose}>
            {t("guardrails.localTemplates.buttons.cancel")}
          </Button>
          <Button
            onClick={() => void handleSave()}
            disabled={isSaving || !accessToken || !values.guardrailName.trim()}
            aria-busy={isSaving}
          >
            {isSaving ? <UiLoadingSpinner className="size-4" /> : <Save />}
            {t("guardrails.localTemplates.buttons.save")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default LocalTemplateModal;
