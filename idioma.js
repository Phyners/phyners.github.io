// Encargo 24: la web de Firme en español y en inglés. Cada página dice dónde está
// su pareja en el otro idioma (<link rel="alternate" hreflang>). Este archivo lleva
// a ella cuando toca, con la misma regla que la app: español si el primer idioma
// del navegador es español (de cualquier país); inglés con cualquier otro.
// Si la persona elige un idioma con el enlace de arriba («English» / «Español»),
// se respeta y se recuerda en este navegador. No se conecta a nada ni manda nada:
// la política de seguridad de la página lo prohíbe.
(function () {
  'use strict';
  var CLAVE = 'firme-idioma';
  var actual = document.documentElement.lang === 'en' ? 'en' : 'es';

  function recordar(idioma) {
    try {
      localStorage.setItem(CLAVE, idioma);
    } catch (e) {
      // Sin almacenamiento (modo privado): se elige otra vez la próxima vez.
    }
  }

  function guardado() {
    try {
      var valor = localStorage.getItem(CLAVE);
      return valor === 'es' || valor === 'en' ? valor : null;
    } catch (e) {
      return null;
    }
  }

  function delNavegador() {
    var lista =
      navigator.languages && navigator.languages.length
        ? navigator.languages
        : [navigator.language || 'es'];
    return /^es(-|$)/i.test(String(lista[0])) ? 'es' : 'en';
  }

  // Elegido con el enlace de arriba (?lang=es o ?lang=en): manda y se recuerda.
  var elegido = /[?&]lang=(es|en)(&|$)/.exec(location.search);
  if (elegido) {
    recordar(elegido[1]);
    return;
  }

  var quiere = guardado() || delNavegador();
  if (quiere === actual) return;
  var pareja = document.querySelector('link[rel="alternate"][hreflang="' + quiere + '"]');
  if (pareja && pareja.href) location.replace(pareja.href + location.hash);
})();
