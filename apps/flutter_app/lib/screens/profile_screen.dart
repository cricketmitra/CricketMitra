import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/app_lock_service.dart';
import '../services/auth_service.dart';
import '../services/supabase_service.dart';
import '../services/updater_service.dart';
import '../widgets/update_dialog.dart';

class ProfileScreen extends StatefulWidget {
  final void Function(String routeKey) onOpenRoute;

  const ProfileScreen({super.key, required this.onOpenRoute});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  String _mode = 'view'; // view | login | otp_login | register | edit | forgot | change_password
  String _regRole = 'organizer'; // organizer | team_manager | both
  bool _busy = false;
  bool _otpSent = false;

  final _idCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _otpCtrl = TextEditingController();
  final _newPassCtrl = TextEditingController();

  @override
  void dispose() {
    _idCtrl.dispose();
    _passCtrl.dispose();
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _phoneCtrl.dispose();
    _otpCtrl.dispose();
    _newPassCtrl.dispose();
    super.dispose();
  }

  Future<void> _handleLogin() async {
    setState(() => _busy = true);
    final res = await SupabaseService.instance.login(_idCtrl.text, _passCtrl.text);
    if (!mounted) return;
    setState(() => _busy = false);

    if (res.ok && res.data != null) {
      await AuthService.instance.setUser(res.data!);
      setState(() => _mode = 'view');
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Welcome back, ${res.data!.name}!')),
      );
    } else {
      final err = res.error ?? 'Login failed';
      if (err.toLowerCase().contains('otp') && err.toLowerCase().contains('verify')) {
        await _showEmailVerificationOtpDialog(
          _idCtrl.text.trim().toLowerCase(),
          initialMessage: err,
        );
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(err)),
        );
      }
    }
  }

  Future<void> _showEmailVerificationOtpDialog(
    String email, {
    String? initialMessage,
  }) async {
    final otpCtrl = TextEditingController();
    String statusMsg = initialMessage ?? '6-digit OTP sent to $email.';
    bool isErr = false;
    bool busy = false;
    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) => AlertDialog(
          title: const Text(
            'Verify Email OTP',
            style: TextStyle(fontWeight: FontWeight.w900, fontSize: 18),
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                statusMsg,
                style: TextStyle(
                  fontSize: 12,
                  color: isErr ? Colors.red.shade700 : Colors.grey.shade700,
                ),
              ),
              const SizedBox(height: 14),
              TextField(
                controller: otpCtrl,
                keyboardType: TextInputType.number,
                maxLength: 6,
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w900, letterSpacing: 8),
                decoration: const InputDecoration(
                  labelText: 'Enter 6-digit OTP',
                  counterText: '',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 6),
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                  onPressed: busy
                      ? null
                      : () async {
                          setDlg(() {
                            busy = true;
                            isErr = false;
                            statusMsg = 'Sending fresh OTP...';
                          });
                          final rs = await SupabaseService.instance.resendEmailVerificationOtp(email);
                          setDlg(() {
                            busy = false;
                            isErr = !rs.ok;
                            statusMsg = rs.ok ? (rs.data ?? 'Fresh OTP sent!') : (rs.error ?? 'Failed to resend OTP.');
                          });
                        },
                  child: const Text('Resend OTP'),
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: busy ? null : () => Navigator.pop(ctx),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: busy
                  ? null
                  : () async {
                      setDlg(() {
                        busy = true;
                        isErr = false;
                      });
                      final vr = await SupabaseService.instance.verifyEmailOtp(
                        email: email,
                        otp: otpCtrl.text,
                      );
                      if (!vr.ok || vr.data == null) {
                        setDlg(() {
                          busy = false;
                          isErr = true;
                          statusMsg = vr.error ?? 'Invalid OTP.';
                        });
                        return;
                      }
                      await AuthService.instance.setUser(vr.data!);
                      if (ctx.mounted) Navigator.pop(ctx);
                      if (mounted) {
                        setState(() => _mode = 'view');
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text('Email verified! Welcome, ${vr.data!.name}!')),
                        );
                      }
                    },
              child: Text(busy ? 'Verifying...' : 'Verify & Activate'),
            ),
          ],
        ),
      ),
    );
    otpCtrl.dispose();
  }

  Future<void> _handleRegister() async {
    setState(() => _busy = true);
    final res = await SupabaseService.instance.register(
      name: _nameCtrl.text,
      email: _emailCtrl.text,
      phone: _phoneCtrl.text,
      password: _passCtrl.text,
      roleChoice: _regRole,
    );
    if (!mounted) return;
    setState(() => _busy = false);

    if (res.ok && res.data != null) {
      await AuthService.instance.setUser(res.data!);
      setState(() => _mode = 'view');
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Account registered and synced!')),
      );
    } else {
      final err = res.error ?? 'Registration failed';
      if (err.startsWith('VERIFY_OTP_REQUIRED::')) {
        final parts = err.split('::');
        final email = parts.length > 1 ? parts[1] : _emailCtrl.text.trim().toLowerCase();
        final msg = parts.length > 2 ? parts[2] : '6-digit OTP sent to $email.';
        await _showEmailVerificationOtpDialog(email, initialMessage: msg);
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(err)),
        );
      }
    }
  }

  Future<void> _handleSaveProfile() async {
    final user = AuthService.instance.user;
    if (user.username.isEmpty) return;
    setState(() => _busy = true);
    final res = await SupabaseService.instance.updateProfile(
      username: user.username,
      name: _nameCtrl.text,
      phone: _phoneCtrl.text,
    );
    if (!mounted) return;
    setState(() => _busy = false);
    if (res.ok) {
      await AuthService.instance.setUser(
        user.copyWith(name: _nameCtrl.text.trim(), phone: _phoneCtrl.text.trim()),
      );
      setState(() => _mode = 'view');
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Profile updated & synced to Web!')),
      );
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(res.error ?? 'Update failed')),
      );
    }
  }

  Future<void> _pickAndUploadPhoto() async {
    final user = AuthService.instance.user;
    if (user.username.isEmpty) return;
    final picker = ImagePicker();
    final picked = await picker.pickImage(source: ImageSource.gallery, imageQuality: 70, maxWidth: 800);
    if (picked == null) return;
    setState(() => _busy = true);
    final bytes = await picked.readAsBytes();
    final up = await SupabaseService.instance.uploadImage(
      fileName: 'avatar_${DateTime.now().millisecondsSinceEpoch}.jpg',
      base64Data: base64Encode(bytes),
      folder: 'profiles',
    );
    if (up.ok && up.data != null) {
      await SupabaseService.instance.updateProfile(
        username: user.username,
        name: user.name,
        phone: user.phone,
        avatarUrl: up.data,
      );
      await AuthService.instance.setUser(user.copyWith(avatarUrl: up.data));
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Profile photo uploaded & synced!')),
        );
      }
    } else if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(up.error ?? 'Photo upload failed')),
      );
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _checkUpdate() async {
    final remote = await UpdaterService.checkForUpdate();
    if (!mounted) return;
    if (remote != null) {
      showDialog(context: context, builder: (_) => UpdateDialog(version: remote));
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('You are already on the latest CricketMitra version.')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = AuthService.instance.user;

    if (_mode == 'login') {
      return ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              OutlinedButton.icon(
                onPressed: () => setState(() => _mode = 'view'),
                icon: const Icon(Icons.arrow_back, size: 16),
                label: const Text('Back'),
              ),
              const SizedBox(width: 10),
              const Text('Sign In', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
            ],
          ),
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  TextField(
                    controller: _idCtrl,
                    decoration: const InputDecoration(labelText: 'Email ID or Mobile Number'),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _passCtrl,
                    obscureText: true,
                    decoration: const InputDecoration(labelText: 'Password'),
                  ),
                  const SizedBox(height: 16),
                  ElevatedButton(
                    onPressed: _busy ? null : _handleLogin,
                    child: Text(_busy ? 'Signing In...' : 'Sign In'),
                  ),
                  TextButton(
                    onPressed: () => setState(() {
                      _otpSent = false;
                      _otpCtrl.clear();
                      _mode = 'otp_login';
                    }),
                    child: const Text('Login with OTP'),
                  ),
                  TextButton(
                    onPressed: () => setState(() {
                      _otpSent = false;
                      _otpCtrl.clear();
                      _mode = 'forgot';
                    }),
                    child: const Text('Forgot Password'),
                  ),
                  TextButton(
                    onPressed: () => setState(() => _mode = 'register'),
                    child: const Text('Create Account'),
                  ),
                ],
              ),
            ),
          ),
        ],
      );
    }

    if (_mode == 'otp_login') {
      return ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              OutlinedButton.icon(
                onPressed: () => setState(() => _mode = 'login'),
                icon: const Icon(Icons.arrow_back, size: 16),
                label: const Text('Back'),
              ),
              const SizedBox(width: 10),
              const Text('Login with OTP', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
            ],
          ),
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  TextField(
                    controller: _emailCtrl,
                    keyboardType: TextInputType.emailAddress,
                    decoration: const InputDecoration(
                      labelText: 'Email ID',
                    ),
                  ),
                  if (_otpSent) ...[
                    const SizedBox(height: 10),
                    TextField(
                      controller: _otpCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'OTP'),
                    ),
                  ],
                  const SizedBox(height: 16),
                  ElevatedButton(
                    onPressed: _busy
                        ? null
                        : () async {
                            setState(() => _busy = true);
                            if (!_otpSent) {
                              final res = await SupabaseService.instance.requestPasswordOtp(_emailCtrl.text, purpose: 'login');
                              if (!mounted) return;
                              setState(() => _busy = false);
                              if (res.ok) {
                                setState(() => _otpSent = true);
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(content: Text('Login OTP sent to your Email!')),
                                );
                              } else {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(content: Text(res.error ?? 'Failed to send OTP')),
                                );
                              }
                            } else {
                              final res = await SupabaseService.instance.verifyEmailOtpLogin(
                                email: _emailCtrl.text,
                                code: _otpCtrl.text,
                              );
                              if (!mounted) return;
                              setState(() => _busy = false);
                              if (res.ok && res.data != null) {
                                await AuthService.instance.setUser(res.data!);
                                setState(() {
                                  _otpSent = false;
                                  _mode = 'view';
                                });
                                ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(content: Text('Welcome back, ${res.data!.name}!')),
                                );
                              } else {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(content: Text(res.error ?? 'Invalid OTP')),
                                );
                              }
                            }
                          },
                    child: Text(_busy
                        ? 'Please wait...'
                        : (_otpSent ? 'Verify & Sign In' : 'Send OTP')),
                  ),
                ],
              ),
            ),
          ),
        ],
      );
    }

    if (_mode == 'forgot') {
      return ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              OutlinedButton.icon(
                onPressed: () => setState(() => _mode = 'login'),
                icon: const Icon(Icons.arrow_back, size: 16),
                label: const Text('Back'),
              ),
              const SizedBox(width: 10),
              const Text('Reset Password', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
            ],
          ),
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  TextField(
                    controller: _emailCtrl,
                    keyboardType: TextInputType.emailAddress,
                    decoration: const InputDecoration(
                      labelText: 'Email ID',
                    ),
                  ),
                  if (_otpSent) ...[
                    const SizedBox(height: 10),
                    TextField(
                      controller: _otpCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'OTP'),
                    ),
                    const SizedBox(height: 10),
                    TextField(
                      controller: _newPassCtrl,
                      obscureText: true,
                      decoration: const InputDecoration(labelText: 'New Password'),
                    ),
                  ],
                  const SizedBox(height: 16),
                  ElevatedButton(
                    onPressed: _busy
                        ? null
                        : () async {
                            setState(() => _busy = true);
                            if (!_otpSent) {
                              final res = await SupabaseService.instance.requestPasswordOtp(_emailCtrl.text, purpose: 'reset');
                              if (!mounted) return;
                              setState(() => _busy = false);
                              if (res.ok) {
                                setState(() => _otpSent = true);
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(content: Text('Verification OTP sent to your Email!')),
                                );
                              } else {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(content: Text(res.error ?? 'Failed to send OTP')),
                                );
                              }
                            } else {
                              final res = await SupabaseService.instance.verifyResetOtp(
                                identifier: _emailCtrl.text,
                                code: _otpCtrl.text,
                                newPassword: _newPassCtrl.text,
                              );
                              if (!mounted) return;
                              setState(() => _busy = false);
                              if (res.ok) {
                                setState(() {
                                  _otpSent = false;
                                  _mode = 'login';
                                });
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(content: Text('Password updated! Please Sign In.')),
                                );
                              } else {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(content: Text(res.error ?? 'Reset failed')),
                                );
                              }
                            }
                          },
                    child: Text(_busy
                        ? 'Please wait...'
                        : (_otpSent ? 'Reset Password' : 'Send OTP')),
                  ),
                ],
              ),
            ),
          ),
        ],
      );
    }

    if (_mode == 'register') {
      return ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              OutlinedButton.icon(
                onPressed: () => setState(() => _mode = 'view'),
                icon: const Icon(Icons.arrow_back, size: 16),
                label: const Text('Back'),
              ),
              const SizedBox(width: 10),
              const Text('Register Account', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
            ],
          ),
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  TextField(controller: _nameCtrl, decoration: const InputDecoration(labelText: 'Full Name')),
                  const SizedBox(height: 10),
                  TextField(controller: _emailCtrl, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Email ID')),
                  const SizedBox(height: 10),
                  TextField(controller: _phoneCtrl, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Mobile Number')),
                  const SizedBox(height: 10),
                  TextField(controller: _passCtrl, obscureText: true, decoration: const InputDecoration(labelText: 'Password')),
                  const SizedBox(height: 16),
                  ElevatedButton(
                    onPressed: _busy ? null : _handleRegister,
                    child: Text(_busy ? 'Creating Account...' : 'Create Account'),
                  ),
                ],
              ),
            ),
          ),
        ],
      );
    }

    if (_mode == 'edit') {
      return ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              OutlinedButton.icon(
                onPressed: () => setState(() => _mode = 'view'),
                icon: const Icon(Icons.arrow_back, size: 16),
                label: const Text('Back'),
              ),
              const SizedBox(width: 10),
              const Text('Edit Profile', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
            ],
          ),
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  OutlinedButton.icon(
                    onPressed: _busy ? null : _pickAndUploadPhoto,
                    icon: const Icon(Icons.camera_alt_outlined),
                    label: const Text('Upload Profile Photo'),
                  ),
                  const SizedBox(height: 12),
                  TextField(controller: _nameCtrl, decoration: const InputDecoration(labelText: 'Full Name *')),
                  const SizedBox(height: 10),
                  TextField(controller: _phoneCtrl, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Phone / WhatsApp')),
                  const SizedBox(height: 16),
                  ElevatedButton(
                    onPressed: _busy ? null : _handleSaveProfile,
                    child: Text(_busy ? 'Saving...' : 'Save Profile Changes'),
                  ),
                ],
              ),
            ),
          ),
        ],
      );
    }

    if (_mode == 'change_password') {
      return ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              OutlinedButton.icon(
                onPressed: () => setState(() => _mode = 'view'),
                icon: const Icon(Icons.arrow_back, size: 16),
                label: const Text('Back'),
              ),
              const SizedBox(width: 10),
              const Text('Change Password', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
            ],
          ),
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  TextField(
                    controller: _passCtrl,
                    obscureText: true,
                    decoration: const InputDecoration(labelText: 'Current Password *'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _newPassCtrl,
                    obscureText: true,
                    decoration: const InputDecoration(labelText: 'New Password (min 6 chars) *'),
                  ),
                  const SizedBox(height: 16),
                  ElevatedButton(
                    onPressed: _busy
                        ? null
                        : () async {
                            setState(() => _busy = true);
                            final res = await SupabaseService.instance.changePassword(
                              username: user.username,
                              currentPassword: _passCtrl.text,
                              newPassword: _newPassCtrl.text,
                            );
                            if (!mounted) return;
                            setState(() => _busy = false);
                            if (res.ok) {
                              _passCtrl.clear();
                              _newPassCtrl.clear();
                              setState(() => _mode = 'view');
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(content: Text('Password changed successfully!')),
                              );
                            } else {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(content: Text(res.error ?? 'Could not change password')),
                              );
                            }
                          },
                    child: Text(_busy ? 'Updating...' : 'Update Password'),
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
        // Digital Pass Card
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: AppColors.emeraldDark,
            borderRadius: BorderRadius.circular(20),
          ),
          child: Row(
            children: [
              CircleAvatar(
                radius: 28,
                backgroundColor: AppColors.gold,
                backgroundImage: user.avatarUrl != null && user.avatarUrl!.isNotEmpty
                    ? NetworkImage(user.avatarUrl!)
                    : null,
                child: user.avatarUrl == null || user.avatarUrl!.isEmpty
                    ? Text(
                        user.name.isNotEmpty ? user.name[0].toUpperCase() : 'C',
                        style: const TextStyle(color: AppColors.emeraldDark, fontWeight: FontWeight.w900, fontSize: 22),
                      )
                    : null,
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(user.name, style: const TextStyle(color: Colors.white, fontSize: 17, fontWeight: FontWeight.w900)),
                    Text(
                      '${user.role.name.toUpperCase()}${user.phone.isNotEmpty ? ' • ${user.phone}' : ''}',
                      style: const TextStyle(color: Color(0xFFA7F3D0), fontSize: 12),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),

        if (user.role == UserRole.spectator) ...[
          ElevatedButton.icon(
            onPressed: () => setState(() => _mode = 'login'),
            icon: const Icon(Icons.login),
            label: const Text('Login'),
          ),
          const SizedBox(height: 10),
          OutlinedButton.icon(
            onPressed: () => setState(() => _mode = 'register'),
            icon: const Icon(Icons.person_add_outlined),
            label: const Text('Create New Account'),
          ),
        ] else ...[
          if (user.hasDualRole) ...[
            ListTile(
              tileColor: Theme.of(context).cardTheme.color,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
              leading: const Icon(Icons.swap_horiz, color: AppColors.warning),
              title: Text(
                user.role == UserRole.organizer ? 'Switch to Team Captain' : 'Switch to Organizer',
                style: const TextStyle(fontWeight: FontWeight.w800),
              ),
              onTap: () => AuthService.instance.switchDualRole(),
            ),
            const SizedBox(height: 10),
          ],
          ListTile(
            tileColor: Theme.of(context).cardTheme.color,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
            leading: Icon(Icons.edit_outlined, color: adaptiveHeading(context)),
            title: const Text('Edit Profile & Photo', style: TextStyle(fontWeight: FontWeight.w800)),
            onTap: () {
              _nameCtrl.text = user.name;
              _phoneCtrl.text = user.phone;
              setState(() => _mode = 'edit');
            },
          ),
          const SizedBox(height: 10),
          ListTile(
            tileColor: Theme.of(context).cardTheme.color,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
            leading: Icon(Icons.lock_reset_outlined, color: adaptiveHeading(context)),
            title: const Text('Change Password', style: TextStyle(fontWeight: FontWeight.w800)),
            onTap: () {
              _passCtrl.clear();
              _newPassCtrl.clear();
              setState(() => _mode = 'change_password');
            },
          ),
          const SizedBox(height: 10),
          ListenableBuilder(
            listenable: AppLockService.instance,
            builder: (_, __) => SwitchListTile(
              tileColor: Theme.of(context).cardTheme.color,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
              secondary: Icon(Icons.fingerprint_rounded, color: adaptiveHeading(context)),
              title: const Text('App Lock (Fingerprint / PIN)', style: TextStyle(fontWeight: FontWeight.w800)),
              subtitle: const Text('Verify phone lock to open app', style: TextStyle(fontSize: 12)),
              value: AppLockService.instance.enabled,
              onChanged: (v) async {
                if (v) {
                  final secure = await AppLockService.instance.isDeviceSecure();
                  if (!secure) {
                    if (!context.mounted) return;
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Set a Fingerprint or Screen PIN in your phone Settings first.')),
                    );
                    return;
                  }
                  await AppLockService.instance.setEnabled(true);
                  if (!context.mounted) return;
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('App Lock ON — Fingerprint/PIN required on open.')),
                  );
                } else {
                  final ok = await AppLockService.instance.authenticate(
                    title: 'Disable App Lock',
                    subtitle: 'Verify your identity to turn off App Lock',
                  );
                  if (!ok) return;
                  await AppLockService.instance.setEnabled(false);
                }
              },
            ),
          ),
          const SizedBox(height: 10),
        ],

        ListTile(
          tileColor: Theme.of(context).cardTheme.color,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          leading: const Icon(Icons.system_update, color: AppColors.info),
          title: const Text('Check for App Updates', style: TextStyle(fontWeight: FontWeight.w800)),
          onTap: _checkUpdate,
        ),
        const SizedBox(height: 10),
        ValueListenableBuilder<ThemeMode>(
          valueListenable: appThemeMode,
          builder: (_, mode, __) => Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(Icons.dark_mode_outlined, size: 18, color: adaptiveHeading(context)),
                      const SizedBox(width: 8),
                      const Text('App Theme', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 14)),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    children: [
                      ChoiceChip(
                        label: const Text('Auto (System)'),
                        selected: mode == ThemeMode.system,
                        onSelected: (_) => setAppThemeMode(ThemeMode.system),
                      ),
                      ChoiceChip(
                        label: const Text('Light'),
                        selected: mode == ThemeMode.light,
                        onSelected: (_) => setAppThemeMode(ThemeMode.light),
                      ),
                      ChoiceChip(
                        label: const Text('Dark'),
                        selected: mode == ThemeMode.dark,
                        onSelected: (_) => setAppThemeMode(ThemeMode.dark),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),

        if (user.role != UserRole.spectator) ...[
          const SizedBox(height: 16),
          OutlinedButton.icon(
            onPressed: () => AuthService.instance.logout(),
            style: OutlinedButton.styleFrom(foregroundColor: AppColors.danger),
            icon: const Icon(Icons.logout),
            label: const Text('Sign Out'),
          ),
        ],
        const SizedBox(height: 20),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          decoration: BoxDecoration(
            color: AppColors.emeraldDark,
            borderRadius: BorderRadius.circular(14),
          ),
          child: const Column(
            children: [
              Text(
                'Developed & Designed by',
                style: TextStyle(color: Colors.white70, fontSize: 10, fontWeight: FontWeight.w600),
              ),
              SizedBox(height: 2),
              Text(
                'Muzaffar Iqbal Ishaati',
                style: TextStyle(color: AppColors.gold, fontSize: 13, fontWeight: FontWeight.w900),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
