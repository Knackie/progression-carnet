'use client';

import Link from 'next/link';
import SignedIntInput from './SignedIntInput';

interface PointsDeltaInputProps {
  value: string;
  onChange: (value: string) => void;
  sport?: 'badminton' | 'chess';
}

export default function PointsDeltaInput({ value, onChange, sport = 'badminton' }: PointsDeltaInputProps) {
  const chess = sport === 'chess';
  return (
    <div>
      <label className="block text-sm font-bold text-orange-900 mb-2">{chess ? 'Variation d’Elo' : 'Points de classement'}</label>
      <div className="flex gap-2">
        <SignedIntInput
          value={value}
          onChange={onChange}
          placeholder={chess ? 'ex : 8 (− si perdu)' : 'ex : 32 (− si perdu)'}
          className="px-4 py-3 rounded-lg border-2 border-orange-300 bg-white text-orange-900 font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
          buttonClassName="py-3"
        />
        <Link
          href="/dashboard/calculator"
          className="shrink-0 px-3 py-3 rounded-lg border-2 border-orange-300 text-orange-900 font-semibold hover:bg-orange-100"
          title="Calculer les points"
        >
          🧮
        </Link>
      </div>
    </div>
  );
}

export const parsePointsDelta = (value: string) => (value === '' || value === '-' ? null : Number(value));
