export type MobileRoute =
  | 'index'
  | 'tournaments'
  | 'live'
  | 'rankings'
  | 'profile'
  | 'scorer'
  | 'players'
  | 'cms_dashboard'
  | 'cms_tournaments'
  | 'cms_teams'
  | 'cms_players'
  | 'cms_matches'
  | 'cms_registrations'
  | 'cms_accounts'
  | 'cms_settings'
  | 'cms_branding'
  | 'cms_database'
  | 'cms_audit'
  | 'edit_profile';

export type ProfileAction =
  | 'sign_in'
  | 'edit_profile'
  | 'captain_dashboard'
  | 'captain_team'
  | 'scorer_dashboard'
  | 'host_dashboard'
  | 'host_create_scorer'
  | 'host_schedule_match'
  | 'host_registrations'
  | 'admin_dashboard'
  | 'admin_registrations'
  | 'admin_tournaments'
  | 'admin_matches'
  | 'admin_teams'
  | 'admin_players'
  | 'admin_accounts'
  | 'admin_settings';

type Listener = (route: MobileRoute) => void;
type ActionListener = (action: ProfileAction) => void;

class NavStore {
  private current: MobileRoute = 'index';
  private listeners: Listener[] = [];
  private pendingAction: ProfileAction | null = null;
  private actionListeners: ActionListener[] = [];

  public navigate(path: string) {
    const clean = (path.replace(/^\//, '') || 'index') as MobileRoute;
    this.current = clean;
    this.listeners.forEach((l) => l(clean));
  }

  public openProfileAction(action: ProfileAction) {
    this.pendingAction = action;
    this.navigate('profile');
    this.actionListeners.forEach((l) => l(action));
  }

  public consumePendingAction(): ProfileAction | null {
    const a = this.pendingAction;
    this.pendingAction = null;
    return a;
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

  public subscribeAction(listener: ActionListener): () => void {
    this.actionListeners.push(listener);
    return () => {
      this.actionListeners = this.actionListeners.filter((l) => l !== listener);
    };
  }
}

export const navStore = new NavStore();
