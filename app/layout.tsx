import type { Metadata } from 'next';
export const metadata:Metadata={title:'BBS Academy',description:'Ambiente de formação técnica da BBS ONE para desenvolver profissionais em suporte, infraestrutura, cloud e cibersegurança.',icons:{icon:'/assets/favicon.svg?v=20261202-bbs-academy'}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="pt-BR"><body>{children}</body></html>}
