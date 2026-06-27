import type { ToolId } from "../types/index.js";
import { isLocalDeviceTool } from "./registry.js";

export interface ProviderSetupStep {
  title: string;
  body: string;
}

export interface ProviderSetup {
  toolId: ToolId;
  headline: string;
  lead: string;
  steps: ProviderSetupStep[];
  consoleUrl: string;
  consoleLabel: string;
  consoleHint: string;
  keyLabel: string;
  keyPlaceholder: string;
  connectLabel: string;
  proBadge?: string;
}

export const PROVIDER_SETUP: Record<Exclude<ToolId, "local_llama">, ProviderSetup> = {
  anthropic: {
    toolId: "anthropic",
    headline: "Use Claude with PromptOS",
    lead: "Connect your Anthropic API key once, then start chatting immediately.",
    proBadge: "Have Claude Pro?",
    steps: [
      {
        title: "Connect Claude",
        body: "If you have Claude Pro, PromptOS routes your prompts through Claude using your Anthropic API key.",
      },
      {
        title: "Get your API key",
        body: "Sign in to the Anthropic Console with the same email as your Claude account. New accounts get free credits to start.",
      },
      {
        title: "Paste & go",
        body: "Copy your API key (starts with sk-ant-api...) and paste it below. We store it encrypted on our server.",
      },
    ],
    consoleUrl: "https://console.anthropic.com/settings/keys",
    consoleLabel: "Open Anthropic Console",
    consoleHint: "Sign in with your Claude account email",
    keyLabel: "Anthropic API key",
    keyPlaceholder: "sk-ant-api03-...",
    connectLabel: "Connect Claude & start",
  },
  openai: {
    toolId: "openai",
    headline: "Use ChatGPT with PromptOS",
    lead: "Connect your OpenAI API key to route prompts through GPT-4o and other models you have access to.",
    proBadge: "Have ChatGPT Plus?",
    steps: [
      {
        title: "Connect OpenAI",
        body: "PromptOS uses your OpenAI API key to call models like GPT-4o. Billing goes through your OpenAI account.",
      },
      {
        title: "Get your API key",
        body: "Open the OpenAI Platform, sign in with the same account as ChatGPT, and create a new secret key.",
      },
      {
        title: "Paste & go",
        body: "Copy your key (starts with sk-...) and paste it below. Keys are encrypted server-side with AES-256-GCM.",
      },
    ],
    consoleUrl: "https://platform.openai.com/api-keys",
    consoleLabel: "Open OpenAI Platform",
    consoleHint: "Use the same account as your ChatGPT subscription",
    keyLabel: "OpenAI API key",
    keyPlaceholder: "sk-...",
    connectLabel: "Connect OpenAI & start",
  },
  gemini: {
    toolId: "gemini",
    headline: "Use Gemini with PromptOS",
    lead: "Connect a Google AI Studio API key for fast Gemini models and image generation.",
    steps: [
      {
        title: "Connect Gemini",
        body: "PromptOS routes vision, chat, and image tasks to Gemini when it is the best match among your connected tools.",
      },
      {
        title: "Get your API key",
        body: "Sign in to Google AI Studio with your Google account and create an API key for Gemini.",
      },
      {
        title: "Paste & go",
        body: "Copy your Gemini API key and paste it below. We never expose decrypted keys to this device.",
      },
    ],
    consoleUrl: "https://aistudio.google.com/app/apikey",
    consoleLabel: "Open Google AI Studio",
    consoleHint: "Sign in with your Google account",
    keyLabel: "Gemini API key",
    keyPlaceholder: "AIza...",
    connectLabel: "Connect Gemini & start",
  },
  perplexity: {
    toolId: "perplexity",
    headline: "Use Perplexity with PromptOS",
    lead: "Connect Perplexity for research and web-aware answers routed through Sonar models.",
    steps: [
      {
        title: "Connect Perplexity",
        body: "When PromptOS detects a research or current-events task, it can route to your connected Perplexity API key.",
      },
      {
        title: "Get your API key",
        body: "Sign in to Perplexity settings and generate an API key from the API section.",
      },
      {
        title: "Paste & go",
        body: "Paste your Perplexity API key below. Keys are stored encrypted on the server only.",
      },
    ],
    consoleUrl: "https://www.perplexity.ai/settings/api",
    consoleLabel: "Open Perplexity API settings",
    consoleHint: "Requires a Perplexity account with API access",
    keyLabel: "Perplexity API key",
    keyPlaceholder: "pplx-...",
    connectLabel: "Connect Perplexity & start",
  },
  groq: {
    toolId: "groq",
    headline: "Use Groq with PromptOS",
    lead: "Connect Groq for ultra-fast inference on Llama and Mixtral models.",
    steps: [
      {
        title: "Connect Groq",
        body: "Groq is ideal for fast, low-cost chat when PromptOS selects a speed-optimized route.",
      },
      {
        title: "Get your API key",
        body: "Create a free GroqCloud account and generate an API key from the console.",
      },
      {
        title: "Paste & go",
        body: "Copy your Groq API key (starts with gsk_...) and paste it below.",
      },
    ],
    consoleUrl: "https://console.groq.com/keys",
    consoleLabel: "Open Groq Console",
    consoleHint: "Free tier available for new accounts",
    keyLabel: "Groq API key",
    keyPlaceholder: "gsk_...",
    connectLabel: "Connect Groq & start",
  },
  mistral: {
    toolId: "mistral",
    headline: "Use Mistral with PromptOS",
    lead: "Connect Mistral AI for coding and reasoning tasks via Mistral Large and Small.",
    steps: [
      {
        title: "Connect Mistral",
        body: "PromptOS can route coding and reasoning prompts to Mistral when it is connected and the best fit.",
      },
      {
        title: "Get your API key",
        body: "Sign in to Mistral AI La Plateforme and create an API key under your workspace.",
      },
      {
        title: "Paste & go",
        body: "Paste your Mistral API key below. We validate it before saving.",
      },
    ],
    consoleUrl: "https://console.mistral.ai/api-keys/",
    consoleLabel: "Open Mistral Console",
    consoleHint: "Create a workspace if you are new to Mistral AI",
    keyLabel: "Mistral API key",
    keyPlaceholder: "...",
    connectLabel: "Connect Mistral & start",
  },
  xai: {
    toolId: "xai",
    headline: "Use Grok with PromptOS",
    lead: "Connect xAI to route prompts through Grok models from your xAI API account.",
    steps: [
      {
        title: "Connect Grok",
        body: "PromptOS routes to Grok when it matches your task and xAI is among your connected providers.",
      },
      {
        title: "Get your API key",
        body: "Sign in to the xAI console and create an API key for programmatic access.",
      },
      {
        title: "Paste & go",
        body: "Copy your xAI API key and paste it below. Stored encrypted server-side.",
      },
    ],
    consoleUrl: "https://console.x.ai/",
    consoleLabel: "Open xAI Console",
    consoleHint: "Requires an xAI developer account",
    keyLabel: "xAI API key",
    keyPlaceholder: "xai-...",
    connectLabel: "Connect Grok & start",
  },
};

export const CLOUD_TOOL_IDS = Object.keys(PROVIDER_SETUP) as Exclude<ToolId, "local_llama">[];

export function isCloudToolId(toolId: string): toolId is Exclude<ToolId, "local_llama"> {
  return toolId in PROVIDER_SETUP;
}

export function getProviderSetup(toolId: ToolId): ProviderSetup | null {
  if (isLocalDeviceTool(toolId)) return null;
  return PROVIDER_SETUP[toolId as Exclude<ToolId, "local_llama">] ?? null;
}
