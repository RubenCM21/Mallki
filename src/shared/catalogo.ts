// Ficha técnica de cada referencia (SKU) del catálogo homologado.
// Es la fuente de verdad para la homologación y para la ficha que ve el comprador.

export type Empaque = 'balde' | 'saco' | 'caja' | 'galonera' | 'bolsa' | 'paquete' | 'rollo';
export type Medida = 'g' | 'ml' | 'un' | 'cm' | 'm';

export interface Ficha {
  n: number;
  sku: string;
  subcategoria: string;
  /** Contenido total de la presentación, en la unidad base. */
  contenido: number;
  unidad: Medida;
  empaque: Empaque;
  pesoKg: number;
  /** Días de vida útil mínima que debe tener al llegar (0 = no vence). */
  vidaMinimaDias: number;
  almacenamiento: string;
  calidad: string;
  usos: string;
  /** Cómo llega el producto. */
  comoLlega: string;
}

export const FICHAS: readonly Ficha[] = [
  { n: 1, sku: 'ABA-ACE-VEG-BAL18L', subcategoria: 'Aceites y grasas', contenido: 18000, unidad: 'ml', empaque: 'balde', pesoKg: 16.8, vidaMinimaDias: 90,
    almacenamiento: 'Lugar fresco y sin sol directo; tapar después de usar.', calidad: 'Aceite vegetal comestible, sin olor rancio ni sedimentos.', usos: 'Frituras, salsas y cocina diaria.', comoLlega: 'Balde plástico de 18 L con tapa y precinto.' },
  { n: 2, sku: 'ABA-ARR-EXT-SAC50K', subcategoria: 'Granos', contenido: 50000, unidad: 'g', empaque: 'saco', pesoKg: 50, vidaMinimaDias: 90,
    almacenamiento: 'Sobre tarima, en lugar seco y ventilado.', calidad: 'Arroz extra, grano entero, sin impurezas ni humedad.', usos: 'Guarniciones, menús y chaufas.', comoLlega: 'Saco de 50 kg cosido y rotulado.' },
  { n: 3, sku: 'ABA-AZU-RUB-SAC50K', subcategoria: 'Azúcar', contenido: 50000, unidad: 'g', empaque: 'saco', pesoKg: 50, vidaMinimaDias: 90,
    almacenamiento: 'Seco y cerrado para evitar que se apelmace.', calidad: 'Azúcar rubia sin grumos húmedos.', usos: 'Bebidas, postres y panadería.', comoLlega: 'Saco de 50 kg con bolsa interior.' },
  { n: 4, sku: 'ABA-HAR-SPR-SAC50K', subcategoria: 'Harinas', contenido: 50000, unidad: 'g', empaque: 'saco', pesoKg: 50, vidaMinimaDias: 60,
    almacenamiento: 'Seco, fresco y lejos de olores fuertes.', calidad: 'Harina de trigo sin preparar, sin plagas ni humedad.', usos: 'Pan, masas y repostería.', comoLlega: 'Saco de 50 kg rotulado con lote.' },
  { n: 5, sku: 'ABA-SAL-YOD-SAC25K', subcategoria: 'Condimentos', contenido: 25000, unidad: 'g', empaque: 'saco', pesoKg: 25, vidaMinimaDias: 180,
    almacenamiento: 'Seco y cerrado.', calidad: 'Sal yodada de mesa, grano fino.', usos: 'Cocina y salmueras.', comoLlega: 'Saco de 25 kg con bolsa interior.' },
  { n: 6, sku: 'ABA-LEN-SAC50K', subcategoria: 'Menestras', contenido: 50000, unidad: 'g', empaque: 'saco', pesoKg: 50, vidaMinimaDias: 90,
    almacenamiento: 'Seco y ventilado, sobre tarima.', calidad: 'Lenteja limpia, tamaño uniforme.', usos: 'Menús, guisos y ensaladas.', comoLlega: 'Saco de 50 kg cosido.' },
  { n: 7, sku: 'ABA-FID-SPA-CJ20X500', subcategoria: 'Pastas', contenido: 10000, unidad: 'g', empaque: 'caja', pesoKg: 10.4, vidaMinimaDias: 120,
    almacenamiento: 'Seco; no apilar más de seis cajas.', calidad: 'Fideo spaghetti de sémola, sin roturas.', usos: 'Platos de pasta y sopas.', comoLlega: 'Caja con 20 paquetes de 500 g.' },
  { n: 8, sku: 'ABA-LEC-EVA-CJ48X400', subcategoria: 'Lácteos', contenido: 19200, unidad: 'g', empaque: 'caja', pesoKg: 22, vidaMinimaDias: 90,
    almacenamiento: 'Lugar fresco; revisar latas abolladas.', calidad: 'Latas sin abolladuras ni óxido.', usos: 'Postres, bebidas y salsas.', comoLlega: 'Caja con 48 latas de 400 g.' },
  { n: 9, sku: 'ABA-MAY-GAL3K8', subcategoria: 'Salsas', contenido: 3800, unidad: 'g', empaque: 'galonera', pesoKg: 4, vidaMinimaDias: 60,
    almacenamiento: 'Fresco; refrigerar una vez abierta.', calidad: 'Mayonesa sin separación de aceite.', usos: 'Cremas y salsas para pollería y sánguches.', comoLlega: 'Galonera sellada de 3.8 kg.' },
  { n: 10, sku: 'ABA-MAN-VEG-CJ20K', subcategoria: 'Aceites y grasas', contenido: 20000, unidad: 'g', empaque: 'caja', pesoKg: 20.5, vidaMinimaDias: 60,
    almacenamiento: 'Fresco, sin sol directo.', calidad: 'Manteca vegetal firme y sin olor.', usos: 'Panadería y frituras.', comoLlega: 'Caja de 20 kg con bolsa interior.' },
  { n: 11, sku: 'ABA-LEV-SEC-CJ20X500', subcategoria: 'Panificación', contenido: 10000, unidad: 'g', empaque: 'caja', pesoKg: 10.5, vidaMinimaDias: 90,
    almacenamiento: 'Fresco y seco; paquete abierto en refrigeración.', calidad: 'Levadura seca instantánea al vacío.', usos: 'Pan y masas fermentadas.', comoLlega: 'Caja con 20 paquetes al vacío de 500 g.' },
  { n: 12, sku: 'ABA-CAF-MOL-BOL1K', subcategoria: 'Café', contenido: 1000, unidad: 'g', empaque: 'bolsa', pesoKg: 1.05, vidaMinimaDias: 90,
    almacenamiento: 'Cerrado, seco y lejos de olores.', calidad: 'Café tostado molido en bolsa con válvula.', usos: 'Cafeterías y desayunos.', comoLlega: 'Bolsa de 1 kg sellada.' },
  { n: 13, sku: 'ENV-TAP-PP1LB-P50', subcategoria: 'Táperes', contenido: 50, unidad: 'un', empaque: 'paquete', pesoKg: 1.2, vidaMinimaDias: 0,
    almacenamiento: 'Limpio y cubierto.', calidad: 'Polipropileno apto para alimentos, tapa que cierra.', usos: 'Delivery y para llevar.', comoLlega: 'Paquete de 50 táperes con 50 tapas.' },
  { n: 14, sku: 'ENV-TAP-PP32OZ-P25', subcategoria: 'Táperes', contenido: 25, unidad: 'un', empaque: 'paquete', pesoKg: 1.1, vidaMinimaDias: 0,
    almacenamiento: 'Limpio y cubierto.', calidad: 'Polipropileno apto para alimentos, 32 oz.', usos: 'Sopas, caldos y porciones grandes.', comoLlega: 'Paquete de 25 con tapa.' },
  { n: 15, sku: 'ENV-BAG-1LB-P50', subcategoria: 'Biodegradables', contenido: 50, unidad: 'un', empaque: 'paquete', pesoKg: 1.4, vidaMinimaDias: 0,
    almacenamiento: 'Seco.', calidad: 'Bagazo de caña compostable, resistente a grasa.', usos: 'Comida caliente para llevar.', comoLlega: 'Paquete de 50 envases con bisagra.' },
  { n: 16, sku: 'ENV-VAS-PAP12-P50', subcategoria: 'Vasos y tapas', contenido: 50, unidad: 'un', empaque: 'paquete', pesoKg: 0.8, vidaMinimaDias: 0,
    almacenamiento: 'Seco y sin aplastar.', calidad: 'Vaso de papel de 12 oz para bebidas calientes.', usos: 'Café y bebidas para llevar.', comoLlega: 'Manga de 50 vasos.' },
  { n: 17, sku: 'ENV-TAP-VAS12-P50', subcategoria: 'Vasos y tapas', contenido: 50, unidad: 'un', empaque: 'paquete', pesoKg: 0.3, vidaMinimaDias: 0,
    almacenamiento: 'Seco.', calidad: 'Tapa compatible con vaso de 12 oz.', usos: 'Bebidas para llevar.', comoLlega: 'Manga de 50 tapas.' },
  { n: 18, sku: 'ENV-BOL-KRA-ASA-P100', subcategoria: 'Bolsas', contenido: 100, unidad: 'un', empaque: 'paquete', pesoKg: 3, vidaMinimaDias: 0,
    almacenamiento: 'Seco.', calidad: 'Papel kraft con asa reforzada.', usos: 'Delivery y mostrador.', comoLlega: 'Paquete de 100 bolsas.' },
  { n: 19, sku: 'ENV-BOL-KRA-SIN-P100', subcategoria: 'Bolsas', contenido: 100, unidad: 'un', empaque: 'paquete', pesoKg: 2, vidaMinimaDias: 0,
    almacenamiento: 'Seco.', calidad: 'Papel kraft sin asa.', usos: 'Panadería y mostrador.', comoLlega: 'Paquete de 100 bolsas.' },
  { n: 20, sku: 'ENV-CAJ-POL14-P100', subcategoria: 'Cajas', contenido: 100, unidad: 'un', empaque: 'paquete', pesoKg: 5, vidaMinimaDias: 0,
    almacenamiento: 'Seco, sin peso encima.', calidad: 'Cartón con recubrimiento antigrasa.', usos: 'Cuarto de pollo a la brasa.', comoLlega: 'Paquete de 100 cajas plegadas.' },
  { n: 21, sku: 'ENV-CAJ-TOR20-P25', subcategoria: 'Cajas', contenido: 25, unidad: 'un', empaque: 'paquete', pesoKg: 2.5, vidaMinimaDias: 0,
    almacenamiento: 'Seco, sin peso encima.', calidad: 'Cartón firme de 20 × 20 cm.', usos: 'Tortas y postres.', comoLlega: 'Paquete de 25 cajas plegadas.' },
  { n: 22, sku: 'ENV-TEN-MAD-P100', subcategoria: 'Cubiertos', contenido: 100, unidad: 'un', empaque: 'paquete', pesoKg: 0.5, vidaMinimaDias: 0,
    almacenamiento: 'Seco.', calidad: 'Madera lisa, sin astillas.', usos: 'Para llevar y delivery.', comoLlega: 'Paquete de 100 tenedores.' },
  { n: 23, sku: 'ENV-SER-PAP-P300', subcategoria: 'Papeles', contenido: 300, unidad: 'un', empaque: 'paquete', pesoKg: 0.6, vidaMinimaDias: 0,
    almacenamiento: 'Seco y cubierto.', calidad: 'Papel suave y absorbente.', usos: 'Mesa y delivery.', comoLlega: 'Paquete de 300 servilletas.' },
  { n: 24, sku: 'ENV-PAP-ALU30-R100', subcategoria: 'Films y papeles', contenido: 100, unidad: 'm', empaque: 'rollo', pesoKg: 1.5, vidaMinimaDias: 0,
    almacenamiento: 'Seco; evitar golpes en los bordes.', calidad: 'Aluminio grado alimentos, 30 cm de ancho.', usos: 'Cocción y conservación.', comoLlega: 'Rollo de 100 m en caja.' },
  { n: 25, sku: 'ENV-PAP-ANT-P100', subcategoria: 'Films y papeles', contenido: 100, unidad: 'un', empaque: 'paquete', pesoKg: 0.4, vidaMinimaDias: 0,
    almacenamiento: 'Seco y plano.', calidad: 'Papel antigrasa apto para contacto con alimentos.', usos: 'Sánguches, hamburguesas y frituras.', comoLlega: 'Paquete de 100 hojas de 30 × 30 cm.' },
];

export const ficha = (n: number) => FICHAS.find((item) => item.n === n) || null;

/** Precio por unidad de consumo para comparar presentaciones: por kg, litro, unidad o metro. */
export function precioPorMedida(precio: number, n: number, propia?: { content?: number; unit?: string }): { valor: number; medida: string } | null {
  // Las referencias creadas después traen su contenido en la base de datos.
  const f = ficha(n) ?? (propia?.content && propia.unit ? { contenido: propia.content, unidad: propia.unit } : null);
  if (!f) return null;
  if (f.unidad === 'g') return { valor: Math.round(precio / (f.contenido / 1000)), medida: 'kg' };
  if (f.unidad === 'ml') return { valor: Math.round(precio / (f.contenido / 1000)), medida: 'L' };
  if (f.unidad === 'm') return { valor: Math.round(precio / f.contenido), medida: 'm' };
  return { valor: Math.round(precio / f.contenido), medida: 'unidad' };
}
