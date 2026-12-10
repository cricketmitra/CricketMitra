'use client';

import React, { useState, useRef } from 'react';
import { Upload, X, Image as ImageIcon, Camera, Check, RefreshCw } from 'lucide-react';

interface ImageUploadProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  aspectRatio?: 'square' | 'banner' | 'auto';
  helperText?: string;
  placeholderText?: string;
  presets?: { label: string; url: string }[];
  maxSizeMB?: number;
  folder?: string;
  accept?: string;
}

export default function ImageUpload({
  label,
  value,
  onChange,
  aspectRatio = 'square',
  helperText = 'PNG, JPG, SVG or WEBP up to 20MB (auto-compressed)',
  placeholderText = 'Click to browse or drop image here',
  presets,
  maxSizeMB = 20,
  folder = 'media',
  accept = 'image/*',
}: ImageUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const compressImageIfNeeded = (
    file: File,
    dataUrl: string
  ): Promise<{ dataUrl: string; mimeType: string; fileName: string }> => {
    const isRaster =
      file.type === 'image/jpeg' ||
      file.type === 'image/png' ||
      file.type === 'image/webp';
    // Skip compression for SVGs, non-images, or already-small files (< 250 KB)
    if (!isRaster || file.size <= 120 * 1024) {
      return Promise.resolve({
        dataUrl,
        mimeType: file.type || 'image/png',
        fileName: file.name,
      });
    }

    return new Promise((resolve) => {
      const img = new window.Image();
      img.onload = () => {
        const isAvatarOrLogo = folder === 'players' || folder === 'teams';
        const MAX_DIM = isAvatarOrLogo ? 800 : 1200;
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / width, MAX_DIM / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl, mimeType: file.type, fileName: file.name });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const targetMime = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
        let compressed = canvas.toDataURL(targetMime, isAvatarOrLogo ? 0.72 : 0.76);
        // Ensure payload stays well below Vercel 4.5MB serverless request limit
        if (compressed.length > 2_000_000) {
          compressed = canvas.toDataURL('image/jpeg', 0.55);
        }
        if (compressed.length > 2_400_000) {
          const smallCanvas = document.createElement('canvas');
          smallCanvas.width = Math.round(width * 0.7);
          smallCanvas.height = Math.round(height * 0.7);
          const sCtx = smallCanvas.getContext('2d');
          if (sCtx) {
            sCtx.drawImage(img, 0, 0, smallCanvas.width, smallCanvas.height);
            compressed = smallCanvas.toDataURL('image/jpeg', 0.52);
          }
        }
        // Keep whichever is smaller
        if (compressed.length < dataUrl.length) {
          const ext = targetMime === 'image/webp' ? 'webp' : 'jpg';
          const baseName = file.name.replace(/\.[^.]+$/, '');
          resolve({
            dataUrl: compressed,
            mimeType: targetMime,
            fileName: `${baseName}.${ext}`,
          });
        } else {
          resolve({ dataUrl, mimeType: file.type, fileName: file.name });
        }
      };
      img.onerror = () => {
        resolve({ dataUrl, mimeType: file.type, fileName: file.name });
      };
      img.src = dataUrl;
    });
  };

  const processFile = (file: File) => {
    setError(null);

    // Validate type when image-only mode is active
    if (accept === 'image/*' && !file.type.startsWith('image/')) {
      setError('Please select a valid image file (PNG, JPG, SVG, WEBP).');
      return;
    }

    // Validate size
    if (file.size > maxSizeMB * 1024 * 1024) {
      setError(`File size exceeds ${maxSizeMB}MB limit.`);
      return;
    }

    setIsLoading(true);
    const reader = new FileReader();
    reader.onload = async (e) => {
      const result = e.target?.result as string;
      if (!result) {
        setIsLoading(false);
        return;
      }
      try {
        const prepared = await compressImageIfNeeded(file, result);
        const res = await fetch('/api/storage/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: prepared.fileName,
            mimeType: prepared.mimeType,
            folder,
            previousUrl: value && value.includes('drive.google.com') ? value : undefined,
            base64Data: prepared.dataUrl,
          }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.url) {
          onChange(data.url);
        } else {
          setError(data?.error || 'Cloud upload failed; saved local preview.');
          onChange(prepared.dataUrl);
        }
      } catch {
        setError('Cloud upload unreachable; saved local preview.');
        onChange(result);
      } finally {
        setIsLoading(false);
      }
    };
    reader.onerror = () => {
      setError('Failed to read file. Please try another.');
      setIsLoading(false);
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const aspectClass =
    aspectRatio === 'square'
      ? 'aspect-square max-w-[160px]'
      : aspectRatio === 'banner'
      ? 'aspect-[21/9] w-full'
      : 'min-h-[140px] w-full';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
          {label}
        </label>
        {value && (
          <button
            type="button"
            onClick={handleRemove}
            className="text-xs text-red-600 hover:text-red-700 font-bold flex items-center gap-1 cursor-pointer"
          >
            <X size={13} />
            <span>Remove</span>
          </button>
        )}
      </div>

      {value ? (
        <div className="relative group rounded-2xl overflow-hidden border-2 border-emerald-500 bg-slate-900/5 flex items-center justify-center p-2 transition-all">
          <div className={`${aspectClass} relative flex items-center justify-center overflow-hidden rounded-xl bg-white/50`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value}
              alt={label}
              className="w-full h-full object-contain transition-transform group-hover:scale-105"
            />
          </div>
          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="bg-white text-slate-900 text-xs font-bold px-3 py-1.5 rounded-xl shadow-md flex items-center gap-1.5 hover:bg-slate-100"
            >
              <RefreshCw size={13} />
              <span>Change Photo</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          onClick={() => fileInputRef.current?.click()}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2 ${
            isDragging
              ? 'border-[#16A36A] bg-emerald-50'
              : 'border-slate-300 hover:border-[#16A36A] hover:bg-slate-50/80 bg-white'
          }`}
        >
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#16A36A] flex items-center justify-center shadow-xs">
            {isLoading ? (
              <RefreshCw size={22} className="animate-spin text-[#16A36A]" />
            ) : (
              <Upload size={22} />
            )}
          </div>
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-slate-800">{placeholderText}</p>
            <p className="text-[11px] text-slate-500">{helperText}</p>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-semibold text-emerald-700 bg-emerald-50/80 px-2.5 py-1 rounded-lg">
            <Camera size={13} />
            <span>Camera or Gallery</span>
          </div>
        </div>
      )}

      {error && (
        <p className="text-xs text-red-600 font-semibold flex items-center gap-1">
          <X size={13} />
          <span>{error}</span>
        </p>
      )}

      {/* Preset avatars / icons if provided */}
      {presets && presets.length > 0 && !value && (
        <div className="pt-1.5">
          <div className="text-[11px] text-slate-400 font-bold uppercase mb-1">
            Or pick a quick preset:
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {presets.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onChange(preset.url)}
                className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 border border-slate-200 transition-colors flex items-center gap-1"
              >
                <span>{preset.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept={accept === 'image/*' ? 'image/png,image/jpeg,image/jpg,image/svg+xml,image/webp' : accept}
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
}
