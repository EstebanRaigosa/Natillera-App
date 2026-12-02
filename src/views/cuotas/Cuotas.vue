<template>
  <!-- Skeleton de carga al entrar a Cuotas (reemplaza la pantalla de carga full-screen) -->
  <CuotasPageSkeleton v-if="inicializando" :filas="6" />

  <!-- Reenvío de comprobante o registro de pago: caja de carga flotante -->
  <CargaCaja
    :visible="mostrarCargaOperacion"
    flotante
    :texto="textoCargaOperacion"
  />

  <CargaRapidaPagosModal
    :show="modalCargaRapida"
    :natillera-id="id"
    :natillera-nombre="natilleraNombre"
    @close="requestCloseTopModal"
  />

  <!-- Guía rápida de Cuotas en carrusel: ya no sale sola (la sustituye el recorrido); ?ayuda=1 la abre -->
  <CuotasAyudaModal :show="!!modalAyudaCuotas" @close="requestCloseTopModal" />
  <!-- Recorrido guiado (skill natillerapp-recorrido-guiado): sale solo dos visitas y con «¿Cómo funciona?» -->
  <RecorridoInteractivo :pasos="pasosGuiaCuotas" :activo="guiaCuotasActiva" @terminar="cerrarGuiaCuotas" />

  <!-- Modal Selector Rápido de Mes — natillerapp-modals.
       Fuera del gate de carga: se abre de inmediato al entrar mientras las cuotas cargan
       por detrás. La cuadrícula muestra su propio skeleton hasta que la config de la
       natillera está lista (configCargada). -->
  <!-- Periodos anteriores sin saldar: bloquea el cobro y muestra la deuda arrastrada -->
  <ModalWrapper
    :show="!!modalPendientesAnteriores"
    :z-index="60"
    align="bottom"
    :ios-soft-backdrop="true"
    overlay-class="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden overscroll-contain"
    backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
    card-class="relative w-full sm:max-w-lg max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
    card-max-width="32rem"
    @close="requestCloseTopModal"
  >
    <!-- Cabecera móvil: fila (icono + títulos + X) -->
    <div class="flex-shrink-0 bg-[#1B5E37] text-white sm:hidden">
      <div class="flex items-center gap-2 pl-3 pr-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 min-h-[4.2rem]">
        <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
        <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
          <ExclamationTriangleIcon class="h-5 w-5 text-[#1B5E37]" />
        </div>
        <div class="min-w-0 flex-1 text-left">
          <h3 class="font-display text-base font-bold leading-tight text-white">
            {{ pendientesAnteriores.length }} {{ pendientesAnteriores.length === 1 ? 'periodo atrasado' : 'periodos atrasados' }}
          </h3>
          <p class="mt-0.5 truncate text-[0.6875rem] leading-snug text-white/90">{{ cuotaBloqueada?.socio_natillera?.socio?.nombre || 'Este socio' }}</p>
        </div>
        <button
          type="button"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 active:bg-white/20 touch-manipulation [-webkit-tap-highlight-color:transparent]"
          aria-label="Cerrar"
          @click="requestCloseTopModal"
        >
          <XMarkIcon class="h-6 w-6" />
        </button>
      </div>
    </div>
    <!-- Cabecera desktop: icono arriba, textos centrados, X en flex (nunca absolute en iOS) -->
    <div class="hidden sm:block flex-shrink-0 bg-[#1B5E37] text-white">
      <div class="flex items-start px-3 pb-5 pt-[max(1rem,env(safe-area-inset-top))]">
        <div class="w-11 shrink-0" aria-hidden="true" />
        <div class="flex min-w-0 flex-1 flex-col items-center px-2 text-center">
          <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
            <ExclamationTriangleIcon class="h-6 w-6 text-[#1B5E37]" />
          </div>
          <h3 class="mt-2 font-display text-lg font-bold leading-tight text-white">
            {{ pendientesAnteriores.length }} {{ pendientesAnteriores.length === 1 ? 'periodo atrasado' : 'periodos atrasados' }}
          </h3>
          <p class="mt-1 text-xs leading-snug text-white/90">{{ cuotaBloqueada?.socio_natillera?.socio?.nombre || 'Este socio' }}</p>
        </div>
        <button
          type="button"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 active:bg-white/20 touch-manipulation [-webkit-tap-highlight-color:transparent]"
          aria-label="Cerrar"
          @click="requestCloseTopModal"
        >
          <XMarkIcon class="h-6 w-6" />
        </button>
      </div>
    </div>

    <!-- Cuerpo scrolleable (relative para el natiscroll como overlay) -->
    <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-superficie-tarjeta">
      <div
        ref="scrollPendientesAnterioresRef"
        class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-4 pb-4 [-webkit-overflow-scrolling:touch]"
        @scroll.passive="onScrollPendientesAnteriores"
      >
        <div class="rounded-xl border border-amber-300 oscuro:border-amber-500/30 bg-amber-50 oscuro:bg-amber-500/15 px-3 py-2.5">
          <p class="text-[0.8125rem] leading-snug text-amber-900 oscuro:text-amber-300">
            <span class="font-bold">{{ cuotaBloqueada?.socio_natillera?.socio?.nombre || 'Este socio' }}</span>
            debe primero
            {{ pendientesAnteriores.length === 1 ? 'el periodo' : 'los periodos' }} de abajo.
            Hasta saldar{{ pendientesAnteriores.length === 1 ? 'lo' : 'los' }} no se puede pagar
            <span class="font-bold">{{ getMesLabel(mesAnioDeCuota(cuotaBloqueada || {}).mes) }}</span>.
          </p>
        </div>

        <ul class="mt-3 space-y-2.5">
          <li
            v-for="(fila, indice) in pendientesAnteriores"
            :key="`pendiente-${fila.id}`"
            class="rounded-xl border border-borde bg-superficie-tarjeta p-3 shadow-sm"
            :class="indice === 0 ? 'ring-1 ring-[#1B5E37]/30' : ''"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="font-display text-sm font-bold leading-tight text-texto">
                  {{ fila.etiquetaMes }} {{ fila.anio }}
                </p>
                <p class="mt-0.5 text-[11px] leading-none text-texto-suave">{{ fila.etiquetaPeriodo }}</p>
              </div>
              <span
                v-if="indice === 0"
                class="shrink-0 rounded-full bg-[#1B5E37] px-2 py-0.5 text-[9px] font-bold uppercase leading-none tracking-wide text-white"
              >Más antiguo</span>
            </div>

            <dl class="mt-2 space-y-1">
              <div v-if="fila.valorCuota > 0" class="flex items-baseline justify-between gap-2 text-[0.8125rem]">
                <dt class="text-texto-secundario">Cuota</dt>
                <dd class="font-semibold tabular-nums text-texto">{{ formatMoney(fila.valorCuota) }}</dd>
              </div>
              <div v-if="fila.sancion > 0" class="flex items-baseline justify-between gap-2 text-[0.8125rem]">
                <dt class="text-red-600 oscuro:text-red-300">Sanción</dt>
                <dd class="font-semibold tabular-nums text-red-600 oscuro:text-red-300">{{ formatMoney(fila.sancion) }}</dd>
              </div>
              <div v-if="fila.actividades > 0" class="flex items-baseline justify-between gap-2 text-[0.8125rem]">
                <dt class="text-amber-700 oscuro:text-amber-300">Actividades</dt>
                <dd class="font-semibold tabular-nums text-amber-700 oscuro:text-amber-300">{{ formatMoney(fila.actividades) }}</dd>
              </div>
              <div v-if="fila.prestamos > 0" class="flex items-baseline justify-between gap-2 text-[0.8125rem]">
                <dt class="text-indigo-700 oscuro:text-indigo-300">Cuota de préstamo</dt>
                <dd class="font-semibold tabular-nums text-indigo-700 oscuro:text-indigo-300">{{ formatMoney(fila.prestamos) }}</dd>
              </div>
            </dl>

            <div class="mt-2 flex items-baseline justify-between gap-2 border-t border-dashed border-borde pt-2">
              <span class="text-[0.8125rem] font-semibold text-texto-medio">Total del periodo</span>
              <span class="font-display text-sm font-bold tabular-nums text-marca-tinta">
                {{ formatMoney(fila.valorCuota + fila.sancion + fila.actividades + fila.prestamos) }}
              </span>
            </div>
          </li>
        </ul>

        <p v-if="cargandoPendientesAnteriores" class="mt-3 text-center text-[11px] text-texto-suave">
          Calculando actividades y préstamos…
        </p>
      </div>

      <!-- Natiscroll: velo + «Desliza para ver más» -->
      <div
        v-show="hayNatiscrollPendientesAnteriores"
        class="pointer-events-none absolute inset-x-0 bottom-0 z-10"
        aria-hidden="true"
      >
        <div class="absolute inset-x-0 bottom-0 z-0 h-24 bg-gradient-to-t from-superficie-tarjeta/88 via-superficie-tarjeta/40 to-transparent"></div>
        <div class="relative z-[2] flex justify-center px-5 pb-3 pt-10">
          <span class="rounded-full bg-superficie-tarjeta/90 px-3 py-1 font-display text-[0.6875rem] font-semibold text-marca-tinta shadow-sm">
            Desliza para ver más
          </span>
        </div>
      </div>
    </div>

    <!-- Footer de acciones fijo -->
    <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-5 pt-3 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
      <div class="mb-3 flex items-baseline justify-between gap-2">
        <span class="font-display text-sm font-bold text-texto">Total atrasado</span>
        <span class="font-display text-base font-bold tabular-nums text-marca-tinta">
          {{ formatMoney(totalPendientesAnteriores) }}
        </span>
      </div>
      <div class="flex gap-3">
        <button
          type="button"
          class="min-h-[44px] flex-1 rounded-xl border border-borde-fuerte bg-superficie-tarjeta px-4 font-semibold text-texto-medio transition hover:bg-superficie-suave active:bg-superficie-hundida touch-manipulation"
          @click="requestCloseTopModal"
        >
          Cerrar
        </button>
        <button
          type="button"
          class="min-h-[44px] flex-1 rounded-xl bg-[#1B5E37] px-4 font-semibold text-white shadow-sm transition hover:bg-[#164a2c] active:bg-[#123a23] touch-manipulation"
          @click="cobrarPrimerPendienteAnterior"
        >
          Pagar el más antiguo
        </button>
      </div>
    </div>
  </ModalWrapper>

  <ModalWrapper
    :show="!!modalSelectorRapidoMes"
    :z-index="50"
    align="bottom"
    :ios-soft-backdrop="true"
    overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden overscroll-contain"
    backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
    card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
    card-max-width="28rem"
    @close="requestCloseTopModal"
  >
    <div class="flex-shrink-0 bg-[#1B5E37] text-white sm:hidden">
      <div class="flex items-center gap-2 pl-3 pr-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 min-h-[4.2rem]">
        <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
        <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
          <CalendarDaysIcon class="h-5 w-5 text-[#1B5E37]" />
        </div>
        <div class="min-w-0 flex-1 text-left">
          <h3 class="font-display text-base font-bold leading-tight text-white">Seleccionar mes</h3>
          <p class="mt-0.5 text-[0.6875rem] leading-snug text-white/90">{{ configCargada ? `${mesSeleccionadoLabel} ${anioMesSeleccionado}` : 'Cargando meses…' }}</p>
        </div>
        <button
          type="button"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 active:bg-white/20 touch-manipulation [-webkit-tap-highlight-color:transparent]"
          aria-label="Cerrar"
          @click="requestCloseTopModal"
        >
          <XMarkIcon class="h-6 w-6" />
        </button>
      </div>
    </div>
    <div class="hidden sm:block flex-shrink-0 bg-[#1B5E37] text-white">
      <div class="flex items-start px-3 pb-5 pt-[max(1rem,env(safe-area-inset-top))]">
        <div class="w-11 shrink-0" aria-hidden="true" />
        <div class="flex min-w-0 flex-1 flex-col items-center px-2 text-center">
          <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
            <CalendarDaysIcon class="h-6 w-6 text-[#1B5E37]" />
          </div>
          <h3 class="mt-2 font-display text-lg font-bold leading-tight text-white">Seleccionar mes</h3>
          <p class="mt-1 text-xs leading-snug text-white/90">{{ configCargada ? `${mesSeleccionadoLabel} ${anioMesSeleccionado}` : 'Cargando meses…' }}</p>
        </div>
        <button
          type="button"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 active:bg-white/20 touch-manipulation [-webkit-tap-highlight-color:transparent]"
          aria-label="Cerrar"
          @click="requestCloseTopModal"
        >
          <XMarkIcon class="h-6 w-6" />
        </button>
      </div>
    </div>
    <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-superficie-tarjeta">
      <div class="mx-auto mt-3 mb-2 h-1 w-10 shrink-0 rounded-full bg-borde-fuerte sm:hidden" aria-hidden="true" />
      <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 sm:pt-5 pb-[calc(max(1rem,env(safe-area-inset-bottom,0px))+var(--tapado-inferior,0px))] [-webkit-overflow-scrolling:touch]">
        <!-- Cuadrícula de meses (config lista) -->
        <div v-if="configCargada" ref="rejillaMesesRef" class="grid grid-cols-3 gap-2.5">
          <button
            v-for="mes in mesesNatillera"
            :key="`mes-rapido-${mes.value}`"
            data-mes-celda
            type="button"
            :aria-label="`${mes.label} ${anioParaMes(mes.value)}`"
            @click="seleccionarMesRapido(mes.value)"
            :class="[
              'group relative flex flex-col items-start text-left p-3 rounded-xl border shadow-sm transition-all duration-200 touch-manipulation hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 active:shadow-sm',
              mesSeleccionado === mes.value
                ? 'bg-emerald-50 oscuro:bg-emerald-500/15 border-emerald-400 ring-2 ring-emerald-400/60 shadow-md'
                : claseCardMes(mes.value),
              esMesActualHoy(mes.value) && mesSeleccionado !== mes.value ? 'ring-1 ring-emerald-300/70 oscuro:ring-emerald-500/30' : ''
            ]"
          >
            <span
              class="absolute top-2 right-2 w-2.5 h-2.5 rounded-full ring-2 ring-white oscuro:ring-superficie-tarjeta shadow-sm"
              :class="dotColorMes(mes.value)"
              aria-hidden="true"
            />
            <p
              data-mes-etiqueta
              class="text-sm font-bold leading-tight flex items-center gap-1.5 pr-4"
              :class="mesSeleccionado === mes.value ? 'text-emerald-700 oscuro:text-emerald-300' : 'text-texto'"
            >
              <span data-mes-emoji class="text-lg leading-none" aria-hidden="true">{{ getMesEmoji(mes.value) }}</span>
              <!-- El nombre completo sigue anunciado en el aria-label del botón, así que
                   la abreviatura es solo visual y el lector de pantalla no pierde nada. -->
              <span class="truncate" aria-hidden="true">{{ etiquetaMesSelector(mes) }}</span>
            </p>
            <p class="text-[11px] text-texto-suave mt-0.5">{{ anioParaMes(mes.value) }}</p>
            <div class="flex items-center gap-2 mt-1.5 min-h-[16px] w-full">
              <span
                v-if="resumenMesCarrusel(mes.value).enMora > 0"
                class="inline-flex items-center gap-0.5 text-red-600 oscuro:text-red-300"
              >
                <ExclamationTriangleIcon class="w-3 h-3" />
                <span class="text-[10px] font-bold leading-none">{{ resumenMesCarrusel(mes.value).enMora }}</span>
              </span>
              <span
                v-if="resumenMesCarrusel(mes.value).pendientes > 0"
                class="inline-flex items-center gap-0.5 text-amber-600 oscuro:text-amber-300"
              >
                <ClockIcon class="w-3 h-3" />
                <span class="text-[10px] font-bold leading-none">{{ resumenMesCarrusel(mes.value).pendientes }}</span>
              </span>
              <span
                v-if="esMesActualHoy(mes.value)"
                class="ml-auto px-1.5 py-0.5 text-[9px] font-bold rounded-full bg-emerald-500 text-white tracking-wide leading-none"
              >HOY</span>
            </div>
          </button>
        </div>
        <!-- Skeleton de la cuadrícula mientras carga la config de la natillera -->
        <div v-else class="grid grid-cols-3 gap-2.5" aria-hidden="true">
          <div
            v-for="n in 6"
            :key="`mes-rapido-skel-${n}`"
            class="flex flex-col gap-2 p-3 rounded-xl border border-borde bg-superficie-tarjeta shadow-sm"
          >
            <div class="h-4 w-16 rounded bg-borde animate-pulse"></div>
            <div class="h-3 w-10 rounded bg-superficie-hundida animate-pulse"></div>
            <div class="h-2 w-8 rounded bg-superficie-hundida animate-pulse mt-1"></div>
          </div>
        </div>
      </div>
    </div>
  </ModalWrapper>

  <div v-if="!inicializando" class="max-w-7xl lg:max-w-6xl xl:max-w-7xl mx-auto space-y-6 sm:space-y-8 relative">
    <!-- Page header (DS) — patrón unificado Socios/Actividades/Cuotas/Préstamos -->
    <header class="ds-page-header">
      <div class="ds-page-header__row">
        <div class="ds-page-header__lead">
          <BackButton :to="`/natilleras/${id}`" :inline="true" />
          <div class="ds-page-header__icon">
            <CurrencyDollarIcon class="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div class="min-w-0 flex-1">
            <h1 class="ds-page-header__title">Cuotas y Pagos</h1>
            <p class="ds-page-header__sub hidden sm:block">Gestiona las cuotas del mes seleccionado</p>
          </div>
          <!-- Relanza el recorrido guiado a voluntad; no gasta las visitas en que sale solo. -->
          <button
            type="button"
            data-guia="boton-recorrido"
            class="flex h-11 min-w-[2.75rem] flex-shrink-0 touch-manipulation items-center justify-center gap-1.5 rounded-full border border-[#166534]/25 oscuro:border-marca-tinta/25 bg-superficie-tarjeta text-[#166534] oscuro:text-marca-tinta shadow-sm transition-colors hover:bg-[#f0fdf4] oscuro:hover:bg-green-500/15 active:bg-[#dcfce7] oscuro:active:bg-green-500/15 sm:h-auto sm:px-3 sm:py-2 sm:rounded-lg [-webkit-tap-highlight-color:transparent]"
            title="¿Cómo funciona esta pantalla?"
            aria-label="¿Cómo funciona esta pantalla? Ver el recorrido guiado"
            @click="abrirGuiaCuotas({ manual: true })"
          >
            <QuestionMarkCircleIcon class="h-5 w-5 flex-shrink-0 sm:h-4 sm:w-4" />
            <span class="hidden text-xs font-semibold sm:inline">¿Cómo funciona?</span>
          </button>
          <!-- Móvil: acciones rápidas en línea (sm+ usa el bloque de actions) -->
          <button
            v-if="mesesNatillera.length > 1"
            type="button"
            data-guia="cuotas-calendario"
            class="ds-btn ds-btn--secondary sm:hidden cuotas-header-icon-btn"
            aria-label="Seleccionar mes"
            @click="modalSelectorRapidoMes = true"
          >
            <CalendarDaysIcon class="w-5 h-5" />
          </button>
        </div>
        <div class="ds-page-header__actions hidden sm:flex">
          <button
            v-if="!esVisor && esUsuarioAdmin"
            type="button"
            class="ds-btn ds-btn--secondary"
            aria-label="Generar cuotas del mes"
            @click="abrirModalGenerarCuotas"
          >
            <PlusIcon class="w-4 h-4" />
            <span>Generar Cuotas</span>
          </button>
          <button
            v-if="MOSTRAR_CARGA_RAPIDA && !esVisor && mostrarBotonRegistrarPago"
            type="button"
            class="ds-btn ds-btn--secondary"
            aria-label="Carga rápida de pagos"
            @click="modalCargaRapida = true"
          >
            <TableCellsIcon class="w-4 h-4" />
            <span>Carga rápida</span>
          </button>
          <button
            id="tour-cuotas-registrar-pago-desktop"
            v-if="!esVisor && mostrarBotonRegistrarPago"
            type="button"
            class="ds-btn ds-btn--primary"
            aria-label="Registrar pago"
            @click="abrirModalRegistrarPagoSelector"
          >
            <BanknotesIcon class="w-4 h-4" />
            <span>Registrar Pago</span>
          </button>
          <button
            v-if="!esVisor && esUsuarioAdmin && mesSeleccionado && cuotasPendientesMes.length > 0"
            type="button"
            class="ds-btn ds-btn--danger"
            aria-label="Borrar cuotas del mes"
            @click="confirmarBorrarCuotasMes"
          >
            <TrashIcon class="w-4 h-4" />
            <span>Borrar Cuotas</span>
          </button>
        </div>
      </div>

      <!-- Móvil: botón registrar pago a ancho completo dentro del header (sm+ usa el bloque de actions) -->
      <div v-if="!esVisor && mostrarBotonRegistrarPago" class="mt-3 flex gap-2 sm:hidden">
        <button
          id="tour-cuotas-registrar-pago-mobile"
          type="button"
          class="ds-btn ds-btn--primary flex-1"
          aria-label="Registrar pago"
          @click="abrirModalRegistrarPagoSelector"
        >
          <BanknotesIcon class="w-5 h-5" />
          <span>Registrar Pago</span>
        </button>
        <button
          v-if="MOSTRAR_CARGA_RAPIDA"
          type="button"
          class="ds-btn ds-btn--secondary flex-shrink-0"
          aria-label="Carga rápida de pagos"
          @click="modalCargaRapida = true"
        >
          <TableCellsIcon class="w-5 h-5" />
          <span>Carga rápida</span>
        </button>
      </div>
    </header>

    <!-- Tabs + Indicadores (bloque unificado) -->
    <div>
      <!-- Tabs de meses tipo carpeta. No-seleccionadas quedan detrás del contenedor;
           la seleccionada sobresale por encima y se funde con su interior. -->
      <div class="relative pt-1">
        <!-- Desktop: flechas + scroll -->
        <div class="hidden md:block relative">
          <button
            v-show="puedeScrollIzquierdaDesktop"
            type="button"
            @click="scrollCarruselDesktopDir(-1)"
            class="flecha-carrusel absolute left-1 bottom-[13px] z-[30]"
            aria-label="Mes anterior"
          >
            <ChevronLeftIcon class="w-5 h-5" />
          </button>
          <div
            id="tour-cuotas-periodo-selector-desktop"
            ref="carruselMesesDesktopRef"
            @scroll="actualizarFlechasDesktop"
            class="carrusel-meses flex items-end gap-2 overflow-x-auto px-10 snap-x"
            role="tablist"
            aria-label="Seleccionar mes"
          >
            <button
              v-for="mes in mesesNatillera"
              :key="`mes-desktop-${mes.value}`"
              :ref="(el) => registrarChipDesktop(el, mes.value)"
              type="button"
              role="tab"
              :aria-selected="mesSeleccionado === mes.value"
              :aria-label="etiquetaMesAccesible(mes)"
              @click="seleccionarMes(mes.value)"
              :class="[
                'tab-mes-folder relative flex-shrink-0 flex flex-col justify-between items-center text-center snap-center rounded-t-2xl border border-b-0 transition-all',
                mesSeleccionado === mes.value
                  ? 'w-[140px] h-[78px] px-3 py-2.5 bg-superficie-tarjeta border-borde shadow-[0_-6px_16px_-6px_rgba(0,0,0,0.15)] z-[20]'
                  : 'w-[120px] h-[62px] px-3 py-2 bg-natillera-50/70 oscuro:bg-natillera-500/15 border-borde/70 hover:bg-superficie-tarjeta'
              ]"
            >
              <div class="w-full min-w-0 flex items-center justify-center gap-1.5">
                <span class="text-sm leading-none" aria-hidden="true">{{ getMesEmoji(mes.value) }}</span>
                <p
                  class="text-sm font-bold leading-tight truncate"
                  :class="mesSeleccionado === mes.value ? 'text-natillera-800 oscuro:text-natillera-300' : 'text-texto-medio'"
                >{{ mes.label }}</p>
              </div>
              <span class="flex items-center justify-center gap-2 min-h-[14px]">
                <!--
                  Mismo lenguaje que la cuadrícula de meses: triángulo rojo para la mora y
                  reloj ámbar para lo pendiente. Cuando no hay ni una cosa ni la otra vuelve
                  el punto de siempre, que ya dice si el mes está pagado o vacío.
                -->
                <span
                  v-if="resumenMesCarrusel(mes.value).enMora > 0"
                  class="inline-flex items-center gap-0.5 text-red-600 oscuro:text-red-300"
                >
                  <ExclamationTriangleIcon class="w-3 h-3 flex-shrink-0" aria-hidden="true" />
                  <span class="text-[10px] font-bold leading-none tabular-nums">{{ resumenMesCarrusel(mes.value).enMora }}</span>
                </span>
                <span
                  v-if="resumenMesCarrusel(mes.value).pendientes > 0"
                  class="inline-flex items-center gap-0.5 text-amber-600 oscuro:text-amber-300"
                >
                  <ClockIcon class="w-3 h-3 flex-shrink-0" aria-hidden="true" />
                  <span class="text-[10px] font-bold leading-none tabular-nums">{{ resumenMesCarrusel(mes.value).pendientes }}</span>
                </span>
                <span
                  v-if="resumenMesCarrusel(mes.value).enMora === 0 && resumenMesCarrusel(mes.value).pendientes === 0"
                  class="w-2.5 h-2.5 rounded-full ring-2 ring-white oscuro:ring-superficie-tarjeta"
                  :class="dotColorMes(mes.value)"
                  aria-hidden="true"
                />
              </span>
            </button>
          </div>
          <button
            v-show="puedeScrollDerechaDesktop"
            type="button"
            @click="scrollCarruselDesktopDir(1)"
            class="flecha-carrusel absolute right-1 bottom-[13px] z-[30]"
            aria-label="Mes siguiente"
          >
            <ChevronRightIcon class="w-5 h-5" />
          </button>
        </div>
        <!-- Mobile: scroll táctil con indicadores de desplazamiento -->
        <div class="md:hidden relative -mx-6">
          <div
            id="tour-cuotas-periodo-selector-mobile"
            ref="carruselMesesMobileRef"
            @scroll="actualizarIndicadoresMobile"
            class="carrusel-meses carrusel-meses-mobile px-6 flex items-end gap-2 overflow-x-auto snap-x"
            role="tablist"
            aria-label="Seleccionar mes"
          >
            <button
              v-for="mes in mesesNatillera"
              :key="`mes-mobile-${mes.value}`"
              :ref="(el) => registrarChipMobile(el, mes.value)"
              type="button"
              role="tab"
              :aria-selected="mesSeleccionado === mes.value"
              :aria-label="etiquetaMesAccesible(mes)"
              @click="seleccionarMes(mes.value)"
              :class="[
                'tab-mes-folder relative flex-shrink-0 flex flex-col justify-between items-center text-center snap-center rounded-t-2xl border border-b-0 touch-manipulation transition-all',
                mesSeleccionado === mes.value
                  ? 'w-[128px] h-[76px] px-3 py-2.5 bg-superficie-tarjeta border-borde shadow-[0_-6px_16px_-6px_rgba(0,0,0,0.15)] z-[20]'
                  : 'w-[110px] h-[60px] px-3 py-2 bg-natillera-50/70 oscuro:bg-natillera-500/15 border-borde/70 active:bg-superficie-tarjeta'
              ]"
            >
              <div class="w-full min-w-0 flex items-center justify-center gap-1.5">
                <span class="text-sm leading-none" aria-hidden="true">{{ getMesEmoji(mes.value) }}</span>
                <p
                  class="text-sm font-bold leading-tight truncate"
                  :class="mesSeleccionado === mes.value ? 'text-natillera-800 oscuro:text-natillera-300' : 'text-texto-medio'"
                >{{ mes.label }}</p>
              </div>
              <span class="flex items-center justify-center gap-2 min-h-[14px]">
                <!--
                  Mismo lenguaje que la cuadrícula de meses: triángulo rojo para la mora y
                  reloj ámbar para lo pendiente. Cuando no hay ni una cosa ni la otra vuelve
                  el punto de siempre, que ya dice si el mes está pagado o vacío.
                -->
                <span
                  v-if="resumenMesCarrusel(mes.value).enMora > 0"
                  class="inline-flex items-center gap-0.5 text-red-600 oscuro:text-red-300"
                >
                  <ExclamationTriangleIcon class="w-3 h-3 flex-shrink-0" aria-hidden="true" />
                  <span class="text-[10px] font-bold leading-none tabular-nums">{{ resumenMesCarrusel(mes.value).enMora }}</span>
                </span>
                <span
                  v-if="resumenMesCarrusel(mes.value).pendientes > 0"
                  class="inline-flex items-center gap-0.5 text-amber-600 oscuro:text-amber-300"
                >
                  <ClockIcon class="w-3 h-3 flex-shrink-0" aria-hidden="true" />
                  <span class="text-[10px] font-bold leading-none tabular-nums">{{ resumenMesCarrusel(mes.value).pendientes }}</span>
                </span>
                <span
                  v-if="resumenMesCarrusel(mes.value).enMora === 0 && resumenMesCarrusel(mes.value).pendientes === 0"
                  class="w-2.5 h-2.5 rounded-full ring-2 ring-white oscuro:ring-superficie-tarjeta"
                  :class="dotColorMes(mes.value)"
                  aria-hidden="true"
                />
              </span>
            </button>
          </div>
          <!-- Fade izquierdo (indica que hay más meses a la izquierda) -->
          <div
            v-show="puedeScrollIzquierdaMobile"
            class="fade-mobile-left absolute top-0 bottom-0 left-0 pointer-events-none transition-opacity duration-200"
            aria-hidden="true"
          ></div>
          <!-- Fade derecho (indica que hay más meses a la derecha) -->
          <div
            v-show="puedeScrollDerechaMobile"
            class="fade-mobile-right absolute top-0 bottom-0 right-0 pointer-events-none transition-opacity duration-200"
            aria-hidden="true"
          ></div>
          <!-- Chevron indicador izquierdo (móvil) -->
          <button
            type="button"
            @click="scrollCarruselMobileDir(-1)"
            aria-label="Mes anterior"
            :class="[
              'chevron-mobile absolute left-2 bottom-[16px] z-[30] transition-opacity duration-200',
              puedeScrollIzquierdaMobile ? 'opacity-100' : 'opacity-0 pointer-events-none'
            ]"
          >
            <ChevronLeftIcon class="w-4 h-4" />
          </button>
          <!-- Chevron indicador derecho (móvil) -->
          <button
            type="button"
            @click="scrollCarruselMobileDir(1)"
            aria-label="Mes siguiente"
            :class="[
              'chevron-mobile absolute right-2 bottom-[16px] z-[30] transition-opacity duration-200',
              puedeScrollDerechaMobile ? 'opacity-100' : 'opacity-0 pointer-events-none'
            ]"
          >
            <ChevronRightIcon class="w-4 h-4" />
          </button>
        </div>
      </div>

      <!-- Contenedor de indicadores: está por encima de las tabs no-seleccionadas
           (las recubre por arriba) y la tab seleccionada (z-[20]) lo recubre a él. -->
      <div data-guia="cuotas-resumen" class="relative z-10 -mt-1 bg-superficie-tarjeta rounded-2xl border border-borde/80 shadow-sm p-3 sm:p-5">
        <!-- Resumen del mes seleccionado -->
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4">
          <!-- Mes + total recaudado + % -->
          <div data-guia="cuotas-resumen-total" class="flex items-center gap-2 sm:gap-2.5 flex-wrap min-w-0">
            <span class="text-base sm:text-lg font-display font-bold text-natillera-800 oscuro:text-natillera-300 whitespace-nowrap">
              {{ mesSeleccionadoLabel }}
              <span class="text-texto-tenue font-semibold text-xs sm:text-sm">{{ anioParaMes(mesSeleccionado) }}</span>
            </span>
            <span class="hidden sm:inline text-gray-300 oscuro:text-texto-tenue" aria-hidden="true">·</span>
            <span class="text-base sm:text-lg font-bold text-texto tabular-nums whitespace-nowrap">
              ${{ formatMoney(resumenMesActual.totalRecaudado || 0) }}
            </span>
            <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-natillera-700 text-white whitespace-nowrap">
              {{ (resumenMesActual.porcentajeRecaudado || 0).toFixed(0) }} %
            </span>
          </div>
          <!-- Desglose por estado -->
          <div data-guia="cuotas-resumen-estados" class="flex items-center gap-3 sm:gap-4 flex-wrap text-xs sm:text-sm font-medium text-texto-secundario">
            <span class="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span class="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true"></span>{{ resumenMesActual.pagadas }} pagadas
            </span>
            <span class="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span class="w-2 h-2 rounded-full bg-violet-500" aria-hidden="true"></span>{{ resumenMesActual.parciales }} parcial
            </span>
            <span class="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span class="w-2 h-2 rounded-full bg-red-500" aria-hidden="true"></span>{{ resumenMesActual.enMora }} mora
            </span>
            <span class="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span class="w-2 h-2 rounded-full bg-borde-fuerte" aria-hidden="true"></span>{{ resumenMesActual.pendientes }} pend
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- Búsqueda + filtros (estilo Socios) -->
    <div
      v-if="!cambiandoMes && !cuotasStore.loading && !inicializando && cuotasMesActual.length > 0"
      data-guia="cuotas-filtros"
      class="cuotas-toolbar"
    >
      <div data-guia="cuotas-buscar" class="socios-toolbar__search">
        <MagnifyingGlassIcon class="w-4 h-4" aria-hidden="true" />
        <input
          ref="inputBusquedaRef"
          v-model="busquedaCuotas"
          type="text"
          :inputmode="inputModeBusqueda"
          placeholder="Buscar socio, doc o teléfono"
          class="socios-search__input"
          aria-label="Buscar socio por nombre, documento o teléfono"
          autocomplete="off"
          @pointerdown="habilitarTecladoSoftBusqueda"
          @touchstart.passive="habilitarTecladoSoftBusqueda"
          @keydown="habilitarTecladoSoftBusqueda"
          @keydown.esc="busquedaCuotas = ''"
        />
        <button
          v-if="busquedaCuotas.trim()"
          type="button"
          class="socios-search__clear"
          aria-label="Limpiar búsqueda"
          @click="busquedaCuotas = ''"
        >
          <XMarkIcon class="w-4 h-4" />
        </button>
      </div>
      <div class="cuotas-filtros">
        <!-- Estado: control segmentado (el activo se resalta en verde; «Todos» = quitar) -->
        <div ref="filtroEstadoRef" data-guia="cuotas-filtro-estado" class="cuotas-segmented" role="group" aria-label="Filtrar por estado">
          <span class="cuotas-segmented__icon" aria-hidden="true">
            <FunnelIcon class="w-4 h-4" />
          </span>
          <button
            v-for="op in opcionesFiltroEstado"
            :key="`estado-${op.value}`"
            type="button"
            class="cuotas-segmented__opt"
            :class="{ 'is-selected': filtroEstado === op.value }"
            :aria-pressed="filtroEstado === op.value"
            @click="filtroEstado = op.value"
          >
            {{ op.label }}
          </button>
        </div>
        <!-- Periodicidad -->
        <div ref="filtroPeriodicidadRef" data-guia="cuotas-filtro-periodicidad" class="cuotas-segmented" role="group" aria-label="Filtrar por periodicidad">
          <span class="cuotas-segmented__icon" aria-hidden="true">
            <CalendarDaysIcon class="w-4 h-4" />
          </span>
          <button
            v-for="op in opcionesFiltroPeriodicidad"
            :key="`period-${op.value}`"
            type="button"
            class="cuotas-segmented__opt"
            :class="{ 'is-selected': filtroPeriodicidad === op.value }"
            :aria-pressed="filtroPeriodicidad === op.value"
            @click="filtroPeriodicidad = op.value"
          >
            {{ op.label }}
          </button>
        </div>
      </div>
      <span class="cuotas-toolbar__count">
        Mostrando {{ cuotasFiltradas.length }} de {{ cuotasMesActual.length }} cuotas
      </span>
    </div>

    <!-- Generando cuotas del mes: spinner con mensaje explícito (operación con escritura en BD) -->
    <CargaCaja v-if="generandoCuotas" texto="Preparando cuotas del mes" detalle="Generando cuotas para los socios" />

    <!-- Cargando / cambio de mes: skeleton de tarjetas (evita salto brusco mientras recalcula) -->
    <CuotasSkeleton
      v-else-if="cambiandoMes || cuotasStore.loading || inicializando"
      :filas="6"
    />

    <!-- Estado vacío: Sin cuotas generadas para el mes -->
    <div v-else-if="cuotasMesActual.length === 0" class="relative bg-gradient-to-br from-superficie-tarjeta via-natillera-50/30 oscuro:via-natillera-500/10 to-emerald-50/20 oscuro:to-emerald-500/10 rounded-3xl p-8 sm:p-12 border border-natillera-200/50 oscuro:border-natillera-500/30 shadow-xl backdrop-blur-sm text-center overflow-hidden">
      <!-- Círculos decorativos -->
      <div class="absolute top-0 right-0 w-48 h-48 bg-gradient-to-br from-natillera-400/20 to-emerald-400/20 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2"></div>
      <div class="absolute bottom-0 left-0 w-40 h-40 bg-gradient-to-tr from-teal-400/20 to-natillera-400/20 rounded-full blur-2xl translate-y-1/2 -translate-x-1/2"></div>
      
      <div class="relative z-10">
        <div class="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-natillera-100 oscuro:from-natillera-500/15 to-emerald-100 oscuro:to-emerald-500/10 mb-6">
          <CurrencyDollarIcon class="w-10 h-10 text-natillera-600 oscuro:text-natillera-300" />
        </div>
        <h3 class="font-display font-bold text-texto text-xl sm:text-2xl mb-3">
          No hay cuotas para {{ mesSeleccionadoLabel }}
        </h3>
        <p class="text-texto-secundario mt-2 mb-8 text-base">
          Genera las cuotas de este mes para comenzar a registrar pagos
        </p>
        <button v-if="!esVisor && esUsuarioAdmin" @click="abrirModalGenerarCuotas" class="btn-primary inline-flex items-center gap-2 shadow-lg">
          <PlusIcon class="w-5 h-5" />
          Generar Cuotas de {{ mesSeleccionadoLabel }}
        </button>
      </div>
    </div>

    <!-- Estado vacío: Sin resultados con el filtro actual -->
    <div v-else-if="cuotasFiltradas.length === 0" class="relative bg-gradient-to-br from-superficie-tarjeta via-amber-50/30 oscuro:via-amber-500/10 to-orange-50/20 oscuro:to-orange-500/10 rounded-3xl p-8 sm:p-12 border border-amber-200/50 oscuro:border-amber-500/30 shadow-xl backdrop-blur-sm text-center overflow-hidden">
      <!-- Círculos decorativos -->
      <div class="absolute top-0 right-0 w-48 h-48 bg-gradient-to-br from-amber-400/20 to-orange-400/20 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2"></div>
      <div class="absolute bottom-0 left-0 w-40 h-40 bg-gradient-to-tr from-orange-400/20 to-amber-400/20 rounded-full blur-2xl translate-y-1/2 -translate-x-1/2"></div>
      
      <div class="relative z-10">
        <div class="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-amber-100 oscuro:from-amber-500/15 to-orange-100 oscuro:to-orange-500/10 mb-6">
          <FunnelIcon class="w-10 h-10 text-amber-600 oscuro:text-amber-300" />
        </div>
        <h3 class="font-display font-bold text-texto text-xl sm:text-2xl mb-3">
          No hay cuotas con los filtros seleccionados
        </h3>
        <p class="text-texto-secundario mt-2 mb-8 text-base">
          No se encontraron cuotas que coincidan con los filtros aplicados
        </p>
        <button 
          @click="quitarFiltros" 
          class="btn-secondary inline-flex items-center gap-2 shadow-md"
        >
          <XMarkIcon class="w-5 h-5" />
          Limpiar filtros
        </button>
      </div>
    </div>

    <!-- Lista de cuotas filtradas -->
    <div v-else class="space-y-4">

      <!-- Vista Agrupada por Socio -->
      <template v-if="vistaAgrupada && !vistaExcel && !vistaLista">
        <div class="space-y-4 md:grid md:grid-cols-2 xl:grid-cols-3 md:gap-4 md:space-y-0">
          <div 
            v-for="grupo in cuotasAgrupadasPorSocio" 
            :key="grupo.socioId"
            class="relative overflow-hidden rounded-2xl border border-borde/60 shadow-lg bg-gradient-to-br from-superficie-tarjeta via-natillera-50/30 oscuro:via-natillera-500/10 to-emerald-50/20 oscuro:to-emerald-500/10"
          >
            <!--
              Header del grupo (Socio) — MÓVIL.
              Se conserva tal cual: en pantalla estrecha los datos apilados
              funcionan y no había nada que arreglar.
            -->
            <div class="sm:hidden bg-gradient-to-r from-natillera-500/10 via-emerald-500/10 to-teal-500/10 border-b border-borde/60 p-4">
              <div class="flex items-center gap-4">
                <img 
                  :src="getAvatarUrl(grupo.socio?.nombre || grupo.socioId, grupo.socio?.avatar_seed, grupo.socio?.avatar_style)" 
                  :alt="grupo.socio?.nombre"
                  class="w-12 h-12 sm:w-14 sm:h-14 rounded-xl border-2 border-natillera-300 oscuro:border-natillera-500/30 shadow-md object-cover"
                />
                <div class="flex-1 min-w-0">
                  <h3 class="text-lg sm:text-xl font-display font-bold text-texto truncate">
                    {{ grupo.socio?.nombre || 'Socio' }}
                  </h3>
                  <div class="flex items-center gap-3 mt-1 flex-wrap">
                    <span class="text-sm text-texto-secundario font-medium">
                      {{ grupo.cuotas.length }} cuota{{ grupo.cuotas.length !== 1 ? 's' : '' }}
                    </span>
                    <span class="text-sm font-semibold text-natillera-700 oscuro:text-natillera-300">
                      Total: ${{ formatMoney(grupo.total) }}
                    </span>
                    <span class="text-sm font-semibold text-green-600 oscuro:text-green-300">
                      Pagado: ${{ formatMoney(grupo.pagado) }}
                    </span>
                    <span class="text-sm font-semibold"
                      :class="grupo.pendiente > 0 ? 'text-red-600 oscuro:text-red-300' : 'text-texto-suave'"
                    >
                      Pendiente: ${{ formatMoney(grupo.pendiente) }}
                    </span>
                    <span 
                      v-if="grupo.actividadesPendientes > 0"
                      class="text-sm font-semibold text-purple-600 oscuro:text-purple-300"
                    >
                      {{ getTextoActividadesGrupo(grupo) }}: ${{ formatMoney(grupo.actividadesPendientes) }}
                    </span>
                    <span 
                      v-if="grupo.cuotasPrestamosAbonado > 0"
                      class="text-sm font-semibold text-sky-700 oscuro:text-sky-300"
                    >
                      Abonado préstamos: ${{ formatMoney(grupo.cuotasPrestamosAbonado) }}
                    </span>
                    <span 
                      v-if="grupo.cuotasPrestamosPendientes > 0"
                      class="text-sm font-semibold text-blue-600 oscuro:text-blue-300"
                    >
                      Pendiente préstamos: ${{ formatMoney(grupo.cuotasPrestamosPendientes) }}
                    </span>
                    <span 
                      class="text-sm font-bold"
                      :class="grupo.totalAPagar > 0 ? 'text-red-700 oscuro:text-red-300' : 'text-texto-suave'"
                    >
                      Total a Pagar: ${{ formatMoney(grupo.totalAPagar) }}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!--
              Header del grupo (Socio) — ESCRITORIO.
              Los mismos datos, reordenados por importancia: el estado pegado al
              avatar, el total a pagar como cifra grande a la derecha, y el resto
              en una línea de apoyo. Antes eran ocho textos del mismo tamaño en
              una fila con salto, y sobraba espacio en blanco sin que ninguno
              destacara.
            -->
            <div class="hidden sm:block bg-gradient-to-r from-natillera-500/10 via-emerald-500/10 to-teal-500/10 border-b border-borde/60 px-5 py-4">
              <div class="flex items-center gap-4">
                <!-- Avatar + estado: juntos, porque se leen juntos -->
                <div class="flex shrink-0 flex-col items-center gap-1.5">
                  <img
                    :src="getAvatarUrl(grupo.socio?.nombre || grupo.socioId, grupo.socio?.avatar_seed, grupo.socio?.avatar_style)"
                    :alt="grupo.socio?.nombre"
                    class="h-14 w-14 rounded-xl border-2 border-natillera-300 oscuro:border-natillera-500/30 shadow-md object-cover"
                  />
                  <span
                    class="inline-flex items-center gap-1 rounded-full px-2 py-[3px] text-[10px] font-semibold leading-none ring-1 ring-inset"
                    :class="[
                      grupo.estado === 'pagada' ? 'bg-emerald-50/80 oscuro:bg-emerald-500/15 text-emerald-700 oscuro:text-emerald-300 ring-emerald-200/70 oscuro:ring-emerald-500/30' :
                      grupo.estado === 'mora' ? 'bg-rose-50/80 oscuro:bg-rose-500/15 text-rose-700 oscuro:text-rose-300 ring-rose-200/70 oscuro:ring-rose-500/30' :
                      grupo.estado === 'parcial' ? 'bg-violet-50/80 oscuro:bg-violet-500/15 text-violet-800 oscuro:text-violet-300 ring-violet-200/70 oscuro:ring-violet-500/30' :
                      grupo.estado === 'programada' ? 'bg-slate-50 oscuro:bg-superficie-suave text-slate-500 oscuro:text-texto-suave ring-slate-200 oscuro:ring-borde' :
                      'bg-orange-50/80 oscuro:bg-orange-500/15 text-orange-800 oscuro:text-orange-300 ring-orange-200/70 oscuro:ring-orange-500/30'
                    ]"
                  >
                    <span
                      class="h-1.5 w-1.5 rounded-full"
                      :class="[
                        grupo.estado === 'pagada' ? 'bg-emerald-500' :
                        grupo.estado === 'mora' ? 'bg-rose-500' :
                        grupo.estado === 'parcial' ? 'bg-violet-500' :
                        grupo.estado === 'programada' ? 'bg-slate-400' : 'bg-orange-500'
                      ]"
                    />
                    {{ grupo.estado === 'pagada' ? 'Pagada' :
                       grupo.estado === 'mora' ? 'Mora' :
                       grupo.estado === 'parcial' ? 'Parcial' :
                       grupo.estado === 'programada' ? 'Programada' : 'Pendiente' }}
                  </span>
                </div>

                <!-- Nombre y resumen -->
                <div class="min-w-0 flex-1">
                  <h3 class="truncate font-display text-xl font-bold leading-tight text-texto">
                    {{ grupo.socio?.nombre || 'Socio' }}
                  </h3>
                  <p class="mt-1 truncate text-sm text-texto-secundario">
                    {{ grupo.cuotas.length }} cuota{{ grupo.cuotas.length !== 1 ? 's' : '' }}
                    <span class="mx-1.5 text-gray-300 oscuro:text-texto-tenue">·</span>
                    Pagado <span class="font-semibold text-green-600 oscuro:text-green-300">${{ formatMoney(grupo.pagado) }}</span>
                    <template v-if="grupo.pendiente > 0">
                      <span class="mx-1.5 text-gray-300 oscuro:text-texto-tenue">·</span>
                      Cuotas <span class="font-semibold text-red-600 oscuro:text-red-300">${{ formatMoney(grupo.pendiente) }}</span>
                    </template>
                  </p>
                  <!-- Conceptos extra: solo aparecen si existen, para no llenar de ceros -->
                  <p
                    v-if="grupo.actividadesPendientes > 0 || grupo.cuotasPrestamosPendientes > 0 || grupo.cuotasPrestamosAbonado > 0"
                    class="mt-0.5 truncate text-xs text-texto-suave"
                  >
                    <span v-if="grupo.actividadesPendientes > 0" class="text-purple-600 oscuro:text-purple-300">
                      {{ getTextoActividadesGrupo(grupo) }}: ${{ formatMoney(grupo.actividadesPendientes) }}
                    </span>
                    <span v-if="grupo.cuotasPrestamosPendientes > 0" class="ml-2 text-blue-600 oscuro:text-blue-300">
                      Préstamos: ${{ formatMoney(grupo.cuotasPrestamosPendientes) }}
                    </span>
                    <span v-if="grupo.cuotasPrestamosAbonado > 0" class="ml-2 text-sky-700 oscuro:text-sky-300">
                      Abonado: ${{ formatMoney(grupo.cuotasPrestamosAbonado) }}
                    </span>
                  </p>
                </div>

                <!-- La cifra que importa: lo que este socio debe hoy -->
                <div class="shrink-0 text-right">
                  <p class="text-[11px] font-semibold uppercase tracking-wide text-texto-suave">
                    {{ grupo.totalAPagar > 0 ? 'Total a pagar' : 'Al día' }}
                  </p>
                  <p
                    class="font-display text-3xl font-bold leading-none"
                    :class="grupo.totalAPagar > 0 ? 'text-red-700 oscuro:text-red-300' : 'text-green-600 oscuro:text-green-300'"
                  >
                    ${{ formatMoney(grupo.totalAPagar) }}
                  </p>
                  <p class="mt-1 text-xs text-texto-suave">
                    de ${{ formatMoney(grupo.total) }}
                  </p>
                </div>
              </div>
            </div>

            <!-- Lista de cuotas del socio -->
            <div class="p-4 sm:p-5 space-y-3">
              <div 
                v-for="cuota in grupo.cuotas" 
                :key="cuota.id"
                @click="abrirModalDetalleCuota(cuota)"
                class="relative overflow-hidden rounded-2xl p-4 border cursor-pointer transition-all duration-200"
                :class="[
                  (cuota.estadoReal || cuota.estado) === 'pagada' ? 'bg-green-50/95 oscuro:bg-green-500/15 border-2 border-green-300/85 oscuro:border-green-500/30 shadow-md shadow-green-200/35' : 
                  (cuota.estadoReal || cuota.estado) === 'mora' ? 'bg-rose-50/95 oscuro:bg-rose-500/15 border-2 border-red-300/75 oscuro:border-red-500/30 shadow-md shadow-red-200/30' : 
                  (cuota.estadoReal || cuota.estado) === 'programada' ? 'bg-slate-50 oscuro:bg-superficie-suave border-2 border-slate-200/90 oscuro:border-borde/90 shadow-md shadow-slate-200/25' : 
                  tienePagoParcialCuota(cuota) ? 'bg-violet-50/95 oscuro:bg-violet-500/15 border-2 border-violet-300/80 oscuro:border-violet-500/30 shadow-md shadow-violet-200/30' :
                  'bg-amber-50/90 oscuro:bg-amber-500/15 border-2 border-amber-200/85 oscuro:border-amber-500/30 shadow-md shadow-amber-200/25'
                ]"
              >
                <!-- Etiqueta PAGO PARCIAL (solo cuando hay abono pero no está totalmente pagado) -->
                <div 
                  v-if="tienePagoParcialCuota(cuota)"
                  class="absolute top-0 right-0 bg-violet-500 text-white text-[10px] font-bold px-2.5 py-1 rounded-bl-lg rounded-tr-2xl z-20"
                >
                  ▲ PAGO PARCIAL
                </div>
                
                <!-- Indicador de ajuste de valor -->
                <div 
                  v-if="tieneAjuste(cuota)"
                  class="absolute top-0 left-0 bg-gradient-to-br from-blue-500 to-indigo-600 text-white text-[10px] font-bold px-2 py-1 rounded-br-lg rounded-tl-xl shadow-md z-20 flex items-center gap-1"
                  :title="getTextoAjuste(cuota)"
                >
                  <InformationCircleIcon class="w-3 h-3" />
                  <span>AJUSTE</span>
                </div>
                
                <div class="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
                  <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-3 flex-wrap">
                      <div class="flex items-center gap-2">
                        <span class="text-2xl">{{ getMesEmoji(cuota.mes) }}</span>
                        <div>
                          <p class="font-bold text-texto text-sm sm:text-base">
                            {{ getMesLabel(cuota.mes) }} {{ cuota.anio }}
                          </p>
                          <p class="text-xs text-texto-suave flex items-center gap-1 mt-0.5">
                            <CalendarDaysIcon class="w-3 h-3" />
                            Vence: {{ formatDate(cuota.fecha_vencimiento || cuota.fecha_limite) }}
                          </p>
                        </div>
                      </div>
                      <!-- Badge de quincena -->
                      <span 
                        v-if="cuota.quincena === 1 || cuota.quincena === 2"
                        class="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-violet-100 oscuro:bg-violet-500/15 text-violet-700 oscuro:text-violet-300 text-xs font-semibold rounded-md"
                      >
                        {{ cuota.quincena === 1 ? '1er' : '2da' }} Quincena
                      </span>
                      <span 
                        :class="[
                          'px-2.5 py-1 rounded-lg text-xs font-bold',
                          (cuota.estadoReal || cuota.estado) === 'pagada' ? 'bg-green-100 oscuro:bg-green-500/15 text-green-700 oscuro:text-green-300' :
                          (cuota.estadoReal || cuota.estado) === 'mora' ? 'bg-red-100 oscuro:bg-red-500/15 text-red-700 oscuro:text-red-300' :
                          (cuota.estadoReal || cuota.estado) === 'programada' ? 'bg-superficie-hundida text-texto-medio' :
                          tienePagoParcialCuota(cuota) ? 'bg-violet-100 oscuro:bg-violet-500/15 text-violet-800 oscuro:text-violet-300' :
                          'bg-orange-100 oscuro:bg-orange-500/15 text-orange-700 oscuro:text-orange-300'
                        ]"
                      >
                        {{ (cuota.estadoReal || cuota.estado) === 'pagada' ? 'Pagada' :
                            (cuota.estadoReal || cuota.estado) === 'mora' ? 'En Mora' :
                            (cuota.estadoReal || cuota.estado) === 'programada' ? 'Programada' :
                            tienePagoParcialCuota(cuota) ? 'Pago Parcial' :
                            'Pendiente' }}
                      </span>
                      <!-- No calcular multa (solo raigo.16@gmail.com) -->
                      <label
                        v-if="esUsuarioAdmin"
                        class="flex items-center gap-1.5 ml-2 text-xs text-amber-700 oscuro:text-amber-300 cursor-pointer"
                        @click.stop
                      >
                        <input
                          type="checkbox"
                          :checked="!!cuota.no_calcular_multa"
                          @change="toggleNoCalcularMultaCuota(cuota)"
                          class="rounded border-amber-300 oscuro:border-amber-500/30 text-amber-600 oscuro:text-amber-300 focus:ring-amber-500"
                        />
                        <span>No calcular multa</span>
                      </label>
                    </div>
                  </div>
                  <div class="flex items-center gap-3 w-full sm:w-auto">
                    <div class="text-right flex-1 sm:flex-none">
                      <!-- Información de pago parcial (total pagado > 0 pero < total a pagar) -->
                      <template v-if="tienePagoParcialCuota(cuota)">
                        <p class="text-xs text-texto-suave mb-0.5">Valor Pendiente</p>
                        <p class="font-bold text-base sm:text-lg text-orange-600 oscuro:text-orange-300">
                          ${{ formatMoney(getTotalAPagarConActividadesSocio(cuota)) }}
                        </p>
                        <p class="text-xs font-medium text-green-600 oscuro:text-green-300 mt-1">
                          Pagado: ${{ formatMoney(getTotalPagadoConActividadesSocio(cuota)) }}
                        </p>
                        <!-- Desglose de lo pagado -->
                        <div class="mt-1 pt-1 border-t border-green-200/50 oscuro:border-green-500/30">
                          <p
                            v-if="(cuota.valor_pagado || 0) > 0"
                            class="text-xs font-semibold text-green-600 oscuro:text-green-300"
                          >
                            <span class="inline-block w-2 h-2 bg-green-500 rounded-sm rotate-45 mr-1.5"></span>Cuota ${{ formatMoney(cuota.valor_pagado || 0) }}
                          </p>
                          <p
                            v-if="(cuota.valor_pagado_sancion || 0) > 0"
                            class="text-xs font-semibold text-green-600 oscuro:text-green-300 mt-0.5"
                          >
                            <span class="inline-block w-2 h-2 bg-green-500 rounded-full mr-1.5"></span>Multa ${{ formatMoney(cuota.valor_pagado_sancion || 0) }}
                          </p>
                          <p
                            v-if="getActividadesInfoSocio(cuota).pagadas > 0"
                            class="text-xs font-semibold text-emerald-600 oscuro:text-emerald-300 mt-0.5"
                          >
                            <span class="inline-block w-2 h-2 bg-teal-500 rounded-sm mr-1.5"></span>{{ getTextoActividadesSocio(cuota) }} ${{ formatMoney(getActividadesInfoSocio(cuota).pagadas) }}
                          </p>
                          <p
                            v-if="getTotalAbonadoPrestamosCuotaSocioSync(cuota) > 0"
                            class="text-xs font-semibold text-blue-600 oscuro:text-blue-300 mt-0.5"
                          >
                            <span class="inline-block w-2 h-2 bg-blue-500 rounded-full mr-1.5"></span>Abonado préstamos ${{ formatMoney(getTotalAbonadoPrestamosCuotaSocioSync(cuota)) }}
                          </p>
                        </div>
                      </template>
                      <template v-else>
                        <!-- Cuota pagada: mostrar total pagado y desglose (cuota + multa + actividades) -->
                        <template v-if="(cuota.estadoReal || cuota.estado) === 'pagada'">
                          <p class="text-xs text-texto-suave mb-0.5">Total pagado</p>
                          <p class="font-bold text-base sm:text-lg text-green-600 oscuro:text-green-300">
                            ${{ formatMoney(getTotalPagadoConActividadesSocio(cuota)) }}
                          </p>
                          <p class="text-xs font-semibold mt-0.5 text-green-600 oscuro:text-green-300">
                            <span class="inline-block w-2 h-2 bg-green-500 rounded-sm rotate-45 mr-1.5"></span>Cuota ${{ formatMoney(cuota.valor_cuota) }}
                          </p>
                          <p 
                            v-if="(cuota.valor_pagado_sancion || 0) > 0"
                            class="text-xs font-semibold mt-0.5 text-green-600 oscuro:text-green-300"
                          >
                            <span class="inline-block w-2 h-2 bg-green-500 rounded-full mr-1.5"></span>Multa ${{ formatMoney(cuota.valor_pagado_sancion || 0) }}
                          </p>
                          <p 
                            v-if="getActividadesInfoSocio(cuota).pagadas > 0"
                            class="text-xs font-semibold mt-0.5 text-emerald-600 oscuro:text-emerald-300"
                          >
                            <span class="inline-block w-2 h-2 bg-teal-500 rounded-sm mr-1.5"></span>{{ getTextoActividadesSocio(cuota) }} ${{ formatMoney(getActividadesInfoSocio(cuota).pagadas) }}
                          </p>
                          <p 
                            v-if="(getTotalAbonadoPrestamosCuotaSocioSync(cuota) || getTotalCuotasPrestamosPagadasSocioSync(cuota)) > 0"
                            class="text-xs font-semibold mt-0.5 text-blue-600 oscuro:text-blue-300"
                          >
                            <span class="inline-block w-2 h-2 bg-blue-500 rounded-full mr-1.5"></span>Abonado préstamos ${{ formatMoney(getTotalAbonadoPrestamosCuotaSocioSync(cuota) || getTotalCuotasPrestamosPagadasSocioSync(cuota)) }}
                          </p>
                        </template>
                        <!-- Cuota pendiente o mora: total a pagar y desglose -->
                        <template v-else>
                          <p 
                            v-if="getActividadesPendientesSocio(cuota) > 0 || getTotalCuotasPrestamosPendientesSocioSync(cuota) > 0 || getSancionCuota(cuota) > 0"
                            class="text-xs text-texto-suave mb-0.5"
                          >
                            Total a Pagar
                          </p>
                          <p class="font-bold text-base sm:text-lg"
                            :class="(cuota.estadoReal || cuota.estado) === 'mora' ? 'text-red-600 oscuro:text-red-300' : 
                                    getActividadesPendientesSocio(cuota) > 0 || getTotalCuotasPrestamosPendientesSocioSync(cuota) > 0 ? 'text-orange-600 oscuro:text-orange-300' : 'text-texto'"
                          >
                            ${{ formatMoney(getTotalAPagarConActividadesSocio(cuota)) }}
                          </p>
                          <p 
                            v-if="getSancionCuota(cuota) > 0 || getActividadesPendientesSocio(cuota) > 0"
                            class="text-xs font-semibold mt-0.5 text-texto-medio"
                          >
                            <span class="inline-block w-2 h-2 bg-gray-600 rounded-sm rotate-45 mr-1.5"></span>Cuota ${{ formatMoney(cuota.valor_cuota) }}
                          </p>
                          <p 
                            v-if="getSancionCuota(cuota) > 0" 
                            class="text-xs font-semibold mt-0.5 text-red-600 oscuro:text-red-300"
                          >
                            <span class="inline-block w-2 h-2 bg-red-600 rounded-full mr-1.5"></span>Sanción pendiente ${{ formatMoney(getSancionCuota(cuota)) }}
                          </p>
                          <p 
                            v-if="getActividadesPendientesSocio(cuota) > 0" 
                            class="text-xs font-semibold mt-0.5 text-purple-600 oscuro:text-purple-300"
                          >
                            <span class="inline-block w-2 h-2 bg-purple-600 rounded-sm mr-1.5"></span>{{ getTextoActividadesSocio(cuota) }} ${{ formatMoney(getActividadesPendientesSocio(cuota)) }}
                          </p>
                          <p 
                            v-if="getTotalCuotasPrestamosPendientesSocioSync(cuota) > 0" 
                            class="text-xs font-semibold mt-0.5 text-blue-600 oscuro:text-blue-300"
                          >
                            <span class="inline-block w-2 h-2 bg-blue-500 rounded-full mr-1.5"></span>Pendiente préstamos ${{ formatMoney(getTotalCuotasPrestamosPendientesSocioSync(cuota)) }}
                          </p>
                          <p 
                            v-if="getTotalAbonadoPrestamosCuotaSocioSync(cuota) > 0"
                            class="text-xs font-semibold mt-0.5 text-blue-700 oscuro:text-blue-300"
                          >
                            <span class="inline-block w-2 h-2 bg-sky-500 rounded-full mr-1.5"></span>Abonado préstamos ${{ formatMoney(getTotalAbonadoPrestamosCuotaSocioSync(cuota)) }}
                          </p>
                          <p 
                            class="text-xs mt-1"
                            :class="getTotalPagadoConActividadesSocio(cuota) > 0 ? 'text-green-600 oscuro:text-green-300 font-medium' : 'text-texto-suave'"
                          >
                            Pagado: ${{ formatMoney(getTotalPagadoConActividadesSocio(cuota)) }}
                          </p>
                        </template>
                      </template>
                    </div>
                    
                    <!-- Botones desktop pago parcial: Pagar ancho completo, Editar y Reenviar mitad cada uno -->
                    <template v-if="tienePagoParcialCuota(cuota)">
                      <div class="hidden sm:flex flex-col gap-2 w-full min-w-0" @click.stop>
                        <button 
                          v-if="!esVisor"
                          @click="abrirModalPago(cuota)"
                          class="w-full px-4 py-3 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2"
                        >
                          <CurrencyDollarIcon class="w-5 h-5" />
                          <span>$ Pagar</span>
                        </button>
                        <div class="flex gap-2 w-full">
                          <button 
                            v-if="!esVisor"
                            @click="abrirModalEditar(cuota)"
                            class="flex-1 min-w-0 px-3 py-3 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-1.5"
                            title="Editar pago"
                          >
                            <CheckIcon class="w-4 h-4" />
                            <span class="hidden lg:inline">Editar</span>
                          </button>
                          <button 
                            @click="reenviarComprobante(cuota)"
                            class="flex-1 min-w-0 px-3 py-3 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-1.5"
                            title="Reenviar comprobante"
                          >
                            <ArrowPathIcon class="w-4 h-4" />
                            <span class="hidden lg:inline">Reenviar</span>
                          </button>
                          <!-- Eliminar un pago registrado (solo admin) -->
                          <button
                            v-if="puedeEliminarPago(cuota)"
                            type="button"
                            @click.stop="abrirModalEliminarPago(cuota)"
                            class="flex-shrink-0 min-h-[44px] min-w-[44px] px-3 bg-red-50 oscuro:bg-red-500/15 hover:bg-red-100 oscuro:hover:bg-red-500/15 active:bg-red-200 oscuro:active:bg-red-500/25 text-red-700 oscuro:text-red-300 border border-red-200 oscuro:border-red-500/30 font-semibold rounded-xl flex items-center justify-center"
                            style="touch-action: manipulation;"
                            title="Eliminar un pago registrado"
                            aria-label="Eliminar un pago registrado"
                          >
                            <TrashIcon class="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </template>
                    
                    <!-- Otras cuotas desktop -->
                    <template v-else>
                      <div class="flex items-center justify-end gap-2 sm:flex-shrink-0" @click.stop>
                        <button 
                          v-if="!esVisor && (cuota.estadoReal || cuota.estado) !== 'pagada'"
                          @click="abrirModalPago(cuota)"
                          class="hidden sm:flex px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm whitespace-nowrap items-center gap-2"
                        >
                          <CurrencyDollarIcon class="w-4 h-4" />
                          <span>$ Pagar</span>
                        </button>
                        <template v-if="(cuota.estadoReal || cuota.estado) === 'pagada'">
                        <button 
                            v-if="!esVisor"
                            @click="abrirModalEditar(cuota)"
                            class="hidden sm:flex px-4 py-2.5 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-xl text-sm items-center gap-2"
                            title="Editar pago"
                          >
                            <PencilIcon class="w-4 h-4" />
                            <span>Editar</span>
                          </button>
                          <button 
                          @click="reenviarComprobante(cuota)"
                          class="hidden sm:flex px-4 py-2.5 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-xl text-sm items-center gap-2"
                          title="Reenviar comprobante"
                        >
                          <ArrowPathIcon class="w-4 h-4" />
                          <span>Reenviar</span>
                        </button>
                        <!-- Eliminar un pago registrado (solo admin) -->
                        <button
                          v-if="puedeEliminarPago(cuota)"
                          type="button"
                          @click.stop="abrirModalEliminarPago(cuota)"
                          class="hidden sm:flex min-h-[44px] min-w-[44px] px-3 bg-red-50 oscuro:bg-red-500/15 hover:bg-red-100 oscuro:hover:bg-red-500/15 active:bg-red-200 oscuro:active:bg-red-500/25 text-red-700 oscuro:text-red-300 border border-red-200 oscuro:border-red-500/30 font-semibold rounded-xl flex items-center justify-center"
                          style="touch-action: manipulation;"
                          title="Eliminar un pago registrado"
                          aria-label="Eliminar un pago registrado"
                        >
                          <TrashIcon class="w-4 h-4" />
                        </button>
                        </template>
                      </div>
                    </template>
                  </div>
                </div>
                
                <!-- Botones móvil flat -->
                <div class="sm:hidden flex flex-col gap-2 mt-3" @click.stop>
                  <template v-if="tienePagoParcialCuota(cuota)">
                    <button 
                      v-if="!esVisor"
                      @click="abrirModalPago(cuota)"
                      class="w-full px-6 py-3.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2"
                    >
                      <CurrencyDollarIcon class="w-5 h-5" />
                      <span>$ Pagar</span>
                    </button>
                    <div v-if="!esVisor" class="flex gap-2">
                      <button 
                        @click="abrirModalEditar(cuota)"
                        class="flex-1 px-4 py-3 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2"
                      >
                        <CheckIcon class="w-4 h-4" />
                        <span>Editar</span>
                      </button>
                      <button 
                        @click="reenviarComprobante(cuota)"
                        class="flex-1 px-4 py-3 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2"
                      >
                        <ArrowPathIcon class="w-4 h-4" />
                        <span>Reenviar</span>
                      </button>
                      <!-- Eliminar un pago registrado (solo admin) -->
                      <button
                        v-if="puedeEliminarPago(cuota)"
                        type="button"
                        @click.stop="abrirModalEliminarPago(cuota)"
                        class="flex-shrink-0 min-h-[44px] min-w-[44px] px-3 bg-red-50 oscuro:bg-red-500/15 hover:bg-red-100 oscuro:hover:bg-red-500/15 active:bg-red-200 oscuro:active:bg-red-500/25 text-red-700 oscuro:text-red-300 border border-red-200 oscuro:border-red-500/30 font-semibold rounded-xl flex items-center justify-center"
                        style="touch-action: manipulation;"
                        title="Eliminar un pago registrado"
                        aria-label="Eliminar un pago registrado"
                      >
                        <TrashIcon class="w-4 h-4" />
                      </button>
                    </div>
                  </template>
                  <button 
                    v-else-if="!esVisor && (cuota.estadoReal || cuota.estado) !== 'pagada'"
                    @click="abrirModalPago(cuota)"
                    class="w-full px-6 py-3.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2"
                  >
                    <CurrencyDollarIcon class="w-5 h-5" />
                    <span>$ Pagar</span>
                  </button>
                  <template v-else-if="(cuota.estadoReal || cuota.estado) === 'pagada'">
                  <button 
                      v-if="!esVisor"
                      @click="abrirModalEditar(cuota)"
                      class="w-full px-6 py-3.5 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2"
                    >
                      <PencilIcon class="w-5 h-5" />
                      <span>Editar</span>
                    </button>
                    <button 
                    @click="reenviarComprobante(cuota)"
                    class="w-full px-6 py-3.5 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2"
                  >
                    <ArrowPathIcon class="w-5 h-5" />
                    <span>Reenviar Comprobante</span>
                  </button>
                  <!-- Eliminar un pago registrado (solo admin) -->
                  <button
                    v-if="puedeEliminarPago(cuota)"
                    type="button"
                    @click.stop="abrirModalEliminarPago(cuota)"
                    class="w-full min-h-[44px] px-6 py-3.5 bg-red-50 oscuro:bg-red-500/15 hover:bg-red-100 oscuro:hover:bg-red-500/15 active:bg-red-200 oscuro:active:bg-red-500/25 text-red-700 oscuro:text-red-300 border border-red-200 oscuro:border-red-500/30 font-semibold rounded-xl text-sm flex items-center justify-center gap-2"
                    style="touch-action: manipulation;"
                  >
                    <TrashIcon class="w-5 h-5" />
                    <span>Eliminar pago</span>
                  </button>
                  </template>
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>

      <!-- Vista Tarjetas: UNA TARJETA POR SOCIO con lo que debe en total y, por periodo,
           cada concepto (ahorro, multa, actividades, préstamo) pagado o pendiente. El
           detalle de cada pago y las acciones viven en la modal del socio. -->
      <template v-else-if="!vistaExcel && !vistaAgrupada && !vistaLista">
        <div class="space-y-2">
          <div
            v-for="(grupo, indiceGrupo) in cuotasAgrupadasPorSocio"
            :key="grupo.socioId"
            :data-guia="indiceGrupo === 0 ? 'cuotas-socio' : undefined"
            :data-guia-tarjeta-socio="grupo.socioId"
            :id="grupo.cuotas.some(c => esPrimerFlujoSocioCuota(c)) ? 'tour-primer-flujo-socio-cuota-card' : undefined"
            @click="abrirModalCuotasSocio(grupo)"
            class="cursor-pointer rounded-xl border border-borde border-l-[5px] bg-superficie-tarjeta p-3 active:bg-superficie-suave"
            :class="ACENTO_CUOTA[estadoTarjetaSocio(grupo)].franja"
            style="touch-action: manipulation;"
          >
            <!--
              Arriba, «¿cuánto debe?» en grande a la derecha y, bajo el nombre, cuánto lleva
              pagado del mes. Debajo, un bloque por periodo (1ª y 2ª quincena lado a lado, o
              la cuota mensual) con cada concepto en su renglón: así se ve a qué quincena
              pertenece cada multa, actividad o cuota de préstamo, y qué está pagado (✓ y
              cifra verde) y qué falta (punto y cifra en negrita). Antes todo lo que no era
              ahorro iba junto en una línea «Más…» y lo pagado desaparecía si el socio debía algo.
            -->
            <div class="flex items-center gap-3">
              <img
                :src="getAvatarUrl(grupo.socio?.nombre || grupo.socioId, grupo.socio?.avatar_seed, grupo.socio?.avatar_style)"
                :alt="grupo.socio?.nombre"
                class="h-10 w-10 flex-shrink-0 rounded-full border border-white oscuro:border-superficie-tarjeta object-cover shadow-sm"
              />
              <div class="min-w-0 flex-1">
                <div class="flex min-w-0 items-center gap-1.5">
                  <h3 class="truncate text-sm font-semibold leading-tight text-texto-fuerte">
                    {{ grupo.socio?.nombre || 'Socio' }}
                  </h3>
                  <span
                    v-if="estadoTarjetaSocio(grupo) === 'mora'"
                    class="inline-flex flex-shrink-0 items-center rounded-full bg-peligro-suave px-1.5 py-[3px] text-[10px] font-bold leading-none text-red-700 oscuro:text-red-300 ring-1 ring-inset ring-peligro-borde"
                  >
                    En mora
                  </span>
                </div>
                <p class="mt-0.5 truncate text-xs leading-tight text-texto-suave tabular-nums">
                  <template v-if="grupo.totalAPagar > 0">
                    Pagó ${{ formatMoney(grupo.pagado) }} de ${{ formatMoney(grupo.montoTotal) }}
                  </template>
                  <template v-else>Todo el mes pagado</template>
                </p>
              </div>
              <div class="flex-shrink-0 text-right">
                <p
                  class="text-[10.5px] font-bold uppercase leading-none tracking-wide"
                  :class="grupo.totalAPagar > 0 ? 'text-texto-suave' : 'text-exito'"
                >
                  <!-- Si todo lo que falta es programado aún no lo debe: «Por pagar», no «Debe» -->
                  {{ grupo.totalAPagar <= 0 ? 'Al día' : estadoTarjetaSocio(grupo) === 'programada' ? 'Por pagar' : 'Debe' }}
                </p>
                <p
                  class="mt-1 text-[17px] font-extrabold leading-none tabular-nums"
                  :class="grupo.totalAPagar > 0 ? (estadoTarjetaSocio(grupo) === 'mora' ? 'text-red-700 oscuro:text-red-300' : 'text-texto-fuerte') : 'text-exito'"
                >
                  ${{ formatMoney(grupo.totalAPagar > 0 ? grupo.totalAPagar : grupo.montoTotal) }}
                </p>
              </div>
            </div>

            <div
              class="mt-2.5 grid gap-2"
              :class="grupo.periodos.length > 1 ? 'grid-cols-2' : 'grid-cols-1'"
            >
              <!-- Un periodo por cobrar es un botón que abre directo el pago de esa cuota (misma
                   regla que «Pagar» en la modal del socio, que también deja adelantar una
                   programada). Uno pagado, o para el visor, no captura el toque: sube a la
                   tarjeta y abre la modal del socio. -->
              <component
                :is="p.pagable && !esVisor ? 'button' : 'section'"
                v-for="p in grupo.periodos"
                :key="p.id"
                :type="p.pagable && !esVisor ? 'button' : undefined"
                class="flex min-w-0 flex-col rounded-lg border px-2.5 py-2 text-left"
                :class="[
                  ESTILO_PERIODO_TARJETA[p.estado].bloque,
                  p.pagable && !esVisor ? 'cursor-pointer active:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-tinta' : ''
                ]"
                :style="p.pagable && !esVisor ? 'touch-action: manipulation;' : undefined"
                :aria-label="p.pagable && !esVisor
                  ? `Pagar ${p.etiqueta}, ${ETIQUETA_ESTADO_PERIODO[p.estado].toLowerCase()}: ${textoPiePeriodo(p).toLowerCase()} $${formatMoney(p.debe)}`
                  : `${p.etiqueta}, ${ETIQUETA_ESTADO_PERIODO[p.estado].toLowerCase()}${p.debe > 0 ? `: ${textoPiePeriodo(p).toLowerCase()} $${formatMoney(p.debe)}` : ''}`"
                @click="alTocarPeriodoTarjeta(p, $event)"
              >
                <!-- Periodo y badge de estado en una fila; si en un teléfono angosto no caben
                     juntos, el badge baja a la línea siguiente en vez de cortarse -->
                <div class="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1">
                  <p class="min-w-0 truncate text-[11px] font-bold uppercase leading-tight tracking-wide text-texto-medio">
                    {{ p.etiqueta }}
                  </p>
                  <span
                    class="inline-flex flex-shrink-0 items-center rounded-full px-1.5 py-[3px] text-[10px] font-bold leading-none"
                    :class="ESTILO_PERIODO_TARJETA[p.estado].badge"
                  >
                    {{ ETIQUETA_ESTADO_PERIODO[p.estado] }}
                  </span>
                </div>
                <ul class="mt-1.5 flex-1 space-y-1 text-xs leading-tight">
                  <li v-for="c in p.conceptos" :key="c.clave">
                    <div class="flex items-center justify-between gap-1.5">
                      <span class="flex min-w-0 items-center gap-1 text-texto-medio">
                        <CheckIcon
                          v-if="c.pendiente <= 0"
                          class="h-3 w-3 flex-shrink-0 text-exito"
                          stroke-width="3"
                          role="img"
                          aria-label="Pagado"
                        />
                        <span
                          v-else
                          class="mx-[3px] h-1.5 w-1.5 flex-shrink-0 rounded-full"
                          :class="ESTILO_PERIODO_TARJETA[p.estado].punto"
                          role="img"
                          aria-label="Falta"
                        />
                        <span class="truncate">{{ c.etiqueta }}</span>
                      </span>
                      <span
                        class="flex-shrink-0 tabular-nums"
                        :class="c.pendiente > 0 ? 'font-extrabold text-texto-fuerte' : 'font-semibold text-exito'"
                      >
                        ${{ formatMoney(c.pendiente > 0 ? c.pendiente : c.pagado) }}
                      </span>
                    </div>
                    <!-- Abono parcial: sin esta línea, «$30.000» no dice que ya pagó una parte -->
                    <p
                      v-if="c.pendiente > 0 && c.pagado > 0"
                      class="ml-[17px] mt-px text-[11px] leading-tight text-texto-suave tabular-nums"
                    >
                      Abonó ${{ formatMoney(c.pagado) }} de ${{ formatMoney(c.pagado + c.pendiente) }}
                    </p>
                  </li>
                </ul>
                <p
                  class="mt-1.5 flex items-center justify-between gap-1.5 border-t pt-1.5 text-xs font-extrabold leading-tight"
                  :class="ESTILO_PERIODO_TARJETA[p.estado].pie"
                >
                  <template v-if="p.debe > 0">
                    <span class="truncate">{{ textoPiePeriodo(p) }}</span>
                    <span class="inline-flex flex-shrink-0 items-center gap-0.5 tabular-nums">
                      ${{ formatMoney(p.debe) }}
                      <!-- Señal de que el bloque se toca para cobrar -->
                      <ChevronRightIcon v-if="p.pagable && !esVisor" class="h-3.5 w-3.5 flex-shrink-0" stroke-width="2.5" aria-hidden="true" />
                    </span>
                  </template>
                  <template v-else>
                    <span class="inline-flex items-center gap-1">
                      <CheckCircleIcon class="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
                      Pagó
                    </span>
                    <span class="flex-shrink-0 tabular-nums">${{ formatMoney(p.pagado) }}</span>
                  </template>
                </p>
              </component>
            </div>
          </div>
        </div>
      </template>

      <!-- Vista Lista: móvil = lista expandible (barra estado + badges estado/fpago + total); desktop = tabla -->
      <template v-else-if="vistaLista && !vistaExcel && !vistaAgrupada">
        <!-- Móvil: lista expandible al pie de la letra (SOCIO/ESTADO | TOTAL, barra de color, badges, chevron, expandir detalles) -->
        <div class="md:hidden rounded-xl border border-borde bg-superficie-tarjeta overflow-hidden">
          <div class="flex justify-between items-center px-4 py-2.5 border-b border-borde bg-superficie-suave">
            <span class="text-xs font-medium text-texto-tenue uppercase tracking-wide">Socio / Estado</span>
            <span class="text-xs font-medium text-texto-tenue uppercase tracking-wide">Total</span>
          </div>
          <div class="divide-y divide-borde">
            <div
              v-for="cuota in cuotasFiltradas"
              :key="cuota.id"
              class="bg-superficie-tarjeta"
            >
              <div
                @click="toggleListaExpandida(cuota.id)"
                class="flex items-stretch cursor-pointer active:bg-superficie-suave transition-colors"
              >
                <!-- Barra vertical de estado: verde Pagado, naranja Pendiente, rojo Atrasado -->
                <div
                  :class="[
                    'w-1 flex-shrink-0 rounded-l',
                    (cuota.estadoReal || cuota.estado) === 'pagada' ? 'bg-green-500' :
                    (cuota.estadoReal || cuota.estado) === 'mora' ? 'bg-red-500' :
                    'bg-orange-500'
                  ]"
                />
                <div class="flex-1 min-w-0 flex items-center gap-2 py-3 px-3">
                  <div class="flex-1 min-w-0">
                    <p class="font-bold text-texto-fuerte truncate">
                      {{ cuota.socio_natillera?.socio?.nombre || 'Socio' }}
                    </p>
                    <div class="flex items-center gap-2 mt-1.5 flex-wrap">
                      <!-- Atrasos: va primero y en sólido porque es lo que impide cobrar
                           esta cuota; verlo aquí evita descubrirlo al intentar pagar. -->
                      <span
                        v-if="atrasosPorCuota.get(cuota.id)"
                        class="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold text-white shadow-sm ring-1 ring-red-700/20"
                        :title="`Debe ${atrasosPorCuota.get(cuota.id)} periodo(s) anterior(es). Hay que pagarlos antes que este.`"
                      >
                        <ExclamationTriangleIcon class="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                        {{ atrasosPorCuota.get(cuota.id) }} atrasada{{ atrasosPorCuota.get(cuota.id) === 1 ? '' : 's' }}
                      </span>
                      <!-- Badge Estado: fondo y borde bien visible -->
                      <span
                        :class="[
                          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border',
                          (cuota.estadoReal || cuota.estado) === 'pagada'
                            ? 'bg-green-100 oscuro:bg-green-500/15 text-green-800 oscuro:text-green-300 border-green-200 oscuro:border-green-500/30' :
                          (cuota.estadoReal || cuota.estado) === 'mora'
                            ? 'bg-red-100 oscuro:bg-red-500/15 text-red-800 oscuro:text-red-300 border-red-200 oscuro:border-red-500/30' :
                          (cuota.estadoReal || cuota.estado) === 'programada'
                            ? 'bg-superficie-hundida text-texto-medio border-borde' :
                          tienePagoParcialCuota(cuota)
                            ? 'bg-violet-100 oscuro:bg-violet-500/15 text-violet-800 oscuro:text-violet-300 border-violet-200 oscuro:border-violet-500/30' :
                          'bg-orange-100 oscuro:bg-orange-500/15 text-orange-800 oscuro:text-orange-300 border-orange-200 oscuro:border-orange-500/30'
                        ]"
                      >
                        <CheckCircleIcon v-if="(cuota.estadoReal || cuota.estado) === 'pagada'" class="w-3.5 h-3.5 flex-shrink-0" />
                        <ExclamationCircleIcon v-else-if="(cuota.estadoReal || cuota.estado) === 'mora'" class="w-3.5 h-3.5 flex-shrink-0" />
                        <CurrencyDollarIcon v-else-if="tienePagoParcialCuota(cuota)" class="w-3.5 h-3.5 flex-shrink-0 text-violet-600 oscuro:text-violet-300" title="Pago parcial" />
                        <ClockIcon v-else class="w-3.5 h-3.5 flex-shrink-0" />
                        {{ (cuota.estadoReal || cuota.estado) === 'pagada' ? 'Pagado' : (cuota.estadoReal || cuota.estado) === 'mora' ? 'Atrasado' : (cuota.estadoReal || cuota.estado) === 'programada' ? 'Programada' : tienePagoParcialCuota(cuota) ? 'Pago Parcial' : 'Pendiente' }}
                      </span>
                      <span class="text-gray-300 oscuro:text-texto-tenue">|</span>
                      <!-- Badge Forma de pago con icono -->
                      <span class="inline-flex items-center gap-1 text-xs text-texto-suave">
                        <BuildingOffice2Icon v-if="(cuota.estadoReal || cuota.estado) === 'pagada' && (cuota.tipo_pago || '').toLowerCase() === 'transferencia'" class="w-4 h-4 flex-shrink-0" />
                        <BanknotesIcon v-else-if="(cuota.estadoReal || cuota.estado) === 'pagada' && (cuota.tipo_pago || 'efectivo').toLowerCase() === 'efectivo'" class="w-4 h-4 flex-shrink-0" />
                        <CreditCardIcon v-else-if="(cuota.estadoReal || cuota.estado) === 'pagada' && (cuota.tipo_pago || '').toLowerCase() === 'tarjeta'" class="w-4 h-4 flex-shrink-0" />
                        <MinusIcon v-else class="w-4 h-4 flex-shrink-0" />
                        {{ (cuota.estadoReal || cuota.estado) === 'pagada' ? ((cuota.tipo_pago || 'efectivo').toLowerCase() === 'transferencia' ? 'Transf.' : (cuota.tipo_pago || '').toLowerCase() === 'tarjeta' ? 'Tarj.' : 'Efec.') : '---' }}
                      </span>
                    </div>
                  </div>
                </div>
                <div class="flex items-center gap-1 pr-3 py-3 flex-shrink-0">
                  <span class="font-bold text-texto-fuerte tabular-nums">
                    ${{ formatMoney((cuota.valor_pagado || 0) + (cuota.valor_pagado_sancion || 0) + (getActividadesInfoSocio(cuota).pagadas || 0) + (getTotalCuotasPrestamosPagadasSocioSync(cuota) || 0)) }}
                  </span>
                  <ChevronDownIcon
                    :class="['w-5 h-5 text-texto-tenue transition-transform', listaExpandidos.has(cuota.id) ? 'rotate-180' : '']"
                  />
                </div>
              </div>
              <!-- Contenido expandido: cuota, sanción, actividad, préstamo, descripción -->
              <div
                v-show="listaExpandidos.has(cuota.id)"
                class="border-t border-borde-suave bg-superficie-suave/80 px-4 pb-3 pt-2"
                @click.stop
              >
                <div class="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm text-texto-secundario">
                  <span>Cuota <span class="font-semibold text-texto">${{ formatMoney(cuota.valor_pagado || 0) }}</span></span>
                  <span>Sanción <span class="font-semibold text-texto">${{ formatMoney(cuota.valor_pagado_sancion || 0) }}</span></span>
                  <span>Actividad <span class="font-semibold text-texto">${{ formatMoney(getActividadesInfoSocio(cuota).pagadas || 0) }}</span></span>
                  <span>Préstamo <span class="font-semibold text-texto">${{ formatMoney(getTotalCuotasPrestamosPagadasSocioSync(cuota) || 0) }}</span></span>
                </div>
                <p class="mt-2 text-xs text-texto-suave">Descripción: {{ getDescripcionLista(cuota) }}</p>
                <button
                  type="button"
                  @click="abrirModalDetalleCuota(cuota)"
                  class="mt-2 text-xs font-semibold text-[#1e3a5f] oscuro:text-sky-300 hover:underline"
                >
                  Ver detalle completo
                </button>
              </div>
            </div>
          </div>
          <!-- Totales móvil -->
          <div class="flex justify-between items-center px-4 py-3 border-t-2 border-[#1e3a5f]/30 oscuro:border-sky-500/30 bg-[#1e3a5f]/10 font-bold text-texto text-sm">
            <span>TOTAL ({{ cuotasFiltradas.length }})</span>
            <span class="text-[#1e3a5f] oscuro:text-sky-300 tabular-nums">${{ formatMoney(totalesLista.totalTotal) }}</span>
          </div>
        </div>

        <!-- Desktop: tabla compacta -->
        <div class="hidden md:block rounded-xl border border-borde shadow-md overflow-hidden bg-superficie-tarjeta">
          <div class="overflow-x-auto">
            <table class="w-full min-w-[580px] border-collapse text-sm">
              <thead>
                <tr class="bg-[#1e3a5f] text-white">
                  <th class="sticky left-0 z-10 min-w-[100px] w-[100px] sm:min-w-0 sm:w-auto px-2 py-2.5 sm:px-3 sm:py-2.5 text-left text-xs font-bold bg-[#1e3a5f] shadow-[2px_0_6px_rgba(0,0,0,0.12)]">Socio</th>
                  <th class="px-2 py-2.5 sm:px-3 whitespace-nowrap text-xs font-bold">Cuota</th>
                  <th class="px-2 py-2.5 sm:px-3 whitespace-nowrap text-xs font-bold">Sanción</th>
                  <th class="px-2 py-2.5 sm:px-3 whitespace-nowrap text-xs font-bold">Actividad</th>
                  <th class="px-2 py-2.5 sm:px-3 whitespace-nowrap text-xs font-bold">Préstamo</th>
                  <th class="px-2 py-2.5 sm:px-3 whitespace-nowrap text-xs font-bold">Descripción</th>
                  <th class="px-2 py-2.5 sm:px-3 whitespace-nowrap text-xs font-bold">Fpago</th>
                  <th class="px-2 py-2.5 sm:px-3 whitespace-nowrap text-xs font-bold text-center">Estado</th>
                  <th class="px-2 py-2.5 sm:px-3 whitespace-nowrap text-xs font-bold text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(cuota, idx) in cuotasFiltradas"
                  :key="cuota.id"
                  @click="abrirModalDetalleCuota(cuota)"
                  :class="[
                    'border-b border-borde cursor-pointer transition-colors hover:opacity-90',
                    idx % 2 === 0 ? 'bg-superficie-tarjeta' : 'bg-emerald-50/70 oscuro:bg-emerald-500/15'
                  ]"
                >
                  <td
                    :class="[
                      'sticky left-0 z-10 min-w-[100px] w-[100px] sm:min-w-0 sm:w-auto px-2 py-1.5 sm:px-3 sm:py-2 text-texto font-medium shadow-[2px_0_6px_rgba(0,0,0,0.08)]',
                      idx % 2 === 0 ? 'bg-superficie-tarjeta' : 'bg-emerald-50/70 oscuro:bg-emerald-500/15'
                    ]"
                  >
                    {{ cuota.socio_natillera?.socio?.nombre || 'Socio' }}<span
                      v-if="atrasosPorCuota.get(cuota.id)"
                      class="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-red-600 px-1.5 py-0.5 align-middle text-[10px] font-bold leading-none text-white"
                      :title="`Debe ${atrasosPorCuota.get(cuota.id)} periodo(s) anterior(es)`"
                    >
                      <ExclamationTriangleIcon class="h-2.5 w-2.5 flex-shrink-0" aria-hidden="true" />{{ atrasosPorCuota.get(cuota.id) }}
                    </span>
                  </td>
                  <td class="px-2 py-1.5 sm:px-3 sm:py-2 text-right text-texto tabular-nums whitespace-nowrap">
                    ${{ formatMoney(cuota.valor_pagado || 0) }}
                  </td>
                  <td class="px-2 py-1.5 sm:px-3 sm:py-2 text-right text-texto tabular-nums whitespace-nowrap">
                    ${{ formatMoney(cuota.valor_pagado_sancion || 0) }}
                  </td>
                  <td class="px-2 py-1.5 sm:px-3 sm:py-2 text-right text-texto tabular-nums whitespace-nowrap">
                    ${{ formatMoney(getActividadesInfoSocio(cuota).pagadas || 0) }}
                  </td>
                  <td class="px-2 py-1.5 sm:px-3 sm:py-2 text-right text-texto tabular-nums whitespace-nowrap">
                    ${{ formatMoney(getTotalCuotasPrestamosPagadasSocioSync(cuota) || 0) }}
                  </td>
                  <td class="px-2 py-1.5 sm:px-3 sm:py-2 text-texto-secundario whitespace-nowrap">
                    {{ getDescripcionLista(cuota) }}
                  </td>
                  <td class="px-2 py-1.5 sm:px-3 sm:py-2 text-texto-secundario whitespace-nowrap">
                    {{ (cuota.estadoReal || cuota.estado) === 'pagada' ? ((cuota.tipo_pago || 'efectivo').toLowerCase() === 'transferencia' ? 'transferencia' : 'efectivo') : '—' }}
                  </td>
                  <td class="px-2 py-1.5 sm:px-3 sm:py-2 text-center whitespace-nowrap">
                    <span
                      :class="[
                        'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold',
                        (cuota.estadoReal || cuota.estado) === 'pagada' ? 'bg-green-100 oscuro:bg-green-500/15 text-green-800 oscuro:text-green-300' :
                        (cuota.estadoReal || cuota.estado) === 'mora' ? 'bg-red-100 oscuro:bg-red-500/15 text-red-800 oscuro:text-red-300' :
                        (cuota.estadoReal || cuota.estado) === 'programada' ? 'bg-superficie-hundida text-texto-medio' :
                        tienePagoParcialCuota(cuota) ? 'bg-violet-100 oscuro:bg-violet-500/15 text-violet-800 oscuro:text-violet-300' :
                        'bg-orange-100 oscuro:bg-orange-500/15 text-orange-800 oscuro:text-orange-300'
                      ]"
                    >
                      {{ (cuota.estadoReal || cuota.estado) === 'programada' ? 'Programada' : (cuota.estadoReal || cuota.estado) === 'parcial' ? 'Pago Parcial' : (cuota.estadoReal || cuota.estado) === 'pagada' ? 'Pagada' : (cuota.estadoReal || cuota.estado) === 'mora' ? 'En Mora' : tienePagoParcialCuota(cuota) ? 'Pago Parcial' : 'Pendiente' }}
                    </span>
                  </td>
                  <td class="px-2 py-1.5 sm:px-3 sm:py-2 text-right font-semibold text-texto tabular-nums whitespace-nowrap">
                    ${{ formatMoney((cuota.valor_pagado || 0) + (cuota.valor_pagado_sancion || 0) + (getActividadesInfoSocio(cuota).pagadas || 0) + (getTotalCuotasPrestamosPagadasSocioSync(cuota) || 0)) }}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr class="bg-[#1e3a5f]/10 border-t-2 border-[#1e3a5f]/30 oscuro:border-sky-500/30 font-bold text-texto">
                  <td class="sticky left-0 z-10 min-w-[100px] w-[100px] sm:min-w-0 sm:w-auto px-2 py-2 sm:px-3 sm:py-2.5 text-left text-sm bg-[#1e3a5f]/10 shadow-[2px_0_6px_rgba(0,0,0,0.08)]">
                    TOTAL ({{ cuotasFiltradas.length }})
                  </td>
                  <td class="px-2 py-2 sm:px-3 sm:py-2.5 text-right text-sm tabular-nums whitespace-nowrap">
                    ${{ formatMoney(totalesLista.totalCuota) }}
                  </td>
                  <td class="px-2 py-2 sm:px-3 sm:py-2.5 text-right text-sm tabular-nums whitespace-nowrap">
                    ${{ formatMoney(totalesLista.totalSancion) }}
                  </td>
                  <td class="px-2 py-2 sm:px-3 sm:py-2.5 text-right text-sm tabular-nums whitespace-nowrap">
                    ${{ formatMoney(totalesLista.totalActividad) }}
                  </td>
                  <td class="px-2 py-2 sm:px-3 sm:py-2.5 text-right text-sm tabular-nums whitespace-nowrap">
                    ${{ formatMoney(totalesLista.totalPrestamo) }}
                  </td>
                  <td class="px-2 py-2 sm:px-3 sm:py-2.5" colspan="3"></td>
                  <td class="px-2 py-2 sm:px-3 sm:py-2.5 text-right text-sm tabular-nums text-[#1e3a5f] oscuro:text-sky-300 whitespace-nowrap">
                    ${{ formatMoney(totalesLista.totalTotal) }}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </template>

      <!-- Vista Excel (Tabla) -->
      <div v-else-if="vistaExcel && !vistaLista && !vistaAgrupada" class="card overflow-x-auto shadow-xl">
        <table class="w-full border-collapse">
          <thead>
            <tr class="bg-gradient-to-r from-natillera-50 oscuro:from-natillera-500/15 via-emerald-50 oscuro:via-emerald-500/10 to-teal-50 oscuro:to-teal-500/10 border-b-2 border-natillera-200 oscuro:border-natillera-500/30">
              <th class="px-4 py-3 text-left text-xs font-bold text-natillera-700 oscuro:text-natillera-300 uppercase tracking-wider">Socio</th>
              <th class="px-4 py-3 text-left text-xs font-bold text-natillera-700 oscuro:text-natillera-300 uppercase tracking-wider">Descripción</th>
              <th class="px-4 py-3 text-left text-xs font-bold text-natillera-700 oscuro:text-natillera-300 uppercase tracking-wider">Periodicidad</th>
              <th class="px-4 py-3 text-right text-xs font-bold text-natillera-700 oscuro:text-natillera-300 uppercase tracking-wider">Valor Cuota</th>
              <th class="px-4 py-3 text-right text-xs font-bold text-natillera-700 oscuro:text-natillera-300 uppercase tracking-wider">Valor Pagado</th>
              <th class="px-4 py-3 text-left text-xs font-bold text-natillera-700 oscuro:text-natillera-300 uppercase tracking-wider">Fecha Límite</th>
              <th class="px-4 py-3 text-left text-xs font-bold text-natillera-700 oscuro:text-natillera-300 uppercase tracking-wider">Forma de pago</th>
              <th class="px-4 py-3 text-center text-xs font-bold text-natillera-700 oscuro:text-natillera-300 uppercase tracking-wider">Estado</th>
              <th class="px-4 py-3 text-center text-xs font-bold text-natillera-700 oscuro:text-natillera-300 uppercase tracking-wider">Acciones</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-borde-suave">
            <tr 
              v-for="cuota in cuotasFiltradas" 
              :key="cuota.id"
              class="hover:bg-natillera-50/50 oscuro:hover:bg-natillera-500/15 transition-colors border-b border-borde-suave"
            >
              <td class="px-4 py-3 text-sm font-medium text-texto">
                {{ cuota.socio_natillera?.socio?.nombre || 'Socio' }}<span
                  v-if="atrasosPorCuota.get(cuota.id)"
                  class="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-red-600 px-1.5 py-0.5 align-middle text-[10px] font-bold leading-none text-white"
                  :title="`Debe ${atrasosPorCuota.get(cuota.id)} periodo(s) anterior(es)`"
                >
                  <ExclamationTriangleIcon class="h-2.5 w-2.5 flex-shrink-0" aria-hidden="true" />{{ atrasosPorCuota.get(cuota.id) }}
                </span>
              </td>
              <td class="px-4 py-3 text-sm text-texto-secundario">
                {{ cuota.descripcion || 'Cuota' }}
              </td>
              <td class="px-4 py-3">
                <span 
                  v-if="cuota.quincena" 
                  class="inline-flex items-center gap-1 px-2 py-1 bg-purple-100 oscuro:bg-purple-500/15 text-purple-700 oscuro:text-purple-300 text-xs font-semibold rounded-full"
                >
                  Q{{ cuota.quincena }}
                </span>
                <span 
                  v-else
                  class="inline-flex items-center gap-1 px-2 py-1 bg-natillera-100 oscuro:bg-natillera-500/15 text-natillera-700 oscuro:text-natillera-300 text-xs font-semibold rounded-full"
                >
                  Mensual
                </span>
              </td>
              <td class="px-4 py-3 text-sm font-semibold text-right" :class="cuota.estado === 'mora' ? 'text-red-600 oscuro:text-red-300' : cuota.estado === 'pagada' ? 'text-green-600 oscuro:text-green-300' : 'text-texto'">
                <!-- Cuota pagada: desglose (cuota + multa + actividades) -->
                <template v-if="cuota.estado === 'pagada'">
                  <div class="space-y-0.5">
                    <div class="font-bold">Total: ${{ formatMoney((cuota.valor_pagado || 0) + (cuota.valor_pagado_sancion || 0) + getActividadesInfoSocio(cuota).pagadas + getTotalCuotasPrestamosPagadasSocioSync(cuota)) }}</div>
                    <div class="text-xs text-green-600 oscuro:text-green-300 font-semibold">Cuota: ${{ formatMoney(cuota.valor_cuota) }}</div>
                    <div v-if="(cuota.valor_pagado_sancion || 0) > 0" class="text-xs text-green-600 oscuro:text-green-300 font-semibold">+ Multa: ${{ formatMoney(cuota.valor_pagado_sancion || 0) }}</div>
                    <div v-if="getActividadesInfoSocio(cuota).pagadas > 0" class="text-xs text-emerald-600 oscuro:text-emerald-300 font-semibold">+ {{ getTextoActividadesSocio(cuota) }}: ${{ formatMoney(getActividadesInfoSocio(cuota).pagadas) }}</div>
                    <div v-if="getTotalCuotasPrestamosPagadasSocioSync(cuota) > 0" class="text-xs text-blue-600 oscuro:text-blue-300 font-semibold">+ Cuotas de préstamos: ${{ formatMoney(getTotalCuotasPrestamosPagadasSocioSync(cuota)) }}</div>
                  </div>
                </template>
                <!-- Estado mora con multa -->
                <template v-else-if="cuota.estado === 'mora'">
                  <div class="space-y-0.5">
                    <div>${{ formatMoney(getTotalAPagarConActividadesSocio(cuota)) }}</div>
                    <div class="text-xs text-texto-suave font-normal">Cuota: ${{ formatMoney(cuota.valor_cuota) }}</div>
                    <div v-if="getSancionCuota(cuota) > 0" class="text-xs text-red-500 font-semibold">+ Multa: ${{ formatMoney(getSancionCuota(cuota)) }}</div>
                    <div v-if="getActividadesPendientesSocio(cuota) > 0" class="text-xs text-purple-600 oscuro:text-purple-300 font-semibold">+ {{ getTextoActividadesSocio(cuota) }}: ${{ formatMoney(getActividadesPendientesSocio(cuota)) }}</div>
                    <div v-if="getTotalCuotasPrestamosPendientesSocioSync(cuota) > 0" class="text-xs text-blue-600 oscuro:text-blue-300 font-semibold">+ Cuotas de préstamos: ${{ formatMoney(getTotalCuotasPrestamosPendientesSocioSync(cuota)) }}</div>
                  </div>
                </template>
                <!-- Estado parcial -->
                <template v-else-if="(cuota.estadoReal || cuota.estado) === 'parcial'">
                  <div class="space-y-0.5">
                    <div>${{ formatMoney(getTotalAPagarConActividadesSocio(cuota)) }}</div>
                    <div class="text-xs text-texto-suave font-normal">Cuota: ${{ formatMoney(cuota.valor_cuota - (cuota.valor_pagado || 0)) }}</div>
                    <div v-if="getActividadesPendientesSocio(cuota) > 0" class="text-xs text-purple-600 oscuro:text-purple-300 font-semibold">+ {{ getTextoActividadesSocio(cuota) }}: ${{ formatMoney(getActividadesPendientesSocio(cuota)) }}</div>
                    <div v-if="getTotalCuotasPrestamosPendientesSocioSync(cuota) > 0" class="text-xs text-blue-600 oscuro:text-blue-300 font-semibold">+ Cuotas de préstamos: ${{ formatMoney(getTotalCuotasPrestamosPendientesSocioSync(cuota)) }}</div>
                  </div>
                </template>
                <!-- Estado normal -->
                <div v-else>
                  <div v-if="getActividadesPendientesSocio(cuota) > 0 || getTotalCuotasPrestamosPendientesSocioSync(cuota) > 0" class="space-y-0.5">
                    <div>${{ formatMoney(getTotalAPagarConActividadesSocio(cuota)) }}</div>
                    <div class="text-xs text-texto-suave font-normal">Cuota: ${{ formatMoney(cuota.valor_cuota) }}</div>
                    <div v-if="getActividadesPendientesSocio(cuota) > 0" class="text-xs text-purple-600 oscuro:text-purple-300 font-semibold">+ {{ getTextoActividadesSocio(cuota) }}: ${{ formatMoney(getActividadesPendientesSocio(cuota)) }}</div>
                    <div v-if="getTotalCuotasPrestamosPendientesSocioSync(cuota) > 0" class="text-xs text-blue-600 oscuro:text-blue-300 font-semibold">+ Cuotas de préstamos: ${{ formatMoney(getTotalCuotasPrestamosPendientesSocioSync(cuota)) }}</div>
                  </div>
                  <div v-else>
                    ${{ formatMoney(cuota.valor_cuota) }}
                  </div>
                </div>
              </td>
              <td class="px-4 py-3 text-sm text-right" :class="cuota.valor_pagado > 0 ? 'text-green-600 oscuro:text-green-300 font-medium' : 'text-texto-tenue'">
                ${{ formatMoney(cuota.valor_pagado || 0) }}
              </td>
              <td class="px-4 py-3 text-sm text-texto-secundario">
                {{ formatDate(cuota.fecha_limite) }}
              </td>
              <td class="px-4 py-3 text-sm text-texto-secundario">
                <template v-if="cuota.estado === 'pagada'">
                  {{ (cuota.tipo_pago || 'efectivo').toLowerCase() === 'transferencia' ? 'Transferencia' : 'Efectivo' }}
                </template>
                <span v-else class="text-texto-tenue">—</span>
              </td>
              <td class="px-4 py-3 text-center">
                <span 
                  :class="[
                    'badge',
                    (cuota.estadoReal || cuota.estado) === 'pagada' ? 'badge-success' : 
                    (cuota.estadoReal || cuota.estado) === 'mora' ? 'badge-danger' : 
                    (cuota.estadoReal || cuota.estado) === 'parcial' ? 'bg-blue-100 oscuro:bg-blue-500/15 text-blue-800 oscuro:text-blue-300' : 
                    (cuota.estadoReal || cuota.estado) === 'programada' ? 'bg-superficie-hundida text-texto-medio' : 
                    'bg-orange-100 oscuro:bg-orange-500/15 text-orange-800 oscuro:text-orange-300'
                  ]"
                >
                  {{ (cuota.estadoReal || cuota.estado) === 'programada' ? 'Programada' : (cuota.estadoReal || cuota.estado) === 'parcial' ? 'Pago Parcial' : (cuota.estadoReal || cuota.estado) === 'pagada' ? 'Pagada' : (cuota.estadoReal || cuota.estado) === 'mora' ? 'En Mora' : (cuota.estadoReal || cuota.estado) }}
                </span>
              </td>
              <td class="px-4 py-3 text-center">
                <div class="flex items-center justify-center gap-2">
                  <button 
                    v-if="!esVisor && ((cuota.estadoReal || cuota.estado) === 'parcial' || (getTotalPagadoConActividadesSocio(cuota) > 0 && getTotalPagadoConActividadesSocio(cuota) < getTotalAPagarConActividadesSocio(cuota)))"
                    type="button"
                    @click="abrirModalEditar(cuota)"
                    class="min-h-11 min-w-11 px-2 py-1.5 text-texto-secundario hover:text-texto-medio hover:bg-superficie-suave text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1 touch-manipulation"
                    title="Editar cuota"
                    aria-label="Editar cuota"
                  >
                    <PencilIcon class="w-3 h-3" />
                  </button>
                  <button 
                    v-if="!esVisor && (cuota.estadoReal || cuota.estado) === 'pagada'"
                    type="button"
                    @click="abrirModalEditar(cuota)"
                    class="min-h-11 min-w-11 px-2 py-1.5 text-texto-secundario hover:text-texto-medio hover:bg-superficie-suave text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1 touch-manipulation"
                    title="Editar pago"
                    aria-label="Editar pago"
                  >
                    <PencilIcon class="w-3 h-3" />
                  </button>
                  <button 
                    v-if="!esVisor && (cuota.estadoReal || cuota.estado) !== 'pagada'"
                    @click="abrirModalPago(cuota)"
                    class="px-3 py-1.5 bg-gradient-to-r from-natillera-500 to-emerald-600 hover:from-natillera-600 hover:to-emerald-700 text-white text-xs font-semibold rounded-lg transition-all shadow-md hover:shadow-lg"
                  >
                    Pagar
                  </button>
                  <button 
                    v-if="(cuota.estadoReal || cuota.estado) === 'pagada' || (getTotalPagadoConActividadesSocio(cuota) > 0 && getTotalPagadoConActividadesSocio(cuota) < getTotalAPagarConActividadesSocio(cuota))"
                    @click="reenviarComprobante(cuota)"
                    class="px-3 py-1.5 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white text-xs font-semibold rounded-lg transition-all shadow-md hover:shadow-lg flex items-center gap-1"
                    title="Reenviar comprobante"
                  >
                    <ArrowPathIcon class="w-3 h-3" />
                    Reenviar
                  </button>
                  <!-- Eliminar un pago registrado (solo admin) -->
                  <button
                    v-if="puedeEliminarPago(cuota)"
                    type="button"
                    @click.stop="abrirModalEliminarPago(cuota)"
                    class="min-h-11 min-w-11 px-2 py-1.5 bg-red-50 oscuro:bg-red-500/15 hover:bg-red-100 oscuro:hover:bg-red-500/15 text-red-700 oscuro:text-red-300 border border-red-200 oscuro:border-red-500/30 text-xs font-semibold rounded-lg transition-all flex items-center justify-center touch-manipulation"
                    title="Eliminar un pago registrado"
                    aria-label="Eliminar un pago registrado"
                  >
                    <TrashIcon class="w-3 h-3" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="bg-gradient-to-r from-natillera-100 oscuro:from-natillera-500/15 via-emerald-100 oscuro:via-emerald-500/10 to-teal-100 oscuro:to-teal-500/10 border-t-2 border-natillera-300 oscuro:border-natillera-500/30 font-bold">
              <td class="px-4 py-4 text-sm text-natillera-800 oscuro:text-natillera-300" colspan="3">
                <div class="flex items-center gap-2">
                  <CurrencyDollarIcon class="w-5 h-5 text-natillera-600 oscuro:text-natillera-300" />
                  <span>TOTALES ({{ cuotasFiltradas.length }} cuota{{ cuotasFiltradas.length !== 1 ? 's' : '' }})</span>
                </div>
              </td>
              <td class="px-4 py-4 text-sm text-natillera-800 oscuro:text-natillera-300 text-right font-bold">
                ${{ formatMoney(totalesExcel.totalValorCuota) }}
              </td>
              <td class="px-4 py-4 text-sm text-green-700 oscuro:text-green-300 text-right font-bold">
                ${{ formatMoney(totalesExcel.totalValorPagado) }}
              </td>
              <td class="px-4 py-4 text-sm text-texto-secundario">—</td>
              <td class="px-4 py-4 text-sm text-texto-secundario" colspan="2">
                —
              </td>
              <td class="px-4 py-4 text-sm text-orange-700 oscuro:text-orange-300 text-right font-bold">
                Pendiente: ${{ formatMoney(totalesExcel.totalPendiente) }}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>

    <!-- Botón flotante «Volver arriba». z-40, como el de Cierre: por debajo del chat de
         soporte (45) y de la barra inferior (49), cuyo desplegable de «Caja» tiene que
         quedar por encima. Con el z-[9999] de antes también se pintaba sobre el velo del
         recorrido guiado (120). En móvil suma lo que tapa la barra de Safari (iOS 15+),
         que no es safe-area: sin eso el botón queda debajo de la barra de direcciones. -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-300 ease-out"
        enter-from-class="opacity-0 translate-y-2"
        enter-to-class="opacity-100 translate-y-0"
        leave-active-class="transition duration-200 ease-in"
        leave-from-class="opacity-100 translate-y-0"
        leave-to-class="opacity-0 translate-y-2"
      >
        <button
          v-if="mostrarBotonArriba && !hasOpenModal"
          @click="scrollToTop"
          :style="{ '--tapado-volver': `${tapadoInferior}px` }"
          class="fixed bottom-[calc(5rem+env(safe-area-inset-bottom,0px)+var(--tapado-volver,0px))] right-4 sm:bottom-6 sm:right-6 z-40 w-12 h-12 bg-gradient-to-br from-natillera-600 to-emerald-600 hover:from-natillera-700 hover:to-emerald-700 rounded-full shadow-xl shadow-natillera-900/30 flex items-center justify-center text-white touch-manipulation transition-all ring-2 ring-white/80"
          title="Volver arriba"
          aria-label="Volver arriba"
        >
          <ArrowUpIcon class="w-6 h-6" />
        </button>
      </Transition>
    </Teleport>

    <!-- Modal Selector Rápido de Mes: renderizado al inicio del template, fuera del gate
         de carga (v-if="inicializando"), para que aparezca de inmediato al entrar. -->

    <!-- Modal Confirmar Borrar Cuotas — natillerapp-modals (confirmación corta: sin natiscroll; cuerpo no desborda en viewports habituales) -->
    <ModalWrapper
      :show="!!modalConfirmarBorrar"
      :z-index="50"
      align="bottom"
      :persistent="true"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden overscroll-contain"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="28rem"
      @close="requestCloseTopModal"
    >
      <div class="flex-shrink-0 bg-[#1B5E37] text-white sm:hidden">
        <div class="flex items-center gap-2 pl-3 pr-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 min-h-[4.2rem]">
          <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
            <ExclamationCircleIcon class="h-5 w-5 text-[#B91C1C]" />
          </div>
          <div class="min-w-0 flex-1 text-left">
            <h3 class="font-display text-base font-bold leading-tight text-white">Confirmar eliminación</h3>
            <p class="mt-0.5 text-[0.6875rem] leading-snug text-white/90">Esta acción no se puede deshacer</p>
          </div>
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 touch-manipulation"
            aria-label="Cerrar"
            @click="requestCloseTopModal"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>
      </div>
      <div class="hidden sm:block flex-shrink-0 bg-[#1B5E37] text-white">
        <div class="flex items-start px-3 pb-5 pt-[max(1rem,env(safe-area-inset-top))]">
          <div class="w-11 shrink-0" aria-hidden="true" />
          <div class="flex min-w-0 flex-1 flex-col items-center px-2 text-center">
            <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
            <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
              <ExclamationCircleIcon class="h-6 w-6 text-[#B91C1C]" />
            </div>
            <h3 class="mt-2 font-display text-lg font-bold leading-tight text-white">Confirmar eliminación</h3>
            <p class="mt-1 text-xs leading-snug text-white/90">Esta acción no se puede deshacer</p>
          </div>
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 touch-manipulation"
            aria-label="Cerrar"
            @click="requestCloseTopModal"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>
      </div>
      <div class="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-6 pt-5 pb-0 [-webkit-overflow-scrolling:touch]">
        <div class="bg-red-50 oscuro:bg-red-500/15 border border-red-200 oscuro:border-red-500/30 rounded-xl p-4">
          <p class="font-medium text-texto-medio">
            ¿Estás seguro de que deseas borrar las cuotas de
            <span class="font-bold text-red-600 oscuro:text-red-300">
              {{ todosMeses.find(m => m.value === mesSeleccionado)?.label }} {{ anioMesSeleccionado }}
            </span>?
          </p>
          <p class="mt-2 text-sm text-texto-secundario">
            Se eliminarán <strong>{{ cuotasPendientesMes.length }}</strong> cuota(s) pendiente(s) de forma permanente.
          </p>
          <p class="mt-2 text-xs font-medium text-amber-700 oscuro:text-amber-300">
            Solo se eliminarán las cuotas pendientes. Las cuotas pagadas o parciales no se pueden eliminar.
          </p>
        </div>
      </div>
      <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-6 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
        <div class="flex gap-3">
          <button
            type="button"
            class="btn-modal-secondary flex-1"
            :disabled="cuotasStore.loading"
            @click="requestCloseTopModal"
          >
            Cancelar
          </button>
          <button
            type="button"
            class="min-h-[48px] flex-1 rounded-full bg-gradient-to-r from-red-500 to-red-600 px-4 py-3 font-semibold text-white shadow-lg shadow-red-500/25 transition-all hover:from-red-600 hover:to-red-700 disabled:cursor-not-allowed disabled:opacity-50 touch-manipulation"
            :disabled="cuotasStore.loading"
            @click="borrarCuotasMes"
          >
            {{ cuotasStore.loading ? 'Eliminando...' : 'Sí, eliminar' }}
          </button>
        </div>
      </div>
    </ModalWrapper>

    <!-- Modal: eliminar un pago registrado — natillerapp-modals -->
    <ModalWrapper
      :show="!!modalEliminarPago"
      :z-index="50"
      align="bottom"
      :persistent="true"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden overscroll-contain"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="28rem"
      @close="requestCloseTopModal"
    >
      <!-- Cabecera móvil: una sola fila -->
      <div class="flex-shrink-0 bg-[#1B5E37] text-white sm:hidden">
        <div class="flex items-center gap-2 pl-3 pr-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 min-h-[4.2rem]">
          <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
            <TrashIcon class="h-5 w-5 text-[#B91C1C]" />
          </div>
          <div class="min-w-0 flex-1 text-left">
            <h3 class="font-display text-base font-bold leading-tight text-white">Eliminar pago</h3>
            <p class="mt-0.5 text-[0.6875rem] leading-snug text-white/90">Se revierte el dinero de la cuota</p>
          </div>
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 touch-manipulation"
            aria-label="Cerrar"
            @click="requestCloseTopModal"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>
      </div>
      <!-- Cabecera desktop: icono arriba, textos centrados, X en flex -->
      <div class="hidden sm:block flex-shrink-0 bg-[#1B5E37] text-white">
        <div class="flex items-start px-3 pb-5 pt-[max(1rem,env(safe-area-inset-top))]">
          <div class="w-11 shrink-0" aria-hidden="true" />
          <div class="flex min-w-0 flex-1 flex-col items-center px-2 text-center">
            <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
            <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
              <TrashIcon class="h-6 w-6 text-[#B91C1C]" />
            </div>
            <h3 class="mt-2 font-display text-lg font-bold leading-tight text-white">Eliminar pago</h3>
            <p class="mt-1 text-xs leading-snug text-white/90">Se revierte el dinero de la cuota</p>
          </div>
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 touch-manipulation"
            aria-label="Cerrar"
            @click="requestCloseTopModal"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>
      </div>

      <!-- Cuerpo scrolleable + natiscroll -->
      <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          ref="contenidoScrollEliminarPagoRef"
          class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-6 pt-5 pb-4 space-y-4 bg-superficie-tarjeta overscroll-contain [-webkit-overflow-scrolling:touch]"
          @scroll.passive="programarNatiscrollModalEliminarPago"
        >
          <!-- Socio y periodo de la cuota -->
          <div v-if="cuotaEliminarPago" class="rounded-xl border border-borde bg-superficie-suave px-4 py-3">
            <p class="text-sm font-bold text-texto truncate">
              {{ cuotaEliminarPago.socio_natillera?.socio?.nombre || cuotaEliminarPago.nombre_socio || 'Socio' }}
            </p>
            <p class="mt-0.5 text-xs text-texto-secundario">
              {{ cuotaEliminarPago.descripcion || 'Cuota' }}
            </p>
          </div>

          <!-- Error de la eliminación: dentro del modal, no en un alert del navegador -->
          <div v-if="errorEliminarPago" class="rounded-xl border border-red-300 oscuro:border-red-500/30 bg-red-50 oscuro:bg-red-500/15 px-4 py-3">
            <p class="text-sm font-bold text-red-800 oscuro:text-red-300">No se pudo eliminar el pago</p>
            <p class="mt-1 text-xs leading-relaxed text-red-700 oscuro:text-red-300">{{ errorEliminarPago }}</p>
          </div>

          <!-- Resultado: reemplaza el formulario cuando queda algo por revisar -->
          <div v-if="resultadoEliminarPago" class="space-y-3">
            <div class="rounded-xl border border-emerald-200 oscuro:border-emerald-500/30 bg-emerald-50 oscuro:bg-emerald-500/15 px-4 py-3">
              <p class="text-sm font-bold text-emerald-800 oscuro:text-emerald-300">Pago eliminado</p>
              <ul class="mt-2 space-y-1 text-xs text-emerald-800 oscuro:text-emerald-300">
                <li v-if="resultadoEliminarPago.revertido?.cuota">La cuota volvió a quedar pendiente</li>
                <li v-if="resultadoEliminarPago.revertido?.actividades > 0">
                  {{ resultadoEliminarPago.revertido.actividades }} actividad(es) revertida(s)
                </li>
                <li v-if="resultadoEliminarPago.revertido?.abonosPrestamo > 0">
                  {{ resultadoEliminarPago.revertido.abonosPrestamo }} abono(s) a préstamo eliminado(s)
                </li>
                <li v-if="resultadoEliminarPago.revertido?.utilidadSancion > 0">
                  ${{ formatMoney(resultadoEliminarPago.revertido.utilidadSancion) }} devueltos a utilidades por sanciones
                </li>
                <li v-if="resultadoEliminarPago.revertido?.utilidadActividades > 0">
                  ${{ formatMoney(resultadoEliminarPago.revertido.utilidadActividades) }} devueltos a utilidades por actividades
                </li>
              </ul>
            </div>

            <div
              v-if="resultadoEliminarPago.problemas?.length"
              class="rounded-xl border border-amber-200 oscuro:border-amber-500/30 bg-amber-50 oscuro:bg-amber-500/15 px-4 py-3"
            >
              <p class="text-xs font-bold text-amber-900 oscuro:text-amber-300">Queda por revisar a mano</p>
              <ul class="mt-1.5 space-y-1.5">
                <li
                  v-for="(problema, i) in resultadoEliminarPago.problemas"
                  :key="'problema-' + i"
                  class="flex gap-2 text-xs leading-relaxed text-amber-800 oscuro:text-amber-300"
                >
                  <span class="mt-1.5 h-1 w-1 flex-shrink-0 rounded-full bg-amber-500"></span>
                  <span>{{ problema }}</span>
                </li>
              </ul>
            </div>
          </div>

          <!-- Cargando transacciones -->
          <CargaCaja v-else-if="cargandoTransaccionesEliminar" texto="Cargando pagos registrados" />

          <!-- Sin transacciones: pago antiguo. Se revierte el pago completo de la cuota. -->
          <div v-else-if="transaccionesEliminarPago.length === 0 && !modoDirectoEliminar" class="rounded-xl border border-amber-200 oscuro:border-amber-500/30 bg-amber-50 oscuro:bg-amber-500/15 px-4 py-4">
            <p class="text-sm font-semibold text-amber-800 oscuro:text-amber-300">No hay pagos que eliminar</p>
            <p class="mt-1 text-xs text-amber-700 oscuro:text-amber-300">
              Esta cuota no tiene dinero registrado. Si buscabas corregir un valor, usa «Editar pago».
            </p>
          </div>

          <template v-else>
            <!-- Pago antiguo sin transacción: se avisa de que se revierte todo -->
            <div v-if="modoDirectoEliminar" class="rounded-xl border border-amber-200 oscuro:border-amber-500/30 bg-amber-50 oscuro:bg-amber-500/15 px-4 py-3">
              <p class="text-sm font-semibold text-amber-800 oscuro:text-amber-300">Pago anterior al registro por transacción</p>
              <p class="mt-1 text-xs leading-relaxed text-amber-700 oscuro:text-amber-300">
                Este pago no quedó guardado como transacción individual, así que se revertirá el
                <strong>pago completo</strong> de la cuota. Las actividades y los abonos a préstamo se
                identifican por el código de comprobante.
              </p>
            </div>

            <!-- Selección de la transacción a eliminar -->
            <div v-if="transaccionesEliminarPago.length > 1">
              <p class="mb-2 text-sm font-semibold text-texto-medio">¿Cuál pago quieres eliminar?</p>
              <div class="space-y-2">
                <button
                  v-for="t in transaccionesEliminarPago"
                  :key="t.id"
                  type="button"
                  @click="seleccionarTransaccionEliminar(t)"
                  :class="[
                    'w-full min-h-[44px] rounded-xl border-2 px-4 py-3 text-left transition-all touch-manipulation',
                    transaccionSeleccionadaEliminar === t.id
                      ? 'border-red-400 bg-red-50 oscuro:bg-red-500/15 shadow-sm'
                      : 'border-borde bg-superficie-tarjeta hover:border-borde-fuerte'
                  ]"
                >
                  <div class="flex items-center justify-between gap-3">
                    <div class="min-w-0">
                      <p class="text-sm font-bold text-texto tabular-nums">${{ formatMoney(t.valor_total || 0) }}</p>
                      <p class="mt-0.5 text-xs text-texto-secundario">
                        {{ formatDate(t.fecha_pago) }} · {{ (t.forma_pago || 'efectivo') }}
                      </p>
                    </div>
                    <CheckCircleIcon
                      v-if="transaccionSeleccionadaEliminar === t.id"
                      class="h-5 w-5 flex-shrink-0 text-red-600 oscuro:text-red-300"
                    />
                  </div>
                </button>
              </div>
            </div>

            <!-- Impacto de la eliminación -->
            <CargaCaja v-if="cargandoPreviewEliminar" texto="Calculando qué se revertirá" />

            <div v-else-if="previewEliminarPago" class="space-y-3">
              <div class="rounded-xl border border-red-200 oscuro:border-red-500/30 bg-red-50 oscuro:bg-red-500/15 px-4 py-3">
                <p class="text-sm font-semibold text-red-800 oscuro:text-red-300">Se revertirá este dinero</p>
                <div class="mt-2 space-y-1.5">
                  <div v-if="previewEliminarPago.valorCuota > 0" class="flex justify-between gap-2 text-xs">
                    <span class="text-texto-medio">Cuota</span>
                    <span class="font-semibold tabular-nums text-texto-fuerte">${{ formatMoney(previewEliminarPago.valorCuota) }}</span>
                  </div>
                  <div v-if="previewEliminarPago.valorSancion > 0" class="flex justify-between gap-2 text-xs">
                    <span class="text-texto-medio">Sanción (vuelve a quedar pendiente)</span>
                    <span class="font-semibold tabular-nums text-texto-fuerte">${{ formatMoney(previewEliminarPago.valorSancion) }}</span>
                  </div>
                  <div v-if="previewEliminarPago.valorActividades > 0" class="flex justify-between gap-2 text-xs">
                    <span class="text-texto-medio">Actividades</span>
                    <span class="font-semibold tabular-nums text-texto-fuerte">${{ formatMoney(previewEliminarPago.valorActividades) }}</span>
                  </div>
                  <div v-if="previewEliminarPago.valorPrestamos > 0" class="flex justify-between gap-2 text-xs">
                    <span class="text-texto-medio">Cuotas de préstamo</span>
                    <span class="font-semibold tabular-nums text-texto-fuerte">${{ formatMoney(previewEliminarPago.valorPrestamos) }}</span>
                  </div>
                  <div v-if="previewEliminarPago.impuesto4x1000 > 0" class="flex justify-between gap-2 text-xs">
                    <span class="text-texto-medio">4×1000</span>
                    <span class="font-semibold tabular-nums text-texto-fuerte">${{ formatMoney(previewEliminarPago.impuesto4x1000) }}</span>
                  </div>
                  <div class="flex justify-between gap-2 border-t border-red-200 oscuro:border-red-500/30 pt-2 text-sm">
                    <span class="font-bold text-red-800 oscuro:text-red-300">Total</span>
                    <span class="font-bold tabular-nums text-red-800 oscuro:text-red-300">${{ formatMoney(previewEliminarPago.valorTotal) }}</span>
                  </div>
                </div>
              </div>

              <!-- Cómo queda la cuota -->
              <div class="rounded-xl border border-borde bg-superficie-tarjeta px-4 py-3">
                <div class="flex items-center justify-between gap-3 text-xs">
                  <span class="text-texto-secundario">Pagado en la cuota</span>
                  <span class="font-semibold tabular-nums text-texto-fuerte">
                    ${{ formatMoney(previewEliminarPago.valorPagadoCuotaActual) }}
                    <span class="text-texto-tenue">→</span>
                    ${{ formatMoney(Math.max(0, previewEliminarPago.valorPagadoCuotaActual - previewEliminarPago.valorCuota)) }}
                  </span>
                </div>
                <!-- Lo cobrado por actividades también salió a utilidades: se devuelve al fondo -->
                <div
                  v-if="previewEliminarPago.utilidadActividades > 0"
                  class="mt-2 flex items-center justify-between gap-3 border-t border-borde-suave pt-2 text-xs"
                >
                  <span class="text-texto-secundario">Vuelve a utilidades por actividades</span>
                  <span class="font-semibold tabular-nums text-texto-fuerte">${{ formatMoney(previewEliminarPago.utilidadActividades) }}</span>
                </div>
                <!-- La sanción cobrada se sumó a las utilidades del fondo: se devuelve de ahí -->
                <div
                  v-if="previewEliminarPago.utilidadSancion && previewEliminarPago.utilidadSancion.valor > 0"
                  class="mt-2 flex items-center justify-between gap-3 border-t border-borde-suave pt-2 text-xs"
                >
                  <span class="text-texto-secundario">Utilidad por sanciones del fondo</span>
                  <span class="font-semibold tabular-nums text-texto-fuerte">
                    ${{ formatMoney(previewEliminarPago.utilidadSancion.disponible) }}
                    <span class="text-texto-tenue">→</span>
                    ${{ formatMoney(Math.max(0, previewEliminarPago.utilidadSancion.disponible - previewEliminarPago.utilidadSancion.valor)) }}
                  </span>
                </div>
              </div>

              <!-- Avisos: una sola caja. Solo aparece cuando algo puede quedar mal. -->
              <div
                v-if="previewEliminarPago.avisos?.length"
                class="rounded-xl border border-amber-200 oscuro:border-amber-500/30 bg-amber-50 oscuro:bg-amber-500/15 px-4 py-3"
              >
                <p class="text-xs font-bold text-amber-900 oscuro:text-amber-300">Ten en cuenta</p>
                <ul class="mt-1.5 space-y-1.5">
                  <li
                    v-for="(aviso, i) in previewEliminarPago.avisos"
                    :key="'aviso-' + i"
                    class="flex gap-2 text-xs leading-relaxed text-amber-800 oscuro:text-amber-300"
                  >
                    <span class="mt-1.5 h-1 w-1 flex-shrink-0 rounded-full bg-amber-500"></span>
                    <span>{{ aviso }}</span>
                  </li>
                </ul>
              </div>

              <p class="text-xs font-medium text-texto-suave">
                Esta acción no se puede deshacer. Queda registrada en Auditoría.
              </p>
            </div>
          </template>
        </div>

        <!-- Natiscroll: velo + «Desliza para ver más» -->
        <div
          v-show="hayNatiscrollModalEliminarPago"
          class="pointer-events-none absolute inset-x-0 bottom-0 z-10"
          aria-hidden="true"
        >
          <div class="absolute inset-x-0 bottom-0 z-0 h-24 bg-gradient-to-t from-superficie-tarjeta/88 via-superficie-tarjeta/40 to-transparent"></div>
          <div class="relative z-[2] flex justify-center px-5 pb-3 pt-10">
            <span class="rounded-full bg-superficie-tarjeta/90 px-3 py-1 font-display text-[0.6875rem] font-semibold text-marca-tinta shadow-sm">
              Desliza para ver más
            </span>
          </div>
        </div>
      </div>

      <!-- Footer de acciones fijo -->
      <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-6 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
        <!-- Ya eliminado: solo queda cerrar -->
        <button
          v-if="resultadoEliminarPago"
          type="button"
          class="btn-modal-primary w-full"
          @click="cerrarModalEliminarPago"
        >
          Entendido
        </button>
        <div v-else class="flex gap-3">
          <button
            type="button"
            class="btn-modal-secondary flex-1"
            :disabled="eliminandoPago"
            @click="requestCloseTopModal"
          >
            Cancelar
          </button>
          <!-- Acción destructiva: rojo en lugar del verde marca -->
          <button
            type="button"
            class="min-h-[48px] flex-1 rounded-full bg-gradient-to-r from-red-500 to-red-600 px-4 py-3 font-semibold text-white shadow-lg shadow-red-500/25 transition-all hover:from-red-600 hover:to-red-700 disabled:cursor-not-allowed disabled:opacity-50 touch-manipulation"
            :disabled="eliminandoPago || (!transaccionSeleccionadaEliminar && !modoDirectoEliminar) || cargandoPreviewEliminar"
            @click="confirmarEliminarPago"
          >
            {{ eliminandoPago ? 'Eliminando...' : 'Sí, eliminar' }}
          </button>
        </div>
      </div>
    </ModalWrapper>


    <!-- Modal Detalle de Cuota — natillerapp-modals -->
    <ModalWrapper
      :show="!!modalDetalleCuota"
      :z-index="50"
      align="bottom"
      :persistent="true"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden overscroll-contain"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-2xl max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="42rem"
      @close="cerrarModalDetalleCuota"
    >
      <div class="flex-shrink-0 bg-[#1B5E37] text-white sm:hidden">
        <div class="flex items-center gap-2 pl-3 pr-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 min-h-[4.2rem]">
          <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
          <div class="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white shadow-sm ring-2 ring-white/30">
            <img
              v-if="cuotaDetalle"
              :src="getAvatarUrl(cuotaDetalle.socio_natillera?.socio?.nombre || cuotaDetalle.socio_natillera?.id, cuotaDetalle.socio_natillera?.socio?.avatar_seed, cuotaDetalle.socio_natillera?.socio?.avatar_style)"
              :alt="cuotaDetalle.socio_natillera?.socio?.nombre"
              class="h-full w-full object-cover"
            />
          </div>
          <div class="min-w-0 flex-1 text-left">
            <h3 class="truncate font-display text-base font-bold leading-tight text-white">
              {{ cuotaDetalle?.socio_natillera?.socio?.nombre || 'Socio' }}
            </h3>
            <p class="mt-0.5 text-[0.6875rem] leading-snug text-white/90">Detalle de la cuota</p>
          </div>
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 touch-manipulation [-webkit-tap-highlight-color:transparent]"
            aria-label="Cerrar"
            @click="cerrarModalDetalleCuota"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>
      </div>
      <div class="hidden sm:block flex-shrink-0 bg-[#1B5E37] text-white">
        <div class="flex items-start px-3 pb-5 pt-[max(1rem,env(safe-area-inset-top))]">
          <div class="w-11 shrink-0" aria-hidden="true" />
          <div class="flex min-w-0 flex-1 flex-col items-center px-2 text-center">
            <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
            <div class="flex h-[3.2rem] w-[3.2rem] shrink-0 items-center justify-center overflow-hidden rounded-full bg-white shadow-sm ring-2 ring-white/25">
              <img
                v-if="cuotaDetalle"
                :src="getAvatarUrl(cuotaDetalle.socio_natillera?.socio?.nombre || cuotaDetalle.socio_natillera?.id, cuotaDetalle.socio_natillera?.socio?.avatar_seed, cuotaDetalle.socio_natillera?.socio?.avatar_style)"
                :alt="cuotaDetalle.socio_natillera?.socio?.nombre"
                class="h-full w-full object-cover"
              />
            </div>
            <h3 class="mt-2 font-display text-lg font-bold leading-tight text-white">
              {{ cuotaDetalle?.socio_natillera?.socio?.nombre || 'Socio' }}
            </h3>
            <p class="mt-1 text-xs leading-snug text-white/90">Detalle de la cuota</p>
          </div>
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 touch-manipulation [-webkit-tap-highlight-color:transparent]"
            aria-label="Cerrar"
            @click="cerrarModalDetalleCuota"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>
      </div>

      <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-superficie-tarjeta">
        <div
          v-if="cuotaDetalle"
          ref="contenidoScrollDetalleCuotaRef"
          class="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-6 pt-5 pb-4 space-y-5 overscroll-contain [-webkit-overflow-scrolling:touch]"
          @scroll.passive="programarNatiscrollModalDetalleCuota"
        >
          <!-- Estado de la cuota (usar estadoReal para reflejar estado calculado cuando cuota pagada completamente tras pago parcial) -->
          <div 
            :class="[
              'relative p-5 rounded-xl border-2 shadow-sm',
              (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'pagada' ? 'bg-gradient-to-br from-green-50 oscuro:from-green-500/15 to-emerald-50 oscuro:to-emerald-500/10 border-green-200 oscuro:border-green-500/30' : 
              (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'mora' ? 'bg-gradient-to-br from-red-50 oscuro:from-red-500/15 to-rose-50 oscuro:to-rose-500/10 border-red-200 oscuro:border-red-500/30' : 
              (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'parcial' ? 'bg-gradient-to-br from-blue-50 oscuro:from-blue-500/15 to-cyan-50 oscuro:to-cyan-500/10 border-blue-200 oscuro:border-blue-500/30' : 
              (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'programada' ? 'bg-gradient-to-br from-superficie-suave to-slate-50 oscuro:to-superficie-suave border-borde' : 
              'bg-gradient-to-br from-orange-50 oscuro:from-orange-500/15 to-amber-50 oscuro:to-amber-500/10 border-orange-200 oscuro:border-orange-500/30'
            ]"
          >
            <div class="flex items-center gap-3">
              <div 
                :class="[
                  'w-12 h-12 rounded-xl flex items-center justify-center shadow-md',
                  (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'pagada' ? 'bg-gradient-to-br from-green-500 to-emerald-600' : 
                  (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'mora' ? 'bg-gradient-to-br from-red-500 to-rose-600' : 
                  (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'parcial' ? 'bg-gradient-to-br from-blue-500 to-cyan-600' : 
                  (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'programada' ? 'bg-gradient-to-br from-gray-400 to-slate-500' : 
                  'bg-gradient-to-br from-orange-500 to-amber-600'
                ]"
              >
                <component 
                  :is="(cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'pagada' ? CheckCircleIcon : 
                       (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'mora' ? ExclamationCircleIcon : 
                       (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'programada' ? CalendarIcon : ClockIcon"
                  class="w-6 h-6 text-white"
                />
              </div>
              <div>
                <p class="text-xs text-texto-suave font-medium mb-1">Estado</p>
                <p 
                  :class="[
                    'text-lg font-bold',
                    (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'pagada' ? 'text-green-700 oscuro:text-green-300' : 
                    (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'mora' ? 'text-red-700 oscuro:text-red-300' : 
                    (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'parcial' ? 'text-blue-700 oscuro:text-blue-300' : 
                    (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'programada' ? 'text-texto-medio' : 'text-orange-700 oscuro:text-orange-300'
                  ]"
                >
                  {{ (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'programada' ? 'Programada' : (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'parcial' ? 'Pago Parcial' : (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'pagada' ? 'Pagada' : (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'mora' ? 'En Mora' : 'Pendiente' }}
                </p>
              </div>
            </div>
          </div>

          <!-- Resumen de valores: Valor cuota · Sanciones · Actividades · Total a pagar · Valor pagado (2 columnas en desktop) -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <!-- 1. Valor cuota -->
            <div class="bg-gradient-to-br from-natillera-50 oscuro:from-natillera-500/15 to-emerald-50 oscuro:to-emerald-500/10 p-5 rounded-xl border border-natillera-200 oscuro:border-natillera-500/30 shadow-sm">
              <p class="text-xs text-texto-suave font-medium mb-1">Valor cuota</p>
              <p class="text-2xl font-bold text-natillera-700 oscuro:text-natillera-300">${{ formatMoney(cuotaDetalle.valor_cuota) }}</p>
            </div>

            <!-- 2. Sanciones: cabecera con icono + título + total; desglose Mora / Intereses; Desde fecha -->
            <div v-if="desgloseSancionDetalle.total > 0" class="bg-gradient-to-br from-red-50 oscuro:from-red-500/15 to-rose-50 oscuro:to-rose-500/10 p-3 rounded-xl border border-red-200 oscuro:border-red-500/30 shadow-sm">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  <div class="w-8 h-8 rounded-lg bg-red-200/80 oscuro:bg-red-500/25 flex items-center justify-center flex-shrink-0">
                    <ExclamationTriangleIcon class="w-4 h-4 text-red-700 oscuro:text-red-300" />
                  </div>
                  <span class="text-sm font-bold text-texto-fuerte">Sanciones</span>
                </div>
                <span class="font-bold text-red-700 oscuro:text-red-300 text-lg shrink-0 leading-tight">${{ formatMoney(desgloseSancionDetalle.total) }}</span>
              </div>
              <ul class="space-y-1 mt-1.5 pt-1.5 border-t border-red-200/70 oscuro:border-red-500/30">
                <li v-for="(item, idx) in desgloseSancionDetalle.items" :key="idx" class="flex justify-between items-center gap-2">
                  <span class="text-xs text-texto min-w-0 truncate">
                    {{ item.nombre }}{{ item.textoDetalle ? ` (${item.textoDetalle})` : '' }}
                  </span>
                  <span class="font-semibold text-red-700 oscuro:text-red-300 text-xs shrink-0">${{ formatMoney(item.valor) }}</span>
                </li>
              </ul>
              <p v-if="desgloseSancionDetalle.fechaDesde" class="text-[11px] text-texto-suave mt-1">
                Desde {{ formatDate(desgloseSancionDetalle.fechaDesde) }}
              </p>
              <p v-else-if="(cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'mora' && getDiasMora(cuotaDetalle) > 0" class="text-[11px] text-texto-suave mt-1">
                {{ getDiasMora(cuotaDetalle) }} {{ getDiasMora(cuotaDetalle) === 1 ? 'día' : 'días' }} en mora
                <template v-if="cuotaDetalle.fecha_vencimiento || cuotaDetalle.fecha_limite"> desde {{ formatDate(cuotaDetalle.fecha_vencimiento || cuotaDetalle.fecha_limite) }}</template>
              </p>
            </div>

            <!-- 3. Actividades (si las hay), desglosadas por nombre -->
            <div v-if="getDesgloseActividadesCuota(cuotaDetalle).total > 0" class="bg-gradient-to-br from-purple-50 oscuro:from-purple-500/15 to-indigo-50 oscuro:to-indigo-500/10 p-5 rounded-xl border border-purple-200 oscuro:border-purple-500/30 shadow-sm">
              <p class="text-xs text-texto-suave font-medium mb-2">Actividades</p>
              <ul class="space-y-2">
                <li v-for="(item, idx) in getDesgloseActividadesCuota(cuotaDetalle).items" :key="idx" class="flex justify-between items-center">
                  <span class="text-sm text-purple-800 oscuro:text-purple-300">{{ item.nombre }}</span>
                  <span class="font-bold text-purple-700 oscuro:text-purple-300">${{ formatMoney(item.valor) }}</span>
                </li>
              </ul>
            </div>

            <!-- 4. Total a pagar (obligación total: cuota + sanciones + actividades) -->
            <div :class="[
              'p-5 rounded-xl border shadow-sm',
              (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'mora' ? 'bg-gradient-to-br from-red-50 oscuro:from-red-500/15 to-rose-50 oscuro:to-rose-500/10 border-red-200 oscuro:border-red-500/30' : 'bg-gradient-to-br from-amber-50 oscuro:from-amber-500/15 to-orange-50 oscuro:to-orange-500/10 border-amber-200 oscuro:border-amber-500/30'
            ]">
              <p class="text-xs text-texto-suave font-medium mb-1">Total a pagar</p>
              <p :class="['text-2xl font-bold', (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'mora' ? 'text-red-700 oscuro:text-red-300' : 'text-amber-700 oscuro:text-amber-300']">
                ${{ formatMoney(totalAPagarDetalle.total) }}
              </p>
              <p class="text-xs text-texto-secundario mt-1.5">
                Incluye: Cuota ${{ formatMoney(totalAPagarDetalle.cuota) }}
                <template v-if="totalAPagarDetalle.sanciones > 0"> + Sanciones ${{ formatMoney(totalAPagarDetalle.sanciones) }}</template>
                <template v-if="totalAPagarDetalle.actividades > 0"> + Actividades ${{ formatMoney(totalAPagarDetalle.actividades) }}</template>
              </p>
            </div>

            <!-- 5. Valor pagado -->
            <div class="bg-gradient-to-br from-green-50 oscuro:from-green-500/15 to-emerald-50 oscuro:to-emerald-500/10 p-5 rounded-xl border border-green-200 oscuro:border-green-500/30 shadow-sm">
              <p class="text-xs text-texto-suave font-medium mb-1">Valor pagado</p>
              <p class="text-2xl font-bold text-green-700 oscuro:text-green-300">${{ formatMoney(getTotalPagadoConActividadesSocio(cuotaDetalle)) }}</p>
            </div>
          </div>

          <!-- Información de fechas -->
          <div :class="[
            'grid gap-4',
            (cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'pagada' && cuotaDetalle.fecha_pago ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'
          ]">
            <div class="bg-gradient-to-br from-superficie-suave to-superficie-hundida p-5 rounded-xl border border-borde shadow-sm">
              <div class="flex items-center gap-3 mb-2">
                <CalendarIcon class="w-5 h-5 text-texto-suave" />
                <p class="text-xs text-texto-suave font-medium">Fecha de Vencimiento</p>
              </div>
              <p class="text-lg font-bold text-texto">{{ formatDate(cuotaDetalle.fecha_vencimiento) || 'N/A' }}</p>
              <p class="text-xs text-texto-suave mt-1">Con días de gracia</p>
            </div>
            <div class="bg-gradient-to-br from-purple-50 oscuro:from-purple-500/15 to-indigo-50 oscuro:to-indigo-500/10 p-5 rounded-xl border border-purple-200 oscuro:border-purple-500/30 shadow-sm">
              <div class="flex items-center gap-3 mb-2">
                <ExclamationCircleIcon class="w-5 h-5 text-purple-500" />
                <p class="text-xs text-texto-suave font-medium">Fecha Límite</p>
              </div>
              <p class="text-lg font-bold text-texto">{{ formatDate(cuotaDetalle.fecha_limite) }}</p>
              <p class="text-xs text-texto-suave mt-1">Sin días de gracia</p>
            </div>
            <!-- Fecha de Pago (solo si está pagada) -->
            <div 
              v-if="(cuotaDetalle.estadoReal || cuotaDetalle.estado) === 'pagada' && cuotaDetalle.fecha_pago"
              class="bg-gradient-to-br from-green-50 oscuro:from-green-500/15 to-emerald-50 oscuro:to-emerald-500/10 p-5 rounded-xl border border-green-200 oscuro:border-green-500/30 shadow-sm"
            >
              <div class="flex items-center gap-3 mb-2">
                <CheckCircleIcon class="w-5 h-5 text-green-600 oscuro:text-green-300" />
                <p class="text-xs text-texto-suave font-medium">Fecha de Pago</p>
              </div>
              <p class="text-lg font-bold text-green-700 oscuro:text-green-300">{{ formatDate(cuotaDetalle.fecha_pago) }}</p>
              <p class="text-xs text-green-600 oscuro:text-green-300 mt-1 font-medium">Cuota pagada</p>
            </div>
          </div>

          <!-- Alerta de ajustes si existe -->
          <div v-if="tieneAjuste(cuotaDetalle)" class="p-3 rounded-lg bg-gradient-to-r from-blue-50 oscuro:from-blue-500/15 via-indigo-50 oscuro:via-indigo-500/10 to-purple-50 oscuro:to-purple-500/10 border-2 border-blue-200 oscuro:border-blue-500/30 shadow-sm">
            <button
              @click.stop="abrirModalHistorialAjustes(cuotaDetalle)"
              class="group w-full flex items-center justify-between gap-3 cursor-pointer"
            >
              <div class="flex items-center gap-3 flex-1 min-w-0">
                <div class="flex-shrink-0 w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                  <InformationCircleIcon class="w-5 h-5 text-white" />
                </div>
                <div class="flex-1 min-w-0">
                  <p class="text-sm font-bold text-blue-800 oscuro:text-blue-300 group-hover:text-blue-900 oscuro:group-hover:text-blue-300 transition-colors">
                    Esta cuota tiene ajustes de valor
                  </p>
                  <p class="text-xs text-blue-600 oscuro:text-blue-300 mt-0.5">
                    Haz clic para ver el historial completo de cambios
                  </p>
                </div>
              </div>
              <ChevronRightIcon class="w-5 h-5 text-blue-600 oscuro:text-blue-300 group-hover:text-blue-700 oscuro:group-hover:text-blue-300 group-hover:translate-x-1 transition-all flex-shrink-0" />
            </button>
          </div>

          <!-- Periodicidad y descripción -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="bg-gradient-to-br from-purple-50 oscuro:from-purple-500/15 to-indigo-50 oscuro:to-indigo-500/10 p-5 rounded-xl border border-purple-200 oscuro:border-purple-500/30 shadow-sm">
              <div class="flex items-center gap-3 mb-2">
                <span class="text-2xl">{{ (cuotaDetalle.quincena === 1 || cuotaDetalle.quincena === 2) ? '🗓️' : '📅' }}</span>
                <p class="text-xs text-texto-suave font-medium">Periodicidad</p>
              </div>
              <p class="text-lg font-bold text-texto">
                {{ (cuotaDetalle.quincena === 1 || cuotaDetalle.quincena === 2) ? `Quincenal - Q${cuotaDetalle.quincena}` : 'Mensual' }}
              </p>
            </div>
            <div class="bg-gradient-to-br from-blue-50 oscuro:from-blue-500/15 to-cyan-50 oscuro:to-cyan-500/10 p-5 rounded-xl border border-blue-200 oscuro:border-blue-500/30 shadow-sm">
              <div class="flex items-center gap-3 mb-2">
                <DocumentTextIcon class="w-5 h-5 text-blue-500" />
                <p class="text-xs text-texto-suave font-medium">Descripción</p>
              </div>
              <p class="text-lg font-semibold text-texto">{{ cuotaDetalle.descripcion && !tieneAjuste(cuotaDetalle) ? cuotaDetalle.descripcion : 'Cuota' }}</p>
            </div>
          </div>

          <!-- Información del socio -->
          <div class="bg-gradient-to-br from-superficie-suave to-superficie-hundida p-5 rounded-xl border border-borde shadow-sm">
            <p class="text-xs text-texto-suave font-medium mb-3">Información del Socio</p>
            <div class="space-y-2">
              <div class="flex items-center gap-3">
                <UserIcon class="w-5 h-5 text-texto-tenue" />
                <div>
                  <p class="text-xs text-texto-suave">Nombre</p>
                  <p class="font-semibold text-texto">{{ cuotaDetalle.socio_natillera?.socio?.nombre || 'N/A' }}</p>
                </div>
              </div>
              <div v-if="cuotaDetalle.socio_natillera?.socio?.telefono" class="flex items-center gap-3">
                <PhoneIcon class="w-5 h-5 text-texto-tenue" />
                <div>
                  <p class="text-xs text-texto-suave">Teléfono</p>
                  <p class="font-semibold text-texto">{{ cuotaDetalle.socio_natillera?.socio?.telefono }}</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Historial de Pagos -->
          <div v-if="(cuotaDetalle.valor_pagado > 0 || cuotaDetalle.codigo_comprobante) && (historialPagosCuota.length > 0 || cargandoHistorialPagos)" class="bg-gradient-to-br from-indigo-50 oscuro:from-indigo-500/15 via-purple-50 oscuro:via-purple-500/10 to-pink-50 oscuro:to-pink-500/10 p-3 sm:p-5 rounded-xl border border-indigo-200 oscuro:border-indigo-500/30 shadow-sm">
            <div class="flex items-center gap-2 sm:gap-3 mb-3 sm:mb-4">
              <div class="w-9 h-9 sm:w-10 sm:h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-md flex-shrink-0">
                <ClockIcon class="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </div>
              <div class="min-w-0 flex-1">
                <p class="text-sm font-bold text-texto">Historial de Pagos</p>
                <p class="text-xs text-texto-secundario">Registro completo de pagos realizados</p>
              </div>
            </div>

            <!-- Loading state -->
            <CargaCaja v-if="cargandoHistorialPagos" texto="Cargando historial de pagos" />

            <!-- Lista de pagos -->
            <div v-else-if="historialPagosCuota.length > 0" class="space-y-2 sm:space-y-3">
              <div
                v-for="(pago, index) in historialPagosCuota"
                :key="index"
                :class="[
                  'p-3 sm:p-4 rounded-lg border-2 transition-all',
                  pago.es_actual
                    ? 'bg-gradient-to-br from-green-50 oscuro:from-green-500/15 to-emerald-50 oscuro:to-emerald-500/10 border-green-300 oscuro:border-green-500/30 shadow-md'
                    : pago.es_modificacion
                    ? 'bg-gradient-to-br from-orange-50 oscuro:from-orange-500/15 to-amber-50 oscuro:to-amber-500/10 border-orange-300 oscuro:border-orange-500/30 shadow-md'
                    : 'bg-superficie-tarjeta border-indigo-200 oscuro:border-indigo-500/30 shadow-sm hover:shadow-md'
                ]"
              >
                <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div class="flex-1 min-w-0">
                    <div class="flex flex-wrap items-start gap-2 mb-2">
                      <div
                        :class="[
                          'w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center flex-shrink-0',
                          pago.es_actual
                            ? 'bg-gradient-to-br from-green-500 to-emerald-600'
                            : pago.es_modificacion
                            ? 'bg-gradient-to-br from-orange-500 to-amber-600'
                            : 'bg-gradient-to-br from-indigo-500 to-purple-600'
                        ]"
                      >
                        <CheckCircleIcon class="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                      </div>
                      <div class="flex-1 min-w-0">
                        <p
                          :class="[
                            'text-xs sm:text-sm font-bold',
                            pago.es_actual ? 'text-green-700 oscuro:text-green-300' : pago.es_modificacion ? 'text-orange-700 oscuro:text-orange-300' : 'text-texto'
                          ]"
                        >
                          {{ pago.es_actual ? 'Pago Actual' : pago.es_modificacion ? 'Pago Modificado' : 'Pago Anterior' }}
                        </p>
                        <p v-if="pago.codigo_comprobante" class="text-xs font-mono text-texto-secundario mt-0.5 break-all">
                          Código: {{ pago.codigo_comprobante }}
                        </p>
                        <p v-if="pago.es_modificacion && pago.codigo_nuevo" class="text-xs text-orange-600 oscuro:text-orange-300 mt-1 font-semibold break-all">
                          → Modificado a código: {{ pago.codigo_nuevo }}
                        </p>
                        <!-- Forma de pago: badge diferenciador -->
                        <p class="text-xs text-texto-secundario mt-1 flex items-center gap-1.5 flex-wrap">
                          <span class="font-medium text-texto-medio">Forma de pago:</span>
                          <span
                            v-if="pago.forma_pago"
                            :class="[
                              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold border',
                              (pago.forma_pago || '').toLowerCase() === 'transferencia'
                                ? 'bg-blue-100 oscuro:bg-blue-500/15 text-blue-800 oscuro:text-blue-300 border-blue-200 oscuro:border-blue-500/30'
                                : (pago.forma_pago || '').toLowerCase() === 'tarjeta'
                                ? 'bg-slate-100 oscuro:bg-superficie-hundida text-slate-700 oscuro:text-texto-medio border-slate-200 oscuro:border-borde'
                                : 'bg-green-100 oscuro:bg-green-500/15 text-green-800 oscuro:text-green-300 border-green-200 oscuro:border-green-500/30'
                            ]"
                          >
                            <BanknotesIcon v-if="(pago.forma_pago || '').toLowerCase() === 'efectivo'" class="w-3.5 h-3.5" />
                            <BuildingOffice2Icon v-else-if="(pago.forma_pago || '').toLowerCase() === 'transferencia'" class="w-3.5 h-3.5" />
                            <CreditCardIcon v-else-if="(pago.forma_pago || '').toLowerCase() === 'tarjeta'" class="w-3.5 h-3.5" />
                            <span class="capitalize">{{ (pago.forma_pago || 'efectivo').toLowerCase() === 'transferencia' ? 'Transferencia' : (pago.forma_pago || '').toLowerCase() === 'tarjeta' ? 'Tarjeta' : 'Efectivo' }}</span>
                          </span>
                          <span v-else class="text-texto-tenue">—</span>
                        </p>
                      </div>
                    </div>

                    <!-- Si es una modificación, mostrar antes y después -->
                    <div v-if="pago.es_modificacion" class="mt-2 sm:mt-3 p-2 sm:p-3 bg-orange-50 oscuro:bg-orange-500/15 border border-orange-200 oscuro:border-orange-500/30 rounded-lg">
                      <p class="text-xs font-semibold text-orange-800 oscuro:text-orange-300 mb-2">Detalle de la Modificación</p>
                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
                        <div>
                          <p class="text-xs text-texto-secundario mb-1">Valor Anterior</p>
                          <p class="text-sm font-bold text-texto-medio">
                            ${{ formatMoney(pago.valor_pagado) }}
                          </p>
                        </div>
                        <div>
                          <p class="text-xs text-texto-secundario mb-1">Valor Nuevo</p>
                          <p class="text-sm font-bold text-orange-700 oscuro:text-orange-300">
                            ${{ formatMoney(pago.valor_nuevo) }}
                          </p>
                        </div>
                      </div>
                      <div class="mt-2 pt-2 border-t border-orange-200 oscuro:border-orange-500/30">
                        <p class="text-xs text-texto-suave mb-1">Fecha de Modificación</p>
                        <p class="text-xs font-semibold text-texto-medio">
                          {{ formatDate(pago.fecha_actualizacion) }} {{ formatTime(pago.fecha_actualizacion) }}
                        </p>
                      </div>
                    </div>

                    <!-- Si no es modificación, mostrar información normal -->
                    <div v-else class="mt-2 sm:mt-3 space-y-2 sm:space-y-3">
                      <!-- Pago actual: desglose cuota + sanción + actividades -->
                      <div v-if="pago.es_actual && cuotaDetalle" class="p-2 sm:p-3 rounded-lg bg-superficie-tarjeta/80 border border-green-200/60 oscuro:border-green-500/30 space-y-2">
                        <p class="text-xs font-semibold text-texto-medio mb-2">Desglose del pago</p>
                        <div class="flex justify-between text-xs sm:text-sm gap-2">
                          <span class="text-texto-secundario">Cuota</span>
                          <span class="font-semibold text-texto shrink-0">${{ formatMoney(cuotaDetalle.valor_pagado || 0) }}</span>
                        </div>
                        <div v-if="(cuotaDetalle.valor_pagado_sancion || 0) > 0" class="flex justify-between text-xs sm:text-sm gap-2">
                          <span class="text-texto-secundario">Sanción / multa</span>
                          <span class="font-semibold text-red-700 oscuro:text-red-300 shrink-0">${{ formatMoney(cuotaDetalle.valor_pagado_sancion || 0) }}</span>
                        </div>
                        <template v-if="getDesgloseActividadesCuota(cuotaDetalle).total > 0">
                          <div v-for="(item, idx) in getDesgloseActividadesCuota(cuotaDetalle).items" :key="idx" class="flex justify-between text-xs sm:text-sm gap-2">
                            <span class="text-texto-secundario truncate min-w-0">{{ item.nombre }}</span>
                            <span class="font-semibold text-purple-700 oscuro:text-purple-300 shrink-0">${{ formatMoney(item.valor) }}</span>
                          </div>
                        </template>
                        <div class="flex justify-between text-xs sm:text-sm pt-2 border-t border-green-200/60 oscuro:border-green-500/30 gap-2">
                          <span class="font-bold text-texto">Total pagado</span>
                          <span class="font-bold text-green-700 oscuro:text-green-300 shrink-0">${{ formatMoney(getTotalPagadoConActividadesSocio(cuotaDetalle)) }}</span>
                        </div>
                      </div>
                      <!-- Pago no actual: solo valor y fecha -->
                      <div v-if="!pago.es_actual" class="flex flex-col sm:flex-row sm:justify-between gap-2 text-xs sm:text-sm">
                        <div>
                          <p class="text-xs text-texto-suave mb-0.5">Valor Pagado</p>
                          <p class="text-base sm:text-lg font-bold text-texto-medio">${{ formatMoney(pago.valor_pagado) }}</p>
                        </div>
                        <div>
                          <p class="text-xs text-texto-suave mb-0.5">Fecha</p>
                          <p class="text-xs sm:text-sm font-semibold text-texto-medio">{{ formatDate(pago.fecha_actualizacion) }}</p>
                          <p class="text-xs text-texto-suave mt-0.5">{{ formatTime(pago.fecha_actualizacion) }}</p>
                        </div>
                      </div>
                      <!-- Fecha cuando es pago actual -->
                      <div v-if="pago.es_actual" class="pt-1">
                        <p class="text-xs text-texto-suave mb-0.5">Fecha</p>
                        <p class="text-xs sm:text-sm font-semibold text-texto-medio">{{ formatDate(pago.fecha_actualizacion) }} {{ formatTime(pago.fecha_actualizacion) }}</p>
                      </div>
                    </div>
                  </div>
                  <button
                    v-if="pago.codigo_comprobante"
                    @click="reenviarComprobantePorCodigo(pago.codigo_comprobante, pago.valor_pagado)"
                    class="w-full sm:w-auto px-3 py-2 bg-indigo-100 oscuro:bg-indigo-500/15 hover:bg-indigo-200 oscuro:hover:bg-indigo-500/25 text-indigo-700 oscuro:text-indigo-300 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 flex-shrink-0 order-first sm:order-none sm:mt-0"
                    title="Ver/Reenviar comprobante"
                  >
                    <ArrowPathIcon class="w-4 h-4" />
                    Ver
                  </button>
                </div>
              </div>
            </div>

            <!-- Empty state -->
            <div v-else class="text-center py-4 sm:py-6">
              <p class="text-xs sm:text-sm text-texto-suave">No hay historial de pagos disponible</p>
            </div>
          </div>
        </div>

        <div
          v-show="hayNatiscrollModalDetalleCuota"
          class="pointer-events-none absolute inset-x-0 bottom-0 z-10"
          aria-hidden="true"
        >
          <div class="absolute inset-x-0 bottom-0 z-0 h-24 bg-gradient-to-t from-superficie-tarjeta/88 via-superficie-tarjeta/40 to-transparent" />
          <div class="relative z-[2] flex justify-center px-5 pb-3 pt-10">
            <div class="desliza-modal-hint inline-flex max-w-[min(100%,17.5rem)] shrink-0 flex-row items-center gap-2.5 rounded-full border border-white/35 bg-[#1B5E37]/82 px-5 py-2.5 shadow-[0_8px_24px_-6px_rgba(27,94,55,0.45)] ring-1 ring-white/20 sm:max-w-[min(100%,19rem)] sm:gap-3 sm:px-6 sm:py-3">
              <p class="min-w-0 flex-1 text-left font-display text-[0.8125rem] font-semibold leading-snug text-white sm:text-sm">
                Desliza para ver más
              </p>
              <ChevronDownIcon class="desliza-modal-hint__chevron h-5 w-5 shrink-0 text-white/95" stroke-width="2.25" />
            </div>
          </div>
        </div>
      </div>

        <!-- Footer con acciones -->
        <div class="flex flex-shrink-0 gap-3 border-t border-borde bg-superficie-tarjeta px-6 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
          <button 
            type="button"
            @click="cerrarModalDetalleCuota"
            class="btn-modal-secondary flex-1"
          >
            Cerrar
          </button>
            <button
            type="button"
            v-if="(cuotaDetalle?.estadoReal || cuotaDetalle?.estado) !== 'pagada'"
            @click="abrirModalPago(cuotaDetalle)"
            class="btn-modal-primary flex-1"
          >
            Registrar Pago
          </button>
          <button 
            type="button"
            v-if="(cuotaDetalle?.estadoReal || cuotaDetalle?.estado) === 'pagada' || (cuotaDetalle?.valor_pagado > 0 && cuotaDetalle?.valor_pagado < (cuotaDetalle?.valor_cuota || 0))"
            @click="reenviarComprobante(cuotaDetalle)"
            class="btn-modal-primary flex-1"
          >
            Reenviar Comprobante
          </button>
          <!-- Eliminar un pago registrado (solo admin). Acción destructiva: rojo, no verde marca. -->
          <button
            type="button"
            v-if="cuotaDetalle && puedeEliminarPago(cuotaDetalle)"
            @click="abrirModalEliminarPago(cuotaDetalle)"
            class="min-h-[48px] min-w-[48px] px-4 rounded-full border border-red-200 oscuro:border-red-500/30 bg-red-50 oscuro:bg-red-500/15 font-semibold text-red-700 oscuro:text-red-300 transition-all hover:bg-red-100 oscuro:hover:bg-red-500/15 active:bg-red-200 oscuro:active:bg-red-500/25 flex items-center justify-center touch-manipulation"
            title="Eliminar un pago registrado"
            aria-label="Eliminar un pago registrado"
          >
            <TrashIcon class="w-5 h-5" />
          </button>
        </div>
    </ModalWrapper>

    <!-- Modal: cuotas del periodo del socio — natillerapp-modals -->
    <ModalWrapper
      :show="!!modalCuotasSocio"
      :z-index="50"
      align="bottom"
      :persistent="true"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden overscroll-contain"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-lg max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="32rem"
      @close="cerrarModalCuotasSocio"
    >
      <!-- Cabecera móvil: fila -->
      <div class="flex-shrink-0 bg-[#1B5E37] text-white sm:hidden">
        <div class="flex items-center gap-2 pl-3 pr-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 min-h-[4.2rem]">
          <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
          <div class="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white shadow-sm ring-2 ring-white/30">
            <img
              v-if="socioCuotasSel"
              :src="getAvatarUrl(socioCuotasSel.socio?.nombre || socioCuotasSel.socioId, socioCuotasSel.socio?.avatar_seed, socioCuotasSel.socio?.avatar_style)"
              :alt="socioCuotasSel.socio?.nombre"
              class="h-full w-full object-cover"
            />
          </div>
          <div class="min-w-0 flex-1 text-left">
            <h3 class="truncate font-display text-base font-bold leading-tight text-white">
              {{ socioCuotasSel?.socio?.nombre || 'Socio' }}
            </h3>
            <p class="mt-0.5 text-[0.6875rem] leading-snug text-white/90">
              Cuotas de {{ mesSeleccionadoLabel }} {{ anioParaMes(mesSeleccionado) }}
            </p>
          </div>
          <!--
            Acciones del socio (no de una cuota) en la cabecera: en el cuerpo le quitaban alto
            y protagonismo a las cuotas. En móvil, solo icono; el área táctil es la del botón
            (44 px) y el círculo translúcido es lo que se ve.
          -->
          <button
            v-if="puedeEditarSocios && socioCuotasSel?.socioNatilleraId"
            type="button"
            class="group flex h-11 w-9 shrink-0 items-center justify-center text-white touch-manipulation [-webkit-tap-highlight-color:transparent] disabled:opacity-60"
            aria-label="Editar socio"
            title="Editar socio (cuota, periodicidad, datos)"
            :disabled="abriendoEdicionSocio"
            @click="abrirEditarSocio(socioCuotasSel.socioNatilleraId)"
          >
            <span class="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25 transition group-active:bg-white/25">
              <CargaBoton v-if="abriendoEdicionSocio" pequena />
              <PencilSquareIcon v-else class="h-4 w-4" aria-hidden="true" />
            </span>
          </button>
          <button
            v-if="socioCuotasSel?.socioNatilleraId"
            type="button"
            class="group flex h-11 w-9 shrink-0 items-center justify-center text-white touch-manipulation [-webkit-tap-highlight-color:transparent]"
            aria-label="Comprobante de varias cuotas"
            title="Comprobante de varias cuotas"
            @click="abrirComprobanteVariasDelSocio"
          >
            <span class="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25 transition group-active:bg-white/25">
              <ClipboardDocumentListIcon class="h-4 w-4" aria-hidden="true" />
            </span>
          </button>
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 touch-manipulation [-webkit-tap-highlight-color:transparent]"
            aria-label="Cerrar"
            @click="cerrarModalCuotasSocio"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>
      </div>
      <!-- Cabecera desktop: bloque centrado -->
      <div class="hidden sm:block flex-shrink-0 bg-[#1B5E37] text-white">
        <div class="flex items-start px-3 pb-5 pt-[max(1rem,env(safe-area-inset-top))]">
          <div class="w-11 shrink-0" aria-hidden="true" />
          <div class="flex min-w-0 flex-1 flex-col items-center px-2 text-center">
            <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
            <div class="flex h-[3.2rem] w-[3.2rem] shrink-0 items-center justify-center overflow-hidden rounded-full bg-white shadow-sm ring-2 ring-white/25">
              <img
                v-if="socioCuotasSel"
                :src="getAvatarUrl(socioCuotasSel.socio?.nombre || socioCuotasSel.socioId, socioCuotasSel.socio?.avatar_seed, socioCuotasSel.socio?.avatar_style)"
                :alt="socioCuotasSel.socio?.nombre"
                class="h-full w-full object-cover"
              />
            </div>
            <h3 class="mt-2 font-display text-lg font-bold leading-tight text-white">
              {{ socioCuotasSel?.socio?.nombre || 'Socio' }}
            </h3>
            <p class="mt-1 text-xs leading-snug text-white/90">
              Cuotas de {{ mesSeleccionadoLabel }} {{ anioParaMes(mesSeleccionado) }}
            </p>
            <!-- En escritorio sobra ancho para decir qué hace cada una. -->
            <div v-if="socioCuotasSel?.socioNatilleraId" class="mt-3 flex items-center justify-center gap-2">
              <button
                v-if="puedeEditarSocios"
                type="button"
                class="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/15 px-3 text-xs font-semibold text-white ring-1 ring-white/25 transition hover:bg-white/25 touch-manipulation disabled:opacity-60"
                title="Editar socio (cuota, periodicidad, datos)"
                :disabled="abriendoEdicionSocio"
                @click="abrirEditarSocio(socioCuotasSel.socioNatilleraId)"
              >
                <CargaBoton v-if="abriendoEdicionSocio" pequena />
                <PencilSquareIcon v-else class="h-3.5 w-3.5" aria-hidden="true" />
                Editar socio
              </button>
              <button
                type="button"
                class="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/15 px-3 text-xs font-semibold text-white ring-1 ring-white/25 transition hover:bg-white/25 touch-manipulation"
                @click="abrirComprobanteVariasDelSocio"
              >
                <ClipboardDocumentListIcon class="h-3.5 w-3.5" aria-hidden="true" />
                Comprobante de varias cuotas
              </button>
            </div>
          </div>
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 touch-manipulation [-webkit-tap-highlight-color:transparent]"
            aria-label="Cerrar"
            @click="cerrarModalCuotasSocio"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>
      </div>

      <!-- Cuerpo scrolleable + natiscroll -->
      <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-superficie-tarjeta">
        <div
          v-if="socioCuotasSel"
          ref="contenidoScrollCuotasSocioRef"
          class="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 pt-4 pb-[calc(max(1.5rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))] space-y-4 overscroll-contain [-webkit-overflow-scrolling:touch]"
          @scroll.passive="programarNatiscrollModalCuotasSocio"
        >
          <!-- Resumen del mes: una tira compacta. El protagonista de la vista son las
               tarjetas de cada cuota, así que el total informa sin robarles peso. -->
          <div class="flex items-center justify-between gap-3 rounded-xl bg-superficie-suave px-4 py-2.5">
            <div class="flex items-baseline gap-2 min-w-0">
              <span class="text-[11px] font-bold uppercase tracking-wide text-texto-tenue">
                {{ socioCuotasSel.totalAPagar > 0 ? 'Falta' : 'Al día' }}
              </span>
              <span
                class="text-base font-bold leading-none tabular-nums"
                :class="socioCuotasSel.totalAPagar > 0 ? 'text-red-700 oscuro:text-red-300' : 'text-green-600 oscuro:text-green-300'"
              >
                ${{ formatMoney(socioCuotasSel.totalAPagar > 0 ? socioCuotasSel.totalAPagar : socioCuotasSel.pagado) }}
              </span>
            </div>
            <div class="flex-shrink-0 text-right text-[11px] font-semibold leading-tight">
              <p :class="socioCuotasSel.pagado > 0 ? 'text-green-700 oscuro:text-green-300' : 'text-texto-tenue'">
                <template v-if="socioCuotasSel.pagado > 0">Pagó ${{ formatMoney(socioCuotasSel.pagado) }}</template>
                <template v-else>Sin abonos</template>
              </p>
              <p class="tabular-nums text-texto-tenue">de ${{ formatMoney(socioCuotasSel.montoTotal) }}</p>
            </div>
          </div>

          <!-- Qué es esta lista. Sin esto, quien abre la modal y solo ve «Cuota» no sabe
               que aquí van a salir también las actividades y las cuotas de préstamo:
               `getConceptosCuota` los añade solo cuando el socio los tiene. -->
          <p class="flex items-start gap-2 rounded-xl border border-[#1B5E37]/10 oscuro:border-marca-tinta/10 bg-marca-suave px-3 py-2.5 text-xs leading-snug text-marca-tinta">
            <InformationCircleIcon class="mt-0.5 h-4 w-4 flex-shrink-0" />
            <span>
              Todo lo que debe este mes.
              <template v-if="socioTieneConceptosExtra">Incluye actividades y cuotas de préstamo.</template>
              <template v-else>Si llega a tener actividades o cuotas de préstamo, salen aquí también.</template>
            </span>
          </p>

          <!-- Cuotas del periodo (1ª / 2ª quincena o mensual). Tocar: editar si ya tiene pago, registrar si no. -->
          <div
            v-for="(cuota, indiceCuota) in socioCuotasSel.cuotas"
            :key="cuota.id"
            :data-guia-cuota-socio="cuota.id"
            @click="abrirAccionCuotaDesdeSocio(cuota)"
            class="overflow-hidden rounded-[var(--radius-lg)] border border-l-4 border-[color:var(--surface-divider)] bg-superficie-tarjeta shadow-[var(--shadow-sm)]"
            :class="[ACENTO_CUOTA[tonoCuota(cuota)].franja, !esVisor ? 'cursor-pointer hover:shadow-[var(--shadow-md)] transition-shadow' : '']"
            style="touch-action: manipulation;"
          >
            <!-- Cabecera teñida: es lo que hace que una quincena se distinga de la otra de un vistazo -->
            <div
              class="flex items-center justify-between gap-2 border-b px-4 py-3"
              :class="[
                (cuota.estadoReal || cuota.estado) === 'pagada' ? 'bg-green-50 oscuro:bg-green-500/15 border-green-100 oscuro:border-green-500/30' :
                (cuota.estadoReal || cuota.estado) === 'mora' ? 'bg-red-50 oscuro:bg-red-500/15 border-red-100 oscuro:border-red-500/30' :
                tienePagoParcialCuota(cuota) ? 'bg-violet-50 oscuro:bg-violet-500/15 border-violet-100 oscuro:border-violet-500/30' :
                (cuota.estadoReal || cuota.estado) === 'programada' ? 'bg-slate-50 oscuro:bg-superficie-suave border-slate-100 oscuro:border-borde-suave' :
                'bg-orange-50 oscuro:bg-orange-500/15 border-orange-100 oscuro:border-orange-500/30'
              ]"
            >
              <!-- Número de la cuota: con dos o tres tarjetas del mismo color, el número es lo
                   que deja decir «la segunda» sin leer fechas. -->
              <span
                v-if="socioCuotasSel.cuotas.length > 1"
                class="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full font-display text-xs font-bold tabular-nums text-white"
                :class="ACENTO_CUOTA[tonoCuota(cuota)].numero"
                aria-hidden="true"
              >{{ indiceCuota + 1 }}</span>
              <div class="min-w-0 flex-1">
                <p
                  class="truncate text-base font-bold leading-tight"
                  :class="[
                    (cuota.estadoReal || cuota.estado) === 'pagada' ? 'text-green-900 oscuro:text-green-300' :
                    (cuota.estadoReal || cuota.estado) === 'mora' ? 'text-red-900 oscuro:text-red-300' :
                    tienePagoParcialCuota(cuota) ? 'text-violet-900 oscuro:text-violet-300' :
                    (cuota.estadoReal || cuota.estado) === 'programada' ? 'text-slate-800 oscuro:text-texto' :
                    'text-orange-900 oscuro:text-orange-300'
                  ]"
                >
                  {{ getPeriodoCuotaLabel(cuota) }}
                </p>
                <p
                  class="mt-0.5 text-[11.5px] font-semibold"
                  :class="(cuota.estadoReal || cuota.estado) === 'mora' ? 'text-red-700 oscuro:text-red-300' : 'text-texto-suave'"
                >
                  {{ (cuota.estadoReal || cuota.estado) === 'mora' ? 'Venció el' : 'Vence el' }}
                  {{ formatDate(cuota.fecha_vencimiento || cuota.fecha_limite) }}
                </p>
              </div>
              <div class="flex items-center gap-1.5 flex-shrink-0">
                <span
                  class="ds-badge"
                  :class="[
                    (cuota.estadoReal || cuota.estado) === 'pagada' ? 'ds-badge--success' :
                    (cuota.estadoReal || cuota.estado) === 'mora' ? 'ds-badge--danger' :
                    tienePagoParcialCuota(cuota) ? 'ds-badge--warning' :
                    (cuota.estadoReal || cuota.estado) === 'programada' ? 'ds-badge--muted' :
                    'ds-badge--warning'
                  ]"
                >
                  {{ (cuota.estadoReal || cuota.estado) === 'pagada' ? 'Pagada' :
                     (cuota.estadoReal || cuota.estado) === 'mora' ? (tienePagoParcialCuota(cuota) ? 'En mora · parcial' : 'En Mora') :
                     tienePagoParcialCuota(cuota) ? 'Parcial' :
                     (cuota.estadoReal || cuota.estado) === 'programada' ? 'Programada' : 'Pendiente' }}
                </span>
                <ChevronRightIcon
                  v-if="!esVisor"
                  class="w-4 h-4 text-texto-tenue"
                />
              </div>
            </div>

            <!-- Cuerpo de la tarjeta -->
            <div class="px-4 pb-4 pt-3">

            <!-- Conceptos: de los pendientes se muestra lo que FALTA; de los saldados, lo que
                 se PAGÓ. Antes un concepto saldado solo decía «pagada», y entonces no había
                 forma de saber cuánto había costado cada cosa una vez cobrada: el total de
                 abajo era la única cifra y no se podía desglosar. La palabra se conserva
                 debajo del importe para que no se confunda con una deuda.
                 Renglones como los del comprobante: concepto, puntos guía e importe, para
                 recorrer la columna de cifras sin perder a qué corresponde cada una. -->
            <div v-if="getConceptosCuota(cuota).length" class="flex flex-col gap-1.5">
              <div v-for="(concepto, i) in getConceptosCuota(cuota)" :key="i">
              <component
                :is="tieneDesgloseMulta(concepto, cuota) ? 'button' : 'div'"
                :type="tieneDesgloseMulta(concepto, cuota) ? 'button' : undefined"
                :aria-expanded="tieneDesgloseMulta(concepto, cuota) ? multasDesplegadas.has(cuota.id) : undefined"
                class="flex w-full items-center gap-2.5 text-left"
                :class="tieneDesgloseMulta(concepto, cuota) ? 'touch-manipulation -my-1 py-1 rounded-lg active:bg-superficie-suave' : ''"
                @click.stop="tieneDesgloseMulta(concepto, cuota) && alternarDesgloseMulta(cuota.id)"
              >
                <CheckCircleIcon v-if="concepto.saldado" class="h-3.5 w-3.5 flex-shrink-0 text-green-600 oscuro:text-green-300" />
                <span v-else class="h-[7px] w-[7px] flex-shrink-0 rounded-full" :class="concepto.dot" />

                <span class="min-w-0 max-w-[65%] shrink">
                  <span
                    class="flex items-center gap-1 truncate text-[0.8125rem] font-medium"
                    :class="concepto.saldado ? 'text-texto-suave' : 'text-texto-medio'"
                  >
                    {{ concepto.etiqueta }}
                    <ChevronDownIcon
                      v-if="tieneDesgloseMulta(concepto, cuota)"
                      class="h-3.5 w-3.5 flex-shrink-0 text-texto-tenue transition-transform duration-200"
                      :class="multasDesplegadas.has(cuota.id) ? 'rotate-180' : ''"
                    />
                  </span>
                  <!-- Abono a medias: era tanto, pagó tanto. Lo que falta va a la derecha. -->
                  <span v-if="concepto.parcial" class="mt-0.5 block truncate text-[11px] font-medium tabular-nums text-texto-tenue">
                    de ${{ formatMoney(concepto.total) }} · pagó
                    <span class="font-semibold text-green-700 oscuro:text-green-300">${{ formatMoney(concepto.abonado) }}</span>
                  </span>
                </span>

                <span class="min-w-3 flex-1 self-center border-b border-dotted border-borde-fuerte" aria-hidden="true" />

                <span v-if="concepto.saldado" class="flex-shrink-0 text-right">
                  <span class="block text-sm font-bold tabular-nums text-green-700 oscuro:text-green-300">
                    ${{ formatMoney(concepto.abonado) }}
                  </span>
                  <span class="block text-[10px] font-semibold uppercase tracking-wide text-green-600 oscuro:text-green-300">
                    pagada
                  </span>
                </span>
                <span
                  v-else
                  class="flex-shrink-0 text-sm font-bold tabular-nums"
                  :class="concepto.valor"
                >
                  ${{ formatMoney(concepto.falta) }}
                </span>
              </component>

              <!-- Desglose de la multa: de cuándo a cuándo corrió y de qué se compone.
                   Sin esto, un importe de multa es un número sin defensa posible. -->
              <div
                v-if="tieneDesgloseMulta(concepto, cuota) && multasDesplegadas.has(cuota.id)"
                class="ml-6 mt-2 rounded-xl border border-red-200/70 oscuro:border-red-500/30 bg-red-50/60 oscuro:bg-red-500/15 px-3 py-2.5"
                @click.stop
              >
                <!-- Todo en dos columnas: concepto a la izquierda, cifra a la derecha.
                     El contexto de cada línea va debajo, en gris y telegráfico, para poder
                     recorrer la columna de importes sin leer nada. -->
                <div class="flex items-baseline justify-between gap-2">
                  <span class="text-[11px] font-semibold text-red-900 oscuro:text-red-300">
                    {{ fechaCortaMulta(getRangoMoraCuota(cuota).desde) }}
                    <span class="font-normal text-red-800/70 oscuro:text-red-300/70 oscuro:text-red-300">→</span>
                    {{ fechaCortaMulta(getRangoMoraCuota(cuota).hasta) }}
                    <span v-if="getRangoMoraCuota(cuota).enCurso" class="font-normal text-red-700/70 oscuro:text-red-300/70 oscuro:text-red-300">(hoy)</span>
                  </span>
                  <span class="flex-shrink-0 text-[11px] font-medium text-red-800/80 oscuro:text-red-300/80 oscuro:text-red-300 tabular-nums">
                    {{ getRangoMoraCuota(cuota).dias }}
                    {{ getRangoMoraCuota(cuota).dias === 1 ? 'día' : 'días' }}
                  </span>
                </div>

                <ul class="mt-2 space-y-1.5 border-t border-red-200/70 oscuro:border-red-500/30 pt-2">
                  <template
                    v-for="(item, idx) in getDesgloseMulta(cuota, socioCuotasSel?.cuotas).items"
                    :key="idx"
                  >
                    <li>
                      <div class="flex items-baseline justify-between gap-2">
                        <span class="min-w-0 truncate text-[11px] text-texto-medio">{{ item.nombre }}</span>
                        <span class="flex-shrink-0 text-[11px] font-semibold tabular-nums text-red-800 oscuro:text-red-300">
                          ${{ formatMoney(item.valor) }}
                        </span>
                      </div>
                      <!-- Cómo se llegó a esa cifra: periodos y tramo, sin frases. -->
                      <p v-if="item.rango" class="text-[10px] tabular-nums text-texto-suave">
                        {{ item.rango.periodos }} × ${{ formatMoney(item.rango.valorPeriodo) }}
                        · {{ fechaCortaMulta(item.rango.desde) }} → {{ fechaCortaMulta(item.rango.hasta) }}
                      </p>
                      <p v-else-if="item.textoDetalle" class="text-[10px] text-texto-suave">
                        {{ item.textoDetalle }}
                      </p>
                    </li>
                  </template>
                </ul>

                <div class="mt-1.5 flex items-baseline justify-between gap-2 border-t border-red-200/70 oscuro:border-red-500/30 pt-1.5">
                  <span class="text-[11px] font-bold uppercase tracking-wide text-red-900 oscuro:text-red-300">Total</span>
                  <span class="text-xs font-bold tabular-nums text-red-800 oscuro:text-red-300">
                    ${{ formatMoney(getDesgloseMulta(cuota, socioCuotasSel?.cuotas).total) }}
                  </span>
                </div>

                <p v-if="getReglaMultaTexto()" class="mt-1.5 text-[10px] text-texto-tenue">
                  {{ getReglaMultaTexto() }}
                </p>
              </div>
              </div>
            </div>

            <!--
              Talón del ticket. La perforación (línea punteada con muescas a los lados) corta
              la tarjeta en dos: arriba el desglose, abajo el resultado. El talón tiene su propio
              fondo y ocupa todo el ancho, sin esquinas ni borde propios: así el total se lee como
              la parte final del ticket y no como un botón más.
            -->
            <div class="-mx-4 -mb-4 mt-3 bg-superficie-suave">
              <div class="relative h-0" aria-hidden="true">
                <span class="absolute inset-x-3 top-0 border-t-2 border-dashed border-borde-fuerte/70" />
                <span class="absolute -left-2.5 -top-2.5 h-5 w-5 rounded-full border border-[color:var(--surface-divider)] bg-superficie-tarjeta" />
                <span class="absolute -right-2.5 -top-2.5 h-5 w-5 rounded-full border border-[color:var(--surface-divider)] bg-superficie-tarjeta" />
              </div>

              <div class="px-4 pb-4 pt-3.5">
                <!-- Mismo renglón que el desglose y a la misma escala, pero resaltado como una
                     línea marcada en el recibo: fondo suave del color del estado y barra a la
                     izquierda. Sin borde completo ni icono, para no parecer un botón. -->
                <div
                  class="flex items-center gap-2.5 rounded-lg border-l-[3px] px-3 py-2"
                  :class="RESALTE_TOTAL[resalteTotalCuota(cuota)].fila"
                >
                  <span
                    class="flex-shrink-0 text-[0.8125rem] font-bold"
                    :class="RESALTE_TOTAL[resalteTotalCuota(cuota)].texto"
                  >
                    {{ getTotalAPagarConActividadesSocio(cuota) <= 0 ? 'Total pagado' : 'Total a pagar' }}
                  </span>
                  <span
                    class="min-w-3 flex-1 self-center border-b border-dotted"
                    :class="RESALTE_TOTAL[resalteTotalCuota(cuota)].puntos"
                    aria-hidden="true"
                  />
                  <span
                    class="flex-shrink-0 text-sm font-extrabold tabular-nums"
                    :class="RESALTE_TOTAL[resalteTotalCuota(cuota)].texto"
                  >
                    ${{ formatMoney(getTotalAPagarConActividadesSocio(cuota) > 0
                      ? getTotalAPagarConActividadesSocio(cuota)
                      : getTotalPagadoConActividadesSocio(cuota)) }}
                  </span>
                </div>
                <p
                  v-if="getTotalAPagarConActividadesSocio(cuota) > 0 && getTotalPagadoConActividadesSocio(cuota) > 0"
                  class="mt-1 px-3 text-[11px] font-medium tabular-nums text-texto-tenue"
                >
                  de ${{ formatMoney(getTotalAPagarConActividadesSocio(cuota) + getTotalPagadoConActividadesSocio(cuota)) }} · pagó
                  <span class="font-semibold text-green-700 oscuro:text-green-300">${{ formatMoney(getTotalPagadoConActividadesSocio(cuota)) }}</span>
                </p>
                <!-- Lo pagado por encima de la cuota: va aparte del total porque no es deuda ni la completa -->
                <p
                  v-if="(Number(cuota.valor_ahorro_adicional) || 0) > 0"
                  class="mt-1 flex items-center gap-1 px-3 text-[11px] font-semibold tabular-nums text-natillera-700 oscuro:text-natillera-300"
                >
                  <BanknotesIcon class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  + ${{ formatMoney(cuota.valor_ahorro_adicional) }} de ahorro adicional
                </p>

              <!-- Admin: activar/desactivar el cálculo de multa para esta cuota (solo raigo.16@gmail.com) -->
              <label
                v-if="esUsuarioAdmin && ((cuota.estadoReal || cuota.estado) === 'mora' || cuota.no_calcular_multa)"
                class="mt-3 flex items-center gap-2 text-xs text-amber-700 oscuro:text-amber-300 cursor-pointer"
                @click.stop
              >
                <input
                  type="checkbox"
                  :checked="!!cuota.no_calcular_multa"
                  @change="toggleNoCalcularMultaCuota(cuota)"
                  class="rounded border-amber-300 oscuro:border-amber-500/30 text-amber-600 oscuro:text-amber-300 focus:ring-amber-500"
                />
                <span>No calcular multa para esta cuota</span>
              </label>

              <!-- Acciones, por peso: Pagar es la principal (verde marca), Reenviar secundaria (tono
                   suave) y Eliminar, que se usa poco y es destructiva, solo un icono discreto.
                   Siempre una sola fila. Con cuota parcial salen Pagar y Reenviar a la vez: Reenviar
                   se queda en solo icono (como la papelera) para que todo quepa en una línea y la
                   tarjeta no crezca; «Pagar restante» toma el resto del ancho. -->
              <div
                v-if="(!esVisor && (cuota.estadoReal || cuota.estado) !== 'pagada') || (cuota.estadoReal || cuota.estado) === 'pagada' || tienePagoParcialCuota(cuota)"
                class="mt-3 flex gap-2"
              >
                <!-- Pagar (pendiente) o completar el pago (parcial). No aparece si ya está pagada. -->
                <button
                  v-if="!esVisor && (cuota.estadoReal || cuota.estado) !== 'pagada'"
                  type="button"
                  data-guia="pagar-cuota"
                  @click.stop="abrirPagoCuotaDesdeSocio(cuota)"
                  class="boton-cuota min-h-[44px] min-w-0 flex-1 pl-2.5 pr-4 py-2 bg-gradient-to-b from-[#24794A] to-[#1B5E37] hover:from-[#1F6C42] hover:to-[#174F2F] text-white text-sm font-bold rounded-xl ring-1 ring-inset ring-white/10 shadow-md shadow-[#1B5E37]/25 flex items-center justify-center gap-2 whitespace-nowrap"
                  style="touch-action: manipulation;"
                >
                  <!-- tema-fijo: círculo translúcido sobre el verde marca -->
                  <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15" aria-hidden="true">
                    <CurrencyDollarIcon class="w-4 h-4" />
                  </span>
                  <span>{{ tienePagoParcialCuota(cuota) ? 'Pagar restante' : 'Pagar' }}</span>
                </button>

                <!-- Reenviar comprobante (cuotas pagadas o con pago parcial) -->
                <button
                  v-if="(cuota.estadoReal || cuota.estado) === 'pagada' || tienePagoParcialCuota(cuota)"
                  type="button"
                  @click.stop="reenviarComprobante(cuota)"
                  class="boton-cuota min-h-[44px] bg-superficie-tarjeta text-marca-tinta border border-[#1B5E37]/25 oscuro:border-marca-tinta/30 hover:border-[#1B5E37]/50 hover:bg-marca-suave oscuro:hover:border-marca-tinta/60 text-sm font-bold rounded-xl shadow-sm flex items-center justify-center gap-2 whitespace-nowrap"
                  :class="!esVisor && tienePagoParcialCuota(cuota) && (cuota.estadoReal || cuota.estado) !== 'pagada'
                    ? 'h-11 w-11 flex-shrink-0'
                    : 'min-w-0 flex-1 pl-2.5 pr-3 sm:pr-4 py-2'"
                  style="touch-action: manipulation;"
                  title="Reenviar comprobante"
                  aria-label="Reenviar comprobante"
                >
                  <template v-if="!esVisor && tienePagoParcialCuota(cuota) && (cuota.estadoReal || cuota.estado) !== 'pagada'">
                    <ArrowPathIcon class="w-[1.125rem] h-[1.125rem]" />
                  </template>
                  <template v-else>
                    <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-marca-suave" aria-hidden="true">
                      <ArrowPathIcon class="w-4 h-4" />
                    </span>
                    <span>Reenviar comprobante</span>
                  </template>
                </button>

                <!-- Eliminar un pago registrado (admin de la natillera o superusuario) -->
                <button
                  v-if="puedeEliminarPago(cuota)"
                  type="button"
                  @click.stop="abrirModalEliminarPago(cuota)"
                  class="boton-cuota h-11 w-11 flex-shrink-0 rounded-xl border border-borde bg-superficie-tarjeta shadow-sm text-texto-tenue hover:border-red-200 hover:bg-red-50 hover:text-red-600 active:bg-red-100 oscuro:hover:border-red-500/30 oscuro:hover:bg-red-500/15 oscuro:hover:text-red-300 flex items-center justify-center"
                  style="touch-action: manipulation;"
                  title="Eliminar un pago registrado"
                  aria-label="Eliminar un pago registrado"
                >
                  <TrashIcon class="w-[1.125rem] h-[1.125rem]" />
                </button>
              </div>
              </div>
            </div>

            </div>
          </div>

        </div>

        <!-- Natiscroll: «Desliza para ver más» -->
        <div
          v-show="hayNatiscrollModalCuotasSocio"
          class="pointer-events-none absolute inset-x-0 bottom-0 z-10"
          aria-hidden="true"
        >
          <div class="absolute inset-x-0 bottom-0 z-0 h-24 bg-gradient-to-t from-superficie-tarjeta/88 via-superficie-tarjeta/40 to-transparent" />
          <div class="relative z-[2] flex justify-center px-5 pb-3 pt-10">
            <div class="desliza-modal-hint inline-flex max-w-[min(100%,17.5rem)] shrink-0 flex-row items-center gap-2.5 rounded-full border border-white/35 bg-[#1B5E37]/82 px-5 py-2.5 shadow-[0_8px_24px_-6px_rgba(27,94,55,0.45)] ring-1 ring-white/20 sm:max-w-[min(100%,19rem)] sm:gap-3 sm:px-6 sm:py-3">
              <p class="min-w-0 flex-1 text-left font-display text-[0.8125rem] font-semibold leading-snug text-white sm:text-sm">
                Desliza para ver más
              </p>
              <ChevronDownIcon class="desliza-modal-hint__chevron h-5 w-5 shrink-0 text-white/95" stroke-width="2.25" />
            </div>
          </div>
        </div>
      </div>

      <!-- Sin pie de acciones: cada cuota lleva sus propios botones (Pagar, Reenviar, Eliminar)
           y la X de la cabecera cierra el modal. El scroll asume la safe-area inferior. -->
    </ModalWrapper>

    <!-- Modal Generar Cuotas — natillerapp-modals -->
    <ModalWrapper
      :show="!!modalGenerarCuotas"
      :z-index="50"
      align="bottom"
      :persistent="true"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden overscroll-contain"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-2xl max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="42rem"
      @close="requestCloseTopModal"
    >
      <div class="flex-shrink-0 bg-[#1B5E37] text-white sm:hidden">
        <div class="flex items-center gap-2 pl-3 pr-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 min-h-[4.2rem]">
          <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
            <PlusIcon class="h-5 w-5 text-[#1B5E37]" />
          </div>
          <div class="min-w-0 flex-1 text-left">
            <h3 class="font-display text-base font-bold leading-tight text-white">Generar cuotas del mes</h3>
            <p class="mt-0.5 text-[0.6875rem] leading-snug text-white/90">Fechas límite por quincena</p>
          </div>
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 touch-manipulation"
            aria-label="Cerrar"
            @click="requestCloseTopModal"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>
      </div>
      <div class="hidden sm:block flex-shrink-0 bg-[#1B5E37] text-white">
        <div class="flex items-start px-3 pb-5 pt-[max(1rem,env(safe-area-inset-top))]">
          <div class="w-11 shrink-0" aria-hidden="true" />
          <div class="flex min-w-0 flex-1 flex-col items-center px-2 text-center">
            <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
            <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
              <PlusIcon class="h-6 w-6 text-[#1B5E37]" />
            </div>
            <h3 class="mt-2 font-display text-lg font-bold leading-tight text-white">Generar cuotas del mes</h3>
            <p class="mt-1 text-xs leading-snug text-white/90">Define las fechas límite de pago para cada quincena</p>
          </div>
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 touch-manipulation"
            aria-label="Cerrar"
            @click="requestCloseTopModal"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>
      </div>

      <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-superficie-tarjeta">
        <div
          ref="scrollContainerGenerarCuotas"
          class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6 [-webkit-overflow-scrolling:touch]"
          @scroll.passive="programarNatiscrollModalGenerarCuotas"
        >
          <form id="formGenerarCuotasNatillerapp" class="space-y-6" @submit.prevent="handleGenerarCuotas">
            <!-- Tipo de generación -->
            <div>
              <label class="block text-sm font-semibold text-texto-medio mb-3">Generar cuotas para *</label>
              <div class="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  @click="formCuotas.tipoGeneracion = 'todos'; formCuotas.socioSeleccionado = null"
                  :class="[
                    'p-4 rounded-xl border-2 transition-all',
                    formCuotas.tipoGeneracion === 'todos'
                      ? 'bg-natillera-500 text-white border-natillera-600 shadow-md'
                      : 'bg-superficie-tarjeta text-texto-medio border-borde-fuerte hover:border-natillera-400'
                  ]"
                >
                  <div class="font-semibold">Todos los socios</div>
                  <div :class="['text-xs mt-1', formCuotas.tipoGeneracion === 'todos' ? 'text-white/90' : 'text-texto-suave']">
                    Todos los activos
                  </div>
                </button>
                <button
                  type="button"
                  @click="formCuotas.tipoGeneracion = 'unSocio'"
                  :class="[
                    'p-4 rounded-xl border-2 transition-all',
                    formCuotas.tipoGeneracion === 'unSocio'
                      ? 'bg-natillera-500 text-white border-natillera-600 shadow-md'
                      : 'bg-superficie-tarjeta text-texto-medio border-borde-fuerte hover:border-natillera-400'
                  ]"
                >
                  <div class="font-semibold">Un solo socio</div>
                  <div :class="['text-xs mt-1', formCuotas.tipoGeneracion === 'unSocio' ? 'text-white/90' : 'text-texto-suave']">
                    Socio específico
                  </div>
                </button>
              </div>
            </div>

            <!-- Selector de socio (solo si se selecciona "Un solo socio") -->
            <div v-if="formCuotas.tipoGeneracion === 'unSocio'" class="space-y-3">
              <label class="block text-sm font-semibold text-texto-medio">Seleccionar socio *</label>
              
              <!-- Barra de búsqueda: flex en vez de iconos `absolute` + translate, que en iOS
                   se descolocan cuando el teclado reordena el layout (manual iOS §5.2). -->
              <div class="flex items-center bg-superficie-tarjeta border-2 border-borde rounded-xl shadow-sm hover:shadow-md transition-all focus-within:ring-2 focus-within:ring-natillera-500/50 focus-within:border-natillera-500">
                <span class="pl-4 flex-shrink-0 text-texto-tenue pointer-events-none" aria-hidden="true">
                  <MagnifyingGlassIcon class="w-5 h-5" />
                </span>
                <input 
                  v-model="busquedaSocioCuotas"
                  type="text"
                  placeholder="Buscar socio por nombre..."
                  aria-label="Buscar socio por nombre"
                  class="flex-1 min-w-0 px-2 py-3 bg-transparent text-sm outline-none border-none focus:ring-0"
                />
                <button
                  v-if="busquedaSocioCuotas.trim()"
                  @click="busquedaSocioCuotas = ''"
                  type="button"
                  class="flex h-11 w-11 flex-shrink-0 items-center justify-center text-texto-tenue hover:text-texto-secundario rounded-lg transition-colors touch-manipulation"
                  aria-label="Limpiar búsqueda"
                >
                  <XMarkIcon class="w-4 h-4" />
                </button>
              </div>
              
              <!-- Lista de socios mejorada -->
              <div class="bg-superficie-tarjeta border-2 border-borde rounded-xl overflow-hidden shadow-sm">
                <div class="max-h-72 overflow-y-auto p-2 space-y-2">
                  <button 
                    v-for="socio in sociosFiltradosCuotas" 
                    :key="socio.id"
                    type="button"
                    @click="seleccionarSocio(socio.id)"
                    :class="[
                      'w-full flex items-center gap-3 p-3 rounded-xl transition-all text-left group',
                      formCuotas.socioSeleccionado === socio.id
                        ? 'bg-gradient-to-r from-natillera-50 oscuro:from-natillera-500/15 to-emerald-50 oscuro:to-emerald-500/10 border-2 border-natillera-500 shadow-md'
                        : 'bg-superficie-suave hover:bg-superficie-hundida border-2 border-transparent hover:border-natillera-200 oscuro:hover:border-natillera-500/30'
                    ]"
                  >
                    <div class="relative flex-shrink-0">
                      <img 
                        :src="getAvatarUrl(socio.socio?.nombre || socio.id, socio.socio?.avatar_seed, socio.socio?.avatar_style)" 
                        :alt="socio.socio?.nombre"
                        class="w-12 h-12 rounded-xl border-2 transition-all"
                        :class="formCuotas.socioSeleccionado === socio.id ? 'border-natillera-500 shadow-md' : 'border-borde group-hover:border-natillera-300 oscuro:group-hover:border-natillera-500/30'"
                      />
                      <div 
                        v-if="formCuotas.socioSeleccionado === socio.id"
                        class="absolute -bottom-1 -right-1 w-5 h-5 bg-natillera-500 rounded-full border-2 border-white oscuro:border-superficie-tarjeta flex items-center justify-center shadow-md"
                      >
                        <CheckIcon class="w-3 h-3 text-white" />
                      </div>
                    </div>
                    <div class="min-w-0 flex-1">
                      <p class="font-semibold text-texto-fuerte truncate">{{ socio.socio?.nombre }}</p>
                      <div class="flex items-center gap-2 mt-1">
                        <span class="text-xs font-medium text-texto-secundario">
                          ${{ formatMoney(socio.valor_cuota_individual) }}
                        </span>
                        <span class="text-gray-300 oscuro:text-texto-tenue">•</span>
                        <span 
                          :class="[
                            'text-xs font-semibold px-2 py-0.5 rounded-lg',
                            socio.periodicidad === 'quincenal' 
                              ? 'bg-purple-100 oscuro:bg-purple-500/15 text-purple-700 oscuro:text-purple-300 border border-purple-200 oscuro:border-purple-500/30' 
                              : 'bg-blue-100 oscuro:bg-blue-500/15 text-blue-700 oscuro:text-blue-300 border border-blue-200 oscuro:border-blue-500/30'
                          ]"
                        >
                          {{ socio.periodicidad === 'quincenal' ? 'Quincenal' : 'Mensual' }}
                        </span>
                      </div>
                    </div>
                  </button>
                  
                  <!-- Mensaje cuando no hay resultados -->
                  <div v-if="sociosFiltradosCuotas.length === 0" class="text-center py-8">
                    <div class="w-16 h-16 mx-auto mb-3 bg-superficie-hundida rounded-full flex items-center justify-center">
                      <MagnifyingGlassIcon class="w-8 h-8 text-texto-tenue" />
                    </div>
                    <p class="text-texto-suave font-medium">No se encontraron socios</p>
                    <p class="text-xs text-texto-tenue mt-1">Intenta con otro término de búsqueda</p>
                  </div>
                </div>
              </div>
            </div>

            <!-- Mes -->
            <div class="relative" ref="dropdownMesRef">
              <label class="block text-sm font-semibold text-texto-medio mb-2">Mes a generar *</label>
              <div class="relative">
                <div class="absolute left-4 top-1/2 -translate-y-1/2 text-natillera-500 z-10">
                  <CalendarIcon class="w-5 h-5" />
                </div>
                <button
                  type="button"
                  @click="dropdownMesAbierto = !dropdownMesAbierto"
                  class="w-full pl-12 pr-10 py-3 bg-superficie-tarjeta border-2 border-borde rounded-xl text-sm font-medium text-texto focus:ring-2 focus:ring-natillera-500/50 focus:border-natillera-500 transition-all shadow-sm hover:shadow-md cursor-pointer text-left flex items-center justify-between"
                >
                  <span class="flex items-center gap-2">
                    <span v-if="formCuotas.mes">{{ getMesEmoji(formCuotas.mes) }}</span>
                    <span>{{ mesesNatillera.find(m => m.value === formCuotas.mes)?.label || 'Seleccionar mes' }}</span>
                  </span>
                  <svg 
                    class="w-5 h-5 text-texto-tenue transition-transform duration-200"
                    :class="{ 'rotate-180': dropdownMesAbierto }"
                    fill="none" 
                    stroke="currentColor" 
                    viewBox="0 0 24 24"
                  >
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
                  </svg>
                </button>
                
                <!-- Dropdown de opciones -->
                <Transition
                  enter-active-class="transition duration-200 ease-out"
                  enter-from-class="opacity-0 scale-95 -translate-y-2"
                  enter-to-class="opacity-100 scale-100 translate-y-0"
                  leave-active-class="transition duration-150 ease-in"
                  leave-from-class="opacity-100 scale-100 translate-y-0"
                  leave-to-class="opacity-0 scale-95 -translate-y-2"
                >
                  <div
                    v-if="dropdownMesAbierto"
                    class="absolute z-50 w-full mt-2 bg-superficie-tarjeta border-2 border-borde rounded-xl shadow-xl overflow-hidden"
                  >
                    <div class="max-h-64 overflow-y-auto">
                      <button
                        v-for="mes in mesesNatillera"
                        :key="mes.value"
                        type="button"
                        @click="formCuotas.mes = mes.value; dropdownMesAbierto = false"
                        :class="[
                          'w-full px-4 py-3 flex items-center gap-3 text-left transition-colors',
                          formCuotas.mes === mes.value
                            ? 'bg-natillera-50 oscuro:bg-natillera-500/15 text-natillera-700 oscuro:text-natillera-300 font-semibold'
                            : 'text-texto-medio hover:bg-superficie-suave'
                        ]"
                      >
                        <span class="text-xl">{{ getMesEmoji(mes.value) }}</span>
                        <span class="flex-1">{{ mes.label }}</span>
                        <CheckIcon 
                          v-if="formCuotas.mes === mes.value"
                          class="w-5 h-5 text-natillera-600 oscuro:text-natillera-300"
                        />
                      </button>
                    </div>
                  </div>
                </Transition>
              </div>
            </div>

            <!-- Fechas de pago -->
            <div class="space-y-4">
              <div>
                <label class="block text-sm font-semibold text-texto-medio mb-3">Fechas Límite de Pago</label>
                <p v-if="periodicidadNatillera === 'mensual'" class="text-xs text-texto-suave mb-3">
                  Esta natillera está configurada como mensual
                </p>
                <p v-else class="text-xs text-texto-suave mb-3">
                  La 2da quincena aplica también para socios mensuales
                </p>
              </div>
              
              <div class="space-y-3">
                <!-- 1ra Quincena -->
                <div v-if="periodicidadNatillera === 'quincenal'" class="bg-superficie-suave rounded-lg p-4 border border-borde">
                  <div class="flex items-center gap-2 mb-3">
                    <span class="w-7 h-7 bg-purple-500 text-white rounded-lg flex items-center justify-center text-xs font-bold">1</span>
                    <span class="font-medium text-texto">1ra Quincena</span>
                  </div>
                  <DatePicker 
                    v-model="formCuotas.fecha_quincena1"
                    placeholder="Seleccionar fecha"
                    input-class="bg-superficie-tarjeta border border-borde-fuerte rounded-lg focus:ring-2 focus:ring-natillera-500 focus:border-natillera-500"
                  />
                </div>

                <!-- 2da Quincena / Fecha Mensual -->
                <div class="bg-superficie-suave rounded-lg p-4 border border-borde">
                  <div class="flex items-center gap-2 mb-3">
                    <span v-if="periodicidadNatillera === 'mensual'" class="w-7 h-7 bg-emerald-500 text-white rounded-lg flex items-center justify-center text-xs">📅</span>
                    <span v-else class="w-7 h-7 bg-indigo-500 text-white rounded-lg flex items-center justify-center text-xs font-bold">2</span>
                    <span class="font-medium text-texto">
                      {{ periodicidadNatillera === 'mensual' ? 'Fecha Mensual' : '2da Quincena' }}
                    </span>
                  </div>
                  <DatePicker 
                    v-model="formCuotas.fecha_quincena2"
                    placeholder="Seleccionar fecha"
                    input-class="bg-superficie-tarjeta border border-borde-fuerte rounded-lg focus:ring-2 focus:ring-natillera-500 focus:border-natillera-500"
                  />
                </div>
              </div>
            </div>

            <!-- Resumen -->
            <div class="bg-superficie-suave rounded-lg p-4 border border-borde">
              <div class="flex items-center gap-2 mb-3">
                <DocumentTextIcon class="w-5 h-5 text-natillera-600 oscuro:text-natillera-300" />
                <p class="text-sm font-semibold text-texto">Resumen</p>
              </div>
              <div class="space-y-1.5 text-sm text-texto-medio bg-superficie-tarjeta rounded-lg p-3 border border-borde">
              <template v-if="formCuotas.tipoGeneracion === 'todos'">
                <p>• <strong>{{ conteoSociosMensuales }}</strong> socio(s) mensual(es) → 1 cuota c/u</p>
                <p>• <strong>{{ conteoSociosQuincenales }}</strong> socio(s) quincenal(es) → 2 cuotas c/u</p>
                <p class="pt-1 border-t border-borde mt-2 font-semibold text-texto">
                  Total: {{ conteoSociosMensuales + (conteoSociosQuincenales * 2) }} cuotas para {{ mesesNatillera.find(m => m.value === formCuotas.mes)?.label }}
                </p>
              </template>
              <template v-else-if="formCuotas.tipoGeneracion === 'unSocio' && formCuotas.socioSeleccionado">
                <template v-for="socio in sociosActivos" :key="socio.id">
                  <template v-if="socio.id === formCuotas.socioSeleccionado">
                    <p>• Socio: <strong>{{ socio.socio?.nombre }}</strong></p>
                    <p>• Periodicidad: <strong>{{ socio.periodicidad === 'quincenal' ? 'Quincenal' : 'Mensual' }}</strong></p>
                    <p>• Valor cuota: <strong>${{ formatMoney(socio.valor_cuota_individual) }}</strong></p>
                    <p class="pt-1 border-t border-borde mt-2 font-semibold text-texto">
                      Total: {{ socio.periodicidad === 'quincenal' ? '2' : '1' }} cuota(s) para {{ mesesNatillera.find(m => m.value === formCuotas.mes)?.label }}
                    </p>
                  </template>
                </template>
              </template>
                <template v-else>
                  <p class="text-texto-suave italic text-center py-2">Selecciona un socio para ver el resumen</p>
                </template>
              </div>
            </div>
          </form>
        </div>
        <div
          v-show="hayNatiscrollModalGenerarCuotas"
          class="pointer-events-none absolute inset-x-0 bottom-0 z-10"
          aria-hidden="true"
        >
          <div class="absolute inset-x-0 bottom-0 z-0 h-24 bg-gradient-to-t from-superficie-tarjeta/88 via-superficie-tarjeta/40 to-transparent" />
          <div class="relative z-[2] flex justify-center px-5 pb-3 pt-10">
            <div class="desliza-modal-hint inline-flex max-w-[min(100%,17.5rem)] shrink-0 flex-row items-center gap-2.5 rounded-full border border-white/35 bg-[#1B5E37]/82 px-5 py-2.5 shadow-[0_8px_24px_-6px_rgba(27,94,55,0.45)] ring-1 ring-white/20 sm:max-w-[min(100%,19rem)] sm:gap-3 sm:px-6 sm:py-3">
              <p class="min-w-0 flex-1 text-left font-display text-[0.8125rem] font-semibold leading-snug text-white sm:text-sm">
                Desliza para ver más
              </p>
              <ChevronDownIcon class="desliza-modal-hint__chevron h-5 w-5 shrink-0 text-white/95" stroke-width="2.25" />
            </div>
          </div>
        </div>
      </div>
      <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-6 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
        <div class="flex gap-3">
          <button
            type="button"
            class="btn-modal-secondary flex-1"
            @click="requestCloseTopModal"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="formGenerarCuotasNatillerapp"
            class="btn-modal-primary flex-1"
            :disabled="cuotasStore.loading"
          >
            {{ cuotasStore.loading ? 'Generando...' : 'Generar cuotas' }}
          </button>
        </div>
      </div>
    </ModalWrapper>

    <!-- Modal selector: socio → cuota del mes → abre modal registrar pago -->
    <ModalWrapper
      :show="!!modalRegistrarPagoSelector"
      :z-index="55"
      align="bottom"
      :persistent="true"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-[55] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden overscroll-contain"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta my-0 sm:my-4"
      card-max-width="28rem"
      @close="cerrarModalRegistrarPagoSelector"
    >
      <!-- Móvil: una fila — ← | icono | títulos | X (skill natillerapp-modals) -->
      <div class="flex-shrink-0 bg-[#1B5E37] text-white sm:hidden">
        <div class="flex items-center gap-2 pl-3 pr-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 min-h-[4.2rem]">
          <button
            v-if="pasoRegistrarPagoSelector === 'cuotas'"
            type="button"
            class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-full text-white hover:bg-white/15 active:bg-white/20 transition-colors touch-manipulation"
            aria-label="Volver a socios"
            @click="volverPasoSociosRegistrarPago"
          >
            <ChevronLeftIcon class="w-6 h-6" />
          </button>
          <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
          <div class="w-10 h-10 rounded-full bg-white flex items-center justify-center flex-shrink-0 shadow-sm">
            <CurrencyDollarIcon class="w-5 h-5 text-[#1B5E37]" />
          </div>
          <div class="flex-1 min-w-0 text-left">
            <h3 class="text-base font-display font-bold leading-tight text-white">
              {{ pasoRegistrarPagoSelector === 'socio' ? 'Registrar pago' : 'Cuotas del mes' }}
            </h3>
            <p class="text-white/90 text-[0.6875rem] leading-snug mt-0.5 truncate">
              <template v-if="pasoRegistrarPagoSelector === 'socio'">
                {{ mesSeleccionadoLabel }} {{ anioMesSeleccionado }} — elige un socio
              </template>
              <template v-else>
                {{ socioNatilleraRegistrarPago?.socio?.nombre || 'Socio' }}
              </template>
            </p>
          </div>
          <button
            type="button"
            class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-full text-white hover:bg-white/15 active:bg-white/20 transition-colors touch-manipulation"
            aria-label="Cerrar"
            @click="cerrarModalRegistrarPagoSelector"
          >
            <XMarkIcon class="w-6 h-6" />
          </button>
        </div>
      </div>
      <!-- Desktop: icono arriba + textos centrados abajo; X a la derecha (sin absolute, iOS-safe) -->
      <div class="hidden sm:block flex-shrink-0 bg-[#1B5E37] text-white">
        <div class="flex items-start gap-1 pt-[max(1rem,env(safe-area-inset-top))] pb-5 px-3">
          <div class="w-11 flex-shrink-0 flex justify-start">
            <button
              v-if="pasoRegistrarPagoSelector === 'cuotas'"
              type="button"
              class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-full text-white hover:bg-white/15 active:bg-white/20 transition-colors touch-manipulation"
              aria-label="Volver a socios"
              @click="volverPasoSociosRegistrarPago"
            >
              <ChevronLeftIcon class="w-6 h-6" />
            </button>
          </div>
          <div class="flex-1 min-w-0 flex flex-col items-center text-center px-2">
            <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
            <div class="w-11 h-11 rounded-full bg-white flex items-center justify-center flex-shrink-0 shadow-sm">
              <CurrencyDollarIcon class="w-6 h-6 text-[#1B5E37]" />
            </div>
            <h3 class="text-lg font-display font-bold text-white mt-2 leading-tight">
              {{ pasoRegistrarPagoSelector === 'socio' ? 'Registrar pago' : 'Cuotas del mes' }}
            </h3>
            <p class="text-white/90 text-xs mt-1 leading-snug max-w-full break-words">
              <template v-if="pasoRegistrarPagoSelector === 'socio'">
                {{ mesSeleccionadoLabel }} {{ anioMesSeleccionado }} — elige un socio
              </template>
              <template v-else>
                {{ socioNatilleraRegistrarPago?.socio?.nombre || 'Socio' }}
              </template>
            </p>
          </div>
          <button
            type="button"
            class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-full text-white hover:bg-white/15 active:bg-white/20 transition-colors touch-manipulation"
            aria-label="Cerrar"
            @click="cerrarModalRegistrarPagoSelector"
          >
            <XMarkIcon class="w-6 h-6" />
          </button>
        </div>
      </div>

      <div
        ref="contenidoScrollRegistrarPagoSelectorRef"
        class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-0 space-y-4 bg-superficie-tarjeta [-webkit-overflow-scrolling:touch]"
      >
        <template v-if="pasoRegistrarPagoSelector === 'socio'">
          <div data-guia="pago-selector-buscar" class="flex items-center gap-0 border-2 border-borde rounded-xl bg-superficie-tarjeta focus-within:ring-2 focus-within:ring-natillera-500/50 focus-within:border-natillera-500 transition-all">
            <span class="pl-3 flex-shrink-0 text-texto-tenue pointer-events-none">
              <MagnifyingGlassIcon class="w-5 h-5" />
            </span>
            <input
              ref="inputBusquedaRegistrarPagoRef"
              v-model="busquedaRegistrarPagoSocio"
              type="search"
              enterkeyhint="search"
              autocomplete="off"
              placeholder="Buscar por nombre..."
              class="flex-1 min-w-0 py-3 px-2 bg-transparent text-sm outline-none border-none focus:ring-0"
            />
            <button
              v-if="busquedaRegistrarPagoSocio.trim()"
              type="button"
              class="flex h-11 w-11 flex-shrink-0 items-center justify-center text-texto-tenue hover:text-texto-secundario touch-manipulation"
              aria-label="Limpiar búsqueda"
              @click="busquedaRegistrarPagoSocio = ''"
            >
              <XMarkIcon class="w-4 h-4" />
            </button>
          </div>
          <div class="flex items-center justify-between gap-3 min-h-[48px] py-1">
            <span class="text-sm font-medium text-texto leading-snug">Solo pendientes o en mora</span>
            <label class="relative inline-flex items-center cursor-pointer shrink-0 touch-manipulation">
              <input
                v-model="soloPendientesOMoraRegistrarPago"
                type="checkbox"
                class="sr-only peer"
              />
              <div
                class="w-11 h-6 bg-borde peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-natillera-300/50 oscuro:peer-focus:ring-natillera-500/30 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-superficie-tarjeta after:border-borde-fuerte after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-natillera-600"
              />
            </label>
          </div>
          <div v-if="sociosFiltradosRegistrarPago.length === 0" class="text-center py-10 px-2">
            <UsersIcon class="w-12 h-12 mx-auto text-gray-300 oscuro:text-texto-tenue mb-3" />
            <p class="text-texto-secundario font-medium">
              <template v-if="sociosParaRegistrarPago.length === 0">No hay socios con cuotas en este mes</template>
              <template v-else-if="sociosRegistrarPagoTrasFiltroEstado.length === 0">
                Ningún socio está en pendiente o en mora en este período.
              </template>
              <template v-else>No se encontraron socios</template>
            </p>
            <p
              v-if="sociosParaRegistrarPago.length > 0 && sociosFiltradosRegistrarPago.length === 0 && sociosRegistrarPagoTrasFiltroEstado.length > 0 && busquedaRegistrarPagoSocio.trim()"
              class="text-xs text-texto-suave mt-1"
            >
              Prueba con otro término
            </p>
          </div>
          <div v-else class="space-y-2">
            <button
              v-for="item in sociosFiltradosRegistrarPago"
              :key="item.socio_natillera_id"
              :data-guia-selector-socio="item.socio_natillera_id"
              type="button"
              class="w-full flex items-center gap-3 p-3 rounded-xl border-2 border-transparent bg-superficie-suave hover:bg-superficie-hundida hover:border-natillera-200 oscuro:hover:border-natillera-500/30 text-left transition-all"
              @click="seleccionarSocioRegistrarPago(item.socio_natillera_id)"
            >
              <img
                :src="getAvatarUrl(item.socio_natillera?.socio?.nombre || item.socio_natillera_id, item.socio_natillera?.socio?.avatar_seed, item.socio_natillera?.socio?.avatar_style)"
                :alt="item.socio_natillera?.socio?.nombre"
                class="w-12 h-12 rounded-xl border-2 border-borde object-cover flex-shrink-0"
              />
              <div class="min-w-0 flex-1">
                <p class="font-semibold text-texto-fuerte truncate">{{ item.socio_natillera?.socio?.nombre || 'Socio' }}</p>
                <p class="text-xs text-texto-suave mt-0.5">
                  {{ item.socio_natillera?.periodicidad === 'quincenal' ? 'Quincenal' : 'Mensual' }}
                </p>
              </div>
              <ChevronRightIcon class="w-5 h-5 text-texto-tenue flex-shrink-0" />
            </button>
          </div>
        </template>

        <template v-else>
          <p class="text-sm text-texto-secundario">
            Selecciona la cuota para abrir el registro de pago.
          </p>
          <div v-if="cuotasRegistrarPagoDelSocio.length === 0" class="text-center py-10">
            <p class="text-texto-secundario font-medium">Este socio no tiene cuotas en este período</p>
            <button
              type="button"
              class="mt-4 text-sm font-semibold text-natillera-700 oscuro:text-natillera-300 hover:text-natillera-800 oscuro:hover:text-natillera-300"
              @click="volverPasoSociosRegistrarPago"
            >
              ← Volver a socios
            </button>
          </div>
          <div v-else class="space-y-2">
            <button
              v-for="cuota in cuotasRegistrarPagoDelSocio"
              :key="cuota.id"
              :data-guia-selector-cuota="cuota.id"
              type="button"
              class="w-full flex flex-col gap-2 p-3 rounded-xl border-2 border-borde border-l-2 border-l-natillera-600 bg-superficie-tarjeta hover:border-natillera-400 hover:border-l-natillera-700 hover:shadow-md text-left transition-all"
              @click="seleccionarCuotaYAbrirModalPago(cuota)"
            >
              <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                <div class="min-w-0 flex-1">
                  <p class="font-semibold text-texto-fuerte">{{ getDescripcionLista(cuota) }}</p>
                  <span
                    :class="[
                      'inline-flex mt-1 text-xs font-bold px-2 py-0.5 rounded-lg',
                      (cuota.estadoReal || cuota.estado) === 'pagada' ? 'bg-green-100 oscuro:bg-green-500/15 text-green-800 oscuro:text-green-300' :
                      (cuota.estadoReal || cuota.estado) === 'mora' ? 'bg-red-100 oscuro:bg-red-500/15 text-red-800 oscuro:text-red-300' :
                      (cuota.estadoReal || cuota.estado) === 'programada' ? 'bg-slate-100 oscuro:bg-superficie-hundida text-slate-700 oscuro:text-texto-medio' :
                      tienePagoParcialCuota(cuota) ? 'bg-violet-100 oscuro:bg-violet-500/15 text-violet-800 oscuro:text-violet-300' :
                      'bg-superficie-hundida text-texto'
                    ]"
                  >
                    {{ (cuota.estadoReal || cuota.estado) === 'programada' ? 'Programada' : (cuota.estadoReal || cuota.estado) === 'parcial' ? 'Pago parcial' : (cuota.estadoReal || cuota.estado) === 'pagada' ? 'Pagada' : (cuota.estadoReal || cuota.estado) === 'mora' ? 'En mora' : tienePagoParcialCuota(cuota) ? 'Pago parcial' : 'Pendiente' }}
                  </span>
                </div>
                <div
                  v-if="!tienePagoParcialCuota(cuota)"
                  class="text-left sm:text-right flex-shrink-0 w-full sm:w-auto"
                >
                  <p class="text-xs text-texto-suave">Total a pagar</p>
                  <p class="text-lg font-bold text-natillera-700 oscuro:text-natillera-300">${{ formatMoney(getTotalAPagarConActividadesSocio(cuota)) }}</p>
                </div>
              </div>
              <div
                v-if="tienePagoParcialCuota(cuota)"
                class="rounded-lg bg-violet-50/90 oscuro:bg-violet-500/15 border border-violet-200 oscuro:border-violet-500/30 px-2.5 py-2 space-y-1.5 w-full"
              >
                <p class="text-[10px] font-semibold text-violet-800/90 oscuro:text-violet-300/90 oscuro:text-violet-300 uppercase tracking-wide">Resumen</p>
                <div class="flex justify-between gap-2 text-xs">
                  <span class="text-texto-secundario">Total a pagar</span>
                  <span class="font-bold text-texto-fuerte tabular-nums">${{ formatMoney(getTotalObligacionRegistrarPagoSelector(cuota)) }}</span>
                </div>
                <div class="flex justify-between gap-2 text-xs">
                  <span class="text-texto-secundario">Pagado anteriormente</span>
                  <span class="font-bold text-green-700 oscuro:text-green-300 tabular-nums">${{ formatMoney(getPagadoAnteriormenteRegistrarPagoSelector(cuota)) }}</span>
                </div>
                <div class="flex justify-between gap-2 text-xs">
                  <span class="text-texto-secundario">Pago pendiente</span>
                  <span class="font-bold text-amber-800 oscuro:text-amber-300 tabular-nums">${{ formatMoney(getPagoPendienteRegistrarPagoSelector(cuota)) }}</span>
                </div>
              </div>
              <div
                v-if="getLineasDesgloseConceptosCuota(cuota).length > 0"
                class="rounded-lg bg-superficie-suave border border-borde-suave px-2.5 py-2 space-y-1"
              >
                <p class="text-[10px] font-semibold text-texto-suave uppercase tracking-wide">Conceptos</p>
                <ul class="space-y-0.5">
                  <li
                    v-for="(ln, idx) in getLineasDesgloseConceptosCuota(cuota)"
                    :key="idx"
                    class="flex justify-between gap-3 text-xs text-texto-medio"
                  >
                    <span class="truncate min-w-0">{{ ln.label }}</span>
                    <span class="tabular-nums font-medium text-texto-fuerte flex-shrink-0">${{ formatMoney(ln.valor) }}</span>
                  </li>
                </ul>
              </div>
            </button>
          </div>
        </template>

      </div>

      <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-4 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
        <button
          type="button"
          class="btn-modal-secondary w-full"
          @click="cerrarModalRegistrarPagoSelector"
        >
          Cancelar
        </button>
      </div>
    </ModalWrapper>

    <CargaCaja
      :visible="preparandoModalPago"
      flotante
      texto="Preparando registro de pago"
    />

    <!-- Modal Registrar Pago: patrón natillerapp-modals (ModalWrapper, cabecera #1B5E37, cuerpo scroll, pie safe-area) -->
    <ModalWrapper
      :show="!!modalPago"
      :z-index="60"
      align="bottom"
      :persistent="true"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden overscroll-contain"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta my-0 sm:my-4"
      card-max-width="28rem"
      @close="cerrarModalPago"
    >
        <!-- Móvil: fila — icono | títulos | X (sin absolute, iOS-safe) -->
        <div class="flex-shrink-0 bg-[#1B5E37] text-white sm:hidden">
          <div class="flex items-center gap-2 pl-3 pr-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 min-h-[4.2rem]">
            <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
            <div class="w-10 h-10 rounded-full bg-white flex items-center justify-center flex-shrink-0 shadow-sm">
              <CurrencyDollarIcon class="w-5 h-5 text-[#1B5E37]" />
            </div>
            <div class="flex-1 min-w-0 text-left">
              <h3 class="text-base font-display font-bold leading-tight text-white">
                Registrar Pago
              </h3>
              <p v-if="periodoCuotaSeleccionada" class="mt-1 flex flex-wrap items-center gap-1">
                <span class="rounded-full bg-white/20 px-2 py-0.5 font-display text-[0.6875rem] font-bold leading-snug text-white">
                  {{ periodoCuotaSeleccionada }}
                </span>
                <span v-if="cobrandoOtroPeriodo" class="rounded-full bg-amber-300 px-2 py-0.5 text-[0.625rem] font-bold uppercase leading-snug tracking-wide text-amber-950">
                  Periodo atrasado
                </span>
              </p>
              <p class="text-white/90 text-[0.6875rem] leading-snug mt-0.5">
                <span v-if="cuotaSeleccionada?.valor_pagado && cuotaSeleccionada.valor_pagado > 0">
                  Agrega el saldo pendiente al pago parcial
                </span>
                <span v-else>
                  Registra el pago de la cuota del socio
                </span>
              </p>
            </div>
            <button
              type="button"
              class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-full text-white hover:bg-white/15 active:bg-white/20 transition-colors disabled:opacity-50 touch-manipulation"
              aria-label="Cerrar"
              :disabled="cuotasStore.loading"
              @click="cerrarModalPago"
            >
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
        </div>
        <!-- Desktop: icono arriba, textos abajo centrados; columna izquierda reserva simetría; X a la derecha -->
        <div class="hidden sm:block flex-shrink-0 bg-[#1B5E37] text-white">
          <div class="flex items-start pt-[max(1rem,env(safe-area-inset-top))] pb-5 px-4">
            <div class="w-11 flex-shrink-0" aria-hidden="true" />
            <div class="flex-1 min-w-0 flex flex-col items-center text-center">
              <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
              <div class="w-[3.2rem] h-[3.2rem] rounded-full bg-white flex items-center justify-center flex-shrink-0 shadow-sm">
                <CurrencyDollarIcon class="w-6 h-6 text-[#1B5E37]" />
              </div>
              <h3 class="text-lg font-display font-bold text-white mt-2.5 leading-tight">
                Registrar Pago
              </h3>
              <p v-if="periodoCuotaSeleccionada" class="mt-1.5 flex flex-wrap items-center justify-center gap-1">
                <span class="rounded-full bg-white/20 px-2.5 py-0.5 font-display text-xs font-bold leading-snug text-white">
                  {{ periodoCuotaSeleccionada }}
                </span>
                <span v-if="cobrandoOtroPeriodo" class="rounded-full bg-amber-300 px-2 py-0.5 text-[0.625rem] font-bold uppercase leading-snug tracking-wide text-amber-950">
                  Periodo atrasado
                </span>
              </p>
              <p class="text-white/90 text-xs mt-1 leading-snug px-1">
                <span v-if="cuotaSeleccionada?.valor_pagado && cuotaSeleccionada.valor_pagado > 0">
                  Agrega el saldo pendiente al pago parcial
                </span>
                <span v-else>
                  Registra el pago de la cuota del socio
                </span>
              </p>
            </div>
            <button
              type="button"
              class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-full text-white hover:bg-white/15 active:bg-white/20 transition-colors disabled:opacity-50 touch-manipulation"
              aria-label="Cerrar"
              :disabled="cuotasStore.loading"
              @click="cerrarModalPago"
            >
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
        </div>

        <!-- Cuerpo scrolleable + natiscroll (velo + hint; patrón Préstamos / skill modales) -->
        <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div 
          ref="contenidoScrollRef"
          class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-6 pt-5 pb-0 space-y-5 bg-superficie-tarjeta overscroll-contain [-webkit-overflow-scrolling:touch]"
          @scroll.passive="programarNatiscrollModalPago"
        >
          <!-- Card de información del socio -->
          <div data-guia="pago-socio" class="bg-gradient-to-br from-superficie-suave to-superficie-hundida p-3 rounded-xl border border-borde shadow-sm">
            <!-- Alerta de ajustes si existe -->
            <div v-if="tieneAjuste(cuotaSeleccionada)" class="mb-2 p-2 rounded-lg bg-gradient-to-r from-blue-50 oscuro:from-blue-500/15 via-indigo-50 oscuro:via-indigo-500/10 to-purple-50 oscuro:to-purple-500/10 border-2 border-blue-200 oscuro:border-blue-500/30 shadow-sm">
              <button
                @click.stop="abrirModalHistorialAjustes(cuotaSeleccionada)"
                class="group w-full flex items-center justify-between gap-2 cursor-pointer"
              >
                <div class="flex items-center gap-2 flex-1 min-w-0">
                  <div class="flex-shrink-0 w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                    <InformationCircleIcon class="w-4 h-4 text-white" />
                  </div>
                  <div class="flex-1 min-w-0">
                    <p class="text-xs font-bold text-blue-800 oscuro:text-blue-300 group-hover:text-blue-900 oscuro:group-hover:text-blue-300 transition-colors">
                      Esta cuota tiene ajustes de valor
                    </p>
                    <p class="text-xs text-blue-600 oscuro:text-blue-300 mt-0.5">
                      Haz clic para ver el historial completo de cambios
                    </p>
                  </div>
                </div>
                <ChevronRightIcon class="w-4 h-4 text-blue-600 oscuro:text-blue-300 group-hover:text-blue-700 oscuro:group-hover:text-blue-300 group-hover:translate-x-1 transition-all flex-shrink-0" />
              </button>
            </div>
            
            <div class="flex items-center gap-2 mb-2">
              <img 
                :src="getAvatarUrl(cuotaSeleccionada?.socio_natillera?.socio?.nombre || cuotaSeleccionada?.socio_natillera?.id, cuotaSeleccionada?.socio_natillera?.socio?.avatar_seed, cuotaSeleccionada?.socio_natillera?.socio?.avatar_style)" 
                :alt="cuotaSeleccionada?.socio_natillera?.socio?.nombre"
                class="w-10 h-10 rounded-xl flex-shrink-0 border-2 border-natillera-200 oscuro:border-natillera-500/30 shadow-md object-cover"
              />
              <div class="flex-1 min-w-0">
                <p class="font-semibold text-texto truncate text-sm">
                  {{ cuotaSeleccionada?.socio_natillera?.socio?.nombre || 'Socio' }}
                </p>
                <p class="text-xs text-texto-suave mt-0.5">
                  {{ cuotaSeleccionada?.descripcion && !tieneAjuste(cuotaSeleccionada) ? cuotaSeleccionada.descripcion : 'Cuota' }}
                </p>
              </div>
            </div>

            <!-- Desglose de conceptos pendientes (solo cuando NO hay pago parcial) -->
            <div
              v-if="!tienePagoParcialCuota(cuotaSeleccionada)"
              class="mb-3 p-3 rounded-lg bg-superficie-suave border border-borde space-y-1.5"
            >
              <p class="text-[10px] font-semibold text-texto-suave uppercase tracking-wide mb-1">Conceptos</p>
              <div
                v-for="(ln, idx) in lineasDesgloseModalPago"
                :key="'dl-' + idx"
                class="flex items-center justify-between text-sm gap-2"
              >
                <span class="text-texto-secundario truncate min-w-0">{{ ln.label }}</span>
                <span class="font-semibold text-texto tabular-nums flex-shrink-0">${{ formatMoney(ln.valor) }}</span>
              </div>
              <div class="flex items-center justify-between text-base font-bold pt-2 mt-2 border-t border-borde">
                <span class="text-texto-medio">Total a pagar</span>
                <span class="text-natillera-700 oscuro:text-natillera-300">${{ formatMoney(getTotalMostrarResumenModalPago()) }}</span>
              </div>
            </div>

            <!-- Pago parcial: Total a pagar → Pagado anteriormente → Pago pendiente -->
            <div
              v-if="tienePagoParcialCuota(cuotaSeleccionada)"
              class="mb-3 space-y-2"
            >
              <div class="p-3 rounded-lg bg-superficie-suave border border-borde space-y-2">
                <div class="flex items-center justify-between">
                  <p class="text-xs text-texto-secundario">Total a pagar</p>
                  <p class="font-bold text-texto text-base">
                    ${{ formatMoney(Math.max(0, getTotalAPagarConActividades(cuotaSeleccionada)) + (cuotaSeleccionada?.valor_pagado || 0) + (cuotaSeleccionada?.valor_pagado_sancion || 0) + getActividadesInfoSocio(cuotaSeleccionada).pagadas + (getTotalAbonadoPrestamosCuotaSocioSync(cuotaSeleccionada) || getTotalCuotasPrestamosPagadasSocioSync(cuotaSeleccionada) || 0)) }}
                  </p>
                </div>
                <div class="flex items-center justify-between">
                  <p class="text-xs text-texto-secundario">Pagado anteriormente</p>
                  <p class="font-bold text-green-600 oscuro:text-green-300 text-base">
                    ${{ formatMoney((cuotaSeleccionada?.valor_pagado || 0) + (cuotaSeleccionada?.valor_pagado_sancion || 0) + getActividadesInfoSocio(cuotaSeleccionada).pagadas + (getTotalAbonadoPrestamosCuotaSocioSync(cuotaSeleccionada) || getTotalCuotasPrestamosPagadasSocioSync(cuotaSeleccionada) || 0)) }}
                  </p>
                </div>
                <div class="flex items-center justify-between">
                  <p class="text-xs text-texto-secundario">Pago pendiente</p>
                  <p :class="['font-bold text-base', cuotaSeleccionada?.estado === 'mora' ? 'text-red-600 oscuro:text-red-300' : 'text-orange-600 oscuro:text-orange-300']">
                    ${{ formatMoney(getTotalPendienteMostrarModalPago()) }}
                  </p>
                </div>
                <div
                  v-if="lineasDesgloseModalPago.length > 0"
                  class="mt-2 pt-2 border-t border-borde space-y-1"
                >
                  <p class="text-[10px] font-semibold text-texto-suave uppercase tracking-wide">Desglose del pendiente</p>
                  <div
                    v-for="(ln, idx) in lineasDesgloseModalPago"
                    :key="'dlp-' + idx"
                    class="flex justify-between text-xs text-texto-secundario gap-2"
                  >
                    <span class="truncate min-w-0">{{ ln.label }}</span>
                    <span class="tabular-nums font-medium text-texto flex-shrink-0">${{ formatMoney(ln.valor) }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="space-y-5">
            <!-- Fecha del pago: cuándo se recibió realmente el dinero. Es la referencia del cobro:
                 la mora y la sanción se miden hasta ese día, no hasta hoy. -->
            <div data-guia="pago-fecha">
              <label class="block text-sm font-semibold text-texto-medio mb-2">
                Fecha del pago <span class="text-red-500">*</span>
              </label>
              <DatePicker
                v-model="formPago.fecha_pago"
                placeholder="Seleccionar fecha"
                :max-date="hoyISO"
                input-class="bg-superficie-tarjeta border-2 border-borde rounded-xl focus:ring-2 focus:ring-natillera-200 oscuro:focus:ring-natillera-500/30 focus:border-natillera-500"
              />
              <!-- Efecto real de la fecha elegida sobre la multa, antes de confirmar -->
              <div v-if="formPago.fecha_pago && formPago.fecha_pago !== hoyISO" class="mt-2 space-y-2">
                <p class="text-xs text-amber-700 oscuro:text-amber-300 bg-amber-50 oscuro:bg-amber-500/15 border border-amber-200 oscuro:border-amber-500/30 rounded-lg px-3 py-2">
                  Se registrará con fecha {{ formatDate(formPago.fecha_pago) }}.
                </p>
                <div
                  v-if="sancionesActivas && cuotaSeleccionada && !cuotaSeleccionada.no_calcular_multa && sancionCambiaPorFecha"
                  class="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5"
                  :class="sancionSegunFechaPago > 0 ? 'border-red-200 oscuro:border-red-500/30 bg-red-50 oscuro:bg-red-500/15' : 'border-green-200 oscuro:border-green-500/30 bg-green-50 oscuro:bg-green-500/15'"
                >
                  <span class="text-xs font-semibold" :class="sancionSegunFechaPago > 0 ? 'text-red-800 oscuro:text-red-300' : 'text-green-800 oscuro:text-green-300'">
                    {{ sancionSegunFechaPago > 0 ? 'Sanción a esa fecha' : 'Pagó dentro del plazo: sin multa' }}
                  </span>
                  <span class="flex items-baseline gap-2 flex-shrink-0">
                    <span class="text-xs text-texto-tenue line-through tabular-nums">
                      ${{ formatMoney(getSancionCuota(cuotaSeleccionada)) }}
                    </span>
                    <span
                      class="text-sm font-bold tabular-nums"
                      :class="sancionSegunFechaPago > 0 ? 'text-red-700 oscuro:text-red-300' : 'text-green-700 oscuro:text-green-300'"
                    >
                      ${{ formatMoney(sancionSegunFechaPago) }}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <!-- Campo de tipo de pago -->
            <div data-guia="pago-tipo">
              <label class="block text-sm font-semibold text-texto-medio mb-2">
                Tipo de pago <span class="text-red-500">*</span>
              </label>
              <div class="grid grid-cols-2 gap-2">
                <!-- Opción Efectivo -->
                <button
                  type="button"
                  @click="alCambiarTipoPagoModal('efectivo')"
                  :class="[
                    'relative p-2.5 rounded-xl border-2 transition-all duration-200 transform hover:scale-[1.02]',
                    formPago.tipo_pago === 'efectivo'
                      ? 'border-natillera-500 bg-gradient-to-br from-natillera-50 oscuro:from-natillera-500/15 to-emerald-50 oscuro:to-emerald-500/10 shadow-lg shadow-natillera-500/20'
                      : 'border-borde bg-superficie-tarjeta hover:border-borde-fuerte hover:bg-superficie-suave'
                  ]"
                >
                  <div class="flex flex-col items-center gap-1.5">
                    <!-- Icono -->
                    <div :class="[
                      'w-9 h-9 rounded-full flex items-center justify-center transition-all',
                      formPago.tipo_pago === 'efectivo'
                        ? 'bg-gradient-to-br from-natillera-500 to-emerald-600 text-white shadow-md'
                        : 'bg-superficie-hundida text-texto-tenue'
                    ]">
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"></path>
                      </svg>
                    </div>
                    <!-- Texto -->
                    <span :class="[
                      'font-semibold text-xs',
                      formPago.tipo_pago === 'efectivo'
                        ? 'text-natillera-700 oscuro:text-natillera-300'
                        : 'text-texto-secundario'
                    ]">
                      Efectivo
                    </span>
                    <!-- Indicador de selección -->
                    <div v-if="formPago.tipo_pago === 'efectivo'" class="absolute top-1.5 right-1.5">
                      <div class="w-4 h-4 bg-gradient-to-br from-natillera-500 to-emerald-600 rounded-full flex items-center justify-center shadow-md">
                        <svg class="w-2.5 h-2.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path>
                        </svg>
                      </div>
                    </div>
                  </div>
                </button>

                <!-- Opción Transferencia -->
                <button
                  type="button"
                  @click="alCambiarTipoPagoModal('transferencia')"
                  :class="[
                    'relative p-2.5 rounded-xl border-2 transition-all duration-200 transform hover:scale-[1.02]',
                    formPago.tipo_pago === 'transferencia'
                      ? 'border-blue-500 bg-gradient-to-br from-blue-50 oscuro:from-blue-500/15 to-indigo-50 oscuro:to-indigo-500/10 shadow-lg shadow-blue-500/20'
                      : 'border-borde bg-superficie-tarjeta hover:border-borde-fuerte hover:bg-superficie-suave'
                  ]"
                >
                  <div class="flex flex-col items-center gap-1.5">
                    <!-- Icono -->
                    <div :class="[
                      'w-9 h-9 rounded-full flex items-center justify-center transition-all',
                      formPago.tipo_pago === 'transferencia'
                        ? 'bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md'
                        : 'bg-superficie-hundida text-texto-tenue'
                    ]">
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"></path>
                      </svg>
                    </div>
                    <!-- Texto -->
                    <span :class="[
                      'font-semibold text-xs',
                      formPago.tipo_pago === 'transferencia'
                        ? 'text-blue-700 oscuro:text-blue-300'
                        : 'text-texto-secundario'
                    ]">
                      Transferencia
                    </span>
                    <!-- Indicador de selección -->
                    <div v-if="formPago.tipo_pago === 'transferencia'" class="absolute top-1.5 right-1.5">
                      <div class="w-4 h-4 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center shadow-md">
                        <svg class="w-2.5 h-2.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path>
                        </svg>
                      </div>
                    </div>
                  </div>
                </button>
              </div>
            </div>

            <!-- Campo de valor del pago -->
            <div data-guia="pago-valor">
              <label class="block text-sm font-semibold text-texto-medio mb-2">
                <span v-if="cuotaSeleccionada?.valor_pagado && cuotaSeleccionada.valor_pagado > 0">
                  Valor adicional a agregar <span class="text-red-500">*</span>
                </span>
                <span v-else>
                  Valor del pago <span class="text-red-500">*</span>
                </span>
              </label>
              <div class="relative">
                <div class="absolute left-4 top-1/2 -translate-y-1/2 text-natillera-500 z-10">
                  <CurrencyDollarIcon class="w-5 h-5" />
                </div>
                <input 
                  ref="inputValorPagoRef"
                  :value="formatearValorPago(valorMostrarModalRegistroPago())"
                  @input="handleValorPagoInput($event)"
                  @blur="alSalirDelValorPago"
                  @focus="seleccionarValorPago"
                  @keydown.enter.prevent="mostrarConfirmacionPago()"
                  type="text"
                  inputmode="decimal"
                  class="w-full pl-12 pr-4 py-3.5 text-lg font-semibold text-texto bg-superficie-tarjeta border-2 border-borde rounded-xl focus:border-natillera-500 focus:ring-2 focus:ring-natillera-200 oscuro:focus:ring-natillera-500/30 transition-all outline-none"
                  :placeholder="`Debe: $${formatMoney(obligacionPago)}`"
                  required
                />
              </div>
            </div>

            <!-- Pagó más de lo que debe: la cuota es el mínimo. Qué hacer con lo que sobra se pregunta al salir del campo. -->
            <div v-if="excedentePagoModal > 0" class="-mt-2 flex items-center gap-1.5 text-xs font-semibold text-natillera-700 oscuro:text-natillera-300">
              <SparklesIcon class="h-4 w-4 shrink-0" aria-hidden="true" />
              <span class="min-w-0 flex-1">
                Sobran ${{ formatMoney(excedentePagoModal) }}<template v-if="destinoExcedente"> · {{ destinoExcedente === 'ahorro' ? 'van al ahorro' : `se abonan a ${resumenAbonoExcedente}` }}</template>
              </span>
              <button
                v-if="destinoExcedente"
                type="button"
                class="-my-3 inline-flex min-h-[44px] shrink-0 items-center px-2 underline underline-offset-2 touch-manipulation"
                @click="preguntarExcedente('campo')"
              >
                Cambiar
              </button>
            </div>

            <!-- 4×1000 opcional (solo transferencia): monto neto en el campo; el impuesto se suma si se marca -->
            <div
              v-if="formPago.tipo_pago === 'transferencia'"
              class="rounded-xl border-2 border-borde bg-gradient-to-br from-slate-50 oscuro:from-superficie-suave to-superficie-suave p-4 space-y-3 shadow-sm"
            >
              <label class="flex items-start gap-3 cursor-pointer select-none">
                <input
                  v-model="formPago.aplicaImpuesto4x1000"
                  type="checkbox"
                  class="mt-1 h-4 w-4 rounded border-borde-fuerte text-natillera-600 oscuro:text-natillera-300 focus:ring-natillera-500"
                />
                <div class="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-2">
                  <span class="text-sm font-semibold text-texto">Aplica 4×1000</span>
                  <span
                    v-if="formPago.aplicaImpuesto4x1000 && (formPago.valor || 0) > 0"
                    class="text-sm font-bold text-red-600 oscuro:text-red-300 tabular-nums"
                  >
                    + ${{ formatMoney(calcularImpuesto4x1000(formPago.valor || 0)) }}
                  </span>
                </div>
              </label>
              <p
                v-if="formPago.aplicaImpuesto4x1000 && (formPago.valor || 0) > 0"
                class="text-xs text-texto-secundario pl-7"
              >
                Se agregará ${{ formatMoney(calcularImpuesto4x1000(formPago.valor || 0)) }} sobre el valor ingresado
              </p>
              <div class="flex items-center justify-between gap-2 pt-2 border-t border-borde">
                <span class="text-sm font-semibold text-texto-medio">Total a cobrar</span>
                <span class="text-xl font-bold text-natillera-700 oscuro:text-natillera-300 tabular-nums">${{ formatMoney(getTotalACobrarModalPago()) }}</span>
              </div>
            </div>

            <!-- Desplegable de Actividades Pendientes -->
            <div class="border border-borde rounded-xl overflow-hidden bg-superficie-tarjeta shadow-sm">
              <!-- Pantalla de carga: skeleton hasta que las actividades estén cargadas -->
              <div
                v-if="cargandoActividades"
                class="w-full p-4 bg-gradient-to-r from-purple-50/80 oscuro:from-purple-500/15 via-indigo-50/80 oscuro:via-indigo-500/10 to-blue-50/80 oscuro:to-blue-500/10 border-b-0 flex items-center gap-3"
              >
                <div class="w-10 h-10 rounded-lg bg-borde animate-pulse flex-shrink-0"></div>
                <div class="flex-1 min-w-0 space-y-2">
                  <div class="h-3.5 w-32 bg-borde rounded animate-pulse"></div>
                  <div class="h-3 w-24 bg-superficie-hundida rounded animate-pulse"></div>
                </div>
              </div>
              <div v-if="cargandoActividades" class="border-t border-borde-suave bg-superficie-tarjeta">
                <CargaCaja texto="Cargando actividades pendientes" detalle="Obteniendo valores y estados" />
              </div>

              <template v-else>
              <button
                type="button"
                @click="actividadesDesplegableAbierto = !actividadesDesplegableAbierto"
                :class="[
                  'w-full flex items-center justify-between p-4 transition-all duration-200',
                  actividadesSeleccionadas.size > 0
                    ? 'bg-gradient-to-r from-purple-50 oscuro:from-purple-500/15 via-indigo-50 oscuro:via-indigo-500/10 to-purple-50 oscuro:to-purple-500/10 hover:from-purple-100 oscuro:hover:from-purple-500/15 hover:via-indigo-100 oscuro:hover:via-indigo-500/10 hover:to-purple-100 oscuro:hover:to-purple-500/10'
                    : 'bg-gradient-to-r from-purple-50 oscuro:from-purple-500/15 via-indigo-50 oscuro:via-indigo-500/10 to-blue-50 oscuro:to-blue-500/10 hover:from-purple-100 oscuro:hover:from-purple-500/15 hover:via-indigo-100 oscuro:hover:via-indigo-500/10 hover:to-blue-100 oscuro:hover:to-blue-500/10'
                ]"
              >
                <div class="flex items-center gap-3 flex-1">
                  <div class="w-10 h-10 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-lg flex items-center justify-center shadow-md">
                    <SparklesIcon class="w-5 h-5 text-white" />
                  </div>
                  <div class="text-left flex-1 min-w-0">
                    <p class="text-sm font-semibold text-texto flex items-center gap-2 flex-wrap">
                      <span>Actividades pendientes</span>
                      <span 
                        v-if="actividadesSeleccionadas.size > 0"
                        class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500 text-white shadow-md shadow-emerald-500/30 whitespace-nowrap"
                      >
                        {{ actividadesSeleccionadas.size }} {{ actividadesSeleccionadas.size === 1 ? 'Seleccionado' : 'Seleccionados' }}
                      </span>
                      <span class="text-xs font-normal text-texto-secundario">
                        <span v-if="actividadesPendientes.length === 0">• No hay actividades pendientes</span>
                        <span v-else>• {{ actividadesPendientes.length }} actividad{{ actividadesPendientes.length !== 1 ? 'es' : '' }} pendiente{{ actividadesPendientes.length !== 1 ? 's' : '' }}</span>
                      </span>
                    </p>
                  </div>
                </div>
                <ChevronDownIcon 
                  :class="['w-5 h-5 text-texto-suave transition-transform duration-200', actividadesDesplegableAbierto ? 'rotate-180' : '']" 
                />
              </button>
              
              <Transition
                enter-active-class="transition duration-300 ease-out"
                enter-from-class="opacity-0 max-h-0"
                enter-to-class="opacity-100 max-h-[1000px]"
                leave-active-class="transition duration-200 ease-in"
                leave-from-class="opacity-100 max-h-[1000px]"
                leave-to-class="opacity-0 max-h-0"
              >
                <div v-show="actividadesDesplegableAbierto" class="border-t border-borde bg-superficie-tarjeta">
                  <div v-if="actividadesPendientes.length === 0" class="p-6 text-center">
                    <p class="text-sm text-texto-suave">No hay actividades pendientes</p>
                  </div>
                  <div v-else class="p-2 space-y-2 max-h-64 overflow-y-auto">
                    <div
                      v-for="(actividad, index) in actividadesPendientes"
                      :key="actividad.id"
                      @click="toggleActividadSeleccionada(actividad.id)"
                      :class="[
                        'bg-gradient-to-br rounded-lg p-2.5 border transition-all',
                        actividadesDeLaCuotaActual.has(actividad.id) ? 'cursor-default' : 'cursor-pointer',
                        actividadesSeleccionadas.has(actividad.id)
                          ? 'from-purple-100 oscuro:from-purple-500/15 to-indigo-100 oscuro:to-indigo-500/10 border-purple-400 shadow-md'
                          : 'from-superficie-suave to-purple-50/30 oscuro:to-purple-500/10 border-borde hover:border-purple-300 oscuro:hover:border-purple-500/30 hover:shadow-sm'
                      ]"
                    >
                      <div class="flex items-center gap-2.5">
                        <!-- Checkbox -->
                        <div class="flex-shrink-0">
                          <div :class="[
                            'w-5 h-5 rounded border-2 flex items-center justify-center transition-all',
                            actividadesSeleccionadas.has(actividad.id)
                              ? 'bg-purple-500 border-purple-500'
                              : 'bg-superficie-tarjeta border-borde-fuerte'
                          ]">
                            <svg v-if="actividadesSeleccionadas.has(actividad.id)" class="w-3.5 h-3.5 text-white" fill="currentColor" viewBox="0 0 20 20">
                              <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
                            </svg>
                          </div>
                        </div>
                        <!-- Contenido compacto -->
                        <div class="flex-1 min-w-0">
                          <div class="flex items-center justify-between gap-2 mb-1">
                            <h4 class="font-semibold text-texto truncate text-sm">
                              {{ limpiarDescripcionActividad(actividad.actividad?.descripcion) }}
                            </h4>
                            <p class="text-xs font-bold text-orange-600 oscuro:text-orange-300 flex-shrink-0">
                              ${{ formatMoney(actividad.valor_pendiente || 0) }}
                            </p>
                          </div>
                          <span
                            v-if="actividadesDeLaCuotaActual.has(actividad.id)"
                            class="text-[10px] font-medium text-purple-600 oscuro:text-purple-300 bg-purple-100 oscuro:bg-purple-500/15 px-1.5 py-0.5 rounded inline-block"
                          >
                            Incluida en esta cuota (no se puede quitar)
                          </span>
                          <div class="flex items-center gap-3 text-xs">
                            <span class="text-texto-suave">
                              Asignado: <span class="font-semibold text-texto-medio">${{ formatMoney(actividad.valor_asignado || 0) }}</span>
                            </span>
                            <span v-if="actividad.valor_pagado > 0" class="text-green-600 oscuro:text-green-300">
                              Pagado: <span class="font-semibold">${{ formatMoney(actividad.valor_pagado || 0) }}</span>
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Transition>
              </template>
            </div>

            <!-- Desplegable de Cuotas de Préstamos Pendientes -->
            <div 
              v-if="cuotasPrestamosPendientes.length > 0"
              class="border border-borde rounded-xl overflow-hidden bg-superficie-tarjeta shadow-sm"
            >
              <!-- Pantalla de carga: skeleton hasta que las cuotas estén cargadas -->
              <div
                v-if="cargandoCuotasPrestamos"
                class="w-full p-4 bg-gradient-to-r from-blue-50/80 oscuro:from-blue-500/15 via-indigo-50/80 oscuro:via-indigo-500/10 to-purple-50/80 oscuro:to-purple-500/10 border-b-0 flex items-center gap-3"
              >
                <div class="w-10 h-10 rounded-lg bg-borde animate-pulse flex-shrink-0"></div>
                <div class="flex-1 min-w-0 space-y-2">
                  <div class="h-3.5 w-32 bg-borde rounded animate-pulse"></div>
                  <div class="h-3 w-24 bg-superficie-hundida rounded animate-pulse"></div>
                </div>
              </div>
              <div v-if="cargandoCuotasPrestamos" class="border-t border-borde-suave bg-superficie-tarjeta">
                <CargaCaja texto="Cargando cuotas de préstamos pendientes" detalle="Obteniendo valores y estados" />
              </div>

              <template v-else>
              <button
                type="button"
                @click="cuotasPrestamosDesplegableAbierto = !cuotasPrestamosDesplegableAbierto"
                :class="[
                  'w-full flex items-center justify-between p-4 transition-all duration-200',
                  cuotasPrestamosSeleccionadas.size > 0
                    ? 'bg-gradient-to-r from-blue-50 oscuro:from-blue-500/15 via-indigo-50 oscuro:via-indigo-500/10 to-blue-50 oscuro:to-blue-500/10 hover:from-blue-100 oscuro:hover:from-blue-500/15 hover:via-indigo-100 oscuro:hover:via-indigo-500/10 hover:to-blue-100 oscuro:hover:to-blue-500/10'
                    : 'bg-gradient-to-r from-blue-50 oscuro:from-blue-500/15 via-indigo-50 oscuro:via-indigo-500/10 to-purple-50 oscuro:to-purple-500/10 hover:from-blue-100 oscuro:hover:from-blue-500/15 hover:via-indigo-100 oscuro:hover:via-indigo-500/10 hover:to-purple-100 oscuro:hover:to-purple-500/10'
                ]"
              >
                <div class="flex items-center gap-3 flex-1">
                  <div class="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center shadow-md">
                    <svg class="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                    </svg>
                  </div>
                  <div class="text-left flex-1 min-w-0">
                    <p class="text-sm font-semibold text-texto flex items-center gap-2 flex-wrap">
                      <span>Cuotas de préstamos pendientes</span>
                      <span 
                        v-if="cuotasPrestamosSeleccionadas.size > 0"
                        class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500 text-white shadow-md shadow-emerald-500/30 whitespace-nowrap"
                      >
                        {{ cuotasPrestamosSeleccionadas.size }} {{ cuotasPrestamosSeleccionadas.size === 1 ? 'Seleccionada' : 'Seleccionadas' }}
                      </span>
                      <span class="text-xs font-normal text-texto-secundario">
                        • {{ cuotasPrestamosPendientes.length }} cuota{{ cuotasPrestamosPendientes.length !== 1 ? 's' : '' }} pendiente{{ cuotasPrestamosPendientes.length !== 1 ? 's' : '' }}
                      </span>
                    </p>
                  </div>
                </div>
                <ChevronDownIcon 
                  :class="['w-5 h-5 text-texto-suave transition-transform duration-200', cuotasPrestamosDesplegableAbierto ? 'rotate-180' : '']" 
                />
              </button>
              
              <Transition
                enter-active-class="transition duration-300 ease-out"
                enter-from-class="opacity-0 max-h-0"
                enter-to-class="opacity-100 max-h-[1000px]"
                leave-active-class="transition duration-200 ease-in"
                leave-from-class="opacity-100 max-h-[1000px]"
                leave-to-class="opacity-0 max-h-0"
              >
                <div v-show="cuotasPrestamosDesplegableAbierto" class="border-t border-borde bg-superficie-tarjeta">
                  <div v-if="cuotasPrestamosPendientes.length === 0" class="p-6 text-center">
                    <p class="text-sm text-texto-suave">No hay cuotas de préstamos pendientes</p>
                  </div>
                  <div v-else class="p-2 space-y-2 max-h-64 overflow-y-auto">
                    <div
                      v-for="(cuotaPrestamo, index) in cuotasPrestamosPendientes"
                      :key="cuotaPrestamo.id"
                      @click="toggleCuotaPrestamoSeleccionada(cuotaPrestamo.id)"
                      :class="[
                        'bg-gradient-to-br rounded-lg p-2.5 border transition-all cursor-pointer',
                        cuotasPrestamosSeleccionadas.has(cuotaPrestamo.id)
                          ? 'from-blue-100 oscuro:from-blue-500/15 to-indigo-100 oscuro:to-indigo-500/10 border-blue-400 shadow-md'
                          : 'from-superficie-suave to-blue-50/30 oscuro:to-blue-500/10 border-borde hover:border-blue-300 oscuro:hover:border-blue-500/30 hover:shadow-sm'
                      ]"
                    >
                      <div class="flex items-center gap-2.5">
                        <!-- Checkbox -->
                        <div class="flex-shrink-0">
                          <div :class="[
                            'w-5 h-5 rounded border-2 flex items-center justify-center transition-all',
                            cuotasPrestamosSeleccionadas.has(cuotaPrestamo.id)
                              ? 'bg-blue-500 border-blue-500'
                              : 'bg-superficie-tarjeta border-borde-fuerte'
                          ]">
                            <svg v-if="cuotasPrestamosSeleccionadas.has(cuotaPrestamo.id)" class="w-3.5 h-3.5 text-white" fill="currentColor" viewBox="0 0 20 20">
                              <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
                            </svg>
                          </div>
                        </div>
                        <!-- Contenido compacto -->
                        <div class="flex-1 min-w-0">
                          <div class="flex items-center justify-between gap-2 mb-1">
                            <h4 class="font-semibold text-texto truncate text-sm">
                              Cuota #{{ cuotaPrestamo.numero_cuota }} - {{ formatDate(cuotaPrestamo.fecha_proyectada) }}
                            </h4>
                            <!-- Destacado: lo abonado a esta cuota del préstamo (no el saldo pendiente) -->
                            <div class="text-right flex-shrink-0">
                              <p class="text-[10px] font-semibold text-texto-suave uppercase tracking-wide leading-tight">Pagado</p>
                              <p class="text-xs font-bold text-blue-600 oscuro:text-blue-300 leading-tight">
                                ${{ formatMoney(cuotaPrestamo.valor_pagado || 0) }}
                              </p>
                              <p
                                v-if="(cuotaPrestamo.valor_pendiente || 0) > 0"
                                class="text-[10px] font-medium text-amber-700 oscuro:text-amber-300 leading-tight mt-0.5"
                              >
                                Falta ${{ formatMoney(cuotaPrestamo.valor_pendiente || 0) }}
                              </p>
                              <!-- Mora a la fecha de pago del modal: se cobra primero y va al fondo -->
                              <p
                                v-if="moraCuotaPrestamo(cuotaPrestamo) > 0"
                                class="text-[10px] font-semibold text-rose-700 oscuro:text-rose-300 leading-tight mt-0.5"
                              >
                                + Mora ${{ formatMoney(moraCuotaPrestamo(cuotaPrestamo)) }}
                              </p>
                            </div>
                          </div>
                          <span
                            v-if="cuotasPrestamosDeLaCuotaActual.has(cuotaPrestamo.id)"
                            class="text-[10px] font-medium text-blue-600 oscuro:text-blue-300 bg-blue-100 oscuro:bg-blue-500/15 px-1.5 py-0.5 rounded inline-block"
                          >
                            Programada para este período
                          </span>
                          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                            <span class="text-texto-suave">
                              Valor cuota: <span class="font-semibold text-texto-medio">${{ formatMoney(cuotaPrestamo.valor_cuota || 0) }}</span>
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Transition>
              </template>
            </div>
          </div>
        </div>

          <!-- Natiscroll: velo + «Desliza para ver más» (mismo patrón que Préstamos) -->
          <div
            v-show="hayNatiscrollModalPago"
            class="pointer-events-none absolute inset-x-0 bottom-0 z-10"
            aria-hidden="true"
          >
            <div
              class="absolute inset-x-0 bottom-0 z-0 h-36 bg-gradient-to-t from-superficie-tarjeta/88 via-superficie-tarjeta/40 to-transparent"
              aria-hidden="true"
            />
            <div
              class="relative z-[2] flex justify-center px-5 pb-[max(0.85rem,env(safe-area-inset-bottom,0px))] pt-12"
            >
              <div
                class="desliza-modal-hint inline-flex max-w-[min(100%,17.5rem)] shrink-0 flex-row items-center gap-2.5 rounded-full border border-white/35 bg-[#1B5E37]/82 px-5 py-2.5 shadow-[0_8px_24px_-6px_rgba(27,94,55,0.45)] ring-1 ring-white/20 sm:max-w-[min(100%,19rem)] sm:gap-3 sm:px-6 sm:py-3"
              >
                <p class="min-w-0 flex-1 text-left font-display text-[0.8125rem] font-semibold leading-snug text-white sm:text-sm">
                  Desliza para ver más
                </p>
                <ChevronDownIcon class="desliza-modal-hint__chevron h-5 w-5 shrink-0 text-white/95" stroke-width="2.25" />
              </div>
            </div>
          </div>
        </div>

      <!-- Pie fijo (fuera del scroll; skill natillerapp-modals) -->
      <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-6 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))] space-y-3">
        <div class="flex gap-3">
          <button 
            type="button"
            class="btn-modal-secondary flex-1"
            @click="cerrarModalPago"
          >
            Cancelar
          </button>
          <button 
            type="button"
            data-guia="pago-confirmar"
            class="btn-modal-primary flex-1"
            :disabled="cuotasStore.loading || getValorPagoTotal() <= 0"
            @click="mostrarConfirmacionPago()"
          >
            {{ cuotasStore.loading ? 'Registrando...' : 'Registrar Pago' }}
          </button>
        </div>
      </div>
    </ModalWrapper>

    <!-- Modal Historial de Ajustes — natillerapp-modals (z-70 encima de otros modales) -->
    <ModalWrapper
      :show="!!modalHistorialAjustes"
      :z-index="70"
      align="bottom"
      :persistent="true"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden overscroll-contain"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-2xl max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="42rem"
      @close="requestCloseTopModal"
    >
      <div class="flex-shrink-0 bg-[#1B5E37] text-white sm:hidden">
        <div class="flex items-center gap-2 pl-3 pr-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 min-h-[4.2rem]">
          <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
            <InformationCircleIcon class="h-5 w-5 text-[#1B5E37]" />
          </div>
          <div class="min-w-0 flex-1 text-left">
            <h3 class="font-display text-base font-bold leading-tight text-white">Historial de ajustes</h3>
            <p class="mt-0.5 text-[0.6875rem] leading-snug text-white/90">Cambios en el valor de la cuota</p>
          </div>
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 touch-manipulation"
            aria-label="Cerrar"
            @click="requestCloseTopModal"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>
      </div>
      <div class="hidden sm:block flex-shrink-0 bg-[#1B5E37] text-white">
        <div class="flex items-start px-3 pb-5 pt-[max(1rem,env(safe-area-inset-top))]">
          <div class="w-11 shrink-0" aria-hidden="true" />
          <div class="flex min-w-0 flex-1 flex-col items-center px-2 text-center">
            <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
            <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
              <InformationCircleIcon class="h-6 w-6 text-[#1B5E37]" />
            </div>
            <h3 class="mt-2 font-display text-lg font-bold leading-tight text-white">Historial de ajustes</h3>
            <p class="mt-1 text-xs leading-snug text-white/90">Cambios realizados en el valor de la cuota</p>
          </div>
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 touch-manipulation"
            aria-label="Cerrar"
            @click="requestCloseTopModal"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>
      </div>

      <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-superficie-tarjeta">
        <div
          ref="contenidoScrollHistorialAjustesRef"
          class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6 [-webkit-overflow-scrolling:touch]"
          @scroll.passive="programarNatiscrollModalHistorialAjustes"
        >
          <!-- Información del socio -->
          <div class="bg-gradient-to-br from-superficie-suave to-superficie-hundida p-5 rounded-xl border border-borde shadow-sm mb-6">
            <div class="flex items-center gap-3">
              <img 
                v-if="cuotaSeleccionada?.socio_natillera?.socio"
                :src="getAvatarUrl(cuotaSeleccionada.socio_natillera.socio.nombre, cuotaSeleccionada.socio_natillera.socio.avatar_seed, cuotaSeleccionada.socio_natillera.socio.avatar_style)" 
                :alt="cuotaSeleccionada.socio_natillera.socio.nombre"
                class="w-12 h-12 rounded-xl flex-shrink-0 border-2 border-natillera-200 oscuro:border-natillera-500/30 shadow-md object-cover"
              />
              <div class="flex-1">
                <p class="font-semibold text-texto">
                  {{ cuotaSeleccionada?.socio_natillera?.socio?.nombre || 'Socio' }}
                </p>
                <p class="text-xs text-texto-suave">
                  {{ getMesLabel(cuotaSeleccionada?.mes) }} {{ cuotaSeleccionada?.anio }}
                  <span v-if="cuotaSeleccionada?.quincena === 1 || cuotaSeleccionada?.quincena === 2" class="text-purple-600 oscuro:text-purple-300">- Q{{ cuotaSeleccionada.quincena }}</span>
                </p>
              </div>
              <div class="text-right">
                <p class="text-xs text-texto-suave mb-1">Valor Actual</p>
                <p class="text-lg font-bold text-natillera-700 oscuro:text-natillera-300">
                  ${{ formatMoney(cuotaSeleccionada?.valor_cuota || 0) }}
                </p>
              </div>
            </div>
          </div>

          <!-- Lista de ajustes -->
          <div class="space-y-4">
            <div
              v-for="(ajuste, index) in obtenerAjustesFormateados(cuotaSeleccionada)"
              :key="index"
              class="bg-gradient-to-br from-blue-50 oscuro:from-blue-500/15 via-indigo-50 oscuro:via-indigo-500/10 to-purple-50 oscuro:to-purple-500/10 p-5 rounded-xl border-2 border-blue-200 oscuro:border-blue-500/30 shadow-sm hover:shadow-md transition-all"
            >
              <div class="flex items-start gap-4">
                <!-- Icono y número -->
                <div class="flex-shrink-0">
                  <div class="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-md">
                    <span class="text-white font-bold text-lg">{{ index + 1 }}</span>
                  </div>
                </div>
                
                <!-- Contenido del ajuste -->
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-2 mb-2">
                    <CalendarIcon class="w-4 h-4 text-blue-600 oscuro:text-blue-300" />
                    <p class="text-xs font-semibold text-blue-700 oscuro:text-blue-300">
                      {{ ajuste.fecha }}
                    </p>
                  </div>
                  
                  <div class="space-y-3">
                    <!-- Cambio de valor -->
                    <div class="bg-superficie-tarjeta/60 rounded-lg p-3 border border-blue-100 oscuro:border-blue-500/30">
                      <p class="text-xs text-texto-secundario mb-2 font-medium">Cambio de Valor</p>
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="px-3 py-1.5 bg-superficie-hundida rounded-lg text-sm font-semibold text-texto-medio">
                          ${{ formatMoney(ajuste.valorAnterior) }}
                        </span>
                        <ArrowRightIcon class="w-4 h-4 text-blue-600 oscuro:text-blue-300 flex-shrink-0" />
                        <span class="px-3 py-1.5 bg-blue-100 oscuro:bg-blue-500/15 rounded-lg text-sm font-semibold text-blue-700 oscuro:text-blue-300">
                          ${{ formatMoney(ajuste.valorNuevo) }}
                        </span>
                        <span class="px-3 py-1.5 rounded-lg text-xs font-semibold"
                          :class="ajuste.diferencia >= 0 ? 'bg-green-100 oscuro:bg-green-500/15 text-green-700 oscuro:text-green-300' : 'bg-red-100 oscuro:bg-red-500/15 text-red-700 oscuro:text-red-300'">
                          {{ ajuste.diferencia >= 0 ? '+' : '' }}${{ formatMoney(Math.abs(ajuste.diferencia)) }}
                        </span>
                      </div>
                    </div>

                    <!-- Estado del pago -->
                    <div v-if="ajuste.valorPagado !== null || ajuste.pendiente !== null" class="grid grid-cols-2 gap-2">
                      <div v-if="ajuste.valorPagado !== null" class="bg-green-50 oscuro:bg-green-500/15 rounded-lg p-3 border border-green-200 oscuro:border-green-500/30">
                        <p class="text-xs text-texto-secundario mb-1 font-medium">Pagado</p>
                        <p class="text-sm font-bold text-green-700 oscuro:text-green-300">
                          ${{ formatMoney(ajuste.valorPagado) }}
                        </p>
                      </div>
                      <div v-if="ajuste.pendiente !== null" class="bg-orange-50 oscuro:bg-orange-500/15 rounded-lg p-3 border border-orange-200 oscuro:border-orange-500/30">
                        <p class="text-xs text-texto-secundario mb-1 font-medium">Pendiente</p>
                        <p class="text-sm font-bold text-orange-700 oscuro:text-orange-300">
                          ${{ formatMoney(ajuste.pendiente) }}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Mensaje si no hay ajustes -->
            <div v-if="!tieneAjuste(cuotaSeleccionada)" class="text-center py-12">
              <div class="w-16 h-16 bg-superficie-hundida rounded-full flex items-center justify-center mx-auto mb-4">
                <InformationCircleIcon class="w-8 h-8 text-texto-tenue" />
              </div>
              <p class="text-texto-suave font-medium">No hay ajustes registrados</p>
              <p class="text-sm text-texto-tenue mt-1">Esta cuota no ha tenido cambios en su valor</p>
            </div>
          </div>
        </div>
        <div
          v-show="hayNatiscrollModalHistorialAjustes"
          class="pointer-events-none absolute inset-x-0 bottom-0 z-10"
          aria-hidden="true"
        >
          <div class="absolute inset-x-0 bottom-0 z-0 h-24 bg-gradient-to-t from-superficie-tarjeta/88 via-superficie-tarjeta/40 to-transparent" />
          <div class="relative z-[2] flex justify-center px-5 pb-3 pt-10">
            <div class="desliza-modal-hint inline-flex max-w-[min(100%,17.5rem)] shrink-0 flex-row items-center gap-2.5 rounded-full border border-white/35 bg-[#1B5E37]/82 px-5 py-2.5 shadow-[0_8px_24px_-6px_rgba(27,94,55,0.45)] ring-1 ring-white/20 sm:max-w-[min(100%,19rem)] sm:gap-3 sm:px-6 sm:py-3">
              <p class="min-w-0 flex-1 text-left font-display text-[0.8125rem] font-semibold leading-snug text-white sm:text-sm">
                Desliza para ver más
              </p>
              <ChevronDownIcon class="desliza-modal-hint__chevron h-5 w-5 shrink-0 text-white/95" stroke-width="2.25" />
            </div>
          </div>
        </div>
      </div>

        <!-- Footer -->
        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-6 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
          <button
            type="button"
            class="btn-modal-secondary w-full"
            @click="requestCloseTopModal"
          >
            Cerrar
          </button>
        </div>
    </ModalWrapper>

    <!--
      Pago mayor a lo que se debe (skill natillerapp-modals). Pequeña a propósito: un título,
      dos opciones y volver. Sin natiscroll: el cuerpo son dos botones y no desborda en
      ninguna pantalla soportada. Elegir una opción ya es continuar: pasa a la confirmación.
    -->
    <ModalWrapper
      :show="!!modalExcedente"
      :z-index="65"
      align="bottom"
      :persistent="true"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-[65] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden overscroll-contain"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-sm max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="24rem"
      @close="requestCloseTopModal"
    >
      <!-- Cabecera móvil: fila — icono | títulos | X -->
      <div class="flex-shrink-0 bg-[#1B5E37] text-white sm:hidden">
        <div class="flex items-center gap-2 pl-3 pr-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 min-h-[4.2rem]">
          <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
            <BanknotesIcon class="h-5 w-5 text-[#1B5E37]" />
          </div>
          <div class="min-w-0 flex-1 text-left">
            <h3 class="font-display text-base font-bold leading-tight text-white">Sobran ${{ formatMoney(excedentePagoModal) }}</h3>
            <p class="mt-0.5 text-[0.6875rem] leading-snug text-white/90">¿Qué hacemos con ellos?</p>
          </div>
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 active:bg-white/20 [-webkit-tap-highlight-color:transparent] touch-manipulation"
            aria-label="Cerrar"
            @click="requestCloseTopModal"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>
      </div>
      <!-- Cabecera desktop: tres columnas — reserva | icono+títulos centrados | X -->
      <div class="hidden sm:block flex-shrink-0 bg-[#1B5E37] text-white">
        <div class="flex items-start px-4 pb-5 pt-[max(1rem,env(safe-area-inset-top))]">
          <div class="w-11 shrink-0" aria-hidden="true" />
          <div class="flex min-w-0 flex-1 flex-col items-center text-center">
            <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
            <div class="flex h-[3.2rem] w-[3.2rem] shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
              <BanknotesIcon class="h-6 w-6 text-[#1B5E37]" />
            </div>
            <h3 class="mt-2.5 font-display text-lg font-bold leading-tight text-white">Sobran ${{ formatMoney(excedentePagoModal) }}</h3>
            <p class="mt-1 px-1 text-xs leading-snug text-white/90">¿Qué hacemos con ellos?</p>
          </div>
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 active:bg-white/20 [-webkit-tap-highlight-color:transparent] touch-manipulation"
            aria-label="Cerrar"
            @click="requestCloseTopModal"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>
      </div>

      <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-1 sm:px-5 bg-superficie-tarjeta [-webkit-overflow-scrolling:touch]">
        <div class="grid gap-2.5">
          <button
            type="button"
            :disabled="!excedenteCabeEnSiguientes"
            class="flex min-h-[44px] w-full touch-manipulation items-center gap-3 rounded-xl border-2 border-borde bg-superficie-tarjeta p-3 text-left transition-colors hover:border-natillera-400 active:bg-natillera-50 oscuro:active:bg-natillera-500/10 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:border-borde"
            @click="elegirDestinoExcedente('siguientes')"
          >
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-natillera-50 oscuro:bg-natillera-500/15 text-natillera-700 oscuro:text-natillera-300">
              <ArrowRightIcon class="h-5 w-5" aria-hidden="true" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-bold text-texto">Abonar a la siguiente cuota</span>
              <span class="mt-0.5 block truncate text-xs text-texto-suave">{{ resumenAbonoExcedente }}</span>
            </span>
            <ChevronRightIcon class="h-5 w-5 shrink-0 text-texto-suave" aria-hidden="true" />
          </button>

          <button
            type="button"
            class="flex min-h-[44px] w-full touch-manipulation items-center gap-3 rounded-xl border-2 border-borde bg-superficie-tarjeta p-3 text-left transition-colors hover:border-natillera-400 active:bg-natillera-50 oscuro:active:bg-natillera-500/10"
            @click="elegirDestinoExcedente('ahorro')"
          >
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-natillera-50 oscuro:bg-natillera-500/15 text-natillera-700 oscuro:text-natillera-300">
              <BanknotesIcon class="h-5 w-5" aria-hidden="true" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-bold text-texto">Ahorrar</span>
              <span class="mt-0.5 block text-xs text-texto-suave">Se le devuelve en el cierre</span>
            </span>
            <ChevronRightIcon class="h-5 w-5 shrink-0 text-texto-suave" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div class="flex-shrink-0 bg-superficie-tarjeta px-4 pt-3 sm:px-5 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
        <button type="button" class="btn-modal-secondary w-full" @click="requestCloseTopModal">Cambiar el valor</button>
      </div>
    </ModalWrapper>

    <!-- Modal Confirmación Antes de Registrar Pago (skill natillerapp-modals) -->
    <ModalWrapper
      :show="!!modalConfirmarPago"
      :z-index="65"
      align="bottom"
      :persistent="true"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-[65] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden overscroll-contain"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="28rem"
      @close="requestCloseTopModal"
    >
      <!-- Cabecera móvil: fila — icono | títulos | X -->
      <div class="flex-shrink-0 bg-[#1B5E37] text-white sm:hidden">
        <div class="flex items-center gap-2 pl-3 pr-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 min-h-[4.2rem]">
          <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
            <CheckCircleIcon class="h-5 w-5 text-[#1B5E37]" />
          </div>
          <div class="min-w-0 flex-1 text-left">
            <h3 class="font-display text-base font-bold leading-tight text-white">
              Confirmar Pago
            </h3>
            <p class="mt-0.5 text-[0.6875rem] leading-snug text-white/90">
              Revisa el desglose antes de registrar
            </p>
          </div>
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 active:bg-white/20 [-webkit-tap-highlight-color:transparent] touch-manipulation"
            aria-label="Cerrar"
            @click="requestCloseTopModal"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>
      </div>
      <!-- Cabecera desktop: tres columnas — reserva | icono+títulos centrados | X -->
      <div class="hidden sm:block flex-shrink-0 bg-[#1B5E37] text-white">
        <div class="flex items-start px-4 pb-5 pt-[max(1rem,env(safe-area-inset-top))]">
          <div class="w-11 shrink-0" aria-hidden="true" />
          <div class="flex min-w-0 flex-1 flex-col items-center text-center">
            <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
            <div class="flex h-[3.2rem] w-[3.2rem] shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
              <CheckCircleIcon class="h-6 w-6 text-[#1B5E37]" />
            </div>
            <h3 class="mt-2.5 font-display text-lg font-bold leading-tight text-white">
              Confirmar Pago
            </h3>
            <p class="mt-1 px-1 text-xs leading-snug text-white/90">
              Revisa el desglose antes de registrar
            </p>
          </div>
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 active:bg-white/20 [-webkit-tap-highlight-color:transparent] touch-manipulation"
            aria-label="Cerrar"
            @click="requestCloseTopModal"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>
      </div>

      <!-- Cuerpo scrolleable + natiscroll (velo + hint; patrón skill modales) -->
      <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          ref="contenidoScrollConfirmarPagoRef"
          class="min-h-0 overflow-y-auto flex-1 px-4 sm:px-6 pt-5 pb-0 space-y-4 bg-superficie-tarjeta overscroll-contain [-webkit-overflow-scrolling:touch]"
          @scroll.passive="programarNatiscrollModalConfirmarPago"
        >
          <!-- Total a pagar (hero) -->
          <div class="rounded-xl border border-[#1B5E37]/15 oscuro:border-marca-tinta/15 bg-marca-suave p-5 shadow-sm">
            <div class="flex items-center justify-between gap-3">
              <div class="min-w-0">
                <p class="text-[11px] font-semibold uppercase tracking-wide text-marca-tinta/80">Total a pagar</p>
                <p class="mt-1 font-display text-3xl font-bold text-marca-tinta tabular-nums">
                  ${{ formatMoney(desglosePagoConfirmacion?.total || 0) }}
                </p>
              </div>
              <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-superficie-tarjeta shadow-sm">
                <CurrencyDollarIcon class="h-6 w-6 text-marca-tinta" />
              </div>
            </div>

            <!-- Pagado anteriormente (parcial) -->
            <div
              v-if="(desglosePagoConfirmacion?.valorPagadoAnteriorTotal || 0) > 0"
              class="mt-4 flex items-center justify-between border-t border-[#1B5E37]/15 oscuro:border-marca-tinta/15 pt-3"
            >
              <span class="text-sm font-medium text-marca-tinta/90">Pagado anteriormente</span>
              <span class="text-base font-bold text-marca-tinta tabular-nums">
                ${{ formatMoney(desglosePagoConfirmacion?.valorPagadoAnteriorTotal || 0) }}
              </span>
            </div>
          </div>

          <!-- Forma de pago (destacada — evita errores de selección) -->
          <div
            class="relative overflow-hidden rounded-xl p-3.5 text-white shadow-md ring-1 ring-white/10"
            :class="desglosePagoConfirmacion?.tipoPago === 'transferencia'
              ? 'bg-gradient-to-br from-blue-600 to-indigo-700'
              : 'bg-gradient-to-br from-[#1B5E37] to-[#124228]'"
          >
            <!-- Detalle decorativo -->
            <div class="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />
            <div class="relative flex items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/30 backdrop-blur-sm">
                  <CreditCardIcon
                    v-if="desglosePagoConfirmacion?.tipoPago === 'transferencia'"
                    class="h-5 w-5 text-white"
                  />
                  <BanknotesIcon v-else class="h-5 w-5 text-white" />
                </div>
                <div class="min-w-0">
                  <p class="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/75">Forma de pago</p>
                  <p class="mt-0.5 font-display text-base font-bold leading-tight text-white">
                    {{ desglosePagoConfirmacion?.tipoPago === 'transferencia' ? 'Transferencia' : 'Efectivo' }}
                  </p>
                </div>
              </div>
              <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/20 ring-1 ring-white/30">
                <CheckIcon class="h-4 w-4 text-white" stroke-width="2.5" />
              </div>
            </div>
          </div>

          <!-- Pago pendiente tras este pago (parcial) -->
          <div
            v-if="desglosePagoConfirmacion?.esParcial && (desglosePagoConfirmacion?.pendienteDespuesPago || 0) > 0"
            class="rounded-xl border border-amber-200 oscuro:border-amber-500/30 bg-amber-50/80 oscuro:bg-amber-500/15 p-3.5"
          >
            <div class="flex items-center justify-between gap-3">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-superficie-tarjeta shadow-sm">
                  <ClockIcon class="h-5 w-5 text-amber-600 oscuro:text-amber-300" />
                </div>
                <div class="min-w-0">
                  <p class="text-sm font-semibold text-amber-900 oscuro:text-amber-300">Pago pendiente</p>
                  <p class="text-[11px] text-amber-700 oscuro:text-amber-300">Después de este pago</p>
                </div>
              </div>
              <span class="text-base font-bold text-amber-900 oscuro:text-amber-300 tabular-nums">
                ${{ formatMoney(desglosePagoConfirmacion?.pendienteDespuesPago || 0) }}
              </span>
            </div>
          </div>

          <!-- Desglose del pago -->
          <div>
            <p class="mb-2 text-[11px] font-semibold uppercase tracking-wide text-texto-suave">Desglose del pago</p>
            <div class="space-y-1.5">
              <!-- Cuota -->
              <div
                v-if="(desglosePagoConfirmacion?.cuota || 0) > 0"
                class="flex items-center justify-between rounded-lg border border-borde bg-superficie-tarjeta px-3 py-2.5"
              >
                <div class="flex items-center gap-2.5 min-w-0">
                  <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-marca-suave">
                    <BanknotesIcon class="h-4 w-4 text-marca-tinta" />
                  </div>
                  <span class="text-sm font-medium text-texto-medio">Cuota</span>
                </div>
                <span class="text-sm font-semibold text-texto-fuerte tabular-nums">${{ formatMoney(desglosePagoConfirmacion?.cuota || 0) }}</span>
              </div>

              <!-- Sanción -->
              <div
                v-if="(desglosePagoConfirmacion?.sancion || 0) > 0"
                class="flex items-center justify-between rounded-lg border border-red-200 oscuro:border-red-500/30 bg-red-50/60 oscuro:bg-red-500/15 px-3 py-2.5"
              >
                <div class="flex items-center gap-2.5 min-w-0">
                  <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-superficie-tarjeta">
                    <ExclamationTriangleIcon class="h-4 w-4 text-red-600 oscuro:text-red-300" />
                  </div>
                  <span class="text-sm font-medium text-texto-medio">Sanción</span>
                </div>
                <span class="text-sm font-semibold text-red-700 oscuro:text-red-300 tabular-nums">${{ formatMoney(desglosePagoConfirmacion?.sancion || 0) }}</span>
              </div>

              <!-- Actividades -->
              <div
                v-if="(desglosePagoConfirmacion?.actividades || 0) > 0"
                class="flex items-center justify-between rounded-lg border border-purple-200 oscuro:border-purple-500/30 bg-purple-50/60 oscuro:bg-purple-500/15 px-3 py-2.5"
              >
                <div class="flex items-center gap-2.5 min-w-0">
                  <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-superficie-tarjeta">
                    <CalendarDaysIcon class="h-4 w-4 text-purple-600 oscuro:text-purple-300" />
                  </div>
                  <span class="text-sm font-medium text-texto-medio">
                    Actividades
                    <span class="text-xs text-texto-suave">({{ desglosePagoConfirmacion?.cantidadActividades || 0 }})</span>
                  </span>
                </div>
                <span class="text-sm font-semibold text-purple-700 oscuro:text-purple-300 tabular-nums">${{ formatMoney(desglosePagoConfirmacion?.actividades || 0) }}</span>
              </div>

              <!-- Cuotas de préstamos -->
              <div
                v-if="(desglosePagoConfirmacion?.cuotasPrestamos || 0) > 0"
                class="overflow-hidden rounded-lg border border-blue-200 oscuro:border-blue-500/30 bg-blue-50/60 oscuro:bg-blue-500/15"
              >
                <div class="flex items-center justify-between px-3 py-2.5">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-superficie-tarjeta">
                      <CurrencyDollarIcon class="h-4 w-4 text-blue-600 oscuro:text-blue-300" />
                    </div>
                    <span class="text-sm font-medium text-texto-medio">
                      Cuotas de préstamos
                      <span class="text-xs text-texto-suave">({{ desglosePagoConfirmacion?.cantidadCuotasPrestamos || 0 }})</span>
                    </span>
                  </div>
                  <span class="text-sm font-semibold text-blue-700 oscuro:text-blue-300 tabular-nums">${{ formatMoney(desglosePagoConfirmacion?.cuotasPrestamos || 0) }}</span>
                </div>
                <div
                  v-if="desglosePagoConfirmacion?.cuotasPrestamosDetalle && desglosePagoConfirmacion.cuotasPrestamosDetalle.length > 0"
                  class="space-y-1 border-t border-blue-200/80 oscuro:border-blue-500/30 bg-blue-100/40 oscuro:bg-blue-500/15 px-3 py-2"
                >
                  <div
                    v-for="(cuotaPrestamo, index) in desglosePagoConfirmacion.cuotasPrestamosDetalle"
                    :key="index"
                    class="flex items-center justify-between text-xs"
                  >
                    <span class="flex items-center gap-1.5 text-texto-secundario min-w-0 truncate">
                      <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                      <span class="truncate">{{ cuotaPrestamo.nombre }}</span>
                    </span>
                    <span class="shrink-0 font-semibold text-blue-700 oscuro:text-blue-300 tabular-nums">${{ formatMoney(cuotaPrestamo.valor || 0) }}</span>
                  </div>
                </div>
              </div>

              <!-- 4×1000 (GMF) -->
              <div
                v-if="(desglosePagoConfirmacion?.impuesto4x1000 || 0) > 0"
                class="flex items-center justify-between rounded-lg border border-sky-200 oscuro:border-sky-500/30 bg-sky-50/60 oscuro:bg-sky-500/15 px-3 py-2.5"
              >
                <div class="flex items-center gap-2.5 min-w-0">
                  <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-superficie-tarjeta">
                    <BuildingOffice2Icon class="h-4 w-4 text-sky-700 oscuro:text-sky-300" />
                  </div>
                  <span class="text-sm font-medium text-texto-medio">4×1000 (GMF)</span>
                </div>
                <span class="text-sm font-semibold text-sky-700 oscuro:text-sky-300 tabular-nums">${{ formatMoney(desglosePagoConfirmacion?.impuesto4x1000 || 0) }}</span>
              </div>

              <!-- Excedente: ahorro adicional, o un renglón por cada cuota siguiente que recibe abono -->
              <div
                v-if="desglosePagoConfirmacion?.destinoExcedente === 'ahorro'"
                class="flex items-center justify-between rounded-lg border border-natillera-200 oscuro:border-natillera-500/30 bg-natillera-50/60 oscuro:bg-natillera-500/15 px-3 py-2.5"
              >
                <div class="flex items-center gap-2.5 min-w-0">
                  <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-superficie-tarjeta">
                    <BanknotesIcon class="h-4 w-4 text-natillera-700 oscuro:text-natillera-300" />
                  </div>
                  <span class="text-sm font-medium text-texto-medio">Ahorro adicional</span>
                </div>
                <span class="text-sm font-semibold text-natillera-700 oscuro:text-natillera-300 tabular-nums">${{ formatMoney(desglosePagoConfirmacion?.excedente || 0) }}</span>
              </div>
              <div
                v-if="desglosePagoConfirmacion?.destinoExcedente === 'siguientes'"
                class="rounded-lg border border-natillera-200 oscuro:border-natillera-500/30 bg-natillera-50/60 oscuro:bg-natillera-500/15 px-3 py-2.5"
              >
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-superficie-tarjeta">
                      <ArrowRightIcon class="h-4 w-4 text-natillera-700 oscuro:text-natillera-300" />
                    </div>
                    <span class="text-sm font-medium text-texto-medio">Abono a siguientes cuotas</span>
                  </div>
                  <span class="text-sm font-semibold text-natillera-700 oscuro:text-natillera-300 tabular-nums">${{ formatMoney(desglosePagoConfirmacion?.excedente || 0) }}</span>
                </div>
                <div class="mt-1.5 space-y-1 pl-10">
                  <div
                    v-for="abono in desglosePagoConfirmacion.abonosExcedente"
                    :key="abono.id"
                    class="flex justify-between gap-2 text-xs text-texto-suave"
                  >
                    <span class="min-w-0">{{ abono.periodo }}</span>
                    <span class="shrink-0 font-semibold tabular-nums">${{ formatMoney(abono.valor) }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Natiscroll: velo + «Desliza para ver más» -->
        <div
          v-show="hayNatiscrollModalConfirmarPago"
          class="pointer-events-none absolute inset-x-0 bottom-0 z-10"
          aria-hidden="true"
        >
          <div
            class="absolute inset-x-0 bottom-0 z-0 h-36 bg-gradient-to-t from-superficie-tarjeta/88 via-superficie-tarjeta/40 to-transparent"
            aria-hidden="true"
          />
          <div class="relative z-[2] flex justify-center px-5 pb-[max(0.85rem,env(safe-area-inset-bottom,0px))] pt-12">
            <div
              class="desliza-modal-hint inline-flex max-w-[min(100%,17.5rem)] shrink-0 flex-row items-center gap-2.5 rounded-full border border-white/35 bg-[#1B5E37]/82 px-5 py-2.5 shadow-[0_8px_24px_-6px_rgba(27,94,55,0.45)] ring-1 ring-white/20 sm:max-w-[min(100%,19rem)] sm:gap-3 sm:px-6 sm:py-3"
            >
              <p class="min-w-0 flex-1 text-left font-display text-[0.8125rem] font-semibold leading-snug text-white sm:text-sm">
                Desliza para ver más
              </p>
              <ChevronDownIcon class="desliza-modal-hint__chevron h-5 w-5 shrink-0 text-white/95" stroke-width="2.25" />
            </div>
          </div>
        </div>
      </div>

      <!-- Pie fijo confirmar pago (fuera del scroll) -->
      <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))] pt-4 space-y-3 sm:px-6">
        <button
          type="button"
          class="btn-modal-primary w-full"
          @click="confirmarYRegistrarPago"
        >
          Confirmar y Registrar
        </button>
        <button
          type="button"
          class="btn-modal-secondary w-full"
          @click="requestCloseTopModal"
        >
          Cancelar
        </button>
      </div>
    </ModalWrapper>

    <!-- Modal Confirmación de Pago con Comprobante Visual (skill natillerapp-modals) -->
    <ModalWrapper
      :show="!!modalConfirmacion"
      :z-index="50"
      align="bottom"
      :persistent="true"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden overscroll-contain"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="28rem"
      @close="cerrarConfirmacion"
    >
        <!--
          Sin cabecera de marca: el ticket ya trae la suya (verde, con el tipo de comprobante) y
          dos cabeceras verdes seguidas sobraban. Solo una barra mínima con la confirmación y la X,
          que tiene que seguir a mano (excepción al patrón de la skill de modales, a pedido).
        -->
        <div class="flex flex-shrink-0 items-center gap-2 bg-superficie-tarjeta pl-4 pr-2 pt-[max(0.25rem,env(safe-area-inset-top))]">
          <CheckCircleIcon class="h-5 w-5 flex-shrink-0 text-marca-tinta" aria-hidden="true" />
          <p class="min-w-0 flex-1 truncate text-sm font-bold text-marca-tinta">Pago registrado</p>
          <button
            type="button"
            class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-texto-medio transition hover:bg-superficie-suave active:bg-superficie-hundida [-webkit-tap-highlight-color:transparent] touch-manipulation"
            aria-label="Cerrar"
            @click="cerrarConfirmacion"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>

        <!-- Cuerpo: solo el comprobante hace scroll; las acciones van en el pie fijo -->
        <div
          ref="scrollComprobanteRef"
          @scroll="verificarScrollComprobante"
          class="min-h-0 overflow-y-auto flex-1 p-3 sm:p-6 relative bg-superficie-tarjeta overscroll-contain [-webkit-overflow-scrolling:touch]"
        >
          <!-- Indicador de scroll animado -->
          <Transition
            enter-active-class="transition duration-500 ease-out"
            enter-from-class="opacity-0 translate-y-2"
            enter-to-class="opacity-100 translate-y-0"
            leave-active-class="transition duration-300 ease-in"
            leave-from-class="opacity-100 translate-y-0"
            leave-to-class="opacity-0 translate-y-2"
          >
            <div 
              v-if="mostrarIndicadorScroll"
              class="absolute bottom-0 left-0 right-0 flex justify-center pb-3 pt-5 pointer-events-none z-10 bg-gradient-to-t from-superficie-tarjeta/98 via-superficie-tarjeta/85 via-60% to-transparent"
            >
              <div class="flex flex-col items-center gap-2">
                <div class="flex flex-col items-center gap-1.5 px-4 py-2 bg-superficie-tarjeta/80 backdrop-blur-sm rounded-full shadow-lg border border-emerald-100 oscuro:border-emerald-500/30" style="animation: pulse-gentle 4s ease-in-out infinite;">
                  <span class="text-xs text-emerald-600 oscuro:text-emerald-300 font-semibold">Desliza para ver más</span>
                  <ChevronDownIcon class="w-4 h-4 text-emerald-500" style="animation: bounce-subtle 1.5s ease-in-out infinite;" />
                </div>
              </div>
            </div>
          </Transition>

          <!-- Comprobante Visual (esto se convierte en imagen) -->
          <!-- Se captura como imagen y se comparte: siempre en claro (skill modo oscuro, regla 6) -->
          <div 
            id="comprobante-pago"
            ref="comprobanteRef"
            data-tema="claro"
            class="bg-superficie-tarjeta rounded-2xl overflow-hidden"
            style="box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);"
          >
          <!-- Cabecera con la identidad del tipo: pago de cuota -->
          <div style="background: #1B5E37; padding: 14px 16px;">
            <TipoComprobante clave="cuota" />
          </div>
          <!-- Contenido del comprobante con fondo verdoso claro -->
          <div class="comprobante-content" style="background: #ecfdf5; padding: 14px 12px; color: #1f2937;">
            
            <!-- SECCIÓN 1: INFORMACIÓN DEL PAGO (Parte Superior) -->
            <div style="background: white; padding: 12px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06); margin-bottom: 10px;">
              <!-- Valor pagado y estado -->
              <div style="text-align: center; margin-bottom: 10px;">
                <p style="color: #6b7280; font-size: 9px; margin: 0 0 4px 0; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">MONTO PAGADO</p>
                <p style="font-size: 28px; font-weight: 900; margin: 0 0 4px 0; letter-spacing: -1px; color: #059669;">
                  ${{ formatMoney(pagoRegistrado?.valor) }}
                </p>
                <div 
                  :style="pagoRegistrado?.esParcial
                    ? 'background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%); border: 1.5px solid #fcd34d;'
                    : 'background: linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%); border: 1.5px solid #10b981;'"
                  style="border-radius: 12px; padding: 4px 10px; display: inline-flex; align-items: center; gap: 4px;"
                >
                  <span 
                    :style="pagoRegistrado?.esParcial
                      ? 'width: 5px; height: 5px; background: #f59e0b;'
                      : 'width: 5px; height: 5px; background: #10b981;'"
                    style="border-radius: 50%; display: inline-block;"
                  ></span>
                  <p 
                    :style="pagoRegistrado?.esParcial
                      ? 'color: #f59e0b;'
                      : 'color: #059669;'"
                    style="font-size: 9px; margin: 0; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px;"
                  >
                    {{ pagoRegistrado?.esParcial ? 'PAGO PARCIAL' : 'PAGO COMPLETO' }}
                  </p>
                </div>
                <!-- Código de comprobante sutil -->
                <p v-if="pagoRegistrado?.codigoComprobante" style="color: #9ca3af; font-size: 11px; margin: 6px 0 0 0; font-weight: 500; letter-spacing: 0.3px; font-family: 'Courier New', monospace;">
                  {{ pagoRegistrado.codigoComprobante }}
                </p>
              </div>
              
              <!-- Grid compacto: Nombre, Período, Fecha, Forma de pago -->
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px;">
                <div>
                  <p style="color: #9ca3af; font-size: 8px; margin: 0 0 3px 0; font-weight: 700; text-transform: uppercase;">Socio</p>
                  <p style="font-weight: 600; font-size: 11px; margin: 0; color: #111827; line-height: 1.2;">{{ pagoRegistrado?.socioNombre }}</p>
                </div>
                <div>
                  <p style="color: #9ca3af; font-size: 8px; margin: 0 0 3px 0; font-weight: 700; text-transform: uppercase;">Período</p>
                  <p style="font-weight: 600; font-size: 11px; margin: 0; color: #111827; line-height: 1.2;">{{ pagoRegistrado?.periodo || 'N/A' }}</p>
                </div>
                <div>
                  <p style="color: #9ca3af; font-size: 8px; margin: 0 0 3px 0; font-weight: 700; text-transform: uppercase;">Fecha</p>
                  <p style="font-weight: 600; font-size: 11px; margin: 0; color: #111827; line-height: 1.4; white-space: pre-line;">{{ pagoRegistrado?.fecha || pagoRegistrado?.fechaCorta || 'N/A' }}</p>
                </div>
                <div>
                  <p style="color: #9ca3af; font-size: 8px; margin: 0 0 3px 0; font-weight: 700; text-transform: uppercase;">Forma de Pago</p>
                  <div style="display: flex; align-items: center; gap: 4px;">
                    <span style="font-size: 12px;">{{ pagoRegistrado?.tipoPago === 'transferencia' ? '💳' : '💵' }}</span>
                    <p style="font-weight: 600; font-size: 11px; margin: 0; color: #111827;">
                      {{ pagoRegistrado?.tipoPago === 'transferencia' ? 'Transferencia' : 'Efectivo' }}
                    </p>
                  </div>
                </div>
              </div>

            </div>

            <!-- SECCIÓN 2: CONCEPTOS PAGADOS (totales de la cuota; siempre visible al reenviar) -->
            <div style="margin-bottom: 10px; background: white; padding: 10px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);">
              <p style="color: #6b7280; font-size: 9px; margin: 0 0 8px 0; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px;">CONCEPTOS PAGADOS</p>
              <div style="display: flex; flex-direction: column; gap: 6px;">
                <!-- Cuota -->
                <div v-if="pagoRegistrado?.valorCuotaPagada > 0" style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 6px 10px; display: flex; justify-content: space-between; align-items: center;">
                  <div style="display: flex; align-items: center; gap: 6px;">
                    <span style="font-size: 14px;">💵</span>
                    <p style="color: #065f46; font-size: 11px; margin: 0; font-weight: 600;">Cuota</p>
                  </div>
                  <p style="font-size: 13px; font-weight: 700; margin: 0; color: #065f46;">${{ formatMoney(pagoRegistrado?.valorCuotaPagada || 0) }}</p>
                </div>
                <!-- Sanción -->
                <div v-if="pagoRegistrado?.valorSancionPagada > 0" style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 6px 10px; display: flex; justify-content: space-between; align-items: center;">
                  <div style="display: flex; align-items: center; gap: 6px;">
                    <div style="width: 20px; height: 20px; background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 4px rgba(220, 38, 38, 0.3);">
                      <span style="color: white; font-size: 12px; font-weight: 900; line-height: 1;">!</span>
                    </div>
                    <p style="color: #991b1b; font-size: 11px; margin: 0; font-weight: 600;">Sanción</p>
                  </div>
                  <p style="font-size: 13px; font-weight: 700; margin: 0; color: #dc2626;">${{ formatMoney(pagoRegistrado?.valorSancionPagada || 0) }}</p>
                </div>
                <!-- Actividades -->
                <template v-if="pagoRegistrado?.tieneActividades && (pagoRegistrado?.valorActividadesPagado || 0) > 0">
                  <template v-if="(pagoRegistrado.actividadesPagadas || []).length > 0">
                    <div 
                      v-for="(actividad, index) in pagoRegistrado.actividadesPagadas" 
                      :key="index"
                      style="background: #faf5ff; border: 1px solid #e9d5ff; border-radius: 8px; padding: 6px 10px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;"
                    >
                      <div style="display: flex; align-items: center; gap: 6px; flex: 1; min-width: 0;">
                        <span style="font-size: 14px; flex-shrink: 0;">📅</span>
                        <p style="color: #6b21a8; font-size: 11px; margin: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                          {{ limpiarDescripcionActividad(actividad?.descripcion || actividad?.actividad?.descripcion || 'Actividad') }}
                        </p>
                      </div>
                      <p style="font-size: 13px; font-weight: 700; margin: 0; color: #6b21a8; flex-shrink: 0; margin-left: 8px;">
                        ${{ formatMoney((actividad?.valor_pendiente || 0) || (actividad?.valor_asignado || 0)) }}
                      </p>
                    </div>
                  </template>
                  <div v-else style="background: #faf5ff; border: 1px solid #e9d5ff; border-radius: 8px; padding: 6px 10px; display: flex; justify-content: space-between; align-items: center;">
                    <div style="display: flex; align-items: center; gap: 6px;">
                      <span style="font-size: 14px;">📅</span>
                      <p style="color: #6b21a8; font-size: 11px; margin: 0; font-weight: 600;">Actividades</p>
                    </div>
                    <p style="font-size: 13px; font-weight: 700; margin: 0; color: #6b21a8;">${{ formatMoney(pagoRegistrado?.valorActividadesPagado || 0) }}</p>
                  </div>
                </template>
                <!-- Cuotas de préstamos -->
                <template v-if="pagoRegistrado?.tieneCuotasPrestamos && (pagoRegistrado?.valorCuotasPrestamosPagado || 0) > 0">
                  <template v-if="(pagoRegistrado.cuotasPrestamosPagadas || []).length > 0">
                    <div 
                      v-for="(cuotaPrestamo, index) in pagoRegistrado.cuotasPrestamosPagadas" 
                      :key="index"
                      style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 6px 10px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;"
                    >
                      <div style="display: flex; align-items: center; gap: 6px; flex: 1; min-width: 0;">
                        <span style="font-size: 14px; flex-shrink: 0;">💰</span>
                        <p style="color: #1e40af; font-size: 11px; margin: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                          {{ cuotaPrestamo.nombre }}
                        </p>
                      </div>
                      <p style="font-size: 13px; font-weight: 700; margin: 0; color: #1e40af; flex-shrink: 0; margin-left: 8px;">
                        ${{ formatMoney(cuotaPrestamo.valor || 0) }}
                      </p>
                    </div>
                  </template>
                  <div v-else style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 6px 10px; display: flex; justify-content: space-between; align-items: center;">
                    <div style="display: flex; align-items: center; gap: 6px;">
                      <span style="font-size: 14px;">💰</span>
                      <p style="color: #1e40af; font-size: 11px; margin: 0; font-weight: 600;">Cuotas de préstamos</p>
                    </div>
                    <p style="font-size: 13px; font-weight: 700; margin: 0; color: #1e40af;">${{ formatMoney(pagoRegistrado?.valorCuotasPrestamosPagado || 0) }}</p>
                  </div>
                </template>
                <!-- Ahorro adicional: lo que pagó de más y decidió ahorrar -->
                <div v-if="(pagoRegistrado?.ahorroAdicional || 0) > 0" style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 6px 10px; display: flex; justify-content: space-between; align-items: center;">
                  <div style="display: flex; align-items: center; gap: 6px;">
                    <span style="font-size: 14px;">🐷</span>
                    <p style="color: #065f46; font-size: 11px; margin: 0; font-weight: 600;">Ahorro adicional</p>
                  </div>
                  <p style="font-size: 13px; font-weight: 700; margin: 0; color: #047857;">${{ formatMoney(pagoRegistrado?.ahorroAdicional || 0) }}</p>
                </div>
                <!-- Lo que pagó de más y se abonó a sus cuotas siguientes, una por renglón -->
                <div
                  v-for="abono in (pagoRegistrado?.abonosSiguientes || [])"
                  :key="abono.id"
                  style="background: #f0fdf4; border: 1px dashed #86efac; border-radius: 8px; padding: 6px 10px; display: flex; justify-content: space-between; align-items: center; gap: 8px;"
                >
                  <div style="display: flex; align-items: center; gap: 6px; min-width: 0;">
                    <span style="font-size: 14px; flex-shrink: 0;">➡️</span>
                    <p style="color: #065f46; font-size: 11px; margin: 0; font-weight: 600;">Abono a {{ abono.periodo }}</p>
                  </div>
                  <p style="font-size: 13px; font-weight: 700; margin: 0; color: #047857; flex-shrink: 0;">${{ formatMoney(abono.valor) }}</p>
                </div>
                <!-- 4×1000 (GMF): total acumulado; con varios abonos también en Historial por fila -->
                <div
                  v-if="impuesto4x1000Comprobante > 0"
                  style="background: #f0f9ff; border: 1px solid #7dd3fc; border-radius: 8px; padding: 6px 10px; display: flex; justify-content: space-between; align-items: center;"
                >
                  <div style="display: flex; align-items: center; gap: 6px;">
                    <span style="font-size: 14px;">🏦</span>
                    <p style="color: #0c4a6e; font-size: 11px; margin: 0; font-weight: 600;">4×1000 (GMF)</p>
                  </div>
                  <p style="font-size: 13px; font-weight: 700; margin: 0; color: #0369a1;">${{ formatMoney(impuesto4x1000Comprobante) }}</p>
                </div>
              </div>
            </div>

            <!-- SECCIÓN 2B: ABONOS DE ESTA CUOTA.
                 Aparece cuando el socio pagó en varias veces: una fila por abono con su fecha y su
                 monto, y el total abonado al cierre. Sin emoji ni gradientes: esto se convierte en
                 imagen para WhatsApp y debe imprimir limpio. -->
            <div
              v-if="abonosComprobante.length > 1"
              style="margin-bottom: 12px; background: #ffffff; border: 1px solid #d1fae5; border-radius: 12px; overflow: hidden;"
            >
              <div style="background: #ecfdf5; padding: 8px 12px; border-bottom: 1px solid #d1fae5;">
                <p style="margin: 0; color: #047857; font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.6px;">
                  Abonos de esta cuota
                </p>
                <p style="margin: 2px 0 0 0; color: #059669; font-size: 10px; font-weight: 500;">
                  {{ abonosComprobante.length }} pagos registrados
                </p>
              </div>

              <div style="padding: 4px 12px 8px;">
                <div
                  v-for="(abono, idx) in abonosComprobante"
                  :key="idx"
                  :style="'display: flex; align-items: flex-start; gap: 10px; padding: 9px 0;' + (idx > 0 ? ' border-top: 1px dashed #d1fae5;' : '')"
                >
                  <span style="flex-shrink: 0; width: 20px; height: 20px; border-radius: 999px; background: #d1fae5; color: #047857; font-size: 10px; font-weight: 800; display: flex; align-items: center; justify-content: center; margin-top: 1px;">
                    {{ abono.n }}
                  </span>

                  <div style="flex-grow: 1; min-width: 0;">
                    <p style="margin: 0; color: #111827; font-size: 11.5px; font-weight: 700; line-height: 1.3;">
                      {{ abono.fecha }}
                    </p>
                    <p v-if="abono.detalle" style="margin: 1px 0 0 0; color: #6b7280; font-size: 10px; font-weight: 500; line-height: 1.35;">
                      {{ abono.detalle }}
                    </p>
                  </div>

                  <span style="flex-shrink: 0; color: #047857; font-size: 12.5px; font-weight: 800; text-align: right;">
                    ${{ formatMoney(abono.total) }}
                  </span>
                </div>

                <div style="display: flex; align-items: baseline; justify-content: space-between; gap: 10px; border-top: 1.5px solid #047857; padding-top: 8px; margin-top: 4px;">
                  <span style="color: #065f46; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px;">Total abonado</span>
                  <span style="color: #047857; font-size: 14px; font-weight: 800;">
                    ${{ formatMoney(abonosComprobante.reduce((s, a) => s + (Number(a.total) || 0), 0)) }}
                  </span>
                </div>
              </div>
            </div>

            <!-- SECCIÓN 3: RESUMEN DE PAGO PARCIAL (solo si es pago parcial, queda pendiente) -->
            <div v-if="pagoRegistrado?.esParcial && pagoRegistrado?.valorPendiente > 0" style="margin-bottom: 10px; background: #fef3c7; border: 1.5px solid #fbbf24; border-radius: 12px; padding: 10px; box-shadow: 0 2px 8px rgba(245, 158, 11, 0.1);">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                <p style="color: #92400e; font-size: 9px; font-weight: 800; margin: 0; text-transform: uppercase; letter-spacing: 0.5px;">RESUMEN PARCIAL</p>
              </div>
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px;">
                <div>
                  <p style="color: #92400e; font-size: 8px; margin: 0 0 3px 0; font-weight: 600; text-transform: uppercase;">Total a Pagar</p>
                  <p style="color: #78350f; font-size: 13px; margin: 0; font-weight: 700;">${{ formatMoney((pagoRegistrado?.valorCuota || 0) + (pagoRegistrado?.sancion || 0) + (pagoRegistrado?.valorActividades || 0) + (pagoRegistrado?.totalCuotasPrestamos || 0)) }}</p>
                </div>
                <div>
                  <p style="color: #92400e; font-size: 8px; margin: 0 0 3px 0; font-weight: 600; text-transform: uppercase;">Total Pagado</p>
                  <p style="color: #059669; font-size: 13px; margin: 0; font-weight: 700;">${{ formatMoney(pagoRegistrado?.valorPagadoTotal || 0) }}</p>
                </div>
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center; padding-top: 8px; border-top: 1px solid #fbbf24;">
                <p style="color: #92400e; font-size: 9px; margin: 0; font-weight: 800; text-transform: uppercase;">Pendiente</p>
                <p style="color: #f97316; font-size: 16px; margin: 0; font-weight: 900;">${{ formatMoney(pagoRegistrado?.valorPendiente || 0) }}</p>
              </div>
            </div>

            <!-- FOOTER -->
            <div style="margin-top: 12px; padding-top: 12px; border-top: 1px solid #e5e7eb; text-align: center;">
              <div style="display: flex; align-items: center; justify-content: center; gap: 6px;">
                <div style="width: 3px; height: 3px; background: linear-gradient(135deg, #10b981 0%, #059669 100%); border-radius: 50%; box-shadow: 0 0 4px rgba(16, 185, 129, 0.4);"></div>
                <p style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; font-size: 10px; margin: 0; font-weight: 700; letter-spacing: 0.5px;">
                  Natillerapp
                </p>
                <div style="width: 3px; height: 3px; background: linear-gradient(135deg, #10b981 0%, #059669 100%); border-radius: 50%; box-shadow: 0 0 4px rgba(16, 185, 129, 0.4);"></div>
              </div>
            </div>

          </div>
        </div>

        </div>

        <!-- Pie fijo (fuera del scroll; skill natillerapp-modals): Descargar y WhatsApp siempre
             a la vista, sin tener que bajar hasta el final del comprobante. -->
        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-3 sm:px-6 pt-3 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
            <div class="flex gap-3">
              <button
                type="button"
                class="btn-descargar flex-1"
                :disabled="preparandoComprobantePago"
                @click="descargarComprobante"
              >
                <ArrowDownTrayIcon class="w-5 h-5 flex-shrink-0" />
                <span>{{ preparandoComprobantePago ? 'Preparando…' : 'Descargar' }}</span>
              </button>
              <button
                type="button"
                class="btn-compartir flex-1"
                :disabled="preparandoComprobantePago"
                @click="compartirWhatsApp"
              >
                <IconoWhatsApp class="w-5 h-5 flex-shrink-0" />
                <span>{{ preparandoComprobantePago ? 'Preparando…' : 'WhatsApp' }}</span>
              </button>
            </div>
          </div>
    </ModalWrapper>

    <!-- Modal Comprobante de Modificación -->
    <ModalWrapper
      :show="!!modalModificacion"
      :z-index="50"
      overlay-class="fixed inset-0 z-50 flex items-center justify-center overflow-hidden overscroll-contain p-2 sm:p-4"
      card-class="relative max-w-lg w-full bg-superficie-tarjeta rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden border border-borde max-h-[95vh] sm:max-h-[90vh] flex flex-col"
      card-max-width="32rem"
      @close="requestCloseTopModal"
    >
        <!-- Header con gradiente -->
        <div class="bg-gradient-to-br from-blue-500 via-indigo-500 to-purple-600 p-4 sm:p-6 text-white relative overflow-hidden flex-shrink-0">
          <!-- Efectos decorativos -->
          <div class="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-2xl"></div>
          <div class="absolute bottom-0 left-0 w-24 h-24 bg-white/10 rounded-full -ml-12 -mb-12 blur-xl"></div>
          
          <div class="relative z-10 w-full flex items-start justify-between gap-3">
            <div class="flex items-center gap-3 mb-2 min-w-0">
              <div class="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center border border-white/30 flex-shrink-0">
                <svg class="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
                </svg>
              </div>
              <div class="min-w-0">
                <h3 class="text-2xl font-display font-bold">
                  Modificación Registrada
                </h3>
                <p class="text-white/90 text-sm mt-0.5">
                  Comprobante de actualización generado
                </p>
              </div>
            </div>
            <button
              type="button"
              @click="requestCloseTopModal"
              class="flex-shrink-0 w-11 h-11 flex items-center justify-center rounded-full bg-white/20 hover:bg-white/30 text-white border border-white/30 transition-colors touch-manipulation"
              aria-label="Cerrar"
            >
              <XMarkIcon class="w-5 h-5" />
            </button>
          </div>
        </div>

        <!-- Contenido con scroll: `min-h-0` para que el flex-column de la tarjeta (en iOS
             `overflow: hidden`) le deje encoger y aparezca la barra interna. -->
        <div class="min-h-0 overflow-y-auto overscroll-contain flex-1 p-3 sm:p-6 relative [-webkit-overflow-scrolling:touch]">
          <!-- Comprobante Visual -->
          <!-- Se captura como imagen y se comparte: siempre en claro (skill modo oscuro, regla 6) -->
          <div 
            id="comprobante-modificacion"
            ref="comprobanteModificacionRef"
            data-tema="claro"
            class="bg-superficie-tarjeta rounded-2xl overflow-hidden"
            style="box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);"
          >
          <!-- Contenido del comprobante con fondo azulado claro -->
          <div class="comprobante-content" style="background: #eff6ff; padding: 14px 12px; color: #1f2937;">
            <!-- TÍTULO Y ICONO -->
            <div style="text-align: center; margin-bottom: 16px;">
              <div style="display: flex; align-items: center; justify-content: center; gap: 12px; margin-bottom: 8px;">
                <!-- Icono de modificación -->
                <div style="width: 48px; height: 48px; background: linear-gradient(135deg, #3b82f6 0%, #6366f1 100%); border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 12px rgba(59, 130, 246, 0.4);">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </div>
                <!-- Título -->
                <h1 style="font-size: 24px; font-weight: 800; margin: 0; color: #111827; letter-spacing: -0.5px;">
                  Comprobante de Modificación
                </h1>
              </div>
            </div>
            
            <!-- SECCIÓN 1: INFORMACIÓN DE LA MODIFICACIÓN -->
            <div style="background: white; padding: 12px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06); margin-bottom: 10px;">
              <!-- Motivo -->
              <div style="text-align: center; margin-bottom: 10px;">
                <p style="color: #6b7280; font-size: 9px; margin: 0 0 4px 0; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">MOTIVO</p>
                <div style="background: linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%); border: 1.5px solid #3b82f6; border-radius: 12px; padding: 6px 12px; display: inline-flex; align-items: center; gap: 4px;">
                  <span style="width: 5px; height: 5px; background: #3b82f6; border-radius: 50%; display: inline-block;"></span>
                  <p style="color: #1e40af; font-size: 10px; margin: 0; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px;">
                    {{ modificacionRegistrada?.motivo || 'Actualización de pago' }}
                  </p>
                </div>
              </div>
              
              <!-- Grid: Nombre, Período, Fecha -->
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px;">
                <div>
                  <p style="color: #9ca3af; font-size: 8px; margin: 0 0 3px 0; font-weight: 700; text-transform: uppercase;">Socio</p>
                  <p style="font-weight: 600; font-size: 11px; margin: 0; color: #111827; line-height: 1.2;">{{ modificacionRegistrada?.socioNombre || 'N/A' }}</p>
                </div>
                <div>
                  <p style="color: #9ca3af; font-size: 8px; margin: 0 0 3px 0; font-weight: 700; text-transform: uppercase;">Período</p>
                  <p style="font-weight: 600; font-size: 11px; margin: 0; color: #111827; line-height: 1.2;">{{ modificacionRegistrada?.periodo || 'N/A' }}</p>
                </div>
                <div>
                  <p style="color: #9ca3af; font-size: 8px; margin: 0 0 3px 0; font-weight: 700; text-transform: uppercase;">Fecha</p>
                  <p style="font-weight: 600; font-size: 11px; margin: 0; color: #111827; line-height: 1.4; white-space: pre-line;">{{ modificacionRegistrada?.fecha || modificacionRegistrada?.fechaCorta || 'N/A' }}</p>
                </div>
                <div>
                  <p style="color: #9ca3af; font-size: 8px; margin: 0 0 3px 0; font-weight: 700; text-transform: uppercase;">Forma de Pago</p>
                  <div style="display: flex; align-items: center; gap: 4px;">
                    <span style="font-size: 12px;">{{ modificacionRegistrada?.tipoPago === 'transferencia' ? '💳' : '💵' }}</span>
                    <p style="font-weight: 600; font-size: 11px; margin: 0; color: #111827;">
                      {{ modificacionRegistrada?.tipoPago === 'transferencia' ? 'Transferencia' : 'Efectivo' }}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <!-- SECCIÓN 2: CÓDIGO DE COMPROBANTE -->
            <div style="margin-bottom: 10px; background: white; padding: 10px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);">
              <p style="color: #6b7280; font-size: 9px; margin: 0 0 8px 0; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px;">CÓDIGO DE COMPROBANTE</p>
              <div style="background: #dcfce7; border: 1px solid #86efac; border-radius: 8px; padding: 8px 10px;">
                <p style="color: #065f46; font-size: 8px; margin: 0 0 4px 0; font-weight: 700; text-transform: uppercase;">Código</p>
                <p style="color: #059669; font-size: 13px; font-weight: 700; margin: 0; font-family: 'Courier New', monospace; letter-spacing: 0.5px;">
                  {{ modificacionRegistrada?.codigoNuevo || 'N/A' }}
                </p>
              </div>
            </div>

            <!-- SECCIÓN 3: CAMBIOS EN VALORES (solo si hay diferencia) -->
            <div v-if="Math.abs(modificacionRegistrada?.diferencia || 0) > 0" style="margin-bottom: 10px; background: white; padding: 10px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);">
              <p style="color: #6b7280; font-size: 9px; margin: 0 0 8px 0; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px;">CAMBIOS EN VALORES</p>
              <div style="display: flex; flex-direction: column; gap: 8px;">
                <!-- Valor anterior -->
                <div style="background: #f3f4f6; border: 1px solid #d1d5db; border-radius: 8px; padding: 8px 10px;">
                  <p style="color: #6b7280; font-size: 8px; margin: 0 0 4px 0; font-weight: 700; text-transform: uppercase;">Valor Pagado Anterior</p>
                  <p style="color: #374151; font-size: 16px; font-weight: 700; margin: 0;">
                    ${{ formatMoney(modificacionRegistrada?.valorAnterior || 0) }}
                  </p>
                </div>
                <!-- Flecha -->
                <div style="text-align: center; margin: -4px 0;">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="color: #3b82f6;">
                    <path d="M12 5v14m0 0l-7-7m7 7l7-7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </div>
                <!-- Valor nuevo -->
                <div style="background: #dbeafe; border: 1px solid #93c5fd; border-radius: 8px; padding: 8px 10px;">
                  <p style="color: #1e40af; font-size: 8px; margin: 0 0 4px 0; font-weight: 700; text-transform: uppercase;">Valor Pagado Nuevo</p>
                  <p style="color: #2563eb; font-size: 16px; font-weight: 700; margin: 0;">
                    ${{ formatMoney(modificacionRegistrada?.valorNuevo || 0) }}
                  </p>
                </div>
                <!-- Diferencia -->
                <div style="background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%); border: 1.5px solid #fbbf24; border-radius: 8px; padding: 8px 10px; margin-top: 4px;">
                  <p style="color: #92400e; font-size: 8px; margin: 0 0 4px 0; font-weight: 700; text-transform: uppercase;">Diferencia</p>
                  <p style="color: #d97706; font-size: 18px; font-weight: 900; margin: 0;">
                    {{ modificacionRegistrada?.diferencia >= 0 ? '+' : '' }}${{ formatMoney(Math.abs(modificacionRegistrada?.diferencia || 0)) }}
                  </p>
                </div>
              </div>
            </div>

            <!-- SECCIÓN 4: CAMBIO DE FORMA DE PAGO (solo si cambió) -->
            <div v-if="modificacionRegistrada?.tipoPagoCambio" style="margin-bottom: 10px; background: white; padding: 10px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);">
              <p style="color: #6b7280; font-size: 9px; margin: 0 0 8px 0; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px;">CAMBIO DE FORMA DE PAGO</p>
              <div style="display: flex; flex-direction: column; gap: 8px;">
                <!-- Forma de pago anterior -->
                <div style="background: #f3f4f6; border: 1px solid #d1d5db; border-radius: 8px; padding: 8px 10px;">
                  <p style="color: #6b7280; font-size: 8px; margin: 0 0 4px 0; font-weight: 700; text-transform: uppercase;">Forma de Pago Anterior</p>
                  <div style="display: flex; align-items: center; gap: 6px;">
                    <span style="font-size: 14px;">{{ modificacionRegistrada?.tipoPagoAnterior === 'transferencia' ? '💳' : '💵' }}</span>
                    <p style="color: #374151; font-size: 14px; font-weight: 700; margin: 0;">
                      {{ modificacionRegistrada?.tipoPagoAnterior === 'transferencia' ? 'Transferencia' : 'Efectivo' }}
                    </p>
                  </div>
                </div>
                <!-- Flecha -->
                <div style="text-align: center; margin: -4px 0;">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="color: #3b82f6;">
                    <path d="M12 5v14m0 0l-7-7m7 7l7-7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </div>
                <!-- Forma de pago nueva -->
                <div style="background: #dbeafe; border: 1px solid #93c5fd; border-radius: 8px; padding: 8px 10px;">
                  <p style="color: #1e40af; font-size: 8px; margin: 0 0 4px 0; font-weight: 700; text-transform: uppercase;">Forma de Pago Nueva</p>
                  <div style="display: flex; align-items: center; gap: 6px;">
                    <span style="font-size: 14px;">{{ modificacionRegistrada?.tipoPago === 'transferencia' ? '💳' : '💵' }}</span>
                    <p style="color: #2563eb; font-size: 14px; font-weight: 700; margin: 0;">
                      {{ modificacionRegistrada?.tipoPago === 'transferencia' ? 'Transferencia' : 'Efectivo' }}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <!-- FOOTER -->
            <div style="margin-top: 12px; padding-top: 12px; border-top: 1px solid #e5e7eb; text-align: center;">
              <div style="display: flex; align-items: center; justify-content: center; gap: 6px;">
                <div style="width: 3px; height: 3px; background: linear-gradient(135deg, #3b82f6 0%, #6366f1 100%); border-radius: 50%; box-shadow: 0 0 4px rgba(59, 130, 246, 0.4);"></div>
                <p style="background: linear-gradient(135deg, #3b82f6 0%, #6366f1 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; font-size: 10px; margin: 0; font-weight: 700; letter-spacing: 0.5px;">
                  Natillerapp
                </p>
                <div style="width: 3px; height: 3px; background: linear-gradient(135deg, #3b82f6 0%, #6366f1 100%); border-radius: 50%; box-shadow: 0 0 4px rgba(59, 130, 246, 0.4);"></div>
              </div>
            </div>

          </div>
        </div>
        </div>

        <!-- Footer fijo con botones de acción -->
        <div class="border-t border-borde bg-superficie-tarjeta p-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))] flex-shrink-0 space-y-3">
          <!-- Misma fila en móvil y escritorio; WhatsApp solo en móvil, como antes -->
          <div class="flex gap-3">
            <button
              type="button"
              class="btn-descargar flex-1"
              :disabled="preparandoComprobanteModificacion"
              @click="descargarComprobanteModificacion"
            >
              <ArrowDownTrayIcon class="w-5 h-5 flex-shrink-0" />
              <span>{{ preparandoComprobanteModificacion ? 'Preparando…' : 'Descargar' }}</span>
            </button>
            <button
              type="button"
              class="btn-compartir flex-1 sm:hidden"
              :disabled="preparandoComprobanteModificacion || !modificacionRegistrada?.socioTelefono"
              :title="!modificacionRegistrada?.socioTelefono ? 'No hay teléfono registrado para este socio' : ''"
              @click="compartirWhatsAppModificacion"
            >
              <IconoWhatsApp class="w-5 h-5 flex-shrink-0" />
              <span>{{ preparandoComprobanteModificacion ? 'Preparando…' : 'WhatsApp' }}</span>
            </button>
          </div>
          <p class="hidden sm:block text-xs text-texto-tenue text-center">
            💡 En celular podrás enviar la imagen directamente a WhatsApp
          </p>
        </div>
    </ModalWrapper>

    <!-- Modal Exportar a Excel — natillerapp-modals -->
    <ModalWrapper
      :show="!!modalExportar"
      :z-index="50"
      align="bottom"
      :persistent="true"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden overscroll-contain"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-lg max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="32rem"
      @close="requestCloseTopModal"
    >
      <div class="flex-shrink-0 bg-[#1B5E37] text-white sm:hidden">
        <div class="flex items-center gap-2 pl-3 pr-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 min-h-[4.2rem]">
          <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
            <ArrowDownTrayIcon class="h-5 w-5 text-[#1B5E37]" />
          </div>
          <div class="min-w-0 flex-1 text-left">
            <h3 class="font-display text-base font-bold leading-tight text-white">Exportar a Excel</h3>
            <p class="mt-0.5 text-[0.6875rem] leading-snug text-white/90">Columnas del archivo</p>
          </div>
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 touch-manipulation"
            aria-label="Cerrar"
            @click="requestCloseTopModal"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>
      </div>
      <div class="hidden sm:block flex-shrink-0 bg-[#1B5E37] text-white">
        <div class="flex items-start px-3 pb-5 pt-[max(1rem,env(safe-area-inset-top))]">
          <div class="w-11 shrink-0" aria-hidden="true" />
          <div class="flex min-w-0 flex-1 flex-col items-center px-2 text-center">
            <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
            <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
              <ArrowDownTrayIcon class="h-6 w-6 text-[#1B5E37]" />
            </div>
            <h3 class="mt-2 font-display text-lg font-bold leading-tight text-white">Exportar a Excel</h3>
            <p class="mt-1 text-xs leading-snug text-white/90">Selecciona las columnas a exportar</p>
          </div>
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 touch-manipulation"
            aria-label="Cerrar"
            @click="requestCloseTopModal"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>
      </div>

      <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-5 pb-2 [-webkit-overflow-scrolling:touch]">
          <div class="space-y-4">
            <div class="flex items-center justify-between mb-4">
              <label class="flex items-center gap-2">
                <input 
                  type="checkbox" 
                  :checked="todasColumnasSeleccionadas"
                  @change="toggleTodasColumnas"
                  class="w-5 h-5 rounded border-borde-fuerte text-natillera-500 focus:ring-natillera-500"
                />
                <span class="font-semibold text-texto-medio">Seleccionar todas</span>
              </label>
              <span class="text-sm text-texto-suave">
                {{ columnasSeleccionadas.length }} de {{ columnasDisponibles.length }} seleccionadas
              </span>
            </div>

            <div class="space-y-2">
              <label 
                v-for="columna in columnasDisponibles" 
                :key="columna.key"
                class="flex items-center gap-3 p-3 rounded-xl border-2 transition-all cursor-pointer hover:bg-natillera-50 oscuro:hover:bg-natillera-500/15 hover:border-natillera-200 oscuro:hover:border-natillera-500/30"
                :class="columnasSeleccionadas.includes(columna.key) ? 'bg-natillera-50 oscuro:bg-natillera-500/15 border-natillera-300 oscuro:border-natillera-500/30' : 'bg-superficie-tarjeta border-borde'"
              >
                <input 
                  type="checkbox" 
                  :value="columna.key"
                  v-model="columnasSeleccionadas"
                  class="w-5 h-5 rounded border-borde-fuerte text-natillera-500 focus:ring-natillera-500"
                />
                <div class="flex-1">
                  <p class="font-medium text-texto">{{ columna.label }}</p>
                  <p class="text-xs text-texto-suave">{{ columna.description }}</p>
                </div>
                <div 
                  v-if="columnasSeleccionadas.includes(columna.key)"
                  class="w-6 h-6 rounded-full bg-gradient-to-br from-natillera-500 to-emerald-600 flex items-center justify-center"
                >
                  <CheckIcon class="w-4 h-4 text-white" />
                </div>
              </label>
            </div>
          </div>
      </div>

        <!-- Footer con botones -->
        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-6 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
          <div class="flex gap-3">
            <button 
              @click="requestCloseTopModal"
              type="button"
              class="btn-modal-secondary flex-1"
            >
              Cancelar
            </button>
            <button 
              type="button"
              @click="exportarAExcel"
              :disabled="columnasSeleccionadas.length === 0 || exportando"
              class="btn-modal-primary flex-1"
            >
              <ArrowDownTrayIcon v-if="!exportando" class="w-5 h-5" />
              <span v-if="exportando">Exportando...</span>
              <span v-else>Exportar ({{ columnasSeleccionadas.length }})</span>
            </button>
          </div>
        </div>
    </ModalWrapper>

    <!-- Modal Editar Pago — natillerapp-modals -->
    <ModalWrapper
      :show="!!modalEditarCuota"
      :z-index="60"
      align="bottom"
      :persistent="true"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden overscroll-contain"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta my-0 sm:my-4"
      card-max-width="28rem"
      @close="cerrarModalEditarCuota()"
    >
        <!-- Cabecera marca (móvil = fila) — skill natillerapp-modals -->
        <div class="flex-shrink-0 bg-[#1B5E37] text-white sm:hidden">
          <div class="flex items-center gap-2 pl-3 pr-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 min-h-[4.2rem]">
            <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
              <PencilIcon class="h-5 w-5 text-[#1B5E37]" />
            </div>
            <div class="min-w-0 flex-1 text-left">
              <h3 class="font-display text-base font-bold leading-tight text-white">Editar Pago</h3>
              <p class="mt-0.5 text-[0.6875rem] leading-snug text-white/90">
                {{ (cuotaEditando?.estadoReal || cuotaEditando?.estado) === 'pagada' ? 'Modifica el valor del pago registrado' : 'Modifica el valor pagado de la cuota' }}
              </p>
            </div>
            <button
              type="button"
              class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 touch-manipulation"
              aria-label="Cerrar"
              @click="cerrarModalEditarCuota"
            >
              <XMarkIcon class="h-6 w-6" />
            </button>
          </div>
        </div>
        <!-- Cabecera marca (desktop = icono arriba + textos centrados, X en flex) -->
        <div class="hidden sm:block flex-shrink-0 bg-[#1B5E37] text-white">
          <div class="flex items-start px-3 pb-5 pt-[max(1rem,env(safe-area-inset-top))]">
            <div class="w-11 shrink-0" aria-hidden="true" />
            <div class="flex min-w-0 flex-1 flex-col items-center px-2 text-center">
              <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
              <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
                <PencilIcon class="h-6 w-6 text-[#1B5E37]" />
              </div>
              <h3 class="mt-2 font-display text-lg font-bold leading-tight text-white">Editar Pago</h3>
              <p class="mt-1 text-xs leading-snug text-white/90">
                {{ (cuotaEditando?.estadoReal || cuotaEditando?.estado) === 'pagada' ? 'Modifica el valor del pago registrado' : 'Modifica el valor pagado de la cuota' }}
              </p>
            </div>
            <button
              type="button"
              class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 touch-manipulation"
              aria-label="Cerrar"
              @click="cerrarModalEditarCuota"
            >
              <XMarkIcon class="h-6 w-6" />
            </button>
          </div>
        </div>

        <!-- Cuerpo scrolleable + natiscroll (skill natillerapp-modals) -->
        <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-superficie-tarjeta">
        <div
          ref="scrollContainerEditarCuota"
          class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-6 space-y-6 overscroll-contain [-webkit-overflow-scrolling:touch]"
          @scroll.passive="programarNatiscrollModalEditarCuota"
        >
          <!-- Card de información del socio -->
          <div class="bg-gradient-to-br from-superficie-suave to-superficie-hundida p-3 rounded-xl border border-borde shadow-sm">
            <!-- Alerta de ajustes si existe -->
            <div v-if="tieneAjuste(cuotaEditando)" class="mb-2 p-2 rounded-lg bg-gradient-to-r from-blue-50 oscuro:from-blue-500/15 via-indigo-50 oscuro:via-indigo-500/10 to-purple-50 oscuro:to-purple-500/10 border-2 border-blue-200 oscuro:border-blue-500/30 shadow-sm">
              <button
                @click.stop="abrirModalHistorialAjustes(cuotaEditando)"
                class="group w-full flex items-center justify-between gap-2 cursor-pointer"
              >
                <div class="flex items-center gap-2 flex-1 min-w-0">
                  <div class="flex-shrink-0 w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                    <InformationCircleIcon class="w-4 h-4 text-white" />
                  </div>
                  <div class="flex-1 min-w-0">
                    <p class="text-xs font-bold text-blue-800 oscuro:text-blue-300 group-hover:text-blue-900 oscuro:group-hover:text-blue-300 transition-colors">
                      Esta cuota tiene ajustes de valor
                    </p>
                    <p class="text-xs text-blue-600 oscuro:text-blue-300 mt-0.5">
                      Haz clic para ver el historial completo de cambios
                    </p>
                  </div>
                </div>
                <ChevronRightIcon class="w-4 h-4 text-blue-600 oscuro:text-blue-300 group-hover:text-blue-700 oscuro:group-hover:text-blue-300 group-hover:translate-x-1 transition-all flex-shrink-0" />
              </button>
            </div>
            
            <div class="flex items-center gap-2 mb-2">
              <img 
                :src="getAvatarUrl(cuotaEditando?.socio_natillera?.socio?.nombre || cuotaEditando?.socio_natillera?.id, cuotaEditando?.socio_natillera?.socio?.avatar_seed, cuotaEditando?.socio_natillera?.socio?.avatar_style)" 
                :alt="cuotaEditando?.socio_natillera?.socio?.nombre"
                class="w-10 h-10 rounded-xl flex-shrink-0 border-2 border-natillera-200 oscuro:border-natillera-500/30 shadow-md object-cover"
              />
              <div class="flex-1 min-w-0">
                <p class="font-semibold text-texto truncate text-sm">
                  {{ cuotaEditando?.socio_natillera?.socio?.nombre || 'Socio' }}
                </p>
                <p class="text-xs text-texto-suave mt-0.5">
                  {{ cuotaEditando?.descripcion && !tieneAjuste(cuotaEditando) ? cuotaEditando.descripcion : 'Cuota' }}
                </p>
              </div>
            </div>
            
            <!-- Cuota, Sanción y Actividades (solo cuando NO hay pago parcial) -->
            <div
              v-if="!tienePagoParcialCuota(cuotaEditando)"
              class="mb-3 p-3 rounded-lg bg-superficie-suave border border-borde space-y-1.5"
            >
              <div class="flex items-center justify-between text-sm">
                <span class="text-texto-secundario">Cuota</span>
                <span class="font-semibold text-texto">${{ formatMoney(cuotaEditando?.valor_cuota || 0) }}</span>
              </div>
              <div
                v-if="(getSancionTotalCuota(cuotaEditando) || 0) > 0 || (cuotaEditando?.valor_pagado_sancion || 0) > 0"
                class="flex items-center justify-between text-sm"
              >
                <span class="text-texto-secundario">Sanción</span>
                <span class="font-semibold text-red-600 oscuro:text-red-300">${{ formatMoney(getSancionTotalCuota(cuotaEditando) || cuotaEditando?.valor_pagado_sancion || 0) }}</span>
              </div>
              <div
                v-if="getTotalActividadesPagadasEditar() > 0"
                class="flex items-center justify-between text-sm"
              >
                <span class="text-texto-secundario">{{ getTextoActividadesSocio(cuotaEditando) || 'Actividades' }}</span>
                <span class="font-semibold text-purple-600 oscuro:text-purple-300">${{ formatMoney(getTotalActividadesPagadasEditar()) }}</span>
              </div>
              <div
                v-if="getTotalCuotasPrestamosPagadasEditar() > 0"
                class="flex items-center justify-between text-sm"
              >
                <span class="text-texto-secundario">Cuotas de préstamos</span>
                <span class="font-semibold text-blue-600 oscuro:text-blue-300">${{ formatMoney(getTotalCuotasPrestamosPagadasEditar()) }}</span>
              </div>
              <div class="flex items-center justify-between text-base font-bold pt-2 mt-2 border-t border-borde">
                <span class="text-texto-medio">Total pagado</span>
                <span class="text-natillera-700 oscuro:text-natillera-300">${{ formatMoney((cuotaEditando?.valor_pagado || 0) + (cuotaEditando?.valor_pagado_sancion || 0) + getTotalActividadesPagadasEditar() + getTotalCuotasPrestamosPagadasEditar()) }}</span>
              </div>
            </div>

            <!-- Pago parcial: Total a pagar, Pagado anteriormente, Pago pendiente -->
            <div
              v-if="tienePagoParcialCuota(cuotaEditando)"
              class="mb-3 space-y-2"
            >
              <div class="p-3 rounded-lg bg-superficie-suave border border-borde space-y-2">
                <div class="flex items-center justify-between">
                  <p class="text-xs text-texto-secundario">Total a pagar</p>
                  <p class="font-bold text-texto text-base">
                    ${{ formatMoney(Math.max(0, getTotalAPagar(cuotaEditando)) + (cuotaEditando?.valor_pagado || 0) + (cuotaEditando?.valor_pagado_sancion || 0) + getTotalActividadesPagadasEditar() + getTotalCuotasPrestamosPagadasEditar()) }}
                  </p>
                </div>
                <div class="flex items-center justify-between">
                  <p class="text-xs text-texto-secundario">Pagado anteriormente</p>
                  <p class="font-bold text-green-600 oscuro:text-green-300 text-base">
                    ${{ formatMoney((cuotaEditando?.valor_pagado || 0) + (cuotaEditando?.valor_pagado_sancion || 0) + getTotalActividadesPagadasEditar() + getTotalCuotasPrestamosPagadasEditar()) }}
                  </p>
                </div>
                <div class="flex items-center justify-between">
                  <p class="text-xs text-texto-secundario">Pago pendiente</p>
                  <p :class="['font-bold text-base', cuotaEditando?.estado === 'mora' ? 'text-red-600 oscuro:text-red-300' : 'text-orange-600 oscuro:text-orange-300']">
                    ${{ formatMoney(Math.max(0, getTotalAPagar(cuotaEditando))) }}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div class="space-y-5">
            <!-- Fecha del pago: solo si ya hay dinero registrado (si no, se edita el valor de la cuota) -->
            <div v-if="(cuotaEditando?.valor_pagado || 0) > 0 || (cuotaEditando?.estadoReal || cuotaEditando?.estado) === 'pagada'">
              <label class="block text-sm font-semibold text-texto-medio mb-2">
                Fecha del pago <span class="text-red-500">*</span>
              </label>
              <DatePicker
                v-model="formEditarCuota.fecha_pago"
                placeholder="Seleccionar fecha"
                :max-date="hoyISO"
                input-class="bg-superficie-tarjeta border-2 border-borde rounded-xl focus:ring-2 focus:ring-natillera-200 oscuro:focus:ring-natillera-500/30 focus:border-natillera-500"
              />
            </div>

            <!-- Campo de tipo de pago -->
            <div>
              <label class="block text-sm font-semibold text-texto-medio mb-2">
                Tipo de pago <span class="text-red-500">*</span>
              </label>
              <div class="grid grid-cols-2 gap-2">
                <!-- Opción Efectivo -->
                <button
                  type="button"
                  @click="formEditarCuota.tipo_pago = 'efectivo'; formEditarCuota.aplicaImpuesto4x1000 = false"
                  :class="[
                    'relative p-2.5 rounded-xl border-2 transition-all duration-200 transform hover:scale-[1.02]',
                    formEditarCuota.tipo_pago === 'efectivo'
                      ? 'border-natillera-500 bg-gradient-to-br from-natillera-50 oscuro:from-natillera-500/15 to-emerald-50 oscuro:to-emerald-500/10 shadow-lg shadow-natillera-500/20'
                      : 'border-borde bg-superficie-tarjeta hover:border-borde-fuerte hover:bg-superficie-suave'
                  ]"
                >
                  <div class="flex flex-col items-center gap-1.5">
                    <!-- Icono -->
                    <div :class="[
                      'w-9 h-9 rounded-full flex items-center justify-center transition-all',
                      formEditarCuota.tipo_pago === 'efectivo'
                        ? 'bg-gradient-to-br from-natillera-500 to-emerald-600 text-white shadow-md'
                        : 'bg-superficie-hundida text-texto-tenue'
                    ]">
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"></path>
                      </svg>
                    </div>
                    <!-- Texto -->
                    <span :class="[
                      'font-semibold text-xs',
                      formEditarCuota.tipo_pago === 'efectivo'
                        ? 'text-natillera-700 oscuro:text-natillera-300'
                        : 'text-texto-secundario'
                    ]">
                      Efectivo
                    </span>
                    <!-- Indicador de selección -->
                    <div v-if="formEditarCuota.tipo_pago === 'efectivo'" class="absolute top-1.5 right-1.5">
                      <div class="w-4 h-4 bg-gradient-to-br from-natillera-500 to-emerald-600 rounded-full flex items-center justify-center shadow-md">
                        <svg class="w-2.5 h-2.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path>
                        </svg>
                      </div>
                    </div>
                  </div>
                </button>

                <!-- Opción Transferencia -->
                <button
                  type="button"
                  @click="formEditarCuota.tipo_pago = 'transferencia'"
                  :class="[
                    'relative p-2.5 rounded-xl border-2 transition-all duration-200 transform hover:scale-[1.02]',
                    formEditarCuota.tipo_pago === 'transferencia'
                      ? 'border-blue-500 bg-gradient-to-br from-blue-50 oscuro:from-blue-500/15 to-indigo-50 oscuro:to-indigo-500/10 shadow-lg shadow-blue-500/20'
                      : 'border-borde bg-superficie-tarjeta hover:border-borde-fuerte hover:bg-superficie-suave'
                  ]"
                >
                  <div class="flex flex-col items-center gap-1.5">
                    <!-- Icono -->
                    <div :class="[
                      'w-9 h-9 rounded-full flex items-center justify-center transition-all',
                      formEditarCuota.tipo_pago === 'transferencia'
                        ? 'bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md'
                        : 'bg-superficie-hundida text-texto-tenue'
                    ]">
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"></path>
                      </svg>
                    </div>
                    <!-- Texto -->
                    <span :class="[
                      'font-semibold text-xs',
                      formEditarCuota.tipo_pago === 'transferencia'
                        ? 'text-blue-700 oscuro:text-blue-300'
                        : 'text-texto-secundario'
                    ]">
                      Transferencia
                    </span>
                    <!-- Indicador de selección -->
                    <div v-if="formEditarCuota.tipo_pago === 'transferencia'" class="absolute top-1.5 right-1.5">
                      <div class="w-4 h-4 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center shadow-md">
                        <svg class="w-2.5 h-2.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path>
                        </svg>
                      </div>
                    </div>
                  </div>
                </button>
              </div>
            </div>

            <!-- Campo de valor del pago -->
            <div>
              <label class="block text-sm font-semibold text-texto-medio mb-2">
                <span v-if="(cuotaEditando?.estadoReal || cuotaEditando?.estado) === 'pagada'">
                  Valor pagado total <span class="text-red-500">*</span>
                  <span class="text-xs text-amber-600 oscuro:text-amber-300 font-normal ml-2">
                    (Al cambiar el valor se generará un nuevo código de comprobante)
                  </span>
                </span>
                <span v-else>
                  Valor pagado <span class="text-red-500">*</span>
                </span>
              </label>
              <div class="relative">
                <div class="absolute left-4 top-1/2 -translate-y-1/2 text-natillera-500 z-10">
                  <CurrencyDollarIcon class="w-5 h-5" />
                </div>
                <input 
                  :value="formatearValorPago(formEditarCuota.valor)"
                  @input="handleValorPagoEditarInput($event)"
                  @focus="seleccionarValorPagoEditar"
                  @click="seleccionarValorPagoEditar"
                  type="text"
                  inputmode="decimal"
                  class="w-full pl-12 pr-4 py-3.5 text-lg font-semibold text-texto bg-superficie-tarjeta border-2 border-borde rounded-xl focus:border-natillera-500 focus:ring-2 focus:ring-natillera-200 oscuro:focus:ring-natillera-500/30 transition-all outline-none"
                  placeholder="Ingresa el valor total pagado"
                  required
                />
              </div>
              <p v-if="editaPagoRegistrado && otrosConceptosEditar.total > 0" class="mt-2 text-xs text-texto-suave">
                Incluye ${{ formatMoney(otrosConceptosEditar.total) }} de otros conceptos, que no se cambian aquí. Solo cambia el ahorro, hasta ${{ formatMoney(cuotaEditando?.valor_cuota || 0) }}.
              </p>
            </div>

            <!-- 4×1000 opcional (solo transferencia): monto neto en el campo; el impuesto se suma si se marca -->
            <div
              v-if="formEditarCuota.tipo_pago === 'transferencia'"
              class="rounded-xl border-2 border-borde bg-gradient-to-br from-slate-50 oscuro:from-superficie-suave to-superficie-suave p-4 space-y-3 shadow-sm"
            >
              <label class="flex items-start gap-3 cursor-pointer select-none">
                <input
                  v-model="formEditarCuota.aplicaImpuesto4x1000"
                  type="checkbox"
                  class="mt-1 h-4 w-4 rounded border-borde-fuerte text-natillera-600 oscuro:text-natillera-300 focus:ring-natillera-500"
                />
                <div class="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-2">
                  <span class="text-sm font-semibold text-texto">Aplica 4×1000</span>
                  <span
                    v-if="formEditarCuota.aplicaImpuesto4x1000 && (formEditarCuota.valor || 0) > 0"
                    class="text-sm font-bold text-red-600 oscuro:text-red-300 tabular-nums"
                  >
                    + ${{ formatMoney(calcularImpuesto4x1000(formEditarCuota.valor || 0)) }}
                  </span>
                </div>
              </label>
              <p
                v-if="formEditarCuota.aplicaImpuesto4x1000 && (formEditarCuota.valor || 0) > 0"
                class="text-xs text-texto-secundario pl-7"
              >
                Se agregará ${{ formatMoney(calcularImpuesto4x1000(formEditarCuota.valor || 0)) }} sobre el valor ingresado
              </p>
              <div class="flex items-center justify-between gap-2 pt-2 border-t border-borde">
                <span class="text-sm font-semibold text-texto-medio">Total a cobrar</span>
                <span class="text-xl font-bold text-natillera-700 oscuro:text-natillera-300 tabular-nums">${{ formatMoney(getTotalACobrarModalEditar()) }}</span>
              </div>
            </div>

            <!-- Desplegable de Actividades Pagadas -->
            <div 
              v-if="actividadesPagadasEditar.length > 0"
              class="border border-borde rounded-xl overflow-hidden bg-superficie-tarjeta shadow-sm"
            >
              <button 
                type="button"
                @click="actividadesDesplegableAbiertoEditar = !actividadesDesplegableAbiertoEditar"
                class="w-full flex items-center justify-between p-4 transition-all duration-200 bg-gradient-to-r from-green-50 oscuro:from-green-500/15 via-emerald-50 oscuro:via-emerald-500/10 to-green-50 oscuro:to-green-500/10 hover:from-green-100 oscuro:hover:from-green-500/15 hover:via-emerald-100 oscuro:hover:via-emerald-500/10 hover:to-green-100 oscuro:hover:to-green-500/10"
              >
                <div class="flex items-center gap-3 flex-1">
                  <div class="w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-600 rounded-lg flex items-center justify-center shadow-md">
                    <SparklesIcon class="w-5 h-5 text-white" />
                  </div>
                  <div class="text-left flex-1 min-w-0">
                    <p class="text-sm font-semibold text-texto flex items-center gap-2 flex-wrap">
                      <span>Actividades pagadas</span>
                      <span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500 text-white shadow-md shadow-emerald-500/30 whitespace-nowrap">
                        {{ actividadesPagadasEditar.length }} {{ actividadesPagadasEditar.length === 1 ? 'Pagada' : 'Pagadas' }}
                      </span>
                    </p>
                  </div>
                </div>
                <ChevronDownIcon 
                  :class="['w-5 h-5 text-texto-suave transition-transform duration-200', actividadesDesplegableAbiertoEditar ? 'rotate-180' : '']" 
                />
              </button>
              
              <Transition
                enter-active-class="transition duration-300 ease-out"
                enter-from-class="opacity-0 max-h-0"
                enter-to-class="opacity-100 max-h-[1000px]"
                leave-active-class="transition duration-200 ease-in"
                leave-from-class="opacity-100 max-h-[1000px]"
                leave-to-class="opacity-0 max-h-0"
              >
                <div v-show="actividadesDesplegableAbiertoEditar" class="border-t border-borde bg-superficie-tarjeta">
                  <div class="p-2 space-y-2 max-h-64 overflow-y-auto">
                    <div
                      v-for="actividad in actividadesPagadasEditar"
                      :key="actividad.id"
                      class="bg-gradient-to-br from-green-50 oscuro:from-green-500/15 to-emerald-50 oscuro:to-emerald-500/10 rounded-lg p-2.5 border border-green-200 oscuro:border-green-500/30"
                    >
                      <div class="flex items-center gap-2.5">
                        <div class="flex-shrink-0">
                          <div class="w-5 h-5 rounded border-2 flex items-center justify-center bg-green-500 border-green-500">
                            <svg class="w-3.5 h-3.5 text-white" fill="currentColor" viewBox="0 0 20 20">
                              <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
                            </svg>
                          </div>
                        </div>
                        <div class="flex-1 min-w-0">
                          <div class="flex items-center justify-between gap-2 mb-1">
                            <h4 class="font-semibold text-texto truncate text-sm">
                              {{ limpiarDescripcionActividad(actividad.actividad?.descripcion) }}
                            </h4>
                            <p class="text-xs font-bold text-green-600 oscuro:text-green-300 flex-shrink-0">
                              ${{ formatMoney(actividad.valor_pagado || 0) }}
                            </p>
                          </div>
                          <div class="flex items-center gap-3 text-xs">
                            <span class="text-texto-suave">
                              Asignado: <span class="font-semibold text-texto-medio">${{ formatMoney(actividad.valor_asignado || 0) }}</span>
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Transition>
            </div>

            <!-- Desplegable de Cuotas de Préstamos Pagadas -->
            <div 
              v-if="cuotasPrestamosPagadasEditar.length > 0"
              class="border border-borde rounded-xl overflow-hidden bg-superficie-tarjeta shadow-sm"
            >
              <button
                type="button"
                @click="cuotasPrestamosDesplegableAbiertoEditar = !cuotasPrestamosDesplegableAbiertoEditar"
                class="w-full flex items-center justify-between p-4 transition-all duration-200 bg-gradient-to-r from-blue-50 oscuro:from-blue-500/15 via-indigo-50 oscuro:via-indigo-500/10 to-blue-50 oscuro:to-blue-500/10 hover:from-blue-100 oscuro:hover:from-blue-500/15 hover:via-indigo-100 oscuro:hover:via-indigo-500/10 hover:to-blue-100 oscuro:hover:to-blue-500/10"
              >
                <div class="flex items-center gap-3 flex-1">
                  <div class="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center shadow-md">
                    <svg class="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                    </svg>
                  </div>
                  <div class="text-left flex-1 min-w-0">
                    <p class="text-sm font-semibold text-texto flex items-center gap-2 flex-wrap">
                      <span>Cuotas de préstamos pagadas</span>
                      <span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500 text-white shadow-md shadow-emerald-500/30 whitespace-nowrap">
                        {{ cuotasPrestamosPagadasEditar.length }} {{ cuotasPrestamosPagadasEditar.length === 1 ? 'Pagada' : 'Pagadas' }}
                      </span>
                    </p>
                  </div>
                </div>
                <ChevronDownIcon 
                  :class="['w-5 h-5 text-texto-suave transition-transform duration-200', cuotasPrestamosDesplegableAbiertoEditar ? 'rotate-180' : '']" 
                />
              </button>
              
              <Transition
                enter-active-class="transition duration-300 ease-out"
                enter-from-class="opacity-0 max-h-0"
                enter-to-class="opacity-100 max-h-[1000px]"
                leave-active-class="transition duration-200 ease-in"
                leave-from-class="opacity-100 max-h-[1000px]"
                leave-to-class="opacity-0 max-h-0"
              >
                <div v-show="cuotasPrestamosDesplegableAbiertoEditar" class="border-t border-borde bg-superficie-tarjeta">
                  <div class="p-2 space-y-2 max-h-64 overflow-y-auto">
                    <div
                      v-for="cuotaPrestamo in cuotasPrestamosPagadasEditar"
                      :key="cuotaPrestamo.id"
                      class="bg-gradient-to-br from-blue-50 oscuro:from-blue-500/15 to-indigo-50 oscuro:to-indigo-500/10 rounded-lg p-2.5 border border-blue-200 oscuro:border-blue-500/30"
                    >
                      <div class="flex items-center gap-2.5">
                        <div class="flex-shrink-0">
                          <div class="w-5 h-5 rounded border-2 flex items-center justify-center bg-blue-500 border-blue-500">
                            <svg class="w-3.5 h-3.5 text-white" fill="currentColor" viewBox="0 0 20 20">
                              <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
                            </svg>
                          </div>
                        </div>
                        <div class="flex-1 min-w-0">
                          <div class="flex items-center justify-between gap-2 mb-1">
                            <h4 class="font-semibold text-texto truncate text-sm">
                              Cuota #{{ cuotaPrestamo.numero_cuota }} - {{ formatDate(cuotaPrestamo.fecha_proyectada) }}
                            </h4>
                            <p class="text-xs font-bold text-blue-600 oscuro:text-blue-300 flex-shrink-0">
                              ${{ formatMoney(cuotaPrestamo.valor_pagado || 0) }}
                            </p>
                          </div>
                          <div class="flex items-center gap-3 text-xs">
                            <span class="text-texto-suave">
                              Valor cuota: <span class="font-semibold text-texto-medio">${{ formatMoney(cuotaPrestamo.valor_cuota || 0) }}</span>
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Transition>
            </div>
          </div>
        </div>

          <!-- Natiscroll: «Desliza para ver más» -->
          <div
            v-show="hayNatiscrollModalEditarCuota"
            class="pointer-events-none absolute inset-x-0 bottom-0 z-10"
            aria-hidden="true"
          >
            <div class="absolute inset-x-0 bottom-0 z-0 h-24 bg-gradient-to-t from-superficie-tarjeta/88 via-superficie-tarjeta/40 to-transparent" />
            <div class="relative z-[2] flex justify-center px-5 pb-3 pt-10">
              <div class="desliza-modal-hint inline-flex max-w-[min(100%,17.5rem)] shrink-0 flex-row items-center gap-2.5 rounded-full border border-white/35 bg-[#1B5E37]/82 px-5 py-2.5 shadow-[0_8px_24px_-6px_rgba(27,94,55,0.45)] ring-1 ring-white/20 sm:max-w-[min(100%,19rem)] sm:gap-3 sm:px-6 sm:py-3">
                <p class="min-w-0 flex-1 text-left font-display text-[0.8125rem] font-semibold leading-snug text-white sm:text-sm">
                  Desliza para ver más
                </p>
                <ChevronDownIcon class="desliza-modal-hint__chevron h-5 w-5 shrink-0 text-white/95" stroke-width="2.25" />
              </div>
            </div>
          </div>
        </div>

        <!-- Footer con botones (fijo, pegados al fondo del modal) -->
        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta p-4 pb-[calc(max(1rem,env(safe-area-inset-bottom,0px))+var(--tapado-inferior,0px))]">
          <div class="flex gap-3">
            <button 
              type="button"
              @click="cerrarModalEditarCuota()"
              class="btn-modal-secondary relative z-20 flex-1"
              style="pointer-events: auto !important; touch-action: manipulation !important; min-height: 44px;"
              >
                Cancelar
              </button>
              <button 
              type="button"
              @click="guardarEdicionCuota"
              class="btn-modal-primary flex-1"
              :disabled="cuotasStore.loading || !formEditarCuota.valor || formEditarCuota.valor <= 0"
              >
                {{ cuotasStore.loading ? 'Guardando...' : 'Guardar Cambios' }}
              </button>
            </div>
        </div>
    </ModalWrapper>

    <!--
      Editar socio desde Cuotas: el mismo formulario y la misma regla de guardado que en
      Socios (SocioFormModal + useEditarSocio). Aquí solo se edita; agregar es de Socios.
    -->
    <SocioFormModal
      :show="!!modalEditarSocio"
      :form="formSocio"
      es-edicion
      :periodicidad-natillera="periodicidadNatillera"
      :guardando="guardandoSocio"
      :error="errorSocio"
      :error-telefono-duplicado="errorTelefonoDuplicadoSocio"
      v-model:telefono-tocado="telefonoTocadoSocio"
      @guardar="guardarSocioEditado"
      @cerrar="cerrarModalEditarSocio"
    />
    <ComprobanteVariasCuotasModal
      :show="!!(modalComprobanteVarias && comprobanteVariasDatos)"
      :socio-natillera-id="comprobanteVariasDatos?.socioNatilleraId || ''"
      :socio-nombre="comprobanteVariasDatos?.nombre || ''"
      :socio-telefono="comprobanteVariasDatos?.telefono || ''"
      :natillera-id="id"
      :puede-eliminar="(esAdmin || esUsuarioAdmin) && !esVisor"
      :cuotas-iniciales="comprobanteVariasDatos?.cuotaIds || []"
      :historial-ids="comprobanteVariasDatos?.historialIds || []"
      :natillera-nombre="natilleraNombre || natillerasStore.natilleraActual?.nombre || ''"
      :mostrar-volver="!!comprobanteVariasDatos?.desdeSocio"
      @volver="requestCloseTopModal"
      @cerrar="cerrarComprobanteVarias"
      @pagos-eliminados="alEliminarPagosMultiples"
    />
    <!--
      Pago rápido: al elegir un socio en «Registrar pago» salen todas sus cuotas con saldo, de
      cualquier mes, con todos sus conceptos. Se apila sobre el selector (useModalStack): cerrarlo
      con «volver» devuelve a la lista de socios.
    -->
    <PagoRapidoSocioModal
      :show="!!modalPagoRapido"
      :natillera-id="id"
      :natillera-nombre="natilleraNombre || natillerasStore.natilleraActual?.nombre || ''"
      :socio-natillera-id="socioNatilleraIdRegistrarPago || ''"
      @volver="modalPagoRapido = false"
      @cerrar="cerrarPagoRapidoYSelector"
      @detalle="abrirPagoDetalladoDesdeRapido"
      @pagado="alPagarRapido"
    />
    <!-- Cambiar la periodicidad regenera todas las cuotas del socio: tarda, y se ve aquí -->
    <CargaCaja
      :visible="!!progresoEdicionSocio"
      flotante
      texto="Cambiando periodicidad"
      :detalle="progresoEdicionSocio || ''"
    />

    <!-- Modal Detalle Socio. El scroll vive en el cuerpo, no en la tarjeta: en iOS ModalWrapper
         fuerza la tarjeta a flex-column con `overflow: hidden`, y un `overflow-y-auto` puesto
         en ella dejaba el contenido cortado sin poder desplazarlo. Es un modal centrado que no
         toca el borde inferior (p-4 + 90dvh), así que el pie lleva safe-area pero no el tapado
         de la barra de Safari: `dvh` ya lo descuenta. -->
    <ModalWrapper
      :show="!!modalDetalleSocio"
      :z-index="50"
      overlay-class="fixed inset-0 z-50 flex items-center justify-center overflow-hidden overscroll-contain p-4"
      card-class="relative max-w-md w-full bg-superficie-tarjeta rounded-3xl shadow-2xl overflow-hidden border border-borde max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0"
      card-max-width="28rem"
      @close="requestCloseTopModal"
    >
        <!-- Header con gradiente -->
        <div class="flex-shrink-0 bg-gradient-to-br from-natillera-500 via-emerald-500 to-teal-600 p-6 text-white relative overflow-hidden">
          <!-- Efectos decorativos -->
          <div class="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-2xl"></div>
          <div class="absolute bottom-0 left-0 w-24 h-24 bg-white/10 rounded-full -ml-12 -mb-12 blur-xl"></div>
          
          <div class="relative z-10">
            <div class="flex items-center justify-between mb-4">
              <div class="flex items-center gap-3">
                <img 
                  :src="getAvatarUrl(socioSeleccionado?.socio?.nombre || socioSeleccionado?.id, socioSeleccionado?.socio?.avatar_seed, socioSeleccionado?.socio?.avatar_style)" 
                  :alt="socioSeleccionado?.socio?.nombre"
                  class="w-14 h-14 rounded-2xl border-2 border-white/30 shadow-lg object-cover"
                />
                <div>
                  <h3 class="text-xl font-display font-bold">
                    {{ socioSeleccionado?.socio?.nombre }}
                  </h3>
                  <p class="text-sm text-white/80">Información del socio</p>
                </div>
              </div>
              <button 
                type="button"
                @click="requestCloseTopModal"
                class="flex-shrink-0 w-11 h-11 flex items-center justify-center rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors touch-manipulation"
                aria-label="Cerrar"
              >
                <XMarkIcon class="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        <!-- Contenido -->
        <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6 space-y-5 [-webkit-overflow-scrolling:touch]">
          <!-- Valor de la cuota -->
          <div class="relative bg-gradient-to-br from-natillera-50 oscuro:from-natillera-500/15 to-emerald-50 oscuro:to-emerald-500/10 p-5 rounded-xl border border-natillera-200 oscuro:border-natillera-500/30 shadow-sm">
            <div class="flex items-center gap-3 mb-2">
              <div class="w-10 h-10 bg-gradient-to-br from-natillera-500 to-emerald-600 rounded-xl flex items-center justify-center shadow-md">
                <CurrencyDollarIcon class="w-5 h-5 text-white" />
              </div>
              <div>
                <p class="text-xs text-texto-suave font-medium">Valor de la Cuota</p>
                <p class="text-2xl font-bold text-natillera-700 oscuro:text-natillera-300">${{ formatMoney(socioSeleccionado?.valor_cuota_individual) }}</p>
              </div>
            </div>
          </div>

          <!-- Periodicidad -->
          <div class="relative p-5 rounded-xl border shadow-sm" :class="socioSeleccionado?.periodicidad === 'quincenal' ? 'bg-gradient-to-br from-purple-50 oscuro:from-purple-500/15 to-indigo-50 oscuro:to-indigo-500/10 border-purple-200 oscuro:border-purple-500/30' : 'bg-gradient-to-br from-superficie-suave to-superficie-hundida border-borde'">
            <div class="flex items-center gap-3 mb-2">
              <div class="w-10 h-10 rounded-xl flex items-center justify-center shadow-md" :class="socioSeleccionado?.periodicidad === 'quincenal' ? 'bg-gradient-to-br from-purple-500 to-indigo-600' : 'bg-gradient-to-br from-gray-400 to-gray-500'">
                <span class="text-xl">{{ socioSeleccionado?.periodicidad === 'quincenal' ? '🗓️' : '📅' }}</span>
              </div>
              <div>
                <p class="text-xs text-texto-suave font-medium">Periodicidad</p>
                <p class="text-xl font-bold" :class="socioSeleccionado?.periodicidad === 'quincenal' ? 'text-purple-700 oscuro:text-purple-300' : 'text-blue-700 oscuro:text-blue-300'">
                  {{ socioSeleccionado?.periodicidad === 'quincenal' ? 'Quincenal' : 'Mensual' }}
                </p>
              </div>
            </div>
          </div>

          <!-- Teléfono -->
          <div class="relative bg-gradient-to-br from-superficie-suave to-superficie-hundida p-5 rounded-xl border border-borde shadow-sm">
            <div class="flex items-center gap-3 mb-2">
              <div class="w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl flex items-center justify-center shadow-md">
                <PhoneIcon class="w-5 h-5 text-white" />
              </div>
              <div class="flex-1 min-w-0">
                <p class="text-xs text-texto-suave font-medium">Teléfono / WhatsApp</p>
                <p class="text-lg font-bold text-texto truncate">{{ socioSeleccionado?.socio?.telefono || 'No registrado' }}</p>
              </div>
              <a 
                v-if="socioSeleccionado?.socio?.telefono"
                :href="`https://wa.me/${numeroWhatsApp(socioSeleccionado.socio.telefono.replace(/\D/g, ''))}`"
                target="_blank"
                class="btn-compartir btn-compartir--sm flex-shrink-0"
              >
                <IconoWhatsApp class="w-4 h-4 flex-shrink-0" />
                WhatsApp
              </a>
            </div>
          </div>

          <!-- Mensaje para más información -->
          <div class="relative bg-gradient-to-br from-blue-50 oscuro:from-blue-500/15 via-indigo-50 oscuro:via-indigo-500/10 to-purple-50 oscuro:to-purple-500/10 p-6 rounded-xl border-2 border-blue-200 oscuro:border-blue-500/30 shadow-sm">
            <div class="flex items-start gap-3">
              <div class="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-md flex-shrink-0">
                <UsersIcon class="w-6 h-6 text-white" />
              </div>
              <div class="flex-1">
                <p class="font-semibold text-texto mb-2">¿Necesitas más información?</p>
                <p class="text-sm text-texto-secundario mb-4">
                  Accede a la sección completa de socios para ver el historial de pagos, cuotas pendientes y toda la información detallada.
                </p>
                <router-link 
                  :to="`/natilleras/${id}/socios`"
                  @click="requestCloseTopModal"
                  class="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-natillera-500 to-emerald-600 hover:from-natillera-600 hover:to-emerald-700 text-white font-semibold rounded-xl transition-all shadow-lg shadow-natillera-500/25 hover:shadow-xl"
                >
                  <UsersIcon class="w-5 h-5" />
                  <span>Ir a Socios</span>
                  <ArrowRightIcon class="w-4 h-4" />
                </router-link>
              </div>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="flex-shrink-0 px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] border-t border-borde bg-superficie-suave">
          <button 
            type="button"
            @click="requestCloseTopModal"
            class="w-full px-4 py-3 bg-superficie-tarjeta border-2 border-borde-fuerte text-texto-medio font-semibold rounded-xl hover:bg-superficie-suave transition-all"
          >
            Cerrar
          </button>
        </div>
    </ModalWrapper>
  </div>

  <!-- Modal Desglose Recaudación: en iOS ModalWrapper; en Android estructura actual -->
  <ModalWrapper
    :show="!!modalDesgloseRecaudacion"
    :z-index="50"
    align="bottom"
    overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center overflow-hidden overscroll-contain p-0 sm:p-4"
    card-class="relative w-full sm:max-w-lg max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-3xl sm:rounded-3xl border border-borde bg-superficie-tarjeta shadow-2xl overflow-hidden"
    card-max-width="32rem"
    @close="requestCloseTopModal"
  >
        <!-- Header con gradiente -->
        <div class="flex-shrink-0 bg-gradient-to-br from-green-500 via-emerald-500 to-teal-600 p-6 text-white relative overflow-hidden">
          <!-- Efectos decorativos -->
          <div class="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-2xl"></div>
          <div class="absolute bottom-0 left-0 w-24 h-24 bg-white/10 rounded-full -ml-12 -mb-12 blur-xl"></div>
          
          <div class="relative z-10 flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center border border-white/30">
                <svg class="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <h3 class="text-2xl font-display font-bold">
                  Desglose de Recaudación
                </h3>
                <p class="text-white/90 text-sm">
                  Por tipo de pago
                </p>
              </div>
            </div>
            <button 
              type="button"
              @click="requestCloseTopModal"
              class="flex-shrink-0 flex h-11 w-11 items-center justify-center text-white/80 hover:text-white hover:bg-white/20 rounded-lg transition-colors touch-manipulation"
              aria-label="Cerrar"
            >
              <XMarkIcon class="w-5 h-5" />
            </button>
          </div>
        </div>

        <!-- Contenido: `min-h-0` deja que el flex-column de la tarjeta lo encoja y haga scroll -->
        <div class="min-h-0 overflow-y-auto overscroll-contain flex-1 p-6 space-y-4 [-webkit-overflow-scrolling:touch]">
          <!-- Recaudado en Efectivo -->
          <div class="bg-gradient-to-br from-green-50 oscuro:from-green-500/15 to-emerald-50 oscuro:to-emerald-500/10 rounded-xl p-5 border-2 border-green-200 oscuro:border-green-500/30 hover:shadow-lg transition-shadow">
            <div class="flex items-center justify-between mb-2">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 bg-green-500 rounded-lg flex items-center justify-center">
                  <svg class="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
                <div>
                  <p class="text-texto-medio text-sm font-semibold">EFECTIVO</p>
                  <p class="text-texto-suave text-xs">Pagos realizados en efectivo</p>
                </div>
              </div>
            </div>
            <p class="text-green-700 oscuro:text-green-300 text-2xl sm:text-3xl font-extrabold mt-3">
              ${{ formatMoney(estadisticasRecaudacion.totalRecaudadoEfectivo || 0) }}
            </p>
          </div>
          
          <!-- Recaudado en Transferencia -->
          <div class="bg-gradient-to-br from-blue-50 oscuro:from-blue-500/15 to-cyan-50 oscuro:to-cyan-500/10 rounded-xl p-5 border-2 border-blue-200 oscuro:border-blue-500/30 hover:shadow-lg transition-shadow">
            <div class="flex items-center justify-between mb-2">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
                  <svg class="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                  </svg>
                </div>
                <div>
                  <p class="text-texto-medio text-sm font-semibold">TRANSFERENCIA</p>
                  <p class="text-texto-suave text-xs">Pagos realizados por transferencia</p>
                </div>
              </div>
            </div>
            <p class="text-blue-700 oscuro:text-blue-300 text-2xl sm:text-3xl font-extrabold mt-3">
              ${{ formatMoney(estadisticasRecaudacion.totalRecaudadoTransferencia || 0) }}
            </p>
          </div>
          
          <!-- Total Recaudado -->
          <div class="bg-gradient-to-br from-purple-50 oscuro:from-purple-500/15 via-indigo-50 oscuro:via-indigo-500/10 to-purple-100 oscuro:to-purple-500/10 rounded-xl p-5 border-2 border-purple-300 oscuro:border-purple-500/30 relative overflow-hidden">
            <!-- Efectos decorativos -->
            <div class="absolute top-0 right-0 w-24 h-24 bg-purple-200/30 oscuro:bg-purple-500/25 rounded-full -mr-12 -mt-12 blur-2xl"></div>
            <div class="absolute bottom-0 left-0 w-20 h-20 bg-indigo-200/30 oscuro:bg-indigo-500/25 rounded-full -ml-10 -mb-10 blur-xl"></div>
            
            <div class="relative z-10">
              <div class="flex items-center justify-between mb-2">
                <div class="flex items-center gap-3">
                  <div class="w-10 h-10 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-lg flex items-center justify-center shadow-lg">
                    <svg class="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <div>
                    <p class="text-texto-medio text-sm font-semibold">TOTAL RECAUDADO</p>
                    <p class="text-texto-suave text-xs">Suma de todos los pagos</p>
                  </div>
                </div>
              </div>
              <p class="text-purple-700 oscuro:text-purple-300 text-2xl sm:text-3xl font-extrabold mt-3">
                ${{ formatMoney((estadisticasRecaudacion.totalRecaudadoEfectivo || 0) + (estadisticasRecaudacion.totalRecaudadoTransferencia || 0)) }}
              </p>
              
              <!-- Porcentajes -->
              <div class="mt-4 pt-4 border-t border-purple-200 oscuro:border-purple-500/30 space-y-2">
                <div class="flex items-center justify-between text-sm">
                  <span class="text-texto-secundario">Efectivo:</span>
                  <span class="font-semibold text-green-700 oscuro:text-green-300">
                    {{ estadisticasRecaudacion.totalAportado > 0 ? (((estadisticasRecaudacion.totalRecaudadoEfectivo || 0) / estadisticasRecaudacion.totalAportado) * 100).toFixed(1) : 0 }}%
                  </span>
                </div>
                <div class="flex items-center justify-between text-sm">
                  <span class="text-texto-secundario">Transferencia:</span>
                  <span class="font-semibold text-blue-700 oscuro:text-blue-300">
                    {{ estadisticasRecaudacion.totalAportado > 0 ? (((estadisticasRecaudacion.totalRecaudadoTransferencia || 0) / estadisticasRecaudacion.totalAportado) * 100).toFixed(1) : 0 }}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Footer: hoja inferior en móvil, así que suma la safe-area y lo que tapa la barra de Safari -->
        <div class="border-t border-borde bg-superficie-suave px-4 pt-4 pb-[calc(max(1rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))] flex-shrink-0">
          <button 
            @click="requestCloseTopModal"
            class="w-full btn-primary bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700"
          >
            Cerrar
          </button>
        </div>
  </ModalWrapper>
</template>

<script setup>
import CargaBoton from '../../components/carga/CargaBoton.vue'
import SocioFormModal from '../../components/socios/SocioFormModal.vue'
import ComprobanteVariasCuotasModal from '../../components/cuotas/ComprobanteVariasCuotasModal.vue'
import PagoRapidoSocioModal from '../../components/cuotas/PagoRapidoSocioModal.vue'
import { useNotificationStore } from '../../stores/notifications'
import { useEditarSocio, cargarSocioNatillera, formularioSocioVacio, formularioDesdeSocio } from '../../composables/useEditarSocio'
import { numeroWhatsApp } from '../../utils/telefono'
import { otrosConceptosDeCuota, repartirEdicionPago } from '../../utils/edicionPagoCuota'
import { excedenteDePago, cuotasSiguientes, repartirEnCuotasSiguientes, repartirImpuesto } from '../../utils/excedentePago'
import IconoWhatsApp from '../../components/iconos/IconoWhatsApp.vue'
import { ref, reactive, computed, onMounted, onUnmounted, watch, nextTick, inject } from 'vue'
import { usePermisosNatillera } from '../../composables/usePermisosNatillera'
import { useRoute, useRouter } from 'vue-router'
import { useCuotasStore, capitalCuotaCompleto, cuotaPagadaDentroDePlazo, fechaPagoPerdonada } from '../../stores/cuotas'
import { useSociosStore } from '../../stores/socios'
import { useNatillerasStore } from '../../stores/natilleras'
import { useColaboradoresStore } from '../../stores/colaboradores'
import { useAuthStore } from '../../stores/auth'
import { supabase } from '../../lib/supabase'
import { normalizeText } from '../../utils/normalizeText.js'
import { useAuditoria, registrarAuditoriaEnSegundoPlano } from '../../composables/useAuditoria'
import { generarCodigoComprobante, pagarActividadesDeCuota, pagarCuotasPrestamoDeCuota } from '../../composables/usePagoConceptosCuota'
import { toPng } from 'html-to-image'
import { 
  QuestionMarkCircleIcon,
  RectangleGroupIcon,
  UserCircleIcon,
  ChartBarIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  PlusIcon,
  CurrencyDollarIcon,
  CheckCircleIcon,
  ClockIcon,
  ExclamationCircleIcon,
  InformationCircleIcon,
  ChatBubbleLeftIcon,
  ArrowDownTrayIcon,
  ArrowPathIcon,
  CalendarIcon,
  FunnelIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EnvelopeIcon,
  IdentificationIcon,
  CheckIcon,
  MagnifyingGlassIcon,
  TrashIcon,
  TableCellsIcon,
  Squares2X2Icon,
  XMarkIcon,
  PencilIcon,
  PencilSquareIcon,
  ClipboardDocumentListIcon,
  DocumentTextIcon,
  UserIcon,
  PhoneIcon,
  UsersIcon,
  ArrowRightIcon,
  UserGroupIcon,
  CalendarDaysIcon,
  SparklesIcon,
  XCircleIcon,
  ListBulletIcon,
  ExclamationTriangleIcon,
  BuildingOffice2Icon,
  BanknotesIcon,
  CreditCardIcon,
  MinusIcon
} from '@heroicons/vue/24/outline'
import { UserIcon as UserIconSolid } from '@heroicons/vue/24/solid'
import DatePicker from '../../components/DatePicker.vue'
import { getCurrentDateISO, fechaPagoAIso, parseDateLocal, formatDateToLocalISO } from '../../utils/formatDate'
import { calcularMoraCuota, reglasMoraNatillera } from '../../composables/usePagoPrestamo'

import BackButton from '../../components/BackButton.vue'
import CuotasPageSkeleton from '../../components/CuotasPageSkeleton.vue'
import CargaCaja from '../../components/carga/CargaCaja.vue'
import CargaRapidaPagosModal from '../../components/cuotas/CargaRapidaPagosModal.vue'
import CuotasSkeleton from '../../components/CuotasSkeleton.vue'
import ModalWrapper from '../../components/ModalWrapper.vue'
import TipoComprobante from '../../components/comprobantes/TipoComprobante.vue'
import CuotasAyudaModal from '../../components/CuotasAyudaModal.vue'
import RecorridoInteractivo from '../../components/RecorridoInteractivo.vue'
import { crearContadorGuia } from '../../composables/useContadorGuia'
import { isTourEnabled } from '../../config/toursEnabled'
// xlsx-js-style (~600 KB) se carga de forma diferida solo al exportar: evita inflar
// el chunk de la vista y rompe el ciclo de chunks xlsx<->vendor (error TDZ en runtime).
let XLSX = null
async function ensureXLSX() {
  if (!XLSX) {
    const mod = await import('xlsx-js-style')
    XLSX = mod.default || mod
  }
}
import { useBodyScrollLock } from '../../composables/useBodyScrollLock'
import { useTapadoInferior } from '../../composables/useTapadoInferior'
import { detectIosPlatform } from '../../composables/useIsIos'
import { useModalStack, __modalStackSync } from '../../composables/useModalStack'
import { useModalBodyScrollOverflow } from '../../composables/useModalBodyScrollOverflow'
import { useNatiscroll } from '../../composables/useNatiscroll'
import {
  peekPendingCuotasDetalleTour,
  clearPendingCuotasDetalleTour,
  consumePendingCuotasDetalleTour,
  shouldShowPrimerCuotasDetalleSocioTour,
  getPrimerFlujoSocioNatilleraId,
  startPrimerCuotasDetalleSocioTour,
  markPrimerCuotasDetalleSocioTourDone,
  clearPrimerFlujoSocioNatilleraId,
  consumePendingPrimerSocioCuotasMesTour,
  peekPendingPrimerSocioCuotasMesTour,
  shouldShowPrimerSocioCuotasMesTour,
  startPrimerSocioCuotasMesTour
} from '../../composables/usePrimerSocioCuotasMesTour'
import { cerrarRecorridosDriver } from '../../composables/recorridoDriverSeguro'
const props = defineProps({
  id: String,
  mes: String // Parámetro de ruta natilleras/:id/cuotas/:mes
})

const route = useRoute()
const router = useRouter()
const cuotasStore = useCuotasStore()
const sociosStore = useSociosStore()
const natillerasStore = useNatillerasStore()
const colaboradoresStore = useColaboradoresStore()
const authStore = useAuthStore()
const notificationStore = useNotificationStore()
const dashboardSidebar = inject('dashboardSidebar', null)

// Verificar si el usuario es raigo.16@gmail.com
const esUsuarioAdmin = computed(() => {
  return authStore.userEmail === 'raigo.16@gmail.com'
})

const modalGenerarCuotas = ref(false)
const modalPago = ref(false)
const preparandoModalPago = ref(false) // Pantalla de carga mientras se prepara el modal de registro de pago
const modalConfirmacion = ref(false)
const cargandoComprobanteReenvio = ref(false)
const modalConfirmarBorrar = ref(false)

/* ── Eliminar un pago registrado ────────────────────────────────────────────────
   Solo admin. Se listan las transacciones de la cuota (historial_pagos_cuota) y se
   elimina la elegida, revirtiendo cuota, sanción, actividades y abonos a préstamo. */
const modalEliminarPago = ref(false)
// Resultado de la eliminación: se muestra DENTRO del modal (antes eran alert() del navegador).
// Solo se queda en pantalla cuando hay algo que revisar; si todo salió limpio, el modal se cierra.
const resultadoEliminarPago = ref(null)
const errorEliminarPago = ref(null)
// Pago antiguo sin fila en historial_pagos_cuota: se revierte el pago completo de la cuota.
const modoDirectoEliminar = ref(false)
const cuotaEliminarPago = ref(null)
const transaccionesEliminarPago = ref([])
const cargandoTransaccionesEliminar = ref(false)
const transaccionSeleccionadaEliminar = ref(null)
const previewEliminarPago = ref(null)
const cargandoPreviewEliminar = ref(false)
const eliminandoPago = ref(false)
/** Natiscroll — modal Eliminar pago (velo + «Desliza para ver más») */
const contenidoScrollEliminarPagoRef = ref(null)
const hayNatiscrollModalEliminarPago = ref(false)
let rafNatiscrollModalEliminarPago = null
function actualizarNatiscrollModalEliminarPago() {
  const el = contenidoScrollEliminarPagoRef.value
  if (!el) {
    hayNatiscrollModalEliminarPago.value = false
    return
  }
  const umbral = 10
  hayNatiscrollModalEliminarPago.value =
    el.scrollTop + el.clientHeight < el.scrollHeight - umbral
}
function programarNatiscrollModalEliminarPago() {
  if (rafNatiscrollModalEliminarPago != null) cancelAnimationFrame(rafNatiscrollModalEliminarPago)
  rafNatiscrollModalEliminarPago = requestAnimationFrame(() => {
    rafNatiscrollModalEliminarPago = null
    actualizarNatiscrollModalEliminarPago()
  })
}
// El cuerpo cambia de alto al elegir transacción (aparece el detalle de la reversión):
// hay que volver a medir o el velo queda visible sin overflow real.
watch([modalEliminarPago, transaccionesEliminarPago, previewEliminarPago, cargandoPreviewEliminar, resultadoEliminarPago, errorEliminarPago], async () => {
  if (!modalEliminarPago.value) {
    hayNatiscrollModalEliminarPago.value = false
    return
  }
  await nextTick()
  programarNatiscrollModalEliminarPago()
}, { flush: 'post' })
const modalExportar = ref(false)
const modalConfirmarPago = ref(false) // Modal de confirmación antes de registrar el pago
const modalExcedente = ref(false) // Pago mayor a lo debido: qué hacer con lo que sobra
const modalPendientesAnteriores = ref(false)
const cuotaBloqueada = ref(null)
const pendientesAnteriores = ref([])
const cargandoPendientesAnteriores = ref(false)
const desglosePagoConfirmacion = ref(null) // Desglose del pago para mostrar en confirmación
const contenidoScrollRef = ref(null) // Referencia al contenedor scrolleable del modal de pago
/** Natiscroll — modal registrar pago (velo + «Desliza para ver más») */
const hayNatiscrollModalPago = ref(false)
let rafNatiscrollModalPago = null
function actualizarNatiscrollModalPago() {
  const el = contenidoScrollRef.value
  if (!el) {
    hayNatiscrollModalPago.value = false
    return
  }
  const umbral = 10
  hayNatiscrollModalPago.value =
    el.scrollTop + el.clientHeight < el.scrollHeight - umbral
}
function programarNatiscrollModalPago() {
  if (rafNatiscrollModalPago != null) cancelAnimationFrame(rafNatiscrollModalPago)
  rafNatiscrollModalPago = requestAnimationFrame(() => {
    rafNatiscrollModalPago = null
    actualizarNatiscrollModalPago()
  })
}

/** Natiscroll — modal Confirmar Pago (velo + «Desliza para ver más») */
const contenidoScrollConfirmarPagoRef = ref(null)
const hayNatiscrollModalConfirmarPago = ref(false)
let rafNatiscrollModalConfirmarPago = null
function actualizarNatiscrollModalConfirmarPago() {
  const el = contenidoScrollConfirmarPagoRef.value
  if (!el) {
    hayNatiscrollModalConfirmarPago.value = false
    return
  }
  const umbral = 10
  hayNatiscrollModalConfirmarPago.value =
    el.scrollTop + el.clientHeight < el.scrollHeight - umbral
}
function programarNatiscrollModalConfirmarPago() {
  if (rafNatiscrollModalConfirmarPago != null) cancelAnimationFrame(rafNatiscrollModalConfirmarPago)
  rafNatiscrollModalConfirmarPago = requestAnimationFrame(() => {
    rafNatiscrollModalConfirmarPago = null
    actualizarNatiscrollModalConfirmarPago()
  })
}
watch(modalConfirmarPago, async (abierto) => {
  if (abierto) {
    await nextTick()
    programarNatiscrollModalConfirmarPago()
  } else {
    hayNatiscrollModalConfirmarPago.value = false
  }
})
const mostrarIndicadorScroll = ref(false) // Indicador de scroll del modal comprobante (¡Pago registrado!)
const modalEditarCuota = ref(false)
/** Suma de impuesto_4x1000 en historial_pagos_cuota al abrir "Editar pago" (para detectar cambios y sincronizar). */
const impuesto4x1000AnteriorEditar = ref(0)
const modalDesgloseRecaudacion = ref(false)
const exportando = ref(false)
const cuotaSeleccionada = ref(null)
/** Desglose de conceptos en la modal de registro de pago (sincronizado con selección y cargas). */
const lineasDesgloseModalPago = computed(() => getLineasDesgloseModalPago())
const cuotaEditando = ref(null)
const pagoRegistrado = ref(null)
/** GMF a mostrar en el comprobante: solo si quedó registrado (campo o línea en historial), nunca inferido. */
const impuesto4x1000Comprobante = computed(() => {
  const r = pagoRegistrado.value
  if (!r) return 0
  let n = Number(r.impuesto4x1000) || 0
  if (n > 0) return n
  return sumarGmfEnConceptosHistorialPagos(r.historialPagos || [])
})
const modificacionRegistrada = ref(null)
const modalModificacion = ref(false)
/** Flujo «Registrar pago»: elegir socio y cuota del mes antes de abrir el modal de pago. */
const modalRegistrarPagoSelector = ref(false)
// Carga rápida: pasar lo del cuaderno (varios meses y socios) de una vez.
// Oculta por ahora: la entrada no se ofrece hasta dar por buena la nueva forma de cargarla.
// Para volver a mostrarla, poner esto en true (la modal y su lógica siguen enteras).
const MOSTRAR_CARGA_RAPIDA = false
const modalCargaRapida = ref(false)
const pasoRegistrarPagoSelector = ref('socio')
const busquedaRegistrarPagoSocio = ref('')
const soloPendientesOMoraRegistrarPago = ref(false)
const socioNatilleraIdRegistrarPago = ref(null)
const contenidoScrollRegistrarPagoSelectorRef = ref(null)
const inputBusquedaRegistrarPagoRef = ref(null)
const { tieneScroll: tieneScrollRegistrarPagoSelector } = useModalBodyScrollOverflow(
  modalRegistrarPagoSelector,
  contenidoScrollRegistrarPagoSelectorRef
)
const comprobanteModificacionRef = ref(null)
const preparadorComprobanteModificacion = crearPreparadorComprobante({
  elemento: comprobanteModificacionRef,
  origen: () => (modalModificacion.value ? modificacionRegistrada.value : null),
  fondo: '#eff6ff',
  nombreArchivo: () => `comprobante-modificacion-${modificacionRegistrada.value?.socioNombre?.replace(/\s+/g, '-') || 'modificacion'}-${Date.now()}.png`
})
const archivoComprobanteModificacion = preparadorComprobanteModificacion.archivo
const preparandoComprobanteModificacion = preparadorComprobanteModificacion.preparando
const modalDetalleCuota = ref(false)
const cuotaDetalle = ref(null)
const contenidoScrollDetalleCuotaRef = ref(null)
const hayNatiscrollModalDetalleCuota = ref(false)
let rafNatiscrollModalDetalleCuota = null
function actualizarNatiscrollModalDetalleCuota() {
  const el = contenidoScrollDetalleCuotaRef.value
  if (!el) {
    hayNatiscrollModalDetalleCuota.value = false
    return
  }
  const umbral = 10
  hayNatiscrollModalDetalleCuota.value =
    el.scrollTop + el.clientHeight < el.scrollHeight - umbral
}
function programarNatiscrollModalDetalleCuota() {
  if (rafNatiscrollModalDetalleCuota != null) cancelAnimationFrame(rafNatiscrollModalDetalleCuota)
  rafNatiscrollModalDetalleCuota = requestAnimationFrame(() => {
    rafNatiscrollModalDetalleCuota = null
    actualizarNatiscrollModalDetalleCuota()
  })
}
watch(modalDetalleCuota, async (abierto) => {
  if (abierto) {
    await nextTick()
    programarNatiscrollModalDetalleCuota()
  } else {
    hayNatiscrollModalDetalleCuota.value = false
    if (rafNatiscrollModalDetalleCuota != null) {
      cancelAnimationFrame(rafNatiscrollModalDetalleCuota)
      rafNatiscrollModalDetalleCuota = null
    }
  }
})

// ---- Modal: cuotas del periodo por socio ----
const modalCuotasSocio = ref(false)
const socioCuotasSelId = ref(null)
const contenidoScrollCuotasSocioRef = ref(null)
const sancionDetalleAbierta = ref(null) // id de la cuota cuyo desglose de sanción está expandido
const hayNatiscrollModalCuotasSocio = ref(false)
let rafNatiscrollModalCuotasSocio = null
function actualizarNatiscrollModalCuotasSocio() {
  const el = contenidoScrollCuotasSocioRef.value
  if (!el) {
    hayNatiscrollModalCuotasSocio.value = false
    return
  }
  const umbral = 10
  hayNatiscrollModalCuotasSocio.value =
    el.scrollTop + el.clientHeight < el.scrollHeight - umbral
}
function programarNatiscrollModalCuotasSocio() {
  if (rafNatiscrollModalCuotasSocio != null) cancelAnimationFrame(rafNatiscrollModalCuotasSocio)
  rafNatiscrollModalCuotasSocio = requestAnimationFrame(() => {
    rafNatiscrollModalCuotasSocio = null
    actualizarNatiscrollModalCuotasSocio()
  })
}
watch(modalCuotasSocio, async (abierto) => {
  if (abierto) {
    await nextTick()
    programarNatiscrollModalCuotasSocio()
  } else {
    hayNatiscrollModalCuotasSocio.value = false
    if (rafNatiscrollModalCuotasSocio != null) {
      cancelAnimationFrame(rafNatiscrollModalCuotasSocio)
      rafNatiscrollModalCuotasSocio = null
    }
  }
})
function abrirModalCuotasSocio(grupo) {
  if (!grupo) return
  socioCuotasSelId.value = grupo.socioId
  modalCuotasSocio.value = true
}
function cerrarModalCuotasSocio() {
  modalCuotasSocio.value = false
  socioCuotasSelId.value = null
  sancionDetalleAbierta.value = null
  if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
}
/**
 * Abre el registro de pago de una cuota desde la modal del socio. No cierra la modal del
 * socio manualmente: useModalStack la oculta y la apila; al cerrar el pago (X/atrás) se
 * restaura la modal del socio automáticamente.
 */
async function abrirPagoCuotaDesdeSocio(cuota) {
  if (!cuota) return
  abrirModalPago(cuota)
}
/** Edita el pago existente de una cuota desde el modal del socio (reabre el modal al cerrar). */
async function abrirEdicionCuotaDesdeSocio(cuota) {
  if (!cuota) return
  abrirModalEditar(cuota)
}
/** Clic en una cuota del modal del socio: si ya tiene algún pago → editar; si no → registrar pago. */
function abrirAccionCuotaDesdeSocio(cuota) {
  if (!cuota || esVisor.value) return
  if (getTotalPagadoConActividadesSocio(cuota) > 0) {
    abrirEdicionCuotaDesdeSocio(cuota)
  } else {
    abrirPagoCuotaDesdeSocio(cuota)
  }
}
/** Expande/colapsa el desglose de la sanción de una cuota (base + días + adicionales). */
function toggleSancionDetalle(cuotaId) {
  sancionDetalleAbierta.value = sancionDetalleAbierta.value === cuotaId ? null : cuotaId
  if (modalCuotasSocio.value) nextTick(() => programarNatiscrollModalCuotasSocio())
}
// El reapilado de la modal del socio al cerrar pago/edición lo gestiona useModalStack
// (la del socio queda oculta en la pila y se restaura al cerrar la superior).
/**
 * Conceptos de una cuota para la modal del socio: qué falta de cada uno y qué ya se abonó.
 * La cifra que se muestra es lo PENDIENTE; un concepto saldado se marca como pagado en vez de
 * repetir un $0, que obliga a interpretar. Los colores son tonos oscuros de cada concepto: se
 * distinguen de reojo sin competir con el bloque de cierre, que es el único con fondo de color.
 */
function getConceptosCuota(cuota) {
  if (!cuota) return []
  const conceptos = []
  const agregar = (etiqueta, pendiente, pagado, dot, valor, clave) => {
    const falta = Math.max(0, Number(pendiente) || 0)
    const abonado = Math.max(0, Number(pagado) || 0)
    if (falta <= 0 && abonado <= 0) return
    conceptos.push({
      clave,
      etiqueta,
      falta,
      abonado,
      total: falta + abonado,
      saldado: falta <= 0,
      // Un abono a medias es el caso que hay que explicar: era X, pagó Y, falta Z.
      parcial: falta > 0 && abonado > 0,
      dot,
      valor,
    })
  }

  agregar('Cuota',
    (cuota.valor_cuota || 0) - (cuota.valor_pagado || 0),
    cuota.valor_pagado,
    'bg-[#1B5E37]', 'text-marca-tinta', 'cuota')

  agregar('Multa',
    getSancionCuota(cuota),
    cuota.valor_pagado_sancion,
    'bg-red-700', 'text-red-700 oscuro:text-red-300', 'multa')

  agregar(getTextoActividadesSocio(cuota) || 'Actividades',
    getActividadesPendientesSocio(cuota),
    getActividadesInfoSocio(cuota)?.pagadas,
    'bg-purple-800', 'text-purple-800 oscuro:text-purple-300', 'actividades')

  agregar('Préstamo',
    getTotalCuotasPrestamosPendientesSocioSync(cuota),
    getTotalAbonadoPrestamosCuotaSocioSync(cuota) || getTotalCuotasPrestamosPagadasSocioSync(cuota),
    'bg-blue-800', 'text-blue-800 oscuro:text-blue-300', 'prestamo')

  return conceptos
}

/*
 * ¿Al socio abierto le salen conceptos más allá de cuota y multa? Decide si la nota de la
 * modal dice «incluye actividades y préstamos» o «si llega a tenerlos, salen aquí».
 */
const socioTieneConceptosExtra = computed(() =>
  (socioCuotasSel.value?.cuotas || []).some((cuota) =>
    getConceptosCuota(cuota).some((c) => c.clave === 'actividades' || c.clave === 'prestamo')
  )
)

/** Estado global del grupo de cuotas de un socio (para color de la fila/modal). */
function getEstadoGrupoSocio(grupo) {
  const cuotas = grupo?.cuotas || []
  if (!cuotas.length) return 'programada'
  if (cuotas.some(c => (c.estadoReal || c.estado) === 'mora')) return 'mora'
  if (cuotas.some(c => tienePagoParcialCuota(c))) return 'parcial'
  if (cuotas.some(c => (c.estadoReal || c.estado) === 'pendiente')) return 'pendiente'
  if (cuotas.every(c => (c.estadoReal || c.estado) === 'pagada')) return 'pagada'
  return 'programada'
}
/** Lo que falta del ahorro de una cuota, sin la multa (que va en su propio renglón). */
function ahorroPendienteCuota(cuota) {
  return Math.max(0, getTotalAPagar(cuota) - getSancionCuota(cuota))
}
/**
 * Estado del socio en la tarjeta, con los mismos cinco de la lista y la modal. Sale
 * de sus periodos, no de las cuotas: sin nada pendiente está al día aunque alguna
 * cuota diga otra cosa (p. ej. pagada con la multa pendiente), y solo es
 * «programada» si todo lo que falta aún no ha llegado a su fecha.
 */
function estadoTarjetaSocio(grupo) {
  if (!(grupo?.totalAPagar > 0)) return 'pagada'
  const estados = (grupo.periodos || []).map(p => p.estado)
  for (const estado of ['mora', 'parcial', 'pendiente']) {
    if (estados.includes(estado)) return estado
  }
  return 'programada'
}
/** Toque en un bloque de la tarjeta: si se puede cobrar, abre el pago y no la modal del socio. */
function alTocarPeriodoTarjeta(periodo, evento) {
  if (!periodo?.pagable || esVisor.value) return
  evento.stopPropagation()
  abrirModalPago(periodo.cuota)
}
/*
 * Colores de cada bloque según su estado, los mismos de la modal del socio
 * (RESALTE_TOTAL / ACENTO_CUOTA): pendiente naranja, parcial violeta, mora rojo,
 * programada gris con borde punteado porque aún no se debe. Clases completas
 * para que Tailwind las encuentre.
 */
const ESTILO_PERIODO_TARJETA = {
  pagada: {
    bloque: 'bg-exito-suave border-exito-borde',
    punto: 'bg-green-500',
    pie: 'border-exito-borde text-exito',
    badge: 'bg-green-100 text-green-700 oscuro:bg-green-500/15 oscuro:text-green-300',
  },
  mora: {
    bloque: 'bg-peligro-suave border-peligro-borde',
    punto: 'bg-red-500',
    pie: 'border-peligro-borde text-red-700 oscuro:text-red-300',
    badge: 'bg-red-100 text-red-700 oscuro:bg-red-500/15 oscuro:text-red-300',
  },
  parcial: {
    bloque: 'bg-violet-50 oscuro:bg-violet-500/10 border-violet-200 oscuro:border-violet-500/30',
    punto: 'bg-violet-500',
    pie: 'border-violet-200 oscuro:border-violet-500/30 text-violet-700 oscuro:text-violet-300',
    badge: 'bg-violet-100 text-violet-700 oscuro:bg-violet-500/15 oscuro:text-violet-300',
  },
  pendiente: {
    bloque: 'bg-alerta-suave border-alerta-borde',
    punto: 'bg-orange-500',
    pie: 'border-alerta-borde text-orange-700 oscuro:text-orange-300',
    badge: 'bg-orange-100 text-orange-700 oscuro:bg-orange-500/15 oscuro:text-orange-300',
  },
  programada: {
    bloque: 'bg-superficie-suave border-borde border-dashed',
    punto: 'bg-slate-400',
    pie: 'border-borde text-texto-suave',
    badge: 'bg-superficie-hundida text-texto-medio',
  },
}
/** «15/11» de una fecha YYYY-MM-DD: en el bloque solo cabe día y mes. */
function diaMesCorto(fecha) {
  const [, mes, dia] = String(fecha || '').slice(0, 10).split('-')
  return dia && mes ? `${dia}/${mes}` : ''
}
/** Texto del badge de cada bloque: los mismos nombres de estado que la lista y la modal. */
const ETIQUETA_ESTADO_PERIODO = {
  pagada: 'Pagada',
  mora: 'En mora',
  parcial: 'Parcial',
  pendiente: 'Pendiente',
  programada: 'Programada',
}
/*
 * Rótulo de la cifra del pie. El estado ya va en el badge; aquí solo «Falta», salvo
 * en una programada, donde lo útil es cuándo vence, porque todavía no se debe.
 */
function textoPiePeriodo(periodo) {
  if (periodo.estado !== 'programada') return 'Falta'
  const fecha = diaMesCorto(periodo.cuota?.fecha_limite)
  return fecha ? `Vence ${fecha}` : 'Falta'
}
/**
 * Un periodo del socio (quincena o mes) para la tarjeta: cada concepto con lo
 * que pagó y lo que le falta, y el estado del bloque. Todo sale de la cuota del
 * periodo, igual que en la modal, para que la suma de los bloques sea el «Debe».
 */
function armarPeriodoTarjeta(cuota) {
  const conceptos = []
  const agregar = (clave, etiqueta, pagado, pendiente) => {
    const p = Math.max(0, Number(pagado) || 0)
    const f = Math.max(0, Number(pendiente) || 0)
    if (p + f > 0) conceptos.push({ clave, etiqueta, pagado: p, pendiente: f })
  }
  const valorCuota = Number(cuota.valor_cuota) || 0
  agregar('ahorro', 'Ahorro', Math.min(Number(cuota.valor_pagado) || 0, valorCuota), ahorroPendienteCuota(cuota))
  agregar('multa', 'Multa', cuota.valor_pagado_sancion, getSancionCuota(cuota))
  agregar(
    'actividades',
    getTextoActividadesSocio(cuota) || 'Actividades',
    getActividadesInfoSocio(cuota)?.pagadas,
    getActividadesPendientesSocio(cuota)
  )
  agregar(
    'prestamo',
    'Préstamo',
    getTotalAbonadoPrestamosCuotaSocioSync(cuota) || getTotalCuotasPrestamosPagadasSocioSync(cuota),
    getTotalCuotasPrestamosPendientesSocioSync(cuota)
  )
  const debe = conceptos.reduce((s, c) => s + c.pendiente, 0)
  const pagado = conceptos.reduce((s, c) => s + c.pagado, 0)
  const estadoCuota = cuota.estadoReal || cuota.estado
  // Mismo orden que el badge de la modal (tonoCuota), pero mirando lo que falta en el
  // bloque: así una cuota pagada con la multa pendiente no sale «Pagada».
  let estado = 'pendiente'
  if (debe <= 0) estado = 'pagada'
  else if (estadoCuota === 'mora') estado = 'mora'
  else if (pagado > 0) estado = 'parcial'
  else if (estadoCuota === 'programada') estado = 'programada'
  const etiqueta = cuota.quincena === 1 ? '1ª quincena' : cuota.quincena === 2 ? '2ª quincena' : 'Cuota del mes'
  // Se cobra directo desde el bloque con la misma regla que «Pagar» en la modal del socio:
  // una cuota pagada con algo pendiente (multa, actividad) se gestiona desde esa modal.
  const pagable = debe > 0 && estadoCuota !== 'pagada'
  return { id: cuota.id, cuota, etiqueta, estado, debe, pagado, conceptos, pagable }
}
/** Etiqueta del periodo de una cuota (1ª/2ª quincena o mensual). */
function getPeriodoCuotaLabel(cuota) {
  if (cuota?.quincena === 1) return '1ª Quincena'
  if (cuota?.quincena === 2) return '2ª Quincena'
  return 'Mensual'
}

const desgloseSancionDetalle = computed(() => getDesgloseSancionCuota(cuotaDetalle.value))
// Total a pagar en detalle: cuota + todas las sanciones + todas las actividades (obligación total)
const totalAPagarDetalle = computed(() => {
  const c = cuotaDetalle.value
  if (!c) return { total: 0, cuota: 0, sanciones: 0, actividades: 0 }

  const cuota = c.valor_cuota || 0
  const sanciones = desgloseSancionDetalle.value.total || 0

  // Actividades: usar el mejor dato disponible para la obligación total
  const desgloseAct = getDesgloseActividadesCuota(c)
  const infoAct = getActividadesInfoSocio(c)
  let actividades = desgloseAct.total || 0

  // Si el desglose no trae nada, intentar con totalOriginal (monto asignado)
  if (actividades <= 0 && (infoAct.totalOriginal || 0) > 0) {
    actividades = infoAct.totalOriginal || 0
  }

  // Si aún es 0, usar pendientes + pagadas (incluye abonado en esta cuota)
  if (actividades <= 0) {
    actividades = (getActividadesPendientesSocio(c) || 0) + (infoAct.pagadas || 0)
  }

  return {
    total: cuota + sanciones + actividades,
    cuota,
    sanciones,
    actividades
  }
})
const historialPagosCuota = ref([])
const cargandoHistorialPagos = ref(false)
const modalDetalleSocio = ref(false)
const modalHistorialAjustes = ref(false)
const contenidoScrollHistorialAjustesRef = ref(null)
const hayNatiscrollModalHistorialAjustes = ref(false)
let rafNatiscrollModalHistorialAjustes = null
function actualizarNatiscrollModalHistorialAjustes() {
  const el = contenidoScrollHistorialAjustesRef.value
  if (!el) {
    hayNatiscrollModalHistorialAjustes.value = false
    return
  }
  const umbral = 10
  hayNatiscrollModalHistorialAjustes.value =
    el.scrollTop + el.clientHeight < el.scrollHeight - umbral
}
function programarNatiscrollModalHistorialAjustes() {
  if (rafNatiscrollModalHistorialAjustes != null) {
    cancelAnimationFrame(rafNatiscrollModalHistorialAjustes)
  }
  rafNatiscrollModalHistorialAjustes = requestAnimationFrame(() => {
    rafNatiscrollModalHistorialAjustes = null
    actualizarNatiscrollModalHistorialAjustes()
  })
}
watch(modalHistorialAjustes, async (abierto) => {
  if (abierto) {
    await nextTick()
    programarNatiscrollModalHistorialAjustes()
  } else {
    hayNatiscrollModalHistorialAjustes.value = false
    if (rafNatiscrollModalHistorialAjustes != null) {
      cancelAnimationFrame(rafNatiscrollModalHistorialAjustes)
      rafNatiscrollModalHistorialAjustes = null
    }
  }
})
const modalEditarSocio = ref(false)
const modalComprobanteVarias = ref(false)
// Para quién y qué cuotas marcar: viene del modal del socio o de un pago rápido recién hecho.
const comprobanteVariasDatos = ref(null)
const modalPagoRapido = ref(false)
// Guardar scroll de main y window antes de abrir modal (al hacer clic en la tarjeta)
const scrollMainAntesModal = ref(0)
const scrollWindowAntesModal = ref(0)
/** Tour detalle primer socio: bandera activa durante el tour guiado del detalle. */
const tourGuiadoCuotasDetalleActivo = ref(false)
const desplegableYaAbonadoOpen = ref(false)
// Selector rápido de mes (móvil): hoja inferior con grilla de meses
const modalSelectorRapidoMes = ref(false)
const modalAyudaCuotas = ref(false) // Guía rápida en carrusel: solo con ?ayuda=1 (la sustituye el recorrido guiado)
// Config de la natillera lista (meses + año). Hasta entonces el selector muestra skeleton.
const configCargada = ref(false)
// Refs del carrusel de meses (desktop + móvil) para centrar el mes seleccionado
const carruselMesesDesktopRef = ref(null)
const carruselMesesMobileRef = ref(null)
const chipRefsDesktop = new Map()
const chipRefsMobile = new Map()
// Visibilidad de flechas/indicadores del carrusel (desktop + móvil)
const puedeScrollIzquierdaDesktop = ref(false)
const puedeScrollDerechaDesktop = ref(false)
const puedeScrollIzquierdaMobile = ref(false)
const puedeScrollDerechaMobile = ref(false)
function registrarChipDesktop(el, mes) {
  if (el) chipRefsDesktop.set(mes, el)
  else chipRefsDesktop.delete(mes)
}
function registrarChipMobile(el, mes) {
  if (el) chipRefsMobile.set(mes, el)
  else chipRefsMobile.delete(mes)
}
function actualizarFlechasDesktop() {
  const c = carruselMesesDesktopRef.value
  if (!c) {
    puedeScrollIzquierdaDesktop.value = false
    puedeScrollDerechaDesktop.value = false
    return
  }
  puedeScrollIzquierdaDesktop.value = c.scrollLeft > 4
  puedeScrollDerechaDesktop.value = c.scrollLeft + c.clientWidth < c.scrollWidth - 4
}
function actualizarIndicadoresMobile() {
  const c = carruselMesesMobileRef.value
  if (!c) {
    puedeScrollIzquierdaMobile.value = false
    puedeScrollDerechaMobile.value = false
    return
  }
  puedeScrollIzquierdaMobile.value = c.scrollLeft > 4
  puedeScrollDerechaMobile.value = c.scrollLeft + c.clientWidth < c.scrollWidth - 4
}
function scrollCarruselDesktopDir(dir) {
  const c = carruselMesesDesktopRef.value
  if (!c) return
  const delta = Math.max(160, c.clientWidth * 0.6) * dir
  try {
    c.scrollBy({ left: delta, behavior: 'smooth' })
  } catch {
    c.scrollLeft = Math.max(0, c.scrollLeft + delta)
  }
}
function scrollCarruselMobileDir(dir) {
  const c = carruselMesesMobileRef.value
  if (!c) return
  const delta = Math.max(140, c.clientWidth * 0.7) * dir
  try {
    c.scrollBy({ left: delta, behavior: 'smooth' })
  } catch {
    c.scrollLeft = Math.max(0, c.scrollLeft + delta)
  }
}

// Ref para bloquear el fondo cuando se está registrando un pago (declarado antes de useBodyScrollLock)
const bloqueandoRegistroPago = ref(false)


// Bloquear scroll del body cuando las modales están abiertas
useBodyScrollLock(modalGenerarCuotas)
useBodyScrollLock(modalPago)
useBodyScrollLock(modalPendientesAnteriores)
const {
  scrollRef: scrollPendientesAnterioresRef,
  hayMas: hayNatiscrollPendientesAnteriores,
  onScroll: onScrollPendientesAnteriores
} = useNatiscroll(modalPendientesAnteriores)
useBodyScrollLock(preparandoModalPago)
useBodyScrollLock(modalConfirmarPago)
useBodyScrollLock(modalExcedente)
useBodyScrollLock(modalConfirmacion)
// Compartido con el resto de la app: lo que tapa la barra de Safari abajo (botón «Volver arriba»).
const { tapado: tapadoInferior } = useTapadoInferior()
useBodyScrollLock(cargandoComprobanteReenvio)
useBodyScrollLock(modalConfirmarBorrar)
useBodyScrollLock(modalEliminarPago)
useBodyScrollLock(modalExportar)
useBodyScrollLock(modalEditarCuota)
useBodyScrollLock(modalDesgloseRecaudacion)
useBodyScrollLock(modalDetalleCuota)
useBodyScrollLock(modalCuotasSocio)
useBodyScrollLock(modalDetalleSocio)
useBodyScrollLock(modalHistorialAjustes)
useBodyScrollLock(modalEditarSocio)
useBodyScrollLock(modalSelectorRapidoMes)
useBodyScrollLock(modalModificacion)
useBodyScrollLock(modalRegistrarPagoSelector)

watch([modalRegistrarPagoSelector, pasoRegistrarPagoSelector], ([abierta, paso]) => {
  if (!abierta || paso !== 'socio') return
  // Durante el recorrido la modal la abre el propio recorrido: enfocar la búsqueda
  // sacaría el teclado en móvil debajo de la capa que bloquea la pantalla.
  if (guiaCuotasActiva.value) return
  const enfocar = () => {
    const el = inputBusquedaRegistrarPagoRef.value
    if (el && document.contains(el)) {
      el.focus({ preventScroll: true })
    }
  }
  nextTick(() => {
    enfocar()
    requestAnimationFrame(enfocar)
    setTimeout(enfocar, 100)
  })
})

// Bloquear scroll cuando se está registrando un pago
useBodyScrollLock(bloqueandoRegistroPago)

const socioSeleccionado = ref(null)
const cuotasSocio = ref([])
const natilleraNombre = ref('')

const comprobanteRef = ref(null)
const preparadorComprobantePago = crearPreparadorComprobante({
  elemento: comprobanteRef,
  origen: () => (modalConfirmacion.value ? pagoRegistrado.value : null),
  fondo: '#ecfdf5',
  nombreArchivo: () => `comprobante-${pagoRegistrado.value?.socioNombre?.replace(/\s+/g, '-') || 'pago'}-${Date.now()}.png`
})
const archivoComprobantePago = preparadorComprobantePago.archivo
const preparandoComprobantePago = preparadorComprobantePago.preparando
const scrollComprobanteRef = ref(null)
const scrollContainerGenerarCuotas = ref(null)
const hayNatiscrollModalGenerarCuotas = ref(false)
let rafNatiscrollModalGenerarCuotas = null
function actualizarNatiscrollModalGenerarCuotas() {
  const el = scrollContainerGenerarCuotas.value
  if (!el) {
    hayNatiscrollModalGenerarCuotas.value = false
    return
  }
  const umbral = 10
  hayNatiscrollModalGenerarCuotas.value =
    el.scrollTop + el.clientHeight < el.scrollHeight - umbral
}
function programarNatiscrollModalGenerarCuotas() {
  if (rafNatiscrollModalGenerarCuotas != null) cancelAnimationFrame(rafNatiscrollModalGenerarCuotas)
  rafNatiscrollModalGenerarCuotas = requestAnimationFrame(() => {
    rafNatiscrollModalGenerarCuotas = null
    actualizarNatiscrollModalGenerarCuotas()
  })
}
watch(modalGenerarCuotas, async (abierto) => {
  if (abierto) {
    await nextTick()
    programarNatiscrollModalGenerarCuotas()
  } else {
    hayNatiscrollModalGenerarCuotas.value = false
    if (rafNatiscrollModalGenerarCuotas != null) {
      cancelAnimationFrame(rafNatiscrollModalGenerarCuotas)
      rafNatiscrollModalGenerarCuotas = null
    }
  }
})

// ---- Natiscroll modal Editar Pago ----
const scrollContainerEditarCuota = ref(null)
const hayNatiscrollModalEditarCuota = ref(false)
let rafNatiscrollModalEditarCuota = null
function actualizarNatiscrollModalEditarCuota() {
  const el = scrollContainerEditarCuota.value
  if (!el) {
    hayNatiscrollModalEditarCuota.value = false
    return
  }
  const umbral = 10
  hayNatiscrollModalEditarCuota.value =
    el.scrollTop + el.clientHeight < el.scrollHeight - umbral
}
function programarNatiscrollModalEditarCuota() {
  if (rafNatiscrollModalEditarCuota != null) cancelAnimationFrame(rafNatiscrollModalEditarCuota)
  rafNatiscrollModalEditarCuota = requestAnimationFrame(() => {
    rafNatiscrollModalEditarCuota = null
    actualizarNatiscrollModalEditarCuota()
  })
}
/** Cierra el modal de editar pago y limpia el formulario (usado por X, Cancelar y @close). */
function cerrarModalEditarCuota() {
  modalEditarCuota.value = false
  formEditarCuota.valor = 0
  formEditarCuota.tipo_pago = 'efectivo'
  formEditarCuota.aplicaImpuesto4x1000 = false
  formEditarCuota.fecha_pago = ''
  if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
}
watch(modalEditarCuota, async (abierto) => {
  if (abierto) {
    await nextTick()
    programarNatiscrollModalEditarCuota()
  } else {
    hayNatiscrollModalEditarCuota.value = false
    if (rafNatiscrollModalEditarCuota != null) {
      cancelAnimationFrame(rafNatiscrollModalEditarCuota)
      rafNatiscrollModalEditarCuota = null
    }
  }
})

const dropdownMesAbierto = ref(false)
const dropdownMesRef = ref(null)
const sancionesDinamicas = ref({}) // Sanciones calculadas dinámicamente
const sancionesActivas = ref(false) // Indica si las sanciones están activadas
const diasGracia = ref(3) // Días de gracia de la natillera
const actividadesPendientes = ref([]) // Actividades pendientes del socio
const actividadesDesplegableAbierto = ref(false) // Estado del desplegable de actividades
const cargandoActividades = ref(false) // Estado de carga de actividades
const actividadesSeleccionadas = ref(new Set()) // IDs de actividades seleccionadas
const actividadesDeLaCuotaActual = ref(new Set()) // IDs de actividades que corresponden al periodo de la cuota actual (no se pueden deseleccionar)
const actividadesPendientesPorSocio = ref({}) // Total de actividades pendientes por socio_natillera_id
const mostrandoAnimacionPago = ref(false) // Activo mientras se procesa el pago (CargaCaja + bloqueandoRegistroPago)
const cambiandoMes = ref(false) // Activo mientras se recalcula/renderiza la lista al cambiar de mes (muestra skeleton)
const cuotasPrestamosPendientes = ref([]) // Cuotas de préstamos pendientes del socio
const cuotasPrestamosDesplegableAbierto = ref(false) // Estado del desplegable de cuotas de préstamos
const cargandoCuotasPrestamos = ref(false) // Estado de carga de cuotas de préstamos
const cuotasPrestamosSeleccionadas = ref(new Set()) // IDs de cuotas de préstamos seleccionadas
const cuotasPrestamosDeLaCuotaActual = ref(new Set()) // IDs de cuotas de préstamos que corresponden al periodo de la cuota actual (no se pueden deseleccionar)
const cuotasPrestamosPagadasCache = ref(new Map()) // Caché de cuotas de préstamos pagadas por cuotaId
// Caché de total cuotas de préstamos pendientes por periodo (socio_natillera_id-mes-anio-quincena) para mostrar en tarjetas
const cuotasPrestamosPendientesPorPeriodo = ref(new Map())
// Total abonado (valor_pagado en plan_pagos) por el mismo periodo — para "Pagado" en tarjeta socio / totales
const cuotasPrestamosAbonadoPorPeriodo = ref(new Map())
// Variables para el modal de editar
const actividadesPagadasEditar = ref([]) // Actividades pagadas de la cuota que se está editando
const cuotasPrestamosPagadasEditar = ref([]) // Cuotas de préstamos pagadas de la cuota que se está editando
// Lo pagado con la cuota además del ahorro. Se fija al abrir, y es lo mismo que resta el guardado.
const otrosConceptosEditar = ref(otrosConceptosDeCuota(null))
const editaPagoRegistrado = computed(() =>
  (cuotaEditando.value?.valor_pagado || 0) > 0 || (cuotaEditando.value?.estadoReal || cuotaEditando.value?.estado) === 'pagada'
)
const actividadesDesplegableAbiertoEditar = ref(false) // Estado del desplegable de actividades en modal editar
const cuotasPrestamosDesplegableAbiertoEditar = ref(false) // Estado del desplegable de cuotas de préstamos en modal editar

// Computed para hacer reactivo el estado de loading del store
const loadingPago = computed(() => cuotasStore.loading)

// Watcher para actualizar el bloqueo cuando cambie el estado de carga
watch([mostrandoAnimacionPago, loadingPago, modalPago], ([animacion, loading, modal]) => {
  bloqueandoRegistroPago.value = animacion || (loading && modal)
}, { immediate: true })

const mostrarCargaOperacion = computed(
  () => cargandoComprobanteReenvio.value || bloqueandoRegistroPago.value
)

const textoCargaOperacion = computed(() => {
  if (cargandoComprobanteReenvio.value) return 'Preparando comprobante de pago'
  return 'Registrando pago'
})

// Configuración de meses de la natillera
const mesInicio = ref(1)
const mesFin = ref(11)
const anioNatillera = ref(new Date().getFullYear())
/*
 * Año en que TERMINA el ciclo. Se leía de la base pero no se guardaba en ninguna parte:
 * el resto del código deducía si el periodo cruzaba de año solo con `mes_inicio > mes_fin`.
 * Eso deja fuera el caso de un ciclo que empieza y acaba en el mismo mes de años
 * distintos —septiembre a septiembre—, que con esa regla parecía durar un mes.
 */
const anioFinNatillera = ref(new Date().getFullYear())
const mesSeleccionado = ref(null)
// Se activa cuando el usuario elige un mes manualmente (selector/carrusel). Impide que
// elegirMesInicial() —que corre en cargarNatillera tras la consulta de red— pise esa
// selección volviendo al mes actual durante un arranque en frío.
const seleccionMesManual = ref(false)
const inicializando = ref(true) // Flag para evitar que el watch se dispare durante la inicialización
const generandoCuotas = ref(false) // Flag para evitar ejecuciones paralelas de generación
const filtroEstado = ref('todos')
const filtroPeriodicidad = ref('todos')
const filtroTipoPago = ref('todos')
// Opciones para los controles segmentados de filtro (más bonito que un <select>).
const opcionesFiltroEstado = [
  { value: 'todos', label: 'Todos' },
  { value: 'pagada', label: 'Pagadas' },
  { value: 'pendiente', label: 'Pendientes' },
  { value: 'mora', label: 'En mora' }
]
const opcionesFiltroPeriodicidad = [
  { value: 'todos', label: 'Todas' },
  { value: 'mensual', label: 'Mensual' },
  { value: 'quincenal', label: 'Quincenal' }
]
const filtroEstadoRef = ref(null)
const filtroPeriodicidadRef = ref(null)

/**
 * Deja a la vista la opción activa de una barra de filtros.
 *
 * Las barras tienen scroll horizontal y en móvil no caben enteras: «En mora», que es la
 * última, quedaba medio fuera justo al tocarla, así que el filtro se aplicaba sin que se
 * viera cuál estaba puesto. Al elegir una opción, la barra se corre para que se vea.
 *
 * Mueve solo el contenedor (`scrollBy`), nunca `scrollIntoView`: ese arrastra también a
 * los ancestros y en iOS da un salto de la página entera.
 */
function mostrarOpcionActivaFiltro(barra) {
  if (!barra) return
  // Sin desbordamiento no hay nada que correr (en escritorio caben todas).
  if (barra.scrollWidth <= barra.clientWidth + 1) return
  const activo = barra.querySelector('.cuotas-segmented__opt.is-selected')
  if (!activo) return

  // Holgura para que asome la opción vecina: así se ve que la barra sigue.
  const holgura = 16
  const cajaBarra = barra.getBoundingClientRect()
  const cajaActivo = activo.getBoundingClientRect()
  const sobraDerecha = cajaActivo.right + holgura - cajaBarra.right
  const sobraIzquierda = cajaBarra.left - (cajaActivo.left - holgura)

  let desplazamiento = 0
  if (sobraDerecha > 0) desplazamiento = sobraDerecha
  else if (sobraIzquierda > 0) desplazamiento = -sobraIzquierda
  if (desplazamiento === 0) return

  const sinAnimacion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
  barra.scrollBy({ left: desplazamiento, behavior: sinAnimacion ? 'auto' : 'smooth' })
}

// Por `watch` y no en el `@click`: el filtro también cambia desde «Limpiar filtros» y
// desde los accesos que saltan a las cuotas en mora, y en esos casos hay que correrla igual.
watch(filtroEstado, async () => {
  await nextTick()
  mostrarOpcionActivaFiltro(filtroEstadoRef.value)
})
watch(filtroPeriodicidad, async () => {
  await nextTick()
  mostrarOpcionActivaFiltro(filtroPeriodicidadRef.value)
})

const busquedaCuotas = ref('')
const mostrarFiltros = ref(false)
const inputBusquedaRef = ref(null)
const inputValorPagoRef = ref(null)
const vistaExcel = ref(false) // false = vista tarjetas, true = vista Excel
const vistaAgrupada = ref(false) // true = vista agrupada por socio
const vistaLista = ref(false) // true = vista lista simple
/** Tour guiado: resalta la tarjeta del primer socio creado (id en sessionStorage). */
const primerFlujoSocioNatilleraId = ref(null)
// IDs de filas expandidas en la vista lista móvil (lista expandible)
const listaExpandidos = ref(new Set())

/*
 * Qué multas tienen abierto su desglose, por id de cuota.
 *
 * Se eligió un desplegable en línea y no un globo emergente: en móvil no hay
 * ratón que sostener sobre nada, un globo tapa justo la fila que se está
 * mirando, y en iOS los emergentes anclados con `position: absolute` se
 * desplazan cuando un ancestro del modal lleva `transform`. El desplegable
 * empuja el contenido, se toca con el dedo y no depende de dónde caiga.
 */
const multasDesplegadas = ref(new Set())

function alternarDesgloseMulta(cuotaId) {
  const s = new Set(multasDesplegadas.value)
  if (s.has(cuotaId)) s.delete(cuotaId)
  else s.add(cuotaId)
  multasDesplegadas.value = s
}

/** Solo la multa se despliega, y solo si hay algo que explicar. */
function tieneDesgloseMulta(concepto, cuota) {
  return concepto?.clave === 'multa' && !!getRangoMoraCuota(cuota)
}
function toggleListaExpandida(cuotaId) {
  const next = new Set(listaExpandidos.value)
  if (next.has(cuotaId)) next.delete(cuotaId)
  else next.add(cuotaId)
  listaExpandidos.value = next
}
const mostrarBotonArriba = ref(false) // Botón flotante "Volver arriba"
const miRol = ref(null)
const usuarioAutenticado = ref(null)

// Configuración de exportación a Excel
const columnasDisponibles = [
  { key: 'socio', label: 'Socio', description: 'Nombre del socio' },
  { key: 'descripcion', label: 'Descripción', description: 'Descripción de la cuota' },
  { key: 'periodicidad', label: 'Periodicidad', description: 'Mensual o Quincenal' },
  { key: 'valor_cuota', label: 'Valor Cuota', description: 'Valor total de la cuota' },
  { key: 'valor_pagado', label: 'Valor Pagado', description: 'Monto pagado hasta el momento' },
  { key: 'valor_pendiente', label: 'Valor Pendiente', description: 'Monto restante por pagar' },
  { key: 'fecha_limite', label: 'Fecha Límite', description: 'Fecha límite de pago' },
  { key: 'fecha_vencimiento', label: 'Fecha Vencimiento', description: 'Fecha de vencimiento (sin días de gracia)' },
  { key: 'forma_pago', label: 'Forma de pago', description: 'Efectivo o transferencia (si la cuota está pagada)' },
  { key: 'estado', label: 'Estado', description: 'Estado de la cuota' },
  { key: 'quincena', label: 'Quincena', description: 'Número de quincena (si aplica)' }
]

// Inicializar con todas las columnas seleccionadas por defecto
const columnasSeleccionadas = ref(columnasDisponibles.map(c => c.key))

const todasColumnasSeleccionadas = computed(() => {
  return columnasSeleccionadas.value.length === columnasDisponibles.length
})

const toggleTodasColumnas = () => {
  if (todasColumnasSeleccionadas.value) {
    columnasSeleccionadas.value = []
  } else {
    columnasSeleccionadas.value = columnasDisponibles.map(c => c.key)
  }
}

const abrirModalExportar = () => {
  modalExportar.value = true
  // Precarga: en iOS el Excel se entrega con navigator.share, que exige no tener ningún
  // await entre el toque en «Exportar» y la llamada. Con el módulo ya cargado, el clic
  // llega al share de forma síncrona.
  ensureXLSX().catch(() => {})
  // Si no hay columnas seleccionadas, seleccionar todas por defecto
  if (columnasSeleccionadas.value.length === 0) {
    columnasSeleccionadas.value = columnasDisponibles.map(c => c.key)
  }
}

const exportarAExcel = async () => {
  if (columnasSeleccionadas.value.length === 0) return

  exportando.value = true

  try {
    // Solo se espera si la precarga de abrirModalExportar aún no terminó; en ese caso
    // el share de iOS puede perder el gesto y se cae a writeFile (ver más abajo).
    if (!XLSX) await ensureXLSX()
    // Preparar los datos para exportar
    const datosExportar = cuotasFiltradas.value.map(cuota => {
      const fila = {}
      
      // Mapeo de columnas
      if (columnasSeleccionadas.value.includes('socio')) {
        fila['Socio'] = cuota.socio_natillera?.socio?.nombre || 'N/A'
      }
      
      if (columnasSeleccionadas.value.includes('descripcion')) {
        fila['Descripción'] = cuota.descripcion || 'Cuota'
      }
      
      if (columnasSeleccionadas.value.includes('periodicidad')) {
        fila['Periodicidad'] = (cuota.quincena === 1 || cuota.quincena === 2) ? `Quincena ${cuota.quincena}` : 'Mensual'
      }
      
      if (columnasSeleccionadas.value.includes('valor_cuota')) {
        fila['Valor Cuota'] = cuota.valor_cuota || 0
      }
      
      if (columnasSeleccionadas.value.includes('valor_pagado')) {
        fila['Valor Pagado'] = cuota.valor_pagado || 0
      }
      
      if (columnasSeleccionadas.value.includes('valor_pendiente')) {
        const pendiente = (cuota.valor_cuota || 0) - (cuota.valor_pagado || 0)
        fila['Valor Pendiente'] = pendiente > 0 ? pendiente : 0
      }
      
      if (columnasSeleccionadas.value.includes('fecha_limite')) {
        fila['Fecha Límite'] = cuota.fecha_limite ? formatDate(cuota.fecha_limite) : 'N/A'
      }
      
      if (columnasSeleccionadas.value.includes('fecha_vencimiento')) {
        fila['Fecha Vencimiento'] = cuota.fecha_vencimiento ? formatDate(cuota.fecha_vencimiento) : 'N/A'
      }
      
      if (columnasSeleccionadas.value.includes('forma_pago')) {
        const fp = (cuota.tipo_pago || '').toLowerCase()
        fila['Forma de pago'] = fp === 'transferencia' ? 'Transferencia' : fp === 'efectivo' ? 'Efectivo' : cuota.estado === 'pagada' ? 'Efectivo' : '—'
      }
      
      if (columnasSeleccionadas.value.includes('estado')) {
        let estadoTexto = cuota.estado
        if (estadoTexto === 'programada') estadoTexto = 'Programada'
        else if (estadoTexto === 'pagada') estadoTexto = 'Pagada'
        else if (estadoTexto === 'pendiente') estadoTexto = 'Pendiente'
        else if (estadoTexto === 'parcial') estadoTexto = 'Parcial'
        else if (estadoTexto === 'mora') estadoTexto = 'En Mora'
        fila['Estado'] = estadoTexto
      }
      
      if (columnasSeleccionadas.value.includes('quincena')) {
        fila['Quincena'] = cuota.quincena === 0 || cuota.quincena === null || cuota.quincena === undefined ? 'N/A' : cuota.quincena
      }
      
      return fila
    })
    
    // Crear el libro de trabajo
    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.json_to_sheet(datosExportar)
    
    // Obtener el rango de celdas
    const range = XLSX.utils.decode_range(ws['!ref'])
    
    // Mapear las columnas seleccionadas a sus nombres en Excel
    const columnasMap = {
      'socio': 'Socio',
      'descripcion': 'Descripción',
      'periodicidad': 'Periodicidad',
      'valor_cuota': 'Valor Cuota',
      'valor_pagado': 'Valor Pagado',
      'valor_pendiente': 'Valor Pendiente',
      'fecha_limite': 'Fecha Límite',
      'fecha_vencimiento': 'Fecha Vencimiento',
      'forma_pago': 'Forma de pago',
      'estado': 'Estado',
      'quincena': 'Quincena'
    }
    
    // Obtener los nombres de las columnas en el orden correcto
    const nombresColumnas = columnasSeleccionadas.value.map(key => columnasMap[key])
    
    // Definir estilos
    // Colores del diseño (RGB en formato hexadecimal)
    const colorVerde = { rgb: '10B981' } // emerald-500
    const colorGrisClaro = { rgb: 'F3F4F6' } // gray-100
    const colorVerdeOscuro = { rgb: '047857' } // emerald-700
    const colorRojo = { rgb: 'DC2626' } // red-600
    const colorNaranja = { rgb: 'F97316' } // orange-500
    const colorAzul = { rgb: '3B82F6' } // blue-500
    const colorGrisEstado = { rgb: '9CA3AF' } // gray-400
    
    // Estilizar el header (fila 1)
    const headerRow = 0
    for (let col = range.s.c; col <= range.e.c; col++) {
      const cellAddress = XLSX.utils.encode_cell({ r: headerRow, c: col })
      if (!ws[cellAddress]) continue
      
      ws[cellAddress].s = {
        fill: {
          fgColor: colorVerde,
          patternType: 'solid'
        },
        font: {
          bold: true,
          color: { rgb: 'FFFFFF' },
          sz: 11
        },
        alignment: {
          horizontal: 'center',
          vertical: 'center',
          wrapText: true
        },
        border: {
          top: { style: 'thin', color: { rgb: '047857' } },
          bottom: { style: 'thin', color: { rgb: '047857' } },
          left: { style: 'thin', color: { rgb: '047857' } },
          right: { style: 'thin', color: { rgb: '047857' } }
        }
      }
    }
    
    // Estilizar las filas de datos
    for (let row = range.s.r + 1; row <= range.e.r; row++) {
      const isEven = (row - 1) % 2 === 0
      const dataRow = row - 1 // Índice en datosExportar
      const cuota = cuotasFiltradas.value[dataRow]
      
      for (let col = range.s.c; col <= range.e.c; col++) {
        const cellAddress = XLSX.utils.encode_cell({ r: row, c: col })
        if (!ws[cellAddress]) continue
        
        const cellValue = ws[cellAddress].v
        const colName = nombresColumnas[col]
        
        // Determinar color de fondo
        let bgColor = isEven ? { rgb: 'FFFFFF' } : colorGrisClaro
        
        // Determinar color de texto
        let textColor = { rgb: '1F2937' } // gray-800
        
        // Estilos especiales según el tipo de columna
        if (colName === 'Estado') {
          // Colores según el estado
          if (cellValue === 'Pagada') {
            bgColor = { rgb: 'D1FAE5' } // verde claro
            textColor = { rgb: '047857' } // verde oscuro
          } else if (cellValue === 'En Mora') {
            bgColor = { rgb: 'FEE2E2' } // rojo claro
            textColor = colorRojo
          } else if (cellValue === 'Parcial') {
            bgColor = { rgb: 'DBEAFE' } // azul claro
            textColor = colorAzul
          } else if (cellValue === 'Pendiente') {
            bgColor = { rgb: 'FED7AA' } // naranja claro
            textColor = colorNaranja
          } else if (cellValue === 'Programada') {
            bgColor = { rgb: 'F3F4F6' } // gris claro
            textColor = colorGrisEstado
          }
        } else if (colName === 'Valor Pagado' && typeof cellValue === 'number' && cellValue > 0) {
          textColor = colorVerdeOscuro
        } else if (colName === 'Valor Pendiente' && typeof cellValue === 'number' && cellValue > 0) {
          textColor = colorNaranja
        }
        
        // Aplicar estilos
        ws[cellAddress].s = {
          fill: {
            fgColor: bgColor,
            patternType: 'solid'
          },
          font: {
            color: textColor,
            sz: 10
          },
          alignment: {
            horizontal: colName && (colName.includes('Valor') || colName.includes('Pendiente')) ? 'right' : 'left',
            vertical: 'center',
            wrapText: true
          },
          border: {
            top: { style: 'thin', color: { rgb: 'E5E7EB' } },
            bottom: { style: 'thin', color: { rgb: 'E5E7EB' } },
            left: { style: 'thin', color: { rgb: 'E5E7EB' } },
            right: { style: 'thin', color: { rgb: 'E5E7EB' } }
          }
        }
        
        // Formato de números para columnas de valores
        if (colName && (colName.includes('Valor') || colName.includes('Pendiente'))) {
          if (typeof cellValue === 'number') {
            ws[cellAddress].z = '#,##0'
          }
        }
      }
    }
    
    // Ajustar el ancho de las columnas
    const colWidths = columnasSeleccionadas.value.map((col, index) => {
      const colName = columnasDisponibles.find(c => c.key === col)?.label || ''
      // Ajustar ancho según el tipo de columna
      if (colName.includes('Valor') || colName.includes('Pendiente')) {
        return { wch: 18 }
      } else if (colName === 'Descripción') {
        return { wch: 25 }
      } else if (colName === 'Socio') {
        return { wch: 22 }
      } else if (colName.includes('Fecha')) {
        return { wch: 15 }
      }
      return { wch: 16 }
    })
    ws['!cols'] = colWidths
    
    // Agregar la hoja al libro
    XLSX.utils.book_append_sheet(wb, ws, 'Cuotas')
    
    // Generar el nombre del archivo
    const mesNombre = mesSeleccionadoLabel.value || 'Todos'
    const anioParaArchivo = mesSeleccionado.value 
      ? anioMesSeleccionado.value 
      : anioNatillera.value
    const nombreArchivo = `Cuotas_${mesNombre}_${anioParaArchivo}_${new Date().toISOString().split('T')[0]}.xlsx`
    
    // iOS: `writeFile` descarga con <a download>, que en Safari abre una vista previa y en
    // la PWA instalada a veces no hace nada. La hoja de compartir sí ofrece «Guardar en
    // Archivos». Se cierra el modal cuando la hoja termina, para no mover el historial
    // (useModalStack) mientras está abierta.
    if (detectIosPlatform()) {
      const datos = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
      const archivo = new File([datos], nombreArchivo, {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      })
      if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
        navigator.share({ files: [archivo], title: nombreArchivo })
          .catch(e => {
            if (e?.name === 'AbortError') return
            // NotAllowedError (gesto perdido) u otro fallo: la descarga clásica no necesita gesto.
            XLSX.writeFile(wb, nombreArchivo)
          })
          .finally(() => {
            exportando.value = false
            requestCloseTopModal()
          })
        return
      }
    }

    // Descargar el archivo
    XLSX.writeFile(wb, nombreArchivo)

    // Cerrar el modal (equilibra el historial vía useModalStack)
    requestCloseTopModal()
    
    // Mostrar mensaje de éxito (opcional)
    setTimeout(() => {
      exportando.value = false
    }, 500)
  } catch (error) {
    console.error('Error al exportar a Excel:', error)
    alert('Error al exportar el archivo. Por favor, intenta nuevamente.')
    exportando.value = false
  }
}

// Forzar desactivar vista Excel en móvil (solo disponible en desktop)
const checkMobileView = () => {
  if (window.innerWidth < 768) { // md breakpoint de Tailwind
    if (vistaExcel.value) {
      vistaExcel.value = false
      // Si estaba en Excel, cambiar a tarjetas por defecto
      if (!vistaAgrupada.value && !vistaLista.value) {
        // Ya está en tarjetas por defecto
      }
    }
  }
}

// Manejo del historial para modales: pila unificada (useModalStack).
// «Atrás» del navegador/Android cierra la modal superior y permanece en la vista.
// Cada modal expone hide/show (togglers puros para apilar) y dismiss (cierre real
// con reset de estado). Los botones X / Cancelar y @close llaman requestCloseTopModal.
// Los cierres programáticos (éxito) llaman su cerrarModalX(), que hace afterDismiss.
const { requestCloseTop: requestCloseTopModal, replaceTop: replaceTopModal, hasOpenModal } = useModalStack({
  pendientesAnteriores: {
    isOpen: computed(() => !!modalPendientesAnteriores.value),
    hide: () => { modalPendientesAnteriores.value = false },
    show: () => { modalPendientesAnteriores.value = true },
    dismiss: () => {
      modalPendientesAnteriores.value = false
      cuotaBloqueada.value = null
      pendientesAnteriores.value = []
    }
  },
  selectorRapidoMes: {
    isOpen: computed(() => !!modalSelectorRapidoMes.value),
    hide: () => { modalSelectorRapidoMes.value = false },
    show: () => { modalSelectorRapidoMes.value = true },
    dismiss: () => {
      modalSelectorRapidoMes.value = false
      if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
    }
  },
  ayudaCuotas: {
    isOpen: computed(() => !!modalAyudaCuotas.value),
    hide: () => { modalAyudaCuotas.value = false },
    show: () => { modalAyudaCuotas.value = true },
    dismiss: () => {
      modalAyudaCuotas.value = false
      if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
    }
  },
  cuotasSocio: {
    isOpen: computed(() => !!modalCuotasSocio.value),
    hide: () => { modalCuotasSocio.value = false },
    show: () => { modalCuotasSocio.value = true },
    dismiss: cerrarModalCuotasSocio
  },
  detalleCuota: {
    isOpen: computed(() => !!modalDetalleCuota.value),
    hide: () => { modalDetalleCuota.value = false },
    show: () => { modalDetalleCuota.value = true },
    dismiss: cerrarModalDetalleCuota
  },
  detalleSocio: {
    isOpen: computed(() => !!modalDetalleSocio.value),
    hide: () => { modalDetalleSocio.value = false },
    show: () => { modalDetalleSocio.value = true },
    dismiss: () => {
      modalDetalleSocio.value = false
      if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
    }
  },
  historialAjustes: {
    isOpen: computed(() => !!modalHistorialAjustes.value),
    hide: () => { modalHistorialAjustes.value = false },
    show: () => { modalHistorialAjustes.value = true },
    dismiss: () => {
      modalHistorialAjustes.value = false
      if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
    }
  },
  cargaRapida: {
    isOpen: computed(() => !!modalCargaRapida.value),
    hide: () => { modalCargaRapida.value = false },
    show: () => { modalCargaRapida.value = true },
    dismiss: () => {
      modalCargaRapida.value = false
      if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
    }
  },
  pagoRapido: {
    isOpen: computed(() => !!modalPagoRapido.value),
    hide: () => { modalPagoRapido.value = false },
    show: () => { modalPagoRapido.value = true },
    dismiss: () => { modalPagoRapido.value = false }
  },
  registrarPagoSelector: {
    isOpen: computed(() => !!modalRegistrarPagoSelector.value),
    hide: () => { modalRegistrarPagoSelector.value = false },
    show: () => { modalRegistrarPagoSelector.value = true },
    dismiss: cerrarModalRegistrarPagoSelector
  },
  pago: {
    isOpen: computed(() => !!modalPago.value),
    hide: () => { modalPago.value = false },
    show: () => { modalPago.value = true },
    dismiss: cerrarModalPago
  },
  excedentePago: {
    isOpen: computed(() => !!modalExcedente.value),
    hide: () => { modalExcedente.value = false },
    show: () => { modalExcedente.value = true },
    dismiss: () => {
      modalExcedente.value = false
      if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
    }
  },
  confirmarPago: {
    isOpen: computed(() => !!modalConfirmarPago.value),
    hide: () => { modalConfirmarPago.value = false },
    show: () => { modalConfirmarPago.value = true },
    dismiss: () => {
      modalConfirmarPago.value = false
      if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
    }
  },
  editarCuota: {
    isOpen: computed(() => !!modalEditarCuota.value),
    hide: () => { modalEditarCuota.value = false },
    show: () => { modalEditarCuota.value = true },
    dismiss: cerrarModalEditarCuota
  },
  editarSocio: {
    isOpen: computed(() => !!modalEditarSocio.value),
    hide: () => { modalEditarSocio.value = false },
    show: () => { modalEditarSocio.value = true },
    dismiss: cerrarModalEditarSocio
  },
  confirmacion: {
    isOpen: computed(() => !!modalConfirmacion.value),
    hide: () => { modalConfirmacion.value = false },
    show: () => { modalConfirmacion.value = true },
    dismiss: cerrarConfirmacion
  },
  modificacion: {
    isOpen: computed(() => !!modalModificacion.value),
    hide: () => { modalModificacion.value = false },
    show: () => { modalModificacion.value = true },
    dismiss: () => {
      modalModificacion.value = false
      if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
    }
  },
  generarCuotas: {
    isOpen: computed(() => !!modalGenerarCuotas.value),
    hide: () => { modalGenerarCuotas.value = false },
    show: () => { modalGenerarCuotas.value = true },
    dismiss: () => {
      modalGenerarCuotas.value = false
      if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
    }
  },
  confirmarBorrar: {
    isOpen: computed(() => !!modalConfirmarBorrar.value),
    hide: () => { modalConfirmarBorrar.value = false },
    show: () => { modalConfirmarBorrar.value = true },
    dismiss: () => {
      modalConfirmarBorrar.value = false
      if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
    }
  },
  eliminarPago: {
    isOpen: computed(() => !!modalEliminarPago.value),
    hide: () => { modalEliminarPago.value = false },
    show: () => { modalEliminarPago.value = true },
    dismiss: cerrarModalEliminarPago
  },
  exportar: {
    isOpen: computed(() => !!modalExportar.value),
    hide: () => { modalExportar.value = false },
    show: () => { modalExportar.value = true },
    dismiss: () => {
      modalExportar.value = false
      if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
    }
  },
  comprobanteVarias: {
    isOpen: computed(() => !!modalComprobanteVarias.value),
    hide: () => { modalComprobanteVarias.value = false },
    show: () => { modalComprobanteVarias.value = true },
    dismiss: () => { modalComprobanteVarias.value = false }
  },
  desgloseRecaudacion: {
    isOpen: computed(() => !!modalDesgloseRecaudacion.value),
    hide: () => { modalDesgloseRecaudacion.value = false },
    show: () => { modalDesgloseRecaudacion.value = true },
    dismiss: () => {
      modalDesgloseRecaudacion.value = false
      if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
    }
  }
})

onMounted(() => {
  checkMobileView()
  window.addEventListener('resize', checkMobileView)
  scrollContainerMain = document.querySelector('main')
  if (scrollContainerMain) {
    scrollContainerMain.addEventListener('scroll', handleScrollArriba, { passive: true })
  }
  window.addEventListener('scroll', handleScrollArriba, { passive: true })
  nextTick(() => {
    handleScrollArriba()
    // Revisar de nuevo tras pintar (por si el scroll está en main y aún no ha habido evento)
    setTimeout(handleScrollArriba, 100)
  })
  // El botón «atrás» lo gestiona useModalStack (popstate) — ver requestCloseTopModal.
})

onUnmounted(() => {
  // Una navegación hecha desde código no pasa por popstate: sin esto el velo del recorrido
  // quedaba encima de la pantalla siguiente.
  cerrarRecorridosDriver()
  window.removeEventListener('resize', checkMobileView)
  if (scrollContainerMain) {
    scrollContainerMain.removeEventListener('scroll', handleScrollArriba)
  }
  window.removeEventListener('scroll', handleScrollArriba)
  document.removeEventListener('click', handleClickOutside)
  scrollContainerMain = null
  // Natiscroll del modal «Eliminar pago»: cancelar el RAF pendiente si la vista se
  // desmonta con el modal abierto (evita trabajo huérfano).
  if (rafNatiscrollModalEliminarPago != null) {
    cancelAnimationFrame(rafNatiscrollModalEliminarPago)
    rafNatiscrollModalEliminarPago = null
  }
  if (rafNatiscrollModalPago != null) {
    cancelAnimationFrame(rafNatiscrollModalPago)
    rafNatiscrollModalPago = null
  }
  if (rafNatiscrollModalConfirmarPago != null) {
    cancelAnimationFrame(rafNatiscrollModalConfirmarPago)
    rafNatiscrollModalConfirmarPago = null
  }
  preparadorComprobantePago.cancelar()
  preparadorComprobanteModificacion.cancelar()
})

// Lista de todos los meses
// `corto`: abreviatura según la RAE, para cuando el nombre completo no cabe en su
// contenedor (ver etiquetaMesSelector). Los nombres cortos no la necesitan nunca,
// pero se define para los doce y así la decisión es por medida, no por excepción.
const todosMeses = [
  { value: 1, label: 'Enero', corto: 'Ene.' },
  { value: 2, label: 'Febrero', corto: 'Feb.' },
  { value: 3, label: 'Marzo', corto: 'Mar.' },
  { value: 4, label: 'Abril', corto: 'Abr.' },
  { value: 5, label: 'Mayo', corto: 'May.' },
  { value: 6, label: 'Junio', corto: 'Jun.' },
  { value: 7, label: 'Julio', corto: 'Jul.' },
  { value: 8, label: 'Agosto', corto: 'Ago.' },
  { value: 9, label: 'Septiembre', corto: 'Sept.' },
  { value: 10, label: 'Octubre', corto: 'Oct.' },
  { value: 11, label: 'Noviembre', corto: 'Nov.' },
  { value: 12, label: 'Diciembre', corto: 'Dic.' }
]

// Meses configurados para esta natillera
/**
 * Cuántos meses dura el ciclo, contando los años.
 *
 * Antes se deducía solo de comparar los números de mes: `inicio <= fin` era «mismo año» y
 * `inicio > fin` era «cruza a enero». Esa regla pierde el caso de un ciclo que empieza y
 * acaba en el MISMO mes de años distintos —septiembre de un año a septiembre del
 * siguiente—: `9 <= 9` daba por bueno un ciclo de un solo mes, y la pantalla se quedaba
 * con una pestaña.
 *
 * Ahora manda la diferencia real de fechas. Los otros dos casos salen igual que antes, así
 * que las natilleras que ya funcionaban no se mueven.
 */
const totalMesesCiclo = computed(() => {
  const inicio = mesInicio.value
  const fin = mesFin.value
  const anioIni = anioNatillera.value
  const anioFin = anioFinNatillera.value

  let total
  if (anioFin > anioIni) {
    total = (anioFin - anioIni) * 12 + (fin - inicio) + 1
  } else if (inicio > fin) {
    // Cruza a enero sin que la base lo diga en el año: se deduce como siempre.
    total = (12 - inicio + 1) + fin
  } else {
    total = fin - inicio + 1
  }

  /*
   * Tope de 12. El resto de la aplicación identifica un mes solo por su número —la ruta
   * es `/cuotas/:mes`, el resumen se indexa por mes—, así que un ciclo de 13 meses
   * repetiría septiembre y las dos pestañas apuntarían al mismo sitio. Soportarlo exige
   * que la selección lleve también el año; mientras tanto, se muestran los 12 primeros
   * en vez de uno solo, que era lo que pasaba.
   */
  return Math.min(12, Math.max(1, total))
})

const mesesNatillera = computed(() => {
  const inicio = mesInicio.value
  const meses = []
  for (let i = 0; i < totalMesesCiclo.value; i++) {
    meses.push(todosMeses[((inicio - 1 + i) % 12)])
  }

  /*
   * Red de seguridad: si hay cuotas generadas en meses que la configuración no contempla
   * —porque se cambió el periodo después de generarlas, por ejemplo—, esos meses también
   * se muestran. Más vale enseñar un mes de más que esconder cuotas que existen.
   */
  const yaEstan = new Set(meses.map(m => m.value))
  const conCuotas = new Set((cuotasStore.cuotas || []).map(c => c.mes).filter(Boolean))
  for (const mes of conCuotas) {
    if (!yaEstan.has(mes) && todosMeses[mes - 1]) {
      meses.push(todosMeses[mes - 1])
      yaEstan.add(mes)
    }
  }

  return meses
})

// ── Etiqueta adaptativa en la cuadrícula de meses del selector rápido ─────────
// La cuadrícula es de 3 columnas, así que en móvil una celda deja ~40 px libres
// para el nombre y «Septiembre» se quedaba en «Septiem…» por el `truncate`.
// En vez de cortar, se abrevia.
//
// Qué meses se abrevian NO se fija por breakpoint: se mide el hueco real de la
// celda y se compara con lo que ocupa cada nombre. El hueco depende del ancho
// del dispositivo y del tipo de letra que acabe cargando, y el nombre depende
// del mes, así que un umbral fijo acertaría en un móvil y fallaría en el de al
// lado. `truncate` se conserva como última red por si ni la abreviatura cabe.
const mesesAbreviados = ref(new Set())
const rejillaMesesRef = ref(null)
let observadorRejillaMeses = null
let contextoMedidor = null

/** Ancho en píxeles que ocuparía `texto` con `fuente`, sin tocar el DOM. */
function medirAnchoTexto(texto, fuente) {
  if (!contextoMedidor) {
    const lienzo = document.createElement('canvas')
    contextoMedidor = lienzo.getContext('2d')
  }
  if (!contextoMedidor) return 0
  contextoMedidor.font = fuente
  return contextoMedidor.measureText(texto).width
}

function recalcularMesesAbreviados() {
  const rejilla = rejillaMesesRef.value
  if (!rejilla) return

  // Todas las celdas miden lo mismo (grid de 3 columnas), así que basta la primera.
  const celda = rejilla.querySelector('[data-mes-celda]')
  const etiqueta = celda?.querySelector('[data-mes-etiqueta]')
  if (!celda || !etiqueta) return

  // El ancho se toma de la CELDA, no del párrafo. El párrafo vive en un flex con
  // `items-start`, así que se encoge al tamaño de su texto: en un mes corto como
  // «Mayo» mediría bastante menos que el hueco real y se acabaría abreviando todo.
  // La celda, en cambio, siempre ocupa su columna completa.
  const estiloCelda = getComputedStyle(celda)
  const estilo = getComputedStyle(etiqueta)
  const emoji = etiqueta.querySelector('[data-mes-emoji]')
  const hueco =
    celda.clientWidth -
    (parseFloat(estiloCelda.paddingLeft) || 0) -
    (parseFloat(estiloCelda.paddingRight) || 0) -
    (parseFloat(estilo.paddingRight) || 0) -
    (emoji ? emoji.getBoundingClientRect().width : 0) -
    (parseFloat(estilo.columnGap) || 0)

  // Durante la animación de apertura el ancho aún es 0: no decidir con eso.
  if (hueco <= 0) return

  // Se mide contra el nombre COMPLETO siempre, nunca contra lo que hay pintado.
  // Comparar con el texto ya abreviado haría que al caber volviese al largo, al
  // no caber se abreviara otra vez, y así en bucle en cada resize.
  const fuente = `${estilo.fontStyle} ${estilo.fontWeight} ${estilo.fontSize} / ${estilo.lineHeight} ${estilo.fontFamily}`
  const abreviar = new Set()
  for (const mes of mesesNatillera.value) {
    if (medirAnchoTexto(mes.label, fuente) > hueco) abreviar.add(mes.value)
  }
  mesesAbreviados.value = abreviar
}

function etiquetaMesSelector(mes) {
  return mesesAbreviados.value.has(mes.value) ? mes.corto : mes.label
}

function dejarDeObservarRejillaMeses() {
  if (observadorRejillaMeses) {
    observadorRejillaMeses.disconnect()
    observadorRejillaMeses = null
  }
}

// La cuadrícula solo existe mientras la modal está abierta (ModalWrapper la monta
// con v-if), de ahí que el observador se enganche al abrir y se suelte al cerrar.
watch(modalSelectorRapidoMes, async (abierto) => {
  if (!abierto) {
    dejarDeObservarRejillaMeses()
    return
  }
  await nextTick()
  recalcularMesesAbreviados()
  if (typeof ResizeObserver !== 'undefined' && rejillaMesesRef.value) {
    observadorRejillaMeses = new ResizeObserver(() => recalcularMesesAbreviados())
    observadorRejillaMeses.observe(rejillaMesesRef.value)
  }
  // Mulish llega por red: hasta que carga se mide con la tipografía de reserva,
  // que tiene otro ancho. Al resolverse se repite la medida con la definitiva.
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      if (modalSelectorRapidoMes.value) recalcularMesesAbreviados()
    }).catch(() => { /* sin soporte: sirve la medida con la fuente de reserva */ })
  }
})

// Si la natillera cambia de período, la lista de meses cambia y hay que remedir.
watch(mesesNatillera, () => {
  if (modalSelectorRapidoMes.value) recalcularMesesAbreviados()
})

// Label del mes seleccionado
const mesSeleccionadoLabel = computed(() => {
  return todosMeses.find(m => m.value === mesSeleccionado.value)?.label || ''
})

// Año correcto para el mes seleccionado basado en el período de la natillera
const anioMesSeleccionado = computed(() => {
  if (!mesSeleccionado.value) return anioNatillera.value
  const anioCalculado = calcularAnioMes(
    mesSeleccionado.value,
    mesInicio.value,
    mesFin.value,
    anioNatillera.value
  )
  // Debug: verificar cálculo del año
  console.log('📅 Cálculo de año:', {
    mes: mesSeleccionado.value,
    mesInicio: mesInicio.value,
    mesFin: mesFin.value,
    anioBase: anioNatillera.value,
    anioCalculado: anioCalculado
  })
  return anioCalculado
})

// Cuotas del mes actual (sin filtro de estado)
const cuotasMesActual = computed(() => {
  if (!mesSeleccionado.value) return cuotasStore.cuotas
  // Calcular el año correcto para este mes basándose en el período de la natillera
  const anioCorrecto = calcularAnioMes(
    mesSeleccionado.value,
    mesInicio.value,
    mesFin.value,
    anioNatillera.value
  )
  return cuotasStore.getCuotasPorMes(mesSeleccionado.value, anioCorrecto)
})

// IDs de socios inactivos que no tienen pago completo en el mes actual (no deben mostrarse en la vista de cuotas)
const sociosInactivosSinPagoCompletoIds = computed(() => {
  const cuotas = cuotasMesActual.value
  const porSocio = {}
  cuotas.forEach(c => {
    const sid = c.socio_natillera_id
    if (!porSocio[sid]) porSocio[sid] = []
    porSocio[sid].push(c)
  })
  const ocultar = new Set()
  Object.entries(porSocio).forEach(([socioNatilleraId, cuotasSocio]) => {
    const primera = cuotasSocio[0]
    if (primera?.socio_natillera?.estado !== 'inactivo') return
    const todasPagadas = cuotasSocio.every(c => (c.valor_pagado || 0) >= (c.valor_cuota || 0))
    if (!todasPagadas) ocultar.add(socioNatilleraId)
  })
  return ocultar
})

// Cuotas filtradas por estado, periodicidad y búsqueda (para mostrar en la lista)
const cuotasFiltradas = computed(() => {
  let filtradas = cuotasMesActual.value
    .filter(c => !sociosInactivosSinPagoCompletoIds.value.has(c.socio_natillera_id))
    .map(cuota => {
    // Calcular el estado real de cada cuota según las reglas
    const estadoReal = calcularEstadoRealCuota(cuota, diasGracia.value)
    return { ...cuota, estadoReal }
  })

  // Filtro por estado (usando estadoReal)
  if (filtroEstado.value !== 'todos') {
    if (filtroEstado.value === 'pendiente') {
      // Solo mostrar cuotas con estado 'pendiente', excluir 'programada'
      filtradas = filtradas.filter(c => c.estadoReal === 'pendiente')
    } else {
      filtradas = filtradas.filter(c => c.estadoReal === filtroEstado.value)
    }
  }

  // Filtro por periodicidad
  if (filtroPeriodicidad.value === 'mensual') {
    filtradas = filtradas.filter(c => !c.quincena)
  } else if (filtroPeriodicidad.value === 'quincenal') {
    filtradas = filtradas.filter(c => c.quincena)
  }

  // Filtro por tipo de pago
  if (filtroTipoPago.value !== 'todos') {
    filtradas = filtradas.filter(c => {
      const tipoPago = c.tipo_pago || 'efectivo'
      return tipoPago === filtroTipoPago.value
    })
  }

  // Filtro por búsqueda
  if (busquedaCuotas.value.trim()) {
    const busqueda = normalizeText(busquedaCuotas.value)
    filtradas = filtradas.filter(c => {
      const nombreSocio = normalizeText(c.socio_natillera?.socio?.nombre)
      const descripcion = normalizeText(c.descripcion)
      const documento = normalizeText(c.socio_natillera?.socio?.documento)
      const telefono = normalizeText(c.socio_natillera?.socio?.telefono)

      return nombreSocio.includes(busqueda) ||
             descripcion.includes(busqueda) ||
             documento.includes(busqueda) ||
             telefono.includes(busqueda)
    })
  }

  // Ordenar primero por estado (prioridad) y luego alfabéticamente
  filtradas.sort((a, b) => {
    // Definir prioridad de estados (menor número = mayor prioridad)
    const prioridadEstado = {
      'mora': 1,
      'pendiente': 2,
      'programada': 3,
      'pagada': 4
    }
    
    const prioridadA = prioridadEstado[a.estadoReal] || 5
    const prioridadB = prioridadEstado[b.estadoReal] || 5
    
    // Primero ordenar por estado (prioridad)
    if (prioridadA !== prioridadB) {
      return prioridadA - prioridadB
    }
    
    // Si tienen el mismo estado, ordenar alfabéticamente por nombre del socio
    const nombreA = (a.socio_natillera?.socio?.nombre || '').toLowerCase()
    const nombreB = (b.socio_natillera?.socio?.nombre || '').toLowerCase()
    return nombreA.localeCompare(nombreB, 'es', { sensitivity: 'base' })
  })

  return filtradas
})

/*
 * Cuotas que cuentan para «Registrar pago»: las del mes que se ve y las de meses
 * anteriores. Antes solo las del mes, y un socio con un pago parcial (o en mora) de un
 * mes anterior y el mes actual al día no salía en la lista: no había cómo cobrarle el
 * resto. Las de meses posteriores no cuentan, o saldrían todos los socios.
 */
const cuotasHastaMesVista = computed(() => {
  if (!mesSeleccionado.value) return cuotasStore.cuotas
  const anio = calcularAnioMes(mesSeleccionado.value, mesInicio.value, mesFin.value, anioNatillera.value)
  const tope = anio * 12 + mesSeleccionado.value
  return cuotasStore.cuotas.filter((c) => {
    const a = Number(c.anio)
    const m = Number(c.mes)
    if (!a || !m) return true
    return a * 12 + m <= tope
  })
})

// Socios únicos con al menos una cuota hasta el mes que se ve (misma exclusión que la lista principal)
const sociosParaRegistrarPago = computed(() => {
  const seen = new Map()
  for (const c of cuotasHastaMesVista.value) {
    const sid = c.socio_natillera_id
    if (!sid || sociosInactivosSinPagoCompletoIds.value.has(sid)) continue
    if (!seen.has(sid)) {
      seen.set(sid, {
        socio_natillera_id: sid,
        socio_natillera: c.socio_natillera
      })
    }
  }
  return Array.from(seen.values()).sort((a, b) => {
    const na = (a.socio_natillera?.socio?.nombre || '').toLowerCase()
    const nb = (b.socio_natillera?.socio?.nombre || '').toLowerCase()
    return na.localeCompare(nb, 'es', { sensitivity: 'base' })
  })
})

const sociosRegistrarPagoTrasFiltroEstado = computed(() => {
  if (!soloPendientesOMoraRegistrarPago.value) return sociosParaRegistrarPago.value
  return sociosParaRegistrarPago.value.filter((item) =>
    socioTieneCuotaPendienteOMoraRegistrarPago(item.socio_natillera_id)
  )
})

const sociosFiltradosRegistrarPago = computed(() => {
  const q = normalizeText(busquedaRegistrarPagoSocio.value)
  const base = sociosRegistrarPagoTrasFiltroEstado.value
  if (!q) return base
  return base.filter((item) => {
    const n = normalizeText(item.socio_natillera?.socio?.nombre)
    const doc = normalizeText(item.socio_natillera?.socio?.documento)
    const tel = normalizeText(item.socio_natillera?.socio?.telefono)
    return n.includes(q) || doc.includes(q) || tel.includes(q)
  })
})

const socioNatilleraRegistrarPago = computed(() => {
  const id = socioNatilleraIdRegistrarPago.value
  if (!id) return null
  const found = sociosParaRegistrarPago.value.find((s) => s.socio_natillera_id === id)
  return found?.socio_natillera || null
})

const cuotasRegistrarPagoDelSocio = computed(() => {
  const id = socioNatilleraIdRegistrarPago.value
  if (!id) return []
  const list = cuotasMesActual.value
    .filter(
      (c) =>
        c.socio_natillera_id === id &&
        !sociosInactivosSinPagoCompletoIds.value.has(c.socio_natillera_id)
    )
    .map((c) => ({
      ...c,
      estadoReal: calcularEstadoRealCuota(c, diasGracia.value)
    }))
  list.sort((a, b) => {
    const aq = a.quincena === 1 || a.quincena === 2
    const bq = b.quincena === 1 || b.quincena === 2
    if (aq && bq) return a.quincena - b.quincena
    if (aq && !bq) return -1
    if (!aq && bq) return 1
    return 0
  })
  return list
})

// Cuotas agrupadas por socio
const cuotasAgrupadasPorSocio = computed(() => {
  const grupos = {}
  
  cuotasFiltradas.value.forEach(cuota => {
    const socioId = cuota.socio_natillera?.id || 'sin-socio'
    const socio = cuota.socio_natillera?.socio
    const socioNatilleraId = cuota.socio_natillera_id
    
    if (!grupos[socioId]) {
      grupos[socioId] = {
        socioId,
        socioNatilleraId, // Guardar para buscar actividades pendientes
        socio: {
          nombre: socio?.nombre || 'Socio',
          avatar_seed: socio?.avatar_seed,
          avatar_style: socio?.avatar_style,
          telefono: socio?.telefono || '',
          periodicidad: cuota.socio_natillera?.periodicidad
        },
        cuotas: [],
        total: 0,
        pagado: 0,
        pendiente: 0,
        actividadesPendientes: 0, // Total de actividades pendientes
        cuotasPrestamosPendientes: 0, // Total de cuotas de préstamos pendientes
        cuotasPrestamosAbonado: 0, // Abonos a plan de préstamos en el periodo de cada cuota
        totalAPagar: 0 // Total a pagar (pendiente + actividades pendientes + cuotas préstamos)
      }
    }
    
    grupos[socioId].cuotas.push(cuota)
    grupos[socioId].total += cuota.valor_cuota || 0
    grupos[socioId].pagado += getTotalPagadoConActividadesSocio(cuota) || 0
    
    // Pendiente del periodo: TODAS las cuotas del mes, incluidas las programadas. Es lo que el
    // socio debe pagar en el periodo, y es el número que se contrasta con el desglose de la modal.
    // Excluir las programadas dejaba el total corto (mostraba la rifa de la 2ª quincena pero no
    // su cuota). getTotalAPagar ya incluye la sanción y descuenta lo pagado.
    grupos[socioId].pendiente += Math.max(0, getTotalAPagar(cuota))
  })
  
  // Agregar actividades pendientes, cuotas de préstamos pendientes y calcular total a pagar
  Object.values(grupos).forEach(grupo => {
    grupo.actividadesPendientes = grupo.cuotas.reduce((sum, cuota) => {
      return sum + (getActividadesPendientesSocio(cuota) || 0)
    }, 0)
    grupo.cuotasPrestamosPendientes = grupo.cuotas.reduce((sum, cuota) => {
      return sum + (getTotalCuotasPrestamosPendientesSocioSync(cuota) || 0)
    }, 0)
    grupo.cuotasPrestamosAbonado = grupo.cuotas.reduce((sum, cuota) => {
      return sum + (getTotalAbonadoPrestamosCuotaSocioSync(cuota) || 0)
    }, 0)
    grupo.totalAPagar = grupo.pendiente + grupo.actividadesPendientes + grupo.cuotasPrestamosPendientes
    // Estado, monto total y progreso del socio para la fila de la lista
    grupo.estado = getEstadoGrupoSocio(grupo)
    grupo.montoTotal = grupo.pagado + grupo.totalAPagar
    grupo.progreso = grupo.montoTotal > 0
      ? Math.min(100, Math.round((grupo.pagado / grupo.montoTotal) * 100))
      : 0
  })
  
  // Ordenar las cuotas dentro de cada grupo: quincena 1 antes que quincena 2
  Object.values(grupos).forEach(grupo => {
    grupo.cuotas.sort((a, b) => {
      // Si ambas tienen quincena (1 o 2), ordenar por quincena (1 antes que 2)
      const aTieneQuincena = a.quincena === 1 || a.quincena === 2
      const bTieneQuincena = b.quincena === 1 || b.quincena === 2
      if (aTieneQuincena && bTieneQuincena) {
        return a.quincena - b.quincena
      }
      // Si solo una tiene quincena, la que tiene quincena va primero
      if (aTieneQuincena && !bTieneQuincena) return -1
      if (!aTieneQuincena && bTieneQuincena) return 1
      // Si ninguna tiene quincena (ambas son mensuales), mantener el orden original
      return 0
    })
    // Después de ordenar: los bloques de la tarjeta van 1ª quincena y luego 2ª
    grupo.periodos = grupo.cuotas.map(armarPeriodoTarjeta)
  })

  // Convertir a array y ordenar por nombre del socio (socios inactivos sin pago completo ya excluidos en cuotasFiltradas)
  return Object.values(grupos).sort((a, b) => {
    const nombreA = (a.socio?.nombre || '').toLowerCase()
    const nombreB = (b.socio?.nombre || '').toLowerCase()
    return nombreA.localeCompare(nombreB, 'es', { sensitivity: 'base' })
  })
})

// Datos del socio seleccionado para la modal de cuotas (computed para reflejar pagos en vivo).
// Definido después de cuotasAgrupadasPorSocio para evitar el TDZ al evaluarse en el watch.
const socioCuotasSel = computed(() =>
  cuotasAgrupadasPorSocio.value.find(g => g.socioId === socioCuotasSelId.value) || null
)
watch(socioCuotasSel, () => {
  if (modalCuotasSocio.value) nextTick(() => programarNatiscrollModalCuotasSocio())
})

// ---- Foco en la búsqueda sin abrir el teclado en móvil (patrón de Socios) ----
// El foco programático (entrar a Cuotas o cambiar de mes) usa inputmode="none" para NO abrir
// el teclado virtual; el primer toque/tecla real del usuario lo restaura a "text".
const inputModeBusqueda = ref('text')
const tecladoSoftBusquedaRehabilitado = ref(false)
const enfocoBusquedaInicialHecho = ref(false)

function esDispositivoMovilBusqueda() {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false
  // detectIosPlatform cubre el iPad que se anuncia como MacIntel; el regex suelto no.
  return detectIosPlatform() || /Android/i.test(navigator.userAgent || '') ||
         (window.innerWidth <= 768 && 'ontouchstart' in window)
}
function habilitarTecladoSoftBusqueda() {
  if (tecladoSoftBusquedaRehabilitado.value) return
  tecladoSoftBusquedaRehabilitado.value = true
  inputModeBusqueda.value = 'text'
}
function enfocarInputBusquedaCuotas() {
  // En móvil, el foco programático no debe abrir el teclado; el siguiente toque/tecla real sí.
  if (esDispositivoMovilBusqueda()) {
    tecladoSoftBusquedaRehabilitado.value = false
    inputModeBusqueda.value = 'none'
  }
  nextTick(() => {
    requestAnimationFrame(() => {
      const el = inputBusquedaRef.value
      if (!el || typeof el.focus !== 'function') return
      try { el.focus({ preventScroll: true }) } catch { el.focus() }
    })
  })
}
// Foco inicial al entrar a Cuotas / cargar el mes (una vez por visita)
watch(
  [inicializando, () => cuotasMesActual.value.length],
  ([cargando, cantidad]) => {
    if (cargando || enfocoBusquedaInicialHecho.value) return
    if (cantidad === 0) return
    enfocoBusquedaInicialHecho.value = true
    enfocarInputBusquedaCuotas()
  },
  { flush: 'post' }
)

// Totales para la vista Excel
const totalesExcel = computed(() => {
  const totalValorCuota = cuotasFiltradas.value.reduce((sum, c) => sum + (c.valor_cuota || 0), 0)
  const totalValorPagado = cuotasFiltradas.value.reduce((sum, c) => sum + (c.valor_pagado || 0), 0)
  const totalPendiente = cuotasFiltradas.value.reduce((sum, c) => {
    // Excluir cuotas programadas del cálculo del pendiente
    const estadoReal = c.estadoReal || c.estado
    if (estadoReal === 'programada') {
      return sum
    }
    const pendiente = (c.valor_cuota || 0) - (c.valor_pagado || 0)
    return sum + (pendiente > 0 ? pendiente : 0)
  }, 0)
  
  return {
    totalValorCuota,
    totalValorPagado,
    totalPendiente
  }
})

// Totales para la vista Lista compacta (columnas Cuota, Sanción, Actividad, Préstamo, Total)
const totalesLista = computed(() => {
  return cuotasFiltradas.value.reduce(
    (acc, c) => {
      const cuota = (c.valor_pagado || 0)
      const sancion = (c.valor_pagado_sancion || 0)
      const actividad = getActividadesInfoSocio(c).pagadas || 0
      const prestamo = getTotalCuotasPrestamosPagadasSocioSync(c) || 0
      const total = cuota + sancion + actividad + prestamo
      return {
        totalCuota: acc.totalCuota + cuota,
        totalSancion: acc.totalSancion + sancion,
        totalActividad: acc.totalActividad + actividad,
        totalPrestamo: acc.totalPrestamo + prestamo,
        totalTotal: acc.totalTotal + total
      }
    },
    { totalCuota: 0, totalSancion: 0, totalActividad: 0, totalPrestamo: 0, totalTotal: 0 }
  )
})

// Descripción corta para vista lista: "1era Diciembre", "2da Enero", "Diciembre"
function getDescripcionLista(cuota) {
  if (cuota.descripcion && !cuota.descripcion.includes('Ajuste')) return cuota.descripcion
  const mesLabel = getMesLabel(cuota.mes)
  if (cuota.quincena === 1) return `1era ${mesLabel}`
  if (cuota.quincena === 2) return `2da ${mesLabel}`
  return mesLabel
}

// Resumen del mes actual (usando estados reales calculados)
const resumenMesActual = computed(() => {
  let cuotas
  if (mesSeleccionado.value) {
    // Calcular el año correcto para este mes basándose en el período de la natillera
    const anioCorrecto = calcularAnioMes(
      mesSeleccionado.value,
      mesInicio.value,
      mesFin.value,
      anioNatillera.value
    )
    cuotas = cuotasStore.getCuotasPorMes(mesSeleccionado.value, anioCorrecto)
  } else {
    cuotas = cuotasStore.cuotas
  }
  
  // Calcular estados reales y contar por estado
  const cuotasConEstadoReal = cuotas.map(c => ({
    ...c,
    estadoReal: calcularEstadoRealCuota(c, diasGracia.value)
  }))
  
  // Calcular totales financieros
  const totalValor = cuotasConEstadoReal.reduce((sum, c) => sum + (c.valor_cuota || 0), 0)
  const totalPagado = cuotasConEstadoReal.reduce((sum, c) => sum + (c.valor_pagado || 0), 0)
  const porcentajeRecaudado = totalValor > 0 ? (totalPagado / totalValor) * 100 : 0
  
  // Calcular total recaudado (suma de todos los pagos, completos y parciales)
  // Incluir valor_pagado_sancion y actividades pagadas
  const totalRecaudado = cuotasConEstadoReal.reduce((sum, c) => {
    const valorCuota = c.valor_pagado || 0
    const valorSancion = c.valor_pagado_sancion || 0
    const actividadesPagadas = getActividadesInfoSocio(c).pagadas || 0
    const cuotasPrestamosPagadas = getTotalCuotasPrestamosPagadasSocioSync(c) || 0
    return sum + valorCuota + valorSancion + actividadesPagadas + cuotasPrestamosPagadas
  }, 0)
  
  return {
    pagadas: cuotasConEstadoReal.filter(c => c.estadoReal === 'pagada').length,
    // Mora tiene prioridad: una parcial ya vencida cuenta como mora, no como parcial (no son excluyentes, pero mora manda).
    parciales: cuotasConEstadoReal.filter(c => c.estadoReal !== 'pagada' && c.estadoReal !== 'mora' && tienePagoParcialCuota(c)).length,
    pendientes: cuotasConEstadoReal.filter(c => c.estadoReal === 'pendiente' && !tienePagoParcialCuota(c)).length,
    enMora: cuotasConEstadoReal.filter(c => c.estadoReal === 'mora').length,
    programadas: cuotasConEstadoReal.filter(c => c.estadoReal === 'programada').length,
    total: cuotasConEstadoReal.length,
    porcentajeRecaudado: isNaN(porcentajeRecaudado) ? 0 : porcentajeRecaudado,
    totalRecaudado: totalRecaudado
  }
})

// Computed para calcular estadísticas de recaudación por tipo de pago del mes actual
const estadisticasRecaudacion = computed(() => {
  let cuotas
  if (mesSeleccionado.value) {
    const anioCorrecto = calcularAnioMes(
      mesSeleccionado.value,
      mesInicio.value,
      mesFin.value,
      anioNatillera.value
    )
    cuotas = cuotasStore.getCuotasPorMes(mesSeleccionado.value, anioCorrecto)
  } else {
    cuotas = cuotasStore.cuotas
  }
  
  // Calcular total recaudado por tipo de pago
  // Incluir valor_pagado, valor_pagado_sancion, actividades pagadas y cuotas de préstamos pagadas
  const totalRecaudadoEfectivo = cuotas
    .filter(c => (c.tipo_pago || 'efectivo') === 'efectivo')
    .reduce((sum, c) => {
      const valorCuota = c.valor_pagado || 0
      const valorSancion = c.valor_pagado_sancion || 0
      const actividadesPagadas = getActividadesInfoSocio(c).pagadas || 0
      const cuotasPrestamosPagadas = getTotalCuotasPrestamosPagadasSocioSync(c) || 0
      return sum + valorCuota + valorSancion + actividadesPagadas + cuotasPrestamosPagadas
    }, 0)
  
  const totalRecaudadoTransferencia = cuotas
    .filter(c => c.tipo_pago === 'transferencia')
    .reduce((sum, c) => {
      const valorCuota = c.valor_pagado || 0
      const valorSancion = c.valor_pagado_sancion || 0
      const actividadesPagadas = getActividadesInfoSocio(c).pagadas || 0
      const cuotasPrestamosPagadas = getTotalCuotasPrestamosPagadasSocioSync(c) || 0
      return sum + valorCuota + valorSancion + actividadesPagadas + cuotasPrestamosPagadas
    }, 0)
  
  const totalAportado = cuotas.reduce((sum, c) => sum + (c.valor_cuota || 0), 0)
  
  return {
    totalRecaudadoEfectivo,
    totalRecaudadoTransferencia,
    totalAportado
  }
})

// Función para obtener resumen de un mes específico (para los badges de los tabs)
function getResumenMes(mes) {
  // Calcular el año correcto para este mes basándose en el período de la natillera
  const anioCorrecto = calcularAnioMes(
    mes,
    mesInicio.value,
    mesFin.value,
    anioNatillera.value
  )
  return cuotasStore.getResumenPorMes(mes, anioCorrecto)
}

// Emoji representativo de cada mes
function getMesEmoji(mes) {
  const emojis = {
    1: '❄️',   // Enero - invierno/nuevo año
    2: '💝',   // Febrero - amor
    3: '🌸',   // Marzo - primavera
    4: '🌧️',   // Abril - lluvias
    5: '🌺',   // Mayo - flores
    6: '☀️',   // Junio - sol
    7: '🏖️',   // Julio - vacaciones
    8: '🌴',   // Agosto - verano
    9: '🍂',   // Septiembre - otoño
    10: '🎃',  // Octubre - halloween
    11: '🦃',  // Noviembre - acción de gracias
    12: '🎄'   // Diciembre - navidad
  }
  return emojis[mes] || '📅'
}

// Nombre del mes
function scrollToTop() {
  const main = document.querySelector('main')
  if (main && main.scrollTop > 0) {
    main.scrollTo({ top: 0, behavior: 'smooth' })
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

// Mostrar botón flotante "Volver arriba" cuando el usuario ha hecho scroll hacia abajo
let scrollContainerMain = null
const UMBRAL_SCROLL_PX = 120

function handleScrollArriba() {
  if (!scrollContainerMain) scrollContainerMain = document.querySelector('main')
  let scrollTop = 0
  let scrollHeight = 0
  let clientHeight = 0
  if (scrollContainerMain) {
    scrollTop = scrollContainerMain.scrollTop
    scrollHeight = scrollContainerMain.scrollHeight
    clientHeight = scrollContainerMain.clientHeight
  } else {
    scrollTop = window.scrollY || document.documentElement.scrollTop
    scrollHeight = document.documentElement.scrollHeight
    clientHeight = window.innerHeight
  }
  const hayScroll = scrollHeight > clientHeight + 50
  const haBajado = scrollTop > UMBRAL_SCROLL_PX
  mostrarBotonArriba.value = hayScroll && haBajado
}

function getMesLabel(mes) {
  const meses = {
    1: 'Enero',
    2: 'Febrero',
    3: 'Marzo',
    4: 'Abril',
    5: 'Mayo',
    6: 'Junio',
    7: 'Julio',
    8: 'Agosto',
    9: 'Septiembre',
    10: 'Octubre',
    11: 'Noviembre',
    12: 'Diciembre'
  }
  return meses[mes] || 'Mes'
}

/**
 * Obtiene el período limpio para el comprobante (sin texto de ajustes).
 * Mensual: "Enero 2025"
 * Quincenal: "Enero 2025 - 1ra Quincena" o "Enero 2025 - 2da Quincena"
 */
function obtenerPeriodoComprobante(cuota) {
  if (!cuota) return 'N/A'
  const mes = cuota.mes
  const anio = cuota.anio
  const quincena = cuota.quincena
  const mesLabel = getMesLabel(mes)
  if (!mes || !anio) return 'N/A'
  if (quincena === 1 || quincena === 2) {
    return `${mesLabel} ${anio} - ${quincena === 1 ? '1ra' : '2da'} Quincena`
  }
  return `${mesLabel} ${anio}`
}

const formCuotas = reactive({
  fecha_quincena1: '',
  fecha_quincena2: '',
  mes: 1,
  tipoGeneracion: 'todos', // 'todos' o 'unSocio'
  socioSeleccionado: null
})

// Conteo de socios por periodicidad
const conteoSociosMensuales = ref(0)
const conteoSociosQuincenales = ref(0)

// Lista de socios activos para el selector
const sociosActivos = ref([])
const busquedaSocioCuotas = ref('')

// Socios filtrados para el selector
const sociosFiltradosCuotas = computed(() => {
  if (!busquedaSocioCuotas.value.trim()) {
    return sociosActivos.value
  }
  const busqueda = normalizeText(busquedaSocioCuotas.value)
  return sociosActivos.value.filter(socio =>
    normalizeText(socio.socio?.nombre).includes(busqueda)
  )
})

// Determinar si el socio seleccionado es mensual
const socioSeleccionadoEsMensual = computed(() => {
  if (formCuotas.tipoGeneracion !== 'unSocio' || !formCuotas.socioSeleccionado) {
    return false
  }
  const socio = sociosActivos.value.find(s => s.id === formCuotas.socioSeleccionado)
  return socio?.periodicidad === 'mensual'
})

/** Hoy en YYYY-MM-DD; tope del selector de fecha de pago. Se refresca al abrir el modal
 *  para que una sesión abierta más de un día no quede con el tope del día anterior. */
const hoyISO = ref(getCurrentDateISO())

const formPago = reactive({
  valor: 0,
  tipo_pago: 'efectivo', // efectivo | transferencia
  /** Solo transferencia: suma 4×1000 sobre el valor neto del campo (opcional). */
  aplicaImpuesto4x1000: false,
  /** Fecha real en que se recibió el dinero (YYYY-MM-DD). Es la referencia del cobro: la mora y la sanción se miden hasta ese día. */
  fecha_pago: getCurrentDateISO(),
})

/**
 * Sanción de la cuota seleccionada MEDIDA HASTA LA FECHA elegida en el modal de pago.
 *
 * Delega en el store, que aplica el mismo modelo que el cálculo oficial: la BASE es un snapshot
 * (valor_multa_base, asignado una vez por mora_orden y que no se recalcula) y solo los INTERESES
 * dependen de los días. Recalcular la base aquí era lo que producía cifras infladas.
 */
const sancionSegunFechaPago = computed(() => {
  const cuota = cuotaSeleccionada.value
  if (!cuota || !sancionesActivas.value || cuota.no_calcular_multa) return 0

  const fecha = formPago.fecha_pago
  if (!fecha) return getSancionCuota(cuota)

  const configSanciones = natilleraConfigCache?.reglas_multas?.sanciones || null
  if (!configSanciones?.activa) return 0

  return cuotasStore.sancionPendienteAFecha(cuota, {
    config: configSanciones,
    fecha,
    diasGracia: diasGracia.value,
    periodicidad: natilleraConfigCache?.periodicidad
  })
})

/*
 * Pago por encima de lo que se debe. La cuota es el mínimo: lo que sobra se abona a las
 * cuotas siguientes del socio o entra a su ahorro adicional. Hay que elegir uno de los dos.
 */
const destinoExcedente = ref(null) // null | 'siguientes' | 'ahorro'

/**
 * Lo que se debe en este pago, sin 4×1000: el mismo total que reparte la confirmación (sanción
 * a la fecha del pago + actividades + préstamos marcados + lo que falta de la cuota). No usa
 * getTotalAPagar porque ese depende de que la modal de pago esté visible, y la pila de modales
 * la oculta mientras se elige el destino o se confirma.
 */
const obligacionPago = computed(() => {
  const cuota = cuotaSeleccionada.value
  if (!cuota) return 0
  return Math.max(0, sancionSegunFechaPago.value + getTotalActividadesSeleccionadas() +
    getTotalCuotasPrestamosSeleccionadas() + (cuota.valor_cuota || 0) - (cuota.valor_pagado || 0))
})

const excedentePagoModal = computed(() =>
  cuotaSeleccionada.value ? excedenteDePago(formPago.valor, obligacionPago.value) : 0
)

// Una línea para el botón: el periodo, o el primero «y N más» si alcanza para varias
const resumenAbonoExcedente = computed(() => {
  if (!excedenteCabeEnSiguientes.value) return 'No hay cuotas siguientes suficientes'
  const abonos = repartoExcedente.value.abonos
  const primero = obtenerPeriodoComprobante(abonos[0].cuota)
  return abonos.length > 1 ? `${primero} y ${abonos.length - 1} más` : primero
})

// Desde dónde se abrió la pregunta: al salir del campo se vuelve al pago; al continuar, se sigue
let origenExcedente = 'campo'

function preguntarExcedente(origen) {
  origenExcedente = origen
  modalExcedente.value = true
}

function elegirDestinoExcedente(destino) {
  if (destino === 'siguientes' && !excedenteCabeEnSiguientes.value) return
  destinoExcedente.value = destino
  if (origenExcedente === 'continuar') mostrarConfirmacionPago({ desdeExcedente: true })
  else requestCloseTopModal()
}

// La elección es para este excedente: si cambia el valor (o la fecha, que cambia la sanción), se pregunta de nuevo
watch(excedentePagoModal, (nuevo, anterior) => {
  if (nuevo !== anterior) destinoExcedente.value = null
})

/*
 * Al salir del campo con un valor mayor a lo debido. Con un momento de espera: si se salió
 * tocando la X o «Continuar», ese toque llega después del blur, y la pregunta no debe
 * taparlo (la X cierra el pago; «Continuar» ya abre la pregunta por su cuenta).
 */
function alSalirDelValorPago() {
  setTimeout(() => {
    if (!modalPago.value || modalExcedente.value || modalConfirmarPago.value) return
    if (excedentePagoModal.value <= 0 || destinoExcedente.value) return
    preguntarExcedente('campo')
  }, 250)
}

/**
 * Sanción de cualquier cuota medida a la fecha del pago, con el mismo cálculo que la cuota que
 * se cobra. Se le pasa al store al abonar, para que cobre lo mismo que se mostró.
 */
function sancionAFechaDePago(cuota) {
  if (!cuota || !sancionesActivas.value || cuota.no_calcular_multa) return 0
  const configSanciones = natilleraConfigCache?.reglas_multas?.sanciones || null
  if (!configSanciones?.activa) return 0
  if (!formPago.fecha_pago) return getSancionCuota(cuota)
  return cuotasStore.sancionPendienteAFecha(cuota, {
    config: configSanciones,
    fecha: formPago.fecha_pago,
    diasGracia: diasGracia.value,
    periodicidad: natilleraConfigCache?.periodicidad
  })
}

// Las cuotas siguientes del socio con lo que les falta (ahorro + sanción), en orden
const cuotasParaExcedente = computed(() => {
  if (excedentePagoModal.value <= 0) return []
  return cuotasSiguientes(cuotaSeleccionada.value, cuotasStore.cuotas).map(c => {
    const sancion = Math.round(sancionAFechaDePago(c))
    const ahorro = Math.max(0, (Number(c.valor_cuota) || 0) - (Number(c.valor_pagado) || 0))
    return { ...c, sancion, pendiente: ahorro + sancion }
  })
})

const repartoExcedente = computed(() => repartirEnCuotasSiguientes(excedentePagoModal.value, cuotasParaExcedente.value))
const excedenteCabeEnSiguientes = computed(() => repartoExcedente.value.abonos.length > 0 && repartoExcedente.value.sobrante === 0)
const totalPendienteSiguientes = computed(() => cuotasParaExcedente.value.reduce((s, c) => s + c.pendiente, 0))

/**
 * Cómo se registra un pago con excedente: qué va a cada parte y el 4×1000 de cada una. Lo usan
 * la confirmación y el registro, para que se registre exactamente lo que se mostró.
 * Sin excedente devuelve lo mismo que antes: una sola parte con el 4×1000 de lo aplicado.
 */
function planExcedentePago(valorAConceptos) {
  const excedente = excedentePagoModal.value
  const destino = excedente > 0 ? destinoExcedente.value : null
  const abonos = destino === 'siguientes' ? repartoExcedente.value.abonos : []
  const ahorroAdicional = destino === 'ahorro' ? excedente : 0
  const partes = [valorAConceptos + ahorroAdicional, ...abonos.map(a => a.valor)]
  // El 4×1000 solo se cobra si se marca: lo que pasa de lo debido ya no puede tomarse por impuesto
  const aplicaGmf = (formPago.tipo_pago || 'efectivo') === 'transferencia' && formPago.aplicaImpuesto4x1000
  const impuestos = aplicaGmf ? repartirImpuesto(partes, calcularImpuesto4x1000) : partes.map(() => 0)
  const impuestoTotal = impuestos.reduce((s, v) => s + v, 0)
  const neto = valorAConceptos + ahorroAdicional + abonos.reduce((s, a) => s + a.valor, 0)
  return {
    excedente,
    destino,
    ahorroAdicional,
    abonos,
    impuestoPrincipal: impuestos[0],
    impuestosAbonos: impuestos.slice(1),
    impuestoTotal,
    consignado: neto + impuestoTotal
  }
}

/** Antes de confirmar: con excedente hay que haber elegido, y el abono tiene que caber. */
function excedenteListoParaRegistrar() {
  const excedente = excedentePagoModal.value
  if (excedente <= 0) return true
  if (!destinoExcedente.value) {
    notificationStore.warning(`Elige qué hacer con los $${formatMoney(excedente)} que pasan de lo que debe.`, 'Pago mayor a lo debido')
    return false
  }
  if (destinoExcedente.value === 'siguientes' && !excedenteCabeEnSiguientes.value) {
    notificationStore.warning(`Las cuotas siguientes no alcanzan para abonar $${formatMoney(excedente)}. Elige «Ahorrar más» o baja el valor.`, 'Pago mayor a lo debido')
    return false
  }
  return true
}

/** ¿La fecha elegida cambia la sanción respecto de la que se ve hoy? */
const sancionCambiaPorFecha = computed(() => {
  const cuota = cuotaSeleccionada.value
  if (!cuota || !sancionesActivas.value) return false
  return Math.round(sancionSegunFechaPago.value) !== Math.round(getSancionCuota(cuota))
})

function cerrarModalPago() {
  modalPago.value = false
  formPago.valor = 0
  formPago.tipo_pago = 'efectivo'
  formPago.aplicaImpuesto4x1000 = false
  formPago.fecha_pago = getCurrentDateISO()
  destinoExcedente.value = null
  mostrandoAnimacionPago.value = false
  if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
}

const formEditarCuota = reactive({
  valor: 0,
  tipo_pago: 'efectivo',
  /** Solo transferencia: suma 4×1000 sobre el valor neto del campo (opcional), igual que en registrar pago. */
  aplicaImpuesto4x1000: false,
  /** YYYY-MM-DD. Se precarga con la fecha real del pago para que editar el valor no la cambie a hoy. */
  fecha_pago: '',
})

function getImpuesto4x1000Editar() {
  if ((formEditarCuota.tipo_pago || 'efectivo') !== 'transferencia') return 0
  if (!formEditarCuota.aplicaImpuesto4x1000) return 0
  const net = Math.max(0, Math.floor(Number(formEditarCuota.valor) || 0))
  return calcularImpuesto4x1000(net)
}

function getTotalACobrarModalEditar() {
  const net = Math.max(0, Math.floor(Number(formEditarCuota.valor) || 0))
  return net + getImpuesto4x1000Editar()
}

async function sincronizarImpuesto4x1000HistorialTrasEditar(cuotaId, nuevoImpuestoTotal) {
  const idStr = typeof cuotaId === 'string' ? cuotaId : String(cuotaId || '')
  if (!idStr) return
  const total = Math.max(0, Math.round(Number(nuevoImpuestoTotal) || 0))
  try {
    const { error: zErr } = await supabase
      .from('historial_pagos_cuota')
      .update({ impuesto_4x1000: 0 })
      .eq('cuota_id', idStr)
    if (zErr && String(zErr.message || '').includes('impuesto_4x1000')) return
    if (zErr) {
      console.warn('historial_pagos_cuota: no se pudo reiniciar GMF al editar:', zErr.message)
      return
    }
    if (total <= 0) return
    const { data: ultimo, error: sErr } = await supabase
      .from('historial_pagos_cuota')
      .select('id')
      .eq('cuota_id', idStr)
      .order('fecha_pago', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (sErr || !ultimo?.id) return
    const { error: uErr } = await supabase
      .from('historial_pagos_cuota')
      .update({ impuesto_4x1000: total })
      .eq('id', ultimo.id)
    if (uErr && String(uErr.message || '').includes('impuesto_4x1000')) return
    if (uErr) console.warn('historial_pagos_cuota: no se pudo asignar GMF al editar:', uErr.message)
  } catch (e) {
    console.warn('sincronizarImpuesto4x1000HistorialTrasEditar:', e?.message || e)
  }
}

// Función para formatear el valor del pago con puntos
function formatearValorPago(value) {
  if (!value && value !== 0) return ''
  const numero = typeof value === 'string' ? value.replace(/\./g, '') : value
  return new Intl.NumberFormat('es-CO').format(numero)
}

/** GMF 4×1000 sobre el monto neto (Colombia). */
function calcularImpuesto4x1000(neto) {
  const n = Math.max(0, Math.floor(Number(neto) || 0))
  if (n === 0) return 0
  return Math.round((n * 4) / 1000)
}

/** Valor guardado en historial_pagos_cuota (numeric/string/null). */
function leerImpuesto4x1000DesdeHistorial(row) {
  if (!row) return 0
  let raw = row.impuesto_4x1000 ?? row.impuesto4x1000
  if ((raw == null || raw === '') && typeof row === 'object') {
    const k = Object.keys(row).find(key => /^impuesto/i.test(key) && /4|1000|gmf/i.test(key))
    if (k) raw = row[k]
  }
  if (raw == null || raw === '') return 0
  const s = typeof raw === 'string' ? raw.trim().replace(/\s/g, '').replace(',', '.') : raw
  const n = typeof s === 'number' ? s : Number(s)
  if (!Number.isFinite(n)) return 0
  return Math.max(0, Math.round(n))
}

function esNombreConceptoGmfComprobante(nombre) {
  const s = String(nombre || '').toLowerCase()
  return (
    s.includes('1000') ||
    s.includes('gmf') ||
    s.includes('4×') ||
    s.includes('4x') ||
    s.includes('cuatro') ||
    s.includes('por mil')
  )
}

/**
 * Abonos que muestra el comprobante cuando la cuota se pagó en varias veces.
 *
 * La fuente preferida es `historial_pagos_cuota` (una fila por transacción, con su fecha y sus
 * conceptos). Pero ese registro es *best-effort*: los pagos antiguos —y cualquiera cuyo insert
 * fallara— no dejaron fila, y entonces el comprobante se quedaba sin sección aunque el socio sí
 * hubiera abonado antes. En ese caso se reconstruye lo que sí se conoce: cuánto llevaba pagado y
 * cuánto entró ahora.
 */
const abonosComprobante = computed(() => {
  const reg = pagoRegistrado.value
  if (!reg) return []

  const desdeHistorial = Array.isArray(reg.historialPagos) ? reg.historialPagos : []
  if (desdeHistorial.length > 1) {
    return desdeHistorial.map((item, i) => ({
      n: item.pago || i + 1,
      fecha: item.fecha || 'Sin fecha',
      detalle: [
        item.formaPagoTexto || 'Efectivo',
        (item.conceptos || []).map(c => c.nombre).join(' + ')
      ].filter(Boolean).join(' · '),
      total: Number(item.total) || 0
    }))
  }

  // Sin historial suficiente: al menos separar lo abonado antes de lo que se acaba de pagar.
  const anterior = Number(reg.valorPagadoAnteriorTotal) || 0
  if (anterior <= 0) return []
  const acumulado = Number(reg.valorPagadoTotal) || 0
  const estaVez = Math.max(0, acumulado - anterior)
  if (estaVez <= 0) return []

  // La forma de pago del abono anterior solo se conoce si quedó en el historial; sin ese
  // dato se deja en blanco antes que inventar un «Efectivo» que puede ser falso.
  return [
    { n: 1, fecha: reg.fechaPagoAnterior || 'Abono anterior', detalle: reg.formaPagoAnteriorTexto || '', total: anterior },
    { n: 2, fecha: reg.fecha || reg.fechaCorta || 'Hoy', detalle: reg.tipoPago === 'transferencia' ? 'Transferencia' : 'Efectivo', total: estaVez }
  ]
})

/** Suma montos de líneas 4×1000 / GMF en un arreglo tipo historialPagos del comprobante. */
function sumarGmfEnConceptosHistorialPagos(items) {
  if (!Array.isArray(items)) return 0
  let sum = 0
  for (const item of items) {
    for (const c of item.conceptos || []) {
      if (esNombreConceptoGmfComprobante(c.nombre)) sum += parseFloat(c.valor) || 0
    }
  }
  return Math.max(0, Math.round(sum))
}

/**
 * Si el GMF no quedó en historial_pagos_cuota (columna omitida en su momento), el desglose puede estar
 * en historial_comprobantes.historial_pagos (snapshot al completar parcial, etc.).
 */
async function obtenerRespaldoGmfDesdeHistorialComprobantes(cuotaId) {
  if (!cuotaId) return { totalGmf: 0, historialPagos: null }
  try {
    const { data, error } = await supabase
      .from('historial_comprobantes')
      .select('historial_pagos, created_at')
      .eq('cuota_id', cuotaId)
      .not('historial_pagos', 'is', null)
      .order('created_at', { ascending: false })
      .limit(5)
    if (error || !data?.length) return { totalGmf: 0, historialPagos: null }
    let bestGmf = 0
    let bestHp = null
    for (const row of data) {
      const hp = row.historial_pagos
      if (!Array.isArray(hp) || hp.length === 0) continue
      const gmf = sumarGmfEnConceptosHistorialPagos(hp)
      if (gmf > bestGmf) {
        bestGmf = gmf
        bestHp = hp
      }
    }
    return { totalGmf: bestGmf, historialPagos: bestHp }
  } catch (e) {
    console.warn('obtenerRespaldoGmfDesdeHistorialComprobantes:', e?.message || e)
    return { totalGmf: 0, historialPagos: null }
  }
}

/** Si hay total GMF pero ningún ítem listó el concepto (p. ej. respaldo sin snapshot), inyectar una línea coherente. */
function asegurarLineaGmfEnHistorialReenvio(items, totalGmf) {
  if (!totalGmf || totalGmf <= 0 || !Array.isArray(items) || items.length === 0) return items
  const yaHay = items.some(it => (it.conceptos || []).some(c => esNombreConceptoGmfComprobante(c.nombre)))
  if (yaHay) return items
  if (items.length !== 1) return items
  const it = items[0]
  const fp = (it.formaPago || 'efectivo').toLowerCase()
  if (fp !== 'transferencia' && fp !== 'mixto') return items
  const conceptos = [...(it.conceptos || []), { nombre: '4×1000 (GMF)', valor: totalGmf }]
  const total = conceptos.reduce((s, c) => s + (parseFloat(c.valor) || 0), 0)
  return [{ ...it, conceptos, total }]
}

/**
 * Obligación neta total del modal (cuota + sanción + actividades + cuotas préstamo seleccionadas).
 */
function getTotalObligacionNetaPagoActual() {
  if (!cuotaSeleccionada.value) return 0
  return Math.max(0, getTotalAPagarConActividades(cuotaSeleccionada.value))
}

/** Bruto consignado en transferencia: neto del campo + 4×1000 solo si el usuario lo marca. */
function getBrutoTransferenciaParaDistribucion() {
  if ((formPago.tipo_pago || 'efectivo') !== 'transferencia') {
    return Math.max(0, Math.floor(Number(formPago.valor) || 0))
  }
  const net = Math.max(0, Math.floor(Number(formPago.valor) || 0))
  if (!formPago.aplicaImpuesto4x1000) return net
  return net + calcularImpuesto4x1000(net)
}

/** Total a cobrar mostrado en la modal (transferencia: neto ± impuesto opcional). */
function getTotalACobrarModalPago() {
  return getBrutoTransferenciaParaDistribucion()
}

/** Resumen del modal: obligación neta total (sin 4×1000 automático). */
function getTotalMostrarResumenModalPago() {
  if (!cuotaSeleccionada.value) return 0
  return Math.max(0, getTotalAPagarConActividades(cuotaSeleccionada.value))
}

/** Pendiente mostrado en modal con pago parcial. */
function getTotalPendienteMostrarModalPago() {
  if (!cuotaSeleccionada.value) return 0
  return Math.max(0, getTotalAPagarConActividades(cuotaSeleccionada.value))
}

/**
 * Transferencia: el bruto consignado cubre primero toda la obligación neta; el remanente (hasta el tope 4×1000 sobre lo aplicado a conceptos) es GMF.
 * El GMF es opcional: si el bruto = obligación neta, pago completo sin GMF.
 */
function distribuirBrutoTransferencia(bruto, obligacionNeta) {
  const B = Math.max(0, Math.floor(Number(bruto) || 0))
  const O = Math.max(0, Math.floor(Number(obligacionNeta) || 0))
  const valorAConceptos = Math.min(B, O)
  const restante = B - valorAConceptos
  const topeGmf = calcularImpuesto4x1000(valorAConceptos)
  const impuestoGmf = Math.min(Math.max(0, restante), topeGmf)
  return {
    valorAConceptos,
    impuestoGmf,
    brutoConsignado: B
  }
}

/**
 * Transferencia: si aplica 4×1000, el campo es neto a obligaciones (cuota/sanción/etc.);
 * el impuesto se suma al consignado pero no reduce el saldo de la obligación.
 */
function distribuirTransferenciaPago(obligacionNeta) {
  const O = Math.max(0, Math.floor(Number(obligacionNeta) || 0))
  const net = Math.max(0, Math.floor(Number(formPago.valor) || 0))
  if (!formPago.aplicaImpuesto4x1000) {
    return distribuirBrutoTransferencia(net, O)
  }
  const valorAConceptos = Math.min(net, O)
  const impuestoGmf = calcularImpuesto4x1000(valorAConceptos)
  return {
    valorAConceptos,
    impuestoGmf,
    brutoConsignado: valorAConceptos + impuestoGmf
  }
}

/** Valor mostrado en el input: bruto consignado en transferencia; neto en efectivo. */
function valorMostrarModalRegistroPago() {
  return formPago.valor || 0
}

// Manejar input del valor del pago
function handleValorPagoInput(event) {
  const valor = event.target.value.replace(/\./g, '').replace(/[^\d]/g, '')
  if (valor === '') {
    formPago.valor = 0
  } else {
    const numero = parseInt(valor, 10)
    if (!isNaN(numero) && numero >= 0) {
      // Sin tope: la cuota es el mínimo. Lo que pase de lo debido se reparte según lo que se elija.
      formPago.valor = numero
    }
  }
}

/** Monto neto que se aplica a sanción/actividades/préstamos/cuota (sin GMF). En transferencia, primero se satisface la obligación; el GMF es lo último. */
function getValorPagoTotal() {
  if (!cuotaSeleccionada.value) return 0
  if (formPago.tipo_pago !== 'transferencia') {
    return formPago.valor || 0
  }
  const O = getTotalObligacionNetaPagoActual()
  return distribuirTransferenciaPago(O).valorAConceptos
}

function alCambiarTipoPagoModal(tipo) {
  const prev = formPago.tipo_pago
  if (prev === tipo) return
  // El valor se conserva: ya no hay tope, y lo que pase de lo debido es el excedente
  formPago.aplicaImpuesto4x1000 = false
  formPago.tipo_pago = tipo
}

const id = props.id || route.params.id

// Función para calcular el estado real de una cuota basándose en la fecha actual
// Reglas según REGLAS.md:
// - Programada: fecha_actual < fecha_limite
// - Pendiente: fecha_limite <= fecha_actual <= fecha_vencimiento
// - En Mora: fecha_actual > fecha_vencimiento
// - Pagada: valor_pagado >= valor_cuota
function calcularEstadoRealCuota(cuota, diasGracia) {
  const valorCuota = cuota.valor_cuota || 0
  const valorPagado = cuota.valor_pagado || 0
  
  // Pagada: valor_pagado >= valor_cuota (según REGLAS.md, sin incluir sanción)
  if (valorPagado >= valorCuota) {
    return 'pagada'
  }
  
  if (!cuota.fecha_limite) return cuota.estado || 'programada'
  
  const fechaActual = new Date()
  fechaActual.setHours(0, 0, 0, 0)
  
  // Parsear fecha_limite correctamente para evitar problemas de zona horaria
  // Si viene como string "YYYY-MM-DD", crear la fecha en hora local, no UTC
  let fechaLimite
  if (typeof cuota.fecha_limite === 'string' && cuota.fecha_limite.includes('-')) {
    const [anio, mes, dia] = cuota.fecha_limite.split('-').map(Number)
    fechaLimite = new Date(anio, mes - 1, dia) // mes - 1 porque Date usa 0-11 para meses
  } else {
    fechaLimite = new Date(cuota.fecha_limite)
  }
  fechaLimite.setHours(0, 0, 0, 0)
  
  // Obtener fecha_vencimiento: usar el campo directamente si existe, o calcularlo
  let fechaVencimiento
  if (cuota.fecha_vencimiento) {
    // Usar fecha_vencimiento directamente si existe en la cuota
    if (typeof cuota.fecha_vencimiento === 'string' && cuota.fecha_vencimiento.includes('-')) {
      const [anio, mes, dia] = cuota.fecha_vencimiento.split('-').map(Number)
      fechaVencimiento = new Date(anio, mes - 1, dia)
    } else {
      fechaVencimiento = new Date(cuota.fecha_vencimiento)
    }
  } else {
    // Si no existe, calcularla como fecha_limite + dias_gracia (fallback)
    const diasGraciaUsar = diasGracia !== undefined ? diasGracia : (diasGracia?.value || 3)
    fechaVencimiento = new Date(fechaLimite)
    fechaVencimiento.setDate(fechaVencimiento.getDate() + diasGraciaUsar)
  }
  fechaVencimiento.setHours(0, 0, 0, 0)
  
  // Programada: fecha_actual < fecha_limite
  if (fechaActual < fechaLimite) {
    return 'programada'
  }
  
  // Pendiente: fecha_limite <= fecha_actual <= fecha_vencimiento
  if (fechaActual >= fechaLimite && fechaActual <= fechaVencimiento) {
    return 'pendiente'
  }
  
  // En Mora: fecha_actual > fecha_vencimiento
  if (fechaActual > fechaVencimiento) {
    return 'mora'
  }
  
  // Por defecto, mantener el estado original
  return cuota.estado || 'programada'
}

// Función auxiliar para verificar si una cuota tiene pago parcial
// Pago parcial = ha pagado algo (totalPagado > 0) Y aún hay pendiente por pagar (pendiente > 0)
// getTotalAPagarConActividadesSocio retorna el PENDIENTE (lo que falta), no la obligación total
function tienePagoParcialCuota(cuota) {
  const totalPagado = getTotalPagadoConActividadesSocio(cuota)
  const pendiente = getTotalAPagarConActividadesSocio(cuota)
  return totalPagado > 0 && pendiente > 0
}

/** Estado visual de una tarjeta de cuota en la modal del socio: el mismo orden que su badge. */
function tonoCuota(cuota) {
  const estado = cuota.estadoReal || cuota.estado
  if (estado === 'pagada') return 'pagada'
  if (estado === 'mora') return 'mora'
  if (tienePagoParcialCuota(cuota)) return 'parcial'
  if (estado === 'programada') return 'programada'
  return 'pendiente'
}

/** Resalte del renglón «Total» de cada cuota: verde si está saldada; si no, el de su estado. */
function resalteTotalCuota(cuota) {
  if (getTotalAPagarConActividadesSocio(cuota) <= 0) return 'pagada'
  return tonoCuota(cuota)
}

/* Clases completas, sin interpolar, para que Tailwind las encuentre al compilar. */
const RESALTE_TOTAL = {
  pagada: {
    fila: 'bg-green-100/70 oscuro:bg-green-500/15 border-l-green-600 oscuro:border-l-green-400',
    texto: 'text-green-800 oscuro:text-green-300',
    puntos: 'border-green-700/30 oscuro:border-green-300/30'
  },
  mora: {
    fila: 'bg-red-100/70 oscuro:bg-red-500/15 border-l-red-600 oscuro:border-l-red-400',
    texto: 'text-red-800 oscuro:text-red-300',
    puntos: 'border-red-700/30 oscuro:border-red-300/30'
  },
  parcial: {
    fila: 'bg-violet-100/70 oscuro:bg-violet-500/15 border-l-violet-600 oscuro:border-l-violet-400',
    texto: 'text-violet-800 oscuro:text-violet-300',
    puntos: 'border-violet-700/30 oscuro:border-violet-300/30'
  },
  programada: {
    fila: 'bg-slate-200/70 oscuro:bg-superficie-hundida border-l-slate-500 oscuro:border-l-slate-400',
    texto: 'text-slate-800 oscuro:text-texto-fuerte',
    puntos: 'border-slate-700/30 oscuro:border-borde-fuerte'
  },
  pendiente: {
    fila: 'bg-orange-100/70 oscuro:bg-orange-500/15 border-l-orange-600 oscuro:border-l-orange-400',
    texto: 'text-orange-800 oscuro:text-orange-300',
    puntos: 'border-orange-700/30 oscuro:border-orange-300/30'
  }
}

/* Franja lateral y círculo numerado de cada tarjeta. Clases completas, sin interpolar,
   para que Tailwind las encuentre al compilar. */
const ACENTO_CUOTA = {
  pagada: { franja: 'border-l-green-500', numero: 'bg-green-600' },
  mora: { franja: 'border-l-red-500', numero: 'bg-red-600' },
  parcial: { franja: 'border-l-violet-500', numero: 'bg-violet-600' },
  programada: { franja: 'border-l-slate-400', numero: 'bg-slate-500' },
  pendiente: { franja: 'border-l-orange-500', numero: 'bg-orange-500' }
}

/** Cuota que cuenta como pendiente / en mora / con saldo (actividades o préstamos) para el selector registrar pago. */
function cuotaEntraEnFiltroPendientesMoraRegistrarPago(cuota) {
  if (!cuota) return false
  const er = calcularEstadoRealCuota(cuota, diasGracia.value)
  if (er === 'mora' || er === 'pendiente') return true
  if (tienePagoParcialCuota(cuota)) return true
  return getTotalAPagarConActividadesSocio(cuota) > 0
}

function socioTieneCuotaPendienteOMoraRegistrarPago(socioNatilleraId) {
  if (!socioNatilleraId) return false
  for (const c of cuotasHastaMesVista.value) {
    if (c.socio_natillera_id !== socioNatilleraId) continue
    if (sociosInactivosSinPagoCompletoIds.value.has(c.socio_natillera_id)) continue
    if (cuotaEntraEnFiltroPendientesMoraRegistrarPago(c)) return true
  }
  return false
}

const mesParam = computed(() => {
  const mes = route.params.mes
  return mes ? parseInt(mes, 10) : null
})

const resumen = computed(() => cuotasStore.calcularResumenCuotas())

// Verificar si el usuario es visor
/*
 * Solo lectura según el nivel en «Cuotas» (Nada / Ver / Gestionar). Antes solo miraba si el
 * rol era visor. El nombre se queda `esVisor` porque la plantilla lo usa en muchos sitios;
 * hoy significa «no puede gestionar cuotas».
 */
const permisosNat = usePermisosNatillera(computed(() => props.id || route.params.id))
const esVisor = computed(() => !permisosNat.puedeGestionar('cuotas'))

const mostrarBotonRegistrarPago = computed(() => {
  return (
    !esVisor.value &&
    !!mesSeleccionado.value &&
    cuotasMesActual.value.length > 0 &&
    !inicializando.value
  )
})

// Verificar si el usuario es admin
const esAdmin = computed(() => {
  const natillera = natillerasStore.natilleraActual
  if (!natillera || !usuarioAutenticado.value) return false
  return natillera.admin_id === usuarioAutenticado.value.id
})

// Cuando cambia el mes seleccionado (por interacción del usuario, NO durante inicialización)
// Watcher para desactivar la animación cuando se cierre el modal de pago
watch(modalPago, async (isOpen) => {
  if (isOpen) {
    await nextTick()
    setTimeout(() => {
      programarNatiscrollModalPago()
    }, 300)
  } else {
    mostrandoAnimacionPago.value = false
    hayNatiscrollModalPago.value = false
  }
})

// Cuando termina la carga inicial, recalcular si debe mostrarse el botón "Volver arriba"
watch(inicializando, (val) => {
  if (!val) {
    nextTick(() => {
      handleScrollArriba()
      setTimeout(handleScrollArriba, 200)
    })
  }
})

// Watch para actualizar natiscroll del modal registrar pago cuando cambie el contenido
watch([actividadesPendientes, cuotasPrestamosPendientes, modalPago], async () => {
  if (modalPago.value) {
    await nextTick()
    setTimeout(() => {
      programarNatiscrollModalPago()
    }, 100)
  }
}, { deep: true })

// Watch para cargar actividades pendientes y cuotas de préstamos pendientes cuando cambien las cuotas filtradas
watch(cuotasFiltradas, async () => {
  if (inicializando.value) return
  await Promise.all([
    cargarActividadesPendientesPorSocio(),
    cargarCuotasPrestamosPendientesParaLista(),
    cargarCuotasPrestamosPagadasPorCuota()
  ])
})

// Watch para cargar actividades cuando se cambie a vista agrupada
watch(vistaAgrupada, async (nuevaVista) => {
  if (nuevaVista) {
    await cargarActividadesPendientesPorSocio()
  }
})

// Token para cancelar el procesamiento de un mes cuando el usuario elige otro mientras
// el anterior aún se genera/carga. Cada llamada toma un token; si tras un await el token
// dejó de ser el vigente, la ejecución aborta y cede el control a la selección más reciente.
// Esto permite INTERRUMPIR la carga del mes por defecto y saltar al mes que el usuario elija.
let mesProcesoToken = 0

// Retardo antes de mostrar el skeleton al cambiar de mes. Cuando el mes ya está en memoria y
// las sanciones no han cambiado, el cambio se resuelve en unos pocos milisegundos: mostrar el
// skeleton en ese caso solo produce un parpadeo. Si el trabajo se alarga (hay que generar
// cuotas o recalcular), el skeleton aparece igual que antes.
const RETARDO_SKELETON_MES_MS = 140
let temporizadorSkeletonMes = null

function programarSkeletonMes() {
  cancelarSkeletonMes()
  temporizadorSkeletonMes = setTimeout(() => {
    temporizadorSkeletonMes = null
    cambiandoMes.value = true
  }, RETARDO_SKELETON_MES_MS)
}

function cancelarSkeletonMes() {
  if (temporizadorSkeletonMes != null) {
    clearTimeout(temporizadorSkeletonMes)
    temporizadorSkeletonMes = null
  }
  cambiandoMes.value = false
}

// Genera las cuotas faltantes del mes (si aplica) y recalcula sanciones, ocultando el
// skeleton al terminar. Interrumpible: seleccionar otro mes invalida esta ejecución.
async function procesarMesSeleccionado(mes, opts = {}) {
  const { esperarSanciones = true } = opts
  const token = ++mesProcesoToken

  if (!mes) {
    cancelarSkeletonMes()
    return
  }

  const anioCorrecto = calcularAnioMes(mes, mesInicio.value, mesFin.value, anioNatillera.value)
  const faltanCuotas = verificarCuotasFaltantes(cuotasStore.cuotas, mes, anioCorrecto)

  if (faltanCuotas) {
    try {
      generandoCuotas.value = true
      const sociosActivos = cuotasStore.sociosNatillera.filter(s => s.estado === 'activo')
      const result = await cuotasStore.generarCuotasFaltantes(id, mes, anioCorrecto, {
        configNatilleraCache: natilleraConfigCache,
        sociosCargados: sociosActivos.length > 0 ? sociosActivos : null
      })
      // Refrescar el store aunque otra selección nos haya superado: son datos del período
      // completo y conviene dejarlos frescos para cuando se vuelva a este mes.
      if (result.success && result.cuotasGeneradas > 0) {
        await cuotasStore.fetchCuotasNatillera(id, { skipMoraUpdate: true })
      }
    } catch (error) {
      console.error('Error en generación automática:', error)
    } finally {
      // Solo gestionar el spinner si seguimos siendo la selección vigente; si nos
      // superaron, el flag lo controla la nueva selección.
      if (token === mesProcesoToken) generandoCuotas.value = false
    }
  } else {
    // El mes ya tiene cuotas: limpiar el spinner de una generación anterior interrumpida.
    generandoCuotas.value = false
  }

  // A partir de aquí es trabajo específico de la vista del mes: si otra selección tomó el
  // control (el usuario cambió de mes), abortar sin tocar la UI del mes nuevo.
  if (token !== mesProcesoToken) return

  // Recalcular sanciones. En el primer render no bloqueamos la aparición de la lista por
  // este cálculo (va en segundo plano); en cambios de mes SÍ esperamos, para no mostrar la
  // vista con datos a medias que "aparecen" después.
  if (esperarSanciones) {
    try {
      await recalcularSancionesMes()
    } catch (error) {
      console.error('Error recalculando sanciones:', error)
    }
    if (token !== mesProcesoToken) return
  } else {
    recalcularSancionesMes().catch(error => console.error('Error recalculando sanciones:', error))
  }

  // Ocultar el skeleton una vez que la data del mes está lista. nextTick pinta el skeleton;
  // el rAF garantiza al menos un frame antes de renderizar la lista pesada (sin flash).
  await nextTick()
  await new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => resolve())
    else resolve()
  })
  if (token !== mesProcesoToken) return
  cancelarSkeletonMes()
}

watch(mesSeleccionado, async (nuevoMes, mesAnterior) => {
  // Ignorar durante la inicialización: el store de cuotas aún puede no estar listo. El mes
  // que el usuario elija durante la carga lo procesa el flujo de onMounted al terminar el fetch.
  if (inicializando.value) return

  if (modalRegistrarPagoSelector.value) {
    cerrarModalRegistrarPagoSelector()
  }

  if (nuevoMes && nuevoMes !== mesAnterior) {
    formCuotas.mes = nuevoMes
    filtroPeriodicidad.value = 'todos' // Resetear filtro de periodicidad
    filtroTipoPago.value = 'todos' // Resetear filtro de tipo de pago
    await procesarMesSeleccionado(nuevoMes)
  } else {
    cancelarSkeletonMes()
  }
})

// Cuando cambia el mes en el formulario, buscar fechas existentes
watch(() => formCuotas.mes, async (nuevoMes) => {
  if (nuevoMes && modalGenerarCuotas.value) {
    await cargarFechasDelMes(nuevoMes)
  }
})

// Cuando se muestran los filtros, enfocar la barra de búsqueda
watch(mostrarFiltros, (mostrar) => {
  if (mostrar) {
    // Usar setTimeout para esperar a que termine la animación del Transition
    setTimeout(() => {
      if (inputBusquedaRef.value) {
        inputBusquedaRef.value.focus()
      }
    }, 350) // Esperar un poco más que la duración de la animación (300ms)
  }
})

// Cuando cambia el tipo de filtro, mantener los filtros actuales
// El usuario puede usar "Todos" para resetear ambos filtros

function formatMoney(value) {
  return new Intl.NumberFormat('es-CO').format(value || 0)
}

// Función para recalcular sanciones del mes actual Y todas las cuotas en mora
async function recalcularSancionesMes() {
  // Si las sanciones no están activadas, no calcular
  if (!sancionesActivas.value) {
    // Limpiar sanciones dinámicas si están desactivadas
    sancionesDinamicas.value = {}
    return
  }
  
  // IMPORTANTE: Calcular sanciones para TODAS las cuotas en mora, no solo las del mes seleccionado
  // Esto asegura que las sanciones se muestren correctamente sin importar el mes
  // Usar calcularEstadoRealCuota para incluir cuotas en mora por fecha (aunque en BD tengan otro estado, ej. pago parcial)
  const cuotasEnMora = cuotasStore.cuotas.filter(c => calcularEstadoRealCuota(c, diasGracia.value) === 'mora')
  
  // También incluir cuotas del mes seleccionado si hay un mes seleccionado
  let cuotasACalcular = [...cuotasEnMora]
  // Índice de las ya incluidas: evita recorrer la lista entera por cada cuota del mes.
  const idsYaIncluidos = new Set(cuotasACalcular.map(c => c.id))

  if (mesSeleccionado.value) {
    // Calcular el año correcto para este mes basándose en el período de la natillera
    const anioCorrecto = calcularAnioMes(
      mesSeleccionado.value,
      mesInicio.value,
      mesFin.value,
      anioNatillera.value
    )
    
    // Obtener las cuotas del mes actual
    const cuotasDelMes = cuotasStore.cuotas.filter(c => {
      if (!c.fecha_limite) return false
      const fecha = new Date(c.fecha_limite)
      const mes = fecha.getMonth() + 1
      const anio = fecha.getFullYear()
      return mes === mesSeleccionado.value && anio === anioCorrecto
    })
    
    // Agregar cuotas del mes que no estén ya en la lista
    cuotasDelMes.forEach(c => {
      if (!idsYaIncluidos.has(c.id)) {
        idsYaIncluidos.add(c.id)
        cuotasACalcular.push(c)
      }
    })
  }
  
  if (cuotasACalcular.length === 0) return
  
  const resultSanciones = await cuotasStore.calcularSancionesTotales(id, cuotasACalcular, natilleraConfigCache)
  if (resultSanciones.success && resultSanciones.sanciones && Object.keys(resultSanciones.sanciones).length > 0) {
    // Reemplazar el objeto para que Vue detecte el cambio y se muestren base + intereses por día
    sancionesDinamicas.value = { ...sancionesDinamicas.value, ...resultSanciones.sanciones }
    console.log('💰 Sanciones recalculadas:', Object.keys(resultSanciones.sanciones).length, 'cuotas (base + intereses por día)')
  }
}

// Lo abonado a la cuota es simplemente valor_pagado
function getAbonadoACuota(cuota) {
  return cuota ? (cuota.valor_pagado || 0) : 0
}

// Total pagado incluyendo sanciones, actividades y abonos a préstamos del periodo (no solo cuota natillera en BD)
function getTotalPagadoConActividadesSocio(cuota) {
  if (!cuota) return 0
  const actividadesInfo = getActividadesInfoSocio(cuota)
  const abonadoMap = getTotalAbonadoPrestamosCuotaSocioSync(cuota) || 0
  const abonadoPrestamo = abonadoMap > 0 ? abonadoMap : (getTotalCuotasPrestamosPagadasSocioSync(cuota) || 0)
  return (cuota.valor_pagado || 0) + (cuota.valor_pagado_sancion || 0) + (actividadesInfo.pagadas || 0) + abonadoPrestamo
}

// Total de multa desde BD (valor_multa o base + intereses)
function getValorMultaTotalDesdeCuota(cuota) {
  if (!cuota) return 0
  const vm = parseFloat(cuota.valor_multa) || 0
  if (vm > 0) return vm
  const base = parseFloat(cuota.valor_multa_base) || 0
  const intereses = parseFloat(cuota.valor_multa_intereses) || 0
  return base + intereses
}

// Obtener la sanción TOTAL de una cuota (sin restar pagos)
function getSancionTotalCuota(cuota) {
  // Si las sanciones no están activadas, retornar 0
  if (!sancionesActivas.value) return 0
  if (!cuota) return 0

  // Si la cuota tiene marcado no_calcular_multa, retornar 0
  if (cuota.no_calcular_multa) return 0

  // Pagada a tiempo: sin sanción, aunque queden en la fila restos de una mora
  // que ya no es (base, mora_orden). Sin esta guarda, una cuota pagada el día
  // del vencimiento mostraba «sanción $4.000» por un valor_multa_base huérfano.
  if (cuotaPagadaDentroDePlazo(cuota)) return 0

  // Usar el estado real calculado para detectar cuotas en mora (incluyendo pago parcial en mora)
  const estadoRealSancion = calcularEstadoRealCuota(cuota, diasGracia.value)

  const multaBd = getValorMultaTotalDesdeCuota(cuota)

  // Para cuotas en mora, usar la sanción calculada dinámicamente
  if (estadoRealSancion === 'mora') {
    // Si ya está calculada, usarla
    if (sancionesDinamicas.value[cuota.id]) {
      return sancionesDinamicas.value[cuota.id]
    }
    // Si no está calculada pero hay multa en BD, usarla
    if (multaBd > 0) {
      return multaBd
    }
  }
  // Para cuotas con pago parcial que tienen multa guardada (sanción pendiente)
  else if (multaBd > 0) {
    return multaBd
  }

  return 0
}

// Retorna la sanción PENDIENTE (total - valor_pagado_sancion).
// valor_pagado_sancion es el registro explícito de abono a multa; no inferir desde valor_pagado
// porque un pago parcial antes de la mora solo reduce la cuota.
function getSancionCuota(cuota) {
  if (!sancionesActivas.value) return 0
  if (!cuota) return 0
  if (cuota.no_calcular_multa) return 0

  const sancionTotal = getSancionTotalCuota(cuota)
  if (sancionTotal <= 0) return 0

  const sancionPagada = parseFloat(cuota.valor_pagado_sancion) || 0
  return Math.max(0, sancionTotal - sancionPagada)
}

// Función auxiliar para obtener información de actividades (total y pagadas)
// IMPORTANTE: "pagadas" usa valor_pagado_actividades de la cuota para que el monto abonado
// a actividades se muestre en la cuota donde se pagó (aunque la actividad sea de otro periodo).
function getActividadesInfoSocio(cuota) {
  if (!cuota || !cuota.id) return { total: 0, pagadas: 0 }
  
  // Prioridad: lo abonado a actividades EN ESTA CUOTA (valor_pagado_actividades en BD).
  // Así, si se paga una actividad de otro periodo en esta cuota, el monto se muestra aquí y no en la otra.
  const pagadasEnEstaCuota = (typeof cuota.valor_pagado_actividades === 'number' || cuota.valor_pagado_actividades != null)
    ? (parseFloat(cuota.valor_pagado_actividades) || 0)
    : null

  const datos = actividadesPendientesPorSocio.value[cuota.id]
  if (typeof datos === 'number') {
    return {
      total: datos,
      pagadas: pagadasEnEstaCuota !== null ? pagadasEnEstaCuota : 0,
      totalOriginal: datos
    }
  }
  
  if (!datos) {
    return {
      total: 0,
      pagadas: pagadasEnEstaCuota !== null ? pagadasEnEstaCuota : 0,
      totalOriginal: 0
    }
  }
  
  const totalPendiente = datos.total || 0
  const totalPagado = pagadasEnEstaCuota !== null ? pagadasEnEstaCuota : (datos.totalPagado || 0)
  
  // Calcular el total original sumando todos los valor_asignado de las actividades
  let totalOriginal = 0
  if (datos.actividades && Array.isArray(datos.actividades)) {
    totalOriginal = datos.actividades.reduce((sum, act) => sum + (parseFloat(act.valor_asignado) || 0), 0)
  }
  if (totalOriginal === 0 && (totalPendiente > 0 || totalPagado > 0)) {
    totalOriginal = totalPendiente + totalPagado
  }
  
  return { total: totalPendiente, pagadas: totalPagado, totalOriginal: totalOriginal }
}

// Función para obtener la sanción (pendiente o pagada) de una cuota
// Detecta cuando hay una sanción basándose en valor_multa o en el sobrepago
function getSancionCuotaDetalle(cuota) {
  if (!cuota) return 0
  
  // Si la cuota tiene marcado no_calcular_multa, retornar 0
  if (cuota.no_calcular_multa) return 0
  
  const valorCuota = cuota.valor_cuota || 0
  const valorPagado = cuota.valor_pagado || 0
  const valorMulta = cuota.valor_multa || 0
  
  // Si hay valor_multa guardado, usarlo
  if (valorMulta > 0) {
    return valorMulta
  }
  
  // Si el valor pagado es mayor que el valor de la cuota, la diferencia es la sanción pagada
  // Esto cubre el caso cuando una cuota se pagó con sanción pero no quedó registrado en valor_multa
  if (valorPagado > valorCuota) {
    return valorPagado - valorCuota
  }
  
  // Para cuotas en mora, usar la sanción calculada dinámicamente
  if (cuota.estado === 'mora') {
    return sancionesDinamicas.value[cuota.id] || 0
  }
  
  // Para cuotas pendientes/parciales, verificar si hay sanción pendiente
  if (sancionesActivas.value) {
    const sancion = getSancionCuota(cuota)
    if (sancion > 0) {
      return sancion
    }
  }
  
  return 0
}

// Obtener el total a pagar de una cuota (valor_cuota + sanción - valor_pagado)
function getTotalAPagar(cuota) {
  if (!cuota) return 0
  // Con el modal de pago abierto, la cuota que se está cobrando usa la sanción medida hasta la
  // FECHA DEL PAGO elegida; el resto de la vista sigue viendo la sanción a día de hoy.
  const sancion = (modalPago.value && cuotaSeleccionada.value?.id === cuota.id)
    ? sancionSegunFechaPago.value
    : getSancionCuota(cuota)
  return (cuota.valor_cuota || 0) + sancion - (cuota.valor_pagado || 0)
}

// Función auxiliar para limpiar la descripción de actividades (quitar el mes)
function limpiarDescripcionActividad(descripcion) {
  if (!descripcion) return 'Actividad'
  // Quitar todo desde el guion hacia adelante (incluyendo el guion)
  const descripcionLimpia = descripcion.split(' - ')[0].trim()
  return descripcionLimpia || 'Actividad'
}

// Nombres del tipo de sanción configurado para mostrar en el desglose
const NOMBRES_TIPO_SANCION = {
  diaria: 'Sanción por día',
  simple: 'Sanción por mora',
  escalonada: 'Sanción escalonada'
}

// Desglose de sanciones para el modal detalle.
// Formato por línea: NombreTipoSancion (X días × valor) ValorTotal
// Segunda línea si hay intereses: Adicionales (X días × valor) ValorTotal
/**
 * Periodo que cubre la multa: primer día en mora → día en que dejó de correr.
 *
 * El «hasta» no es siempre hoy: si la cuota ya se pagó, la mora dejó de contar
 * ese día, y mostrar la fecha actual haría parecer que sigue creciendo. Sin
 * fecha de pago registrada (mora viva) el corte es hoy.
 */
/**
 * La regla con la que se calculó la multa, en una frase.
 *
 * El desglose dice cuánto se cobró; esto dice POR QUÉ. Sin ello, quien mira el
 * detalle ve «Sanción escalonada $4.000» y no tiene forma de saber de dónde
 * sale esa cifra ni cada cuánto crece.
 */
function getReglaMultaTexto() {
  const reglas = natilleraConfigCache?.reglas_multas || {}
  const s = reglas?.sanciones || {}
  if (!s || s.activa === false) return null

  // Telegráfico a propósito: es un pie de referencia, no una explicación. Quien
  // quiera el detalle lo tiene en la configuración de la natillera.
  const partes = []
  const gracia = Number(reglas?.dias_gracia) || 0
  if (gracia > 0) partes.push(`${gracia} días de gracia`)

  const ad = s.interesesAdicionales || s.intereses_adicionales || {}
  if (ad?.activo !== false && Number(ad?.valor) > 0) {
    const cada = Math.max(1, Number(ad.dias) || 1)
    partes.push(`+$${formatMoney(Number(ad.valor))} c/${cada} ${cada === 1 ? 'día' : 'días'}`)
  }

  return partes.length ? partes.join(' · ') : null
}

/**
 * Tramo que cubren los intereses adicionales (los «$500 cada 2 días»).
 *
 * La regla vive en `src/stores/natilleras.js` (cálculo de `sancionesDinamicas`)
 * y tiene dos detalles que nadie adivina mirando el importe:
 *
 *   · El conteo NO empieza al vencer, sino en `fecha_limite + días de gracia + 1`.
 *   · El conteo NO llega hasta hoy si el socio tiene otra cuota detrás: se corta
 *     el día antes de que la siguiente empiece a generar mora, para que dos
 *     cuotas no cobren adicionales por los mismos días.
 *
 * `cuotasDelSocio` son las que el modal tiene cargadas (las del mes). Si la
 * siguiente cuota cae fuera de ese conjunto no se conoce el corte, y se informa
 * de ello en vez de dar por bueno un tramo que podría ser más largo del real.
 */
function getRangoAdicionalesCuota(cuota, cuotasDelSocio) {
  if (!cuota) return null
  const reglas = natilleraConfigCache?.reglas_multas || {}
  const cfg = reglas?.sanciones || {}
  const ad = cfg?.interesesAdicionales || cfg?.intereses_adicionales || {}
  if (cfg?.tipo === 'diaria' || ad?.activo === false) return null

  const cadaDias = Math.max(1, Number(ad?.dias) || 0)
  const valorPeriodo = Number(ad?.valor) || 0
  if (!cadaDias || valorPeriodo <= 0) return null

  const limiteStr = cuota.fecha_limite ? String(cuota.fecha_limite).substring(0, 10) : ''
  if (!limiteStr) return null
  const gracia = reglas?.dias_gracia ?? diasGracia.value ?? 0

  const aFecha = (str) => {
    const [a, m, d] = str.split('-').map(Number)
    return Number.isNaN(a) ? null : new Date(a, m - 1, d)
  }
  const aTexto = (f) =>
    `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`

  const limite = aFecha(limiteStr)
  if (!limite) return null

  /*
   * El primer día que cuenta es `fecha_inicio_mora` cuando está registrada, y
   * solo si falta se deduce de `fecha_limite + gracia + 1`.
   *
   * Las dos fuentes pueden diferir en un día (visto en datos reales: límite
   * 31/07 con 5 de gracia da 06/08, pero la fila guarda 07/08). La cabecera de
   * este mismo panel ya muestra `fecha_inicio_mora`, así que calcularlo aquí
   * por libre pintaría dos fechas distintas en el mismo recuadro. Manda el dato
   * guardado, que además es con el que cuadra el importe cobrado.
   */
  let desde = cuota.fecha_inicio_mora
    ? aFecha(String(cuota.fecha_inicio_mora).substring(0, 10))
    : null
  if (!desde) {
    desde = new Date(limite)
    desde.setDate(desde.getDate() + gracia + 1)
  }

  // Corte por la cuota siguiente del mismo socio, si está entre las cargadas.
  let hasta = null
  let cortadoPorSiguiente = false
  const ordenadas = (cuotasDelSocio || [])
    .filter(c => c?.fecha_limite)
    .slice()
    .sort((a, b) => String(a.fecha_limite).localeCompare(String(b.fecha_limite)))
  const idx = ordenadas.findIndex(c => c.id === cuota.id)
  const siguiente = idx >= 0 ? ordenadas[idx + 1] : null

  if (siguiente) {
    const sig = aFecha(String(siguiente.fecha_limite).substring(0, 10))
    if (sig) {
      sig.setDate(sig.getDate() + gracia - 1)
      hasta = sig
      cortadoPorSiguiente = true
    }
  }

  // Sin siguiente conocida: hasta el pago si ya se pagó, o hasta hoy.
  const pagada = (cuota.estadoReal || cuota.estado) === 'pagada'
  const tope = pagada && cuota.fecha_pago
    ? aFecha(String(cuota.fecha_pago).substring(0, 10))
    : new Date()
  tope.setHours(0, 0, 0, 0)
  if (!hasta || tope.getTime() < hasta.getTime()) {
    hasta = tope
    cortadoPorSiguiente = false
  }

  if (hasta.getTime() < desde.getTime()) return null

  const dias = Math.floor((hasta.getTime() - desde.getTime()) / 86400000) + 1
  const periodos = dias / cadaDias

  return {
    desde: aTexto(desde),
    hasta: aTexto(hasta),
    dias,
    cadaDias,
    valorPeriodo,
    periodos: Math.round(periodos * 100) / 100,
    importe: Math.round(periodos * valorPeriodo),
    cortadoPorSiguiente,
    ultimaConocida: !siguiente && !pagada,
  }
}

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** «2026-06-22» → «22 jun». El año se omite: el modal ya dice de qué mes es. */
function fechaCortaMulta(iso) {
  if (!iso) return ''
  const [, m, d] = String(iso).substring(0, 10).split('-').map(Number)
  return `${d} ${MESES_CORTOS[m - 1] || ''}`.trim()
}

function getDesgloseMulta(cuota, cuotasDelSocio) {
  const desglose = getDesgloseSancionCuota(cuota, true)
  /*
   * El tramo de los adicionales se cuelga del propio item en vez de resolverse
   * en la plantilla: allí habría que llamar a `getRangoAdicionalesCuota` una vez
   * por cada dato mostrado (fechas, días, periodicidad), y cada llamada rehace
   * el cálculo entero.
   */
  const items = desglose.items.map(item =>
    item.clave === 'adicionales'
      ? { ...item, rango: getRangoAdicionalesCuota(cuota, cuotasDelSocio) }
      : item)
  return { ...desglose, items }
}

function getRangoMoraCuota(cuota) {
  if (!cuota) return null
  const desglose = getDesgloseSancionCuota(cuota, true)
  if (!desglose.total || !desglose.fechaDesde) return null

  const pagada = (cuota.estadoReal || cuota.estado) === 'pagada'
  // `toISOString()` da la fecha en UTC: en Colombia (UTC-5), a partir de las 7
  // de la tarde ya devuelve el día siguiente y la mora aparentaría un día de
  // más. Se compone la fecha con los valores locales.
  const hoy = new Date()
  const hoyLocal = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`
  const hasta = pagada && cuota.fecha_pago
    ? String(cuota.fecha_pago).substring(0, 10)
    : hoyLocal

  // Diferencia en días naturales, sin que la hora ni el huso muevan el resultado.
  const [ay, am, ad] = desglose.fechaDesde.split('-').map(Number)
  const [by, bm, bd] = hasta.split('-').map(Number)
  const ms = Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)
  const dias = Math.max(1, Math.round(ms / 86400000))

  return { desde: desglose.fechaDesde, hasta, dias, enCurso: !pagada }
}

function getDesgloseSancionCuota(cuota, incluirCobrada = false) {
  if (!cuota) return { total: 0, items: [], fechaDesde: null }
  /*
   * `getSancionCuotaDetalle` devuelve lo que se DEBE de multa, y en una cuota
   * ya pagada eso es cero: el importe cobrado quedó en `valor_pagado_sancion`.
   * Con `incluirCobrada` se puede explicar también una multa que ya se pagó,
   * que es de lo que trata el desglose en la modal de detalle. El valor por
   * defecto conserva el comportamiento del bloque de «Sanciones» pendientes.
   */
  const pendiente = getSancionCuotaDetalle(cuota)
  const total = pendiente > 0
    ? pendiente
    : (incluirCobrada ? (Number(cuota.valor_pagado_sancion) || 0) : 0)
  if (total <= 0) return { total: 0, items: [], fechaDesde: null }
  const base = parseFloat(cuota.valor_multa_base) || 0
  const intereses = parseFloat(cuota.valor_multa_intereses) || 0
  const reglas = natilleraConfigCache?.reglas_multas || {}
  const configSanciones = reglas?.sanciones || {}
  const interesesConfig = configSanciones?.interesesAdicionales || configSanciones?.intereses_adicionales || {}
  const tipo = configSanciones?.tipo || 'simple'
  const diasGraciaVal = reglas?.dias_gracia ?? diasGracia.value ?? 3
  // Fecha desde la que corre la mora (primer día en mora)
  let fechaDesde = cuota.fecha_inicio_mora ? String(cuota.fecha_inicio_mora).substring(0, 10) : null
  if (!fechaDesde && (cuota.fecha_limite || cuota.fecha_vencimiento)) {
    const fl = cuota.fecha_vencimiento || cuota.fecha_limite
    const str = String(fl).substring(0, 10)
    const [anio, mes, dia] = str.split('-').map(Number)
    if (!Number.isNaN(anio) && !Number.isNaN(mes) && !Number.isNaN(dia)) {
      const f = new Date(anio, mes - 1, dia)
      f.setDate(f.getDate() + (cuota.fecha_vencimiento ? 1 : (diasGraciaVal || 0) + 1))
      fechaDesde = f.toISOString().split('T')[0]
    }
  }
  const diasMora = getDiasMora(cuota)
  const items = []

  const nombreTipo = NOMBRES_TIPO_SANCION[tipo] || 'Sanción por mora'

  // 1) Línea principal: NombreTipoSancion (X días × valor) ValorTotal
  if (base > 0) {
    let textoDetalle = null
    if (tipo === 'diaria') {
      const valorPorDia = Number(configSanciones?.valorPorDia) || 0
      if (valorPorDia > 0) {
        const diasBase = Math.round(base / valorPorDia)
        textoDetalle = `${diasBase} ${diasBase === 1 ? 'día' : 'días'} × $${formatMoney(valorPorDia)}`
      }
    } else {
      const valorFijo = Number(configSanciones?.valorFijo) || 0
      if (diasMora > 0 && valorFijo > 0) {
        textoDetalle = `${diasMora} ${diasMora === 1 ? 'día' : 'días'} en mora`
      } else if (diasMora > 0) {
        textoDetalle = `${diasMora} ${diasMora === 1 ? 'día' : 'días'} en mora`
      }
    }
    items.push({ clave: 'base', nombre: nombreTipo, valor: base, textoDetalle: textoDetalle || undefined })
  }

  // 2) Intereses (X per. × valor) ValorTotal
  if (intereses > 0) {
    const cadaDias = Math.max(1, Number(interesesConfig?.dias) || 2)
    const valorPorPeriodo = Number(interesesConfig?.valor) || 0
    let textoDetalle = null
    if (valorPorPeriodo > 0) {
      const periodos = Math.round(intereses / valorPorPeriodo)
      textoDetalle = `${periodos} per. × $${formatMoney(valorPorPeriodo)}`
    }
    if (!textoDetalle && diasMora > 0) {
      const valorAprox = Math.round(intereses / diasMora)
      textoDetalle = `${diasMora} ${diasMora === 1 ? 'día' : 'días'} × $${formatMoney(valorAprox)}`
    }
    items.push({ clave: 'adicionales', nombre: 'Adicionales', valor: intereses, textoDetalle: textoDetalle || undefined })
  }

  // Sin base ni intereses en la base de datos (multas antiguas, o cobradas sin
  // desglosar): una sola línea con el tipo configurado y el total real.
  if (items.length === 0 && total > 0) {
    const valorPorDia = Number(configSanciones?.valorPorDia) || 0
    if (tipo === 'diaria' && valorPorDia > 0) {
      const diasAprox = Math.round(total / valorPorDia)
      items.push({
        clave: 'base',
        nombre: nombreTipo,
        valor: total,
        textoDetalle: `${diasAprox} ${diasAprox === 1 ? 'día' : 'días'} × $${formatMoney(valorPorDia)}`
      })
    } else {
      items.push({
        clave: 'base',
        nombre: nombreTipo,
        valor: total,
        textoDetalle: diasMora > 0 ? `${diasMora} ${diasMora === 1 ? 'día' : 'días'} en mora` : undefined
      })
    }
  }

  return { total, items, fechaDesde }
}

// Desglose de actividades para el modal detalle: nombre y valor por actividad
function getDesgloseActividadesCuota(cuota) {
  if (!cuota || !cuota.id) return { total: 0, items: [] }
  const datos = actividadesPendientesPorSocio.value[cuota.id]
  if (typeof datos === 'number' || !datos?.actividades?.length) {
    const total = typeof datos === 'number' ? datos : (getActividadesPendientesSocio(cuota) + (getActividadesInfoSocio(cuota).pagadas || 0))
    return { total, items: total > 0 ? [{ nombre: 'Actividades', valor: total }] : [] }
  }
  const items = datos.actividades.map(act => ({
    nombre: limpiarDescripcionActividad(act.descripcion),
    valor: (parseFloat(act.valor_pendiente) || 0) + (parseFloat(act.valor_pagado) || 0) || (parseFloat(act.valor_asignado) || 0)
  })).filter(a => a.valor > 0)
  const total = items.reduce((s, a) => s + a.valor, 0)
  return { total, items }
}

// Obtener el total de actividades pendientes de una cuota específica
function getActividadesPendientesSocio(cuota) {
  if (!cuota || !cuota.id) return 0
  // Ahora actividadesPendientesPorSocio usa cuotaId como clave
  const datos = actividadesPendientesPorSocio.value[cuota.id]
  // Compatibilidad: si es un número (estructura antigua), devolverlo
  if (typeof datos === 'number') return datos
  // Si es objeto con nueva estructura, devolver el total
  return datos?.total || 0
}

// Obtener el texto a mostrar para las actividades (nombre si es una sola, "Actividades" si son varias)
function getTextoActividadesSocio(cuota) {
  if (!cuota || !cuota.id) return 'Actividades'
  const datos = actividadesPendientesPorSocio.value[cuota.id]
  // Si es estructura antigua (número), devolver "Actividades"
  if (typeof datos === 'number') return 'Actividades'
  // Si no hay actividades, devolver "Actividades"
  if (!datos || !datos.actividades || datos.actividades.length === 0) return 'Actividades'
  // Si hay solo una actividad, devolver su descripción sin el nombre del mes
  if (datos.actividades.length === 1) {
    return limpiarDescripcionActividad(datos.actividades[0].descripcion)
  }
  // Si hay más de una, devolver "Actividades"
  return 'Actividades'
}

// Obtener el total de cuotas de préstamos pendientes para una cuota específica
// Esta función calcula el total de cuotas de préstamos pendientes del socio que corresponden al periodo de la cuota
async function getTotalCuotasPrestamosPendientesSocio(cuota) {
  if (!cuota || !cuota.socio_natillera_id) return 0
  
  try {
    // Obtener préstamos activos del socio
    const { data: prestamos, error: errorPrestamos } = await supabase
      .from('prestamos')
      .select('id, periodicidad')
      .eq('socio_natillera_id', cuota.socio_natillera_id)
      .eq('estado', 'activo')

    if (errorPrestamos || !prestamos || prestamos.length === 0) return 0

    const prestamoIds = prestamos.map(p => p.id)
    
    // Obtener cuotas de préstamos pendientes
    const { data: planPagos, error: errorPlanPagos } = await supabase
      .from('plan_pagos_prestamo')
      .select('id, prestamo_id, numero_cuota, valor_cuota, valor_pagado, fecha_proyectada')
      .in('prestamo_id', prestamoIds)
      .eq('pagada', false)
      .order('fecha_proyectada', { ascending: true })

    if (errorPlanPagos || !planPagos || planPagos.length === 0) return 0

    // Filtrar cuotas que corresponden al periodo de la cuota
    const mesCuota = cuota.mes
    const anioCuota = cuota.anio
    const quincenaCuota = cuota.quincena || 0
    
    const prestamosMap = new Map(prestamos.map(p => [p.id, p]))
    
    const cuotasDelPeriodo = planPagos.filter(cuotaPrestamo => {
      const prestamo = prestamosMap.get(cuotaPrestamo.prestamo_id)
      if (!prestamo) return false
      
      const fechaProyectada = new Date(cuotaPrestamo.fecha_proyectada)
      const mesProyectado = fechaProyectada.getMonth() + 1
      const anioProyectado = fechaProyectada.getFullYear()
      
      // Determinar la quincena proyectada según la periodicidad del préstamo
      let quincenaProyectada = 0
      if (prestamo.periodicidad === 'quincenal') {
        const dia = fechaProyectada.getDate()
        quincenaProyectada = dia <= 15 ? 1 : 2
      }
      
      // Verificar si corresponde al periodo de la cuota
      const correspondePeriodo = mesProyectado === mesCuota && 
                                  anioProyectado === anioCuota &&
                                  (quincenaCuota === 0 || quincenaProyectada === quincenaCuota)
      
      return correspondePeriodo
    })
    
    // Calcular el total de valores pendientes
    const total = cuotasDelPeriodo.reduce((sum, cp) => {
      const valorCuota = parseFloat(cp.valor_cuota) || 0
      const valorPagado = parseFloat(cp.valor_pagado) || 0
      const valorPendiente = Math.max(0, valorCuota - valorPagado)
      return sum + valorPendiente
    }, 0)
    
    return total
  } catch (error) {
    console.error('Error obteniendo cuotas de préstamos pendientes:', error)
    return 0
  }
}

/** Suma valor_pagado del plan de préstamos en el mismo mes/año/quincena que la cuota (abonado; tarjeta socio). */
function getTotalAbonadoPrestamosCuotaSocioSync(cuota) {
  if (!cuota || !cuota.socio_natillera_id) return 0
  const mes = cuota.mes ?? (cuota.fecha_limite ? parseInt(String(cuota.fecha_limite).split('-')[1], 10) : null)
  const anio = cuota.anio ?? (cuota.fecha_limite ? parseInt(String(cuota.fecha_limite).split('-')[0], 10) : null)
  const quincena = cuota.quincena ?? 0
  if (mes != null && anio != null) {
    const key = `${cuota.socio_natillera_id}-${mes}-${anio}-${quincena}`
    if (cuotasPrestamosAbonadoPorPeriodo.value.has(key)) {
      return cuotasPrestamosAbonadoPorPeriodo.value.get(key) || 0
    }
  }
  if (cuotaSeleccionada.value?.id === cuota.id && cuotasPrestamosPendientes.value.length > 0) {
    return cuotasPrestamosPendientes.value
      .filter(cp => cp.esta_programada)
      .reduce((s, cp) => s + (parseFloat(cp.valor_pagado) || 0), 0)
  }
  return 0
}

// Versión síncrona que usa datos en caché si están disponibles
function getTotalCuotasPrestamosPendientesSocioSync(cuota) {
  if (!cuota || !cuota.socio_natillera_id) return 0
  
  // 1) Usar caché por periodo (poblado al cargar la lista de cuotas)
  const mes = cuota.mes ?? (cuota.fecha_limite ? parseInt(String(cuota.fecha_limite).split('-')[1], 10) : null)
  const anio = cuota.anio ?? (cuota.fecha_limite ? parseInt(String(cuota.fecha_limite).split('-')[0], 10) : null)
  const quincena = cuota.quincena ?? 0
  if (mes != null && anio != null) {
    const key = `${cuota.socio_natillera_id}-${mes}-${anio}-${quincena}`
    const cached = cuotasPrestamosPendientesPorPeriodo.value.get(key)
    if (cached != null && cached > 0) return cached
  }
  
  // 2) Si tenemos las cuotas de préstamos pendientes cargadas para esta cuota (modal abierto), usarlas
  if (cuotaSeleccionada.value && cuotaSeleccionada.value.id === cuota.id && cuotasPrestamosPendientes.value.length > 0) {
    const total = cuotasPrestamosPendientes.value
      .filter(cp => cp.valor_pendiente > 0)
      .reduce((sum, cp) => sum + (cp.valor_pendiente || 0), 0)
    return total
  }
  
  return 0
}

/**
 * Cuotas de préstamo ya abonadas, para TODAS las cuotas de la lista de una vez.
 *
 * Antes esto se resolvía cuota por cuota desde el render: la versión síncrona
 * lanzaba una petición por cada cuota pagada que no estuviera en caché. Medido
 * en la app real, una natillera de 30 socios disparaba **196 peticiones** a
 * `plan_pagos_prestamo`, y la última terminaba a los 12,2 segundos.
 *
 * Y se realimentaba solo: la caché únicamente guardaba los totales mayores que
 * cero, así que las cuotas sin abonos de préstamo —la mayoría— volvían a pedirse
 * en cada repintado, para siempre.
 *
 * Ahora son dos peticiones para toda la lista, y se guarda también el cero.
 *
 * El criterio por cuota es el de siempre: lo abonado desde el plan de pagos
 * (enlace `plan.cuota_id`) y, si ahí no hay nada, lo que el propio pago dejó
 * escrito en su historial —que cubre los pagos anteriores a que el plan guardara
 * el enlace—. Nada de buscar por fecha o por período: eso traía abonos hechos
 * desde Préstamos.
 */
const TAMANO_LOTE_IDS = 150 // el `.in()` viaja en la URL; con más se pasa de largo

async function cargarCuotasPrestamosPagadasPorCuota() {
  const ids = [...new Set(
    cuotasFiltradas.value
      .filter(c => c?.id && (c.estadoReal || c.estado) === 'pagada')
      .map(c => c.id)
  )]
  if (ids.length === 0) return

  try {
    const porPlan = new Map()
    const porHistorial = new Map()

    for (let i = 0; i < ids.length; i += TAMANO_LOTE_IDS) {
      const lote = ids.slice(i, i + TAMANO_LOTE_IDS)
      const [planRes, histRes] = await Promise.all([
        supabase.from('plan_pagos_prestamo').select('cuota_id, valor_pagado').in('cuota_id', lote),
        supabase.from('historial_pagos_cuota').select('cuota_id, valor_cuotas_prestamo').in('cuota_id', lote)
      ])
      if (planRes.error) throw planRes.error
      if (histRes.error) throw histRes.error

      for (const fila of planRes.data || []) {
        porPlan.set(fila.cuota_id, (porPlan.get(fila.cuota_id) || 0) + (parseFloat(fila.valor_pagado) || 0))
      }
      for (const fila of histRes.data || []) {
        porHistorial.set(fila.cuota_id, (porHistorial.get(fila.cuota_id) || 0) + (parseFloat(fila.valor_cuotas_prestamo) || 0))
      }
    }

    for (const id of ids) {
      const desdePlan = porPlan.get(id) || 0
      // El cero también se guarda: es lo que evita volver a preguntar por él.
      cuotasPrestamosPagadasCache.value.set(id, desdePlan > 0 ? desdePlan : (porHistorial.get(id) || 0))
    }
  } catch (error) {
    console.error('Error cargando cuotas de préstamos pagadas:', error)
  }
}

// Versión síncrona que usa datos en caché si están disponibles
// Para cuotas pagadas, intenta obtener las cuotas de préstamos pagadas del mismo periodo
function getTotalCuotasPrestamosPagadasSocioSync(cuota) {
  if (!cuota || !cuota.socio_natillera_id) return 0
  
  // Si la cuota está pagada y tenemos datos en caché de reenvío de comprobante, usarlos
  // Esto funcionará cuando se reenvía el comprobante y se cargan las cuotas de préstamos pagadas
  if ((cuota.estadoReal || cuota.estado) === 'pagada' && pagoRegistrado.value && pagoRegistrado.value.cuotaId === cuota.id) {
    const valor = pagoRegistrado.value.valorCuotasPrestamosPagado || 0
    // Guardar en caché para futuras consultas
    if (valor > 0) {
      cuotasPrestamosPagadasCache.value.set(cuota.id, valor)
    }
    return valor
  }
  
  // Intentar obtener del caché
  if (cuotasPrestamosPagadasCache.value.has(cuota.id)) {
    return cuotasPrestamosPagadasCache.value.get(cuota.id)
  }
  
  // Sin datos en caché, cero. Esta función la llama la plantilla varias veces por
  // fila: pedir a la red desde aquí era lo que generaba las 196 peticiones. Quien
  // llena la caché es `cargarCuotasPrestamosPagadasPorCuota`, en lote.
  return 0
}

// Obtener el texto a mostrar para las actividades de un grupo (nombre si todas las cuotas tienen la misma actividad única, "Actividades" si hay múltiples)
function getTextoActividadesGrupo(grupo) {
  if (!grupo || !grupo.cuotas || grupo.cuotas.length === 0) return 'Actividades'
  
  // Recopilar todas las actividades de todas las cuotas del grupo
  const todasActividades = []
  grupo.cuotas.forEach(cuota => {
    if (cuota && cuota.id) {
      const datos = actividadesPendientesPorSocio.value[cuota.id]
      if (datos && typeof datos !== 'number' && datos.actividades && datos.actividades.length > 0) {
        datos.actividades.forEach(actividad => {
          const descripcionLimpia = limpiarDescripcionActividad(actividad.descripcion)
          if (!todasActividades.find(a => a === descripcionLimpia)) {
            todasActividades.push(descripcionLimpia)
          }
        })
      }
    }
  })
  
  // Si hay solo una actividad única en todo el grupo, devolver su descripción
  if (todasActividades.length === 1) {
    return todasActividades[0]
  }
  // Si hay más de una actividad diferente, devolver "Actividades"
  return 'Actividades'
}

// Obtener el total a pagar incluyendo actividades pendientes y cuotas de préstamos pendientes
function getTotalAPagarConActividadesSocio(cuota) {
  if (!cuota) return 0
  const totalCuota = getTotalAPagar(cuota)
  const actividadesPendientes = getActividadesPendientesSocio(cuota)
  const cuotasPrestamosPendientes = getTotalCuotasPrestamosPendientesSocioSync(cuota)
  return totalCuota + actividadesPendientes + cuotasPrestamosPendientes
}

/** Obligación total de la cuota (pagado + saldo pendiente) para la tarjeta compacta. */
function getMontoTotalCuotaCompacta(cuota) {
  if (!cuota) return 0
  return getTotalPagadoConActividadesSocio(cuota) + getTotalAPagarConActividadesSocio(cuota)
}

/** Progreso de pago 0–100 para la barra de la tarjeta compacta. */
function getProgresoPagoCuota(cuota) {
  if (!cuota) return 0
  const total = getMontoTotalCuotaCompacta(cuota)
  if (total <= 0) return 0
  return Math.min(100, Math.round((getTotalPagadoConActividadesSocio(cuota) / total) * 100))
}

/** Pagos ya registrados (cuota, sanción, actividades, préstamos) — mismo criterio que la modal de pago parcial. */
function getPagadoAnteriormenteRegistrarPagoSelector(cuota) {
  if (!cuota) return 0
  return (
    (parseFloat(cuota.valor_pagado) || 0) +
    (parseFloat(cuota.valor_pagado_sancion) || 0) +
    (getActividadesInfoSocio(cuota).pagadas || 0) +
    (getTotalAbonadoPrestamosCuotaSocioSync(cuota) || getTotalCuotasPrestamosPagadasSocioSync(cuota) || 0)
  )
}

/** Pendiente total en el selector (actividades/préstamos vía caché de la vista). */
function getPagoPendienteRegistrarPagoSelector(cuota) {
  if (!cuota) return 0
  return Math.max(0, getTotalAPagarConActividadesSocio(cuota))
}

/** Obligación completa = lo abonado + lo pendiente (tarjeta cuota en selector). */
function getTotalObligacionRegistrarPagoSelector(cuota) {
  return getPagadoAnteriormenteRegistrarPagoSelector(cuota) + getPagoPendienteRegistrarPagoSelector(cuota)
}

/**
 * Líneas de desglose de la cuota: SIEMPRE separadas, «Cuota» y «Sanción» como conceptos
 * independientes. Antes, si las dos cifras no sumaban exactamente el total, se fusionaban en una
 * sola línea «Cuota y sanción (pendiente)» — que es justo lo que hay que evitar: quien registra el
 * pago necesita ver cuánto es de cuota y cuánto de multa por separado.
 *
 * Para que las dos líneas sumen el total sin descuadres, la parte de cuota se DERIVA del total
 * restándole la sanción, en vez de calcularse por su lado.
 */
function pushLineasCuotaYSancionPendiente(cuota, lines) {
  if (!cuota) return
  // La sanción tiene que ser la misma que entra en el total: dentro del modal de pago, la medida
  // hasta la fecha elegida; fuera, la de hoy.
  const pSan = (modalPago.value && cuotaSeleccionada.value?.id === cuota.id)
    ? sancionSegunFechaPago.value
    : getSancionCuota(cuota)
  const totalCuotaPart = getTotalAPagar(cuota)
  const pCuota = Math.max(0, totalCuotaPart - pSan)
  if (pCuota > 0) lines.push({ label: 'Cuota', valor: pCuota })
  if (pSan > 0) lines.push({ label: 'Sanción', valor: pSan })
}

/**
 * Desglose de conceptos pendientes para listas (selector registrar pago, etc.).
 * Usa caché de actividades/préstamos de la vista.
 */
function getLineasDesgloseConceptosCuota(cuota) {
  const lines = []
  if (!cuota) return lines
  pushLineasCuotaYSancionPendiente(cuota, lines)
  const datos = actividadesPendientesPorSocio.value[cuota.id]
  if (datos && typeof datos !== 'number' && Array.isArray(datos.actividades)) {
    datos.actividades.forEach((act) => {
      const v = parseFloat(act.valor_pendiente) || 0
      if (v > 0) {
        lines.push({
          label: limpiarDescripcionActividad(act.descripcion || 'Actividad'),
          valor: v
        })
      }
    })
  } else {
    const ap = typeof datos === 'number' ? datos : getActividadesPendientesSocio(cuota)
    if (ap > 0) lines.push({ label: 'Actividades', valor: ap })
  }
  const pr = getTotalCuotasPrestamosPendientesSocioSync(cuota)
  if (pr > 0) lines.push({ label: 'Cuotas de préstamos', valor: pr })
  return lines
}

/**
 * Desglose en la modal de registro de pago: alinea con selección cuando ya cargaron listas;
 * si no, usa la misma caché que el selector.
 */
function getLineasDesgloseModalPago() {
  const c = cuotaSeleccionada.value
  if (!c) return []
  const lines = []
  pushLineasCuotaYSancionPendiente(c, lines)

  if (actividadesPendientes.value.length > 0) {
    actividadesPendientes.value.forEach((a) => {
      if (!actividadesSeleccionadas.value.has(a.id)) return
      const v = parseFloat(a.valor_pendiente) || 0
      if (v <= 0) return
      lines.push({
        label: limpiarDescripcionActividad(a.actividad?.descripcion || 'Actividad'),
        valor: v
      })
    })
  } else {
    const datos = actividadesPendientesPorSocio.value[c.id]
    if (datos && typeof datos !== 'number' && Array.isArray(datos.actividades)) {
      datos.actividades.forEach((act) => {
        const v = parseFloat(act.valor_pendiente) || 0
        if (v > 0) {
          lines.push({
            label: limpiarDescripcionActividad(act.descripcion || 'Actividad'),
            valor: v
          })
        }
      })
    } else {
      const ap = typeof datos === 'number' ? datos : getActividadesPendientesSocio(c)
      if (ap > 0) lines.push({ label: 'Actividades', valor: ap })
    }
  }

  if (cuotasPrestamosPendientes.value.length > 0) {
    cuotasPrestamosPendientes.value.forEach((cp) => {
      if (!cuotasPrestamosSeleccionadas.value.has(cp.id)) return
      const v = parseFloat(cp.valor_pendiente) || 0
      if (v <= 0) return
      lines.push({
        label: `Préstamo · Cuota #${cp.numero_cuota}`,
        valor: v
      })
    })
  } else {
    const pr = getTotalCuotasPrestamosPendientesSocioSync(c)
    if (pr > 0) lines.push({ label: 'Cuotas de préstamos', valor: pr })
  }

  return lines
}

// Calcular días en mora desde la fecha de vencimiento (primer día en mora = día siguiente al vencimiento)
// Función para verificar si una cuota tiene una anotación de ajuste
function tieneAjuste(cuota) {
  if (!cuota.descripcion) return false
  return cuota.descripcion.includes('Ajuste de valor') || cuota.descripcion.includes('Cuota ajustada')
}

// Función para obtener el texto de ajuste de una cuota
function getTextoAjuste(cuota) {
  if (!tieneAjuste(cuota)) return null
  // Extraer todas las anotaciones de ajuste de la descripción
  const descripcion = cuota.descripcion
  if (!descripcion) return null
  
  // Separar por | para obtener todas las anotaciones
  const partes = descripcion.split('|').map(p => p.trim())
  
  // Filtrar solo las partes que son anotaciones de ajuste
  const anotaciones = partes.filter(parte => 
    parte.includes('Ajuste de valor') || parte.includes('Cuota ajustada')
  )
  
  // Si hay múltiples anotaciones, mostrarlas todas separadas por saltos de línea
  if (anotaciones.length > 0) {
    return anotaciones.join('\n\n')
  }
  
  // Si no se encontraron anotaciones específicas, devolver la descripción completa
  return descripcion
}

function getDiasMora(cuota) {
  const enMora = cuota?.estado === 'mora' || cuota?.estadoReal === 'mora'
  if (!cuota || !enMora) return 0
  
  const hoy = new Date()
  hoy.setHours(0, 0, 0, 0)
  
  // Usar fecha_vencimiento como referencia: los días en mora se cuentan desde el vencimiento
  // (el primer día en mora es el día siguiente al vencimiento)
  const fechaReferencia = cuota.fecha_vencimiento || cuota.fecha_limite
  if (!fechaReferencia) return 0
  
  let fechaVencimiento
  if (typeof fechaReferencia === 'string') {
    const [anio, mes, dia] = fechaReferencia.split('-').map(Number)
    fechaVencimiento = new Date(anio, mes - 1, dia)
  } else {
    fechaVencimiento = new Date(fechaReferencia)
  }
  fechaVencimiento.setHours(0, 0, 0, 0)
  
  const diasMora = Math.floor((hoy - fechaVencimiento) / (1000 * 60 * 60 * 24))
  return Math.max(0, diasMora)
}

function getAvatarUrl(seed, avatarSeed = null, style = 'adventurer') {
  // Usar DiceBear Avatars con el estilo seleccionado
  const finalSeed = avatarSeed || seed || 'default'
  const encodedSeed = encodeURIComponent(finalSeed)
  const avatarStyle = style || 'adventurer'
  
  // Colores de fondo según el estilo
  const backgroundColors = {
    'adventurer': 'c0aede,d1d4f9,b6e3f4,ffd5dc,ffdfbf',
    'avataaars': 'c0aede,d1d4f9,b6e3f4,ffd5dc,ffdfbf',
    'big-smile': 'c0aede,d1d4f9,b6e3f4,ffd5dc,ffdfbf',
    'bottts': 'c0aede,d1d4f9,b6e3f4,ffd5dc,ffdfbf',
    'lorelei': 'c0aede,d1d4f9,b6e3f4,ffd5dc,ffdfbf',
    'micah': 'c0aede,d1d4f9,b6e3f4,ffd5dc,ffdfbf',
    'miniavs': 'c0aede,d1d4f9,b6e3f4,ffd5dc,ffdfbf',
    'open-peeps': 'c0aede,d1d4f9,b6e3f4,ffd5dc,ffdfbf',
    'personas': 'c0aede,d1d4f9,b6e3f4,ffd5dc,ffdfbf'
  }
  
  const bgColors = backgroundColors[avatarStyle] || backgroundColors['adventurer']
  return `https://api.dicebear.com/7.x/${avatarStyle}/svg?seed=${encodedSeed}&backgroundColor=${bgColors}`
}

function formatDate(date) {
  if (!date) return ''
  // Si la fecha viene como string YYYY-MM-DD, parsearla manualmente para evitar problemas de zona horaria
  if (typeof date === 'string' && date.match(/^\d{4}-\d{2}-\d{2}$/)) {
    const [year, month, day] = date.split('-').map(Number)
    return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`
  }
  // Si viene como objeto Date o string ISO, usar el método tradicional
  const d = new Date(date)
  const day = String(d.getDate()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const year = d.getFullYear()
  return `${day}/${month}/${year}`
}

function formatTime(date) {
  if (!date) return ''
  const d = new Date(date)
  const hours = String(d.getHours()).padStart(2, '0')
  const minutes = String(d.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}

async function reenviarComprobantePorCodigo(codigoComprobante, valorPagado) {
  if (!cuotaDetalle.value || !codigoComprobante) return
  
  // Crear un objeto cuota temporal con el código de comprobante del historial
  const cuotaTemporal = {
    ...cuotaDetalle.value,
    codigo_comprobante: codigoComprobante,
    valor_pagado: valorPagado
  }
  
  // Usar la función existente de reenviar comprobante
  await reenviarComprobante(cuotaTemporal)
}

function guardarScrollMain() {
  const main = document.querySelector('main')
  const mainScroll = main ? main.scrollTop : 0
  const windowScroll = typeof window !== 'undefined' ? (window.scrollY || document.documentElement.scrollTop) : 0
  scrollMainAntesModal.value = mainScroll
  scrollWindowAntesModal.value = windowScroll
  // Para que useBodyScrollLock use esta posición al bloquear (evita que el scroll salte al abrir la modal)
  if (typeof window !== 'undefined') {
    window.__scrollPositionBeforeModal = { main: mainScroll, window: windowScroll }
  }
}

/** Reasignar la posición guardada justo antes de abrir la modal (el lock la usa al aplicar) */
function asignarScrollAntesDeAbrirModal() {
  if (typeof window !== 'undefined') {
    window.__scrollPositionBeforeModal = { main: scrollMainAntesModal.value, window: scrollWindowAntesModal.value }
  }
}

function restaurarScrollMain() {
  nextTick(() => {
    const main = document.querySelector('main')
    if (main && scrollMainAntesModal.value > 0) main.scrollTop = scrollMainAntesModal.value
  })
}

async function abrirModalDetalleCuota(cuota) {
  guardarScrollMain() // guardar scroll al instante del clic (antes de cualquier await)
  // Asegurar que tengamos reglas de la natillera para el desglose de sanciones en el modal
  if (!natilleraConfigCache) await cargarNatillera()
  // Asegurar estadoReal para mostrar correctamente cuando cuota pagada tras pago parcial
  const estadoReal = cuota?.estadoReal ?? calcularEstadoRealCuota(cuota, diasGracia.value)
  cuotaDetalle.value = { ...cuota, estadoReal }
  asignarScrollAntesDeAbrirModal() // que el lock use la posición guardada al hacer clic
  modalDetalleCuota.value = true
  // Forzar que main no pierda la posición (p. ej. iOS donde no se usa position:fixed en main)
  nextTick(() => {
    requestAnimationFrame(() => {
      const main = document.querySelector('main')
      if (main && scrollMainAntesModal.value > 0) main.scrollTop = scrollMainAntesModal.value
    })
  })
  // Cargar historial de pagos si la cuota tiene pagos
  if (cuota && (cuota.valor_pagado > 0 || cuota.codigo_comprobante)) {
    await cargarHistorialPagosCuota(cuota.id)
  } else {
    historialPagosCuota.value = []
  }
}

/* ── Eliminar un pago registrado ─────────────────────────────────────────────── */

/** ¿Se puede ofrecer "eliminar pago" en esta cuota? Solo admin y solo si hay dinero pagado. */
function puedeEliminarPago(cuota) {
  // El superusuario también puede: la política RLS de la migración 019 lo autoriza
  // (es_superusuario() OR admin_id = auth.uid()), y la UI no tenía por qué ser más
  // restrictiva que la base de datos. Ver Especificaciones/eliminar-pago-cuota, RF-11.
  if ((!esAdmin.value && !esUsuarioAdmin.value) || esVisor.value) return false
  return (parseFloat(cuota?.valor_pagado) || 0) > 0
    || (parseFloat(cuota?.valor_pagado_sancion) || 0) > 0
    || (parseFloat(cuota?.valor_pagado_actividades) || 0) > 0
}

async function abrirModalEliminarPago(cuota) {
  if (!cuota || !puedeEliminarPago(cuota)) return
  cuotaEliminarPago.value = cuota
  transaccionesEliminarPago.value = []
  transaccionSeleccionadaEliminar.value = null
  previewEliminarPago.value = null
  resultadoEliminarPago.value = null
  errorEliminarPago.value = null
  modoDirectoEliminar.value = false
  cargandoTransaccionesEliminar.value = true
  asignarScrollAntesDeAbrirModal()
  modalEliminarPago.value = true

  try {
    const { data, error } = await supabase
      .from('historial_pagos_cuota')
      .select('id, fecha_pago, forma_pago, valor_total, valor_cuota, valor_sancion, valor_actividades, valor_cuotas_prestamo, impuesto_4x1000')
      .eq('cuota_id', cuota.id)
      .order('fecha_pago', { ascending: false })
    if (error) throw error
    transaccionesEliminarPago.value = data || []
    // Con una sola transacción, preseleccionarla: no hay nada que elegir.
    if (transaccionesEliminarPago.value.length === 1) {
      await seleccionarTransaccionEliminar(transaccionesEliminarPago.value[0])
    } else if (transaccionesEliminarPago.value.length === 0) {
      // Pago anterior al registro por transacción: se revierte el pago completo de la cuota.
      modoDirectoEliminar.value = true
      cargandoPreviewEliminar.value = true
      try {
        const res = await cuotasStore.previsualizarEliminacionPagoDirecto(cuota.id)
        if (res.success) previewEliminarPago.value = res.resumen
        else {
          modoDirectoEliminar.value = false
          alert('No se pudo calcular el impacto de la eliminación: ' + (res.error || 'error desconocido'))
        }
      } finally {
        cargandoPreviewEliminar.value = false
      }
    }
  } catch (e) {
    console.error('No se pudieron cargar los pagos de la cuota:', e)
    alert('No se pudieron cargar los pagos de esta cuota: ' + (e.message || 'error desconocido'))
  } finally {
    cargandoTransaccionesEliminar.value = false
  }
}

async function seleccionarTransaccionEliminar(transaccion) {
  if (!transaccion?.id) return
  transaccionSeleccionadaEliminar.value = transaccion.id
  previewEliminarPago.value = null
  cargandoPreviewEliminar.value = true
  try {
    const res = await cuotasStore.previsualizarEliminacionPago(transaccion.id)
    if (res.success) previewEliminarPago.value = res.resumen
    else alert('No se pudo calcular el impacto de la eliminación: ' + (res.error || 'error desconocido'))
  } finally {
    cargandoPreviewEliminar.value = false
  }
}

function cerrarModalEliminarPago() {
  modalEliminarPago.value = false
  cuotaEliminarPago.value = null
  transaccionesEliminarPago.value = []
  transaccionSeleccionadaEliminar.value = null
  previewEliminarPago.value = null
  resultadoEliminarPago.value = null
  errorEliminarPago.value = null
  modoDirectoEliminar.value = false
  eliminandoPago.value = false
  if (rafNatiscrollModalEliminarPago != null) {
    cancelAnimationFrame(rafNatiscrollModalEliminarPago)
    rafNatiscrollModalEliminarPago = null
  }
  restaurarScrollMain()
  if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
}

async function confirmarEliminarPago() {
  const historialId = transaccionSeleccionadaEliminar.value
  const cuota = cuotaEliminarPago.value
  if ((!historialId && !modoDirectoEliminar.value) || !cuota || eliminandoPago.value) return

  eliminandoPago.value = true
  errorEliminarPago.value = null
  try {
    const opciones = {
      _natilleraId: id,
      _natilleraNombre: natilleraNombre.value || null,
      _socioNombre: cuota.socio_natillera?.socio?.nombre || cuota.nombre_socio || null,
    }
    const res = modoDirectoEliminar.value
      ? await cuotasStore.eliminarPagoDirectoCuota(cuota.id, opciones)
      : await cuotasStore.eliminarPagoHistorial(historialId, opciones)

    if (!res.success) {
      errorEliminarPago.value = res.error || 'Error desconocido'
      return
    }

    // Refrescar lo que el usuario tiene a la vista
    // Recarga completa: al devolver la deuda, la mora y las sanciones deben recalcularse.
    await cuotasStore.fetchCuotasNatillera(id)
    if (cuotaDetalle.value?.id === cuota.id) {
      const actualizada = cuotasStore.cuotas.find(c => c.id === cuota.id)
      if (actualizada) cuotaDetalle.value = actualizada
      await cargarHistorialPagosCuota(cuota.id)
    }

    // Sin nada pendiente, el modal se cierra sin interrumpir. Solo se queda abierto —mostrando
    // qué se revirtió y qué falta— cuando de verdad hay algo que el usuario deba revisar.
    if ((res.problemas || []).length > 0) {
      resultadoEliminarPago.value = { revertido: res.revertido || {}, problemas: res.problemas }
    } else {
      cerrarModalEliminarPago()
    }
  } catch (e) {
    console.error('Error eliminando el pago:', e)
    errorEliminarPago.value = e.message || 'Error desconocido'
  } finally {
    eliminandoPago.value = false
  }
}

function cerrarModalDetalleCuota() {
  modalDetalleCuota.value = false
  restaurarScrollMain()
  if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
}

async function cargarHistorialPagosCuota(cuotaId) {
  cargandoHistorialPagos.value = true
  historialPagosCuota.value = []
  
  try {
    // Obtener el historial de comprobantes de la cuota
    const { data: historial, error } = await supabase
      .from('historial_comprobantes')
      .select('*')
      .eq('cuota_id', cuotaId)
      .order('fecha_actualizacion', { ascending: false })
    
    if (error) {
      console.error('Error cargando historial de pagos:', error)
      historialPagosCuota.value = []
      return
    }
    
    // Construir el array de pagos
    const pagos = []
    const codigosAgregados = new Set()
    
    // SIEMPRE agregar el pago actual primero si existe
    if (cuotaDetalle.value && cuotaDetalle.value.codigo_comprobante && cuotaDetalle.value.valor_pagado > 0) {
      const codigoActual = cuotaDetalle.value.codigo_comprobante
      pagos.push({
        codigo_comprobante: codigoActual,
        valor_pagado: cuotaDetalle.value.valor_pagado,
        fecha_actualizacion: cuotaDetalle.value.fecha_pago || cuotaDetalle.value.updated_at || new Date().toISOString(),
        es_actual: true,
        motivo: 'pago_registrado',
        forma_pago: cuotaDetalle.value.tipo_pago || 'efectivo'
      })
      codigosAgregados.add(codigoActual)
    }
    
    // Agregar los pagos del historial (excluyendo el actual si ya está agregado)
    if (historial && historial.length > 0) {
      historial.forEach(registro => {
        // Agregar el código anterior si no está ya agregado (para evitar duplicar el actual)
        if (registro.codigo_comprobante_anterior && !codigosAgregados.has(registro.codigo_comprobante_anterior)) {
          // Si hay un código nuevo, significa que fue una modificación
          const esModificacion = registro.codigo_comprobante_nuevo && 
                                 registro.codigo_comprobante_nuevo !== registro.codigo_comprobante_anterior
          
          pagos.push({
            codigo_comprobante: registro.codigo_comprobante_anterior,
            valor_pagado: registro.valor_pagado_anterior,
            fecha_actualizacion: registro.fecha_actualizacion,
            es_actual: false,
            es_modificacion: esModificacion,
            motivo: registro.motivo || 'actualizacion_pago',
            codigo_nuevo: registro.codigo_comprobante_nuevo,
            valor_nuevo: registro.valor_pagado_nuevo,
            forma_pago: registro.forma_pago || null
          })
          codigosAgregados.add(registro.codigo_comprobante_anterior)
        }
      })
    }
    
    // Ordenar por fecha (más reciente primero)
    pagos.sort((a, b) => {
      const fechaA = new Date(a.fecha_actualizacion)
      const fechaB = new Date(b.fecha_actualizacion)
      return fechaB - fechaA
    })
    
    historialPagosCuota.value = pagos
  } catch (e) {
    console.error('Error cargando historial de pagos:', e)
    historialPagosCuota.value = []
  } finally {
    cargandoHistorialPagos.value = false
  }
}

// Función helper para normalizar quincena (0, null, undefined se consideran equivalentes para mensual)
function normalizarQuincena(quincena) {
  if (quincena === null || quincena === undefined || quincena === 0) {
    return 0
  }
  return quincena
}

// Función helper para determinar si una actividad debe mostrarse para una cuota específica
function actividadCorrespondeACuota(actividadSocio, cuota, actividad = null) {
  // PRIORIDAD 1: Usar los campos mes_pago, anio_pago, quincena_pago que se guardan al crear la actividad
  if (actividadSocio.mes_pago && actividadSocio.anio_pago) {
    const mesActividad = actividadSocio.mes_pago
    const anioActividad = actividadSocio.anio_pago
    let quincenaActividad = actividadSocio.quincena_pago ?? null

    // Verificar que el mes y año coincidan exactamente
    if (mesActividad !== cuota.mes || anioActividad !== cuota.anio) {
      return false
    }

    // Obtener la periodicidad del socio
    // IMPORTANTE: Si no está disponible en socio_natillera, inferirla de la quincena de la cuota
    let periodicidadSocio = cuota.socio_natillera?.periodicidad
    if (!periodicidadSocio) {
      // Fallback: inferir de la quincena de la cuota
      periodicidadSocio = (cuota.quincena === 0 || cuota.quincena === null || cuota.quincena === undefined) ? 'mensual' : 'quincenal'
    }
    
    // Normalizar quincena de la cuota según periodicidad
    // Para mensuales: normalizar (0, null, undefined → 0)
    // Para quincenales: mantener el valor exacto (1 o 2)
    const quincenaCuota = periodicidadSocio === 'mensual' 
      ? normalizarQuincena(cuota.quincena)
      : (cuota.quincena === 1 || cuota.quincena === 2 ? cuota.quincena : null)

    // Si el socio es mensual
    if (periodicidadSocio === 'mensual') {
      // Los socios mensuales solo tienen UNA cuota en el mes (quincena = 0)
      // Normalizar quincena de la actividad: si es 2 o null, tratarla como 0 (mensual)
      // También aceptar si la actividad tiene quincena_pago = 0 explícitamente
      if (quincenaActividad === 2 || quincenaActividad === null || quincenaActividad === undefined || quincenaActividad === 0) {
        quincenaActividad = 0
      }
      // La cuota mensual debe tener quincena 0 (normalizada) y la actividad también
      return quincenaCuota === 0 && quincenaActividad === 0
    }

    // Si el socio es quincenal
    if (periodicidadSocio === 'quincenal') {
      // Para quincenales: la quincena debe ser EXACTAMENTE 1 o 2
      // No normalizar null/undefined a 0, deben ser valores explícitos
      if (quincenaActividad === null || quincenaActividad === undefined || quincenaActividad === 0) {
        // Actividad sin quincena definida o mensual, no corresponde a cuota quincenal
        return false
      }
      // Solo aceptar quincena 1 o 2
      if (quincenaActividad !== 1 && quincenaActividad !== 2) {
        return false
      }
      // La quincena de la cuota también debe ser 1 o 2 (no normalizar)
      const quincenaCuotaExacta = cuota.quincena === 1 || cuota.quincena === 2 ? cuota.quincena : null
      if (quincenaCuotaExacta === null) {
        return false
      }
      // Comparar exactamente
      return quincenaActividad === quincenaCuotaExacta
    }

    return false
  }

  // PRIORIDAD 2: Si no tiene mes_pago/anio_pago, intentar calcular desde fecha_limite_pago (compatibilidad con datos antiguos)
  const fechaLimite = actividadSocio.fecha_limite_pago || actividad?.fecha_limite_pago
  
  if (!fechaLimite) {
    return false // No se puede determinar el período
  }

  try {
    // Parsear la fecha correctamente
    let fecha
    if (typeof fechaLimite === 'string') {
      const [anio, mes, dia] = fechaLimite.split('-').map(Number)
      fecha = new Date(anio, mes - 1, dia)
    } else {
      fecha = new Date(fechaLimite)
    }
    
    const mesActividad = fecha.getMonth() + 1
    const anioActividad = fecha.getFullYear()
    
    // Verificar que el mes y año coincidan
    if (mesActividad !== cuota.mes || anioActividad !== cuota.anio) {
      return false
    }

    // Determinar quincena basándose en el día del mes
    const dia = fecha.getDate()
    const periodicidadSocio = cuota.socio_natillera?.periodicidad || 'mensual'
    
    if (periodicidadSocio === 'quincenal') {
      const quincenaActividad = dia <= 15 ? 1 : 2
      return quincenaActividad === cuota.quincena
    } else {
      // Si es mensual, la cuota debe tener quincena 0 o null
      return cuota.quincena === 0 || cuota.quincena === null
    }
  } catch (e) {
    console.error('❌ Error parseando fecha_limite_pago:', e)
    return false
  }
}

// Función para cargar actividades pendientes de todos los socios
async function cargarActividadesPendientesPorSocio() {
  try {
    // Obtener todos los socio_natillera_id únicos de las cuotas filtradas
    const socioNatilleraIds = [...new Set(
      cuotasFiltradas.value
        .map(c => c.socio_natillera_id)
        .filter(id => id)
    )]

    if (socioNatilleraIds.length === 0) {
      actividadesPendientesPorSocio.value = {}
      return
    }

    // Obtener el mes y año actual que se está visualizando
    const mesActual = mesSeleccionado.value
    const anioActual = anioMesSeleccionado.value

    let sociosActividadData = []
    
    if (mesActual && anioActual) {
      // Una sola query: actividades del periodo actual + actividades sin periodo (datos antiguos)
      const { data, error: err } = await supabase
        .from('socios_actividad')
        .select('id, actividad_id, socio_natillera_id, estado, valor_asignado, valor_pagado, mes_pago, anio_pago, quincena_pago')
        .in('socio_natillera_id', socioNatilleraIds)
        .in('estado', ['pendiente', 'parcial', 'mora', 'pagada', 'pagado'])
        .or(`and(mes_pago.eq.${mesActual},anio_pago.eq.${anioActual}),mes_pago.is.null,anio_pago.is.null`)

      if (err) {
        console.error('Error cargando actividades:', err)
      } else {
        sociosActividadData = data || []
      }
    } else {
      const { data, error: err } = await supabase
        .from('socios_actividad')
        .select('id, actividad_id, socio_natillera_id, estado, valor_asignado, valor_pagado, mes_pago, anio_pago, quincena_pago')
        .in('socio_natillera_id', socioNatilleraIds)
        .in('estado', ['pendiente', 'parcial', 'mora', 'pagada', 'pagado'])

      if (err) {
        console.error('Error cargando actividades pendientes por socio:', err)
        actividadesPendientesPorSocio.value = {}
        return
      }
      
      sociosActividadData = data || []
    }

    if (!sociosActividadData || sociosActividadData.length === 0) {
      actividadesPendientesPorSocio.value = {}
      return
    }

    // Obtener los IDs de las actividades
    const actividadIds = [...new Set(sociosActividadData.map(sa => sa.actividad_id))]

    // Obtener las actividades correspondientes
    const { data: actividadesData, error: errorActividades } = await supabase
      .from('actividades')
      .select('id, tipo, descripcion, fecha_limite_pago, estado')
      .in('id', actividadIds)

    if (errorActividades) {
      console.error('❌ Error cargando actividades:', errorActividades)
      return
    }

    // Crear un mapa de actividades por ID
    const actividadesMap = new Map((actividadesData || []).map(a => [a.id, a]))

    // Calcular total por CUOTA específica (no por socio)
    // Estructura: { cuotaId: { total: number, actividades: [{ descripcion, valor_pendiente }] } }
    const totalesPorCuota = {}
    
    // Inicializar todas las cuotas con estructura vacía (total = pendiente, totalPagado = actividades ya pagadas)
    cuotasFiltradas.value.forEach(cuota => {
      if (!cuota.socio_natillera_id || !cuota.id) return
      totalesPorCuota[cuota.id] = { total: 0, totalPagado: 0, actividades: [] }
    })
    
    sociosActividadData.forEach(sa => {
      const actividad = actividadesMap.get(sa.actividad_id)
      
      if (!actividad) return
      
      // Incluir la actividad aunque esté liquidada: si el socio aún tiene saldo
      // pendiente, debe seguir contando (consistente con cargarActividadesPendientes / modal de pago).
      // Solo se omite si ya no hay saldo por pagar.
      if ((parseFloat(sa.valor_asignado || 0) - parseFloat(sa.valor_pagado || 0)) <= 0) return

      if (!sa.mes_pago || !sa.anio_pago) return
      
      if (mesActual && anioActual) {
        if (sa.mes_pago !== mesActual || sa.anio_pago !== anioActual) return
      }
      
      // Calcular el valor pendiente y pagado de la actividad
      const valorAsignado = parseFloat(sa.valor_asignado || 0)
      const valorPagado = parseFloat(sa.valor_pagado || 0)
      const valorPendiente = Math.max(0, valorAsignado - valorPagado)
      
      // Obtener la quincena_pago de la actividad (puede ser 0, 1, 2 o null)
      // IMPORTANTE: Normalizar quincena_pago - si es 2 pero el socio es mensual, debería ser 0
      let quincenaPago = sa.quincena_pago ?? null
      
      // Verificar si el socio es mensual y corregir quincena_pago si es necesario
      // Si quincena_pago es 2 pero debería ser 0 para socios mensuales, corregirlo
      if (quincenaPago === 2 || quincenaPago === 1) {
        // Verificar si la cuota correspondiente es mensual (quincena 0 o null)
        const cuotaMensual = cuotasFiltradas.value.find(cuota => 
          cuota.socio_natillera_id === sa.socio_natillera_id &&
          cuota.mes === sa.mes_pago &&
          cuota.anio === sa.anio_pago &&
          (cuota.quincena === null || cuota.quincena === 0)
        )
        
        // Si existe una cuota mensual, la actividad debería tener quincena_pago = 0
        // Esto aplica tanto si la natillera es mensual como si es quincenal pero el socio es mensual
        if (cuotaMensual) {
          quincenaPago = 0
        }
      }
      
      // Buscar la cuota correspondiente según quincena_pago
      // Regla: la actividad va SOLO en una quincena. Si la cuota de esa quincena ya está pagada y la actividad sigue sin pagar, se muestra en la siguiente quincena.
      let cuotaCorrespondiente = cuotasFiltradas.value.find(cuota => {
        if (cuota.socio_natillera_id !== sa.socio_natillera_id) return false
        if (cuota.mes !== sa.mes_pago || cuota.anio !== sa.anio_pago) return false
        if (quincenaPago === null || quincenaPago === 0) {
          return cuota.quincena === null || cuota.quincena === 0
        }
        if (quincenaPago === 1) return cuota.quincena === 1
        if (quincenaPago === 2) return cuota.quincena === 2
        return false
      })

      // Si la actividad es de Q1, está sin pagar y la cuota Q1 ya está pagada → mostrarla en Q2 (se mueve a la siguiente quincena)
      if (cuotaCorrespondiente && quincenaPago === 1 && valorPendiente > 0) {
        const cuotaQ1 = cuotaCorrespondiente
        const q1Pagada = cuotaQ1.estado === 'pagada' || (parseFloat(cuotaQ1.valor_pagado || 0) >= parseFloat(cuotaQ1.valor_cuota || 0))
        if (q1Pagada) {
          const cuotaQ2 = cuotasFiltradas.value.find(cuota =>
            cuota.socio_natillera_id === sa.socio_natillera_id &&
            cuota.mes === sa.mes_pago &&
            cuota.anio === sa.anio_pago &&
            cuota.quincena === 2
          )
          if (cuotaQ2) cuotaCorrespondiente = cuotaQ2
        }
      }
      
      // Si se encontró la cuota correspondiente, agregar pendiente/pagado y detalles (solo en esa cuota)
      if (cuotaCorrespondiente && cuotaCorrespondiente.id) {
        const cuotaId = cuotaCorrespondiente.id
        if (!totalesPorCuota[cuotaId]) {
          totalesPorCuota[cuotaId] = { total: 0, totalPagado: 0, actividades: [] }
        }
        totalesPorCuota[cuotaId].total += valorPendiente
        totalesPorCuota[cuotaId].totalPagado += valorPagado
        totalesPorCuota[cuotaId].actividades.push({
          descripcion: actividad.descripcion || 'Actividad',
          valor_pendiente: valorPendiente,
          valor_pagado: valorPagado,
          valor_asignado: valorAsignado
        })
      }
    })

    actividadesPendientesPorSocio.value = totalesPorCuota
  } catch (e) {
    console.error('Error cargando actividades pendientes por socio:', e)
    actividadesPendientesPorSocio.value = {}
  }
}

async function cargarActividadesPendientes(cuota) {
  if (!cuota || !cuota.socio_natillera_id) {
    actividadesPendientes.value = []
    return false
  }

  cargandoActividades.value = true
  try {
    // Obtener actividades pendientes del socio
    // Filtrar por socio_natillera_id y estados pendientes (pendiente, parcial, mora)
    const { data: sociosActividadData, error: errorSociosActividad } = await supabase
      .from('socios_actividad')
      .select('*')
      .eq('socio_natillera_id', cuota.socio_natillera_id)
      .in('estado', ['pendiente', 'parcial', 'mora'])
      .order('created_at', { ascending: false })

    if (errorSociosActividad) throw errorSociosActividad

    if (!sociosActividadData || sociosActividadData.length === 0) {
      actividadesPendientes.value = []
      return
    }

    // Obtener el periodo actual de la cuota (mes y año)
    const mesActual = cuota.mes
    const anioActual = cuota.anio

    // Filtrar actividades donde mes_pago <= periodo actual
    // Solo incluir actividades que tengan mes_pago y anio_pago definidos
    const actividadesConPeriodo = sociosActividadData.filter(sa => {
      if (!sa.mes_pago || !sa.anio_pago) {
        // Si no tiene mes_pago/anio_pago, excluir (solo mostrar actividades con periodo definido)
        return false
      }
      
      // Comparar periodo: mes_pago <= periodo actual
      // Si el año es menor, siempre incluir
      if (sa.anio_pago < anioActual) {
        return true
      }
      // Si el año es igual, verificar que el mes sea menor o igual
      if (sa.anio_pago === anioActual) {
        return sa.mes_pago <= mesActual
      }
      // Si el año es mayor, excluir
      return false
    })

    if (actividadesConPeriodo.length === 0) {
      actividadesPendientes.value = []
      return
    }

    // Obtener los IDs de las actividades
    const actividadIds = [...new Set(actividadesConPeriodo.map(sa => sa.actividad_id))]

    // Obtener las actividades correspondientes
    // Nota: La tabla actividades no tiene columna 'nombre', usa 'descripcion' y 'tipo'
    const { data: actividadesData, error: errorActividades } = await supabase
      .from('actividades')
      .select('id, tipo, descripcion, fecha_limite_pago, estado')
      .in('id', actividadIds)

    if (errorActividades) throw errorActividades

    // Crear un mapa de actividades por ID para acceso rápido
    const actividadesMap = new Map((actividadesData || []).map(a => [a.id, a]))

    // Combinar datos y calcular valor pendiente
    // Mostrar actividades que no se hayan pagado completamente, incluso si están liquidadas
    const actividadesConValorPendiente = actividadesConPeriodo
      .map(sa => {
        const actividad = actividadesMap.get(sa.actividad_id)
        if (!actividad) return null
        
        // Calcular el valor pendiente
        const valorAsignado = parseFloat(sa.valor_asignado || 0)
        const valorPagado = parseFloat(sa.valor_pagado || 0)
        const valorPendiente = Math.max(0, valorAsignado - valorPagado)
        
        return {
          ...sa,
          actividad,
          valor_pendiente: valorPendiente
        }
      })
      .filter(sa => {
        // Filtrar solo actividades con valor pendiente > 0
        // No importa si la actividad está liquidada o en curso
        return sa !== null && sa.valor_pendiente > 0
      })

    actividadesPendientes.value = actividadesConValorPendiente

    // Obtener la periodicidad del socio para normalización
    // IMPORTANTE: Si no está disponible en socio_natillera, inferirla de la quincena de la cuota
    let periodicidadSocio = cuota.socio_natillera?.periodicidad
    if (!periodicidadSocio) {
      periodicidadSocio = (cuota.quincena === 0 || cuota.quincena === null || cuota.quincena === undefined) ? 'mensual' : 'quincenal'
    }
    
    // Para mensuales: normalizar (0, null, undefined → 0)
    // Para quincenales: mantener el valor exacto (1 o 2, no normalizar)
    const quincenaCuota = periodicidadSocio === 'mensual' 
      ? normalizarQuincena(cuota.quincena)
      : (cuota.quincena === 1 || cuota.quincena === 2 ? cuota.quincena : null)
    
    // Buscar TODAS las actividades que coincidan con el mes, año y quincena de la cuota
    // Optimizar la búsqueda filtrando primero por periodo exacto
    let actividadesCoincidentes = []
    
    // Primero intentar encontrar actividades del periodo EXACTO (mes y año coinciden)
    const actividadesPeriodoExacto = actividadesPendientes.value.filter(actividad => {
      return actividad.mes_pago === cuota.mes && actividad.anio_pago === cuota.anio
    })
    
    // Buscar en las actividades del periodo exacto (todas las que coincidan en mes, año y quincena)
    for (const actividad of actividadesPeriodoExacto) {
      let quincenaActividad = actividad.quincena_pago ?? null
      
      // Normalizar quincena según periodicidad del socio
      if (periodicidadSocio === 'mensual') {
        // Para socios mensuales: 0, null, undefined, 2 se consideran mensuales (quincena 0)
        if (quincenaActividad === 2 || quincenaActividad === null || quincenaActividad === undefined || quincenaActividad === 0) {
          quincenaActividad = 0
        }
        // Si la actividad tiene quincena 1, no corresponde a una cuota mensual
        if (quincenaActividad === 1) {
          continue
        }
      } else {
        // Para socios quincenales: la quincena debe ser EXACTAMENTE 1 o 2
        // No normalizar null/undefined a 0, deben ser valores explícitos
        if (quincenaActividad === null || quincenaActividad === undefined || quincenaActividad === 0) {
          // Actividad sin quincena definida o mensual, no corresponde a cuota quincenal
          continue
        }
        // Solo aceptar quincena 1 o 2
        if (quincenaActividad !== 1 && quincenaActividad !== 2) {
          continue
        }
      }
      
      if (quincenaCuota === quincenaActividad) {
        actividadesCoincidentes.push(actividad)
      }
    }
    // Si no hay coincidencia y la cuota es Q2: considerar actividades "movidas" (programadas en Q1, no pagadas, y cuota Q1 ya pagada)
    if (actividadesCoincidentes.length === 0 && periodicidadSocio === 'quincenal' && cuota.quincena === 2) {
      const cuotaQ1 = cuotasFiltradas.value.find(c =>
        c.socio_natillera_id === cuota.socio_natillera_id &&
        c.mes === cuota.mes &&
        c.anio === cuota.anio &&
        c.quincena === 1
      )
      const q1Pagada = cuotaQ1 && (cuotaQ1.estado === 'pagada' || (parseFloat(cuotaQ1.valor_pagado || 0) >= parseFloat(cuotaQ1.valor_cuota || 0)))
      if (q1Pagada) {
        const actividadesMovidas = actividadesPeriodoExacto.filter(a =>
          a.quincena_pago === 1 &&
          (a.valor_pendiente || 0) > 0
        )
        if (actividadesMovidas.length > 0) {
          actividadesCoincidentes = actividadesMovidas
        }
      }
    }
    
    // Si no se encontró con la búsqueda optimizada, usar la función helper como fallback (todas las coincidentes)
    if (actividadesCoincidentes.length === 0) {
      actividadesCoincidentes = actividadesPendientes.value.filter(actividad => {
        return actividadCorrespondeACuota(actividad, cuota, actividad.actividad)
      })
    }

    // Guardar IDs de actividades que corresponden a la cuota actual (no se podrán deseleccionar)
    actividadesDeLaCuotaActual.value = new Set(actividadesCoincidentes.map(a => a.id))

    // Marcar automáticamente todas las actividades coincidentes
    if (actividadesCoincidentes.length > 0) {
      actividadesCoincidentes.forEach(a => actividadesSeleccionadas.value.add(a.id))
      return true
    } else {
      actividadesDeLaCuotaActual.value = new Set()
      return false
    }
  } catch (e) {
    console.error('Error cargando actividades pendientes:', e)
    actividadesPendientes.value = []
    actividadesDeLaCuotaActual.value = new Set()
    return false
  } finally {
    cargandoActividades.value = false
  }
}

function cerrarModalRegistrarPagoSelector() {
  modalRegistrarPagoSelector.value = false
  pasoRegistrarPagoSelector.value = 'socio'
  busquedaRegistrarPagoSocio.value = ''
  soloPendientesOMoraRegistrarPago.value = false
  socioNatilleraIdRegistrarPago.value = null
  if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
}

function abrirModalRegistrarPagoSelector() {
  pasoRegistrarPagoSelector.value = 'socio'
  busquedaRegistrarPagoSocio.value = ''
  socioNatilleraIdRegistrarPago.value = null
  modalRegistrarPagoSelector.value = true
}

/*
 * Elegir el socio abre el pago rápido: todas sus cuotas con saldo de cualquier mes, no solo
 * las del periodo que se está viendo. El paso «cuotas del mes» del selector queda sin uso.
 */
function seleccionarSocioRegistrarPago(socioNatilleraId) {
  socioNatilleraIdRegistrarPago.value = socioNatilleraId
  modalPagoRapido.value = true
}

function cerrarPagoRapidoYSelector() {
  modalPagoRapido.value = false
  // El cierre restaura el selector debajo (pila de modales): se cierra también.
  nextTick(() => { if (modalRegistrarPagoSelector.value) cerrarModalRegistrarPagoSelector() })
}

// «Pagar otro valor»: el modal de pago de siempre, apilado sobre el rápido.
function abrirPagoDetalladoDesdeRapido(cuotaId) {
  const cuota = cuotasStore.cuotas.find(c => c.id === cuotaId)
  if (!cuota) {
    notificationStore.error('No se encontró la cuota; recarga la vista.', 'Registrar pago')
    return
  }
  abrirModalPago(cuota)
}

function alPagarRapido({ cuotaIds, historialIds, socio }) {
  modalPagoRapido.value = false
  nextTick(() => {
    if (modalRegistrarPagoSelector.value) cerrarModalRegistrarPagoSelector()
    comprobanteVariasDatos.value = {
      socioNatilleraId: socio?.socioNatilleraId,
      nombre: socio?.nombre || '',
      telefono: socio?.telefono || '',
      cuotaIds,
      // Con los pagos exactos, el comprobante muestra solo lo de esta transacción.
      historialIds: historialIds || []
    }
    modalComprobanteVarias.value = true
  })
}

async function alEliminarPagosMultiples() {
  if (cuotaDetalle.value?.id) {
    const actualizada = cuotasStore.cuotas.find(c => c.id === cuotaDetalle.value.id)
    if (actualizada) cuotaDetalle.value = actualizada
    await cargarHistorialPagosCuota(cuotaDetalle.value.id)
  }
}

function abrirComprobanteVariasDelSocio() {
  const sel = socioCuotasSel.value
  if (!sel) return
  comprobanteVariasDatos.value = {
    socioNatilleraId: sel.socioNatilleraId,
    nombre: sel.socio?.nombre || '',
    telefono: sel.socio?.telefono || '',
    cuotaIds: [],
    desdeSocio: true
  }
  // No se cierra la del socio: useModalStack la oculta y la apila, y «←» o el «atrás»
  // del sistema la devuelven tal como estaba.
  modalComprobanteVarias.value = true
}

/** X del comprobante: cierra todo, también la modal del socio que quedó apilada debajo. */
function cerrarComprobanteVarias() {
  const desdeSocio = !!comprobanteVariasDatos.value?.desdeSocio
  modalComprobanteVarias.value = false
  if (!desdeSocio) return
  nextTick(() => { if (modalCuotasSocio.value) cerrarModalCuotasSocio() })
}

function volverPasoSociosRegistrarPago() {
  pasoRegistrarPagoSelector.value = 'socio'
  socioNatilleraIdRegistrarPago.value = null
}

async function seleccionarCuotaYAbrirModalPago(cuota) {
  // No cerrar el selector: useModalStack lo oculta y lo apila bajo el pago.
  // Al cerrar el pago (X/atrás) se restaura el selector en el paso de cuotas.
  abrirModalPago(cuota)
}

// ── Bloqueo por periodos anteriores sin saldar ───────────────────────────────
// Regla de negocio: no se cobra un periodo mientras el socio arrastre otro
// anterior sin saldar, para que el orden de cobro siga al del calendario y no
// queden huecos difíciles de reconstruir en el cierre. El bloqueo es total: la
// modal de cobro no llega a abrirse, y en su lugar se muestra lo que se debe.

/** Clave de orden temporal de una cuota: fecha límite y, a igualdad, quincena. */
function ordenPeriodoCuota(cuota) {
  const fecha = String(cuota?.fecha_limite || '').substring(0, 10)
  return `${fecha}#${Number(cuota?.quincena) || 0}`
}

/** ¿Queda saldo por cobrar? Cuota más sanción, menos lo abonado. */
function cuotaSinSaldar(cuota) {
  // Medio peso de tolerancia: un redondeo a céntimos no debe bloquear un cobro.
  return getTotalAPagar(cuota) > 0.5
}

/**
 * Cuotas sin saldar agrupadas por socio y ordenadas por periodo.
 *
 * Se indexa una vez para toda la lista en lugar de recorrer el store en cada
 * tarjeta: con treinta socios y dos años de historia, hacerlo por tarjeta serían
 * miles de pasadas sobre el mismo array en cada render.
 */
const cuotasSinSaldarPorSocio = computed(() => {
  const mapa = new Map()
  for (const cuota of cuotasStore.cuotas) {
    if (!cuota.socio_natillera_id || !cuotaSinSaldar(cuota)) continue
    let lista = mapa.get(cuota.socio_natillera_id)
    if (!lista) {
      lista = []
      mapa.set(cuota.socio_natillera_id, lista)
    }
    lista.push(cuota)
  }
  for (const lista of mapa.values()) {
    lista.sort((a, b) => ordenPeriodoCuota(a).localeCompare(ordenPeriodoCuota(b)))
  }
  return mapa
})

/** Cuotas del mismo socio con periodo anterior al de `cuota` que siguen debiendo. */
function obtenerPendientesAnteriores(cuota) {
  if (!cuota?.socio_natillera_id) return []
  const lista = cuotasSinSaldarPorSocio.value.get(cuota.socio_natillera_id)
  if (!lista) return []
  const referencia = ordenPeriodoCuota(cuota)
  const anteriores = []
  // La lista viene ordenada: en cuanto se alcanza el periodo de referencia, lo
  // que queda es igual o posterior y no hace falta seguir recorriendo.
  for (const otra of lista) {
    if (ordenPeriodoCuota(otra) >= referencia) break
    if (otra.id !== cuota.id) anteriores.push(otra)
  }
  return anteriores
}

/**
 * Atrasos por cuota visible (id → nº de periodos anteriores sin saldar).
 * En el template se consulta este mapa en vez de llamar a la función en cada
 * punto donde se pinta: una tarjeta la usaría tres veces por render.
 */
const atrasosPorCuota = computed(() => {
  const mapa = new Map()
  for (const cuota of cuotasFiltradas.value) {
    const cantidad = contarAtrasosAnteriores(cuota)
    if (cantidad > 0) mapa.set(cuota.id, cantidad)
  }
  return mapa
})

/** Cuántos periodos anteriores sin saldar arrastra el socio de esta cuota. */
function contarAtrasosAnteriores(cuota) {
  return obtenerPendientesAnteriores(cuota).length
}

/** Mes y año de una cuota, tomándolos de la fecha límite si no vienen en columnas. */
function mesAnioDeCuota(cuota) {
  const mes = cuota.mes ?? (cuota.fecha_limite ? parseInt(String(cuota.fecha_limite).split('-')[1], 10) : null)
  const anio = cuota.anio ?? (cuota.fecha_limite ? parseInt(String(cuota.fecha_limite).split('-')[0], 10) : null)
  return { mes, anio, quincena: Number(cuota.quincena) || 0 }
}

/**
 * Desglose de lo que se debe en cada periodo atrasado.
 *
 * Las actividades y las cuotas de préstamo solo se cargan en memoria para el mes
 * que está en pantalla (ver cargarActividadesPendientesPorSocio), así que las de
 * los meses anteriores hay que pedirlas aquí. Se consulta solo el socio afectado,
 * no la natillera entera.
 */
async function cargarDetallePendientesAnteriores(cuotas) {
  const filas = cuotas.map(c => {
    const { mes, anio, quincena } = mesAnioDeCuota(c)
    return {
      id: c.id,
      cuota: c,
      mes,
      anio,
      quincena,
      etiquetaMes: getMesLabel(mes),
      etiquetaPeriodo: getPeriodoCuotaLabel(c),
      valorCuota: Math.max(0, (c.valor_cuota || 0) - (c.valor_pagado || 0)),
      sancion: getSancionCuota(c),
      actividades: 0,
      prestamos: 0
    }
  })

  const socioNatilleraId = cuotas[0]?.socio_natillera_id
  if (!socioNatilleraId) return filas

  // Índice periodo → fila, para repartir lo que llegue de la base.
  const porPeriodo = new Map()
  for (const fila of filas) porPeriodo.set(`${fila.mes}-${fila.anio}-${fila.quincena}`, fila)

  /** Suma `valor` en la fila del periodo, emparejando quincena con la cuota. */
  const sumarEnPeriodo = (mes, anio, quincena, campo, valor) => {
    if (valor <= 0 || mes == null || anio == null) return
    const q = Number(quincena) || 0
    const fila = porPeriodo.get(`${mes}-${anio}-${q}`)
    if (fila) { fila[campo] += valor; return }
    // Una cuota mensual absorbe lo que venga sin quincena o marcado como quincenal:
    // el periodo de cobro es el mes completo.
    const mensual = porPeriodo.get(`${mes}-${anio}-0`)
    if (mensual) mensual[campo] += valor
  }

  const [actividadesRes, prestamosRes] = await Promise.all([
    supabase
      .from('socios_actividad')
      .select('valor_asignado, valor_pagado, mes_pago, anio_pago, quincena_pago')
      .eq('socio_natillera_id', socioNatilleraId)
      .in('estado', ['pendiente', 'parcial', 'mora', 'pagada', 'pagado']),
    supabase
      .from('prestamos')
      .select('id')
      .eq('socio_natillera_id', socioNatilleraId)
      .eq('estado', 'activo')
  ])

  for (const sa of actividadesRes.data || []) {
    const pendiente = (parseFloat(sa.valor_asignado) || 0) - (parseFloat(sa.valor_pagado) || 0)
    sumarEnPeriodo(sa.mes_pago, sa.anio_pago, sa.quincena_pago, 'actividades', pendiente)
  }

  const prestamoIds = (prestamosRes.data || []).map(p => p.id)
  if (prestamoIds.length > 0) {
    const { data: plan } = await supabase
      .from('plan_pagos_prestamo')
      .select('valor_cuota, valor_pagado, mes, anio, quincena, pagada')
      .in('prestamo_id', prestamoIds)
    for (const cp of plan || []) {
      if (cp.pagada) continue
      const pendiente = (parseFloat(cp.valor_cuota) || 0) - (parseFloat(cp.valor_pagado) || 0)
      sumarEnPeriodo(cp.mes, cp.anio, cp.quincena, 'prestamos', pendiente)
    }
  }

  return filas
}

/**
 * Periodo de la cuota que se está cobrando, para la cabecera del modal de pago.
 *
 * Importa más de lo que parece: desde el aviso de periodos atrasados se salta a
 * cobrar una cuota de OTRO mes distinto al que está en pantalla. Sin decir cuál,
 * quien cobra creería estar pagando el mes que estaba viendo.
 */
const periodoCuotaSeleccionada = computed(() => {
  const cuota = cuotaSeleccionada.value
  if (!cuota) return ''
  const { mes, anio } = mesAnioDeCuota(cuota)
  const etiqueta = getMesLabel(mes)
  if (!etiqueta) return ''
  const periodo = getPeriodoCuotaLabel(cuota)
  const base = `${etiqueta}${anio ? ' ' + anio : ''}`
  return periodo === 'Mensual' ? base : `${base} · ${periodo}`
})

/** ¿El periodo que se cobra es distinto del que se está viendo en la lista? */
const cobrandoOtroPeriodo = computed(() => {
  const cuota = cuotaSeleccionada.value
  if (!cuota || !mesSeleccionado.value) return false
  const { mes, anio } = mesAnioDeCuota(cuota)
  return mes !== mesSeleccionado.value || anio !== anioMesSeleccionado.value
})

const totalPendientesAnteriores = computed(() =>
  pendientesAnteriores.value.reduce(
    (suma, f) => suma + f.valorCuota + f.sancion + f.actividades + f.prestamos,
    0
  )
)

/** Cierra el aviso y lleva a cobrar el periodo más antiguo de los que se deben. */
function cobrarPrimerPendienteAnterior() {
  const primera = pendientesAnteriores.value[0]?.cuota
  if (!primera) return
  modalPendientesAnteriores.value = false
  cuotaBloqueada.value = null
  // nextTick para que el cierre termine antes de que la pila de modales abra la de cobro.
  nextTick(() => abrirModalPago(primera))
}

async function abrirModalPago(cuota) {
  // El orden de cobro manda: si el socio debe periodos anteriores, no se abre el
  // cobro de este; se muestra qué debe y desde dónde empezar.
  const anteriores = obtenerPendientesAnteriores(cuota)
  if (anteriores.length > 0) {
    cuotaBloqueada.value = cuota
    // Se pinta ya con lo que hay en memoria (cuota y sanción) y el resto se
    // completa al llegar la consulta, en vez de dejar la modal en blanco.
    pendientesAnteriores.value = anteriores.map(c => {
      const { mes, anio, quincena } = mesAnioDeCuota(c)
      return {
        id: c.id, cuota: c, mes, anio, quincena,
        etiquetaMes: getMesLabel(mes),
        etiquetaPeriodo: getPeriodoCuotaLabel(c),
        valorCuota: Math.max(0, (c.valor_cuota || 0) - (c.valor_pagado || 0)),
        sancion: getSancionCuota(c),
        actividades: 0,
        prestamos: 0
      }
    })
    modalPendientesAnteriores.value = true
    cargandoPendientesAnteriores.value = true
    try {
      const filas = await cargarDetallePendientesAnteriores(anteriores)
      // Si mientras tanto se cerró el aviso o se pasó a otra cuota, no pisar nada.
      if (modalPendientesAnteriores.value && cuotaBloqueada.value?.id === cuota.id) {
        pendientesAnteriores.value = filas
      }
    } catch (error) {
      console.error('Error cargando el detalle de periodos pendientes:', error)
    } finally {
      cargandoPendientesAnteriores.value = false
    }
    return
  }

  guardarScrollMain() // mismo instante que el clic, antes de reactividad / useBodyScrollLock
  cuotaSeleccionada.value = cuota
  desplegableYaAbonadoOpen.value = tienePagoParcialCuota(cuota)
  // Valor inicial: solo cuota base (valor_cuota + sanción − ya pagado).
  // Actividades y préstamos se suman después de la carga real.
  const baseCuota = getTotalAPagar(cuota)
  formPago.valor = Math.max(0, baseCuota)
  formPago.tipo_pago = 'efectivo'
  destinoExcedente.value = null
  formPago.aplicaImpuesto4x1000 = false
  actividadesDesplegableAbierto.value = false
  actividadesSeleccionadas.value.clear()
  actividadesDeLaCuotaActual.value = new Set()
  cuotasPrestamosDesplegableAbierto.value = false
  cuotasPrestamosSeleccionadas.value.clear()
  cuotasPrestamosDeLaCuotaActual.value = new Set()

  // Abrir modal de inmediato; las secciones internas ya muestran skeleton via cargandoActividades / cargandoCuotasPrestamos
  hoyISO.value = getCurrentDateISO()
  formPago.fecha_pago = hoyISO.value
  asignarScrollAntesDeAbrirModal() // que applyLock use la posición guardada al hacer clic (evita salto al abrir)
  modalPago.value = true
  nextTick(() => {
    requestAnimationFrame(() => {
      const main = document.querySelector('main')
      if (main && scrollMainAntesModal.value > 0) main.scrollTop = scrollMainAntesModal.value
    })
  })

  try {
    // Asegurar que la sanción de la cuota esté calculada ANTES de fijar el valor a cobrar y el
    // desglose. Una cuota recién en mora por fecha puede no tener valor_multa persistido ni estar
    // aún en sancionesDinamicas (recalcularSancionesMes es fire-and-forget al montar la vista); sin
    // esto el modal omitiría la sanción tanto en el desglose como en el monto de formPago.valor.
    if (
      sancionesActivas.value &&
      !cuota.no_calcular_multa &&
      calcularEstadoRealCuota(cuota, diasGracia.value) === 'mora' &&
      getSancionTotalCuota(cuota) <= 0
    ) {
      await recalcularSancionesMes()
    }

    // Paralelizar cargas independientes
    await Promise.all([
      cargarActividadesPendientes(cuota),
      cargarCuotasPrestamosPendientes(cuota),
    ])
    // Recálculo definitivo: usa las selecciones reales, no la caché.
    await nextTick()
    const totalCuota = getTotalAPagar(cuotaSeleccionada.value)
    const totalActividades = getTotalActividadesSeleccionadas()
    const totalCuotasPrestamos = getTotalCuotasPrestamosSeleccionadas()
    formPago.valor = totalCuota + totalActividades + totalCuotasPrestamos
  } catch (error) {
    console.error('Error al cargar datos del modal de pago:', error)
  }
}

// Función para alternar selección de actividad (las de la cuota actual no se pueden deseleccionar)
function toggleActividadSeleccionada(actividadId) {
  if (actividadesSeleccionadas.value.has(actividadId)) {
    // No permitir quitar la selección a actividades que corresponden a la cuota actual
    if (actividadesDeLaCuotaActual.value.has(actividadId)) return
    actividadesSeleccionadas.value.delete(actividadId)
  } else {
    actividadesSeleccionadas.value.add(actividadId)
  }
  // Actualizar el valor del pago para incluir actividades seleccionadas
  actualizarValorPagoConActividades()
}

// Calcular el total de actividades seleccionadas
function getTotalActividadesSeleccionadas() {
  let total = 0
  actividadesPendientes.value.forEach(actividad => {
    if (actividadesSeleccionadas.value.has(actividad.id)) {
      total += parseFloat(actividad.valor_pendiente || 0)
    }
  })
  return total
}

// Registrar pagos de actividades seleccionadas
async function registrarPagosActividades(valorTotalActividades, tipoPago = null, options = {}) {
  if (!cuotaSeleccionada.value || actividadesSeleccionadas.value.size === 0) return
  
  try {
    // Obtener natillera_id desde la cuota
    let natilleraId = cuotaSeleccionada.value.natillera_id || cuotaSeleccionada.value.socio_natillera?.natillera_id
    
    // Si no está disponible directamente, obtenerlo desde la base de datos
    if (!natilleraId && cuotaSeleccionada.value.socio_natillera_id) {
      try {
        const { data: socioNatillera, error: errorSocio } = await supabase
          .from('socios_natillera')
          .select('natillera_id')
          .eq('id', cuotaSeleccionada.value.socio_natillera_id)
          .single()
        
        if (!errorSocio && socioNatillera) {
          natilleraId = socioNatillera.natillera_id
        }
      } catch (e) {
        console.error('Error obteniendo natillera_id:', e)
      }
    }
    
    if (!natilleraId) {
      console.error('❌ No se pudo obtener natillera_id para registrar utilidades')
      return // No continuar si no tenemos natillera_id
    }
    
    // Obtener las actividades seleccionadas con sus valores pendientes e información de la actividad
    const actividadesParaPagar = actividadesPendientes.value
      .filter(a => actividadesSeleccionadas.value.has(a.id))
      .map(a => ({
        id: a.id,
        actividad_id: a.actividad_id,
        actividad: a.actividad, // Incluir información completa de la actividad
        valor_pendiente: a.valor_pendiente,
        valor_pagado_actual: a.valor_pagado || 0,
        valor_asignado: a.valor_asignado || 0
      }))
    
    await pagarActividadesDeCuota({
      natilleraId,
      actividades: actividadesParaPagar,
      valorTotal: valorTotalActividades,
      tipoPago,
      options
    })
  } catch (error) {
    console.error('Error registrando pagos de actividades:', error)
  }
}

// Registrar pagos de cuotas de préstamos seleccionadas. Devuelve líneas con monto aplicado por cuota (para comprobante).
async function registrarPagosCuotasPrestamos(valorTotalCuotasPrestamos, tipoPago = null, options = {}) {
  if (!cuotaSeleccionada.value || cuotasPrestamosSeleccionadas.value.size === 0) return []

  // Datos de socio y natillera para registrar en las filas
  const nombreSocio = cuotaSeleccionada.value?.socio_natillera?.socio?.nombre
    || cuotaSeleccionada.value?.socio_natillera?.nombre
    || null
  const nombreNatillera = natilleraNombre.value || null

  // Obtener las cuotas de préstamos seleccionadas con sus valores pendientes
  const cuotasPrestamosParaPagar = cuotasPrestamosPendientes.value
    .filter(cp => cuotasPrestamosSeleccionadas.value.has(cp.id))
    .map(cp => ({
      id: cp.id,
      prestamo_id: cp.prestamo_id,
      numero_cuota: cp.numero_cuota,
      valor_cuota: cp.valor_cuota,
      valor_pagado_actual: cp.valor_pagado || 0,
      valor_pagado_efectivo_actual: parseFloat(cp.valor_pagado_efectivo) || 0,
      valor_pagado_transferencia_actual: parseFloat(cp.valor_pagado_transferencia) || 0,
      valor_pendiente: cp.valor_pendiente,
      mora: moraCuotaPrestamo(cp),
      fecha_proyectada: cp.fecha_proyectada
    }))

  return pagarCuotasPrestamoDeCuota({
    cuotaId: cuotaSeleccionada.value.id,
    natilleraId: id,
    nombreSocio,
    nombreNatillera,
    cuotasPrestamo: cuotasPrestamosParaPagar,
    valorTotal: valorTotalCuotasPrestamos,
    tipoPago,
    options
  })
}

async function cargarCuotasPrestamosPendientes(cuota) {
  if (!cuota || !cuota.socio_natillera_id) {
    cuotasPrestamosPendientes.value = []
    return
  }

  cargandoCuotasPrestamos.value = true
  try {
    // Obtener préstamos del socio que no estén completamente pagados
    const { data: prestamos, error: errorPrestamos } = await supabase
      .from('prestamos')
      .select('id, monto, periodicidad')
      .eq('socio_natillera_id', cuota.socio_natillera_id)
      .eq('estado', 'activo')

    if (errorPrestamos) {
      console.error('❌ Error cargando préstamos:', errorPrestamos)
      cuotasPrestamosPendientes.value = []
      return
    }

    if (!prestamos || prestamos.length === 0) {
      cuotasPrestamosPendientes.value = []
      return
    }

    // Obtener todas las cuotas de préstamos pendientes
    const prestamoIds = prestamos.map(p => p.id)
    const { data: planPagos, error: errorPlanPagos } = await supabase
      .from('plan_pagos_prestamo')
      .select('id, prestamo_id, numero_cuota, valor_cuota, valor_pagado, valor_pagado_efectivo, valor_pagado_transferencia, capital, fecha_proyectada')
      .in('prestamo_id', prestamoIds)
      .eq('pagada', false)
      .order('fecha_proyectada', { ascending: true })

    if (errorPlanPagos) {
      cuotasPrestamosPendientes.value = []
      return
    }

    if (!planPagos || planPagos.length === 0) {
      cuotasPrestamosPendientes.value = []
      return
    }

    // Obtener información de los préstamos para cada cuota
    const prestamosMap = new Map(prestamos.map(p => [p.id, p]))

    // Procesar las cuotas y determinar cuáles están programadas para el período actual
    const mesActual = cuota.mes
    const anioActual = cuota.anio
    const quincenaActual = cuota.quincena

    const cuotasProcesadas = planPagos.map(cuotaPrestamo => {
      const prestamo = prestamosMap.get(cuotaPrestamo.prestamo_id)
      const fechaProyectada = new Date(cuotaPrestamo.fecha_proyectada)
      const mesProyectado = fechaProyectada.getMonth() + 1
      const anioProyectado = fechaProyectada.getFullYear()
      
      // Determinar la quincena proyectada según la periodicidad del préstamo
      let quincenaProyectada = null
      if (prestamo && prestamo.periodicidad === 'quincenal') {
        const dia = fechaProyectada.getDate()
        quincenaProyectada = dia <= 15 ? 1 : 2
      } else {
        // Para préstamos mensuales, la quincena es 0 o null
        quincenaProyectada = 0
      }

      // Verificar si está programada para el período actual
      const estaProgramada = estaCuotaPrestamoProgramadaParaPeriodo(
        mesProyectado,
        anioProyectado,
        quincenaProyectada,
        mesActual,
        anioActual,
        quincenaActual
      )

      const valorPendiente = parseFloat(cuotaPrestamo.valor_cuota || 0) - parseFloat(cuotaPrestamo.valor_pagado || 0)

      return {
        ...cuotaPrestamo,
        prestamo,
        mes_proyectado: mesProyectado,
        anio_proyectado: anioProyectado,
        quincena_proyectada: quincenaProyectada,
        valor_pendiente: Math.max(0, valorPendiente),
        esta_programada: estaProgramada
      }
    })

    cuotasPrestamosPendientes.value = cuotasProcesadas

    // Marcar las cuotas que están programadas para el período actual
    cuotasProcesadas.forEach(cuotaPrestamo => {
      if (cuotaPrestamo.esta_programada) {
        cuotasPrestamosDeLaCuotaActual.value.add(cuotaPrestamo.id)
        cuotasPrestamosSeleccionadas.value.add(cuotaPrestamo.id)
      }
    })

    // Actualizar el valor del pago si hay cuotas programadas
    if (cuotasPrestamosSeleccionadas.value.size > 0) {
      await nextTick()
      actualizarValorPagoConCuotasPrestamos()
    }
  } catch {
    cuotasPrestamosPendientes.value = []
  } finally {
    cargandoCuotasPrestamos.value = false
  }
}

// Función para determinar si una cuota de préstamo está programada para el período actual
// o anteriores que sigan pendientes (la deuda se acumula en la tarjeta natillera del período actual).
function estaCuotaPrestamoProgramadaParaPeriodo(
  mesProyectado,
  anioProyectado,
  quincenaProyectada,
  mesActual,
  anioActual,
  quincenaActual
) {
  // Convertir cada período a un ordinal según su "último día cubierto":
  //   Q1 → 0 (primera quincena del mes, hasta día 15)
  //   Q2 o mensual (0/null) → 1 (hasta fin de mes)
  // Ordinal = anio * 24 + (mes - 1) * 2 + (Q1 ? 0 : 1)
  const ordinal = (anio, mes, quincena) => {
    if (anio == null || mes == null) return null
    const q = quincena === 1 ? 0 : 1
    return anio * 24 + (mes - 1) * 2 + q
  }
  const ordProyectado = ordinal(anioProyectado, mesProyectado, quincenaProyectada)
  const ordActual = ordinal(anioActual, mesActual, quincenaActual)
  if (ordProyectado == null || ordActual == null) return false
  // La cuota de préstamo está "programada" si su período proyectado es <= el período de la cuota natillera
  return ordProyectado <= ordActual
}

// Helpers de período de cuota natillera (último día cubierto y ordinal para ordenar).
function ultimoDiaCubiertoCuotaNatillera(cn) {
  let mes = cn.mes
  let anio = cn.anio
  if ((mes == null || anio == null) && cn.fecha_limite) {
    const partes = String(cn.fecha_limite).split('-')
    if (partes.length >= 2) {
      anio = parseInt(partes[0], 10)
      mes = parseInt(partes[1], 10)
    }
  }
  if (mes == null || anio == null) return null
  if (cn.quincena === 1) return new Date(anio, mes - 1, 15, 23, 59, 59, 999)
  // Quincena 2 o mensual (0/null): hasta fin de mes
  return new Date(anio, mes, 0, 23, 59, 59, 999)
}

function ordinalPeriodoCuotaNatillera(cn) {
  let mes = cn.mes
  let anio = cn.anio
  if ((mes == null || anio == null) && cn.fecha_limite) {
    const partes = String(cn.fecha_limite).split('-')
    if (partes.length >= 2) {
      anio = parseInt(partes[0], 10)
      mes = parseInt(partes[1], 10)
    }
  }
  if (mes == null || anio == null) return Number.POSITIVE_INFINITY
  const q = cn.quincena === 1 ? 0 : 1 // Q1 < Q2/mensual del mismo mes
  return anio * 24 + (mes - 1) * 2 + q
}

// Cargar total de cuotas de préstamos pendientes por periodo para todas las cuotas visibles (tarjetas programadas, pendientes, etc.)
// Cada cuota de préstamo pendiente se acumula en la PRIMERA tarjeta natillera del socio cuyo período cubra o sea
// posterior a la fecha proyectada. Así, las cuotas de préstamos de períodos pasados que sigan pendientes se muestran
// en la siguiente tarjeta del socio en lugar de quedar invisibles.
async function cargarCuotasPrestamosPendientesParaLista() {
  const vaciarMaps = () => {
    cuotasPrestamosPendientesPorPeriodo.value = new Map()
    cuotasPrestamosAbonadoPorPeriodo.value = new Map()
  }
  const cuotas = cuotasFiltradas.value
  if (!cuotas || cuotas.length === 0) {
    vaciarMaps()
    return
  }
  const sociosUnicos = [...new Set(cuotas.map(c => c.socio_natillera_id).filter(Boolean))]
  if (sociosUnicos.length === 0) {
    vaciarMaps()
    return
  }
  try {
    const { data: prestamos, error: errP } = await supabase
      .from('prestamos')
      .select('id, socio_natillera_id, periodicidad')
      .in('socio_natillera_id', sociosUnicos)
      .eq('estado', 'activo')
    if (errP || !prestamos?.length) {
      vaciarMaps()
      return
    }
    const prestamoIds = prestamos.map(p => p.id)
    const prestamosMap = new Map(prestamos.map(p => [p.id, p]))
    const { data: planPagos, error: errPlan } = await supabase
      .from('plan_pagos_prestamo')
      .select('id, prestamo_id, valor_cuota, valor_pagado, fecha_proyectada, fecha_pago, mes, anio, quincena, pagada, cuota_id')
      .in('prestamo_id', prestamoIds)
    if (errPlan) {
      vaciarMaps()
      return
    }
    if (!planPagos?.length) {
      vaciarMaps()
      return
    }

    // Agrupar y ordenar tarjetas natillera visibles por socio (ASC por período).
    // Además, indexar por período exacto para localizar rápido la tarjeta del período de pago.
    const tarjetasPorSocio = new Map()
    const tarjetasPorSocioYPeriodo = new Map()
    for (const cn of cuotas) {
      if (!cn.socio_natillera_id) continue
      const arr = tarjetasPorSocio.get(cn.socio_natillera_id) || []
      arr.push(cn)
      tarjetasPorSocio.set(cn.socio_natillera_id, arr)
      if (cn.mes != null && cn.anio != null) {
        const k = `${cn.socio_natillera_id}-${cn.mes}-${cn.anio}-${cn.quincena ?? 0}`
        tarjetasPorSocioYPeriodo.set(k, cn)
      }
    }
    for (const arr of tarjetasPorSocio.values()) {
      arr.sort((a, b) => ordinalPeriodoCuotaNatillera(a) - ordinalPeriodoCuotaNatillera(b))
    }

    const totalesPendiente = new Map()
    const totalesAbonado = new Map()

    // Tarjeta (cuota natillera) por id, para colgar cada abono de la cuota que lo originó.
    const tarjetaKeyPorId = new Map()
    for (const arr of tarjetasPorSocio.values()) {
      for (const t of arr) {
        if (t.id && t.mes != null && t.anio != null) {
          tarjetaKeyPorId.set(t.id, `${t.socio_natillera_id}-${t.mes}-${t.anio}-${t.quincena ?? 0}`)
        }
      }
    }

    for (const cp of planPagos) {
      const prestamo = prestamosMap.get(cp.prestamo_id)
      if (!prestamo) continue
      const fechaProyectada = new Date(cp.fecha_proyectada)
      if (isNaN(fechaProyectada.getTime())) continue
      const valorCuota = parseFloat(cp.valor_cuota) || 0
      const valorPagado = parseFloat(cp.valor_pagado) || 0
      const valorPendiente = Math.max(0, valorCuota - valorPagado)

      // PENDIENTE: se acumula a la primera tarjeta natillera del socio cuyo último día cubierto >= fecha proyectada.
      if (valorPendiente > 0) {
        const tarjetas = tarjetasPorSocio.get(prestamo.socio_natillera_id) || []
        let tarjetaAbsorbedora = null
        for (const t of tarjetas) {
          const fin = ultimoDiaCubiertoCuotaNatillera(t)
          if (fin && fin >= fechaProyectada) {
            tarjetaAbsorbedora = t
            break
          }
        }
        if (tarjetaAbsorbedora && tarjetaAbsorbedora.mes != null && tarjetaAbsorbedora.anio != null) {
          const key = `${tarjetaAbsorbedora.socio_natillera_id}-${tarjetaAbsorbedora.mes}-${tarjetaAbsorbedora.anio}-${tarjetaAbsorbedora.quincena ?? 0}`
          totalesPendiente.set(key, (totalesPendiente.get(key) || 0) + valorPendiente)
        }
      }

      // ABONADO: solo lo que se pagó DESDE una cuota natillera (plan.cuota_id), y en esa
      // cuota exacta. Antes se asignaba por período de pago, y así un abono hecho desde el
      // módulo de Préstamos aparecía como «préstamo pagado» en la tarjeta de la cuota del
      // mes: un pago que la cuota nunca recibió. Sin enlace, no se muestra.
      if (valorPagado > 0 && cp.cuota_id) {
        const keyPago = tarjetaKeyPorId.get(cp.cuota_id)
        if (keyPago) totalesAbonado.set(keyPago, (totalesAbonado.get(keyPago) || 0) + valorPagado)
      }
    }
    cuotasPrestamosPendientesPorPeriodo.value = totalesPendiente
    cuotasPrestamosAbonadoPorPeriodo.value = totalesAbonado
  } catch (e) {
    console.error('Error cargando cuotas de préstamos pendientes para lista:', e)
    vaciarMaps()
  }
}

// Función para alternar selección de cuota de préstamo (incluidas las del período actual, que también se pueden deseleccionar)
function toggleCuotaPrestamoSeleccionada(cuotaPrestamoId) {
  if (cuotasPrestamosSeleccionadas.value.has(cuotaPrestamoId)) {
    cuotasPrestamosSeleccionadas.value.delete(cuotaPrestamoId)
  } else {
    cuotasPrestamosSeleccionadas.value.add(cuotaPrestamoId)
  }
  // Actualizar el valor del pago para incluir cuotas de préstamos seleccionadas
  actualizarValorPagoConCuotasPrestamos()
}

// Calcular el total de cuotas de préstamos seleccionadas
function getTotalCuotasPrestamosSeleccionadas() {
  let total = 0
  cuotasPrestamosPendientes.value.forEach(cuotaPrestamo => {
    if (cuotasPrestamosSeleccionadas.value.has(cuotaPrestamo.id)) {
      // Lo que falta de la cuota + su mora a la fecha del pago (se cobra primero la mora)
      total += parseFloat(cuotaPrestamo.valor_pendiente || 0) + moraCuotaPrestamo(cuotaPrestamo)
    }
  })
  return total
}

/*
 * Mora de una cuota de préstamo a la fecha de pago del modal, con las reglas de Préstamos
 * (capital pendiente × tasa de mora/30 × días tras la gracia). Antes el modal cobraba solo
 * lo que faltaba de la cuota: la mora no se veía ni se cobraba desde aquí.
 */
function moraCuotaPrestamo(cuotaPrestamo) {
  if (!cuotaPrestamo) return 0
  const { tasaMora, diasGracia: graciaPrestamo } = reglasMoraNatillera(natilleraConfigCache || {})
  if (!(tasaMora > 0)) return 0
  const corte = parseDateLocal(formPago.fecha_pago || getCurrentDateISO())
  return Math.round(calcularMoraCuota(cuotaPrestamo, tasaMora, corte, graciaPrestamo))
}

// Actualizar el valor del pago cuando se seleccionan/deseleccionan cuotas de préstamos
function actualizarValorPagoConCuotasPrestamos() {
  if (!cuotaSeleccionada.value) return
  
  const totalCuota = getTotalAPagar(cuotaSeleccionada.value)
  const totalActividades = getTotalActividadesSeleccionadas()
  const totalCuotasPrestamos = getTotalCuotasPrestamosSeleccionadas()
  
  // Valor neto a obligaciones (en transferencia el 4×1000 es opcional vía checkbox)
  const O = totalCuota + totalActividades + totalCuotasPrestamos
  formPago.valor = O
}

// Función para obtener el total a pagar incluyendo actividades y cuotas de préstamos seleccionadas
function getTotalAPagarConActividades(cuota) {
  const totalCuota = getTotalAPagar(cuota)
  const totalActividades = getTotalActividadesSeleccionadas()
  const totalCuotasPrestamos = getTotalCuotasPrestamosSeleccionadas()
  return totalCuota + totalActividades + totalCuotasPrestamos
}

// Cambiar la fecha del pago cambia la sanción (y la mora de préstamos), y con ella el total:
// el valor se iguala al nuevo total. Antes solo se recortaba si se pasaba, así que al elegir
// una fecha con más sanción el campo se quedaba con el valor viejo, por debajo del total.
watch(() => formPago.fecha_pago, () => {
  if (modalPago.value && cuotaSeleccionada.value) actualizarValorPagoConCuotasPrestamos()
})

// Actualizar la función existente para incluir cuotas de préstamos
function actualizarValorPagoConActividades() {
  if (!cuotaSeleccionada.value) return
  
  const totalCuota = getTotalAPagar(cuotaSeleccionada.value)
  const totalActividades = getTotalActividadesSeleccionadas()
  const totalCuotasPrestamos = getTotalCuotasPrestamosSeleccionadas()
  
  const O = totalCuota + totalActividades + totalCuotasPrestamos
  // Si hay actividades o cuotas de préstamos seleccionadas, actualizar el valor automáticamente
  if (totalActividades > 0 || totalCuotasPrestamos > 0) {
    formPago.valor = O
  } else {
    if (formPago.tipo_pago === 'transferencia') {
      if ((formPago.valor || 0) > totalCuota) {
        formPago.valor = totalCuota
      }
    } else if (formPago.valor > totalCuota) {
      formPago.valor = totalCuota
    }
  }
}

function abrirModalHistorialAjustes(cuota) {
  cuotaSeleccionada.value = cuota
  modalHistorialAjustes.value = true
}

// Función para parsear y formatear las anotaciones de ajuste
function obtenerAjustesFormateados(cuota) {
  if (!cuota || !cuota.descripcion) return []
  
  const descripcion = cuota.descripcion
  const partes = descripcion.split('|').map(p => p.trim())
  
  // Filtrar solo las partes que son anotaciones de ajuste
  const anotaciones = partes.filter(parte => 
    parte.includes('Ajuste de valor') || parte.includes('Cuota ajustada')
  )
  
  return anotaciones.map(anotacion => {
    const ajuste = {
      fecha: null,
      valorAnterior: null,
      valorNuevo: null,
      valorPagado: null,
      pendiente: null,
      diferencia: 0,
      tipo: null
    }
    
    // Extraer fecha (formato: DD/MM/YYYY)
    const fechaMatch = anotacion.match(/\((\d{2}\/\d{2}\/\d{4})\)/)
    if (fechaMatch) {
      ajuste.fecha = fechaMatch[1]
    }
    
    // Extraer valores según el tipo de ajuste
    if (anotacion.includes('Ajuste de valor')) {
      ajuste.tipo = 'ajuste'
      // Formato: "Ajuste de valor: Cuota original $X → $Y. Pagado: $Z (fecha)"
      // o "Ajuste de valor: Cuota original $X → $Y. Pagado: $Z, Pendiente: $W (fecha)"
      // o "Ajuste de valor: Cuota original $X → $Y (fecha)"
      
      const valorAnteriorMatch = anotacion.match(/original \$([\d.,]+)/)
      const valorNuevoMatch = anotacion.match(/→ \$([\d.,]+)/)
      const valorPagadoMatch = anotacion.match(/Pagado: \$([\d.,]+)/)
      const pendienteMatch = anotacion.match(/Pendiente: \$([\d.,]+)/)
      
      if (valorAnteriorMatch) {
        const valorStr = valorAnteriorMatch[1].replace(/\./g, '').replace(',', '.')
        ajuste.valorAnterior = parseFloat(valorStr) || 0
      }
      if (valorNuevoMatch) {
        const valorStr = valorNuevoMatch[1].replace(/\./g, '').replace(',', '.')
        ajuste.valorNuevo = parseFloat(valorStr) || 0
      }
      if (valorPagadoMatch) {
        const valorStr = valorPagadoMatch[1].replace(/\./g, '').replace(',', '.')
        ajuste.valorPagado = parseFloat(valorStr) || 0
      }
      if (pendienteMatch) {
        const valorStr = pendienteMatch[1].replace(/\./g, '').replace(',', '.')
        ajuste.pendiente = parseFloat(valorStr) || 0
      }
    } else if (anotacion.includes('Cuota ajustada')) {
      ajuste.tipo = 'ajustada'
      // Formato: "Cuota ajustada: Valor original $X → $Y. Pendiente: $Z (fecha)"
      
      const valorAnteriorMatch = anotacion.match(/original \$([\d.,]+)/)
      const valorNuevoMatch = anotacion.match(/→ \$([\d.,]+)/)
      const pendienteMatch = anotacion.match(/Pendiente: \$([\d.,]+)/)
      
      if (valorAnteriorMatch) {
        const valorStr = valorAnteriorMatch[1].replace(/\./g, '').replace(',', '.')
        ajuste.valorAnterior = parseFloat(valorStr) || 0
      }
      if (valorNuevoMatch) {
        const valorStr = valorNuevoMatch[1].replace(/\./g, '').replace(',', '.')
        ajuste.valorNuevo = parseFloat(valorStr) || 0
      }
      if (pendienteMatch) {
        const valorStr = pendienteMatch[1].replace(/\./g, '').replace(',', '.')
        ajuste.pendiente = parseFloat(valorStr) || 0
      }
    }
    
    // Calcular diferencia
    if (ajuste.valorAnterior !== null && ajuste.valorNuevo !== null) {
      ajuste.diferencia = ajuste.valorNuevo - ajuste.valorAnterior
    }
    
    return ajuste
  }).reverse() // Mostrar el más reciente primero
}

async function abrirModalEditar(cuota) {
  const { data: historial, error: errorHistorial } = await supabase
    .from('historial_pagos_cuota')
    .select('*')
    .eq('cuota_id', cuota.id)
  // Sin el historial no se sabe cuánto fue a préstamos, y el total saldría incompleto.
  if (errorHistorial) {
    notificationStore.error('No se pudieron cargar los pagos de esta cuota. Intenta de nuevo.', 'Editar pago')
    return
  }

  cuotaEditando.value = cuota
  formEditarCuota.tipo_pago = cuota.tipo_pago || 'efectivo'
  formEditarCuota.fecha_pago = formatDateToLocalISO(cuota.fecha_pago) || getCurrentDateISO()
  otrosConceptosEditar.value = otrosConceptosDeCuota(cuota, historial || [])
  formEditarCuota.valor = (Number(cuota.valor_pagado) || 0) + otrosConceptosEditar.value.total

  await Promise.all([
    cargarActividadesPagadasEditar(historial || []),
    cargarCuotasPrestamosPagadasEditar(historial || [])
  ])

  const sumGmfHist = (historial || []).reduce((suma, fila) => suma + leerImpuesto4x1000DesdeHistorial(fila), 0)
  impuesto4x1000AnteriorEditar.value = sumGmfHist
  formEditarCuota.aplicaImpuesto4x1000 =
    (cuota.tipo_pago || 'efectivo') === 'transferencia' && sumGmfHist > 0

  modalEditarCuota.value = true
}

function getTotalActividadesPagadasEditar() {
  return otrosConceptosEditar.value.actividades
}

function getTotalCuotasPrestamosPagadasEditar() {
  return otrosConceptosEditar.value.prestamos
}

/*
 * Las dos listas del modal son informativas y salen del detalle de los pagos de ESTA cuota.
 * Antes se buscaban por mes, y mostraban también lo pagado con la otra quincena. Los pagos
 * antiguos no guardaron detalle: solo se ve su total.
 */
async function cargarActividadesPagadasEditar(historial) {
  actividadesPagadasEditar.value = []
  const pagado = new Map()
  for (const linea of historial.flatMap(h => (Array.isArray(h.detalle_actividades) ? h.detalle_actividades : []))) {
    if (!linea?.socio_actividad_id) continue
    pagado.set(linea.socio_actividad_id, (pagado.get(linea.socio_actividad_id) || 0) + (Number(linea.valor) || 0))
  }
  if (pagado.size === 0) return
  const { data, error } = await supabase
    .from('socios_actividad')
    .select('*, actividad:actividades(*)')
    .in('id', [...pagado.keys()])
  if (error) {
    console.error('Error cargando actividades pagadas:', error)
    return
  }
  actividadesPagadasEditar.value = (data || []).map(sa => ({ ...sa, valor_pagado: pagado.get(sa.id) }))
}

async function cargarCuotasPrestamosPagadasEditar(historial) {
  cuotasPrestamosPagadasEditar.value = []
  const pagado = new Map()
  const prestamoIds = new Set()
  for (const linea of historial.flatMap(h => (Array.isArray(h.detalle_cuotas_prestamo) ? h.detalle_cuotas_prestamo : []))) {
    if (!linea?.prestamo_id) continue
    prestamoIds.add(linea.prestamo_id)
    const clave = `${linea.prestamo_id}-${linea.numero_cuota}`
    // La mora va aparte de `valor`, pero también salió de este pago
    pagado.set(clave, (pagado.get(clave) || 0) + (Number(linea.valor) || 0) + (Number(linea.mora) || 0))
  }
  if (prestamoIds.size === 0) return
  const { data, error } = await supabase
    .from('plan_pagos_prestamo')
    .select('*')
    .in('prestamo_id', [...prestamoIds])
  if (error) {
    console.error('Error cargando cuotas de préstamos pagadas:', error)
    return
  }
  cuotasPrestamosPagadasEditar.value = (data || [])
    .filter(cp => pagado.has(`${cp.prestamo_id}-${cp.numero_cuota}`))
    .map(cp => ({ ...cp, valor_pagado: pagado.get(`${cp.prestamo_id}-${cp.numero_cuota}`) }))
}


// Periodicidad de la natillera actual
const periodicidadNatillera = computed(() => {
  return natillerasStore.natilleraActual?.periodicidad || 'mensual'
})

// ---- Editar socio desde Cuotas (mismo formulario y regla que Socios) ----
const { guardarEdicionSocio } = useEditarSocio()
const formSocio = reactive(formularioSocioVacio())
const socioEnEdicion = ref(null)
const guardandoSocio = ref(false)
const errorSocio = ref('')
const errorTelefonoDuplicadoSocio = ref(false)
const telefonoTocadoSocio = ref(false)
const abriendoEdicionSocio = ref(false)
// Texto del paso mientras se cambia la periodicidad; vacío = sin caja de carga.
const progresoEdicionSocio = ref('')

// Editar datos del socio es del módulo Socios: tener «gestionar» en Cuotas no alcanza.
const puedeEditarSocios = computed(() => permisosNat.puedeGestionar('socios'))

async function abrirEditarSocio(socioNatilleraId) {
  if (!socioNatilleraId || abriendoEdicionSocio.value) return
  abriendoEdicionSocio.value = true
  try {
    // Se trae fresco: la cuota agrupada no tiene todos los datos (documento, correo).
    const sn = await cargarSocioNatillera(socioNatilleraId)
    if (!sn) {
      notificationStore.error('No se encontró el socio', 'Editar socio')
      return
    }
    if (!natillerasStore.natilleraActual || natillerasStore.natilleraActual.id !== id) {
      await natillerasStore.fetchNatillera(id)
    }
    socioEnEdicion.value = sn
    Object.assign(formSocio, formularioDesdeSocio(sn))
    errorSocio.value = ''
    errorTelefonoDuplicadoSocio.value = false
    // Al editar se avisa de una vez si el número guardado no es un celular válido.
    telefonoTocadoSocio.value = true
    modalEditarSocio.value = true
  } catch (e) {
    notificationStore.error(e?.message || 'No se pudo abrir el socio', 'Editar socio')
  } finally {
    abriendoEdicionSocio.value = false
  }
}

function cerrarModalEditarSocio() {
  if (guardandoSocio.value) return
  modalEditarSocio.value = false
  socioEnEdicion.value = null
  errorSocio.value = ''
  errorTelefonoDuplicadoSocio.value = false
  telefonoTocadoSocio.value = false
  if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
}

async function guardarSocioEditado() {
  const sn = socioEnEdicion.value
  if (!sn) return
  const datos = { ...formSocio }
  const cambiaPeriodicidad = (sn.periodicidad || 'mensual') !== (datos.periodicidad || 'mensual')
  errorSocio.value = ''
  errorTelefonoDuplicadoSocio.value = false
  guardandoSocio.value = true
  try {
    const resultado = await guardarEdicionSocio({
      natilleraId: id,
      socioNatillera: sn,
      datos,
      alProgreso: paso => {
        if (!cambiaPeriodicidad) return
        if (paso.mensaje) progresoEdicionSocio.value = paso.mensaje
      }
    })
    if (!resultado.ok) {
      errorTelefonoDuplicadoSocio.value = !!resultado.telefonoDuplicado
      errorSocio.value = resultado.error || 'No se pudieron guardar los cambios'
      return
    }
    // Nombre, avatar o valor de cuota se ven en la lista: se recarga siempre.
    await cuotasStore.fetchCuotasNatillera(id)
    guardandoSocio.value = false
    cerrarModalEditarSocio()
    notificationStore.success(
      cambiaPeriodicidad
        ? `Periodicidad de ${datos.nombre} actualizada: ${resultado.cuotasGeneradas || 0} cuotas generadas`
        : `Los datos de ${datos.nombre} han sido actualizados correctamente`,
      'Cambios guardados',
      3000
    )
  } finally {
    guardandoSocio.value = false
    progresoEdicionSocio.value = ''
  }
}

function seleccionarValorPago(event) {
  const input = event?.target || inputValorPagoRef.value
  if (!input || typeof input.select !== 'function') return
  
  // Seleccionar el texto del input
  setTimeout(() => input.select(), 0)
  
  // Hacer scroll para mantener el campo visible cuando aparece el teclado en móvil
  // Usamos nextTick para asegurar que el DOM esté actualizado
  nextTick(() => {
    // Delay para que el teclado aparezca primero en móvil
    setTimeout(() => {
      // Detectar si es móvil (pantalla pequeña o touch)
      const isMobile = window.innerWidth <= 768 || 'ontouchstart' in window
      
      if (isMobile) {
        // Primero hacer scrollIntoView para llevar el input a la vista
        input.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
          inline: 'nearest'
        })
        
        // Luego, después de un delay adicional, ajustar la posición considerando el teclado
        setTimeout(() => {
          // Usar Visual Viewport API si está disponible (más preciso)
          const viewport = window.visualViewport || window
          const viewportHeight = viewport.height || window.innerHeight
          const inputRect = input.getBoundingClientRect()
          
          // Altura estimada del teclado
          const estimatedKeyboardHeight = window.visualViewport 
            ? Math.max(window.innerHeight - viewportHeight, 250)
            : 300
          
          // Calcular el espacio disponible sobre el teclado
          const availableHeight = viewportHeight
          const desiredTop = 80 // Posición deseada desde arriba (80px de padding)
          
          // Si el input está muy abajo o dentro del área del teclado
          if (inputRect.top > (availableHeight - estimatedKeyboardHeight) || inputRect.top < desiredTop) {
            const currentScroll = window.pageYOffset || document.documentElement.scrollTop
            const inputTopRelative = inputRect.top + currentScroll
            const targetScroll = inputTopRelative - desiredTop
            
            window.scrollTo({
              top: Math.max(0, targetScroll),
              behavior: 'smooth'
            })
          }
        }, 500) // Delay adicional después del scrollIntoView inicial
      } else {
        // En desktop, usar scrollIntoView normal
        input.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
          inline: 'nearest'
        })
      }
    }, 300) // Delay inicial para dar tiempo al teclado
  })
}


// Manejar input del valor de la cuota en edición
function handleValorPagoEditarInput(event) {
  const valor = event.target.value.replace(/\./g, '').replace(/[^\d]/g, '')
  if (valor === '') {
    formEditarCuota.valor = 0
  } else {
    const numero = parseInt(valor, 10)
    if (!isNaN(numero) && numero >= 0) {
      formEditarCuota.valor = numero
    }
  }
}

function seleccionarValorPagoEditar(event) {
  const input = event?.target
  if (!input || typeof input.select !== 'function') return
  
  // Seleccionar el texto del input
  setTimeout(() => input.select(), 0)
}

async function guardarEdicionCuota() {
  if (!cuotaEditando.value) return
  
  try {
    const nuevoValor = formEditarCuota.valor || 0
    const nuevoImpuestoGmfEditar =
      (formEditarCuota.tipo_pago || 'efectivo') === 'transferencia' && formEditarCuota.aplicaImpuesto4x1000
        ? calcularImpuesto4x1000(Math.max(0, Math.floor(Number(nuevoValor) || 0)))
        : 0
    const valorCuota = cuotaEditando.value.valor_cuota || 0
    const tienePagoParcial = cuotaEditando.value.valor_pagado && cuotaEditando.value.valor_pagado > 0
    const estaPagada = (cuotaEditando.value.estadoReal || cuotaEditando.value.estado) === 'pagada'
    const valorPagadoAnterior = cuotaEditando.value.valor_pagado || 0
    // Los mismos montos con los que se armó el total al abrir el modal
    const otros = otrosConceptosEditar.value
    const valorTotalAnterior = Number(valorPagadoAnterior) + otros.total

    // Declarar variables de código de comprobante fuera del bloque condicional
    let nuevoCodigoComprobante = null
    const codigoAnterior = cuotaEditando.value.codigo_comprobante
    let nuevoValorPagado = nuevoValor // Declarar fuera del bloque para que esté disponible después
    let valorCambio = false // Declarar fuera del bloque para que esté disponible después
    
    let datosActualizar = {}

    /*
     * El campo del modal es «Valor pagado», pero sin abono al ahorro la rama de abajo lo
     * guarda como VALOR DE LA CUOTA. Con sanción, actividades o préstamo ya pagados en ella,
     * quien corrige escribe lo que se pagó y la cuota queda valiendo eso (pasó: una cuota de
     * $75.000 quedó en $5.500 y desapareció de la vista). En ese caso no se toca nada: esos
     * pagos se corrigen eliminándolos y registrándolos de nuevo.
     */
    if (!tienePagoParcial && !estaPagada && valorTotalAnterior > 0) {
      notificationStore.warning(
        'Esta cuota no tiene abono al ahorro, solo pagos de sanción, actividades o préstamo. Para corregirlos, elimina el pago desde «Comprobante de varias cuotas» y regístralo de nuevo.',
        'Editar cuota',
        8000
      )
      return
    }

    // Si hay un pago parcial o la cuota está pagada, actualizar valor_pagado (reemplazar, no sumar)
    if (tienePagoParcial || estaPagada) {
      nuevoValorPagado = nuevoValor
      const reparto = repartirEdicionPago({ total: nuevoValor, valorCuota, otros: otros.total })
      if (!reparto.ok) {
        notificationStore.warning(
          `El total debe estar entre $${formatMoney(reparto.minimo)} y $${formatMoney(reparto.maximo)}. Aquí solo cambia el ahorro, que no puede pasar del valor de la cuota. Para corregir una sanción, actividad o préstamo, elimina su pago desde «Comprobante de varias cuotas» y regístralo de nuevo.`,
          'Editar pago',
          8000
        )
        return
      }
      const nuevoAhorro = reparto.ahorro

      // El estado depende del ahorro, no del total: una rifa no completa la cuota. Una cuota
      // que ya estaba pagada y conserva el ahorro completo sigue pagada.
      const sancion = getSancionCuota(cuotaEditando.value)
      let nuevoEstado

      if (nuevoAhorro >= valorCuota && (estaPagada || sancion <= 0)) {
        nuevoEstado = 'pagada'
      } else if (nuevoValorPagado > 0) {
        // Pago parcial: calcular estado según fecha límite y fecha de vencimiento
        // Según REGLAS.md: cuotas con pago parcial siguen las mismas reglas de estado basadas en fecha
        if (!cuotaEditando.value.fecha_limite) {
          // Si no hay fecha límite, usar 'parcial' como fallback
          nuevoEstado = 'parcial'
        } else {
          const fechaActual = new Date()
          fechaActual.setHours(0, 0, 0, 0)
          
          // Parsear fecha_limite correctamente
          let fechaLimite
          if (typeof cuotaEditando.value.fecha_limite === 'string' && cuotaEditando.value.fecha_limite.includes('-')) {
            const [anio, mes, dia] = cuotaEditando.value.fecha_limite.split('-').map(Number)
            fechaLimite = new Date(anio, mes - 1, dia)
          } else {
            fechaLimite = new Date(cuotaEditando.value.fecha_limite)
          }
          fechaLimite.setHours(0, 0, 0, 0)
          
          // Obtener fecha_vencimiento
          let fechaVencimiento
          if (cuotaEditando.value.fecha_vencimiento) {
            if (typeof cuotaEditando.value.fecha_vencimiento === 'string' && cuotaEditando.value.fecha_vencimiento.includes('-')) {
              const [anio, mes, dia] = cuotaEditando.value.fecha_vencimiento.split('-').map(Number)
              fechaVencimiento = new Date(anio, mes - 1, dia)
            } else {
              fechaVencimiento = new Date(cuotaEditando.value.fecha_vencimiento)
            }
          } else {
            // Si no existe, usar fecha_limite como fallback
            fechaVencimiento = new Date(fechaLimite)
          }
          fechaVencimiento.setHours(0, 0, 0, 0)
          
          // Aplicar reglas de estado según fecha:
          // Programada: fecha_actual < fecha_limite
          if (fechaActual < fechaLimite) {
            nuevoEstado = 'programada'
          }
          // Pendiente: fecha_limite <= fecha_actual <= fecha_vencimiento
          else if (fechaActual >= fechaLimite && fechaActual <= fechaVencimiento) {
            nuevoEstado = 'pendiente'
          }
          // En Mora: fecha_actual > fecha_vencimiento
          else if (fechaActual > fechaVencimiento) {
            nuevoEstado = 'mora'
          } else {
            // Fallback
            nuevoEstado = 'parcial'
          }
        }
      } else {
        // Si el valor pagado es 0, verificar la fecha de vencimiento
        const fechaActual = new Date()
        fechaActual.setHours(0, 0, 0, 0)
        
        if (cuotaEditando.value.fecha_limite) {
          // Parsear fecha_limite correctamente
          let fechaLimite
          if (typeof cuotaEditando.value.fecha_limite === 'string' && cuotaEditando.value.fecha_limite.includes('-')) {
            const [anio, mes, dia] = cuotaEditando.value.fecha_limite.split('-').map(Number)
            fechaLimite = new Date(anio, mes - 1, dia)
          } else {
            fechaLimite = new Date(cuotaEditando.value.fecha_limite)
          }
          fechaLimite.setHours(0, 0, 0, 0)
          
          // Obtener fecha_vencimiento
          let fechaVencimiento
          if (cuotaEditando.value.fecha_vencimiento) {
            if (typeof cuotaEditando.value.fecha_vencimiento === 'string' && cuotaEditando.value.fecha_vencimiento.includes('-')) {
              const [anio, mes, dia] = cuotaEditando.value.fecha_vencimiento.split('-').map(Number)
              fechaVencimiento = new Date(anio, mes - 1, dia)
            } else {
              fechaVencimiento = new Date(cuotaEditando.value.fecha_vencimiento)
            }
          } else {
            fechaVencimiento = new Date(fechaLimite)
          }
          fechaVencimiento.setHours(0, 0, 0, 0)
          
          // Aplicar reglas de estado según fecha
          if (fechaActual < fechaLimite) {
            nuevoEstado = 'programada'
          } else if (fechaActual >= fechaLimite && fechaActual <= fechaVencimiento) {
            nuevoEstado = 'pendiente'
          } else if (fechaActual > fechaVencimiento) {
            nuevoEstado = 'mora'
          } else {
            nuevoEstado = 'pendiente'
          }
        } else {
          // Si no hay fecha de vencimiento, mantener como pendiente
          nuevoEstado = 'pendiente'
        }
      }
      
      // Si el valor total pagado cambió (comparando el total completo: cuota + sanciones + actividades + préstamos)
      // o la cuota está pagada o tiene pago parcial y se está editando, generar un nuevo código de comprobante
      valorCambio = nuevoValorPagado !== valorTotalAnterior
      // Verificar si cambió la forma de pago
      const tipoPagoAnterior = cuotaEditando.value.tipo_pago || 'efectivo'
      const tipoPagoCambio = formEditarCuota.tipo_pago !== tipoPagoAnterior
      const gmfCambio =
        Math.round(nuevoImpuestoGmfEditar) !== Math.round(impuesto4x1000AnteriorEditar.value || 0)
      const fechaOriginal = formatDateToLocalISO(cuotaEditando.value.fecha_pago)
      const fechaCambio = !!formEditarCuota.fecha_pago && formEditarCuota.fecha_pago !== fechaOriginal
      // Generar código nuevo si: hay cambio de valor, o si está pagada/tiene pago parcial y hay cualquier cambio (valor, forma de pago o 4×1000)
      // Si la cuota está pagada o tiene pago parcial, siempre generar código nuevo al hacer cualquier modificación
      const debeGenerarCodigo =
        (valorCambio && nuevoValorPagado > 0) ||
        ((estaPagada || tienePagoParcial) && (valorCambio || tipoPagoCambio || gmfCambio || fechaCambio))
      
      if (debeGenerarCodigo) {
        // Generar nuevo código de comprobante cuando se modifica el pago
        try {
          nuevoCodigoComprobante = generarCodigoComprobante()
          // Verificar que el código no exista (máximo 5 intentos)
          let intentos = 0
          let codigoUnico = false
          while (!codigoUnico && intentos < 5) {
            const { data: codigoExistente } = await supabase
              .from('cuotas')
              .select('id')
              .eq('codigo_comprobante', nuevoCodigoComprobante)
              .limit(1)
            
            if (!codigoExistente || codigoExistente.length === 0) {
              codigoUnico = true
            } else {
              nuevoCodigoComprobante = generarCodigoComprobante()
            }
            intentos++
          }
        } catch (e) {
          console.warn('No se pudo generar código de comprobante:', e.message)
          nuevoCodigoComprobante = null
        }
      }
      
      // La fecha es la del modal: corregir un valor no debe mover el pago a hoy, porque la mora
      // y la sanción se miden hasta esa fecha. Si no se tocó, se conserva el valor original con su hora.
      let fechaPagoActualizada = null
      if (nuevoValorPagado > 0) {
        fechaPagoActualizada = fechaCambio || !cuotaEditando.value.fecha_pago
          ? fechaPagoAIso(formEditarCuota.fecha_pago)
          : cuotaEditando.value.fecha_pago
      }
      
      // Solo cambia el ahorro; sanción, actividades y préstamos se quedan como están.
      datosActualizar = {
        valor_pagado: nuevoAhorro,
        estado: nuevoEstado,
        fecha_pago: fechaPagoActualizada,
        // El 4×1000 se recalcula entero al editar, así que aquí se REEMPLAZA (no acumula).
        // 0 si la edición dejó de aplicar GMF (efectivo o casilla desmarcada).
        impuesto_4x1000: nuevoImpuestoGmfEditar
      }
      
      // Agregar tipo_pago si se proporciona
      if (formEditarCuota.tipo_pago) {
        datosActualizar.tipo_pago = formEditarCuota.tipo_pago
      }
      
      // Agregar el nuevo código de comprobante si se generó
      if (nuevoCodigoComprobante) {
        datosActualizar.codigo_comprobante = nuevoCodigoComprobante
        
        // Guardar en historial si había un código anterior (importante: siempre guardar el código anterior en el historial)
        if (codigoAnterior) {
          try {
            await supabase
              .from('historial_comprobantes')
              .insert({
                cuota_id: cuotaEditando.value.id,
                codigo_comprobante_anterior: codigoAnterior,
                codigo_comprobante_nuevo: nuevoCodigoComprobante,
                valor_pagado_anterior: valorPagadoAnterior,
                valor_pagado_nuevo: nuevoValorPagado,
                motivo: estaPagada ? 'edicion_cuota_pagada' : 'actualizacion_pago',
                fecha_actualizacion: new Date().toISOString()
              })
          } catch (e) {
            // Si la tabla no existe, continuar sin guardar historial
            console.warn('No se pudo guardar en historial de comprobantes:', e.message)
          }
        }
      }
    } else {
      // Si no hay pago parcial, actualizar el valor de la cuota
      datosActualizar = {
        valor_cuota: nuevoValor
      }
    }
    
    const result = await cuotasStore.actualizarCuota(cuotaEditando.value.id, datosActualizar)
    
    if (result.success) {
      if (tienePagoParcial || estaPagada) {
        await sincronizarImpuesto4x1000HistorialTrasEditar(cuotaEditando.value.id, nuevoImpuestoGmfEditar)
      }
      // Si se generó un nuevo código de comprobante, mostrar el comprobante de modificación
      // El código se genera cuando hay cambios (valor o forma de pago), así que si existe, mostrar el comprobante
      if (nuevoCodigoComprobante) {
        // Obtener información del socio
        const socioNombre = cuotaEditando.value.socio_natillera?.socio?.nombre || 'Socio'
        const socioTelefono = cuotaEditando.value.socio_natillera?.socio?.telefono || null
        
        // Formatear período
        const mesLabel = getMesLabel(cuotaEditando.value.mes)
        let periodo = `${mesLabel} ${cuotaEditando.value.anio}`
        if (cuotaEditando.value.quincena === 1 || cuotaEditando.value.quincena === 2) {
          periodo += ` - Q${cuotaEditando.value.quincena}`
        }
        
        // Formatear fecha
        const fecha = new Date()
        const fechaCorta = fecha.toLocaleDateString('es-CO', { 
          day: '2-digit', 
          month: '2-digit', 
          year: 'numeric' 
        })
        const fechaCompleta = fecha.toLocaleDateString('es-CO', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        })
        
        // Calcular si cambió la forma de pago
        const tipoPagoAnteriorComprobante = cuotaEditando.value.tipo_pago || 'efectivo'
        const tipoPagoNuevoComprobante = formEditarCuota.tipo_pago || 'efectivo'
        const tipoPagoCambioComprobante = tipoPagoAnteriorComprobante !== tipoPagoNuevoComprobante
        
        // Preparar datos del comprobante de modificación
        modificacionRegistrada.value = {
          cuotaId: cuotaEditando.value.id,
          socioNombre,
          socioTelefono,
          periodo,
          fecha: fechaCompleta,
          fechaCorta,
          codigoNuevo: nuevoCodigoComprobante,
          valorAnterior: valorTotalAnterior,
          valorNuevo: nuevoValorPagado,
          tipoPago: tipoPagoNuevoComprobante,
          tipoPagoAnterior: tipoPagoAnteriorComprobante,
          tipoPagoCambio: tipoPagoCambioComprobante,
          diferencia: nuevoValorPagado - valorTotalAnterior,
          motivo: estaPagada ? 'Edición de cuota pagada' : (tienePagoParcial ? 'Edición de pago parcial' : 'Actualización de pago')
        }
        
        // Cerrar edición vía useModalStack (equilibra el historial) y abrir el comprobante de modificación encima
        cerrarModalEditarCuota()
        // Esperar un momento para que el modal se cierre antes de abrir el nuevo
        await nextTick()
        setTimeout(() => {
          modalModificacion.value = true
        }, 300)
      } else {
        cerrarModalEditarCuota()
      }
      
      cuotaEditando.value = null
      // Recargar cuotas para asegurar que todo esté actualizado
      await cuotasStore.fetchCuotasNatillera(id)
      
      // Recalcular sanciones dinámicas después de actualizar la cuota
      await recalcularSancionesMes()
    } else {
      alert('Error al actualizar la cuota: ' + (result.error || 'Error desconocido'))
    }
  } catch (error) {
    console.error('Error guardando edición:', error)
    alert('Error al guardar los cambios. Por favor, intenta nuevamente.')
  }
}

async function handleGenerarCuotas() {
  // Validar que si es un solo socio, esté seleccionado
  if (formCuotas.tipoGeneracion === 'unSocio' && !formCuotas.socioSeleccionado) {
    alert('Por favor selecciona un socio')
    return
  }

  // Obtener días de gracia de la natillera
  const { data: natillera, error: natilleraError } = await supabase
    .from('natilleras')
    .select('reglas_multas, mes_inicio, mes_fin, anio, anio_inicio')
    .eq('id', id)
    .single()
  
  if (natilleraError) {
    alert('Error al obtener configuración de la natillera: ' + natilleraError.message)
    return
  }
  
  const reglasMultas = natillera.reglas_multas || {}
  const diasGracia = reglasMultas.dias_gracia || 3

  const mesLabel = todosMeses.find(m => m.value === formCuotas.mes)?.label || ''
  
  // Usar anio_inicio como año base, con fallback a anio si no existe
  const anioBase = natillera.anio_inicio !== null && natillera.anio_inicio !== undefined 
    ? Number(natillera.anio_inicio) 
    : (natillera.anio !== null && natillera.anio !== undefined 
      ? Number(natillera.anio) 
      : anioNatillera.value)
  
  // Calcular el año correcto para este mes basándose en el período de la natillera
  const anioCorrecto = calcularAnioMes(
    formCuotas.mes,
    natillera.mes_inicio || mesInicio.value,
    natillera.mes_fin || mesFin.value,
    anioBase
  )
  
  // Calcular fecha de vencimiento (sumando días de gracia a la fecha límite)
  function calcularFechaVencimiento(fechaLimiteStr) {
    if (!fechaLimiteStr) return fechaLimiteStr
    // Parsear la fecha manualmente para evitar problemas de zona horaria
    const [anio, mes, dia] = fechaLimiteStr.split('-').map(Number)
    const fechaLimite = new Date(anio, mes - 1, dia)
    fechaLimite.setDate(fechaLimite.getDate() + diasGracia)
    // Formatear manualmente para evitar problemas de zona horaria
    const year = fechaLimite.getFullYear()
    const month = String(fechaLimite.getMonth() + 1).padStart(2, '0')
    const day = String(fechaLimite.getDate()).padStart(2, '0')
    const fechaVencimiento = `${year}-${month}-${day}`
    console.log(`📅 Calculando fecha vencimiento: ${fechaLimiteStr} + ${diasGracia} días = ${fechaVencimiento}`)
    return fechaVencimiento
  }
  
  // Calcular fechas de vencimiento
  const fechaVencimientoMensual = calcularFechaVencimiento(formCuotas.fecha_quincena2)
  const fechaVencimientoQ1 = calcularFechaVencimiento(formCuotas.fecha_quincena1)
  const fechaVencimientoQ2 = calcularFechaVencimiento(formCuotas.fecha_quincena2)
  
  console.log('📋 Fechas calculadas:', {
    mensual: { vencimiento: fechaVencimientoMensual, limite: formCuotas.fecha_quincena2 },
    quincena1: { vencimiento: fechaVencimientoQ1, limite: formCuotas.fecha_quincena1 },
    quincena2: { vencimiento: fechaVencimientoQ2, limite: formCuotas.fecha_quincena2 },
    diasGracia,
    mes: formCuotas.mes,
    anio: anioCorrecto
  })
  
  // La fecha mensual es la misma que la 2da quincena
  const result = await cuotasStore.generarCuotasPeriodo(
    id,
    {
      mensual: { 
        vencimiento: fechaVencimientoMensual, 
        limite: formCuotas.fecha_quincena2 
      },
      quincena1: { 
        vencimiento: fechaVencimientoQ1, 
        limite: formCuotas.fecha_quincena1 
      },
      quincena2: { 
        vencimiento: fechaVencimientoQ2, 
        limite: formCuotas.fecha_quincena2 
      }
    },
    mesLabel,
    formCuotas.mes,
    anioCorrecto,
    formCuotas.tipoGeneracion === 'unSocio' ? formCuotas.socioSeleccionado : null
  )

  if (result.success) {
    requestCloseTopModal()
    formCuotas.fecha_quincena1 = ''
    formCuotas.fecha_quincena2 = ''
    // Cambiar al mes generado
    mesSeleccionado.value = formCuotas.mes
    // Recargar cuotas y conteo (skip mora porque son cuotas nuevas)
    cuotasStore.fetchCuotasNatillera(id, { skipMoraUpdate: true })
    cargarConteoSocios()
  } else {
    alert('Error: ' + result.error)
  }
}

// Función para mostrar la fecha en formato corto dd/mm/yyyy
function formatearFechaCorta(dateStr) {
  if (!dateStr) return ''
  const [year, month, day] = dateStr.split('-')
  return `${day}/${month}/${year}`
}

// Función para mostrar el modal de confirmación antes de registrar el pago
// `desdeExcedente`: viene de la modal de excedente, que ya eligió qué hacer con lo que sobra
function mostrarConfirmacionPago({ desdeExcedente = false } = {}) {
  if (!cuotaSeleccionada.value) return

  // Segunda comprobación del bloqueo por periodos anteriores. La primera está al
  // abrir el cobro; esta cubre que la deuda aparezca mientras la modal ya estaba
  // abierta (otro usuario elimina un pago, entra una cuota en mora, se recarga el
  // store en segundo plano). Sin ella, el bloqueo sería solo del primer clic.
  const anteriores = obtenerPendientesAnteriores(cuotaSeleccionada.value)
  if (anteriores.length > 0) {
    const cuotaEnCurso = cuotaSeleccionada.value
    modalPago.value = false
    nextTick(() => abrirModalPago(cuotaEnCurso))
    return
  }

  // Sobra dinero y no se ha elegido qué hacer: se pregunta, y elegir sigue a la confirmación
  if (!desdeExcedente && excedentePagoModal.value > 0 && !destinoExcedente.value) {
    preguntarExcedente('continuar')
    return
  }
  if (!excedenteListoParaRegistrar()) return

  const totalActividades = getTotalActividadesSeleccionadas()
  const totalCuotasPrestamos = getTotalCuotasPrestamosSeleccionadas()
  // La sanción del reparto es la MEDIDA HASTA LA FECHA DEL PAGO, la misma que muestra el modal.
  // Con getSancionCuota (la de hoy) se repartía dinero a una multa que a esa fecha no existía.
  const sancion = sancionSegunFechaPago.value
  const valorCuota = cuotaSeleccionada.value.valor_cuota || 0
  const valorPagadoAnterior = cuotaSeleccionada.value.valor_pagado || 0
  const valorCuotaPendiente = valorCuota - valorPagadoAnterior
  const totalAdeudado = sancion + totalActividades + totalCuotasPrestamos + valorCuotaPendiente

  let valorPagado
  let distTransferConfirm = null
  if ((formPago.tipo_pago || 'efectivo') === 'transferencia') {
    distTransferConfirm = distribuirTransferenciaPago(totalAdeudado)
    valorPagado = distTransferConfirm.valorAConceptos
  } else {
    // A los conceptos va hasta lo que se debe; lo demás es el excedente
    valorPagado = Math.min(formPago.valor || 0, totalAdeudado)
  }

  // Calcular el desglose según el orden de pago (solo monto neto a obligaciones; GMF va al final y no afecta parcial/completo)
  let valorRestante = valorPagado
  let valorSancionPagada = 0
  let valorActividadesPagado = 0
  let valorCuotasPrestamosPagado = 0
  let valorCuotaPagado = 0
  
  // Paso 1: Pagar sanción primero
  if (sancion > 0 && valorRestante > 0) {
    if (valorRestante >= sancion) {
      valorSancionPagada = sancion
      valorRestante -= sancion
    } else {
      valorSancionPagada = valorRestante
      valorRestante = 0
    }
  }
  
  // Paso 2: Pagar actividades segundo
  if (totalActividades > 0 && valorRestante > 0) {
    if (valorRestante >= totalActividades) {
      valorActividadesPagado = totalActividades
      valorRestante -= totalActividades
    } else {
      valorActividadesPagado = valorRestante
      valorRestante = 0
    }
  }
  
  // Paso 3: Pagar cuotas de préstamos tercero
  if (totalCuotasPrestamos > 0 && valorRestante > 0) {
    if (valorRestante >= totalCuotasPrestamos) {
      valorCuotasPrestamosPagado = totalCuotasPrestamos
      valorRestante -= totalCuotasPrestamos
    } else {
      valorCuotasPrestamosPagado = valorRestante
      valorRestante = 0
    }
  }
  
  // Paso 4: Pagar cuota cuarto (con lo que reste)
  if (valorRestante > 0 && valorCuotaPendiente > 0) {
    if (valorRestante >= valorCuotaPendiente) {
      valorCuotaPagado = valorCuotaPendiente
      valorRestante -= valorCuotaPendiente
    } else {
      valorCuotaPagado = valorRestante
      valorRestante = 0
    }
  }

  // Obtener las cuotas de préstamos seleccionadas con sus detalles
  const cuotasPrestamosDetalle = cuotasPrestamosPendientes.value
    .filter(cp => cuotasPrestamosSeleccionadas.value.has(cp.id))
    .flatMap(cp => {
      const mora = moraCuotaPrestamo(cp)
      const lineas = [{
        nombre: `Cuota préstamo #${cp.numero_cuota}`,
        valor: cp.valor_pendiente || 0,
        numero_cuota: cp.numero_cuota,
        prestamo_id: cp.prestamo_id
      }]
      // La mora cobrada, en su propia línea del comprobante
      if (mora > 0) lineas.unshift({ nombre: `Mora préstamo #${cp.numero_cuota}`, valor: mora, numero_cuota: cp.numero_cuota, prestamo_id: cp.prestamo_id, esMora: true })
      return lineas
    })

  const esParcial = valorPagado < totalAdeudado
  const pendienteDespuesPago = esParcial ? totalAdeudado - valorPagado : 0

  // Total ya pagado antes (para mostrar "Pagado anteriormente" en la modal)
  const valorPagadoAnteriorTotal = (cuotaSeleccionada.value.valor_pagado || 0) +
    (parseFloat(cuotaSeleccionada.value?.valor_pagado_sancion) || 0) +
    (getActividadesInfoSocio(cuotaSeleccionada.value).pagadas || 0) +
    (getTotalAbonadoPrestamosCuotaSocioSync(cuotaSeleccionada.value) || getTotalCuotasPrestamosPagadasSocioSync(cuotaSeleccionada.value) || 0)

  const esTransferencia = (formPago.tipo_pago || 'efectivo') === 'transferencia'
  const planConfirm = planExcedentePago(valorPagado)
  // Se guarda para registrar exactamente lo que se confirma
  planPagoConfirmado = { ...planConfirm, valorAConceptos: valorPagado }
  const impuesto4x1000Confirm = esTransferencia ? planConfirm.impuestoTotal : 0
  const valorConsignadoTransferencia = esTransferencia ? planConfirm.consignado : 0

  // Preparar el desglose para mostrar en el modal
  desglosePagoConfirmacion.value = {
    total: esTransferencia && valorConsignadoTransferencia > 0 ? valorConsignadoTransferencia : valorPagado + planConfirm.excedente,
    cuota: valorCuotaPagado,
    sancion: valorSancionPagada,
    actividades: valorActividadesPagado,
    cuotasPrestamos: valorCuotasPrestamosPagado,
    cantidadActividades: actividadesSeleccionadas.value.size,
    cantidadCuotasPrestamos: cuotasPrestamosSeleccionadas.value.size,
    cuotasPrestamosDetalle: cuotasPrestamosDetalle,
    tipoPago: formPago.tipo_pago || 'efectivo',
    valorEfectivo: formPago.tipo_pago === 'efectivo' ? valorPagado : 0,
    valorTransferencia: formPago.tipo_pago === 'transferencia' ? valorPagado : 0,
    impuesto4x1000: impuesto4x1000Confirm,
    valorConsignadoTransferencia,
    esParcial,
    totalAdeudado,
    pendienteDespuesPago,
    valorPagadoAnteriorTotal,
    excedente: planConfirm.destino ? planConfirm.excedente : 0,
    destinoExcedente: planConfirm.destino,
    abonosExcedente: planConfirm.abonos.map(a => ({ id: a.cuota.id, periodo: obtenerPeriodoComprobante(a.cuota), valor: a.valor }))
  }

  // Mostrar el modal de confirmación. Desde la de excedente la reemplaza en su sitio: así
  // «atrás» en la confirmación vuelve al pago y no a la pregunta.
  if (desdeExcedente) replaceTopModal('confirmarPago')
  else modalConfirmarPago.value = true
}

// Plan del excedente tal como se confirmó (ver `planExcedentePago`)
let planPagoConfirmado = null

// Función para confirmar y ejecutar el registro del pago
async function confirmarYRegistrarPago() {
  // Cerrar el modal de confirmación (equilibra el historial vía useModalStack; restaura el pago debajo)
  modalConfirmarPago.value = false
  if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()

  // Ejecutar el registro del pago
  await handleRegistrarPago()
}

async function handleRegistrarPago() {
  if (!cuotaSeleccionada.value) return

  // Activar la animación de registro de pago
  mostrandoAnimacionPago.value = true

  const totalActividades = getTotalActividadesSeleccionadas()
  const totalCuotasPrestamos = getTotalCuotasPrestamosSeleccionadas()
  // La sanción del reparto es la MEDIDA HASTA LA FECHA DEL PAGO, la misma que muestra el modal.
  // Con getSancionCuota (la de hoy) se repartía dinero a una multa que a esa fecha no existía.
  const sancion = sancionSegunFechaPago.value
  const valorCuota = cuotaSeleccionada.value.valor_cuota || 0
  const valorPagadoAnterior = cuotaSeleccionada.value.valor_pagado || 0
  const valorCuotaPendiente = valorCuota - valorPagadoAnterior
  const totalAdeudadoPago = sancion + totalActividades + totalCuotasPrestamos + valorCuotaPendiente

  const esPagoTransferencia = (formPago.tipo_pago || 'efectivo') === 'transferencia'
  let valorPagado
  let impuesto4x1000Pago = 0
  let valorConsignadoTransferenciaPago = 0
  if (esPagoTransferencia) {
    valorPagado = distribuirTransferenciaPago(totalAdeudadoPago).valorAConceptos
  } else {
    valorPagado = Math.min(formPago.valor || 0, totalAdeudadoPago)
  }
  // Lo que pasa de lo debido y el 4×1000 de cada parte, tal como se confirmó. Si lo aplicado a
  // los conceptos cambió desde la confirmación, se recalcula en vez de usar un plan viejo.
  const planPago = planPagoConfirmado?.valorAConceptos === valorPagado ? planPagoConfirmado : planExcedentePago(valorPagado)
  planPagoConfirmado = null
  if (esPagoTransferencia) {
    impuesto4x1000Pago = planPago.impuestoPrincipal
    valorConsignadoTransferenciaPago = planPago.consignado
  }

  // IMPORTANTE: Orden de pago según requerimientos:
  // 1. Primero se paga la sanción
  // 2. Segundo se pagan las actividades
  // 3. Tercero se pagan las cuotas de préstamos
  // 4. Cuarto se paga la cuota
  // (Transferencia: el GMF 4×1000 se liquida al final y no cuenta para parcial/completo de la obligación)
  
  let valorRestante = valorPagado
  let valorSancionPagada = 0
  let valorActividadesPagado = 0
  let valorCuotasPrestamosPagado = 0
  let valorCuotaPagado = 0
  
  // Paso 1: Pagar sanción primero
  if (sancion > 0 && valorRestante > 0) {
    if (valorRestante >= sancion) {
      valorSancionPagada = sancion
      valorRestante -= sancion
    } else {
      valorSancionPagada = valorRestante
      valorRestante = 0
    }
  }
  
  // Paso 2: Pagar actividades segundo
  if (totalActividades > 0 && valorRestante > 0) {
    if (valorRestante >= totalActividades) {
      valorActividadesPagado = totalActividades
      valorRestante -= totalActividades
    } else {
      valorActividadesPagado = valorRestante
      valorRestante = 0
    }
  }
  
  // Paso 3: Pagar cuotas de préstamos tercero
  if (totalCuotasPrestamos > 0 && valorRestante > 0) {
    if (valorRestante >= totalCuotasPrestamos) {
      valorCuotasPrestamosPagado = totalCuotasPrestamos
      valorRestante -= totalCuotasPrestamos
    } else {
      valorCuotasPrestamosPagado = valorRestante
      valorRestante = 0
    }
  }
  
  // Paso 4: Pagar cuota cuarto (con lo que reste)
  if (valorRestante > 0 && valorCuotaPendiente > 0) {
    if (valorRestante >= valorCuotaPendiente) {
      valorCuotaPagado = valorCuotaPendiente
      valorRestante -= valorCuotaPendiente
    } else {
      valorCuotaPagado = valorRestante
      valorRestante = 0
    }
  }
  
  const socioNombre = cuotaSeleccionada.value.socio_natillera?.socio?.nombre
  const socioTelefono = cuotaSeleccionada.value.socio_natillera?.socio?.telefono
  const descripcionCuota = cuotaSeleccionada.value.descripcion || formatDate(cuotaSeleccionada.value.fecha_limite)

  // Registrar pago de la cuota (incluye distribución automática de sanción, actividades y cuota)
  const valorEfectivo = formPago.tipo_pago === 'efectivo' ? valorPagado : 0
  const valorTransferencia = formPago.tipo_pago === 'transferencia' ? valorPagado : 0
  const detalleActividades = totalActividades > 0
    ? actividadesPendientes.value
        .filter(a => actividadesSeleccionadas.value.has(a.id))
        .map(a => ({
          // socio_actividad_id permite revertir la fila exacta si el pago se elimina (migración 019).
          socio_actividad_id: a.id,
          nombre: a.actividad?.descripcion || 'Actividad',
          tipo: a.actividad?.tipo || 'otro',
          valor: parseFloat(a.valor_pendiente || 0)
        }))
    : []
  const detalleCuotasPrestamos = totalCuotasPrestamos > 0
    ? cuotasPrestamosPendientes.value
        .filter(cp => cuotasPrestamosSeleccionadas.value.has(cp.id))
        .map(cp => ({
          nombre: `Cuota préstamo #${cp.numero_cuota}`,
          valor: parseFloat(cp.valor_pendiente || cp.valor_cuota || 0),
          // Aparte de `valor`: la reversión resta `valor` del plan, la mora sale del fondo
          mora: moraCuotaPrestamo(cp),
          numero_cuota: cp.numero_cuota,
          prestamo_id: cp.prestamo_id,
          pagado: valorCuotasPrestamosPagado > 0
        }))
    : []
  const result = await cuotasStore.registrarPago(
    cuotaSeleccionada.value.id,
    valorPagado,
    null, // comprobante
    formPago.tipo_pago,
    totalActividades,
    {
      valorEfectivo,
      valorTransferencia,
      impuesto4x1000: impuesto4x1000Pago,
      ahorroAdicional: planPago.ahorroAdicional,
      fechaPago: formPago.fecha_pago,
      valorCuotasPrestamos: valorCuotasPrestamosPagado,
      detalleActividades,
      totalAPagar: totalAdeudadoPago,
      detalleCuotasPrestamos,
      // Sanción medida hasta la fecha del pago: es la que se mostró en el modal, y la que el
      // store debe cobrar. Sin esto el store recalculaba contra hoy y cobraba una multa distinta
      // de la que el usuario acababa de ver.
      sancionAFecha: sancion,
      _socioNombre: socioNombre,
      _natilleraNombre: natilleraNombre.value || null,
      _natilleraConfig: natilleraConfigCache || null,
      _socioNatilleraId: cuotaSeleccionada.value.socio_natillera_id,
      _natilleraId: id,
      _periodicidadSocio: cuotaSeleccionada.value.socio_natillera?.periodicidad
    }
  )
  
  // El excedente elegido como abono, una cuota tras otra y en orden: el abono a una cuota en
  // mora paga primero su sanción, y la mora de la siguiente depende de cómo quedó la anterior.
  const abonosSiguientesRegistrados = []
  const historialAbonosSiguientes = [] // id de la fila de historial de cada abono (llega en segundo plano)
  let abonoSiguienteFallido = null
  if (result.success && planPago.abonos.length > 0) {
    for (const [i, abono] of planPago.abonos.entries()) {
      const impuestoAbono = planPago.impuestosAbonos[i] || 0
      const r = await cuotasStore.registrarPago(abono.cuota.id, abono.valor, null, formPago.tipo_pago, 0, {
        valorEfectivo: esPagoTransferencia ? 0 : abono.valor,
        valorTransferencia: esPagoTransferencia ? abono.valor : 0,
        impuesto4x1000: impuestoAbono,
        fechaPago: formPago.fecha_pago,
        totalAPagar: abono.cuota.pendiente,
        // La misma sanción que se mostró en el aviso
        sancionAFecha: abono.cuota.sancion,
        _socioNombre: socioNombre,
        _natilleraNombre: natilleraNombre.value || null,
        _natilleraConfig: natilleraConfigCache || null,
        _socioNatilleraId: abono.cuota.socio_natillera_id,
        _natilleraId: id,
        _periodicidadSocio: cuotaSeleccionada.value.socio_natillera?.periodicidad
      })
      if (!r.success) {
        abonoSiguienteFallido = abono
        break
      }
      abonosSiguientesRegistrados.push({ id: abono.cuota.id, periodo: obtenerPeriodoComprobante(abono.cuota), valor: abono.valor, impuesto: impuestoAbono })
      historialAbonosSiguientes.push(r.historialPagoIdPromise)
    }
  }
  /*
   * Cada abono es un pago de su propia cuota; el pago principal guarda a cuáles fue y cuánto
   * (migración 074). Sin esto, al reenviar el comprobante de esta cuota los abonos no
   * aparecían. En segundo plano: el id de cada fila de historial llega después del registro.
   */
  if (abonosSiguientesRegistrados.length > 0 && result.historialPagoIdPromise) {
    const abonosParaEnlazar = abonosSiguientesRegistrados.slice()
    ;(async () => {
      try {
        const principalId = await result.historialPagoIdPromise
        if (!principalId) return
        const idsAbonos = await Promise.all(historialAbonosSiguientes.map(p => Promise.resolve(p).catch(() => null)))
        const detalle = abonosParaEnlazar.map((a, i) => ({
          cuota_id: a.id, historial_id: idsAbonos[i] || null, periodo: a.periodo, valor: a.valor, impuesto: a.impuesto
        }))
        const { error: errorEnlace } = await supabase
          .from('historial_pagos_cuota').update({ detalle_abonos_siguientes: detalle }).eq('id', principalId)
        if (errorEnlace) throw errorEnlace
      } catch (e) {
        console.error('No se pudo enlazar el abono a siguientes cuotas con el pago:', e?.message || e)
        notificationStore.warning('El pago quedó registrado, pero al reenviar este comprobante no se verá el abono a las siguientes cuotas.', 'Comprobante')
      }
    })()
  }
  if (abonoSiguienteFallido) {
    const sinAbonar = planPago.abonos.slice(abonosSiguientesRegistrados.length).reduce((suma, a) => suma + a.valor, 0)
    notificationStore.error(
      `El pago de esta cuota quedó registrado, pero no se pudieron abonar $${formatMoney(sinAbonar)} a ${obtenerPeriodoComprobante(abonoSiguienteFallido.cuota)} y siguientes. Regístralos desde esa cuota.`,
      'Abono a siguientes cuotas',
      12000
    )
  }

  // Snapshot de actividades pagadas antes de registrar (para comprobante)
  let actividadesPagadas = totalActividades > 0 
    ? actividadesPendientes.value
        .filter(a => actividadesSeleccionadas.value.has(a.id))
        .map(a => ({
          id: a.id,
          descripcion: a.actividad?.descripcion || 'Actividad',
          tipo: a.actividad?.tipo || 'otro',
          valor_pendiente: a.valor_pendiente,
          valor_asignado: a.valor_asignado,
          valor_pagado_anterior: a.valor_pagado || 0
        }))
    : []
  
  const valorActividadesPagadoReal = result.valorActividadesPagado || valorActividadesPagado
  
  // Lanzar actividades y préstamos EN PARALELO (son independientes)
  const promesasConceptos = []
  
  if (result.success && totalActividades > 0 && valorActividadesPagadoReal > 0) {
    promesasConceptos.push(
      registrarPagosActividades(valorActividadesPagadoReal, formPago.tipo_pago, { valorEfectivo, valorTransferencia, valorPagado, fechaPago: formPago.fecha_pago })
        .then(async () => {
          if (actividadesPagadas.length > 0) {
            try {
              const actividadIds = actividadesPagadas.map(a => a.id)
              const { data: actividadesActualizadas, error: errorActividades } = await supabase
                .from('socios_actividad')
                .select('id, codigo_comprobante, valor_pagado')
                .in('id', actividadIds)
              if (!errorActividades && actividadesActualizadas) {
                const codigosMap = new Map(actividadesActualizadas.map(a => [a.id, a.codigo_comprobante]))
                actividadesPagadas = actividadesPagadas.map(a => ({
                  ...a,
                  codigo_comprobante: codigosMap.get(a.id) || null
                }))
              }
            } catch (e) {
              console.warn('Error recargando códigos de comprobante de actividades:', e)
            }
          }
        })
    )
  }
  
  let detalleCuotasPrestamosPagadas = []
  if (result.success && totalCuotasPrestamos > 0 && valorCuotasPrestamosPagado > 0) {
    promesasConceptos.push(
      registrarPagosCuotasPrestamos(valorCuotasPrestamosPagado, formPago.tipo_pago, { valorEfectivo, valorTransferencia, valorPagado, fechaPago: formPago.fecha_pago, historialPagoIdPromise: result.historialPagoIdPromise })
        .then(res => { detalleCuotasPrestamosPagadas = res || [] })
    )
  }
  
  // Historial de pagos para el comprobante. La fila del pago que se acaba de registrar se inserta
  // en una tarea secundaria del store, así que hay que esperarla ANTES de consultar: si no, el
  // comprobante lista los abonos anteriores pero no el que el socio acaba de hacer (y con un solo
  // registro la sección ni siquiera se mostraba). Se encadena, no se bloquea: sigue corriendo en
  // paralelo con el resto de los conceptos.
  const historialPromise = result.success
    ? Promise.resolve(result._bgPromise)
        .catch(() => null)
        .then(() => supabase
          .from('historial_pagos_cuota')
          .select('fecha_pago, forma_pago, valor_total, valor_cuota, valor_sancion, valor_actividades, valor_cuotas_prestamo, impuesto_4x1000, detalle_actividades, valor_ahorro_adicional')
          .eq('cuota_id', cuotaSeleccionada.value.id)
          .order('fecha_pago', { ascending: true }))
    : null

  // Esperar conceptos en paralelo
  if (promesasConceptos.length > 0) {
    await Promise.allSettled(promesasConceptos)
  }

  if (result.success) {
    // Obtener la cuota actualizada para saber si es parcial o completa
    const cuotaActualizada = result.data
    const valorCuota = cuotaSeleccionada.value.valor_cuota
    const valorPagadoAnterior = cuotaSeleccionada.value.valor_pagado || 0
    // Considerar la sanción al calcular el total a pagar
    const sancion = getSancionCuota(cuotaActualizada || cuotaSeleccionada.value)
    // El valorPagadoTotal y totalAPagar se calcularán después con la suma de los conceptos pagados
    
    // Obtener el código del comprobante
    const codigoComprobante = cuotaActualizada?.codigo_comprobante || null
    console.log('Código de comprobante obtenido:', codigoComprobante)
    console.log('Cuota actualizada completa:', cuotaActualizada)
    
    // Calcular cuánto se pagó de cada concepto según el orden de pago
    // Usar el valor_multa de la cuota actualizada si está disponible (es más preciso)
    // IMPORTANTE: Si la cuota tiene no_calcular_multa marcado, la sanción debe ser 0
    const tieneNoCalcularMulta = cuotaActualizada?.no_calcular_multa || cuotaSeleccionada.value?.no_calcular_multa
    const valorMultaEnBD = tieneNoCalcularMulta ? 0 : (parseFloat(cuotaActualizada?.valor_multa) || 0)
    const sancionTotal = tieneNoCalcularMulta ? 0 : (valorMultaEnBD > 0 ? valorMultaEnBD : sancion)
    
    // Usar los valores calculados en registrarPago para asegurar consistencia
    // IMPORTANTE: Si la cuota tiene no_calcular_multa marcado, forzar valorSancionPagada a 0
    const valorCuotaPagada = result.valorCuotaPagado || valorCuotaPagado
    const valorSancionPagadaCalculada = tieneNoCalcularMulta ? 0 : (result.valorSancionPagada || valorSancionPagada)
    const valorActividadesPagadoFinal = result.valorActividadesPagado || valorActividadesPagado
    const valorCuotasPrestamosPagadoFinal =
      result.valorCuotasPrestamosPagado != null ? result.valorCuotasPrestamosPagado : valorCuotasPrestamosPagado
    
    // Total pagado en ESTA transacción (conceptos; comprobante suma GMF aparte si aplica)
    const valorPagadoEstaTransaccion = (valorCuotaPagada || 0) + (valorSancionPagadaCalculada || 0) + (valorActividadesPagadoFinal || 0) + (valorCuotasPrestamosPagadoFinal || 0)
    // GMF: distribución puede devolver 0 por redondeo; respaldo = bruto consignado − neto a conceptos (nunca > tope 4×1000 sobre neto)
    const topeGmfEstaTx = esPagoTransferencia ? calcularImpuesto4x1000(valorPagadoEstaTransaccion) : 0
    const gmfDesdeBruto =
      esPagoTransferencia && valorConsignadoTransferenciaPago > 0
        ? Math.max(0, Math.round(valorConsignadoTransferenciaPago - valorPagadoEstaTransaccion))
        : 0
    // Con excedente el 4×1000 sale del plan: el consignado incluye lo que no fue a conceptos de
    // esta cuota, y la resta de arriba lo tomaría por impuesto.
    const impuesto4x1000Final = !esPagoTransferencia
      ? 0
      : planPago.excedente > 0
        ? (impuesto4x1000Pago || 0)
        : Math.max(impuesto4x1000Pago || 0, Math.min(gmfDesdeBruto, topeGmfEstaTx))
    const valorPagadoEstaTransaccionConGmf = valorPagadoEstaTransaccion + (esPagoTransferencia ? impuesto4x1000Final : 0)
    // Lo que pagó de más: su ahorro adicional, o lo abonado a las cuotas siguientes con su 4×1000
    const ahorroAdicionalPagado = result.valorAhorroAdicional || 0
    const impuestoAbonosSiguientes = abonosSiguientesRegistrados.reduce((suma, a) => suma + a.impuesto, 0)
    const totalAbonosSiguientes = abonosSiguientesRegistrados.reduce((suma, a) => suma + a.valor, 0) + impuestoAbonosSiguientes
    
    // Total pagado ACUMULADO (cuota actualizada + actividades pagadas antes, ya que están en socios_actividad)
    const actividadesPagadasAcumulado = (getActividadesInfoSocio(cuotaSeleccionada.value).pagadas || 0) + (valorActividadesPagadoFinal || 0)
    const valorPagadoAcumulado = (parseFloat(cuotaActualizada?.valor_pagado) || 0) +
      (parseFloat(cuotaActualizada?.valor_pagado_sancion) || 0) +
      actividadesPagadasAcumulado +
      (valorCuotasPrestamosPagadoFinal || 0)
    
    // Calcular el total a pagar incluyendo actividades y cuotas de préstamos (pendientes + ya pagadas, para obligación completa)
    const actividadesInfoPrev = getActividadesInfoSocio(cuotaSeleccionada.value)
    const valorActividadesObligacion = (actividadesInfoPrev.total || 0) + (actividadesInfoPrev.pagadas || 0) || totalActividades || 0
    const valorActividades = totalActividades || 0
    const totalAPagar = valorCuota + sancionTotal + (valorActividadesObligacion || valorActividades) + (totalCuotasPrestamos || 0)
    
    // Calcular pendiente y si es parcial usando el total ACUMULADO (no solo esta transacción)
    const valorPendienteCalculado = Math.max(0, totalAPagar - valorPagadoAcumulado)
    const esParcialCalculado = valorPendienteCalculado > 0
    
    // Si hay sanción pendiente, también calcularla
    const sancionPendiente = Math.max(0, sancionTotal - valorSancionPagadaCalculada)
    
    // Detectar si había un pago parcial anterior y ahora se completa (usar totalAPagar calculado)
    const totalPagadoAntes = (valorPagadoAnterior || 0) + (parseFloat(cuotaSeleccionada.value?.valor_pagado_sancion) || 0) + (getActividadesInfoSocio(cuotaSeleccionada.value).pagadas || 0)
    const teniaPagoParcial = totalPagadoAntes > 0 && totalPagadoAntes < totalAPagar
    const seCompletoPago = !esParcialCalculado && teniaPagoParcial
    
    // Cuando se completa un pago parcial: mostrar comprobante como pago normal (total + desglose completo)
    // IMPORTANTE: Si la cuota tiene no_calcular_multa marcado, no mostrar sanción en el comprobante
    // (tieneNoCalcularMulta ya está declarado arriba)
    const actividadesPagadasAntesComprobante = getActividadesInfoSocio(cuotaSeleccionada.value).pagadas || 0
    const valorParaComprobante = (seCompletoPago ? valorPagadoAcumulado : valorPagadoEstaTransaccionConGmf) + ahorroAdicionalPagado + totalAbonosSiguientes
    const valorCuotaParaComprobante = seCompletoPago ? valorCuota : valorCuotaPagada
    const valorSancionParaComprobante = tieneNoCalcularMulta ? 0 : (seCompletoPago ? sancionTotal : valorSancionPagadaCalculada)
    // Al completar parcial: incluir actividades del 1er pago + las pagadas en este (para que aparezcan en conceptos)
    const valorActividadesParaComprobante = seCompletoPago 
      ? (actividadesPagadasAntesComprobante + (valorActividadesPagadoFinal || 0)) 
      : valorActividadesPagadoFinal
    const valorCuotasPrestamosParaComprobante = valorCuotasPrestamosPagadoFinal || 0
    
    // Para comprobante al completar: incluir actividades de actividadesPendientesPorSocio (tienen descripcion, valor)
    let actividadesParaConceptos = actividadesPagadas
    if (seCompletoPago && valorActividadesParaComprobante > 0 && actividadesPagadas.length === 0) {
      const datosAct = actividadesPendientesPorSocio.value[cuotaSeleccionada.value.id]
      if (datosAct?.actividades?.length > 0) {
        // Incluir actividades pagadas (valor_pagado>0) o pendientes (valor_pendiente>0) para mostrar en conceptos
        actividadesParaConceptos = datosAct.actividades
          .filter(a => (a.valor_pagado || 0) > 0 || (a.valor_pendiente || 0) > 0)
          .map(a => ({
            descripcion: a.descripcion,
            valor_pendiente: (a.valor_pendiente || 0) > 0 ? (a.valor_pendiente || 0) : (a.valor_pagado || 0),
            valor_pagado_anterior: a.valor_pagado || 0,
            valor_asignado: a.valor_asignado || 0
          }))
      }
    }
    
    // Cuotas de préstamos: montos reales abonados en esta transacción (desde registrarPagosCuotasPrestamos)
    let cuotasPrestamosParaConceptos = []
    if (valorCuotasPrestamosParaComprobante > 0) {
      if (detalleCuotasPrestamosPagadas.length > 0) {
        cuotasPrestamosParaConceptos = detalleCuotasPrestamosPagadas
      } else {
        const cuotasPrestamosPagadas = cuotasPrestamosPendientes.value
          .filter(cp => cuotasPrestamosSeleccionadas.value.has(cp.id))
          .flatMap(cp => {
            const mora = moraCuotaPrestamo(cp)
            const lineas = [{
              nombre: `Cuota préstamo #${cp.numero_cuota}`,
              valor: cp.valor_pendiente || 0,
              numero_cuota: cp.numero_cuota,
              prestamo_id: cp.prestamo_id
            }]
            if (mora > 0) lineas.unshift({ nombre: `Mora préstamo #${cp.numero_cuota}`, valor: mora, numero_cuota: cp.numero_cuota, prestamo_id: cp.prestamo_id, esMora: true })
            return lineas
          })
        cuotasPrestamosParaConceptos = cuotasPrestamosPagadas
      }
    }
    
    // Historial de pagos: usar la promesa lanzada en paralelo con los conceptos
    let historialPagos = []
    try {
      const historialResult = historialPromise ? await historialPromise : { data: null }
      const historialRows = historialResult.data
      if (historialRows && historialRows.length > 0) {
        historialPagos = historialRows.map((row, idx) => {
          const conceptos = []
          if ((row.valor_cuota || 0) > 0) conceptos.push({ nombre: 'Cuota', valor: row.valor_cuota })
          if ((row.valor_sancion || 0) > 0 && !tieneNoCalcularMulta) conceptos.push({ nombre: 'Sanción', valor: row.valor_sancion })
          if ((row.valor_actividades || 0) > 0) {
            const detalle = row.detalle_actividades
            if (Array.isArray(detalle) && detalle.length > 0) {
              detalle.forEach(a => conceptos.push({ nombre: a.nombre || 'Actividad', valor: a.valor || 0 }))
            } else {
              conceptos.push({ nombre: 'Actividades', valor: row.valor_actividades })
            }
          }
          if ((row.valor_cuotas_prestamo || 0) > 0) conceptos.push({ nombre: 'Cuotas de préstamos', valor: row.valor_cuotas_prestamo })
          if ((Number(row.valor_ahorro_adicional) || 0) > 0) conceptos.push({ nombre: 'Ahorro adicional', valor: Number(row.valor_ahorro_adicional) })
          const impH = leerImpuesto4x1000DesdeHistorial(row)
          if (impH > 0) conceptos.push({ nombre: '4×1000 (GMF)', valor: impH })
          const formaPago = (row.forma_pago || 'efectivo').toLowerCase()
          const formaPagoTexto = formaPago === 'transferencia' ? 'Transferencia' : formaPago === 'tarjeta' ? 'Tarjeta' : 'Efectivo'
          const fecha = row.fecha_pago
            ? new Date(row.fecha_pago).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })
            : 'N/A'
          const total = conceptos.reduce((sum, c) => sum + (parseFloat(c.valor) || 0), 0)
          return {
            pago: idx + 1,
            fecha,
            conceptos,
            total,
            formaPago,
            formaPagoTexto
          }
        })
      }
    } catch (eHist) {
      console.warn('No se pudo cargar historial_pagos_cuota para comprobante:', eHist.message)
    }
    

    // Fecha que va en el comprobante: la elegida en el formulario, construida con partes locales
    // para que un 'YYYY-MM-DD' no se corra un día al interpretarlo como UTC.
    const fechaComprobantePago = (() => {
      const iso = String(formPago.fecha_pago || '').substring(0, 10)
      const [cA, cM, cD] = iso.split('-').map(Number)
      if (Number.isNaN(cA) || Number.isNaN(cM) || Number.isNaN(cD)) return new Date()
      return new Date(cA, cM - 1, cD)
    })()

    // Guardar info del pago para el modal de confirmación
    pagoRegistrado.value = {
      cuotaId: cuotaSeleccionada.value.id, // ID de la cuota para auditoría
      socioNombre,
      socioTelefono,
      valor: valorParaComprobante, // Total (si completó parcial) o esta transacción
      valorCuota,
      valorPagadoTotal: valorPagadoAcumulado, // Total pagado acumulado (para resumen parcial)
      valorPendiente: valorPendienteCalculado,
      esParcial: esParcialCalculado,
      periodo: obtenerPeriodoComprobante(cuotaSeleccionada.value), // Período limpio (sin texto de ajustes)
      descripcionCuota,
      codigoComprobante, // Código único del comprobante
      sancion: tieneNoCalcularMulta ? 0 : sancionTotal, // Sanción total (pagada + pendiente), 0 si no_calcular_multa está marcado
      valorSancionPagada: valorSancionParaComprobante, // Para comprobante: total si completó, o de esta transacción (ya verifica no_calcular_multa)
      valorActividadesPagado: valorActividadesParaComprobante, // Para comprobante: total si completó, o de esta transacción
      valorCuotasPrestamosPagado: valorCuotasPrestamosParaComprobante, // Para comprobante: cuotas de préstamos pagadas
      valorCuotaPagada: valorCuotaParaComprobante, // Para comprobante: total si completó, o de esta transacción
      tieneSancion: !tieneNoCalcularMulta && sancionTotal > 0, // Indica si hay sanción (verifica no_calcular_multa)
      tipoPago: formPago.tipo_pago || 'efectivo', // Tipo de pago (efectivo o transferencia)
      valorEfectivo: valorEfectivo + (esPagoTransferencia ? 0 : ahorroAdicionalPagado + totalAbonosSiguientes), // Total de esta transacción en efectivo
      valorTransferencia: esPagoTransferencia ? valorConsignadoTransferenciaPago : 0, // Bruto consignado (incluye GMF si lo pagó)
      impuesto4x1000: impuesto4x1000Final + impuestoAbonosSiguientes,
      valorConsignadoTransferencia: esPagoTransferencia ? valorConsignadoTransferenciaPago : null,
      // El comprobante lleva la FECHA DEL PAGO elegida en el formulario, no la del momento en que
      // se digita: es la fecha en que el socio entregó el dinero y la que se guarda en la cuota.
      // Se arma con partes locales para que un 'YYYY-MM-DD' no se corra un día por zona horaria.
      fecha: fechaComprobantePago.toLocaleDateString('es-CO', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }),
      fechaCorta: fechaComprobantePago.toLocaleDateString('es-CO', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }),
      // Información del pago parcial anterior (si existía)
      teniaPagoParcial: seCompletoPago,
      valorPagoAnterior: seCompletoPago ? totalPagadoAntes : (esParcialCalculado ? Math.max(0, valorPagadoAcumulado - valorPagadoEstaTransaccion) : null),
      valorPagadoAnteriorTotal: seCompletoPago ? totalPagadoAntes : (esParcialCalculado ? Math.max(0, valorPagadoAcumulado - valorPagadoEstaTransaccion) : 0),
      valorActividades: valorActividades, // Total de actividades a pagar
      fechaPagoAnterior: seCompletoPago && cuotaSeleccionada.value.fecha_pago 
        ? new Date(cuotaSeleccionada.value.fecha_pago).toLocaleDateString('es-CO', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })
        : null,
      // Información de actividades pagadas
      tieneActividades: totalActividades > 0 || valorActividadesParaComprobante > 0,
      valorActividades: totalActividades,
      cantidadActividades: actividadesSeleccionadas.value.size,
      actividadesPagadas: actividadesParaConceptos.length > 0 ? actividadesParaConceptos : actividadesPagadas,
      // Información de cuotas de préstamos pagadas
      tieneCuotasPrestamos: valorCuotasPrestamosParaComprobante > 0,
      totalCuotasPrestamos: totalCuotasPrestamos || 0,
      valorCuotasPrestamosPagado: valorCuotasPrestamosParaComprobante,
      cantidadCuotasPrestamos: cuotasPrestamosParaConceptos.length,
      cuotasPrestamosPagadas: cuotasPrestamosParaConceptos,
      // Historial de pagos cuando se completa un parcial (para sección en comprobante)
      historialPagos,
      ahorroAdicional: ahorroAdicionalPagado,
      abonosSiguientes: abonosSiguientesRegistrados
    }
    
    // Cerrar modal de pago y mostrar comprobante INMEDIATAMENTE (UI optimista).
    // replaceTopModal reemplaza el pago por el comprobante EN SU SITIO: el comprobante hereda
    // la misma capa de history del pago, sin history.back()+pushState síncrono (que descuadraba
    // el historial y al cerrar la modal del socio salía a la página de la natillera). El modal
    // del socio queda intacto debajo y se restaura al cerrar el comprobante.
    replaceTopModal('confirmacion')
    mostrandoAnimacionPago.value = false

    // Capturar ID antes de limpiar cuotaSeleccionada (necesario para background tasks)
    const cuotaIdParaBg = cuotaSeleccionada.value?.id
    cuotaSeleccionada.value = null
    formPago.valor = 0
    formPago.tipo_pago = 'efectivo'
    formPago.aplicaImpuesto4x1000 = false
    destinoExcedente.value = null
    actividadesSeleccionadas.value.clear()
    
    // Fire-and-forget: persistir historial en comprobantes + recargar datos
    // Todas estas operaciones se completan en background sin bloquear la UI
    ;(async () => {
      try {
        // Esperar a que las tareas secundarias del store terminen (historial_comprobantes insert)
        if (result._bgPromise) await result._bgPromise
        
        if (seCompletoPago && historialPagos.length >= 2) {
          const historialId = result.insertedHistorialComprobanteId
          if (historialId) {
            await supabase.from('historial_comprobantes')
              .update({ historial_pagos: historialPagos }).eq('id', historialId)
          } else if (cuotaIdParaBg) {
            const { data: ultimoHistorial } = await supabase
              .from('historial_comprobantes').select('id')
              .eq('cuota_id', cuotaIdParaBg).eq('motivo', 'completar_pago_parcial')
              .order('fecha_actualizacion', { ascending: false }).limit(1).maybeSingle()
            if (ultimoHistorial?.id) {
              await supabase.from('historial_comprobantes')
                .update({ historial_pagos: historialPagos }).eq('id', ultimoHistorial.id)
            }
          }
        }
      } catch (e) {
        console.warn('No se pudo guardar desglose del historial de pagos:', e)
      }
      
      // Recargar datos en paralelo en background
      const recargasFinales = [
        cuotasStore.fetchCuotasNatillera(id, { skipMoraUpdate: true }),
        recalcularSancionesMes()
      ]
      if (vistaAgrupada.value) {
        recargasFinales.push(cargarActividadesPendientesPorSocio())
      }
      Promise.allSettled(recargasFinales)
    })()
  } else {
    // Si hay error, desactivar la animación
    mostrandoAnimacionPago.value = false
    alert('Error: ' + result.error)
  }
}

function generarImagenComprobante() {
  return new Promise((resolve) => {
    try {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      
      const esParcial = pagoRegistrado.value?.esParcial || false
      const teniaPagoParcial = pagoRegistrado.value?.teniaPagoParcial || false
      const historialPagos = pagoRegistrado.value?.historialPagos || []
      const codigoComprobante = pagoRegistrado.value?.codigoComprobante
      const tieneSancion = pagoRegistrado.value?.tieneSancion && pagoRegistrado.value?.valorSancionPagada > 0
      const tieneActividades = pagoRegistrado.value?.tieneActividades && pagoRegistrado.value?.actividadesPagadas?.length > 0
      const cantidadActividades = tieneActividades ? pagoRegistrado.value.actividadesPagadas.length : 0
      // Contar actividades con códigos de comprobante para ajustar altura
      const actividadesConCodigo = tieneActividades 
        ? pagoRegistrado.value.actividadesPagadas.filter(a => a.codigo_comprobante).length 
        : 0
      const width = 480
      // Altura compacta: base más pequeña, secciones más compactas + espacio para header con chulo
      let height = 550 // Base más compacta + espacio para header
      // Agregar espacio para pago parcial si aplica
      if (esParcial) {
        height += 80
      }
      // Agregar espacio para historial de pagos (más de un abono en historial_pagos_cuota; altura según líneas de conceptos)
      if (historialPagos.length > 1) {
        let histExtra = 22 + 10
        historialPagos.forEach((item) => {
          const n = (item.conceptos || []).length
          histExtra += 22 + n * 12 + 18
        })
        height += histExtra
      }
      const scale = 2
      
      canvas.width = width * scale
      canvas.height = height * scale
      ctx.scale(scale, scale)
      
      // === FONDO DEGRADADO MODERNO ===
      const bgGradient = ctx.createLinearGradient(0, 0, width, height)
      bgGradient.addColorStop(0, '#0f172a')
      bgGradient.addColorStop(0.5, '#1e293b')
      bgGradient.addColorStop(1, '#0f172a')
      ctx.fillStyle = bgGradient
      ctx.fillRect(0, 0, width, height)
      
      // === EFECTOS DE LUZ (glassmorphism style) ===
      // Luz superior derecha
      const light1 = ctx.createRadialGradient(width - 80, 100, 0, width - 80, 100, 200)
      light1.addColorStop(0, 'rgba(16, 185, 129, 0.3)')
      light1.addColorStop(1, 'transparent')
      ctx.fillStyle = light1
      ctx.fillRect(0, 0, width, height)
      
      // Luz inferior izquierda
      const light2 = ctx.createRadialGradient(80, height - 150, 0, 80, height - 150, 180)
      light2.addColorStop(0, 'rgba(6, 182, 212, 0.2)')
      light2.addColorStop(1, 'transparent')
      ctx.fillStyle = light2
      ctx.fillRect(0, 0, width, height)
      
      // === HEADER ===
      // Chulo verde y título "Comprobante de Pago"
      const headerY = 40
      const chuloSize = 48
      const chuloX = width / 2 - 100
      const chuloY = headerY
      
      // Círculo verde con gradiente para el chulo
      const chuloGradient = ctx.createRadialGradient(chuloX + chuloSize/2, chuloY + chuloSize/2, 0, chuloX + chuloSize/2, chuloY + chuloSize/2, chuloSize/2)
      chuloGradient.addColorStop(0, '#10b981')
      chuloGradient.addColorStop(1, '#059669')
      ctx.fillStyle = chuloGradient
      ctx.beginPath()
      ctx.arc(chuloX + chuloSize/2, chuloY + chuloSize/2, chuloSize/2, 0, Math.PI * 2)
      ctx.fill()
      
      // Sombra del chulo
      ctx.shadowColor = 'rgba(16, 185, 129, 0.4)'
      ctx.shadowBlur = 12
      ctx.shadowOffsetX = 0
      ctx.shadowOffsetY = 4
      ctx.beginPath()
      ctx.arc(chuloX + chuloSize/2, chuloY + chuloSize/2, chuloSize/2, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowColor = 'transparent'
      ctx.shadowBlur = 0
      ctx.shadowOffsetX = 0
      ctx.shadowOffsetY = 0
      
      // Checkmark blanco dentro del círculo
      ctx.strokeStyle = 'white'
      ctx.fillStyle = 'white'
      ctx.lineWidth = 3.5
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(chuloX + chuloSize/2 - 10, chuloY + chuloSize/2)
      ctx.lineTo(chuloX + chuloSize/2 - 4, chuloY + chuloSize/2 + 6)
      ctx.lineTo(chuloX + chuloSize/2 + 10, chuloY + chuloSize/2 - 8)
      ctx.stroke()
      
      // Título "Comprobante de Pago"
      ctx.fillStyle = 'rgba(255,255,255,0.95)'
      ctx.font = 'bold 28px Arial'
      ctx.textAlign = 'left'
      ctx.fillText('Comprobante de Pago', chuloX + chuloSize + 16, chuloY + 32)
      
      ctx.fillStyle = 'rgba(255,255,255,0.6)'
      ctx.font = '12px Arial'
      ctx.textAlign = 'right'
      ctx.fillText('natillerapp', width - 32, 52)
      
      // Línea decorativa con gradiente verde-azul
      const lineGradient = ctx.createLinearGradient(32, 0, width - 32, 0)
      lineGradient.addColorStop(0, 'transparent')
      lineGradient.addColorStop(0.3, '#10b981')
      lineGradient.addColorStop(0.5, '#06b6d4')
      lineGradient.addColorStop(0.7, '#10b981')
      lineGradient.addColorStop(1, 'transparent')
      ctx.strokeStyle = lineGradient
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(32, headerY + chuloSize + 15)
      ctx.lineTo(width - 32, headerY + chuloSize + 15)
      ctx.stroke()
      
      // === TARJETA GLASSMORPHISM ===
      const cardY = headerY + chuloSize + 35
      // Altura compacta de la tarjeta
      let cardHeight = height - cardY - 20 // Altura dinámica basada en el contenido total
      const cardMargin = 24
      
      // Fondo de la tarjeta blanca con glassmorphism
      ctx.fillStyle = 'rgba(255,255,255,0.98)'
      ctx.beginPath()
      ctx.roundRect(cardMargin, cardY, width - cardMargin*2, cardHeight, 24)
      ctx.fill()
      
      // Sombra sutil para profundidad
      ctx.shadowColor = 'rgba(0,0,0,0.1)'
      ctx.shadowBlur = 10
      ctx.shadowOffsetX = 0
      ctx.shadowOffsetY = 4
      ctx.beginPath()
      ctx.roundRect(cardMargin, cardY, width - cardMargin*2, cardHeight, 24)
      ctx.fill()
      ctx.shadowColor = 'transparent'
      ctx.shadowBlur = 0
      ctx.shadowOffsetX = 0
      ctx.shadowOffsetY = 0
      
      const cardInnerX = cardMargin + 28
      const cardInnerWidth = width - cardMargin*2 - 56
      
      // === SECCIÓN 1: INFORMACIÓN DEL PAGO ===
      let currentY = cardY + 20
      
      // Etiqueta "MONTO PAGADO"
      ctx.fillStyle = '#6b7280'
      ctx.font = 'bold 9px Arial'
      ctx.textAlign = 'center'
      ctx.fillText('MONTO PAGADO', width/2, currentY + 12)
      
      // Valor pagado
      const valorText = '$' + formatMoney(pagoRegistrado.value?.valor)
      ctx.font = 'bold 40px Arial'
      const valorGradient = ctx.createLinearGradient(0, currentY, 0, currentY + 50)
      valorGradient.addColorStop(0, '#059669')
      valorGradient.addColorStop(1, '#10b981')
      ctx.fillStyle = valorGradient
      ctx.textAlign = 'center'
      ctx.fillText(valorText, width/2, currentY + 50)
      
      // Desglose por forma de pago (si existe)
      const vEf = pagoRegistrado.value?.valorEfectivo || 0
      const vTr = pagoRegistrado.value?.valorTransferencia || 0
      if (vEf > 0 || vTr > 0) {
        currentY += 30
        ctx.font = '9px Arial'
        ctx.textAlign = 'center'
        ctx.fillStyle = '#4b5563'
        const partes = []
        if (vEf > 0) partes.push('Efectivo: $' + formatMoney(vEf))
        if (vTr > 0) partes.push('Transferencia: $' + formatMoney(vTr))
        ctx.fillText(partes.join('   ·   '), width/2, currentY + 4)
      }
      
      // Estado del pago
      currentY += 30
      const estadoBadgeY = currentY
      const esParcialEstado = pagoRegistrado.value?.esParcial || false
      ctx.fillStyle = esParcialEstado ? '#fef3c7' : '#dcfce7'
      ctx.beginPath()
      ctx.roundRect(width/2 - 55, estadoBadgeY, 110, 24, 12)
      ctx.fill()
      
      ctx.fillStyle = esParcialEstado ? '#f59e0b' : '#059669'
      ctx.font = 'bold 10px Arial'
      ctx.textAlign = 'center'
      ctx.fillText(esParcialEstado ? 'PAGO PARCIAL' : 'PAGO COMPLETO', width/2, estadoBadgeY + 16)
      
      // Código de comprobante sutil debajo del estado
      if (codigoComprobante) {
        ctx.fillStyle = '#9ca3af'
        ctx.font = '11px monospace'
        ctx.textAlign = 'center'
        ctx.fillText(codigoComprobante, width/2, estadoBadgeY + 38)
      }
      
      // Grid compacto: Socio, Período, Fecha, Forma de pago
      currentY += 35
      const gridY = currentY
      const gridItemHeight = 35
      const gridItemWidth = (cardInnerWidth - 20) / 2
      
      // Socio
      ctx.fillStyle = '#9ca3af'
      ctx.font = '8px Arial'
      ctx.textAlign = 'left'
      ctx.fillText('SOCIO', cardInnerX + 10, gridY + 12)
      ctx.fillStyle = '#1e293b'
      ctx.font = 'bold 12px Arial'
      const socioNombre = pagoRegistrado.value?.socioNombre || 'Socio'
      const maxSocioWidth = gridItemWidth - 20
      let socioTexto = socioNombre
      if (ctx.measureText(socioTexto).width > maxSocioWidth) {
        while (ctx.measureText(socioTexto + '...').width > maxSocioWidth && socioTexto.length > 0) {
          socioTexto = socioTexto.slice(0, -1)
        }
        socioTexto += '...'
      }
      ctx.fillText(socioTexto, cardInnerX + 10, gridY + 25)
      
      // Período
      ctx.fillStyle = '#9ca3af'
      ctx.font = '8px Arial'
      ctx.fillText('PERÍODO', cardInnerX + 10 + gridItemWidth, gridY + 12)
      ctx.fillStyle = '#1e293b'
      ctx.font = 'bold 12px Arial'
      const periodoTexto = (pagoRegistrado.value?.periodo || 'N/A').substring(0, 25)
      ctx.fillText(periodoTexto, cardInnerX + 10 + gridItemWidth, gridY + 25)
      
      // Fecha
      ctx.fillStyle = '#9ca3af'
      ctx.font = '8px Arial'
      ctx.fillText('FECHA', cardInnerX + 10, gridY + gridItemHeight + 12)
      ctx.fillStyle = '#1e293b'
      ctx.font = 'bold 12px Arial'
      const fechaTexto = pagoRegistrado.value?.fecha || pagoRegistrado.value?.fechaCorta || 'N/A'
      // Si la fecha contiene un salto de línea, dividirla en dos líneas
      if (fechaTexto.includes('\n')) {
        const [fechaParte, horaParte] = fechaTexto.split('\n')
        ctx.fillText(fechaParte, cardInnerX + 10, gridY + gridItemHeight + 22)
        ctx.font = 'bold 10px Arial'
        ctx.fillText(horaParte, cardInnerX + 10, gridY + gridItemHeight + 32)
      } else {
        ctx.font = 'bold 12px Arial'
        ctx.fillText(fechaTexto, cardInnerX + 10, gridY + gridItemHeight + 25)
      }
      
      // Forma de pago
      ctx.fillStyle = '#9ca3af'
      ctx.font = '8px Arial'
      ctx.fillText('FORMA DE PAGO', cardInnerX + 10 + gridItemWidth, gridY + gridItemHeight + 12)
      ctx.fillStyle = '#1e293b'
      ctx.font = 'bold 12px Arial'
      const tipoPagoTexto = pagoRegistrado.value?.tipoPago === 'transferencia' ? 'Transferencia' : 'Efectivo'
      ctx.fillText(tipoPagoTexto, cardInnerX + 10 + gridItemWidth, gridY + gridItemHeight + 25)
      
      currentY = gridY + gridItemHeight * 2 + 15
      
      // === SECCIÓN 2: CONCEPTOS PAGADOS ===
      const conceptosY = currentY
      let conceptosHeight = 60
      
      // Fondo de la sección
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.roundRect(cardInnerX, conceptosY, cardInnerWidth, conceptosHeight, 12)
      ctx.fill()
      
      ctx.strokeStyle = '#e5e7eb'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.roundRect(cardInnerX, conceptosY, cardInnerWidth, conceptosHeight, 12)
      ctx.stroke()
      
      // Título
      ctx.fillStyle = '#6b7280'
      ctx.font = 'bold 9px Arial'
      ctx.textAlign = 'left'
      ctx.fillText('CONCEPTOS PAGADOS', cardInnerX + 10, conceptosY + 15)
      
      // Conceptos en fila compacta
      let conceptoX = cardInnerX + 10
      const conceptoSpacing = 8
      const conceptoItemHeight = 35
      const conceptoY = conceptosY + 22
      
      // Cuota
      if (pagoRegistrado.value?.valorCuotaPagada > 0) {
        ctx.fillStyle = '#f0fdf4'
        ctx.beginPath()
        ctx.roundRect(conceptoX, conceptoY, 100, conceptoItemHeight, 8)
        ctx.fill()
        ctx.strokeStyle = '#bbf7d0'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.roundRect(conceptoX, conceptoY, 100, conceptoItemHeight, 8)
        ctx.stroke()
        
        ctx.fillStyle = '#065f46'
        ctx.font = 'bold 10px Arial'
        ctx.textAlign = 'left'
        ctx.fillText('Cuota', conceptoX + 8, conceptoY + 14)
        ctx.font = 'bold 12px Arial'
        ctx.fillText('$' + formatMoney(pagoRegistrado.value?.valorCuotaPagada || 0), conceptoX + 8, conceptoY + 28)
        conceptoX += 108
      }
      
      // Sanción
      if (tieneSancion) {
        ctx.fillStyle = '#fef2f2'
        ctx.beginPath()
        ctx.roundRect(conceptoX, conceptoY, 100, conceptoItemHeight, 8)
        ctx.fill()
        ctx.strokeStyle = '#fecaca'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.roundRect(conceptoX, conceptoY, 100, conceptoItemHeight, 8)
        ctx.stroke()
        
        // Icono de sanción: círculo rojo con signo de admiración
        const iconX = conceptoX + 8
        const iconY = conceptoY + 8
        const iconSize = 14
        
        // Círculo de fondo rojo con gradiente
        const iconGradient = ctx.createRadialGradient(iconX + iconSize/2, iconY + iconSize/2, 0, iconX + iconSize/2, iconY + iconSize/2, iconSize/2)
        iconGradient.addColorStop(0, '#ef4444')
        iconGradient.addColorStop(1, '#dc2626')
        ctx.fillStyle = iconGradient
        ctx.beginPath()
        ctx.arc(iconX + iconSize/2, iconY + iconSize/2, iconSize/2, 0, Math.PI * 2)
        ctx.fill()
        
        // Sombra sutil
        ctx.shadowColor = 'rgba(220, 38, 38, 0.3)'
        ctx.shadowBlur = 4
        ctx.shadowOffsetX = 0
        ctx.shadowOffsetY = 2
        ctx.beginPath()
        ctx.arc(iconX + iconSize/2, iconY + iconSize/2, iconSize/2, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowColor = 'transparent'
        ctx.shadowBlur = 0
        ctx.shadowOffsetX = 0
        ctx.shadowOffsetY = 0
        
        // Signo de admiración blanco
        ctx.fillStyle = 'white'
        ctx.font = 'bold 11px Arial'
        ctx.textAlign = 'center'
        ctx.fillText('!', iconX + iconSize/2, iconY + iconSize/2 + 4)
        
        // Texto "Sanción"
        ctx.fillStyle = '#991b1b'
        ctx.font = 'bold 10px Arial'
        ctx.textAlign = 'left'
        ctx.fillText('Sanción', iconX + iconSize + 6, conceptoY + 14)
        ctx.font = 'bold 12px Arial'
        ctx.fillText('$' + formatMoney(pagoRegistrado.value?.valorSancionPagada || 0), conceptoX + 8, conceptoY + 28)
        conceptoX += 108
      }
      
      // Actividades - Mostrar cada una en su propia tarjeta o total si no hay detalle
      const tieneActividadesParaMostrar = tieneActividades || (pagoRegistrado.value?.valorActividadesPagado || 0) > 0
      const valorActividadesTotal = pagoRegistrado.value?.valorActividadesPagado || 0
      let actividadX = conceptoX
      let actividadY = conceptoY
      const actividadWidth = 100
      const actividadHeight = conceptoItemHeight
      const actividadSpacing = 8
      
      if (tieneActividadesParaMostrar) {
        // Mostrar todas las actividades pagadas (ya están filtradas en reenviarComprobante)
        const actividades = (pagoRegistrado.value?.actividadesPagadas || []).filter(a => a)
        
        (actividades.length > 0 ? actividades : [{ descripcion: 'Actividades', valor_pendiente: valorActividadesTotal, valor_asignado: valorActividadesTotal, valor_pagado_anterior: 0 }]).forEach((actividad, index) => {
          if (!actividad) return
          
          // Si no cabe en la fila actual, pasar a la siguiente
          if (actividadX + actividadWidth > cardInnerX + cardInnerWidth - 10) {
            actividadX = cardInnerX + 10
            actividadY += actividadHeight + actividadSpacing
          }
          
          const descripcionCompleta = actividad?.descripcion || actividad?.actividad?.descripcion || 'Actividad'
          let descripcionActividad = descripcionCompleta.split(' - ')[0].trim() || 'Actividad'
          
          // Truncar si es muy larga
          const maxWidth = actividadWidth - 16
          ctx.font = 'bold 10px Arial'
          if (ctx.measureText(descripcionActividad).width > maxWidth) {
            while (ctx.measureText(descripcionActividad + '...').width > maxWidth && descripcionActividad.length > 0) {
              descripcionActividad = descripcionActividad.slice(0, -1)
            }
            descripcionActividad += '...'
          }
          
          const valorActividad = (actividad?.valor_pendiente || 0) || (actividad?.valor_asignado || 0)
          
          // Fondo
          ctx.fillStyle = '#faf5ff'
          ctx.beginPath()
          ctx.roundRect(actividadX, actividadY, actividadWidth, actividadHeight, 8)
          ctx.fill()
          ctx.strokeStyle = '#e9d5ff'
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.roundRect(actividadX, actividadY, actividadWidth, actividadHeight, 8)
          ctx.stroke()
          
          // Texto
          ctx.fillStyle = '#6b21a8'
          ctx.font = 'bold 10px Arial'
          ctx.textAlign = 'left'
          ctx.fillText(descripcionActividad, actividadX + 8, actividadY + 14)
          ctx.font = 'bold 12px Arial'
          ctx.fillText('$' + formatMoney(valorActividad), actividadX + 8, actividadY + 28)
          
          actividadX += actividadWidth + actividadSpacing
        })
      }
      
      // Cuotas de préstamos - Mostrar cada una en su propia tarjeta o total si no hay detalle
      const tieneCuotasPrestamosParaMostrar = pagoRegistrado.value?.tieneCuotasPrestamos || (pagoRegistrado.value?.valorCuotasPrestamosPagado || 0) > 0
      const valorCuotasPrestamosTotal = pagoRegistrado.value?.valorCuotasPrestamosPagado || 0
      
      if (tieneCuotasPrestamosParaMostrar) {
        const cuotasPrestamos = (pagoRegistrado.value?.cuotasPrestamosPagadas || []).filter(cp => cp)
        
        (cuotasPrestamos.length > 0 ? cuotasPrestamos : [{ nombre: 'Cuotas de préstamos', valor: valorCuotasPrestamosTotal }]).forEach((cuotaPrestamo, index) => {
          if (!cuotaPrestamo) return
          
          // Si no cabe en la fila actual, pasar a la siguiente
          if (actividadX + actividadWidth > cardInnerX + cardInnerWidth - 10) {
            actividadX = cardInnerX + 10
            actividadY += actividadHeight + actividadSpacing
          }
          
          let nombreCuotaPrestamo = cuotaPrestamo.nombre || `Cuota préstamo #${cuotaPrestamo.numero_cuota || ''}`
          
          // Truncar si es muy larga
          const maxWidth = actividadWidth - 16
          ctx.font = 'bold 10px Arial'
          if (ctx.measureText(nombreCuotaPrestamo).width > maxWidth) {
            while (ctx.measureText(nombreCuotaPrestamo + '...').width > maxWidth && nombreCuotaPrestamo.length > 0) {
              nombreCuotaPrestamo = nombreCuotaPrestamo.slice(0, -1)
            }
            nombreCuotaPrestamo += '...'
          }
          
          const valorCuotaPrestamo = cuotaPrestamo.valor || 0
          
          // Fondo
          ctx.fillStyle = '#eff6ff'
          ctx.beginPath()
          ctx.roundRect(actividadX, actividadY, actividadWidth, actividadHeight, 8)
          ctx.fill()
          ctx.strokeStyle = '#bfdbfe'
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.roundRect(actividadX, actividadY, actividadWidth, actividadHeight, 8)
          ctx.stroke()
          
          // Texto
          ctx.fillStyle = '#1e40af'
          ctx.font = 'bold 10px Arial'
          ctx.textAlign = 'left'
          ctx.fillText(nombreCuotaPrestamo, actividadX + 8, actividadY + 14)
          ctx.font = 'bold 12px Arial'
          ctx.fillText('$' + formatMoney(valorCuotaPrestamo), actividadX + 8, actividadY + 28)
          
          actividadX += actividadWidth + actividadSpacing
        })
      }

      // GMF 4×1000: total en CONCEPTOS (misma lógica que el modal); con varios abonos el detalle sigue en Historial
      const impuestoGmfCanvas = impuesto4x1000Comprobante.value || 0
      const mostrarGmfEnBloqueConceptos = impuestoGmfCanvas > 0
      if (mostrarGmfEnBloqueConceptos) {
        if (actividadX + actividadWidth > cardInnerX + cardInnerWidth - 10) {
          actividadX = cardInnerX + 10
          actividadY += actividadHeight + actividadSpacing
        }
        ctx.fillStyle = '#f0f9ff'
        ctx.beginPath()
        ctx.roundRect(actividadX, actividadY, actividadWidth, actividadHeight, 8)
        ctx.fill()
        ctx.strokeStyle = '#7dd3fc'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.roundRect(actividadX, actividadY, actividadWidth, actividadHeight, 8)
        ctx.stroke()
        ctx.fillStyle = '#0c4a6e'
        ctx.font = 'bold 10px Arial'
        ctx.textAlign = 'left'
        ctx.fillText('4×1000 (GMF)', actividadX + 8, actividadY + 14)
        ctx.font = 'bold 12px Arial'
        ctx.fillText('$' + formatMoney(impuestoGmfCanvas), actividadX + 8, actividadY + 28)
        actividadX += actividadWidth + actividadSpacing
      }
      
      // Ajustar altura de la sección si hay múltiples filas
      if (actividadY > conceptoY) {
        const alturaExtra = actividadY - conceptoY
        conceptosHeight = Math.max(conceptosHeight, alturaExtra + conceptoItemHeight + 10)
      }
      
      currentY = conceptosY + conceptosHeight + 10
      
      // === SECCIÓN 2B: HISTORIAL DE PAGOS (solo si hay más de un registro en historial_pagos_cuota) ===
      if (historialPagos.length > 1) {
        const historialY = currentY
        let historialHeight = 22
        historialPagos.forEach((item) => {
          const n = (item.conceptos || []).length
          historialHeight += 22 + n * 12 + 18
        })
        historialHeight += 10
        
        ctx.fillStyle = '#f8fafc'
        ctx.beginPath()
        ctx.roundRect(cardInnerX, historialY, cardInnerWidth, historialHeight, 12)
        ctx.fill()
        ctx.strokeStyle = '#e2e8f0'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.roundRect(cardInnerX, historialY, cardInnerWidth, historialHeight, 12)
        ctx.stroke()
        
        ctx.fillStyle = '#64748b'
        ctx.font = 'bold 9px Arial'
        ctx.textAlign = 'left'
        ctx.fillText('HISTORIAL DE PAGOS', cardInnerX + 10, historialY + 15)
        
        let itemTop = historialY + 22
        historialPagos.forEach((item) => {
          const tituloPago = item.formaPagoTexto
            ? `${item.pago}° Pago (${item.formaPagoTexto})`
            : `${item.pago}° Pago`
          ctx.fillStyle = '#475569'
          ctx.font = 'bold 9px Arial'
          ctx.textAlign = 'left'
          ctx.fillText(tituloPago, cardInnerX + 10, itemTop + 8)
          ctx.font = '8px Arial'
          ctx.fillStyle = '#94a3b8'
          ctx.textAlign = 'right'
          ctx.fillText(item.fecha || '', cardInnerX + cardInnerWidth - 10, itemTop + 8)
          ctx.textAlign = 'left'
          const conceptos = item.conceptos || []
          let cy = itemTop + 20
          ctx.fillStyle = '#64748b'
          ctx.font = '9px Arial'
          conceptos.forEach((c) => {
            const linea = `${c.nombre}: $${formatMoney(c.valor)}`
            const texto = linea.length > 52 ? linea.substring(0, 49) + '...' : linea
            ctx.fillText(texto, cardInnerX + 10, cy)
            cy += 12
          })
          ctx.fillStyle = '#059669'
          ctx.font = 'bold 10px Arial'
          ctx.textAlign = 'right'
          ctx.fillText('Total: $' + formatMoney(item.total), cardInnerX + cardInnerWidth - 10, cy + 4)
          ctx.textAlign = 'left'
          itemTop = cy + 22
        })
        
        currentY = historialY + historialHeight + 10
      }
      
      // === SECCIÓN 3: RESUMEN DE PAGO PARCIAL ===
      if (esParcial) {
        const infoParcialY = currentY
        const infoParcialHeight = 70
        
        // Fondo de la sección
        ctx.fillStyle = '#fef3c7'
        ctx.beginPath()
        ctx.roundRect(cardInnerX, infoParcialY, cardInnerWidth, infoParcialHeight, 12)
        ctx.fill()
        
        ctx.strokeStyle = '#fbbf24'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.roundRect(cardInnerX, infoParcialY, cardInnerWidth, infoParcialHeight, 12)
        ctx.stroke()
        
        // Título
        ctx.fillStyle = '#92400e'
        ctx.font = 'bold 9px Arial'
        ctx.textAlign = 'left'
        ctx.fillText('RESUMEN PARCIAL', cardInnerX + 10, infoParcialY + 15)
        
        // Total a pagar = obligación completa (cuota + sanción + actividades + cuotas de préstamos)
        const totalObligacion = (pagoRegistrado.value?.valorCuota || 0) + 
          (tieneSancion ? (pagoRegistrado.value?.sancion || 0) : 0) + 
          (tieneActividades ? (pagoRegistrado.value?.valorActividades || 0) : 0) +
          (pagoRegistrado.value?.totalCuotasPrestamos || 0)
        
        // Grid: Total a Pagar y Total Pagado
        const gridParcialY = infoParcialY + 22
        const gridItemWidth = (cardInnerWidth - 30) / 2
        
        // Total a Pagar (obligación completa)
        ctx.fillStyle = '#92400e'
        ctx.font = '8px Arial'
        ctx.fillText('TOTAL A PAGAR', cardInnerX + 10, gridParcialY + 10)
        ctx.fillStyle = '#78350f'
        ctx.font = 'bold 13px Arial'
        ctx.fillText('$' + formatMoney(totalObligacion), cardInnerX + 10, gridParcialY + 25)
        
        // Total Pagado
        ctx.fillStyle = '#92400e'
        ctx.font = '8px Arial'
        ctx.textAlign = 'right'
        ctx.fillText('TOTAL PAGADO', cardInnerX + cardInnerWidth - 10, gridParcialY + 10)
        ctx.fillStyle = '#059669'
        ctx.font = 'bold 13px Arial'
        ctx.fillText('$' + formatMoney(pagoRegistrado.value?.valorPagadoTotal || 0), cardInnerX + cardInnerWidth - 10, gridParcialY + 25)
        
        // Línea divisoria
        ctx.strokeStyle = '#fbbf24'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(cardInnerX + 10, gridParcialY + 32)
        ctx.lineTo(cardInnerX + cardInnerWidth - 10, gridParcialY + 32)
        ctx.stroke()
        
        // Pendiente
        ctx.fillStyle = '#92400e'
        ctx.font = 'bold 9px Arial'
        ctx.textAlign = 'left'
        ctx.fillText('PENDIENTE', cardInnerX + 10, gridParcialY + 45)
        ctx.fillStyle = '#f97316'
        ctx.font = 'bold 16px Arial'
        ctx.textAlign = 'right'
        ctx.fillText('$' + formatMoney(pagoRegistrado.value?.valorPendiente || 0), cardInnerX + cardInnerWidth - 10, gridParcialY + 45)
        
        currentY = infoParcialY + infoParcialHeight + 10
      }
      
      // === FOOTER ===
      const footerY = currentY + 8
      ctx.strokeStyle = '#e5e7eb'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(cardInnerX, footerY)
      ctx.lineTo(cardInnerX + cardInnerWidth, footerY)
      ctx.stroke()
      
      // Puntos decorativos
      const puntoSize = 3
      const puntoY = footerY + 14
      const textoFooter = 'Natillerapp'
      const textoWidth = ctx.measureText(textoFooter).width
      const puntoSpacing = 8
      
      // Punto izquierdo
      const puntoGradient1 = ctx.createRadialGradient(width/2 - textoWidth/2 - puntoSpacing, puntoY, 0, width/2 - textoWidth/2 - puntoSpacing, puntoY, puntoSize/2)
      puntoGradient1.addColorStop(0, '#10b981')
      puntoGradient1.addColorStop(1, '#059669')
      ctx.fillStyle = puntoGradient1
      ctx.beginPath()
      ctx.arc(width/2 - textoWidth/2 - puntoSpacing, puntoY, puntoSize/2, 0, Math.PI * 2)
      ctx.fill()
      
      // Sombra del punto izquierdo
      ctx.shadowColor = 'rgba(16, 185, 129, 0.4)'
      ctx.shadowBlur = 4
      ctx.shadowOffsetX = 0
      ctx.shadowOffsetY = 0
      ctx.beginPath()
      ctx.arc(width/2 - textoWidth/2 - puntoSpacing, puntoY, puntoSize/2, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowColor = 'transparent'
      ctx.shadowBlur = 0
      
      // Texto "Natillerapp" con gradiente
      const textoGradient = ctx.createLinearGradient(width/2 - textoWidth/2, footerY + 10, width/2 + textoWidth/2, footerY + 20)
      textoGradient.addColorStop(0, '#10b981')
      textoGradient.addColorStop(1, '#059669')
      ctx.fillStyle = textoGradient
      ctx.font = 'bold 10px Arial'
      ctx.textAlign = 'center'
      ctx.fillText(textoFooter, width/2, footerY + 18)
      
      // Punto derecho
      const puntoGradient2 = ctx.createRadialGradient(width/2 + textoWidth/2 + puntoSpacing, puntoY, 0, width/2 + textoWidth/2 + puntoSpacing, puntoY, puntoSize/2)
      puntoGradient2.addColorStop(0, '#10b981')
      puntoGradient2.addColorStop(1, '#059669')
      ctx.fillStyle = puntoGradient2
      ctx.beginPath()
      ctx.arc(width/2 + textoWidth/2 + puntoSpacing, puntoY, puntoSize/2, 0, Math.PI * 2)
      ctx.fill()
      
      // Sombra del punto derecho
      ctx.shadowColor = 'rgba(16, 185, 129, 0.4)'
      ctx.shadowBlur = 4
      ctx.shadowOffsetX = 0
      ctx.shadowOffsetY = 0
      ctx.beginPath()
      ctx.arc(width/2 + textoWidth/2 + puntoSpacing, puntoY, puntoSize/2, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowColor = 'transparent'
      ctx.shadowBlur = 0
      
      currentY = footerY + 24
      
      // Actualizar altura de la tarjeta
      cardHeight = currentY - cardY + 10
      
      // === BOTÓN DE CONFIRMACIÓN ===
      // Actualizar altura total del canvas
      height = currentY + 80
      canvas.height = height * scale
      
      // El botón debe quedar fuera de la tarjeta blanca, al final
      const btnY = currentY + 10
      
      // Sombra del botón para profundidad
      ctx.fillStyle = 'rgba(5, 150, 105, 0.3)'
      ctx.beginPath()
      ctx.roundRect(cardInnerX + 2, btnY + 2, cardInnerWidth, 52, 14)
      ctx.fill()
      
      // Botón con gradiente mejorado
      const btnGradient = ctx.createLinearGradient(cardInnerX, btnY, cardInnerX, btnY + 52)
      btnGradient.addColorStop(0, '#059669')
      btnGradient.addColorStop(0.5, '#10b981')
      btnGradient.addColorStop(1, '#047857')
      ctx.fillStyle = btnGradient
      ctx.beginPath()
      ctx.roundRect(cardInnerX, btnY, cardInnerWidth, 52, 14)
      ctx.fill()
      
      // Borde sutil del botón
      ctx.strokeStyle = 'rgba(255,255,255,0.2)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.roundRect(cardInnerX, btnY, cardInnerWidth, 52, 14)
      ctx.stroke()
      
      // Texto del botón con sombra
      ctx.fillStyle = 'rgba(0,0,0,0.1)'
      ctx.font = 'bold 16px Arial'
      ctx.textAlign = 'center'
      ctx.fillText('PAGO EXITOSO', cardInnerX + cardInnerWidth/2 + 1, btnY + 34)
      
      ctx.fillStyle = 'white'
      ctx.font = 'bold 16px Arial'
      ctx.textAlign = 'center'
      ctx.fillText('PAGO EXITOSO', cardInnerX + cardInnerWidth/2, btnY + 33)
      
      resolve(canvas)
    } catch (e) {
      console.error('Error generando canvas:', e)
      resolve(null)
    }
  })
}

/*
 * Imagen del comprobante lista ANTES del toque. Safari solo abre la hoja de compartir
 * (navigator.share) y ventanas nuevas (window.open) dentro del gesto del usuario: con un
 * `await toPng()` por delante rechazaba el share (NotAllowedError) y el antipopups se
 * comía el wa.me de reserva. Por eso la imagen se genera al mostrarse el comprobante y
 * los botones la usan de forma síncrona (mismo patrón que ComprobanteVariasCuotasModal).
 *
 * `origen` devuelve los datos del comprobante mientras su modal está abierto (o null):
 * cada vez que cambia se descarta la imagen anterior y se genera otra.
 */
function crearPreparadorComprobante({ elemento, origen, fondo, nombreArchivo }) {
  const archivo = ref(null)
  const preparando = ref(false)
  let temporizador = null
  let version = 0

  function cancelar() {
    clearTimeout(temporizador)
    temporizador = null
    version++
    archivo.value = null
    preparando.value = false
  }

  async function generar() {
    const miVersion = ++version
    await nextTick()
    const el = elemento.value
    if (!el) {
      if (miVersion === version) preparando.value = false
      return
    }
    try {
      const dataUrl = await toPng(el, { backgroundColor: fondo, pixelRatio: 2, quality: 1.0, cacheBust: true })
      const blob = await (await fetch(dataUrl)).blob()
      // Si el comprobante cambió o se cerró mientras se generaba, esta imagen ya no sirve.
      if (miVersion !== version) return
      archivo.value = new File([blob], nombreArchivo(), { type: 'image/png' })
    } catch (e) {
      if (miVersion !== version) return
      console.error('Error generando la imagen del comprobante:', e)
      notificationStore.error('No se pudo generar la imagen del comprobante. Toca de nuevo para reintentar.', 'Comprobante')
    } finally {
      if (miVersion === version) preparando.value = false
    }
  }

  function programar() {
    cancelar()
    if (!origen()) return
    preparando.value = true
    // Da tiempo a la transición de entrada del modal y a que se pinten fuentes e imágenes.
    temporizador = setTimeout(generar, 350)
  }

  watch(origen, programar)
  return { archivo, preparando, programar, cancelar }
}

/*
 * Guarda la imagen ya preparada. En iOS, <a download> sobre una imagen abre una vista
 * previa (o no hace nada en la PWA instalada); la hoja de compartir ofrece «Guardar
 * imagen». Debe llamarse de forma síncrona desde el clic, sin await por delante.
 */
function guardarImagenComprobante(archivo) {
  if (detectIosPlatform() && navigator.canShare && navigator.canShare({ files: [archivo] })) {
    navigator.share({ files: [archivo] }).catch(e => {
      if (e?.name !== 'AbortError') notificationStore.error('No se pudo guardar la imagen', 'Comprobante')
    })
    return
  }
  const url = URL.createObjectURL(archivo)
  const link = document.createElement('a')
  link.download = archivo.name
  link.href = url
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function abrirWhatsAppConTexto(telefono, mensaje) {
  window.open(`https://wa.me/${numeroWhatsApp(telefono)}?text=${encodeURIComponent(mensaje)}`, '_blank')
}

function descargarComprobante() {
  const archivo = archivoComprobantePago.value
  if (!archivo) {
    // La imagen falló o aún no existe: se vuelve a preparar y el siguiente toque la usa.
    preparadorComprobantePago.programar()
    return
  }
  guardarImagenComprobante(archivo)

  // Registrar auditoría de descarga de comprobante
  if (!pagoRegistrado.value) return
  const auditoria = useAuditoria()
  const cuotaIdParaAuditoria = pagoRegistrado.value.cuotaId || null
  const promesaAuditoria = auditoria.registrar({
    tipoAccion: 'DOWNLOAD',
    entidad: 'comprobante',
    entidadId: cuotaIdParaAuditoria,
    descripcion: `Se descargó comprobante de pago de ${pagoRegistrado.value.socioNombre || 'socio'} (Código: ${pagoRegistrado.value.codigoComprobante || 'N/A'})`,
    natilleraId: id || null,
    detalles: {
      tipo_comprobante: 'pago_cuota',
      codigo_comprobante: pagoRegistrado.value.codigoComprobante || null,
      socio_nombre: pagoRegistrado.value.socioNombre || null,
      valor: pagoRegistrado.value.valor || null,
      valor_total: pagoRegistrado.value.valorPagadoTotal || null,
      es_parcial: pagoRegistrado.value.esParcial || false,
      cuota_id: cuotaIdParaAuditoria
    }
  })
  registrarAuditoriaEnSegundoPlano(promesaAuditoria)
}

function auditarEnvioComprobantePago(metodo, sufijo) {
  const pago = pagoRegistrado.value
  if (!pago?.cuotaId) return
  const auditoria = useAuditoria()
  registrarAuditoriaEnSegundoPlano(auditoria.registrar({
    tipoAccion: 'SEND',
    entidad: 'comprobante',
    entidadId: pago.cuotaId,
    descripcion: `Se envió comprobante de pago por WhatsApp${sufijo} a ${pago.socioNombre || 'socio'} (Código: ${pago.codigoComprobante || 'N/A'})`,
    natilleraId: id,
    detalles: {
      tipo_comprobante: 'pago_cuota',
      metodo_envio: metodo,
      codigo_comprobante: pago.codigoComprobante,
      socio_nombre: pago.socioNombre,
      socio_telefono: pago.socioTelefono,
      valor: pago.valor,
      valor_total: pago.valorPagadoTotal,
      es_parcial: pago.esParcial
    }
  }))
}

// Síncrono de principio a fin hasta navigator.share / window.open: ver crearPreparadorComprobante.
function compartirWhatsApp() {
  if (!pagoRegistrado.value) return
  const archivo = archivoComprobantePago.value
  if (!archivo) {
    preparadorComprobantePago.programar()
    return
  }
  const periodo = pagoRegistrado.value.periodo || pagoRegistrado.value.descripcionCuota || 'N/A'
  const mensaje = `${pagoRegistrado.value.socioNombre || 'Socio'} - ${periodo}`

  if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
    navigator.share({
      files: [archivo],
      title: `Comprobante de Pago - ${pagoRegistrado.value.socioNombre}`,
      text: mensaje
    })
      .then(() => auditarEnvioComprobantePago('whatsapp', ''))
      .catch(e => {
        // AbortError = el usuario cerró la hoja: no es un fallo ni se abre WhatsApp.
        if (e?.name === 'AbortError') return
        console.error('Error compartiendo:', e)
        notificationStore.error('No se pudo compartir la imagen. Descárgala y adjúntala en WhatsApp.', 'Comprobante')
      })
    return
  }

  // Sin compartir archivos (escritorio): descargar y abrir WhatsApp con el texto, todo
  // dentro del mismo toque para que el antipopups no bloquee la ventana.
  guardarImagenComprobante(archivo)
  const telefono = pagoRegistrado.value.socioTelefono?.replace(/\D/g, '')
  if (telefono) {
    abrirWhatsAppConTexto(telefono, mensaje)
    auditarEnvioComprobantePago('whatsapp_fallback', ' (fallback)')
  }
  notificationStore.success('La imagen se descargó: adjúntala en el chat de WhatsApp.', 'Comprobante', 4000)
}

function descargarComprobanteModificacion() {
  const archivo = archivoComprobanteModificacion.value
  if (!archivo) {
    preparadorComprobanteModificacion.programar()
    return
  }
  guardarImagenComprobante(archivo)

  // Registrar auditoría de descarga de comprobante
  const mod = modificacionRegistrada.value
  if (!mod) return
  const auditoria = useAuditoria()
  registrarAuditoriaEnSegundoPlano(auditoria.registrar({
    tipoAccion: 'DOWNLOAD',
    entidad: 'comprobante',
    entidadId: mod.cuotaId,
    descripcion: `Se descargó comprobante de modificación de ${mod.socioNombre || 'socio'} (Código anterior: ${mod.codigoAnterior || 'N/A'}, Código nuevo: ${mod.codigoNuevo || 'N/A'})`,
    natilleraId: id,
    detalles: {
      tipo_comprobante: 'modificacion_cuota',
      codigo_comprobante_anterior: mod.codigoAnterior,
      codigo_comprobante_nuevo: mod.codigoNuevo,
      socio_nombre: mod.socioNombre,
      valor_anterior: mod.valorAnterior,
      valor_nuevo: mod.valorNuevo
    }
  }))
}

// Síncrono hasta navigator.share / window.open: ver crearPreparadorComprobante.
function compartirWhatsAppModificacion() {
  const mod = modificacionRegistrada.value
  if (!mod) return
  const archivo = archivoComprobanteModificacion.value
  if (!archivo) {
    preparadorComprobanteModificacion.programar()
    return
  }
  const periodo = mod.periodo || 'N/A'
  const mensaje = `${mod.socioNombre || 'Socio'} - Modificación: ${periodo}`

  if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
    navigator.share({
      files: [archivo],
      title: 'Comprobante de Modificación',
      text: mensaje
    })
      .then(() => {
        if (!mod.cuotaId) return
        const auditoria = useAuditoria()
        registrarAuditoriaEnSegundoPlano(auditoria.registrar({
          tipoAccion: 'SEND',
          entidad: 'comprobante',
          entidadId: mod.cuotaId,
          descripcion: `Se envió comprobante de modificación por WhatsApp a ${mod.socioNombre || 'socio'} (Código anterior: ${mod.codigoAnterior || 'N/A'}, Código nuevo: ${mod.codigoNuevo || 'N/A'})`,
          natilleraId: id,
          detalles: {
            tipo_comprobante: 'modificacion_cuota',
            metodo_envio: 'whatsapp_share',
            codigo_comprobante_anterior: mod.codigoAnterior,
            codigo_comprobante_nuevo: mod.codigoNuevo,
            socio_nombre: mod.socioNombre,
            socio_telefono: mod.socioTelefono,
            valor_anterior: mod.valorAnterior,
            valor_nuevo: mod.valorNuevo
          }
        }))
      })
      .catch(e => {
        if (e?.name === 'AbortError') return
        console.error('Error compartiendo:', e)
        notificationStore.error('No se pudo compartir la imagen. Descárgala y adjúntala en WhatsApp.', 'Comprobante')
      })
    return
  }

  // Sin compartir archivos: descargar y abrir WhatsApp dentro del mismo toque.
  guardarImagenComprobante(archivo)
  const telefono = mod.socioTelefono?.replace(/\D/g, '')
  if (telefono) abrirWhatsAppConTexto(telefono, mensaje)
  notificationStore.success('La imagen se descargó: adjúntala en el chat de WhatsApp.', 'Comprobante', 4000)
}

function cerrarConfirmacion() {
  modalConfirmacion.value = false
  pagoRegistrado.value = null
  mostrarIndicadorScroll.value = false
  if (!__modalStackSync.skip) __modalStackSync.afterDismiss?.()
}

function verificarScrollComprobante() {
  if (!scrollComprobanteRef.value) return
  
  const { scrollTop, scrollHeight, clientHeight } = scrollComprobanteRef.value
  const hayContenidoAbajo = scrollHeight > clientHeight
  const estaAlFinal = scrollTop + clientHeight >= scrollHeight - 10 // 10px de margen
  const haHechoScroll = scrollTop > 5 // Si ha hecho scroll más de 5px, ocultar
  
  // Ocultar inmediatamente si el usuario hace scroll
  if (haHechoScroll) {
    mostrarIndicadorScroll.value = false
    return
  }
  
  // Mostrar indicador solo si hay contenido para hacer scroll y no está al final
  mostrarIndicadorScroll.value = hayContenidoAbajo && !estaAlFinal
}

// Verificar si hay scroll disponible cuando se abre el modal
watch(modalConfirmacion, async (nuevoValor) => {
  if (nuevoValor) {
    await nextTick()
    setTimeout(() => {
      verificarScrollComprobante()
    }, 300) // Esperar un poco para que el contenido se renderice
  } else {
    mostrarIndicadorScroll.value = false
  }
})

async function reenviarComprobante(cuota) {
  cargandoComprobanteReenvio.value = true
  // Lanzar historial en paralelo para reducir tiempo total (se espera más abajo)
  const historialPromise = supabase
    .from('historial_pagos_cuota')
    .select('fecha_pago, forma_pago, valor_total, valor_cuota, valor_sancion, valor_actividades, valor_cuotas_prestamo, impuesto_4x1000, detalle_actividades, total_a_pagar, detalle_cuotas_prestamo, valor_ahorro_adicional, detalle_abonos_siguientes')
    .eq('cuota_id', cuota.id)
    .order('fecha_pago', { ascending: true })
    .then(res => res)

  try {
  // Usar el campo valor_pagado_sancion de la BD: ahí se guarda lo abonado a sanciones.
  // valor_pagado en BD = solo lo abonado a la cuota; total = valor_pagado + valor_pagado_sancion.
  // IMPORTANTE: Si la cuota tiene no_calcular_multa marcado, la sanción debe ser 0
  const tieneNoCalcularMulta = cuota.no_calcular_multa
  const valorCuota = parseFloat(cuota.valor_cuota) || 0
  const valorCuotaPagada = parseFloat(cuota.valor_pagado) || 0
  const valorSancionPagada = tieneNoCalcularMulta ? 0 : (parseFloat(cuota.valor_pagado_sancion) || 0)
  const sancion = tieneNoCalcularMulta ? 0 : getSancionCuotaDetalle(cuota)
  const valorMultaEnBD = tieneNoCalcularMulta ? 0 : (parseFloat(cuota.valor_multa) || 0)
  const sancionTotal = tieneNoCalcularMulta ? 0 : (valorMultaEnBD > 0 ? valorMultaEnBD : sancion)
  // Desglose por forma de pago (columnas nuevas). Para cuotas antiguas sin desglose, derivar desde tipo_pago.
  let valorEfectivo = parseFloat(cuota.valor_pagado_efectivo) || 0
  let valorTransferencia = parseFloat(cuota.valor_pagado_transferencia) || 0
  const totalDesglose = valorEfectivo + valorTransferencia
  if (totalDesglose === 0) {
    const tipoPagoCuota = (cuota.tipo_pago || 'efectivo').toLowerCase()
    if (tipoPagoCuota === 'transferencia') {
      valorTransferencia = valorCuotaPagada + valorSancionPagada + (parseFloat(cuota.valor_pagado_actividades) || 0)
      valorEfectivo = 0
    } else {
      valorEfectivo = valorCuotaPagada + valorSancionPagada + (parseFloat(cuota.valor_pagado_actividades) || 0)
      valorTransferencia = 0
    }
  }
  
  // Fuente de verdad: lo abonado a actividades EN ESTA CUOTA (valor_pagado_actividades).
  // Así se incluyen actividades pagadas en esta cuota aunque pertenezcan a otro periodo.
  const valorActividadesPagadoEnCuota = parseFloat(cuota.valor_pagado_actividades) || 0

  // Periodo de la cuota (necesario para actividades/préstamos; se calcula una vez)
  let mesCuota = cuota.mes
  let anioCuota = cuota.anio
  const quincenaCuota = cuota.quincena
  if ((mesCuota == null || anioCuota == null) && cuota.fecha_limite) {
    const partes = String(cuota.fecha_limite).split('-')
    if (partes.length >= 2) {
      const anio = parseInt(partes[0], 10)
      const mes = parseInt(partes[1], 10)
      if (!Number.isNaN(mes) && !Number.isNaN(anio)) {
        mesCuota = mes
        anioCuota = anio
      }
    }
  }

  // Buscar actividades pagadas que corresponden al mismo periodo y quincena que esta cuota
  // (para desglose por nombre cuando aplica)
  let actividadesPagadas = []
  let totalActividades = valorActividadesPagadoEnCuota
  let cuotasPrestamosPagadas = []
  let totalCuotasPrestamos = 0

  /** Historial de pagos: en paralelo con socios_actividad y préstamos (antes se esperaba al final). */
  const promSociosActividad =
    cuota.socio_natillera_id && mesCuota != null && anioCuota != null && valorActividadesPagadoEnCuota > 0
      ? supabase
          .from('socios_actividad')
          .select(`
            *,
            actividades(
              id,
              tipo,
              descripcion
            )
          `)
          .eq('socio_natillera_id', cuota.socio_natillera_id)
          .eq('mes_pago', mesCuota)
          .eq('anio_pago', anioCuota)
          .in('estado', ['pagado', 'parcial'])
      : Promise.resolve({ data: [] })
  const promPrestamos =
    cuota.socio_natillera_id && mesCuota != null && anioCuota != null
      ? supabase
          .from('prestamos')
          .select('id')
          .eq('socio_natillera_id', cuota.socio_natillera_id)
          .in('estado', ['activo', 'pagado'])
      : Promise.resolve({ data: [] })

  // Consultas adicionales en PARALELO (antes eran seriales tras el Promise.all):
  // 1) Cuotas de préstamo abonadas DESDE esta cuota (basta cuota_id; el filtro por
  //    prestamo_id era redundante). 2) Respaldo legado de GMF, solo si la cuota no trae
  //    GMF propio y es transferencia/mixto (en efectivo nunca hay 4×1000).
  const tipoPagoLowerReenvio = (cuota.tipo_pago || '').toLowerCase()
  const gmfCuotaUpfront = Math.max(0, Math.round(parseFloat(cuota.impuesto_4x1000) || 0))
  const promPlanPagosPorCuota = cuota.id
    ? supabase
        .from('plan_pagos_prestamo')
        .select('id, prestamo_id, numero_cuota, valor_cuota, valor_pagado, fecha_pago, pagada, mes, anio, quincena')
        .eq('cuota_id', cuota.id)
    : Promise.resolve({ data: [] })
  const promRespaldoGmf =
    gmfCuotaUpfront <= 0 && cuota.id && (tipoPagoLowerReenvio === 'transferencia' || tipoPagoLowerReenvio === 'mixto')
      ? obtenerRespaldoGmfDesdeHistorialComprobantes(cuota.id)
      : Promise.resolve({ totalGmf: 0, historialPagos: null })
  // Datos frescos desde la BD: el objeto `cuota` del store puede estar desactualizado (cargado antes
  // de un pago/edición en otro dispositivo o antes de una reconciliación). La BD es la fuente
  // confiable, así que releemos GMF y fecha de pago aquí en vez de fiarnos solo del objeto en memoria.
  const promCuotaGmfFresh = cuota.id
    ? supabase.from('cuotas').select('impuesto_4x1000, fecha_pago').eq('id', cuota.id).maybeSingle()
    : Promise.resolve({ data: null })

  const [historialRes, sociosActividadRes, prestamosRes, planPagosPorCuotaRes, respaldoGmfRes, cuotaGmfFreshRes] = await Promise.all([
    historialPromise,
    promSociosActividad,
    promPrestamos,
    promPlanPagosPorCuota,
    promRespaldoGmf,
    promCuotaGmfFresh
  ])
  // La fuente confiable de GMF: el mayor entre el objeto en memoria y el valor fresco de la BD.
  const gmfCuotaConfiable = Math.max(
    gmfCuotaUpfront,
    Math.max(0, Math.round(parseFloat(cuotaGmfFreshRes?.data?.impuesto_4x1000) || 0))
  )
  // Fecha de pago confiable: la fresca de la BD si existe, si no la del objeto en memoria.
  const fechaPagoConfiable = cuotaGmfFreshRes?.data?.fecha_pago || cuota.fecha_pago
  let historialRows = historialRes.data
  const historialErrorPrimera = historialRes.error

  if (cuota.socio_natillera_id) {
    try {
      // Solo consultar si tenemos periodo válido (mes y año)
      if (mesCuota != null && anioCuota != null) {
        const sociosActividadData = sociosActividadRes.data
        if (sociosActividadData && sociosActividadData.length > 0) {
          const cuotaConPeriodo = {
            ...cuota,
            mes: mesCuota ?? cuota.mes,
            anio: anioCuota ?? cuota.anio,
            quincena: quincenaCuota ?? cuota.quincena
          }
          // Primero intentar con correspondencia estricta de quincena
          let actividadesFiltradas = sociosActividadData
            .filter(sa => {
              const actividad = Array.isArray(sa.actividades) ? sa.actividades[0] : sa.actividades
              if (!actividad || sa.valor_pagado <= 0) return false
              return actividadCorrespondeACuota(sa, cuotaConPeriodo, actividad)
            })
          // Si no hay resultados pero la cuota tiene valor_pagado_actividades,
          // incluir TODAS las actividades pagadas del mismo mes/anio (la actividad pudo haberse pagado en otra quincena)
          if (actividadesFiltradas.length === 0 && valorActividadesPagadoEnCuota > 0) {
            actividadesFiltradas = sociosActividadData.filter(sa => {
              const actividad = Array.isArray(sa.actividades) ? sa.actividades[0] : sa.actividades
              return actividad && sa.valor_pagado > 0
            })
          }
          actividadesPagadas = actividadesFiltradas.map(sa => {
            const actividad = Array.isArray(sa.actividades) ? sa.actividades[0] : sa.actividades
            return {
              id: sa.id,
              descripcion: actividad?.descripcion || 'Actividad',
              tipo: actividad?.tipo || 'otro',
              valor_pendiente: sa.valor_pagado,
              valor_asignado: sa.valor_asignado,
              valor_pagado_anterior: 0
            }
          })
          
          const totalDesdeQuery = actividadesPagadas.reduce((sum, a) => sum + (a.valor_pendiente || 0), 0)
          if (valorActividadesPagadoEnCuota > totalDesdeQuery) {
            const diferencia = valorActividadesPagadoEnCuota - totalDesdeQuery
            actividadesPagadas.push({
              id: null,
              descripcion: 'Actividades',
              tipo: 'otro',
              valor_pendiente: diferencia,
              valor_asignado: diferencia,
              valor_pagado_anterior: 0
            })
          }
          totalActividades = valorActividadesPagadoEnCuota
        } else if (valorActividadesPagadoEnCuota > 0) {
          // Intentar obtener nombres desde historial_pagos_cuota.detalle_actividades
          let usadoHistorial = false
          try {
            const histFallback = historialRows
            if (histFallback && histFallback.length > 0) {
              const detallesAll = histFallback
                .flatMap(r => Array.isArray(r.detalle_actividades) ? r.detalle_actividades : [])
              if (detallesAll.length > 0) {
                actividadesPagadas = detallesAll.map(a => ({
                  id: null,
                  descripcion: a.nombre || 'Actividad',
                  tipo: a.tipo || 'otro',
                  valor_pendiente: a.valor || 0,
                  valor_asignado: a.valor || 0,
                  valor_pagado_anterior: 0
                }))
                usadoHistorial = true
              }
            }
          } catch (eFallback) {
            console.warn('No se pudo obtener detalle_actividades de historial:', eFallback.message)
          }
          if (!usadoHistorial) {
            actividadesPagadas = [{
              id: null,
              descripcion: 'Actividades',
              tipo: 'otro',
              valor_pendiente: valorActividadesPagadoEnCuota,
              valor_asignado: valorActividadesPagadoEnCuota,
              valor_pagado_anterior: 0
            }]
          }
        }
        
        // Obtener cuotas de préstamos del período (pagadas y pendientes) para calcular obligación total
        const prestamosSocio = prestamosRes.data
        if (prestamosSocio && prestamosSocio.length > 0) {
          const prestamoIds = prestamosSocio.map(p => p.id)
          
          // Buscar TODAS las cuotas de préstamos del mismo período (sin filtro pagada=true)
          let cuotasPrestamosData = null

          // Solo las pagadas DESDE esta cuota (enlace plan.cuota_id, cargado arriba). El
          // antiguo fallback «por período» traía cuotas del plan pagadas desde el módulo de
          // Préstamos y las presentaba como parte de este pago. Si no hay enlace, más abajo
          // se cae al historial de la propia cuota, que sí es de este pago.
          cuotasPrestamosData = planPagosPorCuotaRes.data
          
          if (cuotasPrestamosData && cuotasPrestamosData.length > 0) {
            cuotasPrestamosPagadas = cuotasPrestamosData.map(cp => ({
              nombre: `Cuota préstamo #${cp.numero_cuota}`,
              valor: parseFloat(cp.valor_cuota) || 0,
              valor_pagado: parseFloat(cp.valor_pagado) || 0,
              pagada: cp.pagada,
              numero_cuota: cp.numero_cuota,
              prestamo_id: cp.prestamo_id
            }))
            totalCuotasPrestamos = cuotasPrestamosPagadas.reduce((sum, cp) => sum + (cp.valor || 0), 0)
          }
        }
      }
    } catch (error) {
      console.error('Error obteniendo actividades y cuotas de préstamos para reenvío:', error)
    }
  }
  
  // Historial de pagos para comprobante reenviado (mismos datos que ya vinieron en Promise.all con socios/préstamos)
  let historialPagosReenvio = []
  let totalGmfHistorialReenvio = 0
  try {
    const historialError = historialErrorPrimera
    if (import.meta.env.DEV) {
      console.log('[Reenvío comprobante] historial_pagos_cuota:', {
        cuota_id: cuota.id,
        cantidad_registros: historialRows?.length ?? 0,
        error: historialError ? { message: historialError.message, code: historialError.code } : null
      })
    }
    if (historialError) {
      console.warn('[Reenvío comprobante] Error al consultar historial_pagos_cuota:', historialError.message)
    }
    if (!historialError && (!historialRows || historialRows.length === 0)) {
      console.warn('[Reenvío comprobante] 0 filas para cuota_id:', cuota.id, '- Si en Supabase sí ves filas para este cuota_id, aplica la migración fix_historial_pagos_cuota_rls.sql (RLS).')
    }
    if (historialRows && historialRows.length > 0) {
      // GMF solo si quedó en impuesto_4x1000 del abono (opcional al pagar; transferencia ≠ GMF automático).
      const gmfMostrarFilaReenvio = (row) => leerImpuesto4x1000DesdeHistorial(row)
      totalGmfHistorialReenvio = historialRows.reduce((s, r) => s + gmfMostrarFilaReenvio(r), 0)
      historialPagosReenvio = historialRows.map((row, idx) => {
        const conceptos = []
        if ((row.valor_cuota || 0) > 0) conceptos.push({ nombre: 'Cuota', valor: row.valor_cuota })
        if ((row.valor_sancion || 0) > 0 && !tieneNoCalcularMulta) conceptos.push({ nombre: 'Sanción', valor: row.valor_sancion })
        if ((row.valor_actividades || 0) > 0) {
          const detalle = row.detalle_actividades
          if (Array.isArray(detalle) && detalle.length > 0) {
            detalle.forEach(a => conceptos.push({ nombre: a.nombre || 'Actividad', valor: a.valor || 0 }))
          } else {
            conceptos.push({ nombre: 'Actividades', valor: row.valor_actividades })
          }
        }
        if ((row.valor_cuotas_prestamo || 0) > 0) conceptos.push({ nombre: 'Cuotas de préstamos', valor: row.valor_cuotas_prestamo })
        if ((Number(row.valor_ahorro_adicional) || 0) > 0) conceptos.push({ nombre: 'Ahorro adicional', valor: Number(row.valor_ahorro_adicional) })
        const impMostrar = gmfMostrarFilaReenvio(row)
        if (impMostrar > 0) conceptos.push({ nombre: '4×1000 (GMF)', valor: impMostrar })
        const formaPago = (row.forma_pago || 'efectivo').toLowerCase()
        const formaPagoTexto =
          formaPago === 'transferencia'
            ? 'Transferencia'
            : formaPago === 'tarjeta'
              ? 'Tarjeta'
              : formaPago === 'mixto'
                ? 'Mixto'
                : 'Efectivo'
        const fecha = row.fecha_pago
          ? new Date(row.fecha_pago).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })
          : 'N/A'
        const total = conceptos.reduce((sum, c) => sum + (parseFloat(c.valor) || 0), 0)
        return {
          pago: idx + 1,
          fecha,
          conceptos,
          total,
          formaPago,
          formaPagoTexto
        }
      })
      if (import.meta.env.DEV) {
        console.log('[Reenvío comprobante] historialPagosReenvio construido:', historialPagosReenvio?.length ?? 0, 'ítems')
      }
    }
  } catch (e) {
    console.warn('Error construyendo historial de pagos para reenvío desde historial_pagos_cuota:', e)
    historialPagosReenvio = []
  }

  // Fuente PRIMARIA confiable: el 4×1000 guardado en la propia cuota (update síncrono), leído
  // fresco de la BD. El historial puede faltar o quedar incompleto (insert fire-and-forget); la
  // columna de la cuota no. Solo es > 0 si en algún pago realmente se cobró 4×1000.
  if (gmfCuotaConfiable > totalGmfHistorialReenvio) {
    totalGmfHistorialReenvio = gmfCuotaConfiable
  }

  // Respaldo legado: GMF que no quedó en cuota ni en historial_pagos_cuota, pero sí en el
  // snapshot de historial_comprobantes (ya consultado en paralelo arriba, sin await serial).
  if (totalGmfHistorialReenvio <= 0 && respaldoGmfRes?.totalGmf > 0) {
    totalGmfHistorialReenvio = respaldoGmfRes.totalGmf
    // El snapshot solo sustituye al historial real si aporta MÁS abonos: es una foto vieja y
    // si trae menos líneas haría desaparecer del comprobante abonos que sí existen.
    const respaldo = Array.isArray(respaldoGmfRes.historialPagos) ? respaldoGmfRes.historialPagos : []
    if (respaldo.length > historialPagosReenvio.length) {
      historialPagosReenvio = respaldo
    }
  }
  historialPagosReenvio = asegurarLineaGmfEnHistorialReenvio(historialPagosReenvio, totalGmfHistorialReenvio)

  // totalCuotasPrestamos ahora incluye la OBLIGACIÓN total (pagada o no) desde plan_pagos_prestamo
  // Calcular por separado lo efectivamente pagado de préstamos
  let totalCuotasPrestamosPagado = cuotasPrestamosPagadas
    .filter(cp => cp.pagada)
    .reduce((sum, cp) => sum + (cp.valor_pagado || cp.valor || 0), 0)

  // Fuente de respaldo 1: historial_pagos_cuota.detalle_cuotas_prestamo o total_a_pagar
  let totalAPagarDesdeHistorial = 0
  if (historialRows && historialRows.length > 0) {
    // Usar total_a_pagar del historial como fuente definitiva si existe
    const primerHistorialConTotal = historialRows.find(r => (parseFloat(r.total_a_pagar) || 0) > 0)
    if (primerHistorialConTotal) {
      totalAPagarDesdeHistorial = parseFloat(primerHistorialConTotal.total_a_pagar) || 0
    }

    // Si no encontramos cuotas de préstamos por periodo pero el historial tiene detalle
    if (totalCuotasPrestamos === 0) {
      const detallesPrest = historialRows
        .flatMap(r => Array.isArray(r.detalle_cuotas_prestamo) ? r.detalle_cuotas_prestamo : [])
      if (detallesPrest.length > 0) {
        cuotasPrestamosPagadas = detallesPrest.map(d => ({
          nombre: d.nombre || `Cuota préstamo #${d.numero_cuota || '?'}`,
          valor: parseFloat(d.valor) || 0,
          valor_pagado: d.pagado ? (parseFloat(d.valor) || 0) : 0,
          pagada: d.pagado || false,
          numero_cuota: d.numero_cuota,
          prestamo_id: d.prestamo_id
        }))
        totalCuotasPrestamos = cuotasPrestamosPagadas.reduce((sum, cp) => sum + (cp.valor || 0), 0)
        totalCuotasPrestamosPagado = cuotasPrestamosPagadas
          .filter(cp => cp.pagada)
          .reduce((sum, cp) => sum + (cp.valor_pagado || cp.valor || 0), 0)
      }
    }

    // Fallback final: si aún no hay datos, usar valor_cuotas_prestamo del historial (solo pagados)
    if (totalCuotasPrestamos === 0) {
      const totalPrestDesdeHistorial = historialRows.reduce(
        (s, r) => s + (parseFloat(r.valor_cuotas_prestamo) || 0), 0)
      if (totalPrestDesdeHistorial > 0) {
        totalCuotasPrestamosPagado = totalPrestDesdeHistorial
        totalCuotasPrestamos = totalPrestDesdeHistorial
        const filasPrest = historialRows.filter(r => (parseFloat(r.valor_cuotas_prestamo) || 0) > 0)
        cuotasPrestamosPagadas = filasPrest.map((r, idx) => ({
          nombre: filasPrest.length > 1 ? `Cuotas de préstamos (${idx + 1})` : 'Cuotas de préstamos',
          valor: parseFloat(r.valor_cuotas_prestamo) || 0,
          numero_cuota: null,
          prestamo_id: null
        }))
      }
    }
  }

  // Lo efectivamente pagado de préstamos (desde historial si plan_pagos_prestamo no tiene pagadas)
  if (totalCuotasPrestamosPagado === 0 && historialRows && historialRows.length > 0) {
    totalCuotasPrestamosPagado = historialRows.reduce(
      (s, r) => s + (parseFloat(r.valor_cuotas_prestamo) || 0), 0)
  }

  // Totales: obligación usa totalCuotasPrestamos (completo), pagado usa totalCuotasPrestamosPagado
  const valorPagadoTotal = valorCuotaPagada + valorSancionPagada + totalActividades + totalCuotasPrestamosPagado
  // Si el historial tiene total_a_pagar definitivo, usarlo; si no, calcularlo
  const totalAPagar = totalAPagarDesdeHistorial > 0
    ? totalAPagarDesdeHistorial
    : (valorCuota + sancionTotal + totalActividades + totalCuotasPrestamos)
  const valorPendiente = Math.max(0, totalAPagar - valorPagadoTotal)
  const esParcial = valorPagadoTotal > 0 && valorPagadoTotal < totalAPagar


  // Preparar datos del pago para mostrar el comprobante
  // Fecha del comprobante. `fecha_pago` de la cuota solo la escribe un pago que toca el
  // capital; un pago solo de actividades o de sanción la dejaba en null y el comprobante
  // salía «Fecha no registrada». Respaldo: la fecha del último pago en el historial.
  const ultimaFechaHistorial = (historialRows || [])
    .map(r => r?.fecha_pago).filter(Boolean).sort().pop() || null
  const fechaComprobante = fechaPagoConfiable || ultimaFechaHistorial

  const ahorroAdicionalReenvio = Number(cuota.valor_ahorro_adicional) || 0
  // Lo que se abonó a cuotas siguientes desde los pagos de esta: el socio lo entregó junto
  const abonosSiguientesReenvio = (historialRows || [])
    .flatMap(fila => (Array.isArray(fila.detalle_abonos_siguientes) ? fila.detalle_abonos_siguientes : []))
    .map(a => ({ id: a.cuota_id, periodo: a.periodo || 'Cuota siguiente', valor: Number(a.valor) || 0, impuesto: Number(a.impuesto) || 0 }))
    .filter(a => a.valor > 0)
  const impuestoAbonosReenvio = abonosSiguientesReenvio.reduce((suma, a) => suma + a.impuesto, 0)
  const totalAbonosReenvio = abonosSiguientesReenvio.reduce((suma, a) => suma + a.valor, 0) + impuestoAbonosReenvio
  pagoRegistrado.value = {
    cuotaId: cuota.id, // ID de la cuota para auditoría
    socioNombre: cuota.socio_natillera?.socio?.nombre,
    socioTelefono: cuota.socio_natillera?.socio?.telefono,
    valor: valorPagadoTotal + ahorroAdicionalReenvio + totalAbonosReenvio + totalGmfHistorialReenvio, // Obligación + excedente + GMF consignado (histórico)
    ahorroAdicional: ahorroAdicionalReenvio,
    abonosSiguientes: abonosSiguientesReenvio,
    valorCuota,
    valorPagadoTotal,
    valorPendiente,
    esParcial,
    periodo: obtenerPeriodoComprobante(cuota), // Período limpio (sin texto de ajustes)
    codigoComprobante: cuota.codigo_comprobante || null, // Incluir código del comprobante
    descripcionCuota: cuota.descripcion || formatDate(cuota.fecha_limite),
    sancion: sancionTotal, // Sanción total (pagada + pendiente), 0 si no_calcular_multa está marcado
    valorSancionPagada, // Cuánto de sanción se pagó (ya verifica no_calcular_multa)
    valorCuotaPagada, // Cuánto de cuota se pagó
    tieneSancion: !tieneNoCalcularMulta && valorSancionPagada > 0, // Indica si se pagó sanción (verifica no_calcular_multa)
    tipoPago: cuota.tipo_pago || 'efectivo', // Tipo de pago (efectivo o transferencia)
    valorEfectivo,
    valorTransferencia,
    impuesto4x1000: totalGmfHistorialReenvio + impuestoAbonosReenvio,
    fecha: fechaComprobante
      ? new Date(fechaComprobante).toLocaleDateString('es-CO', {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        })
      : 'Fecha no registrada',
    fechaCorta: fechaComprobante
      ? new Date(fechaComprobante).toLocaleDateString('es-CO', {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        })
      : 'Fecha no registrada',
    // Información de actividades pagadas
    tieneActividades: totalActividades > 0,
    valorActividades: totalActividades,
    valorActividadesPagado: totalActividades, // Valor pagado de actividades para mostrar en conceptos
    cantidadActividades: actividadesPagadas.length,
    actividadesPagadas: actividadesPagadas,
    // Información de cuotas de préstamos (obligación completa y pagado)
    tieneCuotasPrestamos: totalCuotasPrestamos > 0,
    totalCuotasPrestamos: totalCuotasPrestamos || 0,
    valorCuotasPrestamosPagado: totalCuotasPrestamosPagado || 0,
    cantidadCuotasPrestamos: cuotasPrestamosPagadas.length,
    cuotasPrestamosPagadas: cuotasPrestamosPagadas,
    // Historial de pagos (para mostrar en comprobante reenviado cuando hubo pagos parciales o desglose único)
    historialPagos: historialPagosReenvio
  }
  
  // Registrar auditoría de reenvío de comprobante
  const auditoria = useAuditoria()
  registrarAuditoriaEnSegundoPlano(auditoria.registrar({
    tipoAccion: 'RESEND',
    entidad: 'comprobante',
    entidadId: cuota.id,
    descripcion: `Se reenvió comprobante de pago de ${cuota.socio_natillera?.socio?.nombre || 'socio'} (Código: ${cuota.codigo_comprobante || 'N/A'})`,
    natilleraId: id,
    detalles: {
      tipo_comprobante: 'pago_cuota',
      codigo_comprobante: cuota.codigo_comprobante,
      socio_nombre: cuota.socio_natillera?.socio?.nombre,
      valor_total: valorPagadoTotal,
      es_parcial: esParcial
    }
  }))

  modalConfirmacion.value = true
  } finally {
    cargandoComprobanteReenvio.value = false
  }
}

// Caché de configuración de natillera para evitar consultas repetidas
let natilleraConfigCache = null

function elegirMesInicial() {
  // Si el usuario ya eligió un mes manualmente, no pisar su selección (evita que la
  // consulta de red de cargarNatillera "regrese" al mes actual en un arranque en frío).
  if (seleccionMesManual.value) return

  const mesesDisponibles = mesesNatillera.value.map(m => m.value)
  const mesHoy = mesesDisponibles.find(m => esMesActualHoy(m))

  if (mesHoy) {
    mesSeleccionado.value = mesHoy
  } else if (mesParam.value && mesesDisponibles.includes(mesParam.value)) {
    mesSeleccionado.value = mesParam.value
  } else {
    mesSeleccionado.value = mesesDisponibles[0] || 1
  }
  formCuotas.mes = mesSeleccionado.value
}

// Prima la config de meses de forma SÍNCRONA desde la caché de módulo o el store persistido
// (natilleraActual), para que el selector muestre los meses seleccionables de inmediato —sin
// skeleton— mientras las cuotas cargan por detrás. Devuelve true si logró primar la config.
function primeConfigSync() {
  let data = natilleraConfigCache
  if (!data) {
    const na = natillerasStore.natilleraActual
    if (na && String(na.id) === String(id)) data = na
  }
  if (!data) return false

  natilleraNombre.value = data.nombre
  mesInicio.value = data.mes_inicio || 1
  mesFin.value = data.mes_fin || 11
  diasGracia.value = data.reglas_multas?.dias_gracia ?? 3
  sancionesActivas.value = data.reglas_multas?.sanciones?.activa || false
  const anio = data.anio_inicio ?? data.anio ?? new Date().getFullYear()
  anioNatillera.value = Number(anio)
  anioFinNatillera.value = Number(data.anio ?? anio)
  elegirMesInicial()
  return true
}

async function cargarNatillera() {
  // Si ya tenemos la config en caché, usarla
  if (natilleraConfigCache) {
    const data = natilleraConfigCache
    natilleraNombre.value = data.nombre
    mesInicio.value = data.mes_inicio || 1
    mesFin.value = data.mes_fin || 11
    diasGracia.value = data.reglas_multas?.dias_gracia ?? 3
    sancionesActivas.value = data.reglas_multas?.sanciones?.activa || false

    let anioCargado = data.anio_inicio ?? data.anio ?? new Date().getFullYear()
    anioNatillera.value = Number(anioCargado)
    anioFinNatillera.value = Number(data.anio ?? anioCargado)
    elegirMesInicial()
    return data
  }

  // Por la caché compartida del store: esta misma fila la piden también el
  // cálculo de sanciones y la carga del detalle. Antes eran tres viajes de
  // ~300 ms para el mismo dato.
  const data = await natillerasStore.getConfigNatillera(id)
  
  if (data) {
    // Guardar en caché
    natilleraConfigCache = data
    
    natilleraNombre.value = data.nombre
    mesInicio.value = data.mes_inicio || 1
    mesFin.value = data.mes_fin || 11
    
    // Cargar días de gracia y sanciones de la misma consulta
    diasGracia.value = data.reglas_multas?.dias_gracia ?? 3
    sancionesActivas.value = data.reglas_multas?.sanciones?.activa || false
    
    // Usar anio_inicio como año base
    let anioCargado
    if (data.anio_inicio !== null && data.anio_inicio !== undefined && data.anio_inicio !== '') {
      anioCargado = Number(data.anio_inicio)
    } else if (data.anio !== null && data.anio !== undefined && data.anio !== '') {
      anioCargado = Number(data.anio)
    } else {
      anioCargado = new Date().getFullYear()
    }
    
    anioNatillera.value = anioCargado

    elegirMesInicial()
  }
  
  return data
}

// Función para verificar si faltan cuotas basándose en los datos ya cargados
function verificarCuotasFaltantes(cuotasCargadas, mes, anio) {
  // Obtener socios únicos de las cuotas cargadas del mes específico
  const cuotasDelMes = cuotasCargadas.filter(c => c.mes === mes && c.anio === anio)
  
  // Si no hay cuotas del mes, definitivamente faltan
  if (cuotasDelMes.length === 0) {
    return true
  }
  
  // Agrupar cuotas por socio para verificar completitud
  const cuotasPorSocio = {}
  cuotasDelMes.forEach(c => {
    if (!cuotasPorSocio[c.socio_natillera_id]) {
      cuotasPorSocio[c.socio_natillera_id] = {
        periodicidad: c.socio_natillera?.periodicidad || 'mensual',
        cuotas: []
      }
    }
    cuotasPorSocio[c.socio_natillera_id].cuotas.push(c)
  })
  
  // IMPORTANTE: Comparar el número de socios con cuotas contra el total de socios activos
  // Si el conteo está disponible, verificar que todos los socios tengan cuotas
  const totalSociosEsperados = conteoSociosMensuales.value + conteoSociosQuincenales.value
  const sociosConCuotas = Object.keys(cuotasPorSocio).length
  
  // Si el conteo total está disponible y hay menos socios con cuotas, faltan cuotas
  if (totalSociosEsperados > 0 && sociosConCuotas < totalSociosEsperados) {
    console.log(`⚠️ Faltan cuotas: ${sociosConCuotas} socios con cuotas vs ${totalSociosEsperados} socios activos`)
    return true
  }
  
  // Si el conteo no está disponible (0), asumir que potencialmente faltan cuotas
  // para que el store haga la verificación completa
  if (totalSociosEsperados === 0) {
    console.log('⚠️ Conteo de socios no disponible, asumiendo que potencialmente faltan cuotas')
    return true
  }
  
  // Verificar si algún socio tiene cuotas incompletas
  for (const socioId in cuotasPorSocio) {
    const { periodicidad, cuotas } = cuotasPorSocio[socioId]
    if (periodicidad === 'quincenal') {
      const tieneQ1 = cuotas.some(c => c.quincena === 1)
      const tieneQ2 = cuotas.some(c => c.quincena === 2)
      if (!tieneQ1 || !tieneQ2) return true
    } else {
      const tieneMensual = cuotas.some(c => c.quincena === 0 || c.quincena === null || c.quincena === undefined)
      if (!tieneMensual) return true
    }
  }
  
  return false
}

async function cargarConteoSocios() {
  const { data: socios } = await supabase
    .from('socios_natillera')
    .select('periodicidad')
    .eq('natillera_id', id)
    .eq('estado', 'activo')
  
  if (socios) {
    conteoSociosMensuales.value = socios.filter(s => s.periodicidad !== 'quincenal').length
    conteoSociosQuincenales.value = socios.filter(s => s.periodicidad === 'quincenal').length
  }
}

// Cargar socios activos para el selector
async function cargarSociosActivos() {
  const { data } = await supabase
    .from('socios_natillera')
    .select(`
      id,
      valor_cuota_individual,
      periodicidad,
      socio:socios(*)
    `)
    .eq('natillera_id', id)
    .eq('estado', 'activo')
    .order('created_at', { ascending: true })
  
  sociosActivos.value = data || []
}

// Función para cargar fechas de un mes que ya tiene cuotas
async function cargarFechasDelMes(mes) {
  // Calcular el año correcto para este mes basándose en el período de la natillera
  const anioCorrecto = calcularAnioMes(
    mes,
    mesInicio.value,
    mesFin.value,
    anioNatillera.value
  )
  
  // Obtener las cuotas del mes seleccionado con el año correcto
  const cuotasDelMes = cuotasStore.getCuotasPorMes(mes, anioCorrecto)
  
  if (cuotasDelMes.length > 0) {
    // Buscar fecha de la 1ra quincena
    const cuotaQuincena1 = cuotasDelMes.find(c => c.quincena === 1)
    if (cuotaQuincena1 && cuotaQuincena1.fecha_limite) {
      // Convertir fecha a formato YYYY-MM-DD para el input date
      const fecha1 = new Date(cuotaQuincena1.fecha_limite)
      formCuotas.fecha_quincena1 = fecha1.toISOString().split('T')[0]
    }
    
    // Buscar fecha de la 2da quincena o mensual
    const cuotaQuincena2 = cuotasDelMes.find(c => c.quincena === 2 || c.quincena === 0 || c.quincena === null)
    if (cuotaQuincena2 && cuotaQuincena2.fecha_limite) {
      // Convertir fecha a formato YYYY-MM-DD para el input date
      const fecha2 = new Date(cuotaQuincena2.fecha_limite)
      formCuotas.fecha_quincena2 = fecha2.toISOString().split('T')[0]
    }
  } else {
    // Si no hay cuotas, calcular fechas por defecto
    // Obtener días de gracia de la natillera
    const { data: natillera } = await supabase
      .from('natilleras')
      .select('reglas_multas, mes_inicio, mes_fin, anio, anio_inicio')
      .eq('id', id)
      .single()
    
    const diasGracia = natillera?.reglas_multas?.dias_gracia || 3
    
    // Usar anio_inicio como año base, con fallback a anio si no existe
    const anioBase = natillera?.anio_inicio !== null && natillera?.anio_inicio !== undefined 
      ? Number(natillera.anio_inicio) 
      : (natillera?.anio !== null && natillera?.anio !== undefined 
        ? Number(natillera.anio) 
        : anioNatillera.value)
    
    // Calcular el año correcto para este mes basándose en el período de la natillera
    const anioCorrectoParaFechas = calcularAnioMes(
      mes,
      natillera?.mes_inicio || mesInicio.value,
      natillera?.mes_fin || mesFin.value,
      anioBase
    )
    
    // Calcular fechas por defecto
    const fechasPorDefecto = calcularFechasPorDefecto(
      mes,
      anioCorrectoParaFechas,
      diasGracia
    )
    
    formCuotas.fecha_quincena1 = fechasPorDefecto.fecha_quincena1
    formCuotas.fecha_quincena2 = fechasPorDefecto.fecha_quincena2
  }
}

// Función para calcular el año correcto de un mes basándose en el período de la natillera
// Por ejemplo: si mes_inicio=12 (dic), mes_fin=11 (nov), anio_inicio=2025
//   - Diciembre (12) → 2025
//   - Enero-Nov (1-11) → 2026
/**
 * A qué año pertenece un mes dentro del ciclo de la natillera.
 *
 * El ciclo arranca en `mesInicioNatillera` y avanza sin saltos, así que la regla es una
 * sola: un mes igual o posterior al de arranque cae en el año inicial, y uno anterior ya
 * dio la vuelta al calendario y cae en el siguiente.
 *
 * Antes se decidía comparando `mes_inicio > mes_fin` para saber si el periodo cruzaba de
 * año. Eso fallaba en un ciclo que empieza y acaba en el mismo mes de años distintos
 * —septiembre a septiembre—: como `9 > 9` es falso, daba el año inicial a TODOS los meses,
 * y enero, febrero y compañía quedaban fechados un año antes de lo que les toca.
 *
 * `mesFinNatillera` se conserva en la firma por los diez sitios que ya la llaman así, pero
 * ya no hace falta para decidir.
 */
function calcularAnioMes(mes, mesInicioNatillera, mesFinNatillera, anioInicioNatillera) {
  const inicio = Number(mesInicioNatillera) || 1
  const anio = Number(anioInicioNatillera) || new Date().getFullYear()
  return Number(mes) >= inicio ? anio : anio + 1
}

// Función para calcular fechas por defecto basadas en el mes (sin días de gracia)
function calcularFechasPorDefecto(mes, anio, diasGracia) {
  // Primera quincena: día 15 (sin días de gracia)
  const fechaQuincena1 = new Date(anio, mes - 1, 15)
  
  // Segunda quincena: día límite siempre 30, excepto febrero (28 o 29)
  const diaLimiteSegundaQuincena = mes === 2 ? new Date(anio, 2, 0).getDate() : 30
  const fechaQuincena2 = new Date(anio, mes - 1, diaLimiteSegundaQuincena)
  
  // Formatear a YYYY-MM-DD
  const formatearFecha = (fecha) => {
    const year = fecha.getFullYear()
    const month = String(fecha.getMonth() + 1).padStart(2, '0')
    const day = String(fecha.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }
  
  return {
    fecha_quincena1: formatearFecha(fechaQuincena1),
    fecha_quincena2: formatearFecha(fechaQuincena2)
  }
}

// Función para seleccionar socio y hacer scroll
async function seleccionarSocio(socioId) {
  formCuotas.socioSeleccionado = socioId
  // Hacer scroll al final después de que el DOM se actualice
  await nextTick()
  if (scrollContainerGenerarCuotas.value) {
    scrollContainerGenerarCuotas.value.scrollTo({
      top: scrollContainerGenerarCuotas.value.scrollHeight,
      behavior: 'smooth'
    })
  }
}

// Toggle "No calcular multa" por cuota (solo visible para raigo.16@gmail.com)
// Si se marca, las sanciones de esa cuota se ponen en 0 de inmediato.
async function toggleNoCalcularMultaCuota(cuota) {
  const nuevoValor = !cuota.no_calcular_multa
  const datos = { no_calcular_multa: nuevoValor }
  if (nuevoValor) {
    datos.valor_multa = 0
    datos.valor_multa_base = 0
    datos.valor_multa_intereses = 0
    /*
     * La mora se decide por fechas, así que poner la multa en 0 no bastaba: el
     * siguiente recálculo veía el pago tardío y la volvía a cobrar. El perdón
     * se hace efectivo moviendo la fecha de pago al día del vencimiento; con
     * eso la cuota queda pagada a tiempo para cualquier cálculo, presente o
     * futuro. Solo aplica si el capital está completo (si aún no ha pagado, se
     * ajusta al registrar el pago).
     */
    if (capitalCuotaCompleto(cuota) && !cuotaPagadaDentroDePlazo({ ...cuota, no_calcular_multa: false })) {
      const fechaPerdonada = fechaPagoPerdonada(cuota)
      if (fechaPerdonada) datos.fecha_pago = fechaPerdonada
    }
    if (capitalCuotaCompleto(cuota)) {
      datos.estado = 'pagada'
      datos.mora_orden = null
      datos.fecha_inicio_mora = null
      datos.fecha_mora = null
    }
  }
  try {
    await cuotasStore.actualizarCuota(cuota.id, datos)
    Object.assign(cuota, datos)
    if (nuevoValor) {
      if (cuota.estadoReal !== undefined && datos.estado) cuota.estadoReal = datos.estado
    } else if (sancionesActivas.value) {
      // Al re-habilitar la multa, recalcular de inmediato para que la sanción vuelva a
      // aparecer (en la lista y en el modal de detalle) sin esperar a otro recálculo.
      await recalcularSancionesMes()
    }
  } catch (e) {
    console.error('Error actualizando no_calcular_multa en cuota:', e)
  }
}

function anioParaMes(mes) {
  return calcularAnioMes(mes, mesInicio.value, mesFin.value, anioNatillera.value)
}

const RESUMEN_MES_VACIO = { pagadas: 0, pendientes: 0, enMora: 0, parciales: 0, programadas: 0 }

/**
 * Resumen de cada mes del selector, calculado una sola vez.
 *
 * `getResumenPorMes` recorre todas las cuotas de la natillera, y la pestaña lo pedía cuatro
 * veces por mes (los dos contadores, el punto y el color de la tarjeta). Con medio millar
 * de cuotas y doce meses eso era recorrer la lista casi sesenta veces por render.
 */
const resumenesPorMes = computed(() => {
  const mapa = {}
  ;(mesesNatillera.value || []).forEach((m) => {
    mapa[m.value] = cuotasStore.getResumenPorMes(m.value, anioParaMes(m.value)) || RESUMEN_MES_VACIO
  })
  return mapa
})

function resumenMesCarrusel(mes) {
  return resumenesPorMes.value[mes] || RESUMEN_MES_VACIO
}

/** Lo que oye un lector de pantalla: los iconos de la pestaña no le dicen nada. */
function etiquetaMesAccesible(mes) {
  const r = resumenMesCarrusel(mes.value)
  const partes = []
  if (r.enMora > 0) partes.push(`${r.enMora} en mora`)
  if (r.pendientes > 0) partes.push(`${r.pendientes} ${r.pendientes === 1 ? 'pendiente' : 'pendientes'}`)
  if (r.pagadas > 0) partes.push(`${r.pagadas} ${r.pagadas === 1 ? 'pagada' : 'pagadas'}`)
  const detalle = partes.length > 0 ? partes.join(', ') : 'sin cuotas'
  return `${mes.label} ${anioParaMes(mes.value)}: ${detalle}`
}

function dotColorMes(mes) {
  const r = resumenMesCarrusel(mes)
  if (r.enMora > 0) return 'bg-red-500'
  if (r.pendientes > 0) return 'bg-amber-500'
  if (r.pagadas > 0) return 'bg-emerald-500'
  return 'bg-borde-fuerte'
}

// Clases de la tarjeta de mes según su estado (le da relieve/color en el selector de mes)
function claseCardMes(mes) {
  const r = resumenMesCarrusel(mes)
  if (r.enMora > 0) return 'bg-gradient-to-br from-red-50 oscuro:from-red-500/15 to-superficie-tarjeta border-red-200 oscuro:border-red-500/30 hover:border-red-300 oscuro:hover:border-red-500/30'
  if (r.pendientes > 0) return 'bg-gradient-to-br from-amber-50 oscuro:from-amber-500/15 to-superficie-tarjeta border-amber-200 oscuro:border-amber-500/30 hover:border-amber-300 oscuro:hover:border-amber-500/30'
  if (r.pagadas > 0) return 'bg-gradient-to-br from-emerald-50 oscuro:from-emerald-500/15 to-superficie-tarjeta border-emerald-200 oscuro:border-emerald-500/30 hover:border-emerald-300 oscuro:hover:border-emerald-500/30'
  return 'bg-superficie-tarjeta border-borde hover:border-borde-fuerte'
}

function esMesActualHoy(mes) {
  const now = new Date()
  return mes === now.getMonth() + 1 && anioParaMes(mes) === now.getFullYear()
}

function seleccionarMes(mesValue) {
  if (!mesValue) return
  // Marcar selección manual: aunque sea el mismo mes, el usuario ya decidió y
  // elegirMesInicial() no debe reponer el mes actual durante el arranque en frío.
  seleccionMesManual.value = true
  if (mesSeleccionado.value === mesValue) return
  // Skeleton diferido: solo aparece si el mes tarda en estar listo (ver programarSkeletonMes).
  // El watcher de mesSeleccionado lo cancela al terminar.
  programarSkeletonMes()
  mesSeleccionado.value = mesValue
  formCuotas.mes = mesValue
  router.push(`/natilleras/${id}/cuotas/${mesValue}`)
  // Enfocar la búsqueda al cambiar de mes (sin abrir teclado en móvil)
  enfocarInputBusquedaCuotas()
}

function seleccionarMesRapido(mesValue) {
  requestCloseTopModal()
  seleccionarMes(mesValue)
}

function centrarChipEnCarrusel(container, chip) {
  if (!container || !chip) return
  const containerRect = container.getBoundingClientRect()
  const chipRect = chip.getBoundingClientRect()
  const delta = (chipRect.left - containerRect.left) - (container.clientWidth / 2) + (chip.clientWidth / 2)
  const target = Math.max(0, container.scrollLeft + delta)
  try {
    container.scrollTo({ left: target, behavior: 'smooth' })
  } catch {
    container.scrollLeft = target
  }
}

function centrarMesEnCarrusel(smooth = true) {
  const mes = mesSeleccionado.value
  if (!mes) return
  nextTick(() => {
    const desktopChip = chipRefsDesktop.get(mes)
    const mobileChip = chipRefsMobile.get(mes)
    if (smooth) {
      centrarChipEnCarrusel(carruselMesesDesktopRef.value, desktopChip)
      centrarChipEnCarrusel(carruselMesesMobileRef.value, mobileChip)
    } else {
      if (carruselMesesDesktopRef.value && desktopChip) {
        const c = carruselMesesDesktopRef.value
        const delta = (desktopChip.getBoundingClientRect().left - c.getBoundingClientRect().left) - (c.clientWidth / 2) + (desktopChip.clientWidth / 2)
        c.scrollLeft = Math.max(0, c.scrollLeft + delta)
      }
      if (carruselMesesMobileRef.value && mobileChip) {
        const c = carruselMesesMobileRef.value
        const delta = (mobileChip.getBoundingClientRect().left - c.getBoundingClientRect().left) - (c.clientWidth / 2) + (mobileChip.clientWidth / 2)
        c.scrollLeft = Math.max(0, c.scrollLeft + delta)
      }
    }
  })
}

async function abrirModalGenerarCuotas() {
  modalGenerarCuotas.value = true
  await cargarSociosActivos()
  // Resetear formulario
  formCuotas.tipoGeneracion = 'todos'
  formCuotas.socioSeleccionado = null
  busquedaSocioCuotas.value = ''
  
  // Obtener el mes seleccionado (del formulario o del mes actual seleccionado)
  const mesParaCalcular = formCuotas.mes || mesSeleccionado.value
  
  if (mesParaCalcular) {
    // cargarFechasDelMes ahora calcula automáticamente las fechas por defecto si no hay cuotas
    await cargarFechasDelMes(mesParaCalcular)
  }
}

// Función para abrir modal de confirmación de borrado
function confirmarBorrarCuotasMes() {
  if (!mesSeleccionado.value) return
  modalConfirmarBorrar.value = true
}

// Computed para contar filtros activos
const cantidadFiltrosActivos = computed(() => {
  let count = 0
  if (filtroEstado.value !== 'todos') count++
  if (filtroPeriodicidad.value !== 'todos') count++
  if (filtroTipoPago.value !== 'todos') count++
  if (busquedaCuotas.value.trim()) count++
  return count
})

// Función para cerrar el desplegable de filtros
function cerrarFiltros() {
  mostrarFiltros.value = false
}

// Función para quitar todos los filtros
function quitarFiltros() {
  filtroEstado.value = 'todos'
  filtroPeriodicidad.value = 'todos'
  filtroTipoPago.value = 'todos'
  busquedaCuotas.value = ''
  mostrarFiltros.value = false
}

// Cerrar desplegable cuando se busca
watch(busquedaCuotas, () => {
  if (busquedaCuotas.value.trim()) {
    // Pequeño delay para que el usuario vea que se aplicó el filtro
    setTimeout(() => {
      mostrarFiltros.value = false
    }, 300)
  }
})

// Cuotas pendientes del mes (excluyendo pagadas y parciales)
const cuotasPendientesMes = computed(() => {
  return cuotasMesActual.value.filter(c => 
    c.estado !== 'pagada' && 
    c.estado !== 'parcial' && 
    (c.estado === 'pendiente' || c.estado === 'mora' || c.estado === 'programada')
  )
})

// Función para borrar cuotas del mes (solo pendientes y en mora)
async function borrarCuotasMes() {
  if (!mesSeleccionado.value) return
  
  try {
    cuotasStore.loading = true
    
    // Calcular el año correcto para este mes basándose en el período de la natillera
    const anioCorrecto = calcularAnioMes(
      mesSeleccionado.value,
      mesInicio.value,
      mesFin.value,
      anioNatillera.value
    )
    
    // Obtener los IDs de socios_natillera de esta natillera (incluyendo nombres para auditoría)
    const { data: sociosNatillera, error: sociosError } = await supabase
      .from('socios_natillera')
      .select('id, socio:socios(nombre)')
      .eq('natillera_id', id)

    if (sociosError) throw sociosError

    if (!sociosNatillera || sociosNatillera.length === 0) {
      return
    }

    // Crear mapeo de socio_natillera_id a nombre
    const socioNombreMap = {}
    sociosNatillera.forEach(s => {
      socioNombreMap[s.id] = s.socio?.nombre || 'Socio desconocido'
    })

    const socioNatilleraIds = sociosNatillera.map(s => s.id)

    // Obtener las cuotas que se van a eliminar para registrar en auditoría
    const { data: cuotasAEliminar, error: fetchError } = await supabase
      .from('cuotas')
      .select('*')
      .in('socio_natillera_id', socioNatilleraIds)
      .eq('mes', mesSeleccionado.value)
      .eq('anio', anioCorrecto)
      .in('estado', ['pendiente', 'mora', 'programada'])

    if (fetchError) throw fetchError

    // Eliminar solo las cuotas pendientes y en mora del mes y año seleccionados
    // NO eliminar las pagadas ni parciales
    const { error: deleteError } = await supabase
      .from('cuotas')
      .delete()
      .in('socio_natillera_id', socioNatilleraIds)
      .eq('mes', mesSeleccionado.value)
      .eq('anio', anioCorrecto)
      .in('estado', ['pendiente', 'mora', 'programada'])

    if (deleteError) throw deleteError

    // Registrar auditoría de eliminación masiva
    const auditoria = useAuditoria()
    const mesLabel = todosMeses.find(m => m.value === mesSeleccionado.value)?.label || mesSeleccionado.value
    const cantidadEliminadas = cuotasAEliminar?.length || 0
    
    if (cantidadEliminadas > 0) {
      // Obtener lista de nombres de socios afectados
      const sociosAfectados = [...new Set(cuotasAEliminar.map(c => socioNombreMap[c.socio_natillera_id]))]
      const sociosTexto = sociosAfectados.length <= 3 
        ? sociosAfectados.join(', ')
        : `${sociosAfectados.slice(0, 3).join(', ')} y ${sociosAfectados.length - 3} más`
      
      // Registrar auditoría de eliminación masiva (en segundo plano)
      registrarAuditoriaEnSegundoPlano(auditoria.registrarEliminacion(
        'cuota',
        null, // No hay un ID específico para eliminación masiva
        `Se eliminaron ${cantidadEliminadas} cuota(s) de ${mesLabel} ${anioCorrecto} para: ${sociosTexto}`,
        {
          cuotas_eliminadas: cuotasAEliminar.map(c => ({
            id: c.id,
            valor_cuota: c.valor_cuota,
            estado: c.estado,
            socio_natillera_id: c.socio_natillera_id,
            socio_nombre: socioNombreMap[c.socio_natillera_id]
          })),
          socios_afectados: sociosAfectados,
          total_eliminadas: cantidadEliminadas,
          mes: mesSeleccionado.value,
          anio: anioCorrecto
        },
        id, // natilleraId
        {
          accion: 'eliminacion_masiva',
          mes: mesLabel,
          anio: anioCorrecto,
          socios: sociosAfectados
        }
      ))
    }

    // Recargar cuotas
    await cuotasStore.fetchCuotasNatillera(id)
    
    // Recalcular sanciones dinámicas después de borrar cuotas
    await recalcularSancionesMes()

    requestCloseTopModal()
  } catch (error) {
    console.error('Error borrando cuotas:', error)
    requestCloseTopModal()
    alert('Error al borrar las cuotas: ' + error.message)
  } finally {
    cuotasStore.loading = false
  }
}


// Función para cerrar dropdown al hacer click fuera
function handleClickOutside(event) {
  if (dropdownMesRef.value && !dropdownMesRef.value.contains(event.target)) {
    dropdownMesAbierto.value = false
  }
}

function esPrimerFlujoSocioCuota(cuota) {
  const target = primerFlujoSocioNatilleraId.value
  if (!target || !cuota) return false
  return (
    String(cuota.socio_natillera_id) === String(target) ||
    String(cuota.socio_natillera?.id) === String(target)
  )
}

/**
 * Recorrido guiado tras crear el primer socio: al aterrizar en Cuotas (el usuario llegó
 * tocando «Cuotas» él mismo) resalta el botón «Registrar Pago» y espera a que lo toque
 * para abrir el registro. No hay botón «Siguiente»: la única acción es tocar el botón.
 * @returns {boolean} true si tomó el control del flujo guiado.
 */
function schedulePrimerSocioCuotasNavTour() {
  if (!id) return false
  if (!isTourEnabled('primerSocioCuotasNav')) return false
  if (!consumePendingPrimerSocioCuotasMesTour(id)) return false
  if (!shouldShowPrimerSocioCuotasMesTour(id)) return false

  // Cerrar el selector rápido de mes para que el resalte quede limpio.
  if (modalSelectorRapidoMes.value) requestCloseTopModal()

  nextTick(() => {
    setTimeout(() => {
      startPrimerSocioCuotasMesTour({
        natilleraId: id,
        clearSidebarAfterTour: dashboardSidebar?.clearSidebarAfterTour
      })
    }, 450)
  })
  return true
}

function schedulePrimerCuotasDetalleSocioTour() {
  if (!id) return
  if (!isTourEnabled('cuotasDetalleSocio')) return
  if (!peekPendingCuotasDetalleTour(id)) return
  if (!shouldShowPrimerCuotasDetalleSocioTour(id)) {
    clearPendingCuotasDetalleTour(id)
    return
  }
  if (!consumePendingCuotasDetalleTour(id)) return
  const socioId = getPrimerFlujoSocioNatilleraId(id)
  if (!socioId) {
    markPrimerCuotasDetalleSocioTourDone(id)
    return
  }
  primerFlujoSocioNatilleraId.value = socioId
  filtroEstado.value = 'todos'
  busquedaCuotas.value = ''
  vistaExcel.value = false
  vistaAgrupada.value = false
  vistaLista.value = false
  tourGuiadoCuotasDetalleActivo.value = true
  nextTick(() => {
    setTimeout(() => {
      startPrimerCuotasDetalleSocioTour({
        natilleraId: id,
        puedeDemoCambioMes: mesesNatillera.value.length > 1,
        onDone: () => {
          tourGuiadoCuotasDetalleActivo.value = false
          markPrimerCuotasDetalleSocioTourDone(id)
          clearPrimerFlujoSocioNatilleraId(id)
          primerFlujoSocioNatilleraId.value = null
        }
      })
    }, 450)
  })
}

// ─── Recorrido guiado de Cuotas (skill natillerapp-recorrido-guiado) ─────────
const contadorGuiaCuotas = crearContadorGuia('cuotas')
const guiaCuotasActiva = ref(false)
/* Se construyen al abrir: dependen de lo que hay en el DOM (sin cuotas no hay filtros). */
const pasosGuiaCuotas = ref([])
let guiaCuotasAMano = false
/** Una vez por visita: si se cierra, no vuelve a salir al cambiar de mes. */
let guiaCuotasIntentada = false
/** Recorridos del primer socio (driver.js) pendientes al entrar. */
let recorridoPrimerSocioAlEntrar = false
let temporizadorGuiaCuotas = null

/*
 * Sin pasos de navegación ni de soporte: ya los enseña el recorrido del detalle, y
 * quien llega aquí viene de allí. Esta pantalla se centra en lo suyo: el mes, el
 * resumen, las DOS formas de registrar un pago —con sus modales abiertas de verdad—
 * y cómo encontrar a un socio.
 */

/*
 * Cuatro paradas y ninguna modal: elegir el mes, el calendario, y los dos caminos para
 * registrar un pago —el botón y la tarjeta del socio— solo señalados.
 *
 * «Forma 1 / Forma 2» se leía como forma de PAGO (efectivo o transferencia), que es otra
 * cosa y se elige dentro del formulario. Son dos atajos al mismo sitio.
 *
 * Antes el recorrido abría de verdad el selector, la cuota y el formulario de pago, uno
 * por campo: eran trece pasos y se hacía eterno. Registrar un pago se entiende haciéndolo,
 * no viéndolo narrar; aquí basta con enseñar por dónde se empieza.
 */
function construirPasosGuiaCuotas({ manual = false } = {}) {
  const nombre = String(authStore.userName || '').trim().split(/\s+/)[0]

  const pasos = [
    {
      tipo: 'bienvenida',
      // Héroe propio: cobrar cuotas es ir marcando quién pagó, y así se distingue del de
      // Préstamos (monedas) y del de Actividades (fichas), que ya se habrán visto.
      heroe: 'sellos',
      titulo: nombre ? `¡Hola, ${nombre}!` : '¡Bienvenido!',
      texto: 'Te enseño a cobrar las cuotas en menos de un minuto.',
    },
    {
      // Hay versión móvil y de escritorio; el recorrido se queda con la visible.
      selector: '#tour-cuotas-periodo-selector-mobile, #tour-cuotas-periodo-selector-desktop',
      icono: RectangleGroupIcon,
      titulo: 'Elige el mes',
      texto: 'Cada pestaña es un mes; el punto de color dice cómo va.',
      margen: 4,
    },
    {
      selector: '[data-guia="cuotas-calendario"]',
      icono: CalendarDaysIcon,
      gesto: 'tocar',
      titulo: 'Salta a cualquier mes',
      texto: 'Abre el calendario y ve a cualquier mes de la natillera.',
      radio: 14,
      margen: 6,
    },
    {
      selector: '#tour-cuotas-registrar-pago-mobile, #tour-cuotas-registrar-pago-desktop',
      icono: BanknotesIcon,
      gesto: 'tocar',
      titulo: 'Registra un pago',
      texto: 'Desde el botón: eliges socio y cuota, y sale el comprobante.',
      radio: 14,
      margen: 6,
    },
    {
      selector: '[data-guia="cuotas-socio"]',
      icono: UserCircleIcon,
      gesto: 'tocar',
      titulo: 'O directo desde el socio',
      texto: 'Tocas una quincena para cobrarla, o el nombre para ver todas sus cuotas.',
    },
    {
      tipo: 'final',
      titulo: '¡A cobrar!',
      // Quien lo abrió a mano ya sabe dónde está el botón: no gasta un paso en decírselo.
      texto: manual
        ? 'Ya sabes registrar un pago por los dos caminos.'
        : 'Repítelo cuando quieras con «¿Cómo funciona?».',
    },
  ]
  return pasos.filter((paso) => !paso.selector || document.querySelector(paso.selector))
}

/** ¿Sale solo en esta visita? `?guia=1` lo fuerza para probarlo sin tocar localStorage. */
function tocaGuiaCuotas() {
  if (route.query.guia === '1') return true
  // Los visores no cobran: la mitad de los pasos no les aplica.
  if (esVisor.value) return false
  return contadorGuiaCuotas.hayPendiente() || contadorGuiaCuotas.debeMostrar(authStore.user?.id)
}

function abrirGuiaCuotas({ manual = false } = {}) {
  if (guiaCuotasActiva.value) return
  // Abierta por cualquier vía cuenta como intentada: si no, al cerrar el recorrido a mano
  // se cierran sus modales, la pantalla vuelve a estar «lista» y saldría otra vez sola.
  guiaCuotasIntentada = true
  guiaCuotasAMano = manual
  pasosGuiaCuotas.value = construirPasosGuiaCuotas({ manual })
  guiaCuotasActiva.value = true
}

/** El abierto a mano no cuenta: verlo a voluntad no debe gastar las visitas en que sale solo. */
function cerrarGuiaCuotas({ completado } = {}) {
  guiaCuotasActiva.value = false
  contadorGuiaCuotas.limpiarPendiente()
  if (!guiaCuotasAMano) contadorGuiaCuotas.registrarVista(authStore.user?.id, { completado })
  guiaCuotasAMano = false
}

/*
 * Arranque automático. Cuotas abre sola el selector de mes al entrar: el recorrido
 * espera a que se elija o se cierre, a que la lista del mes esté pintada y a que no
 * quede ninguna modal. Antes enfocaría esqueletos o quedaría señalando bajo la modal.
 */
const pantallaCuotasLista = computed(() =>
  !inicializando.value && !cambiandoMes.value && !cuotasStore.loading && !hasOpenModal.value
)

watch(pantallaCuotasLista, (lista) => {
  clearTimeout(temporizadorGuiaCuotas)
  if (!lista || guiaCuotasIntentada || recorridoPrimerSocioAlEntrar || tourGuiadoCuotasDetalleActivo.value) return
  if (!tocaGuiaCuotas()) return
  // Un respiro tras el pintado: las tarjetas entran con animación y medirlas antes descuadra el foco.
  temporizadorGuiaCuotas = setTimeout(() => {
    if (!pantallaCuotasLista.value || guiaCuotasIntentada) return
    guiaCuotasIntentada = true
    abrirGuiaCuotas()
  }, 650)
})

onUnmounted(() => clearTimeout(temporizadorGuiaCuotas))

// Centrar el carrusel cuando cambia el mes seleccionado
watch(mesSeleccionado, () => {
  centrarMesEnCarrusel(true)
  nextTick(() => {
    actualizarFlechasDesktop()
    actualizarIndicadoresMobile()
  })
})
// Recalcular visibilidad de flechas/indicadores cuando cambie la lista de meses
watch(mesesNatillera, () => nextTick(() => {
  actualizarFlechasDesktop()
  actualizarIndicadoresMobile()
}))

onMounted(async () => {
  const user = authStore.user
  usuarioAutenticado.value = user

  // Primar la config de meses de forma síncrona (caché/store) → el selector sale con los meses
  // seleccionables de inmediato. Si no hay config en memoria (arranque en frío), cae al skeleton.
  configCargada.value = primeConfigSync()

  // Primer plano inmediato: abrir el selector de meses de una vez. La carga de cuotas del mes
  // es independiente y ocurre por detrás (la lista muestra su propio skeleton).
  // Excepción: si venimos del recorrido guiado del primer socio, NO abrir la modal; el tour
  // resalta la navegación y el botón de pago sobre la lista, sin la modal encima.
  const enRecorridoPrimerSocioCuotas =
    isTourEnabled('primerSocioCuotasNav') &&
    peekPendingPrimerSocioCuotasMesTour(id) &&
    shouldShowPrimerSocioCuotasMesTour(id)
  if (!enRecorridoPrimerSocioCuotas) {
    modalSelectorRapidoMes.value = true
  }

  // La guía rápida en carrusel ya no sale sola: la sustituye el recorrido guiado, que
  // arranca cuando el selector de mes se cierra (ver pantallaCuotasLista). ?ayuda=1
  // sigue abriendo el carrusel para probarlo.
  const forzarAyuda = route.query.ayuda === '1' || route.query.ayuda === 'true'
  const enRecorridoDetalleSocio =
    isTourEnabled('cuotasDetalleSocio') &&
    peekPendingCuotasDetalleTour(id) &&
    shouldShowPrimerCuotasDetalleSocioTour(id)
  if (forzarAyuda) modalAyudaCuotas.value = true
  // Los recorridos del primer socio (driver.js) mandan: el nuestro no se cruza con ellos.
  recorridoPrimerSocioAlEntrar = enRecorridoPrimerSocioCuotas || enRecorridoDetalleSocio

  inicializando.value = true
  const tiempoInicio = performance.now()

  try {
    // ── FASE 1: Config de natillera y cuotas, A LA VEZ ──
    // `fetchCuotasNatillera` solo necesita el id de la natillera, no su
    // configuración, así que esperar a `cargarNatillera()` para lanzarla era una
    // ida y vuelta de más en el camino crítico. Se dispara primero y se espera
    // después, ya con la config resuelta.
    const storeYaTieneDatos = cuotasStore.hasCuotasForNatillera(id)
    const promesaCuotas = storeYaTieneDatos
      ? null
      : cuotasStore.fetchCuotasNatillera(id, { skipMoraUpdate: true })
    // Si falla, que no quede un rechazo sin atender mientras se resuelve la config;
    // el error se vuelve a lanzar en el `await` de abajo.
    promesaCuotas?.catch(() => {})

    await cargarNatillera()
    configCargada.value = true

    // Si se entró sin :mes en la URL, reemplazarla con el mes seleccionado por defecto
    if (!mesParam.value && mesSeleccionado.value) {
      router.replace(`/natilleras/${id}/cuotas/${mesSeleccionado.value}`)
    }

    // Las cuotas tienen que estar antes de seguir: el resto de fases cuenta con ellas.
    if (promesaCuotas) {
      await promesaCuotas
    }

    const sociosDelStore = cuotasStore.sociosNatillera
    if (sociosDelStore && sociosDelStore.length > 0) {
      const activos = sociosDelStore.filter(s => s.estado === 'activo')
      conteoSociosMensuales.value = activos.filter(s => s.periodicidad !== 'quincenal').length
      conteoSociosQuincenales.value = activos.filter(s => s.periodicidad === 'quincenal').length
    }
    
    // Obtener rol en background (no bloquea la UI)
    const natillera = natillerasStore.natilleraActual
    if (natillera) {
      if (esAdmin.value) {
        miRol.value = 'administrador'
      } else {
        colaboradoresStore.obtenerMiRol(id)
          .then(rol => { miRol.value = rol })
          .catch(() => { miRol.value = null })
      }
    }
    
    // ── FASE 2: Liberar la vista y procesar el mes ──
    // Ya tenemos las cuotas del período: liberamos el gate de carga para que la vista y el
    // selector de meses respondan de inmediato. La generación de cuotas faltantes del mes y
    // el cálculo de sanciones se hacen a continuación mostrando solo el skeleton de la lista,
    // y son INTERRUMPIBLES: si el usuario elige otro mes en el selector, se cancela el trabajo
    // del mes por defecto y saltamos directo al mes elegido (ver procesarMesSeleccionado).
    inicializando.value = false

    if (mesSeleccionado.value) {
      cambiandoMes.value = true
      await procesarMesSeleccionado(mesSeleccionado.value, { esperarSanciones: false })
    }

    // Se pintó desde la copia de sessionStorage: puede tener horas y no traer los
    // pagos registrados desde otro dispositivo. Se pide la versión real por detrás.
    if (storeYaTieneDatos) revalidarCuotas({ forzar: true })

    const tiempoFin = performance.now()
    console.log(`✅ Cuotas visibles en ${(tiempoFin - tiempoInicio).toFixed(0)}ms`)

  } finally {
    inicializando.value = false
  }

  // ── FASE 3: Background — mora, actividades, préstamos ──
  // (Las sanciones del mes ya las dispara procesarMesSeleccionado.)
  cuotasStore.actualizarEstadoMoraAutomatico(cuotasStore.cuotas, id, natilleraConfigCache).catch(err =>
    console.error('Error actualizando mora:', err)
  )

  Promise.all([
    cargarActividadesPendientesPorSocio(),
    cargarCuotasPrestamosPendientesParaLista(),
    cargarCuotasPrestamosPagadasPorCuota()
  ]).catch(err => console.error('Error cargando datos secundarios:', err))

  await nextTick()
  centrarMesEnCarrusel(false)
  actualizarFlechasDesktop()
  actualizarIndicadoresMobile()
  window.addEventListener('resize', onResizeCarrusel)
  // Recorrido guiado del primer socio: primero el paso de navegación (resalta «Cuotas»);
  // ese tour encadena luego el detalle. Si no aplica, se intenta el detalle directamente.
  if (!schedulePrimerSocioCuotasNavTour()) {
    schedulePrimerCuotasDetalleSocioTour()
  }

  document.addEventListener('click', handleClickOutside)
  document.addEventListener('visibilitychange', alVolverALaVista)
  window.addEventListener('focus', alVolverALaVista)
  // Safari restaura la página desde su caché al volver atrás sin volver a montar nada.
  window.addEventListener('pageshow', alVolverALaVista)
})

/*
 * Las cuotas no llegan por tiempo real: si alguien paga desde otro dispositivo, esta
 * vista no se entera. Se vuelve a consultar al regresar a la pestaña o a la ventana,
 * con un mínimo entre consultas para que alternar ventanas no dispare una ráfaga.
 */
const ESPERA_MINIMA_REVALIDAR_MS = 15000
let revalidandoCuotas = false
let ultimaRevalidacionCuotas = Date.now()

function hayOperacionEnCurso() {
  // Con un pago a medias no se cambian los datos bajo el formulario: la cuota
  // elegida y sus valores quedarían desfasados de la lista.
  return inicializando.value || cambiandoMes.value || loadingPago.value ||
    modalPago.value || modalConfirmarPago.value || modalExcedente.value || modalRegistrarPagoSelector.value ||
    modalPagoRapido.value || modalCargaRapida.value || modalEditarCuota.value ||
    modalEliminarPago.value || modalGenerarCuotas.value
}

async function revalidarCuotas({ forzar = false } = {}) {
  if (revalidandoCuotas) return
  if (!forzar && Date.now() - ultimaRevalidacionCuotas < ESPERA_MINIMA_REVALIDAR_MS) return
  if (!forzar && hayOperacionEnCurso()) return
  revalidandoCuotas = true
  ultimaRevalidacionCuotas = Date.now()
  try {
    await cuotasStore.fetchCuotasNatillera(id, { skipMoraUpdate: true, silencioso: true })
    await Promise.all([
      recalcularSancionesMes(),
      cargarActividadesPendientesPorSocio(),
      cargarCuotasPrestamosPendientesParaLista(),
      cargarCuotasPrestamosPagadasPorCuota()
    ])
  } catch (error) {
    console.warn('No se pudieron revalidar las cuotas:', error)
  } finally {
    revalidandoCuotas = false
  }
}

function alVolverALaVista() {
  if (document.visibilityState !== 'visible') return
  revalidarCuotas()
}

function onResizeCarrusel() {
  actualizarFlechasDesktop()
  actualizarIndicadoresMobile()
}

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
  document.removeEventListener('visibilitychange', alVolverALaVista)
  window.removeEventListener('focus', alVolverALaVista)
  window.removeEventListener('pageshow', alVolverALaVista)
  window.removeEventListener('resize', onResizeCarrusel)
  // Skeleton diferido: cancelar el temporizador pendiente si la vista se desmonta antes.
  if (temporizadorSkeletonMes != null) {
    clearTimeout(temporizadorSkeletonMes)
    temporizadorSkeletonMes = null
  }
  // Etiquetas adaptativas del selector de mes: soltar el observador si la vista se
  // desmonta con la modal abierta (el watch solo lo suelta al cerrarla).
  dejarDeObservarRejillaMeses()
})
</script>

<style scoped>
/* Botones de cada cuota en la modal del socio: se hunden un poco al tocarlos, como
   respuesta inmediata del dedo. El transform va en el propio botón (no en un ancestro de
   nada `fixed`), así que no afecta a iOS. Sin `display` aquí: lo pone Tailwind. */
.boton-cuota {
  -webkit-transition: color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease, -webkit-transform 0.1s ease;
  transition: color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease, transform 0.1s ease;
}
.boton-cuota:active:not(:disabled) {
  -webkit-transform: scale(0.97);
  transform: scale(0.97);
}
@media (prefers-reduced-motion: reduce) {
  .boton-cuota:active:not(:disabled) {
    -webkit-transform: none;
    transform: none;
  }
}

/* ---------- Botón icon-only del header en móvil (estilo Socios) ---------- */
.cuotas-header-icon-btn {
  width: 44px;
  min-width: 44px;
  padding: 0;
  flex-shrink: 0;
}

/* ---------- Toolbar de búsqueda + filtros (estilo Socios) ---------- */
.cuotas-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-top: 1rem;
  margin-bottom: 0.5rem;
  padding: 0.875rem 1rem;
  background: var(--surface-card);
  border: 1px solid var(--surface-divider);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-xs);
}
@media (min-width: 640px) {
  .cuotas-toolbar { padding: 1rem 1.25rem; gap: 0.75rem; }
}
.socios-toolbar__search {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: #fff;
  border: 1px solid var(--surface-divider-strong);
  border-radius: var(--radius-pill);
  padding: 0.4375rem 0.875rem;
  flex: 1 1 220px;
  min-height: 44px;
  transition: border-color var(--transition-base), box-shadow var(--transition-base);
}
.socios-toolbar__search:focus-within {
  border-color: var(--brand-primary);
  box-shadow: 0 0 0 3px rgba(27, 94, 55, 0.18);
}
.socios-toolbar__search > svg { color: #94a3b8; flex-shrink: 0; }
.socios-search__input {
  flex: 1;
  border: 0;
  background: transparent;
  outline: none;
  font-family: var(--font-body);
  font-size: 1rem; /* ≥16px → evita zoom Safari iOS */
  line-height: 1.4;
  color: #0f172a;
  min-width: 0;
}
.socios-search__input::placeholder { color: #94a3b8; }
.socios-search__clear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  /* 44×44 táctil (iOS) sin agrandar la barra: el margen negativo absorbe el exceso. */
  width: 44px;
  height: 44px;
  margin: -8px -8px -8px 0;
  border-radius: 9999px;
  color: #64748b;
  background: transparent;
  border: 0;
  cursor: pointer;
  transition: background-color var(--transition-base);
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}
.socios-search__clear:hover { background: rgba(15, 23, 42, 0.06); }
/* ---------- Filtros como controles segmentados (pills) ---------- */
.cuotas-filtros {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  flex: 1 1 auto;
  min-width: 0;
}
.cuotas-segmented {
  display: inline-flex;
  align-items: center;
  gap: 0.1875rem;
  padding: 0.25rem;
  background: rgba(15, 23, 42, 0.05);
  border: 1px solid var(--surface-divider);
  border-radius: 9999px;
  max-width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
}
.cuotas-segmented::-webkit-scrollbar { display: none; }
.cuotas-segmented__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #94a3b8;
  padding-left: 0.375rem;
  padding-right: 0.125rem;
  flex-shrink: 0;
}
.cuotas-segmented__opt {
  flex: 0 0 auto;
  border: 0;
  background: transparent;
  border-radius: 9999px;
  padding: 0.5rem 0.875rem;
  font-family: var(--font-body);
  font-size: 0.8125rem;
  font-weight: 600;
  color: #64748b;
  cursor: pointer;
  white-space: nowrap;
  min-height: 40px;
  transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}
.cuotas-segmented__opt:not(.is-selected):hover { color: var(--brand-primary); }
/* Opción activa: verde de marca para identificar el filtro aplicado de un vistazo */
.cuotas-segmented__opt.is-selected {
  background: var(--brand-primary);
  color: #fff;
  box-shadow: 0 1px 3px rgba(27, 94, 55, 0.35);
}
.cuotas-toolbar__count {
  font-size: 0.8125rem;
  color: #94a3b8;
  white-space: nowrap;
}
@media (max-width: 640px) {
  .cuotas-filtros { flex-basis: 100%; }
  .cuotas-segmented { flex: 1 1 auto; }
  .cuotas-toolbar__count { width: 100%; text-align: left; }
}

.carrusel-meses {
  -webkit-overflow-scrolling: touch;
  scroll-behavior: smooth;
  scrollbar-width: none;
  scroll-snap-type: x proximity;
  overscroll-behavior-x: contain;
  /* pan-y también: si no, un deslizamiento vertical que empieza sobre las pestañas
     no desplaza la página en iOS y la pantalla parece bloqueada. */
  touch-action: pan-x pan-y;
  padding-top: 6px;
}
.carrusel-meses::-webkit-scrollbar {
  display: none;
}
/* En móvil usamos snap mandatorio + stop-always para selección más fluida */
.carrusel-meses-mobile {
  scroll-snap-type: x mandatory;
  scroll-padding-inline: 28px;
}
.tab-mes-folder {
  scroll-snap-align: center;
  scroll-snap-stop: always;
  -webkit-tap-highlight-color: rgba(5, 150, 105, 0.15);
  -webkit-user-select: none;
  user-select: none;
}
.flecha-carrusel {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 9999px;
  background-color: #ffffff;
  border: 1px solid rgb(229 231 235);
  color: rgb(75 85 99);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06);
  transition: background-color 150ms ease, color 150ms ease;
}
.flecha-carrusel:hover {
  background-color: rgb(249 250 251);
  color: rgb(17 24 39);
}
/* Fades laterales móvil: indican scroll disponible sin crear un stacking context
   que interfiera con el z-index de la pestaña seleccionada. */
.fade-mobile-left,
.fade-mobile-right {
  width: 36px;
  z-index: 5;
}
.fade-mobile-left {
  background: linear-gradient(to right, rgb(243 244 246) 0%, rgba(243, 244, 246, 0) 100%);
}
.fade-mobile-right {
  background: linear-gradient(to left, rgb(243 244 246) 0%, rgba(243, 244, 246, 0) 100%);
}
/* Chevron pequeño para móvil: el círculo visible sigue midiendo 28px, pero el botón
   ocupa 44×44 (mínimo táctil de iOS); el margen negativo lo recoloca donde estaba. */
.chevron-mobile {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  margin: -0.5rem;
  border-radius: 9999px;
  background: transparent;
  border: 0;
  color: rgb(75 85 99);
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.chevron-mobile::before {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  margin: -0.875rem 0 0 -0.875rem;
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 9999px;
  background-color: rgba(255, 255, 255, 0.95);
  border: 1px solid rgb(229 231 235);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}
.chevron-mobile:active::before {
  background-color: rgb(229 231 235);
}
.chevron-mobile > svg {
  position: relative;
}

@keyframes bounce-subtle {
  0%, 100% {
    transform: translateY(0);
    opacity: 1;
  }
  50% {
    transform: translateY(4px);
    opacity: 0.8;
  }
}

@keyframes pulse-gentle {
  0% {
    opacity: 0;
    transform: scale(0.95);
  }
  5% {
    opacity: 1;
    transform: scale(1);
  }
  15% {
    opacity: 1;
    transform: scale(1);
  }
  20% {
    opacity: 0;
    transform: scale(0.95);
  }
  100% {
    opacity: 0;
    transform: scale(0.95);
  }
}

/* Safari < 15 solo reconoce las animaciones con prefijo (manual iOS §9). */
@-webkit-keyframes bounce-subtle {
  0%, 100% {
    -webkit-transform: translateY(0);
    opacity: 1;
  }
  50% {
    -webkit-transform: translateY(4px);
    opacity: 0.8;
  }
}

@-webkit-keyframes pulse-gentle {
  0% {
    opacity: 0;
    -webkit-transform: scale(0.95);
  }
  5% {
    opacity: 1;
    -webkit-transform: scale(1);
  }
  15% {
    opacity: 1;
    -webkit-transform: scale(1);
  }
  20% {
    opacity: 0;
    -webkit-transform: scale(0.95);
  }
  100% {
    opacity: 0;
    -webkit-transform: scale(0.95);
  }
}

/* Estilos responsivos para el comprobante en móvil */
@media (min-width: 640px) {
  .comprobante-content {
    padding: 28px 32px !important;
  }
  
  .comprobante-grid {
    gap: 14px !important;
  }
  
  .comprobante-card {
    padding: 16px !important;
    border-radius: 14px !important;
  }
  
  .comprobante-section {
    padding: 20px !important;
    border-radius: 18px !important;
    margin-bottom: 20px !important;
  }
  
  .comprobante-amount {
    padding: 20px !important;
    border-radius: 18px !important;
    margin-bottom: 16px !important;
  }
  
  .comprobante-amount-text {
    font-size: 42px !important;
  }
  
  .comprobante-item {
    padding: 12px 14px !important;
    border-radius: 12px !important;
  }
  
  .comprobante-header > div {
    padding: 10px 16px !important;
    gap: 10px !important;
    border-radius: 14px !important;
  }
  
  .comprobante-header > div > div {
    width: 32px !important;
    height: 32px !important;
  }
  
  .comprobante-header > div > div > span {
    font-size: 18px !important;
  }
  
  .comprobante-header > div > p {
    font-size: 11px !important;
    letter-spacing: 1px !important;
  }
  
  .comprobante-status {
    margin-bottom: 22px !important;
  }
  
  .comprobante-status-badge {
    padding: 8px 16px !important;
    border-radius: 20px !important;
    gap: 6px !important;
  }
}


/* ==========================================================================
   Modo oscuro (skill natillerapp-modo-oscuro). Solo lo que cambia: las reglas
   de claro de arriba quedan intactas. Los comprobantes capturados llevan
   data-tema="claro" y no entran aquí.
   ========================================================================== */
:where([data-tema=oscuro]) .socios-toolbar__search { background: var(--superficie-tarjeta); }
:where([data-tema=oscuro]) .socios-toolbar__search > svg,
:where([data-tema=oscuro]) .socios-search__input::placeholder,
:where([data-tema=oscuro]) .cuotas-segmented__icon,
:where([data-tema=oscuro]) .cuotas-toolbar__count { color: var(--texto-tenue); }
:where([data-tema=oscuro]) .socios-search__input { color: var(--texto-fuerte); }
:where([data-tema=oscuro]) .socios-search__clear,
:where([data-tema=oscuro]) .cuotas-segmented__opt { color: var(--texto-suave); }
:where([data-tema=oscuro]) .socios-search__clear:hover { background: rgb(255 255 255 / 0.06); }
:where([data-tema=oscuro]) .cuotas-segmented { background: rgb(255 255 255 / 0.05); }
:where([data-tema=oscuro]) .cuotas-segmented__opt:not(.is-selected):hover { color: var(--marca-tinta); }
:where([data-tema=oscuro]) .flecha-carrusel {
  background-color: var(--superficie-elevada);
  border-color: var(--borde);
  color: var(--texto-secundario);
}
:where([data-tema=oscuro]) .flecha-carrusel:hover { background-color: var(--superficie-suave); color: var(--texto-fuerte); }
/* Los fades se funden con el lienzo de la página */
:where([data-tema=oscuro]) .fade-mobile-left { background: linear-gradient(to right, var(--superficie-lienzo) 0%, transparent 100%); }
:where([data-tema=oscuro]) .fade-mobile-right { background: linear-gradient(to left, var(--superficie-lienzo) 0%, transparent 100%); }
:where([data-tema=oscuro]) .chevron-mobile { color: var(--texto-secundario); }
:where([data-tema=oscuro]) .chevron-mobile::before { background-color: var(--superficie-elevada); border-color: var(--borde); }
:where([data-tema=oscuro]) .chevron-mobile:active::before { background-color: var(--superficie-hundida); }
</style>

