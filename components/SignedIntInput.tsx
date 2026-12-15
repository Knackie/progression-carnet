'use client';

interface SignedIntInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  buttonClassName?: string;
  ariaLabel?: string;
}

// Le clavier numérique des téléphones n'a pas de touche "−" : un bouton bascule le signe.
export default function SignedIntInput({
  value,
  onChange,
  placeholder,
  className = '',
  buttonClassName = '',
  ariaLabel,
}: SignedIntInputProps) {
  const negative = value.startsWith('-');

  const toggleSign = () => onChange(negative ? value.slice(1) : `-${value}`);

  return (
    <div className="flex gap-2 flex-1 min-w-0">
      <button
        type="button"
        onClick={toggleSign}
        aria-pressed={negative}
        aria-label="Changer le signe (plus ou moins)"
        title="Changer le signe"
        className={`shrink-0 w-12 rounded-lg border-2 font-black text-xl transition ${
          negative ? 'bg-red-100 border-red-400 text-red-700' : 'bg-green-100 border-green-400 text-green-700'
        } ${buttonClassName}`}
      >
        {negative ? '−' : '+'}
      </button>
      <input
        type="text"
        inputMode="numeric"
        value={negative ? value.slice(1) : value}
        onChange={e => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
          onChange(negative && digits !== '' ? `-${digits}` : negative ? '-' : digits);
        }}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={`w-full min-w-0 ${className}`}
      />
    </div>
  );
}
