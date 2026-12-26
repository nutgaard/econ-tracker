/** En celle slik den står i regnearket: tall, tekst eller tom. Formler er erstattet med resultatet. */
export type Celle = number | string | null;

/** Et ark som rader av celler, med rad og kolonne fra 0 (A1 er [0][0]). */
export type Rutenett = Celle[][];
