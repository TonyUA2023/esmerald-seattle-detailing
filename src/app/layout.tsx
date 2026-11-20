import type { Metadata, Viewport } from "next";
import { Montserrat, Inter } from "next/font/google";
import "./globals.css";
import PublicWidgets from "@/components/PublicWidgets";
import Script from "next/script";
import { BUSINESS, SITE_URL, TWITTER_HANDLE } from "@/lib/site";

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-title",
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-body",
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // No maximumScale: blocking zoom hurts accessibility and Lighthouse/SEO scores.
  viewportFit: "cover",
  themeColor: "#0A1428",
};

const verification: Metadata["verification"] = {
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } : {}),
  ...(process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ? { other: { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION } } : {}),
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Mobile Car Detailing Seattle & Bellevue | Esmerald Apex",
    template: "%s | Esmerald Apex Mobile Detailing",
  },
  description: BUSINESS.description,
  applicationName: BUSINESS.name,
  keywords: [
    "mobile car detailing Seattle",
    "mobile auto detailing near me",
    "car detailing Bellevue",
    "mobile detailing Redmond",
    "car detailing Kirkland",
    "interior car cleaning Seattle",
    "car wash at home Seattle",
    "paint decontamination clay bar",
    "ceramic coating Seattle",
    "pet hair removal car",
  ],
  authors: [{ name: BUSINESS.name, url: SITE_URL }],
  creator: BUSINESS.name,
  publisher: BUSINESS.name,
  category: "Automotive",
  formatDetection: { telephone: true, email: true, address: false },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: BUSINESS.name,
    title: "Mobile Car Detailing in Seattle — We Come to You | Esmerald Apex",
    description: BUSINESS.description,
  },
  twitter: {
    card: "summary_large_image",
    title: "Mobile Car Detailing in Seattle — We Come to You",
    description: BUSINESS.description,
    ...(TWITTER_HANDLE ? { site: TWITTER_HANDLE, creator: TWITTER_HANDLE } : {}),
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  icons: {
    icon: [{ url: "/favicon.ico" }, { url: "/logo/logo.png", type: "image/png" }],
    apple: [{ url: "/logo/logo.png" }],
  },
  verification,
  ...(process.env.NEXT_PUBLIC_FACEBOOK_APP_ID ? { facebook: { appId: process.env.NEXT_PUBLIC_FACEBOOK_APP_ID } } : {}),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${montserrat.variable} ${inter.variable}`}>
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-25270XMLSR"
          strategy="afterInteractive"
        />
        <Script
          id="google-analytics"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', 'G-25270XMLSR');
            `,
          }}
        />
        <Script
          id="gtm-script"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-MBFND75X');`,
          }}
        />
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-MBFND75X"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        {children}
        <PublicWidgets />
      </body>
    </html>
  );
}
