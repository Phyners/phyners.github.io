/*
 * La tarjeta nueva en el navegador (encargo 29, diseño 5.2): la que lleva la
 * semana del embarazo (y, si ella quiere, el ciclo de siempre). Las tarjetas
 * con solo el ciclo, o una pausa, siguen yendo por `/firme/pareja`.
 *
 * Lee lo que va detrás del `#` del enlace, solo aquí: no se conecta a nada
 * (la política de contenido de la página lo prohíbe), no guarda nada y no usa
 * cookies. Valida la tarjeta como la app (motor `enlaces`, `leerEnlaceTarjeta`:
 * las mismas claves, la versión, la caducidad de 2 meses como mucho, el largo
 * de 2.000 y los nombres limpios; y la regla y la pauta del ciclo como la
 * página de pareja). Una clave de más y no se enseña.
 *
 * Formato: base64url de {"v":1,"c":"AAAA-MM-DD","x":"AAAA-MM-DD","d":<tarjeta>},
 * con <tarjeta> = {"version":1,"hilo","nombre","estado","ciclo"?,"embarazo"?}.
 */
(function () {
  'use strict';

  var BASE = 'https://phyners.github.io/firme/tarjeta#';
  var VERSION_ENLACE = 1;
  var VERSION_TARJETA = 1;
  var LARGO_MAXIMO_ENLACE = 16000;
  var LARGO_MAXIMO = 2000;
  var DIAS_CADUCIDAD = 61;
  var DIAS_FUTURO_TOLERADOS = 1;
  var DIAS_ANTES_AVISO_REGLA = 3;
  var MARGEN_EXTRA_POR_CICLO = 1;
  var DURACION = { min: 10, max: 120 };
  var MARGEN_MAXIMO = 60;
  var NOMBRE = { min: 1, max: 40 };
  var HILO = /^[A-Za-z0-9_-]{8,64}$/;
  var FECHA = /^\d{4}-\d{2}-\d{2}$/;
  // La semana del embarazo sale de la fecha probable de parto (semana 40 + 0),
  // como en la app (motor `etapas`); de la 0 a la 42, si no, no se enseña.
  var DIAS_POR_SEMANA = 7;
  var SEMANA_PARTO = 40;
  var SEMANA_MAXIMA = 42;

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
      metodos: {
        pildora: 'su pastilla',
        minipildora: 'su pastilla',
        parche: 'su parche',
        anillo: 'su anillo',
        inyeccion: 'su inyección',
        implante: 'su implante',
        diu: 'su DIU',
        otro: 'su anticonceptivo',
        toma: 'su toma diaria',
      },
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
      semana: function (semana, fecha) {
        return 'Semana ' + semana + ' · nacimiento previsto hacia el ' + fecha;
      },
      pausada: function (n) {
        return n + ' ha pausado lo que comparte.';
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
      semana: function (semana, fecha) {
        return 'Week ' + semana + ' · due around ' + fecha;
      },
      pausada: function (n) {
        return n + ' has paused what they share.';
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
        // El título no cambia: «Firme», en los dos idiomas.
        textos: {
          't-saltar': 'Skip to content',
          't-titulo': 'A card',
          't-intro':
            "This is a Firme card. You can see what's on it here; to save it and get reminders about what's shared with you, open it in Firme.",
          't-semana-aprox': "The week is approximate: it's worked out from the due date.",
          't-proxima': 'Next period',
          'tarjeta-pronto': 'Their period is due in a few days: a kind gesture never hurts.',
          'tarjeta-aviso': 'These are estimates. Firme is not a method of contraception.',
          'sin-tarjeta':
            'This page shows the card that was shared with you from Firme. Open it from the link in the message.',
          't-con-firme': 'Do you have Firme on Android?',
          't-con-firme-texto':
            'When you tap the link in the message, Firme opens. If this page opened instead, try this button:',
          'abrir-firme': 'Open in Firme',
          't-actualizar':
            'If you have Firme and this page opened instead, Firme needs an update. Then tap the link again.',
          't-sin-firme': "Don't have Firme?",
          't-sin-firme-texto':
            'Firme is a free app for Android, with no accounts and no ads. On an iPhone, or without installing it, you can see the card on this page whenever you open the link.',
          't-privacidad': 'Your privacy and theirs',
          't-privacidad-antes': 'The card travels inside the link, after the ',
          't-privacidad-despues':
            " symbol. Only your browser reads that part: it never reaches any server, and this page doesn't send or store it. No cookies and no analytics.",
          't-privacidad-elige':
            'It only includes what they chose to share with you, and it expires after 2 months at most.',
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

  function tiene(objeto, clave) {
    return Object.prototype.hasOwnProperty.call(objeto, clave);
  }

  function soloClaves(objeto, permitidas) {
    return Object.keys(objeto).every(function (k) {
      return permitidas.indexOf(k) !== -1;
    });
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
      tiene(T.metodos, p.metodo) &&
      aDia(p.inicio) !== null &&
      (p.fin === null || aDia(p.fin) !== null) &&
      esObjeto(p.regla)
    );
  }

  function cicloValido(c) {
    if (!esObjeto(c) || !soloClaves(c, ['regla', 'pauta'])) return false;
    if (!tiene(c, 'regla') && !tiene(c, 'pauta')) return false;
    if (tiene(c, 'regla') && !reglaValida(c.regla)) return false;
    if (tiene(c, 'pauta') && !pautaValida(c.pauta)) return false;
    return true;
  }

  function embarazoValido(e) {
    return esObjeto(e) && soloClaves(e, ['fechaProbable']) && aDia(e.fechaProbable) !== null;
  }

  function tarjetaValida(c) {
    if (
      !esObjeto(c) ||
      !soloClaves(c, ['version', 'hilo', 'nombre', 'estado', 'ciclo', 'embarazo'])
    ) {
      return false;
    }
    if (c.version !== VERSION_TARJETA) return false;
    if (typeof c.hilo !== 'string' || !HILO.test(c.hilo)) return false;
    if (!nombreValido(c.nombre)) return false;
    // `dejada` no existe en el formato nuevo.
    if (c.estado !== 'activa' && c.estado !== 'pausada') return false;
    if (tiene(c, 'ciclo') && !cicloValido(c.ciclo)) return false;
    if (tiene(c, 'embarazo') && !embarazoValido(c.embarazo)) return false;
    var conDatos = tiene(c, 'ciclo') || tiene(c, 'embarazo');
    return c.estado === 'activa' ? conDatos : !conDatos;
  }

  /** Como `leerEnlaceTarjeta` del motor, con lo de detrás del `#`. */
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
    if (esObjeto(d) && tiene(d, 'version') && entero(d.version, VERSION_TARJETA + 1, Infinity)) {
      return { ok: false, motivo: 'version_nueva' };
    }
    if (BASE.length + datos.length > LARGO_MAXIMO) return { ok: false, motivo: 'roto' };
    if (!tarjetaValida(d)) return { ok: false, motivo: 'roto' };
    // Una tarjeta siempre caduca, y como mucho a los 2 meses.
    if (crudo.x === null) return { ok: false, motivo: 'roto' };
    var creada = aDia(crudo.c);
    var caduca = aDia(crudo.x);
    var diaHoy = aDia(fechaHoy);
    if (creada === null || caduca === null) return { ok: false, motivo: 'roto' };
    if (creada > diaHoy + DIAS_FUTURO_TOLERADOS) return { ok: false, motivo: 'del_futuro' };
    if (caduca < creada || caduca - creada > DIAS_CADUCIDAD) return { ok: false, motivo: 'roto' };
    return { ok: true, tarjeta: d, caduca: caduca, hoy: diaHoy };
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

  /** La semana de hoy a partir de la fecha probable (semana 40 + 0); null fuera de la 0-42. */
  function semanaDeHoy(fechaProbable, diaHoy) {
    var total = SEMANA_PARTO * DIAS_POR_SEMANA - (aDia(fechaProbable) - diaHoy);
    if (total < 0) return null;
    var semana = Math.floor(total / DIAS_POR_SEMANA);
    return semana > SEMANA_MAXIMA ? null : semana;
  }

  /**
   * El nombre del método, como en la app (`textos.ts` de la pareja). Con `toma`,
   * según la pauta: la de cada día, «su toma diaria»; la del anillo o el parche,
   * «su cambio»; las demás, «su toma».
   */
  function nombreMetodo(pauta) {
    if (pauta.metodo !== 'toma') return T.metodos[pauta.metodo];
    var tipo = pauta.regla.tipo;
    if (tipo === 'diaria' || tipo === 'ciclo') return T.metodos.toma;
    if (tipo === 'semanal_con_descanso' || tipo === 'bloques') return T.tomaCambio;
    return T.tomaSuelta;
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
    el('sin-tarjeta').hidden = true;
    el('abrir-firme').href = 'firme://enlace/tarjeta?d=' + encodeURIComponent(datos);
    var leida = leer(datos, hoy());
    if (!leida.ok) {
      mostrar('error-texto', T.errores[leida.motivo] || T.errores.roto);
      mostrar('error');
      return;
    }
    var t = leida.tarjeta;
    var diaHoy = leida.hoy;
    mostrar('tarjeta-nombre', T.nombre(t.nombre));
    if (t.estado === 'pausada') {
      mostrar('tarjeta-estado', T.pausada(t.nombre));
    } else {
      if (t.embarazo) {
        var semana = semanaDeHoy(t.embarazo.fechaProbable, diaHoy);
        if (semana !== null) {
          el('tarjeta-semana').textContent = T.semana(
            semana,
            enTexto(aDia(t.embarazo.fechaProbable)),
          );
          mostrar('tarjeta-embarazo');
        }
      }
      var ciclo = t.ciclo || {};
      if (ciclo.regla) {
        var p = proximaRegla(ciclo.regla, diaHoy);
        if (p) {
          mostrar('tarjeta-regla');
          el('tarjeta-rango').textContent = rango(p.desde, p.hasta);
          if (diaHoy >= p.desde - DIAS_ANTES_AVISO_REGLA) mostrar('tarjeta-pronto');
          el('tarjeta-ciclos').textContent = T.ciclos(ciclo.regla.duracion, ciclo.regla.variacion);
        }
        mostrar('tarjeta-aviso');
      }
      if (ciclo.pauta) {
        mostrar('tarjeta-pauta', T.pauta(nombreMetodo(ciclo.pauta)));
      }
    }
    mostrar('tarjeta-caduca', T.caduca(enTexto(leida.caduca)));
    mostrar('tarjeta');
  }

  traducirPagina();
  pintar();
  window.addEventListener('hashchange', function () {
    [
      'tarjeta',
      'error',
      'tarjeta-embarazo',
      'tarjeta-regla',
      'tarjeta-pronto',
      'tarjeta-pauta',
      'tarjeta-estado',
      'tarjeta-aviso',
    ].forEach(function (id) {
      el(id).hidden = true;
    });
    pintar();
  });
})();
