/** Setter sammen CSS-klasser og hopper over de som er av. */
export const classNames = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");
