import NavItem from "./nav-item";

const Sidebar = () => {
  return (
    <aside className="fixed left-0 top-14 bottom-0 z-30 w-64 overflow-y-auto bg-white border-r border-neutral-200/80 hidden md:block">
      <NavItem />
    </aside>
  );
};

export default Sidebar;

