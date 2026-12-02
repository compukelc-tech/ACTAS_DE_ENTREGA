/**
 * ============================================================================
 * SISTEMA DE ACTAS DE ENTREGA E INVENTARIO (CÓD. GA-R26) - GENERADOR DE PDF
 * Institución Educativa San Francisco de Sales | Desarrollado por compukelc
 * Versión: 1.0.12 (División limpia de tablas con encabezado + Firma Drive Base64)
 * ============================================================================
 */

window.PdfBuilder = (() => {
  /* === SECCIÓN 1: CONVERSIÓN SEGURA DE IMAGEN REMOTA (FIRMA DRIVE) A BASE64 === */
  function convertirImagenUrlABase64(url) {
    return new Promise((resolve) => {
      if (!url) {
        resolve('');
        return;
      }
      if (String(url).startsWith('data:image')) {
        resolve(url);
        return;
      }

      const timer = setTimeout(() => resolve(''), 2800);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        clearTimeout(timer);
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width || 380;
          canvas.height = img.naturalHeight || img.height || 120;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          resolve(canvas.toDataURL('image/png'));
        } catch (e) {
          resolve('');
        }
      };
      img.onerror = () => {
        clearTimeout(timer);
        resolve('');
      };
      img.src = url;
    });
  }

  /* === SECCIÓN 2: PAGINACIÓN DETERMINÍSTICA EN HOJA OFICIO ESTÁNDAR === */
  function aplicarSaltosDePaginaExactos(clon, anchoPdfPx) {
    // Hoja Oficio Estándar (Legal): 215.9mm x 355.6mm
    // Márgenes [8, 8, 12, 8] mm => área útil: 199.9mm ancho x 335.6mm alto
    const ANCHO_UTIL_MM = 199.9;
    const ALTO_UTIL_MM = 335.6;
    const EXACT_PAGE_PX = Math.floor(anchoPdfPx * (ALTO_UTIL_MM / ANCHO_UTIL_MM));
    const MARGEN_SEGURIDAD_PX = 24;

    // Bloques indivisibles en orden visual de aparición
    const candidatos = Array.from(
      clon.querySelectorAll(
        '.tbl-institucional, .tbl-datos-generales, .tbl-grid, .fila-pedagogica-item, .clausula-box, .obs-box, .firma-section, .anexo-header, .qr-bien-card'
      )
    ).filter((el) => {
      // Si la tabla contiene filas pedagógicas dinámicas, evaluar fila por fila para dividir limpiamente
      if (el.classList.contains('tbl-grid') && el.querySelector('.fila-pedagogica-item')) {
        return false;
      }
      return true;
    });

    candidatos.forEach((bloque) => {
      if (!bloque.isConnected) return;

      const clonRect = clon.getBoundingClientRect();
      const rect = bloque.getBoundingClientRect();
      const relTop = rect.top - clonRect.top;

      const estilo = window.getComputedStyle(bloque);
      const marginBottom = parseFloat(estilo.marginBottom) || 0;
      const alturaTotalBloque = rect.height + marginBottom;

      if (alturaTotalBloque <= 0 || alturaTotalBloque >= EXACT_PAGE_PX) return;

      const indicePagina = Math.floor(relTop / EXACT_PAGE_PX);
      const inicioPaginaActual = indicePagina * EXACT_PAGE_PX;
      const posicionEnPagina = relTop - inicioPaginaActual;

      // Si el bloque cruza el límite inferior de la hoja Oficio actual, empujarlo completo a la siguiente
      if (posicionEnPagina > 24 && (posicionEnPagina + alturaTotalBloque + MARGEN_SEGURIDAD_PX) > EXACT_PAGE_PX) {
        if (bloque.tagName === 'TR' && bloque.classList.contains('fila-pedagogica-item')) {
          dividirTablaEnFilaPedagogica(bloque, clon, EXACT_PAGE_PX);
        } else if (bloque.parentNode) {
          const saltoNecesario = Math.ceil(EXACT_PAGE_PX - posicionEnPagina) + 6;
          const spacer = crearEspaciadorPagina(saltoNecesario);
          bloque.parentNode.insertBefore(spacer, bloque);
        }
      }
    });

    const alturaFinal = clon.scrollHeight || EXACT_PAGE_PX;
    const totalPaginas = Math.max(1, Math.ceil((alturaFinal - 28) / EXACT_PAGE_PX));
    return { totalPaginas, pageHeightPx: EXACT_PAGE_PX };
  }

  /**
   * Cierra limpiamente la tabla actual antes de la fila que desborda, salta a la siguiente
   * hoja Oficio y abre una nueva tabla con el mismo encabezado oficial (<thead>).
   */
  function dividirTablaEnFilaPedagogica(filaDesbordada, clon, exactPagePx) {
    const tablaActual = filaDesbordada.closest('table');
    const tbodyActual = filaDesbordada.parentNode;
    if (!tablaActual || !tbodyActual || !tablaActual.parentNode) return;

    const clonRect = clon.getBoundingClientRect();

    // Si es la primera fila de la tabla, mover toda la tabla completa (con su encabezado) a la siguiente hoja
    if (!filaDesbordada.previousElementSibling) {
      const rectTabla = tablaActual.getBoundingClientRect();
      const relTopTabla = rectTabla.top - clonRect.top;
      const posTablaEnPagina = relTopTabla - (Math.floor(relTopTabla / exactPagePx) * exactPagePx);
      if (posTablaEnPagina > 24) {
        const saltoTabla = Math.ceil(exactPagePx - posTablaEnPagina) + 6;
        tablaActual.parentNode.insertBefore(crearEspaciadorPagina(saltoTabla), tablaActual);
      }
      return;
    }

    // 1. Crear nueva tabla continuación con las mismas clases y estilos
    const nuevaTabla = document.createElement('table');
    nuevaTabla.className = tablaActual.className;
    if (tablaActual.getAttribute('style')) {
      nuevaTabla.setAttribute('style', tablaActual.getAttribute('style'));
    }

    // 2. Clonar el encabezado oficial (<thead>) para que la nueva página tenga cabecera completa
    const theadOriginal = tablaActual.querySelector('thead');
    if (theadOriginal) {
      nuevaTabla.appendChild(theadOriginal.cloneNode(true));
    }

    // 3. Crear nuevo <tbody> y trasladar esta fila y todas las siguientes
    const nuevoTbody = document.createElement('tbody');
    let cursor = filaDesbordada;
    while (cursor) {
      const siguiente = cursor.nextElementSibling;
      nuevoTbody.appendChild(cursor);
      cursor = siguiente;
    }
    nuevaTabla.appendChild(nuevoTbody);

    // 4. Cerrar margen inferior de la tabla superior e insertar espaciador + nueva tabla
    tablaActual.style.setProperty('margin-bottom', '0px', 'important');

    const rectCorte = tablaActual.getBoundingClientRect();
    const finTablaActual = rectCorte.bottom - clonRect.top;
    const posFinEnPagina = finTablaActual - (Math.floor(finTablaActual / exactPagePx) * exactPagePx);
    const saltoExacto = Math.max(8, Math.ceil(exactPagePx - posFinEnPagina) + 6);

    const spacer = crearEspaciadorPagina(saltoExacto);
    const padre = tablaActual.parentNode;
    const nodoSiguiente = tablaActual.nextSibling;

    padre.insertBefore(spacer, nodoSiguiente);
    padre.insertBefore(nuevaTabla, nodoSiguiente);
  }

  function crearEspaciadorPagina(alturaPx) {
    const spacer = document.createElement('div');
    spacer.className = 'pdf-auto-spacer';
    spacer.style.display = 'block';
    spacer.style.width = '100%';
    spacer.style.height = `${alturaPx}px`;
    spacer.style.margin = '0';
    spacer.style.padding = '0';
    spacer.style.border = 'none';
    return spacer;
  }

  /* === SECCIÓN 3: CREACIÓN DE CLON LIMPIO EN ESCENARIO FIJO (0,0) === */
  function crearEscenarioClonadoPdf(wrapper, firmaBase64Limpia) {
    const ANCHO_PDF_PX = 730;

    // 1. Crear escenario anclado en (0,0) detrás del #loader-global (z-index: 500)
    const stage = document.createElement('div');
    stage.id = 'pdf-render-stage';
    stage.style.position = 'absolute';
    stage.style.left = '0px';
    stage.style.top = '0px';
    stage.style.width = `${ANCHO_PDF_PX}px`;
    stage.style.backgroundColor = '#ffffff';
    stage.style.zIndex = '400';
    stage.style.margin = '0';
    stage.style.padding = '0';
    stage.style.overflow = 'visible';

    // 2. Clonar el contenedor del documento y forzar ancho exacto de 730px
    const clon = wrapper.cloneNode(true);
    clon.id = 'documento-acta-clon-pdf';
    clon.classList.add('pdf-export-mode');
    clon.style.setProperty('width', `${ANCHO_PDF_PX}px`, 'important');
    clon.style.setProperty('max-width', `${ANCHO_PDF_PX}px`, 'important');
    clon.style.setProperty('min-width', `${ANCHO_PDF_PX}px`, 'important');
    clon.style.setProperty('margin', '0', 'important');
    clon.style.setProperty('padding', '10px 12px 32px 12px', 'important');
    clon.style.setProperty('box-sizing', 'border-box', 'important');
    clon.style.setProperty('overflow', 'visible', 'important');

    // 3. Eliminar formularios ocultos de otras dependencias y controles .no-print
    clon.querySelectorAll('.formato-oficial.hidden').forEach((f) => f.remove());
    clon.querySelectorAll('.no-print').forEach((el) => el.remove());

    // 4. Si hay 0 bienes QR vinculados, ocultar la sección de anexo
    const totalQR = window.ScannerManager ? window.ScannerManager.obtenerListaBienes().length : 0;
    const seccionAnexo = clon.querySelector('.anexo-qr-section');
    if (seccionAnexo) {
      if (totalQR === 0) {
        seccionAnexo.remove();
      } else {
        seccionAnexo.style.setProperty('display', 'block', 'important');
        seccionAnexo.style.setProperty('overflow', 'visible', 'important');
      }
    }

    const listaBienesClon = clon.querySelector('#lista-bienes-qr');
    if (listaBienesClon) {
      listaBienesClon.style.setProperty('display', 'block', 'important');
      listaBienesClon.style.setProperty('overflow', 'visible', 'important');
    }

    // 5. Sincronizar valores vivos desde el formulario activo original hacia el clon
    const formOrigActivo = wrapper.querySelector('.formato-oficial.activo');
    const formClonActivo = clon.querySelector('.formato-oficial.activo');

    if (formOrigActivo && formClonActivo) {
      const camposOrig = formOrigActivo.querySelectorAll('input, textarea');
      const camposClon = formClonActivo.querySelectorAll('input, textarea');
      camposOrig.forEach((origEl, i) => {
        const clonEl = camposClon[i];
        if (!clonEl) return;
        if (origEl.type === 'radio' || origEl.type === 'checkbox') {
          clonEl.checked = origEl.checked;
        } else {
          clonEl.value = origEl.value;
        }
      });
    }

    // Sincronizar cédula y observaciones de tarjetas QR
    const ccOrig = wrapper.querySelector('#input-cc-docente');
    const ccClon = clon.querySelector('#input-cc-docente');
    if (ccOrig && ccClon) ccClon.value = ccOrig.value;

    const qrObsOrig = wrapper.querySelectorAll('.qr-obs-input');
    const qrObsClon = clon.querySelectorAll('.qr-obs-input');
    qrObsOrig.forEach((origEl, i) => {
      if (qrObsClon[i]) qrObsClon[i].value = origEl.value;
    });

    // 6. Convertir todos los <input> en texto plano o casillas marcadas (sin placeholders)
    clon.querySelectorAll('input').forEach((inp) => {
      if (inp.type === 'hidden') {
        inp.remove();
        return;
      }

      if (inp.type === 'radio') {
        const marca = document.createElement('span');
        marca.style.display = 'inline-block';
        marca.style.width = '14px';
        marca.style.height = '14px';
        marca.style.lineHeight = '13px';
        marca.style.textAlign = 'center';
        marca.style.fontWeight = '700';
        marca.style.fontSize = '11px';
        marca.style.border = '1px solid #000000';
        marca.textContent = inp.checked ? 'X' : '';
        inp.parentNode.replaceChild(marca, inp);
        return;
      }

      const spanVal = document.createElement('span');
      const valorLimpio = (inp.value || '').trim();
      spanVal.textContent = valorLimpio;
      spanVal.style.fontFamily = 'Arial, Helvetica, sans-serif';
      spanVal.style.color = '#000000';

      if (inp.classList.contains('inline-input') || inp.classList.contains('inline-year')) {
        spanVal.style.display = 'inline-block';
        spanVal.style.minWidth = '42px';
        spanVal.style.borderBottom = '1px solid #000000';
        spanVal.style.fontWeight = '700';
        spanVal.style.fontSize = '11px';
        spanVal.style.padding = '0 3px';
      } else if (inp.classList.contains('inline-num')) {
        spanVal.style.display = 'inline-block';
        spanVal.style.minWidth = '28px';
        spanVal.style.border = '1px solid #000000';
        spanVal.style.textAlign = 'center';
        spanVal.style.fontWeight = '700';
        spanVal.style.fontSize = '11px';
        spanVal.style.padding = '1px 4px';
        spanVal.style.marginLeft = '4px';
      } else if (inp.classList.contains('cell-num') || inp.classList.contains('cell-txt')) {
        spanVal.style.display = 'block';
        spanVal.style.width = '100%';
        spanVal.style.textAlign = 'center';
        spanVal.style.fontWeight = '700';
        spanVal.style.fontSize = '10.5px';
        spanVal.style.minHeight = '14px';
      } else if (inp.classList.contains('ped-detalle-input')) {
        spanVal.style.display = 'block';
        spanVal.style.flex = '1';
        spanVal.style.minHeight = '15px';
        spanVal.style.borderBottom = '1px solid #000000';
        spanVal.style.fontSize = '10.5px';
        spanVal.style.padding = '1px 3px';
      } else {
        spanVal.style.display = 'block';
        spanVal.style.width = '100%';
        spanVal.style.minHeight = '16px';
        spanVal.style.borderBottom = '1px solid #000000';
        spanVal.style.fontSize = '11px';
        spanVal.style.padding = '2px 2px 1px';
      }

      inp.parentNode.replaceChild(spanVal, inp);
    });

    // 7. Convertir todos los <textarea> en bloques <div> expandibles
    clon.querySelectorAll('textarea').forEach((ta) => {
      const bloqueTxt = document.createElement('div');
      bloqueTxt.style.minHeight = '30px';
      bloqueTxt.style.fontSize = '10.5px';
      bloqueTxt.style.lineHeight = '1.35';
      bloqueTxt.style.whiteSpace = 'pre-wrap';
      bloqueTxt.style.wordBreak = 'break-word';
      bloqueTxt.style.padding = '2px 4px';
      bloqueTxt.style.color = '#000000';
      bloqueTxt.textContent = (ta.value || '').trim() || ' ';
      ta.parentNode.replaceChild(bloqueTxt, ta);
    });

    // 8. Ajustar tarjetas QR y cuadros de imagen para que NO recorten bordes
    clon.querySelectorAll('.qr-bien-card').forEach((card) => {
      card.style.setProperty('display', 'block', 'important');
      card.style.setProperty('height', 'auto', 'important');
      card.style.setProperty('overflow', 'visible', 'important');
      card.style.setProperty('margin-bottom', '10px', 'important');
    });

    clon.querySelectorAll('.qr-bien-body').forEach((body) => {
      body.style.setProperty('display', 'flex', 'important');
      body.style.setProperty('align-items', 'stretch', 'important');
      body.style.setProperty('height', 'auto', 'important');
    });

    clon.querySelectorAll('.qr-bien-foto').forEach((fotoBox) => {
      fotoBox.style.setProperty('width', '175px', 'important');
      fotoBox.style.setProperty('min-width', '175px', 'important');
      fotoBox.style.setProperty('height', 'auto', 'important');
      fotoBox.style.setProperty('padding', '5px', 'important');
      fotoBox.style.setProperty('display', 'flex', 'important');
      fotoBox.style.setProperty('align-items', 'center', 'important');
      fotoBox.style.setProperty('justify-content', 'center', 'important');
      fotoBox.style.setProperty('box-sizing', 'border-box', 'important');
    });

    clon.querySelectorAll('.qr-bien-foto img').forEach((img) => {
      img.style.setProperty('display', 'block', 'important');
      img.style.setProperty('width', '100%', 'important');
      img.style.setProperty('max-width', '100%', 'important');
      img.style.setProperty('height', 'auto', 'important');
      img.style.setProperty('max-height', '185px', 'important');
      img.style.setProperty('object-fit', 'contain', 'important');
    });

    // 9. Reemplazar el lienzo de firma por la imagen Base64 de la firma
    const canvasClon = clon.querySelector('#canvas-firma');
    const imgGuardadaClon = clon.querySelector('#img-firma-guardada');
    if (canvasClon) {
      if (firmaBase64Limpia) {
        const imgFirma = document.createElement('img');
        imgFirma.src = firmaBase64Limpia;
        imgFirma.style.maxWidth = '310px';
        imgFirma.style.maxHeight = '90px';
        imgFirma.style.display = 'block';
        imgFirma.style.borderBottom = '1px solid #000000';
        canvasClon.parentNode.replaceChild(imgFirma, canvasClon);
      } else {
        const lineaVacia = document.createElement('div');
        lineaVacia.style.height = '60px';
        lineaVacia.style.borderBottom = '1px solid #000000';
        canvasClon.parentNode.replaceChild(lineaVacia, canvasClon);
      }
    }
    if (imgGuardadaClon) {
      imgGuardadaClon.remove();
    }

    // 10. Proteger contra imágenes externas en tarjetas QR que no estén en Data URI Base64
    clon.querySelectorAll('.qr-bien-foto img').forEach((img) => {
      const src = img.getAttribute('src') || '';
      if (src && !src.startsWith('data:image')) {
        const aviso = document.createElement('div');
        aviso.className = 'qr-sin-foto';
        aviso.textContent = 'Evidencia vinculada en Drive';
        img.parentNode.replaceChild(aviso, img);
      }
    });

    stage.appendChild(clon);
    document.body.appendChild(stage);

    // 11. Calcular saltos de página exactos y división limpia de tablas en hoja Oficio
    const { totalPaginas } = aplicarSaltosDePaginaExactos(clon, ANCHO_PDF_PX);
    const spanPag = clon.querySelector('.pag-dinamica');
    if (spanPag) {
      spanPag.textContent = `1 DE ${totalPaginas}`;
    }

    return { stage, clon, anchoPdfPx: ANCHO_PDF_PX };
  }

  /* === SECCIÓN 4: CONSTRUCCIÓN DEL PDF OFICIO Y NUMERACIÓN DE PÁGINAS === */
  async function construirDocumentoPdf(nombreArchivo, firmaDataUrl = '') {
    if (typeof html2pdf === 'undefined') {
      throw new Error('La librería html2pdf.js aún no ha terminado de cargar.');
    }

    const wrapper = document.getElementById('documento-acta-wrapper');
    if (!wrapper) {
      throw new Error('No se encontró el contenedor del acta para exportar.');
    }

    // Convertir firma remota a Base64 si proviene de Drive
    const firmaBase64Limpia = await convertirImagenUrlABase64(firmaDataUrl);

    const { stage, clon, anchoPdfPx } = crearEscenarioClonadoPdf(wrapper, firmaBase64Limpia);

    try {
      const opciones = {
        margin: [8, 8, 12, 8],
        filename: nombreArchivo,
        image: { type: 'jpeg', quality: 0.94 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          logging: false,
          x: 0,
          y: 0,
          scrollX: 0,
          scrollY: 0,
          width: anchoPdfPx,
          windowWidth: anchoPdfPx + 30
        },
        jsPDF: {
          unit: 'mm',
          format: 'legal',
          orientation: 'portrait'
        },
        pagebreak: {
          mode: ['legacy']
        }
      };

      const worker = html2pdf().set(opciones).from(clon).toPdf();
      const pdf = await worker.get('pdf');

      // Estampar pie de paginación real (Pág. X de Y)
      const totalPaginas = pdf.internal.getNumberOfPages();
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(70, 70, 70);

      for (let i = 1; i <= totalPaginas; i++) {
        pdf.setPage(i);
        pdf.text(
          `CÓD. GA-R26 | Pág. ${i} de ${totalPaginas}`,
          pageWidth - 10,
          pageHeight - 5,
          { align: 'right' }
        );
      }

      return pdf;
    } finally {
      if (stage && stage.parentNode) {
        stage.parentNode.removeChild(stage);
      }
    }
  }

  /* === SECCIÓN 5: DESCARGA COMPATIBLE CON PC Y DISPOSITIVOS MÓVILES === */
  function dispararDescargaBlobPdf(pdf, nombreArchivo) {
    try {
      const blob = pdf.output('blob');
      const urlBlob = URL.createObjectURL(blob);
      const enlace = document.createElement('a');
      enlace.href = urlBlob;
      enlace.download = nombreArchivo;
      enlace.style.display = 'none';
      document.body.appendChild(enlace);
      enlace.click();

      setTimeout(() => {
        if (enlace.parentNode) enlace.parentNode.removeChild(enlace);
        URL.revokeObjectURL(urlBlob);
      }, 10000);
    } catch (e) {
      pdf.save(nombreArchivo);
    }
  }

  /* === SECCIÓN 6: MÉTODOS PÚBLICOS (BASE64 PARA DRIVE Y DESCARGA LOCAL) === */
  function construirNombreArchivo(datosActa, idActa = '') {
    const prefijo = idActa ? `${idActa}_` : 'GA-R26_';
    const tipo = (datosActa && datosActa.TIPO_DEPENDENCIA) ? datosActa.TIPO_DEPENDENCIA : 'ACTA';
    const salon = (datosActa && datosActa.SALON_DEPENDENCIA) ? datosActa.SALON_DEPENDENCIA : 'DEPENDENCIA';
    const limpio = `${tipo}_${salon}`
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '');
    return `${prefijo}${limpio || 'ENTREGA'}.pdf`;
  }

  async function generarPdfBase64(datosActa, firmaDataUrl = '') {
    const nombreArchivo = construirNombreArchivo(datosActa);
    const pdf = await construirDocumentoPdf(nombreArchivo, firmaDataUrl);
    const rawDataUri = pdf.output('datauristring');
    const idxBase64 = rawDataUri.indexOf('base64,');
    if (idxBase64 === -1) {
      throw new Error('No se pudo codificar el PDF en Base64.');
    }
    return 'data:application/pdf;base64,' + rawDataUri.substring(idxBase64 + 7);
  }

  async function descargarPdfLocal(datosActa, firmaDataUrl = '', idActa = '') {
    const nombreArchivo = construirNombreArchivo(datosActa, idActa);
    const pdf = await construirDocumentoPdf(nombreArchivo, firmaDataUrl);
    dispararDescargaBlobPdf(pdf, nombreArchivo);
    return nombreArchivo;
  }

  function descargarDesdeBase64(pdfBase64, nombreArchivo) {
    const idx = String(pdfBase64 || '').indexOf('base64,');
    if (idx === -1) return;
    const raw = atob(pdfBase64.substring(idx + 7));
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) {
      bytes[i] = raw.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const urlBlob = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = urlBlob;
    enlace.download = nombreArchivo;
    enlace.style.display = 'none';
    document.body.appendChild(enlace);
    enlace.click();

    setTimeout(() => {
      if (enlace.parentNode) enlace.parentNode.removeChild(enlace);
      URL.revokeObjectURL(urlBlob);
    }, 10000);
  }

  return {
    generarPdfBase64,
    descargarPdfLocal,
    descargarDesdeBase64,
    construirNombreArchivo
  };
})();
