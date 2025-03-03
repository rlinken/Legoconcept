# Updating Navigation Structure

This document outlines the changes needed to update the navigation in the BrickTrax application for better organization and user experience.

## Navigation Changes

1. Moving Transaction History under Price Alerts:
   - This groups related financial information together
   - Makes the sidebar more concise and focused

2. Clean up marketplace interface by removing non-functional tour buttons

## Implementation

### Update Sidebar Navigation

Update `client/src/components/layout/sidebar.tsx`:

```jsx
// client/src/components/layout/sidebar.tsx

// Previous NavItems:
// <NavItem href="/dashboard" icon={<LayoutDashboard size={22} />} active={isActive("/dashboard")}>Dashboard</NavItem>
// <NavItem href="/collection" icon={<Package size={22} />} active={isActive("/collection")}>Collection</NavItem>
// <NavItem href="/marketplace" icon={<ShoppingCart size={22} />} active={isActive("/marketplace")}>Marketplace</NavItem>
// <NavItem href="/watchlist" icon={<BookmarkCheck size={22} />} active={isActive("/watchlist")}>Watchlist</NavItem>
// <NavItem href="/alerts" icon={<Bell size={22} />} active={isActive("/alerts")}>Price Alerts</NavItem>
// <NavItem href="/transactions" icon={<Receipt size={22} />} active={isActive("/transactions")}>Transaction History</NavItem>
// <NavItem href="/trends" icon={<TrendingUp size={22} />} active={isActive("/trends")}>Market Trends</NavItem>
// <NavItem href="/help" icon={<HelpCircle size={22} />} active={isActive("/help")}>Help Center</NavItem>

// New updated NavItems structure:
return (
  <div className={cn("sidebar", { "sidebar-collapsed": state === "collapsed" })}>
    <div className="sidebar-header">
      <Link href="/" className="sidebar-logo">
        <img src="/assets/bricktrax-logo.svg" alt="BrickTrax" />
      </Link>
      <Button variant="ghost" size="icon" className="sidebar-toggle" onClick={toggleSidebar}>
        <PanelLeftClose className="h-6 w-6" />
        <span className="sr-only">Toggle Sidebar</span>
      </Button>
    </div>
    <div className="sidebar-content">
      <nav className="sidebar-nav">
        <NavItem href="/dashboard" icon={<LayoutDashboard size={22} />} active={isActive("/dashboard")}>Dashboard</NavItem>
        <NavItem href="/collection" icon={<Package size={22} />} active={isActive("/collection")}>Collection</NavItem>
        <NavItem href="/marketplace" icon={<ShoppingCart size={22} />} active={isActive("/marketplace")}>Marketplace</NavItem>
        <NavItem href="/watchlist" icon={<BookmarkCheck size={22} />} active={isActive("/watchlist")}>Watchlist</NavItem>
        
        {/* Price Alerts section with Transaction History moved under it */}
        <NavItem href="/alerts" icon={<Bell size={22} />} active={isActive("/alerts") || isActive("/transactions")}>Price Alerts</NavItem>
        <div className={cn("nested-nav", { "active": isActive("/alerts") || isActive("/transactions") })}>
          <NavItem href="/transactions" icon={<Receipt size={22} />} active={isActive("/transactions")} className="nested-nav-item">Transaction History</NavItem>
        </div>
        
        <NavItem href="/trends" icon={<TrendingUp size={22} />} active={isActive("/trends")}>Market Trends</NavItem>
        <NavItem href="/help" icon={<HelpCircle size={22} />} active={isActive("/help")}>Help Center</NavItem>
      </nav>
    </div>
    <div className="sidebar-footer">
      <ProfileDropdown />
    </div>
  </div>
);
```

Add CSS for nested navigation in `client/src/components/ui/sidebar.tsx`:

```css
/* Add to sidebar.css or the Tailwind styles */
.nested-nav {
  margin-left: 1.5rem;
  max-height: 0;
  overflow: hidden;
  transition: max-height 0.3s ease-in-out;
}

.nested-nav.active {
  max-height: 100px; /* Adjust based on number of nested items */
}

.nested-nav-item {
  font-size: 0.9rem;
  padding-top: 0.25rem;
  padding-bottom: 0.25rem;
}
```

### Update Mobile Navigation

Update `client/src/components/layout/mobile-nav.tsx` to match the sidebar structure:

```jsx
// client/src/components/layout/mobile-nav.tsx

// Update the navigation items in the MobileNav component
// Group Transaction History with Price Alerts

return (
  <div className="mobile-nav">
    <MobileNavItem href="/dashboard" icon={<LayoutDashboard size={20} />} label="Dashboard" active={isActive('/dashboard')} />
    <MobileNavItem href="/collection" icon={<Package size={20} />} label="Collection" active={isActive('/collection')} />
    <MobileNavItem href="/marketplace" icon={<ShoppingCart size={20} />} label="Marketplace" active={isActive('/marketplace')} />
    <MobileNavItem href="/watchlist" icon={<BookmarkCheck size={20} />} label="Watchlist" active={isActive('/watchlist')} />
    <MobileNavItem href="/alerts" icon={<Bell size={20} />} label="Price Alerts" active={isActive('/alerts') || isActive('/transactions')} />
    <MobileNavItem href="/trends" icon={<TrendingUp size={20} />} label="Trends" active={isActive('/trends')} />
  </div>
);
```

### Clean Up Marketplace Interface

Remove non-functional tour buttons from `client/src/pages/marketplace.tsx`:

```jsx
// client/src/pages/marketplace.tsx

// Find and remove this section:
{/* 
<div className="flex items-center gap-2">
  <PageTourButton pagePath="/marketplace" className="text-xs" />
</div>
*/}

// Replace with simple section title or leave empty if appropriate
```

## Testing

After making these changes:

1. Test that all navigation items work correctly
2. Verify that Transaction History is accessible from the Price Alerts section
3. Check that mobile navigation shows the correct items
4. Ensure that the marketplace interface looks clean without the tour button

## Additional Considerations

- Consider adding a breadcrumb on the Transaction History page to show it's under Price Alerts
- Update any direct links to Transaction History to ensure they still work
- Check for any other locations in the app that might reference the old navigation structure