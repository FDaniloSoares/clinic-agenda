import {
  createSafeActionClient,
  DEFAULT_SERVER_ERROR_MESSAGE,
} from "next-safe-action";

/** Error whose message is safe to show to the user. */
export class ActionError extends Error {}

export const actionClient = createSafeActionClient({
  handleServerError: (error) => {
    if (error instanceof ActionError) {
      return error.message;
    }
    console.error("Action error:", error);
    return DEFAULT_SERVER_ERROR_MESSAGE;
  },
});
