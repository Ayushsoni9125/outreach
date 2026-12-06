import {
  AiProviderError,
  type AiCompletionRequest,
  type AiCompletionResult,
  type AiProvider,
} from "./ai.types";

export class CloudflareGatewayProvider implements AiProvider {
  readonly name = "cloudflare" as const;
  readonly model = "@cf/meta/llama-3.2-3b-instruct";

  constructor(
    private readonly gatewayUrl: string,
    private readonly gatewaySecret: string
  ) {}

  async complete(request: AiCompletionRequest): Promise<AiCompletionResult> {
    const timeoutMs = request.timeoutMs ?? 30000;

    let response: Response;
    try {
      response = await fetch(this.gatewayUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.gatewaySecret}`,
        },
        body: JSON.stringify({
          system: request.system,
          prompt: request.prompt,
          max_tokens: request.maxTokens ?? 1200,
          temperature: request.temperature ?? 0.2,
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      if (err instanceof Error && err.name === "TimeoutError") {
        throw new AiProviderError(
          "Cloudflare Workers AI gateway timed out.",
          this.name,
          "TIMEOUT"
        );
      }
      throw new AiProviderError(
        "Unable to reach Cloudflare Workers AI gateway.",
        this.name,
        "UNAVAILABLE"
      );
    }

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new AiProviderError(
        `Cloudflare AI gateway returned HTTP ${response.status}: ${errText.slice(0, 180)}`,
        this.name,
        "UNAVAILABLE"
      );
    }

    const payload = (await response.json().catch(() => null)) as {
      success?: boolean;
      text?: unknown;
      result?: { response?: unknown };
      error?: string;
    } | null;

    const rawText = payload?.text ?? payload?.result?.response;
    const text =
      typeof rawText === "string"
        ? rawText
        : rawText && typeof rawText === "object"
          ? JSON.stringify(rawText)
          : null;

    if (!payload || payload.success === false || !text) {
      throw new AiProviderError(
        payload?.error || "Cloudflare AI gateway returned an invalid response.",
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
