// Encargo 24: las páginas de respaldo de los enlaces (rutina y receta) van en un
// solo sitio para los dos idiomas, porque la app comparte siempre la misma
// dirección. Este archivo elige el idioma con la misma regla que la app (español si
// el primer idioma del navegador es español; inglés con cualquier otro) o con el
// que la persona eligió (?lang=es / ?lang=en, recordado en este navegador), y, en
// inglés, cambia los textos de la página por los de sus atributos `data-en`
// (y `data-en-href`, `data-en-aria-label`, y `data-en-title` y
// `data-en-description` en <html>). Deja el idioma en `window.FIRME_IDIOMA` para
// el script de la página. No se conecta a nada: la política de seguridad lo prohíbe.
(function () {
  'use strict';
  var CLAVE = 'firme-idioma';

  function recordar(idioma) {
    try {
      localStorage.setItem(CLAVE, idioma);
    } catch (e) {
      // Sin almacenamiento (modo privado): no pasa nada.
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

  var elegido = /[?&]lang=(es|en)(&|$)/.exec(location.search);
  if (elegido) recordar(elegido[1]);
  var idioma = elegido ? elegido[1] : guardado() || delNavegador();
  window.FIRME_IDIOMA = idioma;

  var raiz = document.documentElement;
  if (idioma === 'en') {
    raiz.lang = 'en';
    if (raiz.getAttribute('data-en-title')) document.title = raiz.getAttribute('data-en-title');
    var descripcion = document.querySelector('meta[name="description"]');
    if (descripcion && raiz.getAttribute('data-en-description')) {
      descripcion.setAttribute('content', raiz.getAttribute('data-en-description'));
    }
    // Textos escritos a mano en esta web (nunca lo que trae el enlace).
    Array.prototype.forEach.call(document.querySelectorAll('[data-en]'), function (el) {
      el.innerHTML = el.getAttribute('data-en');
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-en-href]'), function (el) {
      el.setAttribute('href', el.getAttribute('data-en-href'));
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-en-aria-label]'), function (el) {
      el.setAttribute('aria-label', el.getAttribute('data-en-aria-label'));
    });
  }

  // El enlace al otro idioma, arriba a la derecha; conserva lo de detrás del «#».
  var cabecera = document.querySelector('.cabecera');
  if (cabecera) {
    var otro = idioma === 'en' ? 'es' : 'en';
    var enlace = document.createElement('a');
    enlace.className = 'idioma';
    enlace.href = location.pathname + '?lang=' + otro + location.hash;
    enlace.hreflang = otro;
    enlace.lang = otro;
    enlace.textContent = otro === 'en' ? 'English' : 'Español';
    enlace.setAttribute(
      'aria-label',
      otro === 'en' ? 'Read this page in English' : 'Leer esta página en español',
    );
    cabecera.appendChild(enlace);
  }
})();
