// BrickTrax Marketing Website JavaScript

// Mobile Navigation Menu Toggle
document.addEventListener('DOMContentLoaded', function() {
    const mobileMenuToggle = document.querySelector('.mobile-menu-toggle');
    const mainNav = document.querySelector('.main-nav');
    
    if (mobileMenuToggle && mainNav) {
        mobileMenuToggle.addEventListener('click', function() {
            mainNav.classList.toggle('active');
            mobileMenuToggle.classList.toggle('active');
        });
    }
    
    // Close mobile menu when clicking outside
    document.addEventListener('click', function(event) {
        if (mainNav.classList.contains('active') && 
            !event.target.closest('.main-nav') && 
            !event.target.closest('.mobile-menu-toggle')) {
            mainNav.classList.remove('active');
            mobileMenuToggle.classList.remove('active');
        }
    });
    
    // Smooth scrolling for anchor links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            
            const targetId = this.getAttribute('href');
            if (targetId === '#') return;
            
            const targetElement = document.querySelector(targetId);
            if (targetElement) {
                // Close mobile menu if open
                if (mainNav.classList.contains('active')) {
                    mainNav.classList.remove('active');
                    mobileMenuToggle.classList.remove('active');
                }
                
                window.scrollTo({
                    top: targetElement.offsetTop - 100,
                    behavior: 'smooth'
                });
            }
        });
    });
    
    // Add active class to nav items based on scroll position
    const sections = document.querySelectorAll('section[id]');
    
    function highlightNavigation() {
        const scrollPosition = window.scrollY + 200;
        
        sections.forEach(section => {
            const sectionTop = section.offsetTop;
            const sectionHeight = section.offsetHeight;
            const sectionId = section.getAttribute('id');
            
            if (scrollPosition >= sectionTop && scrollPosition < sectionTop + sectionHeight) {
                document.querySelector(`.nav-items a[href="#${sectionId}"]`)?.classList.add('active');
            } else {
                document.querySelector(`.nav-items a[href="#${sectionId}"]`)?.classList.remove('active');
            }
        });
    }
    
    window.addEventListener('scroll', highlightNavigation);
    
    // Highlight the first nav item by default
    document.querySelector('.nav-items a')?.classList.add('active');
    
    // Add animation to stats counters
    const statNumbers = document.querySelectorAll('.stat-number');
    let animated = false;
    
    function animateStatNumbers() {
        if (animated) return;
        
        const heroSection = document.querySelector('.hero');
        if (!heroSection) return;
        
        const heroBottom = heroSection.offsetTop + heroSection.offsetHeight;
        const scrollPosition = window.scrollY + window.innerHeight;
        
        if (scrollPosition > heroSection.offsetTop + 200) {
            animated = true;
            
            statNumbers.forEach(statNumber => {
                const targetValue = statNumber.textContent;
                let currentValue = 0;
                let incremented = false;
                
                if (targetValue.includes('K+')) {
                    const numValue = parseInt(targetValue.replace('K+', ''));
                    const increment = Math.ceil(numValue / 40);
                    
                    const interval = setInterval(() => {
                        if (currentValue >= numValue) {
                            clearInterval(interval);
                            statNumber.textContent = targetValue;
                        } else {
                            currentValue += increment;
                            statNumber.textContent = currentValue + 'K+';
                        }
                    }, 30);
                } else if (targetValue.includes('M+')) {
                    const numValue = parseInt(targetValue.replace('M+', ''));
                    const increment = Math.ceil(numValue / 40);
                    
                    const interval = setInterval(() => {
                        if (currentValue >= numValue) {
                            clearInterval(interval);
                            statNumber.textContent = targetValue;
                        } else {
                            currentValue += increment;
                            statNumber.textContent = '$' + currentValue + 'M+';
                        }
                    }, 30);
                } else if (targetValue.includes('%')) {
                    const numValue = parseInt(targetValue.replace('%', ''));
                    const increment = Math.ceil(numValue / 40);
                    
                    const interval = setInterval(() => {
                        if (currentValue >= numValue) {
                            clearInterval(interval);
                            statNumber.textContent = targetValue;
                        } else {
                            currentValue += increment;
                            statNumber.textContent = currentValue + '%';
                        }
                    }, 30);
                }
            });
        }
    }
    
    window.addEventListener('scroll', animateStatNumbers);
    
    // Initialize FAQ accordion
    const faqItems = document.querySelectorAll('.faq-item');
    
    faqItems.forEach(item => {
        const question = item.querySelector('h3');
        
        if (question) {
            question.addEventListener('click', () => {
                const isActive = item.classList.contains('active');
                
                // Close all other items
                faqItems.forEach(otherItem => {
                    otherItem.classList.remove('active');
                });
                
                // Toggle current item
                if (!isActive) {
                    item.classList.add('active');
                }
            });
        }
    });
    
    // Add app redirect functionality
    const appLinks = document.querySelectorAll('a[href^="https://app.bricktrax.com"]');
    
    appLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            // If we're already on the app subdomain, don't add the referral param
            if (window.location.hostname === 'app.bricktrax.com') return;
            
            // Add referral source to links to the app
            const url = new URL(link.href);
            url.searchParams.set('ref', 'marketing');
            link.href = url.toString();
        });
    });
});