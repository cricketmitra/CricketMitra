export type MobileToastType = 'success' | 'error' | 'info';

export interface MobileToastMessage {
  id: string;
  type: MobileToastType;
  title: string;
  reason?: string;
}

type Listener = (toast: MobileToastMessage | null) => void;

class ToastStore {
  private listeners = new Set<Listener>();
  private timer: ReturnType<typeof setTimeout> | null = null;

  public show(type: MobileToastType, title: string, reason?: string) {
    if (this.timer) clearTimeout(this.timer);
    const msg: MobileToastMessage = {
      id: `mt-${Date.now()}`,
      type,
      title,
      reason,
    };
    this.listeners.forEach((fn) => fn(msg));
    this.timer = setTimeout(() => {
      this.listeners.forEach((fn) => fn(null));
    }, 4200);
  }

  public dismiss() {
    if (this.timer) clearTimeout(this.timer);
    this.listeners.forEach((fn) => fn(null));
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const mobileToast = new ToastStore();
