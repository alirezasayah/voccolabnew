// Minimal stand-ins so `tsc` can check this project's own code when npm packages are not installed (used only by the offline check).
declare module 'react' {
  export type ReactNode = any; export type FormEvent = { preventDefault(): void }; export type ChangeEvent<T = any> = { target: T & { files?: FileList | null; value: string; checked: boolean } };
  export function useState<T>(i: T | (() => T)): [T, (v: T | ((p: T) => T)) => void];
  export function useEffect(f: () => void | (() => void), d?: any[]): void;
  export function useCallback<T extends (...a: any[]) => any>(f: T, d: any[]): T;
  export function useMemo<T>(f: () => T, d: any[]): T;
  export function useRef<T>(v: T): { current: T };
  export function createContext<T>(v: T): { Provider: any; __t?: T };
  export function useContext<T>(c: { Provider: any; __t?: T }): T;
  const React: { StrictMode: any }; export default React;
}
declare module 'react/jsx-runtime' { export const jsx: any, jsxs: any, Fragment: any; }
declare module 'react-dom/client' { export function createRoot(e: any): { render(n: any): void }; }
declare module 'react-router-dom' { export const BrowserRouter: any, Routes: any, Route: any, Link: any, Navigate: any; export function useNavigate(): (to: string, o?: any) => void; export function useParams(): Record<string, string | undefined>; export function useLocation(): { pathname: string; search: string }; }
declare module '@supabase/supabase-js' {
  export type Session = { user: { id: string; is_anonymous?: boolean } };
  export function createClient(u: string, k: string, o?: any): any;
}
declare module '*.css';
interface ImportMetaEnv { VITE_SUPABASE_URL?: string; VITE_SUPABASE_ANON_KEY?: string; VITE_API_URL?: string }
interface ImportMeta { env: ImportMetaEnv }
declare namespace JSX { interface IntrinsicElements { [k: string]: any } interface Element {} interface IntrinsicAttributes { key?: any } interface ElementChildrenAttribute { children: {} } }
// node built-ins used only by src/planner (offline typecheck has no @types/node)
declare module 'node:fs' { export function readFileSync(p: string, enc: string): string }
declare module 'node:crypto' { export function createHash(a: string): { update(s: string): { digest(e: string): string } } }
interface ImportMeta { url: string }
declare const __BUILD__: string;
declare module '*.png' { const src: string; export default src; }
