export const metadata = {
  applicationName: 'ACCTKD Academia',
  manifest: '/manifest-academia.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'ACCTKD',
  },
}

export default function AdminRootLayout({ children }) {
  return children
}
