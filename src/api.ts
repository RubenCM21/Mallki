export type Role = 'buyer' | 'supplier' | 'admin';
export interface Account { id: string; name: string; business: string; role: Role; assistance: boolean; founder_no: number | null }

export async function api<T = unknown>(path: string, body?: object, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch('/api' + path, {
      signal,
      ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error('Sin conexión. Revisa tu internet y vuelve a intentar.');
  }
  // Una respuesta cortada a medias (por ejemplo, al cambiar de pantalla) no es una respuesta vacía.
  const data = await response.json().catch((error) => {
    if (signal?.aborted) throw error;
    if (response.ok) throw new Error('La respuesta llegó incompleta. Vuelve a intentar.');
    return {};
  });
  if (!response.ok) throw new Error((data as { error?: string }).error || 'No se pudo completar la operación.');
  return data as T;
}
