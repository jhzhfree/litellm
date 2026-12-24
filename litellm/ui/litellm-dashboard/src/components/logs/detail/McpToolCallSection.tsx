import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { copyToClipboard } from "@/utils/dataUtils";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronRight, Copy } from "lucide-react";
import { useState } from "react";
import type { LogEntry } from "../types";
import { JsonViewer } from "./JsonViewer";
import { formatData } from "./utils";

type McpCallResult = {
  text?: string;
  data: unknown;
  isError: boolean;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
};

const getToolName = (request: unknown, logEntry: LogEntry): string | undefined => {
  if (isRecord(request) && typeof request.name === "string" && request.name !== "") {
    return request.name;
  }
  if (logEntry.mcp_namespaced_tool_name) {
    return logEntry.mcp_namespaced_tool_name;
  }
  const model = logEntry.model?.replace(/^MCP:\s*/, "");
  return model || undefined;
};

const getToolArguments = (request: unknown): unknown => (isRecord(request) ? request.arguments : undefined);

const getToolResult = (response: unknown): McpCallResult => {
  if (!isRecord(response)) {
    return { data: response, isError: false };
  }

  const isError = response.isError === true || response.is_error === true;
  const content = response.content;
  if (!Array.isArray(content)) {
    return { data: response, isError };
  }

  const textParts = content
    .filter((block): block is Record<string, unknown> & { text: string } =>
      isRecord(block) && typeof block.text === "string",
    )
    .map((block) => block.text);
  const text = textParts.join("\n");
  const otherBlocks = content.filter((block) => !(isRecord(block) && typeof block.text === "string"));
  const structuredContent = response.structuredContent ?? response.structured_content;
  const data = {
    ...(text !== "" ? { text: parseJson(text) ?? text } : {}),
    ...(otherBlocks.length > 0 ? { content: otherBlocks } : {}),
    ...(structuredContent !== undefined ? { structuredContent } : {}),
  };

  return { text: text !== "" ? text : undefined, data, isError };
};

interface McpToolCallSectionProps {
  logEntry: LogEntry;
}

export function McpToolCallSection({ logEntry }: McpToolCallSectionProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(true);
  const [viewMode, setViewMode] = useState<"parsed" | "raw">("parsed");

  const rawRequest = formatData(logEntry.proxy_server_request || logEntry.messages);
  const rawResponse = formatData(logEntry.response);
  const toolName = getToolName(rawRequest, logEntry);
  const argumentsData = getToolArguments(rawRequest);
  const result = getToolResult(rawResponse);

  const argumentsJson = JSON.stringify(argumentsData ?? {}, null, 2);
  const resultCopyText = result.text ?? JSON.stringify(result.data, null, 2);

  return (
    <div className="bg-card rounded-lg shadow-sm w-full max-w-full overflow-hidden mb-6">
      <Collapsible open={open} onOpenChange={setOpen}>
        <Tabs value={viewMode} onValueChange={(value) => setViewMode(value as "parsed" | "raw")}>
          <div className="flex w-full items-center justify-between gap-3 px-4 py-3">
            <CollapsibleTrigger className="flex flex-1 items-center gap-3 text-left">
              {open ? (
                <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
              ) : (
                <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
              )}
              <h3 className="m-0 text-lg font-medium text-foreground">{t("logs.detail.mcpToolCall.title")}</h3>
              {toolName && <span className="text-sm text-muted-foreground">{toolName}</span>}
            </CollapsibleTrigger>
            <TabsList>
              <TabsTrigger value="parsed">{t("logs.detail.mcpToolCall.parsed")}</TabsTrigger>
              <TabsTrigger value="raw">{t("logs.detail.mcpToolCall.raw")}</TabsTrigger>
            </TabsList>
          </div>
          <CollapsibleContent>
            <TabsContent value="parsed" className="mt-0 px-4 pb-4">
              <div className="mb-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground">{t("logs.detail.mcpToolCall.arguments")}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void copyToClipboard(argumentsJson, t("logs.detail.content.copied"))}
                  >
                    <Copy className="mr-1 size-3.5" />
                    {t("logs.detail.mcpToolCall.copy")}
                  </Button>
                </div>
                {argumentsData === undefined ? (
                  <div className="text-sm text-muted-foreground italic">{t("logs.detail.mcpToolCall.noArguments")}</div>
                ) : (
                  <JsonViewer data={argumentsData} mode="formatted" />
                )}
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground">{t("logs.detail.mcpToolCall.result")}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void copyToClipboard(resultCopyText, t("logs.detail.content.copied"))}
                  >
                    <Copy className="mr-1 size-3.5" />
                    {t("logs.detail.mcpToolCall.copy")}
                  </Button>
                </div>
                {result.isError && (
                  <div className="mb-2 text-sm text-destructive">{t("logs.detail.mcpToolCall.toolError")}</div>
                )}
                {result.data === undefined ? (
                  <div className="text-sm text-muted-foreground italic">{t("logs.detail.mcpToolCall.noResult")}</div>
                ) : (
                  <JsonViewer data={result.data} mode="formatted" />
                )}
              </div>
            </TabsContent>
            <TabsContent value="raw" className="mt-0 px-4 pb-4">
              <div className="mb-4">
                <div className="mb-2 text-sm font-medium text-foreground">{t("logs.detail.requestResponse.request")}</div>
                <JsonViewer data={rawRequest} mode="formatted" />
              </div>
              <div>
                <div className="mb-2 text-sm font-medium text-foreground">{t("logs.detail.requestResponse.response")}</div>
                <JsonViewer data={rawResponse} mode="formatted" />
              </div>
            </TabsContent>
          </CollapsibleContent>
        </Tabs>
      </Collapsible>
    </div>
  );
}
