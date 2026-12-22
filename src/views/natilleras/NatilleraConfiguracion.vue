<template>
  <div class="mx-auto max-w-[70rem] space-y-4 lg:space-y-6">
    <!-- Escritorio: título de la página. En móvil lo lleva la cabecera verde de la hoja. -->
    <header class="ds-page-header hidden lg:block">
      <div class="ds-page-header__row">
        <div class="ds-page-header__lead">
          <BackButton :to="`/natilleras/${id}`" :inline="true" />
          <div class="ds-page-header__icon">
            <Cog6ToothIcon class="w-6 h-6" />
          </div>
          <div class="min-w-0 flex-1">
            <h1 class="ds-page-header__title">Configuración</h1>
            <p class="ds-page-header__sub truncate">{{ natillera?.nombre || 'Reglas de esta natillera' }}</p>
          </div>
        </div>
      </div>
    </header>

    <div class="space-y-4">
      <!-- Guardando: caja de carga flotante (carga/CargaCaja.vue) -->
      <CargaCaja :visible="guardandoBasica" flotante texto="Guardando configuración" detalle="Un momento" />

      <!--
        Menú de secciones + detalle en una sola hoja.
        Desde lg van lado a lado. Por debajo no caben: sin `?seccion=` se ve la lista y con
        ella el detalle. Al vivir en la URL, el gesto «atrás» del teléfono vuelve a la lista.
      -->
      <div class="cfg-hoja">
        <nav class="cfg-menu" :class="{ 'max-lg:hidden': seccionElegida }" aria-label="Secciones de configuración">
          <div class="cfg-menu__fijo">
            <div class="cfg-cabecera">
              <button type="button" class="cfg-cabecera__volver" aria-label="Volver a la natillera" @click="router.push(`/natilleras/${id}`)">
                <ChevronLeftIcon class="h-6 w-6" aria-hidden="true" />
              </button>
              <div class="min-w-0">
                <h1 class="cfg-cabecera__titulo">Configuración</h1>
                <p class="cfg-cabecera__sub truncate">{{ natillera?.nombre }}</p>
              </div>
            </div>
            <div class="hidden px-3 pb-3 lg:block">
              <p class="font-display text-[1.0625rem] font-extrabold text-texto-fuerte">¿Qué quieres configurar?</p>
              <p class="mt-0.5 text-[0.8125rem] text-texto-secundario">Elige una sección para editarla.</p>
            </div>
            <div class="cfg-menu__lista">
              <button
                v-for="seccion in SECCIONES"
                :key="seccion.value"
                type="button"
                class="cfg-item"
                :class="{ 'is-activo': tabGeneralActiva === seccion.value }"
                :aria-current="tabGeneralActiva === seccion.value ? 'true' : undefined"
                @click="irASeccion(seccion.value)"
              >
                <span class="cfg-item__icono"><component :is="seccion.icono" class="h-5 w-5" aria-hidden="true" /></span>
                <span class="min-w-0 flex-1">
                  <span class="cfg-item__titulo">{{ seccion.titulo }}</span>
                  <span class="cfg-item__valor">{{ resumenSecciones[seccion.value] }}</span>
                </span>
                <ChevronRightIcon class="cfg-item__flecha" aria-hidden="true" />
              </button>
              <!-- Abre otra página, por eso va separada. También en escritorio: la barra lateral puede estar oculta -->
              <router-link :to="{ name: 'AdministradoresNatillera', params: { id } }" class="cfg-item cfg-item--aparte">
                <span class="cfg-item__icono"><UserGroupIcon class="h-5 w-5" aria-hidden="true" /></span>
                <span class="min-w-0 flex-1">
                  <span class="cfg-item__titulo">Administradores</span>
                  <span class="cfg-item__valor">Quién entra y qué puede hacer</span>
                </span>
                <ChevronRightIcon class="cfg-item__flecha" aria-hidden="true" />
              </router-link>
            </div>
          </div>
        </nav>

        <section class="cfg-detalle" :class="{ 'max-lg:hidden': !seccionElegida }" aria-labelledby="cfg-detalle-titulo">
          <header class="cfg-detalle__cabecera">
            <button type="button" class="cfg-detalle__volver" @click="volverALista">
              <ChevronLeftIcon class="h-6 w-6" aria-hidden="true" />
              Configuración
            </button>
            <div class="flex items-center gap-4">
              <div class="min-w-0 flex-1">
                <h2 id="cfg-detalle-titulo" class="cfg-detalle__titulo">{{ seccionActual.titulo }}</h2>
                <p class="cfg-detalle__sub">{{ descripcionSeccion }}</p>
              </div>
              <!-- Interruptor maestro: apagado, el resto de la sección no aplica -->
              <label v-if="tieneInterruptor" class="cfg-switch cfg-switch--maestro">
                <input v-model="seccionEncendida" type="checkbox" class="cfg-switch__input" :disabled="esVisor" />
                <span class="cfg-switch__pista" aria-hidden="true"></span>
                <span class="sr-only">Activar {{ seccionActual.titulo }}</span>
              </label>
            </div>
          </header>

          <div class="cfg-detalle__cuerpo">
            <!--
              Una fila por ajuste: qué es a la izquierda, su control a la derecha. Cada cosa se
              dice una sola vez; la frase gris cambia con lo elegido en vez de repetirlo debajo.
            -->
            <div v-if="tabGeneralActiva === 'basica'" class="cfg-tab">
              <div class="cfg-ajuste">
                <div class="cfg-ajuste__texto">
                  <label class="cfg-ajuste__titulo" for="cfg-nombre">Nombre</label>
                </div>
                <input id="cfg-nombre" v-model="configBasica.nombre" type="text" class="ds-input" placeholder="Ej: Natillera Familiar 2026" :disabled="esVisor" required />
              </div>
              <div class="cfg-ajuste">
                <div class="cfg-ajuste__texto">
                  <label class="cfg-ajuste__titulo" for="cfg-descripcion">Descripción</label>
                  <p class="cfg-ajuste__ayuda">Opcional. Para qué es y quién participa.</p>
                </div>
                <textarea id="cfg-descripcion" v-model="configBasica.descripcion" class="ds-input min-h-[96px]" maxlength="200" :disabled="esVisor"></textarea>
              </div>
              <div class="cfg-ajuste">
                <div class="cfg-ajuste__texto">
                  <p class="cfg-ajuste__titulo">Cada cuánto se cobra</p>
                  <p class="cfg-ajuste__ayuda">{{ periodicidadActiva.ayuda }}.</p>
                </div>
                <SwitchSegmentado v-model="configBasica.periodicidad" :opciones="OPCIONES_PERIODICIDAD" aria-label="Cada cuánto se cobra" :disabled="esVisor" />
              </div>
              <div class="cfg-ajuste">
                <div class="cfg-ajuste__texto">
                  <label class="cfg-ajuste__titulo" for="cfg-fecha-inicio">Fecha de inicio</label>
                </div>
                <input id="cfg-fecha-inicio" v-model="configBasica.fecha_inicio" type="date" class="ds-input w-full" :disabled="esVisor" required />
              </div>
            </div>

            <div v-if="tabGeneralActiva === 'periodo'" class="cfg-tab">
              <div class="cfg-ajuste">
                <div class="cfg-ajuste__texto">
                  <label class="cfg-ajuste__titulo" for="cfg-mes-inicio">Desde</label>
                </div>
                <div class="flex gap-2">
                  <select id="cfg-mes-inicio" v-model.number="configPeriodo.mes_inicio" class="ds-input min-w-0 flex-1" :disabled="esVisor">
                    <option v-for="mes in meses" :key="mes.value" :value="mes.value">{{ mes.label }}</option>
                  </select>
                  <select v-model.number="configPeriodo.anio_inicio" class="ds-input w-28 shrink-0" aria-label="Año de inicio" :disabled="esVisor">
                    <option v-for="anio in aniosDisponibles" :key="anio" :value="anio">{{ anio }}</option>
                  </select>
                </div>
              </div>
              <div class="cfg-ajuste">
                <div class="cfg-ajuste__texto">
                  <label class="cfg-ajuste__titulo" for="cfg-mes-fin">Hasta</label>
                </div>
                <div class="flex gap-2">
                  <select id="cfg-mes-fin" v-model.number="configPeriodo.mes_fin" class="ds-input min-w-0 flex-1" :disabled="esVisor">
                    <option v-for="mes in meses" :key="mes.value" :value="mes.value">{{ mes.label }}</option>
                  </select>
                  <select v-model.number="configPeriodo.anio" class="ds-input w-28 shrink-0" aria-label="Año final" :disabled="esVisor">
                    <option v-for="anio in aniosDisponibles" :key="anio" :value="anio">{{ anio }}</option>
                  </select>
                </div>
              </div>
              <!-- Resumen, no un campo: con título y fondo propios para que nadie intente editarlo -->
              <ResumenConfiguracion
                titulo="Resumen del período"
                :icono="CalendarDaysIcon"
                :total="mesesPorAnio.length > 0 ? `${cantidadMesesPeriodo} ${cantidadMesesPeriodo === 1 ? 'mes' : 'meses'}` : ''"
              >
                <div class="flex justify-between gap-4">
                  <p class="cfg-periodo__extremo"><span>Empieza</span>{{ nombreMes(configPeriodo.mes_inicio) }} {{ configPeriodo.anio_inicio }}</p>
                  <p class="cfg-periodo__extremo text-right"><span>Termina</span>{{ nombreMes(configPeriodo.mes_fin) }} {{ configPeriodo.anio }}</p>
                </div>
                <p v-if="mesesPorAnio.length === 0" class="mt-2 text-sm font-semibold text-peligro" role="alert">Termina antes de empezar. Revisa las fechas.</p>
                <!-- Una casilla por mes, con otro tono en cada año -->
                <div v-else class="cfg-periodo__barra" aria-hidden="true">
                  <div v-for="tramo in mesesPorAnio" :key="tramo.anio" class="cfg-periodo__anio" :style="{ flexGrow: tramo.meses }">
                    <span v-for="n in (cantidadMesesPeriodo > 24 ? 1 : tramo.meses)" :key="n" />
                  </div>
                </div>
                <div v-if="mesesPorAnio.length > 1" class="cfg-periodo__cruce">
                  <p class="font-bold">Cruza de año</p>
                  <p v-for="tramo in mesesPorAnio" :key="tramo.anio" class="cfg-periodo__leyenda">
                    {{ tramo.meses }} {{ tramo.meses === 1 ? 'mes' : 'meses' }} en {{ tramo.anio }}
                  </p>
                </div>
              </ResumenConfiguracion>
              <div class="cfg-ajuste cfg-ajuste--corto">
                <div class="cfg-ajuste__texto">
                  <label class="cfg-ajuste__titulo" for="dias-gracia-cuotas">Días de gracia</label>
                  <p class="cfg-ajuste__ayuda">Después del vencimiento, antes de entrar en mora.</p>
                </div>
                <div class="cfg-sufijo cfg-ajuste__corto">
                  <input id="dias-gracia-cuotas" v-model.number="configDiasGracia.dias_gracia" type="number" class="ds-input" min="0" max="30" inputmode="numeric" :disabled="esVisor" />
                  <span class="cfg-sufijo__texto" aria-hidden="true">días</span>
                </div>
              </div>
            </div>

            <div v-if="tabGeneralActiva === 'prestamos' && configPrestamos.activo" class="cfg-tab">
              <div class="cfg-ajuste cfg-ajuste--corto">
                <div class="cfg-ajuste__texto">
                  <label class="cfg-ajuste__titulo" for="cfg-plazo-prestamo">Plazo máximo</label>
                </div>
                <div class="cfg-sufijo cfg-ajuste__corto">
                  <input id="cfg-plazo-prestamo" v-model.number="configPrestamos.plazo_maximo" type="number" class="ds-input" min="1" inputmode="numeric" :disabled="esVisor" />
                  <span class="cfg-sufijo__texto" aria-hidden="true">meses</span>
                </div>
              </div>
              <!-- Con rangos el interés único no se usa: se oculta, pero su valor se conserva -->
              <div class="cfg-ajuste cfg-ajuste--une">
                <div class="cfg-ajuste__texto">
                  <p class="cfg-ajuste__titulo">Interés</p>
                </div>
                <SwitchSegmentado v-model="modoInteresPrestamo" :opciones="MODOS_INTERES_PRESTAMO" aria-label="Cómo se define el interés de los préstamos" :disabled="esVisor" />
              </div>
              <div v-if="!configPrestamos.rangos_activo" class="cfg-ajuste cfg-ajuste--corto">
                <div class="cfg-ajuste__texto">
                  <label class="cfg-ajuste__titulo" for="cfg-interes-prestamo">Interés mensual</label>
                </div>
                <div class="cfg-sufijo cfg-ajuste__corto">
                  <input id="cfg-interes-prestamo" v-model.number="configPrestamos.porcentaje" type="number" class="ds-input" min="0" max="100" step="0.5" inputmode="decimal" :disabled="esVisor" />
                  <span class="cfg-sufijo__texto" aria-hidden="true">%</span>
                </div>
              </div>
              <RangosInteresPrestamo v-else v-model="configPrestamos.rangos" class="mb-5" :disabled="esVisor" />
              <div class="cfg-ajuste cfg-ajuste--corto">
                <div class="cfg-ajuste__texto">
                  <label class="cfg-ajuste__titulo" for="cfg-tasa-mora">Interés de mora mensual</label>
                  <p class="cfg-ajuste__ayuda">{{ configPrestamos.tasa_mora > 0
                      ? 'Se cobra por cada día de atraso sobre el capital pendiente. No se suma al saldo.'
                      : 'En 0 no se cobra interés de mora.' }}</p>
                </div>
                <div class="cfg-sufijo cfg-ajuste__corto">
                  <input id="cfg-tasa-mora" v-model.number="configPrestamos.tasa_mora" type="number" class="ds-input" min="0" max="100" step="0.5" inputmode="decimal" :disabled="esVisor" />
                  <span class="cfg-sufijo__texto" aria-hidden="true">%</span>
                </div>
              </div>
              <!-- Días de gracia propios de préstamos: heredan los de las cuotas hasta que se guarda uno aquí -->
              <div class="cfg-ajuste cfg-ajuste--corto">
                <div class="cfg-ajuste__texto">
                  <label class="cfg-ajuste__titulo" for="cfg-gracia-prestamo">Días de gracia</label>
                  <p class="cfg-ajuste__ayuda">{{ configPrestamos.dias_gracia_activo
                      ? 'Después de la fecha de cada cuota, antes de cobrar mora.'
                      : 'La mora corre desde el día siguiente a la fecha de cada cuota.' }}</p>
                </div>
                <label class="cfg-switch cfg-switch--fila">
                  <input id="cfg-gracia-prestamo" v-model="configPrestamos.dias_gracia_activo" type="checkbox" class="cfg-switch__input" :disabled="esVisor" />
                  <span class="cfg-switch__pista" aria-hidden="true"></span>
                </label>
              </div>
              <div v-if="configPrestamos.dias_gracia_activo" class="cfg-ajuste cfg-ajuste--corto cfg-ajuste--hijo">
                <label class="cfg-ajuste__titulo" for="cfg-dias-gracia-prestamo">Cuántos días</label>
                <div class="cfg-sufijo cfg-ajuste__corto">
                  <input id="cfg-dias-gracia-prestamo" v-model.number="configPrestamos.dias_gracia" type="number" class="ds-input" min="0" max="30" inputmode="numeric" :disabled="esVisor" />
                  <span class="cfg-sufijo__texto" aria-hidden="true">días</span>
                </div>
              </div>
              <ResumenConfiguracion titulo="Resumen de los préstamos" :icono="BanknotesIcon" :datos="resumenPrestamos.datos">
                <template v-if="resumenPrestamos.ejemplo" #nota>
                  <strong>Ejemplo:</strong> quien pida ${{ formatMoney(resumenPrestamos.ejemplo.monto) }} paga
                  <strong>${{ formatMoney(resumenPrestamos.ejemplo.interes) }}</strong> de interés el primer mes ({{ resumenPrestamos.ejemplo.tasa }}).
                </template>
              </ResumenConfiguracion>
            </div>

            <div v-if="tabGeneralActiva === 'sanciones' && configSanciones.activa" class="cfg-tab">
              <div class="cfg-ajuste cfg-ajuste--une">
                <div class="cfg-ajuste__texto">
                  <p class="cfg-ajuste__titulo">Cómo se calcula</p>
                  <p class="cfg-ajuste__ayuda">{{ ayudaSancion }}.</p>
                </div>
                <SwitchSegmentado v-model="configSanciones.tipo" :opciones="TIPOS_SANCION" aria-label="Cómo se calcula la sanción" :disabled="esVisor" />
              </div>
              <div v-if="configSanciones.tipo === 'simple'" class="cfg-ajuste cfg-ajuste--corto">
                <label class="cfg-ajuste__titulo" for="cfg-valor-fijo">Multa por cuota en mora</label>
                <div class="cfg-money cfg-ajuste__corto">
                  <span class="cfg-money__signo" aria-hidden="true">$</span>
                  <input
                    id="cfg-valor-fijo"
                    :value="formatNumberWithSeparators(configSanciones.valorFijo)"
                    type="text"
                    inputmode="numeric"
                    class="ds-input"
                    placeholder="0"
                    :disabled="esVisor"
                    @focus="$event.target.select()"
                    @input="configSanciones.valorFijo = leerDinero($event)"
                  />
                </div>
              </div>
              <div v-else-if="configSanciones.tipo === 'diaria'" class="cfg-ajuste cfg-ajuste--corto">
                <label class="cfg-ajuste__titulo" for="cfg-valor-dia">Multa por día de atraso</label>
                <div class="cfg-money cfg-ajuste__corto">
                  <span class="cfg-money__signo" aria-hidden="true">$</span>
                  <input
                    id="cfg-valor-dia"
                    :value="formatNumberWithSeparators(configSanciones.valorPorDia)"
                    type="text"
                    inputmode="numeric"
                    class="ds-input"
                    placeholder="500"
                    :disabled="esVisor"
                    @focus="$event.target.select()"
                    @input="configSanciones.valorPorDia = leerDinero($event)"
                  />
                </div>
              </div>
              <div v-else class="mb-5 rounded-2xl bg-superficie-hundida px-3.5 py-1.5 sm:px-4.5">
                <div
                  v-for="(nivel, index) in configSanciones.niveles"
                  :key="index"
                  class="flex items-center gap-2 border-borde-fuerte py-2"
                  :class="{ 'border-t': index > 0 }"
                >
                  <span class="min-w-0 flex-1 text-[0.9375rem] font-bold text-texto-fuerte">
                    {{ nivel.cuotas }} {{ nivel.cuotas === 1 ? 'cuota' : 'cuotas' }}
                  </span>
                  <div class="cfg-money cfg-ajuste__corto">
                    <span class="cfg-money__signo" aria-hidden="true">$</span>
                    <input
                      :aria-label="`Multa con ${nivel.cuotas} cuotas vencidas`"
                      :value="formatNumberWithSeparators(nivel.valor)"
                      type="text"
                      inputmode="numeric"
                      class="ds-input"
                      placeholder="0"
                      :disabled="esVisor"
                      @focus="$event.target.select()"
                      @input="nivel.valor = leerDinero($event)"
                    />
                  </div>
                  <button
                    v-if="configSanciones.niveles.length > 1 && !esVisor"
                    type="button"
                    class="cfg-icono-btn cfg-icono-btn--peligro"
                    :aria-label="`Eliminar el nivel de ${nivel.cuotas} cuotas`"
                    @click="eliminarNivel(index)"
                  >
                    <XMarkIcon class="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
                <button
                  v-if="configSanciones.niveles.length < 10 && !esVisor"
                  type="button"
                  class="flex min-h-11 w-full items-center gap-2 border-t border-borde-fuerte text-[0.9375rem] font-extrabold text-marca-tinta touch-manipulation"
                  @click="agregarNivel"
                >
                  <PlusIcon class="h-5 w-5" aria-hidden="true" />
                  Agregar nivel
                </button>
              </div>
              <div class="cfg-ajuste cfg-ajuste--corto">
                <div class="cfg-ajuste__texto">
                  <label class="cfg-ajuste__titulo" for="cfg-recargo">Recargo por seguir en mora</label>
                  <p class="cfg-ajuste__ayuda">Se suma a la multa mientras la cuota siga sin pagarse.</p>
                </div>
                <label class="cfg-switch cfg-switch--fila">
                  <input id="cfg-recargo" v-model="configSanciones.interesesAdicionales.activo" type="checkbox" class="cfg-switch__input" :disabled="esVisor" />
                  <span class="cfg-switch__pista" aria-hidden="true"></span>
                </label>
              </div>
              <template v-if="configSanciones.interesesAdicionales.activo">
                <div class="cfg-ajuste cfg-ajuste--corto cfg-ajuste--hijo">
                  <label class="cfg-ajuste__titulo" for="cfg-intereses-dias">Cada</label>
                  <div class="cfg-sufijo cfg-ajuste__corto">
                    <input id="cfg-intereses-dias" v-model.number="configSanciones.interesesAdicionales.dias" type="number" class="ds-input" min="1" max="30" inputmode="numeric" :disabled="esVisor" />
                    <span class="cfg-sufijo__texto" aria-hidden="true">días</span>
                  </div>
                </div>
                <div class="cfg-ajuste cfg-ajuste--corto cfg-ajuste--hijo">
                  <label class="cfg-ajuste__titulo" for="cfg-intereses-valor">Se suman</label>
                  <div class="cfg-money cfg-ajuste__corto">
                    <span class="cfg-money__signo" aria-hidden="true">$</span>
                    <input
                      id="cfg-intereses-valor"
                      :value="formatNumberWithSeparators(configSanciones.interesesAdicionales.valor)"
                      type="text"
                      inputmode="numeric"
                      class="ds-input"
                      placeholder="0"
                      :disabled="esVisor"
                      @focus="$event.target.select()"
                      @input="configSanciones.interesesAdicionales.valor = leerDinero($event)"
                    />
                  </div>
                </div>
              </template>
              <div class="cfg-ajuste cfg-ajuste--corto">
                <div class="cfg-ajuste__texto">
                  <label class="cfg-ajuste__titulo" for="cfg-retiro">Retiro por mora</label>
                  <p class="cfg-ajuste__ayuda">{{ configSanciones.devolucion.activo
                      ? 'Sale de la natillera y se le devuelve lo suyo, menos una multa.'
                      : 'Nadie sale de la natillera por acumular cuotas sin pagar.' }}</p>
                </div>
                <label class="cfg-switch cfg-switch--fila">
                  <input id="cfg-retiro" v-model="configSanciones.devolucion.activo" type="checkbox" class="cfg-switch__input" :disabled="esVisor" />
                  <span class="cfg-switch__pista" aria-hidden="true"></span>
                </label>
              </div>
              <template v-if="configSanciones.devolucion.activo">
                <div class="cfg-ajuste cfg-ajuste--corto cfg-ajuste--hijo">
                  <label class="cfg-ajuste__titulo" for="cfg-devolucion-cuotas">Al acumular</label>
                  <div class="cfg-sufijo cfg-ajuste__corto">
                    <input id="cfg-devolucion-cuotas" v-model.number="configSanciones.devolucion.cuotasLimite" type="number" class="ds-input" min="1" max="12" inputmode="numeric" :disabled="esVisor" />
                    <span class="cfg-sufijo__texto" aria-hidden="true">cuotas</span>
                  </div>
                </div>
                <div class="cfg-ajuste cfg-ajuste--corto cfg-ajuste--hijo">
                  <label class="cfg-ajuste__titulo" for="cfg-devolucion-multa">Multa</label>
                  <div class="cfg-sufijo cfg-ajuste__corto">
                    <input id="cfg-devolucion-multa" v-model.number="configSanciones.devolucion.porcentajeMulta" type="number" class="ds-input" min="0" max="100" inputmode="decimal" :disabled="esVisor" />
                    <span class="cfg-sufijo__texto" aria-hidden="true">%</span>
                  </div>
                </div>
                <div class="cfg-ajuste cfg-ajuste--corto cfg-ajuste--hijo">
                  <label class="cfg-ajuste__titulo" for="cfg-retiro-utilidades">Devolverle también sus utilidades</label>
                  <label class="cfg-switch cfg-switch--fila">
                    <input id="cfg-retiro-utilidades" v-model="retiroConUtilidades" type="checkbox" class="cfg-switch__input" :disabled="esVisor" />
                    <span class="cfg-switch__pista" aria-hidden="true"></span>
                  </label>
                </div>
                <div v-if="retiroConUtilidades" class="cfg-ajuste cfg-ajuste--hijo">
                  <p class="cfg-ajuste__titulo">La multa se cobra sobre</p>
                  <SwitchSegmentado v-model="baseMultaRetiro" :opciones="BASES_SANCION_RETIRO" aria-label="Sobre qué se cobra la multa por retiro" :disabled="esVisor" />
                </div>
              </template>
              <ResumenConfiguracion titulo="Resumen de las sanciones" :icono="ExclamationTriangleIcon" :datos="resumenSanciones.datos">
                <template v-if="resumenSanciones.ejemplo.total > 0" #nota>
                  <strong>Ejemplo:</strong> una cuota con {{ DIAS_EJEMPLO }} días en mora debe
                  <strong>${{ formatMoney(resumenSanciones.ejemplo.total) }}</strong> de sanción<template v-if="resumenSanciones.ejemplo.base > 0 && resumenSanciones.ejemplo.intereses > 0">:
                  ${{ formatMoney(resumenSanciones.ejemplo.base) }} de multa más ${{ formatMoney(resumenSanciones.ejemplo.intereses) }} de recargo</template>.
                </template>
              </ResumenConfiguracion>
            </div>

            <div v-if="tabGeneralActiva === 'portal'" class="cfg-tab">
              <div class="cfg-ajuste cfg-ajuste--corto">
                <div class="cfg-ajuste__texto">
                  <label class="cfg-ajuste__titulo" for="cfg-ver-ganancias">Sus ganancias estimadas</label>
                  <p class="cfg-ajuste__ayuda">{{ configPortal.mostrar_ganancias
                      ? 'Ve su parte de las utilidades y lo que recibiría al cierre.'
                      : 'Solo ve lo que ha ahorrado y lo que debe.' }}</p>
                </div>
                <label class="cfg-switch cfg-switch--fila">
                  <input id="cfg-ver-ganancias" v-model="configPortal.mostrar_ganancias" type="checkbox" class="cfg-switch__input" :disabled="esVisor" />
                  <span class="cfg-switch__pista" aria-hidden="true"></span>
                </label>
              </div>
              <div class="cfg-ajuste cfg-ajuste--corto">
                <div class="cfg-ajuste__texto">
                  <label class="cfg-ajuste__titulo" for="cfg-ver-sanciones">El detalle de sus sanciones</label>
                  <p class="cfg-ajuste__ayuda">{{ configPortal.mostrar_sanciones
                      ? 'Ve cómo se calculó cada una y tus reglas de sanción.'
                      : 'Solo ve el total que ha pagado en sanciones.' }}</p>
                </div>
                <label class="cfg-switch cfg-switch--fila">
                  <input id="cfg-ver-sanciones" v-model="configPortal.mostrar_sanciones" type="checkbox" class="cfg-switch__input" :disabled="esVisor" />
                  <span class="cfg-switch__pista" aria-hidden="true"></span>
                </label>
              </div>
              <div class="cfg-ajuste cfg-ajuste--ancho">
                <div class="cfg-ajuste__texto">
                  <p id="cfg-ver-grupo" class="cfg-ajuste__titulo">Lo que ve del grupo</p>
                  <p class="cfg-ajuste__ayuda">Nunca teléfonos, documentos, correos ni saldos de otros socios.</p>
                </div>
                <div role="radiogroup" aria-labelledby="cfg-ver-grupo">
                  <label v-for="nivel in NIVELES_TRANSPARENCIA" :key="nivel.value" class="cfg-radio">
                    <input v-model="configPortal.nivel_transparencia" type="radio" name="cfg-nivel-transparencia" :value="nivel.value" class="cfg-radio__input" :disabled="esVisor" />
                    <span class="min-w-0">
                      <span class="cfg-ajuste__titulo">{{ nivel.label }}</span>
                      <span class="cfg-ajuste__ayuda">{{ nivel.ayuda }}</span>
                    </span>
                  </label>
                </div>
              </div>
              <ResumenConfiguracion titulo="Resumen del portal" :icono="DevicePhoneMobileIcon" :datos="resumenPortal.datos">
                <template v-if="resumenPortal.nota" #nota>{{ resumenPortal.nota }}</template>
              </ResumenConfiguracion>
            </div>

            <div v-if="tabGeneralActiva === 'cierre'" class="cfg-tab">
              <!-- Va lo primero porque se descuenta ANTES de repartir: lo de abajo se aplica sobre lo que quede -->
              <div class="cfg-ajuste cfg-ajuste--corto">
                <div class="cfg-ajuste__texto">
                  <label class="cfg-ajuste__titulo" for="admin-porcentaje">Gastos de administración</label>
                  <p class="cfg-ajuste__ayuda">Se apartan antes de repartir. En 0 no se descuenta nada.</p>
                </div>
                <div class="cfg-sufijo cfg-ajuste__corto">
                  <input id="admin-porcentaje" v-model.number="configCierre.administracion.porcentaje" type="number" class="ds-input" min="0" max="100" step="0.1" inputmode="decimal" placeholder="0" :disabled="esVisor" />
                  <span class="cfg-sufijo__texto" aria-hidden="true">%</span>
                </div>
              </div>
              <div v-if="Number(configCierre.administracion.porcentaje) > 0" class="cfg-ajuste cfg-ajuste--hijo">
                <div class="cfg-ajuste__texto">
                  <p class="cfg-ajuste__titulo">Se calculan sobre</p>
                  <!-- Un «2 %» no dice nada hasta que se ve cuánto es en pesos -->
                  <p class="cfg-ajuste__ayuda">
                    <template v-if="baseAdministracion.cargando">Calculando con los datos de hoy…</template>
                    <template v-else-if="baseAdministracion.total > 0">
                      Hoy serían <strong class="text-texto-fuerte">${{ formatMoney(montoAdministracionEstimado) }}</strong>
                      y quedarían ${{ formatMoney(baseAdministracion.total - montoAdministracionEstimado) }}.
                    </template>
                    <template v-else>Todavía no hay nada recogido para estimarlo.</template>
                  </p>
                </div>
                <SwitchSegmentado v-model="configCierre.administracion.base" :opciones="BASES_ADMINISTRACION" aria-label="Sobre qué se calculan los gastos de administración" :disabled="esVisor" />
              </div>
              <div class="cfg-subtitulo">
                <h3>Reparto entre los socios</h3>
                <p><strong>Equitativa:</strong> todos reciben lo mismo. <strong>Proporcional:</strong> recibe más quien más ahorró.</p>
              </div>
              <div class="cfg-ajuste">
                <div class="cfg-ajuste__texto">
                  <p class="cfg-ajuste__titulo">Utilidades de actividades</p>
                </div>
                <SwitchSegmentado v-model="repartoActividades" :opciones="MODOS_ACTIVIDADES" aria-label="Reparto de las utilidades de actividades" :disabled="esVisor" />
              </div>
              <template v-if="configCierre.modoActividades === 'individual'">
                <div v-for="tipo in tiposActividades" :key="tipo.valor" class="cfg-ajuste cfg-ajuste--hijo">
                  <p class="cfg-ajuste__titulo">{{ tipo.label }}</p>
                  <SwitchSegmentado v-model="configCierre.actividades[tipo.valor]" :opciones="MODOS_REPARTO" :aria-label="`Reparto de ${tipo.label}`" :disabled="esVisor" />
                </div>
              </template>
              <div class="cfg-ajuste">
                <div class="cfg-ajuste__texto">
                  <p class="cfg-ajuste__titulo">Intereses de préstamos</p>
                </div>
                <SwitchSegmentado v-model="configCierre.prestamos" :opciones="MODOS_REPARTO" aria-label="Reparto de los intereses de préstamos" :disabled="esVisor" />
              </div>
              <div class="cfg-ajuste">
                <div class="cfg-ajuste__texto">
                  <p class="cfg-ajuste__titulo">Sanciones por mora</p>
                </div>
                <SwitchSegmentado v-model="configCierre.sanciones" :opciones="MODOS_REPARTO" aria-label="Reparto de las sanciones por mora" :disabled="esVisor" />
              </div>
              <div class="cfg-ajuste">
                <div class="cfg-ajuste__texto">
                  <p class="cfg-ajuste__titulo">Utilidades adicionales</p>
                  <p class="cfg-ajuste__ayuda">Ingresos a utilidades del Cuadre de Caja, menos sus egresos.</p>
                </div>
                <SwitchSegmentado v-model="configCierre.utilidades_adicionales" :opciones="MODOS_REPARTO" aria-label="Reparto de las utilidades adicionales" :disabled="esVisor" />
              </div>
              <!-- Siempre se le devuelve; aquí solo se elige si además le da más parte en los repartos proporcionales -->
              <div class="cfg-ajuste">
                <div class="cfg-ajuste__texto">
                  <p class="cfg-ajuste__titulo">Ahorro adicional</p>
                  <p class="cfg-ajuste__ayuda">{{ configCierre.ahorro_adicional === 'devuelve'
                      ? 'Lo pagado de más se le devuelve, sin darle más utilidades.'
                      : 'Lo pagado de más se le devuelve y suma en el reparto proporcional.' }}</p>
                </div>
                <SwitchSegmentado v-model="configCierre.ahorro_adicional" :opciones="MODOS_AHORRO_ADICIONAL" aria-label="Si el ahorro adicional cuenta para el reparto proporcional" :disabled="esVisor" />
              </div>
              <ResumenConfiguracion titulo="Resumen del cierre" :icono="ArchiveBoxIcon" :datos="resumenCierre.datos">
                <template #nota>{{ resumenCierre.nota }}</template>
              </ResumenConfiguracion>
            </div>

            <div class="cfg-guardar">
              <div v-if="mensaje && !seccionActiva" role="status" class="cfg-aviso" :class="mensaje.tipo === 'exito' ? 'bg-exito-suave text-exito' : 'bg-peligro-suave text-peligro'">
                <component :is="mensaje.tipo === 'exito' ? CheckCircleIcon : ExclamationCircleIcon" class="h-5 w-5 flex-shrink-0" aria-hidden="true" />
                {{ mensaje.texto }}
              </div>
              <p v-else class="cfg-guardar__texto">{{ esVisor ? 'Solo puedes ver esta configuración.' : hayCambios ? 'Tienes cambios sin guardar' : 'Todo está guardado' }}</p>
              <div v-if="!esVisor" class="cfg-guardar__botones">
                <button v-if="hayCambios" type="button" class="ds-btn ds-btn--secondary cfg-guardar__boton" :disabled="guardandoBasica" @click="descartarCambios">Descartar</button>
                <button type="button" class="ds-btn ds-btn--primary cfg-guardar__boton" :disabled="guardandoBasica || !hayCambios" @click="guardarConfigBasica">
                  {{ guardandoBasica ? 'Guardando...' : 'Guardar cambios' }}
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      <!--
        === MENSAJES ===
        Oculta a petición del usuario: la sección se retoma más adelante, por eso queda
        el bloque completo en su sitio y solo se apaga con el flag.
      -->
      <div v-if="MOSTRAR_SECCION_MENSAJES" class="space-y-3">
      <button
        @click="seccionActiva = seccionActiva === 'mensajes' ? null : 'mensajes'"
        :class="[
            'w-full relative overflow-hidden rounded-2xl border transition-all duration-300 touch-manipulation',
          seccionActiva === 'mensajes'
              ? 'bg-[var(--brand-primary)] border-transparent shadow-lg'
              : 'bg-superficie-tarjeta border-borde shadow-sm hover:border-borde-fuerte hover:shadow-md'
          ]"
        >
          <div class="relative p-4 sm:p-5 flex items-center gap-4">
            <div :class="['w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0', seccionActiva === 'mensajes' ? 'bg-white/20' : 'bg-[var(--brand-primary-soft)]']">
              <ChatBubbleLeftRightIcon :class="['w-6 h-6', seccionActiva === 'mensajes' ? 'text-white' : 'text-[var(--brand-primary)]']" />
          </div>
            <div class="flex-1 text-left min-w-0">
              <h3 :class="['text-lg font-display font-bold', seccionActiva === 'mensajes' ? 'text-white' : 'text-texto']">
            Mensajes
          </h3>
              <p :class="['text-sm', seccionActiva === 'mensajes' ? 'text-white/80' : 'text-texto-suave']">
                Personaliza los mensajes de WhatsApp
          </p>
          </div>
            <div :class="['w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0', seccionActiva === 'mensajes' ? 'bg-white/20' : 'bg-superficie-hundida']">
              <ChevronDownIcon :class="['w-5 h-5 transition-transform duration-300', seccionActiva === 'mensajes' ? 'text-white rotate-180' : 'text-texto-suave']" />
          </div>
        </div>
      </button>

        <!-- Contenido Mensajes -->
    <Transition
          enter-active-class="transition duration-300 ease-out"
          enter-from-class="opacity-0 -translate-y-2"
      enter-to-class="opacity-100 translate-y-0"
          leave-active-class="transition duration-200 ease-in"
      leave-from-class="opacity-100 translate-y-0"
          leave-to-class="opacity-0 -translate-y-2"
        >
          <div v-if="seccionActiva === 'mensajes'" class="relative overflow-hidden bg-superficie-tarjeta rounded-2xl shadow-sm border border-borde sm:ml-6">
            <div class="absolute top-0 left-0 w-1 h-full bg-[var(--brand-primary)]"></div>
            <div class="relative p-4 sm:p-6">
              <!-- Tabs para tipos de mensajes - Destacado -->
              <div class="mb-6 bg-gradient-to-br from-superficie-suave via-superficie-tarjeta to-superficie-suave rounded-xl border-2 border-borde shadow-lg p-4">
                <div class="mb-2">
                  <h3 class="text-sm font-bold text-texto-medio flex items-center gap-2">
                    <span class="w-2 h-2 bg-green-500 rounded-full"></span>
                    Tipo de Mensaje
                  </h3>
                  <p class="text-xs text-texto-suave mt-0.5">Selecciona el tipo de mensaje que deseas configurar</p>
                </div>
                <div class="grid grid-cols-2 sm:flex sm:flex-nowrap gap-2 overflow-visible">
                  <button
                    @click="tipoMensajeActivo = 'individual'"
                    :class="[
                      'px-3 sm:px-5 py-2.5 sm:py-3 text-sm font-semibold transition-all rounded-lg shadow-sm border-2 flex items-center justify-center gap-1.5 sm:gap-2',
                      tipoMensajeActivo === 'individual'
                        ? 'border-green-500 text-green-700 oscuro:text-green-300 bg-green-50 oscuro:bg-green-500/15 shadow-md sm:scale-105'
                        : 'border-borde text-texto-suave hover:text-texto-medio hover:bg-superficie-suave hover:border-borde-fuerte hover:shadow'
                    ]"
                  >
                    <UserIcon class="w-5 h-5 flex-shrink-0" />
                    <span>Individual</span>
                  </button>
                  <button
                    @click="tipoMensajeActivo = 'general'"
                    :class="[
                      'px-3 sm:px-5 py-2.5 sm:py-3 text-sm font-semibold transition-all rounded-lg shadow-sm border-2 flex items-center justify-center gap-1.5 sm:gap-2',
                      tipoMensajeActivo === 'general'
                        ? 'border-purple-500 text-purple-700 oscuro:text-purple-300 bg-purple-50 oscuro:bg-purple-500/15 shadow-md sm:scale-105'
                        : 'border-borde text-texto-suave hover:text-texto-medio hover:bg-superficie-suave hover:border-borde-fuerte hover:shadow'
                    ]"
                  >
                    <UsersIcon class="w-5 h-5 flex-shrink-0" />
                    <span>General</span>
                  </button>
                  <button
                    @click="tipoMensajeActivo = 'mora'"
                    :class="[
                      'px-3 sm:px-5 py-2.5 sm:py-3 text-sm font-semibold transition-all rounded-lg shadow-sm border-2 flex items-center justify-center gap-1.5 sm:gap-2',
                      tipoMensajeActivo === 'mora'
                        ? 'border-red-500 text-red-700 oscuro:text-red-300 bg-red-50 oscuro:bg-red-500/15 shadow-md sm:scale-105'
                        : 'border-borde text-texto-suave hover:text-texto-medio hover:bg-superficie-suave hover:border-borde-fuerte hover:shadow'
                    ]"
                  >
                    <ExclamationTriangleIcon class="w-5 h-5 flex-shrink-0" />
                    <span>En Mora</span>
                  </button>
                  <button
                    @click="tipoMensajeActivo = 'pendiente'"
                    :class="[
                      'px-3 sm:px-5 py-2.5 sm:py-3 text-sm font-semibold transition-all rounded-lg shadow-sm border-2 flex items-center justify-center gap-1.5 sm:gap-2',
                      tipoMensajeActivo === 'pendiente'
                        ? 'border-amber-500 text-amber-700 oscuro:text-amber-300 bg-amber-50 oscuro:bg-amber-500/15 shadow-md sm:scale-105'
                        : 'border-borde text-texto-suave hover:text-texto-medio hover:bg-superficie-suave hover:border-borde-fuerte hover:shadow'
                    ]"
                  >
                    <ClockIcon class="w-5 h-5 flex-shrink-0" />
                    <span>Pendiente</span>
                  </button>
                </div>
              </div>

              <!-- Contenido según tab activo -->
              <div class="space-y-4">
                <!-- Mensaje Individual -->
                <div v-if="tipoMensajeActivo === 'individual'" class="space-y-4">
                  <p class="text-xs text-texto-suave">
                    Mensaje enviado a cada socio individualmente.
                  </p>
                  
                  <!-- Variables disponibles para Individual -->
                  <div class="p-3 bg-green-50/50 oscuro:bg-green-500/15 rounded-lg border border-green-200 oscuro:border-green-500/30">
                    <h5 class="text-xs font-semibold text-green-700 oscuro:text-green-300 mb-2">Variables Disponibles</h5>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button 
                        type="button"
                        @click="insertarVariable('nombre')"
                        class="flex items-center justify-between p-2.5 bg-superficie-tarjeta rounded-lg border border-green-200 oscuro:border-green-500/30 hover:border-green-300 oscuro:hover:border-green-500/30 hover:shadow-sm transition-all text-left group"
                      >
                        <div>
                          <code class="text-xs font-mono text-blue-600 oscuro:text-blue-300 font-semibold">{{nombre}}</code>
                          <p class="text-[10px] text-texto-suave mt-0.5">Nombre del socio</p>
                        </div>
                        <PlusIcon class="w-4 h-4 text-texto-tenue group-hover:text-green-600 oscuro:group-hover:text-green-300 transition-colors" />
                      </button>
                      <button 
                        type="button"
                        @click="insertarVariable('monto')"
                        class="flex items-center justify-between p-2.5 bg-superficie-tarjeta rounded-lg border border-green-200 oscuro:border-green-500/30 hover:border-green-300 oscuro:hover:border-green-500/30 hover:shadow-sm transition-all text-left group"
                      >
                        <div>
                          <code class="text-xs font-mono text-green-600 oscuro:text-green-300 font-semibold">{{monto}}</code>
                          <p class="text-[10px] text-texto-suave mt-0.5">Monto de la cuota</p>
                        </div>
                        <PlusIcon class="w-4 h-4 text-texto-tenue group-hover:text-green-600 oscuro:group-hover:text-green-300 transition-colors" />
                      </button>
                    </div>
                  </div>

                  <textarea
                    ref="textareaIndividual"
                    v-model="mensajeIndividual"
                    @keydown.enter.stop
                    class="input-field min-h-[140px] font-mono text-sm"
                    placeholder="Escribe el mensaje individual..."
                  ></textarea>
                  <div class="p-3 bg-green-50/50 oscuro:bg-green-500/15 border border-green-200 oscuro:border-green-500/30 rounded-lg">
                    <p class="text-xs font-semibold text-green-700 oscuro:text-green-300 mb-1.5">Vista previa</p>
                    <p class="text-sm text-texto-medio whitespace-pre-wrap leading-relaxed">{{ vistaPreviewIndividual }}</p>
                  </div>
                </div>

                <!-- Mensaje General -->
                <div v-if="tipoMensajeActivo === 'general'" class="space-y-4">
                  <p class="text-xs text-texto-suave">
                    Mensaje que se puede enviar a todos los socios a la vez. No usa variables personalizadas.
                  </p>
                  <textarea
                    v-model="mensajeGeneral"
                    @keydown.enter.stop
                    class="input-field min-h-[140px] font-mono text-sm"
                    placeholder="Escribe el mensaje general..."
                  ></textarea>
                  <div class="p-3 bg-purple-50/50 oscuro:bg-purple-500/15 border border-purple-200 oscuro:border-purple-500/30 rounded-lg">
                    <p class="text-xs font-semibold text-purple-700 oscuro:text-purple-300 mb-1.5">Vista previa</p>
                    <p class="text-sm text-texto-medio whitespace-pre-wrap leading-relaxed">{{ mensajeGeneral }}</p>
                  </div>
                </div>

                <!-- Mensaje Cuota en Mora -->
                <div v-if="tipoMensajeActivo === 'mora'" class="space-y-4">
                  <p class="text-xs text-texto-suave">
                    Mensaje que se envía cuando una cuota está en mora.
                  </p>
                  
                  <!-- Variables disponibles para Cuota en Mora -->
                  <div class="p-3 bg-red-50/50 oscuro:bg-red-500/15 rounded-lg border border-red-200 oscuro:border-red-500/30">
                    <h5 class="text-xs font-semibold text-red-700 oscuro:text-red-300 mb-2">Variables Disponibles</h5>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button 
                        @click="insertarVariableCuota('nombre', 'mensajeCuotaMora')"
                        class="flex items-center justify-between p-2.5 bg-superficie-tarjeta rounded-lg border border-red-200 oscuro:border-red-500/30 hover:border-red-300 oscuro:hover:border-red-500/30 hover:shadow-sm transition-all text-left group"
                      >
                        <div>
                          <code class="text-xs font-mono text-blue-600 oscuro:text-blue-300 font-semibold">{{nombre}}</code>
                          <p class="text-[10px] text-texto-suave mt-0.5">Nombre del socio</p>
                        </div>
                        <PlusIcon class="w-4 h-4 text-texto-tenue group-hover:text-red-600 oscuro:group-hover:text-red-300 transition-colors" />
                      </button>
                      <button 
                        @click="insertarVariableCuota('mes', 'mensajeCuotaMora')"
                        class="flex items-center justify-between p-2.5 bg-superficie-tarjeta rounded-lg border border-red-200 oscuro:border-red-500/30 hover:border-red-300 oscuro:hover:border-red-500/30 hover:shadow-sm transition-all text-left group"
                      >
                        <div>
                          <code class="text-xs font-mono text-green-600 oscuro:text-green-300 font-semibold">{{mes}}</code>
                          <p class="text-[10px] text-texto-suave mt-0.5">Mes de la cuota</p>
                        </div>
                        <PlusIcon class="w-4 h-4 text-texto-tenue group-hover:text-red-600 oscuro:group-hover:text-red-300 transition-colors" />
                      </button>
                      <button 
                        @click="insertarVariableCuota('anio', 'mensajeCuotaMora')"
                        class="flex items-center justify-between p-2.5 bg-superficie-tarjeta rounded-lg border border-red-200 oscuro:border-red-500/30 hover:border-red-300 oscuro:hover:border-red-500/30 hover:shadow-sm transition-all text-left group"
                      >
                        <div>
                          <code class="text-xs font-mono text-green-600 oscuro:text-green-300 font-semibold">{{anio}}</code>
                          <p class="text-[10px] text-texto-suave mt-0.5">Año de la cuota</p>
                        </div>
                        <PlusIcon class="w-4 h-4 text-texto-tenue group-hover:text-red-600 oscuro:group-hover:text-red-300 transition-colors" />
                      </button>
                      <button 
                        @click="insertarVariableCuota('valor_cuota', 'mensajeCuotaMora')"
                        class="flex items-center justify-between p-2.5 bg-superficie-tarjeta rounded-lg border border-red-200 oscuro:border-red-500/30 hover:border-red-300 oscuro:hover:border-red-500/30 hover:shadow-sm transition-all text-left group"
                      >
                        <div>
                          <code class="text-xs font-mono text-green-600 oscuro:text-green-300 font-semibold">{{valor_cuota}}</code>
                          <p class="text-[10px] text-texto-suave mt-0.5">Valor de la cuota</p>
                        </div>
                        <PlusIcon class="w-4 h-4 text-texto-tenue group-hover:text-red-600 oscuro:group-hover:text-red-300 transition-colors" />
                      </button>
                      <button 
                        @click="insertarVariableCuota('sancion', 'mensajeCuotaMora')"
                        class="flex items-center justify-between p-2.5 bg-superficie-tarjeta rounded-lg border border-red-200 oscuro:border-red-500/30 hover:border-red-300 oscuro:hover:border-red-500/30 hover:shadow-sm transition-all text-left group"
                      >
                        <div>
                          <code class="text-xs font-mono text-orange-600 oscuro:text-orange-300 font-semibold">{{sancion}}</code>
                          <p class="text-[10px] text-texto-suave mt-0.5">Sanción aplicada</p>
                        </div>
                        <PlusIcon class="w-4 h-4 text-texto-tenue group-hover:text-red-600 oscuro:group-hover:text-red-300 transition-colors" />
                      </button>
                      <button 
                        @click="insertarVariableCuota('total', 'mensajeCuotaMora')"
                        class="flex items-center justify-between p-2.5 bg-superficie-tarjeta rounded-lg border border-red-200 oscuro:border-red-500/30 hover:border-red-300 oscuro:hover:border-red-500/30 hover:shadow-sm transition-all text-left group"
                      >
                        <div>
                          <code class="text-xs font-mono text-purple-600 oscuro:text-purple-300 font-semibold">{{total}}</code>
                          <p class="text-[10px] text-texto-suave mt-0.5">Total a pagar (cuota + sanción)</p>
                        </div>
                        <PlusIcon class="w-4 h-4 text-texto-tenue group-hover:text-red-600 oscuro:group-hover:text-red-300 transition-colors" />
                      </button>
                      <button 
                        @click="insertarVariableCuota('fecha_vencimiento', 'mensajeCuotaMora')"
                        class="flex items-center justify-between p-2.5 bg-superficie-tarjeta rounded-lg border border-red-200 oscuro:border-red-500/30 hover:border-red-300 oscuro:hover:border-red-500/30 hover:shadow-sm transition-all text-left group"
                      >
                        <div>
                          <code class="text-xs font-mono text-texto-secundario font-semibold">{{fecha_vencimiento}}</code>
                          <p class="text-[10px] text-texto-suave mt-0.5">Fecha de vencimiento</p>
                        </div>
                        <PlusIcon class="w-4 h-4 text-texto-tenue group-hover:text-red-600 oscuro:group-hover:text-red-300 transition-colors" />
                      </button>
                      <button 
                        @click="insertarVariableCuota('dias_mora', 'mensajeCuotaMora')"
                        class="flex items-center justify-between p-2.5 bg-superficie-tarjeta rounded-lg border border-red-200 oscuro:border-red-500/30 hover:border-red-300 oscuro:hover:border-red-500/30 hover:shadow-sm transition-all text-left group"
                      >
                        <div>
                          <code class="text-xs font-mono text-red-600 oscuro:text-red-300 font-semibold">{{dias_mora}}</code>
                          <p class="text-[10px] text-texto-suave mt-0.5">Días en mora</p>
                        </div>
                        <PlusIcon class="w-4 h-4 text-texto-tenue group-hover:text-red-600 oscuro:group-hover:text-red-300 transition-colors" />
                      </button>
                    </div>
                  </div>

                  <textarea
                    ref="textareaCuotaMora"
                    v-model="mensajeCuotaMora"
                    @keydown.enter.stop
                    class="input-field min-h-[140px] font-mono text-sm"
                    placeholder="Escribe el mensaje para cuota en mora..."
                  ></textarea>
                  <div class="p-3 bg-red-50/50 oscuro:bg-red-500/15 border border-red-200 oscuro:border-red-500/30 rounded-lg">
                    <p class="text-xs font-semibold text-red-700 oscuro:text-red-300 mb-1.5">Vista previa</p>
                    <p class="text-sm text-texto-medio whitespace-pre-wrap leading-relaxed">{{ vistaPreviewCuotaMora }}</p>
                  </div>
                </div>

                <!-- Mensaje Cuota Pendiente -->
                <div v-if="tipoMensajeActivo === 'pendiente'" class="space-y-4">
                  <p class="text-xs text-texto-suave">
                    Mensaje que se envía cuando una cuota está pendiente.
                  </p>
                  
                  <!-- Variables disponibles para Cuota Pendiente -->
                  <div class="p-3 bg-amber-50/50 oscuro:bg-amber-500/15 rounded-lg border border-amber-200 oscuro:border-amber-500/30">
                    <h5 class="text-xs font-semibold text-amber-700 oscuro:text-amber-300 mb-2">Variables Disponibles</h5>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button 
                        @click="insertarVariableCuota('nombre', 'mensajeCuotaPendiente')"
                        class="flex items-center justify-between p-2.5 bg-superficie-tarjeta rounded-lg border border-amber-200 oscuro:border-amber-500/30 hover:border-amber-300 oscuro:hover:border-amber-500/30 hover:shadow-sm transition-all text-left group"
                      >
                        <div>
                          <code class="text-xs font-mono text-blue-600 oscuro:text-blue-300 font-semibold">{{nombre}}</code>
                          <p class="text-[10px] text-texto-suave mt-0.5">Nombre del socio</p>
                        </div>
                        <PlusIcon class="w-4 h-4 text-texto-tenue group-hover:text-amber-600 oscuro:group-hover:text-amber-300 transition-colors" />
                      </button>
                      <button 
                        @click="insertarVariableCuota('mes', 'mensajeCuotaPendiente')"
                        class="flex items-center justify-between p-2.5 bg-superficie-tarjeta rounded-lg border border-amber-200 oscuro:border-amber-500/30 hover:border-amber-300 oscuro:hover:border-amber-500/30 hover:shadow-sm transition-all text-left group"
                      >
                        <div>
                          <code class="text-xs font-mono text-green-600 oscuro:text-green-300 font-semibold">{{mes}}</code>
                          <p class="text-[10px] text-texto-suave mt-0.5">Mes de la cuota</p>
                        </div>
                        <PlusIcon class="w-4 h-4 text-texto-tenue group-hover:text-amber-600 oscuro:group-hover:text-amber-300 transition-colors" />
                      </button>
                      <button 
                        @click="insertarVariableCuota('anio', 'mensajeCuotaPendiente')"
                        class="flex items-center justify-between p-2.5 bg-superficie-tarjeta rounded-lg border border-amber-200 oscuro:border-amber-500/30 hover:border-amber-300 oscuro:hover:border-amber-500/30 hover:shadow-sm transition-all text-left group"
                      >
                        <div>
                          <code class="text-xs font-mono text-green-600 oscuro:text-green-300 font-semibold">{{anio}}</code>
                          <p class="text-[10px] text-texto-suave mt-0.5">Año de la cuota</p>
                        </div>
                        <PlusIcon class="w-4 h-4 text-texto-tenue group-hover:text-amber-600 oscuro:group-hover:text-amber-300 transition-colors" />
                      </button>
                      <button 
                        @click="insertarVariableCuota('valor_cuota', 'mensajeCuotaPendiente')"
                        class="flex items-center justify-between p-2.5 bg-superficie-tarjeta rounded-lg border border-amber-200 oscuro:border-amber-500/30 hover:border-amber-300 oscuro:hover:border-amber-500/30 hover:shadow-sm transition-all text-left group"
                      >
                        <div>
                          <code class="text-xs font-mono text-green-600 oscuro:text-green-300 font-semibold">{{valor_cuota}}</code>
                          <p class="text-[10px] text-texto-suave mt-0.5">Valor de la cuota</p>
                        </div>
                        <PlusIcon class="w-4 h-4 text-texto-tenue group-hover:text-amber-600 oscuro:group-hover:text-amber-300 transition-colors" />
                      </button>
                      <button 
                        @click="insertarVariableCuota('total', 'mensajeCuotaPendiente')"
                        class="flex items-center justify-between p-2.5 bg-superficie-tarjeta rounded-lg border border-amber-200 oscuro:border-amber-500/30 hover:border-amber-300 oscuro:hover:border-amber-500/30 hover:shadow-sm transition-all text-left group"
                      >
                        <div>
                          <code class="text-xs font-mono text-purple-600 oscuro:text-purple-300 font-semibold">{{total}}</code>
                          <p class="text-[10px] text-texto-suave mt-0.5">Total a pagar</p>
                        </div>
                        <PlusIcon class="w-4 h-4 text-texto-tenue group-hover:text-amber-600 oscuro:group-hover:text-amber-300 transition-colors" />
                      </button>
                      <button 
                        @click="insertarVariableCuota('fecha_vencimiento', 'mensajeCuotaPendiente')"
                        class="flex items-center justify-between p-2.5 bg-superficie-tarjeta rounded-lg border border-amber-200 oscuro:border-amber-500/30 hover:border-amber-300 oscuro:hover:border-amber-500/30 hover:shadow-sm transition-all text-left group"
                      >
                        <div>
                          <code class="text-xs font-mono text-texto-secundario font-semibold">{{fecha_vencimiento}}</code>
                          <p class="text-[10px] text-texto-suave mt-0.5">Fecha de vencimiento</p>
                        </div>
                        <PlusIcon class="w-4 h-4 text-texto-tenue group-hover:text-amber-600 oscuro:group-hover:text-amber-300 transition-colors" />
                      </button>
                    </div>
                  </div>

                  <textarea
                    ref="textareaCuotaPendiente"
                    v-model="mensajeCuotaPendiente"
                    @keydown.enter.stop
                    class="input-field min-h-[140px] font-mono text-sm"
                    placeholder="Escribe el mensaje para cuota pendiente..."
                  ></textarea>
                  <div class="p-3 bg-amber-50/50 oscuro:bg-amber-500/15 border border-amber-200 oscuro:border-amber-500/30 rounded-lg">
                    <p class="text-xs font-semibold text-amber-700 oscuro:text-amber-300 mb-1.5">Vista previa</p>
                    <p class="text-sm text-texto-medio whitespace-pre-wrap leading-relaxed">{{ vistaPreviewCuotaPendiente }}</p>
                  </div>
                </div>
              </div>

              <!-- Botones -->
              <div class="flex flex-col sm:flex-row gap-3 pt-4 border-t border-borde">
                <button @click="restaurarDefectoMensajes" :disabled="esVisor" class="ds-btn ds-btn--secondary">
            <ArrowPathIcon class="w-4 h-4" />
                  Restaurar
          </button>
          <button
            @click="guardarMensajes"
            :disabled="guardandoMensajes || esVisor"
                  class="ds-btn ds-btn--primary flex-1 sm:flex-none"
          >
            {{ guardandoMensajes ? 'Guardando...' : 'Guardar Mensajes' }}
          </button>
        </div>
      </div>
      </div>
    </Transition>
      </div>


      <!-- === REASIGNAR NATILLERA (Solo Superusuario) === -->
      <div v-if="esSuperUsuario" class="space-y-3" :class="{ 'max-lg:hidden': seccionElegida }">
        <button
          @click="seccionActiva = seccionActiva === 'reasignar' ? null : 'reasignar'"
          :class="[
            'w-full relative overflow-hidden rounded-2xl border transition-all duration-300 touch-manipulation',
            seccionActiva === 'reasignar'
              ? 'bg-[var(--brand-primary)] border-transparent shadow-lg'
              : 'bg-superficie-tarjeta border-borde shadow-sm hover:border-borde-fuerte hover:shadow-md'
          ]"
        >
          <div class="relative p-4 sm:p-5 flex items-center gap-4">
            <div :class="['w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0', seccionActiva === 'reasignar' ? 'bg-white/20' : 'bg-[var(--brand-primary-soft)]']">
              <UserIcon :class="['w-6 h-6', seccionActiva === 'reasignar' ? 'text-white' : 'text-[var(--brand-primary)]']" />
            </div>
            <div class="flex-1 text-left min-w-0">
              <h3 :class="['text-lg font-display font-bold', seccionActiva === 'reasignar' ? 'text-white' : 'text-texto']">
                Reasignar Administrador
              </h3>
              <p :class="['text-sm', seccionActiva === 'reasignar' ? 'text-white/80' : 'text-texto-suave']">
                Cambiar el administrador de esta natillera
              </p>
            </div>
            <div :class="['w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0', seccionActiva === 'reasignar' ? 'bg-white/20' : 'bg-superficie-hundida']">
              <ChevronDownIcon :class="['w-5 h-5 transition-transform duration-300', seccionActiva === 'reasignar' ? 'text-white rotate-180' : 'text-texto-suave']" />
            </div>
          </div>
        </button>

        <!-- Contenido Reasignar -->
        <Transition
          enter-active-class="transition duration-300 ease-out"
          enter-from-class="opacity-0 -translate-y-2"
          enter-to-class="opacity-100 translate-y-0"
          leave-active-class="transition duration-200 ease-in"
          leave-from-class="opacity-100 translate-y-0"
          leave-to-class="opacity-0 -translate-y-2"
        >
          <div v-if="seccionActiva === 'reasignar'" class="relative overflow-hidden bg-superficie-tarjeta rounded-2xl shadow-sm border border-borde sm:ml-6">
            <div class="absolute top-0 left-0 w-1 h-full bg-[var(--brand-primary)]"></div>
            <div class="relative p-4 sm:p-6">
              <div class="mb-6">
                <h4 class="text-lg font-bold text-texto mb-2">Administrador Actual</h4>
                <div class="bg-superficie-suave rounded-xl p-4 border border-borde">
                  <p class="text-sm text-texto-secundario mb-1">Email:</p>
                  <p class="font-semibold text-texto">{{ adminActual?.email || 'Cargando...' }}</p>
                  <p v-if="adminActual?.nombre" class="text-sm text-texto-suave mt-1">{{ adminActual.nombre }}</p>
                </div>
              </div>

              <div class="mb-6">
                <label class="block text-sm font-semibold text-texto-medio mb-2">
                  Seleccionar Nuevo Administrador
                </label>
                <!-- Lupa por flex, no por `absolute`: en iOS el campo cambia de alto al enfocar -->
                <div class="flex items-center rounded-xl border border-borde-fuerte bg-superficie-tarjeta focus-within:border-natillera-500 focus-within:ring-2 focus-within:ring-natillera-500">
                  <input
                    v-model="busquedaUsuario"
                    type="text"
                    placeholder="Buscar usuario por email o nombre (o ver todos los usuarios abajo)..."
                    aria-label="Buscar usuario por email o nombre"
                    class="min-w-0 flex-1 border-none bg-transparent px-4 py-3 outline-none focus:ring-0"
                    @input="buscarUsuarios"
                  />
                  <span class="flex-shrink-0 pr-3 text-texto-tenue"><MagnifyingGlassIcon class="w-5 h-5" aria-hidden="true" /></span>
                </div>

                <!-- Lista de usuarios -->
                <CargaCaja v-if="buscandoUsuarios && !usuariosCargados" texto="Cargando usuarios" />

                <div v-else-if="usuariosEncontrados.length > 0" class="mt-4 max-h-60 overflow-y-auto border border-borde rounded-xl">
                  <div class="p-2 bg-superficie-suave border-b border-borde sticky top-0 z-10">
                    <p class="text-xs text-texto-secundario font-semibold">
                      {{ usuariosEncontrados.length }} {{ usuariosEncontrados.length === 1 ? 'usuario encontrado' : 'usuarios encontrados' }}
                    </p>
                  </div>
                  <button
                    v-for="usuario in usuariosEncontrados"
                    :key="usuario.id"
                    @click="seleccionarUsuario(usuario)"
                    :class="[
                      'w-full p-4 text-left hover:bg-natillera-50 oscuro:hover:bg-natillera-500/15 transition-colors border-b border-borde-suave last:border-b-0',
                      usuarioSeleccionado?.id === usuario.id ? 'bg-natillera-100 oscuro:bg-natillera-500/15 border-natillera-300 oscuro:border-natillera-500/30' : ''
                    ]"
                  >
                    <div class="flex items-center gap-3">
                      <div class="w-10 h-10 rounded-full bg-[var(--brand-primary)] flex items-center justify-center text-white font-semibold">
                        {{ (usuario.nombre || usuario.email || 'U').charAt(0).toUpperCase() }}
                      </div>
                      <div class="flex-1">
                        <p class="font-semibold text-texto">{{ usuario.nombre || 'Sin nombre' }}</p>
                        <p class="text-sm text-texto-suave">{{ usuario.email }}</p>
                      </div>
                      <CheckCircleIcon v-if="usuarioSeleccionado?.id === usuario.id" class="w-6 h-6 text-[var(--brand-primary)]" />
                    </div>
                  </button>
                </div>

                <div v-else-if="usuariosCargados && usuariosEncontrados.length === 0" class="mt-4 text-center py-8 text-texto-suave">
                  <p class="text-sm">No se encontraron usuarios con ese criterio de búsqueda</p>
                  <button
                    @click="busquedaUsuario = ''; filtrarUsuarios()"
                    class="mt-2 text-sm text-natillera-700 oscuro:text-natillera-300 hover:text-natillera-800 oscuro:hover:text-natillera-300 underline"
                  >
                    Ver todos los usuarios
                  </button>
                </div>
              </div>

              <div v-if="usuarioSeleccionado" class="mb-6 p-4 bg-natillera-50 oscuro:bg-natillera-500/15 border-2 border-natillera-200 oscuro:border-natillera-500/30 rounded-xl">
                <p class="text-sm font-semibold text-natillera-700 oscuro:text-natillera-300 mb-2">Nuevo Administrador Seleccionado:</p>
                <div class="flex items-center gap-3">
                  <div class="w-12 h-12 rounded-full bg-[var(--brand-primary)] flex items-center justify-center text-white font-bold text-lg">
                    {{ (usuarioSeleccionado.nombre || usuarioSeleccionado.email || 'U').charAt(0).toUpperCase() }}
                  </div>
                  <div>
                    <p class="font-bold text-texto">{{ usuarioSeleccionado.nombre || 'Sin nombre' }}</p>
                    <p class="text-sm text-texto-secundario">{{ usuarioSeleccionado.email }}</p>
                  </div>
                </div>
              </div>

              <div class="flex gap-3">
                <button
                  @click="cancelarReasignacion"
                  class="ds-btn ds-btn--secondary flex-1"
                >
                  Cancelar
                </button>
                <button
                  @click="confirmarReasignacion"
                  :disabled="!usuarioSeleccionado || guardandoReasignacion"
                  class="ds-btn ds-btn--primary flex-1"
                >
                  {{ guardandoReasignacion ? 'Reasignando...' : 'Reasignar Natillera' }}
                </button>
              </div>
            </div>
          </div>
        </Transition>
      </div>

    </div>

    <!-- Mensaje de éxito/error -->
    <div v-if="mensaje && seccionActiva" :class="[
      'p-3 rounded-xl text-sm flex items-center gap-2',
      mensaje.tipo === 'exito' ? 'bg-green-50 oscuro:bg-green-500/15 text-green-700 oscuro:text-green-300 border border-green-200 oscuro:border-green-500/30' : 'bg-red-50 oscuro:bg-red-500/15 text-red-700 oscuro:text-red-300 border border-red-200 oscuro:border-red-500/30'
    ]">
      <component :is="mensaje.tipo === 'exito' ? CheckCircleIcon : ExclamationCircleIcon" class="w-5 h-5" />
      {{ mensaje.texto }}
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { cargarNivelesNatillera } from '../../composables/usePermisosNatillera'
import { useRoute, useRouter } from 'vue-router'
import { useNatillerasStore } from '../../stores/natilleras'
import { useConfiguracionStore } from '../../stores/configuracion'
import { useUsersStore } from '../../stores/users'
import { useColaboradoresStore } from '../../stores/colaboradores'
import { useCuotasStore } from '../../stores/cuotas'
import { parseReglasInteresPrestamo, errorRangosInteres, normalizarRangosInteres, rangosInteresIniciales, tasaSegunMonto } from '../../utils/natilleraPrestamos'
import { supabase } from '../../lib/supabase'
import { calcularUtilidadesReales } from '../../composables/useUtilidadesReales'
import CargaCaja from '../../components/carga/CargaCaja.vue'

import BackButton from '../../components/BackButton.vue'
import ResumenConfiguracion from '../../components/natilleras/ResumenConfiguracion.vue'
import { calcularSancion } from '../../utils/calculoSanciones'
import RangosInteresPrestamo from '../../components/prestamos/RangosInteresPrestamo.vue'
import SwitchSegmentado from '../../components/SwitchSegmentado.vue'
import { useBodyScrollLock } from '../../composables/useBodyScrollLock'
import {
  CalendarDaysIcon,
  ClockIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  ExclamationTriangleIcon,
  ChatBubbleLeftRightIcon,
  UserIcon,
  UsersIcon,
  UserGroupIcon,
  ArrowPathIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Cog6ToothIcon,
  XMarkIcon,
  PlusIcon,
  MagnifyingGlassIcon,
  BanknotesIcon,
  ClipboardDocumentListIcon,
  ArchiveBoxIcon,
  DevicePhoneMobileIcon
} from '@heroicons/vue/24/outline'

const route = useRoute()
const router = useRouter()
const natillerasStore = useNatillerasStore()
const configStore = useConfiguracionStore()
const usersStore = useUsersStore()
const colaboradoresStore = useColaboradoresStore()
const cuotasStore = useCuotasStore()
const guardandoBasica = ref(false)
useBodyScrollLock(guardandoBasica)
const guardandoPeriodo = ref(false)
const guardandoDiasGracia = ref(false)
const guardandoMensajes = ref(false)
const guardandoSanciones = ref(false)
const guardandoReasignacion = ref(false)
const mensaje = ref(null)
const textareaIndividual = ref(null)
const seccionActiva = ref(null) // Bloques plegables de debajo de la hoja: 'mensajes', 'reasignar' o null
// Interruptor de la sección de Mensajes: apagada hasta que se retome (no se borró nada).
const MOSTRAR_SECCION_MENSAJES = false

// Secciones de la hoja. La abierta sale de `?seccion=` (ver la plantilla).
const SECCIONES = [
  { value: 'basica', titulo: 'Información básica', icono: ClipboardDocumentListIcon },
  { value: 'periodo', titulo: 'Período', icono: CalendarDaysIcon },
  { value: 'prestamos', titulo: 'Préstamos', icono: BanknotesIcon },
  { value: 'sanciones', titulo: 'Sanciones por mora', icono: ExclamationTriangleIcon },
  { value: 'cierre', titulo: 'Cierre de natillera', icono: ArchiveBoxIcon },
  { value: 'portal', titulo: 'Portal de socios', icono: DevicePhoneMobileIcon }
]
const seccionElegida = computed(() => SECCIONES.some(s => s.value === route.query.seccion))
const tabGeneralActiva = computed(() => (seccionElegida.value ? route.query.seccion : 'basica'))
const seccionActual = computed(() => SECCIONES.find(s => s.value === tabGeneralActiva.value))

function irASeccion(valor) {
  if (seccionElegida.value && valor === tabGeneralActiva.value) return
  const destino = { query: { ...route.query, seccion: valor } }
  // Solo desde la lista del móvil se añade historial: ahí «atrás» debe volver a la lista.
  // En escritorio sería recorrer una a una las secciones vistas antes de salir.
  const listaAparte = !window.matchMedia('(min-width: 1024px)').matches && !seccionElegida.value
  if (listaAparte) router.push(destino)
  else router.replace(destino)
}

function volverALista() {
  // Entrada directa con `?seccion=`: no hay lista detrás y back() sacaría de la página
  const anterior = String(window.history.state?.back || '')
  if (anterior.split('?')[0] === route.path) {
    router.back()
    return
  }
  const { seccion, ...query } = route.query
  router.replace({ query })
}

// El router no toca el scroll cuando solo cambia la query. En <lg quien se desplaza es
// <main>; en escritorio, la ventana.
watch(() => route.query.seccion, () => {
  nextTick(() => {
    document.querySelector('main.overflow-y-auto')?.scrollTo(0, 0)
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  })
})

const tieneInterruptor = computed(() => ['prestamos', 'sanciones'].includes(tabGeneralActiva.value))
const seccionEncendida = computed({
  get: () => (tabGeneralActiva.value === 'prestamos' ? configPrestamos.value.activo : configSanciones.value.activa),
  set: (valor) => {
    if (tabGeneralActiva.value === 'prestamos') configPrestamos.value.activo = valor
    else configSanciones.value.activa = valor
  }
})
const descripcionSeccion = computed(() => ({
  basica: 'Cómo se llama y cada cuánto se cobra.',
  periodo: 'Cuándo empieza y termina, y cuándo hay mora.',
  prestamos: configPrestamos.value.activo ? 'Los socios pueden pedir prestado.' : 'Apagados: no se pueden crear préstamos.',
  sanciones: configSanciones.value.activa ? 'Se cobra multa a quien se atrase.' : 'Apagadas: nadie paga multa por atrasarse.',
  cierre: 'Cómo se reparte el dinero al terminar.',
  portal: 'Qué ve cada socio cuando entra.'
})[tabGeneralActiva.value])

// Reparto al cierre: los dos modos posibles, con la explicación propia de cada contexto.
const MODOS_REPARTO = [
  { value: 'equitativa', label: 'Equitativa' },
  { value: 'proporcional', label: 'Proporcional' }
]
// «Por tipo» no es un reparto sino el modo individual: en pantalla es una sola decisión
const MODOS_ACTIVIDADES = [...MODOS_REPARTO, { value: 'individual', label: 'Por tipo' }]
const repartoActividades = computed({
  get: () => (configCierre.value.modoActividades === 'individual' ? 'individual' : configCierre.value.actividades.general),
  set: (valor) => {
    configCierre.value.modoActividades = valor === 'individual' ? 'individual' : 'general'
    if (valor !== 'individual') configCierre.value.actividades.general = valor
  }
})
// En el switch como texto (solo acepta texto o número); se guarda como booleano.
const MODOS_AHORRO_ADICIONAL = [
  { value: 'cuenta', label: 'Suma al reparto' },
  { value: 'devuelve', label: 'Solo se devuelve' }
]

const TIPOS_SANCION = [
  { value: 'simple', label: 'Simple' },
  { value: 'escalonada', label: 'Escalonada' },
  { value: 'diaria', label: 'Por día' }
]
// Aparte de las opciones para que SwitchSegmentado no la repita debajo del control
const AYUDA_SANCION = {
  simple: 'Un valor fijo por cada cuota en mora',
  escalonada: 'La multa sube con las cuotas vencidas',
  diaria: 'Un valor por cada día, pasados los días de gracia'
}
const ayudaSancion = computed(() => AYUDA_SANCION[configSanciones.value.tipo] || AYUDA_SANCION.simple)

// Cuántos meses del período caen en cada año: pinta la barra del resumen
const mesesPorAnio = computed(() => {
  const { mes_inicio, anio_inicio, mes_fin, anio } = configPeriodo.value
  const tramos = []
  for (let a = Number(anio_inicio); a <= Number(anio); a++) {
    const primero = a === Number(anio_inicio) ? Number(mes_inicio) : 1
    const ultimo = a === Number(anio) ? Number(mes_fin) : 12
    if (ultimo >= primero) tramos.push({ anio: a, meses: ultimo - primero + 1 })
  }
  return tramos
})

const nombreMes = numero => meses.find(m => m.value === Number(numero))?.label || ''
const etiquetaMes = numero => nombreMes(numero).slice(0, 3)

// Valor actual de cada sección, para verlo en el menú sin tener que abrirla
const resumenSecciones = computed(() => {
  const per = configPeriodo.value
  const pre = configPrestamos.value
  const san = configSanciones.value
  const administracion = Number(configCierre.value.administracion?.porcentaje) || 0
  const cuantosRangos = `${pre.rangos.length} ${pre.rangos.length === 1 ? 'rango' : 'rangos'} de interés`
  const tipoSancion = {
    simple: `Valor fijo · $${formatMoney(san.valorFijo)}`,
    escalonada: `Escalonada · ${san.niveles?.length || 0} niveles`,
    diaria: `Por día · $${formatMoney(san.valorPorDia)}`
  }[san.tipo]
  return {
    basica: `${configBasica.value.nombre || 'Sin nombre'} · ${periodicidadActiva.value.label}`,
    periodo: `${etiquetaMes(per.mes_inicio)} ${per.anio_inicio} a ${etiquetaMes(per.mes_fin)} ${per.anio}`,
    prestamos: pre.activo ? `${pre.rangos_activo ? cuantosRangos : `${pre.porcentaje} % mensual`} · ${pre.plazo_maximo} meses` : 'Apagados',
    sanciones: san.activa ? tipoSancion : 'Apagadas',
    cierre: administracion > 0 ? `${administracion} % de administración` : 'Sin gastos de administración',
    portal: configPortal.value.mostrar_ganancias ? 'Ven sus ganancias' : 'No ven sus ganancias'
  }
})

const OPCIONES_PERIODICIDAD = [
  { value: 'quincenal', label: 'Quincenal' },
  { value: 'mensual', label: 'Mensual' }
]
const periodicidadActiva = computed(() => (configBasica.value.periodicidad === 'mensual'
  ? { label: 'Mensual', ayuda: 'Una cuota al mes' }
  : { label: 'Quincenal', ayuda: 'Dos cuotas al mes' }))

const tipoMensajeActivo = ref('individual') // 'individual', 'general', 'mora', 'pendiente'
const esVisor = ref(false)

// Reasignación
const usuarioAutenticado = ref(null)
const busquedaUsuario = ref('')
const todosLosUsuarios = ref([]) // Lista completa de usuarios
const usuariosEncontrados = ref([]) // Usuarios filtrados
const usuarioSeleccionado = ref(null)
const adminActual = ref(null)
const buscandoUsuarios = ref(false)
const usuariosCargados = ref(false) // Flag para saber si ya se cargaron los usuarios

// Mensajes
const mensajeIndividual = ref('')
const mensajeGeneral = ref('')
const mensajeCuotaMora = ref('')
const mensajeCuotaPendiente = ref('')
const textareaCuotaMora = ref(null)
const textareaCuotaPendiente = ref(null)

const id = computed(() => route.params.id)
const natillera = computed(() => natillerasStore.natilleraActual)

// Verificar si el usuario es superusuario
const esSuperUsuario = computed(() => {
  if (!usuarioAutenticado.value) return false
  const email = (usuarioAutenticado.value.email || '').toLowerCase().trim()
  return email === 'raigo.16@gmail.com'
})

// Verificar si el usuario es admin de la natillera
const esAdmin = computed(() => {
  if (!usuarioAutenticado.value || !natillera.value) return false
  return natillera.value.admin_id === usuarioAutenticado.value.id || esSuperUsuario.value
})

// Verificar si el usuario es visor
/*
 * Solo lectura si su nivel en «Configuración» no es gestionar. Antes la lógica estaba al
 * revés: solo bloqueaba a un visor que SÍ tuviera el permiso de configurar, y cualquier otro
 * colaborador podía cambiarlo todo. `esVisor` conserva el nombre porque la plantilla lo usa.
 */
async function verificarRolVisor() {
  try {
    if (!id.value) return
    const { niveles } = await cargarNivelesNatillera(id.value)
    esVisor.value = niveles?.configuracion !== 'gestionar'
  } catch (e) {
    console.error('Error comprobando el permiso de configuración:', e)
    // Ante la duda, sin editar: la base de datos igual rechazaría el cambio.
    esVisor.value = true
  }
}

// Configuración de meses
const meses = [
  { value: 1, label: 'Enero' },
  { value: 2, label: 'Febrero' },
  { value: 3, label: 'Marzo' },
  { value: 4, label: 'Abril' },
  { value: 5, label: 'Mayo' },
  { value: 6, label: 'Junio' },
  { value: 7, label: 'Julio' },
  { value: 8, label: 'Agosto' },
  { value: 9, label: 'Septiembre' },
  { value: 10, label: 'Octubre' },
  { value: 11, label: 'Noviembre' },
  { value: 12, label: 'Diciembre' }
]

// Configuración básica
const configBasica = ref({
  nombre: '',
  descripcion: '',
  periodicidad: 'mensual',
  fecha_inicio: new Date().toISOString().split('T')[0]
})

// Configuración de cierre
const configCierre = ref({
  modoActividades: 'general', // 'general' o 'individual'
  actividades: {
    general: 'equitativa', // Solo se usa cuando modoActividades es 'general'
    rifa: 'equitativa',
    bingo: 'equitativa',
    venta: 'equitativa',
    evento: 'equitativa',
    otro: 'equitativa'
  },
  prestamos: 'equitativa', // 'equitativa' o 'proporcional'
  sanciones: 'equitativa', // 'equitativa' o 'proporcional'
  utilidades_adicionales: 'equitativa', // Ingresos a 'utilidades' desde el Cuadre de Caja
  ahorro_adicional: 'cuenta', // 'cuenta' o 'devuelve' (config_cierre.ahorro_adicional_en_reparto)
  administracion: { porcentaje: 0, base: 'total' }
})

/*
 * Lo que ve cada socio en su portal (Especificaciones/portal-socio, RF-09 y RF-14). La base de
 * datos aplica esta configuración: lo que se oculta aquí no llega al celular del socio.
 */
const configPortal = ref({ mostrar_ganancias: true, nivel_transparencia: 0, mostrar_sanciones: true })
const NIVELES_TRANSPARENCIA = [
  { value: 0, label: 'Solo lo suyo', ayuda: 'Sus cuotas, préstamos y ganancias. Nada de los demás.' },
  { value: 1, label: 'Totales del grupo', ayuda: 'Además: ahorro total, socios, prestado y utilidades. Sin nombres.' },
  { value: 2, label: 'Quién está al día', ayuda: 'Además: nombre y estado de cada socio. Nunca montos.' }
]

const BASES_ADMINISTRACION = [
  { value: 'total', label: 'Todo lo recogido' },
  { value: 'utilidades', label: 'Solo utilidades' }
]

/*
 * Cuánto sería ese porcentaje HOY, con lo que lleva recogido la natillera.
 *
 * Un «2 %» no dice nada hasta que se ve que son seiscientos mil. Se calcula al abrir la
 * pestaña de cierre —no al entrar a configuración— porque son dos consultas y la mayoría
 * de las visitas no vienen a tocar esto.
 */
const baseAdministracion = ref({ cargando: false, ahorro: 0, utilidades: 0, total: 0, cargado: false })

const montoAdministracionEstimado = computed(() => {
  const pct = Math.max(0, Math.min(100, Number(configCierre.value.administracion?.porcentaje) || 0))
  return Math.round((baseAdministracion.value.total || 0) * pct / 100)
})

async function cargarBaseAdministracion() {
  const natId = natillera.value?.id
  if (!natId || baseAdministracion.value.cargando) return
  baseAdministracion.value = { ...baseAdministracion.value, cargando: true }
  try {
    const { data: sociosAct } = await supabase
      .from('socios_natillera')
      .select('id')
      .eq('natillera_id', natId)
      .eq('estado', 'activo')
    const ids = (sociosAct || []).map(sn => sn.id)

    let ahorro = 0
    if (ids.length > 0) {
      const { data: cuotasData } = await supabase
        .from('cuotas')
        .select('valor_cuota, valor_pagado, estado')
        .in('socio_natillera_id', ids)
      // Mismo criterio que el cierre: la cuota completa cuenta entera y del abono
      // parcial cuenta lo abonado, nunca más que la propia cuota.
      ahorro = (cuotasData || []).reduce((suma, c) => {
        const cuota = parseFloat(c.valor_cuota) || 0
        const pagado = parseFloat(c.valor_pagado) || 0
        if (c.estado === 'pagada' || pagado >= cuota) return suma + cuota
        return suma + Math.min(pagado, cuota)
      }, 0)
    }

    // Sin filtrar por activos, como el cierre: lo que dejó quien se retiró también cuenta.
    const { porTipo } = await calcularUtilidadesReales(natId)
    const utilidades = Object.values(porTipo || {}).reduce((suma, v) => suma + v, 0)

    baseAdministracion.value = { cargando: false, cargado: true, ahorro, utilidades, total: 0 }
    recalcularBaseAdministracion()
  } catch (e) {
    console.error('No se pudo estimar la base de administración:', e)
    baseAdministracion.value = { cargando: false, cargado: true, ahorro: 0, utilidades: 0, total: 0 }
  }
}

/** La base cambia según se elija «todo lo recogido» o «solo utilidades». */
function recalcularBaseAdministracion() {
  const b = baseAdministracion.value
  const total = configCierre.value.administracion?.base === 'utilidades'
    ? b.utilidades
    : b.ahorro + b.utilidades
  baseAdministracion.value = { ...b, total: Math.max(0, Math.round(total)) }
}

watch(() => configCierre.value.administracion?.base, () => {
  if (baseAdministracion.value.cargado) recalcularBaseAdministracion()
})

/*
 * Se dispara al abrir la pestaña y también cuando la natillera termina de cargar: si el
 * usuario llega directo a «cierre» antes de que haya datos, la primera pasada sale sin id
 * y la estimación se quedaría vacía para siempre.
 */
watch([tabGeneralActiva, () => natillera.value?.id], ([tab, natId]) => {
  if (tab === 'cierre' && natId && !baseAdministracion.value.cargado) cargarBaseAdministracion()
}, { immediate: true })


// Tipos de actividades disponibles
const tiposActividades = [
  { valor: 'rifa', label: 'Rifas' },
  { valor: 'bingo', label: 'Bingos' },
  { valor: 'venta', label: 'Ventas' },
  { valor: 'evento', label: 'Eventos' },
  { valor: 'otro', label: 'Otras actividades' }
]

// Generar lista de años (desde 2 años atrás hasta 5 años adelante)
const anioActual = new Date().getFullYear()
const aniosDisponibles = computed(() => {
  const anios = []
  for (let i = anioActual - 2; i <= anioActual + 5; i++) {
    anios.push(i)
  }
  return anios
})

// Configuración de período
const anioActualDefault = new Date().getFullYear()
const configPeriodo = ref({
  mes_inicio: 1,
  anio_inicio: anioActualDefault,
  mes_fin: 11,
  anio: anioActualDefault
})

// Calcular el número de meses del período
const cantidadMesesPeriodo = computed(() => {
  if (configPeriodo.value.anio_inicio === configPeriodo.value.anio) {
    // Mismo año
    return configPeriodo.value.mes_fin >= configPeriodo.value.mes_inicio 
      ? configPeriodo.value.mes_fin - configPeriodo.value.mes_inicio + 1 
      : 12 - configPeriodo.value.mes_inicio + configPeriodo.value.mes_fin + 1
  } else if (configPeriodo.value.anio > configPeriodo.value.anio_inicio) {
    // Período cruza años
    const mesesPrimerAnio = 12 - configPeriodo.value.mes_inicio + 1
    const mesesSegundoAnio = configPeriodo.value.mes_fin
    const aniosIntermedios = (configPeriodo.value.anio - configPeriodo.value.anio_inicio - 1) * 12
    return mesesPrimerAnio + mesesSegundoAnio + aniosIntermedios
  }
  return 0
})

// Configuración de días de gracia
const configDiasGracia = ref({
  dias_gracia: 3
})

// Reglas de préstamos (reglas_interes): interés, plazo máximo y tasa de mora
const configPrestamos = ref(parseReglasInteresPrestamo(null))

// Lo que quedará para un préstamo nuevo, dicho como lo entendería un socio
const MONTO_EJEMPLO = 500000
const resumenPrestamos = computed(() => {
  const pre = configPrestamos.value
  const pct = valor => `${(Number(valor) || 0).toLocaleString('es-CO')} %`
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

  // A medio escribir, un rango incompleto daría un ejemplo falso: mejor sin ejemplo
  const rangos = pre.rangos_activo ? normalizarRangosInteres(pre.rangos) : []
  const incompleto = pre.rangos_activo && rangos.length === 0
  const tasas = rangos.map(r => r.porcentaje)
  const menor = Math.min(...tasas)
  const mayor = Math.max(...tasas)
  let interes = { valor: pct(pre.porcentaje), detalle: 'al mes, igual para todos' }
  if (incompleto) interes = { valor: 'Sin definir', detalle: 'completa los rangos' }
  else if (rangos.length > 0) interes = { valor: menor === mayor ? pct(menor) : `${menor.toLocaleString('es-CO')} a ${pct(mayor)}`, detalle: 'al mes, según el monto' }

  const gracia = pre.dias_gracia_activo ? Number(pre.dias_gracia) || 0 : 0
  const hayMora = Number(pre.tasa_mora) > 0
  // Se muestran aunque no haya mora: si no, parece que no quedaron configurados
  const diasGracia = gracia > 0
    ? { valor: plural(gracia, 'día', 'días'), detalle: hayMora ? 'antes de cobrar mora' : 'sin efecto mientras no haya mora' }
    : { valor: 'Sin gracia', detalle: hayMora ? 'la mora corre desde el día siguiente' : 'no se dan días extra' }
  const mora = hayMora
    ? { valor: pct(pre.tasa_mora), detalle: 'al mes, por los días de atraso' }
    : { valor: 'Sin mora', detalle: 'atrasarse no suma interés' }

  const tasa = tasaSegunMonto({ rangos_activo: pre.rangos_activo, rangos, porcentaje: pre.porcentaje }, MONTO_EJEMPLO)
  return {
    datos: [
      { nombre: 'Interés', ...interes },
      { nombre: 'Plazo', valor: plural(Number(pre.plazo_maximo) || 0, 'mes', 'meses'), detalle: 'como máximo' },
      { nombre: 'Días de gracia', ...diasGracia },
      { nombre: 'Si se atrasa', ...mora }
    ],
    ejemplo: !incompleto && Number(tasa) > 0
      ? { monto: MONTO_EJEMPLO, interes: Math.round(MONTO_EJEMPLO * Number(tasa) / 100), tasa: pct(tasa) }
      : null
  }
})

const DIAS_EJEMPLO = 10
const resumenSanciones = computed(() => {
  const san = configSanciones.value
  const pesos = valor => `$${formatMoney(Number(valor) || 0)}`

  const valores = (san.niveles || []).map(n => Number(n.valor) || 0)
  const menor = Math.min(...valores)
  const mayor = Math.max(...valores)
  const multa = {
    diaria: { valor: pesos(san.valorPorDia), detalle: 'por cada día en mora' },
    escalonada: valores.length > 0 && menor !== mayor
      ? { valor: `${pesos(menor)} a ${pesos(mayor)}`, detalle: 'según las cuotas vencidas' }
      : { valor: pesos(valores[0]), detalle: 'por cada cuota en mora' }
  }[san.tipo] || { valor: pesos(san.valorFijo), detalle: 'por cada cuota en mora' }

  const rec = san.interesesAdicionales
  const recargo = rec?.activo
    ? { valor: `+ ${pesos(rec.valor)}`, detalle: Number(rec.dias) === 1 ? 'por cada día en mora' : `cada ${Number(rec.dias) || 2} días en mora` }
    : { valor: 'Sin recargo', detalle: 'solo se cobra la multa' }

  const dev = san.devolucion
  const cuotas = Number(dev?.cuotasLimite) || 0
  const retiro = dev?.activo
    ? { valor: `Con ${cuotas} ${cuotas === 1 ? 'cuota' : 'cuotas'}`, detalle: `en mora, y multa del ${Number(dev.porcentajeMulta) || 0} %` }
    : { valor: 'Sin retiro', detalle: 'nadie sale por atrasarse' }

  // La misma función que cobra la sanción, sobre una cuota inventada: el ejemplo no puede
  // decir algo distinto de lo que después se cobre.
  const ejemplo = calcularSancion(
    { id: 'ejemplo', socio_natillera_id: 'ejemplo', valor_cuota: 1, valor_pagado: 0, fecha_vencimiento: '2026-01-01' },
    { config: { ...san, activa: true }, fecha: `2026-01-${1 + DIAS_EJEMPLO}` }
  )
  return { datos: [{ nombre: 'Multa', ...multa }, { nombre: 'Recargo', ...recargo }, { nombre: 'Retiro', ...retiro }], ejemplo }
})

const resumenCierre = computed(() => {
  const cie = configCierre.value
  const conceptos = [
    ...(cie.modoActividades === 'individual'
      ? tiposActividades.map(t => ({ nombre: t.label, modo: cie.actividades[t.valor] }))
      : [{ nombre: 'Actividades', modo: cie.actividades.general }]),
    { nombre: 'Intereses de préstamos', modo: cie.prestamos },
    { nombre: 'Sanciones', modo: cie.sanciones },
    { nombre: 'Utilidades adicionales', modo: cie.utilidades_adicionales }
  ]
  const proporcionales = conceptos.filter(x => x.modo === 'proporcional').map(x => x.nombre)
  const iguales = conceptos.filter(x => x.modo !== 'proporcional').map(x => x.nombre)

  const pct = Number(cie.administracion?.porcentaje) || 0
  const porcentaje = `${pct.toLocaleString('es-CO')} %`
  const soloUtilidades = cie.administracion?.base === 'utilidades'

  const descuento = pct > 0
    ? `, menos el ${porcentaje} ${soloUtilidades ? 'de esas utilidades' : 'del total'} para administración`
    : ''
  // Sin nada proporcional, el ahorro adicional no cambia ningún reparto: no se menciona
  const adicional = proporcionales.length === 0
    ? ''
    : cie.ahorro_adicional === 'devuelve'
      ? ' El ahorro adicional se le devuelve, pero no le da más utilidades.'
      : ' El ahorro adicional también cuenta para su parte.'

  return {
    datos: [
      pct > 0
        ? { nombre: 'Administración', valor: porcentaje, detalle: soloUtilidades ? 'de las utilidades' : 'de todo lo recogido' }
        : { nombre: 'Administración', valor: 'Nada', detalle: 'no se descuenta' },
      { nombre: 'Por igual para todos', lista: iguales },
      { nombre: 'Según lo ahorrado', lista: proporcionales }
    ].filter(d => !d.lista || d.lista.length > 0),
    nota: `Cada socio recibe lo que ahorró más su parte de las utilidades${descuento}.${adicional}`
  }
})

// Lo que `portal_datos_socio` entrega con estos ajustes
const resumenPortal = computed(() => {
  const por = configPortal.value
  const nivel = Number(por.nivel_transparencia) || 0
  const verGanancias = por.mostrar_ganancias !== false
  const opcionales = [
    { nombre: 'Sus ganancias estimadas', visible: verGanancias },
    { nombre: 'Detalle de sus sanciones', visible: por.mostrar_sanciones !== false },
    { nombre: 'Totales del grupo', visible: nivel >= 1 },
    { nombre: 'Quién está al día', visible: nivel >= 2 }
  ]
  return {
    datos: [
      { nombre: 'Siempre ve', lista: ['Sus cuotas y pagos', 'Sus préstamos', 'Sus actividades'] },
      { nombre: 'También ve', lista: opcionales.filter(o => o.visible).map(o => o.nombre) },
      { nombre: 'No ve', lista: opcionales.filter(o => !o.visible).map(o => o.nombre) }
    ].filter(d => d.lista.length > 0),
    // El portal quita las utilidades de los totales si las ganancias están ocultas
    nota: nivel >= 1 && !verGanancias ? 'Como ocultas las ganancias, los totales del grupo salen sin las utilidades.' : ''
  }
})

const MODOS_INTERES_PRESTAMO = [
  { value: 'igual', label: 'Igual para todos' },
  { value: 'monto', label: 'Según el monto' }
]
const modoInteresPrestamo = computed({
  get: () => (configPrestamos.value.rangos_activo ? 'monto' : 'igual'),
  set: (modo) => alternarRangosInteres(modo === 'monto')
})

function alternarRangosInteres(activo) {
  const pre = configPrestamos.value
  if (activo && !pre.rangos.length) pre.rangos = rangosInteresIniciales(pre.porcentaje)
  pre.rangos_activo = activo
}

// Configuración de cuotas automáticas
const configCuotasAuto = ref({
  activo: true
})

// Configuración de sanciones por mora
const configSanciones = ref({
  activa: false,
  tipo: 'simple', // 'simple', 'escalonada' o 'diaria'
  valorFijo: 5000, // Para tipo simple
  valorPorDia: 500, // Para tipo diaria
  niveles: [ // Para tipo escalonada
    { cuotas: 1, valor: 4000 },
    { cuotas: 2, valor: 4500 },
    { cuotas: 3, valor: 5000 },
    { cuotas: 4, valor: 6000 }
  ],
  interesesAdicionales: {
    activo: false,
    dias: 2,
    valor: 500
  },
  devolucion: {
    activo: false,
    cuotasLimite: 5,
    porcentajeMulta: 25,
    sinUtilidades: true,
    // Con utilidades incluidas: true = la multa se saca de ahorro + utilidades
    sancionSobreUtilidades: false
  }
})

const BASES_SANCION_RETIRO = [
  { value: 'ahorro', label: 'Solo lo ahorrado' },
  { value: 'todo', label: 'También utilidades' }
]
// SwitchSegmentado solo acepta texto o número; se guarda como booleano
const baseMultaRetiro = computed({
  get: () => (configSanciones.value.devolucion.sancionSobreUtilidades ? 'todo' : 'ahorro'),
  set: (valor) => { configSanciones.value.devolucion.sancionSobreUtilidades = valor === 'todo' }
})

function leerDinero(evento) {
  return parseInt(removeNumberFormat(evento.target.value)) || 0
}

// Formatear dinero
function formatMoney(value) {
  if (!value && value !== 0) return '0'
  return new Intl.NumberFormat('es-CO').format(value)
}

// Formatear número con separadores de miles
function formatNumberWithSeparators(value) {
  if (!value && value !== 0) return ''
  return new Intl.NumberFormat('es-CO').format(value)
}

// Remover formato de número (quitar puntos y comas)
function removeNumberFormat(value) {
  if (!value) return ''
  return String(value).replace(/\./g, '').replace(/,/g, '')
}

// Agregar nivel de sanción
function agregarNivel() {
  const ultimoNivel = configSanciones.value.niveles[configSanciones.value.niveles.length - 1]
  configSanciones.value.niveles.push({
    cuotas: ultimoNivel.cuotas + 1,
    valor: ultimoNivel.valor + 500
  })
}

// Eliminar nivel de sanción
function eliminarNivel(index) {
  if (configSanciones.value.niveles.length > 1) {
    configSanciones.value.niveles.splice(index, 1)
  }
}

// Se guarda invertido (`sinUtilidades`) porque así lo leen el portal del socio y las
// natilleras existentes; en pantalla se pregunta en positivo.
const retiroConUtilidades = computed({
  get: () => !configSanciones.value.devolucion.sinUtilidades,
  set: (valor) => { configSanciones.value.devolucion.sinUtilidades = !valor }
})

async function guardarConfigBasica() {
  guardandoBasica.value = true
  mensaje.value = null
  
  // Validaciones
  if (!configBasica.value.nombre || configBasica.value.nombre.trim() === '') {
    mensaje.value = {
      tipo: 'error',
      texto: 'El nombre de la natillera es requerido'
    }
    guardandoBasica.value = false
    setTimeout(() => { mensaje.value = null }, 5000)
    return
  }

  if (!configBasica.value.fecha_inicio) {
    mensaje.value = {
      tipo: 'error',
      texto: 'La fecha de inicio es requerida'
    }
    guardandoBasica.value = false
    setTimeout(() => { mensaje.value = null }, 5000)
    return
  }

  const errorRangos = configPrestamos.value.activo && configPrestamos.value.rangos_activo
    ? errorRangosInteres(configPrestamos.value.rangos)
    : null
  if (errorRangos) {
    mensaje.value = { tipo: 'error', texto: `Préstamos · ${errorRangos}` }
    // El error puede estar en otra sección: se lleva al admin a donde se corrige
    irASeccion('prestamos')
    guardandoBasica.value = false
    setTimeout(() => { mensaje.value = null }, 5000)
    return
  }

  // Vacía si se apagaron a medio editar: así no se guarda una tabla inválida
  const rangosInteres = normalizarRangosInteres(configPrestamos.value.rangos)

  const reglasMultasActuales = natillera.value?.reglas_multas || {}
  const payload = {
    nombre: configBasica.value.nombre.trim(),
    descripcion: configBasica.value.descripcion?.trim() || null,
    periodicidad: configBasica.value.periodicidad,
    fecha_inicio: configBasica.value.fecha_inicio,
    cuotas_automaticas: configCuotasAuto.value.activo,
    config_cierre: {
      modoActividades: configCierre.value.modoActividades,
      actividades: configCierre.value.actividades,
      prestamos: configCierre.value.prestamos,
      sanciones: configCierre.value.sanciones,
      utilidades_adicionales: configCierre.value.utilidades_adicionales,
      ahorro_adicional_en_reparto: configCierre.value.ahorro_adicional !== 'devuelve',
      administracion: {
        porcentaje: Math.max(0, Math.min(100, Number(configCierre.value.administracion?.porcentaje) || 0)),
        base: configCierre.value.administracion?.base === 'utilidades' ? 'utilidades' : 'total'
      }
    },
    mes_inicio: configPeriodo.value.mes_inicio,
    anio_inicio: configPeriodo.value.anio_inicio,
    mes_fin: configPeriodo.value.mes_fin,
    anio: configPeriodo.value.anio,
    config_portal_socio: {
      mostrar_ganancias: configPortal.value.mostrar_ganancias !== false,
      nivel_transparencia: Number(configPortal.value.nivel_transparencia) || 0,
      mostrar_sanciones: configPortal.value.mostrar_sanciones !== false
    },
    // Las reglas de préstamos ya no tienen botón propio: se guardan con el resto.
    reglas_interes: {
      activo: configPrestamos.value.activo !== false,
      porcentaje: Number(configPrestamos.value.porcentaje) >= 0 ? Number(configPrestamos.value.porcentaje) : 0,
      rangos_activo: configPrestamos.value.rangos_activo === true && rangosInteres.length > 0,
      rangos: rangosInteres,
      plazo_maximo: Number(configPrestamos.value.plazo_maximo) >= 1 ? Math.floor(Number(configPrestamos.value.plazo_maximo)) : 1,
      tasa_mora: Number(configPrestamos.value.tasa_mora) >= 0 ? Number(configPrestamos.value.tasa_mora) : 0,
      dias_gracia_activo: configPrestamos.value.dias_gracia_activo === true,
      // Se guarda siempre, activo o no: así el valor editado no se pierde al
      // apagar el interruptor y volverlo a encender.
      dias_gracia: Number(configPrestamos.value.dias_gracia) >= 0 ? Math.floor(Number(configPrestamos.value.dias_gracia)) : 0
    },
    reglas_multas: {
      ...reglasMultasActuales,
      dias_gracia: configDiasGracia.value.dias_gracia,
      sanciones: {
        activa: configSanciones.value.activa,
        tipo: configSanciones.value.tipo,
        valorFijo: configSanciones.value.valorFijo,
        valorPorDia: configSanciones.value.tipo === 'diaria' ? configSanciones.value.valorPorDia : undefined,
        niveles: configSanciones.value.niveles,
        interesesAdicionales: configSanciones.value.interesesAdicionales,
        devolucion: configSanciones.value.devolucion
      }
    }
  }
  
  const result = await natillerasStore.actualizarNatillera(id.value, payload)
  
  if (result.success) {
    mensaje.value = {
      tipo: 'exito',
      texto: 'Configuración guardada'
    }
    await natillerasStore.fetchNatillera(id.value)
    actualizarValoresDesdeNatillera()
  } else {
    mensaje.value = {
      tipo: 'error',
      texto: result.error || 'Error al guardar la configuración'
    }
  }
  
  setTimeout(() => {
    mensaje.value = null
  }, 5000)
  guardandoBasica.value = false
}

async function guardarConfigPeriodo() {
  guardandoPeriodo.value = true
  mensaje.value = null
  
  const result = await natillerasStore.actualizarNatillera(id.value, {
    mes_inicio: configPeriodo.value.mes_inicio,
    anio_inicio: configPeriodo.value.anio_inicio,
    mes_fin: configPeriodo.value.mes_fin,
    anio: configPeriodo.value.anio
  })
  
  if (result.success) {
    mensaje.value = {
      tipo: 'exito',
      texto: 'Configuración de período guardada correctamente'
    }
    // Recargar la natillera para ver los cambios
    await natillerasStore.fetchNatillera(id.value)
    // Actualizar los valores locales con los datos recargados
    if (natillera.value) {
      configPeriodo.value = {
        mes_inicio: natillera.value.mes_inicio || 1,
        anio_inicio: natillera.value.anio_inicio || natillera.value.anio || new Date().getFullYear(),
        mes_fin: natillera.value.mes_fin || 11,
        anio: natillera.value.anio || new Date().getFullYear()
      }
    }
  } else {
    mensaje.value = {
      tipo: 'error',
      texto: result.error || 'Error al guardar la configuración de período'
    }
  }
  
  setTimeout(() => {
    mensaje.value = null
  }, 5000)
  guardandoPeriodo.value = false
}

async function guardarConfigDiasGracia() {
  guardandoDiasGracia.value = true
  mensaje.value = null
  
  // Obtener las reglas de multas actuales
  const reglasMultasActuales = natillera.value?.reglas_multas || { activa: false }
  
  const result = await natillerasStore.actualizarNatillera(id.value, {
    reglas_multas: {
      ...reglasMultasActuales,
      dias_gracia: configDiasGracia.value.dias_gracia
    }
  })
  
  if (result.success) {
    mensaje.value = {
      tipo: 'exito',
      texto: 'Configuración de días de gracia guardada correctamente'
    }
    // Recargar la natillera para ver los cambios
    await natillerasStore.fetchNatillera(id.value)
    // Actualizar los valores locales con los datos recargados
    if (natillera.value) {
      const reglasMultas = natillera.value.reglas_multas || {}
      configDiasGracia.value = {
        dias_gracia: reglasMultas.dias_gracia || 3
      }
      // Si préstamos hereda la gracia de las cuotas, que el formulario lo refleje ya.
      configPrestamos.value = parseReglasInteresPrestamo(natillera.value.reglas_interes, {
        diasGraciaCuotas: reglasMultas.dias_gracia || 3
      })
    }
  } else {
    mensaje.value = {
      tipo: 'error',
      texto: result.error || 'Error al guardar la configuración de días de gracia'
    }
  }
  
  setTimeout(() => {
    mensaje.value = null
  }, 5000)
  guardandoDiasGracia.value = false
}


async function guardarConfigSanciones() {
  guardandoSanciones.value = true
  mensaje.value = null
  
  // Obtener las reglas de multas actuales
  const reglasMultasActuales = natillera.value?.reglas_multas || {}
  
  const result = await natillerasStore.actualizarNatillera(id.value, {
    reglas_multas: {
      ...reglasMultasActuales,
      sanciones: {
        activa: configSanciones.value.activa,
        tipo: configSanciones.value.tipo,
        valorFijo: configSanciones.value.valorFijo,
        niveles: configSanciones.value.niveles,
        interesesAdicionales: configSanciones.value.interesesAdicionales,
        devolucion: configSanciones.value.devolucion
      }
    }
  })
  
  if (result.success) {
    mensaje.value = {
      tipo: 'exito',
      texto: 'Configuración de sanciones guardada correctamente'
    }
    // Si se desactivaron las sanciones, poner a 0 valor_multa en todas las cuotas (mora/pendiente/parcial)
    if (!configSanciones.value.activa) {
      const limpieza = await cuotasStore.limpiarSancionesNatillera(id.value)
      if (limpieza.actualizadas > 0) {
        mensaje.value.texto = `Configuración guardada. Se quitaron las sanciones a ${limpieza.actualizadas} cuota(s).`
      }
    }
    // Recargar la natillera para ver los cambios
    await natillerasStore.fetchNatillera(id.value)
  } else {
    mensaje.value = {
      tipo: 'error',
      texto: result.error || 'Error al guardar la configuración de sanciones'
    }
  }
  
  setTimeout(() => {
    mensaje.value = null
  }, 5000)
  guardandoSanciones.value = false
}


// Vista previa del mensaje individual con datos de ejemplo
const vistaPreviewIndividual = computed(() => {
  return mensajeIndividual.value
    .replace(/\{\{nombre\}\}/g, 'María García')
    .replace(/\{\{monto\}\}/g, '50.000')
})

// Vista previa del mensaje de cuota en mora
const vistaPreviewCuotaMora = computed(() => {
  return mensajeCuotaMora.value
    .replace(/\{\{nombre\}\}/g, 'María García')
    .replace(/\{\{mes\}\}/g, 'Diciembre')
    .replace(/\{\{anio\}\}/g, '2024')
    .replace(/\{\{valor_cuota\}\}/g, '50.000')
    .replace(/\{\{sancion\}\}/g, '5.000')
    .replace(/\{\{total\}\}/g, '55.000')
    .replace(/\{\{fecha_vencimiento\}\}/g, '15/12/2024')
    .replace(/\{\{dias_mora\}\}/g, '10')
})

// Vista previa del mensaje de cuota pendiente
const vistaPreviewCuotaPendiente = computed(() => {
  return mensajeCuotaPendiente.value
    .replace(/\{\{nombre\}\}/g, 'María García')
    .replace(/\{\{mes\}\}/g, 'Diciembre')
    .replace(/\{\{anio\}\}/g, '2024')
    .replace(/\{\{valor_cuota\}\}/g, '50.000')
    .replace(/\{\{total\}\}/g, '50.000')
    .replace(/\{\{fecha_vencimiento\}\}/g, '15/12/2024')
})

function insertarVariable(variable) {
  const textarea = textareaIndividual.value
  if (!textarea) return
  
  const start = textarea.selectionStart
  const end = textarea.selectionEnd
  const text = mensajeIndividual.value
  const variableText = `{{${variable}}}`
  
  mensajeIndividual.value = text.substring(0, start) + variableText + text.substring(end)
  
  // Posicionar cursor después de la variable insertada
  setTimeout(() => {
    textarea.focus()
    textarea.setSelectionRange(start + variableText.length, start + variableText.length)
  }, 0)
}

function insertarVariableCuota(variable, tipo) {
  let textarea
  let texto
  
  if (tipo === 'mensajeCuotaMora') {
    textarea = textareaCuotaMora.value
    texto = mensajeCuotaMora.value
  } else if (tipo === 'mensajeCuotaPendiente') {
    textarea = textareaCuotaPendiente.value
    texto = mensajeCuotaPendiente.value
  }
  
  if (!textarea) return
  
  const start = textarea.selectionStart
  const end = textarea.selectionEnd
  const variableText = `{{${variable}}}`
  
  const nuevoTexto = texto.substring(0, start) + variableText + texto.substring(end)
  
  if (tipo === 'mensajeCuotaMora') {
    mensajeCuotaMora.value = nuevoTexto
  } else if (tipo === 'mensajeCuotaPendiente') {
    mensajeCuotaPendiente.value = nuevoTexto
  }
  
  // Posicionar cursor después de la variable insertada
  setTimeout(() => {
    textarea.focus()
    textarea.setSelectionRange(start + variableText.length, start + variableText.length)
  }, 0)
}

// Función para insertar variable según el tipo de mensaje activo
function insertarVariableEnActivo(variable) {
  if (tipoMensajeActivo.value === 'individual') {
    insertarVariable(variable)
  } else if (tipoMensajeActivo.value === 'mora') {
    insertarVariableCuota(variable, 'mensajeCuotaMora')
  } else if (tipoMensajeActivo.value === 'pendiente') {
    insertarVariableCuota(variable, 'mensajeCuotaPendiente')
  }
  // 'general' no usa variables, así que no hace nada
}

async function guardarMensajes() {
  guardandoMensajes.value = true
  mensaje.value = null
  
  // Guardar en el store de configuración
  configStore.mensajeIndividual = mensajeIndividual.value
  configStore.mensajeGeneral = mensajeGeneral.value
  configStore.mensajeCuotaMora = mensajeCuotaMora.value
  configStore.mensajeCuotaPendiente = mensajeCuotaPendiente.value
  
  const result = await configStore.guardarConfiguracion()
  
  if (result.success) {
    mensaje.value = {
      tipo: 'exito',
      texto: result.message || 'Mensajes guardados correctamente'
    }
    // Cerrar la sección después de guardar
    seccionActiva.value = null
  } else {
    mensaje.value = {
      tipo: 'error',
      texto: result.error || 'Error al guardar los mensajes'
    }
  }
  
  setTimeout(() => {
    mensaje.value = null
  }, 5000)
  guardandoMensajes.value = false
}

function restaurarDefectoMensajes() {
  if (confirm('¿Estás seguro de restaurar los mensajes a sus valores por defecto?')) {
    configStore.restaurarValoresPorDefecto()
    mensajeIndividual.value = configStore.mensajeIndividual
    mensajeGeneral.value = configStore.mensajeGeneral
    mensajeCuotaMora.value = configStore.mensajeCuotaMora
    mensajeCuotaPendiente.value = configStore.mensajeCuotaPendiente
    mensaje.value = {
      tipo: 'exito',
      texto: 'Valores restaurados. No olvides guardar los cambios.'
    }
  }
}

/*
 * Cambios sin guardar: se compara todo lo editable con la copia tomada al cargar. La copia
 * es texto y no referencias porque `sanciones` comparte objetos con la natillera del store.
 */
const REFS_CONFIG = () => [configBasica, configPeriodo, configDiasGracia, configPrestamos, configCuotasAuto, configCierre, configPortal, configSanciones]
const copiaGuardada = ref('')
const estadoActual = computed(() => JSON.stringify(REFS_CONFIG().map(r => r.value)))
const hayCambios = computed(() => copiaGuardada.value !== '' && copiaGuardada.value !== estadoActual.value)

function descartarCambios() {
  const guardado = JSON.parse(copiaGuardada.value)
  REFS_CONFIG().forEach((r, i) => { r.value = guardado[i] })
}

// Función para actualizar los valores locales desde la natillera
function actualizarValoresDesdeNatillera() {
  if (natillera.value) {
    configBasica.value = {
      nombre: natillera.value.nombre || '',
      descripcion: natillera.value.descripcion || '',
      periodicidad: natillera.value.periodicidad || 'mensual',
      fecha_inicio: natillera.value.fecha_inicio || new Date().toISOString().split('T')[0]
    }
    
    // Para anio_inicio: usar el valor guardado, o si no existe, usar el anio como fallback
    const anioInicio = natillera.value.anio_inicio || natillera.value.anio || new Date().getFullYear()
    
    configPeriodo.value = {
      mes_inicio: natillera.value.mes_inicio || 1,
      anio_inicio: anioInicio,
      mes_fin: natillera.value.mes_fin || 11,
      anio: natillera.value.anio || new Date().getFullYear()
    }
    
    const reglasMultas = natillera.value.reglas_multas || {}
    configDiasGracia.value = {
      dias_gracia: reglasMultas.dias_gracia || 3
    }

    // Cargar reglas de préstamos (interés, plazo, tasa de mora, días de gracia).
    // Sin gracia propia guardada, el campo arranca con la de las cuotas.
    configPrestamos.value = parseReglasInteresPrestamo(natillera.value.reglas_interes, {
      diasGraciaCuotas: reglasMultas.dias_gracia || 3
    })

    // Cargar configuración de cuotas automáticas
    configCuotasAuto.value = {
      activo: natillera.value.cuotas_automaticas !== false // Por defecto true
    }
    
    // Cargar configuración de cierre
    const configCierreActual = natillera.value.config_cierre || {}
    const actividadesConfig = configCierreActual.actividades || {}
    const modoActividades = configCierreActual.modoActividades || 'general'
    
    // Si viene en formato antiguo (sin modoActividades), determinar el modo
    let modo = modoActividades
    if (!configCierreActual.modoActividades && actividadesConfig.general) {
      modo = 'general'
    } else if (!configCierreActual.modoActividades && (actividadesConfig.rifa || actividadesConfig.bingo)) {
      modo = 'individual'
    }
    
    configCierre.value = {
      modoActividades: modo,
      actividades: {
        general: actividadesConfig.general || 'equitativa',
        rifa: actividadesConfig.rifa || 'equitativa',
        bingo: actividadesConfig.bingo || 'equitativa',
        venta: actividadesConfig.venta || 'equitativa',
        evento: actividadesConfig.evento || 'equitativa',
        otro: actividadesConfig.otro || 'equitativa'
      },
      prestamos: configCierreActual.prestamos || 'equitativa',
      sanciones: configCierreActual.sanciones || 'equitativa',
      utilidades_adicionales: configCierreActual.utilidades_adicionales || 'equitativa',
      // Sin la clave (natilleras de antes) cuenta, igual que en el cálculo del cierre
      ahorro_adicional: configCierreActual.ahorro_adicional_en_reparto === false ? 'devuelve' : 'cuenta',
      administracion: {
        porcentaje: Number(configCierreActual.administracion?.porcentaje) || 0,
        base: configCierreActual.administracion?.base === 'utilidades' ? 'utilidades' : 'total'
      }
    }
    
    const portal = natillera.value?.config_portal_socio || {}
    configPortal.value = {
      mostrar_ganancias: portal.mostrar_ganancias !== false,
      nivel_transparencia: [0, 1, 2].includes(Number(portal.nivel_transparencia)) ? Number(portal.nivel_transparencia) : 0,
      // Sin la clave (natilleras de antes) se ve, igual que en portal_datos_socio
      mostrar_sanciones: portal.mostrar_sanciones !== false
    }

    // Cargar configuración de sanciones
    const sanciones = reglasMultas.sanciones || {}
    if (Object.keys(sanciones).length > 0) {
      configSanciones.value = {
        activa: sanciones.activa || false,
        tipo: sanciones.tipo || 'simple',
        valorFijo: sanciones.valorFijo || 5000,
        valorPorDia: sanciones.valorPorDia ?? 500,
        niveles: sanciones.niveles || [
          { cuotas: 1, valor: 4000 },
          { cuotas: 2, valor: 4500 },
          { cuotas: 3, valor: 5000 },
          { cuotas: 4, valor: 6000 }
        ],
        interesesAdicionales: sanciones.interesesAdicionales || {
          activo: false,
          dias: 2,
          valor: 500
        },
        // Fusionado con los valores por defecto: las natilleras guardadas antes no traen
        // `sancionSobreUtilidades` y el selector necesita la clave para marcar una opción
        devolucion: {
          activo: false,
          cuotasLimite: 5,
          porcentajeMulta: 25,
          sinUtilidades: true,
          sancionSobreUtilidades: false,
          ...(sanciones.devolucion || {})
        }
      }
    }
    copiaGuardada.value = estadoActual.value
  }
}

// Watch para actualizar los valores cuando cambie la natillera (solo cuando cambie el ID, no en cada modificación)
watch(() => natillera.value?.id, (newId, oldId) => {
  if (newId && newId !== oldId) {
    actualizarValoresDesdeNatillera()
  }
}, { immediate: true })

// Watch para cargar usuarios cuando se abre la sección de reasignación
watch(() => seccionActiva.value, (nuevaSeccion) => {
  if (nuevaSeccion === 'reasignar') {
    cargarTodosLosUsuarios()
  }
})

// Funciones para reasignación
async function cargarTodosLosUsuarios() {
  if (usuariosCargados.value) {
    // Si ya están cargados, solo filtrar
    filtrarUsuarios()
    return
  }

  try {
    buscandoUsuarios.value = true

    const { data, error } = await supabase
      .from('user_profiles')
      .select('id, email, nombre')
      .order('email', { ascending: true })

    if (error) {
      // Si el error es que la tabla no existe, mostrar mensaje más claro
      if (error.code === 'PGRST205' || error.message?.includes('Could not find the table')) {
        console.error('Error: La tabla user_profiles no existe. Por favor ejecuta la migración create_users_profiles.sql en Supabase.')
        mensaje.value = {
          tipo: 'error',
          texto: 'Error: La tabla de usuarios no está configurada. Por favor ejecuta la migración create_users_profiles.sql en Supabase SQL Editor.'
        }
        throw new Error('Tabla user_profiles no encontrada. Ejecuta la migración create_users_profiles.sql')
      }
      throw error
    }

    todosLosUsuarios.value = data || []
    usuariosCargados.value = true
    filtrarUsuarios() // Mostrar todos inicialmente
  } catch (e) {
    console.error('Error cargando usuarios:', e)
    todosLosUsuarios.value = []
    usuariosEncontrados.value = []
    
    // Mostrar mensaje de error al usuario si no es un error de tabla no encontrada
    if (e.message && !e.message.includes('Tabla user_profiles no encontrada')) {
      mensaje.value = {
        tipo: 'error',
        texto: `Error cargando usuarios: ${e.message}`
      }
    }
  } finally {
    buscandoUsuarios.value = false
  }
}

function filtrarUsuarios() {
  if (!busquedaUsuario.value.trim()) {
    // Si no hay búsqueda, mostrar todos
    usuariosEncontrados.value = todosLosUsuarios.value
    return
  }

  const termino = busquedaUsuario.value.toLowerCase().trim()
  usuariosEncontrados.value = todosLosUsuarios.value.filter(usuario => {
    const email = (usuario.email || '').toLowerCase()
    const nombre = (usuario.nombre || '').toLowerCase()
    return email.includes(termino) || nombre.includes(termino)
  })
}

async function buscarUsuarios() {
  // Ahora solo filtra la lista ya cargada
  filtrarUsuarios()
}

function seleccionarUsuario(usuario) {
  usuarioSeleccionado.value = usuario
}

function cancelarReasignacion() {
  usuarioSeleccionado.value = null
  busquedaUsuario.value = ''
  usuariosEncontrados.value = []
  // No limpiar todosLosUsuarios ni usuariosCargados para mantenerlos en memoria
  seccionActiva.value = null
}

async function confirmarReasignacion() {
  if (!usuarioSeleccionado.value || !natillera.value) return

  if (!confirm(`¿Estás seguro de reasignar la natillera "${natillera.value.nombre}" a ${usuarioSeleccionado.value.email}?`)) {
    return
  }

  try {
    guardandoReasignacion.value = true

    const resultado = await natillerasStore.reasignarNatillera(
      natillera.value.id,
      usuarioSeleccionado.value.id
    )

    if (resultado.success) {
      mensaje.value = {
        tipo: 'exito',
        texto: `Natillera reasignada exitosamente a ${usuarioSeleccionado.value.email}`
      }
      
      // Recargar la natillera para ver los cambios
      await natillerasStore.fetchNatillera(id.value)
      
      // Cargar el nuevo administrador
      await cargarAdminActual()
      
      // Limpiar formulario
      cancelarReasignacion()
    } else {
      mensaje.value = {
        tipo: 'error',
        texto: resultado.error || 'Error al reasignar la natillera'
      }
    }
  } catch (e) {
    mensaje.value = {
      tipo: 'error',
      texto: e.message || 'Error al reasignar la natillera'
    }
  } finally {
    guardandoReasignacion.value = false
    setTimeout(() => {
      mensaje.value = null
    }, 5000)
  }
}

async function cargarAdminActual() {
  if (!natillera.value?.admin_id) return

  try {
    const { data } = await supabase
      .from('user_profiles')
      .select('id, email, nombre')
      .eq('id', natillera.value.admin_id)
      .single()

    adminActual.value = data
  } catch (e) {
    console.error('Error cargando administrador actual:', e)
  }
}

onMounted(async () => {
  // Obtener usuario autenticado
  const { data: { user } } = await supabase.auth.getUser()
  usuarioAutenticado.value = user

  // Cargar configuración de mensajes
  await configStore.cargarConfiguracion()
  mensajeIndividual.value = configStore.mensajeIndividual
  mensajeGeneral.value = configStore.mensajeGeneral
  mensajeCuotaMora.value = configStore.mensajeCuotaMora
  mensajeCuotaPendiente.value = configStore.mensajeCuotaPendiente
  
  // Cargar la natillera
  await natillerasStore.fetchNatillera(id.value)
  
  // Verificar si el usuario es visor (después de cargar la natillera para tener el id)
  await verificarRolVisor()
  
  // Actualizar valores después de cargar la natillera
  actualizarValoresDesdeNatillera()
  
  // Cargar administrador actual
  await cargarAdminActual()
})

// Watch para cargar admin cuando cambie la natillera
watch(() => natillera.value?.admin_id, async () => {
  await cargarAdminActual()
})

</script>

<style scoped>

/* ---------- Hoja: menú de secciones + detalle ----------
   En móvil la hoja es verde y cada vista sube como una lámina redondeada. Desde lg menú y
   detalle van lado a lado. Sin `overflow: hidden`: recortaría los desplegables y anularía
   el `sticky` del menú; cada lado redondea sus esquinas. */
.cfg-hoja {
  border-radius: 1.375rem;
  background: var(--brand-primary);
  box-shadow: var(--shadow-sm);
}
.cfg-cabecera {
  display: flex;
  align-items: flex-start;
  padding: 0.75rem 1rem 1.125rem 0.375rem;
  color: #fff;
}
.cfg-cabecera__volver,
.cfg-detalle__volver {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 2.75rem;
  min-height: 2.75rem;
  color: #fff;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.cfg-cabecera__volver { margin-top: -0.375rem; }
.cfg-cabecera__volver:focus-visible,
.cfg-detalle__volver:focus-visible { outline: 2px solid #fff; outline-offset: -4px; border-radius: 0.75rem; }
.cfg-cabecera__titulo,
.cfg-detalle__titulo {
  font-family: var(--font-display);
  font-size: 1.5rem;
  line-height: 1.2;
  font-weight: 900;
  letter-spacing: -0.02em;
  color: inherit;
}
.cfg-cabecera__sub,
.cfg-detalle__sub {
  margin-top: 0.125rem;
  font-size: 0.875rem;
  line-height: 1.4;
  color: #d5eadb;
}
.cfg-menu__lista {
  padding-block: 0.375rem;
  border-radius: 1.375rem;
  background: var(--superficie-tarjeta);
}
.cfg-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  min-height: 4.625rem;
  padding: 0.625rem 1rem;
  text-align: left;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.cfg-item + .cfg-item { border-top: 1px solid var(--borde); }
.cfg-item.cfg-item--aparte { border-top: 0.5rem solid var(--superficie-hundida); }
.cfg-item:active { background: var(--superficie-suave); }
.cfg-item:focus-visible { outline: 2px solid var(--marca-tinta); outline-offset: -2px; }
.cfg-item__icono {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 9999px;
  background: var(--marca-suave);
  color: var(--marca-tinta);
}
.cfg-item__titulo,
.cfg-item__valor {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cfg-item__titulo {
  font-family: var(--font-display);
  font-size: 0.9375rem;
  line-height: 1.3;
  font-weight: 800;
  color: var(--texto-fuerte);
}
.cfg-item__valor {
  margin-top: 0.125rem;
  font-size: 0.8125rem;
  line-height: 1.35;
  color: var(--texto-secundario);
}
.cfg-item__flecha {
  flex-shrink: 0;
  width: 1.125rem;
  height: 1.125rem;
  color: var(--texto-suave);
}
.cfg-detalle { min-width: 0; }
.cfg-detalle__cabecera {
  padding: 0.5rem 1rem 1.125rem;
  color: #fff;
}
.cfg-detalle__volver {
  margin-left: -0.625rem;
  padding-right: 0.75rem;
  font-size: 0.9375rem;
  font-weight: 700;
}
.cfg-detalle__cuerpo {
  padding: 1.25rem 1rem;
  border-radius: 1.375rem;
  background: var(--superficie-tarjeta);
}
/* Sobre la cabecera verde el interruptor se invierte: pista clara y botón verde */
.cfg-switch--maestro {
  flex-shrink: 0;
  min-width: 2.75rem;
  min-height: 2.75rem;
  justify-content: center;
}
@media (max-width: 1023px) {
  .cfg-switch--maestro .cfg-switch__pista { background: rgb(255 255 255 / 0.35); }
  .cfg-switch--maestro .cfg-switch__input:checked + .cfg-switch__pista { background: #fff; }
  .cfg-switch--maestro .cfg-switch__input:checked + .cfg-switch__pista::after { background: var(--brand-primary); }
  .cfg-switch--maestro .cfg-switch__input:focus-visible + .cfg-switch__pista { outline-color: #fff; }
}
@media (min-width: 1024px) {
  /* Aquí y no con `lg:hidden`: el CSS del componente va sin capa y le gana a Tailwind */
  .cfg-cabecera,
  .cfg-detalle__volver { display: none; }
  .cfg-hoja {
    display: grid;
    grid-template-columns: 19.75rem minmax(0, 1fr);
    border: 1px solid var(--borde);
    background: var(--superficie-tarjeta);
  }
  .cfg-menu {
    padding: 1.5rem 0 1rem 0.75rem;
    border-radius: 1.3rem 0 0 1.3rem;
    background: var(--superficie-hundida);
  }
  .cfg-menu__fijo {
    position: -webkit-sticky;
    position: sticky;
    top: 1.5rem;
  }
  .cfg-menu__lista {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    padding: 0;
    border-radius: 0;
    background: transparent;
  }
  .cfg-item {
    width: calc(100% - 0.75rem);
    min-height: 4.375rem;
    padding: 0.625rem 0.75rem;
    border-radius: 0.875rem;
    transition: background-color 0.15s ease;
  }
  .cfg-item + .cfg-item { border-top: 0; }
  .cfg-item:hover { background: var(--borde); }
  .cfg-item.cfg-item--aparte {
    position: relative;
    margin-top: 1.0625rem;
    border-top: 0;
  }
  /* Línea aparte y no `border-top`: el borde seguiría las esquinas redondeadas */
  .cfg-item--aparte::before {
    content: '';
    position: absolute;
    top: -0.625rem;
    left: 0.75rem;
    right: 0.75rem;
    height: 1px;
    background: var(--borde-fuerte);
  }
  .cfg-item__icono { background: var(--superficie-tarjeta); }
  /* La abierta llega hasta el detalle y comparte su fondo: se lee como una pestaña */
  .cfg-item.is-activo {
    width: 100%;
    border-radius: 0.875rem 0 0 0.875rem;
    background: var(--superficie-tarjeta);
  }
  .cfg-item.is-activo .cfg-item__icono { background: var(--marca); color: #fff; }
  .cfg-item.is-activo .cfg-item__titulo,
  .cfg-item.is-activo .cfg-item__flecha { color: var(--marca-tinta); }
  .cfg-detalle__cabecera { padding: 1.625rem 2rem 0; color: var(--texto-fuerte); }
  .cfg-detalle__sub { color: var(--texto-secundario); }
  .cfg-detalle__cuerpo { padding: 1.375rem 2rem 1.5rem; }
}
@media (prefers-reduced-motion: reduce) {
  .cfg-item { transition: none; }
}
.cfg-tab {
  animation: cfg-tab-entra 0.18s ease-out;
}
@keyframes cfg-tab-entra {
  from { opacity: 0; transform: translate3d(0, 0.375rem, 0); }
  to { opacity: 1; transform: translate3d(0, 0, 0); }
}
@-webkit-keyframes cfg-tab-entra {
  from { opacity: 0; -webkit-transform: translate3d(0, 0.375rem, 0); }
  to { opacity: 1; -webkit-transform: translate3d(0, 0, 0); }
}
@media (prefers-reduced-motion: reduce) {
  .cfg-tab { animation: none; }
}

/* ---------- Interruptor ----------
   Sustituye el patrón `peer` de Tailwind que estaba copiado media docena de veces con
   medidas distintas en cada copia. El input real sigue ahí (accesible y enfocable), solo
   que invisible: la pista es un hermano, no un pseudo-elemento del input. */
.cfg-switch {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}
.cfg-switch__input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  /* Sin `pointer-events: none`: hace falta que siga siendo enfocable por teclado. El
     click no le llega porque el label lo intercepta con `.prevent`. */
  margin: 0;
}
.cfg-switch__pista {
  position: relative;
  flex-shrink: 0;
  width: 2.75rem;
  height: 1.625rem;
  border-radius: 9999px;
  background: #cbd5e1;
  transition: background-color var(--transition-base);
}
.cfg-switch__pista::after {
  content: '';
  position: absolute;
  top: 0.1875rem;
  left: 0.1875rem;
  width: 1.25rem;
  height: 1.25rem;
  border-radius: 9999px;
  background: #fff;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.25);
  transition: transform var(--transition-base);
}
.cfg-switch__input:checked + .cfg-switch__pista { background: var(--brand-primary); }
.cfg-switch__input:checked + .cfg-switch__pista::after { transform: translateX(1.125rem); }
.cfg-switch__input:focus-visible + .cfg-switch__pista {
  outline: 2px solid var(--brand-primary);
  outline-offset: 2px;
}
.cfg-switch__input:disabled + .cfg-switch__pista { opacity: 0.5; }

/* ---------- Campo de dinero ----------
   El signo `$` iba con `absolute` + `top-1/2 -translate-y-1/2`, que en Safari se descoloca
   cuando el input cambia de alto al enfocarse. Aquí el contenedor es el que posiciona. */
.cfg-money {
  position: relative;
  display: flex;
  align-items: stretch;
}
.cfg-money__signo {
  position: absolute;
  left: 0.75rem;
  top: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  color: #64748b;
  font-weight: 600;
  pointer-events: none;
}
.cfg-money .ds-input { width: 100%; padding-left: 2rem; }

/* Botón de icono suelto (eliminar nivel): 44x44 reales. */
.cfg-icono-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  flex-shrink: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: color var(--transition-base), background-color var(--transition-base);
}
.cfg-icono-btn--peligro:hover { color: #b91c1c; background: #fef2f2; }

@media (prefers-reduced-motion: reduce) {
  .cfg-switch__pista,
  .cfg-switch__pista::after,
  .cfg-icono-btn { transition: none; }
}

/* ---------- Ajuste: una fila ----------
   Qué es a la izquierda y su control a la derecha. En móvil el control baja a lo ancho,
   salvo los cortos (interruptores y números), que caben al lado. */
.cfg-ajuste {
  display: grid;
  gap: 0.625rem 1.5rem;
  align-items: center;
  padding-block: 1.125rem;
  border-top: 1px solid var(--borde);
}
.cfg-tab > .cfg-ajuste:first-child { padding-top: 0.25rem; border-top: 0; }
.cfg-ajuste--corto { grid-template-columns: minmax(0, 1fr) auto; }
/* Depende de la fila de arriba: sin línea, para que se lean como un solo ajuste */
.cfg-ajuste--hijo { padding-block: 0 0.875rem; border-top: 0; }
.cfg-ajuste--hijo .cfg-ajuste__titulo { font-weight: 600; color: var(--texto-medio); }
.cfg-ajuste--une + .cfg-ajuste { padding-top: 0; border-top: 0; }
.cfg-ajuste__titulo {
  display: block;
  font-size: 0.9375rem;
  line-height: 1.35;
  font-weight: 700;
  color: var(--texto-fuerte);
}
.cfg-ajuste__ayuda {
  display: block;
  margin-top: 0.1875rem;
  font-size: 0.8125rem;
  line-height: 1.45;
  color: var(--texto-secundario);
}
.cfg-ajuste__corto { width: 8.5rem; }
.cfg-switch--fila {
  min-width: 2.75rem;
  min-height: 2.75rem;
  justify-content: flex-end;
}
@media (max-width: 639px) {
  .cfg-periodo__cruce > :first-child { width: 100%; }
}
.cfg-periodo__extremo {
  font-size: 1rem;
  line-height: 1.3;
  font-weight: 800;
  color: var(--texto-fuerte);
}
.cfg-periodo__extremo span {
  display: block;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--texto-secundario);
}
.cfg-periodo__barra { display: flex; gap: 0.1875rem; margin-top: 0.75rem; }
.cfg-periodo__anio { display: flex; flex: 1 1 0%; gap: 0.1875rem; }
.cfg-periodo__anio span {
  flex: 1 1 0%;
  height: 0.625rem;
  border-radius: 0.1875rem;
  background: var(--marca-tinta);
}
.cfg-periodo__anio:nth-child(odd):not(:only-child) span { opacity: 0.4; }
.cfg-periodo__anio:first-child span:first-child { border-radius: 9999px 0.1875rem 0.1875rem 9999px; }
.cfg-periodo__anio:last-child span:last-child { border-radius: 0.1875rem 9999px 9999px 0.1875rem; }
.cfg-periodo__cruce {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
  margin-top: 0.75rem;
  font-size: 0.8125rem;
  color: var(--texto-medio);
}
.cfg-periodo__leyenda { display: inline-flex; align-items: center; gap: 0.375rem; }
.cfg-periodo__leyenda::before {
  content: '';
  width: 0.625rem;
  height: 0.625rem;
  border-radius: 0.1875rem;
  background: var(--marca-tinta);
}
/* «Cruza de año» es el primer hijo: los años impares de la barra son aquí los pares */
.cfg-periodo__leyenda:nth-child(even)::before { opacity: 0.4; }
.cfg-subtitulo {
  padding-top: 1.75rem;
  padding-bottom: 1rem;
  border-top: 1px solid var(--borde);
}
.cfg-subtitulo + .cfg-ajuste { padding-top: 0; border-top: 0; }
.cfg-subtitulo h3 {
  font-family: var(--font-display);
  font-size: 1.0625rem;
  font-weight: 800;
  color: var(--texto-fuerte);
}
.cfg-subtitulo p {
  margin-top: 0.1875rem;
  font-size: 0.8125rem;
  line-height: 1.45;
  color: var(--texto-secundario);
}
.cfg-radio {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  min-height: 2.75rem;
  padding-block: 0.5rem;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.cfg-radio__input {
  flex-shrink: 0;
  width: 1.25rem;
  height: 1.25rem;
  accent-color: var(--marca);
}
/* Selector suave: con varios seguidos, el verde lleno llenaba la pantalla de barras */
.cfg-detalle__cuerpo :deep(.switch-seg__pista) {
  max-width: none;
  background: var(--superficie-hundida);
  box-shadow: none;
}
.cfg-detalle__cuerpo :deep(.switch-seg__pulgar) {
  background: var(--superficie-tarjeta);
  box-shadow: 0 1px 3px rgb(15 23 42 / 0.18);
}
.cfg-detalle__cuerpo :deep(.switch-seg__opcion) { padding-inline: 0.25rem; color: var(--texto-secundario); }
.cfg-detalle__cuerpo :deep(.switch-seg__opcion.is-activa) { color: var(--marca-tinta); }
/* El campo tiene el mismo fondo que la hoja y el borde del DS no se ve en oscuro */
:where([data-tema=oscuro]) .cfg-detalle__cuerpo :deep(.ds-input:not(:focus)) { border-color: var(--borde-fuerte); }
@media (max-width: 359px) {
  .cfg-periodo__extremo { font-size: 0.875rem; }
  .cfg-detalle__cuerpo :deep(.switch-seg__opcion) { font-size: 0.75rem; }
}
:where([data-tema=oscuro]) .cfg-detalle__cuerpo :deep(.switch-seg__pulgar) { background: var(--marca-suave); }
@media (min-width: 640px) {
  .cfg-ajuste:not(.cfg-ajuste--corto, .cfg-ajuste--ancho) { grid-template-columns: minmax(0, 1fr) 20.5rem; }
}

/* Pie con las acciones: guarda lo cambiado en todas las secciones a la vez */
.cfg-guardar {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding-top: 1.125rem;
  border-top: 1px solid var(--borde);
}
.cfg-guardar__texto {
  font-size: 0.875rem;
  color: var(--texto-secundario);
}
.cfg-guardar__botones { display: flex; gap: 0.75rem; }
.cfg-guardar__boton {
  flex: 1 1 auto;
  padding-inline: 1rem;
  white-space: nowrap;
  min-height: 2.75rem;
  touch-action: manipulation;
}
.cfg-aviso {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.625rem 0.875rem;
  border-radius: var(--radius-md);
  font-size: 0.875rem;
  font-weight: 600;
}
@media (min-width: 640px) {
  .cfg-guardar { flex-direction: row; align-items: center; justify-content: space-between; }
  .cfg-guardar__boton { flex: none; }
}

/* Input con su unidad dentro, a la derecha («cuotas», «%») */
.cfg-sufijo {
  position: relative;
}
.cfg-sufijo .ds-input {
  width: 100%;
  padding-right: 4.25rem;
  /* 16px: con menos, iOS hace zoom al enfocar */
  font-size: 1rem;
}
.cfg-sufijo__texto {
  position: absolute;
  top: 50%;
  right: 0.875rem;
  transform: translateY(-50%);
  font-size: 0.875rem;
  color: var(--texto-suave);
  pointer-events: none;
}

:where([data-tema=oscuro]) .cfg-switch__pista { background: var(--borde-fuerte); }

:where([data-tema=oscuro]) .cfg-money__signo { color: var(--texto-suave); }
:where([data-tema=oscuro]) .cfg-icono-btn { color: var(--texto-tenue); }
:where([data-tema=oscuro]) .cfg-icono-btn--peligro:hover { color: var(--peligro); background: var(--peligro-suave); }
</style>
