// Apply saved theme immediately before first paint (light-first warm monograph)
(function initTheme() {
    const savedTheme = localStorage.getItem("theme") || "light";
    document.documentElement.setAttribute("data-theme", savedTheme);
})();

window.toggleTheme = function () {
    const current = document.documentElement.getAttribute("data-theme") || "light";
    const next = current === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
    updateThemeIcon(next);
    document.dispatchEvent(new CustomEvent("themechange", { detail: { theme: next } }));
};

function updateThemeIcon(theme) {
    const btn = document.getElementById("theme-toggle");
    if (!btn) return;
    const isDark = theme === "dark";
    btn.innerHTML = isDark
        ? '<i class="fa-solid fa-sun" aria-hidden="true"></i>'
        : '<i class="fa-solid fa-moon" aria-hidden="true"></i>';
    btn.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
    btn.setAttribute("title", isDark ? "Switch to light mode" : "Switch to dark mode");
}

document.addEventListener("DOMContentLoaded", () => {
    renderGlobalNav();
    updateThemeIcon(document.documentElement.getAttribute("data-theme") || "light");
    renderGlobalFooter();
    initMobileMenu();
    initScrollObserver();
    initMarginaliaScrollSpy();

    if (typeof window.initBackground === "function") {
        window.initBackground();
    }
});

function renderGlobalNav() {
    const nav = document.getElementById("main-nav");
    const navLinksContainer = document.getElementById("nav-links");
    if (!nav || !navLinksContainer) return;

    if (!nav.getAttribute("aria-label")) {
        nav.setAttribute("aria-label", "Primary");
    }

    if (!nav.querySelector(".nav-inner")) {
        const inner = document.createElement("div");
        inner.className = "nav-inner";

        const menuToggle = document.getElementById("mobile-menu");

        const brandLink = document.createElement("a");
        brandLink.href = "index.html";
        brandLink.className = "nav-brand";
        brandLink.innerHTML = 'Sandipan Samanta<span class="nav-brand-dot">.</span>';

        inner.appendChild(brandLink);
        inner.appendChild(navLinksContainer);

        const controls = document.createElement("div");
        controls.className = "nav-controls";

        const themeBtn = document.createElement("button");
        themeBtn.id = "theme-toggle";
        themeBtn.type = "button";
        themeBtn.className = "theme-btn";
        themeBtn.addEventListener("click", window.toggleTheme);
        controls.appendChild(themeBtn);

        if (menuToggle) {
            if (menuToggle.tagName !== "BUTTON") {
                menuToggle.setAttribute("role", "button");
                menuToggle.setAttribute("tabindex", "0");
            }
            menuToggle.setAttribute("aria-label", "Toggle navigation menu");
            menuToggle.setAttribute("aria-expanded", "false");
            controls.appendChild(menuToggle);
        }

        inner.appendChild(controls);
        nav.innerHTML = "";
        nav.appendChild(inner);
    } else {
        const existingThemeBtn = document.getElementById("theme-toggle");
        if (existingThemeBtn && !existingThemeBtn.dataset.bound) {
            existingThemeBtn.addEventListener("click", window.toggleTheme);
            existingThemeBtn.dataset.bound = "true";
        }
    }

    const path = window.location.pathname;
    const isHome = path.endsWith("/") || path.includes("index");
    const links = [
        { href: "index.html", label: "Home", active: isHome },
        { href: "academics.html", label: "Academics", active: path.includes("academics") },
        { href: "extracurriculars.html", label: "Extracurriculars", active: path.includes("extracurriculars") },
        { href: "lab.html", label: "The Lab", active: path.includes("lab") },
        { href: "gallery.html", label: "Gallery", active: path.includes("gallery") },
    ];

    const existingLinks = Array.from(navLinksContainer.querySelectorAll("a"));
    if (existingLinks.length === links.length) {
        existingLinks.forEach((anchor, index) => {
            const target = links[index];
            anchor.classList.toggle("active", target.active);
            if (target.active) {
                anchor.setAttribute("aria-current", "page");
            } else {
                anchor.removeAttribute("aria-current");
            }
        });
    } else {
        navLinksContainer.innerHTML = links
            .map(
                (l) =>
                    `<a href="${l.href}" class="${l.active ? "active" : ""}" ${l.active ? 'aria-current="page"' : ""}>${l.label}</a>`,
            )
            .join("");
    }

    updateThemeIcon(document.documentElement.getAttribute("data-theme") || "light");
}

function renderGlobalFooter() {
    const footer = document.getElementById("site-footer");
    if (!footer) return;

    const year = new Date().getFullYear();
    footer.innerHTML = `
        <div class="footer-inner">
            <div class="footer-brand">
                <strong>Sandipan Samanta</strong>
                <span class="font-mono">© ${year}</span>
            </div>
            <div class="footer-nav">
                <a href="index.html">Home</a>
                <a href="academics.html">Academics</a>
                <a href="extracurriculars.html">Extracurriculars</a>
                <a href="lab.html">The Lab</a>
                <a href="gallery.html">Gallery</a>
            </div>
        </div>
    `;
}

function initMobileMenu() {
    const menuToggle = document.getElementById("mobile-menu");
    const navLinks = document.getElementById("nav-links");
    if (!menuToggle || !navLinks) return;

    const icon = menuToggle.querySelector("i");

    function setOpen(open) {
        navLinks.classList.toggle("active", open);
        menuToggle.setAttribute("aria-expanded", String(open));
        if (icon) {
            icon.classList.toggle("fa-bars", !open);
            icon.classList.toggle("fa-xmark", open);
        }
    }

    menuToggle.addEventListener("click", (e) => {
        e.stopPropagation();
        setOpen(!navLinks.classList.contains("active"));
    });

    if (menuToggle.tagName !== "BUTTON") {
        menuToggle.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setOpen(!navLinks.classList.contains("active"));
            }
        });
    }

    document.addEventListener("click", (e) => {
        if (navLinks.classList.contains("active") && !navLinks.contains(e.target) && !menuToggle.contains(e.target)) {
            setOpen(false);
        }
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && navLinks.classList.contains("active")) {
            setOpen(false);
            menuToggle.focus();
        }
    });
}

window.initScrollObserver = function initScrollObserver() {
    const elements = document.querySelectorAll(".animate-on-scroll");
    if (!elements.length) return;

    const reveal = (el) => el.classList.add("visible");

    if (!("IntersectionObserver" in window)) {
        elements.forEach(reveal);
        return;
    }

    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    reveal(entry.target);
                    observer.unobserve(entry.target);
                }
            });
        },
        { threshold: 0.01, rootMargin: "0px 0px 80px 0px" },
    );

    elements.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight + 80) {
            reveal(el);
        } else {
            observer.observe(el);
        }
    });

    setTimeout(() => {
        document.querySelectorAll(".animate-on-scroll:not(.visible)").forEach(reveal);
    }, 600);
};

window.initMarginaliaScrollSpy = function initMarginaliaScrollSpy() {
    const railLinks = Array.from(document.querySelectorAll(".rail-nav a[href^='#']"));
    if (!railLinks.length) return;

    const targets = railLinks
        .map((a) => ({ link: a, el: document.querySelector(a.getAttribute("href")) }))
        .filter((item) => item.el);

    if (!targets.length) return;

    function updateActive() {
        const scrollY = window.scrollY + 120;
        let current = targets[0];
        const atBottom =
            window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;

        if (atBottom) {
            current = targets[targets.length - 1];
        } else {
            for (const item of targets) {
                const top = item.el.getBoundingClientRect().top + window.scrollY;
                if (top <= scrollY) {
                    current = item;
                }
            }
        }
        railLinks.forEach((a) => a.classList.remove("active"));
        if (current) {
            current.link.classList.add("active");
            const activeLabel = document.getElementById("rail-active-section");
            if (activeLabel) {
                activeLabel.textContent = current.link.dataset.section || current.link.textContent.trim();
            }
        }
    }

    window.addEventListener("scroll", updateActive, { passive: true });
    updateActive();
};

window.escapeHtml = function escapeHtml(unsafe) {
    if (unsafe === null || unsafe === undefined) return "";
    return String(unsafe).replace(/[&<"'>]/g, (m) => ({
        "&": "&amp;",
        "<": "&lt;",
        '"': "&quot;",
        "'": "&#039;",
        ">": "&gt;",
    }[m]));
};

window.toggleDescriptionPanel = function toggleDescriptionPanel(btn) {
    const panel = btn.nextElementSibling;
    if (!panel) return;
    const expanded = panel.classList.toggle("expanded");
    btn.setAttribute("aria-expanded", String(expanded));
    btn.innerHTML = expanded
        ? '<i class="fa-solid fa-align-left" aria-hidden="true"></i> Hide Description'
        : '<i class="fa-solid fa-align-left" aria-hidden="true"></i> View Description';
};
