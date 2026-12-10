export type WebToastType = 'success' | 'error' | 'info';

export interface WebToastItem {
  id: string;
  type: WebToastType;
  title: string;
  reason?: string;
}

type ToastListener = (toast: WebToastItem) => void;

const listeners = new Set<ToastListener>();

export function showWebToast(type: WebToastType, title: string, reason?: string) {
  const item: WebToastItem = {
    id: `wt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    title,
    reason,
  };
  listeners.forEach((fn) => fn(item));
}

export function subscribeWebToast(listener: ToastListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
