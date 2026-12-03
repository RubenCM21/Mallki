// El plan gratuito de D1 admite 50 consultas por petición y un `batch` cuenta como una sola.
// Aquí las lecturas que se piden a la vez (por ejemplo dentro de un Promise.all) viajan juntas.
// Las escrituras no se agrupan: antes de ejecutarlas se envían las lecturas pendientes,
// así se respeta el orden en que el código las pidió.

export function agruparLecturas(db) {
  let cola = [];

  const enviar = () => {
    const lote = cola;
    cola = [];
    if (!lote.length) return;
    const respuesta = lote.length === 1
      ? lote[0].sentencia.all().then((resultado) => [resultado])
      : db.batch(lote.map((x) => x.sentencia));
    respuesta.then(
      (resultados) => lote.forEach((x, i) => x.resolver(resultados[i])),
      (error) => lote.forEach((x) => x.rechazar(error)),
    );
  };

  const leer = (sentencia) => new Promise((resolver, rechazar) => {
    // setTimeout corre después de las microtareas: todo lo que ya estaba listo para pedirse entra en el lote.
    if (!cola.length) setTimeout(enviar, 0);
    cola.push({ sentencia, resolver, rechazar });
  });

  const envolver = (sentencia) => ({
    sentencia,
    bind: (...valores) => envolver(sentencia.bind(...valores)),
    all: () => leer(sentencia),
    first: async () => (await leer(sentencia)).results[0] ?? null,
    run: () => { enviar(); return sentencia.run(); },
  });

  return {
    prepare: (sql) => envolver(db.prepare(sql)),
    batch: (sentencias) => { enviar(); return db.batch(sentencias.map((s) => s.sentencia)); },
  };
}
