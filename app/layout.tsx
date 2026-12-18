import type { Metadata } from "next";
import "./globals.css";
export const metadata:Metadata={title:"ProspectWeb · Prospecção inteligente",description:"Workspace de prospecção e criação de sites."};
export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
