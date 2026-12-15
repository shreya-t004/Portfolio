// Shared interactions for every page.
// Kept dependency-free and progressive: content is fully usable without JS.
(() => {
  "use strict";

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  document.documentElement.classList.add("js");

  /* ---------- Header: mobile menu + scrolled state ---------- */
  const header = document.querySelector(".site-header");
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("site-nav");

  const setMenu = (open) => {
    if (!header || !toggle) return;
    header.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };

  if (toggle && nav) {
    toggle.addEventListener("click", () =>
      setMenu(toggle.getAttribute("aria-expanded") !== "true")
    );
    nav.addEventListener("click", (e) => {
      if (e.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && header.classList.contains("is-open")) {
        setMenu(false);
        toggle.focus();
      }
    });
    window.matchMedia("(min-width: 861px)").addEventListener("change", (e) => {
      if (e.matches) setMenu(false);
    });
  }

  if (header) {
    const onScroll = () =>
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ---------- Hide placeholder fields left empty in the HTML ---------- */
  document
    .querySelectorAll(".card-content p:not(.card-summary), .tech-stack")
    .forEach((el) => {
      if (!el.textContent.trim() && !el.children.length)
        el.classList.add("is-empty");
    });

  /* ---------- Card details: short summary on the card, full text in a dialog ---------- */
  const detailGrids = document.querySelectorAll(".card-grid[data-details-label]");
  if (detailGrids.length) {
    const detail = document.createElement("dialog");
    detail.className = "detail-dialog";
    detail.setAttribute("aria-labelledby", "detail-title");
    detail.innerHTML = `
      <div class="dialog-header">
        <h3 id="detail-title"></h3>
        <button type="button" class="dialog-close" data-close aria-label="Close">
          <i class="fas fa-xmark" aria-hidden="true"></i>
        </button>
      </div>
      <div class="dialog-body detail-body">
        <div class="detail-media">
          <img alt="" />
          <p class="detail-meta"></p>
          <p class="detail-issuer"></p>
          <div class="detail-actions"></div>
        </div>
        <div class="detail-text">
          <p class="detail-label"></p>
          <div class="detail-content"></div>
          <p class="detail-label detail-stack-label">Tech stack</p>
          <ul class="chip-list detail-chips"></ul>
        </div>
      </div>`;
    document.body.appendChild(detail);

    const clean = (t) => (t || "").replace(/\s+/g, " ").trim();
    const sentences = (t) =>
      t.split(/(?<=\.)\s+(?=[A-Z0-9])/).map((x) => x.trim()).filter(Boolean);
    const q = (sel) => detail.querySelector(sel);

    const showDetails = (card, asList) => {
      const details = card.querySelector(".card-details");
      const desc = clean(details.querySelector("p")?.textContent);
      const extra = clean(details.querySelector(".tech-stack")?.textContent);
      const img = card.querySelector("img");
      const link = card.querySelector(".card-footer a");

      q("#detail-title").textContent = clean(card.querySelector("h3")?.textContent);
      q(".detail-media img").src = img ? img.src : "";
      q(".detail-media img").alt = img ? img.alt : "";
      q(".detail-meta").textContent = clean(card.querySelector(".card-footer span")?.textContent);
      q(".detail-label").textContent = asList ? "Responsibilities" : "Overview";

      const content = q(".detail-content");
      content.replaceChildren();
      if (asList) {
        const ul = document.createElement("ul");
        ul.className = "detail-list";
        sentences(desc).forEach((line) => {
          const li = document.createElement("li");
          li.textContent = line;
          ul.append(li);
        });
        content.append(ul);
      } else {
        const para = document.createElement("p");
        para.textContent = desc;
        content.append(para);
      }

      // "Tech Stack: a, b" becomes chips; anything else (e.g. "Issued by: X") is shown as a meta line.
      const chips = q(".detail-chips");
      chips.replaceChildren();
      const isStack = /^tech stack:/i.test(extra);
      if (isStack) {
        extra.replace(/^tech stack:\s*/i, "").split(/,\s*(?![^()]*\))/).forEach((t) => {
          const li = document.createElement("li");
          li.textContent = t.trim();
          chips.append(li);
        });
      }
      chips.hidden = q(".detail-stack-label").hidden = !isStack;
      q(".detail-issuer").textContent = isStack ? "" : extra;
      q(".detail-issuer").hidden = isStack || !extra;

      const actions = q(".detail-actions");
      actions.replaceChildren();
      if (link && link.getAttribute("href")) {
        const a = link.cloneNode(true);
        a.className = "btn btn-ghost";
        a.rel = "noopener noreferrer";
        actions.append(a);
      }
      openDialog(detail);
    };

    detailGrids.forEach((grid) => {
      const asList = grid.dataset.detailsStyle === "list";
      grid.querySelectorAll(".card").forEach((card) => {
        const details = card.querySelector(".card-details");
        if (!details) return;
        const desc = clean(details.querySelector("p")?.textContent);
        const summary = card.querySelector(".card-summary");
        // If a summary was left blank but details exist, use the first sentence.
        if (summary && !clean(summary.textContent) && desc)
          summary.textContent = sentences(desc)[0];
        // Keep non-tech-stack meta (e.g. "Issued by: NVIDIA") visible on the card.
        const extra = clean(details.querySelector(".tech-stack")?.textContent);
        if (extra && !/^tech stack:/i.test(extra) && summary) {
          const meta = document.createElement("p");
          meta.className = "card-meta";
          meta.textContent = extra;
          summary.before(meta);
        }
        if (!desc) return;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "card-more";
        btn.setAttribute("aria-haspopup", "dialog");
        btn.innerHTML = `${grid.dataset.detailsLabel} <i class="fas fa-arrow-right" aria-hidden="true"></i>`;
        btn.addEventListener("click", () => showDetails(card, asList));
        details.before(btn);
      });
    });
  }

  /* ---------- Reveal on scroll (staggered) ---------- */
  document
    .querySelectorAll(".card-grid, .skills-grid")
    .forEach((grid) =>
      [...grid.children].forEach((el, i) => {
        el.classList.add("reveal");
        el.style.setProperty("--stagger", String(i % 4));
      })
    );

  const revealEls = document.querySelectorAll(".reveal, .fade-in");
  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealEls.forEach((el) => el.classList.add("is-visible", "visible"));
  } else {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible", "visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    revealEls.forEach((el) => observer.observe(el));
  }

  /* ---------- Dialogs (skill details, project images) ---------- */
  const openDialog = (dialog) => {
    if (!dialog || dialog.open) return;
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    document.body.classList.add("has-dialog");
  };

  document.querySelectorAll("dialog").forEach((dialog) => {
    dialog.addEventListener("close", () =>
      document.body.classList.remove("has-dialog")
    );
    // Click on the dimmed backdrop closes the dialog.
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) dialog.close();
    });
    dialog
      .querySelectorAll("[data-close]")
      .forEach((btn) => btn.addEventListener("click", () => dialog.close()));
  });

  // Whole skill card is a large click target (Fitts's law); the button keeps it keyboard accessible.
  document.querySelectorAll("[data-open]").forEach((trigger) => {
    trigger.addEventListener("click", (e) => {
      if (e.target.closest("dialog")) return;
      if (window.getSelection && String(window.getSelection())) return;
      e.stopPropagation();
      openDialog(document.getElementById(trigger.dataset.open));
    });
  });

  /* ---------- Project image lightbox ---------- */
  const lightbox = document.getElementById("imgModal");
  const lightboxImg = document.getElementById("modalImage");
  if (lightbox && lightboxImg) {
    document.querySelectorAll(".card img").forEach((img) => {
      img.classList.add("is-zoomable");
      img.setAttribute("tabindex", "0");
      img.setAttribute("role", "button");
      img.setAttribute("aria-label", `Enlarge image: ${img.alt}`);
      const show = () => {
        lightboxImg.src = img.src;
        lightboxImg.alt = img.alt;
        openDialog(lightbox);
      };
      img.addEventListener("click", show);
      img.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          show();
        }
      });
    });
  }

  /* ---------- Typing roles (About page) ---------- */
  const typingEl = document.getElementById("typing-text");
  if (typingEl) {
    const phrases = [
      "AI/ML Engineer",
      "Full-Stack Developer",
      "Agentic AI Engineer",
      "Backend Engineer",
      "AI & RAG Engineer",
      "Software Engineer",
      "Problem Solver",
    ];
    let phrase = 0;

    if (reduceMotion) {
      // Swap whole words calmly instead of animating letters.
      setInterval(() => {
        phrase = (phrase + 1) % phrases.length;
        typingEl.textContent = phrases[phrase];
      }, 2500);
    } else {
      let letter = phrases[0].length;
      let deleting = true;
      const tick = () => {
        const current = phrases[phrase];
        if (deleting) {
          letter -= 1;
          typingEl.textContent = current.slice(0, letter);
          if (letter === 0) {
            deleting = false;
            phrase = (phrase + 1) % phrases.length;
          }
          setTimeout(tick, 55);
        } else {
          const next = phrases[phrase];
          letter += 1;
          typingEl.textContent = next.slice(0, letter);
          if (letter === next.length) {
            deleting = true;
            setTimeout(tick, 1600);
          } else setTimeout(tick, 95);
        }
      };
      setTimeout(tick, 1600);
    }
  }

  /* ---------- Footer year ---------- */
  document
    .querySelectorAll("[data-year]")
    .forEach((el) => (el.textContent = String(new Date().getFullYear())));
})();
