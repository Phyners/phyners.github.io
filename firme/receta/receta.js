// Página de respaldo de «receta» (encargo 20). Va en un archivo aparte
// para que la política de seguridad de la página sea `script-src 'self'`, sin
// 'unsafe-inline' (hallazgo 19 de la verificación 20), como la de la pareja.
// Lee la receta de detrás del «#» (encargo 20). Solo en este navegador: sin
// conexiones (la política de seguridad de la página las prohíbe) y sin guardar nada.
(function () {
  'use strict';
  var VERSION_ENLACE = 1;
  var VERSION_COMPARTIR = 1;
  var MAX_INGREDIENTES = 12;
  var MAX_TEXTO = 80;
  // Encargo 24: el idioma lo elige bilingue.js (se carga antes); sin él, español.
  var EN = window.FIRME_IDIOMA === 'en';
  var COMIDAS = EN
    ? { desayuno: 'Breakfast', comida: 'Lunch', snack: 'Snack', cena: 'Dinner' }
    : { desayuno: 'Desayuno', comida: 'Comida', snack: 'Snack', cena: 'Cena' };
  var TEXTOS = EN
    ? {
        receta: 'Recipe',
        ajustable:
          'The amounts are in the message you were sent. In Firme they adjust to your plan.',
        fija: 'The amounts are in the message you were sent and in Firme.',
        copiado: 'Copied. Now paste it into Firme.',
        noCopiado: "Couldn't copy it. Copy the link from the address bar.",
      }
    : {
        receta: 'Receta',
        ajustable:
          'Las cantidades van en el mensaje que te han mandado. En Firme se ajustan a tu plan.',
        fija: 'Las cantidades van en el mensaje que te han mandado y en Firme.',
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

  function leer() {
    var codigo = location.hash.slice(1);
    if (!codigo || codigo.length > 16000) return { motivo: 'sin-receta' };
    var json = deBase64Url(codigo);
    if (json === null) return { motivo: 'sin-receta' };
    var sobre;
    try {
      sobre = JSON.parse(json);
    } catch (e) {
      return { motivo: 'sin-receta' };
    }
    if (!sobre || typeof sobre !== 'object' || !entero(sobre.v, 1, 1e6))
      return { motivo: 'sin-receta' };
    if (sobre.v > VERSION_ENLACE) return { motivo: 'version-nueva' };
    var d = sobre.d;
    if (
      !d ||
      d.formato !== 'firme-compartir' ||
      d.tipo !== 'receta' ||
      !entero(d.schemaVersion, 1, 1e6)
    ) {
      return { motivo: 'sin-receta' };
    }
    if (d.schemaVersion > VERSION_COMPARTIR) return { motivo: 'version-nueva' };
    var r = d.receta;
    var nombre = r && texto(r.nombre);
    if (!nombre || !Array.isArray(r.ingredientes) || r.ingredientes.length === 0) {
      return { motivo: 'sin-receta' };
    }
    var ingredientes = [];
    for (var i = 0; i < Math.min(r.ingredientes.length, MAX_INGREDIENTES); i++) {
      var n = r.ingredientes[i] && texto(r.ingredientes[i].nombre);
      if (!n) return { motivo: 'sin-receta' };
      ingredientes.push(n);
    }
    var tipos = Array.isArray(r.tipos)
      ? r.tipos
          .filter(function (t) {
            return Object.prototype.hasOwnProperty.call(COMIDAS, t);
          })
          .map(function (t) {
            return COMIDAS[t];
          })
      : [];
    return {
      nombre: nombre,
      tipos: tipos,
      ingredientes: ingredientes,
      ajustable: r.escalado === 'ajustable',
    };
  }

  var leida = leer();
  if (leida.motivo) {
    ver(leida.motivo);
  } else {
    document.getElementById('receta-nombre').textContent = leida.nombre;
    document.getElementById('receta-para').textContent =
      leida.tipos.length > 0 ? TEXTOS.receta + ' · ' + leida.tipos.join(' · ') : TEXTOS.receta;
    var lista = document.getElementById('receta-lista');
    leida.ingredientes.forEach(function (n) {
      var li = document.createElement('li');
      li.textContent = n;
      lista.appendChild(li);
    });
    document.getElementById('receta-cantidades').textContent = leida.ajustable
      ? TEXTOS.ajustable
      : TEXTOS.fija;
    ver('receta');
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
