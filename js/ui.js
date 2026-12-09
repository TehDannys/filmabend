// DOM-Rendering für das Filmabend-Programm, Filter und Dialoge.

import {
  FIT_LEVELS,
  JOINT_BALANCE_OPTIONS,
  JOINT_VERDICTS,
  MOOD_OPTIONS,
  QUICK_FILTER_CHIPS,
  TYPE_LABELS,
  formatRating,
  getBalanceMeta,
  getSeenByOneMeta,
  getVerdictMeta
} from "./logic.js";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDateDe(iso) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("de-DE", { dateStyle: "medium" }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function renderQuickChips(container, activeMood) {
  container.innerHTML = QUICK_FILTER_CHIPS.map((chip) => {
    const active = chip.id === activeMood ? "is-active" : "";
    const shortLabel = chip.id === "kurzweilig" ? "Kurzweilig" : chip.id === "free" ? "Mediathek" : chip.label;
    return `<button type="button" class="segment-item ${active}" data-mood-chip="${escapeHtml(chip.id)}" aria-pressed="${chip.id === activeMood ? "true" : "false"}">${escapeHtml(shortLabel)}</button>`;
  }).join("");
}

export function renderRecommenderOptions(selectEl, recommenders, activeValue) {
  const options = [
    `<option value="all">Alle Quellen</option>`,
    ...recommenders.map(
      (rec) => `<option value="${escapeHtml(rec)}" ${rec === activeValue ? "selected" : ""}>${escapeHtml(rec)}</option>`
    )
  ];
  selectEl.innerHTML = options.join("");
}

export function renderShortlistThumbs(container, items) {
  if (!container) return;
  const preview = items.slice(0, 4);
  container.innerHTML = preview
    .map((item) =>
      item.posterUrl && item.posterUrl.trim()
        ? `<img class="shortlist-thumb" src="${escapeHtml(item.posterUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
        : `<span class="shortlist-thumb"></span>`
    )
    .join("");
}

export function renderPosterMarkup(item) {
  const typeLabel = TYPE_LABELS[item.type] || "Film";
  const fallback = `
    <div class="poster-fallback">
      <span class="poster-fallback-type">${escapeHtml(typeLabel)}</span>
      <span class="poster-fallback-title">${escapeHtml(item.title)}</span>
    </div>
  `;

  if (item.posterUrl && item.posterUrl.trim()) {
    return `
      <div class="poster-frame">
        <img
          class="poster-img"
          src="${escapeHtml(item.posterUrl)}"
          alt="Poster zu ${escapeHtml(item.title)}"
          loading="lazy"
          referrerpolicy="no-referrer"
          onerror="this.replaceWith(this.nextElementSibling.content.cloneNode(true))"
        >
        <template>${fallback}</template>
      </div>
    `;
  }

  return `<div class="poster-frame">${fallback}</div>`;
}

const HEART_FULL_PATH =
  "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z";
const HEART_HALF_PATH =
  "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09V21.35z";

export function renderRatingHeartsSvg(rating) {
  const value = Math.max(0, Math.min(5, Number(rating) || 0));
  const hearts = [];
  for (let i = 1; i <= 5; i += 1) {
    let fillMarkup = "";
    if (value >= i) {
      fillMarkup = `<path class="heart-fill" d="${HEART_FULL_PATH}"></path>`;
    } else if (value >= i - 0.5) {
      fillMarkup = `<path class="heart-fill" d="${HEART_HALF_PATH}"></path>`;
    }
    hearts.push(
      `<svg class="heart-svg" viewBox="0 0 24 24" aria-hidden="true"><path class="heart-bg" d="${HEART_FULL_PATH}"></path>${fillMarkup}</svg>`
    );
  }
  return `<span class="heart-meter" aria-label="${escapeHtml(formatRating(value))} von 5">${hearts.join("")}</span>`;
}

function joinWithDots(parts) {
  return parts.filter(Boolean).join(`<span class="meta-dot" aria-hidden="true">·</span>`);
}

export function renderCard(item, { compactForModal = false, shortlistIds = [], inShortlistDialog = false } = {}) {
  const fit = FIT_LEVELS[item.fit] || FIT_LEVELS.medium;
  const typeLabel = TYPE_LABELS[item.type] || "Film";
  const moods = Array.isArray(item.moodLabels) ? item.moodLabels : [];
  const verdict = item.watched ? getVerdictMeta(item.jointRating) : null;
  const balanceMeta = item.watched ? getBalanceMeta(item.jointBalance) : null;
  const seenByOneMeta = !item.watched ? getSeenByOneMeta(item.seenByOne) : null;
  const isPinned = shortlistIds.includes(item.id);
  const trailerUrl =
    item.trailerUrl && item.trailerUrl.trim()
      ? item.trailerUrl.trim()
      : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${item.title} Trailer Deutsch`)}`;

  const showOriginal =
    item.originalTitle &&
    item.originalTitle.trim() &&
    item.originalTitle.trim().toLowerCase() !== item.title.trim().toLowerCase();

  const metaParts = [
    `<span class="meta-runtime">${escapeHtml(item.runtimeLabel || "k. A.")}</span>`,
    `<span>${escapeHtml(typeLabel)}</span>`,
    `<span class="meta-fit-${fit.id}">${escapeHtml(fit.label)}</span>`,
    item.freeSource ? `<span class="meta-free">${escapeHtml(item.freeSource)} (frei)</span>` : "",
    item.sourceCategory === "external" && !item.watched ? `<span class="meta-idea">Externe Idee</span>` : "",
    seenByOneMeta && seenByOneMeta.shortLabel
      ? `<span class="meta-seen-one">${escapeHtml(seenByOneMeta.shortLabel)}</span>`
      : ""
  ];

  const verdictBlock = item.watched
    ? `
      <div class="verdict-section">
        <div class="verdict-row">
          ${
            verdict
              ? `${renderRatingHeartsSvg(verdict.rating)}<span class="verdict-score">${escapeHtml(formatRating(verdict.rating))}/5</span>`
              : `<span class="verdict-score">Gemeinsam gesehen</span>`
          }
          ${balanceMeta && balanceMeta.shortLabel ? `<span class="verdict-balance-text">${escapeHtml(balanceMeta.shortLabel)}</span>` : ""}
        </div>
        ${verdict ? `<div class="verdict-caption">${escapeHtml(verdict.label)}</div>` : ""}
        ${item.jointNote ? `<p class="verdict-quote">„${escapeHtml(item.jointNote)}“</p>` : ""}
        ${item.watchedAt ? `<div class="verdict-date">Geschaut am ${escapeHtml(formatDateDe(item.watchedAt))}</div>` : ""}
      </div>
    `
    : "";

  const pinActionHtml =
    !item.watched && !compactForModal
      ? inShortlistDialog
        ? `<button type="button" class="text-action" data-action="pin" data-id="${escapeHtml(item.id)}" aria-pressed="true">Entfernen</button>`
        : `<button type="button" class="text-action ${isPinned ? "text-action-active" : ""}" data-action="pin" data-id="${escapeHtml(item.id)}" aria-pressed="${isPinned ? "true" : "false"}">${isPinned ? "Gemerkt" : "Merken"}</button>`
      : "";

  const promoteActionHtml =
    !item.watched && !compactForModal && !inShortlistDialog && item.sourceCategory === "external"
      ? `<button type="button" class="text-action text-action-active" data-action="promote" data-id="${escapeHtml(item.id)}" title="In eure persönliche Offen-Liste übernehmen">Übernehmen</button>`
      : "";

  const actionsHtml = compactForModal
    ? ""
    : `
      <div class="screening-actions">
        <a class="text-action ${item.watched ? "" : "text-action-accent"}" href="${escapeHtml(trailerUrl)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(item.trailerNote || "Deutschen Trailer auf YouTube öffnen")}">
          ▶ Trailer (DE)
        </a>
        ${pinActionHtml}
        ${promoteActionHtml}
        ${
          item.watched
            ? `<button type="button" class="text-action text-action-accent" data-action="rate" data-id="${escapeHtml(item.id)}">Urteil ändern</button>
               <button type="button" class="text-action" data-action="unwatch" data-id="${escapeHtml(item.id)}" title="Zurück in Offen">Wieder offen</button>`
            : `<button type="button" class="text-action" data-action="rate" data-id="${escapeHtml(item.id)}">Gesehen</button>`
        }
        ${
          inShortlistDialog
            ? ""
            : `<button type="button" class="text-action" data-action="edit" data-id="${escapeHtml(item.id)}" aria-label="${escapeHtml(item.title)} bearbeiten">Bearbeiten</button>`
        }
      </div>
    `;

  return `
    <article class="screening-item" data-id="${escapeHtml(item.id)}" data-fit="${escapeHtml(item.fit)}">
      ${renderPosterMarkup(item)}
      <div class="screening-body">
        <div class="screening-title-group">
          <h2 class="screening-title">
            ${escapeHtml(item.title)}${item.year ? `<span class="screening-year">${escapeHtml(item.year)}</span>` : ""}
          </h2>
          ${showOriginal ? `<div class="screening-original">${escapeHtml(item.originalTitle)}</div>` : ""}
        </div>

        <div class="screening-meta">${joinWithDots(metaParts)}</div>

        ${moods.length > 0 ? `<div class="screening-moods">${escapeHtml(moods.join(", "))}</div>` : ""}

        <p class="screening-summary">${escapeHtml(item.summary || "Keine Beschreibung hinterlegt.")}</p>

        ${item.fitReason && item.fit !== "high" ? `<p class="screening-fit-note">${escapeHtml(item.fitReason)}</p>` : ""}

        ${!item.watched && item.seenByOneNote ? `<p class="screening-seen-note">${escapeHtml(item.seenByOneNote)}</p>` : ""}

        <div class="screening-source">
          Empfohlen von <strong>${escapeHtml(item.recommendedBy || "Selbst notiert")}</strong>${item.recommendationNote ? ` · ${escapeHtml(item.recommendationNote)}` : ""}
        </div>

        ${verdictBlock}
        ${actionsHtml}
      </div>
    </article>
  `;
}

export function renderCardsGrid(container, items, tab, shortlistIds = []) {
  if (items.length === 0) {
    const message =
      tab === "watched"
        ? "Noch keine gemeinsamen Filme abgehakt. Sobald ihr einen geschaut habt, erscheint er hier mit eurem gemeinsamen Urteil."
        : tab === "ideas"
        ? "Keine externen oder KI-Ideen für diesen Filter."
        : tab === "avoid"
        ? "Keine unpassenden Titel im Filter."
        : "Keine Treffer für diesen Filter. Probiert eine andere Stimmung oder setzt die Filter zurück.";
    container.innerHTML = `
      <div class="empty-state">
        <h3>Hier ist gerade nichts</h3>
        <p>${escapeHtml(message)}</p>
      </div>
    `;
    return;
  }
  container.innerHTML = items.map((item) => renderCard(item, { shortlistIds })).join("");
}

export function renderQuickResultCards(container, items, shortlistIds = []) {
  if (items.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>Kein Treffer</h3>
        <p>Für diese Kombination gibt es gerade nichts. Probiert „Egal“ bei der Zeit oder „Überrascht mich“.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = items
    .map((item) => {
      const fit = FIT_LEVELS[item.fit] || FIT_LEVELS.medium;
      const seenByOneMeta = getSeenByOneMeta(item.seenByOne);
      const isPinned = shortlistIds.includes(item.id);
      const trailerUrl =
        item.trailerUrl && item.trailerUrl.trim()
          ? item.trailerUrl.trim()
          : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${item.title} Trailer Deutsch`)}`;

      const metaParts = [
        `<span class="meta-runtime">${escapeHtml(item.runtimeLabel || "k. A.")}</span>`,
        `<span class="meta-fit-${fit.id}">${escapeHtml(fit.label)}</span>`,
        item.freeSource ? `<span class="meta-free">${escapeHtml(item.freeSource)}</span>` : "",
        seenByOneMeta.shortLabel ? `<span class="meta-seen-one">${escapeHtml(seenByOneMeta.shortLabel)}</span>` : ""
      ];

      return `
        <article class="quick-mini-item" data-id="${escapeHtml(item.id)}">
          ${renderPosterMarkup(item)}
          <div class="quick-mini-body">
            <h3 class="quick-mini-title">${escapeHtml(item.title)}</h3>
            <div class="screening-meta">${joinWithDots(metaParts)}</div>
            <p class="quick-mini-summary">${escapeHtml(item.summary || "")}</p>
            <div class="quick-mini-actions">
              <a class="text-action text-action-accent" href="${escapeHtml(trailerUrl)}" target="_blank" rel="noopener noreferrer">▶ Trailer (DE)</a>
              <button type="button" class="text-action ${isPinned ? "text-action-active" : ""}" data-quick-pin="${escapeHtml(item.id)}">${isPinned ? "Gemerkt" : "Merken"}</button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

export function renderMoodCheckboxes(container, selectedMoods = []) {
  const selectedSet = new Set(selectedMoods);
  container.innerHTML = MOOD_OPTIONS.map(
    (m) => `
      <label class="inline-check">
        <input type="checkbox" name="moods" value="${escapeHtml(m.id)}" ${selectedSet.has(m.id) ? "checked" : ""}>
        <span>${escapeHtml(m.label)}</span>
      </label>
    `
  ).join("");
}

export function renderVerdictPreview(container, selectedRating = 3.5) {
  const verdict = getVerdictMeta(selectedRating) || JOINT_VERDICTS[3];
  container.innerHTML = `
    <div class="verdict-preview-top">
      ${renderRatingHeartsSvg(verdict.rating)}
      <strong class="verdict-preview-score">${escapeHtml(formatRating(verdict.rating))} / 5</strong>
    </div>
    <div class="verdict-preview-label">${escapeHtml(verdict.label)}</div>
  `;
}

export function renderVerdictOptions(container, selectedRating = 3.5) {
  const target = Number(selectedRating);
  container.innerHTML = JOINT_VERDICTS.map((v) => {
    const checked = Math.abs(target - v.rating) < 1e-9;
    return `
      <label class="rating-tile ${checked ? "is-selected" : ""}">
        <input type="radio" name="jointRating" value="${v.rating}" ${checked ? "checked" : ""}>
        <span>${escapeHtml(formatRating(v.rating))}</span>
      </label>
    `;
  }).join("");
}

export function renderBalanceOptions(container, selectedBalance = "both") {
  const activeId = getBalanceMeta(selectedBalance).id;
  container.innerHTML = JOINT_BALANCE_OPTIONS.map((opt) => {
    const checked = opt.id === activeId;
    return `
      <label class="balance-option ${checked ? "is-selected" : ""}">
        <input type="radio" name="jointBalance" value="${escapeHtml(opt.id)}" ${checked ? "checked" : ""}>
        <span>${escapeHtml(opt.label)}</span>
      </label>
    `;
  }).join("");
}
