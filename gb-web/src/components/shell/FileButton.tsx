import { useRef, type ButtonHTMLAttributes } from 'react';

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'type'> & { accept?: string; multiple?: boolean; onFiles: (files: File[]) => void };

/**
 * Keep the native file input directly over the styled button. Some Android TV
 * browsers refuse to open a picker when a hidden input is activated with click().
 */
export function FileButton({ accept, multiple, onFiles, ...button }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const disabled = !!button['aria-disabled'];
  return (
    <span style={{ position: 'relative', display: 'inline-flex', maxWidth: '100%' }}>
      <button type="button" {...button} tabIndex={-1} aria-hidden="true" />
      <input
        ref={input}
        type="file"
        accept={accept}
        multiple={multiple}
        aria-label={typeof button['aria-label'] === 'string' ? button['aria-label'] : 'Choose file'}
        disabled={disabled}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }}
        onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; if (files.length) onFiles(files); }}
      />
    </span>
  );
}
