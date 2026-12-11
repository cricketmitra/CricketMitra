import * as SQLite from 'expo-sqlite';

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
  | 'cms_rules'
  | 'cms_ledger'
  | 'cms_sponsors'
  | 'cms_auction'
  | 'cms_ai'
  | 'cms_whatsapp'
  | 'captain_dashboard'
  | 'player_dashboard'
  | 'edit_profile';

export type ProfileAction =
  | 'sign_in'
  | 'register'
  | 'edit_profile'
  | 'captain_dashboard'
  | 'captain_team'
  | 'scorer_dashboard'
  | 'host_dashboard'
  | 'host_create_tournament'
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
  private history: MobileRoute[] = [];
  private listeners: Listener[] = [];
  private pendingAction: ProfileAction | null = null;
  private actionListeners: ActionListener[] = [];

  public async hydrateRoute(): Promise<void> {
    try {
      const db = await SQLite.openDatabaseAsync('cricketmitra_auth.db');
      await db.execAsync(
        'CREATE TABLE IF NOT EXISTS auth_session (key TEXT PRIMARY KEY, value TEXT);'
      );
      const row = await db.getFirstAsync<{ value: string }>(
        'SELECT value FROM auth_session WHERE key = ?',
        ['last_route']
      );
      if (row?.value && row.value !== this.current) {
        this.current = row.value as MobileRoute;
        this.listeners.forEach((l) => l(this.current));
      }
    } catch {
      // ignore storage errors
    }
  }

  private async persistRoute(route: MobileRoute): Promise<void> {
    try {
      const db = await SQLite.openDatabaseAsync('cricketmitra_auth.db');
      await db.execAsync(
        'CREATE TABLE IF NOT EXISTS auth_session (key TEXT PRIMARY KEY, value TEXT);'
      );
      await db.runAsync(
        'INSERT OR REPLACE INTO auth_session (key, value) VALUES (?, ?)',
        ['last_route', route]
      );
    } catch {
      // ignore storage errors
    }
  }

  public navigate(path: string) {
    const clean = (path.replace(/^\//, '') || 'index') as MobileRoute;
    const rootTabs: MobileRoute[] = ['index', 'tournaments', 'live', 'rankings', 'profile'];
    if (rootTabs.includes(clean)) {
      this.history = [];
    } else if (clean !== this.current) {
      this.history = [...this.history.slice(-4), this.current];
    }
    this.current = clean;
    this.persistRoute(clean);
    this.listeners.forEach((l) => l(clean));
  }

  public canGoBack(): boolean {
    return this.history.length > 0 || this.current !== 'index';
  }

  public goBack(): boolean {
    if (this.history.length > 0) {
      const prev = this.history.pop()!;
      this.current = prev;
      this.persistRoute(prev);
      this.listeners.forEach((l) => l(prev));
      return true;
    }
    if (this.current !== 'index') {
      this.current = 'index';
      this.persistRoute('index');
      this.listeners.forEach((l) => l('index'));
      return true;
    }
    return false;
  }

  public openProfileAction(action: ProfileAction) {
    this.pendingAction = action;
    this.navigate('profile');
    this.actionListeners.forEach((l) => l(action));
  }

  public openRouteAction(route: MobileRoute, action: ProfileAction) {
    this.pendingAction = action;
    this.navigate(route);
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
