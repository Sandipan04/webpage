document.addEventListener("DOMContentLoaded", async () => {
    const [dbProfileRaw, dbContactsRaw, dbSkillsRaw, dbResearchRaw, dbLabRaw] = await Promise.all([
        fetchAPI("/profile"),
        fetchAPI("/contacts"),
        fetchAPI("/skills"),
        fetchAPI("/research"),
        fetchAPI("/lab"),
    ]);

    const dbProfile = Array.isArray(dbProfileRaw) ? dbProfileRaw[0] || {} : dbProfileRaw || {};
    const dbContacts = normalizeList(dbContactsRaw);
    const dbSkills = normalizeList(dbSkillsRaw);
    const dbResearch = normalizeList(dbResearchRaw).sort((a, b) => (b.sort_order || 0) - (a.sort_order || 0));
    const dbLab = normalizeList(dbLabRaw).sort((a, b) => {
        const orderA = a.sort_order !== undefined && a.sort_order !== null ? Number(a.sort_order) : Number(a.id || 0);
        const orderB = b.sort_order !== undefined && b.sort_order !== null ? Number(b.sort_order) : Number(b.id || 0);
        return orderA - orderB;
    });

    const data = {
        hero: {
            name: dbProfile.name || "Sandipan Samanta",
            tagline: dbProfile.tagline || "Integrated MSc Mathematics, NISER Bhubaneswar",
            photo: dbProfile.profile_image_url || "https://placehold.net/240x264?text=Profile",
        },
        about_markdown: dbProfile.about_markdown || "",
        contacts: dbContacts,
        skills: dbSkills.map((s) => ({
            category: s.category,
            items: parseJsonSafe(s.items_json, []),
        })),
        featuredResearch: dbResearch.slice(0, 3),
        featuredLab: dbLab.slice(0, 2),
    };

    renderHomeHero(data.hero);
    renderAboutAndContact(data);
    renderFeaturedWork(data.featuredResearch, data.featuredLab);
    renderSkillsTable(data.skills);

    if (window.MathJax && typeof MathJax.typesetPromise === "function") {
        MathJax.typesetPromise().catch((err) => console.warn("MathJax error", err));
    }

    if (typeof window.initScrollObserver === "function") {
        window.initScrollObserver();
    }
    if (typeof window.initMarginaliaScrollSpy === "function") {
        window.initMarginaliaScrollSpy();
    }
});

function normalizeList(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw.data)) return raw.data;
    return [];
}

function parseJsonSafe(value, fallback = []) {
    if (!value) return fallback;
    try {
        return typeof value === "string" ? JSON.parse(value) : value;
    } catch {
        return fallback;
    }
}

function renderHomeHero(heroData) {
    const heroContent = document.getElementById("hero-content");
    if (!heroContent) return;

    heroContent.innerHTML = `
        <div class="hero-text-wrap">
            <span class="hero-kicker font-mono">NISER Bhubaneswar · Harmonic &amp; Functional Analysis</span>
            <h1 class="hero-title">${escapeHtml(heroData.name)}</h1>
            <p class="hero-subtitle">${escapeHtml(heroData.tagline)}</p>
            <div class="hero-actions">
                <a href="academics.html" class="btn-primary">
                    View Research <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
                </a>
                <a href="lab.html" class="btn-secondary">
                    Explore The Lab
                </a>
            </div>
        </div>

        <figure class="hero-portrait-frame">
            <div class="hero-image-box">
                <img
                    src="${escapeHtml(heroData.photo)}"
                    alt="${escapeHtml(heroData.name)}"
                    class="hero-image"
                    onerror="this.src='https://placehold.net/240x264?text=Profile'"
                />
            </div>
            <figcaption class="hero-portrait-caption">
                <span>Fig 01 · Portrait</span>
                <span>NISER</span>
            </figcaption>
        </figure>
    `;
}

function renderAboutAndContact(data) {
    const grid = document.getElementById("about-contact-grid");
    if (!grid) return;

    const parsedAbout =
        typeof marked !== "undefined" && data.about_markdown
            ? marked.parse(data.about_markdown)
            : escapeHtml(data.about_markdown || "Biography unavailable.");

    grid.innerHTML = `
        <div class="editorial-bio animate-on-scroll">
            <div class="markdown-content">${parsedAbout}</div>
        </div>
        <aside class="contact-ledger animate-on-scroll">
            <div class="ledger-heading">
                <span>Correspondence</span>
                <span class="ledger-heading-meta">${data.contacts.length} ${data.contacts.length === 1 ? "channel" : "channels"}</span>
            </div>
            <div class="contact-list">
                ${
                    data.contacts.length
                        ? data.contacts
                              .map(
                                  (c) => `
                            <a href="${escapeHtml(c.url)}" class="contact-item" target="_blank" rel="noopener noreferrer">
                                <i class="${escapeHtml(c.icon)}" aria-hidden="true"></i>
                                <span>${escapeHtml(c.label)}</span>
                                <i class="fa-solid fa-arrow-up-right-from-square contact-arrow" aria-hidden="true"></i>
                            </a>
                        `,
                              )
                              .join("")
                        : '<p style="color: var(--text-muted); font-size: var(--fs-sm); padding: 8px 0;">No contact links configured.</p>'
                }
            </div>
        </aside>
    `;
}

function renderFeaturedWork(researchList, labList) {
    const container = document.getElementById("featured-work");
    if (!container) return;

    const items = [
        ...researchList.map((r) => ({
            kind: "Research",
            date: r.timeline || "",
            title: r.title,
            desc: [r.subtitle, r.place, r.guide ? `Guide: ${r.guide}` : ""].filter(Boolean).join(" · "),
            href: "academics.html",
            linkLabel: "Read in Academics",
        })),
        ...labList.map((p) => {
            const tags = parseJsonSafe(p.tags_json, []);
            return {
                kind: `Lab · ${p.status || "Project"}`,
                date: tags.slice(0, 2).join(" / "),
                title: p.title || "Untitled Project",
                desc: p.subtitle || stripMarkdown(p.description || "").slice(0, 140),
                href: "lab.html",
                linkLabel: "Open in The Lab",
            };
        }),
    ];

    if (!items.length) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fa-regular fa-folder-open" aria-hidden="true"></i>
                <p>Featured research and lab highlights will appear here once loaded.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = items
        .map(
            (item, idx) => `
            <article class="work-row animate-on-scroll">
                <span class="work-idx">${String(idx + 1).padStart(2, "0")}</span>
                <div class="work-main">
                    <div class="work-kicker-row">
                        <span class="work-kind">${escapeHtml(item.kind)}</span>
                    </div>
                    <h3 class="work-title">${escapeHtml(item.title)}</h3>
                    ${item.desc ? `<p class="work-desc">${escapeHtml(item.desc)}${item.desc.length >= 140 ? "..." : ""}</p>` : ""}
                </div>
                <div class="work-aside">
                    ${item.date ? `<span class="work-date">${escapeHtml(item.date)}</span>` : ""}
                    <a href="${item.href}" class="work-link">
                        ${item.linkLabel} <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
                    </a>
                </div>
            </article>
        `,
        )
        .join("");
}

function stripMarkdown(md) {
    return String(md)
        .replace(/[#*_`>\[\]]/g, "")
        .replace(/\([^)]*\)/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

function renderSkillsTable(skills) {
    const grid = document.getElementById("skills-grid");
    if (!grid) return;

    if (!skills.length) {
        grid.innerHTML = `<div class="empty-state"><p>No skill categories available.</p></div>`;
        return;
    }

    grid.innerHTML = skills
        .map(
            (skillGroup) => `
            <div class="spec-row animate-on-scroll">
                <div class="spec-category">
                    <span class="spec-category-name">${escapeHtml(skillGroup.category)}</span>
                    <span class="spec-category-count">${String(skillGroup.items.length).padStart(2, "0")}</span>
                </div>
                <div class="skill-tags-wrap">
                    ${skillGroup.items
                        .map((item) =>
                            item.url
                                ? `<a href="${escapeHtml(item.url)}" class="tag-chip" target="_blank" rel="noopener noreferrer">${escapeHtml(item.label)}</a>`
                                : `<span class="tag-chip">${escapeHtml(item.label)}</span>`,
                        )
                        .join("")}
                </div>
            </div>
        `,
        )
        .join("");
}
