(function() {
  'use strict';

  const DELETE_DELAY = 800;
  const MENU_OPEN_DELAY = 400;

  let controlsAdded = false;

  function isWatchLaterPage() {
    const url = new URL(window.location.href);
    return url.pathname === '/playlist' && url.searchParams.get('list') === 'WL';
  }

  function injectStyles() {
    if (document.getElementById('bulk-remove-styles')) return;

    const styles = document.createElement('style');
    styles.id = 'bulk-remove-styles';
    styles.textContent = `
      #bulk-remove-toolbar {
        position: fixed;
        bottom: 24px;
        right: 24px;
        z-index: 9999;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 20px;
        background: #1f1f1f;
        border-radius: 48px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        font-family: Roboto, Arial, sans-serif;
      }

      #bulk-remove-toolbar.light {
        background: #fff;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      }

      #bulk-remove-toolbar .bulk-checkbox {
        width: 20px;
        height: 20px;
        cursor: pointer;
        accent-color: #cc0000;
      }

      #bulk-remove-toolbar button {
        padding: 8px 16px;
        border: none;
        border-radius: 18px;
        font-size: 14px;
        font-weight: 500;
        cursor: pointer;
        transition: opacity 0.2s;
      }

      #bulk-remove-toolbar button:disabled {
        opacity: 0.4;
        cursor: not-allowed;
      }

      #bulk-remove-toolbar .select-all-btn {
        background: #3ea6ff;
        color: #0f0f0f;
      }

      #bulk-remove-toolbar .delete-btn {
        background: #cc0000;
        color: white;
      }

      #bulk-remove-toolbar .status {
        font-size: 13px;
        color: #aaa;
        min-width: 80px;
      }

      #bulk-remove-toolbar.light .status {
        color: #666;
      }

      .video-bulk-checkbox {
        width: 18px;
        height: 18px;
        margin-right: 8px;
        cursor: pointer;
        accent-color: #cc0000;
        flex-shrink: 0;
      }
    `;
    document.head.appendChild(styles);
  }

  function isDarkMode() {
    return document.body.classList.contains('dark') || 
           document.querySelector('ytd-app')?.classList.contains('dark') ||
           document.documentElement.getAttribute('dark') === 'true';
  }

  function getMenuItemText() {
    const menuItems = document.querySelectorAll('ytd-menu-service-item-renderer');
    for (const item of menuItems) {
      const text = item.textContent.toLowerCase();
      if (text.includes('remove from watch later')) {
        return item;
      }
    }
    return null;
  }

  async function deleteVideo(videoElement) {
    const menuButton = videoElement.querySelector('#menu #button');
    if (!menuButton) return false;

    menuButton.click();
    await wait(MENU_OPEN_DELAY);

    const menuItem = getMenuItemText();
    if (menuItem) {
      menuItem.click();
      await wait(DELETE_DELAY);
      return true;
    }

    document.body.click();
    return false;
  }

  function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  function addToolbar() {
    if (controlsAdded) return;

    const existingToolbar = document.getElementById('bulk-remove-toolbar');
    if (existingToolbar) {
      existingToolbar.remove();
    }

    const toolbar = document.createElement('div');
    toolbar.id = 'bulk-remove-toolbar';
    if (!isDarkMode()) {
      toolbar.classList.add('light');
    }

    const selectAllCheckbox = document.createElement('input');
    selectAllCheckbox.type = 'checkbox';
    selectAllCheckbox.className = 'bulk-checkbox';
    selectAllCheckbox.title = 'Select All';

    const selectAllBtn = document.createElement('button');
    selectAllBtn.className = 'select-all-btn';
    selectAllBtn.textContent = 'Select All';

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'delete-btn';
    deleteBtn.textContent = 'Delete Selected';
    deleteBtn.disabled = true;

    const statusSpan = document.createElement('span');
    statusSpan.className = 'status';
    statusSpan.textContent = '0 selected';

    toolbar.appendChild(selectAllCheckbox);
    toolbar.appendChild(selectAllBtn);
    toolbar.appendChild(deleteBtn);
    toolbar.appendChild(statusSpan);
    document.body.appendChild(toolbar);

    selectAllCheckbox.addEventListener('change', (e) => {
      const checkboxes = document.querySelectorAll('.video-bulk-checkbox');
      checkboxes.forEach(cb => {
        cb.checked = e.target.checked;
      });
      selectAllBtn.textContent = e.target.checked ? 'Deselect All' : 'Select All';
      updateStatus();
    });

    selectAllBtn.addEventListener('click', () => {
      const checkboxes = document.querySelectorAll('.video-bulk-checkbox');
      const allChecked = Array.from(checkboxes).every(cb => cb.checked);
      
      checkboxes.forEach(cb => {
        cb.checked = !allChecked;
      });
      
      selectAllCheckbox.checked = !allChecked;
      selectAllBtn.textContent = allChecked ? 'Select All' : 'Deselect All';
      updateStatus();
    });

    deleteBtn.addEventListener('click', async () => {
      const selected = document.querySelectorAll('.video-bulk-checkbox:checked');
      if (selected.length === 0) return;

      deleteBtn.disabled = true;
      selectAllCheckbox.disabled = true;
      selectAllBtn.disabled = true;

      let deleted = 0;
      const total = selected.length;

      for (const checkbox of selected) {
        const video = checkbox.closest('ytd-playlist-video-renderer');
        if (video) {
          statusSpan.textContent = `Deleting ${deleted + 1}/${total}...`;
          const success = await deleteVideo(video);
          if (success) {
            deleted++;
            checkbox.remove();
          }
        }
      }

      statusSpan.textContent = `Deleted ${deleted} videos`;
      
      deleteBtn.disabled = false;
      selectAllCheckbox.disabled = false;
      selectAllBtn.disabled = false;
      selectAllCheckbox.checked = false;
      selectAllBtn.textContent = 'Select All';
      
      updateStatus();
    });

    function updateStatus() {
      const checked = document.querySelectorAll('.video-bulk-checkbox:checked').length;
      statusSpan.textContent = `${checked} selected`;
      deleteBtn.disabled = checked === 0;
    }

    window.updateBulkRemoveStatus = updateStatus;

    addVideoCheckboxes();
    controlsAdded = true;
  }

  function addVideoCheckboxes() {
    const videos = document.querySelectorAll('ytd-playlist-video-renderer');
    
    videos.forEach(video => {
      if (video.querySelector('.video-bulk-checkbox')) return;

      const meta = video.querySelector('#meta');
      if (!meta) return;

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'video-bulk-checkbox';
      checkbox.addEventListener('click', (e) => {
        e.stopPropagation();
      });
      checkbox.addEventListener('change', () => {
        if (window.updateBulkRemoveStatus) {
          window.updateBulkRemoveStatus();
        }
        
        const master = document.querySelector('#bulk-remove-toolbar .bulk-checkbox');
        const allCheckboxes = document.querySelectorAll('.video-bulk-checkbox');
        const allChecked = Array.from(allCheckboxes).every(cb => cb.checked);
        if (master) master.checked = allChecked;
      });

      meta.insertBefore(checkbox, meta.firstChild);
    });
  }

  function removeToolbar() {
    const toolbar = document.getElementById('bulk-remove-toolbar');
    if (toolbar) {
      toolbar.remove();
      controlsAdded = false;
    }

    const checkboxes = document.querySelectorAll('.video-bulk-checkbox');
    checkboxes.forEach(cb => cb.remove());
  }

  function observePageChanges() {
    let lastUrl = window.location.href;

    const observer = new MutationObserver((mutations) => {
      if (window.location.href !== lastUrl) {
        lastUrl = window.location.href;
        
        setTimeout(() => {
          if (isWatchLaterPage()) {
            addToolbar();
          } else {
            removeToolbar();
          }
        }, 1500);
      }

      if (isWatchLaterPage() && controlsAdded) {
        addVideoCheckboxes();
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    setInterval(() => {
      if (window.location.href !== lastUrl) {
        lastUrl = window.location.href;
        setTimeout(() => {
          if (isWatchLaterPage()) {
            addToolbar();
          } else {
            removeToolbar();
          }
        }, 1500);
      }
    }, 1000);
  }

  function init() {
    injectStyles();
    
    if (isWatchLaterPage()) {
      setTimeout(() => {
        addToolbar();
      }, 2000);
    }
    
    observePageChanges();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
