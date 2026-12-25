(() => {
  "use strict";

  const API_BASE = "https://www.thecocktaildb.com/api/json/v1/1";
  const DEFAULT_SEARCH_URL = `${API_BASE}/search.php?f=m`;
  const MAX_GROUP_SIZE = 7;

  // Application state
  let currentDrinks = [];
  let selectedGroup = [];
  let activeModalDrink = null;

  // DOM references
  const searchForm = document.getElementById("search-form");
  const searchInput = document.getElementById("search-input");
  const brandReset = document.getElementById("brand-reset");
  const resetBtn = document.getElementById("reset-btn");
  const resultsHeading = document.getElementById("results-heading");
  const resultsMeta = document.getElementById("results-meta");
  const drinksContainer = document.getElementById("drinks-container");

  const groupItemsBody = document.getElementById("group-items-body");
  const groupEmptyState = document.getElementById("group-empty-state");
  const groupCount = document.getElementById("group-count");
  const groupCountBadge = document.getElementById("group-count-badge");
  const groupTotalText = document.getElementById("group-total-text");
  const groupProgress = document.querySelector(".group-progress");
  const groupProgressBar = document.getElementById("group-progress-bar");
  const limitBanner = document.getElementById("limit-banner");
  const clearGroupBtn = document.getElementById("clear-group-btn");

  const modalElement = document.getElementById("drinkDetailsModal");
  const modalTitle = document.getElementById("drinkDetailsModalLabel");
  const modalBody = document.getElementById("modal-body-content");
  const modalAddBtn = document.getElementById("modal-add-btn");
  const detailsModal = new bootstrap.Modal(modalElement);

  // Escape HTML to avoid injecting untrusted API text into markup
  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  // Question 3: Truncate instructions to 15 letters/characters
  function formatShortInstructions(instructions) {
    const cleanText = (instructions || "No instructions").trim();
    if (cleanText.length <= 15) {
      return cleanText;
    }
    return `${cleanText.slice(0, 15)}...`;
  }

  function isDrinkSelected(drinkId) {
    return selectedGroup.some((item) => item.idDrink === drinkId);
  }

  function showLoadingState() {
    drinksContainer.innerHTML = `
      <div class="col-12">
        <div class="state-panel">
          <div class="spinner-border text-secondary mb-3" role="status">
            <span class="visually-hidden">Loading...</span>
          </div>
          <p class="text-muted mb-0">Fetching delicious drinks...</p>
        </div>
      </div>
    `;
  }

  // Question 2: Show "Not Found" message when no search results match
  function showNotFoundState(query) {
    resultsHeading.textContent = "Search Results";
    resultsMeta.textContent = `0 drinks found for "${query}"`;
    resetBtn.classList.remove("d-none");

    drinksContainer.innerHTML = `
      <div class="col-12">
        <div class="state-panel">
          <h3 class="state-title mb-2">Not Found</h3>
          <p class="text-muted mb-3">
            No drinks matched <strong>"${escapeHtml(query)}"</strong>. Try another name like
            <em>Margarita</em>, <em>Mojito</em>, or <em>Negroni</em>.
          </p>
          <button type="button" id="not-found-reset-btn" class="btn btn-accent">
            Show Default Drinks
          </button>
        </div>
      </div>
    `;

    const notFoundResetBtn = document.getElementById("not-found-reset-btn");
    if (notFoundResetBtn) {
      notFoundResetBtn.addEventListener("click", loadDefaultDrinks);
    }
  }

  function showErrorState(message) {
    resultsMeta.textContent = "Unable to load drinks";
    drinksContainer.innerHTML = `
      <div class="col-12">
        <div class="state-panel">
          <h3 class="state-title mb-2">Something went wrong</h3>
          <p class="text-muted mb-3">${escapeHtml(message)}</p>
          <button type="button" id="retry-btn" class="btn btn-accent">Try Again</button>
        </div>
      </div>
    `;

    const retryBtn = document.getElementById("retry-btn");
    if (retryBtn) {
      retryBtn.addEventListener("click", loadDefaultDrinks);
    }
  }

  // Question 1: Load default drinks on first page visit
  async function loadDefaultDrinks() {
    searchInput.value = "";
    resetBtn.classList.add("d-none");
    resultsHeading.textContent = "Default Drinks";
    resultsMeta.textContent = "Loading default collection...";
    showLoadingState();

    try {
      const response = await fetch(DEFAULT_SEARCH_URL);
      if (!response.ok) {
        throw new Error(`HTTP error ${response.status}`);
      }
      const data = await response.json();
      if (!data.drinks || data.drinks.length === 0) {
        showNotFoundState("default drinks");
        return;
      }

      currentDrinks = data.drinks;
      resultsMeta.textContent = `Showing ${currentDrinks.length} default drinks`;
      renderDrinkCards(currentDrinks);
    } catch (error) {
      showErrorState("Could not connect to TheCocktailDB API. Please check your internet connection.");
    }
  }

  // Question 2: Search drinks by name
  async function searchDrinks(rawQuery) {
    const query = rawQuery.trim();
    if (!query) {
      loadDefaultDrinks();
      return;
    }

    resultsHeading.textContent = `Results for "${query}"`;
    resultsMeta.textContent = "Searching...";
    resetBtn.classList.remove("d-none");
    showLoadingState();

    try {
      const url = `${API_BASE}/search.php?s=${encodeURIComponent(query)}`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP error ${response.status}`);
      }
      const data = await response.json();

      if (!data.drinks || data.drinks.length === 0) {
        currentDrinks = [];
        showNotFoundState(query);
        return;
      }

      currentDrinks = data.drinks;
      resultsMeta.textContent = `${currentDrinks.length} drink${currentDrinks.length === 1 ? "" : "s"} found`;
      renderDrinkCards(currentDrinks);
    } catch (error) {
      showErrorState("Search failed due to a network error. Please try again.");
    }
  }

  // Question 3: Render drink cards with Name, Category, 15-letter Instructions, Add to Group & Details buttons
  function renderDrinkCards(drinks) {
    drinksContainer.innerHTML = drinks
      .map((drink) => {
        const id = escapeHtml(drink.idDrink);
        const name = escapeHtml(drink.strDrink);
        const category = escapeHtml(drink.strCategory || "Uncategorized");
        const thumb = escapeHtml(drink.strDrinkThumb || "");
        const shortInstructions = escapeHtml(formatShortInstructions(drink.strInstructions));
        const selected = isDrinkSelected(drink.idDrink);

        return `
          <div class="col-12 col-sm-6 col-xl-4">
            <article class="card drink-card h-100">
              <div class="drink-card-img-wrap">
                <img
                  src="${thumb}"
                  alt="${name}"
                  class="drink-card-img"
                  loading="lazy"
                />
              </div>
              <div class="card-body d-flex flex-column">
                <div class="mb-2">
                  <span class="badge rounded-pill category-pill">${category}</span>
                </div>
                <h3 class="drink-card-title mb-2">${name}</h3>
                <p class="drink-instructions mb-3">
                  <strong class="text-dark">Instructions:</strong> ${shortInstructions}
                </p>
                <div class="mt-auto d-grid gap-2">
                  <div class="d-flex gap-2">
                    <button
                      type="button"
                      class="btn card-action-btn flex-fill add-to-group-btn ${selected ? "btn-selected" : "btn-accent"}"
                      data-drink-id="${id}"
                      ${selected ? "disabled" : ""}
                    >
                      ${selected ? "Added" : "Add to Group"}
                    </button>
                    <button
                      type="button"
                      class="btn btn-outline-dark card-action-btn details-btn"
                      data-drink-id="${id}"
                    >
                      Details
                    </button>
                  </div>
                </div>
              </div>
            </article>
          </div>
        `;
      })
      .join("");
  }

  // Question 5 & 6: Add drink to group (enforce max 7 limit with alert)
  function addDrinkToGroup(drink) {
    if (!drink) return;

    if (isDrinkSelected(drink.idDrink)) {
      alert(`"${drink.strDrink}" is already in your group!`);
      return;
    }

    if (selectedGroup.length >= MAX_GROUP_SIZE) {
      alert(`You cannot add more than ${MAX_GROUP_SIZE} drinks to a group!`);
      updateGroupUI();
      return;
    }

    selectedGroup.push(drink);
    updateGroupUI();
    syncCardButtons();
    syncModalAddButton();
  }

  function removeDrinkFromGroup(drinkId) {
    selectedGroup = selectedGroup.filter((item) => item.idDrink !== drinkId);
    updateGroupUI();
    syncCardButtons();
    syncModalAddButton();
  }

  function clearGroup() {
    selectedGroup = [];
    updateGroupUI();
    syncCardButtons();
    syncModalAddButton();
  }

  function syncCardButtons() {
    const buttons = drinksContainer.querySelectorAll(".add-to-group-btn");
    buttons.forEach((btn) => {
      const id = btn.dataset.drinkId;
      const selected = isDrinkSelected(id);
      btn.disabled = selected;
      btn.textContent = selected ? "Added" : "Add to Group";
      btn.classList.toggle("btn-selected", selected);
      btn.classList.toggle("btn-accent", !selected);
    });
  }

  function syncModalAddButton() {
    if (!activeModalDrink) return;
    const selected = isDrinkSelected(activeModalDrink.idDrink);
    modalAddBtn.disabled = selected;
    modalAddBtn.textContent = selected ? "Added to Group" : "Add to Group";
    modalAddBtn.classList.toggle("btn-selected", selected);
    modalAddBtn.classList.toggle("btn-accent", !selected);
  }

  // Update the right-hand Selected Group panel and count
  function updateGroupUI() {
    const count = selectedGroup.length;
    const pct = Math.min((count / MAX_GROUP_SIZE) * 100, 100);
    const isFull = count >= MAX_GROUP_SIZE;

    groupCount.textContent = String(count);
    groupTotalText.textContent = String(count);
    groupProgress.setAttribute("aria-valuenow", String(count));
    groupProgressBar.style.width = `${pct}%`;

    groupProgressBar.classList.toggle("is-full", isFull);
    groupCountBadge.classList.toggle("is-full", isFull);
    limitBanner.classList.toggle("d-none", !isFull);

    if (count === 0) {
      groupItemsBody.innerHTML = "";
      groupEmptyState.classList.remove("d-none");
      clearGroupBtn.classList.add("d-none");
      return;
    }

    groupEmptyState.classList.add("d-none");
    clearGroupBtn.classList.remove("d-none");

    groupItemsBody.innerHTML = selectedGroup
      .map(
        (drink, index) => `
          <tr>
            <td class="fw-semibold text-muted">${index + 1}</td>
            <td>
              <img
                src="${escapeHtml(drink.strDrinkThumb || "")}"
                alt="${escapeHtml(drink.strDrink)}"
                class="group-thumb"
              />
            </td>
            <td class="fw-semibold">${escapeHtml(drink.strDrink)}</td>
            <td class="text-end">
              <button
                type="button"
                class="btn btn-outline-danger remove-item-btn"
                data-remove-id="${escapeHtml(drink.idDrink)}"
                title="Remove ${escapeHtml(drink.strDrink)}"
                aria-label="Remove ${escapeHtml(drink.strDrink)}"
              >
                &times;
              </button>
            </td>
          </tr>
        `
      )
      .join("");
  }

  // Extract ingredients & measures (up to 15 from TheCocktailDB schema)
  function getIngredientsList(drink) {
    const items = [];
    for (let i = 1; i <= 15; i += 1) {
      const ingredient = drink[`strIngredient${i}`];
      const measure = drink[`strMeasure${i}`];
      if (ingredient && ingredient.trim()) {
        const label = measure && measure.trim()
          ? `${measure.trim()} ${ingredient.trim()}`
          : ingredient.trim();
        items.push(label);
      }
    }
    return items;
  }

  // Question 7: Show modal with at least 5 details about the drink
  async function openDrinkDetails(drinkId) {
    const cachedDrink =
      currentDrinks.find((d) => d.idDrink === drinkId) ||
      selectedGroup.find((d) => d.idDrink === drinkId) ||
      null;

    modalTitle.textContent = cachedDrink ? cachedDrink.strDrink : "Drink Details";
    modalBody.innerHTML = `
      <div class="text-center py-4">
        <div class="spinner-border text-secondary mb-2" role="status">
          <span class="visually-hidden">Loading...</span>
        </div>
        <p class="text-muted small mb-0">Loading full recipe details...</p>
      </div>
    `;
    activeModalDrink = cachedDrink;
    syncModalAddButton();
    detailsModal.show();

    let drink = cachedDrink;
    try {
      const response = await fetch(`${API_BASE}/lookup.php?i=${encodeURIComponent(drinkId)}`);
      if (response.ok) {
        const data = await response.json();
        if (data.drinks && data.drinks.length > 0) {
          drink = data.drinks[0];
        }
      }
    } catch {
      // Fall back to cached drink object if lookup fails
    }

    if (!drink) {
      modalBody.innerHTML = `<p class="text-danger mb-0">Unable to load details for this drink.</p>`;
      return;
    }

    activeModalDrink = drink;
    modalTitle.textContent = drink.strDrink || "Drink Details";
    syncModalAddButton();

    const ingredients = getIngredientsList(drink);
    const ingredientsHtml = ingredients.length
      ? ingredients
          .map((item) => `<span class="badge rounded-pill ingredient-badge">${escapeHtml(item)}</span>`)
          .join(" ")
      : `<span class="text-muted small">Not specified</span>`;

    modalBody.innerHTML = `
      <div class="row g-4">
        <div class="col-12 col-md-5">
          <img
            src="${escapeHtml(drink.strDrinkThumb || "")}"
            alt="${escapeHtml(drink.strDrink)}"
            class="modal-drink-img"
          />
        </div>
        <div class="col-12 col-md-7">
          <div class="row g-2 mb-3">
            <div class="col-6">
              <div class="detail-meta-box h-100">
                <div class="detail-label">Category</div>
                <div class="detail-value">${escapeHtml(drink.strCategory || "N/A")}</div>
              </div>
            </div>
            <div class="col-6">
              <div class="detail-meta-box h-100">
                <div class="detail-label">Type</div>
                <div class="detail-value">${escapeHtml(drink.strAlcoholic || "N/A")}</div>
              </div>
            </div>
            <div class="col-6">
              <div class="detail-meta-box h-100">
                <div class="detail-label">Glass</div>
                <div class="detail-value">${escapeHtml(drink.strGlass || "N/A")}</div>
              </div>
            </div>
            <div class="col-6">
              <div class="detail-meta-box h-100">
                <div class="detail-label">Drink ID</div>
                <div class="detail-value">#${escapeHtml(drink.idDrink || "N/A")}</div>
              </div>
            </div>
          </div>

          <div class="mb-3">
            <h3 class="detail-label mb-2">Ingredients</h3>
            <div class="d-flex flex-wrap gap-2">${ingredientsHtml}</div>
          </div>

          <div>
            <h3 class="detail-label mb-1">Instructions</h3>
            <p class="mb-0 text-secondary lh-base">${escapeHtml(drink.strInstructions || "No instructions available.")}</p>
          </div>
        </div>
      </div>
    `;
  }

  // Event listeners
  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    searchDrinks(searchInput.value);
  });

  brandReset.addEventListener("click", (event) => {
    event.preventDefault();
    loadDefaultDrinks();
  });

  resetBtn.addEventListener("click", loadDefaultDrinks);
  clearGroupBtn.addEventListener("click", clearGroup);

  drinksContainer.addEventListener("click", (event) => {
    const addBtn = event.target.closest(".add-to-group-btn");
    if (addBtn) {
      const drink = currentDrinks.find((d) => d.idDrink === addBtn.dataset.drinkId);
      addDrinkToGroup(drink);
      return;
    }

    const detailsBtn = event.target.closest(".details-btn");
    if (detailsBtn) {
      openDrinkDetails(detailsBtn.dataset.drinkId);
    }
  });

  groupItemsBody.addEventListener("click", (event) => {
    const removeBtn = event.target.closest(".remove-item-btn");
    if (removeBtn) {
      removeDrinkFromGroup(removeBtn.dataset.removeId);
    }
  });

  modalAddBtn.addEventListener("click", () => {
    if (activeModalDrink) {
      addDrinkToGroup(activeModalDrink);
    }
  });

  // Initialize
  updateGroupUI();
  loadDefaultDrinks();
})();
