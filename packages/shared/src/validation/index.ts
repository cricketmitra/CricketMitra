/**
 * CricketMitra - Shared Zod Validation Schemas
 * English Validation Messages
 */

import { z } from 'zod';
import {
  TOURNAMENT_FORMATS,
  MATCH_TYPES,
  BALL_TYPES,
  DISMISSAL_TYPES,
  EXTRA_TYPES,
} from '../constants/index';

// E.164 Indian phone format regex: +91 followed by 10 digits starting with 6, 7, 8, or 9
export const phoneRegex = /^\+91[6-9]\d{9}$/;

export const phoneSchema = z
  .string()
  .trim()
  .regex(phoneRegex, 'Please enter a valid Indian mobile number (e.g. +919876543210)');

export const emailSchema = z
  .string()
  .trim()
  .email('Please enter a valid email address')
  .optional()
  .or(z.literal(''));

export const tournamentSchema = z.object({
  name: z.string().min(3, 'Tournament name must be at least 3 characters').max(100),
  locality_id: z.string().uuid('Please select a valid locality'),
  venue_name: z.string().min(2, 'Please enter the venue/ground name').max(100),
  start_date: z.string().min(10, 'Start date is required'),
  end_date: z.string().min(10, 'End date is required'),
  registration_start_date: z.string().min(10, 'Registration start date is required'),
  registration_end_date: z.string().min(10, 'Registration end date is required'),
  entry_fee: z.number().nonnegative('Entry fee cannot be negative').default(0),
  prize_first: z.number().positive('First prize amount is required'),
  prize_second: z.number().nonnegative().optional(),
  prize_third: z.number().nonnegative().optional(),
  format: z.enum(TOURNAMENT_FORMATS),
  match_type: z.enum(MATCH_TYPES),
  overs: z.number().int().min(1, 'Minimum 1 over required').max(50, 'Maximum 50 overs allowed'),
  ball_type: z.enum(BALL_TYPES),
  team_limit: z.number().int().min(2, 'Minimum 2 teams').max(64, 'Maximum 64 teams').default(16),
  description: z.string().max(2000).optional().default(''),
  contact_number: phoneSchema,
  rules: z.array(z.string()).default([]),
}).refine((data) => data.end_date >= data.start_date, {
  message: 'End date must be on or after start date',
  path: ['end_date'],
}).refine((data) => data.registration_end_date >= data.registration_start_date, {
  message: 'Registration end date must be on or after registration start date',
  path: ['registration_end_date'],
});

export const teamSchema = z.object({
  name: z.string().min(2, 'Team name is required').max(60),
  short_name: z.string().min(2, 'Short code (e.g. SSK)').max(6).toUpperCase(),
  city: z.string().min(2, 'City/village name is required'),
  district: z.string().default('Godda'),
  contact_number: phoneSchema,
});

export const playerSchema = z.object({
  full_name: z.string().min(2, 'Player full name is required').max(60),
  phone: phoneSchema.optional().or(z.literal('')),
  batting_style: z.enum(['Right-hand bat', 'Left-hand bat']),
  bowling_style: z.enum([
    'Right-arm medium',
    'Right-arm fast',
    'Right-arm spin',
    'Left-arm spin',
    'Left-arm fast',
    'None',
  ]),
  playing_role: z.enum([
    'Top-order Batsman',
    'Middle-order Batsman',
    'Wicketkeeper Batsman',
    'Batsman',
    'Top-order Batter',
    'Middle-order Batter',
    'Wicketkeeper Batter',
    'All-rounder',
    'Bowler',
  ]),
  city: z.string().min(2, 'Town/village is required'),
});

export const ballEventInputSchema = z.object({
  id: z.string().uuid(),
  match_id: z.string().uuid(),
  innings: z.union([z.literal(1), z.literal(2)]),
  over_number: z.number().int().nonnegative(),
  ball_number_in_over: z.number().int().min(1).max(6),
  bowler_id: z.string().uuid(),
  striker_id: z.string().uuid(),
  non_striker_id: z.string().uuid(),
  runs_bat: z.number().int().min(0).max(6),
  extra_type: z.enum(EXTRA_TYPES),
  extra_runs: z.number().int().nonnegative().default(0),
  is_wicket: z.boolean().default(false),
  dismissal_type: z.enum(DISMISSAL_TYPES).optional(),
  dismissed_player_id: z.string().uuid().optional(),
  assisted_by_player_id: z.string().uuid().optional(),
  is_legal_delivery: z.boolean(),
  commentary: z.string().max(300).optional(),
  timestamp: z.string(),
  idempotency_key: z.string().min(8),
});

export const notificationPreferenceSchema = z.object({
  email_notifications: z.boolean().default(true),
  whatsapp_notifications: z.boolean().default(false),
  notify_match_reminders: z.boolean().default(true),
  notify_results: z.boolean().default(true),
  notify_tournament_news: z.boolean().default(true),
});

export const adminLoginSchema = z.object({
  loginId: z.string().trim().min(3, 'Admin Login ID or Email is required'),
  password: z.string().trim().min(6, 'Admin password must be at least 6 characters'),
});
