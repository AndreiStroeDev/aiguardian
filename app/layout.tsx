export const metadata = {
  title: 'Gmail Gemini Phishing Detector',
  description: 'Personal Gmail phishing detector using Gemini and Gmail API',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: 'Arial, sans-serif', margin: 0, background: '#fafafa', color: '#111' }}>
        {children}
      </body>
    </html>
  );
}
