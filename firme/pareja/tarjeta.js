/*
 * La tarjeta de pareja en el navegador (encargo 20, C16).
 *
 * Lee lo que va detrás del `#` del enlace, solo aquí: no se conecta a nada
 * (la política de contenido de la página lo prohíbe), no guarda nada y no usa
 * cookies. Valida la tarjeta como la app (las mismas claves y los mismos
 * límites; una clave de más y no se enseña) y calcula la próxima regla con la
 * media y el último inicio, igual que el Firme de quien la recibe.
 *
 * Formato (motor `enlaces` de la app): base64url de
 * {"v":1,"c":"AAAA-MM-DD","x":"AAAA-MM-DD","d":<tarjeta>}.
 */
(function () {
  'use strict';

  var VERSION = 1;
  var LARGO_MAXIMO = 16000;
  var DIAS_CADUCIDAD = 61;
  var DIAS_FUTURO_TOLERADOS = 1;
  var DIAS_ANTES_AVISO_REGLA = 3;
  var MARGEN_EXTRA_POR_CICLO = 1;
  var DURACION = { min: 10, max: 120 };
  var MARGEN_MAXIMO = 60;
  // Encargo 24: la página en el idioma del navegador, como la app con el del
  // teléfono: español si el primer idioma es español (de cualquier país),
  // inglés con cualquier otro. Sin saberlo, español (lo que ya trae el HTML).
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
      metodos: {
        pildora: 'su pastilla',
        minipildora: 'su pastilla',
        parche: 'su parche',
        anillo: 'su anillo',
        inyeccion: 'su inyección',
        implante: 'su implante',
        diu: 'su DIU',
        otro: 'su anticonceptivo',
        // Pulido 27b (respuesta 1): con «tratamiento», algo neutro.
        toma: 'su toma diaria',
      },
      // Bloque 28-30 (respuesta 20): con `toma`, el anillo o el parche, «su cambio»; las
      // demás que no son de cada día, «su toma». Fuera de `metodos`: no son métodos.
      tomaCambio: 'su cambio',
      tomaSuelta: 'su toma',
      errores: {
        roto: 'Este enlace está incompleto o ha cambiado por el camino. Pide que te lo vuelvan a enviar.',
        caducado: 'Esta tarjeta ya ha caducado. Si quieres, pide una nueva.',
        version_nueva:
          'Esta tarjeta es de una versión de Firme más nueva. Ábrela en Firme actualizada.',
        del_futuro:
          'La fecha de la tarjeta no cuadra con la de tu teléfono. Revisa la fecha y la hora y ábrela otra vez.',
      },
      dia: function (d, mes) {
        return d + ' de ' + mes;
      },
      rangoMismoMes: function (desde, hasta, mes) {
        return 'Entre el ' + desde + ' y el ' + hasta + ' de ' + mes;
      },
      rango: function (desde, hasta) {
        return 'Entre el ' + desde + ' y el ' + hasta;
      },
      nombre: function (n) {
        return 'La tarjeta de ' + n;
      },
      // Encargo 29: la pausa puede llegar de cualquier persona (también de la familia):
      // con su nombre, como la app (`pareja:enlace.pausada`).
      pausada: function (n) {
        return n + ' ha pausado lo que comparte.';
      },
      dejada: function (n) {
        return n + ' ha dejado de compartir.';
      },
      ciclos: function (duracion, variacion) {
        if (variacion === null) return 'Sus ciclos duran unos ' + duracion + ' días.';
        if (variacion === 1) {
          return 'Sus ciclos duran unos ' + duracion + ' días y varían 1 día, más o menos.';
        }
        return 'Sus ciclos duran unos ' + duracion + ' días y varían unos ' + variacion + ' días.';
      },
      pauta: function (metodo) {
        return 'También comparte los avisos de ' + metodo + ': te llegan en Firme para Android.';
      },
      caduca: function (fecha) {
        return 'Caduca el ' + fecha + '.';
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
      metodos: {
        pildora: 'their pill',
        minipildora: 'their pill',
        parche: 'their patch',
        anillo: 'their ring',
        inyeccion: 'their injection',
        implante: 'their implant',
        diu: 'their IUD',
        otro: 'their contraception',
        toma: 'their daily dose',
      },
      tomaCambio: 'their change',
      tomaSuelta: 'their dose',
      errores: {
        roto: 'This link is incomplete or changed along the way. Ask for it to be sent again.',
        caducado: 'This card has expired. If you like, ask for a new one.',
        version_nueva: 'This card is from a newer version of Firme. Open it in an updated Firme.',
        del_futuro:
          "The card's date doesn't match your phone's. Check the date and time and open it again.",
      },
      dia: function (d, mes) {
        return mes + ' ' + d;
      },
      rangoMismoMes: function (desde, hasta, mes) {
        return 'Between ' + mes + ' ' + desde + ' and ' + hasta;
      },
      rango: function (desde, hasta) {
        return 'Between ' + desde + ' and ' + hasta;
      },
      nombre: function (n) {
        return n + "'s card";
      },
      pausada: function (n) {
        return n + ' has paused what they share.';
      },
      dejada: function (n) {
        return n + ' has stopped sharing.';
      },
      ciclos: function (duracion, variacion) {
        if (variacion === null) return 'Their cycles last about ' + duracion + ' days.';
        if (variacion === 1) {
          return 'Their cycles last about ' + duracion + ' days and vary by about 1 day.';
        }
        return (
          'Their cycles last about ' + duracion + ' days and vary by about ' + variacion + ' days.'
        );
      },
      pauta: function (metodo) {
        return 'They also share reminders for ' + metodo + ': you get them in Firme for Android.';
      },
      caduca: function (fecha) {
        return 'Expires on ' + fecha + '.';
      },
      pagina: {
        lang: 'en',
        // El título no dice de qué es (decisión de Alejandro): «Firme», en los dos idiomas.
        titulo: 'Firme',
        textos: {
          't-saltar': 'Skip to content',
          't-titulo': 'A card',
          't-proxima': 'Next period',
          'tarjeta-pronto': 'Their period is due in a few days: a kind gesture never hurts.',
          'tarjeta-aviso': 'These are estimates. Firme is not a method of contraception.',
          'sin-tarjeta':
            'This page shows the card that was shared with you from Firme. Open it from the link in the message.',
          't-con-firme': 'Do you have Firme on Android?',
          't-con-firme-texto':
            "When you tap the link in the message, Firme opens and asks if you'd like to accept the card. If this page opened instead, try this button:",
          'abrir-firme': 'Open in Firme',
          't-actualizar': "If it doesn't open, check that you have the latest version of Firme.",
          't-sin-firme': "Don't have Firme?",
          't-sin-firme-texto':
            "Firme is a free app for Android, with no accounts and no ads. With it, you get the card's reminders. On an iPhone, or without installing it, you can see the card on this page whenever you open the link.",
          't-privacidad': 'Your privacy and theirs',
          't-privacidad-antes': 'The card travels inside the link, after the ',
          't-privacidad-despues':
            " symbol. Only your browser reads that part: it never reaches any server, and this page doesn't send or store it. No cookies and no analytics.",
          't-privacidad-elige':
            'It only includes what they chose to share with you, and it expires after 2 months.',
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
    return aDia(
      d.getFullYear() +
        '-' +
        String(d.getMonth() + 1).padStart(2, '0') +
        '-' +
        String(d.getDate()).padStart(2, '0'),
    );
  }

  function enTexto(dia) {
    var f = deDia(dia);
    return T.dia(+f.slice(8, 10), T.meses[+f.slice(5, 7) - 1]);
  }

  function rango(desde, hasta) {
    var a = deDia(desde);
    var b = deDia(hasta);
    if (a.slice(0, 7) === b.slice(0, 7)) {
      return T.rangoMismoMes(+a.slice(8, 10), +b.slice(8, 10), T.meses[+b.slice(5, 7) - 1]);
    }
    return T.rango(enTexto(desde), enTexto(hasta));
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

  function soloClaves(objeto, permitidas) {
    return Object.keys(objeto).every(function (k) {
      return permitidas.indexOf(k) !== -1;
    });
  }

  function entero(v, min, max) {
    return typeof v === 'number' && Math.floor(v) === v && v >= min && v <= max;
  }

  function reglaValida(r) {
    return (
      esObjeto(r) &&
      soloClaves(r, [
        'ultimoInicio',
        'duracion',
        'media',
        'variacion',
        'margenAntes',
        'margenDespues',
      ]) &&
      aDia(r.ultimoInicio) !== null &&
      entero(r.duracion, DURACION.min, DURACION.max) &&
      typeof r.media === 'number' &&
      r.media >= DURACION.min &&
      r.media <= DURACION.max &&
      (r.variacion === null || entero(r.variacion, 0, DURACION.max)) &&
      entero(r.margenAntes, 0, MARGEN_MAXIMO) &&
      entero(r.margenDespues, 0, MARGEN_MAXIMO)
    );
  }

  function pautaValida(p) {
    // La pauta entera la valida la app; aquí basta con saber de qué método es.
    return (
      esObjeto(p) &&
      soloClaves(p, ['metodo', 'inicio', 'fin', 'regla']) &&
      Object.prototype.hasOwnProperty.call(T.metodos, p.metodo) &&
      aDia(p.inicio) !== null &&
      (p.fin === null || aDia(p.fin) !== null) &&
      esObjeto(p.regla)
    );
  }

  function tarjetaValida(c) {
    if (!esObjeto(c) || !soloClaves(c, ['version', 'hilo', 'nombre', 'estado', 'regla', 'pauta'])) {
      return false;
    }
    if (c.version !== 1 || typeof c.hilo !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(c.hilo)) {
      return false;
    }
    if (typeof c.nombre !== 'string') return false;
    var nombre = c.nombre.trim();
    // Sin caracteres de control ni los que dan la vuelta al texto (bidi).
    var prohibidos = /[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/;
    if (nombre.length < 1 || nombre.length > 40 || prohibidos.test(nombre)) return false;
    if (['activa', 'pausada', 'dejada'].indexOf(c.estado) === -1) return false;
    if (c.regla !== undefined && !reglaValida(c.regla)) return false;
    if (c.pauta !== undefined && !pautaValida(c.pauta)) return false;
    var conDatos = c.regla !== undefined || c.pauta !== undefined;
    return c.estado === 'activa' ? conDatos : !conDatos;
  }

  function leer(datos, diaHoy) {
    if (!datos || datos.length > LARGO_MAXIMO) return { ok: false, motivo: 'roto' };
    var texto = deBase64Url(datos);
    if (texto === null) return { ok: false, motivo: 'roto' };
    var crudo;
    try {
      crudo = JSON.parse(texto);
    } catch (e) {
      return { ok: false, motivo: 'roto' };
    }
    if (!esObjeto(crudo) || !entero(crudo.v, 1, 1e6)) return { ok: false, motivo: 'roto' };
    if (crudo.v > VERSION) return { ok: false, motivo: 'version_nueva' };
    var creada = aDia(crudo.c);
    var caduca = aDia(crudo.x);
    if (creada === null || caduca === null) return { ok: false, motivo: 'roto' };
    if (caduca < creada || caduca - creada > DIAS_CADUCIDAD) return { ok: false, motivo: 'roto' };
    if (diaHoy > caduca) return { ok: false, motivo: 'caducado' };
    if (creada > diaHoy + DIAS_FUTURO_TOLERADOS) return { ok: false, motivo: 'del_futuro' };
    if (!tarjetaValida(crudo.d)) return { ok: false, motivo: 'roto' };
    return { ok: true, tarjeta: crudo.d, caduca: caduca };
  }

  // --- La próxima regla (como `reglasPrevistas` de la app) ---

  function proximaRegla(r, diaHoy) {
    var inicio = aDia(r.ultimoInicio);
    for (var k = 1; k < 1000; k++) {
      var extra = (k - 1) * MARGEN_EXTRA_POR_CICLO;
      var centro = inicio + k * r.duracion;
      var hasta = centro + r.margenDespues + extra;
      if (hasta < diaHoy) continue;
      return { desde: centro - (r.margenAntes + extra), hasta: hasta };
    }
    return null;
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
    if ('title' in document) document.title = p.titulo;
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
    el('sin-tarjeta').hidden = true;
    el('abrir-firme').href = 'firme://enlace/pareja?d=' + encodeURIComponent(datos);
    var diaHoy = hoy();
    var leida = leer(datos, diaHoy);
    if (!leida.ok) {
      mostrar('error-texto', T.errores[leida.motivo] || T.errores.roto);
      mostrar('error');
      return;
    }
    var t = leida.tarjeta;
    var nombre = t.nombre.trim();
    mostrar('tarjeta-nombre', T.nombre(nombre));
    if (t.estado === 'pausada') {
      mostrar('tarjeta-estado', T.pausada(nombre));
    } else if (t.estado === 'dejada') {
      mostrar('tarjeta-estado', T.dejada(nombre));
    } else {
      if (t.regla) {
        var p = proximaRegla(t.regla, diaHoy);
        if (p) {
          mostrar('tarjeta-regla');
          el('tarjeta-rango').textContent = rango(p.desde, p.hasta);
          if (diaHoy >= p.desde - DIAS_ANTES_AVISO_REGLA) mostrar('tarjeta-pronto');
          el('tarjeta-ciclos').textContent = T.ciclos(t.regla.duracion, t.regla.variacion);
        }
        mostrar('tarjeta-aviso');
      }
      if (t.pauta) {
        mostrar('tarjeta-pauta', T.pauta(nombreMetodo(t.pauta)));
      }
    }
    mostrar('tarjeta-caduca', T.caduca(enTexto(leida.caduca)));
    mostrar('tarjeta');
  }

  /**
   * El nombre del método, como en la app (`textos.ts` de la pareja). Con `toma`
   * (algo neutro: tratamiento o «Prefiero no decirlo»), según la pauta: la de
   * cada día, «su toma diaria»; la del anillo o el parche (se pone y se quita),
   * «su cambio»; las demás, «su toma».
   */
  function nombreMetodo(pauta) {
    if (pauta.metodo !== 'toma') return T.metodos[pauta.metodo];
    var tipo = pauta.regla.tipo;
    if (tipo === 'diaria' || tipo === 'ciclo') return T.metodos.toma;
    if (tipo === 'semanal_con_descanso' || tipo === 'bloques') return T.tomaCambio;
    return T.tomaSuelta;
  }

  traducirPagina();
  pintar();
  window.addEventListener('hashchange', function () {
    el('tarjeta').hidden = true;
    el('error').hidden = true;
    ['tarjeta-regla', 'tarjeta-pronto', 'tarjeta-pauta', 'tarjeta-estado', 'tarjeta-aviso'].forEach(
      function (id) {
        el(id).hidden = true;
      },
    );
    pintar();
  });
})();
