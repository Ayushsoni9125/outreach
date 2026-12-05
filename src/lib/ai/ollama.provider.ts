import {
  AiProviderError,
  type AiCompletionRequest,
  type AiCompletionResult,
  type AiProvider,
} from "./ai.types";

export class OllamaProvider implements AiProvider {
  readonly name = "ollama" as const;

  constructor(
    private readonly baseUrl: string,
    readonly model: string
  ) {}

  async complete(request: AiCompletionRequest): Promise<AiCompletionResult> {
    const timeoutMs = request.timeoutMs ?? 45000;
    const url = `${this.baseUrl.replace(/\/+$/, "")}/api/chat`;

    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: this.model,
          stream: false,
          ...(request.jsonMode ? { format: "json" } : {}),
          messages: [
            { role: "system", content: request.system },
            { role: "user", content: request.prompt },
          ],
          options: {
            temperature: request.temperature ?? 0.2,
            num_predict: request.maxTokens ?? 1200,
          },
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      if (err instanceof Error && err.name === "TimeoutError") {
        throw new AiProviderError(
          "Local Ollama model timed out while processing the request.",
          this.name,
          "TIMEOUT"
        );
      }
      throw new AiProviderError(
        `Ollama server is unavailable at ${this.baseUrl}. Ensure Ollama is running locally.`,
        this.name,
        "UNAVAILABLE"
      );
    }

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      throw new AiProviderError(
        `Ollama returned HTTP ${response.status}: ${errorText.slice(0, 180)}`,
        this.name,
        "UNAVAILABLE"
      );
    }

    const payload = (await response.json().catch(() => null)) as {
      message?: { content?: string };
      response?: string;
    } | null;

    const text = payload?.message?.content ?? payload?.response;
    if (!text || typeof text !== "string") {
      throw new AiProviderError(
        "Ollama returned an empty or malformed response.",
        this.name,
        "INVALID_RESPONSE"
      );
    }

    return {
      text: text.trim(),
      provider: this.name,
      model: this.model,
    };
  }
}
