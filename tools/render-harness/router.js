import React from 'react';
export const useParams = () => window.__PARAMS || {};
export const useNavigate = () => () => {};
export const useLocation = () => ({ pathname: window.__PATH || '/', search: '' });
export const useSearchParams = () => [new URLSearchParams(), () => {}];
export const Link = ({ to, children, ...r }) => React.createElement('a', { href: '#' + to, ...r }, children);
export const NavLink = Link;
export const Navigate = () => null;
export const Outlet = () => null;
