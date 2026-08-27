import Container from "./ui/container";
import Logo from "./Logo";
import NavbarActions from "./navbar-actions";
import NavbarSearch from "./navbar-search";
import NavItem from "./nav-item";
import AccountMenu from "./auth/account-menu";
import MobileNav from "./mobile/mobile-nav";
import MobileSearch from "./mobile/mobile-search";

/**
 * Customer storefront header.
 *
 * A single responsive row so shared controls (search, cart, account) mount
 * exactly once. Customer navigation is fully decoupled from the admin app —
 * the mobile drawer (`MobileNav`) renders only customer nav + role-aware
 * account actions and never any admin tabs. The desktop layout (md+) is
 * unchanged: Logo + NavItem, centered search, actions + account.
 */
const NavBar = () => {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-neutral-200/80 bg-white/85 backdrop-blur-md transition-all duration-200">
      <Container>
        <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: mobile hamburger + logo + desktop nav */}
          <div className="flex items-center gap-3 md:gap-8">
            <MobileNav />
            <Logo />
            <div className="hidden md:block">
              <NavItem />
            </div>
          </div>

          {/* Center: desktop search only */}
          <div className="hidden md:block flex-1 max-w-md">
            <NavbarSearch />
          </div>

          {/* Right: mobile search + cart + account */}
          <div className="flex items-center gap-1 sm:gap-2 md:gap-3">
            <MobileSearch />
            <NavbarActions />
            <AccountMenu />
          </div>
        </div>
      </Container>
    </header>
  );
};

export default NavBar;
