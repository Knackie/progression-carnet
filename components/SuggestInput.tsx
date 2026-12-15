'use client';

import { useId, useState } from 'react';
import { filterSuggestions, normalizeKey } from '@/lib/suggestions';

interface SuggestInputProps {
  value: string;
  onChange: (value: string) => void;
  // Valeurs déjà utilisées auparavant
  suggestions: string[];
  // Valeurs déjà choisies dans les autres champs du même formulaire
  exclude?: string[];
  placeholder?: string;
  className?: string;
}

/**
 * Champ libre qui propose ce qui a déjà été saisi : choisir une proposition évite d'avoir
 * « revers » et « revers à travailler » comptés comme deux points différents.
 * Une valeur nouvelle reste possible : elle s'ajoute à la liste pour les prochaines fois.
 */
export default function SuggestInput({ value, onChange, suggestions, exclude = [], placeholder, className = '' }: SuggestInputProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const trimmed = value.trim();
  const options = filterSuggestions(suggestions, value, exclude);
  const isKnown = suggestions.some(s => normalizeKey(s) === normalizeKey(trimmed));
  const showNew = trimmed !== '' && !isKnown;
  const visible = open && (options.length > 0 || showNew);

  const choose = (label: string) => {
    onChange(label);
    setOpen(false);
    setActive(-1);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (!visible || options.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive(i => (i + 1) % options.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(i => (i <= 0 ? options.length - 1 : i - 1));
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      choose(options[active]);
    }
  };

  const onBlur = () => {
    setOpen(false);
    setActive(-1);
    // « Revers » retapé à la main reprend l'orthographe déjà enregistrée
    const known = suggestions.find(s => normalizeKey(s) === normalizeKey(trimmed));
    if (known && known !== value) onChange(known);
  };

  return (
    <div className="relative">
      <input
        type="text"
        value={value}
        onChange={e => {
          onChange(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={visible}
        aria-controls={listId}
        aria-autocomplete="list"
        className={className}
      />
      {visible && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 z-30 mt-1 max-h-56 overflow-y-auto rounded-lg border-2 border-gray-200 bg-white shadow-xl text-gray-800"
        >
          {options.map((label, i) => (
            <li
              key={label}
              role="option"
              aria-selected={i === active}
              // mousedown (et non click) pour choisir avant que le champ perde le focus
              onMouseDown={e => {
                e.preventDefault();
                choose(label);
              }}
              className={`cursor-pointer px-4 py-2.5 text-sm font-semibold ${i === active ? 'bg-indigo-100' : 'hover:bg-indigo-50'}`}
            >
              {label}
            </li>
          ))}
          {showNew && (
            <li
              role="option"
              aria-selected={false}
              onMouseDown={e => {
                e.preventDefault();
                choose(trimmed);
              }}
              className="cursor-pointer border-t border-gray-200 px-4 py-2.5 text-sm text-gray-600 hover:bg-green-50"
            >
              ➕ Ajouter <strong className="text-gray-800">« {trimmed} »</strong> à la liste
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
