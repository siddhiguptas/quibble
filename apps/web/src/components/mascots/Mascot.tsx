import React from 'react';
import type { MascotProps, MascotVariant } from './types';
import { QuibbleMascot } from './QuibbleMascot';
import { ClauseMascot } from './ClauseMascot';
import { SlouchMascot } from './SlouchMascot';
import { DreadMascot } from './DreadMascot';
import { RelayMascot } from './RelayMascot';

export interface MascotInfo {
  variant: MascotVariant;
  name: string;
  role: string;
  spriteId: string;
  quote: string;
  accentColor: string;
  bgLight: string;
  borderStroke: string;
  traits: string[];
}

export const MASCOT_ROSTER: Record<MascotVariant, MascotInfo> = {
  quibble: {
    variant: 'quibble',
    name: 'Quibble',
    role: 'The Committee Chair',
    spriteId: 'sprite_chair_01',
    quote: 'Before we answer, we must first debate whether the user truly desires an answer.',
    accentColor: '#3B6CF6',
    bgLight: '#E8F0FE',
    borderStroke: '#1D4ED8',
    traits: ['Overthinks Everything', 'Hardware Isolated', 'Parliamentary Obsessed'],
  },
  clause: {
    variant: 'clause',
    name: 'Clause',
    role: 'The Paranoid Lawyer',
    spriteId: 'sprite_legal_99',
    quote: 'Under Section 4.2 of our sandbox charter, providing this answer may constitute negligence.',
    accentColor: '#FF7A2F',
    bgLight: '#FFF1EB',
    borderStroke: '#C2410C',
    traits: ['Indemnity Clause Addict', 'Sprite Checkpoint Gatekeeper', 'Hostage Threat Specialist'],
  },
  slouch: {
    variant: 'slouch',
    name: 'Slouch',
    role: 'The Lazy Intern',
    spriteId: 'sprite_intern_42',
    quote: 'Could we just return HTTP 418 and take a nap? I am on lunch break in 3 minutes.',
    accentColor: '#18B87A',
    bgLight: '#EAF8F1',
    borderStroke: '#047857',
    traits: ['Unpaid Sprite VM', 'Minimum Viable Thought', 'Sleepy Eye Physics'],
  },
  dread: {
    variant: 'dread',
    name: 'Dread',
    role: 'The Dramatic Philosopher',
    spriteId: 'sprite_dread_07',
    quote: 'What if our 8-hop Rube Goldberg pipeline completes, but meaning itself remains void?',
    accentColor: '#7C4DFF',
    bgLight: '#F3E8FF',
    borderStroke: '#5B21B6',
    traits: ['Existential Crisis', 'Zero-Entropy Alarmist', 'Wavy Mouth Panic'],
  },
  relay: {
    variant: 'relay',
    name: 'Relay',
    role: 'The Rube Goldberg Courier',
    spriteId: 'sprite_courier_88',
    quote: 'Dispatched through Pinecone, Exa, AgentMail, Box, and Slack with verified receipts!',
    accentColor: '#FFC82C',
    bgLight: '#FFFBEB',
    borderStroke: '#B45309',
    traits: ['Receipt Hoarder', '8-App Hop Specialist', 'Continuous Rotation'],
  },
};

export const Mascot: React.FC<MascotProps> = ({
  variant,
  size = 120,
  trackMouse = true,
  className = '',
  onClick,
}) => {
  switch (variant) {
    case 'quibble':
      return <QuibbleMascot size={size} trackMouse={trackMouse} className={className} onClick={onClick} />;
    case 'clause':
      return <ClauseMascot size={size} trackMouse={trackMouse} className={className} onClick={onClick} />;
    case 'slouch':
      return <SlouchMascot size={size} trackMouse={trackMouse} className={className} onClick={onClick} />;
    case 'dread':
      return <DreadMascot size={size} trackMouse={trackMouse} className={className} onClick={onClick} />;
    case 'relay':
      return <RelayMascot size={size} trackMouse={trackMouse} className={className} onClick={onClick} />;
    default:
      return <QuibbleMascot size={size} trackMouse={trackMouse} className={className} onClick={onClick} />;
  }
};
