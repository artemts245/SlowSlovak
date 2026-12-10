// Tailwind CSS v3 – konfigurácia (predtým bola inline v index.html pre CDN verziu).
// Výstup sa generuje do Web/tailwind.css – v GitHub Actions pri každom nasadení
// a lokálne príkazom z README v tomto priečinku.
module.exports = {
  content: ['./Web/**/*.html', './Web/*.js'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        serif: ['Fraunces', 'serif'],
      },
      colors: {
        cream: '#FAF8F5',
        warmgray: '#F2ECE4',
        indigoDark: '#1E1B4B',
        terracotta: '#D95D39',
        terracottaHover: '#B84A29',
        amberWarm: '#F59E0B',
        sage: '#059669'
      }
    }
  }
};
