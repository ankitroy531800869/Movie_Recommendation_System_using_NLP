/* =========================================================
   Reelmatch – frontend logic (vanilla JS)
   Talks to the FastAPI backend:
     GET /health
     GET /home?category=&limit=
     GET /tmdb/search?query=
     GET /movie/search?query=&tfidf_top_n=&genre_limit=
   ========================================================= */

(() => {
  "use strict";

  // Change this if your backend runs on a different host/port
  const API_BASE = "https://movie-recommendation-system-using-nlp-4s2t.onrender.com";

  const FEED_TITLES = {
    trending: "Trending today",
    popular: "Popular right now",
    top_rated: "Top rated of all time",
    now_playing: "In theaters now",
    upcoming: "Coming soon",
  };

  const LOADING_MESSAGES = [
    "Finding your movie on TMDB",
    "Comparing plots and keywords",
    "Ranking the closest matches",
    "Fetching posters",
  ];

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const els = {
    form: $("searchForm"),
    input: $("searchInput"),
    searchBtn: $("searchBtn"),
    suggestions: $("suggestions"),
    apiStatus: $("apiStatus"),
    apiStatusText: $("apiStatusText"),
    brand: $("brandLink"),
    views: {
      feed: $("feedView"),
      loading: $("loadingView"),
      results: $("resultsView"),
      error: $("errorView"),
    },
    loaderText: $("loaderText"),
    loadingGrid: $("loadingGrid"),
    errorTitle: $("errorTitle"),
    errorMessage: $("errorMessage"),
    retryBtn: $("retryBtn"),
    errorBackBtn: $("errorBackBtn"),
    backBtn: $("backBtn"),
    featured: $("featured"),
    tfidfGrid: $("tfidfGrid"),
    genreGrid: $("genreGrid"),
    genreTitle: $("genreTitle"),
    feedTitle: $("feedTitle"),
    feedTabs: $("feedTabs"),
    feedGrid: $("feedGrid"),
    feedError: $("feedError"),
  };

  // ---------- State ----------
  let searchToken = 0;
  let feedToken = 0;
  let suggestToken = 0;
  let lastQuery = "";
  let loaderTimer = null;
  let suggestTimer = null;
  let suggestItems = [];
  let activeSuggestion = -1;

  // ---------- Helpers ----------
  class ApiError extends Error {
    constructor(message, status) {
      super(message);
      this.status = status;
    }
  }

  /** Tiny DOM builder. Uses textContent so API data can never inject HTML. */
  function h(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? "" : value);
    }
    for (const child of children.flat()) {
      if (child === null || child === undefined || child === false) continue;
      node.append(child.nodeType ? child : document.createTextNode(String(child)));
    }
    return node;
  }

  async function api(path, params = {}) {
    const url = new URL(API_BASE + path);
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));

    let res;
    try {
      res = await fetch(url);
    } catch {
      throw new ApiError(
        `Can't reach the API at ${API_BASE}. Start the backend with "uvicorn main:app --reload" and check that the address matches API_BASE in script.js.`,
        "network"
      );
    }

    if (!res.ok) {
      let detail = "";
      try {
        const body = await res.json();
        detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
      } catch {
        /* ignore */
      }
      throw new ApiError(detail || `Request failed with status ${res.status}.`, res.status);
    }
    return res.json();
  }

  const yearOf = (date) => (date ? String(date).slice(0, 4) : "");

  function posterPlaceholder(title) {
    return h("div", { class: "poster-ph", text: title || "No poster" });
  }

  function posterImage(url, title) {
    if (!url) return posterPlaceholder(title);
    const img = h("img", { src: url, alt: `Poster for ${title}`, loading: "lazy" });
    img.addEventListener("error", () => img.replaceWith(posterPlaceholder(title)));
    return img;
  }

  // ---------- Views ----------
  function showView(name) {
    Object.entries(els.views).forEach(([key, node]) => {
      node.hidden = key !== name;
    });
    els.views.loading.setAttribute("aria-busy", String(name === "loading"));
  }

  function startLoader() {
    let i = 0;
    els.loaderText.textContent = LOADING_MESSAGES[0];
    clearInterval(loaderTimer);
    loaderTimer = setInterval(() => {
      i = (i + 1) % LOADING_MESSAGES.length;
      els.loaderText.textContent = LOADING_MESSAGES[i];
    }, 2200);
  }

  function stopLoader() {
    clearInterval(loaderTimer);
    loaderTimer = null;
  }

  function fillSkeletons(container, count) {
    container.replaceChildren(...Array.from({ length: count }, () => h("div", { class: "sk sk-card" })));
  }

  // ---------- Movie card ----------
  /**
   * @param {{title:string, poster_url?:string, release_date?:string, vote_average?:number}} movie
   * @param {{score?:number}} opts
   */
  function movieCard(movie, opts = {}) {
    const title = movie.title || "Untitled";
    const year = yearOf(movie.release_date);
    const rating = movie.vote_average > 0 ? movie.vote_average.toFixed(1) : null;

    const poster = h("div", { class: "poster-wrap" }, posterImage(movie.poster_url, title));

    if (typeof opts.score === "number") {
      const pct = Math.max(0, Math.min(100, Math.round(opts.score * 100)));
      poster.append(
        h("span", { class: "match-badge", text: `${pct}% match` }),
        h("div", { class: "match-bar" }, h("span", { style: `width:${pct}%` }))
      );
    }

    return h(
      "button",
      {
        class: "movie-card",
        type: "button",
        "aria-label": `Get recommendations for ${title}${year ? ` (${year})` : ""}`,
        onclick: () => {
          els.input.value = title;
          runSearch(title);
        },
      },
      poster,
      h("span", { class: "card-title", text: title }),
      (year || rating) &&
        h(
          "span",
          { class: "card-meta" },
          year && h("span", { text: year }),
          rating && h("span", { class: "rating", text: `★ ${rating}` })
        )
    );
  }

  function movieGrid(cards) {
    return h("div", { class: "grid" }, cards);
  }

  // ---------- Rendering results ----------
  function renderFeatured(details, tfidfCount, genreCount) {
    const genres = details.genres || [];
    const poster = h("div", { class: "featured-poster" }, posterImage(details.poster_url, details.title));

    const info = h(
      "div",
      { class: "featured-info" },
      h("span", { class: "featured-label", text: "Your pick" }),
      h("h2", { text: details.title }),
      yearOf(details.release_date) && h("p", { class: "featured-year", text: yearOf(details.release_date) }),
      genres.length > 0 &&
        h("div", { class: "chips" }, genres.map((g) => h("span", { class: "chip", text: g.name }))),
      h("p", { class: "overview", text: details.overview || "No description is available for this movie." }),
      h(
        "div",
        { class: "featured-stats" },
        h("div", { class: "stat" }, h("strong", { text: String(tfidfCount) }), h("span", { text: "similar stories" })),
        h("div", { class: "stat" }, h("strong", { text: String(genreCount) }), h("span", { text: "genre picks" }))
      )
    );

    const card = h("article", { class: "featured" });
    if (details.backdrop_url) {
      card.append(h("div", { class: "featured-backdrop", style: `background-image:url("${details.backdrop_url}")` }));
    }
    card.append(h("div", { class: "featured-body" }, poster, info));
    els.featured.replaceChildren(card);
  }

  function renderResults(data) {
    const details = data.movie_details;
    const tfidf = data.tfidf_recommendations || [];
    const genre = data.genre_recommendations || [];

    renderFeatured(details, tfidf.length, genre.length);

    // Similar story (TF-IDF)
    if (tfidf.length) {
      els.tfidfGrid.replaceChildren(
        movieGrid(
          tfidf.map((item) =>
            movieCard(
              {
                title: item.tmdb?.title || item.title,
                poster_url: item.tmdb?.poster_url,
                release_date: item.tmdb?.release_date,
                vote_average: item.tmdb?.vote_average,
              },
              { score: item.score }
            )
          )
        )
      );
    } else {
      els.tfidfGrid.replaceChildren(
        h("p", {
          class: "empty-note",
          text: "This title isn't in the recommender's dataset, so there are no story-based matches for it. The genre picks below still work.",
        })
      );
    }

    // Genre picks
    const mainGenre = details.genres?.[0]?.name;
    els.genreTitle.textContent = mainGenre ? `More ${mainGenre} movies` : "More from the same genre";
    if (genre.length) {
      els.genreGrid.replaceChildren(movieGrid(genre.map((m) => movieCard(m))));
    } else {
      els.genreGrid.replaceChildren(
        h("p", { class: "empty-note", text: "No genre information is available for this movie." })
      );
    }
  }

  function renderError(err) {
    let title = "Something went wrong";
    let message = err.message;

    if (err.status === "network") {
      title = "Can't reach the API";
    } else if (err.status === 404) {
      title = "Movie not found";
      message = "We couldn't find that movie. Check the spelling, or pick a title from the suggestions as you type.";
    } else if (err.status === 502) {
      title = "TMDB isn't responding";
      message = `The backend couldn't get data from TMDB. Check your TMDB_API_KEY and internet connection, then try again.\n\nDetails: ${err.message}`;
    }

    els.errorTitle.textContent = title;
    els.errorMessage.textContent = message;
    els.errorMessage.style.whiteSpace = "pre-line";
  }

  // ---------- Search ----------
  async function runSearch(rawQuery) {
    const query = (rawQuery || "").trim();
    if (!query) {
      els.input.focus();
      return;
    }

    lastQuery = query;
    const token = ++searchToken;

    closeSuggestions();
    els.input.blur();
    els.searchBtn.disabled = true;
    fillSkeletons(els.loadingGrid, 6);
    showView("loading");
    startLoader();
    els.views.loading.scrollIntoView({ block: "start" });

    try {
      const data = await api("/movie/search", { query, tfidf_top_n: 12, genre_limit: 12 });
      if (token !== searchToken) return; // a newer search replaced this one
      renderResults(data);
      showView("results");
      els.views.results.scrollIntoView({ block: "start" });
    } catch (err) {
      if (token !== searchToken) return;
      renderError(err);
      showView("error");
    } finally {
      if (token === searchToken) {
        stopLoader();
        els.searchBtn.disabled = false;
      }
    }
  }

  function backToBrowse() {
    searchToken++; // cancel any in-flight search
    stopLoader();
    els.searchBtn.disabled = false;
    showView("feed");
  }

  // ---------- Suggestions ----------
  function closeSuggestions() {
    clearTimeout(suggestTimer);
    suggestToken++;
    els.suggestions.hidden = true;
    els.suggestions.replaceChildren();
    els.input.setAttribute("aria-expanded", "false");
    els.input.removeAttribute("aria-activedescendant");
    suggestItems = [];
    activeSuggestion = -1;
  }

  function setActiveSuggestion(index) {
    const nodes = els.suggestions.querySelectorAll(".suggestion");
    nodes.forEach((n, i) => n.setAttribute("aria-selected", String(i === index)));
    activeSuggestion = index;
    if (index >= 0 && nodes[index]) {
      els.input.setAttribute("aria-activedescendant", nodes[index].id);
      nodes[index].scrollIntoView({ block: "nearest" });
    } else {
      els.input.removeAttribute("aria-activedescendant");
    }
  }

  function renderSuggestions(movies) {
    suggestItems = movies;
    activeSuggestion = -1;

    if (!movies.length) {
      els.suggestions.replaceChildren(h("li", { class: "suggestion-empty", text: "No matching movies found." }));
    } else {
      els.suggestions.replaceChildren(
        ...movies.map((m, i) => {
          const year = yearOf(m.release_date);
          const thumb = m.poster_path
            ? h("img", { src: `https://image.tmdb.org/t/p/w92${m.poster_path}`, alt: "", loading: "lazy" })
            : h("div", { class: "thumb-ph" });
          const li = h(
            "li",
            { class: "suggestion", role: "option", id: `suggestion-${i}`, "aria-selected": "false" },
            thumb,
            h(
              "div",
              {},
              h("div", { class: "suggestion-title", text: m.title }),
              year && h("div", { class: "suggestion-year", text: year })
            )
          );
          // mousedown fires before the input loses focus
          li.addEventListener("mousedown", (e) => {
            e.preventDefault();
            els.input.value = m.title;
            runSearch(m.title);
          });
          return li;
        })
      );
    }

    els.suggestions.hidden = false;
    els.input.setAttribute("aria-expanded", "true");
  }

  function onInput() {
    const value = els.input.value.trim();
    clearTimeout(suggestTimer);

    if (value.length < 2) {
      closeSuggestions();
      return;
    }

    suggestTimer = setTimeout(async () => {
      const token = ++suggestToken;
      try {
        const data = await api("/tmdb/search", { query: value });
        if (token !== suggestToken) return;
        renderSuggestions((data.results || []).slice(0, 6));
      } catch {
        if (token === suggestToken) closeSuggestions();
      }
    }, 300);
  }

  function onKeyDown(e) {
    if (els.suggestions.hidden || !suggestItems.length) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveSuggestion((activeSuggestion + 1) % suggestItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveSuggestion((activeSuggestion - 1 + suggestItems.length) % suggestItems.length);
    } else if (e.key === "Enter" && activeSuggestion >= 0) {
      e.preventDefault();
      const chosen = suggestItems[activeSuggestion];
      els.input.value = chosen.title;
      runSearch(chosen.title);
    } else if (e.key === "Escape") {
      closeSuggestions();
    }
  }

  // ---------- Browse feed ----------
  async function loadFeed(category) {
    const token = ++feedToken;
    els.feedTitle.textContent = FEED_TITLES[category] || "Movies";
    els.feedError.hidden = true;
    fillSkeletons(els.feedGrid, 12);

    try {
      const movies = await api("/home", { category, limit: 24 });
      if (token !== feedToken) return;
      els.feedGrid.replaceChildren(...movies.map((m) => movieCard(m)));
    } catch (err) {
      if (token !== feedToken) return;
      els.feedGrid.replaceChildren();
      els.feedError.textContent =
        err.status === "network"
          ? "The movie feed couldn't load because the API is unreachable."
          : `The movie feed couldn't load. ${err.message}`;
      els.feedError.hidden = false;
    }
  }

  // ---------- API status ----------
  async function checkHealth() {
    els.apiStatus.dataset.state = "checking";
    els.apiStatusText.textContent = "Connecting to API";
    try {
      await api("/health");
      els.apiStatus.dataset.state = "online";
      els.apiStatusText.textContent = "API online";
    } catch {
      els.apiStatus.dataset.state = "offline";
      els.apiStatusText.textContent = "API offline";
    }
  }

  // ---------- Events ----------
  els.form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (activeSuggestion >= 0) return; // handled by keydown
    runSearch(els.input.value);
  });

  els.input.addEventListener("input", onInput);
  els.input.addEventListener("keydown", onKeyDown);
  els.input.addEventListener("focus", () => {
    if (suggestItems.length) {
      els.suggestions.hidden = false;
      els.input.setAttribute("aria-expanded", "true");
    }
  });

  document.addEventListener("click", (e) => {
    if (!els.form.contains(e.target)) closeSuggestions();
  });

  els.feedTabs.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-category]");
    if (!btn) return;
    els.feedTabs.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    loadFeed(btn.dataset.category);
  });

  els.backBtn.addEventListener("click", backToBrowse);
  els.errorBackBtn.addEventListener("click", backToBrowse);
  els.retryBtn.addEventListener("click", () => runSearch(lastQuery));
  els.apiStatus.addEventListener("click", checkHealth);

  els.brand.addEventListener("click", (e) => {
    e.preventDefault();
    els.input.value = "";
    closeSuggestions();
    backToBrowse();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  // ---------- Init ----------
  checkHealth();
  loadFeed("trending");
})();