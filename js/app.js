// Hauptsteuerung für die Filmabend-App.

import {
  FIT_LEVELS,
  MOOD_OPTIONS,
  TYPE_LABELS,
  buildTasteProfileText,
  computeTabCounts,
  deleteItem,
  filterItems,
  formatRating,
  getBalanceMeta,
  getQuickDecisionMatches,
  getSeenByOneMeta,
  getUniqueRecommenders,
  getVerdictMeta,
  markWatched,
  pickRandomItem,
  promoteIdeaToPersonal,
  pruneShortlist,
  sortItems,
  toggleShortlistId,
  unmarkWatched,
  upsertItem
} from "./logic.js";
import {
  exportDatasetJson,
  loadGithubConfig,
  loadInitialData,
  loadShortlist,
  loadTheme,
  parseImportedJson,
  persistData,
  pullFromGithub,
  pushToGithub,
  resetToCuratedDefaults,
  saveGithubConfig,
  saveShortlist,
  saveTheme
} from "./store.js";
import {
  renderBalanceOptions,
  renderCard,
  renderCardsGrid,
  renderMoodCheckboxes,
  renderPosterMarkup,
  renderQuickChips,
  renderQuickResultCards,
  renderRatingHeartsSvg,
  renderRecommenderOptions,
  renderShortlistThumbs,
  renderVerdictOptions,
  renderVerdictPreview
} from "./ui.js";

const ICON_SUN = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M12 2.5v2.3M12 19.2v2.3M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.3M19.2 12h2.3M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>`;
const ICON_MOON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 14.8A8.2 8.2 0 1 1 9.2 3.8a6.6 6.6 0 0 0 11 11Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const state = {
  data: { version: 1, items: [] },
  mode: "browser",
  shortlist: [],
  filters: {
    tab: "open",
    mood: "all",
    type: "all",
    recommender: "all",
    search: ""
  },
  quick: {
    time: "any",
    vibe: "any",
    freeOnly: false,
    includeIdeas: false,
    shownIds: []
  },
  lastRandomId: null,
  ratingTargetId: null,
  spaceOpen: false,
  spaceLayers: { open: true, ideas: true, watched: true, avoid: false },
  spaceActivePreset: "overview"
};

let spaceController = null;
let spaceInitPromise = null;

const els = {
  masthead: document.getElementById("masthead"),
  themeToggleBtn: document.getElementById("theme-toggle-btn"),
  themeColorMeta: document.getElementById("theme-color-meta"),
  syncBtn: document.getElementById("sync-btn"),
  addBtn: document.getElementById("add-btn"),
  tabBtns: Array.from(document.querySelectorAll(".tab-link")),
  countOpen: document.getElementById("count-open"),
  countIdeas: document.getElementById("count-ideas"),
  countWatched: document.getElementById("count-watched"),
  countAvoid: document.getElementById("count-avoid"),
  moodChips: document.getElementById("mood-chips"),
  typeFilter: document.getElementById("type-filter"),
  recommenderFilter: document.getElementById("recommender-filter"),
  searchInput: document.getElementById("search-input"),
  quickBtn: document.getElementById("quick-btn"),
  quickBtnMobile: document.getElementById("quick-btn-mobile"),
  spaceBtn: document.getElementById("space-btn"),
  spaceBtnMobile: document.getElementById("space-btn-mobile"),
  randomBtn: document.getElementById("random-btn"),
  randomBtnMobile: document.getElementById("random-btn-mobile"),
  shortlistBar: document.getElementById("shortlist-bar"),
  shortlistThumbs: document.getElementById("shortlist-thumbs"),
  shortlistCount: document.getElementById("shortlist-count"),
  shortlistOpenBtn: document.getElementById("shortlist-open-btn"),
  shortlistClearBtn: document.getElementById("shortlist-clear-btn"),
  ideasInfoBanner: document.getElementById("ideas-info-banner"),
  watchedProfileBanner: document.getElementById("watched-profile-banner"),
  exportProfileBtn: document.getElementById("export-profile-btn"),
  resultsSummary: document.getElementById("results-summary"),
  resetFiltersBtn: document.getElementById("reset-filters-btn"),
  cardsGrid: document.getElementById("cards-grid"),

  randomDialog: document.getElementById("random-dialog"),
  randomDialogBody: document.getElementById("random-dialog-body"),
  randomTrailerLink: document.getElementById("random-trailer-link"),
  rerollBtn: document.getElementById("reroll-btn"),

  rateDialog: document.getElementById("rate-dialog"),
  rateForm: document.getElementById("rate-form"),
  rateMovieName: document.getElementById("rate-movie-name"),
  verdictPreview: document.getElementById("verdict-preview"),
  verdictOptions: document.getElementById("verdict-options"),
  verdictBalanceOptions: document.getElementById("verdict-balance-options"),
  rateNoteInput: document.getElementById("rate-note-input"),

  editDialog: document.getElementById("edit-dialog"),
  editForm: document.getElementById("edit-form"),
  editDialogTitle: document.getElementById("edit-dialog-title"),
  editId: document.getElementById("edit-id"),
  editTitle: document.getElementById("edit-title"),
  editOriginalTitle: document.getElementById("edit-original-title"),
  editType: document.getElementById("edit-type"),
  editYear: document.getElementById("edit-year"),
  editRuntimeMinutes: document.getElementById("edit-runtime-minutes"),
  editRuntimeLabel: document.getElementById("edit-runtime-label"),
  editMoodBoxes: document.getElementById("edit-mood-boxes"),
  editFit: document.getElementById("edit-fit"),
  editFreeSource: document.getElementById("edit-free-source"),
  editFitReason: document.getElementById("edit-fit-reason"),
  editSummary: document.getElementById("edit-summary"),
  editSourceCategory: document.getElementById("edit-source-category"),
  editRecommendedBy: document.getElementById("edit-recommended-by"),
  editRecNote: document.getElementById("edit-rec-note"),
  editSeenByOne: document.getElementById("edit-seen-by-one"),
  editSeenByOneNote: document.getElementById("edit-seen-by-one-note"),
  editTrailerUrl: document.getElementById("edit-trailer-url"),
  editPosterUrl: document.getElementById("edit-poster-url"),
  editDeleteBtn: document.getElementById("edit-delete-btn"),

  syncDialog: document.getElementById("sync-dialog"),
  storageStatusBox: document.getElementById("storage-status-box"),
  exportJsonBtn: document.getElementById("export-json-btn"),
  importJsonInput: document.getElementById("import-json-input"),
  githubSyncForm: document.getElementById("github-sync-form"),
  ghOwner: document.getElementById("gh-owner"),
  ghRepo: document.getElementById("gh-repo"),
  ghBranch: document.getElementById("gh-branch"),
  ghToken: document.getElementById("gh-token"),
  ghPullBtn: document.getElementById("gh-pull-btn"),
  ghPushBtn: document.getElementById("gh-push-btn"),
  ghSyncFeedback: document.getElementById("gh-sync-feedback"),
  syncExportProfileBtn: document.getElementById("sync-export-profile-btn"),
  resetDefaultBtn: document.getElementById("reset-default-btn"),

  quickDialog: document.getElementById("quick-dialog"),
  quickTimePills: document.getElementById("quick-time-pills"),
  quickVibePills: document.getElementById("quick-vibe-pills"),
  quickFreeOnly: document.getElementById("quick-free-only"),
  quickIncludeIdeas: document.getElementById("quick-include-ideas"),
  quickResultsMeta: document.getElementById("quick-results-meta"),
  quickResultsList: document.getElementById("quick-results-list"),
  quickRerollBtn: document.getElementById("quick-reroll-btn"),

  shortlistDialog: document.getElementById("shortlist-dialog"),
  shortlistDialogBody: document.getElementById("shortlist-dialog-body"),
  shortlistDialogClearBtn: document.getElementById("shortlist-dialog-clear-btn"),
  shortlistRandomBtn: document.getElementById("shortlist-random-btn"),

  profileDialog: document.getElementById("profile-dialog"),
  profileExportText: document.getElementById("profile-export-text"),
  profileCopyBtn: document.getElementById("profile-copy-btn"),

  spaceView: document.getElementById("space-view"),
  spaceCanvasHost: document.getElementById("space-canvas-host"),
  spaceStatus: document.getElementById("space-status"),
  spaceTooltip: document.getElementById("space-tooltip"),
  spaceCloseBtn: document.getElementById("space-close-btn"),
  spaceLayerToggles: document.getElementById("space-layer-toggles"),
  spaceJumpSelect: document.getElementById("space-jump-select"),
  spacePresets: document.getElementById("space-presets"),
  spaceInspector: document.getElementById("space-inspector"),
  spaceInspectorTitle: document.getElementById("space-inspector-title"),
  spaceInspectorBody: document.getElementById("space-inspector-body"),
  spaceInspectorClose: document.getElementById("space-inspector-close"),

  toast: document.getElementById("toast")
};

let toastTimer = null;

function showToast(message) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 2800);
}

function applyTheme(theme) {
  const next = theme === "light" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  els.themeToggleBtn.innerHTML = next === "light" ? ICON_MOON : ICON_SUN;
  els.themeToggleBtn.title = next === "light" ? "Dunkles Design aktivieren" : "Helles Design aktivieren";
  els.themeColorMeta.setAttribute("content", next === "light" ? "#f7f8f7" : "#0c1317");
  saveTheme(next);
  if (spaceController) spaceController.setTheme(next);
}

function updateMastheadScroll() {
  if (!els.masthead) return;
  els.masthead.classList.toggle("is-scrolled", window.scrollY > 4);
}

function getFilteredSortedItems() {
  const filtered = filterItems(state.data.items, state.filters);
  return sortItems(filtered, state.filters.tab);
}

function hasActiveFilters() {
  return (
    state.filters.mood !== "all" ||
    state.filters.type !== "all" ||
    state.filters.recommender !== "all" ||
    state.filters.search.trim() !== ""
  );
}

function getShortlistItems() {
  const byId = new Map(state.data.items.map((i) => [i.id, i]));
  return state.shortlist.map((id) => byId.get(id)).filter((i) => i && !i.watched);
}

function renderAll() {
  state.shortlist = pruneShortlist(state.shortlist, state.data.items);
  saveShortlist(state.shortlist);

  const counts = computeTabCounts(state.data.items);
  els.countOpen.textContent = String(counts.open);
  els.countIdeas.textContent = String(counts.ideas);
  els.countWatched.textContent = String(counts.watched);
  els.countAvoid.textContent = String(counts.avoid);

  for (const btn of els.tabBtns) {
    btn.classList.toggle("is-active", btn.dataset.tab === state.filters.tab);
  }

  renderQuickChips(els.moodChips, state.filters.mood);
  renderRecommenderOptions(
    els.recommenderFilter,
    getUniqueRecommenders(state.data.items),
    state.filters.recommender
  );

  const shortlistItems = getShortlistItems();
  els.shortlistBar.hidden = shortlistItems.length === 0;
  els.shortlistCount.textContent = String(shortlistItems.length);
  renderShortlistThumbs(els.shortlistThumbs, shortlistItems);

  els.ideasInfoBanner.hidden = state.filters.tab !== "ideas";
  els.watchedProfileBanner.hidden = state.filters.tab !== "watched";

  const visible = getFilteredSortedItems();
  renderCardsGrid(els.cardsGrid, visible, state.filters.tab, state.shortlist);

  const label = visible.length === 1 ? "1 Titel" : `${visible.length} Titel`;
  els.resultsSummary.textContent = label;
  els.resetFiltersBtn.hidden = !hasActiveFilters();
  els.randomBtn.disabled = visible.length === 0;
  if (els.randomBtnMobile) els.randomBtnMobile.disabled = visible.length === 0;
  syncSpaceViewIfActive();
}

function escapeSpaceHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderSpaceJumpOptions() {
  if (!els.spaceJumpSelect) return;
  const sorted = [...state.data.items].sort((a, b) => (a.title || "").localeCompare(b.title || "", "de"));
  const currentVal = spaceController?.getSelectedId?.() || "";
  els.spaceJumpSelect.innerHTML = [
    `<option value="">Titel anfliegen…</option>`,
    ...sorted.map(
      (item) =>
        `<option value="${escapeSpaceHtml(item.id)}" ${item.id === currentVal ? "selected" : ""}>${escapeSpaceHtml(item.title)}</option>`
    )
  ].join("");
}

function renderSpaceInspector(node, neighbors = []) {
  if (!node || !node.item) {
    els.spaceInspector.hidden = true;
    return;
  }
  const item = node.item;
  const fit = FIT_LEVELS[item.fit] || FIT_LEVELS.medium;
  const typeLabel = TYPE_LABELS[item.type] || "Film";
  const moods = Array.isArray(item.moodLabels) ? item.moodLabels : [];
  const verdict = item.watched ? getVerdictMeta(item.jointRating) : null;
  const balanceMeta = item.watched ? getBalanceMeta(item.jointBalance) : null;
  const seenMeta = !item.watched ? getSeenByOneMeta(item.seenByOne) : null;
  const isPinned = state.shortlist.includes(item.id);
  const trailerUrl =
    item.trailerUrl && item.trailerUrl.trim()
      ? item.trailerUrl.trim()
      : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${item.title} Trailer Deutsch`)}`;

  const metaParts = [
    `<span class="meta-runtime">${escapeSpaceHtml(item.runtimeLabel || "k. A.")}</span>`,
    `<span>${escapeSpaceHtml(typeLabel)}</span>`,
    `<span class="meta-fit-${fit.id}">${escapeSpaceHtml(fit.label)}</span>`,
    item.freeSource ? `<span class="meta-free">${escapeSpaceHtml(item.freeSource)}</span>` : "",
    seenMeta && seenMeta.shortLabel ? `<span class="meta-seen-one">${escapeSpaceHtml(seenMeta.shortLabel)}</span>` : ""
  ]
    .filter(Boolean)
    .join(`<span class="meta-dot" aria-hidden="true">·</span>`);

  const verdictHtml = item.watched
    ? `
      <div class="verdict-section">
        <div class="verdict-row">
          ${verdict ? `${renderRatingHeartsSvg(verdict.rating)}<span class="verdict-score">${escapeSpaceHtml(formatRating(verdict.rating))}/5</span>` : ""}
          ${balanceMeta && balanceMeta.shortLabel ? `<span class="verdict-balance-text">${escapeSpaceHtml(balanceMeta.shortLabel)}</span>` : ""}
        </div>
        ${item.jointNote ? `<p class="verdict-quote">„${escapeSpaceHtml(item.jointNote)}“</p>` : ""}
      </div>
    `
    : "";

  const neighborsHtml =
    neighbors.length > 0
      ? `
        <div class="space-neighbors-block">
          <h3 class="space-neighbors-title">Ähnliche Titel direkt daneben</h3>
          <div class="space-neighbor-list">
            ${neighbors
              .map(
                (nb) => `
                  <button type="button" class="space-neighbor-btn" data-space-fly="${escapeSpaceHtml(nb.id)}">
                    <span class="space-neighbor-main">
                      <span class="space-neighbor-name">${escapeSpaceHtml(nb.item.title)}</span>
                      <span class="space-neighbor-reason">${escapeSpaceHtml(nb.reasons.join(" · "))}</span>
                    </span>
                    <span class="space-neighbor-score">${Math.round(nb.score * 100)}%</span>
                  </button>
                `
              )
              .join("")}
          </div>
        </div>
      `
      : "";

  els.spaceInspectorTitle.textContent = item.year ? `${item.title} (${item.year})` : item.title;
  els.spaceInspectorBody.innerHTML = `
    <div class="space-insp-top">
      ${renderPosterMarkup(item)}
      <div class="space-insp-meta">
        <div class="screening-meta">${metaParts}</div>
        ${moods.length > 0 ? `<div class="screening-moods">${escapeSpaceHtml(moods.join(", "))}</div>` : ""}
        <div class="screening-source">Empfohlen von <strong>${escapeSpaceHtml(item.recommendedBy || "Selbst notiert")}</strong></div>
      </div>
    </div>
    <p class="screening-summary">${escapeSpaceHtml(item.summary || "")}</p>
    ${!item.watched && item.seenByOneNote ? `<p class="screening-seen-note">${escapeSpaceHtml(item.seenByOneNote)}</p>` : ""}
    ${verdictHtml}
    <div class="screening-actions">
      <a class="text-action text-action-accent" href="${escapeSpaceHtml(trailerUrl)}" target="_blank" rel="noopener noreferrer">▶ Trailer (DE)</a>
      ${
        !item.watched
          ? `<button type="button" class="text-action ${isPinned ? "text-action-active" : ""}" data-space-action="pin" data-id="${escapeSpaceHtml(item.id)}">${isPinned ? "Gemerkt" : "Merken"}</button>`
          : ""
      }
      ${
        !item.watched && item.sourceCategory === "external"
          ? `<button type="button" class="text-action text-action-active" data-space-action="promote" data-id="${escapeSpaceHtml(item.id)}">Übernehmen</button>`
          : ""
      }
      <button type="button" class="text-action" data-space-action="rate" data-id="${escapeSpaceHtml(item.id)}">${item.watched ? "Urteil ändern" : "Gesehen"}</button>
    </div>
    ${neighborsHtml}
  `;
  els.spaceInspector.hidden = false;
  if (els.spaceJumpSelect) els.spaceJumpSelect.value = item.id;
}

function handleSpaceHover(node, clientX, clientY) {
  if (!node || !state.spaceOpen) {
    els.spaceTooltip.hidden = true;
    return;
  }
  const item = node.item;
  const ratingText = item.watched && item.jointRating ? ` · ♥ ${formatRating(item.jointRating)}/5` : "";
  els.spaceTooltip.innerHTML = `<strong>${escapeSpaceHtml(item.title)}</strong><span>${escapeSpaceHtml(item.runtimeLabel || "")}${escapeSpaceHtml(ratingText)}</span>`;
  els.spaceTooltip.hidden = false;
  const x = Math.min(window.innerWidth - 270, clientX + 14);
  const y = Math.min(window.innerHeight - 80, clientY + 14);
  els.spaceTooltip.style.left = `${Math.max(12, x)}px`;
  els.spaceTooltip.style.top = `${Math.max(12, y)}px`;
}

function syncSpaceViewIfActive() {
  renderSpaceJumpOptions();
  if (!spaceController) return;
  const prevSelected = spaceController.getSelectedId();
  spaceController.setItems(state.data.items, state.spaceLayers);
  if (prevSelected && state.spaceOpen) {
    const node = spaceController.getNodes().find((n) => n.id === prevSelected);
    if (node) {
      renderSpaceInspector(node, spaceController.getVisibleNeighbors(prevSelected));
    } else {
      els.spaceInspector.hidden = true;
    }
  }
}

async function ensureSpaceController() {
  if (spaceController) return spaceController;
  if (spaceInitPromise) return spaceInitPromise;

  els.spaceStatus.textContent = "Lade 3D-Raum…";
  els.spaceStatus.hidden = false;

  spaceInitPromise = (async () => {
    try {
      const { createMovieSpaceController } = await import("./space-scene.js");
      const currentTheme = document.documentElement.getAttribute("data-theme") || "dark";
      const ctrl = createMovieSpaceController({
        container: els.spaceCanvasHost,
        theme: currentTheme,
        onSelect: (node, neighbors) => renderSpaceInspector(node, neighbors),
        onHover: handleSpaceHover
      });
      ctrl.setItems(state.data.items, state.spaceLayers);
      spaceController = ctrl;
      els.spaceStatus.hidden = true;
      return ctrl;
    } catch (err) {
      els.spaceStatus.textContent =
        err?.message || "Der 3D-Raum konnte nicht geladen werden (WebGL oder Internetverbindung prüfen).";
      els.spaceStatus.hidden = false;
      spaceInitPromise = null;
      return null;
    }
  })();

  return spaceInitPromise;
}

async function openSpaceView() {
  state.spaceOpen = true;
  els.spaceView.hidden = false;
  document.body.classList.add("space-open");
  renderSpaceJumpOptions();
  const ctrl = await ensureSpaceController();
  if (ctrl && state.spaceOpen) {
    ctrl.setLayers(state.spaceLayers);
    ctrl.resume();
  }
}

function closeSpaceView() {
  state.spaceOpen = false;
  els.spaceView.hidden = true;
  els.spaceTooltip.hidden = true;
  els.spaceInspector.hidden = true;
  document.body.classList.remove("space-open");
  if (spaceController) {
    spaceController.clearSelection();
    spaceController.pause();
  }
}

function renderShortlistDialog() {
  const items = getShortlistItems();
  if (items.length === 0) {
    els.shortlistDialogBody.innerHTML = `<div class="empty-state"><h3>Shortlist leer</h3><p>Merkt euch im Programm einfach 2 bis 3 spannende Filme für heute Abend.</p></div>`;
    els.shortlistRandomBtn.disabled = true;
    return;
  }
  els.shortlistDialogBody.innerHTML = items
    .map((item) => renderCard(item, { shortlistIds: state.shortlist, inShortlistDialog: true }))
    .join("");
  els.shortlistRandomBtn.disabled = items.length < 2;
}

function renderQuickDialogResults() {
  for (const btn of els.quickTimePills.querySelectorAll("[data-quick-time]")) {
    btn.classList.toggle("is-active", btn.dataset.quickTime === state.quick.time);
  }
  for (const btn of els.quickVibePills.querySelectorAll("[data-quick-vibe]")) {
    btn.classList.toggle("is-active", btn.dataset.quickVibe === state.quick.vibe);
  }
  els.quickFreeOnly.checked = state.quick.freeOnly;
  els.quickIncludeIdeas.checked = state.quick.includeIdeas;

  const { top, total, wrappedAround } = getQuickDecisionMatches(state.data.items, {
    time: state.quick.time,
    vibe: state.quick.vibe,
    freeOnly: state.quick.freeOnly,
    includeIdeas: state.quick.includeIdeas,
    excludeIds: state.quick.shownIds
  });

  if (wrappedAround) {
    state.quick.shownIds = [];
  }

  els.quickResultsMeta.textContent =
    total === 0
      ? "0 passende Titel"
      : total <= 3
      ? `${total} passende Titel`
      : `Top ${top.length} von ${total} passenden Titeln`;
  els.quickRerollBtn.disabled = total <= 3;

  renderQuickResultCards(els.quickResultsList, top, state.shortlist);
  return top;
}

function openQuickDialog() {
  state.quick.shownIds = [];
  renderQuickDialogResults();
  els.quickDialog.showModal();
}

function openShortlistDialog() {
  renderShortlistDialog();
  els.shortlistDialog.showModal();
}

async function exportTasteProfile() {
  const text = buildTasteProfileText(state.data.items);
  els.profileExportText.value = text;
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      showToast("Geschmacksprofil in die Zwischenablage kopiert.");
      return;
    } catch {
      // Fallback-Dialog öffnen
    }
  }
  els.profileDialog.showModal();
  els.profileExportText.focus();
  els.profileExportText.select();
}

function togglePin(id) {
  state.shortlist = pruneShortlist(toggleShortlistId(state.shortlist, id), state.data.items);
  saveShortlist(state.shortlist);
  const pinned = state.shortlist.includes(id);
  renderAll();
  if (els.shortlistDialog.open) renderShortlistDialog();
  if (els.quickDialog.open) {
    const currentQuickIds = Array.from(
      els.quickResultsList.querySelectorAll("[data-id]")
    ).map((el) => el.dataset.id);
    const byId = new Map(state.data.items.map((i) => [i.id, i]));
    renderQuickResultCards(
      els.quickResultsList,
      currentQuickIds.map((qid) => byId.get(qid)).filter(Boolean),
      state.shortlist
    );
  }
  showToast(pinned ? "Für heute gemerkt." : "Von Shortlist entfernt.");
}

async function saveAndRender(toastMsg) {
  try {
    await persistData(state.data, state.mode);
    renderAll();
    if (toastMsg) showToast(toastMsg);
  } catch (err) {
    renderAll();
    showToast(err.message || "Speichern fehlgeschlagen.");
  }
}

function openRandomSuggestion() {
  const visible = getFilteredSortedItems();
  const unseenPool = visible.filter((item) => !item.seenByOne);
  const pool = unseenPool.length > 0 ? unseenPool : visible;
  const picked = pickRandomItem(pool, state.lastRandomId);
  if (!picked) {
    showToast("Keine passenden Titel im aktuellen Filter.");
    return;
  }
  state.lastRandomId = picked.id;
  els.randomDialogBody.innerHTML = renderCard(picked, { compactForModal: true });
  const trailer =
    picked.trailerUrl && picked.trailerUrl.trim()
      ? picked.trailerUrl.trim()
      : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${picked.title} Trailer Deutsch`)}`;
  els.randomTrailerLink.href = trailer;
  if (!els.randomDialog.open) els.randomDialog.showModal();
}

function openRateDialog(id) {
  const item = state.data.items.find((i) => i.id === id);
  if (!item) return;
  state.ratingTargetId = id;
  els.rateMovieName.textContent = item.title;
  const initialRating = item.jointRating ?? 3.5;
  const initialBalance = item.jointBalance || "both";
  renderVerdictPreview(els.verdictPreview, initialRating);
  renderVerdictOptions(els.verdictOptions, initialRating);
  renderBalanceOptions(els.verdictBalanceOptions, initialBalance);
  els.rateNoteInput.value = item.jointNote || "";
  els.rateDialog.showModal();
}

function openEditDialog(id = null) {
  const item = id ? state.data.items.find((i) => i.id === id) : null;
  if (item) {
    els.editDialogTitle.textContent = `${item.title} bearbeiten`;
    els.editId.value = item.id;
    els.editTitle.value = item.title || "";
    els.editOriginalTitle.value = item.originalTitle || "";
    els.editType.value = item.type || "film";
    els.editYear.value = item.year || "";
    els.editRuntimeMinutes.value = item.runtimeMinutes ?? "";
    els.editRuntimeLabel.value = item.runtimeLabel || "";
    renderMoodCheckboxes(els.editMoodBoxes, item.moods || []);
    els.editFit.value = item.fit || "high";
    els.editFreeSource.value = item.freeSource || "";
    els.editFitReason.value = item.fitReason || "";
    els.editSummary.value = item.summary || "";
    els.editSourceCategory.value = item.sourceCategory === "external" ? "external" : "personal";
    els.editRecommendedBy.value = item.recommendedBy || "Selbst notiert";
    els.editRecNote.value = item.recommendationNote || "";
    els.editSeenByOne.value = item.seenByOne || "";
    els.editSeenByOneNote.value = item.seenByOneNote || "";
    els.editTrailerUrl.value = item.trailerUrl || "";
    els.editPosterUrl.value = item.posterUrl || "";
    els.editDeleteBtn.hidden = false;
  } else {
    els.editDialogTitle.textContent = "Neuen Titel hinzufügen";
    els.editForm.reset();
    els.editId.value = "";
    els.editType.value = "film";
    els.editFit.value = "high";
    els.editSourceCategory.value = state.filters.tab === "ideas" ? "external" : "personal";
    els.editRecommendedBy.value = state.filters.tab === "ideas" ? "KI-Empfehlung" : "Selbst notiert";
    els.editSeenByOne.value = "";
    els.editSeenByOneNote.value = "";
    renderMoodCheckboxes(els.editMoodBoxes, ["witzig-clever"]);
    els.editDeleteBtn.hidden = true;
  }
  els.editDialog.showModal();
}

function openSyncDialog() {
  const modeText =
    state.mode === "local-server"
      ? "<strong>Aktiv: Lokaler WLAN-Server.</strong> Änderungen werden direkt in <code>data/movies.json</code> auf deinem Mac gespeichert."
      : "<strong>Aktiv: Browser-Speicher.</strong> Änderungen sind lokal auf diesem Gerät gespeichert. Für den Abgleich zwischen Geräten nutzt ihr Backup Export/Import oder GitHub-Sync.";
  els.storageStatusBox.innerHTML = modeText;

  const cfg = loadGithubConfig();
  els.ghOwner.value = cfg.owner || "";
  els.ghRepo.value = cfg.repo || "";
  els.ghBranch.value = cfg.branch || "main";
  els.ghToken.value = cfg.token || "";
  els.ghSyncFeedback.textContent = "";
  els.syncDialog.showModal();
}

function bindEvents() {
  window.addEventListener("scroll", updateMastheadScroll, { passive: true });

  els.themeToggleBtn.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    applyTheme(current === "dark" ? "light" : "dark");
  });

  els.addBtn.addEventListener("click", () => openEditDialog(null));
  els.syncBtn.addEventListener("click", openSyncDialog);
  els.quickBtn.addEventListener("click", openQuickDialog);
  if (els.quickBtnMobile) els.quickBtnMobile.addEventListener("click", openQuickDialog);
  if (els.spaceBtn) els.spaceBtn.addEventListener("click", openSpaceView);
  if (els.spaceBtnMobile) els.spaceBtnMobile.addEventListener("click", openSpaceView);
  if (els.spaceCloseBtn) els.spaceCloseBtn.addEventListener("click", closeSpaceView);
  if (els.spaceInspectorClose) {
    els.spaceInspectorClose.addEventListener("click", () => {
      els.spaceInspector.hidden = true;
      spaceController?.clearSelection();
    });
  }

  if (els.spaceLayerToggles) {
    els.spaceLayerToggles.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-space-layer]");
      if (!btn) return;
      const key = btn.dataset.spaceLayer;
      state.spaceLayers[key] = !state.spaceLayers[key];
      btn.classList.toggle("is-active", state.spaceLayers[key]);
      btn.setAttribute("aria-pressed", state.spaceLayers[key] ? "true" : "false");
      spaceController?.setLayers(state.spaceLayers);
    });
  }

  if (els.spacePresets) {
    els.spacePresets.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-space-preset]");
      if (!btn) return;
      const presetId = btn.dataset.spacePreset;
      state.spaceActivePreset = presetId;
      for (const b of els.spacePresets.querySelectorAll("[data-space-preset]")) {
        b.classList.toggle("is-active", b.dataset.spacePreset === presetId);
      }
      spaceController?.flyToPreset(presetId);
    });
  }

  if (els.spaceJumpSelect) {
    els.spaceJumpSelect.addEventListener("change", () => {
      const id = els.spaceJumpSelect.value;
      if (!id || !spaceController) return;
      const node = spaceController.flyToNode(id, { select: true });
      if (node) {
        // Layer-Button-Status synchronisieren, falls versteckte Ebene aktiviert wurde
        const layerBtn = els.spaceLayerToggles?.querySelector(`[data-space-layer="${node.category}"]`);
        if (layerBtn && !state.spaceLayers[node.category]) {
          state.spaceLayers[node.category] = true;
          layerBtn.classList.add("is-active");
          layerBtn.setAttribute("aria-pressed", "true");
        }
      }
    });
  }

  if (els.spaceInspectorBody) {
    els.spaceInspectorBody.addEventListener("click", async (e) => {
      const flyBtn = e.target.closest("[data-space-fly]");
      if (flyBtn && spaceController) {
        const targetId = flyBtn.dataset.spaceFly;
        const node = spaceController.flyToNode(targetId, { select: true });
        if (node && !state.spaceLayers[node.category]) {
          state.spaceLayers[node.category] = true;
          const layerBtn = els.spaceLayerToggles?.querySelector(`[data-space-layer="${node.category}"]`);
          if (layerBtn) {
            layerBtn.classList.add("is-active");
            layerBtn.setAttribute("aria-pressed", "true");
          }
        }
        return;
      }

      const actionBtn = e.target.closest("[data-space-action]");
      if (!actionBtn) return;
      const { spaceAction, id } = actionBtn.dataset;
      if (spaceAction === "pin") {
        togglePin(id);
      } else if (spaceAction === "promote") {
        state.data.items = promoteIdeaToPersonal(state.data.items, id);
        await saveAndRender("In eure persönliche Offen-Liste übernommen.");
      } else if (spaceAction === "rate") {
        openRateDialog(id);
      }
    });
  }

  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !state.spaceOpen) return;
    if (document.querySelector("dialog[open]")) return;
    if (!els.spaceInspector.hidden) {
      els.spaceInspector.hidden = true;
      spaceController?.clearSelection();
    } else {
      closeSpaceView();
    }
  });

  els.randomBtn.addEventListener("click", openRandomSuggestion);
  if (els.randomBtnMobile) els.randomBtnMobile.addEventListener("click", openRandomSuggestion);
  els.rerollBtn.addEventListener("click", openRandomSuggestion);
  els.shortlistOpenBtn.addEventListener("click", openShortlistDialog);
  els.shortlistClearBtn.addEventListener("click", () => {
    state.shortlist = [];
    saveShortlist([]);
    renderAll();
    showToast("Shortlist geleert.");
  });
  els.shortlistDialogClearBtn.addEventListener("click", () => {
    state.shortlist = [];
    saveShortlist([]);
    renderAll();
    renderShortlistDialog();
    els.shortlistDialog.close();
  });
  els.shortlistRandomBtn.addEventListener("click", () => {
    const items = getShortlistItems();
    const picked = pickRandomItem(items, state.lastRandomId);
    if (!picked) return;
    state.lastRandomId = picked.id;
    els.shortlistDialog.close();
    els.randomDialogBody.innerHTML = renderCard(picked, { compactForModal: true });
    els.randomTrailerLink.href =
      picked.trailerUrl && picked.trailerUrl.trim()
        ? picked.trailerUrl.trim()
        : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${picked.title} Trailer Deutsch`)}`;
    els.randomDialog.showModal();
  });
  els.exportProfileBtn.addEventListener("click", exportTasteProfile);
  els.syncExportProfileBtn.addEventListener("click", () => {
    els.syncDialog.close();
    exportTasteProfile();
  });
  els.profileCopyBtn.addEventListener("click", async () => {
    const text = els.profileExportText.value;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        els.profileExportText.focus();
        els.profileExportText.select();
        document.execCommand("copy");
      }
      showToast("Geschmacksprofil kopiert.");
    } catch {
      els.profileExportText.focus();
      els.profileExportText.select();
      showToast("Text markiert, einfach manuell kopieren.");
    }
  });

  els.quickTimePills.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-quick-time]");
    if (!btn) return;
    state.quick.time = btn.dataset.quickTime;
    state.quick.shownIds = [];
    renderQuickDialogResults();
  });

  els.quickVibePills.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-quick-vibe]");
    if (!btn) return;
    state.quick.vibe = btn.dataset.quickVibe;
    state.quick.shownIds = [];
    renderQuickDialogResults();
  });

  els.quickFreeOnly.addEventListener("change", () => {
    state.quick.freeOnly = els.quickFreeOnly.checked;
    state.quick.shownIds = [];
    renderQuickDialogResults();
  });

  els.quickIncludeIdeas.addEventListener("change", () => {
    state.quick.includeIdeas = els.quickIncludeIdeas.checked;
    state.quick.shownIds = [];
    renderQuickDialogResults();
  });

  els.quickRerollBtn.addEventListener("click", () => {
    const currentlyShown = Array.from(
      els.quickResultsList.querySelectorAll("[data-id]")
    ).map((el) => el.dataset.id);
    state.quick.shownIds = [...new Set([...state.quick.shownIds, ...currentlyShown])];
    renderQuickDialogResults();
  });

  els.quickResultsList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-quick-pin]");
    if (!btn) return;
    togglePin(btn.dataset.quickPin);
  });

  els.shortlistDialogBody.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (action === "pin") {
      togglePin(id);
    } else if (action === "rate") {
      els.shortlistDialog.close();
      openRateDialog(id);
    }
  });

  for (const btn of els.tabBtns) {
    btn.addEventListener("click", () => {
      state.filters.tab = btn.dataset.tab;
      renderAll();
    });
  }

  els.moodChips.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-mood-chip]");
    if (!btn) return;
    state.filters.mood = btn.dataset.moodChip;
    renderAll();
  });

  els.typeFilter.addEventListener("change", () => {
    state.filters.type = els.typeFilter.value;
    renderAll();
  });

  els.recommenderFilter.addEventListener("change", () => {
    state.filters.recommender = els.recommenderFilter.value;
    renderAll();
  });

  els.searchInput.addEventListener("input", () => {
    state.filters.search = els.searchInput.value;
    renderAll();
  });

  els.resetFiltersBtn.addEventListener("click", () => {
    state.filters.mood = "all";
    state.filters.type = "all";
    state.filters.recommender = "all";
    state.filters.search = "";
    els.typeFilter.value = "all";
    els.recommenderFilter.value = "all";
    els.searchInput.value = "";
    renderAll();
  });

  els.cardsGrid.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (action === "rate") {
      openRateDialog(id);
    } else if (action === "edit") {
      openEditDialog(id);
    } else if (action === "pin") {
      togglePin(id);
    } else if (action === "promote") {
      state.data.items = promoteIdeaToPersonal(state.data.items, id);
      await saveAndRender("In eure persönliche Offen-Liste übernommen.");
    } else if (action === "unwatch") {
      state.data.items = unmarkWatched(state.data.items, id);
      await saveAndRender("Wieder auf Offen gesetzt.");
    }
  });

  els.verdictOptions.addEventListener("change", (e) => {
    const radio = e.target.closest('input[name="jointRating"]');
    if (!radio) return;
    for (const label of els.verdictOptions.querySelectorAll(".rating-tile")) {
      label.classList.toggle("is-selected", label.contains(radio));
    }
    renderVerdictPreview(els.verdictPreview, Number(radio.value));
  });

  els.verdictBalanceOptions.addEventListener("change", (e) => {
    const radio = e.target.closest('input[name="jointBalance"]');
    if (!radio) return;
    for (const label of els.verdictBalanceOptions.querySelectorAll(".balance-option")) {
      label.classList.toggle("is-selected", label.contains(radio));
    }
  });

  els.rateForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const selected = els.rateForm.querySelector('input[name="jointRating"]:checked');
    if (!selected || !state.ratingTargetId) return;
    const balanceEl = els.rateForm.querySelector('input[name="jointBalance"]:checked');
    state.data.items = markWatched(state.data.items, state.ratingTargetId, {
      jointRating: Number(selected.value),
      jointBalance: balanceEl ? balanceEl.value : "both",
      jointNote: els.rateNoteInput.value
    });
    els.rateDialog.close();
    await saveAndRender("Gemeinsames Urteil gespeichert.");
  });

  els.editRuntimeMinutes.addEventListener("input", () => {
    if (!els.editRuntimeLabel.value.trim() && els.editRuntimeMinutes.value) {
      els.editRuntimeLabel.value = `${els.editRuntimeMinutes.value} Min.`;
    }
  });

  els.editForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const selectedMoods = Array.from(
      els.editMoodBoxes.querySelectorAll('input[name="moods"]:checked')
    ).map((el) => el.value);
    const moodLabels = selectedMoods.map(
      (id) => MOOD_OPTIONS.find((m) => m.id === id)?.label || id
    );

    const payload = {
      id: els.editId.value || undefined,
      title: els.editTitle.value,
      originalTitle: els.editOriginalTitle.value,
      type: els.editType.value,
      year: els.editYear.value ? Number(els.editYear.value) : null,
      runtimeMinutes: els.editRuntimeMinutes.value ? Number(els.editRuntimeMinutes.value) : null,
      runtimeLabel: els.editRuntimeLabel.value,
      moods: selectedMoods,
      moodLabels,
      fit: els.editFit.value,
      freeSource: els.editFreeSource.value,
      fitReason: els.editFitReason.value,
      summary: els.editSummary.value,
      sourceCategory: els.editSourceCategory.value,
      recommendedBy: els.editRecommendedBy.value,
      recommendationNote: els.editRecNote.value,
      seenByOne: els.editSeenByOne.value,
      seenByOneNote: els.editSeenByOneNote.value,
      trailerUrl: els.editTrailerUrl.value,
      posterUrl: els.editPosterUrl.value
    };

    const isUpdate = Boolean(els.editId.value);
    state.data.items = upsertItem(state.data.items, payload);
    els.editDialog.close();
    await saveAndRender(isUpdate ? "Eintrag aktualisiert." : "Neuer Eintrag hinzugefügt.");
  });

  els.editDeleteBtn.addEventListener("click", async () => {
    const id = els.editId.value;
    const title = els.editTitle.value;
    if (!id) return;
    if (!window.confirm(`„${title}“ wirklich aus der Liste entfernen?`)) return;
    state.data.items = deleteItem(state.data.items, id);
    els.editDialog.close();
    await saveAndRender("Eintrag entfernt.");
  });

  document.addEventListener("click", (e) => {
    const closeBtn = e.target.closest("[data-close-dialog]");
    if (!closeBtn) return;
    const dlg = document.getElementById(closeBtn.dataset.closeDialog);
    if (dlg && dlg.open) dlg.close();
  });

  els.exportJsonBtn.addEventListener("click", () => {
    exportDatasetJson(state.data);
    showToast("Backup heruntergeladen.");
  });

  els.importJsonInput.addEventListener("change", async () => {
    const file = els.importJsonInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      state.data = parseImportedJson(text);
      await saveAndRender("Backup importiert.");
      els.syncDialog.close();
    } catch (err) {
      showToast(err.message || "Backup ungültig.");
    } finally {
      els.importJsonInput.value = "";
    }
  });

  els.githubSyncForm.addEventListener("submit", (e) => {
    e.preventDefault();
    saveGithubConfig({
      owner: els.ghOwner.value,
      repo: els.ghRepo.value,
      branch: els.ghBranch.value,
      token: els.ghToken.value
    });
    els.ghSyncFeedback.textContent = "GitHub-Einstellungen im Browser gespeichert.";
  });

  els.ghPullBtn.addEventListener("click", async () => {
    const cfg = {
      owner: els.ghOwner.value,
      repo: els.ghRepo.value,
      branch: els.ghBranch.value,
      token: els.ghToken.value
    };
    saveGithubConfig(cfg);
    try {
      els.ghSyncFeedback.textContent = "Lade von GitHub…";
      state.data = await pullFromGithub(cfg);
      await saveAndRender("Daten von GitHub geladen.");
      els.ghSyncFeedback.textContent = "Erfolgreich von GitHub geladen.";
    } catch (err) {
      els.ghSyncFeedback.textContent = err.message;
    }
  });

  els.ghPushBtn.addEventListener("click", async () => {
    const cfg = {
      owner: els.ghOwner.value,
      repo: els.ghRepo.value,
      branch: els.ghBranch.value,
      token: els.ghToken.value
    };
    saveGithubConfig(cfg);
    try {
      els.ghSyncFeedback.textContent = "Sende zu GitHub…";
      await pushToGithub(cfg, state.data);
      els.ghSyncFeedback.textContent = "Erfolgreich in GitHub gespeichert.";
      showToast("Auf GitHub gespeichert.");
    } catch (err) {
      els.ghSyncFeedback.textContent = err.message;
    }
  });

  els.resetDefaultBtn.addEventListener("click", async () => {
    if (!window.confirm("Wirklich alle Änderungen verwerfen und die kuratierte Startliste wiederherstellen?")) {
      return;
    }
    try {
      state.data = await resetToCuratedDefaults(state.mode);
      renderAll();
      els.syncDialog.close();
      showToast("Startliste wiederhergestellt.");
    } catch (err) {
      showToast(err.message || "Zurücksetzen fehlgeschlagen.");
    }
  });
}

async function init() {
  applyTheme(loadTheme());
  updateMastheadScroll();
  bindEvents();
  const { data, mode } = await loadInitialData();
  state.data = data;
  state.mode = mode;
  state.shortlist = pruneShortlist(loadShortlist(), data.items);
  renderAll();
}

init();
