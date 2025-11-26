/**
 * Sidebar Toggle Functionality
 * Manages the expand/collapse behavior of the sidebar
 */

// Initialize sidebar state from localStorage
function initSidebar() {
    const sidebar = document.getElementById('sidebar');
    const isCollapsed = localStorage.getItem('sidebarCollapsed') === 'true';
    
    if (isCollapsed) {
        sidebar.classList.add('collapsed');
    }
    
    // Set active nav item
    setActiveNavItem();
}

// Toggle sidebar collapse/expand
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.classList.toggle('collapsed');
    
    // Save state to localStorage
    const isCollapsed = sidebar.classList.contains('collapsed');
    localStorage.setItem('sidebarCollapsed', isCollapsed);
}

// Set active navigation item based on current page
function setActiveNavItem() {
    const navItems = document.querySelectorAll('.nav-item');
    const currentPath = window.location.pathname;
    
    navItems.forEach(item => {
        const href = item.getAttribute('href');
        
        // Normalize paths for comparison
        const isActive = 
            (href === '/' && currentPath === '/') ||
            (href !== '/' && currentPath.includes(href.replace('.html', '')));
        
        if (isActive) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', initSidebar);

// Handle navigation
document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', function() {
        // Allow natural navigation but update active state
        setTimeout(setActiveNavItem, 100);
    });
});

// Add keyboard shortcut for sidebar toggle (Ctrl/Cmd + B)
document.addEventListener('keydown', function(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
        e.preventDefault();
        toggleSidebar();
    }
});

// Responsive sidebar - collapse on smaller screens
const mediaQuery = window.matchMedia('(max-width: 768px)');
function handleMediaChange(e) {
    const sidebar = document.getElementById('sidebar');
    if (e.matches) {
        // Mobile view - collapse by default
        if (!sidebar.classList.contains('collapsed')) {
            sidebar.classList.add('collapsed');
        }
    }
}

mediaQuery.addListener(handleMediaChange);
handleMediaChange(mediaQuery);
