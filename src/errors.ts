/** Every error of this library. */
export class ShiplicoError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

/** The API did not answer. For a call that writes, the API may have done the work. */
export class APIConnectionError extends ShiplicoError {}

/** The message does not come from Shiplico, or it is too old. */
export class SignatureVerificationError extends ShiplicoError {}

/** A field that the API refuses. */
export interface Violation {
  propertyPath: string;
  message: string;
}

/** The API refused the call. */
export class APIError extends ShiplicoError {
  constructor(
    message: string,
    readonly status: number,
    /** The fields to correct. */
    readonly violations: Violation[] = [],
    /** The seconds to wait before the next call. */
    readonly retryAfter?: number,
  ) {
    super(message);
  }

  /** @internal */
  static from(status: number, body: string, retryAfter?: number): APIError {
    const error = parse(body);
    const violations = (error.violations ?? []).map(({ propertyPath, message }) => ({
      propertyPath,
      message,
    }));

    return new (errors[status] ?? APIError)(
      error.detail ?? `The API answered with the status ${status}.`,
      status,
      violations,
      retryAfter,
    );
  }
}

/** A field is unknown, too long or badly written. See the violations. */
export class InvalidRequestError extends APIError {}

/** The key is missing, unknown or revoked. */
export class AuthenticationError extends APIError {}

/** The plan of the shop does not include the API. */
export class PermissionError extends APIError {}

/** The shop has no such order, parcel or address. */
export class NotFoundError extends APIError {}

/** The order is in a batch, has a label or is excluded, or the shop has too many webhook addresses. */
export class ConflictError extends APIError {}

/** The shop made too many calls. Wait for the number of seconds given by `retryAfter`. */
export class RateLimitError extends APIError {}

const errors: Record<number, typeof APIError> = {
  400: InvalidRequestError,
  401: AuthenticationError,
  403: PermissionError,
  404: NotFoundError,
  406: InvalidRequestError,
  409: ConflictError,
  415: InvalidRequestError,
  422: InvalidRequestError,
  429: RateLimitError,
};

/** The answer to a wrong key is a text, and a proxy answers with HTML. */
function parse(body: string): { detail?: string; violations?: Violation[] } {
  try {
    return JSON.parse(body) ?? {};
  } catch {
    return {};
  }
}
