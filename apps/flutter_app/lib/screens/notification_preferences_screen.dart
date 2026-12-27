import 'package:flutter/material.dart';
import '../core/theme.dart';
import '../services/supabase_service.dart';
import '../widgets/skeleton_loader.dart';

/// User-controlled low-noise notification settings backed by
/// `/api/notifications/preferences`. The server enforces quiet hours, digest
/// deferral, rate limits and the no-per-ball-email policy.
class NotificationPreferencesScreen extends StatefulWidget {
  const NotificationPreferencesScreen({super.key});

  @override
  State<NotificationPreferencesScreen> createState() => _NotificationPreferencesScreenState();
}

class _NotificationPreferencesScreenState extends State<NotificationPreferencesScreen> {
  bool _loading = true;
  bool _saving = false;
  String? _error;
  bool _email = true;
  bool _whatsapp = false;
  bool _push = true;
  bool _matchReminders = true;
  bool _results = true;
  bool _tournamentNews = true;
  bool _digest = false;
  int? _quietStart;
  int? _quietEnd;
  String _timezone = 'Asia/Kolkata';

  @override
  void initState() {
    super.initState();
    _load();
  }

  bool _asBool(dynamic value, bool fallback) {
    if (value is bool) return value;
    if (value is String) return value.toLowerCase() == 'true';
    return fallback;
  }

  int? _asHour(dynamic value) {
    if (value == null) return null;
    final n = value is num ? value.toInt() : int.tryParse(value.toString());
    if (n == null || n < 0 || n > 23) return null;
    return n;
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final res = await SupabaseService.instance.fetchNotificationPreferences();
    if (!mounted) return;
    if (!res.ok || res.data == null) {
      setState(() {
        _loading = false;
        _error = res.error ?? 'Could not load notification preferences.';
      });
      return;
    }
    final p = res.data!;
    setState(() {
      _email = _asBool(p['email_notifications'], true);
      _whatsapp = _asBool(p['whatsapp_notifications'], false);
      _push = _asBool(p['push_notifications'], true);
      _matchReminders = _asBool(p['notify_match_reminders'], true);
      _results = _asBool(p['notify_results'], true);
      _tournamentNews = _asBool(p['notify_tournament_news'], true);
      _digest = _asBool(p['digest_enabled'], false);
      _quietStart = _asHour(p['quiet_hours_start']);
      _quietEnd = _asHour(p['quiet_hours_end']);
      _timezone = (p['timezone']?.toString().trim().isNotEmpty ?? false)
          ? p['timezone'].toString().trim()
          : 'Asia/Kolkata';
      _loading = false;
    });
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    final patch = <String, dynamic>{
      'email_notifications': _email,
      'whatsapp_notifications': _whatsapp,
      'push_notifications': _push,
      'notify_match_reminders': _matchReminders,
      'notify_results': _results,
      'notify_tournament_news': _tournamentNews,
      'digest_enabled': _digest,
      'quiet_hours_start': _quietEnd == null ? null : _quietStart,
      'quiet_hours_end': _quietEnd == null ? null : _quietEnd,
      'timezone': _timezone.trim().isEmpty ? 'Asia/Kolkata' : _timezone.trim(),
    };
    final res = await SupabaseService.instance.updateNotificationPreferences(patch);
    if (!mounted) return;
    setState(() => _saving = false);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(res.ok ? 'Notification preferences saved.' : (res.error ?? 'Could not save preferences.')),
      ),
    );
  }

  Widget _switchTile({
    required String title,
    required String subtitle,
    required bool value,
    required ValueChanged<bool> onChanged,
  }) {
    return SwitchListTile(
      contentPadding: EdgeInsets.zero,
      title: Text(title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
      subtitle: Text(subtitle, style: TextStyle(fontSize: 11, color: adaptiveMuted(context))),
      value: value,
      onChanged: _saving ? null : onChanged,
    );
  }

  DropdownMenuItem<int?> _hourItem(int? hour) {
    return DropdownMenuItem<int?>(
      value: hour,
      child: Text(hour == null ? 'Off' : '${hour.toString().padLeft(2, '0')}:00'),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const BoxySkeletonList(count: 4, height: 86);
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(_error!, style: const TextStyle(fontWeight: FontWeight.w800)),
                  const SizedBox(height: 10),
                  OutlinedButton.icon(
                    onPressed: _load,
                    icon: const Icon(Icons.refresh_rounded, size: 16),
                    label: const Text('Retry'),
                  ),
                ],
              ),
            ),
          ),
        ],
      );
    }
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text('Notification Preferences', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: adaptiveHeading(context))),
        const SizedBox(height: 4),
        Text(
          'Match scoring updates are delivered live through the scoreboard. Emails are reserved for important milestones; per-ball events are never emailed.',
          style: TextStyle(fontSize: 12, color: adaptiveMuted(context)),
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            child: Column(
              children: [
                _switchTile(
                  title: 'Email notifications',
                  subtitle: 'Transactional and milestone emails',
                  value: _email,
                  onChanged: (v) => setState(() => _email = v),
                ),
                _switchTile(
                  title: 'Push notifications',
                  subtitle: 'Device alerts for followed activity',
                  value: _push,
                  onChanged: (v) => setState(() => _push = v),
                ),
                _switchTile(
                  title: 'WhatsApp notifications',
                  subtitle: 'Only sent when a provider is configured',
                  value: _whatsapp,
                  onChanged: (v) => setState(() => _whatsapp = v),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 10),
        Card(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            child: Column(
              children: [
                _switchTile(
                  title: 'Match reminders',
                  subtitle: 'Upcoming match and schedule changes',
                  value: _matchReminders,
                  onChanged: (v) => setState(() => _matchReminders = v),
                ),
                _switchTile(
                  title: 'Results',
                  subtitle: 'Completed match and tournament results',
                  value: _results,
                  onChanged: (v) => setState(() => _results = v),
                ),
                _switchTile(
                  title: 'Tournament news',
                  subtitle: 'Published, updated and announcements',
                  value: _tournamentNews,
                  onChanged: (v) => setState(() => _tournamentNews = v),
                ),
                _switchTile(
                  title: 'Digest mode',
                  subtitle: 'Batch non-urgent notifications',
                  value: _digest,
                  onChanged: (v) => setState(() => _digest = v),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 10),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Quiet hours', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 13, color: adaptiveHeading(context))),
                const SizedBox(height: 4),
                Text('Queued notifications are deferred, not dropped.', style: TextStyle(fontSize: 11, color: adaptiveMuted(context))),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<int?>(
                        value: _quietStart,
                        decoration: const InputDecoration(labelText: 'Start'),
                        items: [
                          _hourItem(null),
                          ...List<int>.generate(24, (i) => i).map((h) => _hourItem(h)),
                        ],
                        onChanged: _saving
                            ? null
                            : (value) => setState(() {
                                  _quietStart = value;
                                  if (value == null) _quietEnd = null;
                                }),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: DropdownButtonFormField<int?>(
                        value: _quietEnd,
                        decoration: const InputDecoration(labelText: 'End'),
                        items: [
                          _hourItem(null),
                          ...List<int>.generate(24, (i) => i).map((h) => _hourItem(h)),
                        ],
                        onChanged: _quietStart == null || _saving
                            ? null
                            : (value) => setState(() => _quietEnd = value),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                TextFormField(
                  initialValue: _timezone,
                  enabled: !_saving,
                  decoration: const InputDecoration(labelText: 'Timezone (IANA)'),
                  onChanged: (v) => _timezone = v,
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        ElevatedButton.icon(
          onPressed: _saving ? null : _save,
          icon: const Icon(Icons.save_outlined, size: 17),
          label: Text(_saving ? 'Saving...' : 'Save Preferences'),
        ),
      ],
    );
  }
}
