// Global State
let productsList = [];

// DOM Elements
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const productsContainer = document.getElementById('products-container');
const emptyState = document.getElementById('empty-state');
const resetSearchBtn = document.getElementById('reset-search-btn');
const resultCount = document.getElementById('result-count');
const yearSpan = document.getElementById('year');
const toast = document.getElementById('toast');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    // Set Year
    if (yearSpan) {
        yearSpan.textContent = new Date().getFullYear();
    }

    // Load Lucide Icons initial call (for statically declared ones)
    lucide.createIcons();

    // Fetch Products Data
    fetchProducts();

    // Setup Event Listeners
    setupEventListeners();
});

// Fetch Data from products.json
async function fetchProducts() {
    try {
        // Simulate a small network delay for smooth skeleton demonstration (600ms)
        await new Promise(resolve => setTimeout(resolve, 600));

        const response = await fetch('products.json');
        if (!response.ok) {
            throw new Error('Falha ao carregar arquivo de produtos.');
        }

        productsList = await response.json();
        
        // Filter out items with errors or verify structure
        productsList = productsList.map(prod => ({
            ...prod,
            // Fallback for image
            image: prod.image || 'https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&q=80&w=400'
        }));

        renderProducts(productsList);
        updateResultCount(productsList.length, productsList.length);

    } catch (error) {
        console.error('Erro ao buscar produtos:', error);
        productsContainer.innerHTML = `
            <div class="error-container" style="grid-column: 1/-1; text-align: center; padding: 40px; color: #ef4444;">
                <i data-lucide="alert-triangle" style="width: 48px; height: 48px; margin-bottom: 12px;"></i>
                <p>Ocorreu um erro ao carregar as recomendações. Por favor, tente recarregar a página.</p>
            </div>
        `;
        lucide.createIcons();
    }
}

// Render Products Grid
function renderProducts(products) {
    productsContainer.innerHTML = '';
    
    if (products.length === 0) {
        productsContainer.style.display = 'none';
        emptyState.style.display = 'flex';
        return;
    }
    
    productsContainer.style.display = 'grid';
    emptyState.style.display = 'none';

    products.forEach(product => {
        const card = document.createElement('div');
        card.className = 'product-card';
        
        card.innerHTML = `
            <div class="product-image-container">
                <img src="${product.image}" alt="${product.title}" class="product-img" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&q=80&w=400'">
            </div>
            <div class="product-info">
                <h2 class="product-title">${product.title}</h2>
                <div class="product-actions">
                    <a href="${product.url}" target="_blank" rel="noopener noreferrer" class="btn-buy" id="buy-btn-${product.id}">
                        Ver Produto
                        <i data-lucide="external-link"></i>
                    </a>
                    <button class="btn-share" onclick="copyLink('${product.url}', event)" aria-label="Copiar link" id="share-btn-${product.id}">
                        <i data-lucide="copy"></i>
                    </button>
                </div>
            </div>
        `;
        
        productsContainer.appendChild(card);
    });

    // Re-create icons for dynamic elements
    lucide.createIcons();
}

// Event Listeners Configuration
function setupEventListeners() {
    // Search input typing
    searchInput.addEventListener('input', handleSearch);

    // Clear search click
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        clearSearchBtn.style.display = 'none';
        renderProducts(productsList);
        updateResultCount(productsList.length, productsList.length);
        searchInput.focus();
    });

    // Reset search from empty state
    resetSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        clearSearchBtn.style.display = 'none';
        renderProducts(productsList);
        updateResultCount(productsList.length, productsList.length);
    });
}

// Handle Search Filter Logic
function handleSearch(e) {
    const term = e.target.value.toLowerCase().trim();
    
    // Toggle Clear Button
    if (term.length > 0) {
        clearSearchBtn.style.display = 'flex';
    } else {
        clearSearchBtn.style.display = 'none';
    }

    if (term.length === 0) {
        renderProducts(productsList);
        updateResultCount(productsList.length, productsList.length);
        return;
    }

    // 1. Verificar se o termo digitado é um código exato de produto (ex: "02" ou "2")
    const isNum = !isNaN(term) && term !== '';
    const exactCodeMatch = productsList.find(product => {
        const codeLower = product.code ? String(product.code).toLowerCase().trim() : '';
        const idString = String(product.id);
        
        return codeLower === term || 
               idString === term || 
               (isNum && !isNaN(codeLower) && parseInt(codeLower, 10) === parseInt(term, 10));
    });

    let filtered = [];
    if (exactCodeMatch) {
        // Se encontramos um produto com esse código exato, filtramos apenas ele
        filtered = [exactCodeMatch];
    } else {
        // Senão, fazemos a busca textual clássica por palavras no título
        const searchTerms = term.split(/\s+/).filter(t => t.length > 0);
        filtered = productsList.filter(product => {
            const titleLower = product.title.toLowerCase();
            return searchTerms.every(t => titleLower.includes(t));
        });
    }

    renderProducts(filtered);
    updateResultCount(filtered.length, productsList.length);
}

// Update Results Count Text
function updateResultCount(count, total) {
    if (searchInput.value.trim().length > 0) {
        resultCount.textContent = `${count} ${count === 1 ? 'produto encontrado' : 'produtos encontrados'}`;
    } else {
        resultCount.textContent = `Mostrando ${total} recomendações`;
    }
}

// Copy product link and show toast
window.copyLink = function(url, event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    
    // Attempt copy using clipboard API
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url)
            .then(showToast)
            .catch(err => {
                console.error('Erro ao copiar link:', err);
                fallbackCopy(url);
            });
    } else {
        fallbackCopy(url);
    }
}

// Fallback copy for older browsers or permission issues
function fallbackCopy(text) {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    // Avoid scrolling to bottom
    textArea.style.top = "0";
    textArea.style.left = "0";
    textArea.style.position = "fixed";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();

    try {
        const successful = document.execCommand('copy');
        if (successful) {
            showToast();
        } else {
            console.error('Fallback: Falha ao copiar texto');
        }
    } catch (err) {
        console.error('Fallback: Erro no comando copiar', err);
    }

    document.body.removeChild(textArea);
}

// Show Toast Notification
let toastTimeout;
function showToast() {
    // Clear existing timeout if active
    if (toastTimeout) {
        clearTimeout(toastTimeout);
    }
    
    toast.classList.add('show');
    
    toastTimeout = setTimeout(() => {
        toast.classList.remove('show');
    }, 2500);
}
