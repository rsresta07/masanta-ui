export const CONFIRM_EVENT = "ask-confirm";

export interface ConfirmRequest {
  title: string;
  detail?: string;
  /** The word on the button that goes ahead. */
  action?: string;
  resolve: (yes: boolean) => void;
}

/** Asks before something that cannot be undone, in a sheet instead of the browser's own box. */
export function askConfirm(title: string, options: { detail?: string; action?: string } = {}): Promise<boolean> {
  return new Promise((resolve) => {
    window.dispatchEvent(new CustomEvent<ConfirmRequest>(CONFIRM_EVENT, { detail: { title, ...options, resolve } }));
  });
}
