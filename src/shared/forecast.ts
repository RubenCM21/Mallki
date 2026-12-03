// Pronóstico explicable: suavizado exponencial con tendencia amortiguada (Holt), banda de error y
// acierto medido contra el pasado. La presión externa (clima, mercado mundial, transporte) se suma aparte
// y se muestra separada, para que se vea cuánto viene de la historia y cuánto del entorno.

export interface Punto { valor: number; bajo: number; alto: number }

export interface Pronostico {
  puntos: Punto[];
  /** Error absoluto medio de pronosticar una semana adelante, en porcentaje. */
  errorMedio: number | null;
  /** Porcentaje de semanas en que el pronóstico quedó a ±5 % del valor real. */
  acierto: number | null;
  pruebas: number;
}

const ALFA = 0.5;
const BETA = 0.3;
const AMORTIGUA = 0.85;

function ajustar(serie: readonly number[]) {
  let nivel = serie[0];
  let tendencia = serie.length > 1 ? serie[1] - serie[0] : 0;
  const errores: number[] = [];
  for (let i = 1; i < serie.length; i += 1) {
    const previsto = nivel + AMORTIGUA * tendencia;
    errores.push(serie[i] - previsto);
    const anterior = nivel;
    nivel = ALFA * serie[i] + (1 - ALFA) * previsto;
    tendencia = BETA * (nivel - anterior) + (1 - BETA) * AMORTIGUA * tendencia;
  }
  return { nivel, tendencia, errores };
}

export function pronosticar(serie: readonly number[], horizonte = 8, presionPctSemana = 0): Pronostico {
  if (serie.length < 4) return { puntos: [], errorMedio: null, acierto: null, pruebas: 0 };
  const { nivel, tendencia, errores } = ajustar(serie);
  const desvio = Math.sqrt(errores.reduce((a, e) => a + e * e, 0) / Math.max(1, errores.length));
  const puntos: Punto[] = [];
  let acumulada = 0;
  for (let h = 1; h <= horizonte; h += 1) {
    acumulada += AMORTIGUA ** h * tendencia;
    const valor = Math.max(0, (nivel + acumulada) * (1 + (presionPctSemana * h) / 100));
    const margen = 1.28 * desvio * Math.sqrt(h) + valor * 0.004 * h;
    puntos.push({ valor: Math.round(valor), bajo: Math.max(0, Math.round(valor - margen)), alto: Math.round(valor + margen) });
  }
  const prueba = acierto(serie);
  return { puntos, ...prueba };
}

/** Repite el pronóstico a una semana usando solo datos anteriores a cada semana. */
export function acierto(serie: readonly number[]): { errorMedio: number | null; acierto: number | null; pruebas: number } {
  const desde = Math.max(6, serie.length - 12);
  let suma = 0;
  let dentro = 0;
  let n = 0;
  for (let i = desde; i < serie.length; i += 1) {
    const { nivel, tendencia } = ajustar(serie.slice(0, i));
    const previsto = nivel + AMORTIGUA * tendencia;
    const error = Math.abs(previsto - serie[i]) / serie[i];
    suma += error;
    if (error <= 0.05) dentro += 1;
    n += 1;
  }
  if (!n) return { errorMedio: null, acierto: null, pruebas: 0 };
  return { errorMedio: Math.round((suma / n) * 1000) / 10, acierto: Math.round((dentro / n) * 100), pruebas: n };
}

export function variacion(serie: readonly number[], semanas: number): number | null {
  if (serie.length <= semanas) return null;
  const antes = serie[serie.length - 1 - semanas];
  return antes ? Math.round(((serie[serie.length - 1] - antes) / antes) * 1000) / 10 : null;
}
