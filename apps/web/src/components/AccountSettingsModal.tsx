'use client';

import React, { useState } from 'react';
import { X, User, KeyRound, CheckCircle2, AlertCircle, Camera } from 'lucide-react';
import { UserSession, saveSession } from '../lib/authService';
import { updateUserProfileInDb, changeUserPasswordInDb } from '../lib/supabaseClient';

interface AccountSettingsModalProps {
  session: UserSession;
  onClose: () => void;
  onUpdated: (updated: UserSession) => void;
}

export default function AccountSettingsModal({
  session,
  onClose,
  onUpdated,
}: AccountSettingsModalProps) {
  const [name, setName] = useState(session.name);
  const [phone, setPhone] = useState(session.phone || '');
  const [locality, setLocality] = useState(session.locality || '');
  const [avatarUrl, setAvatarUrl] = useState(session.avatarUrl || '');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setStatusMsg(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'profiles');
      const res = await fetch('/api/storage/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (data?.success && data?.url) {
        setAvatarUrl(data.url);
        setStatusMsg({ type: 'ok', text: 'Profile photo uploaded! Click Save Profile Changes.' });
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'Could not upload profile photo.' });
      }
    } catch {
      setStatusMsg({ type: 'err', text: 'Photo upload failed. Check your connection.' });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setStatusMsg(null);
    const savedRemote = await updateUserProfileInDb({
      id: session.id,
      username: session.loginId,
      role: session.role,
      name: name.trim(),
      phone: phone.trim(),
      locality: locality.trim(),
      avatar_url: avatarUrl || undefined,
    });
    setSaving(false);
    if (!savedRemote) {
      setStatusMsg({
        type: 'err',
        text: 'Failed to save profile to live database. Please check your connection and try again.',
      });
      return;
    }
    const updated: UserSession = {
      ...session,
      name: name.trim(),
      phone: phone.trim(),
      locality: locality.trim(),
      avatarUrl: avatarUrl || session.avatarUrl,
    };
    saveSession(updated);
    onUpdated(updated);
    setStatusMsg({ type: 'ok', text: 'Profile updated & saved to live database!' });
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    if (newPassword !== confirmPassword) {
      setStatusMsg({ type: 'err', text: 'New password and confirm password do not match.' });
      return;
    }
    setSaving(true);
    const res = await changeUserPasswordInDb({
      username: session.loginId,
      currentPassword,
      newPassword,
    });
    setSaving(false);
    if (!res.ok) {
      setStatusMsg({ type: 'err', text: res.error || 'Could not update password.' });
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setStatusMsg({ type: 'ok', text: 'Password changed successfully!' });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-6 shadow-2xl border border-slate-200 text-[#102D24]">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-black">My Profile &amp; Security</h2>
            <p className="text-xs text-slate-500">
              Role: <span className="font-bold uppercase text-[#16A36A]">{session.role}</span> •{' '}
              {session.loginId}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close account settings"
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
          >
            <X size={18} />
          </button>
        </div>

        {statusMsg && (
          <div
            className={`p-3 rounded-2xl text-xs font-bold flex items-center gap-2 ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                : 'bg-red-50 text-red-900 border border-red-200'
            }`}
          >
            {statusMsg.type === 'ok' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Edit Profile Form */}
        <form onSubmit={handleSaveProfile} className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-black uppercase text-slate-600">
            <User size={14} className="text-[#16A36A]" />
            <span>Edit Profile</span>
          </div>
          <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
            {avatarUrl ? (
              <img src={avatarUrl} alt={name} className="w-12 h-12 rounded-full object-cover border border-emerald-300" />
            ) : (
              <div className="w-12 h-12 rounded-full bg-[#102D24] text-amber-300 flex items-center justify-center font-black text-base">
                {(name || 'U').charAt(0).toUpperCase()}
              </div>
            )}
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:border-[#16A36A] text-xs font-bold text-slate-700 cursor-pointer">
              <Camera size={13} className="text-[#16A36A]" />
              <span>{uploadingPhoto ? 'Uploading...' : 'Change Profile Photo'}</span>
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" disabled={uploadingPhoto} />
            </label>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#16A36A]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Phone / WhatsApp</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#16A36A]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">City / Locality</label>
              <input
                type="text"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#16A36A]"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-[#102D24] hover:bg-[#16A36A] text-white text-xs font-black transition-colors"
          >
            {saving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </form>

        {/* Change Password Form */}
        <form onSubmit={handleChangePassword} className="space-y-3 pt-4 border-t border-slate-100">
          <div className="flex items-center gap-2 text-xs font-black uppercase text-slate-600">
            <KeyRound size={14} className="text-amber-600" />
            <span>Change Password</span>
          </div>
          <input
            type="password"
            required
            placeholder="Current Password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#16A36A]"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="password"
              required
              minLength={6}
              placeholder="New Password (min 6 chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#16A36A]"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Confirm New Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#16A36A]"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-[#F4B942] hover:bg-amber-400 text-[#102D24] text-xs font-black transition-colors"
          >
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
}
