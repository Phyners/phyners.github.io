/*
 * Una semana de una tabla de constancia en el navegador (encargo 29, diseño
 * 3.7 y 5.2).
 *
 * Lee lo que va detrás del `#` del enlace, solo aquí: no se conecta a nada
 * (la política de contenido de la página lo prohíbe), no guarda nada y no usa
 * cookies. Valida la semana como la app (motor `enlaces`, `leerEnlaceTabla`:
 * las mismas claves y nada más, la versión, la caducidad de 21 días, el largo
 * de 800, los nombres limpios y la semana en lunes). Una semana **solo lleva
 * constancia**: nunca peso, calorías, medidas, kilos, notas ni la meta; con una
 * clave de más no se enseña.
 *
 * Formato: base64url de {"v":1,"c":"AAAA-MM-DD","x":"AAAA-MM-DD","d":<semana>},
 * con <semana> = {"version":1,"tabla":{"id","nombre"},"hilo","nombre","semana",
 * "datos":{"descanso","dias","llego","semanas"}}.
 */
(function () {
  'use strict';

  var BASE = 'https://phyners.github.io/firme/tabla#';
  var VERSION_ENLACE = 1;
  var VERSION_TABLA = 1;
  var LARGO_MAXIMO_ENLACE = 16000;
  var LARGO_MAXIMO = 800;
  var DIAS_CADUCIDAD = 21;
  var DIAS_FUTURO_TOLERADOS = 1;
  var DIAS_SEMANA = 7;
  var SEMANAS_VENTANA = 4;
  var NOMBRE = { min: 1, max: 40 };
  var HILO = /^[A-Za-z0-9_-]{8,64}$/;
  var FECHA = /^\d{4}-\d{2}-\d{2}$/;
  // El 1-1-1970 fue jueves: un lunes es el día 4 de cada 7.
  var LUNES = 4;

  // Lo invisible que no puede llevar un nombre (control, formato, bidi y
  // separadores) y los montones de acentos, como el motor. Un navegador sin
  // `\p{…}` usa la lista de la página de pareja.
  var INVISIBLE;
  var MARCAS;
  try {
    INVISIBLE = new RegExp('[\\p{Cc}\\p{Cf}\\p{Zl}\\p{Zp}]', 'u');
    MARCAS = new RegExp('\\p{M}{3}', 'u');
  } catch (e) {
    INVISIBLE =
      /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/;
    MARCAS = /[\u0300-\u036f]{3}/;
  }

  var TEXTOS = {
    es: {
      meses: [
        'enero',
        'febrero',
        'marzo',
        'abril',
        'mayo',
        'junio',
        'julio',
        'agosto',
        'septiembre',
        'octubre',
        'noviembre',
        'diciembre',
      ],
      errores: {
        roto: 'Este enlace está incompleto o ha cambiado por el camino. Pide que te lo vuelvan a enviar.',
        caducado: 'Este enlace ya ha caducado.',
        version_nueva:
          'Este enlace es de una versión de Firme más nueva. Ábrelo en Firme actualizada.',
        del_futuro:
          'La fecha del enlace no cuadra con la de tu teléfono. Revisa la fecha y la hora y ábrelo otra vez.',
      },
      dia: function (d, mes) {
        return d + ' de ' + mes;
      },
      tabla: function (n) {
        return '«' + n + '»';
      },
      semana: function (nombre, fecha, dias) {
        return nombre + ', semana del ' + fecha + ': ' + dias + (dias === 1 ? ' día.' : ' días.');
      },
      descanso: function (nombre, fecha) {
        return nombre + ', semana del ' + fecha + ': semana de descanso.';
      },
      // Lo fijo de la página ya está en el HTML, en español.
      pagina: null,
    },
    en: {
      meses: [
        'January',
        'February',
        'March',
        'April',
        'May',
        'June',
        'July',
        'August',
        'September',
        'October',
        'November',
        'December',
      ],
      errores: {
        roto: 'This link is incomplete or changed along the way. Ask for it to be sent again.',
        caducado: 'This link has expired.',
        version_nueva: 'This link is from a newer version of Firme. Open it in an updated Firme.',
        del_futuro:
          "The link's date doesn't match your phone's. Check the date and time and open it again.",
      },
      dia: function (d, mes) {
        return mes + ' ' + d;
      },
      tabla: function (n) {
        return '“' + n + '”';
      },
      semana: function (nombre, fecha, dias) {
        return nombre + ', week of ' + fecha + ': ' + dias + (dias === 1 ? ' day.' : ' days.');
      },
      descanso: function (nombre, fecha) {
        return nombre + ', week of ' + fecha + ': rest week.';
      },
      pagina: {
        lang: 'en',
        // El título no cambia: «Firme», en los dos idiomas.
        textos: {
          't-saltar': 'Skip to content',
          't-titulo': 'A board',
          't-intro':
            'This is one week from a Firme board. To see the whole board, open it in Firme.',
          'sin-tabla':
            'This page shows one week from a Firme board. Open it from the link in the message.',
          't-con-firme': 'Do you have Firme on Android?',
          't-con-firme-texto':
            'When you tap the link in the message, Firme opens. If this page opened instead, try this button:',
          'abrir-firme': 'Open in Firme',
          't-actualizar':
            'If you have Firme and this page opened instead, Firme needs an update. Then tap the link again.',
          't-sin-firme': "Don't have Firme?",
          't-sin-firme-texto':
            'Firme is a free app for Android, with no accounts and no ads. On an iPhone, or without installing it, you can see each week on this page when you open its link.',
          't-privacidad': 'Your privacy and theirs',
          't-privacidad-antes': 'The week travels inside the link, after the ',
          't-privacidad-despues':
            " symbol. Only your browser reads that part: it never reaches any server, and this page doesn't send or store it. No cookies and no analytics.",
          't-privacidad-elige':
            'All anyone sees is how many days each person does what they set out to do. Never your weight, calories, measurements or how much you lift. The link expires after 3 weeks.',
          't-pie-privacidad': 'Privacy policy',
          't-pie-condiciones': 'Terms of use',
          't-pie-ayuda': 'Help',
        },
        etiquetas: { 't-pie': 'Website links' },
      },
    },
  };

  function idiomaDelNavegador() {
    if (typeof navigator === 'undefined' || !navigator) return 'es';
    var lista =
      navigator.languages && navigator.languages.length
        ? navigator.languages
        : [navigator.language];
    var primero = String(lista[0] || '').toLowerCase();
    if (!primero) return 'es';
    return primero.slice(0, 2) === 'es' ? 'es' : 'en';
  }

  var T = TEXTOS[idiomaDelNavegador()];

  // --- Fechas «AAAA-MM-DD» como días desde 1970 (sin zona) ---

  function aDia(fecha) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof fecha === 'string' ? fecha : '');
    if (!m) return null;
    var ms = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    var d = new Date(ms);
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) {
      return null;
    }
    return Math.round(ms / 86400000);
  }

  function deDia(dia) {
    return new Date(dia * 86400000).toISOString().slice(0, 10);
  }

  function hoy() {
    var d = new Date();
    return (
      d.getFullYear() +
      '-' +
      String(d.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(d.getDate()).padStart(2, '0')
    );
  }

  function enTexto(dia) {
    var f = deDia(dia);
    return T.dia(+f.slice(8, 10), T.meses[+f.slice(5, 7) - 1]);
  }

  // --- Leer el enlace ---

  function deBase64Url(texto) {
    if (!/^[A-Za-z0-9_-]*$/.test(texto) || texto.length % 4 === 1) return null;
    var b64 = texto.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    try {
      var binario = atob(b64);
      var bytes = new Uint8Array(binario.length);
      for (var i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (e) {
      return null;
    }
  }

  function esObjeto(v) {
    return typeof v === 'object' && v !== null && !Array.isArray(v);
  }

  function tiene(objeto, clave) {
    return Object.prototype.hasOwnProperty.call(objeto, clave);
  }

  /** Exactamente estas claves: ni una más ni una menos. */
  function clavesExactas(objeto, claves) {
    var propias = Object.keys(objeto);
    return (
      propias.length === claves.length &&
      claves.every(function (k) {
        return tiene(objeto, k);
      })
    );
  }

  function entero(v, min, max) {
    return typeof v === 'number' && Math.floor(v) === v && v >= min && v <= max;
  }

  /** Un nombre que viaja: de 1 a 40, sin espacios en los lados, sin invisibles ni montones de acentos. */
  function nombreValido(n) {
    return (
      typeof n === 'string' &&
      n.length >= NOMBRE.min &&
      n.length <= NOMBRE.max &&
      n === n.trim() &&
      !INVISIBLE.test(n) &&
      !MARCAS.test(n)
    );
  }

  function hiloValido(h) {
    return typeof h === 'string' && HILO.test(h);
  }

  /** Solo constancia: si descansó, cuántos días y, si la enseña, si llegó a su meta. */
  function datosValidos(s) {
    if (!esObjeto(s) || !clavesExactas(s, ['descanso', 'dias', 'llego', 'semanas'])) return false;
    if (typeof s.descanso !== 'boolean') return false;
    if (!entero(s.dias, 0, DIAS_SEMANA)) return false;
    if (s.llego !== null && typeof s.llego !== 'boolean') return false;
    if (s.semanas !== null && !entero(s.semanas, 0, SEMANAS_VENTANA)) return false;
    // Si no enseña su meta, ni `llego` ni `semanas`.
    if ((s.llego === null) !== (s.semanas === null)) return false;
    // Una semana de descanso no tiene días ni meta.
    if (s.descanso && (s.dias !== 0 || s.llego === true)) return false;
    return true;
  }

  function semanaValida(c) {
    if (
      !esObjeto(c) ||
      !clavesExactas(c, ['version', 'tabla', 'hilo', 'nombre', 'semana', 'datos'])
    ) {
      return false;
    }
    if (c.version !== VERSION_TABLA) return false;
    if (!esObjeto(c.tabla) || !clavesExactas(c.tabla, ['id', 'nombre'])) return false;
    if (!hiloValido(c.tabla.id) || !nombreValido(c.tabla.nombre)) return false;
    if (!hiloValido(c.hilo) || !nombreValido(c.nombre)) return false;
    var lunes = aDia(c.semana);
    if (lunes === null || ((lunes % 7) + 7) % 7 !== LUNES) return false;
    return datosValidos(c.datos);
  }

  /** Como `leerEnlaceTabla` del motor, con lo de detrás del `#`. */
  function leer(datos, fechaHoy) {
    if (datos.length > LARGO_MAXIMO_ENLACE) return { ok: false, motivo: 'roto' };
    var texto = deBase64Url(datos);
    if (texto === null) return { ok: false, motivo: 'roto' };
    var crudo;
    try {
      crudo = JSON.parse(texto);
    } catch (e) {
      return { ok: false, motivo: 'roto' };
    }
    if (!esObjeto(crudo) || !entero(crudo.v, 1, Infinity)) return { ok: false, motivo: 'roto' };
    if (crudo.v > VERSION_ENLACE) return { ok: false, motivo: 'version_nueva' };
    if (typeof crudo.c !== 'string' || !FECHA.test(crudo.c)) return { ok: false, motivo: 'roto' };
    if (crudo.x !== null && (typeof crudo.x !== 'string' || !FECHA.test(crudo.x))) {
      return { ok: false, motivo: 'roto' };
    }
    if (crudo.d === undefined) return { ok: false, motivo: 'roto' };
    if (crudo.x !== null && fechaHoy > crudo.x) return { ok: false, motivo: 'caducado' };
    // La versión antes que el largo y el esquema: una más nueva puede ser más larga o distinta.
    var d = crudo.d;
    if (esObjeto(d) && tiene(d, 'version') && entero(d.version, VERSION_TABLA + 1, Infinity)) {
      return { ok: false, motivo: 'version_nueva' };
    }
    if (BASE.length + datos.length > LARGO_MAXIMO) return { ok: false, motivo: 'roto' };
    if (!semanaValida(d)) return { ok: false, motivo: 'roto' };
    // Una semana siempre caduca, y como mucho a los 21 días.
    if (crudo.x === null) return { ok: false, motivo: 'roto' };
    var creada = aDia(crudo.c);
    var caduca = aDia(crudo.x);
    var diaHoy = aDia(fechaHoy);
    if (creada === null || caduca === null) return { ok: false, motivo: 'roto' };
    if (creada > diaHoy + DIAS_FUTURO_TOLERADOS) return { ok: false, motivo: 'del_futuro' };
    if (caduca < creada || caduca - creada > DIAS_CADUCIDAD) return { ok: false, motivo: 'roto' };
    return { ok: true, semana: d };
  }

  // --- Pintar (siempre con textContent: nada de lo leído se trata como HTML) ---

  function el(id) {
    return document.getElementById(id);
  }

  function mostrar(id, texto) {
    var nodo = el(id);
    if (texto !== undefined) nodo.textContent = texto;
    nodo.hidden = false;
  }

  /** Lo fijo de la página en el idioma del navegador (el HTML ya trae el español). */
  function traducirPagina() {
    var p = T.pagina;
    if (!p) return;
    if (document.documentElement) document.documentElement.lang = p.lang;
    Object.keys(p.textos).forEach(function (id) {
      var nodo = el(id);
      if (nodo) nodo.textContent = p.textos[id];
    });
    Object.keys(p.etiquetas).forEach(function (id) {
      var nodo = el(id);
      if (nodo && nodo.setAttribute) nodo.setAttribute('aria-label', p.etiquetas[id]);
    });
  }

  function pintar() {
    var datos = (location.hash || '').replace(/^#/, '');
    if (!datos) return;
    el('sin-tabla').hidden = true;
    el('abrir-firme').href = 'firme://enlace/tabla?d=' + encodeURIComponent(datos);
    var leida = leer(datos, hoy());
    if (!leida.ok) {
      mostrar('error-texto', T.errores[leida.motivo] || T.errores.roto);
      mostrar('error');
      return;
    }
    var s = leida.semana;
    var fecha = enTexto(aDia(s.semana));
    mostrar('tabla-nombre', T.tabla(s.tabla.nombre));
    // Solo los días (o el descanso): si llegó a su meta se ve dentro de Firme, en la tabla.
    mostrar(
      'tabla-semana',
      s.datos.descanso ? T.descanso(s.nombre, fecha) : T.semana(s.nombre, fecha, s.datos.dias),
    );
    mostrar('tabla');
  }

  traducirPagina();
  pintar();
  window.addEventListener('hashchange', function () {
    el('tabla').hidden = true;
    el('error').hidden = true;
    pintar();
  });
})();
