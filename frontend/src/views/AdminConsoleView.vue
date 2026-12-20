<template>
  <div
    class="h-full w-full flex flex-col overflow-hidden"
    style="background-color: var(--bg-app); color: var(--text-primary);"
  >
    <HeaderBar />

    <main class="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
      <div class="max-w-6xl mx-auto space-y-5">
        <!-- Top Navigation & Tabs -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex items-center gap-3">
            <router-link
              to="/"
              class="h-10 px-3.5 rounded-[12px] border text-xs font-semibold flex items-center gap-2 transition hover:opacity-85 shrink-0"
              style="background-color: var(--bg-panel); border-color: var(--border-subtle); color: var(--text-primary);"
            >
              <ArrowLeft class="w-4 h-4 text-indigo-400" />
              <span>Retour à la carte</span>
            </router-link>
            <div>
              <h1 class="font-display font-bold text-lg sm:text-xl leading-tight" style="color: var(--text-primary);">
                Console Administration
              </h1>
              <p class="text-xs mt-0.5" style="color: var(--text-secondary);">
                Gestion de la flotte, des utilisateurs et des capteurs GPS
              </p>
            </div>
          </div>

          <div
            class="p-1 rounded-[12px] border flex items-center gap-1 self-start sm:self-auto"
            style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
          >
            <button
              v-for="tab in tabs"
              :key="tab.key"
              type="button"
              @click="activeTab = tab.key"
              :class="[
                'h-8 px-3.5 rounded-[9px] text-xs font-semibold flex items-center gap-1.5 transition',
                activeTab === tab.key ? 'brand-gradient text-white shadow-sm' : 'hover:opacity-80'
              ]"
              :style="activeTab !== tab.key ? { color: 'var(--text-secondary)' } : undefined"
            >
              <component :is="tab.icon" class="w-3.5 h-3.5" />
              <span>{{ tab.label }}</span>
            </button>
          </div>
        </div>

        <!-- Summary KPI Strip -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div
            class="rounded-[14px] p-4 border flex items-center justify-between"
            style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
          >
            <div>
              <div class="text-xs" style="color: var(--text-secondary);">Véhicules enregistrés</div>
              <div class="font-display font-bold text-2xl tabular-nums mt-1" style="color: var(--text-primary);">
                {{ adminCars.length }}
              </div>
            </div>
            <div class="w-10 h-10 rounded-[12px] bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
              <Car class="w-5 h-5" />
            </div>
          </div>

          <div
            class="rounded-[14px] p-4 border flex items-center justify-between"
            style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
          >
            <div>
              <div class="text-xs" style="color: var(--text-secondary);">Comptes utilisateurs (DB)</div>
              <div class="font-display font-bold text-2xl tabular-nums mt-1" style="color: var(--text-primary);">
                {{ adminUsers.length }}
              </div>
            </div>
            <div class="w-10 h-10 rounded-[12px] bg-[#10B981]/15 text-[#10B981] flex items-center justify-center">
              <Users class="w-5 h-5" />
            </div>
          </div>

          <div
            class="rounded-[14px] p-4 border flex items-center justify-between"
            style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
          >
            <div>
              <div class="text-xs" style="color: var(--text-secondary);">Fournisseurs GPS actifs</div>
              <div class="font-display font-bold text-2xl tabular-nums mt-1" style="color: var(--text-primary);">
                {{ activeProvidersCount }} / 2
              </div>
            </div>
            <div class="w-10 h-10 rounded-[12px] bg-[#F59E0B]/15 text-[#F59E0B] flex items-center justify-center">
              <Radio class="w-5 h-5" />
            </div>
          </div>
        </div>

        <!-- Feedback Banner -->
        <div
          v-if="feedback"
          class="px-4 py-2.5 rounded-[12px] text-xs font-medium flex items-center justify-between border"
          :class="feedback.type === 'error' ? 'bg-[#F43F5E]/15 text-[#F43F5E] border-[#F43F5E]/30' : 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30'"
        >
          <span>{{ feedback.text }}</span>
          <button type="button" @click="feedback = null" class="ml-2 opacity-75 hover:opacity-100">
            <X class="w-3.5 h-3.5" />
          </button>
        </div>

        <!-- Main Section Card -->
        <section
          class="rounded-[16px] border p-5 shadow-panel space-y-5"
          style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
        >
          <!-- TAB 1: VEHICLES -->
          <div v-if="activeTab === 'cars'" class="space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="flex items-center gap-2 flex-1">
                <div class="relative flex-1 max-w-sm">
                  <Search class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style="color: var(--text-secondary);" />
                  <input
                    v-model="carSearch"
                    type="text"
                    placeholder="Filtrer par plaque, marque, IMEI…"
                    class="w-full h-9 pl-9 pr-3 rounded-[12px] text-xs border focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
                  />
                </div>

                <!-- Grid / Lines Toggle -->
                <div
                  class="h-9 p-1 rounded-[12px] border flex items-center gap-0.5 shrink-0"
                  style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
                >
                  <button
                    type="button"
                    @click="carsViewMode = 'lines'"
                    :class="[
                      'w-7 h-7 rounded-[8px] flex items-center justify-center transition',
                      carsViewMode === 'lines' ? 'brand-gradient text-white' : 'hover:opacity-80'
                    ]"
                    :style="carsViewMode !== 'lines' ? { color: 'var(--text-secondary)' } : undefined"
                    title="Vue en lignes"
                  >
                    <List class="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    @click="carsViewMode = 'grid'"
                    :class="[
                      'w-7 h-7 rounded-[8px] flex items-center justify-center transition',
                      carsViewMode === 'grid' ? 'brand-gradient text-white' : 'hover:opacity-80'
                    ]"
                    :style="carsViewMode !== 'grid' ? { color: 'var(--text-secondary)' } : undefined"
                    title="Vue en grille"
                  >
                    <LayoutGrid class="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                @click="openNewCarModal"
                class="h-9 px-4 rounded-[12px] text-xs font-semibold text-white brand-gradient flex items-center justify-center gap-1.5 hover:opacity-90 transition shrink-0"
              >
                <Plus class="w-3.5 h-3.5" />
                <span>Ajouter un véhicule</span>
              </button>
            </div>

            <!-- Vehicles Grid / Lines -->
            <div :class="carsViewMode === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4' : 'space-y-2'">
              <div
                v-for="c in filteredAdminCars"
                :key="c.id"
                class="rounded-[14px] border overflow-hidden transition hover:border-indigo-400/50"
                :class="carsViewMode === 'grid' ? 'flex flex-col' : 'p-3.5 flex items-center justify-between gap-3'"
                style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
              >
                <!-- GRID CARD: Top Banner with Car Color + Big Logo, Bottom Data -->
                <template v-if="carsViewMode === 'grid'">
                  <div
                    class="relative h-28 flex items-center justify-center p-4 border-b"
                    :style="{
                      backgroundColor: getCarColor(c.color).body,
                      borderColor: 'var(--border-subtle)',
                    }"
                  >
                    <img
                      v-if="getCarBrandLogoUrl(c.brand)"
                      :src="getCarBrandLogoUrl(c.brand, getCarColor(c.color).isLight ? '0B0D1A' : 'FFFFFF')!"
                      :alt="c.brand"
                      class="w-14 h-14 object-contain drop-shadow-sm"
                      loading="lazy"
                    />
                    <span
                      v-else
                      class="font-display font-bold text-3xl"
                      :style="{ color: getCarColor(c.color).isLight ? '#0B0D1A' : '#FFFFFF' }"
                    >
                      {{ c.brand?.slice(0, 1).toUpperCase() || 'V' }}
                    </span>

                    <!-- Top-right Provider Pill -->
                    <span
                      class="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-semibold backdrop-blur-md"
                      :class="
                        c.gpsProvider === 'traci'
                          ? 'bg-sky-950/75 text-sky-300 border border-sky-400/30'
                          : c.gpsProvider === 'winnou'
                            ? 'bg-emerald-950/75 text-emerald-300 border border-emerald-400/30'
                            : 'bg-slate-900/75 text-slate-300 border border-white/15'
                      "
                    >
                      {{ c.gpsProvider || 'aucun' }}
                    </span>
                  </div>

                  <div class="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div class="space-y-1.5">
                      <div class="font-display font-bold text-sm truncate" style="color: var(--text-primary);">
                        {{ c.brand }} {{ c.model }}
                      </div>
                      <div class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0B0D1A]/85 text-[#F1F2F9] border border-white/15 font-mono text-[11px] font-bold tabular-nums">
                        <span class="text-[9px] px-1 rounded bg-indigo-500/25 text-indigo-300">TN</span>
                        <span>{{ c.plate }}</span>
                      </div>
                      <div class="text-[11px] font-mono tabular-nums pt-1" style="color: var(--text-secondary);">
                        IMEI: {{ c.gpsImei || '—' }}
                      </div>
                    </div>

                    <div class="pt-2.5 border-t flex items-center justify-between gap-2" style="border-color: var(--border-subtle);">
                      <span class="text-[11px] font-mono uppercase" style="color: var(--text-secondary);">
                        {{ c.color || '#ffffff' }}
                      </span>
                      <div class="flex items-center gap-1.5">
                        <button
                          type="button"
                          @click="openEditCarForm(c)"
                          class="w-8 h-8 rounded-[9px] flex items-center justify-center border hover:opacity-80"
                          style="background-color: var(--bg-panel); border-color: var(--border-subtle); color: var(--text-primary);"
                          title="Modifier"
                        >
                          <Pencil class="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          @click="askDeleteCar(c)"
                          class="w-8 h-8 rounded-[9px] flex items-center justify-center border text-[#F43F5E] hover:bg-[#F43F5E]/10"
                          style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
                          title="Supprimer"
                        >
                          <Trash2 class="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </template>

                <!-- LINES ROW -->
                <template v-else>
                  <div class="flex items-center gap-3 min-w-0">
                    <BrandLogo
                      :brand="c.brand"
                      rounded-class="w-9 h-9 rounded-[10px]"
                    />
                    <span
                      class="w-3.5 h-3.5 rounded-full border shrink-0"
                      :style="{ backgroundColor: getCarColor(c.color).body, borderColor: 'rgba(255,255,255,0.25)' }"
                      :title="c.color"
                    />
                    <div class="min-w-0 space-y-1">
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0B0D1A]/80 text-[#F1F2F9] border border-white/15 font-mono text-[10px] font-bold tabular-nums">
                          <span class="text-[8px] px-1 rounded bg-indigo-500/25 text-indigo-300">TN</span>
                          {{ c.plate }}
                        </span>
                        <span class="font-display font-semibold text-xs truncate" style="color: var(--text-primary);">
                          {{ c.brand }} {{ c.model }}
                        </span>
                      </div>
                      <div class="flex items-center gap-2 text-[11px] font-mono tabular-nums" style="color: var(--text-secondary);">
                        <span>IMEI: {{ c.gpsImei || '—' }}</span>
                        <span>·</span>
                        <span
                          class="px-1.5 py-0.2 rounded text-[10px] font-sans font-semibold"
                          :class="
                            c.gpsProvider === 'traci'
                              ? 'bg-sky-500/15 text-sky-400'
                              : c.gpsProvider === 'winnou'
                                ? 'bg-[#10B981]/15 text-[#10B981]'
                                : 'bg-slate-500/15 text-slate-400'
                          "
                        >
                          {{ c.gpsProvider || 'aucun' }}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div class="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      @click="openEditCarForm(c)"
                      class="w-8 h-8 rounded-[9px] flex items-center justify-center border hover:opacity-80"
                      style="background-color: var(--bg-panel); border-color: var(--border-subtle); color: var(--text-primary);"
                      title="Modifier"
                    >
                      <Pencil class="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      @click="askDeleteCar(c)"
                      class="w-8 h-8 rounded-[9px] flex items-center justify-center border text-[#F43F5E] hover:bg-[#F43F5E]/10"
                      style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
                      title="Supprimer"
                    >
                      <Trash2 class="w-3.5 h-3.5" />
                    </button>
                  </div>
                </template>
              </div>
            </div>
          </div>

          <!-- TAB 2: USERS -->
          <div v-else-if="activeTab === 'users'" class="space-y-4">
            <div class="flex items-center justify-between gap-3 flex-wrap">
              <div class="flex items-center gap-3">
                <h2 class="font-display font-semibold text-sm" style="color: var(--text-primary);">
                  Utilisateurs ({{ adminUsers.length }})
                </h2>
                <div
                  class="h-8 p-1 rounded-[10px] border flex items-center gap-0.5"
                  style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
                >
                  <button
                    type="button"
                    @click="usersViewMode = 'lines'"
                    :class="[
                      'w-6 h-6 rounded-[7px] flex items-center justify-center transition',
                      usersViewMode === 'lines' ? 'brand-gradient text-white' : 'hover:opacity-80'
                    ]"
                    :style="usersViewMode !== 'lines' ? { color: 'var(--text-secondary)' } : undefined"
                    title="Vue en lignes"
                  >
                    <List class="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    @click="usersViewMode = 'grid'"
                    :class="[
                      'w-6 h-6 rounded-[7px] flex items-center justify-center transition',
                      usersViewMode === 'grid' ? 'brand-gradient text-white' : 'hover:opacity-80'
                    ]"
                    :style="usersViewMode !== 'grid' ? { color: 'var(--text-secondary)' } : undefined"
                    title="Vue en grille"
                  >
                    <LayoutGrid class="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <button
                type="button"
                @click="openNewUserModal"
                class="h-9 px-4 rounded-[12px] text-xs font-semibold text-white brand-gradient flex items-center gap-1.5 hover:opacity-90 transition"
              >
                <Plus class="w-3.5 h-3.5" />
                <span>Ajouter un utilisateur</span>
              </button>
            </div>

            <div v-if="adminUsers.length === 0" class="py-10 text-center text-xs" style="color: var(--text-secondary);">
              Aucun utilisateur enregistré en base (les comptes par défaut `.env` restent actifs).
            </div>

            <div v-else :class="usersViewMode === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4' : 'space-y-2'">
              <div
                v-for="u in adminUsers"
                :key="u.id"
                class="rounded-[14px] border overflow-hidden transition hover:border-indigo-400/50"
                :class="usersViewMode === 'grid' ? 'flex flex-col' : 'p-3.5 flex items-center justify-between gap-3'"
                style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
              >
                <!-- GRID CARD: Top Banner + Role Badge, Bottom User Data -->
                <template v-if="usersViewMode === 'grid'">
                  <div
                    class="relative h-24 flex items-center justify-center p-4 border-b"
                    :style="{
                      background: u.role === 'admin'
                        ? 'linear-gradient(135deg, #6366F1 0%, #4F46E5 50%, #7C3AED 100%)'
                        : 'linear-gradient(135deg, #0F766E 0%, #0D9488 100%)',
                      borderColor: 'var(--border-subtle)',
                    }"
                  >
                    <div class="w-12 h-12 rounded-full bg-white/15 border border-white/30 text-white flex items-center justify-center font-display font-bold text-lg">
                      <Shield v-if="u.role === 'admin'" class="w-6 h-6" />
                      <UserIcon v-else class="w-6 h-6" />
                    </div>
                    <span class="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/35 text-white border border-white/20 backdrop-blur-md">
                      {{ roleLabel(u.role) }}
                    </span>
                  </div>

                  <div class="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div class="space-y-1 min-w-0">
                      <div class="font-display font-bold text-sm truncate" style="color: var(--text-primary);">
                        {{ u.fullName }}
                      </div>
                      <div class="text-xs truncate" style="color: var(--text-secondary);">
                        {{ u.email }}
                      </div>
                    </div>

                    <div class="pt-2.5 border-t flex items-center justify-between gap-2" style="border-color: var(--border-subtle);">
                      <span class="text-[11px] font-medium" style="color: var(--text-secondary);">
                        {{ roleLabel(u.role) }}
                      </span>
                      <div class="flex items-center gap-1.5">
                        <button
                          type="button"
                          @click="openEditUserModal(u)"
                          class="w-8 h-8 rounded-[9px] flex items-center justify-center border hover:opacity-80"
                          style="background-color: var(--bg-panel); border-color: var(--border-subtle); color: var(--text-primary);"
                          title="Modifier"
                        >
                          <Pencil class="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          @click="askDeleteUser(u)"
                          class="w-8 h-8 rounded-[9px] flex items-center justify-center border text-[#F43F5E] hover:bg-[#F43F5E]/10"
                          style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
                          title="Supprimer"
                        >
                          <Trash2 class="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </template>

                <!-- LINES ROW -->
                <template v-else>
                  <div class="flex items-center gap-3 min-w-0">
                    <div
                      class="w-9 h-9 rounded-full text-white font-display font-bold text-xs flex items-center justify-center shrink-0"
                      :style="{
                        background: u.role === 'admin'
                          ? 'linear-gradient(135deg, #6366F1 0%, #4F46E5 50%, #7C3AED 100%)'
                          : 'linear-gradient(135deg, #0F766E 0%, #0D9488 100%)',
                      }"
                    >
                      {{ u.fullName?.slice(0, 1).toUpperCase() || 'U' }}
                    </div>
                    <div class="min-w-0">
                      <div class="font-display font-semibold text-xs truncate" style="color: var(--text-primary);">
                        {{ u.fullName }}
                      </div>
                      <div class="text-[11px] truncate" style="color: var(--text-secondary);">
                        {{ u.email }} · {{ roleLabel(u.role) }}
                      </div>
                    </div>
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      @click="openEditUserModal(u)"
                      class="w-8 h-8 rounded-[9px] flex items-center justify-center border hover:opacity-80"
                      style="background-color: var(--bg-panel); border-color: var(--border-subtle); color: var(--text-primary);"
                      title="Modifier"
                    >
                      <Pencil class="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      @click="askDeleteUser(u)"
                      class="w-8 h-8 rounded-[9px] flex items-center justify-center border text-[#F43F5E] hover:bg-[#F43F5E]/10"
                      style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
                      title="Supprimer"
                    >
                      <Trash2 class="w-3.5 h-3.5" />
                    </button>
                  </div>
                </template>
              </div>
            </div>
          </div>

          <!-- TAB 3: GPS PROVIDERS STATUS -->
          <div v-else class="space-y-4">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <h2 class="font-display font-semibold text-sm" style="color: var(--text-primary);">
                Fournisseurs GPS ({{ providerCards.length }})
              </h2>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  @click="openNewProviderModal"
                  class="h-9 px-3.5 rounded-[12px] text-xs font-semibold border flex items-center gap-1.5 transition hover:opacity-85"
                  style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
                >
                  <Plus class="w-3.5 h-3.5 text-indigo-400" />
                  <span>Ajouter un fournisseur</span>
                </button>
                <button
                  type="button"
                  @click="forcePoll"
                  :disabled="polling"
                  class="h-9 px-4 rounded-[12px] text-xs font-semibold text-white brand-gradient flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50"
                >
                  <RefreshCw :class="['w-3.5 h-3.5', polling ? 'animate-spin' : '']" />
                  <span>{{ polling ? 'Synchronisation…' : 'Forcer le poll GPS' }}</span>
                </button>
              </div>
            </div>

            <div v-if="systemStatus" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div
                v-for="prov in providerCards"
                :key="prov.name"
                class="rounded-[14px] border overflow-hidden flex flex-col transition hover:border-indigo-400/50"
                style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
              >
                <!-- Top Banner with Full-Section Provider Logo -->
                <div
                  class="relative h-44 bg-white flex items-center justify-center border-b overflow-hidden"
                  style="border-color: var(--border-subtle);"
                >
                  <img
                    v-if="!providerLogoErrors[prov.key]"
                    :src="prov.logoUrl"
                    :alt="prov.name"
                    class="w-full h-full object-contain p-2"
                    @error="providerLogoErrors[prov.key] = true"
                  />
                  <Radio v-else class="w-16 h-16" :style="{ color: prov.accent }" />

                  <span
                    class="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold backdrop-blur-md border"
                    :class="prov.data.running ? 'bg-emerald-950/75 text-emerald-300 border-emerald-400/30' : 'bg-slate-900/75 text-slate-300 border-white/15'"
                  >
                    {{ prov.data.running ? 'Actif' : 'Arrêté' }}
                  </span>
                </div>

                <!-- Bottom Provider Telemetry -->
                <div class="p-4 space-y-2">
                  <div class="flex items-center justify-between">
                    <span class="font-display font-bold text-sm" style="color: var(--text-primary);">
                      {{ prov.name }}
                    </span>
                    <span class="text-[11px] font-mono" style="color: var(--text-secondary);">
                      {{ prov.domain }}
                    </span>
                  </div>
                  <div class="text-xs tabular-nums space-y-1 pt-1" style="color: var(--text-secondary);">
                    <div>Véhicules suivis : <strong style="color: var(--text-primary);">{{ prov.data.status.matchedCount }}</strong> / {{ prov.data.status.totalCount }}</div>
                    <div>Dernier succès : {{ prov.data.status.lastSuccessAt ? new Date(prov.data.status.lastSuccessAt).toLocaleTimeString() : '—' }}</div>
                    <div v-if="prov.data.status.lastError" class="text-[#F43F5E]">
                      Erreur : {{ prov.data.status.lastError }}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>

    <!-- Add / Edit Car Modal -->
    <div
      v-if="showCarModal"
      class="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      @click.self="showCarModal = false"
    >
      <form
        @submit.prevent="saveCar"
        class="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[16px] border p-5 shadow-panel space-y-4"
        style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
      >
        <div class="flex items-center justify-between">
          <h3 class="font-display font-bold text-sm" style="color: var(--text-primary);">
            {{ editingCarId ? 'Modifier le véhicule' : 'Ajouter un véhicule' }}
          </h3>
          <button
            type="button"
            @click="showCarModal = false"
            class="w-8 h-8 rounded-[9px] flex items-center justify-center border hover:opacity-80"
            style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-secondary);"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Visual Brand Logo Picker -->
        <div class="space-y-1.5">
          <span class="text-[11px] font-medium block" style="color: var(--text-secondary);">
            Choisir une marque (logo)
          </span>
          <div class="grid grid-cols-4 sm:grid-cols-7 gap-2">
            <button
              v-for="b in CAR_BRANDS"
              :key="b.name"
              type="button"
              @click="carForm.brand = b.name"
              :class="[
                'rounded-[10px] p-2 border flex flex-col items-center gap-1 transition hover:border-indigo-400/60',
                carForm.brand.toLowerCase() === b.name.toLowerCase() ? 'ring-2 ring-indigo-500 border-indigo-500' : ''
              ]"
              style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
            >
              <div class="w-7 h-7 rounded-[8px] bg-white/95 p-1 flex items-center justify-center">
                <img :src="b.logoUrl" :alt="b.name" class="w-full h-full object-contain" loading="lazy" />
              </div>
              <span class="text-[10px] font-medium truncate w-full text-center" style="color: var(--text-primary);">
                {{ b.name }}
              </span>
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label class="space-y-1 block">
            <span class="text-[11px] font-medium" style="color: var(--text-secondary);">Immatriculation *</span>
            <input
              v-model="carForm.plate"
              required
              placeholder="260 TN 4987"
              class="w-full h-9 px-3 rounded-[10px] text-xs border focus:outline-none"
              style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
            />
          </label>

          <label class="space-y-1 block">
            <span class="text-[11px] font-medium" style="color: var(--text-secondary);">Marque *</span>
            <input
              v-model="carForm.brand"
              required
              placeholder="Hyundai"
              class="w-full h-9 px-3 rounded-[10px] text-xs border focus:outline-none"
              style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
            />
          </label>

          <label class="space-y-1 block">
            <span class="text-[11px] font-medium" style="color: var(--text-secondary);">Modèle *</span>
            <input
              v-model="carForm.model"
              required
              placeholder="i20"
              class="w-full h-9 px-3 rounded-[10px] text-xs border focus:outline-none"
              style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
            />
          </label>

          <label class="space-y-1 block">
            <span class="text-[11px] font-medium" style="color: var(--text-secondary);">IMEI Boîtier GPS</span>
            <input
              v-model="carForm.gpsImei"
              placeholder="862604128000671"
              class="w-full h-9 px-3 rounded-[10px] text-xs font-mono border focus:outline-none"
              style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
            />
          </label>

          <label class="space-y-1 block">
            <span class="text-[11px] font-medium" style="color: var(--text-secondary);">Fournisseur GPS</span>
            <select
              v-model="carForm.gpsProvider"
              class="w-full h-9 px-3 rounded-[10px] text-xs border focus:outline-none"
              style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
            >
              <option value="">Aucun</option>
              <option value="traci">Traci.tn</option>
              <option value="winnou">Winnou.tn</option>
              <option v-for="cp in customProviders" :key="cp.key" :value="cp.key">
                {{ cp.name }}
              </option>
            </select>
          </label>

          <label class="space-y-1 block">
            <span class="text-[11px] font-medium" style="color: var(--text-secondary);">Couleur</span>
            <div class="flex items-center gap-2">
              <input
                v-model="carForm.color"
                type="color"
                class="w-10 h-9 rounded-[8px] border cursor-pointer bg-transparent p-0.5 shrink-0"
                style="border-color: var(--border-subtle);"
              />
              <input
                v-model="carForm.color"
                placeholder="#ffffff"
                class="flex-1 h-9 px-3 rounded-[10px] text-xs font-mono border focus:outline-none"
                style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
              />
            </div>
          </label>
        </div>

        <div class="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            @click="showCarModal = false"
            class="h-9 px-3.5 rounded-[10px] text-xs font-semibold border transition hover:opacity-85"
            style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
          >
            Annuler
          </button>
          <button
            type="submit"
            :disabled="saving"
            class="h-9 px-5 rounded-[10px] text-xs font-semibold text-white brand-gradient hover:opacity-90 disabled:opacity-50"
          >
            {{ saving ? 'Enregistrement…' : 'Enregistrer' }}
          </button>
        </div>
      </form>
    </div>

    <!-- Add Provider Modal -->
    <div
      v-if="showProviderModal"
      class="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      @click.self="showProviderModal = false"
    >
      <form
        @submit.prevent="saveProvider"
        class="w-full max-w-md rounded-[16px] border p-5 shadow-panel space-y-4"
        style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
      >
        <div class="flex items-center justify-between">
          <h3 class="font-display font-bold text-sm" style="color: var(--text-primary);">
            Ajouter un fournisseur GPS
          </h3>
          <button
            type="button"
            @click="showProviderModal = false"
            class="w-8 h-8 rounded-[9px] flex items-center justify-center border hover:opacity-80"
            style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-secondary);"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <div class="space-y-3">
          <label class="space-y-1 block">
            <span class="text-[11px] font-medium" style="color: var(--text-secondary);">Nom du fournisseur *</span>
            <input
              v-model="providerForm.name"
              required
              placeholder="ex: Teltonika / Traccar"
              class="w-full h-9 px-3 rounded-[10px] text-xs border focus:outline-none"
              style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
            />
          </label>

          <label class="space-y-1 block">
            <span class="text-[11px] font-medium" style="color: var(--text-secondary);">Domaine / URL *</span>
            <input
              v-model="providerForm.domain"
              required
              placeholder="ex: gps.exemple.tn"
              class="w-full h-9 px-3 rounded-[10px] text-xs border focus:outline-none"
              style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
            />
          </label>

          <label class="space-y-1 block">
            <span class="text-[11px] font-medium" style="color: var(--text-secondary);">URL du logo (optionnel)</span>
            <input
              v-model="providerForm.logoUrl"
              placeholder="https://..."
              class="w-full h-9 px-3 rounded-[10px] text-xs border focus:outline-none"
              style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
            />
          </label>
        </div>

        <div class="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            @click="showProviderModal = false"
            class="h-9 px-3.5 rounded-[10px] text-xs font-semibold border transition hover:opacity-85"
            style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
          >
            Annuler
          </button>
          <button
            type="submit"
            class="h-9 px-5 rounded-[10px] text-xs font-semibold text-white brand-gradient hover:opacity-90"
          >
            Ajouter
          </button>
        </div>
      </form>
    </div>

    <!-- Add / Edit User Modal -->
    <div
      v-if="showUserModal"
      class="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      @click.self="showUserModal = false"
    >
      <form
        @submit.prevent="saveUser"
        class="w-full max-w-md rounded-[16px] border p-5 shadow-panel space-y-4"
        style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
      >
        <div class="flex items-center justify-between">
          <h3 class="font-display font-bold text-sm" style="color: var(--text-primary);">
            {{ editingUserId ? 'Modifier un utilisateur' : 'Ajouter un utilisateur' }}
          </h3>
          <button
            type="button"
            @click="showUserModal = false"
            class="w-8 h-8 rounded-[9px] flex items-center justify-center border hover:opacity-80"
            style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-secondary);"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <div class="space-y-3">
          <label class="space-y-1 block">
            <span class="text-[11px] font-medium" style="color: var(--text-secondary);">Nom complet *</span>
            <input
              v-model="userForm.fullName"
              required
              placeholder="Mohamed Ali"
              class="w-full h-9 px-3 rounded-[10px] text-xs border focus:outline-none"
              style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
            />
          </label>

          <label class="space-y-1 block">
            <span class="text-[11px] font-medium" style="color: var(--text-secondary);">Email *</span>
            <input
              v-model="userForm.email"
              type="email"
              required
              placeholder="user@rental.com"
              class="w-full h-9 px-3 rounded-[10px] text-xs border focus:outline-none"
              style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
            />
          </label>

          <label class="space-y-1 block">
            <span class="text-[11px] font-medium" style="color: var(--text-secondary);">
              {{ editingUserId ? 'Nouveau mot de passe (laisser vide pour conserver)' : 'Mot de passe *' }}
            </span>
            <div class="relative">
              <input
                v-model="userForm.password"
                :type="showUserPassword ? 'text' : 'password'"
                :required="!editingUserId"
                minlength="4"
                placeholder="Minimum 4 caractères"
                class="w-full h-9 pl-3 pr-9 rounded-[10px] text-xs border focus:outline-none"
                style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
              />
              <button
                type="button"
                @click="showUserPassword = !showUserPassword"
                class="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 hover:opacity-80"
                style="color: var(--text-secondary);"
                :aria-label="showUserPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'"
              >
                <EyeOff v-if="showUserPassword" class="w-4 h-4" />
                <Eye v-else class="w-4 h-4" />
              </button>
            </div>
          </label>

          <label class="space-y-1 block">
            <span class="text-[11px] font-medium" style="color: var(--text-secondary);">Rôle</span>
            <select
              v-model="userForm.role"
              class="w-full h-9 px-3 rounded-[10px] text-xs border focus:outline-none"
              style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
            >
              <option value="admin">Administrateur</option>
              <option value="agent">Utilisateur</option>
            </select>
          </label>
        </div>

        <div class="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            @click="showUserModal = false"
            class="h-9 px-3.5 rounded-[10px] text-xs font-semibold border transition hover:opacity-85"
            style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
          >
            Annuler
          </button>
          <button
            type="submit"
            :disabled="saving"
            class="h-9 px-5 rounded-[10px] text-xs font-semibold text-white brand-gradient hover:opacity-90 disabled:opacity-50"
          >
            {{ saving ? 'Enregistrement…' : editingUserId ? 'Enregistrer' : 'Créer' }}
          </button>
        </div>
      </form>
    </div>

    <!-- Delete Confirmation Modal -->
    <div
      v-if="confirmTarget"
      class="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      @click.self="confirmTarget = null"
    >
      <div
        class="w-full max-w-md rounded-[16px] border p-5 shadow-panel space-y-4"
        style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
      >
        <div class="flex items-start gap-3">
          <div class="w-10 h-10 rounded-[12px] bg-[#F43F5E]/15 text-[#F43F5E] flex items-center justify-center shrink-0">
            <AlertTriangle class="w-5 h-5" />
          </div>
          <div class="min-w-0">
            <h3 class="font-display font-bold text-sm" style="color: var(--text-primary);">
              Confirmer la suppression
            </h3>
            <p class="text-xs mt-1" style="color: var(--text-secondary);">
              Voulez-vous vraiment supprimer
              <strong style="color: var(--text-primary);">{{ confirmTarget.label }}</strong> ?
              Cette action est irréversible.
            </p>
          </div>
        </div>

        <div class="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            :disabled="deleting"
            @click="confirmTarget = null"
            class="h-9 px-3.5 rounded-[10px] text-xs font-semibold border transition hover:opacity-85 disabled:opacity-50"
            style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
          >
            Annuler
          </button>
          <button
            type="button"
            :disabled="deleting"
            @click="confirmDelete"
            class="h-9 px-4 rounded-[10px] text-xs font-semibold bg-[#F43F5E] hover:bg-[#e11d48] text-white transition disabled:opacity-50"
          >
            {{ deleting ? 'Suppression…' : 'Supprimer' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { apiClient } from '../api/client';
import { useCarsStore } from '../stores/cars';
import { getCarColor } from '../utils/car-color';
import { CAR_BRANDS, getCarBrandLogoUrl } from '../utils/car-brands';
import HeaderBar from '../components/HeaderBar.vue';
import BrandLogo from '../components/BrandLogo.vue';
import { ArrowLeft, Car, Users, Radio, Plus, Pencil, Trash2, RefreshCw, X, Search, AlertTriangle, LayoutGrid, List, Eye, EyeOff, Shield, User as UserIcon } from 'lucide-vue-next';

const carsStore = useCarsStore();
const activeTab = ref<'cars' | 'users' | 'system'>('cars');
const carsViewMode = ref<'grid' | 'lines'>('grid');
const usersViewMode = ref<'grid' | 'lines'>('grid');
const carSearch = ref('');
const saving = ref(false);
const deleting = ref(false);
const polling = ref(false);
const feedback = ref<{ type: 'ok' | 'error'; text: string } | null>(null);
const confirmTarget = ref<{ type: 'car' | 'user'; id: string; label: string } | null>(null);

const tabs = [
  { key: 'cars' as const, label: 'Véhicules', icon: Car },
  { key: 'users' as const, label: 'Utilisateurs', icon: Users },
  { key: 'system' as const, label: 'Système GPS', icon: Radio },
];

const adminCars = ref<any[]>([]);
const adminUsers = ref<any[]>([]);
const systemStatus = ref<any>(null);

const filteredAdminCars = computed(() => {
  const q = carSearch.value.trim().toLowerCase();
  if (!q) return adminCars.value;
  return adminCars.value.filter(
    (c) =>
      String(c.plate || '').toLowerCase().includes(q) ||
      String(c.brand || '').toLowerCase().includes(q) ||
      String(c.model || '').toLowerCase().includes(q) ||
      String(c.gpsImei || '').toLowerCase().includes(q),
  );
});

const activeProvidersCount = computed(() => {
  if (!systemStatus.value) return 0;
  return (systemStatus.value.traci?.running ? 1 : 0) + (systemStatus.value.winnou?.running ? 1 : 0);
});

const customProviders = ref<Array<{ key: string; name: string; domain: string; logoUrl: string }>>(
  JSON.parse(localStorage.getItem('autotrack_custom_providers') || '[]'),
);
const showProviderModal = ref(false);
const providerForm = ref({ name: '', domain: '', logoUrl: '' });

function openNewProviderModal() {
  providerForm.value = { name: '', domain: '', logoUrl: '' };
  showProviderModal.value = true;
}

function saveProvider() {
  const name = providerForm.value.name.trim();
  const domain = providerForm.value.domain.trim();
  if (!name || !domain) return;
  const key = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const logoUrl =
    providerForm.value.logoUrl.trim() ||
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
  customProviders.value.push({ key, name, domain, logoUrl });
  localStorage.setItem('autotrack_custom_providers', JSON.stringify(customProviders.value));
  showProviderModal.value = false;
  feedback.value = { type: 'ok', text: `Fournisseur ${name} ajouté` };
}

const providerLogoErrors = ref<Record<string, boolean>>({});
const providerCards = computed(() => {
  if (!systemStatus.value) return [];
  const base = [
    {
      key: 'traci',
      name: 'Traci.tn',
      domain: 'traci.tn',
      logoUrl: 'https://www.google.com/s2/favicons?domain=traci.tn&sz=128',
      gradient: 'linear-gradient(135deg, #0284C7 0%, #0369A1 100%)',
      accent: '#0284C7',
      data: systemStatus.value.traci,
    },
    {
      key: 'winnou',
      name: 'Winnou.tn',
      domain: 'winnou.tn',
      logoUrl: 'https://play-lh.googleusercontent.com/UCtc7LqDmpww-_UBMbGCxYw-7B5PPBQI_4BiTvuxf-zXp7iAZcUBfTSkMqyoDs99uKFGsqMYFHkP9VmKlCaC',
      gradient: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
      accent: '#059669',
      data: systemStatus.value.winnou,
    },
  ];
  for (const cp of customProviders.value) {
    base.push({
      key: cp.key,
      name: cp.name,
      domain: cp.domain,
      logoUrl: cp.logoUrl,
      gradient: 'linear-gradient(135deg, #6366F1 0%, #4F46E5 100%)',
      accent: '#6366F1',
      data: { running: false, status: { matchedCount: 0, totalCount: 0, lastSuccessAt: null, lastError: null } },
    });
  }
  return base;
});

const showCarModal = ref(false);
const editingCarId = ref<string | null>(null);
const carForm = ref({
  plate: '',
  brand: '',
  model: '',
  gpsImei: '',
  gpsProvider: '',
  color: '#ffffff',
});

const showUserModal = ref(false);
const showUserPassword = ref(false);
const editingUserId = ref<string | null>(null);
const userForm = ref({
  fullName: '',
  email: '',
  password: '',
  role: 'agent',
});

function openNewUserModal() {
  editingUserId.value = null;
  showUserPassword.value = false;
  userForm.value = { fullName: '', email: '', password: '', role: 'agent' };
  showUserModal.value = true;
}

function openEditUserModal(u: any) {
  editingUserId.value = u.id;
  showUserPassword.value = false;
  userForm.value = {
    fullName: u.fullName || '',
    email: u.email || '',
    password: '',
    role: u.role === 'admin' ? 'admin' : 'agent',
  };
  showUserModal.value = true;
}

async function loadAll() {
  try {
    const [carsRes, usersRes, statusRes] = await Promise.all([
      apiClient.get('/admin/cars'),
      apiClient.get('/admin/users'),
      apiClient.get('/admin/status'),
    ]);
    adminCars.value = carsRes.data;
    adminUsers.value = usersRes.data;
    systemStatus.value = statusRes.data;
  } catch (err: any) {
    feedback.value = { type: 'error', text: err.response?.data?.message || 'Erreur de chargement console' };
  }
}

onMounted(loadAll);

function openNewCarModal() {
  editingCarId.value = null;
  carForm.value = { plate: '', brand: '', model: '', gpsImei: '', gpsProvider: '', color: '#ffffff' };
  showCarModal.value = true;
}

function openEditCarForm(car: any) {
  editingCarId.value = car.id;
  carForm.value = {
    plate: car.plate || '',
    brand: car.brand || '',
    model: car.model || '',
    gpsImei: car.gpsImei || '',
    gpsProvider: car.gpsProvider || '',
    color: car.color || '#ffffff',
  };
  showCarModal.value = true;
}

async function saveCar() {
  saving.value = true;
  feedback.value = null;
  try {
    if (editingCarId.value) {
      await apiClient.patch(`/admin/cars/${editingCarId.value}`, carForm.value);
      feedback.value = { type: 'ok', text: 'Véhicule mis à jour' };
    } else {
      await apiClient.post('/admin/cars', carForm.value);
      feedback.value = { type: 'ok', text: 'Véhicule ajouté' };
    }
    showCarModal.value = false;
    await Promise.all([loadAll(), carsStore.fetchCars()]);
  } catch (err: any) {
    feedback.value = { type: 'error', text: err.response?.data?.message || 'Erreur lors de la sauvegarde' };
  } finally {
    saving.value = false;
  }
}

function askDeleteCar(car: any) {
  confirmTarget.value = {
    type: 'car',
    id: car.id,
    label: `${car.brand} ${car.model} (${car.plate})`,
  };
}

function askDeleteUser(user: any) {
  confirmTarget.value = {
    type: 'user',
    id: user.id,
    label: `${user.fullName} (${user.email})`,
  };
}

async function confirmDelete() {
  if (!confirmTarget.value) return;
  deleting.value = true;
  const target = confirmTarget.value;
  try {
    if (target.type === 'car') {
      await apiClient.delete(`/admin/cars/${target.id}`);
      feedback.value = { type: 'ok', text: 'Véhicule supprimé' };
      await Promise.all([loadAll(), carsStore.fetchCars()]);
    } else {
      await apiClient.delete(`/admin/users/${target.id}`);
      feedback.value = { type: 'ok', text: 'Utilisateur supprimé' };
      await loadAll();
    }
    confirmTarget.value = null;
  } catch (err: any) {
    feedback.value = { type: 'error', text: err.response?.data?.message || 'Erreur de suppression' };
  } finally {
    deleting.value = false;
  }
}

async function saveUser() {
  saving.value = true;
  feedback.value = null;
  try {
    if (editingUserId.value) {
      const payload: Record<string, any> = {
        fullName: userForm.value.fullName,
        email: userForm.value.email,
        role: userForm.value.role,
      };
      if (userForm.value.password) {
        payload.password = userForm.value.password;
      }
      await apiClient.patch(`/admin/users/${editingUserId.value}`, payload);
      feedback.value = { type: 'ok', text: 'Utilisateur mis à jour' };
    } else {
      await apiClient.post('/admin/users', userForm.value);
      feedback.value = { type: 'ok', text: 'Utilisateur créé' };
    }
    showUserModal.value = false;
    await loadAll();
  } catch (err: any) {
    feedback.value = { type: 'error', text: err.response?.data?.message || 'Erreur lors de la sauvegarde' };
  } finally {
    saving.value = false;
  }
}

async function forcePoll() {
  polling.value = true;
  try {
    const res = await apiClient.post('/admin/poll-now');
    systemStatus.value = res.data;
    await carsStore.fetchCars();
    feedback.value = { type: 'ok', text: 'Poll GPS exécuté' };
  } catch (err: any) {
    feedback.value = { type: 'error', text: err.response?.data?.message || 'Erreur poll GPS' };
  } finally {
    polling.value = false;
  }
}

function roleLabel(role: string): string {
  return role === 'admin' ? 'Administrateur' : 'Utilisateur';
}
</script>
