import { useEffect, useState } from "react";

import { Icon } from "../../components/Icon";

interface Props {
  label: string;
  placeholder: string;
  value: string;
  onSearch: (q: string) => void;
  /** Milliseconds to wait after typing stops. */
  delay?: number;
  autoFocus?: boolean;
}

export function SearchField({ label, placeholder, value, onSearch, delay = 250, autoFocus }: Props) {
  const [text, setText] = useState(value);

  useEffect(() => setText(value), [value]);

  useEffect(() => {
    if (text === value) return;
    const timer = setTimeout(() => onSearch(text), delay);
    return () => clearTimeout(timer);
  }, [text, value, onSearch, delay]);

  return (
    <label className="search">
      <Icon name="search" size={18} />
      <span className="visually-hidden">{label}</span>
      <input
        type="search"
        placeholder={placeholder}
        value={text}
        autoFocus={autoFocus}
        onChange={(e) => setText(e.target.value)}
      />
    </label>
  );
}
