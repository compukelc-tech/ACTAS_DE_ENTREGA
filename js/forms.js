/**
 * ============================================================================
 * SISTEMA DE ACTAS DE ENTREGA E INVENTARIO (CÓD. GA-R26) - GESTOR DE FORMATOS
 * Institución Educativa San Francisco de Sales | Desarrollado por compukelc
 * Versión: 1.0.9 (Soporte completo formato Transición con filas ilimitadas)
 * ============================================================================
 */

window.FormsManager = (() => {
  /* === SECCIÓN 1: ESTADO INTERNO DE EDICIÓN Y FILAS DINÁMICAS === */
  const estadoEdicion = {
    idActa: '',
    fechaRegistro: '',
    urlFirmaExistente: '',
    urlPdfExistente: ''
  };

  // Contador monotónico para garantizar nombres únicos de radio buttons por fila
  let secuenciaFilaPedagogica = 1;
  let delegacionPedagogicaInicializada = false;

  /* === SECCIÓN 2: GESTIÓN DE FILAS PEDAGÓGICAS ILIMITADAS (TRANSICIÓN) === */
  function inicializarTablaPedagogicaTransicion() {
    if (delegacionPedagogicaInicializada) return;
    const tbody = document.getElementById('tbody-pedagogicos-transicion');
    if (!tbody) return;

    tbody.addEventListener('click', (e) => {
      const btnEliminar = e.target.closest('.btn-del-ped-row');
      if (!btnEliminar) return;
      const fila = btnEliminar.closest('.fila-pedagogica-item');
      if (fila) {
        eliminarFilaPedagogicaTransicion(fila);
      }
    });

    delegacionPedagogicaInicializada = true;
  }

  function renumerarFilasPedagogicasTransicion() {
    const tbody = document.getElementById('tbody-pedagogicos-transicion');
    if (!tbody) return;

    const filas = tbody.querySelectorAll('.fila-pedagogica-item');
    filas.forEach((tr, index) => {
      const num = index + 1;
      tr.dataset.pedRow = String(num);
      const lbl = tr.querySelector('.ped-num-label');
      if (lbl) {
        lbl.textContent = `${num}.`;
      }
    });

    if (obtenerTipoActivo() === 'TRANSICION') {
      const totalQR = window.ScannerManager ? window.ScannerManager.obtenerListaBienes().length : 0;
      actualizarPaginacion(totalQR);
    }
  }

  function agregarFilaPedagogicaTransicion(detalle = '', estado = '') {
    inicializarTablaPedagogicaTransicion();
    const tbody = document.getElementById('tbody-pedagogicos-transicion');
    if (!tbody) return;

    secuenciaFilaPedagogica += 1;
    const radioGroupName = `trans_ped_est_${secuenciaFilaPedagogica}`;
    const estadoNorm = String(estado || '').toUpperCase().trim();
    const numVisual = tbody.querySelectorAll('.fila-pedagogica-item').length + 1;

    const tr = document.createElement('tr');
    tr.className = 'fila-pedagogica-item';
    tr.dataset.pedRow = String(numVisual);

    tr.innerHTML = `
      <td>
        <div style="display:flex; align-items:center; gap:4px;">
          <strong class="ped-num-label">${numVisual}.</strong>
          <input
            type="text"
            class="field-line ped-detalle-input"
            value="${escaparAtributo(detalle)}"
            placeholder="Detallar material pedagógico del aula..."
          />
          <button
            type="button"
            class="btn-tiny-danger btn-del-ped-row no-print"
            title="Eliminar fila"
            style="padding:1px 6px;"
          >&times;</button>
        </div>
      </td>
      <td class="center">
        <input type="radio" name="${radioGroupName}" class="ped-estado-radio" value="BUENO" ${estadoNorm === 'BUENO' ? 'checked' : ''} />
      </td>
      <td class="center">
        <input type="radio" name="${radioGroupName}" class="ped-estado-radio" value="REGULAR" ${estadoNorm === 'REGULAR' ? 'checked' : ''} />
      </td>
      <td class="center">
        <input type="radio" name="${radioGroupName}" class="ped-estado-radio" value="MALO" ${estadoNorm === 'MALO' ? 'checked' : ''} />
      </td>
    `;

    tbody.appendChild(tr);
    renumerarFilasPedagogicasTransicion();

    // Enfocar automáticamente el campo recién agregado si está vacío
    if (!detalle) {
      const inp = tr.querySelector('.ped-detalle-input');
      if (inp) inp.focus();
    }
  }

  function eliminarFilaPedagogicaTransicion(trEl) {
    const tbody = document.getElementById('tbody-pedagogicos-transicion');
    if (!tbody || !trEl) return;

    const filas = tbody.querySelectorAll('.fila-pedagogica-item');
    if (filas.length <= 1) {
      // Conservar siempre al menos 1 fila limpia en pantalla
      const inp = trEl.querySelector('.ped-detalle-input');
      if (inp) inp.value = '';
      trEl.querySelectorAll('.ped-estado-radio').forEach((r) => {
        r.checked = false;
      });
      return;
    }

    trEl.remove();
    renumerarFilasPedagogicasTransicion();
  }

  function resetearFilasPedagogicasTransicion() {
    inicializarTablaPedagogicaTransicion();
    const tbody = document.getElementById('tbody-pedagogicos-transicion');
    if (!tbody) return;

    tbody.innerHTML = '';
    secuenciaFilaPedagogica = 0;
    agregarFilaPedagogicaTransicion('', '');
  }

  function leerFilasPedagogicasTransicion() {
    const tbody = document.getElementById('tbody-pedagogicos-transicion');
    if (!tbody) return [];

    const resultado = [];
    const filas = tbody.querySelectorAll('.fila-pedagogica-item');

    filas.forEach((tr) => {
      const inp = tr.querySelector('.ped-detalle-input');
      const detalle = inp ? inp.value.trim() : '';
      const radioSel = tr.querySelector('.ped-estado-radio:checked');
      const estado = radioSel ? radioSel.value.trim() : '';

      if (detalle || estado) {
        resultado.push({
          orden: resultado.length + 1,
          detalle: detalle,
          estado: estado
        });
      }
    });

    return resultado;
  }

  /* === SECCIÓN 3: CAMBIO DE DEPENDENCIA Y PAGINACIÓN DINÁMICA === */
  function cambiarDependencia(tipoDependencia) {
    const tipo = (tipoDependencia || 'SALON').toUpperCase();
    const formObjetivo = document.getElementById(`form-${tipo}`);
    if (!formObjetivo) return;

    if (tipo === 'TRANSICION') {
      inicializarTablaPedagogicaTransicion();
    }

    // Actualizar botones visuales del selector
    document.querySelectorAll('.dep-option').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.dep === tipo);
    });

    // Ocultar todos los formularios y mostrar únicamente el seleccionado
    document.querySelectorAll('.formato-oficial').forEach((form) => {
      const esActivo = form.id === `form-${tipo}`;
      form.classList.toggle('hidden', !esActivo);
      form.classList.toggle('activo', esActivo);
    });

    const inputTipo = document.getElementById('input-tipo-dependencia');
    if (inputTipo) inputTipo.value = tipo;

    // Recalcular numeración de páginas con los QR actualmente cargados
    const totalQR = window.ScannerManager ? window.ScannerManager.obtenerListaBienes().length : 0;
    actualizarPaginacion(totalQR);
  }

  function obtenerTipoActivo() {
    const inputTipo = document.getElementById('input-tipo-dependencia');
    return (inputTipo && inputTipo.value) ? inputTipo.value.toUpperCase() : 'SALON';
  }

  function obtenerFormularioActivo() {
    const tipo = obtenerTipoActivo();
    return document.getElementById(`form-${tipo}`);
  }

  /**
   * Calcula y actualiza el indicador "PÁG. 1 DE X" según el formato, filas pedagógicas y QR anexos
   */
  function actualizarPaginacion(cantidadBienesQR = 0) {
    const tipo = obtenerTipoActivo();
    const metaDep = window.ConfigManager.APP_CONFIG.DEPENDENCIAS[tipo] || { paginasBase: 1 };

    let paginasExtraFormato = 0;
    if (tipo === 'TRANSICION') {
      const tbody = document.getElementById('tbody-pedagogicos-transicion');
      const totalFilasPed = tbody ? tbody.querySelectorAll('.fila-pedagogica-item').length : 1;
      if (totalFilasPed > 6) {
        paginasExtraFormato = Math.ceil((totalFilasPed - 6) / 14);
      }
    }

    const paginasAnexo = cantidadBienesQR > 0 ? Math.ceil(cantidadBienesQR / 3) : 0;
    const totalPaginas = metaDep.paginasBase + paginasExtraFormato + paginasAnexo;

    const formActivo = obtenerFormularioActivo();
    if (!formActivo) return;

    const spanPag = formActivo.querySelector('.pag-dinamica');
    if (spanPag) {
      spanPag.textContent = `1 DE ${totalPaginas}`;
    }
  }

  /* === SECCIÓN 4: LECTURA DE CAMPOS Y CONSOLIDACIÓN PARA EXCEL === */
  function leerCamposCrudos(formEl) {
    const campos = {};

    // 1. Inputs de texto, número y textareas con data-field
    formEl.querySelectorAll('[data-field]').forEach((el) => {
      const key = el.dataset.field;
      if (el.type === 'number') {
        campos[key] = el.value === '' ? '' : Number(el.value);
      } else {
        campos[key] = el.value.trim();
      }
    });

    // 2. Grupos de botones de radio con data-radio-group
    const gruposVistos = new Set();
    formEl.querySelectorAll('input[type="radio"][data-radio-group]').forEach((radio) => {
      const groupName = radio.dataset.radioGroup;
      if (gruposVistos.has(groupName)) return;
      gruposVistos.add(groupName);

      const seleccionado = formEl.querySelector(
        `input[type="radio"][data-radio-group="${groupName}"]:checked`
      );
      campos[groupName] = seleccionado ? seleccionado.value : '';
    });

    return campos;
  }

  function sumarInputsPorClase(formEl, selectorClase) {
    let total = 0;
    formEl.querySelectorAll(selectorClase).forEach((inp) => {
      const val = parseInt(inp.value, 10);
      if (!isNaN(val) && val > 0) total += val;
    });
    return total;
  }

  function resumirEstadosMultiples(listaEstados) {
    const validos = listaEstados.filter(Boolean);
    if (validos.length === 0) return 'N/A';
    if (validos.includes('MALO')) return 'MALO';
    if (validos.includes('REGULAR')) return 'REGULAR';
    return 'BUENO';
  }

  /**
   * Valida y construye el paquete de datos listo para enviar a handleGuardarActa()
   */
  function recopilarDatosFormulario() {
    const tipo = obtenerTipoActivo();
    const formEl = obtenerFormularioActivo();
    if (!formEl) {
      return { valido: false, error: 'No se encontró el formulario activo.' };
    }

    const campos = leerCamposCrudos(formEl);
    const ccDocente = (document.getElementById('input-cc-docente')?.value || '').trim();
    campos.CC_DOCENTE = ccDocente;

    // Validaciones mínimas obligatorias
    if (!campos.SALON_DEPENDENCIA) {
      return {
        valido: false,
        error: 'Por favor ingresa el nombre o número del salón / dependencia.'
      };
    }
    if (!campos.NOMBRE_TITULAR_DOCENTE) {
      return {
        valido: false,
        error: 'Por favor ingresa el nombre del titular o docente responsable.'
      };
    }

    // Consolidación específica por dependencia para las 39 columnas de ACTAS_DEPENDENCIAS
    let aireCant = Number(campos.AIRE_ACOND_CANT || 0);
    let aireEstado = campos.AIRE_ACOND_ESTADO || 'N/A';
    let tableroCant = Number(campos.TABLERO_CANT || (campos.TABLERO_ESTADO ? 1 : 0));
    let videoBeamInfo = 'N/A';
    let mesaPlasticaInfo = 'N/A';
    let sillaPlasticaInfo = 'N/A';
    let elementosPedagogicos = campos.ELEMENTOS_PEDAGOGICOS || '';

    if (tipo === 'SALON') {
      const detPed = campos.SALON_PEDAGOGICOS_DETALLE || '';
      const estPed = campos.SALON_PEDAGOGICOS_ESTADO || '';
      if (detPed || estPed) {
        elementosPedagogicos = [detPed, estPed].filter(Boolean).join(' - ');
      }
    } else if (tipo === 'TRANSICION') {
      const listaPed = leerFilasPedagogicasTransicion();
      campos.TRANSICION_PEDAGOGICOS_LISTA = listaPed;

      if (listaPed.length > 0) {
        elementosPedagogicos = listaPed
          .map((item, idx) => {
            const desc = item.detalle || 'Material pedagógico';
            const est = item.estado ? ` [${item.estado}]` : '';
            return `${idx + 1}. ${desc}${est}`;
          })
          .join(' | ');
      }
    } else if (tipo === 'AUDITORIO') {
      const estadosAires = [campos.AUD_AIRE_1, campos.AUD_AIRE_2, campos.AUD_AIRE_3];
      const airesEvaluados = estadosAires.filter(Boolean).length;
      aireCant = airesEvaluados > 0 ? airesEvaluados : 3;
      aireEstado = resumirEstadosMultiples(estadosAires);
      tableroCant = 1;
      videoBeamInfo = campos.AUD_VIDEO_BEAM ? `1 Video Beam - ${campos.AUD_VIDEO_BEAM}` : 'N/A';
    } else if (tipo === 'PRIMERA_INFANCIA') {
      videoBeamInfo = campos.PI_VIDEO_BEAM ? `1 Video Beam - ${campos.PI_VIDEO_BEAM}` : 'N/A';
      if (campos.PI_MESA_PLASTICA_CANT !== '' || campos.PI_MESA_PLASTICA_EST) {
        mesaPlasticaInfo = `Cant: ${campos.PI_MESA_PLASTICA_CANT || 0} (${campos.PI_MESA_PLASTICA_EST || 'N/R'})`;
      }
      if (campos.PI_SILLA_PLASTICA_CANT !== '' || campos.PI_SILLA_PLASTICA_EST) {
        sillaPlasticaInfo = `Cant: ${campos.PI_SILLA_PLASTICA_CANT || 0} (${campos.PI_SILLA_PLASTICA_EST || 'N/R'})`;
      }
    } else if (tipo === 'AULA_HIBRIDA') {
      const estadosAiresHib = [campos.HIB_AIRE_1, campos.HIB_AIRE_2];
      const airesHibEval = estadosAiresHib.filter(Boolean).length;
      aireCant = airesHibEval > 0 ? airesHibEval : 2;
      aireEstado = resumirEstadosMultiples(estadosAiresHib);
      videoBeamInfo = campos.HIB_VIDEO_BEAM_POLY
        ? `Video Beam Poly - ${campos.HIB_VIDEO_BEAM_POLY}`
        : 'N/A';
    }

    // Totales de pupitres y sillas (aplica en SALON, TRANSICION y AULA_HIBRIDA; 0 en los demás)
    const pupitresBuenos = sumarInputsPorClase(formEl, '.pup-bueno');
    const pupitresReparar = sumarInputsPorClase(formEl, '.pup-rep');
    const pupitresDanados = sumarInputsPorClase(formEl, '.pup-dan');

    const sillasBuenas = sumarInputsPorClase(formEl, '.sil-buena');
    const sillasReparar = sumarInputsPorClase(formEl, '.sil-rep');
    const sillasDanadas = sumarInputsPorClase(formEl, '.sil-dan');

    const actaConsolidada = {
      ID_ACTA: estadoEdicion.idActa || '',
      FECHA_REGISTRO: estadoEdicion.fechaRegistro || '',
      FECHA_FORMATO: campos.FECHA_FORMATO || '17/01/17',
      TIPO_DEPENDENCIA: tipo,
      SALON_DEPENDENCIA: campos.SALON_DEPENDENCIA,
      NOMBRE_TITULAR_DOCENTE: campos.NOMBRE_TITULAR_DOCENTE,
      CC_DOCENTE: ccDocente,
      GRADO: campos.GRADO || '',
      NRO_ESTUDIANTES: campos.NRO_ESTUDIANTES === '' ? '' : Number(campos.NRO_ESTUDIANTES),
      INVENTARIO_ANIO: campos.INVENTARIO_ANIO || new Date().getFullYear(),
      AIRE_ACOND_CANT: aireCant,
      AIRE_ACOND_ESTADO: aireEstado,
      CONTROL_AIRE_ESTADO: campos.CONTROL_AIRE_ESTADO || 'N/A',
      TABLERO_CANT: tableroCant,
      TABLERO_ESTADO: campos.TABLERO_ESTADO || 'N/A',
      ESCRITORIO_DOC_ESTADO: campos.ESCRITORIO_DOC_ESTADO || 'N/A',
      SILLA_DOC_ESTADO: campos.SILLA_DOC_ESTADO || 'N/A',
      VIDEO_BEAM_INFO: videoBeamInfo,
      CAMARA_POLY_ESTADO: campos.CAMARA_POLY_ESTADO || 'N/A',
      ROUTER_ESTADO: campos.ROUTER_ESTADO || 'N/A',
      TV_SAMSUNG_ESTADO: campos.TV_SAMSUNG_ESTADO || 'N/A',
      MESA_PLASTICA_INFO: mesaPlasticaInfo,
      SILLA_PLASTICA_INFO: sillaPlasticaInfo,
      PUPITRES_BUENOS: pupitresBuenos,
      PUPITRES_REPARAR: pupitresReparar,
      PUPITRES_DANADOS: pupitresDanados,
      SILLAS_BUENAS: sillasBuenas,
      SILLAS_REPARAR: sillasReparar,
      SILLAS_DANADAS: sillasDanadas,
      ESTADO_PISO: campos.ESTADO_PISO || 'N/A',
      ESTADO_TECHO: campos.ESTADO_TECHO || 'N/A',
      ELEMENTOS_PEDAGOGICOS: elementosPedagogicos,
      NECESIDADES_AULA: campos.NECESIDADES_AULA || '',
      OBSERVACIONES: campos.OBSERVACIONES || '',
      URL_FIRMA_DOCENTE: estadoEdicion.urlFirmaExistente || '',
      URL_PDF_ACTA: estadoEdicion.urlPdfExistente || '',
      ESTADO_ACTA: 'FIRMADA'
    };

    const formularioCompleto = {
      cod: window.ConfigManager.APP_CONFIG.INSTITUCION.CODIGO_FORMATO,
      version: window.ConfigManager.APP_CONFIG.INSTITUCION.VERSION_FORMATO,
      formato: tipo,
      campos: campos
    };

    return {
      valido: true,
      acta: actaConsolidada,
      formularioCompleto: formularioCompleto
    };
  }

  /* === SECCIÓN 5: CARGA DE ACTA EXISTENTE PARA EDICIÓN DESDE EXCEL === */
  function cargarActaEnFormulario(respuestaBackend) {
    const acta = respuestaBackend.acta || {};
    const formCompleto = respuestaBackend.formularioCompleto || {};
    const camposGuardados = formCompleto.campos || {};

    const tipo = (acta.TIPO_DEPENDENCIA || formCompleto.formato || 'SALON').toUpperCase();
    limpiarFormulario(false);
    cambiarDependencia(tipo);

    // Activar estado y banner de edición
    estadoEdicion.idActa = acta.ID_ACTA || '';
    estadoEdicion.fechaRegistro = acta.FECHA_REGISTRO || '';
    estadoEdicion.urlFirmaExistente = acta.URL_FIRMA_DOCENTE || '';
    estadoEdicion.urlPdfExistente = acta.URL_PDF_ACTA || '';

    const inputId = document.getElementById('input-id-acta');
    if (inputId) inputId.value = estadoEdicion.idActa;

    const lblIdEdicion = document.getElementById('lbl-id-acta-edicion');
    if (lblIdEdicion) {
      lblIdEdicion.textContent = `${estadoEdicion.idActa} (${acta.SALON_DEPENDENCIA || ''})`;
    }

    const bannerEdicion = document.getElementById('banner-edicion');
    if (bannerEdicion) bannerEdicion.classList.remove('hidden');

    const formEl = obtenerFormularioActivo();
    if (!formEl) return;

    // Combinar valores de respaldo desde las columnas planas + JSON exacto de cada celda
    const fuenteDatos = Object.assign({}, acta, camposGuardados);

    // Restaurar inputs y textareas con data-field
    formEl.querySelectorAll('[data-field]').forEach((el) => {
      const key = el.dataset.field;
      if (fuenteDatos[key] !== undefined && fuenteDatos[key] !== null) {
        el.value = fuenteDatos[key];
      }
    });

    // Restaurar botones de radio con data-radio-group
    formEl.querySelectorAll('input[type="radio"][data-radio-group]').forEach((radio) => {
      const groupName = radio.dataset.radioGroup;
      const valGuardado = String(fuenteDatos[groupName] || '').toUpperCase();
      radio.checked = (valGuardado !== '' && radio.value.toUpperCase() === valGuardado);
    });

    // Reconstruir filas dinámicas de materiales pedagógicos si es TRANSICION
    if (tipo === 'TRANSICION') {
      const tbody = document.getElementById('tbody-pedagogicos-transicion');
      if (tbody) {
        const listaGuardada = Array.isArray(camposGuardados.TRANSICION_PEDAGOGICOS_LISTA)
          ? camposGuardados.TRANSICION_PEDAGOGICOS_LISTA
          : [];

        if (listaGuardada.length > 0) {
          tbody.innerHTML = '';
          secuenciaFilaPedagogica = 0;
          listaGuardada.forEach((item) => {
            agregarFilaPedagogicaTransicion(item.detalle || '', item.estado || '');
          });
        } else if (acta.ELEMENTOS_PEDAGOGICOS) {
          // Respaldo si el registro proviene solo de texto plano separado por "|"
          const partes = String(acta.ELEMENTOS_PEDAGOGICOS).split('|').map((p) => p.trim()).filter(Boolean);
          if (partes.length > 0) {
            tbody.innerHTML = '';
            secuenciaFilaPedagogica = 0;
            partes.forEach((p) => {
              const sinIndice = p.replace(/^\d+\.\s*/, '');
              const matchEst = sinIndice.match(/\[(BUENO|REGULAR|MALO)\]$/i);
              const est = matchEst ? matchEst[1].toUpperCase() : '';
              const det = sinIndice.replace(/\s*\[(BUENO|REGULAR|MALO)\]$/i, '').trim();
              agregarFilaPedagogicaTransicion(det, est);
            });
          }
        }
      }
    }

    // Restaurar cédula del docente
    const inputCC = document.getElementById('input-cc-docente');
    if (inputCC) {
      inputCC.value = fuenteDatos.CC_DOCENTE || '';
    }

    // Mostrar vista previa de firma guardada en Drive si existe
    const imgFirma = document.getElementById('img-firma-guardada');
    if (imgFirma && estadoEdicion.urlFirmaExistente) {
      const urlVisual = convertirUrlDriveVisual(estadoEdicion.urlFirmaExistente);
      imgFirma.src = urlVisual;
      imgFirma.classList.remove('hidden');
    }
  }

  function convertirUrlDriveVisual(url) {
    const match = String(url || '').match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
      return `https://lh3.googleusercontent.com/d/${match[1]}`;
    }
    return url;
  }

  /* === SECCIÓN 6: REINICIO Y LIMPIEZA DEL FORMULARIO === */
  function limpiarFormulario(resetearBienesQR = true) {
    estadoEdicion.idActa = '';
    estadoEdicion.fechaRegistro = '';
    estadoEdicion.urlFirmaExistente = '';
    estadoEdicion.urlPdfExistente = '';

    const inputId = document.getElementById('input-id-acta');
    if (inputId) inputId.value = '';

    const bannerEdicion = document.getElementById('banner-edicion');
    if (bannerEdicion) bannerEdicion.classList.add('hidden');

    document.querySelectorAll('.formato-oficial').forEach((form) => {
      form.reset();
    });

    // Restablecer la tabla pedagógica de Transición a 1 única fila limpia
    resetearFilasPedagogicasTransicion();

    const inputCC = document.getElementById('input-cc-docente');
    if (inputCC) inputCC.value = '';

    const imgFirma = document.getElementById('img-firma-guardada');
    if (imgFirma) {
      imgFirma.src = '';
      imgFirma.classList.add('hidden');
    }

    if (resetearBienesQR && window.ScannerManager) {
      window.ScannerManager.limpiarBienes();
    }

    actualizarPaginacion(0);
  }

  function obtenerEstadoEdicion() {
    return Object.assign({}, estadoEdicion);
  }

  function escaparAtributo(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Inicializar delegación de tabla pedagógica de Transición al cargar módulo
  inicializarTablaPedagogicaTransicion();

  return {
    cambiarDependencia,
    obtenerTipoActivo,
    obtenerFormularioActivo,
    actualizarPaginacion,
    recopilarDatosFormulario,
    cargarActaEnFormulario,
    limpiarFormulario,
    obtenerEstadoEdicion,
    agregarFilaPedagogicaTransicion,
    resetearFilasPedagogicasTransicion
  };
})();
