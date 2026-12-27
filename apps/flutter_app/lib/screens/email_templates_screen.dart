import 'package:flutter/material.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/auth_service.dart';
import '../services/supabase_service.dart';
import '../widgets/skeleton_loader.dart';

/// Admin-only preview screen for the 24 branded transactional email templates.
/// It renders HTML and plain text through `/api/admin/email-templates` locally;
/// nothing on this screen can send real email.
class EmailTemplatesScreen extends StatefulWidget {
  const EmailTemplatesScreen({super.key});

  @override
  State<EmailTemplatesScreen> createState() => _EmailTemplatesScreenState();
}

class _EmailTemplatesScreenState extends State<EmailTemplatesScreen> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _templates = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final res = await SupabaseService.instance.fetchEmailTemplates();
    if (!mounted) return;
    setState(() {
      _loading = false;
      if (res.ok) {
        _templates = res.data ?? [];
      } else {
        _error = res.error ?? 'Could not load email templates.';
      }
    });
  }

  Future<void> _preview(Map<String, dynamic> template) async {
    final id = template['id']?.toString() ?? '';
    if (id.isEmpty) return;
    final res = await SupabaseService.instance.renderEmailTemplatePreview(id);
    if (!mounted) return;
    if (!res.ok || res.data == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(res.error ?? 'Could not render template preview.')),
      );
      return;
    }
    final rendered = res.data!;
    final subject = rendered['subject']?.toString() ?? '';
    final plainText = rendered['text']?.toString() ?? '';
    final html = rendered['html']?.toString() ?? '';
    final actionUrl = rendered['actionUrl']?.toString() ?? '';
    final name = rendered['name']?.toString() ?? id;

    var showHtml = false;
    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx2, setDlg) => AlertDialog(
          title: Text('$name Preview', style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
          content: SizedBox(
            width: double.maxFinite,
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text('Subject: $subject', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12)),
                  const SizedBox(height: 4),
                  Text('Action URL: $actionUrl', style: TextStyle(fontSize: 10, color: adaptiveMuted(ctx2))),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      ChoiceChip(
                        label: const Text('Plain Text', style: TextStyle(fontSize: 11)),
                        selected: !showHtml,
                        onSelected: (_) => setDlg(() => showHtml = false),
                      ),
                      const SizedBox(width: 8),
                      ChoiceChip(
                        label: const Text('HTML', style: TextStyle(fontSize: 11)),
                        selected: showHtml,
                        onSelected: (_) => setDlg(() => showHtml = true),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: adaptiveCardSurface(ctx2),
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: adaptiveBorder(ctx2)),
                    ),
                    child: SelectableText(
                      showHtml ? html : plainText,
                      style: TextStyle(
                        fontSize: 11,
                        height: 1.45,
                        fontFamily: showHtml ? 'monospace' : null,
                        color: adaptiveBodyText(ctx2),
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Preview only — no email was sent. Sending is disabled on this screen.',
                    style: TextStyle(fontSize: 10, color: adaptiveMuted(ctx2)),
                  ),
                ],
              ),
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (AuthService.instance.user.role != UserRole.admin) {
      return const Center(
        child: Padding(
          padding: EdgeInsets.all(24),
          child: Text('Email template previews are available to admins only.'),
        ),
      );
    }
    if (_loading) {
      return const BoxySkeletonList(count: 4, height: 96);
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
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text('Email Templates', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: adaptiveHeading(context))),
          const SizedBox(height: 4),
          Text(
            '${_templates.length} branded transactional templates. Preview locally without sending real mail.',
            style: TextStyle(fontSize: 12, color: adaptiveMuted(context)),
          ),
          const SizedBox(height: 12),
          if (_templates.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(16),
                child: Text('No templates available.', style: TextStyle(color: AppColors.textMuted, fontSize: 12)),
              ),
            )
          else
            ..._templates.map(
              (t) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  dense: true,
                  leading: const Icon(Icons.email_outlined, color: AppColors.emerald),
                  title: Text(t['name']?.toString() ?? 'Template', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                  subtitle: Text(
                    '${(t['category']?.toString() ?? '').toUpperCase()} • ${t['description']?.toString() ?? ''}',
                    style: const TextStyle(fontSize: 11),
                  ),
                  trailing: OutlinedButton(
                    onPressed: () => _preview(t),
                    child: const Text('Preview', style: TextStyle(fontSize: 11)),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
