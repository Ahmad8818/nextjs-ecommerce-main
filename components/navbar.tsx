import Container from "./ui/container";
import Logo from "./Logo";
import NavbarActions from "./navbar-actions";
import NavbarSearch from "./navbar-search";
import MobileSidebar from "@/app/(admin)/_components/mobile-sidebar";
import NavItem from "./nav-item";
import AccountMenu from "./auth/account-menu";

const NavBar = () => {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-neutral-200/80 bg-white/85 backdrop-blur-md transition-all duration-200">
      <Container>
        <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <MobileSidebar>
              <NavbarSearch />
              <NavItem />
            </MobileSidebar>
            <div className="flex items-center gap-8 max-md:hidden">
              <Logo />
              <NavItem />
            </div>
          </div>
          <div className="flex-1 max-w-md max-md:hidden">
            <NavbarSearch />
          </div>
          <div className="flex items-center gap-3">
            <NavbarActions />
            <AccountMenu />
          </div>
        </div>
      </Container>
    </header>
  );
};

export default NavBar;

