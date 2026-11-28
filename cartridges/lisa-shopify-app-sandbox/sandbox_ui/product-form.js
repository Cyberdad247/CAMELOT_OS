/**
 * Enhanced ProductForm Web Component
 * Implements accessible variant resolution against embedded JSON matrix
 * WCAG 2.1 AA compliant, tactile micro-feedback, and Shopify AJAX cart integration.
 * Luxury Minimalist Brutalism // Head Artworks & Lisa E-Commerce
 */

class ProductForm extends HTMLElement {
  constructor() {
    super();
    this.productId = this.dataset.productId;
    this.form = this.querySelector('form');
    this.variantIdInput = this.querySelector('#SelectedVariantId');
    this.priceTarget = this.querySelector('#price-target');
    this.addToCartBtn = this.querySelector('#AddToCartBtn');
    this.addToCartText = this.querySelector('#AddToCartText');
    this.stockNotice = this.querySelector('#StockNotice');
    this.matrixScript = this.querySelector(`#ProductJson-${this.productId}`);

    if (this.matrixScript) {
      try {
        this.variants = JSON.parse(this.matrixScript.textContent);
      } catch (err) {
        console.error('[ProductForm] Failed to parse variant matrix JSON:', err);
        this.variants = [];
      }
    } else {
      this.variants = [];
    }
  }

  connectedCallback() {
    this.addEventListener('change', this.onOptionChange.bind(this));
    if (this.form) {
      this.form.addEventListener('submit', this.onSubmitHandler.bind(this));
    }
  }

  getSelectedOptions() {
    const fieldsets = Array.from(this.querySelectorAll('fieldset.option-group'));
    return fieldsets.map((fieldset) => {
      const checkedRadio = fieldset.querySelector('input[type="radio"]:checked');
      return checkedRadio ? checkedRadio.value : null;
    });
  }

  onOptionChange(event) {
    if (event.target.type !== 'radio') return;

    // Update the live legend text
    const fieldset = event.target.closest('fieldset.option-group');
    if (fieldset) {
      const displaySpan = fieldset.querySelector('.selected-value-display');
      if (displaySpan) {
        displaySpan.textContent = event.target.value;
      }
    }

    const selectedOptions = this.getSelectedOptions();
    const matchedVariant = this.variants.find((variant) => {
      return variant.options.every((optValue, index) => {
        return optValue === selectedOptions[index];
      });
    });

    this.updateFormState(matchedVariant);
  }

  formatMoney(cents) {
    if (typeof cents !== 'number') return '';
    return '$' + (cents / 100).toFixed(2);
  }

  updateFormState(variant) {
    if (!variant) {
      // Combination does not exist
      if (this.variantIdInput) this.variantIdInput.value = '';
      if (this.addToCartBtn) {
        this.addToCartBtn.disabled = true;
        this.addToCartText.textContent = 'Unavailable';
      }
      if (this.stockNotice) {
        this.stockNotice.textContent = 'This custom selection is currently unavailable.';
        this.stockNotice.classList.remove('hidden');
      }
      return;
    }

    // Set hidden variant input for checkout
    if (this.variantIdInput) {
      this.variantIdInput.value = variant.id;
    }

    // Update Price display
    if (this.priceTarget) {
      this.priceTarget.textContent = this.formatMoney(variant.price);
    }

    // Update URL parameter without reload
    const url = new URL(window.location);
    url.searchParams.set('variant', variant.id);
    window.history.replaceState({}, '', url);

    // Update Button and Stock State
    if (!variant.available) {
      if (this.addToCartBtn) {
        this.addToCartBtn.disabled = true;
        this.addToCartText.textContent = 'Sold Out';
      }
      if (this.stockNotice) {
        this.stockNotice.textContent = 'This fragrance & vessel combination is sold out.';
        this.stockNotice.classList.remove('hidden');
      }
    } else {
      if (this.addToCartBtn) {
        this.addToCartBtn.disabled = false;
        this.addToCartText.textContent = `Add to Bag — ${this.formatMoney(variant.price)}`;
      }
      if (this.stockNotice) {
        this.stockNotice.classList.add('hidden');
      }
    }

    // Dispatch custom event for theme and mini-cart drawer hooks
    this.dispatchEvent(new CustomEvent('variant:change', {
      bubbles: true,
      detail: { variant }
    }));
  }

  async onSubmitHandler(event) {
    // If external AJAX cart handling is preferred
    const isAjaxCart = this.hasAttribute('data-ajax-cart');
    if (!isAjaxCart) return; // Allow native POST to /cart/add

    event.preventDefault();
    if (!this.variantIdInput || !this.variantIdInput.value) return;

    this.addToCartBtn.classList.add('loading');
    this.addToCartBtn.disabled = true;

    try {
      const formData = new FormData(this.form);
      const response = await fetch('/cart/add.js', {
        method: 'POST',
        headers: { 'Accept': 'application/json' },
        body: formData
      });

      if (!response.ok) {
        throw new Error(`Cart API error: ${response.statusText}`);
      }

      const item = await response.json();
      this.dispatchEvent(new CustomEvent('cart:item-added', {
        bubbles: true,
        detail: { item }
      }));

      // Trigger global cart drawer open
      window.dispatchEvent(new CustomEvent('cart-drawer:open'));
    } catch (err) {
      console.error('[ProductForm] Cart Add Failed:', err);
      if (this.stockNotice) {
        this.stockNotice.textContent = 'Failed to add item to bag. Please try again.';
        this.stockNotice.classList.remove('hidden');
      }
    } finally {
      this.addToCartBtn.classList.remove('loading');
      this.addToCartBtn.disabled = false;
    }
  }
}

if (!customElements.get('product-form')) {
  customElements.define('product-form', ProductForm);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ProductForm };
}
