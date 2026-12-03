import type { Config } from 'tailwindcss';

// Paleta propia de Mallki: verde de marca para la estructura y las acciones,
// maíz solo para el Plan Predictivo, y colores de estado reservados.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      blanco: '#FFFFFF',
      papel: '#F4F6F3',
      linea: '#DFE5E0',
      piedra: '#56645C',
      tinta: '#15201A',
      mallki: {
        50: '#EEF6F1', 100: '#D8EBDF', 200: '#B3D7C1', 300: '#84BC9B', 400: '#559C74',
        500: '#357F58', 600: '#1F5F3F', DEFAULT: '#1F5F3F', 700: '#1A4F35', 800: '#153F2B',
        900: '#0F2E20', 950: '#0A2016',
      },
      maiz: { 50: '#FDF6E7', 100: '#FAEBC5', 300: '#F2C66B', 500: '#D9971E', 600: '#B57A12', 800: '#7A5210' },
      verde: { DEFAULT: '#15803D', suave: '#E7F5EC' },
      ambar: { DEFAULT: '#B45309', suave: '#FCF0E1' },
      rojo: { DEFAULT: '#B91C1C', suave: '#FBEAEA' },
      azul: { DEFAULT: '#1D5FA8', suave: '#E8F0FA' },
    },
    fontFamily: {
      sans: ['Inter', 'system-ui', 'Arial', 'sans-serif'],
      titulo: ['"Bricolage Grotesque Variable"', 'Inter', 'system-ui', 'sans-serif'],
    },
    extend: {
      boxShadow: {
        tarjeta: '0 1px 2px rgba(15,46,32,.05), 0 0 0 1px #DFE5E0',
        alzada: '0 14px 34px -18px rgba(15,46,32,.35), 0 0 0 1px #DFE5E0',
        flotante: '0 22px 60px -20px rgba(10,32,22,.45)',
      },
      borderRadius: { tarjeta: '14px', control: '10px' },
      keyframes: {
        entra: { from: { opacity: '0', transform: 'translateY(10px)' }, to: { opacity: '1', transform: 'none' } },
        desliza: { from: { transform: 'translateX(100%)' }, to: { transform: 'none' } },
        sube: { from: { transform: 'translateY(100%)' }, to: { transform: 'none' } },
        aparece: { from: { opacity: '0' }, to: { opacity: '1' } },
        brinco: { '0%': { transform: 'scale(1)' }, '40%': { transform: 'scale(1.35)' }, '100%': { transform: 'scale(1)' } },
        brillo: { '0%': { backgroundPosition: '-400px 0' }, '100%': { backgroundPosition: '400px 0' } },
        pulso: { '0%,100%': { boxShadow: '0 0 0 0 rgba(185,28,28,.45)' }, '60%': { boxShadow: '0 0 0 7px rgba(185,28,28,0)' } },
      },
      animation: {
        entra: 'entra .45s cubic-bezier(.2,.7,.2,1) both',
        desliza: 'desliza .28s cubic-bezier(.2,.8,.2,1) both',
        sube: 'sube .28s cubic-bezier(.2,.8,.2,1) both',
        aparece: 'aparece .2s ease both',
        brinco: 'brinco .45s ease',
        brillo: 'brillo 1.3s linear infinite',
        pulso: 'pulso 1.8s ease-out 3',
      },
    },
  },
  plugins: [],
} satisfies Config;
