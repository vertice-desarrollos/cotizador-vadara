/* Cálculo del cotizador. Mismas fórmulas que el Cotizador SI de Excel. */
(function (root) {
  "use strict";

  function pmt(tasaAnual, meses, monto) {
    var r = tasaAnual / 12;
    if (!r) return monto / meses;
    return (monto * r) / (1 - Math.pow(1 + r, -meses));
  }

  /* Matriz del Tablero de Control: precio por m² según nivel y vista. */
  function precioM2(P, nivel, vista) {
    var base = P.precioM2 * Math.pow(1 + P.incNivel, nivel - P.niveles[0]);
    if (P.surSobreNorte && vista === "Sur") return base * (1 + (P.vistas.Norte || 0)) * (1 + (P.vistas.Sur || 0));
    return base * (1 + (P.vistas[vista] || 0));
  }

  /* Mínimo de la cotización manual: 2 o 3 habitaciones llevan 2 parqueos y 1 bodega; 1 habitación, 1 parqueo y 1 bodega. */
  function minimosManual(hab) { return { parq: hab >= 2 ? 2 : 1, bod: 1 }; }

  /* Cotización manual: área que no está en el inventario. */
  function unidadManual(P, e) {
    var m = P.manual;
    var hab = e.hab || m.hab, min = minimosManual(hab);
    var nParq = Math.max(min.parq, e.parq || 0), nBod = Math.max(min.bod, e.bod || 0);
    var bodA = nBod * (m.bodA / m.bod);
    var area = e.int + e.balc;
    /* Incremento sobre la matriz que el Control de Ventas aplica a las unidades disponibles (si el proyecto lo tiene). */
    var m2 = precioM2(P, e.nivel, e.vista) * (1 + (m.incrementoM2 || 0));
    var unidad = m2 * area;
    /* Parqueos de la cotización manual: los del mínimo a un precio y los extra a otro. */
    var pParq = m.precioParqueo || 20000, pExtra = m.precioParqueoExtra || 25000;
    var parqueos = min.parq * pParq + (nParq - min.parq) * pExtra;
    var bodega = bodA * P.precioBodegaM2;
    var base = unidad + parqueos + bodega;
    var conHonorarios = base * (1 + P.honorarios);
    var antes = !!P.aumentoAntesDeImpuestos;
    if (antes) conHonorarios += P.aumentoDescuento;
    var iva = conHonorarios * P.porcionIVA * P.iva;
    var timbre = conHonorarios * P.porcionTimbre * P.timbre;
    return {
      manual: true,
      apto: "Nivel " + e.nivel + " - Manual " + area.toFixed(2) + " m²",
      tipo: "Manual", nivel: e.nivel, vista: e.vista, estado: "Disponible",
      int: e.int, balc: e.balc, terr: 0, adic: 0, total: area,
      bodA: bodA, hab: hab, parq: nParq, bod: nBod,
      parqA: nParq * P.areaParqueo,
      iva: iva, timbre: timbre,
      precio: conHonorarios + iva + timbre + (antes ? 0 : P.aumentoDescuento)
    };
  }

  function cotizar(P, u, o) {
    var extras = o.extras || 0;
    var total = u.precio + extras;
    var enganche = total * o.enganchePct;
    var fraccionar = enganche - P.reserva;
    var saldo = total - enganche;
    return {
      precioLista: u.precio,
      extras: extras,
      total: total,
      enganchePct: o.enganchePct,
      enganche: enganche,
      reserva: P.reserva,
      fraccionar: fraccionar,
      cuotas: o.cuotas,
      cuotaEnganche: o.cuotas > 0 ? fraccionar / o.cuotas : 0,
      saldo: saldo,
      tasa: P.tasa,
      areaTotal: u.total + u.parqA + u.bodA,
      sinImpuestos: total - u.iva - u.timbre,
      financiamiento: P.plazos.map(function (a) {
        var c = pmt(P.tasa, a * 12, saldo);
        return { anios: a, cuota: c, ingreso: c * P.factorIngreso };
      })
    };
  }

  var api = { pmt: pmt, precioM2: precioM2, minimosManual: minimosManual, unidadManual: unidadManual, cotizar: cotizar };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Calc = api;
})(typeof window !== "undefined" ? window : this);
