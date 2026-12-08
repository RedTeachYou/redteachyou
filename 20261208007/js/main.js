/* =========================================================
   main.js — 007 互動（原生 JS，零相依，可直接雙擊開啟）
   導覽、文字升起、捲動進場、滑動作品列、游標泡泡、
   作品索引預覽、磁吸按鈕、名片傾斜、圖片備援
========================================================= */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const html = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const raf = requestAnimationFrame;

  /* ---------- 導覽：隱藏／顯示、手機選單 ---------- */
  const header = $(".site-header");
  const btn = $(".menu-btn");
  const nav = $("#site-nav");
  let menuOpen = false;

  const setMenu = (open) => {
    menuOpen = open;
    btn?.setAttribute("aria-expanded", String(open));
    btn?.setAttribute("aria-label", open ? "關閉選單" : "開啟選單");
    nav?.classList.toggle("is-open", open);
    html.classList.toggle("is-locked", open);
    header?.classList.remove("is-hidden");
  };
  btn?.addEventListener("click", () => setMenu(!menuOpen));
  nav?.addEventListener("click", (e) => e.target.closest("a") && setMenu(false));
  addEventListener("keydown", (e) => e.key === "Escape" && menuOpen && setMenu(false));
  matchMedia("(min-width: 921px)").addEventListener("change", () => menuOpen && setMenu(false));

  let lastY = scrollY, ticking = false;
  const progress = $(".read-progress");
  const nativeProgress = CSS.supports?.("animation-timeline: scroll()");

  const onScroll = () => {
    ticking = false;
    const y = scrollY;
    header?.classList.toggle("is-solid", y > 24);
    if (!menuOpen) {
      if (y > 240 && y > lastY + 6) header?.classList.add("is-hidden");
      else if (y < lastY - 6 || y <= 240) header?.classList.remove("is-hidden");
    }
    lastY = y;
    if (progress && !nativeProgress) {
      const max = html.scrollHeight - innerHeight;
      progress.style.scale = `${max > 0 ? y / max : 0} 1`;
    }
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; raf(onScroll); } }, { passive: true });
  onScroll();

  /* ---------- 導覽高亮 ---------- */
  const links = $$('.nav-list a[href^="#"]');
  if ("IntersectionObserver" in window) {
    const map = { scope: "experience", info: "experience" };
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const id = map[en.target.id] ?? en.target.id;
        links.forEach((a) => a.getAttribute("href") === `#${id}` ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    $$("main section[id]").forEach((s) => spy.observe(s));
    new IntersectionObserver(([en]) => en.isIntersecting && links.forEach((a) => a.removeAttribute("aria-current")),
      { rootMargin: "-45% 0px -50% 0px" }).observe($("#top"));
  }

  /* ---------- 標題文字逐詞升起 ---------- */
  const seg = "Segmenter" in Intl ? new Intl.Segmenter("zh-Hant", { granularity: "word" }) : null;
  let wordIndex = 0;

  const splitNode = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        const parts = seg ? [...seg.segment(child.textContent)].map((s) => s.segment) : [...child.textContent];
        parts.forEach((p) => {
          if (/^\s+$/.test(p)) { frag.append(p); return; }
          const w = document.createElement("span");
          w.className = "w";
          const inner = document.createElement("span");
          inner.textContent = p;
          inner.style.setProperty("--i", wordIndex++);
          w.append(inner);
          frag.append(w);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1) {
        splitNode(child);
      }
    });
  };

  const splits = $$("[data-split]");
  splits.forEach((el) => {
    el.setAttribute("aria-label", el.textContent.trim());
    wordIndex = 0;
    splitNode(el);
    $$(".w", el).forEach((w) => w.setAttribute("aria-hidden", "true"));
    el.classList.add("is-split");
  });

  /* ---------- 進場觸發 ---------- */
  const targets = $$(".reveal, [data-split]:not([data-split-now])");
  $$(".reveal, .clip").forEach((el) => el.dataset.delay && el.style.setProperty("--d", el.dataset.delay));

  const show = (el) => el.classList.add(el.matches("[data-split]") ? "is-in" : "is-visible");

  const heroDelay = html.classList.contains("has-intro") ? 1500 : 150;
  $$("[data-split-now]").forEach((el) => setTimeout(() => show(el), heroDelay));

  if (reduce || !("IntersectionObserver" in window)) {
    targets.forEach(show);
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { show(en.target); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -9% 0px", threshold: 0.08 });
    targets.forEach((el) => io.observe(el));
  }

  /* ---------- 滑動作品列（拖曳、與版心對齊） ---------- */
  const rail = $("#rail");
  if (rail) {
    const align = () => rail.style.setProperty("--rail-pad", `${Math.max($(".wrap").getBoundingClientRect().left, 0)}px`);
    align();
    addEventListener("resize", align, { passive: true });

    let down = false, moved = false, sx = 0, sl = 0;
    rail.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = true; moved = false; sx = e.clientX; sl = rail.scrollLeft;
    });
    addEventListener("pointermove", (e) => {
      if (!down) return;
      const dx = e.clientX - sx;
      if (!moved && Math.abs(dx) > 6) { moved = true; rail.classList.add("is-dragging"); }
      if (moved) rail.scrollLeft = sl - dx;
    });
    const end = () => { if (!down) return; down = false; rail.classList.remove("is-dragging"); };
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
    rail.addEventListener("click", (e) => { if (moved) { e.preventDefault(); moved = false; } }, true);
  }

  /* ---------- 以下為滑鼠專屬效果 ---------- */
  if (fine && !reduce) {

    /* 游標泡泡（作品卡上顯示「查看」） */
    const cursor = $(".cursor");
    const label = $("#cursor-label");
    let cx = -200, cy = -200, tx = -200, ty = -200, running = false;

    const loop = () => {
      cx += (tx - cx) * 0.2; cy += (ty - cy) * 0.2;
      cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      if (Math.abs(tx - cx) + Math.abs(ty - cy) > 0.1 || cursor.classList.contains("is-on")) raf(loop);
      else running = false;
    };
    const kick = () => { if (!running) { running = true; raf(loop); } };

    document.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      tx = e.clientX; ty = e.clientY;
      const hit = e.target.closest?.("[data-cursor]");
      if (hit && !rail?.classList.contains("is-dragging")) {
        label.textContent = hit.dataset.cursor;
        if (!cursor.classList.contains("is-on")) { cx = tx; cy = ty; }
        cursor.classList.add("is-on");
      } else cursor.classList.remove("is-on");
      kick();
    }, { passive: true });
    document.documentElement.addEventListener("mouseleave", () => cursor.classList.remove("is-on"));

    /* 作品索引：滑過列時，縮圖預覽跟著游標 */
    const peek = $("#peek");
    const peekImg = $("img", peek);
    let px = 0, py = 0, qx = 0, qy = 0, peeking = false;
    const ploop = () => {
      px += (qx - px) * 0.16; py += (qy - py) * 0.16;
      peek.style.transform = `translate3d(${px + 28}px, ${py - 120}px, 0)`;
      if (peeking) raf(ploop);
    };
    $$(".idx").forEach((a) => {
      a.addEventListener("pointerenter", (e) => {
        peekImg.src = a.dataset.thumb;
        px = qx = e.clientX; py = qy = e.clientY;
        peek.classList.add("is-on");
        if (!peeking) { peeking = true; raf(ploop); }
      });
      a.addEventListener("pointermove", (e) => { qx = e.clientX; qy = e.clientY; }, { passive: true });
      a.addEventListener("pointerleave", () => { peek.classList.remove("is-on"); peeking = false; });
    });

    /* 磁吸按鈕 */
    $$("[data-magnetic]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${(e.clientX - r.left - r.width / 2) * 0.22}px`);
        el.style.setProperty("--my", `${(e.clientY - r.top - r.height / 2) * 0.32}px`);
      });
      el.addEventListener("pointerleave", () => { el.style.setProperty("--mx", "0px"); el.style.setProperty("--my", "0px"); });
    });

    /* 名片傾斜 */
    $$("[data-tilt]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateY(${x * 7}deg) rotateX(${-y * 7}deg)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });
  }

  /* ---------- 圖片備援：失敗時保留底圖文字 ---------- */
  $$("img[data-fallback]").forEach((img) => {
    img.addEventListener("error", () => { img.style.display = "none"; }, { once: true });
  });

  const y = $("#year");
  if (y) y.textContent = new Date().getFullYear();
})();
