(function () {
  'use strict';

  const PALETTES = [
    { id: 'mist', name: 'Nordic Mist', swatch: '#9ec2cd' },
    { id: 'sage', name: 'Sage Stone', swatch: '#9eb59c' },
    { id: 'sand', name: 'Warm Sand', swatch: '#cdbba6' },
    { id: 'slate', name: 'Coastal Slate', swatch: '#97afc7' },
    { id: 'mono', name: 'Monochrome', swatch: '#6b7280' },
    { id: 'clay', name: 'Soft Clay', swatch: '#c9a390' }
  ];

  const PALETTE_KEY = 'hypereyz_suite_palette';
  const validIds = new Set(PALETTES.map((p) => p.id));

  function getSavedPalette() {
    try {
      const p = localStorage.getItem(PALETTE_KEY);
      return validIds.has(p) ? p : 'mist';
    } catch (e) {
      return 'mist';
    }
  }

  function applyPalette(id) {
    const p = validIds.has(id) ? id : 'mist';
    document.documentElement.dataset.palette = p;
    if (document.body && document.body.dataset) {
      delete document.body.dataset.palette;
    }
    try { localStorage.setItem(PALETTE_KEY, p); } catch (e) {}
    document.querySelectorAll('[data-ed-palette]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.edPalette === p);
    });
  }

  function syncThemeState() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (document.body) {
      document.body.classList.toggle('theme-dark', isDark);
    }
    document.querySelectorAll('[data-appearance-btn]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.appearanceBtn === (isDark ? 'dark' : 'light'));
    });
  }

  function mountPaletteControls() {
    // Remove legacy top utility strip if ever present
    const legacyBar = document.getElementById('edUtilityStrip');
    if (legacyBar) legacyBar.remove();

    const slot = document.getElementById('layoutPalettePills');
    if (slot) {
      slot.innerHTML = PALETTES.map(
        (p) =>
          `<button type="button" class="mood-swatch-btn" data-ed-palette="${p.id}">` +
          `<span class="swatch-dot" style="background:${p.swatch};"></span>${p.name}` +
          `</button>`
      ).join('');

      slot.querySelectorAll('[data-ed-palette]').forEach((btn) => {
        btn.addEventListener('click', () => applyPalette(btn.dataset.edPalette));
      });
    }

    document.querySelectorAll('[data-appearance-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const want = btn.dataset.appearanceBtn;
        const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        if (want === cur) return;
        const nativeBtn = document.getElementById('themeBtn');
        if (nativeBtn) {
          nativeBtn.click();
        } else {
          document.documentElement.setAttribute('data-theme', want);
          syncThemeState();
        }
      });
    });

    const obs = new MutationObserver(() => syncThemeState());
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    applyPalette(getSavedPalette());
    syncThemeState();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountPaletteControls);
  } else {
    mountPaletteControls();
  }
})();
