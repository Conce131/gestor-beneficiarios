import { crearMensual, erroresExportacionMensual, nombreMes } from './mensual.mjs';
import { activarAltas, actualizarAltas } from './actividad.mjs';
import { desplazarMes } from './periodos-trabajo.mjs';

// El usuario decide cuándo ha enviado el resumen. Generar un archivo o preparar
// un correo no confirma un envío ni cambia el mes de trabajo.
export function prepararPasoResumen(datos, meses, familias, paso) {
  const mes = desplazarMes(datos.mes, paso);
  if (paso === 1) {
    const errores = erroresExportacionMensual(datos);
    if (errores.length) throw new Error(`Revisa el resumen de ${nombreMes(datos.mes)} antes de pasar al siguiente mes: ${errores.join(' ')}`);
  }
  const anteriores = structuredClone(meses);
  // «cerrado» se conserva como indicador interno para leer los archivos previos.
  const siguientes = paso === 1
    ? { ...anteriores, [datos.mes]: structuredClone({ ...datos, cerrado: true }) }
    : anteriores;
  let resumen = siguientes[mes] ?? activarAltas(crearMensual(mes, datos.entidad, datos.reparto), familias);
  if (resumen.recuentoDesdeAltas) resumen = actualizarAltas(resumen, familias);
  return { mes, resumen: structuredClone(resumen), anteriores, meses: siguientes, conservar: paso === 1 };
}

export async function guardarPasoResumen(plan, guardarMeses, guardarSeleccion) {
  if (plan.conservar) await guardarMeses(plan.meses);
  try {
    await guardarSeleccion({ mesTrabajo: plan.mes, mesListado: plan.mes, mesMensual: plan.mes });
  } catch (error) {
    if (plan.conservar) {
      try { await guardarMeses(plan.anteriores); }
      catch (rollbackError) {
        throw new Error('No se pudo cambiar de mes. El resumen anterior se ha conservado, pero no se pudo restaurar su estado de actualización. Revisa el almacenamiento antes de continuar.', { cause: rollbackError });
      }
    }
    throw error;
  }
}
