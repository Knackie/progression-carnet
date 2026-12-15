'use client';

import { DISCIPLINES, Discipline } from '@/lib/disciplines';

interface DisciplinePickerProps {
  value: Discipline;
  onChange: (value: Discipline) => void;
  label?: string;
  labelClassName?: string;
  accent?: 'blue' | 'amber';
}

const ACCENTS = {
  blue: { on: 'bg-blue-600 text-white border-blue-600', off: 'bg-white text-blue-900 border-blue-300 hover:bg-blue-50' },
  amber: { on: 'bg-amber-500 text-white border-amber-500', off: 'bg-white text-amber-900 border-amber-300 hover:bg-amber-50' },
};

export default function DisciplinePicker({
  value,
  onChange,
  label = 'Discipline',
  labelClassName = 'block text-sm font-bold text-blue-900 mb-2',
  accent = 'blue',
}: DisciplinePickerProps) {
  const colors = ACCENTS[accent];
  return (
    <div>
      {label && <span className={labelClassName}>{label}</span>}
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={label || 'Discipline'}>
        {DISCIPLINES.map(d => (
          <button
            key={d.value}
            type="button"
            role="radio"
            aria-checked={value === d.value}
            onClick={() => onChange(d.value)}
            className={`px-2 py-2.5 rounded-lg border-2 font-semibold text-sm transition ${value === d.value ? colors.on : colors.off}`}
          >
            {d.label}
          </button>
        ))}
      </div>
    </div>
  );
}
