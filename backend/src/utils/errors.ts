/**
 * Error codes from openapi.yaml `components/schemas/Error`. Clients branch on `code`, never on `message`.
 */
export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "TOKEN_EXPIRED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "DUPLICATE_IDENTIFIER"
  | "ACCOUNT_SUSPENDED"
  | "PASSWORD_CHANGE_REQUIRED"
  | "NOT_ELIGIBLE"
  | "REQUEST_CLOSED"
  | "REQUEST_NOT_COMPLETED"
  | "INVALID_STATE"
  | "RESPONSE_EXPIRED"
  | "RESERVATION_EXPIRED"
  | "DUPLICATE_RESPONSE"
  | "FILE_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "AI_UNAVAILABLE"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export interface ErrorDetail {
  field: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: ErrorDetail[],
  ) {
    super(message);
  }

  static badRequest(message = "Check the highlighted fields.", details?: ErrorDetail[]) {
    return new ApiError(400, "VALIDATION_ERROR", message, details);
  }
  static unauthorized(message = "Sign in to continue.") {
    return new ApiError(401, "UNAUTHORIZED", message);
  }
  static tokenExpired() {
    return new ApiError(401, "TOKEN_EXPIRED", "Your session expired.");
  }
  static forbidden(message = "This action is not available for your role.") {
    return new ApiError(403, "FORBIDDEN", message);
  }
  static notFound(message = "Not found.") {
    return new ApiError(404, "NOT_FOUND", message);
  }
  static conflict(code: ErrorCode, message: string, details?: ErrorDetail[]) {
    return new ApiError(409, code, message, details);
  }
}
