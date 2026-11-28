import type { ReactNode } from 'react';

function Svg({ children, color }: { children: ReactNode; color?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke={color ?? 'currentColor'} strokeWidth="1.5" aria-hidden="true">
      {children}
    </svg>
  );
}

export const IconHome = () => <Svg><path d="M2.5 7.5L8 3l5.5 4.5V13h-11z" /></Svg>;
export const IconCalc = () => <Svg><rect x="3" y="2" width="10" height="12" rx="1.5" /><path d="M5.5 5h5M5.5 8.5h1M9.5 8.5h1M5.5 11h1M9.5 11h1" /></Svg>;
export const IconList = () => <Svg><path d="M5.5 4H13M5.5 8H13M5.5 12H13M2.5 4h.5M2.5 8h.5M2.5 12h.5" /></Svg>;
export const IconSettings = () => <Svg><circle cx="8" cy="8" r="2.2" /><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" /></Svg>;
export const IconSearch = () => <Svg><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5L14 14" /></Svg>;
export const IconSpark = ({ color }: { color?: string }) => <Svg color={color}><path d="M8 2l1.5 4.5L14 8l-4.5 1.5L8 14l-1.5-4.5L2 8l4.5-1.5z" /></Svg>;
export const IconCheck = ({ color }: { color?: string }) => <Svg color={color}><path d="M3 8.5l3 3 7-7" /></Svg>;
export const IconChevron = ({ up }: { up?: boolean }) => <Svg><path d={up ? 'M4 10l4-4 4 4' : 'M4 6l4 4 4-4'} /></Svg>;
export const IconWallet = () => <Svg><rect x="2" y="4" width="12" height="9" rx="1.5" /><path d="M2 6.5h12M10.5 9.5h1.5" /></Svg>;
export const IconPlan = () => <Svg><rect x="2" y="2" width="12" height="12" rx="1" /><path d="M2 8h6V2M8 11h6" /></Svg>;
