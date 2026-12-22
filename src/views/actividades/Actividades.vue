<template>
  <div class="max-w-7xl lg:max-w-6xl xl:max-w-7xl mx-auto space-y-5 sm:space-y-6 pb-6">
    <RecorridoInteractivo :pasos="pasosGuia" :activo="guiaActiva" @terminar="cerrarGuia" />
    <CargaCuadricula
      :show="generandoNumerosRifa"
      titulo="Repartiendo números"
      :descripcion="`${socios.length} ${socios.length === 1 ? 'socio recibe' : 'socios reciben'} ${Number(formActividad.cantidadNumerosPorSocio) || 0} ${(Number(formActividad.cantidadNumerosPorSocio) || 0) === 1 ? 'número' : 'números'} al azar.`"
    />
    <!-- Un pago toca la fila, su desglose y las utilidades del fondo: se acompaña la espera -->
    <CargaCaja
      :visible="registrandoCobroSocio || registrandoCobro"
      flotante
      texto="Registrando el pago"
      detalle="Actualizando los valores y las utilidades del fondo."
    />
    <!-- Page header (DS) — patrón unificado Socios/Cuotas/Préstamos/Actividades -->
    <header ref="headerRef" class="ds-page-header">
      <div class="ds-page-header__row">
        <div class="ds-page-header__lead">
          <BackButton :to="`/natilleras/${id}`" :inline="true" />
          <div class="ds-page-header__icon">
            <CalendarIcon class="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div class="min-w-0 flex-1">
            <h1 class="ds-page-header__title">Actividades</h1>
            <p class="ds-page-header__sub hidden sm:block">Rifas, eventos y otras actividades del fondo</p>
          </div>
          <!-- Relanza el recorrido guiado a voluntad; no gasta las visitas en que sale solo. -->
          <button
            type="button"
            data-guia="boton-recorrido"
            class="flex h-11 min-w-[2.75rem] flex-shrink-0 touch-manipulation items-center justify-center gap-1.5 rounded-full border border-[#166534]/25 oscuro:border-marca-tinta/25 bg-superficie-tarjeta text-[#166534] oscuro:text-marca-tinta shadow-sm transition-colors hover:bg-[#f0fdf4] oscuro:hover:bg-green-500/15 oscuro:hover:bg-marca-suave active:bg-[#dcfce7] oscuro:active:bg-green-500/15 oscuro:active:bg-marca-suave sm:h-auto sm:px-3 sm:py-2 sm:rounded-lg [-webkit-tap-highlight-color:transparent]"
            title="¿Cómo funciona esta pantalla?"
            aria-label="¿Cómo funciona esta pantalla? Ver el recorrido guiado"
            @click="abrirGuia({ manual: true })"
          >
            <QuestionMarkCircleIcon class="h-5 w-5 flex-shrink-0 sm:h-4 sm:w-4" />
            <span class="hidden text-xs font-semibold sm:inline">¿Cómo funciona?</span>
          </button>
        </div>
        <div data-guia="actividades-acciones" class="ds-page-header__actions">
          <!-- Móvil: a ancho completo bajo el título; con el texto en la fila del título
               se comía el ancho y «Actividades» quedaba partido -->
          <button
            v-if="!soloLectura"
            type="button"
            data-guia="actividades-cobrar"
            class="ds-btn ds-btn--secondary ds-btn--block sm:w-auto"
            @click="abrirModalCobroSocio"
          >
            <BanknotesIcon class="w-5 h-5 sm:w-4 sm:h-4" />
            <span>Registrar pago</span>
          </button>
          <button
            v-if="!soloLectura"
            type="button"
            data-guia="actividades-nueva"
            class="ds-btn ds-btn--primary ds-btn--block sm:w-auto"
            @click="modalNuevaActividad = true"
          >
            <PlusIcon class="w-5 h-5 sm:w-4 sm:h-4" />
            <span>Registrar actividad</span>
          </button>
        </div>
      </div>
    </header>
    <div v-if="soloLectura && permisos.cargado.value" class="ds-callout">
      <InformationCircleIcon class="ds-callout__icon h-5 w-5" />
      <p><span class="ds-callout__title">Solo lectura.</span> Puedes ver las actividades, pero no registrar ni cambiar nada.</p>
    </div>
    <!-- Modal explicativo «Liquidar vs En curso». Solo se abre la primera vez en cada
         natillera: al cerrarlo se marca como visto (sin checkbox), por eso no hay opción
         de «no mostrar de nuevo». -->
    <ModalWrapper
      :show="!!mostrarModalBienvenida"
      :z-index="50"
      align="bottom"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="28rem"
      @close="cerrarModalBienvenida"
    >
        <!-- Cabecera marca verde. Compacta móvil-fila / desktop-columna; X por flex -->
        <div class="relative w-full flex-shrink-0 bg-[#1B5E37] text-white overflow-hidden">
          <div class="sm:hidden flex min-h-[4.2rem] items-center gap-2 pb-3 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <div class="w-10 h-10 flex-shrink-0 rounded-xl border border-white/30 bg-white/20 flex items-center justify-center">
                <CalendarIcon class="w-5 h-5 text-white" />
              </div>
              <div class="min-w-0 flex-1">
                <h3 class="text-base font-display font-bold leading-tight">Dos formas de registrar</h3>
                <p class="mt-0.5 truncate text-[0.6875rem] text-white/90">Liquidar o En curso</p>
              </div>
            </div>
            <button type="button" class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/20 touch-manipulation" aria-label="Cerrar" @click="cerrarModalBienvenida">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
          <div class="hidden sm:flex items-start w-full px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
            <div class="w-11 flex-shrink-0" aria-hidden="true"></div>
            <div class="flex-1 min-w-0 flex flex-col items-center text-center">
              <div class="w-[3.2rem] h-[3.2rem] bg-white/20 rounded-xl flex items-center justify-center border border-white/30">
                <CalendarIcon class="w-6 h-6 text-white" />
              </div>
              <h3 class="text-lg font-display font-bold mt-3">Dos formas de registrar</h3>
              <p class="text-white/90 text-xs mt-1">Liquidar o En curso</p>
            </div>
            <button type="button" class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/20" aria-label="Cerrar" @click="cerrarModalBienvenida">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
        </div>
        <!-- Cuerpo scrolleable + natiscroll -->
        <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          ref="refScrollBienvenida"
          class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch] px-4 py-5 sm:px-6"
          @scroll.passive="onScrollBienvenida"
        >
          <div class="space-y-3">
            <p class="px-1 text-center text-sm text-texto-suave">
              La diferencia está en <strong class="text-texto-medio">quién lleva el cobro</strong>
            </p>
            <!-- Liquidar -->
            <div class="tarjeta-modo overflow-hidden rounded-2xl border border-emerald-200 oscuro:border-emerald-500/30 bg-superficie-tarjeta shadow-sm" style="--retraso: 60ms">
              <div class="flex items-center gap-3 bg-gradient-to-r from-emerald-50 oscuro:from-emerald-500/15 to-emerald-50/20 oscuro:to-emerald-500/10 px-4 py-3">
                <div class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-xl shadow-sm">💰</div>
                <div class="min-w-0">
                  <h4 class="font-display text-base font-bold leading-tight text-texto">Liquidar</h4>
                  <p class="text-xs font-semibold text-emerald-600 oscuro:text-emerald-300">Ya terminó</p>
                </div>
              </div>
              <div class="px-4 py-3">
                <p class="text-sm leading-relaxed text-texto-medio">
                  Anotas los <strong>ingresos</strong> y <strong>gastos</strong>; la utilidad entra al fondo.
                </p>
                <p class="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 oscuro:bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 oscuro:text-emerald-300">
                  <CheckCircleIcon class="w-3.5 h-3.5" />
                  Nadie queda debiendo
                </p>
              </div>
            </div>
            <!-- En curso -->
            <div class="tarjeta-modo overflow-hidden rounded-2xl border border-amber-200 oscuro:border-amber-500/30 bg-superficie-tarjeta shadow-sm" style="--retraso: 160ms">
              <div class="flex items-center gap-3 bg-gradient-to-r from-amber-50 oscuro:from-amber-500/15 to-amber-50/20 oscuro:to-amber-500/10 px-4 py-3">
                <div class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-xl shadow-sm">🔄</div>
                <div class="min-w-0">
                  <h4 class="font-display text-base font-bold leading-tight text-texto">En curso</h4>
                  <p class="text-xs font-semibold text-amber-600 oscuro:text-amber-300">Apenas empieza</p>
                </div>
              </div>
              <div class="px-4 py-3">
                <p class="text-sm leading-relaxed text-texto-medio">
                  Le cobras a cada socio, como una cuota. Al final la <strong>liquidas</strong>.
                </p>
                <p class="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-50 oscuro:bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-700 oscuro:text-amber-300">
                  <UsersIcon class="w-3.5 h-3.5" />
                  Queda pendiente por socio
                </p>
              </div>
            </div>
            <p class="tarjeta-modo px-1 pt-1 text-center text-xs leading-relaxed text-texto-suave" style="--retraso: 260ms">
              ¿Falta recoger la plata? <strong class="text-amber-600 oscuro:text-amber-300">En curso</strong>.<br class="sm:hidden" />
              ¿Ya están las cuentas? <strong class="text-emerald-600 oscuro:text-emerald-300">Liquidar</strong>.
            </p>
          </div>
        </div>
          <NatiscrollHint :show="hayMasBienvenida" />
        </div>
        <!-- Footer de acciones fijo -->
        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-4 sm:px-6 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
          <button type="button" @click="cerrarModalBienvenida" class="ds-btn ds-btn--primary w-full">
            Entendido
          </button>
        </div>
    </ModalWrapper>

    <!-- Skeleton de carga inicial (resumen + selector + lista) -->
    <ActividadesSkeleton v-if="cargaInicial" />

    <template v-else>
    <!-- Tarjetas de resumen financiero (DS stat cards; color semántico por concepto) -->
    <div data-guia="actividades-resumen" class="grid grid-cols-3 gap-3 sm:gap-4">
      <div data-guia="actividades-resumen-ingresos" class="ds-stat-card">
        <div class="ds-stat-card__icon">
          <CurrencyDollarIcon class="w-5 h-5" />
        </div>
        <p class="ds-stat-card__value whitespace-nowrap tabular-nums max-sm:text-[clamp(0.75rem,3.4vw,1.05rem)]">${{ formatMoney(totalIngresos) }}</p>
        <p class="ds-stat-card__label">Ingresos</p>
      </div>
      <div data-guia="actividades-resumen-gastos" class="ds-stat-card">
        <div class="ds-stat-card__icon bg-red-100 oscuro:bg-red-500/15 text-red-600 oscuro:text-red-300">
          <CurrencyDollarIcon class="w-5 h-5" />
        </div>
        <p class="ds-stat-card__value text-red-600 oscuro:text-red-300 whitespace-nowrap tabular-nums max-sm:text-[clamp(0.75rem,3.4vw,1.05rem)]">${{ formatMoney(totalGastos) }}</p>
        <p class="ds-stat-card__label">Gastos</p>
      </div>
      <div data-guia="actividades-resumen-utilidad" class="ds-stat-card">
        <div class="ds-stat-card__icon bg-purple-100 oscuro:bg-purple-500/15 text-purple-600 oscuro:text-purple-300">
          <BanknotesIcon class="w-5 h-5" />
        </div>
        <p class="ds-stat-card__value text-purple-600 oscuro:text-purple-300 whitespace-nowrap tabular-nums max-sm:text-[clamp(0.75rem,3.4vw,1.05rem)]">${{ formatMoney(utilidadTotal) }}</p>
        <p class="ds-stat-card__label">Utilidad</p>
      </div>
    </div>
    <!-- Selector de vista Normal / Agrupada (segmentado DS, a ancho completo) -->
    <div data-guia="actividades-vista" class="ds-segmented w-full" role="group" aria-label="Modo de vista">
      <button
        type="button"
        class="ds-segmented__opt flex-1"
        :class="{ 'is-selected': !vistaAgrupada }"
        :aria-pressed="!vistaAgrupada"
        @click="vistaAgrupada = false"
      >
        Normal
      </button>
      <button
        type="button"
        class="ds-segmented__opt flex-1"
        :class="{ 'is-selected': vistaAgrupada }"
        :aria-pressed="vistaAgrupada"
        @click="vistaAgrupada = true"
      >
        Agrupada
      </button>
    </div>
    <!-- Empty state: sin actividades registradas (DS) -->
    <div v-if="actividades.length === 0" class="ds-empty-state">
      <div class="ds-empty-state__header">
        <div class="ds-empty-state__icon-wrap">
          <CalendarIcon class="w-7 h-7" />
        </div>
        <h3 class="ds-empty-state__title">No hay actividades registradas</h3>
        <p class="ds-empty-state__subtitle">
          Las actividades generan fondos adicionales para la natillera
        </p>
      </div>
      <div v-if="!soloLectura" class="ds-empty-state__body">
        <button
          type="button"
          class="ds-btn ds-btn--primary ds-btn--block"
          @click="modalNuevaActividad = true"
        >
          <PlusIcon class="w-5 h-5" />
          Registrar primera actividad
        </button>
      </div>
    </div>
    <div v-else class="space-y-4">
      <!-- Toolbar DS (buscador + segmentado), igual que Socios y Cuotas. Con varias
           series de 12 meses, encontrar una a ojo era el cuello de botella de la vista. -->
      <div v-if="actividades.length > 1" data-guia="actividades-filtros" class="ds-toolbar">
        <div class="ds-search">
          <MagnifyingGlassIcon class="w-4 h-4" aria-hidden="true" />
          <input
            v-model="busquedaActividades"
            type="text"
            inputmode="search"
            placeholder="Buscar serie o mes"
            class="ds-search__input"
            aria-label="Buscar serie o actividad"
            autocomplete="off"
            @keydown.esc="busquedaActividades = ''"
          />
          <!-- La X se ve de 28px; el ::before la lleva a 44px de área táctil sin mover el diseño -->
          <button
            v-if="busquedaActividades"
            type="button"
            class="ds-search__clear relative before:absolute before:-inset-2 before:content-['']"
            aria-label="Limpiar búsqueda"
            @click="busquedaActividades = ''"
          >
            <XMarkIcon class="w-4 h-4" />
          </button>
        </div>
        <div class="ds-filtros">
          <!-- Estado: control segmentado (el activo en verde de marca; «Todas» = quitar) -->
          <div class="ds-segmented" role="group" aria-label="Filtrar por estado">
            <span class="ds-segmented__icon" aria-hidden="true">
              <FunnelIcon class="w-4 h-4" />
            </span>
            <button
              v-for="opcion in opcionesFiltroEstado"
              :key="`estado-${opcion.value}`"
              type="button"
              class="ds-segmented__opt"
              :class="{ 'is-selected': filtroEstado === opcion.value }"
              :aria-pressed="filtroEstado === opcion.value"
              @click="filtroEstado = opcion.value"
            >
              {{ opcion.label }}
            </button>
          </div>
        </div>
        <button
          v-if="gruposVisibles.length"
          type="button"
          class="ds-btn ds-btn--ghost"
          @click="alternarTodosLosGrupos"
          :aria-label="hayAlgunGrupoExpandido ? 'Cerrar todas las series' : 'Abrir todas las series'"
        >
          <ChevronUpIcon v-if="hayAlgunGrupoExpandido" class="w-4 h-4" />
          <ChevronDownIcon v-else class="w-4 h-4" />
          <span>{{ hayAlgunGrupoExpandido ? 'Cerrar' : 'Abrir' }}</span>
        </button>
      </div>

      <!-- Sin resultados para el filtro actual (sirve a las dos vistas) -->
      <div v-if="sinResultadosFiltro" class="rounded-2xl border border-dashed border-borde-fuerte bg-superficie-tarjeta px-4 py-8 text-center">
        <p class="text-sm font-semibold text-texto-medio">Sin resultados</p>
        <p class="mt-1 text-xs text-texto-suave">Prueba con otro texto o quita el filtro de estado.</p>
        <button
          type="button"
          class="ds-btn ds-btn--secondary mt-3"
          @click="busquedaActividades = ''; filtroEstado = 'todas'"
        >
          Ver todas
        </button>
      </div>

      <!-- Vista Normal: todas las actividades sin agrupar -->
      <div v-if="!vistaAgrupada" class="space-y-4">
        <ActividadCard
          :solo-lectura="soloLectura"
          v-for="(actividad, idx) in actividadesFiltradas"
          :key="actividad.id"
          :data-guia="idx === 0 ? 'actividades-tarjeta' : undefined"
          :actividad="actividad"
          @click="actividad.tipo === 'rifa' && actividad.estado === 'liquidada' ? abrirModalGanadorRifa(actividad) : (actividad.estado === 'en_curso' ? verDetalleActividad(actividad) : null)"
          @eliminar="confirmarEliminarActividad(actividad)"
          @ver-desglose="abrirModalDesglosePagosRifa(actividad)"
          @ver-por-pagar="abrirModalPorPagarRifa(actividad)"
          @cambiar-forma-pago="abrirEditarActividad(actividad)"
          @ver-miembros="abrirModalMiembrosPagaron(actividad)"
          @registrar-gastos="abrirEditarActividad(actividad)"
        />
      </div>
      <!-- Vista Agrupada: series colapsables (con resumen propio) + actividades sueltas -->
      <div v-else class="space-y-4">

        <!-- Series y actividades sueltas -->
        <template v-for="(item, index) in itemsAgrupadosFiltrados" :key="item.tipo === 'grupo' ? item.serieId : (item.actividad?.id || `individual-${index}`)">
          <!-- Serie: cabecera-resumen + lista colapsable -->
          <template v-if="item.tipo === 'grupo'">
            <div
              :data-guia-serie="item.serieId"
              class="rounded-2xl overflow-hidden bg-superficie-tarjeta border shadow-[var(--shadow-xs)] transition-colors"
              :class="isGrupoExpandido(item.serieId) ? 'border-indigo-300 oscuro:border-indigo-500/30' : 'border-indigo-200/60 oscuro:border-indigo-500/30'"
            >
              <!-- Franja: identifica que es una serie y en qué va -->
              <div class="flex items-center gap-1.5 px-4 py-2 border-b border-indigo-100 oscuro:border-indigo-500/30 bg-indigo-50 oscuro:bg-indigo-500/15 text-indigo-700 oscuro:text-indigo-300 text-xs font-semibold">
                <RectangleStackIcon class="w-4 h-4 flex-shrink-0" />
                <span>Serie de {{ item.resumen.total }}</span>
                <span class="text-indigo-300">·</span>
                <span class="capitalize font-medium text-indigo-500 truncate">{{ (item.tipoActividad || 'otro').toLowerCase() }}</span>
                <span
                  class="ml-auto flex-shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold"
                  :class="item.resumen.todoLiquidado ? 'bg-emerald-100 oscuro:bg-emerald-500/15 text-emerald-700 oscuro:text-emerald-300' : 'bg-amber-100 oscuro:bg-amber-500/15 text-amber-700 oscuro:text-amber-300'"
                >
                  {{ item.resumen.todoLiquidado ? 'Finalizada' : `${item.resumen.enCurso} en curso` }}
                </span>
              </div>

              <!-- Cabecera colapsable con el resumen del grupo -->
              <div
                @click="toggleGrupo(item.serieId)"
                :class="[
                  'p-3 sm:p-4 cursor-pointer transition-colors duration-200',
                  isGrupoExpandido(item.serieId) ? 'bg-indigo-50/60 oscuro:bg-indigo-500/15' : 'bg-superficie-tarjeta hover:bg-indigo-50/40 oscuro:hover:bg-indigo-500/15'
                ]"
              >
                <div class="flex items-start gap-3">
                  <div class="w-11 h-11 rounded-xl bg-indigo-500 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                    <component :is="iconoDeTipo(item.tipoActividad, item.tipoRifa)" class="w-5 h-5" />
                  </div>
                  <div class="flex-1 min-w-0">
                    <h3 class="font-display font-semibold text-texto text-base sm:text-lg leading-snug line-clamp-2">
                      {{ item.descripcionBase }}
                    </h3>
                    <p v-if="item.resumen.rango" class="mt-0.5 text-xs font-medium text-texto-suave">
                      {{ item.resumen.rango }}
                    </p>
                  </div>
                  <div
                    class="w-9 h-9 flex items-center justify-center rounded-full transition-colors duration-200 flex-shrink-0"
                    :class="isGrupoExpandido(item.serieId) ? 'bg-indigo-500 text-white' : 'bg-indigo-100 oscuro:bg-indigo-500/15 text-indigo-600 oscuro:text-indigo-300'"
                  >
                    <ChevronDownIcon class="w-5 h-5 transition-transform duration-300" :class="{ 'rotate-180': isGrupoExpandido(item.serieId) }" />
                  </div>
                </div>

                <!-- Avance de la serie: cuántas se cerraron ya -->
                <div class="mt-3">
                  <div class="flex items-center justify-between gap-2 text-[11px] font-semibold">
                    <span class="text-texto-suave">{{ item.resumen.liquidadas }} de {{ item.resumen.total }} finalizadas</span>
                    <span class="text-indigo-600 oscuro:text-indigo-300 tabular-nums">{{ item.resumen.pctAvance }}%</span>
                  </div>
                  <div class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-indigo-100 oscuro:bg-indigo-500/15">
                    <div class="h-full rounded-full bg-indigo-500 transition-all duration-500" :style="{ width: `${item.resumen.pctAvance}%` }"></div>
                  </div>
                </div>

                <!-- Cifras del grupo: lo que evita tener que abrirlo para saber cómo va -->
                <div class="mt-3 grid grid-cols-2 gap-2">
                  <div v-if="item.resumen.enCurso" class="rounded-xl bg-slate-50 oscuro:bg-superficie-suave border border-slate-100 oscuro:border-borde-suave px-3 py-2 min-w-0">
                    <p class="text-[10px] font-semibold uppercase tracking-wide text-texto-tenue leading-tight">Recaudado</p>
                    <p class="font-bold text-emerald-600 oscuro:text-emerald-300 text-sm leading-tight mt-0.5 whitespace-nowrap tabular-nums">
                      ${{ formatMoney(item.resumen.recaudado) }}
                    </p>
                    <p class="text-[10px] text-texto-tenue leading-tight whitespace-nowrap tabular-nums">de ${{ formatMoney(item.resumen.asignado) }}</p>
                  </div>
                  <div v-if="item.resumen.liquidadas" class="rounded-xl bg-slate-50 oscuro:bg-superficie-suave border border-slate-100 oscuro:border-borde-suave px-3 py-2 min-w-0">
                    <p class="text-[10px] font-semibold uppercase tracking-wide text-texto-tenue leading-tight">Utilidad</p>
                    <p class="font-bold text-violet-600 oscuro:text-violet-300 text-sm leading-tight mt-0.5 whitespace-nowrap tabular-nums">
                      ${{ formatMoney(item.resumen.utilidad) }}
                    </p>
                    <p class="text-[10px] text-texto-tenue leading-tight">ya liquidada</p>
                  </div>
                </div>

                <!-- Acciones de la serie -->
                <div class="mt-3 flex items-center gap-1.5 border-t border-indigo-100/70 oscuro:border-indigo-500/30 pt-2">
                  <button
                    v-if="item.tipoActividad === 'rifa'"
                    @click.stop="abrirModalGanadoresGrupo(item)"
                    class="inline-flex items-center gap-1.5 px-2.5 py-2 min-h-[44px] rounded-xl transition-colors text-amber-600 oscuro:text-amber-300 hover:text-amber-700 oscuro:hover:text-amber-300 hover:bg-amber-50 oscuro:hover:bg-amber-500/15 touch-manipulation"
                    title="Ver ganadores"
                  >
                    <TrophyIcon class="w-5 h-5 flex-shrink-0" />
                    <span class="text-sm font-semibold">Ganadores</span>
                  </button>
                  <button
                    @click.stop="exportarGrupoAExcel(item)"
                    class="ml-auto p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl transition-colors text-texto-tenue hover:text-indigo-600 oscuro:hover:text-indigo-300 hover:bg-indigo-50 oscuro:hover:bg-indigo-500/15 touch-manipulation"
                    title="Exportar serie a Excel"
                    aria-label="Exportar serie a Excel"
                  >
                    <ArrowDownTrayIcon class="w-5 h-5" />
                  </button>
                  <button
                    v-if="!soloLectura"
                    @click.stop="confirmarEliminarGrupo(item)"
                    class="p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl transition-colors text-texto-tenue hover:text-rose-600 oscuro:hover:text-rose-300 hover:bg-rose-50 oscuro:hover:bg-rose-500/15 touch-manipulation"
                    title="Eliminar serie completa"
                    aria-label="Eliminar serie completa"
                  >
                    <TrashIcon class="w-5 h-5" />
                  </button>
                </div>
              </div>

              <!-- Actividades de la serie: el título es el período, que es lo que las distingue -->
              <div
                v-show="isGrupoExpandido(item.serieId)"
                class="border-t border-indigo-100 oscuro:border-indigo-500/30 bg-indigo-50/50 oscuro:bg-indigo-500/15 pt-3 pb-4 px-3 sm:px-4 overflow-hidden animate-fade-in-up"
              >
                <!-- Hilo índigo a la izquierda: deja claro que las filas cuelgan de la serie -->
                <div class="space-y-1.5 border-l-2 border-indigo-200 oscuro:border-indigo-500/30 pl-3">
                  <ActividadCard
                    :solo-lectura="soloLectura"
                    v-for="actividad in item.actividades"
                    :key="actividad.id"
                    :data-guia-actividad="actividad.id"
                    :actividad="actividad"
                    :etiqueta-periodo="etiquetaPeriodo(actividad)"
                    compacta
                    @click="actividad.tipo === 'rifa' && actividad.estado === 'liquidada' ? abrirModalGanadorRifa(actividad) : (actividad.estado === 'en_curso' ? verDetalleActividad(actividad) : null)"
                    @eliminar="confirmarEliminarActividad(actividad)"
                    @ver-desglose="abrirModalDesglosePagosRifa(actividad)"
                    @ver-por-pagar="abrirModalPorPagarRifa(actividad)"
                    @cambiar-forma-pago="abrirEditarActividad(actividad)"
                    @ver-miembros="abrirModalMiembrosPagaron(actividad)"
          @registrar-gastos="abrirEditarActividad(actividad)"
                  />
                </div>
              </div>
            </div>
          </template>

          <!-- Actividad suelta (sin serie) -->
          <template v-else-if="item.tipo === 'individual' && item.actividad && item.actividad.id">
            <ActividadCard
              :solo-lectura="soloLectura"
              :key="item.actividad.id"
              :actividad="item.actividad"
              @click="item.actividad.tipo === 'rifa' && item.actividad.estado === 'liquidada' ? abrirModalGanadorRifa(item.actividad) : (item.actividad.estado === 'en_curso' ? verDetalleActividad(item.actividad) : null)"
              @eliminar="confirmarEliminarActividad(item.actividad)"
              @ver-desglose="abrirModalDesglosePagosRifa(item.actividad)"
              @ver-por-pagar="abrirModalPorPagarRifa(item.actividad)"
              @cambiar-forma-pago="abrirEditarActividad(item.actividad)"
              @ver-miembros="abrirModalMiembrosPagaron(item.actividad)"
              @registrar-gastos="abrirEditarActividad(item.actividad)"
            />
          </template>
        </template>
      </div>
    </div>
    </template>
    <!-- FAB: la acción principal sigue a mano cuando la cabecera sale de pantalla -->
    <Transition name="ds-fab">
      <button
        v-if="mostrarFab && !soloLectura"
        type="button"
        class="ds-fab"
        aria-label="Registrar actividad"
        @click="modalNuevaActividad = true"
      >
        <PlusIcon class="w-6 h-6" />
      </button>
    </Transition>

    <!-- Modal: cobrar actividades pendientes de un socio (sin pasar por su cuota) -->
    <ModalWrapper
      :show="!!modalCobroSocio"
      :z-index="50"
      align="bottom"
      :persistent="true"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-lg max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="32rem"
      @close="modalCobroSocio = false"
    >
        <div class="relative w-full flex-shrink-0 bg-[#1B5E37] text-white overflow-hidden">
          <div class="sm:hidden flex min-h-[4.2rem] items-center gap-2 pb-3 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <div class="w-10 h-10 flex-shrink-0 rounded-xl border border-white/25 bg-white/15 flex items-center justify-center">
                <BanknotesIcon class="w-5 h-5 text-white" />
              </div>
              <div class="min-w-0 flex-1">
                <h3 class="text-base font-display font-bold leading-tight">Registrar pago</h3>
                <p class="mt-0.5 truncate text-[0.6875rem] text-white/90">
                  {{ pasoCobro === 'socio' ? 'Elige el socio que va a pagar' : socioCobro?.socio?.nombre }}
                </p>
              </div>
            </div>
            <button type="button" class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 touch-manipulation" aria-label="Cerrar" @click="modalCobroSocio = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
          <div class="hidden sm:flex items-start w-full px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
            <div class="w-11 flex-shrink-0" aria-hidden="true"></div>
            <div class="flex-1 min-w-0 flex flex-col items-center text-center">
              <div class="w-[3.2rem] h-[3.2rem] bg-white/15 rounded-xl flex items-center justify-center border border-white/25">
                <BanknotesIcon class="w-6 h-6 text-white" />
              </div>
              <h3 class="text-lg font-display font-bold mt-3">Registrar pago</h3>
              <p class="text-white/90 text-xs mt-1">
                {{ pasoCobro === 'socio' ? 'Elige el socio que va a pagar' : socioCobro?.socio?.nombre }}
              </p>
            </div>
            <button type="button" class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15" aria-label="Cerrar" @click="modalCobroSocio = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
        </div>

        <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          ref="refScrollCobroSocio"
          class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch] p-4"
          @scroll.passive="onScrollCobroSocio"
        >
          <!-- Paso 1: elegir socio -->
          <template v-if="pasoCobro === 'socio'">
            <div class="ds-search mb-3">
              <MagnifyingGlassIcon class="w-4 h-4" aria-hidden="true" />
              <input
                v-model="busquedaSocioCobro"
                type="text"
                inputmode="search"
                placeholder="Buscar socio"
                class="ds-search__input"
                aria-label="Buscar socio"
                autocomplete="off"
              />
              <button v-if="busquedaSocioCobro" type="button" class="ds-search__clear relative before:absolute before:-inset-2 before:content-['']" aria-label="Limpiar búsqueda" @click="busquedaSocioCobro = ''">
                <XMarkIcon class="w-4 h-4" />
              </button>
            </div>
            <p v-if="sociosCobroFiltrados.length === 0" class="py-8 text-center text-sm text-slate-500 oscuro:text-texto-suave">
              Ningún socio coincide con la búsqueda.
            </p>
            <div v-else class="space-y-2">
              <button
                v-for="sn in sociosCobroFiltrados"
                :key="sn.id"
                type="button"
                class="flex w-full min-h-[56px] items-center gap-3 rounded-xl border border-slate-200 oscuro:border-borde bg-superficie-tarjeta px-3 py-2 text-left transition-colors hover:border-natillera-300 oscuro:hover:border-natillera-500/30 hover:bg-natillera-50/40 oscuro:hover:bg-natillera-500/15 touch-manipulation"
                @click="elegirSocioCobro(sn)"
              >
                <img
                  :src="getAvatarUrl(sn.socio?.nombre || '', sn.socio?.avatar_seed, sn.socio?.avatar_style)"
                  :alt="sn.socio?.nombre || 'Socio'"
                  class="h-10 w-10 flex-shrink-0 rounded-full bg-natillera-50 oscuro:bg-natillera-500/15 object-cover"
                  loading="lazy"
                />
                <p class="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800 oscuro:text-texto">
                  {{ sn.socio?.nombre || 'Socio' }}
                </p>
                <ChevronRightIcon class="w-5 h-5 flex-shrink-0 text-slate-300 oscuro:text-texto-tenue" />
              </button>
            </div>
          </template>

          <!-- Paso 2: sus actividades pendientes -->
          <template v-else>
            <CargaCaja v-if="cargandoPendientesCobro" texto="Buscando lo que debe" />
            <template v-else-if="pendientesSocioCobro.length === 0">
              <div class="rounded-xl border border-dashed border-slate-300 oscuro:border-borde-fuerte bg-slate-50 oscuro:bg-superficie-suave px-4 py-8 text-center">
                <p class="text-sm font-semibold text-slate-700 oscuro:text-texto-medio">Nada por cobrar</p>
                <p class="mt-1 text-xs text-slate-500 oscuro:text-texto-suave">
                  {{ socioCobro?.socio?.nombre }} no debe ninguna actividad de este mes ni de meses anteriores.
                </p>
              </div>
            </template>
            <template v-else>
              <p class="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 oscuro:text-texto-suave">
                Pendientes hasta {{ mesActualTexto }}
              </p>
              <div class="space-y-2">
                <div
                  v-for="p in pendientesSocioCobro"
                  :key="p.id"
                  class="rounded-xl border-2 p-3 transition-colors"
                  :class="estaSeleccionada(p) ? 'border-natillera-400 bg-natillera-50/50 oscuro:bg-natillera-500/15' : 'border-slate-200 oscuro:border-borde bg-superficie-tarjeta'"
                >
                  <button
                    type="button"
                    class="flex w-full items-start gap-3 text-left touch-manipulation"
                    :aria-pressed="estaSeleccionada(p)"
                    @click="alternarPendienteCobro(p)"
                  >
                    <span
                      class="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md border-2 transition-colors"
                      :class="estaSeleccionada(p) ? 'border-natillera-500 bg-natillera-500 text-white' : 'border-slate-300 oscuro:border-borde-fuerte bg-superficie-tarjeta text-transparent'"
                    >
                      <CheckIcon class="h-4 w-4" />
                    </span>
                    <span class="min-w-0 flex-1">
                      <span class="block truncate text-sm font-semibold text-slate-800 oscuro:text-texto">{{ p.actividad?.descripcion }}</span>
                      <span class="block text-xs text-slate-500 oscuro:text-texto-suave">
                        Debe ${{ formatMoney(p.pendiente) }}
                        <template v-if="p.pagado > 0"> · ya abonó ${{ formatMoney(p.pagado) }}</template>
                      </span>
                    </span>
                  </button>
                  <!-- Valor a cobrar: por defecto todo lo pendiente, editable para abonos -->
                  <div v-if="estaSeleccionada(p)" class="mt-2 flex items-center gap-2 pl-9">
                    <div class="flex h-11 flex-1 items-center rounded-xl border-2 border-natillera-200 oscuro:border-natillera-500/30 bg-superficie-tarjeta px-3">
                      <span class="mr-1 text-sm font-medium text-slate-400 oscuro:text-texto-tenue">$</span>
                      <!-- text-base: iOS hace zoom en inputs con font-size < 16px -->
                      <input
                        :value="seleccionCobro[p.id] ? formatNumberWithSeparator(seleccionCobro[p.id]) : ''"
                        @input="fijarValorCobro(p, parseMilesInput($event.target.value))"
                        type="text"
                        inputmode="decimal"
                        class="w-full min-w-0 border-0 bg-transparent p-0 text-base font-semibold text-slate-800 oscuro:text-texto outline-none"
                        :placeholder="formatNumberWithSeparator(p.pendiente)"
                        :aria-label="`Valor a pagar de ${p.actividad?.descripcion}`"
                      />
                    </div>
                    <button
                      type="button"
                      class="min-h-[44px] flex-shrink-0 rounded-xl border border-natillera-300 oscuro:border-natillera-500/30 bg-superficie-tarjeta px-3 text-xs font-semibold text-natillera-700 oscuro:text-natillera-300 touch-manipulation"
                      @click="fijarValorCobro(p, p.pendiente)"
                    >
                      Todo
                    </button>
                  </div>
                </div>
              </div>

              <div class="mt-4 space-y-3 rounded-xl border border-slate-200 oscuro:border-borde bg-slate-50/70 oscuro:bg-superficie-suave/70 p-3">
                <div>
                  <label class="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500 oscuro:text-texto-suave">Forma de pago</label>
                  <div class="flex gap-2">
                    <button
                      type="button"
                      @click="formCobroSocio.formaPago = 'efectivo'"
                      :aria-pressed="formCobroSocio.formaPago === 'efectivo'"
                      :class="[
                        'min-h-[44px] flex-1 rounded-xl border-2 px-3 text-[13px] font-semibold transition-colors touch-manipulation',
                        formCobroSocio.formaPago === 'efectivo' ? 'border-emerald-500 bg-superficie-tarjeta text-emerald-700 oscuro:text-emerald-300' : 'border-slate-200 oscuro:border-borde bg-superficie-tarjeta text-slate-500 oscuro:text-texto-suave'
                      ]"
                    >
                      Efectivo
                    </button>
                    <button
                      type="button"
                      @click="formCobroSocio.formaPago = 'transferencia'"
                      :aria-pressed="formCobroSocio.formaPago === 'transferencia'"
                      :class="[
                        'min-h-[44px] flex-1 rounded-xl border-2 px-3 text-[13px] font-semibold transition-colors touch-manipulation',
                        formCobroSocio.formaPago === 'transferencia' ? 'border-blue-500 bg-superficie-tarjeta text-blue-700 oscuro:text-blue-300' : 'border-slate-200 oscuro:border-borde bg-superficie-tarjeta text-slate-500 oscuro:text-texto-suave'
                      ]"
                    >
                      Transferencia
                    </button>
                  </div>
                </div>
                <div>
                  <label class="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500 oscuro:text-texto-suave">Fecha del pago</label>
                  <DateInput v-model="formCobroSocio.fecha" />
                </div>
              </div>
            </template>
          </template>
        </div>
          <NatiscrollHint :show="hayMasCobroSocio" />
        </div>

        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-4 sm:px-5 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
          <div v-if="pasoCobro === 'actividades' && pendientesSocioCobro.length" class="mb-2 flex items-baseline justify-between">
            <span class="text-xs font-semibold uppercase tracking-wide text-slate-500 oscuro:text-texto-suave">Total a cobrar</span>
            <span class="text-lg font-bold tabular-nums text-natillera-600 oscuro:text-natillera-300">${{ formatMoney(totalCobroSocio) }}</span>
          </div>
          <div class="flex gap-3">
            <button
              type="button"
              class="btn-modal-secondary flex-1"
              @click="pasoCobro === 'socio' ? (modalCobroSocio = false) : volverAElegirSocio()"
            >
              {{ pasoCobro === 'socio' ? 'Cancelar' : 'Atrás' }}
            </button>
            <button
              v-if="pasoCobro === 'actividades'"
              type="button"
              class="btn-modal-primary flex-1 disabled:opacity-50 disabled:cursor-not-allowed"
              :disabled="registrandoCobroSocio || !hayAlgoQueCobrar"
              @click="registrarCobroSocio"
            >
              {{ registrandoCobroSocio ? 'Registrando…' : 'Registrar pago' }}
            </button>
          </div>
        </div>
    </ModalWrapper>

    <!-- Comprobante del pago de actividades -->
    <ModalWrapper
      :show="!!comprobanteActividad"
      :z-index="50"
      align="bottom"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="28rem"
      @close="comprobanteActividad = null"
    >
        <!--
          Sin cabecera de marca: el ticket ya trae la suya (verde, con el tipo de comprobante) y
          dos cabeceras verdes seguidas sobraban. Solo una barra mínima con la confirmación y la X,
          que tiene que seguir a mano (excepción al patrón de la skill de modales, a pedido).
        -->
        <div class="flex flex-shrink-0 items-center gap-2 bg-emerald-50/60 oscuro:bg-emerald-500/15 pl-4 pr-2 pt-[max(0.25rem,env(safe-area-inset-top))]">
          <CheckCircleIcon class="h-5 w-5 flex-shrink-0 text-marca-tinta" aria-hidden="true" />
          <p class="min-w-0 flex-1 truncate text-sm font-bold text-marca-tinta">Pago registrado</p>
          <button
            type="button"
            class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-texto-medio transition hover:bg-superficie-suave active:bg-superficie-hundida [-webkit-tap-highlight-color:transparent] touch-manipulation"
            aria-label="Cerrar"
            @click="comprobanteActividad = null"
          >
            <XMarkIcon class="h-6 w-6" />
          </button>
        </div>

        <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          ref="refScrollComprobante"
          class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch] bg-emerald-50/60 oscuro:bg-emerald-500/15 p-4"
          @scroll.passive="onScrollComprobante"
        >
          <!-- Lo que se captura con toPng: el recibo, sin botones ni cabecera. Siempre en claro
               (data-tema): se comparte por WhatsApp y se imprime -->
          <div ref="comprobanteActividadRef" data-tema="claro" class="overflow-hidden rounded-2xl border border-emerald-200 oscuro:border-emerald-500/30 bg-superficie-tarjeta p-5">
            <!-- Identidad del tipo: pago de actividad -->
            <div class="-mx-5 -mt-5 mb-1 px-5 py-4" style="background: #1B5E37;">
              <TipoComprobante clave="actividad" :detalle="comprobanteActividad?.natilleraNombre || ''" />
            </div>

            <div class="my-4 border-t border-dashed border-slate-200 oscuro:border-borde"></div>

            <div class="space-y-1.5 text-sm">
              <div class="flex justify-between gap-3">
                <span class="text-slate-500 oscuro:text-texto-suave">Socio</span>
                <span class="min-w-0 truncate font-semibold text-slate-800 oscuro:text-texto">{{ comprobanteActividad?.socioNombre }}</span>
              </div>
              <div class="flex justify-between gap-3">
                <span class="text-slate-500 oscuro:text-texto-suave">Fecha</span>
                <span class="font-semibold text-slate-800 oscuro:text-texto">{{ formatDate(comprobanteActividad?.fecha) }}</span>
              </div>
              <div class="flex justify-between gap-3">
                <span class="text-slate-500 oscuro:text-texto-suave">Forma de pago</span>
                <span class="font-semibold text-slate-800 oscuro:text-texto">{{ comprobanteActividad?.formaPago }}</span>
              </div>
              <div class="flex justify-between gap-3">
                <span class="text-slate-500 oscuro:text-texto-suave">Comprobante</span>
                <span class="font-mono font-semibold text-slate-800 oscuro:text-texto">{{ comprobanteActividad?.codigo }}</span>
              </div>
            </div>

            <div class="my-4 border-t border-dashed border-slate-200 oscuro:border-borde"></div>

            <p class="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400 oscuro:text-texto-tenue">Actividades pagadas</p>
            <div class="space-y-2">
              <div v-for="(linea, i) in comprobanteActividad?.lineas || []" :key="i" class="flex items-start justify-between gap-3">
                <span class="min-w-0">
                  <span class="block text-sm text-slate-700 oscuro:text-texto-medio">{{ linea.nombre }}</span>
                  <span class="text-[11px] font-semibold" :class="linea.saldada ? 'text-emerald-600 oscuro:text-emerald-300' : 'text-amber-600 oscuro:text-amber-300'">
                    {{ linea.saldada ? 'Queda al día' : 'Abono parcial' }}
                  </span>
                </span>
                <span class="flex-shrink-0 text-sm font-bold tabular-nums text-slate-800 oscuro:text-texto">${{ formatMoney(linea.valor) }}</span>
              </div>
            </div>

            <div class="mt-4 flex items-baseline justify-between rounded-xl bg-emerald-50 oscuro:bg-emerald-500/15 px-3 py-2.5">
              <span class="text-xs font-semibold uppercase tracking-wide text-emerald-700 oscuro:text-emerald-300">Total pagado</span>
              <span class="text-xl font-bold tabular-nums text-marca-tinta">${{ formatMoney(comprobanteActividad?.total) }}</span>
            </div>

            <p class="mt-3 text-center text-[10px] leading-relaxed text-slate-400 oscuro:text-texto-tenue">
              Pago registrado en Actividades. No corresponde a la cuota del periodo.
            </p>
          </div>
        </div>
          <NatiscrollHint :show="hayMasComprobante" />
        </div>

        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-4 sm:px-5 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
          <div class="flex gap-3">
            <button
              type="button"
              class="btn-descargar flex-1"
              :disabled="generandoImagenComprobante || !imagenComprobante"
              @click="descargarComprobanteActividad"
            >
              <ArrowDownTrayIcon class="w-5 h-5 flex-shrink-0" />
              Descargar
            </button>
            <button
              type="button"
              class="btn-compartir flex-1"
              :disabled="generandoImagenComprobante || !imagenComprobante"
              @click="compartirComprobanteActividad"
            >
              <CargaBoton v-if="generandoImagenComprobante" pequena />
              <ShareIcon v-else class="w-5 h-5 flex-shrink-0" />
              {{ generandoImagenComprobante ? 'Preparando…' : 'Compartir' }}
            </button>
          </div>
        </div>
    </ModalWrapper>
    <!-- Modal Nueva Actividad -->
    <ModalWrapper
      :show="!!modalNuevaActividad"
      :z-index="50"
      align="bottom"
      :persistent="true"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-lg max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="32rem"
      @close="modalNuevaActividad = false"
    >
        <!-- Cabecera marca compacta: móvil = fila; sm+ = icono arriba + textos centrados; X por flex (iOS-safe) -->
        <div class="relative w-full flex-shrink-0 bg-[#1B5E37] text-white overflow-hidden">
          <div class="sm:hidden flex min-h-[4.2rem] items-center gap-2 pb-3 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <div class="w-10 h-10 flex-shrink-0 rounded-xl border border-white/25 bg-white/15 flex items-center justify-center">
                <CalendarIcon class="w-5 h-5 text-white" />
              </div>
              <div class="min-w-0 flex-1">
                <h3 class="text-base font-display font-bold leading-tight">Nueva Actividad</h3>
                <p class="mt-0.5 truncate text-[0.6875rem] text-white/90">Registra una nueva actividad del fondo</p>
              </div>
            </div>
            <button type="button" class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 touch-manipulation" aria-label="Cerrar" @click="modalNuevaActividad = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
          <div class="hidden sm:flex items-start w-full px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
            <div class="w-11 flex-shrink-0" aria-hidden="true"></div>
            <div class="flex-1 min-w-0 flex flex-col items-center text-center">
              <div class="w-[3.2rem] h-[3.2rem] bg-white/15 rounded-xl flex items-center justify-center border border-white/25">
                <CalendarIcon class="w-6 h-6 text-white" />
              </div>
              <h3 class="text-lg font-display font-bold mt-3">Nueva Actividad</h3>
              <p class="text-white/90 text-xs mt-1">Registra una nueva actividad del fondo</p>
            </div>
            <button type="button" class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15" aria-label="Cerrar" @click="modalNuevaActividad = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
        </div>
        <!-- Pasos del asistente: siempre a la vista, para saber cuánto falta -->
        <div class="flex-shrink-0 border-b border-borde bg-superficie-tarjeta px-4 py-3 sm:px-5">
          <ol class="flex items-center gap-2">
            <li
              v-for="(paso, i) in pasosWizard"
              :key="paso.id"
              class="flex min-w-0 flex-1 items-center gap-2"
            >
              <span
                class="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors"
                :class="i < indicePasoWizard
                  ? 'bg-natillera-500 text-white'
                  : i === indicePasoWizard
                    ? 'bg-natillera-500 text-white ring-4 ring-natillera-500/20'
                    : 'bg-slate-100 oscuro:bg-superficie-hundida text-slate-400 oscuro:text-texto-tenue'"
              >
                <CheckIcon v-if="i < indicePasoWizard" class="h-4 w-4" />
                <template v-else>{{ i + 1 }}</template>
              </span>
              <span
                class="min-w-0 truncate text-xs font-semibold"
                :class="i === indicePasoWizard ? 'text-slate-800 oscuro:text-texto' : 'text-slate-400 oscuro:text-texto-tenue'"
              >{{ paso.titulo }}</span>
              <span v-if="i < pasosWizard.length - 1" class="h-px flex-1 bg-slate-200 oscuro:bg-borde" aria-hidden="true"></span>
            </li>
          </ol>
        </div>
        <!-- Cuerpo scrolleable + natiscroll (overlay del hint anclado al viewport del cuerpo) -->
        <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          ref="refScrollNuevaActividad"
          class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch] bg-slate-50/60 oscuro:bg-superficie-suave/60"
          @scroll.passive="onScrollNuevaActividad"
        >
          <form @submit.prevent="handleCrearActividad" class="p-4 sm:p-4 space-y-4">
            <!-- Paso «qué actividad es» del asistente -->
            <div v-show="pasoWizard === 'que'" class="space-y-4">
            <!-- Bloque: Tipo de proceso -->
            <div class="rounded-xl border border-natillera-200/60 oscuro:border-natillera-500/30 bg-superficie-tarjeta/90 p-4 shadow-md shadow-natillera-900/5">
              <label class="text-xs font-semibold text-slate-500 oscuro:text-texto-suave uppercase tracking-wider mb-3 block">Tipo de proceso</label>
              <div class="flex gap-2 rounded-xl bg-slate-100 oscuro:bg-superficie-hundida p-1.5 w-full">
                <button
                  type="button"
                  @click="formActividad.tipoProceso = 'liquidar'; resetearFormularioPorTipo()"
                  :class="[
                    'flex-1 flex items-center justify-center gap-2.5 py-3.5 rounded-lg text-sm font-semibold transition-all min-h-[3rem]',
                    formActividad.tipoProceso === 'liquidar'
                      ? 'bg-superficie-tarjeta text-natillera-600 oscuro:text-natillera-300 shadow-md border-2 border-natillera-200 oscuro:border-natillera-500/30 ring-1 ring-natillera-500/20'
                      : 'text-slate-600 oscuro:text-texto-secundario hover:text-slate-800 oscuro:hover:text-texto hover:bg-slate-50/80 oscuro:hover:bg-superficie-suave/80'
                  ]"
                >
                  <CurrencyDollarIcon class="w-5 h-5 flex-shrink-0" />
                  Liquidar
                </button>
                <button
                  type="button"
                  @click="formActividad.tipoProceso = 'en_curso'; resetearFormularioPorTipo(); fetchNatillera()"
                  :class="[
                    'flex-1 flex items-center justify-center gap-2.5 py-3.5 rounded-lg text-sm font-semibold transition-all min-h-[3rem]',
                    formActividad.tipoProceso === 'en_curso'
                      ? 'bg-superficie-tarjeta text-natillera-600 oscuro:text-natillera-300 shadow-md border-2 border-natillera-200 oscuro:border-natillera-500/30 ring-1 ring-natillera-500/20'
                      : 'text-slate-600 oscuro:text-texto-secundario hover:text-slate-800 oscuro:hover:text-texto hover:bg-slate-50/80 oscuro:hover:bg-superficie-suave/80'
                  ]"
                >
                  <ArrowPathIcon class="w-5 h-5 flex-shrink-0" />
                  En curso
                </button>
              </div>
              <div v-if="formActividad.tipoProceso" class="mt-3 p-3 rounded-lg bg-natillera-50/80 oscuro:bg-natillera-500/15 border border-natillera-200/80 oscuro:border-natillera-500/30">
                <p class="text-xs text-natillera-800 oscuro:text-natillera-300 leading-relaxed flex items-start gap-2">
                  <InformationCircleIcon class="w-4 h-4 flex-shrink-0 mt-0.5 text-natillera-600 oscuro:text-natillera-300" />
                  <span v-if="formActividad.tipoProceso === 'liquidar'">Ingresa valores finales: ingresos, gastos y utilidad.</span>
                  <span v-else>Asigna valores iniciales y haz seguimiento de pagos pendientes.</span>
                </p>
              </div>
            </div>
            <!-- Bloque: Actividad + Modo rifa (el modo solo existe para rifas en curso) -->
            <div class="rounded-xl border border-natillera-200/60 oscuro:border-natillera-500/30 bg-superficie-tarjeta/90 p-4 shadow-md shadow-natillera-900/5 relative" :class="{ 'z-[60]': dropdownTipoActividad }">
              <div class="grid gap-4" :class="muestraModoRifa ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'">
                <!-- Columna: Tipo de actividad (dropdown personalizado con ítems estilizados) -->
                <div class="flex flex-col sm:min-h-[7.5rem]" :class="{ 'sm:min-h-0': !muestraModoRifa }">
                  <label class="text-xs font-semibold text-slate-500 oscuro:text-texto-suave uppercase tracking-wider mb-2 block">Tipo de actividad</label>
                  <div class="relative flex-1" ref="dropdownTipoActividadRef">
                    <button
                      type="button"
                      @click.stop="dropdownTipoActividad = !dropdownTipoActividad"
                      class="w-full flex items-center gap-3 pl-4 pr-12 py-3 rounded-xl border-2 min-h-[3rem] sm:min-h-[3.25rem] transition-all text-left"
                      :class="[
                        dropdownTipoActividad ? 'border-natillera-400 ring-2 ring-natillera-500/20' : 'hover:border-slate-300 oscuro:hover:border-borde-fuerte',
                        formActividad.tipo === 'rifa' && 'border-l-4 border-l-natillera-500 bg-natillera-50/50 oscuro:bg-natillera-500/15',
                        formActividad.tipo === 'bingo' && 'border-l-4 border-l-amber-500 bg-amber-50/50 oscuro:bg-amber-500/15',
                        formActividad.tipo === 'venta' && 'border-l-4 border-l-blue-500 bg-blue-50/50 oscuro:bg-blue-500/15',
                        formActividad.tipo === 'evento' && 'border-l-4 border-l-purple-500 bg-purple-50/50 oscuro:bg-purple-500/15',
                        formActividad.tipo === 'otro' && 'border-l-4 border-l-slate-400 bg-slate-50/80 oscuro:bg-superficie-suave/80',
                        !['rifa','bingo','venta','evento','otro'].includes(formActividad.tipo) && 'border-slate-200 oscuro:border-borde bg-slate-50/80 oscuro:bg-superficie-suave/80'
                      ]"
                    >
                      <div class="flex-shrink-0 w-9 h-9 rounded-lg flex items-center justify-center text-white shadow-sm"
                        :class="{
                          'bg-natillera-500': formActividad.tipo === 'rifa',
                          'bg-amber-500': formActividad.tipo === 'bingo',
                          'bg-blue-500': formActividad.tipo === 'venta',
                          'bg-purple-500': formActividad.tipo === 'evento',
                          'bg-slate-500': /* tema-fijo: fondo sólido con icono blanco */ formActividad.tipo === 'otro'
                        }">
                        <TicketIcon v-if="formActividad.tipo === 'rifa'" class="w-5 h-5" />
                        <SparklesIcon v-else-if="formActividad.tipo === 'bingo'" class="w-5 h-5" />
                        <ShoppingBagIcon v-else-if="formActividad.tipo === 'venta'" class="w-5 h-5" />
                        <CalendarIcon v-else-if="formActividad.tipo === 'evento'" class="w-5 h-5" />
                        <ClipboardDocumentListIcon v-else class="w-5 h-5" />
                      </div>
                      <span class="flex-1 font-semibold text-slate-800 oscuro:text-texto">{{ opcionesTipoActividad.find(o => o.value === formActividad.tipo)?.label || 'Seleccionar' }}</span>
                      <ChevronDownIcon class="absolute right-3 w-5 h-5 text-slate-500 oscuro:text-texto-suave transition-transform" :class="{ 'rotate-180': dropdownTipoActividad }" />
                    </button>
                    <!-- Lista desplegable: Teleport para que quede por encima de todo el modal -->
                    <Teleport to="body">
                      <Transition
                        enter-active-class="transition duration-150 ease-out"
                        enter-from-class="opacity-0 scale-95"
                        enter-to-class="opacity-100 scale-100"
                        leave-active-class="transition duration-100 ease-in"
                        leave-from-class="opacity-100 scale-100"
                        leave-to-class="opacity-0 scale-95"
                      >
                        <div
                          v-if="dropdownTipoActividad && dropdownTipoActividadRef"
                          ref="dropdownTipoActividadPanelRef"
                          data-dropdown-tipo-actividad-panel
                          class="fixed py-2 rounded-xl bg-superficie-tarjeta border-2 border-natillera-200/80 oscuro:border-natillera-500/30 shadow-xl shadow-natillera-900/20 max-h-[16rem] overflow-y-auto overflow-x-hidden min-w-[12rem] z-[9999]"
                          :style="dropdownTipoActividadStyle"
                        >
                          <button
                            v-for="opcion in opcionesTipoActividad"
                            :key="opcion.value"
                            type="button"
                            @click="formActividad.tipo = opcion.value; dropdownTipoActividad = false"
                            class="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 oscuro:hover:bg-superficie-suave first:pt-3 last:pb-3"
                            :class="formActividad.tipo === opcion.value ? 'bg-natillera-50/80 oscuro:bg-natillera-500/15' : ''"
                          >
                            <div class="flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-sm"
                              :class="opcion.bgIcon">
                              <component :is="opcion.icon" class="w-5 h-5" />
                            </div>
                            <div class="flex-1 min-w-0">
                              <p class="font-semibold text-slate-800 oscuro:text-texto" :class="opcion.textColor">{{ opcion.label }}</p>
                              <p class="text-xs text-slate-500 oscuro:text-texto-suave mt-0.5">{{ opcion.desc }}</p>
                            </div>
                            <div v-if="formActividad.tipo === opcion.value" class="flex-shrink-0 w-5 h-5 rounded-full bg-natillera-500 flex items-center justify-center">
                              <svg class="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" /></svg>
                            </div>
                          </button>
                        </div>
                      </Transition>
                    </Teleport>
                  </div>
                </div>
                <!-- Columna: Modo rifa. Solo para rifas en curso: en bingo, venta o evento no
                     hay números que repartir y antes ocupaba media fila con un aviso vacío. -->
                <div v-if="muestraModoRifa" class="flex flex-col sm:min-h-[7.5rem]">
                  <label class="text-xs font-semibold text-slate-500 oscuro:text-texto-suave uppercase tracking-wider mb-2 block">Modo rifa</label>
                    <!-- «Manual» y «Auto» decían poco: lo que cambia es QUIÉN reparte los
                         números, así que el nombre visible lo dice y el pie lo concreta. -->
                    <div class="flex-1 flex flex-col gap-2">
                      <div class="flex rounded-xl bg-slate-100 oscuro:bg-superficie-hundida p-1 w-full min-h-[2.75rem]">
                        <button
                          type="button"
                          @click="formActividad.tipoRifa = 'manual'"
                          :aria-pressed="formActividad.tipoRifa === 'manual'"
                          :class="[
                            'flex-1 px-2 py-2 rounded-lg text-sm font-semibold leading-tight transition-all',
                            formActividad.tipoRifa === 'manual'
                              ? 'bg-superficie-tarjeta text-natillera-600 oscuro:text-natillera-300 shadow-sm border border-slate-200/80 oscuro:border-borde/80'
                              : 'text-slate-500 oscuro:text-texto-suave hover:text-slate-700 oscuro:hover:text-texto-medio'
                          ]"
                        >
                          Los vendes tú
                        </button>
                        <button
                          type="button"
                          @click="formActividad.tipoRifa = 'aleatoria'"
                          :aria-pressed="formActividad.tipoRifa === 'aleatoria'"
                          :class="[
                            'flex-1 px-2 py-2 rounded-lg text-sm font-semibold leading-tight transition-all',
                            formActividad.tipoRifa === 'aleatoria'
                              ? 'bg-superficie-tarjeta text-natillera-600 oscuro:text-natillera-300 shadow-sm border border-slate-200/80 oscuro:border-borde/80'
                              : 'text-slate-500 oscuro:text-texto-suave hover:text-slate-700 oscuro:hover:text-texto-medio'
                          ]"
                        >
                          Los reparte la app
                        </button>
                      </div>
                      <p v-if="formActividad.tipoRifa === 'manual'" class="text-xs text-slate-500 oscuro:text-texto-suave leading-snug">
                        Los 100 números quedan libres. Vas anotando quién compra cada uno, a quién se lo vendió y por cuánto.
                      </p>
                      <p v-else-if="formActividad.tipoRifa === 'aleatoria'" class="text-xs text-slate-500 oscuro:text-texto-suave leading-snug">
                        Al guardar, cada socio recibe sus números al azar y ya queda con su cobro pendiente.
                      </p>
                      <p v-else class="text-xs text-slate-400 oscuro:text-texto-tenue leading-snug">Elige quién reparte los números de la rifa.</p>
                    </div>
                </div>
              </div>
            </div>
            <!-- Bloque: Descripción + Repetir -->
            <div class="rounded-xl border border-natillera-200/60 oscuro:border-natillera-500/30 bg-superficie-tarjeta/90 p-4 shadow-md shadow-natillera-900/5">
              <label class="text-xs font-semibold text-slate-500 oscuro:text-texto-suave uppercase tracking-wider mb-2 block">Descripción <span class="text-red-500">*</span></label>
              <textarea
               
                v-model="formActividad.descripcion"
                rows="2"
                class="w-full px-3 py-2.5 rounded-xl border border-slate-200 oscuro:border-borde bg-slate-50/50 oscuro:bg-superficie-suave/50 text-sm text-slate-800 oscuro:text-texto placeholder:text-slate-400 oscuro:placeholder:text-texto-tenue focus:outline-none focus:ring-2 focus:ring-natillera-500/30 focus:border-natillera-400 focus:bg-superficie-tarjeta resize-none transition-colors"
                placeholder="Ej: Rifa de Navidad 2025"
                required
              />
              <label v-if="formActividad.tipoProceso === 'en_curso'" class="mt-3 flex items-center justify-between gap-3 py-3 px-4 rounded-xl border cursor-pointer transition-all min-h-[3.25rem] select-none active:scale-[0.99]"
                :class="formActividad.esMultiplesMeses ? 'bg-natillera-50 oscuro:bg-natillera-500/15 border-natillera-300 oscuro:border-natillera-500/30 shadow-sm' : 'bg-slate-50/90 oscuro:bg-superficie-suave/90 border-natillera-200/60 oscuro:border-natillera-500/30 hover:border-natillera-300 oscuro:hover:border-natillera-500/30 hover:bg-natillera-50/50 oscuro:hover:bg-natillera-500/15 hover:shadow-sm'">
                <div class="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    class="flex-shrink-0 w-9 h-9 rounded-lg flex items-center justify-center transition-all border-2 cursor-pointer ring-2 ring-transparent hover:ring-natillera-500/30 focus-within:ring-natillera-500/50 focus-within:ring-offset-2"
                    :class="formActividad.esMultiplesMeses
                      ? 'bg-natillera-500 border-natillera-500 text-white shadow-sm'
                      : 'bg-superficie-tarjeta border-slate-300 oscuro:border-borde-fuerte text-transparent hover:border-natillera-400 hover:bg-natillera-50/50 oscuro:hover:bg-natillera-500/15'"
                  >
                    <input type="checkbox" v-model="formActividad.esMultiplesMeses" class="sr-only" />
                    <svg class="w-5 h-5 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>
                  </div>
                  <div class="min-w-0">
                    <span class="text-sm font-semibold text-slate-800 oscuro:text-texto">Repetir actividad</span>
                    <p class="text-xs text-slate-500 oscuro:text-texto-suave mt-0.5">Aplicar a varios meses</p>
                  </div>
                </div>
                <ArrowPathIcon class="w-5 h-5 text-slate-400 oscuro:text-texto-tenue flex-shrink-0 pointer-events-none" />
              </label>
            </div>
            </div>
            <!-- Paso «cuándo se paga» del asistente -->
            <div v-show="pasoWizard === 'cuando'" class="space-y-4">
            <!-- Período / Mes (solo en curso) - arriba -->
            <template v-if="formActividad.tipoProceso === 'en_curso'">
              <template v-if="!formActividad.esMultiplesMeses">
                <div class="rounded-xl border border-natillera-200/60 oscuro:border-natillera-500/30 bg-superficie-tarjeta/90 p-4 shadow-md shadow-natillera-900/5">
                  <label class="text-xs font-semibold text-slate-500 oscuro:text-texto-suave uppercase tracking-wider mb-3 block">Período y fecha</label>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div class="flex flex-col">
                      <label class="text-xs text-slate-500 oscuro:text-texto-suave mb-2 block">Período *</label>
                      <!-- Con appearance-none iOS no dibuja flecha: va un chevron propio. text-base (16px) evita el zoom al enfocar -->
                      <div class="relative">
                        <select 
                          v-model="periodoSeleccionadoValue" 
                          class="w-full h-11 pl-3 pr-10 py-2.5 rounded-xl border-2 border-slate-200 oscuro:border-borde bg-slate-50/50 oscuro:bg-superficie-suave/50 text-base font-medium text-slate-800 oscuro:text-texto focus:outline-none focus:ring-2 focus:ring-natillera-500/30 focus:border-natillera-400 focus:bg-superficie-tarjeta appearance-none cursor-pointer"
                        >
                          <option :value="null">Seleccione período</option>
                          <option v-for="opcion in opcionesPeriodo" :key="opcion.value" :value="opcion.value">{{ opcion.label }}</option>
                        </select>
                        <ChevronDownIcon class="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500 oscuro:text-texto-suave" aria-hidden="true" />
                      </div>
                      <p v-if="opcionesPeriodo.length === 0" class="text-xs text-slate-500 oscuro:text-texto-suave mt-1.5">No hay períodos disponibles</p>
                    </div>
                    <div class="flex flex-col">
                      <label class="text-xs text-slate-500 oscuro:text-texto-suave mb-2 block">Fecha límite *</label>
                      <DateInput 
                        v-model="formActividad.fechaLimitePago"
                        placeholder="Se calcula automático"
                        required
                        :disabled="false"
                        input-class="!h-11 !pl-10 !py-2.5 text-sm rounded-xl border-2 border-slate-200 oscuro:border-borde bg-slate-50/50 oscuro:bg-superficie-suave/50 focus:bg-superficie-tarjeta focus:border-natillera-400"
                      />
                    </div>
                  </div>
                  <!-- Quincena de pago -->
                  <div v-if="natillera && natillera.periodicidad === 'quincenal'" class="mt-4">
                    <p class="text-xs text-slate-500 oscuro:text-texto-suave mb-2">Quincena de pago *</p>
                    <div class="grid grid-cols-2 gap-2 sm:gap-2">
                      <button
                        type="button"
                        @click="formActividad.quincenaPago = 1; calcularFechaLimitePago()"
                        :class="[
                          'relative p-3 rounded-xl border text-left transition-all',
                          formActividad.quincenaPago === 1
                            ? 'border-natillera-400 bg-natillera-50 oscuro:bg-natillera-500/15 shadow-sm'
                            : 'border-slate-200 oscuro:border-borde bg-slate-50/50 oscuro:bg-superficie-suave/50 hover:border-slate-300 oscuro:hover:border-borde-fuerte hover:bg-slate-50 oscuro:hover:bg-superficie-suave'
                        ]"
                      >
                        <div class="flex items-center gap-2">
                          <div :class="['w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 text-sm font-bold', formActividad.quincenaPago === 1 ? 'bg-natillera-500 text-white' : 'bg-slate-200 oscuro:bg-borde text-slate-500 oscuro:text-texto-suave']">1</div>
                          <div>
                            <p class="font-semibold text-sm text-slate-800 oscuro:text-texto">1ra Quincena</p>
                            <p class="text-xs text-slate-500 oscuro:text-texto-suave">Día 15</p>
                          </div>
                        </div>
                        <div v-if="formActividad.quincenaPago === 1" class="absolute top-2 right-2 w-4 h-4 rounded-full bg-natillera-500 flex items-center justify-center">
                          <svg class="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" /></svg>
                        </div>
                      </button>
                      <button
                        type="button"
                        @click="formActividad.quincenaPago = 2; calcularFechaLimitePago()"
                        :class="[
                          'relative p-3 rounded-xl border text-left transition-all',
                          formActividad.quincenaPago === 2
                            ? 'border-natillera-400 bg-natillera-50 oscuro:bg-natillera-500/15 shadow-sm'
                            : 'border-slate-200 oscuro:border-borde bg-slate-50/50 oscuro:bg-superficie-suave/50 hover:border-slate-300 oscuro:hover:border-borde-fuerte hover:bg-slate-50 oscuro:hover:bg-superficie-suave'
                        ]"
                      >
                        <div class="flex items-center gap-2">
                          <div :class="['w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 text-sm font-bold', formActividad.quincenaPago === 2 ? 'bg-natillera-500 text-white' : 'bg-slate-200 oscuro:bg-borde text-slate-500 oscuro:text-texto-suave']">2</div>
                          <div>
                            <p class="font-semibold text-sm text-slate-800 oscuro:text-texto">2da Quincena</p>
                            <p class="text-xs text-slate-500 oscuro:text-texto-suave">Fin de mes</p>
                          </div>
                        </div>
                        <div v-if="formActividad.quincenaPago === 2" class="absolute top-2 right-2 w-4 h-4 rounded-full bg-natillera-500 flex items-center justify-center">
                          <svg class="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" /></svg>
                        </div>
                      </button>
                    </div>
                  </div>
                </div>
              </template>
              <!-- Panel para múltiples meses -->
              <template v-else>
                <div class="rounded-xl border border-natillera-200/60 oscuro:border-natillera-500/30 bg-superficie-tarjeta/90 p-4 shadow-md shadow-natillera-900/5 space-y-4">
                  <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <label class="text-xs font-semibold text-slate-500 oscuro:text-texto-suave uppercase tracking-wider">Selecciona los meses *</label>
                    <!-- Par excluyente: el verde marca cuál está aplicado. Con una selección
                         parcial no se enciende ninguno, que es lo que de verdad pasa. -->
                    <div v-if="mesesDelPeriodo.length > 0" class="flex gap-1 flex-shrink-0 rounded-lg bg-slate-100 oscuro:bg-superficie-hundida p-1" role="group" aria-label="Seleccionar meses">
                      <button
                        type="button"
                        @click="marcarTodosMeses"
                        :aria-pressed="todosLosMesesMarcados"
                        :class="[
                          'px-3 py-1.5 text-xs font-semibold rounded-md transition-colors touch-manipulation',
                          todosLosMesesMarcados
                            ? 'bg-natillera-500 text-white shadow-sm'
                            : 'text-slate-600 oscuro:text-texto-secundario hover:bg-superficie-tarjeta/70'
                        ]"
                      >
                        Todos
                      </button>
                      <button
                        type="button"
                        @click="desmarcarTodosMeses"
                        :aria-pressed="ningunMesMarcado"
                        :class="[
                          'px-3 py-1.5 text-xs font-semibold rounded-md transition-colors touch-manipulation',
                          ningunMesMarcado
                            ? 'bg-natillera-500 text-white shadow-sm'
                            : 'text-slate-600 oscuro:text-texto-secundario hover:bg-superficie-tarjeta/70'
                        ]"
                      >
                        Ninguno
                      </button>
                    </div>
                  </div>
                  <div v-if="mesesDelPeriodo.length === 0" class="text-sm text-slate-500 oscuro:text-texto-suave p-4 bg-slate-50 oscuro:bg-superficie-suave rounded-xl border border-slate-100 oscuro:border-borde-suave">
                    No hay meses disponibles en el período de la natillera
                  </div>
                  <div v-else class="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto p-1">
                    <button
                      v-for="mesPeriodo in mesesDelPeriodo"
                      :key="`${mesPeriodo.mes}-${mesPeriodo.anio}`"
                      type="button"
                      @click="toggleMesSeleccionado(mesPeriodo.mes, mesPeriodo.anio)"
                      class="flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition-all text-left w-full"
                      :class="estaMesSeleccionado(mesPeriodo.mes, mesPeriodo.anio) ? 'border-natillera-400 bg-natillera-50 oscuro:bg-natillera-500/15' : 'border-slate-200 oscuro:border-borde bg-slate-50/50 oscuro:bg-superficie-suave/50 hover:border-slate-300 oscuro:hover:border-borde-fuerte hover:bg-slate-50 oscuro:hover:bg-superficie-suave'"
                    >
                      <div class="flex-shrink-0 w-4 h-4 rounded border-2 flex items-center justify-center transition-colors"
                        :class="estaMesSeleccionado(mesPeriodo.mes, mesPeriodo.anio) ? 'border-natillera-500 bg-natillera-500' : 'border-slate-300 oscuro:border-borde-fuerte bg-superficie-tarjeta'">
                        <svg v-if="estaMesSeleccionado(mesPeriodo.mes, mesPeriodo.anio)" class="w-2.5 h-2.5 text-white" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>
                      </div>
                      <div class="flex-1 min-w-0">
                        <p class="font-semibold text-xs text-slate-800 oscuro:text-texto">{{ meses.find(m => m.value === mesPeriodo.mes)?.label || `Mes ${mesPeriodo.mes}` }}</p>
                        <p class="text-xs text-slate-500 oscuro:text-texto-suave">{{ mesPeriodo.anio }}</p>
                      </div>
                    </button>
                  </div>
                  <p class="text-xs text-slate-500 oscuro:text-texto-suave">Seleccionados: {{ formActividad.mesesSeleccionados.length }} mes(es)</p>
                  <div v-if="natillera && natillera.periodicidad === 'quincenal'">
                    <p class="text-xs text-slate-500 oscuro:text-texto-suave mb-2">Quincena de pago *</p>
                    <div class="grid grid-cols-2 gap-2">
                      <button type="button" @click="formActividad.quincenaPago = 1; actualizarQuincenaMeses()"
                        :class="['p-2.5 rounded-xl border text-left transition-all', formActividad.quincenaPago === 1 ? 'border-natillera-400 bg-natillera-50 oscuro:bg-natillera-500/15' : 'border-slate-200 oscuro:border-borde bg-slate-50/50 oscuro:bg-superficie-suave/50 hover:border-slate-300 oscuro:hover:border-borde-fuerte']">
                        <div class="flex items-center gap-2">
                          <div :class="['w-7 h-7 rounded-lg flex items-center justify-center text-sm font-bold', formActividad.quincenaPago === 1 ? 'bg-natillera-500 text-white' : 'bg-slate-200 oscuro:bg-borde text-slate-500 oscuro:text-texto-suave']">1</div>
                          <div><p class="font-semibold text-xs text-slate-800 oscuro:text-texto">1ra</p><p class="text-xs text-slate-500 oscuro:text-texto-suave">Día 15</p></div>
                        </div>
                      </button>
                      <button type="button" @click="formActividad.quincenaPago = 2; actualizarQuincenaMeses()"
                        :class="['p-2.5 rounded-xl border text-left transition-all', formActividad.quincenaPago === 2 ? 'border-natillera-400 bg-natillera-50 oscuro:bg-natillera-500/15' : 'border-slate-200 oscuro:border-borde bg-slate-50/50 oscuro:bg-superficie-suave/50 hover:border-slate-300 oscuro:hover:border-borde-fuerte']">
                        <div class="flex items-center gap-2">
                          <div :class="['w-7 h-7 rounded-lg flex items-center justify-center text-sm font-bold', formActividad.quincenaPago === 2 ? 'bg-natillera-500 text-white' : 'bg-slate-200 oscuro:bg-borde text-slate-500 oscuro:text-texto-suave']">2</div>
                          <div><p class="font-semibold text-xs text-slate-800 oscuro:text-texto">2da</p><p class="text-xs text-slate-500 oscuro:text-texto-suave">Fin de mes</p></div>
                        </div>
                      </button>
                    </div>
                  </div>
                </div>
              </template>
            </template>
            <!-- Fecha de juego de la rifa (solo rifas en curso) -->
            <div v-if="formActividad.tipo === 'rifa' && formActividad.tipoProceso === 'en_curso'" class="rounded-xl border border-natillera-200/60 oscuro:border-natillera-500/30 bg-superficie-tarjeta/90 p-4 shadow-md shadow-natillera-900/5">
              <label class="text-xs font-semibold text-slate-500 oscuro:text-texto-suave uppercase tracking-wider mb-3 block">Fecha de juego de la rifa *</label>
              <p class="text-xs text-slate-500 oscuro:text-texto-suave mb-3">Indica cuándo se jugará el sorteo. Si necesitas una fecha concreta, elige "Fecha específica" y asigna la fecha por mes.</p>
              <div class="space-y-3">
                <div class="grid grid-cols-2 gap-2">
                  <button
                    v-for="opcion in opcionesCuandoJuegoRifa"
                    :key="opcion.value"
                    type="button"
                    @click="formActividad.cuandoJuegoRifa = opcion.value"
                    :class="[
                      'p-3 rounded-xl border text-left transition-all',
                      formActividad.cuandoJuegoRifa === opcion.value
                        ? 'border-natillera-400 bg-natillera-50 oscuro:bg-natillera-500/15 shadow-sm'
                        : 'border-slate-200 oscuro:border-borde bg-slate-50/50 oscuro:bg-superficie-suave/50 hover:border-slate-300 oscuro:hover:border-borde-fuerte hover:bg-slate-50 oscuro:hover:bg-superficie-suave'
                    ]"
                  >
                    <p class="font-semibold text-sm text-slate-800 oscuro:text-texto">{{ opcion.label }}</p>
                  </button>
                </div>
                <!-- Fecha específica: un solo mes -->
                <div v-if="formActividad.cuandoJuegoRifa === 'fecha_especifica' && !formActividad.esMultiplesMeses" class="mt-3">
                  <label class="text-xs text-slate-500 oscuro:text-texto-suave mb-2 block">Fecha de juego</label>
                  <DateInput
                    v-model="formActividad.fechaJuegoRifa"
                    placeholder="Seleccione fecha"
                    :disabled="false"
                    input-class="!h-11 !pl-10 !py-2.5 text-sm rounded-xl border-2 border-slate-200 oscuro:border-borde bg-slate-50/50 oscuro:bg-superficie-suave/50 focus:bg-superficie-tarjeta focus:border-natillera-400"
                  />
                </div>
                <!-- Fecha específica: varios meses → lista por mes -->
                <div v-if="formActividad.cuandoJuegoRifa === 'fecha_especifica' && formActividad.esMultiplesMeses && formActividad.mesesSeleccionados.length > 0" class="mt-3 space-y-3">
                  <p class="text-xs text-slate-500 oscuro:text-texto-suave">Asigna la fecha de juego para cada mes:</p>
                  <div class="space-y-2 max-h-48 overflow-y-auto p-1">
                    <div v-for="mesInfo in formActividad.mesesSeleccionados" :key="`${mesInfo.mes}-${mesInfo.anio}`" class="flex flex-col sm:flex-row sm:items-center gap-2 p-2.5 rounded-xl border border-slate-200 oscuro:border-borde bg-slate-50/30 oscuro:bg-superficie-suave/30">
                      <span class="font-semibold text-sm text-slate-800 oscuro:text-texto sm:w-28 flex-shrink-0">{{ meses.find(m => m.value === mesInfo.mes)?.label || `Mes ${mesInfo.mes}` }} {{ mesInfo.anio }}</span>
                      <DateInput
                        :model-value="formActividad.fechasJuegoPorMes[`${mesInfo.mes}-${mesInfo.anio}`] || ''"
                        @update:model-value="formActividad.fechasJuegoPorMes[`${mesInfo.mes}-${mesInfo.anio}`] = $event"
                        placeholder="Fecha de juego"
                        :disabled="false"
                        input-class="!h-10 !pl-10 !py-2 text-sm rounded-lg border-2 border-slate-200 oscuro:border-borde bg-superficie-tarjeta focus:border-natillera-400 flex-1"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
            </div>
            <!-- Paso «cifras» del asistente -->
            <div v-show="pasoWizard === 'valores'" class="space-y-4">
            <!-- Números por socio: solo si reparte la app. Vendiéndolos tú, cada socio se
                 queda con los que compre, así que el campo no tiene sentido. -->
            <div v-if="formActividad.tipo === 'rifa' && formActividad.tipoProceso === 'en_curso' && formActividad.tipoRifa === 'aleatoria'" class="rounded-xl border border-natillera-200/60 oscuro:border-natillera-500/30 bg-superficie-tarjeta/90 p-4 shadow-md shadow-natillera-900/5">
              <label class="text-xs font-semibold text-slate-500 oscuro:text-texto-suave uppercase tracking-wider mb-2 block">Números por socio <span class="text-red-500">*</span></label>
              <input 
                v-model.number="formActividad.cantidadNumerosPorSocio"
                type="number"
                inputmode="numeric"
                class="w-full sm:max-w-[140px] h-11 px-3 py-2.5 rounded-xl border-2 border-slate-200 oscuro:border-borde bg-slate-50/50 oscuro:bg-superficie-suave/50 text-sm font-medium text-slate-800 oscuro:text-texto focus:outline-none focus:ring-2 focus:ring-natillera-500/30 focus:border-natillera-400 transition-colors"
                placeholder="Ej: 5"
                min="1"
                step="1"
                required
              />
              <p class="text-xs text-slate-500 oscuro:text-texto-suave mt-1.5">
                Entre todos no pueden pasar de 100. Ahora mismo: {{ socios.length }} × {{ formActividad.cantidadNumerosPorSocio || 0 }} =
                <span :class="totalNumerosRifaAuto > 100 ? 'font-bold text-rose-600 oscuro:text-rose-300' : 'font-semibold text-natillera-600 oscuro:text-natillera-300'">{{ totalNumerosRifaAuto }}</span>.
              </p>
            </div>
            <!-- Bloque: Liquidar -->
            <template v-if="formActividad.tipoProceso === 'liquidar'">
              <div class="rounded-xl border border-natillera-200/60 oscuro:border-natillera-500/30 bg-superficie-tarjeta/90 p-4 shadow-md shadow-natillera-900/5">
                <label class="text-xs font-semibold text-slate-500 oscuro:text-texto-suave uppercase tracking-wider mb-3 block">Valores de la actividad</label>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div class="flex flex-col">
                    <label class="text-xs text-slate-500 oscuro:text-texto-suave mb-2 block">Ingresos *</label>
                    <div class="relative flex-1">
                      <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 oscuro:text-texto-tenue font-medium text-sm">$</span>
                      <input 
                        :value="formatMilesInput(formActividad.ingresos)"
                        type="text"
                        inputmode="decimal"
                        class="w-full h-11 pl-8 pr-3 py-2.5 rounded-xl border-2 border-slate-200 oscuro:border-borde bg-slate-50/50 oscuro:bg-superficie-suave/50 text-sm font-semibold text-slate-800 oscuro:text-texto focus:outline-none focus:ring-2 focus:ring-natillera-500/30 focus:border-natillera-400 focus:bg-superficie-tarjeta"
                        placeholder="150.000"
                        @input="formActividad.ingresos = parseMilesInput($event.target.value)"
                      />
                    </div>
                  </div>
                  <div class="flex flex-col">
                    <label class="text-xs text-slate-500 oscuro:text-texto-suave mb-2 block">Gastos</label>
                    <div class="relative flex-1">
                      <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 oscuro:text-texto-tenue font-medium text-sm">$</span>
                      <input 
                        :value="formatMilesInput(formActividad.gastos)"
                        type="text"
                        inputmode="decimal"
                        class="w-full h-11 pl-8 pr-3 py-2.5 rounded-xl border-2 border-slate-200 oscuro:border-borde bg-slate-50/50 oscuro:bg-superficie-suave/50 text-sm font-semibold text-slate-800 oscuro:text-texto focus:outline-none focus:ring-2 focus:ring-natillera-500/30 focus:border-natillera-400 focus:bg-superficie-tarjeta"
                        placeholder="20.000"
                        @input="formActividad.gastos = parseMilesInput($event.target.value)"
                      />
                    </div>
                  </div>
                </div>
                <div class="mt-3 p-3 rounded-xl bg-natillera-50/80 oscuro:bg-natillera-500/15 border border-natillera-200/80 oscuro:border-natillera-500/30">
                  <p class="text-xs text-natillera-800 oscuro:text-natillera-300">Utilidad estimada: <span class="font-bold text-natillera-600 oscuro:text-natillera-300">${{ formatMoney((formActividad.ingresos || 0) - (formActividad.gastos || 0)) }}</span></p>
                </div>
              </div>
            </template>
            <!-- Formulario para Actividad en curso -->
            <template v-else>
              <!-- Bloque: Asignación y valores -->
              <div class="rounded-xl border border-natillera-200/60 oscuro:border-natillera-500/30 bg-superficie-tarjeta/90 p-4 shadow-md shadow-natillera-900/5">
                <label class="text-xs font-semibold text-slate-500 oscuro:text-texto-suave uppercase tracking-wider mb-3 block">Asignación de valores</label>
                <div class="flex rounded-xl bg-slate-100 oscuro:bg-superficie-hundida p-1 mb-4 w-full">
                  <button type="button" @click="formActividad.tipoValores = 'iguales'; aplicarValorIgual()"
                    :class="['flex-1 min-h-[2.75rem] px-4 py-2.5 rounded-lg text-sm font-medium transition-all', formActividad.tipoValores === 'iguales' ? 'bg-superficie-tarjeta text-natillera-600 oscuro:text-natillera-300 shadow-sm border border-slate-200/80 oscuro:border-borde/80' : 'text-slate-600 oscuro:text-texto-secundario hover:text-slate-800 oscuro:hover:text-texto']">
                    Iguales
                  </button>
                  <button type="button" @click="formActividad.tipoValores = 'diferentes'; limpiarValorIgual(); fetchSocios()"
                    :class="['flex-1 min-h-[2.75rem] px-4 py-2.5 rounded-lg text-sm font-medium transition-all', formActividad.tipoValores === 'diferentes' ? 'bg-superficie-tarjeta text-natillera-600 oscuro:text-natillera-300 shadow-sm border border-slate-200/80 oscuro:border-borde/80' : 'text-slate-600 oscuro:text-texto-secundario hover:text-slate-800 oscuro:hover:text-texto']">
                    Diferentes
                  </button>
                </div>
                <!-- Una línea: lo que cambia es si todos pagan lo mismo o no -->
                <p class="-mt-2 mb-4 text-xs leading-snug text-slate-500 oscuro:text-texto-suave">
                  <template v-if="formActividad.tipoValores === 'iguales'">
                    Los {{ socios.length }} socios pagan lo mismo. Escribes el valor una vez.
                  </template>
                  <template v-else>
                    Le pones a cada socio su propio valor. Quien no participe, se queda en 0.
                  </template>
                </p>
                <!-- Valor por socio + Total (cuando se elige Iguales) -->
                <div v-if="formActividad.tipoValores === 'iguales'" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div class="flex flex-col">
                    <label class="text-xs text-slate-500 oscuro:text-texto-suave mb-2 block">Valor por socio</label>
                    <div class="relative flex-1">
                      <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 oscuro:text-texto-tenue font-medium text-sm">$</span>
                      <input 
                        :value="formatNumberWithSeparator(formActividad.valorIgual)"
                        @input="handleValorIgualInput($event)"
                        type="text" 
                        inputmode="decimal"
                        class="w-full h-11 pl-8 pr-3 py-2.5 rounded-xl border-2 border-slate-200 oscuro:border-borde bg-slate-50/50 oscuro:bg-superficie-suave/50 text-sm font-semibold text-slate-800 oscuro:text-texto focus:outline-none focus:ring-2 focus:ring-natillera-500/30 focus:border-natillera-400 focus:bg-superficie-tarjeta"
                        placeholder="0"
                        pattern="[0-9.]*"
                        @blur="aplicarValorIgual()"
                      />
                    </div>
                    <p v-if="formActividad.tipo === 'rifa' && formActividad.tipoRifa === 'manual'" class="text-xs text-slate-500 oscuro:text-texto-suave mt-1.5">Por defecto por número vendido</p>
                  </div>
                  <div class="flex flex-col">
                    <label class="text-xs text-slate-500 oscuro:text-texto-suave mb-2 block">Total ({{ socios.length }} socios)</label>
                    <div class="flex items-center h-11 rounded-xl border-2 border-slate-100 oscuro:border-borde-suave bg-natillera-50/50 oscuro:bg-natillera-500/15 px-3 border-natillera-200/50 oscuro:border-natillera-500/30">
                      <p class="text-lg font-bold text-natillera-600 oscuro:text-natillera-300">${{ formatMoney(totalARecaudar) }}</p>
                    </div>
                  </div>
                </div>
                <!-- Lista de socios (cuando se elige Diferentes) -->
                <div v-else>
                  <p class="text-xs text-slate-500 oscuro:text-texto-suave mb-2">Valor por socio</p>
                  <div v-if="socios.length === 0" class="text-sm text-slate-500 oscuro:text-texto-suave p-4 bg-slate-50 oscuro:bg-superficie-suave rounded-xl border border-slate-100 oscuro:border-borde-suave">
                    No hay socios activos en esta natillera
                  </div>
                  <div v-else class="space-y-2 max-h-48 overflow-y-auto p-1">
                    <div v-for="socio in socios" :key="socio.id" class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 rounded-xl border border-slate-200 oscuro:border-borde bg-slate-50/30 oscuro:bg-superficie-suave/30 hover:border-slate-300 oscuro:hover:border-borde-fuerte hover:bg-slate-50/50 oscuro:hover:bg-superficie-suave/50 transition-colors">
                      <div class="flex-1 min-w-0">
                        <p class="font-semibold text-sm text-slate-800 oscuro:text-texto">{{ socio.socio?.nombre || 'Sin nombre' }}</p>
                        <p class="text-xs text-slate-500 oscuro:text-texto-suave truncate">{{ socio.socio?.telefono || '' }}</p>
                      </div>
                      <div class="relative w-full sm:w-28 flex-shrink-0">
                        <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 oscuro:text-texto-tenue font-medium text-sm">$</span>
                        <input 
                          v-model.number="formActividad.valoresPorSocio[socio.id]"
                          type="number" 
                          class="w-full pl-7 pr-3 py-2.5 rounded-xl border-2 border-slate-200 oscuro:border-borde bg-superficie-tarjeta text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-natillera-500/30 min-h-[2.75rem] sm:w-28"
                          placeholder="0"
                          min="0"
                          step="0.01"
                        />
                      </div>
                    </div>
                  </div>
                  <p class="text-xs text-slate-500 oscuro:text-texto-suave mt-2">Total: <span class="font-bold text-natillera-600 oscuro:text-natillera-300">${{ formatMoney(totalARecaudar) }}</span></p>
                </div>
              </div>
            </template>
            </div>
          </form>
        </div>
          <NatiscrollHint :show="hayMasNuevaActividad" />
        </div>
        <!-- Footer de acciones fijo -->
        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-4 sm:px-5 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
          <!-- Qué falta para poder seguir; evita un «Siguiente» apagado sin explicación -->
          <p v-if="!esUltimoPasoWizard && faltaEnPasoWizard" class="mb-2 text-center text-xs text-slate-500 oscuro:text-texto-suave">
            {{ faltaEnPasoWizard }}
          </p>
          <div class="flex gap-3">
            <button
              type="button"
              class="btn-modal-secondary flex-1"
              @click="indicePasoWizard === 0 ? (modalNuevaActividad = false) : pasoWizardAtras()"
            >
              {{ indicePasoWizard === 0 ? 'Cancelar' : 'Atrás' }}
            </button>
            <button
              v-if="!esUltimoPasoWizard"
              type="button"
              class="btn-modal-primary flex-1 disabled:opacity-50 disabled:cursor-not-allowed"
              :disabled="!!faltaEnPasoWizard"
              @click="pasoWizardSiguiente"
            >
              Siguiente
            </button>
            <button
              v-else
              type="button"
              @click="handleCrearActividad"
              :disabled="loading"
              class="btn-modal-primary flex-1 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {{ loading ? 'Guardando...' : 'Guardar' }}
            </button>
          </div>
        </div>
      </ModalWrapper>
    <!-- Modal Detalle Actividad en Curso -->
    <ModalWrapper
      :show="!!(modalDetalleActividad && actividadSeleccionada)"
      :z-index="50"
      align="bottom"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-4xl max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="56rem"
      @close="modalDetalleActividad = false"
    >
        <!-- Cabecera marca compacta: móvil = fila; sm+ = icono arriba + textos centrados; X por flex (iOS-safe) -->
        <div class="relative w-full flex-shrink-0 bg-[#1B5E37] text-white overflow-hidden">
          <div class="sm:hidden flex min-h-[4.2rem] items-center gap-2 pb-3 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <div class="w-10 h-10 flex-shrink-0 rounded-xl border border-white/25 bg-white/15 flex items-center justify-center">
                <CalendarIcon class="w-5 h-5 text-white" />
              </div>
              <div class="min-w-0 flex-1">
                <h3 class="truncate text-base font-display font-bold leading-tight">{{ actividadSeleccionada.descripcion }}</h3>
                <p class="mt-0.5 truncate text-[0.6875rem] text-white/90">Detalle de actividad en curso</p>
              </div>
            </div>
            <button type="button" class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 touch-manipulation" aria-label="Cerrar" @click="modalDetalleActividad = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
          <div class="hidden sm:flex items-start w-full px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
            <div class="w-11 flex-shrink-0" aria-hidden="true"></div>
            <div class="flex-1 min-w-0 flex flex-col items-center text-center">
              <div class="w-[3.2rem] h-[3.2rem] bg-white/15 rounded-xl flex items-center justify-center border border-white/25">
                <CalendarIcon class="w-6 h-6 text-white" />
              </div>
              <h3 class="text-lg font-display font-bold mt-3 line-clamp-2">{{ actividadSeleccionada.descripcion }}</h3>
              <p class="text-white/90 text-xs mt-1">Detalle de actividad en curso</p>
            </div>
            <button type="button" class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15" aria-label="Cerrar" @click="modalDetalleActividad = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
        </div>
        <!-- Cuerpo scrolleable + natiscroll. Sin pie (no rifa o solo lectura) el cuerpo es el
             último bloque de la hoja: lleva él la safe-area y lo que tapa la barra de Safari -->
        <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          ref="refScrollDetalle"
          class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch] p-4 sm:p-6"
          :class="{ 'pb-[calc(max(1rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))] sm:pb-[calc(max(1.5rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]': !(actividadSeleccionada?.tipo === 'rifa' && !soloLectura) }"
          @scroll.passive="onScrollDetalle"
        >
          <!-- Fechas (info secundaria: chips compactos) -->
          <div
            class="grid gap-2.5 mb-3"
            :class="actividadSeleccionada.tipo === 'rifa' ? 'grid-cols-2' : 'grid-cols-1'"
          >
            <div class="rounded-xl bg-slate-50 oscuro:bg-superficie-suave border border-slate-100 oscuro:border-borde-suave px-3 py-2 min-w-0">
              <p class="text-[10px] font-semibold uppercase tracking-wide text-texto-tenue leading-tight">Fecha límite</p>
              <p class="font-semibold text-texto-medio text-[13px] sm:text-sm leading-tight mt-0.5 break-words">
                {{ actividadSeleccionada.fecha_limite_pago ? formatDate(actividadSeleccionada.fecha_limite_pago) : 'No definida' }}
              </p>
            </div>
            <div v-if="actividadSeleccionada.tipo === 'rifa'" class="rounded-xl bg-slate-50 oscuro:bg-superficie-suave border border-slate-100 oscuro:border-borde-suave px-3 py-2 min-w-0">
              <p class="text-[10px] font-semibold uppercase tracking-wide text-texto-tenue leading-tight">Fecha de juego</p>
              <p class="font-semibold text-texto-medio text-[13px] sm:text-sm leading-tight mt-0.5 break-words">
                {{ actividadSeleccionada.fecha_juego_rifa ? formatDate(actividadSeleccionada.fecha_juego_rifa) : (actividadSeleccionada.cuando_juego_rifa ? etiquetaCuandoJuegoRifa(actividadSeleccionada.cuando_juego_rifa) : '—') }}
              </p>
            </div>
          </div>
          <!-- En curso la tarjeta no tiene botón de editar: se entra por aquí.
               Cierra el detalle antes de abrir la edición (anidar overlays rompe iOS). -->
          <button
            v-if="!soloLectura"
            type="button"
            class="mb-3 w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-borde-fuerte bg-superficie-tarjeta px-3 py-2 text-[13px] font-semibold text-texto-secundario transition-colors hover:bg-superficie-suave touch-manipulation"
            @click="editarDesdeDetalle"
          >
            <PencilSquareIcon class="w-4 h-4" />
            Editar actividad
          </button>
          <!-- Totales destacados (jerarquía: valor grande + acento de color) -->
          <div class="grid grid-cols-2 gap-2.5 sm:gap-3 mb-3">
            <!-- Asignado / Proyecto -->
            <div class="rounded-2xl border border-blue-200/60 oscuro:border-blue-500/30 bg-gradient-to-br from-blue-50 oscuro:from-blue-500/15 to-superficie-tarjeta p-3 sm:p-4">
              <div class="flex items-center gap-1.5 mb-1.5">
                <div class="w-6 h-6 rounded-lg bg-blue-100 oscuro:bg-blue-500/15 text-blue-600 oscuro:text-blue-300 flex items-center justify-center flex-shrink-0">
                  <CurrencyDollarIcon class="w-4 h-4" />
                </div>
                <p class="text-[11px] font-semibold uppercase tracking-wide text-blue-700/80 oscuro:text-blue-300/80 oscuro:text-blue-300 leading-tight">
                  {{ actividadSeleccionada.tipo === 'rifa' && actividadSeleccionada.tipo_rifa === 'manual' ? 'Proyecto' : 'Asignado' }}
                </p>
              </div>
              <p class="font-display font-extrabold text-blue-700 oscuro:text-blue-300 text-2xl sm:text-3xl leading-none break-all">
                <span class="sm:hidden">${{ formatMoneyCompact(detalleAsignado) }}</span>
                <span class="hidden sm:inline">${{ formatMoney(detalleAsignado) }}</span>
              </p>
            </div>
            <!-- Recaudado -->
            <div class="rounded-2xl border border-emerald-200/60 oscuro:border-emerald-500/30 bg-gradient-to-br from-emerald-50 oscuro:from-emerald-500/15 to-superficie-tarjeta p-3 sm:p-4">
              <div class="flex items-center gap-1.5 mb-1.5">
                <div class="w-6 h-6 rounded-lg bg-emerald-100 oscuro:bg-emerald-500/15 text-emerald-600 oscuro:text-emerald-300 flex items-center justify-center flex-shrink-0">
                  <BanknotesIcon class="w-4 h-4" />
                </div>
                <p class="text-[11px] font-semibold uppercase tracking-wide text-emerald-700/80 oscuro:text-emerald-300/80 oscuro:text-emerald-300 leading-tight">Recaudado</p>
              </div>
              <p class="font-display font-extrabold text-emerald-700 oscuro:text-emerald-300 text-2xl sm:text-3xl leading-none break-all">
                <span class="sm:hidden">${{ formatMoneyCompact(detalleRecaudado) }}</span>
                <span class="hidden sm:inline">${{ formatMoney(detalleRecaudado) }}</span>
              </p>
            </div>
          </div>
          <!-- Progreso recaudado / asignado -->
          <div v-if="detalleAsignado > 0" class="mb-5">
            <div class="flex items-center justify-between mb-1.5 text-[11px] sm:text-xs">
              <span class="font-semibold text-texto-secundario">{{ detallePctRecaudado }}% recaudado</span>
              <span class="font-medium text-texto-tenue">
                ${{ formatMoney(detalleRecaudado) }} de ${{ formatMoney(detalleAsignado) }}
              </span>
            </div>
            <div class="h-2 rounded-full bg-slate-100 oscuro:bg-superficie-hundida overflow-hidden">
              <div
                class="h-full rounded-full bg-emerald-500 transition-all duration-500"
                :style="{ width: detallePctRecaudado + '%' }"
              ></div>
            </div>
          </div>
          <!-- Vista de números para rifa manual -->
          <div v-if="actividadSeleccionada.tipo === 'rifa' && actividadSeleccionada.tipo_rifa === 'manual'">
            <!-- Total vendido (arriba, visible en móvil y desktop) -->
            <div class="mb-4 text-center text-sm sm:text-base">
              <p class="text-texto-medio">
                Total vendido: <span class="font-bold text-natillera-600 oscuro:text-natillera-300 text-lg">{{ numerosRifaOrdenados.filter(n => n.estado === 'vendido' || n.estado === 'pagado').length }}</span> de <span class="font-bold text-lg">100</span> números
                <span v-if="filtroEstadoRifa !== 'todos'" class="ml-2 text-texto-suave text-sm">(Mostrando: {{ numerosRifaFiltrados.length }})</span>
              </p>
            </div>
            
            <div class="flex flex-col gap-4 mb-6">
              <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <h4 class="font-bold text-texto text-lg">Números de la rifa</h4>
                
                <!-- Filtro de estados con botones estilizados -->
                <div class="flex items-center gap-1.5 sm:gap-2 bg-gradient-to-br from-superficie-suave to-superficie-hundida p-1 sm:p-1.5 rounded-xl border-2 border-borde shadow-inner flex-wrap sm:flex-nowrap">
                  <button
                    @click="filtroEstadoRifa = 'todos'"
                    :class="[
                      'px-2 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 flex items-center gap-1 sm:gap-2 flex-shrink-0',
                      filtroEstadoRifa === 'todos'
                        ? 'bg-gradient-to-br from-natillera-500 to-natillera-600 text-white shadow-lg shadow-natillera-200 scale-105'
                        : 'text-texto-secundario hover:text-texto hover:bg-superficie-tarjeta/50'
                    ]"
                  >
                    <svg class="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                    </svg>
                    <span class="whitespace-nowrap">Todos</span>
                  </button>
                  <button
                    @click="filtroEstadoRifa = 'libre'"
                    :class="[
                      'px-2 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 flex items-center gap-1 sm:gap-2 flex-shrink-0',
                      filtroEstadoRifa === 'libre'
                        ? 'bg-superficie-tarjeta text-texto shadow-md border-2 border-borde-fuerte scale-105'
                        : 'text-texto-secundario hover:text-texto hover:bg-superficie-tarjeta/50'
                    ]"
                  >
                    <div class="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-gray-400 oscuro:bg-texto-tenue border border-gray-500 oscuro:border-texto-suave flex-shrink-0"></div>
                    <span class="whitespace-nowrap">Libres</span>
                  </button>
                  <button
                    @click="filtroEstadoRifa = 'vendido'"
                    :class="[
                      'px-2 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 flex items-center gap-1 sm:gap-2 flex-shrink-0',
                      filtroEstadoRifa === 'vendido'
                        ? 'bg-gradient-to-br from-amber-100 oscuro:from-amber-500/15 to-amber-50 oscuro:to-amber-500/10 text-amber-800 oscuro:text-amber-300 shadow-md border-2 border-amber-400 scale-105'
                        : 'text-amber-700 oscuro:text-amber-300 hover:text-amber-800 oscuro:hover:text-amber-300 hover:bg-amber-50/50 oscuro:hover:bg-amber-500/15'
                    ]"
                  >
                    <div class="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-amber-400 border border-amber-500 flex-shrink-0"></div>
                    <span class="whitespace-nowrap">Vendidos</span>
                  </button>
                  <button
                    @click="filtroEstadoRifa = 'pagado'"
                    :class="[
                      'px-2 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 flex items-center gap-1 sm:gap-2 flex-shrink-0',
                      filtroEstadoRifa === 'pagado'
                        ? 'bg-gradient-to-br from-green-100 oscuro:from-green-500/15 to-emerald-50 oscuro:to-emerald-500/10 text-green-800 oscuro:text-green-300 shadow-md border-2 border-green-500 scale-105'
                        : 'text-green-700 oscuro:text-green-300 hover:text-green-800 oscuro:hover:text-green-300 hover:bg-green-50/50 oscuro:hover:bg-green-500/15'
                    ]"
                  >
                    <div class="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-green-500 border border-green-600 flex-shrink-0"></div>
                    <span class="whitespace-nowrap">Pagados</span>
                  </button>
                </div>
              </div>
            </div>
            <div class="grid grid-cols-6 sm:grid-cols-10 gap-2 sm:gap-2.5 p-3 sm:p-4 bg-gradient-to-br from-superficie-suave via-superficie-suave/50 to-superficie-hundida rounded-xl border-2 border-borde shadow-inner">
              <div
                v-for="numero in numerosRifaFiltrados"
                :key="numero.numero"
                @click="numero.estado === 'libre' ? abrirModalVenta(numero.numero) : (numero.estado === 'vendido' || numero.estado === 'pagado') ? abrirModalPagar(numero.numero) : null"
                :class="[
                  'aspect-square flex items-center justify-center rounded-lg text-sm sm:text-base md:text-lg font-semibold transition-all duration-200 leading-none relative p-2 shadow-sm',
                  numero.estado === 'libre' 
                    ? 'bg-superficie-tarjeta hover:bg-superficie-suave border-2 border-borde-fuerte hover:border-natillera-400 hover:shadow-md cursor-pointer hover:scale-105 active:scale-95 text-texto-medio hover:text-natillera-700 oscuro:hover:text-natillera-300' 
                    : numero.estado === 'vendido'
                    ? 'bg-gradient-to-br from-amber-100 oscuro:from-amber-500/15 via-amber-50 oscuro:via-amber-500/10 to-amber-100 oscuro:to-amber-500/10 border-2 border-amber-400 text-amber-800 oscuro:text-amber-300 cursor-pointer hover:scale-105 hover:shadow-md active:scale-95 hover:border-amber-500 hover:from-amber-200 oscuro:hover:from-amber-500/15 hover:to-amber-100 oscuro:hover:to-amber-500/10'
                    : 'bg-gradient-to-br from-green-100 oscuro:from-green-500/15 via-emerald-50 oscuro:via-emerald-500/10 to-green-100 oscuro:to-green-500/10 border-2 border-green-500 text-green-800 oscuro:text-green-300 cursor-pointer hover:scale-105 hover:shadow-md active:scale-95 hover:border-green-600 hover:from-green-200 oscuro:hover:from-green-500/15 hover:to-green-100 oscuro:hover:to-green-500/10',
                  (numero.estado === 'vendido' || numero.estado === 'pagado') ? 'cursor-pointer' : ''
                ]"
                :title="numero.estado === 'libre' ? 'Click para vender' : numero.estado === 'vendido' ? `Click para gestionar pago - ${numero.nombreComprador || 'Número'} - $${formatMoney(numero.valor || 0)}` : numero.estado === 'pagado' ? `Click para gestionar pago - ${numero.nombreComprador || 'Número'} - $${formatMoney(numero.valor || 0)} - Pagado` : ''"
              >
                <span class="drop-shadow-sm">{{ numero.numero }}</span>
              </div>
            </div>
          </div>
          <!-- Lista de socios (solo si NO es rifa manual) -->
          <div v-else>
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
              <h4 class="font-bold text-texto">Socios participantes</h4>
              
              <!-- Buscador: por número (rifa aleatoria) y/o por nombre. Icono/borrar por flex (iOS-safe) -->
              <div v-if="sociosActividad.length > 0" class="flex-1 sm:max-w-xs">
                <div class="flex items-center border-2 border-natillera-300 oscuro:border-natillera-500/30 rounded-xl bg-superficie-tarjeta focus-within:ring-2 focus-within:ring-natillera-500/50 focus-within:border-natillera-500 transition-colors">
                  <span class="pl-3 flex-shrink-0 text-texto-tenue pointer-events-none">
                    <MagnifyingGlassIcon class="w-5 h-5" />
                  </span>
                  <input
                    v-model="busquedaNumero"
                    type="text"
                    :placeholder="actividadSeleccionada.tipo === 'rifa' && actividadSeleccionada.tipo_rifa === 'aleatoria' ? 'Buscar por número o nombre...' : 'Buscar por nombre...'"
                    class="flex-1 min-w-0 py-2.5 px-2 bg-transparent text-base outline-none border-none focus:ring-0"
                  />
                  <button
                    v-if="busquedaNumero.trim()"
                    type="button"
                    class="flex h-11 w-11 flex-shrink-0 items-center justify-center text-texto-tenue hover:text-texto-secundario touch-manipulation"
                    aria-label="Limpiar búsqueda"
                    @click="busquedaNumero = ''"
                  >
                    <XMarkIcon class="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
            
            <div v-if="sociosActividad.length === 0" class="text-center py-8 text-texto-suave">
              <p>No hay socios asignados a esta actividad</p>
            </div>
            <div v-else-if="busquedaNumero && sociosFiltrados.length === 0 && faltantesFiltrados.length === 0" class="text-center py-8 text-texto-suave">
              <p>No se encontraron resultados para "{{ busquedaNumero }}"</p>
            </div>
            <div v-else class="space-y-3">
              <div
                v-for="socioAct in sociosFiltrados"
                :key="socioAct.id"
                class="p-3 sm:p-4 bg-superficie-tarjeta rounded-xl border transition-all"
                :class="{
                  'border-green-200 oscuro:border-green-500/30 bg-green-50/30 oscuro:bg-green-500/15': getEstadoDisplaySocio(socioAct) === 'pagado',
                  'border-amber-200 oscuro:border-amber-500/30 bg-amber-50/30 oscuro:bg-amber-500/15': getEstadoDisplaySocio(socioAct) === 'parcial',
                  'border-red-200 oscuro:border-red-500/30 bg-red-50/30 oscuro:bg-red-500/15': getEstadoDisplaySocio(socioAct) === 'mora',
                  'border-borde bg-superficie-suave/30': getEstadoDisplaySocio(socioAct) === 'pendiente'
                }"
              >
                <!-- Header: Nombre + Badge en una sola fila (compacto en móvil). En rifa aleatoria el estado se deriva de los números para coincidir con Pagado/Saldo -->
                <div class="flex items-center justify-between gap-2 mb-2.5">
                  <div class="flex-1 min-w-0">
                    <p class="font-semibold text-texto text-sm truncate">{{ socioAct.socio_natillera?.socio?.nombre || 'Sin nombre' }}</p>
                    <p v-if="socioAct.socio_natillera?.socio?.telefono" class="text-xs text-texto-suave truncate">{{ socioAct.socio_natillera.socio.telefono }}</p>
                  </div>
                  <span
                    class="flex-shrink-0 inline-block px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap"
                    :class="{
                      'bg-green-100 oscuro:bg-green-500/15 text-green-700 oscuro:text-green-300 border border-green-200 oscuro:border-green-500/30': getEstadoDisplaySocio(socioAct) === 'pagado',
                      'bg-amber-100 oscuro:bg-amber-500/15 text-amber-700 oscuro:text-amber-300 border border-amber-200 oscuro:border-amber-500/30': getEstadoDisplaySocio(socioAct) === 'parcial',
                      'bg-red-100 oscuro:bg-red-500/15 text-red-700 oscuro:text-red-300 border border-red-200 oscuro:border-red-500/30': getEstadoDisplaySocio(socioAct) === 'mora',
                      'bg-superficie-hundida text-texto-medio border border-borde': getEstadoDisplaySocio(socioAct) === 'pendiente'
                    }"
                  >
                    {{ getEstadoLabel(getEstadoDisplaySocio(socioAct)) }}
                  </span>
                </div>
                
                <!-- Números asignados (solo para rifa automática) -->
                <div v-if="actividadSeleccionada.tipo === 'rifa' && actividadSeleccionada.tipo_rifa === 'aleatoria'" class="mb-3">
                  <p class="text-xs text-texto-suave mb-2">Números asignados:</p>
                  <div class="flex flex-wrap gap-1.5">
                    <span 
                      v-for="numero in getValoresSocioRifaAutomatica(socioAct).numeros"
                      :key="numero"
                      class="px-2 py-1 bg-gradient-to-br from-natillera-100 oscuro:from-natillera-500/15 to-emerald-100 oscuro:to-emerald-500/10 border border-natillera-300 oscuro:border-natillera-500/30 rounded-lg text-xs font-semibold text-natillera-700 oscuro:text-natillera-300"
                    >
                      {{ numero }}
                    </span>
                    <span v-if="getValoresSocioRifaAutomatica(socioAct).numeros.length === 0" class="text-xs text-texto-tenue italic">
                      Sin números asignados
                    </span>
                  </div>
                </div>
                
                <!-- Valores: tira compacta de 3 segmentos con divisores (legible en móvil) -->
                <div class="grid grid-cols-3 rounded-xl bg-slate-50 oscuro:bg-superficie-suave border border-slate-100 oscuro:border-borde-suave divide-x divide-slate-200/70 oscuro:divide-borde/70 overflow-hidden">
                  <div class="px-2 py-2 text-center min-w-0">
                    <p class="text-[10px] font-semibold uppercase tracking-wide text-texto-tenue leading-tight">A pagar</p>
                    <p class="font-bold text-texto text-[13px] sm:text-sm leading-tight mt-0.5 break-all">
                      <span v-if="actividadSeleccionada.tipo === 'rifa' && actividadSeleccionada.tipo_rifa === 'aleatoria'">
                        <span class="sm:hidden">${{ formatMoneyCompact(getValoresSocioRifaAutomatica(socioAct).valorAPagar) }}</span>
                        <span class="hidden sm:inline">${{ formatMoney(getValoresSocioRifaAutomatica(socioAct).valorAPagar) }}</span>
                      </span>
                      <span v-else>
                        <span class="sm:hidden">${{ formatMoneyCompact(socioAct.valor_asignado) }}</span>
                        <span class="hidden sm:inline">${{ formatMoney(socioAct.valor_asignado) }}</span>
                      </span>
                    </p>
                  </div>
                  <div class="px-2 py-2 text-center min-w-0">
                    <p class="text-[10px] font-semibold uppercase tracking-wide text-texto-tenue leading-tight">Pagado</p>
                    <p class="font-bold text-emerald-600 oscuro:text-emerald-300 text-[13px] sm:text-sm leading-tight mt-0.5 break-all">
                      <span v-if="actividadSeleccionada.tipo === 'rifa' && actividadSeleccionada.tipo_rifa === 'aleatoria'">
                        <span class="sm:hidden">${{ formatMoneyCompact(getValoresSocioRifaAutomatica(socioAct).valorPagado) }}</span>
                        <span class="hidden sm:inline">${{ formatMoney(getValoresSocioRifaAutomatica(socioAct).valorPagado) }}</span>
                      </span>
                      <span v-else>
                        <span class="sm:hidden">${{ formatMoneyCompact(socioAct.valor_pagado || 0) }}</span>
                        <span class="hidden sm:inline">${{ formatMoney(socioAct.valor_pagado || 0) }}</span>
                      </span>
                    </p>
                  </div>
                  <div class="px-2 py-2 text-center min-w-0">
                    <p class="text-[10px] font-semibold uppercase tracking-wide text-texto-tenue leading-tight">Saldo</p>
                    <p class="font-bold text-rose-600 oscuro:text-rose-300 text-[13px] sm:text-sm leading-tight mt-0.5 break-all">
                      <span v-if="actividadSeleccionada.tipo === 'rifa' && actividadSeleccionada.tipo_rifa === 'aleatoria'">
                        <span class="sm:hidden">${{ formatMoneyCompact(getValoresSocioRifaAutomatica(socioAct).saldo) }}</span>
                        <span class="hidden sm:inline">${{ formatMoney(getValoresSocioRifaAutomatica(socioAct).saldo) }}</span>
                      </span>
                      <span v-else>
                        <span class="sm:hidden">${{ formatMoneyCompact((socioAct.valor_asignado || 0) - (socioAct.valor_pagado || 0)) }}</span>
                        <span class="hidden sm:inline">${{ formatMoney((socioAct.valor_asignado || 0) - (socioAct.valor_pagado || 0)) }}</span>
                      </span>
                    </p>
                  </div>
                </div>

                <!-- Cobrar solo esta actividad, sin pasar por la cuota del socio. El formulario
                     es en línea (no abre otro modal): anidar overlays rompe iOS. -->
                <div v-if="puedeCobrarSocio(socioAct) && !soloLectura" class="mt-2.5">
                  <button
                    v-if="socioACobrar !== socioAct.id"
                    type="button"
                    class="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 oscuro:border-emerald-500/30 bg-emerald-50 oscuro:bg-emerald-500/15 px-3 py-2 text-[13px] font-semibold text-emerald-700 oscuro:text-emerald-300 transition-colors hover:bg-emerald-100 oscuro:hover:bg-emerald-500/15 touch-manipulation"
                    @click="abrirCobroSocio(socioAct)"
                  >
                    <BanknotesIcon class="w-4 h-4" />
                    Registrar pago
                  </button>

                  <div v-else class="rounded-xl border border-emerald-200 oscuro:border-emerald-500/30 bg-emerald-50/70 oscuro:bg-emerald-500/15 p-3 space-y-3">
                    <p class="text-[13px] font-bold text-emerald-900 oscuro:text-emerald-300">
                      Cobrar solo esta actividad
                      <span class="block font-normal text-emerald-800 oscuro:text-emerald-300">
                        Debe ${{ formatMoney(pendienteSocio(socioAct)) }}. No toca su cuota del mes.
                      </span>
                    </p>
                    <div>
                      <label class="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-emerald-700 oscuro:text-emerald-300">Valor</label>
                      <div class="flex items-center gap-2">
                        <div class="flex h-11 flex-1 items-center rounded-xl border-2 border-emerald-200 oscuro:border-emerald-500/30 bg-superficie-tarjeta px-3">
                          <span class="mr-1 text-sm font-medium text-slate-400 oscuro:text-texto-tenue">$</span>
                          <!-- text-base: iOS hace zoom en inputs con font-size < 16px -->
                          <input
                            :value="formatNumberWithSeparator(formCobro.valor)"
                            @input="formCobro.valor = parseMilesInput($event.target.value)"
                            type="text"
                            inputmode="decimal"
                            class="w-full min-w-0 border-0 bg-transparent p-0 text-base font-semibold text-slate-800 oscuro:text-texto outline-none"
                            :placeholder="String(pendienteSocio(socioAct))"
                          />
                        </div>
                        <button
                          type="button"
                          class="min-h-[44px] flex-shrink-0 rounded-xl border border-emerald-300 oscuro:border-emerald-500/30 bg-superficie-tarjeta px-3 text-xs font-semibold text-emerald-700 oscuro:text-emerald-300 transition-colors hover:bg-emerald-50 oscuro:hover:bg-emerald-500/15 touch-manipulation"
                          @click="formCobro.valor = pendienteSocio(socioAct)"
                        >
                          Todo
                        </button>
                      </div>
                    </div>
                    <div>
                      <label class="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-emerald-700 oscuro:text-emerald-300">Forma de pago</label>
                      <div class="flex gap-2">
                        <button
                          type="button"
                          @click="formCobro.formaPago = 'efectivo'"
                          :aria-pressed="formCobro.formaPago === 'efectivo'"
                          :class="[
                            'min-h-[44px] flex-1 rounded-xl border-2 px-3 text-[13px] font-semibold transition-colors touch-manipulation',
                            formCobro.formaPago === 'efectivo' ? 'border-emerald-500 bg-superficie-tarjeta text-emerald-700 oscuro:text-emerald-300' : 'border-transparent bg-superficie-tarjeta/60 text-slate-500 oscuro:text-texto-suave'
                          ]"
                        >
                          Efectivo
                        </button>
                        <button
                          type="button"
                          @click="formCobro.formaPago = 'transferencia'"
                          :aria-pressed="formCobro.formaPago === 'transferencia'"
                          :class="[
                            'min-h-[44px] flex-1 rounded-xl border-2 px-3 text-[13px] font-semibold transition-colors touch-manipulation',
                            formCobro.formaPago === 'transferencia' ? 'border-blue-500 bg-superficie-tarjeta text-blue-700 oscuro:text-blue-300' : 'border-transparent bg-superficie-tarjeta/60 text-slate-500 oscuro:text-texto-suave'
                          ]"
                        >
                          Transferencia
                        </button>
                      </div>
                    </div>
                    <div class="flex gap-2">
                      <button
                        type="button"
                        class="min-h-[44px] flex-1 rounded-xl border border-slate-300 oscuro:border-borde-fuerte bg-superficie-tarjeta px-3 text-[13px] font-semibold text-slate-600 oscuro:text-texto-secundario transition-colors hover:bg-slate-50 oscuro:hover:bg-superficie-suave touch-manipulation"
                        :disabled="registrandoCobro"
                        @click="cancelarCobroSocio"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        class="min-h-[44px] flex-1 rounded-xl bg-natillera-500 px-3 text-[13px] font-bold text-white transition-colors hover:bg-natillera-600 disabled:opacity-50 touch-manipulation"
                        :disabled="registrandoCobro || !cobroValido(socioAct)"
                        @click="confirmarCobroSocio(socioAct)"
                      >
                        {{ registrandoCobro ? 'Registrando…' : 'Registrar' }}
                      </button>
                    </div>
                  </div>
                </div>
                <!-- Eliminar el pago del socio. La confirmación es en línea (no abre otro modal):
                     este bloque vive dentro del modal de detalle y anidar overlays rompe iOS. -->
                <div v-if="getValorPagadoSocio(socioAct) > 0 && !soloLectura" class="mt-2.5">
                  <button
                    v-if="pagoAEliminar !== socioAct.id"
                    type="button"
                    class="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 oscuro:border-red-500/30 bg-red-50 oscuro:bg-red-500/15 px-3 py-2 text-[13px] font-semibold text-red-700 oscuro:text-red-300 transition-colors hover:bg-red-100 oscuro:hover:bg-red-500/15 touch-manipulation"
                    @click="pedirConfirmacionEliminarPago(socioAct)"
                  >
                    <TrashIcon class="w-4 h-4" />
                    Eliminar pago
                  </button>

                  <div v-else class="rounded-xl border border-red-200 oscuro:border-red-500/30 bg-red-50 oscuro:bg-red-500/15 p-3">
                    <p v-if="cargandoPreviewPago" class="text-[13px] text-red-800 oscuro:text-red-300">Calculando el impacto…</p>
                    <template v-else>
                      <p class="text-[13px] font-bold text-red-800 oscuro:text-red-300">
                        Se revertirán ${{ formatMoney(previewPago?.valorTotal || getValorPagadoSocio(socioAct)) }}
                      </p>
                      <ul v-if="previewPago?.avisos?.length" class="mt-2 space-y-1">
                        <li v-for="(aviso, i) in previewPago.avisos" :key="i" class="flex gap-1.5 text-[11px] leading-snug text-red-700 oscuro:text-red-300">
                          <span class="mt-1 h-1 w-1 flex-shrink-0 rounded-full bg-red-500"></span>
                          <span>{{ aviso }}</span>
                        </li>
                      </ul>
                      <p class="mt-2 text-[11px] text-red-600 oscuro:text-red-300">La actividad volverá a quedar pendiente para este socio.</p>
                    </template>
                    <div class="mt-3 flex gap-2">
                      <button
                        type="button"
                        :disabled="eliminandoPagoActividad"
                        class="flex-1 min-h-[44px] rounded-xl border border-borde-fuerte bg-superficie-tarjeta px-3 text-[13px] font-semibold text-texto-medio disabled:opacity-50 touch-manipulation"
                        @click="cancelarEliminarPago()"
                      >
                        Cancelar
                      </button>
                      <!-- Acción destructiva → rojo (excepción a btn-modal-primary) -->
                      <button
                        type="button"
                        :disabled="eliminandoPagoActividad || cargandoPreviewPago"
                        class="flex-1 min-h-[44px] rounded-xl bg-red-600 px-3 text-[13px] font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50 touch-manipulation"
                        @click="confirmarEliminarPagoActividad(socioAct)"
                      >
                        {{ eliminandoPagoActividad ? 'Eliminando…' : 'Sí, eliminar' }}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              
              <!-- Faltantes (solo para rifa automática) -->
              <div v-if="actividadSeleccionada.tipo === 'rifa' && actividadSeleccionada.tipo_rifa === 'aleatoria' && faltantesFiltrados.length > 0" class="mt-6">
                <h4 class="font-bold text-texto mb-4">Faltantes</h4>
                <div class="space-y-3">
                  <div 
                    v-for="faltante in faltantesFiltrados" 
                    :key="faltante.nombre"
                    class="p-4 bg-gradient-to-br from-superficie-suave to-superficie-hundida rounded-xl border-2 border-borde-fuerte transition-all"
                  >
                    <!-- Header: Nombre del faltante + Asignar (solo desktop) -->
                    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
                      <div class="flex-1 min-w-0">
                        <p class="font-semibold text-texto truncate">{{ faltante.nombre }}</p>
                        <p class="text-xs text-texto-suave truncate">Números no asignados a socios</p>
                      </div>
                      <button
                        v-if="!soloLectura"
                        @click="abrirModalAsignarFaltante(faltante)"
                        class="hidden sm:flex shrink-0 px-4 py-2 bg-gradient-to-r from-natillera-500 to-emerald-600 hover:from-natillera-600 hover:to-emerald-700 text-white font-semibold rounded-xl transition-all shadow-md hover:shadow-lg items-center gap-2 text-sm"
                      >
                        <UserPlusIcon class="w-4 h-4" />
                        Asignar a socio
                      </button>
                    </div>
                    
                    <!-- Números asignados -->
                    <div class="mb-3">
                      <p class="text-xs text-texto-suave mb-2">Números asignados:</p>
                      <div class="flex flex-wrap gap-1.5">
                        <span 
                          v-for="numero in faltante.numeros"
                          :key="numero.numero"
                          class="px-2 py-1 rounded-lg text-xs font-semibold transition-all"
                          :class="{
                            'bg-gradient-to-br from-yellow-200 oscuro:from-yellow-500/15 to-yellow-300 oscuro:to-yellow-500/10 border-2 border-yellow-400 oscuro:border-yellow-500/40 text-yellow-900 oscuro:text-yellow-300 shadow-md scale-105': busquedaNumero && numero.numero === busquedaNumero.trim().padStart(2, '0'),
                            'bg-gradient-to-br from-gray-200 oscuro:from-superficie-elevada to-gray-300 oscuro:to-superficie-suave border border-gray-400 oscuro:border-borde-fuerte text-texto-medio': !busquedaNumero || numero.numero !== busquedaNumero.trim().padStart(2, '0')
                          }"
                        >
                          {{ numero.numero }}
                        </span>
                      </div>
                    </div>
                    
                    <!-- Valores: Grid responsive -->
                    <div class="grid grid-cols-3 gap-2 sm:gap-4">
                      <div class="text-center sm:text-right">
                        <p class="text-xs text-texto-suave mb-1">Valor a pagar</p>
                        <p class="font-bold text-texto text-[13px] sm:text-base break-words">
                          <span class="sm:hidden">${{ formatMoneyCompact(faltante.numeros.reduce((sum, n) => sum + (n.valor || 0), 0)) }}</span>
                          <span class="hidden sm:inline">${{ formatMoney(faltante.numeros.reduce((sum, n) => sum + (n.valor || 0), 0)) }}</span>
                        </p>
                      </div>
                      <div class="text-center sm:text-right">
                        <p class="text-xs text-texto-suave mb-1">Valor pagado</p>
                        <p class="font-bold text-green-600 oscuro:text-green-300 text-[13px] sm:text-base break-words">
                          <span class="sm:hidden">${{ formatMoneyCompact(faltante.numeros.filter(n => n.estado === 'pagado').reduce((sum, n) => sum + (n.valor || 0), 0)) }}</span>
                          <span class="hidden sm:inline">${{ formatMoney(faltante.numeros.filter(n => n.estado === 'pagado').reduce((sum, n) => sum + (n.valor || 0), 0)) }}</span>
                        </p>
                      </div>
                      <div class="text-center sm:text-right">
                        <p class="text-xs text-texto-suave mb-1">Saldo</p>
                        <p class="font-bold text-red-600 oscuro:text-red-300 text-[13px] sm:text-base break-words">
                          <span class="sm:hidden">${{ formatMoneyCompact(faltante.numeros.reduce((sum, n) => sum + (n.valor || 0), 0) - faltante.numeros.filter(n => n.estado === 'pagado').reduce((sum, n) => sum + (n.valor || 0), 0)) }}</span>
                          <span class="hidden sm:inline">${{ formatMoney(faltante.numeros.reduce((sum, n) => sum + (n.valor || 0), 0) - faltante.numeros.filter(n => n.estado === 'pagado').reduce((sum, n) => sum + (n.valor || 0), 0)) }}</span>
                        </p>
                      </div>
                    </div>
                    <!-- Botón Asignar al final (solo móvil) -->
                    <div v-if="!soloLectura" class="mt-4 pt-3 border-t border-borde-fuerte sm:hidden">
                      <button
                        @click="abrirModalAsignarFaltante(faltante)"
                        class="w-full px-4 py-2 bg-gradient-to-r from-natillera-500 to-emerald-600 hover:from-natillera-600 hover:to-emerald-700 text-white font-semibold rounded-xl transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 text-sm"
                      >
                        <UserPlusIcon class="w-4 h-4" />
                        Asignar
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
          <NatiscrollHint :show="hayMasDetalle" />
        </div>
        <!-- Footer de acciones fijo -->
        <!-- Footer de liquidación: solo disponible (visible + habilitado) para actividades tipo rifa -->
        <div v-if="actividadSeleccionada.tipo === 'rifa' && !soloLectura" class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-4 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
          <button
            type="button"
            @click="abrirModalLiquidar"
            class="btn-modal-primary w-full"
          >
            Liquidar Actividad
          </button>
        </div>
      </ModalWrapper>
    </div>
    <!-- Modal Liquidar Actividad -->
    <ModalWrapper
      :show="!!(modalLiquidarActividad && actividadSeleccionada)"
      :z-index="50"
      align="bottom"
      :persistent="true"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="28rem"
      @close="modalLiquidarActividad = false"
    >
        <!-- Cabecera marca compacta: móvil = fila; sm+ = icono arriba + textos centrados; X por flex (iOS-safe) -->
        <div class="relative w-full flex-shrink-0 bg-[#1B5E37] text-white overflow-hidden">
          <div class="sm:hidden flex min-h-[4.2rem] items-center gap-2 pb-3 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <div class="w-10 h-10 flex-shrink-0 rounded-xl border border-white/25 bg-white/15 flex items-center justify-center">
                <CurrencyDollarIcon class="w-5 h-5 text-white" />
              </div>
              <div class="min-w-0 flex-1">
                <h3 class="text-base font-display font-bold leading-tight">Liquidar Actividad</h3>
                <p class="mt-0.5 truncate text-[0.6875rem] text-white/90">{{ actividadSeleccionada.descripcion }}</p>
              </div>
            </div>
            <button type="button" class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 touch-manipulation" aria-label="Cerrar" @click="modalLiquidarActividad = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
          <div class="hidden sm:flex items-start w-full px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
            <div class="w-11 flex-shrink-0" aria-hidden="true"></div>
            <div class="flex-1 min-w-0 flex flex-col items-center text-center">
              <div class="w-[3.2rem] h-[3.2rem] bg-white/15 rounded-xl flex items-center justify-center border border-white/25">
                <CurrencyDollarIcon class="w-6 h-6 text-white" />
              </div>
              <h3 class="text-lg font-display font-bold mt-3">Liquidar Actividad</h3>
              <p class="text-white/90 text-xs mt-1 line-clamp-2">{{ actividadSeleccionada.descripcion }}</p>
            </div>
            <button type="button" class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15" aria-label="Cerrar" @click="modalLiquidarActividad = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
        </div>
        <!-- Cuerpo scrolleable + natiscroll -->
        <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          ref="refScrollLiquidar"
          class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch] p-4 sm:p-6 space-y-4"
          @scroll.passive="onScrollLiquidar"
        >
          <!-- Total recaudado (solo lectura) -->
          <div>
            <label class="label mb-2 block">Total recaudado</label>
            <div class="relative">
              <div class="absolute left-4 top-1/2 -translate-y-1/2 text-texto-suave font-semibold text-lg z-10">
                $
              </div>
              <input 
                :value="formatNumberWithSeparator(totalRecaudadoLiquidar)"
                type="text" 
                class="input-field pl-10 text-lg font-semibold bg-superficie-hundida"
                readonly
                disabled
              />
            </div>
          </div>
          <!-- Premio entregado -->
          <div>
            <label class="label mb-2 block">Premio entregado *</label>
            <div class="relative">
              <div class="absolute left-4 top-1/2 -translate-y-1/2 text-texto-suave font-semibold text-lg z-10">
                $
              </div>
              <input 
                :value="formatNumberWithSeparator(formLiquidar.premioEntregado)"
                @input="handlePremioEntregadoInput($event)"
                type="text" 
                inputmode="decimal"
                class="input-field pl-10 text-lg font-semibold"
                placeholder="0"
                pattern="[0-9.]*"
                required
              />
            </div>
          </div>
          <!-- Forma de pago del premio (solo rifas) -->
          <div>
            <label class="label mb-2 block">Forma de pago del premio</label>
            <div class="grid grid-cols-2 gap-3">
              <button
                type="button"
                @click="formLiquidar.forma_pago = 'efectivo'"
                :class="[
                  'relative p-3 rounded-xl border-2 transition-all duration-200',
                  formLiquidar.forma_pago === 'efectivo'
                    ? 'border-emerald-500 bg-gradient-to-br from-emerald-50 oscuro:from-emerald-500/15 to-green-50 oscuro:to-green-500/10 shadow-md'
                    : 'border-borde bg-superficie-tarjeta hover:border-borde-fuerte hover:bg-superficie-suave'
                ]"
              >
                <span class="text-2xl">💵</span>
                <span :class="formLiquidar.forma_pago === 'efectivo' ? 'font-semibold text-emerald-700 oscuro:text-emerald-300' : 'text-texto-secundario'">Efectivo</span>
              </button>
              <button
                type="button"
                @click="formLiquidar.forma_pago = 'transferencia'"
                :class="[
                  'relative p-3 rounded-xl border-2 transition-all duration-200',
                  formLiquidar.forma_pago === 'transferencia'
                    ? 'border-blue-500 bg-gradient-to-br from-blue-50 oscuro:from-blue-500/15 to-indigo-50 oscuro:to-indigo-500/10 shadow-md'
                    : 'border-borde bg-superficie-tarjeta hover:border-borde-fuerte hover:bg-superficie-suave'
                ]"
              >
                <span class="text-2xl">💳</span>
                <span :class="formLiquidar.forma_pago === 'transferencia' ? 'font-semibold text-blue-700 oscuro:text-blue-300' : 'text-texto-secundario'">Transferencia</span>
              </button>
            </div>
          </div>
          <!-- Número ganador (para mostrar ganador al abrir la rifa liquidada) -->
          <div>
            <label class="label mb-2 block">Número ganador *</label>
            <div class="relative flex items-center gap-2">
              <input 
                v-model="formLiquidar.numeroGanador"
                type="text" 
                inputmode="numeric"
                maxlength="2"
                class="input-field text-center text-xl font-bold tracking-[0.3em] flex-1"
                placeholder="00"
                :disabled="loadingNumeroGanador"
                @input="formLiquidar.numeroGanador = formLiquidar.numeroGanador.replace(/\D/g, '').slice(0, 2)"
              />
              <span v-if="loadingNumeroGanador" class="text-xs text-texto-suave whitespace-nowrap">Obteniendo...</span>
            </div>
            <p class="text-xs text-texto-suave mt-1">Número de la rifa que ganó (00-99). Si hay fecha de juego, se completa con las 2 últimas cifras del resultado de la Lotería de Medellín.</p>
            <!-- Ganador del número digitado -->
            <div v-if="cargandoGanadorPrevio" class="mt-3 text-xs text-texto-suave">Buscando ganador...</div>
            <div
              v-else-if="ganadorPrevioLiquidar?.tipo === 'socio'"
              class="mt-3 flex items-center gap-3 p-3 rounded-xl bg-gradient-to-br from-natillera-50 oscuro:from-natillera-500/15 via-emerald-50/80 oscuro:via-emerald-500/10 to-teal-50 oscuro:to-teal-500/10 border-2 border-natillera-200 oscuro:border-natillera-500/30"
            >
              <div class="w-10 h-10 flex-shrink-0 rounded-full bg-amber-100 oscuro:bg-amber-500/15 border-2 border-amber-300 oscuro:border-amber-500/30 flex items-center justify-center text-lg">🏆</div>
              <div class="min-w-0 flex-1">
                <p class="text-xs font-medium text-natillera-600 oscuro:text-natillera-300">Ganador/a</p>
                <p class="font-display font-bold text-base text-natillera-800 oscuro:text-natillera-300 truncate">{{ ganadorPrevioLiquidar.nombre }}</p>
                <p v-if="ganadorPrevioLiquidar.vendedor" class="text-xs text-texto-suave truncate">Vendido por {{ ganadorPrevioLiquidar.vendedor }}</p>
              </div>
            </div>
            <div
              v-else-if="ganadorPrevioLiquidar?.tipo === 'natillera'"
              class="mt-3 flex items-center gap-3 p-3 rounded-xl bg-natillera-50 oscuro:bg-natillera-500/15 border-2 border-natillera-200 oscuro:border-natillera-500/30"
            >
              <div class="w-10 h-10 flex-shrink-0 rounded-full bg-gradient-to-br from-natillera-400 to-emerald-600 flex items-center justify-center text-lg">🏦</div>
              <div class="min-w-0 flex-1">
                <p class="font-display font-bold text-base text-natillera-800 oscuro:text-natillera-300">¡Gana la natillera!</p>
                <p class="text-xs text-texto-secundario">El número no estaba asignado: premio y utilidad pasan al fondo.</p>
              </div>
            </div>
            <div
              v-else-if="ganadorPrevioLiquidar?.tipo === 'sin_vender'"
              class="mt-3 p-3 rounded-xl bg-amber-50 oscuro:bg-amber-500/15 border border-amber-200 oscuro:border-amber-500/30 text-xs text-amber-800 oscuro:text-amber-300"
            >
              Este número no está registrado en la rifa: quedará como ganador «Desconocido».
            </div>
          </div>
          <!-- Utilidad calculada -->
          <div class="relative bg-gradient-to-br from-purple-50 oscuro:from-purple-500/15 via-indigo-50 oscuro:via-indigo-500/10 to-purple-50/50 oscuro:to-purple-500/10 border-2 border-purple-200 oscuro:border-purple-500/30 rounded-xl p-4 overflow-hidden">
            <div class="absolute top-0 right-0 w-20 h-20 bg-gradient-to-br from-purple-200/30 oscuro:from-purple-500/15 to-indigo-200/20 oscuro:to-indigo-500/10 rounded-full blur-xl -translate-y-1/2 translate-x-1/2"></div>
            <div class="relative z-10">
              <p class="text-sm text-texto-secundario font-medium mb-1">Utilidad:</p>
              <p class="font-bold text-2xl text-purple-600 oscuro:text-purple-300">
                ${{ formatMoney(utilidadLiquidar) }}
              </p>
            </div>
          </div>
        </div>
          <NatiscrollHint :show="hayMasLiquidar" />
        </div>
        <!-- Footer de acciones fijo -->
        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-4 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
          <div class="flex gap-3">
            <button type="button" @click="modalLiquidarActividad = false" class="btn-modal-secondary flex-1">Cancelar</button>
            <button
              type="button"
              @click="guardarLiquidacion"
              :disabled="loading || !formLiquidar.premioEntregado || formLiquidar.premioEntregado <= 0 || !numeroGanadorValido"
              class="btn-modal-primary flex-1 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {{ loading ? 'Liquidando...' : 'Liquidar' }}
            </button>
          </div>
        </div>
    </ModalWrapper>
    <!-- Modal Confirmar Liquidación con Utilidad Negativa -->
    <ModalWrapper
      :show="!!(modalConfirmarLiquidacionNegativa && actividadSeleccionada)"
      :z-index="60"
      align="bottom"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="28rem"
      @close="modalConfirmarLiquidacionNegativa = false"
    >
        <!-- Cabecera de advertencia (ámbar, excepción semántica de color). Compacta móvil-fila / desktop-columna; X por flex -->
        <div class="relative w-full flex-shrink-0 bg-amber-500 text-white overflow-hidden">
          <div class="sm:hidden flex min-h-[4.2rem] items-center gap-2 pb-3 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <div class="w-10 h-10 flex-shrink-0 rounded-xl border border-white/25 bg-white/15 flex items-center justify-center">
                <svg class="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
              </div>
              <div class="min-w-0 flex-1">
                <h3 class="text-base font-display font-bold leading-tight">Advertencia</h3>
                <p class="mt-0.5 truncate text-[0.6875rem] text-white/90">Utilidad negativa detectada</p>
              </div>
            </div>
            <button type="button" class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 touch-manipulation" aria-label="Cerrar" @click="modalConfirmarLiquidacionNegativa = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
          <div class="hidden sm:flex items-start w-full px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
            <div class="w-11 flex-shrink-0" aria-hidden="true"></div>
            <div class="flex-1 min-w-0 flex flex-col items-center text-center">
              <div class="w-[3.2rem] h-[3.2rem] bg-white/15 rounded-xl flex items-center justify-center border border-white/25">
                <svg class="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
              </div>
              <h3 class="text-lg font-display font-bold mt-3">Advertencia</h3>
              <p class="text-white/90 text-xs mt-1">Utilidad negativa detectada</p>
            </div>
            <button type="button" class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15" aria-label="Cerrar" @click="modalConfirmarLiquidacionNegativa = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
        </div>
        <!-- Cuerpo scrolleable + natiscroll -->
        <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          ref="refScrollConfirmarNegativa"
          class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch] p-4 sm:p-6 space-y-4"
          @scroll.passive="onScrollConfirmarNegativa"
        >
          <div class="bg-gradient-to-br from-amber-50 oscuro:from-amber-500/15 via-orange-50 oscuro:via-orange-500/10 to-red-50 oscuro:to-red-500/10 rounded-xl p-4 border-2 border-amber-200 oscuro:border-amber-500/30">
            <div class="flex items-start gap-3">
              <div class="flex-shrink-0 mt-0.5">
                <svg class="w-6 h-6 text-amber-600 oscuro:text-amber-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div class="flex-1">
                <h4 class="font-bold text-texto mb-2">Utilidad Negativa</h4>
                <p class="text-sm text-texto-medio leading-relaxed mb-3">
                  El valor calculado de la utilidad es <span class="font-bold text-red-600 oscuro:text-red-300">${{ formatMoney(Math.abs(utilidadLiquidar)) }}</span> negativo.
                </p>
                <p class="text-sm text-texto-medio leading-relaxed mb-3">
                  Este valor se <span class="font-bold text-red-600 oscuro:text-red-300">restará de las utilidades</span> de la natillera, lo que puede generar <span class="font-bold text-red-600 oscuro:text-red-300">pérdidas</span> en el fondo común.
                </p>
                <p class="text-sm text-texto-medio leading-relaxed">
                  <span class="font-semibold">Se sugiere revisar:</span>
                </p>
                <ul class="text-sm text-texto-secundario mt-2 space-y-1 list-disc list-inside">
                  <li>El total recaudado de la actividad</li>
                  <li>El valor del premio entregado</li>
                  <li>Los valores registrados en los números vendidos</li>
                </ul>
              </div>
            </div>
          </div>
          <!-- Resumen de valores -->
          <div class="bg-superficie-suave rounded-xl p-4 border border-borde">
            <div class="space-y-2 text-sm">
              <div class="flex justify-between">
                <span class="text-texto-secundario">Total recaudado:</span>
                <span class="font-semibold text-texto">${{ formatMoney(totalRecaudadoLiquidar) }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-texto-secundario">Premio entregado:</span>
                <span class="font-semibold text-texto">${{ formatMoney(formLiquidar.premioEntregado) }}</span>
              </div>
              <div class="flex justify-between pt-2 border-t border-borde-fuerte">
                <span class="text-texto-medio font-semibold">Utilidad:</span>
                <span class="font-bold text-red-600 oscuro:text-red-300">${{ formatMoney(utilidadLiquidar) }}</span>
              </div>
            </div>
          </div>
        </div>
          <NatiscrollHint :show="hayMasConfirmarNegativa" />
        </div>
        <!-- Footer de acciones fijo -->
        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-4 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
          <div class="flex gap-3">
            <button type="button" @click="modalConfirmarLiquidacionNegativa = false" class="btn-modal-secondary flex-1">Cancelar</button>
            <!-- Acción destructiva/irreversible → rojo (excepción a btn-modal-primary verde marca) -->
            <button
              type="button"
              @click="confirmarLiquidacion"
              :disabled="loading"
              class="flex-1 inline-flex items-center justify-center min-h-[48px] rounded-full bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-semibold px-4 shadow-[0_4px_12px_-2px_rgba(220,38,38,0.32)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed touch-manipulation"
            >
              {{ loading ? 'Liquidando...' : 'Liquidar de todas formas' }}
            </button>
          </div>
        </div>
    </ModalWrapper>
    <!-- Modal Ganador Rifa (rifa liquidada) -->
    <ModalWrapper
      :show="!!(modalGanadorRifa && actividadSeleccionada)"
      :z-index="50"
      align="bottom"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="28rem"
      @close="modalGanadorRifa = false"
    >
        <!-- Cabecera celebración (oro/ámbar, excepción temática). Compacta móvil-fila / desktop-columna; X por flex -->
        <div class="relative w-full flex-shrink-0 bg-gradient-to-br from-amber-400 via-yellow-500 to-amber-600 text-white overflow-hidden">
          <div class="sm:hidden flex min-h-[4.2rem] items-center gap-2 pb-3 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <div class="w-10 h-10 flex-shrink-0 rounded-xl border border-white/40 bg-white/25 flex items-center justify-center text-lg">🏆</div>
              <div class="min-w-0 flex-1">
                <h3 class="text-base font-display font-bold leading-tight drop-shadow-sm">¡Rifa liquidada!</h3>
                <p class="mt-0.5 truncate text-[0.6875rem] text-white/90">{{ actividadSeleccionada.descripcion }}</p>
              </div>
            </div>
            <button type="button" class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/20 touch-manipulation" aria-label="Cerrar" @click="modalGanadorRifa = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
          <div class="hidden sm:flex items-start w-full px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
            <div class="w-11 flex-shrink-0" aria-hidden="true"></div>
            <div class="flex-1 min-w-0 flex flex-col items-center text-center">
              <div class="w-[3.2rem] h-[3.2rem] bg-white/25 rounded-xl flex items-center justify-center border border-white/40 text-2xl">🏆</div>
              <h3 class="text-lg font-display font-bold mt-3 drop-shadow-sm">¡Rifa liquidada!</h3>
              <p class="text-white/90 text-xs mt-1 line-clamp-2">{{ actividadSeleccionada.descripcion }}</p>
            </div>
            <button type="button" class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/20" aria-label="Cerrar" @click="modalGanadorRifa = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
        </div>
        <!-- Cuerpo scrolleable + natiscroll -->
        <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          ref="refScrollGanadorRifa"
          class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch] p-4 sm:p-5 space-y-4"
          @scroll.passive="onScrollGanadorRifa"
        >
          <!-- Ganador / Ganadora o Gana la natillera (arriba) -->
          <div v-if="actividadSeleccionada.ganador_es_faltante" class="text-center">
            <div class="inline-flex flex-col items-center gap-2 p-4 rounded-xl bg-gradient-to-br from-natillera-50 oscuro:from-natillera-500/15 via-emerald-50/80 oscuro:via-emerald-500/10 to-teal-50 oscuro:to-teal-500/10 border-2 border-natillera-200 oscuro:border-natillera-500/30 shadow-md">
              <div class="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-br from-natillera-400 to-emerald-600 flex items-center justify-center shadow-lg ring-2 ring-natillera-200 oscuro:ring-natillera-500/30 text-2xl sm:text-3xl">🏦</div>
              <p class="font-display font-bold text-base sm:text-lg text-natillera-800 oscuro:text-natillera-300">¡Gana la natillera!</p>
              <p class="text-xs text-texto-secundario max-w-xs leading-snug">
                Este número no estaba asignado. El premio y la utilidad se suman al fondo.
              </p>
            </div>
          </div>
          <div v-else-if="actividadSeleccionada.ganador_nombre && !actividadSeleccionada.ganador_es_faltante" class="text-center w-full">
            <div class="w-full flex flex-col items-center gap-2 p-4 rounded-xl bg-gradient-to-br from-natillera-50 oscuro:from-natillera-500/15 via-emerald-50/80 oscuro:via-emerald-500/10 to-teal-50 oscuro:to-teal-500/10 border-2 border-natillera-200 oscuro:border-natillera-500/30 shadow-md">
              <div class="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-amber-100 oscuro:bg-amber-500/15 flex items-center justify-center text-2xl sm:text-3xl border-2 border-amber-300 oscuro:border-amber-500/30 shadow-lg ring-2 ring-natillera-200 oscuro:ring-natillera-500/30">🏆</div>
              <p class="text-xs font-medium text-natillera-600 oscuro:text-natillera-300">Ganador/a</p>
              <p class="font-display font-bold text-lg sm:text-xl text-natillera-800 oscuro:text-natillera-300">{{ actividadSeleccionada.ganador_nombre }}</p>
            </div>
          </div>
          <!-- Número ganador (justo después del ganador) -->
          <div v-if="actividadSeleccionada.numero_ganador != null && actividadSeleccionada.numero_ganador !== ''" class="text-center">
            <p class="text-xs font-semibold text-texto-suave uppercase tracking-wider mb-1.5">Número ganador</p>
            <div class="inline-flex items-center justify-center w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-br from-amber-100 oscuro:from-amber-500/15 to-yellow-200 oscuro:to-yellow-500/10 border-2 border-amber-300 oscuro:border-amber-500/30 shadow-md">
              <span class="text-3xl sm:text-4xl font-black text-amber-800 oscuro:text-amber-300 tracking-widest">
                {{ String(actividadSeleccionada.numero_ganador).padStart(2, '0') }}
              </span>
            </div>
          </div>
          <!-- Bloque: información del sorteo Lotería de Medellín -->
          <div v-if="actividadSeleccionada.sorteo_loteria_medellin || actividadSeleccionada.numero_completo_loteria_medellin" class="rounded-xl border-2 border-red-200 oscuro:border-red-500/30 bg-superficie-tarjeta p-3 shadow-md">
            <p class="text-red-700 oscuro:text-red-300 font-bold text-sm sm:text-base mb-2">Resultado Lotería de Medellín</p>
            <p class="text-red-600 oscuro:text-red-300 font-bold text-base mb-0.5">Sorteo {{ actividadSeleccionada.sorteo_loteria_medellin || '—' }}</p>
            <p class="text-red-600 oscuro:text-red-300 text-xs mb-2">{{ formatDateSorteoDisplay(actividadSeleccionada.fecha_juego_rifa) || '—' }}</p>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <p class="text-red-600 oscuro:text-red-300 text-xs font-semibold uppercase tracking-wider mb-1">Número</p>
                <div class="rounded-lg bg-red-600 text-white text-center py-2 px-2">
                  <span class="text-lg font-bold">{{ actividadSeleccionada.numero_completo_loteria_medellin || '—' }}</span>
                </div>
              </div>
              <div>
                <p class="text-red-600 oscuro:text-red-300 text-xs font-semibold uppercase tracking-wider mb-1">Serie</p>
                <div class="rounded-lg bg-red-600 text-white text-center py-2 px-2">
                  <span class="text-lg font-bold">{{ actividadSeleccionada.serie_loteria_medellin || '—' }}</span>
                </div>
              </div>
            </div>
          </div>
          <!-- Sin datos de ganador -->
          <div v-else-if="actividadSeleccionada.numero_ganador == null || actividadSeleccionada.numero_ganador === ''" class="text-center py-3">
            <p class="text-xs text-texto-suave italic">Datos del ganador no registrados para esta rifa.</p>
          </div>
        </div>
          <NatiscrollHint :show="hayMasGanadorRifa" />
        </div>
        <!-- Footer de acciones fijo -->
        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-3 sm:px-4 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))] space-y-2">
          <div class="flex gap-3">
            <button 
              type="button"
              @click="descargarTarjetaGanador"
              :disabled="compartiendoODescargando || !imagenGanador"
              class="btn-descargar flex-1"
            >
              <ArrowDownTrayIcon class="w-5 h-5 flex-shrink-0" />
              <span>Descargar</span>
            </button>
            <button 
              v-if="isMobile"
              type="button"
              @click="compartirGanadorWhatsApp"
              :disabled="compartiendoODescargando || !imagenGanador"
              class="btn-compartir flex-1"
            >
              <CargaBoton v-if="compartiendoODescargando" pequena />
              <IconoWhatsApp v-else class="w-5 h-5 flex-shrink-0" />
              <span>{{ compartiendoODescargando ? 'Preparando…' : 'WhatsApp' }}</span>
            </button>
          </div>
          <p v-if="!isMobile" class="text-center text-xs text-texto-suave py-1.5 px-2">
            En móvil puedes compartir por WhatsApp desde este mismo modal.
          </p>
          <!-- Solo en desarrollo: revertir liquidación para pruebas -->
          <button 
            v-if="isDev && !soloLectura"
            type="button"
            @click="revertirLiquidacionRifa"
            :disabled="revertiendoLiquidacion"
            class="w-full px-4 py-2.5 text-sm font-medium rounded-xl border-2 border-amber-400 bg-amber-50 oscuro:bg-amber-500/15 text-amber-800 oscuro:text-amber-300 hover:bg-amber-100 oscuro:hover:bg-amber-500/15 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            {{ revertiendoLiquidacion ? 'Revirtiendo...' : 'Revertir liquidación (solo dev)' }}
          </button>
        </div>
    </ModalWrapper>
    <!-- Modal Desglose valores pagados (rifa liquidada) -->
    <ModalWrapper
      :show="!!actividadParaDesglosePagos"
      :z-index="50"
      align="bottom"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="28rem"
      @close="actividadParaDesglosePagos = null"
    >
        <!-- Cabecera marca compacta: móvil = fila; sm+ = icono arriba + textos centrados; X por flex -->
        <div class="relative w-full flex-shrink-0 bg-[#1B5E37] text-white overflow-hidden">
          <div class="sm:hidden flex min-h-[4.2rem] items-center gap-2 pb-3 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <div class="w-10 h-10 flex-shrink-0 rounded-xl border border-white/25 bg-white/15 flex items-center justify-center">
                <CurrencyDollarIcon class="w-5 h-5 text-white" />
              </div>
              <div class="min-w-0 flex-1">
                <h3 class="truncate text-base font-display font-bold leading-tight">{{ actividadParaDesglosePagos?.descripcion }}</h3>
                <p class="mt-0.5 truncate text-[0.6875rem] text-white/90">Miembros que pagaron</p>
              </div>
            </div>
            <button type="button" class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 touch-manipulation" aria-label="Cerrar" @click="actividadParaDesglosePagos = null">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
          <div class="hidden sm:flex items-start w-full px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
            <div class="w-11 flex-shrink-0" aria-hidden="true"></div>
            <div class="flex-1 min-w-0 flex flex-col items-center text-center">
              <div class="w-[3.2rem] h-[3.2rem] bg-white/15 rounded-xl flex items-center justify-center border border-white/25">
                <CurrencyDollarIcon class="w-6 h-6 text-white" />
              </div>
              <h3 class="text-lg font-display font-bold mt-3 line-clamp-2">{{ actividadParaDesglosePagos?.descripcion }}</h3>
              <p class="text-white/90 text-xs mt-1">Miembros que pagaron</p>
            </div>
            <button type="button" class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15" aria-label="Cerrar" @click="actividadParaDesglosePagos = null">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
        </div>
        <!-- Cuerpo scrolleable + natiscroll -->
        <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          ref="refScrollDesglose"
          class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch] p-4 sm:p-5"
          @scroll.passive="onScrollDesglose"
        >
        <!--
          Safari (< 17) ignora `sticky` en <thead>: va en cada <th>. Y un ancestro con
          overflow:hidden se vuelve el contenedor del sticky y no lo deja pegarse: donde hay
          overflow:clip (recorta igual sin crear contenedor de scroll) se usa ese.
        -->
        <div class="border border-borde rounded-xl overflow-hidden supports-[overflow:clip]:overflow-clip">
          <table class="w-full text-sm">
            <thead class="bg-superficie-hundida">
              <tr>
                <th class="sticky top-0 z-[1] bg-superficie-hundida w-12 text-center py-2.5 px-2 font-semibold text-texto-medio">Nº</th>
                <th class="sticky top-0 z-[1] bg-superficie-hundida text-left py-2.5 px-3 font-semibold text-texto-medio">Nombre del socio</th>
                <th class="sticky top-0 z-[1] bg-superficie-hundida text-right py-2.5 px-3 font-semibold text-texto-medio">Valor pagado</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(p, i) in (actividadParaDesglosePagos?.valores_pagados_rifa || [])"
                :key="i"
                :class="i % 2 === 0 ? 'bg-superficie-tarjeta' : 'bg-superficie-suave/80'"
                class="border-b border-borde-suave"
              >
                <td class="py-2 px-2 text-center text-texto-suave font-medium">{{ i + 1 }}</td>
                <td class="py-2 px-3 text-texto">{{ p.nombre }}</td>
                <td class="py-2 px-3 text-right font-medium text-green-700 oscuro:text-green-300">${{ formatMoney(p.valor_pagado) }}</td>
              </tr>
              <tr v-if="!(actividadParaDesglosePagos?.valores_pagados_rifa || []).length" class="bg-superficie-tarjeta">
                <td colspan="3" class="py-6 px-3 text-center text-texto-suave">No hay registros de pagos.</td>
              </tr>
            </tbody>
            <tfoot v-if="(actividadParaDesglosePagos?.valores_pagados_rifa || []).length > 0" class="bg-emerald-50 oscuro:bg-emerald-500/15 border-t-2 border-emerald-200 oscuro:border-emerald-500/30">
              <tr>
                <td class="py-2.5 px-2"></td>
                <td class="py-2.5 px-3 font-bold text-texto">Total</td>
                <td class="py-2.5 px-3 text-right font-bold text-emerald-700 oscuro:text-emerald-300">
                  ${{ formatMoney((actividadParaDesglosePagos?.valores_pagados_rifa || []).reduce((s, p) => s + (p.valor_pagado || 0), 0)) }}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        </div>
          <NatiscrollHint :show="hayMasDesglose" />
        </div>
        <!-- Footer de acciones fijo -->
        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-4 sm:px-5 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
          <button type="button" @click="actividadParaDesglosePagos = null" class="btn-modal-primary w-full">
            Cerrar
          </button>
        </div>
    </ModalWrapper>
    <!-- Modal Por pagar (rifa liquidada): quién falta y quién ya pagó. Va aparte del
         comprobante del ganador, que es lo que se descarga y comparte con el grupo. -->
    <ModalWrapper
      :show="!!actividadParaPorPagar"
      :z-index="50"
      align="bottom"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="28rem"
      @close="actividadParaPorPagar = null"
    >
        <!-- Cabecera marca compacta: móvil = fila; sm+ = icono arriba + textos centrados; X por flex -->
        <div class="relative w-full flex-shrink-0 bg-[#1B5E37] text-white overflow-hidden">
          <div class="sm:hidden flex min-h-[4.2rem] items-center gap-2 pb-3 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <div class="w-10 h-10 flex-shrink-0 rounded-xl border border-white/25 bg-white/15 flex items-center justify-center">
                <UsersIcon class="w-5 h-5 text-white" />
              </div>
              <div class="min-w-0 flex-1">
                <h3 class="truncate text-base font-display font-bold leading-tight">{{ actividadParaPorPagar?.descripcion }}</h3>
                <p class="mt-0.5 truncate text-[0.6875rem] text-white/90">Pagos de la rifa</p>
              </div>
            </div>
            <button type="button" class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 touch-manipulation" aria-label="Cerrar" @click="actividadParaPorPagar = null">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
          <div class="hidden sm:flex items-start w-full px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
            <div class="w-11 flex-shrink-0" aria-hidden="true"></div>
            <div class="flex-1 min-w-0 flex flex-col items-center text-center">
              <div class="w-[3.2rem] h-[3.2rem] bg-white/15 rounded-xl flex items-center justify-center border border-white/25">
                <UsersIcon class="w-6 h-6 text-white" />
              </div>
              <h3 class="text-lg font-display font-bold mt-3 line-clamp-2">{{ actividadParaPorPagar?.descripcion }}</h3>
              <p class="text-white/90 text-xs mt-1">Pagos de la rifa</p>
            </div>
            <button type="button" class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15" aria-label="Cerrar" @click="actividadParaPorPagar = null">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
        </div>
        <!-- Cuerpo scrolleable + natiscroll -->
        <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          ref="refScrollPorPagar"
          class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch] p-4 sm:p-5"
          @scroll.passive="onScrollPorPagar"
        >
          <p v-if="!cargandoPagosRifaLiquidada && saldoPendienteRifa > 0" class="mb-3 text-sm text-texto-secundario">
            Faltan <span class="font-bold text-red-600 oscuro:text-red-300">${{ formatMoney(saldoPendienteRifa) }}</span> por pagar.
          </p>
          <CargaCaja v-if="cargandoPagosRifaLiquidada" texto="Cargando pagos de la rifa" />
          <p v-else-if="pagosRifaLiquidada.length === 0" class="text-xs text-texto-suave italic py-2">No hay números asignados en esta rifa.</p>
          <template v-else>
            <div class="grid grid-cols-2 gap-1 p-1 rounded-xl bg-superficie-hundida mb-2" role="tablist">
              <button
                type="button"
                role="tab"
                :aria-selected="vistaPagosRifa === 'faltan'"
                class="min-h-[44px] rounded-lg text-sm font-semibold transition-colors touch-manipulation"
                :class="vistaPagosRifa === 'faltan' ? 'bg-superficie-tarjeta text-red-700 oscuro:text-red-300 shadow-sm' : 'text-texto-secundario'"
                @click="vistaPagosRifa = 'faltan'"
              >
                Faltan ({{ faltanPagarRifa.length }})
              </button>
              <button
                type="button"
                role="tab"
                :aria-selected="vistaPagosRifa === 'pagaron'"
                class="min-h-[44px] rounded-lg text-sm font-semibold transition-colors touch-manipulation"
                :class="vistaPagosRifa === 'pagaron' ? 'bg-superficie-tarjeta text-emerald-700 oscuro:text-emerald-300 shadow-sm' : 'text-texto-secundario'"
                @click="vistaPagosRifa = 'pagaron'"
              >
                Pagaron ({{ yaPagaronRifa.length }})
              </button>
            </div>
            <ul class="divide-y divide-borde-suave">
              <li
                v-for="p in (vistaPagosRifa === 'faltan' ? faltanPagarRifa : yaPagaronRifa)"
                :key="p.clave"
                class="flex items-center gap-3 py-2"
              >
                <div class="min-w-0 flex-1">
                  <p class="text-sm font-medium text-texto truncate">{{ p.nombre }}</p>
                  <p v-if="p.numeros.length" class="text-xs text-texto-suave truncate">Nº {{ p.numeros.join(', ') }}</p>
                </div>
                <div class="text-right flex-shrink-0">
                  <template v-if="p.saldo > 0">
                    <p class="text-sm font-bold text-red-600 oscuro:text-red-300">${{ formatMoney(p.saldo) }}</p>
                    <p v-if="p.valorPagado > 0" class="text-[0.6875rem] text-texto-suave">abonó ${{ formatMoney(p.valorPagado) }}</p>
                  </template>
                  <p v-else class="text-sm font-bold text-emerald-700 oscuro:text-emerald-300">${{ formatMoney(p.valorPagado) }}</p>
                </div>
              </li>
            </ul>
            <p
              v-if="(vistaPagosRifa === 'faltan' ? faltanPagarRifa : yaPagaronRifa).length === 0"
              class="text-xs text-texto-suave italic py-2 text-center"
            >
              {{ vistaPagosRifa === 'faltan' ? 'Todos pagaron.' : 'Nadie ha pagado todavía.' }}
            </p>
          </template>
        </div>
          <NatiscrollHint :show="hayMasPorPagar" />
        </div>
        <!-- Footer de acciones fijo -->
        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-4 sm:px-5 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
          <button type="button" @click="actividadParaPorPagar = null" class="btn-modal-primary w-full">
            Cerrar
          </button>
        </div>
    </ModalWrapper>
    <!-- Modal Editar actividad: descripción, observación y los valores que admite su estado
         (ingresos y gastos si está finalizada; fecha límite y valor por socio si está en curso).
         Sustituye al antiguo «Registrar gastos», que solo editaba los gastos. -->
    <ModalWrapper
      :show="!!(modalEditarActividad && actividadEnEdicion)"
      :z-index="50"
      align="bottom"
      :persistent="true"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="28rem"
      @close="cerrarEditarActividad"
    >
        <!-- Cabecera marca compacta: móvil = fila; sm+ = icono arriba + textos centrados; X por flex -->
        <div class="relative w-full flex-shrink-0 bg-[#1B5E37] text-white overflow-hidden">
          <div class="sm:hidden flex min-h-[4.2rem] items-center gap-2 pb-3 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <div class="w-10 h-10 flex-shrink-0 rounded-xl border border-white/25 bg-white/15 flex items-center justify-center">
                <PencilSquareIcon class="w-5 h-5 text-white" />
              </div>
              <div class="min-w-0 flex-1">
                <h3 class="text-base font-display font-bold leading-tight">Editar actividad</h3>
                <p class="mt-0.5 truncate text-[0.6875rem] text-white/90">{{ actividadEnEdicion?.descripcion }}</p>
              </div>
            </div>
            <button type="button" class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 touch-manipulation" aria-label="Cerrar" @click="cerrarEditarActividad">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
          <div class="hidden sm:flex items-start w-full px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
            <div class="w-11 flex-shrink-0" aria-hidden="true"></div>
            <div class="flex-1 min-w-0 flex flex-col items-center text-center">
              <div class="w-[3.2rem] h-[3.2rem] bg-white/15 rounded-xl flex items-center justify-center border border-white/25">
                <PencilSquareIcon class="w-6 h-6 text-white" />
              </div>
              <h3 class="text-lg font-display font-bold mt-3">Editar actividad</h3>
              <p class="text-white/90 text-xs mt-1 line-clamp-2">{{ actividadEnEdicion?.descripcion }}</p>
            </div>
            <button type="button" class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15" aria-label="Cerrar" @click="cerrarEditarActividad">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
        </div>
        <!-- Cuerpo scrolleable + natiscroll -->
        <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          ref="refScrollEditarActividad"
          class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch] p-4 sm:p-6 space-y-4"
          @scroll.passive="onScrollEditarActividad"
        >
          <div>
            <label for="edicion-descripcion" class="block text-sm font-medium text-texto-secundario mb-1.5">Descripción</label>
            <input
              id="edicion-descripcion"
              v-model="formEdicion.descripcion"
              type="text"
              maxlength="200"
              class="w-full rounded-xl border-2 border-borde bg-superficie-tarjeta px-3 py-3 text-base text-texto outline-none transition-colors focus:border-natillera-400 focus:ring-2 focus:ring-natillera-500/40"
            />
          </div>

          <!-- Finalizada: ingresos y gastos (en rifa, recaudado y premio); la utilidad se recalcula -->
          <template v-if="edicionEsLiquidada">
            <div class="grid gap-3" :class="edicionSinPremio ? 'grid-cols-1' : 'grid-cols-2'">
              <div>
                <label class="block text-sm font-medium text-texto-secundario mb-1.5">{{ edicionEsRifaLiquidada ? 'Recaudado' : 'Ingresos' }}</label>
                <div class="flex items-center border-2 border-borde rounded-xl bg-superficie-tarjeta focus-within:ring-2 focus-within:ring-natillera-500/40 focus-within:border-natillera-400 transition-colors">
                  <span class="pl-3 flex-shrink-0 text-texto-tenue font-semibold pointer-events-none">$</span>
                  <input
                    :value="formatMilesInput(formEdicion.ingresos)"
                    @input="formEdicion.ingresos = parseMilesInput($event.target.value)"
                    type="text"
                    inputmode="decimal"
                    pattern="[0-9.]*"
                    placeholder="0"
                    aria-label="Ingresos"
                    class="flex-1 min-w-0 py-3 px-2 bg-transparent text-base font-semibold text-texto outline-none border-none focus:ring-0"
                  />
                </div>
              </div>
              <div v-if="!edicionSinPremio">
                <label class="block text-sm font-medium text-texto-secundario mb-1.5">{{ edicionEsRifaLiquidada ? 'Premio' : 'Gastos' }}</label>
                <div class="flex items-center border-2 border-borde rounded-xl bg-superficie-tarjeta focus-within:ring-2 focus-within:ring-natillera-500/40 focus-within:border-natillera-400 transition-colors">
                  <span class="pl-3 flex-shrink-0 text-texto-tenue font-semibold pointer-events-none">$</span>
                  <input
                    :value="formatMilesInput(formEdicion.gastos)"
                    @input="formEdicion.gastos = parseMilesInput($event.target.value)"
                    type="text"
                    inputmode="decimal"
                    pattern="[0-9.]*"
                    placeholder="0"
                    :aria-label="edicionEsRifaLiquidada ? 'Premio' : 'Gastos'"
                    class="flex-1 min-w-0 py-3 px-2 bg-transparent text-base font-semibold text-texto outline-none border-none focus:ring-0"
                  />
                </div>
              </div>
            </div>
            <div class="rounded-xl border-2 px-4 py-3" :class="utilidadEdicionPreview >= 0 ? 'border-violet-200 oscuro:border-violet-500/30 bg-violet-50/60 oscuro:bg-violet-500/15' : 'border-rose-200 oscuro:border-rose-500/30 bg-rose-50/60 oscuro:bg-rose-500/15'">
              <p class="text-sm text-texto-secundario font-medium mb-0.5">Utilidad</p>
              <p class="font-display font-extrabold text-2xl leading-none" :class="utilidadEdicionPreview >= 0 ? 'text-violet-600 oscuro:text-violet-300' : 'text-rose-600 oscuro:text-rose-300'">
                ${{ formatMoney(utilidadEdicionPreview) }}
              </p>
            </div>
          </template>

            <div v-if="edicionEsRifaLiquidada && !edicionSinPremio">
              <p class="block text-sm font-medium text-texto-secundario mb-1.5">Premio pagado en</p>
              <div class="flex gap-2" role="radiogroup" aria-label="Forma de pago del premio">
                <button
                  v-for="op in opcionesFormaPagoPremio"
                  :key="op.valor"
                  type="button"
                  role="radio"
                  :aria-checked="formEdicion.formaPagoPremio === op.valor"
                  @click="formEdicion.formaPagoPremio = op.valor"
                  :class="[
                    'flex-1 min-h-[44px] p-3 rounded-xl border-2 transition-all text-sm font-medium touch-manipulation',
                    formEdicion.formaPagoPremio === op.valor
                      ? op.claseActiva
                      : 'border-borde bg-superficie-tarjeta text-texto-secundario hover:border-borde-fuerte'
                  ]"
                >
                  {{ op.texto }}
                </button>
              </div>
            </div>
            <p v-if="edicionSinPremio" class="-mt-1 text-xs text-texto-suave leading-snug">
              El número ganador no se vendió: el premio quedó en la natillera y la utilidad es todo lo recaudado.
            </p>

          <!-- En curso: fecha límite y, si todos tienen el mismo valor, el valor por socio -->
          <template v-if="edicionEnCurso">
            <div>
              <label for="edicion-fecha-limite" class="block text-sm font-medium text-texto-secundario mb-1.5">Fecha límite de pago</label>
              <input
                id="edicion-fecha-limite"
                v-model="formEdicion.fechaLimitePago"
                type="date"
                class="w-full min-h-[3rem] rounded-xl border-2 border-borde bg-superficie-tarjeta px-3 py-2.5 text-base text-texto outline-none transition-colors focus:border-natillera-400 focus:ring-2 focus:ring-natillera-500/40"
              />
            </div>
            <div v-if="edicionPermiteValorSocio">
              <CargaCaja v-if="cargandoSociosEdicion" texto="Cargando valores" />
              <template v-else-if="valorUniformeEdicion !== null">
                <label class="block text-sm font-medium text-texto-secundario mb-1.5">Valor por socio</label>
                <div class="flex items-center border-2 border-borde rounded-xl bg-superficie-tarjeta focus-within:ring-2 focus-within:ring-natillera-500/40 focus-within:border-natillera-400 transition-colors">
                  <span class="pl-3 flex-shrink-0 text-texto-tenue font-semibold pointer-events-none">$</span>
                  <input
                    :value="formatMilesInput(formEdicion.valorPorSocio)"
                    @input="formEdicion.valorPorSocio = parseMilesInput($event.target.value)"
                    type="text"
                    inputmode="decimal"
                    pattern="[0-9.]*"
                    placeholder="0"
                    aria-label="Valor por socio"
                    class="flex-1 min-w-0 py-3 px-2 bg-transparent text-base font-semibold text-texto outline-none border-none focus:ring-0"
                  />
                </div>
                <p class="text-xs text-texto-suave mt-1.5">
                  Se aplica a los {{ sociosEdicion.length }} socios. Lo que ya pagaron se conserva.
                </p>
              </template>
              <p v-else class="rounded-xl bg-slate-50 oscuro:bg-superficie-suave border border-slate-100 oscuro:border-borde-suave px-3 py-2.5 text-xs text-texto-suave leading-snug">
                Cada socio tiene un valor distinto, así que el valor por socio no se edita en bloque.
              </p>
            </div>
          </template>

          <div>
            <label for="edicion-observacion" class="block text-sm font-medium text-texto-secundario mb-1.5">
              Observación <span class="font-normal text-texto-tenue">(opcional)</span>
            </label>
            <textarea
              id="edicion-observacion"
              v-model="formEdicion.observacion"
              rows="3"
              maxlength="500"
              placeholder="Se verá en la tarjeta de la actividad"
              class="w-full resize-none rounded-xl border-2 border-borde bg-superficie-tarjeta px-3 py-2.5 text-base text-texto outline-none transition-colors focus:border-natillera-400 focus:ring-2 focus:ring-natillera-500/40"
            ></textarea>
            <p class="mt-1 text-right text-[11px] tabular-nums text-texto-tenue">{{ (formEdicion.observacion || '').length }}/500</p>
          </div>
        </div>
          <NatiscrollHint :show="hayMasEditarActividad" />
        </div>
        <!-- Footer de acciones fijo -->
        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-4 sm:px-6 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
          <div class="flex gap-3">
            <button type="button" @click="cerrarEditarActividad" class="btn-modal-secondary flex-1">Cancelar</button>
            <button type="button" @click="guardarEdicionActividad" :disabled="guardandoEdicion || cargandoSociosEdicion" class="btn-modal-primary flex-1 inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
              <CargaBoton v-if="guardandoEdicion" pequena />
              <span>{{ guardandoEdicion ? 'Guardando…' : 'Guardar' }}</span>
            </button>
          </div>
        </div>
    </ModalWrapper>
    <!-- Modal Ver ganadores (grupo de rifas) -->
    <ModalWrapper
      :show="!!grupoGanadoresSeleccionado"
      :z-index="50"
      align="bottom"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-lg max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="32rem"
      @close="grupoGanadoresSeleccionado = null"
    >
        <!-- Cabecera celebración (dorado, excepción temática). Compacta móvil-fila / desktop-columna; X por flex -->
        <!-- tema-fijo: cabecera dorada de ganadores, igual en los dos modos (como el verde de marca) -->
        <div class="relative w-full flex-shrink-0 bg-gradient-to-br from-[#F5CB5C] via-[#E0A620] to-[#BE870F] text-white overflow-hidden">
          <div class="sm:hidden flex min-h-[4.2rem] items-center gap-2 pb-3 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <div class="w-10 h-10 flex-shrink-0 rounded-xl border border-white/40 bg-white/25 flex items-center justify-center text-lg">🏆</div>
              <div class="min-w-0 flex-1">
                <h3 class="text-base font-display font-bold leading-tight">Ganadores del grupo</h3>
                <p class="mt-0.5 truncate text-[0.6875rem] text-white/90">{{ (grupoGanadoresSeleccionado?.actividades || []).filter(a => a.tipo === 'rifa').length }} rifa{{ (grupoGanadoresSeleccionado?.actividades || []).filter(a => a.tipo === 'rifa').length !== 1 ? 's' : '' }} · {{ grupoGanadoresSeleccionado?.descripcionBase }}</p>
              </div>
            </div>
            <button type="button" class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/20 touch-manipulation" aria-label="Cerrar" @click="grupoGanadoresSeleccionado = null">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
          <div class="hidden sm:flex items-start w-full px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
            <div class="w-11 flex-shrink-0" aria-hidden="true"></div>
            <div class="flex-1 min-w-0 flex flex-col items-center text-center">
              <div class="w-[3.2rem] h-[3.2rem] bg-white/25 rounded-xl flex items-center justify-center border border-white/40 text-2xl">🏆</div>
              <h3 class="text-lg font-display font-bold mt-3">Ganadores del grupo</h3>
              <p class="text-white/90 text-xs mt-1 line-clamp-2">{{ (grupoGanadoresSeleccionado?.actividades || []).filter(a => a.tipo === 'rifa').length }} rifa{{ (grupoGanadoresSeleccionado?.actividades || []).filter(a => a.tipo === 'rifa').length !== 1 ? 's' : '' }} · {{ grupoGanadoresSeleccionado?.descripcionBase }}</p>
            </div>
            <button type="button" class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/20" aria-label="Cerrar" @click="grupoGanadoresSeleccionado = null">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
        </div>
        <!-- Lista scrolleable + natiscroll -->
        <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          ref="refScrollGanadoresGrupo"
          class="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch] p-3 sm:p-4 space-y-2.5 min-h-0"
          @scroll.passive="onScrollGanadoresGrupo"
        >
          <div v-if="!(grupoGanadoresSeleccionado?.actividades || []).filter(a => a.tipo === 'rifa').length" class="text-center py-8 text-texto-suave text-sm">No hay rifas en este grupo.</div>
          <template v-else v-for="actividad in (grupoGanadoresSeleccionado?.actividades || []).filter(a => a.tipo === 'rifa')" :key="actividad.id">
            <div class="rounded-xl border border-[#E7C877]/70 oscuro:border-amber-500/30 bg-[#FCF6E3]/70 oscuro:bg-amber-500/15 overflow-hidden">
              <div class="px-3 py-2 border-b border-[#EAD79B]/70 oscuro:border-amber-500/30">
                <p class="text-sm font-semibold text-texto line-clamp-2">{{ actividad.descripcion }}</p>
              </div>
              <div class="px-3 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
                <!-- Info ganador / estado (arriba en móvil, izquierda en desktop) -->
                <div class="min-w-0 flex-1 flex items-center gap-2">
                  <template v-if="actividad.estado !== 'liquidada'">
                    <span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse flex-shrink-0"></span>
                    <span class="text-sm text-slate-500 oscuro:text-texto-suave">Pendiente de liquidar</span>
                  </template>
                  <template v-else-if="actividad.numero_ganador == null || actividad.numero_ganador === ''">
                    <span class="text-sm text-slate-500 oscuro:text-texto-suave italic">Datos del ganador no registrados</span>
                  </template>
                  <template v-else>
                    <div v-if="actividad.ganador_es_faltante" class="w-9 h-9 rounded-lg bg-natillera-200 oscuro:bg-natillera-500/25 flex items-center justify-center text-base flex-shrink-0">🏦</div>
                    <img v-else :src="getAvatarUrl(actividad.ganador_nombre || '', actividad.ganador_socio_natillera?.socio?.avatar_seed, actividad.ganador_socio_natillera?.socio?.avatar_style || 'adventurer')" :alt="actividad.ganador_nombre" class="w-9 h-9 rounded-full ring-2 ring-[#E7C877] oscuro:ring-amber-500/40 object-cover flex-shrink-0" />
                    <div class="min-w-0">
                      <span class="text-xs px-1.5 py-0.5 rounded bg-[#EAD79B]/80 oscuro:bg-amber-500/25 text-[#8A6A12] oscuro:text-amber-300 font-bold">Nº {{ String(actividad.numero_ganador).padStart(2, '0') }}</span>
                      <p class="text-sm font-semibold text-texto truncate mt-0.5">{{ actividad.ganador_es_faltante ? '¡Gana la natillera!' : (actividad.ganador_nombre || 'Desconocido') }}</p>
                    </div>
                  </template>
                </div>
                <!-- Resultados R/E/N (full width en móvil, a la derecha en desktop) -->
                <div v-if="actividad.estado === 'liquidada' && ((actividad.ingresos ?? 0) || (actividad.gastos ?? 0) || (actividad.utilidad ?? 0))" class="grid grid-cols-3 gap-2 text-center w-full sm:w-auto sm:shrink-0">
                  <div class="rounded-lg bg-emerald-50 oscuro:bg-emerald-500/15 border border-emerald-200/70 oscuro:border-emerald-500/30 py-1.5 px-2">
                    <p class="text-[10px] font-semibold text-emerald-600 oscuro:text-emerald-300 uppercase">Recogido</p>
                    <p class="text-xs font-bold text-texto">${{ formatMoney(actividad.ingresos || 0) }}</p>
                  </div>
                  <div class="rounded-lg bg-[#FCF6E3] oscuro:bg-amber-500/15 border border-[#E7C877]/70 oscuro:border-amber-500/30 py-1.5 px-2">
                    <p class="text-[10px] font-semibold text-[#B7860E] oscuro:text-amber-300 uppercase">Entregado</p>
                    <p class="text-xs font-bold text-texto">${{ formatMoney(actividad.gastos || 0) }}</p>
                  </div>
                  <div class="rounded-lg bg-natillera-50 oscuro:bg-natillera-500/15 border border-natillera-200/70 oscuro:border-natillera-500/30 py-1.5 px-2">
                    <p class="text-[10px] font-semibold text-natillera-600 oscuro:text-natillera-300 uppercase">Natillera</p>
                    <p class="text-xs font-bold text-natillera-700 oscuro:text-natillera-300">${{ formatMoney(actividad.utilidad || 0) }}</p>
                  </div>
                </div>
              </div>
            </div>
          </template>
        </div>
          <NatiscrollHint :show="hayMasGanadoresGrupo" />
        </div>
        <!-- Totalizador -->
        <div v-if="(grupoGanadoresSeleccionado?.actividades || []).filter(a => a.tipo === 'rifa' && a.estado === 'liquidada').length" class="flex-shrink-0 border-t border-[#E7C877]/50 oscuro:border-amber-500/30 bg-[#FCF6E3]/80 oscuro:bg-amber-500/15 px-3 py-3">
          <p class="text-[10px] font-bold text-[#8A6A12] oscuro:text-amber-300 uppercase tracking-wider mb-2">Totales (rifas liquidadas)</p>
          <div class="grid grid-cols-3 gap-2">
            <div class="rounded-xl bg-emerald-50 oscuro:bg-emerald-500/15 border border-emerald-200/70 oscuro:border-emerald-500/30 px-2 py-2 text-center">
              <p class="text-[10px] font-bold text-emerald-600 oscuro:text-emerald-300 uppercase">Recogido</p>
              <p class="text-sm font-bold text-texto-fuerte">${{ formatMoney(totalesGanadoresGrupo.recogido) }}</p>
            </div>
            <div class="rounded-xl bg-[#FCF6E3] oscuro:bg-amber-500/15 border border-[#E7C877]/70 oscuro:border-amber-500/30 px-2 py-2 text-center">
              <p class="text-[10px] font-bold text-[#B7860E] oscuro:text-amber-300 uppercase">Entregado</p>
              <p class="text-sm font-bold text-texto-fuerte">${{ formatMoney(totalesGanadoresGrupo.entregado) }}</p>
            </div>
            <div class="rounded-xl bg-natillera-50 oscuro:bg-natillera-500/15 border border-natillera-200/70 oscuro:border-natillera-500/30 px-2 py-2 text-center">
              <p class="text-[10px] font-bold text-natillera-600 oscuro:text-natillera-300 uppercase">Natillera</p>
              <p class="text-sm font-bold text-natillera-700 oscuro:text-natillera-300">${{ formatMoney(totalesGanadoresGrupo.natillera) }}</p>
            </div>
          </div>
        </div>
        <!-- Footer de acciones fijo -->
        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-3 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
          <button type="button" @click="grupoGanadoresSeleccionado = null" class="btn-modal-primary w-full">
            Cerrar
          </button>
        </div>
    </ModalWrapper>
    <!-- Modal de venta de rifa -->
    <ModalWrapper
      :show="!!modalVentaRifa"
      :z-index="50"
      align="bottom"
      :persistent="true"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="28rem"
      @close="modalVentaRifa = false"
    >
        <!-- Cabecera marca compacta: móvil = fila; sm+ = icono arriba + textos centrados; X por flex -->
        <div class="relative w-full flex-shrink-0 bg-[#1B5E37] text-white overflow-hidden">
          <div class="sm:hidden flex min-h-[4.2rem] items-center gap-2 pb-3 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <div class="w-10 h-10 flex-shrink-0 rounded-xl border border-white/25 bg-white/15 flex items-center justify-center">
                <TicketIcon class="w-5 h-5 text-white" />
              </div>
              <div class="min-w-0 flex-1">
                <h3 class="text-base font-display font-bold leading-tight">Registrar Venta</h3>
                <p class="mt-0.5 truncate text-[0.6875rem] text-white/90">Número: {{ formVentaRifa.numero }}</p>
              </div>
            </div>
            <button type="button" class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 touch-manipulation" aria-label="Cerrar" @click="modalVentaRifa = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
          <div class="hidden sm:flex items-start w-full px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
            <div class="w-11 flex-shrink-0" aria-hidden="true"></div>
            <div class="flex-1 min-w-0 flex flex-col items-center text-center">
              <div class="w-[3.2rem] h-[3.2rem] bg-white/15 rounded-xl flex items-center justify-center border border-white/25">
                <TicketIcon class="w-6 h-6 text-white" />
              </div>
              <h3 class="text-lg font-display font-bold mt-3">Registrar Venta</h3>
              <p class="text-white/90 text-xs mt-1">Número: {{ formVentaRifa.numero }}</p>
            </div>
            <button type="button" class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15" aria-label="Cerrar" @click="modalVentaRifa = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
        </div>
        <!-- Cuerpo scrolleable + natiscroll -->
        <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          ref="refScrollVentaRifa"
          class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch] p-4 sm:p-6 space-y-4"
          @scroll.passive="onScrollVentaRifa"
        >
          <div>
            <label class="label">Nombre del comprador *</label>
            <input 
              v-model="formVentaRifa.nombreComprador"
              type="text" 
              class="input-field"
              placeholder="Ej: Juan Pérez"
              required
            />
          </div>
          <div>
            <label class="label">Teléfono del comprador</label>
            <input 
              v-model="formVentaRifa.telefonoComprador"
              type="text" 
              class="input-field"
              placeholder="Ej: 3001234567"
            />
          </div>
          <div class="relative" data-socio-desplegable>
            <label class="label">Socio vendedor *</label>
            <div class="relative">
              <!-- Botón del desplegable -->
              <button
                @click="desplegableSocioAbierto = !desplegableSocioAbierto"
                type="button"
                class="w-full px-4 py-3 pr-10 rounded-xl border-2 border-borde bg-superficie-tarjeta text-texto font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-natillera-500 focus:border-natillera-500 hover:border-borde-fuerte cursor-pointer flex items-center gap-3 text-left"
                :class="formVentaRifa.socioVendedor ? '' : 'text-texto-tenue'"
              >
                <template v-if="formVentaRifa.socioVendedor">
                  <img
                    :src="getAvatarUrl(socios.find(s => s.id === formVentaRifa.socioVendedor)?.socio?.nombre || '', socios.find(s => s.id === formVentaRifa.socioVendedor)?.socio?.avatar_seed, socios.find(s => s.id === formVentaRifa.socioVendedor)?.socio?.avatar_style)"
                    :alt="socios.find(s => s.id === formVentaRifa.socioVendedor)?.socio?.nombre || ''"
                    class="w-8 h-8 rounded-lg border-2 border-borde object-cover flex-shrink-0"
                  />
                  <span class="flex-1">{{ socios.find(s => s.id === formVentaRifa.socioVendedor)?.socio?.nombre || 'Sin nombre' }}</span>
                </template>
                <template v-else>
                  <div class="w-8 h-8 rounded-lg bg-superficie-hundida border-2 border-borde flex items-center justify-center flex-shrink-0">
                    <svg class="w-5 h-5 text-texto-tenue" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                  <span class="flex-1">Seleccione un socio</span>
                </template>
                <svg 
                  class="w-5 h-5 text-texto-tenue flex-shrink-0 transition-transform duration-200"
                  :class="desplegableSocioAbierto ? 'rotate-180' : ''"
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                >
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              <!-- Lista desplegable -->
              <div
                v-if="desplegableSocioAbierto"
                class="absolute z-50 w-full mt-2 bg-superficie-tarjeta rounded-xl border-2 border-borde shadow-xl max-h-64 overflow-y-auto"
                @click.stop
              >
                <div class="p-2">
                  <div
                    v-for="socio in socios"
                    :key="socio.id"
                    @click="formVentaRifa.socioVendedor = socio.id; desplegableSocioAbierto = false"
                    class="flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all hover:bg-natillera-50 oscuro:hover:bg-natillera-500/15 hover:border-natillera-200 oscuro:hover:border-natillera-500/30 border-2"
                    :class="formVentaRifa.socioVendedor === socio.id ? 'bg-natillera-50 oscuro:bg-natillera-500/15 border-natillera-300 oscuro:border-natillera-500/30' : 'border-transparent'"
                  >
                    <img
                      :src="getAvatarUrl(socio.socio?.nombre || '', socio.socio?.avatar_seed, socio.socio?.avatar_style)"
                      :alt="socio.socio?.nombre || ''"
                      class="w-10 h-10 rounded-lg border-2 border-borde object-cover flex-shrink-0"
                    />
                    <div class="flex-1 min-w-0">
                      <p class="font-semibold text-texto truncate">{{ socio.socio?.nombre || 'Sin nombre' }}</p>
                      <p class="text-xs text-texto-suave truncate">{{ socio.socio?.telefono || '' }}</p>
                    </div>
                    <div
                      v-if="formVentaRifa.socioVendedor === socio.id"
                      class="w-6 h-6 bg-natillera-500 rounded-full flex items-center justify-center flex-shrink-0 shadow-sm"
                    >
                      <svg
                        class="w-4 h-4 text-white"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                        stroke-width="3"
                      >
                        <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div>
            <label class="label">Valor de la venta *</label>
            <div class="relative">
              <div class="absolute left-4 top-1/2 -translate-y-1/2 text-texto-suave font-semibold text-lg z-10">
                $
              </div>
              <input 
                :value="formatNumberWithSeparator(formVentaRifa.valor)"
                @input="handleVentaRifaValorInput($event)"
                type="text" 
                inputmode="decimal"
                class="input-field pl-10 text-lg font-semibold"
                placeholder="50.000"
                pattern="[0-9.]*"
                required
              />
            </div>
          </div>
          <!-- Checkbox para indicar si ya pagó -->
          <div class="flex items-center gap-3 p-4 bg-gradient-to-r from-emerald-50 oscuro:from-emerald-500/15 to-green-50 oscuro:to-green-500/10 rounded-xl border-2 border-emerald-200 oscuro:border-emerald-500/30 hover:border-emerald-300 oscuro:hover:border-emerald-500/30 transition-all">
            <label class="flex items-center gap-3 cursor-pointer flex-1 group">
              <!-- Checkbox personalizado circular -->
              <div class="relative flex-shrink-0">
                <input 
                  type="checkbox" 
                  v-model="formVentaRifa.yaPago"
                  class="sr-only"
                />
                <!-- Círculo exterior con animación -->
                <div 
                  class="w-7 h-7 rounded-full border-2 flex items-center justify-center transition-all duration-300 ease-in-out shadow-sm group-hover:scale-110"
                  :class="formVentaRifa.yaPago 
                    ? 'bg-gradient-to-br from-emerald-500 to-emerald-600 border-emerald-600 shadow-lg shadow-emerald-200' 
                    : 'bg-superficie-tarjeta border-emerald-400 group-hover:border-emerald-500'"
                >
                  <!-- Checkmark con animación -->
                  <svg 
                    v-if="formVentaRifa.yaPago"
                    class="w-4 h-4 text-white transition-all duration-200"
                    fill="none" 
                    stroke="currentColor" 
                    viewBox="0 0 24 24"
                    stroke-width="3.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path d="M5 13l4 4L19 7" />
                  </svg>
                  <!-- Círculo interior cuando no está marcado -->
                  <div 
                    v-else
                    class="w-3 h-3 rounded-full transition-all duration-300"
                    :class="formVentaRifa.yaPago ? 'bg-superficie-tarjeta opacity-100' : 'bg-transparent'"
                  ></div>
                </div>
              </div>
              <div class="flex items-center gap-2 flex-1">
                <span class="font-semibold text-emerald-800 oscuro:text-emerald-300">Marcar como pagada</span>
              </div>
            </label>
          </div>
        </div>
          <NatiscrollHint :show="hayMasVentaRifa" />
        </div>
        <!-- Footer de acciones fijo -->
        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-4 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
          <div class="flex gap-3">
            <button type="button" @click="modalVentaRifa = false" class="btn-modal-secondary flex-1">Cancelar</button>
            <button type="button" @click="guardarVentaRifa" class="btn-modal-primary flex-1">Guardar Venta</button>
          </div>
        </div>
      </ModalWrapper>
    <!-- Modal de pago de rifa -->
    <ModalWrapper
      :show="!!modalPagarRifa"
      :z-index="50"
      align="bottom"
      :persistent="true"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="28rem"
      @close="modalPagarRifa = false"
    >
        <!-- Cabecera marca compacta: móvil = fila; sm+ = icono arriba + textos centrados; X por flex -->
        <div class="relative w-full flex-shrink-0 bg-[#1B5E37] text-white overflow-hidden">
          <div class="sm:hidden flex min-h-[4.2rem] items-center gap-2 pb-3 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <div class="w-10 h-10 flex-shrink-0 rounded-xl border border-white/25 bg-white/15 flex items-center justify-center">
                <svg class="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              </div>
              <div class="min-w-0 flex-1">
                <h3 class="text-base font-display font-bold leading-tight">Gestionar Pago</h3>
                <p class="mt-0.5 truncate text-[0.6875rem] text-white/90">Número: {{ formPagarRifa.numero }}</p>
              </div>
            </div>
            <button type="button" class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 touch-manipulation" aria-label="Cerrar" @click="modalPagarRifa = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
          <div class="hidden sm:flex items-start w-full px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
            <div class="w-11 flex-shrink-0" aria-hidden="true"></div>
            <div class="flex-1 min-w-0 flex flex-col items-center text-center">
              <div class="w-[3.2rem] h-[3.2rem] bg-white/15 rounded-xl flex items-center justify-center border border-white/25">
                <svg class="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              </div>
              <h3 class="text-lg font-display font-bold mt-3">Gestionar Pago</h3>
              <p class="text-white/90 text-xs mt-1">Número: {{ formPagarRifa.numero }}</p>
            </div>
            <button type="button" class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15" aria-label="Cerrar" @click="modalPagarRifa = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
        </div>
        <!-- Cuerpo scrolleable + natiscroll -->
        <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          ref="refScrollPagarRifa"
          class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch] p-4 sm:p-6 space-y-4"
          @scroll.passive="onScrollPagarRifa"
        >
          <div class="bg-gradient-to-br from-amber-50 oscuro:from-amber-500/15 to-orange-50 oscuro:to-orange-500/10 rounded-xl p-4 border-2 border-amber-200 oscuro:border-amber-500/30">
            <div class="space-y-2">
              <div>
                <label class="text-xs font-semibold text-amber-800 oscuro:text-amber-300 uppercase tracking-wide">Comprador</label>
                <p class="text-texto font-medium">{{ formPagarRifa.nombreComprador || 'Sin nombre' }}</p>
              </div>
              <div>
                <label class="text-xs font-semibold text-amber-800 oscuro:text-amber-300 uppercase tracking-wide">Valor</label>
                <p class="text-texto font-semibold text-lg">${{ formatMoney(formPagarRifa.valor || 0) }}</p>
              </div>
            </div>
          </div>
          <!-- Checkbox para indicar si ya pagó -->
          <div class="flex items-center gap-3 p-4 bg-gradient-to-r from-emerald-50 oscuro:from-emerald-500/15 to-green-50 oscuro:to-green-500/10 rounded-xl border-2 border-emerald-200 oscuro:border-emerald-500/30 hover:border-emerald-300 oscuro:hover:border-emerald-500/30 transition-all">
            <label class="flex items-center gap-3 cursor-pointer flex-1 group">
              <!-- Checkbox personalizado circular -->
              <div class="relative flex-shrink-0">
                <input 
                  type="checkbox" 
                  v-model="formPagarRifa.yaPago"
                  class="sr-only"
                />
                <!-- Círculo exterior con animación -->
                <div 
                  class="w-7 h-7 rounded-full border-2 flex items-center justify-center transition-all duration-300 ease-in-out shadow-sm group-hover:scale-110"
                  :class="formPagarRifa.yaPago 
                    ? 'bg-gradient-to-br from-emerald-500 to-emerald-600 border-emerald-600 shadow-lg shadow-emerald-200' 
                    : 'bg-superficie-tarjeta border-emerald-400 group-hover:border-emerald-500'"
                >
                  <!-- Checkmark con animación -->
                  <svg 
                    v-if="formPagarRifa.yaPago"
                    class="w-4 h-4 text-white transition-all duration-200"
                    fill="none" 
                    stroke="currentColor" 
                    viewBox="0 0 24 24"
                    stroke-width="3.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path d="M5 13l4 4L19 7" />
                  </svg>
                  <!-- Círculo interior cuando no está marcado -->
                  <div 
                    v-else
                    class="w-3 h-3 rounded-full transition-all duration-300"
                    :class="formPagarRifa.yaPago ? 'bg-superficie-tarjeta opacity-100' : 'bg-transparent'"
                  ></div>
                </div>
              </div>
              <div class="flex items-center gap-2 flex-1">
                <span class="font-semibold text-emerald-800 oscuro:text-emerald-300">Marcar como pagada</span>
              </div>
            </label>
          </div>
        </div>
          <NatiscrollHint :show="hayMasPagarRifa" />
        </div>
        <!-- Footer de acciones fijo -->
        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-4 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
          <div class="flex gap-3">
            <button type="button" @click="modalPagarRifa = false" class="btn-modal-secondary flex-1">Cancelar</button>
            <button type="button" @click="guardarPagoRifa" class="btn-modal-primary flex-1">Guardar</button>
          </div>
        </div>
    </ModalWrapper>
    <!-- Modal de confirmación para eliminar actividad -->
    <ModalWrapper
      :show="!!actividadAEliminar"
      :z-index="50"
      align="bottom"
      :ios-soft-backdrop="true"
      overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
      card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
      card-max-width="28rem"
      @close="actividadAEliminar = null"
    >
        <!-- Cabecera destructiva (rojo, excepción semántica). Compacta móvil-fila / desktop-columna; X por flex -->
        <div class="relative w-full flex-shrink-0 bg-red-600 text-white overflow-hidden">
          <div class="sm:hidden flex min-h-[4.2rem] items-center gap-2 pb-3 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <div class="w-10 h-10 flex-shrink-0 rounded-xl border border-white/25 bg-white/15 flex items-center justify-center">
                <TrashIcon class="w-5 h-5 text-white" />
              </div>
              <div class="min-w-0 flex-1">
                <h3 class="text-base font-display font-bold leading-tight">Eliminar Actividad</h3>
                <p class="mt-0.5 truncate text-[0.6875rem] text-white/90">Esta acción no se puede deshacer</p>
              </div>
            </div>
            <button type="button" class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 touch-manipulation" aria-label="Cerrar" @click="actividadAEliminar = null">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
          <div class="hidden sm:flex items-start w-full px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
            <div class="w-11 flex-shrink-0" aria-hidden="true"></div>
            <div class="flex-1 min-w-0 flex flex-col items-center text-center">
              <div class="w-[3.2rem] h-[3.2rem] bg-white/15 rounded-xl flex items-center justify-center border border-white/25">
                <TrashIcon class="w-6 h-6 text-white" />
              </div>
              <h3 class="text-lg font-display font-bold mt-3">Eliminar Actividad</h3>
              <p class="text-white/90 text-xs mt-1">Esta acción no se puede deshacer</p>
            </div>
            <button type="button" class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15" aria-label="Cerrar" @click="actividadAEliminar = null">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
        </div>
          <!-- Cuerpo scrolleable (confirmación; natiscroll omitido: cuerpo corto y footer fijo asegura la CTA) -->
          <div class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch] p-4 sm:p-6">
            <p class="text-texto-medio mb-4">
              ¿Estás seguro de que deseas eliminar la actividad <strong class="text-texto-fuerte">"{{ actividadAEliminar?.descripcion }}"</strong>?
            </p>
            <div class="bg-gradient-to-br from-red-50 oscuro:from-red-500/15 to-orange-50 oscuro:to-orange-500/10 border-2 border-red-200 oscuro:border-red-500/30 rounded-xl p-4">
              <div class="flex items-start gap-3">
                <div class="w-8 h-8 bg-red-100 oscuro:bg-red-500/15 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span class="text-red-600 oscuro:text-red-300 text-lg">⚠️</span>
                </div>
                <div class="flex-1">
                  <p class="font-bold text-red-800 oscuro:text-red-300 mb-2 text-sm">Se perderá permanentemente:</p>
                  <ul class="space-y-2 text-sm text-red-700 oscuro:text-red-300">
                    <li class="flex items-center gap-2">
                      <span class="w-1.5 h-1.5 bg-red-500 rounded-full"></span>
                      <span>El registro completo de la actividad</span>
                    </li>
                    <li class="flex items-center gap-2">
                      <span class="w-1.5 h-1.5 bg-red-500 rounded-full"></span>
                      <span>Todos los registros de socios relacionados (socios_actividad)</span>
                    </li>
                    <li class="flex items-center gap-2">
                      <span class="w-1.5 h-1.5 bg-red-500 rounded-full"></span>
                      <span>Todo el historial de pagos y asignaciones</span>
                    </li>
                  </ul>
                  <p class="mt-3 text-xs text-red-600 oscuro:text-red-300 font-semibold bg-superficie-tarjeta/50 rounded-lg p-2">
                    💡 Esta acción es irreversible. Asegúrate de que realmente deseas eliminar esta actividad.
                  </p>
                </div>
              </div>
            </div>
          </div>
          <!-- Footer de acciones fijo -->
          <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-4 sm:px-6 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
            <div class="flex gap-3">
              <button type="button" @click="actividadAEliminar = null" :disabled="eliminando" class="btn-modal-secondary flex-1 disabled:opacity-50">Cancelar</button>
              <!-- Acción destructiva irreversible → rojo (excepción a btn-modal-primary) -->
              <button
                type="button"
                @click="eliminarActividadConfirmado"
                :disabled="eliminando"
                class="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] rounded-full bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-semibold px-4 shadow-[0_4px_12px_-2px_rgba(220,38,38,0.32)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed touch-manipulation"
              >
                <TrashIcon v-if="!eliminando" class="w-5 h-5" />
                <span>{{ eliminando ? 'Eliminando...' : 'Sí, Eliminar' }}</span>
              </button>
            </div>
          </div>
    </ModalWrapper>
  <!-- Modal de confirmación para eliminar grupo -->
  <ModalWrapper
    :show="!!grupoAEliminar"
    :z-index="50"
    align="bottom"
    :ios-soft-backdrop="true"
    overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
    card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
    card-max-width="28rem"
    @close="grupoAEliminar = null"
  >
        <!-- Cabecera destructiva (rojo, excepción semántica). Compacta móvil-fila / desktop-columna; X por flex -->
        <div class="relative w-full flex-shrink-0 bg-red-600 text-white overflow-hidden">
          <div class="sm:hidden flex min-h-[4.2rem] items-center gap-2 pb-3 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <div class="w-10 h-10 flex-shrink-0 rounded-xl border border-white/25 bg-white/15 flex items-center justify-center">
                <TrashIcon class="w-5 h-5 text-white" />
              </div>
              <div class="min-w-0 flex-1">
                <h3 class="text-base font-display font-bold leading-tight">Eliminar Grupo Completo</h3>
                <p class="mt-0.5 truncate text-[0.6875rem] text-white/90">Esta acción no se puede deshacer</p>
              </div>
            </div>
            <button type="button" class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 touch-manipulation" aria-label="Cerrar" @click="grupoAEliminar = null">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
          <div class="hidden sm:flex items-start w-full px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
            <div class="w-11 flex-shrink-0" aria-hidden="true"></div>
            <div class="flex-1 min-w-0 flex flex-col items-center text-center">
              <div class="w-[3.2rem] h-[3.2rem] bg-white/15 rounded-xl flex items-center justify-center border border-white/25">
                <TrashIcon class="w-6 h-6 text-white" />
              </div>
              <h3 class="text-lg font-display font-bold mt-3">Eliminar Grupo Completo</h3>
              <p class="text-white/90 text-xs mt-1">Esta acción no se puede deshacer</p>
            </div>
            <button type="button" class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15" aria-label="Cerrar" @click="grupoAEliminar = null">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
        </div>
        <!-- Cuerpo scrolleable (confirmación; natiscroll omitido: cuerpo corto y footer fijo asegura la CTA) -->
        <div class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch] p-4 sm:p-6">
          <p class="text-texto-medio mb-4">
            ¿Estás seguro de que deseas eliminar el grupo completo <strong class="text-texto-fuerte">"{{ grupoAEliminar?.descripcionBase }}"</strong>?
          </p>
          <div class="bg-gradient-to-br from-red-50 oscuro:from-red-500/15 to-orange-50 oscuro:to-orange-500/10 border-2 border-red-200 oscuro:border-red-500/30 rounded-xl p-4">
            <div class="flex items-start gap-3">
              <div class="w-8 h-8 bg-red-100 oscuro:bg-red-500/15 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span class="text-red-600 oscuro:text-red-300 text-lg">⚠️</span>
              </div>
              <div class="flex-1">
                <p class="font-bold text-red-800 oscuro:text-red-300 mb-2 text-sm">Se eliminarán permanentemente:</p>
                <ul class="space-y-2 text-sm text-red-700 oscuro:text-red-300">
                  <li class="flex items-center gap-2">
                    <span class="w-1.5 h-1.5 bg-red-500 rounded-full"></span>
                    <span><strong>{{ grupoAEliminar?.actividades?.length || 0 }} actividades</strong> del grupo</span>
                  </li>
                  <li class="flex items-center gap-2">
                    <span class="w-1.5 h-1.5 bg-red-500 rounded-full"></span>
                    <span>Todos los registros de socios relacionados (socios_actividad)</span>
                  </li>
                  <li class="flex items-center gap-2">
                    <span class="w-1.5 h-1.5 bg-red-500 rounded-full"></span>
                    <span>Todo el historial de pagos y asignaciones</span>
                  </li>
                </ul>
                <p class="mt-3 text-xs text-red-600 oscuro:text-red-300 font-semibold bg-superficie-tarjeta/50 rounded-lg p-2">
                  💡 Esta acción es irreversible. Asegúrate de que realmente deseas eliminar todas las actividades de este grupo.
                </p>
              </div>
            </div>
          </div>
        </div>
        <!-- Footer de acciones fijo -->
        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-4 sm:px-6 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
          <div class="flex gap-3">
            <button type="button" @click="grupoAEliminar = null" :disabled="eliminandoGrupo" class="btn-modal-secondary flex-1 disabled:opacity-50">Cancelar</button>
            <!-- Acción destructiva irreversible → rojo (excepción a btn-modal-primary) -->
            <button
              type="button"
              @click="eliminarGrupoConfirmado"
              :disabled="eliminandoGrupo"
              class="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] rounded-full bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-semibold px-4 shadow-[0_4px_12px_-2px_rgba(220,38,38,0.32)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed touch-manipulation"
            >
              <TrashIcon v-if="!eliminandoGrupo" class="w-5 h-5" />
              <span>{{ eliminandoGrupo ? 'Eliminando...' : 'Sí, Eliminar Grupo' }}</span>
            </button>
          </div>
        </div>
  </ModalWrapper>
  <!-- Modal para asignar faltante a socio -->
  <ModalWrapper
    :show="!!(modalAsignarFaltante && faltanteSeleccionado)"
    :z-index="50"
    align="bottom"
    :ios-soft-backdrop="true"
    overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
    card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
    card-max-width="28rem"
    @close="modalAsignarFaltante = false"
  >
        <!-- Cabecera marca compacta: móvil = fila; sm+ = icono arriba + textos centrados; X por flex -->
        <div class="relative w-full flex-shrink-0 bg-[#1B5E37] text-white overflow-hidden">
          <div class="sm:hidden flex min-h-[4.2rem] items-center gap-2 pb-3 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <div class="w-10 h-10 flex-shrink-0 rounded-xl border border-white/25 bg-white/15 flex items-center justify-center">
                <UserPlusIcon class="w-5 h-5 text-white" />
              </div>
              <div class="min-w-0 flex-1">
                <h3 class="text-base font-display font-bold leading-tight">Asignar números a socio</h3>
                <p class="mt-0.5 truncate text-[0.6875rem] text-white/90">{{ faltanteSeleccionado.nombre }}</p>
              </div>
            </div>
            <button type="button" class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 touch-manipulation" aria-label="Cerrar" @click="modalAsignarFaltante = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
          <div class="hidden sm:flex items-start w-full px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
            <div class="w-11 flex-shrink-0" aria-hidden="true"></div>
            <div class="flex-1 min-w-0 flex flex-col items-center text-center">
              <div class="w-[3.2rem] h-[3.2rem] bg-white/15 rounded-xl flex items-center justify-center border border-white/25">
                <UserPlusIcon class="w-6 h-6 text-white" />
              </div>
              <h3 class="text-lg font-display font-bold mt-3">Asignar números a socio</h3>
              <p class="text-white/90 text-xs mt-1 line-clamp-2">{{ faltanteSeleccionado.nombre }}</p>
            </div>
            <button type="button" class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15" aria-label="Cerrar" @click="modalAsignarFaltante = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
        </div>
        <!-- Cuerpo scrolleable + natiscroll -->
        <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          ref="refScrollAsignarFaltante"
          class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch] p-6 space-y-4"
          @scroll.passive="onScrollAsignarFaltante"
        >
        <!-- Información del faltante -->
        <div class="bg-superficie-suave rounded-xl p-4 border border-borde">
          <p class="text-sm font-semibold text-texto-medio mb-2">Números a asignar:</p>
          <div class="flex flex-wrap gap-2">
            <span
              v-for="numero in faltanteSeleccionado.numeros"
              :key="numero.numero"
              class="px-3 py-1 bg-gradient-to-br from-gray-200 oscuro:from-superficie-elevada to-gray-300 oscuro:to-superficie-suave border border-gray-400 oscuro:border-borde-fuerte rounded-lg text-sm font-semibold text-texto-medio"
            >
              {{ numero.numero }}
            </span>
          </div>
          <p class="text-xs text-texto-suave mt-2">
            Total: {{ faltanteSeleccionado.numeros.length }} número(s)
          </p>
        </div>
        <!-- Selector de socio -->
        <div>
          <label class="block text-sm font-semibold text-texto-medio mb-2">
            Seleccionar socio:
          </label>
          <select
            v-model="socioSeleccionadoParaFaltante"
            class="w-full px-4 py-3 border-2 border-natillera-300 oscuro:border-natillera-500/30 rounded-xl focus:outline-none focus:ring-2 focus:ring-natillera-500 focus:border-transparent text-sm font-medium"
          >
            <option value="">-- Seleccione un socio --</option>
            <option
              v-for="socio in sociosSinNumeros"
              :key="socio.socio_natillera_id"
              :value="socio.socio_natillera_id"
            >
              {{ socio.socio_natillera?.socio?.nombre || 'Sin nombre' }} - {{ socio.socio_natillera?.socio?.telefono || 'Sin teléfono' }}
            </option>
          </select>
          <p v-if="sociosSinNumeros.length === 0" class="text-xs text-amber-600 oscuro:text-amber-300 mt-2">
            No hay socios disponibles sin números asignados
          </p>
        </div>
      </div>
          <NatiscrollHint :show="hayMasAsignarFaltante" />
        </div>
        <!-- Footer de acciones fijo -->
        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-6 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
          <div class="flex gap-3">
            <button type="button" @click="modalAsignarFaltante = false" class="btn-modal-secondary flex-1">Cancelar</button>
            <button
              type="button"
              @click="alHacerClicAsignarFaltante"
              :disabled="!socioSeleccionadoParaFaltante || asignandoFaltante"
              class="btn-modal-primary flex-1 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {{ asignandoFaltante ? 'Asignando...' : 'Asignar números' }}
            </button>
          </div>
        </div>
  </ModalWrapper>
  <!-- Modal de confirmación: asignar faltante en todos los meses de la actividad -->
  <ModalWrapper
    :show="!!modalConfirmarAsignarFaltanteTodosMeses"
    :z-index="60"
    align="bottom"
    :ios-soft-backdrop="true"
    overlay-class="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4"
    backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
    card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
    card-max-width="28rem"
    @close="modalConfirmarAsignarFaltanteTodosMeses = false"
  >
        <!-- Cabecera marca compacta: móvil = fila; sm+ = icono arriba + textos centrados; X por flex -->
        <div class="relative w-full flex-shrink-0 bg-[#1B5E37] text-white overflow-hidden">
          <div class="sm:hidden flex min-h-[4.2rem] items-center gap-2 pb-3 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <div class="w-10 h-10 flex-shrink-0 rounded-xl border border-white/25 bg-white/15 flex items-center justify-center">
                <UserPlusIcon class="w-5 h-5 text-white" />
              </div>
              <div class="min-w-0 flex-1">
                <h3 class="text-base font-display font-bold leading-tight">Asignar desde este mes</h3>
                <p class="mt-0.5 truncate text-[0.6875rem] text-white/90">Confirmar asignación en adelante</p>
              </div>
            </div>
            <button type="button" class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15 touch-manipulation" aria-label="Cerrar" @click="modalConfirmarAsignarFaltanteTodosMeses = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
          <div class="hidden sm:flex items-start w-full px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
            <div class="w-11 flex-shrink-0" aria-hidden="true"></div>
            <div class="flex-1 min-w-0 flex flex-col items-center text-center">
              <div class="w-[3.2rem] h-[3.2rem] bg-white/15 rounded-xl flex items-center justify-center border border-white/25">
                <UserPlusIcon class="w-6 h-6 text-white" />
              </div>
              <h3 class="text-lg font-display font-bold mt-3">Asignar desde este mes en adelante</h3>
              <p class="text-white/90 text-xs mt-1">Confirmar asignación</p>
            </div>
            <button type="button" class="h-11 w-11 flex-shrink-0 flex items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/15" aria-label="Cerrar" @click="modalConfirmarAsignarFaltanteTodosMeses = false">
              <XMarkIcon class="w-6 h-6" />
            </button>
          </div>
        </div>
        <!-- Cuerpo scrolleable (confirmación corta; natiscroll omitido, footer fijo asegura la CTA) -->
        <div class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch] p-6">
          <p class="text-texto-secundario text-sm">
            Se asignará el faltante <strong>{{ faltanteSeleccionado?.nombre }}</strong> al socio seleccionado desde <strong>este mes en adelante</strong> ({{ actividadesDelGrupoDesdeActualEnAdelante.length }} rifa(s)). Los meses anteriores quedarán sin asignar. ¿Desea continuar?
          </p>
        </div>
        <!-- Footer de acciones fijo -->
        <div class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-6 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
          <div class="flex gap-3">
            <button type="button" @click="modalConfirmarAsignarFaltanteTodosMeses = false" class="btn-modal-secondary flex-1">Cancelar</button>
            <button type="button" @click="confirmarAsignarFaltanteTodosMeses" :disabled="asignandoFaltante" class="btn-modal-primary flex-1 disabled:opacity-50 disabled:cursor-not-allowed">Aceptar</button>
          </div>
        </div>
  </ModalWrapper>
  <!--
    Tarjeta para captura (compartir/descargar): en viewport pero detrás del modal (z-40)
    para que se pinte y no salga en blanco. Solo se muestra mientras se captura: en
    escritorio el modal no la tapa y se veía detrás del velo como una segunda copia.
  -->
  <div
    v-show="capturandoTarjetaGanador && modalGanadorRifa && actividadSeleccionada"
    ref="tarjetaGanadorRef"
    data-tema="claro"
    class="fixed left-0 top-0 w-[400px] bg-superficie-tarjeta rounded-2xl shadow-2xl overflow-hidden z-40"
    style="top: 0; left: 0"
  >
    <div class="bg-gradient-to-br from-amber-400 via-yellow-500 to-amber-600 py-4 px-4 text-white">
      <h2 class="text-lg font-bold tracking-tight truncate text-center">{{ actividadSeleccionada?.descripcion }}</h2>
    </div>
    <div class="p-5 space-y-4">
      <!-- Ganador / Ganadora o Gana la natillera (arriba) -->
      <div v-if="actividadSeleccionada?.ganador_es_faltante" class="text-center py-3 px-4 rounded-xl bg-natillera-50 oscuro:bg-natillera-500/15 border-2 border-natillera-200 oscuro:border-natillera-500/30">
        <span class="text-3xl">🏦</span>
        <p class="font-bold text-natillera-800 oscuro:text-natillera-300 text-lg mt-1">¡Gana la natillera!</p>
        <p class="text-xs text-texto-secundario max-w-xs mx-auto leading-snug mt-1.5">
          Este número no estaba asignado. El premio y la utilidad se suman al fondo.
        </p>
      </div>
      <div v-else-if="actividadSeleccionada?.ganador_nombre" class="w-full text-center py-3 px-4 rounded-xl bg-gradient-to-br from-natillera-50 oscuro:from-natillera-500/15 via-emerald-50/80 oscuro:via-emerald-500/10 to-teal-50 oscuro:to-teal-500/10 border-2 border-natillera-200 oscuro:border-natillera-500/30">
        <div class="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-amber-100 oscuro:bg-amber-500/15 flex items-center justify-center text-2xl sm:text-3xl border-2 border-amber-300 oscuro:border-amber-500/30 shadow-lg ring-2 ring-natillera-200 oscuro:ring-natillera-500/30 mx-auto">🏆</div>
        <p class="text-xs font-medium text-natillera-600 oscuro:text-natillera-300 mt-2">Ganador/a</p>
        <p class="font-bold text-lg sm:text-xl text-natillera-800 oscuro:text-natillera-300 mt-0.5">{{ actividadSeleccionada.ganador_nombre }}</p>
      </div>
      <!-- Número ganador (justo después del ganador) -->
      <div v-if="actividadSeleccionada?.numero_ganador != null && actividadSeleccionada?.numero_ganador !== ''" class="text-center">
        <p class="text-texto-suave text-xs font-semibold uppercase tracking-wider mb-1">Número ganador</p>
        <div class="inline-flex w-20 h-20 items-center justify-center rounded-full bg-amber-100 oscuro:bg-amber-500/15 border-2 border-amber-300 oscuro:border-amber-500/30">
          <span class="text-3xl font-black text-amber-800 oscuro:text-amber-300">{{ String(actividadSeleccionada?.numero_ganador || '').padStart(2, '0') }}</span>
        </div>
      </div>
      <div v-if="actividadSeleccionada?.sorteo_loteria_medellin || actividadSeleccionada?.numero_completo_loteria_medellin" class="rounded-xl border-2 border-red-200 oscuro:border-red-500/30 bg-superficie-tarjeta p-3">
        <p class="text-red-700 oscuro:text-red-300 font-bold text-sm sm:text-base mb-2">Resultado Lotería de Medellín</p>
        <p class="text-red-600 oscuro:text-red-300 font-bold text-base mb-0.5">Sorteo {{ actividadSeleccionada?.sorteo_loteria_medellin || '—' }}</p>
        <p class="text-red-600 oscuro:text-red-300 text-xs mb-3">{{ formatDateSorteoDisplay(actividadSeleccionada?.fecha_juego_rifa) || '—' }}</p>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <p class="text-red-600 oscuro:text-red-300 text-xs font-semibold uppercase mb-1">Número</p>
            <div class="rounded-lg bg-red-600 text-white text-center py-2"><span class="text-lg font-bold">{{ actividadSeleccionada?.numero_completo_loteria_medellin || '—' }}</span></div>
          </div>
          <div>
            <p class="text-red-600 oscuro:text-red-300 text-xs font-semibold uppercase mb-1">Serie</p>
            <div class="rounded-lg bg-red-600 text-white text-center py-2"><span class="text-lg font-bold">{{ actividadSeleccionada?.serie_loteria_medellin || '—' }}</span></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
<script setup>
import { numeroWhatsApp } from '../../utils/telefono'
import { ref, reactive, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { supabase } from '../../lib/supabase'
import { useNotificationStore } from '../../stores/notifications'
import { useBodyScrollLock } from '../../composables/useBodyScrollLock'
import { useNatiscroll } from '../../composables/useNatiscroll'
import { useEliminarPagoActividad } from '../../composables/useEliminarPagoActividad'
import ModalWrapper from '../../components/ModalWrapper.vue'
import TipoComprobante from '../../components/comprobantes/TipoComprobante.vue'
import IconoWhatsApp from '../../components/iconos/IconoWhatsApp.vue'
import NatiscrollHint from '../../components/NatiscrollHint.vue'
import ActividadCard from '../../components/ActividadCard.vue'
import CargaCuadricula from '../../components/CargaCuadricula.vue'
import CargaCaja from '../../components/carga/CargaCaja.vue'
import { editarValoresRifaLiquidada } from '../../composables/useRecaudoRifaLiquidada'
import CargaBoton from '../../components/carga/CargaBoton.vue'
import { detectIosPlatform } from '../../composables/useIsIos'
import { useRegistrarPagoActividad, generarComprobanteDirecto } from '../../composables/useRegistrarPagoActividad'
import RecorridoInteractivo from '../../components/RecorridoInteractivo.vue'
import { crearContadorGuia } from '../../composables/useContadorGuia'
import { useAuthStore } from '../../stores/auth'
import { usePermisosNatillera } from '../../composables/usePermisosNatillera'
import ActividadesSkeleton from '../../components/ActividadesSkeleton.vue'

import BackButton from '../../components/BackButton.vue'
import DateInput from '../../components/DateInput.vue'
import { formatDate, parseDateLocal, getCurrentDateISO } from '../../utils/formatDate.js'
import {
  buscarSorteoPorFecha,
  extraerPremioMayor,
  consultarHtmlSorteo,
  ultimasDosCifras,
  fechaEsPosteriorAlUltimoSorteoCatalogo,
  getUltimaFechaCatalogo,
  obtenerCatalogoLoteria,
} from '../../utils/loteriaMedellin.js'
import { getAvatarUrl } from '../../utils/avatars.js'
import { normalizeText } from '../../utils/normalizeText.js'
import { esSocioRetirado, asignadoVigenteActividad, filaActividadVisible } from '../../utils/socioRetirado.js'
import { toPng } from 'html-to-image'

const MESES_SORTEO = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
function formatDateSorteoDisplay(date) {
  if (!date) return ''
  const d = parseDateLocal(date)
  if (!d || isNaN(d.getTime())) return ''
  const day = String(d.getDate()).padStart(2, '0')
  const month = MESES_SORTEO[d.getMonth()]
  const year = d.getFullYear()
  return `${day}/${month}/${year}`
}
import { 
  ArrowLeftIcon,
  PlusIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
  CalendarIcon,
  TicketIcon,
  ShoppingBagIcon,
  SparklesIcon,
  ClipboardDocumentListIcon,
  CurrencyDollarIcon,
  BanknotesIcon,
  TrashIcon,
  InformationCircleIcon,
  PencilSquareIcon,
  CubeIcon,
  UserPlusIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  FunnelIcon,
  CheckIcon,
  QuestionMarkCircleIcon,
  UsersIcon,
  CheckCircleIcon,
  RectangleStackIcon,
  ArrowDownTrayIcon,
  ArrowPathIcon,
  ShareIcon,
  TrophyIcon,
  GiftIcon,
  BuildingLibraryIcon
} from '@heroicons/vue/24/outline'
// xlsx-js-style (~600 KB) se carga de forma diferida solo al exportar: evita inflar
// el chunk de la vista y rompe el ciclo de chunks xlsx<->vendor (error TDZ en runtime).
let XLSX = null
async function ensureXLSX() {
  if (!XLSX) {
    const mod = await import('xlsx-js-style')
    XLSX = mod.default || mod
  }
}
const notificationStore = useNotificationStore()
const props = defineProps({
  id: String
})
const route = useRoute()
const authStore = useAuthStore()
const id = props.id || route.params.id
const permisos = usePermisosNatillera(id)
// Quien solo tiene «ver» no llega a los botones de escritura. Lo que de verdad bloquea es
// la base de datos (RLS); esto evita que el usuario pulse algo que acabaría en error.
const soloLectura = computed(() => !permisos.puedeGestionar('actividades'))
const actividades = ref([])
const loading = ref(false)
const cargaInicial = ref(true) // true hasta que fetchActividades resuelva la primera carga (muestra skeleton)
const modalNuevaActividad = ref(false)
const dropdownTipoActividad = ref(false)
const dropdownTipoActividadRef = ref(null)
const dropdownTipoActividadStyle = ref({})
const modalDetalleActividad = ref(false)
const actividadSeleccionada = ref(null)
const sociosActividad = ref([])
// Eliminar el pago de un socio en la actividad (confirmación en línea dentro del modal de detalle)
const { previsualizarEliminacionPagoActividad, eliminarPagoActividad } = useEliminarPagoActividad()
const pagoAEliminar = ref(null)      // id de socios_actividad en confirmación
const previewPago = ref(null)        // impacto calculado del borrado
const cargandoPreviewPago = ref(false)
const eliminandoPagoActividad = ref(false)

// ─── Cobro directo de la actividad (sin pasar por la cuota del socio) ────────
const { registrarPagoActividad, actividadesPendientesDeSocio } = useRegistrarPagoActividad()
const socioACobrar = ref(null)        // id de socios_actividad con el formulario abierto
const registrandoCobro = ref(false)
const formCobro = reactive({ valor: 0, formaPago: 'efectivo' })

function pendienteSocio(socioAct) {
  return Math.max(0, (Number(socioAct?.valor_asignado) || 0) - getValorPagadoSocio(socioAct))
}
/*
 * También en rifa aleatoria: cobrar la fila es lo que hace el pago desde la cuota, y
 * `pendienteSocio` ya descuenta lo pagado por número (getValorPagadoSocio usa el máximo).
 */
function puedeCobrarSocio(socioAct) {
  if (!socioAct?.id) return false
  return pendienteSocio(socioAct) > 0
}
function cobroValido(socioAct) {
  const valor = Number(formCobro.valor) || 0
  return valor > 0 && valor <= pendienteSocio(socioAct)
}
function abrirCobroSocio(socioAct) {
  if (soloLectura.value) return
  cancelarEliminarPago()
  socioACobrar.value = socioAct.id
  formCobro.valor = pendienteSocio(socioAct)
  formCobro.formaPago = 'efectivo'
}
function cancelarCobroSocio() {
  socioACobrar.value = null
  formCobro.valor = 0
}
async function confirmarCobroSocio(socioAct) {
  if (soloLectura.value) return
  if (registrandoCobro.value || !cobroValido(socioAct)) return
  registrandoCobro.value = true
  const inicio = Date.now()
  try {
    const res = await registrarPagoActividad(socioAct.id, {
      valor: Number(formCobro.valor) || 0,
      formaPago: formCobro.formaPago
    })
    if (!res.success) {
      notificationStore.error(res.error || 'No se pudo registrar el pago', 'Error')
      return
    }
    cancelarCobroSocio()
    // Recargar el detalle (valores del socio) y la lista (totales de la actividad)
    if (actividadSeleccionada.value) await verDetalleActividad(actividadSeleccionada.value)
    await fetchActividades()

    if (res.problemas?.length) {
      notificationStore.warning('El pago se registró, pero hay cosas por revisar:\n• ' + res.problemas.join('\n• '), 'Revisar')
    } else {
      notificationStore.success(
        `Se registraron $${formatMoney(res.valorRegistrado)}${res.saldada ? '. Queda al día.' : ''}`,
        'Pago registrado'
      )
    }
  } catch (e) {
    console.error('Error registrando el pago de la actividad:', e)
    notificationStore.error('No se pudo registrar el pago', 'Error')
  } finally {
    await esperarMinimo(inicio)
    registrandoCobro.value = false
  }
}

// ─── Cobrar actividades pendientes de un socio (desde la cabecera de Actividades) ──
const modalCobroSocio = ref(false)
const pasoCobro = ref('socio')            // 'socio' | 'actividades'
const busquedaSocioCobro = ref('')
const socioCobro = ref(null)              // socio_natillera elegido
const pendientesSocioCobro = ref([])      // filas de socios_actividad con saldo
const cargandoPendientesCobro = ref(false)
const seleccionCobro = ref({})            // { socioActividadId: valorAPagar }
const formCobroSocio = reactive({ formaPago: 'efectivo', fecha: hoyISO() })
const registrandoCobroSocio = ref(false)
const comprobanteActividad = ref(null)    // datos del recibo tras registrar
const generandoImagenComprobante = ref(false)
const imagenComprobante = ref(null)      // File del recibo, listo antes del toque
const comprobanteActividadRef = ref(null)

function hoyISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/* Las actividades de meses futuros no se cobran todavía: la cabecera lo dice para que no
   parezca que falta algo. */
const mesActualTexto = computed(() => {
  const hoy = new Date()
  return `${meses[hoy.getMonth()]?.label || ''} ${hoy.getFullYear()}`.trim()
})

const sociosCobroFiltrados = computed(() => {
  const texto = normalizeText(busquedaSocioCobro.value.trim())
  if (!texto) return socios.value
  return socios.value.filter((sn) => {
    const s = sn.socio || {}
    return normalizeText(s.nombre || '').includes(texto) ||
      normalizeText(String(s.documento || '')).includes(texto) ||
      normalizeText(String(s.telefono || '')).includes(texto)
  })
})

const totalCobroSocio = computed(() =>
  Object.values(seleccionCobro.value).reduce((t, v) => t + (Number(v) || 0), 0)
)
const hayAlgoQueCobrar = computed(() => totalCobroSocio.value > 0)

async function abrirModalCobroSocio() {
  if (soloLectura.value) return
  modalCobroSocio.value = true
  pasoCobro.value = 'socio'
  busquedaSocioCobro.value = ''
  socioCobro.value = null
  pendientesSocioCobro.value = []
  seleccionCobro.value = {}
  formCobroSocio.formaPago = 'efectivo'
  formCobroSocio.fecha = hoyISO()
  if (socios.value.length === 0) await fetchSocios()
}

async function elegirSocioCobro(socioNatillera) {
  if (soloLectura.value) return
  socioCobro.value = socioNatillera
  pasoCobro.value = 'actividades'
  cargandoPendientesCobro.value = true
  seleccionCobro.value = {}
  try {
    const res = await actividadesPendientesDeSocio(id, socioNatillera.id)
    if (!res.success) {
      notificationStore.error(res.error || 'No se pudieron cargar las actividades', 'Error')
      pendientesSocioCobro.value = []
      return
    }
    pendientesSocioCobro.value = res.pendientes
    // Por defecto se cobra todo lo pendiente: es el caso normal; quitar es un toque
    res.pendientes.forEach((p) => { seleccionCobro.value[p.id] = p.pendiente })
  } finally {
    cargandoPendientesCobro.value = false
  }
}

/* Marcada o no se decide SOLO con la casilla: la clave existe aunque el valor sea 0.
   Antes, vaciar el campo para escribir otra cifra la desmarcaba y el input desaparecía. */
function estaSeleccionada(pendiente) {
  return seleccionCobro.value[pendiente.id] !== undefined
}

function alternarPendienteCobro(pendiente) {
  const copia = { ...seleccionCobro.value }
  if (estaSeleccionada(pendiente)) delete copia[pendiente.id]
  else copia[pendiente.id] = pendiente.pendiente
  seleccionCobro.value = copia
}

function fijarValorCobro(pendiente, valor) {
  const limpio = Math.min(Math.max(0, Number(valor) || 0), pendiente.pendiente)
  seleccionCobro.value = { ...seleccionCobro.value, [pendiente.id]: limpio }
}

function volverAElegirSocio() {
  pasoCobro.value = 'socio'
  socioCobro.value = null
  pendientesSocioCobro.value = []
  seleccionCobro.value = {}
}

/*
 * Registra cada actividad seleccionada con UN MISMO código de comprobante: para el socio
 * es un solo pago, aunque por dentro sean varias filas de `socios_actividad`.
 */
async function registrarCobroSocio() {
  if (soloLectura.value) return
  if (registrandoCobroSocio.value || !hayAlgoQueCobrar.value) return
  registrandoCobroSocio.value = true
  const inicio = Date.now()
  const codigo = generarComprobanteDirecto()
  const lineas = []
  const problemas = []
  try {
    for (const pendiente of pendientesSocioCobro.value) {
      const valor = Number(seleccionCobro.value[pendiente.id]) || 0
      if (valor <= 0) continue
      const res = await registrarPagoActividad(pendiente.id, {
        valor,
        formaPago: formCobroSocio.formaPago,
        fechaPago: formCobroSocio.fecha,
        comprobante: codigo
      })
      if (!res.success) {
        problemas.push(`${pendiente.actividad?.descripcion || 'Actividad'}: ${res.error}`)
        continue
      }
      if (res.problemas?.length) problemas.push(...res.problemas)
      lineas.push({
        nombre: pendiente.actividad?.descripcion || 'Actividad',
        tipo: pendiente.actividad?.tipo || 'otro',
        valor: res.valorRegistrado,
        saldada: res.saldada
      })
    }

    if (lineas.length === 0) {
      notificationStore.error(problemas[0] || 'No se pudo registrar el pago', 'Error')
      return
    }

    modalCobroSocio.value = false
    await fetchActividades()
    // La cuadrícula se apaga antes del recibo: si no, lo taparía al aparecer
    await esperarMinimo(inicio)
    registrandoCobroSocio.value = false

    comprobanteActividad.value = {
      codigo,
      socioNombre: socioCobro.value?.socio?.nombre || 'Socio',
      socioTelefono: socioCobro.value?.socio?.telefono || null,
      natilleraNombre: natillera.value?.nombre || 'Natillera',
      fecha: formCobroSocio.fecha,
      formaPago: formCobroSocio.formaPago === 'transferencia' ? 'Transferencia' : 'Efectivo',
      lineas,
      total: lineas.reduce((t, l) => t + l.valor, 0)
    }

    if (problemas.length > 0) {
      notificationStore.warning('El pago se registró, pero hay cosas por revisar:\n• ' + problemas.join('\n• '), 'Revisar')
    }
  } catch (e) {
    console.error('Error registrando el pago de actividades:', e)
    notificationStore.error('No se pudo registrar el pago', 'Error')
  } finally {
    await esperarMinimo(inicio)
    registrandoCobroSocio.value = false
  }
}

/*
 * iOS ignora `download` sobre data URLs (en la PWA no hace nada; en Safari abre la imagen
 * en otra pestaña). Allí el archivo se entrega con la hoja de compartir, que trae
 * «Guardar imagen» y «Guardar en Archivos». Hay que llamarla sin ningún `await` por
 * delante desde el toque: Safari rechaza `navigator.share` si el gesto ya caducó.
 */
function entregarArchivo(archivo) {
  if (!archivo) return
  if (detectIosPlatform() && navigator.canShare?.({ files: [archivo] })) {
    navigator.share({ files: [archivo] }).catch(e => {
      if (e?.name !== 'AbortError') console.error('Error entregando el archivo:', e)
    })
    return
  }
  const url = URL.createObjectURL(archivo)
  const enlace = document.createElement('a')
  enlace.download = archivo.name
  enlace.href = url
  document.body.appendChild(enlace)
  enlace.click()
  document.body.removeChild(enlace)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function aArchivoPng(dataUrl, nombre) {
  const blob = await (await fetch(dataUrl)).blob()
  return new File([blob], nombre, { type: 'image/png' })
}

/*
 * La imagen del recibo se genera al abrirlo, no al tocar «Compartir»: el `await` de
 * `toPng` antes de `navigator.share` hacía caducar el gesto en Safari y el menú no salía.
 */
let turnoImagenComprobante = 0
async function prepararImagenComprobante() {
  imagenComprobante.value = null
  const recibo = comprobanteActividad.value
  if (!recibo) {
    generandoImagenComprobante.value = false
    return
  }
  const turno = ++turnoImagenComprobante
  generandoImagenComprobante.value = true
  try {
    await nextTick()
    if (!comprobanteActividadRef.value) return
    const dataUrl = await toPng(comprobanteActividadRef.value, {
      backgroundColor: '#ecfdf5',
      pixelRatio: 2,
      quality: 1.0,
      cacheBust: true
    })
    const nombre = `comprobante-${(recibo.socioNombre || 'pago').replace(/\s+/g, '-')}-${recibo.codigo || Date.now()}.png`
    const archivo = await aArchivoPng(dataUrl, nombre)
    if (turno !== turnoImagenComprobante) return
    imagenComprobante.value = archivo
  } catch (e) {
    console.error('Error generando el comprobante:', e)
    if (turno === turnoImagenComprobante) notificationStore.error('No se pudo generar la imagen del comprobante', 'Error')
  } finally {
    if (turno === turnoImagenComprobante) generandoImagenComprobante.value = false
  }
}
watch(comprobanteActividad, prepararImagenComprobante)

function descargarComprobanteActividad() {
  entregarArchivo(imagenComprobante.value)
}

/* Compartir nativo si el navegador lo trae (iOS lo tiene); si no, se descarga y se abre
   WhatsApp con el mensaje, igual que en Cuotas. Todo síncrono: el gesto no sobrevive a un await. */
function compartirComprobanteActividad() {
  const archivo = imagenComprobante.value
  const recibo = comprobanteActividad.value
  if (!archivo || !recibo) return
  if (navigator.canShare?.({ files: [archivo] })) {
    navigator.share({
      files: [archivo],
      title: 'Comprobante de pago',
      text: `${recibo.socioNombre} · ${recibo.codigo}`
    }).catch(e => {
      // Cancelar el menú no es un error; y abrir WhatsApp aquí ya no tendría gesto
      if (e?.name !== 'AbortError') notificationStore.error('No se pudo compartir el comprobante', 'Error')
    })
    return
  }
  entregarArchivo(archivo)
  const telefono = String(recibo.socioTelefono || '').replace(/\D/g, '')
  if (!telefono) return
  const mensaje = `${recibo.socioNombre} · Comprobante ${recibo.codigo}`
  window.open(`https://wa.me/${numeroWhatsApp(telefono)}?text=${encodeURIComponent(mensaje)}`, '_blank')
}
const socios = ref([])
const numerosAsignadosPorSocio = ref({}) // { socio_id: [numeros] } para rifa automática
const faltantes = ref([]) // Array de faltantes para rifa automática
const busquedaNumero = ref('') // Término de búsqueda para números en rifa automática
const actividadAEliminar = ref(null)
const eliminando = ref(false)
const grupoAEliminar = ref(null)
const eliminandoGrupo = ref(false)
const natillera = ref(null)
const mostrarModalBienvenida = ref(false)
const numerosRifa = ref({}) // { '00': { estado: 'libre'|'vendido'|'pagado', ... }, ... }
const modalVentaRifa = ref(false)
const modalPagarRifa = ref(false)
const modalLiquidarActividad = ref(false)
const vistaAgrupada = ref(true) // true = vista agrupada, false = vista normal
const gruposExpandidos = ref({}) // Objeto { serieId: true/false } para rastrear grupos expandidos
const modalConfirmarLiquidacionNegativa = ref(false)
const modalGanadorRifa = ref(false) // Modal para rifa liquidada: número ganador + ganador
const grupoGanadoresSeleccionado = ref(null) // Grupo de rifas para modal "Ver ganadores"
const actividadParaDesglosePagos = ref(null) // Rifa liquidada para modal grilla valores pagados
const actividadParaPorPagar = ref(null) // Rifa liquidada cuyo modal «Por pagar» está abierto
// Registrar gastos (actividades finalizadas que no son rifa)
const modalEditarActividad = ref(false)
const actividadEnEdicion = ref(null)
const formEdicion = reactive({
  descripcion: '',
  observacion: '',
  ingresos: 0,
  gastos: 0,
  fechaLimitePago: '',
  valorPorSocio: 0,
  formaPagoPremio: 'efectivo'
})
const opcionesFormaPagoPremio = [
  { valor: 'efectivo', texto: 'Efectivo', claseActiva: 'border-emerald-500 bg-emerald-50 oscuro:bg-emerald-500/15 text-emerald-700 oscuro:text-emerald-300' },
  { valor: 'transferencia', texto: 'Transferencia', claseActiva: 'border-blue-500 bg-blue-50 oscuro:bg-blue-500/15 text-blue-700 oscuro:text-blue-300' }
]
const guardandoEdicion = ref(false)
// Filas socios_actividad de la actividad en curso que se edita (para el valor por socio)
const sociosEdicion = ref([])
const cargandoSociosEdicion = ref(false)
const modalAsignarFaltante = ref(false)
const modalConfirmarAsignarFaltanteTodosMeses = ref(false)
const faltanteSeleccionado = ref(null)
const socioSeleccionadoParaFaltante = ref('')
const asignandoFaltante = ref(false)
const numeroSeleccionado = ref(null)
const desplegableSocioAbierto = ref(false)
const filtroEstadoRifa = ref('todos') // 'todos', 'libre', 'vendido', 'pagado'
const formVentaRifa = reactive({
  numero: '',
  nombreComprador: '',
  telefonoComprador: '',
  socioVendedor: null,
  valor: 0,
  yaPago: false
})
const loadingNumeroGanador = ref(false) // Cargando resultado Lotería de Medellín por fecha de juego
/** Resultado completo del sorteo Lotería de Medellín (sorteo, numero, serie, fecha) para guardar al liquidar */
const resultadoSorteoMedellinRef = ref(null)
const isDev = import.meta.env.DEV
const revertiendoLiquidacion = ref(false)
const tarjetaGanadorRef = ref(null)
const compartiendoODescargando = ref(false)
const capturandoTarjetaGanador = ref(false)
const imagenGanador = ref(null) // File de la tarjeta, listo antes del toque
const isMobile = ref(false)
function actualizarIsMobile() {
  isMobile.value = typeof window !== 'undefined' && (window.innerWidth <= 768 || 'ontouchstart' in window)
}
const formLiquidar = reactive({
  premioEntregado: 0,
  numeroGanador: '', // Número ganador de la rifa (00-99) para mostrar en modal ganador
  forma_pago: 'efectivo' // Forma de pago con la que se entrega el premio (efectivo | transferencia)
})
// Vista previa del ganador en el modal de liquidar: { tipo: 'socio'|'natillera'|'sin_vender', nombre, vendedor }
const ganadorPrevioLiquidar = ref(null)
const cargandoGanadorPrevio = ref(false)
let consultaGanadorPrevio = 0
watch(
  () => [modalLiquidarActividad.value, formLiquidar.numeroGanador],
  async ([abierto, numero]) => {
    const id = ++consultaGanadorPrevio
    ganadorPrevioLiquidar.value = null
    cargandoGanadorPrevio.value = false
    const digitos = String(numero || '').replace(/\D/g, '')
    if (!abierto || !actividadSeleccionada.value || digitos.length === 0) return
    cargandoGanadorPrevio.value = true
    // Misma consulta que confirmarLiquidacion, para que lo que se ve sea lo que se guarda
    const { data } = await supabase
      .from('numeros_rifa')
      .select('nombre_comprador, socio_vendedor:socios_natillera(socio:socios(nombre))')
      .eq('actividad_id', actividadSeleccionada.value.id)
      .eq('numero', digitos.padStart(2, '0'))
      .maybeSingle()
    // Si el usuario siguió escribiendo, esta respuesta ya no aplica
    if (id !== consultaGanadorPrevio) return
    cargandoGanadorPrevio.value = false
    if (!data) {
      ganadorPrevioLiquidar.value = { tipo: 'sin_vender' }
      return
    }
    const comprador = String(data.nombre_comprador || '').trim()
    if (comprador.toLowerCase().startsWith('faltante')) {
      ganadorPrevioLiquidar.value = { tipo: 'natillera' }
      return
    }
    const vendedor = data.socio_vendedor?.socio?.nombre || ''
    ganadorPrevioLiquidar.value = {
      tipo: 'socio',
      nombre: comprador || vendedor || 'Desconocido',
      vendedor: comprador && vendedor && vendedor !== comprador ? vendedor : ''
    }
  }
)
const formPagarRifa = reactive({
  numero: '',
  nombreComprador: '',
  valor: 0,
  yaPago: false
})
// Bloquear scroll del body cuando las modales están abiertas
useBodyScrollLock(modalNuevaActividad)
useBodyScrollLock(modalDetalleActividad)
useBodyScrollLock(mostrarModalBienvenida)
useBodyScrollLock(modalVentaRifa)
useBodyScrollLock(modalPagarRifa)
useBodyScrollLock(modalLiquidarActividad)
useBodyScrollLock(modalConfirmarLiquidacionNegativa)
useBodyScrollLock(modalGanadorRifa)
useBodyScrollLock(computed(() => !!grupoGanadoresSeleccionado.value))
useBodyScrollLock(computed(() => !!actividadParaDesglosePagos.value))
useBodyScrollLock(computed(() => !!actividadParaPorPagar.value))
useBodyScrollLock(modalEditarActividad)
useBodyScrollLock(modalAsignarFaltante)
useBodyScrollLock(modalConfirmarAsignarFaltanteTodosMeses)
useBodyScrollLock(computed(() => !!actividadAEliminar.value))
useBodyScrollLock(computed(() => !!grupoAEliminar.value))
useBodyScrollLock(modalCobroSocio)
useBodyScrollLock(computed(() => !!comprobanteActividad.value))

// FAB flotante: aparece cuando la cabecera (con «Registrar actividad») sale del viewport
const headerRef = ref(null)
const headerVisible = ref(true)
let headerObserver = null
// Lee `guiaActiva`, declarada más abajo: al ser computed solo se evalúa al pintar,
// cuando el setup ya terminó (no repetir el patrón con un watch, que sí evaluaría ya).
const mostrarFab = computed(() =>
  !cargaInicial.value &&
  actividades.value.length > 0 &&
  !headerVisible.value &&
  !hayModalAbiertaActividades.value &&
  !guiaActiva.value
)

// Cualquier modal de la pantalla abierta: el recorrido guiado espera a que no quede ninguna
const hayModalAbiertaActividades = computed(() =>
  modalNuevaActividad.value || modalDetalleActividad.value || mostrarModalBienvenida.value ||
  modalVentaRifa.value || modalPagarRifa.value || modalLiquidarActividad.value ||
  modalConfirmarLiquidacionNegativa.value || modalGanadorRifa.value || modalEditarActividad.value ||
  modalAsignarFaltante.value || modalConfirmarAsignarFaltanteTodosMeses.value ||
  !!grupoGanadoresSeleccionado.value ||
  !!actividadParaDesglosePagos.value || !!actividadParaPorPagar.value || !!actividadAEliminar.value || !!grupoAEliminar.value
)

// Natiscroll por modal: velo + «Desliza para ver más» mientras el cuerpo tenga overflow
// y no se haya llegado al final (skill natillerapp-modals). Cada modal con cuerpo
// scrolleable expone { scrollRef, hayMas, onScroll }.
const { scrollRef: refScrollNuevaActividad, hayMas: hayMasNuevaActividad, onScroll: onScrollNuevaActividad } = useNatiscroll(modalNuevaActividad)
const { scrollRef: refScrollDetalle, hayMas: hayMasDetalle, onScroll: onScrollDetalle } = useNatiscroll(modalDetalleActividad)
const { scrollRef: refScrollLiquidar, hayMas: hayMasLiquidar, onScroll: onScrollLiquidar } = useNatiscroll(modalLiquidarActividad)
const { scrollRef: refScrollGanadorRifa, hayMas: hayMasGanadorRifa, onScroll: onScrollGanadorRifa } = useNatiscroll(modalGanadorRifa)
const { scrollRef: refScrollDesglose, hayMas: hayMasDesglose, onScroll: onScrollDesglose } = useNatiscroll(computed(() => !!actividadParaDesglosePagos.value))
const { scrollRef: refScrollPorPagar, hayMas: hayMasPorPagar, onScroll: onScrollPorPagar } = useNatiscroll(computed(() => !!actividadParaPorPagar.value))
const { scrollRef: refScrollGanadoresGrupo, hayMas: hayMasGanadoresGrupo, onScroll: onScrollGanadoresGrupo } = useNatiscroll(computed(() => !!grupoGanadoresSeleccionado.value))
const { scrollRef: refScrollVentaRifa, hayMas: hayMasVentaRifa, onScroll: onScrollVentaRifa } = useNatiscroll(modalVentaRifa)
const { scrollRef: refScrollPagarRifa, hayMas: hayMasPagarRifa, onScroll: onScrollPagarRifa } = useNatiscroll(modalPagarRifa)
const { scrollRef: refScrollAsignarFaltante, hayMas: hayMasAsignarFaltante, onScroll: onScrollAsignarFaltante } = useNatiscroll(modalAsignarFaltante)
const { scrollRef: refScrollBienvenida, hayMas: hayMasBienvenida, onScroll: onScrollBienvenida } = useNatiscroll(mostrarModalBienvenida)
const { scrollRef: refScrollCobroSocio, hayMas: hayMasCobroSocio, onScroll: onScrollCobroSocio } = useNatiscroll(modalCobroSocio)
const { scrollRef: refScrollComprobante, hayMas: hayMasComprobante, onScroll: onScrollComprobante } = useNatiscroll(computed(() => !!comprobanteActividad.value))
const { scrollRef: refScrollEditarActividad, hayMas: hayMasEditarActividad, onScroll: onScrollEditarActividad } = useNatiscroll(modalEditarActividad)
const { scrollRef: refScrollConfirmarNegativa, hayMas: hayMasConfirmarNegativa, onScroll: onScrollConfirmarNegativa } = useNatiscroll(modalConfirmarLiquidacionNegativa)

// Opciones para el dropdown de tipo de actividad (ítems estilizados)
const opcionesTipoActividad = [
  { value: 'rifa', label: 'Rifa', icon: TicketIcon, bgIcon: 'bg-natillera-500', textColor: 'text-natillera-700 oscuro:text-natillera-300', desc: 'Números y sorteos' },
  { value: 'bingo', label: 'Bingo', icon: SparklesIcon, bgIcon: 'bg-amber-500', textColor: 'text-amber-700 oscuro:text-amber-300', desc: 'Juego de azar' },
  { value: 'venta', label: 'Venta', icon: ShoppingBagIcon, bgIcon: 'bg-blue-500', textColor: 'text-blue-700 oscuro:text-blue-300', desc: 'Venta de productos' },
  { value: 'evento', label: 'Evento', icon: CalendarIcon, bgIcon: 'bg-purple-500', textColor: 'text-purple-700 oscuro:text-purple-300', desc: 'Eventos y celebraciones' },
  { value: 'otro', label: 'Otro', icon: ClipboardDocumentListIcon, bgIcon: 'bg-slate-500', /* tema-fijo: fondo sólido con icono blanco */ textColor: 'text-slate-700 oscuro:text-texto-medio', desc: 'Otra actividad' }
]
// Opciones para cuándo se juega la rifa (solo actividades tipo rifa en curso)
const opcionesCuandoJuegoRifa = [
  { value: 'primera_quincena', label: 'Primera quincena' },
  { value: 'segunda_quincena', label: 'Segunda quincena' },
  { value: 'viernes_despues_primera', label: 'Viernes después de la 1ª quincena' },
  { value: 'viernes_despues_segunda', label: 'Viernes después de la 2ª quincena' },
  { value: 'fecha_especifica', label: 'Fecha específica' }
]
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
// Generar lista de años (desde 2 años atrás hasta 5 años adelante)
const anioActual = new Date().getFullYear()
const aniosDisponibles = computed(() => {
  const anios = []
  for (let i = anioActual - 2; i <= anioActual + 5; i++) {
    anios.push(i)
  }
  return anios
})
const formActividad = reactive({
  tipoProceso: 'liquidar', // 'liquidar' o 'en_curso'
  tipo: 'rifa',
  descripcion: '',
  ingresos: 0,
  gastos: 0,
  fechaLimitePago: '',
  tipoValores: 'iguales', // 'iguales' o 'diferentes'
  valorIgual: 0, // Valor único cuando tipoValores es 'iguales'
  valoresPorSocio: {}, // { socio_natillera_id: valor }
  // Campo para período seleccionado (reemplaza mesPago y anioPago)
  periodoSeleccionado: null, // { mes, anio } o null
  quincenaPago: null, // 1 o 2, solo si la natillera es quincenal
  // Campos legacy para compatibilidad (se mantienen pero se derivan de periodoSeleccionado)
  mesPago: new Date().getMonth() + 1, // Mes actual (1-12) - se actualiza desde periodoSeleccionado
  anioPago: new Date().getFullYear(), // Se actualiza desde periodoSeleccionado
  // Campo para múltiples meses (esMultiplesMeses usado en template; actividadMultiplesMeses legacy)
  esMultiplesMeses: false,
  actividadMultiplesMeses: false,
  mesesSeleccionados: [], // Array de objetos { mes, anio } para múltiples meses
  // Campo para tipo de rifa
  tipoRifa: null, // 'manual' o 'aleatoria', solo aplica cuando tipo === 'rifa'
  // Campo para cantidad de números por socio (solo para rifa automática)
  cantidadNumerosPorSocio: null,
  // Fecha de juego de la rifa (solo tipo rifa, en curso)
  cuandoJuegoRifa: null, // 'primera_quincena' | 'segunda_quincena' | 'viernes_despues_primera' | 'viernes_despues_segunda' | 'fecha_especifica'
  fechaJuegoRifa: '', // fecha YYYY-MM-DD cuando un solo mes y fecha_especifica
  fechasJuegoPorMes: {} // { 'mes-anio': 'YYYY-MM-DD' } cuando múltiples meses y fecha_especifica
})

// Cuántos números se van a repartir en total (el tope físico de la rifa es 100)
const totalNumerosRifaAuto = computed(() =>
  socios.value.length * (Number(formActividad.cantidadNumerosPorSocio) || 0)
)
// Pantalla de espera del reparto de números (rifa automática)
const generandoNumerosRifa = ref(false)

// Estado del par «Todos / Ninguno» de la selección de meses. Con una selección parcial
// los dos quedan apagados: ninguno describe lo que hay.
const ningunMesMarcado = computed(() => formActividad.mesesSeleccionados.length === 0)
const todosLosMesesMarcados = computed(() =>
  mesesDelPeriodo.value.length > 0 &&
  formActividad.mesesSeleccionados.length === mesesDelPeriodo.value.length
)
// El modo de rifa (manual / automático) solo aplica a rifas que se van a cobrar
const muestraModoRifa = computed(() =>
  formActividad.tipoProceso === 'en_curso' && formActividad.tipo === 'rifa'
)
// ─── Asistente de «Nueva actividad» ─────────────────────────────────────────
// El formulario tenía ocho bloques en una sola tirada de scroll. Se reparten en pasos:
// qué actividad es, cuándo se paga (solo en curso) y las cifras.
const pasoWizard = ref('que')
const pasosWizard = computed(() => {
  const enCurso = formActividad.tipoProceso === 'en_curso'
  return [
    { id: 'que', titulo: 'Actividad' },
    // Al liquidar no hay fechas de cobro que pedir: ese paso no existe
    ...(enCurso ? [{ id: 'cuando', titulo: 'Fechas' }] : []),
    { id: 'valores', titulo: enCurso ? 'Cobro' : 'Resultados' }
  ]
})
const indicePasoWizard = computed(() => {
  const i = pasosWizard.value.findIndex((paso) => paso.id === pasoWizard.value)
  return i === -1 ? 0 : i
})
const esUltimoPasoWizard = computed(() => indicePasoWizard.value === pasosWizard.value.length - 1)
/** Qué impide avanzar desde el paso actual; cadena vacía = se puede seguir. */
const faltaEnPasoWizard = computed(() => {
  if (pasoWizard.value === 'que') {
    if (!formActividad.tipoProceso) return 'Elige si la vas a liquidar o está en curso'
    if (!formActividad.tipo) return 'Elige el tipo de actividad'
    if (!formActividad.descripcion?.trim()) return 'Ponle un nombre a la actividad'
  }
  return ''
})
function irAPasoWizard(indice) {
  const paso = pasosWizard.value[indice]
  if (!paso) return
  pasoWizard.value = paso.id
  // Cada paso empieza arriba: si no, se entra a mitad del scroll del anterior
  refScrollNuevaActividad.value?.scrollTo({ top: 0, behavior: 'smooth' })
}
function pasoWizardSiguiente() {
  if (faltaEnPasoWizard.value) return
  irAPasoWizard(indicePasoWizard.value + 1)
}
function pasoWizardAtras() {
  irAPasoWizard(indicePasoWizard.value - 1)
}
// Abrir el formulario siempre empieza por el principio
watch(modalNuevaActividad, (abierta) => {
  if (abierta) pasoWizard.value = 'que'
})
// Cambiar de liquidar a en curso (o al revés) puede dejar el paso actual sin existir
watch(pasosWizard, (pasos) => {
  if (!pasos.some((paso) => paso.id === pasoWizard.value)) pasoWizard.value = pasos[0].id
})

const totalIngresos = computed(() => 
  actividades.value.reduce((sum, a) => {
    if (a.estado === 'en_curso') {
      return sum + (a.total_pagado || 0) // Para actividades en curso, usar lo recaudado
    }
    return sum + (a.ingresos || 0)
  }, 0)
)
const totalGastos = computed(() => 
  actividades.value.reduce((sum, a) => sum + (a.gastos || 0), 0)
)
// Solo las rifas dependen de "liquidar" para sumar a utilidad; el resto al pagarse suma.
// Las rifas en curso: lo recaudado se ve en el acumulado de la actividad, no en utilidades.
const utilidadTotal = computed(() => 
  actividades.value.reduce((sum, a) => {
    if (a.estado === 'liquidada') return sum + (a.utilidad || 0)
    if (a.estado === 'en_curso' && a.tipo === 'rifa') return sum
    if (a.estado === 'en_curso') return sum + ((a.total_pagado || 0) - (a.gastos || 0))
    return sum + (a.utilidad || 0)
  }, 0)
)
const totalesGanadoresGrupo = computed(() => {
  const g = grupoGanadoresSeleccionado.value
  if (!g?.actividades) return { recogido: 0, entregado: 0, natillera: 0 }
  const rifas = (g.actividades || []).filter(a => a.tipo === 'rifa' && a.estado === 'liquidada')
  return {
    recogido: rifas.reduce((s, a) => s + (parseFloat(a.ingresos) || 0), 0),
    entregado: rifas.reduce((s, a) => s + (parseFloat(a.gastos) || 0), 0),
    natillera: rifas.reduce((s, a) => s + (parseFloat(a.utilidad) || 0), 0)
  }
})
const totalARecaudar = computed(() => {
  if (formActividad.tipoProceso === 'en_curso' && formActividad.tipoValores === 'iguales') {
    return (formActividad.valorIgual || 0) * socios.value.length
  }
  return Object.values(formActividad.valoresPorSocio).reduce((sum, valor) => sum + (Number(valor) || 0), 0)
})
// Números de rifa ordenados numéricamente (00-99)
const numerosRifaOrdenados = computed(() => {
  return Object.values(numerosRifa.value)
    .sort((a, b) => {
      // Convertir a número para ordenar correctamente
      const numA = parseInt(a.numero, 10)
      const numB = parseInt(b.numero, 10)
      return numA - numB
    })
})
// Números de rifa filtrados por estado
const numerosRifaFiltrados = computed(() => {
  if (filtroEstadoRifa.value === 'todos') {
    return numerosRifaOrdenados.value
  }
  return numerosRifaOrdenados.value.filter(numero => numero.estado === filtroEstadoRifa.value)
})
// Total proyecto para rifa manual (100 números * valor de la rifa)
const totalProyectoRifa = computed(() => {
  if (actividadSeleccionada.value?.tipo === 'rifa' && actividadSeleccionada.value?.tipo_rifa === 'manual') {
    const valorRifa = Number(actividadSeleccionada.value.valor_rifa) || 0
    return 100 * valorRifa
  }
  return 0
})
// Total recaudado para rifa manual (suma de valores de números con estado "pagado")
const totalRecaudadoRifa = computed(() => {
  if (actividadSeleccionada.value?.tipo === 'rifa' && actividadSeleccionada.value?.tipo_rifa === 'manual') {
    return numerosRifaOrdenados.value
      .filter(n => n.estado === 'pagado')
      .reduce((sum, n) => sum + (Number(n.valor) || 0), 0)
  }
  return 0
})
// Totales del detalle (asignado/recaudado) — pareja correcta según tipo de rifa, para
// los indicadores destacados y la barra de progreso del modal de detalle.
const detalleAsignado = computed(() => {
  const a = actividadSeleccionada.value
  if (!a) return 0
  return a.tipo === 'rifa' && a.tipo_rifa === 'manual' ? totalProyectoRifa.value : (a.total_asignado || 0)
})
const detalleRecaudado = computed(() => {
  const a = actividadSeleccionada.value
  if (!a) return 0
  return a.tipo === 'rifa' && a.tipo_rifa === 'manual' ? totalRecaudadoRifa.value : (a.total_pagado || 0)
})
const detallePctRecaudado = computed(() => {
  const asig = detalleAsignado.value
  if (!asig || asig <= 0) return 0
  return Math.min(100, Math.round((detalleRecaudado.value / asig) * 100))
})
// Total recaudado para liquidación (rifa manual: solo pagados, otras actividades: total_pagado)
const totalRecaudadoLiquidar = computed(() => {
  if (actividadSeleccionada.value?.tipo === 'rifa' && actividadSeleccionada.value?.tipo_rifa === 'manual') {
    return totalRecaudadoRifa.value
  }
  return actividadSeleccionada.value?.total_pagado || 0
})
const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
// Etiqueta de período de una actividad de serie: es lo que de verdad la distingue de sus
// hermanas (todas comparten descripción base), así que se usa como título dentro del grupo
function etiquetaPeriodo(actividad) {
  if (!actividad?.mes_pago) {
    // Sin mes: caer al sufijo de la descripción («Rifa navideña - Enero» → «Enero»)
    const desc = actividad?.descripcion || ''
    return desc.includes(' - ') ? desc.split(' - ').slice(1).join(' - ') : ''
  }
  const mes = MESES_CORTOS[actividad.mes_pago - 1] || ''
  const anio = actividad.anio_pago ? ` ${actividad.anio_pago}` : ''
  const quincena = actividad.quincena ? ` · Q${actividad.quincena}` : ''
  return `${mes}${anio}${quincena}`
}
const opcionesFiltroEstado = [
  { value: 'todas', label: 'Todas' },
  { value: 'en_curso', label: 'En curso' },
  { value: 'finalizadas', label: 'Finalizadas' }
]
// Icono real del tipo de actividad: el cubo genérico no dejaba distinguir una serie de
// rifas de una de ventas sin leer el texto
function iconoDeTipo(tipo, tipoRifa = null) {
  if (tipo === 'rifa' && tipoRifa === 'manual') return PencilSquareIcon
  if (tipo === 'rifa' && tipoRifa === 'aleatoria') return CubeIcon
  const opcion = opcionesTipoActividad.find(o => o.value === tipo)
  return opcion?.icon || ClipboardDocumentListIcon
}
// Resumen agregado de una serie: lo que permite entender el grupo sin abrirlo
function resumirGrupo(lista) {
  const liquidadas = lista.filter(a => a.estado === 'liquidada' || !a.estado)
  const enCurso = lista.filter(a => a.estado === 'en_curso')
  const asignado = enCurso.reduce((t, a) => t + (Number(a.total_asignado) || 0), 0)
  const recaudado = enCurso.reduce((t, a) => t + (Number(a.total_pagado) || 0), 0)
  const utilidad = liquidadas.reduce((t, a) => t + (Number(a.utilidad) || 0), 0)
  const conPeriodo = lista.filter(a => a.mes_pago)
  const primero = conPeriodo[0]
  const ultimo = conPeriodo[conPeriodo.length - 1]
  const rango = primero
    ? (primero === ultimo || etiquetaPeriodo(primero) === etiquetaPeriodo(ultimo)
        ? etiquetaPeriodo(primero)
        : `${etiquetaPeriodo(primero)} – ${etiquetaPeriodo(ultimo)}`)
    : ''
  return {
    total: lista.length,
    liquidadas: liquidadas.length,
    enCurso: enCurso.length,
    todoLiquidado: enCurso.length === 0,
    asignado,
    recaudado,
    utilidad,
    pctRecaudado: asignado > 0 ? Math.min(100, Math.round((recaudado / asignado) * 100)) : 0,
    pctAvance: lista.length > 0 ? Math.round((liquidadas.length / lista.length) * 100) : 0,
    rango
  }
}
// Agrupar actividades por actividad_serie_id
const actividadesAgrupadas = computed(() => {
  const grupos = new Map()
  const actividadesIndividuales = []

  actividades.value.forEach(actividad => {
    if (!actividad || !actividad.id) return
    const serieId = actividad.actividad_serie_id
    if (serieId && serieId !== 'null' && serieId !== '') {
      if (!grupos.has(serieId)) {
        // Descripción base: sin el sufijo de mes, que se muestra por actividad
        const descripcionBase = actividad.descripcion && actividad.descripcion.includes(' - ')
          ? actividad.descripcion.split(' - ')[0]
          : (actividad.descripcion || 'Sin descripción')
        grupos.set(serieId, {
          serieId,
          actividades: [],
          descripcionBase,
          tipoActividad: actividad.tipo,
          tipoRifa: actividad.tipo_rifa
        })
      }
      grupos.get(serieId).actividades.push(actividad)
      return
    }
    actividadesIndividuales.push({ tipo: 'individual', actividad })
  })

  const gruposArray = Array.from(grupos.values()).map(grupo => {
    grupo.actividades.sort((a, b) => {
      if (a.anio_pago && a.mes_pago && b.anio_pago && b.mes_pago) {
        if (a.anio_pago !== b.anio_pago) return a.anio_pago - b.anio_pago
        return a.mes_pago - b.mes_pago
      }
      return 0
    })
    return {
      tipo: 'grupo', // primero, para que no lo pise ninguna propiedad del grupo
      serieId: grupo.serieId,
      actividades: grupo.actividades,
      descripcionBase: grupo.descripcionBase,
      tipoActividad: grupo.tipoActividad,
      tipoRifa: grupo.tipoRifa,
      resumen: resumirGrupo(grupo.actividades)
    }
  })

  const individualesValidas = actividadesIndividuales.filter(item => item?.actividad?.id)
  return [...gruposArray, ...individualesValidas]
})
// Búsqueda y filtro de estado: los comparten la vista Normal y la Agrupada, por eso la
// toolbar vive fuera de ambas
const busquedaActividades = ref('')
const filtroEstado = ref('todas') // 'todas' | 'en_curso' | 'finalizadas'
function coincideEstado(actividad) {
  if (filtroEstado.value === 'en_curso') return actividad.estado === 'en_curso'
  if (filtroEstado.value === 'finalizadas') return actividad.estado !== 'en_curso'
  return true
}
// Vista Normal: lista plana ya filtrada
const actividadesFiltradas = computed(() => {
  const texto = normalizeText(busquedaActividades.value.trim())
  return actividades.value.filter(a => {
    if (!coincideEstado(a)) return false
    if (!texto) return true
    return normalizeText(a.descripcion || '').includes(texto) ||
      normalizeText(a.tipo || '').includes(texto) ||
      normalizeText(etiquetaPeriodo(a)).includes(texto)
  })
})
const itemsAgrupadosFiltrados = computed(() => {
  const texto = normalizeText(busquedaActividades.value.trim())
  return actividadesAgrupadas.value
    .map(item => {
      if (item.tipo !== 'grupo') return item
      // En un grupo se filtran también sus actividades, para que al abrirlo se vea
      // solo lo que coincide con el filtro de estado
      const actividades = item.actividades.filter(coincideEstado)
      if (!actividades.length) return null
      return { ...item, actividades, resumen: resumirGrupo(actividades) }
    })
    .filter(item => {
      if (!item) return false
      if (item.tipo === 'individual') {
        const a = item.actividad
        if (!coincideEstado(a)) return false
        if (!texto) return true
        return normalizeText(a.descripcion || '').includes(texto) || normalizeText(a.tipo || '').includes(texto)
      }
      if (!texto) return true
      if (normalizeText(item.descripcionBase).includes(texto)) return true
      if (normalizeText(item.tipoActividad || '').includes(texto)) return true
      return item.actividades.some(a =>
        normalizeText(a.descripcion || '').includes(texto) || normalizeText(etiquetaPeriodo(a)).includes(texto)
      )
    })
})
const gruposVisibles = computed(() => itemsAgrupadosFiltrados.value.filter(i => i.tipo === 'grupo'))
const sinResultadosFiltro = computed(() => actividades.value.length > 0 && (
  vistaAgrupada.value ? itemsAgrupadosFiltrados.value.length === 0 : actividadesFiltradas.value.length === 0
))
const hayAlgunGrupoExpandido = computed(() =>
  gruposVisibles.value.some(g => gruposExpandidos.value[g.serieId] === true)
)
function alternarTodosLosGrupos() {
  const expandir = !hayAlgunGrupoExpandido.value
  gruposVisibles.value.forEach(g => { gruposExpandidos.value[g.serieId] = expandir })
}
// Al buscar, abrir las series que coinciden: si el término casó con una actividad de
// dentro, dejarla escondida tras un grupo cerrado obliga a un toque de más
watch(busquedaActividades, texto => {
  const abrir = texto.trim().length >= 2
  gruposVisibles.value.forEach(g => { gruposExpandidos.value[g.serieId] = abrir })
})
// Función para obtener números asignados de un socio (rifa automática)
function getNumerosAsignadosSocio(socioId) {
  return numerosAsignadosPorSocio.value[socioId] || []
}
// Función para calcular valores de un socio en rifa automática.
// Valor pagado considera ambos: lo registrado por número (numeros_rifa.estado) y lo registrado por socio (socios_actividad.valor_pagado),
// así si el socio pagó a nivel de socio, se muestra correctamente.
function getValoresSocioRifaAutomatica(socioAct) {
  const numeros = getNumerosAsignadosSocio(socioAct.socio_natillera_id)
  const valorAPagar = numeros.reduce((sum, n) => sum + (n.valor || 0), 0)
  const valorPagadoPorNumeros = numeros
    .filter(n => n.estado === 'pagado')
    .reduce((sum, n) => sum + (n.valor || 0), 0)
  const valorPagadoSocio = Number(socioAct.valor_pagado) || 0
  // Si el socio está marcado como pagado pero no hay valor en números ni en valor_pagado, considerar pago completo
  const pagadoPorEstado = socioAct.estado === 'pagado' && valorAPagar > 0 ? valorAPagar : 0
  const valorPagado = Math.min(
    valorAPagar,
    Math.max(valorPagadoPorNumeros, valorPagadoSocio, pagadoPorEstado)
  )
  const saldo = valorAPagar - valorPagado
  
  return {
    numeros: numeros.map(n => n.numero).sort((a, b) => parseInt(a) - parseInt(b)),
    valorAPagar,
    valorPagado,
    saldo
  }
}
// Para rifa aleatoria: estado mostrado según números (valor pagado vs valor a pagar), así el badge coincide con Valor pagado/Saldo
function getEstadoDisplaySocio(socioAct) {
  if (actividadSeleccionada.value?.tipo === 'rifa' && actividadSeleccionada.value?.tipo_rifa === 'aleatoria') {
    const { valorAPagar, valorPagado, saldo } = getValoresSocioRifaAutomatica(socioAct)
    if (valorAPagar <= 0) return socioAct.estado || 'pendiente'
    if (saldo <= 0) return 'pagado'
    if (valorPagado > 0) return 'parcial'
    return 'pendiente'
  }
  return socioAct.estado || 'pendiente'
}
// Valor efectivamente pagado que ve el usuario en la tarjeta del socio. En rifa aleatoria sale
// de los números (puede superar a socios_actividad.valor_pagado), en el resto de la fila.
function getValorPagadoSocio(socioAct) {
  if (actividadSeleccionada.value?.tipo === 'rifa' && actividadSeleccionada.value?.tipo_rifa === 'aleatoria') {
    return getValoresSocioRifaAutomatica(socioAct).valorPagado
  }
  return Number(socioAct?.valor_pagado) || 0
}

// Abre la confirmación en línea y calcula el impacto real (utilidades, cuota que lo cobró,
// números de rifa) para que el usuario vea qué se va a revertir antes de confirmar.
async function pedirConfirmacionEliminarPago(socioAct) {
  if (soloLectura.value) return
  cancelarCobroSocio() // un solo formulario en línea abierto a la vez
  pagoAEliminar.value = socioAct.id
  previewPago.value = null
  cargandoPreviewPago.value = true
  try {
    const res = await previsualizarEliminacionPagoActividad(socioAct.id)
    if (res.success) {
      previewPago.value = res.resumen
    } else {
      notificationStore.error(res.error || 'No se pudo calcular el impacto de la eliminación', 'Error')
      pagoAEliminar.value = null
    }
  } finally {
    cargandoPreviewPago.value = false
  }
}

function cancelarEliminarPago() {
  pagoAEliminar.value = null
  previewPago.value = null
}

async function confirmarEliminarPagoActividad(socioAct) {
  if (soloLectura.value) return
  if (eliminandoPagoActividad.value) return
  eliminandoPagoActividad.value = true
  try {
    const res = await eliminarPagoActividad(socioAct.id, {
      socioNombre: socioAct.socio_natillera?.socio?.nombre || null,
      natilleraNombre: null,
    })
    if (!res.success) {
      notificationStore.error(res.error || 'No se pudo eliminar el pago', 'Error')
      return
    }

    cancelarEliminarPago()
    // Recargar: el detalle (valores del socio) y la lista (totales de la actividad).
    if (actividadSeleccionada.value) await verDetalleActividad(actividadSeleccionada.value)
    await fetchActividades()

    const problemas = res.problemas || []
    if (problemas.length > 0) {
      notificationStore.warning(
        'El pago se eliminó, pero hay cosas por revisar:\n• ' + problemas.join('\n• '),
        'Revisar'
      )
    } else {
      notificationStore.success(
        `Se eliminó el pago de $${formatMoney(res.valorRevertido || 0)}`,
        'Pago eliminado'
      )
    }
  } catch (e) {
    console.error('Error eliminando el pago de la actividad:', e)
    notificationStore.error(e.message || 'No se pudo eliminar el pago', 'Error')
  } finally {
    eliminandoPagoActividad.value = false
  }
}

// Función para verificar si un socio tiene el número buscado
function socioTieneNumero(socioAct) {
  if (!busquedaNumero.value) return true
  const numeros = getValoresSocioRifaAutomatica(socioAct).numeros
  const busqueda = busquedaNumero.value.trim().padStart(2, '0')
  return numeros.some(n => n === busqueda || n.includes(busquedaNumero.value.trim()))
}
// Función para verificar si un faltante tiene el número buscado
function faltanteTieneNumero(faltante) {
  if (!busquedaNumero.value) return true
  const busqueda = busquedaNumero.value.trim().padStart(2, '0')
  return faltante.numeros.some(n => n.numero === busqueda || n.numero.includes(busquedaNumero.value.trim()))
}
// Coincidencia de un socio con la búsqueda: por nombre (siempre) o por número (rifa aleatoria)
function socioCoincideBusqueda(socioAct) {
  const q = normalizeText(busquedaNumero.value)
  if (!q) return true
  const nombre = normalizeText(socioAct.socio_natillera?.socio?.nombre)
  if (nombre.includes(q)) return true
  if (actividadSeleccionada.value?.tipo === 'rifa' && actividadSeleccionada.value?.tipo_rifa === 'aleatoria') {
    return socioTieneNumero(socioAct)
  }
  return false
}
// Computed para filtrar socios según búsqueda (por número o por nombre)
const sociosFiltrados = computed(() => {
  if (!(busquedaNumero.value || '').trim()) return sociosActividad.value
  return sociosActividad.value.filter(socio => socioCoincideBusqueda(socio))
})
// Computed para filtrar faltantes según búsqueda
const faltantesFiltrados = computed(() => {
  if (!busquedaNumero.value || !(actividadSeleccionada.value?.tipo === 'rifa' && actividadSeleccionada.value?.tipo_rifa === 'aleatoria')) {
    return faltantes.value
  }
  return faltantes.value.filter(faltante => faltanteTieneNumero(faltante))
})
// Actividades del mismo grupo que la actividad seleccionada (todas las rifas del grupo)
const actividadesDeLaSerieActual = computed(() => {
  const a = actividadSeleccionada.value
  if (!a?.id) return []
  const idActual = String(a.id)
  const agrupadas = actividadesAgrupadas.value
  for (const item of agrupadas) {
    if (item.tipo === 'grupo' && Array.isArray(item.actividades) && item.actividades.length > 0) {
      const estaEnEsteGrupo = item.actividades.some(act => act && String(act.id) === idActual)
      if (estaEnEsteGrupo) return [...item.actividades]
    }
    if (item.tipo === 'individual' && item.actividad && String(item.actividad.id) === idActual) return [a]
  }
  return [a]
})
// Actividades del grupo desde la actual en adelante (por fecha: anio_pago, mes_pago). Hacia atrás no se asignan.
const actividadesDelGrupoDesdeActualEnAdelante = computed(() => {
  const lista = actividadesDeLaSerieActual.value
  if (lista.length <= 1) return lista
  const a = actividadSeleccionada.value
  if (!a?.id) return [a].filter(Boolean)
  const ordenadas = [...lista].sort((x, y) => {
    const anioX = Number(x.anio_pago) || 0
    const anioY = Number(y.anio_pago) || 0
    if (anioX !== anioY) return anioX - anioY
    return (Number(x.mes_pago) || 0) - (Number(y.mes_pago) || 0)
  })
  const idx = ordenadas.findIndex(act => String(act.id) === String(a.id))
  if (idx < 0) return [a]
  return ordenadas.slice(idx)
})
// Computed para obtener socios sin números asignados (en esta actividad)
// Incluye tanto socios sin registro en la actividad como socios con registro pero 0 números
const sociosSinNumeros = computed(() => {
  if (!actividadSeleccionada.value || actividadSeleccionada.value.tipo !== 'rifa' || actividadSeleccionada.value.tipo_rifa !== 'aleatoria') {
    return []
  }
  
  // Obtener IDs de socios que ya tienen números asignados en esta actividad
  const sociosConNumeros = new Set(
    Object.keys(numerosAsignadosPorSocio.value).map(id => String(id))
  )
  
  // Obtener todos los socios de la natillera (socios_natillera activos)
  const todosLosSocios = socios.value || []
  
  // Elegibles: socios de la natillera que NO tienen números asignados en esta actividad.
  // No excluimos por tener registro en socios_actividad: un socio puede tener registro y 0 números.
  const sociosElegibles = todosLosSocios.filter(socio => {
    const socioId = String(socio.id)
    if (sociosConNumeros.has(socioId)) return false
    const numerosDelSocio = getNumerosAsignadosSocio(socio.id)
    if (numerosDelSocio.length > 0) return false
    return true
  })
  
  // Convertir a formato socios_actividad para mantener consistencia en el template
  // El objeto 'socio' ya tiene la estructura: { id, ..., socio: { nombre, telefono, ... } }
  // Necesitamos mantener esa estructura para que el template funcione correctamente
  return sociosElegibles.map(socioNatillera => ({
    id: null, // No tiene registro en socios_actividad aún
    socio_natillera_id: socioNatillera.id,
    socio_natillera: socioNatillera, // Este objeto ya tiene la estructura correcta con 'socio' anidado
    valor_asignado: 0,
    valor_pagado: 0,
    estado: 'pendiente'
  }))
})
// Utilidad calculada para liquidación
const utilidadLiquidar = computed(() => {
  const recaudado = totalRecaudadoLiquidar.value
  const premio = formLiquidar.premioEntregado || 0
  return recaudado - premio
})
// Número ganador válido (1 o 2 dígitos, 0-99) para liquidar rifa
const numeroGanadorValido = computed(() => {
  const n = String(formLiquidar.numeroGanador || '').replace(/\D/g, '')
  if (n.length === 0) return false
  const num = parseInt(n, 10)
  return num >= 0 && num <= 99
})
function formatMoney(value) {
  return new Intl.NumberFormat('es-CO').format(value || 0)
}
// Función para formatear número con separador de miles (punto)
function formatNumberWithSeparator(value) {
  if (!value && value !== 0) return ''
  const numStr = String(value).replace(/\./g, '')
  return numStr.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}
// Función para parsear número con separador de miles
function parseNumberWithSeparator(value) {
  if (!value) return 0
  const numStr = String(value).replace(/\./g, '')
  const num = parseFloat(numStr) || 0
  return num
}
// Formatear valor para input: miles con punto, decimales con coma (es-CO)
function formatMilesInput(value) {
  if (value === null || value === undefined || value === '') return ''
  const num = Number(value)
  if (isNaN(num)) return ''
  const [intPart, decPart] = num.toFixed(2).split('.')
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const decTrimmed = decPart.replace(/0+$/, '')
  if (!decTrimmed) return formattedInt
  return formattedInt + ',' + decTrimmed
}
// Parsear valor de input con punto como miles y coma como decimal
function parseMilesInput(str) {
  if (!str || typeof str !== 'string') return 0
  const cleaned = str.trim().replace(/\./g, '').replace(',', '.')
  const num = parseFloat(cleaned)
  return isNaN(num) ? 0 : num
}
// Nota: se retiró la abreviatura K/M. Las cifras se muestran siempre en miles con
// separador es-CO (igual que formatMoney). Se mantiene el nombre por compatibilidad
// con el markup existente (spans móvil/desktop).
function formatMoneyCompact(value) {
  return new Intl.NumberFormat('es-CO').format(Number(value) || 0)
}
function getEstadoLabel(estado) {
  const labels = {
    pendiente: 'Pendiente',
    parcial: 'Parcial',
    pagado: 'Pagado',
    mora: 'En Mora'
  }
  return labels[estado] || estado
}
// Funciones para expandir/colapsar grupos
function toggleGrupo(serieId) {
  gruposExpandidos.value[serieId] = !gruposExpandidos.value[serieId]
}
function isGrupoExpandido(serieId) {
  return gruposExpandidos.value[serieId] === true
}
// Función para exportar un grupo de actividades a Excel
/*
 * En iOS, `XLSX.writeFile` descarga con un enlace sobre un blob: en la PWA instalada no
 * hace nada y en Safari abre una vista previa sin forma clara de guardar. Allí se intenta
 * la hoja de compartir («Guardar en Archivos»). Esta exportación consulta Supabase actividad
 * por actividad antes de armar el libro, así que el gesto del toque suele haber caducado
 * cuando se llega aquí y Safari rechaza `share` con NotAllowedError: en ese caso se vuelve
 * a `writeFile`, que es lo que había. Precargar los datos no es viable sin cambiar el flujo.
 */
function entregarLibroExcel(wb, nombreArchivo) {
  if (!detectIosPlatform()) {
    XLSX.writeFile(wb, nombreArchivo)
    return
  }
  const datos = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
  const archivo = new File([datos], nombreArchivo, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  })
  if (!navigator.canShare?.({ files: [archivo] })) {
    XLSX.writeFile(wb, nombreArchivo)
    return
  }
  navigator.share({ files: [archivo] }).catch(e => {
    if (e?.name !== 'AbortError') XLSX.writeFile(wb, nombreArchivo)
  })
}
async function exportarGrupoAExcel(grupo) {
  try {
    await ensureXLSX()
    // Verificar si es una rifa
    const esRifa = grupo.tipoActividad === 'rifa'
    
    // Obtener información de socios_actividad para cada actividad del grupo
    const datosExportar = []
    const datosRifaSocios = [] // Para la pestaña de socios con números (solo rifas)
    
    for (const actividad of grupo.actividades) {
      const nombreMes = actividad.mes_pago 
        ? meses.find(m => m.value === actividad.mes_pago)?.label || `Mes ${actividad.mes_pago}`
        : 'N/A'
      
      // Obtener socios_actividad para esta actividad
      const { data: sociosActividad, error } = await supabase
        .from('socios_actividad')
        .select(`
          *,
          socio_natillera:socios_natillera(
            *,
            socio:socios(*)
          )
        `)
        .eq('actividad_id', actividad.id)
        .order('created_at', { ascending: true })
      
      if (error) {
        console.error('Error obteniendo socios_actividad:', error)
        continue
      }
      
      // Si es rifa, obtener números de rifa
      let numerosRifa = []
      if (esRifa) {
        const { data: numerosData, error: errorNumeros } = await supabase
          .from('numeros_rifa')
          .select(`
            *,
            socio_vendedor:socios_natillera(
              *,
              socio:socios(*)
            )
          `)
          .eq('actividad_id', actividad.id)
          .order('numero', { ascending: true })
        
        if (!errorNumeros && numerosData) {
          numerosRifa = numerosData
        }
      }
      
      // Agregar datos de cada socio
      if (sociosActividad && sociosActividad.length > 0) {
        // Lo que un socio retirado dejó sin pagar no se exporta como pendiente
        sociosActividad.filter(sa => filaActividadVisible(sa)).forEach(sa => {
          const nombreSocio = sa.socio_natillera?.socio?.nombre || 'N/A'
          
          // Para rifas: obtener números asignados a este socio
          let numerosSocio = []
          if (esRifa && numerosRifa.length > 0) {
            numerosSocio = numerosRifa
              .filter(n => n.socio_vendedor_id === sa.socio_natillera_id)
              .map(n => n.numero)
              .sort((a, b) => parseInt(a) - parseInt(b))
          }
          
          // Datos para la pestaña general (o cifras si es rifa)
          datosExportar.push({
            'Mes': nombreMes,
            'Año': actividad.anio_pago || 'N/A',
            'Socio': nombreSocio,
            'Valor Asignado': sa.valor_asignado || 0,
            'Valor Pagado': sa.valor_pagado || 0,
            'Valor Pendiente': (sa.valor_asignado || 0) - (sa.valor_pagado || 0),
            'Estado': sa.estado === 'pagado' ? 'Pagado' : 
                     sa.estado === 'parcial' ? 'Parcial' : 
                     sa.estado === 'mora' ? 'En Mora' : 'Pendiente',
            'Fecha Límite': sa.fecha_limite_pago ? formatDate(sa.fecha_limite_pago) : 'N/A'
          })
          
          // Para rifas: datos para la pestaña de socios con números
          if (esRifa) {
            datosRifaSocios.push({
              'Mes': nombreMes,
              'Año': actividad.anio_pago || 'N/A',
              'Socio': nombreSocio,
              'Números': numerosSocio.length > 0 ? numerosSocio.join(', ') : 'Sin números',
              'Cantidad Números': numerosSocio.length,
              'Valor Asignado': sa.valor_asignado || 0,
              'Valor Pagado': sa.valor_pagado || 0,
              'Valor Pendiente': (sa.valor_asignado || 0) - (sa.valor_pagado || 0),
              'Estado': sa.estado === 'pagado' ? 'Pagado' : 
                       sa.estado === 'parcial' ? 'Parcial' : 
                       sa.estado === 'mora' ? 'En Mora' : 'Pendiente'
            })
          }
        })
      } else {
        // Si no hay socios_actividad, agregar solo la información de la actividad
        datosExportar.push({
          'Mes': nombreMes,
          'Año': actividad.anio_pago || 'N/A',
          'Socio': 'Sin asignación',
          'Valor Asignado': 0,
          'Valor Pagado': actividad.ingresos || 0,
          'Valor Pendiente': 0,
          'Estado': actividad.estado === 'liquidada' ? 'Liquidada' : actividad.estado || 'N/A',
          'Fecha Límite': actividad.fecha_limite_pago ? formatDate(actividad.fecha_limite_pago) : 'N/A'
        })
      }
    }
    
    if (datosExportar.length === 0 && (!esRifa || datosRifaSocios.length === 0)) {
      notificationStore.warning('No hay datos para exportar en este grupo', 'Advertencia')
      return
    }
    
    // Calcular totales
    const titulo = grupo.descripcionBase
    const totalActividades = grupo.actividades.length
    const totalAsignado = datosExportar.reduce((sum, row) => sum + (Number(row['Valor Asignado']) || 0), 0)
    const totalPagado = datosExportar.reduce((sum, row) => sum + (Number(row['Valor Pagado']) || 0), 0)
    const totalPendiente = datosExportar.reduce((sum, row) => sum + (Number(row['Valor Pendiente']) || 0), 0)
    
    // Crear el libro de trabajo
    const wb = XLSX.utils.book_new()
    
    // Definir estilos y colores
    const colorIndigo = { rgb: '6366F1' } // indigo-500
    const colorIndigoOscuro = { rgb: '4338CA' } // indigo-700
    const colorGrisClaro = { rgb: 'F3F4F6' } // gray-100
    const colorRojo = { rgb: 'DC2626' } // red-600
    const colorNaranja = { rgb: 'F97316' } // orange-500
    const colorAzul = { rgb: '3B82F6' } // blue-500
    
    // Función auxiliar para estilizar una hoja
    function estilizarHoja(ws, columnas, datos, headerRow = 9, infoRows = null) {
      if (infoRows) {
        XLSX.utils.sheet_add_aoa(ws, infoRows, { origin: 'A1' })
      }
      
      XLSX.utils.sheet_add_aoa(ws, [columnas], { origin: `A${headerRow}` })
      XLSX.utils.sheet_add_json(ws, datos, { origin: `A${headerRow + 1}`, skipHeader: true })
      
      const range = XLSX.utils.decode_range(ws['!ref'])
      
      // Estilizar título si hay infoRows
      if (infoRows && infoRows.length > 0) {
        ws['A1'].s = {
          fill: { fgColor: colorIndigo, patternType: 'solid' },
          font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 16 },
          alignment: { horizontal: 'center', vertical: 'center' }
        }
        if (!ws['!merges']) ws['!merges'] = []
        ws['!merges'].push({ s: { r: 0, c: 0 }, e: { r: 0, c: columnas.length - 1 } })
        
        if (infoRows.length > 1) {
          ws['A2'].s = {
            font: { bold: true, sz: 12, color: { rgb: '4B5563' } }
          }
          ws['!merges'].push({ s: { r: 1, c: 0 }, e: { r: 1, c: columnas.length - 1 } })
        }
        
        if (infoRows.length > 3) {
          ws['A4'].s = {
            fill: { fgColor: colorGrisClaro, patternType: 'solid' },
            font: { bold: true, sz: 12, color: { rgb: '1F2937' } }
          }
        }
      }
      
      // Estilizar header
      for (let col = 0; col < columnas.length; col++) {
        const cellAddress = XLSX.utils.encode_cell({ r: headerRow - 1, c: col })
        if (!ws[cellAddress]) continue
        
        ws[cellAddress].s = {
          fill: { fgColor: colorIndigo, patternType: 'solid' },
          font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 11 },
          alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
          border: {
            top: { style: 'thin', color: { rgb: colorIndigoOscuro.rgb } },
            bottom: { style: 'thin', color: { rgb: colorIndigoOscuro.rgb } },
            left: { style: 'thin', color: { rgb: colorIndigoOscuro.rgb } },
            right: { style: 'thin', color: { rgb: colorIndigoOscuro.rgb } }
          }
        }
      }
      
      // Estilizar filas de datos
      for (let row = headerRow; row <= range.e.r; row++) {
        const isEven = (row - headerRow) % 2 === 0
        const dataRow = row - headerRow
        const fila = datos[dataRow]
        
        if (!fila) continue
        
        for (let col = 0; col < columnas.length; col++) {
          const cellAddress = XLSX.utils.encode_cell({ r: row, c: col })
          if (!ws[cellAddress]) continue
          
          const colName = columnas[col]
          let bgColor = isEven ? { rgb: 'FFFFFF' } : colorGrisClaro
          let textColor = { rgb: '1F2937' }
          
          if (colName === 'Estado') {
            const estado = fila['Estado']
            if (estado === 'Pagado') {
              bgColor = { rgb: 'D1FAE5' }
              textColor = { rgb: '047857' }
            } else if (estado === 'En Mora') {
              bgColor = { rgb: 'FEE2E2' }
              textColor = colorRojo
            } else if (estado === 'Parcial') {
              bgColor = { rgb: 'DBEAFE' }
              textColor = colorAzul
            } else if (estado === 'Pendiente') {
              bgColor = { rgb: 'FED7AA' }
              textColor = colorNaranja
            }
          } else if (colName === 'Valor Pagado' && typeof fila['Valor Pagado'] === 'number' && fila['Valor Pagado'] > 0) {
            textColor = { rgb: '047857' }
          } else if (colName === 'Valor Pendiente' && typeof fila['Valor Pendiente'] === 'number' && fila['Valor Pendiente'] > 0) {
            textColor = colorNaranja
          }
          
          ws[cellAddress].s = {
            fill: { fgColor: bgColor, patternType: 'solid' },
            font: { color: textColor, sz: 10 },
            alignment: {
              horizontal: colName.includes('Valor') ? 'right' : 'left',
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
          
          if (colName.includes('Valor') && typeof fila[colName] === 'number') {
            ws[cellAddress].z = '#,##0'
          }
        }
      }
    }
    
    if (esRifa) {
      // PESTAÑA 1: Números por socio (formato de cuadrícula)
      // Mapeo de meses con abreviaturas según la imagen
      const mesesLabels = {
        1: 'ENERO',
        2: 'FEBRERO',
        3: 'MARZO',
        4: 'ABRIL',
        5: 'MAYO',
        6: 'JUNIO',
        7: 'JULIO',
        8: 'AGOSTO',
        9: 'SEPT',
        10: 'OCT',
        11: 'NOV',
        12: 'DIC'
      }
      
      // Obtener todos los meses únicos presentes en las actividades
      const mesesPresentes = new Set()
      const sociosUnicos = new Map() // Map<socio_id, {nombre, numerosPorMes}>
      
      // Obtener todos los datos de una vez (con paginación para evitar límite de 1000 filas de Supabase)
      const actividadesIds = grupo.actividades.map(a => a.id)
      const PAGE_SIZE = 1000
      // Helper: traer todas las filas paginando (Supabase limita 1000 filas por defecto)
      async function fetchAllRows (table, selectQuery) {
        const all = []
        let from = 0
        let hasMore = true
        while (hasMore) {
          const to = from + PAGE_SIZE - 1
          const query = supabase
            .from(table)
            .select(selectQuery)
            .in('actividad_id', actividadesIds)
            .order('id', { ascending: true })
            .range(from, to)
          const { data, error } = await query
          if (error) throw error
          if (!data || data.length === 0) break
          all.push(...data)
          hasMore = data.length === PAGE_SIZE
          from += PAGE_SIZE
        }
        return all
      }
      // Obtener todos los socios_actividad (todas las páginas)
      const todosSociosActividad = await fetchAllRows(
        'socios_actividad',
        `
          *,
          actividad:actividades(id, mes_pago),
          socio_natillera:socios_natillera(
            *,
            socio:socios(*)
          )
        `
      )
      // Obtener todos los números de rifa (todas las páginas)
      const todosNumerosRifa = await fetchAllRows('numeros_rifa', '*')
      
      // Procesar datos
      if (todosSociosActividad && todosSociosActividad.length > 0) {
        todosSociosActividad.forEach(sa => {
          const actividad = sa.actividad
          const mesValue = actividad?.mes_pago
          
          if (mesValue) {
            mesesPresentes.add(mesValue)
            
            const socioId = sa.socio_natillera_id
            const nombreSocio = sa.socio_natillera?.socio?.nombre || 'N/A'
            
            if (!sociosUnicos.has(socioId)) {
              sociosUnicos.set(socioId, {
                nombre: nombreSocio,
                numerosPorMes: {}
              })
            }
            
            // Obtener números de este socio para esta actividad
            const numerosSocio = todosNumerosRifa
              ?.filter(n => n.actividad_id === actividad.id && n.socio_vendedor_id === socioId)
              .map(n => n.numero)
              .sort((a, b) => parseInt(a) - parseInt(b)) || []
            
            if (!sociosUnicos.get(socioId).numerosPorMes[mesValue]) {
              sociosUnicos.get(socioId).numerosPorMes[mesValue] = []
            }
            // Agregar números sin duplicados
            const numerosExistentes = sociosUnicos.get(socioId).numerosPorMes[mesValue]
            numerosSocio.forEach(num => {
              if (!numerosExistentes.includes(num)) {
                numerosExistentes.push(num)
              }
            })
          }
        })
      }
      
      // Ordenar meses
      const mesesOrdenados = Array.from(mesesPresentes).sort((a, b) => a - b)
      
      // Cada mes tiene exactamente 4 columnas (como en la imagen)
      const COLUMNAS_POR_MES = 4
      
      // Crear estructura de datos para la hoja
      // Cada fila es un participante con sus números en cada mes
      const datosTabla = []
      
      sociosUnicos.forEach((socioData, socioId) => {
        const fila = []
        
        // Primero agregar el nombre del participante
        fila.push(socioData.nombre)
        
        // Luego, para cada mes, agregar los números que tiene este socio (máximo 4)
        mesesOrdenados.forEach(mesValue => {
          const numerosDelSocioEnEsteMes = (socioData.numerosPorMes[mesValue] || [])
            .sort((a, b) => parseInt(a) - parseInt(b))
            .slice(0, COLUMNAS_POR_MES) // Limitar a 4 números máximo
          
          // Agregar los números del socio (hasta 4)
          for (let i = 0; i < COLUMNAS_POR_MES; i++) {
            if (i < numerosDelSocioEnEsteMes.length) {
              fila.push(numerosDelSocioEnEsteMes[i])
            } else {
              fila.push('') // Llenar con vacío si tiene menos de 4 números
            }
          }
        })
        
        datosTabla.push(fila)
      })
      
      // Crear encabezados (solo una fila con nombres de meses fusionados)
      const headerRow = []
      
      // Primera fila: PARTICIPANTES + nombres de meses (cada mes fusionado sobre 4 columnas)
      headerRow.push('PARTICIPANTES')
      mesesOrdenados.forEach(mesValue => {
        const mesLabel = mesesLabels[mesValue] || `Mes ${mesValue}`
        headerRow.push(mesLabel)
        // Agregar espacios vacíos para las otras 3 columnas bajo este mes
        for (let i = 1; i < COLUMNAS_POR_MES; i++) {
          headerRow.push('')
        }
      })
      
      // Crear hoja con encabezados y datos (sin fila de números como encabezado)
      const wsSocios = XLSX.utils.aoa_to_sheet([headerRow, ...datosTabla])
      
      // Colores
      const colorAzulOscuro = { rgb: '3366FF' } // Azul oscuro para encabezados
      const colorAzulClaro = { rgb: 'DBE5F1' } // Azul claro para columnas pares
      const colorBlanco = { rgb: 'FFFFFF' } // Blanco para columnas impares
      const colorNegro = { rgb: '000000' } // Negro para bordes
      
      // Fusionar celdas para los encabezados de meses
      if (!wsSocios['!merges']) wsSocios['!merges'] = []
      
      // Fusionar PARTICIPANTES (no necesita fusionar, es solo una columna)
      // Fusionar cada mes sobre sus 4 columnas
      let currentCol = 1 // Empezar después de PARTICIPANTES (columna 0)
      mesesOrdenados.forEach(mesValue => {
        const startCol = currentCol
        const endCol = currentCol + COLUMNAS_POR_MES - 1
        wsSocios['!merges'].push({ s: { r: 0, c: startCol }, e: { r: 0, c: endCol } })
        currentCol += COLUMNAS_POR_MES
      })
      
      // Estilizar encabezado PARTICIPANTES (fila 0, columna 0)
      const cellParticipantes = XLSX.utils.encode_cell({ r: 0, c: 0 })
      if (wsSocios[cellParticipantes]) {
        wsSocios[cellParticipantes].s = {
          fill: { fgColor: colorAzulOscuro, patternType: 'solid' },
          font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 11 },
          alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
          border: {
            top: { style: 'thin', color: colorNegro },
            bottom: { style: 'thin', color: colorNegro },
            left: { style: 'thin', color: colorNegro },
            right: { style: 'thin', color: colorNegro }
          }
        }
      }
      
      // Estilizar encabezados de meses (fila 0)
      currentCol = 1
      mesesOrdenados.forEach(mesValue => {
        const cellAddress = XLSX.utils.encode_cell({ r: 0, c: currentCol })
        if (wsSocios[cellAddress]) {
          wsSocios[cellAddress].s = {
            fill: { fgColor: colorAzulOscuro, patternType: 'solid' },
            font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 11 },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
            border: {
              top: { style: 'thin', color: colorNegro },
              bottom: { style: 'thin', color: colorNegro },
              left: { style: 'thin', color: colorNegro },
              right: { style: 'thin', color: colorNegro }
            }
          }
        }
        currentCol += COLUMNAS_POR_MES
      })
      
      // Estilizar filas de datos (desde fila 1 en adelante)
      const range = XLSX.utils.decode_range(wsSocios['!ref'])
      for (let row = 1; row <= range.e.r; row++) {
        let col = 0
        
        // Columna PARTICIPANTES
        const cellParticipantes = XLSX.utils.encode_cell({ r: row, c: col })
        if (wsSocios[cellParticipantes]) {
          wsSocios[cellParticipantes].s = {
            fill: { fgColor: colorBlanco, patternType: 'solid' },
            font: { color: { rgb: '000000' }, sz: 10 },
            alignment: { horizontal: 'left', vertical: 'center', wrapText: true },
            border: {
              top: { style: 'thin', color: colorNegro },
              bottom: { style: 'thin', color: colorNegro },
              left: { style: 'thin', color: colorNegro },
              right: { style: 'thin', color: colorNegro }
            }
          }
        }
        col++
        
        // Columnas de números por mes
        mesesOrdenados.forEach((mesValue, mesIndex) => {
          for (let numIndex = 0; numIndex < COLUMNAS_POR_MES; numIndex++) {
            const cellAddress = XLSX.utils.encode_cell({ r: row, c: col })
            if (!wsSocios[cellAddress]) {
              col++
              continue
            }
            
            // Sombreado alternado: meses pares (índice 0, 2, 4...) -> azul claro, impares -> blanco
            // Dentro de cada mes, columnas pares (0, 2) -> azul claro, impares (1, 3) -> blanco
            let bgColor = colorBlanco
            if (mesIndex % 2 === 0) {
              // Mes par (ENERO, MARZO, MAYO, etc.) - columnas pares azul claro
              if (numIndex % 2 === 0) {
                bgColor = colorAzulClaro
              }
            } else {
              // Mes impar (FEBRERO, ABRIL, JUNIO, etc.) - columnas impares azul claro
              if (numIndex % 2 === 1) {
                bgColor = colorAzulClaro
              }
            }
            
            wsSocios[cellAddress].s = {
              fill: { fgColor: bgColor, patternType: 'solid' },
              font: { color: { rgb: '000000' }, sz: 10 },
              alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
              border: {
                top: { style: 'thin', color: colorNegro },
                bottom: { style: 'thin', color: colorNegro },
                left: { style: 'thin', color: colorNegro },
                right: { style: 'thin', color: colorNegro }
              }
            }
            
            col++
          }
        })
      }
      
      // Ajustar ancho de columnas
      const colWidths = [{ wch: 25 }] // PARTICIPANTES
      mesesOrdenados.forEach(() => {
        // 4 columnas de 8 caracteres cada una por mes
        for (let i = 0; i < COLUMNAS_POR_MES; i++) {
          colWidths.push({ wch: 8 })
        }
      })
      wsSocios['!cols'] = colWidths
      
      XLSX.utils.book_append_sheet(wb, wsSocios, 'Números por socio')
      
      // PESTAÑA 2: Cifras
      const wsCifras = XLSX.utils.json_to_sheet(datosExportar)
      const columnasCifras = ['Mes', 'Año', 'Socio', 'Valor Asignado', 'Valor Pagado', 'Valor Pendiente', 'Estado', 'Fecha Límite']
      const infoRowsCifras = [
        [titulo],
        [`Rifa - Cifras y Resumen`],
        [`Actividades: ${totalActividades} meses`],
        [],
        ['Resumen'],
        [`Total Asignado: $${formatMoney(totalAsignado)}`],
        [`Total Pagado: $${formatMoney(totalPagado)}`],
        [`Total Pendiente: $${formatMoney(totalPendiente)}`],
        []
      ]
      estilizarHoja(wsCifras, columnasCifras, datosExportar, 10, infoRowsCifras)
      wsCifras['!cols'] = [
        { wch: 12 }, // Mes
        { wch: 8 },  // Año
        { wch: 25 }, // Socio
        { wch: 15 }, // Valor Asignado
        { wch: 15 }, // Valor Pagado
        { wch: 15 }, // Valor Pendiente
        { wch: 12 }, // Estado
        { wch: 15 }  // Fecha Límite
      ]
      XLSX.utils.book_append_sheet(wb, wsCifras, 'Cifras')
    } else {
      // Para actividades no-rifa: una sola pestaña
      const ws = XLSX.utils.json_to_sheet(datosExportar)
      const columnas = ['Mes', 'Año', 'Socio', 'Valor Asignado', 'Valor Pagado', 'Valor Pendiente', 'Estado', 'Fecha Límite']
      const infoRows = [
        [titulo],
        [`Actividades: ${totalActividades} meses`],
        [],
        ['Resumen'],
        [`Total Asignado: $${formatMoney(totalAsignado)}`],
        [`Total Pagado: $${formatMoney(totalPagado)}`],
        [`Total Pendiente: $${formatMoney(totalPendiente)}`],
        []
      ]
      estilizarHoja(ws, columnas, datosExportar, 9, infoRows)
      ws['!cols'] = [
        { wch: 12 }, // Mes
        { wch: 8 },  // Año
        { wch: 25 }, // Socio
        { wch: 15 }, // Valor Asignado
        { wch: 15 }, // Valor Pagado
        { wch: 15 }, // Valor Pendiente
        { wch: 12 }, // Estado
        { wch: 15 }  // Fecha Límite
      ]
      XLSX.utils.book_append_sheet(wb, ws, 'Actividades')
    }
    
    // Generar el nombre del archivo
    const nombreArchivo = `${grupo.descripcionBase.replace(/[^a-z0-9]/gi, '_')}_${new Date().toISOString().split('T')[0]}.xlsx`
    
    entregarLibroExcel(wb, nombreArchivo)
    
    notificationStore.success('Grupo exportado a Excel exitosamente', 'Éxito')
  } catch (error) {
    console.error('Error exportando grupo a Excel:', error)
    notificationStore.error('Error al exportar el grupo a Excel', 'Error')
  }
}
// Inicializar números de rifa del 00 al 99
function inicializarNumerosRifa() {
  const numeros = {}
  for (let i = 0; i <= 99; i++) {
    const numeroStr = String(i).padStart(2, '0')
    numeros[numeroStr] = {
      estado: 'libre',
      numero: numeroStr,
      nombreComprador: '',
      telefonoComprador: '',
      socioVendedor: null,
      valor: 0
    }
  }
  return numeros
}
async function verDetalleActividad(actividad) {
  actividadSeleccionada.value = actividad
  modalDetalleActividad.value = true
  
  // Si es rifa manual, inicializar números y cargar socios
  if (actividad.tipo === 'rifa' && actividad.tipo_rifa === 'manual') {
    numerosRifa.value = inicializarNumerosRifa()
    // Cargar socios para el selector de vendedor
    await fetchSocios()
    
    // Cargar números vendidos/pagados desde la base de datos
    try {
      const { data: numerosData, error } = await supabase
        .from('numeros_rifa')
        .select('*')
        .eq('actividad_id', actividad.id)
      
      if (error) throw error
      
      // Actualizar los números con los datos de la base de datos
      if (numerosData && numerosData.length > 0) {
        numerosData.forEach(numeroDb => {
          if (numerosRifa.value[numeroDb.numero]) {
            numerosRifa.value[numeroDb.numero] = {
              estado: numeroDb.estado,
              numero: numeroDb.numero,
              nombreComprador: numeroDb.nombre_comprador || '',
              telefonoComprador: numeroDb.telefono_comprador || '',
              socioVendedor: numeroDb.socio_vendedor_id,
              valor: Number(numeroDb.valor) || 0
            }
          }
        })
      }
    } catch (e) {
      console.error('Error cargando números de rifa:', e)
      // Continuar con números libres si hay error
    }
  }
  
  // Cargar socios de la actividad
  try {
    const { data, error } = await supabase
      .from('socios_actividad')
      .select(`
        *,
        socio_natillera:socios_natillera(
          *,
          socio:socios(*)
        )
      `)
      .eq('actividad_id', actividad.id)
      .order('created_at', { ascending: true })
    if (error) throw error
    
    // Nota: El estado de mora se calcula y muestra en el frontend
    // No es necesario actualizar la BD cada vez que se abre el detalle
    
    // Un socio retirado deja de existir para la natillera: solo se ve si dejó la actividad pagada
    sociosActividad.value = (data || []).filter(sa => filaActividadVisible(sa))
    
    // Limpiar búsqueda al cambiar de actividad
    busquedaNumero.value = ''
    
    // Si es rifa automática, cargar números asignados por socio y faltantes
    if (actividad.tipo === 'rifa' && actividad.tipo_rifa === 'aleatoria') {
      try {
        const { data: numerosData, error: errorNumeros } = await supabase
          .from('numeros_rifa')
          .select('numero, socio_vendedor_id, estado, valor, nombre_comprador')
          .eq('actividad_id', actividad.id)
        
        if (errorNumeros) throw errorNumeros
        
        // Agrupar números por socio y faltantes
        numerosAsignadosPorSocio.value = {}
        const faltantesMap = {} // { 'Faltante 1': [numeros], ... }
        
        if (numerosData && numerosData.length > 0) {
          numerosData.forEach(numero => {
            if (numero.socio_vendedor_id) {
              // Es un socio real
              if (!numerosAsignadosPorSocio.value[numero.socio_vendedor_id]) {
                numerosAsignadosPorSocio.value[numero.socio_vendedor_id] = []
              }
              numerosAsignadosPorSocio.value[numero.socio_vendedor_id].push({
                numero: numero.numero,
                estado: numero.estado,
                valor: Number(numero.valor) || 0
              })
            } else if (numero.nombre_comprador && numero.nombre_comprador.startsWith('Faltante')) {
              // Es un faltante
              const nombreFaltante = numero.nombre_comprador
              if (!faltantesMap[nombreFaltante]) {
                faltantesMap[nombreFaltante] = []
              }
              faltantesMap[nombreFaltante].push({
                numero: numero.numero,
                estado: numero.estado,
                valor: Number(numero.valor) || 0
              })
            }
          })
        }
        
        // Convertir faltantes map a array ordenado
        faltantes.value = Object.entries(faltantesMap)
          .map(([nombre, numeros]) => ({
            nombre,
            numeros: numeros.sort((a, b) => parseInt(a.numero) - parseInt(b.numero))
          }))
          .sort((a, b) => {
            // Ordenar por número del faltante (Faltante 1, Faltante 2, etc.)
            const numA = parseInt(a.nombre.replace('Faltante ', ''))
            const numB = parseInt(b.nombre.replace('Faltante ', ''))
            return numA - numB
          })
      } catch (e) {
        console.error('Error cargando números asignados:', e)
        numerosAsignadosPorSocio.value = {}
        faltantes.value = []
      }
    } else {
      numerosAsignadosPorSocio.value = {}
      faltantes.value = []
    }
  } catch (e) {
    console.error('Error cargando socios de actividad:', e)
    sociosActividad.value = []
    numerosAsignadosPorSocio.value = {}
  }
}
function handleVentaRifaValorInput(event) {
  const inputValue = event.target.value
  // Permitir solo números y puntos
  const cleanedValue = inputValue.replace(/[^0-9.]/g, '')
  // Parsear el valor
  const parsedValue = parseNumberWithSeparator(cleanedValue)
  formVentaRifa.valor = parsedValue
  // Actualizar el input con formato
  event.target.value = formatNumberWithSeparator(parsedValue)
}
function handlePremioEntregadoInput(event) {
  const inputValue = event.target.value
  // Permitir solo números y puntos
  const cleanedValue = inputValue.replace(/[^0-9.]/g, '')
  // Parsear el valor
  const parsedValue = parseNumberWithSeparator(cleanedValue)
  formLiquidar.premioEntregado = parsedValue
  // Actualizar el input con formato
  event.target.value = formatNumberWithSeparator(parsedValue)
}
async function abrirModalLiquidar() {
  if (soloLectura.value) return
  // Solo permitir liquidar actividades de tipo rifa
  if (!actividadSeleccionada.value || actividadSeleccionada.value.tipo !== 'rifa') {
    notificationStore.error('Solo se pueden liquidar actividades de tipo rifa', 'Error')
    return
  }
  formLiquidar.premioEntregado = 0
  formLiquidar.numeroGanador = ''
  formLiquidar.forma_pago = 'efectivo'
  resultadoSorteoMedellinRef.value = null
  modalLiquidarActividad.value = true

  // Obtener número ganador desde Lotería de Medellín por fecha de juego (2 últimas cifras)
  const fechaJuego = actividadSeleccionada.value.fecha_juego_rifa
  if (!fechaJuego) return

  let dateStr = ''
  if (typeof fechaJuego === 'string') dateStr = fechaJuego.slice(0, 10)
  else if (fechaJuego instanceof Date) dateStr = fechaJuego.toISOString().slice(0, 10)
  else if (fechaJuego && typeof fechaJuego === 'object' && fechaJuego.toISOString) dateStr = fechaJuego.toISOString().slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return

  console.log('[Lotería Medellín] Liquidar actividad — fecha de juego', {
    actividadId: actividadSeleccionada.value?.id,
    fecha_juego_rifa_raw: actividadSeleccionada.value?.fecha_juego_rifa,
    dateStr,
  })

  loadingNumeroGanador.value = true
  const TIMEOUT_MS = 15000
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const catalogo = await obtenerCatalogoLoteria(controller.signal)
    const sorteoEntry = buscarSorteoPorFecha(dateStr, catalogo)
    if (!sorteoEntry) {
      const ultimaEnCatalogo = getUltimaFechaCatalogo(catalogo)
      const posteriorAlCatalogo = fechaEsPosteriorAlUltimoSorteoCatalogo(dateStr, catalogo)
      console.log('[Lotería Medellín] Sin entrada en catálogo para dateStr', {
        dateStr,
        ultimaFechaEnCatalogo: ultimaEnCatalogo,
        fechaPosteriorAlUltimoSorteoCatalogo: posteriorAlCatalogo,
      })
      if (posteriorAlCatalogo) {
        notificationStore.error(
          'No hay sorteo de Lotería de Medellín para esta fecha en el listado oficial (aún no publicado o posterior al último sorteo). Ingresa el número ganador manualmente si ya existe en la página.',
          'Sin sorteo para esta fecha'
        )
      } else {
        notificationStore.error(
          'No hay sorteo en el catálogo para esta fecha. Ingresa el número ganador manualmente.',
          'Catálogo no disponible'
        )
      }
      return
    }

    console.log('[Lotería Medellín] Catálogo resolvió sorteo', {
      dateStrPedida: dateStr,
      drawId: sorteoEntry.drawId,
      fechaResuelta: sorteoEntry.fechaResuelta,
      exacta: sorteoEntry.exacta,
      sorteoNum: sorteoEntry.sorteoNum,
    })

    const html = await consultarHtmlSorteo(sorteoEntry.drawId, controller.signal)
    const premio = extraerPremioMayor(html)
    if (!premio) {
      notificationStore.error(
        'No se pudo leer el premio mayor del resultado oficial. Ingresa el número ganador manualmente.',
        'Resultado no disponible'
      )
      return
    }

    resultadoSorteoMedellinRef.value = {
      sorteo: sorteoEntry.sorteoNum != null ? String(sorteoEntry.sorteoNum).trim() : null,
      numero: premio.numero,
      serie: premio.serie,
      fecha: sorteoEntry.fechaResuelta || dateStr,
    }
    formLiquidar.numeroGanador = ultimasDosCifras(premio.numero)

    if (!sorteoEntry.exacta) {
      notificationStore.warning(
        'No hay sorteo exacto para esa fecha; se usó el sorteo más cercano del calendario. Revisa el número si hace falta.',
        'Fecha aproximada'
      )
    }
  } catch (e) {
    if (e?.name === 'AbortError')
      notificationStore.error(
        'La consulta tardó demasiado. Ingresa el número ganador manualmente.',
        'Tiempo agotado'
      )
    else
      notificationStore.error(
        'No se pudo obtener el resultado de la Lotería de Medellín. Ingresa el número ganador manualmente.',
        'Resultado no disponible'
      )
  } finally {
    clearTimeout(timeoutId)
    loadingNumeroGanador.value = false
  }
}
function abrirModalGanadorRifa(actividad) {
  actividadSeleccionada.value = actividad
  modalGanadorRifa.value = true
}
// Estado de pago por socio en la rifa liquidada. Se lee de las dos fuentes porque un pago puede
// quedar en el número (numeros_rifa.estado) o en el socio (socios_actividad.valor_pagado),
// con el mismo criterio que getValoresSocioRifaAutomatica.
const pagosRifaLiquidada = ref([]) // [{ clave, nombre, numeros, valorAPagar, valorPagado, saldo }]
const cargandoPagosRifaLiquidada = ref(false)
const vistaPagosRifa = ref('faltan') // 'faltan' | 'pagaron'
const faltanPagarRifa = computed(() => pagosRifaLiquidada.value.filter(p => p.saldo > 0))
const yaPagaronRifa = computed(() => pagosRifaLiquidada.value.filter(p => p.saldo <= 0))
const saldoPendienteRifa = computed(() => faltanPagarRifa.value.reduce((s, p) => s + p.saldo, 0))
let consultaPagosRifa = 0
async function cargarPagosRifaLiquidada(actividadId) {
  const id = ++consultaPagosRifa
  cargandoPagosRifaLiquidada.value = true
  const [{ data: filasSocio }, { data: numeros }] = await Promise.all([
    supabase
      .from('socios_actividad')
      .select('socio_natillera_id, valor_asignado, valor_pagado, estado, socio_natillera:socios_natillera(estado, socio:socios(nombre))')
      .eq('actividad_id', actividadId),
    supabase
      .from('numeros_rifa')
      .select('numero, estado, valor, socio_vendedor_id, nombre_comprador, socio_vendedor:socios_natillera(estado, socio:socios(nombre))')
      .eq('actividad_id', actividadId)
  ])
  if (id !== consultaPagosRifa) return

  const porSocio = {}
  const entrada = (clave, nombre) => {
    if (!porSocio[clave]) porSocio[clave] = { clave, nombre, numeros: [], asignadoNumeros: 0, pagadoNumeros: 0, filaSocio: null, retirado: false }
    return porSocio[clave]
  }
  for (const n of numeros || []) {
    if (n.estado !== 'vendido' && n.estado !== 'pagado') continue
    const comprador = String(n.nombre_comprador || '').trim()
    // Los faltantes son de la natillera: nadie les debe cobrar
    if (!n.socio_vendedor_id && comprador.toLowerCase().startsWith('faltante')) continue
    const clave = n.socio_vendedor_id || `comprador:${comprador}`
    const e = entrada(clave, n.socio_vendedor?.socio?.nombre || comprador || 'Sin nombre')
    if (esSocioRetirado(n.socio_vendedor)) e.retirado = true
    const valor = Number(n.valor) || 0
    e.numeros.push(n.numero)
    e.asignadoNumeros += valor
    if (n.estado === 'pagado') e.pagadoNumeros += valor
  }
  for (const sa of filasSocio || []) {
    const e = entrada(sa.socio_natillera_id, sa.socio_natillera?.socio?.nombre || 'Socio')
    e.filaSocio = sa
    if (esSocioRetirado(sa.socio_natillera)) e.retirado = true
  }

  pagosRifaLiquidada.value = Object.values(porSocio)
    .map((e) => {
      const asignado = e.asignadoNumeros || Number(e.filaSocio?.valor_asignado) || 0
      const pagadoSocio = Number(e.filaSocio?.valor_pagado) || 0
      const pagadoPorEstado = e.filaSocio?.estado === 'pagado' ? asignado : 0
      const valorPagado = Math.min(asignado, Math.max(e.pagadoNumeros, pagadoSocio, pagadoPorEstado))
      // A un retirado no se le cobra lo que falta: solo cuenta lo que pagó (y si no pagó nada, sale de la lista)
      const valorAPagar = e.retirado ? valorPagado : asignado
      return {
        clave: e.clave,
        nombre: e.nombre,
        numeros: e.numeros.sort((a, b) => parseInt(a) - parseInt(b)),
        valorAPagar,
        valorPagado,
        saldo: valorAPagar - valorPagado
      }
    })
    .filter(p => p.valorAPagar > 0)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  cargandoPagosRifaLiquidada.value = false
}
function abrirModalPorPagarRifa(actividad) {
  if (!actividad?.id) return
  actividadParaPorPagar.value = actividad
  pagosRifaLiquidada.value = []
  vistaPagosRifa.value = 'faltan'
  cargarPagosRifaLiquidada(actividad.id)
}
function abrirModalDesglosePagosRifa(actividad) {
  actividadParaDesglosePagos.value = actividad
}
// Ver miembros que pagaron (actividades finalizadas que no son rifa): carga los socios
// con valor_pagado > 0 y reutiliza el modal compacto de valores pagados.
async function abrirModalMiembrosPagaron(actividad) {
  if (!actividad?.id) return
  const { data, error } = await supabase
    .from('socios_actividad')
    .select('valor_pagado, socio_natillera:socios_natillera(socio:socios(nombre))')
    .eq('actividad_id', actividad.id)
    .gt('valor_pagado', 0)
  const pagos = (!error && data ? data : [])
    .map((sa) => ({
      nombre: sa.socio_natillera?.socio?.nombre || 'Socio',
      valor_pagado: Number(sa.valor_pagado) || 0
    }))
    .filter((p) => p.valor_pagado > 0)
    .sort((a, b) => b.valor_pagado - a.valor_pagado)
  actividadParaDesglosePagos.value = { ...actividad, valores_pagados_rifa: pagos }
}
// Editar actividad. Qué valores admite depende de su estado:
//  · finalizada que no es rifa → ingresos y gastos (la utilidad es su diferencia);
//  · rifa finalizada → recaudado y premio, moviendo con ellos su utilidad y la salida del premio;
//  · en curso → fecha límite y, si no es rifa, el valor por socio.
// Descripción y observación, siempre.
const edicionEsLiquidada = computed(() => {
  const act = actividadEnEdicion.value
  return !!act && (act.estado === 'liquidada' || !act.estado)
})
const edicionEsRifaLiquidada = computed(() => edicionEsLiquidada.value && actividadEnEdicion.value?.tipo === 'rifa')
const edicionValoresLiquidacion = computed(() => edicionEsLiquidada.value && actividadEnEdicion.value?.tipo !== 'rifa')
// Rifa cuyo número ganador era un faltante: no hubo premio que pagar
const edicionSinPremio = computed(() => edicionEsRifaLiquidada.value && !!actividadEnEdicion.value?.ganador_es_faltante)
const edicionEnCurso = computed(() => actividadEnEdicion.value?.estado === 'en_curso')
// En rifas lo asignado depende de los números de cada socio: no hay un valor por socio único
const edicionPermiteValorSocio = computed(() => edicionEnCurso.value && actividadEnEdicion.value?.tipo !== 'rifa')
const valorUniformeEdicion = computed(() => {
  const valores = [...new Set(sociosEdicion.value.map((sa) => Number(sa.valor_asignado) || 0))]
  return valores.length === 1 ? valores[0] : null
})
const utilidadEdicionPreview = computed(() => {
  const ingresos = Number(formEdicion.ingresos) || 0
  return edicionSinPremio.value ? ingresos : ingresos - (Number(formEdicion.gastos) || 0)
})

async function abrirEditarActividad(actividad) {
  if (soloLectura.value || !actividad?.id) return
  actividadEnEdicion.value = actividad
  formEdicion.descripcion = actividad.descripcion || ''
  formEdicion.observacion = actividad.observacion || ''
  formEdicion.ingresos = Number(actividad.ingresos) || 0
  formEdicion.gastos = Number(actividad.gastos) || 0
  formEdicion.fechaLimitePago = actividad.fecha_limite_pago || ''
  formEdicion.valorPorSocio = 0
  formEdicion.formaPagoPremio = formaPagoPremioDe(actividad)
  sociosEdicion.value = []
  modalEditarActividad.value = true
  if (!edicionPermiteValorSocio.value) return

  cargandoSociosEdicion.value = true
  const { data, error } = await supabase
    .from('socios_actividad')
    .select('id, valor_asignado, valor_pagado, fecha_limite_pago')
    .eq('actividad_id', actividad.id)
  cargandoSociosEdicion.value = false
  if (error) {
    console.error('Error cargando valores de la actividad:', error)
    return
  }
  sociosEdicion.value = data || []
  formEdicion.valorPorSocio = valorUniformeEdicion.value ?? 0
}

function formaPagoPremioDe(actividad) {
  return (actividad?.forma_pago_liquidacion || 'efectivo').toLowerCase().trim() === 'transferencia'
    ? 'transferencia'
    : 'efectivo'
}

function editarDesdeDetalle() {
  const actividad = actividadSeleccionada.value
  modalDetalleActividad.value = false
  abrirEditarActividad(actividad)
}

function cerrarEditarActividad() {
  modalEditarActividad.value = false
  actividadEnEdicion.value = null
  sociosEdicion.value = []
}

function estadoSocioActividad(asignado, pagado) {
  if (pagado >= asignado) return 'pagado'
  if (pagado > 0) return 'parcial'
  return 'pendiente'
}

async function guardarEdicionActividad() {
  if (soloLectura.value) return
  const act = actividadEnEdicion.value
  if (!act?.id) return

  const descripcion = formEdicion.descripcion.trim()
  if (!descripcion) {
    notificationStore.error('La descripción es requerida', 'Error')
    return
  }
  const ingresos = Math.max(0, Number(formEdicion.ingresos) || 0)
  const gastos = Math.max(0, Number(formEdicion.gastos) || 0)
  const valorPorSocio = Number(formEdicion.valorPorSocio) || 0
  const cambiaValorSocio = edicionPermiteValorSocio.value &&
    valorUniformeEdicion.value !== null &&
    valorPorSocio !== valorUniformeEdicion.value
  if (cambiaValorSocio && valorPorSocio <= 0) {
    notificationStore.error('El valor por socio debe ser mayor a cero', 'Error')
    return
  }
  if (edicionEnCurso.value && !formEdicion.fechaLimitePago) {
    notificationStore.error('La fecha límite es requerida', 'Error')
    return
  }

  guardandoEdicion.value = true
  try {
    const cambios = {
      descripcion,
      observacion: formEdicion.observacion.trim() || null
    }
    const cambiaFormaPremio = edicionEsRifaLiquidada.value && !edicionSinPremio.value &&
      formEdicion.formaPagoPremio !== formaPagoPremioDe(act)
    if (cambiaFormaPremio) cambios.forma_pago_liquidacion = formEdicion.formaPagoPremio
    if (edicionValoresLiquidacion.value) {
      cambios.ingresos = ingresos
      cambios.gastos = gastos
      cambios.utilidad = ingresos - gastos
    }
    if (edicionEnCurso.value) cambios.fecha_limite_pago = formEdicion.fechaLimitePago

    const { error } = await supabase.from('actividades').update(cambios).eq('id', act.id)
    if (error) throw error

    await sincronizarMovimientoDeActividad(act, descripcion, ingresos)

    let problemas = []
    if (edicionEsRifaLiquidada.value) {
      const cambiaronCifras = ingresos !== (Number(act.ingresos) || 0) ||
        gastos !== (Number(act.gastos) || 0) || descripcion !== (act.descripcion || '')
      if (cambiaronCifras) {
        const res = await editarValoresRifaLiquidada(act, { ingresos, gastos, descripcion })
        problemas = res.problemas
      }
      if (cambiaFormaPremio) {
        // Va después de mover el premio: la salida ya tiene su descripción y monto nuevos
        const { data: movs } = await supabase
          .from('movimientos_fondo')
          .select('id')
          .eq('natillera_id', act.natillera_id)
          .eq('tipo', 'salida')
          .eq('descripcion', `Premio rifa liquidada: ${descripcion || 'Rifa'}`)
          .eq('monto', Math.max(0, gastos))
          .limit(1)
        if (movs?.length) {
          const { error: errForma } = await supabase
            .from('movimientos_fondo')
            .update({ forma_pago: formEdicion.formaPagoPremio })
            .eq('id', movs[0].id)
          if (errForma) problemas.push(`La forma de pago del premio no se cambió en el fondo: ${errForma.message}`)
        }
      }
    }

    if (edicionEnCurso.value && act.fecha_limite_pago && formEdicion.fechaLimitePago !== act.fecha_limite_pago) {
      // Solo las filas que seguían la fecha de la actividad: una fecha propia del socio se respeta
      const { error: errFecha } = await supabase
        .from('socios_actividad')
        .update({ fecha_limite_pago: formEdicion.fechaLimitePago })
        .eq('actividad_id', act.id)
        .eq('fecha_limite_pago', act.fecha_limite_pago)
      if (errFecha) console.warn('No se actualizó la fecha límite de los socios:', errFecha)
    }

    if (cambiaValorSocio) {
      const resultados = await Promise.all(sociosEdicion.value.map((sa) =>
        supabase
          .from('socios_actividad')
          .update({
            valor_asignado: valorPorSocio,
            estado: estadoSocioActividad(valorPorSocio, Number(sa.valor_pagado) || 0)
          })
          .eq('id', sa.id)
      ))
      const fallo = resultados.find((r) => r.error)
      if (fallo) throw fallo.error
    }

    if (problemas.length) notificationStore.warning(problemas.join(' '), 'Actividad actualizada con avisos')
    else notificationStore.success('Actividad actualizada', 'Listo')
    cerrarEditarActividad()
    await fetchActividades()
  } catch (e) {
    console.error('Error al editar la actividad:', e)
    notificationStore.error(e?.message || 'No se pudo actualizar la actividad', 'Error')
  } finally {
    guardandoEdicion.value = false
  }
}

// Los movimientos del fondo de una actividad se encuentran por su descripción y monto
// (no guardan el id de la actividad). Si cambian, hay que moverlos con ella o se pierde
// el rastro.
async function sincronizarMovimientoDeActividad(act, descripcionNueva, ingresosNuevos) {
  const descripcionVieja = act.descripcion || ''
  if (edicionValoresLiquidacion.value) {
    const ingresosViejos = Number(act.ingresos) || 0
    if (descripcionNueva === descripcionVieja && ingresosNuevos === ingresosViejos) return
    const { data: movs } = await supabase
      .from('movimientos_fondo')
      .select('id')
      .eq('natillera_id', act.natillera_id)
      .eq('tipo', 'entrada')
      .eq('descripcion', `Recaudo actividad liquidada: ${descripcionVieja}`)
      .eq('monto', ingresosViejos)
      .limit(1)
    if (!movs?.length) return
    await supabase
      .from('movimientos_fondo')
      .update({ monto: ingresosNuevos, descripcion: `Recaudo actividad liquidada: ${descripcionNueva}` })
      .eq('id', movs[0].id)
    return
  }
  // El premio de una rifa lo mueve `editarValoresRifaLiquidada`, junto con su utilidad
}
/** Solo dev: revierte una rifa liquidada a "en curso" (elimina utilidades_clasificadas, movimiento premio, actualiza actividad) */
async function revertirLiquidacionRifa() {
  if (soloLectura.value) return
  const act = actividadSeleccionada.value
  if (!act || act.tipo !== 'rifa' || act.estado !== 'liquidada') {
    notificationStore.error('Solo se puede revertir una rifa en estado liquidada', 'Error')
    return
  }
  revertiendoLiquidacion.value = true
  try {
    const natilleraId = act.natillera_id
    const actividadId = act.id
    const descripcionPremio = `Premio rifa liquidada: ${act.descripcion || 'Rifa'}`
    const montoPremio = parseFloat(act.gastos) || 0

    // 1. Eliminar registros de utilidades_clasificadas de esta rifa
    const { error: errUtil } = await supabase
      .from('utilidades_clasificadas')
      .delete()
      .eq('natillera_id', natilleraId)
      .eq('tipo', 'rifas')
      .eq('id_actividad', actividadId)
    if (errUtil) throw errUtil

    // 2. Eliminar movimiento(s) de premio rifa en movimientos_fondo (descripción + monto para acotar)
    const { data: movs } = await supabase
      .from('movimientos_fondo')
      .select('id')
      .eq('natillera_id', natilleraId)
      .eq('tipo', 'salida')
      .eq('descripcion', descripcionPremio)
      .eq('monto', montoPremio)
    if (movs && movs.length > 0) {
      const idsToDelete = movs.map((m) => m.id)
      for (const id of idsToDelete) {
        const { error: errMov } = await supabase.from('movimientos_fondo').delete().eq('id', id)
        if (errMov) throw errMov
      }
    }

    // 3. Volver la actividad a "en curso" y limpiar datos de liquidación
    const { error: errAct } = await supabase
      .from('actividades')
      .update({
        estado: 'en_curso',
        ingresos: 0,
        gastos: 0,
        utilidad: 0,
        numero_ganador: null,
        ganador_nombre: null,
        ganador_socio_natillera_id: null,
        ganador_es_faltante: null,
        forma_pago_liquidacion: null,
        sorteo_loteria_medellin: null,
        numero_completo_loteria_medellin: null,
        serie_loteria_medellin: null
      })
      .eq('id', actividadId)
    if (errAct) throw errAct

    notificationStore.success('Rifa revertida a "en curso". Solo para pruebas en dev.', 'Revertido')
    modalGanadorRifa.value = false
    await fetchActividades()
  } catch (e) {
    console.error('Error revirtiendo liquidación:', e)
    notificationStore.error(e?.message || 'Error al revertir la liquidación', 'Error')
  } finally {
    revertiendoLiquidacion.value = false
  }
}
async function generarImagenTarjetaGanador() {
  if (!tarjetaGanadorRef.value) return null
  capturandoTarjetaGanador.value = true
  try {
    await nextTick()
    await new Promise((r) => requestAnimationFrame(r))
    await new Promise((r) => setTimeout(r, 50))
    return await toPng(tarjetaGanadorRef.value, {
      backgroundColor: '#ffffff',
      pixelRatio: 2,
      quality: 1,
      cacheBust: true
    })
  } finally {
    capturandoTarjetaGanador.value = false
  }
}
function nombreArchivoGanador(act) {
  return `ganador-rifa-${(act?.descripcion || 'rifa').replace(/\s+/g, '-').slice(0, 40)}.png`
}
/*
 * La tarjeta se captura al abrir el modal del ganador y queda lista en `imagenGanador`:
 * si se generara al tocar «WhatsApp», el `await` de `toPng` consumiría el gesto y Safari
 * rechazaría `navigator.share`.
 */
let turnoImagenGanador = 0
async function prepararImagenGanador() {
  imagenGanador.value = null
  const act = actividadSeleccionada.value
  if (!modalGanadorRifa.value || !act) {
    compartiendoODescargando.value = false
    return
  }
  const turno = ++turnoImagenGanador
  compartiendoODescargando.value = true
  try {
    await nextTick()
    const dataUrl = await generarImagenTarjetaGanador()
    if (!dataUrl) throw new Error('No se pudo generar la imagen')
    const archivo = await aArchivoPng(dataUrl, nombreArchivoGanador(act))
    if (turno !== turnoImagenGanador) return
    imagenGanador.value = archivo
  } catch (e) {
    console.error('Error generando tarjeta ganador:', e)
    if (turno === turnoImagenGanador) notificationStore.error(e?.message || 'No se pudo generar la imagen', 'Error')
  } finally {
    if (turno === turnoImagenGanador) compartiendoODescargando.value = false
  }
}
watch(
  () => [
    modalGanadorRifa.value,
    actividadSeleccionada.value?.id,
    actividadSeleccionada.value?.numero_ganador,
    actividadSeleccionada.value?.ganador_nombre,
    actividadSeleccionada.value?.ganador_es_faltante
  ],
  prepararImagenGanador
)
function descargarTarjetaGanador() {
  if (!imagenGanador.value) return
  entregarArchivo(imagenGanador.value)
}
function compartirGanadorWhatsApp() {
  const act = actividadSeleccionada.value
  const archivo = imagenGanador.value
  if (!act || !archivo) return
  const mensaje = `${act.descripcion || 'Rifa'}\n${act.ganador_es_faltante ? 'Ganamos todos! 💃🕺' : act.ganador_nombre ? `Felicitaciones!! 🎉\nGanador/a: ${act.ganador_nombre}` : 'Nº ganador: ' + (act.numero_ganador || '—')}`
  if (navigator.canShare?.({ files: [archivo] })) {
    navigator.share({
      files: [archivo],
      title: `Ganador - ${act.descripcion || 'Rifa'}`,
      text: mensaje
    }).catch(e => {
      // Cancelar no es error, y abrir WhatsApp desde aquí ya no tendría gesto
      if (e?.name !== 'AbortError') notificationStore.error(e?.message || 'No se pudo compartir', 'Error')
    })
    return
  }
  entregarArchivo(archivo)
  window.open(`https://wa.me/?text=${encodeURIComponent(mensaje)}`, '_blank')
  notificationStore.success('Imagen descargada. Ábrela y compártela en WhatsApp.', 'Compartir')
}
function abrirModalGanadoresGrupo(grupo) {
  grupoGanadoresSeleccionado.value = grupo
}
async function guardarLiquidacion() {
  if (soloLectura.value) return
  if (!actividadSeleccionada.value) {
    notificationStore.error('Error: actividad no seleccionada', 'Error')
    return
  }
  if (!formLiquidar.premioEntregado || formLiquidar.premioEntregado <= 0) {
    notificationStore.error('Debe ingresar el premio entregado', 'Error')
    return
  }
  const utilidad = utilidadLiquidar.value
  // Si la utilidad es negativa, mostrar modal de confirmación
  if (utilidad < 0) {
    modalConfirmarLiquidacionNegativa.value = true
    return
  }
  // Si la utilidad es positiva o cero, proceder directamente
  await confirmarLiquidacion()
}
async function confirmarLiquidacion() {
  if (soloLectura.value) return
  loading.value = true
  try {
    const totalRecaudado = totalRecaudadoLiquidar.value
    const premioEntregado = formLiquidar.premioEntregado
    const utilidadNormal = utilidadLiquidar.value
    const numeroGanador = String(formLiquidar.numeroGanador || '').replace(/\D/g, '').padStart(2, '0')
    // Obtener ganador desde numeros_rifa (socio o Faltante)
    let ganadorNombre = 'Desconocido'
    let ganadorSocioNatilleraId = null
    let ganadorEsFaltante = false
    let utilidadFinal = utilidadNormal
    let gastosFinal = premioEntregado
    const { data: numeroGanadorData } = await supabase
      .from('numeros_rifa')
      .select('id, nombre_comprador, socio_vendedor_id, socio_vendedor:socios_natillera(socio:socios(nombre))')
      .eq('actividad_id', actividadSeleccionada.value.id)
      .eq('numero', numeroGanador)
      .maybeSingle()
    if (numeroGanadorData) {
      const esFaltante = numeroGanadorData.nombre_comprador && String(numeroGanadorData.nombre_comprador).trim().toLowerCase().startsWith('faltante')
      if (esFaltante) {
        ganadorEsFaltante = true
        ganadorNombre = 'Natillera'
        ganadorSocioNatilleraId = null
        // Premio + utilidad pasan a la natillera: utilidad = total recaudado, gastos = 0
        utilidadFinal = totalRecaudado
        gastosFinal = 0
      } else {
        ganadorNombre = numeroGanadorData.nombre_comprador || numeroGanadorData.socio_vendedor?.socio?.nombre || 'Desconocido'
        ganadorSocioNatilleraId = numeroGanadorData.socio_vendedor_id || null
      }
    }
    // 1. Actualizar la actividad a estado "liquidada", ingresos/gastos/utilidad, ganador, forma de pago y datos del sorteo Lotería de Medellín
    const formaPagoLiquidacion = (formLiquidar.forma_pago || 'efectivo').toLowerCase() === 'transferencia' ? 'transferencia' : 'efectivo'
    const sorteoInfo = resultadoSorteoMedellinRef.value
    const updatePayload = {
      estado: 'liquidada',
      ingresos: totalRecaudado,
      gastos: gastosFinal,
      utilidad: utilidadFinal,
      numero_ganador: numeroGanador,
      ganador_nombre: ganadorNombre,
      ganador_socio_natillera_id: ganadorSocioNatilleraId,
      ganador_es_faltante: ganadorEsFaltante,
      forma_pago_liquidacion: formaPagoLiquidacion
    }
    if (sorteoInfo) {
      if (sorteoInfo.sorteo != null) updatePayload.sorteo_loteria_medellin = sorteoInfo.sorteo
      if (sorteoInfo.numero != null) updatePayload.numero_completo_loteria_medellin = sorteoInfo.numero
      if (sorteoInfo.serie != null) updatePayload.serie_loteria_medellin = sorteoInfo.serie
    }
    const { error: errorActividad } = await supabase
      .from('actividades')
      .update(updatePayload)
      .eq('id', actividadSeleccionada.value.id)
    if (errorActividad) throw errorActividad
    // 2. Utilidad de la rifa repartida por forma de pago (según cómo se recaudó)
    // Obtener recaudo por forma_pago desde socios_actividad de esta actividad
    const { data: sociosActividadRifa } = await supabase
      .from('socios_actividad')
      .select('valor_pagado, forma_pago')
      .eq('actividad_id', actividadSeleccionada.value.id)
      .gt('valor_pagado', 0)
    let recaudoEfectivo = 0
    let recaudoTransferencia = 0
    let recaudoOtro = 0
    ;(sociosActividadRifa || []).forEach((sa) => {
      const v = parseFloat(sa.valor_pagado) || 0
      const fp = (sa.forma_pago || '').toLowerCase().trim()
      if (fp === 'transferencia') recaudoTransferencia += v
      else if (fp === 'efectivo') recaudoEfectivo += v
      else recaudoOtro += v
    })
    const totalRecaudoFormaPago = recaudoEfectivo + recaudoTransferencia + recaudoOtro
    // Eliminar registros previos de utilidad de esta rifa (pueden ser uno o varios por forma_pago)
    const { error: errorDelete } = await supabase
      .from('utilidades_clasificadas')
      .delete()
      .eq('natillera_id', actividadSeleccionada.value.natillera_id)
      .eq('tipo', 'rifas')
      .eq('id_actividad', actividadSeleccionada.value.id)
    if (errorDelete) throw errorDelete
    const detallesComunes = {
      actividad_id: actividadSeleccionada.value.id,
      total_recaudado: totalRecaudado,
      premio_entregado: gastosFinal,
      ganador_es_faltante: ganadorEsFaltante,
      fecha_liquidacion: new Date().toISOString()
    }
    // Repartir utilidad por forma de pago (proporcional al recaudo) o un solo registro si no hay desglose
    if (totalRecaudoFormaPago > 0 && utilidadFinal > 0) {
      let uE = totalRecaudoFormaPago ? (utilidadFinal * recaudoEfectivo) / totalRecaudoFormaPago : 0
      let uT = totalRecaudoFormaPago ? (utilidadFinal * recaudoTransferencia) / totalRecaudoFormaPago : 0
      let uO = utilidadFinal - uE - uT
      uE = Math.round(uE * 100) / 100
      uT = Math.round(uT * 100) / 100
      uO = Math.round(utilidadFinal * 100) / 100 - uE - uT // Ajuste para que sumen exactamente utilidadFinal
      const filas = []
      if (uE > 0) filas.push({ forma_pago: 'efectivo', monto: uE })
      if (uT > 0) filas.push({ forma_pago: 'transferencia', monto: uT })
      if (uO > 0) filas.push({ forma_pago: null, monto: uO })
      if (filas.length === 0) filas.push({ forma_pago: null, monto: utilidadFinal })
      for (const f of filas) {
        const payload = {
          natillera_id: actividadSeleccionada.value.natillera_id,
          tipo: 'rifas',
          id_actividad: actividadSeleccionada.value.id,
          monto: f.monto,
          fecha_cierre: null,
          descripcion: `Utilidad de rifa: ${actividadSeleccionada.value.descripcion}`,
          detalles: detallesComunes
        }
        if (f.forma_pago != null) payload.forma_pago = f.forma_pago
        const { error: errIns } = await supabase.from('utilidades_clasificadas').insert(payload)
        if (errIns) throw errIns
      }
    } else if (utilidadFinal !== 0) {
      // Sin desglose por forma de pago (ej. rifa manual sin socios_actividad o utilidad negativa)
      const { error: errIns } = await supabase
        .from('utilidades_clasificadas')
        .insert({
          natillera_id: actividadSeleccionada.value.natillera_id,
          tipo: 'rifas',
          id_actividad: actividadSeleccionada.value.id,
          monto: utilidadFinal,
          fecha_cierre: null,
          descripcion: `Utilidad de rifa: ${actividadSeleccionada.value.descripcion}`,
          detalles: detallesComunes
        })
      if (errIns) throw errIns
    }
    // 3. Registrar salida del fondo por el premio entregado (forma de pago seleccionada en el modal)
    if (gastosFinal > 0) {
      const { error: errorMov } = await supabase
        .from('movimientos_fondo')
        .insert({
          natillera_id: actividadSeleccionada.value.natillera_id,
          tipo: 'salida',
          monto: gastosFinal,
          forma_pago: formaPagoLiquidacion,
          descripcion: `Premio rifa liquidada: ${actividadSeleccionada.value.descripcion || 'Rifa'}`,
          fecha: getCurrentDateISO()
        })
      if (errorMov) throw errorMov
    }
    // 4. Cerrar modales de liquidación y recargar actividades
    modalLiquidarActividad.value = false
    modalConfirmarLiquidacionNegativa.value = false
    busquedaNumero.value = '' // Limpiar búsqueda al cerrar
    notificationStore.success('Actividad liquidada exitosamente', 'Éxito')
    
    // Recargar actividades para obtener la actividad con datos del ganador
    await fetchActividades()
    
    // Buscar la actividad actualizada con numero_ganador, ganador_nombre, datos del sorteo, etc.
    const actividadActualizada = actividades.value.find(a => a.id === actividadSeleccionada.value.id)
    if (actividadActualizada) {
      actividadSeleccionada.value = actividadActualizada
    } else {
      // Fallback: actualizar con los datos que ya calculamos (incl. info sorteo si la tenemos)
      const sorteoRef = resultadoSorteoMedellinRef.value
      actividadSeleccionada.value = {
        ...actividadSeleccionada.value,
        numero_ganador: numeroGanador,
        ganador_nombre: ganadorNombre,
        ganador_es_faltante: ganadorEsFaltante,
        ganador_socio_natillera_id: ganadorSocioNatilleraId,
        estado: 'liquidada',
        ...(sorteoRef && {
          sorteo_loteria_medellin: sorteoRef.sorteo,
          numero_completo_loteria_medellin: sorteoRef.numero,
          serie_loteria_medellin: sorteoRef.serie
        })
      }
    }
    resultadoSorteoMedellinRef.value = null
    // Cerrar modal de detalle y mostrar modal del ganador (inmediatamente después de liquidar)
    modalDetalleActividad.value = false
    modalGanadorRifa.value = true
  } catch (e) {
    console.error('Error liquidando actividad:', e)
    notificationStore.error(e.message || 'Error al liquidar la actividad', 'Error')
  } finally {
    loading.value = false
  }
}
function abrirModalVenta(numero) {
  if (soloLectura.value) return
  numeroSeleccionado.value = numero
  formVentaRifa.numero = numero
  formVentaRifa.nombreComprador = ''
  formVentaRifa.telefonoComprador = ''
  formVentaRifa.socioVendedor = null
  // Usar el valor de la actividad si existe (valor_rifa para rifa manual)
  // Si no existe, intentar obtenerlo del primer socio_actividad o usar 0
  let valorPorDefecto = 0
  if (actividadSeleccionada.value?.valor_rifa) {
    valorPorDefecto = Number(actividadSeleccionada.value.valor_rifa) || 0
  } else if (sociosActividad.value && sociosActividad.value.length > 0) {
    // Si no hay valor_rifa, usar el valor_asignado del primer socio (para rifa no manual)
    valorPorDefecto = Number(sociosActividad.value[0]?.valor_asignado) || 0
  }
  formVentaRifa.valor = valorPorDefecto
  formVentaRifa.yaPago = false
  desplegableSocioAbierto.value = false
  modalVentaRifa.value = true
}
function abrirModalPagar(numero) {
  if (soloLectura.value) return
  const numeroData = numerosRifa.value[numero]
  if (!numeroData || (numeroData.estado !== 'vendido' && numeroData.estado !== 'pagado')) return
  
  formPagarRifa.numero = numero
  formPagarRifa.nombreComprador = numeroData.nombreComprador || ''
  formPagarRifa.valor = numeroData.valor || 0
  formPagarRifa.yaPago = numeroData.estado === 'pagado'
  modalPagarRifa.value = true
}
async function guardarVentaRifa() {
  if (soloLectura.value) return
  if (!formVentaRifa.nombreComprador || !formVentaRifa.socioVendedor || !formVentaRifa.valor || formVentaRifa.valor <= 0) {
    notificationStore.error('Debe completar todos los campos requeridos', 'Error')
    return
  }
  
  if (!actividadSeleccionada.value) {
    notificationStore.error('Error: actividad no seleccionada', 'Error')
    return
  }
  
  try {
    // Determinar el estado según si ya pagó o no
    const estado = formVentaRifa.yaPago ? 'pagado' : 'vendido'
    const fechaActual = new Date().toISOString()
    
    // Guardar en la base de datos
    const { data, error } = await supabase
      .from('numeros_rifa')
      .upsert({
        actividad_id: actividadSeleccionada.value.id,
        numero: formVentaRifa.numero,
        estado: estado,
        nombre_comprador: formVentaRifa.nombreComprador,
        telefono_comprador: formVentaRifa.telefonoComprador || null,
        socio_vendedor_id: formVentaRifa.socioVendedor,
        valor: formVentaRifa.valor,
        fecha_venta: fechaActual,
        fecha_pago: formVentaRifa.yaPago ? fechaActual : null
      }, {
        onConflict: 'actividad_id,numero'
      })
      .select()
      .single()
    if (error) throw error
    
    // Actualizar el número en el estado local
    numerosRifa.value[formVentaRifa.numero] = {
      ...numerosRifa.value[formVentaRifa.numero],
      estado: estado,
      nombreComprador: formVentaRifa.nombreComprador,
      telefonoComprador: formVentaRifa.telefonoComprador,
      socioVendedor: formVentaRifa.socioVendedor,
      valor: formVentaRifa.valor
    }
    
    modalVentaRifa.value = false
    const mensaje = formVentaRifa.yaPago ? 'Venta y pago registrados exitosamente' : 'Venta registrada exitosamente'
    notificationStore.success(mensaje, 'Éxito')
  } catch (e) {
    console.error('Error guardando venta:', e)
    notificationStore.error(e.message || 'Error al guardar la venta', 'Error')
  }
}
async function guardarPagoRifa() {
  if (soloLectura.value) return
  if (!formPagarRifa.numero) {
    notificationStore.error('Error: número no válido', 'Error')
    return
  }
  
  if (!actividadSeleccionada.value) {
    notificationStore.error('Error: actividad no seleccionada', 'Error')
    return
  }
  
  try {
    // Determinar el estado según si ya pagó o no
    const estado = formPagarRifa.yaPago ? 'pagado' : 'vendido'
    const fechaActual = new Date().toISOString()
    
    // Actualizar en la base de datos
    const { error } = await supabase
      .from('numeros_rifa')
      .update({
        estado: estado,
        fecha_pago: formPagarRifa.yaPago ? fechaActual : null
      })
      .eq('actividad_id', actividadSeleccionada.value.id)
      .eq('numero', formPagarRifa.numero)
    if (error) throw error
    
    // Actualizar el número en el estado local
    numerosRifa.value[formPagarRifa.numero] = {
      ...numerosRifa.value[formPagarRifa.numero],
      estado: estado
    }
    
    modalPagarRifa.value = false
    const mensaje = formPagarRifa.yaPago ? 'Pago registrado exitosamente' : 'Pago desmarcado exitosamente'
    notificationStore.success(mensaje, 'Éxito')
  } catch (e) {
    console.error('Error guardando pago:', e)
    notificationStore.error(e.message || 'Error al guardar el pago', 'Error')
  }
}
async function fetchActividades() {
  loading.value = true
  try {
    const { data, error } = await supabase
      .from('actividades')
      .select(`
        *,
        ganador_socio_natillera:socios_natillera!ganador_socio_natillera_id(
          socio:socios(nombre, avatar_seed, avatar_style)
        )
      `)
      .eq('natillera_id', id)
      .order('created_at', { ascending: false })
    if (error) {
      console.error('❌ Error al cargar actividades:', error)
      throw error
    }
    
    console.log('📊 Actividades cargadas:', data?.length || 0, 'actividades')
    if (data && data.length > 0) {
      console.log('📋 Primeras actividades:', data.slice(0, 3).map(a => ({
        id: a.id,
        descripcion: a.descripcion,
        actividad_serie_id: a.actividad_serie_id,
        estado: a.estado
      })))
    }
    
    // Para actividades en curso, cargar socios_actividad (totales). Para rifas liquidadas, cargar lista de valores pagados por socio.
    const actividadesConTotales = await Promise.all(
      (data || []).map(async (actividad) => {
        if (actividad.estado === 'en_curso') {
          // Obtener totales de socios_actividad
          const { data: sociosActividad, error: errorSocios } = await supabase
            .from('socios_actividad')
            .select('id, valor_asignado, valor_pagado, estado, socio_natillera:socios_natillera(estado)')
            .eq('actividad_id', actividad.id)
          if (!errorSocios && sociosActividad) {
            // Lo que un retirado dejó sin pagar no se espera: la actividad se completa con lo de los activos
            const totalAsignado = sociosActividad.reduce((sum, sa) => sum + asignadoVigenteActividad(sa), 0)
            const totalPagado = sociosActividad.reduce((sum, sa) => sum + (Number(sa.valor_pagado) || 0), 0)
            // Auto-finalizar: las actividades NO liquidables (todo lo que no sea rifa) se marcan
            // como finalizadas apenas lo recaudado alcanza el valor asignado. Las rifas se
            // liquidan manualmente (premio/ganador), por eso quedan excluidas.
            if (actividad.tipo !== 'rifa' && totalAsignado > 0 && totalPagado >= totalAsignado) {
              const { error: errFinalizar } = await supabase
                .from('actividades')
                .update({
                  estado: 'liquidada',
                  ingresos: totalPagado,
                  gastos: 0,
                  utilidad: totalPagado
                })
                .eq('id', actividad.id)
              if (!errFinalizar) {
                return {
                  ...actividad,
                  estado: 'liquidada',
                  total_asignado: totalAsignado,
                  total_pagado: totalPagado,
                  ingresos: totalPagado,
                  gastos: 0,
                  utilidad: totalPagado
                }
              }
            }
            return {
              ...actividad,
              total_asignado: totalAsignado,
              total_pagado: totalPagado
            }
          }
        }
        if (actividad.estado === 'liquidada' && actividad.tipo === 'rifa') {
          // Lista rápida de valores pagados en esta rifa (para mostrar en la tarjeta)
          const { data: pagosRifa, error: errPagos } = await supabase
            .from('socios_actividad')
            .select('valor_pagado, socio_natillera:socios_natillera(socio:socios(nombre))')
            .eq('actividad_id', actividad.id)
            .gt('valor_pagado', 0)
          if (!errPagos && pagosRifa && pagosRifa.length > 0) {
            const valoresPagadosRifa = pagosRifa.map((sa) => {
              const nombre = sa.socio_natillera?.socio?.nombre || 'Socio'
              const valor = Number(sa.valor_pagado) || 0
              return { nombre, valor_pagado: valor }
            }).filter((p) => p.valor_pagado > 0)
            return { ...actividad, valores_pagados_rifa: valoresPagadosRifa }
          }
        }
        return actividad
      })
    )
    
    // Ordenar actividades: primero por año (ascendente), luego por mes (ascendente, enero=1 a diciembre=12)
    // Las actividades sin mes_pago/anio_pago (liquidadas) van al final ordenadas por created_at
    actividadesConTotales.sort((a, b) => {
      // Si ambas tienen mes_pago y anio_pago, ordenar por año y mes
      if (a.anio_pago && a.mes_pago && b.anio_pago && b.mes_pago) {
        // Primero por año
        if (a.anio_pago !== b.anio_pago) {
          return a.anio_pago - b.anio_pago
        }
        // Luego por mes (enero=1, febrero=2, ..., diciembre=12)
        return a.mes_pago - b.mes_pago
      }
      
      // Si solo una tiene mes_pago/anio_pago, la que tiene va primero
      if (a.anio_pago && a.mes_pago && (!b.anio_pago || !b.mes_pago)) {
        return -1
      }
      if (b.anio_pago && b.mes_pago && (!a.anio_pago || !a.mes_pago)) {
        return 1
      }
      
      // Si ninguna tiene mes_pago/anio_pago, ordenar por created_at descendente
      const fechaA = new Date(a.created_at || 0)
      const fechaB = new Date(b.created_at || 0)
      return fechaB - fechaA
    })
    
    actividades.value = actividadesConTotales
  } catch (e) {
    console.error('Error cargando actividades:', e)
  } finally {
    loading.value = false
    cargaInicial.value = false
  }
}
async function fetchSocios() {
  try {
    const { data, error } = await supabase
      .from('socios_natillera')
      .select(`
        *,
        socio:socios(*)
      `)
      .eq('natillera_id', id)
      .eq('estado', 'activo')
      .order('created_at', { ascending: true })
    if (error) throw error
    socios.value = data || []
    
    // Inicializar valores por socio
    if (formActividad.tipoProceso === 'en_curso') {
      if (formActividad.tipoValores === 'iguales' && formActividad.valorIgual) {
        // Aplicar valor igual a todos
        socios.value.forEach(socio => {
          formActividad.valoresPorSocio[socio.id] = formActividad.valorIgual
        })
      } else {
        // Inicializar en 0 para valores diferentes
        socios.value.forEach(socio => {
          if (!formActividad.valoresPorSocio[socio.id]) {
            formActividad.valoresPorSocio[socio.id] = 0
          }
        })
      }
    }
  } catch (e) {
    console.error('Error cargando socios:', e)
    socios.value = []
  }
}
function resetearFormularioPorTipo() {
  if (formActividad.tipoProceso === 'liquidar') {
    formActividad.fechaLimitePago = ''
    formActividad.tipoValores = 'iguales'
    formActividad.valorIgual = 0
    formActividad.valoresPorSocio = {}
    formActividad.periodoSeleccionado = null
    formActividad.mesPago = new Date().getMonth() + 1
    formActividad.anioPago = new Date().getFullYear()
    formActividad.quincenaPago = null
    formActividad.esMultiplesMeses = false
    formActividad.mesesSeleccionados = []
    formActividad.cuandoJuegoRifa = null
    formActividad.fechaJuegoRifa = ''
    formActividad.fechasJuegoPorMes = {}
  } else {
    formActividad.ingresos = 0
    formActividad.gastos = 0
    formActividad.tipoValores = 'iguales'
    formActividad.valorIgual = 0
    formActividad.periodoSeleccionado = null
    formActividad.mesPago = new Date().getMonth() + 1
    formActividad.anioPago = new Date().getFullYear()
    formActividad.quincenaPago = null
    formActividad.esMultiplesMeses = false
    formActividad.mesesSeleccionados = []
    formActividad.cuandoJuegoRifa = null
    formActividad.fechaJuegoRifa = ''
    formActividad.fechasJuegoPorMes = {}
    if (formActividad.tipo === 'rifa') formActividad.tipoRifa = 'manual'
    // Cargar socios siempre para asegurar que estén actualizados
    fetchSocios().then(() => {
      // Calcular fecha límite después de cargar socios
      calcularFechaLimitePago()
    })
  }
}
function handleValorIgualInput(event) {
  const inputValue = event.target.value
  // Permitir solo números y puntos
  const cleanedValue = inputValue.replace(/[^0-9.]/g, '')
  // Parsear el valor
  const parsedValue = parseNumberWithSeparator(cleanedValue)
  formActividad.valorIgual = parsedValue
  // Actualizar el input con formato
  event.target.value = formatNumberWithSeparator(parsedValue)
}
function aplicarValorIgual() {
  if (formActividad.tipoValores === 'iguales' && socios.value.length > 0) {
    const valor = formActividad.valorIgual || 0
    socios.value.forEach(socio => {
      formActividad.valoresPorSocio[socio.id] = valor
    })
  }
}
function limpiarValorIgual() {
  // Limpiar valores cuando se cambia a diferentes
  socios.value.forEach(socio => {
    formActividad.valoresPorSocio[socio.id] = 0
  })
}
// Función para obtener la natillera (maybeSingle evita 406 cuando no hay fila)
async function fetchNatillera() {
  try {
    const { data, error } = await supabase
      .from('natilleras')
      .select('*')
      .eq('id', id)
      .maybeSingle()
    if (error) throw error
    natillera.value = data
  } catch (e) {
    console.error('Error cargando natillera:', e)
    natillera.value = null
  }
}
// Computed para obtener los meses del período de la natillera
const mesesDelPeriodo = computed(() => {
  if (!natillera.value) return []
  
  const mesInicio = natillera.value.mes_inicio || 1
  const anioInicio = natillera.value.anio_inicio || natillera.value.anio || new Date().getFullYear()
  const mesFin = natillera.value.mes_fin || 11
  const anioFin = natillera.value.anio || new Date().getFullYear()
  
  const meses = []
  
  if (anioInicio === anioFin) {
    // Mismo año
    for (let mes = mesInicio; mes <= mesFin; mes++) {
      meses.push({ mes, anio: anioInicio })
    }
  } else {
    // Período que cruza años
    for (let mes = mesInicio; mes <= 12; mes++) {
      meses.push({ mes, anio: anioInicio })
    }
    for (let anio = anioInicio + 1; anio < anioFin; anio++) {
      for (let mes = 1; mes <= 12; mes++) {
        meses.push({ mes, anio })
      }
    }
    for (let mes = 1; mes <= mesFin; mes++) {
      meses.push({ mes, anio: anioFin })
    }
  }
  
  return meses
})
// Computed para generar opciones del desplegable de periodo
const opcionesPeriodo = computed(() => {
  return mesesDelPeriodo.value.map(periodo => {
    const nombreMes = meses.find(m => m.value === periodo.mes)?.label || `Mes ${periodo.mes}`
    return {
      value: `${periodo.mes}-${periodo.anio}`, // Usar string como valor para comparación
      label: `${nombreMes} ${periodo.anio}`,
      mes: periodo.mes,
      anio: periodo.anio,
      periodo: periodo // Guardar el objeto completo para referencia
    }
  })
})
// Computed para obtener el valor del periodo seleccionado como string
const periodoSeleccionadoValue = computed({
  get: () => {
    if (!formActividad.periodoSeleccionado) return null
    return `${formActividad.periodoSeleccionado.mes}-${formActividad.periodoSeleccionado.anio}`
  },
  set: (value) => {
    if (!value) {
      formActividad.periodoSeleccionado = null
      return
    }
    const opcion = opcionesPeriodo.value.find(op => op.value === value)
    if (opcion) {
      formActividad.periodoSeleccionado = opcion.periodo
      onPeriodoSeleccionado()
    }
  }
})
// Función para toggle múltiples meses
function toggleMultiplesMeses() {
  formActividad.esMultiplesMeses = !formActividad.esMultiplesMeses
  if (formActividad.esMultiplesMeses) {
    // Limpiar selección de un solo mes
    formActividad.periodoSeleccionado = null
    formActividad.mesPago = new Date().getMonth() + 1
    formActividad.anioPago = new Date().getFullYear()
    formActividad.fechaLimitePago = ''
    // Inicializar meses seleccionados vacío
    formActividad.mesesSeleccionados = []
    // Si hay socios mensuales y es quincenal, usar segunda quincena por defecto
    if (natillera.value && natillera.value.periodicidad === 'quincenal') {
      const haySociosMensuales = socios.value.length > 0 && socios.value.some(socio => 
        socio.periodicidad === 'mensual'
      )
      formActividad.quincenaPago = haySociosMensuales ? 2 : 1
    }
  } else {
    // Limpiar selección de múltiples meses
    formActividad.mesesSeleccionados = []
    formActividad.periodoSeleccionado = null
    formActividad.mesPago = new Date().getMonth() + 1
    formActividad.anioPago = new Date().getFullYear()
    calcularFechaLimitePago()
  }
}
// Función para verificar si un mes está seleccionado
function estaMesSeleccionado(mes, anio) {
  return formActividad.mesesSeleccionados.some(m => m.mes === mes && m.anio === anio)
}
// Función para toggle selección de mes
function toggleMesSeleccionado(mes, anio) {
  const index = formActividad.mesesSeleccionados.findIndex(m => m.mes === mes && m.anio === anio)
  
  if (index >= 0) {
    // Deseleccionar
    formActividad.mesesSeleccionados.splice(index, 1)
  } else {
    // Seleccionar
    const quincena = natillera.value && natillera.value.periodicidad === 'quincenal' 
      ? (formActividad.quincenaPago || 1)
      : null
    
    // Verificar si hay socios mensuales para este mes
    const haySociosMensuales = socios.value.length > 0 && socios.value.some(socio => 
      socio.periodicidad === 'mensual'
    )
    
    const quincenaFinal = natillera.value && natillera.value.periodicidad === 'quincenal'
      ? (haySociosMensuales ? 2 : (quincena || 1))
      : null
    
    formActividad.mesesSeleccionados.push({
      mes,
      anio,
      quincena: quincenaFinal
    })
  }
}
// Función para marcar todos los meses (asignar nuevo array para forzar reactividad)
function marcarTodosMeses() {
  if (!natillera.value || mesesDelPeriodo.value.length === 0) return
  
  const quincena = natillera.value.periodicidad === 'quincenal' 
    ? (formActividad.quincenaPago || 1)
    : null
  
  const haySociosMensuales = socios.value.length > 0 && socios.value.some(socio => 
    socio.periodicidad === 'mensual'
  )
  
  const quincenaFinal = natillera.value.periodicidad === 'quincenal'
    ? (haySociosMensuales ? 2 : (quincena || 1))
    : null
  
  formActividad.mesesSeleccionados = mesesDelPeriodo.value.map(mesPeriodo => ({
    mes: mesPeriodo.mes,
    anio: mesPeriodo.anio,
    quincena: quincenaFinal
  }))
}
// Función para desmarcar todos los meses (asignar nuevo array para forzar reactividad)
function desmarcarTodosMeses() {
  formActividad.mesesSeleccionados = []
}
// Función para actualizar quincena en todos los meses seleccionados
function actualizarQuincenaMeses() {
  if (natillera.value && natillera.value.periodicidad === 'quincenal') {
    formActividad.mesesSeleccionados.forEach(mesSeleccionado => {
      mesSeleccionado.quincena = formActividad.quincenaPago
    })
  }
}
// Función que se ejecuta cuando se selecciona un periodo
function onPeriodoSeleccionado() {
  if (formActividad.periodoSeleccionado) {
    formActividad.mesPago = formActividad.periodoSeleccionado.mes
    formActividad.anioPago = formActividad.periodoSeleccionado.anio
    calcularFechaLimitePago()
  } else {
    formActividad.mesPago = null
    formActividad.anioPago = null
    formActividad.fechaLimitePago = ''
  }
}
// Función para calcular la fecha límite de pago basada en período y quincena
function calcularFechaLimitePago() {
  if (formActividad.tipoProceso !== 'en_curso') return
  // Usar periodo seleccionado si está disponible, sino usar mesPago y anioPago (compatibilidad)
  const mes = formActividad.periodoSeleccionado?.mes || formActividad.mesPago
  const anio = formActividad.periodoSeleccionado?.anio || formActividad.anioPago
  
  if (!mes || !anio) {
    formActividad.fechaLimitePago = ''
    return
  }
  // Día límite segunda quincena/mensual: siempre 30, excepto febrero (28 o 29)
  const diaLimiteSegundaQuincena = (mes, anio) => (mes === 2 ? new Date(anio, 2, 0).getDate() : 30)
  // Formatear fecha
  const formatearFecha = (anio, mes, dia) => {
    return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
  }
  let diaPago = diaLimiteSegundaQuincena(mes, anio)
  // Si la natillera es quincenal
  if (natillera.value && natillera.value.periodicidad === 'quincenal') {
    // Si hay quincena seleccionada, usar esa
    if (formActividad.quincenaPago === 1) {
      diaPago = 15
    } else if (formActividad.quincenaPago === 2) {
      diaPago = diaLimiteSegundaQuincena(mes, anio)
    } else {
      // Si no hay quincena seleccionada, verificar si hay socios mensuales
      // Verificar si hay socios con periodicidad mensual
      const haySociosMensuales = socios.value.length > 0 && socios.value.some(socio => 
        socio.periodicidad === 'mensual'
      )
      
      if (haySociosMensuales) {
        // Para socios mensuales, usar segunda quincena (día límite 30 o 28/29 feb)
        diaPago = diaLimiteSegundaQuincena(mes, anio)
        formActividad.quincenaPago = 2
      } else {
        // Si no hay socios mensuales o no hay socios, usar primera quincena por defecto
        diaPago = 15
        formActividad.quincenaPago = 1
      }
    }
  } else {
    // Si la natillera es mensual, usar día límite (30 o 28/29 feb)
    formActividad.quincenaPago = null
    diaPago = diaLimiteSegundaQuincena(mes, anio)
  }
  formActividad.fechaLimitePago = formatearFecha(anio, mes, diaPago)
}
/** Calcula la fecha de juego de la rifa según el preset y mes/año. Devuelve YYYY-MM-DD o null si preset es fecha_especifica. */
function calcularFechaJuegoRifa(cuandoJuegoRifa, mes, anio) {
  if (!cuandoJuegoRifa || cuandoJuegoRifa === 'fecha_especifica') return null
  const formatear = (a, m, d) => `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  // Día límite segunda quincena: 30, o 28/29 en febrero
  const diaLimite = (m, a) => (m === 2 ? new Date(a, 2, 0).getDate() : 30)
  const diaSemana = (a, m, d) => new Date(a, m - 1, d).getDay() // 0=dom, 5=viernes
  if (cuandoJuegoRifa === 'primera_quincena') {
    return formatear(anio, mes, 15)
  }
  if (cuandoJuegoRifa === 'segunda_quincena') {
    return formatear(anio, mes, diaLimite(mes, anio))
  }
  if (cuandoJuegoRifa === 'viernes_despues_primera') {
    for (let d = 15; d <= diaLimite(mes, anio); d++) {
      if (diaSemana(anio, mes, d) === 5) return formatear(anio, mes, d)
    }
    return null
  }
  if (cuandoJuegoRifa === 'viernes_despues_segunda') {
    const mesSiguiente = mes === 12 ? 1 : mes + 1
    const anioSiguiente = mes === 12 ? anio + 1 : anio
    for (let d = 1; d <= 7; d++) {
      if (diaSemana(anioSiguiente, mesSiguiente, d) === 5) return formatear(anioSiguiente, mesSiguiente, d)
    }
    return null
  }
  return null
}
/** Etiqueta legible del preset de fecha de juego (para mostrar en detalle). */
function etiquetaCuandoJuegoRifa(cuandoJuegoRifa) {
  const o = opcionesCuandoJuegoRifa.find(x => x.value === cuandoJuegoRifa)
  return o ? o.label : (cuandoJuegoRifa || '—')
}
async function handleCrearActividad() {
  if (soloLectura.value) return
  loading.value = true
  try {
    // Determinar si es rifa manual (necesario para validaciones y creación)
    const esRifaManual = formActividad.tipo === 'rifa' && formActividad.tipoRifa === 'manual'
    
    // Validaciones básicas
    if (!formActividad.descripcion || formActividad.descripcion.trim() === '') {
      loading.value = false
      notificationStore.error('La descripción es requerida', 'Error')
      return
    }
    if (formActividad.tipoProceso === 'liquidar') {
      // Validaciones para Liquidar Actividad
      if (!formActividad.ingresos || formActividad.ingresos <= 0) {
        loading.value = false
        notificationStore.error('Los ingresos son requeridos y deben ser mayor a cero', 'Error')
        return
      }
    } else {
      // Validaciones para Actividad en curso
      if (formActividad.esMultiplesMeses) {
        // Validar que haya al menos un mes seleccionado
        if (formActividad.mesesSeleccionados.length === 0) {
          loading.value = false
          notificationStore.error('Debe seleccionar al menos un mes', 'Error')
          return
        }
        // Si la natillera es quincenal, validar quincena
        if (natillera.value && natillera.value.periodicidad === 'quincenal' && !formActividad.quincenaPago) {
          loading.value = false
          notificationStore.error('Debe seleccionar la quincena de pago', 'Error')
          return
        }
      } else {
        // Validar periodo seleccionado
        if (!formActividad.periodoSeleccionado || !formActividad.periodoSeleccionado.mes || !formActividad.periodoSeleccionado.anio) {
          loading.value = false
          notificationStore.error('Debe seleccionar el período de pago', 'Error')
          return
        }
        // Si la natillera es quincenal, validar quincena
        if (natillera.value && natillera.value.periodicidad === 'quincenal' && !formActividad.quincenaPago) {
          loading.value = false
          notificationStore.error('Debe seleccionar la quincena de pago', 'Error')
          return
        }
        // Calcular fecha límite si no está calculada
        if (!formActividad.fechaLimitePago || formActividad.fechaLimitePago.trim() === '') {
          calcularFechaLimitePago()
          if (!formActividad.fechaLimitePago || formActividad.fechaLimitePago.trim() === '') {
            loading.value = false
            notificationStore.error('No se pudo calcular la fecha límite de pago', 'Error')
            return
          }
        }
      }
      
      // Validar valor: no permitir actividades con valor 0
      if (esRifaManual) {
        // Rifa manual: el valor por número debe ser mayor a cero
        if (!formActividad.valorIgual || Number(formActividad.valorIgual) <= 0) {
          loading.value = false
          notificationStore.error('El valor por número debe ser mayor a cero', 'Error')
          return
        }
      } else {
        // Verificar que haya socios activos
        if (socios.value.length === 0) {
          loading.value = false
          notificationStore.error('No hay socios activos en esta natillera', 'Error')
          return
        }
        
        if (formActividad.tipoValores === 'iguales') {
          if (!formActividad.valorIgual || Number(formActividad.valorIgual) <= 0) {
            loading.value = false
            notificationStore.error('El valor por socio debe ser mayor a cero', 'Error')
            return
          }
          // Aplicar el valor igual a todos los socios
          aplicarValorIgual()
        } else {
          // Validar valores diferentes: al menos un valor > 0 y total > 0
          const valoresConValor = Object.entries(formActividad.valoresPorSocio)
            .filter(([_, valor]) => valor && Number(valor) > 0)
          
          if (valoresConValor.length === 0) {
            loading.value = false
            notificationStore.error('Debe asignar al menos un valor mayor a cero a algún socio', 'Error')
            return
          }
          const total = totalARecaudar.value
          if (!total || total <= 0) {
            loading.value = false
            notificationStore.error('El total a recaudar debe ser mayor a cero', 'Error')
            return
          }
        }
      }
      
      // Validar que si es rifa, tenga tipoRifa seleccionado
      if (formActividad.tipo === 'rifa' && !formActividad.tipoRifa) {
        loading.value = false
        notificationStore.error('Debe seleccionar un tipo de rifa', 'Error')
        return
      }
      // Validar fecha de juego para rifas en curso
      if (formActividad.tipo === 'rifa') {
        if (!formActividad.cuandoJuegoRifa) {
          loading.value = false
          notificationStore.error('Debe indicar cuándo se jugará la rifa (fecha de juego)', 'Error')
          return
        }
        if (formActividad.cuandoJuegoRifa === 'fecha_especifica') {
          if (formActividad.esMultiplesMeses) {
            const mesesSinFecha = formActividad.mesesSeleccionados.filter(
              m => !formActividad.fechasJuegoPorMes[`${m.mes}-${m.anio}`]
            )
            if (mesesSinFecha.length > 0) {
              loading.value = false
              notificationStore.error('Debe asignar una fecha de juego para cada mes seleccionado', 'Error')
              return
            }
          } else {
            if (!formActividad.fechaJuegoRifa || formActividad.fechaJuegoRifa.trim() === '') {
              loading.value = false
              notificationStore.error('Debe indicar la fecha de juego de la rifa', 'Error')
              return
            }
          }
        }
      }
    }
    // Helper para calcular fecha límite por mes (día límite segunda quincena: 30, o 28/29 feb)
    const calcularFechaLimiteParaMes = (mes, anio, quincena) => {
      const diaLimiteSegundaQuincena = (m, a) => (m === 2 ? new Date(a, 2, 0).getDate() : 30)
      const formatearFecha = (anio, mes, dia) => `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
      
      let diaPago = diaLimiteSegundaQuincena(mes, anio)
      if (natillera.value && natillera.value.periodicidad === 'quincenal' && quincena) {
        diaPago = quincena === 1 ? 15 : diaLimiteSegundaQuincena(mes, anio)
      }
      return formatearFecha(anio, mes, diaPago)
    }
    
    // Helper para obtener nombre del mes
    const obtenerNombreMes = (mes) => {
      return meses.find(m => m.value === mes)?.label || `Mes ${mes}`
    }
    
    // Determinar los meses para los que se creará la actividad
    const mesesParaActividad = formActividad.esMultiplesMeses
      ? formActividad.mesesSeleccionados
      : [{ 
          mes: formActividad.periodoSeleccionado?.mes || formActividad.mesPago, 
          anio: formActividad.periodoSeleccionado?.anio || formActividad.anioPago, 
          quincena: formActividad.quincenaPago 
        }]
    
    // Si es actividad en curso, asegurar que todos los valores estén aplicados
    if (formActividad.tipoProceso === 'en_curso') {
      if (formActividad.tipoValores === 'iguales' && formActividad.valorIgual) {
        aplicarValorIgual()
      }
    }
    
    // Estado inicial para registros de socios_actividad
    const estadoInicial = 'pendiente'
    
    // Generar un ID único para agrupar actividades que se repiten en múltiples meses
    // Si es una actividad única (no múltiples meses), este será null
    const actividadSerieId = formActividad.esMultiplesMeses && mesesParaActividad.length > 1
      ? crypto.randomUUID() // Generar UUID único para la serie
      : null
    
    // Array para almacenar todas las actividades creadas
    const actividadesCreadas = []
    
    // Crear una actividad por cada mes seleccionado
    for (const mesInfo of mesesParaActividad) {
      const fechaLimiteMes = formActividad.tipoProceso === 'en_curso'
        ? calcularFechaLimiteParaMes(mesInfo.mes, mesInfo.anio, mesInfo.quincena)
        : null
      
      // Crear descripción de la actividad (incluir mes si hay múltiples meses)
      let descripcionActividad = formActividad.descripcion
      if (formActividad.esMultiplesMeses && mesesParaActividad.length > 1) {
        const nombreMes = obtenerNombreMes(mesInfo.mes)
        descripcionActividad = `${formActividad.descripcion} - ${nombreMes} ${mesInfo.anio}`
      }
      
      // Crear la actividad para este mes
      const actividadData = {
        natillera_id: id,
        tipo: formActividad.tipo,
        descripcion: descripcionActividad,
        estado: formActividad.tipoProceso === 'liquidar' ? 'liquidada' : 'en_curso',
        ingresos: formActividad.tipoProceso === 'liquidar' ? (formActividad.ingresos || 0) : 0,
        gastos: formActividad.tipoProceso === 'liquidar' ? (formActividad.gastos || 0) : 0,
        utilidad: formActividad.tipoProceso === 'liquidar' 
          ? ((formActividad.ingresos || 0) - (formActividad.gastos || 0))
          : 0,
        fecha_limite_pago: fechaLimiteMes,
        mes_pago: formActividad.tipoProceso === 'en_curso' ? mesInfo.mes : null,
        anio_pago: formActividad.tipoProceso === 'en_curso' ? mesInfo.anio : null,
        quincena_pago: formActividad.tipoProceso === 'en_curso' 
          ? (natillera.value && natillera.value.periodicidad === 'mensual' ? 0 : (mesInfo.quincena || null))
          : null,
        tipo_rifa: formActividad.tipo === 'rifa' ? formActividad.tipoRifa : null,
        actividad_serie_id: actividadSerieId // ID que agrupa actividades de la misma serie
      }
      // Fecha de juego de la rifa (solo rifas en curso)
      if (formActividad.tipo === 'rifa' && formActividad.tipoProceso === 'en_curso' && formActividad.cuandoJuegoRifa) {
        actividadData.cuando_juego_rifa = formActividad.cuandoJuegoRifa
        if (formActividad.cuandoJuegoRifa === 'fecha_especifica') {
          actividadData.fecha_juego_rifa = formActividad.esMultiplesMeses
            ? (formActividad.fechasJuegoPorMes[`${mesInfo.mes}-${mesInfo.anio}`] || null)
            : (formActividad.fechaJuegoRifa || null) || null
        } else {
          actividadData.fecha_juego_rifa = calcularFechaJuegoRifa(formActividad.cuandoJuegoRifa, mesInfo.mes, mesInfo.anio)
        }
      }
      
      // Si es rifa manual, guardar el valor por defecto
      if (esRifaManual && formActividad.valorIgual) {
        // Guardar el valor - intentar guardarlo en un campo que pueda existir
        // Si el campo no existe en la BD, simplemente no se guardará pero no dará error
        try {
          actividadData.valor_rifa = formActividad.valorIgual
        } catch (e) {
          // Si el campo no existe, continuar sin guardarlo
          console.warn('Campo valor_rifa no disponible en la tabla actividades')
        }
      }
      console.log('📝 Creando actividad con datos:', {
        ...actividadData,
        actividad_serie_id: actividadSerieId
      })
      
      const { data: actividad, error: errorActividad } = await supabase
        .from('actividades')
        .insert(actividadData)
        .select()
        .single()
      if (errorActividad) {
        console.error('❌ Error al crear actividad:', errorActividad)
        // Si el error es por campo inexistente, intentar sin esos campos
        const msg = errorActividad.message || ''
        const sinSerie = msg.includes('actividad_serie_id')
        const sinFechaJuego = msg.includes('cuando_juego_rifa') || msg.includes('fecha_juego_rifa')
        if (sinSerie || sinFechaJuego) {
          const actividadDataFallback = { ...actividadData }
          if (sinSerie) delete actividadDataFallback.actividad_serie_id
          if (sinFechaJuego) {
            delete actividadDataFallback.cuando_juego_rifa
            delete actividadDataFallback.fecha_juego_rifa
          }
          const { data: actFallback, error: errFallback } = await supabase
            .from('actividades')
            .insert(actividadDataFallback)
            .select()
            .single()
          if (errFallback) throw errFallback
          actividadesCreadas.push(actFallback)
          if (formActividad.tipoProceso === 'liquidar' && formActividad.tipo !== 'rifa' && (actFallback.utilidad || 0) !== 0) {
            try {
              await supabase.from('utilidades_clasificadas').insert({
                natillera_id: id,
                tipo: formActividad.tipo,
                id_actividad: actFallback.id,
                monto: actFallback.utilidad,
                fecha_cierre: null,
                descripcion: `Utilidad de ${formActividad.tipo}: ${descripcionActividad}`,
                detalles: { actividad_id: actFallback.id }
              })
            } catch (eUtil) {
              console.warn('Error registrando utilidad de actividad en utilidades_clasificadas:', eUtil)
            }
          }
          if (formActividad.tipoProceso === 'liquidar' && formActividad.tipo !== 'rifa' && (actFallback.ingresos || 0) > 0) {
            try {
              await supabase.from('movimientos_fondo').insert({
                natillera_id: id,
                tipo: 'entrada',
                monto: actFallback.ingresos,
                forma_pago: 'efectivo',
                destino_ingreso: 'recaudado',
                descripcion: `Recaudo actividad liquidada: ${descripcionActividad}`,
                fecha: getCurrentDateISO()
              })
            } catch (eMov) {
              console.warn('Error registrando recaudo de actividad liquidada en movimientos_fondo:', eMov)
            }
          }
        } else {
          throw errorActividad
        }
      } else {
        console.log('✅ Actividad creada:', actividad.id, 'Serie ID:', actividad.actividad_serie_id)
        actividadesCreadas.push(actividad)
        // Si se creó liquidada y no es rifa, registrar utilidad en utilidades_clasificadas (indicador lee solo de esta tabla)
        if (formActividad.tipoProceso === 'liquidar' && formActividad.tipo !== 'rifa' && (actividad.utilidad || 0) !== 0) {
          try {
            await supabase.from('utilidades_clasificadas').insert({
              natillera_id: id,
              tipo: formActividad.tipo,
              id_actividad: actividad.id,
              monto: actividad.utilidad,
              fecha_cierre: null,
              descripcion: `Utilidad de ${formActividad.tipo}: ${descripcionActividad}`,
              detalles: { actividad_id: actividad.id }
            })
          } catch (eUtil) {
            console.warn('Error registrando utilidad de actividad en utilidades_clasificadas:', eUtil)
          }
        }
        if (formActividad.tipoProceso === 'liquidar' && formActividad.tipo !== 'rifa' && (actividad.ingresos || 0) > 0) {
          try {
            await supabase.from('movimientos_fondo').insert({
              natillera_id: id,
              tipo: 'entrada',
              monto: actividad.ingresos,
              forma_pago: 'efectivo',
              destino_ingreso: 'recaudado',
              descripcion: `Recaudo actividad liquidada: ${descripcionActividad}`,
              fecha: getCurrentDateISO()
            })
          } catch (eMov) {
            console.warn('Error registrando recaudo de actividad liquidada en movimientos_fondo:', eMov)
          }
        }
      }
      // Si es actividad en curso y NO es rifa manual, crear los registros en socios_actividad
      if (formActividad.tipoProceso === 'en_curso' && !esRifaManual) {
        let sociosActividadData = []
        
        // Si es rifa automática, asignar números aleatoriamente
        const esRifaAutomatica = formActividad.tipo === 'rifa' && formActividad.tipoRifa === 'aleatoria'
        let numerosAsignadosPorSocio = {} // { socio_id: [numeros] }
        let numerosAsignadosAFaltantes = {} // { 'Faltante 1': [numeros], 'Faltante 2': [numeros], ... }
        
        if (esRifaAutomatica) {
          console.log('🎲 Iniciando asignación de números para rifa automática')
          console.log('📊 Socios disponibles:', socios.value.length)
          console.log('🔢 Cantidad de números por socio:', formActividad.cantidadNumerosPorSocio)
          
          // Validar cantidad de números por socio
          if (!formActividad.cantidadNumerosPorSocio || formActividad.cantidadNumerosPorSocio <= 0) {
            loading.value = false
            notificationStore.error('Debe ingresar la cantidad de números por socio', 'Error')
            return
          }
          
          const cantidadPorSocio = formActividad.cantidadNumerosPorSocio
          const totalNumerosParaSocios = socios.value.length * cantidadPorSocio
          
          console.log('📈 Total números para socios:', totalNumerosParaSocios)
          
          if (totalNumerosParaSocios > 100) {
            loading.value = false
            notificationStore.error(`No hay suficientes números. Se necesitan ${totalNumerosParaSocios} números pero solo hay 100 disponibles.`, 'Error')
            return
          }

          // El reparto y su guardado tardan: se acompaña con la cuadrícula animada en vez
          // de dejar el formulario quieto. `inicioReparto` asegura que se vea de verdad.
          generandoNumerosRifa.value = true
          inicioReparto = Date.now()
          await nextTick()
          
          // Generar todos los números disponibles (00-99)
          const numerosDisponibles = Array.from({ length: 100 }, (_, i) => String(i).padStart(2, '0'))
          console.log('🔢 Números disponibles generados:', numerosDisponibles.length)
          
          // Mezclar aleatoriamente usando Fisher-Yates shuffle para mejor aleatoriedad
          const numerosMezclados = [...numerosDisponibles]
          for (let i = numerosMezclados.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [numerosMezclados[i], numerosMezclados[j]] = [numerosMezclados[j], numerosMezclados[i]]
          }
          
          console.log('🔀 Números mezclados:', numerosMezclados.slice(0, 10), '...')
          
          // Asignar números a cada socio
          let indiceNumero = 0
          socios.value.forEach(socio => {
            const numerosSocio = []
            for (let i = 0; i < cantidadPorSocio && indiceNumero < numerosMezclados.length; i++) {
              numerosSocio.push(numerosMezclados[indiceNumero])
              indiceNumero++
            }
            numerosAsignadosPorSocio[socio.id] = numerosSocio
            console.log(`👤 Socio ${socio.id} (${socio.socio?.nombre || 'Sin nombre'}):`, numerosSocio)
          })
          
          console.log('✅ Números asignados a socios:', Object.keys(numerosAsignadosPorSocio).length, 'socios')
          
          // Asignar números restantes a faltantes
          const numerosRestantes = numerosMezclados.slice(indiceNumero)
          console.log('📦 Números restantes para faltantes:', numerosRestantes.length)
          
          let numeroFaltante = 1
          let indiceFaltante = 0
          
          while (indiceFaltante < numerosRestantes.length) {
            const nombreFaltante = `Faltante ${numeroFaltante}`
            const numerosFaltante = []
            
            for (let i = 0; i < cantidadPorSocio && indiceFaltante < numerosRestantes.length; i++) {
              numerosFaltante.push(numerosRestantes[indiceFaltante])
              indiceFaltante++
            }
            
            if (numerosFaltante.length > 0) {
              numerosAsignadosAFaltantes[nombreFaltante] = numerosFaltante
              console.log(`📋 ${nombreFaltante}:`, numerosFaltante)
              numeroFaltante++
            }
          }
          
          console.log('✅ Faltantes creados:', Object.keys(numerosAsignadosAFaltantes).length)
          console.log('📊 Resumen:')
          console.log('  - Socios:', Object.keys(numerosAsignadosPorSocio).length)
          console.log('  - Faltantes:', Object.keys(numerosAsignadosAFaltantes).length)
          console.log('  - Total números asignados:', 
            Object.values(numerosAsignadosPorSocio).flat().length + 
            Object.values(numerosAsignadosAFaltantes).flat().length)
        }
        
        // Función helper para determinar la quincena correcta según la periodicidad del socio
        const determinarQuincenaParaSocio = (socio, quincenaSeleccionada) => {
          // IMPORTANTE: Si la natillera es mensual, SIEMPRE retornar 0 para que coincida con cuotas mensuales (quincena 0 o null)
          if (!natillera.value || natillera.value.periodicidad === 'mensual') {
            return 0
          }
          
          // Si la natillera es quincenal
          if (natillera.value.periodicidad === 'quincenal') {
            // Si el socio es mensual, siempre asignar a quincena 2 (segunda quincena del mes)
            if (socio.periodicidad === 'mensual') {
              return 2
            }
            // Para socios quincenales, usar la quincena seleccionada (1 o 2)
            return quincenaSeleccionada || null
          }
          
          // Por defecto, retornar 0 (mensual)
          return 0
        }
        // Obtener el nombre de la natillera una vez
        const nombreNatillera = natillera.value?.nombre || null
        
        if (formActividad.tipoValores === 'iguales') {
          // Para valores iguales, crear registro para todos los socios
          socios.value.forEach(socio => {
            const quincenaFinal = determinarQuincenaParaSocio(socio, mesInfo.quincena)
            const nombreSocio = socio.socio?.nombre || null
            sociosActividadData.push({
              actividad_id: actividad.id,
              socio_natillera_id: socio.id,
              valor_asignado: Number(formActividad.valorIgual),
              valor_pagado: 0,
              estado: estadoInicial,
              fecha_limite_pago: fechaLimiteMes,
              mes_pago: mesInfo.mes,
              anio_pago: mesInfo.anio,
              quincena_pago: quincenaFinal,
              nombre_socio: nombreSocio,
              nombre_natillera: nombreNatillera
            })
          })
        } else {
          // Para valores diferentes, solo los que tienen valor asignado
          Object.entries(formActividad.valoresPorSocio)
            .filter(([_, valor]) => valor && Number(valor) > 0)
            .forEach(([socioNatilleraId, valor]) => {
              // Buscar el socio para obtener su periodicidad
              const socio = socios.value.find(s => s.id === socioNatilleraId)
              let quincenaFinal
              if (socio) {
                quincenaFinal = determinarQuincenaParaSocio(socio, mesInfo.quincena)
              } else {
                // Si no se encuentra el socio, usar la lógica según periodicidad de la natillera
                // Por defecto, si la natillera es mensual, usar 0
                if (natillera.value && natillera.value.periodicidad === 'mensual') {
                  quincenaFinal = 0
                } else {
                  // Si la natillera es quincenal y no conocemos el socio, usar la quincena del formulario
                  quincenaFinal = mesInfo.quincena || null
                }
              }
              const nombreSocio = socio?.socio?.nombre || null
              sociosActividadData.push({
                actividad_id: actividad.id,
                socio_natillera_id: socioNatilleraId,
                valor_asignado: Number(valor),
                valor_pagado: 0,
                estado: estadoInicial,
                fecha_limite_pago: fechaLimiteMes,
                mes_pago: mesInfo.mes,
                anio_pago: mesInfo.anio,
                quincena_pago: quincenaFinal,
                nombre_socio: nombreSocio,
                nombre_natillera: nombreNatillera
              })
            })
        }
        if (sociosActividadData.length > 0) {
          // Validar que todos los estados sean válidos antes de insertar
          const estadosValidos = ['pendiente', 'parcial', 'pagado', 'mora']
          const datosInvalidos = sociosActividadData.filter(d => !estadosValidos.includes(d.estado))
          
          if (datosInvalidos.length > 0) {
            console.error('❌ Datos con estado inválido:', datosInvalidos)
            throw new Error(`Estado inválido detectado: ${datosInvalidos[0].estado}`)
          }
          
          // Asegurar que todos los datos tengan el estado correcto y válido
          const estadosValidosArray = ['pendiente', 'parcial', 'pagado', 'mora']
          sociosActividadData = sociosActividadData.map(d => {
            let estadoFinal = d.estado || estadoInicial || 'pendiente'
            
            if (!estadosValidosArray.includes(estadoFinal)) {
              console.warn('⚠️ Estado inválido detectado, corrigiendo:', estadoFinal, '→ pendiente')
              estadoFinal = 'pendiente'
            }
            
            return {
              actividad_id: d.actividad_id,
              socio_natillera_id: d.socio_natillera_id,
              valor_asignado: Number(d.valor_asignado),
              valor_pagado: Number(d.valor_pagado) || 0,
              estado: estadoFinal,
              fecha_limite_pago: d.fecha_limite_pago,
              mes_pago: d.mes_pago,
              anio_pago: d.anio_pago,
              quincena_pago: d.quincena_pago,
              nombre_socio: d.nombre_socio || null,
              nombre_natillera: d.nombre_natillera || null
            }
          })
          
          // Insertar registros de socios_actividad en lotes
          const BATCH_SIZE = 10
          const errores = []
          
          for (let i = 0; i < sociosActividadData.length; i += BATCH_SIZE) {
            const batch = sociosActividadData.slice(i, i + BATCH_SIZE)
            
            const { error: errorBatch } = await supabase
              .from('socios_actividad')
              .insert(batch)
            
            if (errorBatch) {
              console.error(`❌ Error en lote ${Math.floor(i / BATCH_SIZE) + 1}:`, errorBatch)
              errores.push({ lote: Math.floor(i / BATCH_SIZE) + 1, error: errorBatch, datos: batch })
            }
          }
          
          if (errores.length > 0) {
            console.error('❌ Errores al crear socios_actividad:', errores)
            throw new Error(`Error al crear registros de socios_actividad. ${errores.length} lote(s) fallaron. Primer error: ${errores[0].error.message}`)
          }
          
          // Si es rifa automática, asignar y guardar números
          if (esRifaAutomatica) {
            console.log('💾 Guardando números de rifa automática...')
            console.log('📊 Estado de asignaciones:')
            console.log('  - Socios con números:', Object.keys(numerosAsignadosPorSocio).length)
            console.log('  - Faltantes con números:', Object.keys(numerosAsignadosAFaltantes).length)
            
            if (Object.keys(numerosAsignadosPorSocio).length === 0 && Object.keys(numerosAsignadosAFaltantes).length === 0) {
              console.warn('⚠️ No hay números asignados para guardar')
            } else {
              const numerosRifaData = []
              // El valor por número es el valorIgual dividido entre la cantidad de números por socio
              // Asegurarse de que valorIgual sea un número válido
              let valorIgualNumerico = 0
              if (formActividad.valorIgual) {
                if (typeof formActividad.valorIgual === 'string') {
                  valorIgualNumerico = parseNumberWithSeparator(formActividad.valorIgual)
                } else {
                  valorIgualNumerico = Number(formActividad.valorIgual) || 0
                }
              }
              const valorPorNumero = formActividad.cantidadNumerosPorSocio && valorIgualNumerico > 0
                ? (valorIgualNumerico / formActividad.cantidadNumerosPorSocio) 
                : 0
              
              console.log('💰 Valor por número:', valorPorNumero)
              
              // Guardar números asignados a socios
              Object.entries(numerosAsignadosPorSocio).forEach(([socioId, numeros]) => {
                numeros.forEach(numero => {
                  numerosRifaData.push({
                    actividad_id: actividad.id,
                    numero: numero,
                    estado: 'libre', // Los números están asignados pero aún no vendidos
                    socio_vendedor_id: socioId, // Usamos este campo para guardar el socio asignado en rifa automática
                    valor: valorPorNumero
                  })
                })
              })
              
              console.log(`📝 Números para socios preparados: ${Object.values(numerosAsignadosPorSocio).flat().length}`)
              
              // Guardar números asignados a faltantes (usamos null en socio_vendedor_id y guardamos el nombre en nombre_comprador)
              Object.entries(numerosAsignadosAFaltantes).forEach(([nombreFaltante, numeros]) => {
                numeros.forEach(numero => {
                  numerosRifaData.push({
                    actividad_id: actividad.id,
                    numero: numero,
                    estado: 'libre',
                    socio_vendedor_id: null, // null para indicar que es un faltante
                    nombre_comprador: nombreFaltante, // Guardamos el nombre del faltante aquí
                    valor: valorPorNumero
                  })
                })
              })
              
              console.log(`📝 Números para faltantes preparados: ${Object.values(numerosAsignadosAFaltantes).flat().length}`)
              console.log(`📦 Total números a insertar: ${numerosRifaData.length}`)
              
              // Insertar números en lotes
              if (numerosRifaData.length > 0) {
                const NUMEROS_BATCH_SIZE = 20
                const erroresNumeros = []
                let numerosInsertados = 0
                
                for (let i = 0; i < numerosRifaData.length; i += NUMEROS_BATCH_SIZE) {
                  const batch = numerosRifaData.slice(i, i + NUMEROS_BATCH_SIZE)
                  
                  console.log(`💾 Insertando lote ${Math.floor(i / NUMEROS_BATCH_SIZE) + 1} (${batch.length} números)...`)
                  
                  const { error: errorBatchNumeros, data: dataBatch } = await supabase
                    .from('numeros_rifa')
                    .insert(batch)
                    .select()
                  
                  if (errorBatchNumeros) {
                    console.error(`❌ Error insertando números en lote ${Math.floor(i / NUMEROS_BATCH_SIZE) + 1}:`, errorBatchNumeros)
                    erroresNumeros.push({ lote: Math.floor(i / NUMEROS_BATCH_SIZE) + 1, error: errorBatchNumeros })
                  } else {
                    numerosInsertados += batch.length
                    console.log(`✅ Lote ${Math.floor(i / NUMEROS_BATCH_SIZE) + 1} insertado correctamente`)
                  }
                }
                
                if (erroresNumeros.length > 0) {
                  console.error('❌ Errores al crear números de rifa:', erroresNumeros)
                  notificationStore.error(`Se creó la actividad pero hubo errores al asignar algunos números. ${numerosInsertados}/${numerosRifaData.length} números insertados.`, 'Advertencia')
                } else {
                  console.log(`✅ ${numerosInsertados} números asignados correctamente para rifa automática`)
                }
              } else {
                console.warn('⚠️ No hay números para insertar')
              }
            }
          }
          
          console.log(`✅ Actividad creada para ${obtenerNombreMes(mesInfo.mes)} ${mesInfo.anio} con ${sociosActividadData.length} registros de socios`)
        } else {
          loading.value = false
          notificationStore.error('No se pudo crear la actividad. No hay socios asignados.', 'Error')
          return
        }
      }
    }
    
    // Recargar actividades para mantener el ordenamiento correcto por mes y año
    await fetchActividades()
    
    modalNuevaActividad.value = false
    
    // Resetear formulario
    formActividad.tipoProceso = 'liquidar'
    formActividad.tipo = 'rifa'
    formActividad.descripcion = ''
    formActividad.ingresos = 0
    formActividad.gastos = 0
    formActividad.fechaLimitePago = ''
    formActividad.tipoValores = 'iguales'
    formActividad.valorIgual = 0
    formActividad.valoresPorSocio = {}
    formActividad.periodoSeleccionado = null
    formActividad.mesPago = new Date().getMonth() + 1
    formActividad.anioPago = new Date().getFullYear()
    formActividad.quincenaPago = null
    formActividad.esMultiplesMeses = false
    formActividad.mesesSeleccionados = []
    formActividad.tipoRifa = null
    
    // Recargar actividades
    await fetchActividades()
    
    // Verificar si las actividades se crearon correctamente
    if (actividadesCreadas.length > 0) {
      const actividadesConSerie = actividadesCreadas.filter(a => a.actividad_serie_id).length
      if (formActividad.esMultiplesMeses && actividadesConSerie === 0 && actividadesCreadas.length > 1) {
        console.warn('⚠️ Las actividades se crearon pero sin actividad_serie_id. Ejecuta el script SQL AGREGAR_CAMPO_ACTIVIDAD_SERIE_ID.sql')
        notificationStore.warning('Actividades creadas, pero el campo de agrupación no está disponible. Ejecuta el script SQL para habilitar la agrupación.', 'Advertencia')
      } else {
        notificationStore.success(`Actividad${actividadesCreadas.length > 1 ? 'es' : ''} creada${actividadesCreadas.length > 1 ? 's' : ''} exitosamente`, 'Éxito')
      }
    } else {
      notificationStore.error('No se pudieron crear las actividades', 'Error')
    }
  } catch (e) {
    console.error('Error al crear actividad:', e)
    notificationStore.error(e.message || 'Error al crear la actividad', 'Error')
  } finally {
    loading.value = false
    await cerrarRepartoNumeros()
  }
}

/** Completa hasta `ms` desde `inicio`: una carga de 80 ms solo se ve como un parpadeo. */
async function esperarMinimo(inicio, ms = 700) {
  const transcurrido = Date.now() - inicio
  if (transcurrido < ms) await new Promise((resolver) => setTimeout(resolver, ms - transcurrido))
}

/* Si el reparto fue instantáneo, la cuadrícula daría un parpadeo; se completa hasta
   MINIMO_REPARTO_MS para que se lea como una operación, no como un fallo. */
const MINIMO_REPARTO_MS = 1100
let inicioReparto = 0
async function cerrarRepartoNumeros() {
  if (!generandoNumerosRifa.value) return
  const transcurrido = Date.now() - inicioReparto
  if (transcurrido < MINIMO_REPARTO_MS) {
    await new Promise((resolver) => setTimeout(resolver, MINIMO_REPARTO_MS - transcurrido))
  }
  generandoNumerosRifa.value = false
}
// Cargar socios cuando se abre el modal y es actividad en curso
watch(modalNuevaActividad, (isOpen) => {
  if (isOpen) {
    // Asegurar que la natillera esté cargada
    if (!natillera.value) {
      fetchNatillera()
    }
    if (formActividad.tipoProceso === 'en_curso') {
      fetchSocios().then(() => {
        // Si hay periodos disponibles y no hay uno seleccionado, seleccionar el primero
        if (opcionesPeriodo.value.length > 0 && !formActividad.periodoSeleccionado) {
          const primerPeriodo = mesesDelPeriodo.value[0]
          formActividad.periodoSeleccionado = primerPeriodo
          onPeriodoSeleccionado()
        } else {
          calcularFechaLimitePago()
        }
      })
    }
  } else {
    dropdownTipoActividad.value = false
    formActividad.valoresPorSocio = {}
    formActividad.valorIgual = 0
  }
})
/*
 * Desplegable «Tipo de actividad»: el panel va con Teleport y `position: fixed`, así que su
 * posición se mide respecto al botón y hay que volver a medirla cuando el botón se mueve.
 * `window.resize` no basta: en iOS el teclado y el pinch-zoom mueven el viewport visual sin
 * dispararlo, y el scroll del cuerpo del modal tampoco llega a `window`. Se re-mide en todos
 * esos casos y se cierra al girar el teléfono.
 * El cierre por fuera va en `pointerdown` (captura): iOS no dispara `click` en `document`
 * al tocar zonas que no son clicables, y el panel se quedaba abierto.
 */
let rafTipoActividad = null
function medirDropdownTipoActividad() {
  const el = dropdownTipoActividadRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  dropdownTipoActividadStyle.value = {
    left: `${rect.left}px`,
    top: `${rect.bottom + 6}px`,
    minWidth: `${rect.width}px`
  }
}
function programarMedidaTipoActividad() {
  if (rafTipoActividad != null) return
  rafTipoActividad = requestAnimationFrame(() => {
    rafTipoActividad = null
    medirDropdownTipoActividad()
  })
}
function cerrarDropdownTipoActividad() {
  dropdownTipoActividad.value = false
}
function alTocarFueraTipoActividad(e) {
  const boton = dropdownTipoActividadRef.value
  const panel = document.querySelector('[data-dropdown-tipo-actividad-panel]')
  if (boton?.contains(e.target) || panel?.contains(e.target)) return
  dropdownTipoActividad.value = false
}
let contenedorScrollTipoActividad = null
function quitarEscuchasTipoActividad() {
  document.removeEventListener('pointerdown', alTocarFueraTipoActividad, true)
  window.removeEventListener('resize', programarMedidaTipoActividad)
  window.removeEventListener('orientationchange', cerrarDropdownTipoActividad)
  window.visualViewport?.removeEventListener('resize', programarMedidaTipoActividad)
  window.visualViewport?.removeEventListener('scroll', programarMedidaTipoActividad)
  contenedorScrollTipoActividad?.removeEventListener('scroll', programarMedidaTipoActividad)
  contenedorScrollTipoActividad = null
  if (rafTipoActividad != null) cancelAnimationFrame(rafTipoActividad)
  rafTipoActividad = null
}
watch(dropdownTipoActividad, (isOpen) => {
  quitarEscuchasTipoActividad()
  if (!isOpen) {
    dropdownTipoActividadStyle.value = {}
    return
  }
  nextTick(() => {
    if (!dropdownTipoActividad.value) return
    medirDropdownTipoActividad()
    document.addEventListener('pointerdown', alTocarFueraTipoActividad, true)
    window.addEventListener('resize', programarMedidaTipoActividad)
    window.addEventListener('orientationchange', cerrarDropdownTipoActividad)
    window.visualViewport?.addEventListener('resize', programarMedidaTipoActividad)
    window.visualViewport?.addEventListener('scroll', programarMedidaTipoActividad)
    contenedorScrollTipoActividad = refScrollNuevaActividad.value
    contenedorScrollTipoActividad?.addEventListener('scroll', programarMedidaTipoActividad, { passive: true })
  })
})
// Observar cambios en socios para recalcular fecha límite
watch(() => socios.value, () => {
  if (formActividad.tipoProceso === 'en_curso' && modalNuevaActividad.value) {
    calcularFechaLimitePago()
  }
}, { deep: true })
// Resetear tipoRifa cuando el tipo de actividad cambia y ya no es 'rifa'
watch(() => formActividad.tipo, (nuevoTipo) => {
  if (nuevoTipo !== 'rifa') {
    formActividad.tipoRifa = null
  }
})
// Función para abrir modal de asignar faltante
async function abrirModalAsignarFaltante(faltante) {
  if (soloLectura.value) return
  faltanteSeleccionado.value = faltante
  socioSeleccionadoParaFaltante.value = ''
  
  // Asegurar que los socios estén cargados
  if (socios.value.length === 0) {
    await fetchSocios()
  }
  
  modalAsignarFaltante.value = true
}
// Al hacer clic en "Asignar números": si hay varios meses, mostrar confirmación; si no, asignar solo en este mes
function alHacerClicAsignarFaltante() {
  if (soloLectura.value) return
  if (actividadesDeLaSerieActual.value.length > 1) {
    modalConfirmarAsignarFaltanteTodosMeses.value = true
  } else {
    confirmarAsignarFaltante(false)
  }
}
// Cerrar modal de confirmación y ejecutar asignación en todos los meses
function confirmarAsignarFaltanteTodosMeses() {
  if (soloLectura.value) return
  modalConfirmarAsignarFaltanteTodosMeses.value = false
  confirmarAsignarFaltante(true)
}
// Función para confirmar asignación de faltante a socio (asignarEnTodosLosMeses: true = en todas las actividades del grupo)
async function confirmarAsignarFaltante(asignarEnTodosLosMeses = false) {
  if (soloLectura.value) return
  if (!socioSeleccionadoParaFaltante.value || !faltanteSeleccionado.value) {
    notificationStore.error('Debe seleccionar un socio', 'Error')
    return
  }
  asignandoFaltante.value = true
  try {
    const socioId = socioSeleccionadoParaFaltante.value
    const numerosFaltante = faltanteSeleccionado.value.numeros
    const nombreFaltante = faltanteSeleccionado.value.nombre
    // Si hay grupo: asignar solo desde la actividad actual en adelante (febrero en adelante, no hacia atrás)
    const actividadesAAsignar = asignarEnTodosLosMeses && actividadesDeLaSerieActual.value.length > 1
      ? actividadesDelGrupoDesdeActualEnAdelante.value
      : [actividadSeleccionada.value]
    const actividadesIds = actividadesAAsignar.map(a => a.id)
    // Todos los números de rifa que son este faltante (por nombre) en las actividades del grupo, sin socio asignado
    const { data: numerosRifaData, error: errorFetch } = await supabase
      .from('numeros_rifa')
      .select('id, numero, actividad_id')
      .in('actividad_id', actividadesIds)
      .is('socio_vendedor_id', null)
      .eq('nombre_comprador', nombreFaltante)
    if (errorFetch) throw errorFetch
    if (!numerosRifaData || numerosRifaData.length === 0) {
      throw new Error('No se encontraron los números a asignar')
    }
    // Actualizar los números asignándolos al socio
    const numerosIdsToUpdate = numerosRifaData.map(n => n.id)
    
    const { error: errorUpdate } = await supabase
      .from('numeros_rifa')
      .update({
        socio_vendedor_id: socioId,
        nombre_comprador: null // Limpiar el nombre del faltante
      })
      .in('id', numerosIdsToUpdate)
    if (errorUpdate) throw errorUpdate
    // Asegurar registro en socios_actividad por cada actividad donde se asignaron números
    const actividadesActualizadas = [...new Set(numerosRifaData.map(n => n.actividad_id))]
    const valorTotalFaltante = numerosFaltante.reduce((sum, n) => sum + (n.valor || 0), 0)
    const valorPagadoFaltanteActual = numerosFaltante.filter(n => n.estado === 'pagado').reduce((sum, n) => sum + (n.valor || 0), 0)
    for (const actividadId of actividadesActualizadas) {
      const actividad = actividadesAAsignar.find(a => a.id === actividadId)
      if (!actividad) continue
      const { data: sociosActividadData } = await supabase
        .from('socios_actividad')
        .select('id')
        .eq('actividad_id', actividadId)
        .eq('socio_natillera_id', socioId)
        .maybeSingle()
      if (sociosActividadData) continue // ya tiene registro
      const esActividadActual = actividadId === actividadSeleccionada.value.id
      const valorPagado = esActividadActual ? valorPagadoFaltanteActual : 0
      await supabase
        .from('socios_actividad')
        .insert({
          actividad_id: actividadId,
          socio_natillera_id: socioId,
          valor_asignado: valorTotalFaltante,
          valor_pagado: valorPagado,
          estado: 'pendiente',
          fecha_limite_pago: actividad.fecha_limite_pago
        })
    }
    const mensaje = asignarEnTodosLosMeses && actividadesAAsignar.length > 1
      ? `Números asignados al socio en los ${actividadesAAsignar.length} meses`
      : 'Números asignados correctamente al socio'
    notificationStore.success(mensaje, 'Éxito')
    // Cerrar modales y recargar datos
    modalAsignarFaltante.value = false
    modalConfirmarAsignarFaltanteTodosMeses.value = false
    faltanteSeleccionado.value = null
    socioSeleccionadoParaFaltante.value = ''
    // Recargar el detalle de la actividad
    await verDetalleActividad(actividadSeleccionada.value)
  } catch (e) {
    console.error('Error asignando faltante:', e)
    notificationStore.error(e.message || 'Error al asignar números al socio', 'Error')
  } finally {
    asignandoFaltante.value = false
  }
}
// Limpiar números de rifa cuando se cierra el modal de detalle
watch(modalDetalleActividad, (isOpen) => {
  if (!isOpen) {
    numerosRifa.value = {}
    numeroSeleccionado.value = null
    modalAsignarFaltante.value = false
    modalConfirmarAsignarFaltanteTodosMeses.value = false
    faltanteSeleccionado.value = null
    socioSeleccionadoParaFaltante.value = ''
    // Nunca dejar una confirmación de borrado abierta para la próxima actividad que se mire.
    cancelarEliminarPago()
  }
})
// Cerrar desplegable cuando se cierra el modal de venta
watch(modalVentaRifa, (isOpen) => {
  if (!isOpen) {
    desplegableSocioAbierto.value = false
  }
})
// Cerrar desplegable al tocar fuera. `pointerdown` en captura: iOS no dispara `click` en
// document al tocar zonas no interactivas, y el `@click.stop` de la card del modal lo cortaba.
function handleClickOutsideDesplegable(event) {
  if (desplegableSocioAbierto.value && !event.target.closest('[data-socio-desplegable]')) {
    desplegableSocioAbierto.value = false
  }
}
onMounted(() => {
  document.addEventListener('pointerdown', handleClickOutsideDesplegable, true)
})
onUnmounted(() => {
  document.removeEventListener('pointerdown', handleClickOutsideDesplegable, true)
})
function confirmarEliminarActividad(actividad) {
  if (soloLectura.value) return
  actividadAEliminar.value = actividad
}
async function eliminarActividadConfirmado() {
  if (soloLectura.value) return
  if (!actividadAEliminar.value) return
  eliminando.value = true
  const actividadId = actividadAEliminar.value.id
  const descripcionActividad = actividadAEliminar.value.descripcion
  try {
    const { error: errUtil } = await supabase
      .from('utilidades_clasificadas')
      .delete()
      .eq('id_actividad', actividadId)
    if (errUtil) throw errUtil
    // Eliminar la actividad (los registros relacionados en socios_actividad se eliminarán automáticamente por CASCADE)
    const { error } = await supabase
      .from('actividades')
      .delete()
      .eq('id', actividadId)
    if (error) throw error
    // Remover la actividad de la lista local
    actividades.value = actividades.value.filter(a => a.id !== actividadId)
    
    // Cerrar modal de detalle si estaba abierto para esta actividad
    if (modalDetalleActividad.value && actividadSeleccionada.value?.id === actividadId) {
      modalDetalleActividad.value = false
    busquedaNumero.value = '' // Limpiar búsqueda al cerrar
      actividadSeleccionada.value = null
    }
    actividadAEliminar.value = null
    notificationStore.success(
      `La actividad "${descripcionActividad}" ha sido eliminada exitosamente`,
      'Actividad eliminada'
    )
  } catch (e) {
    console.error('Error eliminando actividad:', e)
    notificationStore.error(
      e.message || 'No se pudo eliminar la actividad',
      'Error al eliminar'
    )
  } finally {
    eliminando.value = false
  }
}
function confirmarEliminarGrupo(grupo) {
  if (soloLectura.value) return
  grupoAEliminar.value = grupo
}
async function eliminarGrupoConfirmado() {
  if (soloLectura.value) return
  if (!grupoAEliminar.value || !grupoAEliminar.value.actividades) return
  eliminandoGrupo.value = true
  const grupo = grupoAEliminar.value
  const serieId = grupo.serieId
  const descripcionGrupo = grupo.descripcionBase
  const cantidadActividades = grupo.actividades.length
  const idsActividades = grupo.actividades.map(a => a.id)
  try {
    const { error: errUtil } = await supabase
      .from('utilidades_clasificadas')
      .delete()
      .in('id_actividad', idsActividades)
    if (errUtil) throw errUtil
    // Eliminar todas las actividades del grupo
    // Los registros relacionados en socios_actividad se eliminarán automáticamente por CASCADE
    const { error } = await supabase
      .from('actividades')
      .delete()
      .in('id', idsActividades)
    if (error) throw error
    // Remover las actividades de la lista local
    actividades.value = actividades.value.filter(a => !idsActividades.includes(a.id))
    
    // Cerrar modal de detalle si estaba abierto para alguna actividad del grupo
    if (modalDetalleActividad.value && actividadSeleccionada.value && idsActividades.includes(actividadSeleccionada.value.id)) {
      modalDetalleActividad.value = false
      busquedaNumero.value = '' // Limpiar búsqueda al cerrar
      actividadSeleccionada.value = null
    }
    grupoAEliminar.value = null
    notificationStore.success(
      `El grupo "${descripcionGrupo}" con ${cantidadActividades} ${cantidadActividades === 1 ? 'actividad' : 'actividades'} ha sido eliminado exitosamente`,
      'Grupo eliminado'
    )
  } catch (e) {
    console.error('Error eliminando grupo:', e)
    notificationStore.error(
      e.message || 'No se pudo eliminar el grupo',
      'Error al eliminar'
    )
  } finally {
    eliminandoGrupo.value = false
  }
}
// La explicación «Liquidar vs En curso» solo se muestra la primera vez por natillera
const claveBienvenida = `actividades_bienvenida_${id}`
function verificarModalBienvenida() {
  if (localStorage.getItem(claveBienvenida)) return
  // No taparle la pantalla al recorrido guiado: si está en marcha, espera a que termine
  if (guiaActiva.value) return
  mostrarModalBienvenida.value = true
}
function cerrarModalBienvenida() {
  mostrarModalBienvenida.value = false
  // Se marca como vista al cerrarla, sea por el botón, la X o el backdrop
  localStorage.setItem(claveBienvenida, 'true')
}
// ─── Recorrido guiado de Actividades (skill natillerapp-recorrido-guiado) ────
const contadorGuia = crearContadorGuia('actividades')
const guiaActiva = ref(false)
/* Se construyen al abrir: dependen del DOM de ese momento (sin series no hay pasos de serie). */
const pasosGuia = ref([])
let guiaAMano = false
/** Una vez por visita: si se cierra, no vuelve a salir al recargar la lista. */
let guiaIntentada = false
let temporizadorGuia = null

// Preparación de la vista agrupada, declarada fuera de la lista de pasos para que la
// referencia sea estable y el cambio de vista no se deshaga y rehaga entre pasos.
// La serie solo se pone a la vista: no se despliega, porque su cabecera ya lleva el
// avance y el recaudado, y abrirla movería lo que se está enfocando.
let vistaAnterior = null
let serieGuiaId = null
function guiaEnVistaAgrupada() {
  if (vistaAgrupada.value) return false
  vistaAnterior = vistaAgrupada.value
  vistaAgrupada.value = true
  return true
}
function guiaRestaurarVista() {
  if (vistaAnterior === null) return
  vistaAgrupada.value = vistaAnterior
  vistaAnterior = null
}
const flujoSerie = { grupo: 'serie', despues: guiaRestaurarVista }

/*
 * No abre el formulario de «Registrar actividad». Se probó y la parada más lenta del
 * recorrido acababa enseñando un formulario, que se entiende solo al verlo, tapando la
 * pantalla que se estaba explicando. Se señala el botón y listo.
 *
 * Cinco paradas contando la serie (cuatro si la natillera no tiene ninguna): los botones,
 * las cifras, una actividad de verdad, las dos vistas y una serie.
 */
function construirPasosGuia({ manual = false } = {}) {
  const nombre = String(authStore.userName || '').trim().split(/\s+/)[0]
  const primeraSerie = actividadesAgrupadas.value.find((item) => item.tipo === 'grupo')
  serieGuiaId = primeraSerie?.serieId || null
  const existe = (sel) => !!document.querySelector(sel)
  // Un visor no tiene estos botones: sin ninguno, el paso que los enseña no se añade.
  const accionesGuia = [
    { selector: '[data-guia="actividades-nueva"]', etiqueta: 'Registrar actividad · rifa, bingo, venta o evento' },
    { selector: '[data-guia="actividades-cobrar"]', etiqueta: 'Registrar pago · lo que aporta un socio' },
  ].filter((item) => existe(item.selector))

  const pasos = [
    {
      tipo: 'bienvenida',
      // Héroe propio: quien ya vio el recorrido del detalle o el de cuotas reconoce
      // enseguida que este es otro, en vez de saltárselo por «ya lo vi».
      heroe: 'fichas',
      heroePiezas: ['🎟️', '🎲', '🎁'],
      titulo: nombre ? `¡Hola, ${nombre}!` : '¡Hola!',
      texto: 'Te enseño a manejar las actividades en menos de un minuto.',
    },
    ...(accionesGuia.length
      ? [{
          selector: '[data-guia="actividades-acciones"]',
          icono: PlusIcon,
          titulo: 'Crear y cobrar',
          texto: 'Creas la rifa o el evento, y anotas lo que cada socio pague.',
          recorrer: accionesGuia,
          radio: 20,
          margen: 6,
        }]
      : []),
    {
      selector: '[data-guia="actividades-resumen"]',
      icono: CurrencyDollarIcon,
      titulo: 'Tus cifras del fondo',
      texto: 'Lo que entra, lo que sale y lo que queda.',
      recorrer: [
        { selector: '[data-guia="actividades-resumen-ingresos"]', etiqueta: 'Ingresos · lo recogido' },
        { selector: '[data-guia="actividades-resumen-gastos"]', etiqueta: 'Gastos · lo invertido' },
        { selector: '[data-guia="actividades-resumen-utilidad"]', etiqueta: 'Utilidad · lo que gana el fondo' },
      ],
    },
    {
      selector: '[data-guia="actividades-tarjeta"]',
      icono: CalendarIcon,
      titulo: 'Cada actividad',
      texto: 'Cómo va, cuánto se asignó y cuánto se ha recogido.',
      recorrer: [
        { selector: '[data-guia="actividades-tarjeta"] [data-guia-parte="estado"]', etiqueta: 'Estado · en curso o finalizada' },
        { selector: '[data-guia="actividades-tarjeta"] [data-guia-parte="cifras"]', etiqueta: 'Cifras · asignado, recogido y utilidad' },
      ],
    },
    {
      selector: '[data-guia="actividades-vista"]',
      icono: RectangleStackIcon,
      gesto: 'tocar',
      titulo: 'Dos formas de verlas',
      texto: 'Una debajo de otra, o juntando las que se repiten.',
      recorrer: [
        { selector: '[data-guia="actividades-vista"] .ds-segmented__opt:nth-child(1)', etiqueta: 'Normal · todas en una lista' },
        { selector: '[data-guia="actividades-vista"] .ds-segmented__opt:nth-child(2)', etiqueta: 'Agrupada · por serie que se repite' },
      ],
      radio: 22,
      margen: 6,
    },
  ]

  // La serie se enseña de verdad: el paso anterior acaba de nombrar la vista agrupada, y
  // este la activa para que se vea qué junta. `antes` cambia la vista; el foco llega después.
  if (serieGuiaId) {
    pasos.push({
      selector: `[data-guia-serie="${serieGuiaId}"]`,
      icono: CubeIcon,
      titulo: 'Una serie completa',
      texto: 'Las que se repiten cada mes van juntas, con su avance.',
      antes: guiaEnVistaAgrupada,
      ...flujoSerie,
    })
  }

  pasos.push({
    tipo: 'final',
    titulo: '¡A recaudar!',
    // Quien lo abrió a mano ya sabe dónde está el botón: no gasta un paso en decírselo.
    texto: manual
      ? 'Ya sabes registrar y seguir las actividades del fondo.'
      : 'Repítelo cuando quieras con «¿Cómo funciona?».',
  })

  // Los pasos con `antes` se conservan: su objetivo aparece tras preparar la vista.
  return pasos.filter((paso) => !paso.selector || paso.antes || document.querySelector(paso.selector))
}

/** ¿Sale solo en esta visita? `?guia=1` lo fuerza para probarlo sin tocar localStorage. */
function tocaGuia() {
  if (route.query.guia === '1') return true
  return contadorGuia.hayPendiente() || contadorGuia.debeMostrar(authStore.user?.id)
}

function abrirGuia({ manual = false } = {}) {
  if (guiaActiva.value) return
  // Abierta por cualquier vía cuenta como intentada: si no, al cerrarla la pantalla
  // vuelve a estar «lista» y saldría otra vez sola.
  guiaIntentada = true
  guiaAMano = manual
  pasosGuia.value = construirPasosGuia({ manual })
  guiaActiva.value = true
}

/** El abierto a mano no cuenta: verlo a voluntad no debe gastar las visitas en que sale solo. */
function cerrarGuia({ completado } = {}) {
  guiaActiva.value = false
  contadorGuia.limpiarPendiente()
  if (!guiaAMano) contadorGuia.registrarVista(authStore.user?.id, { completado })
  guiaAMano = false
}

/*
 * Arranque automático. Actividades abre sola la explicación «Liquidar vs En curso» en la
 * primera visita: el recorrido espera a que se cierre, a que la lista esté pintada y a que
 * no quede ninguna modal. Antes enfocaría esqueletos o quedaría señalando bajo la modal.
 */
const pantallaActividadesLista = computed(() =>
  !cargaInicial.value && !mostrarModalBienvenida.value && !hayModalAbiertaActividades.value
)

watch(pantallaActividadesLista, (lista) => {
  clearTimeout(temporizadorGuia)
  if (!lista || guiaIntentada || !tocaGuia()) return
  // Un respiro tras el pintado: las tarjetas entran con animación y medirlas antes descuadra el foco.
  temporizadorGuia = setTimeout(() => {
    if (!pantallaActividadesLista.value || guiaIntentada) return
    guiaIntentada = true
    abrirGuia()
  }, 650)
})

onUnmounted(() => clearTimeout(temporizadorGuia))

onMounted(() => {
  // Observer de la cabecera para mostrar/ocultar el FAB
  if (typeof IntersectionObserver !== 'undefined' && headerRef.value) {
    headerObserver = new IntersectionObserver(
      ([entrada]) => { headerVisible.value = entrada.isIntersecting },
      { threshold: 0, rootMargin: '0px 0px -8px 0px' }
    )
    headerObserver.observe(headerRef.value)
  }
  fetchActividades()
  fetchNatillera()
  verificarModalBienvenida()
  actualizarIsMobile()
  window.addEventListener('resize', actualizarIsMobile)
})
onUnmounted(() => {
  headerObserver?.disconnect()
  window.removeEventListener('resize', actualizarIsMobile)
  quitarEscuchasTipoActividad()
})
</script>

<style scoped>
/* Las dos tarjetas de la explicación entran escalonadas: dirige la lectura de
   «Liquidar» a «En curso» en vez de soltar el bloque entero de golpe */
.tarjeta-modo {
  animation: entrar-tarjeta-modo 0.42s cubic-bezier(0.22, 1, 0.36, 1) both;
  animation-delay: var(--retraso, 0ms);
}
@-webkit-keyframes entrar-tarjeta-modo {
  from { opacity: 0; -webkit-transform: translate3d(0, 12px, 0); transform: translate3d(0, 12px, 0); }
  to   { opacity: 1; -webkit-transform: translate3d(0, 0, 0); transform: translate3d(0, 0, 0); }
}
@keyframes entrar-tarjeta-modo {
  from { opacity: 0; transform: translate3d(0, 12px, 0); }
  to   { opacity: 1; transform: translate3d(0, 0, 0); }
}
@media (prefers-reduced-motion: reduce) {
  .tarjeta-modo { animation: none; }
}
</style>
