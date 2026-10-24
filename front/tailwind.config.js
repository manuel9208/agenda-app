/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx}",
  ],
    theme: {
        extend: {
            colors: {
            primario: 'var(--color-primario)',
            secundario: 'var(--color-secundario)',
            fondo: 'var(--color-fondo)',
            },
            fontFamily: {
            marca: 'var(--fuente-marca)',
            },
            keyframes: {
            fadeIn: { '0%': { opacity: 0 }, '100%': { opacity: 1 } },
            scaleIn: { '0%': { transform: 'scale(0.95)', opacity: 0 }, '100%': { transform: 'scale(1)', opacity: 1 } },
            },
            animation: {
            fadeIn: 'fadeIn 0.2s ease-out',
            scaleIn: 'scaleIn 0.2s ease-out',
            }
        },
    },
  plugins: [],
}