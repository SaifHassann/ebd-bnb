import { useId } from 'react';
export function Input({ id, label, error, hint, ...props }) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const helpId = `${inputId}-help`;
  return (
    <div className="field">
      <label htmlFor={inputId}>{label}</label>
      <input
        className="ui-control"
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? helpId : undefined}
        {...props}
      />
      {(error || hint) && (
        <p id={helpId} className={error ? 'field-error' : 'muted'}>
          {error || hint}
        </p>
      )}
    </div>
  );
}
