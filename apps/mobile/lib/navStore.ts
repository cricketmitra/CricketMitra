export type MobileRoute =
  | 'index'
  | 'tournaments'
  | 'live'
  | 'rankings'
  | 'profile'
  | 'scorer'
  | 'players';

type Listener = (route: MobileRoute) => void;

class NavStore {
  private current: MobileRoute = 'index';
  private listeners: Listener[] = [];

  public navigate(path: string) {
    const clean = (path.replace(/^\//, '') || 'index') as MobileRoute;
    this.current = clean;
    this.listeners.forEach((l) => l(clean));
  }

  public getCurrent(): MobileRoute {
    return this.current;
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }
}

export const navStore = new NavStore();
