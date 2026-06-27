export class AppError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 400,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export class InvalidApiKeyError extends AppError {
  constructor(toolId: string) {
    super(`Invalid API key for ${toolId}`, "invalid_key", 401);
  }
}

export class RateLimitError extends AppError {
  constructor() {
    super("Daily prompt limit reached (100/day)", "rate_limit", 429);
  }
}

export class NoOwnedToolError extends AppError {
  constructor(intent: string) {
    super(
      `No connected AI tool can handle "${intent}" intent. Connect a subscription first.`,
      "no_owned_tool",
      400,
    );
  }
}

export class UnauthorizedError extends AppError {
  constructor() {
    super("Unauthorized", "unauthorized", 401);
  }
}
