const menu = document.querySelector(".menu");
const nav = document.querySelector("nav");
function setMenu(open) {
  nav.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
}
menu.hidden = false;
menu.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
document.addEventListener("click", (e) => {
  if (!menu.contains(e.target)) setMenu(false);
});
document.addEventListener("focusin", (e) => {
  if (!nav.contains(e.target) && !menu.contains(e.target)) setMenu(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && nav.classList.contains("open")) {
    setMenu(false);
    menu.focus();
  }
});

if ("IntersectionObserver" in window) {
  const reveal = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("seen");
          reveal.unobserve(entry.target);
        }
      }
    },
    { rootMargin: "0px 0px -7%" },
  );
  const story = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        entry.target.classList.toggle(
          "seen",
          entry.isIntersecting || entry.boundingClientRect.top < 0,
        );
      }
    },
    { rootMargin: "0px 0px -29%" },
  );
  document.querySelectorAll(".reveal").forEach((node) => reveal.observe(node));
  document.querySelectorAll(".bio span").forEach((node) => story.observe(node));
  document.documentElement.classList.add("js");
}
