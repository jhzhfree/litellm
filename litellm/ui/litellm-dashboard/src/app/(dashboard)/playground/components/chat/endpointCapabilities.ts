import type { ParseKeys } from "i18next";
import { EndpointType } from "@/components/chat_ui/mode_endpoint_mapping";
import { modelPrompts } from "@/i18n/untranslated/modelText";
import { AUDIO_ACCEPT, CHAT_ATTACHMENT_ACCEPT, IMAGE_EDIT_ACCEPT } from "../chat_ui/uploadValidation";

export type AttachKind = "chat" | "images" | "audio";

export type Capabilities = Readonly<{
  target: "model" | "agent" | "mcpTool";
  mcp: boolean;
  vectorStores: boolean;
  guardrails: boolean;
  policies: boolean;
  attach: AttachKind | null;
  codeInterpreter: boolean;
  stream: boolean;
  simulateFallback: boolean;
  sampling: boolean;
  sessions: boolean;
  voice: boolean;
  customHeaders: boolean;
  textRequired: boolean;
  placeholder: ParseKeys;
}>;

const BASE: Capabilities = {
  target: "model",
  mcp: false,
  vectorStores: false,
  guardrails: false,
  policies: false,
  attach: null,
  codeInterpreter: false,
  stream: false,
  simulateFallback: false,
  sampling: false,
  sessions: false,
  voice: false,
  customHeaders: true,
  textRequired: true,
  placeholder: "playground.chat.endpointCapabilities.placeholders.default",
};

const TEXT_CHAT: Partial<Capabilities> = {
  mcp: true,
  vectorStores: true,
  guardrails: true,
  policies: true,
  stream: true,
};

const CAPABILITIES: Readonly<Record<EndpointType, Capabilities>> = {
  [EndpointType.CHAT]: { ...BASE, ...TEXT_CHAT, attach: "chat", simulateFallback: true, sampling: true },
  [EndpointType.RESPONSES]: { ...BASE, ...TEXT_CHAT, attach: "chat", codeInterpreter: true, sessions: true },
  [EndpointType.ANTHROPIC_MESSAGES]: { ...BASE, ...TEXT_CHAT },
  [EndpointType.IMAGE]: { ...BASE, placeholder: "playground.chat.endpointCapabilities.placeholders.image" },
  [EndpointType.VIDEO]: { ...BASE, placeholder: "playground.chat.endpointCapabilities.placeholders.video" },
  [EndpointType.IMAGE_EDITS]: {
    ...BASE,
    attach: "images",
    placeholder: "playground.chat.endpointCapabilities.placeholders.imageEdits",
  },
  [EndpointType.EMBEDDINGS]: { ...BASE, placeholder: "playground.chat.endpointCapabilities.placeholders.embeddings" },
  [EndpointType.SPEECH]: {
    ...BASE,
    voice: true,
    placeholder: "playground.chat.endpointCapabilities.placeholders.speech",
  },
  [EndpointType.TRANSCRIPTION]: {
    ...BASE,
    attach: "audio",
    textRequired: false,
    placeholder: "playground.chat.endpointCapabilities.placeholders.transcription",
  },
  [EndpointType.A2A_AGENTS]: {
    ...BASE,
    target: "agent",
    guardrails: true,
    placeholder: "playground.chat.endpointCapabilities.placeholders.agent",
  },
  [EndpointType.MCP]: { ...BASE, target: "mcpTool", guardrails: true, textRequired: false },
  [EndpointType.REALTIME]: { ...BASE, guardrails: true, customHeaders: false },
  [EndpointType.INTERACTIONS]: { ...BASE },
};

export const capabilitiesFor = (endpoint: EndpointType): Capabilities => CAPABILITIES[endpoint];

export const ACCEPT_FOR: Readonly<Record<AttachKind, string>> = {
  chat: CHAT_ATTACHMENT_ACCEPT,
  images: IMAGE_EDIT_ACCEPT,
  audio: AUDIO_ACCEPT,
};

export const ATTACH_LABEL: Readonly<Record<AttachKind, ParseKeys>> = {
  chat: "playground.chat.endpointCapabilities.attach.chat",
  images: "playground.chat.endpointCapabilities.attach.images",
  audio: "playground.chat.endpointCapabilities.attach.audio",
};

export type Suggestion = Readonly<{
  prompt: string;
  labelKey: ParseKeys;
}>;

const CHAT_SUGGESTIONS: readonly Suggestion[] = [
  { prompt: modelPrompts.chat[0], labelKey: "playground.chat.endpointCapabilities.suggestions.poem" },
  { prompt: modelPrompts.chat[1], labelKey: "playground.chat.endpointCapabilities.suggestions.quantum" },
  { prompt: modelPrompts.chat[2], labelKey: "playground.chat.endpointCapabilities.suggestions.email" },
];

const AGENT_SUGGESTIONS: readonly Suggestion[] = [
  { prompt: modelPrompts.agent[0], labelKey: "playground.chat.endpointCapabilities.suggestions.agentHelp" },
  { prompt: modelPrompts.agent[1], labelKey: "playground.chat.endpointCapabilities.suggestions.agentAbout" },
  { prompt: modelPrompts.agent[2], labelKey: "playground.chat.endpointCapabilities.suggestions.agentTasks" },
];

export const SUGGESTIONS: Readonly<Partial<Record<EndpointType, readonly Suggestion[]>>> = {
  [EndpointType.CHAT]: CHAT_SUGGESTIONS,
  [EndpointType.RESPONSES]: CHAT_SUGGESTIONS,
  [EndpointType.ANTHROPIC_MESSAGES]: CHAT_SUGGESTIONS,
  [EndpointType.A2A_AGENTS]: AGENT_SUGGESTIONS,
};

export const CODE_INTERPRETER_SUGGESTIONS: readonly Suggestion[] = [
  {
    prompt: modelPrompts.codeInterpreter[0],
    labelKey: "playground.chat.endpointCapabilities.codeInterpreterSuggestions.salesChart",
  },
  {
    prompt: modelPrompts.codeInterpreter[1],
    labelKey: "playground.chat.endpointCapabilities.codeInterpreterSuggestions.providersChart",
  },
  {
    prompt: modelPrompts.codeInterpreter[2],
    labelKey: "playground.chat.endpointCapabilities.codeInterpreterSuggestions.pricingChart",
  },
];
