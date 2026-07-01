"use client";

import { TopNav } from "@/components/layout/TopNav";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/Badge";
import { Spinner } from "@/components/ui/Spinner";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";

interface ProvidersResponse {
  current: string;
  available: string[];
}

const PROVIDER_LABELS: Record<string, string> = {
  groq:   "Groq",
  gemini: "Gemini",
  openai: "OpenAI",
};

export default function SettingsPage() {
  const { data, isLoading, error } = useQuery<ProvidersResponse>({
    queryKey: ["llm-providers"],
    queryFn:  () => api.get("/llm/providers"),
    retry:    1,
  });

  return (
    <div className="flex flex-col h-screen">
      <TopNav />
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-lg px-6 py-10 space-y-6">
          <div>
            <h1 className="text-lg font-semibold">Settings</h1>
            <p className="text-xs text-muted-foreground mt-1">
              Configure the LLM provider and inspect connection status.
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>LLM Providers</CardTitle>
              <CardDescription>
                Providers are loaded from environment variables. Set the appropriate API keys to enable them.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex justify-center py-6">
                  <Spinner size="md" />
                </div>
              ) : error ? (
                <p className="text-xs text-destructive">
                  Could not reach the backend. Make sure the server is running.
                </p>
              ) : (
                <div className="space-y-2">
                  {["groq", "gemini", "openai"].map((provider) => {
                    const isAvailable = data?.available.includes(provider);
                    const isCurrent   = data?.current === provider;
                    return (
                      <div
                        key={provider}
                        className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5"
                      >
                        <span className="text-sm font-medium">
                          {PROVIDER_LABELS[provider] ?? provider}
                        </span>
                        <div className="flex items-center gap-2">
                          {isCurrent && (
                            <Badge variant="primary" dot>Active</Badge>
                          )}
                          <Badge variant={isAvailable ? "success" : "gray"}>
                            {isAvailable ? "Available" : "Not configured"}
                          </Badge>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Environment</CardTitle>
              <CardDescription>
                API keys are read from the backend <code className="text-[11px] bg-muted px-1 py-0.5 rounded">.env</code> file and are never exposed to the browser.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-1.5 text-xs text-muted-foreground">
                <p><code className="text-foreground/70">GROQ_API_KEY</code> — enables Groq / LLaMA 3</p>
                <p><code className="text-foreground/70">GEMINI_API_KEY</code> — enables Gemini 1.5 Flash</p>
                <p><code className="text-foreground/70">OPENAI_API_KEY</code> — enables GPT-4o Mini</p>
                <p><code className="text-foreground/70">LLM_PROVIDER</code> — preferred provider (default: groq)</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
