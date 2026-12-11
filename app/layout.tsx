import './style.css';
import type { Metadata, Viewport } from 'next';
export const metadata: Metadata={title:'HomeHub',description:'Your personal display',manifest:'/manifest.json',appleWebApp:{capable:true,statusBarStyle:'black-translucent'},icons:{apple:'/icon-192.png'}};
export const viewport: Viewport={width:'device-width',initialScale:1,themeColor:'#172337'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
