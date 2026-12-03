import { MAX_CLAIM_PHOTO_BYTES } from '../shared/reglas.ts';

export const FORMATOS_FOTO = 'image/jpeg,image/png,image/webp';

/** Reduce la foto en el navegador y devuelve el JPEG en base64 (hasta 256 KB). */
export async function codificarFoto(file: File) {
  if (!FORMATOS_FOTO.split(',').includes(file.type)) throw new Error('Selecciona una foto JPG, PNG o WebP.');
  if (file.size > 20 * 1024 * 1024) throw new Error('Selecciona una foto de hasta 20 MB.');
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error('La foto no se pudo abrir. Selecciona otra imagen.');
  }
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('El navegador no pudo preparar la foto.');
    const maximo = 4 * Math.floor(MAX_CLAIM_PHOTO_BYTES / 3);
    for (const lado of [1200, 900, 600]) {
      const escala = Math.min(1, lado / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * escala));
      canvas.height = Math.max(1, Math.round(image.height * escala));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL('image/jpeg', 0.78);
      const prefijo = 'data:image/jpeg;base64,';
      if (data.startsWith(prefijo) && data.length - prefijo.length <= maximo) return data.slice(prefijo.length);
    }
    throw new Error('La foto es demasiado grande después de comprimirla. Selecciona otra imagen.');
  } finally {
    image.close();
  }
}
