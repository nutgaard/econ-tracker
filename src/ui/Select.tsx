import styles from "./Input.module.css";

type Props = { name: string; options: readonly { value: string; label: string }[]; defaultValue?: string };

export function Select({ name, options, defaultValue }: Props) {
  return (
    <select className={styles.input} name={name} defaultValue={defaultValue}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
