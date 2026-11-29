// Página de respaldo de «rutina» (encargo 20). Va en un archivo aparte
// para que la política de seguridad de la página sea `script-src 'self'`, sin
// 'unsafe-inline' (hallazgo 19 de la verificación 20), como la de la pareja.
// Lee la rutina de detrás del «#» (encargo 20). Solo en este navegador: sin
// conexiones (la política de seguridad de la página las prohíbe) y sin guardar nada.
(function () {
  'use strict';
  var VERSION_ENLACE = 1;
  var VERSION_COMPARTIR = 1;
  var MAX_SESIONES = 20;
  var MAX_EJERCICIOS = 30;
  var MAX_TEXTO = 80;
  // Encargo 24: el idioma lo elige bilingue.js (se carga antes); sin él, español.
  var EN = window.FIRME_IDIOMA === 'en';
  var TEXTOS = EN
    ? {
        sesion: ' session',
        sesiones: ' sessions',
        rutina: 'Routine · ',
        copiado: 'Copied. Now paste it into Firme.',
        noCopiado: "Couldn't copy it. Copy the link from the address bar.",
      }
    : {
        sesion: ' sesión',
        sesiones: ' sesiones',
        rutina: 'Rutina · ',
        copiado: 'Copiado. Ahora pégalo en Firme.',
        noCopiado: 'No se ha podido copiar. Copia el enlace desde la barra de direcciones.',
      };

  function ver(id) {
    document.getElementById(id).hidden = false;
  }

  function deBase64Url(codigo) {
    if (!/^[A-Za-z0-9_-]+$/.test(codigo) || codigo.length % 4 === 1) return null;
    var b64 = codigo.replace(/-/g, '+').replace(/_/g, '/');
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

  function texto(valor) {
    return typeof valor === 'string' && valor.trim() ? valor.trim().slice(0, MAX_TEXTO) : null;
  }

  function entero(valor, min, max) {
    return typeof valor === 'number' && Math.floor(valor) === valor && valor >= min && valor <= max;
  }

  function reps(r) {
    if (!r || !entero(r.min, 1, 100) || !entero(r.max, r.min, 100)) return null;
    return r.min === r.max ? String(r.min) : r.min + '-' + r.max;
  }

  function leer() {
    var codigo = location.hash.slice(1);
    if (!codigo || codigo.length > 16000) return { motivo: 'sin-rutina' };
    var json = deBase64Url(codigo);
    if (json === null) return { motivo: 'sin-rutina' };
    var sobre;
    try {
      sobre = JSON.parse(json);
    } catch (e) {
      return { motivo: 'sin-rutina' };
    }
    if (!sobre || typeof sobre !== 'object' || !entero(sobre.v, 1, 1e6))
      return { motivo: 'sin-rutina' };
    if (sobre.v > VERSION_ENLACE) return { motivo: 'version-nueva' };
    var d = sobre.d;
    if (
      !d ||
      d.formato !== 'firme-compartir' ||
      d.tipo !== 'rutina' ||
      !entero(d.schemaVersion, 1, 1e6)
    ) {
      return { motivo: 'sin-rutina' };
    }
    if (d.schemaVersion > VERSION_COMPARTIR) return { motivo: 'version-nueva' };
    var r = d.rutina;
    var nombre = r && texto(r.nombre);
    if (!nombre || !Array.isArray(r.sesiones) || r.sesiones.length === 0)
      return { motivo: 'sin-rutina' };
    var sesiones = [];
    for (var i = 0; i < Math.min(r.sesiones.length, MAX_SESIONES); i++) {
      var s = r.sesiones[i];
      if (!s || !Array.isArray(s.ejercicios)) return { motivo: 'sin-rutina' };
      var ejercicios = [];
      for (var j = 0; j < Math.min(s.ejercicios.length, MAX_EJERCICIOS); j++) {
        var e = s.ejercicios[j];
        var n = e && texto(e.nombre);
        var rr = e && reps(e.reps);
        if (!n || !rr || !entero(e.series, 1, 50)) return { motivo: 'sin-rutina' };
        ejercicios.push({ nombre: n, cifra: e.series + ' × ' + rr });
      }
      sesiones.push({ nombre: texto(s.nombre) || String(i + 1), ejercicios: ejercicios });
    }
    return { nombre: nombre, sesiones: sesiones };
  }

  var leida = leer();
  if (leida.motivo) {
    ver(leida.motivo);
  } else {
    document.getElementById('rutina-nombre').textContent = leida.nombre;
    document.getElementById('rutina-sesiones').textContent =
      TEXTOS.rutina +
      leida.sesiones.length +
      (leida.sesiones.length === 1 ? TEXTOS.sesion : TEXTOS.sesiones);
    var lista = document.getElementById('rutina-lista');
    leida.sesiones.forEach(function (s) {
      var h = document.createElement('h3');
      h.textContent = s.nombre;
      var ul = document.createElement('ul');
      s.ejercicios.forEach(function (e) {
        var li = document.createElement('li');
        var nombre = document.createElement('span');
        nombre.textContent = e.nombre;
        var cifra = document.createElement('span');
        cifra.className = 'cifra';
        cifra.textContent = e.cifra;
        li.appendChild(nombre);
        li.appendChild(cifra);
        ul.appendChild(li);
      });
      lista.appendChild(h);
      lista.appendChild(ul);
    });
    ver('rutina');
  }

  var copiar = document.getElementById('copiar');
  if (!leida.motivo && navigator.clipboard && window.isSecureContext) {
    copiar.hidden = false;
    copiar.addEventListener('click', function () {
      // Sin el «?lang=…» del enlace de idioma: Firme lee la dirección tal cual la compartió.
      navigator.clipboard.writeText(location.origin + location.pathname + location.hash).then(
        function () {
          document.getElementById('copiado').textContent = TEXTOS.copiado;
        },
        function () {
          document.getElementById('copiado').textContent = TEXTOS.noCopiado;
        },
      );
    });
  }
})();
