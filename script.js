(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ===== Loader =====
  const loader = $("#loader");
  if (loader) {
    document.body.classList.add("loading");
    const shownAt = Date.now();
    let closed = false;

    const closeLoader = () => {
      if (closed) return;
      closed = true;
      // Show it for at least 1.2s so it doesn't flash, then fade out
      const wait = Math.max(0, 1200 - (Date.now() - shownAt));
      setTimeout(() => {
        loader.classList.add("hide");
        document.body.classList.remove("loading");
        setTimeout(() => loader.remove(), 600);
      }, wait);
    };

    if (document.readyState === "complete") closeLoader();
    else window.addEventListener("load", closeLoader);
    setTimeout(closeLoader, 4000); // failsafe: slow or missing images never trap the visitor
  }

  // ===== Navigation =====
  const navbar = $(".navbar");
  const toggle = $("#menu-toggle");
  const links = $("#nav-links");

  const setMenu = (open) => {
    links.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    toggle.firstElementChild.className = open ? "fa-solid fa-xmark" : "fa-solid fa-bars";
  };

  toggle.addEventListener("click", () => setMenu(!links.classList.contains("open")));
  links.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
  document.addEventListener("click", (e) => { if (!e.target.closest(".navbar")) setMenu(false); });

  window.addEventListener("scroll", () => {
    navbar.classList.toggle("scrolled", window.scrollY > 50);
  }, { passive: true });

  // Highlight the link of the section in view
  const navItems = [...document.querySelectorAll(".nav-item[href^='#']")];
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      navItems.forEach((a) => a.classList.toggle("current", a.getAttribute("href") === "#" + entry.target.id));
    });
  }, { rootMargin: "-40% 0px -55% 0px" });
  navItems.forEach((a) => {
    const target = document.getElementById(a.getAttribute("href").slice(1));
    if (target) observer.observe(target);
  });

  // ===== Gallery =====
  const gallery = $("#gallery");
  const stage = $("#gallery-slider");
  const dotsBox = $("#dots");
  let slides = [...stage.querySelectorAll(".slide")];
  let index = 0;
  let timer = null;

  function buildDots() {
    dotsBox.innerHTML = "";
    slides.forEach((_, i) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.setAttribute("aria-label", `Show photo ${i + 1}`);
      dot.addEventListener("click", () => { show(i); restart(); });
      dotsBox.appendChild(dot);
    });
  }

  function show(i) {
    if (!slides.length) return;
    index = (i + slides.length) % slides.length;
    slides.forEach((s, n) => s.classList.toggle("active", n === index));
    [...dotsBox.children].forEach((d, n) => {
      if (n === index) d.setAttribute("aria-current", "true");
      else d.removeAttribute("aria-current");
    });
  }

  function stop() { clearInterval(timer); timer = null; }
  function start() {
    stop();
    if (reduceMotion || slides.length < 2) return;
    timer = setInterval(() => show(index + 1), 5000);
  }
  function restart() { start(); }

  function removeSlide(slide) {
    if (!slide.isConnected) return;
    slide.remove();
    slides = slides.filter((s) => s !== slide);
    if (!slides.length) {
      gallery.hidden = true;
      $("#gallery-link").parentElement.hidden = true;
      stop();
      return;
    }
    buildDots();
    show(Math.min(index, slides.length - 1));
    start();
  }

  // Drop photos that fail to load instead of showing broken images
  slides.forEach((slide) => {
    const img = slide.querySelector("img");
    img.addEventListener("error", () => removeSlide(slide));
    if (img.complete && img.naturalWidth === 0) removeSlide(slide);
  });

  if (slides.length) {
    buildDots();
    show(0);
    start();
  }

  $("#prev").addEventListener("click", () => { show(index - 1); restart(); });
  $("#next").addEventListener("click", () => { show(index + 1); restart(); });

  // Arrow keys only work while the gallery itself has focus
  stage.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") { show(index + 1); restart(); }
    if (e.key === "ArrowLeft") { show(index - 1); restart(); }
  });

  // Pause while hovering or focusing
  gallery.addEventListener("mouseenter", stop);
  gallery.addEventListener("mouseleave", start);
  gallery.addEventListener("focusin", stop);
  gallery.addEventListener("focusout", start);

  // Swipe
  let startX = 0;
  stage.addEventListener("touchstart", (e) => { startX = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 50) { show(index + (dx < 0 ? 1 : -1)); restart(); }
  });

  // ===== Contact form =====
  const form = $("#contact-form");
  const status = $("#form-status");
  const sendBtn = $("#send-btn");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (form.elements._gotcha.value) return; // spam bot filled the hidden field

    status.textContent = "";
    sendBtn.disabled = true;
    sendBtn.textContent = "Sending...";

    try {
      const res = await fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw new Error("Request failed");
      form.reset();
      form.hidden = true;
      $("#thank-you").hidden = false;
    } catch {
      status.textContent = "Your message was not sent. Check your connection and try again, or email me directly.";
      sendBtn.disabled = false;
      sendBtn.textContent = "Send message";
    }
  });

  // ===== Language (Google Translate) =====
  const select = $("#language");
  const saved = document.cookie.match(/(?:^|;\s*)googtrans=\/en\/([\w-]+)/);

  if (saved) {
    select.value = saved[1];
    window.googleTranslateElementInit = () => {
      new google.translate.TranslateElement(
        { pageLanguage: "en", autoDisplay: false },
        "google_translate_element"
      );
    };
    const s = document.createElement("script");
    s.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
    document.head.appendChild(s);
  }

  select.addEventListener("change", () => {
    const lang = select.value;
    const expire = "expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    document.cookie = `googtrans=; ${expire}`;
    document.cookie = `googtrans=; ${expire}; domain=${location.hostname}`;
    if (lang !== "en") document.cookie = `googtrans=/en/${lang}; path=/`;
    location.reload();
  });

  // ===== Footer year =====
  $("#year").textContent = new Date().getFullYear();
})();
