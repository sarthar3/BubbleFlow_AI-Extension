document.addEventListener('DOMContentLoaded', () => {
  const backBtn = document.getElementById('back-btn');
  const publishBtn = document.getElementById('publish-btn');
  const searchInput = document.getElementById('search-input');
  const categoryFilter = document.getElementById('category-filter');
  const sortFilter = document.getElementById('sort-filter');
  const recipesGrid = document.getElementById('recipes-grid');
  const publishModal = document.getElementById('publish-modal');
  const confirmPublishBtn = document.getElementById('confirm-publish');
  
  let allRecipes = [];
  
  // Load marketplace recipes
  loadMarketplace();
  
  backBtn.addEventListener('click', () => {
    window.close();
  });
  
  publishBtn.addEventListener('click', () => {
    publishModal.classList.add('active');
  });
  
  document.querySelector('.close-modal').addEventListener('click', () => {
    publishModal.classList.remove('active');
  });
  
  document.querySelector('.cancel-publish').addEventListener('click', () => {
    publishModal.classList.remove('active');
  });
  
  confirmPublishBtn.addEventListener('click', publishRecipe);
  
  searchInput.addEventListener('input', filterRecipes);
  categoryFilter.addEventListener('change', filterRecipes);
  sortFilter.addEventListener('change', filterRecipes);
  
  async function loadMarketplace() {
    try {
      const response = await chrome.runtime.sendMessage({ action: 'fetch_marketplace' });
      
      if (response.recipes) {
        allRecipes = response.recipes;
        updateStats();
        renderRecipes(allRecipes);
      }
    } catch (error) {
      console.error('Failed to load marketplace:', error);
    }
  }
  
  function updateStats() {
    document.getElementById('total-recipes').textContent = allRecipes.length;
    
    chrome.storage.local.get(['publishedRecipes'], (result) => {
      const published = result.publishedRecipes || [];
      document.getElementById('your-recipes').textContent = published.length;
      
      const totalDownloads = published.reduce((sum, r) => sum + (r.downloads || 0), 0);
      document.getElementById('total-downloads').textContent = totalDownloads;
    });
  }
  
  function renderRecipes(recipes) {
    recipesGrid.innerHTML = '';
    
    if (recipes.length === 0) {
      recipesGrid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 40px; color: #9ca3af;">No recipes found</div>';
      return;
    }
    
    recipes.forEach(recipe => {
      const card = document.createElement('div');
      card.className = 'recipe-card';
      card.innerHTML = `
        <div class="recipe-header">
          <div class="recipe-title">${recipe.name}</div>
          <div class="recipe-rating">
            ⭐ ${recipe.rating.toFixed(1)}
          </div>
        </div>
        <div class="recipe-description">${recipe.description}</div>
        <div class="recipe-meta">
          <div class="recipe-author">by ${recipe.author}</div>
          <div class="recipe-downloads">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>
            </svg>
            ${recipe.downloads}
          </div>
        </div>
        <div class="recipe-actions">
          <button class="install-btn" data-id="${recipe.id}">Install</button>
          <button class="preview-btn" data-id="${recipe.id}">Preview</button>
        </div>
      `;
      
      recipesGrid.appendChild(card);
    });
    
    // Add event listeners
    document.querySelectorAll('.install-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        installRecipe(btn.dataset.id);
      });
    });
    
    document.querySelectorAll('.preview-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        previewRecipe(btn.dataset.id);
      });
    });
  }
  
  function filterRecipes() {
    const searchTerm = searchInput.value.toLowerCase();
    const category = categoryFilter.value;
    const sortBy = sortFilter.value;
    
    let filtered = allRecipes.filter(recipe => {
      const matchesSearch = recipe.name.toLowerCase().includes(searchTerm) || 
                           recipe.description.toLowerCase().includes(searchTerm);
      const matchesCategory = category === 'all' || recipe.category === category;
      return matchesSearch && matchesCategory;
    });
    
    // Sort
    if (sortBy === 'popular') {
      filtered.sort((a, b) => b.downloads - a.downloads);
    } else if (sortBy === 'rating') {
      filtered.sort((a, b) => b.rating - a.rating);
    } else if (sortBy === 'recent') {
      filtered.sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));
    }
    
    renderRecipes(filtered);
  }
  
  async function installRecipe(recipeId) {
    const recipe = allRecipes.find(r => r.id === recipeId);
    if (!recipe) return;
    
    try {
      // Load the recipe steps into storage
      chrome.storage.local.get(['savedRecipes'], (result) => {
        const saved = result.savedRecipes || [];
        saved.push({
          ...recipe,
          installedAt: new Date().toISOString()
        });
        chrome.storage.local.set({ savedRecipes: saved }, () => {
          alert(`Recipe "${recipe.name}" installed successfully!`);
          
          // Update download count
          recipe.downloads++;
          renderRecipes(allRecipes);
        });
      });
    } catch (error) {
      console.error('Failed to install recipe:', error);
      alert('Failed to install recipe');
    }
  }
  
  function previewRecipe(recipeId) {
    const recipe = allRecipes.find(r => r.id === recipeId);
    if (!recipe) return;
    
    alert(`Preview: ${recipe.name}\n\nSteps: ${recipe.steps?.length || 0}\n\n${recipe.description}`);
  }
  
  async function publishRecipe() {
    const name = document.getElementById('recipe-name').value.trim();
    const description = document.getElementById('recipe-description').value.trim();
    const category = document.getElementById('recipe-category').value;
    const tags = document.getElementById('recipe-tags').value.trim();
    
    if (!name || !description) {
      alert('Please fill in all required fields');
      return;
    }
    
    // Get current workflow steps
    chrome.storage.local.get(['currentWorkflow'], async (result) => {
      const workflow = result.currentWorkflow || { steps: [] };
      
      const recipe = {
        name,
        description,
        category,
        tags: tags.split(',').map(t => t.trim()),
        steps: workflow.steps,
        author: 'You',
        createdAt: new Date().toISOString()
      };
      
      try {
        const response = await chrome.runtime.sendMessage({
          action: 'publish_recipe',
          recipe
        });
        
        if (response.success) {
          alert('Recipe published successfully!');
          publishModal.classList.remove('active');
          loadMarketplace();
        }
      } catch (error) {
        console.error('Failed to publish recipe:', error);
        alert('Failed to publish recipe');
      }
    });
  }
});

// Made with Bob
