import React from "react";
import { CatalogError } from "../Simple";

/**
 * Stub created by W2-06 NAT-SHELL; W2-41 N-ME replaces it (A-loaderror, A-skeleton while `message` is null).
 * Until then it shows the existing catalog error so the shell never renders a blank error screen.
 */
export function LoadError({ message, onRetry }: { message: string | null; onRetry: () => void }) {
  return <CatalogError message={message} onRetry={onRetry} />;
}
