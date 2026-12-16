import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/supabase_config.dart';
import '../core/theme.dart';

/// Public read-only contact information screen. No privileged writes.
class ContactScreen extends StatelessWidget {
  const ContactScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(
          'Contact CricketMitra',
          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: adaptiveHeading(context)),
        ),
        const SizedBox(height: 6),
        Text(
          'Questions about tournaments, scoring or the public website? Reach the official CricketMitra team.',
          style: TextStyle(fontSize: 12, color: adaptiveMuted(context)),
        ),
        const SizedBox(height: 14),
        Card(
          child: ListTile(
            leading: const Icon(Icons.email_outlined, color: AppColors.emerald),
            title: const Text('Support Email', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
            subtitle: Text(SupabaseConfig.supportEmail, style: const TextStyle(fontSize: 12)),
            trailing: const Icon(Icons.open_in_new_rounded, size: 16),
            onTap: () => launchUrl(
              Uri.parse('mailto:${SupabaseConfig.supportEmail}'),
              mode: LaunchMode.externalApplication,
            ),
          ),
        ),
        const SizedBox(height: 8),
        Card(
          child: ListTile(
            leading: const Icon(Icons.public_rounded, color: AppColors.emerald),
            title: const Text('Public Website', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
            subtitle: Text(SupabaseConfig.webBaseUrl, style: const TextStyle(fontSize: 12)),
            trailing: const Icon(Icons.open_in_new_rounded, size: 16),
            onTap: () => launchUrl(
              Uri.parse(SupabaseConfig.webBaseUrl),
              mode: LaunchMode.externalApplication,
            ),
          ),
        ),
        const SizedBox(height: 12),
        Text(
          'For tournament entries, team approvals and live scoring, sign in with your assigned CricketMitra role.',
          style: TextStyle(fontSize: 11, color: adaptiveMuted(context)),
        ),
      ],
    );
  }
}
