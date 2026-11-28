const navigation = document.querySelector('#site-nav');
const menuToggle = document.querySelector('#menu-toggle');
const primaryNavigation = document.querySelector('#primary-navigation');

for (const image of document.querySelectorAll('.hero-image, .about-visual img')) {
  image.addEventListener('error', () => { image.hidden = true; }, { once: true });
}

function updateNavigationSurface() {
  navigation.classList.toggle('is-scrolled', window.scrollY > 24);
}

function setMenuOpen(isOpen) {
  primaryNavigation.classList.toggle('is-open', isOpen);
  menuToggle.setAttribute('aria-expanded', String(isOpen));
  menuToggle.setAttribute('aria-label', isOpen ? 'ปิดเมนู' : 'เปิดเมนู');
  document.body.classList.toggle('menu-open', isOpen);
}

updateNavigationSurface();
window.addEventListener('scroll', updateNavigationSurface, { passive: true });

menuToggle.addEventListener('click', () => {
  setMenuOpen(menuToggle.getAttribute('aria-expanded') !== 'true');
});

primaryNavigation.addEventListener('click', (event) => {
  if (event.target.closest('a')) setMenuOpen(false);
});

document.addEventListener('click', (event) => {
  if (!navigation.contains(event.target)) setMenuOpen(false);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setMenuOpen(false);
});

const revealElements = document.querySelectorAll('.reveal-on-scroll');
const stepCards = document.querySelectorAll('.step-card');
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

stepCards.forEach((card, index) => {
  card.style.setProperty('--reveal-delay', `${Math.min(index * 110, 220)}ms`);
});

function showAllRevealElements() {
  revealElements.forEach((element) => element.classList.add('is-visible'));
}

function setupScrollReveal() {
  if (reducedMotionQuery.matches || !('IntersectionObserver' in window)) {
    showAllRevealElements();
    return;
  }

  try {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.12, rootMargin: '0px 0px -4% 0px' });

    revealElements.forEach((element) => revealObserver.observe(element));
    document.documentElement.classList.add('motion-ready');
  } catch {
    document.documentElement.classList.remove('motion-ready');
    showAllRevealElements();
  }
}

setupScrollReveal();

reducedMotionQuery.addEventListener?.('change', (event) => {
  if (!event.matches) return;
  document.documentElement.classList.remove('motion-ready');
  showAllRevealElements();
});
