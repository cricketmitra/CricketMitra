'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, MapPin, Mail, Phone, Send } from 'lucide-react';
import { useSiteBranding } from '../../lib/brandingContext';

export default function ContactPage() {
  const { branding } = useSiteBranding();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#102D24]"
      >
        <ArrowLeft size={16} />
        <span>Back to Home</span>
      </Link>

      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-3xl font-black text-[#102D24] tracking-tight">
          Contact Us
        </h1>
        <p className="text-xs text-slate-500 mt-1">Get in touch with our team or request organizer onboarding support</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4 text-xs sm:text-sm">
          <h3 className="font-bold text-base text-[#102D24]">Field Office & Local Support</h3>
          <div className="space-y-3 text-slate-600">
            <div className="flex items-start gap-2.5">
              <MapPin size={18} className="text-[#16A36A] shrink-0 mt-0.5" />
              <span>{branding.contact_address || 'District Cricket Ground Support'}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Mail size={18} className="text-[#16A36A] shrink-0" />
              <span>{branding.contact_email || 'cricketmitraofficial@gmail.com'}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Phone size={18} className="text-[#16A36A] shrink-0" />
              <span>{branding.contact_phone || 'Available via Official Email Support'}</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h3 className="font-bold text-base text-[#102D24]">Send a Message</h3>
          <form className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-slate-600 mb-1">Your Name</label>
              <input
                type="text"
                placeholder="Enter your full name"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#16A36A]"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Phone Number</label>
              <input
                type="tel"
                placeholder="Enter 10-digit mobile number"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#16A36A]"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Message</label>
              <textarea
                rows={3}
                placeholder="How can we assist your tournament or team?"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#16A36A]"
              ></textarea>
            </div>
            <button
              type="button"
              className="w-full bg-[#102D24] hover:bg-[#16A36A] text-white font-bold py-2.5 rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5"
            >
              <Send size={14} />
              <span>Send Message</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
