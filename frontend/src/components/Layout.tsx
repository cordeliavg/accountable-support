import { NavLink, Outlet } from "react-router";

import { navItems } from "../features/registry";

export function Layout() {
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <img src="/favicon.svg" alt="" width={32} height={32} />
          <div>
            <div className="brand-name">Accountable</div>
            <div className="brand-product">Support</div>
          </div>
        </div>
        <nav aria-label="Main">
          <ul>
            {navItems().map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} className="nav-link">
                  {item.icon}
                  <span>{item.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="page">
      <h1>Page not found</h1>
      <p className="muted">That page doesn't exist. Use the menu to find your way back.</p>
    </div>
  );
}
