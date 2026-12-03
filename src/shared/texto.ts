// Plurales en castellano para los textos que arma el servidor y la interfaz.
export const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);
export const contar = (n: number, uno: string, varios: string) => `${n} ${plural(n, uno, varios)}`;
