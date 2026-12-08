'use client';

import React, { useState, useEffect } from 'react';
import { ExternalLink, FolderOpen, RefreshCw } from 'lucide-react';

interface DriveFileItem {
  fileId: string;
  fileName: string;
  mimeType: string;
  url: string;
  thumbnailUrl?: string;
  updatedAt?: string;
}

const FOLDERS = ['profiles', 'tournaments', 'teams', 'backups', 'verifications', 'general'] as const;

export default function DriveMediaBrowser() {
  const [folder, setFolder] = useState<(typeof FOLDERS)[number]>('profiles');
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const loadFiles = async (targetFolder: string) => {
    setLoading(true);
    setNote(null);
    try {
      const res = await fetch(`/api/storage/upload?folder=${encodeURIComponent(targetFolder)}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.files)) {
        setFiles(data.files);
        if (data.files.length === 0) {
          setNote(`No files found in CricketMitra_Uploads/${targetFolder} yet.`);
        }
      } else {
        setFiles([]);
        const errText = String(data.error || '');
        if (errText.toLowerCase().includes('recipient email')) {
          setNote('Google Drive upload is active. Folder listing requires list_drive_files in Apps Script.');
        } else {
          setNote(errText || 'Deploy updated Apps Script to browse Drive folders live.');
        }
      }
    } catch {
      setFiles([]);
      setNote('Could not reach Drive storage API.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadFiles(folder);
  }, [folder]);

  return (
    <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-black text-[#102D24] flex items-center gap-2">
            <FolderOpen size={18} className="text-[#16A36A]" />
            <span>Google Drive Media &amp; File Browser</span>
          </h3>
          <p className="text-[11px] text-slate-500">
            Inspect photos, logos, and backups stored in your connected Google Drive.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadFiles(folder)}
          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#102D24] flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FOLDERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFolder(f)}
            className={`px-3 py-1.5 rounded-xl text-xs font-black capitalize cursor-pointer ${
              folder === f
                ? 'bg-[#102D24] text-[#F4B942]'
                : 'bg-[#F4F7F5] text-slate-600 hover:bg-slate-200'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {note && (
        <div className="text-xs font-semibold text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
          {note}
        </div>
      )}

      {files.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {files.map((file) => (
            <div
              key={file.fileId}
              className="p-3 rounded-2xl border border-slate-200 bg-[#F4F7F5] flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="font-bold text-[#102D24] truncate">{file.fileName}</div>
                <div className="text-[10px] text-slate-500">{file.mimeType}</div>
              </div>
              <a
                href={file.url}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 p-2 rounded-lg bg-white border border-slate-200 text-[#16A36A] hover:bg-emerald-50"
                title="Open in Google Drive"
              >
                <ExternalLink size={14} />
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
