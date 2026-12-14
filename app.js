// ============================================================
// Gestor de trabajos - versión 2 (con historial)
// Los datos se guardan en el celular (localStorage).
// ============================================================

const CLAVE = "gestor-trabajos";
const CLAVE_COPIA = "gestor-trabajos-ultima-copia"; // día de la última copia guardada

// ---------- 1. DATOS: guardar y cargar ----------

function cargar() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE)) || [];
  } catch (error) {
    return [];
  }
}

function guardar() {
  localStorage.setItem(CLAVE, JSON.stringify(trabajos));
}

let trabajos = cargar();

// ---------- 2. REGLAS: estados, prioridades, fechas ----------

// Orden de los estados: cada trabajo va avanzando por esta lista
const ESTADOS = ["sin empezar", "en proceso", "listo", "entregado"];

// Texto del botón según el estado actual
const TEXTO_BOTON = {
  "sin empezar": "Empezar",
  "en proceso": "Marcar listo",
  "listo": "Entregado",
};

const ORDEN_PRIORIDAD = { alta: 0, media: 1, baja: 2 };

// Convierte "2026-12-20" en una fecha (a mano, para evitar errores de zona horaria)
function aFecha(texto) {
  const [anio, mes, dia] = texto.split("-").map(Number);
  return new Date(anio, mes - 1, dia);
}

// Convierte una fecha en "2026-12-20" usando la hora LOCAL
// (toISOString usa hora UTC y de noche daba el día siguiente)
function fechaTexto(fecha) {
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

function hoyTexto() {
  return fechaTexto(new Date());
}

function hoy() {
  return aFecha(hoyTexto());
}

// Días que faltan para la entrega (negativo = ya venció)
function diasRestantes(trabajo) {
  const unDia = 24 * 60 * 60 * 1000;
  return Math.round((aFecha(trabajo.fechaEntrega) - hoy()) / unDia);
}

// Color según urgencia (solo para trabajos que todavía no están listos)
function colorUrgencia(dias) {
  if (dias <= 2) return "rojo";
  if (dias <= 7) return "amarillo";
  return "verde";
}

function textoDias(dias) {
  if (dias < 0) return `Venció hace ${-dias} día(s)`;
  if (dias === 0) return "Vence hoy";
  if (dias === 1) return "Vence mañana";
  return `Faltan ${dias} días`;
}

function formatoFecha(texto) {
  if (!texto) return "sin fecha";
  const [anio, mes, dia] = texto.split("-");
  return `${dia}/${mes}/${anio}`;
}

function formatoPlata(numero) {
  return "$" + Number(numero).toLocaleString("es-AR");
}

// ---------- 3. ACCIONES ----------

function agregarTrabajo(datos) {
  trabajos.push({
    id: Date.now(), // número único para identificar cada trabajo
    ...datos,
    fechaIngreso: hoyTexto(),
    estado: "sin empezar",
  });
  guardar();
  mostrar();
}

function avanzarEstado(id) {
  const trabajo = trabajos.find((t) => t.id === id);
  const posicion = ESTADOS.indexOf(trabajo.estado);
  trabajo.estado = ESTADOS[posicion + 1];

  // Al entregar, anotamos el día: sirve para el historial
  if (trabajo.estado === "entregado") {
    trabajo.fechaEntregado = hoyTexto();
  }

  guardar();
  mostrar();
}

// Por si se tocó "Entregado" sin querer: vuelve a "listo"
function reactivarTrabajo(id) {
  const trabajo = trabajos.find((t) => t.id === id);
  trabajo.estado = "listo";
  delete trabajo.fechaEntregado;
  guardar();
  mostrar();
}

function borrarTrabajo(id) {
  if (!confirm("¿Borrar este trabajo? No se puede deshacer.")) return;
  trabajos = trabajos.filter((t) => t.id !== id);
  guardar();
  mostrar();
}

// ---------- 4. PANTALLA: trabajos activos ----------

const listaPendientes = document.getElementById("lista-pendientes");
const listaListos = document.getElementById("lista-listos");
const resumen = document.getElementById("resumen");

// Crea un elemento de texto de forma segura (evita problemas con caracteres raros)
function crear(etiqueta, texto, clase) {
  const el = document.createElement(etiqueta);
  el.textContent = texto;
  if (clase) el.className = clase;
  return el;
}

function crearTarjeta(trabajo) {
  const tarjeta = document.createElement("article");
  tarjeta.className = "tarjeta";

  tarjeta.append(crear("h3", `${trabajo.clienta} - ${trabajo.trabajo}`));
  tarjeta.append(crear("p", formatoPlata(trabajo.precio)));

  if (trabajo.estado === "listo") {
    tarjeta.classList.add("listo");
    tarjeta.append(crear("p", "Listo para retirar", "detalle"));
  } else {
    const dias = diasRestantes(trabajo);
    tarjeta.classList.add(colorUrgencia(dias));
    tarjeta.append(
      crear("p", `${textoDias(dias)} (${formatoFecha(trabajo.fechaEntrega)})`)
    );
    tarjeta.append(
      crear("p", `Estado: ${trabajo.estado} | Prioridad: ${trabajo.prioridad}`, "detalle")
    );
  }

  if (trabajo.nota) {
    tarjeta.append(crear("p", `Nota: ${trabajo.nota}`, "detalle"));
  }

  const botones = document.createElement("div");
  botones.className = "fila";

  const botonAvanzar = crear("button", TEXTO_BOTON[trabajo.estado], "avanzar");
  botonAvanzar.addEventListener("click", () => avanzarEstado(trabajo.id));

  const botonBorrar = crear("button", "Borrar", "borrar");
  botonBorrar.addEventListener("click", () => borrarTrabajo(trabajo.id));

  botones.append(botonAvanzar, botonBorrar);
  tarjeta.append(botones);
  return tarjeta;
}

function llenarLista(contenedor, lista, mensajeVacio, funcionTarjeta) {
  contenedor.replaceChildren();
  if (lista.length === 0) {
    contenedor.append(crear("p", mensajeVacio, "vacio"));
    return;
  }
  lista.forEach((t) => contenedor.append(funcionTarjeta(t)));
}

function mostrarActivos() {
  // Pendientes: por fecha de entrega, y si empatan, por prioridad
  const pendientes = trabajos
    .filter((t) => t.estado === "sin empezar" || t.estado === "en proceso")
    .sort(
      (a, b) =>
        aFecha(a.fechaEntrega) - aFecha(b.fechaEntrega) ||
        ORDEN_PRIORIDAD[a.prioridad] - ORDEN_PRIORIDAD[b.prioridad]
    );

  const listos = trabajos.filter((t) => t.estado === "listo");

  llenarLista(listaPendientes, pendientes, "No tenés trabajos pendientes.", crearTarjeta);
  llenarLista(listaListos, listos, "No hay prendas esperando retiro.", crearTarjeta);

  // Plata pendiente de cobrar: todo lo que todavía no se entregó
  const porCobrar = trabajos
    .filter((t) => t.estado !== "entregado")
    .reduce((suma, t) => suma + Number(t.precio), 0);

  resumen.textContent =
    `${pendientes.length} por hacer | ${listos.length} listos | ` +
    `Por cobrar: ${formatoPlata(porCobrar)}`;
}

// ---------- 5. PANTALLA: historial ----------

const listaHistorial = document.getElementById("lista-historial");
const totalHistorial = document.getElementById("total-historial");
const filtroClienta = document.getElementById("filtro-clienta");
const filtroMes = document.getElementById("filtro-mes");
const sugerenciasClientas = document.getElementById("lista-clientas");

// Arma la lista de clientas (para el filtro y para autocompletar el formulario).
// "maria" y "María " cuentan como la misma clienta.
function actualizarClientas() {
  const nombres = new Map();
  trabajos.forEach((t) => {
    const clave = t.clienta.trim().toLowerCase();
    if (!nombres.has(clave)) nombres.set(clave, t.clienta.trim());
  });

  const ordenadas = [...nombres].sort((a, b) => a[1].localeCompare(b[1], "es"));
  const seleccionada = filtroClienta.value;

  filtroClienta.replaceChildren(new Option("Todas las clientas", ""));
  sugerenciasClientas.replaceChildren();

  ordenadas.forEach(([clave, nombre]) => {
    filtroClienta.append(new Option(nombre, clave));
    sugerenciasClientas.append(new Option(nombre));
  });

  filtroClienta.value = nombres.has(seleccionada) ? seleccionada : "";
}

function crearTarjetaHistorial(trabajo) {
  const tarjeta = document.createElement("article");
  tarjeta.className = "tarjeta entregado";

  tarjeta.append(crear("h3", `${trabajo.clienta} - ${trabajo.trabajo}`));
  tarjeta.append(crear("p", formatoPlata(trabajo.precio)));
  tarjeta.append(crear("p", `Entregado: ${formatoFecha(trabajo.fechaEntregado)}`));
  tarjeta.append(
    crear(
      "p",
      `Ingresó: ${formatoFecha(trabajo.fechaIngreso)} | Fecha pedida: ${formatoFecha(trabajo.fechaEntrega)}`,
      "detalle"
    )
  );
  tarjeta.append(crear("p", `Prioridad: ${trabajo.prioridad}`, "detalle"));

  if (trabajo.nota) {
    tarjeta.append(crear("p", `Nota: ${trabajo.nota}`, "detalle"));
  }

  const botonReactivar = crear("button", "Volver a \"listo\"", "reactivar");
  botonReactivar.addEventListener("click", () => {
    if (confirm("¿Volver este trabajo a la lista de listos para retirar?")) {
      reactivarTrabajo(trabajo.id);
    }
  });
  const fila = document.createElement("div");
  fila.className = "fila";
  fila.append(botonReactivar);
  tarjeta.append(fila);

  return tarjeta;
}

function mostrarHistorial() {
  const clienta = filtroClienta.value;
  const mes = filtroMes.value; // formato "2026-12"

  const entregados = trabajos
    .filter((t) => t.estado === "entregado")
    .filter((t) => !clienta || t.clienta.trim().toLowerCase() === clienta)
    .filter((t) => !mes || (t.fechaEntregado && t.fechaEntregado.startsWith(mes)))
    // Más recientes primero; los que no tienen fecha quedan al final
    .sort((a, b) => (b.fechaEntregado || "").localeCompare(a.fechaEntregado || ""));

  llenarLista(
    listaHistorial,
    entregados,
    "No hay trabajos entregados con estos filtros.",
    crearTarjetaHistorial
  );

  const total = entregados.reduce((suma, t) => suma + Number(t.precio), 0);
  totalHistorial.textContent =
    `${entregados.length} trabajo(s) | Total cobrado: ${formatoPlata(total)}`;
}

filtroClienta.addEventListener("change", mostrarHistorial);
filtroMes.addEventListener("change", mostrarHistorial);

document.getElementById("btn-limpiar").addEventListener("click", () => {
  filtroClienta.value = "";
  filtroMes.value = "";
  mostrarHistorial();
});

// ---------- 6. PESTAÑAS ----------

const vistaTrabajos = document.getElementById("vista-trabajos");
const vistaHistorial = document.getElementById("vista-historial");
const pestanaTrabajos = document.getElementById("pestana-trabajos");
const pestanaHistorial = document.getElementById("pestana-historial");

function cambiarVista(nombre) {
  const verTrabajos = nombre === "trabajos";
  vistaTrabajos.hidden = !verTrabajos;
  vistaHistorial.hidden = verTrabajos;
  pestanaTrabajos.classList.toggle("activa", verTrabajos);
  pestanaHistorial.classList.toggle("activa", !verTrabajos);
}

pestanaTrabajos.addEventListener("click", () => cambiarVista("trabajos"));
pestanaHistorial.addEventListener("click", () => cambiarVista("historial"));

// Redibuja todo (se llama después de cada cambio en los datos)
function mostrar() {
  mostrarActivos();
  actualizarClientas();
  mostrarHistorial();
  mostrarAvisoCopia();
}

// ---------- 7. FORMULARIO ----------

const formulario = document.getElementById("formulario");
const botonNuevo = document.getElementById("btn-nuevo");

botonNuevo.addEventListener("click", () => {
  formulario.hidden = false;
  botonNuevo.hidden = true;
  document.getElementById("clienta").focus();
});

function cerrarFormulario() {
  formulario.reset();
  formulario.hidden = true;
  botonNuevo.hidden = false;
}

document.getElementById("btn-cancelar").addEventListener("click", cerrarFormulario);

formulario.addEventListener("submit", (evento) => {
  evento.preventDefault(); // evita que la página se recargue
  agregarTrabajo({
    clienta: document.getElementById("clienta").value.trim(),
    trabajo: document.getElementById("trabajo").value.trim(),
    precio: Number(document.getElementById("precio").value),
    fechaEntrega: document.getElementById("fechaEntrega").value,
    prioridad: document.getElementById("prioridad").value,
    nota: document.getElementById("nota").value.trim(),
  });
  cerrarFormulario();
});

// ---------- 8. COPIA DE SEGURIDAD ----------

// Avisa si nunca se guardó una copia o si pasaron 30 días o más
function mostrarAvisoCopia() {
  const aviso = document.getElementById("aviso-copia");
  const ultima = localStorage.getItem(CLAVE_COPIA);
  let mensaje = "";

  if (trabajos.length > 0) {
    if (!ultima) {
      mensaje = "Todavía no guardaste ninguna copia de seguridad.";
    } else {
      const unDia = 24 * 60 * 60 * 1000;
      const dias = Math.round((hoy() - aFecha(ultima)) / unDia);
      if (dias >= 30) {
        mensaje = `Hace ${dias} días que no guardás una copia de seguridad.`;
      }
    }
  }

  aviso.textContent = mensaje;
  aviso.hidden = mensaje === "";
}

function anotarCopiaHecha() {
  localStorage.setItem(CLAVE_COPIA, hoyTexto());
  mostrarAvisoCopia();
}

// En el celular abre el menú de compartir (WhatsApp, mail, Drive...).
// En la compu, o si el celular no lo permite, descarga el archivo.
document.getElementById("btn-exportar").addEventListener("click", async () => {
  const nombre = `Copia trabajos ${hoyTexto()}.txt`;
  const contenido = JSON.stringify(trabajos, null, 2);
  // Se guarda como .txt porque WhatsApp y otras apps lo aceptan mejor
  const archivo = new File([contenido], nombre, { type: "text/plain" });

  if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], title: "Copia de mis trabajos" });
      anotarCopiaHecha();
    } catch (error) {
      // Si cerró el menú sin enviar, no hacemos nada
    }
    return;
  }

  const enlace = document.createElement("a");
  enlace.href = URL.createObjectURL(archivo);
  enlace.download = nombre;
  enlace.click();
  URL.revokeObjectURL(enlace.href);
  anotarCopiaHecha();
});

document.getElementById("archivo-importar").addEventListener("change", (evento) => {
  const archivo = evento.target.files[0];
  if (!archivo) return;

  const lector = new FileReader();
  lector.onload = () => {
    try {
      const datos = JSON.parse(lector.result);
      if (!Array.isArray(datos)) throw new Error("Formato incorrecto");
      if (!confirm("Esto reemplaza los trabajos actuales. ¿Continuar?")) return;
      trabajos = datos;
      guardar();
      mostrar();
    } catch (error) {
      alert("No se pudo leer el archivo.");
    }
  };
  lector.readAsText(archivo);
  evento.target.value = "";
});

// ---------- INICIO ----------
mostrar();