import clsx from "clsx";
import styles from "./Input.module.css";

type Props = {
  name: string;
  defaultValue?: string;
  placeholder?: string;
  required?: boolean;
  type?: "text" | "month" | "date";
  /** Beløpsfelt: tall i monospace, høyrejustert og numerisk tastatur. */
  amount?: boolean;
  invalid?: boolean;
  label?: string;
  id?: string;
};

export function Input({ name, defaultValue, placeholder, required, type = "text", amount = false, invalid = false, label, id }: Props) {
  return (
    <input
      className={clsx(styles.input, amount && styles.numeric, invalid && styles.invalid)}
      id={id}
      name={name}
      type={type}
      defaultValue={defaultValue}
      placeholder={placeholder}
      required={required}
      inputMode={amount ? "decimal" : undefined}
      autoComplete="off"
      aria-invalid={invalid || undefined}
      aria-label={label}
    />
  );
}
