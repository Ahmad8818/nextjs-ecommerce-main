import Container from "./ui/container";
import Logo from "./Logo";
import NavbarActions from "./navbar-actions";
import NavbarSearch from "./navbar-search";
import MobileSidebar from "@/app/(admin)/_components/mobile-sidebar";
import NavItem from "./nav-item";
import AccountMenu from "./auth/account-menu";

const NavBar = () => {
  return (
    <div className="border-b">
      <Container>
        <div className="px-4 sm:px-6 lg:px-8 flex h-16 items-center justify-between">
          <MobileSidebar>
            <NavbarSearch />
            <NavItem />
          </MobileSidebar>
          <div className="flex items-center max-md:hidden">
            <Logo />
            <NavItem />
          </div>
          <div className="max-md:hidden">
            <NavbarSearch />
          </div>
          <div className="flex items-center">
            <NavbarActions />
            <AccountMenu />
          </div>
        </div>
      </Container>
    </div>
  );
};

export default NavBar;
