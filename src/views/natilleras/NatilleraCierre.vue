<template>
  <div :style="{ '--hueco-barra-app': huecoBarraApp + 'px' }">
    <div class="mx-auto max-w-6xl pb-2 lg:pb-6">
      <div v-if="inicializando" class="py-22 px-4">
        <CargaCaja texto="Preparando la liquidación" detalle="Un momento" />
      </div>

      <div
        v-else-if="accesoDenegado"
        class="max-w-lg mx-auto text-center py-20 px-4 rounded-2xl border border-amber-200/80 oscuro:border-amber-500/30 bg-superficie-tarjeta/80 shadow-sm backdrop-blur-sm"
      >
        <div class="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 oscuro:bg-amber-500/15 text-amber-600 oscuro:text-amber-300 mb-6">
          <ExclamationTriangleIcon class="w-9 h-9" />
        </div>
        <h1 class="text-2xl font-display font-bold text-texto-fuerte mb-2">No disponible</h1>
        <p class="text-texto-secundario leading-relaxed">
          No tienes permiso para cerrar esta natillera o la natillera no está activa.
        </p>
      </div>

      <div v-else class="space-y-4 lg:space-y-6">
        <!--
          Cabecera en verde de marca, como las del resto de la app. En móvil ya no lleva
          pestañas «Resumen | Socios»: la de socios pasaba desapercibida y la gente no
          encontraba la lista. Ahora todo va en un solo scroll y el resumen tiene accesos
          directos a la lista.
        -->
        <header class="rounded-2xl bg-[#1B5E37] px-3 py-3 text-white shadow-sm sm:px-5 sm:pt-4 lg:px-6 lg:py-5">
          <div class="flex items-center gap-2 sm:gap-3">
            <router-link
              :to="`/natilleras/${natilleraId}`"
              class="flex h-11 w-11 flex-shrink-0 touch-manipulation items-center justify-center rounded-full text-white hover:bg-white/10"
              aria-label="Volver a la natillera"
            >
              <ChevronLeftIcon class="h-5 w-5" />
            </router-link>
            <div class="min-w-0 flex-1">
              <p class="hidden text-[10px] font-bold uppercase tracking-[0.18em] text-white/75 lg:block">Cierre definitivo</p>
              <h1 class="font-display text-[17px] font-extrabold leading-tight sm:text-xl lg:text-2xl">Liquidación y cierre</h1>
              <p v-if="natillera?.nombre" class="truncate text-xs text-white/80 sm:text-sm" :title="natillera.nombre">
                {{ natillera.nombre }}
              </p>
            </div>
            <span class="flex-shrink-0 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] lg:hidden">
              Borrador
            </span>
            <!-- En escritorio las exportaciones van a la vista, sin pasar por el modal -->
            <div v-if="datosCierre.length > 0 && !calculandoCierre" class="hidden flex-shrink-0 gap-2 lg:flex">
              <button
                type="button"
                class="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/40 px-4 text-sm font-bold text-white hover:bg-white/10"
                @click="abrirExportar"
              >
                <ArrowDownTrayIcon class="h-4 w-4" />
                PDF
              </button>
              <button
                type="button"
                class="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/40 px-4 text-sm font-bold text-white hover:bg-white/10 disabled:opacity-60"
                :disabled="exportandoCierreExcel"
                @click="exportarCierreAExcel"
              >
                <ArrowDownTrayIcon class="h-4 w-4" />
                {{ exportandoCierreExcel ? 'Exportando…' : 'Excel' }}
              </button>
            </div>
          </div>

        </header>

        <div v-if="calculandoCierre" class="rounded-2xl border border-dashed border-borde bg-superficie-tarjeta/70 py-14">
          <CargaCaja texto="Calculando datos de cierre" detalle="Consultando ahorros, utilidades y descuentos" />
        </div>

        <!--
          Escritorio: resumen a la izquierda y socios a la derecha, las dos a la vista.
          Móvil: una sola columna, resumen compacto arriba y la lista de socios debajo.
        -->
        <div
          v-else-if="datosCierre.length > 0"
          class="lg:grid lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start lg:gap-6"
        >
          <!-- ===== Resumen ===== -->
          <aside class="space-y-3 lg:sticky lg:top-4 lg:space-y-4">
            <!--
              La cuenta siempre abierta y en el orden en que se hace, con el total como
              resultado: plegada o con el total por delante no se entendía de dónde salía.
              El bruto y el porcentaje quedan en el detalle de utilidades.
            -->
            <section class="rounded-2xl border border-borde/80 bg-superficie-tarjeta p-4 shadow-sm lg:p-5">
              <h2 class="font-display text-base font-extrabold text-texto-fuerte lg:text-lg">Así se calcula el total</h2>
              <dl class="mt-2">
                <div class="flex min-h-[40px] items-center justify-between gap-3 py-1">
                  <dt class="text-[15px] text-texto-medio">Ahorros</dt>
                  <dd class="font-display text-[15px] font-bold tabular-nums text-texto-fuerte">${{ formatMoney(totalAhorros) }}</dd>
                </div>
                <div v-if="utilidadesCierre && utilidadesCierre.bruto !== 0" class="flex min-h-[48px] items-center justify-between gap-3 py-1">
                  <dt class="min-w-0">
                    <span class="block text-[15px] text-texto-medio">+ Utilidades</span>
                    <span v-if="administracionCierre?.monto > 0" class="block text-xs text-texto-suave">
                      Ya sin el {{ administracionCierre.porcentaje }} % de administración
                    </span>
                  </dt>
                  <dd class="flex-shrink-0 font-display text-[15px] font-bold tabular-nums text-texto-fuerte">${{ formatMoney(utilidadesCierre.neto) }}</dd>
                </div>
                <div v-if="totalDescontado > 0" class="flex min-h-[40px] items-center justify-between gap-3 py-1 text-red-700 oscuro:text-red-300">
                  <dt class="min-w-0 text-[15px]">− Préstamos y actividades</dt>
                  <dd class="flex-shrink-0 font-display text-[15px] font-bold tabular-nums">−${{ formatMoney(totalDescontado) }}</dd>
                </div>
                <!--
                  Con entregas, el total del cierre queda como subtotal y lo grande pasa a ser
                  lo que falta: es la plata que todavía tiene que salir. Al desmarcar una
                  entrega vuelve a sumar sola, porque todo sale de entregasPorSocio.
                -->
                <template v-if="sociosEntregados.length > 0 || total4x1000 > 0">
                  <div class="mt-2 flex min-h-[40px] items-center justify-between gap-3 border-t border-borde pt-2">
                    <dt class="text-[15px] font-bold text-texto-fuerte">= Total del cierre</dt>
                    <dd class="font-display text-[15px] font-bold tabular-nums text-texto-fuerte">${{ formatMoney(totalCierreGeneral) }}</dd>
                  </div>
                  <!-- Lo que cobra el banco por transferir: la caja necesita tenerlo además del cierre -->
                  <div v-if="total4x1000 > 0" class="flex min-h-[44px] items-center justify-between gap-3 py-1">
                    <dt class="min-w-0">
                      <span class="block text-[15px] text-texto-medio">+ 4×1000</span>
                      <span class="block text-xs text-texto-suave">{{ detalle4x1000 }}</span>
                    </dt>
                    <dd class="flex-shrink-0 font-display text-[15px] font-bold tabular-nums text-texto-fuerte">+${{ formatMoney(total4x1000) }}</dd>
                  </div>
                  <div v-if="sociosEntregados.length > 0" class="flex min-h-[44px] items-center justify-between gap-3 py-1 text-marca-tinta">
                    <dt class="min-w-0">
                      <span class="block text-[15px]">− Ya entregado</span>
                      <span class="block text-xs text-texto-suave">
                        {{ sociosEntregados.length }} {{ sociosEntregados.length === 1 ? 'socio' : 'socios' }}<template v-if="gmfEntregados > 0"> · incluye ${{ formatMoney(gmfEntregados) }} de 4×1000</template>
                      </span>
                    </dt>
                    <dd class="flex-shrink-0 font-display text-[15px] font-bold tabular-nums">−${{ formatMoney(totalSalido) }}</dd>
                  </div>
                </template>
                <div class="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 border-t-2 border-texto-fuerte pt-3 lg:block">
                  <dt class="text-sm font-extrabold text-texto-fuerte">= {{ sociosEntregados.length > 0 ? 'Falta por entregar' : (total4x1000 > 0 ? 'Hay que tener para entregar' : 'Total a entregar') }}</dt>
                  <dd class="font-display text-[26px] font-black leading-tight tabular-nums text-marca-tinta lg:mt-0.5 lg:text-4xl">
                    ${{ formatMoney(faltaPorEntregar) }}
                  </dd>
                </div>
              </dl>
              <!-- Opción del cierre: si se entrega por transferencia, el banco cobra el 4×1000 -->
              <label class="mt-3 flex min-h-[48px] cursor-pointer touch-manipulation items-center gap-3 rounded-xl border border-borde px-3 py-2">
                <input
                  v-model="con4x1000"
                  type="checkbox"
                  class="h-5 w-5 flex-shrink-0 rounded border-borde-fuerte text-marca-tinta focus:ring-[#1B5E37]"
                />
                <span class="min-w-0 flex-1 text-sm font-semibold text-texto-medio">
                  Sumar el 4×1000
                  <span class="block text-xs font-normal text-texto-suave">Para entregar por transferencia</span>
                </span>
              </label>
              <button
                v-if="hayDesgloseUtilidades"
                type="button"
                class="mt-3 flex min-h-[44px] w-full touch-manipulation items-center justify-center rounded-xl bg-marca-suave px-3 text-sm font-extrabold text-marca-tinta"
                aria-haspopup="dialog"
                @click="abrirDesgloseUtilidades"
              >
                Ver detalle de utilidades
              </button>
            </section>

            <!-- Avance de la entrega: cuánto ya salió de la caja y a cuántos falta -->
            <button
              v-if="totalSociosQueReciben > 0"
              type="button"
              class="block w-full touch-manipulation rounded-2xl border border-borde/80 bg-superficie-tarjeta p-4 text-left shadow-sm hover:border-[#1B5E37]/40 oscuro:hover:border-marca-tinta/40"
              @click="irASocios(sociosPorEntregar.length > 0 ? 'por_entregar' : 'entregados')"
            >
              <span class="flex items-baseline justify-between gap-3">
                <span class="font-display text-[15px] font-extrabold text-texto-fuerte">Entregados</span>
                <span class="text-sm font-bold tabular-nums text-texto-medio">{{ sociosEntregados.length }} de {{ totalSociosQueReciben }}</span>
              </span>
              <span class="mt-2 block h-2 overflow-hidden rounded-full bg-superficie-hundida" aria-hidden="true">
                <span class="block h-full rounded-full bg-[#1B5E37] transition-[width] duration-300 oscuro:bg-marca-tinta" :style="{ width: porcentajeEntregado + '%' }" />
              </span>
              <span class="mt-2 flex items-baseline justify-between gap-3 text-xs">
                <span class="tabular-nums text-marca-tinta">${{ formatMoney(totalSalido) }} entregados</span>
                <span class="tabular-nums text-texto-suave">Faltan ${{ formatMoney(faltaPorEntregar) }}</span>
              </span>
            </button>

            <!--
              Solo móvil: con la cuenta abierta, la lista queda fuera de la pantalla y nada
              indicaba que estaba abajo. En escritorio las dos columnas ya se ven a la vez.
            -->
            <button
              type="button"
              class="flex min-h-[60px] w-full touch-manipulation items-center gap-3 rounded-2xl border border-marca-tinta-borde bg-superficie-tarjeta px-3.5 py-2.5 text-left shadow-sm active:bg-marca-suave lg:hidden"
              @click="irASocios('todos')"
            >
              <span class="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-marca-suave text-marca-tinta">
                <UsersIcon class="h-5 w-5" />
              </span>
              <span class="min-w-0 flex-1">
                <span class="block text-[15px] font-extrabold text-marca-tinta">Ver los {{ datosCierre.length }} socios</span>
                <span class="block text-xs text-texto-suave">Cuánto recibe cada uno, aquí abajo</span>
              </span>
              <ChevronDownIcon class="h-5 w-5 flex-shrink-0 text-marca-tinta" />
            </button>

            <!--
              Queda por cobrar: la deuda de quien se va debiendo más de lo que ahorró. No
              se resta del total a entregar porque no es un descuento: es plata que hay
              que ir a buscar. Lleva a la lista ya filtrada por quienes deben.
            -->
            <button
              v-if="totalPorCobrar > 0"
              type="button"
              class="flex min-h-[64px] w-full touch-manipulation items-center gap-3 rounded-2xl border border-orange-200 oscuro:border-orange-500/30 bg-orange-50 oscuro:bg-orange-500/15 px-3.5 py-3 text-left hover:bg-orange-100/70 oscuro:hover:bg-orange-500/15"
              @click="verSociosQueDeben"
            >
              <span class="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-orange-100 oscuro:bg-orange-500/15 text-orange-700 oscuro:text-orange-300">
                <ExclamationTriangleIcon class="h-5 w-5" />
              </span>
              <span class="min-w-0 flex-1">
                <span class="block text-sm font-extrabold text-orange-800 oscuro:text-orange-300">${{ formatMoney(totalPorCobrar) }} por cobrar</span>
                <span class="block text-xs text-orange-800 oscuro:text-orange-300">
                  {{ sociosQueDeben }} {{ sociosQueDeben === 1 ? 'socio se va debiendo' : 'socios se van debiendo' }}
                </span>
              </span>
              <ChevronRightIcon class="h-4 w-4 flex-shrink-0 text-orange-700 oscuro:text-orange-300" />
            </button>

            <div class="flex items-start gap-2.5 rounded-2xl bg-marca-suave px-3.5 py-3 text-[13px] leading-snug text-[#14532d] oscuro:text-marca-tinta">
              <InformationCircleIcon class="mt-px h-[18px] w-[18px] flex-shrink-0" />
              <span>Exporta los comprobantes antes de confirmar. Si hace falta, la natillera se puede reabrir desde su página.</span>
            </div>

            <!-- Escritorio: el botón vive en la columna del resumen -->
            <button type="button" class="btn-modal-primary hidden w-full lg:inline-flex" @click="confirmarCerrarNatillera">
              Confirmar cierre definitivo
            </button>

          </aside>

          <!-- ===== Socios ===== -->
          <section class="mt-5 lg:mt-0" aria-labelledby="titulo-socios-cierre">
            <!-- Título fuera de la tarjeta en móvil: que la lista se vea como sección propia -->
            <h2 class="mb-2 flex items-baseline gap-2 px-1 font-display text-lg font-extrabold text-texto-fuerte lg:hidden">
              Socios
              <span class="text-sm font-bold text-texto-suave tabular-nums">{{ datosCierre.length }}</span>
            </h2>
            <div id="titulo-socios-cierre" class="scroll-mt-3 overflow-hidden rounded-2xl border border-borde/80 bg-superficie-tarjeta shadow-sm">
              <div class="space-y-3 border-b border-borde-suave p-3 sm:p-4 lg:flex lg:flex-wrap lg:items-center lg:gap-x-4 lg:gap-y-3 lg:space-y-0">
                <h2 class="hidden flex-1 font-display text-lg font-extrabold text-texto-fuerte lg:block">
                  Socios · {{ datosCierre.length }}
                </h2>
                <!-- Lupa por flex, no por `absolute`: en iOS el search cambia de alto al enfocar -->
                <div class="flex min-h-[48px] items-center rounded-xl border border-borde bg-superficie-tarjeta focus-within:border-[#1B5E37] oscuro:focus-within:border-marca-tinta focus-within:ring-2 focus-within:ring-[#1B5E37]/15 lg:w-72">
                  <span class="flex-shrink-0 pl-3 text-texto-tenue"><MagnifyingGlassIcon class="h-[18px] w-[18px]" /></span>
                  <input
                    v-model.trim="busquedaCierre"
                    type="search"
                    placeholder="Buscar socio"
                    aria-label="Buscar socio"
                    autocomplete="off"
                    class="min-w-0 flex-1 border-none bg-transparent px-2 py-2.5 text-base text-texto-fuerte placeholder-texto-tenue outline-none focus:ring-0 lg:text-sm"
                  />
                </div>
                <div class="flex flex-wrap gap-1.5 lg:basis-full" role="group" aria-label="Filtrar socios">
                  <button
                    v-for="filtro in filtrosSocios"
                    :key="filtro.valor"
                    type="button"
                    :aria-pressed="filtroSocios === filtro.valor"
                    :class="[
                      'min-h-[44px] touch-manipulation whitespace-nowrap rounded-full px-3.5 lg:min-h-[36px] text-[13px] font-bold transition-colors',
                      filtroSocios === filtro.valor ? 'bg-[#1B5E37] text-white' : 'border border-borde bg-superficie-tarjeta text-texto-medio hover:border-[#1B5E37]/40 oscuro:hover:border-marca-tinta/40'
                    ]"
                    @click="filtroSocios = filtro.valor"
                  >
                    {{ filtro.etiqueta }}
                  </button>
                </div>
              </div>

              <!-- Escritorio: tabla -->
              <!--
                Anchos fijos (table-fixed): la tabla nunca pasa del ancho de la tarjeta. El
                nombre se recorta con «…» y el sello baja a su propia línea dentro de la celda.
              -->
              <div class="hidden lg:block">
              <table class="w-full table-fixed border-collapse text-sm">
                <thead>
                  <tr class="bg-superficie-suave text-[11px] font-bold uppercase tracking-wider text-texto-suave">
                    <th class="w-11 px-2 py-2.5 text-center">
                      <input
                        v-model="todosSeleccionadosPdf"
                        type="checkbox"
                        class="h-4 w-4 cursor-pointer rounded border-borde-fuerte text-marca-tinta focus:ring-[#1B5E37]"
                        aria-label="Incluir en el PDF a todos los socios visibles"
                      />
                    </th>
                    <th class="px-3 py-2.5 text-left">Socio</th>
                    <th class="w-[16%] px-2 py-2.5 text-right">Ahorro</th>
                    <th class="w-[16%] px-2 py-2.5 text-right">+ Utilidades</th>
                    <th class="w-[15%] px-2 py-2.5 text-right">− Descuentos</th>
                    <th class="w-[19%] px-3 py-2.5 text-right">= A entregar</th>
                    <th class="hidden w-12 px-2 py-2.5 xl:table-cell"><span class="sr-only">Detalle</span></th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="dato in datosCierreFiltrados"
                    :key="idSocioCierre(dato)"
                    class="cursor-pointer border-t border-borde-suave hover:bg-[#f6fbf7] oscuro:hover:bg-superficie-suave"
                    @click="abrirSocio(dato)"
                  >
                    <td class="px-2 py-2 text-center" @click.stop>
                      <input
                        v-model="sociosSeleccionadosPdf"
                        type="checkbox"
                        :value="idSocioCierre(dato)"
                        class="h-4 w-4 cursor-pointer rounded border-borde-fuerte text-marca-tinta focus:ring-[#1B5E37]"
                        :aria-label="`Incluir a ${dato.socio?.nombre || 'este socio'} en el PDF`"
                      />
                    </td>
                    <td class="px-3 py-2">
                      <div class="flex min-w-0 items-center gap-2.5">
                        <span
                          :class="[
                            'flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-xs font-extrabold',
                            dato.totalFinal < 0 ? 'bg-orange-100 oscuro:bg-orange-500/15 text-orange-700 oscuro:text-orange-300' : 'bg-marca-suave text-marca-tinta'
                          ]"
                        >{{ inicialesSocio(dato) }}</span>
                        <span class="min-w-0">
                          <span class="block truncate font-bold text-texto-fuerte" :title="dato.socio?.nombre">{{ dato.socio?.nombre || 'Socio' }}</span>
                          <span v-if="dato.socio?.telefono" class="block truncate text-xs text-texto-suave">{{ dato.socio.telefono }}</span>
                        </span>
                      </div>
                    </td>
                    <td class="px-2 py-2 text-right tabular-nums text-texto-secundario">${{ formatMoney(dato.ahorro) }}</td>
                    <td class="px-2 py-2 text-right tabular-nums text-texto-secundario">${{ formatMoney(dato.utilidades) }}</td>
                    <td class="px-2 py-2 text-right tabular-nums" :class="dato.descuentos > 0 ? 'text-red-700 oscuro:text-red-300' : 'text-texto-tenue'">
                      {{ dato.descuentos > 0 ? `−$${formatMoney(dato.descuentos)}` : '—' }}
                    </td>
                    <td class="px-3 py-2 text-right">
                      <span class="block font-display font-extrabold tabular-nums" :class="[dato.totalFinal < 0 ? 'text-orange-700 oscuro:text-orange-300' : 'text-marca-tinta', entregaDe(dato) ? 'valor-entregado' : '']">
                        ${{ formatMoney(Math.abs(dato.totalFinal)) }}
                      </span>
                      <span v-if="dato.totalFinal < 0" class="block text-[11px] font-bold text-orange-700 oscuro:text-orange-300">Debe</span>
                      <div v-if="entregaDe(dato) || recibeAlgo(dato)" class="mt-1.5 flex flex-col items-end">
                        <EntregaCierreSello
                          :entrega="entregaDe(dato)"
                          :puede-entregar="recibeAlgo(dato)"
                          :nombre="dato.socio?.nombre || 'socio'"
                          compacto
                          @abrir="abrirEntrega(dato)"
                        />
                        <span v-if="diferenciaEntrega(dato)" class="mt-0.5 text-right text-[11px] leading-tight font-bold text-orange-700 oscuro:text-orange-300">
                          Se entregaron ${{ formatMoney(entregaDe(dato).valor) }}
                        </span>
                      </div>
                    </td>
                    <td class="hidden px-2 py-2 xl:table-cell">
                      <button
                        type="button"
                        class="flex h-11 w-11 items-center justify-center rounded-full text-texto-tenue hover:bg-superficie-hundida hover:text-texto-medio"
                        :aria-label="`Ver detalle de ${dato.socio?.nombre || 'socio'}`"
                        @click.stop="abrirSocio(dato)"
                      >
                        <ChevronRightIcon class="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                </tbody>
                <!-- De los socios que se ven: sigue al filtro y a la búsqueda (totalesFiltrados) -->
                <tfoot v-if="totalesFiltrados.socios > 0">
                  <!-- Totales un punto más chicos hasta xl: con anchos fijos, las cifras grandes no caben a 1024 px -->
                  <tr class="border-t-2 border-texto-fuerte text-[13px] font-extrabold text-texto-fuerte xl:text-sm">
                    <td colspan="2" class="px-3 py-3">{{ etiquetaTotalesFiltrados }}</td>
                    <td class="px-2 py-3 text-right tabular-nums">${{ formatMoney(totalesFiltrados.ahorro) }}</td>
                    <td class="px-2 py-3 text-right tabular-nums">${{ formatMoney(totalesFiltrados.utilidades) }}</td>
                    <td class="px-2 py-3 text-right tabular-nums" :class="totalesFiltrados.descontado > 0 ? 'text-red-700 oscuro:text-red-300' : 'text-texto-tenue'">
                      {{ totalesFiltrados.descontado > 0 ? `−$${formatMoney(totalesFiltrados.descontado)}` : '—' }}
                      <!-- Lo que no alcanzó a cruzarse no resta del total: se cobra aparte -->
                      <span v-if="totalesFiltrados.porCobrar > 0" class="block text-[11px] font-bold text-orange-700 oscuro:text-orange-300">
                        ${{ formatMoney(totalesFiltrados.porCobrar) }} por cobrar
                      </span>
                    </td>
                    <td class="px-3 py-3 text-right font-display text-base font-black tabular-nums" :class="totalesFiltrados.entregados > 0 ? 'text-texto-fuerte' : 'text-marca-tinta'">
                      ${{ formatMoney(totalesFiltrados.aEntregar) }}
                      <span v-if="totalesFiltrados.reciben > 0" class="block font-sans text-[11px] font-bold text-texto-medio">{{ totalesFiltrados.entregados }} de {{ totalesFiltrados.reciben }} entregados</span>
                    </td>
                    <td class="hidden xl:table-cell"></td>
                  </tr>
                  <tr v-if="totalesFiltrados.entregados > 0" class="text-[13px] font-bold text-marca-tinta xl:text-sm">
                    <td colspan="5" class="px-3 py-1.5">
                      − Ya entregado
                      <span v-if="totalesFiltrados.gmfEntregado > 0" class="font-normal text-texto-suave">· incluye ${{ formatMoney(totalesFiltrados.gmfEntregado) }} de 4×1000</span>
                    </td>
                    <td class="px-3 py-1.5 text-right tabular-nums">−${{ formatMoney(totalesFiltrados.entregado) }}</td>
                    <td class="hidden xl:table-cell"></td>
                  </tr>
                  <tr v-if="totalesFiltrados.entregados > 0 || totalesFiltrados.gmfPendiente > 0" class="border-t border-borde text-[13px] font-extrabold text-texto-fuerte xl:text-sm">
                    <td colspan="5" class="px-3 py-3">
                      = Falta por entregar
                      <span v-if="totalesFiltrados.gmfPendiente > 0" class="block text-[11px] font-bold text-texto-suave">Incluye ${{ formatMoney(totalesFiltrados.gmfPendiente) }} de 4×1000</span>
                    </td>
                    <td class="px-3 py-3 text-right font-display text-base font-black tabular-nums text-marca-tinta">${{ formatMoney(totalesFiltrados.falta) }}</td>
                    <td class="hidden xl:table-cell"></td>
                  </tr>
                </tfoot>
              </table>
              </div>

              <!-- Móvil: lista de filas tocables; el detalle y las acciones van en el modal -->
              <ul class="divide-y divide-borde-suave lg:hidden">
                <li v-for="dato in datosCierreFiltrados" :key="'m-' + idSocioCierre(dato)">
                  <button
                    type="button"
                    class="flex min-h-[64px] w-full touch-manipulation items-center gap-3 px-3.5 py-2.5 text-left active:bg-[#f6fbf7] oscuro:active:bg-superficie-suave"
                    @click="abrirSocio(dato)"
                  >
                    <span
                      :class="[
                        'flex h-[38px] w-[38px] flex-shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold',
                        dato.totalFinal < 0 ? 'bg-orange-100 oscuro:bg-orange-500/15 text-orange-700 oscuro:text-orange-300' : 'bg-marca-suave text-marca-tinta'
                      ]"
                    >{{ inicialesSocio(dato) }}</span>
                    <span class="min-w-0 flex-1">
                      <span class="block truncate text-[15px] font-bold text-texto-fuerte">{{ dato.socio?.nombre || 'Socio' }}</span>
                      <!--
                        Utilidades a la vista, sin abrir el socio. Cada cifra en su propia
                        línea: juntas en una sola, el recorte con «…» se comía la de utilidades.
                      -->
                      <span class="block whitespace-nowrap text-xs tabular-nums text-texto-suave">Ahorro ${{ formatMoney(dato.ahorro) }}</span>
                      <span class="block whitespace-nowrap text-xs font-bold tabular-nums text-marca-tinta">+ Utilidades ${{ formatMoney(dato.utilidades) }}</span>
                      <span v-if="dato.descuentos > 0" class="block whitespace-nowrap text-xs font-bold tabular-nums text-red-700 oscuro:text-red-300">− Descuentos ${{ formatMoney(dato.descuentos) }}</span>
                    </span>
                    <span class="flex flex-shrink-0 flex-col items-end">
                      <span class="font-display text-[15px] font-extrabold tabular-nums" :class="[dato.totalFinal < 0 ? 'text-orange-700 oscuro:text-orange-300' : 'text-marca-tinta', entregaDe(dato) ? 'valor-entregado' : '']">
                        ${{ formatMoney(Math.abs(dato.totalFinal)) }}
                      </span>
                      <span class="text-[11px] font-bold" :class="dato.totalFinal < 0 ? 'text-orange-700 oscuro:text-orange-300' : 'text-marca-tinta'">
                        {{ dato.totalFinal < 0 ? 'Debe' : (entregaDe(dato) ? 'Recibió' : 'Recibe') }}
                      </span>
                    </span>
                    <ChevronRightIcon class="h-4 w-4 flex-shrink-0 text-gray-300 oscuro:text-texto-tenue" />
                  </button>
                  <!-- Fuera del botón del socio: un botón dentro de otro no es válido y en iOS se come el toque -->
                  <div v-if="entregaDe(dato) || recibeAlgo(dato)" class="flex items-center justify-end gap-3 pb-3 pl-[3.875rem] pr-3.5">
                    <span v-if="diferenciaEntrega(dato)" class="min-w-0 text-[11px] font-bold leading-tight text-orange-700 oscuro:text-orange-300">
                      Se entregaron ${{ formatMoney(entregaDe(dato).valor) }}; ahora da ${{ formatMoney(dato.totalFinal) }}
                    </span>
                    <EntregaCierreSello
                      :entrega="entregaDe(dato)"
                      :puede-entregar="recibeAlgo(dato)"
                      :nombre="dato.socio?.nombre || 'socio'"
                      @abrir="abrirEntrega(dato)"
                    />
                  </div>
                </li>
              </ul>

              <!-- Móvil: los mismos totales del pie de la tabla, de los socios que se ven -->
              <dl v-if="totalesFiltrados.socios > 0" class="border-t-2 border-texto-fuerte px-3.5 py-3 text-sm lg:hidden">
                <div class="flex items-baseline justify-between gap-3">
                  <dt class="min-w-0 font-extrabold text-texto-fuerte">
                    {{ etiquetaTotalesFiltrados }}
                    <span v-if="totalesFiltrados.reciben > 0" class="block text-[11px] font-bold text-texto-medio">{{ totalesFiltrados.entregados }} de {{ totalesFiltrados.reciben }} entregados</span>
                  </dt>
                  <dd class="flex-shrink-0 font-display text-[15px] font-black tabular-nums" :class="totalesFiltrados.entregados > 0 ? 'text-texto-fuerte' : 'text-marca-tinta'">${{ formatMoney(totalesFiltrados.aEntregar) }}</dd>
                </div>
                <div v-if="totalesFiltrados.porCobrar > 0" class="mt-1 flex items-baseline justify-between gap-3 text-[13px] font-bold text-orange-700 oscuro:text-orange-300">
                  <dt>Por cobrar aparte</dt>
                  <dd class="tabular-nums">${{ formatMoney(totalesFiltrados.porCobrar) }}</dd>
                </div>
                <div v-if="totalesFiltrados.entregados > 0" class="mt-1 flex items-baseline justify-between gap-3 font-bold text-marca-tinta">
                  <dt class="min-w-0">
                    − Ya entregado
                    <span v-if="totalesFiltrados.gmfEntregado > 0" class="block text-[11px] font-normal text-texto-suave">Incluye ${{ formatMoney(totalesFiltrados.gmfEntregado) }} de 4×1000</span>
                  </dt>
                  <dd class="flex-shrink-0 tabular-nums">−${{ formatMoney(totalesFiltrados.entregado) }}</dd>
                </div>
                <div v-if="totalesFiltrados.entregados > 0 || totalesFiltrados.gmfPendiente > 0" class="mt-2 flex items-baseline justify-between gap-3 border-t border-borde pt-2">
                  <dt class="min-w-0 font-extrabold text-texto-fuerte">
                    = Falta por entregar
                    <span v-if="totalesFiltrados.gmfPendiente > 0" class="block text-[11px] font-bold text-texto-suave">Incluye ${{ formatMoney(totalesFiltrados.gmfPendiente) }} de 4×1000</span>
                  </dt>
                  <dd class="flex-shrink-0 font-display text-lg font-black tabular-nums text-marca-tinta">${{ formatMoney(totalesFiltrados.falta) }}</dd>
                </div>
              </dl>

              <p v-if="datosCierreFiltrados.length === 0" class="px-4 py-8 text-center text-sm text-texto-suave">
                No hay socios que coincidan.
              </p>
            </div>
          </section>

          <!--
            Barra de acciones en móvil: `sticky`, acompaña todo el scroll y queda anclada
            justo encima de la barra inferior de la app, cuyo alto se mide en vivo
            (`useHuecoBarraInferior`, relativo al <main>: por eso es sticky y no fixed).
          -->
          <div
            class="cierre-barra-acciones sticky z-20 mt-4 rounded-2xl border border-borde bg-superficie-tarjeta p-3 shadow-[0_8px_24px_-8px_rgba(15,83,45,0.35)] lg:hidden"
          >
            <div class="flex gap-2.5">
              <button type="button" class="btn-modal-secondary flex-1" @click="abrirExportar">
                <ArrowDownTrayIcon class="h-[18px] w-[18px]" />
                Exportar
              </button>
              <button type="button" class="btn-modal-primary flex-[1.4]" @click="confirmarCerrarNatillera">
                Confirmar cierre
              </button>
            </div>
          </div>
        </div>

        <div
          v-else
          class="rounded-2xl border border-dashed border-borde bg-superficie-tarjeta/70 px-4 py-20 text-center"
        >
          <p class="font-medium text-texto-secundario">No hay datos para mostrar en este cierre.</p>
        </div>
      </div>
    </div>

    <Transition
      enter-active-class="transition duration-300 ease-out"
      enter-from-class="opacity-0 translate-y-2"
      enter-to-class="opacity-100 translate-y-0"
      leave-active-class="transition duration-200 ease-in"
      leave-from-class="opacity-100 translate-y-0"
      leave-to-class="opacity-0 translate-y-2"
    >
      <!-- En móvil sube por encima de la barra de acciones y de la barra inferior de la app -->
      <button
        v-if="mostrarBotonArriba"
        type="button"
        class="cierre-boton-arriba fixed right-4 z-40 flex h-12 w-12 touch-manipulation items-center justify-center rounded-full bg-[#1B5E37] text-white shadow-lg shadow-[#1B5E37]/30 transition hover:bg-[#154a2d] sm:right-6 lg:h-14 lg:w-14"
        title="Volver arriba"
        aria-label="Volver arriba"
        @click="scrollToTop"
      >
        <ArrowUpIcon class="h-5 w-5 lg:h-6 lg:w-6" />
      </button>
    </Transition>

    <DesgloseUtilidadesModal
      :show="modalDesgloseUtilidades"
      :bruto="utilidadesCierre?.bruto || 0"
      :neto="utilidadesCierre?.neto || 0"
      :conceptos="conceptosUtilidadesCierre"
      :administracion="administracionCierre"
      @close="modalDesgloseUtilidades = false"
    />

    <SocioCierreModal
      :show="!!socioAbierto"
      :dato="socioAbierto"
      :periodicidad="natillera?.periodicidad || 'mensual'"
      :en-pdf="socioAbierto ? sociosSeleccionadosPdf.includes(idSocioCierre(socioAbierto)) : false"
      :tipos-utilidad="TIPOS_UTILIDAD_CIERRE"
      :etiquetas-utilidad="LABELS_UTILIDAD_CIERRE"
      @close="socioAbierto = null"
      @alternar-pdf="alternarSocioEnPdf(socioAbierto)"
      @descargar="comprobanteAbierto = socioAbierto"
      @whatsapp="comprobanteAbierto = socioAbierto"
    />

    <EntregaCierreModal
      :show="!!entregaAbierta"
      :nombre="entregaAbierta?.socio?.nombre || 'Socio'"
      :valor="Math.round(parseFloat(entregaAbierta?.totalFinal) || 0)"
      :entrega="entregaAbierta ? entregaDe(entregaAbierta) : null"
      :guardando="guardandoEntrega"
      :con4x1000="con4x1000"
      @close="entregaAbierta = null"
      @entregar="registrarEntrega"
      @anular="anularEntrega"
    />

    <ComprobanteCierrePreviewModal
      :show="!!comprobanteAbierto"
      :dato="comprobanteAbierto"
      :periodicidad="natillera?.periodicidad || 'mensual'"
      :tipos-utilidad="TIPOS_UTILIDAD_CIERRE"
      :etiquetas-utilidad="LABELS_UTILIDAD_CIERRE"
      :texto="comprobanteAbierto ? textoComprobanteSocio(comprobanteAbierto) : ''"
      @close="comprobanteAbierto = null"
      @sin-compartir="notificationStore.informacion('La imagen se descargó: adjúntala en el chat de WhatsApp que se abrió.', 'Comprobante listo')"
    />

    <ExportarCierreModal
      :show="modalExportar"
      :socios="sociosParaPdf"
      :seleccion="sociosSeleccionadosPdf"
      :exportando-excel="exportandoCierreExcel"
      @close="modalExportar = false"
      @seleccionar-todos="seleccionarTodosPdf"
      @alternar="alternarIdEnPdf"
      @pdf="exportarComprobanteCierrePdf"
      @excel="exportarCierreAExcel"
    />
  </div>
</template>

<script setup>
import { cargarXlsx, guardarLibroXlsx, precargarXlsxEnIos, xlsxListo } from '../../utils/exportarXlsx'
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
// xlsx-js-style (~600 KB) se carga de forma diferida solo al exportar: evita inflar
// el chunk de la vista y rompe el ciclo de chunks xlsx<->vendor (error TDZ en runtime).
let XLSX = null
// Devuelve null (sin nada que esperar) si ya está precargado: en iOS compartir el
// archivo necesita que no haya ningún `await` entre el toque y `navigator.share`.
function ensureXLSX() {
  XLSX = xlsxListo()
  if (XLSX) return null
  return cargarXlsx().then(m => { XLSX = m })
}
onMounted(precargarXlsxEnIos)
import {
  ArrowDownTrayIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
  MagnifyingGlassIcon,
  UsersIcon
} from '@heroicons/vue/24/outline'
import { useNatillerasStore } from '../../stores/natilleras'
import { useColaboradoresStore } from '../../stores/colaboradores'
import { useNotificationStore } from '../../stores/notifications'
import { supabase } from '../../lib/supabase'
import CargaCaja from '../../components/carga/CargaCaja.vue'
import DesgloseUtilidadesModal from '../../components/DesgloseUtilidadesModal.vue'
import SocioCierreModal from '../../components/cierre/SocioCierreModal.vue'
import ExportarCierreModal from '../../components/cierre/ExportarCierreModal.vue'
import ComprobanteCierrePreviewModal from '../../components/cierre/ComprobanteCierrePreviewModal.vue'
import EntregaCierreModal from '../../components/cierre/EntregaCierreModal.vue'
import EntregaCierreSello from '../../components/cierre/EntregaCierreSello.vue'
import { calcular4x1000 } from '../../composables/usePagoCuotaCompleto'
import { useAuditoria, registrarAuditoriaEnSegundoPlano } from '../../composables/useAuditoria'
import { useHuecoBarraInferior } from '../../composables/useHuecoBarraInferior'
import { guardarFotoGanancias } from '../../composables/usePortalGanancias'
import { calcularCierreNatillera, getModoDistribucion, TIPOS_UTILIDAD as TIPOS_UTILIDAD_CIERRE } from '../../composables/useCierreNatillera'

const props = defineProps({
  id: { type: String, required: true }
})

const route = useRoute()
const router = useRouter()
const natillerasStore = useNatillerasStore()
const colaboradoresStore = useColaboradoresStore()
const notificationStore = useNotificationStore()

const natilleraId = computed(() => props.id || route.params.id)
const { hueco: huecoBarraApp } = useHuecoBarraInferior()
const natillera = computed(() => natillerasStore.natilleraActual)

const usuarioAutenticado = ref(null)
const misPermisos = ref(null)
const inicializando = ref(true)
const accesoDenegado = ref(false)

const esSuperUsuario = computed(() => {
  if (!usuarioAutenticado.value) return false
  const email = (usuarioAutenticado.value.email || '').toLowerCase().trim()
  return email === 'raigo.16@gmail.com'
})

const esAdmin = computed(() => {
  if (!usuarioAutenticado.value || !natillera.value) return false
  return natillera.value.admin_id === usuarioAutenticado.value.id || esSuperUsuario.value
})

const puedeCerrarNatillera = computed(() => {
  if (esAdmin.value) return true
  if (!misPermisos.value) return false
  return misPermisos.value.permisos?.cerrar_natillera === true
})

const datosCierre = ref([])
const busquedaCierre = ref('')

const filtroSocios = ref('todos')
const socioAbierto = ref(null)
const modalExportar = ref(false)
const sociosSeleccionadosPdf = ref([])
/** Socio cuyo comprobante se está viendo antes de enviarlo o descargarlo. */
const comprobanteAbierto = ref(null)

const todosSeleccionadosPdf = computed({
  get() {
    return datosCierreFiltrados.value.length > 0 &&
      datosCierreFiltrados.value.every(d => sociosSeleccionadosPdf.value.includes(d.socioNatillera?.id || d.socio?.id))
  },
  set(val) {
    if (val) {
      const nuevos = datosCierreFiltrados.value.map(d => d.socioNatillera?.id || d.socio?.id)
      sociosSeleccionadosPdf.value = [...new Set([...sociosSeleccionadosPdf.value, ...nuevos])]
    } else {
      const visibles = datosCierreFiltrados.value.map(d => d.socioNatillera?.id || d.socio?.id)
      sociosSeleccionadosPdf.value = sociosSeleccionadosPdf.value.filter(id => !visibles.includes(id))
    }
  }
})

/*
 * Entrega del cierre a cada socio (tabla entregas_cierre, migración 075). Cada entrega es
 * un egreso de caja; se puede desmarcar, y eso borra el egreso. Se marca de a uno porque
 * en la práctica la plata se entrega a lo largo de varios días.
 */
const entregasPorSocio = ref({})
const entregaAbierta = ref(null)
const guardandoEntrega = ref(false)
const auditoria = useAuditoria()

async function cargarEntregas() {
  const { data, error } = await supabase
    .from('entregas_cierre')
    .select('id, socio_natillera_id, movimiento_id, valor, valor_4x1000, forma_pago, fecha')
    .eq('natillera_id', natilleraId.value)
  if (error) {
    console.warn('No se pudieron cargar las entregas del cierre:', error)
    return
  }
  entregasPorSocio.value = Object.fromEntries((data || []).map(e => [e.socio_natillera_id, e]))
}

const entregaDe = dato => entregasPorSocio.value[dato?.socioNatillera?.id] || null
// Solo se entrega a quien recibe algo: quien debe o queda en cero no tiene nada que llevarse
const recibeAlgo = dato => (parseFloat(dato?.totalFinal) || 0) > 0

const sociosPorEntregar = computed(() => datosCierre.value.filter(d => recibeAlgo(d) && !entregaDe(d)))
const sociosEntregados = computed(() => datosCierre.value.filter(d => entregaDe(d)))
const totalEntregado = computed(() => sociosEntregados.value.reduce((s, d) => s + (parseFloat(entregaDe(d).valor) || 0), 0))
/*
 * 4×1000 de la entrega. Lo ya entregado cuenta lo que de verdad se pagó (en efectivo, nada);
 * lo pendiente se estima como si fuera por transferencia, solo si la opción está marcada.
 * La opción es de esta pantalla y se recuerda en el navegador: lo que cuenta para la caja
 * es lo que se guardó en cada entrega.
 */
const clave4x1000 = () => `cierre-4x1000:${natilleraId.value}`
const con4x1000 = ref(false)
try { con4x1000.value = localStorage.getItem(clave4x1000()) === '1' } catch { /* sin storage: arranca apagada */ }
watch(con4x1000, v => {
  try { localStorage.setItem(clave4x1000(), v ? '1' : '0') } catch { /* sin storage */ }
})

const gmfEntregados = computed(() => sociosEntregados.value.reduce((s, d) => s + (parseFloat(entregaDe(d).valor_4x1000) || 0), 0))
const gmfPendientes = computed(() => (con4x1000.value
  ? sociosPorEntregar.value.reduce((s, d) => s + calcular4x1000(parseFloat(d.totalFinal) || 0), 0)
  : 0))
const total4x1000 = computed(() => gmfEntregados.value + gmfPendientes.value)
const detalle4x1000 = computed(() => {
  const partes = []
  if (gmfEntregados.value > 0) partes.push(`$${formatMoney(gmfEntregados.value)} ya pagado`)
  if (gmfPendientes.value > 0) partes.push(`$${formatMoney(gmfPendientes.value)} de ${sociosPorEntregar.value.length} por entregar`)
  return partes.join(' · ')
})
// Lo que salió de la caja: lo de los socios más el 4×1000 de sus transferencias
const totalSalido = computed(() => totalEntregado.value + gmfEntregados.value)
// Lo que todavía tiene que salir. Sin entregas ni 4×1000 es el total del cierre.
const faltaPorEntregar = computed(() => Math.max(0, totalCierreGeneral.value + total4x1000.value - totalSalido.value))
const totalSociosQueReciben = computed(() => datosCierre.value.filter(d => recibeAlgo(d) || entregaDe(d)).length)
const porcentajeEntregado = computed(() => {
  const necesario = totalSalido.value + faltaPorEntregar.value
  if (!necesario) return 0
  return Math.min(100, Math.round((totalSalido.value / necesario) * 100))
})

/*
 * Si el cierre se recalculó después de entregar (entró un pago, se corrigió algo), lo
 * entregado ya no coincide con lo que da hoy. No se toca solo: se avisa, y quien
 * administra decide si desmarca y vuelve a entregar.
 */
const diferenciaEntrega = dato => {
  const e = entregaDe(dato)
  if (!e) return 0
  return Math.round((parseFloat(dato.totalFinal) || 0) - (parseFloat(e.valor) || 0))
}

function abrirEntrega(dato) {
  if (!entregaDe(dato) && !recibeAlgo(dato)) return
  entregaAbierta.value = dato
}

async function registrarEntrega({ formaPago, fecha, valor4x1000 = 0 }) {
  const dato = entregaAbierta.value
  if (!dato || guardandoEntrega.value) return
  guardandoEntrega.value = true
  try {
    const valor = Math.round(parseFloat(dato.totalFinal) || 0)
    const { data, error } = await supabase.rpc('registrar_entrega_cierre', {
      p_socio_natillera_id: dato.socioNatillera.id,
      p_valor: valor,
      p_forma_pago: formaPago,
      p_fecha: fecha,
      p_valor_4x1000: valor4x1000
    })
    if (error) throw error
    entregasPorSocio.value = { ...entregasPorSocio.value, [data.socio_natillera_id]: data }
    registrarAuditoriaEnSegundoPlano(auditoria.registrarCreacion(
      'movimientos_fondo',
      data.movimiento_id,
      `Entrega de cierre a ${dato.socio?.nombre || 'socio'}: $${formatMoney(valor)} en ${formaPago}${valor4x1000 > 0 ? ` + $${formatMoney(valor4x1000)} de 4×1000` : ''}`,
      data,
      natilleraId.value
    ))
    notificationStore.exito(`$${formatMoney(valor)} a ${dato.socio?.nombre || 'el socio'}`, 'Entrega registrada')
    entregaAbierta.value = null
    // Se relee de la base sin esperar: si otra persona marcó entregas mientras tanto, o
    // algo quedó distinto de lo devuelto, los totales se igualan sin recargar la página.
    cargarEntregas()
  } catch (e) {
    console.error('Error registrando la entrega del cierre:', e)
    notificationStore.critica(e.message || 'Error desconocido', 'No se pudo registrar la entrega')
  } finally {
    guardandoEntrega.value = false
  }
}

async function anularEntrega() {
  const dato = entregaAbierta.value
  const entrega = entregaDe(dato)
  if (!entrega || guardandoEntrega.value) return
  guardandoEntrega.value = true
  try {
    const { error } = await supabase.rpc('anular_entrega_cierre', { p_entrega_id: entrega.id })
    if (error) throw error
    const resto = { ...entregasPorSocio.value }
    delete resto[entrega.socio_natillera_id]
    entregasPorSocio.value = resto
    registrarAuditoriaEnSegundoPlano(auditoria.registrarEliminacion(
      'movimientos_fondo',
      entrega.movimiento_id,
      `Se desmarcó la entrega de cierre de ${dato.socio?.nombre || 'socio'} ($${formatMoney(entrega.valor)})`,
      entrega,
      natilleraId.value
    ))
    notificationStore.exito(`${dato.socio?.nombre || 'El socio'} vuelve a quedar por entregar`, 'Entrega desmarcada')
    entregaAbierta.value = null
    cargarEntregas()
  } catch (e) {
    console.error('Error desmarcando la entrega del cierre:', e)
    notificationStore.critica(e.message || 'Error desconocido', 'No se pudo desmarcar')
  } finally {
    guardandoEntrega.value = false
  }
}

const datosCierreFiltrados = computed(() => {
  let list = [...datosCierre.value]
  list.sort((a, b) => {
    const nombreA = (a.socio?.nombre || '').toLowerCase()
    const nombreB = (b.socio?.nombre || '').toLowerCase()
    return nombreA.localeCompare(nombreB)
  })
  const q = busquedaCierre.value.trim().toLowerCase()
  if (q) {
    list = list.filter(d => (d.socio?.nombre || '').toLowerCase().includes(q) || (d.socio?.telefono || '').includes(q))
  }
  if (filtroSocios.value === 'deben') list = list.filter(d => (parseFloat(d.totalFinal) || 0) < 0)
  if (filtroSocios.value === 'prestamo') list = list.filter(d => (parseFloat(d.descuentos) || 0) > 0)
  if (filtroSocios.value === 'por_entregar') list = list.filter(d => recibeAlgo(d) && !entregaDe(d))
  if (filtroSocios.value === 'entregados') list = list.filter(d => entregaDe(d))
  return list
})

/*
 * Totales del pie de la lista: de los socios que se ven (filtro y búsqueda), no de todos;
 * el resumen de la izquierda ya da la cuenta completa.
 *
 * Lo entregado y lo que falta van en filas propias: el «a entregar» de la columna es fijo
 * (lo que da el cierre), y si «falta» quedaba en letra chica debajo parecía que el total
 * no bajaba al marcar una entrega. Se cuentan igual que en el resumen —lo entregado con
 * su 4×1000 y lo pendiente con el 4×1000 estimado si la opción está marcada—, así que con
 * «Todos» y sin búsqueda dan las mismas cifras.
 */
const totalesFiltrados = computed(() => {
  const lista = datosCierreFiltrados.value
  const valor = d => parseFloat(d.totalFinal) || 0
  const sumar = (filas, f) => filas.reduce((s, d) => s + (parseFloat(f(d)) || 0), 0)
  const ahorro = sumar(lista, d => d.ahorro)
  const utilidades = sumar(lista, d => d.utilidades)
  const aEntregar = sumar(lista, d => Math.max(0, valor(d)))
  const porCobrar = sumar(lista, d => Math.max(0, -valor(d)))
  // Por diferencia, como totalDescontado: a quien debe solo se le descuenta hasta cero
  const diferencia = ahorro + utilidades - aEntregar
  const entregados = lista.filter(d => entregaDe(d))
  const pendientes = lista.filter(d => recibeAlgo(d) && !entregaDe(d))
  const gmfPendiente = con4x1000.value ? sumar(pendientes, d => calcular4x1000(valor(d))) : 0
  return {
    socios: lista.length,
    ahorro,
    utilidades,
    descontado: diferencia >= 1 ? diferencia : 0,
    porCobrar,
    aEntregar,
    entregados: entregados.length,
    reciben: lista.filter(d => recibeAlgo(d) || entregaDe(d)).length,
    entregado: sumar(entregados, d => (parseFloat(entregaDe(d).valor) || 0) + (parseFloat(entregaDe(d).valor_4x1000) || 0)),
    gmfEntregado: sumar(entregados, d => entregaDe(d).valor_4x1000),
    gmfPendiente,
    falta: sumar(pendientes, valor) + gmfPendiente
  }
})

const etiquetaTotalesFiltrados = computed(() => {
  const n = totalesFiltrados.value.socios
  const socios = `${n} ${n === 1 ? 'socio' : 'socios'}`
  const filtro = filtrosSocios.value.find(f => f.valor === filtroSocios.value)
  const hayBusqueda = !!busquedaCierre.value.trim()
  if (filtroSocios.value === 'todos' && !hayBusqueda) return `Total de los ${socios}`
  const partes = []
  if (filtroSocios.value !== 'todos' && filtro) partes.push(filtro.etiqueta.replace(/\s*·\s*\d+$/, ''))
  if (hayBusqueda) partes.push(`«${busquedaCierre.value.trim()}»`)
  return `Total de ${socios} · ${partes.join(' · ')}`
})

const totalCierreGeneral = computed(() => {
  return datosCierre.value.reduce((sum, socio) => {
    const v = parseFloat(socio.totalFinal) || 0
    return sum + (v > 0 ? v : 0)
  }, 0)
})

/*
 * Lo que el fondo NO entrega porque el socio debe más de lo que ahorró.
 *
 * Un total negativo no se compensa con los positivos: es plata que alguien le queda
 * debiendo a la natillera y que hay que cobrar aparte o asumir como pérdida. Sumado a
 * los positivos daría un «total a entregar» más bajo del real y taparía la deuda.
 */
const totalPorCobrar = computed(() => {
  return datosCierre.value.reduce((sum, socio) => {
    const v = parseFloat(socio.totalFinal) || 0
    return sum + (v < 0 ? -v : 0)
  }, 0)
})

const totalAhorros = computed(() =>
  datosCierre.value.reduce((sum, socio) => sum + (parseFloat(socio.ahorro) || 0), 0)
)

/*
 * Lo que las deudas de los socios (préstamos, cuotas) le quitan al total a entregar.
 * Se saca por diferencia y no sumando `descuentos`: a quien debe más de lo que tiene
 * solo se le puede descontar hasta dejarlo en cero —el resto va a «por cobrar»—, y así
 * la cuenta del resumen cierra exacta con el total de arriba.
 */
const totalDescontado = computed(() => {
  const utilidadesNetas = utilidadesCierre.value?.neto || 0
  const diferencia = totalAhorros.value + utilidadesNetas - totalCierreGeneral.value
  return diferencia >= 1 ? diferencia : 0
})

const sociosQueDeben = computed(() =>
  datosCierre.value.filter(socio => (parseFloat(socio.totalFinal) || 0) < 0).length
)

/** Lo que se destina a gastos de administración, según el reglamento configurado. */
const administracionCierre = ref(null)
/*
 * Utilidades acumuladas del ciclo: el bruto (lo que generó la natillera) y el neto que
 * se reparte tras apartar administración. Van juntas porque la diferencia entre ambas
 * es justo lo que se aparta, y verlo antes de cerrar evita la pregunta de «¿y el resto?».
 */
const utilidadesCierre = ref(null)
const modalDesgloseUtilidades = ref(false)
const hayDesgloseUtilidades = computed(() => conceptosUtilidadesCierre.value.length > 0)
function abrirDesgloseUtilidades() {
  if (!hayDesgloseUtilidades.value) return
  modalDesgloseUtilidades.value = true
}
const conceptosUtilidadesCierre = computed(() => {
  const porTipo = utilidadesCierre.value?.porTipo || {}
  return Object.keys(porTipo)
    .filter(tipo => (porTipo[tipo] || 0) !== 0)
    .sort((a, b) => (porTipo[b] || 0) - (porTipo[a] || 0))
    .map(tipo => ({ tipo, label: LABELS_UTILIDAD_CIERRE[tipo] || tipo, monto: porTipo[tipo] || 0 }))
})

const calculandoCierre = ref(false)
const exportandoCierreExcel = ref(false)

const mostrarBotonArriba = ref(false)
let scrollContainerMain = null
const UMBRAL_SCROLL_ARRIBA_PX = 120

function scrollToTop() {
  const main = document.querySelector('main')
  if (main && main.scrollTop > 0) {
    main.scrollTo({ top: 0, behavior: 'smooth' })
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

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
  const haBajado = scrollTop > UMBRAL_SCROLL_ARRIBA_PX
  mostrarBotonArriba.value = hayScroll && haBajado
}

const LABELS_UTILIDAD_CIERRE = {
  prestamos: 'Préstamos',
  rifas: 'Rifas',
  bingo: 'Bingos',
  venta: 'Ventas',
  evento: 'Eventos',
  otro: 'Otras actividades',
  sanciones: 'Sanciones',
  utilidades_adicionales: 'Adicionales'
}

function formatMoney(value) {
  return new Intl.NumberFormat('es-CO').format(value || 0)
}

function idSocioCierre(dato) {
  return dato.socioNatillera?.id || dato.socio?.id
}

function inicialesSocio(dato) {
  return (dato.socio?.nombre || 'S').split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('')
}

// «Deben» solo aparece si hay alguien: un filtro que siempre da vacío estorba en móvil.
const filtrosSocios = computed(() => {
  const conPrestamo = datosCierre.value.filter(d => (parseFloat(d.descuentos) || 0) > 0).length
  const filtros = [
    { valor: 'todos', etiqueta: `Todos · ${datosCierre.value.length}` },
    { valor: 'prestamo', etiqueta: `Con descuentos · ${conPrestamo}` }
  ]
  if (sociosQueDeben.value > 0) filtros.push({ valor: 'deben', etiqueta: `Deben · ${sociosQueDeben.value}` })
  filtros.push({ valor: 'por_entregar', etiqueta: `Por entregar · ${sociosPorEntregar.value.length}` })
  if (sociosEntregados.value.length > 0) filtros.push({ valor: 'entregados', etiqueta: `Entregados · ${sociosEntregados.value.length}` })
  return filtros
})

// Lleva a la lista ya filtrada, sin tener que buscar a nadie.
function irASocios(filtro) {
  filtroSocios.value = filtro
  busquedaCierre.value = ''
  nextTick(() => {
    document.getElementById('titulo-socios-cierre')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
}

function verSociosQueDeben() {
  irASocios('deben')
}

function abrirSocio(dato) {
  socioAbierto.value = dato
}

function abrirExportar() {
  modalExportar.value = true
}

function alternarIdEnPdf(id) {
  const seleccion = sociosSeleccionadosPdf.value
  sociosSeleccionadosPdf.value = seleccion.includes(id) ? seleccion.filter(x => x !== id) : [...seleccion, id]
}

function alternarSocioEnPdf(dato) {
  if (!dato) return
  alternarIdEnPdf(idSocioCierre(dato))
}

/** Lista del modal «Exportar»: todos los socios por nombre, con lo que reciben o deben. */
const sociosParaPdf = computed(() =>
  [...datosCierre.value]
    .sort((a, b) => (a.socio?.nombre || '').localeCompare(b.socio?.nombre || ''))
    .map(d => {
      const total = parseFloat(d.totalFinal) || 0
      return { id: idSocioCierre(d), nombre: d.socio?.nombre || 'Socio', monto: Math.abs(total), debe: total < 0 }
    })
)

function seleccionarTodosPdf(todos) {
  sociosSeleccionadosPdf.value = todos ? datosCierre.value.map(idSocioCierre) : []
}

async function calcularDatosCierre() {
  if (!natillera.value || calculandoCierre.value) return
  calculandoCierre.value = true
  try {
    const nid = natilleraId.value
    const result = await calcularCierreNatillera(nid, {
      configCierre: natillera.value.config_cierre
    })
    if (result.error) {
      alert('Error al calcular los datos de cierre: ' + result.error)
      datosCierre.value = []
      utilidadesCierre.value = null
      return
    }
    administracionCierre.value = result.administracion || null
    // Ya que está calculado, se guarda como foto para el portal de los socios.
    guardarFotoGanancias(nid, result, natillera.value.config_cierre)
      .catch(e => console.warn('No se pudo guardar la foto de ganancias del portal:', e))
    utilidadesCierre.value = {
      bruto: result.totalUtilidadesBruto || 0,
      neto: result.totalUtilidadesNetas || 0,
      porTipo: result.utilidadesPorTipoBruto || {}
    }
    datosCierre.value = (result.socios || []).map(s => {
      // El total a entregar lo calcula el composable: ya viene con la administración
      // descontada. Recalcularlo aquí como ahorro + utilidades se la comía.
      const totalAEntregar = s.totalAEntregar != null
        ? s.totalAEntregar
        : (s.ahorro || 0) + (s.utilidadesTotal || 0) - (s.aporteAdministracion || 0)
      const totalFinal = totalAEntregar - (s.descuentos || 0)
      return {
        ...s,
        // Netos en toda la vista y en el Excel: ahorro + utilidades = total a entregar.
        ahorro: s.neto?.ahorro ?? s.ahorro,
        utilidades: s.neto?.utilidadesTotal ?? s.utilidadesTotal,
        utilidadesPorConcepto: s.neto?.utilidadesPorConcepto ?? s.utilidadesPorConcepto,
        totalAEntregar,
        totalFinal
      }
    })
    sociosSeleccionadosPdf.value = datosCierre.value.map(d => d.socioNatillera?.id || d.socio?.id)
  } catch (error) {
    console.error('Error calculando datos de cierre:', error)
    alert('Error al calcular los datos de cierre: ' + (error?.message || error))
    datosCierre.value = []
  } finally {
    calculandoCierre.value = false
  }
}

async function confirmarCerrarNatillera() {
  if (!confirm('¿Cerrar esta natillera? Dejará de estar activa. Si hace falta, se puede reabrir desde su página.')) {
    return
  }
  const result = await natillerasStore.cerrarNatillera(natilleraId.value)
  if (result.success) {
    alert('Natillera cerrada exitosamente')
    router.push('/dashboard')
  } else {
    alert('Error al cerrar la natillera: ' + result.error)
  }
}

async function exportarCierreAExcel() {
  if (datosCierre.value.length === 0) return
  exportandoCierreExcel.value = true
  try {
    const cargaXlsx = ensureXLSX()
    if (cargaXlsx) await cargaXlsx
    const datosOrdenados = [...datosCierre.value].sort((a, b) => {
      const nombreA = (a.socio?.nombre || '').toLowerCase()
      const nombreB = (b.socio?.nombre || '').toLowerCase()
      return nombreA.localeCompare(nombreB, 'es', { sensitivity: 'base' })
    })

    const datosExportar = datosOrdenados.map(d => {
      const totalFinal = parseFloat(d.totalFinal) || 0
      const aEntregar = totalFinal >= 0 ? totalFinal : 0
      const debe = totalFinal < 0 ? -totalFinal : 0
      return {
        Socio: d.socio?.nombre || 'Socio',
        Telefono: d.socio?.telefono || '',
        Ahorro: parseFloat(d.ahorro) || 0,
        Utilidades: parseFloat(d.utilidades) || 0,
        'Total (Antes de desc.)': parseFloat(d.totalAEntregar) || 0,
        Descuentos: parseFloat(d.descuentos) || 0,
        'A Entregar': aEntregar,
        Debe: debe
      }
    })

    const wb = XLSX.utils.book_new()
    const wsData = [
      [natillera.value?.nombre || 'Natillera'],
      ['Cierre de Natillera'],
      ['Exportado:', new Date().toLocaleString('es-CO')],
      [],
      ['Socio', 'Teléfono', 'Ahorro', 'Utilidades', 'Total (Antes de desc.)', 'Descuentos', 'A Entregar', 'Debe'],
      ...datosExportar.map(d => [d.Socio, d.Telefono, d.Ahorro, d.Utilidades, d['Total (Antes de desc.)'], d.Descuentos, d['A Entregar'], d.Debe]),
      [],
      ['TOTAL GENERAL', '', '', '', '', '', totalCierreGeneral.value, totalPorCobrar.value]
    ]
    const ws = XLSX.utils.aoa_to_sheet(wsData)
    ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: wsData.length - 1, c: 7 } })
    ws['!freeze'] = { xSplit: 0, ySplit: 5, topLeftCell: 'A6', state: 'frozen' }

    const colorRed = { rgb: 'DC2626' }
    const colorRedOscuro = { rgb: 'B91C1C' }
    const colorRojo = { rgb: 'DC2626' }

    ws['A1'].s = { font: { bold: true, sz: 14, color: { rgb: '1F2937' } } }
    ws['A2'].s = { font: { sz: 12, color: { rgb: '4B5563' } } }
    ws['A3'].s = { font: { sz: 10, color: { rgb: '6B7280' } } }

    const headerRow = 4
    for (let col = 0; col < 8; col++) {
      const cell = XLSX.utils.encode_cell({ r: headerRow, c: col })
      ws[cell].s = {
        fill: { fgColor: colorRed, patternType: 'solid' },
        font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 11 },
        alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
        border: { top: { style: 'thin', color: colorRedOscuro }, bottom: { style: 'thin', color: colorRedOscuro }, left: { style: 'thin', color: colorRedOscuro }, right: { style: 'thin', color: colorRedOscuro } }
      }
    }

    const dataStartRow = 5
    const dataEndRow = dataStartRow + datosExportar.length - 1
    for (let row = dataStartRow; row <= dataEndRow; row++) {
      const idx = row - dataStartRow
      const aEntregar = datosExportar[idx]?.['A Entregar'] ?? 0
      const debe = datosExportar[idx]?.Debe ?? 0
      for (let col = 0; col < 8; col++) {
        const cell = XLSX.utils.encode_cell({ r: row, c: col })
        if (!ws[cell]) continue
        const isAEntregar = col === 6
        const isDebe = col === 7
        const color = isDebe && debe > 0 ? colorRojo : (isAEntregar ? { rgb: '047857' } : { rgb: '1F2937' })
        ws[cell].s = {
          fill: { fgColor: { rgb: 'FFFFFF' }, patternType: 'solid' },
          font: { sz: 10, bold: col === 0, color },
          alignment: { horizontal: col >= 2 ? 'right' : 'left', vertical: 'center' },
          border: { top: { style: 'thin', color: { rgb: 'E5E7EB' } }, bottom: { style: 'thin', color: { rgb: 'E5E7EB' } }, left: { style: 'thin', color: { rgb: 'E5E7EB' } }, right: { style: 'thin', color: { rgb: 'E5E7EB' } } }
        }
        if (col >= 2) ws[cell].z = (isAEntregar || isDebe) ? '#,##0' : '#,##0'
      }
    }

    const totalRow = dataEndRow + 2
    const cellTotalLabel = XLSX.utils.encode_cell({ r: totalRow, c: 0 })
    const cellTotalVal = XLSX.utils.encode_cell({ r: totalRow, c: 6 })
    ws[cellTotalLabel].s = {
      fill: { fgColor: { rgb: 'FEE2E2' }, patternType: 'solid' },
      font: { bold: true, sz: 12, color: { rgb: '991B1B' } },
      alignment: { horizontal: 'left', vertical: 'center' },
      border: { top: { style: 'medium', color: colorRedOscuro }, bottom: { style: 'medium', color: colorRedOscuro }, left: { style: 'thin', color: colorRedOscuro }, right: { style: 'thin', color: colorRedOscuro } }
    }
    ws[cellTotalVal].s = {
      fill: { fgColor: { rgb: 'FEE2E2' }, patternType: 'solid' },
      font: { bold: true, sz: 12, color: { rgb: '991B1B' } },
      alignment: { horizontal: 'right', vertical: 'center' },
      border: { top: { style: 'medium', color: colorRedOscuro }, bottom: { style: 'medium', color: colorRedOscuro }, left: { style: 'thin', color: colorRedOscuro }, right: { style: 'thin', color: colorRedOscuro } }
    }
    ws[cellTotalVal].z = '#,##0;[Red]-#,##0'

    ws['!cols'] = [{ wch: 28 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 20 }, { wch: 14 }, { wch: 14 }, { wch: 14 }]

    XLSX.utils.book_append_sheet(wb, ws, 'Cierre de Natillera')

    construirHojaResumenUtilidades(wb)
    construirHojaUtilidadesPorSocio(wb, datosOrdenados)

    const nombreArchivo = `Cierre_Natillera_${(natillera.value?.nombre || 'Natillera').replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().toISOString().split('T')[0]}.xlsx`
    guardarLibroXlsx(XLSX, wb, nombreArchivo)
    notificationStore.exito('El archivo se descargó correctamente.', 'Excel exportado')
  } catch (e) {
    console.error('Error exportando cierre a Excel:', e)
    notificationStore.critica(e.message || 'Error desconocido', 'No se pudo exportar')
  } finally {
    exportandoCierreExcel.value = false
  }
}

/**
 * Construye y agrega la hoja «Aportes y Utilidades» al libro:
 * por cada socio (orden alfabético) muestra el % aportado al ahorro total
 * y el valor recibido en cada tipo de utilidad (solo se incluyen tipos con monto > 0).
 */
function construirHojaUtilidadesPorSocio(wb, datosOrdenados) {
  if (!datosOrdenados || datosOrdenados.length === 0) return

  const totalAhorro = datosOrdenados.reduce((s, d) => s + (parseFloat(d.ahorro) || 0), 0)
  const configCierre = natillera.value?.config_cierre || {}

  // Solo incluir tipos con utilidad > 0 sumada entre todos los socios
  const tiposActivos = TIPOS_UTILIDAD_CIERRE.filter(tipo => {
    const totalTipo = datosOrdenados.reduce((s, d) => {
      return s + (parseFloat(d.utilidadesPorConcepto?.[tipo]) || 0)
    }, 0)
    return totalTipo > 0
  })

  const modoPorTipo = {}
  tiposActivos.forEach(tipo => {
    modoPorTipo[tipo] = getModoDistribucion(configCierre, tipo)
  })

  const labelsTipos = tiposActivos.map(t => {
    const modo = modoPorTipo[t]
    const sigla = modo === 'proporcional' ? 'P' : 'E'
    return `${LABELS_UTILIDAD_CIERRE[t] || t}\n(${sigla})`
  })
  const headers = ['Socio', '% Aportado', 'Ahorro', ...labelsTipos, 'Total Utilidades']
  const totalCols = headers.length

  const filasSocios = datosOrdenados.map(d => {
    const ahorro = parseFloat(d.ahorro) || 0
    const porcentaje = totalAhorro > 0 ? (ahorro / totalAhorro) : 0
    const valoresTipos = tiposActivos.map(tipo => parseFloat(d.utilidadesPorConcepto?.[tipo]) || 0)
    const totalUtilidades = valoresTipos.reduce((s, v) => s + v, 0)
    return [
      d.socio?.nombre || 'Socio',
      porcentaje,
      ahorro,
      ...valoresTipos,
      totalUtilidades
    ]
  })

  const filaTotales = ['TOTAL', 1, totalAhorro]
  tiposActivos.forEach(tipo => {
    const totalTipo = datosOrdenados.reduce((s, d) => s + (parseFloat(d.utilidadesPorConcepto?.[tipo]) || 0), 0)
    filaTotales.push(totalTipo)
  })
  const totalUtilidadesGeneral = datosOrdenados.reduce((s, d) => {
    return s + tiposActivos.reduce((ss, tipo) => ss + (parseFloat(d.utilidadesPorConcepto?.[tipo]) || 0), 0)
  }, 0)
  filaTotales.push(totalUtilidadesGeneral)

  const wsData = [
    [natillera.value?.nombre || 'Natillera'],
    ['Aportes y Utilidades por Socio'],
    ['Exportado:', new Date().toLocaleString('es-CO')],
    ['(E) Equitativa · (P) Proporcional al ahorro'],
    headers,
    ...filasSocios,
    [],
    filaTotales
  ]

  const ws = XLSX.utils.aoa_to_sheet(wsData)
  ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: wsData.length - 1, c: totalCols - 1 } })
  ws['!freeze'] = { xSplit: 1, ySplit: 5, topLeftCell: 'B6', state: 'frozen' }

  const colorRed = { rgb: 'DC2626' }
  const colorRedOscuro = { rgb: 'B91C1C' }

  if (ws['A1']) ws['A1'].s = { font: { bold: true, sz: 14, color: { rgb: '1F2937' } } }
  if (ws['A2']) ws['A2'].s = { font: { sz: 12, color: { rgb: '4B5563' } } }
  if (ws['A3']) ws['A3'].s = { font: { sz: 10, color: { rgb: '6B7280' } } }
  if (ws['A4']) ws['A4'].s = { font: { sz: 10, italic: true, color: { rgb: '6B7280' } } }

  const headerRow = 4
  for (let col = 0; col < totalCols; col++) {
    const cell = XLSX.utils.encode_cell({ r: headerRow, c: col })
    if (!ws[cell]) continue
    ws[cell].s = {
      fill: { fgColor: colorRed, patternType: 'solid' },
      font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 11 },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
      border: { top: { style: 'thin', color: colorRedOscuro }, bottom: { style: 'thin', color: colorRedOscuro }, left: { style: 'thin', color: colorRedOscuro }, right: { style: 'thin', color: colorRedOscuro } }
    }
  }
  ws['!rows'] = ws['!rows'] || []
  ws['!rows'][headerRow] = { hpt: 32 }

  const dataStartRow = 5
  const dataEndRow = dataStartRow + filasSocios.length - 1
  for (let row = dataStartRow; row <= dataEndRow; row++) {
    for (let col = 0; col < totalCols; col++) {
      const cell = XLSX.utils.encode_cell({ r: row, c: col })
      if (!ws[cell]) continue
      const isPorcentaje = col === 1
      const isUltimaCol = col === totalCols - 1
      const color = isUltimaCol ? { rgb: '7E22CE' } : { rgb: '1F2937' }
      ws[cell].s = {
        fill: { fgColor: { rgb: 'FFFFFF' }, patternType: 'solid' },
        font: { sz: 10, bold: col === 0 || isUltimaCol, color },
        alignment: { horizontal: col >= 1 ? 'right' : 'left', vertical: 'center' },
        border: { top: { style: 'thin', color: { rgb: 'E5E7EB' } }, bottom: { style: 'thin', color: { rgb: 'E5E7EB' } }, left: { style: 'thin', color: { rgb: 'E5E7EB' } }, right: { style: 'thin', color: { rgb: 'E5E7EB' } } }
      }
      if (isPorcentaje) {
        ws[cell].z = '0.00%'
      } else if (col >= 2) {
        ws[cell].z = '#,##0'
      }
    }
  }

  const totalRow = dataEndRow + 2
  for (let col = 0; col < totalCols; col++) {
    const cell = XLSX.utils.encode_cell({ r: totalRow, c: col })
    if (!ws[cell]) continue
    ws[cell].s = {
      fill: { fgColor: { rgb: 'FEE2E2' }, patternType: 'solid' },
      font: { bold: true, sz: 11, color: { rgb: '991B1B' } },
      alignment: { horizontal: col === 0 ? 'left' : 'right', vertical: 'center' },
      border: { top: { style: 'medium', color: colorRedOscuro }, bottom: { style: 'medium', color: colorRedOscuro }, left: { style: 'thin', color: colorRedOscuro }, right: { style: 'thin', color: colorRedOscuro } }
    }
    if (col === 1) {
      ws[cell].z = '0.00%'
    } else if (col >= 2) {
      ws[cell].z = '#,##0'
    }
  }

  const cols = [{ wch: 28 }, { wch: 12 }, { wch: 14 }]
  for (let i = 0; i < tiposActivos.length; i++) cols.push({ wch: 14 })
  cols.push({ wch: 16 })
  ws['!cols'] = cols

  XLSX.utils.book_append_sheet(wb, ws, 'Aportes y Utilidades')
}

/**
 * Hoja «Resumen de utilidades»: cada concepto totalizado y todo lo que se descuenta, en el
 * orden en que pasa la plata —lo que se generó, lo que se aparta para administración, lo
 * que se cruza con deudas de los socios— hasta llegar al total a entregar de la primera
 * hoja. Así quien revisa el cierre ve de dónde sale cada peso sin sumar a mano.
 */
function construirHojaResumenUtilidades(wb) {
  if (datosCierre.value.length === 0) return

  const configCierre = natillera.value?.config_cierre || {}
  const porTipo = utilidadesCierre.value?.porTipo || {}
  const admin = administracionCierre.value || {}
  const num = v => parseFloat(v) || 0

  // Lo repartido por concepto ya viene neto de administración en cada socio: la diferencia
  // con lo generado es lo que la administración le tomó a ese concepto.
  const repartidoPorTipo = {}
  datosCierre.value.forEach(d => {
    TIPOS_UTILIDAD_CIERRE.forEach(tipo => {
      repartidoPorTipo[tipo] = (repartidoPorTipo[tipo] || 0) + num(d.utilidadesPorConcepto?.[tipo])
    })
  })
  const conceptos = TIPOS_UTILIDAD_CIERRE
    .filter(tipo => Math.round(num(porTipo[tipo])) !== 0 || Math.round(repartidoPorTipo[tipo] || 0) !== 0)
    .map(tipo => {
      const generado = num(porTipo[tipo])
      const repartido = Math.round((repartidoPorTipo[tipo] || 0) * 100) / 100
      return {
        label: LABELS_UTILIDAD_CIERRE[tipo] || tipo,
        reparto: getModoDistribucion(configCierre, tipo) === 'proporcional' ? 'Proporcional' : 'Equitativa',
        generado,
        administracion: Math.round((generado - repartido) * 100) / 100,
        repartido
      }
    })
  const totalGenerado = conceptos.reduce((s, c) => s + c.generado, 0)
  const totalAdminUtilidades = conceptos.reduce((s, c) => s + c.administracion, 0)
  const totalRepartido = conceptos.reduce((s, c) => s + c.repartido, 0)

  const descuentoPor = clave => {
    const conDescuento = datosCierre.value.filter(d => num(d.descuentosDesglose?.[clave]) > 0)
    return { socios: conDescuento.length, valor: conDescuento.reduce((s, d) => s + num(d.descuentosDesglose[clave]), 0) }
  }
  const prestamos = descuentoPor('prestamosPendientes')
  const actividades = descuentoPor('actividadesPendientes')
  const adminDeAhorro = num(admin.deAhorro)

  const filas = []
  const estilos = []
  const agregar = (fila, tipo) => { filas.push(fila); estilos.push(tipo); return filas.length - 1 }
  // Celdas que se muestran como porcentaje y las que llevan fórmula (r → {col: fórmula}):
  // la fórmula deja ver en Excel cómo sale el número, no solo el resultado.
  const celdasPorcentaje = new Set()
  const formulas = {}
  const filaExcel = r => r + 1
  const porcentajeDe = (parte, total) => (total ? parte / total : 0)

  agregar([natillera.value?.nombre || 'Natillera'], 'titulo')
  agregar(['Resumen de utilidades'], 'subtitulo')
  agregar(['Exportado:', new Date().toLocaleString('es-CO')], 'nota')
  agregar([], null)

  agregar(['Utilidades por concepto'], 'seccion')
  agregar(['Concepto', 'Reparto', 'Generado', 'Administración', 'Se reparte', '% descontado'], 'encabezado')
  if (conceptos.length === 0) agregar(['Sin utilidades en este ciclo', '', 0, 0, 0], 'dato')
  conceptos.forEach(c => {
    const r = agregar([c.label, c.reparto, c.generado, c.administracion ? -c.administracion : 0, c.repartido, porcentajeDe(c.administracion, c.generado)], 'dato')
    celdasPorcentaje.add(`${r},5`)
  })
  const filaTotalConceptos = agregar(['TOTAL', '', totalGenerado, totalAdminUtilidades ? -totalAdminUtilidades : 0, totalRepartido, porcentajeDe(totalAdminUtilidades, totalGenerado)], 'total')
  celdasPorcentaje.add(`${filaTotalConceptos},5`)
  agregar([], null)

  /*
   * De dónde sale la administración. Se calcula sobre la base que diga el reglamento (por
   * defecto ahorro + utilidades), pero se le cobra toda a las utilidades: por eso, sobre
   * ellas, pesa mucho más que el porcentaje configurado. Y se reparte entre los conceptos
   * según lo que cada uno aporta, así que todos pierden el mismo porcentaje.
   */
  if (num(admin.monto) > 0) {
    const sobreTotal = admin.base !== 'utilidades'
    const ahorroBruto = totalAhorros.value + adminDeAhorro
    agregar(['Cómo se calcula la administración'], 'seccion')
    agregar(['Paso', '', 'Valor'], 'encabezado')
    const rPorcentaje = agregar(['Porcentaje del reglamento', '', num(admin.porcentaje) / 100], 'dato')
    celdasPorcentaje.add(`${rPorcentaje},2`)
    let rBase
    if (sobreTotal) {
      const rAhorro = agregar(['Ahorro de los socios', '', ahorroBruto], 'dato')
      const rUtilidades = agregar(['Utilidades generadas', '', totalGenerado], 'dato')
      rBase = agregar(['Base: ahorro + utilidades', '', ahorroBruto + totalGenerado], 'dato')
      formulas[rBase] = { 2: `C${filaExcel(rAhorro)}+C${filaExcel(rUtilidades)}` }
    } else {
      rBase = agregar(['Base: utilidades generadas', '', totalGenerado], 'dato')
    }
    const rMonto = agregar(['Administración = base × porcentaje', '', num(admin.monto)], 'total')
    formulas[rMonto] = { 2: `ROUND(C${filaExcel(rBase)}*C${filaExcel(rPorcentaje)},0)` }
    agregar(['Se descuenta de las utilidades', '', num(admin.deUtilidades)], 'dato')
    if (adminDeAhorro > 0) agregar(['Se descuenta del ahorro (no alcanzaron las utilidades)', '', adminDeAhorro], 'dato')
    const rPeso = agregar(['Lo que representa sobre las utilidades', '', porcentajeDe(totalAdminUtilidades, totalGenerado)], 'dato')
    celdasPorcentaje.add(`${rPeso},2`)
    agregar([sobreTotal
      ? `Se calcula sobre ahorro + utilidades, pero se cobra solo de las utilidades: por eso cada concepto pierde más del ${admin.porcentaje} %.`
      : `Se calcula y se cobra sobre las utilidades: cada concepto pierde el ${admin.porcentaje} %.`], 'nota')
    agregar(['Cada socio paga el porcentaje sobre su propia base; la suma de todos da el total de arriba.'], 'nota')
    agregar([], null)
  }

  agregar(['Descuentos a los socios'], 'seccion')
  agregar(['Concepto', 'Socios', 'Valor'], 'encabezado')
  const hayDescuentos = prestamos.valor > 0 || actividades.valor > 0 || adminDeAhorro > 0
  if (!hayDescuentos) agregar(['Sin descuentos', '', 0], 'dato')
  if (prestamos.valor > 0) agregar(['Saldo de préstamos', prestamos.socios, -prestamos.valor], 'dato')
  if (actividades.valor > 0) agregar(['Actividades pendientes', actividades.socios, -actividades.valor], 'dato')
  // Pasa cuando la administración de un socio supera sus utilidades: el faltante sale del ahorro
  if (adminDeAhorro > 0) agregar(['Administración tomada del ahorro', '', -adminDeAhorro], 'dato')
  if (hayDescuentos) agregar(['TOTAL', '', -(prestamos.valor + actividades.valor + adminDeAhorro)], 'total')
  agregar([], null)

  // Misma cuenta que la tarjeta de la pantalla: ahorro + utilidades − descontado = a entregar.
  // Lo descontado sale por diferencia porque a quien debe más de lo que tiene solo se le
  // puede descontar hasta cero; el resto queda en «por cobrar».
  agregar(['Cómo cierra'], 'seccion')
  agregar(['Concepto', '', 'Valor'], 'encabezado')
  agregar(['Ahorro de los socios', '', totalAhorros.value + adminDeAhorro], 'dato')
  if (adminDeAhorro > 0) agregar(['Administración tomada del ahorro', '', -adminDeAhorro], 'dato')
  agregar(['Utilidades a repartir', '', utilidadesCierre.value?.neto || 0], 'dato')
  if (totalDescontado.value > 0) agregar(['Descontado por deudas', '', -totalDescontado.value], 'dato')
  agregar(['TOTAL A ENTREGAR', '', totalCierreGeneral.value], 'total')
  if (totalPorCobrar.value > 0) {
    agregar(['Por cobrar (socios que deben más de lo que tienen)', '', totalPorCobrar.value], 'dato')
  }

  const totalCols = 6
  const ws = XLSX.utils.aoa_to_sheet(filas)
  Object.entries(formulas).forEach(([r, porColumna]) => {
    Object.entries(porColumna).forEach(([c, f]) => {
      const cell = XLSX.utils.encode_cell({ r: Number(r), c: Number(c) })
      if (ws[cell]) ws[cell].f = f
    })
  })
  ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: filas.length - 1, c: totalCols - 1 } })

  const colorRed = { rgb: 'DC2626' }
  const colorRedOscuro = { rgb: 'B91C1C' }
  const bordeSuave = { style: 'thin', color: { rgb: 'E5E7EB' } }
  const bordeRojo = { style: 'thin', color: colorRedOscuro }

  estilos.forEach((tipo, r) => {
    if (!tipo) return
    const fila = filas[r]
    for (let c = 0; c < totalCols; c++) {
      const cell = XLSX.utils.encode_cell({ r, c })
      if (tipo === 'titulo' || tipo === 'subtitulo' || tipo === 'nota' || tipo === 'seccion') {
        if (c > 0 || !ws[cell]) continue
        const fuente = {
          titulo: { bold: true, sz: 14, color: { rgb: '1F2937' } },
          subtitulo: { sz: 12, color: { rgb: '4B5563' } },
          nota: { sz: 10, italic: true, color: { rgb: '6B7280' } },
          seccion: { bold: true, sz: 12, color: { rgb: '1B5E37' } }
        }[tipo]
        ws[cell].s = { font: fuente }
        continue
      }
      // Encabezados y datos solo pintan las columnas que la sección usa
      if (c >= fila.length) continue
      if (!ws[cell]) ws[cell] = { t: 's', v: '' }
      const esNumero = typeof fila[c] === 'number'
      if (tipo === 'encabezado') {
        ws[cell].s = {
          fill: { fgColor: colorRed, patternType: 'solid' },
          font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 11 },
          alignment: { horizontal: 'center', vertical: 'center' },
          border: { top: bordeRojo, bottom: bordeRojo, left: bordeRojo, right: bordeRojo }
        }
        continue
      }
      const negativo = esNumero && fila[c] < 0
      ws[cell].s = tipo === 'total'
        ? {
            fill: { fgColor: { rgb: 'FEE2E2' }, patternType: 'solid' },
            font: { bold: true, sz: 11, color: { rgb: '991B1B' } },
            alignment: { horizontal: c === 0 ? 'left' : 'right', vertical: 'center' },
            border: { top: { style: 'medium', color: colorRedOscuro }, bottom: { style: 'medium', color: colorRedOscuro }, left: bordeRojo, right: bordeRojo }
          }
        : {
            fill: { fgColor: { rgb: 'FFFFFF' }, patternType: 'solid' },
            font: { sz: 10, bold: c === 0, color: negativo ? { rgb: 'DC2626' } : { rgb: '1F2937' } },
            alignment: { horizontal: c === 0 ? 'left' : (esNumero ? 'right' : 'center'), vertical: 'center' },
            border: { top: bordeSuave, bottom: bordeSuave, left: bordeSuave, right: bordeSuave }
          }
      // La columna «Socios» es un conteo, no plata
      if (celdasPorcentaje.has(`${r},${c}`)) ws[cell].z = '0.00%'
      else if (esNumero && !(fila[0] !== 'TOTAL' && c === 1)) ws[cell].z = '#,##0;-#,##0'
    }
  })

  ws['!cols'] = [{ wch: 50 }, { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 14 }]
  XLSX.utils.book_append_sheet(wb, ws, 'Resumen de utilidades')
}

/*
 * Mensaje que acompaña la imagen en WhatsApp. Corto y en el mismo orden que el
 * comprobante: la imagen trae el detalle, el texto dice lo esencial por si no carga.
 * Sin emojis: en WhatsApp de escritorio y en algunos Android salen como cuadros.
 */
function textoComprobanteSocio(dato) {
  const nombre = (dato.socio?.nombre || 'socio').split(/\s+/)[0]
  const nombreNatillera = natillera.value?.nombre || 'la natillera'
  const totalFinal = parseFloat(dato.totalFinal) || 0
  const lineas = [
    `Hola ${nombre}, este es tu comprobante del cierre de *${nombreNatillera}*.`,
    '',
    // Netos de administración, igual que el comprobante: al socio no se le muestra aparte.
    `Ahorro: $${formatMoney(dato.neto?.ahorro ?? dato.ahorro)}`,
    `Utilidades: $${formatMoney(dato.neto?.utilidadesTotal ?? dato.utilidades)}`
  ]
  if ((dato.descuentos || 0) > 0) lineas.push(`Descuentos: −$${formatMoney(dato.descuentos)}`)
  lineas.push('')
  lineas.push(totalFinal >= 0
    ? `*Recibes: $${formatMoney(totalFinal)}*`
    : `*Quedas debiendo: $${formatMoney(-totalFinal)}*`)
  return lineas.join('\n')
}

function htmlComprobanteSocio(dato) {
  const nombre = dato.socio?.nombre || 'Socio'

  let descuentosTexto = ''
  if (dato.descuentos > 0 && dato.descuentosDesglose) {
    const desc = []
    if (dato.descuentosDesglose.prestamosPendientes > 0) desc.push(`Préstamos pendientes`)
    if (dato.descuentosDesglose.actividadesPendientes > 0) desc.push(`Actividades pendientes`)
    if (dato.descuentosDesglose.cuotasSinPagar > 0) desc.push(`Cuotas en deuda`)
    if (desc.length > 0) {
      descuentosTexto = ` <span style="font-size: 11px; color: #6b7280; font-weight: normal;">(${desc.join(', ')})</span>`
    }
  }

  return `
    <div style="font-family: system-ui, -apple-system, sans-serif; padding: 12px; max-width: 500px; margin: 0 auto; border: 1px dashed #9ca3af; background-color: #ffffff; break-inside: avoid; page-break-inside: avoid;">
      <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">
        <tbody>
          <tr>
            <td style="border: 1px solid #d1d5db; padding: 6px 10px; font-weight: 600; width: 30%; color: #374151;">Participante</td>
            <td style="border: 1px solid #d1d5db; padding: 6px 10px; font-weight: 700; color: #111827;" colspan="3">${nombre}</td>
          </tr>
          <tr>
            <td style="border: 1px solid #d1d5db; padding: 6px 10px; font-weight: 600; color: #374151;">Ahorro mensual</td>
            <td style="border: 1px solid #d1d5db; padding: 6px 10px; text-align: right; color: #111827;">$${formatMoney(dato.montoAhorradoMensual)}</td>
            <td style="border: 1px solid #d1d5db; padding: 6px 10px; font-weight: 600; color: #374151;">Cuotas</td>
            <td style="border: 1px solid #d1d5db; padding: 6px 10px; text-align: right; color: #111827; width: 15%;">${dato.cantidadCuotasPagadas}</td>
          </tr>
          <tr>
            <td style="border: 1px solid #d1d5db; padding: 6px 10px; font-weight: 600; color: #374151;">Total Ahorro</td>
            <td style="border: 1px solid #d1d5db; padding: 6px 10px; text-align: right; color: #111827;" colspan="3">$${formatMoney(dato.neto?.ahorro ?? dato.ahorro)}${(dato.ahorroAdicional || 0) > 0 ? ` <span style="font-size: 11px; color: #6b7280; font-weight: normal;">(incluye $${formatMoney(dato.ahorroAdicional)} de ahorro adicional)</span>` : ''}</td>
          </tr>
          <tr>
            <td style="border: 1px solid #d1d5db; padding: 6px 10px; font-weight: 600; color: #374151;">Descuentos</td>
            <td style="border: 1px solid #d1d5db; padding: 6px 10px; text-align: right; color: #111827;" colspan="3">${dato.descuentos > 0 ? '$' + formatMoney(dato.descuentos) + descuentosTexto : ''}</td>
          </tr>
          <tr>
            <td style="border: 1px solid #d1d5db; padding: 6px 10px; font-weight: 600; color: #374151;">Ganancias</td>
            <td style="border: 1px solid #d1d5db; padding: 6px 10px; text-align: right; color: #111827;" colspan="3">$${formatMoney(dato.neto?.utilidadesTotal ?? dato.utilidadesTotal)}</td>
          </tr>
          <tr>
            <td style="border: 1px solid #d1d5db; padding: 8px 10px; font-weight: 700; background-color: #e5e7eb; color: #000000; text-transform: uppercase;">Total a entregar</td>
            <td style="border: 1px solid #d1d5db; padding: 8px 10px; text-align: right; background-color: #e5e7eb; color: #000000; font-weight: 800; font-size: 16px;" colspan="3">
              $${formatMoney((dato.totalFinal || 0) >= 0 ? (dato.totalFinal || 0) : 0)}
            </td>
          </tr>
          ${(dato.totalFinal || 0) < 0 ? `
          <tr>
            <td style="border: 1px solid #d1d5db; padding: 8px 10px; font-weight: 700; background-color: #fef2f2; color: #991b1b; text-transform: uppercase;">Debe</td>
            <td style="border: 1px solid #d1d5db; padding: 8px 10px; text-align: right; background-color: #fef2f2; color: #991b1b; font-weight: 800; font-size: 16px;" colspan="3">
              $${formatMoney(-(dato.totalFinal || 0))}
            </td>
          </tr>
          ` : ''}
        </tbody>
      </table>
    </div>
  `
}

function exportarComprobanteCierrePdf() {
  // Sobre todos los socios y no sobre los filtrados: el modal «Exportar» cuenta la
  // selección completa, y un filtro olvidado dejaría gente fuera del PDF sin avisar.
  const seleccionados = datosCierre.value
    .filter(d => sociosSeleccionadosPdf.value.includes(idSocioCierre(d)))
    .sort((x, y) => (x.socio?.nombre || '').localeCompare(y.socio?.nombre || ''))

  if (seleccionados.length === 0) {
    alert('Por favor, selecciona al menos un socio para exportar su comprobante.')
    return
  }

  const nombreNatillera = natillera.value?.nombre || 'Natillera'
  const partes = seleccionados.map(d => htmlComprobanteSocio(d, nombreNatillera))
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Comprobante de cierre - ${nombreNatillera}</title><style>body{font-family:system-ui,sans-serif;padding:1rem}.socio{margin-bottom:2rem;padding-bottom:1.5rem;border-bottom:1px solid #eee}</style></head><body><h1 style="margin-bottom:1.5rem">Comprobante de cierre - ${nombreNatillera}</h1>${partes.map(p => `<div class="socio">${p}</div>`).join('')}</body></html>`
  imprimirEnIframe(html)
}

// Se imprime desde un iframe oculto de la propia página y no desde `window.open`:
// en iOS `print()` no bloquea, así que el `close()` que venía detrás cerraba la
// ventana antes de que saliera el diálogo; y en la PWA instalada `window.open`
// abre Safari fuera de la app (o nada). El iframe tampoco depende de permitir
// ventanas emergentes.
let iframeImpresion = null
let temporizadorRetiroImpresion = null

function retirarIframeImpresion() {
  if (temporizadorRetiroImpresion) {
    clearTimeout(temporizadorRetiroImpresion)
    temporizadorRetiroImpresion = null
  }
  iframeImpresion?.remove()
  iframeImpresion = null
}

function imprimirEnIframe(html) {
  retirarIframeImpresion()
  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  iframe.setAttribute('tabindex', '-1')
  // Fuera de la vista pero con tamaño real: con `display:none` o 0×0 Safari
  // imprime una página en blanco.
  iframe.style.cssText = 'position:fixed;left:-10000px;top:0;width:800px;height:600px;border:0;opacity:0;pointer-events:none'
  document.body.appendChild(iframe)
  iframeImpresion = iframe

  const ventana = iframe.contentWindow
  const doc = iframe.contentDocument || ventana?.document
  if (!ventana || !doc) {
    retirarIframeImpresion()
    alert('No se pudo preparar el comprobante para imprimir.')
    return
  }
  doc.open()
  doc.write(html)
  doc.close()

  let impreso = false
  const imprimir = () => {
    if (impreso || iframeImpresion !== iframe) return
    impreso = true
    ventana.addEventListener('afterprint', () => {
      // Un respiro: en algunos navegadores `afterprint` llega antes de soltar el documento.
      setTimeout(() => { if (iframeImpresion === iframe) retirarIframeImpresion() }, 500)
    }, { once: true })
    ventana.focus()
    ventana.print()
    // Reserva por si `afterprint` no llega (iOS no siempre lo emite). Un minuto
    // deja tiempo de sobra al diálogo, que en iOS no bloquea este hilo.
    temporizadorRetiroImpresion = setTimeout(() => {
      if (iframeImpresion === iframe) retirarIframeImpresion()
    }, 60000)
  }
  const fuentesListas = doc.fonts?.ready ?? Promise.resolve()
  if (doc.readyState === 'complete') {
    fuentesListas.then(imprimir, imprimir)
  } else {
    iframe.addEventListener('load', () => fuentesListas.then(imprimir, imprimir), { once: true })
  }
  // Por si `load` ya pasó durante `document.write` y no vuelve a dispararse.
  setTimeout(imprimir, 1000)
}

onMounted(async () => {
  const nid = natilleraId.value

  // Quién eres y qué natillera es no dependen el uno del otro: se piden a la vez
  // en lugar de encadenar dos viajes al servidor.
  const [{ data: { user } }] = await Promise.all([
    supabase.auth.getUser(),
    natillerasStore.fetchNatillera(nid),
  ])
  usuarioAutenticado.value = user

  await nextTick()

  if (natillera.value) {
    if (!esAdmin.value) {
      try {
        // Rol y permisos son dos consultas distintas y ninguna necesita a la
        // otra. Además se le pasa el `user` ya resuelto: sin él,
        // `obtenerMisPermisos` vuelve a pedirlo por su cuenta.
        const [, permisos] = await Promise.all([
          colaboradoresStore.obtenerMiRol(nid),
          colaboradoresStore.obtenerMisPermisos(nid, { user }),
        ])
        misPermisos.value = permisos
      } catch (err) {
        console.warn('Error obteniendo rol y permisos del usuario:', err)
        misPermisos.value = null
      }
    } else {
      misPermisos.value = {
        rol: 'administrador',
        esAdmin: true,
        permisos: {
          ver: true,
          editar_socios: true,
          gestionar_cuotas: true,
          gestionar_prestamos: true,
          gestionar_actividades: true,
          ver_auditoria: true,
          configurar: true,
          buscar_comprobante: true,
          invitar_colaboradores: true,
          notificar: true,
          cerrar_natillera: true
        }
      }
    }
  }

  await nextTick()

  if (!puedeCerrarNatillera.value || natillera.value?.estado !== 'activa') {
    accesoDenegado.value = true
    inicializando.value = false
    return
  }

  inicializando.value = false
  await Promise.all([calcularDatosCierre(), cargarEntregas()])

  scrollContainerMain = document.querySelector('main')
  if (scrollContainerMain) {
    scrollContainerMain.addEventListener('scroll', handleScrollArriba, { passive: true })
  }
  window.addEventListener('scroll', handleScrollArriba, { passive: true })
  await nextTick()
  handleScrollArriba()
})

onUnmounted(() => {
  if (scrollContainerMain) {
    scrollContainerMain.removeEventListener('scroll', handleScrollArriba)
    scrollContainerMain = null
  }
  window.removeEventListener('scroll', handleScrollArriba)
  retirarIframeImpresion()
})
</script>

<style scoped>
/*
 * Lo ya entregado se tacha suave, como en un recibo: se sigue leyendo cuánto fue, pero
 * a simple vista se distingue de lo que falta por entregar.
 */
.valor-entregado {
  text-decoration: line-through;
  text-decoration-thickness: 2px;
  text-decoration-color: rgb(27 94 55 / 0.45);
  -webkit-text-decoration-line: line-through;
  -webkit-text-decoration-color: rgb(27 94 55 / 0.45);
  opacity: 0.6;
}

/*
 * Encima de la barra inferior de la app, con 8px de aire. `--hueco-barra-app` es su alto
 * medido en vivo (ya incluye safe-area y lo que la levante la barra de Safari en iOS).
 */
.cierre-barra-acciones {
  bottom: calc(var(--hueco-barra-app, 0px) + 0.5rem);
}
/* El «volver arriba» se apila sobre la barra de acciones en móvil. */
.cierre-boton-arriba {
  bottom: calc(var(--hueco-barra-app, 0px) + 6rem);
}
@media (min-width: 1024px) {
  .cierre-boton-arriba { bottom: 1.5rem; }
}
</style>
