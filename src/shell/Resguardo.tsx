// Si una pantalla falla, el resto de Mallki sigue funcionando y la persona sabe qué hacer.
import { Component, type ReactNode } from 'react';

export class Resguardo extends Component<{ children: ReactNode }, { fallo: boolean }> {
  state = { fallo: false };
  static getDerivedStateFromError() { return { fallo: true }; }
  render() {
    if (!this.state.fallo) return this.props.children;
    return <div role="alert" className="tarjeta mx-auto mt-6 max-w-lg p-6 text-center">
      <h1 className="text-[20px]">No pudimos mostrar esta pantalla</h1>
      <p className="mt-2 text-piedra">Tus datos guardados siguen ahí. Vuelve a cargar y, si se repite, avísanos desde Ayuda.</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <button type="button" className="btn-primario" onClick={() => window.location.reload()}>Volver a cargar</button>
        <a className="btn-secundario" href="#/">Ir al inicio</a>
      </div>
    </div>;
  }
}
